const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const mod = { exports: {} };
const code = buildSync({
  stdin: {
    contents: ['ClearFeedback', 'ClearDrawing', 'Session', 'Board', 'Grid']
      .map((name) => 'export * from "./assets/scripts/' + name + '";')
      .join('\n'),
    resolveDir: process.cwd(),
  },
  tsconfig: 'tsconfig.check.json',
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
}).outputFiles[0].text;
new Function('module', 'exports', code)(mod, mod.exports);
const {
  createSession,
  CLEAR,
  levels,
  tileScale,
  firstLanding,
  dropOffset,
  countAnchor,
  CELL,
  SIDE,
  ids,
  cx,
  cy,
} = mod.exports;

test('all five tiers press, pop, clear and retain the existing fall window', () => {
  assert.deepEqual([CLEAR.press, CLEAR.burst, CLEAR.drop, CLEAR.end], [45, 100, 175, 320]);
  for (let k = 0; k < 5; k++) {
    assert.deepEqual(tileScale(0, k), { x: 1, y: 1 });
    assert(tileScale(45, k).y < 1);
    assert.equal(tileScale(100, k).x, levels[k].peak);
    assert.deepEqual(tileScale(175, k), { x: 0, y: 0 });
    if (k)
      for (const key of ['peak', 'particles', 'size', 'gain', 'pitch'])
        assert(levels[k][key] > levels[k - 1][key]);
  }
  assert.equal(levels[4].particles, 24);
  for (const i of ids) {
    const from = i - 2 * SIDE;
    const landing = firstLanding([i]);
    assert.equal(dropOffset(175, i, from, CELL), -2 * CELL);
    assert(dropOffset(landing - 1, i, from, CELL) < 0);
    assert(Math.abs(dropOffset(landing, i, from, CELL)) < 0.00001);
    assert(dropOffset(landing + 1, i, from, CELL) > 0);
    assert.equal(dropOffset(528, i, from, CELL), 0);
  }
});
test('a single label stays inside the grid, including corner clears and a hollow group', () => {
  for (const i of ids) {
    const { x, y } = countAnchor([i, i % SIDE === 0 ? i + 1 : i - 1]);
    assert(x >= 58 && x <= 462 && y >= 462 && y <= 890);
  }
  const ring = [30, 31, 32, 39, 41, 48, 49, 50];
  const anchor = countAnchor(ring);
  assert(ring.some((i) => cx(i) === anchor.x && cy(i) === anchor.y));
});
function match() {
  const events = [];
  const game = createSession({ playTone: (when, from, to) => events.push([game.state.now, when, from, to]) });
  game.init();
  game.setActive(1);
  game.state.s.b = ids.map((i) => ([7, 8].includes(i) ? 0 : 1));
  game.start(8);
  assert.equal(game.state.attack.delay, 288);
  return { game, events };
}
test('board cues track the first crossed frame through swap, pause, half speed and stagger', () => {
  const { game, events } = match();
  game.tick(44);
  game.key(' ');
  game.tick(700);
  assert.equal(events.length, 1);
  game.key(' ');
  game.key('s');
  game.tick(2);
  game.tick(0);
  game.tick(108);
  assert.equal(events.length, 2);
  game.tick(2);
  game.tick(150);
  assert.deepEqual(
    events.map((e) => e.slice(0, 3)),
    [
      [0, 0, 460],
      [45, 0, 390],
      [100, 0, 870],
      [175, 0, 784],
    ]
  );
  game.tick(584); // 467ms, just before column 7 lands
  assert(!events.some((e) => e[2] === 270));
  game.tick(2);
  game.tick(88);
  assert.deepEqual(
    events.filter((e) => e[2] === 270),
    [[468, 0, 270, 116]]
  );
  assert.equal(game.state.s.hp, 60);
  game.tick(2); // 288 ms swap + 225 ms until the first punch
  assert.equal(game.state.s.hp, 58);
});
test('no future notes scheduled, no replay on unmute or after cancelling a preview', () => {
  const { game, events } = match();
  game.tick(55);
  game.setSound(false);
  game.tick(55);
  game.setSound(true);
  game.tick(55);
  game.tick(55);
  assert.deepEqual(
    events.map((e) => e.slice(0, 3)),
    [
      [0, 0, 460],
      [55, 0, 390],
      [220, 0, 784],
    ]
  );
  game.init();
  game.preview(4);
  game.tick(30);
  game.clickAt(324, 995);
  const n = events.length;
  game.tick(600);
  assert.equal(events.length, n);
});
