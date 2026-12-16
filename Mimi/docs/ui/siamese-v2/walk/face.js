// Time in walking milliseconds, independent of the current step. Scrubbing
// samples the same performance without advancing a random idle controller.
const WalkFace = (() => {
  const period = Walk.cycle * 1000 * 8;
  const blinks = [650, 4310, 9020];
  const flicks = [
    { at: 860, far: false, strength: 0.82 },
    { at: 3480, far: true, strength: 0.68 },
    { at: 6660, far: false, strength: 0.58 },
    { at: 10150, far: true, strength: 0.84 },
  ];
  const lids = Siamese.track();
  lids.trigger(0, 'blink');
  // V1's standing track already controls ear lag, rebound and the second ear.
  // Evaluate just the requested flick, before its automatic idle timer fires.
  function ears(age, event) {
    const track = Motion.track();
    track.act('auto');
    track.act(event.far ? 'farEar' : 'ear');
    const f = track.tick(age);
    const k = event.strength;
    return { earNear: k * f.ear, earNearTip: k * f.tip, earFar: k * f.far, earFarTip: k * f.farTip };
  }
  function sample(ms, taps = {}) {
    const local = ((ms % period) + period) % period;
    const blinkAge = ms - taps.blink;
    // Skip a whole automatic gesture if a tap covered its start. Rejoining
    // midway through a flick would snap a resting ear straight to its peak.
    const available = (at, start, length) =>
      start === undefined || ms < start || ms - local + at >= start + length;
    const blink = blinks.find((at) => local >= at && local < at + 160 && available(at, taps.blink, 400));
    const eye = blinkAge >= 0 && blinkAge < 400
      ? lids.sample(blinkAge, false)
      : blink === undefined ? 'open' : lids.sample(local - blink, false);
    const age = ms - taps.ear?.at;
    if (age >= 0 && age < 535) {
      const pose = ears(age, taps.ear);
      const carry = Math.max(0, 1 - age / 94) ** 2;
      for (const key in pose) pose[key] += (taps.ear.previous?.[key] || 0) * carry;
      return { eye, ...pose };
    }
    const event = flicks.find(({ at }) =>
      local >= at && local < at + 535 && available(at, taps.ear?.at, 535));
    return event ? { eye, ...ears(local - event.at, event) } : { eye };
  }
  async function load(images, src = (name) => '../../siamese-v1/' + name + '.png') {
    const [x, y] = CatRig.byId.head.rect;
    const heads = { open: images.head };
    await Promise.all(['half', 'closed'].map(async (key) => {
      const lid = new Image();
      lid.src = src(key);
      await lid.decode();
      const cv = document.createElement('canvas');
      cv.width = images.head.width;
      cv.height = images.head.height;
      const c = cv.getContext('2d');
      c.drawImage(images.head, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.scale(rig.density, rig.density);
      c.drawImage(lid, 207 - x, 59 - y, 72, 33);
      heads[key] = cv;
    }));
    return heads;
  }
  return { sample, load };
})();
