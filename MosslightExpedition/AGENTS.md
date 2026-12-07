# 萝卜镇守卫（雾沼守灯 B4）工程约定

适用于本目录及其子目录。仓库级约定见 [KamGame AGENTS.md](../AGENTS.md)。当前可玩流程、技能参数和 Windows 构建入口见 [B4 战斗 Demo](Docs/B4-Battle-Demo.md)。以本次明确的需求和当前工程实现为准。

## 工程与输出

- 所有会话的正式修改统一写入本 Unity 工程 `KamGame/MosslightExpedition`。当前版本从 [B4BattleDemo 场景](Assets/Scenes/B4BattleDemo.unity) 开始。需要验证独立美术方案时，在统一输出目录的 `Previews` 子目录放预览，确认后在这里接入正式素材和逻辑。
- 日常 Windows 试玩构建统一使用 KamGame 根目录下的 `outputs/MosslightExpedition/Windows/Carrot-Town.exe`。需要留档的版本通过 `-b4-output` 输出到 `outputs/MosslightExpedition/Archive/<版本名>/`。旧试玩包和素材样机保留原路径，便于回看已有对照。
- GitHub 源码从 KamGame 根仓库提交到 `KAMccc/KamGame` 的 `main`。用 `git -C <KamGame 根目录>` 确认操作的是父仓库，内层 Unity Git 历史留作旧版本索引。提交包括本工程的源码、运行素材、配置、工具、测试和许可。

## 战斗动作与技能标准

本标准适用于后续所有战斗技能，覆盖英雄普攻、职业技能、怪物攻击和战场技能包。战斗尺寸下的辨识度、动作与特效的衔接、画面与判定的一致性都属于验收内容。

1. **先定义动作和判定。** 写清前摇、出手、命中或生效、持续和收招中适用的阶段。标出出手锚点、目标或范围，以及玩家靠什么反馈知道生效了。调整现有表现时，以已确认的玩法参数为基线。
2. **先选素材，再做小样。** 优先查看工程内 [PixelFX 和 PVFX Foundry 图集](Assets/Resources/BattleArt/PixelFx)，需要新图集时参考本机 `pixelfx` 技能和 [B4 导出脚本](Tools/mistwatch-pixelfx-b4.mjs)。根据武器材质、攻击方式和技能用途选形状、颜色与节奏。效果方向待定或收到美术反馈时，用同一角色、姿势、背景和局内比例并排预演候选，把前摇、接触、余韵或持续状态放在同一段里看。
3. **把特效接到实际动作。** 用出手帧的弓口、杖头、刀刃或盾沿作锚点，飞行物首帧与发射闪光共享该锚点。翻面、斜向旋转和视口缩放后继续对齐。命中反馈跟随实际接触点和判定时机。持续类技能在整个有效期保留低干扰的状态提示，每次格挡、治疗或跳伤另给短反馈。范围和落点提示对齐实际判定，并给角色剪影和武器细节留出空间。
4. **用实机确认画面。** 进 Unity，在局内原比例看一轮完整动作，再核对关键帧。定向攻击覆盖上下左右和四个斜向，检查出手贴合、轨迹及命中。范围、持续或被动技能覆盖对应的目标、范围边缘、重复触发和结束时机。再抽看一次多单位同屏，确认能辨认施法者、持续状态和命中对象。触发测试与视觉检查分别记录。
5. **留下可复查的结果。** 接入或改动战斗技能时，从 KamGame 根目录运行 `dotnet run --project MosslightExpedition/Tests/B4/B4Battle.Tests.csproj -c Release`。可用 Windows 版的 `-b4-fx-directions` 重播内置八方向用例，用 `-b4-smoke` 检查试玩入口。预演和正式接入分别标注，交付时给出适用的实机对照或录像，并说明实际测到的范围。若用户已确认新标准或出现可复用的偏差原因，更新本文件对应位置。

## 已确认案例

**狐狸盾卫，2026-12-07。采用 A「铁盾重撞」普攻 + B「青纹护盾」技能。**

- 上一版的青色弧光让盾击像一道能量斩，网格半罩又盖住盾形和叶纹。验收重点放在触发和方向，漏了用局内尺寸并排看完整动作和连续格挡。
- A 让实体盾做主动作。出手时盾沿掠过暖金反光，真实接触时由 PixelFX `Blunt Hit` 和短沙尘给撞击重量。
- B 用贴合大盾轮廓的青光表示持续防御。每次受到攻击时，盾沿重新扫光，再叠加青白短波；可复用 PixelFX `Parry` 和 Foundry `ward-block`。实机检查同时看盾面图案、架盾期间的常态和连续格挡时的变化。
- 该组合已接入 [B4 特效播放代码](Assets/Scripts/B4/B4BattleView.Effects.cs) 并通过 Windows 冒烟和八方向验证。历史本机证据在 KamGame 的 `outputs/Mosslight-B4-Fox-Shield/fox-shield-unity.png`。
