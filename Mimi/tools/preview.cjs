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
const clear = process.argv.includes('--clear');
const bundle = buildSync({
  entryPoints: [clear ? 'tools/clear-preview.ts' : 'tools/browser.ts'],
  bundle: true,
  write: false,
  target: 'es2020',
  tsconfig: 'tsconfig.check.json',
  format: 'iife',
}).outputFiles[0].text;
const html = fs
  .readFileSync(clear ? 'tools/clear-preview.html' : 'tools/shell.html', 'utf8')
  .replace('/*BUNDLE*/', () => 'const images=' + JSON.stringify(files) + ';\n' + bundle);
fs.mkdirSync('preview', { recursive: true });
const file = clear ? 'preview/ClearFeedback.html' : 'preview/FourPaws.html';
fs.writeFileSync(file, html);
console.log('Built', file, 'with', Object.keys(files).length, 'images');
