// Copy existing source registration data into the offline mockup. Never modifies game assets.
const fs = require('node:fs'),
  path = require('node:path');
const src = fs.readFileSync(path.resolve(__dirname, '../../../assets/scripts/Game.ts'), 'utf8');
const masks = Array.from(
  src.slice(src.indexOf('const poses:'), src.indexOf('const paths = poses')).matchAll(/'(M[^']+)'/g),
  (m) => m[1]
);
require('node:assert').equal(masks.length, 7);
fs.writeFileSync(
  path.join(__dirname, 'poses.js'),
  'const masks = ' + JSON.stringify(masks.slice(0, 6), null, 2) + ';\n'
);
