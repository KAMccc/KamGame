using UnityEngine;

namespace Mosslight
{
    public sealed partial class BattleDemoView
    {
        private static readonly Color Brass = new Color32(218, 166, 85, 255);
        private static readonly Color Parchment = new Color32(247, 225, 181, 255);
        private static readonly Color Soot = new Color32(22, 17, 14, 255);
        private static readonly Color Carved = new Color32(12, 17, 16, 255);
        private static readonly Color[] SupplyColors =
        {
            new Color32(194, 216, 120, 255), new Color32(132, 219, 228, 255),
            new Color32(255, 175, 103, 255), new Color32(227, 164, 224, 255),
            new Color32(247, 208, 115, 255), new Color32(155, 217, 198, 255),
        };
        private static readonly Emblem[] SupplyMarks = { Emblem.Shield, Emblem.Bow, Emblem.Flame, Emblem.Flask, Emblem.Crate, Emblem.Blade };
        private void DrawPreparation()
        {
            Write(new Rect(28, 39, 287, 60), "战前补给", 39, Parchment, bold: true);
            Counter(new Rect(358, 50, 154, 43), Emblem.Coin, "金币", run.Talents.Gold, Gold);
            var board = new Rect(25, 129, 490, 426);
            PaintBoard(board, menuArt.Wood, false);
            var shelf = new Rect(board.x + 13, 337, board.width - 26, 4);
            Fill(new Rect(shelf.x, shelf.y + 2, shelf.width, 4), Alpha(Soot, 0.8f));
            Fill(shelf, Alpha(Brass, 0.39f));
            for (int i = 0; i < PackOffer.All.Count; i++)
            {
                bool upperShelf = i < 3;
                float center = 126 + 144 * (i % 3);
                DrawPackOnShelf(PackOffer.All[i], center, upperShelf ? 141 : 350);
            }

            DrawStageRoute();
            DrawOrderCrate();
            if (run.RewardAvailable)
            {
                Write(new Rect(25, 757, 500, 26), "远征升级 · 可选", 17, Parchment, bold: true);
                DrawBriefingUpgrade(new Rect(25, 787, 158, 44), Upgrade.Plating, "信标耐久 +28");
                DrawBriefingUpgrade(new Rect(191, 787, 158, 44), Upgrade.Rations, "英雄生命 +18%");
                DrawBriefingUpgrade(new Rect(357, 787, 158, 44), Upgrade.Signal, "每局金币 +1");
            }

            if (CampAction(new Rect(25, 845, 132, 68), "天赋树", Parchment, Emblem.Mastery))
                talentTreeOpen = true;
            int count = run.Talents.Order.Count;
            if (CampAction(new Rect(170, 845, 345, 68), "开始守塔", Gold, Emblem.Tower) && run.TryStart())
                Debug.Log($"Defense started: {run.Stage}, attempt {run.Attempt}, purchased packs {count}");
            if (run.Phase == RunPhase.Briefing && CampAction(new Rect(193, 919, 154, 32), "返回标题", Muted))
                titleOpen = true;
        }

        private void DrawStageRoute()
        {
            const float gap = 6;
            float width = (490 - (BattleRun.StageCount - 1) * gap) / BattleRun.StageCount;
            for (int i = 0; i < BattleRun.StageCount; i++)
            {
                var stage = (BattleStage)i;
                bool unlocked = run.Talents.IsStageUnlocked(stage);
                bool selected = run.Stage == stage;
                var rect = new Rect(25 + i * (width + gap), 568, width, 37);
                Color accent = selected ? Gold : i < run.Talents.ClearedStages ? Mint : Parchment;
                if (CampAction(rect, (i + 1).ToString(), accent, enabled: unlocked))
                    run.TrySelectStage(stage);
                if (selected || i < run.Talents.ClearedStages)
                    Fill(new Rect(rect.x + 7, rect.yMax - 2, rect.width - 14, 2), Alpha(accent, selected ? 1 : 0.54f));
                if (!unlocked)
                    DrawIcon(RectAt(new Vector2(rect.xMax - 10, rect.yMax - 9), 10, 10), Emblem.Lock, Alpha(Muted, 0.66f));
            }
            Write(new Rect(25, 610, 490, 24), run.Encounter.Name, 21, Parchment, TextAnchor.MiddleCenter, true);
            Write(new Rect(25, 633, 490, 18), run.Encounter.Hint, 15, Muted, TextAnchor.MiddleCenter);
        }

        private void DrawBriefingUpgrade(Rect rect, Upgrade upgrade, string title)
        {
            if (CampAction(rect, title, Parchment, enabled: run.IsUpgradeAvailable(upgrade)) && run.TryChooseUpgrade(upgrade))
                SaveProfile();
        }

        private void DrawPackOnShelf(PackOffer offer, float center, float top)
        {
            Color accent = SupplyColors[(int)offer.Kind];
            bool offered = run.Talents.IsOffered(offer);
            var pack = new Rect(center - 56, top, 112, 108);
            Tint(RectAt(pack.center, 137, 129), glow, Alpha(accent, offered ? 0.29f : 0.07f));
            Tint(RectAt(new Vector2(center, pack.yMax - 4), 99, 25), glow, Alpha(Color.black, 0.67f));
            float angle = offer.Kind switch
            {
                PackKind.Ward => -7,
                PackKind.Ember => 6,
                PackKind.Herbal => -5,
                _ => 0,
            };
            PaintSupplyPack(pack, offer, offered ? Color.white : new Color(0.60f, 0.60f, 0.60f), angle);
            Write(new Rect(center - 66, top + 110, 132, 35), offer.Name, 25, offered ? accent : Muted, TextAnchor.MiddleCenter, true);
            bool soldOut = run.Talents.OrderedCount(offer.Kind) >= offer.Stock;
            string action = !offered ? "未解锁" : soldOut ? "已售罄" : $"买入 {run.Talents.Price(offer)}";
            Emblem? mark = !offered ? Emblem.Lock : soldOut ? (Emblem?)null : Emblem.Coin;
            if (CampAction(new Rect(center - 55, top + 148, 110, 43), action, Brass, mark, run.Talents.CanOrder(offer)) &&
                run.TryBuyPack(offer.Kind))
            {
                SaveProfile();
                Debug.Log($"Pack bought: {offer.Kind}, gold {run.Talents.Gold}");
            }
        }

        private void PaintSupplyPack(Rect rect, PackOffer offer, Color tint, float angle)
        {
            Matrix4x4 previous = GUI.matrix;
            if (angle != 0)
            {
                Vector3 pivot = rect.center;
                GUI.matrix = previous * Matrix4x4.Translate(pivot) * Matrix4x4.Rotate(Quaternion.Euler(0, 0, angle)) *
                    Matrix4x4.Translate(-pivot);
            }
            Color accent = SupplyColors[(int)offer.Kind];
            Texture2D pack = art.Pack(offer.ArtRole, false);
            if (offer.CardCount > 1)
            {
                var rear = new Rect(rect.x + rect.width * 0.19f, rect.y, rect.width * 0.83f, rect.height * 0.93f);
                MistwatchArt.PaintActor(rear, pack, true, Color.Lerp(tint, Soot, 0.36f));
                rect.x -= rect.width * 0.10f;
            }
            MistwatchArt.PaintActor(rect, pack, true, Color.Lerp(tint, tint * accent, 0.36f));
            float seal = rect.height * 0.34f;
            Rect mark = RectAt(new Vector2(rect.center.x, rect.yMax - rect.height * 0.43f), seal, seal);
            DrawSeal(mark, SupplyMarks[(int)offer.Kind], accent, tint.r * tint.a);
            GUI.matrix = previous;
        }

        private void DrawOrderCrate()
        {
            var crate = new Rect(25, 652, 490, 95);
            PaintTray(crate, new Color32(44, 31, 22, 255));
            int count = run.Talents.Order.Count;
            DrawIcon(RectAt(new Vector2(51, crate.center.y), 22, 22), Emblem.Crate, Brass);
            Write(new Rect(68, crate.y, 111, crate.height), $"已选 {count} 包", 19, Parchment, bold: true);
            const int packsPerRow = 6;
            float packTop = count <= packsPerRow ? crate.center.y - 18 : crate.y + 8;
            for (int i = 0; i < count; i++)
            {
                var offer = PackOffer.All[(int)run.Talents.Order[i]];
                PaintSupplyPack(new Rect(178 + i % packsPerRow * 30, packTop + i / packsPerRow * 39, 26, 36), offer,
                    Color.white, i % 2 == 0 ? -4 : 4);
            }
            if (count > 0 && CampAction(new Rect(378, crate.center.y - 21, 119, 42), "退回全部", Parchment) && run.TryRefundPacks())
            {
                SaveProfile();
                Debug.Log($"Pack order refunded, gold {run.Talents.Gold}");
            }
        }

        private void PaintBoard(Rect rect, Texture2D texture, bool stone)
        {
            Fill(new Rect(rect.x + 8, rect.y + 10, rect.width - 2, rect.height), Alpha(Color.black, 0.62f));
            Fill(rect, stone ? Carved : Soot);
            Tint(Inset(rect, 4), texture, Color.white);
            Color edge = stone ? Alpha(Brass, 0.56f) : Brass;
            Stroke(new Vector2(rect.x + 5, rect.y + 4), new Vector2(rect.xMax - 5, rect.y + 4), 2, Alpha(edge, 0.77f));
            Stroke(new Vector2(rect.x + 5, rect.yMax - 4), new Vector2(rect.xMax - 5, rect.yMax - 4), 2, Alpha(edge, 0.39f));
            foreach (Vector2 point in new[] { new Vector2(rect.x + 6, rect.y + 6), new Vector2(rect.xMax - 6, rect.y + 6),
                new Vector2(rect.x + 6, rect.yMax - 6), new Vector2(rect.xMax - 6, rect.yMax - 6) })
                DrawSeal(RectAt(point, 14, 14), Emblem.Mastery, edge, 0.71f);
        }

        private static void PaintTray(Rect rectangle, Color material)
        {
            Fill(new Rect(rectangle.x + 3, rectangle.y + 4, rectangle.width, rectangle.height), Alpha(Color.black, 0.42f));
            Fill(rectangle, new Color32(101, 74, 46, 255));
            Fill(Inset(rectangle, 2), material);
            Fill(new Rect(rectangle.x + 2, rectangle.y + 2, rectangle.width - 4, 2), Alpha(Color.black, 0.48f));
            Fill(new Rect(rectangle.x + 2, rectangle.yMax - 2, rectangle.width - 4, 1), Alpha(Brass, 0.31f));
        }

        private bool CampAction(Rect rect, string title, Color pigment, Emblem? mark = null, bool enabled = true)
        {
            bool hover = enabled && rect.Contains(Event.current.mousePosition);
            var tint = enabled ? pigment : Muted;
            Color backing = Color.Lerp(new Color32(27, 23, 18, 255), tint, hover ? 0.33f : enabled ? 0.18f : 0.06f);
            Fill(new Rect(rect.x + 2, rect.y + 4, rect.width, rect.height), Alpha(Color.black, 0.58f));
            Fill(new Rect(rect.x + 5, rect.y, rect.width - 10, rect.height), Alpha(tint, hover ? 0.82f : enabled ? 0.56f : 0.27f));
            Fill(new Rect(rect.x, rect.y + 5, rect.width, rect.height - 10), Alpha(tint, enabled ? 0.55f : 0.24f));
            Fill(new Rect(rect.x + 6, rect.y + 2, rect.width - 12, rect.height - 4), backing);
            Fill(new Rect(rect.x + 2, rect.y + 6, rect.width - 4, rect.height - 12), backing);
            float inset = mark.HasValue ? 28 : 0;
            if (mark.HasValue) DrawIcon(RectAt(new Vector2(rect.x + 22, rect.center.y), 19, 19), mark.Value, tint);
            Write(new Rect(rect.x + inset, rect.y, rect.width - inset, rect.height), title, rect.height < 38 ? 16 : 20,
                enabled ? Parchment : Muted, TextAnchor.MiddleCenter, true);
            return enabled && GUI.Button(rect, GUIContent.none, GUIStyle.none);
        }

        private void Counter(Rect rect, Emblem glyph, string label, int number, Color color)
        {
            DrawIcon(RectAt(new Vector2(rect.x + 14, rect.center.y), 25, 25), glyph, color);
            Write(new Rect(rect.x + 35, rect.y, rect.width - 35, rect.height), $"{label}{(label.EndsWith("+") ? "" : "  ")}{number}",
                rect.height > 35 ? 21 : 18, color, bold: true);
        }

        private void DrawSeal(Rect slot, Emblem emblem, Color color, float opacity)
        {
            Tint(slot, menuArt.Relief, Alpha(Color.white, opacity));
            Tint(slot, menuArt.Rim, Alpha(color, opacity * 0.84f));
            var icon = RectAt(slot.center, slot.width * 0.49f, slot.height * 0.49f);
            DrawIcon(new Rect(icon.x + 1, icon.y + 2, icon.width, icon.height), emblem, Alpha(Soot, opacity));
            DrawIcon(icon, emblem, Alpha(color, opacity));
        }

        private void DrawIcon(Rect rect, Emblem emblem, Color color) => Tint(rect, menuArt.Icon(emblem), color);

        private static Rect RectAt(Vector2 center, float width, float height) =>
            new Rect(center.x - width * 0.5f, center.y - height * 0.5f, width, height);

        private static void Stroke(Vector2 from, Vector2 to, float width, Color color)
        {
            Vector2 delta = to - from;
            Matrix4x4 previous = GUI.matrix;
            Vector3 pivot = from;
            GUI.matrix = previous * Matrix4x4.Translate(pivot) *
                Matrix4x4.Rotate(Quaternion.Euler(0, 0, Mathf.Atan2(delta.y, delta.x) * Mathf.Rad2Deg)) *
                Matrix4x4.Translate(-pivot);
            Fill(new Rect(from.x, from.y - width * 0.5f, delta.magnitude, width), color);
            GUI.matrix = previous;
        }
    }
}
