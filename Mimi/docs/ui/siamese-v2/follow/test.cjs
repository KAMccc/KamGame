const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');

async function check(channel) {
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, hasTouch: true });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => errors.push(r.url()));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await page.waitForFunction(() => window.ready);
    const tap = (selector) => page.locator(selector).tap();
    const mode = (key) => tap('[data-head=' + key + ']');
    const seek = (n) => page.locator('#seek').evaluate((s, frame) => {
      s.value = frame - 1;
      s.dispatchEvent(new Event('input'));
    }, n);
    const frame = async () => Number(await page.locator('#seek').inputValue()) + 1;
    const hash = async () => createHash('sha256')
      .update(await page.locator('#mainView canvas').screenshot()).digest('hex');
    const save = async (name, selector) => {
      if (channel === 'chrome') await page.locator(selector).screenshot({ path: path.join(__dirname, name + '.png') });
    };
    await seek(19);
    await save('preview', 'main');
    await tap('[data-bg=dark]');
    const full = await hash();
    for (const id of ['drape', 'belly', 'swing']) {
      await tap('#' + id);
      assert.notEqual(await hash(), full, id);
      await tap('#' + id);
      assert.equal(await hash(), full, id + ' restore');
    }
    for (const id of ['drape', 'belly', 'swing']) await tap('#' + id);
    const off = await hash();
    await mode('live');
    assert.equal(await hash(), off, 'all effects off must match B1');
    assert.equal(await page.locator('[data-effect]:disabled').count(), 3);
    await mode('follow');
    for (const id of ['drape', 'belly', 'swing']) await tap('#' + id);
    assert.equal(await frame(), 19);
    assert.equal(await hash(), full);
    await tap('#coat');
    assert.equal(await page.locator('[data-effect]:disabled').count(), 2);
    await tap('#belly');
    const bare = await hash();
    await mode('live');
    assert.equal(await hash(), bare);
    await mode('follow');
    await tap('#belly');
    await tap('#coat');
    await mode('pair');
    await save('pair', '#player');
    for (const [selector, x, y] of [['#oldView', 241, 78], ['#mainView', 181, 22]]) {
      const before = await hash();
      const box = await page.locator(selector + ' canvas').boundingBox();
      const scale = Math.min(box.width / 331, box.height / 270);
      await page.touchscreen.tap(box.x + box.width / 2 + (x - 141) * scale,
        box.y + box.height / 2 + (y - 112) * scale);
      assert.notEqual(await hash(), before, 'paired face tap ' + selector);
    }
    await seek(96);
    await tap('#next');
    assert.equal(await frame(), 1);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await frame(), 96);
    await tap('#slow');
    await tap('#play');
    await page.waitForFunction(() => Number(document.querySelector('#seek').value) < 80);
    await tap('#play');
    await tap('#normal');
    await tap('[data-bg=light]');
    await tap('#flip');
    await tap('#small');
    await tap('[data-bg=yard]');
    await seek(90);
    for (const [width, height] of [[861, 640], [640, 480], [401, 780], [390, 844], [320, 568]]) {
      await page.setViewportSize({ width, height });
      assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth &&
        Array.from(document.querySelectorAll('button')).every((b) =>
          b.getBoundingClientRect().right <= innerWidth && b.scrollWidth <= b.clientWidth) &&
        Array.from(document.querySelectorAll('canvas')).every((c) =>
          c.clientWidth >= 165 && c.clientHeight >= 200 &&
          c.getBoundingClientRect().top >= c.nextElementSibling.getBoundingClientRect().bottom)
      ), 'layout ' + width);
      if (width === 390) await save('small', '#stage');
    }
    assert.deepEqual(errors, []);

    // Use an isolated same-origin canvas for coverage and colour tests.
    const lab = await browser.newPage();
    for (const f of ['../rig.js', '../walk/gait.js', '../walk/render.js', 'motion.js'])
      await lab.addScriptTag({ path: path.join(__dirname, f) });
    const src = {};
    for (const file of fs.readdirSync(path.join(__dirname, '../parts')).filter((f) => f.endsWith('.png')))
      src[path.basename(file, '.png')] = 'data:image/png;base64,' +
        fs.readFileSync(path.join(__dirname, '../parts', file)).toString('base64');
    const metrics = await lab.evaluate(async (src) => {
      const images = await WalkView.load((id) => src[id]);
      const draw = Follow.create();
      const cv = document.createElement('canvas');
      cv.width = 662;
      cv.height = 540;
      const c = cv.getContext('2d', { willReadFrequently: true });
      const keys = [6, 12, 19, 30, 42, 64, 82, 90];
      const sheet = document.createElement('canvas');
      sheet.width = 1040;
      sheet.height = 4 * 190;
      const g = sheet.getContext('2d');
      const sample = [];
      let coverage = 255, gold = 0, maxPinError = 0;
      for (let i = 0; i < 960; i++) {
        const t = i / 960, p = Walk.sample(t), curve = Follow.cloth(p);
        const point = (x, y) => Follow.capeShift(curve, x, y);
        if (point(216.5, 134) !== 0 || point(195, 128) !== 0) throw Error('Collar moved');
        const pin = [217.75, 127];
        const buckle = Follow.clasp(p);
        const a = buckle.transformPoint({ x: pin[0], y: pin[1] });
        const [px, py] = Walk.transform(p.bones.body, pin);
        maxPinError = Math.max(maxPinError, Math.hypot(a.x - px, a.y - py));
        const next = Follow.cloth(Walk.sample(t + 1));
        for (let j = 0; j < curve.length; j++)
          if (Math.abs(curve[j] - next[j]) > 1e-9) throw Error('Cloth loop');
        sample.push([point(22, 145), point(120, 133), Follow.bellyShift(t, 128, 179),
          buckle.transformPoint({ x: pin[0], y: 136 }).x - Walk.transform(p.bones.body, [pin[0], 136])[0]]);
        if (i % 10) continue;
        const shot = keys.indexOf(i / 10 + 1);
        const before = JSON.stringify(p);
        for (const coat of [true, false]) {
          c.clearRect(0, 0, cv.width, cv.height);
          draw(c, images, p, { coat, drape: true, belly: true, swing: true });
          const data = c.getImageData(0, 0, cv.width, cv.height).data;
          const pixel = (x, y) => {
            const [u, v] = Walk.transform(p.bones.body, [x, y]);
            return 4 * (Math.round(2 * (v + 23)) * cv.width + Math.round(2 * (u + 24.5)));
          };
          for (let x = 76; x <= 219; x += 2)
            for (let y = 116; y <= (x < 189 ? 160 : 139); y += 2)
              coverage = Math.min(coverage, data[pixel(x, y) + 3]);
          if (coat) {
            // The same ten stitches and two stars as the A rig regression.
            for (const [sx, sy] of [[126,514],[192,480],[276,449],[362,460],[449,498],[525,506],
              [601,485],[676,474],[745,487],[786,506],[393,346],[522,355]]) {
              const x = sx / 4, y = sy / 4;
              const k = pixel(x, y + point(x, y));
              if (data[k] < 160 || data[k + 1] < 100 || data[k] - data[k + 2] < 50 || data[k + 3] < 230)
                throw Error('Missing gold ' + [i, x, y, ...data.slice(k, k + 4)]);
              gold++;
            }
          }
          if (shot >= 0) {
            const x = (shot % 2) * 520 + (coat ? 0 : 260), y = Math.floor(shot / 2) * 190;
            g.fillStyle = coat ? '#263d41' : '#fff6e4';
            g.fillRect(x, y, 260, 190);
            g.drawImage(cv, 60, 126, 520, 340, x, y + 20, 260, 170);
            g.fillStyle = coat ? '#fff6e4' : '#263d41';
            g.font = 'bold 14px Arial';
            g.fillText('#' + (i / 10 + 1), x + 8, y + 18);
          }
        }
        if (JSON.stringify(p) !== before) throw Error('Modified B1 pose');
      }
      const ranges = sample[0].map((_, i) => {
        const values = sample.map((row) => row[i]);
        return Math.max(...values) - Math.min(...values);
      });
      return { coverage, gold, maxPinError, ranges, sheet: sheet.toDataURL() };
    }, src);
    if (channel === 'chrome')
      fs.writeFileSync(path.join(__dirname, 'detail.png'), Buffer.from(metrics.sheet.split(',')[1], 'base64'));
    delete metrics.sheet;
    console.log(channel, metrics);
    assert.equal(metrics.gold, 96 * 12);
    assert.ok(metrics.maxPinError < 1e-9 && metrics.coverage >= 235);
    const [tip, middle, belly, clasp] = metrics.ranges;
    assert.ok(tip > 14 && tip < 20 && middle > 4 && middle < 8 &&
      belly > 2 && belly < 4 && clasp > 1 && clasp < 2.3);
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const channel of ['chrome', 'msedge']) await check(channel);
})().catch((err) => { console.error(err); process.exitCode = 1; });
