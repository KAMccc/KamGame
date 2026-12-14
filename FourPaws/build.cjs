const fs = require('node:fs'),
  path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\r\n/g, '\n');
const out = path.resolve(process.argv[2] || path.join(__dirname, '../outputs/FourPaws/local'));
fs.mkdirSync(out, { recursive: true });
const sharp = require('sharp');
const crypto = require('node:crypto');
const assets = [
  'parade',
  'embrace',
  'icons',
  'finals',
  'poses2',
  'ink',
  'idle',
  'ready',
  'bat',
  'down',
  'hop',
  'ball',
  'hug',
  'push',
  'run',
  'bear',
];
const source = ['board', 'levels', 'paint', 'effects', 'sim'].map((x) => read(x + '.js'));
source.push(
  'const duo=(()=>{',
  ...['pets', 'ragdoll', 'tail', 'idle', 'tricks'].map((x) => read(x + '.js')),
  '})();',
  read('scene.js'),
  read('game.js'),
);
function asset(key, bytes) {
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  const url = 'art/' + key + '-' + hash + '.webp';
  fs.writeFileSync(path.join(out, url), bytes);
  return { url, bytes: bytes.length };
}
async function build() {
  fs.mkdirSync(path.join(out, 'art'), { recursive: true });
  const original = (key) => fs.readFileSync(path.join(__dirname, 'art', key + '.webp'));
  const sheets = {},
    layers = [];
  // Pack smaller copies into one sheet with transparent gutters. Keep all
  // registration points in the original coordinate system.
  let left = 4,
    top = 4,
    bottom = 4;
  const width = 1600;
  for (const key of [...assets, 'ginger', 'atlas', 'wash', 'sunset']) {
    const bytes = original(key);
    const im = sharp(bytes);
    const { width: w, height: h } = await im.metadata();
    const scale = key === 'idle' || key === 'hug' ? 0.625 : w <= 512 ? 0.4 : 0.25;
    const sw = Math.round(w * scale),
      sh = Math.round(h * scale);
    if (left + sw + 4 > width) {
      left = 4;
      top = bottom;
    }
    layers.push({ input: await im.resize(sw, sh, { fit: 'fill' }).png().toBuffer(), left, top });
    sheets[key] = { ...asset(key, bytes), w, h, left, top, sx: sw / w, sy: sh / h };
    left += sw + 8;
    bottom = Math.max(bottom, top + sh + 8);
  }
  const mini = await sharp({ create: { width, height: bottom, channels: 4, background: '#00000000' } })
    .composite(layers)
    .webp({ quality: 79, alphaQuality: 87, effort: 5 })
    .toBuffer();
  const boot = { pic: asset('pic', original('pic')), mini: asset('mini', mini) };
  source.push(
    'const bootFiles=' + JSON.stringify(boot) + ';',
    'const sheets=' + JSON.stringify(sheets) + ';',
    'const artwork={pic,ginger,atlas,wash,sunset};',
    ...assets.map((key) => 'artwork.' + key + '=A.' + key + '=new Image();'),
    read('loading.js'),
  );
  const game = source.join('\n');
  new Function(game);
  fs.writeFileSync(
    path.join(out, 'index.html'),
    read('shell.html').replace('/*GAME*/', () => game),
  );
  // Emit the exact allowlist to stdout. A reused output directory may have stale hashes.
  console.log(
    JSON.stringify({
      name: 'four-paws',
      files: ['index.html', ...Object.values({ ...boot, ...sheets }).map((x) => x.url)],
    }),
  );
}
build().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
