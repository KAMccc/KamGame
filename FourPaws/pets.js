const { sin, cos, PI } = Math,
  sat = (u) => Math.min(1, Math.max(0, u)),
  unit = (t, a, b) => sat((t - a) / (b - a)),
  lerp = (a, b, u) => a + (b - a) * u,
  out = (u) => u * (2 - u),
  smooth = (u) => u * u * (3 - 2 * u),
  arc = (u) => 4 * u * (1 - u);
const floor = 278;
const frames = {
  idle: [256, 478, 0.455],
  ready: [256, 479, 0.39],
  bat: [256, 479, 0.387],
  down: [256, 479, 0.397],
  hop: [256, 479, 0.39],
  hug: [256, 478, 0.436],
  push: [256, 479, 0.441],
  run: [256, 479, 0.43],
  scoop: [245, 466, 0.443, 0, 0, 485, 489],
  leap: [755, 458, 0.416, 530, 0, 466, 485],
  spike: [1280, 464, 0.404, 1030, 0, 502, 490],
  cuddle: [240, 995, 0.418, 0, 528, 470, 496],
  wind: [738, 995, 0.425, 499, 493, 475, 531],
  toss: [1265, 989, 0.405, 990, 530, 546, 494],
};
function stamp(im, r, x, y, s, a = 0, sy = s) {
  const [l, t, w, h, ax, ay] = r;
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, sy);
  c.drawImage(im, l, t, w, h, l - ax, t - ay, w, h);
  c.restore();
}
function pose(key, x, y = floor, a = 0) {
  const [ax, ay, s, l = 0, t = 0, w = 512, h = 512] = frames[key];
  stamp(A[key] || A.poses2, [l, t, w, h, ax, ay], x, y, s, a);
}
function fade(alpha, fn) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= sat(alpha);
  fn();
  c.restore();
}
function shadow(x, z = 1) {
  c.fillStyle = '#9050272e';
  c.beginPath();
  c.ellipse(x, floor, 65 * z, 7 * z, 0, 0, tau);
  c.fill();
}
function ball(x, y, a = 0, r = 28) {
  stamp(A.ball, [0, 0, 256, 256, 128, 127], x, y, r / 120, a);
}
function bear(x, y, a, s, punch) {
  let l = punch ? 887 : 0;
  stamp(A.bear, [l, 0, 887, 887, l + (punch ? 354 : 426), 436], x, y, s / 800, a);
}
function heart(x, y, r, angle) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 20, r / 20);
  c.fillStyle = '#ed6486';
  c.beginPath();
  c.moveTo(0, 18);
  c.bezierCurveTo(-39, -5, -12, -28, 0, -11);
  c.bezierCurveTo(12, -28, 39, -5, 0, 18);
  c.fill();
  c.restore();
}
const brush = [
  [0, 85, 520, 330, 466, 258],
  [524, 0, 492, 486, 762, 245],
  [1024, 0, 512, 475, 1263, 405],
  [0, 540, 520, 450, 462, 755],
  [526, 516, 486, 491, 779, 742],
  [1020, 520, 516, 480, 1266, 928],
];
function fx(k, x, y, width, a = 0) {
  stamp(A.ink, brush[k], x, y, width / 512, a);
}
function serve(t) {
  let u = unit(t, 0, 100),
    p = unit(t, 100, 344),
    b = unit(t, 388, 804);
  let x = 121 - 9 * u + 38 * out(unit(t, 100, 200)) - 29 * smooth(unit(t, 410, 750));
  shadow(x);
  pose(t < 100 ? 'scoop' : t < 360 ? 'down' : t < 480 ? 'bat' : t < 758 ? 'ready' : 'scoop', x, 278);
  let bx = 153 - 5 * u + 210 * p - 205 * b * b,
    by = 250 - 32 * p - 15 * arc(p) + 32 * b - 57 * arc(b);
  fade(arc(p) ** 0.45, () => fx(0, bx - 6, by, 130 * out(p) + 15, -0.18 + 0.28 * p));
  ball(bx, by, p * 6.6 - b * 6.6);
}
function spike(t) {
  let wind = unit(t, 0, 140),
    leap = unit(t, 140, 452),
    strike = unit(t, 452, 645),
    fall = unit(t, 705, 940),
    back = unit(t, 970, 1250);
  const x = 121 - 13 * wind + 86 * out(leap) + 54 * strike - 127 * smooth(back),
    y = 278 - 76 * out(leap) + 50 * strike ** 2 + 26 * fall - 29 * arc(back);
  shadow(x, 0.98 - (278 - y) / 245);
  if (t < 140) pose('scoop', x, y);
  else if (t < 231) pose('hop', x, y, -0.13);
  else if (t < 465) pose('leap', x, y, -0.04);
  else if (t < 745) pose('spike', x, y, -0.18 + 0.25 * out(unit(t, 464, 600)));
  else if (t < 830) pose('down', x, y);
  else if (t < 970) pose('scoop', x, y);
  else if (t < 1150) pose('hop', x, y, 0.1);
  else pose('scoop', x, y);
  // Toss, apex, claw contact, deflection, and return to the ball-side paw.
  const a = unit(t, 96, 392),
    h = unit(t, 392, 500),
    p = unit(t, 500, 645),
    r = unit(t, 710, 1210);
  let bx = 154 - 6 * wind + 133 * out(a) + 4 * h + 87 * p - 218 * r * r,
    by = 250 - 181 * a - 44 * arc(a) + 143 * smooth(h * h) + 24 * p + 14 * r - 90 * arc(r);
  fade(unit(t, 356, 445) * (1 - unit(t, 465, 564)), () => spark(bx + 18, by - 21, 11, 0.15, '#fff49f'));
  fade(unit(t, 495, 551) * (1 - unit(t, 643, 702)), () => fx(0, bx, by, 58 + 70 * p, 0.23));
  ball(bx, by, 4 * a + 3 * p - 7 * r, 28 + 4 * p - 4 * r);
}
function push(t) {
  const u = unit(t, 0, 105),
    p = unit(t, 105, 335),
    b = unit(t, 401, 832);
  const x = 121 - 13 * u + 164 * smooth(p) - 151 * smooth(b),
    y = 278 - 24 * arc(p) - 36 * arc(b);
  shadow(x, 1 - (278 - y) * 0.006);
  if (t < 105) pose('hug', x, 278, -0.08 * u);
  else if (t < 245) pose('run', x, y, 0.11);
  else if (t < 518) pose('push', x, y, 0.015);
  else if (t < 761) pose('run', x, y, -0.09);
  else pose('hug', x, 278);
  fade(arc(p), () => fx(3, x - 9, y - 59, 110, -0.08));
}
function toss(t) {
  const u = unit(t, 0, 175),
    wind = unit(t, 175, 351),
    release = unit(t, 351, 459),
    fly = unit(t, 393, 645),
    b = unit(t, 733, 1136);
  let x = 121 - 8 * u - 10 * wind + 49 * out(release) - 31 * smooth(b);
  shadow(x);
  if (t < 160) pose('cuddle', x, 278, -0.03);
  else if (t < 393) pose('wind', x, 278, -0.105 * wind + 0.16 * release);
  else if (t < 1136) pose('toss', x, 278, -0.235 * (1 - out(fly)) + 0.066 * arc(fly) - 0.04 * b);
  else pose('cuddle', 121, 278, 0.035 * sin((t - 1136) * 0.017));
  if (t < 393 || t >= 1136) return;
  const bx = 118 + 219 * out(fly) - 145 * b,
    by = 92 + 117 * fly - 88 * arc(fly) - 13 * b - 98 * arc(b);
  fade(unit(t, 468, 548) * (1 - unit(t, 630, 721)), () =>
    fx(3, bx - 7, by, 92 + 54 * fly, Math.atan2(117 - 352 * (1 - 2 * fly), 300 * (1 - fly) + 65)),
  );
  bear(bx, by, 1.01 - 0.63 * out(fly) - 0.45 * b, 77 + 49 * out(fly) - 52 * b, t > 542 && t < 820);
}
function hit(id, k, q, x, y) {
  const heavy = k === 2,
    base = id ? 3 : 0;
  if (q < 0 || q > 590) return;
  const u = unit(q, 0, heavy ? 342 : 207),
    r = unit(q, 0, heavy ? 560 : 367);
  if (heavy) fade((1 - u * u) * 0.95, () => fx(base + 2, x, 282, 101 + 147 * out(u)));
  fade(1 - smooth(unit(u, 0.28, 1)), () =>
    fx(base + 1, x, y, (heavy ? 149 : 102) * (0.56 + 0.58 * out(sat(u * 2))), 0.21 * u),
  );
  for (let i = 0; i < (heavy ? 13 : 6); i++) {
    const a = i * 2.396 + 1.28,
      l = (34 + ((i * 43) % 85)) * (heavy ? 1 : 0.7),
      v = out(r);
    const px = x + l * v * cos(a),
      py = y + l * v * sin(a) - 49 * arc(r) + r * r * 48;
    fade(1 - r * r, () =>
      id && i % 3 === 0
        ? heart(px, py, 7 * (1 - r * r), a * 0.2)
        : spark(px, py, (4 + (i % 6)) * (1 - r * r), a + r, i % 2 ? '#fffad2' : id ? '#ec73ab' : '#1b9776'),
    );
  }
}
