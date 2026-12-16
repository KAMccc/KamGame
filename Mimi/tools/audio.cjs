// The selected masters are the build inputs for both hosts.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const root = path.resolve(__dirname, '../audio');
const manifest = require('../audio/manifest.json');
const digest = (b) => crypto.createHash('sha256').update(b).digest('hex');
function readBank() {
  const bank = {};
  for (const [id, info] of Object.entries(manifest)) {
    if (!/^[a-z][a-z0-9]*$/.test(id)) throw Error('Invalid sound id ' + id);
    const b = fs.readFileSync(path.join(root, id + '.wav'));
    if (
      b.toString('ascii', 0, 4) !== 'RIFF' ||
      b.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
      b.readUInt32LE(16) !== 16 ||
      b.readUInt16LE(20) !== 1 ||
      b.readUInt16LE(22) !== 1 ||
      b.readUInt32LE(24) !== 32000 ||
      b.readUInt16LE(34) !== 16 ||
      b.toString('ascii', 36, 40) !== 'data' ||
      b.readUInt32LE(40) !== b.length - 44 ||
      b.length <= 44 ||
      b.length % 2
    )
      throw Error(id + ': expected canonical mono 32 kHz PCM16 WAV');
    if (digest(b) !== info.sha256) throw Error(id + ': source hash differs from audio/manifest.json');
    bank[id] = b;
  }
  return bank;
}
function embedded() {
  return Object.fromEntries(Object.entries(readBank()).map(([id, b]) => [id, b.toString('base64')]));
}
function install(build) {
  const dest = path.join(build, 'subpackages/art/audio');
  fs.mkdirSync(dest, { recursive: true });
  for (const [id, data] of Object.entries(readBank())) fs.writeFileSync(path.join(dest, id + '.wav'), data);
}
function verify(build) {
  const dest = path.join(build, 'subpackages/art/audio'),
    bank = readBank();
  const keys = Object.keys(bank);
  if (fs.readdirSync(dest).length !== keys.length) throw Error('Unexpected audio file count');
  let bytes = 0;
  for (const id of keys) {
    if (!fs.readFileSync(path.join(dest, id + '.wav')).equals(bank[id])) throw Error('Audio mismatch: ' + id);
    bytes += bank[id].length;
  }
  return { count: keys.length, bytes };
}
module.exports = { readBank, embedded, install, verify };
if (require.main === module) {
  if (process.argv[2] === '--catalog') {
    const code = require('esbuild').buildSync({
      entryPoints: [path.resolve(__dirname, '../assets/scripts/Catalog.ts')],
      tsconfig: path.resolve(__dirname, '../tsconfig.check.json'),
      write: false,
      format: 'cjs',
      platform: 'node',
    }).outputFiles[0].text;
    const mod = { exports: {} };
    new Function('module', 'exports', code)(mod, mod.exports);
    process.stdout.write(JSON.stringify(mod.exports));
  } else console.log('Audio masters verified:', Object.keys(readBank()).length);
}
