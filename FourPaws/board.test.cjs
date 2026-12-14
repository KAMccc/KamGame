const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { levels, createLevel, options, drop, damage, group, ensureMove } = require('node:vm').runInNewContext(
  ['board', 'levels'].map((f) => fs.readFileSync(path.join(__dirname, f + '.js'), 'utf8')).join('\n') +
    '\n;({levels,createLevel,options,drop,damage,group,ensureMove})',
);
test('no row wrapping or diagonal, double damage from five', () => {
  let b = Array.from({ length: 36 }, (_, i) => i);
  b[6] = b[5];
  b[10] = b[5];
  assert.deepEqual([...group(b, 5)], [5]);
  assert.deepEqual([4, 5, 10].map(damage), [4, 10, 20]);
});
test('dead boards recover without costing a move', () => {
  const state = createLevel(0);
  state.b = state.b.map((_, i) => (i + Math.floor(i / 6)) % 4);
  assert.equal(options(state).length, 0);
  ensureMove(state);
  assert.ok(options(state).length);
  assert.equal(state.moves, levels[0].moves);
});
test('each stage can be won, failed and repeated', () => {
  assert.equal(levels.length, 5);
  for (const i of levels.keys()) {
    for (const best of [true, false]) {
      const s = createLevel(i),
        retry = createLevel(i);
      for (let m = 0; m < levels[i].moves && s.hp > 0; m++) {
        const g = options(s).at(best ? 0 : -1).g;
        s.hp -= damage(g.length);
        for (const state of [s, retry]) {
          drop(state, g);
          ensureMove(state);
        }
        assert.deepEqual(s.b, retry.b);
        assert.equal(s.b.length, 36);
        assert.ok(s.b.every((id) => id >= 0 && id < 4));
      }
      assert.equal(s.hp <= 0, best, 'stage ' + (i + 1));
    }
  }
});
