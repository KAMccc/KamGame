using System;
using System.Collections;
using System.IO;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private static readonly Color32 RelicPaper = new Color32(252, 232, 181, 255);
        private static readonly Color32 RelicSelected = new Color32(94, 129, 49, 255);
        private static readonly Color32 RelicChoicePaper = new Color32(255, 239, 202, 255);
        private static readonly Color32 RelicChoiceAmber = new Color32(250, 179, 62, 255);
        private static readonly Color32 RelicChoiceShade = new Color32(44, 29, 15, 70);
        private static readonly Color32 RelicBattleMask = new Color32(0, 0, 0, 66);
        private static readonly Color32 RelicRouteInk = new Color32(123, 84, 49, 255);
        private static readonly Color32 RelicReliefRope = new Color32(249, 219, 146, 255);
        // Square crops in the atlas, measured from its top-left corner in relic order.
        private static readonly (int X, int Y, int Size)[] RelicArtFrames =
        {
            (72, 73, 340), (480, 45, 370), (923, 57, 360), (1368, 65, 360),
            (71, 491, 340), (496, 501, 340), (944, 510, 322), (1365, 480, 360),
        };
        private static readonly (int X, int Y, int Size)[] NewRelicArtFrames =
        {
            (73, 78, 332), (480, 56, 374), (917, 62, 376), (1380, 87, 336),
            (44, 486, 378), (510, 505, 320), (925, 480, 360), (1354, 485, 352),
        };
        private static readonly Color32[] RelicColors =
        {
            new Color32(177, 109, 56, 255), new Color32(71, 151, 159, 255),
            new Color32(155, 114, 58, 255), new Color32(133, 106, 67, 255),
            new Color32(96, 139, 75, 255), new Color32(178, 90, 53, 255),
            new Color32(106, 101, 96, 255), new Color32(132, 110, 155, 255),
            new Color32(181, 121, 52, 255), new Color32(116, 140, 65, 255),
            new Color32(149, 104, 160, 255), new Color32(59, 144, 167, 255),
            new Color32(149, 104, 58, 255), new Color32(157, 85, 49, 255),
            new Color32(186, 89, 54, 255), new Color32(165, 125, 69, 255),
        };
        private B4Relic? selectedRelic;
        private bool showRelicDetails, showClaspRanges;
        private GUIStyle relicName, relicDescription, relicIcon, relicButton, relicCardName, relicCardHint, relicCardCompactHint, relicRoute;
        private Texture2D relicArtwork, newRelicArtwork, whistleRange;

        private void LoadRelicArt()
        {
            relicArtwork = Asset("CarrotTown/relic-icons");
            newRelicArtwork = Asset("CarrotTown/relic-icons-v2");
            whistleRange = CircleMask(B4Battle.FieldWhistleRadius, true);
        }

        private void DrawRelicArtwork(Rect rect, B4Relic relic, float opacity)
        {
            int index = (int)relic;
            bool original = index < RelicArtFrames.Length;
            var atlas = original ? relicArtwork : newRelicArtwork;
            float atlasWidth = atlas.width, atlasHeight = atlas.height;
            var (x, y, size) = original ? RelicArtFrames[index] : NewRelicArtFrames[index - RelicArtFrames.Length];
            var uv = new Rect(x / atlasWidth, 1 - (y + size) / atlasHeight, size / atlasWidth, size / atlasHeight);
            var previous = GUI.color;
            GUI.color = WithAlpha(previous, previous.a * opacity);
            GUI.DrawTextureWithTexCoords(rect, atlas, uv);
            GUI.color = previous;
        }

        private void PrepareRelicStyles()
        {
            if (relicName != null) return;
            relicName = new GUIStyle(largeText) { fontSize = 16, alignment = TextAnchor.MiddleLeft };
            relicDescription = new GUIStyle(smallText)
            {
                fontSize = 12, alignment = TextAnchor.UpperLeft, wordWrap = true, fontStyle = FontStyle.Normal,
            };
            relicIcon = new GUIStyle(largeText) { fontSize = 13 };
            relicButton = new GUIStyle(buttonText) { fontSize = 15 };
            relicCardName = new GUIStyle(largeText) { fontSize = 15 };
            relicCardHint = new GUIStyle(smallText) { wordWrap = true };
            relicCardCompactHint = new GUIStyle(relicCardHint) { fontSize = 9, wordWrap = false };
            relicRoute = new GUIStyle(smallText) { fontStyle = FontStyle.Normal };
        }

        private void DrawRelicChoice()
        {
            PrepareRelicStyles();
            Fill(new Rect(0, 0, Width, Height), RelicBattleMask);
            if (showClaspRanges)
            {
                DrawClaspRangeDetails();
                return;
            }
            var title = new Rect(108, 140, 144, 31);
            RelicChoiceFrame(title, RelicChoicePaper, Ink);
            Label(title, "选一件遗物", largeText, Ink);
            for (int index = 0; index < preparation.RelicOffers.Count; index++)
            {
                var relic = preparation.RelicOffers[index];
                var data = B4Relics.All[(int)relic];
                var card = new Rect(39 + index * 96, 187, 90, 142);
                if (GUI.Button(card, GUIContent.none, GUIStyle.none)) selectedRelic = relic;
                bool selected = selectedRelic == relic;
                RelicChoiceFrame(card, RelicChoicePaper, selected ? RelicSelected : Ink);
                DrawRelicArtwork(new Rect(card.x + 15, card.y + 9, 60, 60), relic, 1);
                Label(new Rect(card.x, card.y + 70, card.width, 16), B4Relics.RouteLabel(relic), relicRoute, RelicRouteInk);
                Label(new Rect(card.x, card.y + 85, card.width, 24), data.Name, relicCardName, Ink);
                Fill(new Rect(card.x + 12, card.y + 111, card.width - 24, 1), new Color32(195, 151, 95, 255));
                var hint = new Rect(card.x + 4, card.y + 114, card.width - 8, 25);
                var hintStyle = relicCardHint.CalcSize(new GUIContent(data.Summary)).x <= hint.width
                    ? relicCardHint : relicCardCompactHint;
                Label(hint, data.Summary, hintStyle, Ink);
                if (selected)
                {
                    var corner = new Vector2(card.xMax - 19, card.y + 11);
                    SpellLine(corner, corner + new Vector2(4, 4), 2.5f, RelicSelected);
                    SpellLine(corner + new Vector2(4, 4), corner + new Vector2(12, -4), 2.5f, RelicSelected);
                }
            }

            // Reuse a clean span of the battle dock's woven rim.
            var rail = new Rect(36, 335, 288, 10);
            var weave = new Rect(80f / 650, 1 - 37f / 263, 151f / 650, 26f / 263);
            for (int i = 0; i < 4; i++)
                GUI.DrawTextureWithTexCoords(new Rect(rail.x + i * 72, rail.y, 72, rail.height), dock, weave);

            bool ready = selectedRelic.HasValue;
            const float detailsWidth = 282;
            float detailsHeight = selectedRelic is B4Relic selectedItem
                ? Mathf.Max(79, RelicDescriptionHeight(selectedItem, detailsWidth))
                : 79;
            var details = new Rect(39, 357, detailsWidth, detailsHeight);
            RelicChoiceFrame(details, RelicChoicePaper, Ink);
            if (selectedRelic is B4Relic item)
                DrawRelicDescription(details, item);
            else
                Label(details, "选择遗物查看效果", relicCardHint, RelicRouteInk);

            var confirm = new Rect(105, details.yMax + 13, 150, 36);
            RelicChoiceFrame(confirm, ready ? RelicChoiceAmber : RelicPaper, Ink);
            Label(confirm, "确认领取", relicButton, ready ? Ink : new Color32(143, 112, 78, 255));
            if (ready && GUI.Button(confirm, GUIContent.none, GUIStyle.none)) ConfirmRelicChoice();
        }

        private void ConfirmRelicChoice()
        {
            if (!selectedRelic.HasValue || !preparation.TryClaimRelic(selectedRelic.Value)) return;
            selectedRelic = null;
            if (page == TownPage.Preparation) CompletePreparationRound();
        }

        private static string RelicUseDescription(B4Relic relic) => relic switch
        {
            B4Relic.TideBell => "每片水印最多影响 2 名敌人",
            B4Relic.ShoreBoard => "每波最多影响 2 名敌人",
            B4Relic.QuakeWedge => "每次释放地震时生效",
            _ => $"每{(B4Relics.PerBattle(relic) ? "场" : "波")} {B4Relics.Limit(relic)} 次",
        };

        private float RelicDescriptionHeight(B4Relic relic, float width)
        {
            var content = new GUIContent(B4Relics.All[(int)relic].Detail);
            return Mathf.Ceil(relicDescription.CalcHeight(content, width - 22)) + 34;
        }

        private void DrawRelicDescription(Rect rect, B4Relic relic)
        {
            var text = B4Relics.All[(int)relic].Detail;
            Label(new Rect(rect.x + 11, rect.y + 8, rect.width - 22, rect.height - 32), text,
                relicDescription, Ink);
            float footer = rect.yMax - 24;
            Fill(new Rect(rect.x + 11, footer, rect.width - 22, 1), WithAlpha(RelicRouteInk, .35f));
            Label(new Rect(rect.x + 10, footer + 2, 144, 19), RelicUseDescription(relic),
                relicCardHint, RelicRouteInk);
            if (relic == B4Relic.BasketClasp && Button(new Rect(rect.xMax - 74, footer + 3, 63, 17), "范围明细", smallText))
                showClaspRanges = true;
        }

        private void DrawClaspRangeDetails()
        {
            var frame = new Rect(45, 220, 270, 192);
            RelicChoiceFrame(frame, RelicChoicePaper, Ink);
            Label(new Rect(55, 228, 250, 32), "腾篮铜扣 · 范围明细", relicButton, Ink);
            DrawClaspRangeRow(B4Pack.Earth, 265, "半径");
            DrawClaspRangeRow(B4Pack.Fire, 290, "半径");
            DrawClaspRangeRow(B4Pack.Wind, 315, "宽度");
            DrawClaspRangeRow(B4Pack.Cyclone, 340, "宽度");
            if (Button(new Rect(123, 375, 114, 26), "返回", relicButton)) showClaspRanges = false;
        }

        private void DrawClaspRangeRow(B4Pack pack, float y, string measurement)
        {
            var normal = new B4SpellAim(pack, NVector.Zero, NVector.UnitX);
            var boosted = new B4SpellAim(pack, NVector.Zero, NVector.UnitX, boosted: true);
            float baseSize = pack == B4Pack.Earth ? normal.EarthSize : pack == B4Pack.Fire ? normal.FireSize : normal.WindSpan;
            float boostSize = pack == B4Pack.Earth ? boosted.EarthSize : pack == B4Pack.Fire ? boosted.FireSize : boosted.WindSpan;
            Label(new Rect(60, y, 110, 22), PackName(pack) + measurement, relicCardHint, Ink);
            Label(new Rect(181, y, 112, 22), $"{baseSize:0} → {boostSize:0}", relicCardHint, Ink);
            Fill(new Rect(68, y + 22, 224, 1), WithAlpha(RelicRouteInk, .35f));
        }

        private static void RelicChoiceFrame(Rect rect, Color paper, Color border)
        {
            RelicChoiceShape(new Rect(rect.x + 1, rect.y + 2, rect.width, rect.height), RelicChoiceShade, 4);
            RelicChoiceShape(rect, border, 4);
            RelicChoiceShape(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4), paper, 3);
        }

        private static void RelicChoiceShape(Rect rect, Color color, float corner)
        {
            Fill(new Rect(rect.x, rect.y + corner, rect.width, rect.height - 2 * corner), color);
            Fill(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4), color);
            Fill(new Rect(rect.x + corner, rect.y, rect.width - 2 * corner, rect.height), color);
        }

        private void DrawRelicTile(Rect rect, B4Relic relic, float opacity)
        {
            Paper(rect, Ink, 4, opacity);
            var face = new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
            Paper(face, RelicColors[(int)relic], 4, opacity);
            DrawRelicArtwork(new Rect(rect.x + 2, rect.y + 2, rect.width - 4, rect.height - 4), relic, opacity);
        }

        private void DrawRelicDetails(bool inBattle)
        {
            PrepareRelicStyles();
            Fill(new Rect(0, 0, Width, Height), inBattle ? RelicBattleMask : new Color(.09f, .13f, .07f, .55f));
            if (showClaspRanges)
            {
                DrawClaspRangeDetails();
                return;
            }
            const float rowWidth = 292;
            float height = 108;
            System.Collections.Generic.IReadOnlyList<B4Relic> relics = inBattle && inspectedBattleRelic is B4Relic inspected
                ? new[] { inspected } : preparation.Relics;
            foreach (var relic in relics)
                height += Mathf.Max(74, RelicDescriptionHeight(relic, rowWidth)) + 28;
            var frame = new Rect(22, (Height - height) * .5f, 316, height);
            PanelFrame(frame);
            Label(new Rect(frame.x, frame.y + 11, frame.width, 35), "本局遗物", largeText, Cream);
            float rowY = frame.y + 52;
            if (relics.Count == 0)
                Label(new Rect(frame.x, rowY - 11, frame.width, 23), "尚未获得遗物", smallText, Cream);
            foreach (var relic in relics)
            {
                var data = B4Relics.All[(int)relic];
                float bodyHeight = Mathf.Max(74, RelicDescriptionHeight(relic, rowWidth));
                var row = new Rect(frame.x + 12, rowY, rowWidth, bodyHeight + 22);
                Paper(row, RelicPaper, 6);
                DrawRelicTile(new Rect(row.x + 8, row.y + 6, 26, 26), relic, 1);
                Label(new Rect(row.x + 42, row.y + 5, 147, 23), data.Name, relicName, Ink);
                if (inBattle)
                {
                    string usage = relic switch
                    {
                        B4Relic.TideBell => "每片水印",
                        B4Relic.QuakeWedge => "每次地震",
                        _ => $"{(B4Relics.PerBattle(relic) ? "本场" : "本波")}剩余 {battle.RelicRemaining(relic)}",
                    };
                    Label(new Rect(row.xMax - 92, row.y + 5, 86, 23), usage, smallText, PrepText);
                }
                DrawRelicDescription(new Rect(row.x, row.y + 22, row.width, row.height - 22), relic);
                rowY = row.yMax + 6;
            }
            if (Button(new Rect(frame.x + 74, frame.yMax - 44, 168, 31), "返回", relicButton))
                showRelicDetails = false;
        }

        private static bool RelicHasUseCounter(B4Relic relic) => relic is not (B4Relic.QuakeWedge or B4Relic.TideBell);

        private void DrawPreviewClasp(Rect pack)
        {
            if (!battle.PreviewHasClasp && !battle.PreviewCanReceiveClasp) return;
            var seal = new Rect(pack.xMax - 12, pack.y + 1, 15, 15);
            var rim = new Rect(seal.x - 1, seal.y - 1, seal.width + 2, seal.height + 2);
            Paper(rim, Gold, 3);
            DrawRelicTile(seal, B4Relic.BasketClasp, battle.PreviewHasClasp ? 1 : .65f);
        }

        private void DrawPackRelicSeals(Rect pack, int slot, bool dragging = false)
        {
            bool clasp = battle.HasClasp(slot);
            bool flag = battle.HasHandoffFlag(slot);
            bool knot = battle.HasReserveKnot(slot);
            bool oldest = battle.IsQuickDrawReady(slot);
            int count = (clasp ? 1 : 0) + (flag ? 1 : 0) + (knot ? 1 : 0) + (oldest ? 1 : 0);
            if (count == 0) return;
            float size = dragging ? 12 : 14;
            var seal = new Rect(pack.center.x - ((size + 1) * count - 1) * .5f, pack.y + 1, size, size);
            if (clasp) DrawPackRelicSeal(ref seal, B4Relic.BasketClasp);
            if (flag) DrawPackRelicSeal(ref seal, B4Relic.Handoff);
            if (knot) DrawPackRelicSeal(ref seal, B4Relic.ReserveKnot);
            if (oldest) DrawPackRelicSeal(ref seal, B4Relic.QuickDraw);
        }

        private void DrawPackRelicSeal(ref Rect seal, B4Relic relic)
        {
            DrawRelicTile(seal, relic, 1);
            seal.x += seal.width + 1;
        }

        private void DrawRelayHornReady()
        {
            if (!battle.RelayHornReady) return;
            var tag = new Rect(10, DockTop - 25, 79, 19);
            Paper(tag, Ink, 4, .94f);
            DrawRelicTile(new Rect(tag.x + 3, tag.y + 2, 15, 15), B4Relic.RelayHorn, 1);
            Label(new Rect(tag.x + 20, tag.y, tag.width - 22, tag.height), "技能 +20%", smallText, Cream);
        }

        private void DrawPreviewSwap(Rect button, B4Pack alternate)
        {
            bool interactive = !battle.Paused && packPointer == NoPointer;
            var face = new Rect(button.x + 3, button.y + 5, button.width - 6, button.height - 10);
            BattleHudFrame(face, opacity: interactive ? 1 : .55f);
            GUI.DrawTexture(new Rect(face.x + 3, face.y + 3, 15, face.height - 6),
                SkillCover(alternate), ScaleMode.ScaleToFit, true);
            Label(new Rect(face.x + 18, face.y, face.width - 20, face.height),
                $"换 {PackName(alternate)}", smallText, Ink);
            if (interactive && GUI.Button(button, GUIContent.none, GUIStyle.none) && battle.TrySwapPreview())
                supplyInspectUntil = 0;
        }

        private void DrawWaterImprint()
        {
            if (battle.WaterImprint is not B4SpellAim water) return;
            var ink = new Color32(70, 167, 171, 255);
            DrawSpellFootprint(water, ink, .12f, .78f);
        }

        private void DrawHeroRelicAim()
        {
            if (!draggingPack || battle.PackAt(heldSlot) is not B4Pack pack || B4Battle.IsSpell(pack)) return;
            var point = new NVector(packDrag.x, packDrag.y);
            if (!B4Battle.CanDeployAt(point)) return;
            if (battle.CanUseFieldWhistle)
            {
                DrawGroundCircle(packDrag, B4Battle.FieldWhistleRadius, fireArea, WithAlpha(Gold, .08f));
                DrawGroundCircle(packDrag, B4Battle.FieldWhistleRadius, whistleRange, WithAlpha(Cream, .78f));
            }
            var target = battle.ReliefRopeTarget(point);
            if (target != null)
            {
                var end = ToGui(target.Position);
                SpellLine(packDrag, end, 4, WithAlpha(Ink, .65f));
                SpellLine(packDrag, end, 2, RelicReliefRope);
                DrawGroundCircle(end, 12, targetRing, WithAlpha(RelicReliefRope, .9f));
            }
        }

        private void DrawRubble()
        {
            foreach (var patch in battle.Rubble)
            {
                var point = ToGui(patch.Point);
                float fade = Mathf.Clamp01((float)(patch.End - battle.CombatTime) * 4);
                DrawGroundCircle(point, B4Battle.RubbleRadius, fireArea, new Color(.34f, .30f, .24f, fade * .38f));
                DrawGroundCircle(point, B4Battle.RubbleRadius, targetRing, new Color(.81f, .75f, .60f, fade * .60f));
                for (int i = 0; i < 11; i++)
                {
                    var stone = point + Polar(i * 2.4f) * (6 + i % 5 * 3);
                    Fill(new Rect(stone.x, stone.y, 2 + i % 3, 2), new Color(.68f, .61f, .49f, fade));
                }
            }
        }

        private void DrawRelicUnitStatus(B4Unit unit)
        {
            if (unit.Health <= 0 || unit.ReserveShield <= 0) return;
            DrawGroundCircle(ToGui(unit.Position), 12, targetRing, new Color(.80f, .92f, .45f, .95f));
        }

        private void DrawRelicCue(B4Cue cue)
        {
            if (cue.Age >= .65f) return;
            var point = ToGui(cue.Point);
            float phase = cue.Age / .65f;
            var color = RelicColors[(int)cue.Relic];
            DrawGroundCircle(point, Mathf.Lerp(9, cue.Relic == B4Relic.FieldWhistle ? B4Battle.FieldWhistleRadius : 20, phase),
                targetRing, WithAlpha(color, 1 - phase));
            if (cue.Relic == B4Relic.FieldWhistle)
                OneShot(towerDust, point, cue.Age, .44f, .60f);
            PrepareRelicStyles();
            Label(new Rect(point.x - 40, point.y - 29 - phase * 14, 80, 18),
                B4Relics.All[(int)cue.Relic].Name, smallText, WithAlpha(Cream, 1 - phase * .8f));
        }

        private IEnumerator CaptureBasketClasp(string directory)
        {
            if (!preparation.TryBuy(0)) throw new InvalidOperationException("The clasp capture needs a paid opening pack.");
            StartPreparedBattle();
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble,
                B4Pack.Fireball, B4Pack.Fireball, B4Pack.Water, B4Pack.Wind);
            const float step = 1f / 60;
            for (int frame = 0; frame < 3200 && battle.CombatTime < 48.4; frame++)
            {
                // Hold the lanes until the scripted wind preview meets a full basket.
                foreach (var unit in battle.Units) unit.Recovery = 1000;
                battle.Step(step);
            }
            if (!battle.PreviewCanReceiveClasp || battle.PreviewHasClasp)
                throw new InvalidOperationException("The relic capture did not reach an eligible wind preview.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-clasp-ready.png"));
            for (int slot = 0; slot < battle.StorageCapacity; slot++)
            {
                if (!battle.PackAt(slot).HasValue) continue;
                if (!battle.TryUsePack(B4Battle.Beacon + new System.Numerics.Vector2(45, 0), slot) &&
                    !battle.TryUsePack(storageSlot: slot))
                    throw new InvalidOperationException("The relic capture could not empty the full basket.");
            }
            if (!battle.PreviewHasClasp) throw new InvalidOperationException("The relic capture did not arm the preview.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-preview.png"));
            for (int frame = 0; frame < 600 && battle.CombatTime < 56.4; frame++)
            {
                foreach (var unit in battle.Units) unit.Recovery = 1000;
                battle.Step(step);
            }
            if (!battle.HasClasp(0)) throw new InvalidOperationException("The relic capture did not receive the bound wind pack.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-in-basket.png"));
        }

        private IEnumerator CaptureRelicFeedback(string directory)
        {
            Directory.CreateDirectory(directory);
            captureFrozen = true;
            page = TownPage.Battle;
            battle.Reset(B4DirectionFixture.Roster, relics: new[] { B4Relic.FieldWhistle, B4Relic.ReliefRope, B4Relic.RelayHorn, B4Relic.PackSwap });
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Water);
            for (int frame = 0; frame < 660 && battle.PackArrivalProgress(0) < 1; frame++)
                StepRelicFixture();

            var landing = new NVector(146, 220);
            bool placedEnemy = false;
            foreach (var unit in battle.Units)
            {
                if (unit.Allied) unit.SkillCooldown = 10;
                else if (!placedEnemy)
                {
                    unit.Position = landing + new NVector(17, -7);
                    placedEnemy = true;
                }
            }
            if (!placedEnemy || !battle.CanUseFieldWhistle || battle.ReliefRopeTarget(landing) == null ||
                !BeginPackGesture(MousePointer, FanCenter))
                throw new InvalidOperationException("The relic capture did not find a deployment and rope target.");
            MovePackGesture(ToGui(landing));
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-deployment-aim.png"));
            FinishPackGesture(ToGui(landing));
            for (int frame = 0; frame < 70 && !battle.RelayHornReady; frame++) StepRelicFixture();
            if (!battle.RelayHornReady || battle.CanUseFieldWhistle || battle.ReliefRopeTarget(landing) != null)
                throw new InvalidOperationException("The deployment did not activate the whistle, rope and horn.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-horn-ready.png"));

            for (int frame = 0; frame < 2200 && !battle.PackSwapOffer.HasValue; frame++) StepRelicFixture();
            for (int frame = 0; frame < 25; frame++) StepRelicFixture();
            if (battle.PackSwapOffer is not B4Pack swap)
                throw new InvalidOperationException("The relic capture did not reach a swappable preview.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-swap-offer.png"));
            if (!battle.TrySwapPreview() || battle.NextSupplyPack != swap || battle.PackSwapOffer.HasValue)
                throw new InvalidOperationException("The preview swap did not apply its displayed alternative.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-swap-applied.png"));

            battle.Reset(B4DirectionFixture.Roster, relics: new[] { B4Relic.TideBell, B4Relic.Handoff, B4Relic.ReserveKnot, B4Relic.QuickDraw });
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble,
                B4Pack.Fireball, B4Pack.Fireball, B4Pack.Water);
            int waterSlot = -1;
            for (int frame = 0; frame < 3200 && waterSlot < 0; frame++)
            {
                StepRelicFixture();
                for (int slot = 0; slot < battle.StorageCapacity; slot++)
                    if (battle.PackAt(slot) == B4Pack.Water && battle.PackArrivalProgress(slot) >= 1)
                        waterSlot = slot;
            }
            if (waterSlot < 0 || !battle.TryUsePack(B4Battle.Beacon + new NVector(23, 96), waterSlot))
                throw new InvalidOperationException("The relic capture did not receive and cast water.");
            for (int frame = 0; frame < 135; frame++) StepRelicFixture();
            if (battle.WaterImprint == null || battle.PackSpells.Count != 0)
                throw new InvalidOperationException("The water imprint did not outlast its original spell.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-water-imprint.png"));

            for (int frame = 0; frame < 420 && battle.CompletedWaves < battle.Wave; frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied && unit.Health > 0) battle.Hurt(unit, unit.Health);
                StepRelicFixture();
            }
            for (int frame = 0; frame < 420 && battle.Wave < 2; frame++) StepRelicFixture();
            if (!battle.HasReserveKnot(0) || !battle.HasHandoffFlag(1))
                throw new InvalidOperationException("The relic capture did not carry the hero knot and skill flag into the next wave.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-carry-seals.png"));

            if (!battle.TryUsePack(landing, 0) || !battle.IsQuickDrawReady(1))
                throw new InvalidOperationException("The relic capture did not expose the oldest skill pack.");
            for (int frame = 0; frame < 35; frame++) StepRelicFixture();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "battle-relic-quick-draw.png"));
            Debug.Log("B4 RELIC FEEDBACK CAPTURE PASS");
            Application.Quit(0);
        }

        private void StepRelicFixture()
        {
            foreach (var unit in battle.Units) unit.Recovery = 1000;
            const float step = 1f / 60;
            battle.Step(step);
            animationTime += step;
        }
    }
}
