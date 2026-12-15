// Reproduce a double click on the HTML file without file-access overrides.
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');

async function localFile() {
  const executablePath = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 711, height: 735 }, hasTouch: true });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    async function open(file) {
      await page.goto(pathToFileURL(path.join(__dirname, file)).href);
      await page.waitForFunction(() => window.ready, null, { timeout: 2500 }).catch(() => {});
      assert.deepEqual(errors, []);
      assert.ok(await page.evaluate(() => window.ready), 'local page never initialized');
    }
    await open('index.html');
    const canvas = page.locator('canvas');
    // Sample the actual displayed screenshot, not a local-file canvas whose pixels are protected.
    const shot = await canvas.screenshot();
    const blue = await page.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const pix = g.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < pix.length; i += 4)
          if (pix[i + 2] > pix[i] + 65 && pix[i + 2] > pix[i + 1] + 25) n++;
        return n;
      },
      'data:image/png;base64,' + shot.toString('base64')
    );
    assert(blue > 1500, 'cat cape missing from local page');
    const b = await canvas.boundingBox();
    await page.touchscreen.tap(b.x + b.width * 0.2, b.y + b.height * 0.54);
    await page.waitForFunction(() => document.querySelector('output').textContent.includes('偷偷看你'));
    await page.locator('a[href="proof.html"]').click();
    await page.waitForFunction(() => window.ready);
    assert.equal(await page.locator('article canvas').count(), 4);
    assert.deepEqual(errors, []);
    console.log(executablePath, 'default file access PASS', blue, 'cape pixels');
  } finally {
    await browser.close();
  }
}
module.exports = localFile;
if (require.main === module) localFile();
