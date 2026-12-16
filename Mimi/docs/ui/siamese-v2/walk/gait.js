// All samples are absolute in the A rig's 285 x 232 space. No canvas or wall clock.
const Walk = (() => {
  const cycle = 1.6,
    frames = 96,
    stance = 0.64,
    stride = 80;
  const nodes = Object.fromEntries(rig.parts.map((p) => [p.id, p]));
  // Sole landmark in the standing drawing, centre of the walking track, clearance.
  const legs = [
    { id: 'hindNear', sole: [47, 224], track: 72, height: 11 },
    { id: 'foreNear', sole: [174, 225], track: 185, height: 14 },
    { id: 'hindFar', sole: [106, 220], track: 81, height: 11 },
    { id: 'foreFar', sole: [225, 221], track: 194, height: 14 },
  ].map((p, i) => ({ ...p, beat: i / 4, name: nodes[p.id + 'Paw'].name }));
  const turn = Math.PI * 2;
  const wrap = (u) => u - Math.floor(u);
  // Affine matrices [a,b,c,d,tx,ty], compatible with the Canvas convention.
  function bind([x, y], [X, Y], a, b, c, d) {
    return [a, b, c, d, X - a * x - c * y, Y - b * x - d * y];
  }
  function transform(m, [x, y]) {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }
  function joint(p, q, r) {
    return bind(p, q, Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r));
  }
  // Rotate the upper segment between its pins, adjusting length only along the bone.
  function upper([x, y], [u, v], [X, Y], [U, V]) {
    const dx = u - x,
      dy = v - y,
      ex = U - X,
      ey = V - Y;
    const s = Math.hypot(dx, dy) / Math.hypot(ex, ey),
      ll = dx * dx + dy * dy;
    return bind(
      [x, y],
      [X, Y],
      (ex * dx + ey * dy * s) / ll,
      (ey * dx - ex * dy * s) / ll,
      (ex * dy - ey * dx * s) / ll,
      (ey * dy + ex * dx * s) / ll
    );
  }
  // Pivot the sock at the wrist/hock. Fix the sole tangent during support.
  function lower([x, y], [u, v], [X, Y], [U, V], roll) {
    const a = Math.cos(roll),
      b = Math.sin(roll);
    return bind([x, y], [X, Y], a, b, (U - X - a * (u - x)) / (v - y), (V - Y - b * (u - x)) / (v - y));
  }
  function step(leg, t, bones) {
    const { id, beat, sole, track, height } = leg;
    const phase = wrap(t - beat),
      support = phase < stance;
    const f = support ? 0 : (phase - stance) / (1 - stance);
    // One cycloid per recovery. Both ends match the speed of the ground.
    const reach = f - Math.sin(turn * f) / turn;
    const lift = height * Math.sin(Math.PI * f) ** 2;
    const foot = [track + stride * (stance / 2 - phase + reach), sole[1] - lift];
    const front = id.startsWith('fore'),
      root = nodes[id].pivot,
      hinge = nodes[id + 'Paw'].pivot;
    const shoulder = transform(bones.body, root);
    const shift = foot[0] - sole[0];
    shoulder[0] += (id === 'hindNear' ? 0.075 : 0.15) * shift;
    shoulder[1] -= 0.16 * lift;
    const follow = id === 'hindNear' ? 0.46 : 0.58;
    const knee = [
      hinge[0] + (shoulder[0] - root[0]) * (1 - follow) + shift * follow + (front ? -0.36 : 0.3) * lift,
      hinge[1] + (shoulder[1] - root[1]) * 0.6 - 0.38 * lift,
    ];
    const roll = (front ? 0.38 : 0.29) * Math.sin(turn * f) * Math.sin(Math.PI * f);
    bones[id] = upper(root, hinge, shoulder, knee);
    // Split at the top of the pad so the toes retain the painted proportions.
    const pad = joint(sole, foot, roll);
    const ankle = [sole[0], sole[1] - 11];
    bones[id + 'Paw'] = lower(hinge, ankle, knee, transform(pad, ankle), roll);
    bones[id + 'Pad'] = pad;
    return { id, phase, support, foot, knee, shoulder };
  }
  // Absolute segment angles relative to the hip. Each link follows the
  // previous one with a delay, avoiding accumulated drift on scrub or loop.
  const spine = [nodes.tail.pivot, [44, 109], [30, 93], [24, 74], [29, 55], [43, 41], [61, 34], [77, 35]];
  function tailChain(body, pitch, phase) {
    const chain = [];
    let pin = transform(body, spine[0]);
    for (let i = 0; i < spine.length - 1; i++) {
      const u = i / (spine.length - 2);
      const swing = (0.111 + 0.28 * u * u) * Math.sin(phase - 0.42 - 2.28 * u);
      const ripple = 0.036 * Math.sin(2 * phase - 0.68 - 3.4 * u);
      const m = joint(spine[i], pin, pitch + swing + ripple);
      chain.push(m);
      pin = transform(m, spine[i + 1]);
    }
    return chain;
  }
  function headPose(mode, neck, phase, wave, bob) {
    const anchor = nodes.head.pivot;
    if (mode === 'original')
      return joint(anchor, [neck[0], neck[1] - bob * 0.35], 0.014 * Math.cos(wave - 1.05));
    if (mode === 'nod') {
      const lean = 2.3 * Math.sin(wave - 0.32) + 0.75 * Math.sin(phase - 0.5);
      const dip = 1.8 * Math.sin(wave - 2.68) + 0.52 * Math.sin(phase + 0.35);
      const nodAngle = 0.061 * Math.sin(wave - 2.96) + 0.024 * Math.sin(phase - 0.5);
      return joint(anchor, [neck[0] + lean, neck[1] + dip], nodAngle);
    }
    // Stabilize in drawing space. Keep part of the shoulder travel, without inheriting its pitch.
    const x = anchor[0] + (neck[0] - anchor[0]) * 0.70
      + 1.1 * Math.sin(wave - 0.37) + 0.38 * Math.sin(phase - 0.86);
    const y = anchor[1] + (neck[1] - anchor[1]) * 0.61
      + 0.75 * Math.sin(wave - 0.9) + 0.3 * Math.sin(phase + 0.6);
    const r = 0.009 * Math.sin(wave - 1.83) + 0.009 * Math.sin(phase - 0.43);
    return joint(anchor, [x, y], r);
  }
  function torso(time) {
    const t = wrap(time),
      wave = turn * 2 * t;
    const bob = 1.85 * Math.sin(wave - 0.24),
      pitch = 0.025 * Math.cos(wave - 0.28);
    const body = joint(nodes.body.pivot, [141 + 1.15 * Math.cos(wave), 140 + bob], pitch);
    return { t, wave, bob, pitch, body };
  }
  function sample(time, { headMode = 'stable', sway = true } = {}) {
    const { t, wave, bob, pitch, body } = torso(time);
    const neck = transform(body, nodes.head.pivot);
    const phase = turn * t;
    const head = headPose(headMode, neck, phase, wave, bob);
    const tailLinks = sway ? tailChain(body, pitch, phase) : null;
    const bones = { body, head, earFar: head, earNear: head, tail: body, cape: body, clasp: body };
    const steps = legs.map((leg) => step(leg, t, bones));
    return { t, bones, steps, tailLinks };
  }
  return { sample, torso, spine, transform, wrap, cycle, frames, stance, stride, legs };
})();
