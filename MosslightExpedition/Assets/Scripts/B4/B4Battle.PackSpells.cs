using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal enum B4Pack { Fox, Badger, Owl, Rabbit, Sheep, Pebble, Fire, Water, Earth, Wind }

    internal readonly struct B4SpellAim
    {
        public const float FireRadius = 38, EarthRadius = 56, EarthInnerRadius = 25;
        public const float WaterWidth = 88, WaterDepth = 50, WindLength = 144, WindWidth = 26;
        public readonly B4Pack Pack;
        public readonly Vector2 Point, Forward;
        public readonly B4Unit Target;
        public Vector2 Across => new Vector2(-Forward.Y, Forward.X);

        public B4SpellAim(B4Pack pack, Vector2 point, Vector2 forward, B4Unit target = null)
        {
            Pack = pack;
            Point = point;
            Forward = forward;
            Target = target;
        }

        public bool Hits(B4Unit unit) => !unit.Allied && unit.Health > 0 &&
            (Pack == B4Pack.Pebble ? unit == Target : Contains(unit.Position));

        private bool Contains(Vector2 point)
        {
            var offset = point - Point;
            float distance = offset.LengthSquared();
            switch (Pack)
            {
                case B4Pack.Fire: return distance <= FireRadius * FireRadius;
                case B4Pack.Earth: return distance >= EarthInnerRadius * EarthInnerRadius && distance <= EarthRadius * EarthRadius;
                case B4Pack.Water: return Math.Abs(Vector2.Dot(offset, Across)) <= WaterWidth / 2 &&
                    Math.Abs(Vector2.Dot(offset, Forward)) <= WaterDepth / 2;
                case B4Pack.Wind:
                    float along = Vector2.Dot(offset, Forward);
                    return along >= 0 && along <= WindLength && Math.Abs(Vector2.Dot(offset, Across)) <= WindWidth / 2;
                default: return false;
            }
        }
    }

    internal sealed class B4PackSpell
    {
        public const float EarthWarning = .34f, WaterDuration = 2;
        public readonly B4SpellAim Aim;
        public float Age;
        public int Pulses;
        public float Duration => Aim.Pack switch
        {
            B4Pack.Fire => 2.3f,
            B4Pack.Water => WaterDuration,
            B4Pack.Earth => .95f,
            B4Pack.Wind => .55f,
            _ => .36f
        };

        public B4PackSpell(B4SpellAim aim) { Aim = aim; }
    }

    internal sealed partial class B4Battle
    {
        private readonly List<B4PackSpell> packSpells = new List<B4PackSpell>();
        public IReadOnlyList<B4PackSpell> PackSpells => packSpells;

        public static bool IsSpell(B4Pack pack) => pack >= B4Pack.Pebble;

        public B4SpellAim? AimSpell(B4Pack pack, Vector2 requested)
        {
            if (!IsSpell(pack) || !OnClearGround(requested)) return null;
            if (pack == B4Pack.Pebble)
            {
                var target = NearestSpellTarget(requested, 23, true);
                return target == null ? (B4SpellAim?)null : new B4SpellAim(pack, target.Position, Vector2.Zero, target);
            }
            var nearest = Vector2.DistanceSquared(requested, Beacon) <= .01f ? NearestSpellTarget(Beacon) : null;
            return SpellArea(pack, requested, nearest);
        }

        private static B4SpellAim SpellArea(B4Pack pack, Vector2 point, B4Unit nearest)
        {
            var fallback = nearest == null ? -Vector2.UnitY : Direction(Beacon, nearest.Position, -Vector2.UnitY);
            return new B4SpellAim(pack, point, Direction(Beacon, point, fallback));
        }

        private B4Unit NearestSpellTarget(Vector2 point, float range = float.MaxValue, bool atBody = false)
        {
            B4Unit best = null;
            float bestDistance = range * range;
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0 || !OnClearGround(enemy.Position)) continue;
                var position = atBody ? enemy.Position - new Vector2(0, 7) : enemy.Position;
                float distance = Vector2.DistanceSquared(point, position);
                if (distance >= bestDistance) continue;
                best = enemy;
                bestDistance = distance;
            }
            return best;
        }

        private B4SpellAim? AutoAimSpell(B4Pack pack)
        {
            var nearest = NearestSpellTarget(Beacon);
            if (nearest == null) return null;
            if (pack == B4Pack.Pebble) return new B4SpellAim(pack, nearest.Position, Vector2.Zero, nearest);

            B4SpellAim? best = null;
            int bestCount = 0;
            float bestThreat = float.PositiveInfinity, bestCloseness = float.PositiveInfinity;

            void Score(Vector2 point)
            {
                if (!OnClearGround(point)) return;
                var aim = SpellArea(pack, point, nearest);
                var center = pack == B4Pack.Wind ? aim.Point + aim.Forward * (B4SpellAim.WindLength / 2) : aim.Point;
                int count = 0;
                float threat = float.PositiveInfinity, closeness = 0;
                foreach (var enemy in units)
                {
                    if (!aim.Hits(enemy)) continue;
                    count++;
                    threat = Math.Min(threat, Vector2.DistanceSquared(Beacon, enemy.Position));
                    closeness += Vector2.DistanceSquared(center, enemy.Position);
                }
                if (count == 0 || count < bestCount || (count == bestCount &&
                    (threat > bestThreat || (threat == bestThreat && closeness >= bestCloseness)))) return;
                best = aim;
                bestCount = count;
                bestThreat = threat;
                bestCloseness = closeness;
            }

            Score(Beacon);
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0) continue;
                Score(enemy.Position);
                Vector2 outward = Direction(Beacon, enemy.Position, Vector2.UnitX);
                if (pack == B4Pack.Wind) Score(enemy.Position - outward * 12);
                if (pack == B4Pack.Earth) Score(enemy.Position - outward * B4SpellAim.FireRadius);
            }
            // Only sample the arena on a tap. Dragging and rendering run the exact shape test at one point.
            for (int y = 139; y <= 508; y += 7)
                for (int x = 31; x <= 329; x += 7)
                    Score(new Vector2(x, y));
            return best;
        }

        private void CastPackSpell(B4SpellAim aim)
        {
            var spell = new B4PackSpell(aim);
            packSpells.Add(spell);
            if (aim.Pack != B4Pack.Earth) PulsePackSpell(spell);
        }

        private void AdvancePackSpells(float dt, bool resolve)
        {
            for (int i = 0; i < packSpells.Count;)
            {
                var spell = packSpells[i];
                spell.Age += dt;
                if (resolve && spell.Aim.Pack == B4Pack.Fire)
                {
                    while (spell.Pulses < 3 && spell.Age + .00001f >= spell.Pulses) PulsePackSpell(spell);
                }
                if (resolve && spell.Aim.Pack == B4Pack.Earth && spell.Pulses == 0 && spell.Age >= B4PackSpell.EarthWarning)
                    PulsePackSpell(spell);
                if (spell.Age >= spell.Duration) packSpells.RemoveAt(i);
                else i++;
            }
        }

        private void PulsePackSpell(B4PackSpell spell)
        {
            var aim = spell.Aim;
            spell.Pulses++;
            int damage = aim.Pack switch
            {
                B4Pack.Pebble => 22,
                B4Pack.Fire => 8,
                B4Pack.Water => 10,
                B4Pack.Earth => 28,
                _ => 16
            };
            foreach (var enemy in units)
            {
                if (!aim.Hits(enemy)) continue;
                Hurt(enemy, damage);
                if (enemy.Health <= 0) continue;
                if (aim.Pack == B4Pack.Earth)
                {
                    enemy.Stun = Math.Max(enemy.Stun, .8f);
                    enemy.Windup = 0;
                    enemy.Target = null;
                }
                if (aim.Pack == B4Pack.Wind) PushOnGround(enemy, aim.Forward);
            }
        }

        private static void PushOnGround(B4Unit enemy, Vector2 direction)
        {
            const float maxPush = 32;
            if (OnClearGround(enemy.Position + direction * maxPush))
            {
                enemy.Position += direction * maxPush;
                return;
            }
            float inside = 0, outside = maxPush;
            for (int i = 0; i < 7; i++)
            {
                float mid = (inside + outside) / 2;
                if (OnClearGround(enemy.Position + direction * mid)) inside = mid;
                else outside = mid;
            }
            enemy.Position += direction * inside;
        }

        private bool InWaterSpell(B4Unit unit)
        {
            foreach (var spell in packSpells)
                if (spell.Aim.Pack == B4Pack.Water && spell.Aim.Hits(unit)) return true;
            return false;
        }
    }
}
