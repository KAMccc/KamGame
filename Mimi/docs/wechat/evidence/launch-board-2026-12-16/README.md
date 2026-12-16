# 独立启动页「奶油棋盘」验证证据 · 2026-12-16

本地实现与验证；**未上传、未提审、未发布、未推送 GitHub，未做真机验证**。
设计定稿、实现与限制见 [启动页说明](../../../ui/launch-board.md) · [交接文档](../../../ui/launch-board-handoff.md) · [施工计划](../../../plans/active/2026-12-16-launch-board.md)。

## 1. 设计 vs 实际运行

左为交接定稿（`preview/launch-board-approved/reference/`），右为浏览器主线真实运行截图（`preview/FourPaws.html`，390×844 逻辑画布；对比图由工具合成，非运行时素材）。

| 对照 | 文件 | 说明 |
| --- | --- | --- |
| 常态 · 390×844 | [compare/compare-844.png](compare/compare-844.png) | 设计 `board-844.png` vs 实机 `launch-844.png` |
| 按下态 · 390×844 | [compare/compare-pressed.png](compare/compare-pressed.png) | 设计 `Board-Pressed.png` vs 实机按下态（CDP 真实触摸保持） |
| 短屏 · 390×693 | [compare/compare-693.png](compare/compare-693.png) | 9:16；标题/四猫/金鱼/木牌/忠告/8+ 全部可见 |
| 长屏 · 390×910 | [compare/compare-910.png](compare/compare-910.png) | 9:21；纵向留白按交接公式展开，忠告仍在底部安全区 |

常态与按下态使用同一套分层素材：背景、标题、四猫、金鱼、木牌双态、官方 CADPA 8+ 为独立 PNG；忠告与 8+ 弹窗为原生 Label/原生节点。**未使用整屏参考图叠热区**。

目检与几何核对结论：标题/四猫/金鱼/木牌/8+ 分层位置、尺寸与定稿一致（设计对比各层最佳位移均为 (0,0)）；忠告正文的可见墨迹相对定稿整体左移约 1–3 px、纵向 ±1 px，弹窗标题/关闭文字约 1 px 级差异，来源是 Canvas/TTF 字形与定稿渲染的字宽/基线差（字号、行高与交接几何值保持）。未用无法由仓库脚本复现的像素均值作为验收依据；如需像素级复算，应以 `preview/launch/launch-844.png` 与定稿 `board-844.png` 为输入。另：Canvas 弹窗遮罩为暖棕 `rgba(40,24,13,.62)`，原生 `ModalDim` 为黑色 alpha 158（与现有小院弹窗同源），跨端遮罩色调不同；属非阻塞视觉偏差。

## 2. 浏览器实机画面

`browser/profiles/` 为 `tests/launch.cjs --shots` 在同一次浏览器主线运行中采集的实机画面（Playwright + 真实 CDP 触摸，`mimi.render()` 后截图）。截图使用 `preview/FourPaws.html#studio`（关闭 rAF、每步显式 `mimi.render()`；Canvas 主线绘制、布局与输入路径不变），以避免动画帧竞态；`tests/home.cjs`、`progression.cjs`、`audio-browser.cjs` 等回归则走真实入口页面（非 `#studio`）并同样先经过启动页点击。

| 状态 | 390×844 | 390×693 | 390×910 | 320×568 | 430×932 | 其他 |
| --- | --- | --- | --- | --- | --- | --- |
| 启动页常态 | [launch-844.png](browser/profiles/launch-844.png) | [launch-390x693.png](browser/profiles/launch-390x693.png) | [launch-390x910.png](browser/profiles/launch-390x910.png) | [launch-320x568.png](browser/profiles/launch-320x568.png) | [launch-430x932.png](browser/profiles/launch-430x932.png) | 360×640、375×667 同目录 |
| 按下态 | [pressed-844.png](browser/profiles/pressed-844.png) | — | — | — | — | 按住木牌时换 `launch_button_down.png`，无额外缩放/位移 |
| 8+ 适龄说明弹窗 | [modal-844.png](browser/profiles/modal-844.png) | — | — | [modal-320x568.png](browser/profiles/modal-320x568.png) | [modal-430x932.png](browser/profiles/modal-430x932.png) | 面板/关闭钮/遮罩，独占输入 |
| 点击后小院 | [home-844.png](browser/profiles/home-844.png) | [home-390x693.png](browser/profiles/home-390x693.png) | [home-390x910.png](browser/profiles/home-390x910.png) | [home-320x568.png](browser/profiles/home-320x568.png) | [home-430x932.png](browser/profiles/home-430x932.png) | 首次点击只进小院，不进战斗 |

- 交互自动化：`node tests/launch.cjs --shots` 通过 11 组静态检查 + 7 个屏型的真实触摸流程（首屏静默、空白/标题/四猫/金鱼无动作、8+ 反复开关与独占输入、按下/移出/取消/多指、快速双击被 320ms 输入窗拦住、进度与静音跨 reload 保留、暂停/胜利返回不回启动页、后台/resize 取消按压但弹窗保留、长短屏安全区）。本轮最终日志 `outputs/Mimi/logs/launch-final-evidence.log`；刷新后的画面在 `preview/launch/`，并复制到本目录 `browser/profiles/` 与 `compare/`。
- 小院与战斗回归（当前树重跑）：`npm test`、`npm run test:levels`、`npm run test:archive`、`npm run test:audio` 全部通过；`tests/home.cjs`、`tests/progression.cjs`、`tests/audio-browser.cjs` 均真实经过启动页「开始游戏」后保留原断言。日志 `outputs/Mimi/logs/launch-final-npm-test.log`、`launch-final-levels.log`、`launch-final-archive.log`、`launch-final-audio.log`。

## 3. 微信开发者工具模拟器

环境：微信开发者工具 2.02.2608070，基础库 3.18.2，iPhone 12/13（390×844）模拟器，`envVersion=develop`；**模拟器，不是真机**。截图为平台模拟器画面，含平台自带状态/胶囊区域，非设计稿。

| 画面 | 文件 |
| --- | --- |
| 启动页常态（首屏） | [wechat/01-launch.jpg](wechat/01-launch.jpg) |
| 8+ 适龄说明弹窗 | [wechat/02-launch-rating.jpg](wechat/02-launch-rating.jpg) |
| 木牌按下态（真实触摸保持） | [wechat/03-launch-pressed.jpg](wechat/03-launch-pressed.jpg) |
| 点击「开始游戏」后的小院 | [wechat/04-home-after-launch.jpg](wechat/04-home-after-launch.jpg) |
| 原主线暂停 / 最终棋盘 | [wechat/12-paused.jpg](wechat/12-paused.jpg) · [wechat/13-final-board.jpg](wechat/13-final-board.jpg) |

- 冷启动第一张可交互画面为启动页；未触摸时 `track='' / plays=0 / created=false`，点空白或 8+ 不启动小院/战斗音乐；8+ 弹窗打开时音频仍静默。
- 真实触摸：8+ 打开、面板内点击不关闭也不开始、关闭钮回启动页、可反复开关；木牌按下换图、移出恢复常态、移出后抬起仍停留在启动页；真实点开始进入 home（`levelIndex=null`，非 battle），首次进入只调用一次 home 音乐且无 `close` 提示音。模拟器胶囊（top 44 / bottom 76）与安全区（`y0=47, bottom=810`）下 8+/标题/木牌/忠告均在屏内且不压胶囊。
- 全量 `npm run test:wechat`：**162 项检查、0 失败、5 个截图缓存警告**（DevTools 截图桥重复旧帧，非逻辑失败），13 张截图，20 招全部命中；采样 **50–56 FPS**，最慢招 `火轮三撞` 最大帧 112 ms / p95 19 ms；`bootMs=1616 ms`；无运行错误、无控制台 error。报告副本 [wechat/report.json](wechat/report.json)，日志 `outputs/Mimi/logs/launch-wechat-full.log`。覆盖了启动页、8+、进 home、首页清理、主线、四道具、暂停/回院、20 招、静音、字体、音频、布局与空闲待机；后台/失焦与 resize 的回启动页/弹窗保留由浏览器与 host 用例覆盖（模拟器自动化未做 hide/show、resize）。
- 原主线战役（关卡 1 工具/路线/胜利/解锁/自动下一关/暂停回院）由共享构建上的 `--garden-only` 覆盖（并行首页清理会话执行，同一 build-2 与同一 `wechat-test.cjs`）：**51 项检查、0 失败、3 个截图缓存警告、9 张截图、bootMs=1633 ms**；报告副本 [wechat/report-garden-only.json](wechat/report-garden-only.json)，日志 `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`，详见 [微信测试报告](../../../wechat/wechat-test-report.md)。
- 模拟器启动/定位存在已知的 DevTools 窗口节流与截图缓存现象；test 脚本在关键输入前置前窗口，并对短招采用 `start.begin` 诊断轨迹与真实触摸双重确认，未通过放宽产品断言来掩盖失败。

## 4. 构建与包体

| 项目 | 改动前（0.5.0 工作区基线） | 本次 | 增量 |
| --- | ---: | ---: | ---: |
| 主包 | 1.94 MiB（2,030,224 B） | **1.97 MiB（2,063,686 B）** | +33,462 B |
| art 分包图片 | 10.56 MiB（87 图） | **11.44 MiB（11,998,024 B，94 图：27+60+7）** | +926,153 B（启动页 7 图） |
| 总包 | 19.60 MiB（20,550,380 B） | **20.54 MiB（21,534,042 B）** | +983,662 B |
| 字体 | 409/409，113,148 B | **461/461，129,852 B** | +16,704 B（计入主包/预览内嵌） |
| 启动页 7 图 | — | 926,153 B（6 张 pngquant + CADPA 原字节） | 见上 |

- 主包 1.97 MiB（≤4）、art 11.44 MiB（≤12）、总包 20.54 MiB（≤30 / ≤29 headroom），均在预算内；报告 `outputs/Mimi/reports/build-latest.json`，构建日志 `outputs/Mimi/logs/launch-build-2.log`。
- 并行首页清理会话在 18:44 又对同一共享树做了一次最终构建（日志 `outputs/Mimi/logs/home-cleanup-build.log`、`wechat-build-2026-12-16T10-43-48-405Z.log`）：数值与上述完全相同（2,063,686 / 11,998,024 / 21,534,042；`launch art: 7/7 | CADPA SHA OK`），`build-latest.json` 现在指向该次 18:44 构建；与 build-2 仅构建时刻不同。该 18:44 构建上的 `test:build`（`home-cleanup-build-audit.log`）与 `art:verify`（`launch-art-verify-2.log`，status OK）已复跑通过；Cocos 再次重序列化 `LaunchView.prefab` 后，源文件已再恢复生成器规范输出（`--check` 通过）；构建产物与规范输出语义一致。
- `npm run test:build` 通过（含 27+60+7=94 图、7 张 launch 图与源文件字节一致、CADPA 构建产物 SHA `9307e1ed…`、art bundle config 含 `launch/LaunchView` 与 7 个启动页 Sprite、无参考图/advice/备用木牌/来源 JPG、首页清理断言）；日志 `outputs/Mimi/logs/launch-test-build-2.log`。
- `npm run art:verify` status OK（仍只覆盖 27 张原图；launch 的哈希/CADPA 由 `test:build` 与 `tests/launch.cjs` 覆盖；仅既有的 alpha 量化警告）。
- 启动耗时：本次模拟器冷启动窗口实测 `bootMs=1616 ms`（组件 start → 资源/Prefab 加载完成可交互；`envVersion=develop`，390×844，Windows 桌面宿主）；历史模拟器记录约为 1.0 s，但两次窗口/包体/工具状态不同，**不是同条件对照**，也**不是完整冷启动**或真机启动时间。启动期间不初始化战斗、不播音乐；点开始后才进 home。

## 5. 未验证与待处理

- **真机**：触控、字体基线/抗锯齿、音频初响、刘海/手势区、内存与持续帧率未验证；本目录只有桌面浏览器与微信开发者工具模拟器证据。
- **8+ 弹窗文案待核**：当前 `LaunchCopy.rating.approved=false`，正文为临时配置，未获平台/用户最终核准；发布前必须替换并复核（`tests/launch.cjs` 会断言该标记，避免误当正式文案）。
- 模拟器为固定 390×844；长短屏/4:3 兜底由浏览器截图与 `tests/layout.cjs` 的 10 个屏型覆盖，未在微信模拟器逐机型切换。
- 模拟器截图偶发重复警告：全量 5 条（`home`、`home-level-map`、`battle-start`、`ultimate-live-1`、`ultimate-live-3`）、garden-only 3 条；相关状态断言均通过，属 DevTools 截图桥缓存现象，已剔除重复截图，不冒充独立画面。
- 视觉已知偏差：忠告墨迹约左移 1–3 px、弹窗遮罩 Canvas 暖棕 vs 原生黑 62%、关闭钮文字约 1 px；均为非阻塞，未改定稿几何/字号，未再改已通过全量模拟器的构建。

## 6. 补充记录

- 独立 Verifier 复核（task-5，只读 + 独立重跑，2026-12-16）：`typecheck`、`launch --static` 11/11、host 15/15、layout 10+8、prefab `--check`、wechat-build、`npm test`、`test:levels`、`test:archive`、`test:audio` 全部通过；独立验证 CADPA 源/资产/构建 SHA、源图取景框、字体 461/129,852、94 图/无禁用图、报告与截图哈希、并排图层位移。**结论：建议通过本地实现与验收，无阻塞项**；A1 技术/证据通过、A2–A11 通过、A12 真机未验证。非阻塞项：忠告墨迹约 -3px、弹窗遮罩色差、关闭钮约 1px、回退 home/battle Canvas 未加载枫林 UI 图（既有降级路径）、原生 sync 仅模拟器覆盖、启动期更新确认无直接自动化用例、模拟器无 hide/show/resize（浏览器+host 覆盖）。详见[施工计划](../../../plans/active/2026-12-16-launch-board.md)。
- 完整模拟器结果与 `bootMs`：见 `wechat/report.json`、`wechat/report-garden-only.json`、`outputs/Mimi/logs/launch-wechat-full.log`、`outputs/Mimi/logs/home-cleanup-wechat-garden-3.log` 与 [微信测试报告](../../../wechat/wechat-test-report.md)。
- 原始报告/日志：`outputs/Mimi/logs/`、`outputs/Mimi/reports/`、`outputs/Mimi/wechat-test/`（本地，不入 Git）。
- 设计参考原图与交接专包仍在 `preview/launch-board-approved/`（本地忽略目录，不进包/不进 Git）。
