// Static audit of build/wechatgame before uploading: package limits, WeChat
// config, art subpackage, bundled font/license and the Babel Set-spread guard.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const build = path.join(root, 'build', 'wechatgame');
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

assert.ok(fs.existsSync(path.join(build, 'game.js')), 'build/wechatgame missing; run npm run build:wechat');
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
check('art subpackage has 27 images', artNative.length === 27, { images: artNative.length, artMiB: +(artBytes / MiB).toFixed(2) });
check('art subpackage is compressed (<= 12 MiB)', artBytes <= 12 * MiB, { artMiB: +(artBytes / MiB).toFixed(2) });
check('27 original source images kept', fs.readdirSync(path.join(root, 'assets/art')).filter((f) => f.endsWith('.png')).length === 27);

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

console.log('---');
if (fail.length) {
  console.error('FAILED:', fail.join('; '));
  process.exit(1);
}
console.log('WeChat build audit passed:', (mainBytes / MiB).toFixed(2), 'MiB main /', (total / MiB).toFixed(2), 'MiB total.');
