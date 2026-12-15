// Courtyard home: first screen, buttons/toasts, cat reactions, battle entry
// and both return paths (pause and the victory dialog's 返回 button).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

(async () => {
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error));
    page.setDefaultTimeout(12000);
    const shots = process.argv.includes('--shots');
    if (shots) fs.mkdirSync('preview/home', { recursive: true });
    await page.goto(pathToFileURL(path.resolve('preview/FourPaws.html')).href + '#studio');
    await page.evaluate(() =>
      localStorage.setItem('mimi.levels', JSON.stringify({ unlocked: 20, current: 4, completed: false }))
    );
    await page.reload();
    await page.waitForFunction(() => window.loaded);

    const shot = async (name) => {
      if (!shots) return;
      await page.evaluate(() => mimi.render());
      await page.screenshot({ path: 'preview/home/' + name + '.png' });
    };
    const advance = (ms) =>
      page.evaluate((ms) => {
        for (let left = ms; left > 0; left -= 40) mimi.tick(Math.min(40, left));
        mimi.render();
      }, ms);
    const homePoint = (x, y) =>
      page.evaluate(
        ([x, y]) => {
          const h = mimi.inspect().homeLayout,
            r = document.querySelector('canvas').getBoundingClientRect();
          return [r.left + h.x0 + x * h.u, r.top + h.y0 + y * h.u];
        },
        [x, y]
      );
    const homeTap = async (x, y) => {
      await page.touchscreen.tap(...(await homePoint(x, y)));
      await page.evaluate(() => mimi.render());
    };
    const rawTap = async (x, y) => {
      const r = await page.locator('canvas').boundingBox();
      await page.touchscreen.tap(r.x + (x * r.width) / 520, r.y + (y * r.height) / 1024);
      await page.evaluate(() => mimi.render());
    };
    const mode = () => page.evaluate(() => mimi.inspect().mode);
    const home = () => page.evaluate(() => mimi.inspect().home);
    const state = (name) => page.evaluate((name) => mimi.inspect()[name], name);
    const expectToast = async (text) => {
      const h = await home();
      assert.equal(h.toast, text);
    };

    assert.equal(await mode(), 'home');
    const initial = await page.evaluate(() => ({
      sound: mimi.inspect().sound,
      cats: mimi.inspect().home.cats.map((c) => c.name),
      homeLayout: !!mimi.inspect().homeLayout,
    }));
    assert.equal(initial.homeLayout, true);
    assert.deepEqual(initial.cats, ['奶牛猫', '布偶猫']);
    await shot('start');

    // Every placeholder button reports what is (or is not) wired.
    await homeTap(60, 20);
    await expectToast('体力为展示样例，正式系统暂未接入');
    await homeTap(176, 20);
    await expectToast('猫爪币为展示样例，商店暂未开放');
    await homeTap(275, 20);
    await expectToast('水晶鱼为展示样例，衣橱暂未开放');
    await homeTap(355, 75);
    await expectToast('礼盒奖励暂未开放');
    const tabs = [
      [150.5, '猫咪养成暂未开放'],
      [239.5, '衣橱暂未开放'],
      [328.5, '商店暂未开放'],
    ];
    for (const [x, text] of tabs) {
      await homeTap(x, 728);
      await expectToast(text);
    }
    // The first nav opens the unlocked-level map; locked or unlocked levels are
    // chosen here, and Play always starts the saved current level.
    await homeTap(61.5, 728);
    assert.equal((await home()).selector, true);
    await shot('selector');
    await homeTap(195, 580);
    assert.equal((await home()).selector, false);
    await shot('toast');

    // Settings is real: it toggles the shared game sound and saves through the host.
    await homeTap(355, 20);
    assert.equal(await state('sound'), !initial.sound);
    await expectToast(initial.sound ? '音效已关闭' : '音效已开启');
    await homeTap(355, 20);
    assert.equal(await state('sound'), initial.sound);
    await expectToast(initial.sound ? '音效已开启' : '音效已关闭');

    // Both cats react once and settle; a second tap during the reaction is ignored.
    await homeTap(106, 400);
    assert.equal((await home()).cats[0].active, true);
    await advance(1100);
    assert.equal((await home()).cats[0].active, false);
    await homeTap(271, 400);
    await advance(320);
    await homeTap(271, 400);
    assert.equal((await home()).cats[1].active, true);
    await advance(1100);
    assert.equal((await home()).cats[1].active, false);
    await shot('cats');

    // Main button starts the saved current level (level 4 in this fixture).
    await homeTap(195, 625);
    assert.equal(await mode(), 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 4);
    assert.equal(await page.evaluate(() => mimi.inspect().level.index), 3);
    assert.equal(await page.evaluate(() => mimi.inspect().level.level.goal), 'damage');
    assert.equal(await page.evaluate(() => mimi.inspect().won), false);

    // Pause keeps the original card and adds one small home exit.
    const pause = await page.evaluate(() => {
      const g = mimi.inspect().layout,
        r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + g.x0 + 34 * g.u, r.top + (g.hud + 20) * g.u];
    });
    await page.touchscreen.tap(...pause);
    await page.evaluate(() => mimi.render());
    assert.equal(await state('paused'), true);
    await shot('pause');
    await rawTap(260, 567);
    assert.equal(await mode(), 'home');
    assert.equal(await page.evaluate(() => mimi.isPaused()), false);

    // A fresh battle can reach the result dialog; its 返回 button returns home.
    await homeTap(195, 625);
    await page.evaluate(() => {
      window.__homeEvents = 0;
      window.addEventListener('mimi-home', () => window.__homeEvents++);
      const st = mimi.inspect();
      st.s.hp = 1;
      mimi.debug.start(st.options[0].i);
      for (let n = 0; n < 200 && !mimi.inspect().won; n++) {
        mimi.tick(50);
        mimi.render();
      }
    });
    assert.equal(await page.evaluate(() => mimi.inspect().won), true);
    await advance(1000);
    assert.equal(await page.evaluate(() => mimi.inspect().victory.ready), true);
    await shot('victory');
    const victoryHome = await page.evaluate(() => {
      const b = mimi.inspect().victory.buttons.home,
        g = mimi.inspect().layout,
        r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + g.x0 + (b.x + b.w / 2) * g.u, r.top + (b.y + b.h / 2) * g.u];
    });
    await page.touchscreen.tap(...victoryHome);
    await page.evaluate(() => mimi.render());
    assert.equal(await mode(), 'home');
    assert.equal(await page.evaluate(() => window.__homeEvents), 1);
    assert.equal((await home()).progress.current, 5);
    assert.equal((await home()).progress.unlocked, 20);
    await shot('returned');

    // The home page stays usable after a real viewport change.
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForFunction(() => Math.abs(mimi.inspect().homeLayout.w - 320) < 1);
    assert.equal(await mode(), 'home');
    await page.evaluate(() => mimi.render());
    await shot('start-320');
    await homeTap(195, 625);
    assert.equal(await mode(), 'battle');
    assert.equal(await page.evaluate(() => mimi.inspect().s.round), 5);

    assert.deepEqual(errors, []);
    console.log('Home: startup, placeholder entries, sound, cat taps, battle entry, pause/victory return and resize OK');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
