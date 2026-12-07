# 雾沼守灯 · Mosslight Expedition

## 当前开发 · 萝卜镇守卫（B4）

在 Unity `6000.4.10f1` 中打开本工程，再打开 [B4BattleDemo 场景](Assets/Scenes/B4BattleDemo.unity) 并点击 Play。试玩从菜园的「开园迎敌」进入五波守卫战。操作、技能与验证见 [B4 战斗 Demo](Docs/B4-Battle-Demo.md)，后续迭代规则见 [AGENTS.md](AGENTS.md)。

在 Unity 菜单选择 **Mosslight → Build B4 Windows Demo**，或批处理调用 `B4BattleBuild.MakeWindows`。默认生成 KamGame 根目录下的 `outputs/MosslightExpedition/Windows/Carrot-Town.exe`，可通过 `-b4-output` 保留指定版本。所有正式改动汇入本 Unity 工程，由 KamGame 根仓库同步 GitHub。

## Combat26 · 试玩

启动 Windows 版后进入战前补给，选包再开始守塔。点击可伤敌或开包，按住鼠标左键划过落地的补给包也能开包。

远征共八关。守住信标并清掉来敌即可胜利。结算后可以进入下一关备战，通关进度和天赋保存在本机。

## 工程与版本

Classic Combat26 使用同一 Unity 工程的 [BattleDemo 场景](Assets/Scenes/BattleDemo.unity)。

原独立仓库的 `combat26` 标签记录迁入时的版本。Unity 缓存和机器本地设置由 `.gitignore` 排除。

- Windows 可从 Unity 菜单 **Mosslight → Build Windows Demo** 构建。批处理入口为 `BattleBuild.MakeWindows`。
- WebGL 需安装同版本 Web 模块，批处理入口为 `BattleBuild.MakeWeb`。模板在 `Assets/WebGLTemplates/Mosslight`。
- Android 需安装同版本 Android 模块，批处理入口为 `BattleBuild.MakeAndroid`。
- 批处理入口均接受 `-battleOutput`，Windows 和 Android 传成品文件路径，WebGL 传输出目录。
- 战斗回归测试可运行 `dotnet run --project Tests/BattleRun.Tests.csproj -c Release`。

`Assets/Scripts/BattleRun.cs` 定义单位和战斗规则，`BattleRun.Stages.cs` 定义八关的波次与难度。界面、画面和输入由 `BattleDemoView` 及其分文件负责。

## 替换资源

将 PNG 放进 `Assets/Resources/BattleArt`。Unity 按文件名自动加载，导入器会设置透明图、滤波和平铺。单位帧后缀 `_0` 到 `_3` 依次是待机、攻击、受击和倒地。缺少动作帧时使用静态帧配合受击染色和退场淡出。

| PNG 文件名 | 位置 |
|---|---|
| `ally_guard_0.png` 到 `ally_guard_3.png` | 钟盾卫 |
| `ally_ranger_0.png` 到 `ally_ranger_3.png` | 芦弓斥候 |
| `ally_spark_0.png` 到 `ally_spark_3.png` | 守灯人 |
| `ally_medic_0.png` | 药剂师 |
| `enemy_grub_0.png` 到 `enemy_grub_3.png` | 苔角爬兽 |
| `enemy_spitter_0.png` 到 `enemy_spitter_3.png` | 赤莓蛛 |
| `enemy_brute_0.png` 到 `enemy_brute_3.png` | 枯芦壳 |
| `enemy_warden_0.png` | 荒沼守卫 |
| `sand_tile.png` / `arena.png` | 平铺底土 / 可选整幅战场背景 |
| `tower_idle.png` / `tower.png` / `tower_ruin.png` | 未点燃、作战中与倒塌信标 |
| `pack_lantern.png` / `pack_ember.png` | 两种封口卡包，带 `_open` 后缀的文件绘制开包效果 |

`Tools/mistwatch-import.ps1` 按原素材包清单核对 SHA-256 并导入 40 张原始 PNG。药剂师和荒沼守卫使用内置 ImageGen 补绘。药剂师以守灯人和战斗样机为参考，画浅苔绿与灰紫斗篷、玻璃药瓶和芦枝杖。荒沼守卫以枯芦壳和战斗样机为参考，画破木兜帽、扭曲木根前肢、铜色鹿枝和余烬眼缝。两张均为可透明叠加的独立游戏单位图。
