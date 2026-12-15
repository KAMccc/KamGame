const run = require('./inspect.cjs');
const fs = require('node:fs');
const assert = require('node:assert/strict');
run(async (p) => {
  const report = await p.evaluate(() => {
    const { game, setup, seek, marks, durations, poseAt, drawMonster, art } = lab;
    const check = (ok, msg) => {
      if (!ok) throw Error(msg);
    };
    let casts = 0,
      hits = 0,
      exits = 0,
      pixelChecks = 0;
    const screen = document.querySelector('#full');
    const pixels = () => screen.getContext('2d').getImageData(0, 0, screen.width, screen.height).data;
    // Render the same instant twice, once with the original Game.enemy and once with
    // the module. Only the target region in the battle band may change.
    function compare(kind, id, tier) {
      game().render();
      const a = pixels();
      art.monsterKind = null;
      game().render();
      const b = pixels();
      art.monsterKind = kind;
      let changed = 0,
        outside = 0,
        delta = 0;
      for (let y = 0; y < screen.height; y++)
        for (let x = 0; x < screen.width; x++) {
          const i = (y * screen.width + x) * 4;
          if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) continue;
          if (!(x > 500 && y > 80 && y < 695)) {
            outside++;
            for (let j = 0; j < 3; j++) delta = Math.max(delta, Math.abs(a[i + j] - b[i + j]));
          }
          changed++;
        }
      check(!outside, 'outside: ' + [kind, id, tier, outside, delta]);
      if (kind === 'parcel') check(changed > 10, 'missing parcel ' + id + ' ' + tier);
      pixelChecks++;
    }
    const state = () => game().inspect();
    const summary = () => {
      const { s, attack, now, won, flowers } = state();
      return JSON.stringify([s, attack, now, won, flowers]);
    };
    for (let id = 0; id < 4; id++)
      for (let tier = 0; tier < 5; tier++) {
        const duration = durations[id][tier],
          times = marks[id][tier];
        const original = [];
        for (const kind of [null, 'gray', 'parcel']) {
          setup(kind, 'hit', id, tier, 390, 60, true);
          check(state().attack.k === tier && state().active === id, 'fixture');
          let before = 60;
          for (const [j, t] of times.entries()) {
            seek(t - 1);
            check(state().s.hp === before && !state().attack.hits[j].done, 'early ' + t);
            seek(t);
            const h = state().attack.hits[j];
            check(h.done && h.settledAt === t && state().s.hp === before - h.d, 'settlement ' + t);
            before = state().s.hp;
            if (!kind) original.push(summary());
            else {
              check(original[j] === summary(), 'simulation changed ' + id + ' ' + tier);
              const s = summary();
              game().render();
              check(s === summary(), 'render wrote to session');
              hits++;
            }
            seek(t + 79);
            if (kind && j === times.length - 1) compare(kind, id, tier);
          }
          seek(duration);
          check(!state().attack && !state().won, 'duration');
          if (!kind) original.push(summary());
          else {
            check(original.at(-1) === summary(), 'end state');
            casts++;
          }
        }
        for (const kind of ['gray', 'parcel']) {
          setup(kind, 'exit', id, tier, 320, 1);
          seek(times[0]);
          const last = times.at(-1);
          if (times.length > 1) check(!poseAt(state(), times[0], duration).end, 'early exit');
          const release = last + (id === 3 && tier === 4 ? 248 : 0);
          seek(release + 180);
          check(poseAt(state(), release + 180, duration).end > 0, 'missing exit');
          seek(duration - 1);
          check(!poseAt(state(), duration - 1, duration).visible, 'late exit');
          seek(duration);
          check(state().won && !state().attack, 'victory');
          exits++;
        }
      }
    const cv = document.createElement('canvas');
    cv.width = 520;
    cv.height = 400;
    const c = cv.getContext('2d', { willReadFrequently: true });
    const alpha = () => c.getImageData(0, 0, 520, 400).data.some((v, i) => i % 4 === 3 && v);
    const poses = [];
    for (const kind of ['gray', 'parcel']) {
      setup(kind, 'hit', 3, 4, 320, 60, true);
      for (const t of [1549, 1550, 1674, 1797, 1798, 1900]) {
        seek(t);
        const held = t >= 1550 && t < 1798;
        c.clearRect(0, 0, 520, 400);
        drawMonster(c, art.monsters, kind, state(), t, 2450);
        check(alpha() !== held, 'ground double ' + t);
        const pt = poseAt(state(), t, 2450);
        check(pt.held === held, 'wrong embrace window');
        if (t === 1798) check(pt.age === 0 && pt.x === 410, 'release pose');
        poses.push([kind, t, held ? 'held' : 'ground']);
      }
    }
    const compact = [];
    for (const width of [320, 360, 390])
      for (const kind of ['gray', 'parcel']) {
        setup(kind, 'idle', 3, 0, width, 60, true);
        const g = state().layout;
        const scale = g.u * g.battleScale * 1.17;
        const x = g.x0 + g.u * (g.battleLeft + 410 * g.battleScale);
        const y = g.ground * g.u;
        check(
          scale * 120 > 58 &&
            x + 74 * scale < width &&
            y - 140 * scale > 0 &&
            y + 10 * scale < g.grid * g.u,
          'layout ' + width
        );
        compact.push({ width, kind, x, y, size: 120 * scale });
      }
    return { casts, hits, exits, pixelChecks, poses, compact };
  });
  assert.equal(report.casts, 40);
  assert.equal(report.hits, 76);
  assert.equal(report.exits, 40);
  fs.writeFileSync('preview/results.json', JSON.stringify(report, null, 2));
  console.log(report);
  await p.click('#hug');
  assert.equal(await p.inputValue('#seek'), '1674');
  await p.selectOption('#size', '320');
  assert.equal(await p.inputValue('#seek'), '1674');
  await p.click('#view');
  await p.locator('#full').screenshot({ path: 'preview/short-hug.png' });
  await p.click('#idle');
  await p.click('#play');
  await p.locator('#full').screenshot({ path: 'preview/short-idle.png' });
  await p.click('#gray');
  await p.click('#hug');
  await p.click('#next');
  assert.equal(await p.inputValue('#seek'), '1550');
  await p.evaluate(() => {
    lab.setNativePath2D(false);
    for (const k of ['gray', 'parcel']) {
      lab.setup(k, 'exit', 3, 4, 320, 60, true);
      for (const t of [1550, 1674, 1798, 2010, 2160]) lab.seek(t);
    }
  });
  console.log('Studio controls, short screen and fallback path OK');
});
