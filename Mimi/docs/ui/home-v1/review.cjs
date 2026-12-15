// Run from this directory with Node. Only captures the local design document.
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => p && fs.existsSync(p)),
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1234, height: 930 },
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e));
    p.setDefaultTimeout(4000);
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await p.waitForFunction(() => window.ready);
    await p.screenshot({ path: path.join(__dirname, 'compare.png') });
    const q = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    q.on('pageerror', (e) => errors.push(e));
    q.setDefaultTimeout(4000);
    for (const id of ['a', 'b', 'c']) {
      await q.goto(p.url() + '#' + id);
      await q.waitForFunction(() => window.ready);
      const root = q.locator('#' + id);
      await root.locator('.screen').screenshot({ path: path.join(__dirname, id + '.png') });
      for (const el of await root.locator('.crew button').all()) await el.tap();
      for (const el of await root.locator('.cat').all()) {
        await el.tap();
        assert(await el.locator('.bubble').count());
      }
      for (const el of await root.locator('nav button, .chip').all()) {
        await el.tap();
        await root.locator('.close').tap();
      }
      if (id !== 'b') {
        await root.locator('.done').first().tap();
        assert.match(await root.locator('.start').textContent(), id === 'a' ? /第 1 关/ : /第 11 关/);
        await root.locator('.current').tap();
      }
      const start = root.locator('.start');
      for (const n of [13, 8, 3, 3]) {
        await start.tap();
        assert.equal(await root.locator('.chip span').first().textContent(), n + '/30');
      }
      assert.match(await root.locator('.dialog').textContent(), /还差 2 点体力/);
      if (id === 'b') await root.locator('.screen').screenshot({ path: path.join(__dirname, 'empty.png') });
      await root.locator('.ok').tap();
      await root.locator('.chip').first().tap();
      await root.locator('.ok').tap();
      assert.equal(await root.locator('.chip span').first().textContent(), '18/30');
      console.log(id, 'PASS');
    }
    await q.emulateMedia({ reducedMotion: 'no-preference' });
    await q.setViewportSize({ width: 360, height: 740 });
    await q.goto(p.url() + '#b');
    await q.locator('#b [aria-label="奶牛猫"]').tap();
    await q.waitForSelector('#b .screen > img');
    await q.waitForSelector('#b .screen > img', {state: 'detached'});
    await q.locator('#b [aria-label="橘猫"]').tap();
    assert.equal(await q.locator('#b .screen > div[style*="pointer-events"]').count(), 12);
    assert.deepEqual(errors, []);
    console.log('360 x 740 ball and petals PASS');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
