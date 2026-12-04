using System.Collections.Generic;
using UnityEngine;

namespace Mosslight
{
    public sealed partial class BattleDemoView
    {
        private static readonly Rect TalentMapBounds = new Rect(29, 110, 482, 537);
        private static readonly Rect TalentCenterButton = new Rect(408, 603, 92, 33);
        private static readonly (Vector2 Direction, string Name, Color Color)[] TalentRoutes =
        {
            (Vector2.zero, "", new Color32(225, 190, 111, 255)),
            (new Vector2(-0.71f, -0.71f), "信标", new Color32(225, 190, 111, 255)),
            (new Vector2(0.71f, -0.71f), "光标", new Color32(151, 211, 244, 255)),
            (new Vector2(0.86f, 0.50f), "后勤", new Color32(235, 170, 205, 255)),
            (new Vector2(-0.86f, 0.50f), "英雄", new Color32(171, 221, 145, 255)),
            (Vector2.up, "雾巡", new Color32(200, 177, 220, 255)),
        };

        private sealed class TalentLink
        {
            public TalentId Child;
            public TalentId Parent;
            public Rect Area;
            public Texture2D Rim;
            public Texture2D Channel;
        }

        private List<TalentLink> talentLinks;
        private TalentId selectedTalent;
        private Vector2 talentPan;
        private Vector2 talentPress;
        private Vector2 talentPanAtPress;
        private bool talentDragging;
        private int talentMapControl;

        private void DrawTalentTree()
        {
            PaintBoard(new Rect(20, 100, 500, 745), menuArt.Stone, true);
            Write(new Rect(28, 26, 285, 60), "守灯天赋", 39, Parchment, bold: true);
            Counter(new Rect(358, 37, 154, 43), Emblem.Mastery, "精通", run.Talents.Mastery, Mint);
            DrawTalentMap();
            DrawTalentInscription(TalentProgress.Nodes[(int)selectedTalent]);
            if (CampAction(new Rect(23, 867, 494, 68), "返回", Parchment)) CloseTalentTree();
        }

        private void CloseTalentTree()
        {
            if (GUIUtility.hotControl == talentMapControl) GUIUtility.hotControl = 0;
            talentDragging = false;
            talentTreeOpen = false;
        }

        private void DrawTalentMap()
        {
            GUI.BeginGroup(TalentMapBounds);
            var bounds = new Rect(Vector2.zero, TalentMapBounds.size);
            talentMapControl = GUIUtility.GetControlID(FocusType.Passive);
            HandleTalentMapPointer(bounds);
            if (Event.current.type == EventType.Repaint)
            {
                Vector2 origin = TalentStonePoint(TalentProgress.Nodes[0]);
                Tint(RectAt(origin, 442, 442), menuArt.Compass, Alpha(Mint, 0.18f));
                Tint(RectAt(origin, 280, 220), glow, Alpha(new Color(0.31f, 0.60f, 0.52f), 0.14f));

                if (talentLinks == null) BuildTalentLinks();
                foreach (var link in talentLinks) DrawTalentLink(link, bounds);
                foreach (var node in TalentProgress.Nodes)
                    if (TalentStoneRect(node, 26).Overlaps(bounds)) DrawTalentStone(node);

                for (int i = 1; i < TalentRoutes.Length; i++)
                {
                    var route = TalentRoutes[i];
                    Vector2 center = origin + route.Direction * 178;
                    Write(RectAt(center, 89, 25), route.Name, 19, route.Color, TextAnchor.MiddleCenter, true);
                }
            }
            GUI.EndGroup();

            if (talentPan.sqrMagnitude < 1)
                Write(new Rect(39, 606, 135, 32), "拖动查看", 16, Muted);
            else if (CampAction(TalentCenterButton, "回中心", Parchment))
                talentPan = Vector2.zero;
        }

        private void HandleTalentMapPointer(Rect bounds)
        {
            var input = Event.current;
            Vector2 point = input.mousePosition;
            bool overCenterButton = talentPan.sqrMagnitude >= 1 && TalentCenterButton.Contains(point + TalentMapBounds.position);
            if (input.type == EventType.MouseDown && input.button == 0 && GUIUtility.hotControl == 0 &&
                bounds.Contains(point) && !overCenterButton)
            {
                talentPress = point;
                talentPanAtPress = talentPan;
                talentDragging = false;
                GUIUtility.hotControl = talentMapControl;
                input.Use();
                return;
            }
            if (GUIUtility.hotControl != talentMapControl) return;
            if (!Application.isFocused || input.type == EventType.Ignore)
            {
                GUIUtility.hotControl = 0;
                return;
            }

            Vector2 delta = point - talentPress;
            if (input.type == EventType.MouseDrag)
            {
                if (delta.sqrMagnitude > 36) talentDragging = true;
                if (talentDragging)
                {
                    Vector2 position = talentPanAtPress + delta;
                    talentPan = new Vector2(Mathf.Clamp(position.x, -455, 455), Mathf.Clamp(position.y, -440, 440));
                }
                input.Use();
            }
            else if (input.type == EventType.MouseUp && input.button == 0)
            {
                GUIUtility.hotControl = 0;
                if (!talentDragging && delta.sqrMagnitude <= 36 && bounds.Contains(point))
                {
                    foreach (var node in TalentProgress.Nodes)
                    {
                        if (!TalentStoneRect(node, 6).Contains(point)) continue;
                        selectedTalent = node.Id;
                        break;
                    }
                }
                input.Use();
            }
        }

        private Vector2 TalentStonePoint(TalentNode node)
        {
            return new Vector2(TalentMapBounds.width * 0.5f, TalentMapBounds.height * 0.45f) +
                TalentStoneOffset(node) + talentPan;
        }

        private static Vector2 TalentStoneOffset(TalentNode node)
        {
            if (node.Id == TalentId.Kindling) return Vector2.zero;
            Vector2 direction = TalentRoutes[(int)node.Branch].Direction;
            Vector2 tangent = new Vector2(-direction.y, direction.x);
            float spread = node.Branch == TalentBranch.Mistwatch ? 75 : 51;
            return direction * (111 + 102 * node.Layer) + tangent * (node.Lane * spread);
        }

        private Rect TalentStoneRect(TalentNode node, float padding = 0)
        {
            float size = (node.Id == TalentId.Kindling ? 79 : 63) + padding;
            return RectAt(TalentStonePoint(node), size, size);
        }

        private void BuildTalentLinks()
        {
            talentLinks = new List<TalentLink>(TalentProgress.Nodes.Count);
            foreach (var node in TalentProgress.Nodes)
            {
                if (node.Prerequisite.HasValue) BuildTalentLink(node, node.Prerequisite.Value);
                if (node.AlternatePrerequisite.HasValue) BuildTalentLink(node, node.AlternatePrerequisite.Value);
            }
        }

        private void BuildTalentLink(TalentNode node, TalentId parent)
        {
            Vector2 from = TalentStoneOffset(TalentProgress.Nodes[(int)parent]);
            Vector2 to = TalentStoneOffset(node);
            var min = Vector2.Min(from, to) - Vector2.one * 5;
            var max = Vector2.Max(from, to) + Vector2.one * 5;
            int width = Mathf.CeilToInt(max.x - min.x);
            int height = Mathf.CeilToInt(max.y - min.y);
            var rim = new Color32[width * height];
            var channel = new Color32[rim.Length];
            Vector2 span = to - from;
            float spanSquared = span.sqrMagnitude;
            for (int y = 0; y < height; y++)
            {
                for (int x = 0; x < width; x++)
                {
                    var offset = min + new Vector2(x + 0.5f, height - y - 0.5f) - from;
                    float along = Mathf.Clamp01(Vector2.Dot(offset, span) / spanSquared);
                    float distance = (offset - along * span).magnitude;
                    int index = y * width + x;
                    rim[index] = LinkPixel(4 - distance);
                    channel[index] = LinkPixel(1.9f - distance);
                }
            }
            talentLinks.Add(new TalentLink
            {
                Child = node.Id,
                Parent = parent,
                Area = new Rect(min, new Vector2(width, height)),
                Rim = CreateLinkTexture(width, height, rim),
                Channel = CreateLinkTexture(width, height, channel),
            });
        }

        private static Color32 LinkPixel(float coverage) =>
            new Color32(255, 255, 255, (byte)Mathf.RoundToInt(Mathf.Clamp01(coverage) * 255));

        private static Texture2D CreateLinkTexture(int width, int height, Color32[] pixels)
        {
            var texture = new Texture2D(width, height, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }

        private void DrawTalentLink(TalentLink link, Rect bounds)
        {
            Rect area = link.Area;
            area.position += TalentStonePoint(TalentProgress.Nodes[0]);
            if (!area.Overlaps(bounds)) return;
            var node = TalentProgress.Nodes[(int)link.Child];
            bool lit = run.Talents.IsOwned(link.Parent);
            Color color = TalentRoutes[(int)node.Branch].Color;
            Tint(area, link.Rim, Carved);
            Tint(area, link.Channel, Alpha(color, !lit ? 0.24f : run.Talents.IsOwned(node.Id) ? 0.94f : 0.57f));
        }

        private void DisposeTalentLinks()
        {
            if (talentLinks == null) return;
            foreach (var link in talentLinks)
            {
                Destroy(link.Rim);
                Destroy(link.Channel);
            }
        }

        private void DrawTalentStone(TalentNode node)
        {
            Rect rect = TalentStoneRect(node);
            bool selected = node.Id == selectedTalent;
            var state = run.Talents.State(node);
            Color color = TalentRoutes[(int)node.Branch].Color;
            bool active = state == TalentState.Owned || state == TalentState.Available;
            Color tint = active ? color : Color.Lerp(color, Muted, 0.72f);
            if (active)
                Tint(RectAt(rect.center, rect.width * 1.9f, rect.height * 1.9f), glow,
                    Alpha(color, state == TalentState.Available ? 0.35f : 0.24f));
            DrawSeal(rect, TalentGlyph(node.Id), tint, state == TalentState.Locked ? 0.54f : 0.97f);
            if (selected)
                Tint(TalentStoneRect(node, 10), menuArt.Rim, Parchment);
            if (state == TalentState.Locked || state == TalentState.Owned)
                DrawSeal(RectAt(rect.center + new Vector2(rect.width * 0.39f, rect.height * 0.36f), 22, 22),
                    state == TalentState.Locked ? Emblem.Lock : Emblem.Check,
                    state == TalentState.Locked ? Muted : Mint, 0.93f);
        }

        private static Emblem TalentGlyph(TalentId id) => id switch
        {
            TalentId.Kindling or TalentId.SparkRadius => Emblem.Flame,
            TalentId.ReinforcedWall or TalentId.OpeningShield or TalentId.Hardwood or TalentId.ShieldTap or
                TalentId.GuardReach or TalentId.FinalShield => Emblem.Shield,
            TalentId.Bastion or TalentId.TowerIntercept => Emblem.Tower,
            TalentId.WaveRepairs or TalentId.TowerRescue or TalentId.MedicHealing => Emblem.Flask,
            TalentId.Crystal or TalentId.WardDisruption or TalentId.BellSlow => Emblem.Burst,
            TalentId.QuickPulse or TalentId.ReflexDrill or TalentId.BannerCadence => Emblem.Clock,
            TalentId.WidePulse or TalentId.SingleFocus or TalentId.DoubleHit or TalentId.ScoutHaste => Emblem.Mastery,
            TalentId.CampDiscount or TalentId.Logistics => Emblem.Coin,
            TalentId.ReservePack or TalentId.AllianceBox or TalentId.TurtleSalvage => Emblem.Crate,
            TalentId.PackProtection or TalentId.Foraging or TalentId.BannerRange => Emblem.Scroll,
            TalentId.RangerRange => Emblem.Bow,
            _ => Emblem.Blade,
        };

        private void DrawTalentInscription(TalentNode node)
        {
            PaintTray(new Rect(36, 648, 468, 181), Carved);
            Color accent = TalentRoutes[(int)node.Branch].Color;
            TalentState state = run.Talents.State(node);
            var center = new Vector2(86, 703);
            Tint(RectAt(center, 95, 96), glow, Alpha(accent, 0.34f));
            DrawSeal(RectAt(center, 59, 59), TalentGlyph(node.Id), accent, 1);
            Write(new Rect(128, 655, 360, 40), node.Name, 28, Parchment, bold: true);
            label.wordWrap = true;
            Write(new Rect(128, 696, 359, 52), node.Description, 18, accent, TextAnchor.UpperLeft);
            label.wordWrap = false;
            Fill(new Rect(50, 753, 438, 1), Alpha(accent, 0.44f));

            if (state == TalentState.Owned)
            {
                Write(new Rect(50, 760, 438, 57), "已点亮 · 开战时生效", 19, Mint, TextAnchor.MiddleCenter);
                return;
            }

            string requirement = state == TalentState.Unaffordable ? "精通不足" : "";
            if (state == TalentState.Locked)
            {
                if (run.Talents.ClearedStages < node.RequiredClears)
                    requirement = node.RequiredClears == 1 ? "首通苔沼哨站" : "通关雾脊隘口";
                if (!run.Talents.HasPrerequisite(node))
                {
                    string names = TalentProgress.Nodes[(int)node.Prerequisite.Value].Name;
                    if (node.AlternatePrerequisite.HasValue)
                        names += " 或 " + TalentProgress.Nodes[(int)node.AlternatePrerequisite.Value].Name;
                    requirement = string.IsNullOrEmpty(requirement) ? names : requirement + "\n" + names;
                }
            }
            label.wordWrap = true;
            Write(new Rect(53, 759, 235, 60), requirement, 16, Muted);
            label.wordWrap = false;
            if (CampAction(new Rect(291, 765, 197, 49), $"点亮 {node.Cost} 精通", accent, Emblem.Mastery,
                    state == TalentState.Available) && run.TryLearnTalent(node.Id))
            {
                SaveProfile();
                Debug.Log($"Talent learned: {node.Id}, mastery {run.Talents.Mastery}");
            }
        }
    }
}
