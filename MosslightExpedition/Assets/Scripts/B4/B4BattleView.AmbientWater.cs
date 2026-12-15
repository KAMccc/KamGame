using System;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        // Each corner occupies three rows in the sheet baked by mistwatch-arena-water.py.
        private const int AmbientWaterFrames = 36, AmbientWaterFps = 12, AmbientWaterColumns = 12;
        private const int AmbientWaterWidth = 128, AmbientWaterHeight = 172;
        private static readonly Vector2Int[] AmbientWaterOrigins =
        {
            new Vector2Int(53, 368),
            new Vector2Int(72, 1394),
            new Vector2Int(741, 1394),
        };

        private Texture2D ambientWater;

        private void DrawAmbientWater()
        {
            if (Event.current.type != EventType.Repaint) return;

            int frame = (int)(Math.Floor(Time.unscaledTimeAsDouble * AmbientWaterFps) % AmbientWaterFrames);
            float scaleX = (float)Width / arena.width;
            float scaleY = (float)DockTop / arena.height;
            float u = (float)AmbientWaterWidth / ambientWater.width;
            float v = (float)AmbientWaterHeight / ambientWater.height;
            for (int i = 0; i < AmbientWaterOrigins.Length; i++)
            {
                Vector2Int origin = AmbientWaterOrigins[i];
                var destination = new Rect(origin.x * scaleX, origin.y * scaleY,
                    AmbientWaterWidth * scaleX, AmbientWaterHeight * scaleY);
                int index = i * AmbientWaterFrames + frame;
                var uv = new Rect(index % AmbientWaterColumns * u, 1 - (index / AmbientWaterColumns + 1) * v, u, v);
                GUI.DrawTextureWithTexCoords(destination, ambientWater, uv, true);
            }
        }
    }
}
