const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSync } = require('esbuild');
const mod = { exports: {} };
new Function(
  'module',
  'exports',
  buildSync({
    stdin: {
      contents: ['LevelProgress', 'Levels'].map((name) => 'export * from "./assets/scripts/' + name + '"').join(';'),
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
  }).outputFiles[0].text
)(mod, mod.exports);
const { normalizeLevelProgress, loadLevelProgress, saveLevelProgress, selectLevel, completeLevel, resetLevelProgress } = mod.exports;

test('campaign progress starts at level 1 and rejects locked selections', () => {
  resetLevelProgress();
  assert.deepEqual(loadLevelProgress(), { unlocked: 1, current: 1, completed: false });
  assert.deepEqual(selectLevel(4), { unlocked: 1, current: 1, completed: false });
  assert.deepEqual(selectLevel(0), { unlocked: 1, current: 1, completed: false });
});

test('clearing a level unlocks and selects the next one; the last one completes the campaign', () => {
  resetLevelProgress();
  assert.deepEqual(completeLevel(0), { unlocked: 2, current: 2, completed: false });
  assert.deepEqual(loadLevelProgress(), { unlocked: 2, current: 2, completed: false });
  assert.deepEqual(completeLevel(4), { unlocked: 6, current: 6, completed: false });
  assert.deepEqual(selectLevel(1), { unlocked: 6, current: 2, completed: false });
  assert.deepEqual(completeLevel(19), { unlocked: 20, current: 20, completed: true });
  assert.deepEqual(loadLevelProgress(), { unlocked: 20, current: 20, completed: true });
});

test('progress storage is normalised and clamped', () => {
  resetLevelProgress();
  assert.deepEqual(normalizeLevelProgress({ unlocked: 99, current: 99, completed: 1 }), {
    unlocked: 20,
    current: 20,
    completed: false,
  });
  assert.deepEqual(normalizeLevelProgress({ unlocked: 5, current: 9 }), { unlocked: 5, current: 5, completed: false });
  assert.deepEqual(normalizeLevelProgress(null), { unlocked: 1, current: 1, completed: false });
  saveLevelProgress({ unlocked: 3, current: 2, completed: false });
  assert.deepEqual(loadLevelProgress(), { unlocked: 3, current: 2, completed: false });
  resetLevelProgress();
});
