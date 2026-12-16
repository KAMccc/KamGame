# 任务：独立启动页「奶油棋盘」Cocos 原生实装与双端接入

- 状态：active（实现、构建、浏览器/模拟器验证、证据与独立 Verifier 复核完成；待 Director 看截图验收）
- 日期：2026-12-16
- Owner（Lead）：本次 Lead
- Verifier：独立复核 agent（不参与实现；按验收表逐项复跑与检查证据）
- 关联文档 / 版本：[启动页交接](../../ui/launch-board-handoff.md) · [A 奶油棋盘定稿](../../../preview/launch-board-approved/reference/Board-Launch.png) · [按下态](../../../preview/launch-board-approved/reference/Board-Pressed.png) · [发布外壳计划](2026-12-16-release-shell.md) A2 · 版本 0.5.0 工作区
- 基线（上次已验收的构建/截图/关键帧）：工作区 2026-12-16（0.5.0 + 枫林 UI / 音频 / 暹罗并行改动）；改动前 `npm test` 通过（日志 `outputs/Mimi/logs/baseline-npm-test.log`）；最近构建 `outputs/Mimi/reports/build-latest.json`：主包 1.94 MiB、art 10.56 MiB / 87 图、总包 19.60 MiB。
- 背景上下文：用户已确认采用 A 方案「奶油棋盘」，视觉定稿，不再重新设计；启动页是独立页面，冷启动先进入启动页，点击「开始游戏」只进现有小院，再由小院进入战斗。交接时 App / FourPaws / 枫林 UI / 字体 / 音频均有并行未提交改动，必须保留。当前 8+ 弹窗正文尚无已核准全文，只做可配置实现并明确列为发布前待核。
- 玩家可见结果：冷启动后第一张可交互画面为 390×844 设计语言的原生启动页（奶油棋盘背景、艺术字标题、四猫与金鱼、双态木牌「开始游戏」、三行健康游戏忠告、官方 8+ 标识）；点木牌进入现有小院，点 8+ 打开适龄说明；不自动播放音视频、不提前推进战斗。浏览器主线与微信小游戏保持同一页面流程。
- 交付物 / 输出格式：`assets/art/launch/LaunchView.prefab`（可在 Creator 编辑的 Sprite/Label 节点树）与 7 张独立运行时图层；`LaunchLayout.ts` / `LaunchCopy.ts` / `LaunchUI.ts` / `LaunchView.ts`；`App.ts` / `FourPaws.ts` / `browser.ts` 接入；素材源图与来源留档；浏览器截图、按下态、8+ 弹窗、进小院、长短屏适配证据；设计稿与实机并排对比；自动化测试、构建审计、微信模拟器结果、包体增量、未解决问题。
- 参考 / 非目标：视觉与分层以交接文档第 3、4 节和 `layers/layout.json` 为准；不重新生成角色、标题、背景或鱼，不重画枫叶/树林/草地；不做 `wood` 动态文字方案；不做首屏副标题、版本号、备案号、软著号、二维码、测试字样或额外入口；不清理首页占位入口、不做发布开关、账号、头像、备案、提审；不改玩法、关卡数值、存档格式、战斗节奏、音效资源和结算；不上传、不提审、不发布、不推送 GitHub。
- 约束（引擎、路径、性能、风格、不可修改范围）：只在 `E:\KamGame\Mimi` 施工；Cocos Creator 3.8.8 + TypeScript；启动页必须用原生 UI（Sprite/Label）与可编辑 Prefab，禁止整屏效果图叠热区；CADPA 8+ 保持原图原色、原比例、独立 PNG，不重绘/AI/调色/有损调色板；忠告用 MaoKen TangYuan 10.8/12px、无底板；新增文案必须进字体子集并同步微信、浏览器、原生 TTF；不覆盖并行改动。
- 硬验收（可自动或可观察）：冷启动首屏为 launch；加载期间不闪 home/battle；开始按钮常态/按下/移出取消/抬起进入/防连点；8+ 可反复开关且独占输入；空白/标题/猫/鱼不跳转；启动期间不推进战斗、不播 home/play 音乐；进小院不播 `close`、不调 `startRun/init/resetProgress`；暂停/结算/切后台/resize 不回 launch；首击只进 home；有存档/静音保留；长短屏与胶囊下标题、按钮、忠告、8+ 可见且不越界；Prefab 可编辑且资源、字体、脚本 UUID 有效；浏览器与微信模拟器均通过；`npm test`、`test:levels`、`test:archive`、`build:wechat`、`test:build`、`art:verify`、`test:wechat` 有本次结果。
- 软验收（手感/观感 rubric；人工判断）：常态与定稿逐层对齐（标题/金鱼/四猫/木牌/忠告/8+ 相对位置与大小）；按下态与 `Board-Pressed.png` 一致；忠告三行字形中心与交接值 (172,10)/(172,28)/(172,44) 的视觉偏差可接受；弹窗沿用圆体/米色/焦糖色且不压启动页视觉；无缺字、截断、叠字、拉伸、模糊或明显调色带。
- 用户验收点（Director；何时必须确认）：已完成视觉选稿与施工授权，本轮不需要再次确认方案；完成后由 Director 看实际运行截图、并排对比与验收包，确认通过 / 打回。适龄弹窗正文是否核准为发布前待核项，需 Director/平台最终文案确认，不阻塞本地开发与验证。
- 门禁例外（用户批准的降级、未验证项、风险接受人；没有请写“无”）：无。真机未验证项照实列出；8+ 弹窗文案未核准照实列为发布前待核。
- 证据（命令结果、截图、录像、指标）：`outputs/Mimi/logs/`、`outputs/Mimi/wechat-test/`、`outputs/Mimi/reports/`、`docs/wechat/evidence/launch-board-2026-12-16/`、浏览器 `preview/launch/` 与 `preview/launch/compare/`、本计划验收表。
- 边界（owner、可写路径、依赖、禁止修改）：Lead 写 `assets/scripts/LaunchLayout.ts`、`LaunchCopy.ts`、`LaunchUI.ts`、`LaunchView.ts`、`App.ts`、`FourPaws.ts`、`browser.ts`；资源/构建 Builder 写 `docs/ui/launch-board/source/`、`assets/art/launch/`、`tools/launch-ui-art.cjs`、`tools/launch-ui-prefab.cjs`、`tools/launch-ui-art.manifest.json`、`tools/optimize-art.cjs`、`tools/build-wechat.cjs`、`tools/preview.cjs`、`assets-wechat/fonts/`、`assets/art/maple/fonts/`；测试 Builder 写 `tests/launch*.cjs`、`tests/home.cjs`、`tests/progression.cjs`、`tests/host.cjs`、`tests/layout.cjs`、`tests/scene.cjs`、`tests/wechat-build.cjs`、`tests/audio-browser.cjs`、`tests/run.cjs`、`tools/wechat-test.cjs` 与相关测试工具；文档由 Lead 汇总。不写音频、关卡数值、难度、暹罗样件、根仓库其他工程。
- 并发 / 独占资源：本轮独占 Cocos/微信构建与模拟器；不占用上传/发布。资源/构建 Builder、测试 Builder、Verifier 按共享任务板串行使用构建与模拟器；Lead 不与 Builder 同时改同一文件。构建与模拟器串行，先完成浏览器和静态验证，再构建，再模拟器。
- 迭代上限 / 时间预算：实现 1 轮 + 视觉/运行时修正最多 2 轮；同项连续两轮不通过则记录并停下复核。预计 3–4 小时。
- 停止与升级条件：范围变化、视觉方向冲突、需要上传/发布/推送、构建或模拟器环境不可用、8+ 文案需编造正式结论。

## Definition of Ready

- [x] 目标可观察
- [x] 验收可判定
- [x] 边界与依赖清楚
- [x] 有 owner
- [x] 用户验收点已写入
- [x] 并发与独占资源已确认
- [x] 需要用户决定的未知项：8+ 完整说明正文未核准；先做可配置弹窗并列为发布前待核，不编造过审/时长/付费/未接入能力。

## 验收表

状态只用：待验证 / 通过 / 打回 / 未验证。

| 编号 | 验收项 | 标准 | 验收人 | 证据 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 定稿还原 | 背景/标题/四猫/金鱼/双态木牌/忠告/8+ 分层、位置与比例对照定稿；非整屏贴图 | Director/Verifier | 证据 README 并排/分层核对；Verifier 独立像素核对：各层最佳位移 (0,0)、标题/四猫/金鱼/木牌/8+ MAD 0.65/1.20/0.87/0.60/1.78；忠告墨迹约 -3px 已记录；Verifier 复核 | 通过（技术/证据；Director 观感待确认） |
| A2 | 原生可编辑 | `LaunchView.prefab` 含独立 Sprite/Label 与既定点名；资源 UUID、TTF、脚本引用有效；Creator 可导入 | Verifier | 21 节点/39 组件、11 Sprite、6 Label、UUID/TTF/压缩脚本 UUID 检查；`--check` 通过；模拟器原生路径 | 通过 |
| A3 | 页面流程 | 冷启动首屏 launch；真实点「开始游戏」只进 home；暂停/结算/后台/resize 不回 launch；首击不直进战斗；进度/静音保留 | Verifier | `tests/launch.cjs`、`tests/home.cjs`、`tests/progression.cjs`、`tests/host.cjs`、模拟器全量与 garden-only | 通过 |
| A4 | 手势与弹窗 | 按下态、移出/取消复原、同指抬起才进入、多指/连点防护；8+ 反复开关、独占输入、不触发开始；空白不跳转 | Verifier | 浏览器/宿主/模拟器真实触摸与按下/弹窗截图 | 通过 |
| A5 | 启动期静默 | 启动页显示时不 tick/render 战斗、不播 home/play 音乐、不写进度、不自动播放；点空白/8+ 不提前播小院音乐；进小院无 `close` | Verifier | 诊断状态、浏览器音频断言、host 用例、模拟器音频断言 | 通过 |
| A6 | 适配与安全区 | 390×693/844/910、320×568、360×640、375×667、430×932、768×1024 等比例下背景 cover、按钮/忠告/8+ 可见；8+ 短边≥短屏 10%（390 宽≥39）；胶囊/刘海/手势区避让 | Verifier | 布局单测 10 屏型、浏览器 7 屏型截图、模拟器胶囊/安全区状态 | 通过 |
| A7 | 素材与字体 | 7 张运行时图入 art 分包；CADPA 原文件 SHA=9307e1…且构建后一致；不含整屏参考/来源 JPG/备用木牌/advice 图；忠告与弹窗无缺字、无回退；原 TTF UUID 保留 | Verifier | `tests/launch.cjs`、`test:build`、`art:verify`、字体 461/461、Verifier 独立 SHA/源图核对 | 通过 |
| A8 | 构建与包体 | 微信构建成功；主包≤4 MiB、总包≤30 MiB、art 预算内；记录构建前后增量、bootMs | Verifier | `launch-build-2.log`、`test:build`、`build-latest.json`；主包 1.97 / art 11.44 / 总包 20.54 MiB；bootMs 1616/1633 | 通过 |
| A9 | 全量门禁 | `npm test`、`npm run test:levels`、`npm run test:archive`、`npm run build:wechat`、`npm run test:build`、`npm run art:verify`、`npm run test:wechat` 全部本次通过 | Verifier | `launch-final-*.log`、全量/`--garden-only` 报告；门禁 exit 0 | 通过 |
| A10 | 微信模拟器 | 真实触摸验证启动页常态/按下/8+ 弹窗/进小院，以及原主线与 20 招回归；无运行时错误 | Verifier | 全量 162 项 0 失败/5 警告、garden-only 51 项 0 失败/3 警告；证据截图与报告 | 通过 |
| A11 | 证据与文档 | 设计 vs 实机并排、常态/按下/弹窗/小院/长短屏；Prefab/脚本/素材路径；测试、包体、未解决项；计划与 README/AGENTS/UI/微信文档同步 | Lead/Verifier | 证据 README（并排/7 屏型/模拟器/限制）、计划、README/AGENTS/UI/微信/发布/性能文档；Verifier 复核 | 通过 |
| A12 | 真机 | 真机触控/音频/字体/性能/安全区 | Director | — | 未验证 |

## 任务与进度

写路径按共享任务板为准；同一时间同一文件只有一个 writer。

- [x] 调研：交接文档、定稿、素材哈希、工作区改动、构建与字体链路、旧测试启动假设（Lead + Explorer）。
- [x] 计划与任务卡：本计划、共享任务板、验收表。
- [x] 核心实现（Lead）：`LaunchLayout` / `LaunchCopy` / `LaunchUI` / `LaunchView`、`App` / `FourPaws` / `browser` 接入，`Game` 延迟初始化以保证启动期静默。
- [x] 资源与构建（Builder）：源图归档、pngquant 6 图 + CADPA 原字节、meta/清单、字体子集 461/461 与同步、art 计数/优化/审计/预览收集。
- [x] 原生 Prefab（Builder）：`LaunchView.prefab` 21 节点 / 39 组件、15 项静态检查；Creator 导入/构建会重序列化 prefab/meta（如 meta `ver` 升到 1.1.50），最终树已由生成器恢复规范输出（42,382 B / ver 1.1.27），`--check` 通过；build-2 产物由语义相同的重序列化版本构建。
- [x] 浏览器回归与截图：`npm test` 44 项通过；常态/按下/8+ 弹窗/小院/320×568/390×693/390×910/430×932 截图与设计并排对比已生成。
- [x] 微信构建、静态审计、`art:verify`：构建成功，`test:build` 与 `art:verify` 本次通过；包体见验证记录。
- [x] 测试（Builder + Lead）：布局/宿主/真实触摸/静态检查与旧 home/progression/audio-browser/wechat-test 启动入口改造；`tests/launch.cjs` 收尾中。
- [x] 微信全量模拟器回归（162 项 0 失败、20 招、启动页/8+ 弹窗/小院、截图与报告）。
- [x] 微信 `--garden-only` 战役/胜利/自动下一关/暂停回院：51 项 0 失败、3 个截图缓存警告、9 张截图、bootMs=1633 ms（并行首页清理会话在同一 build-2 上执行，日志 `home-cleanup-wechat-garden-3.log`，报告副本 `docs/wechat/evidence/launch-board-2026-12-16/wechat/report-garden-only.json`）。
- [x] 独立 Verifier 复核与验收表。
- [x] 文档、证据归档与交付（独立 Verifier 结论与 Director 验收见下）。

## 决策日志

- 2026-12-16：启动页作为 App 独立 `launch` 模式，仅主线启用（`mainline` / Cocos `FourPaws`）；archive、wave、独立关卡页保持原入口和原首屏。`Game` 在 launch 模式下延迟初始化和首帧渲染，避免 `Session.init()` 的 `audio.scene('play')`、关卡 reset、待机/战斗 tick 在启动期发生。
- 2026-12-16：输入由共享状态机处理（浏览器 pointer + Cocos layer touch 都映射到 390×844 页面），原生 Prefab 只负责可编辑视觉与状态镜像；`LaunchView` 按节点名同步按下态、弹窗和缩放。这样两端手势/弹窗逻辑共用，且不依赖 prefab `Button` 的穿透行为。
- 2026-12-16：启动页资源落在 art 分包 `assets/art/launch/`，运行时 key 统一 `launch_*`；只导入 7 张运行时图（不含 advice/wood/整屏参考/来源图）。运行素材预压缩为 8-bit 调色板（CADPA 除外，保持原文件字节），构建后由 `optimize-art.cjs` 复核并回写，避免 Cocos 重编码膨胀；源图与来源放在 `docs/ui/launch-board/source/`，不进包。
- 2026-12-16：首次点开始直接进入小院，不播 `showHome` 的 `close`；进小院后设置短输入保护窗，防止同一触摸/快速连点落到重叠的小院「出发」区域。切后台仅取消按压/瞄准状态，不重置 launch 或弹窗。
- 2026-12-16：8+ 弹窗正文放入 `LaunchCopy.ts` 配置（`approved: false`，待核说明不显示给玩家）；正文只写轻度休闲消除与适龄/健康游戏建议，不写通过状态、时长、付费、联网/社交等未确认能力。最终文案以平台确认为准，发布前待核。
- 2026-12-16：`LaunchLayout` 用屏幕宽度求 `u`，`H = screenHeight / u`，按交接公式求 `t/q` 与各层；背景独立按 cover 铺满；8+ 不随 q 缩小并按安全区/胶囊/短边 10% 兜底；忠告按安全底边整体上移。父层仍走 520×1024 映射。
- 2026-12-16：为 4:3 等短宽竖屏加入兜底：按宽算出的 H < 693 时改用 h/693 作为 u，stage 居中（768×1024 时 u≈1.478，H=693），主视觉沿用 693 参考比例，避免标题/四猫/金鱼/木牌互叠；9:16–9:21 公式与参考图不变。320×568 也走该分支（H=693）。
- 2026-12-16：非 CADPA 运行时层用本机 pngquant 2.17.0（board/title/gold/buttons q80–98，four-cats q65–90）压缩，合计 926,153 B（含 CADPA 原字节），premul PSNR 48.3/51.8/37.8/45.0/53.7/53.7 dB；Pillow FASTOCTREE 仅作回退。构建后由 optimize-art 按 manifest UUID 回写并校验尺寸/哈希，CADPA 构建产物与源文件均为 `9307e1ed…`。
- 2026-12-16：`LaunchView` 为纯视觉镜像（无 `cc.Button`/`BlockInputEvents`），全部触摸由 `FourPaws` layer 路由到共享 `LaunchUI` 状态机；避免 Prefab 吞触摸，双端共用按下/移出/取消/多指/弹窗规则。`launchHit` 必须带 `modalOpen` 状态，否则弹窗关闭钮的展开热区会覆盖木牌中心。
- 2026-12-16：进 home 后 320ms 输入保护窗同时覆盖 Canvas `press/clickAt` 与原生 `action/homeAction`；实测快速第二击被吞、等待后可正常「出发」。启动期 `Game` 延迟初始化 + 音频门闩，`inspect`/`uiState` 在 home 未初始化时返回安全字段（不强制 init 战斗）。
- 2026-12-16：与并行会话「1.0 首页占位入口清理」共享 `Home.ts` / `MapleHomeView.ts` / `tests/home.cjs` / `progression.cjs` / `audio-browser.cjs` / `wechat-build.cjs` / `wechat-test.cjs`；本次保留其首页清理与测试改动，仅叠加启动页入口/断言；`tools/wechat-test.cjs` 的首页清理断言原样保留。
- 2026-12-16：DevTools 自动化桥存在偶发触控/截图/诊断轮询抖动：短招用 `start.begin` 轨迹 + 真实触摸双重观测（仍等 `attack` 结束），胜利窗（0.9–4.0 s）内 `publishDiag` 提高到 250 ms，并复用已 `ready` 的 won 诊断，避免误判/漏检；未修改玩法时长、未放宽产品断言。`--garden-only` 首跑因此失败、修复后在共享构建重跑通过。
- 2026-12-16：Creator 构建把 `LaunchView.prefab` 重序列化（48,842 B / meta ver 1.1.50），与生成器规范输出（42,382 B / 1.1.27）仅格式/版本差异；语义（21 节点/11 Sprite/6 Label/UUID/引用）一致。最终树恢复规范输出使 `--check` 通过，并记录“Creator 导入会重写”这一事实；build-2 为语义相同产物。

## 打回记录

- 暂无

## 验证记录

- 基线：改动前 `npm test` 通过（37 项 Node 用例 + 浏览器全部回归）；日志 `outputs/Mimi/logs/baseline-npm-test.log`。
- 浏览器（当前树最终重跑）：`npm test` 通过（44 项 Node + 全部浏览器回归，含 `tests/launch.cjs` 静态 11 项 + 7 屏型真实触摸；日志 `outputs/Mimi/logs/launch-final-npm-test.log`）；`tests/layout.cjs` 10 个启动页屏型 + 8 个旧屏型；`tests/home.cjs`、`tests/progression.cjs`、`tests/audio-browser.cjs` 均真实经过启动页点击进入 home 并保留原断言；`npm run test:levels` 通过（48 项 + 20 条路线，`launch-final-levels.log`）；`npm run test:archive` 29/29（`launch-final-archive.log`）；`npm run test:audio` 7/7 + WebAudio（`launch-final-audio.log`）。
- 构建：`npm run build:wechat` 成功（日志 `outputs/Mimi/logs/launch-build-2.log`）；`npm run test:build` 通过（`outputs/Mimi/logs/launch-test-build-2.log`，含 launch 7 图、CADPA、art bundle config 与首页清理断言）；`npm run art:verify` status OK（`outputs/Mimi/logs/launch-art-verify-2.log`，仍只覆盖 27 原图，launch 由 test:build 覆盖）。当前 `build/wechatgame` 为并行首页清理会话 18:44 在同一共享树上的等价重建（`home-cleanup-build.log`，字节数相同；`build-latest` 指向该次），`test:build`/`art:verify` 已在新构建复跑通过。
- 包体：主包 1.94→**1.97 MiB（2,063,686 B，+33,462 B）**；art 分包 10.56→**11.44 MiB（11,998,024 B，94 图 = 27+60+7，+926,153 B）**；总包 19.60→**20.54 MiB（21,534,042 B，+983,662 B）**；`launch art: 7/7 | CADPA SHA OK | hashes verified`。报告 `outputs/Mimi/reports/build-latest.json`。
- 浏览器证据：`docs/wechat/evidence/launch-board-2026-12-16/`（`browser/profiles` 7 屏型、`compare` 4 张设计并排、`wechat` 模拟器截图与报告、README）；`--shots` 重新生成后已复制。目检/几何：各层最佳位移 (0,0)；忠告墨迹约左移 1–3 px、弹窗遮罩 Canvas 暖棕 vs 原生黑 62%、关闭钮文字约 1 px 为非阻塞偏差（详见 evidence README）；不再使用不可复现的像素均值作为门禁依据。
- 启动页专项：`npm run test:launch` 通过（静态 11 项 + 浏览器 7 屏型真实触摸 + 并排截图；日志 `outputs/Mimi/logs/launch-final-evidence.log`）。
- 微信全量模拟器：`npm run test:wechat` 通过（162 项检查、0 失败、5 个 DevTools 截图缓存警告；20 招 50–56 FPS、最慢 112 ms；`bootMs=1616 ms`；无运行/控制台错误）。报告 `outputs/Mimi/wechat-test/report-2026-12-16T10-25-06-446Z.json`，日志 `outputs/Mimi/logs/launch-wechat-full.log`；截图与报告副本在证据目录。
- 微信 `--garden-only`：共享 build-2 上通过（51 项检查、0 失败、3 个截图缓存警告、9 张截图、bootMs=1633 ms；胜利/解锁/自动下一关/暂停回院）；报告副本 `docs/wechat/evidence/launch-board-2026-12-16/wechat/report-garden-only.json`，日志 `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`（并行首页清理会话执行）。
- 独立 Verifier（task-5，只读复核 + 独立重跑）：typecheck、`launch --static` 11/11、host 15/15、layout 10+8、prefab `--check` 15+5、wechat-build、`npm test` 44+浏览器、`test:levels` 48+20、`test:archive` 29/29、`test:audio` 7/7+WebAudio 均通过；独立校验 CADPA 源/资产/构建 SHA、源图取景框、字体 461/129,852、94 图/无禁用图、报告/截图 SHA。**结论：建议通过本地实现与验收，无阻塞项**；A1 技术/证据通过（Director 观感待确认），A2–A11 通过，A12 真机未验证。非阻塞残余：忠告墨迹约 -3px、弹窗遮罩 Canvas 暖棕 vs 原生黑 62%、关闭钮约 1px；回退 home/battle Canvas 未加载枫林 UI 图（既有路径）；host 走 Canvas 回退、原生 sync 仅模拟器覆盖；启动期更新确认无直接自动化用例；模拟器无 hide/show/resize（浏览器+host 覆盖）；文档小项与 art:verify 版本已按复核更新。
- 当前 `build/wechatgame` 为 18:44 并行会话在同一共享树上的等价重建（数值同 build-2；`test:build`/`art:verify` 已在 18:44 构建复跑通过）；`LaunchView.prefab` 经 Creator 再次重序列化后已恢复规范输出，`--check` 通过。

## Director 验收结论

- 结论：待验收（独立 Verifier 建议通过；待 Director 看实际截图/并排对比确认观感）
- 日期 / 确认人：2026-12-16 / 待用户确认

## 交接摘要

- 改动：新增独立启动页「奶油棋盘」——`assets/art/launch/LaunchView.prefab`（21 节点：7 层独立 Sprite + 6 个原生 Label + 弹窗）与 7 张运行时分层图；`LaunchLayout/Copy/UI/View.ts`；`App` 新增 `launch` 模式（首屏、只进 home、320ms guard、音频/战斗静默、inspect/uiState 安全态、legacy gameReady 修正）；`Game` 延迟初始化；`FourPaws` 三 Prefab 原子加载/launch 分支/触摸与诊断；`browser.ts` 主线入口；素材/字体/构建/审计/预览链路；`tests/launch.cjs` 与旧回归入口；模拟器 launch/home/8+ 流程；文档与证据。
- 验证：`npm test` 44 Node + 全部浏览器回归（含 launch 11 静态 + 7 屏型）；`test:launch`、`test:levels` 48+20、`test:archive` 29/29、`test:audio` 7/7；`build:wechat` + `test:build` + `art:verify`；模拟器全量 162 项 0 失败（20 招 50–56 FPS、bootMs 1616）、garden-only 51 项 0 失败（bootMs 1633）。日志 `outputs/Mimi/logs/launch-final-*.log`、`launch-build-2.log`、`launch-test-build-2.log`、`launch-wechat-full.log`、`home-cleanup-wechat-garden-3.log`。
- 证据：`docs/wechat/evidence/launch-board-2026-12-16/README.md`（设计并排、7 屏型、8+ 弹窗、小院、模拟器截图、报告副本、限制）。
- 决策：见上（独立 launch 模式、共享状态机 + 纯视觉 Prefab、延迟初始化与音频门闩、320ms guard、8+ 配置待核、CADPA 原字节、Creator 重序列化说明）。
- 验收结果：待 Director 看截图验收；A1–A11 见验收表，A12 真机未验证。
- 未完成 / 风险：真机未验证；8+ 弹窗说明正文 `approved:false` 发布前待核准；发布开关、正式图标、备案首图与公共基线提交不在本任务；视觉非阻塞偏差（忠告墨迹 1–3px、弹窗遮罩色调、关闭钮 1px）；模拟器固定 390×844。
- 需要用户确认：1) 启动页截图/并排与“开始游戏→小院”流程验收；2) 8+ 弹窗正文最终文案；3) 是否继续发布开关/真机验收等后续任务。本轮未上传、未提审、未发布、未推送 GitHub。
