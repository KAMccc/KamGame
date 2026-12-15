# 喵了个咪 · 四猫出击

本目录是「喵了个咪 · 四猫出击」的 **Cocos Creator 3.8.8 + TypeScript** 工程，目标平台为**微信小游戏**，同时保留浏览器离线试玩与快速开发预览。

> 交接/后续开发先读：[docs/wechat/migration-handoff.md](docs/wechat/migration-handoff.md)（迁移完成内容、架构、边界与开发约定）与 [AGENTS.md](AGENTS.md)。

点击至少两枚相邻的同种猫咪，所选猫咪出场，按 2–3、4–5、6–7、8–9、10+ 五档施放招式。保留自由试玩、限步闯关、换棋盘、招式预览、慢放和随机待机。四只猫（橘猫、暹罗猫、奶牛猫、布偶猫）共 20 套攻击动画与全屏终极攻击。

## 快速入口

| 用途 | 命令 / 位置 |
| --- | --- |
| 浏览器离线试玩 | `npm run preview` 后打开 [preview/FourPaws.html](preview/FourPaws.html)（已随仓库保留构建产物） |
| 一键浏览器测试 | `npm test` |
| 微信小游戏构建 | `npm run build:wechat` → `build/wechatgame` |
| 打开微信开发者工具模拟器 | `npm run open:wechat` |
| 微信模拟器自动化回归 | `npm run test:wechat` |
| 手机预览（推送/二维码） | `npm run preview:phone` / `npm run preview:qr` |
| 上传开发体验版 | `npm run upload:experience`（需用户确认） |
| 完整发布前构建+审计 | `npm run release:wechat` |
| 版本号管理 | `npm run version:show` / `version:patch` / `version:minor` / `version:major` |

首次检出后在本目录运行 `npm ci`（Node 24，依赖锁定在 `package-lock.json`）。浏览器测试需要本机 Chrome 或 Edge，也可用 `CHROME_PATH` 指定 Chromium。

## 当前交付状态（2026-12-14）

- **Cocos Creator 3.8.8** 已从官方渠道安装到 `E:\CocosCreator\3.8.8`；工程可被 Creator 3.8.8 导入，CLI `--build` 构建成功（约 18–40 秒）。
- **微信开发者工具 2.02.2608070**（`E:\Tencent\微信web开发者工具`）已登录并打开工程；使用基础库 3.18.2，iPhone 12/13 390×844 模拟器。
- **微信构建**：`wechatgame` 2D 裁剪引擎（`cocos-js` 1.28 MiB）+ `art` 微信分包 + 子集字体。当前体积：**主包 1.83 MiB（≤4 MiB）、art 分包 8.30 MiB、总包 10.13 MiB（≤30 MiB）**。
- **微信模拟器实测**：四只猫切换、20 套攻击（真实触摸）、伤害与命中同步、随机待机/打断、暂停/恢复、静音与本地持久化、安全区/胶囊避让、中文字体、WebAudio 均通过；详见 [docs/wechat/wechat-test-report.md](docs/wechat/wechat-test-report.md)。
- **浏览器回归**：`npm test` 全部通过；与归档原版逐像素对比 `npm run test:archive` 29/29 命中；布局测试 8 种机型比例通过。
- **开发体验版**：**0.2.0 已上传成功**（2026-12-15 10:30，管理员已确认；微信开发者工具回执 `execution_success`，回执文件 `E:\KamGame\outputs\Mimi\upload\upload-0.2.0.json`）。手机预览已推送到开发者微信；预览二维码 `E:\KamGame\outputs\Mimi\preview\mimi-preview-qr.png`（约 25 分钟有效，过期用 `npm run preview:qr` 重生成）。
- **真机性能/体验**：待用户扫码/打开体验版后在手机上确认并反馈；本轮未取得真实手机性能数据，报告未虚构（见 [docs/wechat/performance-report.md](docs/wechat/performance-report.md)）。
- **尚未执行**：正式提审、公开发布、微信认证、账号主体/备案/付费操作；需要用户确认与提供资料，见 [docs/wechat/materials-request.md](docs/wechat/materials-request.md) 与 [docs/wechat/release-runbook.md](docs/wechat/release-runbook.md)。
- **AppID**：当前沿用旧工程的小游戏 AppID `wx66cd1cd31cf399f8`（旧名「喵了个喵咪呀」）；新名称/是否改名需用户拍板。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| [FourPaws.ts](assets/scripts/FourPaws.ts) | Cocos 组件：加载 `art` 分包、离屏 Canvas 2D→动态纹理、安全区布局、触摸、生命周期、音频、诊断桥 |
| [Game.ts](assets/scripts/Game.ts) | 对局状态、出场、预览、命中结算、界面与 Canvas 2D 绘制顺序 |
| [Board.ts](assets/scripts/Board.ts) · [Catalog.ts](assets/scripts/Catalog.ts) | 6×6 连通块/掉落/随机种子/档位伤害；四猫 20 招名称、命中时刻与总时长 |
| [SunAndMoon.ts](assets/scripts/SunAndMoon.ts) · [BallAndBear.ts](assets/scripts/BallAndBear.ts) | 四猫动作与特效、全屏终极、随机待机 |
| [Tail.ts](assets/scripts/Tail.ts) · [Drawing.ts](assets/scripts/Drawing.ts) | 尾巴分段/裁切/摆动；路径遮罩与兼容绘制（微信端强制回退 Path2D） |
| [Platform.ts](assets/scripts/Platform.ts) · [Layout.ts](assets/scripts/Layout.ts) · [Perf.ts](assets/scripts/Perf.ts) | 微信适配（存储/日志/更新/隐私/生命周期/音频）、安全区与胶囊布局、帧耗时采样 |
| [Sound.ts](assets/scripts/Sound.ts) · [Art.ts](assets/scripts/Art.ts) | WebAudio 合成音效；21 张素材 key |
| [assets/art/](assets/art/) | 21 张原始运行 PNG（保持原尺寸与坐标；未把压缩版写回源素材） |
| [art.meta](assets/art.meta) | 文件夹配置为 Asset Bundle `art`，微信目标使用小游戏分包配置 `auto_art_subpackage` |
| [settings/v2/packages/engine.json](settings/v2/packages/engine.json) | 2D 引擎裁剪（base/gfx-webgl/2d/ui/affine-transform/custom-pipeline） |
| [settings/v2/packages/builder.json](settings/v2/packages/builder.json) | Bundle 配置模板 `auto_art_subpackage`（wechatgame → subpackage） |
| [config/wechatgame.build.json](config/wechatgame.build.json) | 微信构建配置（AppID、竖屏、release、无 Cocos 插屏、md5Cache 关闭） |
| [assets-wechat/](assets-wechat/) | 微信构建后处理产物：`art/`（B 方案优化 PNG）、`fonts/`（LXGW WenKai 子集与 OFL 许可、字体工具） |
| [tools/](tools/) | 预览/构建/优化/审计/微信自动化/版本号脚本 |
| [tests/](tests/) | 浏览器回归、布局、场景静态、归档对比、微信构建审计、模拟器回归 |
| [docs/wechat/](docs/wechat/) | 合规与提审、构建笔记、运行时审计、素材流水线、性能、测试证据、发布手册 |

## 微信小游戏架构

```
Game.ts（共用核心，纯 Canvas 2D 渲染）
   ↕ 每帧 render（520×1024；微信 1x，浏览器 2x）
FourPaws.ts（Cocos 组件）
   ├─ 离屏 Canvas 2D → Texture2D.uploadData → 单 Sprite 全屏
   ├─ art 分包（assetManager.loadBundle('art', …) → bundle.load(key, ImageAsset)）
   ├─ 安全区/胶囊布局：520×1024 内容整体 fit 到 safe area，顶部避开胶囊
   ├─ LXGW WenKai 子集字体：wx.loadFont('fonts/mimi.ttf')，失败回退系统 KaiTi/雅黑
   └─ Platform.ts：wx.onShow/onHide/音频中断、WebAudio、本地存储、异常日志、更新、隐私钩子
```

- 浏览器试玩与微信构建共用 `Game.ts` 等核心脚本；浏览器预览工具 `tools/preview.cjs` 不经过 Cocos，便于 `tests/compare-archive.cjs` 逐像素复核。
- 原始素材保留在 `assets/art`；`build:wechat` 在 Cocos 构建后调用 `tools/optimize-art.cjs`，用 `assets-wechat/art` 的 pngquant 版本替换 `subpackages/art/native/<uuid>.png`，源图不变。
- **为什么继续用 Canvas 2D + 动态纹理**：微信模拟器 20 招全部 57–58 FPS（桌面宿主），浏览器 60 FPS；未发现必须推翻现有动画系统的实测瓶颈。真机仍需确认；1x/1.5x/2x 带宽与降级方案见性能报告。
- 微信发布构建（`envVersion=release`）不暴露 `inspect/debug/key/__MIMI__`，也不轮询测试命令；开发/体验环境启用诊断桥供自动化与真机排查。

## 验证

```sh
npm test                 # 类型检查 + 浏览器预览 + 触摸/20招/待机/场景/布局回归
npm run test:archive     # 与归档原版逐像素复核 29 帧（需要本地 archive）
npm run test:build       # 微信构建产物审计（体积/分包/配置/字体/Set-spread 守卫）
npm run test:wechat      # 微信开发者工具模拟器自动化回归（需要登录并已构建）
npm run test:all         # 以上三组（不含归档对比）
```

测试截图、报告与构建日志保留在 `E:\KamGame\outputs\Mimi\`（不提交 Git）：`wechat-test/`、`logs/`、`reports/`；关键证据也归档在 [docs/wechat/evidence/](docs/wechat/evidence/)。

## 微信构建与发布

完整步骤、上线前检查、体验版上传、提审/发布与回滚见 [docs/wechat/release-runbook.md](docs/wechat/release-runbook.md)。

- 构建：`npm run build:wechat`；产物 `build/wechatgame`（`project.config.json` 使用 `wx66cd1cd31cf399f8`，`game.json` 声明 `art` 分包）。
- 本机登录：`wechatide -c DeepSeek login --type window`（登录态过期时）。
- 体验版上传：`npm run upload:experience`（上传后需在开发者工具/手机确认；正式提审与公开发布须先征得用户同意）。
- 发布资料、类目/主体/备案/版号/隐私要求与需用户确认项见 [docs/wechat/compliance-and-release.md](docs/wechat/compliance-and-release.md)、[docs/wechat/materials-request.md](docs/wechat/materials-request.md)、[docs/wechat/release-assets-and-copy-drafts.md](docs/wechat/release-assets-and-copy-drafts.md)。

## 许可与第三方

- 运行图片：来自已确认试玩版，原图保留在 `assets/art/`；压缩版由 `tools/optimize-art.py` 生成。
- 字体：`assets-wechat/fonts/mimi-kai-medium-subset.ttf` 来自 LXGW WenKai Medium（OFL 1.1），许可随包复制到 `fonts/OFL-LXGWWenKai.txt`；备选 TangYuan/ZCOOL 许可也在 `assets-wechat/fonts/`。
- 引擎：Cocos Creator 3.8.8 内置引擎，按 Cocos 许可使用。
