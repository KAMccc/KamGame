// Node 18+. Pass the local checkout of PixelFX and, optionally, an output folder.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [checkout, destination] = process.argv.slice(2);
if (!checkout) throw new Error("Provide the PixelFX checkout.");
const revision = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (revision !== "5294518ce7c72e48b6100a744596e0acf57f2826")
    throw new Error(`Expected PixelFX 5294518, found ${revision}.`);
const output = destination ?? fileURLToPath(new URL("../Assets/Resources/BattleArt/PixelFx/B4/", import.meta.url));
const fromCheckout = (path) => import(pathToFileURL(resolve(checkout, path)).href);
const { loadEffect, renderFrames } = await fromCheckout("tools/lib/fxlib.mjs");
const { encodePNG } = await fromCheckout("tools/lib/png.mjs");
const { band, ease, fit, hex, sparkle, smooth } = await fromCheckout("src/core/index.js");
const { plus } = await fromCheckout("src/fx/holy/_lib.js");

const amber = ["#63352b", "#a3532b", "#de873b", "#efad4e", "#ffd775", "#fff1ae", "#fff9dc", "#ffffff"];
const mint = ["#164b49", "#217165", "#398772", "#56a887", "#7cce99", "#a3ecc1", "#e0ffda", "#ffffff"];
const teal = ["#244b5b", "#335e70", "#307487", "#45a3ac", "#75dce0", "#a9f4eb", "#e5fff7", "#ffffff"];
const violet = ["#38265a", "#614184", "#8057ab", "#9a69c7", "#bf8ee6", "#e0b7ff", "#f8dcff", "#ffffff"];
const jade = ["#183436", "#26605c", "#397c70", "#51aa99", "#a0e6c9", "#d5ffe8", "#ffffff"];

function sequence(first, last, step = 1) {
    return Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, i) => first + i * step);
}

async function bake(name, effect, frames, options = {}, offset = [0, 0]) {
    const { w, h, frames: rendered } = renderFrames(effect, { fps: 30, bg: "none", actor: false, options });
    const px = effect.meta.origin[0] + offset[0], py = effect.meta.origin[1] + offset[1];
    const chosen = frames.map((i) => rendered[i].clear);
    let left = px, right = px + 1, top = py, bottom = py + 1;
    for (const frame of chosen) {
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const index = (y * w + x) * 4 + 3;
                if (frame[index] < 16) {
                    frame[index] = 0;
                    continue;
                }
                left = Math.min(left, x); right = Math.max(right, x + 1);
                top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
            }
        }
    }
    const width = right - left, height = bottom - top;
    if (width === 1 && height === 1) throw new Error(`No visible effect pixels for ${name}.`);
    const columns = Math.min(6, chosen.length), rows = Math.ceil(chosen.length / columns);
    const atlas = new Uint8Array(width * columns * height * rows * 4);
    for (const [i, frame] of chosen.entries()) {
        for (let y = 0; y < height; y++) {
            const src = ((top + y) * w + left) * 4;
            const dst = ((Math.floor(i / columns) * height + y) * width * columns + i % columns * width) * 4;
            atlas.set(frame.subarray(src, src + width * 4), dst);
        }
    }
    await writeFile(join(output, name + ".png"), encodePNG(width * columns, height * rows, atlas));
    await writeFile(join(output, name + "-frames.txt"), [width, height, columns, chosen.length, px - left, py - top].join(" ") + "\n");
    console.log(`${name}: ${chosen.length} frames, ${width}x${height}`);
}

await mkdir(output, { recursive: true });

const firework = await loadEffect("explosions/firework-burst");
await bake("victory-firework-gold", firework, sequence(0, 96, 3), { palette: amber, seed: 12, light: 0.50 });
await bake("victory-firework-mint", firework, sequence(0, 96, 3), { palette: mint, seed: 17, light: 0.50 });
const confetti = await loadEffect("ui/confetti");
await bake("victory-confetti", confetti, sequence(0, 99, 3), {
    palette: ["#cf5144", "#ed8e30", "#f7ce55", "#89b858", "#48a694", "#5c9fde", "#a472c7"],
    seed: 11,
    light: 0.35,
});

// The plaque and icon are from the town HUD. Bake the fitted track and two
// fill strips. Unity clips the two fills to the real health and damage trail.
const trackWidth = 94, trackHeight = 9;
const hud = new Uint8Array(trackWidth * trackHeight * 3 * 4);
const trackRows = [0x86522d, 0xa46a39, 0xc58d52, 0xc89257, 0xc89257, 0xc48a4e, 0xba7f44, 0xaa6d3a, 0x86522d];
const healthRows = [0xa3552c, 0xffcc79, 0xffb653, 0xf49b3e, 0xec8c33, 0xe1802c, 0xd77529, 0xbd6025, 0xa3552c];
const lostRows = [0xa3552c, 0xfff2ce, 0xffe2aa, 0xffda98, 0xffd28b, 0xf9c97d, 0xf4bc70, 0xdd9b51, 0xa3552c];
const dividers = new Set([1, 2, 3, 4].map((i) => Math.round(i * trackWidth / 5)));
for (const [strip, rows] of [trackRows, healthRows, lostRows].entries()) {
    for (const [y, rgb] of rows.entries()) {
        for (let x = 0; x < trackWidth; x++) {
            const color = dividers.has(x) && y > 0 && y < trackHeight - 1 ? 0xb06b39 : rgb;
            hud.set([color >> 16, (color >> 8) & 255, color & 255, 255],
                (((strip * trackHeight + y) * trackWidth) + x) * 4);
        }
    }
}
await writeFile(join(output, "beacon-health.png"), encodePNG(trackWidth, trackHeight * 3, hud));

const hit = await loadEffect("impacts/hit-spark");
for (const [name, palette] of [["blade-contact", amber], ["wind-contact", teal], ["violet-contact", violet]])
    await bake(name, hit, [0, 1, 2, 3, 5, 7, 10, 14, 15], { palette, height: 20, aim: 0, light: 0.38 }, [0, -20]);

const bolt = await loadEffect("projectiles/arrow");
await bake("bow-arrow", bolt, sequence(0, 16, 2), {
    wind: "#fff1b9", palette: ["#485239", "#758054", "#e1c590", "#fff0c7"], light: 0.28,
});
// The original one-pixel air streaks are hard to read at B4's battle scale.
// Carry two short eddies around the source arrow's wooden shaft and steel tip.
const gale = {
    meta: bolt.meta,
    draw(p, time, options) {
        const wake = fit(teal, 8), phase = time / bolt.meta.duration * Math.PI * 2;
        for (const side of [-1, 1]) {
            for (let i = 0; i < 48; i++) {
                const t = i / 48, color = t < 0.38 ? wake[7] : wake[5];
                const x = -5 - i - (side === 1 ? 6 : 0);
                const swirl = Math.sin(t * Math.PI) * (3 + Math.sin(phase - t * 5 + side) * 1.8);
                const y = side * (3 + swirl + t * 4);
                const opacity = smooth(0, 0.12, t) * (1 - smooth(0.48, 0.98, t));
                p.dot(x, y + side, wake[3], opacity * 0.8);
                p.dot(x, y, color, opacity);
                if (t < 0.52) p.dot(x, y - side, wake[6], opacity * 0.8);
            }
        }
        bolt.mod.draw(p, time, options);
    },
};
await bake("wind-arrow", { meta: gale.meta, mod: gale }, sequence(0, 17), {
    wind: "#b5fff2", palette: ["#244f4f", "#499b8c", "#9edbb3", "#e1ffe1"], light: 0.45,
});
const sunburst = await loadEffect("holy/sunburst");
await bake("gold-glint", sunburst, sequence(0, 112, 8), { palette: amber, rays: 3, light: 0.65 });
await bake("heal-seed", sunburst, sequence(0, 112, 8), { palette: mint, rays: 2, seed: 9, light: 0.65 });
const ward = await loadEffect("impacts/shield-block");
// Pin the visible dome at the raised shield's rim, above the source actor's feet.
await bake("guard-ripple", ward, sequence(0, 30, 2), { palette: teal, sparks: teal.slice(4), light: 0.35 }, [21, -21]);
const blunt = await loadEffect("impacts/blunt-hit");
await bake("fox-shield-thump", blunt, sequence(0, 12), { light: 0.65 }, [0, -22]);
const parry = await loadEffect("impacts/parry");
await bake("fox-guard-parry", parry, sequence(0, 14), { palette: jade, light: 0.42, seed: 8 }, [0, -30]);

// These paths trace the metal rims in fox.png's AttackRelease and SkillHold cells.
// Author them in sprite pixels and keep the same foot pivot and scale in Unity.
const bashRim = [[86,54],[88,51],[94,49],[97,49],[102,51],[105,54],[105,65],[104,69],
    [100,73],[95,76],[91,73],[87,69]];
const guardRim = [[58,52],[61,48],[70,46],[76,47],[84,50],[85,54],[85,66],[83,73],
    [79,80],[73,85],[69,86],[65,83],[59,78],[57,74]];
function shieldRim(path, edge, glint, loop) {
    const edgeColor = hex(edge), glintColor = hex(glint);
    function draw(p, t) {
        const phase = loop ? t / 0.8 : t / 0.3;
        const fade = loop ? 1 : 1 - smooth(0.14, 1, phase);
        const sweep = phase * (path.length - 1);
        for (let k = 0; k < path.length - 1; k++) {
            const [x, y] = path[k], [nx, ny] = path[k + 1];
            p.line(x - 66, y - 88, nx - 66, ny - 88, edgeColor, .80 * fade);
            const distance = loop ? Math.min(Math.abs(sweep - k), Math.abs(sweep - k - (path.length - 1))) : Math.abs(sweep - k);
            const glow = (1 - smooth(0, 2.5, distance)) * fade;
            p.line(x - 66, y - 88, nx - 66, ny - 88, glintColor, glow);
        }
    }
    const meta = { size: [132, 94], origin: [66, 88], duration: loop ? .8 : .3, loop };
    return { meta, mod: { meta, draw } };
}
await bake("fox-bash-rim", shieldRim(bashRim, "#e7af65", "#fff7d6", false), sequence(0, 9));
await bake("fox-guard-rim", shieldRim(guardRim, "#64e1ad", "#e2ffef", true), sequence(0, 23));
const cleave = await loadEffect("melee/heavy-cleave");
await bake("cleave-sand", cleave, [8, 9, 10, 11, 12, 14, 16, 19, 22, 25, 28, 31, 36, 41, 46, 51, 56],
    { palette: amber, stone: "#c38c5e", light: 0.50 });

// B4 applies healing instantly on arrival; keep plus signs on healed recipients.
// The ground ring uses PixelFX's band on the same circular footprint as the battle model.
const healRange = {
    meta: { size: [82, 82], origin: [41, 41], duration: 0.7, loop: false, options: { palette: mint } },
    draw(p, t, o) {
        const colors = fit(o.palette, 8), radius = 5 + 30 * ease.outCubic(Math.min(1, t / 0.24));
        const opacity = 1 - smooth(0.21, 0.68, t);
        if (opacity <= 0) return;
        band(p, 0, 0, radius, 1, 2.5, opacity * 0.65, colors.slice(2, 6));
        band(p, 0, 0, radius - 2, 1, 1, opacity * 0.42, colors.slice(4, 8));
        for (let i = 0; i < 6; i++) {
            const angle = 0.3 + i * Math.PI / 3;
            sparkle(p, radius * Math.cos(angle), radius * Math.sin(angle), opacity * 1.9, colors[5], colors[7], 0.55 * opacity);
        }
    },
};
await bake("heal-range", { meta: healRange.meta, mod: healRange }, sequence(0, 21), { light: 0.35 });

const healMark = {
    meta: { size: [32, 40], origin: [16, 34], duration: 0.54, loop: false, options: { palette: mint } },
    draw(p, t, o) {
        const colors = fit(o.palette, 8), u = t / 0.54;
        const alpha = smooth(0, 0.15, u) * (1 - smooth(0.58, 0.98, u));
        plus(p, 0, -4 - 21 * ease.outCubic(u), 5, 2, colors, alpha);
    },
};
await bake("heal-mark", { meta: healMark.meta, mod: healMark }, sequence(0, 16));
