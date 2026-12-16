# 小院首页 · 1.0 清理与兼容路径（D/E 历史）

2026-12-15 本地实装 D/E 小院首页，0.5.0 起作为 20 关主线首页；设计选稿来自 [home-garden](../home-garden/README.md)，保留 [D 猫爪小院](../home-garden/home-d.png) 的奶油高光、焦糖描边和按钮厚度，以及 [E 枫糖手账](../home-garden/home-e.png) 的手绘图标。2026-12-16 起 Cocos/微信的正式首页改为[枫林小径 UI](../maple-ui.md) 的 `HomeView.prefab`；本页的 `Home.ts` / `HomeLayout.ts` 仍服务浏览器 Canvas 兼容路径，并继续提供两端共用的首页尺寸/触摸依据。

> **1.0 清理（2026-12-16）**：首版为纯单机、20 关主线，无登录/排行/广告/内购/体力/衣橱。首页已隐藏并移除体力、猫爪币、水晶鱼、礼盒、猫咪、衣橱、商店占位入口、样例数值和对应提示/点击；顶端只保留设置，底栏只保留居中的「关卡」。素材文件保留供 1.1 接入真实系统；1.1 完成后另做真实入口，不使用运行时远程开关。

![1.0 首页（浏览器 Canvas，390×844）](start.png)

| 1.0 首页开局 | 设置音效提示（1.0 唯一保留的 toast） |
| --- | --- |
| ![首页开局](start.png) | ![设置音效提示](toast.png) |

## 已接入

- 浏览器预览和微信小游戏进入小院后，主按钮动态显示当前存档关号，点按从该关开始 20 关主线；底栏居中的「关卡」打开 20 关选择，仅已解锁关卡可进。`mimi.levels` 保存解锁、当前关和通关状态，通关解锁下一关，结算「下一关」或 4 秒后进入下一关。
- **1.0 首页清理**：顶端不再显示体力、猫爪币、水晶鱼（原 18/30、2,680、120 样例值）、礼盒，底栏不再显示猫咪、衣橱、商店；对应节点、绘制、命中、点击动作和提示文案均从原生 Prefab 与 Canvas 路径移除，原占位位置点击无任何响应。顶端只保留设置齿轮，底栏只保留居中的关卡入口。没有新增经济或体力存档，关卡进度仍是唯一的本地进度存档。
- 设置齿轮调用真实音效状态，开关经宿主沿用原有 `mimi.sound` 存储；浏览器和微信共用同一音效状态。
- 奶牛猫与布偶猫使用现有运行素材；待机轻微呼吸，点按换一次蹦跳 / 奔跑姿势后回到待机，点按期间连点不叠加。选稿里的暹罗做纸鱼动作、猫咪换组和场景点灯特效未带入本轮首页。
- 战斗暂停卡保留「暂停休息 / 轻点继续」，在卡片下部增加一枚最小的「回小院」按钮；点击其他位置仍按原规则继续。回院后重新开始会从已保存的当前关进入，不保留中途棋盘。
- 战败 / 胜利结算使用 [胜利结算弹窗](../victory.md)。主线结算的「返回」经 App 回到小院；该弹窗同时用于波次预览与二十关浏览器验证页。原右侧胜利牌与旧二十关胜利卡不再恢复。
- 小院首屏、战斗和返回均由 [App.ts](../../../assets/scripts/App.ts) 协调；首页期间隐藏 Cocos 原生棋盘与面板，回战斗时重新显示。`Game.ts` / `Session.ts` 的对局规则、攻击节奏和数值未被本页改动。

## 实现与资源

- [Home.ts](../../../assets/scripts/Home.ts)：浏览器 Canvas 首页绘制、双猫动画、按钮命中、音效开关和设置提示条；1.0 只绘制枫林背景、双猫、木路牌、设置齿轮、居中的关卡入口与选关面板。[HomeLayout.ts](../../../assets/scripts/HomeLayout.ts)：390×844 页面在安全区内等比居中并避开微信胶囊；背景铺满整屏。
- [App.ts](../../../assets/scripts/App.ts)：首页/战斗场景切换，`startRun()`、`showHome()`、开发者 `inspect()` 中的 `mode/home/homeLayout`、暂停退出按钮以及胜利回调接线。宿主仍需优先用真实触摸进出；`init()`/`startRun()` 的自动回到战斗只服务调试与回归。
- 原生首页由 [MapleHomeView.ts](../../../assets/scripts/MapleHomeView.ts) 驱动 `assets/art/maple/HomeView.prefab`，节点/命中由 [maple-ui-prefab.cjs](../../../tools/maple-ui-prefab.cjs) 生成；[MapleUI.ts](../../../assets/scripts/MapleUI.ts) 的 `MAPLE_HOME_HITS` 和 `HOME_TEXT` 供 Canvas 路径共用。1.0 生成器不再创建资源栏、礼盒、猫咪、衣橱、商店节点；`NavMap` 居中在 x=195，命中矩形与 Canvas 对齐。
- 素材保留：枫林 UI 的 `energy / coin / crystal / gift / book / cape / shop` 图与 0.5.0 的 `homebg / homehud / homeplay / homenav` 图集仍在 `assets/art/`，本次不删除、不改图；当前 1.0 首页不显示它们。1.1 重做真实体力/衣橱等入口时再按真实数据接入，不复用这些占位节点或样例值。
- 字体：本次只删除占位文案，没有新增首页字符；字体子集与覆盖检查沿用项目流程，启动页新增文案由启动页任务统一扩字。首页动态文字使用项目 TangYuan 子集。
- 微信 `art` 分包与原始 `assets/art` 的既有 27 张 + 枫林 60 张保留；新增启动页素材及最终图片计数由启动页/构建任务记录，本任务不改素材与构建配置。

## 入口与验证

### 1.0 首页清理验证（2026-12-16，本地）

- 浏览器：`npm test` 通过（44 项 Node 用例 + 全部浏览器回归，含首页、主线进度、20 招预览、道具、待机、场景、8 种屏型和启动页/冷启动流程）；`npm run test:archive` 29/29 通过。相关测试见 [home.cjs](../../../tests/home.cjs)、[progression.cjs](../../../tests/progression.cjs)、[maple.cjs](../../../tests/maple.cjs) 与 [audio-browser.cjs](../../../tests/audio-browser.cjs)。
- 浏览器首页为真实预览 `preview/FourPaws.html`：从并行启动页真实触控「开始游戏」进入小院后，14 项检查全部通过（无占位文案/样例值、原占位位置无响应、设置开关与提示、双猫点击、居中的关卡入口与选关、主按钮进入第 4 关）；390×844 截图与 `browser-check.json` 见[首页清理证据](../../wechat/evidence/home-cleanup-2026-12-16/README.md)。
- 原生构建：本任务 18:43 运行 `npm run build:wechat` 最终重建（含本次 `HomeView.prefab` 与启动页改动；运行时源码/Prefab 与模拟器所用 18:24 构建相同），主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB；`npm run test:build` 通过（含“构建产物无首页占位节点/样例字符串”检查）；`npm run art:verify` status OK。日志见 `outputs/Mimi/logs/`。
- `npm run test:levels` 通过（48 项规则/进度/UI 模型 + 20 条真实触摸路线）。`npm run test:wechat -- --garden-only` 通过 51/51、0 失败（3 个 DevTools 截图缓存警告）；同一源码/Prefab 的 18:24 共享构建上完整 `npm run test:wechat` 162/162、0 失败（启动页任务执行）。详见[首页清理证据](../../wechat/evidence/home-cleanup-2026-12-16/README.md)与[微信测试报告](../../wechat/wechat-test-report.md)。真机未验证。

### 0.5.0 历史验证（清理前）

- 浏览器：`npm run preview` → `preview/FourPaws.html`（`#studio`）。`npm test` 全过（含首页、主线进度、20 招预览、道具、待机、场景与 8 屏布局）；`npm run test:levels`（40 项规则/进度用例 + 20 条真实触摸路线）与 `npm run test:archive`（29/29）全过。相关测试见 [home.cjs](../../../tests/home.cjs)、[progression.cjs](../../../tests/progression.cjs) 和 [progress.cjs](../../../tests/progress.cjs)。
- 发布时按“速度优先”只做了类型检查、主线冒烟与构建审计；发布后补测已完成，报告见 [微信测试报告](../../wechat/wechat-test-report.md) 与[主线模拟器证据](../../wechat/evidence/mainline-sim-2026-12-15/README.md)。
- 微信本地构建与审计：0.5.0 `npm run release:wechat` 通过（27 张图、主包 1.89 MiB / art 9.26 MiB / 总包 11.15 MiB）；字体 404/404、111,840 B。
- 微信模拟器：主线专项 `npm run test:wechat -- --garden-only` **30 项 0 失败**（2 条截图缓存警告）；完整 `npm run test:wechat` **121 项 0 失败**（3 条截图缓存警告，四猫×20 招 51–56 FPS）。证据见 [主线模拟器证据](../../wechat/evidence/mainline-sim-2026-12-15/README.md)。0.5.0 已上传微信开发版（管理员确认，`execution_success`，回执 `outputs/Mimi/upload/upload-0.5.0.json`）。
- 真机未验收；未设置体验版、未提审、未公开发布。

## 仍未接入

- 「全部通关」独立标题/结束页；体力 / 货币 / 猫爪币 / 水晶鱼经济、衣橱、商店、礼盒、猫咪养成（**1.0 隐藏入口和样例值，1.1 再做真实系统与存档**）；云存档与账号同步。
- 首页的猫咪组合切换、暹罗纸鱼互动、枫叶 / 场景点灯特效。
- 首局体力扣减、战斗中途回院是否保留进度、地图/难度与步数再平衡仍待确认；当前中途回院不保留棋盘，重开从已保存的当前关开始。
