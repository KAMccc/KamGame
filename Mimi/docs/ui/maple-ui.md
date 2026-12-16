# 枫林小径首页与二十关主线原生 UI

2026-12-16 ｜ 本地实现，尚未上传/提审/推送。

本文件记录[实装交接](maple-cocos-handoff.md)的落地结构、素材与验证入口。设计定稿仍是
[首页 C](../../preview/gui-art/C.png) 与 [第五轮目标/火力条](../../preview/maple-fire/index.html)；
实际运行截图与对照见[模拟器证据](../wechat/evidence/maple-ui-2026-12-16/README.md)。

## 交付路径

| 内容 | 路径 |
| --- | --- |
| 首页 Prefab（1.0 清理后 105 节点） | [assets/art/maple/HomeView.prefab](../../assets/art/maple/HomeView.prefab) |
| 战斗 HUD Prefab（136 节点） | [assets/art/maple/BattleHUD.prefab](../../assets/art/maple/BattleHUD.prefab) |
| 首页/战斗组件 | [MapleHomeView.ts](../../assets/scripts/MapleHomeView.ts) · [MapleBattleHUD.ts](../../assets/scripts/MapleBattleHUD.ts) |
| 共享页面与状态模型 | [MapleLayout.ts](../../assets/scripts/MapleLayout.ts) · [MapleUI.ts](../../assets/scripts/MapleUI.ts) · [LevelHints.ts](../../assets/scripts/LevelHints.ts) |
| 浏览器 Canvas 兼容 UI | [Home.ts](../../assets/scripts/Home.ts) · [MapleCanvasHud.ts](../../assets/scripts/MapleCanvasHud.ts) · [Game.ts](../../assets/scripts/Game.ts) |
| 可编辑静态布局来源 | [tools/maple-ui-prefab.cjs](../../tools/maple-ui-prefab.cjs)（节点名、坐标、锚点、按钮命中） |
| 烘焙素材与清单 | [tools/maple-ui-art.cjs](../../tools/maple-ui-art.cjs) · [tools/maple-ui-art.manifest.json](../../tools/maple-ui-art.manifest.json) · [assets/art/maple/](../../assets/art/maple/) |
| 静态回归 | [tests/maple.cjs](../../tests/maple.cjs) |

`FourPaws.ts` 在 art 分包加载完成后实例化两个 Prefab，挂在 `FourPaws` 节点下；`HomeView` 与
`BattleHUD` 互斥显示。首页模式下 Canvas 全屏 Sprite 关闭，战斗/暂停/胜负/选关仍由同一图层绘制，
因此原有棋盘、角色、技能和结算没有被重写。

## 节点与交互

- **HomeView（1.0 清理后）**：`Backdrop`（背景出血，运行时按安全区扩大）、`Decor`、`Cats`（奶牛猫/布偶猫）、
  `Bubble`、`PlayButton`（木路牌、第 N 关、出发）、`Nav`（仅居中的关卡入口 `NavMap`）、`TopBar`（仅设置按钮）、
  `Selector`（20 格关卡面板与返回）、`Toast`。1.0 不再实例化体力/猫爪币/水晶鱼、礼盒、猫咪、衣橱、商店的
  占位节点；对应素材仍保留在 art 分包供 1.1 接入真实系统。所有可点击节点是 `cc.Button`，`MapleHomeView`
  只绑定真实入口（设置、开始、两只展示猫、关卡、选关关闭/遮罩），音频解锁在组件回调中执行，避免最小化时
  首次触摸未解锁音频。
- **BattleHUD**：`TopBar`（暂停/静音/第 N 关/步数吊牌）、`BoxesGroup`、`IceGroup`、`FishGroup`、
  `DamageGroup`（条底、填充、火尾、爪印、怪物、文字、可选鱼加成）、`GoalHit`（点击看提示）、`ToolBar`
  （四个道具与余量）、`Templates`（换帧模板）和 `ToastRoot`。所有显示都镜像 `Session` 的已结算状态。
- **10+ 全屏终极（k=4）**：`state.attack?.k === 4` 时 `Game.uiState().ultimate` 为真，
  `mapleBattleHudVisible` 让原生 `BattleHUD` 整体隐藏，Canvas 路径同步跳过 HUD 绘制并屏蔽顶部/目标/道具
  命中；攻击结束、暂停、胜负等按原规则恢复。四猫 k=4 的实际战斗截图见
  [ultimate-hud-2026-12-16](../wechat/evidence/ultimate-hud-2026-12-16/README.md)。
- 首页与战斗的命中区域均在 Prefab 的 `UITransform` 上；`Button` 文字、图标、选中发光等视觉节点放在
  同一个按钮下。**命中按钮节点不要使用 alpha=0 的 Sprite**：Cocos 3.8.8 会把父 Sprite 的 alpha 传给
  子渲染节点，曾导致图标/文字不可见。命中按钮可以只有 `UITransform + Button`（见生成脚本的 `hitFill`）。
- 通过节点名更新状态，不按帧创建节点：箱子/冰/芽/花共用 18 个槽位；溪流鱼与加成鱼共用 4 个槽位；
  火力填充使用 FILLED Sprite；四道具用模板 Sprite 切换启用/耗尽帧。

## 数据与坐标

- 页面为 390×844（原点左上）。首页与战斗由 `fitDesignPage` 在安全区内等比适配，顶部可交互区域从 y=56
  起避让微信胶囊；背景画到整屏。目标区 y=249、高 75；棋盘从 (10, 329) 起边长 370；道具中心 y=771.5，
  x 依次为 54.3 / 148.1 / 241.9 / 335.7；目标区上的箱子/冰/鱼槽位由 `MapleUI` 计算。
  首页清理后底栏只保留 `NavMap`，按钮中心移到 x=195（设计坐标）；Canvas 的 `MAPLE_HOME_HITS.nav` 同步为
  `[153.5, 709, 83, 90]`，与 Prefab 的 `83×90 @ (195, 754)` 命中一致。顶端只保留 `SettingsButton`，不添加
  额外底板或空槽。
- `mapleGoalStatus` 根据 `Level.goal`、`LevelRun.fishCount`、`run.bonus` 与 `s.hp/max` 生成显示模型；
  `mapleGardenGeometry`、`mapleFishGeometry`、`mapleDamageGeometry` 负责 18 个目标的两行分配、鱼的
  青/金状态、火力条与 `已加/集齐` 的切换。第五关正常路径与 `l5NoFish` 路径分别由
  `tests/maple.cjs`、浏览器路线和模拟器证据覆盖。
- 第五关收鱼加成只在 `run.fishCount === level.fish.length` 后显示 `已加 N`；直接打满时 `direct=true`，
  可选加成组隐藏，伤害文字居中。UI 不再计算伤害，`Session / LevelRun` 是唯一结算来源。

## 素材、字体与构建

- 60 张 UI 图烘焙在 `assets/art/maple/`，全部作为 art 分包内 Sprite 资源被 Prefab 直接引用；`home_bg`、
  目标枝/溪流、鱼、工具、怪物等均为独立透明 PNG。原 27 张 gameplay 图不改。清单与 PNG 可由
  `node tools/maple-ui-art.cjs` 重新生成；重新生成会覆盖压缩后的 PNG，之后按工程流程重新压缩。
- Prefab 可通过 `node tools/maple-ui-prefab.cjs` 重建，节点 UUID/脚本 UUID 保持稳定，因此 Creator 中
  手工调整后应谨慎重跑生成器（会覆盖手工改动）。美术/布局稳定后，可直接在 Creator 打开并逐层编辑。
- 原生 `Label` 绑定 `assets/art/maple/fonts/mimi-rounded-subset.ttf`（409/409 字，113,148 B），
  与 `assets-wechat/fonts/mimi-rounded-subset.ttf` 为同一子集；微信构建时 `fonts/mimi.ttf` 也使用同一
  文件。新文案必须更新字体子集并运行 `node tools/font-coverage.cjs`。
- 浏览器离线预览不实例化 Prefab：`tools/browser.ts` + `Home.ts` + `MapleCanvasHud.ts` 继续走 Canvas
  兼容绘制，共享同一 `Session`、`Levels` 与 `MapleUI` 模型，因此 `#studio-archive` 29 帧归档不改。
  1.0 首页的两套路径都移除了占位资源/礼盒/底栏入口的绘制与点击；`Home.ts` 只保留设置、双猫、主按钮、
  居中的关卡入口和选关面板。

## 验证入口

- `npm test`（含 `tests/maple.cjs` 的模型/Prefab 检查与 1.0 占位清理静态回归）与 `npm run test:levels`。
- 10+ 终极 HUD 层级回归：`tests/maple-ultimate.cjs`（浏览器真实 k=4、HUD 命中屏蔽与恢复）、
  `tests/host.cjs`（原生 HUD 显隐）与 `tests/maple.cjs`（`mapleBattleHudVisible`）；
  仅开发诊断命令 `forceUltimate` 用于在模拟器稳定触发四猫 k=4 验证。
- 1.0 首页清理的浏览器/模拟器截图和验证记录见[首页清理证据](../wechat/evidence/home-cleanup-2026-12-16/README.md)；
  2026-12-16 启动页接入后的冷启动流程由启动页计划单独记录。
- `npm run test:archive`、`npm run test:build`、`npm run art:verify`、`npm run test:wechat`。
- 2026-12-16 本地验证使用 Cocos 3.8.8 web-mobile 调试构建检查了 Prefab 运行时节点（40 项：首页/选关/
  五类目标/四道具/暂停/胜负、两行 18 目标、混合关两条路线），并用微信开发者工具模拟器实际触摸/命令
  采集了 18 张运行截图与状态 JSON；详见[证据目录](../wechat/evidence/maple-ui-2026-12-16/README.md)。
- 真机尚未验证；模拟器与桌面数据不替代真机性能/音频结果。
