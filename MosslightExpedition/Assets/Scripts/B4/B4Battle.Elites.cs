using System;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        public const float PlowLength = 66, PlowWidth = 26, PlowPush = 24;
        public const float NeedleLength = 120, NeedleWidth = 14, NeedleHeight = 20;
        public const float NeedleMuzzleOffset = 37;
        private const float PlowReach = 52, NeedleMinimumReach = 46, NeedleMaximumReach = 105;

        private B4Unit FindNeedleTarget(B4Unit wasp)
        {
            B4Unit target = null;
            float furthest = NeedleMinimumReach * NeedleMinimumReach;
            foreach (var hero in units)
            {
                if (!hero.Allied || hero.Health <= 0) continue;
                float distance = Vector2.DistanceSquared(wasp.Position, hero.Position);
                if (distance > NeedleMaximumReach * NeedleMaximumReach || distance < furthest ||
                    (distance == furthest && target != null)) continue;
                furthest = distance;
                target = hero;
            }
            return target;
        }

        private bool TryStartEliteSkill(B4Unit unit, B4Unit opponent)
        {
            bool plow = unit.Role == Role.PlowBeast;
            var target = plow ? opponent : FindNeedleTarget(unit);
            if (target == null || (plow && !InRange(unit, target, PlowReach))) return false;
            unit.SkillAim = target.Position;
            unit.Target = target;
            Face(unit, unit.SkillAim);
            unit.CastingSkill = true;
            unit.Windup = unit.WindupLength = plow ? .80f : .90f;
            return true;
        }

        public static Vector2 NeedleOrigin(B4Unit wasp) => wasp.Position + new Vector2(wasp.Facing * NeedleMuzzleOffset, 0);

        public static Vector2 NeedleDirection(B4Unit wasp) =>
            Direction(NeedleOrigin(wasp), wasp.SkillAim, new Vector2(wasp.Facing, 0));

        private void ReleaseEliteSkill(B4Unit unit)
        {
            unit.Cooldown = Math.Max(unit.Cooldown, .48f);
            if (unit.Role == Role.ThornWasp)
            {
                var origin = NeedleOrigin(unit);
                var forward = NeedleDirection(unit);
                var muzzle = origin - new Vector2(0, NeedleHeight);
                cues.Add(new B4Cue(CueKind.NeedleRelease, muzzle, muzzle + forward, unit.Facing));
                int damage = monsterBalance.ScaleAttack(Stage, unit.Role, 15);
                shots.Add(new B4Shot(unit.Role, ShotKind.ThornNeedle, null, origin,
                    origin + forward * NeedleLength, damage, .34f));
                unit.SkillCooldown = 4.2f;
                StartRecovery(unit, .43f, true);
                return;
            }

            var direction = MonsterSkillDirection(unit);
            var cross = new Vector2(-direction.Y, direction.X);
            cues.Add(new B4Cue(CueKind.PlowSweep, unit.Position, unit.Position + direction, unit.Facing));
            int pushDamage = monsterBalance.ScaleAttack(Stage, unit.Role, 7);
            foreach (var hero in units)
            {
                if (!hero.Allied || hero.Health <= 0) continue;
                var offset = hero.Position - unit.Position;
                float along = Vector2.Dot(offset, direction);
                if (along < 0 || along > PlowLength || Math.Abs(Vector2.Dot(offset, cross)) > PlowWidth / 2) continue;
                Hurt(hero, pushDamage);
                cues.Add(new B4Cue(CueKind.PlowContact, hero.Position, hero.Position + direction, unit.Facing));
                if (hero.Health <= 0) continue;
                hero.KnockbackDirection = direction;
                hero.KnockbackTime = B4PackSpell.KnockbackDuration;
                hero.KnockbackDistance = PlowPush;
                hero.Windup = 0;
                hero.Target = null;
            }
            unit.SkillCooldown = 4.8f;
            StartRecovery(unit, .46f, true);
        }

        private bool ThornNeedleHit(B4Shot shot, float before)
        {
            var direction = (shot.Destination - shot.Origin) / NeedleLength;
            var cross = new Vector2(-direction.Y, direction.X);
            float rear = before * NeedleLength;
            float front = shot.Progress * NeedleLength;
            B4Unit hit = null;
            foreach (var hero in units)
            {
                if (!hero.Allied || hero.Health <= 0) continue;
                var offset = hero.Position - shot.Origin;
                float along = Vector2.Dot(offset, direction);
                if (along < rear || along > front || (along == front && hit != null) ||
                    Math.Abs(Vector2.Dot(offset, cross)) > NeedleWidth / 2) continue;
                front = along;
                hit = hero;
            }
            if (hit == null) return false;
            Hurt(hit, shot.Damage);
            var flightStart = shot.Origin - new Vector2(0, NeedleHeight);
            var contact = flightStart + direction * front;
            int facing = direction.X < 0 ? -1 : 1;
            cues.Add(new B4Cue(CueKind.NeedleContact, flightStart, contact, facing));
            cues.Add(new B4Cue(CueKind.NeedleVictim, contact, hit.Position, facing));
            return true;
        }
    }
}
