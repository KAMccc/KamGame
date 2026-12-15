# 金叶回廊 · 首页与局内界面对照

[打开互动对照](index.html) · [首页](compare-home.png) · [局内](compare-battle.png) · [晨雾版](compare-mist.png)

以原三栏对照中间的 [H1 暖光](../home-academy/home-h1.png) 为默认背景，也可以切换 H2 晨雾和六组猫。局内保留[实际战斗](../README.md)的春日背景、猫、怪物与四种棋子的身份色。三个选项共用 390 × 844 画板、按钮位置和棋盘输入。

| 选稿 | 首页与局内共用的设计 | 战斗中 |
| --- | --- | --- |
| [A 枫糖奶油](compare-a.png) | 奶油圆键、棕色线稿、橙色强调。关卡和波次牌都用猫爪。 | [40 / 60](a-mid.png) |
| [B 星夜蓝金](compare-b.png) | 暹罗披风的蓝底与金色，四角星和不对称弧角。道具和导航共用浅金图标。 | [40 / 60](b-mid.png) |
| [C 莓果缎带](compare-c.png) | 布偶披风的红与米白，关卡按钮带缝线，菜单和道具用反色剪影。 | [40 / 60](c-mid.png) |

## 试玩

打开本地页面，可按首页、局内或同套双屏对比。点第 3 关进入现有庭院第一波，点击左上角暂停可以继续或回到小院。首页关号是样例，体力通过页面参数在本轮内传递，切换方案、重开对照页可重置。每栏对局相互独立。这里没有接入关卡存档、付费或微信。

## 复验

在 Mimi 目录运行 `node docs/ui/courtyard-kit/build.cjs` 后运行 `node docs/ui/courtyard-kit/review.cjs`。前者用 esbuild 在内存中接入设计稿的托盘、进度、按钮与暂停胜利层，输出到本地 preview/kit-game.js。后者在 Chromium 中重拍三套对照、检查点击与开局体力、消除、道具选中、行列清除、胜利、下一波、回院及窄屏暂停恢复。切换目录或清理 preview 后需重新构建。设计稿按比例缩放，尚未验证原生节点、微信胶囊和真机性能。

- [glyph.js](glyph.js) 在 40 单位方格中用 SVG 绘制图标，[kit.css](kit.css) 控制形状、配色与文字，[kit.js](kit.js) 读取局内状态和绑定界面。首页沿用已有 V2 与学院稿的猫咪和交互。
- 标题和道具沿用项目糖圆体。[labels.py](labels.py) 通过原工程字体脚本与只读源字体导出额外 13 个菜单字，独立存为 labels.ttf，遵循[原字体许可](../../../assets-wechat/fonts/LICENSE-MaoKenTangYuan.txt)。字体产物已随稿保留，重建需要 Python 和 fontTools。
- 本目录是浏览器选稿。正式 Cocos 场景、微信压缩图集和战斗源码均未替换。

