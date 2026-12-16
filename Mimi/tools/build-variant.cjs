#!/usr/bin/env node
// Materialize the build-time variant scripts under assets/scripts from
// tools/variants/<variant>. The repository default is "dev" (diagnostics on);
// tools/build-wechat.cjs switches to "release" only while a release build is
// compiling, then restores "dev".
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const FILES = ['BuildVariant.ts', 'Diagnostics.ts'];
const VARIANTS = ['dev', 'release'];
// Diagnostic channels/keys that must not exist in a review/release package.
const FORBIDDEN_RELEASE_TOKENS = [
  '__MIMI__',
  '__MIMI_DIAG__',
  '__MIMI_BOOT__',
  'mimi.cmd',
  'mimi.cmdResult',
  'mimi.diag',
  'mimi.trace',
  'mimi.errors',
];
// A dev/experience build must keep the diagnostics bridge available.
const DEV_REQUIRED_TOKENS = ['__MIMI__', 'mimi.diag', 'mimi.cmd'];

function variantDir(variant) {
  if (!VARIANTS.includes(variant)) throw new Error('unknown build variant: ' + variant);
  return path.join(__dirname, 'variants', variant);
}

function readVariantFile(variant, file) {
  return fs.readFileSync(path.join(variantDir(variant), file), 'utf8');
}

function materialize(variant) {
  const sourceDir = variantDir(variant);
  for (const file of FILES) {
    const source = path.join(sourceDir, file);
    if (!fs.existsSync(source)) throw new Error('variant source missing: ' + source);
    fs.writeFileSync(path.join(root, 'assets', 'scripts', file), fs.readFileSync(source, 'utf8'), 'utf8');
  }
  return variant;
}

function currentVariant() {
  const matches = [];
  for (const variant of VARIANTS) {
    const same = FILES.every(
      (file) => fs.readFileSync(path.join(root, 'assets', 'scripts', file), 'utf8') === readVariantFile(variant, file)
    );
    if (same) matches.push(variant);
  }
  if (matches.length === 1) return matches[0];
  return matches.length ? 'mixed:' + matches.join('+') : 'unknown';
}

module.exports = {
  FILES,
  VARIANTS,
  FORBIDDEN_RELEASE_TOKENS,
  DEV_REQUIRED_TOKENS,
  materialize,
  currentVariant,
  readVariantFile,
};

if (require.main === module) {
  const arg = process.argv[2];
  if (!arg || arg === 'show') {
    console.log(currentVariant());
  } else if (arg === 'check') {
    const current = currentVariant();
    if (current !== 'dev') {
      console.error('variant source is ' + current + '; expected dev (run node tools/build-variant.cjs dev)');
      process.exit(1);
    }
    console.log('build variant source: dev');
  } else if (arg === '--help' || arg === '-h') {
    console.log('Usage: node tools/build-variant.cjs [show|check|dev|release]');
  } else {
    materialize(arg);
    console.log('materialized build variant: ' + arg);
  }
}
