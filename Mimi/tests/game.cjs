const assert = require('assert/strict');
require('./run.cjs')(async (p, url) => {
  const evaluate = (expr) => p.evaluate(expr);
  const tap = async (x, y) => {
    let b = await p.locator('canvas').boundingBox();
    await p.touchscreen.tap(b.x + (x * b.width) / 520, b.y + (y * b.height) / 1024);
  };
  const step = (ms) => evaluate('tick(' + ms + ');render()');
  const input = async (i) => tap(36 + (i % 9) * 56, 442 + Math.floor(i / 9) * 56);
  console.log(
    await p.evaluate(() => {
      let count = 0;
      for (let cat = 0; cat < 4; cat++)
        for (let n = 2; n <= 81; n++) {
          init();
          active = (cat + 1) % 4;
          s.b = ids.map((i) => (i < n ? cat : (cat + 1) % 4));
          s.max = s.hp = 200;
          start(0);
          let a = attack;
          render();
          if (
            !a ||
            a.g.length !== n ||
            a.k !== Math.min(4, Math.floor(n / 2) - 1) ||
            a.delay !== 288 ||
            active !== cat
          )
            throw Error('tier');
          tick(134);
          render();
          for (const h of a.hits) {
            let hp = s.hp;
            tick(h.t + a.delay - 1 - (now - a.t));
            if (hp !== s.hp) throw Error('early damage');
            tick(1);
            render();
            if (hp - h.d !== s.hp) throw Error('sync');
          }
          tick(2800);
          render();
          if (attack || active !== cat || s.hp !== 200 - n * (n >= 5 ? 2 : 1)) throw Error('total');
          count++;
        }
      init();
      return count + ' switch/tier/damage checks';
    })
  );
  for (let i = 0; i < 81; i++) {
    await evaluate('init();s.b.fill(2)');
    await input(i);
    assert.equal(await evaluate('attack?.i'), i);
  }
  console.log('81 touchscreen targets OK');
  await evaluate('init();render()');
  for (const [i, cat, n] of [
    [0, 2, 10],
    [2, 3, 10],
    [4, 1, 8],
  ]) {
    await input(i);
    assert.deepEqual(await evaluate('[active,attack.g.length]'), [cat, n]);
    await step(3200);
  }
  console.log('opening touch OK');
  await evaluate('init();render()');
  const saved = await evaluate('JSON.stringify(s)');
  await tap(64, 987);
  assert(await evaluate('showing'));
  await step(1800);
  for (let id = 0; id < 4; id++) {
    await tap(69 + id * 127, 878);
    for (let k = 0; k < 5; k++) {
      await tap(58 + 101 * k, 928);
      assert.deepEqual(await evaluate('[active,attack.k,attack.g.length]'), [id, k, [3, 5, 7, 9, 12][k]]);
      await evaluate('for(let j=0;j<61;j++){tick(42);render()}');
      assert(await evaluate('!attack'));
    }
  }
  await tap(190, 990);
  assert(await evaluate('rate===.5'));
  await tap(66, 990);
  await step(100);
  assert(await evaluate('auto&&attack.k===0'));
  await tap(320, 990);
  assert.equal(await evaluate('JSON.stringify(s)'), saved);
  assert(await evaluate('!showing&&rate===1&&active===2'));
  await tap(480, 47);
  assert(await evaluate('paused'));
  await tap(440, 547);
  assert(await evaluate('!paused'));
  await tap(215, 985);
  assert.notEqual(await evaluate('JSON.stringify(s)'), saved);
  await tap(324, 985);
  assert(await evaluate('!free&&s.moves===6&&s.hp===24'));
  for (let i = 0; i < 6; i++) {
    const target = await evaluate('options(s)[0].i');
    await input(target);
    await step(3000);
    if (await evaluate('!!over')) break;
  }
  assert(await evaluate('!!over'));
  console.log('20 previews, pause, slow, autoplay, restore, shuffle, challenge', await evaluate('over'));
  console.log(
    await p.evaluate(() => {
      init(true);
      for (let i = 0; i < 500; i++) {
        let choice = options(s)[0];
        if (!choice) throw Error('dead');
        start(choice.i);
        tick(3200);
        if (attack || over || s.b.some((v) => v > 3 || v < 0)) throw Error('stuck');
      }
      return s.round + ' waves in 500 taps';
    })
  );
  await p.goto('about:blank');
  await p.setViewportSize({ width: 360, height: 640 });
  await p.goto(url);
  await p.waitForFunction(() => window.loaded);
  await input(0);
  await p.waitForFunction(() => !attack && s.hp === 40);
  await input(2);
  await p.waitForFunction(() => !attack && s.hp === 20);
  console.log('real-time touch opener at 360x640 OK');
});
