# 构建期发布开关与诊断隔离证据（2026-12-16）

任务计划：[2026-12-16-build-diagnostics-isolation.md](../../../plans/active/2026-12-16-build-diagnostics-isolation.md)
说明：[build-variants.md](../../build-variants.md)

## 构建结果

| 变体 | 命令 | 报告 | 主包 | art 分包 | 总包 | 诊断审计 |
| --- | --- | --- | --- | --- | --- | --- |
| 开发/体验 | `npm run build:wechat` | [build-dev.json](build-dev.json) | 1.97 MiB | 11.44 MiB / 94 图 | 20.54 MiB | 保留诊断通道 3/3 |
| 提审/发布 | `npm run release:wechat` | [build-release.json](build-release.json) | 1.96 MiB | 11.44 MiB / 94 图 | 20.53 MiB | forbidden token 0 |

日志（本地保留，不提交）：`outputs/Mimi/logs/build-variants-dev.log`、`build-variants-dev-audit.log`、`build-variants-release-2.log`、`build-variants-npm-test.log`、`build-variants-wechat-dev.log`、`release-check-3.log`。

## 浏览器 / Node 回归

- `npm test`：通过（含 `tests/build-variant.cjs`、`tests/host.cjs` 的开发/提审双变体用例，以及全部浏览器与启动页回归）。
- `tests/host.cjs` 提审变体 + `develop` 环境：无 `inspect/debug/key/currentAttack`，无 `__MIMI__`，无 `mimi.diag`/`mimi.errors`/`mimi.trace` 写入，`mimi.cmd` 不被响应；启动页、小院、战斗流程正常。

## 微信开发者工具（develop 环境）提审构建检查

- 命令：`npm run test:wechat:release`
- 结果：**11 项检查、0 失败**；环境 `envVersion=develop`，全局别名 `globalThis/wx/GameGlobal/window` 均无 `__MIMI__`，存储无 `mimi.diag`/`mimi.errors`/`mimi.trace`，排队 `mimi.cmd` 2.5 秒后无 `mimi.cmdResult`，启动页真实点击进入小院，模拟器 console 无 error。
- 报告：[release-sim-report.json](release-sim-report.json)
- 截图：[启动页](release-sim-launch.jpg)、[点击开始后的小院](release-sim-home.jpg)。截图来自 DevTools 模拟器，**不是真机**。

## 开发/体验构建微信回归

- 命令：`npm run test:wechat`
- 结果：20 招、13 张截图、0 失败、0 警告；诊断桥 `mimi.diag`/`mimi.cmd`/`__MIMI__` 正常工作。报告：[wechat-dev-report.json](wechat-dev-report.json)。

## 未验证 / 限制

- 真机未验证；开发工具模拟器不能替代真机性能/触控/音频。
- 本任务未上传、未提审、未发布、未创建分支、未 commit/push。
- 提审构建里的诊断通道实现与关键字符串已从 `Diagnostics` 模块移除；`Game.ts` 的调试接口由 `opts.dev` 与构建期 `DIAGNOSTICS_BUILD` 门禁，提审构建不返回这些接口（浏览器测试仍需保留接口源码）。
