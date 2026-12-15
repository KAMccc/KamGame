# 性能实测与评估报告（Canvas 2D + 动态纹理）

更新：2026-12-14。数据严格区分三层：**桌面浏览器**、**微信开发者工具模拟器**、**真实手机**。真实手机数据目前**尚未采集**（需用户扫码体验后配合），本报告不虚构任何手机数据。

## 1. 结论摘要

- **继续保留现有 Canvas 2D + 动态纹理方案**，本轮未发现必须迁移到 Cocos 原生 Sprite/Mesh/Shader/粒子系统的实测瓶颈。最终是否迁移应依据真机数据。
- 桌面浏览器：1x/2x 下四猫全部 20 招（含 4 个 10+ 全屏终极）rAF 稳定 16.67ms，JS 渲染均值约 0.9ms、最大约 23.6ms（单帧冷启动抖动），60 FPS。
- 微信开发者工具模拟器（390×844、基础库 3.18.2、Windows 桌面宿主）：20 招全部 **57–58 FPS**，平均帧间隔 **17.24–17.40 ms**，`render` 0.53–0.77 ms，`uploadData` 0.21–0.33 ms，最大帧 19–22 ms，20 招均 **0 次 >33.4ms 长帧**；四猫 10+ 终极正常显示、无黑屏/特效丢失。
- 当前微信端默认 **1x 画布（520×1024，每帧 2.13 MB 纹理上传）**。模拟器与桌面数据不能代表手机：**真机 FPS/上传耗时/内存/发热必须用体验版或预览在 iOS/Android 上确认**。
- 若真机出现瓶颈，按降级顺序：① 暂停/切后台停止上传（切后台已停）→ ② `30 fps` 限帧 → ③ 预渲染光晕/减少 `shadowBlur` → ④ 仅高-end 机尝试 1.25×/1.5×（不建议 2×@60）。不先做脏区（`Texture2D` 只能整图上传，`getImageData` 更慢）。
- 若真机画质偏软（高 DPR 手机 1x 被放大）：可评估 1.5× 画布（4.79 MB/帧）并在中低端回退 1×；需先拿到真机帧耗时。

## 2. 测试环境与口径

| 层 | 环境 | 说明 |
| --- | --- | --- |
| 桌面浏览器 | Windows + Chrome headless，NVIDIA RTX 5060 Ti；基准由 runtime-researcher 采集 | 只代表桌面/复杂度基线，**不能外推手机** |
| 微信开发者工具模拟器 | 微信开发者工具 2.02.2608070，基础库 3.18.2，机型 iPhone 12/13 (Pro) 390×844 DPR=3，Windows 桌面宿主；`envVersion=develop` | 模拟器运行在桌面 CPU/GPU 上，**不是真机**；启动时间含工具编译，不能当真实冷启动 |
| 真实手机 | iOS/Android 各至少一台，体验版/预览 | **待用户扫码验证**，见 §6 |

指标定义：
- `frameMs`：相邻 `update` 之间的实际墙钟间隔（`nowMs`），不是 Cocos `dt`；`p95`/`max` 取最近 240 帧窗口。
- `renderMs`：`game.render()`（Canvas 2D 绘制）耗时；`uploadMs`：`texture.uploadData(canvas)` 耗时；`tickMs`：游戏状态推进。
- 模拟器数据来自 `tools/wechat-test.cjs` 诊断桥（`mimi.diag.perf`）；浏览器数据来自 `docs/wechat/evidence/browser-render-bench.json` 与 `canvas-op-counts.json`。

## 3. 桌面浏览器数据

来源：`docs/wechat/evidence/browser-render-bench.json`（1x/2x）、`canvas-op-counts.json`。

- rAF：待机/预览/四猫终极均 60 FPS（平均间隔 16.67 ms；待机 120 帧中 1 帧 33.3ms）。
- 四猫 10+ 终极 JS 渲染耗时（1x）：
  - 橘猫 大橘压顶：均值 0.90 ms，p95 1.20 ms，max 1.4 ms；
  - 暹罗猫 星河神爪：均值 0.90 ms，p95 1.30 ms，max 1.8 ms；
  - 奶牛猫 超级世界波：均值 0.90 ms，p95 1.20 ms，max 5.3 ms；
  - 布偶猫 巨熊抱抱：均值 0.94 ms，p95 1.20 ms，max 5.2 ms。
- Canvas 2D 调用量（每帧）：待机约 312 次；10+ 终极峰值在 native Path2D 下暹罗约 3,736 次（含 71 个渐变、127 次 stroke），橘猫约 1,649，奶牛/布偶约 1,500；强制绝对路径回退后调用次数更高（如暹罗约 4,300+），但桌面耗时仍在 1 ms 级。
- 注：浏览器预览使用 1040×2048（2x）画布；1x/2x 在桌面均 60 FPS。**桌面 GPU/CPU 远强于手机，仅用于确认算法复杂度与浏览器基线。**

## 4. 微信开发者工具模拟器数据

来源：`tools/wechat-test.cjs` 报告 `outputs/Mimi/wechat-test/report-latest.json`（当前轮）与历史轮次；截图 `outputs/Mimi/wechat-test/screens/`、归档副本 `docs/wechat/evidence/wechat-sim/`。

- 画布：`520×1024`（1x，`renderScale=1`）；每帧纹理上传 2.13 MB；`avgDt` 与实测帧间隔一致（~17.3 ms），说明 Cocos 帧循环与显示同步正常。
- 启动：从四猫组件 `start()` 到可交互约 **1.0 s**（`bootMs≈1014ms`，不含引擎初始化与 art 分包下载；模拟器冷启动还含工具编译，不能当真实冷启动）。加载页显示 art 分包下载进度。
- 20 招（真实触摸触发，重置性能窗口后采集）：

| 指标（20 招范围） | 值 |
| --- | --- |
| FPS | 57–58 |
| 平均帧间隔 | 17.24–17.40 ms |
| p95 帧间隔 | 18–19 ms |
| 最大帧间隔 | 19–22 ms（最终轮最差：星河神爪 21ms；历史轮最大 22ms；首帧/工具抖动除外） |
| `tick` | 0.00–0.02 ms |
| `render` | 0.53–0.77 ms |
| `uploadData` | 0.21–0.33 ms |
| >20ms 慢帧 | 0–1 次/窗口 |
| >33.4ms 长帧 | 0 |
| 10+ 终极 | 4 个全部正常播放（无黑屏/特效丢失；四张实拍见 `evidence/wechat-sim/02–05`），技能期间 FPS 57–58、max ≤22ms |

> 模拟器运行在 Windows 桌面宿主上；`uploadData` 0.2–0.3 ms 不代表手机 GPU/驱动成本。真机若 `uploadMs` 达 5–10ms 或 `renderMs` 达 10–20ms，仍可能掉到 30–45 FPS。**真机数据是下一步，不可用上表代替。**

- 内存：模拟器未采集可靠 RSS；21 张源 PNG 解码后约 80 MiB（runtime-researcher 估算，PNG 压缩不降低解码内存）+ 2.1 MiB 画布 + 2.1 MiB 纹理 + 引擎/场景。低端机需在真机观察内存与 `onMemoryWarning`（已接 `wx.triggerGC` 与日志）。
- 音频：首次触摸后 `wx.createWebAudioContext()` 创建成功、`state=running`、未禁用；无法在模拟器验证实际听感/iOS 静音开关/中断恢复。
- 错误：20 招 + 待机 + 暂停 + 静音全流程 `mimi.errors` 为空，模拟器 console 无 error 行。

## 5. 带宽/分辨率权衡（1x vs 1.5x vs 2x）

RGBA 整图上传量（每帧）：

| 画布 | 像素 | 每帧字节 | 60 FPS 带宽 | 30 FPS 带宽 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 1x 520×1024 | 0.53 M | 2.13 MB | 127.8 MB/s | 63.9 MB/s | **当前默认**；高 DPR 手机会被放大，可能偏软 |
| 1.5x 780×1536 | 1.20 M | 4.79 MB | 287.5 MB/s | 143.8 MB/s | 可视清晰度折中；需真机验证 `uploadMs`/`renderMs` |
| 2x 1040×2048 | 2.13 M | 8.52 MB | 511.2 MB/s | 255.6 MB/s | 浏览器预览画质；手机不建议默认 60fps |

- `Texture2D` 只能整图上传；Canvas 2D 回读（`getImageData`）更慢，本轮不做脏区/局部分块。
- 暂停/结束/切后台：`onHide` 直接跳过 tick+render+upload；攻击结束/暂停时仍每帧上传（状态不变时可进一步跳过，属可选项）。
- **决策**：首版微信 1x，优先保证 60 FPS 与低端兼容；真机若确认清晰度不足且帧耗时有余量，再评估 1.5x 或按设备分档（`wx.getDeviceBenchmarkInfo`/`benchmarkLevel`）。改 `FourPaws.ts` 的 `WECHAT_RENDER_SCALE` 即可切换并重跑本报告流程；不要在缺少真机数据时默认 2x。

## 6. 真机验证方案（待用户配合）

1. 上传体验版（`npm run upload:experience`）或生成预览（`npm run preview:phone` / `npm run preview:qr`），用户在 iOS/Android 各一台真机打开。
2. 体验版 `envVersion=trial`、开发版 `develop` 会写诊断：`wx.getStorageSync('mimi.diag')` 含 `bootMs/renderScale/layout/perf/audio/state/errors`；在微信开发者工具「真机调试」或 vConsole 中可读取；也可通过 `__MIMI__.perf()/info()/state()` 读取。
3. 必测场景：四猫 10+ 终极（橘@~1533ms、暹罗@~1567ms、奶牛@~1567ms、布偶@~283ms 命中峰值）、待机 3.5s 后 `shadowBlur` 高亮、四猫随机待机、切后台/来电/静音、连续多局。
4. 记录：机型/系统/微信版本/基础库/是否高性能模式；FPS、平均/最大帧间隔、`renderMs`、`uploadMs`、内存告警、发热/耗电、观感清晰度。
5. 将真实数据补入本节并据此决定是否启用 30fps/1.5x/预渲染光晕等优化；真机未测前不声称达到「主流 60 / 低端 30」。

## 7. 已识别的性能风险与备选优化（按优先级）

| 风险 | 现状/证据 | 触发后的优化（不改变玩法/视觉） |
| --- | --- | --- |
| 高 DPR 手机 1x 偏软 | 1x 520 宽放大到 ~1080 物理像素 | 1.5x 画布（+2.25× 像素/带宽）；中低端回退 1x；先测真机 |
| 每帧整图纹理上传 | 2.13 MB/帧@1x；模拟器 0.25ms，真机未知 | 暂停/结束停止上传；必要时 30fps；1.5x 需评估；不做 getImageData 脏区 |
| 10+ 全屏特效峰值 | 暹罗 10+ 约 3,736 Canvas 调用/帧（native）、回退更多；桌面 JS<1ms，模拟器 render 0.7ms | 真机若超预算：预渲染渐变/光晕、减少 shadowBlur、缓存静态笔触；不删特效 |
| 阴影/软发光 | 待机 3.5s 后 10–12 个 tile 用 `shadowBlur=18`；桌面/模拟器无异常 | 预渲染发光贴图替代实时 shadowBlur；真机实测后决定 |
| 路径回退调用量 | 微信端强制 Path2D 回退，调用次数约 2 倍 | 已在模拟器验证 57–58fps；真机若慢可选择性恢复原生 Path2D（需逐机型验证） |
| 内存 | 解码约 80 MiB + 画布/纹理/引擎；未真机测 | 低端机观察；按需加载/缩小超大图（embrace 1254→768 可省内存与包体）；`onMemoryWarning` 已触发 GC |
| 启动 | 主包 1.83 MiB + art 分包 8.3 MiB 首次下载/解码 | 已做分包+压缩；加载页显示进度；远程 CDN/C95 为后续选项；真机冷/热启动计时 |
| Babel Set-spread 类构建差异 | 曾导致微信端所有消除/攻击失效（浏览器正常） | `tests/wechat-build.cjs` 静态守卫 + `test:wechat` 20 招真实触摸回归；新增迭代/集合代码后必须跑微信测试 |

## 8. 数据文件索引

- `docs/wechat/evidence/browser-render-bench.json`、`canvas-op-counts.json`、`path2d-pixel-compare.json`、`fallback-attribution.json`、`roundrect-fallback-micro.json`、`hex-colors.json`（runtime-researcher）。
- `outputs/Mimi/wechat-test/report-latest.json` 与 `screens/`（本轮模拟器回归，含每招 perf、截图）。
- `outputs/Mimi/reports/build-latest.json`、`outputs/Mimi/logs/wechat-build-*.log`（构建与体积）。
- 归档副本：`docs/wechat/evidence/wechat-sim/`（关键截图/报告）。
