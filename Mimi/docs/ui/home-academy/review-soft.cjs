const { chromium } = require('playwright-core'),
  fs = require('node:fs'),
  path = require('node:path');
const { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
const url = pathToFileURL(path.join(__dirname, 'soft.html')).href;
(async () => {
  const b = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((v) => v && fs.existsSync(v)),
  });
  const errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1320, height: 1030 }, hasTouch: true });
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e);
    });
    p.setDefaultTimeout(5500);
    await p.goto(url);
    async function ready() {
      const frames = p.frames().slice(1);
      assert.equal(frames.length, 3);
      await Promise.all(frames.map((f) => f.waitForFunction(() => window.done)));
      return frames;
    }
    for (const pair of ['01', '12', '03', '02', '13', '23']) {
      if (pair !== '01') await p.selectOption('select', pair);
      const frames = await ready();
      const bounds = await Promise.all(
        frames.map((f) =>
          f
            .locator('.cat')
            .evaluateAll((cats) =>
              cats.map((el) => [el.ariaLabel, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight])
            )
        )
      );
      assert.deepEqual(bounds[0], bounds[1]);
      assert.deepEqual(bounds[0], bounds[2]);
      if (['01', '23'].includes(pair))
        await p.locator('main').screenshot({ path: path.join(__dirname, 'soft-' + pair + '.png') });
      if (pair === '01') {
        const single = await b.newPage({
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          hasTouch: true,
        });
        for (const [i, f] of frames.entries()) {
          if (i === 0) continue;
          await single.goto(f.url());
          await single.reload();
          await single.waitForFunction(() => window.done);
          await single.screenshot({ path: path.join(__dirname, 'home-h' + i + '.png') });
        }
        await single.close();
      }
      if (process.argv.includes('--shots')) continue;
      for (const f of frames) {
        const layout = await f.evaluate(() =>
          Array.from(document.querySelectorAll('header,#gift,#play,nav'), (e) => [
            e.offsetLeft,
            e.offsetTop,
            e.offsetWidth,
            e.offsetHeight,
          ])
        );
        assert.deepEqual(layout, [
          [15, 55, 360, 39],
          [333, 108, 44, 44],
          [91, 650, 208, 60],
          [17, 747, 356, 77],
        ]);
        const cats = await f.locator('.cat').all();
        assert.equal(cats.length, 2);
        assert.equal(await f.locator('.token').count(), 9);
        const [left, right] = await Promise.all(cats.map((el) => el.boundingBox()));
        assert(left.x + left.width <= right.x);
        for (const cat of cats) {
          const box = await cat.boundingBox();
          assert(box.width > 76 && box.height > 39);
          await cat.tap();
          assert(await cat.evaluate((e) => !!e.busy));
        }
        await f.locator('#landmark').tap();
        assert((await f.locator('#sparkles > :not(.glint)').count()) > 0);
        assert.equal(await f.locator('strong').innerText(), '18/30');
      }
      console.log('3 layouts, 6 cat reactions, 3 landmark taps:', pair);
    }
    if (process.argv.includes('--shots')) return;
    await p.waitForTimeout(2100);
    for (const f of await ready()) {
      assert.equal(await f.locator('#sparkles > :not(.glint)').count(), 0);
      await f.locator('#play').tap();
      assert.equal(await f.locator('strong').innerText(), '13/30');
      for (const s of ['section button', '#gift', '#settings', 'nav button'])
        for (const btn of await f.locator(s).all()) {
          await btn.tap();
          assert(await f.locator('output').isVisible());
        }
    }
    // Choose the first available pair to check that the first option can return.
    await p.evaluate(() => {
      Math.random = () => 0;
    });
    await p.getByRole('button', { name: '随机换一组' }).click();
    assert.equal(await p.locator('select').inputValue(), '01');
    await ready();
    for (const [i, [width, height]] of [
      [320, 568],
      [360, 740],
      [390, 844],
      [430, 932],
    ].entries()) {
      await p.setViewportSize({ width, height });
      await p.goto(new URL('scene.html#' + ['h1', 'h2', 'h1', 'h2'][i] + '-12', url).href);
      await p.reload();
      await p.waitForFunction(() => window.done);
      const cat = p.getByRole('button', { name: '暹罗猫' });
      await cat.tap();
      await p.waitForFunction(() => !document.querySelector('[aria-label="暹罗猫"]').busy);
      await cat.tap();
      assert.equal(await cat.locator('canvas').count(), 2);
      await p.locator('#gift').tap();
      assert(await p.locator('output').isVisible());
      assert(
        await p.evaluate(
          () => document.body.scrollWidth <= innerWidth + 1 && document.body.scrollHeight <= innerHeight + 1
        )
      );
    }
    assert.deepEqual(errors, []);
    console.log('4 viewports, resource bar, gift, settings, play, navigation, Siamese x2 OK');
  } finally {
    await b.close();
  }
})();
