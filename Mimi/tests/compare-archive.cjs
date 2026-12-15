const { chromium } = require('playwright-core'),
  path = require('path'),
  { pathToFileURL } = require('url');
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--disable-accelerated-2d-canvas'],
  });
  try {
    for (const f of ['archive/Mimi-20261214/FourPaws/FourPaws.html', 'preview/FourPaws.html']) {
      const p = await browser.newPage({ viewport: { width: 390, height: 768 } });
      await p.addInitScript(() => {
        Math.random = () => 0.4;
      });
      await p.goto(pathToFileURL(path.resolve(f)).href + '#studio-archive');
      await p.waitForFunction(() => window.loaded);
      const result = await p.evaluate(async () => {
        const cv = document.querySelector('canvas'),
          c = cv.getContext('2d');
        // Compare the battle, HUD, and bottom actions. Exclude the grid; its new scale also changes resampling of the two shared atlas icons.
        const shot = async (preview = false) => {
          const pixels = c.getImageData(0, 0, cv.width, cv.height).data;
          const stride = cv.width * 4,
            scale = cv.height / 1024;
          pixels.fill(
            0,
            stride * Math.floor((preview ? 396 : 398) * scale),
            stride * Math.ceil((preview ? 852 : 938) * scale)
          );
          if (preview) {
            for (const x of [270, 397]) {
              for (let y = 861 * scale; y < 895 * scale; y++) {
                pixels.fill(0, y * stride + x * scale * 4, y * stride + (x + 34) * scale * 4);
              }
            }
          }
          return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', pixels.buffer)))
            .slice(0, 8)
            .join('-');
        };
        const data = [await shot()];
        const game = window.mimi || {
          init,
          debug: {
            preview,
            setActive: (id) => {
              active = id;
              duo.rests.reset();
            },
          },
          tick,
          render,
          clickAt,
        };
        for (let cat = 0; cat < 4; cat++) {
          game.init();
          game.debug.setActive(cat);
          game.tick(230);
          game.render();
          data.push(await shot());
          game.tick(4500);
          game.tick(678);
          game.render();
          data.push(await shot());
          for (let k = 0; k < 5; k++) {
            game.init();
            game.clickAt(65, 985);
            game.clickAt(69 + cat * 127, 878);
            game.clickAt(58 + k * 101, 928);
            // At 230 ms particles still originate from different board positions. Sample the first skill just after they finish.
            game.tick([350, 500, 698, 810, 1390][k]);
            game.render();
            data.push(await shot(true));
          }
        }
        return data;
      });
      if (!global.orig) global.orig = result;
      else {
        const same = result.filter((v, i) => v === global.orig[i]);
        if (same.length !== result.length) process.exitCode = 1;
        console.log(
          'Matched',
          same.length,
          'of',
          result.length,
          'battle, HUD and action hashes; mismatches',
          result.map((v, i) => (v !== global.orig[i] ? i : null)).filter((v) => v !== null)
        );
      }
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
