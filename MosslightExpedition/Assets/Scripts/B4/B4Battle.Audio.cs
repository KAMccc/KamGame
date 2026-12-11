using System;

namespace Mosslight.B4
{
    internal enum B4Sound
    {
        ShieldBash, ShieldBlock, SwordSwing, SwordHit, BowRelease, ArrowHit,
        PackBasket, PackOpen, PackMerge,
        StoneLaunch, StoneHit, EarthquakeHit, FireLaunch, FireHit, WildfireHit,
        WaterLaunch, WaterHit, UndertowHit, WindLaunch, WindHit, CycloneHit, PackPurchase,
        OrbImpact, BeaconImpact
    }

    internal sealed partial class B4Battle
    {
        public event Action<B4Sound, float> SoundEmitted;

        public bool MusicUnderPressure
        {
            get
            {
                if (State != BattleState.Active || Wave <= CompletedWaves) return false;
                int enemies = 0;
                foreach (var unit in units)
                {
                    if (unit.Allied || unit.Health <= 0) continue;
                    if (++enemies >= 6 || unit.Role >= Role.BarkBeetle || Wave == WaveCount ||
                        BeaconHealth * 5 <= BeaconLimit * 2) return true;
                }
                return false;
            }
        }

        private void EmitSound(B4Sound sound, float x) => SoundEmitted?.Invoke(sound, x);

        private void EmitSupplyArrivalSounds(double previousTime)
        {
            if (SoundEmitted == null) return;
            for (int slot = 0; slot < StorageCapacity; slot++)
            {
                double arrival = PackStoredAt(slot) + SupplyFlightTime;
                if (PackAt(slot).HasValue && previousTime < arrival && CombatTime >= arrival)
                    EmitSound(PackWasMerged(slot) ? B4Sound.PackMerge : B4Sound.PackBasket, Beacon.X);
            }
        }

        private void EmitSpellLaunch(B4SpellAim aim)
        {
            var sound = aim.Pack switch
            {
                B4Pack.Earth => B4Sound.StoneLaunch,
                B4Pack.Fireball or B4Pack.Fire => B4Sound.FireLaunch,
                B4Pack.Undertow => B4Sound.WaterLaunch,
                B4Pack.Wind or B4Pack.Cyclone => B4Sound.WindLaunch,
                _ => (B4Sound?)null
            };
            if (sound is B4Sound launch) EmitSound(launch, aim.Point.X);
        }

        private void EmitSpellImpact(B4PackSpell spell, float x)
        {
            if (spell.PlayedImpact) return;
            spell.PlayedImpact = true;
            var sound = spell.Aim.Pack switch
            {
                B4Pack.Pebble => B4Sound.StoneHit,
                B4Pack.Earth => B4Sound.EarthquakeHit,
                B4Pack.Fireball => B4Sound.FireHit,
                B4Pack.Fire => B4Sound.WildfireHit,
                B4Pack.Water => B4Sound.WaterHit,
                B4Pack.Undertow => B4Sound.UndertowHit,
                B4Pack.Wind => B4Sound.WindHit,
                _ => B4Sound.CycloneHit
            };
            EmitSound(sound, x);
        }
    }
}
