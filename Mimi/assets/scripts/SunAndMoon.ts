import { durations, homePoses, marks } from './Catalog';
import type { Stage } from './Animation';
export function sunAndMoon(state: Stage) {
  const {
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
  } = state;
  const { wash, sunset } = A;
  const { sin, cos } = Math;
  const paintRects = [
    [12, 6, 486, 493, 459, 454],
    [506, 7, 491, 485, 735, 309],
    [1012, 105, 524, 339, 1261, 400],
    [6, 516, 483, 489, 234, 754],
    [501, 511, 493, 494, 699, 828],
    [995, 605, 541, 372, 1244, 920],
  ];
  const sunRects = [
    [16, 63, 486, 400, 256, 439],
    [565, 75, 392, 384, 762, 266],
    [1040, 15, 470, 452, 1287, 255],
    [38, 522, 453, 497, 262, 769],
    [520, 550, 474, 428, 760, 952],
    [1043, 520, 475, 480, 1288, 773],
  ];
  function stamp(img, rect, x, y, w, ang = 0, mirror = 1) {
    const [sx, sy, sw, sh, ax, ay] = rect;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale((mirror * w) / sw, w / sw);
    c.drawImage(img, sx, sy, sw, sh, sx - ax, sy - ay, sw, sh);
    c.restore();
  }
  function paint(k, x, y, w, ang = 0, mirror = 1) {
    stamp(wash, paintRects[k], x, y, w, ang, mirror);
  }
  function orange(k, x, y, w, ang = 0, mirror = 1) {
    stamp(sunset, sunRects[k], x, y, w, ang, mirror);
  }
  function streak(x, y, X, Y, w, col) {
    const d = Math.atan2(Y - y, X - x),
      ox = sin(d) * w,
      oy = -cos(d) * w;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(X + ox, Y + oy, X, Y);
    c.quadraticCurveTo(X - ox, Y - oy, x, y);
    c.fill();
  }
  function dust(t, x, sz, dir) {
    const u = zone(t, 0, 350);
    alpha(gate(t, 0, 350, 57) * (1 - u * u), () =>
      paint(5, x + dir * ease(u) * 18, 342, sz * (0.43 + ease(u) * 0.57), 0, dir)
    );
  }
  function chip(t, x, y, warm, size = 1, num = 14) {
    if (t < 0 || t > 545) return;
    const palette = warm
      ? ['#f37324', '#ffd561', '#fff6b7', '#b9481a']
      : ['#0e6fac', '#75d7f4', '#fffddd', '#ffce50'];
    for (let i = 0; i < num; i++) {
      let u = t / (245 + ((i * 107) % 291));
      if (u >= 1) continue;
      let dx = sin(i * 8.75 + 1) * size * (45 + i * 5),
        dy = size * (76 + ((i * 57) % 157)),
        X = x + dx * u,
        Y = y - dy * u + u * u * (dy + 39);
      if (Y > 348) continue;
      alpha(1 - u * u, () => {
        let color = palette[i % 4],
          l = ((i % 4) + 2) * size;
        if (i % 3 === 0) spark(X, Y, 1.56 * l * (1 - u * 0.71), u * 6 + i, color);
        else streak(X - dx * 0.062, Y + (0.5 - u) * 16, X, Y, l, color);
      });
    }
  }
  function contact(t, x, y, z, warm) {
    const u = zone(t, 0, 258);
    if (t < 0 || u === 1) return;
    alpha((1 - u) ** 1.5, () => {
      halo(x, y, 88 * z, warm ? '#ffb737' : '#96edff');
      paint(warm ? 4 : 1, x, y, z * (44 + 129 * ease(u)), warm ? 0.12 : -0.15);
    });
    alpha(1 - zone(t, 7, 109), () => {
      spark(x, y, 41 * z * (1 - u), 0.48, '#fff9d5');
      halo(x, y, 32 * z, '#fff5b9');
    });
  }
  function back(t, start, x, orangeCat = false, duration = 300) {
    const garden = state.gardenMain;
    const home = homePoses[orangeCat ? 0 : 1];
    const total = state.attack && garden ? durations[state.attack.cat][state.attack.k] : Infinity;
    const end = garden ? Math.min(start + duration, total - 100) : start + duration;
    const span = Math.max(1, end - start);
    const u = zone(t, start, start + span),
      X = mix(x, garden ? home.x : 123, u),
      y = sin(Math.PI * u);
    oval(X, garden ? home.y : 345, 69 - y * 27, 6, '#895a3536');
    if (u > 0.92) {
      if (garden) {
        if (orangeCat) tiger(0, home.x, home.y);
        else sprite(0, home.x, home.y);
      } else if (orangeCat) tiger(1, 123, 345);
      else sprite(5, 123, 345);
      return;
    }
    if (orangeCat) tiger(2, X, 343 - 67 * y, 0.86, true, -0.17 + 0.42 * u);
    else sprite(3, X, 285 - 66 * y, 0.82, true, -0.18 + 0.41 * u);
    dust(t - start - span * 0.83, 139, 84, -1);
  }

  function quick(t) {
    const p = zone(t, 73, 220),
      x = 120 + 164 * (p * p * (3 - 2 * p));
    if (t > 317) {
      back(t, 317, 282, false, 254);
      return;
    }
    oval(x, 344, 71, 7, '#74533440');
    if (t < 89) sprite(1, 117, 345);
    else if (t < 164) sprite(3, x, 270, 0.85);
    else magic(0, x, 345);
    dust(t - 92, 65, 71, -1);
    alpha(gate(t, 190, 305, 36), () => {
      for (let j = 0; j < 3; j++) streak(334 + j * 14, 229, 384 + j * 10, 263, 5, '#ffedaf');
    });
  }
  // Track the tip of the leading forepaw. Save the previous 102 ms of its sweep only.
  function divePose(t) {
    let u = zone(t, 322, 468),
      q = u * u;
    return [263 + 40 * q, 188 + 34 * q, 0.82 + 0.14 * u, -0.28 * (1 - u)];
  }
  function paw(t) {
    const [x, y, z, a] = divePose(t);
    return [x + z * (67 * cos(a) - 82 * sin(a)), y + z * (67 * sin(a) + 82 * cos(a))];
  }
  function ribbon(at, t, span, width, colors) {
    const pts = [];
    for (let j = 0; j <= 19; j++) {
      const u = j / 19,
        [x, y] = at(t - span * (1 - u)),
        [X, Y] = at(t - span * (1 - u) + 1),
        r = Math.atan2(Y - y, X - x);
      pts.push([x, y, sin(r), -cos(r), width * u ** 0.9 * (0.38 + 0.62 * sin(u * 2.84))]);
    }
    for (let [lo, hi, col] of colors) {
      c.fillStyle = col;
      c.beginPath();
      for (let i = 0; i < 40; i++) {
        let [x, y, n, m, w] = pts[i < 20 ? i : 39 - i],
          f = (i < 20 ? lo : hi) * w;
        c.lineTo(x + n * f, y + m * f);
      }
      c.closePath();
      c.fill();
    }
  }
  // The blue veil is the only 4-5 attack backdrop; garden mode passes the
  // full-width bleed rect so it reaches the top and both screen edges.
  function heavy(t, bleed?: [number, number, number, number]) {
    const age = t - 468;
    dust(t - 125, 87, 125, -1);
    if (t > 710) {
      back(t, 710, 284, false, 275);
      return;
    }
    let x = 118,
      y = 345,
      k = 1,
      z = 0.97,
      r = 0;
    if (t < 132) x -= 11 * sin((t / 132) * Math.PI);
    else if (t < 238) {
      const u = zone(t, 132, 238);
      k = 2;
      x = 128 + 58 * u;
      y = 287 - 114 * u + 36 * u * u;
      z = 0.89;
    } else if (t < 322) {
      const u = zone(t, 238, 322);
      k = 3;
      x = 190 + 60 * u;
      y = 201 - 11 * sin(u * Math.PI);
      r = -0.18 + 0.52 * u;
      z = 0.82;
    } else if (t < 602) {
      k = 4;
      [x, y, z, r] = divePose(t);
      y += zone(t, 540, 602) ** 2 * 34;
    } else {
      k = 5;
      x = 288;
      z = 0.95;
    }
    const light = gate(t, 112, 586, 100);
    alpha(0.175 * light, () => {
      c.fillStyle = '#173565';
      const r = bleed || [0, 77, 520, 282];
      c.fillRect(r[0], r[1], r[2], r[3]);
    });
    oval(x, 345, y < 286 ? 48 : 68, 6, '#83603844');
    if (t >= 320 && t < 558) {
      const [px, py] = paw(t),
        amp = gate(t, 320, 552, 65);
      alpha(amp, () => {
        paint(0, px - 6, py - 9, 139 + 31 * zone(t, 340, 466), 0.03);
        ribbon(paw, Math.min(t, 467), 98, 14, [
          [-1, 1, '#40dcff'],
          [-0.6, 0.34, '#fff7d9'],
        ]);
        halo(px, py, 44, '#aef5ff');
      });
    }
    sprite(k, x, y, z, false, r);
    if (t >= 320 && age < 18) {
      const [X, Y] = paw(t);
      spark(X, Y, 10 + sin(t * 0.066) * 3, 0.15, '#fff2b3');
    }
    if (age >= 0) {
      const u = zone(age, 0, 295);
      alpha((1 - u * u) * gate(age, 0, 295, 51), () => paint(2, 364, 338, 108 + 148 * ease(u)));
    }
  }
  function fishCast(t) {
    const hx = state.gardenMain ? homePoses[1].x : 123,
      hy = state.gardenMain ? homePoses[1].y : 345;
    const a = gate(t, 49, 1120, 154);
    alpha(a, () => {
      halo(122, 239, 115, '#7cdaff');
      sigil(127, 333, 100, t * 0.002, 0.18);
    });
    if (t < 91 || t > 1130) sprite(0, hx, hy);
    else if (t < 320 || t > 963) magic(1, 117, 345);
    else magic(2, 129, 237 - 16 * sin((t - 320) * 0.006));
    for (let j = 0; j < 3; j++) {
      const h = marks[1][2][j],
        f = t - h + 410;
      const pos = (v) => {
        const u = clamp(v / 410);
        return [159 + 226 * u, 192 + j * 16 + u * (82 - j * 16) - sin(Math.PI * u) * [62, -43, 105][j]];
      };
      alpha(gate(f, 0, 440, 69), () => {
        const [x, y] = pos(f),
          [X, Y] = pos(f - 5);
        ribbon(pos, f, 164, 11, [
          [-1, 1, '#43c2eab3'],
          [-0.43, 0.25, '#effff4'],
        ]);
        for (let m = 1; m < 5; m++) {
          const [sx, sy] = pos(f - m * 39);
          spark(sx, sy + sin(m * 4) * 10, 5 - m * 0.72, t * 0.004, '#ffed9e');
        }
        halo(x, y, 46, '#7cdafa');
        magic(4, x, y, (j === 2 ? 1.04 : 0.77) * (0.3 + 0.7 * zone(f, 0, 90)), Math.atan2(y - Y, x - X));
      });
    }
  }
  function shadows(t) {
    alpha(gate(t, 63, 1395, 204), () => {
      halo(199, 208, 178, '#577ee4');
      moon(185, 195, 99, 2.25, '#ffe498');
      alpha(0.5, () => sigil(197, 209, 118, t * 0.0006));
    });
    if (t < 162) sprite(1, 118, 345);
    if (t >= 162 && t < 285)
      alpha(1 - zone(t, 212, 285), () =>
        sprite(2, 124 + zone(t, 162, 285) * 75, 290 - zone(t, 162, 285) * 110)
      );
    const starts = [
      [117, 279],
      [130, 164],
      [193, 201],
    ];
    for (let j = 0; j < 3; j++) {
      const h = marks[1][3][j],
        f = t - h,
        [xx, yy] = starts[j];
      const pos = (v) => {
        let u = zone(v, -175, 0);
        return [xx + (324 - xx) * u ** 1.5, yy + (269 - yy) * u ** 1.5 - 14 * sin(u * Math.PI)];
      };
      alpha(gate(t, 171 + j * 48, h + 62, 77), () => {
        const [x, y] = pos(f),
          z = 0.54 + 0.21 * zone(f, -175, 0);
        halo(x, y, 65, '#719bf5');
        if (f > -190) {
          ribbon(pos, f, 116, 22, [
            [-1, 1, j === 1 ? '#cd91ff' : '#56abee'],
            [-0.27, 0.27, '#fffbee'],
          ]);
        }
        sprite(3, x, y, z, false, Math.atan2(269 - yy, 324 - xx) + 0.12);
      });
    }
    if (t >= 969 && t < 1300) {
      const u = zone(t, 970, 1196);
      alpha(gate(t, 969, 1300, 73), () => {
        paint(0, 366, 185 + 112 * u * u, 143);
        sprite(4, 268 + 34 * u, 180 + 39 * u * u, 0.96);
      });
    }
    if (t >= 1298) back(t, 1298, 290, false, 254);
  }
  function cosmos(t) {
    const a = gate(t, 126, 1745, 248),
      v = zone(t, 473, 1390);
    if (!a) return;
    alpha(a, () => {
      const grad = c.createLinearGradient(0, 0, 410, 1024);
      ['#0b153e', '#18276c', '#294990', '#3c2a75', '#201942'].forEach((col, i) =>
        grad.addColorStop(i / 4, col)
      );
      c.fillStyle = grad;
      c.fillRect(0, 0, 520, 1024);
      halo(295, 459, 361, '#3583d2');
      alpha(0.42, () => halo(0, 718, 281, '#8049b8'));
      for (let i = 0; i < 116; i++) {
        let b = 2.4 * i,
          r = 26 + ((i * 83 + t * (0.09 + 0.06 * (i % 4))) % 603),
          x = 260 + r * cos(b),
          y = 477 + r * sin(b);
        if (i % 4 === 0)
          beam(x - r * cos(b) * 0.24, y - r * sin(b) * 0.24, x, y, 1.7, i % 8 ? '#89fbff' : '#b6adff');
        spark(
          x,
          y,
          1.1 + (i % 7) * 0.69 * (1 + 0.56 * sin(t * 0.007 + i)),
          i * 0.82,
          i % 2 ? '#fff7d3' : '#8eedff'
        );
      }
      alpha(0.72, () => {
        sigil(260, 453, 207 + 60 * v, t * 0.00061);
        alpha(0.48, () => sigil(260, 453, 272 + 130 * v, -t * 0.00043));
        moon(256, 432, 175, 2.1, '#ffe891');
      });
      const show = gate(t, 390, 1430, 192);
      alpha(show, () => {
        let veil = c.createLinearGradient(0, 45, 0, 201);
        veil.addColorStop(0, '#0e1c4c00');
        veil.addColorStop(0.44, '#0e1c4cfa');
        veil.addColorStop(1, '#0e1c4c00');
        c.fillStyle = veil;
        c.fillRect(0, 45, 520, 160);
        txt('星  河  神  爪', 260, 111, 54, '#ffe492');
        for (let i of [-1, 1]) {
          spark(260 + i * 210, 111, 13, 0, '#ffe394');
          line(168, 153, 352, 153, 1, '#e8c780');
        }
        const z = 0.28 + 0.7 * ease((t - 400) / 510) + 0.3 * zone(t, 900, 1360) ** 2;
        halo(268, 462, 240, '#98d7ff');
        magic(3, 260, 447 - 35 * sin(Math.PI * v), z, -0.07 + 0.135 * v);
        for (let j = 0; j < 8; j++) {
          const ang = t * 0.003 + (j * tau) / 8,
            x = 258 + cos(ang) * 265,
            y = 502 + sin(ang) * 246;
          magic(4, x, y, 0.46 + 0.26 * (1 + sin(ang)), ang + Math.PI / 2);
        }
        txt(state.attack.g.length + ' 只暹罗猫合击', 260, 865, 28, '#fff4cf');
      });
      if (t > 1100) {
        let p = zone(t, 1100, 1560);
        alpha(zone(t, 1100, 1350), () => {
          for (let i = 0; i < 35; i++) {
            const b = i * 2.4 - t * 0.0018,
              r = 650 - 490 * p;
            beam(
              259 + cos(b) * r * 1.76,
              480 + sin(b) * r * 1.76,
              259 + cos(b) * r,
              480 + sin(b) * r,
              i % 3 ? 2 : 6,
              i % 2 ? '#ffe096' : '#a8f8ff'
            );
          }
        });
      }
    });
    const u = zone(t, 1270, 1560);
    alpha(gate(t, 1260, 1710, 106), () => {
      const x = 260 + 129 * u * u,
        y = 480 - 193 * u * u,
        r = 1 + 3.36 * sin(u * Math.PI);
      halo(x, y, 79 * r, '#ffb433');
      magic(5, x, y, r, -0.31 * u);
    });
    if (t > 1559) {
      alpha(gate(t, 1560, 1940, 80), () => paint(1, 387, 289, 160 + ease((t - 1560) / 300) * 370));
      const q = zone(t, 1560, 2090);
      alpha(1 - q, () => {
        halo(383, 291, 370 * (1 - q), '#fff1b7');

        for (let i = 0; i < 41; i++) {
          const a = i * 2.4,
            r = ease(q) * (174 + 17 * (i % 29));
          spark(
            383 + r * cos(a),
            299 + r * sin(a),
            6 + (i % 11),
            a + t * 0.006,
            i % 3 ? '#ffbd41' : '#fff4df'
          );
        }
      });
    }
  }
  function ultPose(t) {
    if (t < 118) sprite(1, 121, 345);
    else if (t < 1850) magic(1, 124, 344);
    else if (t < 2070) sprite(5, 123, 345);
    else if (state.gardenMain) sprite(0, homePoses[1].x, homePoses[1].y);
    else sprite(0, 123, 345);
  }
  function flame(t, x, y, w) {
    alpha(0.87, () => paint(3, x, y, w, t * 0.008));
  }
  function jab(t) {
    if (t > 331) {
      back(t, 331, 270, true, 260);
      return;
    }
    const u = zone(t, 87, 225),
      x = 120 + 159 * u * u * (3 - 2 * u);
    oval(x, 345, 73, 6, '#89634244');
    dust(t - 89, 89, 78, -1);
    if (t < 90) tiger(1, 112, 345);
    else if (t < 160) tiger(2, x, 304, 0.9);
    else {
      for (let j = 0; j < 3; j++) beam(x - 119, 251 + j * 15, x + 45, 249 + j * 14, 5 - j, '#ffa740');
      orange(0, x, 345, 225);
    }
  }
  function smash(t) {
    if (t >= 734) {
      back(t, 734, 281, true, 262);
      return;
    }
    const u = zone(t, 121, 281),
      x = 116 + 144 * u;
    oval(x, 345, 74, 8, '#89634244');
    dust(t - 99, 97, 105, -1);
    if (t < 121) tiger(1, 117 - 9 * sin(t * 0.026), 345);
    else if (t < 281) tiger(2, x, 341 - 27 * sin(Math.PI * u));
    else if (t < 386) {
      tiger(3, 260, 344, 1.06, false, -0.06);
      halo(312, 202, 45, '#ffd06c');
      spark(312, 192, 11, 0.5, '#fff8da');
    } else if (t < 550) {
      const q = zone(t, 386, 465);
      alpha(gate(t, 386, 538, 46), () => paint(3, 300, 228, 219, 1 + q));
      tiger(4, 275 + 23 * q, 295 + 50 * q * q, 1, false, -0.12 * (1 - q));
    } else tiger(5, 290, 344);
    dust(t - 463, 366, 245, 1);
  }
  function roll(t) {
    if (t < 110) {
      tiger(1, 118, 345);
      return;
    }
    if (t >= 934) {
      back(t, 934, 270, true, 239);
      return;
    }
    const pieces = [
      [110, 117, 278],
      [347, 318, 273],
      [456, 199, 173],
      [574, 318, 263],
      [691, 155, 237],
      [826, 320, 276],
      [934, 261, 274],
    ];
    let i = 1;
    while (i < pieces.length - 1 && pieces[i][0] < t) i++;
    const [a, x, y] = pieces[i - 1],
      [b, X, Y] = pieces[i];
    const pos = (v) => {
      let p = zone(v, a, b);
      return [mix(x, X, p), mix(y, Y, p) - sin(p * Math.PI) * (i === 1 ? 15 : 30)];
    };
    const [xx, yy] = pos(t);
    oval(xx, 345, 48, 6, '#62312244');
    ribbon(pos, t, 123, 27, [
      [-1, 1, '#ec521e'],
      [-0.69, 0.63, '#ffc13c'],
      [-0.1, 0.54, '#fff6ac'],
    ]);
    halo(xx, yy, 107, '#ffc433');
    flame(t, xx, yy, 174);
    orange(1, xx, yy, 134, t * 0.019);
    for (const h of marks[0][2]) dust(t - h, 353, 111, -1);
  }
  function launch(t) {
    if (t < 121) {
      tiger(1, 107, 345);
      return;
    }
    if (t > 1120) {
      back(t, 1120, 292, true, 263);
      return;
    }
    const u = zone(t, 120, 300),
      rise = zone(t, 300, 594);
    if (t < 300) {
      tiger(2, 109 + 143 * u, 341 - 25 * sin(u * Math.PI));
      dust(t - 125, 90, 100, -1);
      return;
    }
    if (t < 594) {
      const x = 253 + 54 * sin(rise * Math.PI),
        y = 293 - 111 * ease(rise);
      flame(t, x - 6, y + 17, 189);
      orange(2, x, y, 194, -0.12 + 0.2 * rise);
    } else if (t < 771) {
      let f = zone(t, 594, 771);
      flame(t, 270, 184, 161);
      orange(1, 270, 184 - 19 * sin(Math.PI * f), 116, f * tau);
    } else if (t < 1050) {
      const p = zone(t, 771, 956),
        x = 270 + 39 * p,
        y = 172 + 77 * p * p;
      flame(t, x, y, 182);
      orange(5, x, y, 191);
    } else tiger(5, 286, 345);
    dust(t - 958, 364, 234, -1);
  }
  function sunsetPose(t) {
    if (t < 137) tiger(1, 117, 345);
    else if (t < 360) orange(2, 134 + zone(t, 137, 360) * 118, 286 - zone(t, 137, 360) * 188, 191);
    else if (t > 1710 && t < 1960) orange(4, 311, 345, 228);
    else if (t >= 1960) back(t, 1960, 311, true, 267);
  }
  function sunsetScene(t) {
    const f = gate(t, 115, 1600, 237),
      v = zone(t, 336, 1290);
    alpha(f, () => {
      const sky = c.createLinearGradient(0, 0, 0, 1024);
      ['#651d2d', '#c94218', '#ffac29', '#ffdc72', '#b42f1d'].forEach((col, i) =>
        sky.addColorStop(i / 4, col)
      );
      c.fillStyle = sky;
      c.fillRect(0, 0, 520, 1024);
      const sy = 504 - 105 * ease(v);
      halo(258, sy, 398, '#fff5ae');
      oval(260, sy, 207, 207, '#ffecab');
      for (let j = 0; j < 38; j++) {
        let b = (j * tau) / 38 + v * 0.12,
          rr = 211 + 37 * cos(j * 13);
        alpha(0.26, () =>
          streak(260 + rr * cos(b), sy + rr * sin(b), 260 + 673 * cos(b), sy + 673 * sin(b), 67, '#ffdb6b')
        );
      }
      for (let i = 0; i < 65; i++) {
        const x = (i * 73 + 20 * sin(t * 0.003 + i)) % 535,
          y = 1031 - ((i * 127 + t * (0.13 + 0.04 * (i % 7))) % 1100);
        streak(x, y, x + 4, y - 10 - (i % 14), 2 + (i % 4), i % 2 ? '#fff1be' : '#fc7f19');
      }
      alpha(0.68, () => paint(3, 260, 474, 633, 1.5 + v * 2));
      for (let j = 0; j < 4; j++)
        paint(5, 70 + j * 150, 848 + 42 * sin(j * 2 + t * 0.005), 350, 0.04 * sin(j), j % 2 ? -1 : 1);
    });
    alpha(gate(t, 345, 1380, 149), () => {
      txt('大 橘 压 顶', 260, 121, 63, '#81351f', 8);
      txt(state.attack.g.length + ' 只橘猫合击', 260, 909, 28, '#7e2c15', 5);
    });
    alpha(gate(t, 350, 1575, 143), () => {
      let u = zone(t, 1180, 1530),
        p = u * u;
      const x = 260 + p * 104,
        y = 419 + 70 * v - 230 * p;
      const w = (123 + 310 * ease((t - 355) / 536) + 166 * zone(t, 838, 1200) ** 2) * (1 - p) + 209 * p;
      if (t < 1430) orange(3, x, y, w, -0.09 + 0.15 * v);
      else orange(4, x, 214 + p * 130, 225 + 86 * (1 - p));
    });
    if (t >= 1410 && t < 1531)
      for (let j = 0; j < 17; j++) beam(231 + j * 18, 40, 242 + j * 18, 290, 3, '#ffcf70');
    if (t >= 1530) {
      const q = zone(t, 1530, 2120);
      alpha(1 - q, () => {
        halo(369, 311, 487 * (1 - q), '#ffd56f');
        paint(4, 374, 311, 166 + ease(q) * 716);
        paint(5, 300, 362, 538 * ease(q * 3));
        chip(t - 1530, 349, 329, true, 2.6, 48);
      });
    }
  }

  return {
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
    ribbon,
    streak,
  };
}
