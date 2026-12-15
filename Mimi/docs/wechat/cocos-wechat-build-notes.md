# Cocos Creator 3.8.8 微信小游戏构建、分包与动态纹理研究笔记

- 编写：cocos-researcher（task-2），2026-12-14（Asia/Shanghai）
- 工程：`E:\KamGame\Mimi`（Cocos Creator 3.8.8 + TypeScript）
- 安装：`E:\CocosCreator\3.8.8`（官方 `CocosCreator-v3.8.8-win-121518.zip`，已解压）
- 范围：只读研究 + 对主代理已产出构建/日志的只读核验；**未修改工程源码、settings、build/**。所有写操作仅本文件与 `E:\CocosCreator\research-asar`（只读研究解包副本）。
- 证据等级标记：
  - **【实测】** 来自本机真实构建产物/日志/文件，可直接引用；
  - **【源码】** 来自安装目录 3.8.8 引擎/编辑器源码（含 app.asar 只读解包）；
  - **【文档】** 来自 Cocos/微信官方文档；
  - **【推断/待实测】** 依据源码或第三方真实项目推断，尚未在本项目实跑，落地前必须验证。

> 关键前提：主代理已在本机完成多轮真实构建：21:12 debug 全模块、21:22 release + 2D 裁剪 + 真实 AppID（均无分包）、**21:29 art 独立分包 + release（分包构建已实测成功）**。微信开发者工具模拟器已验证非分包构建下的四猫棋盘渲染/触摸/招式预览；**分包构建后的模拟器/真机运行、关闭 `fixAlphaTransparencyArtifacts` 后的体积、编辑器 GUI 预览尚未验证**。本笔记的构建命令、产物结构、体积、分包输出均为实测；仅明确标注【推断/待实测】的项需验证。（本文件在 21:29 分包构建后已更新，若与早期消息冲突以本文件为准。）

---

## 0. 结论速览（可直接执行）

1. **CLI 构建已跑通**（主代理实测，退出码 0，约 41s）：
   ```powershell
   # 先确保本进程没有 ELECTRON_RUN_AS_NODE（否则 exe 被当 Node 运行，报 bad option: --project）
   Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
   & 'E:\CocosCreator\3.8.8\CocosCreator.exe' `
     --project 'E:\KamGame\Mimi' `
     --build 'configPath=E:/KamGame/Mimi/config/wechatgame.build.json' `
     --home 'C:\Users\Administrator\.CocosCreator'
   ```
   配置文件 `E:\KamGame\Mimi\config\wechatgame.build.json` 可直接复用/改 `debug`、`appid`、`outputName`。
2. **布尔参数务必放 configPath JSON**：内联 `--build "debug=true"` 在 3.8.8 会触发 `Check build parameter debug ("true") failed, typeof debug should be boolean...` 警告；configPath 中真实布尔 `debug:false` 已验证生效（release 引擎 7.21 MiB → 1.28 MiB）。
3. **AppID 来自构建配置 `packages.wechatgame.appid`**：release 构建写入 `project.config.json.appid = wx66cd1cd31cf399f8`；不传则写默认测试号 `wx6ac3f5090a6b99c5`（debug 构建实测）。`project.config.json` 每次构建都会重写，不要手改构建产物。
4. **当前 release + art 分包（21:29 实测）**：总 41,793,822 B = 39.86 MiB；主包（除 `subpackages/`）**1,758,202 B = 1.68 MiB**（远低于 4 MiB）；`subpackages/art` 40,035,620 B = 38.18 MiB。**主包已达标；唯一硬约束是总包 30 MiB，需要把 38.18 MiB 的 art 压到约 28 MiB 以内**。`mainBundleCompressionType` 保持 `merge_dep`、`bundleConfigs:[]` 即已生效（实测无需按文档改主包压缩类型）。
5. **导入膨胀（重大发现）**：Cocos 导入时默认给 raw RGBA PNG 加 `fixAlphaTransparencyArtifacts: true` 并重写 PNG，21 张源图 27.53 MiB → 构建 native 38.18 MiB（+38.7%）。逐像素比对确认只改了 `alpha=0` 像素的隐藏 RGB，可见像素与 alpha 完全不变；RGB 的 `pic.png` 未被重写。**截至 21:29 分包构建，该字段仍为 true，分包 native 仍 40,032,345 B；建议把 21 张（实际有 alpha 的 20 张）图 meta 的该字段设为 `false` 后重建验证**，可能直接减少约 10 MiB。详见 §5。
6. **art 分包已实测落地**：`assets/resources/art` 整体移到 `assets/art`（resources 是内置 Bundle，不能嵌套），`assets/art.meta` 配 `isBundle/bundleName:"art"/priority:1/bundleConfigID:"auto_art_subpackage"`，`settings/v2/packages/builder.json` 加 `bundleConfig.custom.auto_art_subpackage`（miniGame→wechatgame→subpackage）；21:29 构建得到 `subpackages/art/{config.json,game.js,import/,native/}`、`game.json.subpackages`、`settings.assets.subpackages:["art"]`、主包 1.68 MiB。零改动备选方案 B（resources 整体分包）仍为【推断/待实测】。
7. **分包配置不要依赖 build 配置里的 `bundleConfigs`**（普通构建会抑制其他 bundle 输出；仅适用于 `stage=bundle`/只构建 Bundle）。3.8.8 的可靠路径是：**文件夹 `.meta` 的 `userData` + `settings/v2/packages/builder.json` 的 `bundleConfig.custom`**；21:29 构建实测 `bundleConfigs:[]` 时正常生成分包。
8. **动态纹理**：`wx.createCanvas()` 的 2D canvas → `Texture2D.uploadData` 在模拟器已实测可用；源码路径为 `SimpleTexture.uploadData` → WebGL1 `gl.texSubImage2D(..., canvas)`。引擎自身 Label 文本也走同一条 canvas→texture 路径，微信官方《混合渲染模式》亦明确支持 canvas 上传纹理。**不要改用 `wx.createOffscreenCanvas`（构造器不同，可能破坏 `ImageAsset` 类型判断且 gl 支持未验证）**；`ImageBitmap` 在微信小游戏不可用。
9. **`ImageAsset.data` 在 wechatgame 下是 `wx.createImage()` 对象**（包装器 `HTMLImageElement` 实例），不是 ArrayBufferView/ImageBitmap，可直接作为 Canvas 2D `drawImage` 源；`resources.load('art/x', ImageAsset)` 的 `type: raw` 与无扩展名路径保持不变，换 `.jpg` 不改源码路径。
10. **首次导入**：工程 assets 的 70 个文件与 meta 原本齐全，导入没有生成新 meta，也没有丢脚本/场景绑定；只改了 `resources.meta`（补内置 Bundle 配置）和 21 张 PNG meta（补 `fixAlphaTransparencyArtifacts`/`hasAlpha`），并生成 `library/`、`temp/`、`profiles/`、`settings/v2/packages/{builder,device,engine,information,program}.json`。`tsconfig.json` 依赖的 `temp/tsconfig.cocos.json` 由导入生成；`tsc --noEmit -p tsconfig.json` 与 `npm run typecheck` 均通过。
11. **JSON/meta 必须 UTF-8 无 BOM**：主代理 21:28/21:29 两次分包构建失败均因 `assets/art.meta` 带 UTF-8 BOM（`Warn: [Assets] Read meta in ... art.meta failed!` + `SyntaxError: Unexpected token '锘?'`）；去掉 BOM 后 21:29 构建成功。PowerShell 5.1 的 `Set-Content -Encoding UTF8`/`Out-File` 会写 BOM；请用 `[IO.File]::WriteAllText($path, $text, [Text.UTF8Encoding]::new($false))`、PowerShell 7 的 `-Encoding utf8NoBOM` 或 Node `fs.writeFileSync(..., 'utf8')`。另：`~/.CocosCreator/editor/window.json` 为 0 字节时出现 `Recovery window failed`（build 4），`layout.json` 0 字节报 SyntaxError（不致命）；删除/重建这两个用户级文件即可恢复（成功构建后已自动恢复为有效 JSON）。

---

## 1. Windows CLI 构建 wechatgame

### 1.1 实测命令与结果

**Release（当前可用，推荐模板）** — 来自 `E:\KamGame\outputs\Mimi\logs\creator-build-3.out` 的 `Arguments:`：

```powershell
& 'E:\CocosCreator\3.8.8\CocosCreator.exe' `
  --project 'E:\KamGame\Mimi' `
  --build 'configPath=E:/KamGame/Mimi/config/wechatgame.build.json' `
  --home 'C:\Users\Administrator\.CocosCreator'
```

- 构建任务 `wechatgame`，21:22:59 → 21:23:41（`builder:build-project-total (41791ms)`），退出码 0（主代理记录）。
- 输出：`E:\KamGame\Mimi\build\wechatgame\`，总 41,793,671 B = 39.86 MiB；`project.config.json.appid = wx66cd1cd31cf399f8`；`src/settings.json` 中 `engine.debug=false`、`engine.macros.CLEANUP_IMAGE_CACHE=true`。
- 日志标记：`build task(wechatgame) in 41791!`、`build Task (wechatgame) Finished in (41 s)ms`。

**Debug（首轮验证）** — 主代理命令，来自 `creator-build-2.out` 的 `Arguments:`：

```powershell
& 'E:\CocosCreator\3.8.8\CocosCreator.exe' `
  --project 'E:\KamGame\Mimi' `
  --build 'platform=wechatgame;debug=true;buildPath=project://build;outputName=wechatgame' `
  --home 'C:\Users\Administrator\.CocosCreator'
```

- 21:12:32 → 21:13:16（43.8s）；默认测试 AppID `wx6ac3f5090a6b99c5`；`project.config.json` 被后续手工/重建替换为真实 AppID。
- stderr 两个警告（不致命，见 §1.4.4）：`debug ("true")` 类型校验失败；`mainBundleCompressionType (merge_dep)` 校验告警并回退默认 `merge_dep`。

**Release + art 分包（21:29 实测成功）** — `creator-build-6.out`（同一 configPath；期间经历 4/5 两次失败，见 §1.2）：

- 21:29:46 → 21:29:58（`builder:build-project-total (11938ms)`，增量缓存构建约 12s；首次全量约 41–43s）。
- 日志 options：`debug:false`、`bundleConfigs:[]`、`mainBundleCompressionType:"merge_dep"`、`packages.wechatgame.appid:"wx66cd1cd31cf399f8"`。
- 产物：`build/wechatgame/subpackages/art/`（含 `config.json`、`game.js`、`import/`、`native/`）；`game.json.subpackages = [{name:"art",root:"subpackages/art/"}]`（**root 带尾斜杠**）；`src/settings.json.assets.subpackages = ["art"]`、`preloadBundles = [{bundle:"main"}]`、`projectBundles = ["internal","main","art"]`；`assets/` 下只剩 `internal/` 与 `main/`（resources 随 art 移动后已移除）。
- 体积：总 41,793,822 B = 39.86 MiB；主包（除 subpackages）1,758,202 B = 1.68 MiB；`subpackages/art` 40,035,620 B = 38.18 MiB。
- 构建日志无 `Invalid Bundle config ID`、无分包相关 warning；`creator-build-6.err` 仅剩 66 B 的“插件构建配置无版本号”提示。
- 该构建后模拟器/真机运行尚未见记录（需主代理补测；此前 21:22 构建已验证动态纹理与触摸）。

### 1.2 环境与调用注意事项（实测/踩坑）

| 现象 | 原因 | 处理 |
|---|---|---|
| `CocosCreator.exe: bad option: --project`（`creator-build-1.err`） | 本会话环境变量 `ELECTRON_RUN_AS_NODE=1`，Electron exe 被当成 Node 运行，拒绝 `--project` | 启动前 `Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue`；用 PowerShell `&` 直接调 exe |
| stderr：`SyntaxError: C:\Users\Administrator\.CocosCreator\editor\layout.json: Unexpected end of JSON input`（`creator-build-3/4.err`） | 该文件为 0 字节（异常退出遗留）；构建 3 仍继续并成功 | 不影响构建；成功构建后已自动重建为 488 B 有效 JSON。要消除可删除/重置该文件（`{}`）。注意在用户目录，不在工程内 |
| **`Warn: [Assets] Read meta in ...\assets\art.meta failed!` + `SyntaxError: Unexpected token '锘?'`（`creator-build-4/5.err`）** | **`assets/art.meta` 被写成 UTF-8 with BOM**（`EF BB BF` 开头）；asset-db 无法解析 JSON，构建 8.6s/7.4s 结束但未生成分包 | **用 UTF-8 无 BOM 重写**；21:29 去掉 BOM 后构建成功。Windows PowerShell 5.1 的 `Set-Content -Encoding UTF8`/`Out-File` 会带 BOM；用 `[IO.File]::WriteAllText($p,$s,[Text.UTF8Encoding]::new($false))`、`-Encoding utf8NoBOM` 或 Node `fs.writeFileSync(p,s,'utf8')` |
| `Recovery window failed` + `window.json: Unexpected end of JSON input`（`creator-build-4.err`） | `~/.CocosCreator/editor/window.json` 当时为 0 字节（异常退出遗留） | build 4 仍结束（8.6s；失败主因是 art.meta BOM）；后续 `window.json` 已恢复 2182 B（`window.json.backup` 0 B）。若 GUI/构建异常，先删除/重置 0 字节的 `window.json`/`layout.json` |
| stderr：`wechatgame 插件构建配置无版本号，将跳过数据迁移` | 手写 `config/wechatgame.build.json` 未带 `__version__` | 无害；从构建面板导出配置会带版本号。可忽略，或从导出文件补齐 |
| 首次运行后 `~/.CocosCreator/editor/layout.json` 被写 0 字节 | CLI 无窗口模式的副作用 | 同上；另有第三方案例称 0 字节 `window.json` 会让构建卡在 30%（本机 build 4 出现 `Recovery window failed` 但构建仍结束，未卡死） |
| `[information] Query information: Error: GET Timeout: https://creator-api.cocos.com/information_url`（`creator-build-6.out`） | 离线/网络访问缓慢 | 非致命；不影响构建产物 |
| 构建中读 `build/` 看到中间状态（assets 只剩 index.js、native 消失） | 构建会清空并重写 `build/<outputName>` | 不要在构建进行时读/改 `build/`；结束后再统计 |
| 两次构建不能并发 | 构建会锁 asset-db（日志 `Asset DB is paused with build!`） | 串行执行；确认无残留 `CocosCreator.exe` |
| Git Bash 调用秒退/零输出；`$out = & exe 2>&1` 触发 EPIPE 循环（第三方实践） | Cocos CLI 的 stdout 行为 | 用 PowerShell；重定向到文件（本机 3 次构建均用文件重定向成功）或轮询 `temp/builder/log` + 产物 mtime |
| 退出码 | 文档：32=参数非法、34=构建过程出错、36=成功；第三方实测常见 36，也有 0/窗口恢复噪音 | 不要只看退出码；同时校验 `build task(<taskName>) in <ms>!` 日志、产物 mtime/大小、`project.config.json` appid |

- 无 GUI 构建：`launch/source/launch.ts:68-93`（app.asar 内，解包副本 `E:\CocosCreator\research-asar\extracted\launch\launch\source\launch.ts`）——检测到 `args.build` 即走无窗口构建分支，`Editor.Startup.__protected__.manager(true, ...)` 传 `skipLogin=true`，**不需要 Cocos 登录**；`--project` 由 `@editor/setting` 解析（`--home` 指定用户配置目录，可省略，默认 `%USERPROFILE%\.CocosCreator`）。
- 启动参数官方仅文档化：`--project`（必填）、`--engine`（自定义引擎）、`--build`；3.8.8 未文档化 `--force`（构建本来就会清空重写目标发布目录，不需要）。`--dev`、`--nologin`、`--test`、`--testScene` 是内部/测试用途。
- `--build` 字符串解析：按 `;` 分段、再按 `=` 拆成 `key=value`，key 会 `trim`，value 不处理（`launch.ts:81-90`）。因此值里不要出现 `;`/`=`；布尔/数组等复杂值请用 configPath。

### 1.3 退出码、日志与成功判据

- 官方：**32** 构建参数不合法；**34** 构建过程出错；**36** 构建成功（https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-in-command-line.html）。
- 本机：主代理记录 release 退出码 **0**；`creator-build-2/3/6` 日志结束标记为 `build task(wechatgame) in <ms>!` 和 `build Task (wechatgame) Finished in (N s)ms`。失败构建（4/5）也在约 8s 后打印 `build task(wechatgame) in ...`，**所以日志标记本身不足以判定成功**，必须同时校验产物（subpackages/art、appid 等）与 err。
- 日志位置：
  - 全量/CLI：`E:\KamGame\outputs\Mimi\logs\creator-build-{1..6}.{out,err}`
  - 构建任务日志：`E:\KamGame\Mimi\temp\builder\log\wechatgame2026-12-14 21-12.log`、`... 21-22.log`、`... 21-29.log`（`logDest` 可改）
  - 工程日志：`E:\KamGame\Mimi\temp\logs\project.log`
- 建议判据（任一构建自动化）：`退出码 ∈ {0,36}` **且** 日志出现 `build task(<taskName>) in` **且** stderr 无 `Read meta ... failed`/`SyntaxError`（除已知布局文件噪音）**且** `build/<outputName>/game.json`、`project.config.json`、`src/settings.json`、`assets/main/index.js` mtime 晚于源码改动，分包时另查 `subpackages/<name>`。

### 1.4 构建配置 JSON（configPath）

#### 1.4.1 当前实测可用配置

`E:\KamGame\Mimi\config\wechatgame.build.json`（release，真实 AppID；本次构建实际使用）：

```json
{
  "platform": "wechatgame",
  "debug": false,
  "buildPath": "project://build",
  "outputName": "wechatgame",
  "name": "mimi",
  "md5Cache": false,
  "sourceMaps": false,
  "startSceneAssetBundle": false,
  "useSplashScreen": true,
  "mainBundleCompressionType": "merge_dep",
  "packages": {
    "wechatgame": {
      "orientation": "portrait",
      "appid": "wx66cd1cd31cf399f8",
      "buildOpenDataContextTemplate": "",
      "separateEngine": false,
      "highPerformanceMode": false
    }
  }
}
```

- 这是“构建发布面板 → 导出构建配置”的等价形态（官方文档：`configPath` 指向导出的 JSON；当命令行参数与 configPath 冲突时 configPath 会覆盖；实际本项目只传 `configPath`）。
- 可复制的 debug 版本：把 `debug` 改 `true`，`appid` 可保留真实值（首轮 debug 未传 AppID 才用了测试号）。
- 如需与正式包隔离（如夜间验证），改 `outputName`（例如 `wechatgame-nightly`）即可输出到 `build/wechatgame-nightly/`；这是第三方实践推荐做法，避免覆盖提审包。

#### 1.4.2 顶层字段（结合 3.8.8 类型、实测日志与 cocos-cli 源码）

`app.asar.unpacked\builtin\builder\@types\public\options.d.ts` 定义 `IBuildTaskOption`；本次 release 生效值（`creator-build-3.out` 的 `Start build task, options:`）还可看到 `taskName`、`scenes`、`startScene`、`logDest` 等自动补全字段。

| 字段 | 实测/类型 | 说明 |
|---|---|---|
| `platform` | `"wechatgame"` | 必填（CLI 参数） |
| `debug` | 布尔 | `false`=release（压缩/混淆、引擎压缩、settings.engine.debug=false）；`true`=debug。**用 JSON 布尔，不要内联字符串** |
| `buildPath` | `"project://build"` 或绝对/相对路径 | 发布根目录；默认 `project://build` |
| `outputName` | `"wechatgame"` | 发布包目录名/任务名；自动补全 `taskName` |
| `name` | `"mimi"` | 游戏名 → `project.config.json.projectname` |
| `scenes` / `startScene` | 省略时自动 | 省略时构建全部场景，`startScene` 默认第一个场景 UUID；本机自动补成 `d1794689-...`（Main.scene） |
| `packages.wechatgame.appid` | 字符串 | 写入 `project.config.json.appid`；不传则默认 `wx6ac3f5090a6b99c5`（仅测试） |
| `packages.wechatgame.orientation` | `"portrait"` / `"landscape"` | 写入 `game.json.deviceOrientation` |
| `packages.wechatgame.buildOpenDataContextTemplate` | 布尔/空串 | 开放数据域工程模板；本项目 `""`（不启用） |
| `packages.wechatgame.separateEngine` | 布尔 | 微信引擎插件（见 §1.6） |
| `packages.wechatgame.highPerformanceMode` | 布尔 | 微信高性能模式 |
| `md5Cache` | 布尔 | 资源文件名加 MD5；分包/主包 config 的版本映射会随之变化；本项目 false |
| `sourceMaps` | `false` / `"inline"` / `"true"` | 本项目 false；开启会增大包体并方便调试 |
| `skipCompressTexture` | 布尔 | 跳过纹理压缩流程；本项目未用压缩纹理 |
| `mangleProperties` / `inlineEnum` | 布尔 | 引擎属性压缩/内联枚举；本项目 `inlineEnum=true`（默认） |
| `nativeCodeBundleMode` | `"wasm"` / `"asmjs"` / `"both"` | 本次为 `wasm` |
| `polyfills` | `{asyncFunctions:false}` | 本次 false |
| `experimentalEraseModules` | 布尔 | 本次 false |
| `startSceneAssetBundle` | 布尔 | 初始场景分包（`start-scene` bundle）；本次 false |
| `useSplashScreen` | 布尔 | 本次 true（仍输出 logo.png/slogan.png） |
| `mainBundleCompressionType` | `"merge_dep"` 等 | 只影响内置 `main`（及 start-scene/internal 的默认）压缩类型；**不要为自定义 art 分包改成 `subpackage`**（见 §2.4/§2.10） |
| `mainBundleIsRemote` / `server` | 布尔/字符串 | 主包远程化/资源服务器；本次 false/空 |
| `bundleConfigs` | 数组 | 仅用于“只构建 Bundle”/显式 bundle 列表；普通构建保持 `[]` 或省略（见 §2.4） |
| `bundleCommonChunk` | 布尔 | 仅只构建 Bundle 时有效；普通构建 false |
| `packAutoAtlas` | 布尔 | 自动图集；本项目 false/未使用 |
| `engineModulesConfigKey` | `"defaultConfig"` | 引用 `engine.json` 的功能裁剪配置 |
| `overwriteProjectSettings` | 对象 | 本次生效：`macroConfig.cleanupImageCache:"on"`、`includeModules.{physics:"inherit-project-setting",physics-2d:"inherit-project-setting",gfx-webgl2:"off"}` |
| `md5CacheOptions` | 对象 | `{excludes:[],includes:[],replaceOnly:[],handleTemplateMd5Link:true}` |
| `binGroupConfig` | 对象 | `{threshold:16,enable:false}` |
| `wasmCompressionMode` | 布尔 | 本次 false |
| `logDest` | 字符串 | 自动生成 `project://temp/builder/log/...` |
| `scenes` | `[{url,uuid}]` | 自动从工程场景生成 |
| `buildMode` | `"normal"` | 普通构建；`stage=bundle` 时另说 |

> 备注：`packages.wechatgame` 的 3.8.8 类型定义（`app.asar` 内 `modules/platform-extensions/extensions/wechatgame/@types/index.d.ts`）还列了 `subpackages?: {name,root}[]`、`wasmSubpackage`，但构建面板 UI/i18n 与本次日志都没有它们；**不要用它们做 art 分包**（应使用 Asset Bundle 机制）。`@types` 的 `IOptions` 还包含 `buildOpenDataContextTemplate` 等；以实际日志 5 个字段为准。

#### 1.4.3 AppID / orientation / project.config.json / game.json

- **AppID 来源**：`packages.wechatgame.appid` → `build/wechatgame/project.config.json.appid`【实测】。
  - release 构建：`wx66cd1cd31cf399f8`；
  - debug 首轮未传：`wx6ac3f5090a6b99c5`（官方默认测试号）。
- **`projectname`**：来自 `name`（`mimi`）；`project.config.json.description` release 构建为模板默认 `项目配置文件。`；debug 构建中曾手工改成“喵了个咪 · 四猫出击 微信小游戏项目配置”，但**构建会重新生成**。
- **`game.json`**：`deviceOrientation` 来自 `orientation`；`networkTimeout` 来自模板 `engine\templates\wechatgame\game.json`；`openDataContext` 因未启用开放数据域被省略。当前：
  ```json
  {
    "deviceOrientation": "portrait",
    "networkTimeout": { "request": 5000, "connectSocket": 5000, "uploadFile": 5000, "downloadFile": 500000 }
  }
  ```
- **持久化自定义 project.config.json**（如 description、setting.urlCheck、cloudfunctionRoot）：每次构建都会重写；可用：
  1. 官方构建模板 `build-templates/wechatgame/project.config.json`（JSON 融合，文档见 §6；**未实测**哪些字段谁覆盖谁）；
  2. 构建后补丁脚本（把自定义字段写回）；或
  3. 能通过构建配置表达的（appid/name/orientation）直接写 configPath。
- 不要按某些第三方 MCP 的做法把 `wechatgame.appid` 写进 `settings/v2/packages/builder.json` 顶层——**本项目未验证且无证据**；已验证的 AppID 通道只有构建任务配置 `packages.wechatgame.appid`。
- 微信开发者工具导入 `build/wechatgame` 后，`project.config.json` 的 `appid` 决定“游客号/真实号”；真机预览必须真实 AppID（否则 `invalid appid` 类错误）。

#### 1.4.4 内联 `--build` 的布尔坑（实测）

首轮 debug 构建（`--build "platform=wechatgame;debug=true;..."`）stderr：

```
Check build parameter mainBundleCompressionType (merge_dep) failed,  compression type(undefined) is invalid for this platform!, and the default value "merge_dep" will be used instead.
Check build parameter debug ("true") failed, typeof debug should be boolean but get true, and the default value true will be used instead.
```

- 结论：3.8.8 的参数校验对布尔是严格类型；内联字符串 `'true'/'false'` 会被判失败并回退默认值（本次恰好默认 `debug=true`）。**不要用内联 `debug=false` 期待 release**——可能静默回退成交付 debug 包。
- **用 configPath JSON 的真实布尔**：release 构建 `debug:false` 生效（engine.debug=false、cocos-js 1.28 MiB），且无上述警告。
- 内联只推荐用于简单字符串（`platform`、`buildPath`、`outputName`、`configPath`）；即便官方文档示例写了 `debug=true`，在本机 3.8.8 实测出现上述告警。

### 1.5 配置存放位置（分清 4 处）

| 位置 | 作用 | 本项目现状 |
|---|---|---|
| `config/wechatgame.build.json`（构建面板 Export/Import 的 JSON） | **CLI 构建配置**（`configPath`）；也是构建任务选项的导出形态。可写 platform/debug/buildPath/outputName/packages/… | 主代理新建，release 实测可用；建议纳入版本管理（`.gitignore` 未忽略 `config/`） |
| `settings/v2/packages/builder.json` | **项目级**构建配置：`bundleConfig.custom`（Bundle 配置预设）、`textureCompressConfig`、`splash-setting` 等；提交 VCS（`settings/` 需提交） | 当前仅 `{"__version__":"1.3.9"}`；分包需在此加 `bundleConfig.custom` |
| `profiles/v2/packages/builder.json` | **本机/用户级**构建任务记录；文档称 GUI 构建后选项保存在此；`profiles/` 在 `.gitignore` | CLI 构建后仍只有 `log.level:4`（CLI 未写构建任务）；不用于自动化 |
| `settings/v2/packages/{project,engine,information,...}.json` | 项目设置：设计分辨率、引擎模块裁剪、插屏等 | `project.json` 只有设计分辨率；`engine.json` 已被主代理裁剪；`information.json` 自动生成 |
| `build-templates/wechatgame/` | 可选自定义构建模板（`game.json`、`project.config.json` 做 JSON 融合；`game.ejs`） | 不存在；需要时再建 |

- 官方文档：构建面板 Export/Import 与 `configPath`；构建后选项保存在 `profiles/v2/packages/builder.json`；项目设置保存在 `settings`；扩展项目配置路径见《配置系统》。
- 3.8.8 构建面板导出的配置带版本号（`__version__`），官方提醒不要删；手写配置缺失只产生“跳过数据迁移”警告（本次实测），不影响构建。若想消除，可加 `"__version__": "1.3.9"`（builder 包版本；来自 oops-framework 3.8 项目与安装包版本）；**未实测该字段对 3.8.8 的影响**，非必需。

### 1.6 引擎模块裁剪与体积（已实测对比）

- 首次 debug 构建时 `settings/v2/packages/engine.json` 只有 `{"__version__":"1.0.12"}` → 构建启用几乎全量引擎模块（日志 features 含 `2d,3d,animation,audio,physics-ammo,physics-2d-box2d,spine-3.8,dragon-bones,terrain,tiled-map,video,webview,websocket,...`），`cocos-js` 7,561,962 B = 7.21 MiB。
- 主代理随后写入 2D 裁剪配置（21:22:52），构建日志 features 为：
  `["2d","affine-transform","base","custom-pipeline","gfx-webgl","ui","ui-skew","custom-pipeline-builtin-scripts"]`
  `cocos-js` = **1,346,280 B = 1.28 MiB**（仅 `cc.js`，无 wasm/物理/Spine）。
- 当前 `settings/v2/packages/engine.json` 的 `includeModules`：
  `["2d","affine-transform","base","custom-pipeline","gfx-webgl","ui","ui-skew"]`；`gfx-webgl2:false`、`audio:false`、`tween:false`、`animation:false`、`mask/graphics/rich-text:false`、`physics*:false`、`spine:false`、`profiler:false`。
  - 说明：本项目 `Sound.ts` 直接用 `wx.createWebAudioContext`（未用 cc 音频模块）；动画/缓动为自研；因此 `audio/tween/animation` 关闭后构建与模拟器运行正常（主代理实测）。
  - **后续若新增** `cc.AudioSource/AudioClip`、`tween`、`Animation`、`Mask`、`Graphics`、`RichText`、Spine 等，必须把对应模块加回 `includeModules` 并重建。
- 项目初始缺模块配置是首次构建引擎偏大的原因；`resources/templates/empty-2d/settings/v2/packages/engine.json` 可作为标准 2D 模板参考。
- `gfx-webgl2:false`（且 `overwriteProjectSettings.includeModules.gfx-webgl2:"off"`）→ 本次动态纹理走 WebGL1 路径（见 §3）。若启用 WebGL2 需重新验证 canvas 上传与引擎体积。
- `CLEANUP_IMAGE_CACHE=true`（`settings.json.engine.macros.CLEANUP_IMAGE_CACHE`）：只影响 `ImageAsset → Texture2D` 上传后的图片缓存清理；本项目的 raw 图片用于 Canvas 2D，动态纹理是 canvas 直接上传，**不经过 `_assignImage`**，不受影响（源码 `simple-texture.ts:187-203`）。`FourPaws` 自己持有 `ImageAsset` 引用并 `decRef`，可保留。

### 1.7 构建产物结构与实测体积

21:22 release 产物（`E:\KamGame\Mimi\build\wechatgame`，无分包；21:29 分包后结构见 §2.5）：

```
wechatgame/
├─ application.js            3,302 B
├─ engine-adapter.js        20,342 B
├─ first-screen.js          18,877 B
├─ game.js                   2,608 B
├─ game.json                   186 B
├─ logo.png                 14,496 B   (构建模板自带，useSplashScreen 相关)
├─ slogan.png               11,482 B
├─ project.config.json         451 B
├─ web-adapter.js           90,055 B
├─ cocos-js/cc.js        1,346,280 B   (release + 2D 裁剪；debug 全模块为 7,561,962 B)
├─ src/
│  ├─ effect.bin             5,755 B
│  ├─ import-map.js            210 B
│  ├─ polyfills.bundle.js    8,394 B
│  ├─ settings.json          1,954 B
│  ├─ system.bundle.js       8,319 B
│  └─ chunks/bundle.js       3,164 B
└─ assets/
   ├─ internal/index.js    158,636 B   (debug 为 751,209 B)
   ├─ main/{config.json, import/, index.js}   63,432 B (debug 136,766 B)
   └─ resources/{config.json,index.js,import/,native/}  40,035,728 B
```

- `assets/main/index.js`（release 60,849 B）包含全部项目脚本与 FourPaws 注册；`src/chunks/bundle.js` 3,164 B 为公共脚本辅助。
- `assets/resources/native/<uuid[0:2]>/<uuid>.<ext>` 是 21 张图的实际构建文件（见 §5 膨胀）。
- 资源索引：`assets/resources/config.json` 的 `paths` 记录 `["art/wash","cc.ImageAsset",1]` 等（url 无扩展名）；`import/<uuid[0:2]>/<uuid>.json` 为 72 B 左右占位；`native` 镜像 `library` 里导入后的图片。

**实测体积表（bytes；MiB=1024²）**

| 项 | debug 全模块（21:12） | release + 2D 裁剪（21:22，无分包） | release + art 分包（21:29） |
|---|---:|---:|---:|
| 总计 | 48,835,903 B / 46.57 MiB | 41,793,671 B / 39.86 MiB | 41,793,822 B / 39.86 MiB |
| `cocos-js/` | 7,561,962 B / 7.21 MiB | 1,346,280 B / 1.28 MiB | 1,346,280 B / 1.28 MiB |
| `assets/internal/` | 751,209 B / 0.72 MiB | 158,636 B / 0.15 MiB | 158,636 B / 0.15 MiB |
| `assets/main/` | 136,766 B / 0.13 MiB | 63,432 B / 0.06 MiB | 63,601 B / 0.06 MiB |
| `assets/resources/` | 40,038,559 B / 38.18 MiB | 40,035,728 B / 38.18 MiB | —（已移除） |
| `subpackages/art/` | — | — | 40,035,620 B / 38.18 MiB |
| `src/` | 51,085 B | 27,796 B | 27,796 B（估算，增量构建） |
| 根文件（含 project.config/game.json/模板图） | 296,322 B | 161,799 B | 162,209 B（game.json 增至 300 B） |
| **主包（total − subpackages − remote）** | **8,797,344 B / 8.39 MiB** | **1,757,943 B / 1.68 MiB** | **1,758,202 B / 1.68 MiB** |

- release 的 `assets/resources` 中 native 图片合计 **40,032,345 B**（源图 28,866,639 B）；`pic.png` 因无 alpha 未重写。
- 结论：**engine 裁剪 + release + art 分包后主包仅 1.68 MiB**，4 MiB 限制有巨大余量；总包 30 MiB 是唯一硬约束。`separateEngine` 对本项目无必要（且见 §1.6 说明：引擎仅 1.28 MiB，且微信文档仍计入首包）。
- 21:29 分包构建还验证了：`bundleConfigs:[]` + `mainBundleCompressionType:"merge_dep"` 已足以生成 art 分包；**不需要**把 `mainBundleCompressionType` 改成 `subpackage`。资源仍 38.18 MiB（`fixAlpha` 未关）。

### 1.8 体积核算脚本（分包后直接跑）

```powershell
$b = 'E:\KamGame\Mimi\build\wechatgame'
function Get-Size($p) {
  if (Test-Path $p) { (Get-ChildItem -Recurse -File -Force $p | Measure-Object Length -Sum).Sum } else { 0 }
}
$total  = Get-Size $b
$subs   = Get-Size (Join-Path $b 'subpackages')
$remote = Get-Size (Join-Path $b 'remote')
$main   = $total - $subs - $remote
"total      = {0:N0} B = {1:N2} MiB" -f $total, ($total/1MB)
"main       = {0:N0} B = {1:N2} MiB  (total - subpackages - remote)" -f $main, ($main/1MB)
"subpackages= {0:N0} B = {1:N2} MiB" -f $subs, ($subs/1MB)
"remote     = {0:N0} B = {1:N2} MiB  (不计入上传包体)" -f $remote, ($remote/1MB)
Get-ChildItem (Join-Path $b 'subpackages') -Directory -ErrorAction SilentlyContinue | ForEach-Object {
  $s = Get-Size $_.FullName
  "  subpackage {0,-12} {1,12:N0} B = {2,7:N2} MiB" -f $_.Name, $s, ($s/1MB)
}
```

- 核算口径：主包 = 构建目录内除 `subpackages/`、`remote/` 外全部文件（含 `project.config.json`、`game.json`、模板图、`cocos-js`、`src`、`assets/`）；总包 = 主包 + 所有分包；`remote/` 上传到服务器、不计入包体（但需要域名与网络）。
- 微信官方限额（2026-04-09）：主包 ≤ **4M**；主包+所有分包 ≤ **30M**；单个普通分包不限大小；单个独立分包 ≤ **4M**（https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html）。
- 按 30 MiB 计算，若主包 1.68 MiB，则 resources 需 ≤ 约 **28.3 MiB**（若微信按 30,000,000 B 计则更紧，约 26.9 MiB）；建议目标总包 **≤28 MiB** 留余量。当前 39.86 MiB → 需减少约 12 MiB。若关闭 `fixAlphaTransparencyArtifacts` 能保留源 PNG 字节，resources 约 27.5 MiB、总包约 29.2 MiB，可勉强达标；再叠加 task-3 的压缩可留出更多余量。

---

## 2. Asset Bundle 与微信小游戏分包

### 2.1 规则与限制（文档 + 实测）

- 从 v2.4 起用 Asset Bundle 做模块化；v3.8 起 Bundle 配置移到 **项目设置 → Bundle 配置**（`settings/v2/packages/builder.json` 的 `bundleConfig`）。
- 以**文件夹**为单位配置；勾选“配置为 Bundle”后得到 `Bundle 名称`、`优先级`、`目标平台`（选择 Bundle 配置预设）、`压缩类型`（合并依赖/无压缩/合并所有 JSON/小游戏分包/Zip）、`远程包`、`资源过滤`。
- **压缩类型“小游戏分包”** → 构建输出到 `build/<outputName>/subpackages/<bundleName>/`；运行时由引擎 `wx.loadSubpackage` 加载。
- 内置 Bundle：`main`(priority 7)、`resources`(8)、`start-scene`(20)、`internal`(21)；自定义 Bundle 优先级建议不高于内置。
- **不支持嵌套**：`assets/resources` 已是 Bundle，因此 `assets/resources/art` 不能再设 Bundle（文档 FAQ + 编辑器报错“已经存在一个 Asset Bundle…”）。
- 远程包不能是“小游戏分包”（`subpackage` 强制 `isRemote=false`）；Zip 必须远程。
- 官方文档称“小游戏分包只能放本地”。独立分包（`independent:true`）是微信平台另一机制（≤4M、可脱离主包启动），Cocos 3.8 的 Bundle 压缩类型只生成普通分包；本项目入口场景即需要全部 art，**不适合独立分包**。
- 未实测项：Cocos 3.8.8 实际生成的 `game.json.subpackages` 字段拼写/root 是否带尾斜杠；按微信规范与引擎代码推断见 §2.5。

### 2.2 文件夹 `.meta` 的准确结构

3.8.8 导入自动生成的 `assets/resources.meta`（实测）：

```json
{
  "ver": "1.2.0",
  "importer": "directory",
  "imported": true,
  "uuid": "1960ed2d-6430-4214-a8b3-503b37acec63",
  "files": [],
  "subMetas": {},
  "userData": {
    "isBundle": true,
    "bundleConfigID": "default",
    "bundleName": "resources",
    "priority": 8
  }
}
```

参考：公开 3.8 项目 `dgflash/oops-framework` 的 `resources.meta` 还带 `"bundleConfigID":"auto_f0AlDAnxZIYrfsGv4UgfFf"`、`"isRemoteBundle":{}`（3.8.0 时期字段）；3.8.8 实测已无 `isRemoteBundle`。

- **准确字段**（针对 3.8.8 自定义分包）：
  - `isBundle`: `true`
  - `bundleName`: Bundle 名称（运行时 `loadBundle` 的名字；`art`）
  - `priority`: 数字（1–20；art 无共享依赖，**1 即可**；`resources` 保持 8）
  - `bundleConfigID`: 指向 `settings/v2/packages/builder.json` 的 `bundleConfig.custom` 键；`"default"` 为内置默认（merge_dep）
  - 可选 `bundleFilterConfig`: 资源过滤；art 不需要
  - **没有 `targets` 字段**；目标平台/压缩类型/是否远程都在 bundleConfig 预设里。
  - `isRemoteBundle` 在 3.8.8 可省略（由配置决定 `isRemote`）；保留也不会被当作分包依据。
- 不要手改 `uuid`；移动文件夹时连同 `.meta` 一起移动以保留资源 uuid。
- 源图 `.meta` 保持 `importer:"image"`、`userData.type:"raw"`（当前已如此）；`fixAlphaTransparencyArtifacts` 见 §5。

### 2.3 项目级 Bundle 配置：`settings/v2/packages/builder.json`

**不是** `bundle.json`；Cocos 3.8.8 没有 `settings/v2/packages/bundle.json` 这个文件。Bundle 配置在 **`settings/v2/packages/builder.json` 的 `bundleConfig.custom`**（与压缩纹理、插屏设置同文件）。真实 3.8.x 项目 `oops-framework`（`__version__: 1.3.9`，与 3.8.8 相同）的格式如下（节选）：

```json
{
  "__version__": "1.3.9",
  "bundleConfig": {
    "custom": {
      "auto_f0AlDAnxZIYrfsGv4UgfFf": {
        "displayName": "resources",
        "configs": {
          "native": { "preferredOptions": { "compressionType": "merge_dep", "isRemote": false } },
          "miniGame": {
            "configMode": "overwrite",
            "overwriteSettings": {
              "wechatgame": { "compressionType": "merge_dep", "isRemote": false }
            }
          },
          "web": { "preferredOptions": { "compressionType": "merge_dep", "isRemote": false } }
        }
      }
    }
  }
}
```

源码侧证据（公开仓库 `cocos/cocos-cli`，新 CLI 保留同源 Bundle 实现；仅作行为解释，3.8.8 以实测为准）：

- `src/core/builder/worker/builder/asset-handler/bundle/index.ts:153-173`：`initStaticBundleConfig()` 从项目配置 `bundleConfig.custom` 读取，按 `native/web/miniGame` 平台组转换；`getUserConfig(ID)` 返回 `BundleConfigs[ID][platform]`。
- 同文件 `296-310`：默认配置 `compressionType: merge_dep`、`isRemote:false`、`priority: 内置默认或1`。
- 同文件 `446-460`：读取文件夹 meta 的 `{bundleFilterConfig, priority, bundleConfigID, bundleName}`；`name = customConfig.name || bundleName || 默认名`；`compressionType/isRemote` 来自 `getUserConfig(bundleConfigID)`；找不到 ID 时警告 `Invalid Bundle config ID ...` 并回退默认 merge_dep。
- 同文件 `469-475`：`compressionType === 'subpackage'` 时 `dest = <buildDir>/subpackages/<name>`（`destDir` 是 `build/<outputName>/assets`，`dirname` 即 `build/<outputName>`，故最终是 `build/<outputName>/subpackages/<name>`）。
- `src/core/builder/share/bundle-utils.ts:47-63`：`DefaultBundleConfig`（miniGame 默认 `fallbackOptions {isRemote:false, compressionType:'merge_dep'}, configMode:'fallback'`）。
- `src/core/builder/share/bundle-utils.ts:73-127`：`transformPlatformSettings()` / `getValidOption()`：
  - `configMode:"fallback"` + `fallbackOptions` → 对所有小游戏平台用 fallback；
  - `configMode:"overwrite"` + `overwriteSettings[platform]` → 该平台用单独配置；未列出的 miniGame 平台回退 `merge_dep`；
  - `isRemote` 在 `subpackage` 时强制 `false`。
- `bundle.ts:41-43`：`isSubpackage = compressionType === 'subpackage'`。
- `src/core/builder/worker/builder/tasks/setting-task/asset.ts:25-40`：遍历输出 bundle → `settings.assets.preloadBundles` 加 `resources`/`start-scene`/`main`；`isSubpackage` 的 bundle 名加入 `settings.assets.subpackages`。

**给 art 用的推荐配置（只对微信分包；可直接粘贴，追加到当前 `settings/v2/packages/builder.json`）**：

```json
{
  "__version__": "1.3.9",
  "bundleConfig": {
    "custom": {
      "auto_art_subpackage": {
        "displayName": "art-subpackage",
        "configs": {
          "native": {
            "preferredOptions": { "compressionType": "merge_dep", "isRemote": false }
          },
          "web": {
            "preferredOptions": { "compressionType": "merge_dep", "isRemote": false }
          },
          "miniGame": {
            "configMode": "overwrite",
            "overwriteSettings": {
              "wechatgame": { "compressionType": "subpackage", "isRemote": false }
            }
          }
        }
      }
    }
  }
}
```

- 只给微信分包：用上面的 `overwrite` 写法（其他小游戏平台按 `merge_dep`）。
- 等价统一写法（所有小游戏平台都分包）：
  ```json
  "miniGame": {
    "configMode": "fallback",
    "fallbackOptions": { "compressionType": "subpackage", "isRemote": false }
  }
  ```
- `auto_art_subpackage` 是自定义配置 ID，只要与文件夹 `.meta` 的 `bundleConfigID` 一致即可；建议沿用 `auto_` 前缀风格（UI 生成的是 `auto_<随机>`），避免与 UI 生成 ID 冲突。
- 如果改完后构建日志出现 `Invalid Bundle config ID`（或 bundle 仍输出到 `assets/art`），优先检查：JSON 层级/拼写、ID 是否一致、是否重启/reload 了编辑器（缓存）。
- 注意：当前 `settings/v2/packages/builder.json` 只有 `__version__`；如果以后用编辑器的压缩纹理/插屏设置，该文件还会有 `textureCompressConfig`、`splash-setting` 等键，合并时不要覆盖掉。

### 2.4 为什么不要用构建配置里的 `bundleConfigs`

主代理问到的写法：

```json
"bundleConfigs": [{ "root": "db://assets/art", "name": "art", "priority": 1, "compressionType": "subpackage", "isRemote": false, "output": true }]
```

- 文档中 `bundleConfigs` 的定义是“构建 Bundle 的指定包含传参，未传递时按照项目内所有 Bundle 的原始配置打包”；主要用于 **`stage=bundle` / 只构建 Bundle**（3.8.2+ 导出配置格式也是 `{buildTaskIds, dest, id:"buildBundle", bundleConfigs:[...]}`）。
- 同源实现 `bundle/index.ts:322-352`：普通构建若 `options.bundleConfigs` 非空：
  - 只把列出的 bundle 加进去；
  - `otherBundleOutput = false`，随后遍历项目所有 `isBundle` 资源时 `config.output=false` → **可能把 `resources` 等未列出的 bundle 输出关掉**；
  - 列出的自定义配置虽可覆盖 meta 的优先级/压缩类型（`patchProjectBundleConfig` 的 `defaultsDeep` 顺序），但这是非文档化路径，社区也有“传 bundleConfigs 不生效/必须过面板”的反馈（Gitee 项目说明，仅搜索摘要，未打开原页）。
- 官方《小游戏分包》与《Asset Bundle》文档的配置方法都是“属性检查器/项目设置里的 Bundle 配置”，没有说普通构建通过 `bundleConfigs` 配分包。
- 结论：**普通构建保持 `bundleConfigs: []`（当前配置即如此），用 meta + `bundleConfig.custom`**。只有在 `--build "stage=bundle;configPath=..."` 单独构建 Bundle 时，才按文档导出的 `bundleConfigs` 格式使用。

### 2.5 构建产物与运行时加载链（分包产物已实测，21:29 构建）

**实测产物**（方案 A，art 分包；`build/wechatgame/`）：

```
build/wechatgame/
├─ game.json                    # "subpackages":[{"name":"art","root":"subpackages/art/"}]  ← root 带尾斜杠
├─ project.config.json          # appid 仍为真实号；451 B
├─ assets/
│  ├─ internal/index.js         158,636 B
│  └─ main/{config.json, import/, index.js}   63,601 B
├─ subpackages/
│  └─ art/
│     ├─ game.js                587 B   # 分包入口脚本（WeChat 要求 root 目录有 game.js；即使纯资源 bundle 也会生成）
│     ├─ config.json          1,176 B   # name:"art"; release 模式压缩 UUID + 数字索引 paths; types:["cc.ImageAsset"]
│     ├─ import/<uuid[0:2]>/<uuid>.json   # 21 × 72 B 左右
│     └─ native/<uuid[0:2]>/<uuid>.png    # 21 个文件，合计 40,032,345 B
└─ src/settings.json            # assets.subpackages:["art"]; preloadBundles:[{bundle:"main"}]; projectBundles:["internal","main","art"]
```

- `game.json` 实测（`subpackages` 在 `networkTimeout` 之后）：
  ```json
  "subpackages": [
      { "name": "art", "root": "subpackages/art/" }
  ]
  ```
  `root` 带尾斜杠；`name` 必须等于 Bundle 名称（引擎 `wx.loadSubpackage({name})` 使用它）。
- `subpackages/art/game.js` 实测内容：`System.register("chunks:///_virtual/art", [], ...)` 的入口壳 + `virtual:///prerequisite-imports/art` 注册；这是 Cocos 为每个 Bundle 生成的入口脚本（`config.json.hasPreloadScript:true`）。art 只有图片，无业务脚本。
- `subpackages/art/config.json`（release，实测节选）：
  ```json
  {"importBase":"import","nativeBase":"native","name":"art","deps":[],
   "uuids":["06g+ECshpH7qtCuxJV9gXJ", "10b978RSNCC4oy7kgZoZ5E", ...],
   "paths":{"0":["run",0,1],"1":["wash",0,1],"2":["atlas",0,1], ... ,"15":["parade",0,1], ...},
   "scenes":{},"packs":{},"versions":{"import":[],"native":[]},"redirect":[],
   "debug":false,"extensionMap":{},"hasPreloadScript":true,"dependencyRelationships":{},
   "types":["cc.ImageAsset"]}
  ```
  - **release 下 `uuids` 是压缩 UUID、`paths` 的键是数字索引、值为 `[相对路径, 类型索引, 1]`**（`types:["cc.ImageAsset"]`）；不是 debug 时 `resources/config.json` 那种 `["art/wash","cc.ImageAsset",1]` 形态。运行时 `bundle.load('parade', ImageAsset)` 由引擎按 `paths` 映射，业务代码只用无扩展名路径。
  - `paths` 是**相对 bundle 根**的：`assets/art/parade.png` → `"parade"`；不是 `"art/parade"`（resources 的 `art/wash` 是因为 bundle 根是 `assets/resources`）。若 art 内有子目录，路径才带子目录。
- `src/settings.json` 实测：`assets.subpackages:["art"]`、`assets.preloadBundles:[{"bundle":"main"}]`（resources 已移除，故不在 preload）、`assets.projectBundles:["internal","main","art"]`、`assets.remoteBundles:[]`。
- 构建日志 options：`bundleConfigs:[]`、`mainBundleCompressionType:"merge_dep"` → **分包生效**；`mainBundleCompressionType` 无需改为 `subpackage`。日志无 `Invalid Bundle config ID`。
- 21:29 构建时 `assets/art/*.png.meta` 仍 `fixAlphaTransparencyArtifacts:true`，所以 `native` 仍 40,032,345 B（源 28,866,639 B）。

**运行时加载链（3.8.8 引擎源码；构建产物已实测，分包运行时待模拟器/真机复验）**：

1. `assetManager.loadBundle('art', options, cb)` → 小游戏适配层 `platforms/minigame/common/engine/AssetManager.js:165-200`：
   - 构造 `subpackages/art/config.<version>.json` 路径；`appendBaseToJsonData` 把 `data.base` 设为 `subpackages/art/`；
   - 若 `subpackages['art']` 为真（来自 `settings.assets.subpackages`，见 `:462-464` 的 `cc.settings.querySettings('assets','subpackages')`），先 `loadSubpackage('art', options.onFileProgress, cb)` → wrapper `fs-utils.js:249-260` 调 `wx.loadSubpackage({name:'art', success, fail})`；`onProgress` 通过 `task.onProgressUpdate` 回传；
   - 成功后下载 config JSON、设置 `base`，再交给 bundle 加载资源。
2. `bundle.load(key, ImageAsset, cb)` → `downloader/parser` 读取 `subpackages/art/native/...`（`base + nativeBase`），走 `downloadDomImage`（`wx.createImage()`）→ `createImageAsset`（`factory.ts:42-53`），`asset.data` 为微信图片对象。
3. `settings.assets.subpackages` 由构建写入（`setting-task/asset.ts:37`）；`preloadBundles` 只包含 `resources`/`start-scene`/`main`，**art 不会自动预加载**，必须手动 `loadBundle`（实测 `preloadBundles` 只有 `main`，art 不在其中）。
4. 若运行时 `settings.assets.subpackages` 没有 `art`（例如构建未识别分包或手动放 game.json），`loadBundle('art')` 会去 `assets/art/config.json`，404；所以必须用构建生成的 `settings.json` + `game.json` 配套。
5. 分包脚本：若 bundle 内有业务脚本，微信不能远程加载脚本，构建会把脚本放到 `src/bundle-scripts`（文档）；art 只有图片，实测 `subpackages/art/game.js` 是 Bundle 入口壳。
6. 主代理 21:29 后的 `FourPaws.ts` 已改为 `assetManager.loadBundle('art', cb)`（`bundle: any`）+ `bundle.load(key, ImageAsset, cb)`；`npm run typecheck` 通过、分包构建成功。**该分包构建后的模拟器/真机运行尚未记录，需复验**（加载进度/失败提示、`drawImage` 与触摸）。

### 2.6 方案 A：把 21 张图放到独立 art 分包（推荐）

#### 步骤（21:29 已由主代理执行并构建成功）

1. **移动目录**（已执行）：`assets/resources/art/`（21 图 + 21 `.meta`）→ `assets/art/`；随后 `assets/resources/` 与 `assets/resources.meta` 已移除（`assets/` 现为 `art/`、`scenes/`、`scripts/`）；`preloadBundles` 因此只剩 `main`，构建/启动正常。也可保留空 resources（会多一个极小 bundle，`preloadBundles` 含 resources）；两种都可，当前是“已移除”。
   - 如果使用 task-3 的优化素材（`assets-wechat/art`），把生成的 `*.png`/`*.jpg` 及对应 `.meta` 放进 `assets/art/`；注意不要放工具脚本/说明文件进 `assets/`。`pic.jpg` 对应 `pic.jpg.meta`（importer image，type raw）；`Art.ts` 的 key 仍是 `pic`。
2. **`assets/art.meta`**（已执行；当前实际文件，注意 **UTF-8 无 BOM**）：
   ```json
   {
     "ver": "1.2.0",
     "importer": "directory",
     "imported": true,
     "uuid": "4ff0f3bb-67b7-419f-be6e-9db41ac2dff0",
     "files": [],
     "subMetas": {},
     "userData": {
       "isBundle": true,
       "bundleConfigID": "auto_art_subpackage",
       "bundleName": "art",
       "priority": 1
     }
   }
   ```
   当前 uuid 是重建目录时新生成的 `4ff0f3bb-...`（不是旧 art.meta 的 `6c4ea4d4-...`；art 图片自身的 uuid 未变）。保留原 meta 或新建均可，只需唯一。若用编辑器操作，等价于选中 `assets/art` → 配置为 Bundle → 名称 `art` → 优先级 1 → 目标平台选 `art-subpackage` → 压缩类型 `小游戏分包`。
3. **`settings/v2/packages/builder.json`**（已执行；当前实际文件与 §2.3 的 `auto_art_subpackage` 配置一致）。**写文件务必 UTF-8 无 BOM**，否则 asset-db 读取失败（见 §1.2）。
4. **构建配置**（已执行）：保持 `bundleConfigs` 省略/`[]`、`mainBundleCompressionType:"merge_dep"`；实测已生成 art 分包，无需改主包压缩类型。
5. **代码**（`assets/scripts/FourPaws.ts`，已由主代理修改并构建/typecheck 通过）：
   - 实际实现：`import { assetManager, ... } from 'cc'`（移除 `resources`）；新增 `loadArtBundle(): Promise<any>` 调 `assetManager.loadBundle('art', (error, bundle) => ...)`；`loadImage(bundle: any, key)` 调 `bundle.load(key, ImageAsset, cb)`；`start()` 中 `const bundle = await this.loadArtBundle();` 后再 `Promise.all(artNames.map(... this.loadImage(bundle, key)))`；其余 `asset.data` 非 ArrayBufferView 检查、`addRef/decRef` 保留。
   - 当前实现未接下载进度（`onFileProgress`）。若要显示分包进度：`assetManager.loadBundle('art', { onFileProgress: (info: any) => {...} }, cb)`；`loadBundle` 的 options 类型是 `{ [k: string]: any; version?: string }`（`node_modules/@cocos/creator-types/engine/cc.d.ts:30267-30271`），`onFileProgress` 会被 `AssetManager.js:189` 透传给 `wx.loadSubpackage`，参数来自 `LoadSubpackageTask.onProgressUpdate`（`progress`、`totalBytesWritten`、`totalBytesExpectedToWrite`）；可在 `Loading` Label 上显示。
   - 用 `any` 代替 `AssetManager.Bundle` 是为了避免类型导入摩擦；若想严格类型可 `import { AssetManager } from 'cc'` 并标 `Promise<AssetManager.Bundle>`、`bundle: AssetManager.Bundle`（注意 `tsconfig.check` 的 `noUnusedLocals`）。
   - 若希望保留 `resources.load` API：只能走方案 B（把 resources 整体设分包）。
   - `Art.ts` 的 `artNames` 与文件一致，无需改 `Art.ts`；`Art` 类型仍为 `Record<ArtKey, HTMLImageElement>`（运行时是包装器 `HTMLImageElement`，即 `wx.createImage()` 对象）。
6. **构建**（已执行）：
   ```powershell
   Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
   & 'E:\CocosCreator\3.8.8\CocosCreator.exe' --project 'E:\KamGame\Mimi' `
     --build 'configPath=E:/KamGame/Mimi/config/wechatgame.build.json' `
     --home 'C:\Users\Administrator\.CocosCreator'
   ```
   - 21:28:29（build 4，8.6s）与 21:29:07（build 5，7.4s）失败：`assets/art.meta` 带 BOM（`Read meta ... failed!` + `Unexpected token '锘?'`），且 build 4 还遇 `window.json` 0 字节 `Recovery window failed`；修复 meta 为无 BOM 后 21:29:46 → 21:29:58 **build 6 成功**（11.9s，`creator-build-6.err` 仅 66B 版本提示）。
   - 通过 configPath 构建时，`settings/v2/packages/builder.json` 是项目设置，会自动读取；无需把 bundleConfig 写进 `wechatgame.build.json`。
7. **验收（实测结果 + 待办）**：
   - [x] `build/wechatgame/subpackages/art/` 存在：`game.js` 587 B、`config.json` 1,176 B、`import/`（21 个 72B json）、`native/`（21 个 PNG，40,032,345 B）；
   - [x] `game.json`：`"subpackages":[{"name":"art","root":"subpackages/art/"}]`；`src/settings.json`：`subpackages:["art"]`、`projectBundles:["internal","main","art"]`、`preloadBundles:[{"bundle":"main"}]`；
   - [x] 构建日志无 `Invalid Bundle config ID`；options 为 `bundleConfigs:[]`、`mainBundleCompressionType:"merge_dep"`；
   - [x] 体积：主包 1,758,202 B = 1.68 MiB；total 41,793,822 B = 39.86 MiB；`subpackages/art` 40,035,620 B = 38.18 MiB；
   - [x] `npm run typecheck` 通过；场景/脚本注册未受影响；
   - [ ] **该分包构建后的模拟器运行**：Console/Network 触发 `wx.loadSubpackage`、`bundle.load('parade', ImageAsset)` 成功、21 张图显示、触摸/招式预览正常（需补测；此前 21:22 无分包构建已通过）；
   - [ ] **真机**：分包下载/弱网/失败提示、`drawImage`、上传、触摸、音频；
   - [ ] 总包 ≤30 MiB：当前 39.86 MiB → 需关 `fixAlpha`/压缩素材（§5 + task-3）。

#### 为什么 art 方案优于保留 resources/art

- 可以在场景先启动后再下载子包，loading 文案可显示“猫咪准备中 + 分包下载进度 + x/21”（当前实现尚未接 `onFileProgress`，可补）；
- 以后 resources 里的其它资源不会被一起拖进子包；
- 代码改动小（`FourPaws.ts` 实际约 20 行，已实测可行），路径语义清晰（art bundle 根）。

### 2.7 方案 B：把内置 `resources` 整体配置为小游戏分包（零代码改动，需实测）

若想完全不改 `FourPaws.ts`（继续 `resources.load('art/'+key, ImageAsset)`）：

1. 不移动 `assets/resources/art`。
2. 在 `settings/v2/packages/builder.json` 添加与 §2.3 相同的自定义配置（ID 例如 `auto_resources_subpackage`，wechatgame `compressionType:"subpackage"`）。
3. 修改 `assets/resources.meta` 的 `userData.bundleConfigID` 为 `auto_resources_subpackage`，保留 `isBundle:true, bundleName:"resources", priority:8`。
4. 构建后预期：
   - `build/wechatgame/subpackages/resources/{config.json,index.js?,import/,native/}`；
   - `assets/resources` 不再在主包；
   - `settings.assets.subpackages = ["resources"]`，`game.json.subpackages` 有 resources；
   - 由于 `preloadBundles` 仍含 `resources`（`setting-task/asset.ts:28-35` 无条件为 resources 加入），`game.ts:1010-1018` 在游戏初始化阶段会自动 `loadBundle('resources')` → 触发 `wx.loadSubpackage('resources')`；所以 `FourPaws.start()` 时 `resources` 已加载，`resources.load` 正常。
5. 风险/代价：
   - **启动阻塞**：要等整个分包（当前 38 MiB）下载完才进入场景；loading 区的“猫咪准备中”在下载结束后才显示，期间只有 Cocos 启动屏；无进度 UI（除非改 first-screen 或加载流程）。
   - 内置 `resources` 作为分包在 3.8.8 未有实跑案例（代码推导成立；oops-framework 的 resources 配置是 merge_dep，不是 subpackage）；若不生效/构建告警，回退方案 A。
   - 以后 resources 中任何资源都会进同一个分包。
   - `settings.assets.subpackages`/`game.json` 生成与方案 A 相同。
6. 验收同 §2.6 第 7 步，额外确认启动阶段出现 `wx.loadSubpackage` 且进入场景后图片可用。

> 如果后续要保留 resources 的 `resources.load` 语义又要有下载进度：可在场景启动后手动 `assetManager.loadBundle('resources', {onFileProgress})`（但 `preloadBundles` 会在启动时先自动加载；需改 `src/settings.json` 的 `preloadBundles` 或 first-screen 流程，复杂度更高，不如方案 A）。

### 2.8 构建验证清单（分包实跑后逐项打勾）

- [ ] 构建日志 options 中 `bundleConfigs: []`，`mainBundleCompressionType: "merge_dep"`（默认）。
- [ ] 构建日志无 `Invalid Bundle config ID`；无 bundle 相关 warning。
- [ ] `build/wechatgame/subpackages/<name>/config.json` 存在，`name` 正确，`paths` 为相对 bundle 根的 key（如 `parade`）。
- [ ] `build/wechatgame/subpackages/<name>/native/` 包含 21 张图（或优化后的 png/jpg）；`.jpg` 保留 `.jpg` 扩展名。
- [ ] `build/wechatgame/game.json` 含 `subpackages` 且 `{name,root}` 对应；`src/settings.json.assets.subpackages` 含同名；`projectBundles` 含同名。
- [ ] 主包 `assets/art`（或 `assets/resources`）不存在；体积脚本主包 ≤4 MiB。
- [ ] 模拟器：Console 可见 `wx.loadSubpackage` 发起（或 Network 出现 `subpackages/...` 请求）；`assetManager.getBundle('art')` 非空；21 张图正常加载、棋盘渲染与触摸正常。
- [ ] 真机（至少 iOS/Android 各一台）：分包下载/弱网/失败重试提示；loading 进度合理；无 `wx.loadSubpackage` 失败。
- [ ] 若 `md5Cache=true`：`subpackages/<name>/config.<hash>.json` 与 `bundleVers` 对应；`loadBundle` 不需手动传 version；本项目默认 false，先不启用。
- [ ] `game.json` 的 `subpackages` 与 `wx.loadSubpackage` 的 `name` 一致；`root` 与实际目录一致。

### 2.9 分包/主包体积口径与限额（复核）

- 主包（主包代码+资源）：构建目录内除 `subpackages/`、`remote/` 外全部；上限 4M。
- 总包：主包 + 所有分包；上限 30M。普通单个分包不限制；独立分包 ≤4M。
- `remote/`：上传到资源服务器，不计入包体；但本项目分包已足够（主包 1.68 MiB），不建议引入远程服务器（需要域名白名单、HTTPS、下载失败处理）。
- 微信开发者工具“详情 → 基本信息/代码依赖分析”会显示主包/分包体积；上传时也会校验 4M/30M。
- 当前 release + art 分包（21:29）：总 39.86 MiB；主包 1.68 MiB；`subpackages/art` 38.18 MiB。**必须进一步减约 10–12 MiB**。优先级：
  1. §5 关闭 `fixAlphaTransparencyArtifacts`（潜在 −10 MiB 级，待实测）；
  2. task-3 的 PNG/JPG 优化（详见 `docs/wechat/asset-pipeline.md`，由 asset-optimizer 产出）；
  3. 必要时把部分大图拆到远程 bundle（非分包；需服务器）；
  4. 不建议依赖 `separateEngine` 缩减包体（微信文档明确“目前仍然会计算在内”，且需正式版+真实 AppID+插件授权）。

### 2.10 待实测与风险（分包）

- **分包构建已实测**（21:29）：`bundleConfigs:[]` + `mainBundleCompressionType:"merge_dep"` + `art.meta`/`builder.json` 配置 → `subpackages/art`、`game.json.subpackages`（root 带尾斜杠）、`settings.assets.subpackages` 均正确生成。**当前最大待验证项变为“分包构建后的微信运行时加载/渲染/触摸”**（需模拟器+真机复验）。
- **文档“主包压缩类型设为小游戏分包”**：`subpackage.html` 要求构建时把“主包压缩类型”设为“小游戏分包”；但本机 21:29 实测 `mainBundleCompressionType:"merge_dep"` 已成功生成自定义 art 分包，**无需按文档改主包压缩类型**。同源实现中 `mainBundleCompressionType` 只作用于内置 `main`（及 start-scene/internal 默认），设为 `subpackage` 会把 main 自身输出到 `subpackages/main`（`bundle/index.ts:398,408-410`）；**不要**为自定义分包去改它。
- 微信 `game.json`：实测生成 `"root":"subpackages/art/"`（带尾斜杠），字段名 `subpackages`；开发者工具可正常识别（待主代理确认模拟器加载）。
- `settings/v2/packages/builder.json` 手改后：需重启/重新打开工程让编辑器加载；`bundleConfigID` 不匹配会静默回退 merge_dep（有 warning）。
- **UTF-8 BOM**：手写/脚本改 `*.meta`、`builder.json`、`wechatgame.build.json` 时若带 BOM，asset-db 会读取失败（build 4/5 实测）；改完用 `Format-Hex`/前 3 字节或 Node 校验 `EF BB BF`；PowerShell 写入用无 BOM 方法（§1.2）。
- 优先级/共享依赖：art 图片不被其它 bundle 引用、也不引用其它资源，priority 1 即可；若以后脚本/资源跨 bundle 共享，再按文档调优先级（高优先级拥有共享资源）。
- `Auto Atlas`/动态合图：`SpriteFrame.packable=false`，art 是 raw ImageAsset，不参与图集；`packAutoAtlas` 对它们无影响。
- 若后续启用 `md5Cache`，分包 `config.<hash>.json` 与 `bundleVers` 的加载路径会变化，需重新验证；当前关闭。
- `fixAlphaTransparencyArtifacts` 与 art 分包独立；但直接把 38.18 MiB 分包会让总包超 30M，必须先处理（§5 + task-3）。
- 移动 art 后，当前主代理已删除 `assets/resources` 与 `assets/resources.meta`、`FourPaws` 改用 `bundle.load`，构建成功且 `preloadBundles` 只剩 main；若保留空 resources 也可（会多一个极小 bundle）。两种都可，当前实现为“已删除”。
- 若使用 `.jpg`：需同时在 `assets/art` 放 `pic.jpg.meta`（importer image、type raw）；`pic.png.meta` 删除；`config.json.paths` 仍是 `pic`；`bundle.load('pic', ImageAsset)` 不变；`bundle.load` 内部按 native 扩展名（`.jpg`）走 `createImageAsset`。微信 `wx.createImage` 支持 jpg（包内白名单也是 png/jpg）。
- 回退方案：若分包构建异常，先回到无分包构建（恢复 `resources.meta`/art.meta/代码），确保可发布；再逐步定位（检查 builder.json 与 meta）。

### 2.11 编辑器预览与项目设置依赖

- Creator 3.8.8 的**构建**与**编辑器预览**都读取同一套项目级 Bundle 配置：`settings/v2/packages/builder.json` 的 `bundleConfig.custom` + 文件夹 `.meta` 的 `bundleConfigID`/`bundleName`/`priority`。**没有**单独的 `preview` Bundle 配置键，也没有 `settings/v2/packages/bundle.json`。预览并不是只看 `resources.load` 或硬编码；它同样走 Bundle 初始化逻辑（同源实现 `bundle/index.ts:153-173, 446-475`）。
- 手改 `builder.json`/meta 后，让编辑器“打开工程即可预览”的做法：
  1. 关闭并重新打开 Creator 工程（或至少让编辑器重新加载项目设置/资源数据库；避免旧缓存里还是 `default` 配置）；
  2. 打开后看 `项目 → 项目设置 → Bundle 配置` 里是否出现 `art-subpackage` 预设，以及选中 `assets/art` 时属性检查器是否显示“配置为 Bundle / Bundle 名称 art / 目标平台 art-subpackage / 压缩类型 小游戏分包”；
  3. 若看不到，检查 JSON 是否被编辑器重写/覆盖（编辑器和构建都可能写回 `settings/v2/packages/builder.json`；手改前备份）。
- **预览下 subpackage 的具体行为未验证**：预览时 `compressionType: "subpackage"` 可能仍被输出到 `subpackages/art` 并由预览服务器提供，也可能在预览构建里被特殊处理；`bundle.load`/`wx.loadSubpackage` 在浏览器预览中不会真的走 `wx.loadSubpackage`（浏览器没有该 API）。因此：
  - 日常快速自测用项目自带 `npm run preview`（不依赖 Cocos Bundle 配置）；
  - 分包行为的权威验证用 **CLI 构建 + 微信开发者工具模拟器/真机**；
  - 若编辑器预览因 art 分包而报找不到资源，最稳的是预览时把 `bundleConfigID` 临时改回 `default`（或保留 resources 方案），发布构建再用分包配置；**不要**为预览放弃构建验证。
- 预览/构建是否要求 `bundleConfigID` 必须存在于 `bundleConfig.custom`：是。缺失时同源代码会 `console.warn("Invalid Bundle config ID ...")` 并回退 `merge_dep`；3.8.8 的预览/构建日志位置见 §1.3。

---

## 3. 动态纹理与 Canvas 2D（`Texture2D.uploadData(wx canvas)`）

### 3.1 当前实现（21:22 无分包构建模拟器已实证；21:29 分包后待复验）

`assets/scripts/FourPaws.ts`：

- `surface()`：`typeof wx !== 'undefined' ? wx.createCanvas() : document.createElement('canvas')`，设置 `520*scale x 1024*scale`；微信 `scale=1`（520×1024），浏览器 `scale=2`（1040×2048）。
- `new Texture2D(); texture.reset({width: cv.width, height: cv.height}); texture.uploadData(cv);`
- `new SpriteFrame(); frame.texture = texture; frame.packable = false;`
- `new Sprite()`，`sizeMode=CUSTOM`，`board.setContentSize(520,1024)`；节点挂 `UITransform` + `Sprite`。
- `update()`：`game.tick(); game.render(); texture.uploadData(this.screen);` 每帧上传。
- 触摸：`layer.on(Node.EventType.TOUCH_START, ...)`；`getUILocation()` → `board.convertToNodeSpaceAR` → `x+260, 512-y` → `game.clickAt`。
- 加载图片：21:22 版本为 `resources.load('art/'+key, ImageAsset)`；**21:29 起已改为 art 分包**：`assetManager.loadBundle('art', cb)` → `bundle.load(key, ImageAsset, cb)`（路径相对 bundle 根，`key` 如 `parade`/`wash`）；`asset.data` 断言非 ArrayBufferView，作为 `HTMLImageElement` 放入 `Art`，在 `Game.ts` 中 `c.drawImage(...)`。加载逻辑详见 §2.6。
- 主代理已在 21:22 无分包构建的微信开发者工具模拟器验证：四猫棋盘渲染、触摸、招式预览正常；**21:29 分包构建后的模拟器/真机需重新验证**（分包下载、`bundle.load`、`drawImage`、上传）。

### 3.2 引擎源码：`uploadData` 一路到 `gl.texSubImage2D`

相对 `E:\CocosCreator\3.8.8\resources\resources\3d\engine\`：

1. **`Texture2D.reset`** — `cocos/asset/assets/texture-2d.ts:192-202`
   - `_width/_height`、格式（默认 RGBA8888）、`mipLevels = info.mipmapLevel ?? 1`、`_setMipmapLevel(1)`、`_tryReset()`。
   - `_tryReset` → `_createTexture`（`simple-texture.ts:294-344`）：默认 `_mipFilter = TextureFilter.NONE`（`texture-base.ts:116`），所以不会自动开 mipmap；`canGenerateMipmap` 只在 `_mipFilter !== NONE` 时检查 POT（`simple-texture.ts:46-52`）。因此 `reset({width,height})` 创建 **levelCount=1** 的 RGBA8888 纹理，`uploadData` 条件 `_mipmapLevel <= level` 不触发早退。
2. **`SimpleTexture.uploadData`** — `cocos/asset/assets/simple-texture.ts:151-181`
   ```ts
   uploadData(source, level = 0, arrayIndex = 0) {
     if (!this._gfxTexture || this._mipmapLevel <= level) return;
     ...
     region.texExtent.width = this._textureWidth >> level;
     region.texExtent.height = this._textureHeight >> level;
     ...
     if (ArrayBuffer.isView(source)) gfxDevice.copyBuffersToTexture([source], this._gfxTexture, _regions);
     else gfxDevice.copyTexImagesToTexture([source], this._gfxTexture, _regions);
   }
   ```
   - **`wx.createCanvas()` 对象不是 ArrayBufferView** → 走 `copyTexImagesToTexture`。
   - DEV 断言 `source instanceof HTMLElement`：微信 canvas 是 wrapper `wx.createCanvas()` 对象，不是 wrapper `HTMLElement` 实例，该分支不触发（release 中 DEV=false）。
3. **WebGL1 设备**（本项目 `gfx-webgl2:off`）— `cocos/gfx/webgl/webgl-device.ts:603-609` → `webgl-commands.ts:2559-2622`
   - `gl.bindTexture` 后，逐 region 调：
     ```ts
     gl.texSubImage2D(
       WebGLConstants.TEXTURE_2D,
       region.texSubres.mipLevel,
       region.texOffset.x,
       region.texOffset.y,
       gpuTexture.glFormat,   // RGBA
       gpuTexture.glType,     // UNSIGNED_BYTE
       texImages[n++],        // ← 原样传入 canvas 对象
     );
     ```
   - 行号：2580-2588；随后若 `GEN_MIPMAP` 才 `generateMipmap`（本路径不设）。
4. **WebGL2 设备**（若以后开启）— `cocos/gfx/webgl2/webgl2-commands.ts:2656-2731`
   - 满足 `MUTABLE_STORAGE` 或 `toUseTexImage2D(...)` 时用 `gl.texImage2D(..., texImages[0])`（2676-2686），否则 `gl.texSubImage2D(..., texImages[n++])`（2690-2698）；同样把 canvas 原样交给 gl。
5. **结论**：Cocos 不做 canvas→像素的软件拷贝/类型转换；成功与否取决于 **微信 WebGL 实现是否接受该 canvas 作为 `texSubImage2D/texImage2D` 源**。本项目模拟器实测可用（主代理）。

### 3.3 微信侧证据：canvas→texture 是引擎/微信官方都在用的路径

- **引擎 Label**：`cocos/2d/assembler/label/text-processing.ts:555-575`
  - `_uploadTexture()` 里 `tex.reset({width:canvas.width,height:canvas.height,mipmapLevel:1}); tex.uploadData(canvas); tex.setWrapMode(CLAMP_TO_EDGE,...)`；`canvas` 来自 `font-utils.ts:58` 的 `ccwindow.document.createElement('canvas')`。
  - 微信 wrapper：`document.createElement('canvas')` → `builtin/document.js` 的 `createElement('canvas')` → `new Canvas()` → `builtin/Canvas.js:9` 的 **`wx.createCanvas()`**；`HTMLCanvasElement` 就是首次 `wx.createCanvas()` 的构造器（`builtin/HTMLCanvasElement.js:13-16`、`window.js:23-24`）。
  - 即：**每个 Label 的文本贴图在微信上都是 `wx.createCanvas()` → `tex.uploadData(canvas)`**，与 FourPaws 完全同路径（差异仅 Label 显式 `mipmapLevel:1` 与 wrap mode）。
- **开放数据域**：`cocos/ui/sub-context-view.ts:236-249` 将 `this._openDataContext.canvas`（sharedCanvas）`img.reset(sharedCanvas)` 后 `this._texture.uploadData(sharedCanvas)`；同样 canvas 源上传。
- **微信官方《混合渲染模式》**（2026-04-09）：WebGL 场景 + Canvas 2D GUI 时，建议 `gl.texImage2D(target, level, internalformat, format, type, canvas)`，每次更新 canvas 后重新调用；另提供 `gl.wxBindCanvasTexture(texture, canvas)` 把 Canvas 对应纹理绑定到 gl（基础库 3.13.0 起不再维护）。
  - https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-render-bind.html
  - https://developers.weixin.qq.com/minigame/dev/api/render/canvas/WebGLRenderingContext.wxBindCanvasTexture.html
- 微信 canvas 约定：**首次 `wx.createCanvas()` 是上屏 canvas，之后都是离屏 canvas**（https://developers.weixin.qq.com/minigame/dev/api/render/canvas/wx.createCanvas.html ；引擎启动时 wrapper 已创建 `GameGlobal.screencanvas`，故 FourPaws 的 `surface()` 拿到的是离屏 2D canvas，属常规用法）。

### 3.4 微信 canvas/image 对象类型与 `ImageAsset.data`

关键包装器源码（`platforms/minigame/platforms/wechat/wrapper/builtin/`）：

- `Canvas.js:9-12`：`const canvas = wx.createCanvas(); canvas.type='canvas'; ...`（再加 getBoundingClientRect/style/addEventListener/clientWidth 等）
- `HTMLCanvasElement.js:13-16`：`GameGlobal.screencanvas = GameGlobal.screencanvas || new Canvas(); const canvas = GameGlobal.screencanvas; export default canvas.constructor;`
- `HTMLImageElement.js:12`：`const imageConstructor = wx.createImage().constructor; export default imageConstructor;`
- `Image.js:4-10`：`const image = wx.createImage(); image.premultiplyAlpha = false; return image;`（`new Image()` → 该对象）
- `window.js:23-24`：确保 screencanvas 存在；`document.js` `createElement('img')` → `new Image()`、`'canvas'` → `new Canvas()`。

`ImageAsset`（`cocos/asset/assets/image-asset.ts`）：

- `ImageSource = HTMLCanvasElement | HTMLImageElement | IMemoryImageSource | ImageBitmap`（`:154`）。
- `isNativeImage`（`:164-175`）：
  ```ts
  if (ALIPAY || TAOBAO || TAOBAO_MINIGAME || XIAOMI || WECHAT_MINI_PROGRAM || BYTEDANCE) return !('_data' in imageSource);
  ...
  return imageSource instanceof HTMLImageElement || imageSource instanceof HTMLCanvasElement || isImageBitmap(imageSource);
  ```
  - **微信小游戏（WECHAT，不是 WECHAT_MINI_PROGRAM）不走第一分支**，而是 `instanceof HTMLImageElement / HTMLCanvasElement`。
  - `wx.createImage()` 对象的构造器就是全局 `HTMLImageElement`（wrapper 捕获的构造器）；`wx.createCanvas()` 对象构造器就是 `HTMLCanvasElement`（wrapper 捕获 screencanvas 的构造器）→ 判定为 true。
  - `wx.createOffscreenCanvas()` 返回的是否同一构造器**未知/大概率不是**；若不同，`isNativeImage` 为 false → `data` getter 返回 `this._nativeData._data`（undefined）→ 现有 `FourPaws.loadImage` 会抛 `Expected uncompressed ImageAsset`。
- `data` getter（`:572-578`）：`isNativeImage(_nativeData) ? _nativeData : _nativeData?._data` → 微信下返回 **原生 wx image 对象**（`wx.createImage()`），既不是 ArrayBufferView，也不是 ImageBitmap。
- `_nativeAsset` setter（`:561-566`）会给非 HTMLElement 的源补 `format` 字段；wx image 不是 wrapper HTMLElement，所以会补上 RGBA8888；`reset`（`:670-680`）设置 `_nativeData`。这些不影响 `drawImage`。
- `ImageBitmap`：minigame `pal/system-info/minigame/system-info.ts:243-250` 初始化 `Feature.IMAGE_BITMAP: false`，且 wrapper 的 `ImageBitmap` 只是空类（`builtin/ImageBitmap.js`）；不要依赖 `createImageBitmap`/ImageBitmap 上传。

### 3.5 raw 图片加载路径（`resources.load` 与 `bundle.load` 通用）

1. 构建产物索引：
   - 旧 `resources` 方案（21:22）：`assets/resources/config.json` 的 `paths` 为 `"<uuid>": ["art/wash", "cc.ImageAsset", 1]`（`type: raw` 时直接映射到 ImageAsset；路径无扩展名）；
   - 当前 art 分包（21:29，release）：`subpackages/art/config.json` 为压缩 UUID + 数字索引 `paths`，如 `"1":["wash",0,1]`、`"15":["parade",0,1]`，`types:["cc.ImageAsset"]`；业务仍用无扩展名 key（`bundle.load('wash', ImageAsset)`）。
2. 运行时 `bundle.load('wash', ImageAsset, cb)`（或旧 `resources.load('art/wash', ImageAsset, cb)`）→ `cocos/asset/asset-manager/downloader.ts:50-53` `downloadImage`：
   - `sys.hasFeature(IMAGE_BITMAP) && allowImageBitmap` 在微信为 false → `downloadDomImage`；
   - `download-dom-image.ts:32-53`：`const img = new ccwindow.Image(); ... img.src = url;` → wrapper `Image()` → `wx.createImage()`；
   - 图片从包内 `native/xx/<uuid>.png` 载入（base 由 bundle 设置；分包时 base=`subpackages/art/`）。
3. `factory.ts:42-53` `createImageAsset`：`out = new ImageAsset(); out._nativeUrl = id; out._nativeAsset = img;`。
4. `ImageAsset.data` → wx image 对象（因 `isNativeImage` 为真）。
5. `Game.ts` 的 `c.drawImage(pic, ...)`：WeChat Canvas 2D 接受 `wx.createImage()` 对象（主代理模拟器已实证）。
6. `.jpg` 替换：art 分包 `config.json.paths` 的 key 仍是 `pic`（无扩展名）；native 文件名按源扩展名生成 `<uuid>.jpg`；`factory` 的 `.jpg` 也映射 `createImageAsset`；`wx.createImage()` 支持 jpg；源码 `bundle.load('pic', ImageAsset)`（或旧 `resources.load('art/pic', ImageAsset)`）不变。
7. 若改用 B 方案（resources 整体分包）：该链路不变，只是 `base` 变成 `subpackages/resources/`，`resource.load` 触发加载；前提 resources bundle 已加载（preloadBundles 自动加载）。

### 3.6 备选源类型与限制

| 方案 | 可行性 | 说明 |
|---|---|---|
| `wx.createCanvas()` 2D canvas（当前） | **可行（模拟器已实证；引擎 Label 同路径）** | adapter 启动已占用第一次上屏 canvas，之后 `wx.createCanvas()` 返回离屏 2D；与 wrapper `HTMLCanvasElement` 同构造器 |
| `document.createElement('canvas')` | 可行 | 微信 wrapper 会转成 `new Canvas()` → `wx.createCanvas()`；浏览器正常；跨平台写法 |
| `wx.createOffscreenCanvas({type:'2d',...})` | **不建议（未验证）** | 构造器可能不同于 `HTMLCanvasElement` → `ImageAsset` 类型判断失败；`Texture2D.uploadData` 虽不检查类型，但微信 gl 是否接受 OffscreenCanvas 源未验证；小程序/小游戏 API 语义也需区分 |
| `ImageBitmap` | **不可用** | `Feature.IMAGE_BITMAP=false`；无 `createImageBitmap`；不要走 `allowImageBitmap` |
| `Uint8Array`/`Uint8ClampedArray`（RGBA） | 可行（备选） | `uploadData` 检测 `ArrayBuffer.isView` → `copyBuffersToTexture` → `gl.texSubImage2D` 像素数组；需 `ctx.getImageData(0,0,w,h)`，读回+分配开销大；仅在 canvas 源不可用/需局部更新时考虑 |
| `gl.wxBindCanvasTexture` | 微信专用优化，**实验性** | 需要直接操作 gl 与纹理对象，Cocos 3.8.8 未封装；官方称基础库 3.13.0 起不再维护；不建议当前引入 |
| `html canvas` vs `wx.createCanvas` 在浏览器/微信分支 | 当前代码正确 | `surface()` 按 `typeof wx` 分支；浏览器 `document.createElement('canvas')`；微信 `wx.createCanvas()` |

### 3.7 风险、性能与验证建议

- **1x vs 2x**：当前微信 `scale=1`（520×1024 纹理）在 DPR 2–3 手机上会被放大显示，文字/线条可能偏糊；2x（1040×2048）更清晰但：
  - 每帧上传量：1x = 520×1024×4 = 2,129,920 B ≈ 2.03 MiB；2x = 1040×2048×4 = 8,519,680 B ≈ 8.13 MiB；60fps 分别约 122 MiB/s、488 MiB/s 的纹理上传；
  - 内存：canvas + 纹理 + 图片；低端机可能吃紧。
  - 建议先按当前 1x 上线验证，再在目标机型上对比 2x 的 FPS/发热/清晰度（task-4 性能报告会给出分层测试方案）。若走 2x，`texture.reset` 尺寸与 `board` 逻辑尺寸不变（`Game.ts` 用 `cv.width/520` 自适应 scale），当前代码已按 `scale` 处理。
- **每帧 `texSubImage2D` 成本**：模拟器可行不代表真机帧率；建议真机采集帧耗时、upload 耗时、内存、长帧；必要时降频上传（如 30fps）或改脏区/局部上传（`uploadData` 目前总是整张 level 0；`BufferTextureCopy` 支持 region，但 `SimpleTexture.uploadData` 只暴露 level/arrayIndex，不暴露 region；局部更新需自写或走 `getImageData`+`copyBuffersToTexture`）。
- **朝向**：`uploadData(canvas)` 与 Label 同路径，SpriteFrame UV 按纹理约定处理；预期正向显示；模拟器已正常；真机再确认（若上下翻转，不应改 `gl` 全局 `UNPACK_FLIP_Y_WEBGL` 影响其它纹理，可在 canvas 绘制时翻转或检查 SpriteFrame UV/flip）。
- **`CLEANUP_IMAGE_CACHE=true`**：只影响 Texture2D `_assignImage` 后清理 ImageAsset 缓存；当前 raw art 图片用于 Canvas 2D，不经过该逻辑；保留 `this.art` 引用即可。
- **`texture.reset()` 只调用一次**：正确；不要每帧 reset（会重建 GPU 纹理）；`uploadData` 每帧即可。
- **`SpriteFrame.packable=false`**：正确，避免动态合图；`CLEANUP_IMAGE_CACHE` 开启时动态合图本就不可用。
- **WebGL2**：若以后打开 `gfx-webgl2`，`webgl2-commands.ts` 可能在 canvas 与纹理尺寸相同时走 `texImage2D`（重分配）；需重新验证微信 gl 对 canvas 源与 `toUseTexImage2D` 的兼容；当前关闭更稳。
- **`wx.createCanvas` 调用时机**：必须在 adapter 初始化之后（`FourPaws.start` 已满足）；不要在模块顶层创建，避免抢占上屏 canvas。
- **模拟器 vs 真机差异**：微信开发者工具（尤其 Windows）的 canvas/gl 实现与真机不同；`devtools` 下 wrapper 通过 `Object.defineProperty(window, key, ...)` 注入构造器，真机走 `global[key]`；21:22 无分包构建在模拟器可用，**21:29 分包构建与真机必须实测**（分包、上传、加载、触摸、音频）。

### 3.8 动态纹理待实测清单

- [x] 模拟器（21:22 无分包构建）：四猫棋盘渲染、触摸、招式预览正常（主代理已做）。
- [ ] **模拟器（21:29 分包构建）**：art 分包加载后动态纹理/`drawImage`/触摸/招式预览正常（需重跑）。
- [ ] 真机（iOS/Android 至少各一台）：首帧/持续渲染、`uploadData` 耗时、FPS、内存、发热。
- [ ] 长时间运行（3–5 分钟）及切后台恢复后的 canvas/texture 状态。
- [ ] 真机确认 `asset.data` 类型与 `drawImage` 正常（尤其分包加载后）。
- [ ] 若改 2x 画布：清晰度 vs 性能对比。
- [ ] WebGL2 开启（若考虑）：canvas 源上传验证。
- [ ] `wx.createOffscreenCanvas` 仅作为对照实验（不建议上生产）。

---

## 4. 工程导入与场景

### 4.1 导入前后 diff（基于主代理备份）

备份：`E:\KamGame\outputs\Mimi\backup\pre-cocos-import`（20:51 前后） vs 当前（21:12 首次导入后）。assets 文件数均为 **70**（21 图 + 21 meta、9 脚本 + 9 meta、Main.scene + meta、目录 meta 若干）。

**同路径内容发生变化的文件（仅 22 个）**：

| 文件 | 变化 | 说明 |
|---|---|---|
| `assets/resources.meta` | `userData` 从 `{}` → `{"isBundle":true,"bundleConfigID":"default","bundleName":"resources","priority":8}` | 导入时自动识别内置 `resources` 目录 |
| `assets/resources/art/*.png.meta`（21 个） | `userData` 增加 `"fixAlphaTransparencyArtifacts": true`；`pic.png` 的 `hasAlpha` 由 `true` 修正为 `false` | 导入器默认行为；导致 §5 膨胀 |

**未变化**：`assets/scenes/Main.scene`、`Main.scene.meta`、`assets/scripts/*.ts` 及 `.meta`、`assets/scripts.meta`、`assets/scenes.meta`、`assets/resources/art.meta`、`package.json`、`tsconfig.json`、`settings/v2/packages/project.json`、`README.md`、`tools/`、`tests/`、`.gitignore` 等。
**新增**（工程根，导入/构建产物）：
- `library/`（72.55 MiB，资源库）
- `temp/`（约 4.14 MiB；含 `tsconfig.cocos.json`、`declarations/{cc.d.ts,cc.env.d.ts,cc.custom-macro.d.ts,jsb.d.ts}`、`asset-db/`、`builder/`、`programming/`、`logs/`）
- `profiles/`（`v2/packages/{builder,device,engine,program,project,server}.json`、`v2/editor/packages.json`）
- `settings/v2/packages/{builder,device,engine,information,program}.json`
- `build/`（主代理构建后）
- `config/`（主代理新增 CLI 构建配置，非导入生成）
- 之后主代理还修改了 `settings/v2/packages/engine.json`（加入 2D 裁剪模块配置）。

**未新增任何 `.meta`**：脚本、场景、图片、目录的 meta 原本齐全，因此 UUID/场景脚本引用未被改写。

> **21:27–21:29 的后续变更（主代理为 art 分包所做，不是导入器行为）**：`assets/resources/art` → `assets/art`；`assets/resources/` 与 `assets/resources.meta` 移除；新建 `assets/art.meta`（uuid `4ff0f3bb-...`，`isBundle:true`、`bundleConfigID:"auto_art_subpackage"`、`bundleName:"art"`、`priority:1`）；`settings/v2/packages/builder.json` 增加 `bundleConfig.custom.auto_art_subpackage`；`assets/scripts/FourPaws.ts` 改为 `assetManager.loadBundle('art')` + `bundle.load(key, ImageAsset)`；`config/wechatgame.build.json` 新增；`settings/v2/packages/engine.json` 加 2D 裁剪；`README.md`/`tests/`/`tools/`/`docs/` 有团队更新。因此“70 文件”是 21:12 导入时点数；当前 `assets/` 为 `art/`、`scenes/`、`scripts/` 及其 meta。后续改 art 图片/meta 时注意保留 `art.meta` 的 bundle 配置与无 BOM。

### 4.2 首次导入做了什么/修了什么

- 为新建的空 settings 补默认包配置：`builder`(1.3.9)、`device`、`engine`(1.0.12)、`information`(1.0.1)、`program`(1.0.4)；`project`(1.0.6) 保留原设计分辨率。
- 生成 `profiles/` 用户级配置（含 `builder.json` 仅 `log.level:4` 与 `__version__`）。
- 生成 `temp/tsconfig.cocos.json` 与 `temp/declarations/*`，使 `tsconfig.json`（`extends: "./temp/tsconfig.cocos.json"`）可解析。
- 生成 `library/`：图片、场景、脚本等导入结果；`library/10/<uuid>.png` 即被 `fixAlpha` 重写后的图片（与 build native 同 SHA）。
- 自动识别 `assets/resources` 为内置 Bundle 并写 `resources.meta`；`assets/resources/art.meta` 未被自动设为 Bundle（仍普通目录）。
- 自动为 21 张图片补 `fixAlphaTransparencyArtifacts`/`hasAlpha`，并在导入时重写 RGBA PNG。
- 未改变场景、脚本、脚本组件绑定；未生成新场景/脚本；未自动创建 `engine.json` 的 `modules` 配置（只有版本号 → 首次构建全量引擎）。
- 初始化日志：`temp/logs/project.log`；`profiles` 迁移记录（`Profile migrateProject: engine(0.0.0)...` 等）。

### 4.3 相对 Creator 3.8.8 标准 2D 工程缺少/多出什么

标准工程（参考 `resources/templates/empty-2d`）：`.creator/default-meta.json`、`profiles/v2/packages/scene.json`、`settings/v2/packages/engine.json`（带完整 modules 配置）、`.gitignore`、`package.json`、`tsconfig.json`。

本工程现状/差异：

| 项 | 状态 | 影响/建议 |
|---|---|---|
| `assets` + 完整 `.meta` | 有（70 文件） | 导入安全；**务必继续提交 `.meta`**，尤其场景/脚本 |
| `package.json` `creator.version=3.8.8`、`uuid` | 有 | 合法工程 |
| `tsconfig.json` extends `temp/tsconfig.cocos.json` | 有；temp 导入后生成 | 首次打开前 IDE/tsc 可能报找不到 extends；导入后正常 |
| `tsconfig.check.json`、`tests/`、`tools/`、`docs/`、`experiments/`、`config/` | 项目自建，非 Creator 标准 | 位于 `assets` 外，Creator 不导入；`config/` 建议提交；`experiments/` 可按 `.gitignore`/发布策略处理 |
| `settings/v2/packages/engine.json` 模块配置 | **初始缺失**（只有版本）；主代理已补 2D 裁剪 | 缺失时首次构建全量引擎（7.21 MiB）；建议保留裁剪配置并提交 |
| `settings/v2/packages/project.json` | 仅设计分辨率（520×1024 fitW+fitH） | 其它（layers/physics/macros）走默认；当前场景/玩法不需要 |
| `.creator/default-meta.json` | 缺失 | 仅影响新建图片资源的默认类型（sprite-frame）；本项目图片已有 `type: raw` meta，不受影响 |
| `build-templates/` | 缺失 | 可选；如需持久化 `project.config.json` 自定义字段再建 |
| `profiles/`、`library/`、`temp/`、`build/` | 导入/构建后生成 | 均在 `.gitignore`（`profiles`、`library`、`temp`、`build`）；不要提交 |
| `local/`、`extensions/` | 不存在 | 非必需 |

### 4.4 `Main.scene` 与脚本绑定（已验证）

- `assets/scenes/Main.scene.meta`：`importer:"scene"`, `uuid:"d1794689-9bed-4188-8d85-c9b71890e1a9"`；构建 `settings.launch.launchScene = "db://assets/scenes/Main.scene"`。
- 场景结构：`cc.SceneAsset` → `cc.Scene` → `Canvas`（`_lpos (260,512)`，`UITransform 520×1024`，`cc.Canvas alignCanvasWithScreen:true`，自定义组件 `__type__:"1cae1vw239HOqANPo5dpX6i"`）→ `Camera`（`_projection:0` 正交，`_orthoHeight:512`，`_near:1`, `_far:2000`, `z:1000`，`_visibility:33554432`（UI_2D），清屏色 `38,59,56`）→ Canvas 上挂 `FourPaws`。
- `assets/scripts/FourPaws.ts.meta`：`uuid: "1cae1bf0-db7f-473a-a00d-3e8e5da57ea2"`；构建产物 `build/wechatgame/assets/main/index.js` 行 13：
  `System.register("chunks:///_virtual/FourPaws.ts", ..., n._RF.push({}, "1cae1vw239HOqANPo5dpX6i", "FourPaws", void 0), ...)`
  → 场景组件 type 与脚本压缩 uuid 精确匹配。**保留 `FourPaws.ts.meta`，不要重命名/重新生成其 uuid**，否则场景脚本丢失（The component script is missing）。
- 该场景是 Code-First 生成/手写的合法 Creator 场景（`Canvas`/`Camera` 组件完整）；首次导入未报错，构建/加载正常。
- 浏览器与模拟器均已渲染（主代理实测）；`settings.json` 中 `moduleIds` 未见（3.8.8 脚本注册走 `assets/main/index.js` + `_RF`，场景按压缩 uuid 定位）。

### 4.5 设计分辨率、Canvas、触摸

- **设计分辨率**：`settings/v2/packages/project.json` → `general.designResolution {width:520,height:1024,fitWidth:true,fitHeight:true}`；构建后 `src/settings.json`：
  `"screen":{"exactFitScreen":true,"designResolution":{"width":520,"height":1024,"policy":2}}`（policy 2 = SHOW_ALL）。
- 运行时代码还会 `view.setDesignResolutionSize(520,1024,ResolutionPolicy.SHOW_ALL)`（`FourPaws.start`），与项目设置一致。
- 场景 Canvas 520×1024、Camera orthoHeight 512、`alignCanvasWithScreen:true`；在竖屏手机上按 SHOW_ALL 等比适配（可能有上下/左右黑边，由 Canvas/相机清屏色填充）。
- 微信模板 `game.js` 会在启动时按 `wx.getSystemInfoSync()` 的屏幕方向/DPR 调整上屏 canvas 尺寸（`game.js` 中 `info.screenWidth < info.screenHeight` 交换宽高；`devicePixelRatio>=2` 时 `canvas.width *= info.devicePixelRatio`）；引擎 `screen-adapter` 读取并计算 viewport。
- **触摸**：
  - `FourPaws` 在 `layer`（UITransform 520×1024，锚点 0.5，位于 Canvas 中心）上监听 `Node.EventType.TOUCH_START`；
  - 引擎微信适配：`unify.js` 把 `wx.onTouchStart/Move/End/Cancel` 克隆到 `window.__globalAdapter`；`pal/input/minigame` 消费；事件坐标经 screen-adapter 映射到 UI 坐标；`event.getUILocation()` 返回 UI 世界坐标（设计分辨率空间，已考虑 SHOW_ALL 的 viewport 偏移/缩放）；
  - `board.convertToNodeSpaceAR(new Vec3(point.x, point.y, 0))` → `local.x+260, 512-local.y`（Canvas/ board 在 (260,512) 设计中心；y 轴向下翻转）→ 得到设计坐标 0..520 / 0..1024；与 `Game.ts` 的 520×1024 逻辑坐标一致；
  - 模拟器已实测响应触摸/招式预览（主代理）；真机需再验证坐标（尤其刘海/安全区、不同宽高比、SHOW_ALL 黑边区域点击）。
  - 不涉及 DOM 事件；`touch` 事件由引擎统一接管；多点触摸默认开启（`ENABLE_MULTI_TOUCH`），本游戏只用单点。
  - `onTouch` 内调用 `this.audio.unlock()`（`Sound.ts`），首次触摸解锁音频——WeChat/iOS 音频要求首次用户手势内创建/恢复 `WebAudioContext`，当前逻辑正确；若出现静音/切后台恢复问题见 task-4 报告。
  - 安全区/胶囊按钮：当前 Canvas 铺满屏幕（SHOW_ALL 由设计比例决定），未使用 `safeArea`/胶囊避让；若顶部/底部 UI 被刘海/胶囊遮挡，需引入 `wx.getWindowInfo().safeArea` 或 `getMenuButtonBoundingClientRect`（当前四猫棋盘是否受影响以真机截图为准；task-4 会评估）。

### 4.6 AppID 与 `project.config.json` 的来源（实测）

| 字段 | 来源 | release 实测值 |
|---|---|---|
| `appid` | 构建配置 `packages.wechatgame.appid` | `wx66cd1cd31cf399f8`（不传则 `wx6ac3f5090a6b99c5` 测试号） |
| `projectname` | 构建选项 `name`（或 package.json name 兜底） | `mimi` |
| `description` | 模板默认/手改 | release 为模板默认 `项目配置文件。`；如需固定需 build-template 或 post-build patch |
| `miniprogramRoot` | 模板 | `./` |
| `compileType` | 模板 | `game` |
| `setting` | 模板 | `{urlCheck:true, postcss:true, minified:true, newFeature:false, enhance:true, useIsolateContext:true}` |
| `libVersion` | 模板 | `widelyUsed` |
| `game.json.deviceOrientation` | `packages.wechatgame.orientation` | `portrait` |
| `game.json.networkTimeout` | 模板 | 见 §1.4.3 |

- `project.config.json` 每次构建重写；当前 release 为紧凑单行 451 B（debug 曾为美化 1580 B）。
- 开发/体验版测试用真实 AppID；默认测试号在真机扫码预览可能被拒（`invalid appid`）。
- `project.config.json` 的 `appid` 与微信公众平台账号绑定；若换账号/改名，改 `config/wechatgame.build.json` 的 appid 后重建即可。
- 微信开发者工具“打开 `build/wechatgame`”后，工程名由 `projectname` 决定；`project.config.json` 的修改建议通过配置/补丁，不要手改产物。

### 4.7 TypeScript / tsconfig

- `tsconfig.json`：`extends: "./temp/tsconfig.cocos.json"`，`strict:false`，`lib:["ES2020","DOM"]`，`skipLibCheck:true`。导入后 `temp/tsconfig.cocos.json` 生成，`tsc --noEmit -p tsconfig.json` 通过（本机验证）。
- `tsconfig.check.json`（项目自用，`npm run typecheck`）：`types:["@cocos/creator-types/engine"]`、`strict:true`（`noImplicitAny:false`, `strictNullChecks:false`）、`include:["assets/scripts/**/*.ts","tools/*.ts"]`；本机 `npm run typecheck` 通过。
- 注意 `FourPaws.ts` 中 `declare const wx` 分支、`HTMLCanvasElement` 返回类型等在当前 typecheck 下通过；如果改 art bundle 引入 `AssetManager` 类型，`@cocos/creator-types/engine` 与 `temp/declarations/cc.d.ts` 均可用。
- 本笔记未改任何 TS 源文件。

### 4.8 首次导入/构建出现的问题记录

| 现象 | 原因 | 处理/结论 |
|---|---|---|
| `creator-build-1.err`: `bad option: --project` | 环境 `ELECTRON_RUN_AS_NODE=1` | 清除环境变量后成功 |
| debug 构建 `debug ("true")` / `mainBundleCompressionType` 校验告警 | 内联字符串布尔 + 平台压缩类型校验 | 改 configPath JSON；警告不致命 |
| `layout.json: Unexpected end of JSON input` | 0 字节 layout.json | 不影响构建；删除/重置该用户级文件即可 |
| `wechatgame 插件构建配置无版本号，将跳过数据迁移` | 手写 configPath 无 `__version__` | 无害；可选补版本号 |
| 首次构建引擎 7.21 MiB | `engine.json` 无 modules 配置 → 全量模块 | 主代理已加 2D 裁剪 → 1.28 MiB |
| 首次构建资源 38.18 MiB > 源 27.53 MiB | `fixAlphaTransparencyArtifacts` 默认 true 重编码 | 见 §5；建议关闭后重建验证 |
| 主包 39.86 MiB 超 4 MiB | 无分包 | 按 §2 做 art 分包后主包 1.68 MiB；总包仍需 ≤30 MiB（§5 + task-3） |
| 分包构建 4/5 失败（8.6s/7.4s） | `assets/art.meta` 带 UTF-8 BOM（+ build 4 的 `window.json` 0 字节） | 无 BOM 重写后 21:29 成功；详见 §1.2、§2.6 |

---

## 5. 图片导入膨胀：`fixAlphaTransparencyArtifacts`（关键发现）

### 5.1 现象与证据

- 21 张源 PNG 合计 **28,866,639 B = 27.53 MiB**（`assets/resources/art`）。
- 构建产物 `assets/resources/native/**` 合计 **40,032,345 B = 38.18 MiB**（+11,165,706 B，**+38.7%**）。
- 导入前 meta：`userData: {type:"raw", hasAlpha:true}`；导入后：`userData: {type:"raw", hasAlpha:true, fixAlphaTransparencyArtifacts:true}`（`pic.png` 的 `hasAlpha` 还被修正为 `false`）。
- `library/<uuid前2位>/<uuid>.png` 与构建 native 文件 **SHA256 完全一致**（如 wash：`D6B08DEF...`），与源文件不同 → 膨胀发生在**导入阶段**，不是构建/打包阶段。
- 逐像素比对（Pillow，源 vs library；5 个样本 + 全部逻辑一致）：
  - `wash`：差异像素 90,273，全部位于 `alpha=0`；alpha 改变 0；可见像素 RGB 改变 0；透明像素数 647,568。
  - `atlas`：42,634 / 全为 alpha=0；`ball`：1,616；`finals`：19,072；`pic`（RGB，无 alpha）：0 差异。
  - 结论：只把 **全透明像素的隐藏 RGB** 用邻色填充（文档：消除透明伪影，防止纹理过滤黑边），alpha 与可见像素完全不变。

**样例（源 → 构建 native）**：

| 图 | 源 B | 构建 B | 增幅 |
|---|---:|---:|---:|
| wash | 2,555,367 | 4,075,599 | +59.5% |
| ink | 2,273,688 | 3,740,253 | +64.5% |
| sunset | 2,514,539 | 3,786,984 | +50.6% |
| atlas | 2,298,734 | 3,380,020 | +47.0% |
| ball | 83,383 | 126,088 | +51.2% |
| pic（RGB） | 2,468,130 | 2,468,130 | 0% |

### 5.2 对本项目的意义与建议

- 本项目把 21 张图当 **raw ImageAsset** 加载，仅在 Canvas 2D 里 `drawImage`；Canvas 合成按 alpha 进行，**全透明像素的隐藏 RGB 不参与可见结果**。`fixAlphaTransparencyArtifacts` 是为 GPU 纹理过滤（避免黑边）设计的，对本用途没有必要。
- **截至 21:29 分包构建，21 个 `assets/art/*.png.meta` 的 `fixAlphaTransparencyArtifacts` 仍为 `true`，`subpackages/art/native` 仍为 40,032,345 B**；下一步应把 21 个（实际是 20 个 RGBA；`pic` 无 alpha）`*.png.meta` 的 `userData.fixAlphaTransparencyArtifacts` 置为 `false`，然后重新导入/构建，验证：
  1. 若构建 native 与源文件 SHA256 一致/大小回到 ~27.5 MiB → 直接节省约 10.7 MiB；总包 ≈ 1.68 + 27.5 + 少量 ≈ **29.2 MiB**，勉强低于 30 MiB；再配合 task-3 压缩可留余量。
  2. 若仍被重写 → 说明 3.8.8 还受其它条件影响；可改为构建后把 `native/*.png` 用源文件覆盖（需保证 config.json 映射与文件名不变），或让 task-3 产出“已处理 alpha 边缘”的图后保持该开关。
- 改 `.meta` 时务必 **UTF-8 无 BOM**（BOM 会让 asset-db 读取失败，见 §1.2）；并确保 `assets/art.meta` 的 bundle 配置未被覆盖。
- 对 task-3 优化素材：若保持 `fixAlphaTransparencyArtifacts:true`，Cocos 会把优化后的 PNG 再次重编码，**压缩收益会被吃掉**；请让 lead 在集成优化图时同步把该字段设 `false`（或产出已做 alpha 边缘填充、Cocos 重写不再膨胀的图，但无法保证字节不变）。此点已同步 asset-optimizer。
- 对 `.jpg`（无 alpha）：`hasAlpha:false`；是否触发重写取决于实现，`pic.png` 实测未重写；预计 jpg 也不重写。以构建后对比为准。
- 文档依据：图像资源 `Fix Alpha Transparency Artifacts`：“消除透明伪影 为全透明像素填充相邻像素的颜色，防止纹理过滤引起的黑边问题。当使用 Alpha 透明通道时，请启用此功能。仅对 texture、raw、sprite-frame 以及 texture cube 生效”（https://docs.cocos.com/creator/3.8/manual/zh/asset/image.html）。

### 5.3 验证方法（关闭后）

```powershell
# 1) 改 .meta：把 userData.fixAlphaTransparencyArtifacts 置 false（20 张有 alpha 的图；pic 可不动）
#    —— 注意 UTF-8 无 BOM；可用 Node: fs.readFileSync/writeFileSync(...,'utf8') 批量改 JSON
# 2) 重新构建（先验证 asset-db 是否自动重导入；若 native 未变，再清 library 对应条目或清 library/temp 后重建）
# 3) 校验：源 vs 构建 native 的 SHA/大小
$src = 'E:\KamGame\Mimi\assets\art'
$nat = 'E:\KamGame\Mimi\build\wechatgame\subpackages\art\native'
# 用 config.json 的 uuid 映射逐一比对；或直接统计 native 总大小
(Get-ChildItem -Recurse -File $nat -Filter *.png | Measure-Object Length -Sum).Sum
```

- 关闭后如出现透明边缘黑边：当前是 Canvas 2D `drawImage`，理论不受影响；若将来把图片同时作为 GPU 纹理/图集使用，再按需处理边缘（或仅对纹理用途保留 true）。
- 改完 `.meta` 后需再次确认构建日志无 `Read meta ... failed`（BOM/JSON 错误）且 `subpackages/art/native` 总大小下降。

---

## 6. 官方文档与源码索引

### 6.1 官方文档（Cocos Creator 3.8）

- 命令行发布项目（CLI、configPath、退出码、bundle 构建）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-in-command-line.html
- 发布到微信小游戏（选项、分包、限制、资源管理）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-wechatgame.html
- 启用微信小游戏引擎插件（separateEngine 限制/Q&A）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/wechatgame-plugin.html
- Asset Bundle（配置、优先级、压缩类型、产物目录、loadBundle、过滤）：https://docs.cocos.com/creator/3.8/manual/zh/asset/bundle.html
- 小游戏分包（配置、构建、微信 game.json/限制）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/subpackage.html
- 构建选项（debug/md5Cache/sourceMaps/主包压缩/引擎设置等）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/build-options.html
- 构建发布面板详解（Export/Import、profiles 任务记录、日志、缓存）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/build-panel.html
- 构建流程与常见错误（settings.json/config.json 结构、资源整理、UUID 压缩）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/build-guide.html
- 自定义构建模板（build-templates、wechatgame 的 game.json/project.config.json JSON 融合）：https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/custom-project-build-template.html
- 项目设置（设计分辨率、功能裁剪、Bundle 配置、压缩纹理、插屏）：https://docs.cocos.com/creator/3.8/manual/zh/editor/project/index.html
- 项目结构（assets/library/temp/profiles/settings 等）：https://docs.cocos.com/creator/3.8/manual/zh/getting-started/project-structure/index.html
- 配置系统（profile local/global/project 存储路径）：https://docs.cocos.com/creator/3.8/manual/zh/editor/extension/profile.html
- 图像资源（raw/texture、Fix Alpha Transparency Artifacts）：https://docs.cocos.com/creator/3.8/manual/zh/asset/image.html
- meta 文件（导入生成/更新、UUID 冲突）：https://docs.cocos.com/creator/3.8/manual/zh/asset/meta.html

### 6.2 官方文档（微信小游戏）

- 分包加载（2026-04-09；30M/4M/普通分包不限/独立分包≤4M；`game.json.subpackages`）：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html
- 独立分包：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/independent-sub-packages.html
- 小游戏配置 app.json/game.json：https://developers.weixin.qq.com/minigame/dev/reference/configuration/app.html
- `wx.loadSubpackage`：https://developers.weixin.qq.com/minigame/dev/api/base/subpackage/wx.loadSubpackage.html
- 基础能力/渲染（首次 createCanvas 上屏、其余离屏）：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/render.html
- `wx.createCanvas`（首次上屏/之后离屏）：https://developers.weixin.qq.com/minigame/dev/api/render/canvas/wx.createCanvas.html
- `wx.createOffscreenCanvas`（小程序文档；离屏类型不可混用）：https://developers.weixin.qq.com/miniprogram/dev/api/canvas/wx.createOffscreenCanvas.html
- 混合渲染模式（`gl.texImage2D(..., canvas)`、`wxBindCanvasTexture`）：https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-render-bind.html
- `WebGLRenderingContext.wxBindCanvasTexture`（基础库 3.13.0 起不再维护）：https://developers.weixin.qq.com/minigame/dev/api/render/canvas/WebGLRenderingContext.wxBindCanvasTexture.html
- 高性能模式：https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance.html
- 微信小游戏引擎插件：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/game-engine-plugin.html
- 代码包白名单（task-3/asset-optimizer 查得：2026-04-09 白名单不含 webp；包内素材仅 png/jpg）：https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html （本笔记未独立复核，采用队友结论）

### 6.3 引擎/编辑器源码（3.8.8 安装目录）

根：`E:\CocosCreator\3.8.8\resources\resources\3d\engine\`

- `cocos/asset/assets/simple-texture.ts`
  - `uploadData`: **151-181**（ArrayBufferView→copyBuffersToTexture；否则 copyTexImagesToTexture）
  - `_assignImage`: 187-203；`_createTexture`: 320-344；`canGenerateMipmap`: 46-52；`_tryReset`: 294-306
- `cocos/asset/assets/texture-2d.ts`：`initialize`: 177-179；`reset`: **192-202**；`updateMipmaps`: 232-246
- `cocos/asset/assets/texture-base.ts`：`_format=RGBA8888`: 98；`_mipFilter=NONE`: 116
- `cocos/gfx/webgl/webgl-commands.ts`：`WebGLCmdFuncCopyTexImagesToTexture`: **2559-2622**（`gl.texSubImage2D` **2580-2588**）
- `cocos/gfx/webgl2/webgl2-commands.ts`：`WebGL2CmdFuncCopyTexImagesToTexture`: **2656-2731**（`texImage2D` 2676-2686；`texSubImage2D` 2690-2698）
- `cocos/asset/assets/image-asset.ts`：`ImageSource`: 154；`isNativeImage`: **164-175**；`_nativeAsset` setter: 561-566；`data` getter: **572-578**；`reset`: 670-680；`extnames`: 631
- `cocos/asset/asset-manager/downloader.ts`：`downloadImage`: 50-53；`cocos/asset/asset-manager/download-dom-image.ts`: **32-53**；`factory.ts` `createImageAsset`: **42-53**
- `cocos/2d/assembler/label/text-processing.ts`：`_uploadTexture`: **555-575**（`tex.reset` 570；`tex.uploadData(canvas)` **575**）
- `cocos/2d/assembler/label/font-utils.ts`：`document.createElement('canvas')`: **58**
- `cocos/ui/sub-context-view.ts`：`_updateSubContextTexture`: **236-249**（`uploadData(sharedCanvas)` 249）
- `cocos/game/game.ts`：`_loadProjectBundles`: **1010-1018**（preloadBundles → loadBundle；调用点 891）
- `pal/system-info/minigame/system-info.ts`：`Feature.IMAGE_BITMAP: false`: **243-250**；`_supportsWebpPromise`: 261+
- `platforms/minigame/common/engine/AssetManager.js`：`downloadBundle`/subpackage: **165-200**；`subpackages` 注册: **462-464**
- `platforms/minigame/platforms/wechat/wrapper/fs-utils.js`：`loadSubpackage`: **249-260**（`wx.loadSubpackage` 250）
- `platforms/minigame/platforms/wechat/wrapper/builtin/Canvas.js`: 9-12；`HTMLCanvasElement.js`: 13-16；`HTMLImageElement.js`: 12；`Image.js`: 4-10；`window.js`: 23-24；`document.js` createElement；`unify.js`（clone wx touch/loadSubpackage 等）
- `templates/wechatgame/`：`game.json`、`project.config.json`、`game.ejs`、`cocos-script.ejs`、`first-screen.ejs`
- `pal/env/minigame/env.ts`：`findCanvas`（`window.canvas`）

编辑器 app.asar（只读；`.ccc` 为加密/编译产物，仅部分可读）：
- `launch/source/launch.ts:68-93`：CLI `--build` 分支（`setting.args.build.split(';')` → `key=value`；`manager(true,...)` 跳过登录）
- `node_modules/@editor/setting/README.md`：`--project`、`--home`
- `modules/platform-extensions/extensions/wechatgame/@types/index.d.ts`、`i18n/zh.js`、`package.json`：wechatgame 构建选项（appid/orientation/separateEngine/highPerformanceMode/buildOpenDataContextTemplate 等）
- `builtin/builder/@types/public/options.d.ts`（app.asar.unpacked）：`IBuildOptionBase`、`IBuildTaskOption`、`IBundleOptions[BundleCompressionType]`、`IPlatformConfig` 等
  - `IBundleOptions`: `root, priority, compressionType, isRemote, output, name, dest, scriptDest, bundleFilterConfig`
  - `BundleCompressionType = 'none' | 'merge_dep' | 'merge_all_json' | 'subpackage' | 'zip'`
- `builtin/builder/package.json`：`profile.project` 键（`textureCompressConfig.*`、`splash-setting`、`bundleConfig.custom`）；`profile.editor` 默认 `common.buildPath/buildMode/debug/md5Cache/sourceMaps/...`
- `builtin/builder/i18n/zh.js`：`asset_bundle.*` 选项文案（is_bundle/bundle_name/priority/compression_type/target_platform/is_remote_bundle 等）
- `templates/empty-2d/settings/v2/packages/engine.json`：标准 2D 模块裁剪模板

本机只读解包副本（研究用，可删）：`E:\CocosCreator\research-asar\`（`asar.mjs`、`extracted/`、`asar-index.txt`）

### 6.4 第三方参考（用于交叉验证；非官方）

- `dgflash/oops-framework`（真实 3.8.x 项目）的 `settings/v2/packages/builder.json`：https://raw.githubusercontent.com/dgflash/oops-framework/master/settings/v2/packages/builder.json —— 提供 1.3.9 的 `bundleConfig.custom` 准确结构；其 `assets/resources.meta` 提供 `bundleConfigID: auto_...` 示例。
- `cocos/cocos-cli`（公开新 CLI 仓库，0.2.0-beta.4；保留同源 Bundle 构建逻辑）：https://github.com/cocos/cocos-cli
  - `src/core/builder/worker/builder/asset-handler/bundle/index.ts`（`initStaticBundleConfig` 153-173；`getDefaultBundleConfig` 296-310；`initInternalBundleConfigs` 371-421；`patchProjectBundleConfig` 428-481）
  - `src/core/builder/share/bundle-utils.ts`（`DefaultBundleConfig` 47-63；`transformPlatformSettings` 73-127；`BundleCompressionTypes` 9-15）
  - `src/core/builder/worker/builder/asset-handler/bundle/bundle.ts`（`isSubpackage` 41-43）
  - `src/core/builder/worker/builder/tasks/setting-task/asset.ts`（`subpackages`/`preloadBundles` 25-40）
  - 注意：该仓库是较新的 CLI/配置体系（project config 在 `settings/cocos.config.json`），**不是 3.8.8 编辑器本身**；本笔记只用它解释 Bundle 处理逻辑，3.8.8 的文件位置以 oops/实测为准。
- 腾讯云开发者社区文章（2026-11-09，Cocos Creator 3.8.8 微信小游戏实践）：https://cloud.tencent.com/developer/article/2779812
  - 给出真实 `buildcfg-*.json` 形态（`debug:false`、`packages.wechatgame.appid`、`outputName` 隔离）；提示 Cocos 退出码 36/0 噪音、Git Bash 调用异常、不要用管道捕获 stdout（EPIPE）、以产物/日志为判据、`window.json` 0 字节可能导致构建中断。用于佐证 CLI 行为，非官方。
- Cocos 论坛 3.8.2 构建日志（options JSON 形态；含 `packages.engine`、`packages.wechatgame`、`__version__`）：https://forum.cocos.org/t/topic/166006
- Gitee `QingBuYaoShangHai/plant-vs-zombies` 的 README 搜索摘要：提到“每次构建 appid 被重写回测试号”“传 bundleConfigs 实测不生效，必须过面板”；原页未能打开，仅作社区经验参考（与本笔记结论方向一致）。

### 6.5 本项目证据文件

- 构建日志：`E:\KamGame\outputs\Mimi\logs\creator-build-1.{out,err}` … `creator-build-6.{out,err}`（1=ELECTRON_RUN_AS_NODE 失败；2/3=debug/release 成功；4/5=art.meta BOM 失败；6=art 分包成功）
- 构建任务日志：`E:\KamGame\Mimi\temp\builder\log\wechatgame2026-12-14 21-12.log`、`... 21-22.log`、`... 21-29.log`
- 工程日志：`E:\KamGame\Mimi\temp\logs\project.log`
- 构建配置：`E:\KamGame\Mimi\config\wechatgame.build.json`
- 当前产物：`E:\KamGame\Mimi\build\wechatgame\`（release + art 分包；`subpackages/art/`）
- 导入前备份：`E:\KamGame\outputs\Mimi\backup\pre-cocos-import\`
- 项目配置：`E:\KamGame\Mimi\settings\v2\packages\engine.json`、`settings\v2\packages\builder.json`（含 `bundleConfig.custom.auto_art_subpackage`）、`settings\v2\packages\project.json`
- 当前 meta：`E:\KamGame\Mimi\assets\art.meta`（bundle 配置）、`assets\art\*.png.meta`、`assets\scenes\Main.scene.meta`、`assets\scripts\FourPaws.ts.meta`
- 当前源码：`E:\KamGame\Mimi\assets\scripts\FourPaws.ts`（art bundle 加载）、`Art.ts`、`Game.ts`
- 分包产物：`E:\KamGame\Mimi\build\wechatgame\subpackages\art\{config.json,game.js,import/,native/}`、`build\wechatgame\game.json`、`build\wechatgame\src\settings.json`
- 本机用户配置：`C:\Users\Administrator\.CocosCreator\`（`editor/layout.json` 已恢复 488 B、`window.json` 2182 B、`window.json.backup` 0 B；`profiles/v2/packages/builder.json` 仅 `__version__`）

---

## 7. 风险与待实测清单（按优先级）

### P0：分包落地前必须验证

1. **[x] art 分包构建（21:29 已验证）**：`subpackages/art`、`game.json.subpackages`（root 带尾斜杠）、`settings.assets.subpackages:["art"]` 均正确；无 `Invalid Bundle config ID`；`bundleConfigs:[]` + `mainBundleCompressionType:"merge_dep"` 已生效。
2. **总包 ≤30 MiB**：当前 39.86 MiB；先验证关闭 `fixAlphaTransparencyArtifacts` 后的体积（潜在 ~29 MiB），再结合 task-3 优化目标（建议 ≤28 MiB）。
3. **分包后的模拟器/真机运行验证**：`wx.loadSubpackage('art')` 触发、`bundle.load('parade', ImageAsset)`（配置为数字索引 paths）成功、21 图显示、动态纹理上传、`drawImage`、触摸/招式预览、音频、切后台。21:22 无分包模拟器已通过，21:29 分包构建后必须重跑。
4. **`.jpg` 扩展名验证**：若 task-3 将 `pic` 换 `pic.jpg`，同步 `.meta`、重建并验证 `bundle.load('pic', ImageAsset)`、`config.json` 路径/`native/...jpg`。
5. **2D 裁剪模块回归**：后续若使用 `cc` 音频/缓动/动画/遮罩等模块，需加回 `includeModules`；每次构建后跑模拟器/真机冒烟。
6. **写 JSON/meta 的 BOM 检查**：任何脚本改 `*.meta`/`builder.json`/`wechatgame.build.json` 后，确认无 `EF BB BF` 且构建 err 无 `Read meta ... failed`。

### P1：重要但可并行

7. **编辑器预览行为**：手改 `settings/v2/packages/builder.json` 后重启编辑器；确认预览是否识别 art bundle/subpackage（当前未实跑）；若不可用，以 CLI + 微信开发者工具为主，日常浏览器用 `npm run preview`。
8. **`fixAlphaTransparencyArtifacts=false` 后是否真正保留源字节**：需对比 SHA/大小；若仍重写，改用构建后替换或接受膨胀并靠压缩。
9. **`project.config.json` 自定义字段持久化**：若需要 description/urlCheck/cloudfunctionRoot 等，用 `build-templates/wechatgame/project.config.json`（JSON 融合未实测）或 post-build patch；当前 release 构建的 description 为模板默认。
10. **微信开发者工具 appid/域名/隐私**：真实 AppID 已在 release 构建产物中；若后续用远程 bundle 需配置合法域名；隐私协议/备案等见 task-1 文档。
11. **`layout.json`/`window.json` 0 字节**：已在 build 4 触发 `Recovery window failed`；若再次出现，删除/重置这两个用户级文件；成功构建后会重建。

### P2：后续优化/观察

12. 2x 画布清晰度 vs 上传性能；真机帧耗时/内存。
13. `wxBindCanvasTexture` 等微信零拷贝方案的兼容性（基础库 3.13.0 起不维护，不建议现在上）。
14. `md5Cache=true` 对分包 config/native 的影响（先不启用）。
15. `separateEngine`（本项目无收益；若启用需真实 AppID、非 debug、插件授权，且微信仍计入首包）。
16. 当前已删除 `assets/resources` 与 meta，`hasResourcesBundle=false`，构建/启动正常（21:29 build）；若保留空 resources 会有极小 bundle，无必要。
17. 若 total 无法压到 30M：评估远程 bundle（`isRemote`，非 subpackage；需要服务器/域名/下载失败重试），或进一步降分辨率/裁图；独立分包不适合本游戏。

---

## 8. 本次工作范围与未验证事项

**已做（只读/验证）**：
- 读取安装目录引擎源码、编辑器 app.asar 可读部分（`launch/source`、类型、i18n、模板）、官方文档、公开 oops-framework/cocos-cli 源码；解包只读副本到 `E:\CocosCreator\research-asar`。
- 只读核验主代理 1–6 次构建日志/产物/元数据（含 21:29 art 分包构建与 4/5 BOM 失败）；运行 `tsc --noEmit -p tsconfig.json` 与 `npm run typecheck`（均通过）；逐像素对比源/导入 PNG。
- 仅写本文件；未修改工程源码、settings、build、其他队友文档；未 git commit。

**未验证（需主代理/实测）**：
- **21:29 art 分包构建后的微信模拟器/真机运行**（分包 `wx.loadSubpackage` 触发、`bundle.load`、图片显示、动态纹理上传、触摸/音频/切后台）；21:22 无分包模拟器已通过，但不代表分包后。
- 方案 B（resources 整体分包）未实跑（本项目已采用方案 A）。
- 编辑器 GUI 预览对 `bundleConfig.custom`/subpackage 的实际行为。
- `fixAlphaTransparencyArtifacts=false` 后是否保留源字节（仅高置信推断 + 像素证据）。
- `build-templates/wechatgame/project.config.json` 的字段覆盖优先级。
- 真机上的动态纹理上传、canvas 清晰度、`drawImage`、触摸、音频、分包下载性能。
- `separateEngine`、`md5Cache`、WebGL2、独立分包未实测。
- 微信代码包白名单（webp 不可用）采用 asset-optimizer 的查证，本笔记未独立复核；包内素材按 png/jpg 规划。

---

*文档结束。若分包或 `fixAlpha` 实测有结果，建议在本文件 §2.10/§5.2 追加实测记录与最终命令。*
