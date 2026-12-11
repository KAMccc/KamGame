using UnityEngine;

namespace Mosslight.B4
{
    public sealed partial class B4BattleView
    {
        private const float FireFieldArtRadius = 38f, FireFieldFade = .30f;
        // The existing sprites were authored for these footprints. Scale them from their original sizes.
        private const float FireRingArtRadius = 48, QuakeArtRadius = 56;
        private const float WaterArtWidth = 88, WaterArtDepth = 50, UndertowArtWidth = 132, UndertowArtDepth = 76;
        private const float WindArtLength = 144, WindArtWidth = 32, CycloneArtLaneWidth = 40;
        private static readonly Color[] SpellColors =
        {
            new Color32(255, 247, 220, 255), new Color32(255, 116, 45, 255), new Color32(74, 217, 246, 255),
            new Color32(219, 150, 85, 255), new Color32(152, 247, 204, 255)
        };
        private Texture2D fireArea, fireEdge, earthArea, earthEdge, targetRing;
        private BattleFxClip fireGround, fireFront, waterGround, waterCrest, waterSplash, earthImpact, windBurst, windFunnel, stoneImpact;
        private BattleFxClip burningStatus, stunnedStatus;
        private BattleFxClip packFireball, packFireballImpact, fireRing;
        private BattleFxClip quakeWarning, undertowWave, undertowBreaker, tripleWindFunnel;
        private static readonly Color EarthOutline = new Color32(111, 56, 45, 255);
        private static readonly Color FireOutline = new Color32(202, 109, 63, 255);

        private static Color SpellColor(B4Pack pack) => SpellColors[SpellElementIndex(pack)];

        private void LoadPackEffects()
        {
            fireArea = CircleMask(B4SpellAim.FireRadius, false);
            fireEdge = CircleMask(B4SpellAim.FireRadius, true);
            earthArea = CircleMask(B4SpellAim.EarthRadius, false);
            earthEdge = CircleMask(B4SpellAim.EarthRadius, true);
            targetRing = CircleMask(13, true);
            fireGround = LoadPackClip("fire-ground");
            fireFront = LoadPackClip("fire-front");
            packFireball = LoadPackClip("pack-meteor-flight");
            packFireballImpact = LoadPackClip("pack-fireball-impact");
            fireRing = LoadPackClip("fire-ring-ignition");
            waterGround = LoadPackClip("water-ground");
            waterCrest = LoadPackClip("water-crest");
            waterSplash = LoadPackClip("water-swell");
            earthImpact = LoadPackClip("earth-impact");
            windBurst = LoadPackClip("wind-burst");
            windFunnel = LoadPackClip("wind-funnel");
            stoneImpact = LoadPackClip("stone-impact");
            burningStatus = LoadPackClip("burning-status");
            stunnedStatus = LoadPackClip("stunned-status");
            quakeWarning = LoadPackClip("quake-warning");
            undertowWave = LoadPackClip("undertow-wave");
            undertowBreaker = LoadPackClip("undertow-breaker");
            tripleWindFunnel = LoadPackClip("triple-wind-funnel");
            packFireball.Verify();
            quakeWarning.Verify();
            undertowWave.Verify();
            undertowBreaker.Verify();
            tripleWindFunnel.Verify();
        }

        private static BattleFxClip LoadPackClip(string name) => LoadFx("B4/Packs/" + name);

        private void DrawMonsterStatuses(B4Unit unit, Vector2 feet, float height)
        {
            if (unit.BurnTicksLeft > 0)
                burningStatus.Draw(feet, Mathf.Clamp01(1 - unit.BurnUntilTick / B4PackSpell.BurnTickInterval), 1,
                    mirrored: unit.Facing < 0);
            if (unit.Stun > 0)
                stunnedStatus.Draw(feet - Vector2.up * (height + 7), 1 - unit.Stun / B4PackSpell.StunDuration, 1);
        }

        private void ReleasePackEffects()
        {
            Destroy(fireArea);
            Destroy(fireEdge);
            Destroy(earthArea);
            Destroy(earthEdge);
            Destroy(targetRing);
        }

        private static Texture2D CircleMask(float radius, bool border)
        {
            int size = (int)(radius * 2);
            var mask = new Texture2D(size, size, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point };
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; y++)
            for (int x = 0; x < size; x++)
            {
                float distance = Vector2.Distance(new Vector2(x + .5f, y + .5f), Vector2.one * radius);
                if (distance <= radius && (!border || distance >= radius - 2))
                    pixels[y * size + x] = new Color32(255, 255, 255, 255);
            }
            mask.SetPixels32(pixels);
            mask.Apply(false, true);
            return mask;
        }

        private void DrawSpellAim(B4SpellAim aim)
        {
            var color = SpellColor(aim.Pack);
            DrawSpellFootprint(aim, color, .16f, .48f);
            if (B4Battle.IsWindPack(aim.Pack) || aim.Pack == B4Pack.Undertow)
            {
                var forward = ToGui(aim.Forward);
                var across = ToGui(aim.Across);
                bool wave = aim.Pack == B4Pack.Undertow;
                float depth = wave ? aim.WaveDepth : aim.WindReach;
                var start = ToGui(aim.Point) + forward * (wave ? 12 - aim.WaveDepth / 2 : 12);
                int sideLanes = wave ? 0 : aim.WindLanes / 2;
                for (int lane = -sideLanes; lane <= sideLanes; lane++)
                    DrawGustArrow(start + across * (lane * aim.WindSpan / aim.WindLanes), forward, depth - 24, color, .54f);
            }
        }

        private void DrawPackSpellGround()
        {
            foreach (var spell in battle.PackSpells)
            {
                var aim = spell.Aim;
                var point = ToGui(aim.Point);
                switch (aim.Pack)
                {
                    case B4Pack.Fire:
                        if (spell.Age <= spell.FireWindow)
                            DrawSpellFootprint(aim, SpellColor(aim.Pack), .07f, .33f);
                        fireGround.Draw(point, FireFieldProgress(spell), aim.FireSize / FireFieldArtRadius);
                        OneShot(fireRing, point, spell.Age, .56f, aim.FireSize / FireRingArtRadius);
                        break;
                    case B4Pack.Fireball:
                        if (spell.Pulses == 0)
                            DrawSpellFootprint(aim, SpellColor(aim.Pack), .10f, .62f);
                        break;
                    case B4Pack.Water:
                    case B4Pack.Undertow:
                        float fade = Mathf.Clamp01((spell.Duration - spell.Age) / .26f);
                        DrawSpellFootprint(aim, SpellColor(aim.Pack), .06f * fade, .36f * fade);
                        float widthScale = aim.WaveWidth / WaterArtWidth;
                        float depthScale = aim.WaveDepth / WaterArtDepth;
                        waterGround.Draw(point, spell.Age / spell.Duration, widthScale,
                            Bearing(Vector2.zero, ToGui(aim.Forward)), horizontalScale: depthScale / widthScale);
                        break;
                    case B4Pack.Earth:
                        if (spell.Pulses == 0)
                        {
                            float charge = Mathf.Clamp01(spell.Age / B4PackSpell.EarthWarning);
                            DrawSpellFootprint(aim, SpellColor(aim.Pack), Mathf.Lerp(.08f, .32f, charge), .75f * charge);
                            quakeWarning.Draw(point, charge, aim.EarthSize / QuakeArtRadius);
                        }
                        else
                        {
                            float impactAge = spell.Age - B4PackSpell.EarthWarning;
                            float fadeImpact = Mathf.Clamp01(1 - impactAge / .28f);
                            DrawSpellFootprint(aim, SpellColor(aim.Pack), .13f * fadeImpact, .58f * fadeImpact);
                            OneShot(earthImpact, point, impactAge, .61f, aim.EarthSize / QuakeArtRadius);
                        }
                        break;
                    case B4Pack.Wind:
                    case B4Pack.Cyclone:
                        if (spell.Age <= spell.SweepTravel)
                            DrawSpellFootprint(aim, SpellColor(aim.Pack), .055f, .28f);
                        DrawWindLanes(spell, point, drawFunnel: false);
                        break;
                }
            }
        }

        private static float FireFieldProgress(B4PackSpell spell)
        {
            const float activeArtSeconds = B4PackSpell.FireGroundDuration;
            float artSeconds = spell.Age <= spell.FireWindow
                ? activeArtSeconds * spell.Age / spell.FireWindow
                : activeArtSeconds + spell.Age - spell.FireWindow;
            return artSeconds / (activeArtSeconds + FireFieldFade);
        }

        private void DrawSpellFootprint(B4SpellAim aim, Color color, float fill, float edge)
        {
            var point = ToGui(aim.Point);
            switch (aim.Pack)
            {
                case B4Pack.Fire:
                case B4Pack.Fireball:
                    float fireRadius = aim.Pack == B4Pack.Fire ? aim.FireSize : B4SpellAim.FireballRadius;
                    DrawGroundCircle(point, fireRadius, fireArea, WithAlpha(color, fill));
                    DrawGroundCircle(point, fireRadius, fireEdge, WithAlpha(FireOutline, edge));
                    break;
                case B4Pack.Earth:
                    DrawGroundCircle(point, aim.EarthSize, earthArea, WithAlpha(EarthOutline, fill * 1.4f));
                    DrawGroundCircle(point, aim.EarthSize, earthEdge, WithAlpha(EarthOutline, edge));
                    break;
                case B4Pack.Undertow:
                case B4Pack.Water:
                    DrawRectFootprint(point, ToGui(aim.Forward), aim.WaveDepth, aim.WaveWidth, color, fill, edge);
                    break;
                case B4Pack.Cyclone:
                case B4Pack.Wind:
                    var direction = ToGui(aim.Forward);
                    DrawRectFootprint(point + direction * (aim.WindReach / 2), direction,
                        aim.WindReach, aim.WindSpan, color, fill, edge);
                    break;
            }
        }

        private static void DrawGroundCircle(Vector2 point, float radius, Texture2D mask, Color tint)
        {
            var previous = GUI.color;
            var rect = new Rect(point.x - radius, point.y - radius, radius * 2, radius * 2);
            GUI.color = tint;
            GUI.DrawTexture(rect, mask);
            GUI.color = previous;
        }

        private static void DrawRectFootprint(Vector2 center, Vector2 axis, float depth, float width,
            Color color, float opacity, float edgeOpacity)
        {
            var previous = GUI.matrix;
            GUI.matrix = RotatedGui(center, Bearing(Vector2.zero, axis));
            var rect = new Rect(center.x - depth / 2, center.y - width / 2, depth, width);
            Fill(rect, WithAlpha(color, opacity));
            Color edge = WithAlpha(color, edgeOpacity);
            Fill(new Rect(rect.x, rect.y, rect.width, 2), edge);
            Fill(new Rect(rect.x, rect.yMax - 2, rect.width, 2), edge);
            Fill(new Rect(rect.x, rect.y + 2, 2, rect.height - 4), edge);
            Fill(new Rect(rect.xMax - 2, rect.y + 2, 2, rect.height - 4), edge);
            GUI.matrix = previous;
        }

        private void DrawPackSpellEffects()
        {
            foreach (var spell in battle.PackSpells)
            {
                var aim = spell.Aim;
                var point = ToGui(aim.Point);
                float age = spell.Age;
                switch (aim.Pack)
                {
                    case B4Pack.Pebble:
                        stoneImpact.Draw(point - Vector2.up * 7, age / spell.Duration, 1);
                        break;
                    case B4Pack.Fire:
                        fireFront.Draw(point, FireFieldProgress(spell), aim.FireSize / FireFieldArtRadius);
                        break;
                    case B4Pack.Fireball:
                        DrawPackFireball(spell, point);
                        break;
                    case B4Pack.Water:
                        float scale = aim.WaveWidth / WaterArtWidth;
                        if (age < .73f)
                            waterCrest.Draw(point, age / .73f, scale, Bearing(Vector2.zero, ToGui(aim.Forward)),
                                horizontalScale: (aim.WaveDepth / WaterArtDepth) / scale);
                        DrawWaterSplash(aim, point, age);
                        break;
                    case B4Pack.Undertow:
                        DrawUndertow(spell, point);
                        break;
                    case B4Pack.Cyclone:
                    case B4Pack.Wind:
                        DrawWindLanes(spell, point, drawFunnel: true);
                        break;
                }
            }
        }

        private void DrawPackFireball(B4PackSpell spell, Vector2 point)
        {
            if (spell.Pulses > 0)
            {
                float impactAge = spell.Age - B4PackSpell.FireballFlight;
                float fade = Mathf.Clamp01(1 - impactAge / .18f);
                DrawSpellFootprint(spell.Aim, SpellColor(spell.Aim.Pack), .12f * fade, .62f * fade);
                OneShot(packFireballImpact, point, impactAge, B4PackSpell.FireballImpact, B4SpellAim.FireballRadius / 18f);
                return;
            }
            var start = ToGui(B4Battle.Beacon) - Vector2.up * 16;
            float t = Mathf.Clamp01(spell.Age / B4PackSpell.FireballFlight);
            var direction = point - start;
            var head = Vector2.Lerp(start, point, t) - Vector2.up * (Mathf.Sin(t * Mathf.PI) * 20);
            var tangent = direction - Vector2.up * (20 * Mathf.PI * Mathf.Cos(t * Mathf.PI));
            packFireball.Draw(head, t, 1.08f, Bearing(Vector2.zero, tangent),
                tailLength: Mathf.Max(3, Vector2.Distance(start, head)));
        }

        private void DrawUndertow(B4PackSpell spell, Vector2 point)
        {
            var aim = spell.Aim;
            var forward = ToGui(aim.Forward);
            var across = ToGui(aim.Across);
            if (across.y < 0) across = -across;
            float scale = aim.WaveWidth / UndertowArtWidth;
            if (spell.Age < .65f)
                undertowWave.Draw(point, spell.Age / .65f, scale, Bearing(Vector2.zero, forward),
                    horizontalScale: (aim.WaveDepth / UndertowArtDepth) / scale);
            var front = point + forward * spell.SweepFront(spell.Age);
            if (spell.Age <= spell.SweepTravel)
                DrawSweepFront(front, across, aim.WaveWidth, new Color32(204, 252, 255, 255));
            for (int lane = -1; lane <= 1; lane++)
            {
                float breakerAge = spell.Age - (lane == 0 ? .025f : .065f);
                if (breakerAge < 0) continue;
                var crest = front - forward * 6 + across * (lane * aim.WaveWidth * .26f);
                OneShot(undertowBreaker, crest, breakerAge, .48f, scale * (lane == 0 ? 1.02f : .81f),
                    mirrored: (forward.x < 0) ^ (lane == -1), opacity: lane == 0 ? .88f : .70f);
            }
        }

        private void DrawWindLanes(B4PackSpell spell, Vector2 point, bool drawFunnel)
        {
            var aim = spell.Aim;
            var forward = ToGui(aim.Forward);
            var across = ToGui(aim.Across);
            if (across.y < 0) across = -across;
            float laneWidth = aim.WindSpan / aim.WindLanes;
            float travel = spell.SweepTravel;
            float progress = spell.Age <= travel
                ? spell.Age / travel * B4PackSpell.WindTravel
                : B4PackSpell.WindTravel + (spell.Age - travel) / (spell.Duration - travel) *
                    (B4PackSpell.WindDuration - B4PackSpell.WindTravel);
            progress /= B4PackSpell.WindDuration;
            int sideLanes = aim.WindLanes / 2;
            for (int lane = -sideLanes; lane <= sideLanes; lane++)
            {
                var origin = point + across * (laneWidth * lane);
                if (drawFunnel)
                {
                    var head = origin + forward * spell.SweepFront(spell.Age);
                    if (spell.Age <= travel) DrawSweepFront(head, across, laneWidth, SpellColor(aim.Pack));
                    bool mirrored = (forward.x < 0) ^ (lane == -1);
                    if (aim.Pack == B4Pack.Cyclone)
                        tripleWindFunnel.Draw(head, spell.Age / spell.Duration,
                            laneWidth / CycloneArtLaneWidth * (lane == 0 ? 1.06f : .89f),
                            mirrored: mirrored, opacity: lane == 0 ? .98f : .84f);
                    else
                        windFunnel.Draw(head, progress, laneWidth / WindArtWidth, mirrored: mirrored);
                }
                else
                {
                    float scale = laneWidth / WindArtWidth;
                    windBurst.Draw(origin, progress, scale, Bearing(Vector2.zero, forward),
                        opacity: aim.Pack == B4Pack.Cyclone ? .50f : 1,
                        horizontalScale: aim.WindReach / WindArtLength / scale);
                }
            }
        }

        private static void DrawSweepFront(Vector2 point, Vector2 across, float width, Color color)
        {
            var half = across * (width / 2);
            SpellLine(point - half, point + half, 2, WithAlpha(color, .62f));
        }

        private static void DrawPackKnockback(B4Unit enemy)
        {
            var point = ToGui(enemy.Position) - Vector2.up * 5;
            var forward = ToGui(enemy.KnockbackDirection);
            var across = new Vector2(-forward.y, forward.x);
            float strength = enemy.KnockbackTime / B4PackSpell.KnockbackDuration;
            Color tint = enemy.Allied ? new Color32(141, 77, 41, 255) :
                SpellColor(enemy.WaterKnockback ? B4Pack.Water : B4Pack.Wind);
            var color = WithAlpha(tint, .90f * strength);
            for (int lane = -1; lane <= 1; lane++)
            {
                var end = point - forward * 6 + across * (lane * 5);
                SpellLine(end - forward * ((lane == 0 ? 23 : 16) * strength), end, 2, color);
            }
        }

        private void DrawWaterSplash(B4SpellAim aim, Vector2 point, float age)
        {
            var forward = ToGui(aim.Forward);
            var across = ToGui(aim.Across);
            if (across.y < 0) across = -across;
            for (int i = -1; i <= 1; i++)
            {
                float laneAge = age - (.03f + Mathf.Abs(i) * .08f);
                if (laneAge < 0) continue;
                float scale = aim.WaveWidth / WaterArtWidth;
                Vector2 at = point + across * (i * 26 * scale) + forward * ((i == 0 ? 2 : 12) * aim.WaveDepth / WaterArtDepth);
                OneShot(waterSplash, at, laneAge, .62f, scale * (i == 0 ? 1 : .81f), mirrored: i < 0);
            }
        }

        private static void DrawGustArrow(Vector2 at, Vector2 forward, float length, Color color, float alpha)
        {
            var end = at + forward * length;
            var across = new Vector2(-forward.y, forward.x);
            Color ink = WithAlpha(color, alpha);
            SpellLine(at, end, 2, ink);
            SpellLine(end - forward * 6 + across * 5, end, 2, ink);
            SpellLine(end - forward * 6 - across * 5, end, 2, ink);
        }

        private void DrawSpellTarget(B4Unit unit, B4Pack pack)
        {
            var point = ToGui(unit.Position);
            if (pack == B4Pack.Pebble)
            {
                DrawPebbleReticle(point - new Vector2(0, 8));
                return;
            }
            var color = SpellColor(pack);
            Fill(new Rect(point.x - 10, point.y + 6, 20, 2), color);
            SpellLine(point + new Vector2(-4, -23), point + new Vector2(0, -19), 2, color);
            SpellLine(point + new Vector2(0, -19), point + new Vector2(4, -23), 2, color);
        }

        private void DrawPebbleReticle(Vector2 point)
        {
            DrawTargetRing(new Rect(point.x - 13, point.y - 13, 26, 26), Gold);
            Fill(new Rect(point.x - 1, point.y - 16, 2, 5), Cream);
            Fill(new Rect(point.x - 16, point.y - 1, 5, 2), Cream);
            Fill(new Rect(point.x + 11, point.y - 1, 5, 2), Cream);
        }

        private void DrawLandingIndicator(Vector2 point, Color color)
        {
            DrawTargetRing(new Rect(point.x - 11, point.y - 5, 22, 10), color);
            Fill(new Rect(point.x - 1, point.y - 1, 2, 2), color);
        }

        private void DrawTargetRing(Rect rect, Color color)
        {
            var previous = GUI.color;
            GUI.color = Ink;
            GUI.DrawTexture(new Rect(rect.x, rect.y + 1, rect.width, rect.height), targetRing);
            GUI.color = color;
            GUI.DrawTexture(rect, targetRing);
            GUI.color = previous;
        }

        private static void SpellLine(Vector2 from, Vector2 to, float width, Color color)
        {
            var previous = GUI.matrix;
            GUI.matrix = RotatedGui(from, Bearing(from, to));
            Fill(new Rect(from.x, from.y - width / 2, Vector2.Distance(from, to), width), color);
            GUI.matrix = previous;
        }

        private static Vector2 Polar(float radians) => new Vector2(Mathf.Cos(radians), Mathf.Sin(radians));

        private static Matrix4x4 RotatedGui(Vector2 pivot, float angle) => GUI.matrix *
            Matrix4x4.TRS(pivot, Quaternion.Euler(0, 0, angle), Vector3.one) * Matrix4x4.Translate(-pivot);

        private static Color WithAlpha(Color color, float opacity) => new Color(color.r, color.g, color.b, opacity);
    }
}
