# Mimi 微信小游戏字体子集（2026-12-14）

本目录是给微信小游戏用的 **OFL 授权字体子集 + 许可文本 + 可复现脚本**，不是 Cocos 的 `assets/` 资源目录；请把它复制/构建到微信代码包的 `fonts/` 下，使 `wx.loadFont('fonts/...ttf')` 能找到（或由构建脚本完成复制）。源码、素材、工程设置均未改动。

## 推荐结论

| 文件 | 来源 | 内部 family | 大小 | 覆盖本游戏字符 | 评价 |
| --- | --- | --- | ---: | --- | --- |
| **`mimi-kai-medium-subset.ttf`** | LXGW WenKai Medium v1.530（霞鹜文楷，OFL 1.1） | `MimiKaiSubset` | **133,112 B（约 130 KiB）** | **274/274（全覆盖）** | **推荐**：楷体风格最接近当前 `KaiTi`，`·`、`−`、`½`、`–`、`…` 全部有字形；Medium 本身已偏重，配合现有 `strokeText` 描边足够 |
| `mimi-rounded-subset.ttf` | 旧工程 MaoKen TangYuan beta0.12（OFL 1.1） | `MimiRoundedSubset` | 70,528 B（约 69 KiB） | 271/274，缺 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212) | 圆润可爱、许可已在旧工程验证；但缺的 `·` 和 `−` 是正式玩法文案（“下一击 · 猫名”“−伤害”），会回退到系统字体、风格不一致；需接受或改文案/换字，不作为首选 |
| `mimi-playful-subset.ttf` | 旧工程 ZCOOL KuaiLe（站酷快乐体，OFL 1.1） | `MimiPlayfulSubset` | 39,292 B（约 38 KiB） | 273/274，只缺 `½`(U+00BD) | 活泼风格；`½` 只用于调试“慢放”标题（`Game.ts:956`），正常玩法完整；若不想用 LXGW，这是更稳的旧工程备选（或把 `½` 改成 `1/2`） |

> 三个字体都做了 name table 改名（不冒用 OFL 保留字体名），并保留版权/OFL 记录；文件名、SHA-256、源字体版本见 `subset-report.json` 与下文。字体子集**只是把现有 226 个游戏字符 + ASCII + 常用标点裁进来**，不等于完整字库；新增文案后要重跑（见“维护”）。

字形样张（Chrome 渲染，含 274 字符全集）：`E:\KamGame\Mimi\docs\wechat\evidence\font-specimen.png`。样张里 LXGW 的 normal / bold 两行可对比粗体合成效果；三套字体均无豆腐块。

## 怎么在微信里用

1. **放置文件**：把 `mimi-kai-medium-subset.ttf`（以及 `OFL-LXGWWenKai.txt`）放到最终微信代码包根目录的 `fonts/` 下，例如：
   ```text
   build/wechatgame/
     game.js
     fonts/
       mimi-kai-medium-subset.ttf
       OFL-LXGWWenKai.txt
   ```
   Cocos Creator 的 `build-templates/wechatgame/` 会把文件复制进构建产物（可在 `E:\KamGame\Mimi\build-templates\wechatgame\fonts\` 放一份，或由构建脚本复制）。**不要**只放在 `assets-wechat/fonts` 里就期待它进包：它不在 Cocos `assets/` 下，不会被自动打包。
2. **加载**（在第一次 `render()` 画文字之前调用；`wx.loadFont` 同步返回 family 或 `null`）：
   ```ts
   // platform/fonts.ts 示意
   let family: string | null = null;
   export function loadGameFont(): string | null {
     try {
       if (typeof wx !== 'undefined' && typeof wx.loadFont === 'function') {
         family = wx.loadFont('fonts/mimi-kai-medium-subset.ttf'); // 代码包相对路径，不要以 / 开头
       }
     } catch (e) {
       family = null;
     }
     return family; // 成功时通常为 "MimiKaiSubset"；失败/null 保留系统回退
   }
   export function fontStack(size: number, useBold: boolean): string {
     const fallback = 'KaiTi, STKaiti, "Microsoft YaHei", sans-serif';
     return (useBold ? 'bold ' : '') + size + 'px ' + (family ? `"${family}", ` : '') + fallback;
   }
   ```
   - 官方 `wx.loadFont` 页未标最低基础库；请 `typeof wx.loadFont === 'function'` 保护。**建议以目标基础库/真机实测为准**；它会返回成功加载的 family，失败返回 `null`（此时别把 `family` 拼成 `"null"`，直接走系统回退）。
   - 路径：`fonts/mimi-kai-medium-subset.ttf` 是相对代码包根目录的路径（`wx.loadFont` 支持本地路径/代码包路径）；如果某版本要求带前导 `/` 或 `wxfile://`，真机试一次并保留回退。
   - 返回的 family 可能随微信版本/实现变化；优先用**返回值**拼 `c.font`（上例），别只硬编码 `"MimiKaiSubset"`。
   - **字重**：LXGW Medium 的 `OS/2.usWeightClass=500`；现有 `txt()` 用 `bold`。样张显示 Chrome 的 `bold` 会合成加粗、可读；但微信真机可能不合成、也可能按 500 匹配。建议先按 **normal 权重**（Medium 轮廓 + 现有 `strokeText` 标题描边）测试，若偏细再试 `bold`/500；最终以真机截图定。TangYuan/ZCOOL 是 400，`bold` 同样依赖合成。
   - 字体栈最后务必保留 `KaiTi, STKaiti, "Microsoft YaHei", sans-serif`：即使加载失败或字体缺个别符号（如 TangYuan 的 `·`/`−`），系统字体仍能补字，不会方块；但混用会风格不一致。
   - 加载页的 Cocos `Label` 不在这套字体控制内；如要统一，用同一 family 单独测 `Label` 或把加载页改为自绘。
3. **验收**：
   - 模拟器 + 真机各截一张含全部 20 招式名、4 猫名、5 档位、`·`、`−`、`½`、`–`、`…`、`，`、伤害数字、暂停/按钮的图；
   - 确认 `wx.loadFont` 返回非空、文字确实变成楷体/自定义字形（不是系统黑体）；
   - 故意删掉字体文件/传错路径：回退系统字体、无异常、无方块；
   - 记录字体加载耗时与包体增量（加 133KB 对主包 4MB 限制很轻，但仍计入）。

## 字符集（2026-12-14 扫描）

- 来源：`assets/scripts/*.ts` 全部源码（含注释）CJK **155** 个、字符串字面量非 CJK **71** 个，合计 226 个游戏字符；见 `docs/wechat/evidence/mimi-characters.json`、`assets-wechat/fonts/mimi-characters.json`。
- 子集额外加入：完整可打印 ASCII（`0x20–0x7E`）+ 常用中文标点 `，。、；：？！“”‘’（）《》【】—…·￥`；共 **274** 字符（`charset.txt`）。
- 这 226 个字符已经包含 `·`(U+00B7)、`½`(U+00BD)、`−`(U+2212)、`–`(U+2013)、`…`(U+2026)、`，`(U+FF0C) 等全部当前文案符号；**不要**只按 ASCII 或旧工程 `keep_ranges` 裁。
- 若后续改文案/加提示/分享文案：重新扫描源码 → 检查新字符是否在字体 cmap 中（脚本会报 `missing_from_source`）→ 重跑子集 → 真机复查。若自由输入/多语言/远程文案，需重新设计字符范围，不能只靠当前扫描。
- 当前源码中这些字符的来源：`½` 只在 `Game.ts:956`（调试慢放标题），`·` 在 `Game.ts:950`（“下一击 · 猫名”），`−` 在 `Game.ts:892`、`987`（伤害数字），`–` 在 `Catalog.ts:8`（档位 2–3 等），`…` 在 `FourPaws.ts:95`（加载提示）。所以 TangYuan 缺的 `·`/`−` 属于正式文案；ZCOOL 只缺调试用的 `½`。

## 许可与来源（必须随包/随仓库保留）

| 字体 | 源文件 | 源 SHA-256 | 许可文件 | 许可要点 |
| --- | --- | --- | --- | --- |
| LXGW WenKai Medium v1.530 | [GitHub release v1.530](https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Medium.ttf)（25,800,076 B） | `f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a` | `OFL-LXGWWenKai.txt`（5,171 B，SHA-256 `1a25e35d…`） | SIL OFL 1.1；保留字体名 `霞鹜`/`霞鶩`/`落霞孤鹜`/`落霞孤鶩`/`LXGW`；本子集已改名 `MimiKaiSubset`；保留版权/OFL；OFL 文本含 web font 子集附加许可但本产物不作为桌面可安装字体分发；上游 <https://github.com/lxgw/LxgwWenKai> |
| MaoKen TangYuan beta0.12 | `E:\Godot\Project\mimi\Assets\Fonts\TangYuan\MaoKenTangYuan-beta0.12-20210702.ttf`（2,881,764 B） | `ea4e2e85cc49ed7a0ea9f2347a9c5e6e9c3ea1a1c9130280796cceb77e0dc800` | `LICENSE-MaoKenTangYuan.txt`（12,126 B，SHA-256 `9d2362d6…`） | 含 Kosugi Maru (Apache-2.0)、Varela Round (OFL)、jf open huninn (OFL)、MaoKen TangYuan (OFL 1.1，保留名 `TangYuan`/`Tang Yuan`/`糖圆`)；子集改名 `MimiRoundedSubset`；整份 `LICENSE.txt` 原样保留 |
| ZCOOL KuaiLe | `E:\Godot\Project\mimi\Assets\Fonts\ZCOOLKuaiLe\ZCOOLKuaiLe-Regular.ttf`（1,514,968 B） | `812a6fc1fe54b6d73a419245c32dfeba8aa33104d5be90d1cf6af082007cb71d` | `OFL-ZCOOLKuaiLe.txt`（4,398 B，SHA-256 `53807846…`） | SIL OFL 1.1；子集改名 `MimiPlayfulSubset`；保留 OFL |

- 子集均由 `fontTools 4.67.0` 生成，保留字形轮廓/hinting/bbox（`recalc_bounds=False`、`recalc_timestamp=False`），保留 name 表版权/许可记录；仅改 family/full/PS 名称。
- 分发时请把对应许可文件放在包内（如 `fonts/OFL-LXGWWenKai.txt`、`licenses/` 或根目录），不要只留本 README；如果同时发行多套字体，各自许可都要带。
- 源 TTF 未放入本目录（避免把 25.8MB 源字体塞进游戏包/仓库）；按上表 URL/旧工程路径可重新获取并校验 SHA-256。

## 重新生成 / 维护

先运行 `node tools/font-coverage.cjs`。构建会比对主字体 SHA-256 和当前 TypeScript 字符串，排除使用系统弹窗的 Platform.ts。生成器保留原字符基线并扫描新增非 ASCII 字符。主字体许可直接使用本目录的 OFL 文件。

脚本：`assets-wechat/fonts/tools/subset-fonts.py`。需要 Python 3.10+ 和 `fonttools==4.67.0`（本次用 bundled Python + `pip install --target ... fonttools==4.67.0`，未改系统 Python）。

```powershell
# 1) 下载 LXGW WenKai Medium v1.530 并核对 SHA-256（见上表）
# 2) 安装 fontTools 到本地产物目录（不改系统 Python；已在 .gitignore/可随时删除）
$py='C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe'
& $py -m pip install --quiet --target E:\KamGame\Mimi\docs\wechat\evidence\pydeps fonttools==4.67.0
$env:PYTHONPATH='E:\KamGame\Mimi\docs\wechat\evidence\pydeps'
# 3) 运行（--lxgw-source 指向下载的 TTF；旧工程 TangYuan/ZCOOL 路径写在脚本里，可用 --skip-* 跳过）
& $py E:\KamGame\Mimi\assets-wechat\fonts\tools\subset-fonts.py --lxgw-source <LXGWWenKai-Medium.ttf> --skip-tangyuan --skip-zcool
```

- 脚本输出 `subset-report.json`（源/产物 SHA-256、字节数、缺失字符）、`charset.txt`、`mimi-characters.json`。
- **缺字检查**：脚本要求 LXGW 子集覆盖全部 274 字符（否则报错）；TangYuan/ZCOOL 允许源字体缺字但在 `missing_from_source` 记录；新增文案若出现源字体没有的字，会出现在这里，必须换字/换字体/补回退。
- 源字体/许可变更：记录新版本、新 SHA-256、保留旧许可；不要覆盖删掉许可文本。
- 若后续改用“只裁当前用字”的更小策略：先保证所有 UI 文案（含错误/加载/分享）都扫描到，再跑真机缺字截图；不要只依赖本文件里的 226 个静态清单。

## 文件清单

```text
assets-wechat/fonts/
  mimi-kai-medium-subset.ttf     # 推荐，133,112 B，family MimiKaiSubset
  mimi-rounded-subset.ttf        # 备选，70,528 B，family MimiRoundedSubset（缺 · ½ −）
  mimi-playful-subset.ttf        # 备选，39,292 B，family MimiPlayfulSubset（缺 ½）
  OFL-LXGWWenKai.txt
  LICENSE-MaoKenTangYuan.txt
  OFL-ZCOOLKuaiLe.txt
  charset.txt                    # 274 字符全集
  mimi-characters.json           # 扫描结果 + 源码 hash
  subset-report.json             # 生成报告（SHA-256/大小/缺字）
  README.md
  tools/subset-fonts.py
```

字形样张：`E:\KamGame\Mimi\docs\wechat\evidence\font-specimen.png`（LXGW normal/bold、TangYuan、ZCOOL、Windows 系统回退；含 274 字符全集）。
