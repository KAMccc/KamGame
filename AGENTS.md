# KamGame 工作约定

适用于仓库根目录及其游戏工程。[README.md](README.md) 列出游戏入口和测试命令。

## 游戏开发资源查询

- 需要找游戏素材、精灵图与动画工具、图片压缩方案、关卡编辑器、音效或游戏框架时，可先查 [MagicTools 本地索引](references/magictools/README.md)。按目录浏览，或在仓库根目录运行 `rg -in "spritesheet|compression|animation|audio" references/magictools/README.md`，按需替换关键词。
- 本地副本缺失时可直接查 [MagicTools 官方仓库](https://github.com/ellisonleao/magictools)。需要更新已有副本时，在根目录运行 `git -C references/magictools pull --ff-only`。
- MagicTools 只提供资源线索。采用具体工具或素材前，查阅其官方说明，核对项目兼容性、商用授权和署名要求。

## 发布与 GitHub 同步

用户要求发布游戏时，同一次交付应完成游戏发布和 GitHub 源码同步。用户指定仅本地、仅打包或暂缓推送时，按该范围执行。

1. 确认本次发布的游戏与改动。核对工作区和暂存区，将本次发布需要的源码、运行素材、配置、生成工具、测试、相关文档及第三方许可纳入提交。逐项检查暂存路径，隔离无关改动。
2. 运行 [README.md](README.md) 中对应游戏的测试。按该游戏的现有流程打包、发布并验证目标版本；发布《紫苏来收纳》时使用 `js-game-publish` 技能。
3. 使用普通推送将已验证的发布源码提交同步到 `KAMccc/KamGame` 的 `main`。推送前确认 `origin` 为 `https://github.com/KAMccc/KamGame.git`，推送后用 `git ls-remote origin refs/heads/main` 核对远程提交。交付时给出玩家入口和 GitHub 提交号，并如实报告未完成的步骤。

## 提交范围

- 《紫苏来收纳》的工程在 `Window-Nook/`。运行所需素材和可复用的素材源图随源码提交。
- 《雾沼守灯》的工程在 `MosslightExpedition/`。在同时保留独立 Unity Git 仓库的老工作区，先检查内层仓库的新增文件和改动，再按文件路径将发布内容导入 KamGame 根仓库。用 `git ls-files --stage` 确认游戏文件都作为普通文件提交，保护内层仓库的索引和历史。
- `outputs/`、预览和实验产物、构建包、发布凭据、`JS-GAMES.md`、Unity 缓存、本机配置、日志及密钥留在本地。源代码仓库用于版本管理，玩家端产物沿用各游戏的发布位置。
