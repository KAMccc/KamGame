// Browser render benchmark: 1x (520x1024) vs 2x (1040x2048) drawing surface,
// measured on desktop Chrome (GPU) against the current assets/scripts snapshot
// bundled into bench.js. No texture upload is involved (browser path = Canvas 2D
// only). Read-only against assets; writes only docs/wechat/evidence/*.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..'); // E:\KamGame\Mimi
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

const PAGE_HELPERS = `
window.__st = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const sum = s.reduce((x, y) => x + y, 0);
  const at = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  return { n: s.length, mean: +(sum / s.length).toFixed(2), p50: +at(0.5).toFixed(2), p95: +at(0.95).toFixed(2), p99: +at(0.99).toFixed(2), max: +s[s.length - 1].toFixed(2) };
};
window.__loop = (g, frames) => {
  const tick = [], render = [];
  for (let i = 0; i < frames; i++) {
    let a = performance.now();
    g.tick(16.667);
    let b = performance.now();
    g.render();
    let c = performance.now();
    tick.push(b - a); render.push(c - b);
  }
  return { tick: window.__st(tick), render: window.__st(render), total: window.__st(tick.map((v, i) => v + render[i])) };
};
window.__setupIdle = (cat) => { const g = window.benchGame; g.init(); if (cat !== undefined) g.debug.setActive(cat); g.tick(3600); };
window.__setupShowing = () => { const g = window.benchGame; g.init(); g.clickAt(65, 985); g.tick(1500); };
// Select both the active and "selected" cat via the real UI hit regions:
// debug.setActive() only changes 'active', while prepare()/preview() use 'selected'.
window.__setupAttack = (cat, k) => {
  const g = window.benchGame;
  g.init();
  g.clickAt(65, 985);
  g.clickAt(69 + cat * 127, 878);
  g.clickAt(58 + k * 101, 928);
};
`;

module.exports = { PAGE_HELPERS };

async function main() {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const result = { generatedAt: new Date().toISOString(), environment: {}, scales: {} };
  try {
    for (const scale of [1, 2]) {
      const page = await browser.newPage({ viewport: { width: 520, height: 1024 } });
      page.setDefaultTimeout(180000);
      page.on('pageerror', (e) => console.error('[pageerror]', String(e).slice(0, 400)));
      await page.addInitScript(() => {
        Math.random = () => 0.4;
      });
      await page.goto(`http://127.0.0.1:${port}/docs/wechat/evidence/bench/bench.html?scale=${scale}`, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => window.benchReady || window.benchError, null, { timeout: 60000 });
      const err = await page.evaluate(() => window.benchError || null);
      if (err) throw new Error(err);
      const meta = await page.evaluate(() => window.benchMeta);
      result.environment = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl');
        let renderer = 'n/a';
        try {
          const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
          if (ext) renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        } catch {}
        return { userAgent: navigator.userAgent, webglRenderer: renderer, hardwareConcurrency: navigator.hardwareConcurrency };
      });
      await page.evaluate(PAGE_HELPERS);

      // Warm up JIT, image decode/upload and GPU paths before timing: run every
      // attack once plus an idle/rest span, untimed.
      const warmupMs = await page.evaluate(() => {
        const g = window.benchGame;
        const t0 = performance.now();
        for (let cat = 0; cat < 4; cat++) {
          for (let k = 0; k < 5; k++) {
            window.__setupAttack(cat, k);
            for (let i = 0; i < 220; i++) {
              g.tick(16.667); g.render();
              if (!g.inspect().attack) break;
            }
          }
        }
        g.init(true);
        for (let i = 0; i < 480; i++) { g.tick(16.667); g.render(); }
        for (let id = 0; id < 4; id++)
          for (let v = 0; v < 2; v++) {
            g.debug.paperFrame();
            g.debug.rests.paintIdle(id, v, g.debug.rests.lengths[id][v] * 0.5, 900);
          }
        return +(performance.now() - t0).toFixed(1);
      });

      // 1) Tight-loop Canvas 2D command recording cost (no readback, no upload).
      const timing = await page.evaluate(() => {
        const g = window.benchGame;
        const out = {};
        // idle (early, before 3.5s preview highlight) and per-active-cat (after 3.6s).
        window.__setupIdle(2);
        g.tick(-2600); // bring now back to ~1s after init; keeps preview off
        out['idle-early'] = window.__loop(g, 120);
        out['idle-preview-highlight'] = {};
        for (let cat = 0; cat < 4; cat++) {
          window.__setupIdle(cat);
          out['idle-preview-highlight']['cat' + cat] = window.__loop(g, 90);
        }
        window.__setupShowing();
        out['showing-idle'] = window.__loop(g, 90);

        // All 20 attacks: full attack window until it ends.
        out.attacks = [];
        for (let cat = 0; cat < 4; cat++) {
          for (let k = 0; k < 5; k++) {
            window.__setupAttack(cat, k);
            const tick = [], render = [];
            let peak = { frame: -1, render: -1, total: -1 };
            let frames = 0;
            for (let i = 0; i < 240; i++) {
              const a = performance.now();
              g.tick(16.667);
              const b = performance.now();
              g.render();
              const c = performance.now();
              tick.push(b - a);
              render.push(c - b);
              if (c - b > peak.render) peak = { frame: i, render: +(c - b).toFixed(2), total: +(c - a).toFixed(2), elapsedMs: +(16.667 * (i + 1)).toFixed(0) };
              frames++;
              if (!g.inspect().attack) break;
            }
            out.attacks.push({
              cat,
              k,
              frames,
              tick: window.__st(tick),
              render: window.__st(render),
              total: window.__st(tick.map((v, i) => v + render[i])),
              peakRender: peak,
            });
          }
        }

        // Idle rest painting (paperFrame + paintIdle, no grid/HUD): 4 cats x 2 variants x 7 phases.
        out.restPaint = [];
        for (let id = 0; id < 4; id++) {
          for (let v = 0; v < 2; v++) {
            const times = [];
            for (const f of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
              const a = performance.now();
              g.debug.paperFrame();
              g.debug.rests.paintIdle(id, v, g.debug.rests.lengths[id][v] * f, 900);
              const b = performance.now();
              times.push(b - a);
            }
            out.restPaint.push({ cat: id, variant: v, ...window.__st(times) });
          }
        }
        return out;
      });

      // 2) UI action / refill hitches (single synchronous call cost).
      const actions = await page.evaluate(() => {
        const g = window.benchGame;
        const time = (fn) => {
          const a = performance.now();
          fn();
          return performance.now() - a;
        };
        const out = {};
        const run = (name, setup, fn, reps = 30) => {
          const times = [];
          for (let i = 0; i < reps; i++) {
            setup && setup();
            times.push(time(fn));
          }
          out[name] = window.__st(times);
        };
        run('init-free', null, () => g.init(true));
        run('init-challenge(refill)', null, () => g.init(false), 30);
        run('swap-board(refill-first)', () => g.init(true), () => g.clickAt(215, 985), 30);
        run('enter-preview', () => g.init(true), () => g.clickAt(65, 985));
        run('return-to-board', () => { g.init(true); g.clickAt(65, 985); g.tick(1500); }, () => g.clickAt(324, 995));
        return out;
      });

      // 3) rAF frame pacing (real compositor cadence, idle / menu / four ultimates).
      const raf = await page.evaluate(async () => {
        const g = window.benchGame;
        const st = window.__st;
        function measure(setup, opts = {}) {
          return new Promise((resolve) => {
            setup();
            const intervals = [], js = [];
            let prev = 0, n = 0;
            function step(t) {
              if (prev) intervals.push(t - prev);
              prev = t;
              const a = performance.now();
              g.tick(16.667);
              g.render();
              const b = performance.now();
              js.push(b - a);
              n++;
              const done = opts.untilAttackEnd ? n >= 2 && !g.inspect().attack : n >= opts.frames;
              if (done || n >= 240) {
                resolve({
                  frames: n,
                  interval: st(intervals),
                  js: st(js),
                  longFramesOver25ms: intervals.filter((v) => v > 25).length,
                });
              } else requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
          });
        }
        const out = {};
        out.idle = await measure(() => window.__setupIdle(2), { frames: 120 });
        out.showing = await measure(() => window.__setupShowing(), { frames: 120 });
        for (let cat = 0; cat < 4; cat++) {
          out['ultimate-cat' + cat] = await measure(() => window.__setupAttack(cat, 4), { untilAttackEnd: true });
        }
        return out;
      });

      result.scales['x' + scale] = { meta, warmupMs, timing, actions, raf };
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  const outFile = path.resolve(__dirname, '..', 'browser-render-bench.json');
  fs.writeFileSync(outFile, JSON.stringify(result, null, 2));
  // Compact console summary.
  for (const [s, v] of Object.entries(result.scales)) {
    console.log('== scale', s, JSON.stringify(v.meta));
    console.log(' idle-early render', JSON.stringify(v.timing['idle-early'].render));
    console.log(' idle-highlight cat2 render', JSON.stringify(v.timing['idle-preview-highlight'].cat2.render));
    console.log(' showing-idle render', JSON.stringify(v.timing['showing-idle'].render));
    console.log(' ultimates:', v.timing.attacks.filter((a) => a.k === 4).map((a) => `cat${a.cat}: mean ${a.render.mean} p95 ${a.render.p95} max ${a.render.max} peak@${a.peakRender.elapsedMs}ms`).join(' | '));
    console.log(' actions:', Object.entries(v.actions).map(([k, x]) => `${k} mean ${x.mean} p95 ${x.p95} max ${x.max}`).join(' | '));
    console.log(' raf:', Object.entries(v.raf).map(([k, x]) => `${k} mean ${x.interval.mean} p95 ${x.interval.p95} max ${x.interval.max} long ${x.longFramesOver25ms}/${x.frames}`).join(' | '));
  }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
