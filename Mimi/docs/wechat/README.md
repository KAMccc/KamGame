# 微信小游戏交付文档索引

更新：2026-12-15。工程：`E:\KamGame\Mimi`（Cocos Creator 3.8.8 + TypeScript，目标微信小游戏）。

| 文档 | 内容 | 状态 |
| --- | --- | --- |
| [migration-handoff.md](migration-handoff.md) | **交接文档**：Cocos 迁移已完成内容、架构/代码地图、明确边界（非原生重写等）、后续开发规则、真机与上线待办 | 后续会话先读 |
| [release-runbook.md](release-runbook.md) | 上线准备总流程：构建/测试/体验版/真机验收/提审发布清单/调试功能处理/标题与启动页缺口 | 当前执行依据 |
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

0.4.3 开发版使用 Cocos Creator 3.8.8，包含[庭院主界面](../ui/README.md)、9×9 棋盘、四种道具（猫爪锤九宫格）、满花胜利、[普通猫可读头像](../ui/cat-faces.md)、[消除手感升级](../ui/clear-feedback.md)、猫啃糖圆体、[暹罗 4–5 背景全幅覆盖](../ui/skill-backdrop.md)与[动画收招/待机缩放 P0](../ui/animation-continuity.md)。**主包 1.81 MiB / art 分包 8.64 MiB（22 张）/ 总包 10.46 MiB**（微信限制主包 ≤4 MiB、总包 ≤30 MiB）。浏览器 `npm test`（20 项 Node 用例，含字体覆盖、猫头像像素、锤九宫格与四猫 k=2/k=3 背景像素回归）、`npm run test:levels`、`npm run test:archive` 通过；微信开发者工具模拟器（390×844，基础库 3.18.2）完整回归 **0 失败**（118 项检查；四猫×20 招、9×9、道具、满花、下一波、待机打断、暂停、静音、安全区/胶囊、字体、WebAudio、无错误，逐招数据见 [性能报告](performance-report.md)）。**0.4.3 已于 2026-12-15 20:05 上传开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.4.3.json`）；二十关验证版与怪物原型未进微信包，仅本地/浏览器。真机体验与性能待用户确认；正式提审/公开发布尚未执行，需先完成 [materials-request.md](materials-request.md) 中的确认项。

**0.4.3 开发版详情**：在 0.4.2 基础上切换全游戏字体为猫啃糖圆体（74,020 B，280/280）、更新二十关验证版（仅浏览器）、修复[暹罗猫 4–5 重攻击背景全幅覆盖](../ui/skill-backdrop.md)并加入[动画收招/待机缩放 P0](../ui/animation-continuity.md)。构建 1.81 MiB 主包 / 8.64 MiB art / 10.46 MiB 总包，审计 22 项通过；微信完整回归 0 失败（报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`），主界面实拍见[证据](evidence/cat-faces/wechat-main.jpg)。未设置体验版、未提审、未公开发布。

## 已实测的关键工程问题（防止回归）

1. **Cocos Babel Set-spread**：`[...set]` 被编译为 `[].concat(set)`，微信端连通块长度恒 1，所有消除/攻击失效而浏览器正常。已改 `Array.from`，`tests/wechat-build.cjs` 守卫。
2. **UTF-8 BOM**：带 BOM 的 `art.meta`/JSON 会让 Creator 重置 bundle 配置或静默跳过资源。所有 JSON/meta 必须无 BOM。
3. **Cocos 重编码 PNG**：原始素材 27.53 MiB → 构建 38.18 MiB；现由构建后 `optimize-art` 替换为 B 方案（8.30 MiB 分包），源图不变。
4. **微信包白名单不含 WebP**：本地包只用 PNG/JPEG/TTF；WebP 仅适合远程 CDN。
5. **Canvas 2D 差异**：`c.filter` 不可靠（受击增亮失败时直接不闪，不用 `lighter`）；微信端强制 `Path2D` 回退；`wx.createOffscreenCanvas` 可能破坏 ImageAsset 原生图判定，保留 `wx.createCanvas()`。
6. **胶囊/安全区**：520×1024 内容整体 fit 到 safe area 且顶部避开胶囊；390×844 下内容 370.7×730 @ (9.6, 80)。
7. **字体**：手机无 KaiTi/STKaiti；当前使用 MaoKen TangYuan（猫啃糖圆体）子集（74,020 B，OFL 1.1）经 `wx.loadFont('fonts/mimi.ttf')` 加载，280 字符全覆盖（脚本字符 + 烘焙图集文字 乱、锤、消、列、胜、利）；源字体缺的 `·` `½` `−` 从 LXGW 子集合并，构建随包复制两份 OFL 许可。浏览器预览/二十关页内嵌同一子集，庭院图集 `garden.png` 图内文字同步（`tools/font-coverage.cjs` 现在会扫描 `docs/ui/concepts` 里的烘焙文案）；详见 [assets-wechat/fonts/README.md](../../assets-wechat/fonts/README.md)。
8. **启动性能/首屏**：Cocos 插屏已关闭；加载页显示 art 分包下载进度；`bootMs` 记录在诊断里。
9. **调试接口隔离**：`envVersion=release` 时 `createGame({dev:false})` 不返回 `inspect/debug/key`，FourPaws 不暴露 `__MIMI__`、不轮询测试命令。
