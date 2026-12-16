#!/usr/bin/env node
// Generate the standalone launch page ("A 奶油棋盘") runtime layers from the
// archived handoff sources under docs/ui/launch-board/source/layers.
//
//   node tools/launch-ui-art.cjs
//
// What it does
//   - Validates the 7 archived source PNGs (SHA-256 + raw dimensions from the
//     handoff layout.json) and fails with a recovery hint if anything is missing.
//     It only reads docs/ui/launch-board/source/layers and never falls back to
//     preview/ or legacy directories.
//   - Compresses the 6 non-CADPA layers to 8-bit palette PNGs with pngquant 2.17
//     (q80-98 for board/title/gold/buttons, q65-90 for four-cats), keeping raw
//     pixel dimensions, transparent margins and alpha. Local pngquant lives at
//     experiments/asset-compression/tools/pngquant/pngquant/pngquant.exe; if it
//     is unavailable, or a layer fails / exceeds the launch budget, that layer
//     falls back to Pillow FASTOCTREE 256 colours + Floyd-Steinberg dithering.
//     Both paths are pinned below: repeated runs must be byte-identical, and the
//     per-layer compressor (plus any fallback reason) is recorded in the manifest.
//   - Copies layers/cadpa-8.png byte-for-byte as launch_cadpa8.png (no redraw,
//     recolour or lossy palette; SHA-256 must stay 9307e1ed...).
//   - Writes Cocos image metas (ver 1.0.27, image / sprite-frame, trimType none,
//     stable UUID 'mimi-launch-ui:' + runtime key) to assets/art/launch/.
//   - Writes tools/launch-ui-art.manifest.json with UUIDs, spriteFrame refs,
//     pixel/display sizes, source/output hashes, compressor/quality evidence,
//     CADPA expected check and font reference (the shared TTF UUID from
//     tools/maple-ui-art.manifest.json).
//
// The runtime PNGs under assets/art/launch are the files served by the browser
// preview and the source of truth for tools/optimize-art.cjs after a Cocos
// build (Cocos re-encodes PNGs, so the build native is rewritten to match).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR_REL = 'docs/ui/launch-board/source/layers';
const SOURCE_ARCHIVE_REL = 'docs/ui/launch-board/source';
const OUTPUT_DIR_REL = 'assets/art/launch';
const LAUNCH_DIR_META_REL = 'assets/art/launch.meta';
const OUTPUT_DIR = path.join(ROOT, OUTPUT_DIR_REL);
const SOURCE_DIR = path.join(ROOT, SOURCE_DIR_REL);
const MANIFEST_FILE = path.join(ROOT, 'tools', 'launch-ui-art.manifest.json');
const MAPLE_MANIFEST_FILE = path.join(ROOT, 'tools', 'maple-ui-art.manifest.json');
const FONT_REL = 'assets/art/maple/fonts/mimi-rounded-subset.ttf';
const FONT_META_REL = FONT_REL + '.meta';
const FONT_SOURCE_REL = 'assets-wechat/fonts/mimi-rounded-subset.ttf';
const FONT_FAMILY = 'MimiRoundedSubset';
const FONT_BUNDLE_FILE = 'fonts/mimi-rounded-subset.ttf';

const RECOVERY_HINT =
  'Restore the approved A 奶油棋盘 handoff sources into ' +
  SOURCE_DIR_REL +
  '/ first: board.png, title.png, four-cats.png, gold.png, button.png, button-down.png, cadpa-8.png, layout.json, text.json ' +
  '(still available under preview/launch-board-approved/layers/ on this machine; see docs/ui/launch-board/source/README.md). ' +
  'This tool never falls back to preview/ or legacy directories.';

// pngquant is the primary compressor. The local binary lives in the ignored
// experiments/ tree; on a clean checkout the script falls back to Pillow and
// records that in the manifest. The launch budget keeps the art subpackage's
// 7 new native images comfortably under the 12 MiB WeChat test gate
// (2026-12-16 baseline: art 10.56 MiB / 87 images).
const PNGQUANT_CANDIDATES = [
  process.env.MIMI_PNGQUANT,
  path.join(ROOT, 'experiments', 'asset-compression', 'tools', 'pngquant', 'pngquant', 'pngquant.exe'),
  'pngquant',
].filter(Boolean);
const PNGQUANT_TOTAL_BUDGET_BYTES = 1024 * 1024; // 1 MiB for the 6 compressed layers
const PNGQUANT_DEFAULT_QUALITY = '80-98';
const PNGQUANT_FOUR_CATS_QUALITY = '65-90';

// CADPA 8+ badge provenance: 游戏工委《网络游戏适龄提示》图解第 07 项, crop box (129,2233,91,117).
// The badge must stay byte-identical to the archived independent file.
const CADPA = {
  officialUrl: 'https://www.cgigc.com.cn/details.html?id=eaba10e1-0407-4afd-aeb5-9ca4d80338ad&tp=news',
  item: 'item 07',
  sourceDescription: 'Game Publishing Working Committee (cgigc.com.cn) age-rating illustration, item 07',
  cropRect: { x: 129, y: 2233, w: 91, h: 117 },
  expectedSha256: '9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631',
  referenceJpeg: 'cgigc-07.jpg',
  referenceJpegSha256: '8589116ca16d58d6eb3ca28229c0a1555a15b4e2f5173d0407149bec27c9ed2b',
};

// Logical design canvas (docs/ui/launch-board-handoff.md §3, 390x844 @3x).
// displayWidth/displayHeight are the un-trimmed logical rectangles from the
// archived layout.json; rawWidth/rawHeight are the source PNG pixels. Alpha
// margins are kept (meta trimType none), so display size never equals raw size.
//
// expectedOutput pins the reviewed bytes for both compressor paths:
//   pngquant -> primary (q80-98; four-cats q65-90), Pillow FASTOCTREE -> fallback.
const LAYERS = [
  {
    key: 'launch_board',
    source: 'board.png',
    rawWidth: 1170,
    rawHeight: 2532,
    displayWidth: 390,
    displayHeight: 844,
    sourceSha256: 'd8c306743b59e2b6a94f182f3cf5224774b250157da0c19171953c664e244f0a',
    compress: true,
    pngquantQuality: PNGQUANT_DEFAULT_QUALITY,
    pngquantBudgetBytes: 512 * 1024,
    expectedOutput: {
      pngquant: { bytes: 468262, sha256: '67094d2ea1045bc1dff804a427d85f2ec6ca6025d6a110726a5caa6d39591fab' },
      pillow: { bytes: 59552, sha256: '32953a09b4105873f589e7868a2deae214078513a9e6c07284d24712a9acdb37' },
    },
  },
  {
    key: 'launch_title',
    source: 'title.png',
    rawWidth: 1170,
    rawHeight: 672,
    displayWidth: 376,
    displayHeight: 215.95897,
    sourceSha256: '4adc159cfc2fd8653b0503b66978610c4d5e1d0be3753a34590aba7c3727f4d7',
    compress: true,
    pngquantQuality: PNGQUANT_DEFAULT_QUALITY,
    pngquantBudgetBytes: 120 * 1024,
    expectedOutput: {
      pngquant: { bytes: 92790, sha256: '7d0556f1e54b64d99fabdf3d71f435c238166d35e011a091cf189e5d4bb463b7' },
      pillow: { bytes: 74148, sha256: '3dd2dff6b56335b331d3b0f712ae8a7c0a33915ffaeec78e42f28c62f7aee1cb' },
    },
  },
  {
    key: 'launch_four_cats',
    source: 'four-cats.png',
    rawWidth: 1170,
    rawHeight: 864,
    displayWidth: 390,
    displayHeight: 288,
    sourceSha256: 'cbdf9bfbec99fbe5d31396e1cf93def69898d8d2bae34fd86f6b60021b5aabc5',
    compress: true,
    pngquantQuality: PNGQUANT_FOUR_CATS_QUALITY,
    pngquantBudgetBytes: 340 * 1024,
    expectedOutput: {
      pngquant: { bytes: 303228, sha256: '673fc4b4a109a349661825f53fc149da3e99c1fa6073ecbab7bb266860702797' },
      pillow: { bytes: 232255, sha256: '16cca8ef1bd5f02793878daf38a781d958e111390e5416bc6beeda5ccf2544c8' },
    },
  },
  {
    key: 'launch_gold',
    source: 'gold.png',
    rawWidth: 240,
    rawHeight: 240,
    displayWidth: 80,
    displayHeight: 80,
    sourceSha256: '57e49d3f553121df4cc1122ef76332e3f4c696452e400db8766d91b65f2703b5',
    compress: true,
    pngquantQuality: PNGQUANT_DEFAULT_QUALITY,
    pngquantBudgetBytes: 24 * 1024,
    expectedOutput: {
      pngquant: { bytes: 15112, sha256: '0247fda54800d68b894133552def5d8fe39a55a3d9314cd4002f5b53aa9ecf5e' },
      pillow: { bytes: 11381, sha256: '7c8eb4a8b214c9b3a548b2b77ce3a3794f9a7257b7b165fb3b60b78c2c96a8e3' },
    },
  },
  {
    key: 'launch_button',
    source: 'button.png',
    rawWidth: 960,
    rawHeight: 450,
    displayWidth: 310,
    displayHeight: 145.3125,
    sourceSha256: 'b63fc8e3a36e80735a4d41c14b40bae8a6542b62272241b22870ec25c0bdee56',
    compress: true,
    pngquantQuality: PNGQUANT_DEFAULT_QUALITY,
    pngquantBudgetBytes: 24 * 1024,
    expectedOutput: {
      pngquant: { bytes: 15264, sha256: 'fe8536394800e281f0981bc38956b5d3e25e8a80b1c374875ec4747376a25138' },
      pillow: { bytes: 12135, sha256: '6cfd82546b21e10604b4f01860470800a87c762450bd2ced233cd4bd3c0d432e' },
    },
  },
  {
    key: 'launch_button_down',
    source: 'button-down.png',
    rawWidth: 960,
    rawHeight: 450,
    displayWidth: 310,
    displayHeight: 145.3125,
    sourceSha256: '945e05f22ddb81a9589d854eb068b544ad36fb4040cbe79aa7131ab44954432e',
    compress: true,
    pngquantQuality: PNGQUANT_DEFAULT_QUALITY,
    pngquantBudgetBytes: 24 * 1024,
    expectedOutput: {
      pngquant: { bytes: 14600, sha256: '948beefeed644b87e09ca2d42a52c7776ab0f47436eaf4b22e3297dd0476b900' },
      pillow: { bytes: 11864, sha256: '5eab040f0d5cad4579faae249179e3f009683f177b6d343f237273fda5bce460' },
    },
  },
  {
    key: 'launch_cadpa8',
    source: 'cadpa-8.png',
    rawWidth: 91,
    rawHeight: 117,
    displayWidth: 140 / 3,
    displayHeight: 60,
    sourceSha256: CADPA.expectedSha256,
    compress: false,
    cadpa: true,
    expectedOutputSha256: CADPA.expectedSha256,
    expectedOutputBytes: 16897,
  },
];

function die(message) {
  console.error('ERROR: ' + message);
  process.exit(1);
}
function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}
function sha256File(file) {
  return sha256(fs.readFileSync(file));
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function writeFile(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8'); // no BOM
}
function rel(file) {
  return path.relative(ROOT, file).replace(/\\/g, '/');
}

// --- PNG header inspection (no external dependency) ---
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
function pngInfo(file) {
  const b = fs.readFileSync(file);
  if (b.length < 33 || !b.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  return {
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
    bitDepth: b[24],
    colorType: b[25],
    bytes: b.length,
  };
}

function stableUuid(key) {
  const h = crypto.createHash('sha256').update('mimi-launch-ui:' + key).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
}
// Stable directory meta UUID for assets/art/launch (Cocos 1.2.0 directory importer),
// so a fresh import/build does not assign a random UUID to the art subfolder.
function launchDirUuid() {
  const h = crypto.createHash('sha256').update('mimi-launch-dir:launch').digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
}

// Same Cocos image meta shape as tools/maple-ui-art.cjs (ver 1.0.27 image ->
// texture 6c48a + sprite-frame f9941, trimType none, full raw rectangle).
function imageMeta(uuid, name, w, h) {
  const vertices = {
    rawPosition: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, -w / 2, h / 2, 0, w / 2, h / 2, 0],
    indexes: [0, 1, 2, 2, 1, 3],
    uv: [0, h, w, h, 0, 0, w, 0],
    nuv: [0, 0, 1, 0, 0, 1, 1, 1],
    minPos: [-w / 2, -h / 2, 0],
    maxPos: [w / 2, h / 2, 0],
  };
  return {
    ver: '1.0.27',
    importer: 'image',
    imported: true,
    uuid,
    files: ['.json', '.png'],
    subMetas: {
      '6c48a': {
        importer: 'texture',
        uuid: uuid + '@6c48a',
        displayName: name,
        id: '6c48a',
        name: 'texture',
        ver: '1.0.22',
        imported: true,
        files: ['.json'],
        subMetas: {},
        userData: {
          wrapModeS: 'clamp-to-edge',
          wrapModeT: 'clamp-to-edge',
          minfilter: 'linear',
          magfilter: 'linear',
          mipfilter: 'none',
          anisotropy: 0,
          isUuid: true,
          imageUuidOrDatabaseUri: uuid,
        },
      },
      f9941: {
        importer: 'sprite-frame',
        uuid: uuid + '@f9941',
        displayName: name,
        id: 'f9941',
        name: 'spriteFrame',
        ver: '1.0.12',
        imported: true,
        files: ['.json'],
        subMetas: {},
        userData: {
          trimType: 'none',
          trimThreshold: 1,
          rotated: false,
          offsetX: 0,
          offsetY: 0,
          trimX: 0,
          trimY: 0,
          width: w,
          height: h,
          rawWidth: w,
          rawHeight: h,
          borderTop: 0,
          borderBottom: 0,
          borderLeft: 0,
          borderRight: 0,
          isUuid: true,
          imageUuidOrDatabaseUri: uuid + '@6c48a',
          atlasUuid: '',
          packable: true,
          vertices,
          pixelsToUnit: 100,
          pivotX: 0.5,
          pivotY: 0.5,
          meshType: 0,
        },
      },
    },
    userData: {
      hasAlpha: true,
      type: 'sprite-frame',
      redirect: uuid + '@6c48a',
      fixAlphaTransparencyArtifacts: true,
    },
  };
}

function findPython() {
  const cands = [
    process.env.MIMI_PYTHON,
    'C:/Users/Administrator/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe',
    'python',
    'python3',
  ].filter(Boolean);
  for (const c of cands) {
    const r = spawnSync(c, ['-c', 'import PIL, numpy; print("ok")'], { encoding: 'utf8' });
    if (r.status === 0 && /ok/.test(r.stdout || '')) return c;
  }
  return null;
}

// pngquant is optional: the local experiments binary is the primary path, but a
// clean checkout without it falls back to Pillow (recorded in the manifest).
function findPngquant() {
  for (const cand of PNGQUANT_CANDIDATES) {
    let r;
    try {
      r = spawnSync(cand, ['--version'], { encoding: 'utf8', timeout: 15000 });
    } catch {
      continue;
    }
    const text = ((r.stdout || '') + '\n' + (r.stderr || '')).trim();
    // pngquant 2.17 prints only "2.17.0 (September 2021)" for --version.
    if (r.status === 0 && /pngquant|\d+\.\d+\.\d+/.test(text)) {
      const m = text.match(/(\d+\.\d+\.\d+)/);
      return {
        exe: cand,
        version: m ? m[1] : 'unknown',
        displayPath: path.resolve(cand).startsWith(ROOT + path.sep) ? rel(cand) : path.resolve(cand),
      };
    }
  }
  return null;
}

// --- 1. validate archived sources (SHA-256, raw pixels, layout cross-check) ---
function validateSources() {
  if (!fs.existsSync(SOURCE_DIR)) {
    die(`missing source directory ${SOURCE_DIR_REL}. ${RECOVERY_HINT}`);
  }
  for (const file of ['layout.json', 'text.json']) {
    if (!fs.existsSync(path.join(SOURCE_DIR, file))) die(`missing ${SOURCE_DIR_REL}/${file}. ${RECOVERY_HINT}`);
  }
  const layout = readJson(path.join(SOURCE_DIR, 'layout.json'));
  const layoutLayers = new Map((layout.layers || []).map((l) => [l.file, l]));
  // Button variants (e.g. variants.button.pressed = button-down.png) share the
  // base layer's geometry and are not repeated in layout.layers.
  for (const [name, variant] of Object.entries(layout.variants || {})) {
    const base = layoutLayers.get(name + '.png');
    if (!base || !variant || typeof variant !== 'object') continue;
    for (const file of Object.values(variant)) {
      if (typeof file === 'string' && !layoutLayers.has(file)) layoutLayers.set(file, { ...base, file });
    }
  }
  const errors = [];
  for (const layer of LAYERS) {
    const file = path.join(SOURCE_DIR, layer.source);
    if (!fs.existsSync(file)) {
      errors.push(`missing source image ${SOURCE_DIR_REL}/${layer.source}`);
      continue;
    }
    const sha = sha256File(file);
    if (sha !== layer.sourceSha256) {
      errors.push(`source SHA-256 mismatch for ${layer.source}: got ${sha}, expected ${layer.sourceSha256}`);
    }
    const info = pngInfo(file);
    if (!info) {
      errors.push(`not a PNG: ${SOURCE_DIR_REL}/${layer.source}`);
      continue;
    }
    if (info.width !== layer.rawWidth || info.height !== layer.rawHeight) {
      errors.push(`source size mismatch for ${layer.source}: ${info.width}x${info.height}, expected ${layer.rawWidth}x${layer.rawHeight}`);
    }
    if (info.colorType !== 6) errors.push(`source ${layer.source} is not RGBA (PNG colour type ${info.colorType})`);
    const fromLayout = layoutLayers.get(layer.source);
    if (!fromLayout) {
      errors.push(`${layer.source} is not listed in ${SOURCE_DIR_REL}/layout.json`);
    } else {
      const rawOk = Math.abs(fromLayout.rawWidth - layer.rawWidth) < 1e-6 && Math.abs(fromLayout.rawHeight - layer.rawHeight) < 1e-6;
      const dispOk = Math.abs(fromLayout.w - layer.displayWidth) < 1e-4 && Math.abs(fromLayout.h - layer.displayHeight) < 1e-4;
      if (!rawOk || !dispOk) {
        errors.push(
          `layout.json mismatch for ${layer.source}: raw ${fromLayout.rawWidth}x${fromLayout.rawHeight} / display ${fromLayout.w}x${fromLayout.h} ` +
            `vs mapped ${layer.rawWidth}x${layer.rawHeight} / ${layer.displayWidth}x${layer.displayHeight}`
        );
      }
    }
  }
  if (errors.length) die('launch source validation failed:\n  - ' + errors.join('\n  - ') + '\n' + RECOVERY_HINT);
}

// --- 2. guard output dir against stray / forbidden images ---
function guardOutputDir() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const expected = new Set(LAYERS.map((l) => l.key + '.png'));
  const stray = fs
    .readdirSync(OUTPUT_DIR)
    .filter((n) => /\.(png|jpe?g|webp|gif)$/i.test(n) && !expected.has(n));
  if (stray.length) {
    die(
      `unexpected image(s) in ${OUTPUT_DIR_REL}: ${stray.join(', ')}. Only the 7 launch_* runtime layers belong here; ` +
        'advice/wood/reference/full-screen/source JPEGs must never enter assets/ (remove them and rerun).'
    );
  }
  // UUIDs must be stable and unique across assets/ (ignoring the launch metas we own).
  const launchMetaDir = path.resolve(OUTPUT_DIR);
  const launchDirMetaFile = path.resolve(ROOT, LAUNCH_DIR_META_REL);
  const seen = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (
        entry.name.endsWith('.meta') &&
        path.dirname(full) !== launchMetaDir &&
        path.resolve(full) !== launchDirMetaFile
      ) {
        try {
          const m = readJson(full);
          if (m && m.uuid) seen.set(m.uuid, rel(full));
        } catch {
          /* non-JSON metas are irrelevant */
        }
      }
    }
  };
  const assetsDir = path.join(ROOT, 'assets');
  if (fs.existsSync(assetsDir)) walk(assetsDir);
  for (const layer of LAYERS) {
    const uuid = stableUuid(layer.key);
    if (seen.has(uuid)) die(`stable UUID collision for ${layer.key}: ${uuid} already used by ${seen.get(uuid)}`);
    for (const suffix of ['@6c48a', '@f9941']) {
      if (seen.has(uuid + suffix)) die(`stable UUID collision for ${layer.key}${suffix}`);
    }
  }
  const dirUuid = launchDirUuid();
  if (seen.has(dirUuid)) die(`stable UUID collision for ${LAUNCH_DIR_META_REL}: ${dirUuid} already used by ${seen.get(dirUuid)}`);
}

function writeDirectoryMeta() {
  const uuid = launchDirUuid();
  const meta = { ver: '1.2.0', importer: 'directory', imported: true, uuid, files: [], subMetas: {}, userData: {} };
  const file = path.join(ROOT, LAUNCH_DIR_META_REL);
  const text = JSON.stringify(meta, null, 2) + '\n';
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) writeFile(file, text);
  return { file: LAUNCH_DIR_META_REL, uuid };
}

// --- 3. compress the 6 non-CADPA layers; CADPA is a raw copy ---
const PILLOW_CODE = String.raw`
import hashlib
import json
import math
import sys
import numpy as np
from PIL import Image

jobs = json.load(sys.stdin)
results = []
for job in jobs:
    src = Image.open(job["source"])
    src_rgba = src.convert("RGBA") if src.mode != "RGBA" else src
    if job["fallback"]:
        quant = src_rgba.quantize(
            colors=256,
            method=Image.Quantize.FASTOCTREE,
            dither=Image.Dither.FLOYDSTEINBERG,
        )
        quant.save(job["output"], format="PNG", optimize=True)
    out = Image.open(job["output"])
    out_rgba = out.convert("RGBA")
    if (out.width, out.height) != src_rgba.size:
        raise SystemExit("%s: output size %sx%s != source %sx%s" % (job["key"], out.width, out.height, src_rgba.width, src_rgba.height))
    a = np.asarray(src_rgba)[:, :, 3].astype(np.int16)
    b = np.asarray(out_rgba)[:, :, 3].astype(np.int16)
    # Premultiplied PSNR (alpha-weighted RGB + alpha), the metric used to pick
    # pngquant settings vs the Pillow fallback.
    s = np.asarray(src_rgba).astype(np.float32)
    o = np.asarray(out_rgba).astype(np.float32)
    sp = np.concatenate([s[:, :, :3] * (s[:, :, 3:4] / 255.0), s[:, :, 3:4]], axis=2)
    op = np.concatenate([o[:, :, :3] * (o[:, :, 3:4] / 255.0), o[:, :, 3:4]], axis=2)
    diff = sp - op
    mse_rgba = float(np.mean(diff * diff))
    mse_rgb = float(np.mean(diff[:, :, :3] * diff[:, :, :3]))
    def psnr(mse):
        return 99.0 if mse <= 1e-12 else round(10.0 * math.log10(255.0 * 255.0 / mse), 2)
    data = open(job["output"], "rb").read()
    results.append({
        "key": job["key"],
        "width": out.width,
        "height": out.height,
        "mode": out.mode,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "paletteColors": len(out.getcolors(256) or []),
        "transparency": "transparency" in out.info,
        "quality": {
            "premultipliedPsnrRgb": psnr(mse_rgb),
            "premultipliedPsnrRgba": psnr(mse_rgba),
        },
        "alpha": {
            "sourceTransparentPixels": int((a == 0).sum()),
            "outputTransparentPixels": int((b == 0).sum()),
            "sourceVisibleDroppedPixels": int(((a > 0) & (b == 0)).sum()),
            "sourceTransparentBleedPixels": int(((a == 0) & (b > 0)).sum()),
            "meanAbsAlphaDiff": round(float(np.abs(a - b).mean()), 4),
            "outputAlphaMin": int(b.min()),
            "outputAlphaMax": int(b.max()),
        },
    })
print(json.dumps({"pillow": Image.__version__, "results": results}))
`;

function tryPngquant(pq, layer, outFile) {
  try {
    fs.rmSync(outFile, { force: true });
  } catch {
    /* ignore */
  }
  let r;
  try {
    r = spawnSync(
      pq.exe,
      ['--quality=' + layer.pngquantQuality, '--output', outFile, '--force', path.join(SOURCE_DIR, layer.source)],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, timeout: 120000 }
    );
  } catch (error) {
    return { ok: false, reason: 'spawn failed: ' + error.message };
  }
  if (r.error) return { ok: false, reason: 'spawn failed: ' + r.error.message };
  const msg = ((r.stderr || '') + '\n' + (r.stdout || ''))
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .pop();
  if (r.status !== 0) return { ok: false, reason: `exit ${r.status}${msg ? ': ' + msg : ''}` };
  const info = fs.existsSync(outFile) ? pngInfo(outFile) : null;
  if (!info) return { ok: false, reason: 'pngquant produced no PNG' };
  if (info.width !== layer.rawWidth || info.height !== layer.rawHeight) {
    return { ok: false, reason: `size ${info.width}x${info.height} != ${layer.rawWidth}x${layer.rawHeight}` };
  }
  if (info.bytes > layer.pngquantBudgetBytes) {
    return { ok: false, reason: `bytes ${info.bytes} > per-layer budget ${layer.pngquantBudgetBytes}` };
  }
  return { ok: true, info };
}

function buildLayers() {
  const python = findPython();
  if (!python) die('Python 3 with Pillow + numpy is required. Set MIMI_PYTHON or use the bundled runtime.');
  const pngquant = findPngquant();
  const compressed = LAYERS.filter((l) => l.compress);
  const plans = new Map();
  if (pngquant) {
    console.log('pngquant:', pngquant.version, 'at', pngquant.displayPath);
    for (const layer of compressed) {
      const outFile = path.join(OUTPUT_DIR, layer.key + '.png');
      const attempt = tryPngquant(pngquant, layer, outFile);
      if (attempt.ok) {
        plans.set(layer.key, { compressor: 'pngquant', bytes: attempt.info.bytes });
      } else {
        plans.set(layer.key, { compressor: 'pillow', reason: attempt.reason });
        console.warn(`WARN: pngquant failed for ${layer.key} (${attempt.reason}); falling back to Pillow.`);
      }
    }
    let total = [...plans.values()].filter((p) => p.compressor === 'pngquant').reduce((n, p) => n + p.bytes, 0);
    while (total > PNGQUANT_TOTAL_BUDGET_BYTES) {
      const over = [...plans.entries()]
        .filter(([, p]) => p.compressor === 'pngquant')
        .sort((a, b) => b[1].bytes - a[1].bytes);
      if (!over.length) break;
      const [key, plan] = over[0];
      plans.set(key, {
        compressor: 'pillow',
        reason: `pngquant total ${total} B exceeds launch budget ${PNGQUANT_TOTAL_BUDGET_BYTES} B`,
      });
      total -= plan.bytes;
      console.warn(`WARN: pngquant over launch budget; falling back to Pillow for ${key}.`);
    }
  } else {
    console.warn('WARN: pngquant not found; falling back to Pillow FASTOCTREE for all launch layers.');
    for (const layer of compressed) {
      plans.set(layer.key, {
        compressor: 'pillow',
        reason: 'pngquant unavailable (set MIMI_PNGQUANT or provide experiments/asset-compression/tools/pngquant/pngquant/pngquant.exe)',
      });
    }
  }

  const jobs = compressed.map((layer) => ({
    key: layer.key,
    source: path.join(SOURCE_DIR, layer.source),
    output: path.join(OUTPUT_DIR, layer.key + '.png'),
    fallback: plans.get(layer.key).compressor === 'pillow',
  }));
  const run = spawnSync(python, ['-c', PILLOW_CODE], {
    input: JSON.stringify(jobs),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (run.status !== 0) {
    die('Pillow verification/fallback failed (exit ' + run.status + '):\n' + (run.stderr || run.stdout || '').trim());
  }
  let pillowInfo;
  try {
    pillowInfo = JSON.parse((run.stdout || '').trim().split(/\r?\n/).pop());
  } catch {
    die('cannot parse Pillow output: ' + (run.stdout || '').slice(0, 400));
  }
  if (!pillowInfo || !Array.isArray(pillowInfo.results)) die('Pillow returned no results');
  const byKey = new Map(pillowInfo.results.map((r) => [r.key, r]));

  const errors = [];
  const entries = {};
  let compressedSourceBytes = 0;
  let compressedOutputBytes = 0;
  let pngquantLayers = 0;
  let pillowFallbackLayers = 0;
  for (const layer of LAYERS) {
    const outFile = path.join(OUTPUT_DIR, layer.key + '.png');
    if (layer.compress) {
      const plan = plans.get(layer.key);
      const info = byKey.get(layer.key);
      const out = pngInfo(outFile);
      if (!plan || !info || !out) {
        errors.push(`${layer.key}: missing compression result`);
        continue;
      }
      if (out.width !== layer.rawWidth || out.height !== layer.rawHeight) {
        errors.push(`${layer.key}: output size ${out.width}x${out.height} != source ${layer.rawWidth}x${layer.rawHeight}`);
      }
      if (out.colorType !== 3) errors.push(`${layer.key}: output is not an indexed palette PNG (colour type ${out.colorType})`);
      if (info.mode !== 'P') errors.push(`${layer.key}: Pillow mode ${info.mode} != P`);
      if (info.paletteColors > 256) errors.push(`${layer.key}: palette has ${info.paletteColors} colours (>256)`);
      const expected = layer.expectedOutput[plan.compressor];
      if (!expected) {
        errors.push(`${layer.key}: no pinned output for compressor ${plan.compressor}`);
      } else if (info.bytes !== expected.bytes || info.sha256 !== expected.sha256) {
        errors.push(
          `${layer.key}: ${plan.compressor} output differs from the reviewed bytes (got ${info.bytes} B ${info.sha256.slice(0, 12)}…, ` +
            `expected ${expected.bytes} B ${expected.sha256.slice(0, 12)}…). Check pngquant/Pillow versions; after reviewing the new output ` +
            'update expectedOutput in tools/launch-ui-art.cjs and docs/ui/launch-board/source/README.md.'
        );
      }
      // Alpha margin preservation (palette PNG keeps alpha via tRNS).
      const a = info.alpha;
      const total = layer.rawWidth * layer.rawHeight;
      const visible = total - a.sourceTransparentPixels;
      if (a.sourceTransparentPixels > 0 && !info.transparency) {
        errors.push(`${layer.key}: output PNG has no transparency chunk (alpha margins would be lost)`);
      }
      if (a.sourceTransparentBleedPixels > Math.max(100, a.sourceTransparentPixels * 0.002)) {
        errors.push(`${layer.key}: ${a.sourceTransparentBleedPixels} fully transparent pixels became visible`);
      }
      if (a.sourceVisibleDroppedPixels > visible * 0.02) {
        errors.push(`${layer.key}: ${a.sourceVisibleDroppedPixels}/${visible} visible pixels became fully transparent (>2%)`);
      }
      if (a.meanAbsAlphaDiff > 4.5) errors.push(`${layer.key}: mean alpha error ${a.meanAbsAlphaDiff} > 4.5`);
      if (layer.key === 'launch_board' && (a.outputAlphaMin !== 255 || a.outputAlphaMax !== 255)) {
        errors.push('launch_board must stay fully opaque');
      }
      compressedSourceBytes += fs.statSync(path.join(SOURCE_DIR, layer.source)).size;
      compressedOutputBytes += info.bytes;
      if (plan.compressor === 'pngquant') pngquantLayers++;
      else pillowFallbackLayers++;
      const entry = {
        uuid: stableUuid(layer.key),
        spriteFrame: stableUuid(layer.key) + '@f9941',
        file: layer.key + '.png',
        source: layer.source,
        outputPath: OUTPUT_DIR_REL + '/' + layer.key + '.png',
        width: layer.rawWidth,
        height: layer.rawHeight,
        displayWidth: layer.displayWidth,
        displayHeight: layer.displayHeight,
        sourceSha256: layer.sourceSha256,
        outputSha256: info.sha256,
        sourceBytes: fs.statSync(path.join(SOURCE_DIR, layer.source)).size,
        outputBytes: info.bytes,
        compressor: plan.compressor,
        compressorVersion: plan.compressor === 'pngquant' ? pngquant.version : pillowInfo.pillow,
        compression: plan.compressor === 'pngquant' ? 'pngquant' : 'pillow-fastoctree-fallback',
        paletteColors: info.paletteColors,
        transparency: info.transparency,
        quality: info.quality,
        alpha: a,
        cadpa: false,
      };
      if (plan.compressor === 'pngquant') entry.pngquantQuality = layer.pngquantQuality;
      if (plan.reason) entry.fallbackReason = plan.reason;
      entries[layer.key] = entry;
    } else {
      // CADPA 8+: raw byte copy, never re-encoded or quantised.
      fs.copyFileSync(path.join(SOURCE_DIR, layer.source), outFile);
      const outSha = sha256File(outFile);
      const out = pngInfo(outFile);
      const srcBytes = fs.statSync(path.join(SOURCE_DIR, layer.source)).size;
      if (outSha !== CADPA.expectedSha256) {
        errors.push(`CADPA SHA-256 mismatch after raw copy: got ${outSha}, expected ${CADPA.expectedSha256}`);
      }
      if (!out || out.width !== layer.rawWidth || out.height !== layer.rawHeight) {
        errors.push('CADPA output dimensions changed');
      }
      if (out && out.bytes !== srcBytes) errors.push('CADPA output size differs from source');
      entries[layer.key] = {
        uuid: stableUuid(layer.key),
        spriteFrame: stableUuid(layer.key) + '@f9941',
        file: layer.key + '.png',
        source: layer.source,
        outputPath: OUTPUT_DIR_REL + '/' + layer.key + '.png',
        width: layer.rawWidth,
        height: layer.rawHeight,
        displayWidth: layer.displayWidth,
        displayHeight: layer.displayHeight,
        sourceSha256: layer.sourceSha256,
        outputSha256: outSha,
        expectedSha256: CADPA.expectedSha256,
        sourceBytes: srcBytes,
        outputBytes: out.bytes,
        compressor: 'raw-copy',
        compression: 'raw-copy',
        cadpa: true,
      };
    }
    if (!entries[layer.key]) continue;
    // Cocos image meta next to each runtime PNG.
    writeFile(outFile + '.meta', JSON.stringify(imageMeta(entries[layer.key].uuid, layer.key, layer.rawWidth, layer.rawHeight), null, 2) + '\n');
  }
  if (compressedOutputBytes > PNGQUANT_TOTAL_BUDGET_BYTES) {
    errors.push(`compressed launch layers are ${compressedOutputBytes} B, over the ${PNGQUANT_TOTAL_BUDGET_BYTES} B launch budget`);
  }
  if (errors.length) die('launch layer verification failed:\n  - ' + errors.join('\n  - '));
  return {
    entries,
    compressedSourceBytes,
    compressedOutputBytes,
    pngquantLayers,
    pillowFallbackLayers,
    pngquant,
    pillow: pillowInfo.pillow,
  };
}

// --- 4. manifest (font reference + CADPA provenance + totals) ---
function buildManifest({ entries, compressedSourceBytes, compressedOutputBytes, pngquantLayers, pillowFallbackLayers, pngquant, pillow }) {
  if (!fs.existsSync(MAPLE_MANIFEST_FILE)) die('missing tools/maple-ui-art.manifest.json (needed for the shared TTF UUID)');
  const mapleManifest = readJson(MAPLE_MANIFEST_FILE);
  const fontUuid = mapleManifest.font && mapleManifest.font.uuid;
  const fontMetaFile = path.join(ROOT, FONT_META_REL);
  if (!fontUuid || !fs.existsSync(fontMetaFile)) {
    die('missing shared font reference: tools/maple-ui-art.manifest.json font.uuid or ' + FONT_META_REL);
  }
  const fontMeta = readJson(fontMetaFile);
  if (fontMeta.uuid !== fontUuid) die(`font UUID mismatch: maple manifest ${fontUuid}, ${FONT_META_REL} ${fontMeta.uuid}`);
  if (!fs.existsSync(path.join(ROOT, FONT_REL)) || !fs.existsSync(path.join(ROOT, FONT_SOURCE_REL))) {
    die('missing mimi-rounded-subset.ttf under assets/art/maple/fonts or assets-wechat/fonts');
  }
  const fontAssetSha = sha256File(path.join(ROOT, FONT_REL));
  const fontSourceSha = sha256File(path.join(ROOT, FONT_SOURCE_REL));
  if (fontAssetSha !== fontSourceSha) {
    console.warn(
      'WARN: assets/art/maple/fonts/mimi-rounded-subset.ttf differs from assets-wechat/fonts/mimi-rounded-subset.ttf; ' +
        'rebuild the subset and copy the same TTF into assets/art/maple/fonts (see assets-wechat/fonts/README.md).'
    );
  }
  const layoutSha = sha256File(path.join(SOURCE_DIR, 'layout.json'));
  const cadpaJpegFile = path.join(ROOT, SOURCE_ARCHIVE_REL, CADPA.referenceJpeg);
  const cadpaJpeg = fs.existsSync(cadpaJpegFile)
    ? { file: SOURCE_ARCHIVE_REL + '/' + CADPA.referenceJpeg, sha256: sha256File(cadpaJpegFile) }
    : null;
  if (cadpaJpeg && cadpaJpeg.sha256 !== CADPA.referenceJpegSha256) {
    console.warn('WARN: archived cgigc-07.jpg hash differs from the handoff record (source provenance only; not used at runtime).');
  }
  const cadpa = entries.launch_cadpa8;
  if (!cadpa || cadpa.outputSha256 !== CADPA.expectedSha256 || cadpa.sourceSha256 !== CADPA.expectedSha256) {
    die('CADPA expected SHA-256 check failed');
  }
  const sourceBytes = Object.values(entries).reduce((n, e) => n + e.sourceBytes, 0);
  const outputBytes = Object.values(entries).reduce((n, e) => n + e.outputBytes, 0);
  const compressed = LAYERS.filter((l) => l.compress);
  const pngquantFiles = Object.values(entries).filter((e) => e.compressor === 'pngquant').map((e) => e.file);
  const fallbackLayers = Object.values(entries)
    .filter((e) => e.compressor === 'pillow')
    .map((e) => ({ file: e.file, reason: e.fallbackReason || 'unknown' }));
  const manifest = {
    schema: 'mimi-launch-ui-art@1',
    generatedAt: new Date().toISOString(),
    generator: 'tools/launch-ui-art.cjs',
    note: 'images and sprites are the same map keyed by runtime resource key (launch_*); sprites mirrors tools/maple-ui-art.manifest.json. displayWidth/displayHeight are untrimmed logical sizes on the 390x844 design canvas.',
    design: { width: 390, height: 844, scale: 3, layout: SOURCE_DIR_REL + '/layout.json', layoutSha256: layoutSha },
    sourceDir: SOURCE_DIR_REL,
    sourceArchive: SOURCE_ARCHIVE_REL,
    outputDir: OUTPUT_DIR_REL,
    directoryMeta: { file: LAUNCH_DIR_META_REL, uuid: launchDirUuid() },
    trimType: 'none',
    pngquant: {
      available: !!pngquant,
      version: pngquant ? pngquant.version : null,
      executable: pngquant ? pngquant.displayPath : null,
      quality: { default: PNGQUANT_DEFAULT_QUALITY, launch_four_cats: PNGQUANT_FOUR_CATS_QUALITY },
      budgetBytes: {
        perLayer: Object.fromEntries(compressed.map((l) => [l.key, l.pngquantBudgetBytes])),
        total: PNGQUANT_TOTAL_BUDGET_BYTES,
      },
      usedLayers: pngquantFiles,
      fallbackLayers,
      note: 'Primary compressor is local pngquant. If pngquant is unavailable, or a layer fails / exceeds the launch budget, that layer falls back to Pillow FASTOCTREE and the fallback is recorded in its entry.',
    },
    compression: {
      primary: pngquant
        ? `pngquant ${pngquant.version} (--quality=${PNGQUANT_DEFAULT_QUALITY}; four-cats --quality=${PNGQUANT_FOUR_CATS_QUALITY})`
        : 'pngquant unavailable',
      fallback: `Pillow ${pillow} FASTOCTREE 256 colours + Floyd-Steinberg dithering (optimize=True)`,
      pillowVersion: pillow,
      note: 'Only the 6 non-CADPA layers are quantised; both compressor paths are pinned byte-for-byte in tools/launch-ui-art.cjs.',
    },
    font: {
      uuid: fontUuid,
      family: FONT_FAMILY,
      file: FONT_BUNDLE_FILE,
      assetPath: FONT_REL,
      sourcePath: FONT_SOURCE_REL,
      metaPath: FONT_META_REL,
      sha256: fontSourceSha,
      assetSha256: fontAssetSha,
      synced: fontAssetSha === fontSourceSha,
    },
    cadpa: {
      key: 'launch_cadpa8',
      source: 'cadpa-8.png',
      file: 'launch_cadpa8.png',
      uuid: cadpa.uuid,
      spriteFrame: cadpa.spriteFrame,
      expectedSha256: CADPA.expectedSha256,
      sourceSha256: cadpa.sourceSha256,
      outputSha256: cadpa.outputSha256,
      verified: cadpa.sourceSha256 === CADPA.expectedSha256 && cadpa.outputSha256 === CADPA.expectedSha256,
      bytes: cadpa.outputBytes,
      rawCopy: true,
      officialUrl: CADPA.officialUrl,
      item: CADPA.item,
      sourceDescription: CADPA.sourceDescription,
      cropRect: CADPA.cropRect,
      referenceJpeg: cadpaJpeg,
      note: 'Original bytes copied; no redraw, recolour, AI, filter or lossy palette compression. The full official reference JPG is not packaged.',
    },
    totals: {
      count: Object.keys(entries).length,
      sourceBytes,
      outputBytes,
      compressedSourceBytes,
      compressedOutputBytes,
      pngquantLayers: pngquantFiles.length,
      pillowFallbackLayers: fallbackLayers.length,
      launchBudgetBytes: PNGQUANT_TOTAL_BUDGET_BYTES,
      savedBytes: compressedSourceBytes - compressedOutputBytes,
    },
    images: entries,
    sprites: entries,
  };
  writeFile(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

function main() {
  validateSources();
  guardOutputDir();
  const directoryMeta = writeDirectoryMeta();
  const built = buildLayers();
  const manifest = buildManifest(built);
  for (const layer of LAYERS) {
    const e = manifest.images[layer.key];
    const q = e.quality
      ? ` PSNR(premul RGB/RGBA)=${e.quality.premultipliedPsnrRgb}/${e.quality.premultipliedPsnrRgba}dB`
      : '';
    console.log(
      `  ${e.file.padEnd(20)} ${String(e.sourceBytes).padStart(9)} -> ${String(e.outputBytes).padStart(7)} B  ` +
        `${e.width}x${e.height} @ ${e.displayWidth}x${e.displayHeight}  ${e.compressor}  sha ${e.outputSha256.slice(0, 12)}  uuid ${e.uuid}` +
        (e.pngquantQuality ? `  q${e.pngquantQuality}` : '') +
        q
    );
  }
  console.log(
    `Wrote ${LAYERS.length} launch layers to ${OUTPUT_DIR_REL} (${manifest.totals.sourceBytes} -> ${manifest.totals.outputBytes} B; ` +
      `compressed ${manifest.totals.compressedOutputBytes} B / budget ${manifest.totals.launchBudgetBytes} B); CADPA SHA-256 verified;`
  );
  console.log('manifest:', rel(MANIFEST_FILE));
  console.log('directory meta:', directoryMeta.file, directoryMeta.uuid);
  console.log('font:', manifest.font.uuid, 'synced=' + manifest.font.synced);
}

main();
