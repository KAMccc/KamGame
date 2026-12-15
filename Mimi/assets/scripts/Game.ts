import { sunAndMoon } from './SunAndMoon';
import { ballAndBear } from './BallAndBear';
import { names, artNames, labels, marks, durations, colors, tierSizes } from './Catalog';
import { ids, row, col, options, group, drop, fresh, which, damage, Board } from './Board';
import { Art } from './Art';
import { InkPath, clip, roundRect, ellipse } from './Drawing';
import { Tone } from './Sound';
interface Hit {
  t: number;
  d: number;
  done: boolean;
  hp0?: number;
  cast?: boolean;
}
interface Attack {
  old: number[];
  g: number[];
  cat: number;
  before: number;
  delay: number;
  k: number;
  hits: Hit[];
  i: number;
  from: number[];
  t: number;
  d: number;
  prev: number;
  slam: boolean;
  began?: boolean;
  dive?: boolean;
  chime?: boolean;
  fall?: boolean;
}
export interface GameOptions {
  /** Dev/test builds expose inspect/debug/key; release builds only return the core API. */
  dev?: boolean;
  sound?: boolean;
  fontFamily?: string;
  fontWeight?: string;
  onSoundChange?: (on: boolean) => void;
  /** Dev-only event trace (used by the WeChat diagnostics bridge). */
  trace?: (event: string, data?: any) => void;
}
export interface GameDebug {
  paperFrame(): void;
  start(i: number): void;
  preview(k: number): void;
  rests: any;
  cx(i: number): number;
  cy(i: number): number;
  setActive(id: number): void;
}
export interface GameApi {
  clickAt(x: number, y: number): void;
  tick(dt: number): void;
  render(): void;
  init(sandbox?: boolean): void;
  setSound(on: boolean): void;
  key?(code: string): void;
  inspect?(): any;
  resting?(): boolean;
  debug?: GameDebug;
}
export function createGame(
  cv: HTMLCanvasElement,
  A: Art,
  makeCanvas: (w: number, h: number) => HTMLCanvasElement,
  playTone: Tone,
  opts: GameOptions = {}
): GameApi {
  const c = cv.getContext('2d', { alpha: false })!;
  const scale = cv.width / 520;
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'bold';
  const trace = opts.trace || (() => {});
  // Some Canvas 2D implementations (older iOS WKWebView) ignore the CSS filter
  // property. Probe once and fall back to a lighten-blend flash for hit feedback.
  const supportsFilter = (() => {
    try {
      c.filter = 'brightness(1.01)';
      const ok = c.filter !== 'none' && c.filter !== '';
      c.filter = 'none';
      return ok;
    } catch {
      return false;
    }
  })();

  const { pic, ginger, atlas } = A,
    tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(x, 1)),
    mix = (x, y, t) => x + (y - x) * t,
    ease = (t) => 1 - (1 - clamp(t)) ** 3;
  const box = (x, y, w, h, r, color, border?: string) => {
    c.beginPath();
    roundRect(c, x, y, w, h, r);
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
    ellipse(c, x, y, w, h, 0, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function txt(v, x, y, sz, fill = '#614027', outline = 0) {
    c.font = fontWeight + ' ' + sz + 'px ' + fontStack;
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
  const poses: [number, number, number, string][] = [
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
  const paths = poses.map((p) => new InkPath(p[3]));
  function sprite(k, x, y, z = 1, flip = false, angle = 0) {
    let [ax, ay, sc] = poses[k];
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale((flip ? -1 : 1) * sc * z, sc * z);
    c.translate(-ax, -ay);
    clip(c, paths[k]);
    c.drawImage(pic, 0, 0);
    c.restore();
  }
  const bg = makeCanvas(cv.width, cv.height);
  function paper() {
    const g = bg.getContext('2d');
    g.scale(scale, scale);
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

  let active = 1;
  function entry(a: Attack, t: number) {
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
  function fromTile(a: Attack, t: number) {
    const u = clamp((t - 48) / (a.delay - 48));
    if (u <= 0 || u >= 1) return;
    const p = 1 - (1 - u) ** 2,
      ix = tileX(a.i),
      iy = tileY(a.i),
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
  function tone(
    when: number,
    f: number,
    to: number,
    d: number,
    volume: number,
    wave: OscillatorType = 'sine'
  ) {
    if (sound) playTone(when, f, to, d, volume, wave);
  }
  const tileRect: [number, number, number, number][] = [
      [18, 414, 81, 83],
      [18, 501, 81, 82],
    ],
    cx = (i) => 58 + col(i) * 81,
    cy = (i) => 456 + row(i) * 86;
  function grid(t: number) {
    const a = attack,
      preview = !a && !over && !showing && now - started > 3500,
      hi = preview ? options(s)[0]?.i : null;
    const marked = hi != null ? group(s.b, hi) : queue >= 0 ? group(s.b, queue) : [];
    box(11, 404, 498, 533, 27, '#b7b989');
    c.save();
    c.beginPath();
    roundRect(c, 11, 404, 498, 533, 27);
    c.clip();
    for (let i = 0; i < 36; i++) {
      let x = cx(i),
        y = cy(i),
        z = 1;
      const selected = a && a.g.includes(i);
      let cat = a && t < 175 ? a.old[i] : s.b[i];
      if (a && t < 175 && selected)
        z = t < 65 ? 1 + 0.1 * Math.sin((t / 65) * 3.14) : 1 - clamp((t - 65) / 110);
      if (a && t >= 175 && a.from[i] !== i) {
        const q = clamp((t - 175 - col(i) * 7) / 297);
        const v = q < 0.82 ? (q / 0.82) ** 1.85 : 1;
        y +=
          ((a.from[i] - i) / 6) * 86 * (1 - v) +
          (q >= 0.82 ? 6 * Math.sin(((q - 0.82) / 0.18) * Math.PI) : 0);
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
        roundRect(c, x - 38 * z, y - 39 * z, 76 * z, 78 * z, 19 * z);
        c.clip();
        tile(cat, x - 39 * z, y - 40 * z, 78 * z, 80 * z);
        c.restore();
      }
    }
    c.restore();
    if (hi != null && preview) {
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
  const cos = Math.cos,
    sin = Math.sin;
  let now = 0,
    attack: Attack | null = null,
    s: Board,
    started = 0,
    auto = false,
    paused = false,
    rate = 1,
    over = '',
    wrong = -1,
    badtime = -5000,
    next = 0,
    sound = opts.sound !== false,
    queue = -1,
    focus = 14,
    stage = -1,
    showing = false;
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
    ellipse(c, x, y, r, r * sy, 0, 0, tau);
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
          j % 2 ? '#a3eeff' : '#ffefb5'
        );
    });
  }

  let selected = 1,
    saved: { s: Board; active: number } | null = null;

  const stageView = {
    c,
    A,
    clamp,
    mix,
    ease,
    zone,
    gate,
    alpha,
    tau,
    beam,
    moon,
    halo,
    spark,
    sigil,
    oval,
    tiger,
    sprite,
    magic,
    txt,
    line,
    get active() {
      return active;
    },
    get now() {
      return now;
    },
    get attack() {
      return attack;
    },
    get auto() {
      return auto;
    },
    get over() {
      return over;
    },
  };
  const effects = sunAndMoon(stageView);
  const {
    quick,
    heavy,
    fishCast,
    shadows,
    ultPose,
    jab,
    smash,
    roll,
    launch,
    sunsetPose,
    cosmos,
    sunsetScene,
    contact,
    chip,
    streak,
  } = effects;
  const tileX = (i) => (showing ? 260 + (cx(i) - 260) * 0.84 : cx(i)),
    tileY = (i) => (showing ? 401 + (cy(i) - 404) * 0.84 : cy(i));
  function tile(id, x, y, w, h) {
    if (id < 2) c.drawImage(pic, ...tileRect[id], x, y, w, h);
    else {
      const a = A.icons,
        W = a.width / 2;
      c.drawImage(a, W * (id - 2) + 11, 19, W - 25, a.height - 28, x, y, w, h);
    }
  }
  let free = true,
    swapNum = 0;
  function refill(state: Board, first = false) {
    // Keep all four cats available and provide a large group on a fresh sandbox board.
    for (let n = 0; n < 1300; n++) {
      fresh(state);
      const choices = options(state),
        best = choices[0].g.length;
      if (
        best >= (first ? 8 : 4) &&
        best <= (first ? 12 : 6) &&
        new Set(choices.map((x) => state.b[x.i])).size === 4
      )
        return;
    }
  }
  function init(sandbox = free) {
    free = sandbox;
    saved = null;
    rate = 1;
    s = {
      b: ('223311' + '203001' + '223011' + '123331' + '222013' + '320133').split('').map(Number),
      seed: 56,
      hp: 0,
      max: free ? 60 : 24,
      moves: 6,
      turn: 0,
      round: 1,
    };
    s.hp = s.max;
    if (!free) refill(s);
    active = free ? 2 : 1;
    selected = active;
    auto = false;
    paused = false;
    attack = null;
    started = now;
    over = '';
    badtime = -5000;
    queue = -1;
    stage = -1;
    showing = false;
    duo.rests.reset();
  }
  function resumePlay() {
    const old = saved;
    init(free);
    if (old) {
      s = old.s;
      active = selected = old.active;
      duo.rests.reset();
    }
  }
  function prepare(k: number, continuous = false, n = tierSizes[k], cat = selected) {
    if (!showing) saved = { s, active };
    stage = k;
    showing = true;
    auto = continuous;
    active = selected = cat;
    attack = null;
    queue = -1;
    started = now;
    badtime = -5000;
    next = now + 380;
    duo.rests.reset();
    const g = [14, 15, 20, 21, 13, 19, 8, 9, 16, 22, 26, 27].slice(0, n);
    s = {
      seed: 17091,
      hp: 36,
      max: 36,
      moves: 6,
      turn: 0,
      b: ids.map((i) => (g.includes(i) ? cat : (cat + 1 + ((i * 5 + row(i)) % 3)) % 4)),
    };
    focus = 14;
  }
  function preview(k: number) {
    trace('preview', { k, attack: !!attack, paused, over });
    prepare(k);
    start(focus);
  }
  function controls() {
    if (!showing) {
      for (const [x, w, str, on] of [
        [13, 145, '招式预览', true],
        [167, 111, free ? '换棋盘' : '重来', false],
        [287, 124, free ? '限步闯关' : '自由试玩', false],
        [420, 87, sound ? '静音' : '有声', false],
      ] as [number, number, string, boolean][]) {
        box(x, 950, w, 59, 16, on ? '#437969' : '#f4dfb9', on ? '#315c50' : '#d9ba8c');
        txt(str, x + w / 2, 980, 22, on ? '#fff7df' : '#623d29');
      }
      return;
    }
    for (let id = 0; id < 4; id++) {
      const x = 8 + 127 * id,
        on = selected === id;
      box(x, 855, 121, 46, 12, on ? colors[id] : '#fff6e5', on ? '#f7ce72' : '#d3b285');
      tile(id, x + 8, 861, 34, 34);
      txt(names[id], x + 79, 879, 20, on ? '#fff6d9' : '#664731');
    }
    for (let j = 0; j < 5; j++) {
      const x = 58 + 101 * j,
        on = stage === j,
        col = colors[selected];
      box(x - 47, 907, 94, 59, 13, on ? col : '#fff7e8', on ? '#e7bb5d' : '#d4ba8b');
      txt(labels[j], x, 924, 20, on ? '#fff2bc' : col);
      txt(artNames[selected][j], x, 949, artNames[selected][j].length > 4 ? 17 : 19, on ? '#fff' : col);
    }
    for (let [x, v, on] of [
      [67, auto ? '停止' : '连播', auto],
      [195, rate < 1 ? '正常' : '慢放', rate < 1],
      [324, '回到棋盘', true],
      [452, sound ? '静音' : '有声', false],
    ] as [number, string, boolean][]) {
      box(x - 59, 973, 118, 43, 14, on ? '#456853' : '#eed9b6');
      txt(v, x, 995, 21, on ? '#ffefd7' : '#654025');
    }
  }
  function setSound(on: boolean) {
    sound = !!on;
  }
  function toggleSound() {
    sound = !sound;
    opts.onSoundChange?.(sound);
  }
  function clickAt(x: number, y: number) {
    trace('click', { x, y, showing, attack: !!attack, paused, over, active, selected, b: s.b.join(''), seed: s.seed });
    if (paused) {
      paused = false;
      return;
    }
    if (over) {
      init();
      return;
    }
    if (x > 444 && y < 78) {
      paused = true;
      return;
    }
    if (!showing && attack?.k === 4 && now - attack.t - attack.delay < 1745) return;
    if (showing) {
      if (y >= 970) {
        if (x < 132) {
          if (auto) auto = false;
          else {
            prepare(0, true);
            start(focus);
          }
        } else if (x < 261) rate = rate === 1 ? 0.5 : 1;
        else if (x < 387) resumePlay();
        else toggleSound();
      } else if (y >= 905) preview(Math.max(0, Math.min(4, Math.floor((x - 8) / 101))));
      else if (y >= 852) {
        selected = Math.max(0, Math.min(3, Math.floor((x - 8) / 127)));
        preview(stage);
      } else if (!attack) {
        if (y > 400 && y < 849) {
          resumePlay();
        } else preview(stage);
      }
      return;
    }
    if (y >= 944) {
      if (x >= 416) {
        toggleSound();
        return;
      }
      if (attack) return;
      if (x < 163) {
        selected = active;
        preview(1);
      } else if (x < 283) {
        if (!free) init(false);
        else {
          s.seed = (Date.now() + ++swapNum * 239967) >>> 0;
          refill(s, true);
          started = now;
          badtime = -5000;
        }
      } else init(!free);
      return;
    }
    if (y < 413 || x < 18 || x >= 504 || y >= 929) return;
    const i = Math.floor((y - 413) / 86) * 6 + Math.floor((x - 18) / 81);
    if (!attack) start(i);
    else if (now - attack.t >= 520 && queue === -1 && (free || (s.moves > 0 && attack.prev > attack.d))) {
      if (group(s.b, i).length >= 2) queue = i;
      else {
        wrong = i;
        badtime = now;
      }
    }
  }

  function start(i: number) {
    trace('start.begin', { i, attack: !!attack, paused, over, active, selected, b: s.b.join(''), seed: s.seed });
    if (attack || paused || over) return;
    const g = group(s.b, i);
    trace('start.group', { i, len: g.length });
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
    trace('start.set', { i, k, delay, d, len: g.length, hits: hits.length });
    s.turn++;
    if (!free) s.moves--;
    badtime = -5000;
    for (let j = 0; j < Math.min(5, g.length); j++) tone(0.03 * j, 390 + j * 78, 630 + j * 98, 0.12, 0.052);
  }
  function tick(dt: number) {
    if (paused) return;
    now += dt * rate;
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
          tone(
            0.02,
            active ? [658, 784, 988, 1318][j] : 167,
            active ? [658, 784, 988, 1318][j] : 68,
            0.28,
            0.103
          );
        if (k === 4 || k === 1) {
          tone(0.063, 117, 32, 0.43, 0.21, 'triangle');
          tone(0.09, active ? 1568 : 295, active ? 784 : 71, 0.5, 0.08);
        }
      });
      if (t >= durations[active][k]) {
        trace('attack.end', { k, t });
        attack = null;
        started = now;
        duo.rests.reset();
        if (auto) {
          if (stage < 4) prepare(stage + 1, true);
          else {
            auto = false;
            stage = 4;
          }
        } else if (!showing) {
          if (free) {
            if (!s.hp) {
              s.round++;
              s.hp = s.max;
            }
            if (!options(s).length) refill(s, true);
          } else if (!s.hp || !s.moves) {
            over = s.hp ? '再试一次' : '庭院守住啦';
            queue = -1;
          } else if (!options(s).length) fresh(s);
        }
      }
    }
    if (!attack && !over && queue >= 0) {
      let i = queue;
      queue = -1;
      start(i);
    }
    if (!attack && auto && !over && now >= next) start(focus);
    duo.rests.update();
  }

  const duo = ballAndBear(stageView, effects);
  function battle(t) {
    if (!attack) {
      duo.rests.draw();
      return;
    }
    if (active > 1) {
      if (attack && t < 0) entry(attack, now - attack.t);
      else duo.play(active - 2, attack?.k ?? -1, t);
      return;
    }
    if (t < 0) {
      entry(attack, now - attack.t);
      return;
    }
    const k = attack.k;
    if (active) [quick, heavy, fishCast, shadows, ultPose][k](t);
    else [jab, smash, roll, launch, sunsetPose][k](t);
  }
  function enemy(t) {
    const caught = active === 3 && attack?.k === 4;
    if (caught && t >= 1550 && t < 1798) return;
    const a = attack,
      h = a?.hits
        .slice()
        .reverse()
        .find((h) => h.done),
      q = h ? t - h.t - (caught ? 248 : 0) : 999,
      k = a?.k ?? 0;
    let kick = sin(Math.PI * (1 - (1 - clamp((q - 37) / 290)) ** 2)),
      fade = !s.hp && a && a.hits.every((h) => h.done) ? ease((q - 125) / 330) : 0;
    if (!s.hp && !attack) return;
    let x = 410 + kick * [17, 35, 19, 21, 47][k],
      y = 343 - kick * [21, 58, 26, 45, 113][k] - 3 * (1 + sin(now * 0.005)),
      angle = 0.26 * kick;
    if (!active && k === 3 && t >= 382 && t < 956) {
      let u = t < 641 ? 0.5 * zone(t, 382, 641) : 0.5 + 0.5 * zone(t, 641, 956) ** 2.2;
      x = 410 - 23 * sin(Math.PI * u);
      y = 342 - 127 * (1 - (2 * u - 1) ** 2);
      angle = sin(Math.PI * u) * 0.79;
    }
    if (!active && k === 4 && t > 1530) y -= 26 * kick;
    alpha(1 - fade, () => {
      oval(x, 344, 62, 7, '#97603438');
      const flash = q < 79;
      const poseAngle = angle + 0.035 * sin(now * 0.004);
      if (flash && supportsFilter) c.filter = 'brightness(1.42)';
      sprite(6, x, y, 1 - fade * 0.8, false, poseAngle);
      if (flash && supportsFilter) c.filter = 'none';
      // No lighter/composite fallback: WeChat's iOS/Android 2D canvas does not
      // support the 'lighter' operator. A missed flash is better than a broken frame.
    });
  }
  function impacts(t) {
    if (!attack) return;
    let { hits, k } = attack;
    for (let [j, h] of hits.entries()) {
      const age = t - h.t;
      if (age < 0 || age > 440) continue;
      let x = active ? [382, 366, 379, 376, 384][k] : [380, 381, 372, 375, 366][k];
      let y = active ? [271, 300, 280, j === 3 ? 295 : 267, 292][k] : [270, 323, 271, j ? 310 : 253, 325][k];
      const z = [0.54, 1.09, 0.75, 0.85, 1.43][k];
      if (active < 2) {
        contact(age, x, y, z, !active);
        chip(age, x, y, !active, z, k === 1 ? 21 : 12);
      }
      if (k !== 4) {
        const X = 436 - (j % 2) * 66,
          Y = 146 - 28 * ease(age / 250) - (j % 2) * 9;
        alpha(clamp((326 - age) / 133), () => txt('−' + h.d, X, Y, [39, 57, 40, 39][k], colors[active], 6));
      }
    }
  }
  function render() {
    const elapsed = attack ? now - attack.t : -1,
      t = attack ? elapsed - attack.delay : -1,
      k = attack?.k ?? -1;
    const lastHit = attack?.hits
        .slice()
        .reverse()
        .find((h) => h.done),
      age = lastHit ? t - lastHit.t : 999;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.drawImage(bg, 0, 0, 520, 1024);
    const hp = lastHit ? mix(lastHit.hp0, s.hp, ease(age / 145)) : s.hp;
    txt(showing ? names[active] : free ? '第 ' + s.round + ' 波' : '剩 ' + s.moves + ' 步', 76, 42, 27);
    box(145, 27, 291, 30, 15, '#cda982');
    if (hp > 0) box(145, 27, 291 * clamp(hp / s.max), 30, 15, '#d9653f');
    txt(s.hp + ' / ' + s.max, 290, 43, 23, '#fffcef');
    box(467, 29, 8, 26, 4, '#604022');
    box(481, 29, 8, 26, 4, '#604022');
    c.save();
    c.beginPath();
    c.rect(0, 77, 520, 281);
    c.clip();
    if (active >= 2) {
      duo.backdrop(active - 2, k, t);
    } else if (active === 1) {
      if (k === 3) sky(t, 27, 1460, 0.93);
      if (k === 2) sky(t, 65, 1206, 0.45);
    } else if (k >= 2 && k <= 3) {
      alpha(gate(t, 82, durations[0][k] - 80, 160), () => {
        const g = c.createLinearGradient(0, 77, 0, 357);
        g.addColorStop(0, '#671c35e3');
        g.addColorStop(0.69, '#ac3019ab');
        g.addColorStop(1, '#ffac465c');
        c.fillStyle = g;
        c.fillRect(0, 77, 520, 288);
        for (let i = 0; i < 34; i++) {
          let y = 348 - ((t * 0.12 + i * 61) % 265);
          streak((i * 53) % 524, y, ((i * 53) % 524) + 4, y - 13, 4, '#ffdb66');
        }
      });
    }
    if (age < 170) {
      const j = [1.4, 6, 2.9, 4, 9][k] * (1 - age / 170);
      c.translate(j * sin(age * 0.109), j * cos(age * 0.13));
    }
    enemy(t);
    battle(t);
    impacts(t);
    c.restore();
    const n = attack?.g.length;
    let title =
      now - badtime < 710
        ? '两只相连才能出击'
        : queue >= 0
          ? '下一击 · ' + names[s.b[queue]]
          : attack
            ? artNames[active][k] + '   /   ' + n + ' 只'
            : showing
              ? artNames[active][stage] + '   /   ' + labels[stage] + ' 只'
              : '点相连的同种猫咪出击';
    if (rate < 1) title = '½   ' + title;
    txt(title, 260, 378, 23, colors[active], 3);
    c.save();
    if (showing) {
      c.translate(260, 401);
      c.scale(0.84, 0.84);
      c.translate(-260, -404);
    }
    grid(elapsed);
    c.restore();
    if (attack && t < 0) fromTile(attack, elapsed);

    controls();
    if (k === 4) {
      alpha(gate(t, 0, 440, 130), () => {
        for (let j = 0; j < attack.g.length; j++) {
          const i = attack.g[j],
            x = tileX(i),
            y = tileY(i),
            u = zone(t, j * 9, 340 + j * 5);
          const X = mix(x, 260, u),
            Y = mix(y, 317, u);
          beam(x, y, X, Y, 3, '#fff7b0');
          spark(X, Y, 10, t * 0.006, '#fff7bf');
        }
      });
      if (active >= 2) duo.finale(active - 2, t);
      else if (active) cosmos(t);
      else sunsetScene(t);
      const damageAge = age - (active === 3 ? 240 : 0);
      if (damageAge < 633)
        alpha(gate(damageAge, 112, 633, 96), () => txt('−' + attack.d, 387, 149, 69, '#bf3414', 7));
    }
    if (paused || over) {
      box(0, 0, 520, 1024, 0, '#31251d66');
      box(68, 407, 384, 183, 26, '#fff4da');
      txt(paused ? '暂停休息' : over, 260, 465, 40);
      txt(paused ? '轻点继续' : '轻点再玩一次', 260, 537, 25);
    }
  }

  paper();
  init();
  render();
  const core: GameApi = {
    clickAt,
    tick,
    render,
    init,
    setSound,
  };
  // Release builds return only the core API: no inspect/debug/key surface is
  // reachable from the shipped WeChat package.
  if (opts.dev === false) return core;
  return {
    ...core,
    key(code: string) {
      if (code === ' ' && !over) paused = !paused;
      if (code === 'r') init();
      if (code === 's') rate = rate === 1 ? 0.5 : 1;
    },
    inspect() {
      return {
        s,
        active,
        attack,
        now,
        auto,
        paused,
        showing,
        rate,
        free,
        over,
        sound,
        stage,
        rest: duo.rests.state(),
        options: options(s),
      };
    },
    resting() {
      return duo.rests.state().which >= 0;
    },
    debug: {
      paperFrame() {
        c.setTransform(scale, 0, 0, scale, 0, 0);
        c.drawImage(bg, 0, 0, 520, 1024);
      },
      start,
      preview,
      rests: duo.rests,
      cx,
      cy,
      setActive(id: number) {
        active = id;
        duo.rests.reset();
      },
    },
  };
}
