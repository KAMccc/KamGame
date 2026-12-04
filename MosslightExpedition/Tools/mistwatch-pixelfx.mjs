// From this project, run: node Tools/mistwatch-pixelfx.mjs <pixelfx-checkout>
// Source revision and attribution are in Assets/StreamingAssets/ThirdPartyNotices/pixelfx.txt.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const checkout = process.argv[2];
if (!checkout) throw new Error("Provide the path to the pixelfx checkout.");
const revision = execFileSync("git", ["-C", checkout, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const { loadEffect, renderFrames } = await import(pathToFileURL(resolve(checkout, "tools/lib/fxlib.mjs")));
const { encodePNG } = await import(pathToFileURL(resolve(checkout, "tools/lib/png.mjs")));
const project = fileURLToPath(new URL("../", import.meta.url));
const output = join(project, "Assets/Resources/BattleArt/PixelFx");
const notices = join(project, "Assets/StreamingAssets/ThirdPartyNotices");
await mkdir(output, { recursive: true });
await mkdir(notices, { recursive: true });

const fire = ["#2b1f1a", "#512d24", "#88472d", "#af6135", "#d68b4c", "#e9ae66", "#efc183", "#ffdaa0", "#ffe8ba"];
const brass = ["#201916", "#533b2f", "#82532e", "#a87443", "#d79a55", "#eabb75", "#ffdf9b"];
const ward = ["#17292b", "#233f43", "#315b62", "#407880", "#67a6a7", "#8dc5c2", "#b8e3da", "#e5f9e9"];
const dirt = ["#222825", "#373c32", "#515744", "#676a54", "#89836a", "#a79b7a", "#c6b896"];
const steel = ["#232b30", "#35444c", "#55717a", "#789599", "#a2bcb5", "#d0dfcf", "#ebedcf"];
const moss = ["#202820", "#37462c", "#52653b", "#748248", "#93a057", "#afba74", "#d6dc9a", "#e7e7b6"];
const wounds = ["#32231e", "#4b302a", "#714737", "#93624b", "#b57e5d", "#cd9d7c", "#e3b894", "#f7d4a6"];
const clamp = (value) => Math.min(1, Math.max(0, value));

const clips = [
  { id: "fire/fireball", name: "ember-flight", frames: [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33],
    crop: [-51, -16, 18, 16], options: { palette: fire, light: 0.25, radius: 4 },
    opacity: (x) => clamp((x + 51) / 15) },
  { id: "fire/spirit-flame", name: "ember-contact", frames: [3, 8, 13, 17, 22, 30],
    crop: [-18, -48, 18, 7], options: { palette: fire, light: 0.08 },
    opacity: (x, y) => clamp((y + 48) / 9) },
  { id: "impacts/hit-spark", name: "guard-contact", frames: [0, 1, 2, 3, 4],
    pivot: [44, 44], crop: [-17, -17, 48, 19], options: { palette: brass, light: 0.12 } },
  { id: "impacts/heavy-landing", name: "tower-dust", frames: [3, 5, 7, 9, 12, 15, 19, 23],
    crop: [-54, -27, 54, 5], options: { palette: dirt, stone: "#5c5d4d", light: 0 },
    opacity: (x, y) => clamp((54 - Math.abs(x)) / 15) * clamp((-2 - y) / 6) },
  { id: "impacts/shield-block", name: "ward-block", frames: [0, 2, 4, 6, 9, 12],
    crop: [-4, -52, 55, 5], options: { palette: ward, sparks: ["#d5ceb0", "#aebca0", "#8ca39a", "#617e73"], light: 0.07 } },
  { id: "ice/ice-shatter", name: "ward-break", frames: [31, 33, 35, 38, 41, 44],
    pivot: [68, 76], crop: [-38, -38, 61, 25], options: { palette: ward, light: 0.08 } },
  { id: "melee/thrust", name: "blade-tip", frames: [1, 2, 3, 4, 5, 6],
    pivot: [69, 42], crop: [-28, -13, 14, 14], options: { palette: steel, reach: 26, light: 0.06 } },
  { id: "melee/spear-sweep", name: "banner-sweep", frames: [1, 2, 3, 4, 6, 8],
    pivot: [111, 62], crop: [-42, -19, 45, 20], options: { palette: moss, stone: "#60674e", light: 0.04 } },
  { id: "melee/claw-swipe", name: "enemy-claw", frames: [1, 2, 3, 4, 5, 7],
    pivot: [76, 64], crop: [-20, -25, 26, 22], options: { palette: wounds, light: 0.04 } },
  { id: "impacts/blunt-hit", name: "heavy-contact", frames: [0, 1, 2, 3, 4, 6],
    pivot: [64, 50], crop: [-25, -22, 25, 22], options: { palette: brass, warm: "#b38c66", dust: "#8d8065", light: 0.04 } },
  { id: "nature/acid-splash", name: "spore-contact", frames: [10, 12, 14, 16, 18, 20],
    crop: [-28, -24, 28, 8], options: { palette: moss, light: 0.09 } },
  { id: "holy/heal", name: "medicine-heal", frames: [4, 7, 10, 13, 16, 20, 23],
    crop: [-24, -49, 24, 5], options: { palette: ward, light: 0.06 } },
];

for (const clip of clips) {
  const effect = await loadEffect(clip.id);
  const render = renderFrames(effect, { fps: 30, bg: "none", actor: false, options: clip.options });
  const [left, top, right, bottom] = clip.crop;
  const [originX, originY] = clip.pivot ?? effect.meta.origin;
  const width = right - left;
  const height = bottom - top;
  const columns = Math.min(4, clip.frames.length);
  const atlasWidth = width * columns;
  const atlasHeight = height * Math.ceil(clip.frames.length / columns);
  const atlas = new Uint8Array(atlasWidth * atlasHeight * 4);

  clip.frames.forEach((frame, index) => {
    const pixels = render.frames[frame].clear;
    const tileX = index % columns * width;
    const tileY = Math.floor(index / columns) * height;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const sourceX = originX + left + x;
        const sourceY = originY + top + y;
        if (sourceX < 0 || sourceY < 0 || sourceX >= render.w || sourceY >= render.h) continue;
        const src = (sourceY * render.w + sourceX) * 4;
        const dst = ((tileY + y) * atlasWidth + tileX + x) * 4;
        const opacity = clip.opacity?.(left + x, top + y) ?? 1;
        atlas.set(pixels.subarray(src, src + 4), dst);
        atlas[dst + 3] = Math.round(atlas[dst + 3] * opacity);
      }
    }
  });
  const metadata = [width, height, columns, clip.frames.length, -left, -top].join(" ");
  await writeFile(join(output, `${clip.name}.png`), encodePNG(atlasWidth, atlasHeight, atlas));
  await writeFile(join(output, `${clip.name}-frames.txt`), metadata + "\n");
  console.log(`${clip.id} -> ${clip.name} (${clip.frames.length} frames, ${atlasWidth}x${atlasHeight})`);
}

const license = await readFile(resolve(checkout, "LICENSE"), "utf8");
const notice = await readFile(resolve(checkout, "NOTICE.md"), "utf8");
const sources = clips.map(({ id, name }) => `  ${name}: src/fx/${id}.js`).join("\n");
await writeFile(join(notices, "pixelfx.txt"), [
  "Mosslight Expedition uses recolored, cropped and resampled pixel effects from pixelfx.",
  `https://github.com/patch-gg/pixelfx/tree/${revision}`,
  sources, license.trim(), notice.trim(), "",
].join("\n\n"));
