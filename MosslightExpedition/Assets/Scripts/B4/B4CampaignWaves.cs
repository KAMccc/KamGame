using System;
using System.Globalization;
using System.IO;

namespace Mosslight.B4
{
    internal static class B4CampaignWaves
    {
        internal readonly struct WavePlan
        {
            public readonly Role SmallA, SmallB, Elite;
            public readonly bool FlankGroups;
            public readonly int CountA, CountB, EliteCount, BossCount;
            public readonly float Interval, EliteDelay, BossDelay, Rest;

            public WavePlan(Role smallA, int countA, Role smallB, int countB, Role elite,
                int eliteCount, int bossCount, float interval, float eliteDelay, float bossDelay, float rest, bool flankGroups)
            {
                SmallA = smallA; CountA = countA;
                SmallB = smallB; CountB = countB;
                Elite = elite; EliteCount = eliteCount; BossCount = bossCount;
                Interval = interval; EliteDelay = eliteDelay; BossDelay = bossDelay; Rest = rest;
                FlankGroups = flankGroups;
            }

            public int SmallCount => CountA + CountB;
            public int Total => SmallCount + EliteCount + BossCount;

            public Role RoleAt(int index)
            {
                if (index >= SmallCount + EliteCount) return Role.RootKing;
                if (index >= SmallCount) return Elite;
                // Spread the two small-monster types across the formation, keeping A on the opening slot.
                return (index * CountA + SmallCount - 1) / SmallCount
                    != ((index + 1) * CountA + SmallCount - 1) / SmallCount ? SmallA : SmallB;
            }
        }

        private static readonly WavePlan[,] Plans = Load();
        public static WavePlan Get(int stage, int wave) => Plans[stage - 1, wave - 1];

        private static WavePlan[,] Load()
        {
            const string resource = "B4CampaignWaves";
#if UNITY_5_3_OR_NEWER
            var asset = UnityEngine.Resources.Load<UnityEngine.TextAsset>(resource);
            if (asset == null) throw new InvalidOperationException($"Missing {resource}.csv in Resources.");
            using var reader = new StringReader(asset.text);
#else
            using var stream = typeof(B4CampaignWaves).Assembly.GetManifestResourceStream(resource + ".csv");
            using var reader = new StreamReader(stream ?? throw new InvalidOperationException($"Missing embedded {resource}.csv."));
#endif
            if (reader.ReadLine() != "stage,wave,small_A,count_A,small_B,count_B,elite,elite_count,boss_count,spawn_seconds,elite_delay_seconds,boss_delay_seconds,rest_seconds,formation")
                throw new FormatException($"Unexpected {resource}.csv header.");

            var result = new WavePlan[B4Preparation.StageCount, B4Battle.WaveCount];
            int rows = 0, lineNumber = 1;
            for (string line = reader.ReadLine(); line != null; line = reader.ReadLine())
            {
                lineNumber++;
                if (string.IsNullOrWhiteSpace(line)) continue;
                var cells = line.Split(',');
                if (cells.Length != 14 ||
                    !ReadCount(cells[0], out int stage) || stage < 1 || stage > B4Preparation.StageCount ||
                    !ReadCount(cells[1], out int wave) || wave < 1 || wave > B4Battle.WaveCount ||
                    result[stage - 1, wave - 1].Total != 0 ||
                    !Enum.TryParse(cells[2], out Role smallA) || !B4Battle.IsSmallMonster(smallA) ||
                    !ReadCount(cells[3], out int countA) || countA < 1 ||
                    !Enum.TryParse(cells[4], out Role smallB) || !B4Battle.IsSmallMonster(smallB) || smallA == smallB ||
                    !ReadCount(cells[5], out int countB) || countB < 1 ||
                    !Enum.TryParse(cells[6], out Role elite) || elite is not (Role.BarkBeetle or Role.PlowBeast or Role.ThornWasp) ||
                    !ReadCount(cells[7], out int eliteCount) || eliteCount != (wave == 10 ? 2 : wave is 3 or 7 ? 1 : 0) ||
                    !ReadCount(cells[8], out int bossCount) || bossCount != (stage == B4Preparation.StageCount && wave == B4Battle.WaveCount ? 1 : 0) ||
                    !ReadSeconds(cells[9], out float interval) || interval <= 0 ||
                    !ReadSeconds(cells[10], out float eliteDelay) || (eliteCount > 0 && eliteDelay <= 0) ||
                    !ReadSeconds(cells[11], out float bossDelay) || (bossCount > 0 && bossDelay <= 0) ||
                    !ReadSeconds(cells[12], out float rest) || cells[13] is not ("spread" or "flanks"))
                    throw new FormatException($"Invalid or duplicate {resource}.csv row {lineNumber}.");

                result[stage - 1, wave - 1] = new WavePlan(smallA, countA, smallB, countB, elite,
                    eliteCount, bossCount, interval, eliteDelay, bossDelay, rest, flankGroups: cells[13] == "flanks");
                rows++;
            }
            if (rows != result.Length)
                throw new FormatException($"{resource}.csv needs one row for every stage and wave.");
            for (int stage = 0; stage < B4Preparation.StageCount; stage++)
            {
                var first = result[stage, 0];
                for (int wave = 1; wave < B4Battle.WaveCount; wave++)
                {
                    var plan = result[stage, wave];
                    if (plan.SmallA != first.SmallA || plan.SmallB != first.SmallB || plan.Elite != first.Elite)
                        throw new FormatException($"{resource}.csv must use the same roster throughout stage {stage + 1}.");
                }
            }
            return result;
        }

        private static bool ReadCount(string field, out int value) =>
            int.TryParse(field, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value <= 100;
        private static bool ReadSeconds(string field, out float value) =>
            float.TryParse(field, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out value)
            && !float.IsInfinity(value) && value >= 0;
    }
}

