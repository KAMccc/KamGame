// Fire Ring, Brazier, Wave Crash, Splash, Earth Spike, Boulder and Tornado adapted for B4.
// PixelFX and its Sprite Fusion recipes are MIT licensed. See pixelfx-combat.txt.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [checkout, output = fileURLToPath(new URL("../Assets/Resources/BattleArt/PixelFx/B4/Packs/", import.meta.url))] = process.argv.slice(2);
if (!checkout) throw new Error("Pass a PixelFX checkout.");
const revision = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (revision !== "5294518ce7c72e48b6100a744596e0acf57f2826") throw new Error(`Unexpected PixelFX revision: ${revision}`);
const fromCheckout = (path) => import(pathToFileURL(resolve(checkout, path)).href);
const { renderFrames } = await fromCheckout("tools/lib/fxlib.mjs");
const { encodePNG } = await fromCheckout("tools/lib/png.mjs");
const { Rng, band, clamp, ease, fit, hex, mix, noise, noise2, smooth, sparkle, TAU } = await fromCheckout("src/core/index.js");
const { flameTongue, hotFirst, LAYERS, BACK_LAYERS } = await fromCheckout("src/fx/fire/_lib.js");
const { drawRock, drawSpike, spikeLook, stoneShape } = await fromCheckout("src/fx/nature/_lib.js");
const { icon, shaped, starShape } = await fromCheckout("src/fx/status/_lib.js");

const fire = fit(["#542024", "#862d25", "#ba3e25", "#e66326", "#ff8e2f", "#ffb844", "#ffe378", "#fff4b8", "#fff9dc"], 9);
const blue = fit(["#153845", "#205975", "#24769b", "#299bb5", "#56c8da", "#86ebec", "#bef9f1", "#ecfff4"], 8);
const wetSand = hex("#a67d51"), shallows = hex("#83afa0");
const stone = fit(["#332529", "#624339", "#866049", "#a77555", "#c99969", "#e6b783", "#ffe0a8", "#fff1cb"], 8);
const slate = fit(["#2f2b31", "#4c4951", "#656471", "#888897", "#a8a7ad", "#c8c5c3", "#e2dccd", "#fff4db"], 8);
const air = fit(["#3b686b", "#649089", "#75bfa4", "#a6e5be", "#d6ffde", "#fbffed"], 6);
const hot = hotFirst(fire);
// Match B4SpellAim and B4PackSpell. Fire and earth use real circular radii on the ground.
const FIRE_RADIUS = 38, WATER_DEPTH = 50, WATER_WIDTH = 88, EARTH_RADIUS = 56;
const FIRE_WINDOW = 3, FIRE_END = 3.30;
const WIND_LENGTH = 144, WIND_WIDTH = 32, WIND_TRAVEL = .50, WIND_DURATION = .77;
const rng = new Rng(321);
const flameSites = [...Array(32)].map((_, i) => {
    const angle = i / 32 * TAU + rng.range(-.07, .07);
    const radius = i % 4 === 0 ? rng.range(12, 27) : rng.range(32, 37);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, radius, h: rng.range(10, 21), seed: rng.int(1, 500) };
}).sort((a, b) => a.y - b.y);
const splashSeeds = [...Array(38)].map(() => ({ across: rng.range(-42, 42), speed: rng.range(6, 47), slip: rng.range(-11, 11), lag: rng.range(0, .14), size: rng.range(1, 2.5) }));
const spikes = [...Array(20)].map((_, i) => {
    const angle = i * 2.40 + rng.range(-.14, .14);
    const radius = 50 * Math.sqrt(i / 19);
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle), h: i % 3 === 0 ? rng.range(21, 27) : rng.range(9, 17),
        width: rng.range(5, 10), lean: rng.range(-4.5, 4.5), offset: radius * .0013 + rng.range(0, .036), look: spikeLook(rng) };
}).sort((a, b) => a.y - b.y);
const chips = spikes.flatMap((spike) => [...Array(4)].map(() => ({
    x: spike.x, y: spike.y, vx: rng.range(-24, 24), vy: rng.range(-18, 18), vz: rng.range(25, 78),
    size: rng.range(1.7, 3.8), lag: spike.offset + rng.range(.015, .08), shape: stoneShape(rng)
})));
const quakeDebris = Array.from({ length: 27 }, (_, i) => {
    const random = new Rng(6283 + i * 67);
    const angle = i * 2.39996, distance = random.range(20, 61);
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, rise: random.range(50, 105),
        size: random.range(2.5, 5.5), spin: random.range(-8, 8), shape: stoneShape(random) };
});
const quakeFaults = Array.from({ length: 9 }, (_, i) => {
    const random = new Rng(993 + i * 128);
    const angle = i / 9 * TAU + random.range(-.19, .19);
    return [5, 14, 26, 37, 49, 55].map(radius => {
        const turn = angle + random.range(-.14, .14);
        return [Math.cos(turn) * radius, Math.sin(turn) * radius];
    });
});
const pebbleShape = stoneShape(rng, 7);
const pebbleChips = [...Array(11)].map((_, i) => ({
    angle: i / 11 * TAU + rng.range(-.14, .2), speed: rng.range(31, 71), size: rng.range(1.2, 3.5),
    lift: rng.range(16, 54), shape: stoneShape(rng)
}));
const splashDrops = Array.from({ length: 24 }, (_, i) => {
    const random = new Rng(805 + i * 37);
    return { angle: i * 2.4, speed: random.range(17, 47), lift: random.range(38, 77), lag: random.range(.06, .16) };
});

function fireFade(t) { return 1 - smooth(FIRE_WINDOW, FIRE_END - .03, t); }

function fireGround(p, t) {
    const fade = fireFade(t);
    const spread = FIRE_RADIUS * ease.outCubic(clamp(t / .21));
    if (fade <= 0 || spread < 2) return;
    for (let y = -FIRE_RADIUS; y <= FIRE_RADIUS; y++) {
        for (let x = -FIRE_RADIUS; x <= FIRE_RADIUS; x++) {
            const d = Math.hypot(x, y);
            const grain = .5 + .5 * noise2(x * .24, y * .25, 17);
            const inset = spread - d + (grain - .5) * 2;
            if (inset < -.25) continue;
            const alpha = fade * smooth(-.25, .75, inset);
            const heat = .5 + .5 * noise2(x * .087 + t * 1.27, y * .16 + t * .68, 9);
            const angle = Math.atan2(y, x);
            const roll = .5 + .5 * Math.sin(angle * 9 - t * 9 + Math.sin(angle * 5 + t * 3));
            const lip = 5 + roll * 4.5 + (grain - .5) * 2;
            const border = 1 - smooth(0, lip, inset);
            p.blend(x, y, fire[heat > .53 ? 2 : 1], alpha * (.33 + .26 * border));
            if (inset < 1.4) {
                p.blend(x, y, fire[0], alpha * .66);
            } else if (inset <= lip) {
                const core = smooth(1.3, 3.2, inset) * (1 - smooth(lip - 3, lip + 1, inset));
                p.blend(x, y, fire[core > .44 + heat * .32 ? 5 : 3], alpha * (.66 + core * .31));
            } else {
                // Long patches of low fire uncurl across the coals beneath the unit sprites.
                const ripple = .5 + .5 * Math.sin(d * .43 + Math.sin(angle * 3 + t * 2) * 2 + heat * 4 - t * 8);
                const sheet = smooth(.35, .67, heat) * smooth(.42, .81, ripple);
                p.blend(x, y, fire[sheet > .83 ? 6 : sheet > .57 ? 5 : 3], alpha * sheet * (.62 + roll * .17));
            }
        }
    }
    fireCurtain(p, t, false);
}

function fireCurtain(p, t, front) {
    const fade = fireFade(t);
    const radius = FIRE_RADIUS * ease.outCubic(clamp(t / .21));
    const height = 10 * fade * smooth(.034, .22, t);
    if (height < 1) return;
    for (let y = front ? -9 : -50; y <= (front ? FIRE_RADIUS : 1); y++) {
        for (let x = -FIRE_RADIUS; x <= FIRE_RADIUS; x++) {
            // Find the closest visible section of the raised fire sheet. Its root
            // follows the same moving edge as the coals, and its crown folds inward.
            for (let lift = 0; lift <= height + 1; lift++) {
                const rootY = y + lift;
                if ((rootY >= 0) !== front) continue;
                const angle = Math.atan2(rootY, x);
                const flow = angle - lift * .03 - t * .84;
                const wave = .5 + .5 * Math.sin(flow * 11 + Math.sin(flow * 4 + t * 1.7) * 1.2);
                const swell = .5 + .5 * Math.sin(flow * 5 - t * 2.9);
                const crest = height * (.23 + .43 * wave + .40 * swell);
                const inset = radius - Math.hypot(x, rootY);
                if (lift > crest || inset < 1.4 + lift * .35 || inset > 4.8 + lift * .58) continue;
                const u = lift / crest;
                const curl = .5 + .5 * Math.sin(flow * 15 + lift * .72);
                const tone = u > .82 || u < .17 ? 3 : curl > .62 ? 5 : 4;
                const gold = (u < .29 && curl > .63) || (u > .38 && u < .59 && curl > .93);
                const alpha = (front ? .78 : .90) * fade * (1 - .23 * u);
                p.blend(x, y, fire[gold ? (curl > .96 && swell > .83 ? 7 : 6) : tone], alpha);
                break;
            }
        }
    }
    for (const site of flameSites) {
        if ((site.y >= 0) !== front || site.seed % 3 === 0) continue;
        const life = (t * (1.04 + site.seed % 5 * .16) + site.seed * .17) % 1;
        const x = site.x * radius / FIRE_RADIUS + Math.sin(site.seed) * life * 4;
        const y = site.y * radius / FIRE_RADIUS - 6 - life * (8 + site.seed % 10);
        p.dot(x, y, fire[life < .32 ? 6 : 3], fade * smooth(.11, .30, t) * Math.sin(life * Math.PI));
    }
}

function waterGround(p, t) {
    const flood = smooth(-.05, .16, t), drain = 1 - smooth(1.27, 2, t), pool = 1 - smooth(1.19, 1.96, t);
    const length = WATER_DEPTH / 2, width = WATER_WIDTH / 2, round = 11;
    if (drain <= 0) return;
    for (let y = -width - 9; y <= width + 9; y++) {
        for (let x = -length - 9; x <= length + 9; x++) {
            const grain = noise2(x * .24, y * .20, 19);
            const drift = noise2(x * .10 + t * .28, y * .09 - t * .19, 24);
            const eddy = noise2(x * .22 - t * 3.3, y * .075 + t * .45, 4);
            const u = Math.abs(x) - length + round, v = Math.abs(y) - width + round;
            const edge = round - Math.hypot(Math.max(u, 0), Math.max(v, 0)) - Math.min(Math.max(u, v), 0)
                + grain * 2.3 + drift * 3.4;
            const surge = smooth(-5, 7, -length + flood * (WATER_DEPTH + 10) + drift * 4 - x);
            if (surge <= 0 || edge <= -5) continue;

            const damp = smooth(-5, 3, edge) * (1 - smooth(4, 13, edge));
            p.blend(x, y, wetSand, damp * surge * drain * (.27 + grain * .09));
            const depth = smooth(-1, 10, edge - (1 - pool) * 5);
            const color = eddy > .51 ? blue[5] : eddy > .20 ? blue[3] : blue[2];
            p.blend(x, y, mix(shallows, color, smooth(1, 11, edge)), depth * surge * pool * (.54 + .06 * grain));
            if (edge > 1 && edge < 6 && eddy + grain * .45 > .49)
                p.dot(x, y, blue[6], surge * pool * .34 * (1 - Math.abs(edge - 3.5) / 2.5));
        }
    }
    // Broken caustic arcs travel back through the shallow field after the crown collapses.
    for (let ripple = 0; ripple < 9; ripple++) {
        const age = t - .29 - ripple * .103;
        if (age < 0 || age > .63) continue;
        const alpha = pool * smooth(0, .07, age) * (1 - smooth(.18, .63, age));
        const cx = 12 - age * 29 - ripple % 3 * 3, cy = ((ripple * 23) % 62) - 31;
        const radius = 4 + age * 13;
        for (let i = 0; i < 30; i++) {
            const angle = ripple * 2.4 + i * .115, y = cy + Math.sin(angle) * radius;
            if (Math.abs(y) > width - 2) continue;
            const x = cx + Math.cos(angle) * radius * .54;
            const light = .52 + .22 * Math.sin(angle * 3);
            p.blend(x, y, blue[i < 15 ? 6 : 4], alpha * light);
        }
    }
}

function waterCrest(p, t) {
    const front = -17 + 39 * ease.outCubic(clamp((t + .018) / .41));
    const rise = smooth(-.034, .075, t), curl = smooth(.055, .19, t), collapse = smooth(.20, .39, t);
    const opacity = 1 - smooth(.28, .63, t);
    if (opacity > 0) {
        for (let y = -WATER_WIDTH / 2 + 1; y < WATER_WIDTH / 2; y++) {
            const span = 1 - smooth(30, 44, Math.abs(y));
            const breakRow = Math.sin(y * .20 - t * 7) * 2.6 + noise2(y * .25, t * 7, 21) * 1.7;
            const bow = front - 7 * (y / 44) ** 2 + breakRow;
            const face = (4 + 15 * rise * (1 - collapse)) * (.38 + .62 * span);
            for (let x = Math.floor(bow - face); x <= bow + 2 && x < WATER_DEPTH / 2 + 2; x++) {
                const depth = bow - x, streak = noise2((x + t * 22) * .35, y * .17, 33);
                const c = depth < .8 ? blue[streak > -.24 ? 7 : 5] : depth < 3 ? blue[6] :
                    depth < 6 && curl > .3 ? blue[1] : streak > .18 ? blue[4] : blue[3];
                const shore = 1 - smooth(20, WATER_DEPTH / 2 + 2, x);
                p.blend(x, y, c, opacity * span * shore);
            }
        }
        // Three broken curls keep the white lip legible at the game's small scale.
        const rolled = rise * curl * (1 - collapse);
        for (const center of [-26, -1, 23]) {
            for (let i = 0; i < 19; i++) {
                const a = -1.1 + i * .15;
                const y = center + Math.sin(a) * (4 + 5 * rolled);
                const x = front - 4 + Math.cos(a) * (4 + 5 * rolled) - 6 * (center / 44) ** 2;
                if (rolled < .12) continue;
                const lip = rolled * (1 - smooth(22, 32, x));
                p.blend(x - 1, y, blue[2], lip);
                p.blend(x, y, blue[7], lip);
            }
        }
    }
    for (const s of splashSeeds) {
        const age = t - .14 - s.lag, fade = 1 - smooth(.12, .43, age);
        if (age < 0 || fade <= 0) continue;
        const x = 11 + s.speed * age - Math.sin(age * 7) * (2 + s.size);
        const y = s.across + s.slip * age;
        p.blend(x, y, blue[6], fade);
        if (s.size > 1.7) p.blend(x - 1, y, blue[4], fade * .83);
    }
}

// The crown rises toward screen-up at every cast angle. It tears into ballistic drops.
function waterSplash(p, t) {
    const spray = 1 - smooth(.28, .60, t);
    const grow = ease.outCubic(clamp((t + .025) / .13));
    const melt = smooth(.11, .36, t), height = 22 * grow * (1 - .84 * melt);
    const spread = 4 + 14 * grow + 3 * melt, fade = 1 - smooth(.15, .38, t);
    if (fade > 0) {
        for (let i = 0; i < 112; i++) {
            const angle = i / 112 * TAU, near = Math.sin(angle);
            const scallop = .66 + .20 * Math.cos(angle * 5 + .46) + .14 * Math.cos(angle * 9 - .9);
            const tip = height * scallop;
            const torn = smooth(.14 + .09 * (scallop + near), .29, t);
            for (let j = 0; j <= Math.ceil(tip * 1.5); j++) {
                const rise = j / Math.max(1, Math.ceil(tip * 1.5));
                const radius = spread * (.51 + .49 * rise ** 1.85);
                const x = Math.cos(angle) * radius, y = near * radius * .29 - tip * rise;
                const alpha = fade * (near < 0 ? .53 : .95) * (1 - torn * rise);
                const color = rise > .86 ? 7 : rise > .65 ? 5 : near > .12 ? 3 : 4;
                p.blend(x, y + (rise < .86 ? 1 : 0), blue[color], alpha);
                if (rise > .85 && near > -.05) p.blend(x, y + 1, blue[5], alpha);
            }
        }
        const flash = 1 - smooth(.02, .14, t);
        if (flash > 0) sparkle(p, 1, -2, 10 * flash, blue[5], blue[7], flash);
    }
    for (const drop of splashDrops) {
        const age = t - drop.lag;
        if (age < 0) continue;
        const lift = 6 + drop.lift * age - 156 * age * age;
        const radius = 7 + drop.speed * age;
        const x = Math.cos(drop.angle) * radius, floor = Math.sin(drop.angle) * radius * .32;
        if (lift < 0) {
            if (lift > -3) p.blend(x, floor, blue[6], spray * (lift + 3) / 4);
            continue;
        }
        p.blend(x, floor - lift + 1, blue[3], spray * .78);
        p.blend(x, floor - lift, blue[7], spray);
        if (drop.lift > 62) p.blend(x + 1, floor - lift + 1, blue[5], spray * .72);
    }
}

// The quake warning grows from the same cracks that break open at the hit.
function quakeWarning(p, t) {
    const progress = clamp(t / .34);
    const opacity = smooth(0, .23, progress) * (1 - smooth(.91, .977, progress));
    const spread = ease.outCubic(progress);
    band(p, 0, 0, EARTH_RADIUS - 1, 1, 2.3, opacity * .75, [stone[1], stone[3], stone[6]],
        angle => Math.sin(angle * 13) > -.77);
    for (const path of quakeFaults) {
        for (let i = 1; i < path.length; i++) {
            const grow = clamp(spread * (path.length - 1) - i + 1);
            if (grow <= 0) break;
            const [x, y] = path[i - 1], [nx, ny] = path[i];
            const toX = x + (nx - x) * grow, toY = y + (ny - y) * grow;
            p.line(x, y + 1, toX, toY + 1, stone[0], opacity * .78);
            p.line(x, y, toX, toY, stone[5], opacity * .82);
        }
    }
}

// A broad Wave Crash-style crest. Coordinates match the 132 x 76 swept rectangle.
const LARGE_WAVE_WIDTH = 132, LARGE_WAVE_DEPTH = 76, LARGE_WAVE_TRAVEL = .34;
const largeWaveSpray = Array.from({ length: 90 }, (_, index) => {
    const random = new Rng(1467 + index * 73);
    return { across: random.range(-63, 63), delay: random.range(.018, .36),
        vx: random.range(13, 46), vy: random.range(-18, 18), size: random.range(.6, 2.1) };
});

function undertowWave(p, t) {
    const travel = clamp(t / LARGE_WAVE_TRAVEL);
    const front = LARGE_WAVE_DEPTH * (travel * (1.30 - .30 * travel) - .5);
    const lift = smooth(-.025, .13, t) * (1 - smooth(.24, .53, t));
    const foam = 1 - smooth(.35, .60, t);
    if (foam > 0) {
        for (let y = -LARGE_WAVE_WIDTH / 2; y <= LARGE_WAVE_WIDTH / 2; y++) {
            const side = 1 - smooth(56, 67, Math.abs(y));
            const curl = Math.sin(y * .13 - t * 9) * 2.4 + noise2(y * .14, t * 11, 43) * 2.6;
            const lip = Math.min(LARGE_WAVE_DEPTH / 2 + 1, front + curl - 3 * (y / 66) ** 2);
            const wall = (4.5 + 19 * lift) * (.79 + side * .21);
            for (let x = Math.floor(lip - wall); x <= lip + 2; x++) {
                const inset = lip - x, shade = noise2(x * .31 + t * 15, y * .14, 67);
                const body = smooth(-1, 1, inset) * (1 - smooth(wall - 3, wall + 1, inset));
                if (inset < 2) {
                    p.blend(x, y, blue[shade > -.28 ? 7 : 5], side * foam * smooth(-2.5, .10, inset));
                } else {
                    const glass = inset < 5 ? 5 : inset < 9 ? 2 : shade > .17 ? 4 : 3;
                    p.blend(x, y, blue[glass], side * foam * body * .88);
                    if (shade > .36 && inset > 9) p.dot(x, y, blue[6], body * foam * .73);
                }
            }
        }
        // The lip breaks into several offset hooks while the blue body remains continuous.
        for (const across of [-53, -29, -5, 20, 46]) {
            for (let i = 0; i < 26; i++) {
                const a = -.96 + i * .115;
                const x = front - 6 + Math.cos(a) * (5 + lift * 6);
                const y = across + Math.sin(a) * (4 + lift * 7);
                const opacity = foam * lift * smooth(0, 4, i) * (1 - smooth(19, 25, i));
                p.line(x - 2, y, x + 1, y, blue[2], opacity * .62);
                p.line(x - .5, y, x + .7, y, blue[7], opacity);
            }
        }
    }
    for (const spray of largeWaveSpray) {
        const age = t - spray.delay;
        if (age < 0 || age > .21) continue;
        const start = clamp(spray.delay / LARGE_WAVE_TRAVEL);
        const edge = LARGE_WAVE_DEPTH * (start * (1.30 - .30 * start) - .5);
        const x = edge + spray.vx * age, y = spray.across + spray.vy * age;
        const fade = smooth(0, .025, age) * (1 - smooth(.07, .21, age));
        p.disc(x, y, spray.size, blue[4], fade * .76);
        p.dot(x + 1, y - .5, blue[7], fade);
    }
}

// Upright breaker at the moving wave front. The blue lip curls over a darker pocket.
function undertowBreaker(p, t) {
    const bank = smooth(0, .12, t) * (1 - smooth(.18, .32, t));
    const fade = 1 - smooth(.24, .46, t);
    if (fade <= 0) return;
    if (bank > .02) {
        for (let i = 0; i < 31; i++) {
            const u = i / 30;
            const x = -12 + 26 * u + 2 * Math.sin(u * 4 + t * 13);
            const y = -bank * (22 * Math.sin(u * 2.5) + 9 * u - 14 * u ** 4);
            const body = (5.8 - 4.4 * u) * (.55 + .45 * bank);
            const light = bank * fade;
            p.disc(x, y + 2, body + 1.7, blue[1], light * .57);
            p.disc(x, y, body + .7, blue[3], light * .88);
            p.disc(x + .8, y - body * .55, Math.max(1, body * .59), blue[5], light);
            if (i > 9 && (i + Math.floor(t * 36)) % 7 < 5) {
                p.disc(x + 1.4, y - body * .86, 1 + .73 * bank, blue[7], light);
                p.dot(x - .8, y + 2, blue[2], light);
            }
        }
    }
    for (let i = 0; i < 17; i++) {
        const age = t - .070 - (i % 7) * .012;
        if (age <= 0 || age >= .30) continue;
        const side = i % 4 - 1.5;
        const x = 4 + age * (30 + i % 4 * 13) + Math.cos(i * 2.39) * (2 + i % 6);
        const y = -13 - age * (41 + i % 6 * 13) + (145 + i % 3 * 24) * age * age + side * 6;
        const opacity = fade * smooth(0, .05, age) * (1 - smooth(.12, .30, age));
        p.disc(x, y + 1, i % 5 === 0 ? 2 : 1, blue[4], opacity);
        p.dot(x, y - 1, blue[7], opacity);
    }
}

function earthImpact(p, t) {
    const fade = 1 - smooth(.29, .61, t);
    if (fade <= 0) return;
    const flash = 1 - smooth(.035, .19, t);
    for (let y = -EARTH_RADIUS; y <= EARTH_RADIUS; y++) {
        for (let x = -EARTH_RADIUS; x <= EARTH_RADIUS; x++) {
            const distance = Math.hypot(x, y), grain = noise2(x * .20, y * .20, 85);
            if (distance > EARTH_RADIUS - 1.5 + grain * 2.5) continue;
            const depth = (1 - smooth(41, EARTH_RADIUS, distance)) * (.64 + grain * .36);
            const lift = smooth(distance * .0015 - .035, distance * .0015 + .055, t);
            p.blend(x, y, stone[grain > .56 ? 3 : 1], depth * lift * fade * (.50 + flash * .2));
        }
    }
    const impactRing = 7 + 47 * ease.outCubic(clamp(t / .245));
    const ringFade = 1 - smooth(.15, .32, t);
    band(p, 0, 0, impactRing, 1, 5 - t * 7, ringFade, [stone[1], stone[3], stone[5], stone[7]]);
    band(p, 0, 0, impactRing, 1, 1.6, ringFade, [stone[4], fire[5], fire[7], fire[8]]);
    p.ellipse(0, 0, 16, 11, fire[7], flash * .55);
    sparkle(p, 0, 0, 14 * flash, fire[6], fire[8], flash);
    for (const points of quakeFaults) {
        for (let i = 1; i < points.length; i++) {
            const [x, y] = points[i - 1], [toX, toY] = points[i];
            const alpha = fade * smooth(i * .017 - .045, i * .017 + .03, t);
            for (let off = -2; off <= 2; off++)
                p.line(x, y + off, toX, toY + off, stone[off === 2 ? 3 : 0], alpha * .95);
            p.line(x, y, toX, toY, flash > .32 ? fire[6] : stone[3], alpha * .95);
        }
    }
    for (const [i, spike] of spikes.entries()) {
        const age = t - spike.offset;
        if (age < 0) continue;
        const rise = ease.outCubic(clamp((age + .014) / .10));
        const settle = smooth(.22, .58, age);
        const size = i % 3 === 0 ? 1.78 : 1.10;
        p.ellipse(spike.x, spike.y, 6 + 7 * Math.min(1, age * 4), 2.6 + age * 6, stone[2], .28 * fade);
        p.ellipse(spike.x + 2, spike.y - 1, 3 + age * 11, 2 + age * 4, stone[4], .30 * fade);
        drawSpike(p, spike.x + spike.lean * settle * .25, spike.y + 3 * settle,
            spike.h * size * rise * (1 - .65 * settle), spike.width * size * (.67 + .33 * rise),
            spike.lean * (1 + settle), spike.look, stone,
            { a: fade, clip: 1 - .36 * smooth(.25, .46, age), white: age < .022, floor: spike.y + 1 });
    }
    for (const [i, debris] of quakeDebris.entries()) {
        const age = t - i % 5 * .014;
        if (age < 0) continue;
        const spread = .17 + .83 * ease.outCubic(clamp(age / .48));
        const lift = Math.max(0, debris.rise * age - 172 * age * age);
        const x = debris.x * spread, y = debris.y * spread;
        if (i % 2 === 0) {
            const dust = smooth(.025, .095, age) * (1 - smooth(.25, .50, age));
            const size = 3 + 12 * age;
            p.disc(x - 2, y - lift * .22 + 1, size + 1, stone[2], dust * .37);
            p.disc(x + 1, y - lift * .22 - 1, size, stone[5], dust * .48);
        }
        drawRock(p, x, y - lift, debris.size * (1 - age * .85), age * debris.spin, debris.shape, stone, fade);
    }
    for (const chip of chips) {
        const age = t - chip.lag;
        if (age < 0) continue;
        const x = chip.x + chip.vx * age, y = chip.y + chip.vy * age;
        const lift = Math.max(0, chip.vz * age - 148 * age * age);
        drawRock(p, x, y - lift, chip.size * (1 - age), age * chip.vx * .6, chip.shape, stone, fade * (1 - .36 * age));
    }
}

function windBurst(p, t) {
    const fade = 1 - smooth(.39, WIND_DURATION, t);
    if (fade <= 0) return;
    for (let trail = 0; trail < 6; trail++) {
        const travel = clamp((t - trail * .012) / WIND_TRAVEL);
        const head = 5 + WIND_LENGTH * travel * (1.22 - .22 * travel);
        for (let i = 0; i < 80; i++) {
            const x = head - i * 1.2, tail = 1 - i / 80;
            if (x < 0 || x > WIND_LENGTH) continue;
            const y = (trail - 2.5) * WIND_WIDTH / 8 + Math.sin(i * .084 - t * 26 + trail * .9) * (2 + 3 * tail);
            const alpha = fade * tail * smooth(0, .055, t + .03 - trail * .012);
            p.blend(x, y + 2, air[0], alpha * .68);
            p.blend(x, y + 1, air[1], alpha * .92);
            p.blend(x, y, air[tail > .67 ? 5 : 3], alpha);
            if (trail % 2 === 0) p.blend(x, y - 1, air[4], alpha * .85);
        }
    }
}

// A travelling upright funnel, with the launch position and direction supplied by B4.
function windFunnel(p, time) {
    const t = time * .55 / WIND_DURATION;
    const fade = 1 - smooth(.29, .55, t), rise = ease.outCubic(clamp((t + .018) / .14));
    if (fade <= 0) return;
    const height = 46 * rise * (1 - .08 * smooth(.42, .55, t));
    const center = (u) => Math.sin(u * 4.5 - t * 12) * 4.2 * u + 5 * u * u;
    const radius = (u) => (3.2 + 19 * u ** 1.48) * rise;
    for (let y = -Math.ceil(height); y <= 0; y++) {
        const u = clamp(-y / height), cx = center(u), rx = radius(u);
        for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
            const d = Math.abs(x - cx) / rx;
            if (d > 1) continue;
            const stream = Math.sin((y + t * 63) * .61 + x * .16);
            p.blend(x, y, air[stream > .32 ? 3 : 0], fade * (1 - d * .52) * (stream > .32 ? .36 : .32));
        }
    }
    for (let ring = 0; ring < 15; ring++) {
        const u = (ring + .28) / 14.75, cx = center(u), rx = radius(u);
        const spin = t * (19 + ring * .24) + ring * 1.83;
        for (let step = 0; step <= 37; step++) {
            const k = step / 37, a = spin - k * 4.6;
            const x = cx + Math.cos(a) * rx;
            const y = -u * height + Math.sin(a) * rx * .27 - k * 1.7;
            const front = Math.sin(a) > 0;
            const opacity = fade * rise * (1 - k * .72) * (front ? .98 : .48);
            p.blend(x, y + 1, air[front ? 1 : 0], opacity);
            p.blend(x, y, air[front ? (k < .40 ? 5 : 3) : 2], opacity);
        }
    }
    const floor = (t * 3.7) % 1;
    band(p, 0, 1, 5 + floor * 9, .42, 1.6, fade * rise * (1 - floor), air.slice(1, 5),
        (angle) => Math.cos(angle + t * 23) > -.30);
    for (let i = 0; i < 13; i++) {
        const life = (t * 3.2 + i * .618) % 1, u = .12 + life * .78;
        const a = i * 3.1 + t * 29, r = radius(u) + 2 + i % 4;
        const x = center(u) + Math.cos(a) * r, y = -height * u + Math.sin(a) * r * .31;
        const a2 = fade * rise * Math.sin(life * Math.PI);
        p.dot(x, y, air[i % 3 === 0 ? 5 : 3], a2);
        if (i % 3 === 0) p.dot(x + 1, y - 1, air[1], a2 * .8);
    }
}

// A fuller silhouette for each of the three travelling typhoons, with a dark eye
// under the top lip and fast bright ribbons winding around the upright body.
function tripleWindFunnel(p, t) {
    const gather = smooth(0, .115, t);
    const fade = 1 - smooth(.61, .92, t);
    if (gather * fade < .01) return;
    const height = 45 * gather * (1 - .28 * smooth(.66, .92, t));
    const opacity = gather * fade;
    const center = u => Math.sin(u * 5.8 - t * 14) * 3.7 * u + u * 2;
    const width = u => (4 + 16 * u ** .85 + 3.3 * Math.sin(u * 5.2) ** 2) * gather;
    const leaf = hex("#b1a04d");

    for (let y = -Math.ceil(height); y < 1; y++) {
        const u = clamp(-y / height), cx = center(u), rx = width(u);
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
            const q = (x - cx) / rx, side = Math.abs(q);
            if (side > 1) continue;
            const phase = Math.sin(u * 37 - t * 31 + 2.3 * q + noise(y * .18 - t * 7, 61) * .7);
            const body = (1 - side * .46) * (.61 + phase * .19);
            p.blend(x, y, air[phase > .43 ? 3 : phase > -.26 ? 2 : 0], opacity * body);
            if (phase > .55 && side < .92) p.dot(x - .5, y, air[4], opacity * .63);
        }
    }

    const crown = center(1);
    p.ellipse(crown, -height + 1, width(1) * .88, 4.2 * gather, air[0], opacity * .56);
    p.ellipse(crown, -height, width(1) * .64, 2.6 * gather, air[1], opacity * .81);
    for (let bandIndex = 0; bandIndex < 7; bandIndex++) {
        for (let step = 0; step <= 47; step++) {
            const k = step / 47, u = .05 + .94 * (bandIndex + .26 + k * .83) / 7;
            const a = k * 5.25 + bandIndex * 1.89 - t * (23 + bandIndex * .3);
            const rx = width(u), x = center(u) + Math.cos(a) * rx;
            const y = -u * height + Math.sin(a) * rx * .30;
            const front = Math.sin(a) > 0;
            const light = opacity * Math.sin(k * Math.PI) * (front ? 1 : .52);
            p.line(x, y, x + .6, y + 2, air[front ? 2 : 0], light * .92);
            p.dot(x, y - .6, air[front ? 5 : 3], light);
            if (front && k > .36 && k < .73) p.dot(x, y - 1.6, air[4], light * .79);
        }
    }
    band(p, 0, 2, 9 + 4 * Math.sin(t * 27) ** 2, .42, 2.1, opacity * .8, air.slice(1, 6),
        angle => Math.sin(angle * 2 + t * 35) > -.46);
    for (let i = 0; i < 20; i++) {
        const life = (t * 3.6 + i * .618) % 1;
        const u = .06 + life * .97, a = i * 4.16 + t * 22;
        const r = width(Math.min(u, 1)) + 2 + i % 6;
        const x = center(u) + Math.cos(a) * r, y = -height * u + Math.sin(a) * r * .27;
        const alpha = opacity * Math.sin(life * Math.PI);
        if (i % 4 === 0) {
            p.line(x - 1, y + Math.sin(a), x + 1.5, y - Math.sin(a), leaf, alpha);
            p.dot(x, y - .7, air[4], alpha * .70);
        } else {
            p.dot(x, y, air[i % 3 === 0 ? 5 : 3], alpha);
        }
    }
}

function stoneImpact(p, age) {
    const fade = 1 - smooth(.21, .33, age);
    if (fade <= 0) return;
    const pebble = 1 - smooth(.012, .084, age);
    drawRock(p, 0, -2 - age * 28, 6 * pebble, age * 17, pebbleShape, slate, pebble, false);
    const hit = 1 - smooth(0, .085, age);
    if (hit > 0) sparkle(p, 0, 0, 9 * hit, stone[6], stone[7], hit);
    p.ellipse(2 + age * 15, 5, 5 + age * 26, 2.1 + age * 8, stone[4], fade * .56);
    for (const chip of pebbleChips) {
        const r = 3 + age * chip.speed, height = Math.max(0, chip.lift * age - 160 * age * age);
        const x = Math.cos(chip.angle) * r + age * 15, y = Math.sin(chip.angle) * r * .64 - height;
        drawRock(p, x, y, chip.size * (1 - .75 * age), age * (chip.speed - 15), chip.shape, slate, fade);
    }
}

// Burning hot spots follow the monster's feet, with a flare at the damage tick.
const burnSpots = [[-8, -4, 7], [8, -6, 8], [-5, -15, 5]];
function burningStatus(p, t) {
    const flare = 1 - smooth(.01, .24, t);
    for (const [i, [x, y, height]] of burnSpots.entries()) {
        const sway = Math.sin(t * TAU * 3 + i * 2.4), h = height * (.85 + .17 * sway + .46 * flare);
        const octave = (rate, seed) => Math.sin(t * TAU * Math.round(rate) + seed * .4) * .5;
        flameTongue(p, x, y, h, 1.45 + .35 * flare, sway * 1.7, octave, i * 17, hot, LAYERS);
        for (let j = 0; j < 3; j++) {
            const age = (t + j / 3 + i * .19) % 1;
            const sway = Math.sin(age * 7 + j + i);
            const alpha = Math.sin(age * Math.PI) * (.9 - .16 * j);
            const emberX = x + (2 + j) * sway - age * 3, emberY = y - 2 - age * (10 + j * 4);
            p.dot(emberX, emberY, fire[j === 0 ? 7 : 4], alpha);
        }
    }
}

// Stunned's tilted orbit at monster scale. Keep the stars readable over the sand.
const stunColors = fit(["#5a361e", "#94601f", "#e59c28", "#ffd552", "#fff099", "#fff7cd", "#ffffff"], 7);
const stunStar = starShape(.48);
function stunnedStatus(p, t) {
    const alpha = smooth(-.02, .045, t) * (1 - smooth(.65, .80, t));
    if (alpha <= 0) return;
    for (const offset of [0, 1, 2]) {
        const angle = TAU * (t / .52 + offset / 3), depth = (Math.sin(angle) + 1) / 2;
        for (let trail = 1; trail <= 6; trail++) {
            const a = angle - trail * .15;
            p.dot(Math.cos(a) * 12, Math.sin(a) * 3.8, stunColors[trail < 3 ? 5 : 3], alpha * (1 - trail / 7) * .85);
        }
        const size = 2.2 + depth * 1.5;
        icon(p, Math.cos(angle) * 12, Math.sin(angle) * 3.8, Math.ceil(size + 1),
            shaped(stunStar, size, angle * .46), stunColors, alpha * (.73 + depth * .27));
    }
}

async function bake(name, size, origin, seconds, draw, loop = false) {
    const meta = { size, origin, duration: seconds, fps: 30, loop };
    const { w, h, frames } = renderFrames({ meta, mod: { meta, draw } }, { fps: 30, bg: "none", actor: false });
    const columns = Math.min(8, frames.length), rows = Math.ceil(frames.length / columns);
    const atlas = new Uint8Array(w * columns * h * rows * 4);
    const visible = [];
    let firstEdge = null;
    for (const [i, { clear }] of frames.entries()) {
        let pixels = 0;
        for (let j = 3; j < clear.length; j += 4) {
            if (clear[j] < 12) clear[j] = 0;
            else {
                pixels++;
                const pixel = (j - 3) / 4, x = pixel % w, y = Math.floor(pixel / w);
                if (firstEdge === null && clear[j] >= 24 && (x === 0 || x === w - 1 || y === 0 || y === h - 1))
                    firstEdge = `${x - origin[0]},${y - origin[1]} in frame ${i}`;
            }
        }
        visible.push(pixels);
        for (let y = 0; y < h; y++) {
            const index = ((Math.floor(i / columns) * h + y) * w * columns + (i % columns) * w) * 4;
            atlas.set(clear.subarray(y * w * 4, (y + 1) * w * 4), index);
        }
    }
    if (Math.max(...visible) < 20 || (!loop && visible.at(-1) !== 0) || (loop && Math.min(...visible) < 20))
        throw new Error(`${name} has insufficient visible content or an unfinished last frame: ${visible.at(-1)}`);
    if (firstEdge !== null) throw new Error(`${name} touches its frame edge at ${firstEdge}`);
    await writeFile(join(output, `${name}.png`), encodePNG(w * columns, h * rows, atlas));
    await writeFile(join(output, `${name}-frames.txt`), `${w} ${h} ${columns} ${frames.length} ${origin.join(" ")}\n`);
    console.log(`${name}: ${frames.length} frames, ${w}×${h}, ${Math.max(...visible)} peak visible pixels`);
}

const bark = fit(["#464023", "#655027", "#92723a", "#b79246", "#eac074", "#ffe296", "#fff5ba"], 7);
const roots = fit(["#51302b", "#764533", "#9f633d", "#bb7e49", "#d49958", "#edb870", "#ffd38b", "#ffe4aa"], 8);
const rootLook = spikeLook(new Rng(138));

const mossGuard = fit(["#34402b", "#506744", "#879453", "#c2cf79", "#eef2ae", "#fff8dc"], 6);
// The contact point is on the leading edge of the wooden shield. The two strips
// sit on its mossy upper lip and outer grain, leaving the mushroom pattern exposed.
const shieldRim = [[-26, -7], [-23, -11], [-17, -13], [-12, -13], [-9, -11],
    [-5, -12], [-2, -10], [0, -7], [0, 0], [-1, 6], [-3, 11], [-7, 14]];

function monsterGuard(p, t) {
    const fade = smooth(0, .07, t) * (1 - smooth(1.33, 1.5, t));
    if (fade <= 0) return;
    const trace = ease.outCubic(clamp(t / .25)) * (shieldRim.length - 1);
    const sweep = (t % .57) / .57 * (shieldRim.length + 2) - 1;
    const wake = 1 - smooth(.11, .34, t);
    for (let i = 0; i + 1 < shieldRim.length; i++) {
        const fraction = clamp(trace - i);
        if (fraction <= 0) break;
        const [x, y] = shieldRim[i], [nx, ny] = shieldRim[i + 1];
        const endX = x + (nx - x) * fraction, endY = y + (ny - y) * fraction;
        const glint = Math.max(wake, 1 - smooth(0, 2.7, Math.abs(sweep - i)));
        p.line(x - 1, y + 1, endX - 1, endY + 1, mossGuard[1], fade * .48);
        p.line(x, y, endX, endY, mossGuard[glint > .57 ? 5 : i <= 5 ? 3 : 2], (.60 + .35 * glint) * fade);
    }
    const dust = smooth(0, .05, t) * (1 - smooth(.12, .30, t));
    for (let i = 0; i < 5; i++) {
        const x = -14 + (i - 2) * (6 + t * 26), y = 16 - Math.max(0, (32 + i * 8) * t - 142 * t * t);
        p.ellipse(x, y, 2 + t * 10, 1 + t * 3, bark[2 + i % 2], dust * .55);
    }
}

// Parry's brief core and fan of sparks, adapted to a wooden shield and a daylight arena.
function monsterGuardBlock(p, t) {
    const flash = 1 - smooth(.015, .13, t);
    const recoil = ease.outCubic(clamp(t / .23));
    const residue = 1 - smooth(.10, .36, t);
    if (residue <= 0) return;
    if (flash > 0) {
        p.line(-1, -11, 0, 11, mossGuard[3], flash * .62);
        p.line(0, -6, 1, 7, mossGuard[5], flash);
        sparkle(p, 1, 0, 5 + .8 * recoil, mossGuard[5], mossGuard[3], flash);
    }
    // The rebound opens toward the attacker, leaving the actor's silhouette readable.
    const start = .10 + t * .8;
    for (const side of [-1, 1]) {
        for (let angle = start; angle < 1.18; angle += .035) {
            if (t > .11 && angle > .62 && angle < .85) continue;
            const x = (1 + recoil * 16) * Math.cos(angle);
            const y = side * (10 + recoil * 11) * Math.sin(angle);
            p.dot(x, y + 1, mossGuard[1], residue * .69);
            p.dot(x + 1, y, mossGuard[t < .085 ? 5 : 3], residue);
        }
    }
    for (let i = 0; i < 12; i++) {
        const angle = (i - 5.5) * .24, travel = 6 + (14 + (i * 17 % 19)) * recoil;
        const x = Math.cos(angle) * travel, y = Math.sin(angle) * travel + 94 * t * t;
        const alpha = (1 - smooth(.13 + (i % 3) * .025, .36, t)) * .88;
        if (i % 4 === 0) drawRock(p, x, y, 2.3, t * (i + 2), pebbleShape, bark, alpha);
        else {
            const length = (1 - recoil) * 5;
            p.line(x - Math.cos(angle) * length, y - Math.sin(angle) * length, x, y, mossGuard[i % 3 + 3], alpha);
        }
    }
}

// Quake's dust and shards stay below the monster silhouettes while the impact ring expands.
function monsterQuake(p, t) {
    const fade = 1 - smooth(.20, .64, t);
    if (fade <= 0) return;
    const reach = 6 + 44 * ease.outCubic(clamp((t + .035) / .30));
    band(p, 0, 0, reach, 1, 2.2 + 3.0 * (1 - smooth(0, .26, t)), fade, roots.slice(2),
        (angle) => t < .12 || Math.cos(angle * 7 + t * 10) > -.42, t < .09);
    if (t > .08) band(p, 0, 0, reach * .79, 1, 1.6, fade * .54, bark.slice(2, 6));
    for (let i = 0; i < 19; i++) {
        const a = i * 2.4, r = reach * (.51 + i % 5 * .10);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        p.ellipse(x, y, 4 + t * 13, 2 + t * 6, roots[i % 3 + 1], fade * .40);
        const lift = Math.max(0, t * (43 + i % 4 * 17) - 182 * t * t);
        drawRock(p, x, y - lift, (2 + i % 4) * .70, t * (i % 6), pebbleShape, roots, fade);
    }
}

// Earth Spike's faceted painter gives these roots a woody ridge and a crooked tip.
function monsterRoot(p, t) {
    const rise = ease.outCubic(clamp((t + .025) / .11));
    const settle = smooth(.23, .54, t), fade = 1 - smooth(.29, .55, t);
    if (fade <= 0) return;
    p.ellipse(0, 1, 7 + t * 13, 3 + t * 5, roots[1], fade * .37);
    drawSpike(p, -4, 1, 16 * rise * (1 - .65 * settle), 8, -6, rootLook, roots, { a: fade, floor: 1 });
    drawSpike(p, 2, 1, 29 * rise * (1 - .65 * settle), 11, 7, rootLook, roots, { a: fade, floor: 1 });
    for (let i = 0; i < 7; i++) {
        const x = (i - 3) * (2.5 + t * 5), y = -Math.max(0, t * (51 + i * 6) - 170 * t * t);
        p.dot(x, y, bark[3 + i % 4], fade);
    }
}

await mkdir(output, { recursive: true });
function fireWaveCrest(p, t) {
    const lifetime = 1 - smooth(.115, .355, t);
    if (lifetime <= 0) return;
    const lift = ease.outCubic(clamp(t / .055));
    const sparkLife = clamp(t / .30);
    const jitter = (rate, seed, row = 0) => noise(t * rate + row, seed);
    const body = (.72 + lift * .28) * lifetime;
    p.ellipse(0, 2, 17, 5, fire[0], lifetime * .88);
    p.ellipse(-1, 0, 14, 4, fire[4], lifetime);
    for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 4;
        const height = (34 - Math.abs(i - 3) * 5 + 3 * Math.sin(i * 2 + t * 23)) * body;
        flameTongue(p, x, i % 2, height, (4.1 - Math.abs(i - 3) * .4) * lifetime, 4.5 - i * 1.35,
            jitter, i * 21 + 203, hot, LAYERS, .93, 3);
    }
    for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * (1.5 + sparkLife * 3.4);
        const y = -6 - sparkLife * (27 + i % 4 * 8) - (i % 3) * 7 + sparkLife * sparkLife * 11;
        p.line(x, y, x - Math.sign(x) * 2, y + 3, fire[i % 3 === 0 ? 7 : 5], lifetime * .9);
    }
}

// Each ground segment has a curved leading lip and a broad, fast-cooling wake.
function fireWaveTrail(p, t) {
    const fade = 1 - smooth(.15, .355, t);
    if (fade <= 0) return;
    const front = 8 + 12 * ease.outCubic(clamp(t / .17));
    const heat = 1 - smooth(.075, .245, t);
    for (let y = -26; y <= 26; y++) {
        const edge = Math.abs(y) / 26;
        const grain = noise(y * .48 - t * 12, 53);
        const lip = front - 13 * edge * edge + grain * 2;
        const side = 1 - smooth(.80, 1.01, edge);
        for (let x = -21; x <= lip + 1; x++) {
            const behind = lip - x;
            const texture = noise2(x * .30 - t * 18, y * .36, 41);
            if (behind < 0 || (behind > 7 && texture < -.53)) continue;
            const hotRim = behind < 3.8 + texture * 2;
            const opacity = fade * side * (hotRim ? 1 : .92 * (1 - smooth(6, 42, behind)));
            const tier = hotRim ? (heat > .38 ? 7 : 5) : behind < 13 ? (texture > .24 ? 6 : 4) : (texture > .18 ? 3 : 1);
            p.blend(x, y, fire[tier], opacity);
        }
    }
}

await bake("fire-wave-crest", [68, 74], [34, 63], .36, fireWaveCrest);
await bake("fire-wave-trail", [58, 64], [29, 32], .36, fireWaveTrail);
// Meteor: the hot face leads and the expanding puffs cool from gold to soot.
function meteorFlight(p, t) {
    for (let i = 7; i >= 0; i--) {
        const x = -6 - i * 5;
        const y = Math.sin(i * .92 - t * 18) * (1.1 + i * .37);
        const r = (4.8 - i * .48) * (.86 + noise(t * 15, 171 + i) * .31);
        const opacity = 1 - i * .11;
        p.disc(x, y, r + .8, fire[i > 4 ? 0 : 2], opacity);
        p.disc(x + .5, y - .5, Math.max(.8, r - .6), fire[i > 4 ? 1 : i > 2 ? 3 : 5], opacity);
        if (i < 4) p.dot(x + 1, y - 1, fire[6], opacity);
        p.dot(x - 1, y + (i % 2 ? -1 : 1) * (r + 2), fire[4], opacity * .72);
    }
    p.ellipse(-2, 0, 7, 6, fire[0]);
    p.ellipse(-1, 0, 6, 5, fire[3]);
    p.ellipse(1, -.7, 4.7, 4.4, fire[6]);
    p.ellipse(2, -1, 2.7, 2.6, fire[8]);
    p.line(-6, 1, -4, -1, fire[7]);
    p.dot(-3, 2, fire[5]);
}

const debris = Array.from({length: 17}, (_, i) => {
    const rand = new Rng(3841 + i * 239);
    const angle = i * 2.39996 + rand.range(-.3, .3);
    return { vx: Math.cos(angle) * rand.range(45, 106), vy: Math.sin(angle) * rand.range(26, 62),
        lift: rand.range(42, 116), r: rand.range(1, 2.2) };
});
const smoke = hex("#613a32");

function meteorImpact(p, t) {
    const fade = 1 - smooth(.12, .31, t);
    if (fade <= 0) return;
    const flash = 1 - smooth(.026, .13, t);
    const r = 4 + 14 * ease.outCubic(clamp(t / .16));
    p.ellipse(0, 0, r, r, fire[0], fade * .55);
    band(p, 0, 0, r, 1, 2, fade, [fire[1], fire[3], fire[6]]);
    for (let i = 0; i < debris.length; i++) {
        const d = debris[i], x = d.vx * t, y = d.vy * t - Math.max(0, d.lift * t - 280 * t * t);
        if (i < 9) {
            const size = (1 + 12 * t) * (.65 + d.r * .23);
            p.disc(x * .71, y * .83, size, smoke, fade * (1 - flash) * .42);
        }
        p.line(x - d.vx * .026, y + 3, x, y, fire[flash > .4 ? 7 : 4], fade * .88);
        if (i % 2 === 0) p.disc(x, y, d.r, fire[0], fade);
        p.dot(x, y - 1, fire[flash > .25 ? 8 : 5], fade);
    }
    for (let i = 0; i < 7; i++) {
        const spread = Math.sin(i * 2.39996), lift = 6 + i % 3 * 4;
        const x = spread * (4 + ease.outCubic(clamp(t / .21)) * 11);
        const y = -3 - 61 * t + 5 * spread;
        p.disc(x, y, (2 + 5 * flash + lift * .19) * fade, fire[i % 2 ? 3 : 4], fade);
        p.disc(x - .5, y - 1, (2.3 + 4 * flash) * fade, fire[i % 3 ? 5 : 7], fade);
    }
    if (flash > 0) {
        p.ellipse(0, -1, 7 + 4 * flash, 4 + 2 * flash, fire[6], flash);
        sparkle(p, 0, -3, 13 * flash, fire[7], fire[8], flash);
    }
}

// Flame Pillar: white-hot strands run up a darker column and split at the crown.
function pillarIgnition(p, t) {
    const fade = 1 - smooth(.14, .53, t);
    if (fade <= 0) return;
    const reach = 6 + 41 * ease.outCubic(clamp(t / .21));
    const heat = 1 - smooth(.04, .22, t);
    const fall = 1 - smooth(.16, .37, t);
    const rise = ease.outCubic(clamp((t + .009) / .093));
    const h = 51 * rise * fall, width = 9 * (.64 + .36 * rise) * fall;
    p.ellipse(0, 0, reach - 2, reach - 2, fire[4], heat * .16);
    band(p, 0, 0, reach - 1, 1, 3.6, fade * .84, [fire[1], fire[3], fire[5], fire[7]],
        angle => t < .13 || Math.sin(angle * 9 + t * 3) > -.81);
    for (let i = 0; i < 7; i++) {
        const angle = i * 2.39996, x = Math.cos(angle), y = Math.sin(angle);
        const r = reach * (.52 + .32 * noise(i, 450));
        p.line(x * 3, y * 3, x * r * .57 + 3 * y, y * r * .57 - 3 * x, fire[2], heat);
        p.line(x * r * .57 + 3 * y, y * r * .57 - 3 * x, x * r, y * r, fire[3], heat * .7);
    }
    for (let i = 0; i < debris.length; i++) {
        const d = debris[i], lift = (90 + i % 5 * 37) * t - 160 * t * t;
        const x = d.vx * t * .72, y = d.vy * t * .32 - lift;
        p.line(x - d.vx * .02, y + 2 + fall * 3, x, y, fire[i % 3 ? 5 : 7], fade);
    }
    if (h < 1) return;
    const jitter = (rate, seed, row = 0) => noise(t * rate + row, seed);
    for (let i = 0; i < 4; i++)
        flameTongue(p, (i - 1.5) * width * .52, -h + 8, (10 + i % 3 * 5) * fall,
            (2.7 + (i % 2) * .6) * fall, (i - 1.5) * 4.5, jitter, 55 + i * 15, hot, LAYERS, fall, 2);
    p.ellipse(0, -1, width * 2.3, 5.8, fire[2], fall * .9);
    p.ellipse(0, -2, width * 1.5, 4.2, fire[6], fall);
    for (let y = 0; y >= -h; y--) {
        const v = -y / h, cx = noise(-y * .11 + t * 25, 133) * (1 + 5 * v) * fall;
        const w = width * (1 + .57 * (1 - smooth(.02, .27, v)) - .63 * smooth(.7, 1, v));
        for (let x = Math.floor(-w + cx - 3); x <= Math.ceil(w + cx + 3); x++) {
            const side = noise(y * .22 + t * 28, x > cx ? 611 : 763);
            const q = Math.abs(x - cx) / (w * (1 + .28 * side));
            if (q > 1.08) continue;
            const stream = Math.sin(y * .32 + t * 71 + x * 1.43);
            const color = q < .2 + .11 * stream && v < .86 ? 8 : q < .38 ? 7 : q < .59 ? 5 : q < .82 ? 3 : 1;
            p.blend(x, y, fire[color], Math.min(1, fall * 1.45));
        }
    }
}

await bake("pack-meteor-flight", [58, 26], [48, 13], .38, meteorFlight, true);
await bake("pack-fireball-impact", [86, 78], [43, 50], .34, meteorImpact);
await bake("fire-ring-ignition", [128, 158], [64, 98], .56, pillarIgnition);
await bake("fire-ground", [84, 120], [42, 77], FIRE_END, fireGround);
await bake("fire-front", [84, 76], [42, 34], FIRE_END, (p, t) => fireCurtain(p, t, true));
await bake("water-ground", [76, 114], [38, 57], 2, waterGround);
await bake("undertow-wave", [114, 150], [64, 75], .65, undertowWave);
await bake("undertow-breaker", [90, 79], [39, 61], .48, undertowBreaker);
await bake("water-crest", [78, 106], [34, 53], .73, waterCrest);
await bake("water-swell", [84, 63], [42, 42], .62, waterSplash);
await bake("quake-warning", [120, 120], [60, 60], .34, quakeWarning);
await bake("earth-impact", [172, 184], [86, 112], .61, earthImpact);
await bake("wind-burst", [152, 44], [3, 22], WIND_DURATION, windBurst);
await bake("wind-funnel", [76, 82], [38, 65], WIND_DURATION, windFunnel);
await bake("triple-wind-funnel", [84, 80], [42, 67], .96, tripleWindFunnel);
await bake("stone-impact", [70, 55], [40, 30], .36, stoneImpact);
await bake("burning-status", [42, 44], [21, 39], 1, burningStatus, true);
await bake("stunned-status", [40, 22], [20, 11], .8, stunnedStatus);
await bake("bark-guard", [84, 56], [49, 27], 1.5, monsterGuard);
await bake("bark-guard-block", [86, 82], [26, 40], .36, monsterGuardBlock);
await bake("root-king-quake", [144, 144], [72, 72], .64, monsterQuake);
await bake("root-king-spike", [52, 56], [26, 42], .55, monsterRoot);
