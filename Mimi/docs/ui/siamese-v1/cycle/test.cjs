// Default browser security, including the local file origin. Inspect browser screenshots only.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
async function check(executablePath, index) {
  const browser = await chromium.launch({ executablePath });
  try {
    const p = await browser.newPage({ viewport: { width: 711, height: 800 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('requestfailed', (req) => errors.push(req.url()));
    p.setDefaultTimeout(4800);
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await p.waitForFunction(() => window.ready);
    const canvas = p.locator('canvas'),
      press = (id) => p.locator('#' + id).click();
    const waitPhase = (phase) => p.locator('canvas[data-phase="' + phase + '"]').waitFor();
    const tap = async (x, y) => {
      const b = await canvas.boundingBox();
      await p.touchscreen.tap(b.x + b.width * x, b.y + b.height * y);
    };
    async function blue() {
      const data = await canvas.screenshot();
      const count = await p.evaluate(
        async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const cv = document.createElement('canvas');
          cv.width = img.width;
          cv.height = img.height;
          const g = cv.getContext('2d');
          g.drawImage(img, 0, 0);
          const px = g.getImageData(0, 0, cv.width, cv.height).data;
          let n = 0;
          for (let i = 0; i < px.length; i += 4)
            if (px[i + 2] > px[i] + 65 && px[i + 2] > px[i + 1] + 25) n++;
          return n;
        },
        'data:image/png;base64,' + data.toString('base64')
      );
      assert(count > 400, 'missing blue cape: ' + count);
      return count;
    }
    await press('auto');
    const caps = [await blue()];
    if (!index) await p.locator('main').screenshot({ path: path.join(__dirname, 'preview.png') });
    const phases = await p.evaluate(() => {
      const m = Motion.track(() => 0.3),
        seen = new Set();
      for (let i = 0; i < 2100; i++) seen.add(m.tick(16).phase);
      return [...seen];
    });
    assert.deepEqual(phases, ['stand', 'down', 'sleep', 'riseStretch', 'stretch']);
    const earCheck = await p.evaluate(() => {
      const m = Motion.track(() => 0.9);
      const hits = [false, true].map((flip) =>
        [444, 548].map((x) => Cat.hit(flip ? 680 - x : x, 55, m.sample(), flip))
      );
      m.act('ear');
      const first = m.tick(55),
        peak = m.tick(60);
      m.act('farEar');
      const again = m.sample(),
        other = m.tick(55),
        settled = m.tick(520);
      m.act('pet');
      const gentle = m.tick(90);
      return { hits, first, peak, again, other, settled, gentle };
    });
    const { hits, first, peak, again, other, settled, gentle } = earCheck;
    assert.deepEqual(hits, [
      ['ear', 'farEar'],
      ['ear', 'farEar'],
    ]);
    assert(first.ear > first.tip && first.tip > 0 && first.far === 0);
    assert(peak.tip > peak.ear && peak.far > 0);
    assert.deepEqual(peak, again);
    assert(other.far > other.ear && other.far > other.farTip);
    for (const k of ['ear', 'tip', 'far', 'farTip']) assert.equal(settled[k], 0);
    assert(gentle.ear > 0 && gentle.ear < peak.ear);
    await tap(0.34, 0.105);
    await p.locator('output').getByText('动耳朵', { exact: true }).waitFor();
    const b = await canvas.boundingBox();
    await p.mouse.move(b.x + b.width * 0.26, b.y + b.height * 0.27);
    await p.mouse.down();
    await p.waitForTimeout(1150);
    assert.equal(await canvas.getAttribute('data-eye'), 'closed');
    await p.mouse.move(12, 12);
    await p.mouse.up();
    await p.locator('canvas[data-eye=open]').waitFor();
    await press('primary');
    await waitPhase('sleep');
    caps.push(await blue());
    await tap(0.2, 0.68);
    await p.getByText('偷偷看你').waitFor();
    await p.getByText('晒太阳').waitFor();
    await tap(0.2, 0.68);
    await p.getByText('偷偷看你').waitFor();
    await tap(0.2, 0.68);
    await waitPhase('rise');
    await waitPhase('stand');
    await press('slow');
    await press('stretch');
    await waitPhase('stretch');
    await press('pause');
    const pose = await canvas.getAttribute('data-pose');
    await p.waitForTimeout(380);
    assert.equal(await canvas.getAttribute('data-pose'), pose);
    await press('step');
    assert.notEqual(await canvas.getAttribute('data-pose'), pose);
    await press('slow');
    await press('pause');
    await waitPhase('stand');
    await press('flip');
    await press('size');
    for (const [width, height] of [
      [390, 844],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height });
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.documentElement.scrollHeight <= innerHeight
        )
      );
    }
    await tap(0.81, 0.11);
    await p.locator('output').getByText('动耳朵', { exact: true }).waitFor();
    await tap(0.72, 0.25);
    await p.locator('canvas[data-eye=closed]').waitFor();
    await press('primary');
    await waitPhase('sleep');
    caps.push(await blue());
    await tap(0.8, 0.68);
    await p.getByText('偷偷看你').waitFor();
    await press('stretch');
    await waitPhase('riseStretch');
    await p.locator('canvas[data-pose=bow]').waitFor();
    caps.push(await blue());
    await waitPhase('stand');
    await press('step');
    assert.equal(await canvas.getAttribute('data-pose'), 'bend');
    await press('reset');
    await waitPhase('stand');
    await p.setViewportSize({ width: 1100, height: 1060 });
    await p.locator('a[href="proof.html"]').click();
    await p.waitForFunction(() => window.ready);
    assert.equal(await canvas.count(), 16);
    if (!index) await p.locator('body').screenshot({ path: path.join(__dirname, 'proof.png') });
    assert.deepEqual(errors, []);
    console.log(executablePath, 'PASS', caps);
  } finally {
    await browser.close();
  }
}
const installed = [
  ...new Set(
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      process.env.CHROME_PATH,
    ].filter((p) => p && fs.existsSync(p))
  ),
];
if (!installed.length) installed.push(undefined);
Promise.all(installed.map(check)).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
