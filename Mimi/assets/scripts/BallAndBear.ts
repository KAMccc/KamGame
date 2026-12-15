import type { Stage } from './Animation';
import type { sunAndMoon } from './SunAndMoon';
import { names, marks, durations, homePoses } from './Catalog';
import { createTail } from './Tail';
import { InkPath, clip, ellipse } from './Drawing';
export function ballAndBear(state: Stage, effects: ReturnType<typeof sunAndMoon>) {
  const { c, A, tau, spark, halo, ease, tiger, sprite, gate, txt, magic, oval } = state;
  const { ribbon, streak } = effects;
  const flex = createTail(c);
  const { sin, cos, PI } = Math,
    sat = (u) => Math.min(1, Math.max(0, u)),
    unit = (t, a, b) => sat((t - a) / (b - a)),
    lerp = (a, b, u) => a + (b - a) * u,
    out = (u) => u * (2 - u),
    smooth = (u) => u * u * (3 - 2 * u),
    arc = (u) => 4 * u * (1 - u);
  const floor = 278;
  const homeOf = (id: number) => homePoses[id + 2];
  const frames: Record<string, number[]> = {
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
  function settlePose(id: number) {
    pose(id ? 'hug' : 'idle', homeOf(id).x, floor);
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
    ellipse(c, x, floor, 65 * z, 7 * z, 0, 0, tau);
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
    if (state.gardenMain && t >= durations[2][0] - 100) settlePose(0);
    else pose(t < 100 ? 'scoop' : t < 360 ? 'down' : t < 480 ? 'bat' : t < 758 ? 'ready' : 'scoop', x, 278);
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
      back = unit(t, 970, state.gardenMain ? durations[2][1] - 100 : 1250);
    const x = 121 - 13 * wind + 86 * out(leap) + 54 * strike - 127 * smooth(back),
      y = 278 - 76 * out(leap) + 50 * strike ** 2 + 26 * fall - 29 * arc(back);
    shadow(x, 0.98 - (278 - y) / 245);
    if (state.gardenMain && t >= durations[2][1] - 100) settlePose(0);
    else if (t < 140) pose('scoop', x, y);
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
    if (state.gardenMain && t >= durations[3][1] - 100) settlePose(1);
    else if (t < 160) pose('cuddle', x, 278, -0.03);
    else if (t < 393) pose('wind', x, 278, -0.105 * wind + 0.16 * release);
    else if (t < 1136) pose('toss', x, 278, -0.235 * (1 - out(fly)) + 0.066 * arc(fly) - 0.04 * b);
    else pose('cuddle', 121, 278, 0.035 * sin((t - 1136) * 0.017));
    if (t < 393 || t >= 1136) return;
    const bx = 118 + 219 * out(fly) - 145 * b,
      by = 92 + 117 * fly - 88 * arc(fly) - 13 * b - 98 * arc(b);
    fade(unit(t, 468, 548) * (1 - unit(t, 630, 721)), () =>
      fx(3, bx - 7, by, 92 + 54 * fly, Math.atan2(117 - 352 * (1 - 2 * fly), 300 * (1 - fly) + 65))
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
      fx(base + 1, x, y, (heavy ? 149 : 102) * (0.56 + 0.58 * out(sat(u * 2))), 0.21 * u)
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
          : spark(px, py, (4 + (i % 6)) * (1 - r * r), a + r, i % 2 ? '#fffad2' : id ? '#ec73ab' : '#1b9776')
      );
    }
  }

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
    else if (state.gardenMain) settlePose(1);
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
        lerp(j ? 255 : 88, 206, u) -
        (j === 0 ? 55 : j === 1 ? 50 : j === 2 ? 96 : 147) * arc(u) -
        42 * arc(p);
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
  function mount(t, exit?: { x: number; y: number; sx: number; sy: number }) {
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
          0.036 * cos(age * 0.03)
        );
        for (let i = 0; i < 8; i++)
          heart(
            x + sin(i * 2.4) * (121 + 18 * grip),
            y + cos(i * 2.4) * (109 + 24 * grip),
            6 + 6 * grip,
            i * 0.14
          );
      }
      return;
    }
    const jump = unit(t, release, 2150),
      b = unit(t, release, 2265),
      land = unit(t, 2150, 2290);
    const x = lerp(353, 121, jump),
      y = lerp(157, 276, jump) - 71 * arc(jump);
    const exitAt = durations[3][4] - 150;
    const blend = exit && state.gardenMain ? smooth(unit(t, exitAt, durations[3][4])) : 0;
    if (blend > 0) {
      c.save();
      c.translate(exit.x * blend, exit.y * blend);
      c.scale(1 + (exit.sx - 1) * blend, 1 + (exit.sy - 1) * blend);
    }
    fade(jump, () => {
      c.save();
      c.translate(0, 66);
      shadow(x, 0.65 + jump * 0.35);
      c.restore();
    });
    if (t < 2150) dance(4, x, y, -0.16 - 0.85 * jump, 0.69 + 0.31 * jump, true);
    else if (t < 2265) dance(5, 121, 344, -0.03 * arc(land));
    else if (t < (state.gardenMain ? exitAt : 2390)) pose('cuddle', 121, 344, 0.03 * sin(land * PI));
    else if (state.gardenMain) pose('hug', homePoses[3].x, homePoses[3].y);
    else pose('hug', 121, 344);
    if (t < 2265)
      bear(lerp(372, 169, b * b), lerp(248, 287, b) - 67 * arc(b), 0.48 * (1 - b), 187 - 112 * out(b), false);
    if (blend > 0) c.restore();
  }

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
      cat = state.active;
      which = -1;
      nextAt = state.now + wait();
    }
    function update() {
      if (state.attack || state.auto || state.over) return;
      if (cat !== state.active) {
        reset();
        return;
      }
      if (which < 0 && state.now >= nextAt) {
        which = last[cat] < 0 ? Math.floor(Math.random() * 2) : 1 - last[cat];
        last[cat] = which;
        since = state.now;
      }
      if (which >= 0 && state.now >= since + lengths[cat][which]) reset();
    }
    const tail: [number, number, InkPath][] = (
      [
        [47, 246, 'M15 247H65L101 224V181H15Z'],
        [40, 231, 'M22 232H57L88 218V175H22Z'],
        [63, 261, 'M40 262H82L91 237V222H40Z'],
        [62, 305, 'M32 306H72L75 289L82 269H32Z'],
      ] as [number, number, string][]
    ).map(([x, y, d]) => [x, y, new InkPath(d)]);
    function restingBody(id, t) {
      const phase = (t * tau) / [2740, 2390, 2130, 2570][id] + id * 1.71;
      const breath = sin(phase),
        home = homePoses[id],
        pivot = id === 2 ? 151 : state.gardenMain ? home.x : 121;
      const body = () => {
        if (id === 0) tiger(0, home.x, home.y);
        else if (id === 1) sprite(0, home.x, home.y);
        else pose(id === 2 ? 'idle' : 'hug', home.x, home.y);
      };
      c.save();
      c.translate(pivot, 344);
      c.rotate(0.009 * sin(phase + 0.72));
      c.scale(1 - 0.005 * breath, 1 + 0.018 * breath);
      c.translate(-pivot, -344);
      // Rotate the tip about a section of the tail separated from both ears and cape.
      const [x, y, tip] = tail[id],
        mask = new InkPath(tip);
      mask.rect(-10, 72, 309, 292, true);
      c.save();
      clip(c, mask, true);
      body();
      c.restore();
      c.save();
      c.translate(x, y);
      c.rotate((0.118 * sin(phase * 1.36) + 0.049 * sin(phase * 2.72 + 0.8)) * (id === 3 ? 0.61 : 1));
      c.translate(-x, -y + 2.6);
      clip(c, tip);
      body();
      c.restore();
      c.restore();
    }
    function orangePose(n, x, y, ph, strength = 1) {
      const idx = [1, 3, 5].indexOf(n);
      flex(
        ['crouch', 'cheer', 'nap'][idx],
        () => tiger(n, 121, 344, [0.99, 0.98, 0.975][idx]),
        ph,
        strength,
        x,
        y
      );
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
            fade(0.76 * arc(a), () =>
              txt('z', 209 + 11 * sin(4 * a), 294 - 54 * a, 15 + 10 * a, '#83573e', 3)
            );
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
      const home = homePoses[id];
      const px = state.gardenMain ? home.x : 121,
        py = state.gardenMain ? home.y : 344;
      oval(px, py, id === 1 ? 86 : 70, 7, '#97603431');
      if (v < 0 || u === 0 || u >= 1) {
        restingBody(id, time);
        return;
      }
      // Anticipation and settle over the planted feet.
      c.save();
      c.translate(px, py);
      const b = arc(unit(u, 0, 0.095)) + arc(unit(u, 0.91, 1));
      c.scale(1 + 0.019 * b, 1 - 0.048 * b);
      c.translate(-px, -py);
      if (u < 0.049 || u > 0.955) restingBody(id, time);
      else [gingerRest, moonRest, ballRest, plushRest][id](v, unit(u, 0.049, 0.955));
      c.restore();
    }
    function draw() {
      paintIdle(state.active, cat === state.active ? which : -1, state.now - since, state.now);
    }
    return {
      reset,
      update,
      draw,
      paintIdle,
      lengths,
      captions,
      state: () => ({ cat, nextAt, since, which }),
    };
  })();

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
      last = keys[keys.length - 2][0],
      time = (v) => track(keys, v);
    const homeAt = state.gardenMain ? durations[2][2 + z] - 100 : Infinity;
    const [x, y] = time(t),
      [px, py] = time(t - 16);
    const jump = z ? arc(unit(t, 813, 1180)) : arc(unit(t, 352, 687));
    const lunge = arc(unit(t, 91, 355)),
      p = unit(t, last + 85, state.gardenMain && !z ? Math.min(last + 300, homeAt) : last + 300);
    let X = (state.gardenMain ? homeOf(0).x : 117) + 36 * lunge + 37 * jump - 14 * arc(p);
    if (state.gardenMain && t >= homeAt) {
      shadow(X, 1 - 0.24 * jump);
      settlePose(0);
    } else {
      shadow(X, 1 - 0.24 * jump);
      if (t < 100 || t > last + 270) pose('scoop', X);
      else if (t < 265) pose('down', X);
      else if (jump > 0.25) {
        if (z) key(0, X, 196 - 66 * jump, 164, -0.34 + 0.73 * unit(t, 822, 1152));
        else pose('leap', X, 278 - 69 * jump, 0.13);
      } else if ((t > 735 && t < 915 && !z) || (z && t > 295 && t < 664)) {
        key(2, X - 24, 274 - 18 * sin(unit(t, 300, 650) * PI), 183, -0.07);
      } else pose('ready', X, 278, -0.04);
    }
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
    if (state.gardenMain && t >= durations[3][2] - 100) settlePose(1);
    else if (t < 100) pose('hug', x);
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
  // `bleed` lets the garden layout extend the skill backdrop past the old
  // 520x1024 battle window (full width, up to the gameplay HUD) without
  // changing the original layout or the characters inside it.
  function backdrop(id, k, t, bleed?: [number, number, number, number]) {
    if (k !== 2 && k !== 3) return;
    fade((k === 3 ? 0.95 : 0.56) * gate(t, 25, durations[id + 2][k] - 42, 213), () => {
      let g = c.createLinearGradient(0, 77, 0, 350);
      g.addColorStop(0, id ? '#593e85' : '#0d4248');
      g.addColorStop(1, id ? '#ffc3d5' : '#61bd89');
      c.fillStyle = g;
      // Canvas clamps the gradient colours outside [77, 350], so the same
      // gradient paints the full-bleed area with the top/bottom colours.
      const r = bleed || [0, 77, 520, 281];
      c.fillRect(r[0], r[1], r[2], r[3]);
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
      for (const [j, h] of state.attack.hits.entries()) {
        const q = t - h.t,
          final = j === state.attack.hits.length - 1;
        if (q < 0 || q > 570) continue;
        const x = id ? (k === 0 ? 363 : 389) : k === 0 ? 373 : 386,
          y = k < 2 ? (id ? 205 : k ? 239 : 216) : id ? 199 : paths[k - 2][j * 2 + 1][2];
        hit(id, k === 1 || (k > 1 && final) ? 2 : 1, q, x, y);
        if (!id && k === 3 && q < 118) lightning(330 + cos(t * 0.04) * 44, 83 + j * 25, x, y, t, j);
      }
    c.restore();
  }
  function finale(id, t, exit?: { x: number; y: number; sx: number; sy: number }) {
    const at = id ? 1550 : 1560,
      age = t - at,
      u = unit(t, 283, at),
      power = unit(t, 1140, at),
      send = power ** 2;
    fade(gate(t, id ? 278 : 196, at + 43, 198), () => {
      let g = c.createLinearGradient(0, 0, 0, 1024);
      for (let [p, col] of (id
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
          ]) as [number, string][])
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
            i
          );
        }
      }
      fade(gate(t, id ? 535 : 289, 1430, 130), () => {
        txt(id ? '巨 熊 抱 抱' : '超级世界波', 260, 116, id ? 62 : 56, id ? '#81305d' : '#13574a', 9);
        txt(
          state.attack.g.length + ' 只' + names[id + 2] + '合击',
          260,
          901,
          29,
          id ? '#783250' : '#044737',
          6
        );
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
            j
          );
        }
      });
    if (id) mount(t, exit);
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
}
