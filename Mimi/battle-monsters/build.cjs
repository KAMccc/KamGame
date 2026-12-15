// Run from any directory. All writes stay under this package.
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('esbuild');
const { chromium } = require('playwright-core');
process.chdir(__dirname);
const art = '../assets/art/';
const png = (p) => 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
async function launch() {
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
  ].find((p) => p && fs.existsSync(p));
  return chromium.launch({ executablePath, headless: true, args: ['--disable-accelerated-2d-canvas'] });
}
module.exports = { launch };

async function pack() {
  const game = fs.readFileSync('../assets/scripts/Game.ts', 'utf8');
  const outline = game.match(/['"](M363 318L356 302[^'"]+Z)['"]/);
  if (!outline) throw Error('Review gray silhouette against Game.ts before repacking');
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const url = await page.evaluate(
      async ([source, pic, outline]) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 627;
        const c = cv.getContext('2d');
        const load = async (src) => {
          const im = new Image();
          im.src = src;
          await im.decode();
          return im;
        };
        const box = await load(source);
        if (box.width !== 1254 || box.height !== 1254) throw Error('Unexpected parcel atlas size');
        c.imageSmoothingQuality = 'high';
        c.drawImage(box, 0, 0, 627, 627);
        // Preserve the original 1:1 pixels in the empty gap between rows.
        c.save();
        c.translate(8 - 354, 320 - 220);
        c.clip(new Path2D(outline));
        c.drawImage(await load(pic), 0, 0);
        c.restore();
        // Soft feathered patch from the cheek for closing the eyelids.
        c.save();
        c.beginPath();
        c.rect(160, 330, 40, 40);
        c.clip();
        c.drawImage(cv, 71, 389, 36, 36, 160, 330, 40, 40);
        const feather = c.createRadialGradient(180, 350, 14, 180, 350, 20);
        feather.addColorStop(0, '#fff');
        feather.addColorStop(1, '#fff0');
        c.globalCompositeOperation = 'destination-in';
        c.fillStyle = feather;
        c.fillRect(160, 330, 40, 40);
        c.restore();
        return cv.toDataURL();
      },
      [png('art/parcel-source.png'), png(art + 'pic.png'), outline[1]]
    );
    fs.writeFileSync('art/monsters.png', Buffer.from(url.split(',')[1], 'base64'));
  } finally {
    await browser.close();
  }
}

function insertOnce(src, find, replacement) {
  if (src.split(find).length !== 2) throw Error('Review preview adapter for ' + find);
  return src.replace(find, () => replacement);
}
async function preview() {
  const files = { monsters: png('art/monsters.png') };
  for (const file of fs.readdirSync(art))
    if (file.endsWith('.png')) files[file.slice(0, -4)] = png(art + file);
  const bundle = await build({
    absWorkingDir: __dirname,
    entryPoints: ['studio.ts'],
    bundle: true,
    write: false,
    target: 'es2020',
    format: 'iife',
    tsconfig: 'tsconfig.json',
    plugins: [
      {
        name: 'preview-only-monsters',
        setup(api) {
          api.onLoad({ filter: /[\\/](Game|BallAndBear)\.ts$/ }, ({ path: file }) => {
            let src = fs.readFileSync(file, 'utf8');
            if (path.basename(file) === 'Game.ts') {
              src = insertOnce(
                src,
                'function enemy(t) {',
                'function enemy(t) {\n    if(A.monsterKind) return drawMonster(c,A.monsters,A.monsterKind,state,t,state.attack ? durations[state.active][state.attack.k] : 0,supportsFilter);'
              );
            } else {
              src = insertOnce(
                src,
                'c.drawImage(im, l, t, w, h, l - ax, t - ay, w, h);',
                'c.drawImage(im, l, t, w, h, l - ax, t - ay, w, h);\n    if(im===A.embrace && A.monsterKind==="parcel") drawHeldParcel(c,A.monsters,l-ax,t-ay,w,h);'
              );
            }
            return {
              contents:
                "import {drawMonster,drawHeldParcel} from '../../battle-monsters/runtime/Monster';\n" +
                src,
              loader: 'ts',
            };
          });
        },
      },
    ],
  });
  fs.mkdirSync('preview', { recursive: true });
  fs.writeFileSync(
    'preview/Monsters.html',
    fs
      .readFileSync('studio.html', 'utf8')
      .replace(
        '/*BUNDLE*/',
        () => 'const images=' + JSON.stringify(files) + ';\n' + bundle.outputFiles[0].text
      )
  );
  console.log('Built preview/Monsters.html');
}
if (require.main === module)
  (async () => {
    if (process.argv.includes('--pack') || !fs.existsSync('art/monsters.png')) await pack();
    if (!process.argv.includes('--pack-only')) await preview();
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
