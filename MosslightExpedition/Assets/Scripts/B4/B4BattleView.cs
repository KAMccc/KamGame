using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using NVector = System.Numerics.Vector2;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView : MonoBehaviour
    {
        private const int Width = B4Battle.ArenaWidth, Height = 640, ActorCellWidth = 132, ActorCellHeight = 94;
        private const float ActorScale = .60f, ActorFoot = 88 * ActorScale;
        // The stone base meets the ground below the core's combat anchor.
        private const float BeaconGroundOffset = 19;
        private static readonly Color Ink = new Color32(74, 38, 21, 255);
        private static readonly Color Gold = new Color32(255, 213, 115, 255);
        private static readonly Color Cream = new Color32(255, 239, 194, 255);
        private static readonly Color Panel = new Color32(52, 68, 32, 255);
        private static readonly Color ValidDrop = new Color32(135, 235, 143, 255);
        private static readonly Color InvalidDrop = new Color32(225, 101, 78, 255);
        private static readonly string[] HeroNames =
            { "狐狸盾卫", "獾剑士", "猫头鹰法师", "白兔弓手", "白绵羊牧师", "黑猫刺客", "猎犬骑士", "灰鼠巫师" };

        private B4Battle battle;
        private B4Audio battleAudio;
        private bool applicationPaused;
        private readonly List<B4Unit> sortedUnits = new List<B4Unit>();
        private Texture2D arena, mushroom, shadow;
        private Texture2D[] heroes;
        private GUIStyle largeText, smallText, buttonText;
        private double time;
        private float animationTime;
        private int battleSpeed = 1;
        private const int NoPointer = -2, MousePointer = -1;
        private int packPointer = NoPointer, heldSlot = -1, lastTouchFrame = -1;
        private B4Pack? heldPack;
        private Vector2 packPress, packDrag;
        private bool draggingPack;
        private enum VariantReveal { Basket, FlagOnly, Landing }
        private VariantReveal variantReveal;
        private B4HeroVariant variantTrial;

        private static Texture2D Asset(string name) =>
            Resources.Load<Texture2D>("BattleArt/B4/" + name) ??
            throw new InvalidOperationException("Missing B4 battle art: " + name);

        private void Awake()
        {
            var arguments = Environment.GetCommandLineArgs();
            int saveCheck = Array.IndexOf(arguments, "-b4-save-check");
            battle = new B4Battle(saveCheck >= 0 ? 17 : (int?)null);
            battleAudio = new B4Audio(gameObject);
            battle.SoundEmitted += PlayBattleSound;
            Application.targetFrameRate = 60;
            LoadLocalRun(arguments);
            if (Array.IndexOf(arguments, "-b4-variant-preview-only") >= 0) variantReveal = VariantReveal.FlagOnly;
            if (Array.IndexOf(arguments, "-b4-variant-landing-only") >= 0) variantReveal = VariantReveal.Landing;
            if (Array.IndexOf(arguments, "-b4-visual-check") >= 0) Application.runInBackground = true;
            LoadCarrotTown();
            ambientWater = Asset("CarrotTown/arena-water");
            LoadPreparation();
            LoadRelicArt();
            LoadTalentArt();
            mushroom = Asset("mushroom");
            LoadHeroArt();
            LoadCombatEffects();
            LoadPatrolArt();
            LoadPackEffects();
            LoadMonsters();
            LoadVictoryEffects();
            shadow = new Texture2D(20, 8, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
            for (int y = 0; y < shadow.height; y++)
                for (int x = 0; x < shadow.width; x++)
                {
                    float dx = (x - 9.5f) / 10f, dy = (y - 3.5f) / 4f;
                    shadow.SetPixel(x, y, new Color(.34f, .19f, .09f, dx * dx + dy * dy < 1 ? .34f : 0));
                }
            shadow.Apply(false, true);
            if (saveCheck >= 0 && saveCheck + 1 < arguments.Length)
                StartCoroutine(CheckSaveRestart(arguments[saveCheck + 1]));
            if (Array.IndexOf(arguments, "-b4-smoke") >= 0) StartCoroutine(SmokeTest());
            int capture = Array.IndexOf(arguments, "-b4-capture");
            if (capture >= 0 && capture + 1 < arguments.Length) StartCoroutine(CaptureCarrotTown(arguments[capture + 1]));
            int hudCapture = Array.IndexOf(arguments, "-b4-capture-hud");
            if (hudCapture >= 0 && hudCapture + 1 < arguments.Length)
                StartCoroutine(CaptureBattleHud(arguments[hudCapture + 1]));
            int prepCapture = Array.IndexOf(arguments, "-b4-capture-preparation");
            if (prepCapture >= 0 && prepCapture + 1 < arguments.Length)
                StartCoroutine(CapturePreparation(arguments[prepCapture + 1]));
            int talentCapture = Array.IndexOf(arguments, "-b4-capture-talents");
            if (talentCapture >= 0 && talentCapture + 1 < arguments.Length)
                StartCoroutine(CaptureTalentWeb(arguments[talentCapture + 1]));
            int monsterCapture = Array.IndexOf(arguments, "-b4-capture-monsters");
            if (monsterCapture >= 0 && monsterCapture + 1 < arguments.Length)
                StartCoroutine(CaptureMonsterPreview(arguments[monsterCapture + 1]));
            int eliteCapture = Array.IndexOf(arguments, "-b4-capture-elites");
            if (eliteCapture >= 0 && eliteCapture + 1 < arguments.Length)
                StartCoroutine(CaptureElitePreview(arguments[eliteCapture + 1]));
            int smallMonsterCapture = Array.IndexOf(arguments, "-b4-capture-small-monsters");
            if (smallMonsterCapture >= 0 && smallMonsterCapture + 1 < arguments.Length)
                StartCoroutine(CaptureSmallMonsterPreview(arguments[smallMonsterCapture + 1]));
            int relicCapture = Array.IndexOf(arguments, "-b4-capture-relics");
            if (relicCapture >= 0 && relicCapture + 1 < arguments.Length)
                StartCoroutine(CaptureRelicFeedback(arguments[relicCapture + 1]));
            int patrolCapture = Array.IndexOf(arguments, "-b4-capture-patrol");
            if (patrolCapture >= 0 && patrolCapture + 1 < arguments.Length)
                StartCoroutine(CapturePatrol(arguments[patrolCapture + 1]));
            if (Array.IndexOf(arguments, "-b4-fx-directions") >= 0)
                StartCoroutine(PreviewDirections());
            int variantCapture = Array.IndexOf(arguments, "-b4-capture-variants");
            if (variantCapture >= 0 && variantCapture + 1 < arguments.Length)
                StartCoroutine(CaptureHeroVariants(arguments[variantCapture + 1]));
            int variantDirections = Array.IndexOf(arguments, "-b4-fx-variant-directions");
            if (variantDirections >= 0 && variantDirections + 1 < arguments.Length)
                StartCoroutine(PreviewDirections(arguments[variantDirections + 1]));
            int trial = Array.IndexOf(arguments, "-b4-variant-trial");
            if (trial >= 0 && trial + 1 < arguments.Length)
            {
                variantTrial = arguments[trial + 1] switch
                {
                    "giant" => B4HeroVariant.Giant,
                    "tiny" => B4HeroVariant.Tiny,
                    _ => B4HeroVariant.None
                };
                if (variantTrial != B4HeroVariant.None) EnterBattle();
            }
        }

        private void OnDestroy()
        {
            if (talentHeaderFade != null) Destroy(talentHeaderFade);
            if (shadow != null) Destroy(shadow);
#if !UNITY_WEBGL || UNITY_EDITOR
            if (townFont != null) Destroy(townFont);
#endif
            if (whistleRange != null) Destroy(whistleRange);
            if (monsterDamageDisc != null) Destroy(monsterDamageDisc);
            if (monsterDamageStrip != null) Destroy(monsterDamageStrip);
            ReleasePackEffects();
        }

        private void Update()
        {
            bool playingBattle = !captureFrozen && page == TownPage.Battle &&
                battle.State is BattleState.Opening or BattleState.Active;
            battleAudio.Update(playingBattle, playingBattle && battle.MusicUnderPressure, Time.unscaledDeltaTime);
            if (page == TownPage.Talents)
            {
                ReadTalentTouches();
                return;
            }
            if (page != TownPage.Battle) return;
            ReadTouches();
            AdvanceBattle(Time.unscaledDeltaTime);
            talentToastLife = Mathf.Max(0, talentToastLife - Time.unscaledDeltaTime);
            if (preparation.Reward > 0 && !captureFrozen)
                roundResultAge = Mathf.Min(VictoryRevealTime + .5f, roundResultAge + Time.unscaledDeltaTime);
            RecordBattleResult();
            if (battle.Paused || battle.State != BattleState.Active ||
                (heldSlot >= 0 && heldPack != battle.PackAt(heldSlot))) CancelPackGesture();
        }

        private void AdvanceBattle(float realTime)
        {
            if (captureFrozen || battle.Paused) return;
            time += (double)Mathf.Min(.1f, realTime) * battleSpeed;
            while (time >= BattleStep)
            {
                RememberHeroGround();
                animationTime += BattleStep;
                battle.Step(BattleStep);
                time -= BattleStep;
            }
        }

        private void RecordBattleResult()
        {
            if (!preparation.InBattle || preparation.Reward > 0) return;
            int gained = preparation.ObserveWaves(battle.CompletedWaves);
            if (gained > 0)
            {
                talentToastPoints = gained;
                talentToastLife = TalentToastDuration;
            }
            if (battle.State == BattleState.Victory)
            {
                preparation.Settle(true);
                ArrangeVictoryHeroes();
            }
            else if (battle.State == BattleState.Defeat) preparation.Settle(false);
        }

        private void OnApplicationFocus(bool hasFocus)
        {
            if (!hasFocus)
            {
                CancelPackGesture();
                CancelTalentGesture();
            }
        }

        private void OnApplicationPause(bool isPaused)
        {
            applicationPaused = isPaused;
            UpdateAudioPause();
            if (isPaused)
            {
                CancelPackGesture();
                CancelTalentGesture();
            }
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
                    ? battle.AimSpell(pack, new NVector(packDrag.x, packDrag.y), heldSlot) : null;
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
            hudText = new GUIStyle(largeText) { fontSize = 15 };
        }

        private void DrawArena(B4SpellAim? aim)
        {
            GUI.DrawTexture(new Rect(0, 0, Width, DockTop), arena);
            DrawAmbientWater();
            DrawRubble();
            DrawWaterImprint();
            DrawPackSpellGround();
            DrawFrostFields();
            DrawMonsterMudAndLandings();
            DrawHeroRelicAim();
            if (battle.State == BattleState.Active)
                foreach (var unit in battle.Units) if (unit.Health > 0) DrawMonsterWarning(unit);
            if (aim.HasValue) DrawSpellAim(aim.Value);
            var tower = ToGui(B4Battle.Beacon);
            foreach (var cue in battle.Cues)
            {
                if (cue.Kind == CueKind.HealArea) DrawHealGround(cue);
                DrawMonsterGroundCue(cue);
            }
            sortedUnits.Clear();
            foreach (var unit in battle.Units)
                if (unit.Health > 0) sortedUnits.Add(unit);
            var defeatedFlashes = battle.DefeatedFlashes;
            for (int i = 0; i < defeatedFlashes.Count; i++) sortedUnits.Add(defeatedFlashes[i]);
            sortedUnits.Sort((a, b) => UnitGroundY(a).CompareTo(UnitGroundY(b)));
            float beaconGroundY = tower.y + BeaconGroundOffset;
            bool drewBeacon = false;
            foreach (var unit in sortedUnits)
            {
                if (!drewBeacon && UnitGroundY(unit) >= beaconGroundY)
                {
                    DrawBeacon(tower);
                    drewBeacon = true;
                }
                if (unit.Health > 0 && unit.KnockbackTime > 0) DrawPackKnockback(unit);
                DrawRelicUnitStatus(unit);
                DrawUnit(unit);
                if (unit.Health > 0 && unit.Allied && battle.InMonsterMud(unit.Position)) DrawMuddyFeet(unit);
                if (unit.Health > 0 && !unit.Allied && battle.InFrostField(unit.Position)) DrawFrostStatus(unit);
                if (aim.HasValue && aim.Value.Hits(unit)) DrawSpellTarget(unit, aim.Value.Pack);
            }
            if (!drewBeacon) DrawBeacon(tower);
            if (battle.State == BattleState.Active) DrawMonsterForegroundWarnings();
            DrawPackSpellEffects();
            foreach (var shot in battle.Shots) DrawShot(shot);
            foreach (var cue in battle.Cues) DrawCue(cue);
            foreach (var drop in battle.Drops) DrawDrop(drop);
        }

        private float UnitGroundY(B4Unit unit) =>
            battle.State == BattleState.Victory ? VictoryPosition(unit).y : unit.Position.Y;

        private void DrawBeacon(Vector2 tower)
        {
            var tint = GUI.color;
            if (battle.BeaconHealth <= 0) GUI.color = new Color(.69f, .58f, .45f);
            GUI.DrawTexture(new Rect(tower.x - 34, tower.y - 33, 68, 60), carrot, ScaleMode.ScaleToFit);
            GUI.color = tint;
        }

        private void DrawUnit(B4Unit unit)
        {
            var pos = ToGui(unit.Position);
            var old = GUI.color;
            bool defeated = unit.Health <= 0;
            bool celebrating = !defeated && unit.Allied && battle.State == BattleState.Victory;
            if (celebrating) pos = VictoryPosition(unit);
            float jump = celebrating ? VictoryJump(unit) : 0;
            var pose = unit.Allied
                ? celebrating ? (jump > 4 ? B4Pose.Breathe : B4Pose.Idle) : unit.Pose
                : B4Pose.Idle;
            bool walking = unit.Allied && !defeated && !celebrating && unit.Moving && IsHeroWalkPose(pose);
            bool grounded = unit.Allied && !defeated && !celebrating && (pose == B4Pose.Breathe || IsHeroWalkPose(pose));
            var ground = walking ? HeroVisualGround(unit, pos) : pos;
            float visualScale = unit.VisualScale;
            float shadowWidth = (unit.Allied ? 20 * visualScale : EnemyBarWidth(unit.Role) * .84f) - jump * .38f;
            float shadowHeight = unit.Role == Role.RootKing ? 15 : unit.Role == Role.BarkBeetle ? 12 : 6 * visualScale;
            GUI.DrawTexture(new Rect(ground.x - shadowWidth * .5f, ground.y - shadowHeight * .5f, shadowWidth, shadowHeight), shadow);
            if (unit.HitFlash > 0 && !celebrating)
            {
                // Tint the existing sprite quad. Its alpha still defines the silhouette.
                float remaining = Mathf.Clamp01(unit.HitFlash / B4Unit.HitFlashDuration);
                bool openedShell = defeated && unit.Role == Role.BurstPod && unit.RecoveringSkill;
                float strength = openedShell ? 0 : remaining * (2 - remaining);
                if (unit.GuardTime > 0) strength *= unit.Role == Role.BarkBeetle ? .24f : .64f;
                float alpha = defeated ? old.a * Mathf.Clamp01(remaining * 3) : old.a;
                GUI.color = new Color(old.r, old.g * (1 - .74f * strength),
                    old.b * (1 - .66f * strength), alpha);
            }
            float bob = unit.Moving ? Mathf.Abs(Mathf.Sin(animationTime * 14 + pos.x * .1f)) * 2 : 0;
            if (unit.Allied)
            {
                var pivot = grounded || celebrating ? ground : ToGui(unit.PoseFeet(pose));
                float width = ActorCellWidth * ActorScale * visualScale;
                bool patrol = B4Battle.IsPatrolHero(unit.Role);
                float lift = celebrating ? jump : grounded || patrol || unit.Variant != B4HeroVariant.None ? 0 : bob * .45f;
                var rect = new Rect(pivot.x - width * .5f, pivot.y - lift - ActorFoot * visualScale,
                    width, ActorCellHeight * ActorScale * visualScale);
                if (walking)
                    DrawHeroWalk(unit, rect);
                else if (patrol && defeated)
                    DrawPatrolDefeat(unit, rect);
                else
                    GUI.DrawTextureWithTexCoords(rect, heroes[(int)unit.Role], PoseUv(pose, unit.Facing), true);
            }
            else
            {
                DrawMonster(unit, pos, bob);
                if (!defeated)
                {
                    DrawMonsterStatuses(unit, pos, MonsterHeight(unit.Role));
                    DrawMonsterGuard(unit);
                }
            }
            GUI.color = old;
            if (defeated || celebrating) return;
            if (unit.Allied) DrawWeaponCharge(unit);
            float barWidth = unit.Allied ? 18 : EnemyBarWidth(unit.Role);
            if (unit.Health < unit.Maximum || unit.Role == Role.RootKing)
                Bar(new Rect(Mathf.Round(pos.x - barWidth / 2), Mathf.Round(pos.y + 2), barWidth, 3),
                    unit.Health / (float)unit.Maximum, unit.Allied ? new Color32(128, 205, 122, 255) : new Color32(207, 99, 63, 255));
            if (unit.PatrolShield > 0)
                Fill(new Rect(Mathf.Round(pos.x - 9), Mathf.Round(pos.y + 2), 18 * unit.PatrolShield / (float)B4Battle.KnightShield, 2), Gold);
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
            var wrapperPosition = Vector2.Lerp(from, at, t) - Vector2.up * (Mathf.Sin(t * Mathf.PI) * 19);
            GUI.DrawTexture(new Rect(at.x - 8, at.y - 2, 16, 4), shadow);
            var wrapper = new Rect(wrapperPosition.x - 9, wrapperPosition.y - 23, 18, 24);
            if (drop.SupplyPack is B4Pack supplyPack)
            {
                DrawPackArt(wrapper, 0, supplyPack);
                DrawVariantPackSeal(wrapper, drop.Role, drop.Variant, compact: true);
            }
            else DrawWrapper(wrapper, 0, drop.PurchaseOffer is int offer ? ShopCover(offer) : prepCareers[(int)drop.Role],
                ScaleMode.ScaleToFit);
        }

        private void DrawInterface()
        {
            DrawBattleCounters();
            DrawBeaconHealth();
            DrawTalentToast();
            if (battle.State == BattleState.Opening)
            {
                PanelFrame(new Rect(126, 51, 108, 21));
                Label(new Rect(126, 51, 108, 21), "正在部署已购卡包", smallText, Cream);
            }

            GUI.DrawTexture(new Rect(0, DockTop, Width, Height - DockTop), battleDock);
            DrawPackStorage();
            DrawRelayHornReady();
            if (battle.State == BattleState.Opening || battle.State == BattleState.Active)
            {
                DrawBattleRelics();
                if (showRelicDetails && battle.Paused)
                {
                    DrawRelicDetails(inBattle: true);
                    return;
                }
                DrawBattleControls();
                if (battle.Paused) DrawBattlePause();
                return;
            }

            if (battle.State == BattleState.Victory) DrawVictoryResult();
            else DrawDefeatResult();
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
            if (showClaspRanges)
            {
                if (Event.current.keyCode == KeyCode.Escape) showClaspRanges = false;
                Event.current.Use();
                return;
            }
            if (showRelicDetails)
            {
                if (Event.current.keyCode == KeyCode.Escape) showRelicDetails = false;
                Event.current.Use();
                return;
            }
            if (page != TownPage.Battle)
            {
                if (page == TownPage.Preparation && (inspectedOffer >= 0 || choosingCareer))
                {
                    if (Event.current.keyCode == KeyCode.Escape)
                    {
                        inspectedOffer = -1;
                        choosingCareer = false;
                        Event.current.Use();
                    }
                    return;
                }
                if (page == TownPage.Preparation && preparation.Reward > 0)
                {
                    if (Event.current.keyCode == KeyCode.Escape) ShowGarden();
                    Event.current.Use();
                    return;
                }
                if (Event.current.keyCode == KeyCode.Space && page == TownPage.Cover) EnterTownFromCover();
                else if (Event.current.keyCode == KeyCode.Space && page == TownPage.Garden) EnterPreparationFromTown();
                else if (Event.current.keyCode == KeyCode.Space && page == TownPage.Preparation) StartPreparedBattle();
                else if (Event.current.keyCode == KeyCode.Escape && page == TownPage.Talents) OpenPreparation();
                else if (Event.current.keyCode == KeyCode.Escape && page != TownPage.Garden && page != TownPage.Cover) ShowGarden();
                else return;
                Event.current.Use();
                return;
            }
            if (battle.State == BattleState.Victory || battle.State == BattleState.Defeat)
            {
                if (battle.State == BattleState.Victory)
                {
                    if (Event.current.keyCode != KeyCode.Space) return;
                    AdvanceVictoryResult();
                    Event.current.Use();
                }
                else if (Event.current.keyCode == KeyCode.Space || Event.current.keyCode == KeyCode.R ||
                    Event.current.keyCode == KeyCode.Escape)
                {
                    CompletePreparationRound();
                    Event.current.Use();
                }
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
            UpdateAudioPause();
            supplyInspectUntil = 0;
            inspectedBattleRelic = null;
            showRelicDetails = false;
        }

        private void CycleBattleSpeed()
        {
            battleSpeed = battleSpeed % 3 + 1;
            SaveLocalRun();
        }

        private void UpdateAudioPause() => battleAudio?.SetPaused(applicationPaused ||
            (page == TownPage.Battle && battle.Paused));

        private void PlayBattleSound(B4Sound sound, float x)
        {
            if (page == TownPage.Battle && !captureFrozen) battleAudio.Play(sound, x, battleSpeed);
        }

        private void ResetBattle(IReadOnlyList<Role> previewRoster = null)
        {
            CancelPackGesture();
            battleAudio.ResetBattle();
            previousHeroGround.Clear();
            time = 0;
            animationTime = 0;
            roundResultAge = 0;
            selectedRelic = null;
            showClaspRanges = false;
            showRelicDetails = false;
            supplyInspectUntil = 0;
            inspectedBattleRelic = null;
            talentToastLife = 0;
            victoryPositions.Clear();
            if (variantTrial != B4HeroVariant.None)
            {
                bool giant = variantTrial == B4HeroVariant.Giant;
                battle.Reset(new[] { Role.Badger, Role.Sheep, Role.Owl }, stage: giant ? 8 : 5);
                battle.SetVariantTrialFixture(giant ? 7 : 1, variantTrial, giant ? B4Pack.Water : B4Pack.Pebble);
                UpdateAudioPause();
                return;
            }
            bool fromShop = previewRoster == null && preparation.InBattle;
            battle.Reset(fromShop ? preparation.Opening : previewRoster, preparation.Round,
                preparation.InBattle ? preparation.Loadout : default, preparation.Relics,
                fromShop ? preparation.GetOpeningOffers() : null);
            UpdateAudioPause();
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
            heldPack = battle.PackAt(heldSlot);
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
            if (heldPack == battle.PackAt(heldSlot) && battle.PackArrivalProgress(heldSlot) >= 1)
            {
                if (draggingPack) battle.TryUsePack(new NVector(position.x, position.y), heldSlot);
                else battle.TryUsePack(storageSlot: heldSlot);
            }
            CancelPackGesture();
        }

        private void CancelPackGesture()
        {
            packPointer = NoPointer;
            heldSlot = -1;
            heldPack = null;
            draggingPack = false;
        }

        private void DrawDragPreview(B4SpellAim? aim)
        {
            if (!draggingPack || battle.PackAt(heldSlot) is not B4Pack pack) return;
            bool overArena = new Rect(0, 0, Width, DockTop).Contains(packDrag);
            var ghost = new Rect(packDrag.x - 12, packDrag.y - 51, 24, 38);
            if (overArena)
            {
                if (!B4Battle.IsSpell(pack))
                {
                    bool valid = B4Battle.CanDeployAt(new NVector(packDrag.x, packDrag.y));
                    DrawLandingIndicator(packDrag, valid ? ValidDrop : InvalidDrop);
                }
                else if (!aim.HasValue)
                {
                    DrawLandingIndicator(packDrag, pack == B4Pack.Pebble ? Cream : InvalidDrop);
                }
            }

            var previous = GUI.color;
            if (overArena) GUI.color = WithAlpha(previous, previous.a * .5f);
            DrawPackArt(ghost, 0, pack);
            GUI.color = previous;
            if (battle.RevealedVariantAt(heldSlot) is { } hero)
                DrawVariantPackSeal(ghost, hero.Role, hero.Variant, compact: true);
            DrawPackRelicSeals(ghost, heldSlot, dragging: true);
        }

        private static void Label(Rect rect, string text, GUIStyle style, Color color) =>
            GameText.DrawLabel(rect, text, style, color);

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
            if (page != TownPage.Cover || hasRun) throw new InvalidOperationException("B4 did not start on the fresh cover.");
            EnterTownFromCover();
            if (page != TownPage.Garden || !hasRun) throw new InvalidOperationException("B4 cover did not open the town.");
            EnterPreparationFromTown();
            StartPreparedBattle();
            if (page != TownPage.Preparation) throw new InvalidOperationException("An empty order started a battle.");
            preparation.SetShopFixture(0, 1, 2, 3, B4Preparation.CareerOffer(Role.Fox), B4Preparation.PatrolOffer);
            if (!preparation.TryBuy(1)) throw new InvalidOperationException("Could not purchase the opening smoke packs.");
            StartPreparedBattle();
            if (page != TownPage.Battle || battle.Drops.Count != 3)
                throw new InvalidOperationException("Only the three purchased packs may deploy.");
            CycleBattleSpeed();
            CycleBattleSpeed();
            ResetBattle();
            if (battle.Drops.Count != 3 || preparation.Coins != B4Preparation.StartingCoins - 7)
                throw new InvalidOperationException("Restart must replay the paid order without charging it again.");
            if (battleSpeed != 3) throw new InvalidOperationException("B4 restart did not keep X3.");
            ReturnFromBattle();
            StartPreparedBattle();
            if (page != TownPage.Battle || battleSpeed != 3)
                throw new InvalidOperationException("Returning through preparation did not keep X3.");
            ReturnFromBattle();
            preparation.Refund();
            CheckBattleSpeed();
            EnterBattle(B4DirectionFixture.Roster);
            if (!B4Battle.IsHeroPoolPack(battle.NextSupplyPack))
                throw new InvalidOperationException("B4 first supply preview must be a hero pool.");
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
            if (PickPack(new Vector2(37, 549)) >= 0)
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
            battle.SetSupplyFixture(B4Pack.Pebble);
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
            ResetBattle(B4DirectionFixture.Roster);
            if (battle.State != BattleState.Opening || battle.Drops.Count != 5 || packPointer != NoPointer)
                throw new InvalidOperationException("B4 smoke restart failed.");
            battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.UpgradeHero, B4Pack.PatrolHero, B4Pack.Cyclone);
            CheckFullStorage();
            CheckVictorySettlement();
            ShowGarden();
            if (page != TownPage.Garden || packPointer != NoPointer)
                throw new InvalidOperationException("B4 return to garden failed.");
            yield return null;
            Debug.Log("B4 SMOKE PASS: speed inheritance on restart, defeat retry and next stage, new-run speed, pause, mixed supply, pack input, and first-win relic choice.");
            Application.Quit(0);
        }

        private void CheckBattleSpeed()
        {
            const float frameTime = 1f / 60;
            int[] framesToSupply = { 480, 240, 160 };
            double[] elapsed = new double[framesToSupply.Length];
            for (int index = 0; index < framesToSupply.Length; index++)
            {
                battleSpeed = 1;
                EnterBattle(B4DirectionFixture.Roster);
                for (int tick = 0; battle.State == BattleState.Opening && tick < 100; tick++) battle.Step(frameTime);
                if (battle.State != BattleState.Active) throw new InvalidOperationException("B4 speed fixture never started.");
                for (int i = 0; i < index; i++) CycleBattleSpeed();
                if (battleSpeed != index + 1) throw new InvalidOperationException("B4 speed selector skipped a speed.");

                for (int frame = 1; frame < framesToSupply[index]; frame++) AdvanceBattle(frameTime);
                if (battle.PackCount != 0) throw new InvalidOperationException("B4 sped-up supply arrived early.");
                double beforePause = battle.CombatTime;
                float beforeAnimation = animationTime;
                TogglePause();
                for (int frame = 0; frame < 60; frame++) AdvanceBattle(frameTime);
                if (battle.CombatTime != beforePause || animationTime != beforeAnimation || battle.PackCount != 0)
                    throw new InvalidOperationException("B4 speed continued advancing during pause.");
                TogglePause();
                AdvanceBattle(frameTime);
                if (battle.PackCount != 1 || Math.Abs(animationTime - battle.CombatTime) > .001)
                    throw new InvalidOperationException("B4 speed, animation and supply clocks did not match.");
                elapsed[index] = battle.CombatTime;
            }
            if (Math.Abs(elapsed[0] - elapsed[1]) > .001 || Math.Abs(elapsed[0] - elapsed[2]) > .001)
                throw new InvalidOperationException("B4 speed changed the simulation length.");
            CycleBattleSpeed();
            if (battleSpeed != 1) throw new InvalidOperationException("B4 speed did not wrap from X3 to X1.");
            CycleBattleSpeed();
            ResetBattle(B4DirectionFixture.Roster);
            if (battleSpeed != 2) throw new InvalidOperationException("B4 restart did not keep X2.");
            StartNewRun();
            if (battleSpeed != 1) throw new InvalidOperationException("A new campaign must start at X1.");
        }

        private bool HasVisibleEnemy()
        {
            foreach (var unit in battle.Units)
                if (!unit.Allied && unit.Health > 0 && battle.AimSpell(B4Pack.Pebble, unit.Position).HasValue) return true;
            return false;
        }
    }
}
