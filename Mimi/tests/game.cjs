const assert = require('assert/strict');
require('./run.cjs')(async (p, url) => {
  const evaluate = (expr) => p.evaluate(expr);
  const tap = async (x, y) => {
    let b = await p.locator('canvas').boundingBox();
    await p.touchscreen.tap(b.x + (x * b.width) / 520, b.y + (y * b.height) / 1024);
  };
  const step = (ms) => evaluate('tick(' + ms + ');render()');
  const g = await evaluate('mimi.inspect().layout');
  const hud = (x, y) => tap(g.x + x * g.sx, y * g.sy);
  const victoryClick = async (which) => {
    const b = await p.evaluate((which) => {
      const v = mimi.inspect().victory;
      if (!v) throw Error('victory dialog is hidden');
      return v.buttons[which];
    }, which);
    await hud(b.x + b.w / 2, b.y + b.h / 2);
  };
  const legacy = (x, y) => tap(g.preview.x + x * g.preview.sx, g.preview.y + y * g.preview.sy);
  const input = async (i) => {
    const [x, y, live] = await p.evaluate((i) => [cx(i), cy(i), free], i);
    return live ? tap(x, y) : legacy(x, y);
  };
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
  const use = (i) => hud(54 + 94 * i, g.tools + 30);
  const faces = () => evaluate('s.b.slice().sort().join("")');
  const before = await faces();
  for (let j = 0; j < 3; j++) {
    await use(0);
    assert.equal(await faces(), before);
    assert(await evaluate('options(s).length>0'));
    await step(350);
  }
  const empty = await evaluate('JSON.stringify(s)');
  await use(0);
  assert.equal(await evaluate('JSON.stringify(s)'), empty);
  await use(1);
  await use(1);
  assert.equal(await evaluate('mimi.inspect().tool'), -1);
  await use(1);
  await evaluate('mimi.press(cx(0),cy(0));mimi.aim(cx(80),cy(80));render();mimi.cancelAim()');
  assert.deepEqual(await evaluate('[mimi.inspect().target,mimi.inspect().stock[1],attack]'), [-1, 3, null]);
  await input(80);
  assert.deepEqual(await evaluate('attack.g'), [70, 71, 79, 80]);
  await step(90);
  await step(3000);
  await use(2);
  await input(40);
  assert.deepEqual(await evaluate('attack.g'), [36, 37, 38, 39, 40, 41, 42, 43, 44]);
  await step(3100);
  await use(3);
  await input(0);
  assert.deepEqual(await evaluate('attack.g'), [0, 9, 18, 27, 36, 45, 54, 63, 72]);
  await step(3100);
  assert.deepEqual(await evaluate('[s.hp,mimi.inspect().stock]'), [20, [0, 2, 1, 1]]);
  await use(2);
  await input(80);
  await step(3100);
  await use(3);
  await input(80);
  await step(3100);
  assert.deepEqual(
    await evaluate('[s.hp,mimi.inspect().won,mimi.inspect().flowers.filter(v=>v>=0).length]'),
    [0, true, 10]
  );
  await input(40);
  await use(1);
  assert(await evaluate('mimi.inspect().won&&!attack&&mimi.inspect().tool===-1'));
  await step(1000);
  await victoryClick('next');
  assert.deepEqual(await evaluate('[s.round,s.hp,mimi.inspect().stock,mimi.inspect().won]'), [
    2,
    60,
    [3, 3, 2, 2],
    false,
  ]);
  console.log('Garden tools, cancellation, full bloom and next wave OK');
  await evaluate('init();render()');
  const saved = await evaluate('JSON.stringify(s)');
  await p.keyboard.press('p');
  assert(await evaluate('showing'));
  await step(1800);
  for (let id = 0; id < 4; id++) {
    await legacy(69 + id * 127, 878);
    for (let k = 0; k < 5; k++) {
      await legacy(58 + 101 * k, 928);
      assert.deepEqual(await evaluate('[active,attack.k,attack.g.length]'), [id, k, [3, 5, 7, 9, 12][k]]);
      await evaluate('for(let j=0;j<61;j++){tick(42);render()}');
      assert(await evaluate('!attack'));
    }
  }
  await legacy(190, 990);
  assert(await evaluate('rate===.5'));
  await legacy(66, 990);
  await step(100);
  assert(await evaluate('auto&&attack.k===0'));
  await legacy(320, 990);
  assert.equal(await evaluate('JSON.stringify(s)'), saved);
  assert(await evaluate('!showing&&rate===1&&active===2'));
  await hud(34, g.hud + 21);
  assert(await evaluate('paused'));
  await tap(440, 547);
  assert(await evaluate('!paused'));
  await hud(54, g.tools + 30);
  assert.notEqual(await evaluate('JSON.stringify(s)'), saved);
  await p.keyboard.press('c');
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
        if (mimi.inspect().won) {
          tick(900);
          const g = mimi.inspect().layout,
            b = mimi.inspect().victory.buttons.next;
          clickAt(g.x + (b.x + b.w / 2) * g.sx, (b.y + b.h / 2) * g.sy);
          if (mimi.inspect().won) throw Error('next wave');
        }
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
  await p.goto(url.replace('#wave-studio', '#wave'));
  await p.waitForFunction(() => window.loaded);
  await p.evaluate(() => window.mimi.startRun?.());
  await input(0);
  await p.waitForFunction(() => !attack && s.hp === 40);
  await input(2);
  await p.waitForFunction(() => !attack && s.hp === 20);
  console.log('real-time touch opener at 360x640 OK');
}, 'FourPaws.html', 'wave-studio');
