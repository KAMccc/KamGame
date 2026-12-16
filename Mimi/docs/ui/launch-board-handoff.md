# 《喵了个喵咪呀》独立启动页开发交接 · A 奶油棋盘

2026-12-16 · 用户已选定第三稿左侧 A「奶油棋盘」配金色小鱼。视觉已选定，游戏接入待施工。本文只覆盖启动页及必要的接线、资源和验证。下文标为建议的实现细节可依现场结构调整。

## 可直接交给开发会话的任务

在 [Mimi 工程](/E:/KamGame/Mimi/) 用 Cocos Creator 3.8.8 和 TypeScript 实装独立启动页。先读本文、工程约定，打开下面两张定稿，再写代码。用本机 A 专包的分层素材，交付可在 Creator 编辑的原生 Prefab、共用的流程和布局逻辑、浏览器主线兼容渲染、微信构建和回归证据。直接实现已选方案，不再出视觉选项。点击「开始游戏」只进入现有小院。只做本地开发与验证，保护已有并行修改。不要更改游戏版本、开发布分支、提交远程、生成手机预览码、上传、提审或发布。

## 1. 认准这份定稿

[常态高清图](/E:/KamGame/Mimi/preview/launch-board-approved/reference/Board-Launch.png) · [按下态高清图](/E:/KamGame/Mimi/preview/launch-board-approved/reference/Board-Pressed.png) · [离线按压样件](/E:/KamGame/Mimi/preview/launch-board-approved/index.html) · [A 专包目录](/E:/KamGame/Mimi/preview/launch-board-approved/) · [单独下载的交接包](/E:/KamGame/Mimi/preview/Mimi-Launch-Board-A.zip)

![A 奶油棋盘，390×844](/E:/KamGame/Mimi/preview/launch-board-approved/reference/board-844.png)

- 背景是浅奶油色倾斜消除棋盘，四周有低对比猫脸、猫爪和星星。中间四只原猫扑向一条带闪光的金色小鱼。保留两行艺术字、猫耳、条纹尾巴、猫爪和简洁木牌。两行忠告正文直接落在底部留白，不加卡片。禁止再画枫叶、树林、晴空草地或青色水浪方块。用户参考图仅指导忠告的紧凑排版。
- A 专包已经排除 B 版和其他鱼。若需追溯，[原始 A 稿](/E:/KamGame/Mimi/preview/launch-maple-fish/Board-Launch.png)和 [board.html](/E:/KamGame/Mimi/preview/launch-maple-fish/board.html) 是源头。原混合目录的 index.html、layout.json、background.png 和 fish.png 会指向其他组合。不要从旧目录按默认键自动打包，也不要重跑旧预览的生成脚本。
- 设计稿仅演示按压，进小院和适龄弹窗必须实装。整屏 PNG 只作对照，禁止整屏贴图叠热区、嵌 HTML 或用单张全屏动态纹理替代原生界面。运行时不能依赖 preview、绝对路径或网络。
- 首屏不显示副标题、英文标题、工程旧名、版本号、备案号、软著号、版号、二维码、版权审批信息、测试字样或额外入口。不要模拟状态栏、微信标识、胶囊、更多游戏或手势条。平台自带启动画面照常保留。
- 不改现有小院、关卡、数值、存档格式、猫咪动作、战斗节奏、音效资源和结算设计。首页占位清理、提审开关、账号头像、备案和发布是另外的任务。本次不代做。

## 2. 开工边界

1. 先读 [根约定](/E:/KamGame/AGENTS.md)、[工程约定](/E:/KamGame/Mimi/AGENTS.md)、[README](/E:/KamGame/Mimi/README.md)、[微信迁移说明](/E:/KamGame/Mimi/docs/wechat/migration-handoff.md)、[微信文档](/E:/KamGame/Mimi/docs/wechat/README.md)、[工作流](/E:/KamGame/Mimi/docs/harness/workflow.md)、[验证矩阵](/E:/KamGame/Mimi/docs/harness/verification.md) 和 [现有原生 UI](/E:/KamGame/Mimi/docs/ui/maple-ui.md)。工程是 KamGame 下的 Cocos Mimi，勿改旧 Godot 项目、FourPaws 目录或其他游戏。
2. 查看 git status、暂存区、未跟踪文件及相关 diff。交接时 App、FourPaws、Maple UI、音频和字体均有并行修改。先复核现场，不要按旧 HEAD 覆盖。核对[发布外壳计划](/E:/KamGame/Mimi/docs/plans/active/2026-12-16-release-shell.md)的 A2、枫林 UI 验收及文件归属。已有 owner 时协调共用文件，只在可独立写入的素材、组件、布局和测试上先行。按工程约定更新相应任务记录，勿重复启动整个发布计划，勿重置、清空或暂存无关改动。
3. 交接包位于本机忽略目录。若换了工作区，恢复专包后再导入。取用正式源图、授权信息及构建依赖并纳入工程，评审样件、截图、ZIP、临时文件及凭据留在本地。先确认微信构建和模拟器未被其他任务占用。

## 3. 坐标和分层

以[专包布局清单](/E:/KamGame/Mimi/preview/launch-board-approved/layers/layout.json)和[中文文案](/E:/KamGame/Mimi/preview/launch-board-approved/layers/text.json)为准。逻辑画布 390×844，左上原点，向右下为正，全屏效果图 1170×2532。以下均为未裁透明边的矩形，按表从后往前绘制。SpriteFrame 若自动裁边需补回 offset，禁止把 PNG 像素直接当设计尺寸。

| 层 | 图片或实现 | x, y | 宽 × 高 | 说明 |
|---|---|---|---|---|
| 背景 | [board.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/board.png) | 0, 0 | 390 × 844 | 居中等比 cover 到物理屏边缘 |
| 标题 | [title.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/title.png) | 7, 82 | 376 × 215.959 | 透明定制字标，喵了个 / 喵咪呀。不要拿字体代替 |
| 四猫 | [four-cats.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/four-cats.png) | 0, 276 | 390 × 288 | 原画含地面阴影，保持静态 |
| 小鱼 | [gold.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/gold.png) | 155, 291 | 80 × 80 | 含倾角和星光，中心 (195,331)，勿二次旋转、叠鱼或重复加辉光 |
| 木牌 | [button.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/button.png) ↔ [button-down.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/button-down.png) | 40, 543 | 310 × 145.3125 | 同一锚点换图，两图已含「开始游戏」，按下图已有下沉效果，关闭额外缩放 |
| 忠告 | 原生 Label，对照 [advice.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/advice.png) | 23, 753 | 344 × 54 | 透明文字，标题一行、正文两行 |
| 适龄 | [cadpa-8.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/cadpa-8.png) | 12, 54 | 46.667 × 60 | 原始 91×117，整屏稿显示 140×180，单独可点 |

- 木牌优先用上表含字双态资源保证还原。若项目需动态按钮文字，改用 [wood.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/wood.png) 和 [wood-down.png](/E:/KamGame/Mimi/preview/launch-board-approved/layers/wood-down.png)，另用项目圆体排版，按压时文字与牌面同步。两种方案只导入一套。木牌四周透明留白较大，建议热区以可见牌面为准，基准约 x=76–314、y=578–657，中心约 (195,616)。按下后不移动热区。
- 忠告使用 MaoKen TangYuan / 猫啃糖圆体。标题 12，色 #70432B，正文 10.8，色 #6A422C，行中心间距 16。相对文字层三行的可见字形中心为 (172,10)、(172,28)、(172,44)。注意 Label 字框与字形的基线差。固定换行、整行居中，无底板、无省略号、无书名号。精确文案如下。

```text
健康游戏忠告
抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。
适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。
```

- 8+ 原图来自[游戏工委图解](https://www.cgigc.com.cn/details.html?id=eaba10e1-0407-4afd-aeb5-9ca4d80338ad&tp=news)第 07 项，[来源留档](/E:/KamGame/Mimi/preview/launch-board-approved/source/cgigc-07.jpg)的取景框为 (129,2233,91,117)。保留原比例、原色及边框，不重绘、不调色、不用 AI、不加滤镜或有损调色板压缩。标识原始独立文件的 SHA-256 为 `9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631`。该图是官网图解取图，非独立高清母版。不要把含其他年龄标识的整张图解打入包。

## 4. 布局与安全区

[短屏参考](/E:/KamGame/Mimi/preview/launch-board-approved/reference/board-693.png) · [标准屏](/E:/KamGame/Mimi/preview/launch-board-approved/reference/board-844.png) · [长屏参考](/E:/KamGame/Mimi/preview/launch-board-approved/reference/board-910.png)。以下是 HTML 样件在 9:16 到 9:21 内的复现公式，所有前景层除 8+ 外水平居中、高度按原比例计算。

```ts
const H = 390 * screenHeight / screenWidth
const t = H - 844
const q = Math.min(1, (H - 225) / 619)
const catsY = 276 + t * (t < 0 ? 0.34 : 0.46)
// [top, width] in logical units
const title  = [82 - Math.min(t, 0) * 0.02, 376 * q]
const cats   = [catsY, 390 * q]
const fish   = [catsY + 15 * q, 80 * q]
const button = [543 + t * 0.755, 310 * q]
const advice = [H - 91, 344]
const rating = { x: 12, y: 54, w: 140 / 3, h: 60 }
```

- 样件的 HTML 外框、宽高比截边和固定坐标不能直接搬进微信。建议用独立的 LaunchLayout，复用 [Layout.ts](/E:/KamGame/Mimi/assets/scripts/Layout.ts) 的 ScreenMetrics 和 [HomeLayout.ts](/E:/KamGame/Mimi/assets/scripts/HomeLayout.ts) 的坐标转换思路。背景独立铺满。先按宽度求比例，再把安全区、胶囊和触摸位置转换到同一坐标系。避免对已有安全区再次整体缩小。原生父层仍有 520×1024 坐标转换，注意 y 轴方向、锚点、设备像素比和刘海偏移。
- 以实际可见内容检查。右上给胶囊及可能出现的「更多游戏」留空，左上 8+ 避开刘海、标题及圆角。底部最后一行正常距屏边约 42 逻辑像素，遇较高手势区整体上移。短屏不足时先收中间留白，再等比调整主视觉，鱼与四猫保持相对位置。标识单独计算，显示短边始终 ≥ 0.1 × 屏幕短边，390 宽最低 39。勿随 q 缩小 8+。其他比例也要覆盖背景并保证文案和按钮可见。
- 画面变化后同步刷新命中，适龄弹窗置顶并独占输入。独立样件未实现弹窗，建议沿用现有小院弹窗的圆体、米色和焦糖色，提供清晰的关闭动作。按项目实际内容及公众平台最终确认的 8+ 说明排版。交接时未查到已核准的完整说明正文，不要编造过审状态、时长、付费规则或未接入的能力。先完成可配置的弹窗和交互，若缺最终文案，明确列为发布前待核，禁止将样例或占位文案当作正式内容。

## 5. 工程接入建议

1. **共用状态。** 在 [App.ts](/E:/KamGame/Mimi/assets/scripts/App.ts) 给主线增加独立 launch 状态或等价流程，建议显式选项启用。冷启动资源就绪后第一张可交互游戏画面就是启动页。加载中保留必要状态提示，不闪小院或战斗，不做定时跳过。按「开始游戏」仅进入 home，再由小院「出发」沿用现有进度进入 battle。不能调用 startRun、init、resetProgress 作为开始动作。注意 showHome 当前会播 close 提示音。按首次进入小院语义处理，避免额外声音。
2. **避免隐式落入战斗。** 逐项审查现有非 home 分支，包括 render、press、aim、release、cancelAim、tick、resize、action、key、uiState、inspect、canPromptUpdate 及创建时音频场景。启动期间不推进战斗、播放小院音乐、触发待机或重写进度。已有存档保留，回小院不回启动页。建议同一运行会话只展示一次，切后台再恢复、重排尺寸、暂停或结算回院均不重置。保留现有静音和更新确认逻辑。
3. **原生宿主。** 从 [Main.scene](/E:/KamGame/Mimi/assets/scenes/Main.scene)、[FourPaws.ts](/E:/KamGame/Mimi/assets/scripts/FourPaws.ts) 接入，参考 [MapleHomeView.ts](/E:/KamGame/Mimi/assets/scripts/MapleHomeView.ts) 和 [HomeView.prefab](/E:/KamGame/Mimi/assets/art/maple/HomeView.prefab)。建议在 art 分包建立独立 LaunchView.prefab，含背景、标题、四猫、金鱼、木牌、文字、适龄标识与弹窗节点。检查加载、实例化、applyLayout、syncNativeViews、onTouch、update、销毁和前后台事件。原生启动页显示时关闭底层 Sprite、HomeView、BattleHUD、NativeBoard、NativePanels 及相应命中。初始化或回退失败时保留可用加载提示或兼容绘制，不能静默绕过启动页。
4. **手势与音频。** 木牌按下换图，同一主指在有效区内抬起才进入，移出、取消、切后台需恢复常态。防止同一触摸在切页后又点到小院「出发」，也要防止连点和多指重复进入。8+ 打开说明，关闭回启动页，不能触发开始。空白、标题、四猫和小鱼无跳转。不要自动播放音视频。现有音频解锁在多个触摸入口发生，确认点空白或 8+ 不会提前播小院音乐。
5. **浏览器。** [browser.ts](/E:/KamGame/Mimi/tools/browser.ts) 仅在普通 mainline 启用相同状态和布局，沿用 Canvas 兼容路径。保持 archive、wave、独立关卡和工具样件的原入口。不要把预览 HTML 作为产品入口。现有 [preview.cjs](/E:/KamGame/Mimi/tools/preview.cjs) 只收集部分目录，若新增子目录，补资源收集和类型映射，给启动页资源加独立前缀防止与其他同名键冲突。
6. **资源与字体。** 按现有分包处理正式素材及 .meta，参考 [原生 UI 生成工具](/E:/KamGame/Mimi/tools/maple-ui-prefab.cjs)。整屏参考图、备用方案和来源 JPG 不进包。保留透明边与颜色，记录构建前后主包、art 分包增量和启动耗时。检查 [build-wechat.cjs](/E:/KamGame/Mimi/tools/build-wechat.cjs)、[optimize-art.cjs](/E:/KamGame/Mimi/tools/optimize-art.cjs)、[wechat-build.cjs](/E:/KamGame/Mimi/tests/wechat-build.cjs) 对 27 + maple 清单的数量检查，按实际新增清单扩展校验，禁止删除断言。不要把预览目录加入构建白名单。
7. **文字覆盖。** 将标准文案和适龄弹窗文案纳入 [font-coverage.cjs](/E:/KamGame/Mimi/tools/font-coverage.cjs)。交接时 charset 缺「健、康、忠、告」等字，勿直接依赖旧子集。按[字体说明](/E:/KamGame/Mimi/assets-wechat/fonts/README.md)用 [subset-fonts.py](/E:/KamGame/Mimi/assets-wechat/fonts/tools/subset-fonts.py) 更新。默认 LXGW 全量源文件交接时缺失，本机有现成 Kai 子集，若满足补字要求，脚本支持 `--skip-lxgw --skip-zcool` 仅重建圆体。否则按字体说明补齐源字库并校验。同步微信动态字体、浏览器和原生 Label 使用的子集，保留 UUID 和许可证。验证无缺字、回退字体、截断及叠字。

## 6. 完成条件与交付

- 在 [Mimi 根目录](/E:/KamGame/Mimi/) 先检查 package.json。补充启动页流程、触摸及安全区自动化。更新 [home.cjs](/E:/KamGame/Mimi/tests/home.cjs)、[progression.cjs](/E:/KamGame/Mimi/tests/progression.cjs) 和 [wechat-test.cjs](/E:/KamGame/Mimi/tools/wechat-test.cjs) 等直接等待 home 的断言和重载入口。让真实主线测试先验证 launch，再真实点按钮进 home，保留原有小院和战斗断言。不要通过全局自动跳过启动页让测试通过。
- 覆盖新存档、已有进度、静音、取消触摸、8+ 弹窗反复开关、快速双击、后台恢复、长短屏和胶囊避让。确认进小院之后的出发、暂停返回、胜利返回、下一关和重新冷启动符合预期。浏览器与微信开发者工具均需运行，至少留常态、按下、8+ 弹窗、点击后小院和短长屏证据。重点对比标题、金鱼、猫脸、按钮、忠告与标识，真实运行截图与设计图分开。不得把设计稿冒充备案图或真机结果。
- 按工程矩阵执行下列命令，先补并运行新增用例，再跑完整回归。构建与模拟器串行，遇到登录或并发占用先完成可独立验证的部分。音频初始化有改动时也跑 `npm run test:audio`。下列命令是接入后的验收要求，本交接未运行游戏测试。

```powershell
npm test
npm run test:levels
npm run test:archive
npm run build:wechat
npm run test:build
npm run art:verify
npm run test:wechat
```

- 交付可编辑 Prefab、入口及关键改动路径，附定稿和实机运行对比、测试结果、包体与启动变化、未验证项。无真机证据时注明只测到模拟器。记录适龄说明文案是否核准。按项目约定同步相关文档。未经授权不进行账号操作、手机预览、上传、提审、发布或远程推送。

## 附录 · 交接包自检

在 Mimi 根目录运行 `node preview/launch-board-approved/check.cjs` 可检查专包哈希、按压样件和 PNG 复合结果。脚本依赖项目现有 playwright-core 与本机浏览器。专包常态和按下态重组与各自原稿的单通道最大差值为 2/255，全图逐像素最大通道差的均值约 0.012/255。该差异来自透明图层 PNG 重解码和合成取整的可能性较大。此项只验证交接素材，不是游戏运行验收门槛。

