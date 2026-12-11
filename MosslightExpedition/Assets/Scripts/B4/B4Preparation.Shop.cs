using System;

namespace Mosslight.B4
{
    internal sealed partial class B4Preparation
    {
        public const int ShopSlotCount = 6;
        public const string PatrolName = "巡园小队包";
        public const int CareerCount = (int)Role.MouseWizard + 1;
        public static int PatrolOffer => Offers.Length + CareerCount;
        private const int PatrolPrice = 5, RerollPrice = 2, IncomeBonus = 2;
        private const int ShopWeightTotal = 1000, PatrolShopWeight = 120;
        // Match Offers: basic single, basic triple, upgrade single, upgrade triple.
        private static readonly int[] RandomPackWeights = { 250, 120, 160, 70 };
        private static readonly (Role Role, int Weight)[] CareerPackWeights =
        {
            (Role.Fox, 40), (Role.Rabbit, 40), (Role.Sheep, 40),
            (Role.Owl, 35), (Role.Badger, 35),
            (Role.CatAssassin, 30), (Role.HoundKnight, 30), (Role.MouseWizard, 30)
        };
        private readonly Random shopRandom;
        private readonly int[] shelf = new int[ShopSlotCount];
        private readonly bool[] sold = new bool[ShopSlotCount];
        private int paidCoins;
        private bool basicDiscountUsed, freeRefreshUsed, careerOrderUsed, bulkDiscountUsed, rabbitDiscountUsed;

        public int PaidPackCount => opening.Count;
        public int OfferCount => shelf.Length;
        public int RefreshPrice => Learned(B4Talent.FreeRefresh) && !freeRefreshUsed ? 0 : RerollPrice;
        public bool CanRefresh => !InBattle && Coins - RefreshPrice >= (opening.Count == 0 ? CatalogPrice(0) : 0);
        public bool CanOrderCareer => !InBattle && Learned(B4Talent.CareerOrder) && !careerOrderUsed;
        public Role? OrderedCareer { get; private set; }

        public static int CareerOffer(Role role) => Offers.Length + (int)role;
        public static int OfferPackCount(int offer) => offer < Offers.Length ? Offers[offer].PackCount : 1;
        public static Role? CareerOf(int offer) =>
            offer >= Offers.Length && offer < PatrolOffer ? (Role)(offer - Offers.Length) : (Role?)null;
        public static int OriginalPrice(int offer)
        {
            if (offer == PatrolOffer) return PatrolPrice;
            if (CareerOf(offer) is not Role role) return Offers[offer].Price;
            int randomOffer = B4Battle.IsPatrolHero(role) ? PatrolOffer :
                role is Role.Owl or Role.Badger ? UpgradeSingleOffer : BasicSingleOffer;
            return OriginalPrice(randomOffer) + 1;
        }

        public int OfferAt(int slot) => shelf[slot];
        public bool SoldAt(int slot) => sold[slot];
        public int Price(int slot) => CatalogPrice(OfferAt(slot));

        private int CatalogPrice(int offer, bool afterRefund = false)
        {
            if (offer == 0 && Learned(B4Talent.BasicPackDiscount) && (!basicDiscountUsed || afterRefund)) return 1;
            if (offer < Offers.Length && Offers[offer].PackCount == 3 &&
                Learned(B4Talent.BulkDiscount) && (!bulkDiscountUsed || afterRefund))
                return OriginalPrice(offer) - 2;
            if (CareerOf(offer) == Role.Rabbit && Learned(B4Talent.RabbitDiscount) && (!rabbitDiscountUsed || afterRefund))
                return 2;
            return OriginalPrice(offer);
        }

        public bool CanBuy(int slot) =>
            !InBattle && (uint)slot < shelf.Length && !SoldAt(slot) && Coins >= Price(slot);

        public bool TryBuy(int slot)
        {
            if (!CanBuy(slot)) return false;
            int offer = OfferAt(slot);
            int price = Price(slot);
            Coins -= price;
            paidCoins += price;
            sold[slot] = true;
            order.Add(offer);
            if (price < OriginalPrice(offer))
            {
                if (offer == 0) basicDiscountUsed = true;
                else if (CareerOf(offer) == Role.Rabbit) rabbitDiscountUsed = true;
                else bulkDiscountUsed = true;
            }

            if (CareerOf(offer) is Role hero)
                opening.Add(hero);
            else
            {
                int packs = OfferPackCount(offer);
                for (int i = 0; i < packs; i++) opening.Add(DrawHero(offer, random));
            }
            CheckpointChanged?.Invoke();
            return true;
        }

        internal int[] GetOpeningOffers()
        {
            var offers = new int[PaidPackCount];
            int index = 0;
            foreach (int offer in order)
            {
                int count = OfferPackCount(offer);
                Array.Fill(offers, offer, index, count);
                index += count;
            }
            return offers;
        }

        public bool SetCareerOrder(Role role)
        {
            if (!CanOrderCareer || (uint)role >= CareerCount) return false;
            OrderedCareer = role;
            CheckpointChanged?.Invoke();
            return true;
        }

        public bool TryRefresh()
        {
            if (!CanRefresh) return false;
            int price = RefreshPrice;
            Coins -= price;
            if (price == 0) freeRefreshUsed = true;
            RollShelf(OrderedCareer);
            careerOrderUsed |= OrderedCareer.HasValue;
            OrderedCareer = null;
            CheckpointChanged?.Invoke();
            return true;
        }

        public void Refund()
        {
            if (InBattle || order.Count == 0) return;
            CreditCoins(paidCoins);
            ClearOrder();
            Array.Clear(sold, 0, sold.Length);
            basicDiscountUsed = bulkDiscountUsed = rabbitDiscountUsed = false;
            CheckpointChanged?.Invoke();
        }

        private void BeginShopRound()
        {
            basicDiscountUsed = freeRefreshUsed = careerOrderUsed = bulkDiscountUsed = rabbitDiscountUsed = false;
            OrderedCareer = null;
            if (Learned(B4Talent.MarketIncome)) CreditCoins(IncomeBonus);
            RollShelf();
        }

        private void ClearOrder()
        {
            order.Clear();
            opening.Clear();
            paidCoins = 0;
        }

        internal static int ShopOfferAtRoll(int roll)
        {
            if ((uint)roll >= ShopWeightTotal) throw new ArgumentOutOfRangeException(nameof(roll));
            for (int offer = 0; offer < RandomPackWeights.Length; offer++)
            {
                if (roll < RandomPackWeights[offer]) return offer;
                roll -= RandomPackWeights[offer];
            }
            if (roll < PatrolShopWeight) return PatrolOffer;
            roll -= PatrolShopWeight;
            foreach (var entry in CareerPackWeights)
            {
                if (roll < entry.Weight) return CareerOffer(entry.Role);
                roll -= entry.Weight;
            }
            throw new InvalidOperationException("The shop weights do not cover the full roll range.");
        }

        private void RollShelf(Role? requested = null)
        {
            for (int slot = 0; slot < shelf.Length; slot++)
                shelf[slot] = ShopOfferAtRoll(shopRandom.Next(ShopWeightTotal));
            if (requested.HasValue) shelf[0] = CareerOffer(requested.Value);
            // Keep an affordable starting pack available after refreshing with an empty basket or refunding one.
            long restartBudget = (long)Coins + paidCoins;
            if (!Array.Exists(shelf, offer => CatalogPrice(offer, afterRefund: true) <= restartBudget))
                shelf[requested.HasValue ? 1 : 0] = 0;
            Array.Clear(sold, 0, sold.Length);
        }

        internal void SetShopFixture(params int[] offers)
        {
            if (offers.Length != shelf.Length || Array.Exists(offers, offer => (uint)offer > PatrolOffer))
                throw new ArgumentException("A shop fixture requires six valid catalog entries.", nameof(offers));
            Array.Copy(offers, shelf, shelf.Length);
            Array.Clear(sold, 0, sold.Length);
        }
    }
}

