using System;

namespace Mosslight.B4
{
    internal sealed partial class B4Preparation
    {
        // JsonUtility serializes fields. Keep these names stable for existing saves.
        [Serializable]
        internal sealed class Checkpoint
        {
            public int Version, Speed, Round, Coins, PaidCoins;
            public int[] Shelf, Order, ClaimedMilestones;
            public bool[] Sold;
            public Role[] Opening;
            public bool BasicDiscountUsed, FreeRefreshUsed, CareerOrderUsed, BulkDiscountUsed, RabbitDiscountUsed;
            public int OrderedCareer;
            public ulong Learned;
            public int TalentPoints, ClearedStage, TalentReward, PendingMilestones;
            public B4Relic[] Relics, RelicOffers;
            public int Reward, RelicClaimedStages, LastRelic;
            public bool RewardClaimed, Won;
        }

        public Checkpoint CaptureCheckpoint(int speed) => new Checkpoint
        {
            Version = 1, Speed = speed, Round = Round, Coins = Coins, PaidCoins = paidCoins,
            Shelf = (int[])shelf.Clone(), Sold = (bool[])sold.Clone(),
            Order = order.ToArray(), Opening = opening.ToArray(),
            BasicDiscountUsed = basicDiscountUsed, FreeRefreshUsed = freeRefreshUsed,
            CareerOrderUsed = careerOrderUsed, BulkDiscountUsed = bulkDiscountUsed, RabbitDiscountUsed = rabbitDiscountUsed,
            OrderedCareer = OrderedCareer.HasValue ? (int)OrderedCareer.Value : -1,
            Learned = learned, TalentPoints = TalentPoints, ClearedStage = ClearedStage,
            ClaimedMilestones = (int[])claimedMilestones.Clone(), TalentReward = TalentReward,
            // A live battle resumes before deployment. Only settled milestones may survive it.
            PendingMilestones = Reward > 0 ? pendingMilestones : 0,
            Reward = Reward, RewardClaimed = RewardClaimed, Won = Won,
            Relics = relics.ToArray(), RelicOffers = (B4Relic[])relicOffers.Clone(),
            LastRelic = LastRelicReward.HasValue ? (int)LastRelicReward.Value : -1,
            RelicClaimedStages = relicClaimedStages
        };

        public static B4Preparation RestoreCheckpoint(Checkpoint data)
        {
            if (data == null || data.Version != 1 || data.Speed < 1 || data.Speed > 3 ||
                data.Round < 1 || data.Round > StageCount || data.Coins < 0 || data.PaidCoins < 0 ||
                data.TalentPoints < 0 || data.Reward < 0 || data.OrderedCareer < -1 || data.OrderedCareer >= CareerCount ||
                data.Shelf?.Length != ShopSlotCount || data.Sold?.Length != ShopSlotCount ||
                data.ClaimedMilestones?.Length != ProgressionRewardStages || data.Order == null || data.Opening == null ||
                data.Relics == null || data.RelicOffers == null || data.LastRelic < -1 || data.LastRelic >= B4Relics.All.Length)
                return null;

            if (Array.Exists(data.Shelf, offer => (uint)offer > PatrolOffer) ||
                Array.Exists(data.Order, offer => (uint)offer > PatrolOffer) ||
                Array.Exists(data.Opening, hero => (uint)hero >= CareerCount) ||
                Array.Exists(data.Relics, relic => (uint)relic >= B4Relics.All.Length) ||
                Array.Exists(data.RelicOffers, relic => (uint)relic >= B4Relics.All.Length) ||
                data.Relics.Length < Math.Min(data.Round - 1, ProgressionRewardStages))
                return null;
            long packs = 0;
            foreach (int offer in data.Order) packs += OfferPackCount(offer);
            if (packs != data.Opening.Length) return null;

            var restored = new B4Preparation
            {
                Round = data.Round, Coins = data.Coins, paidCoins = data.PaidCoins,
                basicDiscountUsed = data.BasicDiscountUsed, freeRefreshUsed = data.FreeRefreshUsed,
                careerOrderUsed = data.CareerOrderUsed, bulkDiscountUsed = data.BulkDiscountUsed,
                rabbitDiscountUsed = data.RabbitDiscountUsed,
                OrderedCareer = data.OrderedCareer < 0 ? (Role?)null : (Role)data.OrderedCareer,
                learned = data.Learned, TalentPoints = data.TalentPoints, ClearedStage = data.ClearedStage,
                TalentReward = data.TalentReward, pendingMilestones = data.PendingMilestones,
                Reward = data.Reward, RewardClaimed = data.RewardClaimed, Won = data.Won,
                InBattle = data.Reward > 0, relicClaimedStages = data.RelicClaimedStages,
                LastRelicReward = data.LastRelic < 0 ? (B4Relic?)null : (B4Relic)data.LastRelic,
                relicOffers = (B4Relic[])data.RelicOffers.Clone()
            };
            data.Shelf.CopyTo(restored.shelf, 0);
            data.Sold.CopyTo(restored.sold, 0);
            data.ClaimedMilestones.CopyTo(restored.claimedMilestones, 0);
            restored.order.AddRange(data.Order);
            restored.opening.AddRange(data.Opening);
            restored.relics.AddRange(data.Relics);
            return restored;
        }
    }
}
