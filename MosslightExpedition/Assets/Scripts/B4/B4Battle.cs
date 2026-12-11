using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal enum Role
    {
        Fox, Badger, Owl, Rabbit, Sheep, CatAssassin, HoundKnight, MouseWizard,
        Sprout, Mushroom, Frog, PodBug, RootGnawer, BellBloom, MudSnail, BurstPod,
        BarkBeetle, PlowBeast, ThornWasp, RootKing
    }
    internal enum BattleState { Opening, Active, Victory, Defeat }
    internal enum B4HeroVariant { None, Giant, Tiny }
    internal enum CueKind
    {
        Shield, Slash, ArrowHit, ArcaneHit, HolyHit, Heal, BeaconHit, PackOpened,
        GuardReady, GuardBlock, HeavyCleave, WindHit, OrbBurst, HealArea,
        ShieldContact, SwordContact, CleaveContact, ShotRelease, MonsterGuard, MonsterQuake, MonsterRoots, MonsterGuardBlock, Relic,
        CatDash, CatImpact, KnightReady, KnightThrust, KnightBlock, FrostImpact, FrostBoltHit,
        PlowSweep, PlowContact, NeedleRelease, NeedleContact,
        PodRelease, PodBurst, PodContact, GnawContact, BellRing, BellHeal, MudRelease, MudSplash, BurstPodBlast,
        NeedleVictim, BurstPodContact
    }
    internal enum ShotKind { Normal, WindArrow, BigOrb, PartyHeal, FrostSeed, ThornNeedle, PodSeed, MudClod }
    // Atlas cells follow the approved four-column, three-row pose sheet.
    internal enum B4Pose { Idle, Breathe, WalkNear, WalkFar, AttackWind, AttackRelease, AttackRecover, Hit,
        SkillWind, SkillHold, SkillRelease, SkillRecover }

    internal sealed class B4PackDrop
    {
        public const float FlightTime = .27f;
        public readonly Role Role;
        public readonly B4HeroVariant Variant;
        public readonly Vector2 Position;
        public readonly bool Opening, Purchased;
        public readonly B4Pack? SupplyPack;
        public readonly int? PurchaseOffer;
        public readonly int StorageSlot, ReserveWave;
        public float TimeToLand;
        public float Progress => 1 - TimeToLand / FlightTime;

        public B4PackDrop(Role role, Vector2 position, bool opening, float delay = 0, int storageSlot = -1,
            bool purchased = false, int reserveWave = 0, B4Pack? supplyPack = null, int? purchaseOffer = null,
            B4HeroVariant variant = B4HeroVariant.None)
        {
            Role = role;
            Variant = variant;
            Position = position;
            Opening = opening;
            Purchased = purchased;
            SupplyPack = supplyPack;
            PurchaseOffer = purchaseOffer;
            StorageSlot = storageSlot;
            ReserveWave = reserveWave;
            TimeToLand = FlightTime + delay;
        }
    }

    internal sealed class B4Unit
    {
        public const float HitFlashDuration = .10f;
        public readonly Role Role;
        public readonly B4HeroVariant Variant;
        public readonly int Maximum;
        public readonly Vector2 RallyPoint;
        public Vector2 Position, SkillAim, KnockbackDirection;
        public float KnockbackDistance;
        public bool WaterKnockback;
        public int Health;
        public int Facing = 1;
        public float Windup, WindupLength, Recovery, Cooldown, HitFlash;
        public float SkillCooldown = 1.4f, GuardTime, HitReaction, MotionTime, RecoveryLength, Stun, KnockbackTime;
        public float BurnUntilTick;
        public int BurnTicksLeft;
        public int ReserveShield, WindRelicWave;
        public B4PackSpell WindSpell;
        public bool WindTideStunned;
        public bool CastingSkill, RecoveringSkill;
        public bool Moving;
        public bool PatrolActive;
        public float PatrolAge, DefeatAge;
        public int PatrolHits, PatrolShield;
        public Vector2 PatrolOrigin, PatrolEnd;
        public B4Unit PatrolTarget;
        public bool NextRootSpikes, CastingRootSpikes;
        public B4Unit Target;
        public bool Allied => Role <= Role.MouseWizard;
        public float Charge => Windup > 0 ? 1 - Windup / WindupLength : 0;
        public float VisualScale => Variant switch { B4HeroVariant.Giant => 1.30f, B4HeroVariant.Tiny => .80f, _ => 1 };
        public float MoveScale => Variant switch { B4HeroVariant.Giant => .80f, B4HeroVariant.Tiny => 1.35f, _ => 1 };

        public Vector2 PoseFeet(B4Pose pose)
        {
            float lean = pose == B4Pose.Hit ? -Facing * 2 :
                (pose == B4Pose.AttackRelease || pose == B4Pose.SkillRelease) && Role <= Role.Badger ? Facing * 3 : 0;
            return new Vector2(MathF.Round(Position.X + lean * VisualScale), MathF.Round(Position.Y));
        }

        // Weapon attachment points measured from the foot pivot, in battle coordinates.
        public Vector2 WeaponPoint(B4Pose pose)
        {
            var offset = (Role, pose) switch
            {
                (Role.Fox, B4Pose.SkillWind) => new Vector2(11, -16),
                (Role.Fox, B4Pose.SkillHold) => new Vector2(13, -16),
                (Role.Fox, _) => new Vector2(22, -15),
                (Role.Badger, B4Pose.SkillWind) => new Vector2(-16, -38),
                (Role.Badger, B4Pose.SkillRelease) => new Vector2(18, -4),
                (Role.Badger, _) => new Vector2(12, -17),
                (Role.Rabbit, B4Pose.SkillWind) => new Vector2(15, -16),
                (Role.Rabbit, B4Pose.SkillRelease) => new Vector2(18, -16),
                (Role.Rabbit, _) => new Vector2(15, -15),
                (Role.Owl, B4Pose.AttackWind) => new Vector2(13, -26),
                (Role.Owl, B4Pose.SkillWind) => new Vector2(14, -28),
                (Role.Owl, B4Pose.SkillRelease) => new Vector2(22, -20),
                (Role.Owl, _) => new Vector2(19, -21),
                (Role.Sheep, B4Pose.AttackWind) => new Vector2(13, -19),
                (Role.Sheep, B4Pose.SkillWind) => new Vector2(5, -13),
                (Role.Sheep, B4Pose.SkillRelease) => new Vector2(14, -23),
                (Role.Sheep, _) => new Vector2(22, -17),
                (Role.CatAssassin, _) => new Vector2(22, -16),
                (Role.HoundKnight, B4Pose.SkillRelease) => new Vector2(29.4f, -15),
                (Role.HoundKnight, B4Pose.SkillWind or B4Pose.SkillHold) => new Vector2(10.8f, -16.2f),
                (Role.HoundKnight, _) => new Vector2(13, -6),
                (Role.MouseWizard, B4Pose.SkillWind) => new Vector2(13.2f, -24),
                (Role.MouseWizard, B4Pose.SkillHold) => new Vector2(13.2f, -31.2f),
                (Role.MouseWizard, B4Pose.SkillRelease) => new Vector2(19.8f, -28.2f),
                (Role.MouseWizard, _) => new Vector2(19.8f, -21.6f),
                _ => Vector2.Zero
            };
            return PoseFeet(pose) + new Vector2(Facing * offset.X, offset.Y) * VisualScale;
        }

        public B4Pose Pose
        {
            get
            {
                if (PatrolActive)
                    return Role == Role.CatAssassin ? B4Pose.SkillRelease : B4Battle.KnightPatrolPose(this);
                if (GuardTime > 0) return B4Pose.SkillHold;
                if (Windup > 0 && CastingSkill)
                    return (Role == Role.Badger && Windup < .14f || Role == Role.MouseWizard && Windup < .18f)
                        ? B4Pose.SkillHold : B4Pose.SkillWind;
                if (Recovery > 0 && RecoveringSkill)
                {
                    if (Role == Role.CatAssassin && Recovery > .18f) return B4Pose.SkillHold;
                    if (Role is Role.CatAssassin or Role.HoundKnight) return B4Pose.SkillRecover;
                    return Recovery > RecoveryLength * .46f ? B4Pose.SkillRelease : B4Pose.SkillRecover;
                }
                if (Recovery > 0 && RecoveryLength - Recovery < .13f) return B4Pose.AttackRelease;
                if (HitReaction > 0) return B4Pose.Hit;
                if (Windup > 0) return B4Pose.AttackWind;
                if (Recovery > 0) return B4Pose.AttackRecover;
                if (Moving)
                {
                    int step = (int)(MotionTime * 12) % 4;
                    return step == 0 ? B4Pose.WalkNear : step == 2 ? B4Pose.WalkFar : B4Pose.Idle;
                }
                return (int)(MotionTime * 2) % 2 == 0 ? B4Pose.Idle : B4Pose.Breathe;
            }
        }

        public B4Unit(Role role, Vector2 position, int health, B4HeroVariant variant = B4HeroVariant.None)
        {
            Role = role;
            Variant = variant;
            Position = RallyPoint = position;
            Maximum = Health = health;
        }
    }

    internal sealed class B4Shot
    {
        public readonly Role Role;
        public readonly ShotKind Kind;
        public readonly B4Unit Target;
        public readonly B4Unit Source;
        public readonly Vector2 Origin, Destination;
        public readonly int Damage;
        public readonly float Duration;
        public float Age;
        public float Progress => Math.Min(1f, Age / Duration);
        public Vector2 Aim => Target != null && Target.Health > 0
            ? Target.Position - new Vector2(0, Kind == ShotKind.PartyHeal ? 0 : 7)
            : Destination;

        public B4Shot(Role role, B4Unit target, Vector2 origin, int damage, B4Unit source = null)
        {
            Role = role;
            Target = target;
            Source = source;
            Origin = origin;
            Destination = target.Position - new Vector2(0, 7);
            Damage = damage;
            Duration = Math.Clamp(Vector2.Distance(Origin, Destination) / 230f, .12f, .48f);
        }

        public B4Shot(Role role, ShotKind kind, B4Unit target, Vector2 origin, Vector2 destination, int damage, float duration)
        {
            Role = role; Kind = kind; Target = target; Origin = origin; Destination = destination;
            Damage = damage; Duration = duration;
        }
    }

    internal sealed class B4Cue
    {
        public readonly CueKind Kind;
        public readonly Vector2 Source, Point;
        public readonly int Facing;
        public readonly float Radius;
        public readonly Role Role;
        public readonly bool Empowered;
        public readonly B4Relic Relic;
        public readonly B4HeroVariant Variant;
        public float Age;
        public B4Cue(CueKind kind, Vector2 source, Vector2 point, int facing, float radius = 0,
            Role role = Role.Fox, bool empowered = false, B4Relic relic = default, B4HeroVariant variant = B4HeroVariant.None)
        {
            Kind = kind; Source = source; Point = point; Facing = facing; Radius = radius;
            Role = role; Empowered = empowered;
            Relic = relic;
            Variant = variant;
        }
    }

    internal sealed partial class B4Battle
    {
        public const int SupplyInterval = 8, PackCapacity = 4, WaveCount = 10, BeaconMaximum = 100;
        public const int MaximumPackCapacity = PackCapacity + 1;
        internal const int ArenaWidth = 360;
        private const float MonsterAggroRadius = ArenaWidth / 6f;
        public const float SupplyFlightTime = .36f;
        public static readonly Vector2 Beacon = new Vector2(180, 283);
        private static readonly Vector2[] Posts =
        {
            new Vector2(136, 246), new Vector2(221, 238), new Vector2(122, 308),
            new Vector2(232, 297), new Vector2(179, 334), new Vector2(228, 255),
            new Vector2(180, 222), new Vector2(147, 317)
        };
        private static readonly Vector2[] Entries =
        {
            new Vector2(136, 141), new Vector2(301, 232), new Vector2(224, 469),
            new Vector2(59, 333), new Vector2(216, 148), new Vector2(279, 382),
            new Vector2(135, 429), new Vector2(63, 232)
        };
        private static readonly int[] OppositeEntries = { 2, 3, 0, 1, 6, 7, 4, 5 };
        // Cross sections of the visible clearing, in 360x640 arena coordinates.
        private static readonly (float Y, float Left, float Right)[] ClearGround =
        {
            (139, 118, 242), (179, 72, 289), (231, 35, 325), (335, 31, 329),
            (415, 39, 321), (468, 73, 290), (508, 109, 252)
        };
        private static readonly Vector2[] Directions =
        {
            new Vector2(0, -1), new Vector2(.707f, -.707f), new Vector2(1, 0),
            new Vector2(.707f, .707f), new Vector2(0, 1), new Vector2(-.707f, .707f),
            new Vector2(-1, 0), new Vector2(-.707f, -.707f)
        };
        // Per-role values in roster order.
        private static readonly int[] Health = { 98, 78, 53, 52, 63, 62, 91, 58 };
        private static readonly int[] Damage = { 19, 29, 23, 22, 15, 14, 19, 17 };
        private static readonly float[] Range = { 22, 25, 111, 120, 97, 25, 28, 106 };
        private static float BasicRange(B4Unit unit) => Range[(int)unit.Role] + (unit.Variant == B4HeroVariant.Giant ? 4 : 0);
        private static readonly float[] RecoveryTime = { .37f, .42f, .32f, .31f, .34f, .25f, .37f, .33f };
        private static readonly float[] CooldownTime = { 1.13f, 1.21f, 1.28f, 1.05f, 1.38f, .82f, 1.15f, 1.32f };
        internal static bool IsSmallMonster(Role role) => role is >= Role.Sprout and <= Role.BurstPod;
        internal static bool IsMeleeHero(Role role) => role is Role.Fox or Role.Badger or Role.CatAssassin or Role.HoundKnight;
        private static readonly int[] StageSpeeds = { 0, 2, 3, 4, 5, 5, 6, 6, 7, 7 };
        private int StageSpeed => StageSpeeds[Stage - 1];
        private int WaveIntensity => Math.Min(Wave, Stage == B4Preparation.StageCount ? 8 : 5);
        private B4CampaignWaves.WavePlan wavePlan;
        private readonly List<B4Unit> units = new List<B4Unit>();
        private readonly List<B4Shot> shots = new List<B4Shot>();
        private readonly List<B4Cue> cues = new List<B4Cue>();
        private readonly List<B4PackDrop> drops = new List<B4PackDrop>();
        private readonly B4Pack?[] packs = new B4Pack?[MaximumPackCapacity];
        private readonly (Role Role, B4HeroVariant Variant)?[] packHeroes = new (Role, B4HeroVariant)?[MaximumPackCapacity];
        private readonly double[] packArrival = new double[MaximumPackCapacity];
        private readonly int[] packOrder = new int[MaximumPackCapacity];
        private readonly bool[] mergedPacks = new bool[MaximumPackCapacity];
        private const int SupplyWeightTotal = 1000, HeroSupplyWeight = 420;
        // Per-thousand weights. The opening roll is restricted to the first 420 outcomes.
        private static readonly (B4Pack Pack, int Weight)[] SupplyWeights =
        {
            (B4Pack.BasicHero, 230), (B4Pack.UpgradeHero, 120), (B4Pack.PatrolHero, 70),
            (B4Pack.Pebble, 170), (B4Pack.Fireball, 110), (B4Pack.Water, 110), (B4Pack.Wind, 110),
            (B4Pack.Earth, 26), (B4Pack.Fire, 18), (B4Pack.Undertow, 18), (B4Pack.Cyclone, 18)
        };
        private readonly Random random;
        private readonly Random heroSupplyRandom;
        private readonly Queue<(B4Pack Pack, B4HeroVariant Variant)> supplyFixture =
            new Queue<(B4Pack, B4HeroVariant)>();
        private B4Pack supplyPreview;
        private (Role Role, B4HeroVariant Variant)? supplyHero;
        private int nextSupply, storedPackCount;
        private double lastFullDraw;
        private int spawned, remaining, flankSpawned;
        private float nextSpawn;
        private B4TalentLoadout talents;
        private bool vineGuardUsed;

        public IReadOnlyList<B4Unit> Units => units;
        // A defeated unit keeps its last sprite briefly after leaving combat.
        private readonly List<B4Unit> defeatedFlashes = new List<B4Unit>(8);
        public IReadOnlyList<B4Unit> DefeatedFlashes => defeatedFlashes;
        public IReadOnlyList<B4Shot> Shots => shots;
        public IReadOnlyList<B4Cue> Cues => cues;
        public IReadOnlyList<B4PackDrop> Drops => drops;
        public BattleState State { get; private set; }
        public bool Paused { get; private set; }
        public int PackCount { get; private set; }
        public int StorageCapacity => talents.Has(B4Talent.LargerBasket) ? MaximumPackCapacity : PackCapacity;
        public B4Pack? NextPack => PackAt(OldestPackSlot());
        public B4Pack NextSupplyPack => swappedPreview ?? supplyPreview;
        public bool NextSupplyHasVariant => supplyHero is { Variant: not B4HeroVariant.None };
        public B4Pack? NextSupplyMerge => FindMergeSlot(NextSupplyPack) >= 0 ? UpgradePack(NextSupplyPack) : null;
        public double CombatTime { get; private set; }
        public double SecondsUntilSupply => Math.Max(0, nextSupply - CombatTime);
        public float SupplyProgress => (float)Math.Clamp(1 - SecondsUntilSupply / Math.Min(nextSupply, SupplyInterval), 0, 1);
        public float FullDrawFlash => State == BattleState.Active
            ? (float)Math.Clamp(1 - (CombatTime - lastFullDraw) / .45, 0, 1) : 0;
        public int BeaconHealth { get; private set; }
        public int BeaconLimit => BeaconMaximum + (talents.Has(B4Talent.CarrotHealth) ? 10 : 0);
        public int BeaconHealthBeforeHit { get; private set; }
        public float BeaconHitAge { get; private set; }
        public const float BeaconHealthVisibleTime = 2;
        public bool BeaconHealthVisible => BeaconHitAge < BeaconHealthVisibleTime;
        public int Wave { get; private set; }
        public int CompletedWaves { get; private set; }
        public float NextWave { get; private set; }
        public int Stage { get; private set; }
        private readonly B4MonsterBalance monsterBalance;

        public B4Battle(int? seed = null, B4MonsterBalance monsterBalance = null)
        {
            this.monsterBalance = monsterBalance ?? B4MonsterBalance.Default;
            random = seed.HasValue ? new Random(seed.Value) : new Random();
            heroSupplyRandom = seed.HasValue ? new Random(unchecked(seed.Value * 16777619 + 486187739)) : new Random();
            Reset();
        }

        public void Reset(IReadOnlyList<Role> purchased = null, int stage = 1, B4TalentLoadout talents = default,
            IReadOnlyList<B4Relic> relics = null, IReadOnlyList<int> purchasedOffers = null)
        {
            if (purchasedOffers != null && purchasedOffers.Count != (purchased?.Count ?? 0))
                throw new ArgumentException("Each purchased hero must have one source offer.", nameof(purchasedOffers));
            this.talents = talents;
            Stage = Math.Clamp(stage, 1, B4Preparation.StageCount);
            units.Clear(); defeatedFlashes.Clear(); shots.Clear(); cues.Clear(); drops.Clear(); packSpells.Clear(); frostFields.Clear();
            mudPatches.Clear();
            Array.Clear(packs, 0, packs.Length);
            Array.Clear(packHeroes, 0, packHeroes.Length);
            Array.Clear(mergedPacks, 0, mergedPacks.Length);
            PackCount = storedPackCount = 0;
            State = BattleState.Opening;
            Paused = false;
            BeaconHealth = BeaconHealthBeforeHit = BeaconLimit;
            BeaconHitAge = BeaconHealthVisibleTime;
            Wave = CompletedWaves = spawned = remaining = 0;
            CombatTime = 0;
            ResetRelics(relics);
            lastFullDraw = double.NegativeInfinity;
            nextSupply = talents.Has(B4Talent.EarlySupply) ? 6 : SupplyInterval;
            supplyFixture.Clear();
            SetSupplyPreview(SupplyAtRoll(random.Next(HeroSupplyWeight)));
            NextWave = 0;
            nextSpawn = 0;
            if (purchased == null) return;
            for (int i = 0; i < purchased.Count; i++)
            {
                float radius = i < Directions.Length ? 59 : 82;
                var point = Beacon + Directions[i % Directions.Length] * radius;
                drops.Add(new B4PackDrop(purchased[i], point, true, i * .17f, purchased: true,
                    purchaseOffer: purchasedOffers?[i]));
            }
        }

        public void SetPaused(bool paused)
        {
            if (State == BattleState.Opening || State == BattleState.Active) Paused = paused;
        }

        public B4Pack? PackAt(int slot) => (uint)slot < StorageCapacity ? packs[slot] : null;

        public double PackStoredAt(int slot) => packArrival[slot];
        public bool PackWasMerged(int slot) => mergedPacks[slot];

        public float PackArrivalProgress(int slot) => PackAt(slot).HasValue
            ? (float)Math.Clamp((CombatTime - packArrival[slot]) / SupplyFlightTime, 0, 1) : 0;

        public (Role Role, B4HeroVariant Variant)? RevealedVariantAt(int slot) =>
            PackArrivalProgress(slot) >= 1 && packHeroes[slot] is { Variant: not B4HeroVariant.None } hero ? hero : null;

        private int OldestPackSlot()
        {
            int oldest = -1;
            for (int slot = 0; slot < StorageCapacity; slot++)
                if (packs[slot].HasValue && (oldest < 0 || packOrder[slot] < packOrder[oldest])) oldest = slot;
            return oldest;
        }

        public bool TryUsePack(Vector2? requested = null, int storageSlot = -1)
        {
            int slot = storageSlot == -1 ? OldestPackSlot() : storageSlot;
            if (Paused || State != BattleState.Active || PackAt(slot) is not B4Pack pack) return false;
            if (IsSpell(pack))
            {
                var aim = requested.HasValue ? AimSpell(pack, requested.Value, slot) : AutoAimSpell(pack, HasClasp(slot));
                if (!aim.HasValue) return false;
                CastPackSpell(aim.Value, slot);
            }
            else
            {
                if (requested.HasValue && !CanDeployAt(requested.Value)) return false;
                var (role, variant) = packHeroes[slot] ?? ((Role)pack, B4HeroVariant.None);
                Vector2 point = requested ?? DefaultDeployment(role);
                if (!CanDeployAt(point)) return false;
                drops.Add(new B4PackDrop(role, point, false, storageSlot: slot,
                    reserveWave: TakeReserveKnot(slot), supplyPack: pack, variant: variant));
            }
            packs[slot] = null;
            packHeroes[slot] = null;
            PackCount--;
            ReleaseRelicPack(slot);
            return true;
        }

        public static bool CanDeployAt(Vector2 point)
        {
            var toBeacon = point - Beacon;
            return OnClearGround(point) && toBeacon.X * toBeacon.X / (25 * 25) + toBeacon.Y * toBeacon.Y / (22 * 22) > 1;
        }

        private static bool OnClearGround(Vector2 point)
        {
            if (float.IsNaN(point.X) || float.IsInfinity(point.X) || float.IsNaN(point.Y) || float.IsInfinity(point.Y) ||
                point.Y < ClearGround[0].Y || point.Y > ClearGround[ClearGround.Length - 1].Y) return false;
            for (int i = 1; i < ClearGround.Length; i++)
            {
                var end = ClearGround[i];
                if (point.Y > end.Y) continue;
                var start = ClearGround[i - 1];
                float t = (point.Y - start.Y) / (end.Y - start.Y);
                float left = start.Left + (end.Left - start.Left) * t;
                float right = start.Right + (end.Right - start.Right) * t;
                return point.X >= left && point.X <= right;
            }
            return false;
        }

        private Vector2 DefaultDeployment(Role role)
        {
            bool melee = IsMeleeHero(role);
            Vector2 preferred = Vector2.Normalize(Posts[(int)role] - Beacon);
            if (melee)
            {
                float closest = float.MaxValue;
                foreach (var unit in units)
                {
                    if (unit.Allied || unit.Health <= 0) continue;
                    var offset = unit.Position - Beacon;
                    float distance = offset.LengthSquared();
                    if (distance <= 1 || distance >= closest) continue;
                    closest = distance;
                    preferred = Vector2.Normalize(offset);
                }
            }
            Vector2 best = Posts[(int)role];
            float bestScore = float.NegativeInfinity;
            foreach (var direction in Directions)
            {
                var point = Beacon + direction * (melee ? 55 : 34);
                float clearance = 18;
                foreach (var unit in units)
                    if (unit.Allied && unit.Health > 0)
                        clearance = Math.Min(clearance, Math.Min(Vector2.Distance(unit.RallyPoint, point), Vector2.Distance(unit.Position, point)));
                foreach (var drop in drops)
                    clearance = Math.Min(clearance, Vector2.Distance(drop.Position, point));
                float score = clearance * 2 + Vector2.Dot(direction, preferred) * 9;
                if (score <= bestScore) continue;
                bestScore = score;
                best = point;
            }
            return best;
        }

        private void AdvanceDrops(float dt)
        {
            for (int i = 0; i < drops.Count;)
            {
                var drop = drops[i];
                drop.TimeToLand -= dt;
                if (drop.TimeToLand > 0) { i++; continue; }
                bool front = IsMeleeHero(drop.Role);
                int bonus = talents.Has(front ? B4Talent.Frontline : B4Talent.Backline) ? 8 : 0;
                float healthScale = drop.Variant switch { B4HeroVariant.Giant => 1.30f, B4HeroVariant.Tiny => .85f, _ => 1 };
                int health = (int)MathF.Round(Health[(int)drop.Role] * healthScale) + bonus;
                var hero = new B4Unit(drop.Role, drop.Position, health, drop.Variant);
                if (!drop.Opening) OnRelicHeroLanded(hero, drop.ReserveWave);
                units.Add(hero);
                cues.Add(new B4Cue(CueKind.PackOpened, drop.Position, drop.Position, 1, role: drop.Role, variant: drop.Variant));
                EmitSound(B4Sound.PackOpen, drop.Position.X);
                drops.RemoveAt(i);
            }
        }

        internal static B4Pack SupplyAtRoll(int roll)
        {
            if ((uint)roll >= SupplyWeightTotal) throw new ArgumentOutOfRangeException(nameof(roll));
            foreach (var entry in SupplyWeights)
            {
                if (roll < entry.Weight) return entry.Pack;
                roll -= entry.Weight;
            }
            throw new ArgumentOutOfRangeException(nameof(roll));
        }

        internal void SetSupplyFixture(params B4Pack[] sequence)
        {
            supplyFixture.Clear();
            foreach (var pack in sequence) supplyFixture.Enqueue((pack, B4HeroVariant.None));
            AdvanceSupplyPreview();
        }

        internal void SetVariantSupplyFixture(params (B4Pack Pack, B4HeroVariant Variant)[] sequence)
        {
            supplyFixture.Clear();
            foreach (var pack in sequence) supplyFixture.Enqueue(pack);
            AdvanceSupplyPreview();
        }

        internal void SetVariantTrialFixture(int firstWave, B4HeroVariant variant, B4Pack supportPack)
        {
            Wave = CompletedWaves = firstWave - 1;
            StorePack(supportPack, -SupplyFlightTime);
            nextSupply = 1;
            SetVariantSupplyFixture((B4Pack.BasicHero, variant), (B4Pack.Pebble, B4HeroVariant.None));
        }

        internal static B4HeroVariant HeroVariantAtRoll(Role role, int roll) => (role, roll < 20) switch
        {
            (Role.Fox, true) => B4HeroVariant.Giant,
            (Role.Rabbit, true) => B4HeroVariant.Tiny,
            _ => B4HeroVariant.None
        };

        private void SetSupplyPreview(B4Pack pack, B4HeroVariant? fixtureVariant = null)
        {
            supplyPreview = pack;
            supplyHero = null;
            if (!IsHeroPoolPack(pack)) return;
            var role = fixtureVariant switch
            {
                B4HeroVariant.Giant => Role.Fox,
                B4HeroVariant.Tiny => Role.Rabbit,
                _ => B4Preparation.DrawHero(pack switch
                {
                    B4Pack.BasicHero => B4Preparation.BasicSingleOffer,
                    B4Pack.UpgradeHero => B4Preparation.UpgradeSingleOffer,
                    _ => B4Preparation.PatrolOffer
                }, heroSupplyRandom)
            };
            supplyHero = (role, fixtureVariant ?? HeroVariantAtRoll(role, heroSupplyRandom.Next(100)));
        }

        private void AdvanceSupplyPreview()
        {
            if (supplyFixture.Count > 0)
            {
                var next = supplyFixture.Dequeue();
                SetSupplyPreview(next.Pack, next.Variant);
            }
            else SetSupplyPreview(SupplyAtRoll(random.Next(SupplyWeightTotal)));
        }

        private void GrantSupply()
        {
            var pack = NextSupplyPack;
            int slot = StorePack(pack, nextSupply);
            if (slot < 0)
            {
                lastFullDraw = nextSupply;
                return;
            }
            packHeroes[slot] = supplyHero;
            if (PreviewHasClasp && packs[slot] is B4Pack.Earth or B4Pack.Fire or B4Pack.Wind or B4Pack.Cyclone)
            {
                claspSlots[slot] = true;
                PreviewHasClasp = false;
            }
            if (nextSupply <= SupplyInterval && talents.Has(B4Talent.PurchaseSupply) && talents.PaidPacks >= 3)
                StorePack(B4Pack.Pebble, nextSupply);
            swappedPreview = null;
            AdvanceSupplyPreview();
        }

        private int StorePack(B4Pack pack, double arrival)
        {
            int mergeSlot = FindMergeSlot(pack);
            if (mergeSlot >= 0)
            {
                packs[mergeSlot] = UpgradePack(pack);
                mergedPacks[mergeSlot] = true;
                packArrival[mergeSlot] = arrival;
                return mergeSlot;
            }

            int slot = Array.IndexOf(packs, null, 0, StorageCapacity);
            if (slot < 0) return -1;
            packs[slot] = pack;
            mergedPacks[slot] = false;
            packArrival[slot] = arrival;
            packOrder[slot] = ++storedPackCount;
            PackCount++;
            return slot;
        }

        private int FindMergeSlot(B4Pack pack)
        {
            if (!UpgradePack(pack).HasValue) return -1;
            return Array.IndexOf(packs, (B4Pack?)pack, 0, StorageCapacity);
        }

        public void Step(float dt)
        {
            if (Paused) return;
            if (BeaconHealthVisible) BeaconHitAge += dt;
            for (int i = defeatedFlashes.Count - 1; i >= 0; i--)
            {
                var unit = defeatedFlashes[i];
                unit.HitFlash = Math.Max(0, unit.HitFlash - dt);
                unit.DefeatAge += dt;
                if (IsPatrolHero(unit.Role) ? unit.DefeatAge >= .57f : unit.HitFlash <= 0) defeatedFlashes.RemoveAt(i);
            }
            for (int i = cues.Count - 1; i >= 0; i--)
            {
                cues[i].Age += dt;
                if (cues[i].Age >= 1.25f) cues.RemoveAt(i);
            }
            if (State == BattleState.Opening)
            {
                AdvanceDrops(dt);
                if (drops.Count == 0)
                {
                    State = BattleState.Active;
                    StartWave();
                }
                return;
            }
            if (State != BattleState.Active)
            {
                foreach (var unit in units) unit.HitFlash = Math.Max(0, unit.HitFlash - dt);
                AdvancePackSpells(dt, resolve: false);
                return;
            }
            AdvanceDrops(dt);

            if (remaining > 0)
            {
                nextSpawn -= dt;
                if (nextSpawn <= 0) Spawn();
            }
            else if (!units.Exists(unit => !unit.Allied && unit.Health > 0))
            {
                NextWave -= dt;
                if (NextWave <= 0 && Wave < WaveCount) StartWave();
            }

            int existingShots = shots.Count;
            AdvancePackSpells(dt, resolve: true);
            foreach (var unit in units)
                if (unit.Health > 0) UpdateUnit(unit, dt);
            // Render a newly released projectile at its weapon for one complete step.
            for (int i = existingShots - 1; i >= 0; i--)
            {
                var shot = shots[i];
                if (AdvanceShot(shot, dt)) shots.RemoveAt(i);
            }
            units.RemoveAll(unit => unit.Health <= 0);
            FinishTideImprint();
            if (Wave > CompletedWaves && remaining == 0 && !units.Exists(unit => !unit.Allied))
            {
                CompletedWaves = Wave;
                RecordRelicWaveClear();
            }
            if (BeaconHealth == 0) State = BattleState.Defeat;
            else if (CompletedWaves == WaveCount)
                State = BattleState.Victory;
            double previousCombatTime = CombatTime;
            CombatTime += dt;
            frostFields.RemoveAll(field => field.End <= CombatTime);
            mudPatches.RemoveAll(patch => patch.End <= CombatTime);
            for (int i = rubble.Count - 1; i >= 0; i--)
                if (rubble[i].End <= CombatTime) rubble.RemoveAt(i);
            if (State != BattleState.Active)
            {
                drops.Clear();
                shots.RemoveAll(shot => shot.Kind is ShotKind.ThornNeedle or ShotKind.PodSeed or ShotKind.MudClod);
                mudPatches.Clear();
                foreach (var unit in units)
                {
                    unit.BurnTicksLeft = 0;
                    unit.Stun = 0;
                }
                return;
            }
            while (CombatTime >= nextSupply)
            {
                GrantSupply();
                nextSupply += SupplyInterval;
            }
            EmitSupplyArrivalSounds(previousCombatTime);
        }

        private void StartWave()
        {
            Wave++;
            StartRelicWave();
            vineGuardUsed = false;
            if (Wave >= 2 && Wave <= 5 && talents.Has(B4Talent.WaveRepair) && BeaconHealth < BeaconLimit)
            {
                BeaconHealth = Math.Min(BeaconLimit, BeaconHealth + 4);
                BeaconHealthBeforeHit = BeaconHealth;
                BeaconHitAge = 0;
            }
            wavePlan = B4CampaignWaves.Get(Stage, Wave);
            remaining = wavePlan.Total;
            spawned = flankSpawned = 0;
            NextWave = wavePlan.Rest;
            Spawn();
        }

        private void Spawn()
        {
            int rotation = (Wave - 1) * 2;
            int lane = Stage >= 3 ? (spawned / 2) * 3 + (spawned % 2) * 4 : spawned * 3;
            Role role = wavePlan.RoleAt(spawned);
            int index = (lane + rotation) % Entries.Length;
            if (wavePlan.FlankGroups && spawned < wavePlan.SmallCount)
            {
                // Send three small monsters from the same flank, then switch sides.
                bool left = (spawned / 3 + Stage + Wave) % 2 == 0;
                bool firstEntry = spawned % 2 == 0;
                index = left ? (firstEntry ? 3 : 7) : (firstEntry ? 1 : 5);
            }
            else if (role == Role.RootGnawer)
                index = (Wave + flankSpawned++) % 2 == 0 ? 1 : 3;
            else if (spawned >= wavePlan.SmallCount && role != Role.RootKing)
            {
                int firstEliteEntry = (rotation + Stage - 1 + (Wave == 7 ? 3 : 0)) % Entries.Length;
                index = spawned == wavePlan.SmallCount ? firstEliteEntry : OppositeEntries[firstEliteEntry];
            }
            SpawnMonster(role, Entries[index]);
            remaining--;
            spawned++;
            if (remaining == 0) return;
            Role next = wavePlan.RoleAt(spawned);
            if (next == Role.RootKing)
                nextSpawn = wavePlan.BossDelay;
            else if (spawned >= wavePlan.SmallCount)
                nextSpawn = wavePlan.EliteDelay;
            else
                nextSpawn = Stage >= 3 && spawned % 2 == 1 ? wavePlan.Interval * .75f : wavePlan.Interval;
        }

        internal B4Unit SpawnMonster(Role role, Vector2 position)
        {
            int health = role switch
            {
                Role.RootKing => 142, Role.BarkBeetle => 121, Role.PlowBeast => 36,
                Role.ThornWasp => 37, Role.Frog or Role.RootGnawer => 26, Role.Mushroom => 31,
                Role.PodBug => 24, Role.BellBloom or Role.MudSnail or Role.BurstPod => 28,
                Role.Sprout when Stage == 1 && Wave >= 6 => 29, _ => 23
            };
            var monster = new B4Unit(role, position, monsterBalance.ScaleHealth(Stage, role, health + WaveIntensity * 4));
            units.Add(monster);
            return monster;
        }

        private void UpdateUnit(B4Unit unit, float dt)
        {
            unit.Cooldown = Math.Max(0, unit.Cooldown - dt);
            unit.HitFlash = Math.Max(0, unit.HitFlash - dt);
            unit.HitReaction = Math.Max(0, unit.HitReaction - dt);
            unit.SkillCooldown = Math.Max(0, unit.SkillCooldown - dt);
            unit.MotionTime += dt;
            unit.Moving = false;
            AdvanceBurn(unit, dt);
            if (unit.Health <= 0) return;
            bool stunned = unit.Stun > 0;
            unit.Stun = Math.Max(0, unit.Stun - dt);
            bool interrupted = AdvanceKnockback(unit, dt) || stunned;
            if (AdvancePatrolSkill(unit, dt, interrupted) || interrupted) return;
            if (unit.GuardTime > 0)
            {
                unit.GuardTime = Math.Max(0, unit.GuardTime - dt);
                if (unit.GuardTime <= 0) StartRecovery(unit, .20f, true);
                return;
            }
            if (unit.Recovery > 0)
            {
                unit.Recovery -= dt;
                return;
            }
            if (unit.Windup > 0)
            {
                unit.Windup -= dt;
                if (unit.Windup <= 0) Release(unit);
                return;
            }

            if (unit.Allied)
            {
                if (TryStartSkill(unit)) return;
                var target = FindOpponent(unit, 165);
                if (target != null)
                {
                    AimOrMove(unit, target, target.Position, BasicRange(unit), dt);
                    return;
                }
                var post = unit.RallyPoint;
                if (Vector2.DistanceSquared(unit.Position, post) > 12f * 12f) Move(unit, post, 27, dt);
                return;
            }

            var opponent = unit.Role == Role.RootGnawer ? null :
                FindOpponent(unit, unit.Role == Role.PodBug ? PodReach : MonsterAggroRadius);
            if (TryStartMonsterSkill(unit, opponent)) return;
            if (unit.Role == Role.ThornWasp &&
                (opponent == null || !InRange(unit, opponent, 27)) && FindNeedleTarget(unit) != null) return;
            if (unit.Role == Role.PodBug && opponent != null && !InRange(unit, opponent, MonsterReach(unit))) return;
            if (unit.Role == Role.BellBloom && FollowSmallMonster(unit, dt)) return;
            AimOrMove(unit, opponent, opponent?.Position ?? Beacon, MonsterReach(unit) + (opponent == null ? 1 : 0), dt);
        }

        private void AimOrMove(B4Unit unit, B4Unit target, Vector2 goal, float range, float dt)
        {
            var delta = goal - unit.Position;
            if (Math.Abs(delta.X) > 1) unit.Facing = delta.X < 0 ? -1 : 1;
            if (delta.LengthSquared() > range * range)
            {
                Move(unit, goal, unit.Allied ? 48 : MonsterSpeed(unit) + WaveIntensity + StageSpeed, dt);
                return;
            }
            if (unit.Cooldown > 0) return;
            unit.Target = target;
            unit.CastingSkill = false;
            unit.Windup = unit.WindupLength = unit.Role switch
            {
                Role.Frog => .35f, Role.BarkBeetle => .41f, Role.RootKing => .52f,
                Role.PlowBeast => .37f, Role.ThornWasp => .31f,
                Role.RootGnawer => .48f,
                Role.Owl or Role.Rabbit or Role.Sheep or Role.MouseWizard => .27f,
                Role.CatAssassin => .18f,
                _ => .24f
            };
        }

        private void Move(B4Unit unit, Vector2 goal, float speed, float dt)
        {
            if (unit.Allied)
            {
                speed *= unit.MoveScale;
                if (InMonsterMud(unit.Position)) speed *= MudSpeedScale;
            }
            else
            {
                if (InWaterSpell(unit) || InFrostField(unit.Position)) speed *= ControlZoneSpeed;
                else if (InRubble(unit.Position)) speed *= .75f;
            }
            var delta = goal - unit.Position;
            float length = delta.Length();
            if (length <= .1f) return;
            var motion = delta / length;
            foreach (var other in units)
            {
                if (other == unit || other.Allied != unit.Allied) continue;
                var away = unit.Position - other.Position;
                float near = away.Length();
                if (near > .1f && near < 15) motion += away / near * ((15 - near) / 23f);
            }
            unit.Position += motion * Math.Min(length, speed * dt);
            if (Math.Abs(motion.X) > .15f) unit.Facing = motion.X < 0 ? -1 : 1;
            unit.Moving = true;
        }

        private B4Unit FindOpponent(B4Unit unit, float radius)
        {
            B4Unit best = null;
            float distance = radius * radius;
            foreach (var other in units)
            {
                if (other.Allied == unit.Allied || other.Health <= 0) continue;
                float candidate = Vector2.DistanceSquared(unit.Position, other.Position);
                if (candidate > distance || (candidate == distance && best != null)) continue;
                distance = candidate;
                best = other;
            }
            return best;
        }

        private B4Unit FindHealTarget(B4Unit healer)
        {
            B4Unit best = null;
            float ratio = PartyHealThreshold;
            foreach (var unit in units)
            {
                if (unit == healer || !unit.Allied || unit.Health <= 0 || Vector2.DistanceSquared(healer.Position, unit.Position) > 96 * 96) continue;
                float current = (float)unit.Health / unit.Maximum;
                if (current >= ratio) continue;
                best = unit;
                ratio = current;
            }
            return best;
        }

        private void Release(B4Unit unit)
        {
            var target = unit.Target;
            unit.Target = null;
            if (unit.CastingSkill)
            {
                unit.CastingSkill = false;
                if (unit.Allied) ReleaseSkill(unit, target);
                else ReleaseMonsterSkill(unit, target);
                return;
            }
            if (!unit.Allied)
            {
                // A hero can enter the circle after the monster starts winding up on the core.
                float aggro = unit.Role == Role.PodBug ? PodReach : MonsterAggroRadius;
                if (target == null && unit.Role != Role.RootGnawer && FindOpponent(unit, aggro) != null) return;
                unit.Cooldown = unit.Role == Role.RootGnawer ? 1.16f : .88f;
                StartRecovery(unit, unit.Role == Role.RootKing ? .48f : .28f, false);
                int hit = unit.Role switch
                {
                    Role.RootKing => 13, Role.BarkBeetle => 10, Role.PlowBeast => 9,
                    Role.Frog or Role.Mushroom => 8, Role.RootGnawer => 4, _ => 6
                };
                if (target != null)
                {
                    if (InRange(unit, target, MonsterReach(unit) + 8)) Hurt(target, monsterBalance.ScaleAttack(Stage, unit.Role, hit + WaveIntensity));
                }
                else if (Vector2.DistanceSquared(unit.Position, Beacon) < MathF.Pow(MonsterReach(unit) + 7, 2))
                {
                    if (DamageBeacon(monsterBalance.ScaleAttack(Stage, unit.Role, hit - 1)))
                    {
                        cues.Add(new B4Cue(CueKind.BeaconHit, unit.Position, Beacon, unit.Facing));
                        if (unit.Role == Role.RootGnawer)
                            cues.Add(new B4Cue(CueKind.GnawContact, unit.Position, Beacon, unit.Facing));
                    }
                }
                return;
            }

            int index = (int)unit.Role;
            unit.Cooldown = CooldownTime[index];
            StartRecovery(unit, RecoveryTime[index], false);
            if (target != null && target.Health > 0) Face(unit, target.Position);
            var weapon = unit.WeaponPoint(B4Pose.AttackRelease);
            if (IsMeleeHero(unit.Role))
            {
                var kind = unit.Role == Role.Fox ? CueKind.Shield : CueKind.Slash;
                var direction = Direction(unit.Position, target?.Position ?? unit.Position, new Vector2(unit.Facing, 0));
                cues.Add(new B4Cue(kind, weapon, weapon + direction, unit.Facing, role: unit.Role));
                if (unit.Role == Role.Badger) EmitSound(B4Sound.SwordSwing, weapon.X);
                if (!InRange(unit, target, BasicRange(unit) + 12)) return;
                bool guarded = HurtWithHeroBasic(unit, target, Damage[index]);
                if (unit.Role == Role.Fox) EmitSound(B4Sound.ShieldBash, target.Position.X);
                if (!guarded)
                {
                    var contact = unit.Role == Role.Fox ? CueKind.ShieldContact : CueKind.SwordContact;
                    cues.Add(new B4Cue(contact, weapon, target.Position - new Vector2(0, 7), unit.Facing,
                        role: unit.Role, variant: unit.Variant));
                    if (unit.Role == Role.Badger) EmitSound(B4Sound.SwordHit, target.Position.X);
                }
                if (target.Health > 0 && unit.Role != Role.CatAssassin) target.Position += new Vector2(unit.Facing * 3, 0);
            }
            else if (InRange(unit, target, Range[index] + 12))
            {
                var shot = new B4Shot(unit.Role, target, weapon, Damage[index], unit);
                shots.Add(shot);
                AddShotRelease(unit, shot.Origin, shot.Aim, false);
            }
        }

        private static bool InRange(B4Unit unit, B4Unit target, float range) =>
            target != null && target.Health > 0 && Vector2.DistanceSquared(unit.Position, target.Position) <= range * range;

        internal bool DamageBeacon(int damage)
        {
            if (damage <= 0 || BeaconHealth == 0) return false;
            if (!vineGuardUsed && talents.Has(B4Talent.VineGuard) &&
                units.Exists(unit => unit.Role == Role.Fox && unit.Health > 0 && unit.GuardTime > 0))
            {
                vineGuardUsed = true;
                damage = Math.Max(0, damage - 6);
            }
            if (damage == 0) return false;
            BeaconHealthBeforeHit = BeaconHealth;
            BeaconHealth = Math.Max(0, BeaconHealth - damage);
            BeaconHitAge = 0;
            EmitSound(B4Sound.BeaconImpact, Beacon.X);
            return true;
        }

        // A monster shield already emits its own contact feedback.
        internal bool Hurt(B4Unit unit, int damage, bool finishSmall = false)
        {
            if (unit.Health <= 0 || damage <= 0) return false;
            bool finishingHit = finishSmall && IsSmallMonster(unit.Role);
            var guard = finishingHit ? null : FindMonsterGuard(unit);
            if (!finishingHit && (unit.GuardTime > 0 || guard != null))
            {
                damage = B4Damage.Guarded(damage);
                if (guard != null)
                {
                    var position = MonsterShieldPoint(guard);
                    cues.Add(new B4Cue(CueKind.MonsterGuardBlock, position, position, guard.Facing));
                }
                else
                {
                    var position = unit.WeaponPoint(B4Pose.SkillHold);
                    cues.Add(new B4Cue(CueKind.GuardBlock, unit.Position, position, unit.Facing, variant: unit.Variant));
                    if (unit.Role == Role.Fox) EmitSound(B4Sound.ShieldBlock, position.X);
                }
            }
            if (unit.PatrolShield > 0)
            {
                int absorbed = Math.Min(unit.PatrolShield, damage);
                unit.PatrolShield -= absorbed;
                damage -= absorbed;
                var shield = unit.WeaponPoint(B4Pose.SkillHold);
                cues.Add(new B4Cue(CueKind.KnightBlock, unit.Position, shield, unit.Facing));
            }
            damage = AbsorbReserveHit(unit, damage);
            if (finishingHit) damage = Math.Max(damage, unit.Health);
            if (damage == 0) return guard != null;
            if (unit.GuardTime <= 0 && guard == null)
            {
                unit.HitReaction = .17f;
            }
            unit.Health = Math.Max(0, unit.Health - damage);
            unit.HitFlash = B4Unit.HitFlashDuration;
            if (unit.Health == 0)
            {
                unit.Moving = false;
                defeatedFlashes.Add(unit);
            }
            return guard != null;
        }
    }
}
