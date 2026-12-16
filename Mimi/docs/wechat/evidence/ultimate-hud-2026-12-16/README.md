# 10+ 全屏终极 HUD 遮挡修复 · 证据

2026-12-16 ｜ 本地修复与验证，未上传、未提审、未推送。

用户反馈：实际主线战斗播放每只猫的第五档（10+，k=4）全屏终极时，顶部栏、目标区、四道具等
原生 `BattleHUD` 仍盖在终极画面上，按钮和道具全部露出。修复计划见
[10+ 全屏终极被原生 HUD 盖住](../../../plans/active/2026-12-16-ultimate-hud-layering.md)，
结构说明见[枫林小径 UI](../../../ui/maple-ui.md)。

## 根因与修复

- 根因：浏览器 Canvas 路径把 HUD 画在终极之前，终极会盖住 HUD；微信原生路径的
  `BattleHUD.prefab` 是 Canvas 全屏 Sprite 的子节点，始终在 Canvas 之上。
  `FourPaws.syncNativeViews` 原先只在预览/暂停/胜负时隐藏它，未处理实际战斗中的 k=4。
- 修复：`Game.uiState()` 增加 `ultimate: state.attack?.k === 4`；共享判定
  `mapleBattleHudVisible` 加入 `!ultimate`；`FourPaws` 用该判定控制原生 `BattleHUD` 节点显隐；
  Canvas 路径在 k=4 时跳过 HUD 绘制，并屏蔽顶部/目标/道具命中，避免隐藏后的 HUD 区域继续响应。
  终极结束后按原规则恢复，不改动画内容、时长、伤害/节奏、关卡或音频。
- 原生诊断新增 `state.nativeHud`（开发/体验环境），供本次模拟器验证断言 HUD 实际显隐。

## 画面证据

### 用户反馈（修复前）

![修复前：星河神爪被顶部栏/目标区/道具遮挡](before-user-report.png)

### 微信开发者工具模拟器（修复后，原生 Prefab）

四只猫的 10+ 终极依次触发。期间顶部栏、目标区、四道具、提示条全部隐藏，画面只剩全屏终极与系统胶囊：

| 橘猫 · 大橘压顶 | 暹罗猫 · 星河神爪（用户反馈的同款） |
| --- | --- |
| ![橘猫终极](wechat-ultimate-cat1-ginger.jpg) | ![暹罗猫终极](wechat-ultimate-cat2-siamese.jpg) |

| 奶牛猫 · 超级世界波 | 布偶猫 · 巨熊抱抱 |
| --- | --- |
| ![奶牛猫终极](wechat-ultimate-cat3-cow.jpg) | ![布偶猫终极](wechat-ultimate-cat4-ragdoll.jpg) |

终极结束后的 HUD 恢复（第 1 关，步数/目标/道具正常）：

![终极结束 HUD 恢复](wechat-hud-restored.jpg)

### 浏览器 Canvas 兼容路径（390×844）

| 全屏终极（无 HUD） | 终极结束后 HUD 恢复 |
| --- | --- |
| ![浏览器终极](browser-ultimate-hud-hidden-390x844.png) | ![浏览器 HUD 恢复](browser-hud-restored-390x844.png) |

## 自动验证

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| 四猫实际战斗 k=4 隐藏原生 HUD，结束后恢复 | 通过：4/4 猫 `nativeHud=false`，结束后均 `true` | [wechat-ultimate-all-cats.json](wechat-ultimate-all-cats.json)、`outputs/Mimi/logs/ultimate-all-cats.log` |
| 单人流程真实触摸进战斗并验证 k=4 | 通过：启动页→首页→第 1 关→k=4，全程无报错 | [wechat-ultimate-verify.json](wechat-ultimate-verify.json)、`outputs/Mimi/logs/ultimate-fix-wechat-verify.log` |
| 模拟器主线回归 `npm run test:wechat -- --garden-only` | 通过：**51 项检查、0 失败、1 个截图缓存警告**；报告副本 [wechat-report-garden-only.json](wechat-report-garden-only.json) | 日志 `outputs/Mimi/logs/ultimate-fix-wechat-garden.log` |
| 浏览器 k=4 HUD 隐藏与命中屏蔽 | 通过：`tests/maple-ultimate.cjs`（真实 k=4，暂停/静音/道具命中均无效，结束后暂停恢复） | `tests/maple-ultimate.cjs` |
| 原生 HUD 显隐分支 | 通过：`tests/host.cjs` 新增主机用例；`tests/maple.cjs` 新增共享判定用例 | `tests/host.cjs`、`tests/maple.cjs` |
| `npm test` | 通过：46 项 Node + 全部浏览器/启动页回归 | `outputs/Mimi/logs/ultimate-fix-test.log` |
| `npm run test:levels` | 通过：49 项 + 20 条触摸路线 | `outputs/Mimi/logs/ultimate-fix-levels.log` |
| `npm run test:archive` | 通过：29/29 | `outputs/Mimi/logs/ultimate-fix-archive.log` |
| `npm run build:wechat` / `npm run test:build` | 通过：主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB；构建审计含首页清理与全量检查 | `outputs/Mimi/logs/ultimate-fix-build.log`、`ultimate-fix-build-audit.log`、`outputs/Mimi/reports/build-latest.json` |

模拟器验证使用仅开发/体验环境可用的 `holdUltimate` + 新增 `forceUltimate` 调试命令，在当前战斗棋盘上
放置 10 个相连同种猫并触发真实 k=4，使四只猫都能稳定复现；同一流程也支持真实触摸进入战斗。
`forceUltimate` 只在 `Game.debug`/诊断命令桥可用，release 不暴露。截图为 DevTools 模拟器窗口实际画面
（324×701，390×844 机型 liteMode），未改图；浏览器截图来自 `tests/maple-ultimate.cjs --shots`。

## 未验证与范围

- 真机触控/性能/观感未验证；模拟器不能替代真机。
- 本次只修 k=4 全屏终极的 HUD 层级/误触；k=0–3 普通招式、预览、暂停、胜负、启动页、首页、
  关卡数据与音频均未改动，并由上述回归覆盖。
- 模拟器测试存在 DevTools 截图桥旧帧缓存（本次 `home` 1 条 warning），未用重复帧冒充独立画面。
