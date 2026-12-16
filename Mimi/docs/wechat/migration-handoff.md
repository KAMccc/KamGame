# 交接说明：Cocos Creator 迁移完成内容、架构与边界

更新：2026-12-15。适用工程：`E:\KamGame\Mimi`（《喵了个咪 · 四猫出击》）；仓库：`KAMccc/KamGame` 的 `main`。迁移主体提交：`394c3f8`（`Add Cocos WeChat build for Mimi Four Paws`）。

> **新会话从 [README 的本地开发交接](../../README.md#本地开发交接) 开始。** 当前由 Session.ts 负责对局，Game.ts 负责 Canvas 2D 绘制，Cocos 组件通过动态纹理上屏，NativeBoard 复用 81 个静止棋子/两个面板；[庭院主界面](../ui/README.md)已选定并接入。后续默认只做本地开发与验证。**最新上传开发版为 0.4.3（2026-12-15 20:05，含猫啃糖圆体、[普通猫可读头像](../ui/cat-faces.md)、猫爪锤九宫格、[暹罗 4–5 背景全幅覆盖](../ui/skill-backdrop.md)与[动画收招/待机缩放 P0](../ui/animation-continuity.md)）**；上传前完整微信模拟器回归 0 失败；二十关验证版与怪物原型仍在本地独立目录，未进微信包。下文记录迁移当时的 6×6 状态，现行验证以 README 和本地测试报告为准。

> **第一阶段变更（已纳入 0.3.0）**　下表及 §2 是迁移时的历史记录。当前回归见 [微信测试](wechat-test-report.md) 和 [逐招性能](performance-report.md)。对局逻辑已拆到 Session.ts，暂停不再持续上传，更新只在前台空闲且玩家确认后应用。

## 1. 迁移时交付状态

| 项 | 状态 |
| --- | --- |
| Cocos Creator 3.8.8 接入 | ✅ 工程可导入；`assets/scenes/Main.scene` 挂 `FourPaws` 组件；CLI 构建成功 |
| 微信小游戏构建 | ✅ `build/wechatgame`：**主包 1.83 MiB / art 分包 8.30 MiB / 总包 10.13 MiB**（限制 4 / 30 MiB）；`cocos-js` 1.28 MiB |
| 平台适配 | ✅ 安全区/胶囊、字体、WebAudio、静音持久化、生命周期、暂停、更新提示、错误日志、内存告警、隐私钩子 |
| 微信模拟器回归 | ✅ **84/84 检查通过、0 失败**：四猫、20 招真实触摸、四张 10+ 全屏终极、伤害/命中同步、待机打断、暂停、静音、布局、字体、WebAudio、console/错误 |
| 浏览器回归 | ✅ `npm test` 全过；与归档原版逐像素对比 **29/29**；布局 8 种机型通过 |
| 体积/素材优化 | ✅ 引擎裁剪（7.21→1.28 MiB）；21 张素材 B 方案压缩（38.18→8.30 MiB 分包）；LXGW WenKai 子集 133 KB |
| 开发体验版 | ✅ **0.2.0 已上传成功**（2026-12-15 10:30，管理员确认；`execution_success`） |
| 手机预览 | ✅ `auto_preview` 已推送；`npm run preview:qr` 可随时重出二维码（约 25 分钟有效） |
| 真机性能/体验 | ❌ **未验证**，需用户在 iOS/Android 上打开体验版/预览反馈；模拟器/桌面数据不能冒充真机 |
| 正式提审/公开发布 | ❌ 未执行；需用户确认，且上线前材料/备案/认证等尚未完成 |
| Git | ✅ `394c3f8` 已推送 `origin/main` 并核对远程一致；仅提交 `Mimi/`，其他游戏未动 |

迁移时版本号：`0.2.0`（`package.json`；旧 Godot 工程曾上传 0.1.0/0.1.1/0.1.2）。AppID：`wx66cd1cd31cf399f8`（旧名「喵了个喵咪呀」；本机开发者工具登录账号「郑珂」）。

## 2. 迁移了什么（完成内容）

### 2.1 Cocos 工程与构建链

- 新增 Cocos Creator 3.8.8 工程结构：`assets/scenes/Main.scene`、`assets/scripts/`、`settings/`、`config/wechatgame.build.json`、`package.json`、`tsconfig*`。
- 运行时入口是单组件 `FourPaws.ts`（挂在 Main 场景 Canvas 节点上）；游戏核心是 `Game.ts` 及其绘制/状态模块。
- `assets/art` 的 21 张原图保持原尺寸和坐标；整目录配置为 Asset Bundle `art`，通过项目级 Bundle 配置（`auto_art_subpackage`）在微信构建中输出为 **分包** `subpackages/art/`。
- 引擎按 2D 最小集合裁剪：`base / gfx-webgl / 2d / ui / affine-transform / custom-pipeline`；其余模块关闭。
- 构建配置：`debug:false`、`useSplashScreen:false`、`md5Cache:false`、`sourceMaps:false`、竖屏、`mainBundleCompressionType:"merge_dep"`。
- 构建后处理：`tools/build-wechat.cjs` 自动复制字体与 OFL 许可、用 B 方案优化图替换 `subpackages/art/native/<uuid>.png`、规范化 `project.config.json`/`game.json`、做体积与 21 图/字体/子包审计、写 `outputs/Mimi/reports/build-latest.json`。
- 开发体验版上传与版本管理：`tools/wechat-upload.cjs`、`tools/version.cjs`；`0.2.0` 已上传；回执 `outputs/Mimi/upload/upload-0.2.0.json`。

### 2.2 微信端运行适配（已落地）

- **渲染**：保留 Canvas 2D → `Texture2D.uploadData(canvas)` → 单 Sprite 动态纹理。微信端 `520×1024`（1x，每帧 2.13 MB 上传）；浏览器预览 `1040×2048`（2x）。Cocos 插屏已关闭，自带加载页显示 art 分包下载进度。
- **安全区**：`Layout.ts` 将 520×1024 内容整体 fit 到 `safeArea`，顶部避开胶囊（`capsule.bottom+4`）。390×844 下内容 370.7×730 @ (9.65, 80)、scale 0.713；8 种机型比例单测通过。
- **字体**：`wx.loadFont('fonts/mimi.ttf')` 加载 MaoKen TangYuan（猫啃糖圆体）子集（74,020 B，`MimiRoundedSubset`，normal 字重，280/280 字符，OFL 1.1 随包；缺的 `·` `½` `−` 从 LXGW 子集合并，`LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt` 同包；失败回退系统 KaiTi/雅黑）。浏览器预览由 `tools/preview.cjs` 内嵌同一子集，`#studio-archive` 保留系统字体；**新增文案（含烘焙到图集的工具名/胜利/下一波）必须重新生成字体子集**。
- **音频**：`wx.createWebAudioContext()`；首次触摸解锁；隐藏/中断 suspend，恢复 resume；静音状态写 `mimi.sound` 并跨重启保持。
- **生命周期**：`onHide`/`onShow`/`onWindowResize`/音频中断；隐藏时跳过 tick/render/upload；恢复时重算布局；暂停状态不被自动解除；更新提示避开攻击中。
- **系统能力**：`setKeepScreenOn`、`onMemoryWarning` + `triggerGC`、`getUpdateManager`、隐私钩子注册、`onError`/`onUnhandledRejection` 本地记录与 console。
- **兼容回退**：微信端强制关闭原生 `Path2D`（走经验证的绝对段路径）；`c.filter` 不支持时只取消受击闪白，不使用 `lighter`；圆角/椭圆有回退；未用 `wx.createOffscreenCanvas`。
- **诊断**：由构建期变体决定（2026-12-16 起）：开发/体验构建（`npm run build:wechat`）在 `envVersion` 为 `web`/`develop`/`trial` 时启用；提审/发布构建（`npm run release:wechat`）在构建期把 `Diagnostics` 替换为 no-op、`DIAGNOSTICS_BUILD=false`，即使审核环境为 `develop` 也不暴露 `__MIMI__`、不写 `mimi.diag`、不轮询测试命令，`createGame` 不返回 `inspect/debug/key/currentAttack`。见 [build-variants.md](build-variants.md)。
- **交互**：Canvas 节点触摸 → board UITransform 反算设计坐标；安全区缩放/偏移正确；首触自动解锁音频。

### 2.3 素材、字体与体积

- B 方案（`assets-wechat/art/`）：20 张 pngquant PNG + `pic` 原图（2.35 MiB）；21 张全部进 art 分包。
- 质量（`tools/verify-art.cjs --build build/wechatgame`）：1x 平均 PSNR 48.15 dB / 最低 37.81 dB，SSIM 均值 0.997 / 最低 0.982；2x 平均 PSNR 45.8 dB / 最低 37.41 dB；并排图人工检查未见色带/边缘异常。已知代价：pngquant 会量化淡 alpha（有警告）；`pic` 保留无损。
- 实验与备选（不入库/不启用）：`assets-wechat/art-a/`（无损 19.99 MiB 原始解码体积）、`art-c/`（C95 4:4:4 JPEG+alpha mask，9.24 MiB，需改加载器）；`experiments/`（2 GB，本地保留）。WebP 不在微信代码包白名单，仅可 CDN。
- 未启用：`--with-pic-jpg`（可再省约 1.7 MiB，但要改 native 扩展名/import `fmt`）；C95；1.5x/2x 默认画布。

### 2.4 测试与自动化

- 浏览器：`npm test`（类型 + 预览构建 + 140 项 switch/tier/damage + 首触 + 20 预览/暂停/慢放/连播/恢复/洗牌/闯关 + 46 波 500 次点击 + 待机 48/32 打断 + 精简 Canvas API 96/20 + 场景链接 + 布局 8 种）。
- 归档对比：`npm run test:archive`（原版全屏 29/29，9×9 版本比对战斗、血条和操作区，依赖本地 `archive/`，不提交）。
- 微信构建审计：`npm run test:build`（21 项：体积、21 图、分包、`game.json`、AppID、字体/OFL、无 map/凭据/日志、`Board` Babel 守卫）。
- 微信模拟器：`npm run test:wechat`（真实触摸 20 招、伤害、待机打断、暂停、静音、音频、布局、字体、错误、性能、7 张截图；84/84，约 6–8 分钟）。
- 性能：见 `docs/wechat/performance-report.md`。**仅桌面浏览器 + 微信开发者工具模拟器数据**：旧脚本只测末尾滚动窗口，无法推断每招峰值；`bootMs≈1.0s`（组件 start→可交互，不是完整冷启动）。真实手机未测。

### 2.5 文档、脚本与可维护性

- 文档：`README.md`、`AGENTS.md`、`docs/wechat/README.md`、`release-runbook.md`、`performance-report.md`、`wechat-test-report.md`、`asset-pipeline.md`、`compliance-and-release.md`、`materials-request.md`、`release-assets-and-copy-drafts.md`、`debug-features-release-plan.md`、`cocos-wechat-build-notes.md`、`wechat-runtime-notes.md`、`migration-handoff.md`（本文）、`evidence/`。
- 一键命令：`npm test`、`npm run test:archive`、`npm run build:wechat`、`npm run test:build`、`npm run test:wechat`、`npm run test:all`、`npm run open:wechat`、`npm run preview:phone`、`npm run preview:qr`、`npm run upload:experience`、`npm run release:wechat`、`npm run art:verify`、`npm run version:*`。
- 证据保留：`outputs/Mimi/`（不提交）与 `docs/wechat/evidence/`（提交）：`wechat-sim/` 7 张截图 + 报告 + 日志 + 构建报告；`asset-pipeline/` 并排图与指标；字体样张；浏览器基准 JSON；政策研究证据。

## 3. 架构与代码地图（后续开发必须知道）

```
Main.scene
  └─ Canvas 节点（FourPaws 组件）
       ├─ 创建离屏 Canvas 520×1024（浏览器 1040×2048）
       ├─ createGame(...)  ← Game.ts 纯 Canvas 2D 核心
       │     状态：Board/Catalog/SunAndMoon/BallAndBear/Tail/Drawing/Sound
       ├─ 非暂停帧：game.tick(dt) → game.render() → texture.uploadData(canvas)
       ├─ 触摸：TOUCH_START → board UITransform 坐标换算 → game.clickAt(x,y)
       ├─ Layout.ts / Platform.ts / Perf.ts / Art.ts
       └─ 开发/体验构建（develop/trial）：__MIMI__、mimi.diag、mimi.cmd 桥；提审/发布构建无诊断
```

| 文件 | 职责 | 修改注意 |
| --- | --- | --- |
| `assets/scripts/FourPaws.ts` | 唯一 Cocos/wx 宿主：加载 art 分包、字体、动态纹理、布局、触摸、生命周期、音频、诊断委托、更新/内存/错误 | 改平台能力先看 `Platform.ts`；诊断实现在 `Diagnostics.ts`（提审构建为 no-op）；不要引入每帧存储读写（当前仅开发构建且按间隔） |
| `assets/scripts/Session.ts` | 对局、预览、输入、队列、命中与音效调度 | 无渲染回归见 tests/session.cjs |
| `assets/scripts/Game.ts` | 画面、待机与对局接口 | 改玩法/视觉需用户批准；保持浏览器与微信共用；`inspect()` 只在 dev 暴露 |
| `assets/scripts/Board.ts` | 6×6 连通块、下落、随机种子、档位、伤害 | **`group()` 必须 `Array.from(s)`**；不要用 `[...set]`（Cocos Babel 坑）；改后跑微信测试 |
| `assets/scripts/Catalog.ts` | 四猫 20 招名称、命中时刻、总时长、档位、颜色 | 改命中/时长会牵动特效、同步与测试断言 |
| `assets/scripts/SunAndMoon.ts` | 四猫动作/特效/全屏终极（橘猫/暹罗/奶牛/布偶） | 视觉不要简化；改后看 4 张终极截图 |
| `assets/scripts/BallAndBear.ts` | 布偶猫熊/玩偶/梦境、随机待机 `rests` | 待机时长/状态与诊断采样相关 |
| `assets/scripts/Tail.ts` / `Drawing.ts` | 尾巴；路径/渐变/回退绘制 | 微信禁用原生 Path2D；`c.filter` 不可靠 |
| `assets/scripts/Platform.ts` | wx 适配：envVersion、safe area/capsule、WebAudio、存储、错误、生命周期、更新、隐私、内存 | 新增系统 API 需同步隐私/权限与两种构建变体行为 |
| `assets/scripts/Layout.ts` | 安全区/胶囊布局 | 改 UI 后跑 `tests/layout.cjs` 与真机比例 |
| `assets/scripts/Perf.ts` | 帧耗时环形采样 | 模拟器数据来自这里 |
| `assets/scripts/Sound.ts` / `Art.ts` | WebAudio 合成音效；21 素材 key | 改素材 key 要同步 `assets/art` 与 `assets-wechat/art` |
| `assets/scripts/Main?` | 无（入口是场景组件） | 不要新建重复 Canvas/FourPaws 实例 |
| `settings/v2/packages/engine.json` | 引擎裁剪 | 新增 Cocos 模块（音频/动画/3D/粒子等）必须加回并重测 |
| `settings/v2/packages/builder.json` | Bundle 配置 `auto_art_subpackage` | 不要往普通构建 config 里塞 `bundleConfigs` |
| `config/wechatgame.build.json` | AppID/竖屏/构建选项 | 改 AppID 后重构建并同步提审材料 |
| `assets/art/` | 21 张源图 + `.meta` | 源图不要被压缩版覆盖；新增素材要有 `key.png` + meta |
| `assets-wechat/art/` | B 方案构建用图（被 build 后处理替换进 native） | 改素材后重跑优化+验证+构建 |
| `assets-wechat/fonts/` | TangYuan 主字体子集、备选字体、OFL、子集脚本 | 新文案必须重跑子集并检查 280 字符覆盖（含烘焙图集文字）；主字体缺字由 LXGW 子集补齐 |
| `tools/build-wechat.cjs` | 一键构建 + 后处理 + 审计 | 构建前会尝试关 DevTools 窗口、清 build；清 `ELECTRON_RUN_AS_NODE` |
| `tools/optimize-art.cjs/.py`、`verify-art.cjs/.py` | 素材压缩/验证 | 参数与映射见 `docs/wechat/asset-pipeline.md` |
| `tools/wechat-test.cjs` + `wechat-cli.cjs` | 模拟器自动化；CLI 参数经 PowerShell 环境变量传递 | 读 `mimi.diag` 的契约见 §5；`mimi.trace` 存储只保留首条 |
| `tests/` | 浏览器/布局/场景/归档/微信构建审计 | `tests/wechat-build.cjs` 是 Babel Set-spread 守卫；不要删 |
| `docs/wechat/` | 全部交付文档与证据 | 改行为时同步更新 |

## 4. 明确边界：没有做什么 / 不是什么

1. **不是 Cocos 原生渲染/组件化重写**：四猫、特效、背景、棋盘、文字、按钮、终极全屏效果仍是 `Game.ts` 的 Canvas 2D 绘制，通过一个 Sprite 动态纹理上屏。没有 Cocos 节点树 UI、SpriteFrame 动画、AnimationController、粒子系统、材质/Shader 重写。后续不要假设可直接用 Cocos UI/Prefab 编辑游戏画面；若确需原生化，应作为新任务评估（保持视觉/动画，先拿真机数据，用户同意）。
2. **浏览器预览不是 Cocos 构建**：`tools/preview.cjs` + esbuild 生成 `preview/FourPaws.html`，与微信共用 `Game.ts` 核心。归档对比 29/29 逐像素一致是视觉回归护栏；不要在浏览器端单独换字体、改 Path2D、改颜色/滤镜而不更新预期与用户确认。
3. **玩法/美术/动画/攻击节奏/界面已由用户确认**：不能重做、简化、删减或自行“优化”表现；任何视觉/交互改变先问用户。已有“自由试玩/招式预览/慢放/连播/换棋盘/限步闯关/静音”是玩家功能，不是待删调试入口。
4. **上线动作有授权边界**。此前的体验版授权仅对应当次上传。后续手机预览、二维码、体验版上传、提审、公开发布或远程推送均按用户新指令执行。微信认证、备案、主体/类目修改、付费/内购、广告/云存档/分享/登录/排行等仍待用户确认。
5. **未完成/未验证事项**：真机性能/帧率/内存/发热/听感；iOS 静音键/音频中断/来电、切后台恢复；Android/真机 `screenTop` 与多比例；弱网分包下载；更新提示真实触发；长时间多局稳定性；`onMemoryWarning` 真机行为。真实手机数据未取得，报告未编造。
6. **发布材料缺口**：最终名称（旧名 vs「喵了个咪 · 四猫出击」）、AppID 是否复用、主体/类目/适龄/单机/变现、微信认证、小游戏备案 + ICP、隐私指引/自审报告/单机承诺/著作权声明/代备案授权、正式图标、9 张备案截图、简介/内容介绍、客服与苹果邮箱、省份等均待用户确认/提供（见 `materials-request.md`）。
7. **游戏内标题/健康忠告/适龄/启动页**：当前首屏直接是棋盘（Cocos 插屏已关闭），没有游戏标题、健康忠告、适龄提示；备案首图与审核通常需要。属视觉新增，未擅自做；待用户确认方案（最小标题/发布专用启动页）。
8. **未启用的优化**：1.5x/2x 默认画布（等真机数据）；`pic` JPEG（约省 1.7 MiB，需改扩展名/fmt）；C95 4:4:4（需加载器合成）；WebP（本地包不允许）；远程 CDN。
9. **已知诊断/测试现象（不是玩法 bug）**：
   - 攻击后 `mimi.diag.state.board` 可能滞后于实际棋盘/补充；`inspect` 命令 `extra.board` 是当前值；自动化待机测试前先 `command('init',{free:true})` 取稳定棋盘。
   - `mimi.trace` 的 storage 写入可能只保留首条；读 `mimi.diag.trace`（内存最近 10 条；`click`/`start.begin` 含 `board`/`seed`）。
   - 待机时 `rests.update()` 在攻击中早退，`rest.which` 可能保持旧值到攻击结束才 reset；攻击期间不绘制待机；断言应看“待机中触摸 → 立即 attack”。
   - 短招（660ms）依赖 diag 在 touch 时强制发布 + 1500ms 周期保留状态；待机时缩短到 250ms 仅为可观测性。
   - 模拟器冷启动约 20–30 秒（工具编译/资源加载），自动化需等待 `mimi.diag` 就绪；首触可能丢失，脚本会重试。

## 5. 后续开发规则（请直接遵守）

### 5.1 必读与范围

- 先读 `Mimi/AGENTS.md`、`Mimi/README.md`、本文；再读相关 `docs/wechat/*`。
- 只改 `E:\KamGame\Mimi`；**不要改** `E:\KamGame\FourPaws`、`E:\Godot\Project\mimi`、`MosslightExpedition`、`Moonveil` 或根仓库未提交改动。
- Git 只暂存 `Mimi/`；不要提交 `build/library/temp/profiles/preview/archive/experiments/node_modules/outputs`、`assets-wechat/art-a|art-c|backup-native`、密钥/凭据/私有配置。
- 用户要求发布游戏时，按根 `AGENTS.md`：验证后普通 push 到 `KAMccc/KamGame` main；正式提审/发布前必须确认。

### 5.2 改代码/素材/文案后的标准流程

```powershell
cd E:\KamGame\Mimi
npm run typecheck
npm test                 # 浏览器回归 + 布局
npm run test:archive     # 若改动影响浏览器画面（应为 29/29；依赖本地 archive）
npm run build:wechat     # Cocos 构建 + 字体/素材后处理 + 体积审计
npm run test:build       # 静态审计（含 Babel 守卫）
npm run release:wechat   # 提审/发布构建（诊断关闭）+ 静态审计 -> build/wechatgame-release
npm run test:wechat:release # 在 DevTools develop 环境检查提审构建无诊断
npm run test:wechat      # 微信模拟器真实触摸回归（约 6–8 分钟；需登录）
```

- 改素材：`assets/art` 加/换图 → 生成 `assets-wechat/art`（B 方案，见 `asset-pipeline.md`）→ `npm run build:wechat` → `npm run art:verify` → 模拟器/真机看效果与体积。不要直接改 `build/` 里生成物或把压缩图写回 `assets/art`。
- 改文案：重跑 `assets-wechat/fonts/tools/subset-fonts.py` 重新生成子集与 charset；确认无缺字；`wx.loadFont` 失败会回退系统字体，需在模拟器看 `mimi.diag.font`。
- 改动画/绘制：保持浏览器与微信共用；`npm test` + `test:archive`（如影响像素）+ 微信模拟器 20 招 + 4 张终极实拍 + 真机确认。
- 改微信平台能力/引擎模块：加模块到 `settings/v2/packages/engine.json`；检查 `Platform.ts` release 隔离、隐私/权限、后台/中断行为；更新文档与测试。
- 改版本：`npm run version:patch|minor|major`（同步 package/lock）；上传需管理员确认，`upload:experience` 返回 pending 时用 `polling_task_result` 查询；回执写 `outputs/Mimi/upload/`。

### 5.3 关键坑（会直接导致线上故障）

| 坑 | 后果 | 规避 |
| --- | --- | --- |
| `[...set]` / Set/Map 展开 | Cocos Babel 编译为 `[].concat(set)`，微信里 group 长度恒 1，全部消除/攻击失效；浏览器正常 | 用 `Array.from`/`forEach`；`tests/wechat-build.cjs` 守卫；微信模拟器必须真触摸复测 |
| JSON/meta 带 UTF-8 BOM | Creator 重置 `art.meta`/bundle 配置、构建静默失败 | 用 Node 或 `[IO.File]::WriteAllText(..., UTF8Encoding(false))`；不要用 PowerShell `Set-Content -Encoding UTF8`/`Out-File` |
| 未清 `ELECTRON_RUN_AS_NODE` | Cocos CLI 报 `bad option: --project` | 用 `npm run build:wechat`（脚本已清） |
| DevTools 打开旧窗口 | `build/wechatgame` 被占用/删不掉 | 先 `wechatide ... close_project_window` 或 `npm run build:wechat` 自动处理 |
| 往普通构建 config 加 `bundleConfigs` | 其他 bundle 不输出（art 不分包） | 用项目级 `builder.json` 的 `auto_art_subpackage`；`assets/art.meta` 带 `bundleConfigID` |
| Cocos 重编码 PNG | 体积从 27.5→38.2 MiB，主包超限 | 构建后 `optimize-art` 替换；`npm run build:wechat` 已自动执行；`--skip-art` 仅调试 |
| `c.filter` / `lighter` / 原生 `Path2D` | 微信 2D 效果不一致/报错；受击闪白失败 | `c.filter` 仅可选；禁用 lighter；微信强制绝对路径回退 |
| 新增文案不补字体 | 缺字/回退系统字体 | 重跑子集脚本；检查 `diag.font` 与截图 |
| 提审构建暴露诊断 | 审核风险/信息泄露 | 审核默认 develop，不能用 `envVersion=release` 当边界；必须用 `npm run release:wechat` 生成 `build/wechatgame-release`，构建期替换 `Diagnostics` 为 no-op 且 `DIAGNOSTICS_BUILD=false`；`test:build:release`/`test:wechat:release` 检查；不要加隐藏调试入口 |
| 默认 1.5x/2x | 上传带宽/渲染翻倍，真机未知 | 1x 为默认；真机数据后再评估；1.5x 4.79 MB/帧、2x 8.52 MB/帧 |
| 首包放 WebP | 微信包白名单不支持 | 本地包只用 PNG/JPEG/TTF |

## 6. 待用户确认 / 下一步

**真机体验与反馈**：体验版 0.2.0 与预览已就绪。请用户用 iOS/Android 真机打开，反馈：四猫/20 招/4 终极是否完整（无黑屏/穿帮）、待机打断、暂停/静音/重启保持、切后台/来电、刘海与胶囊、字体清晰度、音效、真实 FPS/发热/内存、1x 清晰度是否够。真机数据补进 `performance-report.md`；之后决定 30fps/1.5x/预渲染光晕等优化。

**上线前 P0 清单**（详见 `materials-request.md` §9 回复模板）：AppID 是否复用；最终名称与简称；主体/类目/适龄/单机/变现；微信认证；小游戏备案 + ICP 备案；隐私指引/单机承诺/自审报告/著作权声明/代备案授权；客服/投诉邮箱、省份、苹果邮箱；图标、9 张真机截图、简介/内容介绍；是否新增游戏标题/健康忠告/适龄启动页；调试功能文案产品化。

**体验版操作**：`npm run preview:phone`（推送微信）/ `npm run preview:qr`（出二维码，约 25 分钟）；`npm run upload:experience`（需管理员确认）；MP 后台可设体验版/提审/发布（当前未做）。

## 7. 快速验收（任何人接手先跑一遍）

```powershell
cd E:\KamGame\Mimi
git log -3 --oneline            # 应看到 394c3f8 迁移提交及之后的交接文档提交
npm test                        # 浏览器 + 布局
npm run test:build              # 开发/体验构建审计（build/wechatgame 需存在）
npm run test:build:release      # 提审/发布构建审计（build/wechatgame-release 需存在）
npm run test:wechat             # 微信模拟器 84 项（需 DevTools 登录；冷启动 20–30s）
npm run art:verify              # 素材质量/体积复核（写入 experiments/verify）
```

预期：浏览器/布局全过；0.3.0 构建审计 1.84/10.14 MiB、21 图、字体/许可、Babel 守卫通过；模拟器按每招实际结算与独立帧窗口验收，详见 wechat-test-report.md。若只做文档/排查，可跳过微信自动化。

## 8. 关键路径速查

- 工程：`E:\KamGame\Mimi`
- 构建产物：`E:\KamGame\Mimi\build\wechatgame`（不入库）
- 构建日志/报告/回执/二维码：`E:\KamGame\outputs\Mimi\{logs,reports,upload,preview,wechat-test}`（不入库）
- 测试证据：`E:\KamGame\Mimi\docs\wechat\evidence\wechat-sim\`（入库）；`outputs/Mimi/wechat-test/report-latest.json`
- 文档：`E:\KamGame\Mimi\docs\wechat\`；本文件 `migration-handoff.md`
- Cocos：`E:\CocosCreator\3.8.8\CocosCreator.exe`；微信开发者工具：`E:\Tencent\微信web开发者工具`（`wechatide`）
- 本地归档（对比测试用）：`E:\KamGame\Mimi\archive\`（不提交）
- 远端：`https://github.com/KAMccc/KamGame.git`，`main`；迁移提交 `394c3f8`
