// Static audit of build/wechatgame before uploading: package limits, WeChat
// config, art subpackage, bundled font/license and the Babel Set-spread guard.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { FORBIDDEN_RELEASE_TOKENS, DEV_REQUIRED_TOKENS } = require('../tools/build-variant.cjs');

const root = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
function argValue(name) {
  const inline = argv.find((arg) => arg.startsWith('--' + name + '='));
  if (inline) return inline.slice(name.length + 3);
  const index = argv.indexOf('--' + name);
  return index >= 0 ? argv[index + 1] : undefined;
}
const build = path.resolve(root, argValue('build') || path.join('build', 'wechatgame'));
const buildInfoFile = path.join(path.dirname(build), path.basename(build) + '.buildinfo.json');
const buildInfo = fs.existsSync(buildInfoFile) ? JSON.parse(fs.readFileSync(buildInfoFile, 'utf8')) : null;
const explicitVariant = argValue('variant');
const variant = explicitVariant || (buildInfo && buildInfo.variant);
assert.ok(
  variant === 'dev' || variant === 'release',
  'build variant missing; build with npm run build:wechat (dev) or npm run release:wechat (release), or pass --variant'
);
if (explicitVariant && buildInfo && buildInfo.variant !== explicitVariant) {
  throw new Error('build info says ' + buildInfo.variant + ' but audit requested ' + explicitVariant + ': ' + buildInfoFile);
}
const expectedArtifact = path.relative(root, build).replace(/\\/g, '/');
assert.ok(buildInfo && buildInfo.artifact === expectedArtifact, 'build info missing or for another artifact (' + expectedArtifact + '): ' + buildInfoFile);
const fail = [];
const ok = (name, detail) => console.log('PASS  ' + name + (detail ? '  ' + JSON.stringify(detail) : ''));
const check = (name, condition, detail) => {
  if (condition) ok(name, detail);
  else {
    console.log('FAIL  ' + name + '  ' + JSON.stringify(detail));
    fail.push(name);
  }
};
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push({ full, rel: path.relative(build, full).replace(/\\/g, '/'), size: fs.statSync(full).size });
  }
  return out;
}
const read = (p) => fs.readFileSync(path.join(build, p), 'utf8');

assert.ok(fs.existsSync(path.join(build, 'game.js')), expectedArtifact + ' missing; run npm run build:wechat or npm run release:wechat');
ok('build variant ' + variant, { artifact: expectedArtifact });
const files = walk(build);
const sum = (list) => list.reduce((n, f) => n + f.size, 0);
const main = files.filter((f) => !f.rel.startsWith('subpackages/'));
const total = sum(files);
const mainBytes = sum(main);
const artNative = files.filter((f) => /^subpackages\/art\/native\/.+\.(png|jpe?g)$/i.test(f.rel));
const artBytes = sum(artNative);
const MiB = 1048576;

check('main package <= 4 MiB', mainBytes <= 4 * MiB, { mainMiB: +(mainBytes / MiB).toFixed(2) });
check('total package <= 30 MiB', total <= 30 * MiB, { totalMiB: +(total / MiB).toFixed(2) });
check('main package leaves headroom (<= 3 MiB)', mainBytes <= 3 * MiB, { mainMiB: +(mainBytes / MiB).toFixed(2) });
check('total package leaves headroom (<= 29 MiB)', total <= 29 * MiB, { totalMiB: +(total / MiB).toFixed(2) });
const mapleArtCount = Object.keys(require('../tools/maple-ui-art.manifest.json').sprites || {}).length;
const launchManifest = require('../tools/launch-ui-art.manifest.json');
const launchImages = launchManifest.images || {};
const launchArtCount = Object.keys(launchImages).length;
check(
  `art subpackage has ${27 + mapleArtCount + launchArtCount} images (27 original + ${mapleArtCount} 枫林 UI + ${launchArtCount} 启动页)`,
  artNative.length === 27 + mapleArtCount + launchArtCount,
  { images: artNative.length, artMiB: +(artBytes / MiB).toFixed(2) }
);
check('art subpackage is compressed (<= 12 MiB)', artBytes <= 12 * MiB, { artMiB: +(artBytes / MiB).toFixed(2) });
check('27 original source images kept', fs.readdirSync(path.join(root, 'assets/art')).filter((f) => f.endsWith('.png')).length === 27);

// Standalone launch page: seven runtime layers, CADPA byte-exact, no reference
// sheet / advice image / alternate wood / official source JPG in the package.
const launchSourceDir = path.join(root, 'assets/art/launch');
const launchPngs = fs.readdirSync(launchSourceDir).filter((f) => f.endsWith('.png'));
check('standalone launch has 7 runtime PNGs', launchPngs.length === launchArtCount && launchArtCount === 7, { count: launchPngs.length });
const artConfig = JSON.parse(read('subpackages/art/config.json'));
const artPaths = Object.values(artConfig.paths || {}).map((p) => String(p[0]));
check('art bundle exposes LaunchView prefab', artPaths.includes('launch/LaunchView'), artPaths.filter((p) => p.startsWith('launch/')));
check(
  'art bundle exposes the 7 launch sprites',
  Object.keys(launchImages).every((key) => artPaths.includes('launch/' + key)),
  Object.keys(launchImages)
);
const forbiddenLaunchPaths = artPaths.filter((p) =>
  /^(?:launch\/)?(?:advice|wood|wood-down|wood_down|cgigc|board-launch|board-pressed|reference)/i.test(p) ||
  /(?:advice|wood_down|wood-down|cgigc|Board-Launch|Board-Pressed|board-693|board-844|board-910)/.test(p)
);
check('no reference/advice/alternate wood/source JPG in art bundle', forbiddenLaunchPaths.length === 0, forbiddenLaunchPaths.slice(0, 8));

const sha256File = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const pngSize = (file) => {
  const b = fs.readFileSync(file);
  return b.length >= 24 && b.toString('latin1', 1, 4) === 'PNG' ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null;
};
const launchNative = [];
for (const [key, rec] of Object.entries(launchImages)) {
  const native = files.find(
    (f) => f.rel === `subpackages/art/native/${rec.uuid.slice(0, 2)}/${rec.uuid}.png` || f.rel === `subpackages/art/native/${rec.uuid.slice(0, 2)}/${rec.uuid}.jpg`
  );
  const expected = path.join(launchSourceDir, rec.file);
  const hashOk = !!native && sha256File(native.full) === sha256File(expected);
  const dims = native ? pngSize(native.full) : null;
  const dimsOk = !!dims && dims.w === rec.width && dims.h === rec.height;
  launchNative.push({ key, hashOk, dimsOk, bytes: native?.size || 0 });
  check(`launch art ${key} matches optimized source`, hashOk, { uuid: rec.uuid, bytes: native?.size });
  check(`launch art ${key} keeps ${rec.width}x${rec.height}`, dimsOk, dims);
}
const cadpaNative = launchNative.find((x) => x.key === 'launch_cadpa8');
check(
  'CADPA 8+ keeps its original SHA-256 in the build',
  !!cadpaNative && launchImages.launch_cadpa8.outputSha256 === '9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631' &&
    sha256File(path.join(launchSourceDir, 'launch_cadpa8.png')) === launchImages.launch_cadpa8.outputSha256 &&
    launchNative.every((x) => x.key !== 'launch_cadpa8' || (x.hashOk && x.bytes === 16897)),
  { bytes: cadpaNative?.bytes, sha: launchImages.launch_cadpa8?.outputSha256 }
);

const audio=require('../tools/audio.cjs').verify(build);
check('selected audio masters packaged in art',audio.count===59 && audio.bytes<8*MiB,audio);
const game = JSON.parse(read('game.json'));
check('game.json portrait', game.deviceOrientation === 'portrait', game.deviceOrientation);
check(
  'game.json declares art subpackage',
  Array.isArray(game.subpackages) && game.subpackages.some((s) => s.name === 'art' && s.root === 'subpackages/art/'),
  game.subpackages
);
const projectConfig = JSON.parse(read('project.config.json'));
check('project.config.json is a game with real AppID', projectConfig.compileType === 'game' && /^wx[0-9a-f]{16}$/.test(projectConfig.appid), {
  appid: projectConfig.appid,
  libVersion: projectConfig.libVersion,
});
const settings = JSON.parse(read('src/settings.json'));
const assetsSettings = settings.assets || {};
check('settings: art listed as subpackage', Array.isArray(assetsSettings.subpackages) && assetsSettings.subpackages.includes('art'), assetsSettings.subpackages);
check('settings: art not preloaded at startup', !(assetsSettings.preloadBundles || []).some((b) => b.bundle === 'art'), assetsSettings.preloadBundles);
check('settings: 520x1024 design resolution', settings.screen?.designResolution?.width === 520 && settings.screen?.designResolution?.height === 1024, settings.screen?.designResolution);

check('bundle font present', fs.existsSync(path.join(build, 'fonts/mimi.ttf')), { fontBytes: fs.statSync(path.join(build, 'fonts/mimi.ttf')).size });
check('TangYuan font license present', fs.existsSync(path.join(build, 'fonts/LICENSE-MaoKenTangYuan.txt')));
check('merged LXGW glyph license present', fs.existsSync(path.join(build, 'fonts/OFL-LXGWWenKai.txt')));
check('content-hashed asset names not used (md5Cache=false)', !files.some((f) => /\.[a-f0-9]{8}\.(js|json|png)$/.test(f.rel)));
check('no source maps in package', !files.some((f) => f.rel.endsWith('.map')));
check('no local credentials/config in package', !files.some((f) => /(\.env|\.key|credentials|project\.private\.config\.json|\.pem)$/i.test(f.rel)));
check('no logs in package', !files.some((f) => f.rel.endsWith('.log')));

// Regression guard: Cocos' Babel build must not turn [...set] into [].concat(set).
// The WeChat runtime previously returned [Set] (length 1), which silently broke
// every match/attack while the browser preview stayed green.
const mainCode = read('assets/main/index.js');
// Match the same Set variable through insertion and return, independent of minified names.
const component = /([\w$]+)=new Set\(\[[\w$]+\]\)[\s\S]{0,300}?\b\1\.add\([\w$]+\)\}return Array\.from\(\1\)/;
check('Board group uses Array.from (Babel Set-spread guard)', component.test(mainCode));
check('Board guard does not use [].concat(set)', !/([\w$]+)=new Set\(\[[\w$]+\]\)[\s\S]{0,300}?return\[\]\.concat\(\1\)/.test(mainCode));

// 1.0 home cleanup: the built prefab/scripts must not retain removed placeholder
// nodes or their sample values / "暂未开放" hints.
const homePlaceholderStrings = [
  '18/30',
  '2,680',
  '体力为展示样例',
  '猫爪币为展示样例',
  '水晶鱼为展示样例',
  '礼盒奖励暂未开放',
  '猫咪养成暂未开放',
  '衣橱暂未开放',
  '商店暂未开放',
];
const homePlaceholderNodes = [
  'EnergyHit', 'EnergyIcon', 'EnergyText',
  'CoinHit', 'CoinIcon', 'CoinText',
  'CrystalHit', 'CrystalIcon', 'CrystalText',
  'GiftButton', 'NavCats', 'NavWardrobe', 'NavShop',
];
const buildTextFiles = files.filter((f) => /\.(js|json|html|wxml|wxss)$/i.test(f.rel));
const homePlaceholderHits = [];
for (const file of buildTextFiles) {
  const text = read(file.rel);
  for (const token of [...homePlaceholderStrings, ...homePlaceholderNodes]) {
    if (text.includes(token)) {
      homePlaceholderHits.push({ file: file.rel, token });
      break;
    }
  }
}
check('1.0 home has no placeholder nodes or sample strings in the build', homePlaceholderHits.length === 0, homePlaceholderHits.slice(0, 8));

// Build-time release switch: a review/release package must not carry any
// diagnostic channel, while the dev/experience package keeps it for tooling.
const diagnosticsText = buildTextFiles
  .filter((f) => /\.js$/i.test(f.rel))
  .map((f) => read(f.rel))
  .join('\n');
if (variant === 'release') {
  const forbiddenHits = FORBIDDEN_RELEASE_TOKENS.filter((token) => diagnosticsText.includes(token));
  check('release build has no diagnostic channel tokens', forbiddenHits.length === 0, forbiddenHits);
  check(
    'release build does not install diagnostic globals',
    !/__MIMI(?:_DIAG|_BOOT)?__/.test(diagnosticsText),
    { variant }
  );
  check(
    'release build does not poll commands or write diagnostic storage',
    !/mimi\.(?:cmd|cmdResult|diag|trace|errors)/.test(diagnosticsText),
    { variant }
  );
} else {
  const missingTokens = DEV_REQUIRED_TOKENS.filter((token) => !diagnosticsText.includes(token));
  check('dev/experience build keeps the diagnostics bridge', missingTokens.length === 0, missingTokens);
}

console.log('---');
if (fail.length) {
  console.error('FAILED:', fail.join('; '));
  process.exit(1);
}
console.log(
  'WeChat build audit passed (' + variant + '):',
  (mainBytes / MiB).toFixed(2),
  'MiB main /',
  (total / MiB).toFixed(2),
  'MiB total.'
);
