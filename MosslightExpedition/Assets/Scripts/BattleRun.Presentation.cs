using System;
using System.Collections.Generic;

namespace Mosslight
{
    internal enum UnitCueKind
    {
        GuardIntercept, BellEcho, ArmorPierce, ArmorDeflect, BannerTempo, WardGranted, Chill, BossCall, PackBite, BeaconBash
    }

    internal readonly struct UnitCue
    {
        public readonly UnitCueKind Kind;
        public readonly Point Position;
        public readonly float Time;
        public readonly Fighter Target;
        public readonly bool Emphasis;

        public UnitCue(UnitCueKind kind, Point position, float time, Fighter target = null, bool emphasis = false)
        {
            Kind = kind;
            Position = position;
            Time = time;
            Target = target;
            Emphasis = emphasis;
        }
    }

    internal readonly struct RangedContact
    {
        public readonly Fighter Target;
        public readonly Point From;
        public readonly Fighter Emitter;
        public readonly bool FacesRight;
        public readonly float LaunchedAt;
        public readonly float ArrivesAt;
        public readonly ImpactKind Projectile;
        public readonly float HealthLost;
        public readonly float ShieldLost;
        public readonly Fighter WardSource;
        public readonly int WardRevision;
        public readonly bool Primary;

        public RangedContact(Fighter target, Impact shot, float healthLost,
            float shieldLost, Fighter wardSource, int wardRevision, bool primary)
        {
            Target = target;
            From = shot.From;
            Emitter = shot.Emitter;
            FacesRight = shot.FacesRight;
            LaunchedAt = shot.Time;
            ArrivesAt = shot.ArrivesAt;
            Projectile = shot.Kind;
            HealthLost = healthLost;
            ShieldLost = shieldLost;
            WardSource = wardSource;
            WardRevision = wardRevision;
            Primary = primary;
        }
    }

    public sealed partial class BattleRun
    {
        private readonly List<RangedContact> rangedContacts = new List<RangedContact>(24);
        internal IReadOnlyList<RangedContact> RangedContacts => rangedContacts;
        private readonly List<UnitCue> unitCues = new List<UnitCue>(16);
        internal IReadOnlyList<UnitCue> UnitCues => unitCues;

        private void ApplySlow(Fighter target, float visibleAt)
        {
            target.SlowVisibleAt = Elapsed < target.SlowedUntil ? Math.Min(target.SlowVisibleAt, visibleAt) : visibleAt;
            target.SlowedUntil = Elapsed + 1.2f;
            unitCues.Add(new UnitCue(UnitCueKind.Chill, target.Position, visibleAt, target));
        }

        private static float RangedFlightSeconds(Point from, Point to) =>
            Math.Clamp((float)Math.Sqrt(from.DistanceSquared(to)) / 735f, 0.075f, 0.23f);

        internal (float Health, float Shield, Fighter WardSource, float HurtAt) FighterVisual(Fighter unit, float time)
        {
            // Add back only the damage whose projectile is still in flight. Combat continues to use the real values.
            float health = unit.Health;
            float shield = unit.ShieldHealth;
            var wardSource = unit.ShieldSource;
            float hurtAt = unit.LastImmediateHurtAt;
            foreach (var contact in rangedContacts)
            {
                if (contact.Target != unit) continue;
                if (time >= contact.ArrivesAt)
                {
                    if (contact.HealthLost > 0) hurtAt = Math.Max(hurtAt, contact.ArrivesAt);
                    continue;
                }
                health += contact.HealthLost;
                if (contact.ShieldLost > 0 && contact.WardRevision == unit.WardRevision)
                {
                    shield += contact.ShieldLost;
                    wardSource ??= contact.WardSource;
                }
            }
            return (Math.Min(health, unit.MaxHealth), Math.Min(shield, WardStrength), wardSource, hurtAt);
        }

        internal bool IsRangedWardBreak(int index)
        {
            var contact = rangedContacts[index];
            var target = contact.Target;
            if (contact.ShieldLost <= 0 || target.ShieldHealth > 0 || target.WardRevision != contact.WardRevision) return false;

            // A later shot can have a shorter flight. Crack the shield when the last visible portion is spent.
            for (int i = 0; i < rangedContacts.Count; i++)
            {
                var other = rangedContacts[i];
                if (other.Target == target && other.WardRevision == contact.WardRevision && other.ShieldLost > 0 &&
                    (other.ArrivesAt > contact.ArrivesAt || (other.ArrivesAt == contact.ArrivesAt && i > index))) return false;
            }
            return true;
        }

        internal float SettlementPresentationEnd()
        {
            float end = Elapsed;
            foreach (var contact in rangedContacts)
                if (contact.ArrivesAt > Elapsed)
                    end = Math.Max(end, contact.ArrivesAt + 0.16f);
            return end;
        }
    }
}
