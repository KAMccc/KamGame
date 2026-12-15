# 主线 20 关接入与发布（已完成）

## 结果

- 小院主按钮接入 20 关主线；新增 `LevelProgress.ts` 和共享 `LevelView.ts`，主线支持逐关解锁、当前关存档、首页动态关号、20 关选择（仅已解锁可进）、通关后 4 秒自动下一关/按钮下一关、暂停和结算回小院。
- 波次模式与旧自由切关关卡页保留为开发预览；新增 `levelPieces` 图集后共 27 张素材，字体子集扩到 404/404（111,840 B）。
- 版本提升到 **0.5.0**；`npm run release:wechat` 通过：主包 1.89 MiB / art 9.26 MiB（27 张）/ 总包 11.15 MiB。
- 本轮按用户“速度优先、不要做过多验证”要求，只跑 `npm run typecheck`、主线浏览器冒烟（首页→第 1 关→通关进度 2→自动下一关→暂停回小院→关卡选择→第 2 关）和构建审计；**未重跑**完整 `npm test`、`test:levels`、`test:archive` 或完整微信模拟器。
- 微信开发版 0.5.0 上传成功（管理员确认，`outputs/Mimi/upload/upload-0.5.0.json`）；GitHub 源码同步由同一交付的发布提交推送，实际提交号记录在仓库 `git log` 和交付说明中。

## 边界与遗留

- 无体力/经济/商店/衣橱/礼盒/猫咪养成存档；关卡进度是唯一新增本地存档，无云同步。
- 真机未验收；未设置体验版、未提审、未公开发布。

## 发布后补测（2026-12-15 21:32–22:01）

- 0.5.0 发布提交：`660151b Release Mimi 0.5.0: 20-level campaign mainline`，已推送 `KAMccc/KamGame` `main`。
- 浏览器：`npm test` 全过；`npm run test:levels`（40 项规则/进度 + 20 条真实触摸路线）全过；`npm run test:archive` 29/29；`npm run art:verify` 27 张通过（仅有 alpha 量化警告）。
- 微信主线专项 `npm run test:wechat -- --garden-only`：30 项 0 失败、2 条截图缓存警告；覆盖首页→选关/锁关→第 1 关四道具→真实路线通关→结算→解锁/自动下一关→存档→暂停回小院→重进当前关。
- 微信完整 `npm run test:wechat`：121 项 0 失败、3 条截图缓存警告；四猫×20 招 51–56 FPS，最慢单帧 107 ms。证据见 [mainline-sim-2026-12-15](../../wechat/evidence/mainline-sim-2026-12-15/README.md)，报告见 [wechat-test-report.md](../../wechat/wechat-test-report.md)。
- 补测只加固了开发/测试通道（关卡重置命令、10+ 定格保持时长、诊断字段、模拟器测试容错）；玩家可见逻辑与已上传 0.5.0 一致，未重新上传。真机性能/手感与后 19 关的微信逐关通关仍待验收。
