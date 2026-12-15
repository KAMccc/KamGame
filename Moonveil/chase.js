'use strict';
// Horizontal angles increase clockwise from the negative Z axis.
const Chase = (() => {
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (v) => {
    v = clamp(v, 0, 1);
    return v * v * (3 - 2 * v);
  };
  function create(s, aspect = 16 / 9) {
    const rig = { locked: true, aspect, yaw: 0, orbit: 0, elevation: 0.43, look: 0 };
    update(rig, s, 0, true);
    return rig;
  }
  function move(rig, s, x, z) {
    // Strafing follows the tangent of the lock circle, even while the boom catches up.
    const dx = s.b.x - s.p.x,
      dz = s.b.z - s.p.z;
    const angle = rig.locked && Math.hypot(dx, dz) > 0.1 ? Math.atan2(dx, -dz) : rig.yaw;
    const c = Math.cos(angle),
      sn = Math.sin(angle);
    return { x: c * x - sn * z, z: sn * x + c * z };
  }
  function toggle(rig) {
    rig.locked = !rig.locked;
    rig.look = rig.orbit;
    rig.elevation = Math.atan2(rig.height, rig.radius);
  }
  function orbitBy(rig, x, y) {
    if (rig.locked) toggle(rig);
    rig.look = wrap(rig.look + x);
    rig.elevation = clamp(rig.elevation + y, 0.15, 1.1);
  }
  function update(rig, { p, b }, dt, initial = false) {
    const dx = b.x - p.x,
      dz = b.z - p.z,
      d = Math.hypot(dx, dz);
    const narrow = ease((1.28 - rig.aspect) / 0.86);
    const close = 1 - ease((d - 1.6) / 5.6);
    const locked = rig.locked;
    const follow = (speed) => (initial ? 1 : 1 - Math.exp(-speed * dt));
    let target = rig.look;
    if (locked) {
      const offset = (0.61 + 0.3 * close) * (1 - 0.49 * narrow);
      target = d > 0.48 ? Math.atan2(dx, -dz) - offset : rig.orbit;
      // Anticipate a crossing instead of snapping by 180 degrees as the boss passes.
      const charging = b.state === 'charge';
      if (charging || (b.state === 'rush' && b.t < 0.255)) {
        const time = charging ? 0 : b.t;
        const travel = b.length * (charging ? b.t / b.duration : 1);
        const x = dx + travel * b.face.x,
          z = dz + travel * b.face.z;
        const remaining = Math.hypot(x, z);
        // Favor the camera's current side when the route runs under the player.
        if (remaining > 0.65) {
          const incoming =
            Math.atan2(x, -z) - (0.61 + 0.3 * (1 - ease((remaining - 1.6) / 5.6))) * (1 - 0.49 * narrow);
          const steer = wrap(incoming - rig.orbit);
          const blend = ease(1 - time / 0.255) * clamp(1.25 - d * 0.093, 0.34, 1);
          target = rig.orbit + mix(wrap(target - rig.orbit), steer, blend);
        }
      }
    }
    const delta = wrap(target - rig.orbit),
      limit = (4.5 + narrow * 0.64) * dt;
    rig.orbit = initial ? target : wrap(rig.orbit + clamp(delta * follow(locked ? 15 : 22), -limit, limit));
    const sin = Math.sin(rig.orbit),
      cos = Math.cos(rig.orbit);
    const along = dx * sin - dz * cos,
      lateral = dx * cos + dz * sin;
    const cross = locked ? clamp(-along, 0, 5) : 0;
    const rise = locked ? b.y : 0;
    const spacing = locked ? close : 0.12;
    const length = Math.min(
      11.6,
      5.42 + spacing * 1.02 + rise * 0.81 + narrow * 2.25 + cross * 0.9 + p.y * 0.45 * (1 - narrow),
    );
    const elevation = locked ? 0.454 + 0.153 * spacing + 0.18 * narrow : rig.elevation;
    const height = length * Math.tan(elevation) + p.y * 0.26 + rise * 0.35;
    const blend = follow(11);
    rig.radius = initial ? length : mix(rig.radius, length, blend);
    rig.height = initial ? height : mix(rig.height, height, blend);
    rig.x = p.x - sin * rig.radius;
    rig.z = p.z + cos * rig.radius;
    rig.y = rig.height;

    // Aim just right of the player's shoulder. Split the framing error on a pass.
    const separation = Math.atan2(lateral, rig.radius + along);
    const pan = locked ? clamp(0.54 * separation, -0.48, 0.55) : 0.095;
    rig.pan = initial ? pan : mix(rig.pan, pan, follow(20));
    rig.yaw = wrap(rig.orbit + rig.pan);
    const nearDepth = rig.radius * Math.cos(rig.pan);
    const farDepth = nearDepth + along * Math.cos(rig.pan) + lateral * Math.sin(rig.pan);
    const feet = Math.atan2(rig.height, nearDepth);
    const opponent = Math.atan2(rig.height - b.y - 5.36, Math.max(2, farDepth));
    const head = Math.atan2(rig.height - p.y - 2.98 - Math.max(0, p.vy) * 0.056, nearDepth);
    const crown = locked ? Math.min(opponent, head) : head;
    const fov = 0.837 + 0.105 * spacing + 0.08 * narrow;
    const full = Math.min(1.32, 2 * Math.atan(Math.tan((feet - crown) / 2) / (0.7 - 0.09 * narrow)));
    const aperture = Math.max(fov, full);
    rig.fov = initial ? aperture : mix(rig.fov, aperture, follow(16));
    const pitch = feet - Math.atan((0.675 - 0.19 * narrow) * Math.tan(rig.fov * 0.5));
    rig.pitch = initial ? pitch : mix(rig.pitch, pitch, follow(20));
  }
  return { create, update, move, toggle, orbitBy };
})();
if (typeof module !== 'undefined') module.exports = Chase;
