using System;
using UnityEngine;

namespace Mosslight
{
    internal sealed class BattleFxClip
    {
        private readonly string name;
        private readonly Texture2D texture;
        private readonly int width, height, columns, frameCount, pivotX, pivotY;
        public bool Available { get; }

        public BattleFxClip(string name) : this(name,
            Resources.Load<Texture2D>("BattleArt/PixelFx/" + name),
            Resources.Load<TextAsset>("BattleArt/PixelFx/" + name + "-frames")?.text)
        {
        }

        internal BattleFxClip(string name, Texture2D texture, string metadata)
        {
            this.name = name;
            this.texture = texture;
            if (metadata == null || texture == null) return;
            // The exporter writes frame size, column count, frame count, and the top-left-relative pivot.
            var values = metadata.Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
            if (values.Length != 6 || !int.TryParse(values[0], out width) || !int.TryParse(values[1], out height) ||
                !int.TryParse(values[2], out columns) || !int.TryParse(values[3], out frameCount) ||
                !int.TryParse(values[4], out pivotX) || !int.TryParse(values[5], out pivotY)) return;
            Available = width > 0 && height > 0 && columns > 0 && frameCount > 0 &&
                pivotX >= 0 && pivotX <= width && pivotY >= 0 && pivotY <= height &&
                texture.width == width * columns && texture.height == height * ((frameCount - 1) / columns + 1) &&
                texture.filterMode == FilterMode.Point;
        }

        public void Verify()
        {
            if (!Available) throw new InvalidOperationException($"Missing or invalid pixel effect atlas: {name}");
        }

        public void Draw(Vector2 at, float progress, float scale, float angle = 0, bool mirrored = false, float opacity = 1,
            float tailLength = float.PositiveInfinity, float horizontalScale = 1)
        {
            if (!Available || opacity <= 0) return;
            int frame = Mathf.Min(frameCount - 1, (int)(Mathf.Clamp01(progress) * frameCount));
            float u = (float)width / texture.width;
            float v = (float)height / texture.height;
            int column = frame % columns;
            int row = frame / columns;
            int drawPivotX = mirrored ? width - pivotX : pivotX;
            float scaleX = scale * horizontalScale;
            var destination = new Rect(at.x - drawPivotX * scaleX, at.y - pivotY * scale, width * scaleX, height * scale);
            var source = new Rect((column + (mirrored ? 1 : 0)) * u, 1 - (row + 1) * v, mirrored ? -u : u, v);
            // Arrows reveal the shaft and wake as they clear the bow, starting with the tip.
            float clip = Mathf.Max(0, at.x - tailLength - destination.xMin);
            if (clip > 0)
            {
                float uvClip = source.width * (clip / destination.width);
                source.x += uvClip;
                source.width -= uvClip;
                destination.xMin += clip;
            }

            var previousColor = GUI.color;
            var previousMatrix = GUI.matrix;
            if (angle != 0)
            {
                // The atlas pivot is in battle coordinates. Rotate there first, then project
                // the result through the battle viewport's translation and scale.
                var pivot = new Vector3(at.x, at.y, 0);
                GUI.matrix = previousMatrix * Matrix4x4.TRS(pivot, Quaternion.Euler(0, 0, angle), Vector3.one)
                    * Matrix4x4.Translate(-pivot);
            }
            GUI.color = new Color(1, 1, 1, opacity);
            GUI.DrawTextureWithTexCoords(destination, texture, source, true);
            GUI.color = previousColor;
            GUI.matrix = previousMatrix;
        }
    }
}
