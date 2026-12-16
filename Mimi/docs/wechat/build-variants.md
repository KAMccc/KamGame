# 构建变体：开发/体验构建与提审/发布构建

更新：2026-12-16。适用于 `E:\KamGame\Mimi`。

> 微信提交代码审核默认使用开发版（`envVersion=develop`）审核。因此“提审包”不能在运行时依靠 `envVersion === 'release'` 关闭诊断；必须由**构建时选择的变体**决定。本工程用两套构建命令和两个产物目录区分用途。

## 两个入口（先看这里）

| 用途 | 命令 | 变体 | 诊断 | 产物 | 后续验证 |
| --- | --- | --- | --- | --- | --- |
| 开发 / 体验版（开发、真机排查、现有自动化） | `npm run build:wechat` | `dev` | 开启 | `build/wechatgame/` | `npm run test:build`、`npm run test:wechat`、`npm run open:wechat` |
| 提审 / 发布版 | `npm run release:wechat` | `release` | 构建期关闭 | **`build/wechatgame-release/`** | 构建末尾自动跑 `npm run test:build:release`；模拟器检查 `npm run test:wechat:release` |

- **提审/上传审核只使用 `build/wechatgame-release/`**，不要上传 `build/wechatgame/`（诊断开启的开发/体验构建）。
- `upload:experience` 与 `open:wechat` 继续使用 `build/wechatgame/`，只用于开发/体验流程；它们不是提审构建。
- 两个产物目录并存，互不覆盖；各自有构建标记 `build/<outputName>.buildinfo.json`。静态审计会核对标记里的变体与产物路径。

## 原理

1. `tools/variants/dev/BuildVariant.ts` 与 `tools/variants/release/BuildVariant.ts` 是两个构建期常量源：开发变体 `DIAGNOSTICS_BUILD = true`，提审变体 `DIAGNOSTICS_BUILD = false`。
2. `tools/variants/dev/Diagnostics.ts` 是完整的微信诊断/命令桥实现；`tools/variants/release/Diagnostics.ts` 是**没有全局别名、没有存储读写、没有命令轮询、没有诊断 API**的 no-op 实现。
3. `tools/build-variant.cjs` 把选中的变体写入 `assets/scripts/BuildVariant.ts` 与 `assets/scripts/Diagnostics.ts`。`tools/build-wechat.cjs` 只在 Cocos 编译期间写入提审变体，编译结束后在 `finally` 中恢复开发源文件；仓库默认保持开发变体，便于 `npm test`、浏览器预览和 `test:wechat`。
4. `Platform.diagnosticsEnabled()` 首先检查构建期常量 `DIAGNOSTICS_BUILD`；提审构建直接返回 `false`，即使微信运行环境是 `develop` / `trial` / `release`。开发构建再按原来的 `web` / `develop` / `trial` 环境决定是否启用。
5. `FourPaws` 只调用 `DiagnosticsApi`，不再自己包含 `__MIMI__`、`mimi.diag`、`mimi.cmd`、`mimi.trace`、`mimi.errors` 等通道或存储键。提审构建里这些实现不进入包；`Platform.logError` 的诊断 sink 也只在开发 Diagnostics 中注册。
6. `createGame` 由 `opts.dev` 与构建期 `DIAGNOSTICS_BUILD` 共同门禁；提审构建直接返回核心 API，不返回 `inspect/debug/key/currentAttack`。浏览器预览仍由开发变体与 `dev:true` 保留测试接口。
7. 不使用本地存储、URL 参数、远程配置或服务端开关重新打开诊断。用户设置 `mimi.sound` 与关卡存档 `mimi.levels` 不属于诊断，保持原有行为。

维护时只改 `tools/variants/` 下的变体源，然后运行 `npm run variant:dev` 同步回 `assets/scripts/`；`npm run variant:show` 可查看当前源树变体，`tests/build-variant.cjs` 会检查两边不漂移。

## 检查与防回归

- `tests/build-variant.cjs`（随 `npm test`）：检查两个变体常量、提审 Diagnostics 无诊断通道/存储写入、开发 Diagnostics 保留全部自动化通道，以及 `FourPaws`/`Platform`/`Game` 的构建期门禁。
- `tests/host.cjs`（随 `npm test`）：分别用开发/提审变体编译 `FourPaws`。提审变体在 `develop` 环境下也不安装 `__MIMI__`、不写诊断存储、不响应 `mimi.cmd`，`createGame` 不返回调试接口，同时启动页/小院/战斗流程仍可用。
- `tests/wechat-build.cjs`：按构建标记自动识别变体。开发构建必须保留诊断通道；提审构建不得包含 `__MIMI__`、`__MIMI_DIAG__`、`__MIMI_BOOT__`、`mimi.cmd`、`mimi.cmdResult`、`mimi.diag`、`mimi.trace`、`mimi.errors`。
- `tools/wechat-release-check.cjs`（`npm run test:wechat:release`）：在微信开发者工具以 `develop` 环境打开提审产物，确认无 `__MIMI__` 全局、无诊断存储键、`mimi.cmd` 不被响应，并完成启动页→小院的真实点击。

## 2026-12-16 验证证据

- 开发构建：`npm run build:wechat` → 主包 1.97 MiB / art 11.44 MiB（94 图）/ 总包 20.54 MiB；`npm run test:build` 通过（诊断通道 3/3）；`npm run test:wechat` 开发构建全量回归 **0 失败 / 0 警告**（20 招、13 张截图）。
- 提审构建：`npm run release:wechat` → 主包 1.96 MiB / art 11.44 MiB / 总包 20.53 MiB；静态审计通过（诊断 forbidden token 0）；`npm run test:wechat:release` 在微信开发者工具 `develop` 环境下 **11/11 通过**。
- 完整证据与截图见[构建变体证据](evidence/build-variants-2026-12-16/README.md)。
- 未验证：真机；微信平台实际提审/发布（本任务未上传、未提审、未发布）。

## 常见误区

- **不要把提审环境当真 `release` 环境。** 审核默认使用开发版；`envVersion` 只在开发构建里用于附加环境判断，不是提审保护。
- **不要只改 Cocos 构建配置的 `debug:false`。** 那是引擎调试模式，不是本工程的运行时诊断开关；诊断开关由上述构建变体控制。
- **不要把 `build/wechatgame` 当成提审包上传。** 它保留诊断，供开发与自动化使用；提审请看 `build/wechatgame-release`。
- **不要手改 `assets/scripts/BuildVariant.ts` / `Diagnostics.ts`。** 它们是生成文件；改 `tools/variants/` 后运行 `npm run variant:dev`。
