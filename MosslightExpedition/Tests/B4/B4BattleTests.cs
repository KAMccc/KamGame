using System;
using System.Linq;
using System.Numerics;
using Mosslight.B4;

static void Check(bool passes, string message)
{
    if (!passes) throw new InvalidOperationException(message);
}

static void Tick(B4Battle battle, int frames)
{
    for (int i = 0; i < frames; i++) battle.Step(1f / 60f);
}

static void FinishOpening(B4Battle battle)
{
    Check(battle.State == BattleState.Opening && battle.Wave == 0 &&
        battle.Drops.Count == 5 && battle.PackCount == 0, "Five opening packs are queued automatically.");
    for (int frame = 0; battle.State == BattleState.Opening && frame < 150; frame++)
    {
        Check(!battle.Units.Any(unit => !unit.Allied), "No enemies enter before all five heroes have landed.");
        Tick(battle, 1);
    }
    Check(battle.State == BattleState.Active && battle.Wave == 1 && battle.CombatTime == 0 &&
        battle.Units.Where(unit => unit.Allied).Select(unit => unit.Role).Distinct().Count() == 5,
        "The five different heroes land before wave one and the supply clock start.");
}

var skillSupply = new B4Battle(seed: 12);
FinishOpening(skillSupply);
var waitingEnemy = skillSupply.Units.Single(unit => !unit.Allied);
waitingEnemy.Position = new Vector2(2000, 2000);
Tick(skillSupply, 480);
Check(skillSupply.PackAt(0).HasValue && skillSupply.NextSupplyPack == B4Pack.Pebble,
    "A skill wrapper is previewed after the first hero reinforcement.");
int pending = skillSupply.Drops.Count;
var timerBeforeHero = skillSupply.SecondsUntilSupply;
Check(skillSupply.TryUsePack(storageSlot: 0) && skillSupply.Drops.Count == pending + 1 &&
    skillSupply.SecondsUntilSupply == timerBeforeHero && skillSupply.PackCount == 0,
    "Tapping a hero picks a valid deployment and keeps the supply countdown.");
Tick(skillSupply, 480);
Check(skillSupply.PackAt(0) == B4Pack.Pebble &&
    !skillSupply.TryUsePack(new Vector2(181, 550), storageSlot: 0) && skillSupply.PackCount == 1,
    "The previewed skill joins the shared storage and an invalid drop retains it.");
foreach (var enemy in skillSupply.Units.Where(unit => !unit.Allied)) enemy.Position = new Vector2(2000, 2000);
Check(!skillSupply.TryUsePack(storageSlot: 0), "A skill tap with no on-field target keeps the pack.");
waitingEnemy.Position = B4Battle.Beacon + new Vector2(70, 0);
int priorHealth = waitingEnemy.Health;
Check(skillSupply.TryUsePack(storageSlot: 0) && waitingEnemy.Health == Math.Max(0, priorHealth - 22) &&
    skillSupply.PackAt(0) == null && !skillSupply.TryUsePack(storageSlot: 0) && skillSupply.Drops.Count == 0,
    "Tapping a stone pack deals 22 damage to one enemy without deploying a hero.");

var battle = new B4Battle(seed: 12);
FinishOpening(battle);
Tick(battle, 474);
Check(battle.PackCount == 0, "7.9 seconds: no replenishment.");
battle.SetPaused(true);
Tick(battle, 360);
Check(battle.PackCount == 0 && battle.SecondsUntilSupply < .11 && !battle.TryUsePack(),
    "Pause freezes the clock and blocks deployment.");
battle.SetPaused(false);
Tick(battle, 6);
Check(battle.PackCount == 1, "The first pack arrives exactly at 8 seconds of combat.");
Tick(battle, 960);
Check(battle.PackCount == 3, "Three packs accrue at 24 seconds, including between waves.");

var full = new B4Battle(seed: 12);
FinishOpening(full);
// Hold this wave open past 48 seconds to exercise the stock limit independent of enemy balance.
var reserveFixture = full.Units.Single(unit => !unit.Allied);
reserveFixture.Position = new Vector2(2000, 2000);
Tick(full, 1920);
Check(full.PackCount == 4 && full.PackAt(3).HasValue && full.FullDrawFlash == 0,
    "The draw at 32 seconds fills the fourth storage slot.");
var stored = Enumerable.Range(0, 4).Select(full.PackAt).ToArray();
var queued = full.NextSupplyPack;
Tick(full, 479);
Check(full.FullDrawFlash == 0 && full.PackCount == 4, "Storage stays full without flashing early.");
Tick(full, 1);
Check(full.PackCount == 4 && full.FullDrawFlash > .9f && full.SecondsUntilSupply > 7.9 &&
    full.NextSupplyPack == queued && Enumerable.Range(0, 4).Select(full.PackAt).SequenceEqual(stored),
    "A full draw flashes once, preserves the four packs and restarts the whole countdown.");
Tick(full, 480);
Check(full.PackCount == 4 && full.FullDrawFlash > .9f && full.NextSupplyPack == queued,
    "The next full draw retries and signals again without consuming the queued role.");
var sideSlot = new Vector2(275, 320);
Check(!full.TryUsePack(new Vector2(180, 550), storageSlot: 2) && full.PackAt(2) == stored[2] &&
    full.TryUsePack(sideSlot, storageSlot: 2) && full.PackCount == 3 &&
    full.PackAt(2) == null && full.PackAt(3) == stored[3] &&
    full.PackSpells.Single().Aim.Pack == stored[2], "The selected slot releases its own skill and the other slots stay in place.");
Tick(full, 479);
Check(full.PackCount == 3 && full.FullDrawFlash == 0, "Clearing space does not draw early.");
Tick(full, 1);
Check(full.PackCount == 4 && full.PackAt(2) == queued && full.FullDrawFlash == 0,
    "The next scheduled draw fills the vacant slot without a red flash.");

var next = battle.NextPack;
var count = battle.Units.Count;
Check(!battle.TryUsePack(B4Battle.Beacon) && !battle.TryUsePack(new Vector2(2, 240)) &&
    !battle.TryUsePack(new Vector2(180, 550)) && !battle.TryUsePack(new Vector2(float.NaN, 200)) &&
    battle.PackCount == 3 && battle.NextPack == next && battle.Units.Count == count && battle.Drops.Count == 0,
    "The beacon, water, UI, and invalid coordinates consume nothing and preserve the offered card.");
var side = new Vector2(280, 321);
Check(battle.TryUsePack(side) && battle.PackCount == 2 && battle.Drops.Single().Position == side,
    "Dragging to valid ground queues exactly one pack at the requested point.");
Tick(battle, 18);
var reinforcement = battle.Units.Single(unit => unit.Allied && unit.RallyPoint == side);
Check((B4Pack)reinforcement.Role == next, "The deployed role is the previously shown card.");
var timer = battle.SecondsUntilSupply;
Check(battle.TryUsePack(side, storageSlot: 2) && battle.PackCount == 1 && battle.SecondsUntilSupply == timer,
    "A skill drop spends one pack and keeps the clock.");
for (int i = 0; i < 170 && !battle.Units.Any(unit => !unit.Allied && unit.Health > 0); i++) Tick(battle, 1);
Check(battle.PackAt(1) == B4Pack.Pebble && battle.TryUsePack(storageSlot: 1) && !battle.TryUsePack() && battle.PackCount == 0,
    "The same last pack cannot be consumed twice.");
var before = new Vector2(245, 321);
reinforcement.Position = before;
reinforcement.Recovery = 0;
reinforcement.Windup = 0;
foreach (var unit in battle.Units.Where(unit => !unit.Allied)) unit.Health = 0;
Tick(battle, 12);
Check(Vector2.Distance(reinforcement.Position, side) < Vector2.Distance(before, side),
    "An idle reinforcement rallies toward the player's deployment position.");

var bagBattle = new B4Battle(seed: 12);
FinishOpening(bagBattle);
var stockFixture = bagBattle.Units.Single(unit => !unit.Allied);
stockFixture.Position = new Vector2(2000, 2000);
var drawn = new System.Collections.Generic.HashSet<B4Pack>();
for (int i = 0; i < 15; i++)
{
    Tick(bagBattle, 480);
    var pack = bagBattle.NextPack.Value;
    if (!B4Battle.IsSpell(pack)) Check(drawn.Add(pack), "The first five hero replenishments each contain a different role.");
    stockFixture.Position = new Vector2(280, 320);
    Check(bagBattle.TryUsePack(stockFixture.Position) && bagBattle.PackCount == 0, "Every pack in the mixed rotation is usable.");
    stockFixture.Position = new Vector2(2000, 2000);
    stockFixture.Health = stockFixture.Maximum;
}
Check(drawn.Count == 5, "All five hero roles appeared in the mixed rotation.");

static (B4Battle Battle, B4Unit First, B4Unit Second) StockSkill(B4Pack wanted)
{
    var battle = new B4Battle(seed: 12);
    FinishOpening(battle);
    var first = battle.Units.Single(unit => !unit.Allied);
    first.Position = new Vector2(1900, 1900);
    first.Recovery = 1000;
    Tick(battle, 40);
    var second = battle.Units.First(unit => !unit.Allied && unit != first);
    second.Position = new Vector2(1850, 1900);
    second.Recovery = 1000;
    for (int draws = 0, frames = 0; frames < 3400; frames++)
    {
        Tick(battle, 1);
        if (!battle.NextPack.HasValue) continue;
        draws++;
        if (battle.NextPack == wanted)
        {
            Check(draws <= 6, "All five skills are offered by 48 seconds if storage has room.");
            foreach (var unit in battle.Units) unit.Recovery = 1000;
            first.Health = second.Health = 150;
            return (battle, first, second);
        }
        first.Position = new Vector2(285, 450);
        Check(battle.TryUsePack(first.Position), "The earlier offer can be cleared from the test stock.");
        first.Position = new Vector2(1900, 1900);
        first.Health = 150;
    }
    throw new InvalidOperationException($"Skill was never offered: {wanted}");
}

var fire = StockSkill(B4Pack.Fire);
var lower = B4Battle.Beacon + new Vector2(0, 121);
fire.First.Position = lower + new Vector2(30, 0);
fire.Second.Position = lower + new Vector2(40, 0);
Check(fire.Battle.AimSpell(B4Pack.Fire, lower).Value.Hits(fire.First) && fire.Battle.TryUsePack(lower) &&
    fire.First.Health == 142 && fire.Second.Health == 150, "Fire damages within its filled circle on cast.");
fire.Second.Position = lower;
fire.Battle.SetPaused(true);
Tick(fire.Battle, 120);
Check(fire.First.Health == 142 && fire.Battle.PackSpells.Single().Age == 0, "Pause freezes active spell zones and pulses.");
fire.Battle.SetPaused(false);
Tick(fire.Battle, 121);
Check(fire.First.Health == 126 && fire.Second.Health == 134, "A late entrant takes the last two of three fire pulses.");

var water = StockSkill(B4Pack.Water);
water.First.Position = lower + new Vector2(42, 0);
water.Second.Position = lower + new Vector2(46, 0);
Check(water.Battle.TryUsePack(lower) && water.First.Health == 140 && water.Second.Health == 150,
    "Water's short rectangle lies across the approach, with an 88-pixel long edge.");
water.First.Position = lower;
water.First.Recovery = 0;
water.Battle.Step(.1f);
float slowed = lower.Y - water.First.Position.Y;
water.First.Recovery = 1000;
Tick(water.Battle, 120);
water.First.Recovery = 0;
water.First.Position = lower;
water.Battle.Step(.1f);
float normal = lower.Y - water.First.Position.Y;
Check(normal > 0 && Math.Abs(slowed / normal - .65f) < .01f && water.First.Health == 140,
    "Water slows movement 35 percent within its zone for two seconds and hits only once.");

var earth = StockSkill(B4Pack.Earth);
earth.First.Position = B4Battle.Beacon + new Vector2(0, 40);
earth.Second.Position = B4Battle.Beacon;
Check(earth.Battle.TryUsePack(B4Battle.Beacon) && earth.First.Health == 150, "Earth accepts the beacon and has a warning before hitting.");
Tick(earth.Battle, 21);
Check(earth.First.Health == 122 && earth.First.Stun > .75f && earth.Second.Health == 150,
    "Earth strikes and stuns only within its ring. The center stays hollow.");
Tick(earth.Battle, 48);
Check(earth.First.Stun == 0, "Earth's stun expires after 0.8 combat seconds.");

var wind = StockSkill(B4Pack.Wind);
var windStart = B4Battle.Beacon + new Vector2(44, 0);
wind.First.Position = new Vector2(316, B4Battle.Beacon.Y);
wind.Second.Position = new Vector2(274, B4Battle.Beacon.Y + 14);
var box = wind.Battle.AimSpell(B4Pack.Wind, windStart).Value;
Check(box.Hits(wind.First) && !box.Hits(wind.Second) && wind.Battle.TryUsePack(windStart) &&
    wind.First.Health == 134 && wind.Second.Health == 150 && wind.First.Position.X > 320 && B4Battle.CanDeployAt(wind.First.Position),
    "Wind tests a 26-pixel-wide strip outward and stops knockback at the shore.");

var autoAim = StockSkill(B4Pack.Fire);
autoAim.First.Position = lower + new Vector2(-28, 0);
autoAim.Second.Position = lower + new Vector2(28, 0);
Check(autoAim.Battle.TryUsePack() && autoAim.First.Health == 142 && autoAim.Second.Health == 142,
    "Tapping a range spell can aim between enemies to hit both.");
Console.WriteLine("PASS five different skill packs, shared storage, tap/drag targeting, zone shapes, pulses, slow, stun, push, and pause.");

battle.Reset();
FinishOpening(battle);
var cues = new System.Collections.Generic.HashSet<CueKind>();
for (int i = 0; i < 12000 && battle.State == BattleState.Active; i++)
{
    Tick(battle, 1);
    foreach (var cue in battle.Cues) cues.Add(cue.Kind);
    if (i % 30 == 0) battle.TryUsePack();
}
Check(battle.Wave == 5 && battle.State == BattleState.Victory, "The team can clear all five waves.");
Check(new[] { CueKind.ArrowHit, CueKind.ArcaneHit, CueKind.Shield, CueKind.HolyHit, CueKind.Slash }
    .All(cues.Contains), "The five heroes still emit their respective attack cues.");
int stock = battle.PackCount;
var elapsed = battle.CombatTime;
Console.WriteLine($"Five-wave fixture victory at {elapsed:0.0}s.");
Tick(battle, 960);
Check(!battle.TryUsePack() && stock == battle.PackCount && elapsed == battle.CombatTime, "Victory stops replenishment.");

battle.Reset();
FinishOpening(battle);
foreach (var unit in battle.Units.Where(unit => unit.Allied)) unit.Health = 0;
for (int i = 0; i < 12000 && battle.State == BattleState.Active; i++) Tick(battle, 1);
Check(battle.State == BattleState.Defeat && battle.BeaconHealth == 0 && !battle.TryUsePack(),
    "A lost beacon ends the battle and blocks deployment.");
battle.SetPaused(true);
battle.Reset();
Check(battle.PackCount == 0 && battle.CombatTime == 0 && !battle.Paused &&
    battle.BeaconHealth == B4Battle.BeaconMaximum && battle.Units.Count == 0 &&
    battle.Shots.Count == 0 && battle.Cues.Count == 0, "Restart clears combat, stock and pause.");
FinishOpening(battle);
var guard = battle.Units.Single(unit => unit.Role == Role.Fox);
battle.Hurt(guard, 20);
Check(guard.Health == guard.Maximum - 20 && guard.HitReaction > 0, "An ordinary hit takes full damage and shows the hit pose.");
guard.GuardTime = 2.0f;
battle.Hurt(guard, 20);
battle.Hurt(guard, 20);
Check(guard.Health == guard.Maximum - 30 && guard.Pose == B4Pose.SkillHold,
    "Two hits during the same guard each take only 5 HP without dropping the enlarged shield.");
battle.SetPaused(true);
float guardLeft = guard.GuardTime;
Tick(battle, 180);
Check(guard.GuardTime == guardLeft, "Pause holds the guard duration and pose.");
battle.SetPaused(false);

var mage = battle.Units.Single(unit => unit.Role == Role.Owl);
var archer = battle.Units.Single(unit => unit.Role == Role.Rabbit);
var healer = battle.Units.Single(unit => unit.Role == Role.Sheep);
var badger = battle.Units.Single(unit => unit.Role == Role.Badger);
foreach (var unit in battle.Units) { unit.Windup = 0; unit.Recovery = 0; unit.Cooldown = 90; unit.SkillCooldown = 90; }
guard.GuardTime = 0;
guard.Position = new Vector2(211, 280);
archer.Position = new Vector2(228, 276);
mage.Position = new Vector2(105, 316);
badger.Position = new Vector2(287, 345);
healer.Position = new Vector2(170, 290);
guard.Health = 15;
archer.Health = 22;
mage.Health = 19;
badger.Health = badger.Maximum;
healer.SkillCooldown = 0;
Tick(battle, 26);
Check(guard.Health == 15 && battle.Shots.Any(shot => shot.Kind == ShotKind.PartyHeal),
    "Sheep casts at the most injured eligible ally and healing waits for arrival.");
Check(battle.Cues.Any(cue => cue.Kind == CueKind.ShotRelease && cue.Role == Role.Sheep &&
        cue.Empowered && cue.Source == battle.Shots.Single(shot => shot.Kind == ShotKind.PartyHeal).Origin),
    "The healing seed and the staff flash share the same release point.");
Tick(battle, 30);
var area = battle.Cues.Single(cue => cue.Kind == CueKind.HealArea);
Check(guard.Health > 15 && archer.Health > 22 && mage.Health == 19 &&
    battle.Cues.Any(cue => cue.Kind == CueKind.Heal && cue.Point == area.Point) && Vector2.Distance(area.Point, guard.Position) < 13,
    $"Healing must include the selected and nearby friends only. Fox {guard.Health} at {guard.Position}, rabbit {archer.Health} at {archer.Position}, owl {mage.Health} at {mage.Position}, cues {string.Join(", ", battle.Cues.Select(cue => $"{cue.Kind} {cue.Point}"))}.");

battle = new B4Battle(seed: 7);
FinishOpening(battle);
var triggered = new System.Collections.Generic.HashSet<CueKind>();
var basicProjectiles = new System.Collections.Generic.HashSet<Role>();
bool fanFlew = false, orbFlew = false;
for (int frame = 0; frame < 12000 && battle.State == BattleState.Active; frame++)
{
    Tick(battle, 1);
    foreach (var cue in battle.Cues)
    {
        triggered.Add(cue.Kind);
        if (cue.Kind == CueKind.ShotRelease && !cue.Empowered) basicProjectiles.Add(cue.Role);
    }
    fanFlew |= battle.Shots.Count(shot => shot.Kind == ShotKind.WindArrow) >= 3;
    orbFlew |= battle.Shots.Any(shot => shot.Kind == ShotKind.BigOrb);
    if (frame % 30 == 0) battle.TryUsePack();
}
Check(fanFlew && orbFlew && triggered.Contains(CueKind.HeavyCleave) && triggered.Contains(CueKind.GuardReady) &&
    triggered.Contains(CueKind.OrbBurst), "The live run uses heavy cleave, held guard, three simultaneous wind arrows, and arcane orb impact.");
Check(basicProjectiles.SetEquals(new[] { Role.Rabbit, Role.Owl, Role.Sheep }) &&
    triggered.Contains(CueKind.ShieldContact) && triggered.Contains(CueKind.SwordContact),
    "All five basic attacks exercise their combat effect path in a live run.");

battle = new B4Battle(seed: 7);
FinishOpening(battle);
archer = battle.Units.Single(unit => unit.Role == Role.Rabbit);
var practiceTarget = battle.Units.Single(unit => !unit.Allied);
foreach (var unit in battle.Units) { unit.Recovery = 2; unit.SkillCooldown = 90; }
archer.Recovery = archer.SkillCooldown = 0;
archer.Position = new Vector2(100, 230);
practiceTarget.Position = new Vector2(160, 230);
int beforeVolley = practiceTarget.Health;
Tick(battle, 26);
var volley = battle.Shots.Where(shot => shot.Kind == ShotKind.WindArrow).ToArray();
Check(volley.Length == 3 && volley.Select(shot => shot.Origin).Distinct().Count() == 1 &&
    volley.Select(shot => shot.Destination).Distinct().Count() == 3 && practiceTarget.Health == beforeVolley,
    "All three wind arrows leave the same bow at once on independent paths, with damage deferred until impact.");
Check(volley[0].Origin == archer.Position + new Vector2(18, -16) &&
    battle.Cues.Count(cue => cue.Kind == CueKind.ShotRelease && cue.Role == Role.Rabbit &&
        cue.Empowered && cue.Source == volley[0].Origin) == 1,
    "The three wind arrows and their single bow flash share the bow in the release pose.");
Tick(battle, 17);
Check(practiceTarget.Health == beforeVolley - 16 &&
    battle.Cues.Count(cue => cue.Kind == CueKind.WindHit) == 1,
    "Only the wind arrow that crossed the target deals damage.");

foreach (bool skill in new[] { false, true })
{
    for (int i = 0; i < 5; i++)
    {
        var role = (Role)i;
        for (int direction = 0; direction < 8; direction++)
        {
            var fixture = new B4DirectionFixture(role, skill, direction);
            var release = fixture.AdvanceToRelease();
            string context = $"{role}, skill={skill}, {B4DirectionFixture.Labels[direction]}";
            Check(release.Facing == fixture.Hero.Facing && fixture.Target.Position != release.Source,
                $"Release must use the visible facing and originate on the caster ({context}).");
            if (role <= Role.Badger)
            {
                Check(release.Point != release.Source && Vector2.Dot(release.Point - release.Source, fixture.Direction) > 0,
                    $"Melee release follows the target bearing ({context}).");
                fixture.AdvanceToImpact();
                continue;
            }
            var projectiles = fixture.Battle.Shots.ToArray();
            var visibleWeapon = fixture.Hero.WeaponPoint(fixture.Hero.Pose);
            Check(projectiles.Length == (role == Role.Rabbit && skill ? 3 : 1) &&
                release.Source == visibleWeapon &&
                projectiles.All(shot => shot.Origin == visibleWeapon && shot.Age == 0),
                $"Every projectile must spend the release frame at the visible weapon ({context}).");
            var center = projectiles[projectiles.Length / 2];
            Check(Vector2.Dot(Vector2.Normalize(center.Aim - center.Origin),
                Vector2.Normalize(release.Point - release.Source)) > .9999f,
                $"Flight and release cue agree on the aim ({context}).");
            if (role == Role.Rabbit && skill)
            {
                var expected = Vector2.Normalize(fixture.Target.Position - new Vector2(0, 8) - center.Origin);
                Check(Vector2.Dot(Vector2.Normalize(center.Aim - center.Origin), expected) > .9999f,
                    $"The middle wind arrow points at the target hitbox from the bow ({context}).");
            }
            fixture.AdvanceToImpact();
        }
    }
}
var crossing = new B4DirectionFixture(Role.Owl, false, 0);
crossing.Battle.Step(B4DirectionFixture.Step);
crossing.Target.Position = crossing.Hero.Position - new Vector2(50, 0);
var crossingRelease = crossing.AdvanceToRelease();
Check(crossing.Hero.Facing == -1 && crossingRelease.Source.X < crossing.Hero.Position.X,
    "A normal attack flips its release pose and weapon together when a target crosses during windup.");
foreach (var enemyRole in new[] { Role.Sprout, Role.Mushroom })
{
    for (int direction = 0; direction < 8; direction++)
    {
        var fixture = new B4DirectionFixture(Role.Fox, false, direction);
        Tick(fixture.Battle, 100);
        var enemy = fixture.Battle.Units.First(unit => unit.Role == enemyRole);
        foreach (var unit in fixture.Battle.Units)
        {
            unit.Position = new Vector2(-1000);
            unit.Recovery = 90;
        }
        var defender = fixture.Hero;
        defender.Position = new Vector2(70, 90);
        defender.Health = defender.Maximum;
        enemy.Position = defender.Position - fixture.Direction * 12;
        enemy.Windup = enemy.Recovery = enemy.Cooldown = 0;
        Tick(fixture.Battle, 18);
        Check(defender.Health == defender.Maximum - (enemyRole == Role.Mushroom ? 9 : 7) && defender.HitFlash > 0,
            $"{enemyRole} lands one contact attack in {B4DirectionFixture.Labels[direction]}.");
    }
}
Console.WriteLine("PASS 80 directional releases and impacts: all five heroes, basic attacks and skills, eight bearings.");
Console.WriteLine("PASS 16 directional monster melee hits: Sprout and Mushroom in eight bearings.");
Console.WriteLine("PASS B4 opening, supplies, pause, deployment, five-wave wins and defeats, restart, five basic attack effect paths, five skills, guard mitigation, target-centered healing, and independent wind-arrow hits.");
