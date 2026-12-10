using System;
using System.Collections;
using System.IO;
using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const float TalentScale = .8f, TalentToastDuration = 1.75f;
        private const float TalentHeaderHeight = 92, TalentHeaderFade = 27;
        private static readonly Rect TalentMap = new Rect(0, TalentHeaderHeight, Width, Height - TalentHeaderHeight);
        private static readonly Rect TalentSheet = new Rect(16, 470, 328, 160);
        private static readonly Rect TalentBack = new Rect(15, 17, 41, 39);
        private static readonly Rect TalentClose = new Rect(293, 481, 37, 35);
        private static readonly Rect TalentLearn = new Rect(32, 586, 296, 32);
        private static readonly Rect TalentHome = new Rect(112, 598, 136, 32);
        private static readonly Vector2 TalentCenter = new Vector2(180, 312);
        private static readonly Color TalentPaper = new Color32(255, 240, 201, 255);
        private static readonly Color TalentBorder = new Color32(153, 101, 53, 255);
        private static readonly Color TalentGreen = new Color32(68, 97, 44, 255);
        private static readonly Color TalentOrange = new Color32(225, 128, 43, 255);
        private static readonly Color TalentGrass = new Color32(201, 221, 145, 255);
        private static readonly Color TalentHeaderGrass = new Color32(213, 229, 155, 255);
        private static readonly Color TalentOlive = new Color32(117, 104, 71, 255);
        private static readonly Color TalentMuted = new Color32(233, 221, 178, 255);
        private static readonly Color TalentLockedTint = new Color32(216, 208, 169, 255);
        private static readonly Color TalentShadow = new Color32(80, 91, 37, 54);
        private static readonly Color TalentRule = new Color32(191, 140, 76, 120);

        private enum TalentArt { Title, WickerPaper, Medal, Landmark, Basket, Flowers }
        private enum TalentState { Locked, LowPoints, Available, Learned }
        private enum TalentControl { None, Back, Home, Close, Learn }

        private static readonly Rect[] TalentArtUv =
        {
            ArtUv(44, 139, 441, 226), ArtUv(541, 128, 454, 257), ArtUv(1110, 86, 325, 336),
            ArtUv(51, 664, 424, 169), ArtUv(577, 587, 377, 305), ArtUv(1141, 675, 267, 158),
        };

        private static readonly (int X, int Y)[] TalentFlowerBeds =
        {
            (-66, 56), (71, 38), (-103, -83), (106, -98),
            (-74, -259), (70, -257), (-145, 267), (126, 292), (174, 199),
            (-361, 91), (357, 46), (448, 170), (503, -182),
        };

        private Texture2D talentGui, talentGarden, talentProps, talentHeaderFade;
        private GUIStyle talentTitle, talentName, talentLandmark, talentBody, talentRequirement, talentDetailTitle;
        private Vector2 talentPan, talentPress, talentStartPan;
        private int talentPointer = NoPointer;
        private bool movingTalentMap;
        private B4Talent? selectedTalent, pressedTalent;
        private TalentControl pressedTalentControl;
        private float talentToastLife;
        private int talentToastPoints;

        private void LoadTalentArt()
        {
            talentGui = Asset("CarrotTown/talent-gui");
            talentGarden = Asset("CarrotTown/talent-garden");
            talentProps = Asset("CarrotTown/talent-props");
            talentHeaderFade = new Texture2D(1, 32, TextureFormat.RGBA32, false)
            {
                wrapMode = TextureWrapMode.Clamp,
                filterMode = FilterMode.Bilinear,
            };
            for (int y = 0; y < talentHeaderFade.height; y++)
                talentHeaderFade.SetPixel(0, y, Fade(TalentHeaderGrass, Mathf.SmoothStep(0, 1, y / 31f)));
            talentHeaderFade.Apply(false, true);
        }

        private void OpenTalents()
        {
            CancelTalentGesture();
            talentPan = Vector2.zero;
            selectedTalent = null;
            page = TownPage.Talents;
        }

        private void PrepareTalentStyles()
        {
            if (talentTitle != null) return;
            talentTitle = new GUIStyle(largeText) { fontSize = 29 };
            talentLandmark = new GUIStyle(largeText) { fontSize = 14 };
            talentName = new GUIStyle(smallText) { fontSize = 12 };
            talentBody = new GUIStyle(talentName) { fontSize = 13, alignment = TextAnchor.MiddleLeft, wordWrap = true };
            talentRequirement = new GUIStyle(talentName) { alignment = TextAnchor.MiddleLeft, fontSize = 11 };
            talentDetailTitle = new GUIStyle(talentBody) { fontSize = 20, wordWrap = false };
        }

        private void DrawTalentEntry()
        {
            PrepareTalentStyles();
            ReadTalentMouse();
            if (page != TownPage.Talents || Event.current.type != EventType.Repaint) return;

            DrawTalentTerrain();
            DrawTalentRoutes();
            foreach (var node in B4TalentWeb.Nodes) DrawTalentNode(node);
            if (selectedTalent is B4Talent selected) DrawTalentCrossLinks(selected);
            DrawTalentHeader();
            if (selectedTalent is B4Talent id) DrawTalentDetails(B4TalentWeb.Node(id));
            else if (talentPan.sqrMagnitude > 36)
                DrawTalentSmallControl(TalentHome, "回到中央", TalentControl.Home);
        }

        private Vector2 MapPoint(Vector2 point) => TalentCenter + talentPan + point * TalentScale;
        private Vector2 MapPoint((int X, int Y) point) => MapPoint(new Vector2(point.X, point.Y));
        private Vector2 NodePoint(B4TalentNode node) => MapPoint((node.X, node.Y));

        private static Rect ArtUv(float x, float y, float width, float height) =>
            new Rect(x / 1536, 1 - (y + height) / 1024, width / 1536, height / 1024);

        private void DrawTalentArt(Rect rect, TalentArt art) =>
            GUI.DrawTextureWithTexCoords(rect, talentGui, TalentArtUv[(int)art], true);

        private void DrawTalentTerrain()
        {
            Fill(new Rect(0, 0, Width, Height), TalentGrass);
            var corner = MapPoint(new Vector2(-520, -470));
            GUI.DrawTexture(new Rect(corner.x, corner.y, 1200 * TalentScale, 950 * TalentScale), talentGarden);
            foreach (var bed in TalentFlowerBeds)
            {
                var flowers = CenterRect(MapPoint(bed), 21, 12);
                if (TalentMap.Overlaps(flowers)) DrawTalentArt(flowers, TalentArt.Flowers);
            }
            foreach (var landmark in B4TalentLayout.Landmarks)
            {
                var position = MapPoint((landmark.X, landmark.Y));
                var sign = CenterRect(position, 2 * B4TalentLayout.LandmarkHalfWidth * TalentScale,
                    2 * B4TalentLayout.LandmarkHalfHeight * TalentScale);
                if (!TalentMap.Overlaps(sign)) continue;
                Round(new Rect(sign.x + 8, sign.yMax - 5, sign.width - 16, 6), TalentShadow, 3);
                DrawTalentArt(sign, TalentArt.Landmark);
                Label(new Rect(sign.x, sign.y - 1, sign.width, sign.height), landmark.Name, talentLandmark, PrepText);
            }

            var gardenCenter = MapPoint(Vector2.zero);
            Round(CenterRect(gardenCenter + new Vector2(1, 26), 66, 11), TalentShadow, 6);
            GUI.DrawTexture(new Rect(gardenCenter.x - 33, gardenCenter.y - 38, 66, 66), carrot, ScaleMode.ScaleToFit);
        }

        private void DrawTalentHeader()
        {
            const float fadeTop = TalentHeaderHeight - 5;
            Fill(new Rect(0, 0, Width, fadeTop), TalentHeaderGrass);
            GUI.DrawTexture(new Rect(0, fadeTop, Width, TalentHeaderFade), talentHeaderFade);

            DrawTalentArt(new Rect(102, 4, 156, 54), TalentArt.Title);
            Label(new Rect(102, 22, 156, 29), "天赋", talentTitle, PrepText);
            DrawTalentSmallControl(TalentBack, "←", TalentControl.Back);

            var resources = new Rect(76, 61, 208, 25);
            Round(new Rect(resources.x, resources.y + 2, resources.width, resources.height), TalentShadow, 9);
            Paper(resources, TalentPaper, 9);
            Fill(new Rect(resources.center.x, resources.y + 5, 1, resources.height - 10), TalentRule);
            DrawTalentWallet(new Rect(resources.x + 5, resources.y, 98, resources.height),
                "天赋点", preparation.TalentPoints, true);
            DrawTalentWallet(new Rect(resources.center.x + 3, resources.y, 98, resources.height),
                "豆币", preparation.Coins, false);
        }

        private void DrawTalentWallet(Rect rect, string title, int amount, bool talent)
        {
            var icon = new Rect(rect.x + 6, rect.y + 5, 20, 15);
            if (talent) DrawTalentSeed(icon, 1);
            else GUI.DrawTexture(icon, beanIcon, ScaleMode.ScaleToFit);
            Label(new Rect(rect.x + 28, rect.y, 39, rect.height), title, talentName, PrepText);
            Label(new Rect(rect.x + 67, rect.y, 28, rect.height), amount.ToString(), talentLandmark,
                talent ? TalentGreen : PrepText);
        }

        private void DrawTalentRoutes()
        {
            foreach (var route in B4TalentLayout.Routes)
            {
                if (route.CrossArea) continue;
                DrawTalentRoute(route, false);
            }
            if (!selectedTalent.HasValue) return;
            foreach (var route in B4TalentLayout.Routes)
            {
                if (!route.CrossArea && (route.From == selectedTalent || route.To == selectedTalent))
                    DrawTalentRoute(route, true);
            }
        }

        private void DrawTalentRoute(B4TalentLayout.Route route, bool focused)
        {
            bool open = preparation.Learned(route.From);
            Color edge = focused ? new Color32(153, 91, 43, 255) :
                open ? new Color32(132, 109, 57, 255) : new Color32(160, 135, 79, 255);
            Color top = focused ? new Color32(247, 188, 96, 255) :
                open ? new Color32(232, 192, 109, 255) : new Color32(222, 199, 135, 255);

            // Run each layer across every bend before drawing the next layer.
            for (int layer = 0; layer < 2; layer++)
            for (int i = 1; i < route.Points.Count; i++)
                FillTalentRun(MapPoint(route.Points[i - 1]), MapPoint(route.Points[i]),
                    layer == 0 ? 7 : 4, layer == 0 ? edge : top, i > 1, i < route.Points.Count - 1);

            var last = MapPoint(route.Points[^1]);
            var approach = MapPoint(route.Points[^2]);
            var direction = (last - approach).normalized;
            DrawTalentChevron(last - direction * 12, direction, edge);
        }

        private static void FillTalentRun(Vector2 a, Vector2 b, float width, Color color, bool jointStart = false, bool jointEnd = false)
        {
            if (a.y == b.y)
            {
                float left = Mathf.Min(a.x, b.x), right = Mathf.Max(a.x, b.x);
                if (a.x > b.x) (jointStart, jointEnd) = (jointEnd, jointStart);
                Fill(Rect.MinMaxRect(left - (jointStart ? width / 2 : 0), a.y - width / 2,
                    right + (jointEnd ? width / 2 : 0), a.y + width / 2), color);
            }
            else
            {
                float top = Mathf.Min(a.y, b.y), bottom = Mathf.Max(a.y, b.y);
                if (a.y > b.y) (jointStart, jointEnd) = (jointEnd, jointStart);
                Fill(Rect.MinMaxRect(a.x - width / 2, top - (jointStart ? width / 2 : 0),
                    a.x + width / 2, bottom + (jointEnd ? width / 2 : 0)), color);
            }
        }

        private static void DrawTalentChevron(Vector2 tip, Vector2 direction, Color color)
        {
            var across = new Vector2(-direction.y, direction.x);
            for (int i = -3; i <= 3; i++)
            {
                var dot = tip + across * i - direction * Mathf.Abs(i);
                Fill(CenterRect(dot, 1.6f, 1.6f), color);
            }
        }

        private void DrawTalentCrossLinks(B4Talent selected)
        {
            var viewport = Rect.MinMaxRect(5, TalentMap.y + 4, Width - 5, TalentSheet.yMin - 5);
            foreach (var route in B4TalentLayout.Routes)
            {
                if (!route.CrossArea || route.From != selected && route.To != selected) continue;
                bool forward = route.From == selected;
                var target = B4TalentWeb.Node(forward ? route.To : route.From);
                var start = MapPoint(forward ? route.Points[0] : route.Points[^1]);
                if (!viewport.Contains(start)) continue;
                if (viewport.Contains(NodePoint(target)))
                {
                    for (int i = 1; i < route.Points.Count; i++)
                        DrawTalentDashes(MapPoint(route.Points[i - 1]), MapPoint(route.Points[i]));
                    continue;
                }

                var next = MapPoint(forward ? route.Points[1] : route.Points[^2]);
                var direction = (next - start).normalized;
                var end = start + direction * 23;
                DrawTalentDashes(start, end);
                // Side branches keep the caption at the end of the stub. Vertical branches use the open shoulder.
                float x = direction.x < 0 ? end.x - 62 : end.x + 2;
                float y = direction.y == 0 ? end.y - 9 : end.y - (direction.y < 0 ? 17 : 1);
                if (direction.y != 0) x = end.x + 5;
                var tag = new Rect(Mathf.Clamp(x, viewport.xMin, viewport.xMax - 60),
                    Mathf.Clamp(y, viewport.yMin, viewport.yMax - 18), 60, 18);
                Paper(tag, TalentPaper, 5);
                Label(tag, target.Name, talentName, PrepText);
            }
        }

        private static void DrawTalentDashes(Vector2 start, Vector2 end)
        {
            var direction = (end - start).normalized;
            float length = Vector2.Distance(start, end);
            var edge = new Color32(155, 88, 37, 255);
            for (float offset = 0; offset < length; offset += 8)
            {
                var a = start + direction * offset;
                var b = start + direction * Mathf.Min(offset + 5, length);
                FillTalentRun(a, b, 5, edge);
                FillTalentRun(a, b, 3, TalentOrange);
            }
        }

        private Rect TalentHit(B4TalentNode node)
        {
            var center = NodePoint(node);
            const float half = B4TalentLayout.HalfCardWidth * TalentScale;
            return Rect.MinMaxRect(center.x - half, center.y - B4TalentLayout.MedalRadius * TalentScale,
                center.x + half, center.y + B4TalentLayout.CardBottom * TalentScale);
        }

        private TalentState GetTalentState(B4Talent id)
        {
            if (preparation.Learned(id)) return TalentState.Learned;
            if (!preparation.MeetsRequirements(id)) return TalentState.Locked;
            return preparation.CanLearn(id) ? TalentState.Available : TalentState.LowPoints;
        }

        private void DrawTalentNode(B4TalentNode node)
        {
            var hit = TalentHit(node);
            if (!TalentMap.Overlaps(hit)) return;
            var center = NodePoint(node);
            var state = GetTalentState(node.Id);
            bool selected = selectedTalent == node.Id;
            bool ready = state == TalentState.Available || state == TalentState.Learned;
            float size = B4TalentLayout.MedalRadius * TalentScale * 2;
            Color rim = ready ? TalentGreen : TalentOlive;
            if (selected)
                Round(CenterRect(center, size + 10, size + 10), TalentOrange, (size + 10) * .5f);
            Round(CenterRect(center + new Vector2(0, 2), size + 2, size + 2), TalentShadow, size * .5f + 1);
            Round(CenterRect(center, size + 1, size + 1), rim, (size + 1) * .5f);
            DrawTalentArt(CenterRect(center, size - 5, size - 5), TalentArt.Medal);
            if (state == TalentState.Learned)
                Round(CenterRect(center, size - 12, size - 12), new Color32(194, 214, 125, 154), (size - 12) * .5f);
            if (state == TalentState.Locked)
                Round(CenterRect(center, size - 8, size - 8), new Color32(141, 142, 95, 101), (size - 8) * .5f);

            var previous = GUI.color;
            if (state == TalentState.Locked) GUI.color = TalentLockedTint;
            DrawTalentIcon(node.Id, CenterRect(center - Vector2.up * 1, 34, 34));
            GUI.color = previous;

            var plaque = Rect.MinMaxRect(hit.x, center.y + 18, hit.xMax, hit.yMax);
            Color face = selected ? new Color32(255, 218, 153, 255) : ready ? TalentPaper : TalentMuted;
            Round(new Rect(plaque.x, plaque.y + 2, plaque.width, plaque.height), TalentShadow, 6);
            Round(plaque, selected ? TalentOrange : rim, 6);
            Round(new Rect(plaque.x + 1, plaque.y + 1, plaque.width - 2, plaque.height - 2), face, 5);
            Fill(new Rect(plaque.x + 5, plaque.center.y, 2, 2), TalentRule);
            Fill(new Rect(plaque.xMax - 7, plaque.center.y, 2, 2), TalentRule);
            Label(plaque, node.Name, talentName, ready || selected ? PrepText : TalentOlive);

            var badge = CenterRect(center + new Vector2(19, 13), 17, 17);
            if (state == TalentState.Locked) DrawTalentLock(badge);
            else if (state == TalentState.Learned) TalentBadge(badge, "✓", TalentGreen);
            else TalentBadge(badge, node.Cost.ToString(), ready ? TalentGreen : TalentOlive);
        }

        private static void DrawTalentLock(Rect badge)
        {
            Round(badge, Cream, 8);
            Round(new Rect(badge.x + 1, badge.y + 1, badge.width - 2, badge.height - 2), TalentOlive, 7);
            Round(new Rect(badge.x + 6, badge.y + 4, 5, 6), Cream, 2);
            Round(new Rect(badge.x + 7, badge.y + 5, 3, 5), TalentOlive, 1);
            Round(new Rect(badge.x + 4, badge.y + 8, 9, 5), Cream, 1);
        }

        private void DrawTalentIcon(B4Talent id, Rect rect)
        {
            Role? role = id switch
            {
                B4Talent.Frontline or B4Talent.FoxGuard or B4Talent.VineGuard => Role.Fox,
                B4Talent.Backline or B4Talent.RabbitArrows or B4Talent.RabbitDiscount => Role.Rabbit,
                B4Talent.BadgerCleave => Role.Badger,
                B4Talent.OwlBurst => Role.Owl,
                B4Talent.SheepHeal => Role.Sheep,
                _ => null,
            };
            if (role.HasValue)
            {
                var idlePortrait = new Rect(36f / 528, 1 - 90f / 282, 64f / 528, 72f / 282);
                GUI.DrawTextureWithTexCoords(rect, heroes[(int)role.Value], idlePortrait, true);
                return;
            }
            if (id == B4Talent.LargerBasket)
            {
                DrawTalentArt(CenterRect(rect.center, rect.width, rect.width * .81f), TalentArt.Basket);
                return;
            }

            int prop = id switch
            {
                B4Talent.PurchaseSupply => 0,
                B4Talent.BasicPackDiscount => 1,
                B4Talent.WaveRepair => 2,
                B4Talent.EarlySupply => 3,
                B4Talent.FreeRefresh => 4,
                B4Talent.BulkDiscount => 5,
                _ => -1,
            };
            if (prop >= 0)
            {
                var uv = new Rect(prop % 3 / 3f, (1 - prop / 3) / 2f, 1f / 3, 1f / 2);
                GUI.DrawTextureWithTexCoords(rect, talentProps, uv, true);
                return;
            }

            var texture = id switch
            {
                B4Talent.CarrotHealth => carrotIcon,
                B4Talent.PebbleDamage => SkillCover(B4Pack.Pebble),
                B4Talent.MarketIncome => beanIcon,
                B4Talent.CareerOrder => upgradeHeroPack,
                _ => basicHeroPack,
            };
            GUI.DrawTexture(rect, texture, ScaleMode.ScaleToFit);
        }

        private void DrawTalentDetails(B4TalentNode node)
        {
            DrawTalentDetailFrame(TalentSheet);
            var state = GetTalentState(node.Id);
            DrawTalentArt(new Rect(33, 482, 37, 38), TalentArt.Medal);
            DrawTalentIcon(node.Id, new Rect(37, 486, 29, 30));
            Label(new Rect(78, 482, 145, 23), node.Name, talentDetailTitle, PrepText);
            string timing = node.Area == B4TalentArea.Market ? "本轮备战生效" : "下一场守卫生效";
            Label(new Rect(79, 506, 127, 13), timing, talentRequirement, TalentGreen);

            var cost = new Rect(215, 488, 70, 20);
            Paper(cost, TalentPaper, 6);
            DrawTalentSeed(new Rect(cost.x + 4, cost.y + 2, 14, 14), 1);
            Label(new Rect(cost.x + 22, cost.y, 45, cost.height), $"{node.Cost} 天赋点", talentRequirement, PrepText);
            DrawTalentSmallControl(CenterRect(TalentClose.center, 25, 25), "×", TalentControl.Close);

            Fill(new Rect(32, 523, 296, 1), TalentRule);
            Label(new Rect(34, 525, 292, 28), node.Effect, talentBody, PrepText);
            DrawTalentRequirements(node);
            DrawTalentLearnButton(state, node.Cost);
        }

        private void DrawTalentDetailFrame(Rect frame)
        {
            Round(new Rect(frame.x + 2, frame.y + 4, frame.width, frame.height), TalentShadow, 16);
            Rect uv = TalentArtUv[(int)TalentArt.WickerPaper];
            const float borderU = 58f / 1536, borderV = 47f / 1024;
            var sourceX = new Vector4(uv.xMin, uv.xMin + borderU, uv.xMax - borderU, uv.xMax);
            var sourceY = new Vector4(uv.yMax, uv.yMax - borderV, uv.yMin + borderV, uv.yMin);
            var targetX = new Vector4(frame.xMin, frame.xMin + 21, frame.xMax - 21, frame.xMax);
            var targetY = new Vector4(frame.yMin, frame.yMin + 12, frame.yMax - 12, frame.yMax);
            for (int y = 0; y < 3; y++)
            for (int x = 0; x < 3; x++)
            {
                var rect = Rect.MinMaxRect(targetX[x], targetY[y], targetX[x + 1], targetY[y + 1]);
                var slice = Rect.MinMaxRect(sourceX[x], sourceY[y + 1], sourceX[x + 1], sourceY[y]);
                GUI.DrawTextureWithTexCoords(rect, talentGui, slice, true);
            }
        }

        private void DrawTalentRequirements(B4TalentNode node)
        {
            var band = new Rect(32, 552, 296, 29);
            Round(band, new Color32(237, 219, 173, 255), 6);
            if (node.Prerequisite is not B4Talent parent)
            {
                Label(new Rect(42, 553, 275, 27), "无需前置", talentRequirement, TalentGreen);
                return;
            }

            Label(new Rect(41, 553, 41, node.Combination ? 14 : 27), "前置", talentRequirement, PrepText);
            var first = new Rect(81, node.Combination ? 553 : 558, 92, 14);
            DrawTalentRequirement(first, B4TalentWeb.Node(parent).Name, preparation.Learned(parent));
            if (node.Secondary is not B4Talent other) return;
            DrawTalentRequirement(new Rect(180, 553, 121, 14), B4TalentWeb.Node(other).Name, preparation.Learned(other));
            DrawTalentRequirement(new Rect(81, 566, 175, 14), $"首通第 {B4TalentWeb.CombinationStage} 关",
                preparation.ClearedStage >= B4TalentWeb.CombinationStage);
        }

        private void DrawTalentRequirement(Rect row, string name, bool met)
        {
            var icon = new Rect(row.x, row.center.y - 5, 10, 10);
            if (met)
            {
                Round(icon, TalentGreen, 5);
                Label(icon, "✓", smallText, Cream);
            }
            else
            {
                Round(icon, TalentOlive, 5);
                Round(new Rect(icon.x + 2, icon.y + 2, 6, 6), TalentMuted, 3);
            }
            Label(new Rect(row.x + 15, row.y, row.width - 15, row.height), name, talentRequirement,
                met ? TalentGreen : PrepText);
        }

        private void DrawTalentLearnButton(TalentState state, int cost)
        {
            bool active = state == TalentState.Available;
            bool learned = state == TalentState.Learned;
            Color edge = active ? new Color32(136, 63, 23, 255) : learned ? TalentGreen : TalentBorder;
            Color face = active ? new Color32(218, 100, 28, 255) :
                learned ? new Color32(214, 229, 166, 255) : new Color32(229, 213, 178, 255);
            var rect = TalentLearn;
            if (pressedTalentControl == TalentControl.Learn) rect.y += 1;
            Round(new Rect(rect.x, rect.y + 2, rect.width, rect.height), TalentShadow, 7);
            Round(rect, edge, 7);
            Round(new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2), face, 6);
            string text = state switch
            {
                TalentState.Learned => "✓  已学习",
                TalentState.Available => $"学习 · {cost} 天赋点",
                TalentState.LowPoints => "天赋点不足",
                _ => "前置未满足",
            };
            Label(rect, text, talentLandmark, active ? Cream : learned ? TalentGreen : PrepText);
        }

        private void DrawTalentSmallControl(Rect rect, string text, TalentControl control)
        {
            Round(new Rect(rect.x, rect.y + 2, rect.width, rect.height), TalentShadow, 8);
            if (pressedTalentControl == control) rect.y += 1;
            Paper(rect, TalentPaper, 8);
            Label(rect, text, control == TalentControl.Home ? talentName : largeText, PrepText);
        }

        private void DrawTalentToast()
        {
            if (talentToastLife <= 0 || battle.State != BattleState.Active) return;
            float alpha = Mathf.Clamp01(talentToastLife / .35f);
            var rect = new Rect(14, 79, 102, 35);
            Paper(rect, TalentPaper, 7, alpha);
            DrawTalentSeed(new Rect(20, 87, 21, 15), alpha);
            PrepareTalentStyles();
            Label(new Rect(42, 81, 70, 16), $"天赋点 +{talentToastPoints}", talentName, Fade(PrepText, alpha));
            Label(new Rect(42, 97, 70, 13), "结算后可用", smallText, Fade(TalentGreen, alpha));
        }

        private static void DrawTalentSeed(Rect rect, float alpha)
        {
            Round(new Rect(rect.center.x - 1, rect.y + 6, 3, 10), Fade(TalentGreen, alpha), 1);
            Round(new Rect(rect.x + 2, rect.y + 3, rect.width * .5f, 6), Fade(new Color32(126, 170, 52, 255), alpha), 3);
            Round(new Rect(rect.center.x, rect.y + 1, rect.width * .5f, 7), Fade(new Color32(100, 150, 38, 255), alpha), 4);
        }

        private static Color Fade(Color color, float alpha)
        {
            color.a *= alpha;
            return color;
        }

        private void TalentBadge(Rect rect, string value, Color color)
        {
            Round(rect, Cream, 8);
            Round(new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2), color, 7);
            Label(rect, value, smallText, Cream);
        }

        private bool TalentAction(Rect rect, string text, bool interactive, bool enabled = true, bool primary = false)
        {
            Color fill = !enabled ? new Color32(231, 224, 191, 255) : primary ? TalentOrange : TalentPaper;
            Paper(rect, fill, 7);
            Label(rect, text, primary ? talentName : smallText, primary && enabled ? Cream : PrepText);
            return interactive && enabled && ArtworkButton(rect, text);
        }

        private static void Paper(Rect rect, Color color, float radius, float alpha = 1)
        {
            Round(rect, Fade(TalentBorder, alpha), radius);
            Round(new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2), Fade(color, alpha), radius - 1);
        }

        private static Rect CenterRect(Vector2 center, float width, float height) =>
            new Rect(center.x - width * .5f, center.y - height * .5f, width, height);

        private static void Round(Rect rect, Color color, float radius) =>
            GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0, color, 0, radius);


        private B4Talent? PickTalent(Vector2 position)
        {
            for (int i = B4TalentWeb.Nodes.Count - 1; i >= 0; i--)
            {
                var node = B4TalentWeb.Nodes[i];
                if (TalentHit(node).Contains(position)) return node.Id;
            }
            return null;
        }

        private TalentControl PickTalentControl(Vector2 position)
        {
            if (TalentBack.Contains(position)) return TalentControl.Back;
            if (selectedTalent.HasValue)
            {
                if (TalentClose.Contains(position)) return TalentControl.Close;
                if (TalentLearn.Contains(position)) return TalentControl.Learn;
            }
            else if (talentPan.sqrMagnitude > 36 && TalentHome.Contains(position)) return TalentControl.Home;
            return TalentControl.None;
        }

        private bool CanTouchTalentMap(Vector2 position) =>
            TalentMap.Contains(position) && !(selectedTalent.HasValue && TalentSheet.Contains(position));

        private bool BeginTalentGesture(int pointer, Vector2 position)
        {
            if (talentPointer != NoPointer) return false;
            var control = PickTalentControl(position);
            if (control == TalentControl.None && !CanTouchTalentMap(position)) return false;
            talentPointer = pointer;
            talentPress = position;
            talentStartPan = talentPan;
            pressedTalentControl = control;
            if (control == TalentControl.None) pressedTalent = PickTalent(position);
            return true;
        }

        private void MoveTalentGesture(Vector2 position)
        {
            var delta = position - talentPress;
            movingTalentMap |= delta.sqrMagnitude >= 36;
            if (!movingTalentMap || pressedTalentControl != TalentControl.None) return;
            var next = talentStartPan + delta;
            talentPan = new Vector2(Mathf.Clamp(next.x, -473, 345), Mathf.Clamp(next.y, -253, 335));
        }

        private void EndTalentGesture(Vector2 position)
        {
            MoveTalentGesture(position);
            bool clicked = !movingTalentMap;
            var control = pressedTalentControl;
            var node = pressedTalent;
            CancelTalentGesture();
            if (!clicked) return;
            if (control == TalentControl.None)
            {
                if (CanTouchTalentMap(position) && node == PickTalent(position)) selectedTalent = node;
                return;
            }
            if (PickTalentControl(position) != control) return;
            switch (control)
            {
                case TalentControl.Back: OpenPreparation(); break;
                case TalentControl.Home: talentPan = Vector2.zero; break;
                case TalentControl.Close: selectedTalent = null; break;
                case TalentControl.Learn:
                    if (selectedTalent is B4Talent id) preparation.TryLearn(id);
                    break;
            }
        }

        private void CancelTalentGesture()
        {
            talentPointer = NoPointer;
            pressedTalent = null;
            pressedTalentControl = TalentControl.None;
            movingTalentMap = false;
        }

        private void ReadTalentMouse()
        {
            if (Input.touchCount > 0 || Time.frameCount == lastTouchFrame) return;
            var input = Event.current;
            if (input.type == EventType.MouseDown && input.button == 0 && BeginTalentGesture(MousePointer, input.mousePosition))
                input.Use();
            else if (talentPointer == MousePointer && input.type == EventType.MouseDrag)
            {
                MoveTalentGesture(input.mousePosition);
                input.Use();
            }
            else if (talentPointer == MousePointer && input.rawType == EventType.MouseUp && input.button == 0)
            {
                EndTalentGesture(input.mousePosition);
                if (input.type != EventType.Used) input.Use();
            }
        }

        private void ReadTalentTouches()
        {
            int count = Input.touchCount;
            if (count == 0) return;
            if (talentPointer == MousePointer) CancelTalentGesture();
            lastTouchFrame = Time.frameCount;
            var view = Viewport();
            float scale = view.Scale * PortraitLayout.Width / Width;
            for (int i = 0; i < count; i++)
            {
                var touch = Input.GetTouch(i);
                var point = new Vector2((touch.position.x - view.Left) / scale,
                    (Screen.height - touch.position.y - view.Top) / scale);
                if (touch.phase == TouchPhase.Began) BeginTalentGesture(touch.fingerId, point);
                else if (talentPointer == touch.fingerId)
                {
                    if (touch.phase == TouchPhase.Canceled) CancelTalentGesture();
                    else if (touch.phase == TouchPhase.Ended) EndTalentGesture(point);
                    else MoveTalentGesture(point);
                }
            }
        }


        private IEnumerator CaptureTalentWeb(string directory)
        {
            Directory.CreateDirectory(directory);
            captureFrozen = true;
            Application.runInBackground = true;
            // The scripted tour can finish before the Windows splash hands over the back buffer.
            yield return new WaitForSecondsRealtime(3.5f);
            OpenPreparation();
            OpenTalents();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-web.png"));

            OpenPreparation();
            if (!preparation.TryBuy(0)) throw new InvalidOperationException("Expected the paid basket to accept a pack.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-shop.png"));
            OpenTalents();

            var origin = new Vector2(180, 353);
            foreach (var direction in new[] { Vector2.left, Vector2.right, Vector2.up, Vector2.down })
            {
                if (!BeginTalentGesture(MousePointer, origin)) throw new InvalidOperationException("The talent map rejected a drag.");
                EndTalentGesture(origin + direction * 100);
                if (talentPan != direction * 100 || selectedTalent.HasValue)
                    throw new InvalidOperationException("Dragging must move the map without selecting a node.");
                TapTalentFixture(TalentHome.center);
                if (talentPan != Vector2.zero) throw new InvalidOperationException("The return control must center the map.");
            }
            if (!BeginTalentGesture(MousePointer, origin)) throw new InvalidOperationException("Expected the hero rows above the plaza.");
            EndTalentGesture(origin + Vector2.up * 155);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-hero-grid.png"));
            OpenTalents();

            TapTalentFixture(NodePoint(B4TalentWeb.Node(B4Talent.Backline)));
            if (selectedTalent != B4Talent.Backline || talentPan != Vector2.zero ||
                GetTalentState(B4Talent.Backline) != TalentState.Available)
                throw new InvalidOperationException("Selection must leave the viewport still and show an available talent.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-learnable.png"));
            TapTalentFixture(TalentLearn.center);
            if (GetTalentState(B4Talent.Backline) != TalentState.Learned || preparation.TalentPoints != 1)
                throw new InvalidOperationException("Using the learn control must spend one talent point and mark the node learned.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-learned.png"));

            TapTalentFixture(TalentClose.center);
            if (selectedTalent.HasValue || talentPan != Vector2.zero)
                throw new InvalidOperationException("Closing the details must leave the map in place.");
            TapTalentFixture(NodePoint(B4TalentWeb.Node(B4Talent.EarlySupply)));
            TapTalentFixture(TalentLearn.center);
            TapTalentFixture(NodePoint(B4TalentWeb.Node(B4Talent.LargerBasket)));
            if (selectedTalent != B4Talent.LargerBasket || GetTalentState(B4Talent.LargerBasket) != TalentState.LowPoints)
                throw new InvalidOperationException("A reachable talent with too few points must show the low-points state.");
            TapTalentFixture(TalentLearn.center);
            if (preparation.Learned(B4Talent.LargerBasket) || preparation.TalentPoints != 0)
                throw new InvalidOperationException("The unavailable action must not learn a talent or spend points.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-low-points.png"));

            TapTalentFixture(TalentBack.center);
            if (page != TownPage.Preparation || preparation.Opening.Count != 1 ||
                preparation.Coins != B4Preparation.StartingCoins - 3)
                throw new InvalidOperationException("Returning from the talent web must preserve the shopping basket.");
            StartPreparedBattle();
            for (int frame = 0; frame < 5200 && talentToastLife == 0; frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied) battle.Hurt(unit, unit.Health);
                battle.Step(1f / 60);
                RecordBattleResult();
            }
            if (talentToastPoints != 1 || battle.CompletedWaves != 2)
                throw new InvalidOperationException("The second-wave milestone did not raise the toast.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-wave-reward.png"));
            for (int frame = 0; frame < 5200 && battle.State < BattleState.Victory; frame++)
            {
                foreach (var unit in battle.Units)
                    if (!unit.Allied) battle.Hurt(unit, unit.Health);
                battle.Step(1f / 60);
                RecordBattleResult();
            }
            if (battle.State != BattleState.Victory || preparation.TalentReward != 3)
                throw new InvalidOperationException("The full stage should award three talent points.");
            yield return CaptureVictoryResult(directory);
            OpenTalents();
            if (!BeginTalentGesture(MousePointer, origin)) throw new InvalidOperationException("Expected the battle supply route.");
            EndTalentGesture(origin + Vector2.down * 119);
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-supply.png"));

            var target = NodePoint(B4TalentWeb.Node(B4Talent.LargerBasket));
            TapTalentFixture(target);
            if (selectedTalent != B4Talent.LargerBasket || GetTalentState(B4Talent.LargerBasket) != TalentState.Available)
                throw new InvalidOperationException("The battle supply detail must show a learnable basket.");
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-details.png"));

            TapTalentFixture(NodePoint(B4TalentWeb.Node(B4Talent.PurchaseSupply)));
            var procurement = B4TalentWeb.Node(B4Talent.PurchaseSupply);
            if (selectedTalent != procurement.Id || GetTalentState(procurement.Id) != TalentState.Locked ||
                preparation.Learned(procurement.Prerequisite.Value) || preparation.Learned(procurement.Secondary.Value) ||
                preparation.ClearedStage >= B4TalentWeb.CombinationStage || talentPan != Vector2.down * 119)
                throw new InvalidOperationException("Procurement must show two unmet talents and the first-clear condition without moving the map.");
            if (!BeginTalentGesture(MousePointer, new Vector2(TalentSheet.x - 6, TalentSheet.center.y)))
                throw new InvalidOperationException("The visible map beside the details must accept dragging.");
            CancelTalentGesture();
            yield return new WaitForEndOfFrame();
            SaveFrame(Path.Combine(directory, "talent-combination.png"));
            Debug.Log("B4 TALENT WEB CAPTURE PASS");
            Application.Quit(0);
        }

        private void TapTalentFixture(Vector2 position)
        {
            if (!BeginTalentGesture(MousePointer, position))
                throw new InvalidOperationException($"The talent screen rejected the tap at {position}.");
            EndTalentGesture(position);
        }
    }
}


