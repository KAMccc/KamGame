using System;

namespace Mosslight.B4
{
    internal static class B4Damage
    {
        public static int Direct(int baseValue, int bonusPercent = 0, int flatBonus = 0) =>
            Round((baseValue + (double)flatBonus) * (100d + bonusPercent) / 100d);

        public static int MonsterStat(int baseValue, double multiplier) =>
            Math.Max(1, Round(baseValue * multiplier));

        public static int Guarded(int damage) => (int)((damage + 3L) / 4);

        private static int Round(double value) =>
            (int)Math.Clamp(Math.Round(value, MidpointRounding.AwayFromZero), 0, int.MaxValue);
    }
}
