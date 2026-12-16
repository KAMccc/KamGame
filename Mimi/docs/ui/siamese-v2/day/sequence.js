// One repeatable performance. Reuse the original exposure times and crop table.
const Day = (() => {
  const total = 16000, start = 1300, stop = 6100, down = 7100, wake = 12400;
  const sleep = down + Motion.duration(Motion.lower);
  const stand = wake + Motion.duration(Motion.riseStretch);
  const chapters = [
    [0, '站立'], [start, '起步'], [2200, '慢走'], [5200, '收步'],
    [stop, '站稳'], [down, '趴下'], [sleep, '小憩'], [9240, '偷看'],
    [wake, '醒来'], [wake + 862, '伸懒腰'], [stand, '站稳'],
  ];
  const wrap = (ms) => ((ms % total) + total) % total;
  function smooth(u) {
    u = Math.max(0, Math.min(1, u));
    return u * u * (3 - 2 * u);
  }
  function strip(frames, age) {
    for (const [name, duration] of frames) {
      if (age < duration) return name;
      age -= duration;
    }
  }
  const lerp = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
  const unit = [1, 0, 0, 1, 0, 0];
  function joint([x,y], [u,v], angle) {
    const a = Math.cos(angle), b = Math.sin(angle);
    return [a, b, -b, a, u - a*x + b*y, v - b*x - a*y];
  }
  function rigPose(ms) {
    const elapsed = ms - start, remaining = stop - ms;
    const moving = smooth(elapsed / 900) * smooth(remaining / 900);
    const pose = Walk.sample(elapsed / (1000 * Walk.cycle) + 0.53);
    if (moving === 1) return { pose, strength: 1 };
    // Anticipate the first bent-knee drawing and recover from its last use.
    const bend = ms < down ? smooth((ms - down + 230) / 230) : 1 - smooth((ms - stand) / 260);
    const breath = Math.sin(2 * Math.PI * ms / 3200);
    const dy = 7.5 * bend - 0.8 * breath;
    const { bones } = pose;
    const walkBody = bones.body;
    const body = lerp([1, 0, 0, 1, -4 * bend, dy], walkBody, moving);
    bones.body = bones.cape = bones.clasp = bones.tail = body;
    const anchor = CatRig.byId.head.pivot;
    const head = joint(anchor, [anchor[0] - 5 * bend, anchor[1] + dy + 4 * bend], 0.048 * bend);
    bones.head = bones.earFar = bones.earNear = lerp(head, bones.head, moving);
    // Feet settle in sequence. Preserve the wrist and toe anchors throughout.
    const weights = pose.steps.map((_, i) =>
      smooth((elapsed - i * 85) / 645) * smooth((remaining - (3 - i) * 85) / 645));
    const lifts = weights.map((w, i) =>
      3.6 * Math.sin(Math.PI * w) ** 2 + (i % 2 ? 2.5 * Math.sin(Math.PI * bend) : 0));
    // Remove the shared clearance, relative to each paw's own perspective line.
    const clearance = Math.min(...pose.steps.map((s, i) =>
      lifts[i] + weights[i] * (Walk.legs[i].sole[1] - s.foot[1])));
    pose.steps.forEach((step, i) => {
      const { id, sole } = Walk.legs[i];
      const root = CatRig.byId[id].pivot, hinge = CatRig.byId[id + 'Paw'].pivot;
      const w = weights[i];
      const shoulder = Walk.transform(body, root);
      const walkRoot = Walk.transform(walkBody, root);
      step.shoulder = shoulder.map((v, k) => v + w * (step.shoulder[k] - walkRoot[k]));
      // The first V1 drawing has tucked forepaws. Gather them before switching.
      const tuck = [0, -12, -4, -14][i] * bend;
      const lift = lifts[i] - clearance;
      step.foot = lerp(sole, step.foot, w);
      step.foot[0] += tuck;
      step.foot[1] -= lift;
      step.support = Math.abs(step.foot[1] - sole[1]) < 1e-6;
      step.knee = lerp(hinge, step.knee, w);
      step.knee[0] += tuck;
      step.knee[1] -= lift;
      const shin = bones[id + 'Paw'] = lerp(unit, bones[id + 'Paw'], w);
      const pad = bones[id + 'Pad'] = lerp(unit, bones[id + 'Pad'], w);
      shin[4] += tuck;
      pad[4] += tuck;
      shin[5] -= lift;
      pad[5] -= lift;
      const upper = bones[id] = lerp(unit, bones[id], w);
      const pin = Walk.transform(upper, root);
      // A correction linear in local height, exact at both ends of the upper leg.
      for (let k = 0; k < 2; k++) {
        const shift = step.shoulder[k] - pin[k];
        const slope = ((k ? -lift : tuck) - shift) / (hinge[1] - root[1]);
        upper[2 + k] += slope;
        upper[4 + k] += shift - slope * root[1];
      }
    });
    // Rebuild from the moving hip so the seven segments never pull apart.
    const tailMix = smooth((elapsed + 100) / 850) * smooth((remaining + 250) / 950);
    let pin = Walk.transform(body, Walk.spine[0]);
    pose.tailLinks = pose.tailLinks.map((m, i) => {
      const rest = 0.078 * Math.sin(2 * Math.PI * ms / 4000 - i * 0.29) + bend * (0.15 - i * 0.037);
      const link = joint(Walk.spine[i], pin, rest + tailMix * (Math.atan2(m[1], m[0]) - rest));
      pin = Walk.transform(link, Walk.spine[i + 1]);
      return link;
    });
    return { pose, strength: smooth(elapsed / 900) * smooth((remaining + 210) / 1110) };
  }
  function sample(clock, taps = {}) {
    const ms = wrap(clock);
    const chapter = chapters.findLastIndex(([at]) => ms >= at);
    const state = { ms, chapter, label: chapters[chapter][1] };
    if (ms < down || ms >= stand) {
      const face = WalkFace.sample(ms, taps);
      const petAge = ms - taps.pet;
      if (petAge >= 0 && petAge < 915) {
        const pet = Siamese.track();
        pet.trigger(0, 'pet');
        face.eye = pet.sample(petAge, false);
      }
      return { ...state, kind: 'rig', name: 'stand', face, ...rigPose(ms) };
    }
    if (ms < sleep) return { ...state, kind: 'strip', name: strip(Motion.lower, ms - down) };
    const name = ms < wake ? 'sleep' : strip(Motion.riseStretch, ms - wake);
    if (name !== 'sleep' && name !== 'peek') return { ...state, kind: 'strip', name };
    const nap = Nap.track();
    if (ms >= 9240 && !(taps.peek < 9240)) nap.wake(9240 - sleep);
    if (ms >= taps.peek) nap.wake(taps.peek - sleep);
    if (ms >= wake) nap.wake(wake - sleep);
    const f = nap.sample(ms - sleep);
    return { ...state, kind: 'nap', name, ...f,
      label: name === 'peek' ? '醒来' : f.openness > 0 ? f.label : '小憩' };
  }
  return { sample, total, chapters, wrap, start, stop, down, sleep, wake, stand };
})();
