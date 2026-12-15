// Bake the approved hybrid courtyard home (D button material + E painted icons)
// into runtime layers. The browser draft stays the source of truth for the
// buttons, labels and icons; no device capsule, cat or changing toast is baked.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? path.resolve(process.argv[i + 1]) : fallback;
};
const out = arg('--out', path.join(root, 'assets', 'art'));
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && fs.existsSync(p));

// Capture rectangles include the CSS drop shadows. Runtime offsets are relative
// to the home content column (the original homepage minus its top 55px).
const clips = {
  homehud: { x: 0, y: 38, width: 390, height: 130 },
  homeplay: { x: 60, y: 625, width: 270, height: 105 },
  homenav: { x: 0, y: 722, width: 390, height: 122 },
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
      hasTouch: true,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e));
    await page.goto(pathToFileURL(path.join(root, 'docs/ui/home-garden/scene.html')).href + '?v=D#h1-23');
    await page.waitForFunction(() => window.dressed === true);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    if (!(await page.evaluate(() => document.fonts.check('16px "MimiRoundedSubset"'))))
      throw new Error('MimiRoundedSubset failed to load for the home art');

    // E's painted navigation icons: rolled map, paw storybook, cape and shop.
    await page.evaluate(async (sheetSrc) => {
      const sheet = new Image();
      sheet.src = sheetSrc;
      await sheet.decode();
      const icons = [
        [24, 74, 283, 265, 55],
        [335, 62, 284, 285, 54],
        [630, 53, 299, 288, 55],
        [946, 54, 286, 292, 51],
      ];
      document.querySelectorAll('nav button').forEach((button, i) => {
        const [sx, sy, sw, sh, width] = icons[i];
        const height = Math.round((width * sh) / sw);
        const cv = document.createElement('canvas');
        cv.className = 'token';
        const scale = Math.max(1, devicePixelRatio);
        cv.width = Math.round(width * scale);
        cv.height = Math.round(height * scale);
        cv.style.width = width + 'px';
        cv.style.height = height + 'px';
        const c = cv.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(sheet, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
        button.querySelector('canvas').replaceWith(cv);
      });
    }, pathToFileURL(path.join(root, 'docs/ui/home-garden/sheet.png')).href);

    // 1. Full-bleed courtyard background, with the design's soft top/bottom
    // shading but without UI, cats, sparkles or the simulated WeChat capsule.
    await page.evaluate(() => {
      for (const selector of ['header', '#gift', '.cats', '#play', 'nav', '.capsule', '#sparkles', '#output'])
        for (const el of document.querySelectorAll(selector)) el.style.display = 'none';
    });
    await page.screenshot({
      path: path.join(out, 'homebg.png'),
      clip: { x: 0, y: 0, width: 390, height: 844 },
      omitBackground: true,
    });

    // 2. Transparent UI groups at 2x. Hide the scenery, vignette and every
    // group not being captured; labels and Painted icons are production art.
    await page.addStyleTag({
      content: `
        html,body { background: transparent !important; }
        main { background: transparent !important; }
        main:after { display: none !important; }
        .scenery, #landmark, #sparkles, .capsule, .cats { display: none !important; }
      `,
    });
    const groups = {
      homehud: ['header', '#gift'],
      homeplay: ['#play'],
      homenav: ['nav'],
    };
    for (const [name, selectors] of Object.entries(groups)) {
      await page.evaluate((show) => {
        for (const selector of ['#play', 'nav', 'header', '#gift'])
          for (const el of document.querySelectorAll(selector)) el.style.display = show.includes(selector) ? '' : 'none';
      }, selectors);
      if (name === 'homeplay') {
        // The current level number is drawn at runtime; keep the baked button
        // clean so the home page can show the saved level.
        await page.evaluate(() => {
          const play = document.querySelector('#play');
          if (play) for (const node of Array.from(play.childNodes)) if (node.nodeType === 3) node.textContent = '';
        });
      }
      await page.screenshot({
        path: path.join(out, name + '.png'),
        clip: clips[name],
        omitBackground: true,
      });
    }
    if (errors.length) throw errors[0];
    console.log('Home layers written to', out);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
