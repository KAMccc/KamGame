# Mimi 游戏字体子集（2026-12-16）

本目录是浏览器预览、微信小游戏与 Cocos 原生 Prefab 共用的 **OFL 授权字体子集 + 许可文本 + 可复现脚本**，不是 Cocos 的 `assets/` 资源目录。微信构建由 `tools/build-wechat.cjs` 把主字体复制到代码包 `fonts/mimi.ttf` 并随包复制许可；浏览器预览由 `tools/preview.cjs` 内嵌同一主字体；Cocos 原生 Label 读取 `assets/art/maple/fonts/mimi-rounded-subset.ttf`（同一字节、保留原 `.meta` UUID `fcec3719-1ac1-435a-8b00-aff51561b3cb`，重建后需同步复制，见“重新生成 / 维护”）。

## 当前使用与备选

| 文件 | 来源 | 内部 family | 大小 | 覆盖本游戏字符 | 状态与评价 |
| --- | --- | --- | ---: | --- | --- |
| **`mimi-rounded-subset.ttf`** | MaoKen TangYuan beta0.12（猫啃糖圆体，OFL 1.1） | `MimiRoundedSubset` | **129,852 B（约 127 KiB）** | **461/461（输出无缺字）** | **当前游戏字体**：微信、浏览器预览、原生 Prefab Label 与二十关页动态文字使用 normal 字重；庭院图集烘焙文字使用 700 合成加粗。2026-12-15 追加小院首页、胜利结算与 20 关主线/关卡选择/进度文案；2026-12-16 按 LaunchCopy/LaunchUI 重建后追加独立启动页「奶油棋盘」的标题、按钮、健康游戏忠告与 8+ 适龄弹窗文案（含 `approved:false` 的评审批注串）共 **461** 字（95 ASCII + 366 非 ASCII；含烘焙图集的 `乱`/`锤`/`消`/`列`/`胜`/`利`）。源字体缺 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212)，由 LXGW 子集的同码位字形合并补齐 |
| `mimi-kai-medium-subset.ttf` | LXGW WenKai Medium v1.530（霞鹜文楷，OFL 1.1） | `MimiKaiSubset` | 133,112 B（约 130 KiB） | 274/274（旧字符集） | 备选/回退；同时是主字体 3 个补字的字形来源。仍是旧 274 字基线，未含 2026-12-15 枫林与 2026-12-16 启动页新增文案，需要时用全量命令重建 |
| `mimi-playful-subset.ttf` | 旧工程 ZCOOL KuaiLe（站酷快乐体，OFL 1.1） | `MimiPlayfulSubset` | 39,292 B（约 38 KiB） | 273/274（旧字符集，只缺 `½`） | 活泼风格备选，当前未启用；同样未含后续新增字 |

> 三套字体都做了 name table 改名（不冒用 OFL 保留字体名），并保留版权/OFL 记录；当前主字体另外在 Unicode name 记录中追加合并字形来源 LXGW 的版权声明。文件名、SHA-256、源字体版本、`merged_glyphs` 与缺字统计见 `subset-report.json`。字体子集**只是把当前必需字符 + ASCII + 常用标点裁进来**，不等于完整字库；新增文案后要重跑（见“维护”）。

字形样张（Chrome 渲染，历史 226 字符扫描基线）：[font-specimen.png](../../docs/wechat/evidence/font-specimen.png)。当前样张第一行为 TangYuan 主字体（normal），其后为 LXGW normal/bold、ZCOOL 与系统回退。

## 怎么在游戏里用（已接入）

**微信**

1. `tools/build-wechat.cjs` 在 Cocos 构建后把 `mimi-rounded-subset.ttf` 复制为代码包 `fonts/mimi.ttf`，并复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt`（两份许可分别覆盖 TangYuan 及其上游组件、以及从 LXGW 合并的 3 个字形）。
2. `FourPaws.ts` 在首次渲染前调用 `wx.loadFont('fonts/mimi.ttf')`，把返回的 family 与 `KaiTi, STKaiti, "Microsoft YaHei", sans-serif` 拼成字体栈，并以 `normal` 字重传给 `createGame`；返回值为空或抛错时保留系统回退。
3. 开发/体验构建（`npm run build:wechat`）在 develop/trial 环境可在 `mimi.diag.font` 看到 family 含 `MimiRoundedSubset`（`mimi.diag.fontWeight` 为 `normal`）；提审/发布构建（`npm run release:wechat`）无诊断。加载页的 Cocos `Label` 使用引擎默认字体，不在这套 Canvas 字体内。

**浏览器预览**

- `tools/preview.cjs` 把同一份 `mimi-rounded-subset.ttf` 以 `@font-face` 内嵌进 `preview/FourPaws.html` 与 `preview/GardenLevels.html`；`tools/browser.ts` 在创建游戏前等待字体加载，并把相同的 `normal` 字重传给 `Game.ts` 与 `tools/level-view.ts`。
- `#studio-archive` 归档对比模式刻意保留旧的系统楷体 bold，`npm run test:archive` 的 29/29 逐像素护栏不受影响；普通浏览器页面与微信均使用 TangYuan。

**庭院图集**

- `tools/garden-atlas.cjs` 烘焙 `assets/art/garden.png` 时注入 `@font-face`，并把工具名、「胜利」、「下一波」等图内文字的字体覆盖为 `"MimiRoundedSubset"`、`font-weight:700`（浏览器合成加粗）。16px 的工具名等小字在 2x 图集缩小显示后会丢失细笔画（例如「乱」「锤」看着像缺笔），加粗后再缩放文字完整；改动源图后需重跑 `npm run art:garden`、`python tools/optimize-art.py --scheme B` 与 `npm run art:verify`。

**字重与回退**

- TangYuan 源字重为 400；微信与浏览器动态文字使用 `normal`，标题仍用现有 `strokeText` 描边；只有庭院图集烘焙文字用 700 合成加粗。`bold` 在浏览器会合成、在微信是否合成取决于实现，改动态文字字重需在模拟器/真机复查。
- 字体栈始终保留 `KaiTi, STKaiti, "Microsoft YaHei", sans-serif` 作为加载失败时的回退；当前输出 461/461 覆盖，正常不会触发缺字回退。2026-12-15 曾因烘焙图集的 6 个字未进子集而回退到系统字体，造成图集标签混排；现在 `tools/font-coverage.cjs` 会从 `docs/ui/concepts/garden.html` 与 `garden-meters.js` 提取烘焙文字并纳入子集。
- 官方 `wx.loadFont` 会同步返回加载成功的 family，失败返回 `null`；路径 `fonts/mimi.ttf` 相对代码包根目录。更换字体/基础库后应在模拟器或真机确认 `mimi.diag.font`（仅开发/体验构建）与字形截图。

**验收**

- 模拟器 + 真机各截一张含全部 20 招式名、4 猫名、5 档位、`·`、`−`、`½`、`–`、`…`、`，`、伤害数字、暂停/按钮的图。
- 故意删掉字体文件/传错路径：回退系统字体、无异常、无方块。
- 记录字体加载耗时与包体增量（当前主字体 129,852 B，主包仍远低于 4 MiB）。

## 字符集（2026-12-16 更新）

- 来源：`assets/scripts/*.ts` 的可见字符串（含 `LaunchCopy.ts` 启动页标题/按钮/健康游戏忠告/8+ 弹窗正文与评审批注、`Victory.ts` 结算、`Home.ts` 首页文案等，排除平台系统弹窗）与烘焙图集共 **350** 个非 ASCII 必需字符（当前扫描 40 个脚本文件；`tools/font-coverage.cjs` 另从 `docs/ui/concepts/garden.html` 的工具名和 `garden-meters.js` 的「胜利」「下一波」等提取 6 条烘焙图集文字 `重新打乱`/`猫爪锤`/`消一行`/`消一列`/`胜利`/`下一波`，其用字已并入）；历史基线 `docs/wechat/evidence/mimi-characters.json`（226 字符：161 非 ASCII + 65 ASCII）并入后见 `assets-wechat/fonts/mimi-characters.json`（合并并集 415 字符 = 350 非 ASCII + 基线 65 ASCII）。2026-12-16 启动页 `LaunchCopy.ts` + `LaunchUI.ts` 带来 105 个非 ASCII 字符，其中 76 个为此前其他脚本/基线没有的新字（健康游戏忠告、适龄提示与 8+ 弹窗正文等）；主字体由 2026-12-15 的 409 字增至 **461** 字（+52）。
- 子集额外加入：完整可打印 ASCII（`0x20–0x7E`，95 字符）+ 常用中文标点 `，。、；：？！“”‘’（）《》【】—…·￥`（其中 16 个为必需集外新增）；共 **461** 字符（`charset.txt`：`required-from-scripts+art=415`、`with-ASCII+punctuation=461`；95 ASCII + 366 非 ASCII）。
- 这些必需字符已经包含 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212)、`–`(U+2013)、`…`(U+2026)、`，`(U+FF0C) 等全部当前文案符号；**不要**只按 ASCII 或旧工程 `keep_ranges` 裁。
- 若后续改文案/加提示/分享文案：重新扫描源码 → 检查新字符是否在字体 cmap 中（脚本会报 `missing_from_source`）→ 重跑子集 → 真机复查。若自由输入/多语言/远程文案，需重新设计字符范围，不能只靠当前扫描。
- 当前源码中这些字符的来源：`½` 用于 `Game.ts` 的调试慢放标题，`·` 用于“下一击 · 猫名”等提示，`−` 用于伤害数字，`–` 用于档位 2–3 等，`…` 用于加载/首页提示；`乱`/`锤`/`消`/`列`/`胜`/`利` 来自烘焙图集的工具名和「胜利」「下一波」文案；小院首页、胜利结算与 20 关主线/关卡选择/进度的新字由 `Home.ts`、`App.ts`、`Victory.ts`、`LevelView.ts`、`LevelProgress.ts` 等字符串字面量自动扫描；2026-12-16 启动页的「健康游戏忠告」「适龄提示」、8+ 弹窗正文（`本游戏为轻度休闲消除类游戏` 等）与 `我知道了` 由 `LaunchCopy.ts`/`LaunchUI.ts` 字符串自动扫描，`approved:false` 的 `reviewNote`（发布前待核说明）也会被扫描进子集——它不显示给玩家，但改写/移除会改变字数与 SHA，需按流程重建。TangYuan 源字体缺的 `·`/`½`/`−` 现已由 LXGW 子集合并补齐；ZCOOL 只缺调试用的 `½`。

## 许可与来源（必须随包/随仓库保留）

| 字体 | 源文件 | 源 SHA-256 | 许可文件 | 许可要点 |
| --- | --- | --- | --- | --- |
| LXGW WenKai Medium v1.530 | [GitHub release v1.530](https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Medium.ttf)（25,800,076 B） | `f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a` | `OFL-LXGWWenKai.txt`（5,171 B，SHA-256 `1a25e35d…`） | SIL OFL 1.1；保留字体名 `霞鹜`/`霞鶩`/`落霞孤鹜`/`落霞孤鶩`/`LXGW`；本子集已改名 `MimiKaiSubset`；保留版权/OFL；OFL 文本含 web font 子集附加许可但本产物不作为桌面可安装字体分发；上游 <https://github.com/lxgw/LxgwWenKai> |
| MaoKen TangYuan beta0.12 | `E:\Godot\Project\mimi\Assets\Fonts\TangYuan\MaoKenTangYuan-beta0.12-20210702.ttf`（2,881,764 B） | `ea4e2e85cc49ed7a0ea9f2347a9c5e6e9c3ea1a1c9130280796cceb77e0dc800` | `LICENSE-MaoKenTangYuan.txt`（12,126 B，SHA-256 `9d2362d6…`） | 含 Kosugi Maru (Apache-2.0)、Varela Round (OFL)、jf open huninn (OFL)、MaoKen TangYuan (OFL 1.1，保留名 `TangYuan`/`Tang Yuan`/`糖圆`)；子集改名 `MimiRoundedSubset`；整份 `LICENSE.txt` 原样保留 |
| ZCOOL KuaiLe | `E:\Godot\Project\mimi\Assets\Fonts\ZCOOLKuaiLe\ZCOOLKuaiLe-Regular.ttf`（1,514,968 B） | `812a6fc1fe54b6d73a419245c32dfeba8aa33104d5be90d1cf6af082007cb71d` | `OFL-ZCOOLKuaiLe.txt`（4,398 B，SHA-256 `53807846…`） | SIL OFL 1.1；子集改名 `MimiPlayfulSubset`；保留 OFL |

- 子集均由 `fontTools 4.67.0` 生成，保留字形轮廓/hinting/bbox（`recalc_bounds=False`、`recalc_timestamp=False`），保留 name 表版权/许可记录；仅改 family/full/PS 名称。
- 当前主字体 `mimi-rounded-subset.ttf` 另从 LXGW 子集合入 3 个字形；`tools/build-wechat.cjs` 会同时复制 `LICENSE-MaoKenTangYuan.txt` 与 `OFL-LXGWWenKai.txt` 到包内 `fonts/`，两份许可都必须保留。
- 分发时请把对应许可文件放在包内（如 `fonts/LICENSE-MaoKenTangYuan.txt`、`fonts/OFL-LXGWWenKai.txt`），不要只留本 README；如果同时发行多套字体，各自许可都要带。
- 源 TTF 未放入本目录（避免把 25.8MB 源字体塞进游戏包/仓库）；按上表 URL/旧工程路径可重新获取并校验 SHA-256。

## 重新生成 / 维护

先运行 `node tools/font-coverage.cjs`。构建会比对主字体（TangYuan）SHA-256 和当前 TypeScript 字符串（排除使用系统弹窗的 Platform.ts），并读取烘焙图集源码中的可见文字；报告要求主字体 `output_uncovered_count` 为 0。生成器保留原字符基线并扫描新增非 ASCII 字符。`tests/session.cjs` 另有烘焙图集文字覆盖回归。

脚本：`assets-wechat/fonts/tools/subset-fonts.py`。需要 Python 3.10+ 和 `fonttools==4.67.0`。本机用 DSH 自带 Python（`C:/Users/Administrator/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe`）+ `PYTHONPATH=E:\KamGame\Mimi\experiments\phase1-validation\deps`（实际 fontTools 4.67.0）生成；`preview/kit-fonttools` 内是 fontTools 4.69.1，用它重建会得到同大小、同字数但不同字节的 TTF（当前产物按 4.67.0 生成，SHA-256 `ff125d9f7601316a6c360becdda6cddca7e2e4d8a2ce45f4482efb3471a2d604`），两种版本不要混用。

```powershell
# 只重建主字体：用仓库已有的 LXGW 子集补齐 · ½ −
$py='C:/Users/Administrator/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe'
$env:PYTHONPATH='E:\KamGame\Mimi\experiments\phase1-validation\deps'
& $py E:\KamGame\Mimi\assets-wechat\fonts\tools\subset-fonts.py --skip-lxgw --skip-zcool
# 同步 Cocos 原生 TTF（保留 assets/art/maple/fonts/mimi-rounded-subset.ttf.meta 的 UUID fcec3719-1ac1-435a-8b00-aff51561b3cb）
Copy-Item E:\KamGame\Mimi\assets-wechat\fonts\mimi-rounded-subset.ttf E:\KamGame\Mimi\assets\art\maple\fonts\mimi-rounded-subset.ttf -Force
node tools/font-coverage.cjs
node tools/launch-ui-art.cjs   # 同步 launch manifest 的 font.sha256 / assetSha256 / synced

# 全量重建：需要 LXGW v1.530 源字体（下载后核对上表 SHA-256）；旧工程 TangYuan/ZCOOL 源字体路径写在脚本里
& $py E:\KamGame\Mimi\assets-wechat\fonts\tools\subset-fonts.py --lxgw-source <LXGWWenKai-Medium.ttf>
```

- TangYuan 源字体缺 `·`/`½`/`−` 时，脚本把 LXGW 子集裁成这 3 个字形、缩放到 TangYuan 的 1024 UPM，再用 `fontTools.merge` 合并；报告写入 `missing_from_source`（3）、`output_uncovered_count`（0）和 `merged_glyphs`（来源文件/哈希/字符）。若 LXGW 子集不存在会报错，先重建或提供已有文件。
- 脚本输出 `subset-report.json`、`charset.txt`、`mimi-characters.json`；只重建部分字体时会保留报告中其他字体的旧条目，并补上 `output_uncovered_count`。
- 同步：`assets/art/maple/fonts/mimi-rounded-subset.ttf`（Cocos 原生 Prefab Label 绑定，TTF UUID `fcec3719-1ac1-435a-8b00-aff51561b3cb`）必须与 `assets-wechat/fonts/mimi-rounded-subset.ttf` 逐字节相同；重建后复制同一 TTF、保留 `.meta`，核对两份 SHA-256 相同且 `launch-ui-art.manifest.json` 的 `font.synced=true`。`tools/font-coverage.cjs` 校验 `assets-wechat/fonts` 的报告/SHA 与源码覆盖；`tools/launch-ui-art.cjs` 会校验两份 TTF 并写入 launch manifest。
- **缺字检查**：主字体要求最终 461 字符全覆盖；ZCOOL 的 `½` 允许源字体缺失；新增文案（包括烘焙到图集的工具名、「胜利」「下一波」与启动页忠告/适龄弹窗）若出现所有字体都没有的字，会体现在报告缺字中，必须换字/换字体/补回退。
- 源字体/许可变更：记录新版本、新 SHA-256、保留旧许可；不要覆盖删掉许可文本。
- 若后续改用“只裁当前用字”的更小策略：先保证所有 UI 文案（含错误/加载/分享及烘焙图集文字）都扫描到，再跑真机缺字截图；不要只依赖本文件里的静态清单。

## 文件清单

```text
assets-wechat/fonts/
  mimi-rounded-subset.ttf        # 当前主字体，129,852 B，family MimiRoundedSubset（461/461；· ½ − 来自 LXGW）
  mimi-kai-medium-subset.ttf     # 备选/补字来源，133,112 B，family MimiKaiSubset
  mimi-playful-subset.ttf        # 备选，39,292 B，family MimiPlayfulSubset（缺 ½）
  OFL-LXGWWenKai.txt
  LICENSE-MaoKenTangYuan.txt
  OFL-ZCOOLKuaiLe.txt
  charset.txt                    # 461 字符全集（含烘焙图集用字）
  mimi-characters.json           # 扫描结果 + 源码 hash
  subset-report.json             # 生成报告（SHA-256/大小/缺字）
  README.md
  tools/subset-fonts.py
```

字形样张：`docs/wechat/evidence/font-specimen.png`（TangYuan 主字体 normal、LXGW normal/bold、ZCOOL、Windows 系统回退；含历史 226 字符扫描基线）。
