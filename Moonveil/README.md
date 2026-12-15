# 大黄蜂 · 残庭之战

在月光石台上操控大黄蜂，击败丝之母。默认采用第三人称背后视角，自动锁定丝之母。敌人身上的白色标记表示锁定中。近身或跳跃时镜头会拉远，冲锋穿身时会转向跟随。当前版本是一场可重复挑战的双阶段首领战。

## 开始游戏

用支持 WebGL 2 的 Chrome 或 Edge 打开 [index.html](index.html)。游戏等待第一次移动、跳跃、攻击或闪避后开战。电脑推荐横屏，触屏使用左摇杆移动、右侧按钮出招。切换窗口会暂停。

| 输入 | 行动 |
| --- | --- |
| WASD 或方向键 | 锁定时 W/S 接近或后退，A/D 绕敌。自由观察时按镜头方向移动 |
| Tab、鼠标中键或右上角准星 | 在锁定和自由观察间切换 |
| 鼠标或手指拖动画面空白处 | 进入自由观察，转动镜头并调节俯仰。攻击仍会自动瞄准 |
| J | 按住连续挥斩，第三击伤害更高 |
| 空格或 K | 跳过横扫和贴地震波 |
| 空中 J | 下击命中时弹起，想连续反弹需再次按下 |
| Shift 或 L | 朝移动方向闪避，无方向时向对手突进 |
| Q | 每次命中积 1 格丝，站在地面消耗 6 格恢复 2 点生命。施放中受伤会中断并保留丝 |
| Esc | 暂停或继续。暂停和结算时按 R 可重新挑战 |

丝之母冲锋前会锁定红色长条，向两侧闪开后追击。看到红圈落点要先离开，再跳过扩大的震波。半血后丝之母加速并放出十二枚飞针，沿两道弹道之间的空隙移动。

## 源码与验证

- [chase.js](chase.js) 处理第三人称镜头、目标锁定、移动方向转换和冲锋期间的转向。
- [core.js](core.js) 以每秒 120 步推进战斗，负责命中、无敌时间、资源与首领行为。
- [world.js](world.js) 在本地生成三维网格、纹理、灯光和特效。[game.js](game.js) 处理输入、时钟、音效及界面。无需联网获取模型或声音。
- 在仓库根目录运行 `node --test Moonveil/core.test.cjs Moonveil/chase.test.cjs` 验证规则。运行 `node Moonveil/pack.cjs` 生成[单文件离线版](../outputs/Moonveil/Moonveil.html)，可单独复制到其他电脑。
- 本地随附 Three.js 0.180.0 的浏览器构建，使用 [MIT 许可](vendor/three-LICENSE.txt)。如需重新生成，在本目录安装 three@0.180.0 与 esbuild@0.25.11 后运行 `npx esbuild three-entry.mjs --bundle --format=iife --global-name=THREE --minify --outfile=vendor/three.js`。正常试玩和打包无需安装依赖。

## 角色资源

- 大黄蜂使用已有 Blender 会话导出的 [Hornet.glb](../outputs/Hornet-Silksong/Hornet.glb)。网页加载精简后的 [hornet.js](hornet.js)，包含 17 根骨骼、4 段动画和 47,094 个三角面。游戏播放待机片段，按实时动作叠加跑动、跳跃、挥针、下击和披风摆动。
- [mantle.cjs](mantle.cjs) 按原模型的十一道褶裥重建网页用披风表面，为内外层和三层围领写入 UV 与褶皱阴影。衣摆圆边两面的顶点与蒙皮权重相同。[fabric.js](fabric.js) 在加载时生成共用的斜纹布、滚边和针脚纹理。修改颜色或织纹后重新打包即可，修改衣摆形状或 UV 后需先重建角色资源。
- 丝之母根据本次提供的第二张图在 [world.js](world.js) 中建模，正面以外的细节和动作由本原型补全。六枚浮针是造型的一部分，二阶段攻击沿用十二道放射判定。
- 重建角色资源时，在游戏目录安装 `@gltf-transform/core@4.2.1`、`@gltf-transform/extensions@4.2.1`、`@gltf-transform/functions@4.2.1` 和 `meshoptimizer@0.24.0`，执行 `node prepare-hornet.cjs`。也可将新 GLB 路径作为第一个参数，须保持原骨骼、网格、材质命名和衣领尺寸。重做披风造型时也要同步更新 mantle.cjs。然后执行 `node pack.cjs` 更新离线版。
