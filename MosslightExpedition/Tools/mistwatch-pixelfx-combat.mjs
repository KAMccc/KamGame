// Run with Node and the path to the pinned PixelFX checkout.
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const checkout = process.argv[2];
if (!checkout) throw new Error("Provide the path to the pixelfx checkout.");
const root = fileURLToPath(new URL("../", import.meta.url));
const output = join(root, "Assets/Resources/BattleArt/PixelFx/Combat");
const notices = join(root, "Assets/StreamingAssets/ThirdPartyNotices");
const fromCheckout = (path) => import(pathToFileURL(resolve(checkout, path)).href);
const revision = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (revision !== "5294518ce7c72e48b6100a744596e0acf57f2826")
    throw new Error(`Use PixelFX revision 5294518 for these frame selections. Found ${revision}.`);
const { loadEffect, renderFrames } = await fromCheckout("tools/lib/fxlib.mjs");
const { encodePNG } = await fromCheckout("tools/lib/png.mjs");
const { band, clamp, ease, fit, smooth } = await fromCheckout("src/core/index.js");

const copper = ["#2e241f", "#52382b", "#765334", "#9e7549", "#b98d59", "#cda870", "#ddbf8d"];
const olive = ["#28302b", "#43503d", "#646c50", "#8a9063", "#a5ad78", "#b9c08b", "#cbd09b"];
const clay = ["#32241e", "#4b3228", "#6d4631", "#895c3b", "#a6764e", "#bf9063", "#d1a978", "#e3c18b"];
const stone = ["#282927", "#413b31", "#5d5347", "#7c6d56", "#978266", "#b09a78", "#c6ae89", "#d9c49c"];
const green = ["#263a2c", "#384b36", "#4a6344", "#61794e", "#7e945f", "#98a971", "#b2c483", "#c8d497"];

// The first exported frame is already at contact. Coordinates are relative to each source pivot.
const melee = [
    { id: "melee/sword-slash", name: "guard-swing", frames: [3, 4, 5, 6, 7, 8],
        crop: [20, -42, 51, -9], anchor: [33, -27],
        options: { palette: copper, sparks: copper.slice(3) } },
    { id: "melee/thrust", name: "duelist-thrust", frames: [3, 4, 5, 6, 8, 10],
        crop: [53, -30, 89, -10], anchor: [68, -20],
        options: { palette: copper, sparks: copper.slice(3), reach: 60 } },
    { id: "melee/spear-sweep", name: "banner-sweep", frames: [5, 6, 7, 8, 10, 13],
        crop: [-33, -24, 71, 6], options: { palette: olive, sparks: olive.slice(3), stone: "#766750" } },
    { id: "melee/claw-swipe", name: "grub-claw", frames: [3, 4, 5, 6, 8, 10],
        options: { palette: clay, sparks: clay.slice(3, 7) } },
    { id: "melee/hammer-smash", name: "brute-smash", frames: [5, 6, 7, 8, 10, 13, 17],
        crop: [-5, -32, 57, 10], options: { palette: stone, stone: "#6d604e" } },
    { id: "melee/heavy-cleave", name: "warden-cleave", frames: [11, 12, 13, 14, 16, 19],
        crop: [0, -40, 65, 11], options: { palette: clay, stone: "#705340" } },
];

function materialPixels(frame, width, height, origin, { crop, palette }) {
    const ramp = palette.map((color) => {
        const n = Number.parseInt(color.slice(1), 16);
        return [n >> 16, (n >> 8) & 255, n & 255];
    });
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            let alpha = frame[i + 3];
            if (!alpha) continue;
            if (crop) {
                const dx = x - origin[0], dy = y - origin[1];
                const inset = Math.min(dx - crop[0], dy - crop[1], crop[2] - dx, crop[3] - dy);
                alpha *= clamp(inset / 3);
            }
            if (alpha < 68) {
                frame[i + 3] = 0;
                continue;
            }
            const luma = (frame[i] * 54 + frame[i + 1] * 183 + frame[i + 2] * 19) / 256;
            const [r, g, b] = ramp[Math.min(ramp.length - 1, Math.round(luma * (ramp.length - 1) / 232))];
            frame[i] = r;
            frame[i + 1] = g;
            frame[i + 2] = b;
            frame[i + 3] = alpha < 155 ? 130 : 255;
        }
    }
}

async function bake(fx, name, indexes, options, meleeEdit) {
    const { w, h, frames } = renderFrames(fx, { fps: 30, bg: "none", actor: false, options });
    const [ox, oy] = fx.meta.origin;
    const [dx, dy] = meleeEdit?.anchor ?? [0, 0];
    const px = ox + dx, py = oy + dy;
    const chosen = indexes.map((index) => {
        if (!frames[index]) throw new Error(`Missing frame ${index} for ${name}.`);
        const frame = frames[index].clear;
        if (meleeEdit) materialPixels(frame, w, h, fx.meta.origin, meleeEdit);
        return frame;
    });
    let left = px, top = py, right = px + 1, bottom = py + 1, visible = false;
    for (const frame of chosen) {
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const alpha = (y * w + x) * 4 + 3;
                if (frame[alpha] < 12) {
                    frame[alpha] = 0;
                    continue;
                }
                visible = true;
                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x + 1);
                bottom = Math.max(bottom, y + 1);
            }
        }
    }
    if (!visible) throw new Error(`No visible pixels in ${name}.`);
    const width = right - left, height = bottom - top;
    const columns = Math.min(4, chosen.length), rows = Math.ceil(chosen.length / columns);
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
    console.log(`${name}: ${chosen.length} frames, ${width}x${height}, pivot ${px - left},${py - top}`);
}

await mkdir(output, { recursive: true });
await mkdir(notices, { recursive: true });
for (const item of melee)
    await bake(await loadEffect(item.id), item.name, item.frames, { ...item.options, light: 0 },
        { ...item, palette: item.options.palette });

// Poisoned normally redraws the stock actor. Keep its foot-level pulse and sizzle
// in the atlas. Unity supplies the green wash on the actual healing recipient.
const poisoned = await loadEffect("status/poisoned");
const healMeta = { ...poisoned.meta, actor: false, loop: false, duration: 0.47 };
const healMod = {
    meta: healMeta,
    draw(p, time, options) {
        const colors = fit(options.palette, 8);
        const ring = clamp(time / 0.36);
        if (ring < 1) {
            const radius = 12 + 15 * ease.outCubic(ring);
            const opacity = (1 - ring) * 0.83;
            const ramp = [colors[3], colors[4], colors[5], colors[6]];
            band(p, 0, 0, radius, 0.18, 2, opacity * 0.64, ramp, (angle) => Math.sin(angle) < 0);
            band(p, 0, 0, radius, 0.18, 2, opacity, ramp, (angle) => Math.sin(angle) >= 0);
        }
        for (const [x, start] of [[-11, 0.02], [12, 0.08], [-15, 0.16], [7, 0.23]]) {
            const age = time - start;
            if (age < 0 || age > 0.24) continue;
            const progress = age / 0.24;
            const y = -4 - 24 * ease.outCubic(progress);
            const drift = x + 2 * Math.sin(progress * 4 + x);
            const fade = 1 - smooth(0.38, 1, progress);
            p.line(drift, y + 4, drift, y, colors[5], fade * 0.65);
            p.dot(drift, y, colors[7], fade);
        }
    },
};
await bake({ id: poisoned.id, meta: healMeta, mod: healMod }, "medicine-pulse", Array.from({ length: 15 }, (_, i) => i),
    { palette: green, light: 0 });

const sources = [...melee.map(({ id, name }) => `  ${name}: src/fx/${id}.js`),
    "  medicine-pulse: adapted from src/fx/status/poisoned.js"].join("\n");
await writeFile(join(notices, "pixelfx-combat.txt"),
    `PixelFX combat clips recolored and retimed for Mosslight Expedition.\n\nhttps://github.com/patch-gg/pixelfx/tree/${revision}\n\n${sources}\n\n${await readFile(join(checkout, "LICENSE"), "utf8")}`);
