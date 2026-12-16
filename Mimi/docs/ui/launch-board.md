# 独立启动页「奶油棋盘」实现说明

2026-12-16 ｜ 本地实现与验证，未上传 / 未提审 / 未发布 / 未推送。

设计定稿与验收参考：[启动页交接](launch-board-handoff.md) · [常态定稿](../../preview/launch-board-approved/reference/Board-Launch.png) · [按下态](../../preview/launch-board-approved/reference/Board-Pressed.png) · [A 专包](../../preview/launch-board-approved/)。
实际运行截图与设计并排：[证据目录](../wechat/evidence/launch-board-2026-12-16/README.md)。

## 交付路径

| 内容 | 路径 |
| --- | --- |
| 原生 Prefab（21 节点 / 39 组件） | [assets/art/launch/LaunchView.prefab](../../assets/art/launch/LaunchView.prefab) |
| 7 张运行时分层图 + meta | [assets/art/launch/](../../assets/art/launch/) |
| 正式源图、来源与 CADPA 留档 | [docs/ui/launch-board/source/](launch-board/source/README.md) |
| 布局 / 文案 / 状态机 / 原生组件 | [LaunchLayout.ts](../../assets/scripts/LaunchLayout.ts) · [LaunchCopy.ts](../../assets/scripts/LaunchCopy.ts) · [LaunchUI.ts](../../assets/scripts/LaunchUI.ts) · [LaunchView.ts](../../assets/scripts/LaunchView.ts) |
| 页面流程接入 | [App.ts](../../assets/scripts/App.ts) · [Game.ts](../../assets/scripts/Game.ts) · [FourPaws.ts](../../assets/scripts/FourPaws.ts) · [browser.ts](../../tools/browser.ts) |
| 素材与 Prefab 生成工具 | [launch-ui-art.cjs](../../tools/launch-ui-art.cjs) · [launch-ui-prefab.cjs](../../tools/launch-ui-prefab.cjs) · 各自 manifest |
| 构建后处理 / 审计 / 预览 | [optimize-art.cjs](../../tools/optimize-art.cjs) · [build-wechat.cjs](../../tools/build-wechat.cjs) · [preview.cjs](../../tools/preview.cjs) · [wechat-build.cjs](../../tests/wechat-build.cjs) |
| 自动化与证据 | [tests/launch.cjs](../../tests/launch.cjs) · [tests/layout.cjs](../../tests/layout.cjs) · [tests/host.cjs](../../tests/host.cjs) · [tools/wechat-test.cjs](../../tools/wechat-test.cjs)（`tests/launch.cjs --shots` 生成并排图） |

## 页面流程

- 仅主线启用：浏览器 `mainline`（`#studio` 普通入口）与 Cocos/微信 `FourPaws`。`archive`、`wave`、`level`、`ClearFeedback` 等开发/归档入口保持原首屏与原流程。
- 冷启动资源就绪后首张可交互画面是启动页；加载期间只显示既有“猫咪准备中”进度，不闪小院/战斗。`Game` 在启动页期间延迟初始化（`defer`），`Session.init()` 不会提前设置 `play/rush` 或重置关卡；`App` 另有音频门闩，启动页上的 `scene/mix/cue` 全部丢弃。
- 点「开始游戏」只调用 `enterHomeFromLaunch()`：进入 `home`、`audio.scene('home')` 一次、不播 `close`、不调用 `startRun/init/resetProgress`。小院「出发」仍沿用原进度进入战斗。
- 启动页同一次运行只展示一次；`showHome`、`startRun`、`init`、`resetProgress`、调试 `debug.start/preview/setActive` 与键盘/命令桥在 `launch` 期间被拒绝或忽略（`resetProgress` 不写存档）。暂停/结算回院、下一关、切后台恢复、重排尺寸均回到 `home`，不会回 `launch`。
- 启动期 `inspect()`/`uiState()` 返回启动页快照；进入 `home` 后、战斗初始化前，`uiState()` 返回小院安全字段（`mode/home/homeLayout/launch/launchLayout` 等），`inspect()` 另返回 `sound/levelProgress`，均不会为诊断提前初始化战斗。
- 切后台/失焦/取消：取消当前按压与弹窗按钮按压；弹窗保持打开；恢复后继续启动页。resize/onShow 重新计算布局与命中，取消按压但保留弹窗。
- 进 `home` 后 320ms 输入保护窗（`LAUNCH_HOME_GUARD_MS`）同时覆盖 Canvas `press/clickAt` 与原生 `action/homeAction`，避免重叠的第二次点击落到小院「出发」；稳定后正常操作。
- 更新确认：`canPromptUpdate()` 在启动页返回 `false`，`home` 页补调 `maybePromptUpdate()`，不会在启动页弹更新框，也不会丢失待更新状态。

## 手势与 8+ 弹窗

- 木牌：按下切 `launch_button_down`；移出热区恢复常态；只有同一主指在可见木牌热区（基准 x 76–314 / y 578–657）内抬起才进入 `home`。多指/重复按下被忽略；`TOUCH_CANCEL`/`pointercancel`/切后台复原。空白、标题、四猫、金鱼无动作。
- 8+：官方原图独立 Sprite，不随 `q` 缩小；短边始终 ≥ 屏幕短边的 10%（390 宽下 46.67 ≥ 39）。点击打开置顶弹窗，打开后输入由弹窗独占：关闭钮或遮罩空白关闭，面板内点击不关闭、不启动；可反复开关；关闭后回启动页，不触发开始。原生与 Canvas 共用同一状态机与几何。
- 弹窗正文来自 `LaunchCopy.ts` 的 `rating.body`；`approved: false` 明确标记**说明文案尚未核准**。当前正文只写轻度休闲消除、适合 8 周岁及以上、合理安排时间/保护视力/家长指导，不写通过状态、时长、付费、联网/社交等未确认能力。发布前需按公众平台最终 8+ 说明核对替换；`tests/launch.cjs` 在静态检查中固定 `approved=false` 与 `reviewNote`，避免误当正式文案。

## 布局与坐标

- 设计基准 390×844，左上原点；背景独立按 cover 铺满物理屏（含刘海/胶囊/手势区）。前景除 8+ 外水平居中，按交接公式：
  `H = screenHeight / u`（`u` 为每逻辑单位像素，按安全宽 `390` 求）、`t = H - 844`、`q = min(1, (H-225)/619)`、`catsY = 276 + t*(t<0?0.34:0.46)`、`title = [82 - min(t,0)*0.02, 376q]`、`fish = [catsY+15q, 80q]`、`button = [543+t*0.755, 310q]`、`advice = [H-91, 344]`、`rating = [12,54,140/3,60]`。
- 9:16–9:21 之外加入短宽屏兜底：按宽求出的 `H < 693` 时改用 `h/693` 作为 `u` 并将 stage 居中（如 768×1024：`u≈1.478, H=693`），主视觉沿用 693 参考比例，避免标题/四猫/金鱼/木牌互叠；320×568 也走该分支。
- 安全区/胶囊：标题顶以胶囊底+4 与安全顶夹紧；8+ 下移避开安全顶/刘海（与胶囊水平冲突时再让位）；忠告最后一行正常情况下距屏底约 42 逻辑像素，遇更高手势区整体上移；按钮/忠告/8+ 始终在屏内。
- 触摸：浏览器把 pointer 坐标映射到 520×1024 层，Cocos 把物理像素映射到同一 520×1024 层；`launchPoint()` 统一转到启动页设计坐标，绘制/命中/诊断共用 `launchLayout()`。`launchHit(g, x, y, modalOpen)` 必须带弹窗状态：弹窗关闭时只判木牌/8+，打开时才判关闭钮/面板/遮罩；关闭钮展开热区在基准下会覆盖木牌中心，不能无条件先判。
- 原生父层仍为 520×1024；`LaunchView.place()` 按 `x0/y0/u` 放置根节点并更新各节点尺寸/位置，`Backdrop` 单独 cover 到 view 边缘；父层映射沿用 `HomeLayout`/`MapleHomeView` 的约定。
- Creator 导入/构建可能把 `LaunchView.prefab`/`.meta` 重写为当前编辑器格式（例如 meta `ver` 升级、缩进与 fileId 变化），节点、组件与 UUID 不变；生成器 `--check` 以规范化输出为准，若被编辑器重写后需要可重跑 `node tools/launch-ui-prefab.cjs` 恢复（先确认没有手工改动会被覆盖）。

## 素材与字体

- 运行时只用 7 张分层图：`launch_board / launch_title / launch_four_cats / launch_gold / launch_button / launch_button_down / launch_cadpa8`；不使用 `advice.png`（原生 Label）、`wood*`（另一套按钮方案）、整屏参考图、来源 JPG、备用方案。`assets/art/launch/` 只有 7 张运行时 PNG + meta + `LaunchView.prefab(.meta)`。
- 非 CADPA 6 图用 pngquant 2.17.0 压成 8-bit 调色板并保留原尺寸/透明边（board/title/gold/buttons q80–98，four-cats q65–90；Pillow 仅回退），7 图合计 926,153 B。构建后 `optimize-art.cjs` 按 manifest UUID 回写 `subpackages/art/native` 并核对尺寸/哈希，防止 Cocos 重编码膨胀。
- CADPA 8+：原始 91×117 文件，**不重绘、不调色、不有损压缩**；运行时、构建产物与源文件 SHA-256 均为 `9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631`。来源与取景框 (129,2233,91,117) 记录在 `docs/ui/launch-board/source/README.md`；官方图解 JPG 只留档不进包。
- 字体：`MimiRoundedSubset`（MaoKen TangYuan 子集）扩至 **461/461 字、129,852 B**，`output_uncovered=0`；新增忠告、8+ 弹窗与待核说明用字。使用 fontTools 4.67.0 重建，`assets-wechat/fonts/` 与 `assets/art/maple/fonts/` 同字节；原生 TTF UUID `fcec3719-1ac1-435a-8b00-aff51561b3cb` 保留。忠告标题 12 #70432B、正文 10.8 #6A422C，三行可见中心基准 763/781/797；弹窗标题 24、正文 14/行高 27、关闭钮 18。
- 字体不覆盖 Prefab 文本的自动扫描风险：`LaunchCopy.ts` 是唯一文案源，生成器从它构建 Prefab，测试同时核对 Prefab `_string`、字体 UUID 与字体子集覆盖。

## 验证

- 浏览器：`npm test`、`npm run test:levels`、`node tests/launch.cjs`、`node tests/layout.cjs`；`npm run test:archive`（不涉及 archive 路径）。
- 启动页专项：`npm run test:launch`（`npm run preview` + `node tests/launch.cjs --shots`）会生成 `preview/launch/` 的 7 屏型画面与设计并排图；静态检查可单独跑 `node tests/launch.cjs --static`。
- 微信：`npm run build:wechat`、`npm run test:build`、`npm run art:verify`、`npm run test:wechat`（模拟器；真机未验证）。
- 本次截图、并排对比、包体变化、模拟器结果与未解决项见 [证据 README](../wechat/evidence/launch-board-2026-12-16/README.md) 与 [施工计划](../plans/active/2026-12-16-launch-board.md)。

## 已知限制 / 发布前待核

- 真机触控、字体基线、音频初响、安全区与性能未验证；证据只到浏览器与微信开发者工具模拟器。
- 8+ 弹窗完整说明正文尚未获平台/用户核准，`approved: false`；发布前必须替换并复核。遮罩点击关闭与关闭钮为本实现选择，若最终合规要求仅关闭钮或跳转官方说明，需按配置调整。
- 启动页 HTML 样件的忠告与原生/Canvas 文字渲染存在抗锯齿与约 1–3px 的墨迹差异；几何与字号按交接数值，真机若需微调只在 `LaunchCopy`/view 偏移层处理，不改布局基准。
