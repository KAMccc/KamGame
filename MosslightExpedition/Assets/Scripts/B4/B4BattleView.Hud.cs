using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private static readonly Color32 HudIvory = new Color32(255, 239, 205, 255);
        private static readonly Color32 HudGreen = new Color32(49, 68, 38, 255);
        private static readonly Color32 HudRim = new Color32(168, 114, 68, 255);
        private static readonly Rect SpeedButton = new Rect(253, 40, 51, 45);
        private static readonly Rect PauseButton = new Rect(312, 40, 45, 45);
        private static readonly Rect SupplyCard = new Rect(266, 540, 50, 55);
        private static readonly Rect SupplySwapButton = new Rect(258, 592, 75, 33);
        private GUIStyle hudText;
        private B4Relic? inspectedBattleRelic;
        private double supplyInspectUntil;

        private static void BattleHudFrame(Rect rect, bool dark = false, float opacity = 1)
        {
            RelicChoiceShape(new Rect(rect.x, rect.y + 2, rect.width, rect.height), WithAlpha(Ink, .48f * opacity), 3);
            RelicChoiceShape(rect, WithAlpha(Ink, opacity), 3);
            RelicChoiceShape(new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2),
                WithAlpha(HudRim, opacity), 2);
            RelicChoiceShape(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4),
                WithAlpha(dark ? HudGreen : HudIvory, opacity), 2);
            Fill(new Rect(rect.x + 5, rect.y + 2, rect.width - 10, 1),
                WithAlpha(dark ? new Color32(105, 125, 74, 255) : new Color32(255, 249, 229, 255), opacity));
        }

        private void DrawBattleControls()
        {
            var speed = new Rect(SpeedButton.center.x - 20, SpeedButton.center.y - 15, 40, 30);
            var pause = new Rect(PauseButton.center.x - 18, PauseButton.center.y - 15, 36, 30);
            BattleHudFrame(speed);
            BattleHudFrame(pause, dark: true);
            Label(speed, $"×{battleSpeed}", largeText, HudGreen);
            float x = pause.center.x, y = pause.center.y - 7;
            Fill(new Rect(x - 6, y, 4, 14), HudIvory);
            Fill(new Rect(x + 2, y, 4, 14), HudIvory);
            if (packPointer != NoPointer) return;
            if (!battle.Paused && GUI.Button(SpeedButton, GUIContent.none, GUIStyle.none)) CycleBattleSpeed();
            if (GUI.Button(PauseButton, GUIContent.none, GUIStyle.none)) TogglePause();
        }

        private void DrawBattlePause()
        {
            Fill(new Rect(0, 0, Width, Height), new Color(.11f, .10f, .07f, .30f));
            BattleHudFrame(new Rect(83, 237, 194, 121), dark: true);
            Label(new Rect(90, 245, 180, 26), "战斗暂停", largeText, HudIvory);
            if (BattleMenuButton(new Rect(104, 274, 152, 29), "继续守卫", dark: false)) TogglePause();
            if (preparation.Relics.Count > 0)
            {
                if (BattleMenuButton(new Rect(99, 315, 77, 25), "本局遗物"))
                {
                    inspectedBattleRelic = null;
                    showRelicDetails = true;
                }
                if (BattleMenuButton(new Rect(184, 315, 77, 25), "返回备战")) ReturnFromBattle();
            }
            else if (BattleMenuButton(new Rect(127, 315, 106, 25), "返回备战")) ReturnFromBattle();
        }

        private bool BattleMenuButton(Rect rect, string label, bool dark = true)
        {
            BattleHudFrame(rect, dark);
            Label(rect, label, hudText, dark ? HudIvory : HudGreen);
            return GUI.Button(rect, GUIContent.none, GUIStyle.none);
        }

        private void DrawBattleRelics()
        {
            const float tileSize = 30, gap = 5;
            for (int i = 0; i < preparation.Relics.Count; i++)
            {
                var relic = preparation.Relics[i];
                var tile = new Rect(13 + i * (tileSize + gap), 55, tileSize, tileSize);
                int remaining = battle.RelicRemaining(relic);
                float glow = 0;
                foreach (var cue in battle.Cues)
                    if (cue.Kind == CueKind.Relic && cue.Relic == relic)
                        glow = Mathf.Max(glow, 1 - cue.Age / .55f);

                // Split the gap evenly between neighboring buttons and keep the row below the stage plaque.
                var hit = new Rect(tile.x - gap / 2, tile.y - 1, tileSize + gap, tileSize + 8);
                if (glow > 0)
                    RelicChoiceShape(new Rect(tile.x - 2, tile.y - 1, tileSize + 4, tileSize + 5),
                        WithAlpha(Gold, glow * .77f), 5);
                BattleHudFrame(tile);
                DrawRelicArtwork(new Rect(tile.x + 4, tile.y + 4, 22, 22), relic, remaining == 0 && glow <= 0 ? .52f : 1);
                if (remaining > 1 && RelicHasUseCounter(relic))
                {
                    var counter = new Rect(tile.xMax - 13, tile.y - 1, 15, 13);
                    BattleHudFrame(counter);
                    Label(counter, remaining.ToString(), smallText, Ink);
                }

                if (!battle.Paused && packPointer == NoPointer && GUI.Button(hit, GUIContent.none, GUIStyle.none))
                {
                    TogglePause();
                    inspectedBattleRelic = relic;
                    showRelicDetails = true;
                }
            }
        }


        private System.Collections.IEnumerator CaptureBattleHud(string directory)
        {
            System.IO.Directory.CreateDirectory(directory);
            captureFrozen = true;
            for (int round = 1; round <= 2; round++)
            {
                preparation.Begin();
                preparation.Settle(true);
                var relic = round == 1 ? B4Relic.BasketClasp : preparation.RelicOffers[1];
                if (!preparation.ClaimReward() || !preparation.TryClaimRelic(relic) || !preparation.Continue())
                    throw new System.InvalidOperationException("The HUD fixture could not set up its relics.");
            }

            page = TownPage.Battle;
            var relics = new System.Collections.Generic.List<B4Relic>(preparation.Relics) { B4Relic.PackSwap };
            battle.Reset(B4DirectionFixture.Roster, preparation.Round,
                new B4TalentLoadout(B4TalentWeb.Bit(B4Talent.LargerBasket), 0), relics);
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Fireball, B4Pack.Water, B4Pack.PatrolHero,
                B4Pack.Wind, B4Pack.Water, B4Pack.Pebble);
            for (int frame = 0; frame < 1900 && battle.CombatTime < 28; frame++) StepRelicFixture();
            if (battle.PackCount != 3 || Mathf.Abs(battle.SupplyProgress - .5f) > .02f)
                throw new System.InvalidOperationException("The HUD fixture did not reach a half-filled hero pack.");
            CycleBattleSpeed();
            CycleBattleSpeed();
            yield return new WaitForEndOfFrame();
            SaveFrame(System.IO.Path.Combine(directory, "battle-hud-supply.png"));

            if (!battle.DamageBeacon(24) || !battle.BeaconHealthVisible)
                throw new System.InvalidOperationException("The HUD fixture did not reveal the carrot health bar.");
            yield return new WaitForEndOfFrame();
            SaveFrame(System.IO.Path.Combine(directory, "battle-hud-hit.png"));

            for (int frame = 0; frame < 1000 && battle.CombatTime < 44; frame++) StepRelicFixture();
            if (battle.PackCount != 5 || battle.NextSupplyMerge != B4Pack.Undertow)
                throw new System.InvalidOperationException("The HUD fixture did not reach a full basket with a merge.");
            int count = GetFanSlots();
            for (int i = 0; i < count; i++)
            {
                int slot = fanSlots[i];
                var face = FanPackRect(i, count, battle.PackAt(slot).Value, out float angle);
                float radians = angle * Mathf.Deg2Rad;
                var edge = new Vector2(Mathf.Cos(radians), Mathf.Sin(radians)) * (face.width * .39f);
                if (PickPack(face.center) != slot && PickPack(face.center - edge) != slot && PickPack(face.center + edge) != slot)
                    throw new System.InvalidOperationException($"Five-pack fan lost its touch target for slot {slot}.");
            }
            yield return new WaitForEndOfFrame();
            SaveFrame(System.IO.Path.Combine(directory, "battle-hud-full-merge.png"));

            TogglePause();
            yield return new WaitForEndOfFrame();
            SaveFrame(System.IO.Path.Combine(directory, "battle-hud-paused.png"));
            TogglePause();

            for (int frame = 0; frame < 275 && battle.CombatTime < 48.45; frame++) StepRelicFixture();
            if (battle.PackCount != 5 || battle.PackAt(2) != B4Pack.Undertow)
                throw new System.InvalidOperationException("Supply failed to merge automatically at capacity.");
            battle.SetSupplyFixture(B4Pack.Water);
            yield return new WaitForEndOfFrame();
            SaveFrame(System.IO.Path.Combine(directory, "battle-hud-swap.png"));
            if (battle.PackSwapOffer != B4Pack.Wind || !battle.TrySwapPreview() || battle.NextSupplyPack != B4Pack.Wind)
                throw new System.InvalidOperationException("The swapped card does not match the offered card.");
            Debug.Log("B4 HUD CAPTURE PASS: latest pack covers, half-filled supply, carrot hit, five touch targets, pause, full-basket merge and swap.");
            Application.Quit(0);
        }

        private void DrawSupplyPreview()
        {
            var pack = battle.NextSupplyPack;
            var alternate = battle.PackSwapOffer;
            var bounds = SupplyCard;
            if (alternate.HasValue) bounds.y -= 9;
            var texture = PackCover(pack);
            float scale = Mathf.Min(bounds.width / texture.width, bounds.height / texture.height);
            var size = new Vector2(texture.width * scale, texture.height * scale);
            var face = new Rect(bounds.center - size * .5f, size);
            var previous = GUI.color;
            GUI.color = new Color(.37f, .27f, .17f, .29f);
            GUI.DrawTexture(new Rect(face.position + new Vector2(1, 2), face.size), texture);

            float rejected = battle.FullDrawFlash;
            float progress = rejected > 0 ? 1 : battle.SupplyProgress;
            GUI.color = new Color(.56f, .49f, .40f, .50f);
            GUI.DrawTexture(face, texture);
            if (progress > 0)
            {
                GUI.color = rejected > 0 ? Color.Lerp(Color.white, new Color(1, .56f, .45f), rejected) : Color.white;
                float height = face.height * progress;
                GUI.DrawTextureWithTexCoords(new Rect(face.x, face.yMax - height, face.width, height),
                    texture, new Rect(0, 0, 1, progress), true);
            }
            GUI.color = previous;

            if (battle.NextSupplyHasVariant && variantReveal != VariantReveal.Landing)
                DrawVariantRibbon(new Rect(face.center.x - 22, face.yMax - 13, 44, 14), "有变种", Ink);
            DrawPreviewClasp(face);
            var merge = battle.NextSupplyMerge;
            bool blocked = battle.PackCount >= battle.StorageCapacity && !merge.HasValue;
            if (merge is B4Pack upgradedPack)
            {
                var badge = new Rect(face.xMax - 6, face.y + (battle.PreviewHasClasp || battle.PreviewCanReceiveClasp ? 17 : 3), 17, 22);
                BattleHudFrame(badge);
                GUI.DrawTexture(new Rect(badge.x + 2, badge.y + 2, 13, 18),
                    SkillCover(upgradedPack), ScaleMode.ScaleToFit);
            }
            if (blocked)
            {
                var badge = new Rect(face.xMax - 9, face.y + (battle.PreviewHasClasp || battle.PreviewCanReceiveClasp ? 16 : 3), 15, 13);
                BattleHudFrame(badge);
                Fill(new Rect(badge.x + 4, badge.y + 6, 7, 2), HudRim);
            }
            for (int slot = 0; slot < battle.StorageCapacity; slot++)
            {
                if (!battle.PackAt(slot).HasValue) continue;
                float age = (float)(battle.CombatTime - battle.PackStoredAt(slot));
                if (age < 0 || age >= .17f) continue;
                OneShot(goldGlint, bounds.center, age, .17f, .32f);
                break;
            }

            if (!battle.Paused && packPointer == NoPointer)
            {
                var hit = new Rect(bounds.x - 2, bounds.y - 3, bounds.width + 4, bounds.height + 6);
                if (GUI.Button(hit, GUIContent.none, GUIStyle.none))
                    supplyInspectUntil = battle.CombatTime < supplyInspectUntil ? 0 :
                        battle.CombatTime + System.Math.Min(2, battle.SecondsUntilSupply);
                if (battle.CombatTime < supplyInspectUntil)
                {
                    var hint = new Rect(226, DockTop - 26, 123, 21);
                    BattleHudFrame(hint);
                    string text = merge is B4Pack merged ? $"{PackName(pack)} → {PackName(merged)}" :
                        blocked ? $"{PackName(pack)} · 已存满" : PackName(pack);
                    Label(hint, text, smallText, Ink);
                }
            }
            if (alternate is B4Pack swap) DrawPreviewSwap(SupplySwapButton, swap);
        }
    }
}
