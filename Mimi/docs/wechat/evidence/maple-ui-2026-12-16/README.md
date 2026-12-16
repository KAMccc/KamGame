# 枫林小径首页与二十关战斗 UI · 证据

2026-12-16 ｜ 本地实现与验证，未上传、未提审、未推送。

> **1.0 首页清理说明**：本目录记录的是 1.0 首页清理前的枫林 UI 实装证据，其中首页截图仍显示
> 资源栏、礼盒和底栏四入口。2026-12-16 的 1.0 首页占位清理及清理后截图见
> [home-cleanup-2026-12-16](../home-cleanup-2026-12-16/README.md)；战斗、目标、结算等证据不受影响。

实现结构、素材和回归入口见 [枫林小径 UI](../../../ui/maple-ui.md)。定稿与实现对照使用本机
`preview/gui-art/C.png`（首页 C 左半屏）与 `preview/maple-fire/collect.png` / `strike.png` /
`states.png` / `no-fish.png`；设计稿只作对照，不作为实装证据。

## 画面对照

| 对照图 | 内容 |
| --- | --- |
| [compare-home.jpg](compare-home.jpg) | C 首页设计稿｜Cocos 原生 web-mobile 实测｜微信模拟器实测 |
| [compare-goals.jpg](compare-goals.jpg) | 五种目标进行中（拆箱 3/7、破冰 7/9、收鱼 1/3、伤害 44/90、伤害+收鱼 66/140）设计稿与 Cocos 原生 Prefab 实测逐行对照 |
| [compare-level5-mid.jpg](compare-level5-mid.jpg) | 第 5 关 66/140（设计稿）与同进度 Cocos 原生实测全屏对照 |

![首页对照](compare-home.jpg)
![目标对照](compare-goals.jpg)
![第 5 关对照](compare-level5-mid.jpg)

## 实际运行截图

### 微信开发者工具模拟器

18 张微信开发者工具模拟器实际画面在 [01-home.jpg](01-home.jpg) 至 [18-level19-boxes-18.jpg](18-level19-boxes-18.jpg)，
均为 iPhone 12/13 390×844、模拟器 liteMode 窗口截图（293×633，关闭截图优化后转存 JPEG），未绘制或替换游戏内容。
截图时的运行状态见 [simulator-stages.json](simulator-stages.json)。

| 截图 | 画面 / 状态 |
| --- | --- |
| [01-home.jpg](01-home.jpg) / [02-level-map.jpg](02-level-map.jpg) | 原生首页；20 关选择面板 |
| [03-level1-boxes-start.jpg](03-level1-boxes-start.jpg) / [04-level1-boxes-mid-3-of-7.jpg](04-level1-boxes-mid-3-of-7.jpg) | 第 1 关 7 箱；拆 3 箱后 3 花 4 箱（hp 4/7、13 步） |
| [05-level2-ice-start.jpg](05-level2-ice-start.jpg) / [06-level2-ice-mid.jpg](06-level2-ice-mid.jpg) | 第 2 关 9 冰；7 芽 2 冰（hp 2/9） |
| [07-level3-fish-start.jpg](07-level3-fish-start.jpg) / [08-level3-fish-mid.jpg](08-level3-fish-mid.jpg) | 第 3 关 3 条青鱼；捕获 1 条后原位金鱼（run.fishCount=1） |
| [09-level4-damage-start.jpg](09-level4-damage-start.jpg) / [10-level4-damage-44-of-90.jpg](10-level4-damage-44-of-90.jpg) | 第 4 关 0/90；3 步后 44/90（hp 46/90、14 步） |
| [11-level5-mixed-start.jpg](11-level5-mixed-start.jpg) / [12-level5-mixed-bonus-got.jpg](12-level5-mixed-bonus-got.jpg) | 第 5 关 0/140、集齐 +30；9 步后 116/140、3 鱼全金、已加 30、12 步 |
| [13-level5-mixed-victory.jpg](13-level5-mixed-victory.jpg) | 正常路线 140/140、fishCount=3 关胜利 |
| [14-level5-direct-start.jpg](14-level5-direct-start.jpg) / [15-level5-direct-mid-no-fish.jpg](15-level5-direct-mid-no-fish.jpg) | 再入第 5 关；9 步后 106/140、0 条鱼，仍为集齐 +30 |
| [16-level5-direct-victory.jpg](16-level5-direct-victory.jpg) | 直接通关（`l5NoFish`）140/140、fishCount=0 关胜利 |
| [17-level17-ice-18.jpg](17-level17-ice-18.jpg) / [18-level19-boxes-18.jpg](18-level19-boxes-18.jpg) | 第 17 关 18 冰、第 19 关 18 箱，均为两行 |

证据采集时把本地 `mimi.levels` 预置为 `unlocked=20,current=1`，以便在同一轮覆盖第 17/19 关与第 5 关两条路线；
新玩家的逐关解锁、锁关不可进入、进度保存由 `npm test` / `test:levels` / `test:wechat` 另行验证。采集脚本
[maple-wechat-evidence.cjs](../../../../tools/maple-wechat-evidence.cjs) 的选关、进入、暂停、回小院与胜利返回使用真实触摸，
棋盘步数通过仅开发/体验环境开放的诊断命令桥逐手出招（与正式出招共用 `Session.start`）。

### Cocos 原生 web-mobile 构建

`build/web-mobile` 调试构建用于在浏览器运行时直接检查 Prefab 节点，20 张截图在 [cocos-web/](cocos-web/)，
完整 40 项运行时检查见 [cocos-web/native-check.json](cocos-web/native-check.json)。这些截图来自 Cocos 引擎里的
`HomeView.prefab` / `BattleHUD.prefab` 节点，不是 `preview/FourPaws.html` 的 Canvas 兼容画面。覆盖：

- 首页原生 Prefab、资源/设置/礼盒提示、猫点按、选关面板、锁关拒绝、开始第 1 关、暂停/回小院/重进、通关后回家；
- 四道具：选中、重新打乱、猫爪锤九宫格实际结算并扣量；道具余量标签镜像 Session；
- 五种目标与节点换帧：3 花 4 箱、7 芽 2 冰、金鱼/青鱼、44/90 填充条、66/140（2 金 1 青、集齐 +30）与集齐后 已加 30；
- 混合关正常路线（鱼 3/3 获胜）与 `l5NoFish` 路线（鱼 0/3 获胜）、可选加成节点在直接通关时隐藏；
- 失败遮罩/再试一次、胜利「下一关」与「返回」、进度更新、第 17/19 关两行 18 目标；
- 原生 Button 命中与子视觉节点、Label 换字、Sprite 换帧、FILLED 火力条。

限制说明：当前通关时既有胜利弹窗会隐藏原生战斗 HUD，所以「开局/进行中」目标条有实际截图；「完成」状态
通过上述运行时的换帧断言（3 花/4 箱、7 芽/2 冰、金鱼、满条）和 [tests/maple.cjs](../../../../tests/maple.cjs)
覆盖，没有把胜利遮罩下的 HUD 另行拼图冒充实际画面。第 5 关直接通关后的目标条同样被胜利弹窗遮住，其
`bonusGroup` 已隐藏、`fishCount=0` 且正常获胜由原生运行时和状态断言验证。

## 静态与运行时证据

- [prefab-hierarchy.txt](prefab-hierarchy.txt)：两个 Prefab 的完整节点层级、组件、显隐、尺寸/锚点和局部坐标；
  Prefab 本体在 [assets/art/maple/](../../../../assets/art/maple/)。
- [report-full-wechat.json](report-full-wechat.json)：最终 `npm run test:wechat` 报告，144 项 0 失败、0 截图缓存警告。
- [simulator-stages.json](simulator-stages.json)：每张微信截图的关卡、目标、hp/max、步数、鱼数、加成、进度与胜负状态。
- Cocos 运行时检查日志与截图来自本机验证脚本（构建产物 `build/web-mobile`，脚本保留在本地 `preview/`）；检查断言完整结果在 [cocos-web/native-check.json](cocos-web/native-check.json)。

## 最终验证结果（2026-12-16）

| 门禁 | 结果 | 日志 / 产物 |
| --- | --- | --- |
| `npm test` | 通过；37 项 Node 用例（含 `tests/maple.cjs` 6 项）+ 浏览器/归档前预览/触摸回归 | `outputs/Mimi/logs/maple-final-test.log` |
| `npm run test:levels` | 通过；46 项规则/进度/UI 模型用例 + 20 条真实触摸路线 | `outputs/Mimi/logs/maple-final-levels.log` |
| `npm run test:archive` | 29/29 命中 | `outputs/Mimi/logs/maple-final-archive.log` |
| `npm run build:wechat` | 通过；art 87 图、10.56 MiB，主包 1.94 MiB，总包 19.60 MiB | `outputs/Mimi/logs/maple-final-build.log`、`outputs/Mimi/reports/build-latest.json` |
| `npm run test:build` | 通过；23 项审计，87 张图、字体 113,148 B、无源映射/凭据 | `outputs/Mimi/logs/maple-final-build-audit.log` |
| `npm run art:verify` | status OK；27 张原图压缩对照通过（仅有 alpha 量化警告），art 分包 87 图引用完整 | `outputs/Mimi/logs/maple-final-art-verify.log` |
| `npm run test:wechat` | 通过；144 项 0 失败、0 警告；四猫 20 招、触摸、暂停/静音、字体、布局、音频、主线专项 | [report-full-wechat.json](report-full-wechat.json) |
| 原生 Cocos 运行时检查 | 通过；40 项（extra，本地脚本） | [cocos-web/native-check.json](cocos-web/native-check.json) |

模拟器最终报告对应的构建为本次最终 `build/wechatgame`：Cocos 3.8.8，主包 1.94 MiB、art 10.56 MiB、总包 19.60 MiB，
字体 `mimi.ttf` 113,148 B（409/409）。微信模拟器回归通过前后，自动测试会重置模拟器主线进度；本证据目录的
截图采集另用了上述预置进度，二者不混用。

## 未验证与风险

- **真机未验证**：性能、实际触控、音频首响、切后台、刘海/胶囊以真机为准；本证据只覆盖浏览器、Cocos web-mobile
  和微信开发者工具模拟器。
- 未上传微信体验版/开发版，未提交、推送或发布。
- 既有胜利弹窗继续接管胜负画面；直接通关的设计稿中“完成态目标区”没有单独实际截图，只由运行时换帧/节点
  断言和状态验证覆盖。
- 微信开发者工具模拟器在窗口移出前台时会暂停渲染并偶尔延迟输入；回归脚本在关键操作前把项目窗口置前，
  并使用诊断发布中的持久音效 cue 来识别瞬时猫动作。这属于本地自动化环境稳健性处理，不改变游戏逻辑。
