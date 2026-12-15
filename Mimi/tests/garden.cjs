// Screenshot the actual game and drive the same pointer path as a player.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./run.cjs')(async (p) => {
  const save = process.argv.includes('--shots');
  if (save) fs.mkdirSync('preview/garden', { recursive: true });
  const capture = async (name) => {
    if (!save) return;
    await p.evaluate(() => mimi.render());
    await p.screenshot({ path: 'preview/garden/' + name + '.png' });
  };
  const advance = async (ms) =>
    p.evaluate((ms) => {
      for (let left = ms; left > 0; left -= 40) mimi.tick(Math.min(40, left));
      mimi.render();
    }, ms);
  const grid = async (i) =>
    p.evaluate((i) => {
      const r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + (cx(i) * r.width) / 520, r.top + (cy(i) * r.height) / 1024];
    }, i);
  const ui = async (x, section, offset) =>
    p.evaluate(
      ([x, key, offset]) => {
        const g = mimi.inspect().layout;
        const r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + g.x0 + x * g.u, r.top + (g[key] + offset) * g.u];
      },
      [x, section, offset]
    );
  await capture('start');
  for (const i of [0, 2]) {
    await p.touchscreen.tap(...(await grid(i)));
    await advance(3100);
  }
  assert.equal(await p.evaluate(() => s.hp), 20);
  await capture('mid');
  await p.mouse.click(...(await ui(242, 'tools', 30)));
  await p.mouse.move(...(await grid(0)));
  await p.mouse.down();
  await p.mouse.move(...(await grid(40)));
  assert.equal(await p.evaluate(() => mimi.inspect().target), 40);
  await capture('aim');
  await p.mouse.up();
  assert.deepEqual(await p.evaluate(() => attack.g), [36, 37, 38, 39, 40, 41, 42, 43, 44]);
  await advance(3100);
  await p.touchscreen.tap(...(await ui(336, 'tools', 30)));
  await p.touchscreen.tap(...(await grid(8)));
  await advance(3100);
  assert(await p.evaluate(() => mimi.inspect().won));
  await capture('win');
  await p.touchscreen.tap(...(await ui(284, 'ground', -30)));
  assert.equal(await p.evaluate(() => s.round), 2);
  for (const [width, height] of [
    [360, 640],
    [412, 915],
    [320, 568],
    [430, 932],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction((w) => Math.abs(mimi.inspect().layout.w - w) < 1, width);
    await p.evaluate(() => {
      mimi.init(true);
      mimi.render();
    });
    await capture('start-' + width);
    await p.touchscreen.tap(...(await ui(148, 'tools', 30)));
    await p.touchscreen.tap(...(await grid(80)));
    assert.deepEqual(await p.evaluate(() => attack.g), [70, 71, 79, 80]);
    await advance(3000);
    assert.equal(await p.evaluate(() => s.hp), 56);
  }
  console.log('Garden: pointer drag, next wave and resize with bottom-right hammer OK');
});
