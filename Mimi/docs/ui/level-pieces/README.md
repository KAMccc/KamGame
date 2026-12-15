# 庭院关卡 · 特殊棋子

2026-12-15。用于[庭院二十关验证版](../../design/garden-levels.md)，[实装对照](../../../preview/levels/pieces.png)上排放大第五关棋格，下排对比同一开局的原版与新版。按 V 可以切换。

- 纸箱使用原图，去掉旧的深色正方形底板，直接作为独立棋子图块显示。红封条、猫爪压印和木箱边角保留。
- 冰块改为覆盖整颗棋子的半透明冻结层：蓝白晶体、上角积雪和右下雪花叠在猫头像之上，底下的猫脸和身份底色仍能看见并参与同色连通判断。旧版切换仍保留原来的透空冰框。
- 小鱼干与水浪底座合成一张图，直接作为整格图块使用；不再绘制旧的青绿牌和单独旋转的鱼干。掉落、收集飞行、目标栏和奖励飘字共用这一画法。
- 白兔抱萝卜和紫猫头鹰保持原样，仍使用紫底金边圆章和右上星芒；伙伴底座继续使用图集里的圆形底板。
- 参考[《开心消消乐》特效组合](https://game.xiaomi.com/viewpoint/64855802_1638970416099_13)与[冰块关卡](https://game.xiaomi.com/viewpoint/1359077112_1667785165803_9)中伙伴和障碍的不同用途。只参考功能分类。图像没有输入第三方图像、角色或游戏截图，也未引入外部素材包。原四猫只在运行时作为冰层下的底图。

## 当前源图

- [透明源图](source.png)尺寸为 1536×1024，保留原来的六件图。当前图集只取其中的纸箱、白兔、猫头鹰和伙伴圆章底板；旧冰框和旧鱼干不再进入当前图集。
- [水浪与冰块源图](wave-ice.png)尺寸为 1774×887，由另一会话新做：左边是融合水浪底座的小鱼干，右边是整格冰块。图集生成时在冰块上叠加半透明霜层、实边和雪花。

## 图集维护

[工具](../../../tools/level-atlas.cjs)按可见边界裁切上述两组源图，输出 [480×320 图集](../../../tools/level-pieces.png)。每格 160×160，留两像素隔离边，实际宽高比由[视图](../../../tools/level-view.ts)还原。工具检查部件边缘留白，以及冰块中心的半透明程度、外沿实度与雪花可见度。替换源图后先核对裁切坐标，在项目根目录运行 `node tools/level-atlas.cjs`，再运行 `npm run test:levels`。仅关卡 HTML 内嵌此图，启动时解码一次。普通浏览器页和微信素材清单不变。

关卡视图在新版中只使用图集绘制纸箱、冰块和小鱼干；原版（V 切换）继续用旧矢量画法作对照。纸箱底板和鱼干底座的取舍以 `tools/level-view.ts` 的 `paintPiece` 为准。

## 旧版六件源图提示词（历史）

以下提示词生成的是 [source.png](source.png)。当前图集的冰块和小鱼干已经改由 [wave-ice.png](wave-ice.png) 提供，这段提示词只用于回看纸箱、兔子和猫头鹰等原图。

```text
Create one original production-ready mobile puzzle game sprite atlas, transparent PNG landscape 1536 by 1024. Exactly six isolated separate game assets, centered with generous clear padding in a precise THREE columns x TWO rows invisible grid of equal square cells. Each asset fits 83% of the width and/or height of its own cell. Absolutely no overlaps, no lines between cells, no scene, no words, no letters, no numbers, no ground shadows, no glow outside. Transparent space around each piece.
Art direction for all: exceptionally polished cozy magical cottage garden cat adventure, premium hand-painted 2.5D kawaii mobile match puzzle game, chunky compact rounded beveled volumes, clean deep plum-brown keylines, rich gradients, crisp glossy highlights from upper left, bright candy colors, luminous warm golden rim light, bold sculpted silhouettes readable even at 36px. Crafted luxury toy-like finish. No busy micro-details.
Top left: A sealed caramel brown corrugated cardboard delivery box, front-facing square with slight view of top, thick bright scarlet red sealing tape strip across the top down over front lip with zigzag torn edge, big dark brown embossed CAT PAW print centered on front, tiny cream shipping label, reinforced corners, beautiful crisp folded edges. No bow.
Top middle: a square hollow ICE FRAME viewed strictly straight on with rounded clipped corners. Rich saturated cyan, sapphire and white chunky faceted crystal ice rim, with a beautiful bright white six-point snowflake embedded in a blue jewel on lower right corner. Wide EMPTY SEE THROUGH TRANSPARENT CENTER cut out occupying 68 percent of width, to show a cat face in gameplay. No animal inside. 
Top right: one plump shiny golden dried fish treat, orange-gold shaped whole fish with clear large forked tail, caramel fin, embossed scallop scales, large dark brown bead eye, tilting diagonally with head at lower left and tail at upper right. Only the golden fish, no plaque, no background.
Bottom left: very cute expressive white bunny mascot head facing directly forward, two large upright pink-lined ears, sparkling big brown eyes, blush cheeks, joyous tiny open mouth and tiny white paws holding a bright orange carrot with green leaves under chin. No body, no backdrop. Compact as wide as tall. 
Bottom middle: adorable round violet baby owl mascot facing directly forward, two HUGE sparkling midnight eyes with golden irises surrounded by cream heart-shaped facial ruff, golden beak, little violet wings and tiny golden feet, rich purple feather tufts, a bright golden crescent moon jewel on forehead. No backdrop. Same proportions as bunny. 
Bottom right: one perfectly circular fancy magical medallion BACKPLATE viewed straight-on, thick polished yellow gold raised beveled ring with four tiny diamond sparkle inlays at cardinal points, inset deep rich royal purple enamel center with subtle radial sheen. Center completely plain dark purple, no symbol, no face. This round separate socket will be used under each mascot. Preserve blank spaces between all six assets.
```
