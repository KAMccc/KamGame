using System;
using System.Collections.Generic;

namespace Mosslight.B4
{
    internal static class B4TalentLayout
    {
        public const int MedalRadius = 32, HalfCardWidth = 47, CardBottom = 49;
        private const int RoutePadding = 5;

        public static readonly IReadOnlyList<(B4TalentArea Area, string Name, int X, int Y)> Landmarks =
            Array.AsReadOnly(new[]
            {
                (B4TalentArea.Heroes, "英雄训练", 0, -232),
                (B4TalentArea.Defense, "萝卜守护", -143, -62),
                (B4TalentArea.Supply, "战地补给", 0, 89),
                (B4TalentArea.Market, "集市经营", 143, -62),
            });

        public const int LandmarkHalfWidth = 59, LandmarkHalfHeight = 20;

        internal readonly struct Route
        {
            public readonly B4Talent From, To;
            public readonly bool Combination;
            public bool CrossArea => B4TalentWeb.Node(From).Area != B4TalentWeb.Node(To).Area;
            public readonly IReadOnlyList<(int X, int Y)> Points;

            public Route(B4Talent from, B4Talent to, bool combination, (int X, int Y)[] points)
            {
                From = from;
                To = to;
                Combination = combination;
                Points = points;
            }
        }

        public static IReadOnlyList<Route> Routes { get; } = CreateRoutes();

        public static (int X, int Y) Position(B4Talent id)
        {
            var node = B4TalentWeb.Node(id);
            return (node.X, node.Y);
        }

        public static (int X, int Y) Edge(B4Talent id, (int X, int Y) toward)
        {
            var center = Position(id);
            if (toward.X != center.X) return (center.X + Math.Sign(toward.X - center.X) * MedalRadius, center.Y);
            return (center.X, center.Y + (toward.Y < center.Y ? -MedalRadius : CardBottom));
        }

        public static bool HasClearPassage(B4Talent from, B4Talent to, (int X, int Y) a, (int X, int Y) b)
        {
            if (a.X != b.X && a.Y != b.Y) return false;
            if (Intersects(a, b, -57, -48, 57, 48)) return false;
            foreach (var landmark in Landmarks)
            {
                if (Intersects(a, b, landmark.X - LandmarkHalfWidth - RoutePadding,
                    landmark.Y - LandmarkHalfHeight - RoutePadding, landmark.X + LandmarkHalfWidth + RoutePadding,
                    landmark.Y + LandmarkHalfHeight + RoutePadding)) return false;
            }
            foreach (var node in B4TalentWeb.Nodes)
                if (node.Id != from && node.Id != to &&
                    Intersects(a, b, node.X - HalfCardWidth - RoutePadding, node.Y - MedalRadius - RoutePadding,
                        node.X + HalfCardWidth + RoutePadding, node.Y + CardBottom + RoutePadding))
                    return false;
            return true;
        }

        private static bool Intersects((int X, int Y) a, (int X, int Y) b, int left, int top, int right, int bottom) =>
            Math.Min(a.X, b.X) <= right && Math.Max(a.X, b.X) >= left &&
            Math.Min(a.Y, b.Y) <= bottom && Math.Max(a.Y, b.Y) >= top;

        private static IReadOnlyList<Route> CreateRoutes()
        {
            var columns = new SortedSet<int> { -74, 0, 74 };
            var rows = new SortedSet<int> { -58, 0, 58 };
            foreach (var node in B4TalentWeb.Nodes)
            {
                columns.Add(node.X - HalfCardWidth - 10);
                columns.Add(node.X + HalfCardWidth + 10);
                rows.Add(node.Y - MedalRadius - 10);
                rows.Add(node.Y + CardBottom + 10);
            }

            var routes = new List<Route>();
            foreach (var node in B4TalentWeb.Nodes)
            {
                if (node.Prerequisite is B4Talent parent)
                    routes.Add(Connect(parent, node.Id, node.Combination, columns, rows));
                if (node.Secondary is B4Talent other)
                    routes.Add(Connect(other, node.Id, true, columns, rows));
            }
            return routes.AsReadOnly();
        }

        private static Route Connect(B4Talent from, B4Talent to, bool combination, SortedSet<int> columns, SortedSet<int> rows)
        {
            var points = FindPath(from, to, columns, rows);
            points[0] = Edge(from, points[1]);
            points[^1] = Edge(to, points[^2]);
            return new Route(from, to, combination, points);
        }

        private static (int X, int Y)[] FindPath(B4Talent from, B4Talent to, SortedSet<int> columns, SortedSet<int> rows)
        {
            var a = Position(from);
            var b = Position(to);
            if (from == B4Talent.MarketIncome)
            {
                // The two shop lanes share the entrance and split beyond the market sign.
                const int marketFork = 224;
                return new[] { a, (marketFork, a.Y), (marketFork, b.Y), b };
            }
            if (from == B4Talent.RabbitArrows && to == B4Talent.RabbitDiscount)
            {
                // Route the cross-area prerequisite along the north edge over the other professions.
                const int northLane = -415;
                return new[] { a, (a.X, northLane), (b.X, northLane), b };
            }
            (int X, int Y)[] best = null;
            int score = int.MaxValue;

            void Consider(params (int X, int Y)[] trial)
            {
                int count = 1;
                int length = 0;
                for (int i = 1; i < trial.Length; i++)
                {
                    var previous = trial[count - 1];
                    var point = trial[i];
                    if (previous == point) continue;
                    if (!HasClearPassage(from, to, previous, point)) return;
                    length += Math.Abs(previous.X - point.X) + Math.Abs(previous.Y - point.Y);
                    if (count > 1)
                    {
                        var beforeTurn = trial[count - 2];
                        if (beforeTurn.X == previous.X && previous.X == point.X ||
                            beforeTurn.Y == previous.Y && previous.Y == point.Y)
                        {
                            trial[count - 1] = point;
                            continue;
                        }
                    }
                    trial[count++] = point;
                }
                // With equal length, use the center of the open lane rather than hugging either node.
                int balance = count == 4
                    ? Math.Abs((trial[1].X - a.X) + (trial[1].Y - a.Y) -
                        (b.X - trial[2].X) - (b.Y - trial[2].Y)) / 10
                    : 0;
                int candidateScore = length + (count - 2) * 38 + balance;
                if (candidateScore >= score) return;
                Array.Resize(ref trial, count);
                score = candidateScore;
                best = trial;
            }

            Consider(a, b);
            Consider(a, (a.X, b.Y), b);
            Consider(a, (b.X, a.Y), b);
            foreach (int x in columns) Consider(a, (x, a.Y), (x, b.Y), b);
            foreach (int y in rows) Consider(a, (a.X, y), (b.X, y), b);
            if (best != null) return best;

            foreach (int x in columns)
            foreach (int y in rows)
            {
                Consider(a, (x, a.Y), (x, y), (b.X, y), b);
                Consider(a, (a.X, y), (x, y), (x, b.Y), b);
            }
            return best ?? throw new InvalidOperationException($"No clear talent route from {from} to {to}.");
        }
    }
}
