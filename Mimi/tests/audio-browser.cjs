// Observe actual WebAudio buffers and output in Chrome. A fresh browser profile
// avoids writes to player settings, and #studio allows deterministic timing.
const assert = require('node:assert/strict');
const routes = require('./level-routes.cjs');
require('./run.cjs')(async (p, url) => {
  await p.addInitScript(() => {
    window.loops = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops.push(this.buffer.duration);
      return start.apply(this, args);
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...args) {
      if (to === this.context.destination && this instanceof GainNode) {
        if (!window.analyser) window.analyser = this.context.createAnalyser();
        connect.call(this, window.analyser);
      }
      return connect.call(this, to, ...args);
    };
    window.peak = () => {
      if (!window.analyser) return 0;
      const raw = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(raw);
      return Math.max(...raw.map(Math.abs));
    };
  });
  await p.goto(url);
  await p.reload();
  await p.waitForFunction(() => window.loaded);
  const status = () => p.evaluate(() => mimiAudio());
  const tap = async (x, y) => {
    const pt = await p.evaluate(
      ([x, y]) => {
        const h = mimi.inspect().homeLayout,
          r = document.querySelector('canvas').getBoundingClientRect();
        return [r.left + h.x0 + x * h.u, r.top + h.y0 + y * h.u];
      },
      [x, y]
    );
    await p.touchscreen.tap(...pt);
  };
  const launchStart = async () => {
    const pt = await p.evaluate(() => {
      const g = mimi.inspect().launchLayout,
        r = document.querySelector('canvas').getBoundingClientRect();
      return [r.left + g.x0 + (g.buttonHit.x + g.buttonHit.w / 2) * g.u, r.top + g.y0 + (g.buttonHit.y + g.buttonHit.h / 2) * g.u];
    });
    await p.touchscreen.tap(...pt);
    await p.evaluate(() => mimi.render());
    await p.waitForFunction(() => mimi.inspect().mode === 'home');
    await p.waitForTimeout(360);
  };
  const playRoute = async (index) =>
    p.evaluate((route) => {
      for (const cell of route) {
        mimi.debug.start(cell);
        for (let j = 0; j < 100 && mimi.currentAttack(); j++) mimi.tick(33);
      }
      return mimi.inspect().won;
    }, routes[index]);
  assert.equal((await status()).created, false);
  assert.equal((await status()).track, '');
  assert.equal(await p.evaluate(() => mimi.inspect().mode), 'launch');
  await launchStart();
  const homeAudio = await status();
  assert.equal(homeAudio.track, 'home');
  assert.notEqual(homeAudio.last, 'close');
  await tap(94, 445);
  assert.equal((await status()).track, 'home');
  await p.waitForFunction(() => peak() > 0.001);
  await p.waitForTimeout(950);
  assert(await p.evaluate(() => peak() > 0.0001));
  await tap(287, 465);
  assert.equal((await status()).last, 'doll');
  const n = (await status()).plays;
  await tap(287, 465);
  assert.equal((await status()).plays, n);
  await tap(358.5, 80.5);
  await p.waitForTimeout(150);
  assert.equal((await status()).muted, true);
  assert.equal(await p.evaluate(() => peak()), 0);
  await p.reload();
  await p.waitForFunction(() => window.loaded);
  assert.equal((await status()).track, '');
  assert.equal(await p.evaluate(() => mimi.inspect().mode), 'launch');
  await launchStart();
  const beforeEmpty = await status();
  await tap(58, 81);
  await tap(355.5, 142.4);
  assert.equal((await status()).plays, beforeEmpty.plays);
  assert.equal(await p.evaluate(() => mimi.inspect().home.toast), null);
  assert.equal(await p.evaluate(() => mimi.inspect().home.selector), false);
  await tap(358.5, 80.5);
  assert.equal((await status()).last, 'muteoff');
  await tap(195, 754);
  assert.equal((await status()).last, 'open');
  await tap(133, 194);
  assert.equal((await status()).last, 'deny');
  await tap(195, 580);
  assert.equal((await status()).last, 'close');
  await tap(195, 625);
  assert.equal((await status()).track, 'play');
  assert.equal((await status()).last, 'start');
  assert(await playRoute(0));
  assert.equal((await status()).last, 'win');
  assert.equal((await status()).mix, 'result');
  await p.evaluate(() => mimi.tick(2020));
  assert.equal((await status()).last, 'unlock');
  await p.evaluate(() => mimi.tick(1980));
  assert.equal((await status()).mix, 'normal');
  assert.equal(await p.evaluate(() => loops.length), 2);
  for (let i = 1; i < 20; i++) {
    const expected = await p.evaluate(() => (mimi.inspect().level.level.goal === 'damage' ? 'rush' : 'play'));
    assert.equal((await status()).track, expected);
    assert(await playRoute(i), 'level ' + (i + 1));
    assert.equal((await status()).last, i === 19 ? 'end' : 'win');
    await p.evaluate(() => mimi.tick(4000));
  }
  await p.evaluate(() => mimi.startRun());
  assert(await playRoute(19));
  assert.equal((await status()).last, 'win');
  await p.evaluate(() => mimi.showHome());
  assert.equal((await status()).track, 'home');
  const end = await status();
  assert.deepEqual(end.failed, []);
  assert(end.attackSlices > 100);
  console.log(
    'WebAudio: measured nonzero output, mute silence/reload, home/level/rush, 20 routes, unlock and final replay passed',
    end
  );
});
