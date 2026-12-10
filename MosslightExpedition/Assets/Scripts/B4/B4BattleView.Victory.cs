using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const float VictoryRevealTime = 1.9f;
        private static readonly Color VictoryPaper = new Color32(255, 230, 174, 255);
        private static readonly Color VictoryPaperShade = new Color32(231, 179, 110, 255);
        private static readonly Color VictoryRewardGreen = new Color32(89, 106, 48, 255);
        private readonly Dictionary<B4Unit, Vector2> victoryPositions = new Dictionary<B4Unit, Vector2>();
        private BattleFxClip victoryFireworkGold, victoryFireworkMint, victoryConfetti;
        private GUIStyle victoryHeading, victoryData, victoryCaption, victoryValue;
        private float roundResultAge;
        private bool VictoryResultReady => roundResultAge >= VictoryRevealTime && preparation.Reward > 0;

        private void LoadVictoryEffects()
        {
            victoryFireworkGold = LoadFx("B4/victory-firework-gold");
            victoryFireworkMint = LoadFx("B4/victory-firework-mint");
            victoryConfetti = LoadFx("B4/victory-confetti");
        }

        private void ArrangeVictoryHeroes()
        {
            // Spread the survivors around the carrot for the celebration even if combat ended in a pile.
            sortedUnits.Clear();
            foreach (var unit in battle.Units)
                if (unit.Allied && unit.Health > 0) sortedUnits.Add(unit);
            sortedUnits.Sort((a, b) => a.Position.Y.CompareTo(b.Position.Y));

            int count = sortedUnits.Count;
            if (count == 0) return;
            int rows = count == 1 ? 1 : Mathf.Max(2, Mathf.CeilToInt(count / 6f));
            int columns = Mathf.CeilToInt((float)count / rows);
            int backRows = rows / 2;
            var byX = Comparer<B4Unit>.Create((a, b) => a.Position.X.CompareTo(b.Position.X));
            for (int row = 0; row < rows; row++)
            {
                int start = row * columns;
                int length = Mathf.Min(columns, count - start);
                sortedUnits.Sort(start, length, byX);
                float y = row < backRows ? 229 - (backRows - 1 - row) * 28 : 351 + (row - backRows) * 28;
                for (int column = 0; column < length; column++)
                {
                    float x = Width * .5f + (column - (length - 1) * .5f) * 38;
                    victoryPositions.Add(sortedUnits[start + column], new Vector2(x, y + (column & 1) * 4));
                }
            }
        }

        private Vector2 VictoryPosition(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            if (!victoryPositions.TryGetValue(unit, out var target)) return feet;
            return Vector2.Lerp(feet, target, Mathf.SmoothStep(0, 1, roundResultAge / .42f));
        }

        private float VictoryJump(B4Unit unit)
        {
            const float hopDuration = .51f;
            float age = roundResultAge - (int)unit.Role * .024f - Mathf.Repeat(unit.Position.X * .013f, .08f);
            if (age <= 0 || age >= hopDuration * 3) return 0;
            float phase = Mathf.Repeat(age, hopDuration) / hopDuration;
            return Mathf.Round(4 * phase * (1 - phase) * (age < hopDuration ? 13 : 10));
        }

        private void DrawVictoryResult()
        {
            if (Event.current.type == EventType.Repaint)
            {
                DrawVictoryClip(victoryFireworkGold, new Vector2(70, 132), 0, 1.72f, .70f);
                DrawVictoryClip(victoryFireworkMint, new Vector2(286, 123), .16f, 1.63f, .68f);
                DrawVictoryClip(victoryFireworkGold, new Vector2(177, 91), .39f, 1.49f, .49f, mirrored: true);
                DrawVictoryClip(victoryConfetti, new Vector2(180, 438), .16f, 1.90f, 1.64f);
            }
            if (!VictoryResultReady) return;

            if (victoryHeading == null)
            {
                victoryHeading = new GUIStyle(largeText) { fontSize = 24 };
                victoryData = new GUIStyle(largeText) { fontSize = 13, alignment = TextAnchor.MiddleLeft };
                victoryCaption = new GUIStyle(largeText) { fontSize = 13 };
                victoryValue = new GUIStyle(victoryData) { alignment = TextAnchor.MiddleRight };
            }

            float reveal = Mathf.SmoothStep(0, 1, (roundResultAge - VictoryRevealTime) / .20f);
            if (preparation.RewardClaimed && preparation.RelicOffers.Count > 0)
            {
                DrawRelicChoice();
                return;
            }
            Fill(new Rect(0, 0, Width, Height), new Color(.12f, .15f, .07f, .46f * reveal));
            var relic = preparation.LastRelicReward;
            var frame = new Rect(35, 168 + Mathf.Round(12 * (1 - reveal)), 290, relic.HasValue ? 315 : 283);
            Fill(new Rect(frame.x + 3, frame.y + 6, frame.width, frame.height), new Color(.18f, .13f, .07f, .62f));
            GUI.BeginGroup(frame);
            PanelFrame(new Rect(0, 0, frame.width, frame.height));

            // The empty wave plaque provides the same leaf and parchment trim as the battle HUD.
            GUI.DrawTextureWithTexCoords(new Rect(29, 8, 232, 54), townHud,
                new Rect(185f / 650, 6f / 69, 268f / 650, 59f / 69));
            Label(new Rect(57, 12, 176, 44), preparation.CampaignCleared ? "通关成功" : "守卫成功", victoryHeading, Ink);
            Label(new Rect(18, 64, 254, 22), $"第 {battle.Stage} 关 · {preparation.StageName}", victoryCaption, Cream);

            Fill(new Rect(21, 94, 248, 88), Ink);
            Fill(new Rect(22, 95, 246, 86), VictoryPaperShade);
            Fill(new Rect(24, 96, 242, 82), VictoryPaper);
            int seconds = (int)battle.CombatTime;
            DrawVictoryStat(101, "完成波次", $"{battle.Wave} / {B4Battle.WaveCount}");
            DrawVictoryStat(126, "守卫用时", $"{seconds / 60:00}:{seconds % 60:00}");
            DrawVictoryStat(151, "萝卜血量", $"{battle.BeaconHealth} / {battle.BeaconLimit}");

            var rewardRow = new Rect(21, 192, 248, 30);
            Fill(rewardRow, VictoryRewardGreen);
            GUI.DrawTexture(new Rect(33, 197, 23, 20), beanIcon, ScaleMode.ScaleToFit);
            Label(new Rect(63, 193, 96, 28), "本关奖励", victoryData, Cream);
            string rewards = $"豆币 +{preparation.Reward}";
            if (preparation.TalentReward > 0) rewards += $"  天赋点 +{preparation.TalentReward}";
            Label(new Rect(116, 193, 139, 28), preparation.RewardClaimed ? "已领取" : rewards,
                smallText, Gold);

            if (relic.HasValue)
                Label(new Rect(21, 225, 248, 26), $"已获得 · {B4Relics.All[(int)relic.Value].Name}", victoryCaption, Cream);
            var action = new Rect(41, relic.HasValue ? 264 : 232, 208, 36);
            string actionText = preparation.RewardClaimed ? (preparation.CampaignCleared ? "开始新一局" : "下一关备战") :
                preparation.RelicOffers.Count > 0 ? "领取奖励并选遗物" : "领取奖励";
            if (Button(action, actionText, buttonText))
                AdvanceVictoryResult();
            GUI.EndGroup();
        }

        private void DrawVictoryClip(BattleFxClip clip, Vector2 at, float delay, float duration, float scale,
            bool mirrored = false)
        {
            if (roundResultAge >= delay)
                OneShot(clip, at, roundResultAge - delay, duration, scale, mirrored: mirrored);
        }

        private void DrawVictoryStat(float y, string label, string value)
        {
            Label(new Rect(37, y, 105, 24), label, victoryData, Ink);
            Label(new Rect(147, y, 104, 24), value, victoryValue, Ink);
            if (y < 151) Fill(new Rect(37, y + 24, 214, 1), VictoryPaperShade);
        }

        private void AdvanceVictoryResult()
        {
            if (!VictoryResultReady) return;
            if (!preparation.RewardClaimed) preparation.ClaimReward();
            else if (preparation.CampaignCleared) StartNewRun();
            else if (preparation.RelicOffers.Count == 0) CompletePreparationRound();
        }

        private void CheckVictorySettlement()
        {
            if (!preparation.TryBuy(0)) throw new InvalidOperationException("Victory smoke needs a paid opening pack.");
            StartPreparedBattle();
            CycleBattleSpeed();
            CycleBattleSpeed();
            for (int frame = 0; frame < 10800 && battle.State < BattleState.Victory; frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied) battle.Hurt(unit, unit.Health);
                battle.Step(1f / 60);
            }
            int coins = preparation.Coins;
            RecordBattleResult();
            if (battle.State != BattleState.Victory || preparation.Reward != B4Preparation.StartingCoins + 2 || VictoryResultReady)
                throw new InvalidOperationException("A victory must start with the celebration.");
            roundResultAge = .34f;
            foreach (var unit in battle.Units)
                if (unit.Allied && unit.Health > 0 && VictoryJump(unit) <= 0)
                    throw new InvalidOperationException("Each surviving hero must jump during the celebration.");
            AdvanceVictoryResult();
            if (preparation.RewardClaimed) throw new InvalidOperationException("The celebration accepted a claim.");
            roundResultAge = VictoryRevealTime;
            AdvanceVictoryResult();
            RecordBattleResult();
            if (!preparation.RewardClaimed || preparation.Coins != coins + B4Preparation.StartingCoins + 2 || page != TownPage.Battle)
                throw new InvalidOperationException("Claiming the victory reward must credit it once and keep the result open.");
            AdvanceVictoryResult();
            if (page != TownPage.Battle || preparation.RelicOffers.Count != 3 || preparation.Relics.Count != 0)
                throw new InvalidOperationException("Continuing before the relic choice must leave settlement open.");
            if (!preparation.TryClaimRelic(B4Relic.BasketClasp) || preparation.TryClaimRelic(B4Relic.RelayHorn))
                throw new InvalidOperationException("Only one displayed relic can be claimed.");
            AdvanceVictoryResult();
            if (page != TownPage.Preparation || preparation.Round != 2 || preparation.Reward != 0)
                throw new InvalidOperationException("Continuing must go to the next stage's preparation.");
            if (!preparation.TryBuy(0)) throw new InvalidOperationException("The next stage needs a new paid pack.");
            StartPreparedBattle();
            if (!battle.HasRelic(B4Relic.BasketClasp) || battleSpeed != 3)
                throw new InvalidOperationException("The next battle must keep the chosen relic and X3.");

            CycleBattleSpeed();
            CycleBattleSpeed();
            if (!battle.DamageBeacon(battle.BeaconHealth))
                throw new InvalidOperationException("The retry fixture could not damage the beacon.");
            for (int frame = 0; frame < 120 && battle.State != BattleState.Defeat; frame++) battle.Step(1f / 60);
            if (battle.State != BattleState.Defeat) throw new InvalidOperationException("The retry fixture did not reach defeat.");
            RecordBattleResult();
            CompletePreparationRound();
            if (page != TownPage.Preparation || preparation.Round != 2 || !preparation.TryBuy(0))
                throw new InvalidOperationException("A defeat must return to preparation for the same stage.");
            StartPreparedBattle();
            if (page != TownPage.Battle || battleSpeed != 2)
                throw new InvalidOperationException("Retrying after defeat must keep X2.");
            ReturnFromBattle();
        }

        private IEnumerator CaptureVictoryResult(string directory)
        {
            roundResultAge = .72f;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "victory-celebration.png"));
            roundResultAge = VictoryRevealTime + .23f;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "settlement.png"));
            AdvanceVictoryResult();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "settlement-relic-choice.png"));
            if (preparation.RelicOffers.Count > 0)
            {
                selectedRelic = preparation.RelicOffers[0];
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(directory, "settlement-relic-selected.png"));
                if (selectedRelic == B4Relic.BasketClasp)
                {
                    showClaspRanges = true;
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(directory, "settlement-relic-range-details.png"));
                    showClaspRanges = false;
                }
                preparation.TryClaimRelic(selectedRelic.Value);
                selectedRelic = null;
            }
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "settlement-claimed.png"));
            AdvanceVictoryResult();
        }
    }
}
