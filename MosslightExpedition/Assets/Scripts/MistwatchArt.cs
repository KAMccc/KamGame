using UnityEngine;

namespace Mosslight
{
    internal sealed class MistwatchArt
    {
        private readonly Texture2D[][] allies = ReadActors(new[] { "ally_guard", "ally_ranger", "ally_spark", "ally_medic",
            "SecondBatch/hero_monk", "SecondBatch/hero_duelist", "SecondBatch/hero_bannerman" });
        private readonly Texture2D[][] enemies = ReadActors(new[] { "enemy_grub", "enemy_spitter", "enemy_brute", "enemy_warden",
            "enemy_brute", "SecondBatch/monster_tank", "SecondBatch/monster_floatingball", "SecondBatch/monster_worm" });
        // Top-left coordinates of the support points supplied with the original sprite slices.
        private static readonly Vector2[][] NewAllyFeet =
        {
            new[] { new Vector2(17, 31), new Vector2(20, 29), new Vector2(14, 31) },
            new[] { new Vector2(15, 31), new Vector2(25.5f, 30), new Vector2(14.5f, 31) },
            new[] { new Vector2(32, 62), new Vector2(36.5f, 63), new Vector2(29.5f, 63) },
        };
        private static readonly Vector2[][] NewEnemyFeet =
        {
            new[] { new Vector2(19, 31), new Vector2(27, 31), new Vector2(24, 31) },
            new[] { new Vector2(14, 28), new Vector2(14.5f, 23), new Vector2(12, 28), new Vector2(17, 29) },
            new[] { new Vector2(21, 30), new Vector2(29.5f, 31), new Vector2(20, 30) },
        };
        // Coordinates in the unmirrored source art, top-left origin. The attack entries use the actual strike/cast frame.
        private static readonly Vector2[] AllyBody =
        {
            new Vector2(.49f, .51f), new Vector2(.48f, .42f), new Vector2(.43f, .47f), new Vector2(.48f, .53f),
            new Vector2(.58f, .49f), new Vector2(.58f, .47f), new Vector2(.47f, .66f),
        };
        private static readonly Vector2[] AllyAttack =
        {
            new Vector2(.80f, .54f), new Vector2(.87f, .29f), new Vector2(.92f, .33f), new Vector2(.78f, .31f),
            new Vector2(.10f, .39f), new Vector2(.03f, .27f), new Vector2(.25f, .84f),
        };
        private static readonly Vector2[] EnemyBody =
        {
            new Vector2(.61f, .61f), new Vector2(.50f, .42f), new Vector2(.62f, .47f), new Vector2(.53f, .56f),
            new Vector2(.62f, .47f), new Vector2(.51f, .66f), new Vector2(.46f, .47f), new Vector2(.45f, .62f),
        };
        private static readonly Vector2[] EnemyAttack =
        {
            new Vector2(.86f, .58f), new Vector2(.58f, .65f), new Vector2(.83f, .50f), new Vector2(.79f, .57f),
            new Vector2(.85f, .50f), new Vector2(.10f, .76f), new Vector2(.30f, .44f), new Vector2(.08f, .59f),
        };
        private readonly Texture2D guardStrike = Load("ally_guard_strike");
        private readonly Texture2D grubStrike = Load("enemy_grub_strike");
        private readonly Texture2D bruteStrike = Load("enemy_brute_strike");
        private readonly Texture2D wardenStrike = Load("enemy_warden_strike");
        private readonly Texture2D arrow = Load("shot_arrow");
        public readonly Texture2D ArrowContact = Load("shot_arrow_contact");
        internal const int ArrowContactColumns = 4;
        internal const int ArrowContactRows = 3;
        internal const int ArrowContactCell = 32;
        private readonly Texture2D fireball = Load("shot_ember");
        private readonly Texture2D spore = Load("shot_spore");
        private readonly Texture2D tincture = Load("shot_tincture");
        private readonly Texture2D wardBolt = Load("shot_ward");
        private readonly Texture2D lantern = Load("pack_lantern");
        private readonly Texture2D lanternOpen = Load("pack_lantern_open");
        private readonly Texture2D ember = Load("pack_ember");
        private readonly Texture2D emberOpen = Load("pack_ember_open");
        public readonly Texture2D Floor = Load("sand_tile");
        public readonly Texture2D Decal = Load("ground_decal");
        public readonly Texture2D Reed = Load("reed");
        public readonly Texture2D Brush = Load("brush");
        public readonly Texture2D Slate = Load("slate");
        public readonly Texture2D TowerIdle = Load("tower_idle");
        public readonly Texture2D Tower = Load("tower");
        public readonly Texture2D TowerRuin = Load("tower_ruin");
        public readonly Texture2D Primary = Load("button_primary");
        public readonly Texture2D Secondary = Load("button_secondary");
        public readonly Texture2D Meter = Load("meter");

        public Texture2D Unit(bool ally, int kind, int pose)
        {
            var frames = (ally ? allies : enemies)[kind];
            return frames[pose] ?? frames[0];
        }

        public Texture2D MeleeStrike(Fighter fighter) => fighter.IsAlly ? (fighter.Kind == (int)Role.Guard ? guardStrike : null) : (Enemy)fighter.Kind switch
        {
            Enemy.Grub => grubStrike,
            Enemy.Brute => bruteStrike,
            Enemy.Warden => wardenStrike,
            _ => null,
        };

        public Texture2D Projectile(ImpactKind kind) => kind switch
        {
            ImpactKind.Arrow => arrow,
            ImpactKind.Ember => fireball,
            ImpactKind.Spore => spore,
            ImpactKind.WardBolt => wardBolt,
            ImpactKind.Heal or ImpactKind.Tincture => tincture,
            _ => null,
        };

        public Texture2D Pack(Role role, bool open)
        {
            bool magic = role == Role.Medic || role == Role.Spark;
            return magic ? open ? emberOpen : ember : open ? lanternOpen : lantern;
        }

        public void Verify()
        {
            for (int i = 0; i < 4; i++)
            {
                if (Unit(true, i, 0) == null || Unit(false, i, 0) == null)
                    throw new System.InvalidOperationException($"Missing Mistwatch actor texture {i}");
                if (i == 3) continue;
                for (int pose = 1; pose < 4; pose++)
                    if (allies[i][pose] == null || enemies[i][pose] == null)
                        throw new System.InvalidOperationException($"Missing Mistwatch actor texture {i}, pose {pose}");
            }
            VerifyFrames(allies, (int)Role.Monk);
            VerifyFrames(enemies, (int)Enemy.Turtle);
            if (Floor == null || Tower == null || TowerIdle == null || TowerRuin == null || lantern == null || ember == null ||
                lanternOpen == null || emberOpen == null || Primary == null || Secondary == null ||
                Meter == null || Decal == null || Reed == null || Brush == null || Slate == null)
                throw new System.InvalidOperationException("Missing Mistwatch battlefield texture");
            if (Floor.wrapMode != TextureWrapMode.Repeat)
                throw new System.InvalidOperationException("Marsh terrain needs repeat wrapping");
            if (guardStrike == null || grubStrike == null || bruteStrike == null || wardenStrike == null ||
                arrow == null || fireball == null || spore == null || tincture == null || wardBolt == null)
                throw new System.InvalidOperationException("Missing integrated melee attack frame or projectile sprite");
            if (ArrowContact == null || ArrowContact.width != ArrowContactColumns * ArrowContactCell ||
                ArrowContact.height != ArrowContactRows * ArrowContactCell || ArrowContact.filterMode != FilterMode.Point)
                throw new System.InvalidOperationException("The arrow contact atlas requires 4 by 3 point-filtered frames of 32 pixels.");
        }

        private static void VerifyFrames(Texture2D[][] actors, int start)
        {
            for (int i = start; i < actors.Length; i++)
                for (int pose = 0; pose < actors[i].Length; pose++)
                    if (actors[i][pose] == null)
                        throw new System.InvalidOperationException($"Missing second-batch texture {i}, pose {pose}");
        }

        public (Texture2D Image, Rect Bounds, bool Mirrored) FighterFrame(Rect rect, Fighter unit, int pose,
            bool strike, bool facingRight)
        {
            bool secondBatch = unit.IsAlly ? unit.Kind >= (int)Role.Monk : unit.Kind >= (int)Enemy.Turtle;
            if (!secondBatch)
            {
                var image = Unit(unit.IsAlly, unit.Kind, pose);
                var fit = pose == 1 && unit.AttacksInMelee ? Unit(unit.IsAlly, unit.Kind, 0) : image;
                var painted = (strike ? MeleeStrike(unit) : null) ?? image;
                return (painted, FitActor(rect, painted, fit), !facingRight);
            }

            bool isMote = !unit.IsAlly && unit.Kind == (int)Enemy.Mote;
            int frameIndex = isMote ? pose switch { 1 => 2, 2 => 3, 3 => 4, 4 => 1, _ => 0 } : pose;
            var frame = Unit(unit.IsAlly, unit.Kind, frameIndex);
            if (frame == null) return (null, rect, facingRight);
            var idle = Unit(unit.IsAlly, unit.Kind, 0);
            float scale = Mathf.Min(rect.width / idle.width, rect.height / idle.height);
            var anchors = unit.IsAlly ? NewAllyFeet[unit.Kind - (int)Role.Monk] : NewEnemyFeet[unit.Kind - (int)Enemy.Turtle];
            Vector2 foot = frameIndex < anchors.Length ? anchors[frameIndex] : new Vector2(frame.width * 0.5f, frame.height);
            float left = rect.center.x - (facingRight ? frame.width - foot.x : foot.x) * scale;
            return (frame, new Rect(left, rect.yMax - foot.y * scale, frame.width * scale, frame.height * scale), facingRight);
        }

        public static Vector2 FighterMount(Fighter unit, Rect bounds, bool mirrored, bool attack)
        {
            var uv = unit.IsAlly ? (attack ? AllyAttack : AllyBody)[unit.Kind] : (attack ? EnemyAttack : EnemyBody)[unit.Kind];
            return new Vector2(bounds.x + bounds.width * (mirrored ? 1 - uv.x : uv.x), bounds.y + bounds.height * uv.y);
        }

        public static Rect FitActor(Rect rect, Texture2D image, Texture2D fitFrame = null)
        {
            if (image == null) return rect;
            var frame = fitFrame ?? image;
            float aspect = (float)frame.width / frame.height;
            float height = Mathf.Min(rect.width / aspect, rect.height);
            float width = image.width * height / image.height;
            return new Rect(rect.center.x - width / 2, rect.yMax - height, width, height);
        }

        public static void PaintActor(Rect rect, Texture2D image, bool facingRight, Color tint, Texture2D fitFrame = null) =>
            PaintFrame(FitActor(rect, image, fitFrame), image, !facingRight, tint);

        public static void PaintFrame(Rect fitted, Texture2D image, bool mirrored, Color tint)
        {
            if (image == null) return;
            Color previous = GUI.color;
            GUI.color = tint;
            GUI.DrawTextureWithTexCoords(fitted, image, new Rect(mirrored ? 1 : 0, 0, mirrored ? -1 : 1, 1), true);
            GUI.color = previous;
        }

        public static void Frame(Rect rect, Texture2D image, float edge, Color tint)
        {
            if (image == null) return;
            edge = Mathf.Min(edge, rect.height * 0.5f, rect.width * 0.5f);
            float u = 4f / image.width;
            float v = 4f / image.height;
            Color previous = GUI.color;
            GUI.color = tint;
            for (int y = 0; y < 3; y++)
            for (int x = 0; x < 3; x++)
            {
                float left = x == 0 ? rect.x : x == 1 ? rect.x + edge : rect.xMax - edge;
                float top = y == 0 ? rect.y : y == 1 ? rect.y + edge : rect.yMax - edge;
                float w = x == 1 ? rect.width - 2 * edge : edge;
                float h = y == 1 ? rect.height - 2 * edge : edge;
                float sx = x == 0 ? 0 : x == 1 ? u : 1 - u;
                float sy = y == 0 ? 1 - v : y == 1 ? v : 0;
                GUI.DrawTextureWithTexCoords(new Rect(left, top, w, h), image,
                    new Rect(sx, sy, x == 1 ? 1 - 2 * u : u, y == 1 ? 1 - 2 * v : v), true);
            }
            GUI.color = previous;
        }

        private static Texture2D[][] ReadActors(string[] names)
        {
            var sprites = new Texture2D[names.Length][];
            for (int i = 0; i < names.Length; i++)
            {
                sprites[i] = new Texture2D[names[i] == "SecondBatch/monster_floatingball" ? 5 : 4];
                for (int pose = 0; pose < sprites[i].Length; pose++)
                    sprites[i][pose] = Load(names[i] + "_" + pose);
            }
            return sprites;
        }

        private static Texture2D Load(string name) => Resources.Load<Texture2D>("BattleArt/" + name);
    }
}
