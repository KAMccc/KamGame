const run = require('../browser.cjs'),
  assert = require('node:assert/strict'),
  path = require('node:path');
(async () => {
  await require('./local-file.cjs')();
  await run('sleep/proof.html', (p) =>
    p.locator('body').screenshot({ path: path.join(__dirname, 'proof.png') })
  );
  await run('sleep/index.html', async (p, write) => {
    const { checks, poses } = await p.evaluate(async () => {
      const checks = [];
      const cv = document.createElement('canvas');
      cv.width = 768;
      cv.height = 384;
      const c = cv.getContext('2d', { willReadFrequently: true });
      const source = new Image();
      source.src = 'nap.png';
      await source.decode();
      c.drawImage(source, 0, 0);
      const rgba = c.getImageData(0, 0, cv.width, cv.height).data;
      for (let y = 0; y < cv.height; y++) {
        for (let x = 0; x < cv.width; x++) {
          const inside = rgba[(y * cv.width + x) * 4 + 3] > 55;
          if (Nap.touches(x, y, false) !== inside || Nap.touches(cv.width - 1 - x, y, true) !== inside)
            throw new Error('Hit area differs from nap.png at ' + x + ',' + y);
        }
      }
      const snap = (opts) => {
        c.clearRect(0, 0, 768, 384);
        Nap.paint(c, opts);
        return c.getImageData(0, 0, 768, 384).data;
      };
      for (const mirror of [false, true]) {
        const a = snap({ mirror }),
          b = snap({ mirror, openness: 1 }),
          d = snap({ mirror, breath: 1, flick: 1 });
        const res = {
          mirror,
          edge: 0,
          outside: 0,
          foot: 0,
          nose: 0,
          near: 0,
          far: 0,
          tail: 0,
          back: 0,
          leak: 0,
        };
        for (let i = 0; i < a.length; i += 4) {
          const j = (i / 4) % 768,
            x = mirror ? 767 - j : j,
            y = Math.floor(i / 3072);
          const eye = x >= 552 && x < 744 && y >= 168 && y < 240;
          const same = (v, w) =>
            v[i] === w[i] && v[i + 1] === w[i + 1] && v[i + 2] === w[i + 2] && v[i + 3] === w[i + 3];
          if (!eye && !same(a, b)) res.outside++;
          if (a[i + 3] !== b[i + 3]) res.edge++;
          if (eye && b[i + 2] > b[i] + 25 && b[i + 1] > b[i] + 20) res[x < 670 ? 'near' : 'far']++;
          if (eye && a[i + 2] > a[i] + 25 && a[i + 3] > 180) res.leak++;
          if (!same(a, d)) {
            if (x > 530 && y > 268) res.foot++;
            if (x > 520 && y <= 268) res.nose++;
            if (x > 317 && x < 427 && y > 282) res.tail++;
            if (x > 163 && x < 407 && y < 172) res.back++;
          }
        }
        checks.push(res);
      }
      const t = Nap.track();
      t.wake(0);
      const poses = [0, 260, 1000, 2100, 2800].map((ms) => t.sample(ms).openness);
      const before = t.sample(2100).openness;
      t.wake(2100);
      if (t.sample(2100).openness !== before) throw Error('retrigger');
      return { checks, poses };
    });
    console.log(checks, poses);
    for (const c of checks) {
      for (const k of ['foot', 'nose', 'outside', 'edge', 'leak']) assert.equal(c[k], 0, k);
      for (const k of ['near', 'far', 'tail', 'back']) assert(c[k] > 0, k);
    }
    assert(
      poses[0] === 0 && poses[1] === 1 && poses[2] === 1 && poses[3] > 0 && poses[3] < 1 && poses[4] === 0
    );
    await p.locator('[data-mode=sleep]').tap();
    await p.waitForFunction(() => document.querySelector('output').textContent.includes('熟睡'));
    await p.locator('main').screenshot({ path: path.join(__dirname, 'demo.png') });
    for (const [width, height, flip] of [
      [390, 844, false],
      [320, 568, true],
    ]) {
      await p.setViewportSize({ width, height });
      if (flip) {
        await p.locator('#flip').tap();
        await p.locator('#size').tap();
      }
      const box = await p.locator('canvas').boundingBox();
      if (flip) assert.equal(box.width, 165);
      const tap = (x, y) => p.touchscreen.tap(box.x + x * box.width, box.y + y * box.height);
      await tap(0.5, 0.01);
      assert.match(await p.locator('output').innerText(), /熟睡/);
      await tap(flip ? 0.8 : 0.2, 0.54);
      await p.waitForFunction(() => document.querySelector('output').textContent.includes('偷偷看你'));
      await p.waitForFunction(() => document.querySelector('output').textContent.includes('晒太阳'));
      await p.locator('[data-mode=peek]').tap();
      await p.waitForFunction(() => document.querySelector('output').textContent.includes('半醒'));
      await p.locator('[data-mode=sleep]').tap();
      await p.waitForFunction(() => document.querySelector('output').textContent.includes('熟睡'));
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    }
    console.log('B PASS');
  });
})();
