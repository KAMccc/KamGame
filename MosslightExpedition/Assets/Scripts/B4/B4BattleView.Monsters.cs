using System;
using System.Collections;
using System.IO;
using NVector = System.Numerics.Vector2;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const int MonsterCellWidth = 112, MonsterCellHeight = 116;
        private const int MonsterFoot = 98;
        private Texture2D monsterSprout, monsterFrog, monsterBeetle, monsterPlow, monsterWasp, monsterBoss;
        private Texture2D monsterPod, monsterGnawer, monsterBell, monsterSnail, monsterBurstPod;
        private Texture2D monsterDamageDisc, monsterDamageStrip;
        private BattleFxClip barkGuard, barkGuardBlock, rootQuake, rootSpike;
        private static readonly Color MonsterDamageColor = new Color32(233, 102, 131, 255);

        private void LoadMonsters()
        {
            monsterSprout = LoadMonsterAtlas("sprout", 2);
            monsterFrog = LoadMonsterAtlas("frog", 2);
            monsterPod = LoadMonsterAtlas("pod-bug", 3);
            monsterGnawer = LoadMonsterAtlas("root-gnawer", 3);
            monsterBell = LoadMonsterAtlas("bell-bloom", 3);
            monsterSnail = LoadMonsterAtlas("mud-snail", 3);
            monsterBurstPod = LoadMonsterAtlas("burst-pod", 3);
            monsterBeetle = LoadMonsterAtlas("beetle", 3);
            monsterPlow = LoadMonsterAtlas("plow-beast", 3);
            monsterWasp = LoadMonsterAtlas("thorn-wasp", 3);
            monsterBoss = LoadMonsterAtlas("root-king", 4, 128);
            barkGuard = LoadPackClip("bark-guard");
            barkGuardBlock = LoadPackClip("bark-guard-block");
            rootQuake = LoadPackClip("root-king-quake");
            rootSpike = LoadPackClip("root-king-spike");
            monsterDamageDisc = CreateMonsterDamageMask(104, 104, circular: true);
            monsterDamageStrip = CreateMonsterDamageMask(128, 32, circular: false);
        }

        private static Texture2D CreateMonsterDamageMask(int width, int height, bool circular)
        {
            var mask = new Texture2D(width, height, TextureFormat.RGBA32, false)
            {
                filterMode = FilterMode.Bilinear,
                wrapMode = TextureWrapMode.Clamp
            };
            var pixels = new Color32[width * height];
            var center = new Vector2(width / 2f, height / 2f);
            for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
            {
                var offset = new Vector2(x + .5f, y + .5f) - center;
                float inside = circular ? center.x - offset.magnitude :
                    Mathf.Min(center.x - Mathf.Abs(offset.x), center.y - Mathf.Abs(offset.y));
                byte alpha = (byte)Mathf.RoundToInt(255 * Mathf.SmoothStep(0, 1, inside / 3f));
                pixels[y * width + x] = new Color32(255, 255, 255, alpha);
            }
            mask.SetPixels32(pixels);
            mask.Apply(false, true);
            return mask;
        }

        private static Color MonsterDamageTint(float charge) => WithAlpha(MonsterDamageColor, Mathf.Lerp(.25f, .38f, charge));

        private void DrawMonsterDamageCircle(Vector2 center, float radius, float charge) =>
            DrawGroundCircle(center, radius, monsterDamageDisc, MonsterDamageTint(charge));

        private void DrawMonsterDamageStrip(Vector2 start, Vector2 axis, float length, float width, float charge)
        {
            var matrix = GUI.matrix;
            var color = GUI.color;
            GUI.matrix = RotatedGui(start, Bearing(Vector2.zero, axis));
            GUI.color = MonsterDamageTint(charge);
            GUI.DrawTexture(new Rect(start.x, start.y - width / 2, length, width), monsterDamageStrip);
            GUI.color = color;
            GUI.matrix = matrix;
        }

        private static Texture2D LoadMonsterAtlas(string name, int rows, int cellWidth = MonsterCellWidth)
        {
            var atlas = Asset("Monsters/" + name);
            if (atlas.width != cellWidth * 4 || atlas.height != MonsterCellHeight * rows || atlas.filterMode != FilterMode.Point)
                throw new InvalidOperationException("Unexpected B4 monster atlas: " + name);
            return atlas;
        }

        private static float MonsterHeight(Role role) => role switch
        {
            Role.RootKing => 84, Role.BarkBeetle => 67, Role.PlowBeast or Role.ThornWasp => 36,
            Role.PodBug or Role.BurstPod => 26, Role.RootGnawer => 23, Role.BellBloom => 29, Role.MudSnail => 24,
            Role.Mushroom => 17, _ => 21
        };

        private static float EnemyBarWidth(Role role) => role switch
        {
            Role.RootKing => 61, Role.BarkBeetle => 49, Role.PlowBeast or Role.ThornWasp => 31, _ => 18
        };

        private void DrawMonster(B4Unit unit, Vector2 position, float bob)
        {
            var atlas = unit.Role switch
            {
                Role.Sprout => monsterSprout, Role.Frog => monsterFrog,
                Role.PodBug => monsterPod, Role.RootGnawer => monsterGnawer, Role.BurstPod => monsterBurstPod,
                Role.BellBloom => monsterBell, Role.MudSnail => monsterSnail,
                Role.BarkBeetle => monsterBeetle, Role.PlowBeast => monsterPlow,
                Role.ThornWasp => monsterWasp, Role.RootKing => monsterBoss, _ => null
            };
            if (atlas == null)
            {
                float height = unit.Windup > 0 ? 14 : 17 + bob;
                float shift = unit.Recovery > .17f ? unit.Facing * 2 : 0;
                GUI.DrawTextureWithTexCoords(new Rect(Mathf.Round(position.x + shift - 10.5f), Mathf.Round(position.y - height), 21, height),
                    mushroom, new Rect(unit.Facing < 0 ? 1 : 0, 0, unit.Facing, 1), true);
                return;
            }

            int row = 0, frame = unit.Role == Role.Sprout ? 1 : 0;
            int skillRow = unit.CastingRootSpikes ? 3 : 2;
            if (unit.GuardTime > 0)
            {
                row = 2;
                frame = unit.GuardTime > B4Battle.MonsterGuardDuration - B4Battle.MonsterGuardBraceTime ? 1 : 2;
            }
            else if (unit.Stun <= 0 && unit.Windup > 0)
            {
                row = unit.CastingSkill || unit.Role == Role.RootGnawer ? skillRow : 1;
                frame = unit.Charge < .48f ? 0 : 1;
            }
            else if (unit.Stun <= 0 && unit.Recovery > 0 && unit.RecoveryLength > 0)
            {
                row = unit.RecoveringSkill || unit.Role == Role.RootGnawer ? skillRow : 1;
                frame = unit.Role != Role.BarkBeetle || !unit.RecoveringSkill
                    ? (unit.Recovery > unit.RecoveryLength * .62f ? 2 : 3) : 3;
            }
            else if (unit.Moving)
                frame = (int)(unit.MotionTime * (unit.Role == Role.RootKing ? 6 : 9)) % 4;

            float v = (float)MonsterCellHeight / atlas.height;
            bool left = unit.Facing < 0;
            int cellWidth = atlas.width / 4;
            GUI.DrawTextureWithTexCoords(new Rect(Mathf.Round(position.x) - cellWidth / 2,
                Mathf.Round(position.y) - MonsterFoot, cellWidth, MonsterCellHeight), atlas,
                new Rect((frame + (left ? 1 : 0)) * .25f, 1 - (row + 1) * v, left ? -.25f : .25f, v), true);
        }

        private void DrawMonsterWarning(B4Unit unit)
        {
            if (!unit.CastingSkill || unit.Windup <= 0) return;
            if (unit.Role is Role.PodBug or Role.BellBloom or Role.MudSnail or Role.BurstPod)
            {
                DrawSmallMonsterWarning(unit);
                return;
            }
            if (unit.Role is Role.PlowBeast or Role.ThornWasp)
            {
                DrawEliteWarning(unit);
                return;
            }
            if (unit.Role != Role.RootKing) return;
            var point = ToGui(unit.Position);
            if (!unit.CastingRootSpikes)
            {
                DrawMonsterDamageCircle(point, B4Battle.MonsterQuakeRadius, unit.Charge);
                return;
            }
            var forward = ToGui(B4Battle.MonsterSkillDirection(unit));
            DrawMonsterDamageStrip(point, forward,
                B4Battle.MonsterRootsLength, B4Battle.MonsterRootsWidth, unit.Charge);
        }

        private void DrawMonsterGuard(B4Unit unit)
        {
            if (unit.Role != Role.BarkBeetle || unit.GuardTime <= 0) return;
            float phase = 1 - unit.GuardTime / B4Battle.MonsterGuardDuration;
            var pivot = ToGui(B4Battle.MonsterShieldPoint(unit));
            barkGuard.Draw(new Vector2(Mathf.Round(pivot.x), Mathf.Round(pivot.y)), phase, 1, mirrored: unit.Facing < 0);
        }

        private void DrawMonsterCue(B4Cue cue)
        {
            var origin = ToGui(cue.Source);
            switch (cue.Kind)
            {
                case CueKind.MonsterGuardBlock:
                    OneShot(barkGuardBlock, origin, cue.Age, .36f, 1, mirrored: cue.Facing < 0);
                    break;
                case CueKind.MonsterQuake:
                    OneShot(rootQuake, origin, cue.Age, .64f, 1);
                    break;
                case CueKind.MonsterRoots:
                    var forward = ToGui(cue.Point - cue.Source);
                    var across = new Vector2(-forward.y, forward.x);
                    for (int i = 0; i < 6; i++)
                    {
                        float age = cue.Age - i * .032f;
                        if (age < 0) continue;
                        var position = origin + forward * (12 + i * 13.2f) + across * ((i % 2 == 0 ? -1 : 1) * 4);
                        OneShot(rootSpike, position, age, .55f, .72f + (i % 3) * .14f, mirrored: forward.x < 0);
                    }
                    break;
            }
        }

        private IEnumerator CaptureMonsterPreview(string directory)
        {
            captureFrozen = true;
            page = TownPage.Battle;
            foreach (var (role, stage, faceLeft) in new[]
            {
                (Role.Sprout, 1, false), (Role.Frog, 2, false), (Role.BarkBeetle, 1, false),
                (Role.BarkBeetle, 1, true), (Role.RootKing, 10, false)
            })
            {
                const float step = 1f / 60;
                battle.Reset(B4DirectionFixture.Roster, stage);
                B4Unit monster = null;
                for (int frame = 0; frame < 24000 && monster == null; frame++)
                {
                    foreach (var unit in battle.Units)
                    {
                        if (unit.Allied) unit.Recovery = 1000;
                        else if (unit.Role == role && unit.Health > 0) monster = unit;
                        else unit.Health = 0;
                    }
                    if (monster == null) battle.Step(step);
                }
                if (monster == null) throw new InvalidOperationException($"Preview could not reach {role}.");
                B4Unit target = null;
                foreach (var unit in battle.Units)
                {
                    if (!unit.Allied) continue;
                    if (unit.Role == Role.Fox) target = unit;
                    unit.Position = unit.Role switch
                    {
                        Role.Fox => new NVector(faceLeft ? 114 : 170, 367),
                        Role.Badger => new NVector(42, 264),
                        Role.Rabbit => new NVector(315, 263),
                        Role.Owl => new NVector(49, 459),
                        _ => new NVector(309, 459)
                    };
                }
                if (target == null) throw new InvalidOperationException("Preview hero did not deploy.");

                monster.Position = new NVector(faceLeft ? 165 : 119, 367);
                target.Health = 500;
                target.Facing = faceLeft ? 1 : -1;
                monster.SkillCooldown = 1000;
                string path = Path.Combine(directory, faceLeft ? "BarkBeetleLeft" : role.ToString());
                Directory.CreateDirectory(path);
                int frames = role == Role.RootKing ? 186 : role == Role.BarkBeetle ? 130 : 60;
                bool sawGuard = false, sawBlock = false, sawQuake = false, sawRoots = false;
                bool sawQuakePreview = false, sawRootsPreview = false;
                for (int frame = 0; frame < frames; frame++)
                {
                    foreach (var unit in battle.Units)
                        if (!unit.Allied && unit != monster) unit.Health = 0;
                    if ((frame == 62 && (role == Role.RootKing || role == Role.BarkBeetle))
                        || (frame == 119 && role == Role.RootKing))
                        monster.SkillCooldown = 0;
                    if (frame == 89 && role == Role.BarkBeetle)
                    {
                        target.Recovery = 0;
                        target.SkillCooldown = 1000;
                    }
                    yield return new WaitForEndOfFrame();
                    SaveFrame(Path.Combine(path, $"{frame:D3}.png"));
                    if (role == Role.RootKing && monster.CastingSkill && monster.Charge >= .6f)
                    {
                        if (monster.CastingRootSpikes && !sawRootsPreview)
                        {
                            SaveFrame(Path.Combine(path, "roots-warning.png"));
                            sawRootsPreview = true;
                        }
                        if (!monster.CastingRootSpikes && !sawQuakePreview)
                        {
                            SaveFrame(Path.Combine(path, "quake-warning.png"));
                            sawQuakePreview = true;
                        }
                    }
                    battle.Step(step);
                    battle.Step(step);
                    animationTime += 2 * step;
                    foreach (var cue in battle.Cues)
                    {
                        sawGuard |= cue.Kind == CueKind.MonsterGuard;
                        sawBlock |= cue.Kind == CueKind.MonsterGuardBlock && cue.Facing == (faceLeft ? -1 : 1);
                        sawQuake |= cue.Kind == CueKind.MonsterQuake;
                        sawRoots |= cue.Kind == CueKind.MonsterRoots;
                    }
                }
                if ((role == Role.BarkBeetle && !(sawGuard && sawBlock)) ||
                    (role == Role.RootKing && !(sawQuake && sawRoots && sawQuakePreview && sawRootsPreview)))
                    throw new InvalidOperationException($"Preview did not see all skill cues for {role}.");
            }
            Debug.Log("B4 MONSTER CAPTURE PASS");
            Application.Quit(0);
        }
    }
}
