using System;
using System.Collections.Generic;
using System.Linq;

namespace Mosslight
{
    public static class BattleChecks
    {
        public static void Verify(Action<string> log)
        {
            VerifyPortraitLayout();
            log("PASS full-window battle projection, moderate zoom, circular reach, and safe inset input");
            VerifySupplySelection();
            log("PASS prepaid deployment order, refunds, profile carryover, and talent-gated supply");
            VerifyPackPoolsAndDiscount();
            log("PASS revised pack weights, distinct double draws, campaign gates, v3 migration and exact discount refunds");
            VerifyMistwatchPack();
            log("PASS the first-clear reward unlocks the Mistwatch pack, two distinct recruits, and a full deployment");
            VerifyPackFlight();
            log("PASS distinct pack flight speed and tilt, stable landing positions, and original opening times");
            VerifySweep();
            log("PASS cursor sweep hit, miss, stationary input, and reinforcement position");
            VerifyArrivals();
            log("PASS four enemies arrive in staggered groups in the first wave");
            VerifyEncounterRhythm();
            log("PASS opening window, split attack, earned pack before reinforcement, and staggered finale");
            VerifyRally();
            log("PASS idle heroes rally near the beacon");
            VerifyWalkTilt();
            log("PASS moving hero and enemy sprites tilt both ways and a rallying hero straightens at rest");
            VerifySeparation();
            log("PASS overlapping allies separate in the arena");
            VerifyTargetDistribution();
            log("PASS a ranger switches fire to the enemy the guard has not engaged");
            VerifyGuardIntercept();
            log("PASS scouts favor a nearby guard over an exposed ranger");
            VerifySpitterStandoff();
            log("PASS the spitter attacks from range and its visible hit follows the projectile");
            VerifyPodPressure();
            log("PASS scouts can hit a nearby pod and damaged pods can still be opened");
            var effects = new HashSet<ImpactKind>();
            VerifySingleSparkShot();
            log("PASS one ranged sprite per cast, even when the spark hits several enemies");
            VerifyRangedPresentation();
            log("PASS ranged shield damage and lethal feedback wait for projectile arrival");
            VerifyUnitCues();
            log("PASS third strike, attack cadence, armor and chill cues follow combat triggers");
            VerifyMeleeFacingAndHealing();
            log("PASS melee facing stays locked through recovery and healing feedback tags the actual recipient");
            VerifyOverlappingRangedHits();
            log("PASS crossing ranged shots spend visible shield in arrival order and break it once");
            VerifyMedicProjectile(effects);
            VerifyWardkeeper(effects);
            log("PASS stage selection keeps purchases, escort shields absorb damage, and killing the wardkeeper clears its shields");
            VerifyCursor(effects);
            log("PASS stationary cursor and click damage, grounded packs, kill drops, and no effect on empty clicks");
            var victory = PlayUntilSettled(0, effects);
            var defeat = PlayUntilSettled(30, effects);
            Require(victory.Phase == RunPhase.Victory, $"Early sweeps clear every attack, got {victory.Phase} with {victory.TotalKills} kills at {victory.Elapsed:F1}s");
            Require(defeat.Phase == RunPhase.Defeat, $"Delayed sweeps lose the tower, got {defeat.Phase} with {defeat.TotalKills} kills at {defeat.Elapsed:F1}s");
            Require(defeat.TowerHealth == 0, "Defeat requires the tower to fall in this scenario");
            Require(victory.TotalKills == 36, "A win waits for all 36 scheduled enemies");
            Require(victory.FieldDropsOpened > 0, "Dropped pods are usable before settlement");
            log($"PASS same siege, early sweeps win at {victory.Elapsed:F1}s and delayed sweeps lose at {defeat.Elapsed:F1}s, field drops opened {victory.FieldDropsOpened}");
            VerifyTalentProgress(victory, defeat);
            log("PASS battle mastery credits once, talent gates, profile reload, and next-run stat bonuses");
            var missing = Enum.GetValues(typeof(ImpactKind)).Cast<ImpactKind>().Except(effects).ToArray();
            Require(missing.Length == 0, "Missing combat effect triggers: " + string.Join(", ", missing));
            log($"PASS all {effects.Count} battle effect triggers exercised");
            VerifyUpgrade(victory);
            log("PASS one reward choice, tower upgrade, and fresh siege");
            VerifyMistPassRun();
            log("PASS all five Mist Pass waves, settlement, return to briefing, and switching back to the marsh");
            VerifyDefeatSettlement();
            log("PASS defeat settlement preserves rewards until departure and returns to the same stage");
            VerifyExpandedProgression();
            log("PASS legacy three-clear save opens stage four and preserves the order; route pressure and enemy roster escalate");
            VerifyCampaign();
            log("PASS fresh and legacy profiles, explicit settlement continuation, eight-stage completion and three boss reinforcement encounters");
        }

        private static void VerifyPortraitLayout()
        {
            var viewport = new PortraitLayout.Viewport(390, 844, 12, 45, 366, 765);
            var camera = new PortraitLayout.BattleCamera(viewport);
            var tower = camera.ToCanvas(BattleRun.TowerPosition);
            Require(Math.Abs(tower.X - 270) < 0.01f, "The beacon is centered across the portrait arena");
            var leftSpawn = camera.ToCanvas(new Point(24, 250));
            var rightSpawn = camera.ToCanvas(new Point(896, 250));
            Require(leftSpawn.Y < tower.Y && tower.Y < rightSpawn.Y && Math.Abs(leftSpawn.X - rightSpawn.X) < 0.01f,
                "The former side entrances appear above and below the tower");
            var other = new Point(390, 65);
            var displayed = camera.ToCanvas(other);
            Require(camera.ToWorld(displayed).DistanceSquared(other) < 0.001f, "Touch coordinates invert the battle projection");
            float original = other.DistanceSquared(BattleRun.TowerPosition);
            float drawn = displayed.DistanceSquared(tower);
            Require(Math.Abs(drawn / original - camera.Scale * camera.Scale) < 0.001f,
                "Rotating the arena preserves the circular cursor reach");

            var centered = viewport.ToCanvas(new Point(195, 427.5f));
            Require(centered.DistanceSquared(new Point(270, 480)) < 0.001f,
                "Portrait pointer and canvas are centered inside the inset safe area");
            Require(viewport.Left >= 12 && viewport.Top >= 45 && viewport.Left + 540 * viewport.Scale <= 378.01f &&
                viewport.Top + 960 * viewport.Scale <= 810.01f, "The full canvas fits inside the safe area");

            var narrow = new PortraitLayout.Viewport(420, 820, 0, 0, 420, 820);
            var fullCamera = new PortraitLayout.BattleCamera(narrow);
            var topLeft = narrow.ToCanvas(new Point(0, 0));
            var bottomRight = narrow.ToCanvas(new Point(420, 820));
            Require(topLeft.Y < 0 && bottomRight.Y > PortraitLayout.Height && fullCamera.Scale > 1.15f,
                "The battle draws past the fixed menu canvas on a tall screen and uses a closer camera");
            foreach (var layout in new[] { viewport, narrow })
            {
                var zoom = new PortraitLayout.BattleCamera(layout);
                var lootTopLeft = zoom.ToCanvas(new Point(BattleRun.DropEndInset, BattleRun.ArenaHeight - BattleRun.DropSideInset));
                var lootBottomRight = zoom.ToCanvas(new Point(BattleRun.ArenaWidth - BattleRun.DropEndInset, BattleRun.DropSideInset));
                Require(lootTopLeft.X >= layout.SafeLeft + 16 && lootTopLeft.Y >= layout.SafeTop + 16 &&
                    lootBottomRight.X <= layout.SafeLeft + layout.SafeWidth - 16 &&
                    lootBottomRight.Y <= layout.SafeTop + layout.SafeHeight - 16,
                    "Edge drops remain inside the safe area with room for their hit targets");
            }
        }

        private static void VerifySupplySelection()
        {
            var empty = new BattleRun();
            empty.TryStart();
            Advance(empty, 16);
            Require(empty.Pods.Count == 0, "A baseline siege with no order and no talents receives no free pods");

            var prep = new BattleRun(TalentProgress.Load("v1|18|1"));
            Require(prep.Talents.Mastery == 18 && prep.Talents.IsOwned(TalentId.Kindling) &&
                prep.Talents.Gold == 12, "A previous profile retains its learned talents and receives the initial gold");
            Require(!prep.TryBuyPack(PackKind.Alliance), "The alliance box requires its talent");
            Require(prep.TryBuyPack(PackKind.Ward) && prep.TryBuyPack(PackKind.Hunt) &&
                prep.Talents.Gold == 6 && prep.Pods.Count == 0, "Purchase spends gold and queues unopened packs");
            var restored = new BattleRun(TalentProgress.Load(prep.Talents.Save()));
            Require(restored.TryRefundPacks() && restored.Talents.Gold == 12 && restored.Talents.Order.Count == 0,
                "A reloaded pending order can be refunded exactly once");
            Require(!restored.TryRefundPacks(), "Refunding a second time cannot mint any gold");
            for (int i = 0; i < 3; i++) Require(restored.TryBuyPack(PackKind.Ward), "Buy within the session stock");
            Require(restored.Talents.Gold == 3 && !restored.TryBuyPack(PackKind.Ward),
                "A fourth pack is rejected even if the gold covers it");
            Require(!restored.TryBuyPack(PackKind.Ember), "Buying a pack cannot make gold negative");

            var ordered = new BattleRun(TalentProgress.Load(prep.Talents.Save()));
            ordered.TryStart();
            Require(ordered.Pods.Count == 1 && ordered.Pods[0].PurchasedPack == PackKind.Ward,
                "The first order enters the field alone");
            Advance(ordered, ordered.DeploymentDuration);
            Require(ordered.Pods.Count == 2 && ordered.Pods[1].PurchasedPack == PackKind.Hunt && ordered.Units.Count == 0,
                "All bought packs land in order before enemies spawn");
            Require(!ordered.TryBuyPack(PackKind.Ward) && !ordered.TryRefundPacks(),
                "Buying and refunding closes when combat begins");

            var profile = TalentProgress.Load("v3|93|0|12||1");
            var withSupply = new BattleRun(profile);
            Require(withSupply.TryLearnTalent(TalentId.Kindling) && withSupply.TryLearnTalent(TalentId.Logistics) &&
                withSupply.TryLearnTalent(TalentId.CampDiscount) && withSupply.TryLearnTalent(TalentId.Foraging), "Learn the periodic delivery talent");
            withSupply.TryStart();
            Advance(withSupply, 14.5f);
            Require(withSupply.Pods.Count == 0, "The periodic drop first waits for its configured interval");
            Advance(withSupply, 15.15f);
            Require(withSupply.Pods.Count == 1 && !withSupply.Pods[0].IsDrop &&
                !withSupply.Pods[0].PurchasedPack.HasValue, "The periodic supply enters only with the talent");

            var fortressOrder = new BattleRun(TalentProgress.Load("v3|100|1|12||1"), new Random(1));
            foreach (var id in new[] { TalentId.Logistics, TalentId.CampDiscount, TalentId.Foraging, TalentId.AllianceBox })
                Require(fortressOrder.TryLearnTalent(id), "Unlock the alliance box via its logistics prerequisites");
            Require(fortressOrder.TryBuyPack(PackKind.Alliance), "The unlocked alliance box can be ordered");
            fortressOrder.TryStart();
            Advance(fortressOrder, fortressOrder.DeploymentDuration);
            var box = fortressOrder.Pods.Single();
            fortressOrder.ClickCursor(box.Position);
            Require(fortressOrder.PodsOpened == 1 && fortressOrder.Units.Select(unit => unit.Kind).Distinct().Count() == 2,
                "One alliance box recruits two distinct heroes");
            Advance(fortressOrder, 80);
            Require(fortressOrder.GoldIncome >= 14 && fortressOrder.Talents.Gold == 6 + fortressOrder.GoldIncome,
                "Settlement replenishes gold once and includes the salary talent");
        }

        private static void VerifyPackFlight()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt, PackKind.Ember);
            Advance(run, 0.41f);
            Require(run.Pods.Count == 3 && Math.Abs(run.DeploymentDuration - 0.91f) < 0.001f,
                "Different launch times retain the original ready-to-open schedule");
            var first = run.Pods[0];
            var second = run.Pods[1];
            Require(Math.Abs(first.LandAt - 0.55f) < 0.001f && Math.Abs(second.LandAt - 0.73f) < 0.001f &&
                Math.Abs((first.LandAt - first.LaunchAt) - (second.LandAt - second.LaunchAt)) > 0.08f,
                "Opening packs cover their flight paths at different speeds");

            var origin = new Point(45, -30);
            var landing = new Point(270, 350);
            var a = PortraitLayout.SamplePack(first, origin, landing, (first.LaunchAt + first.LandAt) * 0.5f, 1);
            var b = PortraitLayout.SamplePack(second, origin, landing, (second.LaunchAt + second.LandAt) * 0.5f, 1);
            Require(a.Angle * b.Angle < 0 && Math.Abs(a.Angle) > 5 && Math.Abs(b.Angle) > 5,
                "Packs in flight lean in different directions visibly");
            var contact = PortraitLayout.SamplePack(first, origin, landing, first.LandAt, 1);
            var settled = PortraitLayout.SamplePack(first, origin, landing, first.LandAt + 1, 1);
            Require(contact.Position.DistanceSquared(landing) < 0.001f && settled.Position.DistanceSquared(landing) < 0.001f &&
                Math.Abs(settled.Angle) > 4 && Math.Abs(settled.Size - 1) < 0.001f,
                "A landed pack keeps a slight tilt, settles without drift, and aligns with the hit target");

            run.ClickCursor(first.Position);
            Require(run.Pods.Contains(first), "A flying pack cannot be opened even at its future contact point");
            Advance(run, 0.66f);
            Require(run.ClickCursor(first.Position) && !run.Pods.Contains(first), "The same contact point opens a landed pack");
        }

        private static void VerifySweep()
        {
            var run = StartWithPacks(PackKind.Ward);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.First();
            Require(run.Sweep(pod.X, pod.Y, pod.X, pod.Y) == 0, "A stationary pointer cannot open a pod");
            Require(run.Sweep(pod.X - 50, pod.Y + 50, pod.X + 50, pod.Y + 50) == 0, "A stroke away from the pod misses");
            Require(run.Sweep(pod.X - 50, pod.Y, pod.X + 50, pod.Y) == 1, "A segment crossing the pod opens it");
            Require(run.Units.Any(unit => unit.IsAlly && Math.Abs(unit.X - pod.X) < 1 && Math.Abs(unit.Y - pod.Y) < 1),
                "The reinforcement arrives where the pod was cut");
            Require(run.Sweep(pod.X - 50, pod.Y, pod.X + 50, pod.Y) == 0, "A pod cannot be opened twice");
        }

        private static BattleRun PlayUntilSettled(float openingDelay, HashSet<ImpactKind> effects)
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt, PackKind.Ember);
            for (int i = 0; i < 2400 && run.Phase == RunPhase.Fighting; i++)
            {
                run.Tick(0.05f);
                foreach (var impact in run.Impacts) effects.Add(impact.Kind);
                if (run.Phase != RunPhase.Fighting || run.Elapsed < openingDelay) continue;
                foreach (var pod in run.Pods.ToArray())
                    run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            }
            Require(run.Phase != RunPhase.Fighting, "The defense settles within two minutes");
            return run;
        }

        private static void VerifyArrivals()
        {
            var run = new BattleRun();
            Require(run.TryStart(), "Start the arrival fixture");
            AdvanceWave(run, 2.65f);
            Require(run.Wave == 1 && run.Units.Count(unit => !unit.IsAlly) == 1, "Only one scout leads the first wave");
            AdvanceWave(run, 8.6f);
            Require(run.Wave == 1 && run.Units.Count(unit => !unit.IsAlly) == 4,
                "The first wave keeps its number across several arrival groups");
            Require(run.SecondsUntilArrival(2) < run.SecondsUntilArrival(3) && run.SecondsUntilArrival(3) < 2.8f,
                "Both incoming attack lanes can show their warnings before wave two");
        }

        private static void VerifyEncounterRhythm()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt, PackKind.Ember);
            AdvanceWave(run, 2.4f);
            Require(run.Wave == 0 && run.Pods.Count == 3 && run.Pods.All(pod => pod.AvailableAt(run.Elapsed)),
                "All purchased packs can be opened before the first scout");

            AdvanceWave(run, 11.5f);
            Require(run.Units.Any(unit => unit.Alive && unit.Kind == (int)Enemy.Spitter && unit.Y > 405) &&
                run.Units.Any(unit => unit.Alive && unit.Kind == (int)Enemy.Grub && unit.X > 780),
                "The second wave attacks with frontal scouts and side-lane spitters");
            AdvanceWave(run, 13.5f);
            var cursor = new Point(290, 200);
            foreach (var enemy in run.Units.Where(unit => unit.Alive))
            {
                enemy.Position = cursor;
                enemy.Health = 1;
            }
            run.ClickCursor(cursor);
            Require(run.TotalKills == 10 && run.Pods.Count(pod => pod.IsDrop) == 1,
                "The second ordinary kill reward is held for the next skirmish");
            AdvanceWave(run, 17.2f);
            var skirmish = run.Units.Where(unit => unit.Alive && !unit.IsAlly).ToArray();
            Require(run.Wave == 3 && skirmish.Length == 2 && skirmish.All(unit => unit.Kind == (int)Enemy.Grub),
                "Wave three opens with a light skirmish before its heavier enemies");
            foreach (var enemy in skirmish)
            {
                enemy.Position = cursor;
                enemy.Health = 1;
            }
            run.ClickCursor(cursor);
            AdvanceWave(run, 17.65f);
            var reinforcement = run.Pods.Where(pod => pod.IsDrop).OrderBy(pod => pod.LandAt).Last();
            Require(reinforcement.AvailableAt(run.Elapsed) && run.SecondsUntilArrival(1) >= 2,
                "Clearing the skirmish earns a landed pack with time to open it before the heavy arrives");

            AdvanceWave(run, 28.5f);
            Require(run.Wave == 3, "The fourth wave leaves a recovery window after the third wave's last group");
            foreach (var enemy in run.Units) enemy.Health = 0;
            AdvanceWave(run, 29.2f);
            Require(run.Wave == 4 && run.Units.Count(unit => unit.Alive && unit.Kind == (int)Enemy.Grub) == 3 &&
                run.Units.Count(unit => unit.Alive && unit.Kind == (int)Enemy.Brute) == 1,
                "The fourth wave opens with a cluster vulnerable to splash damage");

            for (int i = 0; i < 120 && run.Elapsed < run.DeploymentDuration + 35.5f; i++)
            {
                foreach (var enemy in run.Units) enemy.Health = 0;
                run.Tick(0.05f);
            }
            Require(run.SecondsUntilArrival(1, out bool firstWarning) <= 1 && firstWarning,
                "The first siege gate is marked before its beacon attacker appears");
            AdvanceWave(run, 36.15f);
            Require(run.Wave == 5 && run.Units.Count(unit => unit.Alive && unit.TargetsBeacon) == 1 &&
                run.Units.Any(unit => unit.Alive && unit.Kind == (int)Enemy.Brute && unit.TargetsBeacon),
                "The final wave starts with a dedicated beacon attacker");
            AdvanceWave(run, 39.8f);
            Require(!run.Units.Any(unit => unit.Kind == (int)Enemy.Warden), "The boss gives the player time to intercept the brute");
            Require(run.SecondsUntilArrival(2, out bool secondWarning) <= 1 && secondWarning,
                "A separate warning marks the boss lane");
            AdvanceWave(run, 40.2f);
            Require(run.Units.Any(unit => unit.Kind == (int)Enemy.Warden && unit.TargetsBeacon && unit.X > 870),
                "The boss arrives later from another lane");
        }

        private static void VerifyRally()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            foreach (var pod in run.Pods.ToArray()) run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            foreach (var hero in run.Units)
            {
                var start = hero.Position;
                for (int i = 0; i < 8; i++) run.Tick(0.05f);
                Require(hero.Position.DistanceSquared(BattleRun.TowerPosition) < start.DistanceSquared(BattleRun.TowerPosition),
                    "An idle hero rallies toward the beacon");
            }
        }

        private static void VerifyWardkeeper(HashSet<ImpactKind> effects)
        {
            var run = new BattleRun();
            Require(run.Stage == BattleStage.MarshPost && !run.TrySelectStage((BattleStage)99), "Briefing starts on a valid stage");
            Require(!run.TrySelectStage(BattleStage.MistPass), "A fresh campaign must earn access to the second stage");
            run.Talents.RecordStageClear(BattleStage.MarshPost);
            Require(run.TryBuyPack(PackKind.Hunt) && run.TrySelectStage(BattleStage.MistPass), "Choose the pass from briefing");
            Require(run.Talents.Order.Single() == PackKind.Hunt && run.Talents.Gold == 9, "Changing stages preserves prepaid supplies");
            Require(run.TryStart() && !run.TrySelectStage(BattleStage.MarshPost), "The stage cannot change during combat");
            AdvanceWave(run, 10.4f);
            var wardkeeper = run.Units.SingleOrDefault(unit => !unit.IsAlly && unit.Kind == (int)Enemy.Wardkeeper);
            Require(wardkeeper != null, "One wardkeeper introduces the pass's shield mechanic in wave two");
            var escorts = run.Units.Where(unit => unit.ShieldSource == wardkeeper).ToArray();
            Require(wardkeeper.ShieldHealth == 0 && escorts.Length == 2 && escorts.All(unit => unit.ShieldHealth > 0),
                "The wardkeeper shields both light escorts and leaves itself exposed");
            Require(escorts.All(unit => run.UnitCues.Any(cue => cue.Kind == UnitCueKind.WardGranted && cue.Target == unit)),
                "Both ward recipients get the ward effect");
            var escort = escorts[0];
            escort.Position = new Point(330, 260);
            wardkeeper.Position = new Point(409, 260);
            escorts[1].Position = new Point(472, 260);
            wardkeeper.Cooldown = 0;
            run.Tick(0.05f);
            Require(run.Impacts.Any(impact => impact.Time == run.Elapsed && impact.Kind == ImpactKind.WardBolt),
                "A wardkeeper firing at the beacon emits its own projectile");
            float health = escort.Health;
            float shield = escort.ShieldHealth;
            Require(run.ClickCursor(escort.Position) && escort.Health == health && escort.ShieldHealth == shield - 5,
                "A hit on a shielded escort spends shield strength before health");
            foreach (var impact in run.Impacts) effects.Add(impact.Kind);

            Advance(run, run.Elapsed + 0.25f);
            wardkeeper.Health = 5;
            Require(run.ClickCursor(wardkeeper.Position) && !wardkeeper.Alive && escort.Health == health &&
                escorts.All(unit => unit.ShieldHealth == 0 && unit.ShieldSource == null),
                "Focusing the caster removes both shields immediately without collateral damage");
            Advance(run, run.Elapsed + 0.25f);
            run.ClickCursor(escort.Position);
            Require(escort.Health == health - 5, "The same hit damages the unshielded escort");
        }

        private static void VerifyMistPassRun()
        {
            var run = new BattleRun(TalentProgress.Load("v3|3|0|12||1"), new Random(1));
            Require(run.TrySelectStage(BattleStage.MistPass), "Select the second route");
            foreach (var pack in new[] { PackKind.Ward, PackKind.Hunt, PackKind.Ember })
                Require(run.TryBuyPack(pack), "Build a balanced starting team");
            var waveFourGroup = new HashSet<Fighter>();
            var enemyKinds = new HashSet<Enemy>();
            PlayControlledBattle(run, current =>
            {
                foreach (var foe in current.Units)
                {
                    if (foe.IsAlly || !foe.Alive) continue;
                    enemyKinds.Add((Enemy)foe.Kind);
                    if (current.Wave == 4 && foe.Kind == (int)Enemy.Wardkeeper) waveFourGroup.Add(foe);
                }
            });
            Require(new[] { Enemy.Turtle, Enemy.Mote, Enemy.Worm }.All(enemyKinds.Contains), "Mist Pass introduces all three new enemies");
            Require(waveFourGroup.Count == 2, "Two wardkeepers reinforce the fourth wave");
            Require(run.Phase == RunPhase.Victory && run.TotalKills == 36 && run.FieldDropsOpened > 0,
                $"The pass can be cleared with starter packs, got {run.Phase} with {run.TotalKills} kills at {run.Elapsed:F1}s");
            Require(run.TryChooseUpgrade(Upgrade.Plating) && run.TryRestart() && run.Stage == BattleStage.MistPass &&
                run.Units.Count == 0 && run.Talents.Gold == 16 && run.TrySelectStage(BattleStage.MarshPost),
                "Settlement credits the wallet, preserves the last stage, and allows choosing the other route");
        }

        private static void VerifyPackPoolsAndDiscount()
        {
            string[] expected =
            {
                "Guard:75,Ranger:15,Medic:10", "Ranger:70,Guard:20,Spark:10",
                "Spark:70,Ranger:20,Medic:10", "Medic:75,Guard:20,Spark:5",
                "Guard:30,Ranger:25,Spark:25,Medic:20", "Monk:35,Duelist:35,Bannerman:30",
            };
            var random = new Random(1073);
            foreach (var offer in PackOffer.All)
            {
                Require(string.Join(",", offer.Pool.Select(entry => $"{entry.Role}:{entry.Weight}")) == expected[(int)offer.Kind],
                    $"Use the approved weighted pool for {offer.Name}");
                if (offer.CardCount != 2) continue;
                for (int i = 0; i < 200; i++)
                {
                    Role first = offer.Draw(random);
                    Require(offer.Draw(random, first) != first, $"No duplicate recruit in {offer.Name}");
                }
            }

            var run = new BattleRun(TalentProgress.Load("v3|600|0|12||0"));
            Require(run.TryLearnTalent(TalentId.Kindling) && run.TryLearnTalent(TalentId.Logistics) &&
                !run.TryLearnTalent(TalentId.CampDiscount) && !run.TryLearnTalent(TalentId.ScoutHaste),
                "First-clear talents require the first stage");
            run.Talents.RecordStageClear(BattleStage.MarshPost);
            Require(run.TryLearnTalent(TalentId.CampDiscount) && !run.TryLearnTalent(TalentId.AllianceBox) &&
                run.TryLearnTalent(TalentId.Foraging) && run.TryLearnTalent(TalentId.AllianceBox),
                "The alliance pack requires both the first clear and the logistics prerequisite");
            Require(run.TryLearnTalent(TalentId.ReinforcedWall) && run.TryLearnTalent(TalentId.OpeningShield) &&
                run.TryLearnTalent(TalentId.WaveRepairs) && run.TryLearnTalent(TalentId.TowerRescue) &&
                !run.TryLearnTalent(TalentId.FinalShield), "One prerequisite unlocks the rescue, and the final shield needs the second clear");
            Require(run.TryBuyPack(PackKind.Ward) && run.TryBuyPack(PackKind.Ember) && run.Talents.Gold == 6,
                "Only the first purchased pack receives the discount");
            var restored = new BattleRun(TalentProgress.Load(run.Talents.Save()));
            Require(restored.Talents.Order.SequenceEqual(run.Talents.Order) && restored.TryRefundPacks() &&
                restored.Talents.Gold == 12 && !restored.TryRefundPacks(), "Reloaded orders refund exact paid prices");

            var legacy = new BattleRun(TalentProgress.Load("v3|120|7171|5|4|0"));
            Require(legacy.Talents.IsOwned(TalentId.AllianceBox) && legacy.Talents.IsOwned(TalentId.Foraging) &&
                legacy.TryRefundPacks() && legacy.Talents.Gold == 12, "Previously unlocked talents and purchased packs survive migration");
        }

        private static void VerifyMistwatchPack()
        {
            var locked = new BattleRun();
            Require(!locked.TryBuyPack(PackKind.Mistwatch) && locked.Talents.Gold == TalentProgress.StarterGold,
                "The scout pack stays locked before the first victory");
            var run = new BattleRun(TalentProgress.Load("v3|500|0|100||1"), new Random(1));
            foreach (var talent in new[] { TalentId.Kindling, TalentId.Logistics, TalentId.ReservePack,
                TalentId.CampDiscount, TalentId.Foraging, TalentId.AllianceBox })
                Require(run.TryLearnTalent(talent), $"Learn {talent} for a full deployment");
            Require(run.TryBuyPack(PackKind.Mistwatch) && run.Talents.Gold == 95 && !run.TryBuyPack(PackKind.Mistwatch),
                "The six-coin pack receives the first-order discount, with one per battle");
            foreach (var offer in PackOffer.All.Where(offer => offer.Kind != PackKind.Mistwatch))
                for (int i = 0; i < offer.Stock; i++)
                    Require(run.TryBuyPack(offer.Kind), $"Buy the full allowance of {offer.Kind}");
            Require(run.Talents.Order.Count == 12, "The shelves support twelve possible purchases");
            var restored = new BattleRun(TalentProgress.Load(run.Talents.Save()), new Random(1));
            Require(restored.Talents.Order.SequenceEqual(run.Talents.Order) && restored.TryStart(), "A full order survives save and launch");
            Advance(restored, restored.DeploymentDuration);
            Require(restored.Pods.Count == 13, "The full order plus the talent pack has a landing spot for every pod");
            var mistwatchPod = restored.Pods.Single(pod => pod.PurchasedPack == PackKind.Mistwatch);
            Require(restored.Sweep(mistwatchPod.X - 18, mistwatchPod.Y, mistwatchPod.X + 18, mistwatchPod.Y) == 1,
                "The scout pack opens from its own slot");
            var recruits = restored.Units.Where(unit => unit.IsAlly).Select(unit => (Role)unit.Kind).ToArray();
            Require(recruits.Length == 2 && recruits.Distinct().Count() == 2 && recruits.All(role => role >= Role.Monk),
                "The scout pack recruits two different second-batch heroes");
        }

        private static void VerifyDefeatSettlement()
        {
            var run = new BattleRun(random: new Random(1));
            Require(!run.TryContinueFromSettlement(), "Briefing cannot leave a settlement");
            foreach (var pack in new[] { PackKind.Ward, PackKind.Hunt, PackKind.Ember })
                Require(run.TryBuyPack(pack), "Prepare a defense that survives long enough to earn a reward");
            PlayControlledBattle(run, current =>
            {
                if (current.TotalKills < 8) return;
                foreach (var ally in current.Units.Where(unit => unit.IsAlly)) ally.Health = 0;
            });
            Require(run.Phase == RunPhase.Defeat && run.RewardAvailable && run.TotalKills >= 8,
                "The unprepared defense can still earn an optional upgrade from a defeat");
            int mastery = run.Talents.Mastery;
            int gold = run.Talents.Gold;
            Require(run.TryContinueFromSettlement() && run.Stage == BattleStage.MarshPost &&
                run.Phase == RunPhase.Briefing && run.RewardAvailable && run.Talents.Mastery == mastery &&
                run.Talents.Gold == gold && run.Talents.ClearedStages == 0,
                "Leaving a defeat keeps its rewards and optional upgrade without unlocking the next stage");
            Require(run.TryChooseUpgrade(Upgrade.Rations) && !run.TryChooseUpgrade(Upgrade.Plating),
                "The deferred upgrade is still a single choice");
        }

        private static void VerifyExpandedProgression()
        {
            Require(BattleRun.StageCount == 8, "The campaign contains eight selectable stages");
            for (int i = 0; i < BattleRun.StageCount; i++)
            {
                var definition = BattleRun.Stages[i];
                if (i > 0)
                {
                    var previous = BattleRun.Stages[i - 1];
                    Require(definition.HealthScale > previous.HealthScale && definition.DamageScale > previous.DamageScale,
                        $"Ordinary enemies get stronger between stages {i} and {i + 1}");
                }
                for (int j = 1; j < definition.Arrivals.Length; j++)
                    Require(definition.Arrivals[j].At > definition.Arrivals[j - 1].At &&
                        definition.Arrivals[j].Number - definition.Arrivals[j - 1].Number is 0 or 1,
                        $"Stage {i + 1} schedules ordered groups and consecutive waves");
            }
            Require(BattleRun.Stages[3].Arrivals[0].Enemies.Contains(Enemy.Worm) &&
                BattleRun.Stages[4].Arrivals[0].Enemies.Contains(Enemy.Mote) &&
                BattleRun.Stages[5].Arrivals.Any(group => group.Enemies.Contains(Enemy.Turtle) && group.Enemies.Contains(Enemy.Wardkeeper)),
                "The new single-mechanic stages put the named second-batch creatures into their intended waves");

            var imported = new BattleRun(TalentProgress.Load("v4|100|0|18|0:3|3"));
            Require((int)imported.Stage == 3 && imported.Talents.ClearedStages == 3 &&
                imported.Talents.Order.SequenceEqual(new[] { PackKind.Ward }),
                "Combat23 profiles that cleared the altar resume in stage four with their pending order");

            for (int stage = 3; stage < BattleRun.StageCount; stage++)
            {
                Require(imported.TrySelectStage((BattleStage)stage), $"Unlock stage {stage + 1} after clearing the previous one");
                Require(!imported.TrySelectStage((BattleStage)(stage + 1)), "Clearing a stage cannot unlock two routes");
                imported.Talents.RecordStageClear(imported.Stage);
            }
            Require(new BattleRun(TalentProgress.Load(imported.Talents.Save())).IsFinalStage,
                "The fully cleared profile reopens at the last stage");
        }

        private static void VerifyCampaign()
        {
            var legacy = new BattleRun(TalentProgress.Load("v2|29|1|26|0,2"));
            Require(legacy.Stage == BattleStage.MarshPost && legacy.Talents.IsOwned(TalentId.Kindling) &&
                legacy.Talents.Mastery == 29 && legacy.Talents.Gold == 26 && legacy.Talents.Order.Count == 2,
                "A previous save carries its talents, balance and order into the new campaign");

            var failure = new BattleRun();
            failure.TryStart();
            Advance(failure, 90);
            Require(failure.Phase == RunPhase.Defeat && !failure.TryAdvanceStage() && failure.TryRestart() &&
                failure.Stage == BattleStage.MarshPost && !failure.TrySelectStage(BattleStage.MistPass),
                "Losing does not advance the campaign or unlock the next stage");

            var run = new BattleRun(random: new Random(1));
            var summonStages = new HashSet<BattleStage>();
            var lateEnemies = new HashSet<Enemy>();
            for (int i = 0; i < BattleRun.StageCount; i++)
            {
                var stage = (BattleStage)i;
                Require(run.Phase == RunPhase.Briefing && run.Stage == stage, "Every stage begins in its own preparation screen");
                PrepareCampaignTalents(run);
                if (run.RewardAvailable)
                    Require(run.TryChooseUpgrade(i % 3 == 0 ? Upgrade.Rations : Upgrade.Plating),
                        "An optional upgrade can be chosen in the next briefing");
                foreach (var pack in new[] { PackKind.Ward, PackKind.Hunt, PackKind.Ember })
                    Require(run.TryBuyPack(pack), "The wallet supports a new order at the next stage");
                if (i >= 3) Require(run.TryBuyPack(PackKind.Mistwatch), "Deploy the chapter-one reinforcement pack");
                if (i >= 5) Require(run.TryBuyPack(PackKind.Herbal), "Bring a medic pack to the heavy encounters");

                PlayControlledBattle(run, current =>
                {
                    if (i >= 3)
                        foreach (var unit in current.Units)
                            if (!unit.IsAlly) lateEnemies.Add((Enemy)unit.Kind);
                    if (!current.BossReinforcementsPending || !summonStages.Add(stage)) return;
                    Require(current.Wave == current.WaveCount && current.SecondsUntilArrival(1) <= 2.61f &&
                        current.SecondsUntilArrival(3) <= 2.61f, "Both gates warn the player when the boss calls help");
                    Require(current.UnitCues.Any(cue => cue.Kind == UnitCueKind.BossCall && cue.Target.Kind == (int)Enemy.Warden),
                        "The reinforcement warning gets a cue on the active boss");
                });
                Require(run.Phase == RunPhase.Victory && run.Talents.ClearedStages == i + 1,
                    $"The campaign clears {stage} in order, got {run.Phase}, {run.TotalKills} kills, at {run.Elapsed:F1}s");
                int scheduledEnemies = run.Encounter.Arrivals.Sum(group => group.Enemies.Length) +
                    run.Encounter.Reinforcements.Sum(group => group.Enemies.Length);
                Require(run.TotalKills == scheduledEnemies, $"Clear every arrival and reinforcement in {stage}");
                var restored = new BattleRun(TalentProgress.Load(run.Talents.Save()));
                Require(restored.Stage == (BattleStage)Math.Min(i + 1, BattleRun.StageCount - 1) &&
                    restored.Talents.ClearedStages == run.Talents.ClearedStages && restored.Talents.Gold == run.Talents.Gold,
                    "Reopening the campaign resumes at the next preparation screen with progress and balance");
                int creditedGold = run.Talents.Gold;
                int creditedMastery = run.Talents.Mastery;
                float finishedAt = run.Elapsed;
                run.Tick(0.1f);
                Require(run.Stage == stage && run.Phase == RunPhase.Victory && run.Elapsed == finishedAt &&
                    run.Talents.Gold == creditedGold && run.Talents.Mastery == creditedMastery,
                    "Victory stays on the completed stage without another reward or advancing a wave");
                if (run.IsFinalStage) break;

                Require(run.TryContinueFromSettlement() && run.Phase == RunPhase.Briefing && run.Units.Count == 0 &&
                    run.Pods.Count == 0 && run.RewardAvailable && run.Stage == (BattleStage)(i + 1) &&
                    !run.TryContinueFromSettlement(), "Continuing exactly once opens the next preparation screen with the optional upgrade");
            }
            Require(summonStages.SetEquals(new[] { BattleStage.RootAltar, BattleStage.TwinGates, BattleStage.DeepRoot }) &&
                lateEnemies.Contains(Enemy.Worm) && lateEnemies.Contains(Enemy.Mote) && lateEnemies.Contains(Enemy.Turtle),
                "Later combat uses all second-batch monsters and the intended boss reinforcements");
            Require(run.IsFinalStage && run.WaveCount == 6 && !run.RewardAvailable && !run.TryAdvanceStage(),
                "The six-wave finale settles after the last reinforcement, without a ninth stage");
            Require(run.TryContinueFromSettlement() && run.Stage == BattleStage.DeepRoot && run.TrySelectStage(BattleStage.MarshPost),
                "Continuing after the finale opens the map with completed stages available for replay");
        }

        private static void PrepareCampaignTalents(BattleRun run)
        {
            foreach (var id in new[] { TalentId.Kindling, TalentId.Crystal, TalentId.Hardwood, TalentId.HonedBlades,
                TalentId.Logistics, TalentId.ReservePack, TalentId.ReinforcedWall, TalentId.QuickPulse, TalentId.ReflexDrill,
                TalentId.CampDiscount, TalentId.Foraging, TalentId.OpeningShield, TalentId.WidePulse, TalentId.Bastion,
                TalentId.WaveRepairs, TalentId.PackProtection, TalentId.ScoutHaste, TalentId.GuardReach, TalentId.RangerRange })
            {
                if (!run.Talents.IsOwned(id)) run.TryLearnTalent(id);
            }
        }

        private static void PlayControlledBattle(BattleRun run, Action<BattleRun> sample)
        {
            Require(run.TryStart(), "Depart for the selected route");
            for (int tick = 0; tick < 2400 && run.Phase == RunPhase.Fighting; tick++)
            {
                run.Tick(0.05f);
                foreach (var pod in run.Pods.ToArray())
                {
                    if (run.Elapsed >= pod.LandAt + (pod.IsDrop ? 1.1f : 0.25f))
                        run.Sweep(pod.X - 26, pod.Y, pod.X + 26, pod.Y);
                }
                sample(run);
                if (tick % 11 != 0) continue;
                var target = run.Units.Where(unit => !unit.IsAlly && unit.Alive &&
                        unit.Position.DistanceSquared(BattleRun.TowerPosition) < 260 * 260)
                    .OrderByDescending(unit => unit.TargetsBeacon)
                    .ThenByDescending(unit => unit.Kind == (int)Enemy.Wardkeeper && run.Units.Any(escort => escort.ShieldSource == unit))
                    .ThenBy(unit => unit.Position.DistanceSquared(BattleRun.TowerPosition)).FirstOrDefault();
                if (target != null) run.ClickCursor(target.Position);
            }
        }

        private static void VerifySeparation()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            foreach (var pod in run.Pods.ToArray()) run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            foreach (var hero in run.Units) hero.Position = new Point(380, 220);
            run.Tick(0.05f);
            Require(run.Units[0].Position.DistanceSquared(run.Units[1].Position) >= 23 * 23,
                "Overlapping allies move apart within one simulation tick");
        }

        private static void VerifyWalkTilt()
        {
            var run = StartWithPacks(PackKind.Ward);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.First();
            run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            var hero = run.Units.Single();
            float left = 0;
            float right = 0;
            for (int i = 0; i < 20; i++)
            {
                run.Tick(0.05f);
                left = Math.Min(left, hero.WalkTilt);
                right = Math.Max(right, hero.WalkTilt);
            }
            Require(left < -4 && right > 4, "A moving hero tilts in both directions");
            AdvanceWave(run, 2.7f);
            Require(Math.Abs(hero.WalkTilt) < 0.5f, "A hero straightens after reaching their rally point");
            var enemy = run.Units.Single(unit => !unit.IsAlly);
            left = right = 0;
            for (int i = 0; i < 16; i++)
            {
                run.Tick(0.05f);
                left = Math.Min(left, enemy.WalkTilt);
                right = Math.Max(right, enemy.WalkTilt);
            }
            Require(left < -4 && right > 4, "A moving enemy tilts in both directions");
        }

        private static void VerifyTargetDistribution()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            foreach (var pod in run.Pods.ToArray()) run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            AdvanceWave(run, 5.05f);
            var enemies = run.Units.Where(unit => !unit.IsAlly).ToArray();
            enemies[0].Health = 0;
            enemies[1].Position = new Point(421, 250);
            enemies[2].Position = new Point(493, 250);
            enemies[1].Cooldown = enemies[2].Cooldown = 10;
            var guard = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Guard);
            var ranger = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Ranger);
            guard.Position = new Point(390, 250);
            ranger.Position = new Point(455, 250);
            guard.Cooldown = ranger.Cooldown = 0;
            float nearerHealth = enemies[1].Health;
            float fartherHealth = enemies[2].Health;
            run.Tick(0.05f);
            Require(enemies[1].Health < nearerHealth && enemies[2].Health < fartherHealth,
                "Both opponents take damage when the ranger can leave the closer target to the guard");
        }

        private static void VerifyGuardIntercept()
        {
            var run = StartWithPacks(PackKind.Ward, PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            foreach (var pod in run.Pods.ToArray()) run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            AdvanceWave(run, 2.65f);
            var guard = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Guard);
            var ranger = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Ranger);
            var enemy = run.Units.Single(unit => !unit.IsAlly);
            guard.Position = new Point(372, 250);
            ranger.Position = new Point(341, 222);
            guard.Cooldown = ranger.Cooldown = 10;
            enemy.Position = new Point(341, 250);
            enemy.Cooldown = 0;
            run.Tick(0.05f);
            Require(guard.Health < guard.MaxHealth && ranger.Health == ranger.MaxHealth,
                "A nearby guard intercepts the scout");
            Require(run.UnitCues.Any(cue => cue.Kind == UnitCueKind.GuardIntercept && cue.Target == guard && cue.Time == run.Elapsed),
                "Only the guard that redirected the attack gets its intercept cue");
        }

        private static void VerifyUnitCues()
        {
            var run = new BattleRun();
            Require(run.TryStart(), "Start the combat cue fixture");
            var roster = (List<Fighter>)run.Units;
            var monk = new Fighter(true, (int)Role.Monk, 120, 10, 65, 0, 1, new Point(413, 216), 0);
            var banner = new Fighter(true, (int)Role.Bannerman, 120, 10, 65, 0, 1, new Point(392, 222), 1) { Cooldown = 10 };
            var turtle = new Fighter(false, (int)Enemy.Turtle, 120, 10, 52, 0, 1, new Point(413, 262), 2) { Cooldown = 10 };
            roster.AddRange(new[] { monk, banner, turtle });
            for (int strike = 1; strike <= 3; strike++)
            {
                monk.Cooldown = 0;
                run.Tick(0.05f);
                Require(run.UnitCues.Count(cue => cue.Kind == UnitCueKind.BellEcho) == (strike == 3 ? 1 : 0),
                    "The bell echo is emitted only on the additional third strike");
                Require(run.UnitCues.Any(cue => cue.Kind == UnitCueKind.BannerTempo && cue.Target == monk && cue.Time == run.Elapsed),
                    "The attack cadence cue goes to the ally receiving faster recovery");
            }
            Require(run.UnitCues.Any(cue => cue.Kind == UnitCueKind.ArmorDeflect && cue.Target == turtle),
                "Regular strikes against the turtle produce shell deflection");
            var duelist = new Fighter(true, (int)Role.Duelist, 120, 12, 65, 0, 1, new Point(432, 230), 3) { Cooldown = 0 };
            roster.Add(duelist);
            run.Tick(0.05f);
            Require(run.UnitCues.Any(cue => cue.Kind == UnitCueKind.ArmorPierce && cue.Target == turtle && cue.Time == run.Elapsed) &&
                !run.UnitCues.Any(cue => cue.Kind == UnitCueKind.ArmorDeflect && cue.Time == run.Elapsed),
                "A piercing strike yields shell fragments instead of deflection");

            roster.Clear();
            var mote = new Fighter(false, (int)Enemy.Mote, 120, 10, 150, 0, 1, new Point(413, 323), 0) { Cooldown = 0 };
            roster.AddRange(new[] { monk, mote });
            monk.Cooldown = 10;
            run.Tick(0.05f);
            var contact = run.RangedContacts.Single(hit => hit.Emitter == mote);
            var chill = run.UnitCues.Single(cue => cue.Kind == UnitCueKind.Chill);
            Require(chill.Target == monk && chill.Time == contact.ArrivesAt && monk.SlowVisibleAt == contact.ArrivesAt &&
                monk.SlowedUntil > run.Elapsed && chill.Time > run.Elapsed,
                "The chill cue and tint start at ranged contact while the combat timer starts on the simulation tick");

            var siege = StartWithPacks(PackKind.Ward);
            Advance(siege, siege.DeploymentDuration);
            var pod = siege.Pods.Single();
            var siegeRoster = (List<Fighter>)siege.Units;
            siegeRoster.Add(new Fighter(false, (int)Enemy.Worm, 120, 10, 60, 0, 1, new Point(pod.X - 34, pod.Y), 0) { Cooldown = 0 });
            siegeRoster.Add(new Fighter(false, (int)Enemy.Brute, 120, 10, 60, 0, 1, new Point(425, 250), 1, true) { Cooldown = 0 });
            siege.Tick(0.05f);
            Require(siege.UnitCues.Any(cue => cue.Kind == UnitCueKind.PackBite && cue.Position.DistanceSquared(pod.Position) < 1) &&
                siege.UnitCues.Any(cue => cue.Kind == UnitCueKind.BeaconBash && cue.Position.DistanceSquared(BattleRun.TowerPosition) < 1),
                "Supply bites and beacon strikes move their feedback off units and onto the damaged object");
        }

        private static void VerifyMeleeFacingAndHealing()
        {
            var run = new BattleRun();
            Require(run.TryStart(), "Start the facing fixture");
            var roster = (List<Fighter>)run.Units;
            var duelist = new Fighter(true, (int)Role.Duelist, 120, 10, 70, 0, 1, new Point(414, 250), 0) { Cooldown = 0 };
            var enemy = new Fighter(false, (int)Enemy.Grub, 120, 10, 55, 0, 1, new Point(414, 205), 1) { Cooldown = 10 };
            roster.AddRange(new[] { duelist, enemy });
            run.Tick(0.05f);
            Require(duelist.LastAttackAt == run.Elapsed && duelist.LastAttackFacesRight,
                "An attack toward the right of the portrait camera captures right facing");
            enemy.Position = new Point(414, 295);
            run.Tick(0.05f);
            Require(!duelist.FacingRight && duelist.LastAttackFacesRight,
                "Retargeting across the attacker does not flip the strike that already started");
            duelist.Cooldown = 0;
            run.Tick(0.05f);
            Require(duelist.LastAttackAt == run.Elapsed && !duelist.LastAttackFacesRight,
                "The next strike captures the left facing");

            var medic = new Fighter(true, (int)Role.Medic, 120, 10, 120, 0, 1, new Point(400, 274), 2) { Cooldown = 0 };
            roster.Add(medic);
            duelist.Health -= 28;
            run.Tick(0.05f);
            var heal = run.Impacts.Single(impact => impact.Kind == ImpactKind.Heal);
            Require(heal.Target == duelist && heal.Time == duelist.LastHealAt && duelist.Health == 106 &&
                medic.LastHealAt < 0 && enemy.LastHealAt < 0,
                "The healing pulse belongs only to the unit that actually recovers health");
        }

        private static void VerifySingleSparkShot()
        {
            var run = StartWithPacks(PackKind.Ember);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.Single();
            run.Sweep(pod.X - 30, pod.Y, pod.X + 30, pod.Y);
            AdvanceWave(run, 5.15f);
            var spark = run.Units.Single(unit => unit.IsAlly);
            Require(spark.Kind == (int)Role.Spark, "The fixture opens a spark hero");
            spark.Position = new Point(427, 250);
            spark.Cooldown = 0;
            var targets = run.Units.Where(unit => !unit.IsAlly).ToArray();
            for (int i = 0; i < targets.Length; i++)
            {
                targets[i].Position = new Point(496, 223 + i * 27);
                targets[i].Cooldown = 10;
            }
            float[] health = targets.Select(unit => unit.Health).ToArray();
            run.Tick(0.05f);
            Require(targets.Length == 3 && targets.Select((unit, i) => unit.Health < health[i]).All(hit => hit),
                "The same single cast still deals its splash damage");
            Require(run.Impacts.Count(impact => impact.Time == run.Elapsed && impact.Kind == ImpactKind.Ember) == 1,
                "Splash damage does not spawn extra fireball sprites");
            Require(run.RangedContacts.Count == 3 && run.RangedContacts.Count(contact => contact.Primary) == 1 &&
                run.RangedContacts.Select(contact => contact.ArrivesAt).Distinct().Count() == 1,
                "The fireball and all splash targets use one arrival");
        }

        private static void VerifyRangedPresentation()
        {
            var run = StartWithPacks(PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.Single();
            run.Sweep(pod.X - 30, pod.Y, pod.X + 30, pod.Y);
            AdvanceWave(run, 2.7f);
            var ranger = run.Units.Single(unit => unit.IsAlly);
            var escort = run.Units.Single(unit => !unit.IsAlly);
            ranger.Position = new Point(421, 250);
            ranger.Cooldown = 0;
            escort.Position = new Point(517, 250);
            escort.Cooldown = 10;
            escort.ShieldHealth = 3;
            escort.Health = 1;
            run.Tick(0.05f);
            Require(!escort.Alive && escort.ShieldHealth == 0, "The arrow still spends shield health and kills on the simulation tick");
            Require(!run.Impacts.Any(impact => impact.Time == run.Elapsed &&
                impact.Kind is ImpactKind.WardBlock or ImpactKind.Dissolve),
                "A ranged break and death must not emit immediate feedback while the arrow is airborne");
            var shot = run.Impacts.Single(impact => impact.Kind == ImpactKind.Arrow);
            var contact = run.RangedContacts.Single();
            Require(shot.Target == escort, "The arrow tracks the damaged escort");
            Require(contact.ArrivesAt == shot.ArrivesAt, "The arrow and the damage share an arrival timestamp");
            Require(contact.ArrivesAt > run.Elapsed && run.IsRangedWardBreak(0), "The shield breaks when the arrow finishes flying");
            var before = run.FighterVisual(escort, contact.ArrivesAt - 0.005f);
            var after = run.FighterVisual(escort, contact.ArrivesAt);
            Require(before.Health == 1 && before.Shield == 3 && before.HurtAt < 0,
                "The last visible health and shield stay up until impact");
            Require(after.Health == 0 && after.Shield == 0 && after.HurtAt == contact.ArrivesAt,
                "On impact the shield empties and the target can enter its death pose");
            Require(run.SettlementPresentationEnd() > contact.ArrivesAt, "Settlement leaves time for the final impact to be seen");
        }

        private static void VerifyOverlappingRangedHits()
        {
            var run = StartWithPacks(PackKind.Hunt, PackKind.Ember);
            Advance(run, run.DeploymentDuration);
            foreach (var pod in run.Pods.ToArray()) run.Sweep(pod.X - 30, pod.Y, pod.X + 30, pod.Y);
            AdvanceWave(run, 2.7f);
            var ranger = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Ranger);
            var spark = run.Units.Single(unit => unit.IsAlly && unit.Kind == (int)Role.Spark);
            var escort = run.Units.Single(unit => !unit.IsAlly);
            ranger.Position = new Point(374, 250);
            ranger.Cooldown = 0;
            spark.Position = new Point(495, 250);
            spark.Cooldown = 0.09f;
            escort.Position = new Point(520, 250);
            escort.ShieldHealth = 15;
            escort.Cooldown = 10;
            run.Tick(0.05f);
            run.Tick(0.05f);

            var arrow = run.RangedContacts[0];
            var ember = run.RangedContacts[1];
            Require(arrow.Projectile == ImpactKind.Arrow && ember.Projectile == ImpactKind.Ember && ember.ArrivesAt < arrow.ArrivesAt,
                "The ember fires later but arrives first from closer range");
            Require(run.FighterVisual(escort, run.Elapsed).Shield == 15 &&
                run.FighterVisual(escort, ember.ArrivesAt).Shield == 12 &&
                run.FighterVisual(escort, arrow.ArrivesAt).Shield == 0,
                "Visible shield loss follows contact order when projectile flights cross");
            Require(run.IsRangedWardBreak(0) && !run.IsRangedWardBreak(1), "Only the final visible shield hit displays shards");
        }

        private static void VerifyMedicProjectile(HashSet<ImpactKind> effects)
        {
            var run = StartWithPacks(PackKind.Herbal);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.Single();
            run.Sweep(pod.X - 30, pod.Y, pod.X + 30, pod.Y);
            AdvanceWave(run, 2.7f);
            var medic = run.Units.Single(unit => unit.IsAlly);
            var target = run.Units.Single(unit => !unit.IsAlly);
            medic.Position = new Point(420, 250);
            target.Position = new Point(490, 240);
            medic.Cooldown = 0;
            run.Tick(0.05f);
            Require(run.Impacts.Any(impact => impact.Time == run.Elapsed && impact.Kind == ImpactKind.Tincture),
                "The medic launches a tincture sprite when attacking an enemy");
            foreach (var impact in run.Impacts) effects.Add(impact.Kind);
        }

        private static void VerifyPodPressure()
        {
            var run = StartWithPacks(PackKind.Ward);
            AdvanceWave(run, 2.65f);
            var pod = run.Pods.First();
            var enemy = run.Units.Single(unit => !unit.IsAlly);
            enemy.Position = new Point(pod.X - 32, pod.Y);
            enemy.Cooldown = 0;
            run.Tick(0.05f);
            Require(run.Impacts.Any(impact => impact.Kind == ImpactKind.EnemyHit && impact.To.DistanceSquared(pod.Position) < 1),
                "A scout may hit a nearby landed supply pod");
            Require(run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y) == 1, "A damaged pod remains usable");
        }

        private static void VerifySpitterStandoff()
        {
            var run = StartWithPacks(PackKind.Hunt);
            Advance(run, run.DeploymentDuration);
            var pod = run.Pods.Single(item => item.Role == Role.Ranger);
            run.Sweep(pod.X - 35, pod.Y, pod.X + 35, pod.Y);
            AdvanceWave(run, 11.25f);
            var spitter = run.Units.First(unit => !unit.IsAlly && unit.Kind == (int)Enemy.Spitter);
            var ranger = run.Units.Single(unit => unit.IsAlly);
            foreach (var unit in run.Units)
                if (!unit.IsAlly && unit != spitter) unit.Health = 0;
            ranger.Position = new Point(410, 250);
            ranger.Cooldown = 10;
            spitter.Position = new Point(518, 250);
            spitter.Cooldown = 0;
            float health = ranger.Health;
            run.Tick(0.05f);
            Require(ranger.Health < health && spitter.Position.DistanceSquared(ranger.Position) > 100 * 100,
                "A spitter in reach fires without approaching the ranger");
            Require(run.RangedContacts.Any(contact => contact.Projectile == ImpactKind.Spore && contact.Target == ranger),
                "The spitter records a presentation contact for the target it damaged");
            var hit = run.RangedContacts.Single(contact => contact.Projectile == ImpactKind.Spore && contact.Target == ranger);
            Require(run.FighterVisual(ranger, run.Elapsed).Health == health &&
                run.FighterVisual(ranger, hit.ArrivesAt).Health == ranger.Health,
                "Spore damage stays visually pending until the projectile reaches the ranger");
        }

        private static void Advance(BattleRun run, float until)
        {
            while (run.Phase == RunPhase.Fighting && run.Elapsed < until) run.Tick(0.05f);
        }

        private static void AdvanceWave(BattleRun run, float waveTime) => Advance(run, run.DeploymentDuration + waveTime);

        private static BattleRun StartWithPacks(params PackKind[] packs)
        {
            var run = new BattleRun(random: new Random(1));
            foreach (var pack in packs) Require(run.TryBuyPack(pack), $"Queue {pack} for the fixture");
            Require(run.TryStart(), "Begin the siege with the queued packs");
            return run;
        }

        private static void VerifyCursor(HashSet<ImpactKind> effects)
        {
            var empty = new BattleRun();
            empty.TryStart();
            Require(empty.ClickCursor(BattleRun.TowerPosition) && empty.Impacts.Count == 0,
                "Clicking an empty area leaves no extra cursor effect");
            for (int i = 0; i < 15; i++) empty.Tick(0.05f, BattleRun.TowerPosition);
            Require(empty.Impacts.Count == 0, "A stationary cursor also leaves no pulse effect in an empty area");

            var hover = new BattleRun();
            var outside = new Point(-50, 250);
            Require(!hover.ClickCursor(new Point(214, 214)), "The cursor cannot attack before combat starts");
            hover.TryBuyPack(PackKind.Ward);
            hover.TryStart();
            Require(!hover.ClickCursor(outside), "The cursor cannot attack outside the arena");
            var first = hover.Pods.First();
            hover.Tick(0.05f, first.Position);
            Require(hover.PodsOpened == 0, "The automatic cursor waits for its first pulse");
            for (int i = 0; i < 14; i++) hover.Tick(0.05f, first.Position);
            Require(hover.PodsOpened == 1 && hover.Units.Single().IsAlly,
                "A stationary cursor opens a landed pod without a button press");
            foreach (var impact in hover.Impacts) effects.Add(impact.Kind);

            var click = StartWithPacks(PackKind.Ward);
            AdvanceWave(click, 2.65f);
            var pod = click.Pods.First();
            var scout = click.Units.Single();
            scout.Position = new Point(pod.X + 12, pod.Y);
            Require(click.ClickCursor(pod.Position), "A click triggers immediately in combat");
            Require(click.PodsOpened == 1 && scout.Health < scout.MaxHealth,
                "A single area click can open a pod and damage a nearby enemy");
            float remaining = scout.Health;
            Require(!click.ClickCursor(pod.Position) && scout.Health == remaining,
                "Multiple down events at the same time cannot multiply the pulse");
            foreach (var impact in click.Impacts) effects.Add(impact.Kind);

            // Move the scout clear of the recruited guard to isolate the automatic pulse.
            var ally = click.Units.Single(unit => unit.IsAlly);
            ally.Health = 0;
            scout.Position = new Point(270, 250);
            scout.Health = 1;
            for (int i = 0; i < 15; i++) click.Tick(0.05f, scout.Position);
            Require(!scout.Alive && click.TotalKills == 1, "A stationary cursor can finish an enemy");
            AdvanceWave(click, 7.48f);
            Require(click.TotalKills == 1 && !click.Pods.Any(item => item.IsDrop),
                "Ordinary kills have not yet reached the drop threshold");
            foreach (var enemy in click.Units.Where(unit => !unit.IsAlly))
            {
                enemy.Position = new Point(26, 21);
                enemy.Health = 1;
            }
            click.ClickCursor(new Point(26, 21));
            Require(click.TotalKills == 4 && click.Pods.Any(item => item.IsDrop),
                "Cursor kills use the ordinary kill count and field drop rules");
            var edgeDrop = click.Pods.Single(item => item.IsDrop);
            Require(edgeDrop.X >= BattleRun.DropEndInset && edgeDrop.Y >= BattleRun.DropSideInset,
                "A kill at the map edge drops its pack inside the collectible region");

            var landing = StartWithPacks(PackKind.Ember);
            var falling = landing.Pods.Single(item => item.Role == Role.Spark);
            landing.ClickCursor(falling.Position);
            Require(landing.Pods.Contains(falling), "Clicking a falling pod cannot open it before it lands");
            Advance(landing, landing.DeploymentDuration);
            landing.ClickCursor(falling.Position);
            Require(!landing.Pods.Contains(falling), "The same pod can be clicked after landing");
        }

        private static void VerifyUpgrade(BattleRun run)
        {
            float initialTower = run.MaxTowerHealth;
            Require(run.RewardAvailable && run.TryChooseUpgrade(Upgrade.Plating), "Victory grants an upgrade choice");
            Require(run.MaxTowerHealth == initialTower, "Upgrades do not alter the settled defense");
            Require(!run.TryChooseUpgrade(Upgrade.Rations), "Only one upgrade per defense");
            Require(run.TryRestart() && run.Phase == RunPhase.Briefing && run.Pods.Count == 0 && run.Units.Count == 0,
                "Restart creates a clean arena");
            Require(run.MaxTowerHealth > initialTower && run.TowerHealth == run.MaxTowerHealth, "Plating carries into the next defense");
        }

        private static void VerifyTalentProgress(BattleRun victory, BattleRun defeat)
        {
            Require(victory.MasteryReward == 72 && victory.Talents.Mastery == 75,
                "The full siege grants weighted kill mastery and a victory bonus");
            victory.Tick(0.1f);
            Require(victory.Talents.Mastery == 75, "Settled mastery is credited only once");
            Require(defeat.MasteryReward == 0 && defeat.Talents.Mastery == 3,
                "Defeat with zero kills grants no bonus");
            float settledTowerMax = victory.MaxTowerHealth;
            Require(victory.TryLearnTalent(TalentId.Kindling) && victory.MaxTowerHealth == settledTowerMax,
                "A settlement purchase stays out of the completed siege");

            var lossWithKill = new BattleRun();
            lossWithKill.TryStart();
            Advance(lossWithKill, 2.65f);
            var firstEnemy = lossWithKill.Units.Single();
            firstEnemy.Health = 1;
            lossWithKill.ClickCursor(firstEnemy.Position);
            Require(lossWithKill.Talents.Mastery == 3, "Kill mastery waits for settlement");
            for (int i = 0; i < 1200 && lossWithKill.Phase == RunPhase.Fighting; i++)
                lossWithKill.Tick(0.05f);
            Require(lossWithKill.Phase == RunPhase.Defeat && lossWithKill.MasteryReward == 1 && lossWithKill.Talents.Mastery == 4,
                "A defeat banks mastery earned from kills");

            var fresh = new BattleRun();
            Require(!fresh.TryLearnTalent(TalentId.ReinforcedWall), "A talent is blocked by its prerequisite");
            Require(fresh.TryLearnTalent(TalentId.Kindling) && fresh.Talents.Mastery == 0,
                "The root consumes the starter mastery");
            Require(!fresh.TryLearnTalent(TalentId.Kindling) && !fresh.TryLearnTalent(TalentId.ReinforcedWall),
                "Owned talents cannot be bought twice, and unaffordable talents do not spend mastery");
            Require(fresh.MaxTowerHealth == 238, "At briefing the core bonus is reflected in the coming siege");
            fresh.TryStart();
            Require(!fresh.TryLearnTalent(TalentId.ReinforcedWall), "Purchases are disabled during a siege");

            var wallet = TalentProgress.Load("v3|1000|0|12||2");
            var prep = new BattleRun(wallet);
            for (int pass = 0; pass < 6; pass++)
                foreach (var node in TalentProgress.Nodes)
                    if (wallet.State(node) == TalentState.Available)
                        Require(prep.TryLearnTalent(node.Id), $"Acquire {node.Id} when eligible");
            Require(TalentProgress.Nodes.Count == 36 && wallet.Mastery == 270 &&
                TalentProgress.Nodes.All(node => wallet.IsOwned(node.Id)), "All 36 nodes are reachable at their approved costs");
            var loaded = TalentProgress.Load(wallet.Save());
            Require(loaded.Mastery == wallet.Mastery && TalentProgress.Nodes.All(node => loaded.IsOwned(node.Id)),
                "An independent profile restores both mastery and purchased talents");
            Require(TalentProgress.Load("broken").Mastery == 3, "Invalid storage opens a fresh talent profile");

            var next = new BattleRun(loaded);
            Require(next.TrySelectStage(BattleStage.MarshPost) && next.TryStart(), "Replay the first encounter with the expanded profile");
            Require(next.MaxTowerHealth == 304 && Math.Abs(next.TowerShield - 24.32f) < 0.01f && next.Pods.Count == 1,
                "The new siege receives tower HP and one extra opening pack");
            Advance(next, next.DeploymentDuration);
            var guardPod = next.Pods.First(item => item.Role == Role.Guard);
            next.Sweep(guardPod.X - 30, guardPod.Y, guardPod.X + 30, guardPod.Y);
            var guard = next.Units.Single(unit => unit.IsAlly);
            Require(Math.Abs(guard.MaxHealth - 138) < 0.01f && Math.Abs(guard.Power - 21.85f) < 0.01f &&
                Math.Abs(guard.Recovery - 0.6776f) < 0.001f && Math.Abs(next.CursorRadius - 32.4f) < 0.01f,
                "Newly recruited heroes use carried health and damage bonuses");
            AdvanceWave(next, 2.65f);
            var enemy = next.Units.Single(unit => !unit.IsAlly);
            enemy.Position = new Point(170, 100);
            next.ClickCursor(enemy.Position);
            Require(enemy.Health == 23, "A single manual target gets the carried focus bonus");
            for (int i = 0; i < 12; i++) next.Tick(0.05f, enemy.Position);
            Require(enemy.Health == 16, "The carried pulse interval triggers before the base interval without the manual focus bonus");
        }

        private static void Require(bool condition, string description)
        {
            if (!condition) throw new InvalidOperationException(description);
        }
    }
}
