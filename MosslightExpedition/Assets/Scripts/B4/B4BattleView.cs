using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView : MonoBehaviour
    {
        private const int Width = 360, Height = 640, ActorCellWidth = 132, ActorCellHeight = 94;
        private const float ActorScale = .60f, ActorFoot = 88 * ActorScale;
        private static readonly Color Ink = new Color32(74, 38, 21, 255);
        private static readonly Color Gold = new Color32(255, 213, 115, 255);
        private static readonly Color Cream = new Color32(255, 239, 194, 255);
        private static readonly Color Panel = new Color32(52, 68, 32, 255);
        private static readonly Rect SupplyCard = new Rect(285, 532, 46, 43);
        private static readonly Rect PauseButton = new Rect(314, 52, 36, 19);
        private static readonly Color ValidDrop = new Color32(135, 235, 143, 255);
        private static readonly Color InvalidDrop = new Color32(225, 101, 78, 255);
        private static readonly string[] HeroNames = { "狐狸盾卫", "獾剑士", "猫头鹰法师", "白兔弓手", "白绵羊牧师" };

        private readonly B4Battle battle = new B4Battle();
        private readonly List<B4Unit> sortedUnits = new List<B4Unit>();
        private Texture2D arena, sprout, mushroom, shadow;
        private Texture2D[] heroes;
        private GUIStyle largeText, smallText, buttonText;
        private float time, animationTime;
        private const int NoPointer = -2, MousePointer = -1;
        private int packPointer = NoPointer, heldSlot = -1, lastTouchFrame = -1;
        private Vector2 packPress, packDrag;
        private bool draggingPack;

        private static Texture2D Asset(string name) =>
            Resources.Load<Texture2D>("BattleArt/B4/" + name) ??
            throw new InvalidOperationException("Missing B4 battle art: " + name);

        private void Awake()
        {
            Application.targetFrameRate = 60;
            var arguments = Environment.GetCommandLineArgs();
            if (Array.IndexOf(arguments, "-b4-visual-check") >= 0) Application.runInBackground = true;
            LoadCarrotTown();
            sprout = Asset("sprout"); mushroom = Asset("mushroom");
            heroes = new[] { Asset("fox"), Asset("badger"), Asset("owl"), Asset("rabbit"), Asset("sheep") };
            foreach (var texture in heroes)
                if (texture.width != ActorCellWidth * 4 || texture.height != ActorCellHeight * 3 || texture.filterMode != FilterMode.Point)
                    throw new InvalidOperationException("Unexpected B4 pose atlas layout: " + texture.name);
            LoadCombatEffects();
            LoadPackEffects();
            shadow = new Texture2D(20, 8, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
            for (int y = 0; y < shadow.height; y++)
                for (int x = 0; x < shadow.width; x++)
                {
                    float dx = (x - 9.5f) / 10f, dy = (y - 3.5f) / 4f;
                    shadow.SetPixel(x, y, new Color(.34f, .19f, .09f, dx * dx + dy * dy < 1 ? .34f : 0));
                }
            shadow.Apply(false, true);
            if (Array.IndexOf(arguments, "-b4-smoke") >= 0) StartCoroutine(SmokeTest());
            int capture = Array.IndexOf(arguments, "-b4-capture");
            if (capture >= 0 && capture + 1 < arguments.Length) StartCoroutine(CaptureCarrotTown(arguments[capture + 1]));
            if (Array.IndexOf(arguments, "-b4-fx-directions") >= 0)
                StartCoroutine(PreviewDirections());
        }

        private void OnDestroy()
        {
            if (shadow != null) Destroy(shadow);
            if (townFont != null) Destroy(townFont);
            ReleasePackEffects();
        }

        private void Update()
        {
            if (page != TownPage.Battle) return;
            ReadTouches();
            const float step = 1f / 60;
            time += Mathf.Min(.1f, Time.unscaledDeltaTime);
            while (time >= step)
            {
                if (!captureFrozen)
                {
                    if (!battle.Paused) animationTime += step;
                    battle.Step(step);
                }
                time -= step;
            }
            if (battle.Paused || battle.State != BattleState.Active) CancelPackGesture();
        }

        private void OnApplicationFocus(bool hasFocus)
        {
            if (!hasFocus) CancelPackGesture();
        }

        private void OnApplicationPause(bool isPaused)
        {
            if (isPaused) CancelPackGesture();
        }

        private void OnGUI()
        {
            if (arena == null) return;
            PrepareStyles();
            if (directionFixtures != null)
            {
                if (Event.current.type == EventType.Repaint) DrawDirectionMatrix();
                return;
            }
            var viewport = Viewport();
            // PortraitLayout uses a 540x960 reference. Draw the same viewport at 360x640.
            float scale = viewport.Scale * PortraitLayout.Width / Width;
            var previous = GUI.matrix;
            GUI.matrix = Matrix4x4.TRS(new Vector3(viewport.Left, viewport.Top, 0),
                Quaternion.identity, new Vector3(scale, scale, 1));
            GUI.BeginClip(new Rect(0, 0, Width, Height));
            if (page == TownPage.Battle)
            {
                ReadMouse();
                var aim = draggingPack && battle.PackAt(heldSlot) is B4Pack pack && B4Battle.IsSpell(pack)
                    ? battle.AimSpell(pack, new NVector(packDrag.x, packDrag.y)) : null;
                DrawArena(aim);
                DrawInterface();
                DrawDragPreview(aim);
            }
            else DrawTown();
            HandleKeyboard();
            GUI.EndClip();
            GUI.matrix = previous;
        }

        private static PortraitLayout.Viewport Viewport()
        {
            var safe = Screen.safeArea;
            return new PortraitLayout.Viewport(Screen.width, Screen.height, safe.x,
                Screen.height - safe.yMax, safe.width, safe.height);
        }

        private void PrepareStyles()
        {
            if (largeText != null) return;
            largeText = new GUIStyle(GUI.skin.label)
            {
                font = townFont,
                alignment = TextAnchor.MiddleCenter, fontSize = 18, fontStyle = FontStyle.Bold,
                wordWrap = false, clipping = TextClipping.Clip,
                padding = new RectOffset(0, 0, 0, 0),
            };
            smallText = new GUIStyle(largeText) { fontSize = 10 };
            buttonText = new GUIStyle(largeText) { fontSize = 19 };
        }

        private void DrawArena(B4SpellAim? aim)
        {
            GUI.DrawTexture(new Rect(0, 0, Width, DockTop), arena);
            DrawPackSpellGround();
            if (aim.HasValue) DrawSpellAim(aim.Value);
            var tower = ToGui(B4Battle.Beacon);
            DrawBeacon(tower);
            foreach (var cue in battle.Cues)
                if (cue.Kind == CueKind.HealArea) DrawHealGround(cue);
            sortedUnits.Clear();
            foreach (var unit in battle.Units) sortedUnits.Add(unit);
            sortedUnits.Sort((a, b) => a.Position.Y.CompareTo(b.Position.Y));
            foreach (var unit in sortedUnits)
            {
                DrawUnit(unit);
                if (aim.HasValue && aim.Value.Hits(unit)) DrawSpellTarget(unit, aim.Value.Pack);
            }
            DrawPackSpellEffects();
            foreach (var shot in battle.Shots) DrawShot(shot);
            foreach (var cue in battle.Cues) DrawCue(cue);
            foreach (var drop in battle.Drops) DrawDrop(drop);
        }

        private void DrawBeacon(Vector2 tower)
        {
            var tint = GUI.color;
            if (battle.BeaconHealth <= 0) GUI.color = new Color(.69f, .58f, .45f);
            GUI.DrawTexture(new Rect(tower.x - 34, tower.y - 33, 68, 60), carrot, ScaleMode.ScaleToFit);
            GUI.color = tint;
            Bar(new Rect(tower.x - 29, tower.y + 30, 58, 5), battle.BeaconHealth / (float)B4Battle.BeaconMaximum,
                new Color32(171, 213, 62, 255));
        }

        private void DrawUnit(B4Unit unit)
        {
            var pos = ToGui(unit.Position);
            var old = GUI.color;
            GUI.DrawTexture(new Rect(pos.x - (unit.Allied ? 10 : 7), pos.y - 3, unit.Allied ? 20 : 14, 6), shadow);
            if (unit.HitFlash > 0 && unit.GuardTime <= 0) GUI.color = new Color(1, .82f, .59f, 1);
            float bob = unit.Moving ? Mathf.Abs(Mathf.Sin(animationTime * 14 + pos.x * .1f)) * 2 : 0;
            if (unit.Allied)
            {
                var pose = unit.Pose;
                var pivot = ToGui(unit.PoseFeet(pose));
                float width = ActorCellWidth * ActorScale;
                GUI.DrawTextureWithTexCoords(new Rect(pivot.x - width * .5f,
                    pivot.y - bob * .45f - ActorFoot, width, ActorCellHeight * ActorScale),
                    heroes[(int)unit.Role], PoseUv(pose, unit.Facing), true);
                DrawWeaponCharge(unit);
            }
            else
            {
                float width = unit.Role == Role.Mushroom ? 21 : 19;
                float height = unit.Windup > 0 ? 14 : 17 + bob;
                float shift = unit.Recovery > .17f ? unit.Facing * 2 : 0;
                GUI.DrawTextureWithTexCoords(new Rect(Mathf.Round(pos.x + shift - width * .5f), Mathf.Round(pos.y - height),
                    width, height), unit.Role == Role.Mushroom ? mushroom : sprout,
                    new Rect(unit.Facing < 0 ? 1 : 0, 0, unit.Facing, 1), true);
            }
            GUI.color = old;
            if (unit.Health < unit.Maximum)
                Bar(new Rect(Mathf.Round(pos.x - 9), Mathf.Round(pos.y + 2), 18, 3),
                    unit.Health / (float)unit.Maximum, unit.Allied ? new Color32(128, 205, 122, 255) : new Color32(207, 99, 63, 255));
            if (unit.Stun > 0) goldGlint.Draw(pos - Vector2.up * 22, Mathf.Repeat(unit.Stun * 2, 1), .28f);
        }

        private static Rect PoseUv(B4Pose pose, int facing)
        {
            int cell = (int)pose;
            return new Rect((cell % 4 + (facing < 0 ? 1 : 0)) * .25f,
                (2 - cell / 4) / 3f, facing * .25f, 1f / 3);
        }

        private void DrawDrop(B4PackDrop drop)
        {
            float t = drop.Progress;
            if (t < 0) return;
            var at = ToGui(drop.Position);
            var from = drop.Opening ? at + new Vector2(0, -34) : new Vector2(FanCenter.x, DockTop - 10);
            var pack = Vector2.Lerp(from, at, t) - Vector2.up * (Mathf.Sin(t * Mathf.PI) * 19);
            GUI.DrawTexture(new Rect(at.x - 8, at.y - 2, 16, 4), shadow);
            DrawSeedPack(new Rect(pack.x - 9, pack.y - 23, 18, 24), 0, (int)drop.Role);
        }

        private void DrawInterface()
        {
            DrawBattleCounters();
            if (battle.State == BattleState.Opening)
            {
                PanelFrame(new Rect(126, 51, 108, 21));
                Label(new Rect(126, 51, 108, 21), "正在打开首发补给", smallText, Cream);
            }

            GUI.DrawTexture(new Rect(0, DockTop, Width, Height - DockTop), dock);
            DrawPackStorage();
            if (battle.State == BattleState.Opening || battle.State == BattleState.Active)
            {
                if (Button(PauseButton, "暂停", smallText)) TogglePause();
                if (battle.Paused)
                {
                    PanelFrame(new Rect(83, 237, 194, 121));
                    Label(new Rect(90, 247, 180, 29), "战斗暂停", largeText, Gold);
                    if (Button(new Rect(108, 284, 144, 28), "继续守卫", buttonText)) TogglePause();
                    if (Button(new Rect(126, 321, 108, 23), "返回菜园", smallText)) ShowGarden();
                }
                return;
            }

            PanelFrame(new Rect(48, 215, 264, 145));
            Label(new Rect(52, 227, 256, 30), battle.State == BattleState.Victory ? "保住收成！" : "萝卜失守", largeText, Gold);
            Label(new Rect(52, 261, 256, 19),
                battle.State == BattleState.Victory ? "成功击退五波菜园怪物" : $"守到了第 {battle.Wave} / {B4Battle.WaveCount} 波", smallText, Cream);
            if (Button(new Rect(107, 287, 146, 28), "再守一次", buttonText)) ResetBattle();
            if (Button(new Rect(126, 325, 108, 23), "返回菜园", smallText)) ShowGarden();
        }

        private bool Button(Rect rect, string label, GUIStyle style)
        {
            Fill(rect, Ink);
            Fill(new Rect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2), Gold);
            Fill(new Rect(rect.x + 3, rect.y + 3, rect.width - 6, rect.height - 6), Cream);
            Label(rect, label, style, Ink);
            return GUI.Button(rect, GUIContent.none, GUIStyle.none);
        }

        private void HandleKeyboard()
        {
            if (Event.current.type != EventType.KeyDown) return;
            if (page != TownPage.Battle)
            {
                if (Event.current.keyCode == KeyCode.Space && page == TownPage.Garden) EnterBattle();
                else if (Event.current.keyCode == KeyCode.Escape && page != TownPage.Garden) ShowGarden();
                else return;
                Event.current.Use();
                return;
            }
            switch (Event.current.keyCode)
            {
                case KeyCode.Space:
                    int slot = OldestReadyPack();
                    if (packPointer == NoPointer && slot >= 0) battle.TryUsePack(storageSlot: slot);
                    break;
                case KeyCode.Escape:
                    if (packPointer != NoPointer) CancelPackGesture();
                    else TogglePause();
                    break;
                case KeyCode.R: ResetBattle(); break;
                default: return;
            }
            Event.current.Use();
        }

        private void TogglePause()
        {
            CancelPackGesture();
            battle.SetPaused(!battle.Paused);
        }

        private void ResetBattle()
        {
            CancelPackGesture();
            battle.Reset();
        }

        private void ReadMouse()
        {
            if (Input.touchCount > 0 || Time.frameCount == lastTouchFrame) return;
            var input = Event.current;
            var position = input.mousePosition;
            if (input.type == EventType.MouseDown && input.button == 0 && BeginPackGesture(MousePointer, position))
                input.Use();
            else if (packPointer == MousePointer && input.type == EventType.MouseDrag)
            {
                MovePackGesture(position);
                input.Use();
            }
            else if (packPointer == MousePointer && input.rawType == EventType.MouseUp && input.button == 0)
            {
                FinishPackGesture(position);
                input.Use();
            }
        }

        private void ReadTouches()
        {
            int count = Input.touchCount;
            if (count == 0) return;
            if (packPointer == MousePointer) CancelPackGesture();
            lastTouchFrame = Time.frameCount;
            var view = Viewport();
            float scale = view.Scale * PortraitLayout.Width / Width;
            for (int i = 0; i < count; i++)
            {
                var touch = Input.GetTouch(i);
                var position = new Vector2((touch.position.x - view.Left) / scale,
                    (Screen.height - touch.position.y - view.Top) / scale);
                if (touch.phase == TouchPhase.Began) BeginPackGesture(touch.fingerId, position);
                else if (packPointer == touch.fingerId)
                {
                    if (touch.phase == TouchPhase.Canceled) CancelPackGesture();
                    else if (touch.phase == TouchPhase.Ended) FinishPackGesture(position);
                    else MovePackGesture(position);
                }
            }
        }

        private bool BeginPackGesture(int pointer, Vector2 position)
        {
            if (packPointer != NoPointer || battle.Paused || battle.State != BattleState.Active) return false;
            heldSlot = PickPack(position);
            if (heldSlot < 0) return false;
            packPointer = pointer;
            packPress = packDrag = position;
            return true;
        }

        private void MovePackGesture(Vector2 position)
        {
            packDrag = position;
            draggingPack |= (position - packPress).sqrMagnitude >= 8 * 8;
        }

        private void FinishPackGesture(Vector2 position)
        {
            MovePackGesture(position);
            if (draggingPack) battle.TryUsePack(new NVector(position.x, position.y), heldSlot);
            else battle.TryUsePack(storageSlot: heldSlot);
            CancelPackGesture();
        }

        private void CancelPackGesture()
        {
            packPointer = NoPointer;
            heldSlot = -1;
            draggingPack = false;
        }

        private void DrawDragPreview(B4SpellAim? aim)
        {
            if (!draggingPack || battle.PackAt(heldSlot) is not B4Pack pack) return;
            var ghost = new Rect(packDrag.x - 12, packDrag.y - 51, 24, 38);
            if (pack == B4Pack.Pebble)
            {
                DrawPebbleDrag(ghost, aim.HasValue);
                return;
            }
            bool spell = B4Battle.IsSpell(pack);
            bool valid = spell ? aim.HasValue : B4Battle.CanDeployAt(new NVector(packDrag.x, packDrag.y));
            float x = packDrag.x, y = packDrag.y;
            if (!spell || !valid)
            {
                Color color = valid ? ValidDrop : InvalidDrop;
                Fill(new Rect(x - 13, y - 4, 26, 2), color);
                Fill(new Rect(x - 13, y + 4, 26, 2), color);
                Fill(new Rect(x - 13, y - 2, 2, 6), color);
                Fill(new Rect(x + 11, y - 2, 2, 6), color);
            }
            DrawPackArt(ghost, 0, pack);
        }

        private static void Label(Rect rect, string text, GUIStyle style, Color color)
        {
            style.normal.textColor = color;
            GUI.Label(rect, text, style);
        }

        private static void Fill(Rect rect, Color color)
        {
            var previous = GUI.color;
            GUI.color = color;
            GUI.DrawTexture(rect, Texture2D.whiteTexture);
            GUI.color = previous;
        }

        private static void Bar(Rect rect, float progress, Color color)
        {
            Fill(rect, new Color32(74, 50, 31, 224));
            if (progress > 0) Fill(new Rect(rect.x + 1, rect.y + 1, (rect.width - 2) * progress, rect.height - 2), color);
        }

        private static float Bearing(Vector2 from, Vector2 to) => Mathf.Atan2(to.y - from.y, to.x - from.x) * Mathf.Rad2Deg;
        private static Vector2 ToGui(NVector point) => new Vector2(point.X, point.Y);

        private IEnumerator SmokeTest()
        {
            if (page != TownPage.Garden) throw new InvalidOperationException("B4 did not start in the garden.");
            EnterBattle();
            const float step = 1f / 60;
            for (int i = 0; i < 90 && battle.State == BattleState.Opening; i++) battle.Step(step);
            int allies = 0;
            foreach (var unit in battle.Units) if (unit.Allied) allies++;
            if (allies != 5 || battle.Wave != 1) throw new InvalidOperationException("B4 smoke automatic opening failed.");
            for (int i = 0; i < 479; i++) battle.Step(step);
            if (battle.PackCount != 0) throw new InvalidOperationException("B4 reserve was granted before eight seconds.");
            battle.Step(step);
            if (battle.PackCount != 1) throw new InvalidOperationException("B4 reserve was not granted at eight seconds.");
            if (BeginPackGesture(MousePointer, FanCenter))
                throw new InvalidOperationException("B4 fan accepted input before the pack landed.");
            for (int i = 0; i < 24; i++) battle.Step(step);
            Vector2 firstSlot = FanCenter;
            if (PickPack(BasketLining.min + Vector2.one * 5) >= 0)
                throw new InvalidOperationException("B4 basket lining behaved like a pack.");
            if (!BeginPackGesture(MousePointer, firstSlot)) throw new InvalidOperationException("B4 pack input is disabled.");
            FinishPackGesture(ToGui(B4Battle.Beacon));
            if (battle.PackCount != 1) throw new InvalidOperationException("B4 invalid drop consumed a reserve.");
            var destination = new Vector2(286, 321);
            BeginPackGesture(MousePointer, firstSlot);
            MovePackGesture(destination);
            FinishPackGesture(destination);
            if (battle.PackCount != 0 || battle.Drops.Count != 1 || ToGui(battle.Drops[0].Position) != destination)
                throw new InvalidOperationException("B4 smoke drag deployment failed.");
            for (int i = 0; i < 480; i++) battle.Step(step);
            if (battle.PackAt(0) != B4Pack.Pebble || !BeginPackGesture(MousePointer, firstSlot))
                throw new InvalidOperationException("B4 smoke did not receive the previewed stone pack.");
            FinishPackGesture(FanCenter + Vector2.right * 78);
            if (battle.PackAt(0) != B4Pack.Pebble) throw new InvalidOperationException("B4 cancelled drag consumed the stone pack.");
            for (int i = 0; i < 170 && !HasVisibleEnemy(); i++) battle.Step(step);
            if (!BeginPackGesture(MousePointer, firstSlot)) throw new InvalidOperationException("B4 stone pack could not be clicked.");
            FinishPackGesture(firstSlot);
            if (battle.PackCount != 0 || battle.PackSpells.Count != 1 || battle.PackSpells[0].Aim.Pack != B4Pack.Pebble)
                throw new InvalidOperationException("B4 smoke click skill failed.");
            ResetBattle();
            if (battle.State != BattleState.Opening || battle.Drops.Count != 5 || packPointer != NoPointer)
                throw new InvalidOperationException("B4 smoke restart failed.");
            CheckFullStorage();
            ShowGarden();
            if (page != TownPage.Garden || packPointer != NoPointer)
                throw new InvalidOperationException("B4 return to garden failed.");
            yield return null;
            Debug.Log("B4 SMOKE PASS: 5 heroes, 8-second mixed supply, single and full fan input, hero drag, skill tap, invalid drop, restart and garden return.");
            Application.Quit(0);
        }

        private bool HasVisibleEnemy()
        {
            foreach (var unit in battle.Units)
                if (!unit.Allied && unit.Health > 0 && battle.AimSpell(B4Pack.Pebble, unit.Position).HasValue) return true;
            return false;
        }
    }
}
