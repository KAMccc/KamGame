# 微信开发者工具模拟器自动化回归报告

更新：2026-12-14。脚本：[tools/wechat-test.cjs](../../tools/wechat-test.cjs)；命令：`npm run test:wechat`（约 6–8 分钟）。
最终报告：`outputs/Mimi/wechat-test/report-latest.json`；截图：`outputs/Mimi/wechat-test/screens/`；归档副本：[evidence/wechat-sim/](evidence/wechat-sim/)。

## 1. 结果摘要

- 环境：微信开发者工具 **2.02.2608070**，基础库 **3.18.2**，iPhone 12/13 (Pro) 模拟器 **390×844**，Windows 桌面宿主；`develop` 环境（`envVersion=develop`），已登录账号「郑珂」。
- **最终轮（2026-12-14 23:03–23:09）**：**84/84 项检查通过，0 失败**（`report-2026-12-14T15-03-31-534Z.json`，归档 [evidence/wechat-sim/simulator-report-latest.json](evidence/wechat-sim/simulator-report-latest.json)，日志 [wechat-test-14.log](evidence/wechat-sim/wechat-test-14.log)）。此前 13 轮的失败均为测试脚本采样/断言问题（见 §4），不是玩法缺陷；每轮都以真实触摸复跑 20 招并核对伤害。
- **真实触摸**完成四猫切换、4×5=20 招、10+ 全屏终极、普通棋盘消除、待机打断、暂停/恢复、静音/恢复；**20/20 招全部启动且命中数/伤害/HP 与 `Catalog` 完全一致**。
- **性能（模拟器宿主，非真机）**：20 招 **57–58 FPS**，平均帧间隔 17.2–17.4ms，`tick` 0–0.02ms，`render` 0.46–0.77ms，`uploadData` 0.18–0.33ms，最大帧 19–22ms，>33.4ms 长帧 **0**；本轮最慢 星河神爪（max 21ms），最低 FPS 破空重扑（57）。详见 [performance-report.md](performance-report.md)。
- 字体 `MimiKaiSubset` 加载成功、字重 normal；安全区/胶囊避让正确（390×844：内容 370.7×730 @ (9.6, 80)）；WebAudio 创建成功且 running；`mimi.errors` 为空、console 无 error。
- 截图 7 张：首页、四猫终极实拍（4 张）、暂停、回到棋盘；归档在 `docs/wechat/evidence/wechat-sim/`。
- **真机未测**（见 §6）；开发体验版 **0.2.0 已上传成功**（2026-12-15 10:30），预览已推送/二维码已生成，待用户真机反馈。

## 2. 覆盖矩阵（对应用户提出的 12 项验收）

| # | 验收项 | 结果 | 证据/说明 |
| --- | --- | --- | --- |
| 1 | 四只猫切换正确；20 套攻击完整；4 个 10+ 全屏终极；无黑屏/特效缺失/角色穿帮 | ✅ 模拟器 | 20 招逐一点击触发，`attack.k/cat/hits` 断言；4 张终极实拍（橘猫压顶、星河神爪、超级世界波、巨熊抱抱）；未见黑屏/缺特效；布偶猫巨熊/梦境游行实拍见截图；真机观感待确认 |
| 2 | 伤害数字与命中帧同步；3/10/14/18/24 | ✅ 模拟器 | 每招结束校验 `hp = 36 - damage`，20/20 通过；命中数 `[1,1,3,2,1] / [1,1,3,4,1] ×3` 全匹配；浏览器 `tests/game.cjs` 140 项覆盖命中时刻 |
| 3 | 随机待机/尾巴；待机点击立即出击并打断 | ✅ 模拟器 + 浏览器 | 模拟器捕获随机待机（`rest.which>=0`），待机中真实触摸 → 立即 `attack` 且 `rest.which=-1`；待机动画/尾巴浏览器逐像素与 48 次/32 次打断测试通过；脚本对短待机窗口较敏感，以 `waitRest` Promise 采样 + 重试；独立探针 `outputs/Mimi/probe-rest.cjs` 亦复现成功 |
| 4 | 刘海/胶囊不遮挡；不同比例点击正确 | ✅ 布局单测 8 种 + 模拟器 1 种 | `tests/layout.cjs` 8/8（iPhone SE、12/13、14 Pro Max、Android 360/412、iPad、桌面）；模拟器 390×844 内容避开胶囊；**Android/真机不同 `screenTop` 待确认** |
| 5 | 音效正常；静音切换并重启保持；切后台/来电恢复 | 🟡 部分 | WebAudio `created=true/running`；静音切换 + `mimi.sound=false` 持久化已验证；**听感、iOS 静音键、切后台/来电中断恢复未在模拟器验证** |
| 6 | 暂停/继续；切后台回来不跳帧/不卡死 | 🟡 部分 | 暂停→截图→点击继续通过；切后台 `onHide` 跳过 tick/render/upload、`onShow` 恢复布局/音频（代码+浏览器单测）；**真实切后台/来电未在模拟器自动化** |
| 7 | 连续多局、内存/崩溃 | 🟡 部分 | 模拟器整轮 20 招 + 待机 + 暂停 + 静音无异常/错误；`onMemoryWarning` 已接 `wx.triggerGC`+日志；**内存 RSS/长时间稳定性未测** |
| 8 | 真机 FPS/上传耗时/内存 | ❌ 待用户 | 模拟器与桌面数据见性能报告；真机需扫码体验版/预览后配合读取 `mimi.diag` |
| 9 | 字体无缺字/风格一致 | ✅ 模拟器 + 字体单测 | `mimi.diag.font` 含 `MimiKaiSubset`；274/274 字符覆盖；截图中文正常 |
| 10 | 版本更新提示与冷启动进度 | 🟡 代码/部分 | 加载页显示 art 分包进度（`onFileProgress`）；`wx.getUpdateManager` 已接入，空闲时提示；**模拟器无新版本可触发** |
| 11 | 弱网/分包下载失败提示重试 | ❌ 未验证 | art 分包 8.3 MiB 首次下载；失败会进错误日志并显示加载失败提示（需真机弱网验证） |
| 12 | 隐私/合规：无隐私 API/广告/登录/支付；本地仅设置+错误日志 | ✅ 代码审计 | 无相关 API；隐私钩子已注册；本地仅 `mimi.sound`、错误日志与开发/体验诊断；release 不暴露诊断与命令桥 |

说明：✅=本轮实测通过；🟡=部分验证（代码/浏览器/模拟器可测部分通过，真机或不可自动化项未测）；❌=未测/待用户配合。没有把未测项写成通过。

## 3. 自动化流程

`npm run test:wechat`：
1. 检查微信开发者工具登录；关闭旧窗口，清空旧存储，重新打开 `build/wechatgame`（冷启动约 20–30s；等 `mimi.diag` 就绪）。
2. 读取 `mimi.diag`：字体/字重/env/布局/安全区/屏幕尺寸断言。
3. 真实触摸「招式预览」；再依次触摸 4 个猫按钮 × 5 个档位，共 20 招；每招前 `resetPerf`，断言 `attack.k/cat/hits`，等待结束并断言 HP；记录每招 `perf`。
4. 4 个 10+ 终极额外在攻击中段抓图（不等待诊断往返，避免 2.2–2.5s 招式已结束）。
5. 回到棋盘；`init free` 稳定棋盘；真实触摸普通消除；断言立即出击并等结束。
6. `init free` 后等随机待机（Promise 轮询 storage）；待机中触摸有效块；断言立即出击且待机被打断。
7. 暂停/截图/继续；静音/取消静音并检查 `mimi.sound`；检查音频状态；检查 `mimi.errors` 与 console。
8. 报告写入 `outputs/Mimi/wechat-test/report-*.json` 与 `report-latest.json`。

## 4. 问题与修复记录

| 问题 | 现象/根因 | 处理 |
| --- | --- | --- |
| **Cocos Babel Set-spread（严重）** | `Board.ts` 的 `[...set]` 被 Babel 编译为 `[].concat(set)`，微信端 `group()` 恒返回长度 1 → 全部消除/攻击失效；浏览器 esbuild 正常，原有测试全绿 | 改 `Array.from(s)`；`tests/wechat-build.cjs` 静态守卫 `new Set([t]) ... return Array.from(o)`；微信模拟器 20 招真实触摸回归 |
| 冷启动自动化失败 | 打开项目后约 20–30s 才加载完成；过早 `automation_evaluate` 会超时；首次触摸在加载中会丢失 | 测试等待 `mimi.diag` 就绪（最长 90s）；首触重试；文档记录 |
| 命令/参数被 cmd 引号破坏 | 经 `cmd.exe` 传 JS 函数源时双引号被剥掉（`mimi is not defined`） | 统一经 PowerShell + 环境变量 JSON 传参（`tools/wechat-cli.cjs`），JS 源使用单引号/字面量 |
| 诊断 board 滞后 | 攻击后 `mimi.diag.state.board` 可能在补充/refill 前；测试按旧 board 选点导致 `start.group len 1`（玩法本身正常，trace 的 `start.begin.b` 是当前值） | 待机/普通点击测试前 `init free` 取稳定棋盘；`inspect` 命令返回当前 `extra.board`；`click`/`start.begin` trace 记录 board+seed；已在 AGENTS 写明 |
| 待机窗口采样丢失 | 随机待机仅 1.37–1.78s；`automation_evaluate` 往返 + diag 1.5s 发布容易错过；把周期一律改 500ms 又会让短招在 CLI 往返前从 diag 消失 | 仅当 `resting()` 为真时 diag 每 250ms 发布，其余 1500ms；测试用单次 `evaluate` Promise 每 50ms 轮询并即时触摸 |
| 待机打断断言误报 | 攻击开始时 `rests.update()` 早退，`rest.which` 可保持旧值到攻击结束才 reset；测试曾要求 350ms 后即 `-1` | 断言改为「待机中触摸 → 立即出现 attack 且 restBefore.which≥0」；不再要求攻击中 rest 立刻清零（攻击期间不绘制待机，结束才 reset） |
| 静音持久化误报 | `wx.getStorageSync('mimi.sound')||null` 把 `false` 变成 `null` | 测试 `storageGet` 保留 `false`；断言 `mimi.sound === false` 通过 |
| `mimi.trace` storage 只保留首条 | 模拟器里重复写数组表现异常 | 以 `mimi.diag.trace`（内存最近 10 条）为准；已在 AGENTS 注明 |
| 布偶猫/终极截图时机 | 先等 diag 再截图会错过 2.2–2.5s 终极；测试补拍轮在连续操作后曾误落回棋盘模式 | 单独快照轮：触摸后 260ms 截图；补拍前检查 `showing`，必要时重新进入预览；最终 02–05 为同构建独立补拍（见 §5） |
| Cocos 插屏/黑屏 | 默认 Cocos splash 几秒遮挡、增加启动时间 | `useSplashScreen:false`；加载页显示 art 分包进度 |
| 首包体积/构建膨胀 | Cocos 重编码 PNG 27.5→38.2MiB；主包超限 | 引擎裁剪 + `art` 分包 + 构建后 B 方案压缩：1.83/8.30/10.13 MiB |

## 5. 截图与证据

最终截图（`outputs/Mimi/wechat-test/screens/`，并复制到 `docs/wechat/evidence/wechat-sim/`；`02–05` 四张终极实拍在自动测试后用同一构建单独补拍，脚本补拍轮已加 `showing` 检查）：
- `01-home.jpg`：首屏（第 1 波 60/60、21 张压缩图、楷体字、胶囊避让）。
- `02-ultimate-live-1.jpg`：橘猫 大橘压顶（全屏）。
- `03-ultimate-live-2.jpg`：暹罗猫 星河神爪（-24 命中帧）。
- `04-ultimate-live-3.jpg`：奶牛猫 超级世界波（全屏）。
- `05-ultimate-live-4.jpg`：布偶猫 巨熊抱抱（全屏；熊+猫、丝带/云层正常）。
- `06-paused.jpg`：暂停遮罩。
- `07-final-board.jpg`：测试结束回到棋盘。

其他：`outputs/Mimi/wechat-test/report-*.json`、`outputs/Mimi/logs/wechat-test-*.log`、`outputs/Mimi/logs/wechat-build-*.log`、`outputs/Mimi/reports/build-latest.json`、`outputs/Mimi/wechat-test/report-latest.json`。构建审计：`tests/wechat-build.cjs` 全部通过（主包 1.83 MiB / 总包 10.13 MiB）。

## 6. 未在模拟器验证 / 待真机

- 真机 FPS/上传/渲染/内存/发热；不同真机比例/刘海/Android `screenTop`；iOS 静音键与音频中断、来电/切后台恢复；真实触感/音效听感；弱网分包下载；更新提示真实触发；长时间多局稳定性与 `onMemoryWarning`。
- 这些项不能由模拟器数据替代；真机验收清单与采集方式见 [release-runbook.md](release-runbook.md) §5、[performance-report.md](performance-report.md) §6。
