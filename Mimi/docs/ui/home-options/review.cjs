const { chromium } = require('playwright-core');
const path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 1220, height: 968 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e));
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    for (const pair of ['12', '03', '01', '02', '13', '23', 'mix']) {
      if (pair !== '12') await p.selectOption('select', pair);
      await p.waitForFunction(() => document.querySelectorAll('iframe').length === 3);
      await Promise.all(
        (await p.locator('iframe').all()).map(async (el, i) => {
          const f = await (await el.elementHandle()).contentFrame();
          await f.waitForFunction(() => window.done);
          assert.equal(await f.locator('.cat').count(), 2);
          const boxes = await f
            .locator('header,#play,#gift,nav')
            .evaluateAll((es) => es.map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]));
          assert.deepEqual(boxes, [
            [15, 55, 360, 39],
            [333, 108, 44, 44],
            [91, 650, 208, 60],
            [17, 747, 356, 77],
          ]);
        })
      );
      if (['12', '03', 'mix'].includes(pair))
        await p.locator('section').screenshot({ path: path.join(__dirname, pair + '.png') });
      for (const f of p.frames().slice(1)) {
        for (const cat of await f.locator('.cat').all()) {
          await cat.tap();
          assert(await cat.evaluate((e) => e.busy));
        }
      }
      console.log(pair, 'ok');
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
