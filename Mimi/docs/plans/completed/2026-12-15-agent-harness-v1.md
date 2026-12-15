# Agent Harness v1

- 状态：completed
- 日期：2026-12-15
- Owner（Lead）：DeepSeek Harness 主会话
- Verifier：文档自检 + 相对链接检查；无代码或资源改动
- 关联文档 / 版本：AGENTS.md、README.md、docs/harness/、docs/plans/
- 背景上下文（相关文件、已确认决策、上次验证）：既有 AGENTS.md/README.md 承载协作规则与近期交接；docs/ui、docs/wechat 是领域事实源；本次借用会话中 OpenAI/Anthropic 的 harness 实践整理分层。
- 玩家可见结果：游戏内无变化；后续任务有了统一的 harness 入口、协作流程、验证矩阵和任务卡模板。
- 交付物 / 输出格式：Markdown 文档；在 AGENTS.md/README.md 顶部置顶入口；一份 completed 示例计划。
- 参考 / 非目标：
  - 参考：OpenAI Harness engineering 与 Anthropic Harness design 的实践及本次会话结论。
  - 非目标：不改玩法、美术、动画、构建、测试或平台配置；不删除 AGENTS.md 中已有约束；不提交、推送、上传或发布。
- 约束：只改 `E:\KamGame\Mimi`；保留其他会话的未提交文件；文档只做地图和规则，不复制大段平台正文。
- 硬验收（可自动或可观察）：
  - 从工程 AGENTS.md 和 README.md 顶部可进入 docs/harness/README.md。
  - workflow.md、verification.md、docs/plans/ 结构存在，新增相对链接可解析。
  - 非平凡任务有可复制的任务卡/执行计划模板。
  - 没有源码、资源或构建配置改动。
- 软验收（手感/观感 rubric；人工判断）：入口清晰，后续 agent 能从地图找到角色、流程、验证和证据；不把许愿式流程当默认。
- 证据（命令结果、截图、录像、指标）：相对链接检查结果；文件清单见交接摘要。
- 边界（owner、可写路径、依赖、禁止修改）：新增 `docs/harness/`、`docs/plans/`；只改 `AGENTS.md` 与 `README.md` 顶部入口；不改其他工程。
- 迭代上限 / 时间预算：1 轮文档改动；不启动游戏测试。
- 停止与升级条件：发现需要改源码/资源或与现有事实源冲突时停下来，不为“整理 harness”顺手改玩法。

## Definition of Ready

- [x] 目标可观察：入口、分层、流程、矩阵和模板可检查
- [x] 验收可判定：文件存在、链接可解析、无源码改动
- [x] 边界与依赖清楚：只改 Mimi 文档与两个入口文件
- [x] 有 owner
- [x] 需要用户决定的未知项已列出：AGENTS.md 正式瘦身列为 P1，不在本轮删除

## 任务与进度

- [x] 调研 / Explorer：审计 AGENTS.md、README.md、docs/ui、docs/wechat、package scripts 和现有验证入口。
- [x] 实现 / Builder：新增 harness 地图、工作流、验证矩阵、计划目录；置顶入口。
- [x] 验证 / Verifier：检查相对链接；确认没有改动游戏源码、资源、测试或构建配置。
- [x] 文档与交付：本计划、变更清单和下一步优先级。

## 决策日志

- 2026-12-15：先新增分层入口和流程，不立即删除 AGENTS.md 长段。原因：现有长段承载已踩坑约束，需要逐条映射到领域事实源后再迁移；直接删会丢上下文。后续列为 P1。
- 2026-12-15：计划目录采用 `active/` 与 `completed/`，并保留一份 completed 计划作示例。原因：任务状态可直接通过目录判断，示例可降低模板学习成本。
- 2026-12-15：workflow 保持项目无关；verification 作为 Mimi 适配实例。原因：后续游戏复制时只替换命令、平台和证据路径。

## 验证记录

- 命令：临时 Python 脚本解析新增/修改的 Markdown 文件（docs/harness、docs/plans、AGENTS.md、README.md），检查相对链接目标是否存在。
- 结果：2026-12-15 快照中，Mimi 的 AGENTS.md、README.md 与 `docs/**/*.md` 共 51 个 Markdown 文件、874 个相对链接，0 个失效（忽略以盘符开头的绝对路径）；本次新增与修改的链接均在其中。
- 证据路径：本计划“交接摘要”列出的新增文件清单。
- 未验证 / 限制：未运行 `npm test`、`test:archive`、`test:build` 或 `test:wechat`。原因：本次只改文档和入口链接，没有源码、资源、测试或构建配置变更；按 verification.md 的“纯文档”行处理。

## 交接摘要

- 改动：
  - 新增 `docs/harness/README.md`、`workflow.md`、`verification.md`。
  - 新增 `docs/plans/README.md`、`TEMPLATE.md`、`active/README.md`、`completed/README.md` 和本计划。
  - 在 `AGENTS.md`、`README.md` 顶部加入 harness 入口。
- 验证：文档相对链接检查 0 失效；确认没有改动游戏源码、资源、测试或构建配置；未运行游戏门禁，原因见“验证记录”。
- 证据：相对链接检查输出；无源码/资源改动。
- 决策：先建立入口、流程、验证矩阵和计划目录；AGENTS 正文瘦身放到 P1，避免丢失现有踩坑约束。
- 未完成 / 风险：AGENTS.md 仍包含与 docs 重叠的长段，后续需要逐条迁移；文档链接检查尚未脚本化；证据索引规则尚未强制执行。
- 需要用户确认：无。默认本地，未提交、推送、上传或发布。
