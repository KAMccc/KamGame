// Continuous campaign: sequential unlock, level map, auto-next, local save and
// the victory "next" action. Real touches drive every transition.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const routes = require('./level-routes.cjs');

(async () => {
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((p) => p && require('node:fs').existsSync(p));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e));
    const url = pathToFileURL(path.resolve('preview/FourPaws.html')).href + '#studio';
    const homePoint = (x, y) =>
      page.evaluate(
        ([x, y]) => {
          const h = mimi.inspect().homeLayout,
            r = document.querySelector('canvas').getBoundingClientRect();
          return [r.left + h.x0 + x * h.u, r.top + h.y0 + y * h.u];
        },
        [x, y]
      );
    const homeTap = async (x, y) => page.touchscreen.tap(...(await homePoint(x, y)));
    const launchStart = async () => {
      const pt = await page.evaluate(() => {
        const g = mimi.inspect().launchLayout,
          r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + g.x0 + (g.buttonHit.x + g.buttonHit.w / 2) * g.u, r.top + g.y0 + (g.buttonHit.y + g.buttonHit.h / 2) * g.u];
      });
      await page.touchscreen.tap(...pt);
      await page.evaluate(() => mimi.render());
      await page.waitForFunction(() => mimi.inspect().mode === 'home');
      await page.waitForTimeout(360);
    };
    const advance = (ms) =>
      page.evaluate((ms) => {
        for (let left = ms; left > 0; left -= 50) mimi.tick(Math.min(50, left));
        mimi.render();
      }, ms);
    const mode = () => page.evaluate(() => mimi.inspect().mode);
    const progress = () => page.evaluate(() => mimi.inspect().levelProgress);
    const selectLevel = async (index) => {
      if (await page.evaluate(() => mimi.inspect().home.selector)) await homeTap(195, 580);
      await homeTap(195, 754);
      const col = index % 5,
        row = Math.floor(index / 5);
      await homeTap(45 + col * 62 + 26, 170 + row * 64 + 24);
      await page.waitForTimeout(120);
    };
    const winByRoute = async (route) => {
      for (const cell of route) {
        const pt = await page.evaluate((i) => {
          const r = document.querySelector('canvas').getBoundingClientRect();
          return [r.left + (mimi.debug.cx(i) * r.width) / 520, r.top + (mimi.debug.cy(i) * r.height) / 1024];
        }, cell);
        await page.touchscreen.tap(...pt);
        await page.waitForTimeout(30);
        await page.evaluate(() => {
          for (let n = 0; n < 80 && mimi.inspect().attack; n++) mimi.tick(50);
          mimi.render();
        });
      }
    };

    // ---- Fresh profile: only level 1 is unlocked, locked entries do not start.
    await page.goto(url);
    await page.waitForFunction(() => window.loaded);
    await page.evaluate(() => localStorage.removeItem('mimi.levels'));
    await page.reload();
    await page.waitForFunction(() => window.loaded);
    assert.equal(await mode(), 'launch');
    await launchStart();
    assert.equal(await mode(), 'home');
    assert.deepEqual(await progress(), { unlocked: 1, current: 1, completed: false });
    await homeTap(195, 754);
    assert.equal(await page.evaluate(() => mimi.inspect().home.selector), true);
    await homeTap(133, 194); // level 2 is locked
    assert.equal(await mode(), 'home');
    assert.equal(await page.evaluate(() => mimi.inspect().home.selector), true);
    await homeTap(195, 580);
    assert.equal(await page.evaluate(() => mimi.inspect().home.selector), false);

    // ---- Play starts level 1; clearing it unlocks 2 and auto-advances.
    await homeTap(195, 625);
    assert.equal(await mode(), 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 0);
    assert.equal(await page.evaluate(() => mimi.inspect().level.level.goal), 'boxes');
    await winByRoute(routes[0]);
    assert.equal(await page.evaluate(() => mimi.inspect().won), true);
    assert.equal(await page.evaluate(() => mimi.inspect().victory.content.heading), '第 1 关');
    assert.deepEqual(await progress(), { unlocked: 2, current: 2, completed: false });
    await advance(1000);
    assert.equal(await page.evaluate(() => mimi.inspect().victory.ready), true);
    await advance(4200);
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 1);
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 2);
    assert.equal(await page.evaluate(() => mimi.inspect().won), false);
    assert.equal(await page.evaluate(() => mimi.inspect().s.moves), 15);
    assert.deepEqual(await progress(), { unlocked: 2, current: 2, completed: false });
    assert.equal(
      await page.evaluate(() => JSON.parse(localStorage.getItem('mimi.levels')).current),
      2
    );

    // ---- Reload keeps the saved level; level 3 stays locked.
    await page.reload();
    await page.waitForFunction(() => window.loaded);
    assert.equal(await mode(), 'launch');
    await launchStart();
    assert.equal(await mode(), 'home');
    assert.deepEqual(await progress(), { unlocked: 2, current: 2, completed: false });
    await homeTap(195, 754);
    await homeTap(195, 194); // level 3 is still locked
    assert.equal(await mode(), 'home');
    assert.equal(await page.evaluate(() => mimi.inspect().home.selector), true);
    await homeTap(195, 580);
    await homeTap(195, 625);
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 1);
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 2);

    // ---- Unlocked level selection and the victory "下一关" button.
    await page.evaluate(() => {
      localStorage.setItem('mimi.levels', JSON.stringify({ unlocked: 20, current: 4, completed: false }));
    });
    await page.reload();
    await page.waitForFunction(() => window.loaded);
    assert.equal(await mode(), 'launch');
    await launchStart();
    await selectLevel(3); // level 4 (damage goal)
    assert.equal(await mode(), 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 3);
    await page.evaluate(() => {
      const st = mimi.inspect();
      st.s.hp = 1;
      mimi.debug.start(st.options[0].i);
      for (let n = 0; n < 100 && !mimi.inspect().won; n++) {
        mimi.tick(50);
        mimi.render();
      }
    });
    assert.equal(await page.evaluate(() => mimi.inspect().won), true);
    await advance(1000);
    const next = await page.evaluate(() => mimi.inspect().victory.buttons.next);
    const nextPoint = await page.evaluate((b) => {
      const g = mimi.inspect().layout,
        r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + g.x0 + (b.x + b.w / 2) * g.u, r.top + g.y0 + (b.y + b.h / 2) * g.u];
    }, next);
    await page.touchscreen.tap(...nextPoint);
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => mimi.inspect().mode), 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 4);
    assert.deepEqual(await progress(), { unlocked: 20, current: 5, completed: false });
    assert.deepEqual(errors, []);
    console.log('Campaign: sequential unlock, lock guard, auto-next, save/reload, level map and victory next OK');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
