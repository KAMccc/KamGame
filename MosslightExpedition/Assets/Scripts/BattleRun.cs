using System;
using System.Collections.Generic;

namespace Mosslight
{
    public enum RunPhase { Briefing, Fighting, Victory, Defeat }
    public enum Role { Guard, Ranger, Spark, Medic, Monk, Duelist, Bannerman }
    public enum Enemy { Grub, Spitter, Brute, Warden, Wardkeeper, Turtle, Mote, Worm }
    public enum Upgrade { Plating, Rations, Signal }

    public readonly struct Point
    {
        public float X { get; }
        public float Y { get; }

        public Point(float x, float y)
        {
            X = x;
            Y = y;
        }

        public float DistanceSquared(Point other)
        {
            float x = X - other.X;
            float y = Y - other.Y;
            return x * x + y * y;
        }
    }

    public sealed class Fighter
    {
        public bool IsAlly { get; }
        public int Kind { get; }
        public float MaxHealth { get; }
        public float Health { get; internal set; }
        public Point Position { get; internal set; }
        public Point PreviousPosition { get; internal set; }
        public float WalkTilt { get; internal set; }
        public float PreviousWalkTilt { get; internal set; }
        public float X => Position.X;
        public float Y => Position.Y;
        public bool Alive => Health > 0;
        public bool FacingRight { get; internal set; }
        public bool TargetsBeacon { get; }
        public bool AttacksInMelee => IsAlly ? (Role)Kind is Role.Guard or Role.Monk or Role.Duelist or Role.Bannerman :
            (Enemy)Kind is Enemy.Grub or Enemy.Brute or Enemy.Warden or Enemy.Turtle or Enemy.Worm;
        public float ShieldHealth { get; internal set; }
        public Fighter ShieldSource { get; internal set; }
        public float LastAttackAt { get; internal set; } = -1000;
        internal bool LastAttackFacesRight { get; set; }
        internal float LastHealAt { get; set; } = -1000;
        public float LastHurtAt { get; internal set; } = -1000;
        internal float LastImmediateHurtAt { get; set; } = -1000;
        internal int WardRevision { get; set; }
        internal float Power { get; }
        internal float Range { get; }
        internal float Speed { get; }
        internal float Recovery { get; }
        internal float Cooldown { get; set; }
        internal float MotionPhase { get; }
        internal Point RallyPoint { get; }
        internal Fighter Target { get; set; }
        internal SupplyPod PodTarget { get; set; }
        internal bool InReach { get; set; }
        internal float NextWardAt { get; set; }
        internal int BellStrikes { get; set; }
        internal float SlowedUntil { get; set; }
        internal float SlowVisibleAt { get; set; }
        internal float RecruitHasteUntil { get; set; }
        internal float ArmorWeakenedUntil { get; set; }
        internal float WardSuppressedUntil { get; set; }
        internal float WardDisruptionReadyAt { get; set; }
        internal float BodyRadius => IsAlly ? (Kind == (int)Role.Bannerman ? 17 : 12) : (Enemy)Kind switch
        {
            Enemy.Warden => 24,
            Enemy.Turtle => 20,
            Enemy.Brute or Enemy.Wardkeeper => 17,
            _ => 11,
        };

        internal Fighter(bool ally, int kind, float health, float power, float range,
            float speed, float recovery, Point position, int sequence, bool targetsBeacon = false)
        {
            IsAlly = ally;
            TargetsBeacon = targetsBeacon;
            Kind = kind;
            MaxHealth = Health = health;
            Power = power;
            Range = range;
            Speed = speed;
            Recovery = recovery;
            Position = PreviousPosition = position;
            FacingRight = position.Y >= BattleRun.TowerPosition.Y;
            Cooldown = 0.22f;
            MotionPhase = sequence * 2.399963f;
            var tower = BattleRun.TowerPosition;
            float angle = (float)Math.Atan2((position.Y - tower.Y) * 1.35f, position.X - tower.X)
                + 0.22f * (float)Math.Sin(MotionPhase);
            float radius = ally && kind == (int)Role.Guard ? 109 : ally && kind == (int)Role.Medic ? 66 : 88;
            RallyPoint = new Point(tower.X + radius * (float)Math.Cos(angle), tower.Y + radius * 0.72f * (float)Math.Sin(angle));
        }
    }

    public sealed class SupplyPod
    {
        public const float MaxHealth = 23;
        public Point Position { get; }
        public float X => Position.X;
        public float Y => Position.Y;
        public Role Role { get; }
        public float LaunchAt { get; }
        public float LandAt { get; }
        public float ExpiresAt { get; }
        public bool IsDrop => DropOrigin.HasValue;
        internal Point? DropOrigin { get; }
        internal int FlightOrder { get; }
        public PackKind? PurchasedPack { get; }
        public float Health { get; internal set; } = MaxHealth;
        internal bool AvailableAt(float time) => Health > 0 && time >= LandAt && time < ExpiresAt;

        internal SupplyPod(Point position, Role role, float launchAt, float landAt, float expiresAt, int flightOrder,
            PackKind? purchasedPack = null, Point? dropOrigin = null)
        {
            Position = position;
            Role = role;
            LaunchAt = launchAt;
            LandAt = landAt;
            ExpiresAt = expiresAt;
            FlightOrder = flightOrder;
            DropOrigin = dropOrigin;
            PurchasedPack = purchasedPack;
        }
    }

    public enum ImpactKind { AllyHit, Arrow, Ember, EnemyHit, Heal, Recruit, TowerHit, Arrival, Dissolve, CursorHit, WardBlock,
        Spore, WardBolt, Tincture }

    public readonly struct Impact
    {
        public Point From { get; }
        public Point To { get; }
        public float Time { get; }
        public ImpactKind Kind { get; }
        public int Amount { get; }
        internal Fighter Target { get; }
        internal Fighter Emitter { get; }
        internal bool FacesRight { get; }
        internal float ArrivesAt { get; }
        internal bool BreaksWard { get; }

        internal Impact(Point from, Point to, float time, ImpactKind kind, int amount,
            Fighter target = null, float flightSeconds = 0, bool breaksWard = false, Fighter emitter = null)
        {
            From = from;
            To = to;
            Time = time;
            Kind = kind;
            Amount = amount;
            Target = target;
            Emitter = emitter;
            FacesRight = emitter?.FacingRight ?? true;
            ArrivesAt = time + flightSeconds;
            BreaksWard = breaksWard;
        }
    }

    public sealed partial class BattleRun
    {
        public const float ArenaWidth = 920;
        public const float ArenaHeight = 500;
        public static int StageCount => Stages.Count;
        internal const float DropEndInset = 100;
        internal const float DropSideInset = 55;
        public const float TowerRadius = 29;
        private const float BaseCursorRadius = 27;
        private const float OpeningDropInterval = 0.18f;
        private const float FirstPackLanding = 0.55f;
        private const float BaseCursorPulseInterval = 0.65f;
        private const float CursorClickInterval = 0.20f;
        private const float BaseCursorDamage = 5;
        internal const float WardStrength = 54;
        private const float WardRadius = 120;
        private const float WardReach = 146;
        private const float WardInterval = 3.4f;
        private const float BannerRadius = 118;
        public static readonly Point TowerPosition = new Point(460, 250);

        private static readonly (float Health, float Damage)[] WavePressure =
        {
            (1, 1), (1.10f, 1.04f), (1.28f, 1.12f), (1.64f, 1.25f), (2.05f, 1.40f), (2.20f, 1.46f),
        };

        private static readonly Point[] DropPositions =
        {
            new Point(250, 214), new Point(650, 315), new Point(640, 174), new Point(395, 132),
            new Point(420, 365), new Point(278, 320), new Point(735, 258), new Point(545, 381),
            new Point(334, 170), new Point(550, 129), new Point(170, 261), new Point(755, 350),
            new Point(472, 104),
        };
        private static readonly Role[] SupplyRoles = { Role.Ranger, Role.Spark, Role.Medic, Role.Guard };

        private readonly List<Fighter> units = new List<Fighter>(20);
        private readonly List<SupplyPod> pods = new List<SupplyPod>(12);
        private readonly List<Impact> impacts = new List<Impact>(24);
        private readonly List<SupplyPod> opening = new List<SupplyPod>(12);
        private readonly List<Fighter> cursorTargets = new List<Fighter>(20);
        private readonly Random random;
        private bool towerIntercepted;
        private bool towerRescued;
        private bool firstTurtleDefeated;
        private int lastDoubleHitWave;
        private int nextArrival;
        private int nextOpening;
        private int nextSupply;
        private int plating;
        private int rations;
        private int signal;
        private int nextUnit;
        private int nextPodFlight;
        private float nextCursorPulseAt;
        private float nextCursorClickAt;
        private float nextSupplyAt;
        private int earnedMastery;
        private int lightKills;
        private int bruteKills;
        private bool bossCalledReinforcements;
        private float bossReinforcementsAt;
        private TalentBonuses bonuses;

        public RunPhase Phase { get; private set; }
        public float Elapsed { get; private set; }
        public float TowerHealth { get; private set; }
        public float MaxTowerHealth { get; private set; }
        public float TowerShield { get; private set; }
        public int TotalKills { get; private set; }
        public int PodsOpened { get; private set; }
        public int FieldDropsOpened { get; private set; }
        public int Attempt { get; private set; } = 1;
        public int Wave { get; private set; }
        public BattleStage Stage { get; private set; }
        public StageDefinition Encounter => Stages[(int)Stage];
        public bool IsFinalStage => (int)Stage == StageCount - 1;
        public bool BossReinforcementsPending => !float.IsPositiveInfinity(bossReinforcementsAt);
        public int WaveCount => Encounter.WaveCount;
        public float DeploymentDuration { get; private set; }
        public bool IsDeploying => Elapsed < DeploymentDuration;
        public float CursorRadius => BaseCursorRadius * (1 + bonuses.CursorRadiusPercent / 100f);
        public bool RewardAvailable { get; private set; }
        public int MasteryReward { get; private set; }
        public int GoldIncome { get; private set; }
        public TalentProgress Talents { get; }
        public Upgrade? SelectedUpgrade { get; private set; }
        public IReadOnlyList<Fighter> Units => units;
        public IReadOnlyList<SupplyPod> Pods => pods;
        public IReadOnlyList<Impact> Impacts => impacts;

        public BattleRun(TalentProgress talents = null, Random random = null)
        {
            Talents = talents ?? new TalentProgress();
            this.random = random ?? new Random();
            Stage = Talents.RecommendedStage;
            ResetArena();
        }

        public float SecondsUntilArrival(int gate) => SecondsUntilArrival(gate, out _);

        public float SecondsUntilArrival(int gate, out bool beaconThreat)
        {
            beaconThreat = false;
            float reinforcementAt = float.PositiveInfinity;
            if (BossReinforcementsPending)
                foreach (var group in Encounter.Reinforcements)
                    if (group.Gate == gate) reinforcementAt = bossReinforcementsAt;
            var schedule = Encounter.Arrivals;
            for (int i = nextArrival; i < schedule.Length; i++)
            {
                var arrival = schedule[i];
                if (arrival.Gate != gate) continue;
                float at = DeploymentDuration + arrival.At;
                if (reinforcementAt < at) break;
                foreach (var enemy in arrival.Enemies)
                    beaconThreat |= IsBeaconThreat(enemy, arrival.Number, gate);
                return Math.Max(0, at - Elapsed);
            }
            return Math.Max(0, reinforcementAt - Elapsed);
        }

        public bool TryBuyPack(PackKind kind) => Phase == RunPhase.Briefing && Talents.TryOrder(kind);

        public bool TrySelectStage(BattleStage stage)
        {
            if (Phase != RunPhase.Briefing || !Talents.IsStageUnlocked(stage)) return false;
            Stage = stage;
            return true;
        }

        public bool TryRefundPacks() => Phase == RunPhase.Briefing && Talents.RefundOrder();

        public bool TryLearnTalent(TalentId id)
        {
            if (Phase == RunPhase.Fighting || !Talents.TryBuy(id)) return false;
            if (Phase == RunPhase.Briefing) PrepareBonuses();
            return true;
        }

        public bool TryStart()
        {
            if (Phase != RunPhase.Briefing) return false;
            PrepareBonuses();
            RewardAvailable = false;
            SelectedUpgrade = null;
            Phase = RunPhase.Fighting;
            if (Talents.IsOwned(TalentId.OpeningShield)) TowerShield = MaxTowerHealth * 0.08f;
            foreach (var kind in Talents.Order)
            {
                var offer = PackOffer.All[(int)kind];
                ScheduleOpening(offer.ArtRole, kind);
            }
            for (int i = 0; i < bonuses.OpeningGuardPacks; i++)
                ScheduleOpening(Role.Guard, null);
            Talents.ConsumeOrder();
            DeploymentDuration = opening.Count == 0 ? 0 : opening[opening.Count - 1].LandAt;
            nextSupplyAt = bonuses.SupplyInterval > 0 ? DeploymentDuration + bonuses.SupplyInterval : float.PositiveInfinity;
            DeliverSupply();
            return true;
        }

        private void ScheduleOpening(Role artRole, PackKind? purchase)
        {
            int order = opening.Count;
            float landAt = order * OpeningDropInterval + FirstPackLanding;
            float flight = PackFlightDuration(order);
            opening.Add(new SupplyPod(DropPositions[order], artRole, landAt - flight, landAt, landAt + 19, nextPodFlight++, purchase));
        }

        // Variation is shorter than the launch interval, so the delivery order stays stable.
        private static float PackFlightDuration(int order) => (order % 3) switch
        {
            0 => FirstPackLanding,
            1 => 0.42f,
            _ => 0.50f,
        };

        public bool TryChooseUpgrade(Upgrade upgrade)
        {
            if (!RewardAvailable || SelectedUpgrade.HasValue) return false;
            switch (upgrade)
            {
                case Upgrade.Plating: plating++; break;
                case Upgrade.Rations: rations++; break;
                case Upgrade.Signal when signal < 3: signal++; Talents.CreditGold(1); break;
                default: return false;
            }
            SelectedUpgrade = upgrade;
            RewardAvailable = false;
            if (Phase == RunPhase.Briefing) PrepareBonuses();
            return true;
        }

        public bool IsUpgradeAvailable(Upgrade upgrade) => RewardAvailable && (upgrade != Upgrade.Signal || signal < 3);

        public bool TryAdvanceStage()
        {
            if (Phase != RunPhase.Victory || IsFinalStage) return false;
            bool upgradeAvailable = RewardAvailable;
            Stage = (BattleStage)((int)Stage + 1);
            Attempt++;
            ResetArena();
            RewardAvailable = upgradeAvailable;
            return true;
        }

        public bool TryContinueFromSettlement() =>
            Phase == RunPhase.Victory && !IsFinalStage ? TryAdvanceStage() : Restart(carryUnclaimedUpgrade: true);

        public bool TryRestart() => Restart(carryUnclaimedUpgrade: false);

        private bool Restart(bool carryUnclaimedUpgrade)
        {
            if (Phase != RunPhase.Victory && Phase != RunPhase.Defeat) return false;
            if (RewardAvailable && !carryUnclaimedUpgrade) return false;
            bool upgradeAvailable = RewardAvailable;
            Attempt++;
            ResetArena();
            RewardAvailable = upgradeAvailable;
            return true;
        }

        private void ResetArena()
        {
            Phase = RunPhase.Briefing;
            Elapsed = 0;
            PrepareBonuses();
            TotalKills = PodsOpened = FieldDropsOpened = 0;
            MasteryReward = earnedMastery = GoldIncome = lightKills = bruteKills = 0;
            Wave = nextArrival = nextOpening = nextSupply = nextUnit = nextPodFlight = 0;
            DeploymentDuration = 0;
            nextSupplyAt = float.PositiveInfinity;
            nextCursorClickAt = 0;
            bossCalledReinforcements = towerIntercepted = towerRescued = firstTurtleDefeated = false;
            lastDoubleHitWave = -1;
            TowerShield = 0;
            cursorTargets.Clear();
            bossReinforcementsAt = float.PositiveInfinity;
            units.Clear();
            pods.Clear();
            opening.Clear();
            impacts.Clear();
            rangedContacts.Clear();
            unitCues.Clear();
            RewardAvailable = false;
            SelectedUpgrade = null;
        }

        private void PrepareBonuses()
        {
            bonuses = new TalentBonuses(Talents);
            MaxTowerHealth = 220 + 28 * plating + (float)Math.Round(220 * bonuses.TowerHealthPercent / 100.0);
            TowerHealth = MaxTowerHealth;
            nextCursorPulseAt = CursorPulseInterval;
        }

        private float CursorPulseInterval => BaseCursorPulseInterval * (1 - bonuses.CursorIntervalPercent / 100f);

        public int Sweep(float fromX, float fromY, float toX, float toY)
        {
            if (Phase != RunPhase.Fighting) return 0;
            float dx = toX - fromX;
            float dy = toY - fromY;
            float lengthSquared = dx * dx + dy * dy;
            if (!(lengthSquared >= 4)) return 0;
            int opened = 0;
            for (int i = pods.Count - 1; i >= 0; i--)
            {
                var pod = pods[i];
                if (!pod.AvailableAt(Elapsed)) continue;
                float along = ((pod.X - fromX) * dx + (pod.Y - fromY) * dy) / lengthSquared;
                along = Math.Max(0, Math.Min(1, along));
                var closest = new Point(fromX + dx * along, fromY + dy * along);
                if (closest.DistanceSquared(pod.Position) > 25 * 25) continue;
                OpenPod(i);
                opened++;
            }
            return opened;
        }

        public bool ClickCursor(Point point)
        {
            if (Phase != RunPhase.Fighting || Elapsed < nextCursorClickAt || !InArena(point)) return false;
            nextCursorClickAt = Elapsed + CursorClickInterval;
            PulseCursor(point, manual: true);
            return true;
        }

        internal static bool InArena(Point point) =>
            point.X >= 0 && point.X <= ArenaWidth && point.Y >= 0 && point.Y <= ArenaHeight;

        private void PulseCursor(Point point, bool manual = false)
        {
            nextCursorPulseAt = Elapsed + CursorPulseInterval;
            for (int i = pods.Count - 1; i >= 0; i--)
            {
                var pod = pods[i];
                float reach = CursorRadius + 7;
                if (pod.AvailableAt(Elapsed) && point.DistanceSquared(pod.Position) <= reach * reach)
                    OpenPod(i);
            }
            cursorTargets.Clear();
            foreach (var unit in units)
            {
                if (unit.IsAlly || !unit.Alive) continue;
                float reach = CursorRadius + unit.BodyRadius;
                if (point.DistanceSquared(unit.Position) <= reach * reach) cursorTargets.Add(unit);
            }

            float damage = BaseCursorDamage + bonuses.CursorDamage;
            if (manual && cursorTargets.Count == 1 && Talents.IsOwned(TalentId.SingleFocus)) damage += 2;

            Fighter first = null;
            Fighter second = null;
            if (manual && cursorTargets.Count >= 2 && lastDoubleHitWave != Wave && Talents.IsOwned(TalentId.DoubleHit))
            {
                float firstDistance = float.PositiveInfinity;
                float secondDistance = float.PositiveInfinity;
                foreach (var target in cursorTargets)
                {
                    float distance = point.DistanceSquared(target.Position);
                    if (distance < firstDistance)
                    {
                        second = first;
                        secondDistance = firstDistance;
                        first = target;
                        firstDistance = distance;
                    }
                    else if (distance < secondDistance)
                    {
                        second = target;
                        secondDistance = distance;
                    }
                }
                lastDoubleHitWave = Wave;
            }

            int shieldOnly = Talents.IsOwned(TalentId.ShieldTap) ? 3 : 0;
            bool suppressWard = manual && Talents.IsOwned(TalentId.WardDisruption);
            foreach (var target in cursorTargets)
            {
                float bonus = target == first || target == second ? 3 : 0;
                Hit(point, target, damage + bonus, ImpactKind.CursorHit, shieldOnly: shieldOnly);
                if (suppressWard && target.Alive && target.Kind == (int)Enemy.Wardkeeper && Elapsed >= target.WardDisruptionReadyAt)
                {
                    target.WardSuppressedUntil = Elapsed + 1.5f;
                    target.WardDisruptionReadyAt = Elapsed + 6;
                }
            }
        }

        private void OpenPod(int index)
        {
            var pod = pods[index];
            pods.RemoveAt(index);
            if (pod.PurchasedPack.HasValue)
            {
                var offer = PackOffer.All[(int)pod.PurchasedPack.Value];
                Role? exclusion = null;
                for (int i = 0; i < offer.CardCount; i++)
                {
                    float offset = (i - (offer.CardCount - 1) * 0.5f) * 22;
                    Role role = offer.Draw(random, exclusion);
                    Recruit(role, new Point(pod.X + offset, pod.Y));
                    exclusion = role;
                }
            }
            else Recruit(pod.Role, pod.Position);
            PodsOpened++;
            if (pod.IsDrop) FieldDropsOpened++;
        }

        private void Recruit(Role role, Point position)
        {
            var ally = CreateAlly(role, position);
            if (role is Role.Monk or Role.Duelist or Role.Bannerman && Talents.IsOwned(TalentId.ScoutHaste))
                ally.RecruitHasteUntil = Elapsed + 3;
            units.Add(ally);
            impacts.Add(new Impact(position, position, Elapsed, ImpactKind.Recruit, (int)role));
        }

        public void Tick(float delta, Point? cursor = null)
        {
            if (Phase != RunPhase.Fighting || !(delta > 0)) return;
            delta = Math.Min(delta, 0.1f);
            Elapsed += delta;
            DeliverSupply();
            var schedule = Encounter.Arrivals;
            while (nextArrival < schedule.Length && DeploymentDuration + schedule[nextArrival].At <= Elapsed)
            {
                var arrival = schedule[nextArrival++];
                if (Wave != arrival.Number)
                {
                    Wave = arrival.Number;
                    if (Wave is >= 2 and <= 5 && Talents.IsOwned(TalentId.WaveRepairs))
                        TowerHealth = Math.Min(MaxTowerHealth, TowerHealth + MaxTowerHealth * 0.03f);
                    if (Wave == WaveCount && Talents.IsOwned(TalentId.FinalShield))
                        TowerShield = Math.Max(TowerShield, MaxTowerHealth * 0.10f);
                }
                SpawnGroup(arrival.Gate, arrival.Enemies);
            }
            if (Elapsed >= bossReinforcementsAt)
            {
                bossReinforcementsAt = float.PositiveInfinity;
                foreach (var group in Encounter.Reinforcements) SpawnGroup(group.Gate, group.Enemies);
            }

            pods.RemoveAll(pod => Elapsed >= pod.ExpiresAt);
            impacts.RemoveAll(impact => Elapsed - impact.Time > 0.50f);
            rangedContacts.RemoveAll(contact => Elapsed - contact.ArrivesAt > 0.60f);
            unitCues.RemoveAll(cue => Elapsed - cue.Time > 0.60f);
            if (Stage != BattleStage.MarshPost) UpdateWards();
            if (cursor.HasValue && Elapsed >= nextCursorPulseAt && InArena(cursor.Value))
                PulseCursor(cursor.Value);
            foreach (var unit in units)
            {
                unit.PreviousPosition = unit.Position;
                unit.PreviousWalkTilt = unit.WalkTilt;
            }
            foreach (var unit in units)
            {
                if (unit.Alive) TakeTurn(unit, delta);
                UpdateWalkTilt(unit, delta);
                if (TowerHealth <= 0) break;
            }
            SeparateUnits();
            units.RemoveAll(unit => !unit.Alive && Elapsed - unit.LastHurtAt >= 0.6f);

            if (TowerHealth <= 0)
            {
                Settle(RunPhase.Defeat, TotalKills >= 8);
            }
            else if (nextArrival == schedule.Length && !BossReinforcementsPending && !units.Exists(unit => !unit.IsAlly && unit.Alive))
            {
                Settle(RunPhase.Victory, !IsFinalStage);
            }
        }

        private void SpawnGroup(int gate, Enemy[] enemies)
        {
            for (int i = 0; i < enemies.Length; i++)
                units.Add(CreateEnemy(enemies[i], GatePosition(gate, i, enemies.Length), gate));
            var entrance = GatePosition(gate, 0, 1);
            impacts.Add(new Impact(entrance, entrance, Elapsed, ImpactKind.Arrival, 0));
        }

        private void UpdateWards()
        {
            foreach (var unit in units)
            {
                var source = unit.ShieldSource;
                if (source != null && (!unit.Alive || !source.Alive || unit.Position.DistanceSquared(source.Position) > WardReach * WardReach))
                    ClearWard(unit);
            }
            foreach (var source in units)
            {
                if (source.IsAlly || !source.Alive || source.Kind != (int)Enemy.Wardkeeper ||
                    Elapsed < source.NextWardAt || Elapsed < source.WardSuppressedUntil) continue;
                bool cast = false;
                foreach (var unit in units)
                {
                    if (unit.IsAlly || !unit.Alive || (Enemy)unit.Kind is not (Enemy.Grub or Enemy.Spitter or Enemy.Worm or Enemy.Mote) || unit.ShieldSource != null ||
                        unit.Position.DistanceSquared(source.Position) > WardRadius * WardRadius) continue;
                    unit.ShieldSource = source;
                    unit.ShieldHealth = WardStrength;
                    unit.WardRevision++;
                    unitCues.Add(new UnitCue(UnitCueKind.WardGranted, unit.Position, Elapsed, unit));
                    cast = true;
                }
                if (cast) source.NextWardAt = Elapsed + WardInterval;
            }
        }

        private static void ClearWard(Fighter unit)
        {
            unit.ShieldSource = null;
            unit.ShieldHealth = 0;
            unit.WardRevision++;
        }

        private void Settle(RunPhase result, bool upgradeAvailable)
        {
            Phase = result;
            RewardAvailable = upgradeAvailable;
            if (result == RunPhase.Victory) Talents.RecordStageClear(Stage);
            MasteryReward = earnedMastery + (result == RunPhase.Victory ? 8 : 0);
            Talents.Credit(MasteryReward);
            GoldIncome = TalentProgress.StarterGold + bonuses.SalaryBonus + signal + (result == RunPhase.Victory ? 2 : 0);
            Talents.CreditGold(GoldIncome);
        }

        private void DeliverSupply()
        {
            while (nextOpening < opening.Count && opening[nextOpening].LaunchAt <= Elapsed)
                pods.Add(opening[nextOpening++]);

            while (nextSupplyAt <= Elapsed)
            {
                int index = nextSupply++ % SupplyRoles.Length;
                float landAt = nextSupplyAt + FirstPackLanding;
                pods.Add(new SupplyPod(DropPositions[3 + index], SupplyRoles[index], nextSupplyAt, landAt, landAt + 15, nextPodFlight++));
                nextSupplyAt += bonuses.SupplyInterval;
            }
        }

        private void TakeTurn(Fighter unit, float delta)
        {
            unit.Cooldown -= delta;
            if (unit.IsAlly && unit.Kind == (int)Role.Medic && unit.Cooldown <= 0 && TryHeal(unit)) return;

            SupplyPod pod = null;
            bool intercepted = false;
            Fighter target = unit.IsAlly ? SelectHeroTarget(unit) : SelectMonsterTarget(unit, out pod, out intercepted);
            if (unit.Target != target || unit.PodTarget != pod) unit.InReach = false;
            unit.Target = target;
            unit.PodTarget = pod;
            if (unit.IsAlly && target == null)
            {
                Move(unit, unit.RallyPoint, 5, delta);
                return;
            }

            Point goal = target?.Position ?? pod?.Position ?? TowerPosition;
            if (Math.Abs(goal.Y - unit.Y) > 1) unit.FacingRight = goal.Y < unit.Y;
            float radius = target != null ? target.BodyRadius * 0.45f : pod != null ? 6 : TowerRadius;
            float reach = unit.Range + radius;
            float allowedReach = reach + (unit.InReach ? 7 : 0);
            float distanceSquared = unit.Position.DistanceSquared(goal);
            unit.InReach = distanceSquared <= allowedReach * allowedReach;
            if (!unit.InReach)
            {
                float desiredRange = unit.Range * (unit.IsAlly || unit.Kind != (int)Enemy.Spitter ? 0.94f : 0.83f) + radius;
                Move(unit, goal, desiredRange, delta);
                return;
            }
            if (unit.Cooldown > 0) return;
            unit.Cooldown = RecoveryAfterAttack(unit);
            unit.LastAttackAt = Elapsed;
            unit.LastAttackFacesRight = unit.FacingRight;
            Impact? rangedShot = null;
            if (!unit.AttacksInMelee)
            {
                var projectile = unit.IsAlly ? (Role)unit.Kind switch
                {
                    Role.Ranger => ImpactKind.Arrow,
                    Role.Spark => ImpactKind.Ember,
                    _ => ImpactKind.Tincture,
                } : unit.Kind == (int)Enemy.Wardkeeper ? ImpactKind.WardBolt : ImpactKind.Spore;
                var shot = new Impact(unit.Position, goal, Elapsed, projectile, 0, target,
                    RangedFlightSeconds(unit.Position, goal), emitter: unit);
                impacts.Add(shot);
                if (shot.Target != null) rangedShot = shot;
            }

            if (pod != null)
            {
                float damage = Math.Min(pod.Health, unit.Power);
                pod.Health -= damage;
                impacts.Add(new Impact(unit.Position, pod.Position, Elapsed, ImpactKind.EnemyHit, Round(damage)));
                if (unit.Kind == (int)Enemy.Worm)
                    unitCues.Add(new UnitCue(UnitCueKind.PackBite, pod.Position, Elapsed));
                if (pod.Health <= 0)
                {
                    pods.Remove(pod);
                    impacts.Add(new Impact(pod.Position, pod.Position, Elapsed, ImpactKind.Dissolve, 0));
                }
                return;
            }
            if (target == null)
            {
                HitTower(unit);
                return;
            }
            Hit(unit, target, unit.Power, rangedShot);
            if (intercepted)
                unitCues.Add(new UnitCue(UnitCueKind.GuardIntercept, target.Position, rangedShot?.ArrivesAt ?? Elapsed, target));
            if (unit.IsAlly && unit.Kind == (int)Role.Monk && ++unit.BellStrikes % 3 == 0 && target.Alive)
            {
                Hit(unit, target, unit.Power * (Talents.IsOwned(TalentId.BellDamage) ? 0.65f : 0.50f));
                unitCues.Add(new UnitCue(UnitCueKind.BellEcho, target.Position, Elapsed, target));
                if (target.Alive && Talents.IsOwned(TalentId.BellSlow)) ApplySlow(target, Elapsed);
            }
            if (!unit.IsAlly && unit.Kind == (int)Enemy.Mote && target.Alive)
                ApplySlow(target, rangedShot?.ArrivesAt ?? Elapsed);
            if (!unit.IsAlly || unit.Kind != (int)Role.Spark) return;
            float splash = Talents.IsOwned(TalentId.SparkRadius) ? 88 : 76;
            foreach (var nearby in units)
            {
                if (nearby != target && !nearby.IsAlly && nearby.Alive && target.Position.DistanceSquared(nearby.Position) < splash * splash)
                    Hit(unit, nearby, unit.Power * 0.45f, rangedShot);
            }
        }

        private void HitTower(Fighter attacker)
        {
            float damage = attacker.Power;
            if (attacker.TargetsBeacon && !towerIntercepted && Talents.IsOwned(TalentId.TowerIntercept))
            {
                towerIntercepted = true;
                damage *= 0.55f;
            }
            float absorbed = Math.Min(TowerShield, damage);
            TowerShield -= absorbed;
            float lost = Math.Min(TowerHealth, damage - absorbed);
            bool aboveThreshold = TowerHealth >= MaxTowerHealth * 0.25f;
            TowerHealth -= lost;
            if (!towerRescued && aboveThreshold && TowerHealth > 0 && TowerHealth < MaxTowerHealth * 0.25f &&
                Talents.IsOwned(TalentId.TowerRescue))
            {
                towerRescued = true;
                TowerHealth += MaxTowerHealth * 0.10f;
            }
            impacts.Add(new Impact(attacker.Position, TowerPosition, Elapsed, ImpactKind.TowerHit, Round(absorbed + lost)));
            if (attacker.TargetsBeacon && attacker.Kind == (int)Enemy.Brute)
                unitCues.Add(new UnitCue(UnitCueKind.BeaconBash, TowerPosition, Elapsed));
        }

        private float RecoveryAfterAttack(Fighter attacker)
        {
            if (!attacker.IsAlly) return attacker.Recovery;
            float radius = Talents.IsOwned(TalentId.BannerRange) ? 142 : BannerRadius;
            foreach (var ally in units)
                if (ally != attacker && ally.Alive && ally.IsAlly && ally.Kind == (int)Role.Bannerman &&
                    ally.Position.DistanceSquared(attacker.Position) <= radius * radius)
                {
                    unitCues.Add(new UnitCue(UnitCueKind.BannerTempo, attacker.Position, Elapsed, attacker));
                    return attacker.Recovery * (Talents.IsOwned(TalentId.BannerCadence) ? 0.80f : 0.85f);
                }
            return attacker.Recovery;
        }

        private Fighter SelectHeroTarget(Fighter hero)
        {
            Fighter best = null;
            float bestScore = float.MaxValue;
            foreach (var candidate in units)
            {
                if (candidate.IsAlly || !candidate.Alive || GuardDistance(candidate.Position) > 1) continue;
                float distanceSquared = hero.Position.DistanceSquared(candidate.Position);
                float reach = hero.Range + candidate.BodyRadius * 0.45f + (candidate == hero.Target && hero.InReach ? 7 : 0);
                if (hero.Kind == (int)Role.Medic && distanceSquared > reach * reach) continue;

                float score = (float)Math.Sqrt(distanceSquared) + 14 * GuardDistance(candidate.Position);
                if (candidate == hero.Target) score -= 13;
                if (hero.Kind == (int)Role.Ranger && candidate.Kind == (int)Enemy.Wardkeeper && distanceSquared <= reach * reach)
                    score -= 64;
                if (hero.Kind == (int)Role.Duelist && (Enemy)candidate.Kind is Enemy.Turtle or Enemy.Wardkeeper or Enemy.Mote)
                    score -= 38;
                foreach (var ally in units)
                {
                    if (ally == hero || !ally.IsAlly || !ally.Alive || ally.Kind == (int)Role.Medic) continue;
                    if (ally.Target == candidate && ally.Position.DistanceSquared(candidate.Position) < distanceSquared)
                        score += 39;
                }
                if (score >= bestScore) continue;
                bestScore = score;
                best = candidate;
            }
            return best;
        }

        private Fighter SelectMonsterTarget(Fighter monster, out SupplyPod pod, out bool intercepted)
        {
            var kind = (Enemy)monster.Kind;
            pod = null;
            intercepted = false;
            if (monster.TargetsBeacon) return null;
            if (kind == Enemy.Worm)
            {
                pod = NearestPod(monster.Position, 157 * 157);
                if (pod != null) return null;
            }
            bool ranged = !monster.AttacksInMelee;
            float aggro = ranged ? 155 : 113;
            float closest = aggro * aggro;
            float guardReach = Talents.IsOwned(TalentId.GuardReach) ? 100 : 82;
            float closestGuard = guardReach * guardReach;
            Fighter best = null;
            Fighter guard = null;
            foreach (var hero in units)
            {
                if (!hero.IsAlly || !hero.Alive) continue;
                float distance = monster.Position.DistanceSquared(hero.Position);
                if (hero.Kind == (int)Role.Guard && distance < closestGuard)
                {
                    closestGuard = distance;
                    guard = hero;
                }
                if (distance >= closest) continue;
                closest = distance;
                best = hero;
            }
            if (guard != null)
            {
                intercepted = best != null && best != guard;
                return guard;
            }
            if (ranged) return best;

            float podAggro = kind is Enemy.Brute or Enemy.Turtle ? 99 : 83;
            pod = NearestPod(monster.Position, Math.Min(closest, podAggro * podAggro));
            return pod == null ? best : null;
        }

        private SupplyPod NearestPod(Point origin, float closest)
        {
            SupplyPod pod = null;
            foreach (var candidate in pods)
            {
                if (!candidate.AvailableAt(Elapsed) ||
                    (candidate.IsDrop && Elapsed - candidate.LandAt < 2 && Talents.IsOwned(TalentId.PackProtection)))
                    continue;
                float distance = origin.DistanceSquared(candidate.Position);
                if (distance >= closest) continue;
                closest = distance;
                pod = candidate;
            }
            return pod;
        }

        private static float GuardDistance(Point point)
        {
            float x = (point.X - TowerPosition.X) / 276;
            float y = (point.Y - TowerPosition.Y) / 179;
            return x * x + y * y;
        }

        private void Move(Fighter unit, Point goal, float stopDistance, float delta)
        {
            float dx = goal.X - unit.X;
            float dy = goal.Y - unit.Y;
            float distance = (float)Math.Sqrt(dx * dx + dy * dy);
            if (distance <= stopDistance) return;
            float pace = 1;
            if (unit.IsAlly)
            {
                float phase = unit.MotionPhase + Elapsed * 2.2f;
                float drift = 8 * (float)Math.Sin(phase);
                float sideways = drift / Math.Max(distance, 20);
                float nudgedX = dx - dy * sideways;
                dy += dx * sideways;
                dx = nudgedX;
                pace += 0.07f * (float)Math.Sin(phase * 0.63f);
            }
            if (Elapsed < unit.SlowedUntil)
                pace = unit.IsAlly ? pace - 0.35f : pace * 0.75f;
            if (Elapsed < unit.RecruitHasteUntil) pace *= 1.20f;
            float step = Math.Min(unit.Speed * pace * delta, distance - stopDistance) /
                (float)Math.Sqrt(dx * dx + dy * dy);
            if (Math.Abs(dy) > 1) unit.FacingRight = dy < 0;
            unit.Position = ClampToArena(unit.X + dx * step, unit.Y + dy * step);
        }

        private void UpdateWalkTilt(Fighter unit, float delta)
        {
            if (unit.Alive && unit.PreviousPosition.DistanceSquared(unit.Position) > 0.04f)
            {
                float angle = !unit.IsAlly && unit.Kind >= (int)Enemy.Brute ? 5.5f : 8.5f;
                unit.WalkTilt = angle * (float)Math.Sin(Elapsed * 13.4f + unit.MotionPhase);
            }
            else unit.WalkTilt *= Math.Max(0, 1 - 11 * delta);
        }

        private void SeparateUnits()
        {
            // The fixed encounter has a small roster. Two pair passes also resolve exact overlaps.
            for (int pass = 0; pass < 2; pass++)
            {
                for (int i = 0; i < units.Count; i++)
                {
                    var first = units[i];
                    if (!first.Alive) continue;
                    for (int j = i + 1; j < units.Count; j++)
                    {
                        var second = units[j];
                        if (!second.Alive) continue;
                        float radius = first.BodyRadius + second.BodyRadius;
                        float squared = first.Position.DistanceSquared(second.Position);
                        if (squared >= radius * radius) continue;
                        float distance = (float)Math.Sqrt(squared);
                        float dx = distance > 0.01f ? (second.X - first.X) / distance : 1;
                        float dy = distance > 0.01f ? (second.Y - first.Y) / distance : 0;
                        float half = (radius - distance) * 0.5f;
                        first.Position = ClampToArena(first.X - dx * half, first.Y - dy * half);
                        second.Position = ClampToArena(second.X + dx * half, second.Y + dy * half);
                    }
                }
            }
        }

        private static Point ClampToArena(float x, float y) =>
            new Point(Math.Max(14, Math.Min(ArenaWidth - 14, x)), Math.Max(14, Math.Min(ArenaHeight - 14, y)));

        private bool TryHeal(Fighter medic)
        {
            Fighter target = null;
            float missing = 8;
            foreach (var candidate in units)
            {
                if (!candidate.IsAlly || !candidate.Alive || medic.Position.DistanceSquared(candidate.Position) > 218 * 218)
                    continue;
                float loss = candidate.MaxHealth - candidate.Health;
                if (loss <= missing) continue;
                missing = loss;
                target = candidate;
            }
            if (target == null) return false;
            float heal = Math.Min(missing, Talents.IsOwned(TalentId.MedicHealing) ? 18 : 14);
            target.Health += heal;
            target.LastHealAt = Elapsed;
            medic.Cooldown = RecoveryAfterAttack(medic);
            medic.LastAttackAt = Elapsed;
            if (Math.Abs(target.Y - medic.Y) > 1) medic.FacingRight = target.Y < medic.Y;
            impacts.Add(new Impact(medic.Position, target.Position, Elapsed, ImpactKind.Heal, Round(heal), target, emitter: medic));
            return true;
        }

        private void Hit(Fighter source, Fighter target, float damage, Impact? rangedShot = null)
        {
            ImpactKind? effect = source.AttacksInMelee ? (source.IsAlly ? ImpactKind.AllyHit : ImpactKind.EnemyHit) : null;
            bool piercesArmor = source.IsAlly && source.Kind == (int)Role.Duelist;
            float healthBefore = target.Health;
            float shieldBefore = target.ShieldHealth;
            var wardSource = target.ShieldSource;
            Hit(source.Position, target, damage, effect, piercesArmor, projectileArrival: rangedShot?.ArrivesAt);
            if (rangedShot.HasValue)
            {
                var shot = rangedShot.Value;
                rangedContacts.Add(new RangedContact(target, shot,
                    healthBefore - target.Health, shieldBefore - target.ShieldHealth, wardSource,
                    target.WardRevision, target == shot.Target));
            }
            if (piercesArmor && !target.IsAlly && target.Kind == (int)Enemy.Turtle)
            {
                bool breaksArmor = target.Alive && Talents.IsOwned(TalentId.ArmorBreak);
                if (breaksArmor) target.ArmorWeakenedUntil = Elapsed + 2;
                if (healthBefore > target.Health)
                    unitCues.Add(new UnitCue(UnitCueKind.ArmorPierce, target.Position, Elapsed, target, breaksArmor));
            }
        }

        private void Hit(Point source, Fighter target, float damage, ImpactKind? effect, bool piercesArmor = false,
            int shieldOnly = 0, float? projectileArrival = null)
        {
            bool deferFeedback = projectileArrival.HasValue;
            if (target.ShieldHealth > 0)
            {
                float shieldBonus = Math.Min(target.ShieldHealth, shieldOnly);
                target.ShieldHealth -= shieldBonus;
                float absorbed = Math.Min(target.ShieldHealth, damage);
                target.ShieldHealth -= absorbed;
                damage -= absorbed;
                bool breaksWard = target.ShieldHealth <= 0;
                bool visibleBreak = !deferFeedback && breaksWard && FighterVisual(target, Elapsed).Shield <= 0;
                if (!deferFeedback)
                    impacts.Add(new Impact(source, target.Position, Elapsed, ImpactKind.WardBlock,
                        Round(shieldBonus + absorbed), target, breaksWard: visibleBreak));
                if (visibleBreak) ClearWard(target);
                else if (breaksWard) target.ShieldSource = null; // In-flight damage still belongs to this shield.
                if (damage <= 0) return;
            }
            if (!target.IsAlly && target.Kind == (int)Enemy.Turtle && !piercesArmor)
            {
                damage *= Elapsed < target.ArmorWeakenedUntil ? 0.85f : 0.70f;
                if (damage > 0)
                    unitCues.Add(new UnitCue(UnitCueKind.ArmorDeflect, target.Position, projectileArrival ?? Elapsed, target));
            }
            damage = Math.Min(target.Health, damage);
            target.Health -= damage;
            target.LastHurtAt = Elapsed;
            if (!deferFeedback) target.LastImmediateHurtAt = Elapsed;
            if (effect.HasValue)
                impacts.Add(new Impact(source, target.Position, Elapsed, effect.Value, Round(damage)));
            if (Encounter.Reinforcements.Length > 0 && !bossCalledReinforcements && !target.IsAlly && target.Kind == (int)Enemy.Warden &&
                target.Alive && target.Health <= target.MaxHealth * 0.5f)
            {
                bossCalledReinforcements = true;
                bossReinforcementsAt = Elapsed + 2.6f;
                unitCues.Add(new UnitCue(UnitCueKind.BossCall, target.Position, projectileArrival ?? Elapsed, target));
            }
            if (target.Alive) return;
            if (!deferFeedback)
                impacts.Add(new Impact(target.Position, target.Position, Elapsed, ImpactKind.Dissolve, 0));
            if (target.IsAlly) return;
            if (target.Kind == (int)Enemy.Wardkeeper)
                foreach (var unit in units)
                    if (unit.ShieldSource == target) ClearWard(unit);
            TotalKills++;
            earnedMastery += (Enemy)target.Kind switch
            {
                Enemy.Grub or Enemy.Worm => 1,
                Enemy.Spitter or Enemy.Mote => 2,
                Enemy.Brute or Enemy.Wardkeeper or Enemy.Turtle => 3,
                _ => 6,
            };
            if (!ShouldDropPod((Enemy)target.Kind)) return;

            var landing = new Point(
                Math.Max(DropEndInset, Math.Min(ArenaWidth - DropEndInset, target.X)),
                Math.Max(DropSideInset, Math.Min(ArenaHeight - DropSideInset, target.Y)));
            var role = (Role)((TotalKills + 1) % 4);
            pods.Add(new SupplyPod(landing, role, Elapsed, Elapsed + 0.33f, Elapsed + 12, nextPodFlight++, dropOrigin: target.Position));
        }

        private bool ShouldDropPod(Enemy kind)
        {
            switch (kind)
            {
                case Enemy.Warden: return true;
                case Enemy.Brute:
                case Enemy.Turtle:
                    bool normalDrop = ++bruteKills % Encounter.HeavyDropInterval == 0;
                    if (kind != Enemy.Turtle || firstTurtleDefeated) return normalDrop;
                    firstTurtleDefeated = true;
                    return normalDrop || Talents.IsOwned(TalentId.TurtleSalvage);
                case Enemy.Wardkeeper: return false;
                default:
                    lightKills++;
                    // The higher threshold leaves the second pack for the third wave.
                    return lightKills == 4 || lightKills == 11 || (lightKills >= 16 && (lightKills - 16) % Encounter.RecurringLightDropInterval == 0);
            }
        }

        private bool IsBeaconThreat(Enemy enemy, int wave, int gate) =>
            enemy == Enemy.Warden || (enemy == Enemy.Brute &&
                ((wave == WaveCount && gate == 1) || (wave >= Encounter.BeaconRaidFromWave && gate is 1 or 3)));

        private static int Round(float amount) => (int)Math.Ceiling(amount);

        private static Point GatePosition(int gate, int entry, int count)
        {
            float spread = (entry - (count - 1) * 0.5f) * 51;
            switch (gate)
            {
                case 0: return new Point(24 + entry * 10, 244 + spread);
                case 1: return new Point(460 + spread, 26 + entry * 8);
                case 2: return new Point(896 - entry * 10, 254 + spread);
                default: return new Point(460 + spread, 474 - entry * 8);
            }
        }

        private Fighter CreateAlly(Role role, Point position)
        {
            float health = (1 + rations * 0.18f) * (1 + bonuses.HeroHealthPercent / 100f);
            float power = 1 + bonuses.HeroDamagePercent / 100f;
            float recovery = 1 - bonuses.HeroCooldownPercent / 100f;
            switch (role)
            {
                case Role.Guard: return new Fighter(true, 0, 120 * health, 19 * power, 46, 91, 0.77f * recovery, position, nextUnit++);
                case Role.Ranger: return new Fighter(true, 1, 60 * health, 12 * power,
                    Talents.IsOwned(TalentId.RangerRange) ? 169 : 155, 90, 0.62f * recovery, position, nextUnit++);
                case Role.Spark: return new Fighter(true, 2, 62 * health, 21 * power, 130, 81, 0.94f * recovery, position, nextUnit++);
                case Role.Monk: return new Fighter(true, (int)role, 86 * health, 13 * power, 43, 112, 0.61f * recovery, position, nextUnit++);
                case Role.Duelist: return new Fighter(true, (int)role, 83 * health, 22 * power,
                    Talents.IsOwned(TalentId.DuelistRange) ? 69 : 61, 98, 0.84f * recovery, position, nextUnit++);
                case Role.Bannerman: return new Fighter(true, (int)role, 99 * health, 13 * power, 57, 93, 0.90f * recovery, position, nextUnit++);
                default: return new Fighter(true, 3, 68 * health, 8 * power, 134, 84, 0.85f * recovery, position, nextUnit++);
            }
        }

        private Fighter CreateEnemy(Enemy enemy, Point position, int gate)
        {
            var pressure = WavePressure[Wave - 1];
            float health = pressure.Health * Encounter.HealthScale;
            float damage = pressure.Damage * Encounter.DamageScale;
            switch (enemy)
            {
                case Enemy.Grub: return new Fighter(false, 0, 32 * health, 6 * damage, 38, 63, 0.91f, position, nextUnit++);
                case Enemy.Spitter: return new Fighter(false, 1, 52 * health, 8 * damage, 105, 59, 1.15f, position, nextUnit++);
                case Enemy.Brute: return new Fighter(false, 2, 135 * health, 12 * damage, 47, 46, 1.04f,
                    position, nextUnit++, targetsBeacon: IsBeaconThreat(enemy, Wave, gate));
                case Enemy.Wardkeeper: return new Fighter(false, (int)Enemy.Wardkeeper, 44 * health, 6 * damage,
                    102, 55, 1.28f, position, nextUnit++);
                case Enemy.Turtle: return new Fighter(false, (int)enemy, 110 * health, 10 * damage,
                    43, 42, 1.10f, position, nextUnit++);
                case Enemy.Mote: return new Fighter(false, (int)enemy, 46 * health, 6 * damage,
                    110, 55, 1.18f, position, nextUnit++);
                case Enemy.Worm: return new Fighter(false, (int)enemy, 29 * health, 6 * damage,
                    35, 82, 0.87f, position, nextUnit++);
                default:
                    return new Fighter(false, (int)Enemy.Warden, Encounter.BossHealth * health, Encounter.BossDamage * damage,
                        49, 43, 1.22f, position, nextUnit++, targetsBeacon: IsBeaconThreat(enemy, Wave, gate));
            }
        }
    }
}
