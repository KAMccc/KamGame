// Uses the simulation clock so pausing and slow motion also affect idle poses.
// Never touch s.seed here. Only the puzzle may draw from its RNG.
const rests = (() => {
  const lengths = [
    [1780, 1370],
    [1430, 1780],
    [1370, 1640],
    [1550, 1690],
  ];
  const captions = [
    ['打个盹', '举爪欢呼'],
    ['伏低观察', '纸鱼环游'],
    ['运球热身', '高抛接球'],
    ['抱熊蹭蹭', '举高高'],
  ];
  const last = [-1, -1, -1, -1];
  let cat = -1,
    nextAt = 0,
    since = 0,
    which = -1;
  const wait = () => 3000 + 4000 * Math.random();
  function reset() {
    cat = active;
    which = -1;
    nextAt = now + wait();
  }
  function update() {
    if (attack || over) return;
    if (cat !== active) {
      reset();
      return;
    }
    if (which < 0 && now >= nextAt) {
      which = last[cat] < 0 ? Math.floor(Math.random() * 2) : 1 - last[cat];
      last[cat] = which;
      since = now;
    }
    if (which >= 0 && now >= since + lengths[cat][which]) reset();
  }
  const tail = [
    [47, 246, 'M15 247H65L101 224V181H15Z'],
    [40, 231, 'M22 232H57L88 218V175H22Z'],
    [63, 261, 'M40 262H82L91 237V222H40Z'],
    [62, 305, 'M32 306H72L75 289L82 269H32Z'],
  ].map(([x, y, d]) => [x, y, new Path2D(d)]);
  function restingBody(id, t) {
    const phase = (t * tau) / [2740, 2390, 2130, 2570][id] + id * 1.71;
    const breath = sin(phase),
      pivot = id === 2 ? 151 : 121;
    const body = () => {
      if (id === 0) tiger(0, 123, 344);
      else if (id === 1) sprite(0, 121, 344);
      else pose(id === 2 ? 'idle' : 'hug', 121, 344);
    };
    c.save();
    c.translate(pivot, 344);
    c.rotate(0.009 * sin(phase + 0.72));
    c.scale(1 - 0.005 * breath, 1 + 0.018 * breath);
    c.translate(-pivot, -344);
    // Rotate the tip about a section of the tail separated from both ears and cape.
    const [x, y, tip] = tail[id],
      mask = new Path2D(tip);
    mask.rect(-10, 72, 309, 292);
    c.save();
    c.clip(mask, 'evenodd');
    body();
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate((0.118 * sin(phase * 1.36) + 0.049 * sin(phase * 2.72 + 0.8)) * (id === 3 ? 0.61 : 1));
    c.translate(-x, -y + 2.6);
    c.clip(tip);
    body();
    c.restore();
    c.restore();
  }
  function orangePose(n, x, y, ph, strength = 1) {
    const idx = [1, 3, 5].indexOf(n);
    flex(['crouch', 'cheer', 'nap'][idx], () => tiger(n, 121, 344, [0.99, 0.98, 0.975][idx]), ph, strength, x, y);
  }
  function gingerRest(v, u) {
    if (v === 0) {
      const k = unit(u, 0.16, 0.84);
      if (u < 0.16 || u > 0.84) orangePose(1, 123, 345, 8 * u);
      else {
        const flutter = 1.16 * gate(k, 0, 1, 0.26);
        c.save();
        c.translate(122, 345);
        c.scale(1, 1 + 0.029 * sin(k * tau * 1.6));
        c.translate(-122, -345);
        orangePose(5, 121, 345, tau * k * 1.96 + 0.29, flutter);
        c.restore();
        for (let i = 0; i < 2; i++) {
          const a = unit(u, 0.22 + i * 0.15, 0.59 + i * 0.15);
          fade(0.76 * arc(a), () => txt('z', 209 + 11 * sin(4 * a), 294 - 54 * a, 15 + 10 * a, '#83573e', 3));
        }
      }
    } else {
      const hop = arc(unit(u, 0.15, 0.43)),
        second = arc(unit(u, 0.49, 0.78));
      if (u < 0.15 || u > 0.84) orangePose(1, 123, 345, u * tau);
      else orangePose(3, 119 + 4 * sin(u * 12), 345 - 25 * hop - 14 * second, u * tau * 2.5 - 0.85, 1.18);
      for (let i = 0; i < 2; i++) {
        let p = unit(u, 0.19 + i * 0.31, 0.46 + i * 0.31);
        fade(arc(p), () => spark(200 + i * 10, 190 - 31 * p, 8 + 3 * arc(p), 0.3 + p * 0.5, '#eea83a'));
      }
    }
  }
  function moonRest(v, u) {
    if (!v) {
      const f = sin(u * PI),
        peek = sin(u * 4 * PI);
      c.save();
      c.translate(121, 344);
      c.scale(1 + 0.009 * f, 1 - 0.044 * f + 0.026 * peek);
      c.translate(-121, -344);
      flex('stalk', () => sprite(1, 121, 344), u * PI * 3.8 - 0.62, 0.86 * f);
      c.restore();
      for (let j = 0; j < 2; j++) {
        const p = unit(u, 0.26 + j * 0.36, 0.48 + j * 0.36);
        fade(arc(p), () => spark(232, 272 - 15 * p, 8, 0.3, '#63afd1'));
      }
      return;
    }
    const p = smooth(unit(u, 0.1, 0.93)),
      a = 1.6 * PI + tau * p;
    const x = 132 + 101 * cos(a),
      y = 226 + 64 * sin(a);
    const fish = () => {
      const side = sin(a) < 0 ? 1 : -1;
      fade(gate(u, 0.065, 0.94, 0.097), () => {
        c.save();
        c.translate(x, y);
        c.scale(side, 1);
        magic(4, 0, 0, 0.65 + 0.12 * sin(a), 0.35 * cos(a) * side);
        c.restore();
        spark(x - 26 * side, y + 9, 4, 0.25, '#ebab2c');
      });
    };
    if (sin(a) < 0) fish();
    flex('casting', () => magic(1, 121, 344, 0.94), u * PI * 3.3, 0.96, 122, 344, -0.022 * sin(u * tau));
    if (sin(a) >= 0) fish();
  }
  function swayPose(name, phase, x, angle = 0) {
    flex(name, () => pose(name, 121, 344), phase, 1, x, 344, angle);
  }
  function ballRest(v, u) {
    const phase = tau * u * (v ? 1.35 : 2) + 0.3;
    if (v === 0) {
      let a = u < 0.53 ? u / 0.53 : (u - 0.53) / 0.47;
      let x = 152 + 24 * sin(PI * u),
        y = 316 - (u < 0.53 ? 56 : 40) * arc(a);
      if (a < 0.06 || a > 0.94) swayPose('scoop', phase, 121);
      else swayPose(a < 0.47 ? 'bat' : 'ready', phase, 121, 0.014 * sin(a * tau));
      ball(x, y, 2.2 * sin(PI * u));
    } else {
      const p = unit(u, 0.14, 0.83),
        x = 154 + 88 * (1 - (2 * p - 1) ** 4),
        y = 316 - 165 * arc(p);
      if (u < 0.14 || u > 0.83) swayPose('scoop', phase, 120);
      else if (p < 0.25 || p > 0.8) swayPose('bat', phase, 121, 0.024 * sin(u * tau));
      else swayPose('ready', phase, 118 - 6 * arc(p), -0.033 * arc(p));
      ball(x, y, p * tau);
      fade(arc(unit(u, 0.39, 0.62)), () => spark(x + 27, y - 18, 9, 0.19, '#e8a533'));
    }
  }
  function plushRest(v, u) {
    if (!v) {
      swayPose('cuddle', u * PI * 3.4 + 0.4, 121, 0.035 * sin(u * PI * 3) * sin(PI * u));
      for (let i = 0; i < 2; i++) {
        const a = unit(u, 0.08 + i * 0.26, 0.59 + i * 0.26);
        fade(arc(a), () => heart(197 + i * 14 + 10 * a, 210 - 58 * a, 8 + 4 * a, 0.22 + 0.17 * sin(a * 6)));
      }
    } else {
      const lift = unit(u, 0.18, 0.8);
      if (u < 0.18 || u > 0.8) swayPose('push', u * PI * 3, 119, -0.046 * arc(u));
      else {
        swayPose('wind', u * PI * 3, 120, 0.052 * sin(lift * PI * 3) * sin(lift * PI));
        for (let j = 0; j < 2; j++) {
          const a = unit(u, 0.23 + 0.21 * j, 0.53 + 0.21 * j);
          fade(arc(a), () => heart(54 + 98 * j, 154 - 31 * a, 9, 0.3 - j * 0.6));
        }
      }
    }
  }
  function paintIdle(id, v, ms, time) {
    const u = v < 0 ? 0 : sat(ms / lengths[id][v]);
    oval(121, 344, id === 1 ? 86 : 70, 7, '#97603431');
    if (v < 0 || u === 0 || u >= 1) {
      restingBody(id, time);
      return;
    }
    // Anticipation and settle over the planted feet.
    c.save();
    c.translate(121, 344);
    const b = arc(unit(u, 0, 0.095)) + arc(unit(u, 0.91, 1));
    c.scale(1 + 0.019 * b, 1 - 0.048 * b);
    c.translate(-121, -344);
    if (u < 0.049 || u > 0.955) restingBody(id, time);
    else [gingerRest, moonRest, ballRest, plushRest][id](v, unit(u, 0.049, 0.955));
    c.restore();
  }
  function draw() {
    paintIdle(active, cat === active ? which : -1, now - since, now);
  }
  return { reset, update, draw, paintIdle, lengths, captions, state: () => ({ cat, nextAt, since, which }) };
})();
