using System;
using System.Collections.Generic;
using UnityEngine;

namespace Mosslight
{
    public sealed partial class BattleDemoView : MonoBehaviour
    {
        private const float Width = PortraitLayout.Width;
        private const float Height = PortraitLayout.Height;
        private const float BattleTick = 0.05f;
#if UNITY_WEBGL && !UNITY_EDITOR
        private const string WebCombat26ProfileKey = "mosslight.web.campaign.combat26";
#endif
        private const string ExpandedProfileKey = "mosslight.campaign.v4";
        private const string CampaignProfileKey = "mosslight.campaign.v3";
        private const string TalentProfileKey = "mosslight.talents.v2";
        private const string LegacyTalentProfileKey = "mosslight.talents.v1";
        private static readonly Color Ink = new Color32(14, 24, 23, 255);
        private static readonly Color Line = new Color32(53, 73, 75, 255);
        private static readonly Color Text = new Color32(234, 239, 221, 255);
        private static readonly Color Muted = new Color32(166, 182, 178, 255);
        private static readonly Color Mint = new Color32(186, 232, 147, 255);
        private static readonly Color Coral = new Color32(248, 130, 113, 255);
        private static readonly Color Gold = new Color32(247, 203, 115, 255);
        private static readonly Color[] AllyColors = { Mint, new Color32(117, 219, 220, 255), Gold, new Color32(205, 173, 241, 255),
            new Color32(146, 225, 194, 255), new Color32(250, 212, 178, 255), new Color32(153, 209, 247, 255) };
        private static readonly Color[] EnemyColors = { Coral, new Color32(233, 166, 115, 255), new Color32(230, 112, 141, 255),
            new Color32(248, 108, 93, 255), BattleEffects.WardColor, new Color32(158, 189, 211, 255),
            new Color32(205, 176, 228, 255), new Color32(230, 164, 104, 255) };
        private static readonly Vector2[] GateNormals = { Vector2.up, Vector2.left, Vector2.down, Vector2.right };

        private BattleRun run;
        private readonly List<Fighter> drawOrder = new List<Fighter>(24);
        private readonly List<(Fighter Unit, Vector2 Feet, Vector2 Weapon, float Elapsed, float Scale, Matrix4x4 Matrix)> meleeDraws =
            new List<(Fighter, Vector2, Vector2, float, float, Matrix4x4)>(16);
        private readonly List<(Vector2 From, Vector2 To, float At)> trail = new List<(Vector2, Vector2, float)>(24);
        private MistwatchArt art;
        private ExpeditionInk menuArt;
        private BattleEffects effects;
        private Font uiFont;
        private Texture2D glow;
        private GUIStyle label;
        private Vector2 lastDrag;
        private float accumulator;
        private float settlementVisualTime;
        private float settlementVisualEnd;
        private bool dragging;
        private bool paused;
        private bool talentTreeOpen;
        private int battleFinger = -1;
        private Vector2 touchPointer;
        private PortraitLayout.Viewport viewport;
        private PortraitLayout.BattleCamera battleCamera;
        private Rect battleSurface;
        private Rect safeSurface;
        private Rect PauseHitTarget => new Rect(safeSurface.xMax - 63, safeSurface.y + 2, 61, 54);
        private float CursorDisplayRadius => run.CursorRadius * battleCamera.Scale;
        private float WorldArtScale => battleCamera.Scale / PortraitLayout.ReferenceBattleScale;
        private bool ShowingFinalImpact => settlementVisualTime < settlementVisualEnd;
        private bool ShowingBattle => run.Phase == RunPhase.Fighting || ShowingFinalImpact;
        private float BattleVisualTime => ShowingFinalImpact ? settlementVisualTime : run.Elapsed + accumulator;

        private void Awake()
        {
            string saved = LoadProfile();
            run = new BattleRun(TalentProgress.Load(saved));
            hasExpeditionSave = !string.IsNullOrEmpty(saved);
            titleArt = Resources.Load<Texture2D>("MenuArt/mistwatch-story");
            titleShade = MakeTitleShade();
            Application.targetFrameRate = 60;
            if (!Application.isEditor && !Application.isMobilePlatform && !Application.isBatchMode && Screen.width >= Screen.height)
            {
                int height = Mathf.Clamp(Screen.currentResolution.height - 80, 480, PortraitLayout.Height);
                Screen.SetResolution(height * PortraitLayout.Width / PortraitLayout.Height, height, FullScreenMode.Windowed);
            }
            uiFont = Resources.Load<Font>("Fonts/NotoSansCJKsc-Regular");
            Input.simulateMouseWithTouches = true;
            art = new MistwatchArt();
            menuArt = new ExpeditionInk();
            glow = MakeGlow();
            effects = new BattleEffects(glow, art);
            Debug.Log("Mosslight live defense ready");
        }

        private void OnDestroy()
        {
            DisposeTalentLinks();
            menuArt?.Dispose();
            effects?.Dispose();
            Destroy(glow);
            Destroy(titleShade);
        }

        private void Start()
        {
            if (Array.IndexOf(Environment.GetCommandLineArgs(), "-battle-smoke") < 0) return;
            try
            {
                art.Verify();
                effects.Verify();
                if (titleArt == null || titleArt.height <= titleArt.width)
                    throw new InvalidOperationException("The player requires the portrait title illustration.");
                Debug.Log("PASS packaged portrait title illustration");
                if (uiFont == null || !uiFont.HasCharacter('竖') || !uiFont.HasCharacter('赋') || !uiFont.HasCharacter('塔'))
                    throw new InvalidOperationException("The packaged interface font must render Simplified Chinese.");
                Debug.Log("PASS Mistwatch actor, terrain, beacon, supply and UI textures loaded in player");
                Debug.Log("PASS all second-batch hero and enemy sprite frames loaded in player");
                Debug.Log("PASS packaged melee attack frames and projectile sprite textures");
                Debug.Log("PASS packaged pixel-art arrow contact atlas");
                Debug.Log("PASS packaged PixelFX melee and healing atlases and Foundry Strict combat atlases");
                Debug.Log("PASS packaged Simplified Chinese UI font");
                BattleChecks.Verify(Debug.Log);
                Application.Quit(0);
            }
            catch (Exception error)
            {
                Debug.LogException(error);
                Application.Quit(1);
            }
        }

        private void Update()
        {
            FitSurfaces();
            trail.RemoveAll(stroke => Time.unscaledTime - stroke.At > 0.25f);
            if (ShowingFinalImpact)
                settlementVisualTime = Mathf.Min(settlementVisualEnd, settlementVisualTime + Time.unscaledDeltaTime);
            if (paused || run.Phase != RunPhase.Fighting)
            {
                battleFinger = -1;
                return;
            }
            if (Application.isMobilePlatform) TrackBattleTouch();
            Point? cursor = TryGetCursor(out var pointer) ? ToWorld(pointer) : (Point?)null;
            int openedBefore = run.PodsOpened;
            accumulator += Mathf.Min(Time.unscaledDeltaTime, 0.15f);
            while (accumulator >= BattleTick)
            {
                run.Tick(BattleTick, cursor);
                accumulator -= BattleTick;
            }
            if (openedBefore < run.PodsOpened)
                Debug.Log($"Automatic cursor opened {run.PodsOpened - openedBefore} supply pod(s) at {run.Elapsed:F1}s");
            if (run.Phase != RunPhase.Fighting) FinishBattle();
        }

        private void FinishBattle()
        {
            Debug.Log($"Defense settled: {run.Stage}, {run.Phase}, {run.Elapsed:F1}s, packs {run.PodsOpened}, kills {run.TotalKills}");
            ResetBattleView();
            settlementVisualTime = run.Elapsed;
            settlementVisualEnd = run.SettlementPresentationEnd();
            SaveProfile();
        }

        private void ResetBattleView()
        {
            paused = false;
            dragging = false;
            battleFinger = -1;
            accumulator = 0;
            settlementVisualTime = settlementVisualEnd = 0;
            trail.Clear();
        }

        private static string LoadProfile()
        {
#if UNITY_WEBGL && !UNITY_EDITOR
            bool removedLegacySave = false;
            foreach (string key in new[] { ExpandedProfileKey, CampaignProfileKey, TalentProfileKey, LegacyTalentProfileKey })
            {
                if (!PlayerPrefs.HasKey(key)) continue;
                PlayerPrefs.DeleteKey(key);
                removedLegacySave = true;
            }
            if (removedLegacySave) PlayerPrefs.Save();
            return PlayerPrefs.GetString(WebCombat26ProfileKey, "");
#else
            return PlayerPrefs.HasKey(ExpandedProfileKey) ? PlayerPrefs.GetString(ExpandedProfileKey) :
                PlayerPrefs.HasKey(CampaignProfileKey) ? PlayerPrefs.GetString(CampaignProfileKey) :
                PlayerPrefs.HasKey(TalentProfileKey) ? PlayerPrefs.GetString(TalentProfileKey) : PlayerPrefs.GetString(LegacyTalentProfileKey, "");
#endif
        }

        private void SaveProfile()
        {
            hasExpeditionSave = true;
#if UNITY_WEBGL && !UNITY_EDITOR
            PlayerPrefs.SetString(WebCombat26ProfileKey, run.Talents.Save());
#else
            PlayerPrefs.SetString(ExpandedProfileKey, run.Talents.Save());
#endif
            PlayerPrefs.Save();
        }

        private void FitSurfaces()
        {
            Rect safe = Screen.safeArea;
            viewport = new PortraitLayout.Viewport(Screen.width, Screen.height, safe.x, Screen.height - safe.yMax, safe.width, safe.height);
            battleCamera = new PortraitLayout.BattleCamera(viewport);
            Point corner = viewport.ToCanvas(new Point(0, 0));
            battleSurface = new Rect(corner.X, corner.Y, Screen.width / viewport.Scale, Screen.height / viewport.Scale);
            safeSurface = new Rect(viewport.SafeLeft, viewport.SafeTop, viewport.SafeWidth, viewport.SafeHeight);
        }

        private bool TryGetCursor(out Vector2 pointer)
        {
            bool mobile = Application.isMobilePlatform;
            pointer = mobile ? touchPointer : CanvasPointer(Input.mousePosition);
            return Application.isFocused && (!mobile || battleFinger >= 0) && IsBattlePointer(pointer);
        }

        private bool IsBattlePointer(Vector2 pointer) =>
            battleSurface.Contains(pointer) && !PauseHitTarget.Contains(pointer) && BattleRun.InArena(ToWorld(pointer));

        private Vector2 CanvasPointer(Vector2 pixel)
        {
            var mapped = viewport.ToCanvas(new Point(pixel.x, Screen.height - pixel.y));
            return new Vector2(mapped.X, mapped.Y);
        }

        private void OnGUI()
        {
            if (label == null) MakeStyles();
            Matrix4x4 previous = GUI.matrix;
            FitSurfaces();
            GUI.matrix = Matrix4x4.TRS(new Vector3(viewport.Left, viewport.Top, 0), Quaternion.identity,
                new Vector3(viewport.Scale, viewport.Scale, 1));
            HandleBattlePointer();
            if (titleOpen)
            {
                DrawTitle();
            }
            else
            {
                if (Event.current.type == EventType.Repaint) DrawArena();
                if (ShowingBattle && !talentTreeOpen) DrawHud();
                DrawModal();
            }
            GUI.matrix = previous;
        }

        private void HandleBattlePointer()
        {
            int control = GUIUtility.GetControlID(FocusType.Passive);
            var input = Event.current;
            if (run.Phase == RunPhase.Fighting && input.type == EventType.KeyDown && input.keyCode == KeyCode.Escape)
            {
                paused = !paused;
                input.Use();
            }
            if (run.Phase != RunPhase.Fighting || paused || !Application.isFocused)
            {
                if (GUIUtility.hotControl == control) GUIUtility.hotControl = 0;
                dragging = false;
                return;
            }
            if (Application.isMobilePlatform) return;
            var mouse = input.mousePosition;
            if (input.type == EventType.MouseDown && input.button == 0 && IsBattlePointer(mouse))
            {
                PressBattlePointer(mouse);
                dragging = true;
                GUIUtility.hotControl = control;
                input.Use();
            }
            else if (dragging && (input.type == EventType.MouseDrag || input.rawType == EventType.MouseUp))
            {
                MoveBattlePointer(mouse);
                if (input.rawType == EventType.MouseUp)
                {
                    dragging = false;
                    GUIUtility.hotControl = 0;
                }
                input.Use();
            }
        }

        private void TrackBattleTouch()
        {
            if (Application.isFocused)
            {
                for (int i = 0; i < Input.touchCount; i++)
                {
                    Touch touch = Input.GetTouch(i);
                    if (battleFinger >= 0)
                    {
                        if (touch.fingerId != battleFinger) continue;
                        touchPointer = CanvasPointer(touch.position);
                        if (touch.phase == TouchPhase.Canceled)
                            battleFinger = -1;
                        else
                        {
                            MoveBattlePointer(touchPointer);
                            if (touch.phase == TouchPhase.Ended) battleFinger = -1;
                        }
                        return;
                    }
                    if (touch.phase != TouchPhase.Began) continue;
                    touchPointer = CanvasPointer(touch.position);
                    if (!IsBattlePointer(touchPointer)) continue;
                    battleFinger = touch.fingerId;
                    PressBattlePointer(touchPointer);
                    return;
                }
            }
            battleFinger = -1;
        }

        private void PressBattlePointer(Vector2 pointer)
        {
            int before = run.PodsOpened;
            run.ClickCursor(ToWorld(pointer));
            if (run.PodsOpened > before)
                Debug.Log($"Player clicked open {run.PodsOpened - before} supply pod(s) at {run.Elapsed:F1}s");
            lastDrag = pointer;
        }

        private void MoveBattlePointer(Vector2 pointer)
        {
            var current = new Vector2(Mathf.Clamp(pointer.x, battleSurface.xMin, battleSurface.xMax),
                Mathf.Clamp(pointer.y, battleSurface.yMin, battleSurface.yMax));
            if ((current - lastDrag).sqrMagnitude <= 3) return;
            var from = ToWorld(lastDrag);
            var to = ToWorld(current);
            int opened = run.Sweep(from.X, from.Y, to.X, to.Y);
            trail.Add((lastDrag, current, Time.unscaledTime));
            lastDrag = current;
            if (opened > 0) Debug.Log($"Player swept open {opened} supply pod(s) at {run.Elapsed:F1}s");
        }

        private void DrawHud()
        {
            float top = safeSurface.y + 8;
            var signal = new Rect(safeSurface.x + 9, top, 156, 35);
            Fill(signal, Alpha(Ink, 0.81f));
            DrawIcon(new Rect(signal.x + 6, signal.y + 6, 17, 16), Emblem.Tower, Gold);
            Write(new Rect(signal.x + 29, signal.y + 2, 122, 22),
                $"{Mathf.CeilToInt(run.TowerHealth)} / {run.MaxTowerHealth:0}", 16, Text, bold: true);
            Meter(new Rect(signal.x + 6, signal.y + 26, signal.width - 12, 4), run.TowerHealth / run.MaxTowerHealth,
                run.TowerHealth > run.MaxTowerHealth * 0.33f ? Gold : Coral);
            if (run.TowerShield > 0)
                Fill(new Rect(signal.x + 6, signal.y + 32, (signal.width - 12) * Mathf.Clamp01(run.TowerShield / (run.MaxTowerHealth * 0.10f)), 2),
                    BattleEffects.WardColor);

            var stage = new Rect(safeSurface.center.x - 61, top, 122, 35);
            Fill(stage, Alpha(Ink, 0.81f));
            string wave = run.IsDeploying ? "投放备战包" : $"第 {Mathf.Max(1, run.Wave)} / {run.WaveCount} 波";
            Write(new Rect(stage.x, stage.y + 2, stage.width, 23), wave, 16, Text, TextAnchor.MiddleCenter, true);
            float waveWidth = Mathf.Min(14, (stage.width - 25) / run.WaveCount - 3);
            float firstWave = stage.center.x - (run.WaveCount * (waveWidth + 3) - 3) * 0.5f;
            for (int i = 0; i < run.WaveCount; i++)
                Fill(new Rect(firstWave + i * (waveWidth + 3), stage.y + 27, waveWidth, 3), i < run.Wave ? Gold : Line);

            if (run.Phase == RunPhase.Fighting && run.BossReinforcementsPending)
            {
                var warning = new Rect(safeSurface.center.x - 67, stage.yMax + 5, 134, 25);
                Fill(warning, Alpha(Ink, 0.89f));
                Write(warning, "首领召援", 15, Coral, TextAnchor.MiddleCenter, true);
            }

            if (run.Phase != RunPhase.Fighting || paused) return;
            Rect hit = PauseHitTarget;
            var pause = new Rect(hit.center.x - 17, top, 34, 34);
            bool hover = hit.Contains(Event.current.mousePosition);
            Tint(pause, menuArt.Relief, Color.white);
            Tint(pause, menuArt.Rim, Alpha(Parchment, hover ? 0.96f : 0.53f));
            Fill(new Rect(pause.center.x - 5, pause.center.y - 6, 3, 12), Parchment);
            Fill(new Rect(pause.center.x + 2, pause.center.y - 6, 3, 12), Parchment);
            if (GUI.Button(hit, GUIContent.none, GUIStyle.none))
                paused = true;
        }

        private void DrawArena()
        {
            Fill(battleSurface, new Color32(17, 34, 36, 255));
            DrawTerrain();
            DrawGates();
            DrawTower();
            bool showingBattle = ShowingBattle;
            if (showingBattle)
            {
                foreach (var pod in run.Pods) DrawPod(pod);
                foreach (var unit in run.Units)
                {
                    if (unit.ShieldSource == null && unit.WardRevision == 0) continue;
                    var visual = run.FighterVisual(unit, BattleVisualTime);
                    if (visual.Health > 0 && visual.WardSource != null)
                        effects.DrawWard(FighterContact(visual.WardSource).Point, FighterContact(unit).Point, WorldArtScale);
                }
            }
            drawOrder.Clear();
            meleeDraws.Clear();
            drawOrder.AddRange(run.Units);
            drawOrder.Sort((left, right) => left.X.CompareTo(right.X));
            foreach (var unit in drawOrder)
                if (showingBattle || unit.Alive) DrawFighter(unit);
            if (showingBattle)
            {
                var matrix = GUI.matrix;
                foreach (var melee in meleeDraws)
                {
                    GUI.matrix = melee.Matrix;
                    effects.DrawMelee(melee.Unit, melee.Feet, melee.Weapon, melee.Elapsed, melee.Scale);
                }
                GUI.matrix = matrix;
                foreach (var impact in run.Impacts) DrawImpact(impact);
                DrawRangedContacts();
                DrawUnitCues();
                foreach (var stroke in trail)
                    BattleEffects.Trail(stroke.From, stroke.To, 1 - (Time.unscaledTime - stroke.At) / 0.25f);
                if (run.Phase == RunPhase.Fighting && !paused && TryGetCursor(out var pointer))
                    effects.DrawCursor(pointer, CursorDisplayRadius);
            }
        }

        private void DrawTerrain()
        {
            if (art.Floor != null)
            {
                float tileSize = 230 * WorldArtScale;
                GUI.DrawTextureWithTexCoords(battleSurface, art.Floor,
                    new Rect(0, 0, battleSurface.width / tileSize, battleSurface.height / tileSize));
            }
            Color32 terrainTint = run.Stage switch
            {
                BattleStage.MistPass => new Color32(19, 35, 62, 85),
                BattleStage.RootAltar => new Color32(57, 32, 39, 91),
                BattleStage.SiltCrossing => new Color32(73, 45, 24, 82),
                BattleStage.HollowFen => new Color32(48, 37, 78, 95),
                BattleStage.Ironbank => new Color32(23, 45, 65, 104),
                BattleStage.TwinGates => new Color32(22, 51, 45, 100),
                BattleStage.DeepRoot => new Color32(66, 26, 41, 123),
                _ => new Color32(0, 0, 0, 0),
            };
            if (terrainTint.a > 0) Fill(battleSurface, terrainTint);
            var center = ToScreen(BattleRun.TowerPosition);
            Tint(RectAt(center, 392 * WorldArtScale, 392 * WorldArtScale), glow, Alpha(Gold, 0.28f));
            for (int i = 0; i < 25; i++)
            {
                var spot = ToScreen(new Point(55 + i * 179 % 810, 35 + i * 89 % 430));
                if ((spot - center).sqrMagnitude < 66 * 66) continue;
                float size = (34 + i % 4 * 8) * WorldArtScale;
                if (art.Decal != null) Tint(RectAt(spot, size, size), art.Decal, Alpha(Color.white, 0.70f));
            }
            for (int i = 0; i < 24; i++)
            {
                int edge = i % 4;
                float step = (i / 4) * 0.14f + (edge % 2 == 0 ? 0.09f : 0.15f);
                float x = edge == 0 ? battleSurface.x + 18 : edge == 2 ? battleSurface.xMax - 18 : battleSurface.x + battleSurface.width * step;
                float y = edge == 1 ? battleSurface.y + 15 : edge == 3 ? battleSurface.yMax - 21 : battleSurface.y + battleSurface.height * step;
                var texture = i % 3 == 0 ? art.Reed : i % 3 == 1 ? art.Brush : art.Slate;
                MistwatchArt.PaintActor(RectAt(new Vector2(x, y), 34 * WorldArtScale, 39 * WorldArtScale),
                    texture, i % 2 == 0, Alpha(Color.white, 0.90f));
            }
        }

        private void DrawGates()
        {
            if (run.Phase != RunPhase.Fighting || run.IsDeploying) return;
            for (int gate = 0; gate < GateNormals.Length; gate++)
            {
                float time = run.SecondsUntilArrival(gate, out bool beaconThreat);
                if (time > 2.8f) continue;
                Vector2 position = gate switch
                {
                    0 => new Vector2(safeSurface.center.x, safeSurface.y + 65),
                    1 => new Vector2(safeSurface.xMax - 21, safeSurface.center.y),
                    2 => new Vector2(safeSurface.center.x, safeSurface.yMax - 24),
                    _ => new Vector2(safeSurface.x + 21, safeSurface.center.y),
                };
                effects.Warning(position, GateNormals[gate], time);
                if (!beaconThreat) continue;
                var warning = RectAt(position + GateNormals[gate] * 83, 108, 31);
                Fill(warning, Alpha(Ink, 0.93f));
                DrawIcon(new Rect(warning.x + 9, warning.y + 7, 16, 16), Emblem.Tower, Coral);
                Write(new Rect(warning.x + 28, warning.y, 74, warning.height), "冲塔预警", 17, Coral,
                    TextAnchor.MiddleCenter, true);
            }
        }

        private void DrawTower()
        {
            var center = ToScreen(BattleRun.TowerPosition);
            float scale = WorldArtScale;
            var frame = TowerFrame(center, scale);
            if (ShowingBattle)
                for (int i = run.Impacts.Count - 1; i >= 0; i--)
                {
                    var impact = run.Impacts[i];
                    if (impact.Kind != ImpactKind.TowerHit) continue;
                    float recoil = (BattleVisualTime - impact.Time) / 0.16f;
                    if (recoil >= 0 && recoil < 1)
                        frame.x += Mathf.Sin(recoil * 3 * Mathf.PI) * (1 - recoil) * Mathf.Min(4, impact.Amount * 0.16f) * scale;
                    break;
                }
            var texture = run.TowerHealth <= 0 ? art.TowerRuin : run.Phase == RunPhase.Briefing ? art.TowerIdle : art.Tower;
            Tint(RectAt(center - new Vector2(0, 9 * scale), 144 * scale, 144 * scale),
                glow, Alpha(run.TowerHealth > 0 ? Gold : Coral, 0.49f));
            MistwatchArt.PaintActor(frame, texture, true, Color.white);
        }

        private void DrawPod(SupplyPod pod)
        {
            var target = battleCamera.ToCanvas(pod.Position);
            var landing = new Vector2(target.X, target.Y);
            float scale = WorldArtScale;
            Color color = pod.PurchasedPack.HasValue ? SupplyColors[(int)pod.PurchasedPack.Value] : AllyColors[(int)pod.Role];
            float time = BattleVisualTime;
            bool airborne = run.Elapsed < pod.LandAt;
            if (airborne) time = Mathf.Min(time, pod.LandAt - 0.0001f);
            Point origin = pod.DropOrigin.HasValue ? battleCamera.ToCanvas(pod.DropOrigin.Value) : new Point(
                Mathf.Lerp(safeSurface.x, safeSurface.xMax, pod.FlightOrder % 2 == 0 ? 0.13f : 0.87f), battleSurface.yMin - 46 * scale);
            var pose = PortraitLayout.SamplePack(pod, origin, target, time, scale);
            var point = new Vector2(pose.Position.X, pose.Position.Y);
            Tint(RectAt(landing, 83 * scale, 68 * scale), glow, Alpha(color, airborne ? 0.31f : 0.47f));
            float shadow = Mathf.Clamp01(1 - Vector2.Distance(landing, point) / (130 * scale));
            Tint(RectAt(landing + Vector2.down * 13 * scale, 54 * scale, 19 * scale), glow, Alpha(Color.black, shadow * 0.65f));
            if (airborne)
                for (int i = 3; i >= 1; i--)
                {
                    float earlier = time - i * 0.029f;
                    if (earlier < pod.LaunchAt) continue;
                    Point ghost = PortraitLayout.SamplePack(pod, origin, target, earlier, scale).Position;
                    effects.DrawPackWake(new Vector2(ghost.X, ghost.Y), color, scale, 0.77f - i * 0.13f);
                }
            else if (time - pod.LandAt < 0.31f)
                effects.DrawPackLanding(landing, color, Mathf.Clamp01((time - pod.LandAt) / 0.31f), scale);

            float size = scale * pose.Size;
            var body = new Rect(point.x - 21 * size, point.y - 27 * size, 42 * size, 47 * size);
            var previous = GUI.matrix;
            GUIUtility.RotateAroundPivot(pose.Angle, body.center);
            if (pod.PurchasedPack.HasValue)
                PaintSupplyPack(body, PackOffer.All[(int)pod.PurchasedPack.Value], Color.white, 0);
            else
                MistwatchArt.PaintActor(body, art.Pack(pod.Role, false), true, Color.white);
            GUI.matrix = previous;
            float lifetime = (pod.ExpiresAt - run.Elapsed) / (pod.ExpiresAt - pod.LandAt);
            if (pod.Health < SupplyPod.MaxHealth)
                Meter(new Rect(body.x + 4, body.y - 5, body.width - 8, 3), pod.Health / SupplyPod.MaxHealth, Coral);
            else if (lifetime < 0.35f)
                Meter(new Rect(body.x + 4, body.y - 5, body.width - 8, 2), lifetime, Coral);
        }

        private Vector2 FighterPosition(Fighter unit)
        {
            float blend = run.Phase == RunPhase.Fighting ? Mathf.Clamp01(accumulator / BattleTick) : 1;
            return Vector2.Lerp(ToScreen(unit.PreviousPosition), ToScreen(unit.Position), blend);
        }

        private void DrawFighter(Fighter unit)
        {
            float blend = run.Phase == RunPhase.Fighting ? Mathf.Clamp01(accumulator / BattleTick) : 1;
            Vector2 position = FighterPosition(unit);
            float visualTime = BattleVisualTime;
            var visual = run.FighterVisual(unit, visualTime);
            bool alive = visual.Health > 0;
            bool guard = unit.IsAlly && unit.Kind == (int)Role.Guard;
            bool wardkeeper = !unit.IsAlly && unit.Kind == (int)Enemy.Wardkeeper;
            bool mote = !unit.IsAlly && unit.Kind == (int)Enemy.Mote;
            float size = FighterArtSize(unit);
            float hurtAgo = visualTime - visual.HurtAt;
            float attackAgo = visualTime - unit.LastAttackAt;
            float healAgo = visualTime - unit.LastHealAt;
            bool strike = alive && unit.AttacksInMelee && attackAgo >= 0 && attackAgo < effects.MeleeDuration(unit);
            bool facesRight = strike ? unit.LastAttackFacesRight : unit.FacingRight;
            bool healing = alive && healAgo >= 0 && healAgo < BattleEffects.HealDuration;
            int pose = !alive ? 3 : strike ? 1 : hurtAgo < 0.12f ? 2 : attackAgo < (guard ? 0.16f : 0.20f) ? 1 : 0;
            if (mote && pose == 0 && unit.InReach && unit.Cooldown > 0 && unit.Cooldown <= 0.18f) pose = 4;
            float fadeTime = Mathf.Max(0.25f, unit.LastHurtAt + 0.6f - visual.HurtAt);
            float fade = alive ? 1 : Mathf.Clamp01(1 - hurtAgo / fadeTime);
            Color color = wardkeeper ? new Color32(135, 211, 255, 255) : Color.white;
            if (alive && visualTime >= unit.SlowVisibleAt && visualTime < unit.SlowedUntil)
                color = Color.Lerp(color, new Color32(154, 197, 242, 255), 0.48f);
            if (pose == 2) color = Color.Lerp(color, Coral, 0.24f);
            if (healing)
            {
                float pulse = 1 - Mathf.InverseLerp(0.05f, 0.21f, healAgo);
                color = Color.Lerp(color, new Color32(186, 225, 153, 255), 0.29f * pulse);
            }
            var rect = FighterArtRect(position, size);
            if (guard && alive)
            {
                const float braceTime = 0.11f;
                float brace = pose == 0 && unit.InReach && unit.Target?.Alive == true
                    ? 1 - Mathf.Clamp01((unit.Cooldown - accumulator) / braceTime) : 0;
                float recover = attackAgo > 0.10f && attackAgo < 0.25f
                    ? Mathf.Sin((attackAgo - 0.10f) / 0.15f * Mathf.PI) : 0;
                float squash = size * (0.12f * brace + 0.06f * recover);
                rect.y += squash;
                rect.height -= squash;
            }
            if (!unit.IsAlly && unit.Kind == (int)Enemy.Warden && pose == 1)
                rect.x += (facesRight ? 1 : -1) * 6 * (1 - Mathf.Clamp01(attackAgo / 0.19f));
            if (pose == 3) rect.height *= 0.74f + fade * 0.26f;
            if (alive) rect.y -= FighterHover(unit, visualTime);
            Tint(new Rect(position.x - size * 0.44f, position.y - 6, size * 0.88f, 23), glow, Alpha(Ink, fade * 0.90f));
            var frame = art.FighterFrame(rect, unit, pose, strike, facesRight);
            float fxScale = FighterFxScale(frame.Bounds.height);
            var matrix = GUI.matrix;
            if (alive)
            {
                float tilt = Mathf.Lerp(unit.PreviousWalkTilt, unit.WalkTilt, blend);
                var foot = new Vector3(position.x, position.y + size * 0.11f, 0);
                GUI.matrix = matrix * Matrix4x4.Translate(foot) * Matrix4x4.Rotate(Quaternion.Euler(0, 0, tilt)) *
                    Matrix4x4.Translate(-foot);
            }
            MistwatchArt.PaintFrame(frame.Bounds, frame.Image, frame.Mirrored, Alpha(color, fade));
            if (strike)
                meleeDraws.Add((unit, new Vector2(rect.center.x, rect.yMax),
                    MistwatchArt.FighterMount(unit, frame.Bounds, frame.Mirrored, true), attackAgo, fxScale, GUI.matrix));
            if (hurtAgo >= 0 && hurtAgo < 0.12f)
                effects.DrawHurt(unit, MistwatchArt.FighterMount(unit, frame.Bounds, frame.Mirrored, false),
                    hurtAgo, fxScale);
            if (wardkeeper && alive)
                DrawSeal(RectAt(new Vector2(position.x + (unit.FacingRight ? 0.39f : -0.39f) * size, position.y - 0.35f * size),
                    size * 0.35f, size * 0.35f), Emblem.Shield, BattleEffects.WardColor, 0.9f);
            GUI.matrix = matrix;
            if (healing)
                effects.DrawHeal(new Vector2(rect.center.x, rect.yMax), healAgo, fxScale);
            if (alive && unit.TargetsBeacon)
                DrawSeal(RectAt(new Vector2(position.x, rect.y - 16), 19, 19), Emblem.Tower, Coral, 0.95f);
            if (alive && visual.Shield > 0)
                Meter(new Rect(position.x - size * 0.27f, rect.y - 10, size * 0.54f, 3),
                    visual.Shield / BattleRun.WardStrength, BattleEffects.WardColor);
            if (!alive || (visual.Health >= unit.MaxHealth && !wardkeeper && (unit.IsAlly || unit.Kind != (int)Enemy.Warden))) return;
            Meter(new Rect(position.x - size * 0.27f, rect.y - 4, size * 0.54f, 3), visual.Health / unit.MaxHealth,
                unit.IsAlly ? AllyColors[unit.Kind] : EnemyColors[unit.Kind]);
        }

        private void DrawImpact(Impact impact)
        {
            float elapsed = BattleVisualTime - impact.Time;
            float fade = Mathf.Clamp01(1 - elapsed / 0.5f);
            var to = impact.Kind == ImpactKind.Heal && impact.Target != null
                ? FighterPosition(impact.Target) : ToScreen(impact.To);
            if (impact.Emitter != null)
            {
                if (impact.Kind != ImpactKind.Heal)
                {
                    var from = ProjectileLaunch(impact.Emitter, impact.From, impact.FacesRight, impact.Time);
                    var contact = impact.Target != null ? FighterContact(impact.Target) :
                        (Point: impact.To.DistanceSquared(BattleRun.TowerPosition) < 1 ? TowerFxMount(to, false) : to, Scale: WorldArtScale);
                    bool cold = IsColdShot(impact.Emitter);
                    if (BattleVisualTime < impact.ArrivesAt)
                        effects.DrawProjectile(impact.Kind, from, contact.Point, elapsed, WorldArtScale, impact.ArrivesAt - impact.Time, cold);
                    else if (impact.Target == null && BattleVisualTime - impact.ArrivesAt < BattleEffects.ContactDuration)
                        effects.DrawBoltContact(impact.Kind, from, contact.Point, BattleVisualTime - impact.ArrivesAt, contact.Scale, cold);
                    return;
                }
            }
            else if (impact.Kind == ImpactKind.WardBlock && impact.Target != null)
            {
                var contact = FighterContact(impact.Target);
                effects.DrawWardContact(ToScreen(impact.From), contact.Point, elapsed, contact.Scale, impact.BreaksWard);
            }
            else if (impact.Kind == ImpactKind.TowerHit)
                effects.DrawTowerDust(TowerFxMount(to, true), elapsed, WorldArtScale, impact.Amount);
            else
                effects.Render(impact.Kind, to, elapsed / 0.5f, WorldArtScale);
            if (impact.Kind == ImpactKind.Recruit)
            {
                MistwatchArt.PaintActor(new Rect(to.x + 11, to.y - 51 - (1 - fade) * 18, 29, 41),
                    art.Pack((Role)impact.Amount, true), true, Alpha(Color.white, fade));
            }
            if (impact.Kind == ImpactKind.TowerHit || impact.Kind == ImpactKind.Heal || impact.Kind == ImpactKind.CursorHit)
                Write(new Rect(to.x - 28, to.y - 55 + fade * 15, 56, 25),
                    (impact.Kind == ImpactKind.Heal ? "+" : "−") + impact.Amount, 16,
                    Alpha(impact.Kind == ImpactKind.Heal ? Mint : impact.Kind == ImpactKind.CursorHit ? Gold : Coral,
                        fade * 0.90f), TextAnchor.MiddleCenter, true);
        }

        private void DrawRangedContacts()
        {
            for (int i = 0; i < run.RangedContacts.Count; i++)
            {
                var contact = run.RangedContacts[i];
                float elapsed = BattleVisualTime - contact.ArrivesAt;
                if (elapsed < 0 || elapsed >= BattleEffects.ContactDuration) continue;
                var anchor = FighterContact(contact.Target);
                var from = ProjectileLaunch(contact.Emitter, contact.From, contact.FacesRight, contact.LaunchedAt);
                if (contact.Projectile == ImpactKind.Arrow)
                {
                    effects.DrawArrowContact(from, anchor.Point, elapsed, WorldArtScale, anchor.Scale,
                        contact.ShieldLost > 0, run.IsRangedWardBreak(i));
                }
                else if (contact.ShieldLost > 0)
                    effects.DrawWardContact(from, anchor.Point, elapsed, anchor.Scale, run.IsRangedWardBreak(i));
                else if (contact.HealthLost > 0 && contact.Projectile == ImpactKind.Ember)
                    effects.DrawEmberContact(from, anchor.Point, elapsed, anchor.Scale, contact.Primary);
                else if (contact.HealthLost > 0)
                    effects.DrawBoltContact(contact.Projectile, from, anchor.Point, elapsed, anchor.Scale, IsColdShot(contact.Emitter));
            }
        }

        private void DrawModal()
        {
            if (ShowingFinalImpact || (run.Phase == RunPhase.Fighting && !paused)) return;
            Fill(battleSurface, Alpha(Ink, 0.41f));
            if (talentTreeOpen)
            {
                if (Event.current.type == EventType.KeyDown && Event.current.keyCode == KeyCode.Escape)
                {
                    CloseTalentTree();
                    Event.current.Use();
                    return;
                }
                DrawTalentTree();
                return;
            }
            if (run.Phase == RunPhase.Briefing)
            {
                DrawPreparation();
                return;
            }
            if (paused && run.Phase == RunPhase.Fighting)
            {
                var box = CenteredBox(412, 216);
                PaintBoard(box, menuArt.Stone, true);
                Write(new Rect(box.x, box.y + 31, box.width, 59), "战斗暂停", 35, Text, TextAnchor.MiddleCenter, true);
                if (CampAction(new Rect(box.x + 45, box.y + 121, box.width - 90, 66), "继续战斗", Gold)) paused = false;
                return;
            }
            DrawSettlement();
        }

        private static Rect CenteredBox(float width, float height) =>
            new Rect((Width - width) * 0.5f, (Height - height) * 0.5f, width, height);

        private void MakeStyles()
        {
            Font font = uiFont != null ? uiFont : GUI.skin.font;
            label = new GUIStyle(GUI.skin.label) { font = font, padding = new RectOffset(0, 0, 0, 0), clipping = TextClipping.Clip };
        }

        private void Write(Rect rect, string value, int size, Color color, TextAnchor anchor = TextAnchor.MiddleLeft, bool bold = false)
        {
            label.fontSize = size;
            label.normal.textColor = color;
            label.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal;
            label.alignment = anchor;
            GUI.Label(rect, value, label);
        }

        private Vector2 ToScreen(Point world)
        {
            Point canvas = battleCamera.ToCanvas(world);
            return new Vector2(canvas.X, canvas.Y);
        }

        private Point ToWorld(Vector2 canvas) => battleCamera.ToWorld(new Point(canvas.x, canvas.y));

        private static void Meter(Rect rect, float fraction, Color fill, Texture2D texture = null)
        {
            Fill(rect, Line);
            MistwatchArt.Frame(rect, texture, 4, Color.white);
            var inner = Inset(rect, texture != null ? 2 : 0);
            inner.width *= Mathf.Clamp01(fraction);
            Fill(inner, fill);
        }

        private static Rect Inset(Rect rect, float n) => new Rect(rect.x + n, rect.y + n, rect.width - 2 * n, rect.height - 2 * n);
        private static Color Alpha(Color color, float alpha) => new Color(color.r, color.g, color.b, Mathf.Clamp01(alpha));
        private static void Fill(Rect rect, Color color) => Tint(rect, Texture2D.whiteTexture, color);

        private static void Tint(Rect rect, Texture2D texture, Color color)
        {
            Color previous = GUI.color;
            GUI.color = color;
            GUI.DrawTexture(rect, texture, ScaleMode.StretchToFill, true);
            GUI.color = previous;
        }

        private static Texture2D MakeGlow()
        {
            const int side = 64;
            var texture = new Texture2D(side, side, TextureFormat.RGBA32, false);
            var pixels = new Color32[side * side];
            for (int y = 0; y < side; y++)
            for (int x = 0; x < side; x++)
            {
                float radius = new Vector2(x - 31.5f, y - 31.5f).magnitude / 31.5f;
                float fade = Mathf.Max(0, 1 - radius);
                pixels[y * side + x] = new Color(1, 1, 1, fade * fade);
            }
            texture.SetPixels32(pixels);
            texture.Apply(false, true);
            return texture;
        }

    }
}
