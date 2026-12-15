# 金叶回廊 · 局内风格的三套首页选稿

[互动对照](index.html) · [奶牛猫与布偶猫](compare-23.png) · [橘猫与暹罗猫](compare-01.png)

以本轮图 1 的现行战斗界面为参照。图 2 对应 [H1 暖光](../home-academy/scene.html#h1-23) 和 23 号组合。三版共用这张背景与猫咪。舞台、点击反馈和排版来自 [V2](../home-v2/README.md) 与[学院稿](../home-academy/README.md)。本轮只调整首页，未改战斗或正式项目资源。

| 版本 | 设计重点 |
| --- | --- |
| [D 猫爪小院](home-d.png) | [战斗原稿](../concepts/garden.html) 中道具键的奶油高光、焦糖色底边和投影。关卡按钮借用波次牌的猫爪徽章，改用暖橙色。 |
| [E 枫糖手账](home-e.png) | 枫叶与橙色按钮对应左侧枫树。四个彩绘物件顺着卷轴弧线排列，顶部为三个独立的资源栏。 |
| [F 晴空宝石](home-f.png) | 蓝釉按钮与水晶鱼呼应。底部四个独立的圆牌取自暂停按钮的形状，保留更多庭院背景。 |

[原始透明图集](sheet.png) 由内置 imagegen 参照两张用户截图与[战斗图集](../../../assets/art/garden.png)生成，采用[这组提示词](prompt.md)。原[透明道具](../home-v1/items.png)继续提供体力、猫爪币、水晶鱼及部分导航图标。未生成或替换猫咪原画。裁切用 [home.js](home.js)，样式用 [home.css](home.css)。文字使用项目糖圆体与[选稿的补充字形](../courtyard-kit/labels.ttf)，见[字体许可](../../../assets-wechat/fonts/LICENSE-MaoKenTangYuan.txt)。

直接打开互动页，同步换猫或点击各栏名称单独查看。关号与体力为样例。点关卡模拟扣 5 点，场景重载后重置。选稿未接入正式对局。运行 `node docs/ui/home-garden/review.cjs` 重拍两组对照和单版大图，并复验六组猫咪、按钮、弹出提示和四种浏览器尺寸。
