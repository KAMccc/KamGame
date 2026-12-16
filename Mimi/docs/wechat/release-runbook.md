# 微信小游戏上线准备手册（《喵了个咪 · 四猫出击》）

更新：2026-12-16。本文是**执行手册**；法规依据与官方链接见 [compliance-and-release.md](compliance-and-release.md)，需用户确认/提供的资料见 [materials-request.md](materials-request.md)；两个构建变体见 [build-variants.md](build-variants.md)。

> 当前状态（2026-12-16）：最新开发版为 **0.6.0**（2026-12-16 上传，含枫林小径原生 UI、首页占位清理、独立启动页、59 项音频、10+ 终极 HUD 修复与构建期发布开关；未设体验版、未提审、未发布）；**微信认证已完成**；AppID 复用 `wx66cd1cd31cf399f8`、名称复用「喵了个喵咪呀」；首版单机、不做内购、后续可能接登录/排行；**未备案、无软著**。**构建期发布开关已实装并本地验证**（提审/发布构建 `build/wechatgame-release` 构建期关闭诊断）；**未执行**：正式提交审核、公开发布、任何付费/账号主体变更。这些必须先得到用户明确同意。

## 1. 当前状态与硬指标

| 项目 | 实测/状态 | 证据 |
| --- | --- | --- |
| Cocos Creator | 3.8.8 官方包安装于 `E:\CocosCreator\3.8.8`，CLI 构建成功 | `outputs/Mimi/logs/wechat-build-*.log` |
| 微信开发者工具 | 2.02.2608070，已登录（郑珂），基础库 3.18.2，390×844 模拟器 | `outputs/Mimi/wechat-test/` |
| AppID | `wx66cd1cd31cf399f8`（旧名「喵了个喵咪呀」，旧 Godot 工程所用；账号可管理） | `wechatide get_user_appids` |
| 主包 | **1.81 MiB**（限制 4 MiB） | `outputs/Mimi/reports/build-latest.json` |
| art 分包 | **8.64 MiB**（22 张，限制：总包 ≤30 MiB） | 同上 |
| 总包 | **10.46 MiB**（限制 30 MiB） | 同上 |
| 引擎 | 2D 裁剪后 `cocos-js` 1.28 MiB（原 7.21 MiB） | `settings/v2/packages/engine.json` |
| 素材 | 原始 22 张 PNG（新增 1.28 MiB 庭院图集）→ B 方案分包 8.65 MiB + `pic` 原图 2.35 MiB；质量 1x PSNR≥41.8 dB / SSIM≥0.994 | [asset-pipeline.md](asset-pipeline.md) |
| 字体 | MaoKen TangYuan 子集 74,020 B（`MimiRoundedSubset`，normal），280/280（含烘焙图集 6 字）；缺的 `· ½ −` 由 LXGW 子集补齐，两份 OFL 1.1 许可随包 | `assets-wechat/fonts/`、`docs/wechat/evidence/font-specimen.png` |
| 浏览器回归 | `npm test`（20 Node 用例 + 320 组档位/伤害 + 81 格触摸 + 猫头像像素 + 锤九宫格 + 道具/满花等）通过；`test:levels` 二十关 33 项 + 20 条路线通过；`test:archive` 29/29；布局 8 种机型通过 | `outputs/Mimi/logs/` |
| 微信模拟器 | **0.4.3 全量回归 0 失败**（四猫×20 招、9×9、四道具含猫爪锤九宫格、满花、下一波、待机打断、暂停、静音、安全区/胶囊、字体、WebAudio、无错误、9 张截图；20 招 50–56 FPS、每招 1 次长帧）；0.4.2/0.4.1 历史结果见测试报告 | [wechat-test-report.md](wechat-test-report.md)、[evidence/garden-0.4.0/](evidence/garden-0.4.0/)、[evidence/skill-backdrop/](evidence/skill-backdrop/)、[evidence/cat-faces/](evidence/cat-faces/) |
| 0.4.3 开发版 | **已上传成功**（2026-12-15 20:05，管理员确认；`execution_success`；1,896,084 / 9,067,206 / 10,963,290 B）。含猫啃糖圆体、普通猫可读头像、猫爪锤九宫格、暹罗 4–5 背景全幅覆盖与动画 P0；未设置体验版、提审或上线 | `outputs/Mimi/upload/upload-0.4.3.json`、`outputs/Mimi/reports/build-latest.json`、[animation-continuity.md](../ui/animation-continuity.md) |
| 0.4.2 开发版 | **已上传成功**（2026-12-15 18:41，管理员确认；`execution_success`；1,941,284 / 9,068,645 / 11,009,929 B）。含普通猫可读头像、猫爪锤九宫格（3/4 技能背景修复自 0.4.1）；未设置体验版、提审或上线 | `outputs/Mimi/upload/upload-0.4.2.json`、[cat-faces.md](../ui/cat-faces.md) |
| 0.4.1 开发版 | **已上传成功**（2026-12-15 17:44，管理员确认；`execution_success`；1,938,319 / 9,068,645 / 11,006,964 B）。含 3/4 技能背景全幅修复；未设置体验版、提审或上线 | `outputs/Mimi/upload/upload-0.4.1.json` |
| 历史开发版 | 0.4.0 于 17:29 上传（`upload-0.4.0.json`）；0.3.0 于 12:04 上传（`upload-0.3.0.json`）；0.2.0 于 10:30 上传（`upload-0.2.0.json`） | 均仅开发版 |
| 手机预览 | 可按需推送 `auto_preview` / 生成二维码（`outputs/Mimi/preview/mimi-preview-qr.png`，约 25 分钟有效） | `npm run preview:phone` / `preview:qr` |
| 真机 | **未验证**（需用户打开体验版/扫码预览并反馈） | — |
| 正式提审/发布 | **未执行**（需用户确认） | — |

## 2. 一次性的本机准备

1. Cocos Creator 3.8.8：`E:\CocosCreator\3.8.8\CocosCreator.exe`（已安装；Cocos Dashboard 未安装，不影响 CLI 构建）。如需 Dashboard，从 Cocos 官网下载安装到 E 盘。
2. 微信开发者工具：`E:\Tencent\微信web开发者工具`，`wechatide` 已在 PATH。
3. 登录：`wechatide -c DeepSeek check_wechatide_status --skill-version 0.3.9`；过期时运行 `wechatide -c DeepSeek login --type window`，在桌面弹出的二维码窗口用拥有该 AppID 权限的微信扫码（**必须用户本人操作**）。
4. AppID 配置在 `config/wechatgame.build.json` 的 `packages.wechatgame.appid`。若用户决定改用新 AppID，只改这里并重新构建；不要把 AppSecret/上传密钥写入仓库。
5. `npm ci`（Node 24，依赖锁定）。

## 3. 构建与验证

```powershell
cd E:\KamGame\Mimi
npm run build:wechat        # 开发/体验构建（诊断开启）→ build/wechatgame
npm run test:build          # 开发/体验构建静态审计
npm run test:wechat         # 开发构建模拟器自动化回归（约 5–10 分钟，需登录）
npm test                    # 浏览器回归（类型/预览/触摸/20招/待机/场景/布局）
npm run test:archive        # 可选：与归档原版逐像素复核（依赖本地 archive）
npm run release:wechat      # 提审/发布构建（诊断关闭）+ 静态审计 → build/wechatgame-release
npm run test:build:release  # 提审构建静态审计（可单独重跑）
npm run test:wechat:release # DevTools develop 环境下检查提审构建无诊断
```

构建流程（`tools/build-wechat.cjs`）：
1. 尝试关闭微信开发者工具中的旧项目窗口；清空对应产物目录（开发/体验 `build/wechatgame`，提审/发布 `build/wechatgame-release`）。
2. 开发/体验构建使用 `config/wechatgame.build.json`；提审/发布构建先把 `tools/variants/release/` 的 `BuildVariant.ts`/`Diagnostics.ts` 写入 `assets/scripts/`，删去诊断实现，再用生成的 `temp/builder-config/wechatgame-release.build.json`（`outputName=wechatgame-release`）调用 `CocosCreator.exe --project E:\KamGame\Mimi --build "configPath=..."`（自动清除 `ELECTRON_RUN_AS_NODE`）。构建结束（含失败）在 `finally` 中恢复开发源文件。
3. 复制字体与两份 OFL 许可（`LICENSE-MaoKenTangYuan.txt`、`OFL-LXGWWenKai.txt`）到 `fonts/`。
4. 运行 `tools/optimize-art.cjs` 用 `assets-wechat/art` 的 B 方案替换 `subpackages/art/native/<uuid>.png`（`pic` 保留原图；源图不动）。
5. 规范化 `project.config.json` / `game.json`，核对 94 张图（27+60+7）、字体、主包/总包限制，核对诊断变体并写 `outputs/Mimi/reports/build-*.json` 与构建标记 `build/<outputName>.buildinfo.json`。

产物（不提交 Git）：
- 开发/体验：`build/wechatgame/`（诊断开启；`open:wechat`、`test:wechat`、体验版上传使用）。
- 提审/发布：**`build/wechatgame-release/`**（诊断在构建期关闭；**上传审核只能使用这个产物**）。

关键文件：
- `game.json`：`deviceOrientation: portrait`、`subpackages: [{name:"art", root:"subpackages/art/"}]`。
- `project.config.json`：`compileType: game`、`appid: wx66cd1cd31cf399f8`、`libVersion: widelyUsed`。
- `subpackages/art/`：94 张优化图 + 59 个音频；`assets/` 仅主包（internal/main）；`cocos-js/cc.js`；`fonts/mimi.ttf` + `LICENSE-MaoKenTangYuan.txt` + `OFL-LXGWWenKai.txt`。
- 提审/发布构建在构建期把 `Diagnostics` 替换为 no-op：即使 `envVersion=develop` 也不暴露 `inspect/debug/key/__MIMI__`、不轮询 `mimi.cmd`、不写 `mimi.diag`/`mimi.errors`/`mimi.trace`；开发/体验构建保留诊断。原理与证据见 [build-variants.md](build-variants.md)。

## 4. 手机预览与体验版

```powershell
npm run open:wechat         # 打开开发者工具模拟器
npm run preview:phone       # 推送预览到开发者微信（auto_preview）
npm run preview:qr          # 生成预览二维码窗口 + PNG（约 25 分钟有效）
npm run upload:experience   # 上传开发体验版（版本号取 package.json；需管理员扫码确认）
```

- `upload:experience` 只上传**开发体验版**，不等于提审或发布。上传后可在 MP 后台设为体验版（体验成员 15/30/60/90 人，按主体；体验版二维码约 7 天有效）。
- `upload:experience` / `preview:phone` / `preview:qr` 使用开发/体验构建 `build/wechatgame`；**正式上传审核改用 `npm run release:wechat` 生成 `build/wechatgame-release`**，不要把 `build/wechatgame` 当提审包上传。上传审核前先跑 `npm run test:build:release`，并在 `develop` 环境跑 `npm run test:wechat:release` 或等价检查。
- 2026-12-15 实测：`npm run upload:experience` 返回 `pending` + taskId，管理员在微信/开发者工具确认后 `polling_task_result` 返回 `status=success / execution_success`。0.4.3 上传体积 10,963,290 B（主包 1,896,084 B、art 分包 9,067,206 B）；0.4.2/0.4.1/0.4.0/0.3.0/0.2.0 历史回执见 `outputs/Mimi/upload/`。如后台仍需「设为体验版」，由管理员在 MP 版本管理中点选。
- 如上传返回 `pending + taskId`，需管理员在微信/开发者工具确认；`tools/wechat-upload.cjs --poll` 可等待结果。`outputs/Mimi/upload/` 保存回执。
- 手机预览/体验版给用户扫码是当前交付目标；扫码/确认必须用户本人完成。

## 5. 真机验收清单（必须用户配合）

在 iOS/Android 各至少一台真实手机、体验版或预览中逐项确认，并记录机型、系统、微信版本、基础库、是否高性能模式：

1. 四只猫切换正确；20 套攻击完整播放（重点 4 个 10+ 全屏终极：大橘压顶、星河神爪、超级世界波、巨熊抱抱）；无黑屏、特效缺失、角色重复/穿帮（布偶猫梦境游行/巨熊抱抱）。
2. 攻击伤害数字与命中帧同步；总伤害正确（3/10/14/18/24）。
3. 随机待机/尾巴动画正常；待机时点击棋盘立即出击并打断待机。
4. 刘海屏/胶囊不遮挡血条与暂停；不同比例（iPhone SE/数字系列/Pro Max/Android 长屏）下 UI 与点击坐标准确；`screenTop` 非 0 的设备特别核对。
5. 音效正常（首次触摸后），静音开关切换并重启后保持；切后台/来电/音频中断后恢复；用户静音状态不被自动恢复。
6. 暂停/继续、切后台再回来（不跳帧、不卡死、不自动解除用户暂停）。
7. 连续多局（自由试玩 + 限步闯关）稳定，无内存持续增长/崩溃；注意低端机 `onMemoryWarning`（已接 `wx.triggerGC` 与日志）。
8. 真实 FPS/上传耗时/内存：开发/体验构建（`npm run build:wechat`，开发/体验环境）开启诊断。可通过微信开发者工具「真机调试」查看 console/storage（`mimi.diag`），或把机型与体感反馈给开发；提审/发布构建（`build/wechatgame-release`）无诊断通道；**不得用模拟器/桌面数据代替真机结论**。
9. 字体显示：全部 280 字符无缺字/方块（含图集工具名「重新打乱/猫爪锤/消一行/消一列」）；「·」「−」「½」「…」正常；与设计风格一致。
10. 版本更新提示（`wx.getUpdateManager`）与冷启动加载进度。
11. 网络异常/弱网下分包下载失败提示与重试（当前 art 分包 8.3 MiB；首次进入需下载）。
12. 隐私/合规：无隐私 API 调用、无广告/分享/登录/支付；提审/发布构建只持久化游戏设置 `mimi.sound` 与关卡存档 `mimi.levels`，不写诊断；开发/体验构建另写本地诊断（`mimi.diag` 等）。

真机结果请补进 [performance-report.md](performance-report.md) 与 [wechat-test-report.md](wechat-test-report.md)。

## 6. 正式上线清单（需用户确认并配合）

技术侧已准备；以下多需账号主体/后台操作，**当前未执行**：

| 项 | 状态/要求 | 需用户动作 |
| --- | --- | --- |
| AppID/账号权限 | `wx66cd1cd31cf399f8` 已可管理（`get_user_appids` 可见） | 确认**复用旧号**还是新注册；确认管理员/开发者权限 |
| 名称/简称 | 新工程名「喵了个咪 · 四猫出击」；旧正式名「喵了个喵咪呀」（2026-10-27 改过，境内每年改名 ≤2 次） | **先定名**（查重/保护词/备案后不可改）；决定是否改名 |
| 主体 | 个人主体可做休闲消除；个人不能 IAP、不能文化互动/角色/牌类；企业可 IAP | 确认个人/个体户/企业 |
| 类目/适龄 | 休闲消除（具体三级类目以 MP 后台为准）；建议适龄 8+，需提交审核 | 确认类目、适龄、单机/联机、是否 IAA/IAP |
| 微信认证 | 个人约 30 元/次 + 年审（以后台为准）；IAA 备案/上线建议认证 | 确认并付费（本人操作） |
| 小游戏备案 | IAA 无内购**必须**；平台 1–2 + 主管部门 10–20 工作日；需《著作权自我声明》《代备案授权书》《单机承诺函》等 | 提供主体/负责人/省份/签字/人脸/短信等 |
| 小程序备案（ICP） | 强制；约 10–30 工作日；建议尽早并行 | 同上；发布前完成 |
| 版号/软著 | IAA 无内购不需版号；纯中文名暂不强制软著；IAP 必须版号 + 软著（仅企业/个体户） | 确认变现模式；若有软著/版号/商标请提供 |
| 隐私政策/用户隐私保护指引 | 当前单机、未处理用户信息；正式版只持久化音效开关；无网络/登录/广告/分享/云存档 | 确认单机承诺；按后台填写隐私指引；若后续接广告/云存档/排行/登录需重新评估 |
| 游戏名称/图标/简介/截图 | 图标、9 张左右真机截图、简介/内容介绍/自审报告草案见 [release-assets-and-copy-drafts.md](release-assets-and-copy-drafts.md) | 确认名称与文案；提供/确认图标（当前无正式图标）；真机拍摄备案截图（同设备同版本，含胶囊菜单露名称、玩法首图含健康忠告+适龄+名称） |
| 苹果开发者账号邮箱 | 提审必填（可填邮箱） | 提供 |
| 客服/投诉邮箱、省份 | 备案/提审需要 | 提供 |
| 审核通过后发布 | 审核通过后需在 MP 后台**手动发布**；可灰度/分阶段；发布后最晚 24h 全量 | 用户确认发布 |
| 回滚/更新 | 后台保留最近 5 个版本；`wx.getUpdateManager` 已接 | 用户操作 |

详细法规与待确认清单见 [compliance-and-release.md](compliance-and-release.md)、[materials-request.md](materials-request.md)。

## 7. 调试功能与正式版处理

当前功能：自由试玩、招式预览、慢放（`½`）、连播、换棋盘、限步闯关、静音。它们**是玩家功能**，不是隐藏测试入口，保留不删。正式提审前建议：

- 文案产品化：自由试玩→「自由模式」；招式预览→「招式图鉴/练习」；慢放→「慢速演示」；连播→「连续演示」；写进简介/内容介绍。
- 开发/诊断能力与玩家功能分离：提审/发布构建（`release:wechat`）在构建期把 `Diagnostics` 编译为 no-op，并受 `DIAGNOSTICS_BUILD` 门禁，不暴露 `inspect/debug/key/__MIMI__`、不轮询命令，与 `envVersion` 无关；不提供隐藏调试面板/入口；详见 [build-variants.md](build-variants.md) 与 [debug-features-release-plan.md](debug-features-release-plan.md)。
- 不自动播放 BGM/视频；连播由玩家点击启动；退出/切后台即停；不给予奖励/广告收益/解锁。
- 诊断通道实现/关键字符串已从提审构建的 `Diagnostics` 模块移除；`Game.ts` 的 `inspect/debug/key/currentAttack` 在提审构建由构建期 `DIAGNOSTICS_BUILD=false` 直接不返回（浏览器测试与开发构建仍保留这些接口源码）。静态审计（`test:build:release`）禁止提审包出现 `__MIMI__`、`mimi.cmd`、`mimi.cmdResult`、`mimi.diag`、`mimi.trace`、`mimi.errors`。如需连 `Game.ts` 源码中的调试方法也完全从包体剔除，可另开任务做更大重构。

## 8. 游戏内标题 / 健康忠告 / 适龄提示（2026-12-16 已实装独立启动页）

- 用户已选定 A 方案「奶油棋盘」并定稿；主线/微信冷启动现在先进入独立启动页（`assets/art/launch/LaunchView.prefab` + 7 张分层图），含注册名「喵了个喵咪呀」艺术字标题、健康游戏忠告全文、官方 CADPA 8+ 标识和「开始游戏」木牌；点开始只进入现有小院。实现、素材来源与证据见 [启动页说明](../ui/launch-board.md)、[证据目录](evidence/launch-board-2026-12-16/README.md)。
- **发布前待核**：8+ 弹窗正文在 `LaunchCopy.rating` 中为 `approved: false` 的待核配置（轻度休闲消除/适合 8 周岁及以上/健康游戏建议），未获平台或用户最终核准；提审前必须替换为确认文案并复核，不复述过审状态、时长、付费或未接入能力。微信平台自带的启动页/适龄展示仍按平台设置保留。
- 备案首图/名称仍需真机实拍并保证与 MP 注册名、图标、实际玩法一致；8+ 需在 MP 提交审核通过。游戏内只显示注册名「喵了个喵咪呀」，不显示工程旧名、版本号、备案号、软著号、版号或额外入口。
- 图标：当前无正式游戏图标；提审前需按 [release-assets-and-copy-drafts.md](release-assets-and-copy-drafts.md) 规格制作并确认。

## 9. 版本、更新与回滚

- 版本号：`npm run version:patch|minor|major`（同步 `package.json`/lock）；`npm run upload:experience -- --version x.y.z` 可覆盖。建议首版 `1.0.0` 或延续旧线 `0.2.0`（待用户确认）。
- 构建产物/日志/报告保留在 `outputs/Mimi/`；`build/wechatgame` 可重建。
- 更新：微信客户端自动更新 + `wx.getUpdateManager()`；`onUpdateReady` 时避开后台、暂停、攻击和连播，空闲时弹窗让玩家选择立即更新/稍后；不强制重启。审核通过后可在后台回退最近 5 个版本；回滚后重新上传对应构建即可。
- 资源缓存：当前 `md5Cache:false`；如后续启用需同步调整 `optimize-art.cjs` 的 native 路径映射与缓存策略。

## 10. 复现与故障排查

| 现象 | 处理 |
| --- | --- |
| `bad option: --project` | 清除环境变量 `ELECTRON_RUN_AS_NODE`（构建脚本已处理） |
| 构建 8 秒结束但无 `subpackages/art` | 检查 `assets/art.meta` 是否带 BOM/被重置为 `{}`；检查 `settings/v2/packages/builder.json` 与构建日志 `Num of bundles`/`Invalid Bundle config ID` |
| 构建时删不掉 `build/wechatgame` | 先关闭微信开发者工具项目窗口（`wechatide ... close_project_window`），再重跑 |
| 浏览器正常、微信里所有消除/攻击失效 | 检查 `Board.ts` 是否又把 Set 展开写成 `[...s]`（Babel 会编译为 `[].concat`）；`npm run test:build` 有守卫 |
| 微信里中文变系统字体/方块 | 检查 `build/wechatgame/fonts/mimi.ttf` 与两份 OFL 文件；`mimi.diag.font` 是否含 `MimiRoundedSubset`；新增文案重跑子集脚本 |
| 手机顶部被胶囊遮挡 | 检查 `Layout.ts` 与 `mimi.diag.layout`：`content.top` 应 ≥ `capsule.bottom+4`；Android 需确认 `screenTop` |
| 提审构建误用了体验包/仍有诊断 | 确认构建命令是 `npm run release:wechat`，产物是 **`build/wechatgame-release`**；重跑 `npm run test:build:release` 和 `npm run test:wechat:release`（检查构建标记 `build/wechatgame-release.buildinfo.json`） |
| 源码变体被手改乱 | 运行 `npm run variant:show` 查看；用 `npm run variant:dev` 恢复开发源；只改 `tools/variants/` |
| 模拟器自动化超时/黑屏 | 冷启动需 20–30 秒；等加载完成后再 `automation_*`；`wechatide` 改参数通过环境变量传避免 cmd 引号问题 |
| 素材替换后体积没降 | 确认在 Cocos 构建后运行 `optimize-art.cjs`；`npm run art:verify` 看是否为 B 版本；源图不会变 |
| 真机帧率低 | 看 `mimi.diag.perf`（trial/develop）；按 [performance-report.md](performance-report.md) 的降级顺序处理（30fps、1.5x/1x、阴影/光晕） |

## 11. 本轮未做的事项（明确）

- 未做正式提审、公开发布、微信认证、备案、付费；未接广告/登录/云存档/分享/排行榜/IAP（按“先评估、保持模块化、不擅自增加商业化玩法”）。
- 未制作正式游戏图标、正式名称定稿、备案用 9 张真机截图、自审报告定稿；草案见 `release-assets-and-copy-drafts.md`。
- 未在真机验证性能/音频/切后台/不同比例；需要用户扫码配合。
- 已新增独立启动页（游戏名/健康忠告/官方 8+ 标识）、完成首页占位清理，并实装构建期发布开关/诊断隔离（开发/体验与提审/发布双变体，见 [build-variants.md](build-variants.md)）；8+ 弹窗说明正文、正式图标、真机截图仍在后续任务（见 §8 与发布外壳计划）。
- 未启用 `--with-pic-jpg`（可再省 1.7 MiB，需改扩展名/fmt；当前 art 11.44 MiB、总包 20.54 MiB，均低于预算）。
- 未升级到 C95 4:4:4 压缩（需加载器合成，约 +2.8 MiB 换取更优软发光边缘；当前 B 肉眼无可见差异）。
- 未做 1.5x/2x 画布默认（真机数据不足；1x 更稳）。
