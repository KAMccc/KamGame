using System;
using System.Collections.Generic;

namespace Mosslight
{
    public enum BattleStage { MarshPost, MistPass, RootAltar, SiltCrossing, HollowFen, Ironbank, TwinGates, DeepRoot }

    public sealed class StageDefinition
    {
        public string Name { get; }
        public string Hint { get; }
        public int WaveCount => Arrivals[Arrivals.Length - 1].Number;
        internal float HealthScale { get; }
        internal float DamageScale { get; }
        internal float BossHealth { get; }
        internal float BossDamage { get; }
        internal int HeavyDropInterval { get; }
        internal int RecurringLightDropInterval { get; }
        internal int BeaconRaidFromWave { get; }
        internal (float At, int Number, int Gate, Enemy[] Enemies)[] Arrivals { get; }
        internal (int Gate, Enemy[] Enemies)[] Reinforcements { get; }

        internal StageDefinition(string name, string hint, float healthScale, float damageScale, float bossHealth, float bossDamage,
            (float At, int Number, int Gate, Enemy[] Enemies)[] arrivals, (int Gate, Enemy[] Enemies)[] reinforcements = null,
            int heavyDropInterval = 2, int recurringLightDropInterval = 6, int beaconRaidFromWave = int.MaxValue)
        {
            Name = name;
            Hint = hint;
            HealthScale = healthScale;
            DamageScale = damageScale;
            BossHealth = bossHealth;
            BossDamage = bossDamage;
            Arrivals = arrivals;
            HeavyDropInterval = heavyDropInterval;
            RecurringLightDropInterval = recurringLightDropInterval;
            BeaconRaidFromWave = beaconRaidFromWave;
            Reinforcements = reinforcements ?? Array.Empty<(int, Enemy[])>();
        }
    }

    public sealed partial class BattleRun
    {
        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] MarshArrivals =
        {
            (2.6f, 1, 0, new[] { Enemy.Grub }),
            (5, 1, 0, new[] { Enemy.Grub, Enemy.Grub }),
            (7.4f, 1, 2, new[] { Enemy.Grub }),
            (10, 2, 2, new[] { Enemy.Grub, Enemy.Grub, Enemy.Grub }),
            (11.2f, 2, 3, new[] { Enemy.Spitter, Enemy.Spitter }),
            (13.4f, 2, 2, new[] { Enemy.Grub }),
            (17, 3, 1, new[] { Enemy.Grub, Enemy.Grub }),
            (20.8f, 3, 1, new[] { Enemy.Brute }),
            (22.4f, 3, 3, new[] { Enemy.Brute, Enemy.Grub }),
            (24.2f, 3, 2, new[] { Enemy.Spitter, Enemy.Grub, Enemy.Grub }),
            (29, 4, 0, new[] { Enemy.Grub, Enemy.Brute, Enemy.Grub, Enemy.Grub }),
            (30.1f, 4, 3, new[] { Enemy.Spitter, Enemy.Spitter }),
            (31, 4, 2, new[] { Enemy.Brute, Enemy.Spitter }),
            (36, 5, 1, new[] { Enemy.Brute, Enemy.Spitter }),
            (40, 5, 2, new[] { Enemy.Warden, Enemy.Grub, Enemy.Grub }),
            (41.8f, 5, 3, new[] { Enemy.Brute, Enemy.Spitter, Enemy.Grub }),
            (43.5f, 5, 2, new[] { Enemy.Brute, Enemy.Spitter }),
        };
        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] PassArrivals =
        {
            (2.6f, 1, 0, new[] { Enemy.Grub }),
            (5.1f, 1, 2, new[] { Enemy.Grub, Enemy.Grub }),
            (7.4f, 1, 0, new[] { Enemy.Grub }),
            (10.2f, 2, 3, new[] { Enemy.Grub, Enemy.Wardkeeper, Enemy.Grub }),
            (14.3f, 2, 0, new[] { Enemy.Mote, Enemy.Grub }),
            (17, 3, 0, new[] { Enemy.Worm, Enemy.Grub, Enemy.Grub }),
            (20, 3, 2, new[] { Enemy.Turtle, Enemy.Grub }),
            (22.4f, 3, 3, new[] { Enemy.Spitter, Enemy.Grub }),
            (26.8f, 4, 1, new[] { Enemy.Grub, Enemy.Wardkeeper, Enemy.Grub }),
            (29, 4, 3, new[] { Enemy.Spitter, Enemy.Wardkeeper, Enemy.Grub }),
            (31.5f, 4, 2, new[] { Enemy.Brute, Enemy.Spitter }),
            (35.7f, 5, 1, new[] { Enemy.Brute, Enemy.Grub }),
            (38.4f, 5, 0, new[] { Enemy.Grub, Enemy.Wardkeeper, Enemy.Grub }),
            (41.2f, 5, 2, new[] { Enemy.Warden, Enemy.Grub, Enemy.Grub }),
            (43.4f, 5, 3, new[] { Enemy.Brute, Enemy.Mote }),
            (46.5f, 5, 2, new[] { Enemy.Brute, Enemy.Spitter }),
        };
        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] AltarArrivals =
        {
            (2.6f, 1, 0, new[] { Enemy.Grub }),
            (5.1f, 1, 0, new[] { Enemy.Grub, Enemy.Grub }),
            (7.4f, 1, 2, new[] { Enemy.Grub }),
            (10.3f, 2, 3, new[] { Enemy.Grub, Enemy.Wardkeeper, Enemy.Grub }),
            (12.8f, 2, 0, new[] { Enemy.Worm, Enemy.Mote, Enemy.Grub }),
            (17.0f, 3, 2, new[] { Enemy.Grub, Enemy.Grub, Enemy.Grub }),
            (20.4f, 3, 3, new[] { Enemy.Turtle, Enemy.Worm }),
            (23.0f, 3, 0, new[] { Enemy.Brute, Enemy.Spitter, Enemy.Grub }),
            (28.2f, 4, 1, new[] { Enemy.Grub, Enemy.Wardkeeper, Enemy.Grub }),
            (30.3f, 4, 2, new[] { Enemy.Turtle, Enemy.Grub, Enemy.Mote }),
            (32.6f, 4, 0, new[] { Enemy.Spitter, Enemy.Grub }),
            (36.2f, 5, 1, new[] { Enemy.Brute, Enemy.Grub }),
            (39.6f, 5, 2, new[] { Enemy.Warden, Enemy.Grub }),
            (43.4f, 5, 0, new[] { Enemy.Brute, Enemy.Spitter }),
            (46.2f, 5, 2, new[] { Enemy.Spitter, Enemy.Grub }),
        };

        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] SiltCrossingArrivals =
        {
            (2.5f, 1, 0, new[] { Enemy.Worm, Enemy.Grub, Enemy.Grub }),
            (5.2f, 1, 2, new[] { Enemy.Grub, Enemy.Grub }),
            (10f, 2, 3, new[] { Enemy.Worm, Enemy.Grub, Enemy.Grub }),
            (12.8f, 2, 0, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Worm }),
            (16.5f, 3, 1, new[] { Enemy.Turtle, Enemy.Grub, Enemy.Grub }),
            (19.5f, 3, 2, new[] { Enemy.Worm, Enemy.Worm, Enemy.Grub }),
            (22f, 3, 0, new[] { Enemy.Spitter, Enemy.Wardkeeper }),
            (26.5f, 4, 0, new[] { Enemy.Turtle, Enemy.Grub }),
            (28.4f, 4, 2, new[] { Enemy.Worm, Enemy.Grub, Enemy.Wardkeeper }),
            (31.7f, 4, 3, new[] { Enemy.Mote, Enemy.Brute, Enemy.Grub }),
            (35.6f, 5, 1, new[] { Enemy.Brute, Enemy.Grub, Enemy.Grub }),
            (38.7f, 5, 3, new[] { Enemy.Warden, Enemy.Mote, Enemy.Grub, Enemy.Worm }),
            (41.2f, 5, 3, new[] { Enemy.Worm, Enemy.Worm, Enemy.Spitter }),
            (44.4f, 5, 0, new[] { Enemy.Turtle, Enemy.Grub }),
        };

        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] HollowFenArrivals =
        {
            (2.4f, 1, 2, new[] { Enemy.Grub, Enemy.Grub, Enemy.Mote }),
            (5.3f, 1, 0, new[] { Enemy.Grub, Enemy.Worm }),
            (9.4f, 2, 0, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Grub }),
            (11.8f, 2, 2, new[] { Enemy.Mote, Enemy.Mote, Enemy.Spitter }),
            (14f, 2, 3, new[] { Enemy.Worm, Enemy.Grub }),
            (17f, 3, 1, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Grub }),
            (19.8f, 3, 3, new[] { Enemy.Spitter, Enemy.Grub, Enemy.Wardkeeper }),
            (22.1f, 3, 2, new[] { Enemy.Mote, Enemy.Worm, Enemy.Mote }),
            (26.1f, 4, 3, new[] { Enemy.Brute, Enemy.Mote, Enemy.Spitter }),
            (27.8f, 4, 2, new[] { Enemy.Mote, Enemy.Mote, Enemy.Grub }),
            (30.5f, 4, 1, new[] { Enemy.Worm, Enemy.Mote, Enemy.Wardkeeper }),
            (35.4f, 5, 1, new[] { Enemy.Brute, Enemy.Spitter, Enemy.Grub, Enemy.Mote }),
            (38.1f, 5, 3, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Worm }),
            (39.7f, 5, 1, new[] { Enemy.Warden, Enemy.Mote, Enemy.Wardkeeper }),
            (43f, 5, 0, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Spitter }),
        };

        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] IronbankArrivals =
        {
            (2.4f, 1, 0, new[] { Enemy.Grub, Enemy.Grub, Enemy.Worm }),
            (5.4f, 1, 1, new[] { Enemy.Turtle, Enemy.Worm }),
            (9.3f, 2, 1, new[] { Enemy.Turtle, Enemy.Grub, Enemy.Wardkeeper }),
            (12.1f, 2, 3, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Grub }),
            (14.6f, 2, 0, new[] { Enemy.Worm, Enemy.Grub }),
            (17.5f, 3, 2, new[] { Enemy.Turtle, Enemy.Brute, Enemy.Grub }),
            (20f, 3, 0, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Wardkeeper }),
            (22.8f, 3, 3, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Wardkeeper }),
            (26.6f, 4, 1, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Wardkeeper }),
            (28.9f, 4, 3, new[] { Enemy.Brute, Enemy.Mote, Enemy.Grub }),
            (31.1f, 4, 2, new[] { Enemy.Brute, Enemy.Worm, Enemy.Spitter }),
            (35.2f, 5, 1, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Grub }),
            (37.8f, 5, 3, new[] { Enemy.Turtle, Enemy.Wardkeeper, Enemy.Grub }),
            (40.1f, 5, 3, new[] { Enemy.Warden, Enemy.Worm, Enemy.Grub }),
            (42.5f, 5, 0, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Spitter }),
            (45.7f, 5, 2, new[] { Enemy.Worm, Enemy.Spitter }),
        };

        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] TwinGatesArrivals =
        {
            (2.2f, 1, 0, new[] { Enemy.Worm, Enemy.Grub, Enemy.Grub }),
            (4.3f, 1, 2, new[] { Enemy.Grub, Enemy.Worm, Enemy.Grub }),
            (8.8f, 2, 3, new[] { Enemy.Mote, Enemy.Grub, Enemy.Spitter }),
            (10.8f, 2, 1, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Grub }),
            (13.2f, 2, 2, new[] { Enemy.Worm, Enemy.Wardkeeper }),
            (17f, 3, 0, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Grub }),
            (17.9f, 3, 2, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Grub }),
            (20.7f, 3, 3, new[] { Enemy.Mote, Enemy.Spitter, Enemy.Wardkeeper }),
            (23.1f, 3, 1, new[] { Enemy.Grub, Enemy.Worm }),
            (26.4f, 4, 1, new[] { Enemy.Brute, Enemy.Wardkeeper, Enemy.Grub }),
            (27.3f, 4, 3, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Spitter }),
            (30.6f, 4, 2, new[] { Enemy.Brute, Enemy.Mote, Enemy.Grub }),
            (35f, 5, 1, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Spitter }),
            (36.2f, 5, 3, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Grub }),
            (39.5f, 5, 3, new[] { Enemy.Warden, Enemy.Wardkeeper, Enemy.Grub }),
            (41.1f, 5, 2, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Spitter }),
            (44.1f, 5, 3, new[] { Enemy.Mote, Enemy.Grub, Enemy.Spitter }),
        };

        private static readonly (float At, int Number, int Gate, Enemy[] Enemies)[] DeepRootArrivals =
        {
            (2.2f, 1, 0, new[] { Enemy.Worm, Enemy.Grub, Enemy.Grub }),
            (4.4f, 1, 2, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Grub }),
            (8.5f, 2, 1, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Grub }),
            (10.4f, 2, 3, new[] { Enemy.Mote, Enemy.Wardkeeper, Enemy.Grub }),
            (13.1f, 2, 0, new[] { Enemy.Mote, Enemy.Spitter }),
            (16.4f, 3, 2, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Grub, Enemy.Spitter }),
            (18.5f, 3, 0, new[] { Enemy.Brute, Enemy.Worm, Enemy.Worm }),
            (21.7f, 3, 3, new[] { Enemy.Turtle, Enemy.Wardkeeper, Enemy.Grub }),
            (25f, 4, 1, new[] { Enemy.Brute, Enemy.Mote, Enemy.Grub }),
            (26.4f, 4, 3, new[] { Enemy.Turtle, Enemy.Worm, Enemy.Grub, Enemy.Spitter }),
            (29.1f, 4, 2, new[] { Enemy.Worm, Enemy.Mote, Enemy.Wardkeeper }),
            (34f, 5, 2, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Grub }),
            (35.6f, 5, 0, new[] { Enemy.Turtle, Enemy.Wardkeeper, Enemy.Grub }),
            (38.3f, 5, 3, new[] { Enemy.Mote, Enemy.Worm, Enemy.Grub, Enemy.Spitter }),
            (44f, 6, 2, new[] { Enemy.Brute, Enemy.Turtle, Enemy.Grub }),
            (45.3f, 6, 3, new[] { Enemy.Turtle, Enemy.Mote, Enemy.Grub }),
            (48.6f, 6, 2, new[] { Enemy.Warden, Enemy.Mote, Enemy.Wardkeeper }),
            (50.7f, 6, 0, new[] { Enemy.Mote, Enemy.Worm, Enemy.Spitter }),
            (54.1f, 6, 3, new[] { Enemy.Brute, Enemy.Mote, Enemy.Spitter }),
        };

        private static readonly (int Gate, Enemy[] Enemies)[] AltarReinforcements =
        {
            (1, new[] { Enemy.Grub, Enemy.Mote }),
            (3, new[] { Enemy.Worm, Enemy.Wardkeeper }),
        };

        private static readonly (int Gate, Enemy[] Enemies)[] DeepRootReinforcements =
        {
            (1, new[] { Enemy.Turtle, Enemy.Wardkeeper, Enemy.Grub }),
            (3, new[] { Enemy.Worm, Enemy.Mote, Enemy.Worm }),
        };

        public static IReadOnlyList<StageDefinition> Stages { get; } = Array.AsReadOnly(new[]
        {
            new StageDefinition("苔沼哨站", "守住信标，及时打开战场掉落包", 1, 1, 390, 21, MarshArrivals),
            new StageDefinition("雾脊隘口", "击倒护阵怪，解除它给小怪套上的护盾", 1.05f, 1.04f, 350, 18, PassArrivals),
            new StageDefinition("根心祭坛", "首领半血时会从两侧召来援军", 1.12f, 1.08f, 370, 18, AltarArrivals, AltarReinforcements),
            new StageDefinition("沉泥渡口", "泥环蚴会抢攻落地卡包，尽早开包", 1.39f, 1.31f, 400, 18, SiltCrossingArrivals,
                heavyDropInterval: 4, recurringLightDropInterval: 12, beaconRaidFromWave: 4),
            new StageDefinition("空壳浅滩", "浮灵会拖慢英雄，优先点掉为它们套盾的护阵怪", 1.56f, 1.45f, 411, 18, HollowFenArrivals,
                heavyDropInterval: 5, recurringLightDropInterval: 14, beaconRaidFromWave: 4),
            new StageDefinition("淤铁堤岸", "重甲龟与护阵怪结队，鹭刃客可穿甲", 1.66f, 1.52f, 424, 18, IronbankArrivals,
                heavyDropInterval: 5, recurringLightDropInterval: 13, beaconRaidFromWave: 4),
            new StageDefinition("雾潮双关", "两路几乎同时来敌，留意两侧预警", 1.69f, 1.54f, 435, 18, TwinGatesArrivals, AltarReinforcements,
                heavyDropInterval: 4, recurringLightDropInterval: 8, beaconRaidFromWave: 4),
            new StageDefinition("沼根深庭", "六波混编攻势，首领半血会召来重甲援军", 1.77f, 1.59f, 447, 18, DeepRootArrivals, DeepRootReinforcements,
                heavyDropInterval: 4, recurringLightDropInterval: 8, beaconRaidFromWave: 4),
        });
    }
}
