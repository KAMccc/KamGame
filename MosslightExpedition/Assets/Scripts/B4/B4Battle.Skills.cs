using System;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        private static readonly float[] SkillIntervals = { 7.5f, 6.3f, 7.2f, 6.7f, 5.6f };
        private static readonly float[] SkillWindups = { .32f, .44f, .51f, .40f, .36f };
        private static readonly float[] SkillRanges = { 34, 32, 112, 113, 96 };
        private const float PartyHealRadius = 35, OrbRadius = 32;
        internal const float GuardDuration = 2.35f;

        private static void StartRecovery(B4Unit unit, float duration, bool skill)
        {
            unit.RecoveringSkill = skill;
            unit.Recovery = unit.RecoveryLength = duration;
        }

        private bool TryStartSkill(B4Unit unit)
        {
            if (unit.SkillCooldown > 0) return false;
            var target = unit.Role == Role.Sheep ? FindHealTarget(unit) : FindOpponent(unit, SkillRanges[(int)unit.Role]);
            if (target == null) return false;
            Face(unit, target.Position);
            unit.Target = target;
            unit.SkillAim = target.Position;
            unit.CastingSkill = true;
            unit.Windup = unit.WindupLength = SkillWindups[(int)unit.Role];
            return true;
        }

        private void ReleaseSkill(B4Unit unit, B4Unit target)
        {
            unit.SkillCooldown = SkillIntervals[(int)unit.Role];
            unit.Cooldown = Math.Max(unit.Cooldown, .42f);
            // Hold a fixed aim once the animation begins. If the target moves, the melee cone
            // and wind arrows still resolve where the hero actually swung or fired.
            var facing = new Vector2(unit.Facing, 0);
            var direction = Direction(unit.Position, unit.SkillAim, facing);
            StartRecovery(unit, unit.Role == Role.Badger ? .58f : .47f, true);
            switch (unit.Role)
            {
                case Role.Fox:
                    unit.GuardTime = GuardDuration;
                    unit.Recovery = 0;
                    var shield = unit.WeaponPoint(B4Pose.SkillHold);
                    cues.Add(new B4Cue(CueKind.GuardReady, shield, shield + direction, unit.Facing));
                    break;
                case Role.Badger:
                    var blade = unit.WeaponPoint(B4Pose.SkillRelease);
                    cues.Add(new B4Cue(CueKind.HeavyCleave, blade, blade + direction, unit.Facing, 38));
                    foreach (var enemy in units)
                    {
                        if (enemy.Allied || enemy.Health <= 0) continue;
                        var offset = enemy.Position - unit.Position;
                        if (offset.LengthSquared() > 39 * 39 || Vector2.Dot(Direction(unit.Position, enemy.Position, facing), direction) < .58f) continue;
                        cues.Add(new B4Cue(CueKind.CleaveContact, blade, enemy.Position - new Vector2(0, 7), unit.Facing));
                        Hurt(enemy, 38);
                        if (enemy.Health > 0) enemy.Position += direction * 6;
                    }
                    break;
                case Role.Rabbit:
                    var bow = unit.WeaponPoint(B4Pose.SkillRelease);
                    var bowAim = unit.SkillAim - new Vector2(0, 8);
                    var bowDirection = Direction(bow, bowAim, direction);
                    AddShotRelease(unit, bow, bow + bowDirection, true);
                    for (int i = -1; i <= 1; i++)
                    {
                        var spread = Rotate(bowDirection, i * .40f);
                        shots.Add(new B4Shot(unit.Role, ShotKind.WindArrow, null, bow,
                            bow + spread * 126, 16, .54f));
                    }
                    break;
                case Role.Owl:
                    var wand = unit.WeaponPoint(B4Pose.SkillRelease);
                    AddShotRelease(unit, wand, unit.SkillAim, true);
                    shots.Add(new B4Shot(unit.Role, ShotKind.BigOrb, null, wand, unit.SkillAim, 34, .63f));
                    break;
                case Role.Sheep:
                    if (target == null || !target.Allied || target.Health <= 0) break;
                    var flower = unit.WeaponPoint(B4Pose.SkillRelease);
                    AddShotRelease(unit, flower, target.Position, true);
                    shots.Add(new B4Shot(unit.Role, ShotKind.PartyHeal, target, flower,
                        target.Position, 0, .34f));
                    break;
            }
        }

        private void AddShotRelease(B4Unit unit, Vector2 origin, Vector2 aim, bool skill)
        {
            cues.Add(new B4Cue(CueKind.ShotRelease, origin, aim, unit.Facing, role: unit.Role, empowered: skill));
        }

        private bool AdvanceShot(B4Shot shot, float dt)
        {
            var before = shot.Progress;
            shot.Age += dt;
            if (shot.Kind == ShotKind.WindArrow)
                return WindArrowHit(shot, before) || shot.Progress >= 1;
            if (shot.Progress < 1) return false;
            if (shot.Kind == ShotKind.PartyHeal)
            {
                ApplyPartyHeal(shot);
                return true;
            }
            if (shot.Kind == ShotKind.BigOrb)
            {
                cues.Add(new B4Cue(CueKind.OrbBurst, shot.Origin, shot.Destination, 1, OrbRadius));
                foreach (var enemy in units)
                    if (!enemy.Allied && Vector2.DistanceSquared(shot.Destination, enemy.Position) <= OrbRadius * OrbRadius)
                        Hurt(enemy, shot.Damage);
                return true;
            }
            // Regular projectiles still finish visually if their target dies in flight.
            var kind = shot.Role == Role.Rabbit ? CueKind.ArrowHit :
                shot.Role == Role.Owl ? CueKind.ArcaneHit : CueKind.HolyHit;
            var point = shot.Aim;
            cues.Add(new B4Cue(kind, shot.Origin, point, point.X < shot.Origin.X ? -1 : 1));
            Hurt(shot.Target, shot.Damage);
            return true;
        }

        private bool WindArrowHit(B4Shot shot, float before)
        {
            Vector2 leg = shot.Destination - shot.Origin;
            float lengthSquared = leg.LengthSquared();
            float best = float.PositiveInfinity;
            B4Unit target = null;
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0) continue;
                var center = enemy.Position - new Vector2(0, 8);
                var relative = center - shot.Origin;
                float t = Vector2.Dot(relative, leg) / lengthSquared;
                float closest = Math.Clamp(t, before, shot.Progress);
                const float hitRadius = 8.5f;
                float distance = Vector2.DistanceSquared(shot.Origin + leg * closest, center);
                if (distance > hitRadius * hitRadius || closest >= best) continue;
                best = closest;
                target = enemy;
            }
            if (target == null) return false;
            var point = shot.Origin + leg * best;
            cues.Add(new B4Cue(CueKind.WindHit, shot.Origin, point, leg.X < 0 ? -1 : 1));
            Hurt(target, shot.Damage);
            return true;
        }

        private void ApplyPartyHeal(B4Shot shot)
        {
            var primary = shot.Target;
            if (primary.Health <= 0) return;
            var center = primary.Position;
            cues.Add(new B4Cue(CueKind.HealArea, shot.Origin, center, 1, PartyHealRadius));
            foreach (var ally in units)
            {
                if (!ally.Allied || ally.Health <= 0 || ally.Health == ally.Maximum ||
                    Vector2.DistanceSquared(center, ally.Position) > PartyHealRadius * PartyHealRadius) continue;
                ally.Health = Math.Min(ally.Maximum, ally.Health + 25);
                cues.Add(new B4Cue(CueKind.Heal, shot.Origin, ally.Position, 1));
            }
        }

        private static void Face(B4Unit unit, Vector2 point)
        {
            if (Math.Abs(point.X - unit.Position.X) > 1) unit.Facing = point.X < unit.Position.X ? -1 : 1;
        }

        private static Vector2 Direction(Vector2 from, Vector2 to, Vector2 fallback)
        {
            var delta = to - from;
            return delta.LengthSquared() > .01f ? Vector2.Normalize(delta) : fallback;
        }

        private static Vector2 Rotate(Vector2 point, float angle)
        {
            float cos = (float)Math.Cos(angle), sin = (float)Math.Sin(angle);
            return new Vector2(point.X * cos - point.Y * sin, point.X * sin + point.Y * cos);
        }
    }
}
