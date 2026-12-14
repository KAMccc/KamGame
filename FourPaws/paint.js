const cv = document.querySelector('canvas'),
  c = cv.getContext('2d', { alpha: false }),
  pic = new Image(),
  tau = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(x, 1)),
  mix = (x, y, t) => x + (y - x) * t,
  ease = (t) => 1 - (1 - clamp(t)) ** 3;
const box = (x, y, w, h, r, color, border) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (border) {
    c.strokeStyle = border;
    c.lineWidth = 2;
    c.stroke();
  }
};
function oval(x, y, w, h, color) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function txt(v, x, y, sz, fill = '#614027', outline = 0) {
  c.font = 'bold ' + sz + 'px KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  if (outline) {
    c.lineWidth = outline;
    c.strokeStyle = '#fff7de';
    c.strokeText(v, x, y);
  }
  c.fillStyle = fill;
  c.fillText(v, x, y);
}
// Hand-traced clipping paths and registration points on the unmodified illustration.
const poses = [
  [
    689,
    386,
    0.695,
    'M568 309Q570 289 581 278C528 233 570 170 614 180Q645 193 618 208C589 209 580 238 597 260Q640 211 700 246L717 234Q701 213 725 168Q736 160 768 201Q790 163 795 171L807 213Q832 228 824 265Q818 283 791 291L775 307L769 349Q771 359 784 369Q789 385 760 382L741 354L735 371Q745 391 709 385L697 342L666 341L655 351Q655 362 668 371Q673 385 641 380L628 352L614 358Q606 365 615 378Q610 390 582 382Q580 351 593 337Q599 301 611 293L597 294Z',
  ],
  [
    1026,
    386,
    0.695,
    'M886 351Q888 322 913 293C877 245 931 180 979 212Q1001 227 977 239C943 225 927 252 936 282Q985 250 1024 293Q1013 244 1083 283Q1089 225 1139 298Q1165 316 1158 351L1152 368Q1179 394 1113 384L1095 383Q1070 393 994 384Q933 394 917 366L914 351Z',
  ],
  [
    1346,
    284,
    0.65,
    'M1238 278C1230 202 1309 190 1365 198L1371 188C1330 160 1325 113 1404 132Q1404 80 1458 122Q1492 129 1502 166Q1500 198 1471 215C1504 213 1487 254 1441 266L1400 303L1357 331Q1332 381 1323 360L1331 337L1317 347Q1290 399 1278 383L1315 306Q1278 319 1249 359Q1225 367 1224 343Q1231 301 1318 288L1329 274Q1300 291 1280 246Q1251 247 1238 278Z',
  ],
  [
    704,
    701,
    0.65,
    'M552 675Q601 606 686 651L715 659Q674 561 760 619Q758 562 805 626Q829 646 826 679L820 689L850 681Q875 676 863 700L778 733L721 753L610 774Q568 803 561 783Q558 766 606 748L626 734Q584 720 553 740Q533 744 539 721Q550 685 616 711L646 716L660 707Q632 708 614 675Q592 660 552 675Z',
  ],
  [
    1001,
    687,
    0.62,
    'M945 626C847 603 913 508 950 533Q970 546 943 561Q914 580 945 612Q974 596 994 616C1034 566 1000 561 975 560C999 523 1114 580 1059 643L1062 670Q1107 608 1105 698Q1125 755 1083 774L1099 803Q1138 812 1112 835Q1089 836 1045 780L1025 784L1018 768Q982 756 967 706Q957 743 932 728L944 672L930 691Q884 699 918 640L933 637Z',
  ],
  [
    1354,
    848,
    0.69,
    'M1228 766L1237 737C1179 676 1274 619 1302 659Q1310 681 1287 678Q1244 667 1255 717Q1323 660 1361 725Q1367 644 1425 718Q1472 653 1467 736C1498 784 1471 824 1422 820Q1457 851 1399 844Q1378 857 1350 843Q1301 850 1281 825Q1233 807 1265 750L1253 749Z',
  ],
  [
    418,
    342,
    1,
    'M363 318L356 302L363 279L372 263L384 264L376 251L391 247L397 231L410 235L435 221L426 233L447 231L441 242L464 237L462 251L478 266L474 272L482 287L470 309L450 333L415 342L384 337L375 323Z',
  ],
];
const paths = poses.map((p) => new Path2D(p[3]));
function sprite(k, x, y, z = 1, flip = false, angle = 0) {
  let [ax, ay, sc] = poses[k];
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale((flip ? -1 : 1) * sc * z, sc * z);
  c.translate(-ax, -ay);
  c.clip(paths[k]);
  c.drawImage(pic, 0, 0);
  c.restore();
}
const bg = document.createElement('canvas');
bg.width = 1040;
bg.height = 2048;
function paper() {
  const g = bg.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#fff0da';
  g.fillRect(0, 0, 520, 1024);
  g.drawImage(pic, 530, 0, 670, 156, 0, 0, 520, 80);
  g.drawImage(pic, 0, 80, 519, 96, 0, 76, 520, 148);

  const grad = g.createLinearGradient(0, 166, 0, 222);
  grad.addColorStop(0, '#fff0da00');
  grad.addColorStop(0.58, '#fff0daa8');
  grad.addColorStop(1, '#fff0da');
  g.fillStyle = grad;
  g.fillRect(0, 166, 520, 60);
  g.globalAlpha = 0.28;
  g.drawImage(pic, 0, 357, 518, 38, 0, 224, 520, 166);
  g.globalAlpha = 1;
  g.drawImage(pic, 0, 949, 518, 74, 0, 940, 520, 84);
  g.drawImage(pic, 528, 4, 475, 135, 0, 938, 520, 86);
}
function curve(x, y, x1, y1, x2, y2, w, color) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x1, y1, x2, y2);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.stroke();
}
function spark(x, y, r, rot = 0, col = '#ffb12d') {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    let a = (i * tau) / 8,
      rr = i % 2 ? r * 0.28 : r;
    c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.restore();
}
function puff(age, x, y, dir) {
  if (age < 0 || age > 310) return;
  let t = age / 310;
  c.save();
  c.globalAlpha = (1 - t) * 0.85;
  for (let j = 0; j < 6; j++) {
    let r = (4 + (j % 3) * 2) * (1 + t * 0.46);
    oval(x + dir * t * (18 + j * 8), y - (9 + (j % 3) * 9) * Math.sin(t * 2.3), r * 1.3, r, '#deb888');
    oval(x + dir * t * (18 + j * 8), y - (9 + (j % 3) * 9) * Math.sin(t * 2.3) - 2, r * 1.3, r, '#fff9e7');
  }
  c.restore();
}
const ginger = new Image();
const rects = [
  [22, 80, 459, 369, 255, 425, 0.46],
  [534, 83, 440, 372, 744, 419, 0.46],
  [993, 119, 541, 280, 1262, 371, 0.441],
  [37, 533, 422, 425, 265, 936, 0.46],
  [523, 527, 448, 430, 743, 937, 0.457],
  [991, 711, 544, 257, 1263, 933, 0.435],
];
function tiger(k, x, y, z = 1, flip = false, angle = 0) {
  const [sx, sy, w, h, ax, ay, scale] = rects[k];
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale((flip ? -1 : 1) * scale * z, scale * z);
  c.drawImage(ginger, sx, sy, w, h, sx - ax, sy - ay, w, h);
  c.restore();
}

const names = ['橘猫', '暹罗猫', '奶牛猫', '布偶猫'];
let active = 1;
function entry(a, t) {
  const u = clamp(t / a.delay),
    q = clamp(u * 1.85),
    x = 122 - 258 * q * q;
  if (q < 1) {
    oval(x, 344, 60, 6, '#97603428');
    if (a.before > 1) duo.enter(a.before, x, 344, 0.97, true);
    else if (a.before === 0) tiger(q < 0.25 ? 1 : 2, x, 343 - 22 * Math.sin(q * Math.PI), 1, true);
    else sprite(q < 0.25 ? 1 : 3, x, q < 0.25 ? 345 : 279 - 21 * Math.sin(q * Math.PI), 0.95, true);
  }
  puff(t - 15, 78, 343, 1);
}
function fromTile(a, t) {
  const u = clamp((t - 48) / (a.delay - 48));
  if (u <= 0 || u >= 1) return;
  const p = 1 - (1 - u) ** 2,
    ix = cx(a.i),
    iy = cy(a.i),
    x = mix(ix, 123, p),
    y = mix(iy, 344, p) - Math.sin(u * Math.PI) * 85;
  const z = 0.31 + 0.69 * ease(u);
  c.save();
  const color = ['#ffcb70', '#94e7f8', '#92df76', '#ff9aba'][a.cat];
  for (let j = 1; j < 7; j++) {
    const v = Math.max(0, u - j * 0.027),
      r = 1 - (1 - v) ** 2;
    oval(mix(ix, 123, r), mix(iy, 344, r) - Math.sin(v * Math.PI) * 85, 17 - j * 2, 17 - j * 2, color);
  }
  if (a.cat > 1) duo.enter(a.cat, x, y, z, false);
  else if (a.cat === 0) tiger(u < 0.79 ? 2 : 1, x, y, z);
  else sprite(u < 0.79 ? 3 : 1, x, y - (u < 0.79 ? 52 * z : 0), z);
  c.restore();
}
let audioCtx;
function tone(when, f, to, d, volume, wave = 'sine') {
  if (!sound) return;

  const ac = audioCtx;
  if (!ac) return;
  const t = ac.currentTime + when,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(ac.destination);
  o.start(t);
  o.stop(t + d);
}
const tileRect = [
    [18, 414, 81, 83],
    [18, 501, 81, 82],
  ],
  cx = (i) => 58 + col(i) * 81,
  cy = (i) => 456 + row(i) * 86;
function grid(t) {
  const a = attack,
    hint = !a && !over && now - started > 3500,
    hi = hint ? options(s)[0]?.i : null;
  const marked = hi != null ? group(s.b, hi) : queue >= 0 ? group(s.b, queue) : [];
  box(11, 404, 498, 533, 27, '#b7b989');
  c.save();
  c.beginPath();
  c.roundRect(11, 404, 498, 533, 27);
  c.clip();
  for (let i = 0; i < 36; i++) {
    let x = cx(i),
      y = cy(i),
      z = 1;
    const selected = a && a.g.includes(i);
    let cat = a && t < 175 ? a.old[i] : s.b[i];
    if (a && t < 175 && selected) z = t < 65 ? 1 + 0.1 * Math.sin((t / 65) * 3.14) : 1 - clamp((t - 65) / 110);
    if (a && t >= 175 && a.from[i] !== i) {
      const q = clamp((t - 175 - col(i) * 7) / 297);
      const v = q < 0.82 ? (q / 0.82) ** 1.85 : 1;
      y += ((a.from[i] - i) / 6) * 86 * (1 - v) + (q >= 0.82 ? 6 * Math.sin(((q - 0.82) / 0.18) * Math.PI) : 0);
    }
    if (now - badtime < 300 && i === wrong) x += 4 * Math.sin((now - badtime) * 0.07);
    const glow = marked.includes(i);
    if (glow) {
      const wave = Math.sin(now * 0.008);
      z = 0.97 + 0.035 * wave;
      c.shadowColor = '#fffbc0';
      c.shadowBlur = 18;
      box(x - 40, y - 41, 80, 82, 18, '#fffaca', '#fff8ad');
      c.shadowBlur = 0;
    }
    if (z > 0) {
      c.save();
      c.beginPath();
      c.roundRect(x - 38 * z, y - 39 * z, 76 * z, 78 * z, 19 * z);
      c.clip();
      tile(cat, x - 39 * z, y - 40 * z, 78 * z, 80 * z);
      c.restore();
    }
  }
  c.restore();
  if (hi != null && hint) {
    let x = cx(hi) + 19,
      y = cy(hi) + 18;
    c.save();
    c.globalAlpha = 0.77;
    oval(x, y, 10, 10, 'white');
    c.beginPath();
    c.arc(x, y, 13 + 6 * ((now % 720) / 720), 0, tau);
    c.strokeStyle = 'white';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  if (a && t < 320 && !a.delay) {
    for (let j = 0; j < a.g.length; j++) {
      const i = a.g[j],
        v = clamp((t - 55 - j * 9) / 210);
      if (v === 0 || v === 1) continue;
      let x = mix(cx(i), 151, v) + 32 * Math.sin(Math.PI * v),
        y = mix(cy(i), 258, v);
      c.save();
      c.globalAlpha = Math.sin(v * Math.PI);
      spark(x, y, 12, v * 3, '#fffbc7');
      oval(x, y, 4, 4, '#ffbe45');
      c.restore();
    }
  }
}
const atlas = new Image(),
  cos = Math.cos,
  sin = Math.sin;
let now = 0,
  attack = null,
  s,
  started = 0,
  paused = false,
  over = '',
  wrong = -1,
  badtime = -5000,
  sound = true,
  queue = -1;
const frames = [
  [18, 90, 486, 377, 259, 446, 0.465],
  [539, 60, 431, 419, 761, 453, 0.468],
  [1033, 40, 487, 416, 1289, 249, 0.424],
  [7, 545, 502, 451, 260, 776, 1],
  [540, 602, 463, 332, 782, 767, 0.21],
  [1053, 557, 454, 411, 1275, 767, 0.24],
];
function magic(k, x, y, z = 1, r = 0) {
  const [sx, sy, w, h, ax, ay, f] = frames[k];
  c.save();
  c.translate(x, y);
  c.rotate(r);
  c.scale(z * f, z * f);
  c.drawImage(atlas, sx, sy, w, h, sx - ax, sy - ay, w, h);
  c.restore();
}
function alpha(a, fn) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha *= clamp(a);
  fn();
  c.restore();
}
function line(x, y, X, Y, w, col) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = 'round';
  c.stroke();
}
function ring(x, y, r, col, w = 2, sy = 1) {
  if (r <= 0) return;
  c.beginPath();
  c.ellipse(x, y, r, r * sy, 0, 0, tau);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function halo(x, y, r, col = '#ffe77b') {
  if (r <= 0) return;
  let g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, col + '00');
  oval(x, y, r, r, g);
}
function moon(x, y, r, rot, col) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.arc(0, 0, r, -1.42, 1.42);
  c.bezierCurveTo(-r * 0.06, r * 0.88, -r * 0.08, -r * 0.88, r * 0.15, -r * 0.989);
  c.fillStyle = col;
  c.fill();
  c.restore();
}
function beam(x, y, X, Y, w, col) {
  let g = c.createLinearGradient(x, y, X, Y);
  g.addColorStop(0, col + '00');
  g.addColorStop(1, col);
  line(x, y, X, Y, w, g);
}
function sigil(x, y, r, angle, sy = 1) {
  c.save();
  c.translate(x, y);
  c.scale(1, sy);
  c.rotate(angle);
  ring(0, 0, r, '#ffdc79', 2);
  ring(0, 0, r * 0.93, '#fff9e3', 1.1);
  ring(0, 0, r * 0.75, '#6ee9fb', 1.5);
  for (let i = 0; i < 24; i++) {
    c.rotate(tau / 24);
    if (i % 3 === 0) {
      spark(r, 0, r * 0.097, 0, '#ffe88e');
      line(r * 0.75, 0, 0, r * 0.75, 1, '#ffeaa695');
    } else line(r * 0.89, 0, r * 0.85, 0, 2, '#95edff');
  }
  c.restore();
}
function zone(t, a, b) {
  return clamp((t - a) / (b - a));
}
function gate(t, a, b, d) {
  return Math.min(zone(t, a, a + d), 1 - zone(t, b - d, b));
}
function sky(t, a, b, opacity) {
  alpha(opacity * gate(t, a, b, 154), () => {
    let g = c.createLinearGradient(0, 70, 0, 375);
    g.addColorStop(0, '#0c1d52');
    g.addColorStop(0.65, '#1d4177');
    g.addColorStop(1, '#457e9a');
    c.fillStyle = g;
    c.fillRect(0, 77, 520, 277);
    for (let j = 0; j < 47; j++)
      spark(
        (j * 183 + 45) % 530,
        85 + ((j * 69 + t * 0.013) % 259),
        1 + (j % 4) * 0.7,
        0,
        j % 2 ? '#a3eeff' : '#ffefb5',
      );
  });
}
