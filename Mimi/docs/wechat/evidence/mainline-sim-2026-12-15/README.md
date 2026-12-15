# 0.5.0 主线与完整微信模拟器回归证据（2026-12-15 补测）

发布时按“速度优先”只做了主流程冒烟。发布后补跑了两组模拟器回归，均使用 0.5.0 源码的本地构建（27 张素材、字体 404/404、111,840 B；主包 1.89 MiB / art 9.26 MiB / 总包 11.15 MiB）。上传包与本地补测构建的玩家可见逻辑一致；差异仅在测试用诊断字段、关卡重置命令和 10+ 定格保持时长等开发通道。

## 主线专项 `npm run test:wechat -- --garden-only`

- **30 项检查，0 失败**，2 条截图缓存警告；报告 [report-campaign.json](report-campaign.json)；控制台日志保留在 `outputs/Mimi/logs/wechat-test-garden-only-final.log`（本地，不入库）。
- 覆盖：首页入口轻提示与双猫反应、关卡选择打开、未解锁关不可进、Play 进入第 1 关（15 步、四道具 3/3/2/2）、猫爪锤开箱并耗 1 步、重新打乱保留棋子多重集并耗 1 步、消一行耗 1 步、真实触摸沿验证路线通关、结算文案（关卡胜利 / 第 1 关 / 拆除纸箱 7 / 7 / 剩余 10 步）、解锁进度 2、4 秒自动下一关、进度写入 `mimi.levels`、暂停/继续、暂停卡回小院后从保存的第 2 关重开、无运行时错误、模拟器 console 无 error。
- 截图 `01-home.jpg`、`02-level1.jpg`、`03-paused.jpg` 来自 21:32 同构建的主线专项运行（[report-campaign-fresh.json](report-campaign-fresh.json)）；21:52 复跑的报告是 [report-campaign.json](report-campaign.json)。复跑中 `battle-start` 和 `paused` 被 DevTools 截图桥缓存为上一帧，因此使用更早一次的新鲜画面，功能结论以复跑报告为准。

## 完整 `npm run test:wechat`

- **121 项检查，0 失败**，3 条截图缓存警告；报告 [report-full.json](report-full.json)；控制台日志保留在 `outputs/Mimi/logs/wechat-test-full-final.log`（本地，不入库）。
- 覆盖：四猫×五招共 20 招真实触摸（伤害、命中时序、每招性能）、4 个 10+ 定格状态、回棋盘恢复、正常触摸攻击、待机休憩与打断、暂停/继续、暂停卡回小院、静音与持久化、声音恢复、WebAudio 创建、无运行时错误、console 无 error。
- 性能：20 招 **51–56 FPS**，最慢单帧为 `喵喵发球` 107 ms（`巨熊抱抱` 95 ms）；每招 1 个长帧仍是已知现象，真机数据未采集。
- 截图：`04-full-battle-start.jpg`（主线第 1 关起始盘）、`05-full-paused.jpg`、`06-final-board.jpg` 为新鲜画面。`ultimate-live-1..4` 被截图桥缓存为同一帧；4 个 10+ 定格状态本身均由 `captured` 检查通过，截图不能作为四张不同的终极画面证据。
- 主线专项与完整回归合计覆盖 0.5.0 的小院、20 关主线、四道具、结算、解锁/存档/自动下一关，以及预览与普通战斗；两组运行中 `mimi.errors` 均为空、console 无 error。

## 仍未完成

- 真机性能、发热、内存与手感验收。
- 主线后 19 关的微信逐关通关（浏览器已覆盖 20 条路线；微信用第 1 关真实路线覆盖主线闭环，第 2 关只验证自动进入）。
- 截图缓存警告不是玩法/运行时错误；DevTools 截图桥下次若恢复，可重拍四张不同的 10+ 定格。
