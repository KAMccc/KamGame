using System;
using System.Collections.Generic;

namespace Mosslight
{
    public enum PackKind { Ward, Hunt, Ember, Herbal, Alliance, Mistwatch }

    public sealed class PackOffer
    {
        public static IReadOnlyList<PackOffer> All { get; } = Array.AsReadOnly(new[]
        {
            new PackOffer(PackKind.Ward, "哨卫包", 3, 3, 1, null,
                (Role.Guard, 75), (Role.Ranger, 15), (Role.Medic, 10)),
            new PackOffer(PackKind.Hunt, "猎手包", 3, 3, 1, null,
                (Role.Ranger, 70), (Role.Guard, 20), (Role.Spark, 10)),
            new PackOffer(PackKind.Ember, "焰纹包", 4, 2, 1, null,
                (Role.Spark, 70), (Role.Ranger, 20), (Role.Medic, 10)),
            new PackOffer(PackKind.Herbal, "草药包", 4, 2, 1, null,
                (Role.Medic, 75), (Role.Guard, 20), (Role.Spark, 5)),
            new PackOffer(PackKind.Alliance, "联队盒", 7, 1, 2, TalentId.AllianceBox,
                (Role.Guard, 30), (Role.Ranger, 25), (Role.Spark, 25), (Role.Medic, 20)),
            new PackOffer(PackKind.Mistwatch, "雾巡包", 6, 1, 2, null,
                (Role.Monk, 35), (Role.Duelist, 35), (Role.Bannerman, 30)) { RequiredClears = 1 },
        });

        public PackKind Kind { get; }
        public string Name { get; }
        public int Cost { get; }
        public int Stock { get; }
        public int CardCount { get; }
        public TalentId? Talent { get; }
        public int RequiredClears { get; private set; }
        public IReadOnlyList<(Role Role, int Weight)> Pool { get; }
        public Role ArtRole => Pool[0].Role;

        private PackOffer(PackKind kind, string name, int cost, int stock, int cardCount, TalentId? talent,
            params (Role Role, int Weight)[] pool)
        {
            Kind = kind;
            Name = name;
            Cost = cost;
            Stock = stock;
            CardCount = cardCount;
            Talent = talent;
            Pool = Array.AsReadOnly(pool);
        }

        internal Role Draw(Random random, Role? excluded = null)
        {
            int total = 0;
            foreach (var card in Pool)
                if (card.Role != excluded) total += card.Weight;
            int roll = random.Next(total);
            foreach (var card in Pool)
            {
                if (card.Role == excluded) continue;
                roll -= card.Weight;
                if (roll < 0) return card.Role;
            }
            return Pool[Pool.Count - 1].Role;
        }
    }
}
