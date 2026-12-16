# 《喵了个咪 · 四猫出击》枫林小径 · Cocos UI 实装交接

2026-12-16 ｜ 用户已选定 GUI 方向。**同日已按本文在本地完成 Cocos 原生实装与验证（尚未上传）**；当前结构、命令和验证入口见 [maple-ui.md](maple-ui.md)，实际运行证据见 [maple-ui-2026-12-16](../wechat/evidence/maple-ui-2026-12-16/README.md)。本文件保留下单时的定稿与实装要求。

## 可直接发给实装会话的提示词

> 请在 [Mimi 工程](/E:/KamGame/Mimi/) 使用 Cocos Creator 3.8.8 和 TypeScript，按本文件的定稿实装首页「C · 枫林小径」和二十关主线战斗 UI。先打开下方指定的设计图和交互稿，核对当前工程，再按项目约定建计划、写代码、导入素材、构建并验证。直接落实定稿，无需再出风格选项。
>
> **这次新增和重做的界面必须采用 Cocos 原生 UI。** 请交付可在 Creator 里打开、逐层编辑的场景或 Prefab、组件脚本、独立图集与资源引用。关卡、步数、目标、道具都要接入真实对局。禁止把 HTML 嵌进游戏、用整屏截图叠热区，或用 Canvas 2D 画完整界面再贴到一个 Sprite 上。
>
> 保留现有玩法、存档、猫咪与怪物表现、攻击节奏、音效和结算流程。只做本地开发和验证。交付时给出可打开的 Prefab 与场景入口、微信模拟器画面对照、测试结果和未验证项。不要上传、发布或推送。

## 先看这几张定稿

| 位置 | 看哪份 | 取舍 |
| --- | --- | --- |
| 首页 | [C 图左半屏](../../preview/gui-art/C.png) · [交互稿选 C](../../preview/gui-art/index.html) | 只取左边首页。右边配套战斗是早期稿，目标区已更新。 |
| 战斗全屏 | [伤害、混合、鱼](../../preview/maple-fire/collect.png) · [纸箱、冰块、伤害](../../preview/maple-fire/strike.png) | 以这一轮的顶栏、目标、棋盘及底部道具为准。 |
| 目标与动效 | [最终交互稿](../../preview/maple-fire/index.html) · [开局、进行中、完成](../../preview/maple-fire/goals.png) · [火力条状态](../../preview/maple-fire/states.png) | 默认第 5 关进行中。看一次集齐鱼加伤，再看[不集鱼通关](../../preview/maple-fire/no-fish.png)。 |
| 配饰强度 | [前后对比，取右侧](../../preview/maple-fire/compare.png) | 只略减两端细节。保留中间材质、前景目标与火焰爪印的原有强度。 |

这些预览在本机，按仓库约定未入库。保留评审原稿，别运行会覆盖它们的生成脚本。若换了工作区，先找回上述本机文件。旧首页方案、第四轮细枝伤害条、截图中的网页式大边框都不再采用。

## 画面与交互

**首页**　保留暖色枫树、拱廊和吊灯小院。左侧奶牛猫带球，右侧布偶猫抱熊，保留待机、点猫反馈和轻巧的爱心气泡。顶部体力、猫爪币、水晶鱼使用独立图标与短描边数字，右侧齿轮和礼物避开微信胶囊。下方只突出一块手绘木路牌，动态显示「第 N 关」「出发」。底栏按关卡、猫咪、衣橱、商店排列，地图、猫书、披风、店铺直接落在场景上，配短字。去掉通栏底板、分割线和额外任务徽章。沿用当前选关、进度、设置及未开放入口行为，资源沿用工程现有展示样例，不新增经济系统。

**战斗**　左上无框暂停与声音图标，中间少量星光衬「第 N 关」，右上猫耳吊牌突出剩余步数，≤2 步提示。猫和怪物下方、棋盘上方只留一处目标。点击目标可看短提示，伙伴说明仍可访问。移除旧花藤计数、常驻说明栏和重复目标文字。保留 9×9 棋盘、猫头像和特殊棋子原图。

**底部道具**　依次使用原版循环箭头、粉色猫爪锤、横向红火箭、纵向蓝火箭，对应重新打乱、猫爪锤、消一行、消一列。只显示图标、软阴影与角标余量，取消绿色文字按钮。检查选中抬起、瞄准高亮、取消、耗尽和实际扣量。猫爪锤九宫格在棋盘边缘裁剪。

**适配**　稿面为 390 × 844，左上为原点。目标区约 y=249、高 75，棋盘约 x=10、y=329、边长 370，道具中心约 y=735。用作比例对照，结合 [HomeLayout](../../assets/scripts/HomeLayout.ts) 和 [GardenLayout](../../assets/scripts/GardenLayout.ts) 映射实际安全区与触摸坐标。背景出血，按钮避让刘海、微信胶囊和底部手势区。不要绘制稿内的模拟系统控件。

## 五种目标，按真实关卡数据切换

| 类型 | 视觉与进度反馈 | 重点验收 |
| --- | --- | --- |
| 拆纸箱 | 枫枝上有几个目标就摆几个纸箱，每拆一个原位开一朵红花。 | 第 1 关开局 7 箱，拆 3 个后 3 花 4 箱。 |
| 破冰 | 雪枝上逐块陈列，破冰后原位冒出嫩芽。 | 第 2 关 9 块。箱子和冰块超过 9 个均按两行均分，第 17、19 关各验 18 个。 |
| 收鱼 | 一段浅溪，青蓝鱼影错落游动，捕获后原位变金、轻跃并泛涟漪。去掉鱼篓和重复分数。 | 第 3 关 3 条，第 10 关 4 条。只换目标区的鱼，棋盘小鱼干不变。 |
| 打伤害 | **恢复原版完整橙金火力条**。上方居中显示「伤害 44 / 90」等实际值。起点猫爪，命中后火焰爪印随填充推向右端灰怪，打满以星光收尾。 | 第 4 关检查零、部分、满 90。保留条身弧度、亮边和火尾。 |
| 伤害＋收鱼加成 | 下方沿用同一根完整火力条。上方左侧伤害，右侧小鱼由青变金并显示「集齐 +30」。集齐后绿色勾和「已加 30」，星光落到火力条。不要分割成两块面板或拼接半条溪流。 | 第 5 关 140/+30、第 9 关 130/+25、第 18 关 170/+40、第 20 关 200/+40。**只要求伤害达标**，未集齐也能赢，此时收起可选加成、伤害居中。 |

数据来自 [Levels](../../assets/scripts/Levels.ts)、[Session](../../assets/scripts/Session.ts) 与 [LevelView](../../assets/scripts/LevelView.ts)。按 `level.goal` 和 `level.bonus` 分派，进度取 `s.max - s.hp`，总量取 `s.max`，步数取 `s.moves`。收鱼看 `run.fishCount` 与 `level.fish.length`。沿用命中、落鱼的显示时机，别在点击瞬间预支进度。区分配置加成、当次触发的 `run.bonus` 和持续显示的集齐状态。UI 只表现已结算的数据，不能再次加伤。重开、切关、退出时清掉旧动画和临时标记。

## Cocos 落地与素材入口

1. **场景结构**　从 [Main.scene](../../assets/scenes/Main.scene) 与 [FourPaws.ts](../../assets/scripts/FourPaws.ts) 接入。建议在 Cocos `Canvas` 节点下拆出 `HomeView`、`BattleHUD`，后者含顶栏、`GoalStrip`、`ToolBar`。用 `UITransform`、`Widget`、`Sprite`、`Label`、`Button` 或节点事件布局交互。箱子、花、冰、芽、鱼是可独立更新的子节点。火力槽、填充、火焰爪、怪物、文字分层，可用水平填充 Sprite 配移动爪印。按状态变更复用节点，避免每帧重建。
2. **消除重复渲染和触摸**　核对 [App](../../assets/scripts/App.ts)、[Home](../../assets/scripts/Home.ts)、[Game](../../assets/scripts/Game.ts) 中的旧绘制和输入，尤其是 [Garden.controls](../../assets/scripts/Garden.ts)、`LevelView.hud`、[NativePanels 与 NativeBoard](../../assets/scripts/NativeBoard.ts)。主线启用新 UI 时按职责关闭对应旧绘制、缓存和命中区。保留现有棋盘与战斗特效渲染，确认暂停、技能、[结算](../../assets/scripts/Victory.ts) 的遮挡与输入优先级。沿用一份会话和存档，保持[浏览器入口](../../tools/browser.ts)与归档模式可用。
3. **首页与道具切图**　复用[小院背景](../../assets/art/homebg.png)、[导航图集](home-garden/sheet.png)、[资源图标](home-v1/items.png)、[木牌与猫耳吊牌](../../preview/gui-art/props.png)。切片坐标对照 [ui.js 的 frames](../../preview/gui-art/ui.js)。四道具原图形见 [garden.html](concepts/garden.html)，提取范围见 [build.cjs](../../preview/maple-fire/build.cjs)。离线导出透明独立精灵并导入 Creator。
4. **目标素材**　[goals.js](../../preview/maple-fire/goals.js) 的 `garden / fishIcon / gather / decoration / strike` 给出布局、鱼形和动效参考。用[原图集](../../preview/maple-goals/branch.png)取中段、火焰爪、花和芽，[简化图集](../../preview/maple-fire/tips.png)只取木枝、雪枝、溪流两端。两端各取原宽 17%（溪流 19.2%），显示宽度缩至 92%，饱和度约 90%，装饰层不透明度 94%。青鱼和金鱼按 `fishIcon` 单独导出。运行时不依赖预览目录、DOM 或演示脚本，不带入快速跳帧和调试面板。
5. **微信资源**　沿用 art 分包与现有压缩流程，检查 Prefab 引用、图集 UUID 和主包体积。核对[引擎裁剪](../../settings/v2/packages/engine.json)是否支持所用组件和动画。原生 Label 实际绑定项目圆体，新增文案按工程约定[更新字体子集](../../assets-wechat/fonts/tools/subset-fonts.py)，检查中文与数字无缺字。

## 实装完成标准

先读 [工程约定](../../AGENTS.md)、[项目说明](../../README.md)、[微信迁移交接](../wechat/migration-handoff.md)和[协作流程](../harness/workflow.md)。检查工作区并行改动，在 [计划目录](../plans/) 新建实装计划，保护已有音频、关卡和其他会话的修改。只在 Mimi 内施工。

- 按[验证矩阵](../harness/verification.md)执行 `npm test`、`npm run test:levels`、`npm run test:archive`、`npm run build:wechat`、`npm run test:build`、`npm run art:verify`、`npm run test:wechat`。核对构建日志和产物。检查[第五关两条路线](../../tests/level-routes.cjs)，含 `l5NoFish`。
- 验收首页进入、选关、重开、暂停、静音、四道具、胜负结算、返回首页及进度恢复。覆盖窄屏、长屏、刘海和胶囊，确认无截断、重影、穿透和重复扣量。
- 留下 Creator 可编辑节点层级、实际运行首页和五种目标的画面对照，重点附混合关两种结局。分别写清浏览器、Cocos 构建、微信模拟器和真机验证状态。设计稿截图只用于对照，不作实装证据。
