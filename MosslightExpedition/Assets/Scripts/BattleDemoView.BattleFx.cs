using UnityEngine;

namespace Mosslight
{
    public sealed partial class BattleDemoView
    {
        private float FighterArtSize(Fighter unit) => (unit.IsAlly ? (unit.Kind == (int)Role.Bannerman ? 59 : 42) :
            (Enemy)unit.Kind switch
            {
                Enemy.Warden => 83,
                Enemy.Wardkeeper => 62,
                Enemy.Brute or Enemy.Turtle => 55,
                _ => 39,
            }) * WorldArtScale;

        private static Rect FighterArtRect(Vector2 position, float size) =>
            new Rect(position.x - size * 0.63f, position.y - size * 0.83f, size * 1.26f, size);

        private float FighterHover(Fighter unit, float time) => !unit.IsAlly && unit.Kind == (int)Enemy.Mote
            ? (6 + Mathf.Sin(time * 5 + unit.MotionPhase) * 2.5f) * WorldArtScale : 0;

        private float FighterFxScale(float spriteHeight) => WorldArtScale * Mathf.Clamp(
            Mathf.Sqrt(spriteHeight / (42 * WorldArtScale)), 0.73f, 1.22f);

        private (Vector2 Point, float Scale) FighterContact(Fighter unit)
        {
            var rect = FighterArtRect(FighterPosition(unit), FighterArtSize(unit));
            rect.y -= FighterHover(unit, BattleVisualTime);
            var frame = art.FighterFrame(rect, unit, 0, false, unit.FacingRight);
            return (MistwatchArt.FighterMount(unit, frame.Bounds, frame.Mirrored, false), FighterFxScale(frame.Bounds.height));
        }

        private Vector2 ProjectileLaunch(Fighter emitter, Point origin, bool facesRight, float time)
        {
            var rect = FighterArtRect(ToScreen(origin), FighterArtSize(emitter));
            rect.y -= FighterHover(emitter, time);
            var frame = art.FighterFrame(rect, emitter, 1, false, facesRight);
            return MistwatchArt.FighterMount(emitter, frame.Bounds, frame.Mirrored, true);
        }

        private static bool IsColdShot(Fighter emitter) => !emitter.IsAlly && emitter.Kind == (int)Enemy.Mote;

        private void DrawUnitCues()
        {
            float time = BattleVisualTime;
            foreach (var cue in run.UnitCues)
            {
                float elapsed = time - cue.Time;
                if (elapsed < 0 || elapsed >= 0.52f) continue;
                Vector2 point;
                float scale = WorldArtScale;
                var unit = cue.Target;
                if (unit == null)
                {
                    point = ToScreen(cue.Position);
                    if (cue.Kind == UnitCueKind.BeaconBash) point = TowerFxMount(point, false);
                    else point.y -= 7 * scale;
                }
                else
                {
                    (point, scale) = FighterContact(unit);
                    if (cue.Kind == UnitCueKind.BannerTempo) point = FighterPosition(unit) + new Vector2(0, 3 * scale);
                    else if (cue.Kind == UnitCueKind.Chill) point += new Vector2(0, 9 * scale);
                    else if (cue.Kind == UnitCueKind.BossCall) point += new Vector2(0, -21 * scale);
                }
                effects.DrawUnitCue(cue.Kind, point, elapsed, scale, unit != null && !unit.FacingRight, cue.Emphasis);
            }
        }

        private static Rect TowerFrame(Vector2 center, float scale) =>
            new Rect(center.x - 44 * scale, center.y - 80 * scale, 88 * scale, 94 * scale);

        private Vector2 TowerFxMount(Vector2 center, bool atBase)
        {
            var bounds = MistwatchArt.FitActor(TowerFrame(center, WorldArtScale), art.Tower);
            return new Vector2(bounds.center.x, bounds.y + bounds.height * (atBase ? .97f : .78f));
        }
    }
}
