// Attributes fallback-vs-native pixel differences to Path2D, roundRect or ellipse.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const URL = 'file:///' + path.resolve(ROOT, 'preview/FourPaws.html').replace(/\\/g, '/') + '#studio';
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

const FRAMES = {
  opening: 'mimi.render()',
  idle: 'mimi.init(); mimi.tick(3600); mimi.render()',
  'cat0-k4': 'mimi.init(); mimi.clickAt(65,985); mimi.clickAt(69,878); mimi.clickAt(58+4*101,928); mimi.tick(1390); mimi.render()',
  'cat1-k4': 'mimi.init(); mimi.clickAt(65,985); mimi.clickAt(69+127,878); mimi.clickAt(58+4*101,928); mimi.tick(1390); mimi.render()',
  'cat2-k4': 'mimi.init(); mimi.clickAt(65,985); mimi.clickAt(69+2*127,878); mimi.clickAt(58+4*101,928); mimi.tick(1390); mimi.render()',
  'cat3-k4': 'mimi.init(); mimi.clickAt(65,985); mimi.clickAt(69+3*127,878); mimi.clickAt(58+4*101,928); mimi.tick(1390); mimi.render()',
  'rest-cat0': 'mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(0, 0, mimi.debug.rests.lengths[0][0]*0.5, 900)',
  'rest-cat1': 'mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(1, 0, mimi.debug.rests.lengths[1][0]*0.5, 900)',
  'rest-cat2': 'mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(2, 0, mimi.debug.rests.lengths[2][0]*0.5, 900)',
  'rest-cat3': 'mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(3, 0, mimi.debug.rests.lengths[3][0]*0.5, 900)',
};
const VARIANTS = {
  native: '',
  'no-path2d': 'window.Path2D = undefined;',
  'no-roundrect': 'CanvasRenderingContext2D.prototype.roundRect = undefined;',
  'no-ellipse': 'CanvasRenderingContext2D.prototype.ellipse = undefined;',
  'no-all': 'window.Path2D = undefined; CanvasRenderingContext2D.prototype.roundRect = undefined; CanvasRenderingContext2D.prototype.ellipse = undefined;',
};

async function capture(variant) {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.addInitScript((disable) => {
      Math.random = () => 0.4;
      if (disable) eval(disable);
    }, VARIANTS[variant]);
    await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.loaded, null, { timeout: 60000 });
    const out = {};
    for (const [name, js] of Object.entries(FRAMES)) {
      await page.evaluate(js);
      out[name] = await page.evaluate(() => {
        const cv = document.querySelector('canvas');
        const c = cv.getContext('2d');
        const data = c.getImageData(0, 0, cv.width, cv.height).data;
        let s = '';
        const chunk = 0x8000;
        for (let i = 0; i < data.length; i += chunk) s += String.fromCharCode.apply(null, data.subarray(i, i + chunk));
        return { w: cv.width, h: cv.height, b64: btoa(s) };
      });
      if (name === 'opening' || name === 'cat1-k4' || name === 'rest-cat1') {
        out[name].png = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png').split(',')[1]);
      }
    }
    return out;
  } finally {
    await browser.close();
  }
}

function diff(a, b) {
  const da = Buffer.from(a.b64, 'base64'), db = Buffer.from(b.b64, 'base64');
  const w = a.w, h = a.h;
  let pixels = 0, maxDelta = 0, minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4;
      const m = Math.max(Math.abs(da[j] - db[j]), Math.abs(da[j + 1] - db[j + 1]), Math.abs(da[j + 2] - db[j + 2]), Math.abs(da[j + 3] - db[j + 3]));
      if (m > 0) {
        pixels++;
        if (m > maxDelta) maxDelta = m;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { pixels, maxDelta, bbox: pixels ? [minX, minY, maxX, maxY] : null, bboxDesign: pixels ? [minX / 2, minY / 2, maxX / 2, maxY / 2] : null };
}

(async () => {
  const base = await capture('native');
  const report = {};
  for (const v of Object.keys(VARIANTS)) {
    if (v === 'native') continue;
    const other = await capture(v);
    report[v] = {};
    for (const name of Object.keys(FRAMES)) {
      const d = diff(base[name], other[name]);
      report[v][name] = d;
      if (v === 'no-path2d' && base[name].png && other[name].png) {
        fs.writeFileSync(path.join(__dirname, `frame-${name}-native.png`), Buffer.from(base[name].png, 'base64'));
        fs.writeFileSync(path.join(__dirname, `frame-${name}-no-path2d.png`), Buffer.from(other[name].png, 'base64'));
      }
    }
    console.log(v, JSON.stringify(report[v]));
  }
  fs.writeFileSync(path.join(__dirname, 'fallback-attribution.json'), JSON.stringify({ generatedAt: new Date().toISOString(), note: 'Chrome headless; diff vs native rendering, pixel counts at 1040x2048; bboxDesign in 520x1024 design units.', frames: Object.keys(FRAMES), variants: report }, null, 2));
})().catch((e) => { console.error(e); process.exit(1); });
