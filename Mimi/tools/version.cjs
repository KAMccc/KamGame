#!/usr/bin/env node
// Simple semver manager for the game/WeChat upload version.
//   node tools/version.cjs show
//   node tools/version.cjs patch|minor|major
//   node tools/version.cjs set 1.0.0
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const lockPath = path.join(root, 'package-lock.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const parse = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error('invalid semver: ' + v);
  return m.slice(1).map(Number);
};
const action = process.argv[2] || 'show';
let next = pkg.version;
if (action === 'show') {
  console.log(pkg.version);
  process.exit(0);
} else if (action === 'set') {
  next = process.argv[3];
  parse(next);
} else if (['patch', 'minor', 'major'].includes(action)) {
  let [a, b, c] = parse(pkg.version);
  if (action === 'patch') c++;
  else if (action === 'minor') {
    b++;
    c = 0;
  } else {
    a++;
    b = 0;
    c = 0;
  }
  next = [a, b, c].join('.');
} else {
  throw new Error('usage: version.cjs show|patch|minor|major|set <x.y.z>');
}
pkg.version = next;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  lock.version = next;
  if (lock.packages && lock.packages['']) lock.packages[''].version = next;
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}
console.log('version: ' + next + '  (next: npm run build:wechat && npm run upload:experience)');
