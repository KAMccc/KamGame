# 普通猫头像可读性实装

2026-12-15。把庭院验证版里「普通猫咪」的可读性调整实装到主游戏（庭院主界面 + 微信原生棋盘）。

## 调整内容（对齐设计）

[设计对照](../wechat/evidence/cat-faces/design-comparison.png)（二十关验证页设计原稿）：普通猫头像 **缩小约 16%**（128 → 108），**降低明暗反差**（头像以 0.87 alpha 叠在身份色底上），并**增加颜色留白**（每格四周约 10/128 的身份色带，圆角 28）。

- 身份底色沿用原色：橘 `#ffbc60`、暹罗 `#8ecdee`、奶牛 `#bbd76f`、布偶 `#ff9db8`。
- 只改普通猫头像画法；棋局、点击区域、消除/掉落/出招时序、特效、道具、特殊棋子（纸箱/冰/鱼/兔/猫头鹰/石块）和全部 20 招动画均不变。
- 普通猫头像仍保留原来的耳形、花纹、表情；缩小后四周露出更多身份色，便于在密集 9×9 棋盘上分辨。

## 实现

- 新增共享缓存 [assets/scripts/FaceCache.ts](../../assets/scripts/FaceCache.ts)：`readableFaces(surface, art)` 生成一张 512×128 图集（每猫 128），画圆角身份底色 → 108×108 头像 → alpha 0.87。二十关验证页、主界面 Canvas 与微信原生棋盘共用同一函数，保证一致。
- [Game.ts](../../assets/scripts/Game.ts)：主界面与开发预览的普通猫通过 `ownFaces` 取可读头像；旧预览/归档模式（无 garden 布局）与关卡页「原版」切换仍用原图；`inspect().faces` 供回归测试读取。
- [NativeBoard.ts](../../assets/scripts/NativeBoard.ts)：微信端静止棋子改为复用同一张 512×128 可读头像图集（帧 128×128，节点仍 54×54）。此前直接从 `garden.png` 裁 128 全脸。
- [tools/level-view.ts](../../tools/level-view.ts)：删除重复的 `softFaces`，改用共享 `readableFaces`；二十关页仍可按 V 在原版（garden 全脸）与新版（可读头像）间切换，便于对照。
- 微信 `art` 分包与压缩图集不变（仍 22 张）；可读头像在运行时由已有素材合成，不新增包体资源。

## 验证

- 新增 [tests/cat-faces.cjs](../../tests/cat-faces.cjs)（随 `npm test`）：校验 512×128 图集四猫的身份底色/头像区域，并把主界面 9×9 棋盘上四只猫的渲染像素与图集对应位置比对（身份色带、中心像素）。
- `npm test` 通过（含 18 个 Node 用例、320 组档位/伤害、81 格触摸、70 帧消除、道具/满花、猫头像、技能背景、8 种布局）；`npm run test:archive` 29/29；`npm run test:levels` 通过（33 条规则用例 + 二十关浏览器触摸/切关/原版 V 切换）。
- 证据：修复前主界面见 `docs/wechat/evidence/garden-0.4.0/browser-start.png`；修复后见 [after-main-board.png](../wechat/evidence/cat-faces/after-main-board.png)、[before-after-board.png](../wechat/evidence/cat-faces/before-after-board.png)、[after-main-mid.png](../wechat/evidence/cat-faces/after-main-mid.png)；设计对照 [design-comparison.png](../wechat/evidence/cat-faces/design-comparison.png)。
- 微信模拟器实拍：[wechat-main.jpg](../wechat/evidence/cat-faces/wechat-main.jpg)（149×321 模拟器窗口）；原生棋盘与浏览器均显示 108/128 可读头像。真机持续可读性/触控仍待用户确认。0.4.2 上传前已重跑完整微信模拟器回归，0 失败；**0.4.2 已于 2026-12-15 18:41 上传为微信开发版**（管理员确认，回执 `outputs/Mimi/upload/upload-0.4.2.json`），后续随 **0.4.3 开发版**（2026-12-15 20:05，回执 `outputs/Mimi/upload/upload-0.4.3.json`）继续上传。

## 边界与注意

- 只影响「普通猫」头像；特殊棋子仍用关卡图集，石块/冰/纸箱等画法不变。
- 关卡验证页「原版」仍显示旧的全脸头像；主游戏不再提供旧版切换（如需回退，改 `Game.ts` 的 `ownFaces` / `NativeBoard.ts` 即可）。
- 头像缩小与降对比是视觉调整；在低亮度或强光下是否足够清晰需真机确认。
- 二十关数据与「猫头鹰点一次随机清一种」是同一工作区的并行改动；本次头像实装已完成回归，并在二十关页与主界面共用同一图集。
