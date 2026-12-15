// Counts Canvas 2D API calls per rendered frame for representative scenes,
// with native APIs and with the software fallback (Path2D/roundRect/ellipse off).
// Uses bench.html at scale=1 (call counts do not depend on surface scale).
// Read-only against assets; writes only docs/wechat/evidence/*.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

const METHODS = [
  'drawImage', 'fill', 'stroke', 'fillText', 'strokeText', 'clip', 'fillRect', 'clearRect', 'beginPath', 'closePath',
  'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'arcTo', 'ellipse', 'roundRect', 'rect',
  'save', 'restore', 'translate', 'rotate', 'scale', 'setTransform', 'createLinearGradient', 'createRadialGradient',
];

async function collect(disable) {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 520, height: 1024 } });
    page.setDefaultTimeout(180000);
    await page.addInitScript(({ disable, methods }) => {
      Math.random = () => 0.4;
      window.__ops = {};
      if (disable) {
        window.Path2D = undefined;
        CanvasRenderingContext2D.prototype.roundRect = undefined;
        CanvasRenderingContext2D.prototype.ellipse = undefined;
      }
      for (const name of methods) {
        const orig = CanvasRenderingContext2D.prototype[name];
        if (typeof orig !== 'function') continue;
        CanvasRenderingContext2D.prototype[name] = function (...args) {
          const o = window.__ops;
          o[name] = (o[name] || 0) + 1;
          return orig.apply(this, args);
        };
      }
      window.__resetOps = () => { window.__ops = {}; };
      window.__snapOps = () => {
        const o = window.__ops;
        const out = { total: 0 };
        for (const k of Object.keys(o)) { out[k] = o[k]; out.total += o[k]; }
        return out;
      };
    }, { disable, methods: METHODS });
    await page.goto(`http://127.0.0.1:${server.address().port}/docs/wechat/evidence/bench/bench.html?scale=1`, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.benchReady || window.benchError, null, { timeout: 60000 });
    const err = await page.evaluate(() => window.benchError || null);
    if (err) throw new Error(err);
    const data = await page.evaluate(() => {
      const g = window.benchGame;
      const frame = () => { window.__resetOps(); g.render(); return window.__snapOps(); };
      const out = {};
      // Idle states.
      g.init(); g.debug.setActive(2); g.tick(1000);
      out['idle-early'] = frame();
      out['idle-preview-highlight'] = {};
      for (let cat = 0; cat < 4; cat++) {
        g.init(); g.debug.setActive(cat); g.tick(3600);
        out['idle-preview-highlight']['cat' + cat] = frame();
      }
      g.init(); g.clickAt(65, 985); g.tick(1500);
      out['showing-idle'] = frame();

      // Attack peaks: max total ops over the whole attack; keep peak frame and a few samples.
      out.attacks = [];
      for (let cat = 0; cat < 4; cat++) {
        for (let k = 0; k < 5; k++) {
          // debug.setActive() does not update `selected`, which preview() uses;
          // go through the real tap sequence so each cat's own attack is rendered.
          g.init();
          g.clickAt(65, 985);
          g.clickAt(69 + cat * 127, 878);
          g.clickAt(58 + k * 101, 928);
          let best = null, frames = 0;
          for (let i = 0; i < 240; i++) {
            g.tick(16.667);
            const ops = frame();
            frames++;
            if (!best || ops.total > best.ops.total) best = { frame: i, elapsedMs: +(16.667 * (i + 1)).toFixed(0), ops };
            if (!g.inspect().attack) break;
          }
          out.attacks.push({ cat, k, frames, peak: best });
        }
      }

      // Idle rest painting.
      out.rests = [];
      for (let id = 0; id < 4; id++) {
        for (let v = 0; v < 2; v++) {
          g.debug.paperFrame();
          window.__resetOps();
          g.debug.rests.paintIdle(id, v, g.debug.rests.lengths[id][v] * 0.5, 900);
          out.rests.push({ cat: id, variant: v, ops: window.__snapOps() });
        }
      }
      return out;
    });
    return { data, browser: await page.evaluate(() => navigator.userAgent) };
  } finally {
    await browser.close();
  }
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const native = await collect(false);
  const fallback = await collect(true);
  const result = {
    generatedAt: new Date().toISOString(),
    note: 'Chrome headless, bench.html scale=1. Counts are Canvas 2D method calls per render() (not JS time, not native raster or texture upload). fallback = global Path2D / roundRect / ellipse removed.',
    methods: METHODS,
    native: native.data,
    fallback: fallback.data,
  };
  const compact = (d) => ({
    idleEarly: d['idle-early'].total,
    idleHighlight: Object.fromEntries(Object.entries(d['idle-preview-highlight']).map(([k, v]) => [k, v.total])),
    showingIdle: d['showing-idle'].total,
    attacks: d.attacks.map((a) => ({ cat: a.cat, k: a.k, frames: a.frames, elapsedMs: a.peak.elapsedMs, ops: a.peak.ops.total, drawImage: a.peak.ops.drawImage || 0, fill: a.peak.ops.fill || 0, stroke: a.peak.ops.stroke || 0, fillText: a.peak.ops.fillText || 0, strokeText: a.peak.ops.strokeText || 0, clip: a.peak.ops.clip || 0, gradients: (a.peak.ops.createLinearGradient || 0) + (a.peak.ops.createRadialGradient || 0) })),
    rests: d.rests.map((r) => ({ cat: r.cat, variant: r.variant, total: r.ops.total })),
  });
  fs.writeFileSync(path.join(__dirname, '..', 'canvas-op-counts.json'), JSON.stringify(result, null, 2));
  console.log('NATIVE', JSON.stringify(compact(native.data), null, 1));
  console.log('FALLBACK', JSON.stringify(compact(fallback.data), null, 1));
  server.close();
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
