using System;
using System.Collections;
using System.IO;
using System.Linq;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        // Run each phase in a separate player process using the dedicated self-test slot.
        private IEnumerator CheckSaveRestart(string phase)
        {
            yield return null;
            var args = Environment.GetCommandLineArgs();
            int option = Array.IndexOf(args, "-b4-save-frames");
            string frames = option >= 0 && option + 1 < args.Length ? args[option + 1] : null;
            if (frames != null)
            {
                Directory.CreateDirectory(frames);
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(frames, phase + "-entry.png"));
            }
            try
            {
                RunSavePhase(phase);
                Debug.Log($"B4 SAVE PASS {phase}: page={page} round={preparation.Round} coins={preparation.Coins} " +
                    $"opening=[{string.Join(",", preparation.Opening)}] talent={preparation.TalentPoints} " +
                    $"relics=[{string.Join(",", preparation.Relics)}] speed={battleSpeed} battle={battle.State}");
            }
            catch (Exception error)
            {
                Debug.LogException(error);
                Application.Quit(1);
                yield break;
            }
            if (frames != null)
            {
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(frames, phase + "-result.png"));
            }
            Application.Quit(0);
        }

        private static void RequireSave(bool passed, string message)
        {
            if (!passed) throw new InvalidOperationException(message);
        }

        private void RunSavePhase(string phase)
        {
            Role[] roster = { Role.Rabbit, Role.Owl, Role.Fox, Role.HoundKnight };
            int[] offers = Array.ConvertAll(roster, B4Preparation.CareerOffer);
            if (phase == "buy")
            {
                RequireSave(page == TownPage.Cover && CoverCaption == "开始游戏", "First launch must offer Start.");
                EnterTownFromCover();
                RequireSave(page == TownPage.Garden && hasRun, "Start must open the town.");
                EnterPreparationFromTown();
                preparation.SetShopFixture(offers[0], offers[1], offers[2], offers[3], 0, 2);
                RequireSave(preparation.TryLearn(B4Talent.Frontline), "Could not learn the starting talent.");
                for (int i = 0; i < roster.Length; i++) RequireSave(BuyShopSlot(i), "Purchase failed.");
                RequireSave(preparation.Coins == 6 && preparation.Opening.SequenceEqual(roster), "Incorrect paid order.");
                return;
            }

            RequireSave(hasRun && page == TownPage.Cover && CoverCaption == "继续游戏", "A restart must offer Continue.");
            var savedRun = preparation;
            int savedCoins = preparation.Coins;
            EnterTownFromCover();
            RequireSave(page == TownPage.Garden && preparation == savedRun && preparation.Coins == savedCoins,
                "Continue must open the town with its saved balance.");
            EnterPreparationFromTown();
            RequireSave(page == TownPage.Preparation, "The town must open preparation.");
            switch (phase)
            {
                case "battle":
                case "win":
                    RequireSave(!preparation.InBattle && preparation.Round == 1 && preparation.Coins == 6 &&
                        preparation.Opening.SequenceEqual(roster) && preparation.Order.SequenceEqual(offers) &&
                        preparation.Learned(B4Talent.Frontline) && preparation.TalentPoints == 1,
                        "Restart lost the paid roster, coins or talent.");
                    for (int i = 0; i < preparation.OfferCount; i++)
                        RequireSave(preparation.SoldAt(i) == (i < 4) &&
                            preparation.OfferAt(i) == (i < 4 ? offers[i] : i == 4 ? 0 : 2), "Shelf changed on restart.");
                    RequireSave(battleSpeed == (phase == "battle" ? 1 : 2), "Incorrect saved battle speed.");
                    StartPreparedBattle();
                    RequireSave(page == TownPage.Battle && battle.Drops.Count == roster.Length, "Opening did not deploy.");
                    for (int i = 0; i < 24000 && battle.State <= BattleState.Active; i++)
                    {
                        battle.Step(1f / 60);
                        if (i % 12 == 0) battle.TryUsePack();
                        RecordBattleResult();
                        if (phase == "battle" && battle.CompletedWaves >= 2)
                        {
                            CycleBattleSpeed();
                            RequireSave(preparation.Reward == 0 && battle.State == BattleState.Active, "Expected live battle.");
                            return;
                        }
                    }
                    RequireSave(phase == "win" && battle.State == BattleState.Victory && battle.CompletedWaves == 10 &&
                        !preparation.RewardClaimed && preparation.Reward == 28, "Expected ten-wave unclaimed win.");
                    break;
                case "reward":
                case "choose":
                    RequireSave(preparation.Round == 1 && preparation.RewardClaimed && preparation.Coins == 34 &&
                        preparation.TalentPoints == 4 && preparation.RelicOffers.SequenceEqual(
                            new[] { B4Relic.BasketClasp, B4Relic.Gravel, B4Relic.RelayHorn }), "Pending reward changed.");
                    if (phase == "choose")
                    {
                        selectedRelic = B4Relic.Gravel;
                        ConfirmRelicChoice();
                        RequireSave(preparation.Round == 2 && !preparation.InBattle, "Relic did not unlock stage two.");
                    }
                    break;
                case "reset":
                    RequireSave(preparation.Round == 2 && preparation.Coins == 34 && preparation.TalentPoints == 4 &&
                        preparation.Relics.SequenceEqual(new[] { B4Relic.Gravel }) && preparation.PaidPackCount == 0 &&
                        preparation.Learned(B4Talent.Frontline) && !preparation.InBattle, "Stage two did not persist.");
                    Debug.Log("B4 SAVE stage two restored: 34 coins, 4 talent points, Gravel, empty order.");
                    ShowGarden();
                    RequireSave(page == TownPage.Garden, "Back must open the town.");
                    ResetCampaign();
                    goto case "fresh";
                case "fresh":
                    RequireSave(!preparation.InBattle && preparation.Round == 1 && preparation.Coins == 26 &&
                        preparation.PaidPackCount == 0 && preparation.Relics.Count == 0 && preparation.TalentPoints == 2 &&
                        !preparation.Learned(B4Talent.Frontline) && preparation.ClearedStage == 0 && battleSpeed == 1 &&
                        !Enumerable.Range(0, preparation.OfferCount).Any(preparation.SoldAt), "New game did not reset.");
                    break;
                default: throw new ArgumentException("Unknown B4 save-check phase: " + phase);
            }
        }
    }
}
