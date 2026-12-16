# 启动页「奶油棋盘」源图归档

2026-12-16 · 本目录是已选定的 A 方案「奶油棋盘」启动页**源图与来源留档**，只进文档/仓库版本管理，**不进游戏包、不进 Cocos 构建**（Cocos 只打包 `assets/`）。运行时资源由 `tools/launch-ui-art.cjs` 从这里生成到 `assets/art/launch/`。

- 交接文档：[docs/ui/launch-board-handoff.md](../../launch-board-handoff.md)
- 计划：[docs/plans/active/2026-12-16-launch-board.md](../../../plans/active/2026-12-16-launch-board.md)
- 定稿对照：`preview/launch-board-approved/reference/Board-Launch.png`（常态）与 `Board-Pressed.png`（按下态）
- 原始交接包：`preview/launch-board-approved/`（本机忽略目录）与 `preview/Mimi-Launch-Board-A.zip`；换工作区时先把交接包恢复到本地，再把本目录当唯一生成输入
- 生成工具：`tools/launch-ui-art.cjs` → `assets/art/launch/*.png`、`*.png.meta`、`assets/art/launch.meta`、`tools/launch-ui-art.manifest.json`
- 源图目录：`layers/`（保留交接包原文件名）；来源存档：`cgigc-07.jpg`

> 生成工具只读本目录 `source/layers/`；源图缺失或哈希不符会直接报错并提示恢复交接包，**不会回退到 `preview/` 或其他旧目录的默认键**。

## 归档清单（运行时用到的 7 张源图）

图尺寸为未裁透明边的原始像素（与 `layers/layout.json` 的 `rawWidth/rawHeight` 一致），逻辑设计尺寸为 390×844 基准下的显示尺寸。

| 源文件 | 原始像素 | 字节 | SHA-256 | 运行时文件 | 逻辑显示尺寸 |
| --- | --- | ---: | --- | --- | --- |
| `layers/board.png` | 1170×2532 | 2,526,625 | `d8c306743b59e2b6a94f182f3cf5224774b250157da0c19171953c664e244f0a` | `launch_board.png` | 390×844 |
| `layers/title.png` | 1170×672 | 452,111 | `4adc159cfc2fd8653b0503b66978610c4d5e1d0be3753a34590aba7c3727f4d7` | `launch_title.png` | 376×215.95897 |
| `layers/four-cats.png` | 1170×864 | 1,470,929 | `cbdf9bfbec99fbe5d31396e1cf93def69898d8d2bae34fd86f6b60021b5aabc5` | `launch_four_cats.png` | 390×288 |
| `layers/gold.png` | 240×240 | 84,463 | `57e49d3f553121df4cc1122ef76332e3f4c696452e400db8766d91b65f2703b5` | `launch_gold.png` | 80×80 |
| `layers/button.png` | 960×450 | 78,046 | `b63fc8e3a36e80735a4d41c14b40bae8a6542b62272241b22870ec25c0bdee56` | `launch_button.png` | 310×145.3125 |
| `layers/button-down.png` | 960×450 | 77,549 | `945e05f22ddb81a9589d854eb068b544ad36fb4040cbe79aa7131ab44954432e` | `launch_button_down.png` | 310×145.3125 |
| `layers/cadpa-8.png` | 91×117 | 16,897 | `9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631` | `launch_cadpa8.png` | 46.6667×60 |

附带归档（provenance，不参与运行时）：

| 文件 | 字节 | SHA-256 | 说明 |
| --- | ---: | --- | --- |
| `layers/layout.json` | 1,450 | `cb53b60b61f6a1a2323cf3e2ea453598ad6670cbf8b80587df99847a8e6da543` | 交接包分层坐标/原始尺寸清单，生成工具用它交叉校验原始尺寸与逻辑显示尺寸 |
| `layers/text.json` | 298 | `0f3b6d5f878ba419be3a9169e6262747306bd7faf70e8eec3e5f9b67261d37a6` | 交接包中文文案（UTF-8）；游戏内以 `assets/scripts/LaunchCopy.ts` 为准 |
| `cgigc-07.jpg` | 386,893 | `8589116ca16d58d6eb3ca28229c0a1555a15b4e2f5173d0407149bec27c9ed2b` | 游戏工委《网络游戏适龄提示》图解原图，仅作 8+ 标识来源留档 |

## 8+ 适龄标识来源（CADPA）

- 来源：游戏工委图解 <https://www.cgigc.com.cn/details.html?id=eaba10e1-0407-4afd-aeb5-9ca4d80338ad&tp=news> 第 07 项，游戏工委官网图解取图，**不是独立高清母版**。
- 取景框：`(x=129, y=2233, w=91, h=117)`，从 `cgigc-07.jpg` 裁出 `layers/cadpa-8.png`（91×117）；整张含其他年龄标识的图解**不进包**。
- 独立文件 SHA-256：`9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631`（16,897 B）。
- 约束：**原字节复制**到 `assets/art/launch/launch_cadpa8.png`，不重绘、不调色、不加滤镜、不用 AI、不做有损调色板压缩。`tools/launch-ui-art.cjs` 生成时校验源/产物 SHA 等于上述值；`tools/optimize-art.cjs` 构建后再次校验构建 native 与原始 SHA 一致；`tools/build-wechat.cjs` 的报告记录 CADPA 哈希。
- 运行时显示尺寸 46.6667×60（原始 91×117 的 1/1.95，保持原比例），按交接布局 `x=12, y=54`；另在适龄弹窗中复用同一 `launch_cadpa8` 资源。

## 压缩与运行时产物

非 CADPA 的 6 张层图由 `tools/launch-ui-art.cjs` 压成 8-bit 调色板 PNG，保留原尺寸、透明边与 alpha（调色板带 `tRNS`）；CADPA 原字节复制。逻辑显示尺寸与透明边取自交接包，不做裁边（`trimType: none`）。

- **主压缩器**：本地 `pngquant 2.17.0`（`experiments/asset-compression/tools/pngquant/pngquant/pngquant.exe`，本机忽略目录；脚本优先取 `MIMI_PNGQUANT`，否则用该绝对路径，再否则尝试 PATH）。board/title/gold/button/button-down 用 `--quality=80-98`；four-cats 用 `--quality=65-90`（最低质量 ≥72 时 pngquant 会失败）。默认 Floyd–Steinberg dithering。
- **回退**：若 pngquant 不可用、某层失败或超预算，该层回退到 Pillow `FASTOCTREE` 256 色 + `Floyd–Steinberg`（`optimize=True`）；每层实际压缩器、参数与回退原因写入 manifest。两条路径的输出字节都在脚本 `expectedOutput` 中 pin 死，重复运行逐字节一致；工具版本变化导致字节不同时脚本会报错，需评审画质后更新常量与文档。
- **预算**：6 张压缩图合计 ≤ 1 MiB（每层上限见 manifest `pngquant.budgetBytes`；实际 909,256 B），7 图合计 926,153 B。以 2026-12-16 art 基线 10.56 MiB 计，art 预计 ≈ 11.44 MiB，低于 12 MiB 门禁（`tests/wechat-build.cjs` 的 ≤12 MiB 断言）；超预算图层自动回退 Pillow。
- **目录 meta**：`assets/art/launch.meta` 为 Cocos directory importer（ver 1.2.0），稳定 UUID `5ba831ff-5ea9-4c4e-877a-f19904bc94b9`（`sha256('mimi-launch-dir:launch')` 格式），由脚本幂等生成，避免新导入时分配到随机 UUID。

| 运行时文件 | 压缩器 / 参数 | 输出字节 | 输出 SHA-256 | premul PSNR RGB / RGBA | 源 → 输出 |
| --- | --- | ---: | --- | --- | ---: |
| `launch_board.png` | pngquant q80-98 | 468,262 | `67094d2ea1045bc1dff804a427d85f2ec6ca6025d6a110726a5caa6d39591fab` | 48.28 / 49.53 dB | 2,526,625 → 468,262 |
| `launch_title.png` | pngquant q80-98 | 92,790 | `7d0556f1e54b64d99fabdf3d71f435c238166d35e011a091cf189e5d4bb463b7` | 51.84 / 52.06 dB | 452,111 → 92,790 |
| `launch_four_cats.png` | pngquant q65-90 | 303,228 | `673fc4b4a109a349661825f53fc149da3e99c1fa6073ecbab7bb266860702797` | 37.80 / 38.49 dB | 1,470,929 → 303,228 |
| `launch_gold.png` | pngquant q80-98 | 15,112 | `0247fda54800d68b894133552def5d8fe39a55a3d9314cd4002f5b53aa9ecf5e` | 45.02 / 45.10 dB | 84,463 → 15,112 |
| `launch_button.png` | pngquant q80-98 | 15,264 | `fe8536394800e281f0981bc38956b5d3e25e8a80b1c374875ec4747376a25138` | 53.73 / 54.22 dB | 78,046 → 15,264 |
| `launch_button_down.png` | pngquant q80-98 | 14,600 | `948beefeed644b87e09ca2d42a52c7776ab0f47436eaf4b22e3297dd0476b900` | 53.70 / 54.37 dB | 77,549 → 14,600 |
| `launch_cadpa8.png` | 原字节复制 | 16,897 | `9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631` | —（无损） | 16,897 → 16,897 |

PSNR 为相对源 RGBA 的 premultiplied 指标（RGB 三通道 / 含 alpha 四通道），由生成脚本计算并写入 manifest `.quality`。pngquant 结果显著优于 Pillow 回退；Pillow 对照（同样 pin 在脚本内）：board 59,552 B / 37.78/39.02 dB、title 74,148 B / 39.91/40.39 dB、four-cats 232,255 B / 34.21/34.20 dB、gold 11,381 B / 32.70/32.65 dB、button 12,135 B / 42.14/42.17 dB、button-down 11,864 B / 42.28/42.27 dB。交接包 `test-compress/` 的对照样本与旧 Pillow 方案一致，其中 `test-compress/cadpa-8.png` 是**有损对照样本，禁止使用**，运行时 CADPA 必须用原始 16,897 B 文件。

每次运行的 UUID、spriteFrame、源/产物哈希、压缩器/PSNR、alpha 统计、CADPA expected 校验与字体信息记录在 `tools/launch-ui-art.manifest.json`（`images` 与 `sprites` 为同一 map，key 为 `launch_*`；顶层含 `cadpa`、`pngquant`、`font`、`directoryMeta`）。Cocos 构建会重新编码 PNG 造成膨胀，构建后由 `tools/optimize-art.cjs` 按 manifest UUID 回写为本目录所述的预期字节并再次校验 CADPA SHA；`tools/build-wechat.cjs` 审计 94 张 art 图（27 + 60 + 7）并再次核对 launch 产物哈希与 CADPA。

复现：

```powershell
cd E:\KamGame\Mimi
node tools/launch-ui-art.cjs
```

若 pngquant 不可用（例如干净检出没有 `experiments/`），脚本会对全部 6 层回退到 Pillow 并把 fallback 写入 manifest；设置 `MIMI_PNGQUANT` 指向可用的 pngquant.exe 可得到上表的 pngquant 输出。若报缺少源图：请把 `/E:/KamGame/Mimi/preview/launch-board-approved/layers/` 的上述 7 张 PNG、`layout.json`、`text.json` 与 `preview/launch-board-approved/source/cgigc-07.jpg` 恢复到本目录对应位置后再运行。

## 不进包 / 未归档（保留在本地交接包，禁止进入 `assets/` 或构建）

以下交接包文件只作对照、备用或来源说明，**不归档到本目录、不复制进 `assets/`、不进入构建**：

| 交接包路径 | SHA-256 | 原因 |
| --- | --- | --- |
| `layers/advice.png`（344×54 逻辑 / 1032×162 原始，71,973 B） | `b2fa35f3ad0764b10e0d83ee72910a238961c08ea2810bac00d9be690b5ef9b4` | 忠告用原生 Label 渲染，advice.png 只作定位与字形对照 |
| `layers/wood.png`（46,465 B） | `33221b0774b06addbe823e1f03c9fb7a05959fd6894af6db198e8df8f68d2e2e` | 备用无字木牌方案，未采用；运行时用含字双态 `button.png`/`button-down.png` |
| `layers/wood-down.png`（47,725 B） | `c457545af3d7f629960d135f8f8e63fb682a81e35aac7f5d2fd874d410717def` | 同上（备用按下态） |
| `reference/Board-Launch.png`、`Board-Pressed.png`、`board-693/844/910.png` | 见交接包 `sha256.json` | 整屏参考/设计稿对照，禁止整屏贴图、禁止进包 |
| `source/cgigc-07.jpg` | `8589116ca16d58d6eb3ca28229c0a1555a15b4e2f5173d0407149bec27c9ed2b` | 已归档到本目录作来源留档；含其他年龄标识整图，**绝不进 `assets/` 或构建** |
| `source/board-art.js`、`source/lettering.js` | 见交接包 `sha256.json` | 设计稿生成脚本，仅溯源 |
| `test-compress/*` | — | 压缩对照样本（含被有损压缩的 CADPA 对照图），仅验证用，禁止进包 |

`assets/art/launch/` 只允许 7 张运行时 PNG 与 Cocos 自动生成的 `*.meta`（及 task-3 生成的 `LaunchView.prefab`/`.prefab.meta`）；不得出现 `advice`、`wood*`、`cgigc-07.jpg`、整屏参考图或来源 JPG。`tools/optimize-art.cjs` 与 `tools/build-wechat.cjs` 会核对 art 分包图片总数（27 原图 + 60 枫林 UI + 7 启动页 = 94）与 CADPA 哈希。
