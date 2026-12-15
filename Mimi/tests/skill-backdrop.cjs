// Regression: skill backdrops must cover the full upper screen in the garden
// layout, not stop at the old battle window. This covers the Siamese 2nd tier
// blue veil (k=1) and every cat's 3rd/4th-tier backdrops (k=2/3). The board,
// garland and HUD still draw on top afterwards.
const assert = require('node:assert/strict');
require('./run.cjs')(async (p) => {
  const advance = (ms) =>
    p.evaluate((ms) => {
      for (let left = ms; left > 0; left -= 25) mimi.tick(Math.min(25, left));
      mimi.render();
    }, ms);
  const idle = () =>
    p.evaluate(() => {
      for (let i = 0; i < 140; i++) {
        mimi.tick(25);
        if (!mimi.inspect().attack) break;
      }
      mimi.render();
    });
  const points = [
    [3, 3],
    [195, 3],
    [387, 3],
    [3, 40],
    [387, 40],
  ];
  const sample = () =>
    p.evaluate((points) => {
      mimi.render();
      const canvas = document.querySelector('canvas');
      const g = mimi.inspect().layout;
      const ctx = canvas.getContext('2d');
      return points.map(([x, y]) => {
        const d = ctx.getImageData(
          Math.round((x * canvas.width) / g.w),
          Math.round((y * canvas.height) / g.h),
          1,
          1
        ).data;
        return [d[0], d[1], d[2]];
      });
    }, points);
  const delta = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  await p.evaluate(() => {
    mimi.init(true);
    mimi.render();
  });
  await advance(120);
  const base = await sample();
  for (let cat = 0; cat < 4; cat++) {
    const tiers = [
      [2, 7, 620],
      [3, 9, 780],
    ];
    if (cat === 1) tiers.unshift([1, 5, 620]);
    for (const [k, n, ms] of tiers) {
      const attack = await p.evaluate(
        ([cat, n]) => {
          mimi.init(true);
          const st = mimi.inspect();
          const b = Array(81).fill((cat + 1) % 4);
          for (let i = 0; i < n; i++) b[i] = cat;
          st.s.b = b;
          mimi.debug.start(0);
          mimi.render();
          const a = mimi.currentAttack();
          return a ? { k: a.k, cat: a.cat, n: a.g.length } : null;
        },
        [cat, n]
      );
      assert.deepEqual(attack, { k, cat, n }, `expected cat ${cat} k=${k}`);
      await advance(ms);
      const current = await sample();
      for (let i = 0; i < points.length; i++)
        assert.ok(
          delta(base[i], current[i]) > 40,
          `cat ${cat} k=${k} did not cover point ${points[i].join(',')}: ${base[i]} -> ${current[i]}`
        );
      await idle();
    }
  }
  console.log('Skill backdrops cover full width and top for all cats k=2/3 and Siamese k=1 OK');
}, 'FourPaws.html', 'wave-studio');
