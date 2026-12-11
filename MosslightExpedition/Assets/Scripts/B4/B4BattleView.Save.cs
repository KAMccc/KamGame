using System;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const string CampaignKey = "B4.Campaign";
        private string saveKey;
        private bool hasRun;

        private void LoadLocalRun(string[] arguments)
        {
            // Capture and smoke modes construct synthetic campaigns in the same player.
            int check = Array.IndexOf(arguments, "-b4-save-check");
            if (check >= 0)
            {
                saveKey = CampaignKey + ".SelfTest";
                if (check + 1 < arguments.Length && arguments[check + 1] == "buy") PlayerPrefs.DeleteKey(saveKey);
            }
            else if (Array.Exists(arguments, arg => arg.StartsWith("-b4-capture", StringComparison.Ordinal) ||
                arg.StartsWith("-b4-fx-", StringComparison.Ordinal) || arg == "-b4-smoke" || arg == "-b4-variant-trial")) return;
            else saveKey = CampaignKey;

            if (!PlayerPrefs.HasKey(saveKey)) return;
            try
            {
                var data = JsonUtility.FromJson<B4Preparation.Checkpoint>(PlayerPrefs.GetString(saveKey));
                var loaded = B4Preparation.RestoreCheckpoint(data);
                if (loaded == null) throw new ArgumentException("Invalid or unsupported B4 checkpoint.");
                AttachRun(loaded);
                battleSpeed = data.Speed;
            }
            catch (ArgumentException problem)
            {
                Debug.LogWarning("Could not load the B4 campaign: " + problem.Message);
            }
        }

        private void AttachRun(B4Preparation run)
        {
            preparation.CheckpointChanged -= SaveLocalRun;
            preparation = run;
            preparation.CheckpointChanged += SaveLocalRun;
            hasRun = true;
        }

        private void SaveLocalRun()
        {
            if (saveKey == null || !hasRun) return;
            string json = JsonUtility.ToJson(preparation.CaptureCheckpoint(battleSpeed));
            PlayerPrefs.SetString(saveKey, json);
            PlayerPrefs.Save();
        }

        private void EnterTownFromCover()
        {
            if (!hasRun)
            {
                AttachRun(preparation);
                SaveLocalRun();
            }
            ShowGarden();
        }

        private void DrawRunMenu()
        {
            Fill(new Rect(0, 0, Width, Height), new Color(.12f, .15f, .06f, .51f));
            Paper(new Rect(50, 210, 260, 218), TalentPaper, 12);
            Label(new Rect(60, 225, 240, 31), StageCaption, largeText, PrepText);
            Label(new Rect(65, 257, 230, 21), $"豆币 {preparation.Coins}    已选 {preparation.PaidPackCount} 包",
                smallText, PrepMuted);
            if (Button(new Rect(88, 290, 184, 40), "返回主页", buttonText)) ShowGarden();
            Label(new Rect(62, 344, 236, 20), "开始新一局会覆盖当前进度", smallText, PrepMuted);
            if (TalentAction(new Rect(117, 371, 126, 31), "开始新一局", true))
            {
                ResetCampaign();
                ShowGarden();
            }
        }

        private void EnterPreparationFromTown()
        {
            OpenPreparation();
            if (preparation.Reward == 0) return;
            preparation.ClaimReward();
            if (!preparation.CampaignCleared && preparation.RelicOffers.Count == 0)
                CompletePreparationRound();
        }

        private void DrawResumedSettlement()
        {
            GUI.DrawTexture(new Rect(0, 0, Width, Height), prepPlate);
            if (preparation.RelicOffers.Count > 0)
            {
                DrawRelicChoice();
            }
            else
            {
                Paper(new Rect(47, 234, 266, 141), TalentPaper, 12);
                Label(new Rect(62, 250, 236, 32), "十关已通关", largeText, PrepText);
                if (Button(new Rect(95, 310, 170, 38), "开始新一局", buttonText)) StartNewRun();
            }
            if (page == TownPage.Preparation && !showClaspRanges &&
                TalentAction(new Rect(13, 16, 77, 34), "返回主页", true)) ShowGarden();
        }
    }
}
