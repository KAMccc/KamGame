# 喵了个咪 · 四猫出击：微信小游戏运行时兼容与性能审计

> 审计对象：`E:\KamGame\Mimi`（Cocos Creator 3.8.8 + TypeScript 5.9.3，纯 Canvas 2D 核心玩法 + 单动态纹理全屏 Sprite）。
> 本报告只做审计与方案，不修改源码、素材、工程设置；报告/证据在 `docs/wechat/` 下，字体子集与许可按主代理追加要求放在 `assets-wechat/fonts/` 下。
> 审计时源码快照：2026-12-14 20:55:02；`preview/FourPaws.html`：21:12:43（SHA-256 前缀 `F71ED3214646F037`）；`build/wechatgame`：21:23:40 的构建快照（构建产物会随主代理/其他任务变化）。
> **本审计未运行微信开发者工具或真机**：本报告中的浏览器实测只作为桌面基线与相对复杂度参考，不冒充手机数据。真机结论列在第 5.7 节。
> **主代理反馈（2026-12-14，晚于本审计快照）**：已在微信开发者工具模拟器验证 Cocos 3.8.8 `wechatgame` 构建能正常渲染 Canvas 2D 动态纹理，触摸与招式预览正常，当前无 JS 报错；390×844 下 `safeArea.top=47`、`bottom=810`，胶囊遮挡顶部血条/暂停按钮；引擎已裁剪至 1.28 MiB；art 将走微信分包（总包 ≤30MB、主包 ≤4MB）。这些是主代理的模拟器/构建进展，**不等于真机结论**；下文“审计时构建快照”仍保留当时观测值，以最新构建为准。
> **2026-12-16 更新**：构建期发布开关已实装（开发/体验构建 `build:wechat` 诊断开启；提审/发布构建 `release:wechat` 诊断在构建期关闭，审核默认的 `develop` 环境也不例外）。下文关于以 `envVersion`/隐藏手势作为调试开关的研究建议只作历史记录，当前事实见 [build-variants.md](build-variants.md)。

---

## 0. 结论摘要（给主代理的 TL;DR）

1. **宿主边界已经基本正确，但平台能力基本没接。** 核心脚本没有直接依赖 `document/window`（[FourPaws.ts:30-38](../../assets/scripts/FourPaws.ts#L30-L38) 在 `wx` 存在时走 `wx.createCanvas` / `wx.createWebAudioContext`），浏览器代码只在 [tools/browser.ts](../../tools/browser.ts) 与测试里；Cocos 微信构建自带 `web-adapter.js`（`game.js:3`）并会先占用上屏 canvas。真正缺的是：生命周期、音频恢复、存储、错误/日志、更新、安全区/胶囊、字体、调试开关、分阶段资源加载。
2. **Canvas 2D 差异里，`Path2D`/`ellipse` 回退已经够用；`roundRect` 回退有可测的外观差异且调用量大，建议改用 `arcTo`。** 83 帧对比（`evidence/path2d-pixel-compare.json`）：只关掉全局 `Path2D` 时 38 帧逐字节一致，其余差异多为 0–12 像素、最大 63 像素，集中在尾巴遮罩边缘（通道差最大 99/255）；只关掉 `roundRect` 时，开场帧有 17,562 像素不同、最大通道差 204/255（`evidence/fallback-attribution.json`）。`ellipse` 回退基本等价（0–30 像素）。
3. **最高危的初始化风险是 `Path2D` 的原生探测。** [Drawing.ts:10-12](../../assets/scripts/Drawing.ts#L10-L12) 只检查 `typeof Path2D !== 'undefined' && typeof Path2D.prototype.addPath === 'function'`，随后 `new Path2D(svgString)`。微信 2D Canvas 的 `Path2D` 经历多次变化，社区有 `new Path2D()` 报 “should not be used, please use canvas.createPath2D()” 的案例；小游戏官方另提供 `wx.createPath2D`（2.24.6）。一旦构造抛错，`poses.map(p => new InkPath(p[3]))`（[Game.ts:123](../../assets/scripts/Game.ts#L123)）会在启动时直接失败。**最小修复：微信端默认强制走软件回退，或先做 try/catch + `clip(path,'evenodd')` 探测再启用原生路径。**
4. **手机上中文不会变豆腐块，但会失去楷体风格。** [Game.ts:66](../../assets/scripts/Game.ts#L66) 的 `KaiTi,STKaiti,"Microsoft YaHei",sans-serif` 在手机上只有 `sans-serif` 命中，中文由系统字体渲染、字形回退；`bold` 可能被合成或忽略。要保留风格，用 `wx.loadFont` + OFL 字体子集；**本次已实际生成并交付三套子集到 `assets-wechat/fonts/`**：LXGW WenKai Medium 133KB（**274/274 全覆盖，推荐**）、TangYuan 70.5KB（缺 `·`、`½`、`−`）、ZCOOL 39.3KB（只缺 `½`）；覆盖与字体来源见第 3 节。
5. **安全区/胶囊是目前最明确的 UI 缺陷。** 当前右上角的暂停区（`x>444 && y<78`，[Game.ts:645-648](../../assets/scripts/Game.ts#L645-L648)）、HP 条末段（`x=145..436, y=27..57`，[Game.ts:909-911](../../assets/scripts/Game.ts#L909-L911)）和两条装饰条（[Game.ts:912-913](../../assets/scripts/Game.ts#L912-L913)）正好落在微信胶囊区域；`clickAt` 的命中区域是硬编码的。需要和 `wx.getWindowInfo`/`safeArea`/`getMenuButtonBoundingClientRect` 一起改，渲染与点击共用同一套矩形（第 4.3 节给了公式与具体坐标）。
6. **每帧 `texture.uploadData` 是最大的手机侧未知成本。** 主代理已在 DevTools 模拟器验证动态纹理可正常渲染（`uploadData(canvas)` 路径在模拟器可行），但真机耗时/是否阻塞仍未知。1x 逻辑带宽 2.13 MB/帧 = **127.8 MB/s @60fps、63.9 MB/s @30fps**；2x 为 8.52 MB/帧 = **511.2 MB/s @60fps**。Cocos 3.8.8 的 `Texture2D.uploadData(canvas)` 最终调用 `gl.texSubImage2D(..., canvas)`（引擎源码 `simple-texture.ts:151-180` → `webgl-commands.ts:2562-2595`），WeChat 的 `texImage2D(canvas)` 在官方 `wxBindCanvasTexture` 文档中被视为等价路径。建议微信默认 1x、暂停/隐藏停止上传、按真机实测降到 30fps；不建议把 2x@60 当默认。
7. **桌面浏览器不能替代真机结论。** 本机 HeadlessChrome（RTX 5060 Ti，ANGLE/D3D11）在 1x 和 2x 下、四个 10+ 终极攻击都以 60fps 跑完（rAF 平均 16.67ms、0 个 >25ms 长帧）；同时 `roundRect` 回退让每帧 Canvas 调用从 312 增到 776（idle），`cat1` 的“星河神爪”峰值达到 **3,736 次 Canvas API/帧、71 个渐变、127 次 stroke**。这些只说明“JS 侧和桌面 GPU 没压力、场景复杂度排序如此”，**不说明手机能跑 60fps**。
8. **正式版调试功能需要开关。** 当前所有预览/慢放/连播/换棋盘控件都在正式玩法里（[Game.ts:598-635](../../assets/scripts/Game.ts#L598-L635)）；`showFPS` 在当前构建里已是 `false`、`debugMode` 是 `ERROR`（`build/wechatgame/application.js:18,42`），但源码层还要加统一开关。建议：`envVersion !== 'release'`、`enableDebug`、启动 query `debug=1` 或隐藏手势（长按标题 2 秒）共同决定；正式版隐藏“招式预览/慢放/连播/换棋盘”，保留“自由试玩/限步闯关”作为产品模式或按产品决定；browser preview 保持全开以便回归测试。

### 0.1 主代理并行改造复核（2026-12-14 21:33 快照，非本审计原始快照）

审计进行期间主代理已新增 [Platform.ts](../../assets/scripts/Platform.ts)、[Layout.ts](../../assets/scripts/Layout.ts)、[Perf.ts](../../assets/scripts/Perf.ts)，并改造 [FourPaws.ts](../../assets/scripts/FourPaws.ts)、[Game.ts](../../assets/scripts/Game.ts)、[Sound.ts](../../assets/scripts/Sound.ts)。**本报告其余章节的“文件:行号”以 20:55 原始快照为准，改造后请按函数名/关键字定位**；`npm run typecheck` 与 `tests/layout.cjs` 在 21:33 快照上通过（8 个屏幕 profile）。已实现且与建议一致：`onHide/onShow` 跳过 tick/render/upload + 音频 suspend/resume、`onAudioInterruption*`、`onError/onUnhandledRejection`、`getUpdateManager`、`onMemoryWarning`、`setKeepScreenOn`、声音设置持久化、`PerfMeter`（tick/render/upload 分项、窗口 FPS/长帧）、`dev` 开关隐藏 `inspect/debug`、安全区/胶囊布局（`Layout.ts` fit-to-safe，390×844 下内容 370.7×730 @ (9.6,80)，board 缩放 0.951，避开胶囊）。

复核中发现 4 个值得立刻处理的点（按当前行号）：
1. **字体路径/探测**（[FourPaws.ts:103-121](../../assets/scripts/FourPaws.ts#L103-L121)）：代码写死 `fonts/mimi.ttf`，而本次交付的子集文件是 `assets-wechat/fonts/mimi-kai-medium-subset.ttf`；请把推荐子集复制/改名为构建包的 `fonts/mimi.ttf`（并把 `OFL-LXGWWenKai.txt` 一起带进包），或改代码路径。`fs.accessSync('fonts/mimi.ttf')` 对代码包路径/高性能模式可能失败并导致**直接跳过字体加载**；建议去掉 access 预检，直接 `const family = wx.loadFont?.('fonts/mimi.ttf')` 并用返回值判断，失败仅回退系统字体。`this.fontFamily = family + ',KaiTi,...'` 建议给返回的 family 加引号（`'"' + family + '",KaiTi,...'`），避免返回名含空格/特殊字符导致 `c.font` 解析失败。`Game.ts:106` 默认 `fontWeight='bold'`；LXGW Medium 是 500，建议先在模拟器/真机试 `normal`（或把 `GameOptions.fontWeight` 传 `'normal'`）与 `bold` 各一次；现有 `strokeText` 描边可补厚度。
2. **`lighter` 回退**（[Game.ts:926-932](../../assets/scripts/Game.ts#L926-L932)）：`supportsFilter=false` 时用 `c.globalCompositeOperation='lighter'` 叠画。小游戏官方 typings 明确 iOS/Android **不支持 `lighter`**（`source-in/source-out/destination-atop/lighter/copy` 会得到与预期不符的结果）；且 `filter` 探测可能因“属性可写但渲染忽略”而误判。建议：微信端若 `filter` 不可用就**只保留原图/不加亮**（最稳），或改用有依据的 `source-atop` 局部叠加/预渲染亮图；不要依赖 `lighter`。受击增亮是纯反馈，不值得冒兼容风险。
3. **音频恢复**（[Sound.ts:44-54](../../assets/scripts/Sound.ts#L44-L54)、[FourPaws.ts:175-187](../../assets/scripts/FourPaws.ts#L175-L187)）：已有 suspend/resume，但还缺官方指南里的 iOS 高性能特例：基础库 ≥2.25.3 创建后主动 `resume()`（可延迟 2s）；iOS ≥17.5 高性能模式退后台后 `close()` + 重建；`onShow` 与 `onAudioInterruptionEnd` 同时到达时只应在“未隐藏且未中断”时 resume（建议用 `hidden`/`interrupted` 两个标志）；`play`/`close` 仍缺 try/catch 与 `createGain`/AudioParam 能力检查。`getEnvVersion()==='develop'` 仅调试构建判断，正式/体验版不暴露诊断，符合报告建议；但体验版如需 QA，可加隐藏入口/启动 query。
4. **指标口径**（[Perf.ts:56-66](../../assets/scripts/Perf.ts#L56-L66)、[FourPaws.ts:254-265](../../assets/scripts/FourPaws.ts#L254-L265)）：`PerfMeter.add(dt*1000, ...)` 用的是 Cocos `dt`，不是实测 rAF 间隔；`dt` 在后台恢复/引擎限帧时可能被 clamp，长帧/卡顿会失真。建议同时记录 `nowMs()` 相邻帧间隔作为 `frameIntervalMs`（`dt` 可保留作对照），并用它统计长帧；`uploadMs` 已分项，很好。

布局策略说明：主代理选择“把 520×1024 整体 fit 进安全区（top 取 `max(safeArea.top, capsule.bottom+4)`，再缩放/平移 board）”，与本报告 4.3 原建议的“背景全幅 + 仅移动顶栏控件”不同但同样满足避让；代价是四边出现相机清屏色边带、内容缩小（390×844 约 0.713×、360×640 约 0.563×），且 `screenTop` 归一化仍需按目标机型核对。两方案都可，关键是渲染与命中/测试统一；`tests/layout.cjs` 已覆盖 8 个 profile。若后续要恢复全幅背景，再按 4.3 做顶栏避让即可。

---

## 1. 源码现状、数据流与资源账

### 1.1 入口与生命周期（现状）

| 位置 | 行为 |
| --- | --- |
| [FourPaws.ts:74-121](../../assets/scripts/FourPaws.ts#L74-L121) | `start()`：`view.setDesignResolutionSize(520,1024,SHOW_ALL)`；显示 Cocos `Label` 加载提示；`Promise.all` 加载 21 张 `ImageAsset`；`scale = wx ? 1 : 2`；`surface(520*scale,1024*scale)`；`createGame(cv, images, surface, audio.play)`；建 `Texture2D`、`SpriteFrame`、全屏 `Sprite`、绑定 `TOUCH_START`。 |
| [FourPaws.ts:123-132](../../assets/scripts/FourPaws.ts#L123-L132) | 触摸：`event.getUILocation()` → `board.convertToNodeSpaceAR` → `x=local.x+260, y=512-local.y` → `audio.unlock()` → `game.clickAt(x,y)`。 |
| [FourPaws.ts:134-139](../../assets/scripts/FourPaws.ts#L134-L139) | **每帧**：`game.tick(min(55, dt*1000))` → `game.render()` → `texture.uploadData(this.screen)`；没有可见性/暂停/脏区判断。 |
| [FourPaws.ts:140-150](../../assets/scripts/FourPaws.ts#L140-L150) | `onDestroy`：解绑触摸、丢弃 game、`audio.dispose()`、销毁 frame/texture、释放 ImageAsset；`bg` 离屏 canvas 与 `screen` 只丢引用，等待 GC。 |
| [Game.ts:40-41](../../assets/scripts/Game.ts#L40-L41) | `cv.getContext('2d', { alpha: false })`；`scale = cv.width / 520`。 |
| [Game.ts:997-999](../../assets/scripts/Game.ts#L997-L999) | `createGame` 末尾同步执行 `paper()`（一次性画背景缓存）、`init()`、`render()`。 |
| [tools/browser.ts:11-44](../../tools/browser.ts#L11-L44) | 仅浏览器：内联 base64 图片、`pointerdown`、`keydown`、`requestAnimationFrame`；`#studio` 时停掉 rAF；把 `window.mimi` 暴露给测试。**不在 Cocos 微信构建里。** |

Cocos 微信构建侧：
- `build/wechatgame/game.js:3` 先 `require('./web-adapter')`，`web-adapter` 里的 Canvas 构造会调用 `wx.createCanvas()` 并占用**第一张上屏 canvas**；因此 [FourPaws.ts:31](../../assets/scripts/FourPaws.ts#L31) 后续的 `wx.createCanvas()` 得到的是**离屏 2D canvas**，[Game.ts:135](../../assets/scripts/Game.ts#L135) 的 `bg` 是第二张离屏 canvas。
- `build/wechatgame/game.js:34` 按 `window.devicePixelRatio >= 2` 把主 WebGL canvas 乘 DPR；游戏设计分辨率仍是 520×1024、`SHOW_ALL`（`src/settings.json` 里 `designResolution` policy=2；[settings/v2/packages/project.json](../../settings/v2/packages/project.json) 也是 520×1024）。
- 审计时构建 `build/wechatgame` 总计 **41,793,671 B（约 39.9 MiB）**：`assets` 40,257,796 B（其中 21 张 PNG 38.18 MiB，引擎重编码后比源 PNG 27.6 MiB 更大）、`cocos-js` 1.35 MB、其余约 1 MB；`game.json` 里没有 `subpackages`，`src/settings.json` 的 `preloadBundles` 是 `resources` + `main`，`macros.CLEANUP_IMAGE_CACHE=true`，`debug=false`。当时主包 4 MiB / 总包 30 MiB 的官方限制均不满足。**主代理后续反馈：引擎已裁剪至 1.28 MiB，art 将走微信分包（总包 ≤30MB、主包 ≤4MB）**；具体以最新构建/分包任务结果为准（见 2.8）。

### 1.2 每帧渲染顺序（热点定位）

`render()`（[Game.ts:896-995](../../assets/scripts/Game.ts#L896-L995)）大致顺序：

1. `setTransform(scale)` + `drawImage(bg,0,0,520,1024)`（整屏拷背景；[Game.ts:905-906](../../assets/scripts/Game.ts#L905-L906)）。
2. HUD：标题文本 + HP 条（2 个圆角框）+ 2 条装饰条（[Game.ts:908-913](../../assets/scripts/Game.ts#L908-L913)）。
3. 裁剪舞台 `rect(0,77,520,281)` → 背景/终极天空 → 震屏位移 → `enemy()` → `battle()` → `impacts()`（[Game.ts:914-944](../../assets/scripts/Game.ts#L914-L944)）。
4. 标题文本 `txt(title,...)`（[Game.ts:945-957](../../assets/scripts/Game.ts#L945-L957)）。
5. 棋盘 `grid(elapsed)`：36 个 tile，**每个 tile 一次 `roundRect` clip + `drawImage`**；高亮 tile 额外带 `shadowBlur=18` 的圆角框（[Game.ts:252-324](../../assets/scripts/Game.ts#L252-L324)）。
6. `fromTile`、`controls()`（非 showing 4 个按钮；showing 4 猫按钮 + 5 档 ×2 文本 + 4 按钮 ≈ 22 次文字绘制）（[Game.ts:598-635](../../assets/scripts/Game.ts#L598-L635)）。
7. k=4 终极攻击的满屏特效（`cosmos`/`sunsetScene`/`finale`、束光、伤害数字、`duo.finale`）（[Game.ts:969-988](../../assets/scripts/Game.ts#L969-L988)）。
8. 暂停/结束遮罩（[Game.ts:989-994](../../assets/scripts/Game.ts#L989-L994)）。

每帧结束时 [FourPaws.ts:136-138](../../assets/scripts/FourPaws.ts#L136-L138) 再上传整张纹理。

### 1.3 资源与内存账（基于当前 21 张 PNG 尺寸计算）

| 资源 | 尺寸 | PNG（源） | 解码 RGBA（约） |
| --- | --- | ---: | ---: |
| `pic`, `ginger`, `atlas`, `wash`, `sunset`, `poses2`, `parade`, `ink` | 1536×1024 ×8 | 2.09–2.44 MiB/张 | 6.0 MiB/张 = 48.0 MiB |
| `icons`, `bear` | 1774×887 ×2 | 2.46 / 1.58 MiB | 6.0 MiB/张 = 12.0 MiB |
| `finals`, `embrace` | 1254×1254 ×2 | 1.82 / 1.78 MiB | 6.0 MiB/张 = 12.0 MiB |
| `run`, `push`, `hop`, `hug`, `bat`, `ready`, `down`, `idle` | 512×512 ×8 | 0.16–0.24 MiB/张 | 1.0 MiB/张 = 8.0 MiB |
| `ball` | 256×256 | 0.08 MiB | 0.25 MiB |
| **合计** | | **27.6 MiB** | **≈ 80.3 MiB** |

- 另有：动态 `screen` canvas + `Texture2D` 1x 各 **2.03 MiB**（2x 各 8.13 MiB）、`bg` 离屏 canvas 1x **2.03 MiB**（2x 8.13 MiB）、Cocos 主 canvas/引擎资源、构建内 38.18 MiB PNG 文件。
- **PNG 压缩只影响下载/包体，不影响解码内存**：即使把 PNG 压到很小，21 张图仍是约 80 MiB 解码位图；想降内存必须降采样源图或按需加载/释放。
- 当前 `loadImage()` 对每张 `ImageAsset.addRef()`（[FourPaws.ts:67-68](../../assets/scripts/FourPaws.ts#L67-L68)）并在 `onDestroy` 释放；`CLEANUP_IMAGE_CACHE=true` 下这保证图片在整个场景期间不会被引擎提前清掉，代价是 80 MiB 常驻。
- 微信 iOS 高性能模式官方内存上限：2G RAM 机型约 1G，≥3G RAM 机型 1.4–1.5G（安全建议 1.2–1.3G）；普通模式仍需按低端 Android 实测。80 MiB 静态图片本身不算离谱，但启动时 21 张并发解码的峰值、`bg`/动态纹理、以及每次 `cosmos` 临时分配仍需真机观察（见 5.3/5.7）。

### 1.4 21 张图的使用位置（决定加载顺序）

- 首屏/待机必需：`pic`（纸张/背景裁切、tile、姿势剪影、敌方鱼）、`icons`（tile 图标）、`ginger`（橘猫）、`idle`/`hug`（猫 2/3 待机）、`poses2`（`scoop/leap/spike/cuddle/wind/toss` 等姿势，[BallAndBear.ts:18-46](../../assets/scripts/BallAndBear.ts#L18-L46)）。
- 待机随机动作：`run/push/hop/...` 视猫而定（`restingBody`、`swayPose`，[BallAndBear.ts:378-408](../../assets/scripts/BallAndBear.ts#L378-L408)）。
- 招式/预览才用：`atlas`（`magic`，[Game.ts:351-359](../../assets/scripts/Game.ts#L351-L359)）、`wash`/`sunset`（`paint`/`orange`，[SunAndMoon.ts:28-58](../../assets/scripts/SunAndMoon.ts#L28-L58)）、`ink`（`fx`，[BallAndBear.ts:80-90](../../assets/scripts/BallAndBear.ts#L80-L90)）、`finals`/`embrace`/`bear`/`ball`/`parade`。
- 结论：可以把 `pic/icons/ginger/idle/hug/poses2` 作为首屏核心集，招式图集第二段加载；至少不要卡在 21 张全部完成才开始第一帧（第 4.7 节）。

---

## 2. 兼容性风险清单（含文件:行号）

### 2.1 Top 8（按修复优先级）

| # | 风险 | 位置 | 证据/说明 | 最小修复 |
| --- | --- | --- | --- | --- |
| 1 | 原生 `Path2D` 探测不足，`new Path2D(svg)` 可能抛错，启动即崩 | [Drawing.ts:10-12](../../assets/scripts/Drawing.ts#L10-L12)、[Game.ts:123](../../assets/scripts/Game.ts#L123)、[Tail.ts:142-150](../../assets/scripts/Tail.ts#L142-L150)、[BallAndBear.ts:370-377](../../assets/scripts/BallAndBear.ts#L370-L377) | 微信小游戏 `Path2D` 2.11.0 / `wx.createPath2D` 2.24.6；社区有 `new Path2D()` 被禁用的案例；当前仅看 `addPath` | 微信端默认 `NATIVE_PATH=false`；或 `try { new Path2D('M0 0L1 0L1 1Z') }` + `clip(path,'evenodd')` 探测后才启用 |
| 2 | 安全区/胶囊与 HUD、暂停区冲突；触摸命中硬编码 | [Game.ts:645-648](../../assets/scripts/Game.ts#L645-L648)、[Game.ts:909-913](../../assets/scripts/Game.ts#L909-L913)、[Game.ts:598-635](../../assets/scripts/Game.ts#L598-L635)、[FourPaws.ts:123-132](../../assets/scripts/FourPaws.ts#L123-L132) | 390×844 参考（旧工程模拟器实测）：`safeArea.top=47`、`bottom=810`、胶囊 `bottom=76`；当前暂停区映射为 y=38–96.5、x=333–390 CSS，胶囊重叠；HP 条右端/装饰条也在胶囊带内 | 新增 `platform/layout.ts`，渲染与 `clickAt` 共用 `rect`；暂停移到左上、标题右移、HP 条在胶囊左侧截断、HUD 按 `safeTop` 下移；详见 4.3 |
| 3 | 8 位十六进制颜色在微信 Canvas 上未保证支持 | 22 处：`Game.ts:145,146,208,420,871,926-928,990`；`SunAndMoon.ts:113,131,211,254,348-350,431,447,489`；`BallAndBear.ts:55,529,705`；另 `Game.ts:624` 的 `#fff` | 微信 canvas `Color` 文档只列 `rgb/rgba/#RRGGBB/颜色名`；Android 社区反馈 hex alpha 不生效（会变黑/不透明） | 全部换成精确 `rgba(r,g,b,a/255)`（`evidence/hex-colors.json` 已给映射；Chrome 像素差 0，见 `rgba-conversion-parity.json`）；`#fff` → `#ffffff` |
| 4 | `roundRect` 回退保真度与调用量 | [Drawing.ts:93-109](../../assets/scripts/Drawing.ts#L93-L109) | 二次贝塞尔圆角 vs 原生圆弧：开场帧 17,562 px 不同、最大 Δ204/255（`fallback-attribution.json`）；fallback 让 idle 调用 312→776（+149%）；四角每框 10 次调用 | 改为 `arcTo` 四角（或 `arc`）的圆角路径：微观测试 mean Δ 132.6→18.8、max Δ 237→81，每框 10→7 次调用（`roundrect-fallback-micro.json`）；保留原生 `roundRect` 优先 |
| 5 | 缺少生命周期、音频恢复与后台暂停 | [FourPaws.ts:134-139](../../assets/scripts/FourPaws.ts#L134-L139)、[Sound.ts:13-43](../../assets/scripts/Sound.ts#L13-L43)、[Sound.ts:44-47](../../assets/scripts/Sound.ts#L44-L47) | `wx.createWebAudioContext` 需 2.19.0；iOS 高性能模式下：基础库 ≥2.25.3 创建后要主动 `resume()`；iOS ≥17.5 退后台后需 `close()` 重建；切后台/来电会 suspend；当前无 `onShow/onHide/onAudioInterruption*` | 新增 `platform/lifecycle.ts` + `platform/audio.ts`：隐藏时暂停 tick/render/upload + suspend；显示时恢复/重建 + 重置帧时钟；音频中断暂停/恢复；`onHide` 不丢进度 |
| 6 | 每帧整张 `uploadData` 的带宽/同步成本未知；暂停时也在上传 | [FourPaws.ts:134-139](../../assets/scripts/FourPaws.ts#L134-L139)、[FourPaws.ts:95-100](../../assets/scripts/FourPaws.ts#L95-L100) | 1x 2.03 MiB/帧 → 127.8 MB/s@60、63.9 MB/s@30；2x 8.13 MiB/帧 → 511.2 MB/s@60；Cocos → `gl.texSubImage2D(..., canvas)`；具体耗时必须真机测 | 默认 1x；暂停/隐藏/结束停止上传；加指标后按实测降到 30fps；可选 1.25x/1.5x 仅作高-end 实验项；不做脏区 |
| 7 | 字体回退：手机无 KaiTi/STKaiti/YaHei，中文风格丢失；`txt()` 每帧重设字体 + 描边 | [Game.ts:65-77](../../assets/scripts/Game.ts#L65-L77)、[Game.ts:908-912](../../assets/scripts/Game.ts#L908-L912)、[Game.ts:945-957](../../assets/scripts/Game.ts#L945-L957) | 手机只有 `sans-serif`；`strokeText` 再 `fillText`；showing 态峰值 22 次 `fillText` + 2 次 `strokeText` | 引入 `wx.loadFont` 子集字体（第 3 节）；字体栈保留系统回退；静态文本/按钮可按状态缓存（P2） |
| 8 | 21 张图全量预加载 + 无重试/分阶段；80 MiB 解码常驻 | [FourPaws.ts:84-114](../../assets/scripts/FourPaws.ts#L84-L114)、[Art.ts:1-25](../../assets/scripts/Art.ts#L1-L25) | 当前 `Promise.all` 一次性加载；失败只显示“请重新进入”，无日志/重试；构建里 `resources` 整包预加载 | 分核心/招式两段；失败重试 + 日志；分包/远程加载；必要时源图降采样/按需释放（第 4.7 节） |

### 2.2 宿主 / DOM / 平台 API

| 编号 | 位置 | 事实 | 微信影响 | 建议 |
| --- | --- | --- | --- | --- |
| R1 | [FourPaws.ts:24-38](../../assets/scripts/FourPaws.ts#L24-L38)、[FourPaws.ts:95-100](../../assets/scripts/FourPaws.ts#L95-L100) | `wx.createCanvas()` 首次调用是上屏 canvas、之后是离屏（官方）；`wx.createOffscreenCanvas` 只在**小程序** API 里（2.7.0 旧签名仅 webgl；2.16.1 新签名支持 `type:'2d'`），小游戏 API 导航未列 | Cocos `web-adapter` 已先创建上屏 canvas，所以现在安全；若平台层在引擎之前调用、或换非 Cocos 入口，会“偷走”上屏 canvas | 保持“引擎之后才调用”；可优先 `wx.createOffscreenCanvas({type:'2d',...})`（feature-detect）否则 `wx.createCanvas()`；把创建逻辑集中到 `platform/host.ts` |
| R2 | [FourPaws.ts:31,37](../../assets/scripts/FourPaws.ts#L31-L37)、[Sound.ts:10-12](../../assets/scripts/Sound.ts#L10-L12)、[tools/browser.ts](../../tools/browser.ts)、[Art.ts:25](../../assets/scripts/Art.ts#L25) | 浏览器分支用 `document.createElement` / `new AudioContext`；`HTMLCanvasElement` 等只是 TS 类型；`tools/browser.ts` 只在浏览器 | 微信没有 DOM（官方 Adapter 文档明确）；当前 `typeof wx !== 'undefined'` 分支正确；类型不代表运行时 | 平台判断收口到 `platform/host.ts`；WeChat 分支只用 wx API + Cocos 适配层；不要让 `tools/browser.ts` 进入微信构建 |
| R3 | [FourPaws.ts:51-72](../../assets/scripts/FourPaws.ts#L51-L72) | 要求 `ImageAsset.data` 不是 `ArrayBuffer.isView`，并断言是 `HTMLImageElement`；`asset.addRef()` 保活 | 当前 raw PNG 经 Cocos 图片加载得到 `Image`（adapter 的 `wx.createImage`），应可用；若启用压缩纹理/远程/分包后 data 类型变化会失败 | 明确 raw PNG；加载失败要能区分“资源缺失/类型不符”；在微信构建里打印实际 `typeof data` 一次；分包/远程路径统一经过 loader |
| R4 | [FourPaws.ts:74-114](../../assets/scripts/FourPaws.ts#L74-L114) | `start()` 异步加载 21 图 + `paper()` + 首次 `render()`；失败只改 Label；无超时/重试 | 启动慢、弱网/分包失败时卡在“猫咪准备中/加载失败”；`Label` 文本不跟随安全区 | 分阶段加载 + 进度 + 重试按钮；失败写日志；`onShow` 时若未完成可重试；加载 Label 加安全边距 |
| R5 | [FourPaws.ts:134-139](../../assets/scripts/FourPaws.ts#L134-L139) | `update` 无隐式暂停/可见性判断；`dt` 只 clamp 55ms | 切后台若引擎仍跑 rAF，会继续 tick/render/upload；音频也不会暂停；回前台 `dt` 被截断但动画状态可能不连续 | 用 `platform/lifecycle` 的 `visible` 门控 `update`；`onHide` 记录；`onShow` 重置 `lastTime` 并渲染一帧 |
| R6 | [FourPaws.ts:140-150](../../assets/scripts/FourPaws.ts#L140-L150) | 只释放 `frame/texture/images`；`bg`/`screen` 靠 GC；无 wx 监听器可注销 | 单场景下问题不大；若未来重启场景，注意 offscreen canvas 与音频 context 生命周期 | 平台层提供 `dispose()`；`audio.dispose()` 包 try/catch；场景销毁时注销监听 |
| R7 | [FourPaws.ts:65,100,140](../../assets/scripts/FourPaws.ts#L65-L100) | 加载提示用的 `Label` 是 Cocos 默认字体 | 中文字体由系统渲染，通常不豆腐；但与游戏内字体不一致 | 若要统一风格，加载页也用同一 `wx.loadFont` 或改为自绘 Canvas 文字 |
| R8 | `build/wechatgame/game.js:15,34,81` | 生成的入口使用已废弃的 `wx.getSystemInfoSync()`（2.20.1 起停止维护）并做 DPR 放大 | 仍可用；不会导致当前故障；但 `getWindowInfo/getAppBaseInfo/getDeviceInfo` 才是新 API | 业务层用新 API + 旧 API 回退；不要改引擎生成入口（除非必要） |

### 2.3 Canvas 2D API 差异

官方 [RenderingContext](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/RenderingContext.html) 声称实现 HTML Canvas 2D Context，但小游戏官方 typings（[wechat-miniprogram/minigame-api-typings](https://github.com/wechat-miniprogram/minigame-api-typings)）的注释明确写：“实现了 HTML Canvas 2D Context 定义的**大部分**属性、方法；iOS/Android 不支持的 2d 属性和接口：`globalCompositeOperation` 的 `source-in/source-out/destination-atop/lighter/copy`、`isPointInPath`”。项目没有使用这两个不支持项（好事），但以下仍需注意：

| 编号 | API/位置 | 现状与风险 | 证据 | 建议 |
| --- | --- | --- | --- | --- |
| R9 | `Path2D`/`clip(evenodd)`：[Drawing.ts:10-12,83-92](../../assets/scripts/Drawing.ts#L10-L92)、[Tail.ts:128-152,176-194](../../assets/scripts/Tail.ts#L128-L194) | 原生路径分支依赖 `new Path2D(svg)` + `c.clip(path,'evenodd')`；回退分支用 `InkPath` 逐段重建 + 非零环绕挖洞 | `Path2D` 2.11.0、`wx.createPath2D` 2.24.6；社区 `new Path2D()` 报错案例；本地 83 帧对比 Path2D 回退近等价（`path2d-pixel-compare.json`） | **微信端默认回退**，或安全探测；保留浏览器原生路径（`compare-archive` 仍走原生，不受影响） |
| R10 | `roundRect`：[Drawing.ts:93-109](../../assets/scripts/Drawing.ts#L93-L109) | 回退用二次贝塞尔，角部曲率与原生圆弧不同；每框 10 次调用 | `fallback-attribution.json`、`roundrect-fallback-micro.json` | 改 `arcTo`/`arc` 圆角；微信若原生缺失，视觉与调用量都更好 |
| R11 | `ellipse`：[Drawing.ts:110-130](../../assets/scripts/Drawing.ts#L110-L130) | 回退用 `save/translate/rotate/scale/arc/restore`，只影响路径；描边在 restore 之后，线宽不畸变 | `fallback-attribution.json`：0–30 px、最大 Δ28 | 保留；真机确认 `arc`+变换可用即可 |
| R12 | `c.filter`：[Game.ts:872](../../assets/scripts/Game.ts#L872) | 仅 `enemy()` 受击 79ms 内的 `brightness(1.42)`；官方社区答复“filter 接口暂不支持”，开发工具/PC 有效、真机无效；不报错 | 社区帖：[`canvas type=2d 的滤镜没有效果`](https://developers.weixin.qq.com/community/develop/doc/0008cc9f6e40c8f70102b938766000) | 微信端关闭（能力开关）；需要受击增亮就改用叠加色块/预渲染高亮图，别依赖 filter；浏览器保留以不改 archive 像素 |
| R13 | `shadowBlur`：[Game.ts:282-285](../../assets/scripts/Game.ts#L282-L285) | idle 3.5s 后进入 preview 高亮，`options(s)[0]` 最多 8–12 个 tile 都画 `shadowBlur=18`（初始板是 10 个，洗牌后保证 8–12）；部分 Android 会忽略 shadowBlur；性能风险高；每帧还重新计算 `options(s)`/`group()`（[Game.ts:254-256](../../assets/scripts/Game.ts#L252-L256)） | 代码 + 社区反馈；op 计数不含 shadow 内部成本 | 用预渲染光晕贴图/双层 alpha 圆角框替代；至少把“高亮组”缓存到棋盘变更时；真机对比有无 shadow 的 idle 帧 |
| R14 | 8 位 hex 颜色 | 见 Top 3；22 处 + `#fff`；渐变停靠点也受影响（如 `#671c35e3`、`#0e1c4cfa`） | 微信 canvas [Color 文档](https://developers.weixin.qq.com/miniprogram/dev/api/canvas/Color.html) 仅列 `rgb/rgba/#RRGGBB/颜色名`；`rgba` 精确换算在 Chrome 0 像素差（`rgba-conversion-parity.json`） | 全局替换为 `rgba`，保留精确 `a/255`；用 `evidence/hex-colors.json` 可直接改 |
| R15 | 渐变：`createLinearGradient/createRadialGradient`：[Game.ts:386,403,433,925](../../assets/scripts/Game.ts#L386-L925)、[SunAndMoon.ts:317,347,544](../../assets/scripts/SunAndMoon.ts#L317-L544)、[BallAndBear.ts:697,742](../../assets/scripts/BallAndBear.ts#L697-L742) | 每帧新建渐变；`cat1` 10+ 攻击峰值 **71 个渐变/帧**、127 次 stroke、212 次 fill；`halo()`/`beam()` 每个粒子一个渐变 | `canvas-op-counts.json` | 真机先测；若瓶颈：缓存常用光晕贴图、减少 `beam`/`halo` 数量、合并星空/光斑；不要盲目全局缓存（参数组合多） |
| R16 | `drawImage` 与离屏 canvas：[Game.ts:132,906](../../assets/scripts/Game.ts#L132-L906)、[Game.ts:510-516](../../assets/scripts/Game.ts#L510-L516) | 每帧 40–51 次 `drawImage`；`sprite()` 每次把整张 `pic`(1536×1024) 经 clip 画到画布；`bg` 离屏 canvas 再 `drawImage` 回主画布 | 官方开放数据域文档：主屏 canvas 不能被画到其他离屏 canvas（含 drawImage/texImage2D）；本项目是离屏→离屏，允许；`drawImage` 支持 Image/Canvas 源 | 真机验证 `drawImage(bg)`；若 `cat1` 待机/招式慢，考虑预裁 pose 贴图缓存（P2，需像素对比） |
| R17 | `clip` 数量：[Game.ts:258-296](../../assets/scripts/Game.ts#L258-L296)、[Tail.ts:174-194](../../assets/scripts/Tail.ts#L174-L194) | 每帧 `clip` 39–41 次（36 个 tile 圆角 + 棋盘裁剪 + 尾巴/鱼/舞台） | `canvas-op-counts.json` | 真机测；可选把 36 个 tile 预渲染成带圆角的小图（消除每 tile clip），或棋盘静态层缓存；不要先优化 |
| R18 | `getContext('2d',{alpha:false})`：[Game.ts:40](../../assets/scripts/Game.ts#L40) | 微信 `Canvas.getContext(string contextType)` 没有 options 参数；多余参数一般被忽略 | 官方 `Canvas.getContext` 文档 | 平台包装里 `try { cv.getContext('2d',{alpha:false}) } catch { cv.getContext('2d') }`；背景已不透明，`alpha` 不生效也不影响画面 |
| R19 | `Texture2D` 上传路径：[FourPaws.ts:98-100,138](../../assets/scripts/FourPaws.ts#L98-L100)、[FourPaws.ts:138](../../assets/scripts/FourPaws.ts#L138) | `uploadData(canvas)` → `copyTexImagesToTexture` → WebGL1 `gl.texSubImage2D(TEXTURE_2D, level, x, y, format, type, canvas)`（WebGL2 同理，非 MUTABLE_STORAGE/video 路径）；官方 `wxBindCanvasTexture` 说明 `texImage2D(...,canvas)` 等价 | Cocos 源码 `simple-texture.ts:151-180`、`webgl-commands.ts:2562-2595`；[wxBindCanvasTexture](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/WebGLRenderingContext.wxBindCanvasTexture.html)（2.0.0 起，3.13.0 起停止维护，仅 iOS 支持该专用接口，其他平台用等价 `texImage2D`）。**主代理模拟器反馈：动态纹理可正常渲染、无 JS 报错** | 模拟器已验证可用；真机仍需测黑屏/花屏/上传耗时；若真机不可用，再评估 `getImageData`→`copyBuffersToTexture`（慢）或直接 2D 上屏架构（5.6） |
| R20 | 纹理尺寸/格式：[FourPaws.ts:98-100](../../assets/scripts/FourPaws.ts#L98-L100) | 520×1024 为 NPOT；Cocos WebGL1 创建 NPOT 纹理会强制 `CLAMP_TO_EDGE`（`webgl-commands.ts:742-746`）；WebGL2 支持 NPOT；当前无 mipmap、`packable=false`、默认 LINEAR | 本机引擎源码 | 保持 1x RGBA8888；显式 `setWrapMode(CLAMP_TO_EDGE, CLAMP_TO_EDGE)` 更稳；不要改用 RGB565/RGB888 作为 canvas 源（WebGL 格式匹配与收益都不确定） |

### 2.4 性能 / GC / 启动

| 编号 | 位置 | 说明 | 建议 |
| --- | --- | --- | --- |
| R21 | [BallAndBear.ts:393-395](../../assets/scripts/BallAndBear.ts#L393-L395) | `restingBody()` 每帧 `new InkPath(tip)` + `mask.rect`，待机呼吸/尾巴动作持续分配 | 每只猫的 `mask/tip` 在 `rests` 初始化时预计算一次；`paintIdle` 只复用 |
| R22 | [Game.ts:851-854,900-904](../../assets/scripts/Game.ts#L900-L904) | `enemy()` 与 `render()` 每帧 `.slice().reverse().find(...)` | 改为反向 for 循环/缓存最后一个命中；无分配到帧 |
| R23 | [Game.ts:252-256](../../assets/scripts/Game.ts#L252-L256) | idle 3.5s 后每帧 `options(s)`（36 个 BFS + sort + Set）和 `group()`；攻击结束后 `options(s).length` 也会重算 | 棋盘/队列/攻击变化时缓存 `options`；预览高亮直接复用；注意 `refill()` 内部也大量调用 |
| R24 | [SunAndMoon.ts:150-170](../../assets/scripts/SunAndMoon.ts#L150-L170) | `ribbon()` 每次 new 20 个点数组、40 次 lineTo，多个 ribbon/帧；`chip()` 有 14–48 个闭包/粒子 | 先用上 `quality` 降低粒子数；GC 长帧真机确认后再复用数组 |
| R25 | [SunAndMoon.ts:312-414](../../assets/scripts/SunAndMoon.ts#L312-L414)、[SunAndMoon.ts:540-593](../../assets/scripts/SunAndMoon.ts#L540-L593)、[BallAndBear.ts:735-837](../../assets/scripts/BallAndBear.ts#L735-L837) | 终极攻击是临时分配与绘制高峰；`cosmos` 116 星 + 35 beam + 2 sigil + 8 magic；`sunsetScene` 38+65 streak + 48 chip；`finale` 58 粒子 + 48 爆发 + lightning | 真机定位峰值帧后按质量档降粒子/渐变；见 5.6 |
| R26 | [Game.ts:520-533](../../assets/scripts/Game.ts#L520-L533)、[Game.ts:534-561](../../assets/scripts/Game.ts#L534-L561)、[Board.ts:15-36](../../assets/scripts/Board.ts#L15-L36) | `refill()` 最多 1300 次 `fresh()+options()`；`init(false)` / 换棋盘触发；desktop 实测 swap 平均 0.15ms、max 0.8ms（Chrome），但低端手机可能放大 | 保留但设上限/缓存；真机测最坏 case；不要在主线程频繁触发 |
| R27 | [FourPaws.ts:84-114](../../assets/scripts/FourPaws.ts#L84-L114) | 启动一次性加载/解码 21 张图 + `paper()` + 第一帧；失败无重试 | 分阶段加载（核心→招式）+ 真实进度 + 超时/重试；真机用 Audits/自埋点测冷启动 |
| R28 | [BallAndBear.ts:333-556](../../assets/scripts/BallAndBear.ts#L333-L556) | 四猫随机待机（3–7s 触发），`restingBody`/`paintIdle` 带尾巴分段旋转；idle rest 帧 op 57–194（远低于攻击），但 cat1 待机用整张 `pic` + 遮罩 | 待机主风险是 36 tile clip/drawImage 与 3.5s 后的 shadow 高亮；四猫 rest 若真机掉帧再优化 |

### 2.5 音频 / 生命周期

| 编号 | 位置 | 风险 | 证据/建议 |
| --- | --- | --- | --- |
| R29 | [Sound.ts:13-26](../../assets/scripts/Sound.ts#L13-L26)、[FourPaws.ts:130](../../assets/scripts/FourPaws.ts#L130) | 只在首次触摸创建 `WebAudioContext` 并 `resume()`；无 `onShow`/`onHide`/`onAudioInterruption*`；切后台/来电/静音切走后不恢复；无销毁重建 | [音频指南](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/audio.html)：WebAudio 在 iOS 高性能模式特殊：基础库 ≥2.25.3 创建后需主动 `resume()`；iOS ≥17.5 退后台后需 **close + 重新创建**；退后台应 `suspend()`，回前台 `resume()`/重建；`onAudioInterruptionBegin/End`（API 页 2.6.2） |
| R30 | [Sound.ts:27-43](../../assets/scripts/Sound.ts#L27-L43) | `play` 未 try/catch；仅检查 `createOscillator`，若 `createGain`/`AudioParam.exponentialRampToValueAtTime`/`setValueAtTime` 缺失会在 `tick()` 里抛错；一次 k=4 会创建多个 oscillator+gain；Android 同时播放音频有上限（指南：InnerAudio 最多 10 个；WebAudio 也需节制） | 包一层 `try { ... } catch { disabled = true }`；检查 `ac.createGain`、`param.exponentialRampToValueAtTime`；`tone()` 已按 `sound` 开关，但 `Sound.play` 自己也要安全；真机验证 iOS 静音开关/音量 |
| R31 | [Sound.ts:44-47](../../assets/scripts/Sound.ts#L44-L47) | `close()` 未 catch；`dispose` 后异步回调可能访问已关闭 context（`currentTime`/`state`） | `close()?.catch?.(()=>{})`；销毁后不再调度 tone；`onShow` 时若 context 已 closed 则重建 |
| R32 | [FourPaws.ts:134-139](../../assets/scripts/FourPaws.ts#L134-L139) | 切后台无暂停/恢复；`onShow` 后首帧 `dt` 可能很大（当前 clamp 55ms，动画会跳一下）；audio 与游戏时钟不联动 | 隐藏时 `visible=false` 跳过 update；显示时重置 `last` 并渲染；音频恢复与 `onShow`/`onAudioInterruptionEnd` 绑定；不自动取消用户的“静音”选择 |
| R33 | [Sound.ts:22](../../assets/scripts/Sound.ts#L22) | `ac.resume?.()?.catch?.(()=>{})` 用了可选链，兼容返回 undefined/Promise；但 iOS 高性能下 `resume()` 不一定立即生效 | 创建后延迟 2s 再 `resume()` 的官方示例（2.25.3+ & `isIOSHighPerformanceMode`）；在 `onShow` 重试；`onstatechange` 观察 suspended |
| R34 | [Sound.ts](../../assets/scripts/Sound.ts) 与 `wx.setInnerAudioOption` | typings 明确：`setInnerAudioOption` 目前不兼容 `createWebAudioContext`；iOS 静音开关/`obeyMuteSwitch` 走 InnerAudio 才可调 | 不要期待 WebAudio 绕过静音开关；真机确认“静音键”场景；若必须外放/混音，再评估 InnerAudio（会引入资源文件，改变合成音效结构） |

### 2.6 安全区 / 胶囊 / 触摸 / DPR

| 编号 | 位置 | 现状/风险 | 建议 |
| --- | --- | --- | --- |
| R35 | [Game.ts:645-648](../../assets/scripts/Game.ts#L645-L648)、[Game.ts:672-690](../../assets/scripts/Game.ts#L672-L690)、[Game.ts:598-635](../../assets/scripts/Game.ts#L598-L635) | 所有可点区域是硬编码；暂停在右上 `x>444 && y<78`；底部按钮 `y>=944/950`；showing 控件 `y>=852/905/970`；与绘制坐标各写一份，改布局易错位 | 抽 `Layout` 对象/`hit(rect,x,y)`；`render` 和 `clickAt` 共用；测试同时断言“画面按钮位置=点击命中” |
| R36 | [Game.ts:909-913](../../assets/scripts/Game.ts#L909-L913)、[Game.ts:944](../../assets/scripts/Game.ts#L944) | 右上 HUD/暂停/装饰条落在胶囊区；HP 条右端可能被胶囊挡住；底部控件映射到各机型安全区边缘需核算 | 用 `safeArea`+`capsule` 计算；具体见 4.3（390×844 参考：胶囊 bottom=76 CSS；当前暂停区 CSS y=38–96.5、x=333–390） |
| R37 | [FourPaws.ts:123-132](../../assets/scripts/FourPaws.ts#L123-L132) | 触摸映射用 Cocos UI 坐标 + `convertToNodeSpaceAR`，不乘 DPR，**方向正确**；若改设计分辨率/布局，`x+260/y=512-local.y` 的常量映射需要跟着 layout 走 | 保持由 Cocos 处理坐标；把设计坐标→layout 区域验证写进测试；只处理 `getTouches().length === 1`/主触点，避免多指重复触发；胶囊/菜单区原生拦截，不要依赖点击它 |
| R38 | [FourPaws.ts:95](../../assets/scripts/FourPaws.ts#L95)、`build/wechatgame/game.js:34` | 微信端动态纹理固定 1x；主画布按 DPR 放大（iPhone DPR 3 → 1170×2304 物理）；1x 纹理被放大 2.25×（390 CSS 宽时），会偏软；2x 上传 ×4 | 默认 1x；将 `renderScale` 做成质量配置（1 / 1.25 / 1.5 / 2）；按真机上传耗时与观感决定；不建议默认 2x（见 5.5） |
| R39 | [Game.ts:74-78](../../assets/scripts/Game.ts#L74-L78)、[Game.ts:639-648](../../assets/scripts/Game.ts#L639-L648) | 窗口尺寸变化/折叠屏/分屏会改变 `windowWidth/Height/safeArea/capsule`；当前只在启动时无任何读取（连启动都没读） | `wx.onWindowResize`（2.3.0）重新计算 layout；Cocos 自己处理 viewport；动态纹理尺寸不变；`view.setDesignResolutionSize` 已设，重算 `offset/scale` 即可 |

### 2.7 平台能力缺口（更新、错误、日志、存储、屏幕、内存）

| 编号 | 能力 | 现状 | 建议（官方最低基础库见第 7 节） |
| --- | --- | --- | --- |
| R40 | 版本更新 | 未接 | `wx.getUpdateManager()`（1.9.90）；`onUpdateReady` → `showModal` → 用户确认后 `applyUpdate()`；先存设置/进度；不要在攻击/加载中强制重启；`onUpdateFailed` 记日志；开发工具可跳过 |
| R41 | 错误监听 | 仅 `FourPaws.start` 的 `catch` 里 `console.error`；无全局监听 | 启动早期注册 `wx.onError`（2.1.2）与 `wx.onUnhandledRejection`（2.10.0）；保留首 16 个去重错误；写实时日志/本地诊断；仍保留原始 `console.error`；不要吞错 |
| R42 | 日志 | 无 | `wx.getRealtimeLogManager()`：小游戏端 **2.14.4** 起（API 页写 2.7.1，指南/typings 写 2.14.4，按 2.14.4 兼容）；单条聚合日志 ≤5KB、≤200 次打印、每日 1000 万条、保留 7 天；只打阶段/首错/汇总，**不要逐帧打**；旧版回退 `wx.getLogManager({level:1})`（2.1.0）或 console |
| R43 | 本地存储 | 完全无存档/无设置持久化 | `wx.getStorageSync/setStorageSync`：单 key ≤1MB、总 ≤10MB；**只用于持久化，不要运行时状态传递，启动时少同步读写**；最少存：静音开关、模式（自由/闯关）、最高波次、是否看过引导；`try/catch`；带版本号；不存大数组/图片 |
| R44 | 屏幕常亮 | 未接 | 游戏进行中 `wx.setKeepScreenOn({keepScreenOn:true})`（1.4.0），离开小程序失效；在 `onShow`/开始游戏时调用；暂停/隐藏可关；不关键但体验好 |
| R45 | 内存告警 | 未接 | `wx.onMemoryWarning`（2.0.2）；官方指南：iOS 5s 内连续两次告警可能被销毁，建议收到一次后 `wx.triggerGC()`；在场景切换/释放资源后也可 triggerGC；可借此降质量档并记日志 |
| R46 | 帧率限制 | 未接 | `wx.setPreferredFramesPerSecond(fps)`（1–60，默认 60，修改 rAF 频率）；低端档 30fps；`onShow` 时重新应用（旧工程经验）；切 30fps 会同时把 tick/render/upload 频率减半 |
| R47 | 机型档位 | 未接 | `wx.getDeviceBenchmarkInfo`（3.4.5，异步，未知时返回 -1/0）；低版本用 `getDeviceInfo().benchmarkLevel`（仅 Android，3.4.5 起停止维护）；**iOS 无可靠档位** → 用实测帧时间降级；不要用档位承诺 FPS |
| R48 | 账号/环境 | 未接 | `wx.getAccountInfoSync().miniProgram.envVersion`（2.2.2，envVersion 2.10.0）：`develop/trial/release`，用于调试开关；`wx.getAppBaseInfo().enableDebug`（2.20.1）是用户可开关的调试状态，不能单独作为“正式版隐藏”的保证 |
| R49 | 分享/登录/云存档/广告/排行榜 | 均无 | 评估见 4.8；本期建议**不接**，只留接口/模块边界；不要为了“有微信能力”引入隐私授权或商业化，以免影响审核与范围 |

### 2.8 构建/包体（与运行时直接相关）

- 审计时 `build/wechatgame` 41.8 MB **超过 30 MB 总包限制**；主包（`game.js` + `cocos-js` + `assets` 中非分包资源）也远超 4 MB。当时 `game.json` 无 `subpackages`、`preloadBundles` 预加载 `resources`+`main`、21 张 PNG 全在 `resources` 里（`build/wechatgame/assets/resources/native` 38.18 MiB）。**主代理反馈：引擎已裁剪至 1.28 MiB，art 将走分包**；本节保留审计时观测，提醒运行时 loader 必须配合分包（4.7）。
- 根因：21 张 PNG 按原始尺寸进包 + 引擎/适配层。压缩 PNG 可降下载体积，但**解码内存不变**；要同时考虑分包/远程资源 + 源图降采样（由素材/分包任务处理，本报告只列运行时接口影响）。
- 运行时加载方案要配合：`FourPaws` 目前假设 21 张图都在 `resources` 且 `Promise.all` 一次加载；若拆分包/远程，必须改为分阶段 loader（第 4.7 节），否则会“资源缺失直接加载失败”。
- `wx.loadSubpackage`（2.1.0）可加载分包；`wx.preDownloadSubpackage` 的小游戏 API 页写 2.27.3，指南写 3.4.9，且 API 页注明**目前只开放 workers 分包**——不要用它预下载普通美术分包；普通分包用 `wx.loadSubpackage`（或首屏后自行下载远程资源）。
- `game.json` 需配置 `deviceOrientation: portrait`；当前已有。`networkTimeout` 已有；远程资源域名需在 MP 后台配置合法域名；这类属于发布配置，不在本次审计改动范围。

---

## 3. 字体与中文显示（专项）

### 3.1 现状与手机上的真实表现

- [Game.ts:66](../../assets/scripts/Game.ts#L66)：`c.font = 'bold ' + sz + 'px KaiTi,STKaiti,"Microsoft YaHei",sans-serif'`；所有游戏内文字都走 `txt()`（[Game.ts:65-77](../../assets/scripts/Game.ts#L65-L77)）。
- 手机上 `KaiTi`/`STKaiti`/`Microsoft YaHei` 通常都不存在，浏览器/Canvas 会回退到 `sans-serif`（系统默认字体，iOS 为苹方/黑体，Android 为 Roboto/思源黑/厂商字体）。
  - **中文一般不会显示成豆腐块**（系统 `sans-serif` 含中文）；但楷体/手写风格丢失，视觉会偏现代黑体。
  - `bold` 对缺失字体可能被合成粗体或忽略；`strokeText` 描边有时会让缺字/细字更明显。
  - 开发机 Windows 有楷体/微软雅黑，容易掩盖问题；旧工程就曾因 Windows 系统字体掩盖 `·`、`›` 缺字，到微信战报才暴露方块。**必须在真机/微信模拟器上看中文与标点**。
- 当前 `txt()` 每帧都重设 `font`，且标题/按钮用 `strokeText + fillText`；showing 模式峰值约 22 次 `fillText` + 2 次 `strokeText`。字体回退和文字栅格化在手机上可能比桌面慢，属于 P2 优化项。

### 3.2 旧工程可复用的许可与子集经验（只读参考，不照搬 Godot）

位置：`E:\Godot\Project\mimi\Assets\Fonts\`、`tools/prepare_wechat_assets.py`、`tools/wechat_asset_profile.json`、`skills/mimi-game-dev/references/wechat-workflow.md`、`design/platform/wechat-adaptation-2026-10-23.md`。

- **MaoKen TangYuan（猫啃糖圆体）**：`Assets/Fonts/TangYuan/MaoKenTangYuan-beta0.12-20210702.ttf`，约 **2.88 MB**；`LICENSE.txt` 含 Kosugi Maru（Apache-2.0）、Varela Round（OFL）、jf open huninn（OFL）与 MaoKen TangYuan（**SIL OFL 1.1**）；OFL 保留字体名 `TangYuan`、`Tang Yuan`、`糖圆`。旧工程子集时把内部 family 改为 `Mimi Rounded Subset`，并保留完整 `LICENSE.txt`。**本次实测：TangYuan 原字体只有 7,528 个 cmap 字形，缺本游戏要用的 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212)**；其中 `·` 用于“下一击 · 猫名”（[Game.ts:950](../../assets/scripts/Game.ts#L950)），`−` 用于伤害数字（[Game.ts:892](../../assets/scripts/Game.ts#L892)、[987](../../assets/scripts/Game.ts#L987)），都在正式玩法里。
- **ZCOOL KuaiLe（站酷快乐体）**：`Assets/Fonts/ZCOOLKuaiLe/ZCOOLKuaiLe-Regular.ttf`，约 **1.51 MB**；`OFL.txt` + `METADATA.pb`，**SIL OFL 1.1**；旧工程子集 family `Mimi Playful Subset`，微信产物 `licenses/ZCOOLKuaiLe-OFL.txt` 与源文件 SHA-256 一致。**本次实测：只有 7,053 个 cmap 字形，仅缺 `½`(U+00BD)**——它只在调试慢放标题 [Game.ts:956](../../assets/scripts/Game.ts#L956) 使用；正常玩法字符全覆盖。
- 旧工程子集做法（`prepare_wechat_assets.py`）：扫描脚本/文案字符 + 常见标点/数字/符号 + 保留范围和 FreeType 对齐参考字；`fontTools`（`recalcBBoxes=False`、`recalcTimestamp=False`，不随意丢 hinting/bbox）裁剪；**修改后的字体不能冒用保留字体名**（改 name table）；检查裁剪后是否丢了原字体支持的字符；源 TTF 不替换；许可随包；旧工程两个字体在 PCK 里合计约 3.1 MB（因为它保留了较宽的 keep_ranges 和 autohint 参考字，不是 Mimi 所需的最小集）。
- 旧工程另一条经验：`wx` Web 环境不能依赖 Windows 中文字体；要显式保证缺字/标点覆盖，并用禁用系统回退的方式验证字形。
- **LXGW WenKai（霞鹜文楷）** 是更贴近当前楷体风格的候选：OFL 1.1，保留字体名 “霞鹜”“霞鶩”“落霞孤鹜”“落霞孤鶩”“LXGW”；完整 Medium 25.8 MB、46,926 cmap 字形，必须子集；上游：<https://github.com/lxgw/LxgwWenKai>（本次用 v1.530 的 `LXGWWenKai-Medium.ttf`）。**本次实测：274/274 字符全覆盖（含 `·`、`−`、`½`、`–`、`…`、`，`）**，是首选。

### 3.3 Mimi 实际字符集

对 `assets/scripts/*.ts` 全源码与字符串字面量扫描（`evidence/mimi-characters.txt`、`mimi-characters.json`）：

- CJK 唯一字符：**155**（全源码与字面量一致；注释没有引入额外 CJK）。
- 非 CJK（字面量）：**71**，含数字、ASCII、`" #()+,-./:·½–…−，` 等。
- 合并建议子集：**226 个字符**；实际生成时额外加入完整可打印 ASCII `0x20–0x7E` + 常用标点，共 **274 个字符**（`assets-wechat/fonts/charset.txt`）。比旧工程“保留整段 Unicode 范围 + autohint 参考字”的集合小得多。**实际产物（fontTools 4.67.0 子集，保留 bbox/hinting、保留版权/许可 name 记录、改名 family）**：
  - `mimi-kai-medium-subset.ttf`（LXGW WenKai Medium v1.530）：**133,112 B（约 130 KiB）**，覆盖 274/274，family `MimiKaiSubset`；
  - `mimi-rounded-subset.ttf`（TangYuan beta0.12）：**70,528 B**，覆盖 271/274，缺 `·`、`½`、`−`，family `MimiRoundedSubset`；
  - `mimi-playful-subset.ttf`（ZCOOL KuaiLe）：**39,292 B**，覆盖 273/274，缺 `½`，family `MimiPlayfulSubset`。
  - 生成报告：`assets-wechat/fonts/subset-report.json`；字形样张（含 274 字符全集、normal/bold 对比、TangYuan/ZCOOL 缺字回退）：`docs/wechat/evidence/font-specimen.png`。
- 需重点检查字形覆盖的符号：`·`(U+00B7)、`½`(U+00BD)、`–`(U+2013)、`…`(U+2026)、`−`(U+2212)、`，`(U+FF0C)；旧工程 TangYuan 就缺 `·`、`›`。任何新增文案/分享文案/错误提示要重新扫描并检查 cmap；如果选择只子集当前字符，未来改文案必须重跑子集，不能漏字。

### 3.4 建议方案（按优先级）

**方案 A（推荐，保留楷体风格）：LXGW WenKai Medium 子集 + `wx.loadFont` —— 本次已产出可直接使用的文件**

1. 已生成：`E:\KamGame\Mimi\assets-wechat\fonts\mimi-kai-medium-subset.ttf`（源：LXGW WenKai Medium v1.530，SHA-256 `f4b8a34d…`；输出 SHA-256 `e334f7e8…`；133,112 B；family `MimiKaiSubset`；`OFL-LXGWWenKai.txt` 原样保留；name table 已改名，未冒用保留名）。源 TTF 未放入包内/仓库，README 记录了下载 URL 与 SHA-256。**注意**：`assets-wechat/fonts` 不在 Cocos `assets/` 下，不会自动进包；需复制到 `build-templates/wechatgame/fonts/` 或构建脚本复制到 `build/wechatgame/fonts/`。
2. 用 `fontTools` 按第 3.3 节 226 字 + 完整 ASCII + 常用标点（共 274 字符）生成子集；保留 bbox/hinting、版权/OFL name 记录；仅改 family/full/PS 名；脚本 `assets-wechat/fonts/tools/subset-fonts.py` 可重复执行，输出报告/字符集/缺字检查。
3. 在微信构建产物里放固定路径，例如 `fonts/mimi-kai-medium-subset.ttf`（`build-templates/wechatgame/fonts/` → 构建后 `fonts/`；Cocos 的 build-templates 会复制到输出；不要依赖 `assets/resources` 的哈希路径直接给 `wx.loadFont`）。确认 `wx.loadFont` 的路径相对代码包根；如路径不生效，试 `/fonts/...` 或 `wxfile://` 并保留回退。
4. 在 `FourPaws.start()` 首次 `render()` 之前：
   ```ts
   // platform/fonts.ts（示意）
   let family: string | null = null;
   export function loadGameFont() {
     try {
       if (typeof wx !== 'undefined' && typeof wx.loadFont === 'function') {
         family = wx.loadFont('fonts/mimi-kai-medium-subset.ttf'); // 代码包相对路径
       }
     } catch (e) { family = null; }
     return family; // 通常为 "MimiKaiSubset"；失败为 null，走系统回退
   }
   export function fontStack(size: number, bold = false): string {
     const fallback = 'KaiTi, STKaiti, "Microsoft YaHei", sans-serif';
     return (bold ? 'bold ' : '') + size + 'px ' + (family ? `"${family}", ` : '') + fallback;
   }
   ```
   注：LXGW Medium 本身是 500 字重；建议先用 `normal`（Medium 轮廓 + 现有 `strokeText`），样张里 `bold` 在 Chrome 会合成加粗，微信真机是否合成需实测；TangYuan/ZCOOL 为 400，`bold` 同样依赖合成。返回的 family 优先用返回值，不要只硬编码。
   `txt()` 里用 `c.font = fontStack(sz)`；`wx.loadFont` 返回 `null` 时自然回退到系统字体栈；不要让 `family` 变成 `"null"`。
5. `wx.loadFont` 事实（官方页/typings 均未标注最低基础库）：`string wx.loadFont(string path)`，支持本地路径/代码包路径，成功返回 family，否则 `null`（[官方文档](https://developers.weixin.qq.com/minigame/dev/api/render/font/wx.loadFont.html)；小游戏 typings 同）。社区有字体因 name 表/文件信息导致加载失败的报告；**必须用真正要发布的子集文件在 iOS/Android/模拟器各测一次**；若加载失败，保留系统回退，不阻断游戏。若微信版本对 path 形式有要求（前导 `/`/`wxfile://`），以真机返回值为准。
6. `bold`：若子集只有 Regular，微信可能不合成粗体 → 标题主要靠 `strokeText` 描边保持厚度；可对自定义字体用 `bold` 与 `normal` 各截一次图比较；必要时改字重或使用更粗的 OFL 字体。
7. 加载页的 Cocos `Label` 不受这套字体影响；如果要求统一，可把加载页也改为自绘或使用同 family（`Label` 走引擎字体系统，不一定与 Canvas 的 `wx.loadFont` 共享；需单独验证中文显示）。

**方案 B（复用旧工程许可）：TangYuan 或 ZCOOL KuaiLe 子集 + `wx.loadFont` —— 也已产出文件**

- 文件：`mimi-rounded-subset.ttf`（70,528 B，`MimiRoundedSubset`，缺 `·`、`½`、`−`，其中 `·`/`−` 是正式文案，需接受系统回退或改文案/换字体）；`mimi-playful-subset.ttf`（39,292 B，`MimiPlayfulSubset`，只缺调试用的 `½`，风险最低的旧工程备选；或把 `½` 改成 `1/2`）。许可文件都在 `assets-wechat/fonts/`；`TangYuan` 的 `LICENSE.txt` 包含多份许可，整份保留；ZCOOL 保留 `OFL.txt`/`METADATA.pb`。
- 风格：TangYuan 圆润适合标题/正文；ZCOOL 更活泼；两者都不是楷体，若用户明确要楷体，选方案 A。样张见 `docs/wechat/evidence/font-specimen.png`。
- 字体源文件建议放仓库非运行时位置（如 `assets/fonts/` 或 `docs/wechat/fonts/`），构建模板只放子集产物；源 TTF 不直接进微信包。

**方案 C（MVP 不做字体）：仅保留系统回退**

- 中文可读，但 UI 风格与桌面预览差异大；`bold`/描边在部分 Android 字体上观感不稳。若时间极紧，先做 C，但要在验收里明确“字体风格未保留”，并确保 `txt()` 的 fallback 栈和标点不出现方块（特别检查 `·`、`−`、`½`、`…`）。
- **不建议**继续把 `KaiTi/STKaiti` 当唯一字体；它们在手机上根本不存在。
- **建议**：既然子集只有 130KB（LXGW）/39–71KB（旧工程），直接走方案 A；这也让加载页/标题/招式名的风格与当前桌面版最接近。

### 3.5 字体验证清单

- [ ] 真机/模拟器截图：20 个招式名、5 个档位、4 个猫名、按钮、标题、伤害数字、`·`/`−`/`½`/`…`/`，` 全部有字形，无方块/缺字。
- [ ] `wx.loadFont` 返回非空；`c.font` 中 family 正确生效（可临时用明显不同的字体验证）。
- [ ] 字体加载失败/旧基础库：自动回退系统字体，无异常；`loadFont` 调用失败不阻断首帧。
- [ ] 已生成子集：`assets-wechat/fonts/`（LXGW 133,112 B / TangYuan 70,528 B / ZCOOL 39,292 B）与许可；样张 `docs/wechat/evidence/font-specimen.png` 无豆腐块；缺字结论同上。
- [ ] 子集脚本可重复：扫描范围、缺失字符检查、SHA-256、OFL/许可随包；换文案后重跑。
- [ ] 安装包增量可接受（记录子集字节数，与 30MB 总包/4MB 主包限制一起算）。
- [ ] 若使用旧工程字体：`LICENSE.txt`/`OFL.txt` 与源文件一致，保留字体名未冒用。

---

## 4. 面向 lead 的最小改造方案

> 原则：把微信差异收口到 `assets/scripts/platform/*`，核心 `Board/Catalog/Drawing/Tail/SunAndMoon/BallAndBear` 尽量少动；不改变玩法数值、画面和现有浏览器测试语义（必要时更新测试坐标并增加 layout 测试）。以下接口是建议，不是已实现代码。

### 4.1 模块边界（推荐新增 `assets/scripts/platform/`）

```text
assets/scripts/platform/
  types.ts        // 平台无关类型：WindowMetrics、Insets、DesignRect、Quality、Hooks、StorageLike、LogSink
  host.ts         // wx/browser 探测；窗口/胶囊/账号/设备/帧率/屏幕常亮/存储/更新/日志/音频 的 feature-detect 封装
  layout.ts       // 纯函数：wx 指标 + 设计 520x1024 -> 设计坐标安全区/胶囊避让/各控件矩形
  lifecycle.ts    // onShow/onHide/onAudioInterruption*/onWindowResize/onMemoryWarning/错误监听 注册与派发
  audio.ts        // Sound 的宿主：create/resume/suspend/recreate/close；能力探测；iOS 高性能策略
  storage.ts      // 版本化本地 KV：设置/进度；浏览器 localStorage 回退
  log.ts          // 错误去重、实时日志/LogManager 批量、阶段事件、快照
  update.ts       // getUpdateManager：onUpdateReady/onUpdateFailed/applyUpdate 流程
  debug.ts        // 调试开关、质量档、隐藏入口、metrics 开关
  metrics.ts      // 帧耗时/上传/长帧/启动/加载 指标环形缓冲与快照
  fonts.ts        // wx.loadFont + 字体栈（见 3.4）
```

`host.ts` 建议接口（全部 `try/catch` + feature-detect，失败返回安全默认值）：

```ts
export type PlatformKind = 'wechat' | 'browser';
export interface WindowMetrics {
  windowWidth: number; windowHeight: number; pixelRatio: number;
  screenWidth: number; screenHeight: number; screenTop: number;
  safeArea?: { left: number; top: number; right: number; bottom: number; width: number; height: number };
}
export interface Host {
  kind: PlatformKind;
  envVersion?: 'develop' | 'trial' | 'release';
  debugEnabled: boolean;
  getWindowMetrics(): WindowMetrics;           // getWindowInfo(2.20.1) -> getSystemInfoSync()
  getCapsuleRect(): { left:number; top:number; right:number; bottom:number } | null;
  setKeepScreenOn(on: boolean): void;          // 1.4.0
  setPreferredFps(fps: number): void;          // 1-60
  getBenchmark(): Promise<{ benchmarkLevel: number; modelLevel: number } | null>; // 3.4.5
  createCanvas(w:number,h:number): CanvasLike; // 引擎后：wx.createOffscreenCanvas? 否则 wx.createCanvas()
  createAudio(): AudioLike | undefined;        // wx.createWebAudioContext (2.19.0)
  loadFont(path: string): string | null;
  storageGet<T>(key: string, fallback: T): T;
  storageSet(key: string, value: unknown): void;
  onShow(cb: (res?: any) => void): void;
  onHide(cb: () => void): void;
  onAudioInterruptionBegin(cb: () => void): void;
  onAudioInterruptionEnd(cb: () => void): void;
  onWindowResize(cb: (size: { windowWidth:number; windowHeight:number }) => void): void;
  onMemoryWarning(cb: (level?: number) => void): void;
  onError(cb: (message: string) => void): void;
  onUnhandledRejection(cb: (reason: unknown) => void): void;
  getUpdateManager(): UpdateLike | null;
  getRealtimeLog(): LogLike | null;            // 2.14.4+；否则 getLogManager (2.1.0) / console
  triggerGC(): void;
  now(): number;                               // performance.now?.() ?? Date.now()
}
```

`lifecycle.ts` 建议把事件转成 `{visible, audioInterrupted, memoryWarned}` 状态 + 回调，避免各处重复 `wx.on*`。

### 4.2 `FourPaws` 的最小改动点（伪代码）

```ts
// 建议：把平台对象从外部注入；browser 入口传 browserHost，WeChat 入口自动 new WxHost。
const host = createHost();
const layout = computeLayout(host.getWindowMetrics(), host.getCapsuleRect());
const game = createGame(cv, images, host.createCanvas, audio.play, {
  layout, debug: host.debugEnabled,
  fontStack: loadGameFont(),
  caps: { filter: host.kind !== 'wechat', nativePath: host.kind !== 'wechat' }, // 见 4.10
});

update(dt: number) {
  if (!this.game || !this.texture || !this.screen) return;
  if (!lifecycle.visible) return;                 // 切后台：既不 tick，也不上传
  if (this.paused && !this.dirty) return;         // 暂停：仅首次/点击时重绘
  const t0 = now();
  this.game.tick(Math.min(55, dt * 1000));
  const t1 = now();
  this.game.render();
  const t2 = now();
  this.texture.uploadData(this.screen);
  const t3 = now();
  metrics.frame({ tick: t1 - t0, render: t2 - t1, upload: t3 - t2, visible: true, scene: this.game.inspect().attack?.k ?? -1, paused: this.game.inspect().paused });
  this.dirty = false;
}

onShow() {
  lifecycle.visible = true;
  this.last = 0;                 // 下次 dt 不跳变
  this.audio.resumeOrRecreate(); // 见 4.4
  this.dirty = true;
  host.setKeepScreenOn(true);
}
onHide() {
  lifecycle.visible = false;
  this.audio.suspend();
}
```

- 暂停状态检测：`game.inspect().paused` 已暴露（[Game.ts:1010-1025](../../assets/scripts/Game.ts#L1010-L1025)），但 `onTouch` 触发 `clickAt` 后要置 `dirty=true`；`onShow`/`onHide`/切质量档/恢复也要置 `dirty=true`。或者在 `Game` 上暴露 `needsRender()`/`setDirty()`；当前 `clickAt` 内会切状态，`FourPaws.onTouch` 可在调用后置 `dirty`。
- `audio.unlock()` 保持在 `onTouch` 里同步调用（用户手势内），但创建失败/需 resume 的逻辑交给 `platform/audio.ts`。
- `onDestroy`：`lifecycle.dispose()`、`audio.dispose()`、`metrics.flush()`、取消未完成的加载/更新提示。

### 4.3 安全区 / 胶囊布局（可直接落地的公式）

**坐标系**：设计空间 520×1024；`SHOW_ALL` 下：

```ts
const scale = Math.min(windowWidth / 520, windowHeight / 1024);
const offsetX = (windowWidth - 520 * scale) / 2;
const offsetY = (windowHeight - 1024 * scale) / 2;
const toDesignX = (cssX: number) => (cssX - offsetX) / scale;
const toDesignY = (cssY: number) => (cssY - offsetY) / scale;
```

**窗口坐标归一化**：`getWindowInfo` 的 `safeArea` 可能缺失（官方明确要求兼容）；`getMenuButtonBoundingClientRect` 坐标以屏幕左上角为原点（官方）。若窗口从 `screenTop` 开始，则：

```ts
const st = metrics.screenTop || 0;
const safe = metrics.safeArea ?? { left: 0, top: 0, right: metrics.windowWidth, bottom: metrics.windowHeight };
const safeTop = clamp(safe.top - st, 0, metrics.windowHeight);
const safeBottom = clamp(safe.bottom - st, 0, metrics.windowHeight);
const safeLeft = clamp(safe.left, 0, metrics.windowWidth);
const safeRight = clamp(safe.right, 0, metrics.windowWidth);
const cap = capsule ? { left: capsule.left, top: capsule.top - st, right: capsule.right, bottom: capsule.bottom - st } : null;
```

> 真机核对：在 `getWindowInfo` 里打印 `windowWidth/windowHeight/screenTop/safeArea`、`getMenuButtonBoundingClientRect`，确认上面的 `- screenTop` 是否正确；若 `safeArea` 已是窗口坐标（`safe.top` 接近 0）则不要再减。旧工程经验是“按 host 的 windowWidth/windowHeight 换算，safeArea/capsule 用 host 窗口单位，考虑 screenTop”。

**参考数据（旧工程模拟器实测，不是 Mimi 实测）**：390×844 下 `safeArea.top=47`、`safeArea.bottom=810`、胶囊 `bottom=76`，操作区从 84 到 810。按本公式（offsetY=38, scale=0.75）：`safeTopDesign=(47-38)/0.75≈12`、`safeBottomDesign≈1029`、胶囊底 `(76-38)/0.75≈50.7`。

**建议的具体布局**（保持舞台/棋盘/底部控件不动，只动顶栏）：

```ts
// 1) 顶栏垂直位置：避免状态栏/安全区；保持在舞台 clip(y=77) 之上。
const safeTopDesign = Math.max(0, toDesignY(safeTop));
const hudY = clamp(safeTopDesign + 4, 27, 47);       // 原 HP 条 top=27；最高 47 → bottom=77
const hudDy = hudY - 27;
const hudBottom = hudY + 30;                          // HP 高 30

// 2) 胶囊避让：只对顶栏做水平避让；胶囊位于右上角。
const capDesign = cap ? { left: toDesignX(cap.left), right: toDesignX(cap.right), top: toDesignY(cap.top), bottom: toDesignY(cap.bottom) } : null;
const capOverlapsHud = !!capDesign && capDesign.left < 520 && capDesign.bottom + 8 > hudY && capDesign.top < hudBottom + 8;
const topRightLimit = capOverlapsHud ? Math.min(520, capDesign!.left - 8) : 520;

// 3) 新布局（设计坐标）：
//    - 暂停按钮：左上，避开胶囊；尺寸 40x26，y=hudY+2
const pauseRect = { x: 14, y: hudY + 2, w: 40, h: 26 };
//    - 标题：居中在 x=106（原 76），给暂停按钮让位；只在 showing 之外？原逻辑所有状态都显示标题
const titleRect = { cx: 106, cy: hudY + 15, size: 27 };
//    - HP 条：左侧从 145 不变，右端不超过 capsule 左缘-8，且不超过原 436
const hpLeft = 145;
const hpRight = Math.min(436, topRightLimit - 8);
const hpW = Math.max(140, hpRight - hpLeft);          // 390×844 若胶囊 left≈296 → 设计≈395 → hpW≈242
const hpRect = { x: hpLeft, y: hudY, w: hpW, h: 30 };
//    - 原装饰条 x=467/481：改成暂停按钮内两条竖线，不再占用右上角。
```

- **390×844 检查**：`hudY=27`，`hudBottom=57`；暂停矩形 CSS x=10.5–40.5、y=29–48.5；完全避开胶囊（约 x=296–382、y=51–76）；HP 条右端在胶囊左侧；标题中心 CSS≈79.5、范围约 49–110，不与暂停/HP 重叠。原暂停命中区域 CSS x=333–390、y=38–96.5 与胶囊重叠的问题消失。
- **360×640 检查**：若 `safeTop` 使 `safeTopDesign≈38`，则 `hudY≈42`、`hudBottom≈72`，仍在舞台 y=77 之上；底部控件 y=1009 → CSS 630.6，安全；若 `safeTop` 很大，`hudY` 被 clamp 到 47、`hudBottom=77`，刚好贴舞台顶。需要真机/模拟器确认 `safeTop` 实测值。
- **底部控件**：当前最后一行到 y=1009（showing 的按钮到 1016）。按 390×844 安全底≈1029、412×915/430×932 计算都在安全区内；仍建议 `bottomLimit = toDesignY(safeBottom)`，把 `y` 限制到 `bottomLimit - 4`，并在 `layout` 里返回 `controlsBottomY`；若未来刘海屏底部安全区更大，自动上移。底部按钮的 `x` 范围也应在 `safeLeft/safeRight` 内（竖屏通常为 0/520）。
- **渲染/命中统一**：把 `render()` 中 `txt(...42)`、`box(145,27,...)`、`box(467/481,...)`、暂停图标，以及 `clickAt` 的 `x > 444 && y < 78`、底部/`showing` 区域，全部改用 `layout.*`；`tests/game.cjs:81` 目前点 `(480,47)` 暂停，需改成点 `layout.pauseRect` 中心。建议 `layout` 是纯函数并写 fixture 测试（360×640、390×844、412×915、无 safeArea、无胶囊、胶囊与安全区重叠、PC 宽屏）。
- **不要**把整个 520×1024 背景缩进安全区：当前 `paper`/背景画满 520×1024，`SHOW_ALL` 外侧是相机清屏色；保持背景全幅，只让 HUD/按钮避让。
- **胶囊触摸**：右上胶囊由微信原生覆盖、触摸不会传给游戏；所以把暂停移到左上同时也解决了“胶囊挡住暂停”的点击问题。
- **窗口变化**：`wx.onWindowResize` 后重算 `layout`；若 `pauseRect`/HUD 位置变化，`dirty=true` 重绘；Cocos 自己更新 viewport。`FourPaws.start` 的 `view.setDesignResolutionSize` 只在启动调用一次即可（SHOW_ALL 会随窗口自适应）。

### 4.4 音频方案（`platform/audio.ts` + 改造 `Sound.ts`）

1. `Sound` 保留现有“首次触摸解锁”与合成音色；把 `create/close` 注入改为 host 对象：`{ create(): WebAudioLike | undefined; suspend(): void; resume(): Promise<void>|void; recreate(): WebAudioLike | undefined }`。
2. 生命周期：
   - `unlock()`：在用户手势内创建 context；如果 iOS 高性能模式且 `SDKVersion >= 2.25.3`，按官方示例在 2.0s 后再 `resume()` 一次；同时处理 `onstatechange`。
   - `onHide`：`context.suspend()`；记录 `hidden`；停止 tick/upload。
   - `onShow`：如果 iOS ≥17.5 且 `GameGlobal.isIOSHighPerformanceMode`：`close()` 后重新创建 context（旧节点/音效调度失效，重新 `unlock/resume`）；否则 `resume()`；如果 `onAudioInterruptionBegin` 期间未结束，等待 `End`。
   - `onAudioInterruptionBegin`：`interrupted=true; suspend()`；`onAudioInterruptionEnd`：`interrupted=false; if (!hidden && !muted) resume()`。
   - 用户点“静音”只影响 `tone()` 的调用（当前 `sound` 布尔），不要 `close` context；取消静音后在下一帧/下次 `onShow` 确保 resume。
3. `play` 安全：`if (!ac || disabled) return; try { ... } catch (e) { disabled = true; log.warn('audio disabled', e) }`；检查 `createOscillator/createGain` 与 `exponentialRampToValueAtTime/setValueAtTime` 是否存在；`when`/`duration` 用 `Math.max(0, ...)`；不 `connect` 多次；每帧音效数量已有上限（k=4 约 10+ 个 oscillator）；如真机音频延迟/爆音，再考虑合并音效或限制并发。
4. 平台差异：`wx.createWebAudioContext` 2.19.0+；若旧基础库没有，禁用音效并记录，不要抛错；`AudioContext`/`webkitAudioContext` 仅浏览器；`setInnerAudioOption` 不兼容 WebAudio（typings 注记），不要用它控制 WebAudio 静音键；iOS 静音开关/扬声器行为在真机验收。
5. 测试：首次点击有声音；切后台/回前台有声音；来电/微信语音中断后恢复；iOS 17.5+ 高性能模式（若目标覆盖）回前台；静音开关；连续 4 个 k=4 无爆音/无崩溃；`onDestroy` 后无异常。

### 4.5 本地存储（`platform/storage.ts`）

- 当前无存档需求也能受益：至少持久化 `sound`（静音）、`free`（模式）、最高波次/最高连击、是否看过引导；可选 `selected`（上次选的猫）。
- 建议 schema：`mimi.v1.settings = { sound:boolean, free:boolean, selected:number, bestRound:number, bestWave?:number, tutorialSeen:boolean }`，JSON 序列化；`wx.getStorageSync('mimi.v1.settings')` 返回 `''` 表示缺失；不要存 `s.b` 大数组（只有 36 个数字也可存，但先想清楚是否需要跨会话续局；最小不做续局）。
- `try/catch` 包裹（存储满/权限）；写入频率：设置变更时、离开棋盘/结算时；不要每帧写；启动时只读一次，避免官方提示的“启动过多同步读写影响耗时”。
- 浏览器 preview 用 `localStorage` 回退；测试数据可用 `?reset=1` 或 `#studio` 不持久化；正式版不要因读档失败阻断游戏（默认值）。
- 云存档/账号：见 4.8；本地已足够本期。

### 4.6 错误、日志、更新（`platform/log.ts` + `update.ts`）

- 早期注册（`onLoad`/`start` 最前）：
  ```ts
  wx.onError((e) => log.error('wx.onError', e?.message ?? e));          // 2.1.2
  wx.onUnhandledRejection((e) => log.error('wx.onUnhandledRejection', e?.reason ?? e)); // 2.10.0
  ```
- `log.ts`：
  - 收集：`firstError`、`uniqueErrors`（≤16，计数、首末时间、来源）、最近事件（≤32：boot/load-stage/first-frame/show/hide/audio/update/memory/quality）、`metrics.snapshot()`（仅调试/汇总）。
  - 输出：`console.error/warn` 保留原始错误；`wx.getRealtimeLogManager()`（2.14.4+）每 10s 或阶段切换上报一条 **≤5KB 的聚合摘要**（不是每帧/每错误一条）；无实时日志时用 `wx.getLogManager({level:1})`（2.1.0）或 console；`setFilterMsg('mimi')` 可选。
  - 本地诊断：可把首错/摘要写 `wx.setStorageSync('mimi.v1.diag', ...)`（≤几 KB）或 `wx.env.USER_DATA_PATH` 文件（旧工程用了 FS；本期非必需）；不要包含用户身份信息；不要因诊断失败影响游戏。
  - 加载失败：在 `FourPaws.start` 的 catch 里 `log.error`，UI 显示“重试”按钮（而不是只让用户重新进入）；可保留原错误文案。
- `update.ts`：
  ```ts
  const um = host.getUpdateManager(); // 1.9.90；devtools/PC 可能无实际更新
  um?.onUpdateReady(() => {
    pendingUpdate = true;
    wx.showModal({ title: '更新提示', content: '新版本已准备好，是否重启更新？',
      success: (r) => { if (r.confirm) { saveProgress(); um.applyUpdate(); } }
    });
  });
  um?.onUpdateFailed(() => log.warn('update failed'));
  um?.onCheckForUpdate((r) => log.info('update check', r?.hasUpdate));
  ```
  - 在 `onUpdateReady` 时若正在攻击/加载，仍可弹窗；用户确认前先 `saveProgress()`；不要自动 `applyUpdate()`。`onCheckForUpdate` 结果只用于日志。
  - 开发/体验版可跳过弹窗或只记录；正式版必须测一次真实发版更新流程。

### 4.7 分包/资源加载与运行时顺序

- 当前 `FourPaws.start` 假定 21 张图都在 `resources` 且一次成功；拆包/远程后改为 **分阶段 loader**：
  ```ts
  // 示意：阶段按“首屏可交互 -> 待机完整 -> 招式完整”拆
  const CORE = ['pic','icons','ginger','idle','hug','poses2'];       // 首屏/待机（不含招式特效）
  const ATTACK = ['atlas','wash','sunset','ink','finals','embrace','bear','ball','parade','run','push','hop','bat','ready','down']; // 其余
  ```
  实际依赖可在实现时用静态检查核对（上表来自当前源码引用）；核心集也可再拆 `pic/icons` 最先。
- 首屏：加载 `CORE` → `createGame` → 首帧 → 用户可操作/待机；后台并行加载 `ATTACK`，进度显示在安全区内；招式/预览入口在 `ATTACK` 完成前禁用或排队；加载失败可重试该阶段，不整局失败。
- 分包方案（由分包任务决定）：`game.json` `subpackages` + `wx.loadSubpackage({name})`（2.1.0）；或远程 CDN/对象存储（合法域名、HTTPS、缓存）；`wx.preDownloadSubpackage` 目前只支持 workers（不要用于普通美术包）。Cocos 侧用 bundle/资源分包或远程 bundle；无论哪种，运行时都走同一 loader 接口，加载失败/超时/弱网要有兜底。
- 远程资源需考虑：首屏流量、失败重试、版本一致性（更新后缓存）、CDN 合法域名/HTTPS、4G/弱网；`wx.downloadFile` 有 500s 超时配置（当前 `game.json` 已有 `downloadFile:500000`）。
- 加载提示：`Label` 文本“猫咪准备中 n/21”可保留，但最好显示阶段进度和重试；避免 `Promise.all` 后长时间空白。
- 内存：远程/分包不改变解码内存；若真机内存告警，可考虑把 1536×1024 源图降采样（例如 1024×683）或只保留当前猫/当前招式资源（需重新设计引用/加载）；先测再降，不牺牲清晰度。

### 4.8 分享 / 登录 / 云存档 / 广告 / 排行榜评估

| 能力 | 本期建议 | 理由 |
| --- | --- | --- |
| 分享 | 可选，后置；只做 `wx.showShareMenu` + `wx.onShareAppMessage` 即可；不强制 | 需要 AppID/审核；不影响核心玩法；注意分享文案/图片合规；旧工程分享经验不照搬 |
| 登录 | 不做 | 当前纯单机、无账号/云同步需求；`wx.login` 会引入 openid/隐私与后台依赖 |
| 云存档 | 不做；本地存储足够 | 旧工程有云存档（cloudfunctions/cloud-save.js），Mimi 当前无存档/无账号，云存档会增加后台/合规/冲突处理成本；未来要做再按 `storage` 接口替换 |
| 广告 | 不做 | 需流量主资质/审核/用户体验；不要在首版加入激励视频/插屏 |
| 排行榜 | 不做 | 好友排行需要开放数据域（sharedCanvas）与关系链，涉及子域渲染限制/审核；云排行需后端；当前不需要 |
| 其他（订阅消息、客服、礼包） | 不做 | 避免范围膨胀；保持模块化，未来以 `platform/` 新模块接入，不污染核心玩法 |

### 4.9 调试功能正式版处理

| 功能 | 现状 | 正式版建议 | 开发期开启方式 |
| --- | --- | --- | --- |
| 自由试玩 | 底部“限步闯关/自由试玩”切换，`free` 布尔（[Game.ts:602-604,672-690](../../assets/scripts/Game.ts#L602-L690)） | 若产品定位是体验版/试玩，可保留；否则作为调试模式隐藏 | 调试模式默认开 |
| 招式预览（`showing` 面板：4 猫 ×5 档） | 始终可见 | **隐藏**；保留代码路径，供 QA/内部预览 | 调试开关/隐藏入口/启动 query |
| 慢放（`rate=0.5`） | 始终可见 | **隐藏** | 同上 |
| 连播（`auto`） | 始终可见 | **隐藏** | 同上 |
| 换棋盘（`refill(s,true)`） | 自由模式按钮 | 可保留为产品功能（“换一批”）或隐藏；若是随机性玩法的一部分就保留 | 同上 |
| 暂停/静音 | 产品功能 | 保留（暂停移到左上/安全区） | 始终可见 |
| 键盘快捷键 `Space/r/s`（[Game.ts:1005-1009](../../assets/scripts/Game.ts#L1005-L1009)） | 仅浏览器 preview 触发 | 不进微信构建（本就不在） | 仅浏览器 |
| `window.mimi` / `#studio` | 仅 `tools/browser.ts` | 不进微信构建；正式浏览器产物如暴露则按构建关闭 | 仅浏览器测试 |
| Cocos FPS/调试覆盖 | 当前构建 `showFPS=false`、`debugMode=ERROR`（`application.js:18,42`） | 保持关闭；项目设置 `profiling.showFPS` 不打开；发布前复核 | 构建配置 |
| `inspect()/debug` 对象 | `createGame` 内部返回（[Game.ts:1010-1040](../../assets/scripts/Game.ts#L1010-L1040)） | 可保留但不要在正式版挂到全局；测试通过测试适配器访问 | 测试环境 |
| 加载/错误详情 | 仅 console.error | 正式版只显示“加载失败，重试”；详细错误进日志，不向玩家暴露堆栈 | `log` 开关 |
| 隐藏入口建议 | 无 | 长按标题/Logo 2 秒（或左上角连点 5 次）切换调试面板；同时要求非 release 或 `enableDebug`；状态只存内存/本地，不写进分享文案；正式版入口不可见 | 组合：`envVersion !== 'release'` 或 `enableDebug` 或 query `debug=1` 或隐藏手势；如需彻底移除，用构建 define/模板开关编译掉面板分支 |

- 建议把开关收口到 `platform/debug.ts`：
  ```ts
  const account = wx.getAccountInfoSync?.(); // 2.2.2
  const env = account?.miniProgram?.envVersion; // 2.10.0
  const app = wx.getAppBaseInfo?.(); // 2.20.1
  const launch = wx.getLaunchOptionsSync?.(); // 2.1.2
  const queryDebug = launch?.query?.debug === '1';
  const isDebug = env !== 'release' || app?.enableDebug === true || queryDebug || hiddenGesture || BUILD_DEBUG;
  ```
- **注意**：`enableDebug` 是玩家/开发者可从右上角菜单打开的状态，单独用它不能保证“正式版隐藏”；应以 `envVersion` / 构建常量 / 隐藏手势为主。`getAccountInfoSync` 在低版本不存在时默认非调试。
- 游戏内 `Game.ts` 的 `controls()` 根据 `options.debug` 决定是否渲染“预览/慢放/连播/换棋盘”；`clickAt` 的命中区域也要按同一开关与 layout 计算；browser preview 传 `debug: true`，保持 `tests/game.cjs` 现有流程；微信正式构建传 `false`，测试/adb/内部版通过隐藏入口开启。
- `tests/game.cjs` 依赖 `(64,987)` 进入预览、`(480,47)` 暂停等坐标；改布局/隐藏调试项后要同步更新测试与 `compare-archive` 的点击脚本（`compare-archive` 用 `(65,985)`、`(69+cat*127,878)`、`(58+k*101,928)`，这些在 showing 下应保持不变；暂停测试需改）。

### 4.10 具体 Canvas 兼容修补建议（`Drawing.ts` / `Game.ts` / `Sound.ts`）

1. **`Drawing.ts`：原生 `Path2D` 安全探测 + 微信默认回退**
   - 现状 `InkPath` 的 `native` 类型与路径缓存很好；建议加一个模块级 `useNativePath`（由 `createGame`/平台能力传入，默认为 `typeof Path2D !== 'undefined'`，微信传 `false`）或安全探测：
     ```ts
     let nativeOk: boolean | null = null;
     function canUseNativePath(c: CanvasRenderingContext2D) {
       if (nativeOk !== null) return nativeOk;
       try {
         if (typeof Path2D === 'undefined' || typeof Path2D.prototype.addPath !== 'function' || typeof c.clip !== 'function') return (nativeOk = false);
         const p = new Path2D('M0 0L4 0L4 4L0 4Z');
         // 可选：用 1x1 离屏 canvas 验证 clip(p,'evenodd') 不抛错
         return (nativeOk = true);
       } catch { return (nativeOk = false); }
     }
     ```
     但 `InkPath` 构造在 `createGame` 里、此时不一定有 `c`；最简单是平台能力 `caps.nativePath = host.kind !== 'wechat'`（微信先全回退；等真机验证 `wx.createPath2D` + `clip(rule)` 后再打开）。**不要**把 `wx.createPath2D` 直接塞进 `InkPath`（它不接受 SVG 字符串，需要重写构造）。
   - 注意 `InkPath` 的 `native` 与 `parts` 互斥：若同一进程内混用原生/回退路径（例如探测失败后降级），需让 `InkPath` 构造时就按统一模式决定，不要运行中切换；`clip()` 也要按 `path.native` 是否存在分支。
2. **`roundRect` 回退改 `arcTo`（或 `arc`）**
   ```ts
   export function roundRect(c, x, y, w, h, r) {
     if (typeof c.roundRect === 'function') { c.roundRect(x, y, w, h, r); return; }
     r = Math.min(w / 2, h / 2, r);
     if (typeof c.arcTo === 'function') {
       c.moveTo(x + r, y);
       c.lineTo(x + w - r, y);
       c.arcTo(x + w, y, x + w, y + h, r);
       c.lineTo(x + w, y + h - r);
       c.arcTo(x + w, y + h, x + w - r, y + h, r);
       c.lineTo(x + r, y + h);
       c.arcTo(x, y + h, x, y + r, r);
       c.lineTo(x, y + r);
       c.arcTo(x, y, x + w, y, r);
       c.closePath();
     } else { /* 现有二次贝塞尔兜底 */ }
   }
   ```
   调用方都在 `beginPath()` 之后调用；`arcTo` 版不需要 `moveTo` 之外的额外 `beginPath`；`c.arcTo` 在真机不可用时自动退回原实现。微观测试表明比二次贝塞尔更接近原生（`evidence/roundrect-fallback-micro.json`）；仍建议跑 `tests/scene.cjs` 和一次真机截图。
3. **8 位 hex 替换**：按 `evidence/hex-colors.json` 把 22 处换成精确 `rgba`（6 位小数 alpha），`#fff` → `#ffffff`。Chrome 验证 0 像素差（`rgba-conversion-parity.json`），所以 `compare-archive` 不受影响；若想更保守，可只在微信端通过 `Platform.color()` 转换、浏览器保留原字符串。
4. **`c.filter`**：微信端不设置；受击增亮可用预渲染较亮 `pic`/光斑或跳过；浏览器保持（不要破坏 archive 像素）。
5. **`shadowBlur` 高亮**：提供平台/质量开关：`glow: 'shadow' | 'sprite' | 'none'`；先做 `sprite`（预渲染一个圆角暖色光晕贴图，`drawImage` 叠加）或双层圆角框；浏览器可保留 shadow 以维持像素基线，微信默认 sprite/none；真机测 idle 3.5s 后的帧。同时缓存 `options(s)`/高亮组。
6. **`c.getContext`**：微信端 `try { cv.getContext('2d', { alpha: false }) } catch { cv.getContext('2d') }`；实际通常被忽略。
7. **纹理**：`texture.setWrapMode(CLAMP_TO_EDGE, CLAMP_TO_EDGE)`、`setFilters(LINEAR, LINEAR)`（默认已 LINEAR）；保持 `packable=false`；不要开 mipmap；`uploadData` 前后的计时埋点。
8. **文字**：`fontStack()`（3.4）；`txt()` 可缓存常用 `font` 字符串（按 `sz` + bold），减少每帧字符串拼接；静态按钮/标签可按状态缓存到离屏 canvas（P2；注意中文描边和选中态变化）。

---

## 5. 性能测试方案与实测

### 5.1 三层测试

| 层 | 能测什么 | 不能测/注意 | 入口/工具 |
| --- | --- | --- | --- |
| 浏览器 preview（现有） | 逻辑、触摸回归、Canvas 调用量、JS 命令耗时、近似 DOM 像素对比、降级策略初筛 | 没有 `texture.uploadData`、没有微信原生 2D canvas、没有手机 GPU/CPU/音频/安全区/字体回退；`preview` 的 38MB base64 内嵌导致启动数据不可用 | `npm test`、`preview/FourPaws.html#studio`；本报告 `evidence/bench/*` |
| 微信开发者工具模拟器 | 构建产物、API 可用性、字体/安全区/胶囊/触摸/音频解锁、上传是否黑屏、2D API 差异（filter/roundRect/Path2D/hex）、内存面板；**主代理已在此验证动态纹理渲染、触摸、招式预览正常且无 JS 报错（2026-12-14）** | 模拟器 2D canvas/GPU/音频/性能与真机差异大（旧工程：模拟器 3.15.2、真机 3.17.4；模拟器不能确认 iPhone 高性能模式）；不能作为 FPS/上传耗时结论 | 导入 `build/wechatgame`；console/vConsole；`wx.getRealtimeLogManager` 或自埋点；截图核对 |
| 真机（iOS + Android 低/中/高端） | 真实 FPS/长帧、上传耗时、Canvas 差异、字体、音频/切后台/来电、安全区/胶囊、内存告警、启动、发热降频 | 需扫码/预览/体验版；不同机型/系统/微信版本差异；要记机型/系统/微信/基础库/高性能模式 | 真机调试/vConsole；Audits/性能监控；`wx.getRealtimeLogManager`（2.14.4+）；自埋点 metrics |

官方工具/文档：Audits 启动时序（[perf-audit-tool](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-audit/perf-audit-tool.html)）、真机性能监控（[perf-action-device-monitor](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-device-monitor.html)）、内存调优（[perf-action-memory-overview](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-memory-overview.html)）、iOS 高性能模式（[perf-high-performance](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance.html)）。

### 5.2 可注入指标（建议 `platform/metrics.ts`，由 `FourPaws.update` 埋点）

**必须分项**（否则无法判断是 Canvas 2D、上传还是 GC/JS 问题）：

| 指标 | 定义 | 采集 |
| --- | --- | --- |
| `tickMs` | `game.tick()` 前后 | 每帧 |
| `renderMs` | `game.render()` 前后（Canvas 2D 命令提交，含 JS 逻辑） | 每帧 |
| `uploadMs` | `texture.uploadData(screen)` 前后 | 每帧 |
| `frameMs` / `intervalMs` | update 总耗时 / 相邻 rAF 间隔（`performance.now` 或 `Date.now`） | 每帧 |
| `longFrames25/50` | 间隔 >25ms / >50ms 次数与场景标签 | 每秒汇总 |
| `fps1s` / `fpsP95` | 1s 窗口 FPS；间隔 p95 | 每秒/每 10s |
| `scene` | `attack?.cat/k`、`elapsed`、`showing/paused/over`、`hidden` | 每帧/长帧时 |
| `texture` | `w/h`、`bytes/frame = w*h*4`、`uploadBytes/s = bytes * fps` | 启动/汇总 |
| `boot` | 首帧时间：脚本启动、资源各阶段完成、`createGame`、首次可交互 | 启动一次性 |
| `quality` | `renderScale`、`fpsLimit`、`glow`、`particles`、降级次数 | 变化时 |
| `memory` | `onMemoryWarning` 次数/level、`triggerGC` 调用、阶段性估算（解码图片/画布/纹理字节） | 事件时 |
| `errors` | 首错/去重错误/加载阶段失败 | 事件时 |
| `device` | `platform/model/system/SDKVersion/WeChat version/pixelRatio/window/safeArea/capsule/iPhone high-performance flags` | 启动一次（脱敏，无 openid） |

**实现要点**：

- 计时函数 `const now = () => globalThis.performance?.now?.() ?? Date.now();`（WeChat 的 `performance` 可能存在但精度不同；先用真机看 `performance.now` 是否可用，否则用 `Date.now` 并在多帧聚合）。
- 环形缓冲保留最近 120–300 帧；不要每帧 `console.log`（会拖慢/被实时日志限流）；每 5–10s 或阶段切换输出一条聚合摘要（≤5KB）；调试模式可输出逐帧 CSV/数组到 `GameGlobal.__MIMI_METRICS__`；正式版只保留“错误/内存告警/首错/可选汇总”。
- 上传耗时注意：`texSubImage2D` 可能异步排队，`uploadMs` 只是一部分；**以 `intervalMs` / 真机 FPS 为准**，同时用 `uploadMs` 判断同步调用开销。若需强制同步可试 `gl.finish()`/读 1px（本身有开销），不用于正式包。
- 可注入方式：
  - 浏览器：`?debug=1` / `#studio` / `window.mimi`（现有）；`tools/browser.ts` 可读取 `location.search`。
  - 微信：`debug.ts` 的 `isDebug`；启动 query `debug=1`（`wx.getLaunchOptionsSync().query`）；`envVersion !== 'release'`；`enableDebug`；隐藏手势；构建模板/define `MIMI_DEBUG`；正式版关闭，只保留错误/内存告警日志。
- 性能测试脚本入口（建议后续加到 `tools/` 或 `tests/`，本次不改源码）：`node tools/wechat-perf.cjs --scenario idle|showing|ult:cat1:4 --source browser`；真机可把 `metrics.snapshot()` 复制/上报，或从 `wx.getRealtimeLogManager` 后台查看。
- 指标数据匿名、不含用户身份；只用于性能定位。

### 5.3 场景矩阵（真机必测）

1. **启动**：冷启动（删缓存/首次）→ 可交互；热启动；20 张/21 张图加载各阶段耗时；弱网/远程资源失败重试。
2. **idle 0–10s**：0–3.5s（无高亮）；3.5s 后（`options(s)[0]` 高亮 + shadowBlur）；3–7s 随机 rest 触发（四猫 × 2 种 rest）；重点：`cat1`（整张 `pic` + 遮罩）、`cat0`（ginger 裁切 + tail）。
3. **showing 预览菜单**：22 次文本 + 4 个按钮；进入/切换猫/切换档位/回到棋盘。
4. **20 个招式**：4 猫 × 5 档；特别 4 个 10+：
   - 橘猫 `sunsetScene`：峰值约 t=1533ms（我们的 op 峰值；`finale`/`text` 后续 t=1530+ 还要继续测）；
   - 暹罗 `cosmos`：峰值约 t=1567ms，**最重**（3,736 调用、71 渐变）；
   - 奶牛 `finale`：峰值约 t=1567ms；
   - 布偶 `finale`：峰值约 t=283ms（mount 阶段），后面 1550ms 还有 burst；
   - 另外暹罗 k2（`fishCast` 1,946 调用 @550ms）、k3（`shadows` 1,780 @733ms）也不轻，不能只测 k4。
5. **连播/自动**：连播 5 档；连续多次释放，观察 GC 长帧/内存增长（尤其是 `cosmos` 连播）。
6. **暂停/恢复/切后台**：暂停 10s（是否停止上传/耗电）；切后台 10s/1min/来电；回前台音频与画面；`onAudioInterruptionBegin/End`（可用另一台设备/微信语音/闹钟模拟）。
7. **内存**：长时间 idle/连播；`onMemoryWarning`；低端 Android；`triggerGC` 前后；记录内存曲线。
8. **屏幕**：360×640、390×844、393×852、412×915、430×932；iOS 刘海/灵动岛；Android 挖孔/手势条；PC 微信（宽屏，胶囊位置不同）；折叠屏展开/合上（`onWindowResize`）。
9. **网络/资源**：弱网/断网下加载、分包失败、CDN 资源失败；更新包下载。
10. **基础库/模式**：目标最低基础库、当前稳定版；iOS 高性能模式开/关（`GameGlobal.isIOSHighPerformanceMode`）、高性能+ 若后台已开通；`libVersion` 模拟器与真机版本不同（旧工程经验）。

### 5.4 浏览器实测（桌面基线，不是真机）

**环境**：Windows，HeadlessChrome 158.0.0.0，`ANGLE (NVIDIA GeForce RTX 5060 Ti, Direct3D11)`；测的是当前源码快照（`assets/scripts` 20:55 的 hash 与 `bench.js` 一致）与 `preview/FourPaws.html`；`bench.html` 通过本地 HTTP 提供 21 张源 PNG。所有数据可由 `evidence/bench/bench-run.cjs`、`op-count.cjs`、`fallback-*.cjs` 复现。

**rAF 帧间隔（真实合成器节拍）**：

| 场景 | 1x | 2x |
| --- | --- | --- |
| idle（120 帧） | mean 16.95ms，p95 16.7，max 50，长帧 1/120 | mean 16.81，p95 16.8，max 33.3，长帧 1/120 |
| showing（120 帧） | mean 16.67，p95 16.8，max 17.1，长帧 0/120 | mean 16.67，p95 16.8，max 16.8，长帧 0/120 |
| 橘猫 10+（135 帧） | mean 16.67，p95 16.8，max 16.8，长帧 0/135 | mean 16.67，p95 16.8，max 16.9，长帧 0/135 |
| 暹罗 10+（135 帧） | mean 16.67，p95 16.8，max 16.9，长帧 0/135 | mean 16.67，p95 16.7，max 16.8，长帧 0/135 |
| 奶牛 10+（137 帧） | mean 16.67，p95 16.8，max 16.9，长帧 0/137 | mean 16.67，p95 16.8，max 17.0，长帧 0/137 |
| 布偶 10+（147 帧） | mean 16.67，p95 16.8，max 16.8，长帧 0/147 | mean 16.67，p95 16.8，max 16.8，长帧 0/147 |

- idle 的 1 个长帧（50ms/33ms）出现在启动后的首批帧（首次图片/GPU 路径/GC），不是持续掉帧；四个 10+ 在这台桌面机上是稳定 60fps。
- 这**不能**外推手机：桌面 GPU 光栅 + 无上传；WeChat 原生 2D canvas/上传/手机 CPU 才是风险点。

**紧循环 JS 命令耗时**（`tick+render`，无 readback/无上传；p50/p95 更可靠，mean 会被偶发 200–850ms 的浏览器/GC/GPU 尖峰拉高；这些尖峰在 rAF 测量中未复现）：

| 场景 | 1x render p95（mean） | 2x render p95（mean） |
| --- | --- | --- |
| idle early | 0.2ms（0.11） | 0.2ms（0.14） |
| idle 3.6s 高亮（cat0–3） | 0.3–0.4ms | 0.2–0.4ms（偶发尖峰） |
| showing idle | 0.2ms（0.14） | 0.2ms（0.13） |
| 橘猫 10+ | 0.6ms（mean 3.17，受 364ms 尖峰影响） | 0.7ms（mean 0.5） |
| 暹罗 10+ | 1.0ms（mean 0.73，max 25.4） | 1.1ms（mean 0.9，max 23.6） |
| 奶牛 10+ | 0.5ms（0.36） | 0.6ms（0.46） |
| 布偶 10+ | 0.6ms（0.45） | 0.8ms（0.50） |

- 其他 16 个招式的 p95 大致 0.2–1.0ms；即使最重的暹罗 10+，JS 命令提交在桌面也 <1.1ms p95。**报告中的“慢”主要会是 native 2D 光栅/上传/GC，而不是这里的 JS；但这只是桌面结论。**
- 动作/重算：`init(true)` ≈ 0；`init(false)`（含 refill）mean 0.03ms、max 0.2–0.3ms；换棋盘（refill-first）mean 0.15–0.16ms、max 0.7–0.8ms；进入预览/返回棋盘 ≈ 0。Chrome 上 refill 不是瓶颈；低端手机/最坏随机序列仍需测（`refill` 最多 1300 次）。
- 解码/创建：21 张源 PNG 解码 251–303ms；`createGame` 22–26ms（本机 SSD，浏览器；不是微信启动时间，preview 的 base64 内嵌不可作启动依据）。

**Canvas API 调用量（每帧峰值，native；fallback 为全局 Path2D/roundRect/ellipse 全关）**：

| 场景 | native 峰值（调用数） | fallback 峰值 | 关键构成（native） |
| --- | ---: | ---: | --- |
| idle early | 312 | 776（+149%） | drawImage 40、fill 11、stroke 4、text 7、clip 41 |
| idle 3.6s 高亮 | 360–364 | 919–991 | 高亮组额外约 48 次（10 个 tile × 圆角框+fill+stroke）；**不含 shadowBlur 成本** |
| showing idle | 365 | 910 | 22 次文字填充；4+5 档 + 4 按钮 |
| 橘猫 k0 / k1 / k2 / k3 / k4 | 589 / 615 / 977 / 703 / **1649** | 1144 / 1155 / 1527 / 1273 / 2199 | k4 @1533ms：fill 188、grad 5、img 51 |
| 暹罗 k0 / k1 / k2 / k3 / k4 | 591 / 725 / **1946** / **1780** / **3736** | 1146 / 1293 / 2516 / 2393 / 4321 | k2 @550ms：fill 111、stroke 36、grad 7；k3 @733ms：fill 107、stroke 36；**k4 @1567ms：fill 212、stroke 127、grad 71、img 46** |
| 奶牛 k0 / k1 / k2 / k3 / k4 | 468 / 603 / 970 / 1041 / **1538** | 998 / 1133 / 1505 / 1576 / 2083 | k4 @1567ms：fill 129、stroke 29、grad 4 |
| 布偶 k0 / k1 / k2 / k3 / k4 | 452 / 578 / 998 / 1008 / **1496** | 982 / 1108 / 1533 / 1543 / 2081 | k4 峰值在 @283ms：fill 110、stroke 21、grad 15 |
| idle rest（4 猫 × 2 变体） | 57–85 | 86–194 | 与攻击相比很低；主风险仍是 36 tile/裁剪 + 高亮 |

- `roundRect` 回退是 idle 调用量 +149% 的主因（每框 10 次调用；36 个 tile 圆角 + 控件 + HP 条）。若真机 2D 路径/裁剪成本高，`arcTo` 回退（7 次/框）+ 预渲染 tile 更值得做。
- 峰值帧的“时间”按 16.667ms/帧的模拟时间（不是实际帧耗时）计算；真机定位时按 `attack` 的 elapsed 抓帧。

### 5.5 1x / 2x 上传带宽量级与建议

按 RGBA8888、整张纹理 `texSubImage2D`、每帧上传一次计算（**逻辑像素字节**，未计驱动/复制开销；真机以实测为准）：

| 纹理 | 尺寸 | 字节/帧 | 30fps | 60fps | 10s@60 累计 | 一次 10+（约 2.45s@60）累计 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1x | 520×1024 | 2,129,920 B（2.03 MiB） | 63.9 MB/s（60.9 MiB/s） | **127.8 MB/s**（121.9 MiB/s） | 1.28 GB | 313 MB |
| 1.25x | 650×1280 | 3,328,000 B（3.17 MiB） | 99.8 MB/s | 199.7 MB/s | 2.00 GB | 489 MB |
| 1.5x | 780×1536 | 4,792,320 B（4.57 MiB） | 143.8 MB/s | 287.5 MB/s | 2.88 GB | 704 MB |
| 2x（浏览器当前） | 1040×2048 | 8,519,680 B（8.13 MiB） | 255.6 MB/s（243.8 MiB/s） | **511.2 MB/s**（487.5 MiB/s） | 5.11 GB | 1,252 MB |

- 结论：**1x 已经是比较务实的选择**；2x@60 的逻辑带宽是 1x 的 4 倍，且 2x 对 iPhone/Anroid DPR 3 设备只把“放大 2.25×”降到“放大 1.125×”，观感收益不一定值得上传成本；2x@30 仍比 1x@60 高（255.6 vs 127.8 MB/s）。若真机 1x 上传很轻松、且画面偏软明显，可试 1.25x/1.5x，但必须用实测决定，不要默认 2x。
- 这些数字只是“内存/总线逻辑量”；实际 `texSubImage2D(canvas)` 还可能有：
  - 2D canvas 是 CPU 还是 GPU 后端（若 CPU，需把 2 MB 像素拷到 GPU；若 GPU，可能只是 GPU 拷贝，但不同实现差异大）；
  - WebGL 桥接/驱动同步/纹理格式转换；
  - 上传调用本身可能阻塞主线程（`uploadMs` 需单独埋点）。
- 额外验证：`uploadData` 是否把纹理上传完整、上传后当前帧是否已经可用于绘制（Cocos 会在下一次渲染用纹理，无额外同步）；如果首次上传后出现一帧黑屏，检查是否上传/纹理初始化顺序（当前 `texture.uploadData(cv)` 在 `start` 里先做一次，再由 `update` 上传；初始帧应该是安全的）。
- **停上传策略**：暂停/结束/切后台时停止 tick+render+upload（当前暂停仍每帧上传相同画面，纯浪费）；显示时恢复。若真机显示上传占主导，可把 **idle 阶段降到 30fps**（`setPreferredFramesPerSecond(30)` 或按状态切换），攻击/交互恢复到 60fps；注意状态切换的抖动与 `setPreferredFramesPerSecond` 的实际行为和测试。次选：低端档全局 30fps。
- **不做脏区**：当前 `Texture2D.uploadData` 只支持整图（无区域参数）；走 `getImageData` 读回子区域再 `copyBuffersToTexture` 会把 2D 画布同步读回，通常比整图上传更慢，且 `copyBuffersToTexture` 是引擎内部 API，跨版本风险高。若未来要做，需改成“静态背景单独 Cocos 层 + 只上传动态区域”或“缩小动态纹理区域”，属于架构变更。
- **RGB565/RGB888**：不推荐用 canvas 源直接上传为 RGB 格式（WebGL1 的 DOM 源格式匹配限制/WebGL2 转换成本/兼容性未知），收益最多 25%/50%，风险大于收益；保持 RGBA8888。
- **备选架构（中长期，不建议本次做）**：核心玩法本来就是纯 Canvas 2D（浏览器 preview 直接画上屏 canvas），微信端也可以不用 Cocos 的 Sprite/纹理，直接用 `wx.createCanvas()` 上屏 2D canvas + 自建触摸/生命周期/安全区/字体/音频层，从而**完全消除每帧上传、Cocos 引擎与适配层**。代价是放弃 Cocos 编辑/构建流程、要重做入口与测试、失去现成增量更新/资源管线。若真机证明 `uploadData` 或 Cocos 运行时是主要瓶颈，再评估这个方向；本期建议保持在 Cocos 内做最小改造。

### 5.6 降级策略（按顺序、可回退）

建议质量档 `Quality = { renderScale: 1 | 1.25 | 1.5, fpsLimit: 60 | 30, glow: 'shadow'|'sprite'|'none', particles: 1 | 0.7 | 0.5, restAnims: true|false }`，默认 `{1, 60, 'sprite', 1, true}`（微信），浏览器 `{2, 60, 'shadow', 1, true}` 或按需求。

触发：连续 2 个统计窗口（如每 2s）满足 `frame p95 > 20ms` 或 `longFrames(>25ms) > 5%`，或 `onMemoryWarning` 触发；记录 `degradeReason`。

顺序（尽量不改变玩法逻辑/数值）：
1. 关闭/替换 `shadowBlur` 高亮（改预渲染光晕或纯色描边）；
2. 降粒子/渐变：`cosmos` 116→70 星、35→20 beam、41→24 爆发；`sunsetScene` 38→24 条长 streak、65→40 短 streak、48→28 chip；`finale` 58→36 粒子、48→28 爆发；`ribbon` 采样 20→14；保留命中/伤害/文字；
3. 空闲/非攻击状态降到 30fps（或全局 30fps）；
4. 如果仍高：`renderScale` 降到 1x（已经是 1x 则无）；
5. 极端内存/高温：跳过非关键待机 rest 动画、减少背景闪烁，仍保持棋盘/按钮可用；
6. **不要**靠降低 `dt` 或改技能时长来“提速”，会改变玩法节奏；不要在主线程做大规模资源同步读/解码；不要在每帧里 `getImageData`。

恢复：连续 N 秒指标回到预算内（p95 < 12ms、longFrames 0）可升一档；避免频繁抖动（滞回/最小停留 5s）。在真机测出各档收益后再定阈值；不要把桌面数字当阈值。

低端/高性能模式：
- 启动时 `getDeviceBenchmarkInfo`（3.4.5+）或 `getDeviceInfo().benchmarkLevel`（Android）可作初始档位参考，但 iOS 无档位 → 以运行时指标为主；不要因为档位未知就默认最低。
- iOS 高性能模式：官方建议开启前先做好内存优化；高性能模式下 `GameGlobal.isIOSHighPerformanceMode` 可读，严格模式（项目 TS/打包已严格）、WebGL2、内存上限；不要假设开启就一定 60fps（旧工程要求真机对比）。
- 内存：`onMemoryWarning` → `wx.triggerGC()`、降一档、日志；不要清玩家设置/存档；必要时释放非当前猫/招式的图片（需要 loader 支持卸载/重载，P2）。

### 5.7 哪些结论只能真机得到（不要用本报告桌面数字替代）

1. **真实帧率/长帧**：手机 CPU 单核性能、JSC/V8、微信原生 2D Canvas 光栅、GC/降频、温度；桌面 60fps 不能外推。主代理模拟器已验证“能渲染/无报错”，但帧时间仍只认手机。
2. **`texture.uploadData` 成本**：`texSubImage2D(canvas)` 在模拟器已确认可渲染；但 iOS/Android、WebGL1/WebGL2、高性能/普通模式下的耗时、是否阻塞、是否黑屏/花屏仍需真机。
3. **Canvas 2D 真机差异**：`filter` 是否生效、`roundRect`/`ellipse`/`Path2D` 是否存在、`new Path2D` 是否抛错、`clip(path,'evenodd')` 是否正常、8 位 hex、`globalCompositeOperation`、`shadowBlur`、渐变、`drawImage(bg canvas)`、`strokeText` 中文描边。
4. **字体**：`wx.loadFont` 是否成功、子集字形/标点在 iOS/Android 的显示、`bold` 合成效果、加载耗时/内存。
5. **音频**：首次触摸解锁、iOS 静音开关/扬声器、切后台/来电/微信语音/闹钟后的恢复、iOS 17.5+ 高性能模式重建、Android 并发/延迟、爆音。
6. **安全区/胶囊/触摸**：真实 `safeArea`/`capsule`/`screenTop` 数值、不同机型 letterbox 映射、胶囊区域触摸拦截、多指/快速点击、PC 微信窗口。
7. **内存/启动**：80 MiB 解码 + 21 图并发启动的峰值、长期连播 GC/内存增长、低端 Android 是否内存告警、冷启动/热启动时间、分包/远程下载耗时、真实更新流程。
8. **性能降级收益**：各档 `renderScale`/`fps`/粒子数在真机上的实际 FPS/功耗/温度收益，需要 A/B 真机数据才能定阈值。
9. **构建/包体**：分包/远程加载策略、主包/总包限制、审核与合规（由对应任务/发布流程确认）。

---

## 6. 建议实施顺序与验收

**P0（先让微信里跑起来、跑对）**
1. 用当前 `build/wechatgame` 在开发者工具中运行；先验证 `uploadData(canvas)` 是否黑屏/报错、`Path2D` 是否异常、`roundRect`/`ellipse`/hex8/filter 实际行为；记录实际设备/基础库信息。
2. `Drawing.ts`：微信默认回退 Path2D；`roundRect` 回退改 `arcTo`；保留 `ellipse` 回退。
3. 颜色：22 处 hex8 → 精确 rgba（或微信端转换）；`#fff` 展开。
4. 字体：`wx.loadFont` + 子集（方案 A/B）；`fontStack` 替换 `txt()`；保留系统回退；真机截图验收。
5. 安全区/胶囊：新增 `layout.ts`；移动暂停到左上/标题右移/HP 条截断/HUD 下移；`clickAt` 与 `render` 共用；`onWindowResize` 重算；跑 360×640/390×844/412×915。
6. 生命周期/音频：`onShow/onHide/onAudioInterruption*`；隐藏暂停 tick/render/upload；音频 suspend/resume/recreate；`Sound.play` 安全化。
7. 错误/日志：`wx.onError/onUnhandledRejection` + 首错/加载失败记录 + 重试；实时日志（2.14.4+）批量；`FourPaws.start` 失败可重试。
8. 调试开关：正式版隐藏预览/慢放/连播/换棋盘；`showFPS`/`debugMode` 保持关；更新测试脚本坐标。

**P1（可交付的运行时能力）**
1. `storage.ts`：设置/最高波次等最小持久化；本地回退。
2. `update.ts`：`getUpdateManager` 流程；保存后 `applyUpdate`。
3. `metrics.ts`：tick/render/upload/frame/长帧/启动/纹理字节/内存告警埋点；调试开关；真机采集一轮完整数据。
4. `setKeepScreenOn`、`onMemoryWarning`+`triggerGC`、`onWindowResize`、`setPreferredFramesPerSecond`、`getDeviceBenchmarkInfo`。
5. 音频 iOS 高性能分支（2.25.3+ resume、17.5+ 重建）；Android 并发/延迟检查。
6. 资源分阶段加载/分包接口（配合分包任务）；失败重试/进度；21 图加载顺序优化。
7. 调试隐藏入口（非 release/长按/query）+ 构建常量；正式版不暴露 `debug` 全局。

**P2（性能优化，必须有真机数据支撑）**
1. `shadowBlur` 高亮替换/缓存；`options(s)`/高亮组/`new InkPath(tip)`/`slice().reverse()` 缓存。
2. 终极攻击粒子/渐变按质量档降级；`cosmos` 优先（最重），其次 `fishCast/shadows`、`sunsetScene`；`finale` mount 阶段（cat3 @283ms）。
3. 预裁 pose 缓存（`sprite` 整张 `pic`）与棋盘静态层/tile 圆角预渲染；要跑 `compare-archive`/像素对比，避免改变画面。
4. idle/暂停/显示状态帧率策略；上传成本 A/B；1x vs 1.25x/1.5x 实测。
5. 内存：源图降采样/按需加载/释放评估；长连播压力测试。
6. 可选：直接 2D 上屏架构评估（仅当 upload/Cocos 成为实测瓶颈）。

**验收清单**
- [ ] `npm test` 通过（类型、preview 构建、game/idle/scene）；如改暂停/预览坐标，测试同步更新。
- [ ] `tests/scene.cjs`（减少 API 的 Chrome）仍通过；额外用本报告 `fallback-attribution.cjs` 复测：Path2D 回退差异保持在“近像素等价”范围；`roundRect` 回退改用 `arcTo` 后差异明显下降。
- [ ] `compare-archive` 像素回归通过（如果改了浏览器端颜色/画面；建议浏览器保留 filter/shadow/原生 roundRect 以减小基线变化）。
- [ ] 微信开发者工具：启动、21 图加载、触摸、安全区、胶囊、字体、音频、切后台/来电、暂停、20 个招式、四个 10+、更新流程、错误日志。
- [ ] 真机：iOS + Android 各至少 2 档；记录机型/system/微信版本/基础库/高性能模式；采集 FPS/长帧/tick/render/upload/内存/启动；确认 1x 上传耗时与是否可 60fps；确认字体/音频/安全区/触摸。
- [ ] 构建：主包 ≤4MB、总包 ≤30MB（或远程资源方案）；正式包无调试入口、无 `showFPS`、无 `window.mimi`、无敏感日志；字体/第三方许可随包。

---

## 7. 官方文档与已知最低基础库（核对记录）

> 以下为本次联网核对的官方页面/官方 typings；基础库版本以页面/typings 为准，实际以目标微信版本与真机 `SDKVersion` 复核。API 页与指南/typings 不一致时已标出，并按**更高**版本做兼容。

| 能力 | 最低基础库（官方口径） | 链接/备注 |
| --- | --- | --- |
| `wx.createCanvas()` | 小游戏 2D/Canvas 对象 2.7.0（Canvas 页）；`createCanvas` 首次上屏、之后离屏 | [createCanvas](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/wx.createCanvas.html)、[Canvas](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/Canvas.html)、[渲染指南](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/render.html) |
| `wx.createOffscreenCanvas` | 小程序 API：旧签名 2.7.0（仅 webgl）、新签名 2.16.1（支持 `type:'2d'`）；**小游戏 API 导航未列** | [小程序 createOffscreenCanvas](https://developers.weixin.qq.com/miniprogram/dev/api/canvas/wx.createOffscreenCanvas.html)；小游戏不要依赖，feature-detect |
| `Canvas.getContext('2d')` / `'webgl2'` | Canvas 2.7.0；`webgl2` 2.24.0 | [getContext](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/Canvas.getContext.html) |
| `RenderingContext` / 2D 支持 | 实现 HTML 2D 的“大部分”；不支持 gCO 的 `source-in/source-out/destination-atop/lighter/copy`、`isPointInPath` | [RenderingContext](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/RenderingContext.html)、[minigame-api-typings](https://github.com/wechat-miniprogram/minigame-api-typings) |
| `Path2D` / `wx.createPath2D` | Path2D 2.11.0；`wx.createPath2D` 2.24.6 | [Path2D](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/Path2D.html)、[wx.createPath2D](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/wx.createPath2D.html)；社区 `new Path2D` 报错：[链接](https://developers.weixin.qq.com/community/develop/doc/000aec3ce38e40197bd0de72166800) |
| `wx.loadFont` | 当前 API 页/typings 未标最低基础库；`path` 支持本地/代码包路径；成功返回 family，否则 null | [wx.loadFont](https://developers.weixin.qq.com/minigame/dev/api/render/font/wx.loadFont.html) |
| `wx.createWebAudioContext` | **2.19.0** | [createWebAudioContext](https://developers.weixin.qq.com/minigame/dev/api/media/audio/wx.createWebAudioContext.html)、[音频指南](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/audio.html) |
| `wx.onShow/onHide` | 生命周期 API；建议启动即注册（`onShow` 不保证补发初始启动） | [onShow](https://developers.weixin.qq.com/minigame/dev/api/base/app/life-cycle/wx.onShow.html)、[onHide](https://developers.weixin.qq.com/minigame/dev/api/base/app/life-cycle/wx.onHide.html) |
| `wx.onAudioInterruptionBegin/End` | API 页 2.6.2（minigame typings 写 1.8.0；按 2.6.2 兼容） | [Begin](https://developers.weixin.qq.com/minigame/dev/api/base/app/app-event/wx.onAudioInterruptionBegin.html)、[End](https://developers.weixin.qq.com/minigame/dev/api/base/app/app-event/wx.onAudioInterruptionEnd.html) |
| `wx.getWindowInfo` / safeArea | **2.20.1**；`safeArea` 可能缺失；`getSystemInfoSync` 2.20.1 起停止维护 | [getWindowInfo](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getWindowInfo.html)、[getSystemInfoSync](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getSystemInfoSync.html) |
| `wx.getMenuButtonBoundingClientRect` | **2.1.0**，屏幕左上角原点 | [胶囊](https://developers.weixin.qq.com/minigame/dev/api/ui/menu/wx.getMenuButtonBoundingClientRect.html) |
| `wx.onWindowResize` | 2.3.0 | [onWindowResize](https://developers.weixin.qq.com/minigame/dev/api/ui/window/wx.onWindowResize.html) |
| `wx.onError` / `wx.onUnhandledRejection` | **2.1.2** / **2.10.0** | [onError](https://developers.weixin.qq.com/minigame/dev/api/base/app/app-event/wx.onError.html)、[onUnhandledRejection](https://developers.weixin.qq.com/minigame/dev/api/base/app/app-event/wx.onUnhandledRejection.html) |
| `wx.getRealtimeLogManager` | 小游戏端 **2.14.4**（指南/typings；API 页写 2.7.1，按 2.14.4）；单条 ≤5KB、≤200 次、日 1000 万、留 7 天 | [API](https://developers.weixin.qq.com/minigame/dev/api/base/debug/wx.getRealtimeLogManager.html)、[指南](https://developers.weixin.qq.com/minigame/dev/guide/runtime/debug/realtimelog/) |
| `wx.getLogManager` | 2.1.0（level 2.3.2） | [getLogManager](https://developers.weixin.qq.com/minigame/dev/api/base/debug/wx.getLogManager.html) |
| `wx.getStorageSync/setStorageSync` | 1.9.6（插件口径）；单 key ≤1MB、总 ≤10MB；启动少同步读写 | [get](https://developers.weixin.qq.com/minigame/dev/api/storage/wx.getStorageSync.html)、[set](https://developers.weixin.qq.com/minigame/dev/api/storage/wx.setStorageSync.html)、[存储策略](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/storage.html) |
| `wx.getUpdateManager` | 1.9.90；`onUpdateReady` → `applyUpdate` | [getUpdateManager](https://developers.weixin.qq.com/minigame/dev/api/base/update/wx.getUpdateManager.html)、[applyUpdate](https://developers.weixin.qq.com/minigame/dev/api/base/update/UpdateManager.applyUpdate.html) |
| `wx.setKeepScreenOn` | 1.4.0 | [setKeepScreenOn](https://developers.weixin.qq.com/minigame/dev/api/device/screen/wx.setKeepScreenOn.html) |
| `wx.onMemoryWarning` / `wx.triggerGC` | 2.0.2；iOS 5s 两次告警可能销毁；建议告警后 triggerGC | [onMemoryWarning](https://developers.weixin.qq.com/minigame/dev/api/device/memory/wx.onMemoryWarning.html)、[内存管理](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-memory-management.html)、[triggerGC](https://developers.weixin.qq.com/minigame/dev/api/base/performance/wx.triggerGC.html) |
| `wx.setPreferredFramesPerSecond` | 1–60，默认 60，改变 rAF 频率 | [setPreferredFramesPerSecond](https://developers.weixin.qq.com/minigame/dev/api/render/frame/wx.setPreferredFramesPerSecond.html) |
| `wx.getDeviceBenchmarkInfo` / `getDeviceInfo` | 3.4.5 / 2.20.1；`benchmarkLevel` 旧字段仅 Android、3.4.5 停止维护 | [getDeviceBenchmarkInfo](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getDeviceBenchmarkInfo.html)、[getDeviceInfo](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getDeviceInfo.html) |
| `wx.getAccountInfoSync` / `getAppBaseInfo` | 2.2.2（envVersion 2.10.0）/ 2.20.1（enableDebug、SDKVersion、version） | [getAccountInfoSync](https://developers.weixin.qq.com/minigame/dev/api/open-api/account-info/wx.getAccountInfoSync.html)、[getAppBaseInfo](https://developers.weixin.qq.com/minigame/dev/api/base/system/wx.getAppBaseInfo.html) |
| `wx.loadSubpackage` / `preDownloadSubpackage` | load 2.1.0；preDownload API 页 2.27.3 / 指南 3.4.9，且 API 页注明目前仅 workers；包限制：总 ≤30M、主包 ≤4M、普通分包不限、独立分包 ≤4M | [分包指南](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)、[loadSubpackage](https://developers.weixin.qq.com/minigame/dev/api/base/subpackage/wx.loadSubpackage.html)、[preDownloadSubpackage](https://developers.weixin.qq.com/minigame/dev/api/base/subpackage/wx.preDownloadSubpackage.html) |
| iOS 高性能/高性能+ | 高性能：iOS ≥14、微信 ≥8.0.18；内存限制 1–1.5G；`GameGlobal.isIOSHighPerformanceMode`；Cocos 3.x ≥3.4.2 已适配；高性能+：iOS ≥14、微信 ≥8.0.45（iOS14 需 8.0.49） | [高性能模式](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance.html)、[高性能+](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance-plus.html) |
| `wxBindCanvasTexture` | 2.0.0 起；3.13.0 起停止维护；仅 iOS 支持专用接口；等价 `gl.texImage2D(...,canvas)` | [wxBindCanvasTexture](https://developers.weixin.qq.com/minigame/dev/api/render/canvas/WebGLRenderingContext.wxBindCanvasTexture.html) |
| 画布颜色 | 仅 `rgb/rgba/#RRGGBB/颜色名`（小程序 canvas 文档；小游戏 2D 同源风险） | [Color](https://developers.weixin.qq.com/miniprogram/dev/api/canvas/Color.html) |
| `filter` | 官方社区答复：canvas type=2d 的 `filter` 在真机不支持（开发工具/PC 有效） | [社区帖](https://developers.weixin.qq.com/community/develop/doc/0008cc9f6e40c8f70102b938766000) |
| Adapter（无 DOM） | 小游戏运行环境无 window/document，应先 `wx.createCanvas/createImage` 再包装 | [Adapter 指南](https://developers.weixin.qq.com/minigame/dev/guide/runtime/adapter.html) |
| 旧工程实测参考（非 Mimi） | 390×844：safeArea.top=47、bottom=810、胶囊 bottom=76、操作区 84–810；旧字体子集两枚共约 3.1MB；旧 PCK 加载页 459 次重绘累计 17.4s 的定位经验 | `E:\Godot\Project\mimi\design\platform\wechat-adaptation-2026-10-23.md`、`design/platform/wechat-render-throttle-20261027/implemented.md`、`skills/mimi-game-dev/references/wechat-workflow.md`（只读） |

---

## 8. 附件、复现与限制

**附件（均在 `docs/wechat/evidence/`）**

| 文件 | 内容 |
| --- | --- |
| [path2d-pixel-compare.json](evidence/path2d-pixel-compare.json) | 83 帧：原生 vs 仅关 `Path2D` 的逐帧 SHA-256 与差异统计 |
| [fallback-attribution.json](evidence/fallback-attribution.json) | 分别关 Path2D / roundRect / ellipse 的像素差异与 bbox（opening/idle/4 个 10+/4 个 rest） |
| [fallback-all-pixel-compare.json](evidence/fallback-all-pixel-compare.json) | 83 帧：原生 vs 同时关 Path2D+roundRect+ellipse（差异主要来自 roundRect） |
| [roundrect-fallback-micro.json](evidence/roundrect-fallback-micro.json) | 4 个圆角矩形的二次贝塞尔 vs `arcTo` vs 原生微观对比 |
| [rgba-conversion-parity.json](evidence/rgba-conversion-parity.json) | hex8 → 精确 rgba 在 Chrome 的像素一致性（0 差异） |
| [hex-colors.json](evidence/hex-colors.json) | 22 处 8 位 hex + 1 处 `#fff` 的文件:行号、精确 rgba 映射 |
| [mimi-characters.txt](evidence/mimi-characters.txt) / [mimi-characters.json](evidence/mimi-characters.json) | 全源码 155 CJK + 71 非 CJK 字符集与源码 hash（子集输入） |
| [font-specimen.png](evidence/font-specimen.png) / [font-specimen.cjs](evidence/font-specimen.cjs) | 三套子集 + 系统回退的字形样张（含 274 字符全集）与生成脚本 |
| `assets-wechat/fonts/`（[README](../../assets-wechat/fonts/README.md)、`subset-report.json`、`tools/subset-fonts.py`） | 可用字体子集、许可、字符集、重新生成脚本与用法 |
| [canvas-op-counts.json](evidence/canvas-op-counts.json) | 每帧 Canvas 2D 方法调用计数（native 与 fallback；idle、showing、20 招式峰值、rest） |
| [browser-render-bench.json](evidence/browser-render-bench.json) | 1x/2x 的 tick/render、rAF 帧间隔、动作/refill 耗时、启动解码时间 |
| [bench/bench-run.cjs](evidence/bench/bench-run.cjs)、[bench/op-count.cjs](evidence/bench/op-count.cjs)、[bench/bench.html](evidence/bench/bench.html)、[bench/bench-entry.ts](evidence/bench/bench-entry.ts)、[bench/bench.js](evidence/bench/bench.js) | 可复现浏览器基准（bench 使用当前源码快照打包，读源 PNG，不写源码） |
| [fallback-compare.cjs](evidence/fallback-compare.cjs)、[fallback-attribution.cjs](evidence/fallback-attribution.cjs) | 可复现像素对比脚本（读 `preview/FourPaws.html`，写本目录） |

**复现命令**（在 `E:\KamGame\Mimi` 下）：
```powershell
# 需要本机 Chrome/Edge 与 npm ci；bench.js 已提交，若源码变了先重建：
node -e "const {buildSync}=require('esbuild'); const r=buildSync({entryPoints:['docs/wechat/evidence/bench/bench-entry.ts'],bundle:true,write:false,target:'es2020',format:'iife',tsconfig:'tsconfig.check.json'}); require('fs').writeFileSync('docs/wechat/evidence/bench/bench.js', r.outputFiles[0].text);"
node docs/wechat/evidence/bench/bench-run.cjs
node docs/wechat/evidence/bench/op-count.cjs
node docs/wechat/evidence/fallback-attribution.cjs
node docs/wechat/evidence/fallback-compare.cjs

# 字体子集（需要 fontTools 4.67.0；详见 assets-wechat/fonts/README.md）
# & $py -m pip install --target docs/wechat/evidence/pydeps fonttools==4.67.0
# $env:PYTHONPATH='E:\KamGame\Mimi\docs\wechat\evidence\pydeps'
# & $py assets-wechat/fonts/tools/subset-fonts.py --lxgw-source <LXGWWenKai-Medium.ttf>
```

**限制（必须如实保留）**
- 本审计未运行微信开发者工具/真机；主代理已在 DevTools 模拟器验证动态纹理可渲染、触摸/招式预览正常、无 JS 报错（2026-12-14）；但**真机**的 `uploadData` 成本、`wx.loadFont`、音频、安全区实测值、Canvas API 行为仍未验证。
- 浏览器基准是 HeadlessChrome + RTX 5060 Ti + Windows GPU，**不是手机**；rAF 60fps 只证明桌面无压力；紧循环 mean 被浏览器/GC/GPU 尖峰污染，只用 p50/p95 和调用量做相对比较，不用于推算手机帧时间。
- 像素对比是 Chrome 1040×2048 2x 画布；`Path2D` 回退差异“近等价”不等于 WeChat 真机渲染逐像素一致；`roundRect` 回退差异是真实外观差异（已给 arcTo 改进证据），需要在真机/模拟器截图确认。
- 字体子集已实测（LXGW 133,112 B / TangYuan 70,528 B / ZCOOL 39,292 B，见 `assets-wechat/fonts/subset-report.json`）；但**尚未在微信模拟器/真机验证 `wx.loadFont` 加载与字形显示**（样张是 Chrome 渲染）；资源压缩/包体/分包以素材与分包任务的最终结果为准。当前 `build/wechatgame` 是 21:23:40 的瞬态快照，可能已被其他任务重建；主包/总包/字体/分包以最终构建为准。
- 安全区参考数值来自旧工程 390×844 模拟器实测，不是 Mimi 真机；`screenTop` 归一化需要在目标设备打印核对。
- 未验证微信审核/隐私合规、AppID、域名白名单、分享/云存档/广告/排行榜；这些属于发布/产品任务，不应由本审计擅自增加。
- 结论以当前源码快照为准；主代理改造后应重新跑本报告脚本和真机清单。

---

## 9. 一页速查（给 lead 的接口/改动清单）

**新增/修改文件（建议）**
- 新增：`assets/scripts/platform/{types,host,layout,lifecycle,audio,storage,log,update,debug,metrics,fonts}.ts`；字体资产已放 `assets-wechat/fonts/`（需复制到微信包 `fonts/`，见其 README）
- 修改：`FourPaws.ts`（host/layout/lifecycle/audio/upload 埋点/分阶段加载）、`Game.ts`（字体栈、layout/hit、hex→rgba、c.filter、shadow/glow、options/高亮缓存、debug 开关、Sound 安全）、`Sound.ts`（host 注入 + 生命周期 + 安全 play）、`Drawing.ts`（native Path2D 开关、arcTo 回退）、`Art/loader`（分阶段/重试）、`tools/browser.ts`（browserHost/debug 参数；保持现有 tests 可跑）
- 不改：`Board.ts` / `Catalog.ts` 的数值与算法；`SunAndMoon.ts`/`BallAndBear.ts` 的画面逻辑（除质量档降粒子外尽量不动）；`Tail.ts` 的遮罩几何。

**新建 `platform/` 最小接口**（优先实现顺序）
1. `host.ts`：窗口/胶囊/环境/存储/日志/更新/音频/帧率/常亮/错误 的 feature-detect 封装（低版本安全回退）。
2. `layout.ts`：纯函数 + fixture 测试；`render`/`clickAt` 共用。
3. `lifecycle.ts` + `audio.ts`：切后台/来电/回前台/音频重建。
4. `fonts.ts` + `Drawing.ts` 修补 + hex→rgba：先保证微信画面/字体正确。
5. `log.ts` + `debug.ts` + `metrics.ts`：可观测性与正式版开关。
6. `storage.ts` + `update.ts`：设置持久化与版本更新。
7. `loader`：分阶段/分包/重试（配合分包任务）。

**Top 8 风险再列一次**：① `Path2D` 构造探测；② 胶囊/安全区与暂停/HUD/触摸；③ 8 位 hex；④ `roundRect` 回退保真+调用量；⑤ 生命周期/音频恢复；⑥ 每帧 `uploadData` 带宽与暂停时上传；⑦ 字体回退与文字成本；⑧ 21 图全量预加载/80 MiB 解码/无重试。
