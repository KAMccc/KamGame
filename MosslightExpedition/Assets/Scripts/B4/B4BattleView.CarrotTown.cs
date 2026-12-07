using System;
using System.Collections;
using System.IO;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private enum TownPage { Garden, Companions, Storage, Battle }

        private const int DockTop = 508;
        private static readonly Vector2 FanCenter = new Vector2(137, 568);
        private static readonly Rect BasketLining = new Rect(32, 544, 204, 62);
        private static readonly (float X, float Angle)[][] FanPoses =
        {
            Array.Empty<(float, float)>(),
            new (float, float)[] { (0, 0) },
            new (float, float)[] { (-30, -12), (17, 3) },
            new (float, float)[] { (-52, -13), (48, 13), (0, 0) },
            new (float, float)[] { (-77, -16), (-42, -9), (50, 13), (3, 0) },
        };
        private static readonly Rect StartButton = new Rect(71, 450, 223, 100);
        private static readonly Rect CompanionsTab = new Rect(128, 561, 110, 67);
        private static readonly Rect StorageTab = new Rect(245, 561, 102, 67);
        private static readonly string[] HeroDuties = { "举盾防御", "下劈重击", "大魔球术", "扇形风箭", "范围治疗" };
        private static readonly string[] SkillNames = { "投石子", "火种", "横流", "地震环", "逐风" };
        private readonly int[] fanSlots = new int[B4Battle.PackCapacity];
        private Texture2D townHome, dock, dockLining, townHud, carrot, carrotIcon, portraitFrame;
        private Texture2D[] seedPacks, skillPacks;
        private Font townFont;
        private TownPage page;
        private bool captureFrozen;

        private void LoadCarrotTown()
        {
            townHome = Asset("CarrotTown/home");
            arena = Asset("CarrotTown/arena-simple");
            dock = Asset("CarrotTown/dock");
            dockLining = Asset("CarrotTown/dock-lining");
            townHud = Asset("CarrotTown/battle-hud");
            carrot = Asset("CarrotTown/carrot");
            carrotIcon = Asset("CarrotTown/carrot-icon");
            portraitFrame = Asset("CarrotTown/portrait-frame");
            seedPacks = new[] { Asset("CarrotTown/pack-cream"), Asset("CarrotTown/pack-gold"), Asset("CarrotTown/pack-green") };
            skillPacks = new[] { Asset("SkillPacks/pebble"), Asset("SkillPacks/fire"), Asset("SkillPacks/water"),
                Asset("SkillPacks/earth"), Asset("SkillPacks/wind") };
            townFont = Font.CreateDynamicFontFromOSFont(
                new[] { "Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC", "Noto Sans SC", "Droid Sans Fallback" }, 18);
        }

        private void DrawTown()
        {
            GUI.DrawTexture(new Rect(0, 0, Width, Height), townHome);
            Label(new Rect(113, 131, 43, 29), "首发 5", smallText, Ink);
            Label(new Rect(254, 131, 46, 29), $"耐久 {B4Battle.BeaconMaximum}", smallText, Ink);

            if (page == TownPage.Garden)
            {
                if (ArtworkButton(StartButton, "开园迎敌")) EnterBattle();
                if (ArtworkButton(CompanionsTab, "伙伴")) page = TownPage.Companions;
                if (ArtworkButton(StorageTab, "仓库")) page = TownPage.Storage;
                return;
            }

            Fill(new Rect(0, 0, Width, Height), new Color(.12f, .15f, .06f, .51f));
            PanelFrame(new Rect(27, 134, 306, 386));
            Label(new Rect(40, 155, 280, 34), page == TownPage.Companions ? "菜园伙伴" : "种子包仓库", largeText, Gold);
            if (page == TownPage.Companions)
            {
                for (int i = 0; i < HeroNames.Length; i++)
                {
                    float y = 194 + i * 48;
                    DrawHeroPortrait(new Rect(60, y, 52, 43), (Role)i);
                    Label(new Rect(112, y + 3, 122, 36), HeroNames[i], buttonText, Cream);
                    Label(new Rect(223, y + 3, 83, 36), HeroDuties[i], smallText, Gold);
                }
            }
            else
            {
                DrawSeedPack(new Rect(124, 211, 56, 83), -15, 2);
                DrawSeedPack(new Rect(164, 209, 56, 83), 14, 1);
                DrawSeedPack(new Rect(143, 202, 65, 91), 0, 0);
                Label(new Rect(47, 314, 266, 30), "开局自动打开 5 包", buttonText, Cream);
                Label(new Rect(47, 354, 266, 28), $"每 {B4Battle.SupplyInterval} 秒补给一包，最多存 {B4Battle.PackCapacity} 包", smallText, Cream);
                Label(new Rect(47, 386, 266, 24), "英雄包召集伙伴，技能包直接作用于战场", smallText, Cream);
                Label(new Rect(47, 414, 266, 24), "点按自动选点，拖拽可指定落点", smallText, Cream);
            }
            if (Button(new Rect(115, 466, 130, 31), "返回菜园", buttonText)) ShowGarden();
        }

        private static bool ArtworkButton(Rect rect, string label)
        {
            return GUI.Button(rect, new GUIContent(string.Empty, label), GUIStyle.none);
        }

        private void DrawBattleCounters()
        {
            GUI.DrawTexture(new Rect(0, 10, Width, 38), townHud);
            GUI.DrawTexture(new Rect(274, 16, 26, 26), carrotIcon, ScaleMode.ScaleToFit);
            Label(new Rect(58, 13, 36, 29), battle.PackCount.ToString(), largeText, Ink);
            Label(new Rect(136, 13, 85, 29), $"{battle.Wave} / {B4Battle.WaveCount}", largeText, Ink);
            Label(new Rect(300, 13, 40, 29), battle.BeaconHealth.ToString(), largeText, Ink);
        }

        private static void PanelFrame(Rect rect)
        {
            Fill(rect, Ink);
            Fill(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4), Gold);
            Fill(new Rect(rect.x + 5, rect.y + 5, rect.width - 10, rect.height - 10), Panel);
        }

        private void EnterBattle()
        {
            ResetBattle();
            time = animationTime = 0;
            page = TownPage.Battle;
        }

        private void ShowGarden()
        {
            CancelPackGesture();
            page = TownPage.Garden;
        }

        private int OldestReadyPack()
        {
            int oldest = -1;
            for (int slot = 0; slot < B4Battle.PackCapacity; slot++)
                if (battle.PackArrivalProgress(slot) >= 1 &&
                    (oldest < 0 || battle.PackStoredAt(slot) < battle.PackStoredAt(oldest))) oldest = slot;
            return oldest;
        }

        private int GetFanSlots()
        {
            int count = 0;
            for (int slot = 0; slot < B4Battle.PackCapacity; slot++)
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
                var art = skillPacks[SpellIndex(pack)];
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
            var stitch = new Color32(216, 170, 85, 255);
            for (int y = 534; y < 610; y += 7) Fill(new Rect(267, y, 1.5f, 4), stitch);
            if (battle.State == BattleState.Opening || battle.State == BattleState.Active)
            {
                float flash = battle.FullDrawFlash;
                Color status = flash > 0 ? InvalidDrop : Cream;
                if (flash > 0) Fill(new Rect(281, 530, 54, 77), new Color(1, .22f, .15f, flash * .45f));
                var next = battle.NextSupplyPack;
                if (B4Battle.IsSpell(next)) DrawPackArt(SupplyCard, 0, next);
                else DrawHeroPortrait(SupplyCard, (Role)next);
                int seconds = (int)Math.Ceiling(battle.SecondsUntilSupply);
                Label(new Rect(281, 577, 53, 22), flash > 0 ? "已存满" : $"{seconds}s", largeText, status);
                Bar(new Rect(282, 601, 51, 6), (float)(1 - battle.SecondsUntilSupply / B4Battle.SupplyInterval), Gold);
            }

            int count = GetFanSlots();
            if (count <= 1) GUI.DrawTexture(BasketLining, dockLining);
            if (count == 0)
            {
                Label(new Rect(25, 548, 224, 45), "等待种子包", largeText, Cream);
                return;
            }

            for (int index = 0; index < count; index++)
            {
                int slot = fanSlots[index];
                if (battle.PackAt(slot) is not B4Pack pack || (draggingPack && slot == heldSlot)) continue;
                var face = FanPackRect(index, count, pack, out float angle);
                int paper = index == count - 1 ? 0 : 1 + index % (seedPacks.Length - 1);
                float progress = battle.PackArrivalProgress(slot);
                if (progress >= 1)
                {
                    DrawPackArt(face, angle, pack, paper);
                    continue;
                }
                float ease = progress * (2 - progress);
                var center = Vector2.Lerp(SupplyCard.center, face.center, ease) - Vector2.up * (Mathf.Sin(progress * Mathf.PI) * 18);
                var size = Vector2.Lerp(new Vector2(25, 38), face.size, ease);
                DrawPackArt(new Rect(center - size * .5f, size), Mathf.Lerp(8, angle, ease), pack, paper);
            }

            if (battle.State == BattleState.Active && !battle.Paused && !draggingPack)
            {
                int selected = packPointer == NoPointer ? PickPack(Event.current.mousePosition) : heldSlot;
                if (battle.PackAt(selected) is B4Pack selectedPack)
                {
                    var hint = new Rect(90, DockTop - 25, 94, 21);
                    PanelFrame(hint);
                    Label(hint, PackName(selectedPack), smallText, Cream);
                }
            }
        }

        private static string PackName(B4Pack pack) => B4Battle.IsSpell(pack) ? SkillNames[SpellIndex(pack)] : HeroNames[(int)pack];
        private static int SpellIndex(B4Pack pack) => (int)pack - (int)B4Pack.Pebble;

        private void DrawHeroPortrait(Rect rect, Role role)
        {
            GUI.DrawTexture(rect, portraitFrame);
            float width = (rect.height - 4) * ActorCellWidth / ActorCellHeight;
            GUI.DrawTextureWithTexCoords(new Rect(rect.center.x - width * .5f, rect.y + 2, width, rect.height - 4),
                heroes[(int)role], PoseUv(B4Pose.Idle, 1), true);
        }

        private void DrawSeedPack(Rect rect, float angle, int wrapper) => DrawWrapper(rect, angle, seedPacks[wrapper % seedPacks.Length]);

        private void DrawPackArt(Rect rect, float angle, B4Pack pack, int? paper = null)
        {
            if (B4Battle.IsSpell(pack)) DrawWrapper(rect, angle, skillPacks[SpellIndex(pack)], ScaleMode.ScaleToFit);
            else DrawSeedPack(rect, angle, paper ?? (int)pack);
        }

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
            for (int i = 0; i < 2130 && (battle.State == BattleState.Opening || battle.State == BattleState.Active); i++)
            {
                if (battle.PackCount == target)
                {
                    int count = GetFanSlots();
                    if (battle.PackArrivalProgress(fanSlots[0]) >= 1) return;
                }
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

        private IEnumerator CaptureCarrotTown(string directory)
        {
            Directory.CreateDirectory(directory);
            captureFrozen = true;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "main-menu.png"));
            EnterBattle();
            AdvanceToPackCount(1);
            animationTime = (float)battle.CombatTime;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-one-pack.png"));
            CheckFullStorage();
            animationTime = (float)battle.CombatTime;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle.png"));
            yield return CaptureSkillRanges(directory);
            Debug.Log("B4 CARROT TOWN CAPTURE PASS");
            Application.Quit(0);
        }

        private IEnumerator CaptureSkillRanges(string directory)
        {
            EnterBattle();
            const float step = 1f / 60;
            while (battle.State == BattleState.Opening) battle.Step(step);
            var target = battle.Units[battle.Units.Count - 1];
            target.Recovery = 1000;
            var offscreen = new NVector(1800, 1800);
            target.Position = offscreen;
            for (int draw = 0; draw < 6; draw++)
            {
                for (int i = 0; i < 520 && battle.PackArrivalProgress(0) < 1; i++) battle.Step(step);
                var slot = FanCenter;
                if (battle.PackAt(0) is not B4Pack pack || !BeginPackGesture(MousePointer, slot))
                    throw new InvalidOperationException("Skill capture did not receive a pack.");
                if (!B4Battle.IsSpell(pack))
                {
                    FinishPackGesture(slot);
                    continue;
                }

                var origin = B4Battle.Beacon + (pack switch
                {
                    B4Pack.Earth => NVector.Zero,
                    B4Pack.Wind => new NVector(3, 42),
                    B4Pack.Fire => new NVector(-46, 71),
                    B4Pack.Water => new NVector(16, 99),
                    _ => new NVector(55, 61)
                });
                target.Position = pack == B4Pack.Earth ? origin + new NVector(-31, 28) : origin + new NVector(1, 8);
                target.Health = 150;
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
                for (int i = 0; i < (pack == B4Pack.Earth ? 26 : 10); i++) battle.Step(step);
                if (battle.PackSpells.Count != 1 || battle.PackSpells[0].Aim.Pack != pack || battle.PackCount != 0)
                    throw new InvalidOperationException($"Skill capture failed to release {pack}.");
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(directory, $"cast-{pack}.png"));
                target.Position = offscreen;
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
