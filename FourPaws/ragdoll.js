// Atlas anchors are the planted paw or the centre of the cat in flight.
const steps = [
  [0, 0, 510, 503, 244, 485],
  [523, 0, 477, 501, 715, 479],
  [1034, 0, 494, 488, 1281, 440],
  [0, 555, 500, 466, 253, 937],
  [524, 511, 498, 513, 786, 732],
  [1033, 543, 503, 478, 1290, 946],
];
function dance(i, x, y, angle = 0, scale = 1, flip = false) {
  const size = scale * [0.386, 0.391, 0.391, 0.408, 0.401, 0.417][i];
  stamp(A.parade, steps[i], x, y, flip ? -size : size, angle, size);
}
function march(t) {
  const beats = marks[3][3];
  const x = 112 + 49 * smooth(unit(t, 262, 940)) - 40 * smooth(unit(t, 1170, 1510));
  const beat = t < 565 ? 0 : t < 794 ? 1 : t < 1018 ? 2 : 3;
  const phase = unit(t, beats[beat] - 116, beats[beat] + 116),
    step = arc(phase);
  const leap = arc(unit(t, 1010, 1300)),
    hop = arc(unit(t, 1340, 1540));
  shadow(x, 1 - 0.34 * leap - 0.18 * hop);
  if (t < 92) pose('hug', 121 - 9 * unit(t, 0, 92));
  else if (t < 215) pose('wind', 112, 278, -0.096 + 0.16 * unit(t, 92, 215));
  else if (t < 338) pose('toss', 112, 278, -0.22 + 0.25 * out(unit(t, 215, 338)));
  else if (t < 565) dance(0, x, 278 - 12 * step, -0.1 + 0.16 * phase);
  else if (t < 794) {
    dance(1, x, 278 - 22 * step, 0.08 - 0.16 * phase);
    if (t > 664) fade(arc(unit(t, 664, 794)), () => heart(x + 73, 169 - 47 * phase, 13, 0.2));
  } else if (t < 962) key(3, x, 278 - 10 * step, 182, -0.12 + 0.23 * phase);
  else if (t < 1028) dance(3, x, 278);
  else if (t < 1300) dance(2, x, 278 - 87 * leap, -0.18 + 0.31 * unit(t, 1028, 1300));
  else if (t < 1398) dance(5, x, 278);
  else if (t < 1530) dance(0, x, 278 - 23 * hop, -0.08);
  else pose('cuddle', 121);
  // Each bear passes on the enemy side, clear of the leader's face.
  for (let j = 0; j < beats.length; j++) {
    const dt = t - beats[j],
      span = j === 0 ? 239 : 277;
    if (dt < -span || dt > 163 || (j === 3 && t >= 1220)) continue;
    const u = unit(dt, -span, 0),
      p = unit(dt, 0, 163);
    const size = 73 + 37 * u + 9 * j;
    const X = (j ? 201 : 112) + (j ? 122 : 211) * out(u) + (j === 3 ? 22 : 209) * p;
    const Y =
      lerp(j ? 255 : 88, 206, u) - (j === 0 ? 55 : j === 1 ? 50 : j === 2 ? 96 : 147) * arc(u) - 42 * arc(p);
    fade((j === 3 ? 1 : 1 - p) * (j ? unit(u, 0, 0.24) : 1), () => {
      shadow(X, 0.42);
      if (j) fade((1 - unit(u, 0.19, 0.58)) * 0.9, () => fx(5, 226, 274, 114));
      fade(unit(u, 0.12, 0.52), () => fx(3, X - 21, Y + 13, 86 + 16 * j, -0.55 + u * 0.97));
      bear(X, Y, lerp(j ? -0.4 : 0.86, 0.2, u) + 0.11 * sin(u * PI * 2), size, u > 0.76);
    });
  }
  if (t >= 1220 && t < 1530) {
    const b = unit(t, 1220, 1530);
    bear(lerp(337, 171, b), 165 + 39 * b - 63 * arc(b), 0.37 - 0.48 * b, 137 - 61 * b, false);
  }
  fade(arc(unit(t, 1280, 1510)) * 0.71, () => fx(5, 132, 284, 94));
}
// The full screen renderer owns the cat at all times for this attack.
// No regular battle sprite is drawn underneath the mounted illustration.
function mount(t) {
  const hitTime = marks[3][4][0],
    release = hitTime + 248,
    board = 544;
  if (t < 0) return;
  if (t < board) {
    const h = unit(t, 180, board),
      j = unit(t, 262, board);
    if (t >= 180) {
      const X = lerp(104, 260, out(h)),
        Y = lerp(171, 507, h) - 145 * arc(h);
      halo(X, Y, 116, '#ffdee2');
      bear(X, Y, 0.73 * (1 - h), 74 + 218 * h * h, false);
    }
    fade(1 - j, () => {
      c.save();
      c.translate(0, 66);
      shadow(121, 1 - j * 0.6);
      c.restore();
    });
    if (t < 82) pose('hug', 121, 344);
    else if (t < 180) pose('wind', 115, 344, -0.12 + 0.15 * unit(t, 82, 180));
    else if (t < 262) dance(3, 118, 344);
    else {
      const X = lerp(118, 232, j),
        Y = lerp(282, 333, j) - 123 * arc(j);
      dance(4, X, Y, -0.16 + 0.63 * j, 1 - 0.21 * j);
    }
    return;
  }
  if (t < release) {
    const u = unit(t, board, hitTime),
      p = smooth(unit(t, 1220, hitTime));
    const x = lerp(260, 371, p),
      y = lerp(465 - 47 * arc(u), 232, p);
    const w = 377 + 62 * ease((t - board) / 413) + 58 * unit(t, 900, 1200) ** 2;
    if (t < hitTime) key(1, x, y, lerp(w, 245, p), -0.1 + 0.16 * u);
    else {
      const age = t - hitTime,
        grip = arc(unit(t, hitTime, release)),
        b = A.embrace;
      halo(x, y, 188, '#ffdda1');
      stamp(
        b,
        [0, 0, b.width, b.height, b.width * 0.51, b.height * 0.53],
        x - 14 * grip,
        y - 6 * grip,
        (237 + 38 * grip) / b.width,
        0.036 * cos(age * 0.03),
      );
      for (let i = 0; i < 8; i++)
        heart(x + sin(i * 2.4) * (121 + 18 * grip), y + cos(i * 2.4) * (109 + 24 * grip), 6 + 6 * grip, i * 0.14);
    }
    return;
  }
  const jump = unit(t, release, 2150),
    b = unit(t, release, 2265),
    land = unit(t, 2150, 2290);
  const x = lerp(353, 121, jump),
    y = lerp(157, 276, jump) - 71 * arc(jump);
  fade(jump, () => {
    c.save();
    c.translate(0, 66);
    shadow(x, 0.65 + jump * 0.35);
    c.restore();
  });
  if (t < 2150) dance(4, x, y, -0.16 - 0.85 * jump, 0.69 + 0.31 * jump, true);
  else if (t < 2265) dance(5, 121, 344, -0.03 * arc(land));
  else if (t < 2390) pose('cuddle', 121, 344, 0.03 * sin(land * PI));
  else pose('hug', 121, 344);
  if (t < 2265)
    bear(lerp(372, 169, b * b), lerp(248, 287, b) - 67 * arc(b), 0.48 * (1 - b), 187 - 112 * out(b), false);
}
