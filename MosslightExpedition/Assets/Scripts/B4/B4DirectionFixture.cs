using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;

namespace Mosslight.B4
{
    // Shared by the model regression and the opt-in Windows capture.
    internal sealed class B4DirectionFixture
    {
        public const float Step = 1f / 60;
        public static readonly IReadOnlyList<Role> Roster = Array.AsReadOnly(new[]
        {
            Role.Fox, Role.Badger, Role.Owl, Role.Rabbit, Role.Sheep,
        });
        public static readonly string[] Labels = { "E", "SE", "S", "SW", "W", "NW", "N", "NE" };
        public readonly B4Battle Battle = new B4Battle(seed: 7);
        public readonly B4Unit Hero, Target;
        public readonly Vector2 Direction;
        public readonly bool Skill;

        public B4DirectionFixture(Role role, bool skill, int direction, B4TalentLoadout? talents = null,
            B4HeroVariant variant = B4HeroVariant.None)
        {
            Battle.Reset(Roster, talents: talents.GetValueOrDefault());
            Skill = skill;
            float angle = direction * (float)Math.PI / 4;
            Direction = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
            for (int i = 0; i < 150 && Battle.State == BattleState.Opening; i++) Battle.Step(Step);
            Hero = Battle.Units.Single(unit => unit.Role == role);
            if (variant != B4HeroVariant.None)
            {
                var units = (List<B4Unit>)Battle.Units;
                var replacement = new B4Unit(role, Hero.Position, Hero.Maximum, variant);
                units[units.IndexOf(Hero)] = replacement;
                Hero = replacement;
            }
            Target = skill && role == Role.Sheep ? Battle.Units.Single(unit => unit.Role == Role.Badger)
                : Battle.Units.Single(unit => !unit.Allied);
            foreach (var unit in Battle.Units)
            {
                unit.Position = new Vector2(-1000);
                unit.Recovery = unit.Cooldown = unit.SkillCooldown = 90;
            }

            Hero.Position = new Vector2(65, 87);
            Hero.Facing = direction == 6 ? -1 : 1;
            Hero.Recovery = Hero.Cooldown = 0;
            if (skill) Hero.SkillCooldown = 0;
            Target.Position = Hero.Position + Direction * (role <= Role.Badger ? 20 : 45);
            if (Target.Allied) Target.Health = 12;
        }

        public B4Cue AdvanceToRelease()
        {
            var kind = Hero.Role switch
            {
                Role.Fox => Skill ? CueKind.GuardReady : CueKind.Shield,
                Role.Badger => Skill ? CueKind.HeavyCleave : CueKind.Slash,
                _ => CueKind.ShotRelease
            };
            for (int i = 0; i < 40; i++)
            {
                Battle.Step(Step);
                var cue = Battle.Cues.FirstOrDefault(item => item.Kind == kind);
                if (cue != null) return cue;
            }
            throw new InvalidOperationException($"Missing directional release for {Hero.Role}, skill={Skill}, {Direction}.");
        }

        public B4Cue AdvanceToImpact()
        {
            var kind = Hero.Role switch
            {
                Role.Fox => Skill ? CueKind.GuardBlock : CueKind.ShieldContact,
                Role.Badger => Skill ? CueKind.CleaveContact : CueKind.SwordContact,
                Role.Owl => Skill ? CueKind.OrbBurst : CueKind.ArcaneHit,
                Role.Rabbit => Skill ? CueKind.WindHit : CueKind.ArrowHit,
                _ => Skill ? CueKind.HealArea : CueKind.HolyHit
            };
            if (kind == CueKind.GuardBlock) Battle.Hurt(Hero, 20);
            for (int i = 0; i < 45; i++)
            {
                var cue = Battle.Cues.FirstOrDefault(item => item.Kind == kind);
                if (cue != null) return cue;
                Battle.Step(Step);
            }
            throw new InvalidOperationException($"Missing directional impact for {Hero.Role}, skill={Skill}, {Direction}.");
        }
    }
}
