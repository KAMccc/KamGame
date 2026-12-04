using System;
using System.Collections.Generic;
using System.Globalization;

namespace Mosslight
{
    // Values 0–12 retain their original positions for bitmask save migration.
    public enum TalentId
    {
        Kindling = 0,
        ReinforcedWall = 1,
        Hardwood = 2,
        Crystal = 3,
        ReservePack = 4,
        HonedBlades = 5,
        QuickPulse = 6,
        Bastion = 7,
        ReflexDrill = 8,
        WidePulse = 9,
        Logistics = 10,
        Foraging = 11,
        AllianceBox = 12,
        OpeningShield = 13,
        WaveRepairs = 14,
        TowerIntercept = 15,
        TowerRescue = 16,
        FinalShield = 17,
        ShieldTap = 18,
        SingleFocus = 19,
        WardDisruption = 20,
        DoubleHit = 21,
        PackProtection = 22,
        CampDiscount = 23,
        TurtleSalvage = 24,
        GuardReach = 25,
        RangerRange = 26,
        SparkRadius = 27,
        MedicHealing = 28,
        ScoutHaste = 29,
        BellDamage = 30,
        BellSlow = 31,
        DuelistRange = 32,
        ArmorBreak = 33,
        BannerRange = 34,
        BannerCadence = 35,
    }

    public enum TalentBranch { Root, Beacon, Cursor, Logistics, Regular, Mistwatch }
    public enum TalentState { Locked, Unaffordable, Available, Owned }

    public readonly struct TalentNode
    {
        public TalentId Id { get; }
        public TalentBranch Branch { get; }
        public string Name { get; }
        public int Cost { get; }
        public int RequiredClears { get; }
        public string Description { get; }
        public TalentId? Prerequisite { get; }
        public TalentId? AlternatePrerequisite { get; }
        public int Layer { get; }
        public int Lane { get; }

        internal TalentNode(TalentId id, TalentBranch branch, string name, int cost, int requiredClears,
            string description, TalentId? prerequisite, TalentId? alternatePrerequisite, int layer, int lane)
        {
            Id = id;
            Branch = branch;
            Name = name;
            Cost = cost;
            RequiredClears = requiredClears;
            Description = description;
            Prerequisite = prerequisite;
            AlternatePrerequisite = alternatePrerequisite;
            Layer = layer;
            Lane = lane;
        }
    }

    public sealed class TalentProgress
    {
        private const int StarterMastery = 3;
        private const int LegacyTalentCount = 13;
        public const int StarterGold = 12;
        public static IReadOnlyList<TalentNode> Nodes { get; } = Array.AsReadOnly(new[]
        {
            new TalentNode(TalentId.Kindling, TalentBranch.Root, "信标余火", 3, 0,
                "信标最大耐久 +8%。", null, null, 0, 0),
            new TalentNode(TalentId.ReinforcedWall, TalentBranch.Beacon, "信标外墙", 12, 0,
                "信标最大耐久 +12%。", TalentId.Kindling, null, 0, 0),
            new TalentNode(TalentId.Hardwood, TalentBranch.Regular, "硬木护甲", 10, 0,
                "所有英雄最大生命 +15%。", TalentId.Kindling, null, 0, 0),
            new TalentNode(TalentId.Crystal, TalentBranch.Cursor, "碎晶冲击", 10, 0,
                "光标每次伤害 +2，由基础 5 提高至 7。", TalentId.Kindling, null, 0, 0),
            new TalentNode(TalentId.ReservePack, TalentBranch.Logistics, "守军预备", 20, 0,
                "开战时额外投放一包固定开出钟盾卫的援军包。", TalentId.Logistics, null, 1, -1),
            new TalentNode(TalentId.HonedBlades, TalentBranch.Regular, "磨锋石", 20, 0,
                "所有英雄攻击伤害 +15%。", TalentId.Hardwood, null, 1, -1),
            new TalentNode(TalentId.QuickPulse, TalentBranch.Cursor, "灵巧手", 22, 0,
                "自动脉冲间隔缩短 15%，由 0.65 秒降到约 0.55 秒。", TalentId.Crystal, null, 1, -1),
            new TalentNode(TalentId.Bastion, TalentBranch.Beacon, "深根堡垒", 32, 0,
                "信标最大耐久 +18%。", TalentId.ReinforcedWall, null, 1, 1),
            new TalentNode(TalentId.ReflexDrill, TalentBranch.Regular, "协同操练", 32, 0,
                "所有英雄攻击间隔缩短 12%。", TalentId.HonedBlades, null, 2, -1),
            new TalentNode(TalentId.WidePulse, TalentBranch.Cursor, "扩散晶阵", 30, 0,
                "光标判定半径 +20%，由 27 提高至 32.4。", TalentId.QuickPulse, null, 2, -1),
            new TalentNode(TalentId.Logistics, TalentBranch.Logistics, "后勤账簿", 10, 0,
                "每次结算金币 +2。", TalentId.Kindling, null, 0, 0),
            new TalentNode(TalentId.Foraging, TalentBranch.Logistics, "沿途补给", 18, 1,
                "备战包投放结束后，每隔 15 秒投放一包轮换援军。", TalentId.CampDiscount, null, 2, 1),
            new TalentNode(TalentId.AllianceBox, TalentBranch.Logistics, "联队合签", 26, 1,
                "备战木架解锁联队盒，每局可买一盒。", TalentId.Foraging, null, 3, 1),
            new TalentNode(TalentId.OpeningShield, TalentBranch.Beacon, "硬木边框", 10, 0,
                "开战时获得相当于最大耐久 8% 的信标护盾，每局一次。", TalentId.ReinforcedWall, null, 1, -1),
            new TalentNode(TalentId.WaveRepairs, TalentBranch.Beacon, "苔痕修补", 16, 0,
                "进入第 2 至 5 波时，存活的信标恢复 3% 最大耐久。", TalentId.OpeningShield, null, 2, -1),
            new TalentNode(TalentId.TowerIntercept, TalentBranch.Beacon, "拦截桩", 18, 1,
                "每局首次受到专门冲塔敌人的伤害时，该次伤害减免 45%。", TalentId.Bastion, null, 2, 1),
            new TalentNode(TalentId.TowerRescue, TalentBranch.Beacon, "守灯急救", 25, 1,
                "信标受到伤害后首次跌至 25% 耐久以下且存活时，恢复 10% 最大耐久。", TalentId.WaveRepairs, TalentId.TowerIntercept, 3, 0),
            new TalentNode(TalentId.FinalShield, TalentBranch.Beacon, "根心护盾", 38, 2,
                "进入末波时，将信标护盾补到 10% 最大耐久。已有更厚护盾时沿用原值。", TalentId.TowerRescue, null, 4, 0),
            new TalentNode(TalentId.ShieldTap, TalentBranch.Cursor, "断盾敲击", 16, 0,
                "光标命中护盾时额外扣 3 点护盾，附加值只作用于护盾。", TalentId.Crystal, null, 1, 1),
            new TalentNode(TalentId.SingleFocus, TalentBranch.Cursor, "单点共鸣", 18, 1,
                "手动点击只命中一名敌人时，对该敌人伤害 +2。", TalentId.WidePulse, null, 3, -1),
            new TalentNode(TalentId.WardDisruption, TalentBranch.Cursor, "拆阵手", 25, 1,
                "手动点击命中护阵怪后，让它 1.5 秒内无法补盾。每只怪每 6 秒可触发一次。", TalentId.ShieldTap, null, 2, 1),
            new TalentNode(TalentId.DoubleHit, TalentBranch.Cursor, "双点余震", 38, 2,
                "每波第一次手动点击命中至少两名敌人时，距离光标最近的两名受击敌人各多扣 3 点。", TalentId.SingleFocus, TalentId.WardDisruption, 4, 0),
            new TalentNode(TalentId.PackProtection, TalentBranch.Logistics, "护包系绳", 16, 0,
                "击杀掉落包落地后的前 2 秒免受怪物攻击。", TalentId.ReservePack, null, 2, -1),
            new TalentNode(TalentId.CampDiscount, TalentBranch.Logistics, "营地折扣", 18, 1,
                "每局首笔购买少付 1 金币，最低 1 金币。退款按实际支付额结算。", TalentId.Logistics, null, 1, 1),
            new TalentNode(TalentId.TurtleSalvage, TalentBranch.Logistics, "战场回收", 35, 2,
                "每局击败的首只淤铁龟必掉一包。该次击杀合计掉一包。", TalentId.PackProtection, TalentId.AllianceBox, 4, 0),
            new TalentNode(TalentId.GuardReach, TalentBranch.Regular, "挡阵", 16, 0,
                "钟盾卫优先吸引敌人的半径由 82 提高到 100。", TalentId.Hardwood, null, 1, 1),
            new TalentNode(TalentId.RangerRange, TalentBranch.Regular, "远望", 16, 0,
                "芦弓斥候攻击距离由 155 提高到 169。", TalentId.GuardReach, null, 2, 1),
            new TalentNode(TalentId.SparkRadius, TalentBranch.Regular, "引火", 22, 1,
                "守灯人的溅射半径由 76 提高到 88。", TalentId.ReflexDrill, null, 3, -1),
            new TalentNode(TalentId.MedicHealing, TalentBranch.Regular, "备用药瓶", 22, 1,
                "药剂师单次治疗上限由 14 提高到 18。", TalentId.RangerRange, null, 3, 1),
            new TalentNode(TalentId.ScoutHaste, TalentBranch.Mistwatch, "雾巡印记", 10, 1,
                "青铃行者、鹭刃客和苇旗骑手获招募后 3 秒移动速度 +20%。", TalentId.Kindling, null, 0, 0),
            new TalentNode(TalentId.BellDamage, TalentBranch.Mistwatch, "青铃连势", 16, 1,
                "青铃行者每第三击追加的伤害由本击的 50% 提高至 65%。", TalentId.ScoutHaste, null, 1, -1),
            new TalentNode(TalentId.BellSlow, TalentBranch.Mistwatch, "鸣铃截击", 26, 2,
                "青铃行者第三击使受击敌人移动速度降低 25%，持续 1.2 秒。", TalentId.BellDamage, null, 2, -1),
            new TalentNode(TalentId.DuelistRange, TalentBranch.Mistwatch, "鹭刃锋前", 16, 1,
                "鹭刃客攻击距离由 61 提高到 69。", TalentId.ScoutHaste, null, 1, 0),
            new TalentNode(TalentId.ArmorBreak, TalentBranch.Mistwatch, "破甲接力", 26, 2,
                "鹭刃客命中淤铁龟后，将它对普通攻击的伤害减免从 30% 降至 15%，持续 2 秒。", TalentId.DuelistRange, null, 2, 0),
            new TalentNode(TalentId.BannerRange, TalentBranch.Mistwatch, "展旗", 16, 1,
                "苇旗骑手的战旗范围半径由 118 提高到 142。", TalentId.ScoutHaste, null, 1, 1),
            new TalentNode(TalentId.BannerCadence, TalentBranch.Mistwatch, "同伍赴险", 26, 2,
                "苇旗骑手为周围队友提供的攻击间隔减免由 15% 提高至 20%。", TalentId.BannerRange, null, 2, 1),
        });

        private readonly HashSet<TalentId> owned = new HashSet<TalentId>();
        private readonly List<int> paidPrices = new List<int>();
        private readonly List<PackKind> order = new List<PackKind>();
        public IReadOnlyList<PackKind> Order { get; }
        public int Mastery { get; private set; } = StarterMastery;
        public int Gold { get; private set; } = StarterGold;
        public int ClearedStages { get; private set; }
        public BattleStage RecommendedStage => (BattleStage)Math.Min(ClearedStages, BattleRun.StageCount - 1);

        public TalentProgress() => Order = order.AsReadOnly();

        public bool IsStageUnlocked(BattleStage stage) => (int)stage >= 0 && (int)stage < BattleRun.StageCount &&
            (int)stage <= ClearedStages;

        internal void RecordStageClear(BattleStage stage)
        {
            if (IsStageUnlocked(stage)) ClearedStages = Math.Max(ClearedStages, (int)stage + 1);
        }

        public bool IsOwned(TalentId id) => owned.Contains(id);

        public TalentState State(TalentNode node)
        {
            if (IsOwned(node.Id)) return TalentState.Owned;
            if (ClearedStages < node.RequiredClears || !HasPrerequisite(node)) return TalentState.Locked;
            return Mastery >= node.Cost ? TalentState.Available : TalentState.Unaffordable;
        }

        public bool HasPrerequisite(TalentNode node) => !node.Prerequisite.HasValue ||
            IsOwned(node.Prerequisite.Value) || (node.AlternatePrerequisite.HasValue && IsOwned(node.AlternatePrerequisite.Value));

        internal bool TryBuy(TalentId id)
        {
            int index = (int)id;
            if (index < 0 || index >= Nodes.Count) return false;
            var node = Nodes[index];
            if (State(node) != TalentState.Available) return false;
            Mastery -= node.Cost;
            owned.Add(id);
            return true;
        }

        internal void Credit(int amount) => Mastery = (int)Math.Min(int.MaxValue, (long)Mastery + amount);

        internal void CreditGold(int amount) => Gold = (int)Math.Min(int.MaxValue, (long)Gold + amount);

        public int OrderedCount(PackKind kind)
        {
            int count = 0;
            foreach (var entry in order)
                if (entry == kind) count++;
            return count;
        }

        public bool IsOffered(PackOffer offer) => ClearedStages >= offer.RequiredClears &&
            (!offer.Talent.HasValue || IsOwned(offer.Talent.Value));

        public int Price(PackOffer offer) =>
            order.Count == 0 && IsOwned(TalentId.CampDiscount) ? Math.Max(1, offer.Cost - 1) : offer.Cost;

        public bool CanOrder(PackOffer offer) =>
            IsOffered(offer) && Gold >= Price(offer) && OrderedCount(offer.Kind) < offer.Stock;

        internal bool TryOrder(PackKind kind)
        {
            if ((int)kind < 0 || (int)kind >= PackOffer.All.Count) return false;
            var offer = PackOffer.All[(int)kind];
            if (!CanOrder(offer)) return false;
            int price = Price(offer);
            Gold -= price;
            paidPrices.Add(price);
            order.Add(kind);
            return true;
        }

        internal bool RefundOrder()
        {
            if (order.Count == 0) return false;
            foreach (int paid in paidPrices) CreditGold(paid);
            ConsumeOrder();
            return true;
        }

        internal void ConsumeOrder()
        {
            order.Clear();
            paidPrices.Clear();
        }

        public string Save()
        {
            var talentIds = new List<int>();
            foreach (var node in Nodes)
                if (IsOwned(node.Id)) talentIds.Add((int)node.Id);
            var purchases = new string[order.Count];
            for (int i = 0; i < order.Count; i++)
                purchases[i] = FormattableString.Invariant($"{(int)order[i]}:{paidPrices[i]}");
            return FormattableString.Invariant($"v4|{Mastery}|{string.Join(",", talentIds)}|{Gold}|{string.Join(",", purchases)}|{ClearedStages}");
        }

        public static TalentProgress Load(string value)
        {
            var progress = new TalentProgress();
            var fields = value?.Split('|');
            if (fields == null || fields.Length == 0) return progress;
            bool expanded = fields.Length == 6 && fields[0] == "v4";
            bool campaign = fields.Length == 6 && fields[0] == "v3";
            bool supplies = fields.Length == 5 && fields[0] == "v2";
            bool legacy = fields.Length == 3 && fields[0] == "v1";
            if ((!expanded && !campaign && !supplies && !legacy) || !ReadNumber(fields[1], out int mastery))
                return progress;

            if (expanded)
            {
                foreach (string id in fields[2].Split(','))
                    if (ReadNumber(id, out int index) && index < Nodes.Count) progress.owned.Add((TalentId)index);
            }
            else
            {
                if (!ReadNumber(fields[2], out int mask)) return progress;
                for (int index = 0; index < LegacyTalentCount; index++)
                    if ((mask & (1 << index)) != 0) progress.owned.Add((TalentId)index);
            }

            progress.Mastery = mastery;
            if (legacy) return progress;
            if (!ReadNumber(fields[3], out int gold)) return new TalentProgress();
            progress.Gold = gold;
            if ((expanded || campaign) && ReadNumber(fields[5], out int cleared))
                progress.ClearedStages = Math.Min(cleared, BattleRun.StageCount);

            foreach (string item in fields[4].Split(','))
            {
                var entry = item.Split(':');
                if (entry.Length != (expanded ? 2 : 1) || !ReadNumber(entry[0], out int index) || index >= PackOffer.All.Count)
                    continue;
                var offer = PackOffer.All[index];
                if (!progress.IsOffered(offer) || progress.OrderedCount(offer.Kind) >= offer.Stock) continue;

                int paid = offer.Cost;
                if (expanded && (!ReadNumber(entry[1], out paid) ||
                    (paid != offer.Cost && (progress.order.Count != 0 || paid != Math.Max(1, offer.Cost - 1) ||
                        !progress.IsOwned(TalentId.CampDiscount)))))
                    continue;
                progress.order.Add(offer.Kind);
                progress.paidPrices.Add(paid);
            }
            return progress;
        }

        private static bool ReadNumber(string value, out int amount) =>
            int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out amount);
    }

    internal readonly struct TalentBonuses
    {
        public readonly int TowerHealthPercent;
        public readonly int HeroHealthPercent;
        public readonly int HeroDamagePercent;
        public readonly int CursorDamage;
        public readonly int CursorIntervalPercent;
        public readonly int OpeningGuardPacks;
        public readonly int HeroCooldownPercent;
        public readonly int CursorRadiusPercent;
        public readonly int SalaryBonus;
        public readonly int SupplyInterval;

        public TalentBonuses(TalentProgress progress)
        {
            TowerHealthPercent = (progress.IsOwned(TalentId.Kindling) ? 8 : 0) +
                (progress.IsOwned(TalentId.ReinforcedWall) ? 12 : 0) + (progress.IsOwned(TalentId.Bastion) ? 18 : 0);
            HeroHealthPercent = progress.IsOwned(TalentId.Hardwood) ? 15 : 0;
            HeroDamagePercent = progress.IsOwned(TalentId.HonedBlades) ? 15 : 0;
            CursorDamage = progress.IsOwned(TalentId.Crystal) ? 2 : 0;
            CursorIntervalPercent = progress.IsOwned(TalentId.QuickPulse) ? 15 : 0;
            OpeningGuardPacks = progress.IsOwned(TalentId.ReservePack) ? 1 : 0;
            HeroCooldownPercent = progress.IsOwned(TalentId.ReflexDrill) ? 12 : 0;
            CursorRadiusPercent = progress.IsOwned(TalentId.WidePulse) ? 20 : 0;
            SalaryBonus = progress.IsOwned(TalentId.Logistics) ? 2 : 0;
            SupplyInterval = progress.IsOwned(TalentId.Foraging) ? 15 : 0;
        }
    }
}
