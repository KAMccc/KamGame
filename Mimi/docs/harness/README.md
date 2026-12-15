# Mimi 协作 Harness

> 更新时间：2026-12-15。适用于 `E:\KamGame\Mimi`；后续同类小游戏可复用这套分层，替换本页的项目适配和 `verification.md` 里的命令即可。
>
> 本页是 Mimi harness 的置顶入口。`AGENTS.md` 每次会话都会加载，保留硬约束与快速索引；本页负责分层、阅读顺序和优先级；任务流程与验证细节分别放在 `workflow.md` 和 `verification.md`。

## 先读

1. 仓库根 [AGENTS.md](../../../AGENTS.md) 与工程 [AGENTS.md](../../AGENTS.md)：范围、权限、禁止事项。
2. 本页：harness 分层、Director 用法与当前优先级。
3. 按任务进入：
   - 协作流程、角色、文件所有权、并发与独占资源、分批验收、偏差纠正、交接：[workflow.md](workflow.md)
   - 验证矩阵、验收表与验收包、门禁例外、完成定义、证据要求：[verification.md](verification.md)
   - 任务卡与执行计划：[docs/plans/](../plans/README.md)、[TEMPLATE.md](../plans/TEMPLATE.md)
   - 领域事实源：[项目 README](../../README.md)、[UI 文档](../ui/README.md)、[微信交付文档](../wechat/README.md)、[设计文档](../design/)
4. 涉及构建或发布时，再读 [Cocos/微信构建笔记](../wechat/cocos-wechat-build-notes.md)、[微信运行时审计](../wechat/wechat-runtime-notes.md)、[发布手册](../wechat/release-runbook.md) 和 [待确认材料](../wechat/materials-request.md)。

> 不需要一次读完所有文档。任务相关的事实源在对应文档中；入口、优先级和完成判断分别以本页、`AGENTS.md` 和 [verification.md](verification.md) 为准。

## Director 怎么用

你是 Director，不需要自己填模板、管 agent 或记命令。固定流程：

1. **开工**：把目标交给 Lead，一句话也可以；标准任务先要计划。可以一次派发多个任务，Lead 按 [workflow.md](workflow.md) 的并发规则排队。
2. **计划验收**：看玩家可见结果、参考、非目标、验收、用户验收点、门禁例外和边界；确认后才开工。
3. **切片 / 集成验收**：在计划标出的用户验收点看验收包，按验收表回复“通过”或“打回 + 验收项 + 期望 vs 实际”；其余技术门禁由 Verifier 处理。
4. **最终验收**：亲自试玩；只有你明确授权才上传、推送或发布。

固定句式：

> 按 harness 流程做：<目标>。先出计划，写清玩家可见结果、参考/非目标、验收、用户验收点、证据和可写路径；我确认后再实现。涉及视觉方向、范围或发布先问我。

不需要做：填满模板、逐行看代码、记测试命令、在每个中间步骤盯 agent。需要你做：定方向、给参考、做品味和范围判断、最终试玩、授权发布。

## 项目适配

- 工程：Cocos Creator 3.8.8 + TypeScript；浏览器离线试玩 + 微信小游戏。
- 根目录：`E:\KamGame\Mimi`。
- 测试环境：Node 24；浏览器测试需要本机 Chrome/Edge；微信自动化需要微信开发者工具（`test:wechat`）。
- 常用入口见 [项目 README](../../README.md)，常见门禁见 [verification.md](verification.md)。
- 默认只改本目录；推送手机预览/二维码、上传、提审、发布或推送 GitHub，只在用户明确要求时执行。

## Harness 分层

| 层 | 作用 | 单一事实源 | 状态 |
| --- | --- | --- | --- |
| 边界与授权 | 范围、禁止修改、默认本地、发布权限 | 根 [AGENTS.md](../../../AGENTS.md)、工程 [AGENTS.md](../../AGENTS.md) | 已有 |
| 方向与设计 | 产品目标、已确认玩法、美术和视觉 | [README.md](../../README.md)、[UI 文档](../ui/README.md)、[设计文档](../design/) | 已有 |
| 平台与构建 | Cocos/微信构建、运行时、迁移事实 | [构建笔记](../wechat/cocos-wechat-build-notes.md)、[运行时审计](../wechat/wechat-runtime-notes.md)、[迁移交接](../wechat/migration-handoff.md) | 已有 |
| 任务与计划 | 目标、边界、验收、进度和决策 | [docs/plans/](../plans/README.md) | 已有 |
| 执行工具 | 预览、构建、测试、诊断、上传 | `tools/`、[package.json](../../package.json)、AGENTS.md 命令表 | 已有 |
| 验证与门禁 | 按改动类型选命令，用验收表和门禁判定是否完成 | [verification.md](verification.md)、`tests/`、[微信测试报告](../wechat/wechat-test-report.md) | 已有 |
| 证据与交付 | 测试结果、截图/录像、日志、上传回执 | `outputs/Mimi/`（本地）、[docs/wechat/evidence/](../wechat/evidence/)、[发布手册](../wechat/release-runbook.md) | 已有；计划验收表记录证据 |
| 反馈与沉淀 | 把失败变成规则、测试或门禁 | 本页、[workflow.md](workflow.md)、[verification.md](verification.md)、AGENTS.md | 持续 |

## 当前优先级

| 优先级 | 事项 | 状态 | 说明 |
| --- | --- | --- | --- |
| P0 | 置顶入口、工作流、验证矩阵、任务计划分层 | 本次已完成 | 本页、`workflow.md`、`verification.md`、`docs/plans/` |
| P0 | 非平凡任务先建计划 | 已启用 | 模板和规则就位；从下一个非平凡任务开始执行 |
| P0 | Director 用法、分批验收、并发规则、偏差纠正、验收表和打回记录 | 已完成 | 本页“Director 怎么用”、`workflow.md`、`verification.md`、`TEMPLATE.md` |
| P1 | AGENTS.md 瘦身 | 待做 | 把已与 `docs/` 重复的长段下沉到单一事实源，只保留每次会话都必须知道的红线；先逐条映射再删，避免丢失踩坑约束 |
| P1 | 文档链接与新鲜度检查 | 待做 | 先人工核对；稳定后脚本化，避免索引比现实更旧 |
| P1 | 证据索引 | 待做 | 单个计划的证据已写入验收表；跨计划的总览和归档索引仍未做 |
| P2 | 仓库级通用 harness 模板 | 待做 | 第二个同类游戏接入后再抽公共层，避免过早抽象 |
| P2 | 定期清理 / 文档园丁 | 待做 | 清理过期计划、漂移文档和失效链接，可交给周期运行的 monitor |

## 按任务进入

| 任务 | 先读 | 验证入口 |
| --- | --- | --- |
| 新玩法 / 逻辑 | [workflow.md](workflow.md)、[UI 文档](../ui/README.md)、[设计文档](../design/) | [verification.md](verification.md) 的逻辑改动行 |
| 画面 / 动画 / 字体 / 资源 | [UI 文档](../ui/README.md)、[字体说明](../../assets-wechat/fonts/README.md) | verification 的画面/资源行；附截图或录像证据 |
| 微信构建 / 运行时 | [构建笔记](../wechat/cocos-wechat-build-notes.md)、[运行时审计](../wechat/wechat-runtime-notes.md) | verification 的微信行 |
| 发布 / 提审 | [发布手册](../wechat/release-runbook.md)、[待确认材料](../wechat/materials-request.md) | verification 的发布行；需用户明确指令 |
| 文档 / harness 维护 | 本页、AGENTS.md | verification 的文档行；核对内部链接 |

## 复制到下一个游戏

可直接复用的文件：

- `docs/harness/README.md`（替换项目适配和当前优先级）
- `docs/harness/workflow.md`
- `docs/harness/verification.md`（替换命令、平台和证据路径，保留验证原则与完成定义）
- `docs/plans/README.md`、`docs/plans/TEMPLATE.md`、`active/README.md`、`completed/README.md`

不要直接复制：

- Mimi 专属的 Cocos/微信踩坑、AppID、测试命令、素材尺寸和包体预算。
- 当前状态、待确认事项和历史证据。

接入顺序：

1. 在项目的 `AGENTS.md` 和 `README.md` 顶部放置 harness 入口。
2. 用分层表列出这个游戏的事实源。
3. 用模板写第一个任务计划，再开始实现。

## 维护规则

- 新踩坑：先修代码、测试或事实源文档，再更新 AGENTS/verification；不要只写在聊天里。
- 一个任务结束：计划里写清改动、验证命令、验收结论、证据、决策、未完成项和需要用户确认的事项。
- 本页只做地图；细节放 `workflow.md`、`verification.md` 和领域文档，避免多份重复说明。
- 计划完成后移到 `completed/`，`active/` 只保留正在进行的任务。
- 定期检查过期计划、失效链接和与代码不一致的事实源。

## 变更记录

- 2026-12-15 v1：建立 harness 分层、`workflow.md`、`verification.md`、`docs/plans/`；在工程 `AGENTS.md` 和 `README.md` 置顶入口。
- 2026-12-15 v1.1：补充 Director 用法、分批验收与验收包、验收表、并发与独占资源、偏差纠正、门禁例外；任务模板加入基线、用户验收点、并发字段、打回记录和 Director 验收结论。
