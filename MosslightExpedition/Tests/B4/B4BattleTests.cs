using System;
using System.Collections.Generic;
using System.Linq;
using System.Numerics;
using Mosslight.B4;

static void Check(bool passes, string message)
{
    if (!passes) throw new InvalidOperationException(message);
}

if (args.Contains("--pack-pressure"))
{
    ComparePackPressure(assertTuning: false);
    return;
}
ComparePackPressure(assertTuning: true);

Check(B4Battle.WaveCount == 10, "Every campaign battle now has ten waves.");

foreach (var role in Enum.GetValues<Role>().Where(role => role <= Role.MouseWizard))
{
    var results = Enumerable.Range(0, 100).Select(roll => B4Battle.HeroVariantAtRoll(role, roll)).ToArray();
    Check(results.Count(variant => variant != B4HeroVariant.None) == (role is Role.Fox or Role.Rabbit ? 20 : 0),
        $"Only supply foxes and rabbits have a one-in-five variant chance: {role}.");
}

var variantBattle = NewFixtureBattle(seed: 7);
FinishOpening(variantBattle);
variantBattle.SetVariantSupplyFixture(
    (B4Pack.Earth, B4HeroVariant.None), (B4Pack.Fire, B4HeroVariant.None),
    (B4Pack.Undertow, B4HeroVariant.None), (B4Pack.Cyclone, B4HeroVariant.None),
    (B4Pack.BasicHero, B4HeroVariant.Giant), (B4Pack.BasicHero, B4HeroVariant.Tiny));
WaitForRelicSupply(variantBattle, 32.5);
Check(variantBattle.NextSupplyHasVariant && variantBattle.PackCount == 4,
    "The next preview announces a variant while the basket is full.");
WaitForRelicSupply(variantBattle, 40.5);
Check(variantBattle.NextSupplyHasVariant && variantBattle.PackCount == 4,
    "A blocked delivery keeps the same sealed variant preview.");
Check(variantBattle.TryUsePack(B4Battle.Beacon, 0), "A skill opens one basket slot.");
WaitForRelicSupply(variantBattle, 48.1);
Check(variantBattle.RevealedVariantAt(0) == null, "The variant's identity stays sealed in flight to the basket.");
WaitForRelicSupply(variantBattle, 48.5);
var giantResult = variantBattle.RevealedVariantAt(0);
Check(giantResult == (Role.Fox, B4HeroVariant.Giant) && variantBattle.NextSupplyHasVariant,
    "The first variant survives a full-basket retry and reveals its identity on arrival.");
Check(!variantBattle.TryUsePack(B4Battle.Beacon, 0) && variantBattle.RevealedVariantAt(0) == giantResult,
    "An invalid deployment keeps the exact revealed hero in the basket.");
var giantPost = B4Battle.Beacon + new Vector2(50, -25);
Check(variantBattle.TryUsePack(giantPost, 0) && variantBattle.Drops.Single().Position == giantPost &&
    !variantBattle.Units.Any(unit => unit.Variant == B4HeroVariant.Giant),
    "A valid drag locks the chosen post before the giant enters combat.");
Tick(variantBattle, 20);
var giant = variantBattle.Units.Single(unit => unit.Variant == B4HeroVariant.Giant);
Check(giant.Role == Role.Fox && giant.Maximum == 127 && giant.RallyPoint == giantPost &&
    giant.VisualScale == 1.30f && giant.MoveScale == .80f,
    "The deployed giant keeps its post, has larger presentation and health, and moves more slowly.");
WaitForRelicSupply(variantBattle, 56.5);
Check(variantBattle.RevealedVariantAt(0) == (Role.Rabbit, B4HeroVariant.Tiny) &&
    variantBattle.TryUsePack(storageSlot: 0), "The slot can be reused and the tiny rabbit can auto-deploy.");
Tick(variantBattle, 20);
var tiny = variantBattle.Units.Single(unit => unit.Variant == B4HeroVariant.Tiny);
Check(tiny.Role == Role.Rabbit && tiny.Maximum == 44 && tiny.VisualScale == .80f && tiny.MoveScale == 1.35f,
    "The deployed tiny rabbit has smaller presentation, less health and faster movement.");
variantBattle.Reset(new[] { Role.Fox, Role.Rabbit });
Tick(variantBattle, 40);
Check(variantBattle.Units.Where(unit => unit.Allied).All(unit => unit.Variant == B4HeroVariant.None) &&
    variantBattle.RevealedVariantAt(0) == null, "Purchased heroes and the reset basket remain ordinary.");
Console.WriteLine("PASS Hero variant probability, blocked preview, reveal, valid and invalid drops, auto deployment and reset.");

var giantReach = new B4DirectionFixture(Role.Fox, false, 0, variant: B4HeroVariant.Giant);
giantReach.Target.Position = giantReach.Hero.Position + new Vector2(25, 0);
Tick(giantReach.Battle, 1);
Check(giantReach.Hero.Windup > 0, "The giant starts its shield strike four units farther out.");
giantReach.Target.Position = giantReach.Hero.Position + new Vector2(37.9f, 0);
giantReach.AdvanceToRelease();
var giantContact = giantReach.AdvanceToImpact();
Check(giantContact.Point == giantReach.Target.Position - new Vector2(3, 7) &&
    giantContact.Source == giantReach.Hero.WeaponPoint(B4Pose.AttackRelease),
    "The giant's strike uses the shield anchor and hits just inside the expanded release boundary.");
var outsideGiantReach = new B4DirectionFixture(Role.Fox, false, 0, variant: B4HeroVariant.Giant);
Tick(outsideGiantReach.Battle, 1);
outsideGiantReach.Target.Position = outsideGiantReach.Hero.Position + new Vector2(38.1f, 0);
outsideGiantReach.AdvanceToRelease();
Check(outsideGiantReach.Target.Health == outsideGiantReach.Target.Maximum,
    "The giant still misses beyond the expanded release boundary.");
foreach (var (role, variant, movementScale) in new[]
    { (Role.Fox, B4HeroVariant.Giant, .80f), (Role.Rabbit, B4HeroVariant.Tiny, 1.35f) })
{
    var moving = new B4DirectionFixture(role, false, 0, variant: variant);
    var from = moving.Hero.Position;
    moving.Target.Position = from + new Vector2(130, 0);
    Tick(moving.Battle, 1);
    Check(Math.Abs(moving.Hero.Position.X - from.X - 48 * movementScale / 60) < .001f,
        $"The {variant} movement modifier reaches live pursuit.");
    moving.Target.Position = new Vector2(-1000);
    moving.Hero.Position = moving.Hero.RallyPoint + new Vector2(40, 0);
    from = moving.Hero.Position;
    Tick(moving.Battle, 1);
    Check(Math.Abs(from.X - moving.Hero.Position.X - 27 * movementScale / 60) < .001f,
        $"The {variant} movement modifier reaches live return to post.");
}

var audioRegression = NewFixtureBattle(seed: 7);
var receivedAudio = new List<B4Sound>();
audioRegression.SoundEmitted += (sound, _) => receivedAudio.Add(sound);
FinishOpening(audioRegression);
var audioEnemy = new B4Unit(Role.Sprout, B4Battle.Beacon + new Vector2(37, 0), 300) { Recovery = 100 };
var secondAudioEnemy = new B4Unit(Role.Sprout, B4Battle.Beacon + new Vector2(39, 12), 300) { Recovery = 100 };
((List<B4Unit>)audioRegression.Units).AddRange(new[] { audioEnemy, secondAudioEnemy });
receivedAudio.Clear();
GivePack(audioRegression, B4Pack.Earth);
receivedAudio.Clear();
Check(audioRegression.TryUsePack(B4Battle.Beacon), "The audio fixture casts a quake at both enemies.");
Check(receivedAudio.SequenceEqual(new[] { B4Sound.StoneLaunch }), "Earthquake starts with one warning and no impact.");
audioRegression.SetPaused(true);
Tick(audioRegression, 30);
Check(receivedAudio.Count == 1, "Pausing a quake before impact emits no sounds.");
audioRegression.SetPaused(false);
Tick(audioRegression, 30);
Check(receivedAudio.Count(sound => sound == B4Sound.EarthquakeHit) == 1 &&
    audioEnemy.Health < audioEnemy.Maximum && secondAudioEnemy.Health < secondAudioEnemy.Maximum,
    "One quake triggers one impact sound at actual damage, even on multiple targets.");
GivePack(audioRegression, B4Pack.Fireball);
receivedAudio.Clear();
Check(audioRegression.TryUsePack(B4Battle.Beacon + new Vector2(0, 140)), "A manual cast onto clear ground can miss.");
Tick(audioRegression, 36);
Check(receivedAudio.Contains(B4Sound.FireLaunch) && !receivedAudio.Contains(B4Sound.FireHit),
    "A fireball that hits nothing has a release sound and no enemy impact sound.");

var audioBasket = NewFixtureBattle(seed: 8);
audioBasket.SoundEmitted += (sound, _) => receivedAudio.Add(sound);
FinishOpening(audioBasket);
audioBasket.SetSupplyFixture(B4Pack.Pebble, B4Pack.Pebble);
receivedAudio.Clear();
WaitForRelicSupply(audioBasket, 8.10);
Check(audioBasket.PackCount == 1 && !receivedAudio.Contains(B4Sound.PackBasket), "A flying pack is silent before landing.");
WaitForRelicSupply(audioBasket, 8.45);
Check(receivedAudio.Count(sound => sound == B4Sound.PackBasket) == 1, "The first pack sounds once on arrival.");
WaitForRelicSupply(audioBasket, 16.45);
Check(audioBasket.PackAt(0) == B4Pack.Earth && receivedAudio.Count(sound => sound == B4Sound.PackMerge) == 1 &&
    receivedAudio.Count(sound => sound == B4Sound.PackBasket) == 1,
    "When a merged pack lands, the merge replaces the ordinary basket sound.");
receivedAudio.Clear();
audioBasket.Reset(new[] { Role.Fox });
Tick(audioBasket, 28);
Check(audioBasket.State == BattleState.Active && receivedAudio.Count(sound => sound == B4Sound.PackOpen) == 1,
    "The purchased opening pack tears once when the fox lands.");
Console.WriteLine("PASS battle audio follows hit, opening, supply and merge timing.");


var balanceRows = from stage in Enumerable.Range(1, B4Preparation.StageCount)
                  from monster in Enum.GetValues<Role>().Where(role => role >= Role.Sprout)
                  select (stage, monster) switch
                  {
                      (2, Role.Sprout) => "2,Sprout,1.12,1.08",
                      (5, Role.Sprout) => "5,Sprout,1.33,1.20",
                      (5, Role.Mushroom) => "5,Mushroom,1.29,1.18",
                      (5, Role.BarkBeetle) => "5,BarkBeetle,1.20,1.15",
                      _ => $"{stage},{monster},1.00,1.00",
                  };
var coefficients = B4MonsterBalance.Read("stage,monster,health,attack\n" + string.Join("\n", balanceRows));
Check(coefficients.ScaleHealth(1, Role.Sprout, 100) == 100 &&
    coefficients.ScaleHealth(2, Role.Sprout, 100) == 112 &&
    coefficients.ScaleAttack(5, Role.Mushroom, 100) == 118 &&
    coefficients.ScaleAttack(5, Role.BarkBeetle, 100) == 115,
    "The shared CSV controls health and attack independently by stage and monster.");
var scaledCombat = new B4Battle(seed: 1, monsterBalance: coefficients);
scaledCombat.Reset(B4DirectionFixture.Roster, stage: 5);
FinishOpening(scaledCombat);
var firstSprout = scaledCombat.Units.Single(unit => !unit.Allied);
var scaledTarget = scaledCombat.Units.Single(unit => unit.Role == Role.Rabbit);
Check(firstSprout.Maximum == 36, "Stage five applies the sprout health multiplier on spawn.");
foreach (var hero in scaledCombat.Units.Where(unit => unit.Allied))
{
    hero.Recovery = 90;
    if (hero != scaledTarget) hero.Position = new Vector2(-1000);
}
firstSprout.Position = scaledTarget.Position;
firstSprout.Target = scaledTarget;
firstSprout.Windup = .01f;
Tick(scaledCombat, 1);
Check(scaledTarget.Health == scaledTarget.Maximum - 8, "The stage multiplier scales actual monster basic attacks.");
scaledTarget.Position = new Vector2(-1000);
firstSprout.Position = B4Battle.Beacon;
firstSprout.Recovery = 0;
firstSprout.Windup = .01f;
Tick(scaledCombat, 1);
Check(scaledCombat.BeaconHealth == B4Battle.BeaconMaximum - 6, "The attack multiplier also scales attacks against the carrot.");


Check(B4Damage.Direct(52, 35) == 70 && B4Damage.Direct(48, 20) == 58 &&
    B4Damage.Direct(22, 25, 2) == 30 && B4Damage.Guarded(int.MaxValue) == 536870912,
    "Direct damage adds before multiplying and rounds once, and guard reduction does not overflow.");
var stoneBattle = NewFixtureBattle(seed: 18);
FinishOpening(stoneBattle);
var shield = new B4Unit(Role.BarkBeetle, new Vector2(240, 286), 200)
{
    GuardTime = 2,
    SkillAim = new Vector2(255, 286)
};
((List<B4Unit>)stoneBattle.Units).Add(shield);
foreach (var role in Enum.GetValues<Role>().Where(role => role is >= Role.Sprout and <= Role.BurstPod))
{
    var small = new B4Unit(role, new Vector2(224, 286), 160);
    ((List<B4Unit>)stoneBattle.Units).Add(small);
    GivePack(stoneBattle, B4Pack.Pebble);
    Check(stoneBattle.TryUsePack(small.Position) && small.Health == 0 && shield.Health == shield.Maximum,
        $"One pebble takes down a full-health {role}, even through beetle cover, and only hits that target.");
}
GivePack(stoneBattle, B4Pack.Pebble);
Check(stoneBattle.TryUsePack(shield.Position) && shield.Health == 185,
    "A guarded elite takes one quarter of the stone's 60 base damage.");
var stoneBoss = new B4Unit(Role.RootKing, new Vector2(260, 330), 200);
((List<B4Unit>)stoneBattle.Units).Add(stoneBoss);
GivePack(stoneBattle, B4Pack.Pebble);
Check(stoneBattle.TryUsePack(stoneBoss.Position) && stoneBoss.Health == 140,
    "A stone uses fixed damage against the boss.");
Console.WriteLine("PASS pebble takes down one ordinary monster, with regular elite and boss damage.");

var supplyMeter = new B4Battle(1);
supplyMeter.Reset(talents: new B4TalentLoadout(B4TalentWeb.Bit(B4Talent.EarlySupply), 0));
Check(supplyMeter.SupplyProgress == 0, "The early supply cover starts empty for its six-second interval.");
WaitForRelicSupply(supplyMeter, 3);
Check(Math.Abs(supplyMeter.SupplyProgress - .5f) < .01f, "The early supply cover is half full after three combat seconds.");
supplyMeter.SetPaused(true);
float pausedSupplyProgress = supplyMeter.SupplyProgress;
supplyMeter.Step(1);
Check(supplyMeter.SupplyProgress == pausedSupplyProgress, "Pausing freezes the supply cover.");
supplyMeter.SetPaused(false);
WaitForRelicSupply(supplyMeter, 6.05);
Check(supplyMeter.PackCount == 1 && supplyMeter.SupplyProgress < .02f,
    "The full cover automatically grants its pack and the next interval starts empty.");
WaitForRelicSupply(supplyMeter, 10);
Check(Math.Abs(supplyMeter.SupplyProgress - .5f) < .01f, "Later covers follow the normal eight-second cadence.");

var careerPackPrices = new[]
{
    (Role.Fox, B4Preparation.BasicSingleOffer), (Role.Rabbit, B4Preparation.BasicSingleOffer),
    (Role.Sheep, B4Preparation.BasicSingleOffer), (Role.Owl, B4Preparation.UpgradeSingleOffer),
    (Role.Badger, B4Preparation.UpgradeSingleOffer), (Role.CatAssassin, B4Preparation.PatrolOffer),
    (Role.HoundKnight, B4Preparation.PatrolOffer), (Role.MouseWizard, B4Preparation.PatrolOffer)
};
foreach (var (role, randomOffer) in careerPackPrices)
{
    int careerOffer = B4Preparation.CareerOffer(role);
    int expectedPrice = B4Preparation.OriginalPrice(randomOffer) + 1;
    Check(B4Preparation.CareerOf(careerOffer) == role && B4Preparation.OriginalPrice(careerOffer) == expectedPrice,
        $"The {role} pack is a guaranteed career offer priced at its random single plus one.");
    var careerShop = new B4Preparation(seed: 71);
    careerShop.SetShopFixture(careerOffer, 0, 1, 2, 3, B4Preparation.PatrolOffer);
    Check(careerShop.TryBuy(0) && careerShop.Opening.Single() == role &&
        careerShop.Coins == B4Preparation.StartingCoins - expectedPrice,
        $"Buying the {role} pack grants that hero and debits its displayed price.");
    careerShop.Refund();
    Check(careerShop.Coins == B4Preparation.StartingCoins && careerShop.Opening.Count == 0,
        $"Refunding the {role} pack restores its actual cost.");
}
var stockedOffers = Enumerable.Range(0, 64).SelectMany(seed =>
{
    var shop = new B4Preparation(seed);
    return Enumerable.Range(0, shop.OfferCount).Select(shop.OfferAt);
}).ToHashSet();
Check(careerPackPrices.All(entry => stockedOffers.Contains(B4Preparation.CareerOffer(entry.Item1))),
    "Natural shop rolls can stock all eight career packs.");

var approvedShopWeights = new Dictionary<int, int>
{
    [0] = 250, [1] = 120, [2] = 160, [3] = 70, [B4Preparation.PatrolOffer] = 120,
    [B4Preparation.CareerOffer(Role.Fox)] = 40, [B4Preparation.CareerOffer(Role.Rabbit)] = 40,
    [B4Preparation.CareerOffer(Role.Sheep)] = 40, [B4Preparation.CareerOffer(Role.Owl)] = 35,
    [B4Preparation.CareerOffer(Role.Badger)] = 35, [B4Preparation.CareerOffer(Role.CatAssassin)] = 30,
    [B4Preparation.CareerOffer(Role.HoundKnight)] = 30, [B4Preparation.CareerOffer(Role.MouseWizard)] = 30
};
var shopRollCounts = Enumerable.Range(0, 1000).Select(B4Preparation.ShopOfferAtRoll)
    .GroupBy(offer => offer).ToDictionary(group => group.Key, group => group.Count());
Check(shopRollCounts.Count == approvedShopWeights.Count &&
    approvedShopWeights.All(entry => shopRollCounts.TryGetValue(entry.Key, out int weight) && weight == entry.Value),
    "Every shop roll maps to one of the thirteen offers at the approved weight.");

var randomizedShelf = new B4Preparation(seed: 3);
Check(randomizedShelf.OfferCount == 6, "The shop has six independently stocked slots.");
Check(randomizedShelf.TryBuy(0) && randomizedShelf.SoldAt(0) && !randomizedShelf.TryBuy(0),
    "A stocked slot can be bought once per refresh.");
var openingBeforeRefresh = randomizedShelf.Opening.ToArray();
int balanceBeforeRefresh = randomizedShelf.Coins;
Check(randomizedShelf.TryRefresh() && randomizedShelf.Coins == balanceBeforeRefresh - 2 &&
    Enumerable.Range(0, randomizedShelf.OfferCount).All(slot => !randomizedShelf.SoldAt(slot)) &&
    openingBeforeRefresh.SequenceEqual(randomizedShelf.Opening),
    "Refreshing restocks all six slots and leaves purchased packs in order.");
var duplicateShelf = new B4Preparation(seed: 4);
int foxOffer = B4Preparation.CareerOffer(Role.Fox);
duplicateShelf.SetShopFixture(foxOffer, foxOffer, 0, 1, B4Preparation.PatrolOffer, 3);
Check(duplicateShelf.TryBuy(0) && !duplicateShelf.TryBuy(0) && duplicateShelf.TryBuy(1) &&
    duplicateShelf.Coins == 18 && duplicateShelf.Opening.SequenceEqual(new[] { Role.Fox, Role.Fox }),
    "Duplicate catalog entries have independent stock and guarantee their matching heroes.");
Check(duplicateShelf.TryRefresh() && duplicateShelf.TryBuy(0), "A fresh shelf can be purchased with an existing basket.");
int latestCost = duplicateShelf.Price(0);
duplicateShelf.Refund();
Check(duplicateShelf.Coins == 24 && !duplicateShelf.SoldAt(0) && duplicateShelf.Price(0) == latestCost &&
    duplicateShelf.Opening.Count == 0, "Refund keeps the current assortment, restores its stock and retains the refresh cost.");
Check(Enumerable.Range(0, 30).Any(seed =>
{
    var shop = new B4Preparation(seed);
    return Enumerable.Range(0, shop.OfferCount).Select(shop.OfferAt).Distinct().Count() < shop.OfferCount;
}), "Naturally generated shelves may include duplicate catalog entries.");

var paidOpeningBattle = new B4Battle(seed: 3);
Check(paidOpeningBattle.Drops.Count == 0, "A new battle must not add any free opening packs.");
var paidOpeningShop = new B4Preparation(seed: 3);
paidOpeningShop.SetShopFixture(0, 1, 2, 3, foxOffer, B4Preparation.PatrolOffer);
Check(paidOpeningShop.TryBuy(0) && paidOpeningShop.TryBuy(1), "The player can buy four paid packs.");
paidOpeningBattle.Reset(paidOpeningShop.Opening);
Check(paidOpeningBattle.Drops.Count == 4 && paidOpeningBattle.Drops.All(drop => drop.Purchased) &&
    paidOpeningBattle.Drops.Select(drop => drop.Role).SequenceEqual(paidOpeningShop.Opening),
    "Only purchased packs deploy, in purchase order.");
paidOpeningBattle.Reset(stage: 2);
Check(paidOpeningBattle.Drops.Count == 0, "A later battle starts without gifts or packs carried from the previous battle.");

var coverShop = new B4Preparation(seed: 17);
int catOffer = B4Preparation.CareerOffer(Role.CatAssassin);
int owlOffer = B4Preparation.CareerOffer(Role.Owl);
coverShop.SetShopFixture(1, catOffer, B4Preparation.PatrolOffer, owlOffer, 0, 3);
Check(Enumerable.Range(0, 4).All(coverShop.TryBuy), "Buy a trio and both random and guaranteed offers.");
var orderCovers = new[] { 1, 1, 1, catOffer, B4Preparation.PatrolOffer, owlOffer };
var coverBattle = new B4Battle(seed: 17);
coverBattle.Reset(coverShop.Opening, purchasedOffers: coverShop.GetOpeningOffers());
Check(coverBattle.Drops.Select(drop => drop.PurchaseOffer).SequenceEqual(orderCovers.Select(offer => (int?)offer)),
    "Purchased opening drops retain each exact shop wrapper, including each member of a triple.");
coverShop.Refund();
Check(coverShop.GetOpeningOffers().Length == 0, "Refund clears the opening cover assignments.");

var refreshOpeningShop = new B4Preparation(seed: 3);
while (refreshOpeningShop.TryRefresh()) { }
Check(!refreshOpeningShop.CanRefresh &&
    Enumerable.Range(0, refreshOpeningShop.OfferCount).Any(refreshOpeningShop.TryBuy),
    "Refreshing an empty shop order leaves enough coins and stock to buy a starter pack.");

var patrolShop = new B4Preparation(seed: 67);
patrolShop.SetShopFixture(B4Preparation.PatrolOffer, 0, 1, 2, 3, foxOffer);
var patrolRoles = new[] { Role.CatAssassin, Role.HoundKnight, Role.MouseWizard };
Check(B4Preparation.DropPool(B4Preparation.PatrolOffer).Select(entry => entry.Role).SequenceEqual(patrolRoles) &&
    B4Preparation.DropPool(B4Preparation.PatrolOffer).Select(entry => entry.Weight).Distinct().Count() == 1,
    "The patrol pack has exactly the three new heroes at equal weight.");
Check(patrolShop.TryBuy(0) && patrolShop.Coins == 21 && patrolShop.PaidPackCount == 1 &&
    patrolRoles.Contains(patrolShop.Opening.Single()), "The patrol pack costs five and grants one new hero.");
var patrolBattle = new B4Battle(seed: 7);
patrolBattle.Reset(patrolShop.Opening);
for (int frame = 0; frame < 150 && patrolBattle.State == BattleState.Opening; frame++) Tick(patrolBattle, 1);
Check(patrolBattle.Units.Any(unit => unit.Allied && unit.Role == patrolShop.Opening.Single()),
    "A purchased patrol hero deploys through the normal opening.");
patrolShop.Refund();
Check(patrolShop.Coins == B4Preparation.StartingCoins && patrolShop.Opening.Count == 0, "Patrol purchases refund normally.");

static (B4Battle Battle, B4Unit Hero, B4Unit Enemy) PatrolEncounter(Role role, Vector2 direction, float range)
{
    var battle = new B4Battle(seed: 8);
    battle.Reset(new[] { role });
    for (int frame = 0; frame < 150 && battle.State == BattleState.Opening; frame++) Tick(battle, 1);
    foreach (var unused in battle.Units.Where(unit => !unit.Allied))
    {
        unused.Position = new Vector2(-1000);
        unused.Recovery = 1000;
    }
    var hero = battle.Units.Single(unit => unit.Allied);
    hero.Position = new Vector2(180, 383);
    hero.SkillCooldown = 0;
    var enemy = AddRelicEnemy(battle, hero.Position + direction * range, 150);
    return (battle, hero, enemy);
}

for (int directionIndex = 0; directionIndex < 8; directionIndex++)
{
    float angle = directionIndex * MathF.PI / 4;
    var direction = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
    var cat = PatrolEncounter(Role.CatAssassin, direction, 30);
    Tick(cat.Battle, 27);
    Check(cat.Hero.Maximum == 62 && cat.Enemy.Health == 112 && cat.Enemy.Stun > 0 &&
        Vector2.Distance(cat.Hero.Position, cat.Enemy.Position + direction * 30) < .02f &&
        cat.Battle.Cues.Count(cue => cue.Kind == CueKind.CatImpact) == 1,
        "A cat dash crosses and damages once, stopping on the opposite side.");

    var knight = PatrolEncounter(Role.HoundKnight, direction, 27);
    Tick(knight.Battle, 28);
    Check(knight.Hero.Maximum == 91 && knight.Hero.PatrolShield == 18 && knight.Enemy.Health == 139,
        "The knight lifts its own shield and lands the first of four thrusts.");
    knight.Battle.Hurt(knight.Hero, 23);
    Check(knight.Hero.PatrolShield == 0 && knight.Hero.Health == 86, "The shield absorbs 18 and excess damage reaches the knight.");
    Tick(knight.Battle, 86);
    Check(knight.Enemy.Health == 106 && knight.Hero.PatrolHits == 4,
        "Four distinct thrusts land independently even after the shield breaks.");

    var wizard = PatrolEncounter(Role.MouseWizard, direction, 44);
    Tick(wizard.Battle, 46);
    Check(wizard.Hero.Maximum == 58 && wizard.Enemy.Health == 121 && wizard.Battle.FrostFields.Count == 1,
        "The frost projectile lands for one immediate damage event.");
    Vector2 center = wizard.Battle.FrostFields[0].Point;
    Check(wizard.Battle.InFrostField(center + new Vector2(32, 0)) &&
        !wizard.Battle.InFrostField(center + new Vector2(32.1f, 0)),
        "Slow and rendering share the 32-unit radius.");
    Tick(wizard.Battle, 155);
    Check(!wizard.Battle.InFrostField(center), "The frost field expires after 2.5 seconds.");
}
Console.WriteLine("PASS patrol pack opening and refund, eight-direction one-pass, four shield thrusts, and frost boundary.");

static bool SelectFirstRelic(B4Preparation run) =>
    run.RelicOffers.Count == 3 && run.TryClaimRelic(run.RelicOffers[0]);

B4RelicOfferTests.Run();

var relicRun = new B4Preparation(seed: 812);
Check(relicRun.Begin(), "Start the first relic stage.");
relicRun.Settle(false);
Check(relicRun.RelicOffers.Count == 0 && relicRun.Relics.Count == 0 && relicRun.Continue(),
    "Defeat returns to the same stage without a relic offer.");
for (int stage = 1; stage < 5; stage++)
{
    Check(relicRun.Round == stage && relicRun.Begin(), "Play the next stage.");
    relicRun.Settle(true);
    var offers = relicRun.RelicOffers.ToArray();
    relicRun.Settle(true);
    Check(offers.Length == 3 && offers.Distinct().Count() == 3 &&
        !offers.Intersect(relicRun.Relics).Any() && offers.SequenceEqual(relicRun.RelicOffers),
        "First victory locks three distinct unowned offers.");
    if (stage == 1)
        Check(offers.SequenceEqual(new[] { B4Relic.BasketClasp, B4Relic.Gravel, B4Relic.RelayHorn }),
            "The first choice gives the three beginner relics.");
    Check(!relicRun.TryClaimRelic(offers[0]) && relicRun.ClaimReward() && !relicRun.Continue() &&
        !relicRun.TryClaimRelic((B4Relic)99), "The normal reward and an explicit offered choice are required.");
    Check(relicRun.TryClaimRelic(offers[0]) && !relicRun.TryClaimRelic(offers[1]) &&
        relicRun.Relics.Count == stage && relicRun.Continue() && relicRun.RelicOffers.Count == 0,
        "One claim per stage carries forward into preparation.");
}
Check(relicRun.Begin(), "Enter the final stage with the won relics.");
relicRun.Settle(false);
Check(relicRun.RelicOffers.Count == 0 && relicRun.Continue() && relicRun.Round == 5 &&
    relicRun.Relics.Count == 4 && new B4Preparation().Relics.Count == 0,
    "Final stage retry keeps four relics; a new run starts empty.");
Console.WriteLine("PASS first-win relic offers, explicit claim, retry and new run.");

static B4Battle RelicBattle(params B4Relic[] relics)
{
    var battle = NewFixtureBattle(seed: 38);
    battle.Reset(B4DirectionFixture.Roster, relics: relics);
    FinishOpening(battle);
    foreach (var unit in battle.Units) unit.Recovery = 1000;
    return battle;
}

static void GivePack(B4Battle battle, B4Pack pack)
{
    var store = typeof(B4Battle).GetMethod("StorePack",
        System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
    Check((int)store.Invoke(battle, new object[] { pack, battle.CombatTime }) >= 0, "Test basket has space.");
}

static B4Unit AddRelicEnemy(B4Battle battle, Vector2 point, int health = 150, Role role = Role.Sprout)
{
    var enemy = new B4Unit(role, point, health) { Recovery = 1000 };
    ((List<B4Unit>)battle.Units).Add(enemy);
    return enemy;
}

static B4Battle PackPressureBattle(int stage, int wave, params B4Relic[] relics)
{
    var battle = new B4Battle(38);
    battle.Reset(stage: stage, relics: relics);
    Tick(battle, 1);
    ((List<B4Unit>)battle.Units).Clear();
    const System.Reflection.BindingFlags fields = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    typeof(B4Battle).GetField("<Wave>k__BackingField", fields).SetValue(battle, wave);
    typeof(B4Battle).GetField("nextSpawn", fields).SetValue(battle, float.PositiveInfinity);
    return battle;
}

static void ComparePackPressure(bool assertTuning)
{
    // Hold the wave's actors at representative pressure positions to isolate geometry and card damage.
    var scenarios = new (string Name, int Stage, int Wave, Vector2 Aim, (Role Role, int X, int Y)[] Targets)[]
    {
        ("Lone", 1, 1, new Vector2(195, 283), new[] { (Role.Sprout, 219, 290) }),
        ("Cluster", 7, 7, new Vector2(222, 283), new[] {
            (Role.Mushroom, 229, 276), (Role.BurstPod, 236, 294), (Role.Mushroom, 240, 270),
            (Role.BurstPod, 247, 286), (Role.Mushroom, 251, 268), (Role.BurstPod, 264, 291),
            (Role.Mushroom, 270, 301), (Role.BurstPod, 283, 293), (Role.Mushroom, 246, 334),
            (Role.BurstPod, 230, 351), (Role.Mushroom, 231, 355), (Role.Mushroom, 230, 204) }),
        ("Flanks", 8, 8, new Vector2(224, 283), new[] {
            (Role.RootGnawer, 230, 289), (Role.PodBug, 248, 286), (Role.RootGnawer, 252, 331),
            (Role.PodBug, 260, 220), (Role.RootGnawer, 236, 216), (Role.PodBug, 306, 260),
            (Role.RootGnawer, 126, 303), (Role.PodBug, 110, 320), (Role.RootGnawer, 151, 267),
            (Role.PodBug, 107, 230), (Role.RootGnawer, 134, 235), (Role.PodBug, 83, 318) }),
        ("Elite", 10, 10, new Vector2(225, 283), new[] {
            (Role.PlowBeast, 249, 290), (Role.PlowBeast, 288, 296), (Role.Frog, 244, 268),
            (Role.PodBug, 232, 325), (Role.Frog, 263, 301), (Role.PodBug, 236, 350), (Role.RootKing, 312, 282) })
    };
    var packs = new[] { B4Pack.Pebble, B4Pack.Earth, B4Pack.Fireball, B4Pack.Fire,
        B4Pack.Water, B4Pack.Undertow, B4Pack.Wind, B4Pack.Cyclone };
    var clusterHits = new[] { 1, 9, 4, 7, 6, 9, 8, 10 };
    if (!assertTuning) Console.WriteLine("scenario,stage,wave,spell,aim_x,aim_y,roster,preview,hits,kills,hp_lost,left_hits,elite_hp_lost");
    foreach (var scenario in scenarios)
    for (int index = 0; index < packs.Length; index++)
    {
        var pack = packs[index];
        var battle = PackPressureBattle(scenario.Stage, scenario.Wave);
        var targets = scenario.Targets.Select(target =>
        {
            var unit = battle.SpawnMonster(target.Role, new Vector2(target.X, target.Y));
            unit.Recovery = 1000;
            return unit;
        }).ToArray();
        var start = targets.Select(unit => unit.Health).ToArray();
        GivePack(battle, B4Battle.BasePack(pack));
        if (B4Battle.IsUpgradedPack(pack)) GivePack(battle, B4Battle.BasePack(pack));
        var aim = battle.AimSpell(pack, scenario.Aim, 0);
        int preview = aim.HasValue ? targets.Count(aim.Value.Hits) : 0;
        Check(battle.TryUsePack(scenario.Aim, 0) == aim.HasValue, "Pack pressure fixture agrees with drag validation.");
        Tick(battle, 365);
        var losses = targets.Select((unit, i) => start[i] - Math.Max(0, unit.Health)).ToArray();
        int hits = losses.Count(loss => loss > 0);
        int kills = targets.Count(unit => unit.Health <= 0);
        Check(hits == preview, $"{scenario.Name} {pack}: drag preview {preview} and actual hits {hits} agree at fixed positions.");
        if (assertTuning)
        {
            if (scenario.Name == "Cluster")
                Check(hits == clusterHits[index], $"The tuned footprint for {pack} should hit {clusterHits[index]} cluster targets, got {hits}.");
            if (scenario.Name == "Lone" && pack == B4Pack.Pebble)
                Check(kills == 1, "Pebble should still finish one leak when dropped just outside its old selection radius.");
            if (scenario.Name != "Lone") Check(kills < targets.Length, $"One {pack} cannot clear the {scenario.Name} fixture.");
        }
        else
        {
            string roster = string.Join('|', targets.Select((unit, i) => $"{unit.Role}:{start[i]}@{scenario.Targets[i].X}/{scenario.Targets[i].Y}"));
            int opposite = losses.Where((loss, i) => loss > 0 && scenario.Targets[i].X < B4Battle.Beacon.X).Count();
            int eliteLoss = losses.Where((_, i) => !B4Battle.IsSmallMonster(targets[i].Role)).Sum();
            Console.WriteLine($"{scenario.Name},{scenario.Stage},{scenario.Wave},{pack},{scenario.Aim.X},{scenario.Aim.Y},{roster},{preview},{hits},{kills},{losses.Sum()},{opposite},{eliteLoss}");
        }
    }

    const System.Reflection.BindingFlags fields = System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance;
    foreach (var scenario in new[] { (Stage: 1, Wave: 1, Frames: 503), (Stage: 8, Wave: 8, Frames: 610) })
    foreach (var pack in packs)
    {
        var battle = PackPressureBattle(scenario.Stage, scenario.Wave - 1,
            B4Relic.QuickDraw, B4Relic.RelayHorn, B4Relic.BasketClasp, B4Relic.EmberTile);
        typeof(B4Battle).GetMethod("StartWave", fields).Invoke(battle, null);
        typeof(B4Battle).GetField("nextSupply", fields).SetValue(battle, int.MaxValue);
        // Keep the unguarded carrot alive while a full late-game wave advances into the test area.
        typeof(B4Battle).GetField("<BeaconHealth>k__BackingField", fields).SetValue(battle, 1000);
        GivePack(battle, B4Pack.Fox);
        Check(battle.TryUsePack(new Vector2(180, 500), 0), "Deploy away from the approaches to prime the damage relic.");
        Tick(battle, 24);
        battle.Units.Single(unit => unit.Allied).Recovery = 1000;
        Tick(battle, scenario.Frames - 24);
        var targets = battle.Units.Where(unit => !unit.Allied).ToArray();
        int waveSize = B4CampaignWaves.Get(scenario.Stage, scenario.Wave).Total;
        Check(targets.Length == waveSize && battle.State == BattleState.Active,
            $"Stage {scenario.Stage} wave {scenario.Wave}: expected {waveSize} living monsters, found {targets.Length} ({battle.State}).");
        var start = targets.Select(unit => unit.Health).ToArray();
        var positions = targets.Select(unit => unit.Position).ToArray();
        var point = new Vector2(229, 283);
        GivePack(battle, pack);
        ((bool[])typeof(B4Battle).GetField("claspSlots", fields).GetValue(battle))[0] = true;
        var aim = battle.AimSpell(pack, point, 0);
        int preview = aim.HasValue ? targets.Count(aim.Value.Hits) : 0;
        Check(battle.TryUsePack(point, 0) == aim.HasValue, "Live wave casts use the same target selection as dragging.");
        Tick(battle, 340);
        var losses = targets.Select((unit, i) => start[i] - unit.Health).ToArray();
        int kills = targets.Count(unit => unit.Health <= 0);
        Check(kills < waveSize, $"A single relic-stacked {pack} must leave enemies in the two-sided live wave.");
        if (!assertTuning)
        {
            string roster = string.Join('|', targets.Select((unit, i) => FormattableString.Invariant($"{unit.Role}:{start[i]}@{positions[i].X:F1}/{positions[i].Y:F1}")));
            int opposite = losses.Where((loss, i) => loss > 0 && positions[i].X < B4Battle.Beacon.X).Count();
            Console.WriteLine($"Live-{scenario.Stage}-{scenario.Wave},{scenario.Stage},{scenario.Wave},{pack},229,283,{roster},{preview},{losses.Count(loss => loss > 0)},{kills},{losses.Sum()},{opposite},0");
        }
    }

    var overlap = PackPressureBattle(7, 7, B4Relic.QuickDraw, B4Relic.RelayHorn, B4Relic.EmberTile, B4Relic.BasketClasp);
    var firePoint = new Vector2(228, 283);
    var both = AddRelicEnemy(overlap, firePoint, 200);
    var claspEdge = AddRelicEnemy(overlap, firePoint + new Vector2(0, 58), 200);
    GivePack(overlap, B4Pack.Fox);
    Check(overlap.TryUsePack(new Vector2(285, 405), 0), "Manual deployment arms Relay Horn.");
    Tick(overlap, 24);
    overlap.Units.Single(unit => unit.Allied).Recovery = 1000;
    GivePack(overlap, B4Pack.Fire);
    GivePack(overlap, B4Pack.Fire);
    ((bool[])typeof(B4Battle).GetField("claspSlots", fields).GetValue(overlap))[0] = true;
    Check(overlap.TryUsePack(firePoint, 0) && overlap.TryUsePack(firePoint, 1), "Cast two overlapping fire fields.");
    int contactLoss = 200 - both.Health;
    Tick(overlap, 219);
    var late = AddRelicEnemy(overlap, firePoint, 200);
    Tick(overlap, 150);
    if (assertTuning)
    {
        Check(contactLoss == 42 && both.Health == 134 && claspEdge.Health == 152,
            "Overlapping fields each deal contact once. They share two fixed burn ticks, even with both damage relics.");
        Check(late.Health == 152, "Only Ember Tile's field can light a new arrival after the ordinary window ends.");
    }
    else Console.WriteLine($"FIRE_OVERLAP,contact={contactLoss},total={200 - both.Health},clasp_edge={200 - claspEdge.Health},late={200 - late.Health}");

    foreach (var pack in new[] { B4Pack.Undertow, B4Pack.Cyclone })
    {
        var shore = PackPressureBattle(10, 10, B4Relic.ShoreBoard);
        var bankTarget = AddRelicEnemy(shore, new Vector2(318, 283), 200, Role.PlowBeast);
        GivePack(shore, pack);
        Check(shore.TryUsePack(new Vector2(285, 283), 0), $"Cast {pack} toward the shore.");
        Tick(shore, 49);
        int relicCharges = 2 - shore.RelicRemaining(B4Relic.ShoreBoard);
        Check(B4Battle.CanDeployAt(bankTarget.Position) && bankTarget.Position.X > 325 && bankTarget.Position.X <= 327,
            $"{pack} stays inside the measured bank, starting x=318 and ending x={bankTarget.Position.X}.");
        Check(relicCharges == (pack == B4Pack.Cyclone ? 1 : 0), "Only wind can spend one Shore Board charge on the same target.");
        if (!assertTuning) Console.WriteLine($"BANK,{pack},x={bankTarget.Position.X:F2},damage={200 - bankTarget.Health},shore_charges={relicCharges}");
    }
    if (assertTuning) Console.WriteLine("PASS fixed wave pressure fixtures, overlapping fire relics and two-star push against the bank.");
}

static void WaitForRelicSupply(B4Battle battle, double end)
{
    for (int frame = 0; frame < 3000 && battle.CombatTime < end; frame++)
    {
        foreach (var unit in battle.Units) unit.Recovery = 1000;
        Tick(battle, 1);
    }
    Check(battle.CombatTime >= end, "The supply fixture reaches its requested battle time.");
}

var merging = RelicBattle();
GivePack(merging, B4Pack.Pebble);
GivePack(merging, B4Pack.Fireball);
GivePack(merging, B4Pack.Water);
GivePack(merging, B4Pack.Wind);
GivePack(merging, B4Pack.Pebble);
Check(merging.PackCount == 4 && merging.NextPack == B4Pack.Earth && merging.PackAt(1) == B4Pack.Fireball,
    "An incoming same-element one-star pack merges into the older slot even when the basket is full.");
GivePack(merging, B4Pack.Fireball);
Check(merging.PackCount == 4 && merging.PackAt(1) == B4Pack.Fire,
    "Two fire packs become a distinct two-star skill and keep their existing slot.");
var noChain = RelicBattle();
GivePack(noChain, B4Pack.Pebble);
GivePack(noChain, B4Pack.Pebble);
GivePack(noChain, B4Pack.Pebble);
Check(noChain.PackCount == 2 && noChain.NextPack == B4Pack.Earth && noChain.PackAt(1) == B4Pack.Pebble,
    "A third one-star pack cannot merge with the upgraded card.");

foreach (var direction in new[] { Vector2.UnitX, -Vector2.UnitX, Vector2.UnitY, -Vector2.UnitY })
{
    var projectile = RelicBattle();
    var origin = B4Battle.Beacon + direction * 55;
    var across = new Vector2(-direction.Y, direction.X);
    var centerTarget = AddRelicEnemy(projectile, origin);
    var edgeTarget = AddRelicEnemy(projectile, origin + across * B4SpellAim.FireballRadius);
    var outsideTarget = AddRelicEnemy(projectile, origin + across * (B4SpellAim.FireballRadius + 1));
    GivePack(projectile, B4Pack.Fireball);
    Check(projectile.TryUsePack(origin, 0) && centerTarget.Health == 150, "Fireball damage waits until landing.");
    Tick(projectile, 22);
    Check(centerTarget.Health == 150 && projectile.PackSpells[0].Pulses == 0, "The projectile cannot hit during travel.");
    Tick(projectile, 1);
    Check(centerTarget.Health == 108 && edgeTarget.Health == 108 && outsideTarget.Health == 150,
        "Fireball explodes once at its selected point and honors the circular edge.");
    Tick(projectile, 27);
    Check(centerTarget.Health == 108 && centerTarget.BurnTicksLeft == 0,
        "The one-star spell leaves no lingering burn.");
}
Console.WriteLine("PASS automatic upgrades and fireball flight, landing radius and one-shot damage.");

var relicClasp = RelicBattle(B4Relic.BasketClasp);
relicClasp.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble, B4Pack.Fireball, B4Pack.Fireball);
WaitForRelicSupply(relicClasp, 16.1);
Check(relicClasp.PackCount == 2 && relicClasp.NextSupplyMerge == B4Pack.Earth,
    "A held pebble previews the automatic earth merge.");
Check(relicClasp.TryUsePack(new Vector2(225, 320), 0), "Clear the stored hero.");
Check(!relicClasp.TryUsePack(Vector2.Zero, 1) && !relicClasp.PreviewHasClasp,
    "An invalid final release cannot arm the clasp.");
AddRelicEnemy(relicClasp, new Vector2(225, 300));
Check(relicClasp.TryUsePack(storageSlot: 1) && relicClasp.PreviewHasClasp,
    "Emptying the basket before a pair arms the clasp.");
WaitForRelicSupply(relicClasp, 32.1);
Check(relicClasp.PreviewHasClasp && relicClasp.NextSupplyMerge == B4Pack.Fire,
    "The clasp stays armed through ordinary draws.");
WaitForRelicSupply(relicClasp, 40.5);
Check(!relicClasp.PreviewHasClasp && relicClasp.PackAt(1) == B4Pack.Fire && relicClasp.HasClasp(1) &&
    relicClasp.AimSpell(B4Pack.Fire, new Vector2(220, 283), 1)?.Boosted == true,
    "The first successful merge uses the clasp and expands the fire ring.");
relicClasp.Reset(B4DirectionFixture.Roster, relics: new[] { B4Relic.BasketClasp });
Check(!relicClasp.PreviewHasClasp && relicClasp.RelicRemaining(B4Relic.BasketClasp) == 2,
    "A battle restart loses temporary marks and restores clasp uses.");

var relicTide = RelicBattle(B4Relic.TideBell);
var tideEnemy = AddRelicEnemy(relicTide, new Vector2(231, 283));
var relicAlreadyWet = AddRelicEnemy(relicTide, new Vector2(260, 283));
GivePack(relicTide, B4Pack.Water);
GivePack(relicTide, B4Pack.Wind);
Check(relicTide.TryUsePack(new Vector2(272, 283), 0) && relicTide.TryUsePack(new Vector2(205, 283), 1),
    "Cast water ahead of the monsters then push outward.");
Tick(relicTide, 35);
Check(tideEnemy.Position.X > 250 && tideEnemy.Stun > 0 && relicAlreadyWet.Stun == 0 &&
    relicTide.RelicRemaining(B4Relic.TideBell) == 1, "Only a surviving enemy pushed from outside into live water counts.");

var dryingTide = RelicBattle(B4Relic.TideBell);
var dryingEnemy = AddRelicEnemy(dryingTide, new Vector2(231, 283));
GivePack(dryingTide, B4Pack.Water);
GivePack(dryingTide, B4Pack.Wind);
Check(dryingTide.TryUsePack(new Vector2(272, 283), 0), "Place a water zone that will expire before the wind.");
Tick(dryingTide, 155);
Check(!dryingTide.PackSpells.Any(spell => spell.Aim.Pack == B4Pack.Water) &&
    dryingTide.TryUsePack(new Vector2(205, 283), 1), "The ordinary water expires before wind can use the imprint.");
Tick(dryingTide, 35);
Check(dryingEnemy.Position.X > 250 && dryingEnemy.Stun > 0,
    "A water imprint persists and can activate even after the slowing zone expires.");

for (int bearing = 0; bearing < 8; bearing++)
{
    float radians = bearing * MathF.PI / 4;
    var direction = new Vector2(MathF.Cos(radians), MathF.Sin(radians));
    var directionalTide = RelicBattle(B4Relic.TideBell);
    var enemy = AddRelicEnemy(directionalTide, B4Battle.Beacon + direction * 62);
    GivePack(directionalTide, B4Pack.Water);
    GivePack(directionalTide, B4Pack.Wind);
    Check(directionalTide.TryUsePack(B4Battle.Beacon + direction * 125, 0) &&
        directionalTide.TryUsePack(B4Battle.Beacon + direction * 40, 1), $"Cast Tide Bell in bearing {bearing}.");
    Tick(directionalTide, 36);
    Check(enemy.Stun > 0 && directionalTide.Cues.Any(cue =>
            cue.Kind == CueKind.Relic && cue.Relic == B4Relic.TideBell),
        $"Entering the visible rotated water imprint stuns in bearing {bearing}.");
}

var relicHorn = RelicBattle(B4Relic.RelayHorn, B4Relic.FieldWhistle);
var relicPosting = new Vector2(218, 283);
var closeEnemy = AddRelicEnemy(relicHorn, relicPosting + new Vector2(8, 0), role: Role.PlowBeast);
var farEnemy = AddRelicEnemy(relicHorn, relicPosting + new Vector2(0, 32));
GivePack(relicHorn, B4Pack.Fox);
GivePack(relicHorn, B4Pack.Pebble);
Check(relicHorn.TryUsePack(relicPosting, 0), "Manually deploy a hero near a single enemy.");
Tick(relicHorn, 19);
Check(closeEnemy.Position.X >= 241 && farEnemy.Position.Y == 315,
    "One enemy within 30 can be pushed on landing near the beacon.");
var relayHero = relicHorn.Units.Last(unit => unit.Allied && unit.Role == Role.Fox);
relayHero.Recovery = 1000;
Tick(relicHorn, 190);
Check(relicHorn.TryUsePack(closeEnemy.Position, 1) && closeEnemy.Health == 78 &&
    relicHorn.RelicRemaining(B4Relic.RelayHorn) == 0,
    "The first skill after landing gets rounded direct damage even past the old three-second window.");

var relicFire = RelicBattle(B4Relic.EmberTile);
var firePoint = new Vector2(250, 275);
GivePack(relicFire, B4Pack.Fire);
Check(relicFire.TryUsePack(firePoint, 0), "Lay the first fire before a target reaches it.");
Tick(relicFire, 217);
var relicLate = AddRelicEnemy(relicFire, firePoint);
Tick(relicFire, 1);
Check(relicLate.Health == 132 && relicFire.RelicRemaining(B4Relic.EmberTile) == 0,
    "The first fire lights a new enemy after its ordinary 3.4-second contact window.");

var relicStone = RelicBattle(B4Relic.Gravel);
var pebbleVictim = AddRelicEnemy(relicStone, new Vector2(260, 283), 22);
GivePack(relicStone, B4Pack.Pebble);
Check(relicStone.TryUsePack(pebbleVictim.Position, 0) && pebbleVictim.Health == 0 &&
    relicStone.Rubble.Count == 1 && relicStone.Rubble[0].Point == pebbleVictim.Position,
    "A fatal pebble lands one separate rubble patch at the target's feet.");
Tick(relicStone, 121);
Check(relicStone.Rubble.Count == 0, "The rubble expires on the battle clock.");

var relicArrow = RelicBattle(B4Relic.FoxArrow);
var relicShooter = relicArrow.Units.First(unit => unit.Role == Role.Rabbit);
var winding = AddRelicEnemy(relicArrow, relicShooter.Position + new Vector2(18, 0));
relicShooter.Recovery = 0;
relicShooter.SkillCooldown = 100;
Tick(relicArrow, 30);
Check(winding.Health == 128 && winding.Stun > 0 && relicArrow.RelicRemaining(B4Relic.FoxArrow) == 0,
    "A rabbit's first basic hit halts an enemy while a living fox is present.");

static void ClearFirstRelicWave(B4Battle battle)
{
    for (int frame = 0; frame < 800 && battle.CompletedWaves == 0; frame++)
    {
        foreach (var unit in battle.Units.Where(unit => !unit.Allied)) unit.Health = 0;
        Tick(battle, 1);
    }
    Check(battle.CompletedWaves == 1, "Clear the first wave and open the carryover break.");
}

var relicHandoff = RelicBattle(B4Relic.Handoff);
GivePack(relicHandoff, B4Pack.Fire);
GivePack(relicHandoff, B4Pack.Pebble);
ClearFirstRelicWave(relicHandoff);
while (relicHandoff.Wave == 1) Tick(relicHandoff, 1);
var markedFirePoint = new Vector2(240, 292);
var markedFirst = AddRelicEnemy(relicHandoff, markedFirePoint);
GivePack(relicHandoff, B4Pack.Water);
var unmarkedTarget = AddRelicEnemy(relicHandoff, new Vector2(280, 340));
Check(relicHandoff.TryUsePack(unmarkedTarget.Position, 2) && unmarkedTarget.Stun == 0,
    "A fresh unflagged skill does not spend the handoff.");
Tick(relicHandoff, 190);
Check(relicHandoff.TryUsePack(markedFirePoint, 0) && markedFirst.Stun > .34f,
    "The first carried skill can halt a directly hit enemy late in the next wave.");
var markedSecond = AddRelicEnemy(relicHandoff, markedFirePoint + new Vector2(4, 0));
Tick(relicHandoff, 1);
Check(markedSecond.Stun > .33f && relicHandoff.RelicRemaining(B4Relic.Handoff) == 0,
    "The same carried fire halts each enemy at first direct contact.");
Check(relicHandoff.TryUsePack(unmarkedTarget.Position, 1) && unmarkedTarget.Stun == 0,
    "Using one carried skill removes the flags from the other carried skills.");
Console.WriteLine("PASS original relic effects, including held preview, forced movement, landing and carryover.");

var drawRelic = RelicBattle(B4Relic.QuickDraw, B4Relic.RelayHorn);
var drawPoint = new Vector2(250, 278);
var drawTarget = AddRelicEnemy(drawRelic, drawPoint, role: Role.PlowBeast);
GivePack(drawRelic, B4Pack.Fox);
GivePack(drawRelic, B4Pack.Pebble);
Check(drawRelic.TryUsePack(new Vector2(225, 324), 0), "Deploy a hero to arm the horn after landing.");
GivePack(drawRelic, B4Pack.Water);
Tick(drawRelic, 19);
Check(drawRelic.IsQuickDrawReady(1) && !drawRelic.IsQuickDrawReady(0) &&
    !drawRelic.TryUsePack(Vector2.Zero, 1) && drawRelic.RelayHornReady,
    "Quick Draw follows true arrival order across a refill and invalid casts preserve both bonuses.");
Check(drawRelic.TryUsePack(drawPoint, 1) && drawTarget.Health == 69 &&
    drawRelic.TryUsePack(drawPoint, 0) && drawTarget.Health == 47,
    "Horn and Quick Draw add their percentages before rounding once and expire for the rest of the wave.");

var waterRelic = RelicBattle(B4Relic.ChannelStone);
GivePack(waterRelic, B4Pack.Water);
Check(waterRelic.TryUsePack(new Vector2(230, 283), 0), "Cast the first unmerged water pack.");
GivePack(waterRelic, B4Pack.Water);
Check(waterRelic.TryUsePack(new Vector2(320, 283), 0) &&
    waterRelic.PackSpells[0].Duration == 3.5f && waterRelic.PackSpells[1].Duration == 2.5f,
    "Channel Stone extends the first slow zone even if no enemy is present at casting.");

for (int bearing = 0; bearing < 8; bearing++)
{
    float angle = bearing * MathF.PI / 4;
    var forward = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
    var across = new Vector2(-forward.Y, forward.X);
    var cast = B4Battle.Beacon + forward * 26;
    var tide = RelicBattle();
    var waterStart = cast + forward * 28 + across * 48;
    var wet = AddRelicEnemy(tide, waterStart);
    var dry = AddRelicEnemy(tide, cast + across * 79);
    GivePack(tide, B4Pack.Water);
    GivePack(tide, B4Pack.Water);
    Check(tide.PackCount == 1 && tide.PackAt(0) == B4Pack.Undertow &&
        tide.TryUsePack(cast, 0) && wet.Health == 150, $"Undertow merges and starts upstream in bearing {bearing}.");
    Tick(tide, 5);
    Check(wet.Health == 150, "The upgraded wave waits until its front reaches the target.");
    Tick(tide, 36);
    Check(wet.Health == 116 && dry.Health == 150 &&
        Vector2.Distance(wet.Position, waterStart + forward * B4PackSpell.UndertowPush) < 1,
        $"Undertow crosses its wider rectangle once and pushes outward in bearing {bearing}.");

    var tripleWind = RelicBattle();
    var starts = new[] { cast + forward * 23 - across * 52, cast + forward * 23, cast + forward * 23 + across * 52 };
    var targets = starts.Select(point => AddRelicEnemy(tripleWind, point)).ToArray();
    var spared = AddRelicEnemy(tripleWind, cast + across * 71 + forward * 24);
    GivePack(tripleWind, B4Pack.Wind);
    GivePack(tripleWind, B4Pack.Wind);
    Check(tripleWind.PackCount == 1 && tripleWind.PackAt(0) == B4Pack.Cyclone &&
        tripleWind.TryUsePack(cast, 0) && targets.All(unit => unit.Health == 150),
        $"Triple Cyclone merges and starts at its anchor in bearing {bearing}.");
    Tick(tripleWind, 60);
    Check(spared.Health == 150 && targets.Select((unit, lane) =>
        unit.Health == 110 && Vector2.Distance(unit.Position, starts[lane] + forward * B4PackSpell.CyclonePush) < 1).All(hit => hit),
        $"Triple Cyclone hits each lane once and pushes straight ahead in bearing {bearing}.");
}
var longWind = new B4SpellAim(B4Pack.Cyclone, Vector2.Zero, Vector2.UnitX);
Check(longWind.Contains(new Vector2(204, 40)) && !longWind.Contains(new Vector2(205, 40)) &&
    !longWind.Contains(new Vector2(100, 71)) &&
    new B4SpellAim(B4Pack.Cyclone, Vector2.Zero, Vector2.UnitX, boosted: true).Contains(new Vector2(100, 71)),
    "Triple Cyclone covers its longer corridor, and Basket Clasp widens it further.");
Console.WriteLine("PASS 8 bearings for upgraded waves and three-lane wind, including one-hit edges and displacement.");
var quakeRelic = RelicBattle(B4Relic.QuakeWedge);
var quakeTarget = AddRelicEnemy(quakeRelic, new Vector2(245, 283));
GivePack(quakeRelic, B4Pack.Earth);
Check(quakeRelic.TryUsePack(quakeTarget.Position, 0), "Cast an Earth spell with Quake Wedge.");
Tick(quakeRelic, 22);
Check(quakeTarget.Health == 108 && quakeTarget.Stun > 1.15f,
    "Quake Wedge adds 0.4 seconds without changing Earth damage.");

var shoreRelic = RelicBattle(B4Relic.ShoreBoard, B4Relic.TideBell);
var wetShore = AddRelicEnemy(shoreRelic, new Vector2(296, 297));
var dryShore = AddRelicEnemy(shoreRelic, new Vector2(306, 270));
var otherShore = AddRelicEnemy(shoreRelic, new Vector2(308, 272));
var fourthShore = AddRelicEnemy(shoreRelic, new Vector2(292, 274));
GivePack(shoreRelic, B4Pack.Water);
GivePack(shoreRelic, B4Pack.Wind);
Check(shoreRelic.TryUsePack(new Vector2(323, 319), 0) &&
    shoreRelic.TryUsePack(new Vector2(254, 283), 1), "Send a wind into the right shoreline and a partial imprint.");
Tick(shoreRelic, 28);
var shoreCues = shoreRelic.Cues.Where(cue => cue.Kind == CueKind.Relic).ToArray();
Check(shoreCues.Count(cue => cue.Relic == B4Relic.TideBell) == 2 &&
    shoreCues.Count(cue => cue.Relic == B4Relic.ShoreBoard) == 2 &&
    shoreCues.Where(cue => cue.Relic == B4Relic.TideBell).Select(cue => cue.Point.Y)
        .Intersect(shoreCues.Where(cue => cue.Relic == B4Relic.ShoreBoard).Select(cue => cue.Point.Y)).Count() == 0 &&
    wetShore.Stun > 0 &&
    shoreRelic.RelicRemaining(B4Relic.ShoreBoard) == 0,
    $"A Tide Bell victim cannot spend a Shore Board charge. Cues: {string.Join(", ", shoreCues.Select(cue => (cue.Relic, cue.Point)))}");
Tick(shoreRelic, 22);
Check(!shoreRelic.WaterImprint.HasValue, "The consuming wind's imprint disappears after its last push.");

var reserveRelic = RelicBattle(B4Relic.ReserveKnot);
GivePack(reserveRelic, B4Pack.Fox);
GivePack(reserveRelic, B4Pack.Owl);
ClearFirstRelicWave(reserveRelic);
while (reserveRelic.Wave == 1) Tick(reserveRelic, 1);
Check(reserveRelic.HasReserveKnot(0) && reserveRelic.HasReserveKnot(1), "Both held hero packs receive knots.");
Check(reserveRelic.TryUsePack(new Vector2(256, 331), 0) && !reserveRelic.HasReserveKnot(1) &&
    reserveRelic.TryUsePack(new Vector2(239, 335), 1), "The first held hero consumes the wave's knots.");
Tick(reserveRelic, 17);
var reserveFox = reserveRelic.Units.Last(unit => unit.Role == Role.Fox);
var reserveOwl = reserveRelic.Units.Last(unit => unit.Role == Role.Owl);
Check(reserveFox.ReserveShield == 10 && reserveOwl.ReserveShield == 0,
    "Only the selected held hero lands with a reserve shield.");
reserveRelic.Hurt(reserveFox, 7);
reserveRelic.Hurt(reserveFox, 17);
Check(reserveFox.ReserveShield == 0 && reserveFox.Health == reserveFox.Maximum - 17,
    "A small first hit spends the whole knot, and the following hit deals normal damage.");

var deployRelic = RelicBattle(B4Relic.VanguardRibbon, B4Relic.ReliefRope);
var originalFox = deployRelic.Units.First(unit => unit.Role == Role.Fox);
var originalBadger = deployRelic.Units.First(unit => unit.Role == Role.Badger);
var deployment = new Vector2(253, 326);
originalFox.Position = deployment + new Vector2(-12, 0);
originalFox.SkillCooldown = 7;
originalBadger.Position = deployment + new Vector2(18, 0);
originalBadger.SkillCooldown = 6;
GivePack(deployRelic, B4Pack.Fox);
Check(deployRelic.ReliefRopeTarget(deployment) == originalFox && deployRelic.TryUsePack(deployment, 0),
    "The relief preview chooses the nearest older hero whose skill is on cooldown.");
Tick(deployRelic, 17);
var vanguardFox = deployRelic.Units.Last(unit => unit.Role == Role.Fox);
Check(vanguardFox.SkillCooldown == 0 && originalFox.SkillCooldown == 0 && originalBadger.SkillCooldown > 0,
    "Vanguard readies the new hero and Relief Rope readies only the nearest older hero.");
GivePack(deployRelic, B4Pack.Fox);
Check(deployRelic.TryUsePack(deployment, 0), "Play another hero in the same wave.");
Tick(deployRelic, 17);
Check(deployRelic.Units.Last(unit => unit.Role == Role.Fox).SkillCooldown > 0 && originalBadger.SkillCooldown > 0,
    "Vanguard and Relief Rope are consumed for the remainder of this wave.");

var swapRelic = RelicBattle(B4Relic.PackSwap);
swapRelic.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble,
    B4Pack.Fireball, B4Pack.Fireball, B4Pack.Water, B4Pack.Wind);
WaitForRelicSupply(swapRelic, 40.1);
GivePack(swapRelic, B4Pack.Fox);
double drawTimer = swapRelic.SecondsUntilSupply;
Check(swapRelic.PackSwapOffer == B4Pack.Wind && swapRelic.TrySwapPreview() &&
    !swapRelic.TrySwapPreview() && swapRelic.NextSupplyPack == B4Pack.Wind &&
    swapRelic.SecondsUntilSupply == drawTimer, "Pack Swap changes the water preview without breaking pairs or touching the clock.");
WaitForRelicSupply(swapRelic, 48.1);
Check(swapRelic.PackCount == 4 && swapRelic.NextSupplyPack == B4Pack.Wind, "A full draw retains the swapped preview.");
Check(swapRelic.TryUsePack(new Vector2(240, 320), 3), "Free one slot before the next natural supply.");
WaitForRelicSupply(swapRelic, 56.1);
Check(swapRelic.PackAt(3) == B4Pack.Wind && swapRelic.NextSupplyPack == B4Pack.Wind, "The replacement arrives and the old rotation continues.");
Console.WriteLine("PASS eight new relic effects, including draw order, hit priorities and preparation feedback.");

static void Tick(B4Battle battle, int frames)
{
    for (int i = 0; i < frames; i++) battle.Step(1f / 60f);
}

static B4Battle NewFixtureBattle(int seed)
{
    var battle = new B4Battle(seed: seed);
    battle.Reset(B4DirectionFixture.Roster);
    return battle;
}

static void FinishOpening(B4Battle battle)
{
    Check(battle.State == BattleState.Opening && battle.Wave == 0 &&
        battle.Drops.Count == 5 && battle.PackCount == 0, "The fixture queues five purchased packs.");
    for (int frame = 0; battle.State == BattleState.Opening && frame < 150; frame++)
    {
        Check(!battle.Units.Any(unit => !unit.Allied), "No enemies enter before all five heroes have landed.");
        Tick(battle, 1);
    }
    Check(battle.State == BattleState.Active && battle.Wave == 1 && battle.CombatTime == 0 &&
        battle.Units.Where(unit => unit.Allied).Select(unit => unit.Role).Distinct().Count() == 5,
        "The five different heroes land before wave one and the supply clock start.");
}

foreach (var role in new[] { Role.Sprout, Role.Mushroom })
{
    var targeting = NewFixtureBattle(seed: 7);
    FinishOpening(targeting);
    var nearest = targeting.Units.First(unit => unit.Role == Role.Fox);
    var farther = targeting.Units.First(unit => unit.Role == Role.Badger);
    foreach (var unit in targeting.Units)
    {
        unit.Position = new Vector2(-1000);
        unit.Recovery = 90;
    }
    for (int frame = 0; frame < 360 && !targeting.Units.Any(unit => unit.Role == role); frame++) Tick(targeting, 1);
    var monster = targeting.Units.First(unit => unit.Role == role);
    foreach (var unit in targeting.Units.Where(unit => !unit.Allied && unit != monster))
        unit.Recovery = 90;
    var origin = B4Battle.Beacon + new Vector2(0, -10);
    monster.Position = origin;
    monster.Windup = monster.Recovery = monster.Cooldown = 0;
    nearest.Position = origin + new Vector2(48, -36);
    farther.Position = origin + new Vector2(0, 60);
    Tick(targeting, 1);
    Check(monster.Moving && monster.Position.X > origin.X && monster.Windup <= 0,
        $"{role} chases a hero on the 60-pixel circle edge ahead of any core attack.");

    monster.Position = origin;
    nearest.Position = origin + new Vector2(0, -10);
    farther.Position = origin + new Vector2(12, 0);
    Tick(targeting, 1);
    Check(monster.Target == nearest && monster.Windup > 0, $"{role} selects the closest living hero.");

    monster.Windup = 0;
    nearest.Health = 0;
    farther.Position = origin + new Vector2(44, -44);
    Tick(targeting, 1);
    Check(monster.Target == null && monster.Windup > 0,
        $"{role} ignores a defeated hero and a living one outside the circle and winds up on the core.");

    farther.Position = origin + new Vector2(55, 0);
    Tick(targeting, 17);
    Check(targeting.BeaconHealth == B4Battle.BeaconMaximum && monster.Position.X > origin.X,
        $"{role} cancels the pending core hit and chases a hero that enters the circle during windup. " +
        $"Core {targeting.BeaconHealth}, monster {monster.Position}, hero {farther.Position}, windup {monster.Windup}, recovery {monster.Recovery}.");

    farther.Position = origin + new Vector2(0, -61);
    Tick(targeting, 17);
    Check(targeting.BeaconHealth < B4Battle.BeaconMaximum,
        $"{role} can hit the core once living heroes are out of range again.");
}
Console.WriteLine("PASS circular monster targeting, nearest living hero priority and core attack fallback for Sprout and Mushroom.");

var beaconBar = NewFixtureBattle(seed: 12);
Check(!beaconBar.BeaconHealthVisible, "The new battle starts with a hidden beacon health bar.");
FinishOpening(beaconBar);
Check(!beaconBar.BeaconHealthVisible, "Opening the first wave does not reveal beacon health.");
beaconBar.DamageBeacon(0);
Check(!beaconBar.BeaconHealthVisible, "Zero damage does not reveal beacon health.");
beaconBar.DamageBeacon(7);
Check(beaconBar.BeaconHealthVisible && beaconBar.BeaconHealth == 93 &&
    beaconBar.BeaconHealthBeforeHit == 100 && beaconBar.BeaconHitAge == 0,
    "A real hit reveals updated health and starts the lost-health animation at the previous value.");
Tick(beaconBar, 90);
Check(beaconBar.BeaconHealthVisible, "The bar stays visible during a brief lull.");
beaconBar.DamageBeacon(5);
Check(beaconBar.BeaconHealth == 88 && beaconBar.BeaconHealthBeforeHit == 93 && beaconBar.BeaconHitAge == 0,
    "Another hit refreshes visibility and uses the last actual health.");
beaconBar.SetPaused(true);
Tick(beaconBar, 180);
Check(beaconBar.BeaconHealthVisible && beaconBar.BeaconHitAge == 0, "Pause freezes the bar.");
beaconBar.SetPaused(false);
Tick(beaconBar, 122);
Check(!beaconBar.BeaconHealthVisible && beaconBar.BeaconHealth == 88, "The bar hides after two quiet battle seconds.");
beaconBar.DamageBeacon(100);
Check(beaconBar.BeaconHealthVisible && beaconBar.BeaconHealth == 0, "Lethal damage still shows the empty bar.");
Tick(beaconBar, 122);
Check(beaconBar.State == BattleState.Defeat && !beaconBar.BeaconHealthVisible, "The bar can expire after defeat.");
beaconBar.Reset(B4DirectionFixture.Roster);
Check(!beaconBar.BeaconHealthVisible && beaconBar.BeaconHealth == 100, "Restart hides the restored bar.");
Console.WriteLine("PASS beacon health starts hidden, reveals on real damage, refreshes, pauses and hides again.");

var talentRun = new B4Preparation(seed: 7);
Check(B4TalentLayout.Routes.Count == 18 && B4TalentLayout.Routes.Count(route => route.Combination) == 6 &&
    B4TalentLayout.Routes.Count(route => route.CrossArea && route.Combination) == 3 &&
    B4TalentLayout.Routes.All(route => !route.CrossArea || route.Combination),
    "The focused web has eighteen prerequisites and three cross-area links, all leading to combination nodes.");
foreach (var node in B4TalentWeb.Nodes)
{
    var incoming = B4TalentLayout.Routes.Where(route => route.To == node.Id).ToArray();
    Check(incoming.Length <= 2 && (incoming.Length != 2 || incoming.All(route => route.Combination)),
        $"Only combination nodes should have two prerequisites: {node.Id}.");
}
foreach (var route in B4TalentLayout.Routes)
{
    Check(route.Points[0] == B4TalentLayout.Edge(route.From, route.Points[1]) &&
        route.Points[^1] == B4TalentLayout.Edge(route.To, route.Points[^2]),
        $"The {route.From} to {route.To} route meets the visible edge of each node.");
    for (int point = 1; point < route.Points.Count; point++)
    {
        var first = route.Points[point - 1];
        var second = route.Points[point];
        Check((first.X == second.X) != (first.Y == second.Y) && B4TalentLayout.HasClearPassage(route.From, route.To, first, second),
            $"The {route.From} to {route.To} route has straight runs and avoids unrelated node cards and landmarks.");
    }
}
for (int firstRoute = 0; firstRoute < B4TalentLayout.Routes.Count; firstRoute++)
for (int secondRoute = firstRoute + 1; secondRoute < B4TalentLayout.Routes.Count; secondRoute++)
{
    var first = B4TalentLayout.Routes[firstRoute];
    var second = B4TalentLayout.Routes[secondRoute];
    if (first.From == second.From || first.From == second.To || first.To == second.From || first.To == second.To) continue;
    for (int a = 1; a < first.Points.Count; a++)
    for (int b = 1; b < second.Points.Count; b++)
    {
        var p = first.Points[a - 1];
        var q = first.Points[a];
        var r = second.Points[b - 1];
        var s = second.Points[b];
        bool routesTouch = Math.Min(p.X, q.X) <= Math.Max(r.X, s.X) && Math.Min(r.X, s.X) <= Math.Max(p.X, q.X) &&
            Math.Min(p.Y, q.Y) <= Math.Max(r.Y, s.Y) && Math.Min(r.Y, s.Y) <= Math.Max(p.Y, q.Y);
        Check(!routesTouch, $"Unrelated paths {first.From} → {first.To} and {second.From} → {second.To} must be separate.");
    }
}
Check(B4TalentWeb.Nodes.Count == 20 && talentRun.TalentPoints == 2 && talentRun.Coins == 26,
    "The talent web contains twenty nodes and starts with two points separate from coins.");
Check(!talentRun.TryLearn(B4Talent.FoxGuard) && talentRun.TryLearn(B4Talent.CarrotHealth) &&
    talentRun.TryLearn(B4Talent.WaveRepair) && talentRun.TalentPoints == 0 && talentRun.Coins == 26,
    "The defense line leads from the carrot to repairs.");
Check(!talentRun.MeetsRequirements(B4Talent.FoxGuard) && talentRun.MeetsRequirements(B4Talent.EarlySupply),
    "Repairs no longer unlock a fox talent, and supply has an independent entry.");
Check(talentRun.Begin() && talentRun.ObserveWaves(2) == 1 && talentRun.ObserveWaves(3) == 0 &&
    talentRun.TalentPoints == 0 && !talentRun.TryLearn(B4Talent.Frontline),
    "Completing the second wave records one pending point and leaves talents locked during combat.");
talentRun.Settle(false);
Check(talentRun.TalentReward == 1 && talentRun.TalentPoints == 1 && talentRun.Continue() && talentRun.Round == 1,
    "Defeat credits completed milestones and keeps the same stage.");
Check(talentRun.Begin() && talentRun.ObserveWaves(2) == 0 && talentRun.ObserveWaves(4) == 1,
    "A retry only earns the milestone still missing from the same stage.");
talentRun.Settle(true);
Check(talentRun.TalentReward == 2 && talentRun.ClaimReward() && !talentRun.ClaimReward() &&
    SelectFirstRelic(talentRun) && talentRun.Continue() && !talentRun.TryLearn(B4Talent.FoxGuard) && talentRun.TryLearn(B4Talent.Frontline) &&
    talentRun.TryLearn(B4Talent.FoxGuard) && !talentRun.MeetsRequirements(B4Talent.VineGuard),
    "The fox requires frontline training, and the combined guard remains gated until the second clear.");
Check(talentRun.Begin(), "Start the second stage.");
talentRun.Settle(true);
Check(talentRun.ClaimReward() && SelectFirstRelic(talentRun) && talentRun.Continue() && talentRun.TryLearn(B4Talent.VineGuard),
    "The combined guard node accepts both prerequisites after stage two.");

var talentShop = new B4Preparation(seed: 3);
Check(talentShop.TryLearn(B4Talent.MarketIncome) && talentShop.Coins == 28, "Learning income credits this preparation once.");
Check(talentShop.Begin(), "Start the first market route stage.");
talentShop.Settle(true);
Check(talentShop.ClaimReward() && SelectFirstRelic(talentShop) && talentShop.Continue() && talentShop.Coins == 58 &&
    talentShop.TryLearn(B4Talent.BasicPackDiscount) && talentShop.TryLearn(B4Talent.FreeRefresh),
    "A new preparation credits income and the earned points buy the two early shop talents.");
talentShop.SetShopFixture(0, 0, 1, 3, foxOffer, foxOffer);
Check(talentShop.Price(0) == 1 && talentShop.TryBuy(0) && talentShop.Price(1) == 3 &&
    talentShop.Opening.Count == 1 && talentShop.PaidPackCount == 1 && talentShop.RefreshPrice == 0 &&
    talentShop.TryRefresh() && talentShop.RefreshPrice == 2,
    "The single-pack discount applies across duplicates, and the free refresh is spent once.");
talentShop.SetShopFixture(0, 1, 2, 3, foxOffer, foxOffer);
Check(talentShop.TryBuy(4) && talentShop.Opening[1] == Role.Fox && talentShop.Coins == 53,
    "A career pack guarantees the displayed role and debits its price.");
var originalOpening = talentShop.Opening.ToArray();
talentShop = B4Preparation.RestoreCheckpoint(talentShop.CaptureCheckpoint(2));
Check(talentShop != null && talentShop.Opening.SequenceEqual(originalOpening) &&
    talentShop.Order.SequenceEqual(new[] { 0, foxOffer }) && talentShop.SoldAt(4) &&
    talentShop.Price(0) == 3 && talentShop.RefreshPrice == 2,
    "A checkpoint keeps the drawn hero, the post-refresh order, and the spent shop entitlements.");
talentShop.Refund();
Check(talentShop.Coins == 58 && talentShop.Price(0) == 1 && talentShop.CanBuy(4) && talentShop.RefreshPrice == 2,
    "Refund returns the actual spend and single-pack discount eligibility while retaining the used refresh.");
for (int stage = 2; stage <= 4; stage++)
{
    Check(talentShop.Begin(), "The market route can still start each battle.");
    talentShop.Settle(true);
    Check(talentShop.ClaimReward() && SelectFirstRelic(talentShop) && talentShop.Continue(), "Advance the market route after each claim.");
    if (stage == 2) Check(talentShop.TryLearn(B4Talent.CareerOrder) && talentShop.TryLearn(B4Talent.Backline),
        "The shop and hero training lines can be advanced separately.");
    if (stage == 3) Check(talentShop.TryLearn(B4Talent.RabbitArrows), "Backline training unlocks bow specialization.");
}
Check(talentShop.TryLearn(B4Talent.RabbitDiscount) && talentShop.TalentPoints == 1,
    "The two branches meet at the rabbit discount after both prerequisites are learned.");
Check(!talentShop.SetCareerOrder(Role.Sprout) && talentShop.SetCareerOrder(Role.HoundKnight) &&
    talentShop.SetCareerOrder(Role.Rabbit) && talentShop.TryRefresh() && !talentShop.SetCareerOrder(Role.Fox) &&
    B4Preparation.CareerOf(talentShop.OfferAt(0)) == Role.Rabbit && talentShop.Price(0) == 2,
    "A career order guarantees the desired pack and the rabbit discount applies independently.");
int rabbitOffer = B4Preparation.CareerOffer(Role.Rabbit);
talentShop.SetShopFixture(rabbitOffer, 1, rabbitOffer, 2, 3, 0);
int coinsBeforeDeals = talentShop.Coins;
Check(talentShop.TryBuy(0) && talentShop.TryBuy(1) && talentShop.Coins == coinsBeforeDeals - 9 &&
    talentShop.Price(2) == 4 && talentShop.PaidPackCount == 4,
    "The rabbit discount is limited to the first matching purchase and the bundle counts as three packs.");
talentShop.Refund();
Check(talentShop.Coins == coinsBeforeDeals && talentShop.Price(0) == 2 && talentShop.Price(1) == 7 &&
    !talentShop.CanOrderCareer && talentShop.RefreshPrice == 2,
    "Refund restores discounted purchase eligibility at actual prices and leaves the consumed shop actions counted.");
Check(talentShop.Begin() && talentShop.ObserveWaves(8) == 0, "Final-stage waves grant no additional talent points.");
talentShop.Settle(false);
Check(talentShop.TalentReward == 0 && talentShop.TalentPoints == 1, "Final-stage settlement grants no talent milestones.");

var bulkShop = new B4Preparation(seed: 3);
Check(bulkShop.TryLearn(B4Talent.MarketIncome) && bulkShop.TryLearn(B4Talent.EarlySupply) &&
    bulkShop.MeetsRequirements(B4Talent.PebbleDamage) && !bulkShop.MeetsRequirements(B4Talent.BulkDiscount) &&
    bulkShop.Begin(), "Supply and market can be entered independently without opening future nodes.");
bulkShop.Settle(true);
Check(bulkShop.ClaimReward() && SelectFirstRelic(bulkShop) && bulkShop.Continue() && bulkShop.TryLearn(B4Talent.BasicPackDiscount) &&
    bulkShop.MeetsRequirements(B4Talent.BulkDiscount) && bulkShop.TryLearn(B4Talent.PebbleDamage),
    "The bulk discount follows the single-pack discount, while hard pebble requires early supply only.");
Check(bulkShop.Begin(), "Advance the second stage of the procurement route.");
bulkShop.Settle(true);
Check(bulkShop.ClaimReward() && SelectFirstRelic(bulkShop) && bulkShop.Continue() && bulkShop.TryLearn(B4Talent.BulkDiscount),
    "The third stage unlocks the learned bulk discount.");
bulkShop.SetShopFixture(0, 1, 2, 3, foxOffer, B4Preparation.PatrolOffer);
Check(bulkShop.Price(1) == 5 && !bulkShop.MeetsRequirements(B4Talent.PurchaseSupply),
    "Bulk discount is priced correctly, and procurement waits for the larger tray too.");

var talentedBattle = NewFixtureBattle(seed: 12);
talentedBattle.Reset(B4DirectionFixture.Roster, talents: new B4TalentLoadout(
    B4TalentWeb.Bit(B4Talent.CarrotHealth) | B4TalentWeb.Bit(B4Talent.EarlySupply) |
    B4TalentWeb.Bit(B4Talent.LargerBasket) | B4TalentWeb.Bit(B4Talent.PurchaseSupply), 3));
FinishOpening(talentedBattle);
Check(talentedBattle.BeaconHealth == 110 && talentedBattle.StorageCapacity == 5 &&
    talentedBattle.SecondsUntilSupply == 6 && talentedBattle.PackCount == 0,
    "The battle snapshot changes actual health, capacity, timing and empty opening basket.");
Tick(talentedBattle, 360);
Check(talentedBattle.PackCount == 2 && talentedBattle.PackAt(1) == B4Pack.Pebble && talentedBattle.SecondsUntilSupply > 7.99,
    "Procurement does not consume the normal supply rotation and later supplies retain the eight-second interval.");
var guardTalent = new B4DirectionFixture(Role.Fox, true, 0, new B4TalentLoadout(
    B4TalentWeb.Bit(B4Talent.Frontline) | B4TalentWeb.Bit(B4Talent.FoxGuard) | B4TalentWeb.Bit(B4Talent.VineGuard) |
    B4TalentWeb.Bit(B4Talent.WaveRepair), 0));
var baselineGuard = new B4DirectionFixture(Role.Fox, true, 0);
guardTalent.AdvanceToRelease();
Check(guardTalent.Hero.Maximum == baselineGuard.Hero.Maximum + 8 && Math.Abs(guardTalent.Hero.GuardTime - 3.5f) < .02f &&
    guardTalent.Battle.DamageBeacon(10) && guardTalent.Battle.BeaconHealth == 96 &&
    guardTalent.Battle.DamageBeacon(10) && guardTalent.Battle.BeaconHealth == 86,
    "Frontline health and the longer guard apply, and Vine Guard reduces only the first hit of a wave.");
for (int frame = 0; frame < 900 && guardTalent.Battle.Wave < 2; frame++)
{
    foreach (var enemy in guardTalent.Battle.Units)
        if (!enemy.Allied) guardTalent.Battle.Hurt(enemy, enemy.Health);
    Tick(guardTalent.Battle, 1);
}
Check(guardTalent.Battle.CompletedWaves == 1 && guardTalent.Battle.BeaconHealth == 90,
    "Wave repair restores four health at the start of the next wave.");
var arrowTalent = new B4DirectionFixture(Role.Rabbit, true, 0, new B4TalentLoadout(
    B4TalentWeb.Bit(B4Talent.Backline) | B4TalentWeb.Bit(B4Talent.RabbitArrows), 0));
arrowTalent.AdvanceToRelease();
Check(arrowTalent.Hero.Maximum == new B4DirectionFixture(Role.Rabbit, true, 0).Hero.Maximum + 8 &&
    arrowTalent.Battle.Shots.Count(shot => shot.Kind == ShotKind.WindArrow) == 4,
    "Backline health and all four independent wind projectiles apply.");
var bladeTalent = new B4DirectionFixture(Role.Badger, true, 0, new B4TalentLoadout(B4TalentWeb.Bit(B4Talent.BadgerCleave), 0));
bladeTalent.Target.Health = 100;
bladeTalent.AdvanceToRelease();
Check(bladeTalent.Target.Health == 42, "The badger deals 58 damage after applying and rounding the specialization.");
var orbTalent = new B4DirectionFixture(Role.Owl, true, 0, new B4TalentLoadout(B4TalentWeb.Bit(B4Talent.OwlBurst), 0));
orbTalent.AdvanceToRelease();
Check(Math.Abs(orbTalent.AdvanceToImpact().Radius - 36.8f) < .01f, "The expanded orb exposes its actual radius to the renderer.");
var healTalent = new B4DirectionFixture(Role.Sheep, true, 0, new B4TalentLoadout(B4TalentWeb.Bit(B4Talent.SheepHeal), 0));
healTalent.AdvanceToRelease();
healTalent.AdvanceToImpact();
Check(healTalent.Target.Health == 52, "The healer restores 40 health after specialization rounding.");
Console.WriteLine("PASS twenty-node talent routes, stage milestones, distinct resources, shop entitlements, refunds and combat talent snapshots.");

var preparation = new B4Preparation(seed: 12);
preparation.SetShopFixture(0, 1, 2, 3, 3, B4Preparation.PatrolOffer);
Check(B4Preparation.Offers.Select(item => item.Price).SequenceEqual(new[] { 3, 7, 5, 12 }) &&
    preparation.Coins == 26 && !preparation.TryBuy(-1) && !preparation.TryBuy(preparation.OfferCount) &&
    preparation.Price(5) == 5 && preparation.CanBuy(5),
    "Catalog prices are unchanged and the patrol pack uses the same shelf.");
Check(preparation.TryBuy(3) && preparation.Coins == 14 && preparation.Opening.Count == 3 &&
    preparation.Opening.All(role => role == Role.Owl || role == Role.Badger) &&
    preparation.Opening.Distinct().Count() < 3,
    "The upgrade triple costs 12 and rolls three from a two-hero pool with repeats.");
Check(!preparation.TryBuy(3) && preparation.TryBuy(4) && !preparation.TryBuy(0), "The shop cannot spend beyond the available balance.");
preparation.Refund();
preparation.Refund();
Check(preparation.Order.Count == 0 && preparation.Opening.Count == 0 && preparation.Coins == 26,
    "Refund restores the bundle price exactly once and clears its three pending picks.");
Check(preparation.TryBuy(0) && preparation.TryBuy(1) && preparation.Coins == 16 &&
    preparation.Order.Count == 2 && preparation.Opening.Count == 4 &&
    preparation.Begin() && !preparation.Begin() && !preparation.TryBuy(1), "Selected supply is paid only once.");
var crew = preparation.Opening.ToArray();
preparation.LeaveBattle();
Check(preparation.Begin() && crew.SequenceEqual(preparation.Opening), "Returning to camp preserves selected supplies and their rolls.");
var withSupply = new B4Battle(seed: 2);
withSupply.Reset(preparation.Opening);
Check(withSupply.Drops.Count == 4 && withSupply.Drops.All(drop => drop.Purchased) &&
    withSupply.Drops.Select(drop => drop.Role).SequenceEqual(crew) &&
    withSupply.Drops.Zip(withSupply.Drops.Skip(1), (first, second) => first.TimeToLand < second.TimeToLand).All(value => value),
    "The basic single and triple deploy four separate purchased drops in order.");
for (int frame = 0; frame < 150 && withSupply.State == BattleState.Opening; frame++) Tick(withSupply, 1);
Check(withSupply.Wave == 1 && withSupply.Units.Count(unit => unit.Allied) == 4 && withSupply.CombatTime == 0,
    "The first wave waits for the purchased heroes to land.");
preparation.Settle(true);
preparation.Settle(true);
Check(preparation.Reward == 28 && preparation.Coins == 16 && preparation.Order.Count == 0,
    "Victory offers the reward without crediting it, and purchased supplies are consumed.");
preparation.Continue();
Check(preparation.Round == 1 && preparation.InBattle, "An unclaimed victory cannot advance.");
Check(preparation.ClaimReward() && !preparation.ClaimReward() && preparation.Coins == 44 && SelectFirstRelic(preparation),
    "The victory reward is credited exactly once when claimed.");
preparation.Continue();
preparation.Continue();
preparation.SetShopFixture(0, 1, 2, 3, foxOffer, B4Preparation.PatrolOffer);
Check(preparation.Round == 2 &&
    preparation.TryBuy(2) && preparation.Coins == 39 && preparation.Begin() &&
    preparation.Opening.Count == 1 && B4Preparation.DropPool(2).Any(item => item.Role == preparation.Opening[0]),
    "Victory advances one round and the upgrade single still costs 5.");
preparation.Settle(false);
Check(!preparation.ClaimReward(), "Defeat already credited its retry budget.");
preparation.Continue();
Check(preparation.Round == 2 && preparation.Coins == 65 && !preparation.InBattle,
    "A defeat grants the base budget and allows preparation at the same round.");
var basic = new B4Preparation(seed: 81);
basic.SetShopFixture(0, 1, 2, 3, foxOffer, B4Preparation.PatrolOffer);
var expectedBasicDraw = new Random(81);
for (int order = 0; order < 100; order++)
{
    Check(basic.TryBuy(1), "The basic triple can be bought at its approved price.");
    for (int subpack = 0; subpack < 3; subpack++)
    {
        int roll = expectedBasicDraw.Next(110);
        Role expected = roll < 40 ? Role.Fox : roll < 80 ? Role.Rabbit : Role.Sheep;
        Check(basic.Opening[subpack] == expected, "Each basic subpack uses an independent 40:40:30 roll.");
    }
    basic.Refund();
}
Console.WriteLine("PASS six shop slots, independent duplicate stock, bundle rolls, refunds, separate opening drops, and round progression.");

var campaign = new B4Preparation(seed: 7);
var rosters = new[]
{
    ("Sprout", "Mushroom", "BarkBeetle"), ("Sprout", "Frog", "PlowBeast"),
    ("Mushroom", "Frog", "ThornWasp"), ("Mushroom", "PodBug", "BarkBeetle"),
    ("Sprout", "RootGnawer", "ThornWasp"), ("Frog", "MudSnail", "PlowBeast"),
    ("Mushroom", "BurstPod", "BarkBeetle"), ("PodBug", "RootGnawer", "PlowBeast"),
    ("MudSnail", "BurstPod", "ThornWasp"), ("Frog", "PodBug", "PlowBeast"),
};
var firstCounts = new[] { (4, 2), (5, 3), (5, 4), (6, 3), (8, 6), (9, 5), (10, 5), (8, 7), (9, 7), (10, 6) };
var finalCounts = new[] { (6, 5), (8, 5), (7, 8), (10, 7), (11, 10), (13, 8), (13, 9), (12, 11), (12, 12), (11, 9) };
for (int stage = 1; stage <= rosters.Length; stage++)
{
    Check(campaign.Round == stage && !campaign.CampaignCleared && campaign.Begin(),
        $"Preparation opens stage {stage} before marking the campaign complete.");
    var stageBattle = new B4Battle(seed: 7);
    stageBattle.Reset(B4DirectionFixture.Roster, stage: campaign.Round);
    FinishOpening(stageBattle);
    var actual = Enumerable.Range(0, 10).Select(_ => new List<string>()).ToArray();
    var firstFlankSpawns = new List<float>();
    for (int frame = 0; frame < 18000 && stageBattle.State == BattleState.Active; frame++)
    {
        Check(stageBattle.Wave is >= 1 and <= 10, $"Stage {stage} keeps to ten waves.");
        foreach (var enemy in stageBattle.Units.Where(unit => !unit.Allied && unit.Health > 0))
        {
            actual[stageBattle.Wave - 1].Add(enemy.Role.ToString());
            if (stage is 2 or 8 && stageBattle.Wave == 3 && enemy.Role == Role.PlowBeast)
                Check(enemy.Maximum == (stage == 2 ? 94 : 120),
                    $"Stage {stage} gives its trial-wave Plow Beast the configured health.");
            if (stage is 2 or 8 or 9 && stageBattle.Wave == 8 && firstFlankSpawns.Count < 6)
                firstFlankSpawns.Add(enemy.RallyPoint.X - B4Battle.Beacon.X);
            enemy.Health = 0;
        }
        Tick(stageBattle, 1);
    }
    Check(stageBattle.State == BattleState.Victory && stageBattle.CompletedWaves == 10,
        $"Stage {stage} wins only after ten cleared waves.");
    if (stage is 2 or 8 or 9)
    {
        Check(firstFlankSpawns.Count == 6 && firstFlankSpawns.Take(3).All(x => x * firstFlankSpawns[0] > 0) &&
            firstFlankSpawns.Skip(3).All(x => x * firstFlankSpawns[0] < 0),
            $"Stage {stage}, wave eight releases a three-monster squad from each side in sequence.");
    }
    var (smallA, smallB, elite) = rosters[stage - 1];
    for (int wave = 1; wave <= 10; wave++)
    {
        var spawns = actual[wave - 1];
        int countA = spawns.Count(role => role == smallA), countB = spawns.Count(role => role == smallB);
        int eliteCount = wave == 10 ? 2 : wave is 3 or 7 ? 1 : 0;
        bool hasBoss = stage == 10 && wave == 10;
        Check(countA > 0 && countB > 0 && spawns.Count == countA + countB + eliteCount + (hasBoss ? 1 : 0) &&
            spawns.Take(countA + countB).All(role => role == smallA || role == smallB) &&
            spawns.Skip(countA + countB).Take(eliteCount).All(role => role == elite) &&
            (!hasBoss || spawns.Last() == "RootKing"),
            $"Stage {stage}, wave {wave}: use the approved roster, elites only at the tail of waves 3/7/10, and the boss only last in 10-10.");
        if (wave is 1 or 10)
            Check((countA, countB) == (wave == 1 ? firstCounts : finalCounts)[stage - 1],
                $"Stage {stage}, wave {wave}: use the approved small-monster counts.");
    }
    int coins = campaign.Coins;
    campaign.Settle(true);
    campaign.Settle(true);
    Check(campaign.ClaimReward() && campaign.Coins == coins + 28, "Each victory can be claimed once.");
    if (stage == 10)
        Check(campaign.CampaignCleared && campaign.RelicOffers.Count == 0 && !campaign.Continue() &&
            campaign.Relics.Count == 4, "Stage ten completes the campaign with the existing four-relic budget.");
    else
        Check((campaign.RelicOffers.Count == 0 || SelectFirstRelic(campaign)) && campaign.Continue() && !campaign.Continue() && campaign.Round == stage + 1,
            $"Clearing stage {stage} advances exactly once.");
}
Console.WriteLine("PASS ten stages and one hundred waves, opening and final counts, elite order, one final boss and campaign progression.");
var finishedCampaign = B4Preparation.RestoreCheckpoint(campaign.CaptureCheckpoint(3));
Check(finishedCampaign != null && finishedCampaign.CampaignCleared && !finishedCampaign.ClaimReward() &&
    !finishedCampaign.Continue() && finishedCampaign.Relics.Count == 4,
    "Restarting a cleared campaign keeps its four relics and cannot pay its final reward twice.");
var brokenOrder = campaign.CaptureCheckpoint(1);
brokenOrder.Order = new[] { 1 };
Check(B4Preparation.RestoreCheckpoint(brokenOrder) == null, "An incomplete three-pack order is rejected.");

var burstBattle = new B4Battle(seed: 30);
burstBattle.Reset(B4DirectionFixture.Roster, stage: 7);
var burstPod = FindMonsterInBattle(burstBattle, Enum.Parse<Role>("BurstPod"));
var burstHeroes = burstBattle.Units.Where(unit => unit.Allied).ToArray();
burstPod.Position = new Vector2(100, 275);
burstPod.Recovery = burstPod.SkillCooldown = 0;
foreach (var ally in burstHeroes) ally.Position = new Vector2(400, 400);
burstHeroes[0].Position = burstPod.Position + new Vector2(14, 0);
burstHeroes[1].Position = burstPod.Position + new Vector2(27, 0);
TickEliteFixture(burstBattle, burstPod, 20);
Check(burstPod.CastingSkill && burstPod.Windup > 0 && burstHeroes[0].Health == burstHeroes[0].Maximum,
    "The BurstPod shows its windup without dealing early damage.");
TickEliteFixture(burstBattle, burstPod, 50);
Check(burstPod.Health == 0 && burstHeroes[0].Health == burstHeroes[0].Maximum - 11 &&
    burstHeroes[1].Health == burstHeroes[1].Maximum,
    "The BurstPod bursts once, dies and damages only heroes inside the marked circle.");
Check(burstBattle.Cues.SingleOrDefault(cue => cue.Kind == CueKind.BurstPodContact)?.Point == burstHeroes[0].Position,
    "The BurstPod emits contact feedback only at the hero that the blast reached.");

var fullRun = new B4Preparation(seed: 1);
var campaignBattle = new B4Battle(seed: 1);
for (int stage = 1; stage <= 3; stage++)
{
    fullRun.SetShopFixture(1, 1, B4Preparation.CareerOffer(Role.Sheep), B4Preparation.CareerOffer(Role.Owl),
        B4Preparation.CareerOffer(Role.Rabbit), 0);
    for (int slot = 0; slot < fullRun.OfferCount; slot++) fullRun.TryBuy(slot);
    Check(fullRun.Round == stage && fullRun.Begin(), $"The campaign reached preparation for stage {stage}.");
    campaignBattle.Reset(fullRun.Opening, fullRun.Round, relics: fullRun.Relics);
    Check(fullRun.Relics.Count == stage - 1 && fullRun.Relics.All(campaignBattle.HasRelic),
        $"Stage {stage} starts with all relics from the earlier victories.");
    for (int frame = 0; frame < 14400 && campaignBattle.State <= BattleState.Active; frame++)
    {
        Tick(campaignBattle, 1);
        if (frame % 12 == 0) campaignBattle.TryUsePack();
    }
    bool won = campaignBattle.State == BattleState.Victory;
    Check(campaignBattle.State is BattleState.Victory or BattleState.Defeat && (stage == 3 || won),
        $"With real purchases and deployments, stage {stage} reaches settlement and the first two stages can be cleared.");
    fullRun.Settle(won);
    Check(fullRun.Reward == (won ? 28 : 26), $"Stage {stage} reports its victory or defeat reward.");
    if (won) Check(fullRun.ClaimReward() && SelectFirstRelic(fullRun), $"Stage {stage} victory reward can be claimed.");
    fullRun.Continue();
}
Check(fullRun.Round == (campaignBattle.State == BattleState.Victory ? 4 : 3) && !fullRun.InBattle,
    "The live settlement advances after a win and stays on the same stage after a loss.");
Console.WriteLine("PASS bought starting teams and natural settlement in the first three stages.");

static B4Unit FindMonsterInBattle(B4Battle battle, Role wanted)
{
    FinishOpening(battle);
    foreach (var hero in battle.Units.Where(unit => unit.Allied)) hero.Recovery = 1000;
    for (int frame = 0; frame < 24000; frame++)
    {
        var found = battle.Units.FirstOrDefault(unit => unit.Role == wanted && unit.Health > 0);
        if (found != null) return found;
        foreach (var unit in battle.Units.Where(unit => !unit.Allied)) unit.Health = 0;
        Tick(battle, 1);
    }
    throw new InvalidOperationException($"{wanted} never spawned in stage {battle.Stage}.");
}

var monsters = NewFixtureBattle(seed: 22);
monsters.Reset(B4DirectionFixture.Roster, stage: 2);
var frog = FindMonsterInBattle(monsters, Role.Frog);
Check(monsters.Wave == 1 && frog.Maximum > 0, "Frogs enter the live bestiary from stage two.");
monsters.Reset(B4DirectionFixture.Roster, stage: 1);
var beetle = FindMonsterInBattle(monsters, Role.BarkBeetle);
var skillTarget = monsters.Units.First(unit => unit.Allied);
var otherHero = monsters.Units.First(unit => unit.Allied && unit != skillTarget);
beetle.Position = new Vector2(99, 283);
skillTarget.Position = beetle.Position + new Vector2(25, 0);
beetle.Recovery = beetle.Cooldown = beetle.SkillCooldown = 0;
Tick(monsters, 1);
Check(beetle.CastingSkill && beetle.Windup > 0 && beetle.GuardTime == 0, "The beetle winds up before its shield becomes active.");
Tick(monsters, 24);
Check(beetle.GuardTime > 1 && monsters.Cues.Any(cue => cue.Kind == CueKind.MonsterGuard), "The beetle plants a shield and emits its actual skill cue.");
var behind = new B4Unit(Role.Sprout, beetle.Position - new Vector2(12, 0), 40);
var ahead = new B4Unit(Role.Sprout, beetle.Position + new Vector2(12, 0), 40);
bool protectedHit = monsters.Hurt(behind, 16);
bool exposedHit = monsters.Hurt(ahead, 16);
Check(protectedHit && !exposedHit && behind.Health == 36 && ahead.Health == 24,
    "The planted shield protects enemies only behind the beetle.");
var blocks = monsters.Cues.Where(cue => cue.Kind == CueKind.MonsterGuardBlock).ToArray();
Check(blocks.Length == 1 && blocks[0].Source == B4Battle.MonsterShieldPoint(beetle) && blocks[0].Facing == beetle.Facing,
    "Only the protected hit emits a block effect at the visible shield edge.");
beetle.SkillCooldown = 1000;
Tick(monsters, 100);
monsters.Hurt(behind, 16);
Check(behind.Health == 20, "The beetle's protection ends when the shield hold ends.");

monsters.Reset(B4DirectionFixture.Roster, stage: 10);
var boss = FindMonsterInBattle(monsters, Role.RootKing);
Check(monsters.Wave == 10, "The Root King enters at the end of wave ten in stage ten.");
skillTarget = monsters.Units.First(unit => unit.Allied);
otherHero = monsters.Units.First(unit => unit.Allied && unit != skillTarget);
foreach (var hero in monsters.Units.Where(unit => unit.Allied)) hero.Position = new Vector2(400, 400);
boss.Position = new Vector2(100, 280);
skillTarget.Position = new Vector2(137, 280);
otherHero.Position = new Vector2(136, 312);
boss.Cooldown = boss.SkillCooldown = 0;
Tick(monsters, 1);
Check(boss.CastingSkill && !boss.CastingRootSpikes && skillTarget.Health == skillTarget.Maximum,
    "The boss starts with a readable quake windup before damaging targets.");
Tick(monsters, 39);
int quakeHit = B4MonsterBalance.Default.ScaleAttack(10, Role.RootKing, 19);
int rootHit = B4MonsterBalance.Default.ScaleAttack(10, Role.RootKing, 16);
Check(skillTarget.Health == skillTarget.Maximum - quakeHit && otherHero.Health == otherHero.Maximum - quakeHit &&
    monsters.Cues.Any(cue => cue.Kind == CueKind.MonsterQuake), "Quake damages allies across the circle at release.");
boss.Recovery = boss.SkillCooldown = 0;
Tick(monsters, 1);
Check(boss.CastingRootSpikes && boss.Windup > 0, "The second boss skill sets the line telegraph.");
Tick(monsters, 44);
Check(skillTarget.Health == skillTarget.Maximum - quakeHit - rootHit && otherHero.Health == otherHero.Maximum - quakeHit &&
    monsters.Cues.Any(cue => cue.Kind == CueKind.MonsterRoots), "Roots release down the marked strip without affecting units off the line.");
Console.WriteLine("PASS frog, elite and boss spawning, shield timing and direction, and both boss hit geometries.");

static (B4Battle Battle, B4Unit Elite, B4Unit[] Heroes) SetEliteFixture(Role role, int stage, int wave)
{
    var battle = NewFixtureBattle(seed: 26);
    battle.Reset(B4DirectionFixture.Roster, stage);
    var nextSupply = typeof(B4Battle).GetField("nextSupply",
        System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
    nextSupply.SetValue(battle, int.MaxValue);
    var elite = FindMonsterInBattle(battle, role);
    Check(battle.Wave == wave, $"{role} first spawns in stage {stage}, wave {wave}.");
    elite.Position = new Vector2(179, 335);
    elite.SkillCooldown = elite.Windup = elite.Cooldown = elite.Recovery = 0;
    var heroes = battle.Units.Where(unit => unit.Allied).ToArray();
    foreach (var hero in heroes) hero.Position = new Vector2(400, 400);
    return (battle, elite, heroes);
}

static void TickEliteFixture(B4Battle battle, B4Unit elite, int frames)
{
    for (int frame = 0; frame < frames; frame++)
    {
        foreach (var unit in battle.Units.Where(unit => !unit.Allied && unit != elite)) unit.Health = 0;
        Tick(battle, 1);
    }
}

for (int i = 0; i < 8; i++)
{
    float angle = i * MathF.PI / 4;
    var forward = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
    var eliteCross = new Vector2(-forward.Y, forward.X);
    var (plowBattle, plow, heroes) = SetEliteFixture(Role.PlowBeast, 6, 3);
    heroes[0].Position = plow.Position + forward * 40;
    heroes[1].Position = plow.Position + forward * 65.9f + eliteCross * 12.9f;
    heroes[2].Position = plow.Position + forward * 52 + eliteCross * 13.1f;
    heroes[3].Position = plow.Position + forward * 66.1f;
    var first = heroes[0].Position;
    TickEliteFixture(plowBattle, plow, 46);
    Check(plow.Windup > 0 && heroes.All(hero => hero.Health == hero.Maximum), "Plow damage waits for the release frame.");
    TickEliteFixture(plowBattle, plow, 20);
    Check(heroes[0].Health == heroes[0].Maximum - 8 && heroes[1].Health == heroes[1].Maximum - 8 &&
        heroes[2].Health == heroes[2].Maximum && heroes[3].Health == heroes[3].Maximum &&
        Vector2.Distance(heroes[0].Position, first + forward * 24) < .1f &&
        heroes.Count(hero => hero.HitFlash > 0 || hero.Health < hero.Maximum) == 2,
        $"Plow direction {i} pushes only the two heroes inside its marked strip.");

    var (waspBattle, wasp, targets) = SetEliteFixture(Role.ThornWasp, 5, 3);
    float muzzleSide = forward.X < -.01f ? -1 : 1;
    wasp.Facing = (int)muzzleSide;
    var muzzle = wasp.Position + new Vector2(B4Battle.NeedleMuzzleOffset * muzzleSide, 0);
    targets[0].Position = muzzle + forward * 59;
    targets[1].Position = muzzle + forward * 30 + eliteCross * 6.9f;
    targets[2].Position = muzzle + forward * 16 + eliteCross * 7.1f;
    TickEliteFixture(waspBattle, wasp, 1);
    Check(wasp.CastingSkill && wasp.SkillAim == targets[0].Position, "The wasp locks the furthest reachable hero.");
    TickEliteFixture(waspBattle, wasp, 53);
    Check(targets.All(hero => hero.Health == hero.Maximum), "Wasp damage waits for the launched needle to reach a hero.");
    TickEliteFixture(waspBattle, wasp, 29);
    Check(targets[0].Health == targets[0].Maximum && targets[1].Health == targets[1].Maximum - 17 &&
        targets[2].Health == targets[2].Maximum,
        $"Needle direction {i} stops at the first hero inside its marked strip. Damage: " +
        $"{string.Join(", ", targets.Select(hero => hero.Maximum - hero.Health))}. Cues: " +
        string.Join(", ", waspBattle.Cues.Select(cue => cue.Kind)));
    Check(waspBattle.Cues.SingleOrDefault(cue => cue.Kind == CueKind.NeedleVictim)?.Point == targets[1].Position,
        $"Needle impact feedback follows the actual blocking hero in bearing {i}.");
}

var (bankBattle, bankPlow, bankHeroes) = SetEliteFixture(Role.PlowBeast, 6, 3);
bankPlow.Position = new Vector2(276, 335);
bankHeroes[0].Position = new Vector2(320, 335);
TickEliteFixture(bankBattle, bankPlow, 66);
Check(bankHeroes[0].Position.X > 328.8f && bankHeroes[0].Position.X <= 329 &&
    bankHeroes[0].Health == bankHeroes[0].Maximum - 8,
    "A hero pushed by the plow stops at the playable bank.");

var (dodgeBattle, aimingWasp, dodgeHeroes) = SetEliteFixture(Role.ThornWasp, 5, 3);
dodgeHeroes[0].Position = aimingWasp.Position + new Vector2(95, 0);
TickEliteFixture(dodgeBattle, aimingWasp, 1);
var locked = aimingWasp.SkillAim;
dodgeHeroes[0].Position += new Vector2(0, 10);
TickEliteFixture(dodgeBattle, aimingWasp, 80);
Check(aimingWasp.SkillAim == locked && dodgeHeroes[0].Health == dodgeHeroes[0].Maximum &&
    dodgeBattle.Cues.Any(cue => cue.Kind == CueKind.NeedleRelease) &&
    !dodgeBattle.Cues.Any(cue => cue.Kind == CueKind.NeedleContact),
    "A needle stays on the premarked line when the targeted hero leaves it.");

foreach (var (role, stage, wave) in new[] { (Role.PlowBeast, 6, 3), (Role.ThornWasp, 5, 3) })
foreach (var pack in new[] { B4Pack.Earth, B4Pack.Wind, B4Pack.Undertow })
{
    var (controlBattle, elite, heroes) = SetEliteFixture(role, stage, wave);
    elite.Position = B4Battle.Beacon + new Vector2(48, 0);
    var target = heroes[0];
    target.Position = elite.Position + new Vector2(role == Role.PlowBeast ? 40 : 74, 0);
    TickEliteFixture(controlBattle, elite, 1);
    Check(elite.CastingSkill && elite.Windup > 0, $"{role} starts winding up before control.");
    elite.SkillCooldown = elite.Cooldown = 3;
    GivePack(controlBattle, pack);
    Vector2 cast = pack == B4Pack.Earth ? elite.Position : B4Battle.Beacon + new Vector2(40, 0);
    Check(controlBattle.TryUsePack(cast, controlBattle.PackCount - 1), $"{pack} can target {role}.");
    TickEliteFixture(controlBattle, elite, 42);
    Check(elite.Health > 0 && elite.Health < elite.Maximum && elite.Windup <= 0 &&
        !controlBattle.Cues.Any(cue => cue.Kind is CueKind.PlowSweep or CueKind.NeedleRelease) &&
        target.Health == target.Maximum,
        $"{pack} cancels the pending {role} skill without killing it. Elite HP {elite.Health}/{elite.Maximum}, " +
        $"windup {elite.Windup}, target damage {target.Maximum - target.Health}.");
}
Console.WriteLine("PASS elite waves, eight bearings for both elites, hit edges, shoreline stop, body block, fixed aim and earth/wind/water interruption.");

static (B4Battle Battle, B4Unit Monster, B4Unit[] Heroes) SetSmallMonsterFixture(Role role, int stage, int health)
{
    var battle = NewFixtureBattle(seed: 30);
    battle.Reset(B4DirectionFixture.Roster, stage);
    B4Unit monster;
    if (role == Role.BellBloom)
    {
        FinishOpening(battle);
        monster = battle.SpawnMonster(role, new Vector2(179, 335));
        Check(monster.Maximum == health, "The BellBloom fixture uses the normal spawn balance.");
    }
    else
    {
        monster = FindMonsterInBattle(battle, role);
        Check(battle.Wave == 1 && monster.Maximum == health, $"{role} appears in wave one of stage {stage} with {health} HP.");
        monster.Position = new Vector2(179, 335);
    }
    monster.Recovery = monster.SkillCooldown = monster.Windup = monster.Cooldown = 0;
    var heroes = battle.Units.Where(unit => unit.Allied).ToArray();
    foreach (var hero in heroes)
    {
        hero.Position = new Vector2(400, 400);
        hero.Recovery = 1000;
    }
    return (battle, monster, heroes);
}

static void TickSmallMonsterFixture(B4Battle battle, B4Unit monster, int frames, params B4Unit[] companions)
{
    for (int frame = 0; frame < frames; frame++)
    {
        foreach (var unit in battle.Units.Where(unit => !unit.Allied && unit != monster && !companions.Contains(unit)))
            unit.Health = 0;
        Tick(battle, 1);
    }
}

for (int bearing = 0; bearing < 8; bearing++)
{
    var (podBattle, pod, shotTargets) = SetSmallMonsterFixture(Role.PodBug, 4, 33);
    float angle = bearing * MathF.PI / 4;
    var forward = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
    var across = new Vector2(-forward.Y, forward.X);
    var landing = pod.Position + forward * 64;
    shotTargets[0].Position = landing;
    shotTargets[1].Position = landing + across * 15.9f;
    shotTargets[2].Position = landing - across * 16.1f;
    TickSmallMonsterFixture(podBattle, pod, 39);
    Check(pod.Windup > 0 && pod.SkillAim == landing && !podBattle.Shots.Any(), "Pod bug marks the landing before launch.");
    TickSmallMonsterFixture(podBattle, pod, 3);
    var seed = podBattle.Shots.Single();
    Check(seed.Kind == ShotKind.PodSeed && seed.Origin == B4Battle.SmallMonsterMuzzle(pod) && seed.Destination == landing &&
        shotTargets.All(hero => hero.Health == hero.Maximum) &&
        podBattle.Cues.Any(cue => cue.Kind == CueKind.PodRelease && cue.Source == seed.Origin),
        "The seed and its release flash share the muzzle, and damage waits until after flight.");
    TickSmallMonsterFixture(podBattle, pod, 23);
    Check(shotTargets[0].Health == shotTargets[0].Maximum - 10 && shotTargets[1].Health == shotTargets[1].Maximum - 10 &&
        shotTargets[2].Health == shotTargets[2].Maximum && podBattle.Cues.Count(cue => cue.Kind == CueKind.PodContact) == 2,
        $"Bearing {bearing} damages only heroes inside the fixed landing circle.");
    var burst = podBattle.Cues.Single(cue => cue.Kind == CueKind.PodBurst);
    Check(burst.Point == landing && burst.Radius == B4Battle.PodRadius, "Seed impact carries the resolved center and radius.");
}

var (gnawBattle, gnawer, gnawHeroes) = SetSmallMonsterFixture(Role.RootGnawer, 5, 36);
gnawer.Position = B4Battle.Beacon - new Vector2(32, 0);
gnawHeroes[0].Position = gnawer.Position - new Vector2(8, 0);
float gnawStart = gnawer.Position.X;
TickSmallMonsterFixture(gnawBattle, gnawer, 17);
Check(gnawer.Position.X > gnawStart + 9 && gnawer.Target == null, "The gnawer advances toward the core despite a nearby hero.");
TickSmallMonsterFixture(gnawBattle, gnawer, 11);
Check(gnawer.Windup > 0 && gnawBattle.BeaconHealth == gnawBattle.BeaconLimit, "The root bite telegraphs before doing damage.");
TickSmallMonsterFixture(gnawBattle, gnawer, 34);
Check(gnawBattle.BeaconHealth == gnawBattle.BeaconLimit - 3 && gnawHeroes[0].Health == gnawHeroes[0].Maximum &&
    gnawBattle.Cues.Any(cue => cue.Kind == CueKind.GnawContact),
    $"The root gnawer bites only the beacon at release. Beacon damage: {gnawBattle.BeaconLimit - gnawBattle.BeaconHealth}.");

var (bellBattle, bell, _) = SetSmallMonsterFixture(Role.BellBloom, 4, 36);
var bellRecipients = new[]
{
    AddRelicEnemy(bellBattle, bell.Position + new Vector2(21, 0), 60),
    AddRelicEnemy(bellBattle, bell.Position + new Vector2(39.9f, 0), 60),
    AddRelicEnemy(bellBattle, bell.Position - new Vector2(27, 0), 60),
    AddRelicEnemy(bellBattle, bell.Position - new Vector2(40.1f, 0), 60),
    new B4Unit(Role.BarkBeetle, bell.Position + new Vector2(19, 12), 100) { Health = 15, Recovery = 1000 }
};
((List<B4Unit>)bellBattle.Units).Add(bellRecipients[4]);
bellRecipients[0].Health -= 16;
bellRecipients[1].Health -= 10;
bellRecipients[2].Health -= 9;
bellRecipients[3].Health -= 35;
TickSmallMonsterFixture(bellBattle, bell, 43, bellRecipients);
Check(bell.Windup > 0 && bellRecipients[0].Health == 44 && bellRecipients[1].Health == 50, "Bell bloom telegraphs before healing.");
TickSmallMonsterFixture(bellBattle, bell, 7, bellRecipients);
Check(bellRecipients.Select(unit => unit.Health).SequenceEqual(new[] { 56, 60, 51, 25, 15 }) &&
    bellBattle.Cues.Count(cue => cue.Kind == CueKind.BellHeal) == 2,
    "The two most injured eligible small monsters inside the circle receive healing capped by maximum health.");

var (mudBattle, snail, mudHeroes) = SetSmallMonsterFixture(Role.MudSnail, 6, 39);
var mudTarget = mudHeroes[0];
mudTarget.Position = snail.Position + new Vector2(42, 0);
var muddyLanding = mudTarget.Position;
TickSmallMonsterFixture(mudBattle, snail, 38);
Check(mudBattle.Shots.Any(shot => shot.Kind == ShotKind.MudClod) && !mudBattle.InMonsterMud(muddyLanding),
    "A mud clod does not slow heroes in flight.");
TickSmallMonsterFixture(mudBattle, snail, 22);
Check(mudBattle.InMonsterMud(muddyLanding + new Vector2(22, 0)) &&
    !mudBattle.InMonsterMud(muddyLanding + new Vector2(22.1f, 0)) && mudTarget.Health == mudTarget.Maximum,
    "Mud slows inside its displayed boundary without damage.");
mudTarget.Recovery = 0;
mudTarget.SkillCooldown = 1000;
snail.Recovery = 1000;
TickSmallMonsterFixture(mudBattle, snail, 1);
float mudStep = Vector2.Distance(muddyLanding, mudTarget.Position);
Check(mudStep > .64f && mudStep < .67f, "Stage six mud leaves ordinary heroes at 82 percent speed.");
mudTarget.Recovery = 1000;
mudBattle.SetPaused(true);
TickSmallMonsterFixture(mudBattle, snail, 120);
Check(mudBattle.InMonsterMud(muddyLanding), "Mud lifetime freezes when the battle is paused.");
mudBattle.SetPaused(false);
TickSmallMonsterFixture(mudBattle, snail, 80);
Check(mudBattle.MudPatches.Count == 0 && !mudBattle.InMonsterMud(muddyLanding), "The mud patch expires with combat time.");

var (endingBattle, endingSnail, endingHeroes) = SetSmallMonsterFixture(Role.MudSnail, 6, 39);
endingHeroes[0].Position = endingSnail.Position + new Vector2(42, 0);
TickSmallMonsterFixture(endingBattle, endingSnail, 54);
Check(endingBattle.MudPatches.Count == 1, "Mud is active when testing the battle result transition.");
endingSnail.Recovery = endingSnail.SkillCooldown = 0;
TickSmallMonsterFixture(endingBattle, endingSnail, 38);
Check(endingBattle.Shots.Any(shot => shot.Kind == ShotKind.MudClod), "A second shot is in flight.");
endingBattle.DamageBeacon(endingBattle.BeaconHealth);
TickSmallMonsterFixture(endingBattle, endingSnail, 1);
Check(endingBattle.State == BattleState.Defeat && endingBattle.MudPatches.Count == 0 && endingBattle.Shots.Count == 0,
    "Monster ground effects and air shots do not become frozen under the result screen.");

var (finalPodBattle, finalPod, finalPodHeroes) = SetSmallMonsterFixture(Role.PodBug, 10, 38);
var finalPodTarget = finalPodHeroes[0];
finalPodTarget.Position = finalPod.Position + new Vector2(46, 0);
TickSmallMonsterFixture(finalPodBattle, finalPod, 68);
Check(finalPodTarget.Health == finalPodTarget.Maximum - 8,
    "Final-stage seed splash applies the gentler pre-boss attack value.");

foreach (var (role, stage, health) in new[]
{
    (Role.PodBug, 4, 33), (Role.RootGnawer, 5, 36), (Role.BellBloom, 4, 36), (Role.MudSnail, 6, 39),
    (Role.BurstPod, 7, 40)
})
{
    var (interruptBattle, small, protectedHeroes) = SetSmallMonsterFixture(role, stage, health);
    small.Health = 60;
    small.Position = role == Role.RootGnawer ? B4Battle.Beacon - new Vector2(13, 0) : B4Battle.Beacon + new Vector2(45, 0);
    protectedHeroes[0].Position = small.Position + new Vector2(role == Role.BurstPod ? 16 : 34, 0);
    var hurtSmall = AddRelicEnemy(interruptBattle, small.Position + new Vector2(13, 20), 100);
    hurtSmall.Health = 60;
    TickSmallMonsterFixture(interruptBattle, small, 1, hurtSmall);
    Check(small.Windup > 0, $"{role} starts winding up before control.");
    GivePack(interruptBattle, B4Pack.Earth);
    Check(interruptBattle.TryUsePack(small.Position, interruptBattle.PackCount - 1), $"Earth can target {role}.");
    TickSmallMonsterFixture(interruptBattle, small, 38, hurtSmall);
    Check(small.Health > 0 && small.Stun > 0 && small.Windup == 0 && interruptBattle.Shots.Count == 0 &&
        !interruptBattle.Cues.Any(cue => cue.Kind is CueKind.BellRing or CueKind.GnawContact or CueKind.PodRelease or CueKind.MudRelease or CueKind.BurstPodBlast),
        $"Earth interrupts {role} before release.");
}
Console.WriteLine("PASS small-monster debuts, eight seed bearings, attack edges, core-only threat, two-target healing, mud duration and movement, and interrupts.");

var skillSupply = NewFixtureBattle(seed: 12);
skillSupply.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble);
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
Check(skillSupply.TryUsePack(storageSlot: 0) && priorHealth > 0 && waitingEnemy.Health == 0 &&
    skillSupply.PackAt(0) == null && !skillSupply.TryUsePack(storageSlot: 0) && skillSupply.Drops.Count == 0,
    "Tapping a stone pack defeats a small enemy without deploying a hero.");

var battle = NewFixtureBattle(seed: 12);
battle.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble, B4Pack.Fireball);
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
Check(battle.PackCount == 2 && battle.PackAt(1) == B4Pack.Earth, "At 24 seconds the two stone packs have merged.");
Tick(battle, 480);

var full = NewFixtureBattle(seed: 12);
full.SetSupplyFixture(B4Pack.BasicHero, B4Pack.Pebble, B4Pack.Pebble, B4Pack.Fireball,
    B4Pack.Fireball, B4Pack.Water, B4Pack.Wind);
FinishOpening(full);
// Hold this wave open past 48 seconds to exercise the stock limit independent of enemy balance.
var reserveFixture = full.Units.Single(unit => !unit.Allied);
reserveFixture.Position = new Vector2(2000, 2000);
Tick(full, 2880);
Check(full.PackCount == 4 && full.PackAt(3).HasValue && full.FullDrawFlash == 0,
    "The draw at 48 seconds fills the fourth storage slot.");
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
Check(next == B4Pack.BasicHero && B4Preparation.DropPool(B4Preparation.BasicSingleOffer).Any(item => item.Role == reinforcement.Role),
    "The deployed role belongs to the previously shown hero pool.");
var timer = battle.SecondsUntilSupply;
Check(battle.TryUsePack(side, storageSlot: 2) && battle.PackCount == 1 && battle.SecondsUntilSupply == timer,
    "A skill drop spends one pack and keeps the clock.");
for (int i = 0; i < 170 && !battle.Units.Any(unit => !unit.Allied && unit.Health > 0); i++) Tick(battle, 1);
Check(battle.PackAt(1) == B4Pack.Earth && battle.TryUsePack(side, storageSlot: 1) && !battle.TryUsePack() && battle.PackCount == 0,
    "The same last pack cannot be consumed twice.");
var before = new Vector2(245, 321);
reinforcement.Position = before;
reinforcement.Recovery = 0;
reinforcement.Windup = 0;
foreach (var unit in battle.Units.Where(unit => !unit.Allied)) unit.Health = 0;
Tick(battle, 12);
Check(Vector2.Distance(reinforcement.Position, side) < Vector2.Distance(before, side),
    "An idle reinforcement rallies toward the player's deployment position.");

var distribution = Enumerable.Range(0, 1000).Select(B4Battle.SupplyAtRoll)
    .GroupBy(pack => pack).ToDictionary(group => group.Key, group => group.Count());
var expectedWeights = new Dictionary<B4Pack, int>
{
    [B4Pack.BasicHero] = 230, [B4Pack.UpgradeHero] = 120, [B4Pack.PatrolHero] = 70,
    [B4Pack.Pebble] = 170, [B4Pack.Fireball] = 110, [B4Pack.Water] = 110, [B4Pack.Wind] = 110,
    [B4Pack.Earth] = 26, [B4Pack.Fire] = 18, [B4Pack.Undertow] = 18, [B4Pack.Cyclone] = 18
};
Check(distribution.Count == expectedWeights.Count &&
    expectedWeights.All(entry => distribution.TryGetValue(entry.Key, out int count) && count == entry.Value) &&
    Enumerable.Range(0, 420).Select(B4Battle.SupplyAtRoll).All(B4Battle.IsHeroPoolPack),
    "Every roll has the approved weight, and the opening band contains only hero packs.");
foreach (var (pack, offer) in new[]
{
    (B4Pack.BasicHero, B4Preparation.BasicSingleOffer),
    (B4Pack.UpgradeHero, B4Preparation.UpgradeSingleOffer),
    (B4Pack.PatrolHero, B4Preparation.PatrolOffer)
})
{
    var supply = RelicBattle();
    supply.SetSupplyFixture(pack, B4Pack.Cyclone, B4Pack.Water, B4Pack.Water);
    WaitForRelicSupply(supply, 8.1);
    Check(supply.PackAt(0) == pack && !supply.TryUsePack(B4Battle.Beacon, 0) &&
        supply.TryUsePack(storageSlot: 0) && B4Preparation.DropPool(offer).Any(item => item.Role == supply.Drops.Single().Role),
        "The held category opens to a valid role from its shop pool, including patrol roles.");
    WaitForRelicSupply(supply, 16.1);
    Check(supply.PackAt(0) == B4Pack.Cyclone && !supply.PackWasMerged(0),
        "A directly drawn two-star pack arrives intact without a merge.");
    WaitForRelicSupply(supply, 32.1);
    Check(supply.PackAt(1) == B4Pack.Undertow && supply.PackWasMerged(1),
        "A matching pair still merges in place alongside a directly drawn two-star pack.");
}
Console.WriteLine("PASS eleven weighted supply outcomes, three hero pools, direct two-star draws and automatic merges.");

static (B4Battle Battle, B4Unit First, B4Unit Second) StockSkill(B4Pack wanted)
{
    var battle = NewFixtureBattle(seed: 12);
    FinishOpening(battle);
    var first = battle.Units.Single(unit => !unit.Allied);
    first.Position = new Vector2(1900, 1900);
    first.Recovery = 1000;
    for (int frame = 0; frame < 360 && !battle.Units.Any(unit => !unit.Allied && unit != first); frame++) Tick(battle, 1);
    var second = battle.Units.First(unit => !unit.Allied && unit != first);
    second.Position = new Vector2(1850, 1900);
    second.Recovery = 1000;
    foreach (var unit in battle.Units) unit.Recovery = 1000;
    first.Health = second.Health = 150;
    GivePack(battle, wanted);
    return (battle, first, second);
}

var fire = StockSkill(B4Pack.Fire);
var lower = B4Battle.Beacon + new Vector2(0, 121);
fire.First.Position = lower + new Vector2(30, 0);
fire.Second.Position = lower + new Vector2(B4SpellAim.FireRadius + 2, 0);
Check(fire.Battle.AimSpell(B4Pack.Fire, lower).Value.Hits(fire.First) && fire.Battle.TryUsePack(lower) &&
    fire.First.Health == 132 && fire.Second.Health == 150, "Fire damages within its filled circle on cast.");
fire.First.Position = lower + new Vector2(58, 0);
fire.Battle.SetPaused(true);
Tick(fire.Battle, 120);
Check(fire.First.Health == 132 && fire.Battle.PackSpells.Single().Age == 0, "Pause freezes active spell zones and pulses.");
fire.Battle.SetPaused(false);
Tick(fire.Battle, 60);
Check(fire.First.Health == 120 && fire.First.BurnTicksLeft == 1 && fire.Second.Health == 150 && fire.Second.BurnTicksLeft == 0,
    "Burn ticks on the target after it has left the fire.");
fire.Second.Position = lower;
Tick(fire.Battle, 1);
Check(fire.Second.Health == 132, "Entering an active fire field applies an immediate hit and burn.");
Tick(fire.Battle, 61);
Check(fire.First.Health == 108 && fire.Second.Health == 120, "The same field applies burn once to each enemy.");
Tick(fire.Battle, 75);
var lateFlame = AddRelicEnemy(fire.Battle, lower + new Vector2(0, -20));
Tick(fire.Battle, 1);
Check(lateFlame.Health == 132 && fire.Battle.PackSpells.Count == 1, "The upgraded ring still ignites late entrants.");
lateFlame.Position += new Vector2(64, 0);
Tick(fire.Battle, 30);
Check(fire.Battle.PackSpells.Count == 0 && lateFlame.BurnTicksLeft == 2, "The field ends before the final burn ticks.");
Tick(fire.Battle, 120);
Check(lateFlame.Health == 108 && fire.First.Health == 108 && fire.Second.Health == 108 && fire.Second.BurnTicksLeft == 0,
    "A late entrant takes its final tick even after the field is gone.");

var water = StockSkill(B4Pack.Water);
water.First.Position = lower + new Vector2(52, 0);
water.Second.Position = lower + new Vector2(53, 0);
Check(water.Battle.TryUsePack(lower) && water.First.Health == 128 && water.Second.Health == 150,
    "Water's rectangle lies across the approach, with a 104-pixel long edge.");
water.First.Position = lower;
water.First.Recovery = 0;
water.Battle.Step(.1f);
float slowed = lower.Y - water.First.Position.Y;
water.First.Recovery = 1000;
Tick(water.Battle, 150);
water.First.Recovery = 0;
water.First.Position = lower;
water.Battle.Step(.1f);
float normal = lower.Y - water.First.Position.Y;
Check(normal > 0 && Math.Abs(slowed / normal - .60f) < .01f && water.First.Health == 128,
    "Water slows movement 40 percent within its zone for 2.5 seconds and hits only once.");

var earth = StockSkill(B4Pack.Earth);
earth.First.Position = B4Battle.Beacon + new Vector2(0, 40);
earth.Second.Position = B4Battle.Beacon;
Check(earth.Battle.TryUsePack(B4Battle.Beacon) && earth.First.Health == 150, "Earth accepts the beacon and has a warning before hitting.");
Tick(earth.Battle, 21);
Check(earth.First.Health == 108 && earth.First.Stun > .75f && earth.Second.Health == 108 && earth.Second.Stun > .75f,
    "Earth strikes and stuns its entire circle, including the center.");
earth.First.Recovery = 0;
var stunnedPosition = earth.First.Position;
Tick(earth.Battle, 20);
Check(earth.First.Position == stunnedPosition && earth.First.Windup == 0, "A stunned enemy cannot start moving or attacking.");
earth.First.Recovery = 1000;
Tick(earth.Battle, 42);
Check(earth.First.Stun == 0, "Earth's stun expires after one combat second.");

var wind = StockSkill(B4Pack.Wind);
var windStart = B4Battle.Beacon + new Vector2(44, 0);
wind.First.Position = new Vector2(269, B4Battle.Beacon.Y);
wind.Second.Position = new Vector2(265, B4Battle.Beacon.Y + 19);
var box = wind.Battle.AimSpell(B4Pack.Wind, windStart).Value;
var outsideWind = new B4Unit(Role.Sprout, new Vector2(274, B4Battle.Beacon.Y + 20), 150);
Check(box.Hits(wind.First) && box.Hits(wind.Second) && !box.Hits(outsideWind) && wind.Battle.TryUsePack(windStart),
    "Wind's 38-pixel strip includes enemies 19 pixels from center without reaching 20 pixels.");
Tick(wind.Battle, 6);
Check(wind.First.Health == 150 && wind.First.Position.X == 269, "Wind cannot hit an enemy before the moving front arrives.");
Tick(wind.Battle, 7);
Check(wind.First.Health == 122 && wind.First.Position.X > 269 && wind.First.Position.X < 325,
    "The front hits exactly once and begins a visible knockback.");
wind.Battle.SetPaused(true);
float pushed = wind.First.Position.X;
Tick(wind.Battle, 15);
Check(wind.First.Position.X == pushed, "Pausing freezes knockback.");
wind.Battle.SetPaused(false);
Tick(wind.Battle, 32);
Check(Math.Abs(wind.First.Position.X - 325) < .02f && wind.First.Health == 122 &&
    Math.Abs(wind.Second.Position.X - 321) < .02f && wind.Second.Health == 122,
    "Wind knocks the center and the newly covered side enemies back 56 pixels each, dealing one hit each.");

var shore = StockSkill(B4Pack.Wind);
shore.First.Position = new Vector2(316, B4Battle.Beacon.Y);
Check(shore.Battle.TryUsePack(windStart), "Wind accepts a cast toward the shore.");
Tick(shore.Battle, 48);
Check(shore.First.Health == 122 && shore.First.Position.X > 320 && B4Battle.CanDeployAt(shore.First.Position),
    "Wind stops a pushed enemy at the shoreline.");

var autoAim = StockSkill(B4Pack.Fire);
autoAim.First.Position = lower + new Vector2(-28, 0);
autoAim.Second.Position = lower + new Vector2(28, 0);
Check(autoAim.Battle.TryUsePack() && autoAim.First.Health == 132 && autoAim.Second.Health == 132,
    "Tapping a range spell can aim between enemies to hit both.");
Console.WriteLine("PASS five different skill packs, shared storage, tap/drag targeting, zone shapes, pulses, slow, stun, push, and pause.");

battle.Reset(B4DirectionFixture.Roster.Concat(new[] { Role.Sheep, Role.Owl, Role.Fox }).ToArray());
for (int frame = 0; frame < 240 && battle.State == BattleState.Opening; frame++) Tick(battle, 1);
var cues = new System.Collections.Generic.HashSet<CueKind>();
for (int i = 0; i < 12000 && battle.State == BattleState.Active; i++)
{
    Tick(battle, 1);
    foreach (var cue in battle.Cues) cues.Add(cue.Kind);
    if (i % 30 == 0) battle.TryUsePack();
}
Check(battle.Wave == 10 && battle.State == BattleState.Victory, "The team can clear all ten waves.");
Check(new[] { CueKind.ArrowHit, CueKind.ArcaneHit, CueKind.Shield, CueKind.HolyHit, CueKind.Slash }
    .All(cues.Contains), "The five heroes still emit their respective attack cues.");
int stock = battle.PackCount;
var elapsed = battle.CombatTime;
Console.WriteLine($"Ten-wave fixture victory at {elapsed:0.0}s.");
Tick(battle, 960);
Check(!battle.TryUsePack() && stock == battle.PackCount && elapsed == battle.CombatTime, "Victory stops replenishment.");

battle.Reset(B4DirectionFixture.Roster);
FinishOpening(battle);
foreach (var unit in battle.Units.Where(unit => unit.Allied)) unit.Health = 0;
for (int i = 0; i < 12000 && battle.State == BattleState.Active; i++) Tick(battle, 1);
Check(battle.State == BattleState.Defeat && battle.BeaconHealth == 0 && !battle.TryUsePack(),
    "A lost beacon ends the battle and blocks deployment.");
battle.SetPaused(true);
battle.Reset(B4DirectionFixture.Roster);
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

var hitFlashes = NewFixtureBattle(seed: 7);
FinishOpening(hitFlashes);
foreach (var unit in hitFlashes.Units)
{
    unit.Position = new Vector2(1800);
    unit.Recovery = 90;
}
var dyingSprout = hitFlashes.Units.Single(unit => !unit.Allied);
var survivingFox = hitFlashes.Units.Single(unit => unit.Role == Role.Fox);
hitFlashes.Hurt(survivingFox, 1);
hitFlashes.Hurt(dyingSprout, dyingSprout.Health);
hitFlashes.Hurt(dyingSprout, 1);
Check(hitFlashes.DefeatedFlashes.Count == 1 && hitFlashes.DefeatedFlashes[0] == dyingSprout,
    "A lethal hit retains exactly one render-only flash.");
Tick(hitFlashes, 1);
Check(!hitFlashes.Units.Contains(dyingSprout) && dyingSprout.HitFlash > 0 &&
    survivingFox.HitFlash < B4Unit.HitFlashDuration, "The lethal flash outlives combat removal and living flashes decay.");
hitFlashes.Hurt(survivingFox, 1);
Check(survivingFox.HitFlash == B4Unit.HitFlashDuration, "The next hit refreshes the flash on the same sprite.");
float lethalFlash = dyingSprout.HitFlash;
hitFlashes.SetPaused(true);
Tick(hitFlashes, 9);
Check(dyingSprout.HitFlash == lethalFlash && survivingFox.HitFlash == B4Unit.HitFlashDuration,
    "Pause also holds live and lethal hit flashes.");
hitFlashes.SetPaused(false);
Tick(hitFlashes, 8);
Check(hitFlashes.DefeatedFlashes.Count == 0 && survivingFox.HitFlash == 0, "Both flash variants expire after the short visual beat.");
hitFlashes.Hurt(survivingFox, survivingFox.Health);
hitFlashes.Reset(B4DirectionFixture.Roster);
Check(hitFlashes.DefeatedFlashes.Count == 0, "Restart clears render-only defeat flashes.");
Console.WriteLine("PASS hit flashes refresh, survive lethal removal, pause, expire and clear on restart.");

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

battle = NewFixtureBattle(seed: 7);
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
Check(new[] { Role.Rabbit, Role.Owl, Role.Sheep }.All(basicProjectiles.Contains) &&
    triggered.Contains(CueKind.ShieldContact) && triggered.Contains(CueKind.SwordContact),
    "All five basic attacks exercise their combat effect path in a live run.");

battle = NewFixtureBattle(seed: 7);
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
Check(practiceTarget.Health == beforeVolley - 21 &&
    battle.Cues.Count(cue => cue.Kind == CueKind.WindHit) == 1,
    "Only the wind arrow that crossed the target deals damage.");

foreach (bool skill in new[] { false, true })
{
    foreach (var (role, variant) in new[]
    {
        (Role.Fox, B4HeroVariant.None), (Role.Badger, B4HeroVariant.None), (Role.Owl, B4HeroVariant.None),
        (Role.Rabbit, B4HeroVariant.None), (Role.Sheep, B4HeroVariant.None),
        (Role.Fox, B4HeroVariant.Giant), (Role.Rabbit, B4HeroVariant.Tiny)
    })
    {
        for (int direction = 0; direction < 8; direction++)
        {
            var fixture = new B4DirectionFixture(role, skill, direction, variant: variant);
            var release = fixture.AdvanceToRelease();
            string context = $"{role}, {variant}, skill={skill}, {B4DirectionFixture.Labels[direction]}";
            Check(release.Facing == fixture.Hero.Facing && fixture.Target.Position != release.Source,
                $"Release must use the visible facing and originate on the caster ({context}).");
            if (role <= Role.Badger)
            {
                Check(release.Point != release.Source && Vector2.Dot(release.Point - release.Source, fixture.Direction) > 0,
                    $"Melee release follows the target bearing ({context}).");
                var impact = fixture.AdvanceToImpact();
                if (variant == B4HeroVariant.Giant)
                {
                    var pose = skill ? B4Pose.SkillHold : B4Pose.AttackRelease;
                    Check(release.Source == fixture.Hero.WeaponPoint(pose) &&
                        (skill ? impact.Point : impact.Source) == fixture.Hero.WeaponPoint(pose),
                        $"The giant shield cue and contact share the scaled pose anchor ({context}).");
                }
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
        for (int frame = 0; frame < 360 && !fixture.Battle.Units.Any(unit => unit.Role == enemyRole); frame++) Tick(fixture.Battle, 1);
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
Console.WriteLine("PASS 112 directional releases and impacts: five heroes and two variants, basic attacks and skills, eight bearings.");
Console.WriteLine("PASS 16 directional monster melee hits: Sprout and Mushroom in eight bearings.");
Console.WriteLine("PASS B4 opening, supplies, pause, deployment, ten-wave wins and defeats, restart, five basic attack effect paths, five skills, guard mitigation, target-centered healing, and independent wind-arrow hits.");
