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
        private static readonly Color PodWarning = new Color32(154, 73, 27, 255);
        private static readonly Color BurstWarning = new Color32(167, 44, 32, 255);
        private static readonly Color BellWarning = new Color32(95, 125, 46, 255);
        private static readonly Color MudColor = new Color32(80, 50, 61, 255);
        private static readonly Color MudGlint = new Color32(181, 130, 97, 255);
        private static readonly Color Chaff = new Color32(255, 212, 127, 255);

        private void DrawSmallMonsterWarning(B4Unit unit)
        {
            float opacity = .16f + .32f * unit.Charge;
            switch (unit.Role)
            {
                case Role.BurstPod:
                    DrawMonsterDamageCircle(ToGui(unit.Position), B4Battle.BurstPodRadius, unit.Charge);
                    break;
                case Role.PodBug:
                    DrawMonsterDamageCircle(ToGui(unit.SkillAim), B4Battle.PodRadius, unit.Charge);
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
            DrawGroundCircle(center, radius, fireEdge, WithAlpha(tint, opacity + .36f));
            for (int i = 0; i < 4; i++)
            {
                var edge = Polar(Mathf.PI * (.25f + .50f * i));
                SpellLine(center + edge * (radius - 4), center + edge * (radius - .5f), 1.5f, WithAlpha(tint, opacity + .36f));
            }
        }

        private static Vector2 GnawContactPoint(Vector2 feet, Vector2 beacon) =>
            beacon + (feet - beacon).normalized * 11 - Vector2.up * 8;

        private void DrawMonsterForegroundWarnings()
        {
            foreach (var unit in battle.Units)
            {
                if (unit.Health <= 0 || unit.Windup <= 0) continue;
                if (unit.Role == Role.RootGnawer) DrawGnawWarning(unit);
            }
            foreach (var cue in battle.Cues)
                if (cue.Kind == CueKind.PodBurst && cue.Age < .14f)
                    DrawSeedLandingPins(ToGui(cue.Point), .74f * (1 - cue.Age / .14f));
        }

        private static void DrawSeedLandingPins(Vector2 center, float opacity)
        {
            for (int i = 0; i < 4; i++)
            {
                var outward = Polar(Mathf.PI * (.25f + .50f * i));
                var edge = center + outward * (B4Battle.PodRadius - 1);
                var tangent = new Vector2(-outward.y, outward.x);
                SpellLine(edge - tangent * 2, edge + tangent * 2, 2.5f, WithAlpha(PodWarning, opacity));
                SpellLine(edge - tangent, edge + tangent, 1, WithAlpha(Chaff, opacity));
            }
        }

        private static void DrawGnawWarning(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            var beacon = ToGui(B4Battle.Beacon);
            var toward = (beacon - feet).normalized;
            var across = new Vector2(-toward.y, toward.x);
            var edge = GnawContactPoint(feet, beacon);
            var first = edge - across * 4;
            var second = edge + across * 4;
            var tint = WithAlpha(MonsterDamageColor, .42f + .33f * unit.Charge);
            SpellLine(first - toward * 4, first, 2, tint);
            SpellLine(second - toward * 4, second, 2, tint);
        }

        private void DrawMonsterMudAndLandings()
        {
            foreach (var shot in battle.Shots)
            {
                if (shot.Kind == ShotKind.PodSeed)
                    DrawMonsterDamageCircle(ToGui(shot.Destination), B4Battle.PodRadius, 1);
                else if (shot.Kind == ShotKind.MudClod)
                    DrawMonsterCircle(ToGui(shot.Destination), B4Battle.MudRadius, MudColor, .46f);
                else if (shot.Kind == ShotKind.ThornNeedle)
                {
                    var start = ToGui(shot.Origin);
                    var end = ToGui(shot.Destination);
                    var front = Vector2.Lerp(start, end, shot.Progress);
                    var axis = (end - start).normalized;
                    float length = Vector2.Distance(front, end);
                    if (length > 1)
                        DrawMonsterDamageStrip(front, axis, length, B4Battle.NeedleWidth, 1);
                }
            }
            foreach (var patch in battle.MudPatches)
            {
                float remaining = (float)(patch.End - battle.CombatTime);
                float settle = Mathf.Clamp01(remaining / .24f);
                var center = ToGui(patch.Center);
                DrawGroundCircle(center, B4Battle.MudRadius, fireArea, WithAlpha(MudColor, .33f + .26f * settle));
                DrawGroundCircle(center, B4Battle.MudRadius, fireEdge, WithAlpha(MudColor, .84f));
                for (int i = 0; i < 6; i++)
                {
                    float angle = i * (Mathf.PI * 2 / 6) + .26f;
                    var spot = center + Polar(angle) * (9 + i % 3 * 4);
                    float pulse = .48f + .23f * Mathf.Sin((float)battle.CombatTime * 6 + i * 1.4f);
                    Fill(new Rect(Mathf.Round(spot.x), Mathf.Round(spot.y), 4, 1), WithAlpha(MudGlint, pulse));
                }
            }
        }

        private static void DrawMuddyFeet(B4Unit unit)
        {
            var feet = ToGui(unit.Position);
            var tint = WithAlpha(MudColor, .88f);
            Fill(new Rect(Mathf.Round(feet.x - 6), Mathf.Round(feet.y + 1), 4, 2), tint);
            Fill(new Rect(Mathf.Round(feet.x + 3), Mathf.Round(feet.y + 3), 3, 2), tint);
            if (unit.Moving)
            {
                float step = Mathf.Repeat(unit.MotionTime * 3.5f, 1);
                float x = Mathf.Round(feet.x - unit.Facing * (5 + 5 * step));
                Fill(new Rect(x, Mathf.Round(feet.y + 2 - 3 * step), 2, 2), WithAlpha(MudGlint, 1 - step));
            }
        }

        private void DrawSmallMonsterShot(Vector2 at, float angle, B4Shot shot)
        {
            bool pod = shot.Kind == ShotKind.PodSeed;
            at.y -= Mathf.Sin(shot.Progress * Mathf.PI) * (pod ? 17 : 7);
            var previous = GUI.matrix;
            GUI.matrix = RotatedGui(at, angle);
            if (pod)
            {
                Fill(new Rect(at.x - 5, at.y - 2, 9, 4), new Color32(100, 55, 26, 255));
                Fill(new Rect(at.x - 3, at.y - 3, 6, 6), new Color32(189, 100, 37, 255));
                Fill(new Rect(at.x - 2, at.y - 2, 4, 2), Chaff);
            }
            else
            {
                Fill(new Rect(at.x - 5, at.y - 2, 9, 5), MudColor);
                Fill(new Rect(at.x - 3, at.y - 3, 6, 3), MudGlint);
                Fill(new Rect(at.x - 2, at.y - 2, 3, 1), Chaff);
            }
            GUI.matrix = previous;
        }

        private void DrawMonsterGroundCue(B4Cue cue)
        {
            var center = ToGui(cue.Point);
            switch (cue.Kind)
            {
                case CueKind.PlowSweep:
                    var origin = ToGui(cue.Source);
                    DrawPlowImpact(cue, origin, (center - origin).normalized);
                    break;
                case CueKind.PodBurst:
                    DrawImpactRing(cue, center, PodWarning, .24f);
                    break;
                case CueKind.BurstPodBlast:
                    DrawImpactRing(cue, center, BurstWarning, .32f);
                    break;
                case CueKind.BellRing:
                    DrawImpactRing(cue, center, BellWarning, .48f);
                    break;
            }
        }

        private void DrawImpactRing(B4Cue cue, Vector2 center, Color color, float duration)
        {
            if (cue.Age >= duration) return;
            float fade = 1 - cue.Age / duration;
            DrawGroundCircle(center, cue.Radius, fireArea, WithAlpha(color, .25f * fade * fade));
            DrawGroundCircle(center, cue.Radius, fireEdge, WithAlpha(color, .70f * fade));
        }

        private static void DrawMonsterFragments(Vector2 origin, float radius, float age, float duration, int count,
            Color bright, Color dark, float turn = 0)
        {
            if (age >= duration) return;
            float phase = age / duration;
            float reach = radius * (.20f + .69f * phase * (2 - phase));
            float fade = 1 - phase;
            for (int i = 0; i < count; i++)
            {
                var point = origin + Polar(turn + i * Mathf.PI * 2 / count) * (reach * (1 - .11f * (i % 3)));
                float size = i % 2 == 0 ? 3 : 2;
                Fill(new Rect(Mathf.Round(point.x), Mathf.Round(point.y - Mathf.Sin(phase * Mathf.PI) * 3),
                    size, 2), WithAlpha(i % 2 == 0 ? dark : bright, fade * .92f));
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
                    DrawMonsterFragments(at, cue.Radius, cue.Age, .33f, 12, Chaff, BurstWarning, .15f);
                    OneShot(towerDust, at, cue.Age, .31f, .51f, opacity: .62f);
                    break;
                case CueKind.BurstPodContact:
                    OneShot(foxShieldThump, at - Vector2.up * 7, cue.Age, .17f, .23f, angle);
                    break;
                case CueKind.PodBurst:
                    DrawMonsterFragments(at, cue.Radius, cue.Age, .23f, 7, Chaff, PodWarning, .62f);
                    OneShot(towerDust, at, cue.Age, .25f, .41f, opacity: .64f);
                    break;
                case CueKind.PodContact:
                    OneShot(bladeContact, at - Vector2.up * 6, cue.Age, .22f, .21f, angle);
                    break;
                case CueKind.GnawContact:
                    var edge = GnawContactPoint(from, at);
                    OneShot(foxShieldThump, edge, cue.Age, .22f, .27f, angle);
                    DrawMonsterFragments(edge, 12, cue.Age, .25f, 5, Chaff, PodWarning, angle * Mathf.Deg2Rad);
                    break;
                case CueKind.BellHeal:
                    OneShot(healMark, at - Vector2.up * 12, cue.Age, .47f, .41f);
                    DrawMonsterFragments(at, 10, cue.Age, .33f, 5, Chaff, BellWarning);
                    break;
                case CueKind.MudRelease:
                    OneShot(towerDust, from, cue.Age, .20f, .23f, angle);
                    break;
                case CueKind.MudSplash:
                    DrawMonsterFragments(at, B4Battle.MudRadius, cue.Age, .29f, 8, MudGlint, MudColor, .28f);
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
            bool mud = role == Role.MudSnail;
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
            bool sawWarning = false, sawImpact = false, sawRelease = false, sawFlight = false, sawMudExpire = false;
            int frames = mud ? 168 : gnaw ? 110 : 105;
            for (int frame = 0; frame < frames; frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied && unit != monster && Array.IndexOf(companions, unit) < 0) unit.Health = 0;
                battle.Step(step);
                animationTime += step;
                bool warning = !sawWarning && monster.Windup > 0 && monster.Charge >= .60f;
                bool hit = !sawImpact && battle.Cues.Any(cue => cue.Kind == impact);
                var flight = pod || mud ? battle.Shots.FirstOrDefault(shot => shot.Role == role) : null;
                bool released = !sawRelease && flight != null;
                bool airborne = !sawFlight && flight != null && flight.Progress >= .35f;
                bool cleared = mud && sawImpact && !sawMudExpire && battle.MudPatches.Count == 0;
                if (warning || hit || released || airborne || cleared || (bearing == 0 && frame % 2 == 0))
                {
                    yield return new WaitForEndOfFrame();
                    if (bearing == 0 && frame % 2 == 0) SaveFrame(Path.Combine(path, $"{frame:D3}.png"));
                    if (warning) SaveFrame(Path.Combine(path, "windup.png"));
                    if (hit) SaveFrame(Path.Combine(path, "contact.png"));
                    if (released) SaveFrame(Path.Combine(path, "release.png"));
                    if (airborne) SaveFrame(Path.Combine(path, "flight.png"));
                    if (cleared) SaveFrame(Path.Combine(path, "cleared.png"));
                }
                if (hit && mud && (!battle.InMonsterMud(heroes[0].Position) || battle.InMonsterMud(heroes[2].Position)))
                    throw new InvalidOperationException($"{role} bearing {bearing} has a mud boundary mismatch.");
                sawWarning |= warning;
                sawImpact |= hit;
                sawRelease |= released;
                sawFlight |= airborne;
                sawMudExpire |= cleared;
            }
            if (!sawWarning || !sawImpact || heroes[2].Health != heroes[2].Maximum ||
                ((pod || burst) && (heroes[0].Health == heroes[0].Maximum || heroes[1].Health == heroes[1].Maximum)) ||
                (gnaw && battle.BeaconHealth == battle.BeaconLimit) ||
                (bell && companions.Length < 2) ||
                ((pod || mud) && (!sawRelease || !sawFlight)) || (mud && !sawMudExpire))
                throw new InvalidOperationException($"{role} bearing {bearing} capture missed its hit or edge case.");
            Debug.Log($"B4 SMALL {role} STAGE {stage} WAVE {wave} BEARING {bearing} PASS");
        }
    }
}
