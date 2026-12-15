// Compares native Canvas 2D rendering against the software fallback in Chrome.
// MODE=path2d (default) disables only global Path2D; MODE=all also disables
// roundRect and ellipse (see fallback-attribution.cjs for the per-API split).
// Read-only against preview/FourPaws.html; writes only docs/wechat/evidence/*.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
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

// Deterministic frame sequence. Each frame is described by a small driver.
const FRAMES = [];
FRAMES.push({ name: 'opening', js: `mimi.render()` });
FRAMES.push({
  name: 'idle-230ms',
  js: `mimi.init(); mimi.tick(230); mimi.render()`,
});
FRAMES.push({
  name: 'idle-rest',
  js: `mimi.init(); mimi.tick(4500); mimi.tick(678); mimi.render()`,
});
for (let cat = 0; cat < 4; cat++) {
  for (let k = 0; k < 5; k++) {
    FRAMES.push({
      name: `attack-cat${cat}-k${k}-t${[230, 500, 698, 810, 1390][k]}`,
      js: `mimi.init(); mimi.clickAt(65,985); mimi.clickAt(${69 + cat * 127},878); mimi.clickAt(${58 + k * 101},928); mimi.tick(${[230, 500, 698, 810, 1390][k]}); mimi.render()`,
    });
  }
}
// Idle rest variants (the Tail.ts clipping masks and flex poses).
for (let id = 0; id < 4; id++) {
  FRAMES.push({
    name: `rest-cat${id}-none`,
    js: `mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(${id}, -1, 0, 900)`,
  });
  for (let v = 0; v < 2; v++) {
    for (const f of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      FRAMES.push({
        name: `rest-cat${id}-v${v}-f${f}`,
        js: `mimi.debug.paperFrame(); mimi.debug.rests.paintIdle(${id}, ${v}, mimi.debug.rests.lengths[${id}][${v}] * ${f}, 900)`,
      });
    }
  }
}

const HASH_JS = `(async () => {
const cv = document.querySelector('canvas');
const c = cv.getContext('2d');
const data = c.getImageData(0, 0, cv.width, cv.height).data;
const d = await crypto.subtle.digest('SHA-256', data.buffer);
return Array.from(new Uint8Array(d)).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
})()`;

async function run(disableFallback, captureSet) {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.addInitScript((disable) => {
      Math.random = () => 0.4;
      if (disable) {
        window.Path2D = undefined;
        if (disable === 'all') {
          CanvasRenderingContext2D.prototype.roundRect = undefined;
          CanvasRenderingContext2D.prototype.ellipse = undefined;
        }
      }
    }, disableFallback);
    await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.loaded, null, { timeout: 60000 });
    const meta = await page.evaluate(() => {
      const cv = document.querySelector('canvas');
      const gl = document.createElement('canvas').getContext('webgl');
      let renderer = 'n/a';
      try {
        const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
        if (ext) renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      } catch {}
      return {
        userAgent: navigator.userAgent,
        canvas: [cv.width, cv.height],
        path2d: typeof Path2D,
        roundRect: typeof CanvasRenderingContext2D.prototype.roundRect,
        ellipse: typeof CanvasRenderingContext2D.prototype.ellipse,
        webglRenderer: renderer,
      };
    });
    const hashes = [];
    const captures = {};
    for (let i = 0; i < FRAMES.length; i++) {
      await page.evaluate(FRAMES[i].js);
      hashes.push(await page.evaluate(HASH_JS));
      if (captureSet && captureSet.has(i)) {
        captures[i] = await page.evaluate(() => {
          const cv = document.querySelector('canvas');
          const c = cv.getContext('2d');
          const data = c.getImageData(0, 0, cv.width, cv.height).data;
          let s = '';
          const chunk = 0x8000;
          for (let i = 0; i < data.length; i += chunk) {
            s += String.fromCharCode.apply(null, data.subarray(i, i + chunk));
          }
          return { w: cv.width, h: cv.height, b64: btoa(s) };
        });
      }
    }
    return { meta, hashes, captures };
  } finally {
    await browser.close();
  }
}

(async () => {
  const mode = process.env.MODE === 'all' ? 'all' : 'path2d';
  const native = await run(false);
  const fallback = await run(mode);
  const mismatches = [];
  for (let i = 0; i < FRAMES.length; i++) {
    if (native.hashes[i] !== fallback.hashes[i]) mismatches.push(i);
  }
  let diffs = [];
  if (mismatches.length) {
    // Re-run both sides once, capturing only the mismatched frames.
    const set = new Set(mismatches);
    const a = await run(false, set);
    const b = await run(true, set);
    for (const i of mismatches) {
      const da = Buffer.from(a.captures[i].b64, 'base64');
      const db = Buffer.from(b.captures[i].b64, 'base64');
      let pixels = 0, maxDelta = 0, sumDelta = 0;
      for (let j = 0; j < da.length; j += 4) {
        const dr = Math.abs(da[j] - db[j]), dg = Math.abs(da[j + 1] - db[j + 1]), dbb = Math.abs(da[j + 2] - db[j + 2]), dalpha = Math.abs(da[j + 3] - db[j + 3]);
        const m = Math.max(dr, dg, dbb, dalpha);
        if (m > 0) {
          pixels++;
          sumDelta += dr + dg + dbb + dalpha;
          if (m > maxDelta) maxDelta = m;
        }
      }
      diffs.push({ frame: FRAMES[i].name, index: i, differingPixels: pixels, maxChannelDelta: maxDelta, meanDeltaPerDifferingPixel: pixels ? +(sumDelta / (pixels * 4)).toFixed(3) : 0 });
    }
  }
  const out = {
    generatedAt: new Date().toISOString(),
    preview: 'preview/FourPaws.html',
    note:
      mode === 'all'
        ? 'Chrome headless baseline; fallback branch disables global Path2D, CanvasRenderingContext2D.roundRect and ellipse. Not a WeChat device test.'
        : 'Chrome headless baseline; fallback branch disables only global Path2D (roundRect and ellipse stay native). Not a WeChat device test.',
    nativeMeta: native.meta,
    fallbackMeta: fallback.meta,
    frames: FRAMES.length,
    matched: FRAMES.length - mismatches.length,
    mismatched: mismatches.map((i) => ({ index: i, name: FRAMES[i].name })),
    diffs,
    hashes: { native: native.hashes, fallback: fallback.hashes },
  };
  const outFile = path.join(__dirname, mode === 'all' ? 'fallback-all-pixel-compare.json' : 'path2d-pixel-compare.json');
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ frames: out.frames, matched: out.matched, mismatched: out.mismatched, diffs: out.diffs, nativeMeta: native.meta, fallbackMeta: fallback.meta }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
