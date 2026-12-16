# 微信小游戏交付文档索引

更新：2026-12-15。工程：`E:\KamGame\Mimi`（Cocos Creator 3.8.8 + TypeScript，目标微信小游戏）。

| 文档 | 内容 | 状态 |
| --- | --- | --- |
| [migration-handoff.md](migration-handoff.md) | **交接文档**：Cocos 迁移已完成内容、架构/代码地图、明确边界（非原生重写等）、后续开发规则、真机与上线待办 | 后续会话先读 |
| [release-runbook.md](release-runbook.md) | 上线准备总流程：构建/测试/体验版/真机验收/提审发布清单/调试功能处理/标题与启动页缺口 | 当前执行依据 |
| [build-variants.md](build-variants.md) | 构建期发布开关：开发/体验构建（诊断开启）与提审/发布构建（诊断关闭）的命令、产物、原理、证据与未验证项 | 2026-12-16 已实装并验证 |
| [performance-report.md](performance-report.md) | 浏览器/开发者工具模拟器/真机三层性能数据与评估；Canvas 2D+动态纹理结论与降级方案 | 模拟器与浏览器已实测；真机待用户扫码 |
| [wechat-test-report.md](wechat-test-report.md) | 微信模拟器自动化回归结果、覆盖矩阵、问题与修复、证据路径 | 已运行 |
| [asset-pipeline.md](asset-pipeline.md) | 素材压缩方案 A/B/C/WebP 实测、质量指标、分包预算、工具与复现命令（0.4.0 共 22 张，含庭院图集） | 采用 B 方案 |
| [compliance-and-release.md](compliance-and-release.md) | 2026-12 微信小游戏官方规则：包体、备案、类目/主体、版号/软著、隐私、审核、发布流程（含官方链接与日期） | 法规研究 |
| [materials-request.md](materials-request.md) | 需用户提供/确认的 P0/P1/P2 清单、回复模板；AppID/名称/主体/备案/资质等 | **待用户确认** |
| [release-assets-and-copy-drafts.md](release-assets-and-copy-drafts.md) | 图标/截图规格、简介与内容介绍草案、自审报告草案、拍摄脚本 | 草案，待用户定稿 |
| [debug-features-release-plan.md](debug-features-release-plan.md) | 自由试玩/招式预览/慢放/连播的产品化与正式版隔离建议 | 建议 |
| [cocos-wechat-build-notes.md](cocos-wechat-build-notes.md) | Cocos 3.8.8 CLI/引擎裁剪/Bundle 分包/动态纹理/ImageAsset 源码级笔记与踩坑 | 已验证 |
| [wechat-runtime-notes.md](wechat-runtime-notes.md) | 微信运行时兼容审计：Canvas 2D/音频/生命周期/安全区/性能/字体/API 基础库 | 已验证并落地 |
| [evidence/](evidence/) | 测试截图、性能 JSON、素材并排图、字体样张、浏览器预览截图 | 保留本地证据 |

## 一句话现状

0.5.0 开发版使用 Cocos Creator 3.8.8，包含[小院首页](../ui/home/README.md)、[20 关主线](../design/garden-levels.md)（逐关解锁、当前关存档、关卡选择、4 秒自动下一关与结算回小院）、[胜利结算弹窗](../ui/victory.md)，并保留庭院波次预览与四种道具。**主包 1.89 MiB / art 分包 9.26 MiB（27 张）/ 总包 11.15 MiB**（微信限制主包 ≤4 MiB、总包 ≤30 MiB）；字体子集 404/404、111,840 B。发布时按用户“速度优先”只做了 `npm run typecheck`、主线浏览器冒烟与 `npm run release:wechat` 构建审计；发布后已补测：`npm test`、`test:levels`、`test:archive` 全过，微信主线专项 30 项 0 失败、完整模拟器 121 项 0 失败（仅有截图缓存警告，详见[微信测试报告](wechat-test-report.md)与[证据](evidence/mainline-sim-2026-12-15/README.md)）。**0.5.0 已于 2026-12-15 21:18 上传开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.5.0.json`）；未设置体验版、未提审、未公开发布。真机体验与性能、正式提审材料仍需用户确认。
