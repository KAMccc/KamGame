const { chromium } = require('playwright-core'),
  fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
const url = pathToFileURL(path.resolve(__dirname, 'index.html')).href;
async function capture(item, name) {
  const bytes = await item.screenshot();
  for (let i = 0; ; i++) {
    try {
      await fs.promises.writeFile(path.join(__dirname, name), bytes);
      return;
    } catch (e) {
      if (i === 5 || !['EBUSY', 'UNKNOWN', 'EPERM'].includes(e.code)) throw e;
      await new Promise((done) => setTimeout(done, 250 * (i + 1)));
    }
  }
}
const shot = process.argv.includes('--shots');
(async () => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => p && fs.existsSync(p)),
  });
  const errors = [];
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    p.on('pageerror', (e) => {
      console.log(e);
      errors.push(e);
    });
    p.setDefaultTimeout(6000);
    for (const key of 'abc') {
      await p.goto(new URL('home.html?t=' + key + '#h1-01-studio', url).href);
      await p.waitForFunction(() => window.painted);
      await capture(p, key + '-home.png');
      await p.tap('#play');
      await p.waitForFunction(() => window.loaded);
      await capture(p, key + '-battle.png');
      console.log(key, await p.evaluate(() => mimi.inspect().layout.grid));
      if (shot) continue;
      const step = async (ms = 0) =>
        p.evaluate((ms) => {
          for (let t = 0; t < ms; t += 40) mimi.tick(40);
          mimi.render();
        }, ms);
      const tap = async (x, y) => {
        await p.touchscreen.tap(x, y);
        await step();
      };
      await tap(88, 69);
      assert.equal(await p.locator('#sound .mute').count(), 1);
      await tap(88, 69);
      await tap(148, 760);
      assert.equal(await p.locator('.tool.selected').count(), 1);
      await tap(148, 760);
      for (const x of [30, 112]) {
        await tap(x, 344);
        await step(3100);
      }
      assert.equal(await p.locator('.meter b').innerText(), '40 / 60');
      assert.equal(await p.locator('.bloom').count(), 6);
      await capture(p, key + '-mid.png');
      await tap(242, 760);
      await tap(195, 509);
      await step(3100);
      assert.equal(await p.locator('.tool b').nth(2).innerText(), '1');
      await tap(336, 760);
      await tap(359, 344);
      await step(3100);
      assert.equal(await p.locator('#modal h2').innerText(), '本波胜利');
      await p.tap('.cta');
      await step();
      assert.equal(await p.evaluate(() => mimi.inspect().s.round), 2);
      await tap(34, 69);
      await p.tap('#back');
      await p.waitForFunction(() => window.painted && !window.loaded);
      assert.equal(await p.locator('strong').innerText(), '13/30');
      await p.tap('[data-id="6"]');
      assert.match(await p.locator('output').innerText(), /还能玩 2 局/);
      await p.tap('#gift');
      assert(await p.locator('output').isVisible());
      assert.equal(await p.locator('.cats .cat').count(), 2);
      assert.deepEqual(
        await p
          .locator('header,#gift,#play,nav')
          .evaluateAll((els) => els.map((e) => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight])),
        [
          [15, 55, 360, 39],
          [333, 108, 44, 44],
          [91, 650, 208, 60],
          [17, 747, 356, 77],
        ]
      );
      console.log(key, 'wave, tools, victory, return, gift, layout OK');
    }
    await p.setViewportSize({ width: 1280, height: 960 });
    for (const tab of ['home', 'battle', 'a', 'b', 'c']) {
      await p.goto(url + '?studio#' + tab);
      await p.reload();
      const frames = p.frames().slice(1);
      assert.equal(frames.length, tab.length === 1 ? 2 : 3);
      await Promise.all(
        frames.map(async (f) => {
          await f.waitForFunction(() => window.painted);
          await f.evaluate(() => document.fonts.ready);
        })
      );
      await capture(p.locator('main'), 'compare-' + tab + '.png');
      if (tab === 'home') {
        await p.selectOption('#bg', 'h2');
        await p.waitForLoadState('load');
        await Promise.all(
          p
            .frames()
            .slice(1)
            .map((f) => f.waitForFunction(() => window.painted && document.querySelector('main.h2.dressed')))
        );
        await capture(p.locator('main'), 'compare-mist.png');
      }
    }
    if (!shot) {
      await p.goto(url + '#a');
      await p.reload();
      await p.setViewportSize({ width: 360, height: 740 });
      await p.selectOption('#bg', 'h2');
      await p.selectOption('#cats', '23');
      await p.waitForLoadState('load');
      const [home, battle] = p.frames().slice(1);
      await home.waitForFunction(() => window.painted);
      await battle.waitForFunction(() => window.loaded);
      assert.equal(await home.locator('.h2 .cat').count(), 2);
      await home.getByRole('button', { name: '布偶猫' }).tap();
      await battle.locator('#game').tap({ position: { x: 30, y: 60 } });
      await battle.waitForSelector('#modal:not([hidden])');
      await battle.tap('.cta');
      await battle.waitForSelector('#modal[hidden]', { state: 'attached' });
      console.log('360px gallery, H2 pair 23, live pause/resume OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
