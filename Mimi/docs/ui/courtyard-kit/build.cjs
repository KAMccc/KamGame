// Browser studies only. In-memory substitutions leave the game and its preview untouched.
const fs = require('node:fs'),
  path = require('node:path'),
  esbuild = require('esbuild');
const root = path.resolve(__dirname, '../../..');
const read = (name) => fs.readFileSync(path.resolve(root, name), 'utf8');
const out = path.join(root, 'preview/kit-game.js');
function swap(source, pattern, replacement) {
  if (!source.match(pattern)) throw Error('Preview hook changed: ' + pattern);
  return source.replace(pattern, replacement);
}
(async () => {
  const { outputFiles } = await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['tools/browser.ts'],
    target: 'es2020',
    bundle: true,
    write: false,
    tsconfig: 'tsconfig.check.json',
    format: 'iife',
    define: { LEVEL_PREVIEW: 'false' },
    plugins: [
      {
        name: 'design-view',
        setup(b) {
          b.onLoad({ filter: /[\\/]browser\.ts$/ }, ({ path }) => {
            let src = read(path);
            // Use a fixed artboard. Pointer input still uses the actual bounding rect.
            src = swap(
              src,
              /const \{ width, height \} = cv.getBoundingClientRect\(\);/,
              'const width=390,height=844;'
            );
            src = swap(src, /image.src = images\[name\];/, "image.src = '../../../assets/art/'+name+'.png';");
            return { contents: src, loader: 'ts' };
          });
          b.onLoad({ filter: /[\\/]Game\.ts$/ }, ({ path }) => {
            let src = read(path);
            src = swap(src, /garden.backdrop\(g\);/, 'garden.backdrop(g); window.paintTray(c,g);');
            src = swap(src, /garden.controls\(g,.*?\);/, 'window.refreshKit(state,k);');
            src = swap(
              src,
              /if \(paused \|\| \(over && !opts.levels\)\)/,
              'if ((paused && !live) || (over && !opts.levels))'
            );
            return { contents: src, loader: 'ts' };
          });
        },
      },
    ],
  });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, outputFiles[0].contents);
  console.log('Produced local UI preview:', out);
})();
