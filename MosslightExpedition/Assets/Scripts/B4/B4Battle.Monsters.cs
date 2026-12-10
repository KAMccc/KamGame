using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        public const float MonsterQuakeRadius = 52, MonsterRootsLength = 86, MonsterRootsWidth = 28;
        public const float MonsterGuardDuration = 1.5f;
        public const float MonsterGuardBraceTime = .10f;

        private static float MonsterSpeed(B4Unit unit) => unit.Role switch
        {
            Role.Mushroom => 27, Role.Frog => 34, Role.BarkBeetle => 24,
            Role.PlowBeast => 29, Role.ThornWasp => 26, Role.RootKing => 22,
            Role.PodBug => 25, Role.BurstPod => 35, Role.RootGnawer => 32, Role.BellBloom => 24, Role.MudSnail => 23, _ => 38
        };

        private static float MonsterReach(B4Unit unit) => unit.Role switch
        {
            Role.Frog => 20, Role.BarkBeetle => 23, Role.PlowBeast => 22, Role.RootKing => 36,
            Role.RootGnawer => 14, _ => 15
        };

        private bool TryStartMonsterSkill(B4Unit unit, B4Unit opponent)
        {
            if (unit.SkillCooldown > 0) return false;
            if (unit.Role == Role.BurstPod) return TryStartBurstPod(unit, opponent);
            if (unit.Role is Role.PlowBeast or Role.ThornWasp) return TryStartEliteSkill(unit, opponent);
            if (unit.Role is Role.PodBug or Role.BellBloom or Role.MudSnail) return TryStartSmallMonsterSkill(unit, opponent);
            if (unit.Role != Role.BarkBeetle && unit.Role != Role.RootKing) return false;
            var aim = opponent?.Position ?? Beacon;
            bool spikes = unit.Role == Role.RootKing && unit.NextRootSpikes;
            float reach = unit.Role == Role.BarkBeetle ? 40 : spikes ? MonsterRootsLength : MonsterQuakeRadius;
            if (Vector2.DistanceSquared(unit.Position, aim) > reach * reach) return false;

            unit.Target = opponent;
            unit.SkillAim = aim;
            Face(unit, aim);
            unit.CastingSkill = true;
            unit.CastingRootSpikes = spikes;
            unit.Windup = unit.WindupLength = unit.Role == Role.BarkBeetle ? .38f : spikes ? .70f : .63f;
            return true;
        }

        private void ReleaseMonsterSkill(B4Unit unit, B4Unit target)
        {
            if (unit.Role is Role.PodBug or Role.BellBloom or Role.MudSnail)
            {
                ReleaseSmallMonsterSkill(unit);
                return;
            }
            if (unit.Role == Role.BurstPod)
            {
                ReleaseBurstPod(unit);
                return;
            }
            if (unit.Role is Role.PlowBeast or Role.ThornWasp)
            {
                ReleaseEliteSkill(unit);
                return;
            }
            if (unit.Role == Role.BarkBeetle)
            {
                unit.GuardTime = MonsterGuardDuration;
                unit.SkillCooldown = 5.2f;
                var shield = MonsterShieldPoint(unit);
                cues.Add(new B4Cue(CueKind.MonsterGuard, shield, shield, unit.Facing));
                return;
            }

            bool spikes = unit.CastingRootSpikes;
            unit.NextRootSpikes = !spikes;
            unit.SkillCooldown = 3.7f;
            StartRecovery(unit, .53f, true);
            var direction = MonsterSkillDirection(unit);
            var cue = spikes ? CueKind.MonsterRoots : CueKind.MonsterQuake;
            cues.Add(new B4Cue(cue, unit.Position, unit.Position + direction, unit.Facing));
            int heroDamage = monsterBalance.ScaleAttack(Stage, unit.Role, spikes ? 16 : 19);
            foreach (var hero in units)
                if (hero.Allied && hero.Health > 0 && MonsterSkillHits(unit, hero.Position)) Hurt(hero, heroDamage);
            if (target == null && MonsterSkillHits(unit, Beacon) && DamageBeacon(monsterBalance.ScaleAttack(Stage, unit.Role, spikes ? 9 : 12)))
                cues.Add(new B4Cue(CueKind.BeaconHit, unit.Position, Beacon, unit.Facing));
        }

        public static Vector2 MonsterSkillDirection(B4Unit unit) =>
            Direction(unit.Position, unit.SkillAim, new Vector2(unit.Facing, 0));

        private static bool MonsterSkillHits(B4Unit unit, Vector2 point)
        {
            if (!unit.CastingRootSpikes) return Vector2.DistanceSquared(unit.Position, point) <= MonsterQuakeRadius * MonsterQuakeRadius;
            var offset = point - unit.Position;
            var direction = MonsterSkillDirection(unit);
            float ahead = Vector2.Dot(offset, direction);
            return ahead >= 0 && ahead <= MonsterRootsLength &&
                System.Math.Abs(Vector2.Dot(offset, new Vector2(-direction.Y, direction.X))) <= MonsterRootsWidth / 2;
        }

        public static Vector2 MonsterShieldPoint(B4Unit unit)
        {
            bool bracing = unit.GuardTime > MonsterGuardDuration - MonsterGuardBraceTime;
            return unit.Position + new Vector2(unit.Facing * (bracing ? 14 : 17), -15);
        }

        private B4Unit FindMonsterGuard(B4Unit unit)
        {
            if (unit.Allied) return null;
            if (unit.Role == Role.BarkBeetle && unit.GuardTime > 0) return unit;
            foreach (var beetle in units)
            {
                if (beetle.Role != Role.BarkBeetle || beetle.Health <= 0 || beetle.GuardTime <= 0) continue;
                var offset = unit.Position - beetle.Position;
                var direction = MonsterSkillDirection(beetle);
                float behind = -Vector2.Dot(offset, direction);
                if (behind >= 0 && behind <= 33 && System.Math.Abs(Vector2.Dot(offset, new Vector2(-direction.Y, direction.X))) <= 15)
                    return beetle;
            }
            return null;
        }
    }
}
