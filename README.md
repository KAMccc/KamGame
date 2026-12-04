# KamGame

## 紫苏来收纳

一款面向手机浏览器的场景收纳游戏。点击物品完成分类订单，暂时用不到的物品会进入暂存格。支持撤回最近一次暂存、拖动和缩放场景，以及同一浏览器内自动续玩。

### 本地试玩

直接用 Chrome 或 Edge 打开 [游戏入口](Window-Nook/index.html)，或在仓库根目录用 Python 启动本地服务。网页运行无需安装 npm 依赖。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

启动后在浏览器访问本机端口 8080 下的 `/Window-Nook/`。

### 开发与验证

- [core.js](Window-Nook/core.js) 管理订单、暂存、通关与存档。[levels.js](Window-Nook/levels.js) 定义关卡。[game.js](Window-Nook/game.js) 处理界面与输入。
- [art](Window-Nook/art) 存放运行素材。[道具生成工具](Window-Nook/tools/build-prop-variants.py) 读取 [素材源图](Window-Nook/tools/source-art) 和 [道具配置](Window-Nook/tools/prop-variants.json)，运行该工具需要 Python、NumPy 和 Pillow。
- 在仓库根目录运行规则测试。

```sh
node --test Window-Nook/core.test.cjs
```

## 雾沼守灯 · Mosslight Expedition

一款八关的卡牌守塔游戏。战前选择补给，战斗中开包部署英雄，守住信标后继续远征。

用 Unity Hub 添加 [MosslightExpedition](MosslightExpedition) 目录，选择 Unity `6000.4.10f1`，打开 [BattleDemo](MosslightExpedition/Assets/Scenes/BattleDemo.unity) 场景后点击 Play。[项目说明](MosslightExpedition/README.md)

在仓库根目录运行战斗规则测试。

```sh
dotnet run --project MosslightExpedition/Tests/BattleRun.Tests.csproj -c Release
```
