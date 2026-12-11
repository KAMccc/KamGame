using System;
using System.Collections;
using System.Globalization;
using System.IO;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private static readonly Rect PrepBack = PrepRect(16, 24, 70, 40);
        private static readonly Rect PrepRefresh = PrepRect(293, 123, 123, 38);
        private static readonly Rect PrepRefund = PrepRect(321, 648, 80, 31);
        private static readonly Rect PrepTalent = PrepRect(16, 706, 68, 44);
        private static readonly Rect PrepRelics = PrepRect(91, 706, 83, 44);
        private static readonly Rect PrepStart = PrepRect(184, 703, 232, 48);
        private static readonly Color32 PrepText = new Color32(74, 48, 36, 255);
        private static readonly Color32 PrepMuted = new Color32(108, 91, 67, 255);
        private static readonly Color32 PrepCream = new Color32(255, 242, 209, 255);
        private static readonly string[] PrepCareerArt =
            { "fox", "badger", "owl", "rabbit", "sheep", "cat-assassin", "hound-knight", "mouse-wizard" };

        private B4Preparation preparation = new B4Preparation();
        private Texture2D prepPlate, prepPurchase, prepUnavailable, beanIcon;
        private Texture2D prepBasic, prepUpgrade, prepPatrol;
        private Texture2D[] prepCareers;
        private Texture2D basicHeroPack, upgradeHeroPack, patrolHeroPack;
        private GUIStyle prepHeading, prepButtonText, prepCaption, prepTitle;
        private int inspectedOffer = -1;
        private bool choosingCareer;

        private static Rect PrepRect(float x, float y, float w, float h) =>
            new Rect(x * Width / 432, y * Height / 768, w * Width / 432, h * Height / 768);

        private void LoadPreparation()
        {
            const string art = "CarrotTown/Preparation/";
            const string unified = art + "Unified/";
            prepPlate = Asset(unified + "board");
            prepPurchase = Asset(unified + "purchase");
            prepUnavailable = Asset(unified + "unavailable");
            prepBasic = Asset(unified + "basic");
            prepUpgrade = Asset(unified + "upgrade");
            prepPatrol = Asset(unified + "patrol");
            prepCareers = Array.ConvertAll(PrepCareerArt, role => Asset(unified + role));
            beanIcon = Asset(art + "bean");
            basicHeroPack = Asset(art + "basic-pack");
            upgradeHeroPack = Asset(art + "upgrade-pack");
            patrolHeroPack = Asset(art + "patrol-pack");
        }

        private void DrawPreparation()
        {
            if (preparation.Reward > 0)
            {
                DrawResumedSettlement();
                return;
            }
            if (prepHeading == null)
            {
                prepTitle = new GUIStyle(largeText) { fontSize = 26 };
                prepHeading = new GUIStyle(largeText) { fontSize = 16 };
                prepButtonText = new GUIStyle(largeText) { fontSize = 13 };
                prepCaption = new GUIStyle(largeText) { fontSize = 11 };
            }
            bool interactive = inspectedOffer < 0 && !choosingCareer && !showRelicDetails;
            GUI.DrawTexture(new Rect(0, 0, Width, Height), prepPlate);
            Label(PrepRect(40, 24, 43, 40), "返回", prepCaption, PrepText);
            Label(PrepRect(111, 19, 210, 48), "战前准备", prepTitle, PrepText);
            Label(PrepRect(117, 77, 198, 31), $"第 {preparation.Round} 关 · {preparation.StageName}", prepButtonText, PrepText);
            GUI.DrawTexture(PrepRect(25, 130, 27, 23), beanIcon, ScaleMode.ScaleToFit);
            Label(PrepRect(51, 122, 60, 39), preparation.Coins.ToString(),
                preparation.Coins < 1000 ? prepHeading : prepCaption, PrepText);
            Label(PrepRect(104, 122, 29, 39), "豆币", prepCaption, PrepText);

            for (int slot = 0; slot < preparation.OfferCount; slot++) DrawShopSlot(slot, interactive);
            DrawShopRefresh(interactive);
            DrawPreparationOrder(interactive);
            if (showRelicDetails)
            {
                DrawRelicDetails(inBattle: false);
                return;
            }
            if (inspectedOffer >= 0)
            {
                DrawDropPool();
                return;
            }
            if (choosingCareer)
            {
                DrawCareerPicker();
                return;
            }

            if (ArtworkButton(PrepBack, "返回主页")) ShowGarden();
        }

        private static string OfferName(int offer)
        {
            if (B4Preparation.CareerOf(offer) is Role role) return $"{HeroNames[(int)role]}专包";
            return offer == B4Preparation.PatrolOffer ? B4Preparation.PatrolName : B4Preparation.Offers[offer].Name;
        }

        private Texture2D ShopCover(int offer)
        {
            if (B4Preparation.CareerOf(offer) is Role role) return prepCareers[(int)role];
            if (offer == B4Preparation.PatrolOffer) return prepPatrol;
            return B4Preparation.Offers[offer].Upgrade ? prepUpgrade : prepBasic;
        }

        private void DrawShopSlot(int slot, bool interactive)
        {
            float x = 16 + 136 * (slot % 3), y = 173 + 215 * (slot / 3);
            int offer = preparation.OfferAt(slot);
            var cover = ShopCover(offer);
            if (preparation.SoldAt(slot))
                Fill(PrepRect(x + 8, y + 9, 112, 138), new Color32(157, 156, 143, 38));
            if (offer < B4Preparation.Offers.Length && B4Preparation.Offers[offer].PackCount == 3)
            {
                DrawWrapper(PrepRect(x + 7, y + 26, 65, 98), -13, cover, ScaleMode.ScaleToFit);
                DrawWrapper(PrepRect(x + 56, y + 26, 65, 98), 13, cover, ScaleMode.ScaleToFit);
                DrawWrapper(PrepRect(x + 29, y + 24, 70, 105), 0, cover, ScaleMode.ScaleToFit);
                GUI.DrawTexture(PrepRect(x + 94, y + 121, 26, 18), prepPurchase);
                Label(PrepRect(x + 94, y + 121, 26, 17), "×3", smallText, PrepText);
            }
            else
                GUI.DrawTexture(PrepRect(x + 21, y + 15, 86, 127), cover, ScaleMode.ScaleToFit);

            if (interactive && ArtworkButton(PrepRect(x + 6, y + 7, 116, 143), OfferName(offer)))
                inspectedOffer = slot;
            if (DrawShopBuy(PrepRect(x + 8, y + 155, 112, 39), slot, interactive))
                BuyShopSlot(slot);
        }

        private bool DrawShopBuy(Rect rect, int slot, bool interactive)
        {
            bool sold = preparation.SoldAt(slot);
            bool canBuy = preparation.CanBuy(slot);
            GUI.DrawTexture(rect, canBuy ? prepPurchase : prepUnavailable);
            if (sold)
            {
                Label(rect, "✓ 已售出", prepButtonText, PrepMuted);
                return false;
            }

            int price = preparation.Price(slot);
            int original = B4Preparation.OriginalPrice(preparation.OfferAt(slot));
            float iconX = rect.x + rect.width * .5f - 4;
            var labelRect = new Rect(rect.x + 1, rect.y, iconX - rect.x - 1, rect.height);
            if (!canBuy)
            {
                iconX = rect.x + rect.width * .60f;
                labelRect.width = iconX - rect.x - 1;
            }
            Label(labelRect, canBuy ? "购买" : "豆币不足", prepCaption, canBuy ? PrepText : PrepMuted);
            GUI.DrawTexture(new Rect(iconX, rect.center.y - 7, 15, 14), beanIcon, ScaleMode.ScaleToFit);
            float priceX = iconX + 15;
            if (price < original)
            {
                var originalRect = new Rect(priceX, rect.y, 12, rect.height);
                Label(originalRect, original.ToString(), smallText, PrepMuted);
                Fill(new Rect(priceX + 3, rect.center.y, 7, 1), PrepMuted);
                priceX += 12;
            }
            Label(new Rect(priceX, rect.y, rect.xMax - priceX, rect.height), price.ToString(), prepButtonText, PrepText);
            return canBuy && interactive && ArtworkButton(rect, $"购买{OfferName(preparation.OfferAt(slot))}");
        }

        private void DrawShopRefresh(bool interactive)
        {
            string caption = preparation.RefreshPrice == 0 ? "免费刷新" : "刷新";
            if (preparation.RefreshPrice == 0)
                Label(PrepRect(320, 123, 92, 38), caption, prepButtonText, PrepText);
            else
            {
                Label(PrepRect(323, 123, 48, 38), caption, prepButtonText, PrepText);
                GUI.DrawTexture(PrepRect(368, 130, 19, 22), beanIcon, ScaleMode.ScaleToFit);
                Label(PrepRect(389, 123, 22, 38), preparation.RefreshPrice.ToString(), prepButtonText, PrepText);
            }
            if (!preparation.CanRefresh)
            {
                GUI.DrawTexture(PrepRefresh, prepUnavailable);
                Label(PrepRefresh, preparation.Coins < preparation.RefreshPrice ? "豆币不足" : "保留买包豆币", prepCaption, PrepMuted);
            }
            else if (interactive && ArtworkButton(PrepRefresh, caption))
            {
                if (preparation.CanOrderCareer) choosingCareer = true;
                else preparation.TryRefresh();
            }
        }

        private void DrawCareerPicker()
        {
            Fill(new Rect(0, 0, Width, Height), new Color(.17f, .22f, .12f, .56f));
            Paper(new Rect(43, 151, 274, 337), TalentPaper, 12);
            Label(new Rect(56, 166, 248, 29), "刷新货架", prepHeading, PrepText);
            Label(new Rect(51, 196, 258, 22), "本轮可指定一个职业，刷新时必上架", prepCaption, PrepMuted);
            for (int index = 0; index < B4Preparation.CareerCount; index++)
            {
                var choice = new Rect(56 + 130 * (index % 2), 229 + 38 * (index / 2), 118, 31);
                if (!TalentAction(choice, HeroNames[index], true, preparation.CanRefresh)) continue;
                if (preparation.SetCareerOrder((Role)index) && preparation.TryRefresh()) choosingCareer = false;
                return;
            }
            string refresh = preparation.RefreshPrice == 0 ? "直接免费刷新" : $"直接刷新 · {preparation.RefreshPrice} 豆币";
            if (TalentAction(new Rect(92, 400, 176, 32), refresh, true, preparation.CanRefresh) && preparation.TryRefresh())
                choosingCareer = false;
            if (TalentAction(new Rect(120, 440, 120, 30), "返回备战", true)) choosingCareer = false;
        }

        private void DrawPreparationOrder(bool interactive)
        {
            int count = preparation.PaidPackCount;
            Label(PrepRect(29, 643, 96, 37), $"已选 {count} 包", prepHeading, PrepCream);
            if (count == 0)
                Label(PrepRect(130, 645, 188, 32), "选购卡包后开始守卫", prepCaption, PrepCream);
            else
            {
                int shown = Mathf.Min(count, 4);
                int index = 0;
                foreach (int offer in preparation.Order)
                {
                    int packs = B4Preparation.OfferPackCount(offer);
                    for (int i = 0; i < packs && index < shown; i++, index++)
                    {
                        float x = 216 - shown * 19 + index * 37;
                        DrawWrapper(PrepRect(x, 638, 37, 48), index % 2 == 0 ? -4 : 5, ShopCover(offer), ScaleMode.ScaleToFit);
                    }
                    if (index == shown) break;
                }
                if (count > shown) Label(PrepRect(283, 646, 34, 30), $"+{count - shown}", prepCaption, PrepCream);
                GUI.DrawTexture(PrepRefund, prepPurchase);
                Label(PrepRefund, "退回全部", prepCaption, PrepText);
                if (interactive && ArtworkButton(PrepRefund, "退回全部")) preparation.Refund();
            }

            Label(PrepRect(40, 706, 42, 44), "天赋", prepButtonText, PrepText);
            if (preparation.TalentPoints > 0)
                TalentBadge(new Rect(PrepTalent.xMax - 16, PrepTalent.y - 4, 17, 12), preparation.TalentPoints.ToString(), TalentGreen);
            Label(PrepRect(118, 706, 54, 44), $"遗物 {preparation.Relics.Count}", prepCaption, PrepText);
            if (count == 0) Fill(PrepStart, new Color32(222, 209, 171, 135));
            Label(PrepRect(269, 703, 132, 48), "开始守卫", buttonText, PrepCream);

            if (!interactive) return;
            if (ArtworkButton(PrepTalent, "天赋")) OpenTalents();
            if (ArtworkButton(PrepRelics, "遗物")) showRelicDetails = true;
            if (count > 0 && ArtworkButton(PrepStart, "开始守卫")) StartPreparedBattle();
        }

        private bool BuyShopSlot(int slot)
        {
            if (!preparation.TryBuy(slot)) return false;
            if (!captureFrozen) battleAudio.Play(B4Sound.PackPurchase, B4Battle.Beacon.X, 1);
            return true;
        }

        private bool BuyInspectedOffer() => inspectedOffer >= 0 && BuyShopSlot(inspectedOffer);

        private void DrawDropPool()
        {
            int offer = preparation.OfferAt(inspectedOffer);
            Role? guaranteed = B4Preparation.CareerOf(offer);
            Fill(new Rect(0, 0, Width, Height), new Color(.13f, .16f, .09f, .56f));
            Paper(new Rect(31, 156, 298, 313), TalentPaper, 12);
            Label(new Rect(41, 170, 278, 31), OfferName(offer), prepHeading, PrepText);
            Label(new Rect(43, 205, 274, 24), guaranteed.HasValue ? "必出以下英雄" :
                offer < B4Preparation.Offers.Length && B4Preparation.Offers[offer].PackCount == 3 ? "每包独立抽取，可能重复" :
                "开启可得 1 名英雄", prepCaption, PrepMuted);

            if (guaranteed is Role hero) DrawDropRow(hero, "100%", 244);
            else
            {
                var pool = B4Preparation.DropPool(offer);
                int total = 0;
                foreach (var item in pool) total += item.Weight;
                for (int i = 0; i < pool.Count; i++)
                {
                    var item = pool[i];
                    string percent = (item.Weight * 100d / total).ToString("0.##", CultureInfo.InvariantCulture) + "%";
                    DrawDropRow(item.Role, percent, 236 + i * 42);
                }
            }
            if (DrawShopBuy(new Rect(154, 401, 153, 39), inspectedOffer, true)) BuyInspectedOffer();
            GUI.DrawTexture(new Rect(51, 401, 92, 39), prepPurchase);
            Label(new Rect(51, 401, 92, 39), "返回", prepButtonText, PrepText);
            if (ArtworkButton(new Rect(51, 401, 92, 39), "返回货架")) inspectedOffer = -1;
        }

        private void DrawDropRow(Role hero, string chance, float y)
        {
            DrawHeroPortrait(new Rect(63, y, 43, 38), hero);
            Label(new Rect(115, y, 110, 38), HeroNames[(int)hero], prepButtonText, PrepText);
            Label(new Rect(236, y, 57, 38), chance, prepButtonText, PrepText);
        }

        private void OpenPreparation()
        {
            if (page == TownPage.Battle) battleAudio.ResetBattle();
            CancelPackGesture();
            CancelTalentGesture();
            inspectedOffer = -1;
            choosingCareer = false;
            showRelicDetails = false;
            page = TownPage.Preparation;
            UpdateAudioPause();
        }

        private void StartPreparedBattle()
        {
            if (preparation.Opening.Count > 0 && preparation.Begin()) EnterBattle();
        }

        private void ReturnFromBattle()
        {
            preparation.LeaveBattle();
            OpenPreparation();
        }

        private void CompletePreparationRound()
        {
            if (preparation.Continue()) OpenPreparation();
        }

        private void DrawDefeatResult()
        {
            int reward = preparation.Reward;
            PanelFrame(new Rect(46, 212, 268, 166));
            Label(new Rect(53, 224, 254, 27), $"第 {battle.Stage} 关 · 萝卜失守", largeText, Gold);
            string summary = $"守到了第 {battle.Wave} / {B4Battle.WaveCount} 波";
            Label(new Rect(53, 254, 254, 21), summary, smallText, Cream);
            if (reward > 0)
            {
                string rewards = $"豆币 +{reward}";
                if (preparation.TalentReward > 0) rewards += $"    天赋点 +{preparation.TalentReward}";
                Label(new Rect(70, 279, 220, 22), rewards, smallText, Gold);
            }
            if (preparation.Round == B4Preparation.StageCount)
            {
                if (TalentAction(new Rect(61, 315, 111, 35), "重试本关", true)) CompletePreparationRound();
                else if (TalentAction(new Rect(182, 315, 117, 35), "开始新一局", true)) StartNewRun();
            }
            else if (Button(new Rect(104, 315, 152, 35), "返回备战", buttonText))
                CompletePreparationRound();
        }

        private void StartNewRun()
        {
            ResetCampaign();
            OpenPreparation();
        }

        private void ResetCampaign()
        {
            AttachRun(new B4Preparation());
            battleSpeed = 1;
            selectedRelic = null;
            showClaspRanges = false;
            SaveLocalRun();
        }

        private IEnumerator CapturePreparation(string directory)
        {
            Directory.CreateDirectory(directory);
            Application.runInBackground = true;
            captureFrozen = true;
            yield return new WaitForSecondsRealtime(3.5f);
            int fox = B4Preparation.CareerOffer(Role.Fox);
            preparation.SetShopFixture(0, fox, 1, B4Preparation.PatrolOffer, fox, 3);
            OpenPreparation();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "preparation-initial.png"));
            inspectedOffer = 2;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "pack-drop-details.png"));
            if (!BuyInspectedOffer() || BuyInspectedOffer() || preparation.PaidPackCount != 3)
                throw new InvalidOperationException("The detail purchase must sell one slot and add three packs once.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "pack-drop-purchased.png"));
            inspectedOffer = -1;
            if (!preparation.TryBuy(0) || preparation.PaidPackCount != 4 ||
                preparation.Coins != B4Preparation.StartingCoins - 10)
                throw new InvalidOperationException("The capture could not buy the basic single and triple.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "preparation.png"));

            var openingFixture = preparation;
            preparation = new B4Preparation(seed: 17);
            while (preparation.TryRefresh()) { }
            preparation.SetShopFixture(0, fox, 1, B4Preparation.PatrolOffer, fox, 3);
            if (preparation.CanRefresh || !preparation.CanBuy(0) || preparation.CanBuy(5))
                throw new InvalidOperationException("The low balance fixture must preserve only the basic purchase.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "preparation-low-balance.png"));
            preparation = openingFixture;
            OpenTalents();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talents.png"));
            OpenPreparation();
            StartPreparedBattle();
            if (battle.Drops.Count != 4)
                throw new InvalidOperationException("The basic single and triple must be the only four opening drops.");
            for (int i = 0; i < 41; i++) battle.Step(1f / 60);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "opening-bundle.png"));
            for (int i = 0; i < 7200 && battle.State != BattleState.Victory && battle.State != BattleState.Defeat; i++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied) battle.Hurt(unit, unit.Health);
                battle.Step(1f / 60);
                RecordBattleResult();
            }
            RecordBattleResult();
            if (battle.State != BattleState.Victory || preparation.Reward != B4Preparation.StartingCoins + 2)
                throw new InvalidOperationException("The preparation capture did not complete a winning round.");
            yield return CaptureVictoryResult(directory);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "preparation-next.png"));
            showRelicDetails = true;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "preparation-relic-details.png"));
            showRelicDetails = false;
            yield return CaptureBasketClasp(directory);
            Debug.Log("B4 PREPARATION CAPTURE PASS");
            Application.Quit(0);
        }
    }
}
