using System;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        private static readonly float[] SkillIntervals = { 7.5f, 6.3f, 7.2f, 6.7f, 5.6f, 4.8f, 5.8f, 6.3f };
        private static readonly float[] SkillWindups = { .32f, .44f, .51f, .40f, .36f, .18f, .22f, .36f };
        private static readonly float[] SkillRanges = { 34, 32, 112, 113, 96, 46, 32, 106 };
        private const float PartyHealRadius = 38, PartyHealThreshold = .72f;
        internal const float OrbRadius = 32;
        internal const float GuardDuration = 2.8f;
        internal const float FoxGuardUpgradeDuration = 3.5f;
        private const int BadgerCleaveDamage = 48, BadgerCleaveBonus = 20;
        private const int RabbitWindArrowDamage = 21, OwlOrbDamage = 43, MouseFrostDamage = 29;
        private const int SheepHeal = 32, SheepHealBonus = 25;
        internal float FoxGuardDuration => talents.Has(B4Talent.FoxGuard) ? FoxGuardUpgradeDuration : GuardDuration;

        private static void StartRecovery(B4Unit unit, float duration, bool skill)
        {
            unit.RecoveringSkill = skill;
            unit.Recovery = unit.RecoveryLength = duration;
        }

        private bool TryStartSkill(B4Unit unit)
        {
            if (unit.SkillCooldown > 0) return false;
            float range = SkillRanges[(int)unit.Role];
            var target = unit.Role switch
            {
                Role.Sheep => FindHealTarget(unit),
                Role.CatAssassin => FindCatDashTarget(unit, range),
                Role.MouseWizard => FindFrostTarget(unit, range),
                _ => FindOpponent(unit, range)
            };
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
                    unit.GuardTime = FoxGuardDuration;
                    unit.Recovery = 0;
                    var shield = unit.WeaponPoint(B4Pose.SkillHold);
                    cues.Add(new B4Cue(CueKind.GuardReady, shield, shield + direction, unit.Facing));
                    break;
                case Role.Badger:
                    var blade = unit.WeaponPoint(B4Pose.SkillRelease);
                    int cleaveDamage = B4Damage.Direct(BadgerCleaveDamage, talents.Has(B4Talent.BadgerCleave) ? BadgerCleaveBonus : 0);
                    cues.Add(new B4Cue(CueKind.HeavyCleave, blade, blade + direction, unit.Facing, cleaveDamage));
                    EmitSound(B4Sound.SwordSwing, blade.X);
                    bool cleaveHit = false;
                    foreach (var enemy in units)
                    {
                        if (enemy.Allied || enemy.Health <= 0) continue;
                        var offset = enemy.Position - unit.Position;
                        if (offset.LengthSquared() > 39 * 39 || Vector2.Dot(Direction(unit.Position, enemy.Position, facing), direction) < .58f) continue;
                        cues.Add(new B4Cue(CueKind.CleaveContact, blade, enemy.Position - new Vector2(0, 7), unit.Facing));
                        Hurt(enemy, cleaveDamage);
                        cleaveHit = true;
                        if (enemy.Health > 0) enemy.Position += direction * 9;
                    }
                    if (cleaveHit) EmitSound(B4Sound.SwordHit, blade.X);
                    break;
                case Role.Rabbit:
                    var bow = unit.WeaponPoint(B4Pose.SkillRelease);
                    var bowAim = unit.SkillAim - new Vector2(0, 8);
                    var bowDirection = Direction(bow, bowAim, direction);
                    AddShotRelease(unit, bow, bow + bowDirection, true);
                    int arrows = talents.Has(B4Talent.RabbitArrows) ? 4 : 3;
                    for (int i = 0; i < arrows; i++)
                    {
                        var spread = Rotate(bowDirection, (i - (arrows - 1) * .5f) * .40f);
                        shots.Add(new B4Shot(unit.Role, ShotKind.WindArrow, null, bow,
                            bow + spread * 126, RabbitWindArrowDamage, .54f));
                    }
                    break;
                case Role.Owl:
                    var wand = unit.WeaponPoint(B4Pose.SkillRelease);
                    AddShotRelease(unit, wand, unit.SkillAim, true);
                    shots.Add(new B4Shot(unit.Role, ShotKind.BigOrb, null, wand, unit.SkillAim, OwlOrbDamage, .63f));
                    break;
                case Role.Sheep:
                    if (target == null || !target.Allied || target.Health <= 0) break;
                    var flower = unit.WeaponPoint(B4Pose.SkillRelease);
                    AddShotRelease(unit, flower, target.Position, true);
                    shots.Add(new B4Shot(unit.Role, ShotKind.PartyHeal, target, flower,
                        target.Position, 0, .34f));
                    break;
                case Role.CatAssassin:
                    StartCatDash(unit, target);
                    break;
                case Role.HoundKnight:
                    StartKnightGuard(unit);
                    break;
                case Role.MouseWizard:
                    var crystal = unit.WeaponPoint(B4Pose.SkillRelease);
                    AddShotRelease(unit, crystal, unit.SkillAim, true);
                    shots.Add(new B4Shot(unit.Role, ShotKind.FrostSeed, null, crystal, unit.SkillAim, MouseFrostDamage, .29f));
                    break;
            }
        }

        private void AddShotRelease(B4Unit unit, Vector2 origin, Vector2 aim, bool skill)
        {
            cues.Add(new B4Cue(CueKind.ShotRelease, origin, aim, unit.Facing, role: unit.Role, empowered: skill));
            if (unit.Role == Role.Rabbit) EmitSound(B4Sound.BowRelease, origin.X);
        }

        private bool AdvanceShot(B4Shot shot, float dt)
        {
            var before = shot.Progress;
            shot.Age += dt;
            if (shot.Kind == ShotKind.ThornNeedle)
                return ThornNeedleHit(shot, before) || shot.Progress >= 1;
            if (shot.Kind == ShotKind.WindArrow)
                return WindArrowHit(shot, before) || shot.Progress >= 1;
            if (shot.Progress < 1) return false;
            if (shot.Kind is ShotKind.PodSeed or ShotKind.MudClod)
            {
                LandSmallMonsterShot(shot);
                return true;
            }
            if (shot.Kind == ShotKind.FrostSeed)
            {
                LandFrost(shot);
                return true;
            }
            if (shot.Kind == ShotKind.PartyHeal)
            {
                ApplyPartyHeal(shot);
                return true;
            }
            if (shot.Kind == ShotKind.BigOrb)
            {
                float radius = talents.Has(B4Talent.OwlBurst) ? OrbRadius * 1.15f : OrbRadius;
                cues.Add(new B4Cue(CueKind.OrbBurst, shot.Origin, shot.Destination, 1, radius));
                bool orbHit = false;
                foreach (var enemy in units)
                    if (!enemy.Allied && enemy.Health > 0 && Vector2.DistanceSquared(shot.Destination, enemy.Position) <= radius * radius)
                    {
                        Hurt(enemy, shot.Damage);
                        orbHit = true;
                    }
                if (orbHit) EmitSound(B4Sound.OrbImpact, shot.Destination.X);
                return true;
            }
            // Regular projectiles still finish visually if their target dies in flight.
            var kind = shot.Role switch
            {
                Role.Rabbit => CueKind.ArrowHit, Role.Owl => CueKind.ArcaneHit,
                Role.MouseWizard => CueKind.FrostBoltHit, _ => CueKind.HolyHit
            };
            var point = shot.Aim;
            bool targetAlive = shot.Target.Health > 0;
            bool guarded = shot.Source == null ? Hurt(shot.Target, shot.Damage) :
                HurtWithHeroBasic(shot.Source, shot.Target, shot.Damage);
            if (!guarded)
            {
                cues.Add(new B4Cue(kind, shot.Origin, point, point.X < shot.Origin.X ? -1 : 1));
                if (shot.Role == Role.Rabbit && targetAlive) EmitSound(B4Sound.ArrowHit, point.X);
            }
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
            if (!Hurt(target, shot.Damage))
            {
                cues.Add(new B4Cue(CueKind.WindHit, shot.Origin, point, leg.X < 0 ? -1 : 1));
                EmitSound(B4Sound.ArrowHit, point.X);
            }
            return true;
        }

        private void ApplyPartyHeal(B4Shot shot)
        {
            var primary = shot.Target;
            if (primary.Health <= 0) return;
            var center = primary.Position;
            int heal = B4Damage.Direct(SheepHeal, talents.Has(B4Talent.SheepHeal) ? SheepHealBonus : 0);
            cues.Add(new B4Cue(CueKind.HealArea, shot.Origin, center, 1, PartyHealRadius));
            foreach (var ally in units)
            {
                if (!ally.Allied || ally.Health <= 0 || ally.Health == ally.Maximum ||
                    Vector2.DistanceSquared(center, ally.Position) > PartyHealRadius * PartyHealRadius) continue;
                ally.Health = Math.Min(ally.Maximum, ally.Health + heal);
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
