# Mimi 工程协作约定（《喵了个咪 · 四猫出击》）

> **Harness 入口（置顶）**：[docs/harness/README.md](docs/harness/README.md) 是协作 harness 的地图；[workflow.md](docs/harness/workflow.md) 约定角色、任务卡和执行流程；[verification.md](docs/harness/verification.md) 给出按改动类型必跑的验证矩阵。非平凡任务先在 [docs/plans/](docs/plans/README.md) 建立计划（模板：[TEMPLATE.md](docs/plans/TEMPLATE.md)）；本文件保留常驻硬约束与快速索引。

适用于本目录及 KamGame 仓库中的 Mimi 工程。先读 [README.md](README.md)、[docs/wechat/migration-handoff.md](docs/wechat/migration-handoff.md)（迁移完成内容/架构/边界/交接）和 [docs/wechat/](docs/wechat/README.md)。本工程同时服务浏览器试玩与微信小游戏；玩法、美术、动画、攻击节奏和视觉表现已由用户确认，**未经用户同意不要重做或简化**。

## 范围与隔离

- 暹罗猫[第二轮 A](docs/ui/siamese-v2/README.md)已验收，保留第一轮作基线。用户认可 [B1 原地慢走](docs/ui/siamese-v2/walk/README.md)的稳定视线、眨眼动耳与七段尾巴。B2 位移和 B3 奔跑暂缓。[B4 随动](docs/ui/siamese-v2/follow/README.md)已认可。[D 午后小憩](docs/ui/siamese-v2/day/README.md)接上第一轮序列帧，默认蓝披风，待用户确认。均为独立浏览器样件。分别用 `node docs/ui/siamese-v2/test.cjs`、`node docs/ui/siamese-v2/walk/test.cjs`、`node docs/ui/siamese-v2/follow/test.cjs` 和 `node docs/ui/siamese-v2/day/test.cjs` 检查对应批次。

- 暹罗猫小院互动样件见 [第一轮 C](docs/ui/siamese-v1/cycle/README.md)。A、B、C 共用站睡素材。更改时直接以浏览器默认本地文件权限检查显示和点击，勿将此页面的调试按钮或原始图集打入游戏。

- 只改 `E:\KamGame\Mimi`。**不要修改** `E:\KamGame\FourPaws`（并行版本）、`E:\Godot\Project\mimi`（旧 Godot 工程）、`MosslightExpedition`、`Moonveil` 等其他工程或未提交改动。
- KamGame 根仓库当前有并行未提交改动（如 `README.md`、`MosslightExpedition/`、`Moonveil/`）；提交时只 `git add Mimi/...`，逐项核对暂存路径，禁止夹带。
- `outputs/`、`preview/`、`build/`、`library/`、`temp/`、`profiles/`、`experiments/`、`node_modules/`、`archive/`、`assets-wechat/art-a|art-c|backup-native/` 等保留本地，不入库。禁止提交 AppSecret、上传密钥、`.key`、凭据和本机私有配置；AppID 与构建日志可入库（日志放 `outputs/`）。
- **后续默认仅本地开发和验证**。用户明确要求相应操作时再推送手机预览、生成二维码、上传体验版、提审、发布或推送 GitHub。过去的体验版授权仅对应当次上传。认证、备案、付费须先向用户确认。

## 常用命令

> 这里是常用命令速查；按改动类型应跑哪些门禁，以[验证矩阵](docs/harness/verification.md)为准。

| 目的 | 命令 |
| --- | --- |
| 浏览器预览构建 | `npm run preview` |
| 浏览器回归（类型+触摸+20招+待机+场景+布局） | `npm test` |
| 归档逐像素对比（依赖本地 archive） | `npm run test:archive` |
| 微信开发/体验构建（诊断开启，含素材压缩、字体、体积审计） | `npm run build:wechat` → `build/wechatgame` |
| 微信构建静态审计（开发/体验构建） | `npm run test:build` |
| 微信提审/发布构建（诊断关闭）+ 静态审计 | `npm run release:wechat` → `build/wechatgame-release` |
| 提审构建静态审计 | `npm run test:build:release` |
| 打开微信开发者工具模拟器 | `npm run open:wechat` |
| 微信开发构建模拟器自动化回归 | `npm run test:wechat` |
| 提审构建 DevTools develop 环境检查 | `npm run test:wechat:release` |
| 构建变体查看/恢复开发源 | `npm run variant:show` / `npm run variant:dev` |
| 手机预览/二维码 | `npm run preview:phone` / `npm run preview:qr` |
| 上传开发体验版 | `npm run upload:experience` |
| 版本号 | `npm run version:show` / `version:patch` / `version:minor` / `version:major` |
| 素材校验/并排图 | `npm run art:verify` |

## 微信构建环境与关键坑

- Cocos Creator 3.8.8：`E:\CocosCreator\3.8.8\CocosCreator.exe`；微信开发者工具：`E:\Tencent\微信web开发者工具`（`wechatide` 已在 PATH）。
- **启动 Cocos CLI 前必须清除 `ELECTRON_RUN_AS_NODE`**，否则报 `bad option: --project`。`tools/build-wechat.cjs` 已处理。
- 登录：`wechatide -c DeepSeek check_wechatide_status --skill-version 0.3.9`；过期时 `wechatide -c DeepSeek login --type window` 让用户扫码。
- 构建命令：开发构建用 `CocosCreator.exe --project E:\KamGame\Mimi --build "configPath=E:/KamGame/Mimi/config/wechatgame.build.json"`（任务/产物名 `wechatgame`）；提审构建由 `tools/build-wechat.cjs --release` 生成临时配置（`outputName=wechatgame-release`）并检查对应任务名。退出码 0/36 均可能成功，最终以日志 `build Task (<outputName>) Finished` 与产物为准。
- **JSON/meta 必须 UTF-8 无 BOM**。PowerShell 5.1 的 `Set-Content -Encoding UTF8`/`Out-File` 会带 BOM，导致 `assets/art.meta` 被重置、bundle 不生效或构建静默失败。用 `[IO.File]::WriteAllText($p,$s,[Text.UTF8Encoding]::new($false))` 或 Node `fs.writeFileSync(...,'utf8')`。
- 构建前要关闭微信开发者工具项目窗口（`wechatide ... close_project_window` 或构建脚本自动尝试），否则对应产物目录被占用无法清理。
- **构建变体（审核默认 develop，不能靠 `envVersion=release` 关闭诊断）**：`npm run build:wechat` 是开发/体验构建（诊断开启，产物 `build/wechatgame`）；`npm run release:wechat` 是提审/发布构建（构建期替换 `Diagnostics` 为 no-op，产物 **`build/wechatgame-release`**，并自动审计）。**上传审核只传 `build/wechatgame-release`**，不要误传体验构建。变体源在 `tools/variants/{dev,release}/`，`assets/scripts/{BuildVariant,Diagnostics}.ts` 是生成文件；改变体后运行 `npm run variant:dev`，不要手改生成文件。原理与验证见 [docs/wechat/build-variants.md](docs/wechat/build-variants.md)。
- 引擎裁剪在 `settings/v2/packages/engine.json`（当前 `base/gfx-webgl/2d/ui/affine-transform/custom-pipeline`，`cocos-js` 1.28 MiB）。新增 Cocos 功能（音频/动画/遮罩/3D 等）必须同步加回模块并重测。
- Bundle 配置：`assets/art.meta` 的 `bundleConfigID: auto_art_subpackage` + `settings/v2/packages/builder.json` 的 `bundleConfig.custom.auto_art_subpackage`（wechatgame → `subpackage`）。**不要**在普通构建的 `config` 里塞 `bundleConfigs`（会关闭其他 bundle 输出）。构建后应见 `subpackages/art/` 与 `game.json.subpackages`。
- 原始 PNG 会被 Cocos 重编码膨胀；`build:wechat` 在构建后调用 `tools/optimize-art.cjs` 替换 `subpackages/art/native/<uuid>.png`，源图不动。当前 art 分包共 94 张图：`assets/art/` 原有 27 张 + `assets/art/maple/` 枫林 UI 60 张 + `assets/art/launch/` 启动页 7 张（后两类已预压缩，并作为 Sprite 资源导入）。替换依赖 `assets/art/<key>.png.meta`、Maple 与 `tools/launch-ui-art.manifest.json` 的 uuid 映射；启动页 7 图由 optimize-art 按 manifest 回写并硬校验 CADPA SHA；改素材后必须重跑并 `npm run test:build`（`art:verify` 仍只覆盖 27 张原图）。
- **Cocos Babel Set-spread 坑（已修复并加守卫）**：`[...set]` 被编译成 `[].concat(set)`，在微信里 group 长度恒 1，导致所有消除/攻击失效而浏览器正常。`Board.ts` 使用 `Array.from(s)`；`tests/wechat-build.cjs` 核对同一 Set 的创建、添加和 Array.from 返回，允许压缩变量重命名。新增 Set/Map 展开时一律用 `Array.from`/`forEach`。
- 微信端 Canvas 2D：`c.filter` 不可靠（仅用于受击增亮，不支持时直接不闪，不要用 `lighter`）；`Path2D` 在微信强制走绝对路径回退（`setNativePath2D(false)`）；`roundRect/ellipse` 有回退；不要改成 `wx.createOffscreenCanvas`（可能破坏 ImageAsset 原生图判定）。
- 动态纹理：保留 `wx.createCanvas()` 离屏 2D + `Texture2D.uploadData(canvas)`，全屏 Sprite 显示，静止棋子另用共享图集。默认 1x（520×1024，每帧 2.13 MB 上传）；1.5x/2x 的带宽与风险见性能报告，未经真机数据不要默认提高。
- 字体：微信 `wx.loadFont('fonts/mimi.ttf')` 加载 `assets-wechat/fonts/mimi-rounded-subset.ttf`（猫啃糖圆体 TangYuan 子集，**129,852 B，family `MimiRoundedSubset`，动态文字 normal 字重，461/461**；2026-12-16 追加枫林小径首页/战斗、目标提示、关卡选择、暂停与结算文案，以及启动页忠告/8+ 弹窗文案；源字体缺的 `·` `½` `−` 从 LXGW 子集合并），`tools/build-wechat.cjs` 同时复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt`；浏览器预览由 `tools/preview.cjs` 内嵌同一子集，`tools/browser.ts` 在非归档模式以 normal 字重使用，`#studio-archive` 保留系统字体（`npm run test:archive` 29/29 依赖）；`tools/garden-atlas.cjs` 烘焙的 `assets/art/garden.png` 图内文字也覆盖为同一字体并用 `font-weight:700` 合成加粗；`tools/font-coverage.cjs` 会扫描 `assets/scripts/` 全部界面字符串并从 `garden.html`/`garden-meters.js` 提取烘焙文案纳入子集；加载页 Cocos Label 仍为引擎默认字体；Cocos 原生 Prefab 的 Label 绑定 `assets/art/maple/fonts/mimi-rounded-subset.ttf`（同 UUID），微信运行按 art 包加载。**新增文案（含烘焙图集文字）必须重新跑 `assets-wechat/fonts/tools/subset-fonts.py` 并检查缺字**（本机用 `experiments/phase1-validation/deps` 的 fontTools 4.67.0，`--skip-lxgw --skip-zcool` 仅重建圆体并同步两处 TTF），否则回退系统字体。
- 文件白名单：本地包不能放 WebP（官方白名单不含 webp），只用 PNG/JPEG/TTF 等；`--with-pic-jpg` 可再省约 1.7 MiB，但需改 native 扩展名与 import `fmt`，启用前先在模拟器/真机验证。
- 安全区：主线的首页由 `HomeLayout.ts`、战斗由 `MapleLayout.ts` 按 390×844 页面适配并避让微信胶囊；背景出血到屏幕边缘。波次/归档继续使用 `GardenLayout.ts`。主界面诊断读 `mimi.diag.garden`（主线构建里为 Maple 页布局）与 `mimi.diag.homeLayout`，开发预览继续用 `Layout.ts` 的整体适配。触摸从物理屏幕像素换算，避免上下偏移。

## 代码与测试约定

- 修改配乐、短音或动作时序，先读[音乐与音效维护手册](docs/design/audio.md)。[入选清单](audio/manifest.json)与同目录 59 份 WAV 是双端构建输入。修改后跑 `npm run test:audio`，动作变化同时复核 [Catalog](assets/scripts/Catalog.ts)、[AudioCues](assets/scripts/AudioCues.ts) 和 `npm run test:clear`。微信需用构建脚本复制并验证 art 分包音频。保留棋盘与换猫两套触发时间、旧静音记录及前后台中断保护。

- 普通猫可读头像由共享 `assets/scripts/FaceCache.ts`（`readableFaces`：512×128 图集、108/128 头像、alpha 0.87、身份色留白）生成：主界面 Canvas、微信 `NativeBoard` 与二十关预览共用同一张图集；旧预览/归档与关卡「原版」保留全脸。详见 [cat-faces.md](docs/ui/cat-faces.md)，回归 `tests/cat-faces.cjs` 随 `npm test` 执行。
- 二十关棋盘用共享 `FaceCache` 的普通猫头像，由共享 [LevelView.ts](assets/scripts/LevelView.ts) 显示目标标志和伙伴动效。特殊棋子见[源图、提示词和打图集流程](docs/ui/level-pieces/README.md)，`assets/art/levelPieces.png` 已进入 0.5.0 主线微信包。纸箱使用无底板的独立图块，冰块是覆盖整颗棋子的半透明冻结层，小鱼干与水浪底座共用一张图；伙伴保留紫底金边圆章。切换显示不应改变棋局。测试 `tests/level-readability.cjs` 包含第五关五种棋子同盘对比、6/7 纸箱盘面、灰度、近似色觉模拟与减少动态效果检查，随 `npm run test:levels` 执行。

- [庭院二十关验证版](docs/design/garden-levels.md)单独用 `npm run preview:levels` 与 `npm run test:levels`。1–5 关保留原有种子、盘面和目标，6–20 关新增；20 关步数按首版主线放宽，验证路线统一余 10 步，且全部不点猫头鹰；第 16 关种子为 7。猫头鹰仍可点一次随机清一种猫（使用棋盘种子），但不是必需条件。拆箱关只给兔子，不放猫头鹰；独立验证页仍保持自由切关、不加解锁和存档；0.5.0 主线使用同一关卡数据并由 [LevelProgress.ts](assets/scripts/LevelProgress.ts) 保存解锁、当前关和通关状态。保留限步、不加倒计时。关卡规则在 Levels.ts；主线和波次预览分别传/不传 LevelView。特殊格包含负数 ID，不可直接当作四猫图集索引。怪物仅负责表现，[并行制作约定](docs/design/monster-brief.md)列出独立目录与接入边界。

- 迭代[棋盘消除手感升级](docs/ui/clear-feedback.md)时，先看 ClearFeedback.ts 的时序和五档参数、ClearDrawing.ts 的粒子与数量。保持棋盘时间独立于换猫延迟。用 `npm run preview:clear` 对比关键帧，`npm run test:clear` 检查声音与画面，改动后同步参数说明和验收记录。

- 2026-12-15 已选定并接入[庭院主界面](docs/ui/README.md)。9×9 静止棋子和上下操作栏由 NativeBoard.ts 内的原生节点显示，攻击、提示、遮罩由 Canvas 合成。保持 Board、Grid、GardenLayout、Session 的绘制和输入坐标一致。用 `npm run preview:garden` 检查道具与胜利。

- 猫爪锤（道具 1）由 `Board.ts` 的 `toolCells` 返回目标格周围的 3×3，棋盘边缘裁剪；瞄准高亮和落下结算共用该函数。清除格数沿用现有强制出招规则计算档位和伤害。回归断言见 `tests/session.cjs`、`tests/host.cjs`、`tests/game.cjs`、`tests/garden.cjs` 和 `tools/wechat-test.cjs`。

- 技能背景见 [skill-backdrop.md](docs/ui/skill-backdrop.md)。`tests/skill-backdrop.cjs` 覆盖四猫 k=2/k=3 与暹罗 k=1；4–5 只有暹罗的 `heavy` 有蓝色背景罩层，橘猫、奶牛猫、布偶猫没有背景替换。`Game.ts` 的 `bleed` 条件包含 `k===1 && active===1`，`SunAndMoon.ts` 的 `heavy(t, bleed?)` 接收该区域。已随 0.4.3 开发版上传（2026-12-15 20:05）。

- 动画连续性见 [animation-continuity.md](docs/ui/animation-continuity.md)。P0 已随 0.4.3 上传：`Catalog.ts` 的 `homePoses` 统一四猫落脚基准，`Game.ts` 以模拟时间对 1.10/1.17 待机额外缩放做 120ms 补间、攻击收招提前回基准、布偶 k=4 在 2300–2450ms 按 `GardenLayout` 推导的变换从全屏坐标回到庭院坐标；仅 `live && !opts.levels` 生效。P1（`back()` 内部收招过渡、布偶巨熊内部节点、同猫/换猫/休憩过渡、休憩首尾挤压缩放与完整 `tests/animation-continuity.cjs`）尚未实施。

- 浏览器预览与微信共用 `Session.ts`（对局、输入、预览和命中，不依赖绘制）与 `Game.ts`（Canvas 画面和待机）；`tools/browser.ts` 走 esbuild，不经过 Cocos；`FourPaws.ts` 管理 Cocos/wx 宿主和原生棋盘，游戏核心不依赖 DOM/wx。

- 胜利结算统一由 [Victory.ts](assets/scripts/Victory.ts) 绘制，主线、波次预览与二十关预览共用；不要恢复 `Garden.ts` 的旧右侧胜利牌或关卡视图的旧胜利卡。顶部立绘区为完整猫身预留高度，展示的是最后完成攻击的猫（`winnerCat`，不是随机），四个猫形象都使用完整裁剪。结算成功时隐藏 `NativeBoard`/`NativePanels`，由 Canvas 绘制棋盘和遮罩；按钮首击锁定、空白不关闭，`返回` 走宿主 `onHome`。关卡解锁与进度已由 [LevelProgress.ts](assets/scripts/LevelProgress.ts) 接入主线；`全部通关` 标题尚未单独制作。回归见 `tests/victory.cjs`（随 `npm test`）和 `npm run test:levels`；改结算文案后按字体流程重建子集。详见 [victory.md](docs/ui/victory.md)。

- 2026-12-16 已按 [枫林小径交接](docs/ui/maple-cocos-handoff.md) 实装首页「C · 枫林小径」与 20 关主线战斗 UI（已随 0.6.0 开发版上传）。Cocos/微信正式运行由 `FourPaws.ts` 从 art 包加载 `assets/art/maple/HomeView.prefab` 与 `BattleHUD.prefab`，由 [MapleHomeView.ts](assets/scripts/MapleHomeView.ts)、[MapleBattleHUD.ts](assets/scripts/MapleBattleHUD.ts) 驱动；原生节点包括首页双猫、木路牌、设置、居中的关卡入口与选关面板（1.0 已移除资源栏、礼盒与底栏三入口），以及战斗顶栏、五种目标（箱子/花、冰/芽、溪流鱼、完整火力条、伤害+可选鱼加成）、四道具与提示。浏览器预览仍走 Canvas 兼容路径：`Home.ts`、`Game.ts` 与 `MapleCanvasHud.ts`；两套路径共用 `MapleLayout.ts`、`MapleUI.ts`、`LevelHints.ts`、`Session.ts`、`Levels.ts` 与同一份存档，玩法数据与命中结算不重复。资源、Prefab 生成脚本见 [maple-ui-art.cjs](tools/maple-ui-art.cjs) 与 [maple-ui-prefab.cjs](tools/maple-ui-prefab.cjs)，模型/Prefab 静态回归见 [tests/maple.cjs](tests/maple.cjs)。首页与战斗文案改后按字体流程重建子集。真机未验收；证据见 [maple-ui-2026-12-16](docs/wechat/evidence/maple-ui-2026-12-16/README.md) 与 [home-cleanup-2026-12-16](docs/wechat/evidence/home-cleanup-2026-12-16/README.md)。

- 小院首页由 [HomeLayout.ts](assets/scripts/HomeLayout.ts)、[Home.ts](assets/scripts/Home.ts) 和场景协调 [App.ts](assets/scripts/App.ts) 驱动。浏览器与微信进入小院后，主按钮从当前存档关开始 20 关主线，底栏居中的「关卡」打开 20 关选择（仅已解锁关卡可进），通关后更新进度并可点「下一关」或 4 秒后自动进入下一关；暂停卡下部「回小院」、胜利弹窗「返回」都经 App 回小院；回院后重开从当前存档关开始，不保留中途棋盘。**1.0 首页已移除体力、猫爪币、水晶鱼、礼盒、猫咪、衣橱、商店占位入口、样例数值和对应提示/点击，仅保留设置、主按钮、双猫、关卡入口和选关面板；素材保留供 1.1 接入真实系统，不设运行时开关**；无体力/经济存档，关卡进度存本地 `mimi.levels`。Cocos 原生首页与战斗 HUD 由上述 Prefab 节点构成，旧的 Canvas 首页图层（[home-atlas.cjs](tools/home-atlas.cjs) 生成）只保留为历史兼容素材；双猫复用现有 `idle/hop/hug/run` 素材。`App.ts` 的 `init()`/`startRun()` 会自动离开首页，仅供调试和回归；正式入口用真实触摸。首页诊断读 `mimi.diag.homeLayout`、`state.mode` 和 `state.home`。回归见 [tests/home.cjs](tests/home.cjs)、[tests/progression.cjs](tests/progression.cjs)（随 `npm test`）、[tests/maple.cjs](tests/maple.cjs) 的首页 Prefab 静态检查、`tests/layout.cjs` 的 8 种屏型，以及 [home/README.md](docs/ui/home/README.md)。改首页文案后按字体流程重建子集。

- 10+ 全屏终极（`attack.k === 4`，四猫第五档）必须盖住战斗 UI：`Game.uiState().ultimate` 为真时，原生 `FourPaws` 用 `mapleBattleHudVisible` 整体隐藏 `BattleHUD`（顶部栏/目标/道具/提示条），Canvas 路径跳过 HUD 绘制并屏蔽 HUD 命中，攻击结束后恢复；不要把原生 HUD 重新叠回终极上方。回归见 `tests/maple-ultimate.cjs`、`tests/host.cjs` 与 [ultimate-hud-2026-12-16](docs/wechat/evidence/ultimate-hud-2026-12-16/README.md)；`forceUltimate` 仅开发/体验诊断命令，用于稳定触发四猫 k=4，提审/发布构建不暴露。

- 独立启动页「奶油棋盘」由 [LaunchLayout.ts](assets/scripts/LaunchLayout.ts)、[LaunchCopy.ts](assets/scripts/LaunchCopy.ts)、[LaunchUI.ts](assets/scripts/LaunchUI.ts)、[LaunchView.ts](assets/scripts/LaunchView.ts) 与 `assets/art/launch/LaunchView.prefab` 构成，主线/微信冷启动先进入 `launch`，真实点「开始游戏」只进 `home`（不再调用 `startRun/init/resetProgress`）；`Game` 在启动期延迟初始化并由音频门闩静默。`launchHit` 必须带弹窗状态；木牌按压/移出/取消/多指由共享状态机处理，进 `home` 后 320ms 输入保护窗防重叠双击。暂停/结算/切后台/resize 不回启动页。8+ 弹窗正文存于 `LaunchCopy.rating`，当前 `approved: false` 为**发布前待核**；不改 CADPA 原图字节。回归见 [tests/launch.cjs](tests/launch.cjs)、[tests/host.cjs](tests/host.cjs)、[tests/layout.cjs](tests/layout.cjs)、`tools/wechat-test.cjs`；说明见 [launch-board.md](docs/ui/launch-board.md)。
- Creator 导入/构建可能把 `LaunchView.prefab`/`.meta` 重序列化为当前版本格式（例如 meta `ver` 升到 1.1.50、缩进/fileId 变化），节点/组件/UUID 不变；`node tools/launch-ui-prefab.cjs --check` 以生成器规范输出为准，若编辑器重写后需要规范输出可重跑生成器（构建产物与规范输出语义一致）。启动页证据：`docs/wechat/evidence/launch-board-2026-12-16/`。

- 诊断开关由**构建期变体**决定，不能只看 `envVersion`：开发/体验构建（`build:wechat`）在 `envVersion` 为 web/develop/trial 时暴露 `__MIMI__` 与 `mimi.diag`、轮询 `mimi.cmd`；提审/发布构建（`release:wechat`）把 `Diagnostics` 编译为 no-op，**无论 develop/trial/release 都不暴露、不轮询、不写诊断存储**。`createGame` 还受构建期 `DIAGNOSTICS_BUILD` 门禁，提审构建只返回核心 API：`clickAt/press/aim/release/cancelAim/resize/tick/render/init/setSound/isPaused/canPromptUpdate`，不返回 `inspect/debug/key/currentAttack`。正式版更新必须通过 canPromptUpdate 判断并等待玩家确认。暂停遮罩只画一次，恢复前台和布局变化时重绘。
- 诊断存储键（仅开发/体验构建）：`mimi.diag`（布局/字体/性能/状态/错误）、`mimi.errors`、`mimi.trace`、`mimi.cmd`/`mimi.cmdResult`；用户设置/存档：`mimi.sound`、`mimi.levels`（两种构建都保留）。诊断实现集中在 `assets/scripts/Diagnostics.ts`，提审构建替换为无通道/无存储的 no-op。
- 诊断注意：**`mimi.trace` 的 storage 写入在模拟器里可能只保留首条，请读 `mimi.diag.trace`**（内存最近 10 条；`click`/`start.begin` 现含 `board` 与 `seed` 便于核对）。攻击后 `mimi.diag.state.board` 可能滞后于棋盘/补充，`inspect` 命令的 `extra.board` 是当前值；自动化测试做待机打断前先 `command('init', {free:true})` 取得稳定棋盘，不要用攻击刚结束的 diag board 选点。这些是诊断通道现象，不是玩法状态错误。
- 改动画/绘制后必须 `npm test`；改动影响浏览器渲染的需 `npm run test:archive` 29/29（比对战斗、血条与操作区，排除新棋盘和预览中共用图集的两张小头像；浏览器端不要切换字体/Path2D/颜色）。
- 微信改动后：`npm run build:wechat && npm run test:build && npm run test:wechat`；涉及发布开关/提审构建时再跑 `npm run release:wechat`（含 `test:build:release`）与 `npm run test:wechat:release`（DevTools develop 环境无诊断检查）。`test:wechat` 用真实触摸跑 4 猫×5 招、伤害、待机打断、暂停、静音、布局、字体、音频、性能并截图；初次打开窗口需约 20–30 秒冷启动。
- 新增文案/UI/功能时同步更新：`docs/wechat/wechat-test-report.md`、性能记录（如有）、`README.md`、本文件；用户提供的资料写进 `docs/wechat/materials-request.md`。

## 发布与维护流程（仅在用户要求相应操作时使用）

1. 改版本号：`npm run version:patch|minor|major`（同步 `package.json` 与 lock；上传版本号取 `package.json`）。
2. 构建：`npm run release:wechat`（提审/发布变体构建 + 静态审计，产物 `build/wechatgame-release`；上传审核只用该产物）。保留 `outputs/Mimi/logs/`、`outputs/Mimi/reports/build-latest.json`。
3. 回归：`npm test`、`npm run test:wechat`（如登录可用）；关键截图归档到 `docs/wechat/evidence/wechat-sim/`。
4. 体验版：`npm run upload:experience`，按提示在手机/开发者工具确认；`npm run preview:phone` 或 `npm run preview:qr` 给用户扫码真机体验（预览码约 25 分钟，体验版二维码约 7 天）。
5. 真机验收：四猫×五招、全屏终极、待机、暂停、切后台/来电、静音、刘海/胶囊、60/30 FPS 与内存；把真实手机结果补进 `performance-report.md`，不得用模拟器/桌面数据冒充。
6. 正式提审/发布：先完成 `docs/wechat/release-runbook.md` 与 `materials-request.md` 的确认项（AppID/名称/主体/类目/适龄/备案/隐私/截图/图标/简介/软著或版号/自审报告/微信认证/苹果账号邮箱等），**得到用户明确同意后再提审/发布**。审核通过后需在后台手动发布。
7. Git：`git status` 核对；只 `git add Mimi/...`；提交信息写清改动/验证/未完成项；按根 [AGENTS.md](../AGENTS.md) 与用户当次范围决定是否推送 `KAMccc/KamGame` main。

- 每招数据读 `mimi.diag.lastMove`，不要把末尾 240 帧的 `perf` 当成一次招式。只在开发/体验构建提供定格截图命令。
- `npm test` 含无画布对局、模拟宿主、字体覆盖测试。B 方案源图或压缩图哈希不符时重新生成，禁止直接修改清单绕过检查。

## 本轮验证记录（2026-12-16 · 启动页 / 首页清理 / 主线本地构建）

- 构建：`npm run build:wechat` 成功；主包 **1.97 MiB（2,063,686 B）**、art 分包 **11.44 MiB（11,998,024 B / 94 图）**、总包 **20.54 MiB（21,534,042 B）**；字体 461/461、129,852 B；`npm run test:build` 通过、`npm run art:verify` status OK；报告 `outputs/Mimi/reports/build-latest.json`，日志 `launch-build-2.log`、`launch-test-build-2.log`、`launch-art-verify-2.log`。当前 `build/wechatgame` 为并行首页清理会话 18:44 在同一共享树上的等价重建（字节数相同，`home-cleanup-build.log`；`build-latest` 已指向该次），构建后的 `test:build`/`art:verify` 复跑通过。
- 浏览器（最终树）：`npm test` 44 项 Node + 全部浏览器回归（含 `tests/launch.cjs` 静态 11 项 + 7 屏型）、`npm run test:launch`（--shots）、`npm run test:levels`（48 项 + 20 条路线）、`npm run test:archive` 29/29、`npm run test:audio` 7/7 + WebAudio 均通过；日志 `outputs/Mimi/logs/launch-final-*.log`，证据 `docs/wechat/evidence/launch-board-2026-12-16/`。
- 微信模拟器：全量 `npm run test:wechat` **162 项检查、0 失败、5 个截图缓存警告**（20 招 50–56 FPS、最慢 112 ms、bootMs 1616 ms）；`--garden-only` **51 项、0 失败、3 个截图缓存警告**（bootMs 1633 ms，胜利/解锁/自动下一关/暂停回院通过）；日志 `launch-wechat-full.log`、`home-cleanup-wechat-garden-3.log`，报告 `outputs/Mimi/wechat-test/report-2026-12-16T10-25-06-446Z.json`、`report-2026-12-16T10-25-09-052Z.json`（副本在证据目录）。
- 10+ 终极 HUD 修复（2026-12-16 晚）：`npm test` **46 项 Node + 全部浏览器/启动页回归**、`test:levels` **49 项 + 20 条路线**、`test:archive` **29/29**、`build:wechat`、`test:build` 通过；微信模拟器 `--garden-only` **51 项、0 失败、1 个截图缓存警告**；另用诊断 `forceUltimate` 在真实战斗逐一验证四猫 k=4：`nativeHud=false` 4/4、结束后恢复 `true` 4/4。日志 `outputs/Mimi/logs/ultimate-fix-*.log`、证据 [ultimate-hud-2026-12-16](docs/wechat/evidence/ultimate-hud-2026-12-16/README.md)；真机未验证。
- 构建期发布开关与诊断隔离（2026-12-16 晚）：`npm test`（含新增 `tests/build-variant.cjs` 与 host 双变体用例）通过；`npm run build:wechat` + `npm run test:build` 通过（开发构建诊断通道 3/3）；`npm run release:wechat` 通过（提审构建 forbidden token 0；主包 1.96 MiB / art 11.44 MiB / 总包 20.53 MiB）；`npm run test:wechat` 开发构建 **0 失败、0 警告**（20 招）；`npm run test:wechat:release` 在 DevTools `develop` 环境 **11/11 通过**（无 `__MIMI__`、无诊断存储、`mimi.cmd` 不被响应、启动页→小院正常）。证据 [build-variants-2026-12-16](docs/wechat/evidence/build-variants-2026-12-16/README.md)、计划 [构建期发布开关](docs/plans/active/2026-12-16-build-diagnostics-isolation.md)；真机未验证；已随 0.6.0 开发版上传（2026-12-16），未提审/发布。
- 未验证/限制：真机未测；8+ 弹窗正文 `approved:false` 发布前待核；模拟器固定 390×844；忠告墨迹约 1–3 px、弹窗遮罩 Canvas 暖棕 vs 原生黑、关闭钮约 1 px 为已记录非阻塞偏差；`LaunchView.prefab` 经 Creator 构建会被重序列化（最终树已恢复生成器规范输出，`--check` 通过）。详细验收见 [启动页计划](docs/plans/active/2026-12-16-launch-board.md) 与 [证据 README](docs/wechat/evidence/launch-board-2026-12-16/README.md)。

## 未完成/待用户确认（截至 2026-12-16）

- 开发版最新已上传为 **0.6.0**（2026-12-16，管理员确认，`execution_success`；`outputs/Mimi/upload/upload-0.6.0.json`；上传体积 21,511,554 B；历史 0.5.0/0.4.3/0.4.2/0.4.1/0.4.0/0.3.0/0.2.0 回执同在 `outputs/Mimi/upload/`）。0.6.0 在 0.5.0 基础上加入 2026-12-16 枫林小径原生 UI、首页占位清理、独立启动页、59 项音频、10+ 终极 HUD 遮挡修复与构建期发布开关；上传时 94 张素材、字体 461/461（129,852 B），主包 1.97 MiB / art 分包 11.44 MiB / 总包 20.54 MiB。发布后简单回归 `npm run test:build` 与 `tests/build-variant.cjs` + `tests/host.cjs` 通过；DevTools `--garden-only` 两次因 `automation_evaluate` 超时未完成（自动化桥问题，未观察到代码错误）。未设置体验版、未提审、未公开发布。旧预览码已过期，需重新生成才对应最新构建。
- 真机性能与体验数据（需用户扫码）；开发者工具模拟器与桌面浏览器数据不能替代。
- 正式名称（旧名「喵了个喵咪呀」vs「喵了个咪 · 四猫出击」）、AppID 复用、主体/类目/适龄/变现/备案/隐私策略。
- 提审所需的游戏内标题、健康游戏忠告/适龄提示与备案首图：独立启动页与官方 8+ 图标已实装（2026-12-16）；**8+ 弹窗说明正文仍未获平台/用户核准（`approved:false`），发布前必须替换**；备案首图另取干净构建。详见 `docs/ui/launch-board.md`、`docs/wechat/release-runbook.md`。
- 正式提审时建议将「自由试玩/招式预览/慢放/连播」文案与入口按 `docs/wechat/debug-features-release-plan.md` 产品化，保留开发能力，不删功能。
- 真机若出现上传/渲染瓶颈：优先 30fps 限帧 + 1.5x/1x 分辨率档 + 预渲染光晕/减少 shadowBlur；不要回退到未经验证的原生重写。
