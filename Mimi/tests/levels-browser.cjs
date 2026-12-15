const assert = require('node:assert/strict');
const routes = require('./level-routes.cjs');
const fs = require('node:fs');
const { compareBoards, comparePieces } = require('./level-readability.cjs');
require('./run.cjs')(async (p, url) => {
  const dir = 'preview/levels';
  fs.mkdirSync(dir, { recursive: true });
  const frame = async (ms = 0) =>
    p.evaluate((ms) => {
      while (ms > 0) {
        tick(Math.min(50, ms));
        ms -= 50;
      }
      render();
    }, ms);
  const shot = async (name) => {
    await frame();
    await p.screenshot({ path: dir + '/' + name + '.png' });
  };
  const tap = async (i, x, section, dy) => {
    const pt = await p.evaluate(
      ([i, x, section, dy]) => {
        const g = mimi.inspect().layout,
          r = document.querySelector('canvas').getBoundingClientRect();
        return i >= 0
          ? [r.x + (cx(i) * r.width) / 520, r.y + (cy(i) * r.height) / 1024]
          : [r.x + g.x0 + x * g.u, r.y + (g[section] + dy) * g.u];
      },
      [i, x, section, dy]
    );
    await p.touchscreen.tap(...pt);
  };
  const ui = (x, section = 'foot', dy = -24) => tap(-1, x, section, dy);
  const check = (expr) => p.evaluate(expr);
  for (let k = 0; k < 5; k++) {
    assert.equal(await check('s.round'), k + 1);
    await shot('stage-' + (k + 1));
    if (k === 4) await comparePieces(p, dir);
    const initial = await check('s.b');
    if (k === 0) {
      await ui(195, 'hud', 18);
      await shot('classic');
      await p.keyboard.press('v');
      await shot('focused');
      assert.deepEqual(await check('s.b'), initial);
      assert.equal(await check('s.turn'), 0);
      await ui(33, 'hud', 21);
      assert(await check('paused'));
      await tap(1);
      assert(!(await check('paused')));
      await tap(20);
      assert(!(await check('attack')));
      await tap(28);
      await frame(180);
      await shot('rabbit');
      await frame(3200);
      assert.equal(await check('s.hp'), 5);
      await ui(195);
      assert.deepEqual(await check('s.b'), initial);
    }
    if (k === 1 || k === 4) {
      const owl = k === 1 ? 52 : 80;
      await tap(owl);
      await shot('owl-' + k);
      assert.equal(await check('mimi.inspect().level.selected'), owl);
      await tap(owl);
      assert.equal(await check('mimi.inspect().level.selected'), -1);
      await tap(owl);
      await tap(0);
      assert.equal(await check('attack.k'), 4);
      await frame(260);
      await shot('stars-' + k);
      await frame(3000);
      await ui(195);
      assert.deepEqual(await check('s.b'), initial);
    }
    for (const [j, i] of routes[k].entries()) {
      await tap(i);
      assert(await check('!!attack'), 'stage ' + k + ' input ' + i);
      await frame(320);
      if (k === 2 && j === 3) await shot('drop');
      if (k === 4 && j === 8) {
        const untilHit = await check('attack.delay + attack.hits.at(-1).t - 320');
        await frame(untilHit);
        await shot('fish-hit');
      }
      await frame(2880);
      if (k === 0 && j === 3) {
        assert.equal(await check('s.hp'), 1);
        await shot('last-box');
      }
      if (k === 4 && j === 8) await shot('bonus');
    }
    assert(await check('mimi.inspect().won'));
    await shot('won-' + (k + 1));
    await ui(264, 'grid', 230);
  }
  assert.equal(await check('s.round'), 1);
  await ui(74);
  for (const i of routes[5]) {
    await tap(i);
    await frame(3200);
  }
  assert(await check('mimi.inspect().won && s.moves===0 && mimi.inspect().level.fishCount===0'));
  await ui(264, 'grid', 230);
  for (let i = 0; i < 8; i++) {
    await tap(await check('options().at(-1).i'));
    await frame(3200);
  }
  assert(await check('!!over'));
  await shot('lost');
  await ui(126, 'grid', 230);
  assert(await check('!over && s.moves===8'));
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [430, 932],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForFunction(
      () => mimi.inspect().layout.w === document.querySelector('canvas').getBoundingClientRect().width
    );
    await ui(74);
    assert.equal(await check('s.round'), 5);
    await tap(80);
    await shot('owl-' + width);
    assert.equal(await check('mimi.inspect().level.selected'), 80);
    await ui(316);
    assert.equal(await check('s.round'), 1);
  }
  await compareBoards(p, dir);
  await p.goto(url);
  await p.waitForFunction(() => window.loaded);
  await tap(28);
  await p.waitForFunction(() => window.mimi.inspect().s.hp === 5 && !window.mimi.currentAttack());
  console.log(
    'Five stages, six touch routes, both partners, pause/retry, win/loss, three resizes, realtime input passed.'
  );
}, 'GardenLevels.html');
