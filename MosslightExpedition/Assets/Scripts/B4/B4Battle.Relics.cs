using System;
using System.Collections.Generic;
using System.Numerics;

namespace Mosslight.B4
{
    internal sealed partial class B4Battle
    {
        public const float RubbleRadius = 22, FieldWhistleRadius = 30;
        private readonly int[] relicUses = new int[B4Relics.All.Length];
        private readonly bool[] claspSlots = new bool[MaximumPackCapacity];
        private readonly bool[] carriedSkills = new bool[MaximumPackCapacity];
        private readonly bool[] carriedHeroes = new bool[MaximumPackCapacity];
        private readonly List<(Vector2 Point, double End)> rubble = new List<(Vector2, double)>(2);
        private int equippedRelics;
        private bool relayPending;
        private B4Pack? swappedPreview;
        private B4SpellAim? pendingImprint;
        private B4PackSpell consumingImprint;

        public bool PreviewHasClasp { get; private set; }
        public bool PreviewCanReceiveClasp => IsCurrentWave && !PreviewHasClasp &&
            RelicRemaining(B4Relic.BasketClasp) > 0 &&
            NextSupplyPack is B4Pack.Pebble or B4Pack.Fireball or B4Pack.Wind or B4Pack.Earth or B4Pack.Fire or B4Pack.Cyclone;
        public bool RelayHornReady => IsCurrentWave && relayPending;
        public bool CanUseFieldWhistle => IsCurrentWave && RelicRemaining(B4Relic.FieldWhistle) > 0;
        public B4SpellAim? WaterImprint => pendingImprint ?? consumingImprint?.TideImprint;
        public bool HasClasp(int slot) => (uint)slot < claspSlots.Length && claspSlots[slot];
        public bool HasHandoffFlag(int slot) => (uint)slot < carriedSkills.Length && carriedSkills[slot];
        public bool HasReserveKnot(int slot) => (uint)slot < carriedHeroes.Length && carriedHeroes[slot];
        public bool IsQuickDrawReady(int slot) => IsCurrentWave && RelicRemaining(B4Relic.QuickDraw) > 0 &&
            PackAt(slot) is B4Pack pack && IsSpell(pack) && slot == OldestPackSlot();
        public IReadOnlyList<(Vector2 Point, double End)> Rubble => rubble;
        public bool HasRelic(B4Relic relic) => (equippedRelics & (1 << (int)relic)) != 0;
        public int RelicRemaining(B4Relic relic) => HasRelic(relic) ? B4Relics.Limit(relic) - relicUses[(int)relic] : 0;
        private bool IsCurrentWave => State == BattleState.Active && Wave > CompletedWaves && BeaconHealth > 0;

        public B4Pack? PackSwapOffer
        {
            get
            {
                if (State != BattleState.Active || RelicRemaining(B4Relic.PackSwap) == 0) return null;
                return NextSupplyPack switch
                {
                    B4Pack.Water => B4Pack.Wind,
                    B4Pack.Wind => B4Pack.Water,
                    _ => null,
                };
            }
        }

        public bool TrySwapPreview()
        {
            if (Paused || PackSwapOffer is not B4Pack replacement) return false;
            swappedPreview = replacement;
            relicUses[(int)B4Relic.PackSwap]++;
            return true;
        }

        private void ResetRelics(IReadOnlyList<B4Relic> relics)
        {
            equippedRelics = 0;
            if (relics != null)
                foreach (var relic in relics) equippedRelics |= 1 << (int)relic;
            Array.Clear(relicUses, 0, relicUses.Length);
            Array.Clear(claspSlots, 0, claspSlots.Length);
            Array.Clear(carriedSkills, 0, carriedSkills.Length);
            Array.Clear(carriedHeroes, 0, carriedHeroes.Length);
            PreviewHasClasp = false;
            swappedPreview = null;
            pendingImprint = null;
            consumingImprint = null;
            rubble.Clear();
            StartRelicWave();
        }

        private void StartRelicWave()
        {
            for (int i = 0; i < relicUses.Length; i++)
                if (!B4Relics.PerBattle((B4Relic)i) && (B4Relic)i != B4Relic.TideBell) relicUses[i] = 0;
            relayPending = false;
        }

        private void RecordRelicWaveClear()
        {
            relayPending = false;
            if (HasRelic(B4Relic.ReserveKnot))
                foreach (var unit in units) unit.ReserveShield = 0;
            for (int slot = 0; slot < StorageCapacity; slot++)
            {
                bool hasPack = packs[slot].HasValue;
                bool spell = hasPack && IsSpell(packs[slot].Value);
                carriedSkills[slot] = spell && HasRelic(B4Relic.Handoff);
                carriedHeroes[slot] = hasPack && !spell && HasRelic(B4Relic.ReserveKnot);
            }
        }

        private void ReleaseRelicPack(int slot)
        {
            claspSlots[slot] = carriedSkills[slot] = carriedHeroes[slot] = false;
            if (PackCount != 0 || !PreviewCanReceiveClasp) return;
            PreviewHasClasp = true;
            relicUses[(int)B4Relic.BasketClasp]++;
        }

        private int TakeReserveKnot(int slot)
        {
            if (!IsCurrentWave || !HasReserveKnot(slot)) return 0;
            Array.Clear(carriedHeroes, 0, carriedHeroes.Length);
            relicUses[(int)B4Relic.ReserveKnot]++;
            return Wave;
        }

        private int AbsorbReserveHit(B4Unit hero, int damage)
        {
            if (hero.ReserveShield <= 0) return damage;
            damage = Math.Max(0, damage - hero.ReserveShield);
            hero.ReserveShield = 0;
            ShowRelic(B4Relic.ReserveKnot, hero.Position);
            return damage;
        }

        private void ApplyCastRelics(B4PackSpell spell, int slot)
        {
            var aim = spell.Aim;
            if (IsWaterPack(aim.Pack) && HasRelic(B4Relic.TideBell))
            {
                pendingImprint = aim;
                relicUses[(int)B4Relic.TideBell] = 0;
            }
            else if (IsWindPack(aim.Pack) && pendingImprint.HasValue)
            {
                spell.TideImprint = pendingImprint;
                consumingImprint = spell;
                pendingImprint = null;
            }

            if (!IsCurrentWave) return;
            if (RelayHornReady)
            {
                relayPending = false;
                spell.BonusPercent += 20;
                UseRelic(B4Relic.RelayHorn, aim.Point);
            }
            if (IsQuickDrawReady(slot))
            {
                spell.BonusPercent += 15;
                UseRelic(B4Relic.QuickDraw, aim.Point);
            }
            if (HasHandoffFlag(slot))
            {
                spell.Handoff = true;
                Array.Clear(carriedSkills, 0, carriedSkills.Length);
                UseRelic(B4Relic.Handoff, aim.Point);
            }
            if (aim.Pack == B4Pack.Fire && RelicRemaining(B4Relic.EmberTile) > 0)
            {
                spell.FireWindow += .8f;
                UseRelic(B4Relic.EmberTile, aim.Point);
            }
            if (IsWaterPack(aim.Pack) && RelicRemaining(B4Relic.ChannelStone) > 0)
            {
                spell.WaterWindow += 1;
                UseRelic(B4Relic.ChannelStone, aim.Point);
            }
            if (aim.Pack == B4Pack.Earth && HasRelic(B4Relic.QuakeWedge))
                spell.EarthStun += .4f;
        }

        public B4Unit ReliefRopeTarget(Vector2 point)
        {
            if (!IsCurrentWave || RelicRemaining(B4Relic.ReliefRope) == 0) return null;
            B4Unit best = null;
            float range = 44 * 44;
            foreach (var ally in units)
            {
                if (!ally.Allied || ally.Health <= 0 || ally.SkillCooldown <= 0) continue;
                float distance = Vector2.DistanceSquared(ally.Position, point);
                if (distance > range || (best != null && distance == range)) continue;
                best = ally;
                range = distance;
            }
            return best;
        }

        private void OnRelicHeroLanded(B4Unit hero, int reserveWave)
        {
            if (!IsCurrentWave) return;
            if (reserveWave == Wave)
            {
                hero.ReserveShield = 10;
                ShowRelic(B4Relic.ReserveKnot, hero.Position);
            }
            if (RelicRemaining(B4Relic.RelayHorn) > 0 && !relayPending)
            {
                relayPending = true;
                ShowRelic(B4Relic.RelayHorn, hero.Position);
            }
            var oldAlly = ReliefRopeTarget(hero.Position);
            if (oldAlly != null)
            {
                oldAlly.SkillCooldown = 0;
                UseRelic(B4Relic.ReliefRope, oldAlly.Position);
            }
            if (RelicRemaining(B4Relic.VanguardRibbon) > 0)
            {
                hero.SkillCooldown = 0;
                UseRelic(B4Relic.VanguardRibbon, hero.Position);
            }
            if (CanUseFieldWhistle) PushFromPost(hero.Position);
        }

        private void PushFromPost(Vector2 post)
        {
            B4Unit first = null, second = null;
            float firstRange = float.PositiveInfinity, secondRange = float.PositiveInfinity;
            foreach (var enemy in units)
            {
                if (enemy.Allied || enemy.Health <= 0) continue;
                float range = Vector2.DistanceSquared(post, enemy.Position);
                if (range > FieldWhistleRadius * FieldWhistleRadius || range >= secondRange) continue;
                if (range < firstRange)
                {
                    second = first;
                    secondRange = firstRange;
                    first = enemy;
                    firstRange = range;
                }
                else
                {
                    second = enemy;
                    secondRange = range;
                }
            }
            bool firstMoved = first != null && PushFromPost(first, post);
            bool secondMoved = second != null && PushFromPost(second, post);
            if (firstMoved || secondMoved) UseRelic(B4Relic.FieldWhistle, post);
        }

        private static bool PushFromPost(B4Unit enemy, Vector2 post)
        {
            var forward = Direction(post, enemy.Position, Direction(Beacon, post, Vector2.UnitX));
            float distance = ClearPushDistance(enemy.Position, forward, 16);
            if (distance <= 0) return false;
            enemy.Position += forward * distance;
            enemy.WindSpell = null;
            return true;
        }

        private void ApplyWindRelics(B4Unit enemy, Vector2 previous, bool reachedBank)
        {
            var spell = enemy.WindSpell;
            if (spell == null || enemy.WindTideStunned) return;
            if (spell.TideImprint is B4SpellAim water && spell.TideHits < B4Relics.Limit(B4Relic.TideBell) &&
                !water.Contains(previous) && water.Contains(enemy.Position))
            {
                enemy.WindTideStunned = true;
                spell.TideHits++;
                if (spell == consumingImprint && !pendingImprint.HasValue)
                    relicUses[(int)B4Relic.TideBell] = spell.TideHits;
                PauseEnemy(enemy, .6f);
                ShowRelic(B4Relic.TideBell, enemy.Position);
                return;
            }
            if (!reachedBank || !IsCurrentWave || enemy.WindRelicWave != Wave || RelicRemaining(B4Relic.ShoreBoard) == 0) return;
            enemy.WindSpell = null;
            PauseEnemy(enemy, .5f);
            UseRelic(B4Relic.ShoreBoard, enemy.Position);
        }

        private void FinishTideImprint()
        {
            if (consumingImprint == null || consumingImprint.Age < consumingImprint.SweepTravel) return;
            if (!units.Exists(unit => unit.WindSpell == consumingImprint && unit.KnockbackTime > 0))
                consumingImprint = null;
        }

        private bool HurtWithHeroBasic(B4Unit hero, B4Unit enemy, int damage)
        {
            bool guarded = Hurt(enemy, damage);
            if (IsCurrentWave && hero.Role == Role.Rabbit && enemy.Health > 0 && RelicRemaining(B4Relic.FoxArrow) > 0 &&
                units.Exists(unit => unit.Role == Role.Fox && unit.Health > 0))
            {
                PauseEnemy(enemy, .4f);
                UseRelic(B4Relic.FoxArrow, enemy.Position);
            }
            return guarded;
        }

        private static void PauseEnemy(B4Unit enemy, float duration)
        {
            enemy.Stun = Math.Max(enemy.Stun, duration);
            enemy.Windup = 0;
            enemy.Target = null;
        }

        private void TryLeaveRubble(B4Unit enemy)
        {
            if (!IsCurrentWave || enemy.Health > 0 || RelicRemaining(B4Relic.Gravel) == 0) return;
            rubble.Add((enemy.Position, CombatTime + 2));
            UseRelic(B4Relic.Gravel, enemy.Position);
        }

        private bool InRubble(Vector2 point)
        {
            foreach (var patch in rubble)
                if (patch.End > CombatTime && Vector2.DistanceSquared(patch.Point, point) <= RubbleRadius * RubbleRadius)
                    return true;
            return false;
        }

        private void UseRelic(B4Relic relic, Vector2 point)
        {
            relicUses[(int)relic]++;
            ShowRelic(relic, point);
        }

        private void ShowRelic(B4Relic relic, Vector2 point) =>
            cues.Add(new B4Cue(CueKind.Relic, point, point, 1, relic: relic));
    }
}
