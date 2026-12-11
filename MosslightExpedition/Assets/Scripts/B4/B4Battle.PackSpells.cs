using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal enum B4Pack
    {
        Fox, Badger, Owl, Rabbit, Sheep, Pebble, Fire, Water, Earth, Wind, Fireball, Undertow, Cyclone,
        BasicHero, UpgradeHero, PatrolHero
    }

    internal readonly struct B4SpellAim
    {
        public const float PebbleReach = 28, FireRadius = 54, FireballRadius = 28, EarthRadius = 66;
        public const float WaterWidth = 104, WaterDepth = 62, WindLength = 156, WindWidth = 38;
        public const float UndertowWidth = 156, UndertowDepth = 86, CycloneLength = 204, CycloneWidth = 140;
        public readonly B4Pack Pack;
        public readonly Vector2 Point, Forward;
        public readonly B4Unit Target;
        public readonly bool Boosted;
        public float EarthSize => EarthRadius + (Boosted ? 10 : 0);
        public float WindSize => WindWidth + (Boosted ? 6 : 0);
        public float FireSize => FireRadius + (Boosted ? 8 : 0);
        public float WaveWidth => Pack == B4Pack.Undertow ? UndertowWidth : WaterWidth;
        public float WaveDepth => Pack == B4Pack.Undertow ? UndertowDepth : WaterDepth;
        public float WindReach => Pack == B4Pack.Cyclone ? CycloneLength : WindLength;
        public float WindSpan => Pack == B4Pack.Cyclone ? CycloneWidth + (Boosted ? 18 : 0) : WindSize;
        public int WindLanes => Pack == B4Pack.Cyclone ? 3 : 1;
        public Vector2 Across => new Vector2(-Forward.Y, Forward.X);

        public B4SpellAim(B4Pack pack, Vector2 point, Vector2 forward, B4Unit target = null, bool boosted = false)
        {
            Pack = pack;
            Point = point;
            Forward = forward;
            Target = target;
            Boosted = boosted;
        }

        public bool Hits(B4Unit unit) => !unit.Allied && unit.Health > 0 &&
            (Pack == B4Pack.Pebble ? unit == Target : Contains(unit.Position));

        public float DepthAt(Vector2 point) => Vector2.Dot(point - Point, Forward);

        public bool Contains(Vector2 point)
        {
            var offset = point - Point;
            float distance = offset.LengthSquared();
            switch (Pack)
            {
                case B4Pack.Fire: return distance <= FireSize * FireSize;
                case B4Pack.Fireball: return distance <= FireballRadius * FireballRadius;
                case B4Pack.Earth: return distance <= EarthSize * EarthSize;
                case B4Pack.Undertow:
                case B4Pack.Water:
                    return Math.Abs(Vector2.Dot(offset, Across)) <= WaveWidth / 2 &&
                        Math.Abs(Vector2.Dot(offset, Forward)) <= WaveDepth / 2;
                case B4Pack.Cyclone:
                case B4Pack.Wind:
                    float along = Vector2.Dot(offset, Forward);
                    return along >= 0 && along <= WindReach && Math.Abs(Vector2.Dot(offset, Across)) <= WindSpan / 2;
                default: return false;
            }
        }
    }

    internal sealed class B4PackSpell
    {
        public const float EarthWarning = .34f, WaterDuration = 2.5f, WindTravel = .50f;
        public const float WindDuration = .77f, KnockbackDuration = .22f, KnockbackDistance = 56;
        public const float StunDuration = 1f, BurnTickInterval = 1, FireGroundDuration = 3.4f;
        public const float FireballFlight = .38f, FireballImpact = .34f;
        public const float UndertowTravel = .34f, CycloneTravel = .64f, CycloneDuration = .96f;
        public const float UndertowPush = 74, CyclonePush = 90;
        public const int PebbleDamage = 60, UpgradedPebbleDamage = 76;
        public const int FireballDamage = 42, WaterDamage = 22, EarthDamage = 42;
        public const int FireContactDamage = 18, BurnDamage = 12, BurnTicks = 2;
        public const int WindDamage = 28, UndertowDamage = 34, CycloneDamage = 40;
        public readonly B4SpellAim Aim;
        public readonly HashSet<B4Unit> HitEnemies;
        public float Age;
        public int Pulses;
        public int BonusPercent, TideHits;
        public bool Handoff;
        public bool PlayedImpact;
        public B4SpellAim? TideImprint;
        public float FireWindow = FireGroundDuration, WaterWindow = WaterDuration, EarthStun = StunDuration;
        public float Duration => Aim.Pack switch
        {
            B4Pack.Fire => FireWindow + .3f,
            B4Pack.Water or B4Pack.Undertow => WaterWindow,
            B4Pack.Cyclone => CycloneDuration,
            B4Pack.Earth => .95f,
            B4Pack.Wind => WindDuration,
            B4Pack.Fireball => FireballFlight + FireballImpact,
            _ => .36f
        };

        public B4PackSpell(B4SpellAim aim)
        {
            Aim = aim;
            if (aim.Pack is B4Pack.Wind or B4Pack.Cyclone or B4Pack.Fire or B4Pack.Undertow)
                HitEnemies = new HashSet<B4Unit>();
        }

        public int DirectDamage(int damage) => B4Damage.Direct(damage, BonusPercent);

        public float SweepTravel => Aim.Pack switch
        {
            B4Pack.Undertow => UndertowTravel,
            B4Pack.Cyclone => CycloneTravel,
            _ => WindTravel
        };

        public float SweepFront(float age)
        {
            float t = Math.Clamp(age / SweepTravel, 0, 1);
            if (Aim.Pack == B4Pack.Undertow) return Aim.WaveDepth * (t * (1.30f - .30f * t) - .5f);
            return Aim.WindReach * t * (1.22f - .22f * t);
        }
    }

    internal sealed partial class B4Battle
    {
        private readonly List<B4PackSpell> packSpells = new List<B4PackSpell>();
        public IReadOnlyList<B4PackSpell> PackSpells => packSpells;

        private const float ControlZoneSpeed = .60f;

        public static bool IsSpell(B4Pack pack) => pack is >= B4Pack.Pebble and <= B4Pack.Cyclone;
        public static bool IsHeroPoolPack(B4Pack pack) => pack is B4Pack.BasicHero or B4Pack.UpgradeHero or B4Pack.PatrolHero;
        public static bool IsUpgradedPack(B4Pack pack) => BasePack(pack) != pack;
        public static B4Pack BasePack(B4Pack pack) => pack switch
        {
            B4Pack.Earth => B4Pack.Pebble,
            B4Pack.Fire => B4Pack.Fireball,
            B4Pack.Undertow => B4Pack.Water,
            B4Pack.Cyclone => B4Pack.Wind,
            _ => pack
        };

        public static bool IsWaterPack(B4Pack pack) => pack is B4Pack.Water or B4Pack.Undertow;
        public static bool IsWindPack(B4Pack pack) => pack is B4Pack.Wind or B4Pack.Cyclone;

        public static B4Pack? UpgradePack(B4Pack pack) => pack switch
        {
            B4Pack.Pebble => B4Pack.Earth,
            B4Pack.Fireball => B4Pack.Fire,
            B4Pack.Water => B4Pack.Undertow,
            B4Pack.Wind => B4Pack.Cyclone,
            _ => null,
        };

        public B4SpellAim? AimSpell(B4Pack pack, Vector2 requested, int slot = -1)
        {
            if (!IsSpell(pack) || !OnClearGround(requested)) return null;
            if (pack == B4Pack.Pebble)
            {
                var target = NearestSpellTarget(requested, B4SpellAim.PebbleReach, true);
                return target == null ? (B4SpellAim?)null : new B4SpellAim(pack, target.Position, Vector2.Zero, target);
            }
            var nearest = Vector2.DistanceSquared(requested, Beacon) <= .01f ? NearestSpellTarget(Beacon) : null;
            return SpellArea(pack, requested, nearest, HasClasp(slot));
        }

        private static B4SpellAim SpellArea(B4Pack pack, Vector2 point, B4Unit nearest, bool boosted)
        {
            var fallback = nearest == null ? -Vector2.UnitY : Direction(Beacon, nearest.Position, -Vector2.UnitY);
            return new B4SpellAim(pack, point, Direction(Beacon, point, fallback), boosted: boosted);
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

        private B4SpellAim? AutoAimSpell(B4Pack pack, bool boosted)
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
                var aim = SpellArea(pack, point, nearest, boosted);
                float depth = IsWindPack(pack) ? aim.WindReach : 0;
                var center = aim.Point + aim.Forward * (depth / 2);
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
                if (IsWindPack(pack))
                    Score(enemy.Position - Direction(Beacon, enemy.Position, Vector2.UnitX) * 12);
            }
            // Only sample the arena on a tap. Dragging and rendering run the exact shape test at one point.
            for (int y = 139; y <= 508; y += 7)
                for (int x = 31; x <= 329; x += 7)
                    Score(new Vector2(x, y));
            return best;
        }

        private void CastPackSpell(B4SpellAim aim, int slot)
        {
            var spell = new B4PackSpell(aim);
            ApplyCastRelics(spell, slot);
            packSpells.Add(spell);
            EmitSpellLaunch(aim);
            if (aim.Pack == B4Pack.Fire) IgniteEnemies(spell);
            else if (aim.Pack is B4Pack.Pebble or B4Pack.Water) PulsePackSpell(spell);
        }

        private void AdvancePackSpells(float dt, bool resolve)
        {
            for (int i = 0; i < packSpells.Count;)
            {
                var spell = packSpells[i];
                float previousAge = spell.Age;
                spell.Age += dt;
                if (resolve && spell.Aim.Pack == B4Pack.Fire && spell.Age <= spell.FireWindow)
                    IgniteEnemies(spell);
                if (resolve && spell.Aim.Pack == B4Pack.Earth && spell.Pulses == 0 && spell.Age >= B4PackSpell.EarthWarning)
                    PulsePackSpell(spell);
                if (resolve && (IsWindPack(spell.Aim.Pack) || spell.Aim.Pack == B4Pack.Undertow) && previousAge < spell.SweepTravel)
                    SweepPackSpell(spell, previousAge);
                if (resolve && spell.Aim.Pack == B4Pack.Fireball && spell.Pulses == 0 && spell.Age >= B4PackSpell.FireballFlight)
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
                B4Pack.Pebble => talents.Has(B4Talent.PebbleDamage) ? B4PackSpell.UpgradedPebbleDamage : B4PackSpell.PebbleDamage,
                B4Pack.Water => B4PackSpell.WaterDamage,
                B4Pack.Fireball => B4PackSpell.FireballDamage,
                _ => B4PackSpell.EarthDamage
            };
            bool quakeCue = false;
            foreach (var enemy in units)
            {
                if (!aim.Hits(enemy)) continue;
                Hurt(enemy, spell.DirectDamage(damage), finishSmall: aim.Pack == B4Pack.Pebble);
                EmitSpellImpact(spell, aim.Point.X);
                if (aim.Pack == B4Pack.Pebble) TryLeaveRubble(enemy);
                if (enemy.Health <= 0) continue;
                if (spell.Handoff) PauseEnemy(enemy, .35f);
                if (aim.Pack == B4Pack.Earth)
                {
                    PauseEnemy(enemy, spell.EarthStun);
                    quakeCue |= spell.EarthStun > B4PackSpell.StunDuration;
                }
            }
            if (aim.Pack == B4Pack.Water && !spell.PlayedImpact) EmitSound(B4Sound.WaterLaunch, aim.Point.X);
            if (quakeCue) ShowRelic(B4Relic.QuakeWedge, aim.Point);
        }

        private void IgniteEnemies(B4PackSpell spell)
        {
            foreach (var enemy in units)
            {
                if (!spell.Aim.Hits(enemy) || !spell.HitEnemies.Add(enemy)) continue;
                Hurt(enemy, spell.DirectDamage(B4PackSpell.FireContactDamage));
                EmitSpellImpact(spell, enemy.Position.X);
                if (enemy.Health <= 0) continue;
                if (spell.Handoff) PauseEnemy(enemy, .35f);
                if (enemy.BurnTicksLeft == 0) enemy.BurnUntilTick = B4PackSpell.BurnTickInterval;
                enemy.BurnTicksLeft = B4PackSpell.BurnTicks;
            }
        }

        private void AdvanceBurn(B4Unit enemy, float dt)
        {
            if (enemy.BurnTicksLeft == 0) return;
            enemy.BurnUntilTick -= dt;
            while (enemy.BurnTicksLeft > 0 && enemy.BurnUntilTick <= .00001f && enemy.Health > 0)
            {
                enemy.BurnTicksLeft--;
                enemy.BurnUntilTick += B4PackSpell.BurnTickInterval;
                Hurt(enemy, B4PackSpell.BurnDamage);
            }
        }

        private void SweepPackSpell(B4PackSpell spell, float previousAge)
        {
            var aim = spell.Aim;
            float rear = spell.SweepFront(previousAge) - 5;
            float front = spell.SweepFront(spell.Age) + 5;
            var (damage, distance) = aim.Pack switch
            {
                B4Pack.Undertow => (B4PackSpell.UndertowDamage, B4PackSpell.UndertowPush),
                B4Pack.Cyclone => (B4PackSpell.CycloneDamage, B4PackSpell.CyclonePush),
                _ => (B4PackSpell.WindDamage, B4PackSpell.KnockbackDistance)
            };
            foreach (var enemy in units)
            {
                if (!aim.Hits(enemy)) continue;
                float depth = aim.DepthAt(enemy.Position);
                if (depth < rear || depth > front || !spell.HitEnemies.Add(enemy)) continue;
                Hurt(enemy, spell.DirectDamage(damage));
                EmitSpellImpact(spell, enemy.Position.X);
                if (enemy.Health <= 0) continue;
                BeginSpellKnockback(enemy, spell, distance);
                if (spell.Handoff) PauseEnemy(enemy, .35f);
            }
        }

        private void BeginSpellKnockback(B4Unit enemy, B4PackSpell spell, float distance)
        {
            enemy.KnockbackDirection = spell.Aim.Forward;
            enemy.KnockbackTime = B4PackSpell.KnockbackDuration;
            enemy.KnockbackDistance = distance;
            enemy.WaterKnockback = spell.Aim.Pack == B4Pack.Undertow;
            enemy.WindSpell = enemy.WaterKnockback ? null : spell;
            enemy.WindTideStunned = false;
            enemy.WindRelicWave = IsCurrentWave ? Wave : 0;
            enemy.Windup = 0;
            enemy.Target = null;
        }

        private bool AdvanceKnockback(B4Unit enemy, float dt)
        {
            if (enemy.KnockbackTime <= 0) return false;
            float before = enemy.KnockbackTime / B4PackSpell.KnockbackDuration;
            enemy.KnockbackTime = Math.Max(0, enemy.KnockbackTime - dt);
            float after = enemy.KnockbackTime / B4PackSpell.KnockbackDuration;
            float distance = enemy.KnockbackDistance * (before * before - after * after);
            var direction = enemy.KnockbackDirection;
            var previous = enemy.Position;
            float actualDistance = ClearPushDistance(previous, direction, distance);
            enemy.Position += direction * actualDistance;
            ApplyWindRelics(enemy, previous, actualDistance < distance);
            if (enemy.KnockbackTime <= 0) enemy.WindSpell = null;
            return true;
        }

        private static float ClearPushDistance(Vector2 origin, Vector2 direction, float distance)
        {
            if (OnClearGround(origin + direction * distance)) return distance;
            float inside = 0, outside = distance;
            for (int i = 0; i < 7; i++)
            {
                float mid = (inside + outside) / 2;
                if (OnClearGround(origin + direction * mid)) inside = mid;
                else outside = mid;
            }
            return inside;
        }

        private bool InWaterSpell(B4Unit unit)
        {
            foreach (var spell in packSpells)
                if (IsWaterPack(spell.Aim.Pack) && spell.Aim.Hits(unit)) return true;
            return false;
        }
    }
}
