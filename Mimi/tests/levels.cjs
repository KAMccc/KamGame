const assert = require('node:assert/strict');
const test = require('node:test');
const routes = require('./level-routes.cjs');
const { buildSync } = require('esbuild');
const mod = { exports: {} };
new Function(
  'module',
  'exports',
  buildSync({
    stdin: {
      contents: ['Levels', 'Board', 'Session', 'Grid']
        .map((name) => 'export * from "./assets/scripts/' + name + '"')
        .join(';'),
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
  }).outputFiles[0].text
)(mod, mod.exports);
const { LevelRun, levels, createSession, options, damage, cx, cy, piece, ids } = mod.exports;

function start(index) {
  const run = new LevelRun();
  run.index = index;
  const game = createSession({ garden: true, levels: run });
  game.init();
  const view = game.state,
    s = view.s;
  return { run, game, view, s, tap: (i) => game.clickAt(cx(i), cy(i)) };
}
routes.forEach((path, key) =>
  test('no partner clear, route ' + (key + 1), () => {
    const { run, game, view, s, tap } = start(Math.min(key, 4));
    let totalBonus = 0;
    for (const i of path) {
      const hp = s.hp;
      tap(i);
      const a = view.attack;
      assert.ok(a);
      assert.equal(run.used, -1);
      assert.equal(a.d, damage(a.g.length));
      assert.equal(s.hp, hp);
      const end = a.delay + a.hits.at(-1).t;
      game.tick(end - 1);
      if (run.level.goal !== 'damage') assert.equal(s.hp, hp);
      const prev = s.hp;
      game.tick(1);
      if (run.level.goal === 'damage') assert.equal(s.hp, Math.max(0, prev - a.hits.at(-1).d - run.bonus));
      totalBonus += run.bonus;
      game.tick(3000);
      assert.equal(s.b.length, 81);
      for (const j of run.level.rocks) assert.equal(piece(s.b[j]), 'rock');
    }
    assert.equal(s.moves, run.level.moves - path.length);
    assert.equal(totalBonus, key === 4 ? 30 : 0);
    assert.equal(view.won, true);
    assert.equal(view.over, '');
    if (key === 5) {
      assert.equal(s.moves, 0);
      assert.equal(run.fishCount, 0);
    }
  })
);
test('owl selection cancels, ignores rock and clears chosen face once', () => {
  const { s, tap, run, view, game } = start(3),
    before = s.b.slice();
  tap(52);
  tap(13);
  assert.equal(run.selected, 52);
  tap(52);
  assert.equal(run.selected, -1);
  assert.deepEqual(s.b, before);
  assert.equal(s.moves, 9);
  tap(52);
  tap(0);
  assert.deepEqual(
    view.attack.g,
    ids.filter((i) => before[i] === before[0])
  );
  assert.equal(view.attack.cat, before[0]);
  assert.equal(s.moves, 8);
  assert(!s.b.some((id) => piece(id) === 'owl'));
  game.tick(3100);
  assert.equal(run.selected, -1);
});
test('rabbit area covers diagonals and only its own nine cells', () => {
  const { s, tap, run, view } = start(0);
  tap(28);
  assert.deepEqual(run.opened, [20, 38]);
  assert.equal(s.moves, 7);
  assert.deepEqual(view.attack.g, [18, 19, 27, 29, 36, 37]);
  assert(!s.b.some((id) => piece(id) === 'rabbit'));
});
test('ice cracks in place, box is not tappable, rock splits fall', () => {
  const ice = start(1);
  ice.tap(37);
  ice.game.tick(3100);
  const old = ice.s.b.slice();
  ice.tap(1);
  assert(ice.run.cracked.length);
  for (const i of ice.run.cracked) {
    assert.equal(ice.s.b[i], old[i]);
    assert(!ice.run.ice.has(i));
  }
  const box = start(0);
  box.tap(20);
  assert(!box.view.attack);
  assert.equal(box.s.moves, 8);
  const rock = start(3),
    top = rock.s.b[4];
  rock.run.drop(rock.s, [76]);
  assert.equal(rock.s.b[4], top);
  assert(rock.run.spawned.has(76));
});
test('last turn loss clears the queue and reset reproduces board', () => {
  const { game, view, s, tap } = start(0),
    initial = s.b.slice();
  s.moves = 1;
  tap(32);
  game.tick(530);
  tap(39);
  assert.equal(view.queue, -1);
  game.tick(3200);
  assert(!view.won);
  assert(view.over);
  assert.equal(s.moves, 0);
  game.init();
  assert.deepEqual(view.s.b, initial);
  assert.equal(view.s.moves, 8);
});
test('a dead board offers a pair without spending moves or shifting special pieces', () => {
  const { run, s } = start(4);
  s.b = s.b.map((v, i) => v < 0 ? v : i % 4);
  const before = s.b.slice(), moves = s.moves;
  assert.equal(options(s).length, 0);
  run.ensurePlayable(s);
  assert(options(s).length);
  assert.equal(s.moves, moves);
  for (const i of ids) if (before[i] < 0) assert.equal(s.b[i], before[i]);
});
test('500 runs keep negative IDs unique, fixed obstacles and fish conserved', () => {
  let seed = 91;
  for (let round = 0; round < 500; round++) {
    const { game, view, s, run, tap } = start(round % levels.length);
    while (!view.won && !view.over) {
      const available = options(s);
      assert(available.length);
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      tap(available[seed % available.length].i);
      assert(view.attack);
      game.tick(3100);
      const fixed = s.b.filter((v) => v < 0);
      assert.equal(new Set(fixed).size, fixed.length);
      assert.equal(fixed.filter((v) => piece(v) === 'fish').length + run.fishCount, run.level.fish.length);
      assert.equal(fixed.filter((v) => piece(v) === 'box').length + run.boxCount, run.level.boxes.length);
      for (const i of run.level.rocks) assert.equal(piece(s.b[i]), 'rock');
      assert(s.moves >= 0);
    }
  }
});
