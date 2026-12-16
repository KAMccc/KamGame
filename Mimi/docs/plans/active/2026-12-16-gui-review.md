# 小院与战斗 GUI 选稿

- active，2026-12-16。Lead 与验证由 Codex 负责。基线为用户提供的两张 0.5.0 截图与本地 ea067c3。
- 本轮为设计评审材料。先看小院和战斗配套稿，用户确认方向后才进入游戏实现。
- 只写本计划和 [本地设计目录](../../../preview/gui-dec16/)。只读 20 关规则、现有美术、庭院旧版图标与测试路线。不改游戏、存档、并行任务或微信包，不占用模拟器，不推送。
- 提案保留原猫和场景。首页突出当前关和目标，战斗用实物替换花藤进度，恢复四枚原图标并保留数量。参考 Royal Match 首页分区、梦幻花园开局目标。
- 预算为本轮一套主稿和状态变体、两轮观感校对。图标来源或盘面无法核对时明确记录，避免将设计状态当成实机。无门禁例外。

| 编号 | 验收项 | 标准 | 验收人 | 证据 | 状态 |
| --- | --- | --- | --- | --- | --- |
| A1 | 首页 | 猫与开局入口突出，目标预告易读 | Director | 小院稿 | 待验证 |
| A2 | 战斗 | 七箱逐个结算，冰、鱼、伤害有区别，四枚道具无常驻文字 | Director | 战斗稿 | 待验证 |
| A3 | 设计预览 | 本地打开、切换场景和进度，检查典型屏宽和资源 | Codex | 浏览器检查 | 通过 |

## 设计评审

[对照图](../../../preview/gui-dec16/GUI.png) · [可点击预览](../../../preview/gui-dec16/index.html) · [拆箱进行中](../../../preview/gui-dec16/battle-3.png) · [伤害与收集加成](../../../preview/gui-dec16/bonus.png)

- 小院 A 延续大关卡键，B 将关号、目标物、需求量与开始放在一张卡中，推荐 B。底栏保留四入口。参考 [Royal Match 的首页区域入口](https://dreamgames.helpshift.com/hc/en/3-royal-match/section/12-tasks-and-areas-1608111909/) 和 [梦幻花园的开局目标](https://playrix.helpshift.com/hc/en/5-gardenscapes/faq/15570-how-do-i-play-match-3-levels-1756230194/)，画面使用本工程美术。
- 战斗统一展示已完成数量。目标小于等于 9 个时单行，更多时双行。已完成位置淡化并打勾。伤害关用累计条，鱼干加分独立提示。点击目标查看规则。道具取自 [旧版庭院稿](../../ui/concepts/garden.html)，保留角标，选中后短暂显示说明。
- 在 Mimi 目录运行 node preview/gui-dec16/build.cjs、node preview/gui-dec16/proof.cjs 和 node preview/gui-dec16/sheet.cjs。Chrome 本地文件验证 20 关切换开局、进行中、完成，目标容器无横向溢出。验证四个道具的使用和计数、暂停恢复、六种视口 320×568 至 1366×768 下的布局。第三关进行中已修正为收集 1/3，加分标志移到两角色之间。
- 预览内嵌当前规则与测试路径，点击棋盘直接结算，战斗角色固定用于排版。无存档、完整演出、音频或正式结算流程。未更改游戏或构建微信，未做微信与真机验收。A1、A2 等待用户评审。

## 第二轮 C / D / E

- A1、A2 视觉打回。用户指出首页主按钮、导航、目标、顶部操作和步数的外框过重，像网页及数字串。保留一关七箱与道具图标，撤去重复目标和常驻大底框。
- 追加写入 [第二轮预览](../../../preview/gui-art/)，原 A/B 稿保留。方向为秋林路牌、海风邮局、星夜天台。新增手绘图集与两张场景仅在选稿中使用。
- 复核三种版式、正常和完成状态、不同关卡与手机宽度。用户验收点为选择主题与布局，不动游戏工程和发布产物。

第二轮交付见 [三版交互稿](../../../preview/gui-art/index.html)、[重点区域](../../../preview/gui-art/detail.png)、[主界面](../../../preview/gui-art/homes.png)、[战斗](../../../preview/gui-art/battles.png)、[战斗进行中](../../../preview/gui-art/progress.png)。C 用藤蔓与开花，D 用旅行路线与邮戳，E 用连线与亮星。关卡目标点按查看说明。D、E 的背景为独立选稿，未批准替换场景。

在 Mimi 目录运行 node preview/gui-art/prepare.cjs、build.cjs、check.cjs、sheet.cjs（后三个同目录）。Chrome 通过三版各 20 关的三种状态、四个道具的使用与库存、暂停和六种视口布局检查。修复了原型中手动选格后清除选中标签的异常，以及双位数关号的换行。验收范围为本地 GUI 排版与点击，未接微信、存档和攻击演出。三版视觉仍待 Director 选稿。

## 第三轮 C 枫林小径的战斗目标

用户选中 C 方向进一步看目标区。只写本计划和 [目标区设计稿](../../../preview/maple-goals/)，保留前稿。关卡以 Levels.ts、Session.ts 和测试路线为准。单独设计拆箱、冰块、收鱼、伤害、伤害可选收鱼加成五种显示。保留 C 顶栏、道具、角色、棋盘。检查开局、进行中、完成、18 个目标、混合关未集齐过关以及手机宽度。仅供用户评审，不实装。

[交互稿](../../../preview/maple-goals/index.html) · [全部状态](../../../preview/maple-goals/goals.png) · [收集关](../../../preview/maple-goals/collect.png) · [伤害和双排](../../../preview/maple-goals/strike.png) · [不收鱼过关](../../../preview/maple-goals/no-fish.png)

在 Mimi 下运行 node preview/maple-goals/build.cjs、node preview/maple-goals/proof.cjs、node preview/maple-goals/sheet.cjs。Chrome 验证 20 关三种状态、7 种视口、四个道具、第三关动态演示、第五关鱼干 0/3 仍能达到 140/140。已把伤害数字移到金爪上方。选稿保留原排版尺寸，目标区单独动效，棋盘按实际规则直接结算。无需微信构建，尚待用户评审。

## 第四轮 溪流收鱼和混合目标

用户反馈鱼和混合目标需要重做，两端配饰只弱化一点。追加独立的 [溪流版本](../../../preview/maple-stream/)，保留第三轮原稿，用户评审两种目标和配饰强度。维持 C 的棋盘、顶栏、道具、关卡与原有过关条件。以第 3、10、5 关评审三鱼、四鱼、收鱼加伤，同时复核不收鱼过关与其他目标。

[交互预览](../../../preview/maple-stream/index.html) · [前后对比](../../../preview/maple-stream/compare.png) · [两种通关路径](../../../preview/maple-stream/states.png) · [战斗画面](../../../preview/maple-stream/collect.png)

- 鱼影从青色变成金色，取消鱼篓和重复计数。混合关用同一根弧形枝条显示主伤害，鱼作为加成放在上方。集齐后显示实际加成及勾号，未集齐打满伤害后收起可选加成。只调整目标区，棋盘里的鱼干保持现有资源。
- 场景配饰两端宽度收窄 8%，饱和度为原来的 90%，略降对比和不透明度；目标物保持原强度。
- 在 preview/maple-stream 运行 node compose.cjs、node proof.cjs、node compare.cjs、node sheet.cjs。Chrome 本地验证 20 关 60 种状态、四道具、七种视口、收鱼自动演示和第五关不收鱼通关，检查三鱼和四鱼以及 25、30、40 的加成数据。未实装，未运行微信或真机。

## 第五轮 火力条和配饰微调

用户指定恢复原有火力条并轻微简化两侧配饰。追加 [火力条设计预览](../../../preview/maple-fire/)，保留第四轮。普通伤害与混合关共享完整火焰猫爪进度，保留第四轮鱼影和收集加伤显示。仅改变两端装饰的细节，检查与旧稿对照、完整战斗屏和混合关两条通关路径。只做本地评审。

[前后对照](../../../preview/maple-fire/compare.png) · [伤害状态](../../../preview/maple-fire/states.png) · [完整画面](../../../preview/maple-fire/collect.png) · [交互稿](../../../preview/maple-fire/index.html)

新图集只用于溪流、木枝、雪枝的两端，保留原中段、火焰爪印和上一版小鱼。混合关上方保留鱼的收集与加伤提示，下方沿用普通伤害关火力条。默认打开第 5 关进行中。在 preview/maple-fire 运行 node prepare.cjs、node compare.cjs、node proof.cjs、node sheet.cjs 均通过，Chrome 覆盖 20 关开局、进行中、完成，四种道具、七种视口、收鱼演示与第 5 关两条通关路径。没有实装或微信验证。

## 设计确认与实装交接

用户认可第五轮效果，指定下一会话用 Cocos 实装。已整理[枫林小径 Cocos UI 实装交接](../../ui/maple-cocos-handoff.md)，首页取 C 左侧，战斗取第五轮火力条及简化配饰。已核对本机设计稿、素材和代码引用。此次只交付文档，正式工程实装及运行验收留给后续任务。
