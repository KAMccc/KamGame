const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const code = buildSync({
  stdin: {
    contents:
      'export * from "./assets/scripts/Session"; export * from "./assets/scripts/Grid"; export * from "./assets/scripts/Board"; export * from "./assets/scripts/Perf";export * from "./assets/scripts/Catalog";',
    resolveDir: process.cwd(),
  },
  tsconfig: 'tsconfig.check.json',
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
}).outputFiles[0].text;
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const { createSession, AttackProfiler, marks, durations } = mod.exports;

test('20 skills settle each hit on its scheduled tick without any renderer', () => {
  const game = createSession();
  game.init();
  const board = JSON.stringify(game.state.s);
  for (let cat = 0; cat < 4; cat++)
    for (let k = 0; k < 5; k++) {
      game.clickAt(55, 980);
      game.clickAt(68 + 127 * cat, 878);
      game.clickAt(58 + 101 * k, 928);
      const { attack } = game.state;
      assert.equal(attack.cat, cat);
      assert.equal(attack.k, k);
      let t = 0;
      for (const [i, mark] of marks[cat][k].entries()) {
        const hp = game.state.s.hp;
        game.tick(mark - t - 1);
        assert.equal(game.state.s.hp, hp);
        game.tick(1);
        assert.equal(attack.hits[i].settledAt, mark);
        assert.equal(game.state.s.hp, hp - attack.hits[i].d);
        t = mark;
      }
      game.tick(durations[cat][k] - t);
      assert.equal(game.state.attack, null);
      game.clickAt(324, 995);
      assert.equal(JSON.stringify(game.state.s), board);
    }
});
test('pause freezes logic, resume preserves queue and deterministic refill', () => {
  function run(pause) {
    const game = createSession();
    game.init();
    game.start(4);
    game.tick(540);
    const attack = game.state.attack;
    game.start(0);
    assert.equal(game.state.attack, attack);
    game.clickAt(36, 442);
    assert.equal(game.state.queue, 0);
    if (pause) {
      game.clickAt(480, 47);
      game.tick(1500);
      assert.equal(game.state.now, 540);
      game.clickAt(260, 500);
    }
    game.tick(2600);
    return JSON.stringify(game.state);
  }
  assert.equal(run(false), run(true));
});
test('capture includes initial 85ms stall, survives >240 frames and delayed snapshots', () => {
  const game = createSession();
  game.init();
  game.preview(4);
  const move = game.state.attack;
  const profiler = new AttackProfiler();
  profiler.sample(move, move, 85, 1, 60, 10, 85);
  for (let i = 0; i < 300; i++) profiler.sample(move, move, 8, 0, 1, 1, 8);
  game.tick(3000);
  profiler.sample(move, null, 17, 0, 1, 1, 17);
  for (let i = 0; i < 500; i++) profiler.sample(null, null, 17, 0, 1, 1, 17);
  const { perf } = profiler.last;
  assert.equal(perf.frames, 302);
  assert.equal(perf.maxFrameMs, 85);
  assert.equal(perf.jankFrames, 1);
  profiler.reset();
  assert.equal(profiler.last, undefined);
});

test('font preflight rejects new glyphs outside the verified subset', () => {
  const { verify, collect } = require('../tools/font-coverage.cjs');
  const scanned = collect();
  verify(scanned);
  scanned.unionForSubset.chars += '龘';
  assert.throws(() => verify(scanned), /Missing Canvas glyphs/);
});

test('baked garden atlas labels are included in the verified font subset', () => {
  const { collect, bakedGardenText } = require('../tools/font-coverage.cjs');
  const data = collect();
  const labels = bakedGardenText();
  for (const label of ['重新打乱', '猫爪锤', '消一行', '消一列', '胜利', '下一波']) {
    assert.ok(labels.includes(label), 'missing baked garden text ' + label);
    for (const c of label) assert.ok(data.unionForSubset.chars.includes(c), 'missing font char ' + c + ' from ' + label);
  }
});

test('9x9 edges, row seams, components and refill origins', () => {
  const { ids, group, pickCell, cx, cy, drop, options } = mod.exports;
  assert.equal(ids.length, 81);
  for (const i of ids) assert.equal(pickCell(cx(i), cy(i)), i);
  for (const [x, y] of [
    [7, 414],
    [8, 413],
    [512, 442],
    [36, 918],
  ])
    assert.equal(pickCell(x, y), -1);
  assert.equal(pickCell(8, 414), 0);
  assert.equal(pickCell(511.99, 917.99), 80);
  const s = { b: ids.slice(), seed: 56 };
  s.b[9] = s.b[17] = s.b[8];
  assert.deepEqual(group(s.b, 8), [8, 17]);
  assert.deepEqual(group(s.b, 9), [9]);
  assert.deepEqual(options(s), [{ i: 8, g: [8, 17] }]);
  const from = drop(s, [71, 80, 72]);
  assert.equal(from[80], 62);
  assert.equal(s.b[80], 62);
  assert.equal(from[72], 63);
  assert.equal(from[8], -10);
  assert.equal(from[17], -1);
  assert.equal(from[0], -9);
  assert.equal(from[79], 79);
});

test('hammer clears the 3x3 around its target and clips at board edges', () => {
  const { toolCells } = mod.exports;
  assert.deepEqual(toolCells(1, 40), [30, 31, 32, 39, 40, 41, 48, 49, 50]);
  assert.deepEqual(toolCells(1, 0), [0, 1, 9, 10]);
  assert.deepEqual(toolCells(1, 4), [3, 4, 5, 12, 13, 14]);
  assert.deepEqual(toolCells(1, 80), [70, 71, 79, 80]);
  assert.deepEqual(toolCells(2, 40), [36, 37, 38, 39, 40, 41, 42, 43, 44]);
  assert.deepEqual(toolCells(3, 40), [4, 13, 22, 31, 40, 49, 58, 67, 76]);
  assert.deepEqual(toolCells(1, -1), []);
});
