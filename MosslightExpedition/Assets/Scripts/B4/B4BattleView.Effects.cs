using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private BattleFxClip sword, bladeContact, heavyCleave;
        private BattleFxClip foxBashRim, foxShieldThump, foxGuardRim, foxGuardParry, wardBlock;
        private BattleFxClip bowArrow, windArrow, windContact, arcane, arcaneHit, bigOrb, orbBurst;
        private BattleFxClip goldGlint, healSeed, healRange, healMark, healing, towerDust, packScraps;

        private static BattleFxClip LoadFx(string name)
        {
            var clip = new BattleFxClip(name);
            clip.Verify();
            return clip;
        }

        private void LoadCombatEffects()
        {
            sword = LoadFx("B4/sword-slash");
            bladeContact = LoadFx("B4/blade-contact");
            foxBashRim = LoadFx("B4/fox-bash-rim");
            foxShieldThump = LoadFx("B4/fox-shield-thump");
            foxGuardRim = LoadFx("B4/fox-guard-rim");
            foxGuardParry = LoadFx("B4/fox-guard-parry");
            wardBlock = LoadFx("Foundry/ward-block");
            heavyCleave = LoadFx("B4/cleave-sand");
            bowArrow = LoadFx("B4/bow-arrow");
            windArrow = LoadFx("B4/wind-arrow");
            windContact = LoadFx("B4/wind-contact");
            arcane = LoadFx("B4/arcane-flight");
            arcaneHit = LoadFx("B4/violet-contact");
            bigOrb = LoadFx("B4/big-orb");
            orbBurst = LoadFx("B4/orb-burst");
            goldGlint = LoadFx("B4/gold-glint");
            healSeed = LoadFx("B4/heal-seed");
            healRange = LoadFx("B4/heal-range");
            healMark = LoadFx("B4/heal-mark");
            healing = LoadFx("Combat/medicine-pulse");
            towerDust = LoadFx("Foundry/tower-dust");
            packScraps = LoadFx("Foundry/pack-scraps");
        }

        private void DrawWeaponCharge(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            int face = unit.Facing;
            var weapon = ToGui(unit.WeaponPoint(unit.Pose));
            if (DrawPatrolCharge(unit, weapon)) return;
            if (unit.GuardTime > 0)
            {
                float held = battle.FoxGuardDuration - unit.GuardTime;
                float phase = Mathf.Repeat(held / .80f, 1);
                float opacity = Mathf.Clamp01(unit.GuardTime * 9) * Mathf.Lerp(1, .76f, Mathf.Clamp01(held * 4));
                if (unit.HitFlash > 0)
                {
                    phase = 1 - Mathf.Clamp01(unit.HitFlash / B4Unit.HitFlashDuration);
                    opacity = 1;
                }
                foxGuardRim.Draw(ToGui(unit.PoseFeet(unit.Pose)), phase, ActorScale * unit.VisualScale,
                    mirrored: face < 0, opacity: opacity);
                return;
            }
            if (unit.Role == Role.Fox && unit.Pose == B4Pose.AttackRelease)
            {
                OneShot(foxBashRim, ToGui(unit.PoseFeet(unit.Pose)), unit.RecoveryLength - unit.Recovery,
                    .13f, ActorScale * unit.VisualScale, mirrored: face < 0);
                return;
            }

            float charge = unit.Charge;
            if (charge <= .22f || unit.Pose == B4Pose.Hit) return;
            float rise = Mathf.SmoothStep(0, 1, (charge - .22f) / .78f);
            switch (unit.Role)
            {
                case Role.Fox:
                    if (unit.CastingSkill)
                        healSeed.Draw(weapon, charge, .17f + rise * .08f, opacity: rise);
                    break;
                case Role.Badger:
                    if (!unit.CastingSkill) break;
                    if (charge < .81f)
                        goldGlint.Draw(ToGui(unit.WeaponPoint(B4Pose.SkillWind)), charge,
                            .12f + rise * .19f, opacity: Mathf.Sin(rise * Mathf.PI));
                    else
                        heavyCleave.Draw(feet, (charge - .81f) / .19f * (2.99f / 17f),
                            .67f, mirrored: face < 0, opacity: .91f);
                    break;
                case Role.Rabbit:
                    if (unit.CastingSkill)
                        healSeed.Draw(weapon, charge,
                            .12f + rise * .12f, opacity: rise * .75f);
                    break;
                case Role.Owl:
                    bigOrb.Draw(weapon, charge * .49f,
                        unit.CastingSkill ? .14f + rise * .41f : .13f + rise * .12f, opacity: rise);
                    break;
                case Role.Sheep:
                    (unit.CastingSkill ? healSeed : goldGlint).Draw(weapon, charge, .13f + rise * .15f, opacity: rise);
                    break;
            }
        }

        private void DrawShot(B4Shot shot)
        {
            var from = ToGui(shot.Origin);
            var to = ToGui(shot.Aim);
            float p = shot.Progress;
            var at = Vector2.Lerp(from, to, p);
            float angle = Bearing(from, to);
            if (shot.Kind == ShotKind.ThornNeedle)
            {
                DrawThornNeedle(from, at, angle, shot);
                return;
            }
            if (shot.Kind is ShotKind.PodSeed or ShotKind.MudClod)
            {
                DrawSmallMonsterShot(at, angle, shot);
                return;
            }
            if (shot.Role == Role.MouseWizard)
            {
                at.y -= Mathf.Sin(p * Mathf.PI) * 4;
                iceFlight.Draw(at, Mathf.Repeat(shot.Age / .42f, 1),
                    shot.Kind == ShotKind.FrostSeed ? .78f : .53f, angle);
                return;
            }
            if (shot.Role == Role.Rabbit)
            {
                bool fan = shot.Kind == ShotKind.WindArrow;
                (fan ? windArrow : bowArrow).Draw(at, Mathf.Repeat(shot.Age / .60f, 1),
                    fan ? .48f : .42f, angle, tailLength: 5 + Vector2.Distance(from, at));
                return;
            }

            float arc = shot.Kind == ShotKind.PartyHeal ? 9 : 5;
            at.y -= Mathf.Sin(p * Mathf.PI) * arc;
            switch (shot.Kind)
            {
                case ShotKind.BigOrb:
                    bigOrb.Draw(at, Mathf.Repeat(shot.Age / .95f, 1), .65f);
                    break;
                case ShotKind.PartyHeal:
                    DrawBlessingFlight(healSeed, from, to, at, p, arc, .35f);
                    break;
                default:
                    if (shot.Role == Role.Owl)
                        arcane.Draw(at, p, .64f, angle, tailLength: 7 + Vector2.Distance(from, at));
                    else DrawBlessingFlight(goldGlint, from, to, at, p, arc, .22f);
                    break;
            }
        }

        private static void DrawBlessingFlight(BattleFxClip clip, Vector2 from, Vector2 to, Vector2 at,
            float progress, float arc, float scale)
        {
            for (int i = 2; i > 0; i--)
            {
                float trail = progress - i * .10f;
                if (trail < 0) continue;
                var mote = Vector2.Lerp(from, to, trail) - Vector2.up * (Mathf.Sin(trail * Mathf.PI) * arc);
                clip.Draw(mote, trail, scale * (.52f - .12f * i), opacity: .68f - .16f * i);
            }
            clip.Draw(at, progress * .65f, scale);
        }

        private static void OneShot(BattleFxClip clip, Vector2 at, float age, float duration, float scale,
            float angle = 0, bool mirrored = false, float opacity = 1)
        {
            if (age < duration) clip.Draw(at, age / duration, scale, angle, mirrored, opacity);
        }

        private void DrawCue(B4Cue cue)
        {
            var at = ToGui(cue.Point);
            var from = ToGui(cue.Source);
            float age = cue.Age;
            float angle = Bearing(from, at);
            bool left = cue.Facing < 0;
            float tilt = Mathf.Clamp((at.y - from.y) * cue.Facing, -1, 1);
            switch (cue.Kind)
            {
                case CueKind.CatDash:
                case CueKind.CatImpact:
                case CueKind.KnightReady:
                case CueKind.KnightThrust:
                case CueKind.KnightBlock:
                case CueKind.FrostImpact:
                case CueKind.FrostBoltHit:
                    DrawPatrolCue(cue, from, at, angle);
                    break;
                case CueKind.Relic:
                    DrawRelicCue(cue);
                    break;
                case CueKind.MonsterGuardBlock:
                case CueKind.MonsterQuake:
                case CueKind.MonsterRoots:
                    DrawMonsterCue(cue);
                    break;
                case CueKind.PlowSweep:
                case CueKind.PlowContact:
                case CueKind.NeedleRelease:
                case CueKind.NeedleContact:
                case CueKind.NeedleVictim:
                    DrawEliteCue(cue, from, at, angle);
                    break;
                case CueKind.PodRelease:
                case CueKind.PodBurst:
                case CueKind.PodContact:
                case CueKind.GnawContact:
                case CueKind.BellHeal:
                case CueKind.MudRelease:
                case CueKind.MudSplash:
                case CueKind.BurstPodBlast:
                case CueKind.BurstPodContact:
                    DrawSmallMonsterCue(cue, from, at, angle);
                    break;
                case CueKind.ShieldContact:
                    float bashScale = cue.Variant == B4HeroVariant.Giant ? .45f : .37f;
                    OneShot(foxShieldThump, at, age, .23f, bashScale, mirrored: left);
                    if (age >= .025f)
                        OneShot(towerDust, at + Vector2.up * 7, age - .025f, .38f, .48f, opacity: .84f);
                    break;
                case CueKind.Slash:
                    if (cue.Role == Role.CatAssassin) OneShot(catSwipe, from, age, .31f, .46f, angle);
                    else OneShot(sword, from, age, .60f, .72f, tilt * 22, mirrored: left);
                    break;
                case CueKind.SwordContact:
                    OneShot(bladeContact, at, age, .23f, .40f, angle);
                    break;
                case CueKind.HeavyCleave:
                    if (age < .58f)
                        heavyCleave.Draw(from + new Vector2(-cue.Facing * 25, 4), (3 + age / .58f * 14) / 17,
                            .67f, tilt * 9, mirrored: left,
                            opacity: .95f * (1 - Mathf.SmoothStep(0, 1, (age - .18f) / .39f)));
                    break;
                case CueKind.CleaveContact:
                    OneShot(bladeContact, at, age, .24f, .38f, angle, opacity: .82f);
                    break;
                case CueKind.ShotRelease:
                    DrawShotRelease(cue, from, angle);
                    break;
                case CueKind.ArrowHit:
                    OneShot(bladeContact, at, age, .20f, .28f, angle);
                    break;
                case CueKind.WindHit:
                    OneShot(windContact, at, age, .24f, .43f, angle);
                    break;
                case CueKind.ArcaneHit:
                    OneShot(arcaneHit, at, age, .30f, .40f, angle);
                    break;
                case CueKind.OrbBurst:
                    OneShot(orbBurst, at, age, .62f, .48f * cue.Radius / B4Battle.OrbRadius, opacity: .89f);
                    break;
                case CueKind.HolyHit:
                    OneShot(goldGlint, at, age, .24f, .31f * Mathf.Clamp01(1 - age * 3), opacity: Mathf.Clamp01(1 - age * 4));
                    break;
                case CueKind.Heal:
                    OneShot(healing, at, age, .48f, .62f);
                    OneShot(healMark, at - Vector2.up * 14, age, .54f, .71f);
                    break;
                case CueKind.GuardBlock:
                    float guardScale = cue.Variant == B4HeroVariant.Giant ? 1.30f : 1;
                    OneShot(foxGuardParry, at, age, .29f, .30f * guardScale, mirrored: left, opacity: .78f);
                    OneShot(wardBlock, at, age, .28f, .42f * guardScale, mirrored: left, opacity: .70f);
                    break;
                case CueKind.BeaconHit:
                    OneShot(towerDust, at, age, .29f, .54f);
                    break;
                case CueKind.PackOpened:
                    OneShot(packScraps, at - Vector2.up * 7, age, .27f, .60f);
                    if (cue.Variant == B4HeroVariant.Giant)
                        OneShot(towerDust, at, age, .40f, .61f, opacity: .82f);
                    if (cue.Variant == B4HeroVariant.Tiny)
                    {
                        OneShot(goldGlint, at + new Vector2(-9, -1), age, .29f, .16f);
                        OneShot(goldGlint, at + new Vector2(10, -3), age, .26f, .13f);
                    }
                    if (cue.Variant != B4HeroVariant.None && age < .66f)
                    {
                        float opacity = Mathf.Clamp01((.66f - age) / .20f);
                        var tag = new Rect(at.x - 18, at.y - 52 - age * 6, 36, 15);
                        Paper(tag, WithAlpha(VariantColor(cue.Variant), opacity), 3);
                        Label(tag, VariantName(cue.Variant), smallText, WithAlpha(Cream, opacity));
                    }
                    break;
            }
        }

        private void DrawShotRelease(B4Cue cue, Vector2 at, float angle)
        {
            switch (cue.Role)
            {
                case Role.MouseWizard:
                    OneShot(goldGlint, at, cue.Age, .13f, cue.Empowered ? .26f : .17f, angle);
                    break;
                case Role.Rabbit:
                    OneShot(cue.Empowered ? healSeed : goldGlint, at, cue.Age, .13f,
                        cue.Empowered ? .20f : .14f, angle, opacity: .9f * Mathf.Clamp01(1 - cue.Age / .13f));
                    break;
                case Role.Owl:
                    OneShot(bigOrb, at, cue.Age, .12f, cue.Empowered ? .24f : .17f,
                        opacity: .8f * Mathf.Clamp01(1 - cue.Age / .12f));
                    break;
                case Role.Sheep:
                    float fade = Mathf.Clamp01(1 - cue.Age / .19f);
                    (cue.Empowered ? healSeed : goldGlint).Draw(at, cue.Age * 2, .37f * fade, opacity: fade);
                    break;
            }
        }

        private void DrawHealGround(B4Cue cue)
        {
            OneShot(healRange, ToGui(cue.Point), cue.Age, .70f, cue.Radius / 35);
        }
    }
}
