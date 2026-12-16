# 咪咪音乐与音效维护手册

2026-12-16 · 适用于 Cocos 主线、浏览器离线试玩和微信小游戏。当前入选 59 项，包含 3 首循环和 56 个短音及招式。第二轮试听选单已确认，所有选中的 WAV 都存放在 [audio](../../audio/)。[manifest.json](../../audio/manifest.json) 记录每项的组别、用途、候选字母、音色和 SHA-256。构建不读取本机选稿目录。

## 五分钟开始调音

在 Mimi 工程根目录运行。普通构建只需项目的 Node 依赖，只有重新合成音源才需要 Python 环境。

~~~powershell
npm run preview
npm run preview:clear
npm run test:audio
~~~

- 用[主线试玩](../../preview/FourPaws.html)听完整搭配。第一次触摸解锁声音。在小院点空地听配乐，点两只猫听回应。首次直接点开始时只启动关卡音乐。若上次关闭了声音，在首页齿轮或对局喇叭打开。音乐和音效共用原开关。
- 用[定格调试页](../../preview/ClearFeedback.html)单听五档消除与四猫招式。点「从头播放」，可切换猫、数量、换猫、慢放。拖动进度时保持静音。这个页面默认隔离背景音乐和开声音的提示音。
- 改一项只调一个变量。例如果冻泡泡盖住橘猫出拳，在 [AudioCues.ts](../../assets/scripts/AudioCues.ts) 调小 pop 的 0.72，先比 2–3 颗，再比 10+。只想降低小消时按 k 分档，保持其它档不变。每次改完重建预览并重新打开页面。
- 微信入口由 [构建工具](../../tools/build-wechat.cjs) 处理音频。直接从 Creator 导出后未执行后处理的目录缺少音源。浏览器请用上面的离线试玩入口。

## 声音地图

同一行列出多个 ID 时，按出现顺序与声音一一对应。数字从零开始。各条音色名以清单为准，点击文件链接可以单听代表音。

| 模块 | ID 与方案 | 触发条件 | 维护入口 |
| --- | --- | --- | --- |
| 小院与选关 | [home](../../audio/home.wav) B 猫步摇摆，92 BPM | 首页、选关、返回小院，循环约 20.87 秒 | [App](../../assets/scripts/App.ts)、[Home](../../assets/scripts/Home.ts) |
| 主线 | [play](../../audio/play.wav) A 枫叶木琴，108 BPM | 拆箱、破冰、收鱼与波次预览，循环约 17.78 秒 | [Session](../../assets/scripts/Session.ts) 初始化 |
| 伤害关 | [rush](../../audio/rush.wav) A 同主题加鼓，108 BPM | 关卡 goal 为 damage。按配置判定，不依赖关卡编号，约 17.78 秒 | [Levels](../../assets/scripts/Levels.ts) 的关卡目标 |
| 点猫 | cow A、doll B | 奶牛猫跳起、布偶猫抱熊。只有动作成功开始才叫一次，连点不重入。声音为合成拟声 | Home.press |
| 界面 | open、close、deny、muteoff、pause、resume、ok 均 B，start A | 打开选关、关闭或回院、锁关与不可用、开启声音、暂停、恢复、手动下一关或重试、从首页进关。关闭声音和自动下一关不额外响 | Home、App、Game、Session |
| 棋盘 | miss B、swap B、fix A | 无效单点，换猫后第 52 ms 的轻扫，无相邻组合时系统补出一组 | Session.start、tick、AudioCues |
| 消除 | pop0–pop4 均 B [果冻泡泡](../../audio/pop2.wav) | 2–3、4–5、6–7、8–9、10+。有效动作按实际招式档位选音 | [ClearFeedback](../../assets/scripts/ClearFeedback.ts)、AudioCues |
| 目标 | box A、ice C、fish A、bonus B | 纸板裂响、冰壳松脱、双水滴、集鱼加伤。一次行动同类只响一次，混合破坏适当压低纸箱 | AudioCues、Session.tick |
| 目标辅助 | goal A、low B | 伤害关末击推进且未打完、当手没有箱冰鱼专属提示时轻响。剩 3 步且未结束时响一次，包括洗牌 | Session.tick、stepFeedback |
| 伙伴 | rabbit A、owl A | 兔子双跳、猫头鹰低咕咕，实际清除动作成立才触发 | LevelRun.resolve、AudioCues |
| 道具 | select A、cancel A、shuffle A、hammer B、row A、col A | 进入或取消瞄准、成功重排、有效目标锤击、消一行、消一列。拖过格子不发声，行下行、列上行 | Session.chooseTool、clickAt |
| 胜负 | [win](../../audio/win.wav) B、[lose](../../audio/lose.wav) B、end B、unlock B | 过关、还差一点、全主线首次完成、首次解锁下一关 | [Game](../../assets/scripts/Game.ts) 的 victoryCue、Session.tick、finishLoss |

### 四猫招式

每只猫 5 个音源，末位依次对应五档。完整招式、总时长与命中点见 [Catalog.ts](../../assets/scripts/Catalog.ts)。不要为了配音修改伤害、换猫延迟或帧时序。

| 范围 | 猫与材质 | 由轻到重 |
| --- | --- | --- |
| cat00–cat04 | 橘猫 A 肉垫木鼓 | [肉垫直拳](../../audio/cat00.wav)、双爪撼地、火轮三撞、升龙坠击、大橘压顶 |
| cat10–cat14 | 暹罗猫 B 月光脆铃 | 轻爪快拍、破空重扑、[纸鱼三连](../../audio/cat12.wav)、月影分身、星河神爪 |
| cat20–cat24 | 奶牛猫 A 皮球空腔 | 喵喵发球、强力扣杀、弹射三连、[闪电回旋](../../audio/cat23.wav)、超级世界波 |
| cat30–cat34 | 布偶猫 A 棉绒闷扑 | 小熊出击、熊熊飞扑、玩偶连击、梦境游行、[巨熊抱抱](../../audio/cat34.wav) |

## 时间、混音和生命周期

1. 棋盘按有效点击后的模拟时间推进。五个音频片段在 0、45、100、175 ms 和 firstLanding 触发。母带落点固定在 419 ms，实际落地由最左移动列决定，约 419–475 ms。破箱和破冰在 175 ms，鱼干从 490 ms 起飞时响。集鱼追加伤害在末击结算时响。参考 [LevelView](../../assets/scripts/LevelView.ts) 和[消除手感](../ui/clear-feedback.md)。
2. 角色时间减去换猫延迟 288 ms。95 ms 启动预备音，暹罗第二招在 297 ms 切俯冲，大招在 630 和 1240 ms 切蓄力和落下。各次命中单独触发，命中前 109 ms 的挥击若离前一段小于 45 ms 就并入前段。例，纸鱼三连同猫命中 525 / 728 / 960 ms，换猫后为 813 / 1016 / 1248 ms。半速只改变触发间隔，声高不变。暂停停短音，恢复从下一次跨过的节点继续。
3. 胜利在收招后判断。进度保存前读旧解锁数，首次解锁在胜利后 2020 ms 追加 unlock。4 秒自动过关沿用原规则。提前下一关、回院、重试、关闭声音都不能让旧提示串入新场景。第 20 关首次胜利用 end，重打用 win。耗尽步数时优先判断本手是否已经完成，最后一步洗牌也会触发失败。
4. [AudioBank](../../assets/scripts/AudioBank.ts) 使用线性增益。总增益 master 为 0.73，配乐常态 0.43、暂停 0.11、结算 0.075、大招 0.22，默认短音 0.63。消除 0.72，攻击 0.91，换猫 0.24，按调用点覆盖。上述各路再乘 master。同曲切关不中断，不同曲旧曲 180 ms 淡出、新曲 320 ms 淡入。短音最多 9 路，超出停最早一条。无效点按 90 ms 内去重。
5. [Sound](../../assets/scripts/Sound.ts) 管理首触解锁、静音和中断。原有 mimi.sound 控制两路，默认开，沿用旧记录。微信隐藏或系统打断任一成立时挂起，两个条件都解除再恢复。浏览器监听 visibilitychange。无缓冲区播放能力或个别音源读取失败时，消除与攻击等旧音效可走振荡器回退。额外配乐与新反馈缺失时不阻断对局。发生读取异常的 ID 本次会话停止重复尝试，修复后重启验证。
6. 音频没有修改棋盘随机数、存档格式、关卡数值或渲染。小院按钮与战斗喇叭共用原开关。未来若拆分音乐和音效，旧静音用户应默认两路关闭，需另测两个宿主的设置迁移。

## 改音源与重建

### 改现有音色

[合成脚本](../../tools/render-audio.py) 保存原始合成和编曲。score、mel、changes 和 sound 控制配乐；pop 控制消除；attack 控制打击；call 和 fx 控制拟声、道具与结算。合成读取实际 Catalog。种子固定，三个候选按历史顺序依次生成，保证噪声层可复现。

~~~powershell
uv run tools/render-audio.py --check
uv run tools/render-audio.py --id cat12 --variants
~~~

第一条命令在 [本机工作目录](../../preview/) 下的 audio-render 重新生成入选音并逐一比对哈希。第二条命令只导出纸鱼三连的 A/B/C 文件。输出名示例为 cat12-B.wav。两个命令均不会覆盖运行母带。改变音符个数或噪声长度可能连带改变后续随机序列，先查看 Changed 列表，逐项试听，避免批量替换。依赖已在脚本开头固定，本轮用 Python 3.12。跨平台浮点实现可能导致尾数差异，运行版本以已选 WAV 为准。

### 替换或新增文件

1. 使用清单中的固定 ID，文件名为 ID.wav。单声道、32,000 Hz、有符号 16 位小端 PCM，标准 44 字节头，去除封面、LIST 等额外块。音乐按整数小节循环，不能带编码前后静音。招式总长严格跟随 durations，保留 95 ms 预备前的空位与每个 marks 的瞬态。消除保留 0/45/100/175/419 ms 的切分点。分段边界会加 0.5 ms 微淡化。
2. 试听确认后替换选中的文件，用下面的命令取哈希。同步更新 manifest 的 choice、timbre、sha256 与必要的用途描述。换成录音时记录来源、授权与剪辑方式，并调整对应的再生成规则。当前所有乐器、猫叫与环境拟声均由项目脚本合成。
3. 新增声音还需在对应成功分支接入 cue，补齐触发、取消和静音测试，更新本表、预览合成顺序、专项数量和微信体积预算。新功能需要确认音色后再更新选型断言。不要单独改哈希绕过核对。
4. 今天的普通构建使用 WAV 母带，不要求安装合成依赖。打包校验见 [audio.cjs](../../tools/audio.cjs)。浏览器把 WAV 内嵌在单文件中，[微信宿主](../../assets/scripts/FourPaws.ts) 由 [Platform](../../assets/scripts/Platform.ts) 从已加载的 art 分包读取 subpackages/art/audio。文件同步按需读取，短音片段转换一次后缓存；音乐只保留当前及切换中的曲目。保留 PCM 原音增加 7,214,168 字节，约 6.88 MiB。若要延长配乐，先实测包体、首触延迟和内存，再决定编码与预加载。
5. 回退时成对恢复母带和清单，需变更切点时连同合成参数、触发点与测试一起恢复。重建后核对两个宿主。不要直接修改 build 或 preview 中的临时产物。

~~~powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath audio/cat12.wav).Hash.ToLowerInvariant()
node tools/audio.cjs
npm run test:audio
~~~

## 验证与排障

| 调整范围 | 验证 |
| --- | --- |
| 音源和触发 | npm run test:audio，包括 [Node 专项](../../tests/audio.cjs) 和 [浏览器输出](../../tests/audio-browser.cjs)。核对 59 份母带、同猫和换猫 76 次命中、目标、失败分支、延迟解锁、静音和中断 |
| 游戏流程 | npm test、npm run test:clear、npm run test:levels、npm run test:archive。清除手感页要测真实触摸与半速，检查 20 关路线和 29 帧画面对照 |
| 微信包 | npm run build:wechat、npm run test:build、npm run art:verify、npm run test:wechat。模拟器独占，勿并发驱动。测试脚本在开发环境重置模拟器主线存档，临时开声测试，结束恢复原先静音偏好。测前使用专用测试环境 |
| 真机复查 | iOS、Android 分别用外放与耳机，先低音量。测首次点击、静音重启、来电和前后台、连续五局、两次以上完整循环、暂停大招与极快速切关。重点听冰与暹罗是否刺耳、低音量是否能区分猫、点击到发声是否滞后，观察首播卡顿与内存 |

浏览器预览在控制台查看 mimiAudio()，微信开发/体验构建（`npm run build:wechat`）在 develop/trial 环境读 mimi.diag.audio。查看 track、mix、plays、last、lastAttack、attackSlices、cached、muted、suspended、failed 和 error。首次触摸前 created 为 false 属正常。音频没有播放时先查本地开关，再查上下文、分包文件和 failed。短招后 last 可能是落地音，按 lastAttack 与 attackSlices 核对角色。提审/发布构建（`npm run release:wechat`）在构建期关闭诊断，不论审核环境是否为 develop 都不写 `mimi.diag`。模拟器只证明播放调度与运行状态，手机音量、蓝牙延迟、循环听感仍需设备验证。

迭代记录建议包含版本、设备、音量、关卡和操作、声音 ID、实际时刻、调节前后值、对照证据及回归结果。构建与验收记录见[微信测试报告](../wechat/wechat-test-report.md)和[性能记录](../wechat/performance-report.md)。
