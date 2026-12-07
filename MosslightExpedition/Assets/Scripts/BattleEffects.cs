using UnityEngine;

namespace Mosslight
{
    internal sealed class BattleEffects
    {
        private const float ArrowWidth = 19f;
        internal const float ContactDuration = 0.20f;
        internal const float HealDuration = 0.47f;
        public static readonly Color WardColor = new Color32(123, 222, 239, 255);
        private static readonly Color Brass = new Color32(249, 196, 107, 255);
        private static readonly Color Danger = new Color32(242, 115, 94, 255);
        private static readonly Color Mist = new Color32(140, 164, 153, 255);
        private static readonly Color Hot = new Color32(255, 238, 177, 255);
        private readonly Texture2D glow;
        private readonly Texture2D ring;
        private readonly Texture2D shard;
        private readonly MistwatchArt art;
        private readonly BattleFxClip emberFlight = new BattleFxClip("Foundry/ember-flight");
        private readonly BattleFxClip emberContact = new BattleFxClip("Foundry/ember-contact");
        private readonly BattleFxClip guardContact = new BattleFxClip("Foundry/guard-contact");
        private readonly BattleFxClip towerDust = new BattleFxClip("Foundry/tower-dust");
        private readonly BattleFxClip wardBlock = new BattleFxClip("Foundry/ward-block");
        private readonly BattleFxClip wardBreak = new BattleFxClip("Foundry/ward-break");
        private readonly BattleFxClip guardSwing = new BattleFxClip("Combat/guard-swing");
        private readonly BattleFxClip duelistThrust = new BattleFxClip("Combat/duelist-thrust");
        private readonly BattleFxClip bannerSweep = new BattleFxClip("Combat/banner-sweep");
        private readonly BattleFxClip grubClaw = new BattleFxClip("Combat/grub-claw");
        private readonly BattleFxClip bruteSmash = new BattleFxClip("Combat/brute-smash");
        private readonly BattleFxClip wardenCleave = new BattleFxClip("Combat/warden-cleave");
        private readonly BattleFxClip enemyClaw = new BattleFxClip("Foundry/enemy-claw");
        private readonly BattleFxClip heavyContact = new BattleFxClip("Foundry/heavy-contact");
        private readonly BattleFxClip sporeContact = new BattleFxClip("Foundry/spore-contact");
        private readonly BattleFxClip medicineHeal = new BattleFxClip("Combat/medicine-pulse");
        private readonly BattleFxClip sporeFlight = new BattleFxClip("Foundry/spore-flight");
        private readonly BattleFxClip chillFlight = new BattleFxClip("Foundry/chill-flight");
        private readonly BattleFxClip hurtSoft = new BattleFxClip("Foundry/hurt-soft");
        private readonly BattleFxClip hurtWood = new BattleFxClip("Foundry/hurt-wood");
        private readonly BattleFxClip packScraps = new BattleFxClip("Foundry/pack-scraps");
        private readonly BattleFxClip bellEcho = new BattleFxClip("Foundry/bell-echo");
        private readonly BattleFxClip armorPierce = new BattleFxClip("Foundry/armor-pierce");
        private readonly BattleFxClip bannerTempo = new BattleFxClip("Foundry/banner-tempo");
        private readonly BattleFxClip wardGranted = new BattleFxClip("Foundry/ward-granted");
        private readonly BattleFxClip chillContact = new BattleFxClip("Foundry/chill-contact");
        private readonly BattleFxClip bossCall = new BattleFxClip("Foundry/boss-call");

        public BattleEffects(Texture2D glowTexture, MistwatchArt art)
        {
            glow = glowTexture;
            this.art = art;
            ring = MakeRing();
            shard = MakeShard();
        }

        public void Dispose()
        {
            Object.Destroy(ring);
            Object.Destroy(shard);
        }

        public void Verify()
        {
            foreach (var clip in new[] { emberFlight, emberContact, guardContact, towerDust, wardBlock, wardBreak,
                guardSwing, duelistThrust, bannerSweep, grubClaw, bruteSmash, wardenCleave, enemyClaw, heavyContact,
                sporeContact, medicineHeal, sporeFlight, chillFlight,
                hurtSoft, hurtWood, packScraps, bellEcho, armorPierce, bannerTempo, wardGranted, chillContact, bossCall }) clip.Verify();
        }

        public void Render(ImpactKind kind, Vector2 to, float progress, float scale)
        {
            float age = Mathf.Clamp01(progress);
            float fade = 1 - age;
            switch (kind)
            {
                case ImpactKind.Recruit:
                    Ring(to, 18 + age * 38, Brass, fade * 0.85f);
                    Scatter(to, age, 12, 43, Brass, 7);
                    Pulse(to, 38, Brass, fade * 0.74f);
                    break;
                case ImpactKind.Arrival:
                    Ring(to, 13 + age * 43, Danger, fade * 0.55f);
                    Scatter(to, age, 8, 27, Mist, 5);
                    break;
                case ImpactKind.Dissolve:
                    Scatter(to + new Vector2(0, -age * 14), age, 6, 27, Mist, 7);
                    Pulse(to, 26 + age * 10, Mist, fade * 0.30f);
                    break;
            }
        }

        public void DrawProjectile(ImpactKind kind, Vector2 from, Vector2 to, float elapsed, float scale, float flight, bool cold)
        {
            Vector2 direction = to - from;
            if (elapsed >= flight) return;
            Vector2 position = Vector2.Lerp(from, to, elapsed / flight);
            float angle = Mathf.Atan2(direction.y, direction.x) * Mathf.Rad2Deg;
            bool arrow = kind == ImpactKind.Arrow;
            if (kind == ImpactKind.Ember && emberFlight.Available)
                emberFlight.Draw(position, elapsed / flight, 0.54f * scale, angle);
            else if (cold && chillFlight.Available)
                chillFlight.Draw(position, elapsed / flight, 0.35f * scale, angle, opacity: 0.9f);
            else if (kind == ImpactKind.Spore && sporeFlight.Available)
                sporeFlight.Draw(position, elapsed / flight, 0.43f * scale, angle);
            else
                DrawProjectileSprite(art.Projectile(kind), position, angle,
                    (arrow ? ArrowWidth : kind == ImpactKind.WardBolt ? 10 : 9) * scale, arrow ? 1 : 0.5f, Color.white);
        }

        private static void DrawProjectileSprite(Texture2D sprite, Vector2 pivot, float angle, float width, float anchor, Color color)
        {
            if (sprite == null || color.a <= 0) return;
            float height = width * sprite.height / sprite.width;
            var matrix = GUI.matrix;
            Color previous = GUI.color;
            GUIUtility.RotateAroundPivot(angle, pivot);
            GUI.color = color;
            GUI.DrawTexture(new Rect(pivot.x - width * anchor, pivot.y - height * 0.5f, width, height), sprite);
            GUI.color = previous;
            GUI.matrix = matrix;
        }

        public void DrawArrowContact(Vector2 from, Vector2 at, float elapsed, float scale, float targetScale, bool shielded, bool breaksWard)
        {
            Vector2 forward = (at - from).normalized;
            float angle = Mathf.Atan2(forward.y, forward.x) * Mathf.Rad2Deg;
            float progress = Mathf.Clamp01(elapsed / ContactDuration);
            int frame = Mathf.Min(MistwatchArt.ArrowContactColumns - 1, (int)(progress * MistwatchArt.ArrowContactColumns));
            int row = shielded ? (breaksWard ? 2 : 1) : 0;
            bool mirrored = forward.x < 0;

            var tip = at;
            if (!shielded)
            {
                tip += forward * (2.5f * Mathf.Clamp01(progress * 7) * scale);
                angle += Mathf.Sin(progress * 14) * 9 * (1 - progress);
            }
            else if (breaksWard)
            {
                tip += (forward * (10 * progress) + new Vector2(0, 8 * progress * progress)) * scale;
                angle += (mirrored ? -1 : 1) * (38 * progress);
            }
            else
            {
                float turn = Mathf.Clamp01(progress * 4);
                float lift = Mathf.Sin(progress * Mathf.PI);
                tip += (-forward * (18 * progress) + new Vector2(0, -10 * lift)) * scale;
                angle += (mirrored ? -1 : 1) * (150 * turn + 24 * progress);
            }

            DrawArrowContactFrame(at, targetScale * 0.82f, frame, row, mirrored);
            float fade = 1 - Mathf.InverseLerp(shielded ? 0.37f : 0.52f, 1, progress);
            DrawProjectileSprite(art.Projectile(ImpactKind.Arrow), tip, angle, ArrowWidth * scale, 1, Alpha(Color.white, fade));
        }

        private void DrawArrowContactFrame(Vector2 at, float scale, int frame, int row, bool mirrored)
        {
            var atlas = art.ArrowContact;
            if (atlas == null) return;
            float cell = MistwatchArt.ArrowContactCell * scale;
            float u = 1f / MistwatchArt.ArrowContactColumns;
            float v = 1f / MistwatchArt.ArrowContactRows;
            var source = new Rect((frame + (mirrored ? 1 : 0)) * u, 1 - (row + 1) * v, mirrored ? -u : u, v);
            GUI.DrawTextureWithTexCoords(new Rect(at.x - cell / 2, at.y - cell / 2, cell, cell), atlas, source, true);
        }

        // The short shield and sword clips are anchored on the weapon. Sweeps and ground hits
        // keep the source foot pivot. All of the atlases face right.
        private (BattleFxClip Clip, float Size, float Duration, float? Forward) MeleeVisual(Fighter unit) =>
            unit.IsAlly ? (Role)unit.Kind switch
            {
                Role.Guard => (guardSwing, 0.80f, 0.13f, null),
                Role.Duelist => (duelistThrust, 0.78f, 0.13f, null),
                Role.Bannerman => (bannerSweep, 0.58f, 0.17f, 2f),
                _ => (heavyContact, 0.37f, 0.13f, null)
            } : (Enemy)unit.Kind switch
            {
                Enemy.Grub => (grubClaw, 0.83f, 0.15f, -6f),
                Enemy.Brute => (bruteSmash, 0.71f, 0.19f, -3f),
                Enemy.Warden => (wardenCleave, 0.69f, 0.21f, 6f),
                Enemy.Worm => (enemyClaw, 0.32f, 0.13f, null),
                _ => (heavyContact, 0.37f, 0.13f, null)
            };

        public float MeleeDuration(Fighter unit) => MeleeVisual(unit).Duration;

        public void DrawMelee(Fighter unit, Vector2 feet, Vector2 weapon, float elapsed, float scale)
        {
            var (clip, size, duration, forward) = MeleeVisual(unit);
            bool right = unit.LastAttackFacesRight;
            var point = forward.HasValue
                ? feet + new Vector2((right ? 1 : -1) * forward.Value * scale, -scale)
                : weapon;
            float progress = elapsed / duration;
            float opacity = forward.HasValue || unit.IsAlly ? 1f : 0.70f;
            clip.Draw(point, progress, size * scale, mirrored: !right,
                opacity: opacity * (1 - Mathf.InverseLerp(forward.HasValue ? 0.72f : 0.56f, 1, progress)));
        }

        public void DrawHurt(Fighter unit, Vector2 at, float elapsed, float scale)
        {
            const float duration = 0.12f;
            if (elapsed < 0 || elapsed >= duration) return;
            var (clip, size) = unit.IsAlly
                ? unit.Kind == (int)Role.Guard ? (guardContact, 0.29f) : (hurtSoft, 0.25f)
                : (Enemy)unit.Kind switch
                {
                    Enemy.Warden or Enemy.Brute or Enemy.Wardkeeper => (hurtWood, 0.34f),
                    Enemy.Mote => (chillContact, 0.23f),
                    Enemy.Turtle => (hurtSoft, 0.18f),
                    _ => (hurtSoft, 0.22f)
                };
            float progress = elapsed / duration;
            clip.Draw(at, progress, size * scale, mirrored: !unit.FacingRight, opacity: 0.65f * (1 - progress));
        }

        public void DrawUnitCue(UnitCueKind kind, Vector2 at, float elapsed, float scale, bool mirrored, bool emphasis)
        {
            var (clip, size, duration, opacity) = kind switch
            {
                UnitCueKind.GuardIntercept => (guardContact, 0.56f, 0.24f, 0.9f),
                UnitCueKind.BellEcho => (bellEcho, 0.45f, 0.28f, 0.9f),
                UnitCueKind.ArmorPierce => (armorPierce, emphasis ? 0.61f : 0.43f, 0.23f, 0.94f),
                UnitCueKind.ArmorDeflect => (guardContact, 0.34f, 0.16f, 0.82f),
                UnitCueKind.BannerTempo => (bannerTempo, 0.32f, 0.23f, 0.82f),
                UnitCueKind.WardGranted => (wardGranted, 0.38f, 0.31f, 0.76f),
                UnitCueKind.Chill => (chillContact, 0.40f, 0.30f, 0.82f),
                UnitCueKind.BossCall => (bossCall, 0.81f, 0.52f, 0.9f),
                UnitCueKind.PackBite => (packScraps, 0.37f, 0.22f, 0.93f),
                UnitCueKind.BeaconBash => (hurtWood, 0.57f, 0.26f, 0.91f),
                _ => throw new System.ArgumentOutOfRangeException(nameof(kind))
            };
            if (elapsed < 0 || elapsed >= duration) return;
            float progress = elapsed / duration;
            clip.Draw(at, progress, size * scale, mirrored: mirrored,
                opacity: opacity * (1 - Mathf.InverseLerp(0.44f, 1, progress)));
        }

        public void DrawWardContact(Vector2 from, Vector2 at, float elapsed, float scale, bool breaksWard)
        {
            float progress = Mathf.Clamp01(elapsed / (breaksWard ? ContactDuration : 0.17f));
            if (progress >= 1) return;
            float opacity = 1 - Mathf.InverseLerp(0.48f, 1, progress);
            if (breaksWard)
                wardBreak.Draw(at, progress, 0.35f * scale,
                    mirrored: from.x > at.x, opacity: opacity);
            else
                wardBlock.Draw(at, progress, 0.46f * scale,
                    mirrored: from.x < at.x, opacity: opacity);
        }

        public void DrawEmberContact(Vector2 from, Vector2 at, float elapsed, float scale, bool primary)
        {
            float progress = Mathf.Clamp01(elapsed / (primary ? ContactDuration : 0.11f));
            if (progress >= 1) return;
            var direction = at - from;
            float angle = Mathf.Atan2(direction.y, direction.x) * Mathf.Rad2Deg;
            emberContact.Draw(at, progress, (primary ? 0.54f : 0.28f) * scale, angle);
        }

        public void DrawBoltContact(ImpactKind kind, Vector2 from, Vector2 at, float elapsed, float scale, bool cold)
        {
            float progress = Mathf.Clamp01(elapsed / ContactDuration);
            float opacity = 0.86f * (1 - Mathf.InverseLerp(0.45f, 1, progress));
            if (cold)
                chillContact.Draw(at, progress, 0.38f * scale, mirrored: from.x > at.x, opacity: opacity);
            else if (kind == ImpactKind.WardBolt)
                wardBlock.Draw(at, progress, 0.34f * scale, mirrored: from.x > at.x, opacity: opacity);
            else
                sporeContact.Draw(at + new Vector2(0, 3 * scale), progress, 0.40f * scale, opacity: opacity);
        }

        public void DrawHeal(Vector2 at, float elapsed, float scale)
        {
            if (elapsed < 0 || elapsed >= HealDuration) return;
            float progress = elapsed / HealDuration;
            medicineHeal.Draw(at, progress, 0.86f * scale, opacity: 1 - Mathf.InverseLerp(0.70f, 1, progress));
        }

        public void DrawTowerDust(Vector2 feet, float elapsed, float scale, int damage)
        {
            if (damage < 12 || elapsed >= 0.30f) return;
            float progress = Mathf.Clamp01(elapsed / 0.30f);
            towerDust.Draw(feet, progress, 0.54f * scale);
        }

        public void Warning(Vector2 position, Vector2 inward, float seconds)
        {
            float intensity = 1 - Mathf.Clamp01(seconds / 2.8f);
            Vector2 side = new Vector2(-inward.y, inward.x);
            Pulse(position + inward * 10, 72, Danger, intensity * 0.52f);
            for (int i = 0; i < 2; i++)
            {
                Vector2 at = position + inward * (i * 12 + 12);
                Line(at - side * 12, at + inward * 8, 2, Alpha(Danger, intensity * 0.93f));
                Line(at + inward * 8, at + side * 12, 2, Alpha(Danger, intensity * 0.93f));
            }
        }

        public static void Trail(Vector2 from, Vector2 to, float fade)
        {
            Line(from, to, 5, Alpha(Brass, fade * 0.31f));
            Line(from, to, 1.7f, Alpha(new Color32(255, 238, 191, 255), fade * 0.94f));
        }

        public void DrawCursor(Vector2 position, float radius) => Ring(position, radius / 0.85f, Brass, 0.61f);

        public void DrawWard(Vector2 source, Vector2 receiver, float scale)
        {
            Line(source, receiver, 1.1f * scale, Alpha(WardColor, 0.38f));
        }

        public void DrawPackWake(Vector2 position, Color color, float scale, float opacity)
        {
            Pulse(position, 17 * scale, color, opacity * 0.55f);
            Draw(position, 4 * scale, shard, Alpha(color, opacity * 0.72f));
        }

        public void DrawPackLanding(Vector2 point, Color color, float age, float scale)
        {
            float fade = 1 - age;
            Ring(point, (11 + age * 22) * scale, color, fade * 0.81f);
            Pulse(point, (19 + age * 15) * scale, color, fade * 0.39f);
            for (int i = 0; i < 6; i++)
            {
                float angle = i * 2.39996f + point.x * 0.03f + point.y * 0.011f;
                float travel = (5 + 21 * (1 - fade * fade) * (0.53f + i % 4 * 0.16f)) * scale;
                var position = point + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle) * 0.73f) * travel;
                float width = 3.1f * scale * (0.32f + fade * (0.48f + i % 3 * 0.16f));
                Color pigment = i % 3 == 0 ? Color.Lerp(color, Hot, 0.56f) : color;
                var matrix = GUI.matrix;
                GUIUtility.RotateAroundPivot(angle * Mathf.Rad2Deg + age * 73, position);
                Draw(position, width, shard, Alpha(pigment, fade * 0.86f));
                GUI.matrix = matrix;
            }
        }

        private void Ring(Vector2 at, float radius, Color color, float alpha) => Draw(at, radius, ring, Alpha(color, alpha));

        private void Pulse(Vector2 at, float radius, Color color, float alpha) => Draw(at, radius, glow, Alpha(color, alpha));

        private static void Scatter(Vector2 at, float progress, float start, float distance, Color color, int count)
        {
            for (int i = 0; i < count; i++)
            {
                float angle = i * 2.39996f + at.x * 0.03f;
                float travel = start + distance * progress * (0.58f + i % 3 * 0.21f);
                var outward = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle) * 0.73f);
                Vector2 position = at + outward * travel;
                float width = (i % 2 == 0 ? 2 : 3) * (1 - progress) + 1;
                Line(position, position + outward * (width + 2), width, Alpha(color, (1 - progress) * 0.78f));
            }
        }

        private static void Draw(Vector2 point, float radius, Texture2D texture, Color color)
        {
            var previous = GUI.color;
            GUI.color = color;
            GUI.DrawTexture(new Rect(point.x - radius, point.y - radius, radius * 2, radius * 2), texture, ScaleMode.StretchToFill, true);
            GUI.color = previous;
        }

        private static void Line(Vector2 from, Vector2 to, float thickness, Color color)
        {
            Vector2 difference = to - from;
            Matrix4x4 matrix = GUI.matrix;
            Color previous = GUI.color;
            GUIUtility.RotateAroundPivot(Mathf.Atan2(difference.y, difference.x) * Mathf.Rad2Deg, from);
            GUI.color = color;
            GUI.DrawTexture(new Rect(from.x, from.y - thickness * 0.5f, difference.magnitude, thickness), Texture2D.whiteTexture);
            GUI.color = previous;
            GUI.matrix = matrix;
        }

        private static Color Alpha(Color color, float alpha) => new Color(color.r, color.g, color.b, Mathf.Clamp01(alpha));

        private static Texture2D MakeShard()
        {
            const int size = 16;
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, false)
                { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp };
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float dx = Mathf.Abs((x + 0.5f) * 2 / size - 1);
                float dy = Mathf.Abs((y + 0.5f) * 2 / size - 1);
                pixels[y * size + x] = new Color(1, 1, 1, Mathf.Clamp01((1 - dx - dy * 0.83f) * 7));
            }
            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }

        private static Texture2D MakeRing()
        {
            const int size = 80;
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear };
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                var offset = new Vector2(x - 39.5f, y - 39.5f);
                float band = Mathf.Clamp01(1 - Mathf.Abs(offset.magnitude - 34) / 2.4f);
                float angle = Mathf.Atan2(offset.y, offset.x);
                float unevenness = 0.54f + 0.46f * Mathf.Abs(Mathf.Sin(angle * 8 + 0.55f));
                pixels[y * size + x] = new Color(1, 1, 1, band * unevenness);
            }
            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }
    }
}
