const fs = require('node:fs'),
  path = require('node:path'),
  { buildSync } = require('esbuild');
process.chdir(path.resolve(__dirname, '..'));
const art = 'assets/art';
const files = Object.fromEntries(
  fs
    .readdirSync(art)
    .filter((p) => p.endsWith('.png'))
    .sort()
    .map((p) => [
      path.basename(p, '.png'),
      'data:image/png;base64,' + fs.readFileSync(path.join(art, p)).toString('base64'),
    ])
);
// 枫林小径 native UI sprites live in the art bundle as SpriteFrame imports;
// the browser preview embeds the same files for its Canvas fallback.
const mapleDir = path.join(art, 'maple');
if (fs.existsSync(mapleDir)) {
  for (const p of fs.readdirSync(mapleDir).filter((n) => n.endsWith('.png')).sort()) {
    const key = path.basename(p, '.png');
    if (!(key in files))
      files[key] = 'data:image/png;base64,' + fs.readFileSync(path.join(mapleDir, p)).toString('base64');
  }
}
// Standalone launch page runtime layers (assets/art/launch/launch_*.png).
// The filename is the resource key, matching the Cocos art bundle; all keys
// carry a launch_ prefix so they never collide with root or Maple art.
const launchDir = path.join(art, 'launch');
if (fs.existsSync(launchDir)) {
  for (const p of fs.readdirSync(launchDir).filter((n) => n.endsWith('.png')).sort()) {
    const key = path.basename(p, '.png');
    if (!key.startsWith('launch_')) throw new Error('unexpected launch image key: ' + key);
    if (key in files) throw new Error('launch image key collides with existing art key: ' + key);
    files[key] = 'data:image/png;base64,' + fs.readFileSync(path.join(launchDir, p)).toString('base64');
  }
}
const clear = process.argv.includes('--clear');
const levels = process.argv.includes('--levels');
const bundle = buildSync({
  define: { LEGACY_LEVELS: String(levels) },
  entryPoints: [clear ? 'tools/clear-preview.ts' : 'tools/browser.ts'],
  bundle: true,
  write: false,
  target: 'es2020',
  tsconfig: 'tsconfig.check.json',
  format: 'iife',
}).outputFiles[0].text;
let html = fs
  .readFileSync(clear ? 'tools/clear-preview.html' : 'tools/shell.html', 'utf8')
  .replace(
    '/*BUNDLE*/',
    () =>
      'const audioFiles=' +
      JSON.stringify(require('./audio.cjs').embedded()) +
      ';\nconst images=' +
      JSON.stringify(files) +
      ';\n' +
      bundle
  );
if (!clear) {
  // The browser preview uses the same TangYuan subset as the WeChat build.
  // Archive mode (see tools/browser.ts) deliberately keeps the old system font.
  const font = fs.readFileSync('assets-wechat/fonts/mimi-rounded-subset.ttf').toString('base64');
  const css =
    '@font-face{font-family:"MimiRoundedSubset";src:url(data:font/ttf;base64,' +
    font +
    ') format("truetype");font-weight:normal;font-style:normal;font-display:block}';
  if (!html.includes('<style>')) throw new Error('shell.html has no style block');
  html = html.replace('<style>', () => '<style>' + css);
}
fs.mkdirSync('preview', { recursive: true });
const file = clear
  ? 'preview/ClearFeedback.html'
  : levels
    ? 'preview/GardenLevels.html'
    : 'preview/FourPaws.html';
fs.writeFileSync(file, html);
console.log('Built', file, 'with', Object.keys(files).length, 'images');
