using UnityEngine;

namespace Mosslight
{
    public sealed partial class BattleDemoView
    {
        private bool titleOpen = true;
        private bool hasExpeditionSave;
        private Texture2D titleArt;
        private Texture2D titleShade;

        private void DrawTitle()
        {
            if (Event.current.type == EventType.Repaint)
            {
                Fill(battleSurface, Ink);
                if (titleArt != null) GUI.DrawTexture(battleSurface, titleArt, ScaleMode.ScaleAndCrop);
                Tint(battleSurface, titleShade, new Color32(10, 18, 18, 255));
            }

            Write(new Rect(25, 609, 490, 87), "雾沼守灯", 72, Alpha(Soot, 0.90f), TextAnchor.MiddleCenter, true);
            Write(new Rect(25, 605, 490, 87), "雾沼守灯", 72, Parchment, TextAnchor.MiddleCenter, true);
            Write(new Rect(32, 695, 476, 29), "MOSSLIGHT EXPEDITION", 18, Gold, TextAnchor.MiddleCenter, true);
            DrawDivider(737, Gold, 124);
            if (hasExpeditionSave)
            {
                string progress = $"已通关 {run.Talents.ClearedStages} / {BattleRun.StageCount} 关";
                Write(new Rect(40, 749, 460, 36), progress, 18, Text, TextAnchor.MiddleCenter);
            }

            var begin = new Rect(111, 797, 318, 67);
            if (CampAction(begin, hasExpeditionSave ? "继续远征" : "开始远征", Gold, Emblem.Tower))
                titleOpen = false;
            if (!Application.isMobilePlatform && CampAction(new Rect(195, 884, 150, 36), "退出游戏", Muted))
                Application.Quit();
        }

        private static Texture2D MakeTitleShade()
        {
            const int height = 128;
            var texture = new Texture2D(1, height, TextureFormat.RGBA32, false)
            {
                filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Clamp,
            };
            var pixels = new Color[height];
            for (int i = 0; i < height; i++)
            {
                float y = 1 - (float)i / (height - 1);
                float baseShade = Mathf.SmoothStep(0.03f, 0.98f, Mathf.InverseLerp(0.42f, 0.92f, y));
                pixels[i] = new Color(1, 1, 1, baseShade);
            }
            texture.SetPixels(pixels);
            texture.Apply(false, true);
            return texture;
        }

        private void DrawSettlement()
        {
            bool victory = run.Phase == RunPhase.Victory;
            bool hasNext = victory && !run.IsFinalStage;
            bool showUpgrade = run.RewardAvailable || run.SelectedUpgrade.HasValue;
            Color accent = victory ? Gold : Coral;
            string heading = victory ? run.IsFinalStage ? "远征完成" : "守塔成功" : "信标失守";
            var board = new Rect(26, showUpgrade ? 117 : 168, 488, showUpgrade ? 722 : 620);
            float top = board.y;
            PaintBoard(board, menuArt.Stone, true);
            Fill(new Rect(33, top + 8, 474, board.height - 16), Alpha(Carved, 0.28f));

            var crest = new Vector2(270, top + 98);
            Tint(RectAt(crest, 230, 195), glow, Alpha(accent, victory ? 0.37f : 0.23f));
            Tint(RectAt(crest, 171, 171), menuArt.Compass, Alpha(accent, 0.32f));
            DrawSeal(RectAt(crest, 94, 94), victory ? Emblem.Tower : Emblem.Shield, accent, 1);
            Write(new Rect(53, top + 159, 434, 58), heading, 50, accent, TextAnchor.MiddleCenter, true);
            string chapter = $"第 {(int)run.Stage + 1} / {BattleRun.StageCount} 关  ·  {run.Encounter.Name}";
            Write(new Rect(53, top + 223, 434, 31), chapter, 22, Parchment, TextAnchor.MiddleCenter);
            DrawDivider(top + 267, accent, 162);

            DrawBattleStats(top + 293);
            DrawBattleRewards(top + 395);
            if (showUpgrade) DrawSettlementUpgrades(top + 469);

            float actions = board.yMax - 88;
            string destination = hasNext ? $"下一站 · {BattleRun.Stages[(int)run.Stage + 1].Name}" :
                victory ? $"全部 {BattleRun.StageCount} 关已通关" : "返回备战后可重选卡包";
            Write(new Rect(52, actions - 42, 436, 27), destination, 17, victory ? Gold : Text, TextAnchor.MiddleCenter);
            if (CampAction(new Rect(50, actions, 151, 59), "天赋树", Parchment, Emblem.Mastery))
                talentTreeOpen = true;
            if (CampAction(new Rect(214, actions, 276, 59), hasNext ? "下一关备战" : "返回备战", Gold, Emblem.Tower) &&
                run.TryContinueFromSettlement())
            {
                ResetBattleView();
                Debug.Log($"Next defense briefing: {run.Stage}, attempt {run.Attempt}");
            }
        }

        private void DrawDivider(float y, Color accent, float span)
        {
            Fill(new Rect(270 - span, y, span - 10, 1), Alpha(accent, 0.49f));
            Fill(new Rect(280, y, span - 10, 1), Alpha(accent, 0.49f));
            DrawIcon(RectAt(new Vector2(270, y + 0.5f), 12, 12), Emblem.Mastery, Alpha(accent, 0.79f));
        }

        private void DrawBattleStats(float top)
        {
            PaintTray(new Rect(48, top, 444, 83), Carved);
            Fill(new Rect(196, top + 15, 1, 52), Alpha(Brass, 0.34f));
            Fill(new Rect(344, top + 15, 1, 52), Alpha(Brass, 0.34f));
            DrawBattleStat(48, top, $"{Mathf.RoundToInt(run.Elapsed)} 秒", "守塔时长");
            DrawBattleStat(196, top, run.TotalKills.ToString(), "击败敌人");
            DrawBattleStat(344, top, run.PodsOpened.ToString(), "开启卡包");
        }

        private void DrawBattleStat(float x, float y, string value, string caption)
        {
            Write(new Rect(x, y + 5, 148, 42), value, 29, Parchment, TextAnchor.MiddleCenter, true);
            Write(new Rect(x, y + 47, 148, 24), caption, 17, Muted, TextAnchor.MiddleCenter);
        }

        private void DrawBattleRewards(float top)
        {
            DrawBattleReward(new Rect(48, top, 214, 57), Emblem.Coin, "金币", run.GoldIncome, Gold);
            DrawBattleReward(new Rect(278, top, 214, 57), Emblem.Mastery, "精通", run.MasteryReward, Mint);
        }

        private void DrawBattleReward(Rect rect, Emblem emblem, string currency, int amount, Color accent)
        {
            PaintTray(rect, Color.Lerp(Carved, accent, 0.08f));
            DrawIcon(RectAt(new Vector2(rect.x + 27, rect.center.y), 23, 23), emblem, accent);
            Write(new Rect(rect.x + 48, rect.y, 53, rect.height), currency, 19, Text, bold: true);
            Write(new Rect(rect.x + 105, rect.y, 93, rect.height), $"+{amount}", 25, accent, TextAnchor.MiddleRight, true);
        }

        private void DrawSettlementUpgrades(float top)
        {
            string heading = run.SelectedUpgrade.HasValue ? "已选远征升级" : "远征升级 · 可选";
            Write(new Rect(49, top, 442, 27), heading, 17, Parchment, TextAnchor.MiddleCenter, true);
            DrawSettlementUpgrade(new Rect(48, top + 32, 140, 64), Upgrade.Plating, "信标加固", "耐久 +28");
            DrawSettlementUpgrade(new Rect(200, top + 32, 140, 64), Upgrade.Rations, "部队补给", "生命 +18%");
            DrawSettlementUpgrade(new Rect(352, top + 32, 140, 64), Upgrade.Signal, "备用资金", "每局金币 +1");
        }

        private void DrawSettlementUpgrade(Rect rect, Upgrade upgrade, string name, string benefit)
        {
            bool selected = run.SelectedUpgrade == upgrade;
            bool available = run.IsUpgradeAvailable(upgrade);
            if (CampAction(rect, "", selected ? Mint : Brass, enabled: selected || available) && available &&
                run.TryChooseUpgrade(upgrade))
                SaveProfile();
            if (selected)
                DrawIcon(RectAt(new Vector2(rect.xMax - 13, rect.y + 12), 13, 13), Emblem.Check, Mint);

            Write(new Rect(rect.x, rect.y + 6, rect.width, 27), name, 19,
                available || selected ? Parchment : Muted, TextAnchor.MiddleCenter, true);
            string detail = !selected && !available && !run.SelectedUpgrade.HasValue ? "已达上限" : benefit;
            Write(new Rect(rect.x, rect.y + 34, rect.width, 24), detail, 16,
                selected ? Mint : available ? Gold : Muted, TextAnchor.MiddleCenter);
        }
    }
}
