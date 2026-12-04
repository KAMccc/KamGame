using System;
using UnityEngine;

namespace Mosslight
{
    internal enum Emblem
    {
        Flame, Shield, Bow, Flask, Crate, Blade, Clock, Tower, Burst, Coin, Scroll, Lock, Check, Mastery
    }

    internal sealed class ExpeditionInk : IDisposable
    {
        private static readonly string[] Marks =
        {
            ".....#....|....##....|....##.+..|...##++#..|.++#+++##.|.###++###.|.####.###.|..###.##..|...####...|....##....",
            "..........|.########.|.#+####+#.|.#+##+++#.|.#+##+++#.|.#+##+++#.|..###++#..|...##+#...|....##....|..........",
            "...##.....|..#.##....|..#..##...|..#....#..|..#.######|..#....#..|..#..##...|..#.##....|...##.....|..........",
            "...####...|....++....|....++....|...#++#...|..#+..+#..|..#+.###..|.##+####+.|.###++##+.|..######..|..........",
            "..........|.########.|.#++++++#.|.########.|.##+##+##.|.##++++##.|.##+##+##.|.##++++##.|.########.|..........",
            "........##|.......###|......##+.|.....##+..|.#..##+...|.#+##+....|..##+.....|..+##.....|.##..#....|##........",
            "....##....|..##++##..|.#......#.|.#..#...#.|.#..#...#.|.#..###.#.|.#......#.|..#....#..|...####...|..........",
            "..#.#.#...|..#####...|...#+#....|...###....|...#+#....|...###....|...#+#....|..##+##...|.#######..|..........",
            "....##....|....##....|.#..##..#.|..#.##.#..|##########|##########|..#.##.#..|.#..##..#.|....##....|....##....",
            "...####...|..#++++#..|.#++++++#.|.#++##++#.|.#++#+++#.|.#++##++#.|.#++#+++#.|.#++++++#.|..#++++#..|...####...",
            "..######..|.########.|.##....##.|..######..|..#....#..|..######..|..#....#..|.########.|.##....##.|..######..",
            "...####...|..##..##..|..#....#..|..#....#..|.########.|.##+##+##.|.##+##+##.|.##++++##.|.########.|..........",
            "..........|.......#..|......##..|.....##...|.##.##....|..###.....|...#......|..........|..........|..........",
            "....##....|...#++#...|..#++++#..|.#++##++#.|#++####++#|#++####++#|.#++##++#.|..#++++#..|...#++#...|....##....",
        };

        private readonly Texture2D[] emblems = new Texture2D[Marks.Length];
        public readonly Texture2D Wood;
        public readonly Texture2D Stone;
        public readonly Texture2D Relief;
        public readonly Texture2D Rim;
        public readonly Texture2D Compass;

        public ExpeditionInk()
        {
            Wood = MakeTexture("Supply table", 160, 240, WoodPixel);
            Stone = MakeTexture("Rune slate", 162, 236, StonePixel);
            Relief = MakeTexture("Rune mount", 48, 48, ReliefPixel);
            Rim = MakeTexture("Selection rim", 48, 48, RimPixel);
            Compass = MakeTexture("Etched compass", 192, 192, CompassPixel);
            for (int i = 0; i < Marks.Length; i++)
            {
                string[] lines = Marks[i].Split('|');
                emblems[i] = MakeTexture(((Emblem)i).ToString(), 10, 10, (x, y) =>
                {
                    char cell = lines[9 - y][x];
                    return cell == '#' ? Color.white : cell == '+' ? new Color(0.65f, 0.65f, 0.65f, 1) : Color.clear;
                });
            }
        }

        public Texture2D Icon(Emblem emblem) => emblems[(int)emblem];

        private static Color WoodPixel(int x, int y)
        {
            float curvedGrain = y + x * 0.16f + Mathf.Sin(x * 0.045f) * 2.7f;
            float grain = 0.019f * Mathf.Sin(curvedGrain * 1.9f) + 0.029f * Mathf.Sin(curvedGrain * 0.68f);
            float sideShade = Mathf.Abs(x - 79.5f) / 79.5f;
            float edgeShade = Mathf.Abs(y - 119.5f) / 119.5f;
            float level = 0.79f + grain + Noise(x / 4, y) * 0.024f - sideShade * sideShade * 0.21f - edgeShade * 0.07f;
            return new Color(level * 0.38f, level * 0.27f, level * 0.185f, 1);
        }

        private static Color StonePixel(int x, int y)
        {
            float fault = Mathf.Sin(x * 0.092f + Mathf.Sin(y * 0.11f) * 1.9f);
            float light = 0.82f + 0.20f * Noise(x, y) + fault * 0.035f + Mathf.Sin((x - y * 0.7f) * 0.031f) * 0.042f;
            if (fault < -0.997f && Noise(x / 12, y / 12) < 0.40f) light *= 0.79f;
            return new Color(light * 0.14f, light * 0.20f, light * 0.20f, 1);
        }

        private static float OctagonDistance(int x, int y)
        {
            float dx = Mathf.Abs(x - 23.5f);
            float dy = Mathf.Abs(y - 23.5f);
            return Mathf.Max(Mathf.Max(dx, dy), (dx + dy) * 0.73f);
        }

        private static Color ReliefPixel(int x, int y)
        {
            float d = OctagonDistance(x, y);
            if (d > 23) return Color.clear;
            if (d > 21.5f) return new Color32(12, 12, 12, 255);
            if (d > 19) return y + x < 46 ? new Color32(84, 84, 84, 255) : new Color32(155, 155, 155, 255);
            if (d > 17) return new Color32(23, 23, 23, 255);
            float texture = 0.15f + Noise(x, y) * 0.04f + y * 0.0014f;
            return new Color(texture, texture, texture, 1);
        }

        private static Color RimPixel(int x, int y)
        {
            float d = OctagonDistance(x, y);
            return d > 23 || d < 20 ? Color.clear : new Color(1, 1, 1, y > 22 ? 0.92f : 0.57f);
        }

        private static Color CompassPixel(int x, int y)
        {
            float dx = (x - 95.5f) / 95;
            float dy = (y - 95.5f) / 95;
            float r = Mathf.Sqrt(dx * dx + dy * dy);
            if (r > 0.98f) return Color.clear;
            float angle = Mathf.Atan2(dy, dx);
            bool spoke = Mathf.Abs(Mathf.Sin(angle * 8)) < 0.056f && r > 0.53f && r < 0.89f;
            bool tick = Mathf.Abs(Mathf.Sin(angle * 24)) < 0.17f && r > 0.90f;
            bool ring = Mathf.Abs(r - 0.87f) < 0.010f || Mathf.Abs(r - 0.59f) < 0.010f || Mathf.Abs(r - 0.26f) < 0.009f;
            return spoke || tick || ring ? Color.white : Color.clear;
        }

        private static float Noise(int x, int y)
        {
            uint bits = unchecked((uint)(x * 21701 + y * 13591 + 89));
            bits = (bits ^ (bits >> 13)) * 1274126177u;
            return (bits & 1023) / 1023f;
        }

        private static Texture2D MakeTexture(string name, int width, int height, Func<int, int, Color> pixel)
        {
            var texture = new Texture2D(width, height, TextureFormat.RGBA32, false)
            {
                name = name, filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp,
            };
            var colors = new Color32[width * height];
            for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
                colors[y * width + x] = pixel(x, y);
            texture.SetPixels32(colors);
            texture.Apply(false, true);
            return texture;
        }

        public void Dispose()
        {
            UnityEngine.Object.Destroy(Wood);
            UnityEngine.Object.Destroy(Stone);
            UnityEngine.Object.Destroy(Relief);
            UnityEngine.Object.Destroy(Rim);
            UnityEngine.Object.Destroy(Compass);
            foreach (var emblem in emblems) UnityEngine.Object.Destroy(emblem);
        }
    }
}
