#!/usr/bin/env node
'use strict';

// Generate the editable Cocos Creator 3.8 prefab for the standalone launch page
// ("A cream board"): assets/art/launch/LaunchView.prefab + meta, plus the
// tooling manifest tools/launch-ui-prefab.manifest.json.
//
// Design sources of truth (never copied by hand here):
//   - assets/scripts/LaunchLayout.ts  -> 390x844 baseline geometry (compiled via esbuild)
//   - assets/scripts/LaunchCopy.ts    -> advice header/lines, rating title/body/close
//   - tools/launch-ui-art.manifest.json -> launch_* spriteFrame UUIDs (@f9941)
//   - tools/maple-ui-art.manifest.json  -> white/panel/btn_pill spriteFrame UUIDs + font
//   - assets/art/maple/fonts/mimi-rounded-subset.ttf.meta -> TTF UUID
//   - assets/scripts/LaunchView.ts.meta   -> component script UUID (compressed into __type__)
//
// Node tree contract (LaunchView.ts accesses these exact names):
//   LaunchView (anchor [0,1], 390x844, LaunchView script)
//     Backdrop       launch_board     390x844
//     Title          launch_title     376x215.95897
//     Cats           launch_four_cats 390x288
//     Gold           launch_gold      80x80
//     StartButton    container 310x145.3125, anchor center
//       Normal       launch_button       310x145.3125, local (0,0), active
//       Pressed      launch_button_down  310x145.3125, local (0,0), inactive
//     AdviceHeader   Label 12   #70432B  (LaunchCopy.advice.header)
//     AdviceLine1    Label 10.8 #6A422C  (LaunchCopy.advice.lines[0])
//     AdviceLine2    Label 10.8 #6A422C  (LaunchCopy.advice.lines[1])
//     Rating         launch_cadpa8      46.6667x60
//     Modal          full-page group, anchor [0,1], local (0,0), inactive
//       ModalDim     maple/white  #000000 a158  390x844
//       ModalPanel   maple/panel                304x499.052
//       ModalTitle   Label 24 #6D3A1D           240x34
//       ModalBadge   launch_cadpa8              46.6667x60
//       ModalBody    Label 14/27 #6A422C        264x109, 4 lines joined with "\n"
//       ModalClose   container 156x48, anchor center
//         Btn        maple/btn_pill #A75A32     156x48, local (0,0)
//         CloseLabel Label 18 #FFF8DF           156x48, local (0,0)
//
// LaunchView.applyPlace() calls setRect()/setCenter() on these nodes with
// page-absolute centres, so Modal is a page-sized group at local (0,0) and its
// descendants are stored with page-absolute centres (same pattern as the
// Selector group in HomeView.prefab). StartButton/ModalClose are centre-anchored
// containers whose children stay at local (0,0) so scaling them keeps both
// states/art aligned.
//
// The prefab is visual only: no cc.Button / cc.BlockInputEvents / cc.Widget, so
// the App/LaunchUI state machine on the FourPaws layer keeps owning all touch,
// modal-exclusive and multi-touch rules.
//
// Usage:
//   node tools/launch-ui-prefab.cjs            generate files + run static checks
//   node tools/launch-ui-prefab.cjs --check    verify files against current sources (no writes)
//   node tools/launch-ui-prefab.cjs --help
//
// The generator is deterministic (stable UUIDs, stable fileIds, no timestamps),
// so re-running it with unchanged inputs produces byte-identical files.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const CHECK_ONLY = process.argv.includes('--check');
const SHOW_HELP = process.argv.includes('--help') || process.argv.includes('-h');

// ------------------------------------------------------------------ constants
const REL = {
  launchDir: 'assets/art/launch',
  prefab: 'assets/art/launch/LaunchView.prefab',
  prefabMeta: 'assets/art/launch/LaunchView.prefab.meta',
  dirMeta: 'assets/art/launch.meta',
  manifest: 'tools/launch-ui-prefab.manifest.json',
  launchArtManifest: 'tools/launch-ui-art.manifest.json',
  mapleArtManifest: 'tools/maple-ui-art.manifest.json',
  fontMeta: 'assets/art/maple/fonts/mimi-rounded-subset.ttf.meta',
  fontAsset: 'assets/art/maple/fonts/mimi-rounded-subset.ttf',
  scriptsDir: 'assets/scripts',
};

const PREFAB_NAME = 'LaunchView';
const DESIGN = { width: 390, height: 844, safeArea: { left: 0, top: 0, right: 390, bottom: 844 } };
const LAYER = 33554432;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

const LAUNCH_KEYS = [
  'launch_board',
  'launch_title',
  'launch_four_cats',
  'launch_gold',
  'launch_button',
  'launch_button_down',
  'launch_cadpa8',
];
const MAPLE_KEYS = ['white', 'panel', 'btn_pill'];
const SCRIPT_ORDER = ['LaunchCopy', 'LaunchLayout', 'LaunchUI', 'LaunchView'];
const EXPECTED_FONT_UUID = 'fcec3719-1ac1-435a-8b00-aff51561b3cb';
const EXPECTED_PREFAB_META_VERSION = '1.1.27';
const EXPECTED_SCRIPT_META_VERSION = '4.0.24';
const ADVICE_ROW_HEIGHT = 20;
const ADVICE_LINE_HEIGHT = 16;
const MODAL_TITLE_LINE_HEIGHT = 34;
const MODAL_CLOSE_LINE_HEIGHT = 26;

// Sprites expected in the prefab: node -> runtime resource key + tint.
const SPRITE_CONTRACT = {
  Backdrop: { key: 'launch_board', color: '#ffffff', alpha: 255 },
  Title: { key: 'launch_title', color: '#ffffff', alpha: 255 },
  Cats: { key: 'launch_four_cats', color: '#ffffff', alpha: 255 },
  Gold: { key: 'launch_gold', color: '#ffffff', alpha: 255 },
  Normal: { key: 'launch_button', color: '#ffffff', alpha: 255 },
  Pressed: { key: 'launch_button_down', color: '#ffffff', alpha: 255 },
  Rating: { key: 'launch_cadpa8', color: '#ffffff', alpha: 255 },
  ModalDim: { key: 'white', color: '#000000', alpha: 158 },
  ModalPanel: { key: 'panel', color: '#ffffff', alpha: 255 },
  ModalBadge: { key: 'launch_cadpa8', color: '#ffffff', alpha: 255 },
  Btn: { key: 'btn_pill', color: '#A75A32', alpha: 255 },
};

const EXPECTED_TREE = {
  LaunchView: ['Backdrop', 'Title', 'Cats', 'Gold', 'StartButton', 'AdviceHeader', 'AdviceLine1', 'AdviceLine2', 'Rating', 'Modal'],
  StartButton: ['Normal', 'Pressed'],
  Modal: ['ModalDim', 'ModalPanel', 'ModalTitle', 'ModalBadge', 'ModalBody', 'ModalClose'],
  ModalClose: ['Btn', 'CloseLabel'],
};

const COMPONENT_TYPES = ['cc.UITransform', 'cc.Sprite', 'cc.Label'];
const FORBIDDEN_COMPONENT_TYPES = [
  'cc.Button',
  'cc.BlockInputEvents',
  'cc.Widget',
  'cc.Mask',
  'cc.ScrollView',
  'cc.Toggle',
  'cc.UIOpacity',
  'cc.TouchInput',
];
const SAFE_OBJECT_TYPES = [
  'cc.Prefab',
  'cc.Node',
  'cc.PrefabInfo',
  'cc.CompPrefabInfo',
  'cc.UITransform',
  'cc.Sprite',
  'cc.Label',
  'cc.Color',
  'cc.Size',
  'cc.Vec2',
  'cc.Vec3',
  'cc.Quat',
];
// Note: "AdviceHeader"/"AdviceLine1"/"AdviceLine2" are required contract node
// names, so only image-like advice references are forbidden here; the 7-PNG
// directory allowlist and sprite allowlist below catch any advice art layer.
const FORBIDDEN_TEXT_TOKENS = [
  'wood',
  'cgigc',
  'reference',
  'preview',
  'launch-board-approved',
  'board-launch',
  'advice.png',
  'advice_',
  'launch_advice',
];

// Approved 390x844 baseline (see docs/ui/launch-board-handoff.md and the task
// card). These are checked against LaunchLayout's computed base geometry, then
// the prefab transforms are checked against LaunchLayout.
const BASELINE_CONTRACT = {
  title: { cx: 195, cy: 189.9795, w: 376, h: 215.95897 },
  cats: { cx: 195, cy: 420, w: 390, h: 288 },
  gold: { cx: 195, cy: 331, w: 80, h: 80 },
  startButton: { cx: 195, cy: 615.65625, w: 310, h: 145.3125 },
  adviceLineY: [763, 781, 797],
  adviceWidth: 344,
  rating: { cx: 35.3333, cy: 84, w: 46.6667, h: 60 },
  panelTop: 172.474,
  modalDim: { cx: 195, cy: 422, w: 390, h: 844 },
  modalPanel: { cx: 195, cy: 422, w: 304, h: 499.052 },
  modalTitle: { cx: 195, cy: 226.474, w: 240, h: 34 },
  modalBadge: { cx: 195, cy: 300.474, w: 46.6667, h: 60 },
  modalBody: { cx: 195, cy: 399.974, w: 264, minH: 108, maxH: 112 },
  modalClose: { cx: 195, cy: 593.474, w: 156, h: 48 },
  bodyLineStep: 27,
};

// ------------------------------------------------------------------ utilities
const abs = (rel) => path.join(ROOT, rel);
const toPosix = (p) => p.split(path.sep).join('/');
const readText = (rel) => fs.readFileSync(abs(rel), 'utf8');
const readJson = (rel) => {
  const file = abs(rel);
  if (!fs.existsSync(file)) throw new Error('missing ' + rel);
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
};
function writeUtf8(rel, text) {
  const file = abs(rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const r6 = (value) => Math.round(Number(value) * 1e6) / 1e6;
const hasBom = (text) => text.length > 0 && text.charCodeAt(0) === 0xfeff;
const near = (actual, expected, tol, label) => {
  assert(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    label + ': expected ' + expected + ' +/- ' + tol + ', got ' + actual
  );
};
const centerX = (rect) => rect.x + rect.w / 2;
const centerY = (rect) => rect.y + rect.h / 2;

const stableUuid = (key) => {
  const h = crypto.createHash('sha256').update('mimi-launch-prefab:' + key).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
};
const compressUuid = (uuid) => {
  const hex = String(uuid).replace(/-/g, '');
  if (!/^[0-9a-fA-F]{32}$/.test(hex)) throw new Error('invalid UUID: ' + uuid);
  let out = hex.slice(0, 5);
  for (let i = 5; i < 32; i += 3) {
    const value = parseInt(hex.slice(i, i + 3), 16);
    out += ALPHABET[value >> 6] + ALPHABET[value & 63];
  }
  return out;
};
const colorObj = (hex, alpha = 255) => {
  const h = String(hex || '#ffffff').replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error('invalid colour: ' + hex);
  return {
    __type__: 'cc.Color',
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
    a: alpha,
  };
};
const assertColor = (actual, hex, alpha, label) => {
  const want = colorObj(hex, alpha);
  assert(actual && actual.__type__ === 'cc.Color', label + ': missing cc.Color');
  assert.equal(actual.r, want.r, label + ' r');
  assert.equal(actual.g, want.g, label + ' g');
  assert.equal(actual.b, want.b, label + ' b');
  assert.equal(actual.a, want.a, label + ' a');
};

const PREFAB_UUID = stableUuid('prefab:' + PREFAB_NAME);

// --------------------------------------------------------------- script metas
// LaunchCopy/LaunchLayout/LaunchUI/LaunchView are new scripts; Cocos would
// otherwise assign random UUIDs at import time and the prefab component would
// fail to bind. Lead authorised this generator to create the four stable
// typescript metas when missing (existing metas are never overwritten). Only
// LaunchView's UUID is referenced by the prefab.
function ensureScriptMetas(write) {
  const entries = {};
  const missing = [];
  for (const name of SCRIPT_ORDER) {
    const tsRel = REL.scriptsDir + '/' + name + '.ts';
    if (!fs.existsSync(abs(tsRel))) throw new Error('missing script source ' + tsRel);
    const metaRel = tsRel + '.meta';
    const stable = stableUuid('script:' + name + '.ts');
    if (fs.existsSync(abs(metaRel))) {
      const meta = readJson(metaRel);
      if (!meta || meta.importer !== 'typescript' || typeof meta.uuid !== 'string' || !/^[0-9a-fA-F-]{36}$/.test(meta.uuid)) {
        throw new Error('invalid typescript meta ' + metaRel);
      }
      entries[name] = { name, uuid: meta.uuid, stableUuid: stable, meta: metaRel, exists: true };
    } else if (write) {
      const meta = {
        ver: EXPECTED_SCRIPT_META_VERSION,
        importer: 'typescript',
        imported: true,
        uuid: stable,
        files: [],
        subMetas: {},
        userData: {},
      };
      writeUtf8(metaRel, JSON.stringify(meta, null, 2) + '\n');
      entries[name] = { name, uuid: stable, stableUuid: stable, meta: metaRel, exists: true, created: true };
    } else {
      missing.push(metaRel);
      entries[name] = { name, uuid: stable, stableUuid: stable, meta: metaRel, exists: false, created: false };
    }
  }
  return { entries, missing };
}

// ---------------------------------------------------------- source compilation
function compileLaunchScripts() {
  for (const name of ['LaunchCopy', 'LaunchLayout']) {
    if (!fs.existsSync(abs(REL.scriptsDir + '/' + name + '.ts'))) throw new Error('missing ' + REL.scriptsDir + '/' + name + '.ts');
  }
  let code;
  try {
    code = buildSync({
      stdin: {
        contents: ['LaunchCopy', 'LaunchLayout'].map((name) => 'export * from "./assets/scripts/' + name + '";').join('\n'),
        resolveDir: ROOT,
      },
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      logLevel: 'silent',
    }).outputFiles[0].text;
  } catch (error) {
    throw new Error('failed to compile LaunchCopy/LaunchLayout with esbuild: ' + (error && error.message ? error.message : error));
  }
  const mod = { exports: {} };
  new Function('module', 'exports', code)(mod, mod.exports);
  return mod.exports;
}

// ------------------------------------------------------------- input loading
function resolveSpriteResource(kind, key, entry, problems) {
  const fail = (msg) => problems.push(kind + '/' + key + ': ' + msg);
  if (!entry || typeof entry !== 'object') {
    fail('missing manifest entry');
    return null;
  }
  const uuid = entry.uuid;
  const spriteFrame = entry.spriteFrame;
  if (typeof uuid !== 'string' || !/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(uuid)) {
    fail('invalid uuid ' + uuid);
    return null;
  }
  if (spriteFrame !== uuid + '@f9941') {
    fail('spriteFrame must be uuid@f9941, got ' + spriteFrame);
    return null;
  }
  const file = typeof entry.file === 'string' && entry.file ? entry.file : key + '.png';
  if (path.basename(file) !== file || !/^[a-z0-9_]+\.png$/.test(file)) {
    fail('unexpected file name ' + file);
    return null;
  }
  const dir = kind === 'launch' ? REL.launchDir : 'assets/art/maple';
  const fileRel = dir + '/' + file;
  if (entry.outputPath && entry.outputPath !== fileRel) fail('outputPath ' + entry.outputPath + ' != ' + fileRel);
  const metaRel = fileRel + '.meta';
  if (!fs.existsSync(abs(metaRel))) {
    fail('missing image meta ' + metaRel);
    return null;
  }
  if (!fs.existsSync(abs(fileRel))) {
    fail('missing image file ' + fileRel);
    return null;
  }
  let meta;
  try {
    meta = readJson(metaRel);
  } catch (error) {
    fail('unreadable image meta ' + metaRel + ': ' + error.message);
    return null;
  }
  if (meta.uuid !== uuid) fail('meta uuid ' + meta.uuid + ' != manifest uuid ' + uuid);
  const sub = meta.subMetas && meta.subMetas.f9941;
  if (!sub || sub.uuid !== spriteFrame || sub.importer !== 'sprite-frame') {
    fail('meta has no matching @f9941 sprite-frame sub-meta');
  }
  const png = fs.readFileSync(abs(fileRel));
  if (!(png.length > 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47)) {
    fail('not a PNG file: ' + fileRel);
  }
  for (const field of ['width', 'height', 'displayWidth', 'displayHeight']) {
    if (!Number.isFinite(entry[field]) || entry[field] <= 0) fail('missing/invalid ' + field);
  }
  return {
    key,
    kind,
    uuid,
    spriteFrame,
    file: fileRel,
    meta: metaRel,
    width: entry.width,
    height: entry.height,
    displayWidth: entry.displayWidth,
    displayHeight: entry.displayHeight,
  };
}

function buildLabelContract(copy, bodyStep) {
  return {
    AdviceHeader: { text: copy.advice.header, fontSize: 12, lineHeight: ADVICE_LINE_HEIGHT, color: '#70432B', rows: 1 },
    AdviceLine1: { text: copy.advice.lines[0], fontSize: 10.8, lineHeight: ADVICE_LINE_HEIGHT, color: '#6A422C', rows: 1 },
    AdviceLine2: { text: copy.advice.lines[1], fontSize: 10.8, lineHeight: ADVICE_LINE_HEIGHT, color: '#6A422C', rows: 1 },
    ModalTitle: { text: copy.rating.title, fontSize: 24, lineHeight: MODAL_TITLE_LINE_HEIGHT, color: '#6D3A1D', rows: 1 },
    ModalBody: { text: copy.rating.body.join('\n'), fontSize: 14, lineHeight: bodyStep, color: '#6A422C', rows: copy.rating.body.length },
    CloseLabel: { text: copy.rating.close, fontSize: 18, lineHeight: MODAL_CLOSE_LINE_HEIGHT, color: '#FFF8DF', rows: 1 },
  };
}

function loadInputs(scriptMetas) {
  const problems = [];
  const need = (cond, msg) => {
    if (!cond) problems.push(msg);
  };

  let launchManifest;
  let mapleManifest;
  let fontMeta;
  let compiled;
  try {
    launchManifest = readJson(REL.launchArtManifest);
    mapleManifest = readJson(REL.mapleArtManifest);
    fontMeta = readJson(REL.fontMeta);
    compiled = compileLaunchScripts();
  } catch (error) {
    throw new Error('cannot load build inputs: ' + error.message);
  }

  // --- font
  need(fontMeta && fontMeta.uuid === EXPECTED_FONT_UUID, 'font meta uuid must be ' + EXPECTED_FONT_UUID + ', got ' + (fontMeta && fontMeta.uuid));
  need(fontMeta && fontMeta.importer === 'ttf-font', 'font meta importer must be ttf-font');
  need(fs.existsSync(abs(REL.fontAsset)), 'missing font asset ' + REL.fontAsset);
  need(launchManifest.font && launchManifest.font.uuid === EXPECTED_FONT_UUID, 'launch-ui-art manifest font uuid mismatch');
  need(mapleManifest.font && mapleManifest.font.uuid === EXPECTED_FONT_UUID, 'maple-ui-art manifest font uuid mismatch');

  // --- launch sprites (7 runtime layers, no reference/advice/wood art)
  const resources = {};
  need(launchManifest.sprites && typeof launchManifest.sprites === 'object', 'launch-ui-art manifest has no sprites map');
  need(mapleManifest.sprites && typeof mapleManifest.sprites === 'object', 'maple-ui-art manifest has no sprites map');
  for (const key of LAUNCH_KEYS) {
    const entry = launchManifest.sprites && launchManifest.sprites[key];
    const res = resolveSpriteResource('launch', key, entry, problems);
    if (res) resources[key] = res;
    const mirrored = launchManifest.images && launchManifest.images[key];
    if (entry && mirrored && mirrored.spriteFrame !== entry.spriteFrame) {
      problems.push('launch/' + key + ': images/sprites spriteFrame mismatch');
    }
  }
  for (const key of MAPLE_KEYS) {
    const entry = mapleManifest.sprites && mapleManifest.sprites[key];
    const res = resolveSpriteResource('maple', key, entry, problems);
    if (res) resources[key] = res;
  }

  // --- directory meta (owned by asset-builder; only validate when present)
  const dirMeta = launchManifest.directoryMeta;
  if (dirMeta && dirMeta.file && fs.existsSync(abs(REL.dirMeta))) {
    const meta = readJson(REL.dirMeta);
    need(meta.importer === 'directory', 'launch.meta importer must be directory');
    if (dirMeta.uuid) need(meta.uuid === dirMeta.uuid, 'launch.meta uuid ' + meta.uuid + ' != manifest ' + dirMeta.uuid);
  }

  // --- LaunchCopy shape
  const copy = compiled.LAUNCH_COPY;
  need(copy && typeof copy === 'object', 'LaunchCopy.ts did not export LAUNCH_COPY');
  const safeCopy = copy || {};
  need(safeCopy.advice && typeof safeCopy.advice.header === 'string' && safeCopy.advice.header.length > 0, 'LaunchCopy.advice.header missing');
  need(Array.isArray(safeCopy.advice && safeCopy.advice.lines) && safeCopy.advice.lines.length === 2, 'LaunchCopy.advice.lines must have 2 lines');
  need(
    Array.isArray(safeCopy.advice && safeCopy.advice.lines) &&
      safeCopy.advice.lines.every((line) => typeof line === 'string' && line.length > 0 && !line.includes('\n')),
    'LaunchCopy.advice.lines must be non-empty single-line strings'
  );
  need(safeCopy.rating && typeof safeCopy.rating.title === 'string' && safeCopy.rating.title.length > 0, 'LaunchCopy.rating.title missing');
  need(
    Array.isArray(safeCopy.rating && safeCopy.rating.body) && safeCopy.rating.body.length === 4,
    'LaunchCopy.rating.body must have 4 lines'
  );
  need(
    Array.isArray(safeCopy.rating && safeCopy.rating.body) &&
      safeCopy.rating.body.every((line) => typeof line === 'string' && line.length > 0 && !line.includes('\n')),
    'LaunchCopy.rating.body must be non-empty single-line strings'
  );
  need(safeCopy.rating && typeof safeCopy.rating.close === 'string' && safeCopy.rating.close.length > 0, 'LaunchCopy.rating.close missing');

  // --- LaunchLayout baseline (390x844)
  let base;
  try {
    base = compiled.launchLayout({ width: DESIGN.width, height: DESIGN.height, safeArea: DESIGN.safeArea });
  } catch (error) {
    problems.push('launchLayout() failed: ' + error.message);
  }
  const finiteRect = (rect, name) => {
    if (!rect || !['x', 'y', 'w', 'h'].every((k) => Number.isFinite(rect[k])) || rect.w <= 0 || rect.h <= 0) {
      problems.push('LaunchLayout.' + name + ' is not a finite positive rect');
      return false;
    }
    return true;
  };
  const bodyStepRaw = Number(compiled.LAUNCH_MODAL_BODY_STEP);
  const bodyStep = Number.isFinite(bodyStepRaw) && bodyStepRaw > 0 ? bodyStepRaw : 27;
  if (base) {
    need(base.w === DESIGN.width && base.h === DESIGN.height, 'launchLayout must be evaluated at 390x844');
    for (const name of ['backdrop', 'title', 'cats', 'fish', 'button', 'advice', 'rating']) finiteRect(base[name], name);
    need(Array.isArray(base.adviceLineY) && base.adviceLineY.length === 3 && base.adviceLineY.every(Number.isFinite), 'LaunchLayout.adviceLineY must have 3 finite entries');
    if (base.modal) {
      for (const name of ['dim', 'panel', 'title', 'badge', 'body', 'close']) finiteRect(base.modal[name], 'modal.' + name);
      need(Array.isArray(base.modal.bodyLines) && base.modal.bodyLines.every(Number.isFinite), 'LaunchLayout.modal.bodyLines missing');
      need(base.modal.bodyLines && base.modal.bodyLines.length === (safeCopy.rating && safeCopy.rating.body ? safeCopy.rating.body.length : 0), 'LaunchLayout.modal.bodyLines must match LaunchCopy.rating.body');
      need(Number.isFinite(base.modal.scale) && base.modal.scale > 0, 'LaunchLayout.modal.scale invalid');
      if (base.modal.bodyLines && base.modal.bodyLines.length > 1) {
        for (let i = 1; i < base.modal.bodyLines.length; i++) {
          need(Math.abs(base.modal.bodyLines[i] - base.modal.bodyLines[i - 1] - bodyStep) < 1e-6, 'LaunchLayout body line spacing must equal LAUNCH_MODAL_BODY_STEP');
        }
        if (base.modal.body && Number.isFinite(centerY(base.modal.body))) {
          const mid = (base.modal.bodyLines[0] + base.modal.bodyLines[base.modal.bodyLines.length - 1]) / 2;
          need(Math.abs(centerY(base.modal.body) - mid) < 1e-6, 'LaunchLayout.modal.body must be centred on bodyLines');
        }
      }
    } else {
      problems.push('LaunchLayout.modal missing');
    }
  }

  if (problems.length) {
    throw new Error('input validation failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  }

  const view = scriptMetas.entries.LaunchView;
  return {
    copy,
    base,
    bodyStep,
    launchManifest,
    mapleManifest,
    font: {
      uuid: fontMeta.uuid,
      family: (launchManifest.font && launchManifest.font.family) || (mapleManifest.font && mapleManifest.font.family) || 'MimiRoundedSubset',
      asset: REL.fontAsset,
      meta: REL.fontMeta,
    },
    resources,
    labelContract: buildLabelContract(copy, bodyStep),
    launchViewScript: {
      name: 'LaunchView',
      uuid: view.uuid,
      compressedUuid: compressUuid(view.uuid),
      meta: view.meta,
    },
  };
}

// ------------------------------------------------------------------- spec tree
// Page coordinates: origin top-left, x right, y down. The prefab builder turns
// them into local positions (root anchor [0,1]: local x = page x, local y = -page y;
// children of centre-anchored containers stay at local (0,0)).
function buildSpec(inputs) {
  const base = inputs.base;
  const m = base.modal;
  const labels = inputs.labelContract;
  const at = (rect) => ({ x: centerX(rect), y: centerY(rect), w: rect.w, h: rect.h });
  const centered = (x, y, w, h) => ({ x: x - w / 2, y: y - h / 2, w, h });
  const labelSpec = (name, rect) => {
    const style = labels[name];
    return {
      name,
      ...at(rect),
      anchor: [0.5, 0.5],
      kind: 'label',
      label: { text: style.text, fontSize: style.fontSize, lineHeight: style.lineHeight, color: style.color, overflow: 1, wrap: false },
    };
  };
  const spriteSpec = (name, key, rect, extra) => ({
    name,
    ...at(rect),
    kind: 'sprite',
    sprite: key,
    ...(extra || {}),
  });

  const buttonRect = base.button;
  const buttonCx = centerX(buttonRect);
  const buttonCy = centerY(buttonRect);
  const closeRect = m.close;
  const closeCx = centerX(closeRect);
  const closeCy = centerY(closeRect);
  const adviceRect = (index) => centered(centerX(base.advice), base.adviceLineY[index], base.advice.w, ADVICE_ROW_HEIGHT);

  const startChildren = [
    spriteSpec('Normal', 'launch_button', centered(buttonCx, buttonCy, buttonRect.w, buttonRect.h), { anchor: [0.5, 0.5], active: true }),
    spriteSpec('Pressed', 'launch_button_down', centered(buttonCx, buttonCy, buttonRect.w, buttonRect.h), { anchor: [0.5, 0.5], active: false }),
  ];
  const closeChildren = [
    spriteSpec('Btn', 'btn_pill', centered(closeCx, closeCy, closeRect.w, closeRect.h), { anchor: [0.5, 0.5], color: '#A75A32', alpha: 255 }),
    labelSpec('CloseLabel', centered(closeCx, closeCy, closeRect.w, closeRect.h)),
  ];
  const modalChildren = [
    spriteSpec('ModalDim', 'white', m.dim, { color: '#000000', alpha: 158 }),
    spriteSpec('ModalPanel', 'panel', m.panel),
    labelSpec('ModalTitle', m.title),
    spriteSpec('ModalBadge', 'launch_cadpa8', m.badge),
    labelSpec('ModalBody', m.body),
    {
      name: 'ModalClose',
      ...at(closeRect),
      anchor: [0.5, 0.5],
      children: closeChildren,
    },
  ];

  const rootChildren = [
    spriteSpec('Backdrop', 'launch_board', base.backdrop),
    spriteSpec('Title', 'launch_title', base.title),
    spriteSpec('Cats', 'launch_four_cats', base.cats),
    spriteSpec('Gold', 'launch_gold', base.fish),
    {
      name: 'StartButton',
      ...at(buttonRect),
      anchor: [0.5, 0.5],
      children: startChildren,
    },
    labelSpec('AdviceHeader', adviceRect(0)),
    labelSpec('AdviceLine1', adviceRect(1)),
    labelSpec('AdviceLine2', adviceRect(2)),
    spriteSpec('Rating', 'launch_cadpa8', base.rating),
    {
      name: 'Modal',
      x: 0,
      y: 0,
      w: DESIGN.width,
      h: DESIGN.height,
      anchor: [0, 1],
      active: false,
      children: modalChildren,
    },
  ];

  return {
    name: PREFAB_NAME,
    x: 0,
    y: 0,
    w: DESIGN.width,
    h: DESIGN.height,
    anchor: [0, 1],
    script: 'LaunchView',
    children: rootChildren,
  };
}

// ------------------------------------------------------------- prefab builder
// Mirrors the serialized shape used by tools/maple-ui-prefab.cjs (verified in
// Creator 3.8.8 / WeChat), limited to cc.Prefab/Node/UITransform/Sprite/Label
// plus the LaunchView script component.
function buildPrefab(inputs) {
  const arr = [
    {
      __type__: 'cc.Prefab',
      _name: PREFAB_NAME,
      _objFlags: 0,
      _native: '',
      data: { __id__: 1 },
      optimizationPolicy: 0,
      asyncLoadAssets: false,
      persistent: false,
    },
  ];
  let fileCounter = 0;
  const nextFileId = () => crypto.createHash('sha256').update('mimi-launch-file:' + ++fileCounter).digest('hex').slice(0, 22);
  const prefabInfo = () => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.PrefabInfo', root: { __id__: 1 }, asset: { __id__: 0 }, fileId: nextFileId() });
    return { __id__: idx };
  };
  const compInfo = () => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.CompPrefabInfo', fileId: nextFileId() });
    return { __id__: idx };
  };
  const finishComp = (nodeIdx, comp, idx) => {
    comp.node = { __id__: nodeIdx };
    comp._enabled = true;
    comp.__prefab = compInfo();
    comp._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
    return idx;
  };

  const addUI = (nodeIdx, spec) => {
    const anchor = spec.anchor || [0.5, 0.5];
    const comp = {
      __type__: 'cc.UITransform',
      _name: '',
      _objFlags: 0,
      _priority: 0,
      _contentSize: { __type__: 'cc.Size', width: r6(spec.w), height: r6(spec.h) },
      _anchorPoint: { __type__: 'cc.Vec2', x: anchor[0], y: anchor[1] },
    };
    const idx = arr.length;
    arr.push(comp);
    return finishComp(nodeIdx, comp, idx);
  };
  const addSprite = (nodeIdx, spec) => {
    const res = inputs.resources[spec.sprite];
    if (!res) throw new Error('missing sprite resource ' + spec.sprite);
    const comp = {
      __type__: 'cc.Sprite',
      _name: '',
      _objFlags: 0,
      _srcBlendFactor: 2,
      _dstBlendFactor: 4,
      _color: colorObj(spec.color || '#ffffff', spec.alpha == null ? 255 : spec.alpha),
      _sharedMaterial: null,
      _spriteFrame: { __uuid__: res.spriteFrame },
      _type: 0,
      _fillType: 0,
      _sizeMode: 0,
      _fillCenter: { __type__: 'cc.Vec2', x: 0, y: 0 },
      _fillStart: 0,
      _fillRange: 0,
      _isTrimmedMode: true,
      _useGrayscale: false,
      _atlas: null,
    };
    const idx = arr.length;
    arr.push(comp);
    return finishComp(nodeIdx, comp, idx);
  };
  const addLabel = (nodeIdx, spec) => {
    const ld = spec.label;
    const comp = {
      __type__: 'cc.Label',
      _name: '',
      _objFlags: 0,
      _visFlags: 0,
      _customMaterial: null,
      _srcBlendFactor: 2,
      _dstBlendFactor: 4,
      _color: colorObj(ld.color || '#ffffff'),
      _useOriginalSize: false,
      _string: String(ld.text == null ? '' : ld.text),
      _horizontalAlign: 1,
      _verticalAlign: 1,
      _actualFontSize: ld.fontSize,
      _fontSize: ld.fontSize,
      _fontFamily: 'Arial',
      _lineHeight: ld.lineHeight,
      _overflow: ld.overflow == null ? 1 : ld.overflow,
      _enableWrapText: !!ld.wrap,
      _font: { __uuid__: inputs.font.uuid },
      _isSystemFontUsed: false,
      _spacingX: 0,
      _isItalic: false,
      _isBold: false,
      _isUnderline: false,
      _underlineHeight: 2,
      _cacheMode: 0,
      _enableOutline: false,
      _outlineColor: colorObj('#000000'),
      _outlineWidth: 0,
      _enableShadow: false,
      _shadowColor: colorObj('#000000'),
      _shadowOffset: { __type__: 'cc.Vec2', x: 0, y: 0 },
      _shadowBlur: 0,
    };
    const idx = arr.length;
    arr.push(comp);
    return finishComp(nodeIdx, comp, idx);
  };
  const addScript = (nodeIdx, scriptName) => {
    if (scriptName !== 'LaunchView') throw new Error('unexpected script ' + scriptName);
    const comp = {
      __type__: inputs.launchViewScript.compressedUuid,
      _name: '',
      _objFlags: 0,
    };
    const idx = arr.length;
    arr.push(comp);
    return finishComp(nodeIdx, comp, idx);
  };

  const rootSpec = buildSpec(inputs);
  const buildNode = (spec, parentIdx, parentX, parentY) => {
    const idx = arr.length;
    const x = r6(spec.x);
    const y = r6(spec.y);
    const px = r6(parentX);
    const py = r6(parentY);
    const node = {
      __type__: 'cc.Node',
      _name: spec.name,
      _objFlags: 0,
      _parent: parentIdx == null ? null : { __id__: parentIdx },
      _children: [],
      _active: spec.active !== false,
      _components: [],
      _prefab: null,
      _lpos: { __type__: 'cc.Vec3', x: r6(x - px), y: r6(py - y), z: 0 },
      _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 },
      _lscale: { __type__: 'cc.Vec3', x: 1, y: 1, z: 1 },
      _mobility: 0,
      _layer: LAYER,
      _euler: { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 },
      _id: '',
    };
    arr.push(node);
    node._prefab = prefabInfo();
    addUI(idx, spec);
    if (spec.kind === 'label') addLabel(idx, spec);
    else if (spec.kind === 'sprite') addSprite(idx, spec);
    if (spec.script) addScript(idx, spec.script);
    for (const child of spec.children || []) {
      const childIdx = buildNode(child, idx, x, y);
      node._children.push({ __id__: childIdx });
    }
    return idx;
  };

  const rootIdx = buildNode(rootSpec, null, 0, 0);
  if (rootIdx !== 1) throw new Error('root node must be at index 1');
  arr[1]._parent = null;
  return arr;
}

function buildPrefabMeta() {
  return {
    ver: EXPECTED_PREFAB_META_VERSION,
    importer: 'prefab',
    imported: true,
    uuid: PREFAB_UUID,
    files: ['.json'],
    subMetas: {},
    userData: { syncNodeName: PREFAB_NAME },
  };
}

// --------------------------------------------------------------- static checks
// Checks operate on a parsed prefab and the compiled sources/manifests only.
// They double as the acceptance audit: node names/tree, transforms against
// LaunchLayout, design baseline, sprite/label/font/script bindings, no
// reference art, no input-swallowing components, serialization integrity.
function runChecks(ctx) {
  const prefab = ctx.prefab;
  const prefabText = ctx.prefabText;
  const prefabMeta = ctx.prefabMeta;
  const inputs = ctx.inputs;
  const base = inputs.base;
  const copy = inputs.copy;
  const resources = inputs.resources;
  const labelsContract = inputs.labelContract;
  const scriptType = inputs.launchViewScript.compressedUuid;

  const results = [];
  const check = (name, fn) => {
    try {
      const detail = fn();
      results.push({ name, ok: true, detail: typeof detail === 'string' ? detail : 'ok' });
    } catch (error) {
      results.push({ name, ok: false, detail: error && error.message ? error.message : String(error) });
    }
  };

  let ref;
  let nodeMap;
  let node;
  let uiOf;
  let compsOf;
  let spritesOf;
  let labelsOf;
  let childrenOf;
  let parentNameOf;
  let pathOf;
  let nodeIndex;
  try {
    assert(Array.isArray(prefab) && prefab.length > 0, 'prefab must be a non-empty JSON array');
    ref = (r) => (r && Number.isInteger(r.__id__) ? prefab[r.__id__] : undefined);
    nodeMap = new Map();
    for (const item of prefab) {
      if (item && item.__type__ === 'cc.Node') nodeMap.set(item._name, item);
    }
    node = (name) => {
      const found = nodeMap.get(name);
      assert(found, 'missing node "' + name + '"');
      return found;
    };
    uiOf = (n) => {
      const comp = compsOf(n).find((c) => c && c.__type__ === 'cc.UITransform');
      assert(comp, n._name + ': missing cc.UITransform');
      return comp;
    };
    compsOf = (n) => (n._components || []).map(ref);
    spritesOf = (n) => compsOf(n).filter((c) => c && c.__type__ === 'cc.Sprite');
    labelsOf = (n) => compsOf(n).filter((c) => c && c.__type__ === 'cc.Label');
    childrenOf = (n) => (n._children || []).map(ref);
    parentNameOf = (n) => (n._parent && Number.isInteger(n._parent.__id__) ? ref(n._parent)._name : null);
    nodeIndex = new Map(prefab.map((item, index) => [item, index]));
    pathOf = (n) => {
      const names = [];
      let cur = n;
      let guard = 0;
      while (cur && guard++ < 100) {
        names.unshift(cur._name);
        cur = cur._parent && Number.isInteger(cur._parent.__id__) ? ref(cur._parent) : null;
      }
      return names.join('/');
    };
  } catch (error) {
    results.push({ name: 'inspect', ok: false, detail: 'prefab is not inspectable: ' + error.message });
    return { passed: false, total: results.length, failed: results.length, items: results };
  }

  // 1 ------------------------------------------------------------ structure
  check('prefab-structure', () => {
    const head = prefab[0];
    assert(head && head.__type__ === 'cc.Prefab', 'prefab[0] must be cc.Prefab');
    assert.equal(head._name, PREFAB_NAME, 'prefab asset name');
    assert.deepEqual(head.data, { __id__: 1 }, 'prefab data must reference root node 1');
    assert.equal(head.optimizationPolicy, 0);
    assert.equal(head.asyncLoadAssets, false);
    assert.equal(head.persistent, false);
    const root = prefab[1];
    assert(root && root.__type__ === 'cc.Node', 'prefab[1] must be the root cc.Node');
    assert.equal(root._name, PREFAB_NAME);
    assert.equal(root._parent, null, 'root node must have no parent');
    const nodes = prefab.filter((c) => c && c.__type__ === 'cc.Node');
    assert.equal(nodes.length, 21, 'expected exactly 21 nodes');
    assert.equal(new Set(nodes.map((n) => n._name)).size, 21, 'node names must be unique');
    for (const n of nodes) {
      assert.equal(n._layer, LAYER, n._name + ' layer');
      assert.equal(n._id, '', n._name + ' _id');
      assert.equal(n._mobility, 0, n._name + ' mobility');
      assert.deepEqual(n._lrot, { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 }, n._name + ' rotation');
      assert.deepEqual(n._lscale, { __type__: 'cc.Vec3', x: 1, y: 1, z: 1 }, n._name + ' scale');
      assert.deepEqual(n._euler, { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 }, n._name + ' euler');
    }
    assert.equal(prefab.filter((c) => c && c.__type__ === 'cc.Prefab').length, 1, 'exactly one cc.Prefab header');
    return 'root LaunchView@1; 21 uniquely named nodes; layer ' + LAYER + '; identity transforms';
  });

  // 2 ------------------------------------------------------------ node tree
  check('node-tree', () => {
    const expectedAll = [];
    const walkExpected = (name) => {
      expectedAll.push(name);
      for (const child of EXPECTED_TREE[name] || []) walkExpected(child);
    };
    walkExpected('LaunchView');
    assert.equal(expectedAll.length, 21, 'contract node count');
    const seen = [];
    const visit = (n) => {
      seen.push(n._name);
      const expectedChildren = EXPECTED_TREE[n._name] || [];
      const actual = childrenOf(n);
      assert.deepEqual(
        actual.map((c) => c._name),
        expectedChildren,
        n._name + ' children/order: expected [' + expectedChildren.join(', ') + '] got [' + actual.map((c) => c._name).join(', ') + ']'
      );
      for (const child of actual) {
        assert.equal(parentNameOf(child), n._name, child._name + ' parent must be ' + n._name);
        assert(child._parent && child._parent.__id__ === nodeIndex.get(n), child._name + ' _parent index');
        visit(child);
      }
    };
    visit(prefab[prefab[0].data.__id__]);
    assert.deepEqual(seen, expectedAll, 'preorder node list must match the contract');
    assert.equal(seen.length, nodeMap.size, 'all nodes reachable');
    const roots = prefab.filter((c) => c && c.__type__ === 'cc.Node' && c._parent === null);
    assert.equal(roots.length, 1, 'exactly one root node');
    assert.equal(roots[0]._name, PREFAB_NAME);
    return 'exact hierarchy/order: LaunchView > [Backdrop, Title, Cats, Gold, StartButton(Normal,Pressed), AdviceHeader, AdviceLine1, AdviceLine2, Rating, Modal(ModalDim, ModalPanel, ModalTitle, ModalBadge, ModalBody, ModalClose(Btn, CloseLabel))]';
  });

  // 3 ------------------------------------------------------------ active state
  check('active-state', () => {
    assert.equal(node('Modal')._active, false, 'Modal must start inactive');
    assert.equal(node('Pressed')._active, false, 'Pressed must start inactive');
    assert.equal(node('Normal')._active, true, 'Normal must start active');
    for (const n of nodeMap.values()) {
      if (n._name === 'Modal' || n._name === 'Pressed') continue;
      assert.equal(n._active, true, n._name + ' should start active');
    }
    return 'Modal inactive; Pressed inactive; Normal active; all other nodes active';
  });

  // 4 ------------------------------------------------------------ transforms
  check('transforms', () => {
    const m = base.modal;
    const ROOT = [0, 0];
    const START = [centerX(base.button), centerY(base.button)];
    const CLOSE = [centerX(m.close), centerY(m.close)];
    const expected = {
      LaunchView: { parent: null, x: 0, y: 0, w: DESIGN.width, h: DESIGN.height, anchor: [0, 1] },
      Backdrop: { parent: ROOT, x: centerX(base.backdrop), y: centerY(base.backdrop), w: base.backdrop.w, h: base.backdrop.h, anchor: [0.5, 0.5] },
      Title: { parent: ROOT, x: centerX(base.title), y: centerY(base.title), w: base.title.w, h: base.title.h, anchor: [0.5, 0.5] },
      Cats: { parent: ROOT, x: centerX(base.cats), y: centerY(base.cats), w: base.cats.w, h: base.cats.h, anchor: [0.5, 0.5] },
      Gold: { parent: ROOT, x: centerX(base.fish), y: centerY(base.fish), w: base.fish.w, h: base.fish.h, anchor: [0.5, 0.5] },
      StartButton: { parent: ROOT, x: START[0], y: START[1], w: base.button.w, h: base.button.h, anchor: [0.5, 0.5] },
      Normal: { parent: START, x: START[0], y: START[1], w: base.button.w, h: base.button.h, anchor: [0.5, 0.5] },
      Pressed: { parent: START, x: START[0], y: START[1], w: base.button.w, h: base.button.h, anchor: [0.5, 0.5] },
      AdviceHeader: { parent: ROOT, x: centerX(base.advice), y: base.adviceLineY[0], w: base.advice.w, h: ADVICE_ROW_HEIGHT, anchor: [0.5, 0.5] },
      AdviceLine1: { parent: ROOT, x: centerX(base.advice), y: base.adviceLineY[1], w: base.advice.w, h: ADVICE_ROW_HEIGHT, anchor: [0.5, 0.5] },
      AdviceLine2: { parent: ROOT, x: centerX(base.advice), y: base.adviceLineY[2], w: base.advice.w, h: ADVICE_ROW_HEIGHT, anchor: [0.5, 0.5] },
      Rating: { parent: ROOT, x: centerX(base.rating), y: centerY(base.rating), w: base.rating.w, h: base.rating.h, anchor: [0.5, 0.5] },
      Modal: { parent: ROOT, x: 0, y: 0, w: DESIGN.width, h: DESIGN.height, anchor: [0, 1] },
      ModalDim: { parent: ROOT, x: centerX(m.dim), y: centerY(m.dim), w: m.dim.w, h: m.dim.h, anchor: [0.5, 0.5] },
      ModalPanel: { parent: ROOT, x: centerX(m.panel), y: centerY(m.panel), w: m.panel.w, h: m.panel.h, anchor: [0.5, 0.5] },
      ModalTitle: { parent: ROOT, x: centerX(m.title), y: centerY(m.title), w: m.title.w, h: m.title.h, anchor: [0.5, 0.5] },
      ModalBadge: { parent: ROOT, x: centerX(m.badge), y: centerY(m.badge), w: m.badge.w, h: m.badge.h, anchor: [0.5, 0.5] },
      ModalBody: { parent: ROOT, x: centerX(m.body), y: centerY(m.body), w: m.body.w, h: m.body.h, anchor: [0.5, 0.5] },
      ModalClose: { parent: ROOT, x: CLOSE[0], y: CLOSE[1], w: m.close.w, h: m.close.h, anchor: [0.5, 0.5] },
      Btn: { parent: CLOSE, x: CLOSE[0], y: CLOSE[1], w: m.close.w, h: m.close.h, anchor: [0.5, 0.5] },
      CloseLabel: { parent: CLOSE, x: CLOSE[0], y: CLOSE[1], w: m.close.w, h: m.close.h, anchor: [0.5, 0.5] },
    };
    assert.deepEqual(Object.keys(expected).sort(), [...nodeMap.keys()].sort(), 'transform table must cover every node');
    for (const [name, e] of Object.entries(expected)) {
      const n = node(name);
      const ui = uiOf(n);
      const pos = n._lpos;
      assert(pos && pos.__type__ === 'cc.Vec3', name + ': missing _lpos');
      if (e.parent) {
        near(pos.x, e.x - e.parent[0], 1e-4, name + ' local x');
        near(pos.y, e.parent[1] - e.y, 1e-4, name + ' local y');
      } else {
        near(pos.x, 0, 1e-9, name + ' root local x');
        near(pos.y, 0, 1e-9, name + ' root local y');
      }
      near(pos.z, 0, 1e-9, name + ' local z');
      near(ui._contentSize.width, e.w, 1e-4, name + ' width');
      near(ui._contentSize.height, e.h, 1e-4, name + ' height');
      near(ui._anchorPoint.x, e.anchor[0], 1e-9, name + ' anchor x');
      near(ui._anchorPoint.y, e.anchor[1], 1e-9, name + ' anchor y');
    }
    return '21 nodes match LaunchLayout baseline (tolerance 1e-4); root/Modal anchor [0,1]; container children Normal/Pressed and Btn/CloseLabel at local (0,0)';
  });

  // 5 ------------------------------------------------------- approved baseline
  check('design-baseline', () => {
    const m = base.modal;
    const c = BASELINE_CONTRACT;
    near(centerX(base.title), c.title.cx, 0.001, 'title cx');
    near(centerY(base.title), c.title.cy, 0.001, 'title cy');
    near(base.title.w, c.title.w, 0.001, 'title w');
    near(base.title.h, c.title.h, 0.001, 'title h');
    near(centerX(base.cats), c.cats.cx, 0.001, 'cats cx');
    near(centerY(base.cats), c.cats.cy, 0.001, 'cats cy');
    near(base.cats.w, c.cats.w, 0.001, 'cats w');
    near(base.cats.h, c.cats.h, 0.001, 'cats h');
    near(centerX(base.fish), c.gold.cx, 0.001, 'gold cx');
    near(centerY(base.fish), c.gold.cy, 0.001, 'gold cy');
    near(base.fish.w, c.gold.w, 0.001, 'gold w');
    near(base.fish.h, c.gold.h, 0.001, 'gold h');
    near(centerX(base.button), c.startButton.cx, 0.001, 'start button cx');
    near(centerY(base.button), c.startButton.cy, 0.001, 'start button cy');
    near(base.button.w, c.startButton.w, 0.001, 'start button w');
    near(base.button.h, c.startButton.h, 0.001, 'start button h');
    near(base.advice.w, c.adviceWidth, 0.001, 'advice width');
    for (let i = 0; i < 3; i++) near(base.adviceLineY[i], c.adviceLineY[i], 0.001, 'advice line ' + i + ' y');
    near(centerX(base.rating), c.rating.cx, 0.001, 'rating cx');
    near(centerY(base.rating), c.rating.cy, 0.001, 'rating cy');
    near(base.rating.w, c.rating.w, 0.001, 'rating w');
    near(base.rating.h, c.rating.h, 0.001, 'rating h');
    near(centerX(m.dim), c.modalDim.cx, 0.001, 'modal dim cx');
    near(centerY(m.dim), c.modalDim.cy, 0.001, 'modal dim cy');
    near(m.dim.w, c.modalDim.w, 0.001, 'modal dim w');
    near(m.dim.h, c.modalDim.h, 0.001, 'modal dim h');
    near(centerX(m.panel), c.modalPanel.cx, 0.001, 'modal panel cx');
    near(centerY(m.panel), c.modalPanel.cy, 0.001, 'modal panel cy');
    near(m.panel.w, c.modalPanel.w, 0.001, 'modal panel w');
    near(m.panel.h, c.modalPanel.h, 0.001, 'modal panel h');
    near(m.panel.y, c.panelTop, 0.001, 'modal panel top');
    near(centerX(m.title), c.modalTitle.cx, 0.001, 'modal title cx');
    near(centerY(m.title), c.modalTitle.cy, 0.001, 'modal title cy');
    near(m.title.w, c.modalTitle.w, 0.001, 'modal title w');
    near(m.title.h, c.modalTitle.h, 0.001, 'modal title h');
    near(centerX(m.badge), c.modalBadge.cx, 0.001, 'modal badge cx');
    near(centerY(m.badge), c.modalBadge.cy, 0.001, 'modal badge cy');
    near(m.badge.w, c.modalBadge.w, 0.001, 'modal badge w');
    near(m.badge.h, c.modalBadge.h, 0.001, 'modal badge h');
    near(centerX(m.body), c.modalBody.cx, 0.001, 'modal body cx');
    near(centerY(m.body), c.modalBody.cy, 0.001, 'modal body cy');
    near(m.body.w, c.modalBody.w, 0.001, 'modal body w');
    assert(
      m.body.h >= c.modalBody.minH - 1e-6 && m.body.h <= c.modalBody.maxH + 1e-6,
      'modal body h must fit 4 lines (108) and stay within 108..112, got ' + m.body.h
    );
    near(centerX(m.close), c.modalClose.cx, 0.001, 'modal close cx');
    near(centerY(m.close), c.modalClose.cy, 0.001, 'modal close cy');
    near(m.close.w, c.modalClose.w, 0.001, 'modal close w');
    near(m.close.h, c.modalClose.h, 0.001, 'modal close h');
    // Design relations (top of panel -> title -> badge -> body -> close).
    near(centerY(m.title), m.panel.y + 54, 0.001, 'title centre = panelTop + 54');
    near(centerY(m.badge), m.panel.y + 128, 0.001, 'badge centre = panelTop + 128');
    near(centerY(m.close), m.panel.y + 421, 0.001, 'close centre = panelTop + 421');
    assert.equal(m.bodyLines.length, copy.rating.body.length, 'body line count');
    assert.equal(m.bodyLines.length, 4, 'rating body must have 4 lines');
    for (let i = 1; i < m.bodyLines.length; i++) {
      near(m.bodyLines[i] - m.bodyLines[i - 1], c.bodyLineStep, 0.001, 'body line step');
    }
    near((m.bodyLines[0] + m.bodyLines[m.bodyLines.length - 1]) / 2, centerY(m.body), 0.001, 'body box centred on body lines');
    assert(m.body.y <= m.bodyLines[0] && m.body.y + m.body.h >= m.bodyLines[m.bodyLines.length - 1], 'body box must contain all 4 lines');
    assert(m.panel.y < centerY(m.title) && centerY(m.title) < centerY(m.badge), 'title sits above badge');
    assert(m.badge.y + m.badge.h < m.bodyLines[0], 'badge sits above first body line');
    assert(m.bodyLines[m.bodyLines.length - 1] < m.close.y, 'last body line sits above close button');
    assert(centerY(m.close) + m.close.h / 2 <= m.panel.y + m.panel.h, 'close button stays inside panel');
    assert(m.dim.x <= 0 && m.dim.y <= 0 && m.dim.x + m.dim.w >= DESIGN.width && m.dim.y + m.dim.h >= DESIGN.height, 'dim must cover the 390x844 page');
    return '390x844 baseline matches agreed values (title 195/189.98, button 195/615.656, advice y 763/781/797, rating 35.333/84; modal panelTop 172.474, title 226.474, badge 300.474, body 399.974 264x109, close 593.474); 4 body lines step 27';
  });

  // 6 -------------------------------------------------------- sprite components
  check('sprite-components', () => {
    let count = 0;
    for (const [name, spec] of Object.entries(SPRITE_CONTRACT)) {
      const n = node(name);
      const list = spritesOf(n);
      assert.equal(list.length, 1, name + ': expected exactly one cc.Sprite');
      const s = list[0];
      count++;
      const res = resources[spec.key];
      assert(res, name + ': missing resource ' + spec.key);
      assert.equal(s._spriteFrame && s._spriteFrame.__uuid__, res.spriteFrame, name + ' spriteFrame');
      assertColor(s._color, spec.color, spec.alpha, name);
      assert.equal(s._type, 0, name + ' sprite type must be SIMPLE');
      assert.equal(s._sizeMode, 0, name + ' sprite sizeMode must be CUSTOM');
      assert.equal(s._fillType, 0, name + ' fillType');
      assert.equal(s._fillRange, 0, name + ' fillRange');
      assert.equal(s._isTrimmedMode, true, name + ' trimmed mode');
      assert.equal(s._useGrayscale, false, name + ' grayscale');
      assert.equal(s._atlas, null, name + ' atlas');
      assert.equal(s._sharedMaterial, null, name + ' material');
      assert.equal(s._srcBlendFactor, 2, name + ' src blend');
      assert.equal(s._dstBlendFactor, 4, name + ' dst blend');
      assert.equal(s._enabled, true, name + ' component enabled');
    }
    for (const n of nodeMap.values()) {
      if (!(n._name in SPRITE_CONTRACT)) assert.equal(spritesOf(n).length, 0, n._name + ': unexpected cc.Sprite');
    }
    const total = prefab.filter((c) => c && c.__type__ === 'cc.Sprite').length;
    assert.equal(total, Object.keys(SPRITE_CONTRACT).length, 'sprite component total');
    assert.equal(count, total, 'sprite contract coverage');
    return '11 sprites: ' + Object.entries(SPRITE_CONTRACT).map(([n, s]) => n + '=' + s.key).join(', ') + '; ModalDim black a158; Btn #A75A32; custom sizes';
  });

  // 7 ----------------------------------------------------------- sprite assets
  check('sprite-assets', () => {
    const usedKeys = [...new Set(Object.values(SPRITE_CONTRACT).map((s) => s.key))].sort();
    assert.deepEqual(usedKeys, [...LAUNCH_KEYS, ...MAPLE_KEYS].sort(), 'prefab must use all 7 launch_* layers + white/panel/btn_pill');
    const launchDims = {
      launch_board: base.backdrop,
      launch_title: base.title,
      launch_four_cats: base.cats,
      launch_gold: base.fish,
      launch_button: base.button,
      launch_button_down: base.button,
      launch_cadpa8: base.rating,
    };
    for (const key of [...LAUNCH_KEYS, ...MAPLE_KEYS]) {
      const res = resources[key];
      assert(res, key + ': resource missing');
      assert(fs.existsSync(abs(res.file)), key + ': missing ' + res.file);
      assert(fs.existsSync(abs(res.meta)), key + ': missing ' + res.meta);
      const meta = readJson(res.meta);
      assert.equal(meta.uuid, res.uuid, key + ': image meta uuid mismatch');
      const sub = meta.subMetas && meta.subMetas.f9941;
      assert(sub && sub.uuid === res.spriteFrame && sub.importer === 'sprite-frame', key + ': @f9941 sprite-frame sub-meta mismatch');
      const png = fs.readFileSync(abs(res.file));
      assert(png.length > 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47, key + ': not a PNG');
      assert.equal(res.spriteFrame, res.uuid + '@f9941', key + ': spriteFrame must be uuid@f9941');
      if (res.kind === 'launch') {
        const rect = launchDims[key];
        near(res.displayWidth, rect.w, 0.01, key + ' displayWidth vs layout');
        near(res.displayHeight, rect.h, 0.01, key + ' displayHeight vs layout');
      }
    }
    return '11 sprite components resolve to 10 real runtime frames: 7 launch_* (metas + PNGs, @f9941) and maple white/panel/btn_pill; launch display sizes match layout';
  });

  // 8 --------------------------------------------------------- no reference art
  check('no-reference-art', () => {
    const lower = prefabText.toLowerCase();
    for (const token of FORBIDDEN_TEXT_TOKENS) {
      assert(!lower.includes(token), 'prefab source contains forbidden token "' + token + '"');
    }
    assert(!/data:image\//.test(prefabText), 'prefab must not embed image data');
    assert.equal(spritesOf(node('LaunchView')).length, 0, 'root LaunchView must not hold a full-screen Sprite');
    const boardUsers = Object.entries(SPRITE_CONTRACT)
      .filter(([, s]) => s.key === 'launch_board')
      .map(([n]) => n);
    assert.deepEqual(boardUsers, ['Backdrop'], 'launch_board may only be used by Backdrop');
    const pngs = fs
      .readdirSync(abs(REL.launchDir))
      .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f))
      .sort();
    assert.deepEqual(pngs, LAUNCH_KEYS.map((k) => k + '.png').sort(), 'assets/art/launch must contain only the 7 runtime PNGs (no reference/advice/wood art)');
    return 'only the 7 launch_* runtime PNGs are referenced/present; no advice/wood/reference/cgigc/source art; no embedded image; root has no Sprite';
  });

  // 9 ----------------------------------------------------------- label components
  check('label-components', () => {
    let count = 0;
    for (const [name, style] of Object.entries(labelsContract)) {
      const n = node(name);
      const list = labelsOf(n);
      assert.equal(list.length, 1, name + ': expected exactly one cc.Label');
      const l = list[0];
      count++;
      assert.equal(l._string, style.text, name + ' text must come from LaunchCopy');
      assert.equal(l._fontSize, style.fontSize, name + ' fontSize');
      assert.equal(l._actualFontSize, style.fontSize, name + ' actualFontSize');
      assert.equal(l._lineHeight, style.lineHeight, name + ' lineHeight');
      assertColor(l._color, style.color, 255, name);
      assert.equal(l._horizontalAlign, 1, name + ' horizontalAlign must be CENTER');
      assert.equal(l._verticalAlign, 1, name + ' verticalAlign must be CENTER');
      assert.equal(l._overflow, 1, name + ' overflow must be CLAMP');
      assert.equal(l._enableWrapText, false, name + ' must not auto-wrap');
      assert.equal(l._isSystemFontUsed, false, name + ' must not use system font');
      assert.equal(l._font && l._font.__uuid__, inputs.font.uuid, name + ' font UUID');
      assert.equal(l._useOriginalSize, false, name + ' useOriginalSize');
      assert.equal(l._enableOutline, false, name + ' outline');
      assert.equal(l._outlineWidth, 0, name + ' outlineWidth');
      assert.equal(l._enableShadow, false, name + ' shadow');
      assert.equal(l._cacheMode, 0, name + ' cacheMode');
      assert.equal(l._spacingX, 0, name + ' spacingX');
      assert.equal(l._enabled, true, name + ' component enabled');
    }
    for (const n of nodeMap.values()) {
      if (!(n._name in labelsContract)) assert.equal(labelsOf(n).length, 0, n._name + ': unexpected cc.Label');
    }
    const total = prefab.filter((c) => c && c.__type__ === 'cc.Label').length;
    assert.equal(total, Object.keys(labelsContract).length, 'label component total');
    assert.equal(count, total, 'label contract coverage');
    return '6 labels: AdviceHeader 12 #70432B, AdviceLine1/2 10.8 #6A422C, ModalTitle 24 #6D3A1D, ModalBody 14/27 #6A422C (4 lines), CloseLabel 18 #FFF8DF; all CLAMP/no-wrap/center; text from LaunchCopy';
  });

  // 10 ---------------------------------------------------------------- label fit
  check('label-fit', () => {
    for (const [name, style] of Object.entries(labelsContract)) {
      const n = node(name);
      const ui = uiOf(n);
      const l = labelsOf(n)[0];
      assert(l, name + ': missing label');
      const lines = l._string.split('\n');
      assert.equal(lines.length, style.rows, name + ': line count');
      assert(lines.every((line) => line.length > 0), name + ': empty line');
      const widest = Math.max(...lines.map((line) => Array.from(line).length));
      const estimatedWidth = widest * l._fontSize;
      assert(
        estimatedWidth <= ui._contentSize.width + 1e-6,
        name + ': estimated glyph width ' + estimatedWidth + ' exceeds box width ' + ui._contentSize.width
      );
      const textHeight = lines.length * l._lineHeight;
      assert(
        textHeight <= ui._contentSize.height + 1e-6,
        name + ': text height ' + textHeight + ' exceeds box height ' + ui._contentSize.height
      );
      assert.equal(l._enableWrapText, false, name + ': wrap must stay off (explicit line breaks only)');
      assert.equal(l._overflow, 1, name + ': clamp');
    }
    const body = node('ModalBody');
    const bodyLabel = labelsOf(body)[0];
    assert.equal(bodyLabel._string, copy.rating.body.join('\n'), 'ModalBody must be LaunchCopy.rating.body joined with newlines');
    assert.equal(bodyLabel._string.split('\n').length, 4, 'ModalBody must render 4 lines');
    const bodyUi = uiOf(body);
    assert(bodyUi._contentSize.width === 264, 'ModalBody width must be 264');
    assert(bodyUi._contentSize.height >= 4 * bodyLabel._lineHeight, 'ModalBody height must fit 4 x 27');
    assert(uiOf(node('AdviceHeader'))._contentSize.width === 344, 'advice labels must be 344 wide');
    assert.equal(labelsOf(node('AdviceHeader'))[0]._string.includes('\n'), false, 'advice header single line');
    assert.equal(labelsOf(node('AdviceLine1'))[0]._string.includes('\n'), false, 'advice line 1 single line');
    assert.equal(labelsOf(node('AdviceLine2'))[0]._string.includes('\n'), false, 'advice line 2 single line');
    return 'all labels fit: advice 344w single-line, ModalTitle 240x34, CloseLabel 156x48, ModalBody 264x109 holds 4x27=108; no auto-wrap/truncation expected';
  });

  // 11 ------------------------------------------------------------ font binding
  check('font-binding', () => {
    const meta = readJson(REL.fontMeta);
    assert.equal(meta.uuid, EXPECTED_FONT_UUID, 'TTF meta UUID');
    assert.equal(meta.importer, 'ttf-font', 'TTF meta importer');
    assert(fs.existsSync(abs(REL.fontAsset)), 'missing TTF ' + REL.fontAsset);
    assert.equal(inputs.launchManifest.font.uuid, EXPECTED_FONT_UUID, 'launch manifest font UUID');
    assert.equal(inputs.mapleManifest.font.uuid, EXPECTED_FONT_UUID, 'maple manifest font UUID');
    const labels = prefab.filter((c) => c && c.__type__ === 'cc.Label');
    assert(labels.length > 0, 'no labels');
    for (const l of labels) {
      assert.equal(l._font && l._font.__uuid__, EXPECTED_FONT_UUID, 'label font UUID: ' + l._string);
      assert.equal(l._isSystemFontUsed, false, 'label must bind TTF: ' + l._string);
    }
    return 'all 6 labels bind TTF UUID ' + EXPECTED_FONT_UUID + ' (mimi-rounded-subset.ttf via assets/art/maple/fonts); not system font';
  });

  // 12 ---------------------------------------------------------- script binding
  check('script-binding', () => {
    const nonCc = prefab.filter((c) => c && c.__type__ && !String(c.__type__).startsWith('cc.'));
    assert.equal(nonCc.length, 1, 'exactly one custom script component expected, got ' + nonCc.length);
    const script = nonCc[0];
    const view = inputs.launchViewScript;
    const compressed = compressUuid(view.uuid);
    assert.equal(compressed, view.compressedUuid, 'compressed UUID consistency');
    assert.equal(script.__type__, compressed, 'script component __type__ must be compressed LaunchView UUID');
    assert.equal(script._enabled, true, 'LaunchView component enabled');
    const owner = ref(script.node);
    assert(owner && owner._name === 'LaunchView', 'LaunchView script must be attached to the root node');
    assert.equal(script.node.__id__, 1, 'LaunchView script node index');
    const metaRel = REL.scriptsDir + '/LaunchView.ts.meta';
    assert(fs.existsSync(abs(metaRel)), 'missing ' + metaRel);
    const meta = readJson(metaRel);
    assert.equal(meta.importer, 'typescript', 'LaunchView.ts.meta importer');
    assert.equal(meta.ver, EXPECTED_SCRIPT_META_VERSION, 'LaunchView.ts.meta ver');
    assert.equal(meta.uuid, view.uuid, 'LaunchView.ts.meta uuid');
    assert.equal(compressUuid(meta.uuid), compressed, 'compress(meta uuid) === component __type__');
    assert(fs.existsSync(abs(REL.scriptsDir + '/LaunchView.ts')), 'missing LaunchView.ts');
    for (const name of SCRIPT_ORDER) {
      const rel = REL.scriptsDir + '/' + name + '.ts.meta';
      assert(fs.existsSync(abs(rel)), 'missing script meta ' + rel);
      const m = readJson(rel);
      assert.equal(m.importer, 'typescript', rel + ' importer');
      assert(/^[0-9a-fA-F-]{36}$/.test(m.uuid), rel + ' uuid');
    }
    return 'LaunchView script bound to root; meta uuid ' + view.uuid + ' -> compressed __type__ ' + compressed + '; LaunchCopy/Layout/UI/View metas present';
  });

  // 13 ------------------------------------------------------ no touch swallow
  check('no-touch-swallowers', () => {
    const allTypes = new Set(prefab.map((c) => c && c.__type__).filter(Boolean));
    for (const bad of FORBIDDEN_COMPONENT_TYPES) {
      assert(!allTypes.has(bad), 'prefab must not contain ' + bad + ' (LaunchUI state machine owns input)');
    }
    const allowedObjects = new Set([...SAFE_OBJECT_TYPES, scriptType]);
    for (const type of allTypes) {
      assert(allowedObjects.has(type), 'unexpected serialized __type__ "' + type + '"');
    }
    const allowedComponents = new Set([...COMPONENT_TYPES, scriptType]);
    for (const n of nodeMap.values()) {
      const list = compsOf(n);
      assert(list.length > 0, n._name + ': no components');
      for (const c of list) {
        assert(allowedComponents.has(c.__type__), n._name + ': unexpected component ' + c.__type__);
      }
      const nonUi = list.filter((c) => c.__type__ !== 'cc.UITransform');
      assert(nonUi.length <= 1, n._name + ': expected at most one renderer/script besides UITransform');
      if (n._name === 'LaunchView') {
        assert.deepEqual(list.map((c) => c.__type__), ['cc.UITransform', scriptType], 'root components must be UITransform + LaunchView script');
      } else if (n._name in SPRITE_CONTRACT) {
        assert.deepEqual(list.map((c) => c.__type__), ['cc.UITransform', 'cc.Sprite'], n._name + ' components');
      } else if (n._name in labelsContract) {
        assert.deepEqual(list.map((c) => c.__type__), ['cc.UITransform', 'cc.Label'], n._name + ' components');
      } else {
        assert.deepEqual(list.map((c) => c.__type__), ['cc.UITransform'], n._name + ' must be a pure container');
      }
    }
    return 'no cc.Button/BlockInputEvents/Widget/Mask/ScrollView/UIOpacity; only UITransform + Sprite/Label + LaunchView script; FourPaws layer keeps all touch handling';
  });

  // 14 -------------------------------------------------- serialization integrity
  check('serialization-integrity', () => {
    // Every __id__ reference resolves.
    const visit = (value, where) => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        value.forEach((item, i) => visit(item, where + '[' + i + ']'));
        return;
      }
      if (Object.prototype.hasOwnProperty.call(value, '__id__')) {
        assert(Number.isInteger(value.__id__) && value.__id__ >= 0 && value.__id__ < prefab.length, 'dangling __id__ at ' + where + ': ' + value.__id__);
        return;
      }
      for (const [key, child] of Object.entries(value)) visit(child, where + '.' + key);
    };
    visit(prefab, 'prefab');
    assert.deepEqual(prefab[0].data, { __id__: 1 }, 'prefab data ref');

    const fileIds = [];
    for (const n of nodeMap.values()) {
      const info = ref(n._prefab);
      assert(info && info.__type__ === 'cc.PrefabInfo', n._name + ': missing cc.PrefabInfo');
      assert.deepEqual(info.root, { __id__: 1 }, n._name + ': PrefabInfo.root');
      assert.deepEqual(info.asset, { __id__: 0 }, n._name + ': PrefabInfo.asset');
      fileIds.push(info.fileId);
    }
    for (const c of prefab) {
      if (c && c.__type__ === 'cc.CompPrefabInfo') fileIds.push(c.fileId);
    }
    assert.equal(new Set(fileIds).size, fileIds.length, 'fileIds must be unique');
    for (const id of fileIds) assert(typeof id === 'string' && /^[0-9a-f]{22}$/.test(id), 'fileId must be 22 hex chars: ' + id);
    assert.equal(fileIds.length, 21 + 39, 'expected 21 node PrefabInfos + 39 component CompPrefabInfos');

    const owned = new Set();
    const counts = { nodes: 0, components: 0, sprites: 0, labels: 0, scripts: 0 };
    for (const n of nodeMap.values()) {
      counts.nodes++;
      const nodeIdx = nodeIndex.get(n);
      assert(Array.isArray(n._components), n._name + ': _components array');
      for (const refObj of n._components) {
        assert(refObj && Number.isInteger(refObj.__id__), n._name + ': bad component ref');
        const c = ref(refObj);
        assert(c, n._name + ': component ref points to nothing');
        assert(!owned.has(c), n._name + ': component referenced twice');
        owned.add(c);
        assert.deepEqual(c.node, { __id__: nodeIdx }, n._name + ': component node back-ref');
        assert.equal(c._enabled, true, n._name + ': component disabled');
        assert.equal(c._id, '', n._name + ': component _id');
        assert(c.__prefab && ref(c.__prefab), n._name + ': component __prefab');
        counts.components++;
        if (c.__type__ === 'cc.Sprite') counts.sprites++;
        else if (c.__type__ === 'cc.Label') counts.labels++;
        else if (c.__type__ !== 'cc.UITransform') counts.scripts++;
      }
    }
    for (const c of prefab) {
      if (c && [...COMPONENT_TYPES, scriptType].includes(c.__type__)) {
        assert(owned.has(c), 'orphan component in prefab array: ' + c.__type__);
      }
    }
    assert.deepEqual(counts, { nodes: 21, components: 39, sprites: 11, labels: 6, scripts: 1 }, 'object counts');
    assert.equal(prefab.filter((c) => c && c.__type__ === 'cc.PrefabInfo').length, 21, 'PrefabInfo count');
    assert.equal(prefab.filter((c) => c && c.__type__ === 'cc.CompPrefabInfo').length, 39, 'CompPrefabInfo count');
    assert.equal(prefab.length, 121, 'expected 1 prefab header + 21 nodes + 21 PrefabInfo + 39 components + 39 CompPrefabInfo = 121');
    return 'valid cc.Prefab graph: 21 nodes / 39 components (11 sprites, 6 labels, 1 script); all __id__ refs, node/component back-refs and 60 unique fileIds valid';
  });

  // 15 ------------------------------------------------------- encoding & meta
  check('encoding-and-meta', () => {
    assert(!hasBom(prefabText), 'prefab text must not have a UTF-8 BOM');
    assert(prefabText.endsWith('\n'), 'prefab text must end with a newline');
    assert.doesNotThrow(() => JSON.parse(prefabText), 'prefab text must be valid JSON');
    assert(!hasBom(ctx.prefabMetaText), 'prefab meta text must not have a UTF-8 BOM');
    assert(ctx.prefabMetaText.endsWith('\n'), 'prefab meta text must end with a newline');
    assert.equal(prefabMeta.ver, EXPECTED_PREFAB_META_VERSION, 'prefab meta ver');
    assert.equal(prefabMeta.importer, 'prefab', 'prefab meta importer');
    assert.equal(prefabMeta.imported, true, 'prefab meta imported');
    assert.equal(prefabMeta.uuid, PREFAB_UUID, 'prefab meta uuid');
    assert.deepEqual(prefabMeta.files, ['.json'], 'prefab meta files');
    assert.deepEqual(prefabMeta.subMetas, {}, 'prefab meta subMetas');
    assert.deepEqual(prefabMeta.userData, { syncNodeName: PREFAB_NAME }, 'prefab meta syncNodeName');
    assert(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/.test(PREFAB_UUID), 'prefab UUID shape');
    return 'UTF-8 no BOM; prefab/meta JSON valid; meta ver ' + EXPECTED_PREFAB_META_VERSION + ', importer prefab, uuid ' + PREFAB_UUID + ', syncNodeName LaunchView';
  });

  return {
    passed: results.every((r) => r.ok),
    total: results.length,
    failed: results.filter((r) => !r.ok).length,
    items: results,
  };
}

// ------------------------------------------------------------------ manifest
function baselineInfo(base) {
  const rectInfo = (r) => ({
    x: r6(r.x),
    y: r6(r.y),
    w: r6(r.w),
    h: r6(r.h),
    center: { x: r6(centerX(r)), y: r6(centerY(r)) },
  });
  const m = base.modal;
  return {
    canvas: { width: DESIGN.width, height: DESIGN.height, rootAnchor: [0, 1] },
    backdrop: rectInfo(base.backdrop),
    title: rectInfo(base.title),
    cats: rectInfo(base.cats),
    gold: rectInfo(base.fish),
    startButton: rectInfo(base.button),
    advice: { width: r6(base.advice.w), lines: base.adviceLineY.map(r6), rowHeight: ADVICE_ROW_HEIGHT },
    rating: rectInfo(base.rating),
    modal: {
      container: { x: 0, y: 0, w: DESIGN.width, h: DESIGN.height, anchor: [0, 1], center: { x: 195, y: 422 } },
      scale: r6(m.scale),
      dim: rectInfo(m.dim),
      panel: rectInfo(m.panel),
      title: rectInfo(m.title),
      badge: rectInfo(m.badge),
      body: rectInfo(m.body),
      close: rectInfo(m.close),
      bodyLines: m.bodyLines.map(r6),
    },
  };
}

function collectPaths(prefab) {
  const ref = (r) => prefab[r.__id__];
  const out = [];
  const visit = (n, prefix) => {
    const p = prefix ? prefix + '/' + n._name : n._name;
    out.push(p);
    for (const child of (n._children || []).map(ref)) visit(child, p);
  };
  visit(prefab[prefab[0].data.__id__], '');
  return out;
}

function buildManifest(ctx) {
  const { inputs, prefab, prefabText, prefabMetaText, checks, scriptMetas } = ctx;
  const nodes = prefab.filter((c) => c && c.__type__ === 'cc.Node');
  const compObjects = prefab.filter(
    (c) => c && (c.__type__ === 'cc.UITransform' || c.__type__ === 'cc.Sprite' || c.__type__ === 'cc.Label' || !String(c.__type__).startsWith('cc.'))
  );
  const scriptMetasOut = {};
  for (const name of SCRIPT_ORDER) {
    scriptMetasOut[name] = { uuid: scriptMetas.entries[name].uuid, meta: scriptMetas.entries[name].meta };
  }
  return {
    schema: 'mimi-launch-ui-prefab@1',
    generator: 'tools/launch-ui-prefab.cjs',
    note: 'Generated from LaunchLayout.ts + LaunchCopy.ts, tools/launch-ui-art.manifest.json and tools/maple-ui-art.manifest.json. Re-run `node tools/launch-ui-prefab.cjs`; verify with `node tools/launch-ui-prefab.cjs --check`.',
    prefab: REL.prefab,
    prefabMeta: REL.prefabMeta,
    prefabUuid: PREFAB_UUID,
    launchPrefabUuid: PREFAB_UUID,
    scriptTypes: { LaunchView: inputs.launchViewScript.compressedUuid },
    launchScript: {
      name: 'LaunchView',
      uuid: inputs.launchViewScript.uuid,
      compressedUuid: inputs.launchViewScript.compressedUuid,
      meta: REL.scriptsDir + '/LaunchView.ts.meta',
    },
    scriptMetas: scriptMetasOut,
    font: {
      uuid: inputs.font.uuid,
      family: inputs.font.family,
      asset: inputs.font.asset,
      meta: inputs.font.meta,
    },
    resources: Object.fromEntries(
      [...LAUNCH_KEYS, ...MAPLE_KEYS].map((key) => {
        const res = inputs.resources[key];
        return [key, { spriteFrame: res.spriteFrame, uuid: res.uuid, file: res.file, meta: res.meta }];
      })
    ),
    nodes: nodes.length,
    nodeCount: nodes.length,
    launchNodes: nodes.length,
    components: compObjects.length,
    sprites: prefab.filter((c) => c && c.__type__ === 'cc.Sprite').length,
    labels: prefab.filter((c) => c && c.__type__ === 'cc.Label').length,
    tree: collectPaths(prefab),
    baseline: baselineInfo(inputs.base),
    copy: {
      adviceHeader: inputs.copy.advice.header,
      adviceLines: [...inputs.copy.advice.lines],
      ratingTitle: inputs.copy.rating.title,
      ratingBody: [...inputs.copy.rating.body],
      close: inputs.copy.rating.close,
      bakedArt: { title: inputs.copy.title, button: inputs.copy.button },
    },
    copyApproved: !!inputs.copy.rating.approved,
    files: {
      prefab: { bytes: Buffer.byteLength(prefabText, 'utf8'), sha256: sha256(prefabText) },
      prefabMeta: { bytes: Buffer.byteLength(prefabMetaText, 'utf8'), sha256: sha256(prefabMetaText) },
    },
    checks,
  };
}

// -------------------------------------------------------------- on-disk verify
function verifyFiles(expected) {
  const { prefabText, prefabMetaText, manifestText } = expected;
  const results = [];
  const run = (name, fn) => {
    try {
      const detail = fn();
      results.push({ name, ok: true, detail: typeof detail === 'string' ? detail : 'ok' });
    } catch (error) {
      results.push({ name, ok: false, detail: error && error.message ? error.message : String(error) });
    }
  };
  run('prefab-file', () => {
    assert(fs.existsSync(abs(REL.prefab)), 'missing ' + REL.prefab);
    const disk = readText(REL.prefab);
    assert(!hasBom(disk), REL.prefab + ' has a UTF-8 BOM');
    assert.equal(disk, prefabText, REL.prefab + ' differs from generated output');
    return Buffer.byteLength(disk, 'utf8') + ' B, sha256 ' + sha256(disk).slice(0, 16) + '..., ' + JSON.parse(disk).filter((c) => c && c.__type__ === 'cc.Node').length + ' nodes';
  });
  run('prefab-meta-file', () => {
    assert(fs.existsSync(abs(REL.prefabMeta)), 'missing ' + REL.prefabMeta);
    const disk = readText(REL.prefabMeta);
    assert(!hasBom(disk), REL.prefabMeta + ' has a UTF-8 BOM');
    assert.equal(disk, prefabMetaText, REL.prefabMeta + ' differs from generated output');
    const meta = JSON.parse(disk);
    assert.equal(meta.importer, 'prefab');
    assert.equal(meta.uuid, PREFAB_UUID);
    return Buffer.byteLength(disk, 'utf8') + ' B, uuid ' + meta.uuid;
  });
  run('manifest-file', () => {
    assert(fs.existsSync(abs(REL.manifest)), 'missing ' + REL.manifest);
    const disk = readText(REL.manifest);
    assert(!hasBom(disk), REL.manifest + ' has a UTF-8 BOM');
    assert.equal(disk, manifestText, REL.manifest + ' differs from generated output');
    const parsed = JSON.parse(disk);
    assert.equal(parsed.prefabUuid, PREFAB_UUID);
    assert.equal(parsed.checks && parsed.checks.passed, true, 'manifest checks must be green');
    return Buffer.byteLength(disk, 'utf8') + ' B, nodes ' + parsed.nodeCount + ', checks ' + parsed.checks.total;
  });
  run('script-metas', () => {
    const parts = [];
    for (const name of SCRIPT_ORDER) {
      const rel = REL.scriptsDir + '/' + name + '.ts.meta';
      assert(fs.existsSync(abs(rel)), 'missing ' + rel);
      const disk = readText(rel);
      assert(!hasBom(disk), rel + ' has a UTF-8 BOM');
      const meta = JSON.parse(disk);
      assert.equal(meta.importer, 'typescript', rel + ' importer');
      assert.equal(meta.ver, EXPECTED_SCRIPT_META_VERSION, rel + ' ver');
      assert.equal(meta.uuid, expected.scriptMetas.entries[name].uuid, rel + ' uuid');
      parts.push(name + '=' + meta.uuid);
    }
    return parts.join(', ');
  });
  if (!fs.existsSync(abs(REL.dirMeta))) {
    results.push({ name: 'launch-dir-meta', ok: true, detail: 'warning: ' + REL.dirMeta + ' missing (owned by asset-builder; Cocos will generate on import)' });
  } else {
    run('launch-dir-meta', () => {
      const disk = readText(REL.dirMeta);
      assert(!hasBom(disk), REL.dirMeta + ' has a UTF-8 BOM');
      const meta = JSON.parse(disk);
      assert.equal(meta.importer, 'directory', REL.dirMeta + ' importer');
      return 'directory meta, uuid ' + meta.uuid;
    });
  }
  return results;
}

// ------------------------------------------------------------------------ CLI
function printChecks(title, checks) {
  const ok = checks.filter((c) => c.ok).length;
  console.log(title + ': ' + ok + '/' + checks.length + ' passed');
  for (const c of checks) console.log('  [' + (c.ok ? 'ok' : 'FAIL') + '] ' + c.name + ': ' + c.detail);
}

function buildExpected(scriptMetas) {
  const inputs = loadInputs(scriptMetas);
  const prefab = buildPrefab(inputs);
  const prefabText = JSON.stringify(prefab, null, 1) + '\n';
  const prefabMeta = buildPrefabMeta();
  const prefabMetaText = JSON.stringify(prefabMeta, null, 2) + '\n';
  const checks = runChecks({ prefab, prefabText, prefabMeta, prefabMetaText, inputs });
  const manifest = buildManifest({ inputs, prefab, prefabText, prefabMetaText, checks, scriptMetas });
  const manifestText = JSON.stringify(manifest, null, 2) + '\n';
  return { inputs, prefab, prefabText, prefabMeta, prefabMetaText, checks, manifest, manifestText };
}

function help() {
  console.log(
    [
      'Usage: node tools/launch-ui-prefab.cjs [--check]',
      '',
      '  (no args)  Generate assets/art/launch/LaunchView.prefab + .prefab.meta,',
      '             ensure the Launch*.ts metas, write tools/launch-ui-prefab.manifest.json',
      '             and run static checks.',
      '  --check    Do not write; rebuild expectations from LaunchLayout.ts/LaunchCopy.ts,',
      '             verify the checked-in prefab/meta/manifest/metas and run static checks.',
      '  --help     Show this message.',
    ].join('\n')
  );
}

function runGenerate() {
  const scriptMetas = ensureScriptMetas(true);
  const created = SCRIPT_ORDER.filter((name) => scriptMetas.entries[name].created);
  const expected = buildExpected(scriptMetas);
  writeUtf8(REL.prefab, expected.prefabText);
  writeUtf8(REL.prefabMeta, expected.prefabMetaText);
  writeUtf8(REL.manifest, expected.manifestText);
  const fileChecks = verifyFiles({ ...expected, scriptMetas });
  printChecks('Static checks', expected.checks.items);
  printChecks('File checks', fileChecks);
  const nodes = expected.prefab.filter((c) => c && c.__type__ === 'cc.Node').length;
  const components = expected.manifest.components;
  console.log('');
  console.log('Wrote ' + REL.prefab + ' (' + Buffer.byteLength(expected.prefabText, 'utf8') + ' B, ' + nodes + ' nodes / ' + components + ' components)');
  console.log('Wrote ' + REL.prefabMeta + ' (uuid ' + PREFAB_UUID + ', syncNodeName LaunchView)');
  console.log('Wrote ' + REL.manifest + ' (' + Buffer.byteLength(expected.manifestText, 'utf8') + ' B)');
  console.log('LaunchView script: ' + expected.inputs.launchViewScript.uuid + ' -> ' + expected.inputs.launchViewScript.compressedUuid);
  console.log('Font: ' + expected.inputs.font.uuid + ' (' + expected.inputs.font.asset + ')');
  if (created.length) console.log('Created stable script metas: ' + created.map((n) => REL.scriptsDir + '/' + n + '.ts.meta').join(', '));
  for (const name of SCRIPT_ORDER) {
    const entry = scriptMetas.entries[name];
    if (entry.uuid !== entry.stableUuid) console.log('Note: preserved existing ' + entry.meta + ' UUID (not the stable default).');
  }
  const failed = expected.checks.items.filter((c) => !c.ok).concat(fileChecks.filter((c) => !c.ok));
  if (failed.length) {
    console.error('launch-ui-prefab: ' + failed.length + ' check(s) failed.');
    process.exitCode = 1;
  } else {
    console.log('launch-ui-prefab: OK (' + expected.checks.total + ' static checks + ' + fileChecks.length + ' file checks passed).');
  }
}

function runCheckOnly() {
  const scriptMetas = ensureScriptMetas(false);
  const expected = buildExpected(scriptMetas);
  const fileChecks = verifyFiles({ ...expected, scriptMetas });
  printChecks('Static checks (rebuilt from LaunchLayout.ts + LaunchCopy.ts)', expected.checks.items);
  printChecks('File checks (checked-in files vs rebuilt expectation)', fileChecks);
  // Extra diagnostics: run the same semantic checks against the on-disk prefab
  // so a stale/hand-edited prefab reports concrete failures.
  const diskFailures = [];
  if (fs.existsSync(abs(REL.prefab))) {
    try {
      const diskText = readText(REL.prefab);
      const diskPrefab = JSON.parse(diskText);
      const diskChecks = runChecks({
        prefab: diskPrefab,
        prefabText: diskText,
        prefabMeta: expected.prefabMeta,
        prefabMetaText: expected.prefabMetaText,
        inputs: expected.inputs,
      });
      for (const item of diskChecks.items) if (!item.ok) diskFailures.push(item.name + ': ' + item.detail);
    } catch (error) {
      diskFailures.push('on-disk prefab is not valid JSON: ' + error.message);
    }
  } else {
    diskFailures.push('missing ' + REL.prefab);
  }
  if (scriptMetas.missing.length) diskFailures.push('missing script metas: ' + scriptMetas.missing.join(', '));
  if (diskFailures.length) {
    console.error('On-disk prefab diagnostics:');
    for (const line of diskFailures) console.error('  - ' + line);
  }
  const failed = expected.checks.items.filter((c) => !c.ok).concat(fileChecks.filter((c) => !c.ok));
  if (failed.length || diskFailures.length) {
    console.error('launch-ui-prefab --check: FAILED (' + (failed.length + diskFailures.length) + ' issue(s)).');
    process.exitCode = 1;
  } else {
    console.log('launch-ui-prefab --check: OK (sources, prefab, meta, manifest and script metas are in sync).');
  }
}

function main() {
  if (SHOW_HELP) {
    help();
    return;
  }
  if (CHECK_ONLY) runCheckOnly();
  else runGenerate();
}

try {
  main();
} catch (error) {
  console.error('launch-ui-prefab: ' + (error && error.message ? error.message : error));
  if (error && error.stack && process.env.LAUNCH_PREFAB_DEBUG) console.error(error.stack);
  process.exitCode = 1;
}
