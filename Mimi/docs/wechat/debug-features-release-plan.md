# 玩家可见“演示/试玩”功能与开发调试入口的正式版处理方案

> 对象：`E:\KamGame\Mimi`（Cocos Creator 3.8.8 + TS，微信小游戏目标）。
> 目的：回答“自由试玩、招式预览、慢放、自动播放等调试功能在正式版如何处理”，给出**保留开发能力、不直接删除**的构建开关/入口隔离方案。
> 说明：本文件只做评估与方案，**未改源码**；行号基于 2026-12-14 工作区。
> 落地状态（2026-12-16）：构建期发布开关与诊断隔离已实装，采用开发/体验（`npm run build:wechat`，诊断开启，`build/wechatgame`）与提审/发布（`npm run release:wechat`，构建期关闭诊断，`build/wechatgame-release`）双变体；本方案中“微信 release 环境”不再是提审保护，审核默认使用 `develop`。当前事实与验证见 [build-variants.md](build-variants.md)。
> 规则依据：[运营规范](https://developers.weixin.qq.com/minigame/product/)（2026-11-03）、[常见拒绝情形](https://developers.weixin.qq.com/miniprogram/product/reject.html)（2026-03-25）、[隐私/广告/分享相关官方文档]；另参考 2026 年开发者实测（二手，见文末）。

---

## 1. 事实基线（当前代码里到底有什么）

### 1.1 玩家可见的“试玩/预览/慢放/连播”

| 功能 | 当前文案/位置 | 行为 | 入口 |
|---|---|---|---|
| 自由模式/限步模式 | 底部按钮“自由试玩”“限步闯关”（`assets/scripts/Game.ts:603`；点击 `:689`） | `free=true`：无尽波次、HP 循环、不失败；`free=false`：6 步、HP 24、失败/重开 | 主界面底部第 3 个按钮；`init(free)` 切换 |
| 招式预览 | 主界面底部第 1 个按钮“招式预览”（`Game.ts:601`；点击 `:678-680`） | 进入 `showing=true` 演练模式：4 猫 × 5 档（2–3/4–5/6–7/8–9/10+），可点猫/档位重放招式；不结算、不扣步、不影响主盘进度 | 主界面按钮；预览中可切换猫/档位 |
| 连播（自动播放） | 预览模式底部“连播/停止”（`Game.ts:627`；点击 `:652-657`；自动推进 `:799-804, 824`） | 连续播放当前猫的 5 档招式（2–3 → 10+），到第 5 档或停止结束 | 预览模式底部 |
| 慢放 | 预览模式底部“慢放/正常”（`Game.ts:628`；点击 `:658`；`rate` 作用于 `tick` 的 `now += dt*rate`，`:735`） | `rate=0.5`，全部动画/伤害时序减半；并显示“½”标题（`:956`） | 预览模式底部 |
| 回到棋盘 | 预览模式底部“回到棋盘”（`Game.ts:629`；点击 `:659`；`resumePlay()` `:562-570`） | 退出预览，恢复进入前的 `s` 与 `active`；`init(free)` 重置 `rate=1`、`auto=false`、`paused=false` 等 | 预览模式底部 |
| 待机提示/随机待机 | 无按钮；主界面 3.5 秒无操作后高亮一组可选猫并显示白圈（`Game.ts:252-309`）；四猫随机待机（`BallAndBear.ts`/`SunAndMoon.ts` 的 `rests`） | 玩法提示/氛围，不改变规则 | 自动出现 |

**这些全部是玩家可见、可正常操作的游戏功能，不是隐藏调试开关。** 其中“自由试玩/招式预览/慢放/连播”只是命名和呈现方式容易被审核/新玩家误读为“测试/演示/调试”。

### 1.2 真正的开发/测试接口（不应进发布包）

| 接口 | 位置 | 作用 | 当前暴露面 |
|---|---|---|---|
| `game.inspect()` | `Game.ts:1010-1025` | 返回 `s/active/attack/now/auto/paused/showing/rate/free/over/rest/options` 内部状态 | 仅 `createGame` 返回对象；`FourPaws.ts` 存私有 `game`，**未挂 window**；`browser.ts` 挂 `window.mimi` |
| `game.debug` | `Game.ts:1026-1040` | `paperFrame()`、`start(i)`、`preview(k)`、`rests`、`cx/cy`、`setActive(id)` | 同上；`browser.ts` 下 `window.mimi.debug` 可达，测试脚本大量使用 |
| `game.key(code)` | `Game.ts:1005-1009` | 空格暂停、`r` 重开、`s` 慢放 | 仅 `tools/browser.ts:30` 绑定键盘；`FourPaws.ts` **未绑定** |
| `#studio` 模式 | `tools/browser.ts:39` | URL hash 含 `studio` 时不启动 `requestAnimationFrame` 循环，供测试手动 `tick/render` | 仅浏览器预览页；WeChat 构建入口 `FourPaws.ts` 不使用 |
| `window.mimi` / `window.loaded` | `tools/browser.ts:38` | 暴露游戏实例与加载标志 | 仅浏览器预览页；`FourPaws.ts` 不设置 |
| 测试 harness | `tests/run.cjs:26-53` | 用 `inspect/debug/key/window.mimi` + `#studio` 做触摸/状态断言 | 仅测试；依赖 `window.mimi` 与 dev 接口 |

**WeChat 生产入口 `FourPaws.ts` 现状（对发布有利）**：
- 只处理 Cocos 触摸（`:123-132`）与 `update`（`:134-139`）；无键盘监听、无 `window.mimi`、无 `#studio`、无 `debug/inspect` 调用。
- `declare const wx` 只使用 `wx.createCanvas`（`:31`）与 `wx.createWebAudioContext`（`:37`）；无网络/存储/登录/分享/广告。
- 但 `createGame()` 返回对象**无条件包含** `inspect/debug/key`（`Game.ts:1000-1040`），这些代码仍会进入 WeChat 构建包；虽然从 `FourPaws` 外部拿不到 `game` 引用，仍建议用开关裁掉，减少“隐秘入口/调试能力”的解释成本与包体。

### 1.3 其他相关事实

- 游戏画面**不显示游戏名/标题**；Cocos 加载节点只显示“猫咪准备中…”（`FourPaws.ts:83`），失败文案 `:117`；浏览器页标题在 `tools/shell.html:1`。无开始页/规则页；进入即棋盘；提示语“点相连的同种猫咪出击”（`Game.ts:955`）。2026-12-14 用 Playwright 打开 `preview/FourPaws.html`（390×844）实测：首屏只有“第 1 波 / 60 / 60”、右上暂停与底部“招式预览/换棋盘/限步闯关/静音”，**没有游戏名/Logo/开始按钮**（确认需在提审/备案截图前补标题/启动页）。证据（浏览器预览，非微信真机）：[主界面](evidence-policy/browser-main-390x844-20261214.png)、[招式预览](evidence-policy/browser-preview-mode-390x844-20261214.png)。
- 右上角暂停（`Game.ts:645-648` 触摸区 `x>444 && y<78`；绘制 `:912-913` 在 x=467..489, y=29..55）可能与微信胶囊重叠（详见 [wechat-runtime-notes.md](wechat-runtime-notes.md)）。
- 测试已覆盖：20 次预览（4 猫 × 5 档）、慢放、连播、回到棋盘恢复、暂停、重开、换棋盘、限步闯关、自由模式 500 次连点、360×640 实时触摸（`tests/game.cjs:49-118`）。**未覆盖**：慢放 + 连播同时开启后直接“回到棋盘”的状态复位（测试在退出前把 `rate` 切回 1）；未覆盖发布包无调试入口的静态检查；未覆盖“正常游玩可触发全部 20 招”的显式断言（预览模式可触发，正常模式由 2–3/4–5/6–7/8–9/10+ 五档触发，代码上可达成）。

---

## 2. 结论：哪些保留、哪些改名、哪些隔离

| 项 | 定性 | 正式版处理 | 理由 |
|---|---|---|---|
| 自由试玩/限步闯关 | **玩法模式**（非调试） | **保留**；建议“自由试玩”→“自由模式/无尽模式”；“限步闯关”可保留。写进简介、内容介绍、截图；审核员可自由切换 | 是两种正式玩法；但“试玩”易被理解为测试/演示版，与“不得为测试版”相冲突的观感 |
| 招式预览 | **玩家功能**（技能图鉴/练习场，非调试） | **保留**；建议改名“招式图鉴”或“猫猫练习场”；保留猫/档位选择、连播、慢放、返回棋盘；在简介/内容介绍/提审说明中明确为玩家功能 | 20 招均可在正常游玩触发，不是隐藏/未开放内容；无内购/解锁/排行，不存在借预览绕过付费/进度；改名+说明可消除“预览/测试”观感 |
| 慢放（0.5×） | **演示/观摩功能**（非调试） | **保留**（限定在招式图鉴/练习场内）；建议改名“慢速演示”；退出后强制复位 `rate=1` | 不改变正常模式；对玩家是“看清招式”的辅助；不要以快捷键/隐藏手势作为唯一入口 |
| 连播/自动播放 | **演示功能**（非媒体自动播放） | **保留**；建议改名“连续演示”；仅播放游戏内招式动画与触发的合成音效；**不自动播放 BGM/视频/语音**；退出即停 | 官方禁止的是“视频、音乐、语音等多媒体自动播放”；本功能是玩家点击触发的游戏动画序列，不是媒体自动播放。为稳妥：不要做“打开游戏自动连播”，不要在无交互时自动播放背景音乐；连播只能由玩家在练习场内点击启动 |
| 待机提示/随机待机 | 玩法提示/氛围 | **保留**；确保不是“测试动画展示” | 正常游戏引导；不绕过规则 |
| `game.debug` / `inspect` / `key` | 开发/测试接口 | **仅 dev/test 返回**；生产 `dev=false` 不返回/不暴露；构建产物静态断言 | 去除“隐藏调试能力”解释成本与包体；保留测试能力（通过 `browser.ts` 传 `dev:true`） |
| `window.mimi` / `#studio` | 测试入口 | 只存在于 `tools/browser.ts`（预览/测试），不进 WeChat 构建；不允许在 WeChat 入口出现 | 现状已隔离；加构建检查防回归 |
| 键盘快捷键（空格/R/S） | 开发便捷 | 只绑定在 `tools/browser.ts`；WeChat 不绑定（现状）；即使 PC 微信也不绑定 | 避免被当作隐藏调试入口；PC 小游戏如需键盘操作，另做正式键位与说明 |
| 隐藏手势/调试菜单（如需要真机诊断） | 开发能力 | **发布版不得存在**；开发/体验构建可通过构建标志 + `envVersion` 双条件开启；提审/发布构建在构建期替换诊断模块为 no-op；优先使用官方“开发调试”/vConsole/实时日志，不做游戏内调试 UI | 避免“隐藏入口绕过审核”红线（运营规范 2.5.8/2.5.19） |

**一句话**：自由模式、招式图鉴、慢速/连续演示都是**玩家功能**，保留并把它们“产品化、可解释、可截图、写进简介”；`inspect/debug/key/#studio/window.mimi` 是**开发测试能力**，只留在 dev/test 构建，生产构建不可达且可静态验证。

---

## 3. 规则映射与风险判断

| 官方规则 | 对本项目的含义 |
|---|---|
| 运营规范 2.11.1 / 常见拒绝 3.3.1：提交的小程序须是完成品，可打开、可运行，**不得为测试版** | 不能出现“测试/调试/预览/Demo/示例”式入口；不能只有演示模式而无可玩核心；“招式预览”若被理解为演示/测试入口会放大风险 → 改名“招式图鉴/练习场”并作为正式功能说明 |
| 运营规范 2.5.8：游戏测试行为（朋友圈二维码传播、恶意导流、隐藏测试内容绕审） | 不要把“招式预览”做成隐藏/测试内容；不要让测试二维码/测试包进入线上；不要用“预览版”分享给用户 |
| 运营规范 2.5.19：不得绕开/规避/对抗审核（含截屏对抗、人群/地域/IP 对抗、伪造资质、提交版本与实际版本不一致） | 发布包不得按审核员/环境隐藏测试入口；不要在审核时隐藏调试菜单、上线后再放开；不要用 `#studio`/隐藏手势进入“另一个版本” |
| 常见拒绝 3.2.4/3.2.8、运营规范 2.6：不得含测试类内容、违法/低俗/暴力等 | “测试类内容”主要指算命/星座等；调试面板/测试数据另按“完成品/测试版”处理。确保无 `undefined`、无占位文案、无 FPS 面板、无开发参数 |
| 运营规范 2.12.5 / 常见拒绝 3.5.2：禁止视频、音乐、语音等多媒体自动播放；不得用户不知情录音 | 本作无 BGM/视频/语音；合成音效均绑定触摸/攻击事件；连播=游戏动画序列，由玩家点击启动，不自动播媒体。**若以后加 BGM，必须等首次用户交互后再播** |
| 运营规范 3.2.10：广告不得误触/遮挡/中断；不得在“开始/继续”时弹广告 | 当前无广告；若接广告，招式图鉴/连播/慢放期间不弹插屏，不遮挡“开始/继续/模式”按钮 |
| 运营规范 3.2.6 / 3.6.6：健康游戏忠告与信息标识 | 预览/演示模式不能跳过开始前的健康忠告/适龄提示；平台启动页已展示；若未来加版号信息页，不得被预览入口绕过 |
| 运营规范 3.2.1：名称与内容关联；不得混淆 | “招式图鉴/练习场”是内容的一部分，与简介/截图一致即可；不要用“预览/测试”命名 |
| 平台审核实践（二手，2026）：FPS/调试面板、`undefined`、开发测试内容常见驳回 | 发布前 grep/人工检查构建产物，清理 `console` 调试输出、FPS、性能面板、`测试/调试/预览/Demo` 文案、`undefined` 占位；保留必要的错误日志到官方实时日志/日志管理器（如需） |
| 隐私/个人信息 | 调试/日志不得采集或上传用户信息/OpenID/设备标识；如加实时日志，仅必要错误信息，按隐私指引披露（若涉及） |

**关于“招式预览是否会被认定为测试/调试”**：截至 2026-12-14，未找到微信官方对“技能预览/练习场”这类玩家功能的禁止性条款；官方禁止的是“测试版/测试内容/绕审/隐藏测试内容”。因此关键不在“删掉预览”，而在**产品化与可解释**：玩家可正常从主界面进入、有明确玩法价值（查看/练习 20 招）、不是隐藏内容、不是测试数据、不绕过付费/进度、写进简介与提审说明、截图体现。若审核仍提出异议，可将其改为“图鉴/练习场”并调整文案与入口，而不是删除功能。

**关于“自动播放”**：不要把“连播”命名为“自动播放”（容易与“多媒体自动播放”混淆）；建议“连续演示”。确保：
- 不自动播放 BGM/视频/语音；
- 连播只由玩家点击启动，退出/切后台即停；
- 不因连播产生奖励、广告收益或解锁。

---

## 4. 构建开关与入口隔离方案（保留开发能力）

### 4.1 目标

- 测试/开发能力（`inspect`、`debug`、`key`、`#studio`、`window.mimi`、测试 harness、截图/状态注入）保留，测试脚本与本地预览继续可用；
- 提审/发布构建（不依赖 `envVersion=release`，审核默认 develop）中：**没有任何可达入口**，诊断模块构建期替换为 no-op；
- 不在审核时隐藏、上线后放开；不依赖“审核员不会发现”；
- 低风险、改动小、可静态验证。

### 4.2 推荐实现（最小改动，不改玩法）

1. **给 `createGame` 增加 `dev` 选项**（默认 `false`）：
   ```ts
   // 伪代码，示意；实际改动由主代理/源码负责
   export interface GameOptions { dev?: boolean }
   export function createGame(cv, A, makeCanvas, playTone, options: GameOptions = {}) {
     // ... 现有逻辑 ...
     const dev = options.dev === true;
     if (dev) (window as any).__MIMI_TEST__ = true; // 仅本地需要时
     const api = { clickAt, tick, render, init };
     if (dev) Object.assign(api, {
       key(code: string) { ... },
       inspect() { ... },
       debug: { paperFrame, start, preview, rests: duo.rests, cx, cy, setActive },
     });
     return api;
   }
   ```
   - `tools/browser.ts` 调用：`createGame(cv, A, canvas, audio.play, { dev: true })`；测试继续使用 `window.mimi` / `inspect` / `debug` / `key`。
   - `assets/scripts/FourPaws.ts` 调用：`createGame(cv, images, surface, this.audio.play)`（默认 `dev:false`）→ 返回对象不含 `debug/inspect/key`。
   - 注意：`FourPaws` 当前 `private game?: ReturnType<typeof createGame>` 的类型会变；按实际返回类型调整即可。`key` 在预览里也只在 `dev` 下存在（WeChat 不绑键盘，不影响）。
2. **`envVersion` 只用于开发构建内的诊断，不作为唯一安全边界**（2026-12-16 已实现：构建期变体见 [build-variants.md](build-variants.md)）：
   - 可用 `wx.getAccountInfoSync().miniProgram.envVersion`（`develop`/`trial`/`release`；[官方 API](https://developers.weixin.qq.com/minigame/dev/api/open-api/account-info/wx.getAccountInfoSync.html)）在 develop/trial 打印诊断或启用官方 vConsole；**不要**在 release 用 envVersion 打开调试 UI（审核环境/版本环境可能有差异，且属于隐藏入口）。
   - 若确实需要真机日志：用官方“开发调试”开关、`wx.getRealtimeLogManager`/`wx.getLogManager`、`wx.onError`/`wx.onUnhandledRejection`；仅记录错误/性能摘要，不采集用户信息/OpenID/AppID。
3. **构建脚本/发布检查（必须加）**：
   - 构建 wechatgame 后扫描产物（`game.js`/bundle/分包入口）：
     - 不得出现 `window.mimi`、`#studio`、`__MIMI_TEST__`、`paperFrame`、`setActive`、`inspect(`、`debug` 调试对象名（若编译压缩后保留）；
     - 不得出现 `FPS`、`vConsole`、`setEnableDebug`（除非明确经审核的日志能力）、`测试`、`调试`、`Demo`、`预览版`、`TODO`、`undefined` 可见文案；
     - 检查入口 `FourPaws.ts` 未绑定 `keydown`/`key`，未挂 `window`；
     - 断言游戏内可见文案与实际名称/简介一致（名称/“自由模式/招式图鉴/连续演示/慢速演示”）。
   - 建议把上述检查加入 `npm test` 或独立 `tools/check-wechat-release.*`（由构建/发布任务实现）。
4. **测试调整**：
   - 现有 `tests/run.cjs` 依赖 `window.mimi.inspect/debug/key/#studio`；`browser.ts` 传 `dev:true` 后无需改测试；若新增“生产模式”测试，可构建 `dev:false` 的预览页并断言 `window.mimi.inspect === undefined` / 无 `debug`。
   - 新增用例：① 预览中同时开启“慢速演示+连续演示”→ 点“回到棋盘” → `rate===1 && !auto && !showing && paused===false`，随后正常模式点击不会自动攻击；② 正常模式 4 猫 × 5 档均可触发（构造 2–3/4–5/6–7/8–9/10+ 连通块并按攻击时长等待）；③ 预览不改变正常盘面/步数/HP/波次（进入前保存、退出后恢复）；④ 连播不再自动开始时 `auto===false`；⑤ 切换自由/限步后 `rate/auto` 复位。
5. **不要做的事**：
   - 不要把调试入口做成“连续点击标题 7 次/长按角落”等隐藏手势进入生产包（违反 2.5.19 的绕审风险）；如真机需要，仅 develop/trial 构建提供，并在发布检查中断言不存在。
   - 不要在 release 通过 `process.env`/URL hash/远端开关开启调试功能。
   - 不要保留“测试/调试/预览版”类文案、FPS/帧率/坐标/碰撞盒显示。

### 4.3 入口与构建矩阵

| 构建/入口 | 入口文件 | 玩家功能（自由模式/招式图鉴/连续/慢速演示） | `inspect/debug/key` | `window.mimi`/`#studio` | 键盘快捷键 |
|---|---|---|---|---|---|
| 本地浏览器预览 + 自动测试 | `tools/browser.ts` → `preview/FourPaws.html` | 有 | **有**（`dev:true`） | 有（测试用） | 有（测试用） |
| 微信开发/体验构建（`build:wechat`，develop/trial） | Cocos `FourPaws.ts` | 有 | 开发/体验构建保留诊断 API 供自动化 | 无 | 无 |
| 微信提审/发布构建（`release:wechat`，develop/trial/release 均同） | Cocos `FourPaws.ts` + 提审 `Diagnostics` no-op | 有；**无任何调试 UI/入口** | **无**（`DIAGNOSTICS_BUILD=false` 且 `dev:false`） | 无 | 无 |

> 备注：`FourPaws.ts` 当前未绑定键盘；即使未来 PC 小游戏支持键盘，也不要把 `key()` 接到生产输入。若 PC 端要支持键位，另做正式、可说明、可截图的键位（例如空格=暂停，但不作为隐藏调试）。

### 4.4 若必须保留“真机诊断”的替代做法

- 优先：开发者工具模拟器 + 真机官方“开发调试”+ vConsole + `wx.getRealtimeLogManager` + 旧工程已验证的 `wx.onError`/`onUnhandledRejection` 诊断思路（旧工程 `mimi-platform.js` 的做法可参考，但不要沿用其 `console` 覆盖导致的启动问题；且新工程目前无启动诊断）。
- 次选：在 develop/trial 构建用构建标志（如 `MIMI_DEVTOOLS=1`）生成带“诊断”入口的包，release 构建不带；入口仅显示错误计数/复制诊断，不提供改数值、跳关、解锁、无敌等能力。发布检查必须证明 release 包无该入口。
- **禁止**：release 包内任何隐藏手势/后门/远程开关；审核版与线上版功能不一致。

---

## 5. 文案与界面调整建议（不改玩法，降低误读）

建议（由主代理/设计决定，研究不直接改）：

| 现文案 | 建议文案 | 说明 |
|---|---|---|
| 自由试玩 | **自由模式**（或“无尽庭院/自由庭院”） | “试玩”易被读成 demo/测试版 |
| 限步闯关 | **限步闯关**（保留） | 清晰 |
| 招式预览 | **招式图鉴**（或“猫猫练习场/招式演练”） | 玩家图鉴/练习功能，非“预览/测试” |
| 连播 / 停止 | **连续演示 / 停止演示** | 避免与“多媒体自动播放”混淆；明确玩家点击启动 |
| 慢放 / 正常 | **慢速演示 / 正常速度** | 演示辅助，不是调试 |
| 回到棋盘 | **返回棋盘** | 清晰；OK |
| 换棋盘 / 重来 | 保留 | OK |
| 静音 / 有声 | 保留 | OK |
| （新增）游戏名/Logo | 加载页/首屏显示「名称」；建议加“开始/模式选择”或至少标题 | 解决无游戏名、无启动页；便于截图/备案/审核 |
| （新增）规则提示 | 首次进入或“？”显示 2–3 行规则：点 ≥2 只相连同种猫 → 按数量 5 档出招；自由/限步；招式图鉴 | 帮助审核员/玩家理解；不遮挡首屏“开始” |

**提审说明（游戏内容介绍/版本更新说明）建议写清**：
- “《名称》为竖屏单人点消休闲游戏；点击至少两只相连的同种猫咪，按 2–3/4–5/6–7/8–9/10+ 五档触发 20 个招式；主界面可切换自由模式/限步闯关；‘招式图鉴’为玩家功能，可查看/连续演示/慢速演示四猫 20 招，不影响闯关进度与数值；无内购、无账号、无用户信息收集、无广告（如首版如此）。”
- 审核路径：打开即主界面 → 点任意相连同种猫 → 触发招式 → 底部“招式图鉴”可看全部 20 招 → 底部切换“限步闯关”体验 6 步/失败/重开。**不要写“测试/调试/预览入口”**；审核员无需特殊账号即可体验全部功能。

---

## 6. 建议的验收清单（发布前逐项）

- [ ] 提审/发布构建中 `FourPaws.ts` 无 `key`/`window.mimi`/`#studio`/`debug`/`inspect` 暴露；`Diagnostics` 为 no-op，且 `DIAGNOSTICS_BUILD=false` 使 `createGame` 不返回调试接口（`npm run release:wechat`、`npm run test:build:release`、`npm run test:wechat:release`）。
- [ ] 发布包字符串扫描：无 `window.mimi`、`#studio`、`FPS`、`测试`、`调试`、`Demo`、`预览版`、`undefined` 可见占位；无 `vConsole`/`setEnableDebug`（如无审核需要）。
- [ ] 玩家功能按钮文案改为“自由模式/招式图鉴/连续演示/慢速演示”（或经批准的等价文案），与简介/截图/内容介绍一致。
- [ ] 所有 20 招可仅通过正常游玩触发；招式图鉴不改变主盘 `s`/步数/HP/波次；退出后 `rate=1`、`auto=false`、`paused=false`、`showing=false`。
- [ ] 连播/慢放退出、切后台、重开、暂停、失败/胜利路径均复位；无自动播放 BGM/视频/语音；无音频自动触发。
- [ ] 游戏画面/加载页显示游戏名称；提审截图含名称；备案“玩法首图”满足后台要求（健康忠告+适龄+名称，见资产文档）。
- [ ] 右上角暂停避开胶囊；360×640、390×844、412×915、刘海/挖孔/安全区真机验证。
- [ ] 无“测试/调试”入口、无隐藏手势、无按 env/设备/审核员隐藏功能。
- [ ] 若接广告：不遮挡/不误触/不漂移/不在连播/图鉴/10+ 全屏演出中弹插屏；激励视频校验 `isEnded`。
- [ ] 若加分享：不强制/不诱导/不绑奖励；分享卡片与内容一致。
- [ ] 日志不采集/上传用户信息；如加实时日志，隐私指引同步更新。

---

## 7. 官方依据与参考资料

- 官方：
  - [微信小程序平台运营规范](https://developers.weixin.qq.com/minigame/product/)（2026-11-03）：2.11 可用性与完整性、2.12.5 自动播放、2.5.8/2.5.19 测试/绕审、3.2.10 游戏体验、3.2.6 信息标识、3.6 未成年人保护。
  - [微信小程序平台常见拒绝情形](https://developers.weixin.qq.com/miniprogram/product/reject.html)（2026-03-25）：3.2.1 诱导、3.2.2 广告、3.2.4 测试类内容、3.3 完成品、3.5.2 自动播放、3.6.5 icon、3.6.6 信息标识。
  - [小游戏隐私合规开发指南](https://developers.weixin.qq.com/minigame/introduction/guide/privacy.html)。
  - [wx.getAccountInfoSync](https://developers.weixin.qq.com/minigame/dev/api/open-api/account-info/wx.getAccountInfoSync.html)（用于 envVersion 诊断；不作发布后门）。
  - [wx.getRealtimeLogManager](https://developers.weixin.qq.com/minigame/dev/api/base/debug/wx.getRealtimeLogManager.html)、[wx.setEnableDebug](https://developers.weixin.qq.com/minigame/dev/api/base/debug/wx.setEnableDebug.html)。
- 二手（2026 年审核实践，仅参考）：
  - [用 AI 两天做出微信小游戏：从选题到提审，备案被驳回的坑](https://codqor.com/posts/ai-wechat-minigame/)（FPS 调试面板、`undefined`、开发测试内容属高风险；玩法首图三要素）。
  - [Web 游戏改微信小游戏：重构、备案到审核上线实录](https://justincourse.com/zh-hant/courses/ai-edge/wechat-minigame-port-review-launch)（2026-12-03；审核/备案/广告/单机实测）。
  - [Sud Tech 审核常见问题](https://developer.sud.tech/openpaas/minigame/introduction/minigame-integration-guide/review-faq.html)（“游戏内不可存在任何开发测试相关内容”；二手）。
- 本地只读：
  - 旧工程 `E:\Godot\Project\mimi\skills\mimi-game-dev\references\wechat-workflow.md`（微信开发者工具登录/上传/真机流程，可参考但不适用于新 Cocos 构建）。
  - 旧工程 `design\platform\wechat-cloud-save-v1\implemented.md`、`wechat-trial-startup-2026-10-24.md`（开发调试与诊断经验；旧工程曾因只读 `console` 覆盖导致启动问题，新工程不要照搬）。
