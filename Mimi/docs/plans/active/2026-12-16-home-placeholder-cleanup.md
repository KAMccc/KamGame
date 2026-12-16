# 任务：1.0 首版首页占位入口清理

- 状态：active（实现与本地验证完成，待 Director 验收）
- 日期：2026-12-16
- Owner（Lead）：本次 Lead
- Verifier：`verifier-home`（只读独立复核，已提交报告；最终验收由 Director 完成）
- 关联文档 / 版本：[1.0 发布外壳计划](2026-12-16-release-shell.md) · [枫林小径 UI](../../ui/maple-ui.md) · [小院首页](../../ui/home/README.md) · 基线 0.5.0（`ea067c3`）与 2026-12-16 工作区
- 基线（上次已验收的构建/截图/关键帧）：0.5.0（`ea067c3`）；2026-12-16 的枫林 UI、音频、进度等并行改动仍在未提交工作区，保留不动
- 背景上下文：首版为纯单机、20 关主线，无登录/排行/广告/内购/体力/衣橱。当前主线首页仍显示体力/猫爪币/水晶鱼/礼盒、猫咪/衣橱/商店和 `18/30`、`2,680`、`120` 等展示样例；本任务只清理这些入口。图标、启动页、构建期发布开关与 `__MIMI__` 诊断隔离由其他任务处理。
- 玩家可见结果：浏览器预览与微信原生首页都不再显示体力、货币、礼盒、衣橱、商店、猫咪入口和样例数值；主按钮、关卡选择、设置、两只猫点击和进度存档保持可用。
- 交付物 / 输出格式：原生 `HomeView.prefab` 与生成脚本、`MapleHomeView.ts`、浏览器 `Home.ts`、共享 `MapleUI.ts` 同步清理；相关测试与文档更新；浏览器 390×844 与微信模拟器截图；验收表、验证记录和交接摘要。
- 参考 / 非目标：保留枫林小院现有背景、双猫、木路牌、设置齿轮、关卡选择面板与既有视觉风格。**不实现**体力/衣橱/商店/猫咪养成/货币、新美术、新入口或远程开关；不改关卡选择逻辑、胜负结算、战斗、音频、关卡数据、启动页、图标、发布开关、诊断逻辑；不上传、提审、发布、推送或提交 Git。
- 约束（引擎、路径、性能、风格、不可修改范围）：只改 `E:\KamGame\Mimi`；Cocos Creator 3.8.8 + TypeScript；保留未来可能复用的素材文件；原生 Prefab 必须由生成脚本重新生成，不能只手改 Prefab；不覆盖并行会话改动，不夹带 `outputs/`、构建产物或其他工程。
- 硬验收（可自动或可观察）：两端首页不显示被清理入口、样例数值或“样例/暂未开放”提示；原占位位置点击无 toast、无空按钮响应；`PlayButton`、`NavMap`、`SettingsButton`、两只展示猫、`Selector`、进度保存和音效开关可用；原生/Canvas 布局一致且无空框；`npm test`、`npm run test:levels`、`npm run test:archive`、`npm run build:wechat`、`npm run test:build` 通过，环境允许时 `npm run test:wechat -- --garden-only` 通过；提供浏览器 390×844 与微信模拟器截图；git diff 无夹带。
- 软验收（手感/观感 rubric；人工判断）：保留的底栏「关卡」在底部居中、顶端只留设置按钮；去掉占位后不出现空框、错位或明显突兀；双猫和木路牌仍为视觉中心。
- 用户验收点（Director；何时必须确认）：完成后由 Director 查看浏览器与微信模拟器首页截图，确认占位消失、保留功能可用及布局观感通过或打回。
- 门禁例外（用户批准的降级、未验证项、风险接受人；没有请写“无”）：无。真机未验证；微信模拟器仅在环境允许时运行并如实记录。
- 证据（命令结果、截图、录像、指标）：`outputs/Mimi/logs/`、`docs/wechat/evidence/home-cleanup-2026-12-16/`、`docs/ui/home/` 与本计划验收表。
- 边界（owner、可写路径、依赖、禁止修改）：Lead 写 `assets/scripts/Home.ts`、`MapleHomeView.ts`、`MapleUI.ts`，`tools/maple-ui-prefab.cjs` 及生成的 `HomeView.prefab`/manifest，`tools/wechat-test.cjs`、`tools/maple-wechat-evidence.cjs`，`tests/home.cjs`、`tests/maple.cjs`、`tests/progression.cjs`、`tests/audio-browser.cjs`、`tests/wechat-build.cjs`，本计划、相关首页/UI/微信文档与证据目录；不写 `assets/art/maple/` 的 PNG、关卡数据、音频母带、启动页/图标和发布开关。
- 并发 / 独占资源：保留其他会话的未提交改动；构建与模拟器使用仓库既有锁并串行执行；不占上传/发布。
- 迭代上限 / 时间预算：实现 1 轮 + 视觉/运行时修正 1 轮；同项连续两轮不通过则停下复核。
- 停止与升级条件：范围变化、需要新增美术或入口、需要改动启动页/发布开关、构建或模拟器环境不可用、出现无法保留并行改动的冲突。

## Definition of Ready

- [x] 目标可观察
- [x] 验收可判定
- [x] 边界与依赖清楚
- [x] 有 owner
- [x] 用户验收点已写入
- [x] 并发与独占资源已确认
- [x] 需要用户决定的未知项：无（按用户给出的清理清单和“关卡居中/仅留设置”规则执行）

## 验收表

状态只用：待验证 / 通过 / 打回 / 未验证。

| 编号 | 验收项 | 标准 | 验收人 | 证据 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 顶端资源区清理 | 两端均无体力/猫爪币/水晶鱼/礼盒入口与样例值；顶端只保留设置按钮 | Lead/Verifier | 浏览器与模拟器截图、Prefab/源码静态检查 | 通过 |
| A2 | 底栏清理与居中 | 底栏仅保留居中的关卡入口；无猫咪/衣橱/商店入口；双猫保留 | Lead/Verifier | 两类截图、`tests/maple.cjs`、Prefab 坐标 | 通过 |
| A3 | 占位交互移除 | 原占位位置点击无 toast、无音效回退、无空按钮；源码与构建无占位提示/样例字符串 | Lead/Verifier | `tests/home.cjs`、`tests/audio-browser.cjs`、`tests/maple.cjs`、`tests/wechat-build.cjs`、模拟器检查 | 通过 |
| A4 | 保留功能 | PlayButton 进入当前存档关；NavMap 打开关卡选择；锁关/解锁/进度保存；设置音效开关；双猫点击反馈 | Lead/Verifier | `npm test`、`npm run test:levels`、模拟器专项 | 通过 |
| A5 | 两端一致性 | 原生 Prefab 与 Canvas 绘制/命中一致；底栏居中、顶端无空框；无新增美术/风格变化 | Lead/Verifier | 截图对照、`tests/maple.cjs`、`tests/layout.cjs`；清理范围内一致，既有选关边缘差异见风险 | 通过 |
| A6 | 测试与构建门禁 | `npm test`、`test:levels`、`test:archive`、`build:wechat`、`test:build` 通过；模拟器按环境执行 | Lead/Verifier | 命令日志、报告 | 通过 |
| A7 | 素材与 1.1 交接 | 既有图标/素材未删除；源码与文档写清 1.0 隐藏、1.1 再做真实系统且无运行时开关 | Lead/Verifier | 文件清单、文档、`git diff` | 通过 |
| A8 | 范围与证据 | 未夹带 `outputs/`、构建产物、其他工程或并行会话文件；提供两端截图与验收包 | Lead/Verifier | `git status`、`git diff`、证据目录；未暂存/提交，`Mimi/outputs/` 为并行会话日志非本任务产物 | 通过 |
| A9 | 真机 | 真机触控/性能/观感 | Director | — | 未验证 |

## 任务与进度

- [x] 调研：阅读工程约定、发布外壳计划、首页/枫林 UI 文档、现有实现与测试。
- [x] 实现 / Builder：原生 Prefab 生成脚本与组件绑定、Canvas 首页、共享命中/文案、测试与文档。
- [x] 验证 / Verifier：`npm test`、`test:levels`、`test:archive`、`test:build`、`test:wechat -- --garden-only` 已通过；模拟器基于 18:24 共享构建，本任务 18:43 最终重建并复跑构建审计；独立复核见下。
- [x] 文档与交付：文档、证据、计划验收表和交接摘要已更新；待 Director 验收。

## 决策日志

- 2026-12-16：1.0 首页直接移除占位节点与点击动作，不用运行期隐藏开关；保留已烘焙图标/素材供 1.1 重做真实系统时使用。
- 2026-12-16：仅做最小布局调整：底栏 `NavMap` 居中到 x=195，`MAPLE_HOME_HITS.nav` 与 Prefab 坐标同步；顶端只保留设置按钮，不添加底板或新美术。
- 2026-12-16：清除原占位提示文案、样例数值和对应 action，避免调试/无障碍/构建产物残留；设置音效提示保留。
- 2026-12-16：并行启动页任务已把浏览器/微信冷启动改为先进入独立启动页；首页清理不修改启动页，浏览器/模拟器回归通过真实点击「开始游戏」进入首页后检查。浏览器截图即按此流程采集。
- 2026-12-16：仅重新生成 `HomeView.prefab`；生成器顺带重写的 `BattleHUD.prefab` 与本次无关，已恢复为任务前基线，避免夹带并行会话文件。

## 打回记录

- 暂无

## 验证记录

- 已通过（本次运行）：
  - `npm run typecheck`：通过。
  - `npm test`：通过（44 项 Node 用例 + 全部浏览器/启动页回归，含 `tests/maple.cjs` 8 项、`tests/home.cjs`、`tests/progression.cjs`、`tests/audio-browser.cjs`、`tests/launch.cjs`）；日志 `outputs/Mimi/logs/home-cleanup-test.log`。
  - `node --test tests/maple.cjs`：8/8 通过（在 `npm test` 中复跑）。
  - `node tests/home.cjs --shots`：通过；日志同 `home-cleanup-test.log`。
  - `npm run test:levels`：通过（48 项规则/进度/UI 模型 + 20 条真实触摸路线）；日志 `outputs/Mimi/logs/home-cleanup-levels.log`。
  - `npm run test:archive`：29/29 命中；日志 `outputs/Mimi/logs/home-cleanup-archive.log`。
  - `npm run test:build`：通过，含新增“1.0 home has no placeholder nodes or sample strings in the build”检查；日志 `outputs/Mimi/logs/home-cleanup-build-audit.log`。
  - `npm run art:verify`：status OK；日志 `outputs/Mimi/logs/home-cleanup-art-verify.log`。
  - `npm run test:wechat -- --garden-only`：通过 51/51、0 失败、3 个 DevTools 截图缓存警告；日志 `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`，报告副本 `docs/wechat/evidence/home-cleanup-2026-12-16/wechat-report-garden-only.json`。
- 构建：并行启动页任务 2026-12-16 18:24 的共享构建（含本次 `HomeView.prefab` 与启动页改动）用于微信模拟器：主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB。本任务 18:43 在最终树重新运行 `npm run build:wechat` 并再次通过 `test:build`；运行时源码与 Prefab 自 18:24 未变，包体指标一致。日志 `outputs/Mimi/logs/home-cleanup-build.log`、`wechat-build-2026-12-16T10-43-48-405Z.log`、`wechat-build-2026-12-16T10-24-37-785Z.log`、`outputs/Mimi/reports/build-latest.json`。模拟器在 18:24 构建上运行：`--garden-only` 51/51、完整 `npm run test:wechat` 162/162（启动页任务执行，日志 `outputs/Mimi/logs/launch-wechat-full.log`）；18:43 重建后未重复运行模拟器。Cocos 导入/构建将 `HomeView.prefab` 重序列化为规范格式（105 节点不变），`BattleHUD.prefab` 哈希与任务前基线一致。
- 浏览器官方预览检查：入口为真实启动页点击，14/14 项通过；截图与 `browser-check.json` 见 [首页清理证据](../../wechat/evidence/home-cleanup-2026-12-16/README.md)。
- 过程记录：`npm run test:levels` 首轮在 `tests/levels-browser.cjs:191` 失败，原因是并行启动页接入后 `App.gameReady` 在非启动页直达战斗模式未置 true，`mimi.inspect().s` 为 undefined；启动页任务修复后复跑通过（与首页清理代码无关）。微信模拟器首轮因 DevTools 截图/触控桥抖动分别停在路线点击和胜利就绪等待；测试补强后上述 51/51 与 162/162 均通过。
- 独立 Verifier 复核（`verifier-home`，只读）：A1–A7 通过，无高/中缺陷；已按复核修正计划相对链接、`AGENTS.md` 旧“资源栏”描述、模拟器首页截图时序说明，并补强 `tests/maple.cjs` 的 `TopBar`/`Nav` 子节点与 `NavMap` 尺寸断言。复核未发现占位残留或构建产物占位字符串。
- 未验证 / 限制：真机；启动页、图标、发布开关、诊断隔离不在本任务范围。
- 已知既有差异（清理前已有，本次未改）：浏览器选关面板外缘约 10px 的 outside 关闭命中范围（`MAPLE_SELECTOR.panel`）小于原生 `SelectorPanel`/实际绘制面板；点击面板内部、关卡、返回等主要交互正常。改它会触及用户要求不动的关卡选择，故记录为后续对齐项。

## Director 验收结论

- 结论：待验收
- 日期 / 确认人：

## 交接摘要

- 改动：`HomeView.prefab`/`maple-ui-prefab.cjs` 移除顶部资源区、礼盒与底栏猫咪/衣橱/商店节点，`NavMap` 居中；`MapleHomeView.ts` 只绑定真实入口；`Home.ts` 只绘制/响应设置、双猫、主按钮、居中的关卡入口和选关；`MapleUI.ts` 删除样例值与占位命中；测试和文档同步；素材全部保留。
- 验证：`npm test` 44/44 Node + 浏览器/启动页通过；`test:levels` 48 项 + 20 路线通过；`test:archive` 29/29；`npm run build:wechat` 最终重建通过、`test:build`（含首页清理构建断言）通过；`art:verify` OK；`test:wechat -- --garden-only` 51/51、0 失败（3 截图缓存警告）；完整模拟器 162/162、0 失败（5 截图缓存警告，均在 18:24 同源码/Prefab 构建上）。
- 证据：`docs/wechat/evidence/home-cleanup-2026-12-16/README.md`（浏览器 390×844 截图、微信原生首页/选关截图、报告副本、Prefab 层级），浏览器检查脚本/日志在 `outputs/Mimi/home-cleanup-harness/` 与 `outputs/Mimi/logs/`。
- 决策：见上。
- 验收结果：待 Director 验收；真机未验证。
- 未完成 / 风险：1.1 真实体力/衣橱等系统尚未实现；启动页、图标、构建期发布开关与诊断隔离不在本次范围；选关面板外缘既有 10px outside 命中差异未改；真机未测。并行启动页会话在 `Mimi/outputs/` 留有本地日志（非本任务产物、未暂存）。
- 需要用户确认：验收清理后的首页画面与保留功能。
