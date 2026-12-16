const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');

// Launch options:
//   start: 'battle' (default) - the mainline #studio entry is walked through the
//           real launch page with a real touch, then startRun() opens battle for
//           the legacy battle regressions (same debug entry as before launch).
//   start: 'home'   - walk through the real launch page and stop on home.
//   start: 'launch' - leave the page on launch; the test drives the whole flow.
// Wave/archive/levels previews keep their original first screen.
module.exports = async (fn, preview = 'FourPaws.html', hash = 'studio', options = {}) => {
  const exe = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find((p) => p && fs.existsSync(p));
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e);
      console.error(e);
    });
    p.setDefaultTimeout(12000);
    const url = require('node:url').pathToFileURL(path.resolve('preview', preview)).href + '#' + hash;
    await p.addInitScript(() => {
      for (const name of [
        's',
        'attack',
        'active',
        'paused',
        'now',
        'auto',
        'rate',
        'over',
        'showing',
        'free',
      ])
        Object.defineProperty(window, name, {
          get: () => window.mimi.inspect()[name],
          set: (value) => {
            if (name === 'active') return window.mimi.debug.setActive(value);
            if (name === 'paused' && value !== window.mimi.inspect().paused) return window.mimi.key(' ');
            throw Error('Unexpected mutation ' + name);
          },
        });
      for (const name of ['clickAt', 'init', 'tick', 'render'])
        window[name] = (...args) => window.mimi[name](...args);
      for (const name of ['cx', 'cy', 'start']) window[name] = (...args) => window.mimi.debug[name](...args);
      window.options = () => window.mimi.inspect().options;
      window.ids = Array.from({ length: 81 }, (_, i) => i);
      Object.defineProperty(window, 'duo', { get: () => window.mimi.debug });
    });
    await p.goto(url);
    await p.waitForFunction(() => window.loaded);
    const start = options.start || 'battle';
    const initialMode = await p.evaluate(() => window.mimi.inspect?.().mode ?? window.mimi.mode?.());
    if (initialMode === 'launch') {
      if (start !== 'launch') {
        // Real touch on the visible wooden plate (visible plate = buttonHit).
        const pt = await p.evaluate(() => {
          const g = mimi.inspect().launchLayout,
            r = document.querySelector('canvas').getBoundingClientRect();
          return [
            r.left + g.x0 + (g.buttonHit.x + g.buttonHit.w / 2) * g.u,
            r.top + g.y0 + (g.buttonHit.y + g.buttonHit.h / 2) * g.u,
          ];
        });
        await p.touchscreen.tap(...pt);
        await p.waitForFunction(() => mimi.inspect().mode === 'home');
        // First-entry input shield; the home screen is only usable after it.
        await p.waitForTimeout(380);
        if (start === 'battle') await p.evaluate(() => window.mimi.startRun?.());
      }
    } else if (start === 'battle') {
      // Shipped game opens on the courtyard home (wave/archive/levels modes
      // keep their original entry); battle regressions opt in explicitly.
      await p.evaluate(() => window.mimi.startRun?.());
    }
    await fn(p, url);
    if (errors.length) throw errors[0];
  } finally {
    await browser.close();
  }
};
