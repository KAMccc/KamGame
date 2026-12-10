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
        private static readonly Color PodWarning = new Color32(166, 58, 28, 255);
        private static readonly Color BellWarning = new Color32(95, 125, 46, 255);
        private static readonly Color MudColor = new Color32(91, 51, 53, 255);

        private void DrawSmallMonsterWarning(B4Unit unit)
        {
            float opacity = .16f + .32f * unit.Charge;
            switch (unit.Role)
            {
                case Role.BurstPod:
                    DrawMonsterCircle(ToGui(unit.Position), B4Battle.BurstPodRadius, PodWarning, opacity);
                    break;
                case Role.PodBug:
                    DrawMonsterCircle(ToGui(unit.SkillAim), B4Battle.PodRadius, PodWarning, opacity);
                    break;
                case Role.BellBloom:
                    DrawMonsterCircle(ToGui(unit.Position), B4Battle.BellRadius, BellWarning, opacity * .76f);
                    break;
                case Role.MudSnail:
                    DrawMonsterCircle(ToGui(unit.SkillAim), B4Battle.MudRadius, MudColor, opacity);
                    break;
            }
        }

        private void DrawMonsterCircle(Vector2 center, float radius, Color tint, float opacity)
        {
            DrawGroundCircle(center, radius, fireArea, WithAlpha(tint, opacity * .55f));
            DrawGroundCircle(center, radius, fireEdge, WithAlpha(tint, opacity + .20f));
        }

        private static void DrawGnawWarning(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            var toward = (ToGui(B4Battle.Beacon) - feet).normalized;
            var side = new Vector2(-toward.y, toward.x);
            var tint = WithAlpha(PodWarning, .28f + .57f * unit.Charge);
            var front = feet + toward * 10;
            SpellLine(front - toward * 5 + side * 5, front, 2, tint);
            SpellLine(front - toward * 5 - side * 5, front, 2, tint);
        }

        private void DrawMonsterMudAndLandings()
        {
            foreach (var shot in battle.Shots)
            {
                if (shot.Kind == ShotKind.PodSeed)
                    DrawMonsterCircle(ToGui(shot.Destination), B4Battle.PodRadius, PodWarning, .46f);
                else if (shot.Kind == ShotKind.MudClod)
                    DrawMonsterCircle(ToGui(shot.Destination), B4Battle.MudRadius, MudColor, .46f);
            }
            foreach (var patch in battle.MudPatches)
            {
                float fade = Mathf.Clamp01((float)(patch.End - battle.CombatTime) / .28f);
                var center = ToGui(patch.Center);
                DrawGroundCircle(center, B4Battle.MudRadius, fireArea, WithAlpha(MudColor, .64f * fade));
                DrawGroundCircle(center, B4Battle.MudRadius, fireEdge, WithAlpha(MudColor, .90f * fade));
                for (int i = 0; i < 6; i++)
                {
                    float angle = i * (Mathf.PI * 2 / 6) + .26f;
                    var spot = center + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * (8 + i % 3 * 4);
                    Fill(new Rect(Mathf.Round(spot.x), Mathf.Round(spot.y), 3, 2), WithAlpha(MudColor, .31f * fade));
                }
            }
        }

        private static void DrawMuddyFeet(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            var tint = WithAlpha(MudColor, unit.Moving ? .85f : .55f);
            Fill(new Rect(Mathf.Round(feet.x - 6), Mathf.Round(feet.y + 1), 4, 2), tint);
            Fill(new Rect(Mathf.Round(feet.x + 3), Mathf.Round(feet.y + 3), 3, 2), tint);
        }

        private void DrawSmallMonsterShot(Vector2 at, float angle, B4Shot shot)
        {
            bool pod = shot.Kind == ShotKind.PodSeed;
            at.y -= Mathf.Sin(shot.Progress * Mathf.PI) * (pod ? 17 : 7);
            if (pod)
                healSeed.Draw(at, Mathf.Repeat(shot.Age * 3, 1), .54f, angle);
            else
            {
                Fill(new Rect(Mathf.Round(at.x - 3), Mathf.Round(at.y - 2), 6, 4), MudColor);
                Fill(new Rect(Mathf.Round(at.x - 2), Mathf.Round(at.y - 3), 3, 2), new Color32(159, 103, 73, 255));
            }
        }

        private void DrawSmallMonsterCue(B4Cue cue, Vector2 from, Vector2 at, float angle)
        {
            switch (cue.Kind)
            {
                case CueKind.PodRelease:
                    OneShot(goldGlint, from, cue.Age, .16f, .29f, angle);
                    break;
                case CueKind.BurstPodBlast:
                    OneShot(towerDust, at, cue.Age, .40f, .9f);
                    OneShot(stoneImpact, at, cue.Age, .30f, .64f);
                    break;
                case CueKind.PodBurst:
                    OneShot(towerDust, at, cue.Age, .36f, .56f, opacity: .89f);
                    OneShot(stoneImpact, at, cue.Age, .26f, .44f);
                    break;
                case CueKind.PodContact:
                    OneShot(bladeContact, at - Vector2.up * 6, cue.Age, .22f, .21f, angle);
                    break;
                case CueKind.GnawContact:
                    var edge = at + (from - at).normalized * 8;
                    OneShot(foxShieldThump, edge, cue.Age, .28f, .29f, angle);
                    break;
                case CueKind.BellRing:
                    OneShot(healRange, at, cue.Age, .66f, cue.Radius / 35, opacity: .64f);
                    break;
                case CueKind.BellHeal:
                    OneShot(healMark, at - Vector2.up * 8, cue.Age, .58f, .56f);
                    break;
                case CueKind.MudRelease:
                    OneShot(towerDust, from, cue.Age, .20f, .23f, angle);
                    break;
                case CueKind.MudSplash:
                    OneShot(towerDust, at, cue.Age, .30f, .46f, opacity: .78f);
                    break;
            }
        }

        private IEnumerator CaptureSmallMonsterPreview(string directory)
        {
            Application.runInBackground = true;
            captureFrozen = true;
            page = TownPage.Battle;
            foreach (var (role, stage, wave, impact) in new[]
            {
                (Role.PodBug, 4, 1, CueKind.PodBurst), (Role.RootGnawer, 5, 1, CueKind.GnawContact),
                (Role.BellBloom, 4, 1, CueKind.BellHeal), (Role.MudSnail, 6, 1, CueKind.MudSplash),
                (Role.BurstPod, 7, 1, CueKind.BurstPodBlast)
            })
            {
                int bearings = role == Role.BellBloom ? 1 : 8;
                for (int bearing = 0; bearing < bearings; bearing++)
                    yield return CaptureSmallMonsterBearing(directory, role, stage, wave, bearing, impact);
            }
            Debug.Log("B4 SMALL MONSTER CAPTURE PASS");
            Application.Quit(0);
        }

        private IEnumerator CaptureSmallMonsterBearing(string directory, Role role, int stage, int wave, int bearing, CueKind impact)
        {
            const float step = 1f / 60;
            battle.Reset(B4DirectionFixture.Roster, stage);
            B4Unit monster = null;
            for (int frame = 0; frame < 7200 && monster == null; frame++)
            {
                foreach (var unit in battle.Units)
                {
                    if (unit.Allied) unit.Recovery = 1200;
                    else if (unit.Role == role && unit.Health > 0) monster = unit;
                    else if (battle.Wave != wave) unit.Health = 0;
                    else unit.Recovery = 1200;
                }
                if (role == Role.BellBloom && battle.Wave == wave &&
                    battle.Units.Count(unit => !unit.Allied && unit.Health > 0) >= 2)
                    monster = battle.SpawnMonster(role, B4Battle.Beacon);
                if (monster == null) battle.Step(step);
            }
            if (monster == null || battle.Wave != wave)
                throw new InvalidOperationException($"{role} capture could not reach its campaign debut.");

            var heroes = battle.Units.Where(unit => unit.Allied).ToArray();
            var companions = battle.Units.Where(unit => !unit.Allied && unit != monster && unit.Health > 0).Take(3).ToArray();
            float angle = bearing * Mathf.PI / 4;
            var forward = new NVector(Mathf.Cos(angle), Mathf.Sin(angle));
            var across = new NVector(-forward.Y, forward.X);
            bool gnaw = role == Role.RootGnawer;
            bool bell = role == Role.BellBloom;
            bool pod = role == Role.PodBug;
            bool burst = role == Role.BurstPod;
            monster.Position = gnaw ? B4Battle.Beacon - forward * 32 : new NVector(173, 360);
            monster.Facing = forward.X < -.01f ? -1 : 1;
            monster.Recovery = monster.SkillCooldown = monster.Windup = 0;
            var aim = monster.Position + forward * (pod ? 61 : burst ? 15 : 42);
            heroes[0].Position = gnaw ? B4Battle.Beacon + across * 20 : aim;
            heroes[1].Position = gnaw ? B4Battle.Beacon - across * 29 : aim + across * (pod || burst ? 12 : 20);
            heroes[2].Position = gnaw ? B4Battle.Beacon - forward * 48 : aim - across * (burst ? 27 : pod ? 20 : 28);
            heroes[3].Position = new NVector(74, 220);
            heroes[4].Position = new NVector(280, 225);
            for (int i = 0; i < companions.Length; i++)
            {
                companions[i].Position = bell ? monster.Position + new NVector(19 + i * 12, -12 + i * 13) :
                    new NVector(209 + i * 24, 426 - i * 8);
                if (bell) companions[i].Health -= 15;
            }

            string path = Path.Combine(directory, role.ToString(), bearing.ToString());
            Directory.CreateDirectory(path);
            bool sawWarning = false, sawImpact = false;
            for (int frame = 0; frame < (gnaw ? 110 : 105); frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied && unit != monster && Array.IndexOf(companions, unit) < 0) unit.Health = 0;
                battle.Step(step);
                animationTime += step;
                bool warning = !sawWarning && monster.Windup > 0 && monster.Charge >= .60f;
                bool hit = !sawImpact && battle.Cues.Any(cue => cue.Kind == impact);
                if (warning || hit || (bearing == 0 && frame % 2 == 0))
                {
                    yield return new WaitForEndOfFrame();
                    if (bearing == 0 && frame % 2 == 0) SaveFrame(Path.Combine(path, $"{frame:D3}.png"));
                    if (warning) SaveFrame(Path.Combine(path, "windup.png"));
                    if (hit) SaveFrame(Path.Combine(path, "contact.png"));
                }
                sawWarning |= warning;
                sawImpact |= hit;
            }
            if (!sawWarning || !sawImpact || heroes[2].Health != heroes[2].Maximum ||
                ((pod || burst) && (heroes[0].Health == heroes[0].Maximum || heroes[1].Health == heroes[1].Maximum)) ||
                (gnaw && battle.BeaconHealth == battle.BeaconLimit) ||
                (bell && companions.Length < 2) ||
                (role == Role.MudSnail && (!battle.InMonsterMud(heroes[0].Position) || battle.InMonsterMud(heroes[2].Position))))
                throw new InvalidOperationException($"{role} bearing {bearing} capture missed its hit or edge case.");
            Debug.Log($"B4 SMALL {role} STAGE {stage} WAVE {wave} BEARING {bearing} PASS");
        }
    }
}
