const run = require('./browser.cjs'),
  assert = require('node:assert/strict');
(async () => {
  await run('proof.html', (p) =>
    p.locator('body').screenshot({ path: require('node:path').join(__dirname, 'proof.png') })
  );
  await run('index.html', async (p) => {
    const checks = await p.evaluate(() => {
      const ret = [];
      for (const flip of [false, true]) {
        const cv = document.createElement('canvas');
        cv.width = 855;
        cv.height = 696;
        const c = cv.getContext('2d', { willReadFrequently: true });
        c.scale(3, 3);
        function render(k) {
          c.clearRect(0, 0, 285, 232);
          Siamese.paint(c, k, flip);
          return c.getImageData(0, 0, 855, 696).data;
        }
        const origin = render('open');
        for (const key of ['open', 'half', 'closed']) {
          const arr = render(key);
          let changes = 0,
            cyan = 0,
            edge = 0;
          for (let i = 0; i < arr.length; i += 4) {
            const x = (flip ? 854 - ((i / 4) % 855) : (i / 4) % 855) / 3,
              y = Math.floor(i / 3420) / 3;
            if (x < 206 || x >= 280 || y < 58 || y >= 93) {
              if (
                arr[i] != origin[i] ||
                arr[i + 1] != origin[i + 1] ||
                arr[i + 2] != origin[i + 2] ||
                arr[i + 3] != origin[i + 3]
              )
                changes++;
            } else if (
              arr[i + 2] > arr[i] + 30 &&
              arr[i + 1] > arr[i] + 20 &&
              arr[i + 2] > 90 &&
              arr[i + 3] > 100
            )
              cyan++;
            if (Math.abs(arr[i + 3] - origin[i + 3]) > 1) edge++;
          }
          ret.push({ flip, key, changes, cyan, edge });
        }
      }
      const clock = Siamese.track();
      clock.trigger(50, 'blink');
      const states = [60, 95, 146, 211].map((t) => clock.sample(t, false));
      clock.trigger(300, 'pet', true);
      states.push(clock.sample(1600));
      clock.up(1700);
      states.push(clock.sample(1900), clock.sample(2051));
      return { ret, states };
    });
    console.log(checks);
    assert.deepEqual(checks.states, ['half', 'closed', 'half', 'open', 'closed', 'half', 'open']);
    for (const [i, v] of checks.ret.entries()) {
      assert.equal(v.changes, 0);
      assert.equal(v.edge, 0);
      if (i % 3 === 2) assert.equal(v.cyan, 0);
      if (i % 3 === 1) assert(v.cyan > 0 && v.cyan < checks.ret[i - 1].cyan);
    }
    const canvas = p.locator('canvas');
    for (const [width, height, flip] of [
      [390, 844, false],
      [320, 568, true],
    ]) {
      await p.setViewportSize({ width, height });
      if (flip) await p.locator('#flip').tap();
      await p.locator('[data-mode="open"]').tap();
      const b = await canvas.boundingBox();
      const x = b.x + b.width * (flip ? 0.74 : 0.26),
        y = b.y + b.height * 0.26;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.waitForFunction(() => document.querySelector('canvas').dataset.eye === 'closed');
      await p.mouse.move(0, 0);
      await p.mouse.up();
      await p.waitForFunction(() => document.querySelector('canvas').dataset.eye === 'open');
      await p.touchscreen.tap(x, y);
      await p.waitForFunction(() => document.querySelector('canvas').dataset.eye === 'closed');
      for (const name of ['half', 'closed', 'open']) {
        await p.locator('[data-mode=' + name + ']').tap();
        await p.waitForFunction((x) => document.querySelector('canvas').dataset.eye === x, name);
      }
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      await p.locator('#size').tap();
      if (!flip) assert.equal((await canvas.boundingBox()).width, 165);
    }
    console.log('PASS');
  });
})();
