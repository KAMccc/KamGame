function start(i) {
  if (attack || paused || over) return;
  const g = group(s.b, i);
  if (g.length < 2) {
    wrong = i;
    badtime = now;
    tone(0, 170, 90, 0.13, 0.085);
    return;
  }
  const old = s.b.slice(),
    cat = old[i],
    before = active,
    delay = cat === before ? 0 : 288;
  const k = which(g.length),
    from = drop(s, g),
    d = damage(g.length);
  active = cat;
  const times = marks[cat][k];
  const hits = times.map((t, j) => ({
    t,
    d: Math.floor((d * (j + 1)) / times.length) - Math.floor((d * j) / times.length),
    done: false,
  }));
  attack = { old, g, cat, before, delay, k, hits, i, from, t: now, d, prev: s.hp, slam: d >= 10 };
  s.turn++;
  s.moves--;
  badtime = -5000;
  for (let j = 0; j < Math.min(5, g.length); j++) tone(0.03 * j, 390 + j * 78, 630 + j * 98, 0.12, 0.052);
}
function tick(dt) {
  if (paused || over) return;
  now += dt;
  if (attack) {
    const a = attack,
      t = now - a.t - a.delay,
      k = a.k;
    if (t >= 95 && !a.began) {
      a.began = true;
      tone(0, active ? 160 : 91, active ? 670 : 322, k > 1 ? 0.39 : 0.15, 0.075, 'triangle');
      if (k === 4) {
        tone(0.08, 74, 145, 0.72, 0.13);
        tone(0.14, 330, 660, 0.62, 0.055);
      }
    }
    if (k === 1 && active === 1 && t >= 297 && !a.dive) {
      a.dive = true;
      tone(0, 1160, 192, 0.195, 0.089, 'triangle');
      tone(0.021, 708, 120, 0.19, 0.044);
    }
    if (k === 4 && t > 630 && !a.chime) {
      a.chime = true;
      (active === 3
        ? [523, 659, 784, 988, 1175, 1568]
        : active === 2
          ? [196, 294, 392, 587, 784, 1175]
          : active
            ? [392, 523, 659, 784, 1046, 1320]
            : [146, 196, 220, 294, 370, 440]
      ).forEach((f, i) => tone(0.074 * i, f, f * 1.015, 0.56, 0.08, active ? 'sine' : 'triangle'));
    }
    if (k === 4 && t > 1240 && !a.fall) {
      a.fall = true;
      tone(0, active ? 1150 : 740, 77, 0.35, 0.165, 'triangle');
    }
    a.hits.forEach((h, j) => {
      if (t >= h.t - 109 && !h.cast) {
        h.cast = true;
        tone(0, active ? 780 : 485, k === 2 && active ? 1150 : 106, 0.148, 0.086, 'triangle');
      }
      if (t < h.t || h.done) return;
      h.done = true;
      h.hp0 = s.hp;
      s.hp = Math.max(0, s.hp - h.d);
      tone(0, active ? 217 : 142, 39, k === 4 ? 0.6 : 0.26, k === 4 ? 0.35 : 0.25);
      tone(0.008, active ? 947 + j * 120 : 548 + j * 35, active ? 306 : 97, 0.117, 0.12, 'triangle');
      if (active > 1) {
        const f = (active === 2 ? 502 : 803) * 1.13 ** j;
        tone(0.012, f, active === 2 ? f * 0.44 : f * 1.15, 0.24, 0.12, active === 2 ? 'triangle' : 'sine');
      } else if (k === 2 || k === 3)
        tone(0.02, active ? [658, 784, 988, 1318][j] : 167, active ? [658, 784, 988, 1318][j] : 68, 0.28, 0.103);
      if (k === 4 || k === 1) {
        tone(0.063, 117, 32, 0.43, 0.21, 'triangle');
        tone(0.09, active ? 1568 : 295, active ? 784 : 71, 0.5, 0.08);
      }
    });
    if (t >= durations[active][k]) {
      attack = null;
      started = now;
      duo.rests.reset();
      finishTurn();
    }
  }
  if (!attack && !over && queue >= 0) {
    const i = queue;
    queue = -1;
    start(i);
  }
  duo.rests.update();
}
