using System;
using System.Collections.Generic;

namespace Mosslight.B4
{
    internal enum B4Relic
    {
        BasketClasp, TideBell, RelayHorn, FieldWhistle, FoxArrow, EmberTile, Gravel, Handoff,
        QuickDraw, ReserveKnot, PackSwap, ChannelStone, ShoreBoard, QuakeWedge, VanguardRibbon, ReliefRope
    }

    internal enum B4RelicRoute { Basket, Terrain, Reinforcement }

    internal static class B4Relics
    {
        public static readonly (string Name, string Summary, string Detail, B4RelicRoute Route)[] All =
        {
            ("腾篮铜扣", "扩大技能范围",
                "波内清空藤篮时，石、火、风技能预览可获得铜扣。铜扣强化下一张地震、火阵、逐风或三重台风的范围。", B4RelicRoute.Basket),
            ("回潮铃", "推入水印时眩晕",
                "水系技能留下水印。下一次使用风系技能时，被推入水印的敌人眩晕 0.6 秒。", B4RelicRoute.Terrain),
            ("接力号角", "提升下次技能伤害",
                "手动部署的英雄落地后，本波下一张技能包的直接伤害提高 20%。", B4RelicRoute.Reinforcement),
            ("田埂哨牌", "部署时击退敌人",
                "手动部署的英雄落地时，击退落点 30 范围内最多 2 名敌人，击退距离最多 16。成功击退时触发。", B4RelicRoute.Reinforcement),
            ("护苗箭扣", "白兔普攻附加眩晕",
                "狐狸在场时，白兔的普通攻击命中后，使仍存活的目标眩晕 0.4 秒。", B4RelicRoute.Reinforcement),
            ("余火瓦片", "延长燎原火阵",
                "每波首次释放的燎原火阵，点火时间延长 0.8 秒。", B4RelicRoute.Terrain),
            ("碎石路标", "击杀生成碎石区",
                "投石子击杀敌人时，在其位置生成半径为 22 的碎石区。碎石区持续 2 秒，使经过的敌人减速 25%。", B4RelicRoute.Terrain),
            ("交班旗", "留存技能附加眩晕",
                "上波保留的技能包会带有旗标。本波首次使用带旗标的技能包时，直接命中的敌人眩晕 0.35 秒。", B4RelicRoute.Basket),
            ("顺手签", "强化最早抽到的技能",
                "使用当前持有的卡包中最早抽到的一张时，若它是技能包，其直接伤害提高 15%。", B4RelicRoute.Basket),
            ("留援结", "留存援军抵挡伤害",
                "上波保留的英雄包会带有绳结。本波首次使用带绳结的英雄包时，该英雄抵消首次受到的最多 10 点伤害。", B4RelicRoute.Basket),
            ("换包签", "替换下一包",
                "下一包预览为横流或逐风时，可以将它替换为另一种。", B4RelicRoute.Basket),
            ("引流石", "延长水域持续时间",
                "每波首次生成的水系减速区，持续时间延长 1 秒。", B4RelicRoute.Terrain),
            ("挡潮板", "击退至岸边时眩晕",
                "风系技能将敌人击退至岸边并截停时，使其眩晕 0.5 秒。", B4RelicRoute.Terrain),
            ("裂地木楔", "延长地震眩晕",
                "地震造成的眩晕延长 0.4 秒。", B4RelicRoute.Terrain),
            ("先锋绶带", "首位援军技能就绪",
                "每波首位手动部署的英雄落地时，其职业技能立即就绪。", B4RelicRoute.Reinforcement),
            ("换岗绳", "重置友军技能冷却",
                "手动部署的英雄落地时，使落点 44 范围内最近一名职业技能仍在冷却的友军立即就绪。", B4RelicRoute.Reinforcement),
        };

        public static int Limit(B4Relic relic) => relic switch
        {
            B4Relic.BasketClasp or B4Relic.TideBell or B4Relic.ShoreBoard => 2,
            _ => 1,
        };

        public static bool PerBattle(B4Relic relic) => relic is B4Relic.BasketClasp or B4Relic.PackSwap;

        public static string RouteLabel(B4Relic relic) => All[(int)relic].Route switch
        {
            B4RelicRoute.Basket => "藤篮节奏",
            B4RelicRoute.Terrain => "路口控场",
            _ => "阵线接力",
        };
    }

    internal sealed partial class B4Preparation
    {
        private readonly List<B4Relic> relics = new List<B4Relic>(ProgressionRewardStages);
        private readonly Random relicRandom;
        private B4Relic[] relicOffers = Array.Empty<B4Relic>();
        private int relicClaimedStages;
        private static readonly B4Relic[] RelicStarters =
            { B4Relic.BasketClasp, B4Relic.Gravel, B4Relic.RelayHorn };

        public IReadOnlyList<B4Relic> Relics => relics;
        public IReadOnlyList<B4Relic> RelicOffers => relicOffers;
        public B4Relic? LastRelicReward { get; private set; }

        private void OfferRelics()
        {
            if (Round > ProgressionRewardStages || (relicClaimedStages & (1 << Round)) != 0) return;
            if (Round == 1)
            {
                relicOffers = (B4Relic[])RelicStarters.Clone();
                return;
            }

            var unowned = new List<B4Relic>(B4Relics.All.Length);
            for (int i = 0; i < B4Relics.All.Length; i++)
            {
                var relic = (B4Relic)i;
                if (relics.Contains(relic)) continue;
                if (Round == 2 && relic is B4Relic.TideBell or B4Relic.PackSwap) continue;
                unowned.Add(relic);
            }

            var starter = relics[0];
            var starterRoute = B4Relics.All[(int)starter].Route;
            var match = Round == 2
                ? TakeOffer(unowned, relic => StarterPartner(starter, relic))
                : TakeOffer(unowned, relic => relics.Exists(owned => WorksWith(owned, relic)),
                    relic => relics.Exists(owned => B4Relics.All[(int)owned].Route == B4Relics.All[(int)relic].Route));
            var crossRoute = TakeOffer(unowned,
                relic => Array.IndexOf(RelicStarters, relic) >= 0 && B4Relics.All[(int)relic].Route != starterRoute,
                relic => Independent(relic) && B4Relics.All[(int)relic].Route != starterRoute);
            var independent = TakeOffer(unowned, Independent);
            relicOffers = new[] { match, crossRoute, independent };
        }

        private B4Relic TakeOffer(List<B4Relic> available, Predicate<B4Relic> preferred,
            Predicate<B4Relic> backup = null)
        {
            var matches = available.FindAll(preferred);
            if (matches.Count == 0 && backup != null) matches = available.FindAll(backup);
            if (matches.Count == 0) matches = available;
            var selected = matches[relicRandom.Next(matches.Count)];
            available.Remove(selected);
            return selected;
        }

        private static bool StarterPartner(B4Relic starter, B4Relic relic) => starter switch
        {
            B4Relic.BasketClasp => relic is B4Relic.Handoff or B4Relic.QuickDraw,
            B4Relic.Gravel => relic == B4Relic.EmberTile,
            B4Relic.RelayHorn => relic is B4Relic.FieldWhistle or B4Relic.VanguardRibbon,
            _ => false,
        };

        private static bool WorksWith(B4Relic owned, B4Relic candidate) => owned switch
        {
            B4Relic.BasketClasp => candidate is B4Relic.Handoff or B4Relic.QuickDraw or B4Relic.PackSwap
                or B4Relic.TideBell or B4Relic.ShoreBoard or B4Relic.QuakeWedge,
            B4Relic.Gravel or B4Relic.EmberTile => candidate is B4Relic.Gravel or B4Relic.EmberTile
                or B4Relic.ChannelStone or B4Relic.Handoff,
            B4Relic.TideBell or B4Relic.ChannelStone or B4Relic.ShoreBoard => candidate is B4Relic.TideBell
                or B4Relic.ChannelStone or B4Relic.ShoreBoard or B4Relic.PackSwap,
            B4Relic.Handoff or B4Relic.QuickDraw => candidate is B4Relic.Handoff or B4Relic.QuickDraw
                or B4Relic.BasketClasp or B4Relic.RelayHorn,
            B4Relic.RelayHorn or B4Relic.FieldWhistle or B4Relic.VanguardRibbon or B4Relic.ReserveKnot
                or B4Relic.ReliefRope => candidate is B4Relic.RelayHorn or B4Relic.FieldWhistle
                or B4Relic.VanguardRibbon or B4Relic.ReserveKnot or B4Relic.ReliefRope,
            _ => false,
        };

        private static bool Independent(B4Relic relic) => relic is not
            (B4Relic.TideBell or B4Relic.PackSwap or B4Relic.ReliefRope);

        public bool TryClaimRelic(B4Relic relic)
        {
            if (!RewardClaimed || Array.IndexOf(relicOffers, relic) < 0) return false;
            relics.Add(relic);
            relicClaimedStages |= 1 << Round;
            LastRelicReward = relic;
            relicOffers = Array.Empty<B4Relic>();
            CheckpointChanged?.Invoke();
            return true;
        }
    }
}
