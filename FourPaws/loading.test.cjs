// Offline fixture. Only the two bootstrap images are available after a simulated interruption.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  zlib = require('node:zlib');
const { chromium } = require('playwright-core');
const root = process.env.FOUR_PAWS_BUILD || path.join(__dirname, '../outputs/FourPaws/local');
test('retry a missing bootstrap file, then play all moves without full-size sheets', async (t) => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
  });
  t.after(() => b.close());
  const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const base = 'http://localhost/games/four-paws/';
  let interrupted = true;
  const files = new Set();
  await p.route('**/*', async (route) => {
    const url = route.request().url();
    assert.ok(url.startsWith(base));
    const file = url.slice(base.length) || 'index.html';
    if (file === 'index.html')
      return route.fulfill({ path: path.join(root, file), contentType: 'text/html; charset=utf-8' });
    if (!/^art\/(pic|mini)-[a-f0-9]{64}\.webp$/.test(file)) return route.abort();
    if (interrupted && file.startsWith('art/mini-')) return route.abort();
    files.add(file);
    return route.fulfill({ path: path.join(root, file), contentType: 'image/webp' });
  });
  await p.goto(base);
  await p.locator('#retry').waitFor();
  interrupted = false;
  await p.locator('#retry').tap();
  await p.locator('canvas').waitFor();
  assert.equal(files.size, 2);
  const size =
    zlib.gzipSync(fs.readFileSync(path.join(root, 'index.html')), { level: 5 }).length +
    [...files].reduce((sum, file) => sum + fs.statSync(path.join(root, file)).size, 0);
  assert.ok(size < 700000, 'initial payload ' + size);
  const cv = await p.locator('canvas').boundingBox();
  await p.touchscreen.tap(cv.x + (58 * cv.width) / 520, cv.y + (456 * cv.height) / 1024);
  assert.ok(await p.evaluate('attack?.k===4 && s.turn===1'));
  const count = await p.evaluate(() => {
    const seen = new Set(),
      draw = c.drawImage;
    c.drawImage = function (img, ...args) {
      if (img === mini) {
        if (!args.every(Number.isFinite) || args[2] <= 0 || args[3] <= 0) throw Error('empty mini sprite');
      } else if (img !== pic && img !== bg) throw Error('unexpected full-size image');
      return draw.call(this, img, ...args);
    };
    for (let cat = 0; cat < 4; cat++) {
      for (let k = 0; k < 5; k++) {
        init(0);
        const n = 2 * k + 2;
        s.b = s.b.map((_, i) => (i < n ? cat : (cat + 1) % 4));
        active = (cat + 1) % 4;
        start(0);
        if (attack.cat !== cat || attack.k !== k) throw Error('wrong attack');
        while (attack) {
          render();
          tick(43);
        }
        if (s.hp !== s.max - damage(n)) throw Error('incorrect damage');
        seen.add(cat * 5 + k);
      }
      for (const variant of [0, 1]) {
        for (let ms = 0; ms < duo.rests.lengths[cat][variant]; ms += 89) duo.rests.paintIdle(cat, variant, ms, ms);
      }
    }
    c.drawImage = draw;
    return seen.size;
  });
  assert.equal(count, 20);
  assert.deepEqual(errors, []);
  t.diagnostic('first load ' + size + ' bytes, 20 attacks and 8 idle variants');
});
