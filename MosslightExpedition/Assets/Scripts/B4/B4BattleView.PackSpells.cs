using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private static readonly Color[] SpellColors =
        {
            new Color32(255, 247, 220, 255), new Color32(255, 116, 45, 255), new Color32(74, 217, 246, 255),
            new Color32(219, 150, 85, 255), new Color32(152, 247, 204, 255)
        };
        private Texture2D fireArea, fireEdge, earthArea, earthEdge, pebbleReticle;
        private BattleFxClip packEmbers;
        private static readonly Color EarthOutline = new Color32(111, 56, 45, 255);
        private static readonly Color FireOutline = new Color32(190, 65, 33, 255);

        private static Color SpellColor(B4Pack pack) => SpellColors[SpellIndex(pack)];

        private void LoadPackEffects()
        {
            fireArea = RingMask(0, B4SpellAim.FireRadius, false);
            fireEdge = RingMask(0, B4SpellAim.FireRadius, true);
            earthArea = RingMask(B4SpellAim.EarthInnerRadius, B4SpellAim.EarthRadius, false);
            earthEdge = RingMask(B4SpellAim.EarthInnerRadius, B4SpellAim.EarthRadius, true);
            pebbleReticle = RingMask(0, 13, true);
            packEmbers = LoadFx("Foundry/ember-contact");
        }

        private void ReleasePackEffects()
        {
            Destroy(fireArea);
            Destroy(fireEdge);
            Destroy(earthArea);
            Destroy(earthEdge);
            Destroy(pebbleReticle);
        }

        private static Texture2D RingMask(float inner, float outer, bool border)
        {
            int size = (int)(outer * 2);
            var mask = new Texture2D(size, size, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float distance = Vector2.Distance(new Vector2(x + .5f, y + .5f), Vector2.one * outer);
                if (distance > outer || distance < inner) continue;
                if (!border || distance >= outer - 2 || (inner > 0 && distance <= inner + 2))
                    pixels[y * size + x] = new Color32(255, 255, 255, 255);
            }
            mask.SetPixels32(pixels);
            mask.Apply(false, true);
            return mask;
        }

        private void DrawSpellAim(B4SpellAim aim)
        {
            var color = SpellColor(aim.Pack);
            DrawSpellFootprint(aim, color, .26f, .96f);
            if (aim.Pack == B4Pack.Wind)
            {
                var forward = ToGui(aim.Forward);
                DrawGustArrow(ToGui(aim.Point) + forward * 12, forward, B4SpellAim.WindLength - 24, color, .9f);
            }
        }

        private void DrawPackSpellGround()
        {
            foreach (var spell in battle.PackSpells)
            {
                float fade = Mathf.Clamp01((spell.Duration - spell.Age) * 5);
                var color = SpellColor(spell.Aim.Pack);
                float fill = .21f, edge = .55f;
                if (spell.Aim.Pack == B4Pack.Earth)
                {
                    fill = spell.Pulses == 0 ? Mathf.Lerp(.15f, .4f, spell.Age / B4PackSpell.EarthWarning) : .38f;
                    edge = .87f;
                }
                DrawSpellFootprint(spell.Aim, color, fill * fade, edge * fade);
                if (spell.Aim.Pack == B4Pack.Earth && spell.Pulses > 0)
                    DrawEarthCracks(ToGui(spell.Aim.Point), fade);
            }
        }

        private void DrawSpellFootprint(B4SpellAim aim, Color color, float fill, float edge)
        {
            var point = ToGui(aim.Point);
            switch (aim.Pack)
            {
                case B4Pack.Fire:
                    DrawRoundFootprint(point, B4SpellAim.FireRadius, fireArea, fireEdge,
                        WithAlpha(color, fill), WithAlpha(FireOutline, edge));
                    break;
                case B4Pack.Earth:
                    DrawRoundFootprint(point, B4SpellAim.EarthRadius, earthArea, earthEdge,
                        WithAlpha(color, fill), WithAlpha(EarthOutline, edge));
                    break;
                case B4Pack.Water:
                    DrawRectFootprint(point, ToGui(aim.Forward), B4SpellAim.WaterDepth, B4SpellAim.WaterWidth, color, fill, edge);
                    break;
                case B4Pack.Wind:
                    var direction = ToGui(aim.Forward);
                    DrawRectFootprint(point + direction * (B4SpellAim.WindLength / 2), direction,
                        B4SpellAim.WindLength, B4SpellAim.WindWidth, color, fill, edge);
                    break;
            }
        }

        private static void DrawRoundFootprint(Vector2 point, float radius, Texture2D area, Texture2D edge,
            Color fill, Color outline)
        {
            var previous = GUI.color;
            var rect = new Rect(point.x - radius, point.y - radius, radius * 2, radius * 2);
            GUI.color = fill;
            GUI.DrawTexture(rect, area);
            GUI.color = outline;
            GUI.DrawTexture(rect, edge);
            GUI.color = previous;
        }

        private static void DrawRectFootprint(Vector2 center, Vector2 axis, float depth, float width,
            Color color, float opacity, float edgeOpacity)
        {
            var previous = GUI.matrix;
            GUI.matrix = RotatedGui(center, Bearing(Vector2.zero, axis));
            var rect = new Rect(center.x - depth / 2, center.y - width / 2, depth, width);
            Fill(rect, WithAlpha(color, opacity));
            Color edge = WithAlpha(color, edgeOpacity);
            Fill(new Rect(rect.x, rect.y, rect.width, 2), edge);
            Fill(new Rect(rect.x, rect.yMax - 2, rect.width, 2), edge);
            Fill(new Rect(rect.x, rect.y + 2, 2, rect.height - 4), edge);
            Fill(new Rect(rect.xMax - 2, rect.y + 2, 2, rect.height - 4), edge);
            GUI.matrix = previous;
        }

        private static void DrawEarthCracks(Vector2 point, float fade)
        {
            var color = WithAlpha(EarthOutline, fade * .75f);
            for (int i = 0; i < 11; i++)
            {
                float angle = i * (Mathf.PI * 2 / 11);
                var from = point + Polar(angle) * (29 + i % 3);
                var middle = point + Polar(angle + .11f) * (40 + i % 3);
                var to = point + Polar(angle + .045f) * (50 + i % 5);
                SpellLine(from, middle, 2, color);
                SpellLine(middle, to, 2, color);
            }
        }

        private void DrawPackSpellEffects()
        {
            foreach (var spell in battle.PackSpells)
            {
                var aim = spell.Aim;
                var point = ToGui(aim.Point);
                var direction = ToGui(aim.Forward);
                var across = ToGui(aim.Across);
                float age = spell.Age;
                var color = SpellColor(aim.Pack);
                switch (aim.Pack)
                {
                    case B4Pack.Pebble:
                        OneShot(towerDust, point - Vector2.up * 7, age, .32f, .47f);
                        float stone = Mathf.Clamp01(age / .16f);
                        if (stone < 1)
                        {
                            var at = point + new Vector2(-15 * (1 - stone), -24 * (1 - stone) - 6);
                            SpellLine(at + new Vector2(-11, -9), at, 2, WithAlpha(color, 1 - stone));
                            Fill(new Rect(at.x - 3, at.y - 2, 6, 5), Ink);
                            Fill(new Rect(at.x - 2, at.y - 2, 3, 2), color);
                        }
                        break;
                    case B4Pack.Fire:
                        for (int i = 0; i < 8; i++)
                        {
                            var flame = point + Polar(i * 2.40f) * (12 + i % 3 * 9);
                            float life = Mathf.Repeat(age + i * .097f, .74f);
                            float fade = Mathf.Clamp01((spell.Duration - age) * 3);
                            OneShot(packEmbers, flame - Vector2.up * life * 5, life, .67f, .33f, opacity: fade);
                        }
                        break;
                    case B4Pack.Water:
                        for (int i = 0; i < 3; i++)
                        {
                            float progress = Mathf.Repeat(age * (age < .4f ? 2 : .85f) - i * .32f, 1);
                            var front = point + direction * Mathf.Lerp(-22, 22, progress);
                            var foam = WithAlpha(color, Mathf.Sin(progress * Mathf.PI) * Mathf.Clamp01((spell.Duration - age) * 5));
                            for (int j = -2; j <= 2; j++)
                            {
                                var at = front + across * (j * 16) + direction * ((j & 1) * 3);
                                SpellLine(at - across * 6, at + across * 6 + direction * 3, i == 0 ? 3 : 1.5f, foam);
                            }
                        }
                        break;
                    case B4Pack.Earth:
                        float quake = age - B4PackSpell.EarthWarning;
                        if (quake < 0 || spell.Pulses == 0) break;
                        for (int i = 0; i < 10; i++)
                        {
                            var at = point + Polar(i * .628f) * (32 + i % 3 * 8);
                            float dustAge = quake - i % 2 * .035f;
                            if (dustAge >= 0) OneShot(towerDust, at, dustAge, .45f, .44f);
                            float fragment = Mathf.Clamp01(quake / .39f);
                            if (fragment < 1)
                            {
                                var chip = at + Polar(i * .628f) * (fragment * 7) - Vector2.up * (Mathf.Sin(fragment * Mathf.PI) * 11);
                                Fill(new Rect(chip.x, chip.y, 4 + i % 3, 4), WithAlpha(color, 1 - fragment));
                            }
                        }
                        break;
                    case B4Pack.Wind:
                        for (int i = 0; i < 3; i++)
                        {
                            float progress = Mathf.Clamp01(age * 2.5f - i * .14f);
                            float lead = Mathf.Lerp(10, B4SpellAim.WindLength - 30, progress);
                            var at = point + direction * lead + across * (i - 1) * 6;
                            DrawGustArrow(at, direction, i == 1 ? 24 : 16, color, Mathf.Clamp01(1 - age / spell.Duration));
                        }
                        break;
                }
            }
        }

        private static void DrawGustArrow(Vector2 at, Vector2 forward, float length, Color color, float alpha)
        {
            var end = at + forward * length;
            var across = new Vector2(-forward.y, forward.x);
            Color ink = WithAlpha(color, alpha);
            SpellLine(at, end, 2, ink);
            SpellLine(end - forward * 6 + across * 5, end, 2, ink);
            SpellLine(end - forward * 6 - across * 5, end, 2, ink);
        }

        private void DrawPebbleDrag(Rect ghost, bool locked)
        {
            var previous = GUI.color;
            if (!locked) GUI.color = WithAlpha(previous, previous.a * .62f);
            DrawPackArt(ghost, 0, B4Pack.Pebble);
            GUI.color = previous;
            if (locked || packDrag.y >= DockTop) return;
            var hint = new Rect(Mathf.Clamp(ghost.center.x - 30, 0, Width - 60), ghost.yMax, 60, 15);
            Label(new Rect(hint.x, hint.y + 1, hint.width, hint.height), "靠近敌人", smallText, Ink);
            Label(hint, "靠近敌人", smallText, Cream);
        }

        private void DrawSpellTarget(B4Unit unit, B4Pack pack)
        {
            var point = ToGui(unit.Position);
            if (pack == B4Pack.Pebble)
            {
                DrawPebbleReticle(point - new Vector2(0, 8));
                return;
            }
            var color = SpellColor(pack);
            Fill(new Rect(point.x - 10, point.y + 6, 20, 2), color);
            SpellLine(point + new Vector2(-4, -23), point + new Vector2(0, -19), 2, color);
            SpellLine(point + new Vector2(0, -19), point + new Vector2(4, -23), 2, color);
        }

        private void DrawPebbleReticle(Vector2 point)
        {
            var previous = GUI.color;
            var rect = new Rect(point.x - 13, point.y - 13, 26, 26);
            GUI.color = Ink;
            GUI.DrawTexture(new Rect(rect.x, rect.y + 1, rect.width, rect.height), pebbleReticle);
            GUI.color = Gold;
            GUI.DrawTexture(rect, pebbleReticle);
            GUI.color = previous;
            Fill(new Rect(point.x - 1, point.y - 16, 2, 5), Cream);
            Fill(new Rect(point.x - 16, point.y - 1, 5, 2), Cream);
            Fill(new Rect(point.x + 11, point.y - 1, 5, 2), Cream);
        }

        private static void SpellLine(Vector2 from, Vector2 to, float width, Color color)
        {
            var previous = GUI.matrix;
            GUI.matrix = RotatedGui(from, Bearing(from, to));
            Fill(new Rect(from.x, from.y - width / 2, Vector2.Distance(from, to), width), color);
            GUI.matrix = previous;
        }

        private static Matrix4x4 RotatedGui(Vector2 pivot, float angle) => GUI.matrix *
            Matrix4x4.TRS(pivot, Quaternion.Euler(0, 0, angle), Vector3.one) * Matrix4x4.Translate(-pivot);

        private static Color WithAlpha(Color color, float opacity) => new Color(color.r, color.g, color.b, opacity);
        private static Vector2 Polar(float radians) => new Vector2(Mathf.Cos(radians), Mathf.Sin(radians));
    }
}
