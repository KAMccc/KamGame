using System;
using System.Collections.Generic;

namespace Mosslight.B4
{
    internal enum B4Talent
    {
        Frontline, Backline, FoxGuard, BadgerCleave, RabbitArrows, OwlBurst, SheepHeal,
        CarrotHealth, EarlySupply, WaveRepair, LargerBasket, PebbleDamage, VineGuard, PurchaseSupply,
        MarketIncome, BasicPackDiscount, FreeRefresh, CareerOrder, BulkDiscount, RabbitDiscount
    }

    internal enum B4TalentArea { Heroes, Defense, Supply, Market }

    internal readonly struct B4TalentNode
    {
        public readonly B4Talent Id;
        public readonly B4TalentArea Area;
        public readonly string Name, Effect;
        public readonly int Cost, X, Y;
        public readonly B4Talent? Prerequisite, Secondary;
        public bool Entry => !Prerequisite.HasValue;
        public bool Combination => Secondary.HasValue;

        public B4TalentNode(B4Talent id, B4TalentArea area, string name, string effect, int cost,
            int x, int y, B4Talent? prerequisite = null, B4Talent? secondary = null)
        {
            Id = id; Area = area; Name = name; Effect = effect; Cost = cost;
            X = x; Y = y; Prerequisite = prerequisite; Secondary = secondary;
        }
    }

    internal static class B4TalentWeb
    {
        public const int CombinationStage = 2;
        public const int StartingPoints = 2;

        public static ulong Bit(B4Talent talent) => 1UL << (int)talent;

        public static IReadOnlyList<B4TalentNode> Nodes { get; } = Array.AsReadOnly(new B4TalentNode[]
        {
            new B4TalentNode(B4Talent.Frontline, B4TalentArea.Heroes, "前排操练", "狐狸、獾最大生命各 +8", 1, -128, -145),
            new B4TalentNode(B4Talent.Backline, B4TalentArea.Heroes, "后排操练", "白兔、猫头鹰、绵羊最大生命各 +8", 1, 88, -145),
            new B4TalentNode(B4Talent.FoxGuard, B4TalentArea.Heroes, "盾卫专精", "狐狸架盾 2.8 秒 → 3.5 秒", 2, -272, -356, B4Talent.Frontline),
            new B4TalentNode(B4Talent.BadgerCleave, B4TalentArea.Heroes, "剑士专精", "獾剑士重劈伤害 +20%", 2, -128, -356, B4Talent.Frontline),
            new B4TalentNode(B4Talent.RabbitArrows, B4TalentArea.Heroes, "弓手专精", "白兔风箭 3 支 → 4 支，各自命中", 2, 88, -356, B4Talent.Backline),
            new B4TalentNode(B4Talent.OwlBurst, B4TalentArea.Heroes, "法师专精", "猫头鹰魔球爆炸半径 +15%", 2, 232, -356, B4Talent.Backline),
            new B4TalentNode(B4Talent.SheepHeal, B4TalentArea.Heroes, "牧师专精", "绵羊治疗量 +25%", 2, 376, -356, B4Talent.Backline),
            new B4TalentNode(B4Talent.CarrotHealth, B4TalentArea.Defense, "厚实萝卜", "萝卜最大生命 100 → 110", 1, -143, 0),
            new B4TalentNode(B4Talent.EarlySupply, B4TalentArea.Supply, "提前补给", "首次战斗补给 8 秒 → 6 秒", 1, -72, 151),
            new B4TalentNode(B4Talent.WaveRepair, B4TalentArea.Defense, "回春浇灌", "第 2–5 波开始时，萝卜各回复 4 点", 1, -287, 0, B4Talent.CarrotHealth),
            new B4TalentNode(B4Talent.LargerBasket, B4TalentArea.Supply, "深编藤篮", "战斗藤篮 4 格 → 5 格", 2, 72, 151, B4Talent.EarlySupply),
            new B4TalentNode(B4Talent.PebbleDamage, B4TalentArea.Supply, "硬壳投石",
                $"投石子对精英和 Boss 的基础伤害 {B4PackSpell.PebbleDamage} → {B4PackSpell.UpgradedPebbleDamage}", 1, -72, 276, B4Talent.EarlySupply),
            new B4TalentNode(B4Talent.VineGuard, B4TalentArea.Defense, "藤盾接力", "狐狸架盾时，每波首次萝卜受伤少 6 点", 3, -431, 0,
                B4Talent.WaveRepair, B4Talent.FoxGuard),
            new B4TalentNode(B4Talent.PurchaseSupply, B4TalentArea.Supply, "采购补给", "买满 3 个付费包，首次补给加发投石子", 3, 72, 276,
                B4Talent.LargerBasket, B4Talent.BulkDiscount),
            new B4TalentNode(B4Talent.MarketIncome, B4TalentArea.Market, "集市账本", "每轮备战额外获得 2 豆币", 1, 143, 0),
            new B4TalentNode(B4Talent.BasicPackDiscount, B4TalentArea.Market, "基础折扣", "每轮首个基础单包 3 → 1 豆币", 2, 303, 105, B4Talent.MarketIncome),
            new B4TalentNode(B4Talent.FreeRefresh, B4TalentArea.Market, "免费换货", "每轮备战首次刷新免除 2 豆币", 2, 303, -105, B4Talent.MarketIncome),
            new B4TalentNode(B4Talent.CareerOrder, B4TalentArea.Market, "职业订货", "每轮可指定一个职业，下一次刷新必出", 2, 447, -105, B4Talent.FreeRefresh),
            new B4TalentNode(B4Talent.BulkDiscount, B4TalentArea.Market, "批量采购", "每轮首次购买三连包少付 2 豆币", 2, 447, 105, B4Talent.BasicPackDiscount),
            new B4TalentNode(B4Talent.RabbitDiscount, B4TalentArea.Market, "弓手熟客", "每轮首个白兔专包 5 → 2 豆币", 3, 591, -105,
                B4Talent.CareerOrder, B4Talent.RabbitArrows),
        });

        public static B4TalentNode Node(B4Talent id) => Nodes[(int)id];
    }

    internal readonly struct B4TalentLoadout
    {
        private readonly ulong learned;
        public readonly int PaidPacks;

        public B4TalentLoadout(ulong learned, int paidPacks)
        {
            this.learned = learned;
            PaidPacks = paidPacks;
        }

        public bool Has(B4Talent talent) => (learned & B4TalentWeb.Bit(talent)) != 0;
    }
}
