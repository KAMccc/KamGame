# 动画连续性与收招统一（P0）

2026-12-15。用户反馈：猫在释放技能、待机休憩时会先缩放或位移一下再闪回原位，连续出招时尤其明显（例如布偶猫 k=4 巨熊抱抱、暹罗猫 k=3 月影分身）。

## 原因

- `Game.ts` 只在 `live && !attack` 时把猫包在 1.10、敌人包在 1.17 的外层缩放里，攻击为 1.00，开始/结束时直接硬切。
- 攻击结束时 `Session` 按 `durations` 直接清空 `attack`，下一帧改画 idle；同猫连击时 `delay = 0`，没有过渡帧。
- 各招收招姿态与 idle 基准不一致：`SunAndMoon.back()` 回的是 `tiger(1,123,345)` / `sprite(5,123,345)`，idle 基准是 `tiger(0,123,344)` / `sprite(0,121,344)`；奶牛/布偶部分招式结束在 `scoop` / `cuddle` 等非 idle 姿态。
- 布偶 k=4 的 `mount()` 在整屏 520×1024 坐标系绘制，普通待机在庭院战斗区域坐标系绘制，两套坐标系下同一姿态的屏幕位置和大小不同。

## P0 改法（已随 0.4.3 上传）

- `Catalog.ts` 新增四猫 `homePoses`；`Animation.ts` 的 `Stage` 暴露 `gardenMain`（仅 `main() && !opts.levels`）与攻击的 `cat` / `k`。旧预览、归档、二十关仍走原逻辑。
- 待机/攻击额外缩放改为 120ms 的模拟时间 smoothstep 补间：猫 1.10→1.00、敌人 1.17→1.00，围绕各猫 `homePose` / 敌人锚点；暂停冻结、慢放按模拟时间推进，队列同帧连续出招时保持攻击缩放不回弹。
- 四猫收招统一：橘猫/暹罗的 `back()` 回到各自 `homePose`，并把有效收招终点压到 `duration - 100ms` 内；`fishCast` / `ultPose` 的结束姿态改为 `homePose`；奶牛 `serve` / `spike` / `volley` 与布偶 `toss` / `rally` / `march` 最后 100ms 回到 `idle` / `hug` 的 `homePose`；布偶 k=4 的 `hug` 提前到 2300ms 进入，仍使用原 2450ms 结束时间。
- 布偶 k=4 在 2300–2450ms 内通过 `GardenLayout` 推导出的战斗区域变换，把整屏绘制的猫平滑映射回庭院落脚点；不按分辨率写死补偿值。按默认安全区计算，390×844 约 -9.7/-21.5px、375×667 约 +21.8/-64.6px、430×932 约 -10.7/-19.3px，与复核表一致。
- 不改 `marks`、`durations`、命中时刻、音效、队列、随机数和战斗结算；不新增大尺寸离屏画布。

## 验证（0.4.3）

- `npm test`、`npm run test:levels`、`npm run test:archive`（29/29）、`npm run build:wechat && npm run test:build`、`npm run art:verify` 通过。
- 微信开发者工具完整 `npm run test:wechat` 0 失败（20 招、道具/满花、暂停/静音、待机打断、字体、WebAudio、无运行时错误），报告 `outputs/Mimi/wechat-test/report-2026-12-15T11-58-32-633Z.json`。
- 浏览器抽查：暹罗 k=3 的 1559→1561ms 收招前后姿态/落点一致；布偶 k=4 的 2300→2450ms 落脚点与缩放平滑回归；其他攻击最后 100ms 已回到各猫 `homePose`。

## 尚未实施的 P1

- `back()` 内部收招段的 100–120ms 过渡，以及暹罗 k=3 的 1298ms 等内部切换。
- 布偶巨熊内部 544/1798/2150/2265 等姿态切换的过渡；544ms 的演出节奏保持原设计。
- 同猫连击、换猫入场、待机休憩中断的过渡；休憩首尾额外挤压缩放的移除/减弱。
- 新增 `tests/animation-continuity.cjs` 全量用例（20 招起手/收招、8 套休憩、30/60 FPS、慢放、多分辨率、角色区域像素连续性）。
