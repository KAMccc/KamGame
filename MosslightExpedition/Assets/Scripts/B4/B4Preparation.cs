using System;
using System.Collections.Generic;

namespace Mosslight.B4
{
    internal sealed partial class B4Preparation
    {
        public const int StartingCoins = 26;
        public const int StageCount = 10, ProgressionRewardStages = 4;
        public const int BasicSingleOffer = 0, UpgradeSingleOffer = 2;
        private static readonly string[] StageNames =
        {
            "菜园入口", "篱边来袭", "双路夹击", "花圃掩护", "侧径来袭",
            "湿泥田埂", "爆荚护卫", "双路围攻", "泥地伏击", "菜园决战"
        };
        public string StageName => StageNames[Round - 1];
        public static readonly (string Name, int Price, int PackCount, bool Upgrade)[] Offers =
        {
            ("基础卡包", 3, 1, false), ("基础三连包", 7, 3, false),
            ("升级卡包", 5, 1, true), ("升级三连包", 12, 3, true)
        };
        private static readonly (Role Role, int Weight)[] BasicPool =
        {
            (Role.Fox, 40), (Role.Rabbit, 40), (Role.Sheep, 30)
        };
        private static readonly (Role Role, int Weight)[] UpgradePool =
        {
            (Role.Owl, 50), (Role.Badger, 50)
        };
        private static readonly (Role Role, int Weight)[] PatrolPool =
        {
            (Role.CatAssassin, 1), (Role.HoundKnight, 1), (Role.MouseWizard, 1)
        };
        private readonly List<int> order = new List<int>();
        private readonly List<Role> opening = new List<Role>();
        private readonly Random random;

        public B4Preparation(int? seed = null)
        {
            random = seed.HasValue ? new Random(seed.Value) : new Random();
            shopRandom = seed.HasValue ? new Random(seed.Value ^ 7319) : new Random();
            relicRandom = seed.HasValue ? new Random(seed.Value ^ 12559) : new Random();
            RollShelf();
        }

        public IReadOnlyList<int> Order => order;
        public IReadOnlyList<Role> Opening => opening;
        public int Round { get; private set; } = 1;
        public int Coins { get; private set; } = StartingCoins;
        public int Reward { get; private set; }
        public bool RewardClaimed { get; private set; }
        public bool InBattle { get; private set; }
        public bool Won { get; private set; }
        public bool CampaignCleared => Round == StageCount && Reward > 0 && Won;
        public event Action CheckpointChanged;

        public static IReadOnlyList<(Role Role, int Weight)> DropPool(int offer) =>
            offer == PatrolOffer ? PatrolPool : Offers[offer].Upgrade ? UpgradePool : BasicPool;

        public bool Begin()
        {
            if (InBattle) return false;
            InBattle = true;
            return true;
        }

        public void LeaveBattle()
        {
            if (Reward != 0) return;
            pendingMilestones = 0;
            InBattle = false;
        }

        public void Settle(bool won)
        {
            if (!InBattle || Reward != 0) return;
            Won = won;
            ResolveTalentReward(won);
            Reward = StartingCoins + (won ? 2 : 0);
            ClearOrder();
            if (won)
            {
                OfferRelics();
                CheckpointChanged?.Invoke();
            }
            else ClaimReward();
        }

        public bool ClaimReward()
        {
            if (Reward == 0 || RewardClaimed) return false;
            CreditCoins(Reward);
            ClaimTalentReward();
            RewardClaimed = true;
            CheckpointChanged?.Invoke();
            return true;
        }

        public bool Continue()
        {
            if (!RewardClaimed || RelicOffers.Count > 0 || CampaignCleared) return false;
            if (Won && Round < StageCount) Round++;
            Reward = 0;
            RewardClaimed = false;
            LastRelicReward = null;
            InBattle = false;
            TalentReward = pendingMilestones = 0;
            BeginShopRound();
            CheckpointChanged?.Invoke();
            return true;
        }

        private void CreditCoins(int amount) => Coins = (int)Math.Min(int.MaxValue, (long)Coins + amount);

        internal static Role DrawHero(int offer, Random random)
        {
            var pool = DropPool(offer);
            int total = 0;
            foreach (var candidate in pool) total += candidate.Weight;
            int roll = random.Next(total);
            foreach (var candidate in pool)
            {
                roll -= candidate.Weight;
                if (roll < 0) return candidate.Role;
            }
            throw new InvalidOperationException("The preparation offer has no eligible hero.");
        }
    }
}
