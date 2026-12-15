const { test } = require('node:test');
const assert = require('node:assert/strict');
const Duel = require('./core.js');
const Chase = require('./chase.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' vs ' + b);
function project(c, a, h) {
  const x = a.x - c.x,
    z = a.z - c.z,
    y = a.y + h - c.y;
  const forward = x * Math.sin(c.yaw) - z * Math.cos(c.yaw);
  const lateral = x * Math.cos(c.yaw) + z * Math.sin(c.yaw);
  const depth = forward * Math.cos(c.pitch) - y * Math.sin(c.pitch);
  const vertical = forward * Math.sin(c.pitch) + y * Math.cos(c.pitch);
  const scale = depth * Math.tan(c.fov / 2);
  return { x: 0.5 + (0.5 * lateral) / (scale * c.aspect), y: 0.5 - (0.5 * vertical) / scale, depth };
}

test('locked movement tracks the line to the boss from every bearing', () => {
  const s = Duel.create(),
    r = Chase.create(s);
  for (let i = 0; i < 24; i++) {
    const x = Math.cos((i * Math.PI) / 12),
      z = Math.sin((i * Math.PI) / 12);
    s.b.x = s.p.x + 4 * x;
    s.b.z = s.p.z + 4 * z;
    const w = Chase.move(r, s, 0, -1),
      d = Chase.move(r, s, 1, 0);
    near(w.x, x);
    near(w.z, z);
    near(d.x, -z);
    near(d.z, x);
  }
});
test('drag unlocks without starting combat and switches to camera-relative movement', () => {
  const s = Duel.create(),
    r = Chase.create(s);
  Chase.orbitBy(r, 1.57, 0.1);
  for (let i = 0; i < 160; i++) Chase.update(r, s, Duel.DT);
  assert.equal(r.locked, false);
  const w = Chase.move(r, s, 0, -1);
  near(w.x, Math.sin(r.yaw));
  near(w.z, -Math.cos(r.yaw));
  Chase.toggle(r);
  for (let i = 0; i < 160; i++) Chase.update(r, s, Duel.DT);
  assert.equal(s.status, 'ready');
  assert.equal(r.locked, true);
  near(r.orbit, Chase.create(s).orbit);
});
for (const aspect of [16 / 9, 390 / 844]) {
  test(
    'locked framing during jumps, dashes, charge crossings and perimeter movement at ' + aspect.toFixed(2),
    () => {
      const states = new Set();
      for (let mode = 0; mode < 8; mode++) {
        const s = Duel.create(),
          r = Chase.create(s, aspect);
        for (let i = 0; i < 3000; i++) {
          const [x, z] = [
            [0, 0],
            [1, 0],
            [-1, 0],
            [0, -1],
            [0, 1],
            [0, Duel.distance(s.p, s.b) > 2.35 ? -1 : 0],
            [Math.sin(i * 0.015), Math.cos(i * 0.021)],
            [1, -1],
          ][mode];
          Duel.step(s, {
            ...Chase.move(r, s, x, z),
            jump: i % 222 === 0,
            dash: mode > 4 && i % 270 === 0,
            attack: mode === 5,
          });
          const yaw = r.yaw;
          Chase.update(r, s, Duel.DT);
          states.add(s.b.state);
          const change = Math.atan2(Math.sin(r.yaw - yaw), Math.cos(r.yaw - yaw));
          assert.ok(Math.abs(change) < 0.08);
          assert.ok(Math.hypot(r.x, r.z) < 20.3);
          for (const [a, h] of [
            [s.p, 0],
            [s.p, 2.8],
            [s.b, 2.25],
          ]) {
            const v = project(r, a, h);
            assert.ok(
              v.depth > 0 && v.x > 0.02 && v.x < 0.98 && v.y > 0.05 && v.y < 0.96,
              'path ' + mode + ' tick ' + i + ' ' + JSON.stringify(v),
            );
          }
          if (s.status === 'won' || s.status === 'lost') break;
        }
      }
      assert.ok(states.has('leap') && states.has('charge') && states.has('spin'));
    },
  );
}
