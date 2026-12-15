# 庭院战斗怪物

[打开离线演示](preview/Monsters.html) · [动作分镜](preview/keyframes.png) · [320×568 待机](preview/short-idle.png) · [短屏抱起](preview/short-hug.png) · [熊掌细节](preview/held.png)

本目录独立于 Creator 的 assets。当前主游戏继续使用原怪物。预览把工作区的 Game、Session、GardenLayout、Catalog 和四猫动作打包到同一页，构建时只在内存里替换两个绘制点。选择「抱起」会停在 1674 ms，可在暂停时切换怪物、切换屏幕或拖动时间轴。查看全屏终极请点「看全屏」。预览中的固定连通块、剩余值和调试控制仅供演示。

## 接入绘制

运行时只需 [Monster.ts](runtime/Monster.ts) 和 [monsters.png](art/monsters.png)（627×627，RGBA）。[纸箱分层源图](art/parcel-source.png) 为新绘素材，灰毛团取自 [pic.png](../assets/art/pic.png) 的原始 1:1 像素和 Game 中的第 6 号裁切路径。图集空白处另存一块同源毛色作眼皮。巨熊继续使用原有 [embrace.png](../assets/art/embrace.png)。

合并时将运行模块纳入脚本目录，图集按项目原有 raw ImageAsset 方式加入 art 分包、素材键及压缩校验流程。只加载运行图集。由绘制层持有同一份 `kind: MonsterKind`（`'gray'` 或 `'parcel'`）和已加载的 `sheet`。怪物选择交给外部场景，模块不指定波次或关卡。可参考 [独立预览适配代码](build.cjs) 的两个 onLoad 注入点，正式接入无需保留源码替换脚本。

1. 在 [Game.ts](../assets/scripts/Game.ts) 的 `enemy(t)` 开头接管原绘制，缺图时保留原回退。保持原有裁切、相机、1.17 倍待机缩放、猫和冲击特效顺序。不要重复画脚底阴影。

```ts
if (sheet && kind) {
  const a = state.attack;
  const duration = a ? durations[state.active][a.k] : 0;
  return drawMonster(c, sheet, kind, state, t, duration, supportsFilter);
}
```

2. [BallAndBear.ts](../assets/scripts/BallAndBear.ts) 的 `stamp` 中，在 `c.drawImage(im, ...)` 后、同一次 `c.restore()` 前调用。让该闭包读到与上一步相同的 sheet 和 kind。保留抱抱原图的位移、缩放和旋转，遮罩沿熊掌和蝴蝶结裁切。灰毛团直接用原图。

```ts
if (im === A.embrace && sheet && kind === 'parcel') {
  drawHeldParcel(c, sheet, l - ax, t - ay, w, h);
}
```

## 时间与范围

- `t` 为原招式局部毫秒，已扣除换猫延迟。待机传 -1。模块只读取 now、active、s.hp、s.max、attack.k、hits[].t/done。无计时器、随机数、结算、碰撞、棋盘或镜头写入。可用 `poseAt(state, t, duration)` 读取当前演出状态。
- 地面基准 (410, 344)，沿用原来的上下浮动、五档击退和橘猫升龙轨迹。灰毛团眨眼、顶毛和两侧蓬毛分别运动，受击压缩、离地再落下。纸箱精分后沿、探头、前壁与小爪四层，受击缩回。剩余目标值不高于 2/3、1/3 时分别增加裂口和翻起的封条。只表现目标进度，不减伤。关卡目标可由宿主换算为剩余比例。
- 目标归零仍等最后一次命中，再按招式余时播放翻滚或碎箱逃跑。布偶终极在 1550 ms 正常结算，[1550, 1798) ms 隐去地面怪物和阴影，1798 ms 恢复并从释放帧计算受击。松手时原有前景爱心和爆闪会短暂遮住角色。

## 本地复测

在 Mimi 目录运行，使用项目已有 Node 依赖和 Chrome 或 Edge。首次打包源图或更新轮廓时为构建命令增加 `--pack`。普通构建直接读取已保存的 PNG。输出全部写入本目录的 preview，离线页包含庭院与全部猫图，不进游戏包。

```powershell
node node_modules/typescript/bin/tsc -p battle-monsters
node battle-monsters/build.cjs
node battle-monsters/verify.cjs
node battle-monsters/sheet.cjs
```

[独立检查结果](preview/results.json)覆盖两种怪物各 20 招，逐击对照原绘制分支的对局状态、棋盘与结算时间，逐招检查退场及最后命中后 79 ms 的目标区外像素。另查 320×568、360×640、390×844 布局、抱起边界、Canvas 路径回退和预览控制。像素对照使用 Chrome 软件 Canvas，同一时刻重绘后取样。测试用固定棋盘，只验证演出接入，未覆盖并行开发的关卡规则。

[工程基线](preview/baseline-test.log)和[归档比对](preview/baseline-archive.log)在工作区临时副本完成，基线没有接入本模块。尚未修改 Creator 导入配置、构建微信包或在模拟器和真机验证。正式合并后仍需检查图集压缩、分包体积、1× 动态纹理及真机可读性。

