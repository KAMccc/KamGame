using System;

namespace Mosslight.B4
{
    internal sealed partial class B4Preparation
    {
        private const int WaveTwoReward = 1, WaveFourReward = 2, FirstWinReward = 4;
        private readonly int[] claimedMilestones = new int[ProgressionRewardStages];
        private ulong learned;
        private int pendingMilestones;

        public int TalentPoints { get; private set; } = B4TalentWeb.StartingPoints;
        public int TalentReward { get; private set; }
        public int ClearedStage { get; private set; }
        public B4TalentLoadout Loadout => new B4TalentLoadout(learned, PaidPackCount);

        public bool Learned(B4Talent talent) => (learned & B4TalentWeb.Bit(talent)) != 0;

        public bool MeetsRequirements(B4Talent talent)
        {
            var node = B4TalentWeb.Node(talent);
            if (node.Prerequisite is B4Talent parent && !Learned(parent)) return false;
            return node.Secondary is not B4Talent other ||
                ClearedStage >= B4TalentWeb.CombinationStage && Learned(other);
        }

        public bool CanLearn(B4Talent talent) => !InBattle && !Learned(talent) &&
            TalentPoints >= B4TalentWeb.Node(talent).Cost && MeetsRequirements(talent);

        public bool TryLearn(B4Talent talent)
        {
            if (!CanLearn(talent)) return false;
            TalentPoints -= B4TalentWeb.Node(talent).Cost;
            learned |= B4TalentWeb.Bit(talent);
            if (talent == B4Talent.MarketIncome) CreditCoins(IncomeBonus);
            CheckpointChanged?.Invoke();
            return true;
        }

        public int ObserveWaves(int completedWaves)
        {
            if (!InBattle || Reward != 0 || Round > ProgressionRewardStages) return 0;
            int reached = completedWaves >= 2 ? WaveTwoReward : 0;
            if (completedWaves >= 4) reached |= WaveFourReward;
            int newlyReached = reached & ~(claimedMilestones[Round - 1] | pendingMilestones);
            pendingMilestones |= newlyReached;
            return CountRewards(newlyReached);
        }

        private void ResolveTalentReward(bool won)
        {
            if (Round > ProgressionRewardStages) return;
            if (won)
            {
                ObserveWaves(4);
                pendingMilestones |= FirstWinReward & ~claimedMilestones[Round - 1];
            }
            TalentReward = CountRewards(pendingMilestones);
        }

        private void ClaimTalentReward()
        {
            TalentPoints += TalentReward;
            if (Round > ProgressionRewardStages) return;
            claimedMilestones[Round - 1] |= pendingMilestones;
            if (Won) ClearedStage = Math.Max(ClearedStage, Round);
        }

        private static int CountRewards(int mask) => (mask & 1) + (mask >> 1 & 1) + (mask >> 2 & 1);
    }
}
