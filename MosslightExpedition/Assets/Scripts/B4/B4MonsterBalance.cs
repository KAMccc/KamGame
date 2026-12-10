using System;
using System.Globalization;
using System.IO;

namespace Mosslight.B4
{
    internal sealed class B4MonsterBalance
    {
        private const int MonsterCount = (int)Role.RootKing - (int)Role.Sprout + 1;
        private readonly (double Health, double Attack)[,] values =
            new (double Health, double Attack)[B4Preparation.StageCount, MonsterCount];

        public static B4MonsterBalance Default { get; } = LoadDefault();

        public int ScaleHealth(int stage, Role role, int health) => B4Damage.MonsterStat(health, values[stage - 1, Index(role)].Health);
        public int ScaleAttack(int stage, Role role, int attack) => B4Damage.MonsterStat(attack, values[stage - 1, Index(role)].Attack);

        public static B4MonsterBalance Read(string csv)
        {
            using var reader = new StringReader(csv);
            if (reader.ReadLine()?.Trim() != "stage,monster,health,attack")
                throw new FormatException("Expected B4 monster balance columns: stage,monster,health,attack.");

            var balance = new B4MonsterBalance();
            int entries = 0;
            int lineNumber = 1;
            for (string line = reader.ReadLine(); line != null; line = reader.ReadLine())
            {
                lineNumber++;
                if (string.IsNullOrWhiteSpace(line)) continue;
                string[] columns = line.Split(',');
                if (columns.Length != 4 ||
                    !int.TryParse(columns[0], NumberStyles.Integer, CultureInfo.InvariantCulture, out int stage) ||
                    stage < 1 || stage > B4Preparation.StageCount ||
                    !Enum.TryParse(columns[1].Trim(), out Role role) || Index(role) < 0 || Index(role) >= MonsterCount ||
                    !TryMultiplier(columns[2], out double health) || !TryMultiplier(columns[3], out double attack) ||
                    balance.values[stage - 1, Index(role)].Health != 0)
                    throw new FormatException($"Invalid or duplicate B4 monster balance row at line {lineNumber}.");

                balance.values[stage - 1, Index(role)] = (health, attack);
                entries++;
            }
            if (entries != B4Preparation.StageCount * MonsterCount)
                throw new FormatException("Each B4 stage needs a balance row for every monster.");
            return balance;
        }

        private static int Index(Role role) => (int)role - (int)Role.Sprout;

        private static bool TryMultiplier(string field, out double result) =>
            double.TryParse(field, NumberStyles.Float, CultureInfo.InvariantCulture, out result) &&
            result > 0 && !double.IsInfinity(result);

        private static B4MonsterBalance LoadDefault()
        {
#if UNITY_5_3_OR_NEWER
            var asset = UnityEngine.Resources.Load<UnityEngine.TextAsset>("B4MonsterBalance");
            if (asset == null) throw new InvalidOperationException("Missing B4MonsterBalance.csv in Resources.");
            return Read(asset.text);
#else
            using var stream = typeof(B4MonsterBalance).Assembly.GetManifestResourceStream("B4MonsterBalance.csv");
            using var reader = new StreamReader(stream ?? throw new InvalidOperationException("Missing embedded monster balance CSV."));
            return Read(reader.ReadToEnd());
#endif
        }
    }
}

