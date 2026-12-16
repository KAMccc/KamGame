# 任务：构建期发布开关与诊断隔离

- 状态：active（本地实现与验证完成，待 Director 验收）
- 日期：2026-12-16
- Owner（Lead）：本次 Builder
- Verifier：待独立复核；本计划记录 Builder 本地验证
- 关联文档 / 版本：[1.0 发布外壳计划](2026-12-16-release-shell.md) A4 · [发布手册](../../wechat/release-runbook.md) · [调试功能处理](../../wechat/debug-features-release-plan.md) · 版本 0.5.0 工作区
- 基线（上次已验收的构建/截图/关键帧）：2026-12-16 工作区（0.5.0 + 枫林 UI、启动页、首页清理、音频等并行改动）；改动前最新开发构建 `outputs/Mimi/reports/build-latest.json`，主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB
- 背景上下文：微信提交代码审核默认使用开发版（`envVersion=develop`）审核，当前 `Platform.diagnosticsEnabled()` 按 `envVersion` 在 develop/trial 打开诊断，提审包不能靠 `envVersion === 'release'` 关闭诊断。需要公共分支的构建期开关：开发/体验构建保留 `__MIMI__`、`mimi.diag`、`mimi.cmd` 与诊断 API；提审/发布构建在构建期关闭全部诊断，即使运行环境是 develop/trial/release。
- 玩家可见结果：玩家功能（启动页、首页、20 关主线、存档、音频、更新）不变；提审/发布包不暴露任何调试能力，开发/体验包继续供开发与自动化测试使用。
- 交付物 / 输出格式：两套构建变体与入口（开发/体验构建、提审/发布构建）、构建时生成/替换的诊断模块与 build 标记、静态审计、`npm test` 回归、模拟器运行验证证据、文档与计划记录。
- 参考 / 非目标：不新增玩法/登录/排行/广告/内购/体力/衣橱/100 关；不改启动页、首页、关卡数值、美术、音频、IAA 或备案材料；不引入本地存储/URL/远程/服务端开关来重开诊断；不建分支、不 commit/push、不上传、不提审、不发布。
- 约束（引擎、路径、性能、风格、不可修改范围）：只改 `E:\KamGame\Mimi`；保留工作区其他并行改动；Cocos Creator 3.8.8 + TypeScript；JSON/meta 必须 UTF-8 无 BOM；不改 `LaunchView`、`HomeView`、关卡、图标、启动页文案，除非是构建开关所必需的诊断隔离代码。
- 硬验收（可自动或可观察）：开发构建在 develop 环境仍写 `mimi.diag`、暴露 `__MIMI__`、响应 `mimi.cmd` 并通过现有 `test:wechat` 自动化；提审构建在 develop 环境不安装 `__MIMI__`、不轮询 `mimi.cmd`、不写 `mimi.diag`/`mimi.errors`/`mimi.trace`、`createGame` 不返回 `inspect/debug/key/currentAttack`、不显示调试入口；关闭诊断不依赖 `envVersion`；`npm test`、构建后 `npm run test:build`（含提审构建审计）通过；能实际在微信开发者工具以 develop 打开提审构建验证时提供证据。
- 软验收（手感/观感 rubric；人工判断）：无玩家可见变化，仅管理/诊断面变化；玩家存档、音频、关卡流程不动。
- 用户验收点（Director；何时必须确认）：完成后由 Director 查看构建入口、静态/运行证据与文档，确认通过或打回；任何上传/提审/发布/推送另行授权。
- 门禁例外（用户批准的降级、未验证项、风险接受人；没有请写“无”）：无。模拟器/真机不可用或登录失效时如实记录为未验证，不写成通过。
- 证据（命令结果、截图、录像、指标）：`outputs/Mimi/logs/`、`outputs/Mimi/reports/`、`docs/wechat/evidence/`、本计划验收表与验证记录。
- 边界（owner、可写路径、依赖、禁止修改）：Builder 写 `assets/scripts/{BuildVariant,Diagnostics,DiagnosticsTypes,FourPaws,Platform,Game}.ts` 与对应 meta、`tools/variants/**`、`tools/build-variant.cjs`、`tools/build-wechat.cjs`、`tools/wechat-build.cjs`/相关检查脚本、`tests/**`、`config/**` 相关构建配置、本计划与相关 README/AGENTS/微信文档；不写启动页/首页/关卡/美术/音频/IAA/备案材料与其他工程。
- 并发 / 独占资源：构建与微信模拟器为独占资源，串行执行；不占上传/发布。保留并行会话改动。
- 迭代上限 / 时间预算：实现 1 轮 + 验证修正最多 1 轮；同项连续两轮不通过则停下复核。
- 停止与升级条件：构建或模拟器环境不可用、需要改动玩家可见功能、需要新增运行时远程开关、需要上传/提审/发布/推送。

## Definition of Ready

- [x] 目标可观察
- [x] 验收可判定
- [x] 边界与依赖清楚
- [x] 有 owner
- [x] 用户验收点已写入
- [x] 并发与独占资源已确认
- [x] 需要用户决定的未知项：无（构建变体命名与产物路径按现有命令扩展；不执行上传/提审/发布）

## 验收表

状态只用：待验证 / 通过 / 打回 / 未验证。

| 编号 | 验收项 | 标准 | 验收人 | 证据 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 构建期开关 | 构建期常量/模块切换；关闭诊断不依赖 `envVersion` | Builder | `tools/variants/{dev,release}/`、`tools/build-variant.cjs`、`tools/build-wechat.cjs`、`Platform.ts`/`Game.ts`/`FourPaws.ts`；`tests/build-variant.cjs` 通过 | 通过 |
| A2 | 开发/体验构建 | 诊断开启；`__MIMI__`、`mimi.diag`、`mimi.cmd` 与诊断 API 可用 | Builder | `npm test` 54 项 Node 通过；`npm run test:wechat` 开发构建 162 项检查、0 失败、0 警告；`host` 开发变体用例通过 | 通过 |
| A3 | 提审/发布构建 | 在 develop 环境也不暴露 `__MIMI__`/诊断/命令轮询，`createGame` 无调试 API，无诊断存储写入 | Builder | host 提审变体 + develop 环境用例通过；`test:build:release` forbidden token 0；DevTools develop 环境 `test:wechat:release` 11/11，无全局/无诊断键/`mimi.cmd` 无响应 | 通过 |
| A4 | 构建入口与产物 | 两个入口语义清楚；提审产物与体验产物分离且文档写明 | Builder | `package.json`：`build:wechat` → `build/wechatgame`（诊断开），`release:wechat` → `build/wechatgame-release`（诊断关）+ 自动审计；构建标记 `build/*.buildinfo.json`；[构建变体说明](../../wechat/build-variants.md) | 通过 |
| A5 | 回归 | `npm test`；构建后 `npm run test:build`；构建审计含提审构建检查；开发构建微信回归如可用保留 | Builder | `npm test` 通过（54 Node + 浏览器/启动页）；`build:wechat` + `test:build` 通过；`release:wechat` + `test:build:release` 通过；开发构建 `test:wechat` 0 失败 | 通过 |
| A6 | 文档同步 | README/AGENTS/发布手册/交接说明不再把提审环境当作 release；原理/命令/证据/未验证项写清 | Builder | `README.md`、`AGENTS.md`、`docs/wechat/build-variants.md`、`release-runbook.md`、`debug-features-release-plan.md`、`migration-handoff.md`、`docs/harness/verification.md` 等已更新 | 通过 |
| A7 | 真机/平台最终验收 | 审核平台实际提交与真机 | Director | — | 未验证 |

## 任务与进度

- [x] 调研：读过 AGENTS、README、harness、发布计划、发布手册、构建脚本、配置、Platform、FourPaws、测试与既有构建产物。
- [x] 实现：构建变体、诊断模块隔离、构建脚本、静态审计与测试。
- [x] 验证：`npm test`、`build:wechat`、`test:build`、release 构建与审计、模拟器运行检查（DevTools develop 环境 11/11）。
- [x] 文档、证据与交接摘要（待 Director 验收）。

## 决策日志

- 2026-12-16：采用构建期生成的 `BuildVariant` 常量 + 变体模块（`Diagnostics.ts`）切换；提审构建用构建脚本替换为无诊断实现，构建后恢复开发源文件；不引入运行时远程/本地开关。
- 2026-12-16：`npm run build:wechat` 保留为开发/体验构建（诊断开启，产物 `build/wechatgame`）；`npm run release:wechat` 为提审/发布构建（诊断关闭，产物 `build/wechatgame-release`），避免误传体验构建。
- 2026-12-16：诊断实现从 `FourPaws.ts` 抽到 `assets/scripts/Diagnostics.ts`（开发实现/提审 no-op 两个变体），错误 sink 也由诊断模块注册；`Platform.ts` 不再包含 `mimi.errors` 键，`Game.ts` 用 `DIAGNOSTICS_BUILD` 门禁 `createGame` 调试 API。
- 2026-12-16：提审构建沿用 `tools/build-wechat.cjs --release`，用临时配置输出 `wechatgame-release`；构建任务名随 outputName 变化，检查已改为动态匹配；构建后写 `build/<outputName>.buildinfo.json`，审计按标记识别变体。

## 打回记录

- 暂无

## 验证记录

- 环境与基线：2026-12-16 工作区保留并行改动；开发源树默认 `dev` 变体（`node tools/build-variant.cjs show` 输出 `dev`）。
- 实现/静态检查：
  - `npm run typecheck`（开发变体）、`node tools/build-variant.cjs release && npm run typecheck && node tools/build-variant.cjs dev`（提审变体二次类型检查）通过。
  - `node --test tests/build-variant.cjs tests/host.cjs` 通过（构建变体 6 项 + host 18 项；host 含开发/提审双变体与 develop 环境）。
- 构建：
  - `npm run build:wechat` 成功，日志 `outputs/Mimi/logs/build-variants-dev.log`；主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB；诊断标记 `dev`，dev tokens 3/3。
  - `npm run test:build` 通过，日志 `outputs/Mimi/logs/build-variants-dev-audit.log`。
  - `npm run release:wechat` 成功，日志 `outputs/Mimi/logs/build-variants-release-2.log`；主包 1.96 MiB / art 11.44 MiB / 总包 20.53 MiB；诊断标记 `release`，forbidden tokens 0；构建标记 `build/wechatgame-release.buildinfo.json`。
  - 首次 release 构建因旧检查只匹配 `build Task (wechatgame) Finished`（实际任务名 `wechatgame-release`）失败；已改为按 `outputName` 动态匹配并重跑通过。源文件在构建后恢复 `dev`。
- 浏览器/Node 回归：
  - `npm test` 通过（54 项 Node，含新增 `tests/build-variant.cjs` 6 项与 host 双变体 2 项；其余浏览器/启动页回归通过），日志 `outputs/Mimi/logs/build-variants-npm-test.log`。
- 微信模拟器：
  - 开发/体验构建 `npm run test:wechat`：**162 项检查、0 失败、0 警告、20 招、13 张截图**；报告 `outputs/Mimi/wechat-test/report-2026-12-16T12-35-55-832Z.json`，日志 `outputs/Mimi/logs/build-variants-wechat-dev.log`。
  - 提审构建 `npm run test:wechat:release`（`build/wechatgame-release`，DevTools `envVersion=develop`）：**11 项检查、0 失败**；无 `__MIMI__` 全局（globalThis/wx/GameGlobal/window），无 `mimi.diag`/`mimi.errors`/`mimi.trace` 存储，排队 `mimi.cmd` 2.5 秒无 `mimi.cmdResult`，启动页真实点击进入小院，console 无 error；报告 `outputs/Mimi/release-check/report-2026-12-16T12-32-56-920Z.json`，截图与副本见[证据目录](../../wechat/evidence/build-variants-2026-12-16/README.md)。
- 构建副作用处理：Cocos 构建会把 `LaunchView.prefab`/`HomeView.prefab`/`BattleHUD.prefab` 重序列化为 Creator 格式；已按仓库脚本恢复规范输出，`node tools/launch-ui-prefab.cjs --check` 15/15 + 5/5 通过，`node --test tests/maple.cjs` 9/9 通过，节点/组件/引用与语义不变。最终树另复跑 `npm test`：54 Node + 浏览器/启动页回归通过。
- 未验证 / 限制：真机未验证；已随 0.6.0 开发版上传（2026-12-16）、未提审/发布、未建分支；`Game.ts` 调试接口源码仍保留供浏览器/开发测试，提审构建由 `DIAGNOSTICS_BUILD=false` 不返回；DevTools 模拟器不能替代真机。
- 证据目录：[build-variants-2026-12-16](../../wechat/evidence/build-variants-2026-12-16/README.md)（构建报告副本、开发/提审模拟器报告、提审启动页/小院截图）。

## Director 验收结论

- 结论：待验收（Builder 本地实现/验证完成；待 Director 查看命令、审计与模拟器 develop 环境证据）
- 日期 / 确认人：

## 交接摘要

- 改动：新增 `BuildVariant.ts`（构建期常量）与 `Diagnostics.ts`（开发实现/提审 no-op 变体）+ `DiagnosticsTypes.ts`；`tools/variants/{dev,release}/`、`tools/build-variant.cjs`、`tools/build-wechat.cjs --release` 与构建标记/审计；`FourPaws.ts` 诊断/命令桥移出并委托 `DiagnosticsApi`，`Platform.ts` 错误存储改 sink 且诊断开关受 `DIAGNOSTICS_BUILD` 门禁，`Game.ts` 调试 API 受构建期门禁；`tests/build-variant.cjs`、`tests/host.cjs` 双变体、`tests/wechat-build.cjs` 变体审计、`tools/wechat-release-check.cjs`；`package.json` 新增 `build:wechat`/`release:wechat` 语义、`test:build:release`、`test:wechat:release`、`variant:show/dev`；文档与证据同步。
- 验证：`npm test`（54 Node + 浏览器/启动页）、`typecheck` 双变体、`build:wechat` + `test:build`、`release:wechat` + `test:build:release`、开发构建 `test:wechat`（162 项 0 失败 0 警告）、提审构建 `test:wechat:release`（11/11）均通过；日志在 `outputs/Mimi/logs/`。
- 证据：[构建变体证据目录](../../wechat/evidence/build-variants-2026-12-16/README.md)、[build-variants.md](../../wechat/build-variants.md)、本计划验证记录。
- 决策：见上。
- 验收结果：A1–A6 通过（Builder 本地证据），A7 真机/平台未验证；待 Director 验收。
- 未完成 / 风险：真机未验证；审核默认 develop，提审必须使用 `build/wechatgame-release`；`Game.ts` 调试接口源码仍在包内但提审不返回（如需彻底剔除需另做源码切分）；构建源文件变体切换依赖 `tools/build-variant.cjs`，异常中断可用 `npm run variant:dev` 恢复；已随 0.6.0 开发版上传（2026-12-16），未提审/发布。
- 需要用户确认：确认两个构建入口/产物路径与文档；确认提审流程只用 `build/wechatgame-release`；真机与平台提审另行授权。
