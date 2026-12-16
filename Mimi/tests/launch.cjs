#!/usr/bin/env node
// Standalone launch page (A 奶油棋盘) regression.
//
//   node tests/launch.cjs            static audit + real-touch browser flow
//   node tests/launch.cjs --static   Node static audit only (art/CADPA/Prefab/font/copy)
//   node tests/launch.cjs --browser  browser flow only (needs `npm run preview`)
//   node tests/launch.cjs --shots    also write preview/launch/ evidence + design
//                                    side-by-side comparisons (when local
//                                    preview/launch-board-approved/reference exists)
//
// The static audit reads the real assets, metas, LaunchCopy.ts, LaunchView.prefab
// and font report (never only the generator manifests). The browser flow uses
// real CDP touch events on preview/FourPaws.html#studio (rAF disabled, so every
// rendered state calls mimi.render() before a screenshot) and checks silence,
// press/cancel/move, 8+ exclusivity, the 320ms home guard, progress/mute
// retention, pause/victory returns, background/resize/safe-area and short/long
// screens.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const readBuffer = (rel) => fs.readFileSync(path.join(ROOT, rel));
const readText = (rel) => readBuffer(rel).toString('utf8');
const readJson = (rel) => JSON.parse(readText(rel));
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const sha256File = (rel) => sha256(readBuffer(rel));
const pngSize = (rel) => {
  const b = readBuffer(rel);
  assert.equal(b.toString('latin1', 1, 4), 'PNG', rel + ' is not a PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bitDepth: b[24], colorType: b[25] };
};
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const nearTuple = (a, b, eps = 1e-3) => a.length === b.length && a.every((v, i) => near(v, b[i], eps));

const EXPECTED_CADPA = '9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631';
const LAUNCH_ART = {
  launch_board: { width: 1170, height: 2532, displayWidth: 390, displayHeight: 844, source: 'board.png' },
  launch_title: { width: 1170, height: 672, displayWidth: 376, displayHeight: 215.95897, source: 'title.png' },
  launch_four_cats: { width: 1170, height: 864, displayWidth: 390, displayHeight: 288, source: 'four-cats.png' },
  launch_gold: { width: 240, height: 240, displayWidth: 80, displayHeight: 80, source: 'gold.png' },
  launch_button: { width: 960, height: 450, displayWidth: 310, displayHeight: 145.3125, source: 'button.png' },
  launch_button_down: { width: 960, height: 450, displayWidth: 310, displayHeight: 145.3125, source: 'button-down.png' },
  launch_cadpa8: { width: 91, height: 117, displayWidth: 140 / 3, displayHeight: 60, source: 'cadpa-8.png' },
};
const LAUNCH_FILES = [
  ...Object.keys(LAUNCH_ART).flatMap((key) => [key + '.png', key + '.png.meta']),
  'LaunchView.prefab',
  'LaunchView.prefab.meta',
].sort();
const LAUNCH_ART_DIR = 'assets/art/launch';
const SOURCE_DIR = 'docs/ui/launch-board/source';
const PREFAB_REL = LAUNCH_ART_DIR + '/LaunchView.prefab';

function bundleExports(names) {
  const mod = { exports: {} };
  const code = buildSync({
    stdin: {
      contents: names.map((name) => 'export * from "./assets/scripts/' + name + '";').join('\n'),
      resolveDir: ROOT,
    },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    target: 'es2020',
    tsconfig: path.join(ROOT, 'tsconfig.check.json'),
  }).outputFiles[0].text;
  new Function('module', 'exports', code)(mod, mod.exports);
  return mod.exports;
}

function compressUuid(uuid) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const hex = uuid.replace(/-/g, '');
  assert.equal(hex.length, 32, 'uuid hex length for ' + uuid);
  let out = hex.slice(0, 5);
  for (let i = 5; i < hex.length; i += 3) {
    const value = parseInt(hex.slice(i, i + 3), 16);
    out += alphabet[value >> 6] + alphabet[value & 63];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Static audit
// ---------------------------------------------------------------------------
function staticAudit() {
  let passed = 0;
  const pass = (name, detail) => {
    passed++;
    console.log('PASS  ' + name + (detail === undefined ? '' : '  ' + JSON.stringify(detail)));
  };

  // --- manifest + 7 runtime images -----------------------------------------
  const manifest = readJson('tools/launch-ui-art.manifest.json');
  assert.equal(manifest.design.width, 390);
  assert.equal(manifest.design.height, 844);
  assert.equal(manifest.trimType, 'none', 'transparent layer rectangles stay untrimmed');
  assert.equal(manifest.sourceDir, SOURCE_DIR + '/layers');
  assert.equal(manifest.sourceArchive, SOURCE_DIR);
  const expectedKeys = Object.keys(LAUNCH_ART).sort();
  assert.deepEqual(Object.keys(manifest.images).sort(), expectedKeys, 'manifest images');
  assert.deepEqual(Object.keys(manifest.sprites).sort(), expectedKeys, 'manifest sprites');
  assert.equal(manifest.totals.count, 7);
  const dirFiles = fs.readdirSync(path.join(ROOT, LAUNCH_ART_DIR)).sort();
  assert.deepEqual(dirFiles, LAUNCH_FILES, 'assets/art/launch only contains the 7 runtime PNGs + prefab');
  assert.equal(readJson(LAUNCH_ART_DIR + '.meta').importer, 'directory', 'launch art directory meta');

  let outputBytes = 0;
  for (const [key, spec] of Object.entries(LAUNCH_ART)) {
    const rec = manifest.images[key];
    assert(rec, 'manifest entry ' + key);
    const rel = LAUNCH_ART_DIR + '/' + key + '.png';
    const meta = readJson(rel + '.meta');
    assert.equal(meta.importer, 'image');
    assert.equal(meta.imported, true);
    assert.equal(meta.userData.type, 'sprite-frame');
    assert.equal(meta.uuid, rec.uuid, key + ' uuid');
    assert.equal(rec.spriteFrame, rec.uuid + '@f9941');
    assert.equal(meta.subMetas.f9941.uuid, rec.spriteFrame, key + ' spriteFrame uuid');
    const frame = meta.subMetas.f9941.userData;
    // Untrimmed transparent rectangle: frame size == raw image size.
    assert.equal(frame.trimType, 'none', key + ' trimType');
    assert.equal(frame.pivotX, 0.5);
    assert.equal(frame.pivotY, 0.5);
    assert.deepEqual(
      [frame.width, frame.height, frame.rawWidth, frame.rawHeight],
      [spec.width, spec.height, spec.width, spec.height],
      key + ' untrimmed frame size'
    );
    assert.equal(rec.file, key + '.png');
    assert.equal(rec.outputPath, rel);
    assert.equal(rec.source, spec.source);
    assert.deepEqual([rec.width, rec.height], [spec.width, spec.height], key + ' runtime size');
    assert(near(rec.displayWidth, spec.displayWidth, 1e-4), key + ' display width');
    assert(near(rec.displayHeight, spec.displayHeight, 1e-4), key + ' display height');
    const dims = pngSize(rel);
    assert.deepEqual([dims.w, dims.h], [spec.width, spec.height], key + ' PNG header');
    assert.equal(dims.bitDepth, 8, key + ' bit depth');
    const bytes = readBuffer(rel).length;
    assert.equal(bytes, rec.outputBytes, key + ' bytes');
    assert.equal(sha256File(rel), rec.outputSha256, key + ' output sha256');
    outputBytes += bytes;
  }
  assert.equal(manifest.totals.outputBytes, outputBytes, 'manifest output total');
  assert(manifest.totals.launchBudgetBytes === 1048576 && outputBytes <= manifest.totals.launchBudgetBytes, 'launch art within 1 MiB budget', {
    bytes: outputBytes,
  });
  pass('launch art: 7 runtime PNGs + sprite-frame metas + 1 MiB budget', { bytes: outputBytes });

  // Six foreground layers are palettised; CADPA stays a raw RGBA copy.
  for (const key of expectedKeys) {
    const dims = pngSize(LAUNCH_ART_DIR + '/' + key + '.png');
    if (key === 'launch_cadpa8') assert.equal(dims.colorType, 6, 'CADPA keeps truecolour RGBA');
    else assert.equal(dims.colorType, 3, key + ' is an indexed palette PNG');
  }
  assert.equal(manifest.images.launch_cadpa8.compression, 'raw-copy');
  pass('launch art compression: 6 palette layers, CADPA raw RGBA');

  // --- sources archived outside assets/, never packaged ---------------------
  const sourceLayers = manifest.sourceDir;
  const sourceHashes = new Map();
  for (const [key, spec] of Object.entries(LAUNCH_ART)) {
    const src = path.join(sourceLayers, spec.source);
    assert(fs.existsSync(path.join(ROOT, src)), 'archived source layer ' + src);
    const hash = sha256File(src);
    assert.equal(hash, manifest.images[key].sourceSha256, key + ' source sha256');
    sourceHashes.set(hash, src);
  }
  const referenceJpg = path.join(SOURCE_DIR, 'cgigc-07.jpg');
  assert(fs.existsSync(path.join(ROOT, referenceJpg)), 'official CADPA reference JPG archived');
  assert.equal(sha256File(referenceJpg), manifest.cadpa.referenceJpeg.sha256);
  sourceHashes.set(sha256File(referenceJpg), referenceJpg);
  assert(fs.existsSync(path.join(ROOT, SOURCE_DIR, 'README.md')), 'source archive README');
  const assetFiles = fs
    .readdirSync(path.join(ROOT, 'assets'), { recursive: true })
    .map((file) => path.join('assets', file).split(path.sep).join('/'))
    .filter((file) => fs.statSync(path.join(ROOT, file)).isFile());
  for (const file of assetFiles) {
    if (!/\.(png|jpe?g)$/i.test(file)) continue;
    // CADPA is intentionally a byte-identical raw copy; every other source
    // layer / the official reference JPG must never appear under assets/.
    if (file === LAUNCH_ART_DIR + '/launch_cadpa8.png') continue;
    const hash = sha256File(file);
    assert(!sourceHashes.has(hash), 'source/reference image must not be imported into assets: ' + file + ' == ' + sourceHashes.get(hash));
  }
  for (const file of fs.readdirSync(path.join(ROOT, LAUNCH_ART_DIR))) {
    assert(!/advice|wood|cgigc|board-launch|board-pressed|board-\d+|reference|\.jpe?g$/i.test(file), 'forbidden launch art file: ' + file);
  }
  pass('launch sources: archived under docs/ui/launch-board/source, absent from assets/');

  // --- CADPA 8+ byte-exact ------------------------------------------------
  const cadpa = manifest.cadpa;
  assert.equal(cadpa.expectedSha256, EXPECTED_CADPA);
  assert.equal(cadpa.sourceSha256, EXPECTED_CADPA);
  assert.equal(cadpa.outputSha256, EXPECTED_CADPA);
  assert.equal(cadpa.verified, true);
  assert.equal(cadpa.rawCopy, true);
  assert.equal(cadpa.bytes, 16897);
  assert.deepEqual(cadpa.cropRect, { x: 129, y: 2233, w: 91, h: 117 });
  assert.equal(sha256File(path.join(sourceLayers, 'cadpa-8.png')), EXPECTED_CADPA, 'archived CADPA original');
  assert.equal(sha256File(LAUNCH_ART_DIR + '/launch_cadpa8.png'), EXPECTED_CADPA, 'asset CADPA original');
  assert.equal(sha256File(LAUNCH_ART_DIR + '/launch_cadpa8.png'), manifest.images.launch_cadpa8.outputSha256);
  assert.equal(readBuffer(LAUNCH_ART_DIR + '/launch_cadpa8.png').length, 16897);
  assert.deepEqual(pngSize(LAUNCH_ART_DIR + '/launch_cadpa8.png'), { w: 91, h: 117, bitDepth: 8, colorType: 6 });
  pass('CADPA 8+ original SHA-256, 91x117 raw copy', { sha256: EXPECTED_CADPA });

  // --- copy contract -------------------------------------------------------
  const copy = bundleExports(['LaunchCopy']).LAUNCH_COPY;
  assert.equal(copy.title, '喵了个喵咪呀');
  assert.equal(copy.button, '开始游戏');
  assert.equal(copy.advice.header, '健康游戏忠告');
  assert.deepEqual([...copy.advice.lines], [
    '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。',
    '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
  ]);
  assert.equal(copy.rating.title, '适龄提示');
  assert.equal(copy.rating.badge, '8+');
  assert.equal(copy.rating.close, '我知道了');
  assert.equal(copy.rating.body.length, 4);
  assert.deepEqual([...copy.rating.body], [
    '本游戏为轻度休闲消除类游戏，',
    '适合 8 周岁及以上用户。',
    '请合理安排游戏时间，注意保护视力，',
    '在家长指导下健康游戏。',
  ]);
  assert.equal(copy.rating.approved, false, '8+ explanation still pending platform confirmation');
  assert(typeof copy.rating.reviewNote === 'string' && copy.rating.reviewNote.length > 0, 'review note for release blocker');
  const allCopy = [
    copy.title,
    copy.button,
    copy.advice.header,
    ...copy.advice.lines,
    copy.rating.title,
    copy.rating.badge,
    ...copy.rating.body,
    copy.rating.close,
  ].join('');
  // The modal must not claim an approval status or unconfirmed capabilities.
  assert(!/过审|通过|已审核|防沉迷时长|付费|充值|联网|社交|版号|ISBN|备案/.test(copy.rating.body.join('')), '8+ body makes no unconfirmed claims');
  assert(!/过审|通过|已审核/.test(copy.rating.reviewNote), 'review note does not claim approval');
  pass('launch copy: title/start/advice/8+ modal + approved=false', { chars: allCopy.length });

  // --- fonts: subset covers all launch copy, asset + WeChat TTF identical ---
  const { collect, verify } = require('../tools/font-coverage.cjs');
  const coverage = collect();
  verify(coverage);
  const charsetText = readText('assets-wechat/fonts/charset.txt');
  const report = readJson('assets-wechat/fonts/subset-report.json');
  const reported = report.fonts.find((f) => f.output === 'mimi-rounded-subset.ttf');
  assert(reported && reported.output_uncovered_count === 0, 'font report has no uncovered glyphs');
  const launchChars = new Set();
  for (const ch of allCopy) if (ch.codePointAt(0) >= 0x80) launchChars.add(ch);
  for (const ch of launchChars) {
    assert(coverage.unionForSubset.chars.includes(ch), 'font coverage scan includes launch copy char ' + ch);
    assert(charsetText.includes(ch), 'charset.txt includes launch copy char ' + ch);
    assert(report.charset.chars.includes(ch), 'subset report includes launch copy char ' + ch);
  }
  const wechatTtf = 'assets-wechat/fonts/mimi-rounded-subset.ttf';
  const assetTtf = 'assets/art/maple/fonts/mimi-rounded-subset.ttf';
  const ttfHash = sha256File(wechatTtf);
  assert.equal(sha256File(assetTtf), ttfHash, 'Cocos TTF is the same subset as the WeChat font');
  assert.equal(reported.output_sha256, ttfHash, 'font report matches the shipped TTF');
  assert.equal(reported.family, 'MimiRoundedSubset');
  const fontMeta = readJson(assetTtf + '.meta');
  assert.equal(fontMeta.importer, 'ttf-font');
  assert.equal(fontMeta.uuid, manifest.font.uuid);
  assert.equal(sha256File(assetTtf), manifest.font.assetSha256);
  assert.equal(manifest.font.synced, true);
  pass('fonts: launch copy chars in subset/charset/report, asset TTF synced', { chars: launchChars.size, ttfBytes: readBuffer(assetTtf).length });

  // --- editable LaunchView.prefab ------------------------------------------
  const prefab = readJson(PREFAB_REL);
  const prefabMeta = readJson(PREFAB_REL + '.meta');
  const prefabManifest = readJson('tools/launch-ui-prefab.manifest.json');
  assert.equal(prefabMeta.importer, 'prefab');
  assert.equal(prefabMeta.imported, true);
  assert.equal(prefabMeta.userData.syncNodeName, 'LaunchView');
  assert.equal(prefab[0].__type__, 'cc.Prefab');
  assert.equal(prefab[0]._name, 'LaunchView');
  const refOf = (ref) => prefab[ref.__id__];
  const root = refOf(prefab[0].data);
  assert.equal(root.__type__, 'cc.Node');
  assert.equal(root._name, 'LaunchView');
  assert.equal(root._parent, null);
  assert.equal(prefabMeta.uuid, prefabManifest.prefabUuid, 'prefab meta uuid matches its generator manifest');

  const TREE = {
    LaunchView: ['Backdrop', 'Title', 'Cats', 'Gold', 'StartButton', 'AdviceHeader', 'AdviceLine1', 'AdviceLine2', 'Rating', 'Modal'],
    StartButton: ['Normal', 'Pressed'],
    Modal: ['ModalDim', 'ModalPanel', 'ModalTitle', 'ModalBadge', 'ModalBody', 'ModalClose'],
    ModalClose: ['Btn', 'CloseLabel'],
  };
  const nodes = new Map();
  const scriptComponents = [];
  function visit(node, parentAnchor, parentName, expectedParent) {
    assert.equal(node.__type__, 'cc.Node');
    assert(!nodes.has(node._name), 'duplicate prefab node ' + node._name);
    if (expectedParent) assert.equal(refOf(node._parent), expectedParent, node._name + ' parent link');
    assert.equal(node._layer, 33554432, node._name + ' UI_2D layer');
    const comps = (node._components || []).map(refOf);
    const ui = comps.filter((c) => c.__type__ === 'cc.UITransform');
    assert.equal(ui.length, 1, node._name + ' has one UITransform');
    const size = { w: ui[0]._contentSize.width, h: ui[0]._contentSize.height };
    const anchor = [ui[0]._anchorPoint.x, ui[0]._anchorPoint.y];
    const lpos = { x: node._lpos.x, y: node._lpos.y };
    assert(near(node._lscale.x, 1) && near(node._lscale.y, 1) && near(node._lscale.z, 1), node._name + ' unit scale');
    // Root/modals use a top-left anchor; children positions are relative to
    // the parent's anchor point (Cocos convention), y up in local space.
    const center = {
      x: parentAnchor.x + lpos.x + (0.5 - anchor[0]) * size.w,
      y: parentAnchor.y - lpos.y - (0.5 - anchor[1]) * size.h,
    };
    const anchorPoint = { x: parentAnchor.x + lpos.x, y: parentAnchor.y - lpos.y };
    nodes.set(node._name, { node, comps, size, anchor, lpos, center, anchorPoint, parent: parentName });
    for (const comp of comps) if (!String(comp.__type__).startsWith('cc.')) scriptComponents.push({ node: node._name, comp });
    const children = (node._children || []).map(refOf);
    assert.deepEqual(children.map((c) => c._name), TREE[node._name] || [], node._name + ' child order');
    for (const child of children) visit(child, anchorPoint, node._name, node);
  }
  visit(root, { x: 0, y: 0 }, null, null);
  assert.deepEqual([...nodes.keys()].sort(), [...prefabManifest.tree.map((p) => p.split('/').pop())].sort(), 'prefab node set matches its manifest');
  assert.equal(nodes.size, 21, '21 editable prefab nodes');

  // Baseline geometry from LaunchLayout at the 390x844 reference (q=1).
  const CENTERS = {
    LaunchView: [195, 422],
    Backdrop: [195, 422],
    Title: [195, 189.979485],
    Cats: [195, 420],
    Gold: [195, 331],
    StartButton: [195, 615.65625],
    Normal: [195, 615.65625],
    Pressed: [195, 615.65625],
    AdviceHeader: [195, 763],
    AdviceLine1: [195, 781],
    AdviceLine2: [195, 797],
    Rating: [35.333333, 84],
    Modal: [195, 422],
    ModalDim: [195, 422],
    ModalPanel: [195, 422],
    ModalTitle: [195, 226.473988],
    ModalBadge: [195, 300.473988],
    ModalBody: [195, 399.973988],
    ModalClose: [195, 593.473988],
    Btn: [195, 593.473988],
    CloseLabel: [195, 593.473988],
  };
  const SIZES = {
    LaunchView: [390, 844],
    Backdrop: [390, 844],
    Title: [376, 215.95897],
    Cats: [390, 288],
    Gold: [80, 80],
    StartButton: [310, 145.3125],
    Normal: [310, 145.3125],
    Pressed: [310, 145.3125],
    AdviceHeader: [344, 20],
    AdviceLine1: [344, 20],
    AdviceLine2: [344, 20],
    Rating: [46.666667, 60],
    Modal: [390, 844],
    ModalDim: [390, 844],
    ModalPanel: [304, 499.052023],
    ModalTitle: [240, 34],
    ModalBadge: [46.666667, 60],
    ModalBody: [264, 109],
    ModalClose: [156, 48],
    Btn: [156, 48],
    CloseLabel: [156, 48],
  };
  for (const [name, [cx, cy]] of Object.entries(CENTERS)) {
    const rec = nodes.get(name);
    assert(rec, 'prefab node ' + name);
    assert(nearTuple([rec.center.x, rec.center.y], [cx, cy], 2e-3), name + ' centre ' + JSON.stringify(rec.center) + ' != ' + cx + ',' + cy);
  }
  for (const [name, [w, h]] of Object.entries(SIZES)) {
    const rec = nodes.get(name);
    assert(near(rec.size.w, w, 2e-3) && near(rec.size.h, h, 2e-3), name + ' size ' + rec.size.w + 'x' + rec.size.h + ' != ' + w + 'x' + h);
  }
  assert.deepEqual(nodes.get('LaunchView').anchor, [0, 1], 'root anchor 0,1');
  assert.deepEqual(nodes.get('Modal').anchor, [0, 1], 'Modal group anchor 0,1');
  assert(near(nodes.get('Modal').lpos.x, 0) && near(nodes.get('Modal').lpos.y, 0), 'Modal group at local 0,0');
  for (const name of ['Normal', 'Pressed', 'Btn', 'CloseLabel']) {
    const rec = nodes.get(name);
    assert(near(rec.lpos.x, 0) && near(rec.lpos.y, 0), name + ' local (0,0) inside its container');
    assert.deepEqual(rec.anchor, [0.5, 0.5], name + ' centre anchor');
  }
  for (const [name, rec] of nodes) {
    if (name === 'LaunchView' || name === 'Modal') continue;
    assert.deepEqual(rec.anchor, [0.5, 0.5], name + ' centre anchor (applyPlace writes centres)');
  }
  // Default visibility: Modal hidden, Pressed hidden, Normal shown.
  const ACTIVE = { Modal: false, Pressed: false };
  for (const [name, rec] of nodes) assert.equal(rec.node._active, name in ACTIVE ? ACTIVE[name] : true, name + ' default active');
  pass('LaunchView.prefab: 21 nodes, exact tree/order and 390x844 baseline geometry', {
    nodes: nodes.size,
    prefabBytes: readBuffer(PREFAB_REL).length,
  });

  // Script binding: the single custom component is LaunchView.ts's compressed uuid.
  assert.equal(scriptComponents.length, 1, 'one custom script component');
  assert.equal(scriptComponents[0].node, 'LaunchView', 'script sits on the root node');
  const launchViewMeta = readJson('assets/scripts/LaunchView.ts.meta');
  const compressed = compressUuid(launchViewMeta.uuid);
  assert.equal(scriptComponents[0].comp.__type__, compressed, 'LaunchView script compressed uuid');
  assert.equal(scriptComponents[0].comp._enabled, true);
  assert.equal(compressed, prefabManifest.scriptTypes.LaunchView, 'generator manifest cross-check');
  const scriptMetas = prefabManifest.scriptMetas || {};
  for (const name of ['LaunchView', 'LaunchCopy', 'LaunchLayout', 'LaunchUI']) {
    const meta = readJson('assets/scripts/' + name + '.ts.meta');
    assert(scriptMetas[name], 'script meta listed for ' + name);
    assert.equal(meta.uuid, scriptMetas[name].uuid, name + ' script uuid');
  }
  // Input is handled by the shared App/LaunchUI state machine, not prefab buttons.
  for (const forbidden of ['cc.Button', 'cc.BlockInputEvents', 'cc.Widget', 'cc.Mask', 'cc.UIOpacity']) {
    assert(!prefab.some((c) => c && c.__type__ === forbidden), 'prefab must not use ' + forbidden);
  }
  pass('LaunchView.prefab: LaunchView script uuid linked, no Button/BlockInputEvents/Widget/Mask/UIOpacity');

  // Sprites: 11 components, 10 runtime frames (7 launch + maple white/panel/btn_pill).
  const artFrameMap = new Map();
  for (const dir of ['assets/art/launch', 'assets/art/maple']) {
    for (const file of fs.readdirSync(path.join(ROOT, dir))) {
      if (!file.endsWith('.png.meta')) continue;
      const meta = readJson(dir + '/' + file);
      const frame = meta.subMetas && meta.subMetas.f9941 ? meta.subMetas.f9941.uuid : meta.uuid + '@f9941';
      artFrameMap.set(frame, { file: dir + '/' + file.slice(0, -5), meta });
    }
  }
  const launchFrames = Object.fromEntries(Object.entries(manifest.images).map(([key, rec]) => [key, rec.spriteFrame]));
  const mapleFrame = (key) => {
    const meta = readJson('assets/art/maple/' + key + '.png.meta');
    return meta.subMetas.f9941.uuid;
  };
  const SPRITES = {
    Backdrop: { node: 'Backdrop', frame: launchFrames.launch_board, slug: 'launch_board' },
    Title: { node: 'Title', frame: launchFrames.launch_title, slug: 'launch_title' },
    Cats: { node: 'Cats', frame: launchFrames.launch_four_cats, slug: 'launch_four_cats' },
    Gold: { node: 'Gold', frame: launchFrames.launch_gold, slug: 'launch_gold' },
    Normal: { node: 'Normal', frame: launchFrames.launch_button, slug: 'launch_button' },
    Pressed: { node: 'Pressed', frame: launchFrames.launch_button_down, slug: 'launch_button_down' },
    Rating: { node: 'Rating', frame: launchFrames.launch_cadpa8, slug: 'launch_cadpa8' },
    ModalBadge: { node: 'ModalBadge', frame: launchFrames.launch_cadpa8, slug: 'launch_cadpa8' },
    ModalDim: { node: 'ModalDim', frame: mapleFrame('white'), slug: 'maple/white' },
    ModalPanel: { node: 'ModalPanel', frame: mapleFrame('panel'), slug: 'maple/panel' },
    Btn: { node: 'Btn', frame: mapleFrame('btn_pill'), slug: 'maple/btn_pill' },
  };
  let spriteCount = 0;
  let labelCount = 0;
  const usedFrames = new Set();
  for (const rec of nodes.values()) {
    const sprites = rec.comps.filter((c) => c.__type__ === 'cc.Sprite');
    const labels = rec.comps.filter((c) => c.__type__ === 'cc.Label');
    assert(sprites.length <= 1 && labels.length <= 1, rec.node._name + ' single renderer');
    for (const sprite of sprites) {
      spriteCount++;
      const frame = sprite._spriteFrame && sprite._spriteFrame.__uuid__;
      assert(frame, rec.node._name + ' sprite frame');
      assert(artFrameMap.has(frame), rec.node._name + ' frame resolves to a real image meta: ' + frame);
      assert(sprite._sizeMode === 0, rec.node._name + ' CUSTOM size mode');
      assert(sprite._isTrimmedMode === true, rec.node._name + ' keeps untrimmed rect');
      assert(sprite._type === 0, rec.node._name + ' simple sprite');
      usedFrames.add(frame);
    }
    for (const label of labels) labelCount++;
  }
  assert.equal(spriteCount, 11, '11 Sprite components');
  assert.equal(labelCount, 6, '6 Label components');
  for (const [name, spec] of Object.entries(SPRITES)) {
    const rec = nodes.get(name);
    const sprite = rec.comps.find((c) => c.__type__ === 'cc.Sprite');
    assert(sprite, name + ' Sprite component');
    assert.equal(sprite._spriteFrame.__uuid__, spec.frame, name + ' sprite frame = ' + spec.slug);
    const color = sprite._color;
    if (name === 'ModalDim') {
      assert.deepEqual([color.r, color.g, color.b, color.a], [0, 0, 0, 158], 'ModalDim is a black 158 alpha scrim');
    } else if (name === 'Btn') {
      assert.deepEqual([color.r, color.g, color.b, color.a], [167, 90, 50, 255], 'Btn is #A75A32');
    } else {
      assert.deepEqual([color.r, color.g, color.b, color.a], [255, 255, 255, 255], name + ' untinted');
    }
  }
  assert.equal(usedFrames.size, 10, '10 distinct runtime frames: 7 launch + white/panel/btn_pill');
  pass('LaunchView.prefab: 11 Sprite components resolve 7 launch_* + maple white/panel/btn_pill', { spriteCount, frames: usedFrames.size });

  // Labels: exact LaunchCopy strings, colours, sizes and the shared TTF.
  const LABELS = {
    AdviceHeader: { string: copy.advice.header, fontSize: 12, lineHeight: 16, color: [112, 67, 43] },
    AdviceLine1: { string: copy.advice.lines[0], fontSize: 10.8, lineHeight: 16, color: [106, 66, 44] },
    AdviceLine2: { string: copy.advice.lines[1], fontSize: 10.8, lineHeight: 16, color: [106, 66, 44] },
    ModalTitle: { string: copy.rating.title, fontSize: 24, lineHeight: 34, color: [109, 58, 29] },
    ModalBody: { string: copy.rating.body.join('\n'), fontSize: 14, lineHeight: 27, color: [106, 66, 44] },
    CloseLabel: { string: copy.rating.close, fontSize: 18, lineHeight: 26, color: [255, 248, 223] },
  };
  for (const [name, spec] of Object.entries(LABELS)) {
    const rec = nodes.get(name);
    const label = rec.comps.find((c) => c.__type__ === 'cc.Label');
    assert(label, name + ' Label component');
    assert.equal(label._string, spec.string, name + ' text from LaunchCopy');
    assert.equal(label._fontSize, spec.fontSize, name + ' font size');
    assert.equal(label._lineHeight, spec.lineHeight, name + ' line height');
    assert.deepEqual([label._color.r, label._color.g, label._color.b, label._color.a], [...spec.color, 255], name + ' colour');
    assert.equal(label._font && label._font.__uuid__, fontMeta.uuid, name + ' binds the project TTF');
    assert.equal(label._isSystemFontUsed, false, name + ' uses the project font');
    assert.equal(label._horizontalAlign, 1, name + ' centred horizontally');
    assert.equal(label._verticalAlign, 1, name + ' centred vertically');
    assert.equal(label._overflow, 1, name + ' CLAMP overflow');
    assert.equal(label._enableWrapText, false, name + ' fixed lines (no wrap)');
    assert.equal(label._enableOutline, false, name + ' no outline');
    assert.equal(label._enableShadow, false, name + ' no shadow');
  }
  // ModalBody holds four fixed lines in a 109px box with 27px line height.
  assert.equal(LABELS.ModalBody.string.split('\n').length, 4);
  assert(nodes.get('ModalBody').size.h >= 4 * 27 - 1, 'ModalBody box fits four 27px lines');
  pass('LaunchView.prefab: 6 Labels match LaunchCopy/colours/line metrics and bind the TTF', { labels: labelCount });

  // No reference sheet / advice image / alternate wood / source JPG in prefab.
  const allowedFrames = new Set(Object.keys(SPRITES).map((name) => SPRITES[name].frame));
  for (const frame of usedFrames) assert(allowedFrames.has(frame), 'unexpected sprite frame in prefab: ' + frame);
  assert.equal(nodes.size, 21);
  pass('LaunchView.prefab: no reference/advice/wood/source art; only the 10 approved frames');

  console.log('Static launch audit passed:', passed, 'checks.');
}

// ---------------------------------------------------------------------------
// Browser real-touch flow
// ---------------------------------------------------------------------------
async function browserFlow({ shots }) {
  const { chromium } = require('playwright-core');
  const routes = require('./level-routes.cjs');
  const { pathToFileURL } = require('node:url');
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({ executablePath, headless: true });
  const evidenceDir = path.join(ROOT, 'preview', 'launch');
  if (shots) fs.mkdirSync(evidenceDir, { recursive: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on('pageerror', (error) => {
      errors.push(error);
      console.error('PAGEERROR', error);
    });
    page.setDefaultTimeout(12000);
    const url = pathToFileURL(path.join(ROOT, 'preview', 'FourPaws.html')).href + '#studio';
    await page.addInitScript(() => {
      window.loops = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) window.loops.push(this.buffer ? this.buffer.duration : 0);
        return start.apply(this, args);
      };
    });
    const cdp = await page.context().newCDPSession(page);

    // ---- page helpers -----------------------------------------------------
    const waitLoaded = () => page.waitForFunction(() => window.loaded);
    const seed = async (entries) => {
      await page.goto(url);
      await waitLoaded();
      await page.evaluate((entries) => {
        for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value));
      }, entries);
      await page.reload();
      await waitLoaded();
    };
    const reload = async () => {
      await page.reload();
      await waitLoaded();
    };
    const render = () => page.evaluate(() => mimi.render());
    const state = () =>
      page.evaluate(() => {
        const s = mimi.inspect();
        return {
          mode: s.mode,
          launch: s.launch || null,
          launchSnapshot: mimi.launchSnapshot(),
          launchLayout: s.launchLayout || null,
          home: s.home || null,
          homeLayout: s.homeLayout || null,
          sound: s.sound,
          levelProgress: s.levelProgress || null,
          battleFields: ['s', 'now', 'attack', 'won', 'victory', 'options', 'level', 'paused'].filter((key) => key in s),
          audio: mimiAudio(),
          loops: window.loops.length,
          storedLevels: localStorage.getItem('mimi.levels'),
          storedSound: localStorage.getItem('mimi.sound'),
          canvas: (() => {
            const r = document.querySelector('canvas').getBoundingClientRect();
            return { left: r.left, top: r.top, width: r.width, height: r.height };
          })(),
        };
      });
    const launchLayout = () => page.evaluate(() => mimi.inspect().launchLayout);
    const screenOf = (layoutKey, x, y) =>
      page.evaluate(
        ([layoutKey, x, y]) => {
          const g = mimi.inspect()[layoutKey];
          const r = document.querySelector('canvas').getBoundingClientRect();
          return [r.left + g.x0 + x * g.u, r.top + (g.y0 || 0) + y * g.u];
        },
        [layoutKey, x, y]
      );
    const launchScreen = (x, y) => screenOf('launchLayout', x, y);
    const homeScreen = (x, y) => screenOf('homeLayout', x, y);
    const battleScreen = (x, y) => screenOf('layout', x, y); // maple/game layout in battle
    const touch = (type, points) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y, id]) => ({ x, y, id })),
      });
    const touchStart = (pt, id = 1) => touch('touchStart', [[...pt, id]]);
    const touchMove = (pt, id = 1) => touch('touchMove', [[...pt, id]]);
    const touchEnd = (points = []) => touch('touchEnd', points);
    const touchCancel = () => touch('touchCancel', []);
    const tapAt = async (pt) => {
      await touchStart(pt);
      await touchEnd();
      await render();
    };
    const tapLaunch = async (x, y) => tapAt(await launchScreen(x, y));
    const tapHome = async (x, y) => tapAt(await homeScreen(x, y));
    const tapBattle = async (x, y) => tapAt(await battleScreen(x, y));
    const tapPoint = async (pt) => {
      await touchStart(pt);
      await touchEnd();
      await render();
    };
    const advance = (ms) =>
      page.evaluate((ms) => {
        for (let left = ms; left > 0; left -= 50) mimi.tick(Math.min(50, left));
        mimi.render();
      }, ms);
    const waitLayout = (w, h) =>
      page.waitForFunction(
        ([w, h]) => {
          const s = mimi.inspect();
          return s.launchLayout && Math.abs(s.launchLayout.w - w) < 1 && Math.abs(s.launchLayout.h - h) < 1;
        },
        [w, h]
      );
    const winLevel1 = async () => {
      for (const cell of routes[0]) {
        const pt = await page.evaluate((i) => {
          const r = document.querySelector('canvas').getBoundingClientRect();
          return [r.left + (mimi.debug.cx(i) * r.width) / 520, r.top + (mimi.debug.cy(i) * r.height) / 1024];
        }, cell);
        await touchStart(pt);
        await touchEnd();
        await page.waitForTimeout(30);
        await page.evaluate(() => {
          for (let n = 0; n < 80 && mimi.inspect().attack; n++) mimi.tick(50);
          mimi.render();
        });
      }
      assert.equal(await page.evaluate(() => mimi.inspect().won), true, 'level 1 route wins');
    };
    const homeEntered = async ({ music = true } = {}) => {
      const s = await state();
      assert.equal(s.mode, 'home');
      assert.equal(s.launch, null);
      assert.equal(s.launchSnapshot, null);
      assert.equal(s.home.selector, false);
      assert.equal(s.home.toast, null);
      assert.deepEqual(s.battleFields, [], 'home inspect has no battle fields before startRun');
      if (music) assert.equal(s.audio.track, 'home', 'entering home starts the home scene');
      else {
        assert.equal(s.audio.track, '', 'muted home starts no music');
        assert.equal(s.audio.muted, true);
      }
      assert.notEqual(s.audio.last, 'close', 'first entry into home plays no close cue');
      return s;
    };
    const launchChecked = async () => {
      const s = await state();
      assert.equal(s.mode, 'launch');
      assert.deepEqual(s.battleFields, [], 'launch inspect has no battle fields');
      assert(s.launch && typeof s.launch.now === 'number', 'launch snapshot exposed');
      assert.equal(s.launch.started, false);
      assert.equal(s.launch.pressed, false);
      assert.equal(s.launch.modal, false);
      assert.equal(s.launch.pointer, null);
      assert.equal(typeof s.launch.copyApproved, 'boolean');
      assert(s.launchLayout && s.homeLayout, 'launch + home layouts exposed');
      return s;
    };

    // =====================================================================
    // A. Fresh profile: launch first, silent, inert targets, 8+ modal,
    //    press/cancel/move, multi-touch, start -> home (not battle), guard,
    //    pause/victory returns.
    // =====================================================================
    await page.goto(url);
    await waitLoaded();
    let s = await launchChecked();
    assert.equal(s.launch.copyApproved, false, '8+ copy stays unapproved');
    assert.equal(s.sound, true);
    assert.deepEqual(s.levelProgress, { unlocked: 1, current: 1, completed: false });
    assert.equal(s.storedLevels, null);
    assert.equal(s.audio.created, false, 'no AudioContext before any touch');
    assert.equal(s.audio.track, '', 'no music track on the launch page');
    assert.equal(s.audio.plays, 0);
    assert.equal(s.audio.last, '');
    assert.equal(s.loops, 0, 'no looping music started automatically');
    if (shots) {
      await render();
      await page.screenshot({ path: path.join(evidenceDir, 'launch-844.png') });
    }

    // Waiting / advancing the launch clock never auto-enters home or battle.
    await page.waitForTimeout(550);
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++) mimi.tick(750);
      mimi.render();
    });
    s = await launchChecked();
    assert(s.launch.now >= 3000, 'launch clock advances with tick: ' + s.launch.now);
    assert(s.battleFields.length === 0);
    assert.equal(s.audio.created, false, 'launch stays silent without input');
    assert.equal(s.audio.track, '');
    assert.equal(s.audio.plays, 0);
    assert.equal(s.loops, 0);
    console.log('PASS  launch first screen: silent, no auto audio, no battle init', { launchNow: s.launch.now });

    // Every debug/test bypass is ignored while launch is the first screen.
    await page.evaluate(() => {
      mimi.startRun();
      mimi.init();
      mimi.init(true);
      mimi.showHome();
      mimi.resetProgress();
      mimi.debug.start(0);
      mimi.debug.preview(0);
      mimi.debug.setActive(1);
      mimi.key('p');
      mimi.key(' ');
      mimi.action('pause');
      mimi.action('mute');
      mimi.action('tool', 1);
      mimi.action('start');
      mimi.homeAction && mimi.homeAction('start');
      mimi.homeAction && mimi.homeAction('selector');
      mimi.toggleSound && mimi.toggleSound();
      mimi.togglePause && mimi.togglePause();
      mimi.chooseTool && mimi.chooseTool(0);
    });
    s = await launchChecked();
    assert.deepEqual(s.levelProgress, { unlocked: 1, current: 1, completed: false });
    assert.equal(s.storedLevels, null, 'resetProgress during launch does not write the save');
    assert.equal(s.sound, true, 'sound toggle ignored during launch');
    assert.equal(s.audio.track, '');
    assert.equal(s.audio.plays, 0);
    assert.equal(s.loops, 0);
    console.log('PASS  launch rejects startRun/init/showHome/resetProgress/debug/key/action bypasses');

    // Inert targets: fish, title, cats, blank, advice.
    for (const [x, y, label] of [
      [195, 331, 'fish'],
      [195, 190, 'title'],
      [195, 420, 'cats'],
      [370, 420, 'blank'],
      [195, 781, 'advice'],
    ]) {
      await tapLaunch(x, y);
      s = await launchChecked();
      assert.equal(s.launch.started, false, label + ' must not start');
      assert.equal(s.audio.track, '', label + ' must not start music');
      assert.equal(s.audio.plays, 0, label + ' plays no sound');
      assert.equal(s.audio.last, '', label + ' plays no cue');
      assert.equal(s.loops, 0, label + ' starts no loop');
      assert.equal(s.storedLevels, null);
    }
    console.log('PASS  launch inert targets (fish/title/cats/blank/advice) never start or play audio');

    // Press, slide off and release: pressed mirror restores and nothing starts.
    const plate = await launchScreen(195, 617.5);
    const fish = await launchScreen(195, 331);
    await touchStart(plate);
    await render();
    s = await state();
    assert.equal(s.mode, 'launch');
    assert.equal(s.launch.pressed, true);
    assert.equal(s.launch.started, false);
    assert(s.launch.pointer !== null);
    assert.equal(s.audio.track, '', 'holding the plate starts no music yet');
    assert.equal(s.audio.plays, 0);
    if (shots) await page.screenshot({ path: path.join(evidenceDir, 'pressed-844.png') });
    await touchMove(fish);
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false, 'sliding off the plate restores the normal sprite');
    assert(s.launch.pointer !== null, 'the same pointer is still tracked');
    await touchEnd();
    await render();
    s = await launchChecked();
    assert.equal(s.launch.started, false);
    assert.equal(s.audio.track, '');
    assert.equal(s.audio.plays, 0);
    // Real touch cancel clears the press and a release afterwards is inert.
    await touchStart(plate);
    assert.equal((await state()).launch.pressed, true);
    await touchCancel();
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false);
    assert.equal(s.launch.pointer, null);
    assert.equal(s.mode, 'launch');
    // Multi-touch: a second finger cannot start; lifting it keeps the press;
    // cancelling the primary pointer restores the page.
    const second = await launchScreen(120, 690);
    await touch('touchStart', [[...plate, 1], [...second, 2]]);
    await render();
    s = await state();
    assert.equal(s.launch.pressed, true);
    assert(s.launch.pointer !== null);
    await touchEnd([[...second, 2]]); // lift the secondary finger
    await render();
    s = await state();
    assert.equal(s.mode, 'launch', 'lifting a secondary finger cannot start');
    assert.equal(s.launch.pressed, true, 'the primary press stays held');
    await touchCancel();
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false);
    assert.equal(s.launch.pointer, null);
    assert.equal(s.mode, 'launch');
    await page.waitForTimeout(40);
    assert.equal((await state()).audio.track, '');
    console.log('PASS  launch press/aim/release/cancel and multi-touch tracking');

    // 8+ modal: real taps, exclusive input, repeatable open/close, no audio.
    const modalInfo = async () => {
      const g = await launchLayout();
      return g.modal;
    };
    await tapLaunch(35.333, 84);
    await render();
    s = await state();
    assert.equal(s.launch.modal, true, '8+ opens on tap');
    assert.equal(s.mode, 'launch');
    assert.equal(s.audio.track, '', '8+ does not start music');
    assert.equal(s.audio.plays, 0);
    assert.equal(s.audio.last, '');
    assert.equal(s.loops, 0);
    if (shots) await page.screenshot({ path: path.join(evidenceDir, 'modal-844.png') });
    // Plate centre now belongs to the modal close button; the lower plate area
    // sits on the panel, so tapping it neither closes nor starts.
    await tapLaunch(195, 645);
    s = await state();
    assert.equal(s.launch.modal, true, 'panel tap keeps the modal');
    assert.equal(s.mode, 'launch');
    assert.equal(s.audio.track, '');
    await tapLaunch(195, 400);
    s = await state();
    assert.equal(s.launch.modal, true, 'body tap keeps the modal');
    assert.equal(s.mode, 'launch');
    // Press the close button and drag off: the close mirror restores, panel
    // release keeps the modal open.
    let m = await modalInfo();
    const closeCenter = [m.close.x + m.close.w / 2, m.close.y + m.close.h / 2];
    const closePt = await launchScreen(...closeCenter);
    const panelLow = await launchScreen(195, 648);
    await touchStart(closePt);
    await render();
    s = await state();
    assert.equal(s.launch.closePressed, true);
    await touchMove(panelLow);
    await render();
    assert.equal((await state()).launch.closePressed, false, 'dragging off close restores it');
    await touchEnd();
    await render();
    s = await state();
    assert.equal(s.launch.modal, true, 'releasing on the panel does not close');
    assert.equal(s.mode, 'launch');
    // Dim tap closes.
    await tapLaunch(370, 420);
    s = await state();
    assert.equal(s.launch.modal, false, 'dim tap closes the modal');
    assert.equal(s.mode, 'launch');
    // Repeat open/close through the real close button three times.
    for (let round = 0; round < 3; round++) {
      await tapLaunch(35.333, 84);
      assert.equal((await state()).launch.modal, true, 'reopen ' + round);
      m = await modalInfo();
      await tapPoint(await launchScreen(m.close.x + m.close.w / 2, m.close.y + m.close.h / 2));
      s = await state();
      assert.equal(s.launch.modal, false, 'close ' + round);
      assert.equal(s.mode, 'launch');
    }
    s = await state();
    assert.equal(s.audio.track, '', 'repeated 8+ cycles never start music');
    assert.equal(s.audio.plays, 0);
    assert.equal(s.audio.last, '');
    assert.equal(s.loops, 0);
    assert.equal(s.storedLevels, null);
    console.log('PASS  8+ modal: exclusive input, panel/close/dim, 3 repeat cycles, silent');

    // Real press+release on the plate enters home only.
    await touchStart(plate);
    await touchEnd();
    // 320ms guard: the overlapping second tap, clickAt and action('start') are
    // swallowed. The second tap lands on the home start rect (design 195,625),
    // which overlaps the wooden plate centre. Nothing slow (no screenshot, no
    // sleep) happens between the start release and this second touch.
    const homeStartPt = await homeScreen(195, 625);
    await touchStart(homeStartPt);
    await touchEnd();
    await page.evaluate(() => {
      mimi.render();
      mimi.clickAt(260, 758.2938388625593);
      mimi.action('start');
    });
    s = await state();
    assert.equal(s.mode, 'home', '320ms guard swallows the overlapping second tap');
    assert.equal(s.audio.track, 'home');
    assert.equal(s.audio.last, 'home', 'guard prevents the home start cue');
    assert.deepEqual(s.battleFields, []);
    assert.equal(s.loops, 1);
    s = await homeEntered();
    assert.equal(s.audio.last, 'home', 'first home entry starts only the home scene');
    assert.equal(s.audio.plays, 1);
    assert.deepEqual(s.levelProgress, { unlocked: 1, current: 1, completed: false });
    assert.equal(s.storedLevels, null, 'entering home does not write the save');
    if (shots) {
      await render();
      await page.screenshot({ path: path.join(evidenceDir, 'home-844.png') });
    }
    await page.waitForTimeout(380);
    await tapHome(195, 625);
    s = await state();
    assert.equal(s.mode, 'battle', 'home start works after the 320ms guard');
    assert.equal(s.audio.track, 'play', 'level 1 (boxes) starts the play scene');
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 1);
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 0);
    assert.equal(await page.evaluate(() => mimi.inspect().s.moves), 15);
    assert.equal(s.loops, 2, 'home loop + level play loop');
    if (shots) {
      await render();
      await page.screenshot({ path: path.join(evidenceDir, 'battle-844.png') });
    }
    console.log('PASS  launch start enters home only, 320ms guard blocks the overlapping tap, then home -> battle');

    // Pause -> 回小院 returns to home, never launch.
    await tapBattle(31.5, 87);
    assert.equal(await page.evaluate(() => mimi.isPaused()), true, 'pause button pauses');
    await tapBattle(195, 462);
    s = await state();
    assert.equal(s.mode, 'home', 'pause home exit returns to home');
    assert.equal(s.launch, null);
    assert.equal(s.launchSnapshot, null);
    assert.equal(s.audio.track, 'home');
    assert.equal(s.audio.last, 'close', 'pause exit keeps the close cue');
    await page.waitForTimeout(380);
    await tapHome(195, 625);
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 1, 're-entering restarts the saved level');
    // Win level 1 through the documented route, then 返回 from victory.
    await winLevel1();
    await advance(1000);
    assert.equal(await page.evaluate(() => mimi.inspect().victory.ready), true, 'victory dialog ready');
    const victoryHome = await page.evaluate(() => {
      const b = mimi.inspect().victory.buttons.home;
      const g = mimi.inspect().layout;
      const r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + g.x0 + (b.x + b.w / 2) * g.u, r.top + (g.y0 || 0) + (b.y + b.h / 2) * g.u];
    });
    await tapPoint(victoryHome);
    s = await state();
    assert.equal(s.mode, 'home', 'victory 返回 returns to home');
    assert.equal(s.launchSnapshot, null);
    assert.equal(s.audio.track, 'home');
    assert.equal(s.audio.last, 'close');
    assert.deepEqual(s.levelProgress, { unlocked: 2, current: 2, completed: false });
    assert.equal(JSON.parse(s.storedLevels).current, 2);
    await page.waitForTimeout(380);
    await tapHome(195, 625);
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 2, 'next battle starts level 2 from saved progress');
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 1);
    s = await state();
    assert.equal(s.audio.track, 'play', 'level 2 (ice) starts the play scene');
    console.log('PASS  pause and victory returns go to home (launch never shown again), progress advances');

    // =====================================================================
    // B. Progress + mute retention across reloads.
    // =====================================================================
    await seed({ 'mimi.levels': { unlocked: 20, current: 4, completed: false }, 'mimi.sound': true });
    s = await launchChecked();
    assert.deepEqual(s.levelProgress, { unlocked: 20, current: 4, completed: false }, 'existing progress preserved on launch');
    assert.equal(s.sound, true);
    assert.equal(s.audio.track, '');
    await page.evaluate(() => mimi.resetProgress());
    s = await launchChecked();
    assert.deepEqual(s.levelProgress, { unlocked: 20, current: 4, completed: false }, 'resetProgress ignored on launch');
    assert.deepEqual(JSON.parse(s.storedLevels), { unlocked: 20, current: 4, completed: false });
    // Real start, wait guard, toggle settings off on home, start level 4.
    await touchStart(await launchScreen(195, 617.5));
    await touchEnd();
    await render();
    await homeEntered();
    await page.waitForTimeout(380);
    await tapHome(358.5, 80.5);
    s = await state();
    assert.equal(s.sound, false, 'home settings turns sound off');
    assert.equal(s.home.toast, '音效已关闭');
    assert.equal(s.storedSound, 'false', 'mute persisted');
    await tapHome(195, 625);
    s = await state();
    assert.equal(s.mode, 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 4, 'saved current level 4 starts');
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 3);
    assert.equal(s.sound, false, 'mute survives launch -> home -> battle');
    assert.equal(s.audio.muted, true);
    assert.equal(s.audio.track, '', 'muted battle starts no music');
    await reload();
    s = await launchChecked();
    assert.equal(s.sound, false, 'mute retained across reload on launch');
    assert.equal(s.audio.muted, true);
    assert.equal(s.audio.track, '', 'muted launch stays silent');
    assert.deepEqual(s.levelProgress, { unlocked: 20, current: 4, completed: false });
    await touchStart(await launchScreen(195, 617.5));
    await touchEnd();
    await render();
    s = await homeEntered({ music: false });
    assert.equal(s.sound, false);
    assert.equal(s.audio.muted, true);
    assert.equal(s.audio.track, '', 'muted home starts no music');
    await page.waitForTimeout(380);
    await tapHome(358.5, 80.5);
    s = await state();
    assert.equal(s.sound, true, 'home settings turns sound back on');
    assert.equal(s.home.toast, '音效已开启');
    assert.equal(s.storedSound, 'true');
    assert.equal(s.audio.track, 'home', 'unmuting starts the home scene');
    assert(s.audio.plays >= 1);
    await tapHome(195, 625);
    s = await state();
    assert.equal(s.mode, 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 4);
    assert.equal(s.audio.track, 'rush', 'level 4 (damage) starts the rush scene');
    assert.equal(s.sound, true);
    console.log('PASS  progress and mute retained across reload and launch; level 4 starts correctly');

    // =====================================================================
    // C. Background/blur, resize and safe-area handling.
    // =====================================================================
    await seed({ 'mimi.levels': { unlocked: 20, current: 4, completed: false }, 'mimi.sound': true });
    await launchChecked();
    let plateNow = await launchScreen(195, 617.5);
    // Blur cancels a held press; the later release cannot start.
    await touchStart(plateNow);
    await render();
    assert.equal((await state()).launch.pressed, true);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false, 'blur cancels the held press');
    assert.equal(s.launch.pointer, null);
    assert.equal(s.mode, 'launch');
    await touchEnd();
    assert.equal((await state()).mode, 'launch', 'release after blur cannot start');
    // visibilitychange(hidden) also cancels the press, suspends audio, and keeps
    // the launch page state (and an open modal) intact.
    await touchStart(plateNow);
    assert.equal((await state()).launch.pressed, true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false, 'visibilitychange(hidden) cancels the press');
    assert.equal(s.launch.pointer, null);
    assert.equal(s.audio.suspended, true, 'hidden suspends audio');
    assert.equal(s.mode, 'launch');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await touchEnd();
    s = await state();
    assert.equal(s.audio.suspended, false, 'visible resumes audio');
    assert.equal(s.mode, 'launch', 'release after backgrounding cannot start');
    // Modal survives background/blur; a held close press is cancelled.
    await tapLaunch(35.333, 84);
    let cModal = await launchLayout().then((g) => g.modal);
    let cClosePt = await launchScreen(cModal.close.x + cModal.close.w / 2, cModal.close.y + cModal.close.h / 2);
    await touchStart(cClosePt);
    await render();
    assert.equal((await state()).launch.closePressed, true);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await render();
    s = await state();
    assert.equal(s.launch.closePressed, false, 'blur cancels the close press');
    assert.equal(s.launch.modal, true, 'modal survives blur');
    assert.equal(s.mode, 'launch');
    await touchEnd();
    await render();
    assert.equal((await state()).launch.modal, true, 'release after blur does not close the modal');
    // Resize while the modal is open: modal stays, launcher re-lays out, close
    // still works at the new geometry.
    await page.setViewportSize({ width: 390, height: 693 });
    await waitLayout(390, 693);
    s = await state();
    assert.equal(s.launch.modal, true, 'modal survives resize');
    assert.equal(s.mode, 'launch');
    await render();
    if (shots) await page.screenshot({ path: path.join(evidenceDir, 'modal-390x693.png') });
    cModal = await launchLayout().then((g) => g.modal);
    cClosePt = await launchScreen(cModal.close.x + cModal.close.w / 2, cModal.close.y + cModal.close.h / 2);
    await tapPoint(cClosePt);
    s = await state();
    assert.equal(s.launch.modal, false, 'close works at the short-screen geometry');
    assert.equal(s.mode, 'launch');
    // Resize while the plate is held cancels the press; later release is inert.
    const g693 = await launchLayout();
    await touchStart(await launchScreen(g693.buttonHit.x + g693.buttonHit.w / 2, g693.buttonHit.y + g693.buttonHit.h / 2));
    await render();
    assert.equal((await state()).launch.pressed, true);
    await page.setViewportSize({ width: 320, height: 568 });
    await waitLayout(320, 568);
    await render();
    s = await state();
    assert.equal(s.launch.pressed, false, 'resize cancels the held press');
    assert.equal(s.launch.pointer, null);
    assert.equal(s.mode, 'launch');
    await touchEnd();
    assert.equal((await state()).mode, 'launch', 'release after resize cannot start');
    await render();
    if (shots) await page.screenshot({ path: path.join(evidenceDir, 'launch-320x568.png') });
    // A real tap at the 320x568 plate still enters home.
    const shortPlate = await launchScreen(195, 485.32);
    await tapPoint(shortPlate);
    s = await homeEntered();
    assert.equal(s.homeLayout.w, 320);
    assert.equal(s.audio.track, 'home');
    // Safe-area CSS vars (notch + home indicator): title/8+ clear the notch,
    // advice clears the bottom inset.
    await page.setViewportSize({ width: 390, height: 844 });
    await reload();
    await waitLayout(390, 844);
    await page.evaluate(() => {
      document.body.style.setProperty('--top', '47px');
      document.body.style.setProperty('--bottom', '34px');
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => Math.abs(mimi.inspect().launchLayout.safeTop - 47) < 0.2);
    const safeLayout = await launchLayout();
    assert.equal(safeLayout.safeTop, 47);
    assert(safeLayout.title.y * safeLayout.u >= 47 - 1e-6, 'title clears the safe top');
    assert(safeLayout.rating.y * safeLayout.u >= 47 - 1e-6, '8+ clears the safe top');
    assert(safeLayout.adviceLineY[2] * safeLayout.u <= 844 - 34 - 4 + 1e-6, 'advice clears the home indicator');
    assert(safeLayout.adviceY < 753, 'advice shifts up for the bottom inset');
    await page.evaluate(() => {
      document.body.style.removeProperty('--top');
      document.body.style.removeProperty('--bottom');
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => Math.abs(mimi.inspect().launchLayout.safeTop) < 0.2);
    s = await state();
    assert.equal(s.mode, 'launch');
    assert.equal(s.audio.track, '');
    console.log('PASS  blur/visibility cancel presses, modal survives background/resize, safe-area CSS respected');

    // =====================================================================
    // D. Short / long / narrow / large screens: layout, 8+ hit, start entry,
    //    plus evidence screenshots.
    // =====================================================================
    const profiles = [
      { label: '390x693', w: 390, h: 693 },
      { label: '390x910', w: 390, h: 910 },
      { label: '320x568', w: 320, h: 568 },
      { label: '430x932', w: 430, h: 932 },
      { label: '375x667', w: 375, h: 667 },
      { label: '360x640', w: 360, h: 640 },
    ];
    for (const profile of profiles) {
      await page.setViewportSize({ width: profile.w, height: profile.h });
      await reload();
      await waitLayout(profile.w, profile.h);
      const g = await launchLayout();
      assert.equal(g.w, profile.w);
      assert.equal(g.h, profile.h);
      const safe = { top: 0, bottom: profile.h };
      assert(g.x0 >= -1e-6 && g.x0 + 390 * g.u <= profile.w + 1e-6, profile.label + ' stage inside width');
      assert(g.rating.w * g.u >= 0.1 * Math.min(profile.w, profile.h) - 1e-6, profile.label + ' 8+ >= 10% short side');
      assert(g.rating.h * g.u >= 0.1 * Math.min(profile.w, profile.h) - 1e-6, profile.label + ' 8+ height >= 10% short side');
      assert(g.title.y * g.u >= safe.top - 1e-6, profile.label + ' title in view');
      assert(g.rating.y * g.u >= safe.top - 1e-6, profile.label + ' 8+ in view');
      const hitLeft = (g.x0 + g.buttonHit.x * g.u) / profile.w;
      const hitRight = (g.x0 + (g.buttonHit.x + g.buttonHit.w) * g.u) / profile.w;
      const hitTop = (g.buttonHit.y * g.u) / profile.h;
      const hitBottom = ((g.buttonHit.y + g.buttonHit.h) * g.u) / profile.h;
      assert(hitLeft > 0.15 && hitRight < 0.85 && hitTop > 0.3 && hitBottom < 0.95, profile.label + ' start plate visible');
      assert(g.adviceLineY[2] * g.u <= profile.h - 4, profile.label + ' advice last line inside screen');
      assert(g.adviceLineY[0] > g.buttonHit.y + g.buttonHit.h, profile.label + ' advice below the start plate');
      await render();
      if (shots) await page.screenshot({ path: path.join(evidenceDir, 'launch-' + profile.label + '.png') });
      // 8+ opens/closes with real touches at the computed geometry.
      await tapLaunch(g.rating.x + g.rating.w / 2, g.rating.y + g.rating.h / 2);
      s = await state();
      assert.equal(s.launch.modal, true, profile.label + ' 8+ opens');
      assert.equal(s.audio.track, '', profile.label + ' 8+ silent');
      await render();
      if (shots) await page.screenshot({ path: path.join(evidenceDir, 'modal-' + profile.label + '.png') });
      const modal = g.modal;
      await tapLaunch(modal.close.x + modal.close.w / 2, modal.close.y + modal.close.h / 2);
      s = await state();
      assert.equal(s.launch.modal, false, profile.label + ' 8+ closes');
      // Pressed state, then release into home.
      const center = await launchScreen(g.buttonHit.x + g.buttonHit.w / 2, g.buttonHit.y + g.buttonHit.h / 2);
      await touchStart(center);
      await render();
      assert.equal((await state()).launch.pressed, true, profile.label + ' pressed state');
      if (shots) await page.screenshot({ path: path.join(evidenceDir, 'pressed-' + profile.label + '.png') });
      await touchEnd();
      await render();
      s = await homeEntered();
      assert.equal(s.homeLayout.w, profile.w, profile.label + ' home matches viewport');
      assert.deepEqual(s.levelProgress, { unlocked: 20, current: 4, completed: false }, profile.label + ' progress preserved');
      assert.equal(s.loops, 1, profile.label + ' home loop started once');
      await render();
      if (shots) await page.screenshot({ path: path.join(evidenceDir, 'home-' + profile.label + '.png') });
      console.log(
        `PASS  ${profile.label}: 8+ ${(g.rating.w * g.u).toFixed(1)}x${(g.rating.h * g.u).toFixed(1)}px, plate centre ` +
          `(${(g.x0 + 195 * g.u).toFixed(0)},${(((g.buttonHit.y + g.buttonHit.h / 2) * g.u) || 0).toFixed(0)}), launch -> 8+ -> home OK`
      );
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('PASS  browser launch flow: no page errors');

    // =====================================================================
    // E. Optional evidence: design vs runtime side-by-side comparisons.
    // =====================================================================
    if (shots) {
      const referenceDir = path.join(ROOT, 'preview', 'launch-board-approved', 'reference');
      const pairs = [
        { label: '844', design: 'board-844.png', runtime: 'launch-844.png', height: 844 },
        { label: 'pressed', design: 'Board-Pressed.png', runtime: 'pressed-844.png', height: 844 },
        { label: '693', design: 'board-693.png', runtime: 'launch-390x693.png', height: 693 },
        { label: '910', design: 'board-910.png', runtime: 'launch-390x910.png', height: 910 },
      ];
      const comparePage = await browser.newPage({ viewport: { width: 820, height: 900 }, deviceScaleFactor: 1 });
      for (const pair of pairs) {
        const designFile = path.join(referenceDir, pair.design);
        const runtimeFile = path.join(evidenceDir, pair.runtime);
        if (!fs.existsSync(designFile) || !fs.existsSync(runtimeFile)) {
          console.warn('WARN  compare ' + pair.label + ': missing ' + (!fs.existsSync(designFile) ? designFile : runtimeFile));
          continue;
        }
        const designUri = 'data:image/png;base64,' + fs.readFileSync(designFile).toString('base64');
        const runtimeUri = 'data:image/png;base64,' + fs.readFileSync(runtimeFile).toString('base64');
        await comparePage.setViewportSize({ width: 820, height: pair.height + 46 });
        await comparePage.setContent(
          '<!doctype html><meta charset="utf-8"><style>' +
            'body{margin:0;background:#1d2b2a;color:#f6edda;font:13px "Microsoft YaHei",sans-serif}' +
            '.row{display:flex;gap:14px;padding:10px 14px}' +
            '.cell{display:flex;flex-direction:column;gap:6px}' +
            'img{display:block;height:' + pair.height + 'px;width:390px;border-radius:10px}' +
            '</style><div class="row"><div class="cell"><span>设计稿 · ' + pair.design + '</span><img src="' + designUri + '"></div>' +
            '<div class="cell"><span>实机运行 · ' + pair.runtime + '</span><img src="' + runtimeUri + '"></div></div>',
          { waitUntil: 'load' }
        );
        await comparePage.screenshot({ path: path.join(evidenceDir, 'compare-' + pair.label + '.png') });
        console.log('SHOT  compare-' + pair.label + '.png');
      }
      await comparePage.close();
      console.log('SHOT  evidence written under preview/launch/');
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log('Browser launch flow passed for', profiles.length + 1, 'screen profiles.');
  } finally {
    await browser.close();
  }
}

(async () => {
  const args = new Set(process.argv.slice(2));
  if (!args.has('--browser')) staticAudit();
  if (!args.has('--static')) await browserFlow({ shots: args.has('--shots') });
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
