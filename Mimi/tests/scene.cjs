const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const base = 'assets/scenes/Main.scene',
  scene = json(base);
const resolve = (ref) => scene[ref.__id__];
const root = resolve(scene[0].scene);
assert.equal(root._id, json(base + '.meta').uuid);
const canvas = resolve(root._children[0]);
const components = canvas._components.map(resolve);
const camera = resolve(components.find((c) => c.__type__ === 'cc.Canvas')._cameraComponent);
assert.ok(camera._visibility & canvas._layer);
assert.equal(camera._projection, 0);
assert.equal(camera._orthoHeight, 512);
const { width, height } = components.find((c) => c.__type__ === 'cc.UITransform')._contentSize;
assert.deepEqual([width, height], [520, 1024]);
const game = components.find((c) => !c.__type__.startsWith('cc.'));
assert.equal(resolve(game.node), canvas);
const id = game.__type__;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let uuid = id.slice(0, 5);
for (let i = 5; i < id.length; i += 2)
  uuid += ((alphabet.indexOf(id[i]) << 6) + alphabet.indexOf(id[i + 1])).toString(16).padStart(3, '0');
assert.equal(uuid, json('assets/scripts/FourPaws.ts.meta').uuid.replaceAll('-', ''));
const uuids = new Set();
for (const file of fs.readdirSync('assets', { recursive: true })) {
  const p = path.join('assets', file);
  if (!p.endsWith('.meta')) {
    assert.ok(fs.existsSync(p + '.meta'), p);
    continue;
  }
  const meta = json(p);
  assert.ok(!uuids.has(meta.uuid));
  uuids.add(meta.uuid);
  assert.ok(fs.existsSync(p.slice(0, -5)), p);
}
const sprites = fs.readdirSync('assets/art').filter((p) => p.endsWith('.png'));
assert.equal(sprites.length, 27);
for (const file of sprites) {
  const meta = json('assets/art/' + file + '.meta');
  assert.equal(meta.importer, 'image');
  assert.equal(meta.userData.type, 'raw');
}
const mapleSprites = fs.readdirSync('assets/art/maple').filter((p) => p.endsWith('.png'));
assert.equal(mapleSprites.length, 60);
for (const file of mapleSprites) {
  const meta = json('assets/art/maple/' + file + '.meta');
  assert.equal(meta.importer, 'image');
  assert.equal(meta.userData.type, 'sprite-frame');
}
const launchSprites = fs.readdirSync('assets/art/launch').filter((p) => p.endsWith('.png'));
assert.equal(launchSprites.length, 7);
for (const file of launchSprites) {
  const meta = json('assets/art/launch/' + file + '.meta');
  assert.equal(meta.importer, 'image');
  assert.equal(meta.userData.type, 'sprite-frame');
  // Transparent source rectangles are authoritative; never auto-trim them.
  const frame = meta.subMetas.f9941.userData;
  assert.equal(frame.trimType, 'none');
  assert.equal(frame.pivotX, 0.5);
  assert.equal(frame.pivotY, 0.5);
}
const cadpa = json('assets/art/launch/launch_cadpa8.png.meta').subMetas.f9941.userData;
assert.deepEqual([cadpa.width, cadpa.height, cadpa.rawWidth, cadpa.rawHeight], [91, 117, 91, 117]);
console.log('Scene links, camera, script UUID and 27 + 60 + 7 image imports checked.');
// Run every pose with reduced Canvas APIs. This exercises fallback paths in Chrome only.
require('./run.cjs')(async (p, url) => {
  await p.addInitScript(() => {
    window.Path2D = undefined;
    CanvasRenderingContext2D.prototype.roundRect = undefined;
    CanvasRenderingContext2D.prototype.ellipse = undefined;
  });
  await p.goto(url);
  await p.reload();
  await p.waitForFunction(() => window.loaded);
  const tested = await p.evaluate(() => {
    let count = 0;
    for (let id = 0; id < 4; id++) {
      mimi.init();
      mimi.debug.setActive(id);
      const rests = mimi.debug.rests;
      for (let v = 0; v < 2; v++)
        for (let i = 0; i < 12; i++) {
          rests.paintIdle(id, v, (rests.lengths[id][v] * i) / 12, 900);
          count++;
        }
      for (let k = 0; k < 5; k++) {
        mimi.debug.preview(k);
        mimi.tick(400);
        mimi.render();
        mimi.tick(760);
        mimi.render();
        mimi.tick(1800);
        mimi.render();
      }
    }
    return count;
  });
  assert.equal(tested, 96);
  console.log('Reduced Canvas API check passed for 96 idle frames and 20 attacks.');
}, 'FourPaws.html', 'wave-studio');
