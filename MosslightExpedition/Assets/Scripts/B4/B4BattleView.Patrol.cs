using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private Texture2D[] patrolSequences;
        private BattleFxClip catSwipe, catTrail, catImpact, knightRim, knightThrust, iceFlight, iceImpact, frostField;

        private void LoadPatrolArt()
        {
            patrolSequences = new[] { Asset("cat-assassin-actions"), Asset("hound-knight-actions"), Asset("mouse-wizard-actions") };
            foreach (var atlas in patrolSequences)
                if (atlas.width != ActorCellWidth * 4 || atlas.height != ActorCellHeight * 6 || atlas.filterMode != FilterMode.Point)
                    throw new InvalidOperationException("Unexpected patrol action atlas: " + atlas.name);
            catSwipe = LoadFx("B4/Patrol/cat-swipe");
            catTrail = LoadFx("B4/Patrol/cat-flash-path");
            catImpact = LoadFx("B4/Patrol/cat-contact");
            knightRim = LoadFx("B4/Patrol/knight-rim");
            knightThrust = LoadFx("Combat/duelist-thrust");
            iceFlight = LoadFx("Foundry/chill-flight");
            iceImpact = LoadFx("Foundry/chill-contact");
            frostField = LoadFx("B4/Patrol/frost-field");
        }

        private void DrawPatrolSequence(B4Unit unit, Rect rect, bool defeated)
        {
            int column = defeated ? Mathf.Min(3, (int)(unit.DefeatAge * 7)) : (int)(unit.MotionTime * 12) % 4;
            float v = defeated ? 0 : 5f / 6;
            int face = unit.Facing;
            GUI.DrawTextureWithTexCoords(rect, patrolSequences[(int)unit.Role - (int)Role.CatAssassin],
                new Rect((column + (face < 0 ? 1 : 0)) * .25f, v, face * .25f, 1f / 6), true);
        }

        private void DrawFrostFields()
        {
            foreach (var field in battle.FrostFields)
            {
                float age = B4Battle.FrostDuration - (float)(field.End - battle.CombatTime);
                frostField.Draw(ToGui(field.Point), age / B4Battle.FrostDuration, B4Battle.FrostRadius / 32);
            }
        }

        private void DrawFrostStatus(B4Unit unit)
        {
            var point = ToGui(unit.Position);
            var frost = new Color32(179, 228, 248, 192);
            Fill(new Rect(point.x - 5, point.y - 3, 2, 1), frost);
            Fill(new Rect(point.x + 4, point.y - 5, 2, 1), frost);
        }

        private bool DrawPatrolCharge(B4Unit unit, Vector2 weapon)
        {
            if (!B4Battle.IsPatrolHero(unit.Role)) return false;
            if (unit.Role == Role.HoundKnight && unit.PatrolActive)
                knightRim.Draw(ToGui(unit.WeaponPoint(B4Pose.SkillHold)), Mathf.Repeat(unit.PatrolAge / .80f, 1), .50f,
                    mirrored: unit.Facing < 0, opacity: .86f);
            else if (unit.Charge > .22f && (unit.CastingSkill || unit.Role == Role.MouseWizard))
                goldGlint.Draw(weapon, unit.Charge, .16f + unit.Charge * .10f,
                    opacity: Mathf.Sin(unit.Charge * Mathf.PI) * .75f);
            return true;
        }

        private void DrawPatrolCue(B4Cue cue, Vector2 from, Vector2 at, float angle)
        {
            switch (cue.Kind)
            {
                case CueKind.CatDash:
                    if (cue.Age < .46f)
                    {
                        catTrail.Draw(from + Vector2.up * 12, cue.Age / .46f, 1, angle,
                            horizontalScale: Vector2.Distance(from, at) / 64);
                        OneShot(towerDust, from, cue.Age, .22f, .31f, mirrored: cue.Facing < 0);
                    }
                    break;
                case CueKind.CatImpact:
                    OneShot(catImpact, at, cue.Age, .23f, .52f, angle);
                    break;
                case CueKind.KnightReady:
                    OneShot(goldGlint, at, cue.Age, .21f, .22f);
                    break;
                case CueKind.KnightThrust:
                    OneShot(knightThrust, from, cue.Age, .17f, .64f, angle);
                    break;
                case CueKind.KnightBlock:
                    OneShot(wardBlock, at, cue.Age, .24f, .45f, mirrored: cue.Facing < 0);
                    break;
                case CueKind.FrostImpact:
                case CueKind.FrostBoltHit:
                    OneShot(iceImpact, at, cue.Age, .27f, cue.Kind == CueKind.FrostImpact ? .58f : .42f, angle);
                    break;
            }
        }

        private IEnumerator CapturePatrol(string directory)
        {
            Directory.CreateDirectory(directory);
            Application.runInBackground = true;
            captureFrozen = true;
            OpenPreparation();
            int patrol = B4Preparation.PatrolOffer;
            preparation.SetShopFixture(patrol, patrol, patrol, 0, 1, 2);
            inspectedOffer = 0;
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "patrol-drop-pool.png"));
            inspectedOffer = -1;
            List<Role> rolls = null;
            for (int seed = 1; seed <= 100; seed++)
            {
                preparation = new B4Preparation(seed);
                preparation.SetShopFixture(patrol, patrol, patrol, 0, 1, 2);
                for (int slot = 0; slot < 3; slot++) preparation.TryBuy(slot);
                if (new HashSet<Role>(preparation.Opening).Count == 3)
                {
                    rolls = new List<Role>(preparation.Opening);
                    break;
                }
            }
            if (rolls == null || preparation.Coins != 11)
                throw new InvalidOperationException("Patrol offer did not produce the three expected heroes.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "patrol-shop.png"));
            StartPreparedBattle();
            const float step = 1f / 60;
            for (int frame = 0; frame < 150 && battle.State == BattleState.Opening; frame++) battle.Step(step);
            if (battle.State != BattleState.Active)
                throw new InvalidOperationException("Patrol heroes failed to open the wave.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "patrol-deployed.png"));

            foreach (var role in new[] { Role.CatAssassin, Role.HoundKnight, Role.MouseWizard })
            for (int bearing = 0; bearing < 8; bearing++)
            {
                battle.Reset(rolls);
                for (int frame = 0; frame < 150 && battle.State == BattleState.Opening; frame++) battle.Step(step);
                B4Unit hero = null;
                foreach (var unit in battle.Units)
                {
                    unit.Recovery = 1000;
                    if (unit.Role == role) hero = unit;
                    else unit.Position = new NVector(-120, -120);
                }
                if (hero == null) throw new InvalidOperationException("Missing patrol hero " + role);
                float angle = bearing * Mathf.PI / 4;
                var forward = new NVector(Mathf.Cos(angle), Mathf.Sin(angle));
                hero.Position = new NVector(180, 383);
                hero.Facing = bearing == 6 ? -1 : 1;
                hero.Recovery = hero.SkillCooldown = 0;
                var enemy = new B4Unit(Role.Sprout, hero.Position +
                    forward * (role == Role.MouseWizard ? 48 : 28), 140) { Recovery = 1000 };
                ((List<B4Unit>)battle.Units).Add(enemy);
                for (int frame = 0; frame < 90 && enemy.Health == enemy.Maximum; frame++) battle.Step(step);
                if (enemy.Health == enemy.Maximum) throw new InvalidOperationException("Patrol skill did not hit: " + role);
                for (int frame = 0; frame < (role == Role.MouseWizard ? 13 : 4); frame++) battle.Step(step);
                yield return new WaitForEndOfFrame();
                SaveFrame(Path.Combine(directory, role + "-skill-" + B4DirectionFixture.Labels[bearing] + ".png"));
            }
            Debug.Log("B4 PATROL CAPTURE PASS: new shop pack, purchased deployment, and 24 live directional skills.");
            Application.Quit(0);
        }
    }
}
