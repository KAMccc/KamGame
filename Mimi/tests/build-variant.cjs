// Static guard for the build-time diagnostics switch. The WeChat runtime tests
// in tests/host.cjs exercise both variants; this file keeps the two source
// variants and the generated asset copies from drifting.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  FILES,
  FORBIDDEN_RELEASE_TOKENS,
  DEV_REQUIRED_TOKENS,
  currentVariant,
  readVariantFile,
} = require('../tools/build-variant.cjs');

const root = path.resolve(__dirname, '..');

test('asset diagnostics source matches the dev build variant', () => {
  assert.equal(currentVariant(), 'dev');
  for (const file of FILES) {
    assert.equal(
      fs.readFileSync(path.join(root, 'assets/scripts', file), 'utf8'),
      readVariantFile('dev', file),
      file + ' drifted from tools/variants/dev; run node tools/build-variant.cjs dev'
    );
  }
});

test('build variants switch the compile-time constant', () => {
  const release = readVariantFile('release', 'BuildVariant.ts');
  assert.match(release, /DIAGNOSTICS_BUILD = false/);
  assert.match(release, /BUILD_VARIANT: BuildVariantId = 'release'/);
  const dev = readVariantFile('dev', 'BuildVariant.ts');
  assert.match(dev, /DIAGNOSTICS_BUILD = true/);
  assert.match(dev, /BUILD_VARIANT: BuildVariantId = 'dev'/);
});

test('release diagnostics module exposes no channel, global or storage write', () => {
  const release = readVariantFile('release', 'Diagnostics.ts');
  for (const token of FORBIDDEN_RELEASE_TOKENS) {
    assert.equal(release.includes(token), false, 'release Diagnostics still contains ' + token);
  }
  assert.equal(/getStorageSync|setStorageSync|globalThis|GameGlobal|__MIMI/.test(release), false);
  assert.match(release, /readonly enabled = false/);
});

test('dev diagnostics module keeps every automation channel', () => {
  const dev = readVariantFile('dev', 'Diagnostics.ts');
  for (const token of DEV_REQUIRED_TOKENS) assert.ok(dev.includes(token), 'missing ' + token);
  for (const token of ['mimi.cmdResult', 'mimi.trace', 'mimi.errors', '__MIMI_DIAG__', '__MIMI_BOOT__']) {
    assert.ok(dev.includes(token), 'missing ' + token);
  }
});

test('host and game code gate on the build-time constant', () => {
  const platform = fs.readFileSync(path.join(root, 'assets/scripts/Platform.ts'), 'utf8');
  assert.match(platform, /if \(!DIAGNOSTICS_BUILD\) return false/);
  const game = fs.readFileSync(path.join(root, 'assets/scripts/Game.ts'), 'utf8');
  assert.match(game, /if \(opts\.dev === false \|\| !DIAGNOSTICS_BUILD\) return core/);
  const fourPaws = fs.readFileSync(path.join(root, 'assets/scripts/FourPaws.ts'), 'utf8');
  assert.match(fourPaws, /createDiagnostics\(/);
  for (const token of FORBIDDEN_RELEASE_TOKENS) {
    assert.equal(fourPaws.includes(token), false, 'FourPaws.ts still contains ' + token);
  }
});

test('diagnostic channels live only in the dev diagnostics module', () => {
  const scripts = fs.readdirSync(path.join(root, 'assets/scripts')).filter((file) => file.endsWith('.ts'));
  for (const file of scripts) {
    if (file === 'Diagnostics.ts') continue;
    const text = fs.readFileSync(path.join(root, 'assets/scripts', file), 'utf8');
    for (const token of FORBIDDEN_RELEASE_TOKENS) {
      assert.equal(text.includes(token), false, file + ' contains ' + token);
    }
  }
});
