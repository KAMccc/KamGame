using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        internal const float CatDashDuration = .16f, CatDashExit = 30;
        internal const float KnightGuardDuration = 1.67f, KnightThrustInterval = .40f;
        internal const int KnightThrustCount = 4, KnightShield = 18;
        private const int CatDashDamage = 38, KnightThrustDamage = 11;
        private const float CatDashStun = .25f;
        internal const float FrostRadius = 32, FrostDuration = 2.5f;
        private const float KnightFirstThrust = .17f, KnightReach = 32;
        private const float CatWidth = 10;
        private readonly List<(Vector2 Point, double End)> frostFields = new List<(Vector2, double)>();
        internal IReadOnlyList<(Vector2 Point, double End)> FrostFields => frostFields;
        internal static bool IsPatrolHero(Role role) => role is Role.CatAssassin or Role.HoundKnight or Role.MouseWizard;

        private bool StartCatDash(B4Unit unit, B4Unit target)
        {
            if (target == null || target.Health <= 0 || !CanCatDash(unit.Position, unit.SkillAim)) return false;
            Vector2 forward = Direction(unit.Position, unit.SkillAim, new Vector2(unit.Facing, 0));
            unit.PatrolActive = true;
            unit.PatrolOrigin = unit.Position;
            unit.PatrolEnd = unit.SkillAim + forward * CatDashExit;
            unit.PatrolTarget = target;
            unit.PatrolAge = 0;
            unit.PatrolHits = 0;
            unit.Recovery = 0;
            cues.Add(new B4Cue(CueKind.CatDash, unit.PatrolOrigin, unit.PatrolEnd, unit.Facing));
            return true;
        }

        private static bool CanCatDash(Vector2 origin, Vector2 aim)
        {
            if (Vector2.DistanceSquared(origin, aim) < 4) return false;
            Vector2 end = aim + Vector2.Normalize(aim - origin) * CatDashExit;
            // The path must stay on the clearing and cannot cross the beacon base.
            int segments = Math.Max(1, (int)MathF.Ceiling(Vector2.Distance(origin, end) / 6));
            for (int step = 1; step <= segments; step++)
                if (!CanDeployAt(Vector2.Lerp(origin, end, (float)step / segments))) return false;
            return true;
        }

        private void StartKnightGuard(B4Unit unit)
        {
            unit.PatrolActive = true;
            unit.PatrolOrigin = unit.Position;
            unit.PatrolAge = 0;
            unit.PatrolHits = 0;
            unit.PatrolShield = KnightShield;
            unit.Recovery = 0;
            cues.Add(new B4Cue(CueKind.KnightReady, unit.Position, unit.WeaponPoint(B4Pose.SkillHold), unit.Facing));
        }

        private bool AdvancePatrolSkill(B4Unit unit, float dt, bool interrupted)
        {
            if (!unit.PatrolActive) return false;
            if (interrupted)
            {
                EndPatrolSkill(unit);
                return true;
            }
            unit.PatrolAge += dt;
            if (unit.Role == Role.CatAssassin)
            {
                Vector2 before = unit.Position;
                unit.Position = Vector2.Lerp(unit.PatrolOrigin, unit.PatrolEnd, Math.Min(unit.PatrolAge / CatDashDuration, 1));
                var target = unit.PatrolTarget;
                if (unit.PatrolHits == 0 && target.Health > 0)
                {
                    Vector2 path = unit.PatrolEnd - unit.PatrolOrigin;
                    float lengthSquared = path.LengthSquared();
                    float projected = Vector2.Dot(target.Position - unit.PatrolOrigin, path) / lengthSquared;
                    float beforeProgress = Vector2.Dot(before - unit.PatrolOrigin, path) / lengthSquared;
                    float afterProgress = Math.Min(unit.PatrolAge / CatDashDuration, 1);
                    if (projected >= beforeProgress - .0001f && projected <= afterProgress + .0001f &&
                        Vector2.DistanceSquared(target.Position, unit.PatrolOrigin + projected * path) <= CatWidth * CatWidth)
                    {
                        unit.PatrolHits = 1;
                        Vector2 impact = target.Position - new Vector2(0, 12);
                        if (!Hurt(target, CatDashDamage)) cues.Add(new B4Cue(CueKind.CatImpact, before, impact, unit.Facing));
                        if (target.Health > 0) PauseEnemy(target, CatDashStun);
                    }
                }
                if (unit.PatrolAge >= CatDashDuration) EndPatrolSkill(unit);
                return true;
            }

            Vector2 facing = new Vector2(unit.Facing, 0);
            Vector2 forward = Direction(unit.PatrolOrigin, unit.SkillAim, facing);
            while (unit.PatrolHits < KnightThrustCount && unit.PatrolAge >= KnightFirstThrust + unit.PatrolHits * KnightThrustInterval)
            {
                unit.PatrolHits++;
                Vector2 blade = unit.WeaponPoint(B4Pose.SkillRelease);
                cues.Add(new B4Cue(CueKind.KnightThrust, blade, blade + forward, unit.Facing));
                var enemy = KnightThrustTarget(unit, forward);
                if (enemy != null && !Hurt(enemy, KnightThrustDamage))
                    cues.Add(new B4Cue(CueKind.SwordContact, blade, enemy.Position - new Vector2(0, 13), unit.Facing));
            }
            if (unit.PatrolAge >= KnightGuardDuration) EndPatrolSkill(unit);
            return true;
        }

        private B4Unit KnightThrustTarget(B4Unit knight, Vector2 forward)
        {
            B4Unit best = null;
            float bestDistance = KnightReach * KnightReach;
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0) continue;
                Vector2 offset = enemy.Position - knight.Position;
                float distance = offset.LengthSquared();
                if (distance > bestDistance || Vector2.Dot(offset, forward) < .72f * MathF.Sqrt(distance)) continue;
                best = enemy;
                bestDistance = distance;
            }
            return best;
        }

        private static void EndPatrolSkill(B4Unit unit)
        {
            unit.PatrolActive = false;
            unit.PatrolTarget = null;
            unit.PatrolShield = 0;
            StartRecovery(unit, unit.Role == Role.HoundKnight ? .34f : .31f, true);
        }

        internal static B4Pose KnightPatrolPose(B4Unit unit)
        {
            if (unit.PatrolHits == 0) return B4Pose.SkillWind;
            float since = unit.PatrolAge - (KnightFirstThrust + (unit.PatrolHits - 1) * KnightThrustInterval);
            return since < .11f ? B4Pose.SkillRelease : since < .25f ? B4Pose.SkillHold : B4Pose.SkillWind;
        }

        private B4Unit FindCatDashTarget(B4Unit cat, float range)
        {
            B4Unit best = null;
            float bestDistance = range * range;
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0) continue;
                float distance = Vector2.DistanceSquared(cat.Position, enemy.Position);
                if (distance > bestDistance || !CanCatDash(cat.Position, enemy.Position)) continue;
                best = enemy;
                bestDistance = distance;
            }
            return best;
        }

        private B4Unit FindFrostTarget(B4Unit wizard, float range)
        {
            B4Unit best = null;
            int bestCount = 0;
            float bestDistance = range * range;
            foreach (var candidate in units)
            {
                if (candidate.Allied || candidate.Health <= 0) continue;
                float distance = Vector2.DistanceSquared(wizard.Position, candidate.Position);
                if (distance > range * range) continue;
                int count = 0;
                foreach (var enemy in units)
                    if (!enemy.Allied && enemy.Health > 0 &&
                        Vector2.DistanceSquared(enemy.Position, candidate.Position) <= FrostRadius * FrostRadius) count++;
                if (count < bestCount || count == bestCount && distance >= bestDistance) continue;
                best = candidate;
                bestCount = count;
                bestDistance = distance;
            }
            return best;
        }

        private void LandFrost(B4Shot shot)
        {
            frostFields.Add((shot.Destination, CombatTime + FrostDuration));
            cues.Add(new B4Cue(CueKind.FrostImpact, shot.Origin, shot.Destination, 1));
            foreach (var enemy in units)
                if (!enemy.Allied && Vector2.DistanceSquared(shot.Destination, enemy.Position) <= FrostRadius * FrostRadius)
                    Hurt(enemy, shot.Damage);
        }

        internal bool InFrostField(Vector2 point)
        {
            foreach (var field in frostFields)
                if (CombatTime < field.End && Vector2.DistanceSquared(point, field.Point) <= FrostRadius * FrostRadius) return true;
            return false;
        }
    }
}
