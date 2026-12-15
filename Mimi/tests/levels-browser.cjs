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
  const winButton = async (which) => {
    const pt = await p.evaluate(
      (which) => {
        const v = mimi.inspect().victory,
          g = mimi.inspect().layout,
          r = document.querySelector('canvas').getBoundingClientRect();
        if (!v) throw Error('victory dialog is hidden');
        const b = v.buttons[which];
        return [
          r.x + g.x0 + (b.x + b.w / 2) * g.u,
          r.y + (b.y + b.h / 2) * g.u,
        ];
      },
      which
    );
    await p.touchscreen.tap(...pt);
  };
  for (let k = 0; k < 20; k++) {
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
      const moves = await check('s.moves');
      await tap(owl);
      assert(await check('!!attack'), 'owl should fire on the first tap');
      const cat = await check('attack.cat');
      assert(
        [0, 1, 2, 3].includes(cat) && initial.includes(cat),
        'owl should choose a face present on the board'
      );
      assert.deepEqual(
        await check('attack.g'),
        initial.flatMap((v, i) => (v === cat ? [i] : []))
      );
      assert.equal(await check('s.moves'), moves - 1);
      assert.equal(await check('mimi.inspect().level.used'), owl);
      assert.equal(await check("'selected' in mimi.inspect().level"), false);
      await frame(260);
      await shot('owl-' + k);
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
    const victory = await check('mimi.inspect().victory');
    assert.equal(victory.content.title, '关卡胜利');
    assert.equal(victory.content.heading, '第 ' + (k + 1) + ' 关');
    assert.equal(victory.content.next, k === 19 ? '再玩一次' : '下一关');
    if (k === 0) {
      assert.equal(victory.content.rows[0].label, '拆除纸箱');
      assert.equal(victory.content.rows[0].value, '7 / 7');
      assert.equal(victory.content.rows[1].label, '剩余步数');
    }
    await frame(1000);
    await shot('won-' + (k + 1));
    await winButton('next');
    if (k === 19) {
      assert.equal(await check('s.round'), 20);
      assert(!(await check('mimi.inspect().won')));
      await frame(100);
      await ui(316);
    } else {
      assert.equal(await check('s.round'), k + 2);
    }
  }
  assert.equal(await check('s.round'), 1);

  // Losing on the first level, then retrying from the result dialog.
  // Use one remaining move so the loss state is exercised without relying on
  // a long random playthrough now that the mainline levels are deliberately generous.
  await p.evaluate(() => {
    window.mimi.inspect().s.moves = 1;
  });
  await tap(await check('options().at(-1).i'));
  await frame(3200);
  assert(await check('!!over'));
  await shot('lost');
  await ui(126, 'grid', 230);
  assert(await check('!over && s.moves===15'));

  // Free switching: from level 1 back to level 5 through the bottom next button.
  for (let step = 0; step < 4; step++) await ui(316);
  assert.equal(await check('s.round'), 5);
  for (const i of routes.l5NoFish) {
    await tap(i);
    await frame(3200);
  }
  assert(await check('mimi.inspect().won && s.moves===9 && mimi.inspect().level.fishCount===0'));
  await frame(1000);
  await winButton('next');
  assert.equal(await check('s.round'), 6);

  // Three viewports: previous to level 5, fire its owl, then next back to level 6.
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
    assert(await check('!!attack'));
    await frame(260);
    await shot('owl-' + width);
    await frame(2900);
    await ui(316);
    assert.equal(await check('s.round'), 6);
  }
  await compareBoards(p, dir);
  await p.goto(url.replace(/#.*$/, ''));
  await p.waitForFunction(() => window.loaded);
  await tap(28);
  await p.waitForFunction(() => window.mimi.inspect().s.hp === 5 && !window.mimi.currentAttack());
  console.log(
    'Twenty stages, twenty touch routes, random owl, both partners, free switching, pause/retry, win/loss, three resizes, realtime input passed.'
  );
}, 'GardenLevels.html');
