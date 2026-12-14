// All positions below are relative to the two-pet stage, ground at y = 278.
const stars = [
  [0, 0, 603, 585, 309, 321],
  [640, 0, 606, 627, 931, 315],
  [0, 660, 606, 488, 295, 1099],
  [625, 657, 628, 590, 918, 1204],
];
function key(i, x, y, w, angle = 0, flip = 1) {
  const box = stars[i],
    sc = w / box[2];
  stamp(A.finals, box, x, y, sc * flip, angle, sc);
}
function enter(id, x, y, z, left) {
  c.save();
  c.translate(x, y);
  c.scale(left ? -z : z, z);
  if (id === 3) pose('run', 0, 0, -0.09);
  else {
    pose('hop', 0, 0, 0.08);
    ball(30, -18, 0.36, 24);
  }
  c.restore();
}
const paths = [
  [
    [107, 154, 249],
    [355, 365, 212],
    [500, 245, 66],
    [673, 365, 194],
    [818, 153, 220],
    [991, 365, 231],
    [1310, 154, 250],
  ],
  [
    [114, 148, 250],
    [381, 364, 214],
    [502, 217, 69],
    [624, 366, 201],
    [745, 408, 56],
    [867, 372, 194],
    [1013, 226, 145],
    [1190, 369, 226],
    [1542, 154, 250],
  ],
];
function track(keys, t) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  let [a, x, y] = keys[i - 1],
    [b, X, Y] = keys[i],
    f = unit(t, a, b);
  return [lerp(x, X, f), lerp(y, Y, f) - arc(f) * (i === keys.length - 1 ? 67 : 11)];
}
function lightning(x, y, X, Y, t, n) {
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 1; i <= 9; i++) {
    const p = i / 9,
      r = sin(i * 78 + Math.floor(t / 38) * 5 + n) * 13 * arc(p);
    c.lineTo(lerp(x, X, p) + r, lerp(y, Y, p) + 0.8 * r);
  }
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = '#74ff8a';
  c.stroke();
  c.strokeStyle = '#ffffcf';
  c.lineWidth = 1.8;
  c.stroke();
}
function volley(t, z) {
  const keys = paths[z],
    last = keys.at(-2)[0],
    time = (v) => track(keys, v);
  const [x, y] = time(t),
    [px, py] = time(t - 16);
  const jump = z ? arc(unit(t, 813, 1180)) : arc(unit(t, 352, 687));
  const lunge = arc(unit(t, 91, 355)),
    p = unit(t, last + 85, last + 300);
  let X = 117 + 36 * lunge + 37 * jump - 14 * arc(p);
  shadow(X, 1 - 0.24 * jump);
  if (t < 100 || t > last + 270) pose('scoop', X);
  else if (t < 265) pose('down', X);
  else if (jump > 0.25) {
    if (z) key(0, X, 196 - 66 * jump, 164, -0.34 + 0.73 * unit(t, 822, 1152));
    else pose('leap', X, 278 - 69 * jump, 0.13);
  } else if ((t > 735 && t < 915 && !z) || (z && t > 295 && t < 664)) {
    key(2, X - 24, 274 - 18 * sin(unit(t, 300, 650) * PI), 183, -0.07);
  } else pose('ready', X, 278, -0.04);
  if (t > 136 && t < last + 96) {
    if (z) {
      let [X, Y] = time(t - 170);
      lightning(X, Y, x, y, t, 2);
      lightning(X - 12, Y + 6, x, y, t, 9);
      for (let j = 1; j <= 4; j++) {
        let [a, b] = time(t - 42 * j);
        fade(0.27 - j * 0.045, () => ball(a, b, t * 0.02, 25 - j));
      }
    }
    ribbon(time, t, z ? 108 : 72, z ? 23 : 17, [
      [-1, 1, '#008d6d'],
      [-0.8, 0.55, '#94ef59'],
      [-0.44, 0.1, '#fff9a4'],
    ]);
    fx(0, x, y, z ? 115 : 83, Math.atan2(y - py, x - px));
    halo(x, y, 49, '#dcff93');
  }
  ball(x, y, (t - 107) * 0.019, 26 + (z ? 3 : 0));
}
function rally(t, parade) {
  if (parade) return march(t);
  const shot = 961,
    r = unit(t, shot + 73, shot + 390);
  let x = 121 - 18 * arc(unit(t, 0, 272));
  shadow(x);
  if (t < 100) pose('hug', x);
  else if (t < 230) pose('wind', x, 278, -0.09);
  else if (t < 352) pose('toss', x, 278, -0.1);
  else if (r < 0.63) key(3, x, 278, 184 + 6 * sin(t * 0.02), sin(t * 0.021) * 0.055);
  else if (r < 0.94) pose('toss', x, 278, -0.04);
  else pose('cuddle', x);
  if (t < 230 || r >= 0.94) return;
  {
    const m = [501, 710, 961];
    let age = t - m[0];
    for (const at of m) if (t >= at - 126) age = t - at;
    const u = unit(t, 230, 501),
      p = unit(t, shot + 70, shot + 364);
    const jab = arc(unit(age, -106, 129)),
      cx = lerp(120, 262, out(u)) + 43 * jab - 128 * p,
      cy = lerp(94, 212, u) - 72 * arc(u) - 21 * jab - 71 * arc(p);
    const size = 75 + 61 * u - 74 * p;
    if (u < 1) fade(arc(u), () => fx(3, cx, cy, 108, -0.39 + u));
    shadow(cx, 0.5 * u);
    bear(cx, cy, -0.21 + 0.38 * jab + 0.39 * p, size, age > -65 && age < 83);
  }
}
function backdrop(id, k, t) {
  if (k !== 2 && k !== 3) return;
  fade((k === 3 ? 0.95 : 0.56) * gate(t, 25, durations[id + 2][k] - 42, 213), () => {
    let g = c.createLinearGradient(0, 77, 0, 350);
    g.addColorStop(0, id ? '#593e85' : '#0d4248');
    g.addColorStop(1, id ? '#ffc3d5' : '#61bd89');
    c.fillStyle = g;
    c.fillRect(0, 77, 520, 281);
    for (let i = 0; i < 26; i++) {
      const x = (i * 123 + t * (id ? 0.04 : 0.46)) % 556,
        y = 88 + ((i * 61) % 260);
      if (!id) streak(x - 70, y + 18, x, y, 1 + (i % 3), '#f4ffab83');
      else if (i % 2) heart(x, y + 10 * sin(t * 0.004 + i), 4 + (i % 7), 0.29);
      else spark(x, y, 3 + (i % 5), t * 0.002, '#fff6bc');
    }
  });
}
function play(id, k, t) {
  c.save();
  c.translate(0, 66);
  if (k === 0) (id ? push : serve)(t);
  else if (k === 1) (id ? toss : spike)(t);
  else if (k === 2 || k === 3) (id ? rally : volley)(t, k - 2);
  else if (!id) {
    shadow(121);
    if (t < 190 || t > 1900) pose('idle', 121);
    else if (t < 508) pose('scoop', 121);
    else key(2, 141, 278, 202);
  }
  if (k >= 0 && k < 4)
    for (const [j, h] of attack.hits.entries()) {
      const q = t - h.t,
        final = j === attack.hits.length - 1;
      if (q < 0 || q > 570) continue;
      const x = id ? (k === 0 ? 363 : 389) : k === 0 ? 373 : 386,
        y = k < 2 ? (id ? 205 : k ? 239 : 216) : id ? 199 : paths[k - 2][j * 2 + 1][2];
      hit(id, k === 1 || (k > 1 && final) ? 2 : 1, q, x, y);
      if (!id && k === 3 && q < 118) lightning(330 + cos(t * 0.04) * 44, 83 + j * 25, x, y, t, j);
    }
  c.restore();
}
function finale(id, t) {
  const at = id ? 1550 : 1560,
    age = t - at,
    u = unit(t, 283, at),
    power = unit(t, 1140, at),
    send = power ** 2;
  fade(gate(t, id ? 278 : 196, at + 43, 198), () => {
    let g = c.createLinearGradient(0, 0, 0, 1024);
    for (let [p, col] of id
      ? [
          [0, '#392463'],
          [0.38, '#a361a1'],
          [0.71, '#fa9fae'],
          [1, '#ffdfaf'],
        ]
      : [
          [0, '#062139'],
          [0.47, '#0a7164'],
          [0.8, '#36aa76'],
          [1, '#082e37'],
        ])
      g.addColorStop(p, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 520, 1024);
    halo(260, 483, 383, id ? '#fff5b5' : '#bcff75');
    for (let i = 0; i < 58; i++) {
      let a = i * 2.4 + 0.002 * t,
        r = 54 + ((i * 75 + t * 0.34) % 654);
      let x = 260 + r * cos(a),
        y = 459 + r * sin(a);
      if (id) {
        if (i % 3) heart(x, y, 6 + (i % 17), a * 0.2);
        else spark(x, y, 13, a, '#fff4c2');
      } else streak(x, y, x + cos(a) * 137, y + sin(a) * 137, (i % 3) + 2, i % 2 ? '#99fe7d' : '#f9ffc2');
    }
    if (id) {
      for (let i = 0; i < 4; i++) fx(5, 60 + i * 137, 853 + 39 * cos(i + t * 0.002), 346, 0.05 * sin(i));
    } else {
      for (let i = 0; i < 6; i++) {
        let a = (i * tau) / 6 + t * 0.003;
        lightning(
          260 + cos(a) * 207,
          472 + sin(a) * 207,
          260 + cos(a + 0.75) * 327,
          472 + sin(a + 0.75) * 327,
          t,
          i,
        );
      }
    }
    fade(gate(t, id ? 535 : 289, 1430, 130), () => {
      txt(id ? '巨 熊 抱 抱' : '超级世界波', 260, 116, id ? 62 : 56, id ? '#81305d' : '#13574a', 9);
      txt(attack.g.length + ' 只' + names[id + 2] + '合击', 260, 901, 29, id ? '#783250' : '#044737', 6);
    });
    const size = 86 + 340 * ease((t - 296) / 530) + 90 * unit(t, 787, 1160) ** 2;
    if (!id) key(0, 222 - 38 * u, 469 - 33 * arc(u), size, -0.51 + 0.71 * u);
  });
  if (!id)
    fade(gate(t, 523, 1674, 110), () => {
      let x = lerp(373, 387, send),
        y = lerp(491 + 78 * (1 - u), 293, send),
        r = 29 + 48 * ease((t - 516) / 530) + 119 * sin(PI * power) - 22 * send;
      halo(x, y, r * 1.65, '#ddff8a');
      fx(0, x, y, 4 * r, -1.05);
      ball(x, y, t * 0.013, r);
      for (let j = 0; j < 4; j++) {
        let a = t * 0.006 + j * 1.57;
        lightning(
          x + r * cos(a),
          y + r * sin(a),
          x + r * 1.19 * cos(a + 0.93),
          y + r * 1.19 * sin(a + 0.93),
          t,
          j,
        );
      }
    });
  if (id) mount(t);
  const burst = age - (id ? 248 : 0);
  if (burst >= 0) {
    const q = unit(burst, 0, 575);
    fade(1 - q, () => {
      halo(378, 293, 282, id ? '#ffbee7' : '#ceffa6');
      fx(id ? 5 : 2, 352, 371, 180 + (id ? 216 : 431) * out(q));
      fx(id ? 4 : 1, 378, 283, 90 + (id ? 163 : 382) * out(q), q * 0.8);
      for (let i = 0; i < 48; i++) {
        const a = i * 2.4,
          r = (88 + i * 13) * out(q) + (id ? 83 : 41),
          x = 378 + r * cos(a),
          y = 269 + r * sin(a) + 173 * q * q;
        if (id && i % 3) heart(x, y, 5 + (i % 11), a + q);
        else spark(x, y, 6 + (i % 11), a + q, id ? '#fffbea' : '#fff69e');
      }
    });
  }
}
return { play, enter, backdrop, finale, rests };
