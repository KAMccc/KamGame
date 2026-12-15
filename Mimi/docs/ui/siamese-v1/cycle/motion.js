// Each strip entry is a separate drawing, timed in milliseconds.
// Rest and standing poses use the original A / B painters.
const Motion = (() => {
  const lower = [
    ['bend', 86],
    ['kneel', 84],
    ['fold', 98],
    ['tuck', 115],
    ['rest', 245],
    ['sink', 147],
  ];
  const rise = [
    ['peek', 440],
    ['lift', 265],
    ['tuck', 86],
    ['fold', 90],
    ['kneel', 86],
    ['bend', 83],
  ];
  const stretch = [
    ['bend', 95],
    ['push', 110],
    ['reach', 163],
    ['bow', 660],
    ['reach', 145],
    ['push', 100],
    ['brace', 110],
    ['arch', 320],
    ['bend', 90],
  ];
  const riseStretch = [['peek', 440], ['lift', 320], ['tuck', 102], ...stretch.slice(1)];
  const duration = (frames) => frames.reduce((sum, f) => sum + f[1], 0);
  // A quick swivel, slower release and one small, damped rebound.
  function flick(t) {
    if (t <= 0 || t >= 420) return 0;
    if (t < 90) return Math.sin((t * Math.PI) / 180) ** 2;
    if (t < 286) return 0.425 + 0.575 * Math.cos(((t - 90) * Math.PI) / 196);
    return -0.075 * (1 + Math.cos(((t - 286) * Math.PI) / 134));
  }
  const restEars = { ear: 0, tip: 0, far: 0, farTip: 0 };
  function track(random = Math.random) {
    let time = 0,
      at = 0,
      phase = 'stand',
      after = 'stand',
      frames = [],
      due = 0,
      peeking = -Infinity,
      rub = -Infinity,
      lastFlick = -Infinity,
      farFirst = false,
      strength = 1,
      previous = restEars,
      blink = 1200;
    let automatic = true,
      standCount = 0,
      held = false,
      face = Siamese.track();
    function ears() {
      const age = time - lastFlick;
      if (age < 0 || age >= 535) return restEars;
      // Preserve the current bend on re-taps, including when changing ears.
      const carry = Math.max(0, 1 - age / 94) ** 2;
      const nearTime = age - (farFirst ? 72 : 0);
      const farTime = age - (farFirst ? 0 : 72);
      const near = strength * (farFirst ? 0.34 : 1);
      const far = strength * (farFirst ? 1 : 0.4);
      return {
        ear: near * flick(nearTime) + previous.ear * carry,
        tip: near * flick(nearTime - 29) + previous.tip * carry,
        far: far * flick(farTime) + previous.far * carry,
        farTip: far * flick(farTime - 24) + previous.farTip * carry,
      };
    }
    function twitch(distant, amount, delay = 0) {
      previous = ears();
      lastFlick = time + delay;
      farFirst = distant;
      strength = amount;
    }
    function hold() {
      if (phase === 'stand') {
        held = true;
        face.trigger(time, 'pet', true);
      }
    }
    function release() {
      if (held) {
        held = false;
        face.up(time);
        blink = time + 2600;
        due = time + 4400;
      }
    }
    let nap = Nap.track();
    function settle(state) {
      phase = state;
      at = time;
      frames = [];
      held = false;
      face = Siamese.track();
      lastFlick = rub = -Infinity;
      if (state === 'sleep') {
        nap = Nap.track();
        peeking = -Infinity;
        due = time + 5300 + random() * 4100;
      } else {
        due = time + 4900 + random() * 3200;
        blink = time + 1250 + random() * 1300;
        standCount++;
      }
    }
    function play(name, strip, dest) {
      held = false;
      if (phase === 'sleep') nap.wake(time);
      at = time;
      phase = name;
      frames = strip;
      after = dest;
    }
    function act(cmd) {
      if (cmd === 'reset') {
        settle('stand');
        standCount = 0;
        return;
      }
      if (cmd === 'auto') {
        automatic = !automatic;
        due = time + 3400;
        return;
      }
      if (frames.length) return;
      if (phase === 'stand') {
        if (cmd === 'down') play('down', lower, 'sleep');
        if (cmd === 'stretch') play('stretch', stretch, 'stand');
        if (cmd === 'pet' || cmd === 'ear' || cmd === 'farEar') {
          twitch(cmd === 'farEar', cmd === 'pet' ? 0.53 : 1);
          if (cmd === 'pet') {
            rub = time;
            face.trigger(time, 'pet');
            blink = time + 2800;
          }
          due = time + 4400;
        }
      } else {
        if (cmd === 'wake') play('rise', rise, 'stand');
        if (cmd === 'stretch') play('riseStretch', riseStretch, 'stand');
        if (cmd === 'pet') {
          if (time - peeking < 2500) act('wake');
          else {
            peeking = time;
            nap.wake(time);
            due = time + 4800 + random() * 2300;
          }
        }
      }
    }
    function tick(dt) {
      time += dt;
      if (frames.length && time - at >= duration(frames)) settle(after);
      if (held && time - rub >= 4200) release();
      if (automatic && !held && !frames.length && time >= due) {
        if (phase === 'sleep') act(random() < 0.7 ? 'stretch' : 'wake');
        else if (standCount % 3 === 1 && random() < 0.48) act('stretch');
        else act('down');
      }
      if (phase === 'stand' && !held && time >= blink) {
        face.trigger(time, 'blink');
        const roll = random();
        if (roll < 0.62 && time - lastFlick > 535) twitch(roll < 0.2, 0.5 + roll * 0.46, 210);
        blink = time + 2250 + random() * 3000;
      }
      return sample();
    }
    function sample() {
      const age = time - at;
      if (frames.length) {
        let begin = 0;
        for (const [name, len] of frames) {
          if (age < begin + len)
            return {
              name,
              phase,
              progress: age / duration(frames),
              time,
              ...(name === 'peek' ? nap.sample(time) : {}),
            };
          begin += len;
        }
      }
      if (phase === 'sleep') return { name: 'sleep', phase, time, ...nap.sample(time) };
      const eye = face.sample(time, false);
      return {
        name: 'stand',
        phase,
        time,
        eye,
        ...ears(),
        tail: Math.sin(age * 0.0033) * Math.min(1, age / 450),
      };
    }
    due = 5200 + random() * 2200;
    return {
      tick,
      act,
      sample,
      hold,
      release,
      get automatic() {
        return automatic;
      },
    };
  }
  return { track, lower, rise, stretch, riseStretch, duration };
})();
