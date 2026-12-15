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
const bundle = buildSync({
  entryPoints: ['tools/browser.ts'],
  bundle: true,
  write: false,
  target: 'es2020',
  tsconfig: 'tsconfig.check.json',
  format: 'iife',
}).outputFiles[0].text;
const html = fs
  .readFileSync('tools/shell.html', 'utf8')
  .replace('/*BUNDLE*/', () => 'const images=' + JSON.stringify(files) + ';\n' + bundle);
fs.mkdirSync('preview', { recursive: true });
fs.writeFileSync('preview/FourPaws.html', html);
console.log('Built preview/FourPaws.html with', Object.keys(files).length, 'images');
