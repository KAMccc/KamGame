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
const { LevelRun, levels, createSession, options, damage, cx, cy, piece, ids, randomUnit } = mod.exports;

function start(index) {
  const run = new LevelRun();
  run.index = index;
  const game = createSession({ garden: true, levels: run });
  game.init();
  const view = game.state,
    s = view.s;
  return { run, game, view, s, tap: (i) => game.clickAt(cx(i), cy(i)) };
}

test('20 levels; box goals never pair with the owl', () => {
  assert.equal(levels.length, 20);
  levels.forEach((level, i) => {
    if (level.goal !== 'boxes') return;
    assert.equal(level.owl, undefined, 'box level ' + (i + 1) + ' has an owl');
    assert.notEqual(level.rabbit, undefined, 'box level ' + (i + 1) + ' needs a rabbit');
  });
});

routes.forEach((path, index) =>
  test('tap route clears level ' + (index + 1), () => {
    const { game, view, s, tap } = start(index);
    assert.ok(levels[index].moves - path.length >= 8, 'level ' + (index + 1) + ' needs at least 8 spare moves');
    for (const i of path) {
      assert.notEqual(piece(s.b[i]), 'owl', 'level ' + (index + 1) + ' route should not depend on the owl');
      tap(i);
      assert.ok(view.attack, 'level ' + (index + 1) + ' input ' + i);
      game.tick(3100);
    }
    assert.equal(view.won, true, 'level ' + (index + 1));
    assert.equal(view.over, '');
    assert.equal(s.moves, levels[index].moves - path.length);
  })
);

// The original no-partner routes, plus the two level-5 endings, keep the
// per-step damage/bonus assertions from the five-level validation.
const basePaths = [...routes.slice(0, 5), routes.l5NoFish];
basePaths.forEach((path, key) =>
  test('no partner clear, base route ' + (key + 1), () => {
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
      assert.equal(s.moves, 9);
      assert.equal(run.fishCount, 0);
    }
  })
);

test('owl immediately picks a seeded random face and clears every cat of it', () => {
  const { s, tap, run, view, game } = start(3);
  const before = s.b.slice(),
    moves = s.moves;
  const present = [0, 1, 2, 3].filter((cat) => before.includes(cat));
  const probe = { seed: s.seed };
  const unit = randomUnit(probe);
  const expected = present[Math.floor(unit * present.length)];
  tap(52);
  assert.ok(view.attack);
  assert.equal(view.attack.cat, expected);
  assert.deepEqual(
    view.attack.g,
    ids.filter((i) => before[i] === expected)
  );
  assert.equal(run.used, 52);
  assert.equal(s.moves, moves - 1);
  assert.equal('selected' in run, false);
  game.tick(3100);
  assert(!s.b.some((id) => piece(id) === 'owl'));
});

test('rabbit area covers diagonals and only its own nine cells', () => {
  const { s, tap, run, view } = start(0);
  tap(28);
  assert.deepEqual(run.opened, [20, 38]);
  assert.equal(s.moves, 14);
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
  assert.equal(box.s.moves, 15);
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
  assert.equal(view.s.moves, 15);
});

test('a dead board offers a pair without spending moves or shifting special pieces', () => {
  const { run, s } = start(4);
  s.b = s.b.map((v, i) => (v < 0 ? v : i % 4));
  const before = s.b.slice(),
    moves = s.moves;
  assert.equal(options(s).length, 0);
  run.ensurePlayable(s);
  assert(options(s).length);
  assert.equal(s.moves, moves);
  for (const i of ids) if (before[i] < 0) assert.equal(s.b[i], before[i]);
});

test('level shuffle keeps fixed pieces and ice cells, and costs one move', () => {
  const { game, run, s } = start(0);
  const before = s.b.slice(),
    moves = s.moves,
    ice = Array.from(run.ice),
    specials = before.map((v, i) => (v < 0 ? i : -1)).filter((i) => i >= 0);
  const counts = [0, 1, 2, 3].map((cat) => before.filter((v) => v === cat).length);
  game.chooseTool(0);
  assert.equal(s.moves, moves - 1);
  assert.equal(game.state.stock[0], 2);
  assert.deepEqual(Array.from(run.ice), ice);
  for (const i of specials) assert.equal(s.b[i], before[i]);
  assert.deepEqual(
    [0, 1, 2, 3].map((cat) => s.b.filter((v) => v === cat).length),
    counts
  );
  assert.notDeepEqual(s.b, before);
});

test('level hammer only clears cats, leaves fixed pieces, opens boxes and costs one move', () => {
  const { game, run, s, view } = start(0);
  const target = 11,
    before = s.b.slice(),
    moves = s.moves,
    boxes = before.filter((v) => v < 0 && piece(v) === 'box').length;
  assert(before[target] >= 0);
  game.chooseTool(1);
  game.clickAt(cx(target), cy(target));
  assert(view.attack);
  assert.equal(s.moves, moves - 1);
  assert.equal(game.state.stock[1], 2);
  assert.equal(game.state.tool, -1);
  assert(view.attack.g.every((i) => before[i] >= 0), 'hammer group should only contain cats');
  game.tick(3100);
  assert.equal(run.boxCount, 1);
  assert.equal(s.b.filter((v) => v < 0 && piece(v) === 'box').length, boxes - 1);
  for (const i of run.level.rocks) assert.equal(piece(s.b[i]), 'rock');
});

test('level row tool clears only cats in that row and reduces damage goals', () => {
  const { game, run, s, view } = start(3);
  const moves = s.moves,
    hp = s.hp;
  game.chooseTool(2);
  game.clickAt(cx(0), cy(0));
  assert(view.attack);
  const cleared = view.attack.g.length;
  assert(cleared >= 1 && cleared <= 9);
  assert(view.attack.g.every((i) => i < 9 && s.b[i] >= 0));
  game.tick(3100);
  assert.equal(s.moves, moves - 1);
  assert.equal(game.state.stock[2], 1);
  assert.equal(s.hp, Math.max(0, hp - damage(cleared)));
  for (const i of run.level.rocks) assert.equal(piece(s.b[i]), 'rock');
});

test('level tools ignore special cells as targets and do not spend a move', () => {
  const { game, s, view } = start(0);
  const box = s.b.findIndex((v) => piece(v) === 'box'),
    moves = s.moves;
  game.chooseTool(1);
  game.clickAt(cx(box), cy(box));
  assert(!view.attack);
  assert.equal(s.moves, moves);
  assert.equal(game.state.stock[1], 3);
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
