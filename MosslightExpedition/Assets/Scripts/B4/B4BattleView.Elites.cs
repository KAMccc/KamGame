using System;
using System.Collections;
using System.IO;
using System.Linq;
using NVector = System.Numerics.Vector2;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private static readonly Color NeedleWarning = new Color32(127, 38, 62, 255);

        private void DrawEliteWarning(B4Unit unit)
        {
            bool plow = unit.Role == Role.PlowBeast;
            var origin = ToGui(plow ? unit.Position : B4Battle.NeedleOrigin(unit));
            var axis = ToGui(plow ? B4Battle.MonsterSkillDirection(unit) : B4Battle.NeedleDirection(unit));
            float length = plow ? B4Battle.PlowLength : B4Battle.NeedleLength;
            float width = plow ? B4Battle.PlowWidth : B4Battle.NeedleWidth;
            float opacity = .17f + .25f * unit.Charge;
            Color tint = plow ? MonsterWarning : NeedleWarning;
            DrawRectFootprint(origin + axis * (length / 2), axis, length, width, tint, opacity, opacity + .25f);
            if (!plow)
                for (int i = 9; i < length; i += 11)
                    SpellLine(origin + axis * i, origin + axis * (i + 5), 1, WithAlpha(tint, opacity + .25f));
        }

        private void DrawThornNeedle(Vector2 from, Vector2 at, float angle, B4Shot shot)
        {
            var lift = new Vector2(0, B4Battle.NeedleHeight);
            float travelled = Vector2.Distance(from, at);
            var forward = travelled > 0 ? (at - from) / travelled : Vector2.zero;
            from = at - lift - forward * Mathf.Min(14, travelled);
            at -= lift;
            SpellLine(from, at, 2, WithAlpha(NeedleWarning, .72f));
            bowArrow.Draw(at, Mathf.Repeat(shot.Age * 3, 1), .52f, angle);
        }

        private void DrawEliteCue(B4Cue cue, Vector2 from, Vector2 at, float angle)
        {
            float age = cue.Age;
            switch (cue.Kind)
            {
                case CueKind.PlowSweep:
                    var forward = (at - from).normalized;
                    var across = new Vector2(-forward.y, forward.x);
                    for (int i = 0; i < 5; i++)
                    {
                        var soil = from + forward * (9 + i * 11) + across * (i % 2 == 0 ? -4 : 4);
                        OneShot(towerDust, soil, age, .34f, i == 2 ? .50f : .33f, angle, opacity: .78f);
                    }
                    break;
                case CueKind.PlowContact:
                    OneShot(foxShieldThump, from - Vector2.up * 6, age, .22f, .28f, angle);
                    OneShot(towerDust, from, age, .34f, .45f, angle);
                    break;
                case CueKind.NeedleRelease:
                    OneShot(goldGlint, from, age, .18f, .40f, angle);
                    break;
                case CueKind.NeedleContact:
                    OneShot(bladeContact, at, age, .24f, .38f, angle);
                    break;
            }
        }

        private IEnumerator CaptureElitePreview(string directory)
        {
            Application.runInBackground = true;
            captureFrozen = true;
            page = TownPage.Battle;
            foreach (var (role, stage, wave, release, contact) in new[]
            {
                (Role.PlowBeast, 6, 3, CueKind.PlowSweep, CueKind.PlowContact),
                (Role.ThornWasp, 5, 3, CueKind.NeedleRelease, CueKind.NeedleContact)
            })
            {
                for (int bearing = 0; bearing < 8; bearing++)
                {
                    const float step = 1f / 60;
                    bool plow = role == Role.PlowBeast;
                    battle.Reset(B4DirectionFixture.Roster, stage);
                    B4Unit elite = null;
                    for (int frame = 0; frame < 7200 && elite == null; frame++)
                    {
                        foreach (var unit in battle.Units)
                        {
                            if (unit.Allied) unit.Recovery = 1200;
                            else if (unit.Role == role && unit.Health > 0) elite = unit;
                            else if (battle.Wave != wave) unit.Health = 0;
                            else unit.Recovery = 1200;
                        }
                        if (elite == null) battle.Step(step);
                    }
                    if (elite == null || battle.Wave != wave)
                        throw new InvalidOperationException($"{role} capture could not reach its campaign debut.");

                    var heroes = battle.Units.Where(unit => unit.Allied).ToArray();
                    float angle = bearing * Mathf.PI / 4;
                    var forward = new NVector(Mathf.Cos(angle), Mathf.Sin(angle));
                    var across = new NVector(-forward.Y, forward.X);
                    // A stationary clean shot, with one hero inside and one outside the telegraph edge.
                    elite.Position = new NVector(165, 359);
                    elite.Facing = forward.X < -.01f ? -1 : 1;
                    elite.Recovery = elite.SkillCooldown = elite.Windup = 0;
                    var origin = plow ? elite.Position : B4Battle.NeedleOrigin(elite);
                    heroes[0].Position = origin + forward * (plow ? 39 : 59);
                    heroes[1].Position = origin + forward * (plow ? 57 : 28) + across * (plow ? 9 : 2);
                    heroes[2].Position = origin + forward * (plow ? 33 : 16) + across * (plow ? -25 : -16);
                    heroes[3].Position = new NVector(69, 251);
                    heroes[4].Position = new NVector(283, 253);
                    string path = Path.Combine(directory, role.ToString(), bearing.ToString());
                    Directory.CreateDirectory(path);
                    // Keep two naturally spawned wave members in view during the skill.
                    var others = battle.Units.Where(unit => !unit.Allied && unit != elite).ToArray();
                    for (int i = 0; i < others.Length; i++)
                    {
                        if (i < 2) others[i].Position = new NVector(225 + 30 * i, 417 - 10 * i);
                        else others[i].Health = 0;
                    }
                    bool sawRelease = false, sawContact = false;
                    for (int frame = 0; frame < 100; frame++)
                    {
                        foreach (var unit in battle.Units)
                            if (!unit.Allied && unit != elite && Array.IndexOf(others, unit) < 0)
                                unit.Health = 0;
                        battle.Step(step);
                        animationTime += step;
                        bool released = !sawRelease && battle.Cues.Any(cue => cue.Kind == release);
                        bool contacted = !sawContact && battle.Cues.Any(cue => cue.Kind == contact);
                        if (frame == 35 || released || contacted || (bearing == 0 && frame % 2 == 0))
                        {
                            yield return new WaitForEndOfFrame();
                            string name = frame == 35 ? "windup" : contacted ? "contact" : "release";
                            if (bearing == 0 && frame % 2 == 0) SaveFrame(Path.Combine(path, $"{frame:D3}.png"));
                            if (frame == 35 || released || contacted) SaveFrame(Path.Combine(path, name + ".png"));
                        }
                        sawRelease |= released;
                        sawContact |= contacted;
                    }
                    if (!sawRelease || !sawContact || heroes[2].Health != heroes[2].Maximum ||
                        heroes[1].Health == heroes[1].Maximum ||
                        (heroes[0].Health < heroes[0].Maximum) != plow)
                        throw new InvalidOperationException($"{role} direction {bearing} capture missed its hit or edge case.");
                    Debug.Log($"B4 ELITE {role} STAGE {stage} WAVE {wave} BEARING {bearing} PASS");
                }
            }
            Debug.Log("B4 ELITE CAPTURE PASS");
            Application.Quit(0);
        }
    }
}
