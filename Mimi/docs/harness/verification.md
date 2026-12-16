# 验证矩阵与完成标准

适用于 `E:\KamGame\Mimi`；后续同类游戏替换“项目适配”和命令表，保留判断原则、完成定义和证据要求。

## 项目适配

- 根目录：`E:\KamGame\Mimi`。
- 平台：Cocos Creator 3.8.8 + TypeScript；浏览器离线试玩 + 微信小游戏。
- 环境：Node 24；浏览器测试需要本机 Chrome/Edge；`test:wechat` 需要微信开发者工具登录，并先有 `build/wechatgame`。
- 命令定义以 [package.json](../../package.json) 为准；常用入口见 [项目 README](../../README.md)。
- 发布流程见 [release-runbook.md](../wechat/release-runbook.md)，待确认事项见 [materials-request.md](../wechat/materials-request.md)。

## 命令速查

| 命令 | 覆盖 | 说明 |
| --- | --- | --- |
| `npm test` | 类型检查 + Node 用例（host/session/clear/progress）+ 浏览器预览与 home/progression/clear-browser/game/garden/victory/cat-faces/skill-backdrop/idle/scene/layout | 浏览器回归；不包含构建、归档对比、微信模拟器 |
| `npm run test:levels` | 类型检查 + 关卡/进度规则 + 二十关浏览器回归 | 关卡逻辑和验证页 |
| `npm run test:archive` | 与本地归档原版逐像素对比 | 依赖本地 `archive`；改动影响浏览器渲染时按 AGENTS.md 执行 |
| `npm run test:build` | 微信开发/体验构建产物审计（诊断通道保留） | 需先有 `build/wechatgame` |
| `npm run test:build:release` | 微信提审/发布构建产物审计（诊断通道必须不存在） | 需先有 `build/wechatgame-release` |
| `npm run test:wechat` | 微信开发者工具模拟器自动化回归（开发/体验构建） | 需登录并已构建 `build/wechatgame`；模拟器不等于真机 |
| `npm run test:wechat:release` | 提审/发布构建在 DevTools `develop` 环境下的无诊断检查 | 需登录并已构建 `build/wechatgame-release`；打开本地模拟器，不上传 |
| `npm run test:all` | `npm test` + `test:build` + `test:wechat` | 不包含 `test:levels`、`test:archive`；按改动类型补跑 |
| `npm run art:verify` | 构建产物中的素材校验 | 依赖构建产物；改素材后按 AGENTS.md 重跑 |
| `npm run build:wechat` | 微信开发/体验构建（诊断开启）+ 后处理/体积审计 | 产物 `build/wechatgame`；体验版与开发自动化使用 |
| `npm run release:wechat` | 微信提审/发布构建（构建期关闭诊断）+ 静态审计 | 产物 `build/wechatgame-release`；上传审核只用该产物；只在用户明确要求时使用 |

预览命令（`preview`、`preview:levels`、`preview:clear`、`preview:garden`）用于生成可查看画面和证据，不替代门禁。

## 按改动类型选择门禁

| 改动类型 | 最低要求 | 补充 | 说明 |
| --- | --- | --- | --- |
| 纯文档、注释、计划 | 核对新增/修改的本地链接和引用 | 若改了命令、测试说明或流程，验证相关命令仍可运行 | 不强制跑游戏测试 |
| 游戏逻辑、规则（Session、Board、Catalog、Levels、LevelProgress 等） | `npm test` | 涉及关卡或主线进度时加 `npm run test:levels`；若影响画面或布局，按画面行补跑 | 共享逻辑改动可能同时影响多个入口 |
| 画面、布局、动画、UI（含首页、结算、技能、头像、字体渲染） | `npm test` + `npm run test:archive` | 涉及二十关时加 `test:levels`；附受影响画面的截图或录像；微信宿主或渲染改动加微信行 | 归档对比缺失时如实报告，不能默认跳过 |
| 微信宿主、构建、运行时 | `npm run build:wechat` + `npm run test:build` + `npm run test:wechat`；涉及发布开关/提审时加 `npm run release:wechat` + `npm run test:build:release` + `npm run test:wechat:release` | 共享 TS 改动先跑 `npm test`；改素材再跑 `art:verify`；真机项另行确认 | 不只看构建退出码，核对日志、产物和审计结果 |
| 素材、字体、文案 | `npm test`；改字体或新增文案时重跑字体子集并检查覆盖 | 构建后 `npm run test:build`、`npm run art:verify`；字体加载或运行时改动加 `test:wechat` 与截图 | 字体子集流程以 AGENTS.md 为准；覆盖率不等于真机渲染通过 |
| 发布、上传、提审 | `npm run release:wechat` 并按以上各行补严 | `test:wechat`、发布清单、用户明确授权、上传回执；**上传审核只用 `build/wechatgame-release`**，见 [build-variants.md](../wechat/build-variants.md) | 未获授权不得执行 |

## 验收表与验收包

标准任务的验收表放在计划里，逐项记录，不用一句“通过”概括：

| 编号 | 验收项 | 标准 | 验收人 | 证据 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 |  |  |  |  | 待验证 |

状态只用：**待验证 / 通过 / 打回 / 未验证**。未验证不是通过；豁免按下一节记录。

验收包至少包含：

- 计划链接和改动路径；
- 验收表；
- 实际运行的命令与结果；
- 截图、录像或指标；
- 未验证项和与计划的偏差；
- Director 验收结论。

Lead 对验收包完整性和汇总负责，Verifier 对技术门禁与证据负责，Director 对用户验收点负责。结果统一写回计划，不另发分散结论。

## 门禁例外（用户批准的快速通道）

默认按上面的最低门禁执行。只有 Director 明确要求快速交付或降低门禁时，才可减少门禁，并必须遵守：

- 在计划的“门禁例外”字段记录：批准日期、批准范围、豁免的门禁、未验证项、风险接受人（Director）和生效范围（仅本次任务或版本）。
- 不把未运行或未通过的项目写成“通过”；在计划的验收表和最终交付中标记“未验证”。
- 例外只对本次任务或版本有效，不成为后续任务的默认规则。
- 涉及账号安全、密钥、数据丢失或对外发布合规的门禁，如果用户要求豁免，必须写明风险并由 Director 接受；不能悄悄跳过。
- 例如只做主线冒烟、类型检查和构建审计，就必须明确写出“未重跑完整模拟器回归”这一未验证项，不能写成“全量回归通过”。

## 完成定义（Definition of Done）

- 任务卡中的玩家可见结果已达成，非目标未动。
- 硬性门禁已实际运行且通过；失败或未运行的项已如实记录原因和影响。
- 验收表每项都有证据和状态；Director 的用户验收点已通过，或按门禁例外规则记录了豁免和风险接受；未验证项不能写成通过。
- 画面、手感类改动有截图、录像或人工试玩证据；性能类改动有指标。
- 用户已确认的玩法、美术、动画、节奏和视觉表现未被擅自改动。
- 相关文档已更新；规则、失败模式或命令变化时，同步更新 AGENTS 或本文件。
- 计划里记录了决策、证据和未完成项，并说明覆盖范围。
- 计划改为 `completed`、上传或推送前，已记录 Director 验收结论（通过 / 批准例外）。
- 没有夹带其他会话的改动，没有提交密钥或凭据；发布、上传、推送均满足用户明确指令。
- 若真机未测，明确写“未验证”，不写成通过。

## 证据与报告

- 本地证据位置：`outputs/Mimi/wechat-test/`、`outputs/Mimi/logs/`、`outputs/Mimi/reports/`、`outputs/Mimi/upload/`（不提交 Git）。
- 需要保留的历史证据放到 [docs/wechat/evidence/](../wechat/evidence/)，并在计划或报告里写相对路径。
- 报告包含：日期、改动范围、命令、结果、覆盖范围（浏览器/模拟器/真机/归档对比分开）、未完成项。
- 保留最近一次已通过验收的构建、关键截图或录像作为基线；新结果不要覆盖基线，必要时用它对照或回退。
- “构建通过”不能只看退出码：Cocos CLI 退出码 0/36 都可能出现；还要核对构建日志、产物和审计结果（见[构建笔记](../wechat/cocos-wechat-build-notes.md)与 `test:build`）。
- 禁止用桌面浏览器结果、旧报告或模拟器结果冒充真机或本次结果。

## 迭代与停止

- 同一问题连续两次修复无效，或验证失败两次以上：停止重试，回到任务卡检查假设、边界和验收。
- 迭代上限和时间预算写在任务卡里；不接受无上限的修复循环。
- 发现新缺失能力时，补测试、lint、诊断或文档，而不是只让 agent “再努力一点”。

## 更新规则

- 新失败模式：先修代码、测试或事实源，再同步本文件、AGENTS.md 和相关领域文档。
- 新游戏复用：保留本文件的原则和完成定义，替换“项目适配”、命令表和平台说明。
