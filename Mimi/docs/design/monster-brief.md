# 《喵了个咪 · 四猫出击》灰毛团与纸箱精制作提示词

请在本机 E:/KamGame/Mimi 的 Cocos Creator 3.8.8 + TypeScript 工程内，分步制作两种战斗怪物。先读 [本地交接](../../README.md)、[协作约定](../../AGENTS.md)、[迁移记录](../wechat/migration-handoff.md)、[实装界面](../ui/README.md) 和 [五关验证说明](garden-levels.md)，检查当前 Git 状态。保留工作区已有的全部修改和新文件。旧 Godot 工程、FourPaws 和其他游戏都不改。

## 先看画面和动作

用[战斗中截图](../ui/garden-mid.png)和[短屏截图](../ui/garden-short.png)核对现有猫咪比例、庭院暖色水彩质感、脚底阴影、角色轮廓和受击空间。阅读 [Game.ts 的 enemy 和 sprite](../../assets/scripts/Game.ts)、[布偶猫终极动画](../../assets/scripts/BallAndBear.ts)以及 [GardenLayout](../../assets/scripts/GardenLayout.ts)。保留现有四猫造型、20 招、攻击节奏、命中点和镜头效果。

- 灰毛团。保留当前怪物原形、黄眼、蓬松灰毛和夸张表情。做自然眨眼、待机抖毛、轻击弹跳、重击翻滚、退场。保留原素材，新增动作可单独叠加。
- 纸箱精。暖棕色快递纸箱带猫爪封条，圆眼睛和两只小爪子从箱内探出，具有可爱的胆小神态。做待机探头、受击缩回、箱盖弹起、逐步破损、炸箱逃跑。箱体上的封条可呼应[棋盘纸箱](../../preview/levels/stage-1.png)。通过眼睛、箱盖与身体轮廓明显区分角色和棋盘障碍物。

怪物只做表现。没有主动攻击、减伤、回合技能、棋盘干扰或额外胜负条件。破损程度跟随已完成的关卡进度。收集关按收集进度显示，伤害关按有效伤害显示。技能最后一击后再退场，最后一步成功优先于失败。第 1、5 关建议预览纸箱精，其余关灰毛团。

## 技术交付与并行范围

1. 先做原比例站位效果和关键姿势对比，再做动态预览。可用单独的本地浏览器预览页切换两怪、待机、受击强度、破损和退场。至少看 390×844 与 320×568。
2. 新模块、源图、预览入口和说明使用各自独立目录，例如 assets/scripts/monsters、assets/monsters、tools/monsters、docs/monsters。独立预览可以用 node tools/monsters/preview.cjs 构建。勿覆盖棋盘会话的文件，避免同时编辑 Game.ts、Session.ts、Garden.ts、Levels.ts、Art.ts、FourPaws.ts、package.json、tools/browser.ts、tools/preview.cjs 和根交接文档。先验证独立产物并说明最终接入点。
3. 输出可用的 TypeScript 绘制接口。建议由宿主传入怪物类型、对局时间、脚底位置、缩放、旋转、命中后经过时间、当前攻击档位、目标完成度和退场进度。不要另起独立对局时钟，不要写入对局状态或占用棋盘随机数。保持当前暂停冻结、橘猫挑空、布偶终极抱起期间隐藏本体的时序。注意既有抱起插画是否内含灰毛团，若有请标明如何替换，避免纸箱精突然变成灰毛团。
4. 报告已验证内容、接入所需资产、增量体积、接口和遗留问题。只做本地开发，不上传、不生成二维码、不推送手机预览、不发布、不推送 GitHub。

