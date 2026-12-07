using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal enum Role { Fox, Badger, Owl, Rabbit, Sheep, Sprout, Mushroom }
    internal enum BattleState { Opening, Active, Victory, Defeat }
    internal enum CueKind
    {
        Shield, Slash, ArrowHit, ArcaneHit, HolyHit, Heal, BeaconHit, PackOpened,
        GuardReady, GuardBlock, HeavyCleave, WindHit, OrbBurst, HealArea,
        ShieldContact, SwordContact, CleaveContact, ShotRelease
    }
    internal enum ShotKind { Normal, WindArrow, BigOrb, PartyHeal }
    // Atlas cells follow the approved four-column, three-row pose sheet.
    internal enum B4Pose { Idle, Breathe, WalkNear, WalkFar, AttackWind, AttackRelease, AttackRecover, Hit,
        SkillWind, SkillHold, SkillRelease, SkillRecover }

    internal sealed class B4PackDrop
    {
        public const float FlightTime = .27f;
        public readonly Role Role;
        public readonly Vector2 Position;
        public readonly bool Opening;
        public readonly int StorageSlot;
        public float TimeToLand;
        public float Progress => 1 - TimeToLand / FlightTime;

        public B4PackDrop(Role role, Vector2 position, bool opening, float delay = 0, int storageSlot = -1)
        {
            Role = role;
            Position = position;
            Opening = opening;
            StorageSlot = storageSlot;
            TimeToLand = FlightTime + delay;
        }
    }

    internal sealed class B4Unit
    {
        public const float HitFlashDuration = .10f;
        public readonly Role Role;
        public readonly int Maximum;
        public readonly Vector2 RallyPoint;
        public Vector2 Position, SkillAim;
        public int Health;
        public int Facing = 1;
        public float Windup, WindupLength, Recovery, Cooldown, HitFlash;
        public float SkillCooldown = 1.4f, GuardTime, HitReaction, MotionTime, RecoveryLength, Stun;
        public bool CastingSkill, RecoveringSkill;
        public bool Moving;
        public B4Unit Target;
        public bool Allied => Role <= Role.Sheep;
        public float Charge => Windup > 0 ? 1 - Windup / WindupLength : 0;

        public Vector2 PoseFeet(B4Pose pose)
        {
            float lean = pose == B4Pose.Hit ? -Facing * 2 :
                (pose == B4Pose.AttackRelease || pose == B4Pose.SkillRelease) && Role <= Role.Badger ? Facing * 3 : 0;
            return new Vector2(MathF.Round(Position.X + lean), MathF.Round(Position.Y));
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
                _ => Vector2.Zero
            };
            return PoseFeet(pose) + new Vector2(Facing * offset.X, offset.Y);
        }

        public B4Pose Pose
        {
            get
            {
                if (GuardTime > 0) return B4Pose.SkillHold;
                if (Windup > 0 && CastingSkill)
                    return Role == Role.Badger && Windup < .14f ? B4Pose.SkillHold : B4Pose.SkillWind;
                if (Recovery > 0 && RecoveringSkill)
                    return Recovery > RecoveryLength * .46f ? B4Pose.SkillRelease : B4Pose.SkillRecover;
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

        public B4Unit(Role role, Vector2 position, int health)
        {
            Role = role;
            Position = RallyPoint = position;
            Maximum = Health = health;
        }
    }

    internal sealed class B4Shot
    {
        public readonly Role Role;
        public readonly ShotKind Kind;
        public readonly B4Unit Target;
        public readonly Vector2 Origin, Destination;
        public readonly int Damage;
        public readonly float Duration;
        public float Age;
        public float Progress => Math.Min(1f, Age / Duration);
        public Vector2 Aim => Target != null && Target.Health > 0
            ? Target.Position - new Vector2(0, Kind == ShotKind.PartyHeal ? 0 : 7)
            : Destination;

        public B4Shot(Role role, B4Unit target, Vector2 origin, int damage)
        {
            Role = role;
            Target = target;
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
        public float Age;
        public B4Cue(CueKind kind, Vector2 source, Vector2 point, int facing, float radius = 0,
            Role role = Role.Fox, bool empowered = false)
        {
            Kind = kind; Source = source; Point = point; Facing = facing; Radius = radius;
            Role = role; Empowered = empowered;
        }
    }

    internal sealed partial class B4Battle
    {
        public const int SupplyInterval = 8, PackCapacity = 4, WaveCount = 5, BeaconMaximum = 100;
        public const float SupplyFlightTime = .36f;
        public static readonly Vector2 Beacon = new Vector2(180, 283);
        private static readonly Vector2[] Posts =
        {
            new Vector2(136, 246), new Vector2(221, 238), new Vector2(122, 308),
            new Vector2(232, 297), new Vector2(179, 334)
        };
        private static readonly Vector2[] Entries =
        {
            new Vector2(136, 141), new Vector2(301, 232), new Vector2(224, 469),
            new Vector2(59, 333), new Vector2(216, 148), new Vector2(279, 382),
            new Vector2(135, 429), new Vector2(63, 232)
        };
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
        private static readonly int[] Health = { 98, 78, 53, 52, 63 };
        private static readonly int[] Damage = { 19, 29, 23, 22, 15 };
        private static readonly float[] Range = { 22, 25, 111, 120, 97 };
        private static readonly float[] RecoveryTime = { .37f, .42f, .32f, .31f, .34f };
        private static readonly float[] CooldownTime = { 1.13f, 1.21f, 1.28f, 1.05f, 1.38f };
        private readonly List<B4Unit> units = new List<B4Unit>();
        private readonly List<B4Shot> shots = new List<B4Shot>();
        private readonly List<B4Cue> cues = new List<B4Cue>();
        private readonly List<B4PackDrop> drops = new List<B4PackDrop>();
        private readonly B4Pack?[] packs = new B4Pack?[PackCapacity];
        private readonly double[] packArrival = new double[PackCapacity];
        private readonly Role[] drawBag = { Role.Fox, Role.Badger, Role.Owl, Role.Rabbit, Role.Sheep };
        private readonly B4Pack[] skillBag = { B4Pack.Pebble, B4Pack.Fire, B4Pack.Water, B4Pack.Earth, B4Pack.Wind };
        private readonly Random random;
        private int drawIndex, supplyIndex, nextSupply;
        private double lastFullDraw;
        private int spawned, remaining;
        private float nextSpawn;

        public IReadOnlyList<B4Unit> Units => units;
        public IReadOnlyList<B4Shot> Shots => shots;
        public IReadOnlyList<B4Cue> Cues => cues;
        public IReadOnlyList<B4PackDrop> Drops => drops;
        public BattleState State { get; private set; }
        public bool Paused { get; private set; }
        public int PackCount { get; private set; }
        public B4Pack? NextPack => PackAt(OldestPackSlot());
        public B4Pack NextSupplyPack => supplyIndex > 0 && supplyIndex <= skillBag.Length
            ? skillBag[supplyIndex - 1] : (B4Pack)drawBag[drawIndex];
        public double CombatTime { get; private set; }
        public double SecondsUntilSupply => Math.Max(0, nextSupply - CombatTime);
        public float FullDrawFlash => State == BattleState.Active
            ? (float)Math.Clamp(1 - (CombatTime - lastFullDraw) / .45, 0, 1) : 0;
        public int BeaconHealth { get; private set; }
        public int Wave { get; private set; }
        public float NextWave { get; private set; }

        public B4Battle(int? seed = null)
        {
            random = seed.HasValue ? new Random(seed.Value) : new Random();
            Reset();
        }

        public void Reset()
        {
            units.Clear(); shots.Clear(); cues.Clear(); drops.Clear(); packSpells.Clear();
            Array.Clear(packs, 0, packs.Length);
            PackCount = 0;
            State = BattleState.Opening;
            Paused = false;
            BeaconHealth = BeaconMaximum;
            Wave = spawned = remaining = 0;
            CombatTime = 0;
            lastFullDraw = double.NegativeInfinity;
            nextSupply = SupplyInterval;
            supplyIndex = 0;
            ShuffleDrawBag();
            ShuffleSkillBag();
            NextWave = 0;
            nextSpawn = 0;
            for (int i = 0; i < Posts.Length; i++)
                drops.Add(new B4PackDrop((Role)i, Posts[i], true, i * .17f));
        }

        public void SetPaused(bool paused)
        {
            if (State == BattleState.Opening || State == BattleState.Active) Paused = paused;
        }

        public B4Pack? PackAt(int slot) => (uint)slot < PackCapacity ? packs[slot] : null;

        public double PackStoredAt(int slot) => packArrival[slot];

        public float PackArrivalProgress(int slot) => PackAt(slot).HasValue
            ? (float)Math.Clamp((CombatTime - packArrival[slot]) / SupplyFlightTime, 0, 1) : 0;

        private int OldestPackSlot()
        {
            int oldest = -1;
            for (int slot = 0; slot < PackCapacity; slot++)
                if (packs[slot].HasValue && (oldest < 0 || packArrival[slot] < packArrival[oldest])) oldest = slot;
            return oldest;
        }

        public bool TryUsePack(Vector2? requested = null, int storageSlot = -1)
        {
            int slot = storageSlot == -1 ? OldestPackSlot() : storageSlot;
            if (Paused || State != BattleState.Active || PackAt(slot) is not B4Pack pack) return false;
            if (IsSpell(pack))
            {
                var aim = requested.HasValue ? AimSpell(pack, requested.Value) : AutoAimSpell(pack);
                if (!aim.HasValue) return false;
                CastPackSpell(aim.Value);
            }
            else
            {
                var role = (Role)pack;
                Vector2 point = requested ?? DefaultDeployment(role);
                if (!CanDeployAt(point)) return false;
                drops.Add(new B4PackDrop(role, point, false, storageSlot: slot));
            }
            packs[slot] = null;
            PackCount--;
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
            bool melee = role <= Role.Badger;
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
                units.Add(new B4Unit(drop.Role, drop.Position, Health[(int)drop.Role]));
                cues.Add(new B4Cue(CueKind.PackOpened, drop.Position, drop.Position, 1));
                drops.RemoveAt(i);
            }
        }

        private void ShuffleDrawBag()
        {
            for (int i = drawBag.Length - 1; i > 0; i--)
            {
                int j = random.Next(i + 1);
                (drawBag[i], drawBag[j]) = (drawBag[j], drawBag[i]);
            }
            drawIndex = 0;
        }

        private void GrantSupply()
        {
            int slot = Array.IndexOf(packs, null);
            if (slot < 0)
            {
                lastFullDraw = nextSupply;
                return;
            }
            var pack = NextSupplyPack;
            packs[slot] = pack;
            packArrival[slot] = nextSupply;
            PackCount++;
            // Offer skills by rarity in the first rotation and vary the elements within each tier.
            supplyIndex = (supplyIndex + 1) % (skillBag.Length + 2);
            if (supplyIndex == 0) ShuffleSkillBag();
            if (!IsSpell(pack) && ++drawIndex == drawBag.Length) ShuffleDrawBag();
        }

        private void ShuffleSkillBag()
        {
            if (random.Next(2) == 0) (skillBag[1], skillBag[2]) = (skillBag[2], skillBag[1]);
            if (random.Next(2) == 0) (skillBag[3], skillBag[4]) = (skillBag[4], skillBag[3]);
        }

        public void Step(float dt)
        {
            if (Paused) return;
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
            if (BeaconHealth == 0) State = BattleState.Defeat;
            else if (Wave == WaveCount && remaining == 0 && !units.Exists(unit => !unit.Allied))
                State = BattleState.Victory;
            CombatTime += dt;
            if (State != BattleState.Active)
            {
                drops.Clear();
                return;
            }
            while (CombatTime >= nextSupply)
            {
                GrantSupply();
                nextSupply += SupplyInterval;
            }
        }

        private void StartWave()
        {
            Wave++;
            remaining = 4 + Wave * 2;
            spawned = 0;
            NextWave = 2.4f;
            Spawn();
        }

        private void Spawn()
        {
            int index = (spawned * 3 + (Wave - 1) * 2) % Entries.Length;
            bool mushroom = (spawned + Wave) % 3 == 0;
            units.Add(new B4Unit(mushroom ? Role.Mushroom : Role.Sprout, Entries[index],
                (mushroom ? 31 : 23) + Wave * 4));
            remaining--;
            spawned++;
            nextSpawn = Math.Max(.31f, .68f - Wave * .068f);
        }

        private void UpdateUnit(B4Unit unit, float dt)
        {
            unit.Cooldown = Math.Max(0, unit.Cooldown - dt);
            unit.HitFlash = Math.Max(0, unit.HitFlash - dt);
            unit.HitReaction = Math.Max(0, unit.HitReaction - dt);
            unit.SkillCooldown = Math.Max(0, unit.SkillCooldown - dt);
            unit.MotionTime += dt;
            unit.Moving = false;
            if (unit.Stun > 0)
            {
                unit.Stun = Math.Max(0, unit.Stun - dt);
                return;
            }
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
                    AimOrMove(unit, target, target.Position, Range[(int)unit.Role], dt);
                    return;
                }
                var post = unit.RallyPoint;
                if (Vector2.DistanceSquared(unit.Position, post) > 12f * 12f) Move(unit, post, 27, dt);
                return;
            }

            var opponent = FindOpponent(unit, Wave <= 2 ? 39 : 32);
            AimOrMove(unit, opponent, opponent?.Position ?? Beacon, opponent == null ? 16 : 15, dt);
        }

        private void AimOrMove(B4Unit unit, B4Unit target, Vector2 goal, float range, float dt)
        {
            var delta = goal - unit.Position;
            if (Math.Abs(delta.X) > 1) unit.Facing = delta.X < 0 ? -1 : 1;
            if (delta.LengthSquared() > range * range)
            {
                Move(unit, goal, unit.Allied ? 48 : (unit.Role == Role.Mushroom ? 27 : 38) + Wave, dt);
                return;
            }
            if (unit.Cooldown > 0) return;
            unit.Target = target;
            unit.CastingSkill = false;
            unit.Windup = unit.WindupLength = unit.Allied && unit.Role > Role.Badger ? .27f : .24f;
        }

        private void Move(B4Unit unit, Vector2 goal, float speed, float dt)
        {
            if (!unit.Allied && InWaterSpell(unit)) speed *= .65f;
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
                if (candidate >= distance) continue;
                distance = candidate;
                best = other;
            }
            return best;
        }

        private B4Unit FindHealTarget(B4Unit healer)
        {
            B4Unit best = null;
            float ratio = .67f;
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
                ReleaseSkill(unit, target);
                return;
            }
            if (!unit.Allied)
            {
                unit.Cooldown = .88f;
                unit.Recovery = .28f;
                if (target != null)
                {
                    if (InRange(unit, target, 23)) Hurt(target, (unit.Role == Role.Mushroom ? 8 : 6) + Wave);
                }
                else if (Vector2.DistanceSquared(unit.Position, Beacon) < 22 * 22)
                {
                    BeaconHealth = Math.Max(0, BeaconHealth - (unit.Role == Role.Mushroom ? 7 : 5));
                    cues.Add(new B4Cue(CueKind.BeaconHit, unit.Position, Beacon, unit.Facing));
                }
                return;
            }

            int index = (int)unit.Role;
            unit.Cooldown = CooldownTime[index];
            StartRecovery(unit, RecoveryTime[index], false);
            if (target != null && target.Health > 0) Face(unit, target.Position);
            var weapon = unit.WeaponPoint(B4Pose.AttackRelease);
            if (unit.Role <= Role.Badger)
            {
                var kind = unit.Role == Role.Fox ? CueKind.Shield : CueKind.Slash;
                var direction = Direction(unit.Position, target?.Position ?? unit.Position, new Vector2(unit.Facing, 0));
                cues.Add(new B4Cue(kind, weapon, weapon + direction, unit.Facing));
                if (!InRange(unit, target, Range[index] + 12)) return;
                var contact = unit.Role == Role.Fox ? CueKind.ShieldContact : CueKind.SwordContact;
                cues.Add(new B4Cue(contact, weapon, target.Position - new Vector2(0, 7), unit.Facing));
                Hurt(target, Damage[index]);
                if (target.Health > 0) target.Position += new Vector2(unit.Facing * 3, 0);
            }
            else if (InRange(unit, target, Range[index] + 12))
            {
                var shot = new B4Shot(unit.Role, target, weapon, Damage[index]);
                shots.Add(shot);
                AddShotRelease(unit, shot.Origin, shot.Aim, false);
            }
        }

        private static bool InRange(B4Unit unit, B4Unit target, float range) =>
            target != null && target.Health > 0 && Vector2.DistanceSquared(unit.Position, target.Position) <= range * range;

        internal void Hurt(B4Unit unit, int damage)
        {
            if (unit.Health <= 0) return;
            if (unit.GuardTime > 0)
            {
                damage = (damage + 3) / 4;
                cues.Add(new B4Cue(CueKind.GuardBlock, unit.Position,
                    unit.WeaponPoint(B4Pose.SkillHold), unit.Facing));
            }
            else
            {
                unit.HitReaction = .17f;
            }
            unit.Health = Math.Max(0, unit.Health - damage);
            unit.HitFlash = B4Unit.HitFlashDuration;
        }
    }
}
