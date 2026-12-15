// Run from Mimi when the level-piece source changes. Only the small sheet goes into --levels.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const sources = ['source.png', 'wave-ice.png'].map(
  (name) => 'data:image/png;base64,' + fs.readFileSync('docs/ui/level-pieces/' + name, 'base64')
);
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  try {
    const page = await browser.newPage();
    const png = await page.evaluate(async (urls) => {
      const [original, revised] = await Promise.all(urls.map(async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      }));
      if (original.width !== 1536 || original.height !== 1024 || revised.width !== 1774 || revised.height !== 887)
        throw Error('Recheck source rectangles');
      const sheet = document.createElement('canvas');
      const size = 160;
      sheet.width = 3 * size;
      sheet.height = 2 * size;
      const c = sheet.getContext('2d');
      c.imageSmoothingQuality = 'high';
      // box, ice, fish, rabbit, owl, partner socket. Align by visible bounds, not grid centres.
      const cuts = [
        [original, 59, 33, 435, 416],
        [revised, 915, 42, 819, 815],
        [revised, 36, 5, 827, 853],
        [original, 63, 493, 423, 484],
        [original, 529, 501, 467, 466],
        [original, 1022, 497, 469, 468],
      ];
      for (const [i, [img, x, y, w, h]] of cuts.entries()) {
        const left = (i % 3) * size,
          top = Math.floor(i / 3) * size;
        const draw = () => c.drawImage(img, x, y, w, h, left + 2, top + 2, size - 4, size - 4);
        if (i === 1) {
          // Bake the approved frost into one overlay. The cat underneath can still change.
          c.save();
          c.globalAlpha = 0.41;
          draw();
          c.restore();
          // Clip in percentages of the artwork, excluding the two-pixel gutter.
          const layer = (path, opacity, rule) => {
            c.save();
            c.translate(left + 2, top + 2);
            c.scale((size - 4) / 100, (size - 4) / 100);
            c.clip(path, rule);
            c.resetTransform();
            c.globalAlpha = opacity;
            draw();
            c.restore();
          };
          const bevel = new Path2D('M33 14 H71 L87 28 V69 L72 86 H28 L14 72 V32 Z');
          bevel.rect(0, 0, 100, 100);
          layer(bevel, 1, 'evenodd');
          const snowflake = new Path2D();
          snowflake.arc(77, 72, 15.7, 0, Math.PI * 2);
          layer(snowflake, 0.62, 'nonzero');
        } else draw();
        const data = c.getImageData(left, top, size, size).data;
        const alpha = (u, v) => data[(v * size + u) * 4 + 3];
        for (let j = 0; j < size; j++) {
          if (alpha(1, j) || alpha(j, 1) || alpha(size - 2, j) || alpha(j, size - 2))
            throw Error('Atlas bleed ' + i);
        }
        if (i === 1) {
          if (alpha(80, 80) < 90 || alpha(80, 80) > 115 || alpha(80, 12) < 180 || alpha(122, 115) < 165)
            throw Error('Expected translucent frost, solid rim and visible snowflake');
        } else if (alpha(80, 80) < 180) throw Error('Empty piece ' + i);
      }
      return sheet.toDataURL();
    }, sources);
    assert(png.startsWith('data:image/png;base64,'));
    fs.writeFileSync('tools/level-pieces.png', Buffer.from(png.split(',')[1], 'base64'));
  } finally {
    await browser.close();
  }
})();
