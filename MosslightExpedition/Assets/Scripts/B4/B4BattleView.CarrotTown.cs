using System;
using System.Collections;
using System.IO;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private enum TownPage { Cover, Garden, RunMenu, Companions, GrowingPlot, Events, Preparation, Talents, Battle }

        private const int DockTop = 508;
        private static readonly Vector2 FanCenter = new Vector2(137, 568);
        private static readonly (float X, float Angle)[][] FanPoses =
        {
            Array.Empty<(float, float)>(),
            new (float, float)[] { (0, 0) },
            new (float, float)[] { (-30, -12), (17, 3) },
            new (float, float)[] { (-52, -13), (48, 13), (0, 0) },
            new (float, float)[] { (-77, -16), (-42, -9), (50, 13), (3, 0) },
            new (float, float)[] { (-78, -17), (-40, -10), (79, 17), (42, 9), (0, 0) },
        };
        private static readonly Rect CoverEntry = new Rect(66, 483, 228, 84);
        private static readonly Rect GardenEntry = new Rect(59, 475, 242, 82);
        private static readonly Rect StagePlaque = new Rect(60, 434, 240, 42);
        private static readonly Rect TownWallet = new Rect(235, 26, 111, 35);
        private static readonly Rect EventClockUv = new Rect(0, 0, 1f / 3, .5f);
        private static readonly Color32 TownWood = new Color32(122, 79, 44, 255);
        private static readonly Color32 TownIvory = new Color32(255, 241, 205, 255);
        private static readonly Color32 TownSelected = new Color32(233, 237, 177, 255);
        private static readonly string[] HeroDuties =
            { "举盾防御", "下劈重击", "大魔球术", "扇形风箭", "范围治疗", "穿影一闪", "举盾戳击", "霜晶法阵" };
        private static readonly string[] SkillNames = { "投石子", "燎原火阵", "横流", "地震", "逐风", "火球", "巨浪", "三重台风" };
        private readonly int[] fanSlots = new int[B4Battle.MaximumPackCapacity];
        private Texture2D townCover, townSquare, townAction, dock, battleDock, townHud, carrot, carrotIcon, beaconHealthArt, portraitFrame;
        private GUIStyle townTitle, townActionText, townPageTitle, townBody;
        private Texture2D[] skillPacks;
        private Font townFont;
        private TownPage page = TownPage.Cover;
        private bool captureFrozen;

        private void LoadCarrotTown()
        {
            townCover = Asset("CarrotTown/home");
            townSquare = Asset("CarrotTown/town-square");
            townAction = Asset("CarrotTown/garden-action");
            arena = Asset("CarrotTown/arena-simple");
            dock = Asset("CarrotTown/dock");
            battleDock = Asset("CarrotTown/battle-dock-ivory");
            townHud = Asset("CarrotTown/battle-hud");
            carrot = Asset("CarrotTown/carrot");
            carrotIcon = Asset("CarrotTown/carrot-icon");
            beaconHealthArt = Resources.Load<Texture2D>("BattleArt/PixelFx/B4/beacon-health");
            if (beaconHealthArt == null || beaconHealthArt.width != 94 || beaconHealthArt.height != 27)
                throw new InvalidOperationException("Unexpected B4 beacon health atlas layout.");
            portraitFrame = Asset("CarrotTown/portrait-frame");
            skillPacks = new[] { Asset("SkillPacks/pebble"), Asset("SkillPacks/fire"), Asset("SkillPacks/water"),
                Asset("SkillPacks/earth"), Asset("SkillPacks/wind"), Asset("SkillPacks/fireball"),
                Asset("SkillPacks/undertow"), Asset("SkillPacks/cyclone") };
#if UNITY_WEBGL && !UNITY_EDITOR
            townFont = Resources.Load<Font>("Fonts/NotoSansCJKsc-Regular");
            if (townFont == null) throw new InvalidOperationException("Missing the B4 Chinese web font.");
#else
            townFont = Font.CreateDynamicFontFromOSFont(
                new[] { "Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC", "Noto Sans SC", "Droid Sans Fallback" }, 18);
#endif
        }

        private void DrawTown()
        {
            if (page == TownPage.Preparation) { DrawPreparation(); return; }
            if (page == TownPage.Talents) { DrawTalentEntry(); return; }
            if (page == TownPage.Cover)
            {
                GUI.DrawTexture(new Rect(0, 0, Width, Height), townCover);
                if (DrawTownAction(CoverEntry, CoverCaption)) EnterTownFromCover();
                return;
            }

            GUI.DrawTexture(new Rect(0, 0, Width, Height), townSquare);
            if (page == TownPage.RunMenu) { DrawRunMenu(); return; }

            // The four town pages share their header and stay one tap from each other.
            if (page != TownPage.Garden)
                Fill(new Rect(0, 0, Width, Height), new Color(.14f, .18f, .08f, .52f));
            DrawTownHeader();
            switch (page)
            {
                case TownPage.Garden: DrawGardenHome(); break;
                case TownPage.Companions: DrawTownCompanions(); break;
                case TownPage.GrowingPlot: DrawTownFeature(growingPlot: true); break;
                case TownPage.Events: DrawTownFeature(growingPlot: false); break;
            }
            if (page is TownPage.Garden or TownPage.Companions or TownPage.GrowingPlot or TownPage.Events)
                DrawTownNavigation();
        }

        private void DrawTownCompanions()
        {
            Paper(new Rect(22, 98, 316, 438), TownIvory, 13);
            Label(new Rect(33, 112, 294, 43), "菜园伙伴", townPageTitle, PrepText);
            for (int i = 0; i < HeroNames.Length; i++)
            {
                float y = 156 + i * 44;
                if (i % 2 == 0) Round(new Rect(34, y, 292, 41), TalentMuted, 7);
                DrawHeroPortrait(new Rect(49, y + 2, 49, 37), (Role)i);
                Label(new Rect(108, y, 110, 41), HeroNames[i], hudText, PrepText);
                Label(new Rect(225, y, 86, 41), HeroDuties[i], townBody, PrepMuted);
            }
        }

        private string CoverCaption => hasRun ? "继续游戏" : "开始游戏";
        private string StageCaption => preparation.CampaignCleared ? "十关已通关" :
            $"第 {preparation.Round} 关 · {preparation.StageName}";

        private void DrawTownHeader()
        {
            townTitle ??= new GUIStyle(largeText) { fontSize = 21 };
            townPageTitle ??= new GUIStyle(largeText) { fontSize = 24 };
            townBody ??= new GUIStyle(largeText) { fontSize = 13, fontStyle = FontStyle.Normal };
            DrawTalentArt(new Rect(12, 8, 148, 70), TalentArt.Title);
            Label(new Rect(20, 31, 132, 38), "萝卜镇", townTitle, PrepText);
            GUI.DrawTexture(TownWallet, prepPurchase);
            GUI.DrawTexture(new Rect(244, 34, 20, 18), beanIcon, ScaleMode.ScaleToFit);
            Label(new Rect(266, 26, 74, 34), $"豆币 {preparation.Coins}",
                preparation.Coins < 1000 ? hudText : smallText, PrepText);
        }

        private void DrawGardenHome()
        {
            GUI.DrawTexture(StagePlaque, prepPurchase);
            Label(new Rect(78, 434, 202, 41), StageCaption, hudText, PrepText);
            Label(new Rect(272, 434, 21, 41), "›", largeText, PrepMuted);
            if (ArtworkButton(StagePlaque, "本局进度")) page = TownPage.RunMenu;

            bool pendingSettlement = preparation.Reward > 0 && preparation.Won &&
                (!preparation.RewardClaimed || preparation.RelicOffers.Count > 0);
            string action = preparation.CampaignCleared ? "查看通关结算" : pendingSettlement ? "继续结算" : "开园迎敌";
            if (DrawTownAction(GardenEntry, action)) EnterPreparationFromTown();
        }

        private void DrawTownNavigation()
        {
            Fill(new Rect(0, 563, Width, 77), TownWood);
            Fill(new Rect(0, 566, Width, 74), TownIvory);
            Fill(new Rect(0, 569, Width, 1), TalentRule);
            DrawTownTab(0, TownPage.Garden, "小镇");
            DrawTownTab(1, TownPage.Companions, "伙伴");
            DrawTownTab(2, TownPage.GrowingPlot, "菜园");
            DrawTownTab(3, TownPage.Events, "活动");
        }

        private void DrawTownTab(int index, TownPage target, string title)
        {
            float x = index * 90;
            bool selected = page == target;
            if (selected)
            {
                Round(new Rect(x + 7, 574, 76, 59), TownSelected, 9);
                Round(new Rect(x + 35, 629, 20, 3), TalentGreen, 1.5f);
            }

            switch (target)
            {
                case TownPage.Garden:
                    GUI.DrawTexture(new Rect(x + 28, 576, 34, 33), carrotIcon, ScaleMode.ScaleToFit);
                    break;
                case TownPage.Companions:
                    GUI.DrawTextureWithTexCoords(new Rect(x + 30, 576, 30, 33), heroes[(int)Role.Fox],
                        new Rect(36f / 528, 1 - 90f / 282, 64f / 528, 72f / 282), true);
                    break;
                case TownPage.GrowingPlot:
                    DrawTalentArt(new Rect(x + 26, 577, 38, 30), TalentArt.Basket);
                    break;
                case TownPage.Events:
                    DrawTownEventClock(new Rect(x + 28, 575, 34, 34));
                    break;
            }

            Label(new Rect(x, 607, 90, 20), title, hudText, selected ? TalentGreen : PrepText);
            if (ArtworkButton(new Rect(x, 570, 90, 70), title) && !selected) page = target;
        }

        private void DrawTownFeature(bool growingPlot)
        {
            Paper(new Rect(28, 159, 304, 327), TownIvory, 14);
            Label(new Rect(43, 179, 274, 38), growingPlot ? "我的菜园" : "小镇活动", townPageTitle, PrepText);
            Fill(new Rect(54, 222, 252, 1), TalentRule);
            if (growingPlot)
            {
                Round(new Rect(81, 247, 198, 115), TownSelected, 10);
                Round(new Rect(108, 263, 144, 85), TownWood, 12);
                for (int row = 0; row < 3; row++)
                    Round(new Rect(116, 272 + row * 23, 128, 13), TalentBorder, 5);
                DrawTalentArt(new Rect(220, 293, 54, 43), TalentArt.Basket);
            }
            else
            {
                DrawTalentArt(new Rect(53, 245, 254, 119), TalentArt.WickerPaper);
                DrawTownEventClock(new Rect(143, 265, 74, 74));
            }

            Label(new Rect(45, 382, 270, 28), growingPlot ? "育苗筹备中" : "守卫挑战筹备中", largeText, PrepText);
            Label(new Rect(45, 421, 270, 27), growingPlot ? "这里将用来种植和培育作物。" : "活动开放后可在这里查看。",
                townBody, PrepMuted);
        }

        private void DrawTownEventClock(Rect rect) => GUI.DrawTextureWithTexCoords(rect, talentProps, EventClockUv, true);

        private bool DrawTownAction(Rect rect, string caption)
        {
            townActionText ??= new GUIStyle(largeText) { fontSize = 26 };
            GUI.DrawTexture(rect, townAction);
            var face = new Rect(rect.x, rect.y + rect.height * .24f, rect.width, rect.height * .62f);
            foreach (Vector2 offset in TownTextOutline)
                Label(new Rect(face.position + offset, face.size), caption, townActionText, Ink);
            Label(face, caption, townActionText, PrepCream);
            return ArtworkButton(rect, caption);
        }

        private static readonly Vector2[] TownTextOutline =
            { new Vector2(-1.5f, 0), new Vector2(1.5f, 0), new Vector2(0, -1.5f), new Vector2(0, 2) };

        private static bool ArtworkButton(Rect rect, string label)
        {
            return GUI.Button(rect, new GUIContent(string.Empty, label), GUIStyle.none);
        }

        private void DrawBattleCounters()
        {
            var plaque = new Rect(130, 12, 100, 40);
            BattleHudFrame(plaque);
            Fill(new Rect(141, 32, 78, 1), new Color32(211, 174, 122, 255));
            Label(new Rect(139, 14, 82, 17), $"第 {battle.Stage} 关", smallText, Ink);
            Label(new Rect(132, 32, 96, 18), $"第 {battle.Wave} / {B4Battle.WaveCount} 波", hudText, HudGreen);
        }

        private void DrawBeaconHealth()
        {
            if (!battle.BeaconHealthVisible || Event.current.type != EventType.Repaint) return;

            const float x = 120, y = 87, frameWidth = 124, frameHeight = 23;
            const float trackX = x + 23, trackY = y + 7, trackWidth = 94, trackHeight = 9;
            float age = battle.BeaconHitAge;
            float current = battle.BeaconHealth / (float)battle.BeaconLimit * trackWidth;
            float previous = battle.BeaconHealthBeforeHit / (float)battle.BeaconLimit * trackWidth;
            float trail = Mathf.Round(Mathf.Lerp(current, previous, 1 - Mathf.SmoothStep(0, 1, (age - .09f) / .29f)));
            current = Mathf.Round(current);
            var original = GUI.color;
            GUI.color = new Color(original.r, original.g, original.b,
                original.a * Mathf.Clamp01((B4Battle.BeaconHealthVisibleTime - age) / .20f));
            BattleHudFrame(new Rect(x, y, frameWidth, frameHeight), opacity: GUI.color.a);
            GUI.DrawTexture(new Rect(x + 6, y + 4, 13, 16), carrotIcon, ScaleMode.ScaleToFit);
            DrawBeaconHealthSlice(trackX, trackY, 0, 0, trackWidth, trackHeight);
            DrawBeaconHealthSlice(trackX, trackY, 0, 9, current, trackHeight);
            DrawBeaconHealthSlice(trackX + current, trackY, current, 18, trail - current, trackHeight);

            if (trail > current && age < .20f)
            {
                float glow = 1 - age / .20f;
                Fill(new Rect(trackX + trail - 1, trackY + 1, 1, trackHeight - 2), new Color(1, .96f, .78f, glow));
            }
            GUI.color = original;
        }

        private void DrawBeaconHealthSlice(float x, float y, float sx, float sy, float width, float height)
        {
            if (width <= 0) return;
            float atlasWidth = beaconHealthArt.width;
            float atlasHeight = beaconHealthArt.height;
            var uv = new Rect(sx / atlasWidth, 1 - (sy + height) / atlasHeight, width / atlasWidth, height / atlasHeight);
            GUI.DrawTextureWithTexCoords(new Rect(x, y, width, height), beaconHealthArt, uv);
        }

        private static void PanelFrame(Rect rect)
        {
            Fill(rect, Ink);
            Fill(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4), Gold);
            Fill(new Rect(rect.x + 5, rect.y + 5, rect.width - 10, rect.height - 10), Panel);
        }

        private void EnterBattle(System.Collections.Generic.IReadOnlyList<Role> previewRoster = null)
        {
            ResetBattle(previewRoster);
            page = TownPage.Battle;
            UpdateAudioPause();
        }

        private void ShowGarden()
        {
            if (page == TownPage.Battle) battleAudio.ResetBattle();
            CancelPackGesture();
            page = TownPage.Garden;
            UpdateAudioPause();
        }

        private int OldestReadyPack()
        {
            int oldest = -1;
            for (int slot = 0; slot < battle.StorageCapacity; slot++)
                if (battle.PackArrivalProgress(slot) >= 1 &&
                    (oldest < 0 || battle.PackStoredAt(slot) < battle.PackStoredAt(oldest))) oldest = slot;
            return oldest;
        }

        private int GetFanSlots()
        {
            int count = 0;
            for (int slot = 0; slot < battle.StorageCapacity; slot++)
            {
                if (!battle.PackAt(slot).HasValue) continue;
                int index = count;
                double storedAt = battle.PackStoredAt(slot);
                while (index > 0 && battle.PackStoredAt(fanSlots[index - 1]) < storedAt)
                {
                    fanSlots[index] = fanSlots[index - 1];
                    index--;
                }
                // Draw the oldest pack last so it stays on top.
                fanSlots[index] = slot;
                count++;
            }
            return count;
        }

        private Rect FanPackRect(int index, int count, B4Pack pack, out float angle)
        {
            var pose = FanPoses[count][index];
            angle = pose.Angle;
            bool front = index == count - 1;
            var size = front ? new Vector2(66, 89) : new Vector2(61, 81);
            if (B4Battle.IsSpell(pack))
            {
                var art = SkillCover(pack);
                size.x = Mathf.Min(size.x, size.y * art.width / art.height);
            }
            var center = FanCenter + new Vector2(pose.X, Mathf.Abs(pose.X) * .08f);
            return new Rect(center - size * .5f, size);
        }

        private int PickPack(Vector2 point)
        {
            int count = GetFanSlots();
            for (int index = count - 1; index >= 0; index--)
            {
                int slot = fanSlots[index];
                if (battle.PackArrivalProgress(slot) < 1 || battle.PackAt(slot) is not B4Pack pack) continue;
                var rect = FanPackRect(index, count, pack, out float angle);
                var relative = point - rect.center;
                float radians = -angle * Mathf.Deg2Rad;
                float cos = Mathf.Cos(radians), sin = Mathf.Sin(radians);
                var local = new Vector2(relative.x * cos - relative.y * sin, relative.x * sin + relative.y * cos);
                if (rect.Contains(rect.center + local)) return slot;
            }
            return -1;
        }

        private void DrawPackStorage()
        {
            var counter = new Rect(18, 515, 72, 16);
            BattleHudFrame(counter);
            Label(counter, $"卡包  {battle.PackCount}/{battle.StorageCapacity}", smallText, Ink);
            if (battle.State == BattleState.Opening || battle.State == BattleState.Active)
                DrawSupplyPreview();

            int count = GetFanSlots();
            if (count == 0)
            {
                Label(new Rect(25, 548, 224, 45), "等待种子包", hudText, Ink);
                return;
            }

            for (int index = 0; index < count; index++)
            {
                int slot = fanSlots[index];
                if (battle.PackAt(slot) is not B4Pack pack || (draggingPack && slot == heldSlot)) continue;
                var face = FanPackRect(index, count, pack, out float angle);
                float progress = battle.PackArrivalProgress(slot);
                if (progress >= 1)
                {
                    DrawPackArt(face, angle, pack);
                    if (battle.PackWasMerged(slot))
                    {
                        float age = (float)(battle.CombatTime - battle.PackStoredAt(slot)) - B4Battle.SupplyFlightTime;
                        if (age >= 0 && age < .55f)
                        {
                            OneShot(goldGlint, face.center + Vector2.up * 7, age, .55f, .54f);
                            var banner = new Rect(face.center.x - 30, face.y - 17 - age * 14, 60, 17);
                            Paper(banner, WithAlpha(Ink, 1 - age / .55f), 4);
                            Label(banner, "合成升级", smallText, WithAlpha(Gold, 1 - age / .55f));
                        }
                    }
                    continue;
                }
                float ease = progress * (2 - progress);
                var center = Vector2.Lerp(SupplyCard.center, face.center, ease) - Vector2.up * (Mathf.Sin(progress * Mathf.PI) * 18);
                var size = Vector2.Lerp(new Vector2(25, 38), face.size, ease);
                var flying = new Rect(center - size * .5f, size);
                if (battle.PackWasMerged(slot))
                {
                    DrawPackArt(face, angle, B4Battle.BasePack(pack));
                    DrawPackArt(flying, Mathf.Lerp(8, angle, ease), B4Battle.BasePack(pack));
                }
                else DrawPackArt(flying, Mathf.Lerp(8, angle, ease), pack);
                DrawPackRelicSeals(flying, slot, dragging: true);
            }
            for (int index = 0; index < count; index++)
            {
                int slot = fanSlots[index];
                if (battle.PackAt(slot) is not B4Pack pack || (draggingPack && slot == heldSlot) ||
                    battle.PackArrivalProgress(slot) < 1) continue;
                var face = FanPackRect(index, count, pack, out _);
                if (battle.RevealedVariantAt(slot) is { } hero)
                    DrawVariantPackSeal(face, hero.Role, hero.Variant);
                DrawPackRelicSeals(face, slot);
            }

            if (battle.State == BattleState.Active && !battle.Paused && !draggingPack)
            {
                int selected = packPointer == NoPointer ? PickPack(Event.current.mousePosition) : heldSlot;
                if (battle.PackAt(selected) is B4Pack selectedPack)
                {
                    bool revealed = variantReveal == VariantReveal.Basket && battle.RevealedVariantAt(selected).HasValue;
                    var hint = revealed ? new Rect(96, DockTop - 24, 244, 21) : new Rect(102, DockTop - 25, 94, 21);
                    PanelFrame(hint);
                    if (revealed && battle.RevealedVariantAt(selected) is { } hero)
                    {
                        string effect = hero.Variant == B4HeroVariant.Giant
                            ? "更能扛，盾撞更远，走得慢" : "补位更快，生命较低";
                        Label(hint, $"{VariantName(hero.Variant)}·{HeroNames[(int)hero.Role]}  {effect}", smallText, Cream);
                    }
                    else Label(hint, PackName(selectedPack), smallText, Cream);
                }
            }
        }

        private static string VariantName(B4HeroVariant variant) => variant == B4HeroVariant.Giant ? "巨大" : "微小";

        private static Color VariantColor(B4HeroVariant variant) =>
            variant == B4HeroVariant.Giant ? new Color32(120, 56, 30, 255) : new Color32(30, 88, 81, 255);

        private void DrawVariantRibbon(Rect rect, string label, Color background)
        {
            Paper(rect, background, 3);
            Label(rect, label, smallText, Cream);
        }

        private void DrawVariantPackSeal(Rect face, Role role, B4HeroVariant variant, bool compact = false)
        {
            if (variant == B4HeroVariant.None || variantReveal == VariantReveal.Landing) return;
            if (variantReveal == VariantReveal.FlagOnly)
            {
                DrawVariantRibbon(new Rect(face.center.x - 22, face.yMax - 13, 44, 14), "有变种", Ink);
                return;
            }
            if (!compact)
                DrawHeroPortrait(new Rect(face.center.x - 14, face.center.y - 13, 28, 22), role);
            DrawVariantRibbon(new Rect(face.center.x - 14, face.yMax - 13, 28, 14), VariantName(variant), VariantColor(variant));
        }

        private static string PackName(B4Pack pack) => pack switch
        {
            B4Pack.BasicHero => "基础包",
            B4Pack.UpgradeHero => "升级包",
            B4Pack.PatrolHero => B4Preparation.PatrolName,
            _ => B4Battle.IsSpell(pack) ? SkillNames[(int)pack - (int)B4Pack.Pebble] : HeroNames[(int)pack]
        };
        private Texture2D SkillCover(B4Pack pack) => skillPacks[(int)pack - (int)B4Pack.Pebble];

        private static int SpellElementIndex(B4Pack pack) => (int)(pack switch
        {
            B4Pack.Fireball => B4Pack.Fire,
            B4Pack.Undertow => B4Pack.Water,
            B4Pack.Cyclone => B4Pack.Wind,
            _ => pack
        }) - (int)B4Pack.Pebble;

        private void DrawHeroPortrait(Rect rect, Role role)
        {
            GUI.DrawTexture(rect, portraitFrame);
            float width = (rect.height - 4) * ActorCellWidth / ActorCellHeight;
            GUI.DrawTextureWithTexCoords(new Rect(rect.center.x - width * .5f, rect.y + 2, width, rect.height - 4),
                heroes[(int)role], PoseUv(B4Pose.Idle, 1), true);
        }

        private void DrawPackArt(Rect rect, float angle, B4Pack pack) =>
            DrawWrapper(rect, angle, PackCover(pack), ScaleMode.ScaleToFit);

        private Texture2D PackCover(B4Pack pack) => pack switch
            {
                B4Pack.BasicHero => basicHeroPack,
                B4Pack.UpgradeHero => upgradeHeroPack,
                B4Pack.PatrolHero => patrolHeroPack,
                _ => B4Battle.IsSpell(pack) ? SkillCover(pack) : prepCareers[(int)pack]
            };

        private static void DrawWrapper(Rect rect, float angle, Texture2D texture, ScaleMode scale = ScaleMode.StretchToFill)
        {
            var matrix = GUI.matrix;
            var color = GUI.color;
            Vector2 center = rect.center;
            var pivot = new Vector3(center.x, center.y, 0);
            GUI.matrix = matrix * Matrix4x4.TRS(pivot, Quaternion.Euler(0, 0, angle), Vector3.one) *
                Matrix4x4.Translate(-pivot);
            GUI.color = new Color(.32f, .25f, .11f, .50f * color.a);
            GUI.DrawTexture(new Rect(rect.position + new Vector2(1, 3), rect.size), texture, scale);
            GUI.color = color;
            GUI.DrawTexture(rect, texture, scale);
            GUI.color = color;
            GUI.matrix = matrix;
        }

        private void AdvanceToPackCount(int target)
        {
            const float step = 1f / 60;
            for (int i = 0; i < 3200 && (battle.State == BattleState.Opening || battle.State == BattleState.Active); i++)
            {
                if (battle.PackCount == target)
                {
                    int count = GetFanSlots();
                    bool landed = true;
                    for (int slot = 0; slot < count; slot++)
                        landed &= battle.PackArrivalProgress(fanSlots[slot]) >= 1;
                    if (landed) return;
                }
                // Captures and smoke tests need to see the whole supply cycle even when pairs merge.
                if (target == B4Battle.PackCapacity)
                    foreach (var unit in battle.Units) unit.Recovery = 1000;
                battle.Step(step);
            }
            throw new InvalidOperationException($"B4 did not receive {target} packs.");
        }

        private void CheckFullStorage()
        {
            AdvanceToPackCount(B4Battle.PackCapacity);
            int count = GetFanSlots();
            for (int index = 0; index < count; index++)
            {
                int expectedSlot = fanSlots[index];
                var point = FanPackRect(index, count, battle.PackAt(expectedSlot).Value, out _).center;
                if (!BeginPackGesture(MousePointer, point) || heldSlot != expectedSlot)
                    throw new InvalidOperationException($"B4 fan card {index} did not receive input.");
                CancelPackGesture();
            }
        }

        private IEnumerator CaptureHeroVariants(string directory)
        {
            Application.runInBackground = true;
            Directory.CreateDirectory(directory);
            captureFrozen = true;
            EnterBattle(B4DirectionFixture.Roster);
            battle.SetVariantSupplyFixture((B4Pack.BasicHero, B4HeroVariant.Giant),
                (B4Pack.BasicHero, B4HeroVariant.Tiny), (B4Pack.Water, B4HeroVariant.None));
            while (battle.State == BattleState.Opening) battle.Step(BattleStep);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "01-supply-preview.png"));
            AdvanceToPackCount(2);
            if (battle.RevealedVariantAt(0) != (Role.Fox, B4HeroVariant.Giant) ||
                battle.RevealedVariantAt(1) != (Role.Rabbit, B4HeroVariant.Tiny))
                throw new InvalidOperationException("The two supply variants must be identifiable in the basket.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "02-basket-reveal.png"));
            int count = GetFanSlots();
            int giantIndex = Array.IndexOf(fanSlots, 0, 0, count);
            var card = FanPackRect(giantIndex, count, B4Pack.BasicHero, out _);
            var post = new Vector2(91, 283);
            if (!BeginPackGesture(MousePointer, card.center) || heldSlot != 0)
                throw new InvalidOperationException("The giant pack must be draggable once it arrives.");
            MovePackGesture(post);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "03-drag-giant.png"));
            FinishPackGesture(post);
            if (battle.PackAt(0).HasValue || !battle.TryUsePack(new NVector(245, 340), 1))
                throw new InvalidOperationException("The tiny pack could not be used.");
            for (int i = 0; i < 19; i++) battle.Step(BattleStep);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "04-both-landed.png"));
            CycleBattleSpeed();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "05-battle-scale-x2.png"));
            foreach (var unit in battle.Units)
                unit.Recovery = 100;
            for (int i = 0; i < 45; i++) battle.Step(BattleStep);
            CycleBattleSpeed();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "06-battle-scale-x3.png"));
            Debug.Log("B4 HERO VARIANT CAPTURE PASS");
            Application.Quit(0);
        }

        private IEnumerator CaptureCarrotTown(string directory)
        {
            Directory.CreateDirectory(directory);
            captureFrozen = true;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "launch-cover.png"));
            EnterTownFromCover();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "main-menu.png"));
            EnterBattle(B4DirectionFixture.Roster);
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.UpgradeHero, B4Pack.PatrolHero, B4Pack.Cyclone);
            AdvanceToPackCount(1);
            animationTime = (float)battle.CombatTime;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-one-pack.png"));
            CheckFullStorage();
            animationTime = (float)battle.CombatTime;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle.png"));
            if (battle.PackAt(3) != B4Pack.Cyclone || battle.PackWasMerged(3))
                throw new InvalidOperationException("Direct two-star supply did not retain its own card.");
            CycleBattleSpeed();
            CycleBattleSpeed();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-speed-x3.png"));
            yield return CaptureSkillRanges(directory);
            yield return CapturePackMerges(directory);
            Debug.Log("B4 CARROT TOWN CAPTURE PASS");
            Application.Quit(0);
        }

        private IEnumerator CaptureSkillRanges(string directory)
        {
            bool recordMotion = Array.IndexOf(Environment.GetCommandLineArgs(), "-b4-capture-pack-motion") >= 0;
            EnterBattle(B4DirectionFixture.Roster);
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble,
                B4Pack.Fireball, B4Pack.Fireball, B4Pack.Water, B4Pack.Wind);
            const float step = 1f / 60;
            while (battle.State == BattleState.Opening) battle.Step(step);
            var target = battle.Units[battle.Units.Count - 1];
            target.Recovery = 1000;
            var offscreen = new NVector(1800, 1800);
            target.Position = offscreen;
            // Keep both monster silhouettes in the fire and water footage for the alpha regression.
            B4Unit secondary = null;
            for (int i = 0; i < 360 && secondary == null; i++)
            {
                foreach (var unit in battle.Units) unit.Recovery = 1000;
                battle.Step(step);
                foreach (var unit in battle.Units)
                    if (unit.Role == Role.Mushroom) { secondary = unit; break; }
            }
            if (secondary == null) throw new InvalidOperationException("Monster overlay capture did not spawn a mushroom.");
            secondary.Recovery = 1000;
            secondary.Position = offscreen;
            target.Position = B4Battle.Beacon + new NVector(19, 6);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "beacon-monster-behind.png"));
            target.Position = B4Battle.Beacon + new NVector(19, 32);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "beacon-monster-front.png"));
            target.Position = offscreen;
            bool recordMerged = Array.IndexOf(Environment.GetCommandLineArgs(), "-b4-capture-merged-motion") >= 0;
            bool recordedFireball = false;
            for (int draw = 0; draw < 7; draw++)
            {
                for (int i = 0; i < 520 && battle.PackArrivalProgress(0) < 1; i++) battle.Step(step);
                var slot = FanCenter;
                if (battle.PackAt(0) is not B4Pack pack || !BeginPackGesture(MousePointer, slot))
                    throw new InvalidOperationException("Skill capture did not receive a pack.");
                if (!B4Battle.IsSpell(pack))
                {
                    var destination = ToGui(B4Battle.Beacon + new NVector(56, 62));
                    MovePackGesture(destination);
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(directory, "aim-Hero.png"));
                    FinishPackGesture(destination);
                    if (battle.Drops.Count != 1 || ToGui(battle.Drops[0].Position) != destination || battle.PackCount != 0)
                        throw new InvalidOperationException("Hero preview did not deploy at the indicated point.");
                    continue;
                }

                var origin = B4Battle.Beacon + (pack switch
                {
                    B4Pack.Earth => recordMotion ? new NVector(-58, 105) : NVector.Zero,
                    B4Pack.Wind => new NVector(3, 42),
                    B4Pack.Fire => new NVector(-46, 71),
                    B4Pack.Fireball => new NVector(-57, -78),
                    B4Pack.Water => new NVector(16, 99),
                    _ => new NVector(55, 61)
                });
                target.Position = pack == B4Pack.Earth ? origin : origin + new NVector(1, 8);
                target.Health = recordMotion ? 500 : 150;
                var actors = (System.Collections.Generic.List<B4Unit>)battle.Units;
                if (!actors.Contains(target)) actors.Add(target);
                if (pack == B4Pack.Wind)
                {
                    var direction = NVector.Normalize(origin - B4Battle.Beacon);
                    target.Position = origin + direction * 40;
                    secondary.Position = origin + direction * 90;
                    secondary.Health = recordMotion ? 500 : 150;
                }
                else if (pack == B4Pack.Fire || pack == B4Pack.Water || pack == B4Pack.Earth)
                {
                    secondary.Position = origin + (pack switch
                    {
                        B4Pack.Earth => new NVector(-51, 34),
                        B4Pack.Fire => new NVector(-45, -24),
                        _ => new NVector(-48, 0)
                    });
                    secondary.Health = recordMotion ? 500 : 150;
                }
                else if (pack == B4Pack.Fireball)
                {
                    secondary.Position = origin + new NVector(-23, 5);
                    secondary.Health = 150;
                }
                if (!actors.Contains(secondary)) actors.Add(secondary);
                foreach (var unit in actors)
                {
                    unit.Recovery = 1000;
                    unit.Windup = 0;
                    if (!unit.Allied && unit != target && unit != secondary) unit.Position = offscreen;
                }
                if (pack == B4Pack.Pebble)
                {
                    var empty = origin + new NVector(0, 42);
                    if (battle.AimSpell(pack, empty).HasValue)
                        throw new InvalidOperationException("Pebble capture did not find an empty area.");
                    MovePackGesture(ToGui(empty));
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(directory, "aim-Pebble-no-target.png"));
                    FinishPackGesture(ToGui(empty));
                    if (battle.PackAt(0) != pack || battle.PackSpells.Count != 0 || !BeginPackGesture(MousePointer, slot))
                        throw new InvalidOperationException("Empty-ground pebble drop did not preserve the pack.");
                }
                MovePackGesture(ToGui(origin));
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(directory, $"aim-{pack}.png"));
                FinishPackGesture(ToGui(origin));
                if (battle.PackSpells.Count != 1 || battle.PackSpells[0].Aim.Pack != pack || battle.PackCount != 0)
                    throw new InvalidOperationException($"Skill capture failed to release {pack}.");
                if (pack == B4Pack.Fireball)
                {
                    if (recordedFireball)
                        for (int frame = 0; frame < 60; frame++) battle.Step(step);
                    else
                    {
                        yield return CaptureMergedCast(directory, "Fireball", recordMerged, peak: 26);
                        recordedFireball = true;
                    }
                }
                else if (recordMotion) yield return CapturePackMotion(directory, pack, step, target);
                else
                {
                    for (int i = 0; i < (pack == B4Pack.Earth ? 26 : 10); i++) battle.Step(step);
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(directory, $"cast-{pack}.png"));
                }
                target.Position = offscreen;
                secondary.Position = offscreen;
            }
        }

        private IEnumerator CapturePackMerges(string directory)
        {
            EnterBattle(B4DirectionFixture.Roster);
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble,
                B4Pack.Fireball, B4Pack.Fireball, B4Pack.Water, B4Pack.Wind, B4Pack.Water, B4Pack.Wind);
            while (battle.State == BattleState.Opening) battle.Step(1f / 60);
            var target = battle.Units[battle.Units.Count - 1];
            var origin = new NVector(170, 213);
            target.Position = origin + new NVector(-7, 15);
            var others = new System.Collections.Generic.List<B4Unit>();
            for (int index = 0; index < 3; index++)
            {
                var enemy = new B4Unit(index == 1 ? Role.Mushroom : Role.Sprout,
                    origin + new NVector(index % 2 == 0 ? -17 : 22, -14 - index * 16), 150);
                ((System.Collections.Generic.List<B4Unit>)battle.Units).Add(enemy);
                others.Add(enemy);
            }
            for (int frame = 0; frame < 2500 && battle.CombatTime < 40.55; frame++)
            {
                foreach (var unit in battle.Units)
                {
                    unit.Recovery = 1000;
                    if (!unit.Allied && unit != target && !others.Contains(unit)) unit.Position = new NVector(1800);
                }
                battle.Step(1f / 60);
                if (frame == 1431 || frame == 1469 || frame == 2390 || frame == 2429)
                {
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(directory, $"merge-{frame}.png"));
                }
            }
            if (battle.PackAt(1) != B4Pack.Earth || battle.PackAt(2) != B4Pack.Fire)
                throw new InvalidOperationException("The visual fixture did not automatically merge both pairs.");
            bool record = Array.IndexOf(Environment.GetCommandLineArgs(), "-b4-capture-merged-motion") >= 0;
            yield return CaptureMergedAim(directory, B4Pack.Fire, origin, 2);
            yield return CaptureMergedCast(directory, "FireRing", record, peak: 12, duration: 204);
            yield return CaptureMergedAim(directory, B4Pack.Earth, target.Position, 1);
            yield return CaptureMergedCast(directory, "Earth", record, peak: 30);

            // Draw both pairs from the normal supply schedule.
            for (int frame = 0; frame < 2100 && battle.CombatTime < 72.55; frame++)
            {
                foreach (var unit in battle.Units)
                {
                    unit.Recovery = 1000;
                    if (!unit.Allied && unit != target && !others.Contains(unit)) unit.Position = new NVector(1800);
                }
                battle.Step(1f / 60);
            }
            if (battle.PackAt(1) != B4Pack.Undertow || battle.PackAt(2) != B4Pack.Cyclone)
                throw new InvalidOperationException("The visual fixture did not merge its two water and wind pairs.");

            var tideAt = new NVector(214, 361);
            for (int i = 0; i < others.Count; i++)
            {
                others[i].Health = 150;
                others[i].Position = tideAt + new NVector(-30 + i * 25, -22 + i * 13);
            }
            target.Position = tideAt + new NVector(14, -12);
            others[0].Position = tideAt + NVector.Normalize(new NVector(78, -34)) * 71;
            target.Health = 150;
            yield return CaptureMergedAim(directory, B4Pack.Undertow, tideAt, 1);
            yield return CaptureMergedCast(directory, "Undertow", record, peak: 12, duration: 132);
            while (battle.PackSpells.Count > 0) battle.Step(1f / 60);

            var windAt = B4Battle.Beacon + new NVector(0, 42);
            for (int i = 0; i < others.Count; i++)
                others[i].Position = windAt + new NVector((i - 1) * 43, 81 + i * 4);
            target.Position = windAt + new NVector(65, 120);
            yield return CaptureMergedAim(directory, B4Pack.Cyclone, windAt, 2);
            yield return CaptureMergedCast(directory, "Cyclone", record, peak: 22);
        }

        private IEnumerator CaptureMergedAim(string directory, B4Pack pack, NVector at, int slot)
        {
            int count = GetFanSlots();
            int index = Array.IndexOf(fanSlots, slot, 0, count);
            if (index < 0 || battle.PackAt(slot) != pack)
                throw new InvalidOperationException($"Could not pick up the merged {pack}.");
            var face = FanPackRect(index, count, pack, out _);
            var pickup = face.center + Vector2.right * (index == count - 1 ? 0 : Mathf.Sign(face.center.x - FanCenter.x) * face.width * .39f);
            if (PickPack(pickup) != slot || !BeginPackGesture(MousePointer, pickup))
                throw new InvalidOperationException($"The merged {pack} is covered in the fan.");
            var destination = ToGui(at);
            MovePackGesture(destination);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, $"aim-{pack}.png"));
            FinishPackGesture(destination);
            if (battle.PackAt(slot).HasValue)
                throw new InvalidOperationException($"Could not cast the merged {pack}.");
        }

        private IEnumerator CaptureMergedCast(string directory, string skill, bool record, int peak, int duration = 60)
        {
            var motion = Path.Combine(directory, skill);
            if (record) Directory.CreateDirectory(motion);
            int step = duration > 60 ? 4 : 2;
            for (int frame = 0; frame <= duration; frame += step)
            {
                if (record || frame == peak)
                {
                    yield return new WaitForEndOfFrame();
                    if (frame == peak) SaveFrame(Path.Combine(directory, $"cast-{skill}.png"));
                    if (record) SaveFrame(Path.Combine(motion, $"{frame / step:D3}.png"));
                }
                for (int tick = 0; tick < step; tick++) battle.Step(1f / 60);
            }
        }

        private IEnumerator CapturePackMotion(string directory, B4Pack pack, float step, B4Unit target)
        {
            string path = Path.Combine(directory, pack.ToString());
            Directory.CreateDirectory(path);
            float duration = battle.PackSpells[0].Duration;
            if (pack == B4Pack.Earth) duration = B4PackSpell.EarthWarning + B4PackSpell.StunDuration;
            if (pack == B4Pack.Fire || pack == B4Pack.Earth)
            {
                // Clear the status footage of active hero attack effects.
                foreach (var unit in battle.Units)
                {
                    if (!unit.Allied) continue;
                    unit.Recovery = duration + .2f;
                    unit.Windup = 0;
                }
            }
            int frames = Mathf.CeilToInt((duration + .14f) / (2 * step));
            for (int i = 0; i < frames; i++)
            {
                // Move the burning test monster off the ground effect so the attached flames can be checked alone.
                if (pack == B4Pack.Fire && i >= 7 && i < 23) target.Position += new NVector(3, 1.5f);
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(path, $"{i:D3}.png"));
                battle.Step(step);
                battle.Step(step);
                animationTime += 2 * step;
            }
        }

        private static void SaveFrame(string path)
        {
            var frame = new Texture2D(Screen.width, Screen.height, TextureFormat.RGB24, false);
            try
            {
                frame.ReadPixels(new Rect(0, 0, frame.width, frame.height), 0, 0, false);
                File.WriteAllBytes(path, frame.EncodeToPNG());
            }
            finally
            {
                Destroy(frame);
            }
        }
    }
}
