// The centered result dialog replaces the old plate in the free garden.
// Drive the real pointer path and settle it with the simulated clock.
const assert = require('node:assert/strict');
require('./run.cjs')(async (p) => {
  const evaluate = (expr) => p.evaluate(expr);
  const advance = (ms) =>
    p.evaluate((ms) => {
      while (ms > 0) {
        tick(Math.min(40, ms));
        ms -= 40;
      }
      render();
    }, ms);
  const screenPoint = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const g = mimi.inspect().layout,
          r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + g.x0 + x * g.u, r.top + y * g.u];
      },
      [x, y]
    );
  const victoryPoint = async (which) => {
    const b = await p.evaluate((which) => {
      const v = mimi.inspect().victory;
      if (!v) throw Error('victory dialog is hidden');
      return v.buttons[which];
    }, which);
    return screenPoint(b.x + b.w / 2, b.y + b.h / 2);
  };
  const victoryTap = async (which) => {
    await p.touchscreen.tap(...(await victoryPoint(which)));
  };
  const win = async () => {
    await p.evaluate(() => {
      init(true);
      s.hp = 1;
      start(options()[0].i);
      for (let n = 0; n < 200 && !mimi.inspect().won; n++) {
        tick(50);
        render();
      }
    });
    assert.equal(await evaluate('mimi.inspect().won'), true);
  };
  await p.evaluate(() => {
    window.__homeCount = 0;
    window.addEventListener('mimi-home', () => {
      window.__homeCount++;
    });
  });

  await win();
  let victory = await evaluate('mimi.inspect().victory');
  assert(victory, 'winning opens the centered result dialog');
  assert.equal(victory.ready, false);
  assert.equal(victory.content.title, '胜利');
  assert.equal(victory.content.heading, '第 1 波');
  assert.deepEqual(
    victory.content.rows.map((row) => [row.label, row.value]),
    [
      ['桃花盛开', '10 / 10'],
      ['累计伤害', '60 / 60'],
    ]
  );
  assert.equal(victory.content.next, '下一波');
  assert.equal(victory.content.cat, await evaluate('mimi.inspect().winnerCat'));
  assert.equal(victory.content.cat, await evaluate('mimi.inspect().active'));
  assert(victory.content.cat >= 0 && victory.content.cat <= 3);

  // Input before the dialog settles is ignored, including a tap where the
  // next-wave button will be.
  await victoryTap('next');
  assert.equal(await evaluate('mimi.inspect().won'), true);
  assert.equal(await evaluate('s.round'), 1);
  await advance(600);
  await victoryTap('next');
  assert.equal(await evaluate('mimi.inspect().won'), true);
  assert.equal(await evaluate('s.round'), 1);
  assert.equal((await evaluate('mimi.inspect().victory')).locked, false);
  await advance(400);
  victory = await evaluate('mimi.inspect().victory');
  assert.equal(victory.ready, true);

  // The card and the hero are not dismissal targets; the dialog stays put.
  await p.touchscreen.tap(...(await screenPoint(195, 253)));
  assert.equal(await evaluate('mimi.inspect().won'), true);
  assert.equal(await evaluate('mimi.inspect().victory.locked'), false);
  // Background controls stay blocked under the dialog.
  const g = await evaluate('mimi.inspect().layout');
  await p.touchscreen.tap(...(await screenPoint(54, g.tools + 30)));
  assert.equal(await evaluate('mimi.inspect().won'), true);
  assert.equal(await evaluate('mimi.inspect().tool'), -1);

  await victoryTap('next');
  assert.equal(await evaluate('s.round'), 2);
  assert.equal(await evaluate('s.hp'), 60);
  assert.equal(await evaluate('mimi.inspect().won'), false);

  // The return button calls the host hook once and then locks.
  await win();
  await advance(1000);
  await victoryTap('home');
  assert.equal(await evaluate('window.__homeCount'), 1);
  assert.equal(await evaluate('mimi.inspect().won'), true);
  assert.equal(await evaluate('mimi.inspect().victory.locked'), true);
  assert.equal(await evaluate('mimi.inspect().mode'), 'home');
  console.log('Centered victory dialog: timing, input lock, blank taps, next wave and home hook OK');
}, 'FourPaws.html', 'wave-studio');
