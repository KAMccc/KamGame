# 《喵了个咪》微信小游戏素材压缩与分包方案（asset-pipeline）

> 范围：21 张运行期图片（`assets/art/*.png`，原 `assets/resources/art/*.png`）的压缩、质量验证、post-build 集成、体积预算与风险。
> 最后更新：2026-12-14。所有数据均为本机实测（Cocos Creator 3.8.8 + Chrome 实际渲染 + Pillow/numpy 度量）；未做微信真机/开发者工具实测的项目已明确标注。
> 相关文档：`docs/wechat/cocos-wechat-build-notes.md`（Cocos 构建/分包机制）、`docs/wechat/wechat-runtime-notes.md`（运行时兼容）、`docs/wechat/compliance-and-release.md`（包体限制与提审）。

## 0. 结论（TL;DR）

**2026-12-15 维护更新**　修改源图后运行 `python tools/optimize-art.py --scheme B`。按源图、编码参数和压缩图哈希判断缓存，构建前核对源图与压缩图清单。默认不复用 experiments，只有显式指定 --prebuilt 才会使用实验结果，--force 总是重新编码。

**推荐方案 B：20 张 RGBA 图用 pngquant 256 色 PNG 替换构建产物 native（`subpackages/art/native/<uuid>.png`），`pic` 本次保留原图。零源码改动、零格式改动、零 config/meta 改动。**

| 项目 | 数值 |
|---|---:|
| 源素材（`assets/art`，21 张） | 28,866,639 B = **27.53 MiB** |
| 优化前构建 native（Cocos `fixAlphaTransparencyArtifacts` 重写后） | 40,032,345 B = **38.18 MiB** |
| **B 替换后 native**（20 pngquant PNG + `pic` 原图） | **8,702,555 B = 8.30 MiB** |
| art 分包（含 config/import/game.js） | **8.30 MiB** |
| 主包（引擎裁剪后实测） | **1.82 MiB**（本次副本；cocos-researcher 构建为 1.68 MiB，随构建略有差异） |
| 总包（主包 + art 分包） | **10.13 MiB / 30 MiB 上限** ✅ |
| 若后续加 `--with-pic-jpg`（`pic` 换 JPEG q95 4:4:4，含 fmt 补丁） | art **6.62 MiB**，总包约 **8.45 MiB** |
| 质量（实际游戏渲染帧，B + `pic` 原图，41 场景） | 1x 平均 PSNR 50.34 / 最低 41.84；SSIM 平均 0.99877 / 最低 0.99439；无场景 < 32 dB |
| 质量（B + `pic` JPEG q95 4:2:0 的最坏组合，41 场景） | 1x 平均 44.18 / 最低 41.84；2x 平均 44.05 / 最低 41.85；SSIM 最低 0.99225 |
| 肉眼结论（1x 520×1024 与 2x 1040×2048 实拍帧 + 2x 1:1 裁切） | **未见色带、色边、光晕或软发光损失**；差异集中在毛发/纹理的高频细节（diff×8 才可辨） |
| 唯一质量代价 | pngquant 同时量化 alpha（alpha 最大偏差 78–92/255；`finals` 中 alpha 1–15 的像素 61.5% 被归 0，透明覆盖 54.05%→56.20%）；实拍帧未观察到可见异常 |
| 可选品质升级 C（JPEG q95 4:4:4 + 无损 alpha mask，C-2 注入 + 加载器合成） | art **9.24 MiB**（C95 4:2:0 = 7.48 MiB）；alpha 精确；边缘 PSNR 45–58；帧指标 1x 平均 48.96 / 最低 46.19，SSIM 0.99845 / 0.99759；**需改加载器，未做真机验证，本次不启用** |
| 无损兜底 A（oxipng + `pic` JPEG） | art 19.99 MiB，总包约 21.8 MiB；零质量损失、零加载器改动，但下载重、启动慢，仅作兜底 |
| WebP | **本地包不可用**：官方《代码包》上传白名单不含 `webp`（见 §8）；仅可走远程 CDN，本次不做 |

复现命令：

```powershell
# 1) 生成 assets-wechat（B 默认；可选 all 生成 A/C）
python E:\KamGame\Mimi\tools\optimize-art.py --scheme all
# 2) 构建后替换（幂等；默认保留 pic 原图）
node E:\KamGame\Mimi\tools\optimize-art.cjs --build E:\KamGame\Mimi\build\wechatgame
# 3) 校验 build（sha/尺寸/alpha/渲染指标/预算 + 对比图）
node E:\KamGame\Mimi\tools\verify-art.cjs --build E:\KamGame\Mimi\build\wechatgame
```

产物：`E:\KamGame\Mimi\assets-wechat\art\`（B，供替换）、`art-c\`（C 备选）、`art-a\`（A 兜底）、`manifest*.json`。
证据：`docs/wechat/evidence/asset-pipeline/`（12 张最终并排图 + 4 张 2x 裁切 + 指标 JSON）与 `experiments/asset-compression/verify/`（全部 104 张帧对比图、2x 裁切、静态渲染对比、报告）。

---

## 1. 素材清单与使用方式（决定压缩策略）

游戏在 520×1024 逻辑画布上完全用 Canvas 2D `drawImage` 绘制，Cocos 侧只把图片当 raw `ImageAsset`/`HTMLImageElement` 加载（`FourPaws.loadImage` / `bundle.load(key, ImageAsset)`），**不经过 Cocos 纹理压缩、图集或 WebGL 采样**。因此：
- 格式只取决于文件本身能否被 `wx.createImage` 与 Canvas 2D 解码（本地包只允许 png/jpg/jpeg/gif/svg/bmp 等白名单后缀，见 §8）。
- 图片不是按 520×1024 贴图使用，而是以源码里的矩形裁切、锚点与缩放系数绘制（`Game.ts` 的 `poses/rects/frames/stars`、`SunAndMoon.ts` 的 `paintRects/sunRects`、`BallAndBear.ts` 的 `steps/stars/frames/brush`）。**任何改尺寸/裁边都会破坏这些硬编码坐标**，除非同步改源码；本方案不做。

按 alpha 覆盖与用途分类（详见 §4 逐图表）：

- **不透明（仅 `pic`）**：RGB 1536×1024，100% 不透明。用途：纸底背景（多段裁切）、棋盘两枚猫棋子（`tileRect`）、剪影猫姿态（`sprite()` 按路径 clip 整张 `pic`）、敌人、纸鱼肉垫。它是唯一可直接换 JPEG 的图。
- **硬边/实心角色（512 姿态、ball、icons 等）**：主体 alpha≈255，半透明像素 1–4%；`icons` 特殊：90% 像素 alpha 在 192–254（整张 ~99% 不透明插画），仅 0.1% 达 255。
- **软透明/发光/水彩（atlas、wash、ink、sunset、finals、ginger、parade、poses2、bear、embrace）**：主体内部 alpha≈252–253（~99% 不透明），但 5–30% 像素是 1–15 的极低 alpha（烟尘/水彩晕/光晕边缘）；`icon`/`finals`/`ginger`/`parade`/`poses2`/`wash`/`ink`/`sunset` 还有 35–90% 的 192–254 alpha。**这些图的半透明边缘/发光是透明度与色边最敏感的区域**，也是 JPEG+mask 和 pngquant 的主战场。
- **过采样最严重**：`icons`（每张 887×887 → 实际 34–78 逻辑像素，约 11× 过采样）、`embrace`（1254→275 逻辑，4.5×）、`finals`（最高约 0.85 逻辑/源像素）、`ginger/parade/poses2`（约 2–2.5×）、`bear`（最大 324 逻辑，2.7×）。`atlas/wash/sunset` 在终极攻击里被**放大**（如 wash `paint(4)` 最宽约 880 逻辑像素），不能降分辨率。

> 逐图尺寸、alpha 分布、实际渲染尺寸与用途见 §4 表；alpha 直方图在 `experiments/asset-compression/analysis/alpha-hist.json`，联系表 `analysis/contact-sheet.png`。

---

## 2. 为什么必须 post-build 替换

1. **Cocos 导入会重写 raw RGBA PNG**：`assets/art/*.png.meta` 的 `userData.fixAlphaTransparencyArtifacts` 默认为 `true`，导入时用邻色填充 alpha=0 像素的隐藏 RGB，导致构建 native 膨胀：源 27.53 MiB → **38.18 MiB**（`wash` 2.44→3.89 MiB、`atlas` 2.19→3.22 MiB、`ginger` 2.09→3.15 MiB）；`pic.png` 是 RGB，不膨胀。
   - 即使把优化后的 PNG 放进 `assets/art`，只要该字段为 `true`，构建时仍会被重新编码，前功尽弃。
   - 关闭该字段（或构建后替换）可绕过；post-build 替换**不需要改任何 `.meta`/config**，也避免了关闭 alpha 修复可能带来的渲染行为变化。
2. **art 已是独立微信分包**：`assets/art`（Asset Bundle `art`，`bundleConfigID: auto_art_subpackage`，wechatgame `compressionType: subpackage`）；构建产物为 `build/wechatgame/subpackages/art/{config.json, game.js, import/, native/}`，`game.json.subpackages=[{name:"art",root:"subpackages/art/"}]`。native 文件为 `native/<uuid前2位>/<完整uuid>.png`（UUID 与 `assets/art/<key>.png.meta` 一致）。
3. 因此工具按 `assets/art/<key>.png.meta` 的 `uuid` 动态定位 native 文件（不硬编码 UUID，也兼容旧构建的 `assets/resources` 布局与 `--root/--bundle-dir` 参数），在构建完成后直接替换字节。源图 `assets/art` 保持只读、不改动。

---

## 3. 方案矩阵与总体积（21 张合计）

全部实验在 `experiments/asset-compression/` 完成（`run_matrix.py` / `run_extra.py`），不覆盖源图。工具：pngquant 2.17.0、oxipng 9.1.5、libwebp cwebp 1.5.0、Pillow 12.3.0 + numpy；命令与耗时见 `results.json`（pngquant 全量约 13 s，oxipng -o max 约 24 s，cwebp q92 约 290 s）。

| 方案 | 说明 | 体积（21 张，含 pic） | 是否可包内落地 | 源码/配置改动 |
|---|---|---:|---|---|
| 原图 | 源 PNG | 27.53 MiB | — | — |
| 构建未优化 | Cocos 重写后的 native | 38.18 MiB | — | — |
| **B（推荐）** | 20×pngquant 65–90 + `pic` 原图 | **8.30 MiB**（native；art 8.30） | ✅ 白名单 PNG | **无** |
| B + pic JPEG q95 4:4:4 | 20×pngquant + `pic.jpg`（fmt 0→1） | **6.62 MiB**（art 6.62；总包 8.45 MiB） | ✅ png+jpg | `pic` 改扩展名 + import fmt 补丁（工具 `--with-pic-jpg`） |
| B（全 PNG 量化，含 pic quant） | 21×pngquant | 6.89 MiB | ✅ PNG | 无（当前工具未默认启用，可加；见 §5.5） |
| C95 4:4:4（品质升级） | 20×(JPEG q95 4:4:4 + 无损 alpha mask) + `pic.jpg` 4:4:4 | **9.24 MiB** | ✅ png+jpg | 需加载器合成 + mask 资源注入（C-2）或双文件源素材（C-1） |
| C95 4:2:0 | 同上，JPEG 4:2:0 | 7.48 MiB | ✅ | 同上；细节/色度不如 4:4:4 |
| C92 4:4:4 / C92 4:2:0 | JPEG q92 变体 | 7.54 / 6.22 MiB | ✅ | 同上 |
| A（无损兜底） | 20×oxipng -o max --alpha + `pic` JPEG q95 4:4:4 | **19.99 MiB**（A 全 PNG 无 pic JPEG = 21.44 MiB） | ✅ PNG/JPG | 无（pic 若保持 PNG 则零改动） |
| WebP q90/q92/q95 | cwebp lossy + 无损 alpha | 4.73 / 5.18 / 6.10 MiB | ❌ 本地包（白名单无 webp）；仅远程 CDN | 需 CDN/下载/缓存改造 |
| JPEG + mask（q92/q95，4:2:0） | 20×JPEG + mask；`pic` JPEG | 6.22 / 7.48 MiB | ✅ | 同 C（mask 需 alpha 通道） |
| JPEG + mask 4:4:4 | 20×JPEG 4:4:4 + mask | 7.54 / 9.24 MiB | ✅ | 同 C |

其它实测数字：
- pngquant 高质档 `--quality=80-98` 在 6 张图（atlas、finals、hug、ink、push、wash）失败（质量不足）；65–90 档全部成功；所有档实际都使用 256 色。`--quality=0-100` 与 65–90 输出相同字节。
- WebP 无损（仅参考）：逐图可编码，但包内不可用；cwebp lossless 命令在 `results.json` 中记录失败（`-z 9 -m 6` 组合参数问题），未纳入方案。
- `embrace` 降分辨率收益：1254→768 无损 PNG 704 KB（省约 1.0 MiB）、→640 497 KB（省 1.2 MiB）；C95 4:4:4 下 768/640 为 245/179 KB（仅省 0.15–0.25 MiB）。2x 下 768 仍为 1.4× 过采样，肉眼无明显差异，但 1x/2x 均无收益的结论不成立（2x 会略软），且 B 下仅省 0.27 MiB → **不做**。
- `icons` 降分辨率（需改 `tile()` 的 4 个内缩常量 11/19/25/28）：887→444 无损 PNG 568 KB（省 1.6 MiB）、→256 195 KB（省 2.0 MiB）；B/C 下仅省 0.38–0.47 MiB；涉及坐标改动 → **不做**，仅留数据。

---

## 4. 逐图数据（原图 / 构建膨胀 / B / C95 4:4:4 / A + 质量）

- 「B 输出（默认集成）」= 20 张 pngquant PNG 的实际替换字节；`pic` 行为原图（2,468,130 B）。
- 「C95 4:4:4」= JPEG q95 4:4:4 + RGBA alpha mask，`pic` 为 JPEG q95 4:4:4。
- 「A 无损」= oxipng -o max --alpha PNG；`pic` 为 JPEG q95 4:4:4。
- 「B 1x/2x 最差 PSNR/SSIM」= 对源码中代表性渲染区域（见 §5.1）按 1x/2x 渲染、在亮/暗背景合成后与原图比较的最差规格/背景；「边缘 PSNR 最小」= alpha∈(0,250) 的边缘像素在合成图上的最小 PSNR。
- alpha 最大偏差 = B（pngquant）输出与源 alpha 通道的最大绝对差；C/A 为 0（精确）。

| 素材 | 尺寸 | 原 PNG | 构建 native（未优化，膨胀后） | B 输出（默认集成） | C95 4:4:4 | A 无损 | alpha 透明/半透明/不透明 | alpha 最大偏差 | B 1x 最差 PSNR/SSIM | B 2x 最差 PSNR/SSIM | 边缘 PSNR 最小 | 用途 |
|---|---:|---:|---:|---:|---:|---:|---|---:|---|---|---:|---|
| atlas | 1536×1024 | 2,298,734 | 3,380,020 | 430,478 | 667,549 | 1,431,425 | 61.8/38.2/0.0% | 78 | 39.77 / 0.9919 | 39.76 / 0.9874 | 37.5 | 星河神爪/鱼/肉垫大图；全屏终极 magic(1..5)，最大约 640 逻辑像素 |
| ball | 256×256 | 83,383 | 126,088 | 27,329 | 41,430 | 77,552 | 32.8/3.1/64.1% | 39 | 39.87 / 0.9880 | 39.87 / 0.9857 | 33.2 | 喵喵发球/扣杀/世界波；终极可放大到约 370 逻辑像素 |
| bat | 512×512 | 218,308 | 285,151 | 67,546 | 131,391 | 207,605 | 62.9/2.0/35.1% | 74 | 48.72 / 0.9997 | 45.18 / 0.9988 | 38.2 | 奶牛猫 攻击/待机姿态（512 帧） |
| bear | 1774×887 | 1,659,623 | 2,174,560 | 571,370 | 624,933 | 1,518,727 | 54.4/45.6/0.0% | 92 | 50.61 / 0.9996 | 47.86 / 0.9987 | 39.8 | 布偶猫 熊熊飞扑/巨熊抱抱；最大约 324 逻辑像素 |
| down | 512×512 | 199,417 | 254,598 | 60,182 | 118,394 | 188,050 | 65.7/1.8/32.4% | 64 | 49.27 / 0.9997 | 45.63 / 0.9988 | 37.9 | 奶牛猫/布偶猫 姿态帧 |
| embrace | 1254×1254 | 1,868,051 | 2,463,477 | 510,393 | 664,104 | 1,706,654 | 50.5/49.5/0.0% | 67 | 48.19 / 0.9996 | 46.06 / 0.9991 | 38.2 | 巨熊抱抱 拥抱大图；1254→约 275 逻辑像素（4.5× 过采样） |
| finals | 1254×1254 | 1,904,993 | 2,391,732 | 470,285 | 837,254 | 1,763,587 | 54.1/45.9/0.0% | 52 | 40.57 / 0.9948 | 39.25 / 0.9884 | 34.7 | 猫/熊 合击大图：超级世界波/巨熊抱抱等；最大约 516 逻辑像素 |
| ginger | 1536×1024 | 2,187,608 | 3,302,884 | 448,861 | 588,398 | 1,307,058 | 64.2/35.8/0.0% | 75 | 45.88 / 0.9993 | 42.42 / 0.9971 | 37.9 | 橘猫 5 招与待机（6 帧，约 200–250 逻辑像素） |
| hop | 512×512 | 225,602 | 278,759 | 70,125 | 125,161 | 211,217 | 63.4/36.2/0.4% | 48 | 50.04 / 0.9997 | 46.21 / 0.9989 | 38.2 | 奶牛猫/布偶猫 姿态帧 |
| hug | 512×512 | 215,537 | 280,606 | 59,846 | 110,848 | 202,909 | 65.5/1.7/32.8% | 46 | 46.55 / 0.9995 | 42.71 / 0.9979 | 32.5 | 布偶猫/抱熊姿态帧 |
| icons | 1774×887 | 2,583,225 | 2,994,421 | 776,502 | 640,308 | 2,165,968 | 9.7/90.2/0.1% | 35 | 52.03 / 0.9996 | 50.72 / 0.9990 | 47.1 | 棋盘 奶牛猫/布偶猫 图标（每张 887→34–78 逻辑像素，约 11× 过采样） |
| idle | 512×512 | 165,127 | 211,467 | 49,769 | 100,193 | 155,372 | 73.5/1.3/25.3% | 49 | 48.80 / 0.9997 | 44.62 / 0.9984 | 34.0 | 奶牛猫待机姿态帧 |
| ink | 1536×1024 | 2,273,688 | 3,740,253 | 416,713 | 798,114 | 1,714,090 | 39.3/60.7/0.0% | 63 | 39.09 / 0.9926 | 37.41 / 0.9840 | 35.1 | 墨迹冲击/火焰/烟尘（火轮、纸鱼、巨熊、世界波等） |
| parade | 1536×1024 | 2,346,454 | 3,465,774 | 505,673 | 665,539 | 1,606,934 | 53.6/46.4/0.0% | 44 | 46.62 / 0.9992 | 43.48 / 0.9978 | 40.5 | 布偶猫 梦境游行（6 帧，约 200 逻辑像素） |
| pic | 1536×1024 | 2,468,130 | 2,468,130 | 2,468,130 | 706,026 | 706,026 | 0.0/0.0/100.0% | 0 | 99.00 / 1.0000 | 99.00 / 1.0000 | 99.0 | 纸底背景+棋盘棋子+剪影猫+敌人+纸鱼肉垫（RGB 不透明） |
| poses2 | 1536×1024 | 2,398,487 | 3,453,621 | 484,778 | 713,902 | 1,717,848 | 47.7/52.3/0.0% | 56 | 44.48 / 0.9982 | 41.27 / 0.9960 | 39.8 | 奶牛猫/布偶猫 6 姿态（scoop/leap/spike/cuddle/wind/toss） |
| push | 512×512 | 238,939 | 309,248 | 69,185 | 123,915 | 223,904 | 60.5/2.0/37.5% | 49 | 46.17 / 0.9993 | 42.25 / 0.9973 | 32.5 | 布偶猫 推球姿态帧 |
| ready | 512×512 | 213,647 | 277,435 | 66,228 | 122,586 | 202,063 | 63.4/1.9/34.7% | 49 | 48.78 / 0.9997 | 45.17 / 0.9988 | 37.2 | 奶牛猫/布偶猫 准备姿态帧 |
| run | 512×512 | 247,780 | 311,538 | 67,394 | 124,871 | 230,967 | 63.2/36.5/0.3% | 40 | 47.47 / 0.9995 | 43.83 / 0.9981 | 36.2 | 布偶猫 奔跑姿态帧 |
| sunset | 1536×1024 | 2,514,539 | 3,786,984 | 573,911 | 756,522 | 1,674,898 | 56.3/43.7/0.0% | 63 | 41.32 / 0.9950 | 41.32 / 0.9929 | 37.3 | 橘猫 火轮/升龙/大橘压顶（6 帧，最大约 600 逻辑像素） |
| wash | 1536×1024 | 2,555,367 | 4,075,599 | 507,857 | 1,025,714 | 1,945,548 | 41.2/58.8/0.0% | 54 | 37.81 / 0.9822 | 37.81 / 0.9788 | 37.5 | 水彩/烟尘/火焰/爆炸（全屏大橘压顶、世界波、巨熊等，最大约 880 逻辑像素） |
| **合计** |  | **28,866,639** | **40,032,345** | **8,702,555** | **9,687,152** | **20,958,402** |  |  |  |  |  |  |

> 说明：
> - B 的 20 张 PNG 合计 6,234,425 B；`pic` 默认保留原图 2,468,130 B；故 native 合计 8,702,555 B。`assets-wechat/art`（含可选 `pic.jpg` 706,026 B）合计 6,940,451 B。
> - 单图 `B` 的静态最差：`wash`（1x PSNR 37.81 / SSIM 0.9822；2x 37.81 / 0.9788）、`ink`（2x 37.41 / 0.9840）、`finals`（2x 39.25 / 0.9884）、`sunset`（2x 41.32 / 0.9929）、`atlas`（2x 39.76 / 0.9874）、`ball`（2x 39.87 / 0.9857）。
> - C95 4:4:4 的逐图最差：`atlas` 2x 42.8 / 0.9918、`wash` 43.7 / 0.9940、`ink` 44.9 / 0.9957、`sunset` 42.7 / 0.9929、`finals` 43.3 / 0.9945、`ball` 44.2 / 0.9939、`pic` 40.9 / 0.9818；边缘 PSNR 45.7–58.2；alpha 精确。全表见 `quality-static.json`。

---

## 5. 质量验证

### 5.1 方法

1. **真实渲染帧（主证据）**：用游戏真实代码（`tools/browser.ts` + `Game.ts`）在 Chrome 中按确定性脚本驱动 41 个场景：待机棋盘 1 帧 + 4 只猫 × 5 档招式（k=0..3 各 1 帧；k=4 全屏终极取 6 个时间点：30/48/62/72/84/93% 时长，覆盖 大橘压顶、星河神爪、超级世界波、巨熊抱抱 的起手/合击/爆发/收尾）。分别在 **1x（520×1024，微信目标）** 与 **2x（1040×2048，浏览器/高分）** 画布上截图（`canvas.toDataURL` 原像素），与同场景原图逐像素比较。变体文件由 `experiments/asset-compression/variants/` 准备；C 变体用 JPEG+mask 重建为等价的直通 alpha 像素（与建议加载器 `destination-in` 合成结果一致）。
   - 脚本：`preview-build.cjs`、`capture_frames.cjs`、`frames_eval.py`；原始帧 `frames/raw/<res>/<variant>/`；104 张对比图 `verify/frames/cmp-<scene>-<variant>-<res>.png`。
2. **按源码渲染尺寸的静态对比**：对每张图取源码中的代表性矩形与显示尺寸（如 `atlas` magic(5) 475 逻辑、`wash` paint(4) 882 逻辑、`pic` 纸底/棋子/剪影、`icons` 78 逻辑等），用 premultiplied-alpha LANCZOS 缩放到 1x/2x，合成到实际背景色（纸色 `#fff0da`、夜蓝 `#0c1d52`、落日 `#ffac29`、星河 `#18276c`、深绿 `#0a7164` 等），对比原图与候选：
   - PSNR（RGB，合成图）、SSIM（luma，8×8 box 窗口；非 Gaussian 11×11，数值与 skimage 口径略有差异，仅用于相对比较）、最大绝对差、>8/>16 像素占比；
   - **透明边缘/光晕**：对 alpha∈(0,250) 的像素单独统计边缘 PSNR、p99 误差、>8 占比与色度边（R−G、B−G 的差）；
   - **alpha 保真**：alpha 逐像素最大偏差、alpha PSNR、透明/半透明/不透明覆盖率变化、alpha 1–15 的「淡透明」像素被截断比例。
   - 脚本：`quality_static.py`（逐图指标 `quality-static.json`、并排图 `verify/images/`）、`soft_crops.py`（2x 1:1 裁切 `verify/crops/`）。
3. **人工检查**：并排图 `verify/final/`、`verify/frames/`、`verify/crops/`、`verify/build/sheets/`；本次已逐张查看 1x 全帧与 2x 1:1 裁切（atlas/wash/ink/sunset/finals/pic）。
4. **未验证**：真机 GPU/微信 Canvas 2D 解码缩放差异、iOS/Android 解码器对 palette PNG 的处理、长时间运行内存。浏览器 Chrome 的 `drawImage` 缩放与微信原生 Canvas 可能有细微差异；结论以相对比较与人工观察为准。

### 5.2 实际游戏帧指标（41 场景；与原图对比）

| 变体 | 1x 平均 PSNR | 1x 最低 | 1x SSIM 平均/最低 | 2x 平均 PSNR | 2x 最低 | 2x SSIM 平均/最低 | 备注 |
|---|---:|---:|---|---:|---:|---|---|
| **B 默认**（pngquant + `pic` 原图，8.30 MiB） | **50.34** | **41.84** | 0.99877 / 0.99439 | **49.66** | **41.85** | 0.99816 / 0.99225 | 推荐；最差场景 c3k4@48（巨熊抱抱）、c2k4@62、c3k4@30、c0k4@48 |
| B + pic JPEG q95 4:2:0（6.46 MiB，保守） | 44.18 | 41.84 | 0.99770 / 0.99439 | 44.05 | 41.85 | 0.99673 / 0.99225 | 最差同上；`pic` 区域误差拉低均值 |
| C95 4:2:0（7.48 MiB） | 43.90 | 40.90 | 0.99840 / 0.99755 | 43.75 | 40.85 | 0.99768 / 0.99654 | 最差 c1k4@48（星河神爪，atlas 猫纹理） |
| **C95 4:4:4**（9.24 MiB） | **48.96** | **46.19** | **0.99845 / 0.99759** | **48.87** | **46.19** | **0.99774 / 0.99661** | alpha 精确、边缘最好；未接入加载器 |
| A 无损 + pic JPEG（19.99 MiB） | 58.30 | 43.56 | 0.99892 / 0.99786 | 59.36 | 43.48 | 0.99856 / 0.99725 | 仅 `pic` JPEG 造成差异 |
| W92（CDN 参考，5.18 MiB） | 44.47 | 42.07 | 0.99727 / 0.99525 | 44.32 | 42.06 | 0.99619 / 0.99326 | 包内不可用 |

代表性场景（推荐 B 默认 vs 可选 C95 4:4:4；并排图见 `docs/wechat/evidence/asset-pipeline/final-*-1x.png` 与 `*-2x.png`）：

| 场景 | 1x PSNR B / C | 1x SSIM B / C | 2x PSNR B / C | 2x SSIM B / C | 说明 |
|---|---|---|---|---|---|
| idle 待机棋盘 | 53.58 / 47.74 | 0.9998 / 0.9976 | 50.73 / 48.21 | 0.9996 / 0.9957 | B 保留 `pic` 原图，棋盘/纸底基本无损；C 的 `pic` JPEG 4:4:4 稍低 |
| c0k4@48 大橘压顶 | 42.37 / 46.19 | 0.9955 / 0.9980 | 43.72 / 47.55 | 0.9942 / 0.9976 | `wash/sunset/ginger` 全屏水彩与爆炸；B 最弱区域之一，肉眼仍无可见色带 |
| c1k4@48 星河神爪 | 44.76 / 48.96 | 0.9981 / 0.9990 | 43.34 / 47.04 | 0.9955 / 0.9974 | `atlas` 暹罗猫大图纹理；C 4:4:4 明显更好，B 仅纹理噪声级差异 |
| c2k4@48 超级世界波 | 45.29 / 50.74 | 0.9985 / 0.9995 | 47.05 / 51.62 | 0.9984 / 0.9993 | `finals/bear/ball/ink`；两者均接近原图 |
| c3k4@48 巨熊抱抱 | 41.84 / 47.30 | 0.9944 / 0.9984 | 43.24 / 48.86 | 0.9962 / 0.9988 | `finals/embrace/bear/parade`；B 最低 PSNR 场景（faint alpha 被量化 + 256 色），仍不可见明显异常 |
| c0k2 火轮三撞 | 53.23 / 49.66 | 0.9998 / 0.9989 | 48.39 / 49.91 | 0.9986 / 0.9988 | `ink/wash/sunset/ginger` 中景；B 因 `pic` 原图占优 |
| c3k1 熊熊飞扑 | 51.07 / 48.23 | 0.9995 / 0.9980 | 45.60 / 48.07 | 0.9976 / 0.9959 | `finals/bear/ball` |
| c2k0 喵喵发球 | 55.86 / 48.25 | 0.9999 / 0.9980 | — | — | `poses2/ball/ink`；B 优 |

### 5.3 软发光/透明边缘专项（2x 1:1 裁切，见 `verify/crops/`）

对比原图 / B / C95 4:2:0 / C95 4:4:4 / C92 4:4:4（2x 渲染后 1:1 裁切）：

- `atlas__magic5_cosmos__2x.png`（猫爪肉垫，alpha 边缘 + 细微纹理）：B 的黄色肉垫出现极轻微色阶压缩（仍难肉眼分辨），C95 4:2:0 在肉垫纹理上略软，**C95 4:4:4 与原图几乎不可分**；diff×8 显示 B 的误差为均匀细噪点，C95 4:4:4 误差最小。
- `wash__paint4_burst__2x.png`（火焰/水彩爆发）：B 在橙红渐变上有轻微色阶（256 色 + dithering），原图与 C 几乎一致；B 未见明显色带/块状。
- `ink__ink_fx0__2x.png`（墨迹/火焰尾迹，60.7% 半透明）：B 在绿色/黄色渐变上略偏平；C95 4:2:0/4:4:4 更接近原图；B 未出现明显色带或硬边。
- `sunset__orange3_blast__2x.png`（大橘猫毛发+火焰）：B 与 C95 4:4:4 均非常接近；C92 4:4:4 也可接受。
- `finals__key0_finale__2x.png`：B 在毛发/缝线纹理上噪声略高（alpha 1–15 淡透明被截断也在此图最明显），但 2x 1:1 下无可见光晕。
- `pic__cat_pose__2x.png` / `pic__paper_top__2x.png`（仅用于评估 pic 的 JPEG/量化选项）：JPEG q92 4:2:0 在猫毛/披风边缘明显变软；q95 4:2:0 可接受；**q95 4:4:4 几乎与原图一致**；纸底渐变各档均无可见差异。

### 5.4 透明边缘/光晕指标（静态，按图聚合）

- 边缘 PSNR 最小值（1x/2x 全部规格）：B 32.5–47.1 dB（最低 `hug`/`push` 32.5、`ball` 33.2、`finals` 34.7、`ink` 35.1）；C95 4:2:0 约 39–56 dB；**C95 4:4:4 45.7–58.2 dB**。
- 2x 最差 SSIM：B 0.9788（wash）–0.9996；C95 4:2:0 0.9917–0.9998；C95 4:4:4 0.9918–0.9999。
- 边缘色度（R−G/B−G p99 差）：B 明显高于 C（B 的 alpha 量化 + 调色板映射在低 alpha 边缘引入色度跳变）；C 接近 0。详见 `quality-static.json`。
- 结论：B 的透明边/软发光在**指标上弱于 C**，但在 1x/2x 实拍帧与 1:1 裁切中**未达到肉眼可辨**；C 是「更稳的边缘」选择。

### 5.5 哪些方案不可接受 / 必须保留原图

- **JPEG 4:2:0 直接用于 `pic`（不配 mask）在 2x 下明显变软**（猫毛、披风、纸鱼轮廓）；如换 `pic` 必须用 **JPEG q95 4:4:4**（或保持原图/量化 PNG）。q92 4:2:0 不推荐。
- **JPEG 直接用于 RGBA 图（无 mask）**：不可接受（丢 alpha/透明背景变黑），仅 `pic` 例外。
- **WebP 本地包**：不可上传（见 §8），不是质量问题是合规/上传问题。
- **A 无损**：质量完美但 19.99 MiB、启动下载重；本次不选。
- **pngquant 高质档（80–98）**：6 张失败，且输出与 65–90 相同（仍 256 色），不采用。
- **JPEG+mask 4:2:0 对 `atlas/finals` 的猫纹理**：PSNR 比 B 低（如 atlas 2x 35.1 vs 39.8），虽然 SSIM 不差、视觉尚可；若走 C，建议 4:4:4。

---

## 6. 推荐落地：方案 B（post-build 替换）

### 6.1 做什么

```powershell
# 生成 assets-wechat（幂等；已生成可直接跳过）
python E:\KamGame\Mimi\tools\optimize-art.py --scheme all
# 在 Cocos 构建完成后替换 native（默认保留 pic 原图；幂等；写报告到 assets-wechat/apply-report.json）
node E:\KamGame\Mimi\tools\optimize-art.cjs --build E:\KamGame\Mimi\build\wechatgame
# 校验（21/21、sha、尺寸、alpha、渲染指标、预算；写对比图与 verify-report.json）
node E:\KamGame\Mimi\tools\verify-art.cjs --build E:\KamGame\Mimi\build\wechatgame
```

- `optimize-art.cjs` 自动在 `<build>` 下查找 `subpackages/art`（也支持 `assets/art`、`assets/resources` 旧布局）；`--root <dir>` / `--bundle-dir <dir>` 可显式指定；`--art <dir>` 可切换 `art-a`；`--dry-run` 只报告；`--verify` 只校验；`--backup` 把原 native 备份到 `assets-wechat/backup-native/<时间戳>/`；`--with-pic-jpg` 启用 `pic` JPEG（见 §6.3）。
- 已与主代理的 `tools/build-wechat.cjs` 对齐：该脚本在 Cocos 构建后调用 `node tools/optimize-art.cjs --build <build/wechatgame>`（`--skip-art` 可跳过），失败（非 0 退出码）会中止构建；本工具成功退出码为 0，报告写到 `assets-wechat/apply-report.json`（不在 build 目录内，不占包体）。`--skip-build` 重跑后处理时工具幂等（全部 `unchanged`）。注意：替换测试是在真实 build 的完整副本上完成的；测试时真实 `build/wechatgame` 正由构建脚本重建，未对其做任何写入。
- UUID 映射来自 `assets/art/<key>.png.meta`（21 张齐全校验），并与 bundle `config.json` 交叉校验（若可解析），不硬编码 UUID。
- 替换前校验目标尺寸（PNG IHDR 宽高）与源一致；替换后校验 21 张 native 图像齐全、SHA 与优化源一致、`pic` 保持原样（或按开关切换）。
- 幂等：重复运行全部 `unchanged`；`pic kept-original` 不计入变更；只在构建产物上写文件，不动 `assets/art`。
- 兼容 `md5Cache`：native 文件名带版本号时（`<uuid>.<ver>.png`）目前映射按 `<uuid>.png` 查找；若开启 md5Cache 请把 `--bundle-dir` 指向实际 bundle 并在扩展前确认文件名（当前构建 `md5Cache` 关闭，native 为 `<uuid>.png`）。

### 6.2 本次实测（build 副本 `experiments/asset-compression/build-test/wechatgame`，未动真实 build）

- 替换前 native：40,032,345 B（38.18 MiB）；**替换后 8,702,555 B（8.30 MiB）**；20 张 replaced，`pic` kept-original；21/21 齐全。
- art 分包 8.30 MiB（含 config/import/game.js）；主包 1.82 MiB；**总包 10.13 MiB / 30 MiB**；主包 ≤ 4 MiB。
- 重复运行：20 unchanged + pic kept-original；`--verify` 通过（`apply-report.json` / `verify-apply-report.json` 示例见 `docs/wechat/evidence/asset-pipeline/apply-report-example.json`）。
- `verify-art` 结果：21 图匹配；1x 平均 PSNR 48.15 / 最低 37.81；2x 平均 45.80 / 最低 37.41；SSIM 平均 0.99699 / 最低 0.98224（1x），0.99486 / 0.97881（2x）；边缘 PSNR 最低 33.19（1x）/ 32.45（2x）。6 张图出现 alpha 量化提示（`finals` 透明覆盖 54.05%→56.20%；`run`/`hop`/`finals` 等淡 alpha 截断 >10% 的提示），均记录为 warning，不阻塞。
- 对比图：`experiments/asset-compression/verify/build/sheets/`（12 张 2x 裁切）；最终帧并排 `experiments/asset-compression/verify/final/`（8 场景 × 1x，7 场景 × 2x）；已复制 12 张到 `docs/wechat/evidence/asset-pipeline/`。

### 6.3 `pic` 的三种选择（本次默认：保留原图）

| 选项 | 字节 | 相对原图 | 质量（静态，1x/2x） | 集成改动 | 建议 |
|---|---:|---:|---|---|---|
| 保留原 PNG（默认） | 2,468,130 | — | 无损 | 无 | ✅ 本次采用；总包 10.13 MiB 完全够用 |
| pngquant PNG | 995,069 | −1.47 MB | PSNR 37.7/37.3，SSIM 0.9821/0.9785 | 无（换 PNG 字节；工具目前不默认） | 可作后续省 1.47 MB 的零格式改动选项；因 `pic` 是背景+棋子，需人工确认纸底/棋子可接受（未实拍验证） |
| **JPEG q95 4:4:4** | 706,026 | −1.76 MB | PSNR 41.7/40.9，SSIM 0.9836/0.9818 | native → `<uuid>.jpg` + import `fmt` "0"→"1"（`--with-pic-jpg` 已实现并实测写入） | 省 1.76 MB、质量优于量化 PNG；若愿意做一次真机验证，推荐后续开启 |
| JPEG q92 4:4:4 | 522,921 | −1.95 MB | PSNR 39.5/38.6，SSIM 0.9776/0.9751 | 同上 | 收益仅多 0.18 MB，质量下降，不推荐 |
| JPEG q95 4:2:0 / q92 4:2:0 | 536,118 / 402,398 | −1.93 / −2.07 MB | 1x PSNR 34.5 / 34.0，SSIM 0.9836/0.9775 | 同上 | 猫毛/披风边缘变软，不推荐 |

`--with-pic-jpg` 的 fmt 逻辑已按引擎 3.8.8 源码核对：`ImageAsset.extnames = ['.png','.jpg','.jpeg','.bmp','.webp',...]`，`_deserialize` 用 import json 的 `fmt` 索引设置 `_native`，`Asset._nativeDep` 用它拼 `<nativeBase>/<uuid[:2]>/<uuid><ext>`；`pic` 的 `config.json` 无 deps/extensionMap，无需改 config。**尚未在微信开发者工具/真机实测**；按当前默认不改，则零风险。

---

## 7. 可选品质升级 C（JPEG q95 + 无损 alpha mask）与加载器方案

资产已生成：`assets-wechat/art-c/`（20 张 `<key>.jpg` + 20 张 `<key>.mask.png` + `pic.jpg`，共 **9.24 MiB**；`manifest-c.json`）。`<key>.mask.png` 是 **RGBA 的 alpha 通道掩膜**（RGB=0，A=alpha），用于 Canvas `destination-in`；alpha 通道无损，逐像素与源一致。

方案 C 需要把「主图（JPEG，不透明）+ mask」在运行时合成为单一可 `drawImage` 的图源：

- **C-2（纯 post-build 注入，加载器只在微信端合成；首选，但本次未实现/未验证）**
  1. 构建后由脚本把 20 个主图 native `<uuid>.png` 改名为 `<uuid>.jpg` 并把 import json `fmt` "0"→"1"（同 `--with-pic-jpg`）；`pic` 同样改 `pic.jpg`。
  2. 在 art bundle 的 `config.json` 追加 20 个 mask 资源：新增 `uuids`（22 字符压缩 UUID）、`paths` 追加数字索引 → `["<key>.mask", <ImageAsset 类型索引>, 1]`；`import/<uuid[:2]>/<uuid>.json` 为 ImageAsset import（`fmt:"0"`）；`native/<uuid[:2]>/<uuid>.png` 放 mask。编辑器/构建流程完全不感知 mask；浏览器预览仍用原图，互不影响。
  3. 加载器（`FourPaws.ts`）仅微信端（`typeof wx !== 'undefined'`）在加载主图后尝试 `bundle.load(key + '.mask', ImageAsset)`；若存在则离屏 canvas 合成并把 canvas 作为 `Art` 图源返回（`Art` 类型放宽为 `HTMLImageElement | HTMLCanvasElement`）；浏览器/旧构建无 mask → 回退原行为。
  4. 风险：config 注入属未文档化路径（需 devtools 实测）；每张图多一个 canvas 图源（20 个 canvas，约 +110 MB 峰值内存；iOS 需评估）；启动时多 20 次加载/合成；`fourpaws.loadImage` 的 `asset.data` 检查与 `this.art` 引用需保留主图+mask 资源；`drawImage` 接受 canvas 源（引擎与 Canvas 2D 均支持）；`Art.embrace` 使用 `.width/.height`（canvas 也有）。
- **C-1（Cocos 原生双文件，回退方案）**：源素材改成 `<key>.jpg` + `<key>.mask.png`（`.jpg.meta` type raw；mask 也用 raw PNG），重新导入/构建后在 native 中替换；加载器同样加载两者并合成。改动面更大、需重跑构建，但配置由 Cocos 生成，风险更低。
- 本次不建议启用 C：B 已在 1x/2x 实拍帧无明显可见缺陷；C 的收益是 alpha 精确与边缘/软发光指标（C95 4:4:4：1x 平均 48.96/最低 46.19，SSIM 0.99845/0.99759；边缘 PSNR 45.7–58.2；alpha 误差 0），但需要改加载器与真机验证，集成风险高于本次收益。若后续要升级：优先做 C-2 的 devtools 验证 + 真机内存测试，或用 C-1。
- 最小加载器改动示意（供 lead 实现，本次未写入源码）：

```ts
// FourPaws.ts — inside loadImage (sketch, C-2; only when mask asset exists)
const base = await loadAsset(bundle, key);            // JPEG (or original PNG fallback)
const mask = key === 'pic' ? null : await tryLoadAsset(bundle, key + '.mask'); // absent in browser preview
if (!mask) return base as unknown as HTMLImageElement;
const cv = surface((base as any).width, (base as any).height);
const g = cv.getContext('2d')!;
g.drawImage(base as any, 0, 0);
g.globalCompositeOperation = 'destination-in';
g.drawImage(mask as any, 0, 0);
g.globalCompositeOperation = 'source-over';
return cv as unknown as HTMLImageElement;            // widen Art type to HTMLImageElement | HTMLCanvasElement
```

> 注意：mask 必须是带 alpha 的 PNG（RGB 任意、A=alpha）；灰度 PNG 的 alpha 全为 255，`destination-in` 不会生效。

---

## 8. 微信格式支持与 WebP 结论

- **本地包文件白名单**（官方《代码包》，最后编辑 2026-04-09，中文/英文一致）：可上传后缀为 `png、jpg、jpeg、gif、svg、bmp、…` 等，**列表中没有 `webp`**；文档明确：「只有后缀名在白名单内的文件可以被上传，不在白名单列表内文件在开发工具能被访问到，但无法被上传」。
  来源：<https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.md>（中文）、`?lang=en`、`code-package.en.md`。
- 因此 **WebP 不能作为本地包素材**：即便解码器支持，上传/构建产物阶段就无法通过白名单。若要用 WebP，只能：
  1. **远程 CDN**（`remoteServerAddress` / `wx.downloadFile` + 缓存），需 HTTPS、域名白名单与版本/缓存管理；`wx.createImage` 对远程 WebP 的支持受微信版本/iOS 系统解码器影响，需真机覆盖；本次未采用。
  2. 把 WebP 以 base64 Data URI 嵌入 JS（`Image.src` 自基础库 2.11.0 起支持 Data URI；JS 在白名单），但 5–6 MB base64 会膨胀到 ~8 MB JS、无缓存/按需加载优势，且不符合 Cocos 资源流程，不推荐。
  3. 改名成 `.png` 伪装（非官方支持，依赖解码器嗅探内容；**高风险，不推荐**）。
- PNG/JPEG：本地包白名单支持；Cocos 3.8.8 的 WeChat 图片下载走 `wx.createImage()`（`sys.Feature.IMAGE_BITMAP` 在 minigame 为 false，不用 ImageBitmap），`downloadImage` 处理 `.png/.jpg/.jpeg/.webp` 等扩展；`pic` 的 JPEG 需 `fmt` "1"（见 §6.3），按引擎源码推导成立，**建议 devtools 真机确认一次**。
- 其他格式：GIF/SVG 等虽在白名单，但本项目无动画矢量需求；AVIF 不在白名单；`bmp` 体积差；均不采用。微信「引擎插件/分离引擎」文档说明引擎仍计入首包，本次不依赖。

---

## 9. 分包与预算

- 官方限制（《分包加载》，最后编辑 2026-04-09）：**主包 ≤ 4M；主包+所有分包 ≤ 30M；单个普通分包不限制；单个独立分包 ≤ 4M**。来源：<https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html>。
- 当前工程：art 已配置为独立 Asset Bundle（`assets/art.meta`: `isBundle:true, bundleConfigID:auto_art_subpackage, bundleName:art, priority:1`），构建后 `build/wechatgame/subpackages/art/`（`game.json.subpackages=[{name:"art",root:"subpackages/art/"}]`）；主包仅引擎+场景+脚本+internal。
- 实测/估算（2026-12-14）：

| 项 | 优化前 | B 默认（本次） | B + pic JPEG q95 4:4:4 | C95 4:4:4 | A 无损 |
|---|---:|---:|---:|---:|---:|
| 引擎 `cocos-js`（2D 裁剪 release） | 1.28 MiB | 1.28 MiB | 1.28 MiB | 1.28 MiB | 1.28 MiB |
| 主包（含 internal/main/src/根文件） | 1.68–1.82 MiB | 1.82 MiB | 1.82 MiB | 1.82 MiB | 1.82 MiB |
| art 分包 | 38.18 MiB | **8.30 MiB** | 6.62 MiB | 9.24 MiB | 19.99 MiB |
| 总包 | 39.86 MiB | **10.13 MiB** | 8.45 MiB | ~11.07 MiB | ~21.82 MiB |
| 是否合法（主包 ≤4 / 总 ≤30） | ❌ 总包超限 | ✅ | ✅ | ✅ | ✅ |

> 主包 1.82 MiB 为副本构建实测（cocos-researcher 的构建为 1.68 MiB；差异来自构建选项/debug 等）；引擎裁剪配置与步骤见 `docs/wechat/cocos-wechat-build-notes.md`。总包余量：B 默认还剩 ~19.9 MiB，足够后续字体（133 KB）、音效、文案图等。
> 工程构建产物中若保留 `build/` 下额外文件（如备份）会被计入总包：工具的报告/备份都写到 `assets-wechat/` 或 `experiments/`，**不写入 build 目录**。

---

## 10. 复现与环境

- 生成器：`tools/optimize-art.py`（Python 3 + Pillow + numpy；调用 pngquant/oxipng）。
  - 默认源 `assets/art`（兼容旧 `assets/resources/art`）；输出 `assets-wechat/{art,art-c,art-a}` + `manifest*.json`；幂等（按源哈希与配方）；`--force` 重建；`--prebuilt experiments/asset-compression/out` 可复用实验编码（本次即用此方式生成 C 的 4:4:4 JPEG 与 RGBA mask）。
  - 工具自动查找 `pngquant`/`oxipng`：`tools/bin`、`experiments/asset-compression/tools`、PATH；也可 `--tools <dir>`。下载：pngquant <https://pngquant.org/pngquant-windows.zip>（2.17.0）；oxipng <https://github.com/shssoichiro/oxipng/releases>（9.1.5）；cwebp（仅实验）<https://storage.googleapis.com/downloads.webmproject.org/releases/webp/libwebp-1.5.0-windows-x64.zip>。
  - 本次系统 Python 路径：`C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe`（Pillow 12.3.0、numpy 2.3.5）；工具也支持 `MIMI_PYTHON` 或 PATH 中 `python`。
- 替换器：`tools/optimize-art.cjs`（Node ≥ 18，无需第三方 npm 包；纯 `fs/crypto/child_process`）；若 `assets-wechat` 缺失会自动调用 `optimize-art.py`。
- 校验器：`tools/verify-art.cjs`（Node 薄封装）→ `tools/verify-art.py`（Pillow/numpy；像素/alpha/渲染指标/预算/并排图）。
- 实验脚本（`experiments/asset-compression/`，可忽略提交）：`run_matrix.py`（原始矩阵）、`run_extra.py`（4:4:4、alpha mask、降分辨率）、`quality_static.py`（静态渲染指标+并排）、`soft_crops.py`（2x 裁切）、`prepare_variants.py`/`preview-build.cjs`/`capture_frames.cjs`/`frames_eval.py`/`final_sheets.py`（实拍帧与最终图）、`analyze_alpha.py`（联系表+alpha 直方图）。
- 排版/编码注意：所有 JSON/meta 用 UTF-8 **无 BOM**（Python `encoding='utf-8'`、Node `utf8`）；不要用 PowerShell 5.1 `Set-Content -Encoding UTF8` 写 `assets/art.meta`（会加 BOM 导致构建失败，见 cocos 笔记）。
- 本次未改动/未覆盖：`assets/art/*.png` 原图、`assets/scripts/*`、`settings/*`、真实 `build/`（替换测试只在 `experiments/asset-compression/build-test/` 副本上做）。

---

## 11. 产物与证据索引

| 路径 | 内容 |
|---|---|
| `assets-wechat/art/` | 推荐 B：20 张 pngquant PNG + `pic.jpg`（可选）；`manifest.json`（逐图 SHA/大小/源哈希）；`README.md` |
| `assets-wechat/art-c/` | 可选 C95 4:4:4：20×`<key>.jpg` + `<key>.mask.png` + `pic.jpg`；`manifest-c.json` |
| `assets-wechat/art-a/` | 无损 A：20×oxipng PNG + `pic.jpg`；`manifest-a.json` |
| `assets-wechat/apply-report.json` | 本次在 build 副本上替换的报告（20 replaced、pic kept-original、预算） |
| `docs/wechat/evidence/asset-pipeline/` | 12 张最终并排图（8×1x 全帧 + 4×2x 裁切，B vs 原图 vs C95 4:4:4）+ `build-verify-report.json`、`frames-metrics*.json`、`apply-report-example.json` |
| `experiments/asset-compression/verify/final/` | 全分辨率最终并排图（1x 2600×1042、2x 5200×658） |
| `experiments/asset-compression/verify/crops/` | 2x 1:1 软发光/边缘/pic 裁切（atlas/wash/ink/sunset/finals/pic） |
| `experiments/asset-compression/verify/frames/` | 104 张实拍帧对比图（`cmp-<scene>-<B|C92|C95|W92>-<1x|2x>.png`） |
| `experiments/asset-compression/verify/build/` | 对 build 副本的 verify 报告、12 张 build-vs-原图 2x 裁切 |
| `experiments/asset-compression/verify/images/` | 21 张图 × 多种规格的静态并排图（含 A/B/C92/C95/C95_444/W92） |
| `experiments/asset-compression/{results,extra-results,quality-static,frames-metrics,final-metrics}.json` | 原始指标数据 |
| `experiments/asset-compression/frames/raw/` | 全部原始帧（orig/A/B/B_default/C92/C95/C95_444/W92 × 1x/2x） |

---

## 12. 风险与未验证项

1. **微信真机/开发者工具未实测**（本次仅 Chrome + 引擎源码核对）：`wx.createImage`/Canvas 2D 对 palette PNG 的缩放、解码与 Chrome 可能有细微差异；建议体验版先在 iOS/Android 各一台真机走一遍 4 猫 × 5 招 + 待机。
2. **B 的 alpha 量化**：pngquant 把 alpha 压到约 20–40 个级别；`finals` 中 1–15 的低 alpha 像素 61.5% 变 0（覆盖 54.05%→56.20%），`run/hop/ball` 等也有 20–50% 淡 alpha 截断。实拍 1x/2x 未见可见光晕；若在真机特定背景（深色/高对比）下发现边缘变化，升级 C95 4:4:4（alpha 精确）或仅对 `finals/wash/ink` 保留无损/换 C 子集。
3. **`pic` 仍为原图**：当前 `pic` 2.47 MB 占 art 分包 28%；转 JPEG q95 4:4:4 可省 1.76 MB（总包 8.45 MiB），但需 `--with-pic-jpg` 的 fmt 补丁真机确认；量化 PNG 可省 1.47 MB 且零格式改动（未实拍确认）。当前 10.13 MiB 远低于 30 MiB，不冒险。
4. **C-2 config 注入**：未实现、未验证；需要改加载器（每图多 canvas、约 +110 MB 峰值内存、启动时间）且需真机验证；`assets-wechat/art-c` 已备好，升级前请先在 devtools 验证注入 config/import 能否被 `assetManager` 正常解析，并做低端机内存测试。C-1 为更稳回退。
5. **Cocos 重新构建**：每次构建都会重新生成膨胀后的 native；**每次构建后都必须重新运行 `optimize-art.cjs`**（建议接入构建脚本末尾/`post-build` 步骤）；不要只替换一次。若启用 `md5Cache` 或 art 换布局（如回到 `assets/resources`），工具需相应确认文件名/路径（`--bundle-dir` 可覆盖；按 `<uuid>.png` 查找）。
6. **`fixAlphaTransparencyArtifacts`**：本次通过 post-build 替换绕过，无需改 `.meta`；若后续把优化图放进源素材并构建，必须将该字段设为 `false` 并实测构建 native 字节，否则会再次膨胀。
7. **测试/源码耦合**：`tests/scene.cjs` 等仍按源 `assets/art` 校验 21 张 PNG 与 meta；post-build 方案不改变源，测试不受影响。若改用 C-1/源素材替换，需同步更新测试与 meta。
8. **缓存/更新**：替换 native 字节但文件路径不变；若微信端按 URL/包版本缓存，发布新版本会随包更新；若启用 `md5Cache`，文件路径会变，需重新映射。
9. **可逆性**：B 完全可逆（重新构建即恢复原图；`--backup` 可备份 native；`assets-wechat` 可删除重建）。C 的注入会改 config/import，需保留原构建或重建回退。
10. **未采用的降分辨率**：`embrace` 1254→768/640（无损省 1.0–1.2 MiB）需改源码外无坐标变化，但 2x 画面会略软且 B 下仅省 0.27 MiB；`icons` 降分辨率需改 `tile()` 4 个常量，涉及坐标。按「不改坐标」边界未做，数据留档（§3）。

---

## 13. 后续可选优化（按性价比排序）

1. **`pic` 转 JPEG q95 4:4:4**（+`--with-pic-jpg`，省 1.76 MB，总包 8.45 MiB）：真机确认 fmt 补丁后即可开启；质量优于量化 PNG，边缘/纸底无肉眼差异。
2. **B 的按图调档**：对 `wash/ink/finals/atlas/sunset` 等软发光大图保留无损 PNG 或换 C95 4:4:4，其余保持 B（例如只把 5 张大图换 C 的混合方案，预计 8–9 MiB）；降低 alpha 量化风险。
3. **C95 4:4:4 全量升级**：alpha 精确、边缘指标最好（9.24 MiB），需 C-2/C-1 验证；若做，顺便评估 4:2:0（7.48 MiB）在真机上的可接受度。
4. **`icons` 降分辨率 + 改 `tile()` 常量**（444 或 256）：C 下仅再省 0.38–0.47 MiB，收益已很小；若走 A/B PNG 路线则省 1.6–2.0 MiB，可考虑。
5. **字体**：当前为 `assets-wechat/fonts/mimi-rounded-subset.ttf`（74,020 B，280/280，MaoKen TangYuan 子集，缺的 `·` `½` `−` 由 LXGW WenKai 子集合并，两份 OFL 1.1 许可随包），不占图片预算；主包/art 分包余量充足。2026-12-15 起庭院图集 `assets/art/garden.png` 的图内文字也改用该字体，源图变更后需重跑 `python tools/optimize-art.py --scheme B` 并 `npm run art:verify`。
6. 远程 WebP/CDN：仅当未来需要进一步压缩下载体积且愿意引入 CDN 时评估；与本次本地包方案正交。
