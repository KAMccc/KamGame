const { chromium } = require('playwright-core');
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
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
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on('pageerror', (err) => errors.push(err));
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await p.waitForFunction(() => window.ready);
    await p.screenshot({ path: path.join(__dirname, 'home.png') });
    assert.doesNotMatch(await p.locator('body').innerText(), /好礼|消耗|喵了个咪|桃花庭院|摸摸/);
    await p.locator('.cat').nth(1).tap();
    await p.waitForFunction(() => document.querySelectorAll('.cat canvas')[1].width === 292);
    await p.waitForFunction(() => !document.querySelectorAll('.cat')[1].busy);
    await p.locator('.cat').nth(1).tap();
    await p.locator('.cat canvas').nth(4).waitFor();
    await p.waitForFunction(() => !document.querySelectorAll('.cat')[1].busy);
    for (const b of await p.locator('nav button, #settings, #gift, section button').all()) {
      await b.tap();
      assert(await p.locator('output').isVisible());
    }
    for (const n of [13, 8, 3, 3]) {
      await p.locator('#play').tap();
      assert.equal(await p.locator('strong').textContent(), n + '/30');
    }
    assert.match(await p.locator('output').innerText(), /还差 2/);
    for (const [width, height] of [
      [360, 740],
      [320, 568],
      [430, 932],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(
        () => document.body.scrollHeight <= innerHeight + 1 && document.body.scrollWidth <= innerWidth + 1
      );
      await p.locator('.cat').nth(1).tap();
      await p.locator('#gift').tap();
    }
    assert.deepEqual(errors, []);
    console.log('UI OK');
  } finally {
    await browser.close();
  }
})();
