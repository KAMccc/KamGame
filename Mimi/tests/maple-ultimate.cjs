// Mainline 10+ ultimate: the full-screen attack owns the screen. In the
// browser Canvas path the battle HUD must not draw or accept taps while k=4 is
// playing, and must come back once the attack settles.
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
  const shots = process.argv.includes('--shots');
  if (shots) fs.mkdirSync('preview/ultimate', { recursive: true });
  const shot = async (name) => {
    if (!shots) return;
    await p.evaluate(() => render());
    await p.screenshot({ path: 'preview/ultimate/' + name + '.png' });
  };
  const screenPoint = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const g = mimi.inspect().layout;
        const r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + g.x0 + x * g.u, r.top + g.y0 + y * g.u];
      },
      [x, y]
    );
  const tap = async (x, y) => {
    await p.touchscreen.tap(...(await screenPoint(x, y)));
    await p.evaluate(() => render());
  };

  const started = await p.evaluate(() => {
    const st = mimi.inspect();
    const board = Array.from({ length: 81 }, (_, i) => 1 + (i % 3));
    for (let i = 0; i < 10; i++) board[i] = 0;
    st.s.b = board;
    mimi.debug.start(0);
    const ui = mimi.uiState();
    return {
      k: mimi.inspect().attack && mimi.inspect().attack.k,
      ultimate: ui.ultimate,
      paused: mimi.inspect().paused,
      sound: mimi.inspect().sound,
      stock: mimi.inspect().stock.slice(),
      tool: mimi.inspect().tool,
    };
  });
  assert.equal(started.k, 4, '10+ group starts the full-screen ultimate');
  assert.equal(started.ultimate, true, 'uiState flags the ultimate as covering the HUD');
  assert.equal(started.paused, false);
  await advance(600);
  assert.equal(await evaluate('mimi.uiState().ultimate'), true);
  await shot('browser-ultimate-600ms');

  // HUD regions must be inert while the full-screen ultimate is playing.
  await tap(31.5, 87); // pause button
  assert.equal(await evaluate('mimi.inspect().paused'), false, 'pause is inert under the ultimate');
  await tap(75.5, 87); // sound button
  assert.equal(await evaluate('mimi.inspect().sound'), started.sound, 'sound is inert under the ultimate');
  await tap(148.1, 771.5); // second tool slot
  const hiddenHud = await p.evaluate(() => ({
    stock: mimi.inspect().stock.slice(),
    tool: mimi.inspect().tool,
    paused: mimi.inspect().paused,
    sound: mimi.inspect().sound,
  }));
  assert.deepEqual(hiddenHud.stock, started.stock, 'tool stock is unchanged under the ultimate');
  assert.equal(hiddenHud.tool, started.tool, 'tool selection is inert under the ultimate');
  assert.equal(hiddenHud.paused, false);
  assert.equal(hiddenHud.sound, started.sound);

  let guard = 0;
  while ((await evaluate('!!mimi.inspect().attack')) && guard++ < 160) await advance(50);
  assert.equal(await evaluate('mimi.inspect().attack'), null, 'ultimate ends');
  assert.equal(await evaluate('mimi.uiState().ultimate'), false, 'ultimate flag clears');
  await shot('browser-after-ultimate');

  // The same HUD hit region works again once the ultimate has finished.
  await tap(31.5, 87);
  assert.equal(await evaluate('mimi.inspect().paused'), true, 'pause works again after the ultimate');
  await tap(31.5, 87);
  assert.equal(await evaluate('mimi.inspect().paused'), false, 'pause can be released');
  console.log('Ultimate HUD: full-screen k=4 hides HUD and input, restores afterwards OK');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
