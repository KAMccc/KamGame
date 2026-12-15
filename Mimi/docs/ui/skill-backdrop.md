# 技能大背景全幅覆盖（k=2 / k=3）

2026-12-15 修复。用户反馈：庭院主界面中猫猫释放 **4 技能（8–9 只，k=3）** 时，上方背景只盖住了旧战斗窗口，顶部安全区、HUD 上方和左右边缘仍露出庭院底图（见[反馈原图](../wechat/evidence/skill-backdrop/reported-before.png)）。3 技能（6–7 只，k=2）使用同一套背景，也存在同样截断，一并修复。

## 原因

- 庭院主界面把旧 520×1024 战斗场景整体缩放到 `battle` 区域，并沿用旧裁剪 `rect(0, 77, 520, 281)`；`duo.backdrop`、`sky`、橘猫火焰渐变都只填充这个矩形。
- 旧版整屏布局中该矩形上方就是 HUD；庭院长屏布局中上方还有安全区、HUD 和两侧留白，于是大背景看起来像一块贴在上半屏的矩形。
- 5 技能（10+，k=4）由 `finale` / `sunsetScene` / `cosmos` 在整屏坐标绘制，不受影响。

## 改法

- `Game.ts`：仅当 `live` 庭院主模式、非关卡模式、`k` 为 2 或 3 时，计算 `bleed` 区域：把战斗坐标系中的裁剪扩展到 **整屏宽度、屏幕顶部到花环下沿**（`y = 0 .. grid - 6`）。HUD、棋盘、花环、道具栏仍按原顺序在其后绘制，所以始终在最上层。
- `BallAndBear.ts` 的 `backdrop(id,k,t,bleed?)`、`Game.ts` 的 `sky(...)` 与橘猫火焰渐变：有 `bleed` 时填充整块区域；渐变仍锚定原来的 `77..350` 区间，画布对区间外自动使用首/尾颜色，因此顶部延伸与原背景顶端颜色连续、底部到花环前连续。
- 旧预览/归档模式（`!live`）和五关验证页（`opts.levels`）不启用 `bleed`，像素回归与关卡画面不受影响；k=4 全屏终极不变。
- 仅开发/体验环境的 `holdUltimate` 命令扩展了 `k` / `at` 参数（默认仍为 k=4、1690ms），用于在模拟器冻结并截图 3/4 技能；诊断 `state` 增加 `rate`。release 不暴露这些能力。

## 验证

| 项 | 结果 |
| --- | --- |
| `tests/skill-backdrop.cjs`（新增，随 `npm test`） | 四只猫 × k=2/k=3 合成对应数量连通块触发技能；采样顶部左/中/右（y=3、y=40）像素，均与庭院底图基线有显著变化（阈值 >40），证明全宽、全高覆盖；`npm test` 通过 |
| 归档对比 | `npm run test:archive` 29/29 通过（旧布局/旧预览未变） |
| 五关验证 | `bleed` 不用于关卡；关卡测试不涉及本次改动（此前 `npm run test:levels` 12 项 + 浏览器路线通过） |
| 微信模拟器实拍 | 0.4.1 构建中，真实触摸触发 k=2（布偶 6–7）与 k=3（暹罗 8–9）并冻结截图：天空/紫色背景覆盖到屏幕顶边与左右边缘，HUD、花环、棋盘、道具栏仍在最上层；见 [wechat-k2.jpg](../wechat/evidence/skill-backdrop/wechat-k2.jpg)、[wechat-k3-clean.jpg](../wechat/evidence/skill-backdrop/wechat-k3-clean.jpg) |
| 浏览器对照 | 四猫 k=2/k=3 全幅实拍与修复前对照见[证据目录](../wechat/evidence/skill-backdrop/)；k=4 保持全屏 |
| 真机 | 尚未验证（与既有真机项一致：帧率、发热、胶囊/安全区、音频中断） |

## 证据

- 反馈原图：[reported-before.png](../wechat/evidence/skill-backdrop/reported-before.png)
- 修复前 3 技能：[before-garden-cat3-k2.png](../wechat/evidence/skill-backdrop/before-garden-cat3-k2.png)
- 修复后浏览器：`after-garden-cat{0..3}-k{2,3}.png`、`after-garden-cat3-k4.png`
- 修复后微信模拟器：`wechat-k2.jpg`、`wechat-k3-clean.jpg`
- 回归测试：[tests/skill-backdrop.cjs](../../tests/skill-backdrop.cjs)

## 已知边界

- 覆盖只针对庭院主界面的 3/4 技能；旧版 520×1024 预览（含 `#archive`、`GardenLevels` 五关页）保持原裁剪。
- 背景在全幅区域使用原渐变的顶端/底端颜色延伸，未重新设计顶部画面；与 HUD/花环的层级不变。
- 截图由微信开发者工具冻结帧采集；该工具存在缓存旧帧现象，实拍以冻结帧与浏览器 390×844 图交叉核对。
