const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('./core.js');

function run(s, seconds, policy = () => ({})) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / D.DT); i++) {
    D.step(s, policy(s, i));
    events.push(...s.events.splice(0));
    assert.ok(Math.hypot(s.p.x, s.p.z) <= D.R + 1e-6);
    assert.ok(Math.hypot(s.b.x, s.b.z) <= D.R + 1e-6);
    assert.ok(s.p.silk >= 0 && s.p.silk <= 9);
    if (['won', 'lost'].includes(s.status)) break;
  }
  return events;
}

test('ready waits indefinitely, idle after first input loses, retry resets', () => {
  const s = D.create();
  run(s, 4);
  assert.deepEqual(s, D.create());
  const events = run(s, 40, (_, i) => ({ jump: i === 0 }));
  assert.equal(s.status, 'lost');
  assert.equal(events.filter((e) => e.kind === 'hurt').length, D.LIFE);
  assert.equal(D.create().p.hp, D.LIFE);
});

test('one slash can only hit once and a miss gives no silk', () => {
  const s = D.create();
  run(s, 0.25, (_, i) => ({ attack: !i }));
  assert.equal(s.p.silk, 0);
  s.p.x = s.b.x - 2;
  s.p.z = s.b.z;
  run(s, 0.4, (_, i) => ({ attack: !i }));
  assert.equal(s.p.silk, 1);
});

test('dash crosses a horizontal sweep with invulnerability, cooldown blocks another dash', () => {
  const s = D.create();
  s.p.x = s.b.x - 2;
  s.p.z = s.b.z;
  Object.assign(s.b, { state: 'spin', t: 0.18, duration: 0.31 });
  const events = run(s, 0.42, () => ({ dash: true, x: 1 }));
  assert.equal(events.filter((e) => e.kind === 'dash').length, 1);
  assert.equal(s.p.hp, D.LIFE);
  assert.ok(s.p.x > s.b.x);
});

test('jump strike rebounds on hit, holding attack does not chain infinite rebounds', () => {
  const s = D.create();
  s.p.x = s.b.x - 2;
  s.p.z = s.b.z;
  const events = run(s, 1.32, (_, i) => ({ jump: i === 0, attack: i > 20 }));
  assert.equal(events.filter((e) => e.kind === 'dive').length, 1);
  assert.ok(events.some((e) => e.kind === 'land'));
  assert.equal(s.p.y, 0);
  assert.ok(s.p.silk >= 1);
});

test('healing needs six silk, restores two, interruption cancels before spending', () => {
  const cast = (_, i) => ({ heal: !i });
  const s = D.create();
  s.status = 'fight';
  s.p.hp = 3;
  s.p.silk = 5;
  run(s, 0.2, cast);
  assert.equal(s.p.heal, 0);
  s.p.silk = 7;
  run(s, 0.62, cast);
  assert.equal(s.p.hp, 5);
  assert.equal(s.p.silk, 1);
  s.p.x = s.b.x - 2;
  s.p.z = s.b.z;
  s.p.silk = 6;
  Object.assign(s.b, { state: 'spin', t: 0.18, duration: 0.31 });
  run(s, 0.72, cast);
  assert.equal(s.p.silk, 6);
  assert.equal(s.p.hp, 4);
});

test('standing still holding attack loses, timing jumps and chasing wins from a fresh start', () => {
  const idle = D.create();
  run(idle, 50, () => ({ attack: true }));
  assert.equal(idle.status, 'lost');
  function play() {
    const s = D.create();
    const events = run(s, 60, ({ p, b }) => {
      const v = D.toward(p, b),
        k = D.distance(p, b) > 2.4 ? 1 : 0;
      return {
        x: v.x * k,
        z: v.z * k,
        attack: true,
        jump: ['sweep', 'leap', 'rush', 'petals'].includes(b.state) && b.t < 0.25 && b.t >= 0.25 - D.DT,
      };
    });
    assert.equal(s.status, 'won');
    assert.equal(s.b.hp, 0);
    assert.equal(s.b.phase, 2);
    for (const kind of ['rage', 'bloom', 'slam', 'spin', 'rush', 'victory'])
      assert.ok(
        events.some((e) => e.kind === kind),
        kind,
      );
    assert.equal(s.shots.length, 0);
    return s;
  }
  assert.deepEqual(play(), play());
});
