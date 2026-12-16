# 1.0 首页占位入口清理 · 证据

2026-12-16 ｜ 本地实现与验证，未上传、未提审、未推送。

实现范围、设计决策和交接见 [1.0 首页占位入口清理计划](../../../plans/active/2026-12-16-home-placeholder-cleanup.md)；首页结构见
[小院首页](../../../ui/home/README.md) 与 [枫林小径 UI](../../../ui/maple-ui.md)。

## 清理内容与边界

- 原生 `HomeView.prefab` 与浏览器 `Home.ts` 同步移除顶端体力/猫爪币/水晶鱼/礼盒、底栏猫咪/衣橱/商店；
  样例值 `18/30`、`2,680`、`120` 及“样例/暂未开放”提示和点击动作全部消失。顶端只保留设置齿轮，
  底栏只保留居中的「关卡」。
- 保留：主按钮（从当前存档关进入）、居中的关卡入口与 `Selector` 选关面板、设置音效开关、
  奶牛猫/布偶猫点按反馈、关卡进度/存档、暂停回院与胜利返回。
- 素材保留：枫林 `energy/coin/crystal/gift/book/cape/shop` 与 0.5.0 首页图集未删除、未改图；
  1.0 首页不实例化/不绘制它们。1.1 接入真实体力/衣橱等系统时应使用真实数据与节点，
  不复用占位节点，也不设运行时远程开关。
- 并行任务关系：浏览器主线冷启动现先进入[启动页](../../../ui/launch-board-handoff.md)（由启动页任务实现）；
  本证据的首页截图是真实点击启动页「开始游戏」进入小院后采集。启动页、图标、发布开关与
  `__MIMI__` 诊断隔离不属于本任务。

## 浏览器 390×844（Canvas 兼容路径）

真实浏览器预览 `preview/FourPaws.html`，iPhone 12/13 390×844 视口，Chromium headless，
`deviceScaleFactor=1`；从启动页真实触控进入首页后截图，并对保留/移除入口执行真实触控检查。

| 首页（1.0） | 关卡选择 | 设置音效提示 |
| --- | --- | --- |
| ![浏览器首页](browser-home-390x844.png) | ![浏览器关卡选择](browser-selector-390x844.png) | ![浏览器设置音效提示](browser-settings-toast-390x844.png) |

- 检查结果：[browser-check.json](browser-check.json)，14 项全部通过（启动页进首页、无占位文案/样例值、
  原占位位置无响应、设置开/关与 toast、双猫点击与回落、关卡入口打开选关、关闭选关、主按钮进入第 4 关）；
  页面无 `pageerror`。
- 截图均为直接从浏览器画布采集的 390×844 PNG，未改图；采集脚本保存在本地
  `outputs/Mimi/home-cleanup-harness/official-browser-check.cjs`（不提交 Git）。

## 微信开发者工具模拟器（Cocos 原生 HomeView.prefab）

iPhone 12/13 390×844 模拟器，Cocos 构建 `build/wechatgame`（共享构建，包含本次 `HomeView.prefab`）：

| 原生首页（进入小院后） | 原生选关面板 |
| --- | --- |
| ![微信原生首页](wechat-home-after-launch.jpg) | ![微信原生选关](wechat-home-level-map.jpg) |

- `npm run test:wechat -- --garden-only`（本次执行）：**51 项检查、0 失败**，3 个 DevTools 截图缓存警告、9 张截图；
  日志 `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`，报告副本 [wechat-report-garden-only.json](wechat-report-garden-only.json)。
  首页相关通过项：启动页→首页、首页无占位诊断、原占位位置无响应（无 toast/选关/猫动作/模式变化）、
  设置开关与“音效已关闭/开启”反馈并恢复、奶牛猫点击 cue、居中关卡入口打开选关、锁关不可进、
  Play 进入第 1 关、访问后暂停回院并重进第 2 关、无运行时错误/console error。
- 同构建上的完整 `npm run test:wechat`（并行启动页任务执行，报告副本 [wechat-report-full.json](wechat-report-full.json)）：
  **162 项检查、0 失败**，5 个 DevTools 截图缓存警告、13 张截图；首页清理、主线、20 招、暂停/静音等全部通过。
  其中首页截图 [wechat-home-after-launch.jpg](wechat-home-after-launch.jpg) 为该项目中未被标记为重复的当次新帧；
  选关截图取自本次 `--garden-only` 运行的新帧（该运行的首页截图受 DevTools 旧帧缓存影响，未采用）。
- 说明：DevTools 截图桥会把上一帧当成本帧返回（两份报告的 warnings 已如实记录）；功能判断读取实时诊断与真实触摸，
  未用重复帧冒充独立画面。截图为 324×701 的模拟器窗口画面（390×844 机型，liteMode 窗口比例），未改图。
  首页截图采集于进入小院后、`resetProgress` 之前，因此主按钮显示的是此前存档的「第 5 关」；
  `resetProgress` 后本次运行已验证主按钮会进入第 1 关，选关面板显示 1/20。首页清理与标题关号无关，
  未把该截图当作重置后状态证明。

## 原生 Prefab 静态证据

- [home-view-hierarchy.txt](home-view-hierarchy.txt)：清理后 `HomeView.prefab` 共 105 个节点；
  无 `EnergyHit/EnergyIcon/EnergyText`、`CoinHit/CoinIcon/CoinText`、`CrystalHit/CrystalIcon/CrystalText`、
  `GiftButton/Gift`、`NavCats/NavWardrobe/NavShop` 及其图标/文字子节点；`NavMap` 位于
  `(195, -754)`、尺寸 `83×90`，是唯一底栏入口；`SettingsButton` 是顶端唯一按钮。
- `tools/maple-ui-prefab.cjs` 同步移除节点并将 `NavMap` 居中，`HomeView.prefab` 由脚本重新生成；
  `tests/maple.cjs` 的静态检查覆盖节点/文案/坐标/绑定/命中。

## 验证结果

| 门禁 | 本次结果 | 日志 / 产物 |
| --- | --- | --- |
| `npm test` | 通过（44 项 Node 用例 + 全部浏览器/启动页回归，含首页清理、选关、进度、20 招、归档前预览等） | `outputs/Mimi/logs/home-cleanup-test.log` |
| `npm run test:levels` | 通过（48 项规则/进度/UI 模型 + 20 条真实触摸路线） | `outputs/Mimi/logs/home-cleanup-levels.log` |
| `npm run test:archive` | 通过 29/29 命中 | `outputs/Mimi/logs/home-cleanup-archive.log` |
| `npm run build:wechat` | 通过（本任务最终重建 18:43；主包 1.97 MiB / art 11.44 MiB / 94 图 / 总包 20.54 MiB） | `outputs/Mimi/logs/home-cleanup-build.log`、`wechat-build-2026-12-16T10-43-48-405Z.log`、`outputs/Mimi/reports/build-latest.json` |
| `npm run test:build` | 通过（含“构建产物无首页占位节点/样例字符串”检查） | `outputs/Mimi/logs/home-cleanup-build-audit.log` |
| `npm run art:verify` | status OK（27 原图压缩校验通过，仅有既有 alpha 量化警告） | `outputs/Mimi/logs/home-cleanup-art-verify.log` |
| `npm run test:wechat -- --garden-only` | 通过 51/51、0 失败、3 个截图缓存警告 | `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`、[wechat-report-garden-only.json](wechat-report-garden-only.json) |
| 完整 `npm run test:wechat`（并行启动页任务） | 通过 162/162、0 失败、5 个截图缓存警告 | `outputs/Mimi/logs/launch-wechat-full.log`、[wechat-report-full.json](wechat-report-full.json) |
| 浏览器官方预览检查 | 通过 14/14，无 pageerror | [browser-check.json](browser-check.json)、`outputs/Mimi/logs/home-cleanup-test.log` |

备注：微信模拟器回归（51/51 与完整 162/162）在 18:24 共享构建上执行，该构建已包含本次 `HomeView.prefab`
（`HomeView.prefab` 与运行时脚本此后未再变化，包体指标与最终 18:43 重建一致）；本任务在最终重建上复跑了
`npm run test:build` 与 `npm run art:verify`，并复跑了 `npm test`、`test:levels`、`test:archive`；未在 18:43 重建后重复运行模拟器。
完整模拟器回归另由并行启动页任务在同一 18:24 构建上执行。`tests/levels-browser.cjs` 首轮曾因并行启动页的
`App.gameReady` 问题失败，启动页任务修复后本次复跑通过；该失败与首页清理代码无关。

## 未验证与风险

- 真机触控/性能/观感未验证；模拟器与桌面结果不等于真机。
- 1.1 的真实体力/衣橱/商店/猫咪养成/货币与存档尚未实现；本任务只做 1.0 隐藏与素材保留。
- 启动页、图标、发布开关与诊断隔离由并行任务处理，不在本证据验收范围。
