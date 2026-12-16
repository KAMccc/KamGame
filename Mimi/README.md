# 喵了个咪 · 四猫出击

**构建期发布开关与诊断隔离 · 2026-12-16** 微信提交审核默认使用开发版（`envVersion=develop`），因此提审包不能靠环境判断关闭诊断。现在分两个构建变体：`npm run build:wechat` = 开发/体验构建（诊断开启，产物 `build/wechatgame`）；`npm run release:wechat` = 提审/发布构建（构建期关闭诊断，产物 **`build/wechatgame-release`**，自动静态审计）。提审/上传审核只使用 `build/wechatgame-release`，不要误传 `build/wechatgame`；原理、命令与验证见[构建变体说明](docs/wechat/build-variants.md)与[证据](docs/wechat/evidence/build-variants-2026-12-16/README.md)。已随 0.6.0 开发版上传（2026-12-16）；未提审、未发布。

**音乐与音效 · 2026-12-16 本地实装**　[维护手册](docs/design/audio.md) · [59 项选音清单](audio/manifest.json) · [主线试玩](preview/FourPaws.html) · [四猫音画调试](preview/ClearFeedback.html)。首次触摸后播放，沿用小院齿轮与对局喇叭的总开关。运行 `npm run test:audio` 验证母带、时序和浏览器音频输出。已随 0.6.0 开发版上传（2026-12-16）。

**独立启动页「奶油棋盘」· 2026-12-16 本地实装（已随 0.6.0 开发版上传）**　冷启动先进入独立启动页，点击木牌「开始游戏」只进入现有小院，再由小院开始关卡；8+ 标识可打开适龄说明。原生 `assets/art/launch/LaunchView.prefab`（21 节点：奶油棋盘背景、艺术字标题、四猫、金鱼、双态木牌、三行忠告 Label、CADPA 8+ 与弹窗）由 [LaunchView.ts](assets/scripts/LaunchView.ts) 驱动，浏览器主线走共用状态机的 Canvas 兼容路径；布局见 [LaunchLayout.ts](assets/scripts/LaunchLayout.ts)，文案见 [LaunchCopy.ts](assets/scripts/LaunchCopy.ts)，流程接入 [App.ts](assets/scripts/App.ts) / [FourPaws.ts](assets/scripts/FourPaws.ts) / [browser.ts](tools/browser.ts)。运行时 7 张图（art 分包合计 94 图），非 CADPA 用 pngquant 压缩，CADPA 原字节不改；字体扩至 461/461、129,852 B。实现与限制见[启动页说明](docs/ui/launch-board.md)，模拟器/浏览器证据与设计并排见[证据目录](docs/wechat/evidence/launch-board-2026-12-16/README.md)。**8+ 弹窗正文仍为待核准配置（`approved:false`），发布前必须核对替换**；未提审、未发布，真机未验收。

**枫林小径首页与 20 关战斗 UI · 2026-12-16 本地实装（已随 0.6.0 开发版上传）**　按[实装交接](docs/ui/maple-cocos-handoff.md)把首页「C · 枫林小径」和二十关主线战斗改成 Cocos 原生 UI：`assets/art/maple/HomeView.prefab`、`assets/art/maple/BattleHUD.prefab`，由 [MapleHomeView.ts](assets/scripts/MapleHomeView.ts)、[MapleBattleHUD.ts](assets/scripts/MapleBattleHUD.ts) 驱动，接入真实 `Levels / Session / LevelRun` 数据；浏览器离线试玩仍走共享会话的 Canvas 兼容路径。新增 60 张烘焙 UI 图（接入启动页后 art 分包共 94 张），字体子集扩到 409/409、113,148 B（当前 461/461、129,852 B）。实现说明见[枫林小径 UI](docs/ui/maple-ui.md)，模拟器证据与画面对照见[证据目录](docs/wechat/evidence/maple-ui-2026-12-16/README.md)。未提审、未发布，真机未验收。

本目录是「喵了个咪 · 四猫出击」的 **Cocos Creator 3.8.8 + TypeScript** 工程，目标平台为**微信小游戏**，同时保留浏览器离线试玩与快速开发预览。

> 新会话先读下方「本地开发交接」和 [AGENTS.md](AGENTS.md)；协作 harness、任务卡与验证矩阵从 [docs/harness/README.md](docs/harness/README.md) 进入。[迁移记录](docs/wechat/migration-handoff.md)保留最初的工程接入过程与微信平台注意事项。

点击至少两枚相邻的同种猫咪，所选猫咪出场，按 2–3、4–5、6–7、8–9、10+ 五档施放招式。每波命中积满 60 点，十朵桃花开齐获胜。底栏提供重新打乱、猫爪锤（清除目标周围九宫格）、消一行、消一列。0.5.0 起小院主按钮进入 20 关主线：每关一个目标、有限步数和逐关解锁；每波 60 点的波次玩法与四种道具保留在波次预览。四只猫（橘猫、暹罗猫、奶牛猫、布偶猫）共 20 套攻击动画与全屏终极攻击。

## 本地开发交接

**10+ 全屏终极 HUD 遮挡修复 · 2026-12-16（本地）** 四只猫的第五档（10+，k=4）全屏终极播放期间，原生 `BattleHUD`（顶部栏/目标区/四道具/提示条）整体隐藏，Canvas 路径同步不绘制 HUD 并屏蔽 HUD 命中；终极结束后按原规则恢复。修复 `Game.ts` / `FourPaws.ts` / `MapleUI.ts` 的共享 `ultimate` 判定，未改终极内容、时长、伤害/节奏、关卡或音频；新增 `tests/maple-ultimate.cjs` 与 host 回归。四猫模拟器截图、浏览器截图和全部验证见[终极 HUD 证据](docs/wechat/evidence/ultimate-hud-2026-12-16/README.md)与[修复计划](docs/plans/active/2026-12-16-ultimate-hud-layering.md)；真机未验证。

**1.0 首页占位入口清理 · 2026-12-16（本地）** 首版纯单机、20 关主线，无登录/排行/广告/内购/体力/衣橱。浏览器 Canvas 与 Cocos 原生首页同步移除体力、猫爪币、水晶鱼、礼盒、猫咪、衣橱、商店入口和 `18/30`、`2,680`、`120` 样例值，以及“样例/暂未开放”提示与点击动作；顶端只保留设置，底栏只保留居中的「关卡」。主按钮、关卡选择、设置、双猫点击、进度存档保留；素材文件保留供 1.1 接入真实系统，不设运行时远程开关。实现与验证见[小院首页](docs/ui/home/README.md)、[枫林小径 UI](docs/ui/maple-ui.md) 和[首页清理证据](docs/wechat/evidence/home-cleanup-2026-12-16/README.md)。

**暹罗猫 D · 2026-12-16**　[午后小憩互动页](docs/ui/siamese-v2/day/index.html)把已认可的 B4 慢走和第一轮趴下、小憩、点醒、伸懒腰接成 16 秒循环。[动图](docs/ui/siamese-v2/day/day.webp) · [视频](docs/ui/siamese-v2/day/day.mp4) · [衔接和复测记录](docs/ui/siamese-v2/day/README.md)。默认蓝披风，独立浏览器样件，待确认观感。

**暹罗猫 B4 · 2026-12-16**　[披风、金扣和腹部随动](docs/ui/siamese-v2/follow/index.html)可独立调试三项效果，与 B1 同帧对比。[动图](docs/ui/siamese-v2/follow/cape-compare.webp) · [原速与半速视频](docs/ui/siamese-v2/follow/cape.mp4) · [复测记录](docs/ui/siamese-v2/follow/README.md)。独立本地样件，B2 位移与 B3 奔跑暂缓。

**暹罗猫 B1 · 2026-12-16**　[原地慢走](docs/ui/siamese-v2/walk/index.html)默认眨眼动耳，支持点按和稳定视线同步对比，保留初版与旧点头。复用第一轮眼睑、动耳时间轨、A 的 15 个透明部件及七段尾巴。[半速近景对比](docs/ui/siamese-v2/walk/face-compare.webp) · [原速与半速视频](docs/ui/siamese-v2/walk/face.mp4) · [动作说明及复测](docs/ui/siamese-v2/walk/README.md)。已认可，作为 B4 对照基线。

**暹罗猫第二轮 A · 2026-12-16**　[分层小院](docs/ui/siamese-v2/index.html)可原位对照第一轮站姿、拆看 15 个透明部件、穿脱披风、镜像点耳及试动四肢。见[对照图](docs/ui/siamese-v2/comparison.png)与[制作及复测记录](docs/ui/siamese-v2/README.md)。A 已通过用户验收，未接正式首页或微信包。

**胜利结算弹窗 · 2026-12-15（已随 0.5.0 上传）** 主线和波次预览使用共享的居中结算弹窗：按最后一击的猫显示完整立绘、胜利、关卡目标、剩余步数、十朵桃花，以及返回和下一波/下一关。约 1 秒内弹入，0.9 秒后接受点击，点击空白不关闭，结算期间棋盘与道具输入锁定。主线「返回」经 App 回到猫咪小院；二十关独立验证页只发出宿主返回请求；「全部通关」标题未单独制作，关卡进度与解锁已接入主线。实现与回归见 [胜利结算弹窗](docs/ui/victory.md)、[Victory.ts](assets/scripts/Victory.ts) 和 [tests/victory.cjs](tests/victory.cjs)；`npm test`、`npm run test:levels`、`npm run test:archive`（29/29）、0.5.0 微信构建与静态审计通过。

**小院首页与 20 关主线 · 2026-12-15（已随 0.5.0 上传）** 浏览器和微信都先进入小院：采用 [D 猫爪小院](docs/ui/home-garden/home-d.png) 的按钮质感、[E 枫糖手账](docs/ui/home-garden/home-e.png) 的手绘图标和双猫。主按钮从当前存档关开始 20 关主线；通关解锁下一关并更新当前关，结算「下一关」按钮和 4 秒自动进入都能前进；暂停卡「回小院」和结算「返回」回到小院。底栏「关卡」打开 20 关选择，仅已解锁关卡可进；当前解锁/通关/当前关保存在本地 `mimi.levels`。波次模式和自由切关验证页保留为开发预览。体力、猫爪币、水晶鱼、礼盒、猫咪、衣橱和商店仍是样例或轻提示，设置接真实音效（**以上为 0.5.0 状态；1.0 已移除这些占位入口和样例值**）。实现和测试见 [小院首页](docs/ui/home/README.md)、[LevelProgress.ts](assets/scripts/LevelProgress.ts)、[LevelView.ts](assets/scripts/LevelView.ts)、[App.ts](assets/scripts/App.ts)、[Home.ts](assets/scripts/Home.ts)、[tests/home.cjs](tests/home.cjs) 与 [tests/progression.cjs](tests/progression.cjs)。发布时按“速度优先”只跑了 `npm run typecheck`、主线浏览器冒烟和 `npm run release:wechat`；发布后已补测：`npm test`、`npm run test:levels`、`npm run test:archive`、`npm run art:verify` 全过，微信主线专项 30 项 0 失败、完整模拟器 121 项 0 失败（仅有截图缓存警告），见[微信测试报告](docs/wechat/wechat-test-report.md)与[主线模拟器证据](docs/wechat/evidence/mainline-sim-2026-12-15/README.md)。**0.5.0 开发版已上传成功**（管理员确认，回执 `outputs/Mimi/upload/upload-0.5.0.json`）。

> 2026-12-16 起，Cocos/微信正式运行改为上方的枫林小径原生首页与战斗 HUD；`Home.ts` 的 Canvas 首页只保留给浏览器与归档兼容路径，`HomeLayout.ts` 仍是两端的尺寸/触摸依据。

**全游戏字体切换为猫啃糖圆体 · 2026-12-15（已随 0.4.3 开发版上传）** 微信/浏览器字体从 LXGW 文楷改为 [assets-wechat/fonts/mimi-rounded-subset.ttf](assets-wechat/fonts/mimi-rounded-subset.ttf)（MaoKen TangYuan 子集，family `MimiRoundedSubset`，动态文字 normal 字重，74,020 B，280/280；源字体缺的 `·` `½` `−` 从 LXGW 子集合并，构建随包复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt`）。主界面分数/道具次数（原 Arial）、浏览器预览、二十关页和 `assets/art/garden.png` 内烘焙的工具名/「胜利」/「下一波」同步改为该字体（图集文字 `font-weight:700` 合成加粗）。`tools/font-coverage.cjs` 从 `docs/ui/concepts/garden.html` 与 `garden-meters.js` 提取烘焙文案，把此前漏扫的 6 个字（乱/锤/消/列/胜/利）纳入子集，修复图集标签混入回退字体导致的字号/字形不一致；`tests/session.cjs` 增加覆盖回归；`#studio-archive` 归档模式保留系统字体，`npm run test:archive` 29/29 仍通过。验证：`npm test`（20 项 Node 用例）、`npm run test:archive`、`npm run test:levels`、`npm run build:wechat && npm run test:build`（主包 1.81 MiB / art 8.64 MiB / 总包 10.46 MiB，审计 22 项）、`npm run art:verify` 均通过；较早构建的 `npm run test:wechat -- --garden-only` 19 项全过（`mimi.diag.font` 为 `MimiRoundedSubset`），0.4.3 构建（含本字体）完整 `npm run test:wechat` **118 项 0 失败**（报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`）。**0.4.3 开发版已于 20:05 上传成功**（管理员确认，`outputs/Mimi/upload/upload-0.4.3.json`；上传描述含「猫啃糖圆体」，并行会话的暹罗 4–5 背景/动画等改动一并保留；主包 1,896,084 B / art 9,067,206 B / 总包 10,963,290 B）。Cocos 加载页 Label 仍为引擎默认字体；真机未验收。

**暹罗猫小院动作 · 第一轮 C**　[本地互动页](docs/ui/siamese-v1/cycle/index.html)串联站姿、趴下入睡、点醒、起身与伸懒腰。见[短片](docs/ui/siamese-v1/cycle/day.mp4)和[复测说明](docs/ui/siamese-v1/cycle/README.md)。独立浏览器样件，未接入正式游戏或微信包。

**二十关棋盘辨识度**　[试玩](preview/GardenLevels.html)中点击顶部关卡牌或按 V，在同一棋局切换新旧显示。页面已扩为 20 关并保留自由切关；首关点「上一关」可直达第二十关，同时查看纸箱、冰块、小鱼干、兔子和猫头鹰。见[第五关五种棋子对照](preview/levels/pieces.png)、[首关残局](preview/levels/comparison.png)和[图集说明](docs/ui/level-pieces/README.md)。特殊棋子图集已随 0.5.0 进入微信包并用于主线；其中普通猫头像「缩小约 16% / 降低明暗反差 / 增加颜色留白」已同步实装到普通庭院与微信主棋盘（见 [cat-faces.md](docs/ui/cat-faces.md)），独立二十关页仍保留 V 对照原版。

**[庭院二十关验证版](docs/design/garden-levels.md) · 2026-12-15**　运行 `npm run preview:levels` 后打开[独立试玩页](preview/GardenLevels.html)，用 `npm run test:levels` 回归。1–5 关保留原验证版的种子、盘面和目标，6–20 关新增；20 关步数已按首版主线放宽，验证路线统一余 10 步，全部不点猫头鹰；第 16 关种子调为 7 以保留不点猫头鹰的路线。猫头鹰改为点一次后随机清一种猫，拆箱关只给兔子。第 3 关收齐鱼干过关，第 5 关收齐加 30 点，也能直接打满 140 点。独立页固定开局、底部自由切关；0.5.0 主线使用同一套关卡、解锁进度与当前关存档，由小院直接进入。普通猫可读头像与特殊棋子图集均已进入微信包（见 [cat-faces.md](docs/ui/cat-faces.md)）。[灰毛团与纸箱精制作提示词](docs/design/monster-brief.md)供并行会话使用。

**[棋盘消除手感升级 V1](docs/ui/clear-feedback.md) · 2026-12-15** 已接入点消、招式预览和换猫。五档挤压弹起、四猫粒子、单组数量与声音共用对局时间。运行 `npm run preview:clear` 打开[本地调试页](preview/ClearFeedback.html)，可定格、半速和换猫对比。运行 `npm run test:clear` 生成[四猫关键帧](preview/clear-feedback.png)。调试页不进入微信包。

**第二阶段 · 2026-12-15 · 庭院版。** [主玩法说明与实装截图](docs/ui/README.md)记录选定的庭院主题、柔化背景、9×9 棋盘、满花胜利和道具规则。[浏览器试玩](preview/FourPaws.html)可离线打开。Cocos 复用 81 个棋子节点及两个界面节点，战斗、桃花和动态消除继续用 Canvas。**0.4.3 已上传为微信开发版**（2026-12-15 20:05，管理员确认；回执 `outputs/Mimi/upload/upload-0.4.3.json`），主包 1.81 MiB / art 分包 8.64 MiB / 总包 10.46 MiB；含猫啃糖圆体、普通猫可读头像、猫爪锤九宫格、暹罗猫 4–5 背景全幅覆盖、3/4 技能背景全幅覆盖与动画收招/待机缩放 P0。完整模拟器回归 0 失败（四猫 20 招、道具、满花、暂停、字体、音频等）。二十关验证版与怪物原型仍未进入微信包。

**暹罗猫 4–5 重攻击背景修复 · 2026-12-15（已随 0.4.3 上传）** 4–5 四猫中只有暹罗有蓝色背景罩层，已把该罩层与 3/4 技能共用全宽、屏幕顶到花环的裁剪；橘猫、奶牛猫、布偶猫的 4–5 没有背景替换，保持原样。`tests/skill-backdrop.cjs` 新增暹罗 k=1 顶部像素回归；`npm test`、`test:archive`（29/29）、`test:levels`（33 项 + 20 条路线）、构建审计 22 项与完整 `npm run test:wechat`（0 失败）通过；见 [skill-backdrop.md](docs/ui/skill-backdrop.md)。

**动画收招与待机缩放 P0 · 2026-12-15（已随 0.4.3 上传）** 待机猫 1.10、敌人 1.17 与攻击 1.00 的额外缩放改为 120ms 模拟时间补间；四猫统一 `homePoses`，各招收招在结束前至少 100ms 回到各自基准姿态；布偶猫 k=4 在 2300–2450ms 通过布局推导的变换从全屏坐标平滑回到庭院落脚点。过渡仅作用于庭院主界面，旧预览、归档和二十关保持原逻辑；`npm test`、`test:levels`、`test:archive` 29/29、完整 `test:wechat` 0 失败。P1（`back()` 内部收招、布偶巨熊内部姿态切换、同猫/换猫/休憩过渡、完整的 `tests/animation-continuity.cjs`）尚未实施；详见 [animation-continuity.md](docs/ui/animation-continuity.md)。

**第一阶段已完成，后续默认只在本机继续开发。** 2026-12-15 交接时，第一阶段代码仍在本地工作区，包含未提交和未跟踪的文件。当天 10:30 上传的 0.2.0 体验版及当时的 Git 提交 `8bcd5e2` 均不含这些改动。当前工作区为 0.5.0（最新上传开发版为 0.5.0），已包含第一阶段、庭院版、可读头像/锤/二十关主线、小院首页、结算、字体与动画连续性 P0；下方保留第一阶段交接记录。开始前在本目录运行 `git status --short -- .`，保留现有文件，特别是新增的 [Session.ts](assets/scripts/Session.ts) 及其 .meta。以当前工作区为准。

### 第一阶段改了什么

| 范围 | 当前行为 |
| --- | --- |
| 对局与画面 | [Session.ts](assets/scripts/Session.ts) 管理输入、棋盘状态、预览、出招队列、暂停和逐击结算，脱离 Canvas 也能测试。[Game.ts](assets/scripts/Game.ts) 读取对局状态，负责界面、待机和 Canvas 2D 绘制。 |
| 宿主与更新 | [FourPaws.ts](assets/scripts/FourPaws.ts) 通过正式接口判断能否提示更新，避开后台、攻击、暂停和连播。只有玩家确认才重启。隐私弹窗取消、缺失或失败均按未授权处理。 |
| 暂停与待机 | 暂停遮罩首次显示时绘制，恢复前台或布局变化时刷新。缓存运行环境和棋盘提示的连通块，保留高亮与四猫待机动画。 |
| 音频 | 静音时断开旧音频输出，恢复时新建输出，避免已排程的音符继续播放。 |
| 测试与构建 | 按招式独立采样、记录逐击血量与时刻。截图按轮次保存并检测重复。构建校验源图和压缩图哈希，扫描游戏文案并检查字体覆盖。 |

### 第一阶段验收与已知限制

- [模拟宿主测试](tests/host.cjs)中，暂停遮罩显示后的 60 帧，额外纹理上传由 60 次降至 0 次，图片绘制由 2,640 次降至 0 次，环境查询由 120 次降至 0 次。这些是调用计数，不能据此推算手机耗电。
- 本地 11 个 Node 用例、浏览器 140 组攻击与伤害检查、500 次连续操作、8 种布局和 29/29 帧归档像素对比通过。微信构建审计 21 项、模拟器 108 项及独立截图复核 12 项通过。四猫 20 招共 38 次结算，实际扣血比预定时刻晚 0–16 ms。详见[回归报告与截图](docs/wechat/wechat-test-report.md)。
- [逐招性能报告](docs/wechat/performance-report.md)记录了模拟触摸下的 52–57 FPS，每招各有一次超过 33.4 ms 的长帧，最慢 83 ms。改用诊断命令播放的四次对照没有长帧。两轮窗口状态也有变化，原因尚未确定。早期报告的 57–58 FPS 仅覆盖末段滚动窗口。
- 真机持续帧率、内存、发热、音频中断和真实更新仍待验证。Creator 构建时出现过本机窗口配置 JSON 解析警告，当次构建及模拟器运行成功。

### 下一次如何接手

1. 只在本工程执行用户新给的任务。保留四猫、20 招、攻击节奏、画面和已有玩家功能。用 `npm run preview` 生成浏览器试玩，用 `npm test` 回归。涉及绘制时补跑 `npm run test:archive`，涉及微信宿主时按 [AGENTS.md](AGENTS.md) 做本地构建和模拟器检查。
2. 主界面沿用庭院设计。后续先在真机检查安全区、四角触摸、道具瞄准及全屏特效，再依据帧耗时决定是否继续拆分 Canvas。开发预览按 P 看招式，C 切换限步，R 重开。
3. 日常开发不自动推送手机预览、生成二维码、上传体验版、提审、发布或推送 GitHub。下方发布命令仅在用户明确要求对应操作时使用。

## 快速入口

| 用途 | 命令 / 位置 |
| --- | --- |
| 浏览器离线试玩 | `npm run preview` 后打开 [preview/FourPaws.html](preview/FourPaws.html)（本地生成） |
| 主玩法截图 | `npm run preview:garden` 后打开 [实装画面](preview/garden/mid.png) |
| 一键浏览器测试 | `npm test` |
| 启动页专项（含静态/并排截图） | `npm run test:launch`（预览 + `node tests/launch.cjs --shots`） |
| 二十关验证版 / 回归 | `npm run preview:levels` / `npm run test:levels`（主线已使用；独立页仍可自由切关） |
| 消除反馈调试 / 回归 | `npm run preview:clear` / `npm run test:clear`（调试页不进微信包） |
| 微信开发/体验构建（诊断开启） | `npm run build:wechat` → `build/wechatgame` |
| 微信提审/发布构建（诊断关闭）+ 审计 | `npm run release:wechat` → `build/wechatgame-release` |
| 提审构建静态审计 | `npm run test:build:release` |
| 提审构建模拟器 develop 环境检查 | `npm run test:wechat:release` |
| 打开微信开发者工具模拟器 | `npm run open:wechat` |
| 微信开发构建模拟器自动化回归 | `npm run test:wechat` |
| 手机预览（推送/二维码） | `npm run preview:phone` / `npm run preview:qr` |
| 上传开发体验版 | `npm run upload:experience`（需用户确认） |
| 版本号管理 | `npm run version:show` / `version:patch` / `version:minor` / `version:major` |

首次检出后在本目录运行 `npm ci`（Node 24，依赖锁定在 `package-lock.json`）。浏览器测试需要本机 Chrome 或 Edge，也可用 `CHROME_PATH` 指定 Chromium。

## 微信开发版记录

**微信开发版 0.6.0 · 2026-12-16** 在 0.5.0 基础上加入枫林小径原生首页与 20 关战斗 UI、独立启动页、首页占位清理、59 项音频、10+ 终极 HUD 遮挡修复与构建期发布开关；源状态 94 张素材、字体 461/461（129,852 B）。完整开发构建回归 162 项 0 失败 0 警告，提审变体静态审计与 DevTools `develop` 环境无诊断检查 11/11 通过；主包 1.97 MiB / art 分包 11.44 MiB / 总包 20.54 MiB。**0.6.0 已上传微信开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.6.0.json`；上传体积 21,511,554 B）；未设置体验版、未提审、未公开发布。发布后简单回归：`npm run test:build` 与 `tests/build-variant.cjs` + `tests/host.cjs` 通过；DevTools `--garden-only` 两次因 `automation_evaluate` 超时未完成（自动化桥问题）。

**微信开发版 0.5.0 · 2026-12-15** 在 0.4.3 基础上加入小院首页、胜利结算弹窗与 **20 关主线**（逐关解锁、当前关存档、首页动态关号、关卡选择、通关后自动下一关、暂停/结算回小院；波次与自由切关保留为开发预览）。素材增至 **27 张**（新增 `levelPieces`），字体子集扩到 **404/404、111,840 B**；主线浏览器冒烟通过（首页→第 1 关→通关→进度 2→自动下一关→暂停回小院→关卡选择→第 2 关），`npm run typecheck` 与 `npm run release:wechat` 通过。主包 1.89 MiB / art 分包 9.26 MiB / 总包 11.15 MiB。发布后补测：`npm test`、`npm run test:levels`、`npm run test:archive`、`npm run art:verify` 全过；微信主线专项 30 项 0 失败、完整模拟器 121 项 0 失败（3 条截图缓存警告；四猫×20 招 51–56 FPS），见[微信测试报告](docs/wechat/wechat-test-report.md)。**0.5.0 已于 21:18 上传微信开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.5.0.json`；主包 1,956,403 B / art 9,713,021 B / 总包 11,669,424 B）；未设置体验版、未提审、未公开发布。

**微信开发版 0.4.3 · 2026-12-15** 在 0.4.2 基础上加入 **猫啃糖圆体**（74,020 B，280/280 覆盖，两份 OFL 许可）、**二十关验证版更新**（步数/种子/猫头鹰规则，仅浏览器）、**暹罗猫 4–5 重攻击背景全幅覆盖**与 **动画收招/待机缩放 P0**（[animation-continuity.md](docs/ui/animation-continuity.md)）。主包 1.81 MiB / art 分包 8.64 MiB / 总包 10.46 MiB，构建审计 22 项通过；`npm test`（20 项 Node 用例）、`npm run test:levels`（33 项 + 20 条路线）、`npm run test:archive` 29/29、`npm run art:verify` 均通过；上传前完整模拟器回归 **0 失败**（四猫 20 招、道具/满花、暂停/静音、待机打断、字体、WebAudio、无运行时错误；报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`）。**0.4.3 已于 20:05 上传微信开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.4.3.json`；主包 1,896,084 B / art 9,067,206 B / 总包 10,963,290 B）；未设置体验版、未提审、未公开发布。

**微信开发版 0.4.1 · 2026-12-15** 包含庭院主界面、9×9 棋盘、四种道具、满花胜利与消除手感 V1，并修复 **3/4 技能大背景只覆盖旧战斗区** 的问题（现全宽覆盖到屏幕顶部与两侧，HUD/棋盘/花环/道具保持上层；见 [skill-backdrop.md](docs/ui/skill-backdrop.md)）；主包 1.86 MiB / art 分包 8.65 MiB / 总包 10.50 MiB。`npm test`（含新增 `tests/skill-backdrop.cjs` 四猫 k=2/k=3 像素回归）、`npm run test:levels`、`npm run test:archive` 均通过；微信模拟器全量回归 120 项中 118 项通过（2 项为 DevTools 截图缓存重复，功能项全部通过、无运行时错误），`npm run test:wechat -- --garden-only` 19/19，并冻结实拍 k=2/k=3 全幅背景。0.4.1 已于 17:44 上传开发版（管理员确认，`execution_success`），未设置体验版、提审或公开发布。详见[微信测试报告](docs/wechat/wechat-test-report.md)、[庭院证据](docs/wechat/evidence/garden-0.4.0/)与[技能背景证据](docs/wechat/evidence/skill-backdrop/)。

**微信开发版 0.4.2 · 2026-12-15** 在 0.4.1 基础上加入 **普通猫头像可读性实装**（缩小约 16%、降低明暗反差、增加身份色留白；主界面 Canvas、微信原生棋盘与二十关页共用 `FaceCache.ts`，见 [cat-faces.md](docs/ui/cat-faces.md)）、**猫爪锤改为九宫格**与**二十关验证版**（仅浏览器）。主包 1.86 MiB / art 分包 8.65 MiB / 总包 10.51 MiB，构建审计 21 项通过；`npm test`（含 `tests/cat-faces.cjs` 头像像素回归与锤九宫格断言）、`npm run test:levels`（33 条规则 + 20 条路线）、`npm run test:archive` 29/29 通过。微信 0.4.2 主界面实拍可见新头像；上传前完整模拟器回归 0 失败（四猫 20 招、20 招 51–56 FPS、道具/满花/暂停/静音/字体/音频/无错误；报告 `outputs/Mimi/wechat-test/report-2026-12-15T10-34-33-282Z.json`）。**0.4.2 已于 18:41 上传微信开发版**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.4.2.json`；主包 1,941,284 B / art 9,068,645 B / 总包 11,009,929 B）；未设置体验版、未提审、未公开发布。

**微信开发版 0.4.0 · 2026-12-15** 首次上传庭院主界面（17:29，管理员确认）；主包 1.85 MiB，不含上述 3/4 技能背景全幅修复。

**微信开发版 0.3.0** 包含第一阶段对局拆分、9×9 棋盘和消除手感 V1。该次只上传开发版，不设置体验版、不提审、不公开发布。10:30 上传的 0.2.0 不包含这些修改。新的性能口径和结果见 [性能报告](docs/wechat/performance-report.md)。

- **Cocos Creator 3.8.8** 已从官方渠道安装到 `E:\CocosCreator\3.8.8`；工程可被 Creator 3.8.8 导入，CLI `--build` 构建成功（约 18–40 秒）。
- **微信开发者工具 2.02.2608070**（`E:\Tencent\微信web开发者工具`）已登录并打开工程；使用基础库 3.18.2，iPhone 12/13 390×844 模拟器。
- **微信构建**：`wechatgame` 2D 裁剪引擎（`cocos-js` 1.28 MiB）+ `art` 微信分包 + 子集字体。当前体积：**主包 1.81 MiB（≤4 MiB）、art 分包 8.64 MiB、总包 10.46 MiB（≤30 MiB）**。
- **微信模拟器实测**：四只猫切换、20 套攻击（真实触摸）、伤害与命中同步、随机待机/打断、暂停/恢复、静音与本地持久化、安全区/胶囊避让、中文字体、WebAudio 均通过；详见 [docs/wechat/wechat-test-report.md](docs/wechat/wechat-test-report.md)。
- **浏览器回归**：`npm test` 全部通过；与归档原版的战斗、血条和操作区对比 `npm run test:archive` 29/29 命中；布局测试 8 种机型比例通过。
- **历史上传记录**：0.4.3 于 20:05（`upload-0.4.3.json`）、0.4.2 于 18:41（`upload-0.4.2.json`）、0.4.1 于 17:44（`upload-0.4.1.json`）、0.4.0 于 17:29（`upload-0.4.0.json`）、0.3.0 于 12:04（`upload-0.3.0.json`）、0.2.0 于 10:30（`upload-0.2.0.json`）上传成功。均只上传开发版，未设置体验版、提审或公开发布。
- **真机性能/体验**：待用户扫码/打开体验版后在手机上确认并反馈；本轮未取得真实手机性能数据，报告未虚构（见 [docs/wechat/performance-report.md](docs/wechat/performance-report.md)）。
- **尚未执行**：正式提审、公开发布、微信认证、账号主体/备案/付费操作；需要用户确认与提供资料，见 [docs/wechat/materials-request.md](docs/wechat/materials-request.md) 与 [docs/wechat/release-runbook.md](docs/wechat/release-runbook.md)。
- **AppID**：当前沿用旧工程的小游戏 AppID `wx66cd1cd31cf399f8`（旧名「喵了个喵咪呀」）；新名称/是否改名需用户拍板。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| [FourPaws.ts](assets/scripts/FourPaws.ts) | Cocos 组件：加载 `art` 分包、离屏 Canvas 2D→动态纹理、安全区布局、触摸、生命周期、音频、诊断桥 |
| [Session.ts](assets/scripts/Session.ts) | 对局状态、输入、预览、队列、技能时间和命中结算，可脱离渲染运行 |
| [Grid.ts](assets/scripts/Grid.ts) · [FaceCache.ts](assets/scripts/FaceCache.ts) | 共用棋盘坐标、头像裁切和普通猫可读头像图集（108/128、alpha 0.87、身份色留白） |
| [NativeBoard.ts](assets/scripts/NativeBoard.ts) | Cocos 静止棋盘复用 81 个节点与同一张 512×128 可读头像图集 |
| [GardenLayout.ts](assets/scripts/GardenLayout.ts) · [Garden.ts](assets/scripts/Garden.ts) | 主玩法分区、坐标换算、图集绘制、桃花与胜利反馈 |
| [Game.ts](assets/scripts/Game.ts) | 连接对局与待机、界面和 Canvas 2D 绘制 |
| [Victory.ts](assets/scripts/Victory.ts) | 普通庭院与二十关验证页共用的胜利结算弹窗、时间轴和按钮命中区 |
| [HomeLayout.ts](assets/scripts/HomeLayout.ts) · [Home.ts](assets/scripts/Home.ts) | 小院安全区、双猫待机/点按、入口提示和缓存首页图层绘制 |
| [MapleLayout.ts](assets/scripts/MapleLayout.ts) · [MapleUI.ts](assets/scripts/MapleUI.ts) · [LevelHints.ts](assets/scripts/LevelHints.ts) | 390×844 枫林页面坐标/触摸换算、五种目标与道具的纯数据模型、关卡提示 |
| [MapleHomeView.ts](assets/scripts/MapleHomeView.ts) · [MapleBattleHUD.ts](assets/scripts/MapleBattleHUD.ts) · [MapleCanvasHud.ts](assets/scripts/MapleCanvasHud.ts) | 原生首页和战斗 HUD 控制器；浏览器 Canvas 兼容 HUD |
| [assets/art/maple/](assets/art/maple/) | 60 张枫林 UI 烘焙图、子集字体与可由 Creator 编辑的 `HomeView.prefab` / `BattleHUD.prefab`；生成工具 `tools/maple-ui-art.cjs`、`tools/maple-ui-prefab.cjs` |
| [LaunchLayout.ts](assets/scripts/LaunchLayout.ts) · [LaunchUI.ts](assets/scripts/LaunchUI.ts) · [LaunchView.ts](assets/scripts/LaunchView.ts) · [LaunchCopy.ts](assets/scripts/LaunchCopy.ts) | 启动页 390×844/短屏兜底布局、共用按下/弹窗状态机与 Canvas 兼容绘制、原生 Prefab 视觉镜像、忠告与 8+ 待核文案 |
| [assets/art/launch/](assets/art/launch/) | 7 张启动页运行时分层图、`LaunchView.prefab`；生成工具 `tools/launch-ui-art.cjs`、`tools/launch-ui-prefab.cjs`；源图与 CADPA 存档在 `docs/ui/launch-board/source/` |
| [App.ts](assets/scripts/App.ts) | 启动页 → 小院 → 战斗的流程状态、启动期音频/战斗静默与 320ms 防双击保护、暂停回小院出口，以及胜利弹窗的宿主返回接线 |
| [Board.ts](assets/scripts/Board.ts) · [Catalog.ts](assets/scripts/Catalog.ts) | 9×9 连通块/掉落/随机种子/档位伤害；四猫 20 招名称、命中时刻与总时长 |
| [SunAndMoon.ts](assets/scripts/SunAndMoon.ts) · [BallAndBear.ts](assets/scripts/BallAndBear.ts) | 四猫动作与特效、全屏终极、随机待机 |
| [Tail.ts](assets/scripts/Tail.ts) · [Drawing.ts](assets/scripts/Drawing.ts) | 尾巴分段/裁切/摆动；路径遮罩与兼容绘制（微信端强制回退 Path2D） |
| [Platform.ts](assets/scripts/Platform.ts) · [Layout.ts](assets/scripts/Layout.ts) · [Perf.ts](assets/scripts/Perf.ts) | 微信适配（存储/日志/更新/隐私/生命周期/音频）、安全区与胶囊布局、帧耗时采样 |
| [Sound.ts](assets/scripts/Sound.ts) · [Art.ts](assets/scripts/Art.ts) | [AudioBank](assets/scripts/AudioBank.ts) 播放采样，[AudioCues](assets/scripts/AudioCues.ts) 对齐动作，振荡器回退；94 张素材 key（27 张原图 + 60 张枫林 UI + 7 张启动页） |
| [assets/art/](assets/art/) · [assets/art/maple/](assets/art/maple/) · [assets/art/launch/](assets/art/launch/) | 27 张原始运行 PNG + 60 张枫林 UI Sprite PNG + 7 张启动页分层 PNG（保持原尺寸与坐标；CADPA 8+ 为原字节） |
| [art.meta](assets/art.meta) | 文件夹配置为 Asset Bundle `art`，微信目标使用小游戏分包配置 `auto_art_subpackage` |
| [settings/v2/packages/engine.json](settings/v2/packages/engine.json) | 2D 引擎裁剪（base/gfx-webgl/2d/ui/affine-transform/custom-pipeline） |
| [settings/v2/packages/builder.json](settings/v2/packages/builder.json) | Bundle 配置模板 `auto_art_subpackage`（wechatgame → subpackage） |
| [config/wechatgame.build.json](config/wechatgame.build.json) | 微信构建配置（AppID、竖屏、release、无 Cocos 插屏、md5Cache 关闭） |
| [assets-wechat/](assets-wechat/) | 微信构建后处理产物：`art/`（B 方案优化 PNG）、`fonts/`（TangYuan 主字体子集、备选字体与 OFL 许可、字体工具） |
| [tools/](tools/) | 预览/构建/优化/审计/微信自动化/版本号脚本 |
| [tests/](tests/) | 浏览器回归、布局、场景静态、归档对比、微信构建审计、模拟器回归 |
| [docs/wechat/](docs/wechat/) | 合规与提审、构建笔记、运行时审计、素材流水线、性能、测试证据、发布手册 |

## 微信小游戏架构

```
Session.ts（共享对局逻辑） → Game.ts（Canvas 2D 渲染）
   ↕ 运行时逐帧绘制，暂停时按需刷新（520×1024；微信 1x，浏览器 2x）
FourPaws.ts（Cocos 组件）
   ├─ art 分包预置 Prefab：HomeView（原生首页）/ BattleHUD（原生顶栏、目标、四道具）
   ├─ MapleLayout / MapleUI → 页面安全区、目标状态与提示；HomeView/BattleHUD 组件镜像真实对局
   ├─ 离屏 Canvas 2D → Texture2D.uploadData → 全屏 Sprite（战斗、UI 和动态棋盘）
   ├─ NativeBoard.ts → 4 个共享 SpriteFrame → 81 个静止棋子
   ├─ art 分包（assetManager.loadBundle('art', …) → bundle.load(key, ImageAsset)）
   ├─ GardenLayout.ts → 安全区内独立布局状态栏、战斗区、正方形棋盘与道具栏
   ├─ NativePanels → 波次与道具栏共用缓存纹理，文字、音效状态、选中或库存变化时更新
   ├─ 猫啃糖圆体 TangYuan 子集字体：wx.loadFont('fonts/mimi.ttf')，失败回退系统 KaiTi/雅黑
   └─ Platform.ts：wx.onShow/onHide/音频中断、WebAudio、本地存储、异常日志、更新、隐私钩子
```

- 浏览器试玩与微信构建共用 `Game.ts` 等核心脚本；浏览器预览工具 `tools/preview.cjs` 不经过 Cocos，便于 `tests/compare-archive.cjs` 逐像素复核。
- 主线首页与战斗 HUD 在 Cocos/微信中是 art 分包里的原生 Prefab 实例；首页和战斗的数值、提示与目标状态由 `Session / LevelRun` 结算后同步，UI 不重复计算或再扣血。浏览器 fallback 使用同一状态模型的 Canvas 绘制（`Home.ts`、`Game.ts`、`MapleCanvasHud.ts`）。模型与 Prefab 结构回归在 [tests/maple.cjs](tests/maple.cjs)。
- 原始素材保留在 `assets/art`；`build:wechat` 在 Cocos 构建后调用 `tools/optimize-art.cjs`，用 `assets-wechat/art` 的 pngquant 版本替换 `subpackages/art/native/<uuid>.png`，源图不变。
- **为什么继续用 Canvas 2D + 动态纹理**：暂停时只绘制一次遮罩，待机继续播放。每招性能独立记录，旧版模拟器滚动均值不能代表完整攻击。真机仍需确认；1x/1.5x/2x 带宽与降级方案见性能报告。
- 提审/发布构建（`npm run release:wechat`）在构建期替换为无诊断的 `Diagnostics` 模块，不暴露 `inspect/debug/key/__MIMI__`、不轮询测试命令、不写诊断存储，**与 `envVersion` 无关**（审核环境 `develop` 也关闭）；开发/体验构建（`npm run build:wechat`）保留诊断桥供自动化与真机排查。详见[构建变体说明](docs/wechat/build-variants.md)。

## 验证

```sh
npm test                 # 类型检查 + 浏览器预览 + 触摸/20招/待机/场景/布局回归
npm run test:archive     # 与归档原版逐像素复核 29 帧（需要本地 archive）
npm run test:build       # 微信构建产物审计（体积/分包/配置/字体/Set-spread 守卫）
npm run test:build:release # 提审构建静态审计（build/wechatgame-release）
npm run test:wechat      # 微信开发者工具模拟器自动化回归（需要登录并已构建）
npm run test:wechat:release # 提审构建在 DevTools develop 环境的无诊断运行检查
npm run test:all         # 以上三组（不含归档对比）
```

测试截图、报告与构建日志保留在 `E:\KamGame\outputs\Mimi\`（不提交 Git）：`wechat-test/`、`logs/`、`reports/`；关键证据的历史副本归档在 [docs/wechat/evidence/](docs/wechat/evidence/)。

## 微信构建与发布

完整步骤、上线前检查、体验版上传、提审/发布与回滚见 [docs/wechat/release-runbook.md](docs/wechat/release-runbook.md)；两个变体的原理、产物用途与验证见[构建变体说明](docs/wechat/build-variants.md)。

- 开发/体验构建：`npm run build:wechat`；产物 `build/wechatgame`，诊断开启，供 `test:wechat` / 预览 / 体验版上传使用。
- 提审/发布构建：`npm run release:wechat`；产物 **`build/wechatgame-release`**，诊断在构建期关闭，构建后自动审计。**上传审核只能用这个产物**，不能上传诊断开启的 `build/wechatgame`。两个产物均使用 `wx66cd1cd31cf399f8` 并在 `game.json` 声明 `art` 分包；构建标记、环境与步骤见[构建变体说明](docs/wechat/build-variants.md)。
- 本机登录：`wechatide -c DeepSeek login --type window`（登录态过期时）。
- 体验版上传：`npm run upload:experience`（上传后需在开发者工具/手机确认；正式提审与公开发布须先征得用户同意）。
- 发布资料、类目/主体/备案/版号/隐私要求与需用户确认项见 [docs/wechat/compliance-and-release.md](docs/wechat/compliance-and-release.md)、[docs/wechat/materials-request.md](docs/wechat/materials-request.md)、[docs/wechat/release-assets-and-copy-drafts.md](docs/wechat/release-assets-and-copy-drafts.md)。

## 许可与第三方

- 运行图片：来自已确认试玩版，原图保留在 `assets/art/`；压缩版由 `tools/optimize-art.py` 生成。
- 字体：当前使用 `assets-wechat/fonts/mimi-rounded-subset.ttf`（MaoKen TangYuan，OFL 1.1；缺的 `·` `½` `−` 从 LXGW WenKai 子集合并），许可随包复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt`；备选 LXGW/ZCOOL 许可也在 `assets-wechat/fonts/`。
- 引擎：Cocos Creator 3.8.8 内置引擎，按 Cocos 许可使用。
