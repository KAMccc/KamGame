using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        public const float PodReach = 94, PodRadius = 16, BellRadius = 40, MudRadius = 22;
        private float MudDuration => Stage == 6 ? 1.35f : 1.8f;
        private float MudSpeedScale => Stage == 6 ? .82f : .70f;
        public const float BurstPodRadius = 24;
        private const float MudReach = 46, BurstPodTrigger = 18, BurstPodWindup = .66f;
        private const int BellHealing = 12, BellMissingHealth = 8;
        private readonly List<(Vector2 Center, double End)> mudPatches = new List<(Vector2, double)>();
        public IReadOnlyList<(Vector2 Center, double End)> MudPatches => mudPatches;

        internal bool InMonsterMud(Vector2 point)
        {
            foreach (var patch in mudPatches)
                if (CombatTime < patch.End && InsideCircle(patch.Center, point, MudRadius)) return true;
            return false;
        }

        private static bool InsideCircle(Vector2 center, Vector2 point, float radius) =>
            Vector2.DistanceSquared(center, point) <= radius * radius;

        private static bool BellCompanion(B4Unit unit) =>
            unit.Health > 0 && unit.Role is >= Role.Sprout and <= Role.BurstPod && unit.Role != Role.BellBloom;

        private bool FollowSmallMonster(B4Unit bell, float dt)
        {
            B4Unit partner = null;
            float nearest = 76 * 76;
            foreach (var unit in units)
            {
                if (!BellCompanion(unit)) continue;
                float distance = Vector2.DistanceSquared(bell.Position, unit.Position);
                if (distance >= nearest) continue;
                nearest = distance;
                partner = unit;
            }
            if (partner == null) return false;
            Vector2 away = Direction(Beacon, partner.Position, new Vector2(-partner.Facing, 0));
            Vector2 goal = partner.Position + away * ClearPushDistance(partner.Position, away, 24);
            if (!InsideCircle(bell.Position, goal, 5))
                Move(bell, goal, MonsterSpeed(bell) + WaveIntensity + StageSpeed, dt);
            return true;
        }

        private void BellTargets(B4Unit bell, out B4Unit first, out B4Unit second)
        {
            first = second = null;
            int mostMissing = BellMissingHealth - 1, nextMissing = mostMissing;
            foreach (var unit in units)
            {
                if (!BellCompanion(unit) || !InsideCircle(bell.Position, unit.Position, BellRadius)) continue;
                int missing = unit.Maximum - unit.Health;
                if (missing > mostMissing)
                {
                    second = first;
                    nextMissing = mostMissing;
                    first = unit;
                    mostMissing = missing;
                }
                else if (missing > nextMissing)
                {
                    second = unit;
                    nextMissing = missing;
                }
            }
        }

        private bool TryStartBurstPod(B4Unit unit, B4Unit opponent)
        {
            if (!InsideCircle(unit.Position, opponent?.Position ?? Beacon, BurstPodTrigger)) return false;
            unit.SkillAim = unit.Position;
            unit.CastingSkill = true;
            unit.Windup = unit.WindupLength = BurstPodWindup;
            return true;
        }

        private void ReleaseBurstPod(B4Unit unit)
        {
            int damage = monsterBalance.ScaleAttack(Stage, unit.Role, 11);
            foreach (var hero in units)
                if (hero.Allied && hero.Health > 0 && InsideCircle(unit.Position, hero.Position, BurstPodRadius))
                {
                    Hurt(hero, damage);
                    cues.Add(new B4Cue(CueKind.BurstPodContact, unit.Position, hero.Position, unit.Facing));
                }
            if (InsideCircle(unit.Position, Beacon, BurstPodRadius) &&
                DamageBeacon(monsterBalance.ScaleAttack(Stage, unit.Role, 6)))
                cues.Add(new B4Cue(CueKind.BeaconHit, unit.Position, Beacon, unit.Facing));
            cues.Add(new B4Cue(CueKind.BurstPodBlast, unit.Position, unit.Position, unit.Facing, BurstPodRadius));
            StartRecovery(unit, .36f, true);
            unit.Health = 0;
            unit.HitFlash = B4Unit.HitFlashDuration;
            defeatedFlashes.Add(unit);
        }

        private bool TryStartSmallMonsterSkill(B4Unit unit, B4Unit opponent)
        {
            if (unit.Role == Role.BellBloom)
            {
                BellTargets(unit, out var first, out _);
                if (first == null) return false;
                unit.SkillAim = first.Position;
            }
            else
            {
                float reach = unit.Role == Role.PodBug ? PodReach : MudReach;
                if (opponent == null || !InRange(unit, opponent, reach)) return false;
                unit.SkillAim = opponent.Position;
            }
            Face(unit, unit.SkillAim);
            unit.CastingSkill = true;
            unit.Windup = unit.WindupLength = unit.Role switch
            {
                Role.PodBug => .65f,
                Role.BellBloom => .75f,
                _ => .60f
            };
            return true;
        }

        public static Vector2 SmallMonsterMuzzle(B4Unit unit)
        {
            var anchor = unit.Role == Role.PodBug ? new Vector2(12, -30) : new Vector2(21, -3);
            return unit.Position + new Vector2(unit.Facing * anchor.X, anchor.Y);
        }

        private void ReleaseSmallMonsterSkill(B4Unit unit)
        {
            unit.Cooldown = Math.Max(unit.Cooldown, .40f);
            StartRecovery(unit, .38f, true);
            if (unit.Role == Role.BellBloom)
            {
                unit.SkillCooldown = 5;
                BellTargets(unit, out var first, out var second);
                cues.Add(new B4Cue(CueKind.BellRing, unit.Position, unit.Position, unit.Facing, BellRadius));
                HealFromBell(unit, first);
                HealFromBell(unit, second);
                return;
            }

            bool pod = unit.Role == Role.PodBug;
            unit.SkillCooldown = pod ? 3.4f : 4.3f;
            var muzzle = SmallMonsterMuzzle(unit);
            cues.Add(new B4Cue(pod ? CueKind.PodRelease : CueKind.MudRelease, muzzle, unit.SkillAim, unit.Facing));
            int damage = pod ? monsterBalance.ScaleAttack(Stage, unit.Role, 9) : 0;
            shots.Add(new B4Shot(unit.Role, pod ? ShotKind.PodSeed : ShotKind.MudClod, null,
                muzzle, unit.SkillAim, damage, pod ? .32f : .24f));
        }

        private void HealFromBell(B4Unit bell, B4Unit target)
        {
            if (target == null) return;
            target.Health = Math.Min(target.Maximum, target.Health + BellHealing);
            cues.Add(new B4Cue(CueKind.BellHeal, bell.Position, target.Position, bell.Facing));
        }

        private void LandSmallMonsterShot(B4Shot shot)
        {
            var point = shot.Destination;
            int facing = point.X < shot.Origin.X ? -1 : 1;
            if (shot.Kind == ShotKind.MudClod)
            {
                mudPatches.Add((point, CombatTime + MudDuration));
                cues.Add(new B4Cue(CueKind.MudSplash, shot.Origin, point, facing));
                return;
            }
            cues.Add(new B4Cue(CueKind.PodBurst, shot.Origin, point, facing, PodRadius));
            foreach (var hero in units)
            {
                if (!hero.Allied || hero.Health <= 0 || !InsideCircle(point, hero.Position, PodRadius)) continue;
                Hurt(hero, shot.Damage);
                cues.Add(new B4Cue(CueKind.PodContact, point, hero.Position, facing));
            }
        }
    }
}
