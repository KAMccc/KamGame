#!/usr/bin/env node
/**
 * Post-build art optimizer / applier for Mimi (WeChat mini game).
 *
 *   node tools/optimize-art.cjs --build E:\KamGame\Mimi\build\wechatgame
 *
 * What it does
 *   - Reads the art bundle native files (default <build>/subpackages/art, auto-detected;
 *     also supports assets/art and assets/resources for older builds).
 *   - Maps each key to its uuid via <src>/<key>.png.meta (source of truth, no hard-coded UUIDs).
 *   - Replaces the 27 RGBA native PNGs with the optimized scheme B files (pngquant 256 colours)
 *     from assets-wechat/art/. `pic` is kept as the original PNG by default; pass --with-pic-jpg
 *     to install the JPEG q95 4:4:4 version (renames <uuid>.png -> <uuid>.jpg and patches the
 *     import json fmt "0" -> "1").
 *   - Appends the 7 launch page layers (assets/art/launch/launch_*.png) using UUIDs from
 *     tools/launch-ui-art.manifest.json: the pre-compressed PNG is written back over the build
 *     native, dimensions/hashes are verified, and CADPA 8+ must stay byte-identical to
 *     9307e1ed… (source, expected file and post-write native all checked). The launch manifest
 *     is separate from assets-wechat/manifest.json (which only covers the 27 original keys).
 *   - Idempotent (skips files whose sha256 already matches), verifies 27/27 original keys +
 *     launch count, native count (27 + maple + launch), PNG dimensions, and prints before/after
 *     bytes and hashes; a report is written outside the build tree.
 *   - Never modifies the source art in assets/art.
 *
 * Useful flags
 *   --build <dir> | --root <dir>   build root (or bundle dir directly)
 *   --bundle-dir <dir>             explicit art bundle dir (…/subpackages/art)
 *   --out <dir>                    generated-art root (default <project>/assets-wechat)
 *   --art <dir>                    optimized PNG set (default <out>/art)
 *   --scheme B|A                   B = pngquant (default), A = lossless fallback (art-a)
 *   --with-pic-jpg                 also install pic.jpg + fmt patch
 *   --src <dir>                    source art dir with .meta files (default assets/art)
 *   --backup                       copy original native files to <out>/backup-native/<ts>/
 *   --verify                       only verify, never write
 *   --dry-run                      show what would change
 *   --force-generate               regenerate assets-wechat even if present
 *   --json <path>                  report path (default <out>/apply-report.json)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const PROJECT = path.resolve(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith('--')) continue;
  const next = process.argv[i + 1];
  if (next !== undefined && !next.startsWith('--')) {
    args[a.slice(2)] = next;
    i++;
  } else args[a.slice(2)] = true;
}

function die(msg) {
  console.error('ERROR: ' + msg);
  process.exit(1);
}
function sha256(file) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(file));
  return h.digest('hex');
}
function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString('latin1', 1, 4) !== 'PNG') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj, null, 1) + '\n', 'utf8'); // no BOM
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
function artKeys(srcDir) {
  const artTs = fs.readFileSync(path.join(PROJECT, 'assets', 'scripts', 'Art.ts'), 'utf8');
  return [...artTs.matchAll(/'([A-Za-z0-9]+)'/g)].map((m) => m[1]);
}

const outRoot = path.resolve(args.out || path.join(PROJECT, 'assets-wechat'));
const scheme = (args.scheme || 'B').toUpperCase();
if (!['B', 'A'].includes(scheme)) die('--scheme ' + scheme + ' is not supported by the applier (C needs the loader composition; see docs/wechat/asset-pipeline.md)');
const artDir = path.resolve(args.art || path.join(outRoot, scheme === 'A' ? 'art-a' : 'art'));
const srcDir = path.resolve(args.src || (fs.existsSync(path.join(PROJECT, 'assets', 'art')) ? path.join(PROJECT, 'assets', 'art') : path.join(PROJECT, 'assets', 'resources', 'art')));
const keys = artKeys(srcDir);

// --- ensure generated files exist (generate through optimize-art.py if needed) ---
function ensureGenerated() {
  const missing = keys.filter((k) => {
    if (k === 'pic') return !fs.existsSync(path.join(artDir, 'pic.jpg'));
    return !fs.existsSync(path.join(artDir, k + '.png'));
  });
  if (!missing.length && !args['force-generate']) return;
  const py = findPython();
  if (!py) die('assets-wechat is incomplete and Python+Pillow was not found to regenerate it. Run `python tools/optimize-art.py --scheme ' + scheme + '` manually.');
  const pyArgs = [path.join(__dirname, 'optimize-art.py'), '--scheme', scheme, '--out', outRoot, '--src', srcDir];
  if (args['force-generate']) pyArgs.push('--force');
  console.log('generating optimized art with', py, args['force-generate'] ? '--force' : '');
  const r = spawnSync(py, pyArgs, { stdio: 'inherit' });
  if (r.status !== 0) die('optimize-art.py failed');
}
ensureGenerated();

const manifestPath = path.join(outRoot, scheme === 'A' ? 'manifest-a.json' : 'manifest.json');
const manifest = fs.existsSync(manifestPath) ? readJson(manifestPath) : null;
// Validate before replacing even one built image. The compressed files are
// versioned, so stale builds fail with a remedy instead of rewriting sources.
for (const key of keys) {
  if (key === 'pic' && !args['with-pic-jpg']) continue;
  const file = manifest?.files?.[key];
  const target = path.join(artDir, key === 'pic' ? 'pic.jpg' : key + '.png');
  if (!file || file.source_sha256 !== sha256(path.join(srcDir, key + '.png')) ||
      file.sha256 !== sha256(target)) {
    die('Stale art for ' + key + '. Regenerate with python tools/optimize-art.py --scheme ' + scheme);
  }
}

// --- launch page layers (assets/art/launch; manifest from tools/launch-ui-art.cjs) ---
// The 7 launch PNGs are already Palette-8 (pngquant, Pillow fallback); Cocos
// re-encodes every imported image during build, so the build natives are written
// back from assets/art/launch. The launch manifest is deliberately separate from
// assets-wechat/manifest.json (which covers only the 27 original keys).
const CADPA_EXPECTED_SHA256 = '9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631';
const LAUNCH_COUNT = 7;
const launchManifestPath = path.join(PROJECT, 'tools', 'launch-ui-art.manifest.json');
if (!fs.existsSync(launchManifestPath)) die('missing tools/launch-ui-art.manifest.json — run node tools/launch-ui-art.cjs first');
const launchManifest = readJson(launchManifestPath);
const launchImages = launchManifest.images;
const launchSprites = launchManifest.sprites;
if (!launchImages || typeof launchImages !== 'object' || Array.isArray(launchImages)) {
  die('tools/launch-ui-art.manifest.json has no images map — run node tools/launch-ui-art.cjs');
}
if (launchSprites && JSON.stringify(Object.keys(launchSprites).sort()) !== JSON.stringify(Object.keys(launchImages).sort())) {
  die('tools/launch-ui-art.manifest.json images/sprites maps disagree — regenerate with node tools/launch-ui-art.cjs');
}
if (!launchManifest.cadpa || launchManifest.cadpa.expectedSha256 !== CADPA_EXPECTED_SHA256) {
  die('launch manifest CADPA expectedSha256 is missing or does not match 9307e1ed… — regenerate with node tools/launch-ui-art.cjs');
}
const launchEntries = Object.entries(launchImages).map(([key, entry]) => ({ key, ...entry }));
if (launchEntries.length !== LAUNCH_COUNT) {
  die(`launch manifest has ${launchEntries.length} images, expected ${LAUNCH_COUNT} — regenerate with node tools/launch-ui-art.cjs`);
}
const launchSourceDir = path.join(PROJECT, 'docs', 'ui', 'launch-board', 'source', 'layers');
const launchArtDir = path.join(PROJECT, 'assets', 'art', 'launch');
const launchCadpa = launchEntries.find((e) => e.cadpa);
if (!launchCadpa || launchCadpa.key !== 'launch_cadpa8') {
  die('launch manifest is missing the CADPA 8+ entry (launch_cadpa8)');
}
for (const entry of launchEntries) {
  const key = entry.key;
  if (entry.file !== key + '.png' || path.basename(entry.file) !== entry.file) die(`bad launch manifest file for ${key}: ${entry.file}`);
  if (!entry.uuid || entry.spriteFrame !== entry.uuid + '@f9941') die(`bad launch manifest UUID/spriteFrame for ${key}`);
  if (!entry.source || path.basename(entry.source) !== entry.source) die(`bad launch manifest source for ${key}: ${entry.source}`);
  const artFile = path.join(launchArtDir, entry.file);
  const sourceFile = path.join(launchSourceDir, entry.source);
  const metaFile = artFile + '.meta';
  if (!fs.existsSync(artFile)) die(`missing launch runtime image ${path.relative(PROJECT, artFile)} — run node tools/launch-ui-art.cjs`);
  if (sha256(artFile) !== entry.outputSha256) die(`Stale launch art for ${key}. Run node tools/launch-ui-art.cjs`);
  if (!fs.existsSync(sourceFile) || sha256(sourceFile) !== entry.sourceSha256) {
    die(`Stale launch source for ${key} (${path.relative(PROJECT, sourceFile)}). Restore docs/ui/launch-board/source/ and run node tools/launch-ui-art.cjs`);
  }
  if (!fs.existsSync(metaFile) || readJson(metaFile).uuid !== entry.uuid) {
    die(`missing/mismatched launch meta for ${key} (${path.relative(PROJECT, metaFile)}) — run node tools/launch-ui-art.cjs`);
  }
  if (entry.cadpa) {
    if (entry.sourceSha256 !== CADPA_EXPECTED_SHA256 || entry.outputSha256 !== CADPA_EXPECTED_SHA256 || sha256(artFile) !== CADPA_EXPECTED_SHA256) {
      die(`CADPA 8+ must stay byte-identical to ${CADPA_EXPECTED_SHA256} (source ${entry.sourceSha256}, output ${entry.outputSha256})`);
    }
  }
}

// --- resolve build / bundle dir ---
function isBundleDir(d) {
  return d && fs.existsSync(path.join(d, 'native')) && fs.existsSync(path.join(d, 'config.json'));
}
let buildRoot = null;
let bundleDir = null;
if (args['bundle-dir']) {
  bundleDir = path.resolve(args['bundle-dir']);
  buildRoot = path.resolve(bundleDir, '..', '..');
} else {
  const given = args.build || args.root;
  if (given) {
    const g = path.resolve(given);
    if (isBundleDir(g)) {
      bundleDir = g;
      buildRoot = path.resolve(g, '..', '..');
    } else {
      buildRoot = g;
      for (const rel of ['subpackages/art', 'assets/art', 'assets/resources']) {
        if (isBundleDir(path.join(buildRoot, rel))) {
          bundleDir = path.join(buildRoot, rel);
          break;
        }
      }
    }
  } else {
    const guess = path.join(PROJECT, 'build', 'wechatgame');
    if (isBundleDir(path.join(guess, 'subpackages', 'art'))) {
      buildRoot = guess;
      bundleDir = path.join(guess, 'subpackages', 'art');
    }
  }
}
if (!bundleDir) die('art bundle not found. Pass --build <build/wechatgame> (expects subpackages/art, assets/art or assets/resources with native/ + config.json).');
if (args['out'] === undefined && !args['art']) {
  // generated files live in the project, independent of build root
}

// --- map key -> uuid from source metas; cross-check against bundle config when possible ---
const metaMap = {};
for (const key of keys) {
  const meta = path.join(srcDir, key + '.png.meta');
  if (!fs.existsSync(meta)) die('missing source meta: ' + meta);
  const m = readJson(meta);
  if (!m.uuid) die('meta has no uuid: ' + meta);
  metaMap[key] = m.uuid;
}
let configMap = null;
try {
  const cfg = readJson(path.join(bundleDir, 'config.json'));
  const decodeUuid = (b64) => {
    if (!b64 || b64.length !== 22) return b64;
    const keys64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const vals = {}; for (let i = 0; i < keys64.length; i++) vals[keys64[i]] = i;
    let u = b64[0] + b64[1];
    const hex = '0123456789abcdef';
    for (let i = 2; i < 22; i += 2) {
      const lhs = vals[b64[i]], rhs = vals[b64[i + 1]];
      u += hex[lhs >> 2] + hex[((lhs & 3) << 2) | (rhs >> 4)] + hex[rhs & 15];
    }
    return u.slice(0, 8) + '-' + u.slice(8, 12) + '-' + u.slice(12, 16) + '-' + u.slice(16, 20) + '-' + u.slice(20);
  };
  configMap = {};
  const uuids = cfg.uuids || [];
  for (const id of Object.keys(cfg.paths || {})) {
    const entry = cfg.paths[id];
    const p = Array.isArray(entry) ? entry[0] : null;
    if (!p) continue;
    let uuid = id;
    if (/^\d+$/.test(id) && uuids[+id]) uuid = decodeUuid(uuids[+id]);
    configMap[path.basename(String(p))] = uuid;
  }
} catch (e) {
  configMap = null;
}
const mapped = {};
for (const key of keys) {
  const expected = metaMap[key];
  if (configMap && configMap[key] && configMap[key] !== expected) {
    die(`uuid mismatch for ${key}: meta=${expected} config=${configMap[key]}`);
  }
  mapped[key] = expected;
}

// --- report / plan ---
const nativeDir = path.join(bundleDir, 'native');
const importDir = path.join(bundleDir, 'import');
const report = {
  generated_at: new Date().toISOString(),
  build_root: buildRoot,
  bundle_dir: bundleDir,
  art_dir: artDir,
  scheme,
  with_pic_jpg: !!args['with-pic-jpg'],
  dry_run: !!args['dry-run'],
  verify_only: !!args.verify,
  source_dir: srcDir,
  files: [],
  notes: [],
};
const backupDir = args.backup ? path.join(outRoot, 'backup-native', new Date().toISOString().replace(/[:.]/g, '-')) : null;
if (backupDir) fs.mkdirSync(backupDir, { recursive: true });

function nativePath(uuid, ext) {
  return path.join(nativeDir, uuid.slice(0, 2), uuid + ext);
}
function importPath(uuid) {
  return path.join(importDir, uuid.slice(0, 2), uuid + '.json');
}
function backupFile(f, uuid) {
  if (!backupDir || !fs.existsSync(f)) return;
  const dst = path.join(backupDir, uuid + path.extname(f));
  if (!fs.existsSync(dst)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(f, dst);
  }
}
function getSize(file) {
  return fs.existsSync(file) ? fs.statSync(file).size : 0;
}

let totalBefore = 0;
let totalAfter = 0;
const errors = [];
for (const key of keys) {
  const uuid = mapped[key];
  const isPic = key === 'pic';
  const usePicJpg = isPic && !!args['with-pic-jpg'];
  if (isPic && !usePicJpg) {
    // Default: keep the original pic image exactly as built (PNG with alpha fix already applied).
    const curPng = nativePath(uuid, '.png');
    const curJpg = nativePath(uuid, '.jpg');
    const cur = fs.existsSync(curPng) ? curPng : fs.existsSync(curJpg) ? curJpg : null;
    if (!cur) {
      errors.push(`missing native file for pic (${uuid}) in ${nativeDir}`);
      report.files.push({ key, uuid, status: 'MISSING' });
      continue;
    }
    const b = getSize(cur);
    totalBefore += b;
    totalAfter += b;
    report.files.push({
      key,
      uuid,
      native: path.relative(buildRoot, cur),
      before: { file: path.basename(cur), bytes: b, sha256: sha256(cur) },
      after: { file: path.basename(cur), bytes: b, sha256: sha256(cur) },
      status: 'kept-original',
      note: 'pic kept as built; pass --with-pic-jpg to install the JPEG q95 4:4:4 version',
    });
    continue;
  }
  const srcFile = isPic
    ? path.join(artDir, 'pic.jpg')
    : path.join(artDir, key + '.png');
  if (!fs.existsSync(srcFile)) die('missing optimized file: ' + srcFile);
  const target = nativePath(uuid, usePicJpg ? '.jpg' : '.png');
  const other = nativePath(uuid, usePicJpg ? '.png' : '.jpg');
  let existing = fs.existsSync(target) ? target : fs.existsSync(other) ? other : null;
  if (!existing) {
    errors.push(`missing native file for ${key} (${uuid}) in ${nativeDir}`);
    report.files.push({ key, uuid, target: path.relative(buildRoot, target), status: 'MISSING' });
    continue;
  }
  const beforeFile = existing;
  const beforeBytes = getSize(beforeFile);
  const beforeSha = sha256(beforeFile);
  const srcSha = sha256(srcFile);
  const srcBytes = getSize(srcFile);
  totalBefore += beforeBytes;
  const entry = {
    key,
    uuid,
    native: path.relative(buildRoot, target),
    before: { file: path.basename(beforeFile), bytes: beforeBytes, sha256: beforeSha },
    after: { file: path.basename(target), bytes: srcBytes, sha256: srcSha },
  };
  const dimsBefore = pngSize(beforeFile);
  const dimsAfter = pngSize(srcFile);
  if (dimsBefore && dimsAfter && (dimsBefore.w !== dimsAfter.w || dimsBefore.h !== dimsAfter.h)) {
    errors.push(`dimension mismatch for ${key}: ${dimsBefore.w}x${dimsBefore.h} -> ${dimsAfter.w}x${dimsAfter.h}`);
  }
  let picFmtOk = true;
  if (usePicJpg) {
    const ip = importPath(uuid);
    if (fs.existsSync(ip)) {
      const ij = readJson(ip);
      picFmtOk = !!(Array.isArray(ij) && Array.isArray(ij[5]) && ij[5][0] && ij[5][0].fmt === '1');
    } else picFmtOk = false;
  }
  const already = existing === target && beforeSha === srcSha && picFmtOk;
  if (already) {
    entry.status = 'unchanged';
    totalAfter += beforeBytes;
    report.files.push(entry);
    continue;
  }
  if (args.verify) {
    entry.status = 'MISMATCH';
    totalAfter += beforeBytes;
    errors.push(`hash mismatch for ${key} (${path.relative(buildRoot, existing)})`);
    report.files.push(entry);
    continue;
  }
  if (args['dry-run']) {
    entry.status = 'would-replace';
    totalAfter += srcBytes;
    report.files.push(entry);
    continue;
  }
  backupFile(beforeFile, uuid);
  if (existing !== target) {
    // e.g. switching to pic.jpg: write new file then remove old
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(srcFile, target);
    if (fs.existsSync(existing)) fs.unlinkSync(existing);
  } else {
    fs.copyFileSync(srcFile, target);
  }
  if (usePicJpg || (isPic && !usePicJpg && fs.existsSync(nativePath(uuid, '.jpg')))) {
    // patch import json fmt: "0" (.png) <-> "1" (.jpg)
    if (isPic) {
      const ip = importPath(uuid);
      if (!fs.existsSync(ip)) die('missing import json: ' + ip);
      const ij = readJson(ip);
      const wantFmt = usePicJpg ? '1' : '0';
      // image import json shape: [1,0,0,["cc.ImageAsset"],0,[{"fmt":"0","w":0,"h":0},-1],[0],0,[],[],[]]
      let patched = false;
      if (Array.isArray(ij) && Array.isArray(ij[5]) && ij[5][0] && typeof ij[5][0] === 'object') {
        if (ij[5][0].fmt !== wantFmt) {
          ij[5][0].fmt = wantFmt;
          patched = true;
        }
      } else die('unexpected import json shape for pic: ' + ip);
      if (patched) {
        if (backupDir && !fs.existsSync(path.join(backupDir, uuid + '.import.json'))) {
          fs.copyFileSync(ip, path.join(backupDir, uuid + '.import.json'));
        }
        fs.writeFileSync(ip, JSON.stringify(ij), 'utf8');
        entry.importFmt = wantFmt;
      }
    }
  }
  entry.status = 'replaced';
  totalAfter += srcBytes;
  report.files.push(entry);
}

// --- launch page layers: write the pre-compressed launch PNG over the build-native ---
let launchBefore = 0;
let launchAfter = 0;
let launchReplaced = 0;
for (const entry of launchEntries) {
  const key = entry.key;
  const uuid = entry.uuid;
  const srcFile = path.join(launchArtDir, entry.file);
  const srcBytes = getSize(srcFile);
  const srcSha = sha256(srcFile);
  const target = nativePath(uuid, '.png');
  const other = nativePath(uuid, '.jpg');
  const existing = fs.existsSync(target) ? target : fs.existsSync(other) ? other : null;
  if (!existing) {
    errors.push(`missing native file for launch ${key} (${uuid}) in ${nativeDir}`);
    report.files.push({ kind: 'launch', launch: true, key, uuid, cadpa: !!entry.cadpa, target: path.relative(buildRoot, target), status: 'MISSING' });
    continue;
  }
  const beforeFile = existing;
  const beforeBytes = getSize(beforeFile);
  const beforeSha = sha256(beforeFile);
  launchBefore += beforeBytes;
  const entryOut = {
    kind: 'launch',
    launch: true,
    key,
    uuid,
    cadpa: !!entry.cadpa,
    compressor: entry.compressor || null,
    native: path.relative(buildRoot, target),
    before: { file: path.basename(beforeFile), bytes: beforeBytes, sha256: beforeSha },
    after: { file: path.basename(target), bytes: srcBytes, sha256: srcSha },
  };
  const dimsBefore = pngSize(beforeFile);
  const dimsAfter = pngSize(srcFile);
  if (dimsBefore && dimsAfter && (dimsBefore.w !== dimsAfter.w || dimsBefore.h !== dimsAfter.h)) {
    errors.push(`dimension mismatch for launch ${key}: ${dimsBefore.w}x${dimsBefore.h} -> ${dimsAfter.w}x${dimsAfter.h}`);
  }
  if (entry.cadpa && srcSha !== CADPA_EXPECTED_SHA256) {
    errors.push(`CADPA expected file hash mismatch for ${key}: ${srcSha}`);
  }
  const already = existing === target && beforeSha === srcSha;
  if (already) {
    entryOut.status = 'unchanged';
    totalAfter += beforeBytes;
    launchAfter += beforeBytes;
    report.files.push(entryOut);
    continue;
  }
  if (args.verify) {
    entryOut.status = 'MISMATCH';
    totalAfter += beforeBytes;
    launchAfter += beforeBytes;
    errors.push(
      entry.cadpa
        ? `CADPA build native hash mismatch for launch ${key} (${path.relative(buildRoot, existing)})`
        : `hash mismatch for launch ${key} (${path.relative(buildRoot, existing)})`
    );
    report.files.push(entryOut);
    continue;
  }
  if (args['dry-run']) {
    entryOut.status = 'would-replace';
    totalAfter += srcBytes;
    launchAfter += srcBytes;
    report.files.push(entryOut);
    continue;
  }
  backupFile(beforeFile, uuid);
  if (existing !== target) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(srcFile, target);
    if (fs.existsSync(existing)) fs.unlinkSync(existing);
  } else {
    fs.copyFileSync(srcFile, target);
  }
  const writtenSha = sha256(target);
  if (writtenSha !== srcSha) errors.push(`post-write hash mismatch for launch ${key}: ${writtenSha} != ${srcSha}`);
  if (entry.cadpa && writtenSha !== CADPA_EXPECTED_SHA256) errors.push(`CADPA build native hash mismatch for launch ${key}: ${writtenSha}`);
  entryOut.postWriteSha256 = writtenSha;
  entryOut.status = 'replaced';
  launchReplaced++;
  totalAfter += srcBytes;
  launchAfter += srcBytes;
  report.files.push(entryOut);
}
totalBefore += launchBefore;

// --- sanity: 27 original keys + launch layers, native count, sizes, budget ---
if (keys.length !== 27) errors.push('source art has ' + keys.length + ' keys, expected 27');
let mapleImageCount = 0;
try {
  mapleImageCount = Object.keys(require('./maple-ui-art.manifest.json').sprites || {}).length;
} catch {
  mapleImageCount = 0;
}
const launchCount = launchEntries.length;
if (launchCount !== LAUNCH_COUNT) errors.push('launch manifest has ' + launchCount + ' images, expected ' + LAUNCH_COUNT);
const nativeFiles = fs.existsSync(nativeDir)
  ? fs.readdirSync(nativeDir, { recursive: true }).filter((f) => /\.(png|jpe?g)$/i.test(f) && fs.statSync(path.join(nativeDir, f)).isFile())
  : [];
if (nativeFiles.length !== 27 + mapleImageCount + launchCount)
  errors.push(
    `native image count is ${nativeFiles.length}, expected ${27 + mapleImageCount + launchCount} ` +
      `(27 originals + ${mapleImageCount} 枫林 UI sprites + ${launchCount} launch sprites)`
  );
const cadpaNativeFile = nativePath(launchCadpa.uuid, '.png');
const cadpaNativeSha = fs.existsSync(cadpaNativeFile) ? sha256(cadpaNativeFile) : null;
const cadpaVerified = cadpaNativeSha === CADPA_EXPECTED_SHA256;
if (!args.verify && !args['dry-run'] && !cadpaVerified) {
  errors.push(`CADPA build native hash is ${cadpaNativeSha}, expected ${CADPA_EXPECTED_SHA256}`);
}
const subSize = fs.readdirSync(bundleDir, { recursive: true }).reduce((s, f) => {
  const p = path.join(bundleDir, f);
  return s + (fs.statSync(p).isFile() ? fs.statSync(p).size : 0);
}, 0);
const subFiles = fs.readdirSync(bundleDir, { recursive: true }).filter((f) => fs.statSync(path.join(bundleDir, f)).isFile());
const mainSize = buildRoot && fs.existsSync(buildRoot)
  ? fs.readdirSync(buildRoot, { recursive: true }).reduce((s, f) => {
      const p = path.join(buildRoot, f);
      if (!fs.statSync(p).isFile()) return s;
      if (path.resolve(p).startsWith(path.resolve(bundleDir) + path.sep)) return s;
      return s + fs.statSync(p).size;
    }, 0)
  : 0;
const budget = {
  native_before_bytes: totalBefore,
  native_after_bytes: totalAfter,
  launch_before_bytes: launchBefore,
  launch_after_bytes: launchAfter,
  bundle_dir_bytes_after: subSize,
  main_package_bytes: mainSize,
  total_package_bytes: mainSize + subSize,
  main_limit_bytes: 4 * 1024 * 1024,
  total_limit_bytes: 30 * 1024 * 1024,
};
for (const k of Object.keys(budget)) budget[k] = { bytes: budget[k], mib: +(budget[k] / 1048576).toFixed(3) };
report.budget = budget;
report.native_images = {
  original: 27,
  maple: mapleImageCount,
  launch: launchCount,
  expected: 27 + mapleImageCount + launchCount,
  actual: nativeFiles.length,
};
report.launch = {
  manifest: 'tools/launch-ui-art.manifest.json',
  count: launchCount,
  keys: launchEntries.map((e) => e.key),
  before_bytes: launchBefore,
  after_bytes: launchAfter,
  replaced: launchReplaced,
  generated_bytes: launchEntries.reduce((s, e) => s + getSize(path.join(launchArtDir, e.file)), 0),
  cadpa: {
    key: launchCadpa.key,
    uuid: launchCadpa.uuid,
    expectedSha256: CADPA_EXPECTED_SHA256,
    sourceSha256: sha256(path.join(launchSourceDir, launchCadpa.source)),
    outputSha256: sha256(path.join(launchArtDir, launchCadpa.file)),
    nativeSha256: cadpaNativeSha,
    verified: cadpaVerified,
  },
};
report.errors = errors;
report.status = errors.length ? (args.verify ? 'FAILED' : 'COMPLETED_WITH_ERRORS') : 'OK';
report.generated_bytes =
  keys.reduce((s, k) => s + (manifest && manifest.files && manifest.files[k] ? manifest.files[k].bytes : 0), 0) +
  launchEntries.reduce((s, e) => s + getSize(path.join(launchArtDir, e.file)), 0);

console.log('art bundle :', bundleDir);
console.log('art set    :', artDir, `(scheme ${scheme})`, '| pic JPEG:', args['with-pic-jpg'] ? 'YES' : 'no (kept original)');
console.log('keys       :', keys.length, '| launch:', launchCount, '| native images:', nativeFiles.length, `(27 + ${mapleImageCount} + ${launchCount})`);
console.log('native     :', (totalBefore / 1048576).toFixed(2), 'MiB ->', (totalAfter / 1048576).toFixed(2), 'MiB');
console.log('launch     :', launchCount, 'layers |', (launchBefore / 1048576).toFixed(2), 'MiB ->', (launchAfter / 1048576).toFixed(2), 'MiB | CADPA', cadpaVerified ? 'OK' : 'MISMATCH');
console.log('art bundle :', (subSize / 1048576).toFixed(2), 'MiB | main:', (mainSize / 1048576).toFixed(2), 'MiB | total:', ((mainSize + subSize) / 1048576).toFixed(2), 'MiB / 30 MiB limit');
for (const f of report.files) {
  const a = f.after || f.before || {};
  const b = f.before || {};
  console.log(
    `  ${f.key.padEnd(20)} ${f.status.padEnd(13)} ${(b.bytes || 0) + ' -> ' + (a.bytes || 0)} B  ${String(b.bytes || 0).padStart(9)} -> ${String(a.bytes || 0).padStart(9)}  sha ${String((a.sha256 || '').slice(0, 10))}`
  );
}
if (errors.length) {
  console.error('\nERRORS:');
  for (const e of errors) console.error('  -', e);
}
const reportPath = args.json || path.join(outRoot, args.verify ? 'verify-apply-report.json' : 'apply-report.json');
writeJson(reportPath, report);
console.log('\nreport:', reportPath);
if (errors.length) process.exit(args.verify ? 1 : 2);
