# KamGame

## 大黄蜂 · 残庭之战

第三人称 3D 同人首领战原型。用支持 WebGL 2 的 Chrome 或 Edge 打开[游戏入口](Moonveil/index.html)即可离线试玩。默认锁定丝之母。按 WASD 移动，拖动画面自由观察，Tab 重新锁定。按住 J 连斩，空格跳跃，空中按 J 下击，Shift 闪避，Q 消耗 6 格丝回血。详见[玩法与打包说明](Moonveil/README.md)。

```sh
node --test Moonveil/core.test.cjs Moonveil/chase.test.cjs
node Moonveil/pack.cjs
```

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

## 萝卜镇守卫 · Mosslight Expedition

当前 B4 版从菜园进入十关守卫战，每关十波，战斗中开包部署动物英雄、释放战场技能。同一工程也保留雾沼守灯的八关远征模式。

用 Unity Hub 添加唯一正式工程 [MosslightExpedition](MosslightExpedition)，选择 Unity `6000.4.10f1`，打开 [B4BattleDemo](MosslightExpedition/Assets/Scenes/B4BattleDemo.unity) 后点击 Play。B4 Windows 试玩版统一输出到 `outputs/MosslightExpedition/Windows/Carrot-Town.exe`。[项目说明](MosslightExpedition/README.md)

在仓库根目录运行战斗规则测试。

```sh
dotnet run --project MosslightExpedition/Tests/B4/B4Battle.Tests.csproj -c Release
dotnet run --project MosslightExpedition/Tests/BattleRun.Tests.csproj -c Release
```
