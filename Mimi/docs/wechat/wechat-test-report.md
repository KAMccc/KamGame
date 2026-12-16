# 微信开发者工具模拟器自动化回归报告

> **诊断/命令桥基于开发/体验构建**：本文使用 `mimi.diag`、`mimi.cmd`、`__MIMI__` 的测试均运行在 `npm run build:wechat` 的开发/体验构建（`build/wechatgame`）上；提审/发布构建（`npm run release:wechat`，产物 `build/wechatgame-release`）在构建期关闭诊断，即使审核环境为 `develop` 也不暴露这些通道。见 [build-variants.md](build-variants.md)。

## 2026-12-16 · 10+ 全屏终极 HUD 遮挡修复（本地构建）

- 问题：实际主线战斗中，四只猫的第五档（10+，k=4）全屏终极播放时，原生 `BattleHUD` 仍在 Canvas 上方，顶部栏、目标区、四道具和提示条盖住终极画面。修复见[终极 HUD 计划](../plans/active/2026-12-16-ultimate-hud-layering.md)与[证据目录](evidence/ultimate-hud-2026-12-16/README.md)。
- 修复：`Game.uiState().ultimate` 在 `attack.k===4` 时为真；`mapleBattleHudVisible` 统一判定原生 HUD 显隐；`FourPaws` 隐藏 `battleRoot`，Canvas 路径跳过 HUD 绘制并屏蔽顶部/目标/道具命中。终极结束/暂停/胜负恢复原逻辑；未改终极动画、时长、伤害/节奏、关卡、音频。
- 模拟器验证（当前 20:06 构建，`build/wechatgame` 主包 1.97 MiB / art 11.44 MiB / 总包 20.54 MiB）：
  - 四猫实际战斗 k=4 逐只触发（`holdUltimate` + 仅诊断可用的 `forceUltimate`）：`nativeHud=false` 4/4，终极结束后恢复 `true` 4/4；截图见 [cat1](evidence/ultimate-hud-2026-12-16/wechat-ultimate-cat1-ginger.jpg)、[cat2](evidence/ultimate-hud-2026-12-16/wechat-ultimate-cat2-siamese.jpg)、[cat3](evidence/ultimate-hud-2026-12-16/wechat-ultimate-cat3-cow.jpg)、[cat4](evidence/ultimate-hud-2026-12-16/wechat-ultimate-cat4-ragdoll.jpg)，均无顶部/目标/道具残留。
  - `npm run test:wechat -- --garden-only`：**51 项检查、0 失败、1 个截图缓存警告**（`home` 旧帧）；日志 `outputs/Mimi/logs/ultimate-fix-wechat-garden.log`，报告副本 [wechat-report-garden-only.json](evidence/ultimate-hud-2026-12-16/wechat-report-garden-only.json)。
  - 启动页、8+、首页清理、选关、第 1 关工具/路线/胜利/解锁、暂停/回院、音频与无错误检查均在本次回归中通过；启动页 8+ 用例首次运行受 DevTools 触控抖动影响，重跑通过。
- 浏览器/主机回归：新增 `tests/maple-ultimate.cjs`（真实 k=4 下 HUD 命中屏蔽、结束后恢复）与 `tests/host.cjs` 原生 HUD 显隐用例；`npm test` **46 项 Node + 全部浏览器/启动页回归**通过，`test:levels` **49 项 + 20 条路线**通过，`test:archive` **29/29**，`npm run build:wechat` 与 `npm run test:build` 通过。日志 `outputs/Mimi/logs/ultimate-fix-*.log`。
- 未验证：真机触控/性能/观感；模拟器截图窗口 324×701、固定 390×844；未上传、未提审、未推送。

## 2026-12-16 · 独立启动页「奶油棋盘」+ 首页清理 + 20 关主线（本地构建，未上传）

- 范围：主线/微信冷启动先进入独立启动页（A 奶油棋盘，`assets/art/launch/LaunchView.prefab` + 7 张分层图），真实点「开始游戏」只进现有小院；8+ 官方标识可打开适龄说明；首页按[首页清理计划](../plans/active/2026-12-16-home-placeholder-cleanup.md)移除占位入口/样例值；原 20 关主线、四道具、暂停/回院、静音、字体与音频保持。实现见 [launch-board.md](../ui/launch-board.md)，证据见 [launch-board-2026-12-16](evidence/launch-board-2026-12-16/README.md)。
- 构建：`npm run build:wechat` 成功；主包 **1.97 MiB（2,063,686 B）**、art 分包 **11.44 MiB / 94 图**（27 + 60 枫林 + 7 启动页）、总包 **20.54 MiB（21,534,042 B）**；字体 461/461、129,852 B；启动页 `launch art: 7/7 | CADPA SHA OK | hashes verified`。`npm run test:build` 通过（含启动页 7 图/CADPA/art bundle config/首页清理断言）；`npm run art:verify` status OK（仍只覆盖 27 原图）。日志：`outputs/Mimi/logs/launch-build-2.log`、`launch-test-build-2.log`、`launch-art-verify-2.log`，报告 `outputs/Mimi/reports/build-latest.json`。当前 `build/wechatgame` 为并行首页清理会话 18:44 在同一共享树上的等价重建（字节数相同，`home-cleanup-build.log`；`build-latest` 指向该次），`test:build` 与 `art:verify` 已在该 18:44 构建上复跑通过。
- 全量 `npm run test:wechat`（模拟器，非真机）：**162 项检查、0 失败、5 个截图缓存警告**；20 招全部命中，采样 **50–56 FPS**，最慢招 `火轮三撞` 最大帧 112 ms / p95 19 ms，每招 1 个长帧；`bootMs=1616 ms`；无运行错误、无控制台 error。报告 [report-2026-12-16T10-25-06-446Z.json](evidence/launch-board-2026-12-16/wechat/report.json)，日志 `outputs/Mimi/logs/launch-wechat-full.log`。
- 启动页实测：首屏为 `launch`；未触摸时 `track='' / plays=0 / created=false`；空白/8+ 不播放小院/战斗音乐；8+ 弹窗独占输入（面板点击不关闭/不开始，关闭钮回启动页，可反复开关）；木牌按下换图、移出恢复常态、移出抬起不进入；真实点开始后 `mode='home'` 且 `levelIndex=null`，首次只播 home 音乐、无 `close` 提示音；模拟器胶囊/安全区下 8+、标题、木牌、忠告均在屏内。
- 首页清理与回归：清理后的首页无占位入口/样例值，原占位位置无 toast/音效；设置、双猫、居中关卡入口、选关、主线进入正常；暂停/回院、静音、20 招、待机打断、布局、字体、WebAudio 全通过。证据截图见 [证据目录](evidence/launch-board-2026-12-16/README.md)（含 8+、按下、小院、暂停、最终棋盘）；部分截图因 DevTools 缓存重复仅记录 warning，未用重复帧冒充独立画面。
- 原主线战役（关卡 1 工具/路线/胜利/解锁/自动下一关/暂停回院）由 `--garden-only` 在同一构建上复跑：**51 项检查、0 失败、3 个截图缓存警告、9 张截图、bootMs=1633 ms**；报告 `report-2026-12-16T10-25-09-052Z.json`（证据副本 `wechat/report-garden-only.json`），日志 `outputs/Mimi/logs/home-cleanup-wechat-garden-3.log`（并行首页清理会话执行，使用同一 `wechat-test.cjs`）。已知 devtools 截图/触控桥偶发抖动；短招采用 `start.begin` 轨迹与真实触摸双重观测，胜利就绪状态在胜利窗内以 250ms 诊断发布，未修改玩法时序或放宽产品断言。
- 浏览器门禁（当前树重跑）：`npm test`（44 项 Node + 全部浏览器回归，含 `tests/launch.cjs` 11 项静态 + 7 屏型真实触摸）、`npm run test:levels`（48 项 + 20 条路线）、`npm run test:archive`（29/29）、`npm run test:audio`。日志 `outputs/Mimi/logs/launch-final-npm-test.log`、`launch-final-levels.log`、`launch-final-archive.log`、`launch-final-audio.log`、`launch-final-evidence.log`。
- 未验证：真机触控/音频/字体/性能/安全区；8+ 弹窗正文仍为 `approved:false` 待核；模拟器固定 390×844，长短屏由浏览器截图 + 布局单测覆盖。

## 2026-12-16 · 枫林小径首页与二十关战斗原生 UI（本地实现，未上传）

- 范围：按 [实装交接](../ui/maple-cocos-handoff.md)把 Cocos/微信首页和 20 关主线战斗 UI 替换为原生 Prefab
  （`assets/art/maple/HomeView.prefab`、`BattleHUD.prefab` + `MapleHomeView.ts` / `MapleBattleHUD.ts`）。
  顶栏、五种目标（箱/花、冰/芽、青/金鱼、完整火力条、伤害+可选鱼加成）、四道具、选关、暂停/静音、失败与
  现有胜利流程均接真实 `Levels / Session / LevelRun`；浏览器预览仍走 Canvas 兼容路径。实现见
  [maple-ui.md](../ui/maple-ui.md)。
- 资源：art 分包共 87 图（27 张既有 gameplay 图 + 60 张枫林 UI Sprite），主包 1.94 MiB / art 10.56 MiB /
  总包 19.60 MiB；字体子集 409/409、113,148 B。`npm run build:wechat` 成功，`npm run test:build` 23 项通过，
  `npm run art:verify` status OK（27 张原图 PSNR/SSIM 仅有既有的 alpha 量化警告；87 图引用完整）。
- 浏览器门禁：`npm test` 37 项 Node 用例（含新增 [tests/maple.cjs](../../tests/maple.cjs) 6 项模型/Prefab 检查）
  与全部浏览器回归通过；`npm run test:levels` 46 项 + 20 条触摸路线通过；`npm run test:archive` 29/29。
  日志：`outputs/Mimi/logs/maple-final-test.log`、`maple-final-levels.log`、`maple-final-archive.log`。
- 原生 Cocos 运行时检查（额外本地脚本，Cocos 3.8.8 web-mobile 调试构建）：40 项通过。覆盖首页 Prefab、选关与
  锁关、第 1 关 7 箱/3 花 4 箱换帧、第 2 关 9 冰/7 芽 2 冰、第 3 关金鱼、第 4 关 0→44/90 填充、第 5 关
  0→66/140→116/140/已加 30、正常路线与 `l5NoFish` 均胜、18 目标两行（17/19 关）、四道具选中/结算扣量、失败重试、
  胜利下一关/返回与进度恢复；结果见[证据目录](evidence/maple-ui-2026-12-16/README.md)。
- 微信模拟器：新增 native 首页/战斗 HUD 的 Prefab 加载与输入；完整 `npm run test:wechat` **144 项 0 失败、
  0 截图缓存警告**，报告 [report-full-wechat.json](evidence/maple-ui-2026-12-16/report-full-wechat.json)。首页提示、
  猫点按、锁关、进入第 1 关、四道具、暂停/回小院、重进、四猫×20 招、WebAudio、布局/字体等全部通过。主线专项
  另以 `npm run test:wechat -- --garden-only` 验证过同路径，最终状态以本报告为准。测试脚本在冷启动/输入前把
  微信开发者工具项目窗口置前，并用持久音效 cue 识别瞬时猫动作，消除 DevTools 后台节流造成的偶发误判。
  四猫 20 招采样 50–56 FPS（平均 54，20 次；最长单帧 141 ms），与既有模拟器记录同一量级，真机仍待验证。
- 截图与状态：[maple-ui-2026-12-16](evidence/maple-ui-2026-12-16/README.md) 含 18 张微信模拟器截图（含首页、
  五种目标开局/进行中、混合关两种结局、第 17/19 关两行 18 目标）、20 张 Cocos web-mobile 原生截图、对照图与
  每次截图的 diag 状态。证据采集时预置 `unlocked=20` 以在单轮覆盖所有关卡；新玩家锁关/进度由自动化测试覆盖。
- 未验证：真机性能/触感/音频、上传体验版、提审/发布/推送。既有胜利弹窗在通关时隐藏原生 HUD，完成态目标条
  由运行时断言覆盖，未另拼“完成”截图。

## 2026-12-16 · 入选配乐与音效接入（本地构建）

- [构建报告](../../../outputs/Mimi/reports/build-2026-12-16T04-13-26-674Z.json)及静态审计通过。主包 1.90 MiB，art 分包 16.14 MiB，总包 18.04 MiB。分包中 59 个 WAV 共 7,214,168 B，与[入选清单](../../audio/manifest.json)逐一核对。构建与自动化报告保存在本机。
- [首次回归](../../../outputs/Mimi/wechat-test/report-2026-12-16T04-09-53-169Z.json)等候「火轮三撞」结束时未取得新诊断，超时退出。该次未完成，未确定超时原因。测试脚本增加临时开声和结束时恢复静音偏好，重新构建后完整复跑。
- [完整回归](../../../outputs/Mimi/wechat-test/report-2026-12-16T04-13-50-205Z.json)通过 144 项，失败 0。四猫 20 招均核对音源 ID，38 个命中点通过时序检查。最后一次开声诊断有 365 次播放调度、170 个招式片段，音源读取失败 0，未捕获运行异常。暂停恢复、静音切换和持久化通过。结束后复查模拟器的 mimi.sound 为 false，与测试前一致。脚本会重置模拟器主线进度。
- 招式采样 50–56 FPS。「超级世界波」最长单帧 125 ms，P95 为 19 ms。8 次截图有 4 条缓存帧警告，涉及入场和橘猫、奶牛猫、布偶猫大招，不能用这四张截图验收视觉。命中与播放判断读取运行诊断。
- 桌面浏览器另测音频输出非零、静音归零、刷新保持静音。模拟器数据只覆盖调度和读取。未上传或推送手机预览。真机首响、外放、来电恢复及长时间循环留待实听。调整与验证步骤见[音乐与音效维护手册](../design/audio.md)。

## 0.5.0 主线 20 关发布 · 2026-12-15（速度优先）

- 范围：小院首页主按钮改为 20 关主线；接入关卡进度/解锁/当前关存档、首页动态关号、20 关选择（仅解锁可进）、通关后下一关、暂停与结算回小院；波次和自由切关保留为开发预览。新增特殊棋子图集后 **27 张素材**，字体子集 **404/404、111,840 B**。
- 发布时验证：`npm run typecheck` 通过；主线浏览器冒烟通过（首页→第 1 关→通关→进度 2→4 秒自动下一关→暂停回小院→关卡选择→第 2 关）；`npm run release:wechat` 构建+审计通过。按用户“速度优先、不要做过多验证”的要求，发布时**未重跑**完整回归；发布后补测已完成，见下方「0.5.0 主线补测」与[证据目录](evidence/mainline-sim-2026-12-15/README.md)。
- 0.5.0 微信构建：27 张图；主包 1.89 MiB / art 9.26 MiB / 总包 11.15 MiB；字体 111,840 B。
- 0.5.0 上传：管理员确认 `execution_success`，回执 `outputs/Mimi/upload/upload-0.5.0.json`（主包 1,956,403 B / art 9,713,021 B / 总包 11,669,424 B）。未设置体验版、未提审。
- 以下 0.4.3 版本记录保留为历史，旧统计不改。

### 0.5.0 主线补测 · 2026-12-15 21:32–22:01

- 浏览器：`npm test` 全过（24 项 Node 用例 + 首页、主线进度、20 招预览、道具、待机、场景与 8 屏布局）；`npm run test:levels` 40 项规则/进度用例 + 20 条真实触摸路线全过；`npm run test:archive` 29/29；`npm run art:verify` 27 张通过（仅有 alpha 量化警告）。
- 微信主线专项 `npm run test:wechat -- --garden-only`：**30 项 0 失败**、2 条 DevTools 截图缓存警告。覆盖首页→关卡选择/锁关→第 1 关（15 步、四道具）→锤/洗牌/消行各耗 1 步→真实路线通关→结算文案→解锁进度 2→4 秒自动下一关→存档→暂停/回小院→重进保存的第 2 关；无运行时错误、console 无 error。
- 微信完整 `npm run test:wechat`：**121 项 0 失败**、3 条截图缓存警告；四猫×20 招（伤害/命中时序/每招性能）、4 个 10+ 定格状态、回棋盘恢复、正常触摸、待机打断、暂停/继续、暂停回小院、静音/恢复与持久化、WebAudio、无错误。20 招 **51–56 FPS**，最慢单帧 107 ms（`喵喵发球`）。
- 报告、日志与新鲜截图见[主线模拟器证据](evidence/mainline-sim-2026-12-15/README.md)；截图缓存只影响定格/战斗截图取帧，不影响玩法与运行时检查。
- 真机性能/手感与后 19 关的微信逐关通关仍未覆盖；第 1 关真实路线已覆盖主线解锁、存档和自动下一关闭环。

## 小院首页 · 2026-12-15（0.4.3 版本 · 历史）

- 实现：浏览器与微信先进入小院，采用 D 按钮质感与 E 图标；主按钮进入现有波次玩法。资源、礼盒、关卡、猫咪、衣橱、商店为样例外显或轻提示，设置接真实音效。暂停卡下部有「回小院」，胜利弹窗的「返回」经 App 回小院；首页期间隐藏 Cocos 原生棋盘和面板。详见 [小院首页](../ui/home/README.md) 与 [App.ts](../../assets/scripts/App.ts)。
- 浏览器回归：`npm test` 通过（新增 `tests/home.cjs`：真实触摸走完首屏提示、两只猫点按、进入战斗、暂停回小院、胜利弹窗返回、320×568 缩放；`tests/layout.cjs` 覆盖 8 种屏型）。`npm run test:archive` 29/29。
- 微信构建：`npm run build:wechat && npm run test:build` 通过，构建审计 22 项；26 张素材，主包 1.85 MiB / art 9.2 MiB / 总包 11.06 MiB；字体 329/329（88,772 B）。本次未改版本号、未上传。
- 微信模拟器：`npm run test:wechat -- --garden-only` **27 项全过、0 失败**（报告 `outputs/Mimi/wechat-test/report-2026-12-15T12-48-50-600Z.json`；证据 [home-sim-2026-12-15](evidence/home-sim-2026-12-15/report.json)）。覆盖微信真实触摸进入首页、首页入口轻提示、猫点按、进入战斗、四个道具、满花胜利、新结算弹窗内容和下一波、暂停/继续、暂停卡回小院后重新开局、安全区/字体/音频/无运行时错误。胜利弹窗「返回」回小院由浏览器 `victory.cjs` 与 `home.cjs` 验证，模拟器本轮未单独点该按钮。并行测试冲突已通过 `tools/wechat-test.cjs` 的独占锁避免。

## 胜利结算弹窗 · 2026-12-15（0.4.3 版本 · 历史）

- 实现：普通庭院和二十关浏览器验证页共用 [Victory.ts](../../assets/scripts/Victory.ts) 居中弹窗；`Session.ts` 记录 `winnerCat`；`Game.ts` 在结算期间拦截棋盘、暂停、道具和关卡导航，隐藏原生棋盘/面板后由 Canvas 绘制遮罩与弹窗。动画约 1 秒，0.9 秒后接受点击；返回统一走 `onHome`，普通入口由 [App.ts](../../assets/scripts/App.ts) 回小院。二十关独立页没有小院，只发出返回事件；「全部通关」与正式关卡存档未接。详见 [victory.md](../ui/victory.md)。
- 浏览器回归：`npm test` 通过（新增 `tests/victory.cjs`：早于 0.9 秒的点击无效、空白/背景操作不关闭、返回只触发一次并锁定、下一波正常、`mode === 'home'`）；`npm run test:levels` 33 项规则 + 20 条真实触摸路线通过；`npm run test:archive` 29/29。
- 微信构建：`npm run build:wechat && npm run test:build` 通过，构建审计 22 项；26 张素材，主包 1.85 MiB / art 9.2 MiB / 总包 11.06 MiB；字体 `fonts/mimi.ttf` 为 329/329（88,772 B）。本轮未改版本号、未上传。
- 微信模拟器：并发期间的异常报告只作过程记录，不作为功能结论。独占重试 `npm run test:wechat -- --garden-only` 27 项全过（同一份[小院首页记录](evidence/home-sim-2026-12-15/report.json)），已检查结算弹窗文案、目标和下一波；本轮未在模拟器单独点击胜利「返回」，该入口由浏览器 `victory.cjs` / `home.cjs` 覆盖。模拟器截图见 [04-garden-win.jpg](evidence/home-sim-2026-12-15/04-garden-win.jpg)。

## 动画收招与待机缩放 P0 · 2026-12-15 19:30–19:42（已随 0.4.3 上传）

- 用户反馈：猫在释放技能、待机休憩时会缩放/位移后闪回；复核指出待机外层额外缩放（猫 1.10、敌人 1.17，攻击 1.00）、四猫收招姿态不一致、布偶 k=4 全屏/庭院两套坐标系。P0 已在 [animation-continuity.md](../ui/animation-continuity.md) 记录根因与改法。
- 改法：`Game.ts` 以模拟时间做 120ms smoothstep 补间（仅 `live && !opts.levels`）；`Catalog.ts` 新增 `homePoses`；橘猫/暹罗 `back()` 收到 `duration - 100ms` 内并回各自基准；奶牛/布偶的结束姿态在最后 100ms 回到 `idle` / `hug`；布偶 k=4 在 2300–2450ms 用 `GardenLayout` 推导的变换回到庭院落脚点，未按分辨率写死补偿。
- 验证：`npm test` 全过（20 项 Node 用例、320 组档位/伤害等）、`test:levels` 33 项 + 20 条路线、`test:archive` 29/29；`npm run release:wechat && npm run test:build` 22 项审计通过；`npm run art:verify` 通过；完整 `npm run test:wechat` 0 失败（报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`）。已随 0.4.3 开发版上传。
- 未实施：`back()` 内部收招过渡、布偶巨熊内部姿态切换、同猫/换猫/休憩过渡、休憩首尾挤压缩放、`tests/animation-continuity.cjs` 全量用例；P1 需继续。

## 全游戏字体切换为猫啃糖圆体 · 2026-12-15 19:20–20:05（已随 0.4.3 开发版上传）

- 用户要求：整个游戏字体替换为第三个候选「猫啃糖圆体」（MaoKen TangYuan；OFL 1.1，可商用）。主字体从 LXGW 文楷子集改为 `assets-wechat/fonts/mimi-rounded-subset.ttf`（family `MimiRoundedSubset`，normal 字重，74,020 B）。源字体缺 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212)，由已有 LXGW 文楷子集裁出这 3 个字形、缩放到 TangYuan 的 1024 UPM 后用 `fontTools.merge` 合并；最终子集 280/280 无缺字，name 表追加 LXGW 版权声明；报告 `subset-report.json` 记录 `missing_from_source_count=3`、`output_uncovered_count=0`、`merged_glyphs`。构建同时复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt`（两份 OFL 许可）。
- 一并替换：浏览器预览与二十关页内嵌同一子集并以 normal 字重使用（`tools/preview.cjs` / `tools/browser.ts` / `tools/level-view.ts`；`#studio-archive` 故意保留系统字体供归档对比）；`tools/garden-atlas.cjs` 烘焙 `assets/art/garden.png` 时把工具名、「胜利」、「下一波」改为同一字体，随后用 `optimize-art.py --scheme B` 更新微信压缩图和 `manifest.json`。Cocos 加载页 `Label` 仍是引擎默认字体。
- 字形检查与修正（用户两次反馈）：用户先指出工具名「乱」「锤」像缺笔，随后指出加粗后字大小仍不一致。复查确认：烘焙图集的工具名「重新打乱/猫爪锤/消一行/消一列」和「胜利/下一波」不在 `assets/scripts` 的字符串里，而原 `font-coverage.cjs` 只扫描 TypeScript 字面量，导致字体子集漏掉其中 6 个字（乱、锤、消、列、胜、利）。这些字在浏览器和微信用回退字体渲染，与 TangYuan 混排，所以看起来笔画不全、字号/字形不一致；不是 UI 框太小，也不是 TangYuan 源字体缺字（全字体与子集放大后轮廓完整）。改法：`tools/font-coverage.cjs` 从 `docs/ui/concepts/garden.html` 的工具名数组和 `garden-meters.js` 的「胜利」「下一波」提取烘焙文字并纳入子集扫描；重新生成 TangYuan 280 字符子集；`tests/session.cjs` 新增烘焙图集文字覆盖回归；`tools/garden-atlas.cjs` 把 `.tool`、`.next`、`.victory .award text` 的烘焙字重设为 `700`（浏览器合成加粗），重新烘焙 `assets/art/garden.png` 并重编码微信压缩图。另把 `Garden.ts` 的主界面分数/道具次数（原固定 Arial）也改为同一字体。
- 浏览器回归：`npm test` 全过（20 项 Node 用例，含新增的烘焙图集文字覆盖回归；320 组档位/伤害、81 格触摸、四道具/满花、头像、技能背景、8 种布局）；`npm run test:archive` 29/29；`npm run test:levels` 33 项 + 20 条路线通过。最终浏览器实拍 `preview/garden/start.png` 与 `docs/wechat/evidence/font-specimen.png`（TangYuan 主字体行在首位）已更新；修复前后工具名对比见 `preview/font-compare/labels-before-after.png`。
- 微信构建与审计：`npm run build:wechat && npm run test:build` 通过，构建审计 **22 项**（新增/改为校验 TangYuan 主字体与两份许可）；最终 280 字符字体 + 图集重建后再次通过：主包 **1.81 MiB** / art 分包 **8.64 MiB（22 张）** / 总包 **10.46 MiB**；字体 `fonts/mimi.ttf` 74,020 B。`npm run art:verify` 通过（garden 压缩图 PSNR 42.5/35.3，哈希与清单一致）。
- 微信模拟器：`npm run test:wechat -- --garden-only` 在较早的 274 字符 TangYuan 构建上首轮全部通过（19 项：字体 `MimiRoundedSubset` 加载成功、`fontWeight` normal、安全区/胶囊、道具/满花/下一波、暂停/恢复、无错误、console 无 error；报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-31-43-779Z.json`，实拍在 `outputs/Mimi/wechat-test/screens-2026-12-15T11-31-43-779Z/`）。补齐 6 个烘焙图集字、调整主界面数字与图集字重并重建后，0.4.3 构建（`build/wechatgame/fonts/mimi.ttf` 74,020 B，SHA-256 与当前子集一致）的完整 `npm run test:wechat` **118 项 0 失败**（报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`；字体检查为 `MimiRoundedSubset`，并覆盖四猫×20 招、道具/满花、暂停、静音、布局、音频等）。最终浏览器实拍见 `preview/garden/start.png`，修复前后工具名对比见 `preview/font-compare/labels-before-after.png`。未做真机验收。
- **0.4.3 开发版已于 2026-12-15 20:05 上传成功**（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.4.3.json`；描述「猫啃糖圆体、暹罗4-5背景与动画收招P0 0.4.3 开发版」；上传体积主包 1,896,084 B / art 9,067,206 B / 总包 10,963,290 B）。该版本连同并行会话的暹罗 4–5 背景、动画等改动一起保留，本次字体切换未回退其他会话改动；未设置体验版、未提审、未公开发布。字体方案与复现步骤见 [assets-wechat/fonts/README.md](../../assets-wechat/fonts/README.md)。

## 暹罗猫小院第一轮 C · 2026-12-15（仅本地浏览器）

[独立样件](../ui/siamese-v1/cycle/index.html)在 Chrome 和 Edge 默认本地文件权限下通过显示、触摸、自动行为、半速和逐帧检查。A 站姿与 B 睡姿回归通过。见[复测步骤](../ui/siamese-v1/cycle/README.md)。此次没有改动运行包，未运行微信开发者工具或真机测试。

## 暹罗猫 4–5 重攻击背景全幅覆盖 · 2026-12-15 18:47–19:00

- 用户反馈：暹罗猫 4–5 重攻击（k=1，「破空重扑」）有蓝色背景层，但只覆盖旧战斗窗口，边缘露出庭院底图。排查：四猫 4–5 中只有暹罗的 `heavy` 有背景罩层（`#173565`，alpha 0.175，原矩形 `0,77,520,282`）；橘猫、奶牛猫、布偶猫同档位只有角色与招式特效，没有背景替换。
- 改法：`Game.ts` 的 `bleed` 条件扩展到 `k===1 && active===1`，`SunAndMoon.ts` 的 `heavy(t, bleed?)` 填充整段全幅区域；旧预览/归档/二十关和其他猫保持原状。详见 [skill-backdrop.md](../ui/skill-backdrop.md)。
- 回归：`tests/skill-backdrop.cjs` 增加暹罗 k=1 顶部左/中/右像素断言（保留四猫 k=2/k=3）；`npm test` 全过（19 项 Node 用例、320 组档位/伤害、81 格触摸、四道具/满花、头像、技能背景、8 种布局）；`npm run test:archive` 29/29；`npm run test:levels` 33 项 + 20 条路线通过；`npm run release:wechat` 构建审计 21 项通过（主包 1.86 MiB / art 8.65 MiB / 总包 10.51 MiB）；完整 `npm run test:wechat` 0 失败（四猫×20 招、道具/满花/暂停/静音/字体/音频/无错误、9 张截图；报告 `outputs/Mimi/wechat-test/report-2026-12-15T10-54-41-387Z.json`）。
- 已随 0.4.3 开发版上传（2026-12-15 20:05）。浏览器实拍见 [after-garden-cat1-k1.png](evidence/skill-backdrop/after-garden-cat1-k1.png)。

## 0.4.2 完整回归与开发版上传 · 2026-12-15 18:33–18:41

- 构建：`npm run release:wechat`（Cocos Creator 3.8.8），版本 0.4.2；主包 1.86 MiB / art 分包 8.65 MiB（22 张）/ 总包 10.51 MiB；静态审计 21 项通过。
- 浏览器：`npm test` 全过（19 项 Node 用例、320 组档位/伤害、81 格触摸、四道具/满花、四猫头像、技能背景、8 种布局）；`npm run test:levels` 33 项 + 20 条路线通过；`npm run test:archive` 29/29。
- 微信模拟器：完整 `npm run test:wechat` **0 失败**（四猫×20 招、20 次真实触摸攻击、伤害时序、4 个终极截图、待机打断、暂停/恢复、静音与持久化、道具与满花/下一波、安全区/字体/WebAudio、无运行时错误、9 张截图）；20 招 51–56 FPS、每招 1 次长帧（最慢「星河神爪」maxFrameMs=107）。报告：`outputs/Mimi/wechat-test/report-2026-12-15T10-34-33-282Z.json`。
- **0.4.2 已于 2026-12-15 18:41 上传微信开发版**（管理员确认，`execution_success`；taskId `confirmation_upload_3e0cfcf9-58fe-40ed-bbf7-59b0b088b245`；回执 `outputs/Mimi/upload/upload-0.4.2.json`；上传体积 11,009,929 B：主包 1,941,284 B / art 9,068,645 B）。未设置体验版、未提审、未公开发布。二十关验证版与怪物原型仍未进入微信包。

## 猫爪锤九宫格 · 2026-12-15

- 用户要求：猫爪锤从只敲目标一格改为敲掉九宫格。
- 改法：`Board.ts` 的 `toolCells(1, i)` 返回目标格周围 3×3 的格子，棋盘边缘按现有格子裁剪；目标格猫咪照常出招，清除格数沿用现有强制出招规则计算档位和伤害（中心 9 格为 8–9 档、18 点，角上 4 格为 4–5 档、4 点）。道具次数不变，瞄准高亮与落下结算共用该函数。
- 回归：`npm test` 全过（19 项 Node 用例，含新增九宫格与边缘裁剪断言；320 组档位/伤害、81 格触摸、四道具/满花等）；`npm run test:archive` 29/29；`npm run build:wechat && npm run test:build` 静态审计 21 项通过（主包 1.86 MiB / art 8.65 MiB / 总包 10.51 MiB）；`npm run test:wechat -- --garden-only` 功能项全部通过：锤击右下角 4 格使进度 60→56，随后行/列/行/列依次为 56→38→20→2→0，满花与下一波正常。唯一失败项 `fresh screenshot paused` 是 DevTools 截图缓存返回 `garden-win` 重复帧（历史已知现象），不是玩法或运行时错误。
- 本次改动已并入 0.4.2；最终完整回归与开发版上传见上节。

## 普通猫头像可读性实装 · 0.4.2 · 2026-12-15 17:50–18:20

- 用户设计：普通猫头像缩小约 16%、降低明暗反差、增加颜色留白（对照图见 [design-comparison.png](evidence/cat-faces/design-comparison.png)）。改法：共享 [FaceCache.ts](../../assets/scripts/FaceCache.ts) 生成 512×128 图集（每猫 128，头像 108、alpha 0.87、圆角身份底色 `#ffbc60/#8ecdee/#bbd76f/#ff9db8`）；主界面 Canvas（`Game.ts` 的 `ownFaces`）、微信原生棋盘（`NativeBoard.ts`）与二十关页（`tools/level-view.ts`）共用；旧预览/归档与关卡「原版」保留全脸。只改普通猫头像，棋局/输入/时序/特殊棋子/20 招不变。
- 浏览器：新增 [tests/cat-faces.cjs](../../tests/cat-faces.cjs)（随 `npm test`）校验图集与主界面四猫渲染像素；`npm test` 全过（含锤九宫格、头像、技能背景、19 项 Node 用例）、`npm run test:levels` 33 项 + 20 条路线、`npm run test:archive` 29/29；构建审计 21 项（主包 1.86 MiB / art 8.65 MiB / 总包 10.51 MiB）。
- 微信 0.4.2：主界面实拍 [wechat-main.jpg](evidence/cat-faces/wechat-main.jpg) 可见原生棋盘已换成 108/128 小头像与更宽身份色带；攻击与道具抽验正常。18:03–18:13 两次全量回归均在预览阶段被并行会话的外部棋盘点击/重新构建打断（`mimi.diag.trace` 可见外部点击与项目窗口关闭），未取得完整结果，**不记作 0.4.2 全量通过**；最近完整结果为 0.4.1 的 118/120。并行会话的 0.4.2 `--garden-only` 功能项通过（仅 paused 截图缓存重拍失败，见上一节）。后续 18:33–18:40 重跑完整微信回归 0 失败，18:41 上传 0.4.2 开发版，见上节。
- 文档与证据：[cat-faces.md](../ui/cat-faces.md)、[evidence/cat-faces/](evidence/cat-faces/)（设计对照、修复前后棋盘、浏览器与微信实拍）。

## 技能大背景全幅覆盖修复 · 0.4.1 · 2026-12-15 17:35–17:44

- 用户反馈：庭院主界面释放 4 技能（8–9 只，k=3）时，上方背景只覆盖旧战斗窗口，顶部安全区、HUD 上方和两侧露出庭院底图（反馈原图见[证据](evidence/skill-backdrop/reported-before.png)）。根因是 `Game.ts` 沿用旧裁剪 `rect(0,77,520,281)`，`duo.backdrop` / `sky` / 橘猫火焰渐变只填充该矩形；3 技能（k=2）同样存在，一并修复。
- 改法：仅庭院主模式（`live && !opts.levels && k in {2,3}`）把战斗裁剪与背景填充扩展到整屏宽、屏幕顶到花环下沿；HUD、棋盘、花环、道具栏仍按原顺序绘制在上层；旧预览/归档模式与五关页不受影响；k=4 全屏终极不变。详见 [skill-backdrop.md](../ui/skill-backdrop.md)。
- 回归：新增 [tests/skill-backdrop.cjs](../../tests/skill-backdrop.cjs)（随 `npm test`）：四只猫 × k=2/k=3 合成对应数量连通块，校验顶部左/中/右及两侧像素相对庭院底图基线变化（阈值 >40）；`npm test` 全过（18 Node 用例、320 组档位/伤害、81 格触摸、70 帧消除、四道具/满花、新背景测试、8 种布局）；`npm run test:archive` 29/29；`npm run test:levels` 未受本次改动影响（`bleed` 不用于关卡）。
- 微信 0.4.1：构建审计 21 项通过（主包 **1.86 MiB**、art 8.65 MiB、总包 10.50 MiB）；模拟器冻结实拍 k=2（布偶 6–7，真触摸）与 k=3（暹罗 8–9，真触摸）：天空/紫色背景覆盖到屏幕顶边与左右边缘，HUD/花环/棋盘/道具保持上层；见 [wechat-k2.jpg](evidence/skill-backdrop/wechat-k2.jpg)、[wechat-k3-clean.jpg](evidence/skill-backdrop/wechat-k3-clean.jpg)。浏览器四猫 k=2/k=3 全幅实拍同目录。
- 为在模拟器可靠冻结 3/4 技能截图，开发/体验环境的 `holdUltimate` 命令扩展 `k`/`at` 参数（默认仍 k=4、1690ms）；诊断 `state` 增加 `rate`。提审/发布构建（`release:wechat`）不暴露诊断。
- 0.4.1 已于 17:44 上传开发版（管理员确认，`execution_success`；回执 `outputs/Mimi/upload/upload-0.4.1.json`）。未设置体验版、提审或公开发布；真机效果/帧率待确认。

## 庭院版 0.4.0 · 2026-12-15 17:17–17:29 · 微信开发版全量回归

**结论：功能项全部通过，0.4.0 开发版已上传成功。** 本机对 `build/wechatgame`（0.4.0，含庭院主界面、9×9 棋盘、四种道具、满花胜利）执行全量模拟器回归，随后 `--garden-only` 补拍满花与暂停。证据：[evidence/garden-0.4.0/](evidence/garden-0.4.0/)（全量报告、补跑报告、截图、构建报告、日志），原始文件在 `outputs/Mimi/wechat-test/` 与 `outputs/Mimi/logs/`。

- 全量：**120 项检查，118 项通过，2 项失败**；仅两项失败为 DevTools 截图接口返回缓存帧（`garden-win` 与 `garden-mid` 哈希相同、`final-board` 与 `garden-win` 哈希相同），判定为截图采集问题，不是功能失败。`--garden-only` 重跑 **19/19 通过**，重新采集到开局、战斗中、满花胜利、暂停四张互异实拍（`01-home.jpg`、`02-garden-mid.jpg`、`03-garden-win.jpg`、`04-paused.jpg`）。
- 四猫 20 招真实触摸全部通过（`attack.k/cat/hits`、38 次命中、扣血 0–18 ms 偏差、总伤害 3/10/14/18/24 与 HP 同步）；4 个 10+ 终极定格截图通过；普通 9×9 棋盘点击立即出击、待机打断、暂停/恢复、静音切换与 `mimi.sound` 持久化、WebAudio 创建、console/错误检查均通过。
- 庭院道具与胜利：洗牌保留猫咪数量；依次使用锤/行/列/行/列后进度 59→41→23→5→0，满花胜利；下一波保留棋盘、补齐道具（3,3,2,2）并重置 0/60；暂停/恢复通过；`mimi.errors` 为空、console 无 error。
- 逐招性能（真实触摸、完整招式窗口）：**50–56 FPS**，p95 18–19 ms，最大帧 **87–110 ms**（每招 1 帧 >33.4 ms），平均 `render` 1.05–1.61 ms、`uploadData` 0.36–1.14 ms。与[性能报告](performance-report.md)中 11:46 轮（53–57 FPS、每招 1 长帧）和诊断命令对照（57–58 FPS、0 长帧）一致：长帧现象仍在，触发路径/窗口状态的影响尚未隔离；**真机持续帧率、发热、内存仍待验证**。
- 构建：0.4.0 主包 **1.85 MiB**、art 分包 **8.65 MiB（22 张）**、总包 **10.50 MiB**；静态审计 21 项通过。上传：管理员确认后 `execution_success`，回执 `outputs/Mimi/upload/upload-0.4.0.json`（主包 1,937,699 B / art 9,068,645 B / 总包 11,006,344 B）。
- 范围说明：**五关验证版（`GardenLevels`）与怪物原型（`battle-monsters`）未进入 0.4.0 微信包**；五关仍只在浏览器启用。真机、iOS 静音/中断、切后台/来电、弱网等未在模拟器验证。
- 环境：微信开发者工具 2.02.2608070（构建后重启一次恢复 CLI 服务），基础库 3.18.2，iPhone 12/13 390×844，`envVersion=develop`。截图分辨率 149×321 为当时 DevTools 窗口大小；细节以[浏览器实拍](../ui/garden-start.png)对照。

## 庭院二十关 · 2026-12-15 · 浏览器独立验证

[特殊棋子对照](../../preview/levels/pieces.png)取自第 5 关开局画布。上排从实绘格位放大，下排同一开局按 V 切换。检查纸箱、冰块、鱼干、兔子、猫头鹰五个格位各自有变化，切回后画面一致。另见[灰度图](../../preview/levels/pieces-gray.png)和[近似色觉模拟](../../preview/levels/pieces-colour.png)。二十关 HTML 内嵌 23 张图，普通庭院仍为 22 张。图集生成时校验部件边缘留白，以及整格冰层中心的半透明、外沿实度和雪花可见度。

棋盘视觉复核使用[同盘对照](../../preview/levels/comparison.png)检查第 7 行第 3 列纸箱和第 4 行第 2 列兔子。复原格位只用于渲染，真实回放另见[第一关剩余一箱](../../preview/levels/last-box.png)。测试切换前后棋盘、步数与时钟不变，切回后同帧像素一致；减少动态效果下推进时钟，静止棋盘不变。另看[灰度](../../preview/levels/grayscale.png)与[近似色觉模拟](../../preview/levels/colour-check.png)。未测真实手机上的长时间视觉疲劳。

[规则与入口](../design/garden-levels.md)。`npm run test:levels` 的 Node 用例现为 33 项：二十关各有一条可复现点击路线、猫头鹰单击后按棋盘种子随机清一种猫、拆箱关不配猫头鹰、原五关无伙伴路线与鱼奖/零鱼关、最后一步胜负、兔子范围、死盘恢复与 500 局随机操作。Chrome 模拟触摸逐关回放二十关路线，并检查自由切关、第 20 关回到第 1 关、失败重试、随机猫头鹰、暂停和 390×844、320×568、360×640、430×932 布局。浏览器图见[收集](../../preview/levels/won-3.png)、[追加伤害](../../preview/levels/fish-hit.png)、[短屏猫头鹰](../../preview/levels/owl-320.png)。特殊棋子已换用新图集：纸箱去掉旧深色底板，冰块改为覆盖整颗棋子的半透明冻结层，小鱼干与水浪底座合成一张图，白兔和猫头鹰保持原样；`node tools/level-atlas.cjs` 重新生成图集并检查部件留白、冰块中心透明度、外沿实度和雪花可见度。`npm test`、归档对比 29/29 通过。二十关未启用微信入口，本轮没有微信构建、模拟器或真机测试。下文微信结果属于此前版本。

## 庭院版 · 2026-12-15 · 仅本地

[当前界面与道具说明](../ui/README.md) · [开局](../ui/garden-start.png) · [瞄准](../ui/garden-aim.png) · [满花](../ui/garden-win.png)

- 本机通过 18 项 Node 测试及 Chrome 浏览器回归，包括 320 组数量与伤害、81 格触摸、500 次连续出招、按住滑动和取消、四道具、满花、切换波次。8 种布局检查覆盖胶囊、安全区、棋盘等比和触摸。320×568、360×640、412×915、430×932 分辨率切换后均验证了右下角锤击。
- 消除特效通过 70 帧画面检查和四次音效时序检查。旧界面归档模式 29/29 哈希相符。新界面另看上方运行截图。
- Cocos Creator 3.8.8 本地构建通过 21 项静态检查。主包 1.85 MiB，素材分包 8.65 MiB，合计 10.50 MiB。22 张素材均通过校验。压缩后的庭院图集约 354 KiB，量化使部分近透明像素归零，仍需真机检查边缘效果。
- 390×844 模拟器中，微信入口有时会在胶囊左边展开，波次牌现已放到其下方。输入按屏幕物理像素映射到各区，修正了原先纵向偏移约 38 个逻辑像素的问题。
- 模拟器分两轮检查。首轮在道具前通过 107 项，覆盖四猫 20 招、伤害时序、待机打断、暂停及静音持久化。随后发现诊断记录复用了库存数组，洗牌后自动化仍读到旧次数。改为复制棋盘和库存快照后重新构建，运行 `npm run test:wechat -- --garden-only`，19 项全部通过。洗牌保留猫咪数量，依次使用锤、行、列、行、列后累计进度为 1、19、37、55、60，下一波重置为 0 并补齐道具。控制台无报错。修正后没有从头重跑整套模拟器测试。
- 模拟器实拍见[开局](evidence/garden/01-home.jpg)、[战斗中](evidence/garden/02-garden-mid.jpg)、[胜利](evidence/garden/03-garden-win.jpg)、[暂停](evidence/garden/04-paused.jpg)。截图分辨率为 149×321，画面细节可结合上方浏览器图核对。
- 本次未推送手机预览、上传或发布。真机发热、持续帧率及不同微信版本的触控和安全区仍待验证。

## 开发版 0.3.0 · 2026-12-15

12:00 重新执行版本构建，21 项静态审计通过。新包全部 70 个文件与上轮已测构建逐个比对，路径和 SHA-256 全部相同。沿用下方同一包的模拟器结果，另行重跑 npm test 及 29 帧归档对比，均通过。

## 棋盘消除手感升级 V1 · 2026-12-15

- 11:45 开始的本地构建已核对包含 ClearFeedback、ClearDrawing。Creator 返回 36，日志有完成标记。主包 1.84 MiB、art 分包 8.30 MiB、总包 10.14 MiB，构建审计 21 项通过。没有上传或真机测试。
- `npm test` 通过 17 个 Node 用例、70 个消除画面、320 组档位与伤害、81 格触摸、500 次连续操作、四猫 20 招、待机和 8 种布局。归档对比 29/29 帧通过，仅覆盖战斗、血条和操作区。棋盘见[专项对照图](../ui/clear-feedback-v1.png)。
- `npm run test:clear` 通过。Chrome 触摸模拟在换猫两消样例中直接记录 WebAudio 的启动调用。对局时间 0、45、100、175 毫秒分别触发轻点、升调、爆散和亮音，175 毫秒同一帧首次绘制数量。暂停、半速、跨帧、列偏移、静音和中止预览有单独断言。另核对了[本地调试页](../ui/clear-feedback.md)的 20 个组合、6 个节点、拖动、静音、整段播放和 8 种窗口宽度。调试页不打入玩家包。
- 11:46 微信模拟器首轮 109/112 项通过。20 招 38 次结算均通过，扣血比预定命中点晚 0–17 毫秒。普通点消、待机打断、暂停恢复、静音持久化和 WebAudio 均通过。布偶猫、暂停和最终棋盘三张截图重复，首轮截图弃用。首次单独补拍在初始化时超时。原始报告按时间保存在本机 `outputs/Mimi/wechat-test/`，完整回归文件名为 `report-2026-12-15T03-46-02-742Z.json`。

- 后续两轮连续补拍仍出现缓存帧。11:56 在同一构建上沿用 `--screens-only` 的断言，临时在每只猫出招前及暂停检查前最小化再还原 Mimi 模拟器，并在恢复后多拍最终棋盘。未改仓库中的模拟器脚本。独立复核 12/12 项通过，7 张图哈希互异，已人工复核[开局](evidence/clear-v1/01-home.jpg)、[橘猫](evidence/clear-v1/02-ultimate-live-1.jpg)、[暹罗猫](evidence/clear-v1/03-ultimate-live-2.jpg)、[奶牛猫](evidence/clear-v1/04-ultimate-live-3.jpg)、[布偶猫](evidence/clear-v1/05-ultimate-live-4.jpg)、[暂停](evidence/clear-v1/06-paused.jpg)和[恢复](evidence/clear-v1/07-final-board.jpg)。本机补拍报告为 `report-2026-12-15T03-56-30-073Z.json`。模拟器截图用于复核大招与层级，前 320 毫秒的消除细节以浏览器专项取样为准。[逐招记录](evidence/clear-v1/attack-samples.json)保留首轮时序和帧耗时。

## 第二阶段 · 9×9 棋盘 · 2026-12-15

- [可玩版开局](../ui/board.png) 和 本地三种候选界面 分开维护。模拟器构建使用旧 HUD 和新棋盘。主包 1.83 MiB，合计 10.14 MiB，本地构建审计通过。未上传、未发布、未真机测试。
- 模拟器首轮 112 项中 109 项通过，含 81 格状态、普通触摸、20 招、待机打断、暂停与声音。3 项因截图 API 返回缓存帧失败，整批截图弃用。窗口恢复至前台后单独运行 `npm run test:wechat -- --screens-only`，12 项通过。人工核对了[开局](evidence/grid9/01-home.jpg)、[橘猫](evidence/grid9/02-ultimate-live-1.jpg)、[暹罗猫](evidence/grid9/03-ultimate-live-2.jpg)、[奶牛猫](evidence/grid9/04-ultimate-live-3.jpg)、[布偶猫](evidence/grid9/05-ultimate-live-4.jpg)和[暂停](evidence/grid9/06-paused.jpg)。
- 本机浏览器复验覆盖 81 个触摸中心、320 组攻击、500 次连续点击、四猫 20 招、8 种布局。归档对比 29/29 帧通过，范围为战斗、血条及操作区。排除已更改的棋盘和预览里两张重采样有差异的头像。第一招取 350 ms，避开从不同格子飞出的粒子。
- 模拟器使用 11:38 生成的本地 9×9 构建。并行加入的 ClearDrawing 和 ClearFeedback 消除反馈在之后的浏览器回归中覆盖，未包含在这一轮模拟器构建里。

## 第一阶段本地回归 · 2026-12-15

- npm test 新增 11 个 Node 用例。浏览器 140 组档位与伤害、500 次点击、8 种布局和 29/29 帧归档对比通过。21 张图校验通过，保留方案 B 的淡透明量化警告。
- 新构建主包 1.83 MiB、总包 10.13 MiB，静态审计 21 项通过。Creator 返回 36，完成标记及微信运行已验证。编辑器在恢复本机窗口配置时报告 JSON 解析错误，未改用户配置。此次未上传。
- 微信模拟器完整回归 108 项通过。四猫 20 招共 38 次实际结算，时间比预定命中点晚 0–16 ms，逐击血量、最终伤害均通过。允许一帧逻辑推进上限 55 ms，未逐像素检测伤害数字出现帧。见 [逐招记录](evidence/phase1/attack-samples.json) 和 [性能说明](performance-report.md)。
- 首轮状态检查通过，但截图接口返回缓存旧图，首轮图片已弃用。恢复模拟器窗口后在同一构建运行 `npm run test:wechat -- --screens-only`，12 项通过。检查 SHA-256 并人工复核了[棋盘](evidence/phase1/01-home.jpg)、[橘猫](evidence/phase1/02-ultimate-live-1.jpg)、[暹罗猫](evidence/phase1/03-ultimate-live-2.jpg)、[奶牛猫](evidence/phase1/04-ultimate-live-3.jpg)、[布偶猫](evidence/phase1/05-ultimate-live-4.jpg)及[暂停](evidence/phase1/06-paused.jpg)。模拟器缩略图不能用来判断真机清晰度。脚本按轮次保存并拒绝完全相同的图片。开发环境截图在大招约 1690 ms 定格，独立于性能测试。
- 正式版分支、隐私失败回退和静音残音通过模拟接口验证。真实更新、手机听感、内存、发热和持续帧率仍待验证。

## 迁移时历史记录 · 2026-12-14

以下 84 项含 20 个无条件成功的性能记录。末尾 240 帧无法反映完整攻击，最新口径以本文首节为准。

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
| 12 | 隐私/合规：无隐私 API/广告/登录/支付；本地仅设置+错误日志 | ✅ 代码审计 | 无相关 API；隐私钩子已注册；本地仅 `mimi.sound`、错误日志与开发/体验诊断；提审/发布构建（`release:wechat`）不暴露诊断与命令桥，开发/体验构建保留 |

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
