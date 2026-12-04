using System;

namespace Mosslight
{
    internal static class PortraitLayout
    {
        public const int Width = 540;
        public const int Height = 960;
        public const float ReferenceBattleScale = 0.94f;

        public readonly struct PackPose
        {
            public readonly Point Position;
            public readonly float Angle;
            public readonly float Size;

            public PackPose(Point position, float angle, float size)
            {
                Position = position;
                Angle = angle;
                Size = size;
            }
        }

        public static PackPose SamplePack(SupplyPod pod, Point origin, Point landing, float time, float scale)
        {
            int variation = pod.FlightOrder % 5;
            float side = pod.FlightOrder % 2 == 0 ? -1 : 1;
            float restAngle = side * (7 + variation * 1.3f);
            if (time >= pod.LandAt)
            {
                float settle = Math.Min(1, (time - pod.LandAt) / 0.23f);
                float rebound = (float)Math.Sin(settle * Math.PI) * (1 - settle);
                var position = new Point(landing.X, landing.Y - rebound * 10 * scale);
                return new PackPose(position, restAngle - side * 13 * rebound, 1 - rebound * 0.18f);
            }

            float flight = Math.Max(0, (time - pod.LaunchAt) / (pod.LandAt - pod.LaunchAt));
            float travel = 1 - (float)Math.Pow(1 - flight, 1.28 + variation * 0.12);
            float arc = (float)Math.Sin(flight * Math.PI);
            float bend = (pod.IsDrop ? 19 : 54) + variation * 4;
            var positionInFlight = new Point(origin.X + (landing.X - origin.X) * travel + side * bend * arc * scale,
                origin.Y + (landing.Y - origin.Y) * travel - (pod.IsDrop ? 58 : 21) * arc * scale);
            float tilt = restAngle + side * ((24 + variation * 3) * (1 - flight) + 8 * arc);
            return new PackPose(positionInFlight, tilt, 1 + arc * 0.10f);
        }

        public readonly struct BattleCamera
        {
            private const float Zoom = 1.10f;
            private const float CollectiblePadding = 22;
            public float Scale { get; }

            public BattleCamera(Viewport viewport)
            {
                float fit = Math.Min(viewport.SafeWidth / BattleRun.ArenaHeight, viewport.SafeHeight / BattleRun.ArenaWidth);
                float horizontalLimit = (viewport.SafeWidth - 2 * CollectiblePadding) /
                    (BattleRun.ArenaHeight - 2 * BattleRun.DropSideInset);
                float verticalLimit = (viewport.SafeHeight - 2 * CollectiblePadding) /
                    (BattleRun.ArenaWidth - 2 * BattleRun.DropEndInset);
                Scale = Math.Min(fit * Zoom, Math.Min(horizontalLimit, verticalLimit));
            }

            // Rotate positions, not sprites. The camera remains centered on the beacon.
            public Point ToCanvas(Point world) => new Point(
                Width * 0.5f + (BattleRun.TowerPosition.Y - world.Y) * Scale,
                Height * 0.5f + (world.X - BattleRun.TowerPosition.X) * Scale);

            public Point ToWorld(Point canvas) => new Point(
                BattleRun.TowerPosition.X + (canvas.Y - Height * 0.5f) / Scale,
                BattleRun.TowerPosition.Y - (canvas.X - Width * 0.5f) / Scale);
        }

        public readonly struct Viewport
        {
            public float Scale { get; }
            public float Left { get; }
            public float Top { get; }
            public float SafeLeft => (Width - SafeWidth) * 0.5f;
            public float SafeTop => (Height - SafeHeight) * 0.5f;
            public float SafeWidth { get; }
            public float SafeHeight { get; }

            public Viewport(float screenWidth, float screenHeight, float safeX, float safeTop, float safeWidth, float safeHeight)
            {
                if (safeWidth <= 0 || safeHeight <= 0)
                {
                    safeX = safeTop = 0;
                    safeWidth = Math.Max(1, screenWidth);
                    safeHeight = Math.Max(1, screenHeight);
                }
                Scale = Math.Min(safeWidth / Width, safeHeight / Height);
                Left = safeX + (safeWidth - Width * Scale) / 2;
                Top = safeTop + (safeHeight - Height * Scale) / 2;
                SafeWidth = safeWidth / Scale;
                SafeHeight = safeHeight / Scale;
            }

            public Point ToCanvas(Point screen) => new Point((screen.X - Left) / Scale, (screen.Y - Top) / Scale);
        }
    }
}
