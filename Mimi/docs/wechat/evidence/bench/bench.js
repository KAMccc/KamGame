"use strict";
(() => {
  // assets/scripts/Catalog.ts
  var names = ["\u6A58\u732B", "\u66B9\u7F57\u732B", "\u5976\u725B\u732B", "\u5E03\u5076\u732B"];
  var artNames = [
    ["\u8089\u57AB\u76F4\u62F3", "\u53CC\u722A\u64BC\u5730", "\u706B\u8F6E\u4E09\u649E", "\u5347\u9F99\u5760\u51FB", "\u5927\u6A58\u538B\u9876"],
    ["\u8F7B\u722A\u5FEB\u62CD", "\u7834\u7A7A\u91CD\u6251", "\u7EB8\u9C7C\u4E09\u8FDE", "\u6708\u5F71\u5206\u8EAB", "\u661F\u6CB3\u795E\u722A"],
    ["\u55B5\u55B5\u53D1\u7403", "\u5F3A\u529B\u6263\u6740", "\u5F39\u5C04\u4E09\u8FDE", "\u95EA\u7535\u56DE\u65CB", "\u8D85\u7EA7\u4E16\u754C\u6CE2"],
    ["\u5C0F\u718A\u51FA\u51FB", "\u718A\u718A\u98DE\u6251", "\u73A9\u5076\u8FDE\u51FB", "\u68A6\u5883\u6E38\u884C", "\u5DE8\u718A\u62B1\u62B1"]
  ];
  var labels = ["2\u20133", "4\u20135", "6\u20137", "8\u20139", "10+"];
  var tierSizes = [3, 5, 7, 9, 12];
  var marks = [
    [[225], [465], [347, 574, 826], [382, 956], [1530]],
    [[220], [468], [525, 728, 960], [467, 693, 910, 1196], [1560]],
    [[344], [645], [355, 673, 991], [381, 624, 867, 1190], [1560]],
    [[335], [645], [501, 710, 961], [454, 686, 918, 1150], [1550]]
  ];
  var durations = [
    [660, 1030, 1200, 1410, 2250],
    [635, 1040, 1290, 1560, 2240],
    [844, 1280, 1370, 1610, 2270],
    [859, 1400, 1450, 1660, 2450]
  ];
  var colors = ["#b34420", "#245e89", "#237150", "#a13264"];

  // assets/scripts/SunAndMoon.ts
  function sunAndMoon(state) {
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
      line
    } = state;
    const { wash, sunset } = A;
    const { sin, cos } = Math;
    const paintRects = [
      [12, 6, 486, 493, 459, 454],
      [506, 7, 491, 485, 735, 309],
      [1012, 105, 524, 339, 1261, 400],
      [6, 516, 483, 489, 234, 754],
      [501, 511, 493, 494, 699, 828],
      [995, 605, 541, 372, 1244, 920]
    ];
    const sunRects = [
      [16, 63, 486, 400, 256, 439],
      [565, 75, 392, 384, 762, 266],
      [1040, 15, 470, 452, 1287, 255],
      [38, 522, 453, 497, 262, 769],
      [520, 550, 474, 428, 760, 952],
      [1043, 520, 475, 480, 1288, 773]
    ];
    function stamp(img, rect, x, y, w, ang = 0, mirror = 1) {
      const [sx, sy, sw, sh, ax, ay] = rect;
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.scale(mirror * w / sw, w / sw);
      c.drawImage(img, sx, sy, sw, sh, sx - ax, sy - ay, sw, sh);
      c.restore();
    }
    function paint(k, x, y, w, ang = 0, mirror = 1) {
      stamp(wash, paintRects[k], x, y, w, ang, mirror);
    }
    function orange(k, x, y, w, ang = 0, mirror = 1) {
      stamp(sunset, sunRects[k], x, y, w, ang, mirror);
    }
    function streak(x, y, X, Y, w, col2) {
      const d = Math.atan2(Y - y, X - x), ox = sin(d) * w, oy = -cos(d) * w;
      c.fillStyle = col2;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(X + ox, Y + oy, X, Y);
      c.quadraticCurveTo(X - ox, Y - oy, x, y);
      c.fill();
    }
    function dust(t, x, sz, dir) {
      const u = zone(t, 0, 350);
      alpha(
        gate(t, 0, 350, 57) * (1 - u * u),
        () => paint(5, x + dir * ease(u) * 18, 342, sz * (0.43 + ease(u) * 0.57), 0, dir)
      );
    }
    function chip(t, x, y, warm, size = 1, num = 14) {
      if (t < 0 || t > 545) return;
      const palette = warm ? ["#f37324", "#ffd561", "#fff6b7", "#b9481a"] : ["#0e6fac", "#75d7f4", "#fffddd", "#ffce50"];
      for (let i = 0; i < num; i++) {
        let u = t / (245 + i * 107 % 291);
        if (u >= 1) continue;
        let dx = sin(i * 8.75 + 1) * size * (45 + i * 5), dy = size * (76 + i * 57 % 157), X = x + dx * u, Y = y - dy * u + u * u * (dy + 39);
        if (Y > 348) continue;
        alpha(1 - u * u, () => {
          let color = palette[i % 4], l = (i % 4 + 2) * size;
          if (i % 3 === 0) spark(X, Y, 1.56 * l * (1 - u * 0.71), u * 6 + i, color);
          else streak(X - dx * 0.062, Y + (0.5 - u) * 16, X, Y, l, color);
        });
      }
    }
    function contact(t, x, y, z, warm) {
      const u = zone(t, 0, 258);
      if (t < 0 || u === 1) return;
      alpha((1 - u) ** 1.5, () => {
        halo(x, y, 88 * z, warm ? "#ffb737" : "#96edff");
        paint(warm ? 4 : 1, x, y, z * (44 + 129 * ease(u)), warm ? 0.12 : -0.15);
      });
      alpha(1 - zone(t, 7, 109), () => {
        spark(x, y, 41 * z * (1 - u), 0.48, "#fff9d5");
        halo(x, y, 32 * z, "#fff5b9");
      });
    }
    function back(t, start, x, orangeCat = false, duration = 300) {
      const u = zone(t, start, start + duration), X = mix(x, 123, u), y = sin(Math.PI * u);
      oval(X, 345, 69 - y * 27, 6, "#895a3536");
      if (u > 0.92) {
        if (orangeCat) tiger(1, 123, 345);
        else sprite(5, 123, 345);
        return;
      }
      if (orangeCat) tiger(2, X, 343 - 67 * y, 0.86, true, -0.17 + 0.42 * u);
      else sprite(3, X, 285 - 66 * y, 0.82, true, -0.18 + 0.41 * u);
      dust(t - start - duration * 0.83, 139, 84, -1);
    }
    function quick(t) {
      const p = zone(t, 73, 220), x = 120 + 164 * (p * p * (3 - 2 * p));
      if (t > 317) {
        back(t, 317, 282, false, 254);
        return;
      }
      oval(x, 344, 71, 7, "#74533440");
      if (t < 89) sprite(1, 117, 345);
      else if (t < 164) sprite(3, x, 270, 0.85);
      else magic(0, x, 345);
      dust(t - 92, 65, 71, -1);
      alpha(gate(t, 190, 305, 36), () => {
        for (let j = 0; j < 3; j++) streak(334 + j * 14, 229, 384 + j * 10, 263, 5, "#ffedaf");
      });
    }
    function divePose(t) {
      let u = zone(t, 322, 468), q = u * u;
      return [263 + 40 * q, 188 + 34 * q, 0.82 + 0.14 * u, -0.28 * (1 - u)];
    }
    function paw(t) {
      const [x, y, z, a] = divePose(t);
      return [x + z * (67 * cos(a) - 82 * sin(a)), y + z * (67 * sin(a) + 82 * cos(a))];
    }
    function ribbon(at, t, span, width, colors2) {
      const pts = [];
      for (let j = 0; j <= 19; j++) {
        const u = j / 19, [x, y] = at(t - span * (1 - u)), [X, Y] = at(t - span * (1 - u) + 1), r = Math.atan2(Y - y, X - x);
        pts.push([x, y, sin(r), -cos(r), width * u ** 0.9 * (0.38 + 0.62 * sin(u * 2.84))]);
      }
      for (let [lo, hi, col2] of colors2) {
        c.fillStyle = col2;
        c.beginPath();
        for (let i = 0; i < 40; i++) {
          let [x, y, n, m, w] = pts[i < 20 ? i : 39 - i], f = (i < 20 ? lo : hi) * w;
          c.lineTo(x + n * f, y + m * f);
        }
        c.closePath();
        c.fill();
      }
    }
    function heavy(t) {
      const age = t - 468;
      dust(t - 125, 87, 125, -1);
      if (t > 710) {
        back(t, 710, 284, false, 275);
        return;
      }
      let x = 118, y = 345, k = 1, z = 0.97, r = 0;
      if (t < 132) x -= 11 * sin(t / 132 * Math.PI);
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
        c.fillStyle = "#173565";
        c.fillRect(0, 77, 520, 282);
      });
      oval(x, 345, y < 286 ? 48 : 68, 6, "#83603844");
      if (t >= 320 && t < 558) {
        const [px, py] = paw(t), amp = gate(t, 320, 552, 65);
        alpha(amp, () => {
          paint(0, px - 6, py - 9, 139 + 31 * zone(t, 340, 466), 0.03);
          ribbon(paw, Math.min(t, 467), 98, 14, [
            [-1, 1, "#40dcff"],
            [-0.6, 0.34, "#fff7d9"]
          ]);
          halo(px, py, 44, "#aef5ff");
        });
      }
      sprite(k, x, y, z, false, r);
      if (t >= 320 && age < 18) {
        const [X, Y] = paw(t);
        spark(X, Y, 10 + sin(t * 0.066) * 3, 0.15, "#fff2b3");
      }
      if (age >= 0) {
        const u = zone(age, 0, 295);
        alpha((1 - u * u) * gate(age, 0, 295, 51), () => paint(2, 364, 338, 108 + 148 * ease(u)));
      }
    }
    function fishCast(t) {
      const a = gate(t, 49, 1120, 154);
      alpha(a, () => {
        halo(122, 239, 115, "#7cdaff");
        sigil(127, 333, 100, t * 2e-3, 0.18);
      });
      if (t < 91 || t > 1130) sprite(0, 123, 345);
      else if (t < 320 || t > 963) magic(1, 117, 345);
      else magic(2, 129, 237 - 16 * sin((t - 320) * 6e-3));
      for (let j = 0; j < 3; j++) {
        const h = marks[1][2][j], f = t - h + 410;
        const pos = (v) => {
          const u = clamp(v / 410);
          return [159 + 226 * u, 192 + j * 16 + u * (82 - j * 16) - sin(Math.PI * u) * [62, -43, 105][j]];
        };
        alpha(gate(f, 0, 440, 69), () => {
          const [x, y] = pos(f), [X, Y] = pos(f - 5);
          ribbon(pos, f, 164, 11, [
            [-1, 1, "#43c2eab3"],
            [-0.43, 0.25, "#effff4"]
          ]);
          for (let m = 1; m < 5; m++) {
            const [sx, sy] = pos(f - m * 39);
            spark(sx, sy + sin(m * 4) * 10, 5 - m * 0.72, t * 4e-3, "#ffed9e");
          }
          halo(x, y, 46, "#7cdafa");
          magic(4, x, y, (j === 2 ? 1.04 : 0.77) * (0.3 + 0.7 * zone(f, 0, 90)), Math.atan2(y - Y, x - X));
        });
      }
    }
    function shadows(t) {
      alpha(gate(t, 63, 1395, 204), () => {
        halo(199, 208, 178, "#577ee4");
        moon(185, 195, 99, 2.25, "#ffe498");
        alpha(0.5, () => sigil(197, 209, 118, t * 6e-4));
      });
      if (t < 162) sprite(1, 118, 345);
      if (t >= 162 && t < 285)
        alpha(
          1 - zone(t, 212, 285),
          () => sprite(2, 124 + zone(t, 162, 285) * 75, 290 - zone(t, 162, 285) * 110)
        );
      const starts = [
        [117, 279],
        [130, 164],
        [193, 201]
      ];
      for (let j = 0; j < 3; j++) {
        const h = marks[1][3][j], f = t - h, [xx, yy] = starts[j];
        const pos = (v) => {
          let u = zone(v, -175, 0);
          return [xx + (324 - xx) * u ** 1.5, yy + (269 - yy) * u ** 1.5 - 14 * sin(u * Math.PI)];
        };
        alpha(gate(t, 171 + j * 48, h + 62, 77), () => {
          const [x, y] = pos(f), z = 0.54 + 0.21 * zone(f, -175, 0);
          halo(x, y, 65, "#719bf5");
          if (f > -190) {
            ribbon(pos, f, 116, 22, [
              [-1, 1, j === 1 ? "#cd91ff" : "#56abee"],
              [-0.27, 0.27, "#fffbee"]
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
      const a = gate(t, 126, 1745, 248), v = zone(t, 473, 1390);
      if (!a) return;
      alpha(a, () => {
        const grad = c.createLinearGradient(0, 0, 410, 1024);
        ["#0b153e", "#18276c", "#294990", "#3c2a75", "#201942"].forEach(
          (col2, i) => grad.addColorStop(i / 4, col2)
        );
        c.fillStyle = grad;
        c.fillRect(0, 0, 520, 1024);
        halo(295, 459, 361, "#3583d2");
        alpha(0.42, () => halo(0, 718, 281, "#8049b8"));
        for (let i = 0; i < 116; i++) {
          let b = 2.4 * i, r = 26 + (i * 83 + t * (0.09 + 0.06 * (i % 4))) % 603, x = 260 + r * cos(b), y = 477 + r * sin(b);
          if (i % 4 === 0)
            beam(x - r * cos(b) * 0.24, y - r * sin(b) * 0.24, x, y, 1.7, i % 8 ? "#89fbff" : "#b6adff");
          spark(
            x,
            y,
            1.1 + i % 7 * 0.69 * (1 + 0.56 * sin(t * 7e-3 + i)),
            i * 0.82,
            i % 2 ? "#fff7d3" : "#8eedff"
          );
        }
        alpha(0.72, () => {
          sigil(260, 453, 207 + 60 * v, t * 61e-5);
          alpha(0.48, () => sigil(260, 453, 272 + 130 * v, -t * 43e-5));
          moon(256, 432, 175, 2.1, "#ffe891");
        });
        const show = gate(t, 390, 1430, 192);
        alpha(show, () => {
          let veil = c.createLinearGradient(0, 45, 0, 201);
          veil.addColorStop(0, "#0e1c4c00");
          veil.addColorStop(0.44, "#0e1c4cfa");
          veil.addColorStop(1, "#0e1c4c00");
          c.fillStyle = veil;
          c.fillRect(0, 45, 520, 160);
          txt("\u661F  \u6CB3  \u795E  \u722A", 260, 111, 54, "#ffe492");
          for (let i of [-1, 1]) {
            spark(260 + i * 210, 111, 13, 0, "#ffe394");
            line(168, 153, 352, 153, 1, "#e8c780");
          }
          const z = 0.28 + 0.7 * ease((t - 400) / 510) + 0.3 * zone(t, 900, 1360) ** 2;
          halo(268, 462, 240, "#98d7ff");
          magic(3, 260, 447 - 35 * sin(Math.PI * v), z, -0.07 + 0.135 * v);
          for (let j = 0; j < 8; j++) {
            const ang = t * 3e-3 + j * tau / 8, x = 258 + cos(ang) * 265, y = 502 + sin(ang) * 246;
            magic(4, x, y, 0.46 + 0.26 * (1 + sin(ang)), ang + Math.PI / 2);
          }
          txt(state.attack.g.length + " \u53EA\u66B9\u7F57\u732B\u5408\u51FB", 260, 865, 28, "#fff4cf");
        });
        if (t > 1100) {
          let p = zone(t, 1100, 1560);
          alpha(zone(t, 1100, 1350), () => {
            for (let i = 0; i < 35; i++) {
              const b = i * 2.4 - t * 18e-4, r = 650 - 490 * p;
              beam(
                259 + cos(b) * r * 1.76,
                480 + sin(b) * r * 1.76,
                259 + cos(b) * r,
                480 + sin(b) * r,
                i % 3 ? 2 : 6,
                i % 2 ? "#ffe096" : "#a8f8ff"
              );
            }
          });
        }
      });
      const u = zone(t, 1270, 1560);
      alpha(gate(t, 1260, 1710, 106), () => {
        const x = 260 + 129 * u * u, y = 480 - 193 * u * u, r = 1 + 3.36 * sin(u * Math.PI);
        halo(x, y, 79 * r, "#ffb433");
        magic(5, x, y, r, -0.31 * u);
      });
      if (t > 1559) {
        alpha(gate(t, 1560, 1940, 80), () => paint(1, 387, 289, 160 + ease((t - 1560) / 300) * 370));
        const q = zone(t, 1560, 2090);
        alpha(1 - q, () => {
          halo(383, 291, 370 * (1 - q), "#fff1b7");
          for (let i = 0; i < 41; i++) {
            const a2 = i * 2.4, r = ease(q) * (174 + 17 * (i % 29));
            spark(
              383 + r * cos(a2),
              299 + r * sin(a2),
              6 + i % 11,
              a2 + t * 6e-3,
              i % 3 ? "#ffbd41" : "#fff4df"
            );
          }
        });
      }
    }
    function ultPose(t) {
      if (t < 118) sprite(1, 121, 345);
      else if (t < 1850) magic(1, 124, 344);
      else if (t < 2070) sprite(5, 123, 345);
      else sprite(0, 123, 345);
    }
    function flame(t, x, y, w) {
      alpha(0.87, () => paint(3, x, y, w, t * 8e-3));
    }
    function jab(t) {
      if (t > 331) {
        back(t, 331, 270, true, 260);
        return;
      }
      const u = zone(t, 87, 225), x = 120 + 159 * u * u * (3 - 2 * u);
      oval(x, 345, 73, 6, "#89634244");
      dust(t - 89, 89, 78, -1);
      if (t < 90) tiger(1, 112, 345);
      else if (t < 160) tiger(2, x, 304, 0.9);
      else {
        for (let j = 0; j < 3; j++) beam(x - 119, 251 + j * 15, x + 45, 249 + j * 14, 5 - j, "#ffa740");
        orange(0, x, 345, 225);
      }
    }
    function smash(t) {
      if (t >= 734) {
        back(t, 734, 281, true, 262);
        return;
      }
      const u = zone(t, 121, 281), x = 116 + 144 * u;
      oval(x, 345, 74, 8, "#89634244");
      dust(t - 99, 97, 105, -1);
      if (t < 121) tiger(1, 117 - 9 * sin(t * 0.026), 345);
      else if (t < 281) tiger(2, x, 341 - 27 * sin(Math.PI * u));
      else if (t < 386) {
        tiger(3, 260, 344, 1.06, false, -0.06);
        halo(312, 202, 45, "#ffd06c");
        spark(312, 192, 11, 0.5, "#fff8da");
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
        [934, 261, 274]
      ];
      let i = 1;
      while (i < pieces.length - 1 && pieces[i][0] < t) i++;
      const [a, x, y] = pieces[i - 1], [b, X, Y] = pieces[i];
      const pos = (v) => {
        let p = zone(v, a, b);
        return [mix(x, X, p), mix(y, Y, p) - sin(p * Math.PI) * (i === 1 ? 15 : 30)];
      };
      const [xx, yy] = pos(t);
      oval(xx, 345, 48, 6, "#62312244");
      ribbon(pos, t, 123, 27, [
        [-1, 1, "#ec521e"],
        [-0.69, 0.63, "#ffc13c"],
        [-0.1, 0.54, "#fff6ac"]
      ]);
      halo(xx, yy, 107, "#ffc433");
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
      const u = zone(t, 120, 300), rise = zone(t, 300, 594);
      if (t < 300) {
        tiger(2, 109 + 143 * u, 341 - 25 * sin(u * Math.PI));
        dust(t - 125, 90, 100, -1);
        return;
      }
      if (t < 594) {
        const x = 253 + 54 * sin(rise * Math.PI), y = 293 - 111 * ease(rise);
        flame(t, x - 6, y + 17, 189);
        orange(2, x, y, 194, -0.12 + 0.2 * rise);
      } else if (t < 771) {
        let f = zone(t, 594, 771);
        flame(t, 270, 184, 161);
        orange(1, 270, 184 - 19 * sin(Math.PI * f), 116, f * tau);
      } else if (t < 1050) {
        const p = zone(t, 771, 956), x = 270 + 39 * p, y = 172 + 77 * p * p;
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
      const f = gate(t, 115, 1600, 237), v = zone(t, 336, 1290);
      alpha(f, () => {
        const sky = c.createLinearGradient(0, 0, 0, 1024);
        ["#651d2d", "#c94218", "#ffac29", "#ffdc72", "#b42f1d"].forEach(
          (col2, i) => sky.addColorStop(i / 4, col2)
        );
        c.fillStyle = sky;
        c.fillRect(0, 0, 520, 1024);
        const sy = 504 - 105 * ease(v);
        halo(258, sy, 398, "#fff5ae");
        oval(260, sy, 207, 207, "#ffecab");
        for (let j = 0; j < 38; j++) {
          let b = j * tau / 38 + v * 0.12, rr = 211 + 37 * cos(j * 13);
          alpha(
            0.26,
            () => streak(260 + rr * cos(b), sy + rr * sin(b), 260 + 673 * cos(b), sy + 673 * sin(b), 67, "#ffdb6b")
          );
        }
        for (let i = 0; i < 65; i++) {
          const x = (i * 73 + 20 * sin(t * 3e-3 + i)) % 535, y = 1031 - (i * 127 + t * (0.13 + 0.04 * (i % 7))) % 1100;
          streak(x, y, x + 4, y - 10 - i % 14, 2 + i % 4, i % 2 ? "#fff1be" : "#fc7f19");
        }
        alpha(0.68, () => paint(3, 260, 474, 633, 1.5 + v * 2));
        for (let j = 0; j < 4; j++)
          paint(5, 70 + j * 150, 848 + 42 * sin(j * 2 + t * 5e-3), 350, 0.04 * sin(j), j % 2 ? -1 : 1);
      });
      alpha(gate(t, 345, 1380, 149), () => {
        txt("\u5927 \u6A58 \u538B \u9876", 260, 121, 63, "#81351f", 8);
        txt(state.attack.g.length + " \u53EA\u6A58\u732B\u5408\u51FB", 260, 909, 28, "#7e2c15", 5);
      });
      alpha(gate(t, 350, 1575, 143), () => {
        let u = zone(t, 1180, 1530), p = u * u;
        const x = 260 + p * 104, y = 419 + 70 * v - 230 * p;
        const w = (123 + 310 * ease((t - 355) / 536) + 166 * zone(t, 838, 1200) ** 2) * (1 - p) + 209 * p;
        if (t < 1430) orange(3, x, y, w, -0.09 + 0.15 * v);
        else orange(4, x, 214 + p * 130, 225 + 86 * (1 - p));
      });
      if (t >= 1410 && t < 1531)
        for (let j = 0; j < 17; j++) beam(231 + j * 18, 40, 242 + j * 18, 290, 3, "#ffcf70");
      if (t >= 1530) {
        const q = zone(t, 1530, 2120);
        alpha(1 - q, () => {
          halo(369, 311, 487 * (1 - q), "#ffd56f");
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
      streak
    };
  }

  // assets/scripts/Drawing.ts
  var InkPath = class _InkPath {
    constructor(source) {
      this.parts = [];
      this.clockwise = true;
      if (typeof Path2D !== "undefined" && typeof Path2D.prototype.addPath === "function") {
        this.native = new Path2D(source instanceof _InkPath ? source.native : source);
        return;
      }
      if (source instanceof _InkPath) {
        this.addPath(source);
        return;
      }
      if (!source) return;
      const tokens = source.match(/[A-Z]|-?(?:\d*\.)?\d+/g);
      let i = 0, x = 0, y = 0, area = 0;
      const num = () => Number(tokens[i++]);
      while (i < tokens.length) {
        const cmd = tokens[i++], px = x, py = y;
        if (cmd === "Z") {
          this.parts.push((c) => c.closePath());
          continue;
        }
        if (cmd === "Q") {
          const a = num(), b = num(), u = num(), v = num();
          this.parts.push((c) => c.quadraticCurveTo(a, b, u, v));
          x = u;
          y = v;
        } else if (cmd === "C") {
          const a = num(), b = num(), d = num(), e = num(), u = num(), v = num();
          this.parts.push((c) => c.bezierCurveTo(a, b, d, e, u, v));
          x = u;
          y = v;
        } else if (["M", "L", "H", "V"].includes(cmd)) {
          const u = cmd === "V" ? x : num(), v = cmd === "H" ? y : num();
          this.parts.push(cmd === "M" ? (c) => c.moveTo(u, v) : (c) => c.lineTo(u, v));
          x = u;
          y = v;
        } else throw new Error("Unknown path command " + cmd);
        if (cmd !== "M") area += (x - px) * (y + py);
      }
      this.clockwise = area < 0;
    }
    addPath(path) {
      if (this.native && path.native) {
        this.native.addPath(path.native);
        return;
      }
      this.parts.push(...path.parts);
      this.clockwise = path.clockwise;
    }
    rect(x, y, w, h, outer = false) {
      if (this.native) {
        this.native.rect(x, y, w, h);
        return;
      }
      const invert = outer ? this.clockwise : !this.clockwise;
      this.parts.push((c) => invert ? c.rect(x + w, y, -w, h) : c.rect(x, y, w, h));
    }
    draw(c) {
      for (const draw of this.parts) draw(c);
    }
  };
  function clip(c, path, hole = false) {
    if (path.native) {
      if (hole) c.clip(path.native, "evenodd");
      else c.clip(path.native);
      return;
    }
    c.beginPath();
    path.draw(c);
    c.clip();
  }
  function roundRect(c, x, y, w, h, r) {
    if (typeof c.roundRect === "function") {
      c.roundRect(x, y, w, h, r);
      return;
    }
    r = Math.min(w / 2, h / 2, r);
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function ellipse(c, x, y, w, h, angle, start, end) {
    if (typeof c.ellipse === "function") {
      c.ellipse(x, y, w, h, angle, start, end);
      return;
    }
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(w, h);
    c.arc(0, 0, 1, start, end);
    c.restore();
  }

  // assets/scripts/Tail.ts
  function createTail(c) {
    const { sin, cos } = Math;
    const flex = (() => {
      const profiles = {
        nap: [
          6,
          300,
          51,
          350,
          [
            [51, 327, 0.245],
            [37, 326, 0.33],
            [25, 327, 0.225]
          ],
          true
        ],
        crouch: [
          17,
          180,
          109,
          242,
          [
            [48, 242, 0.14],
            [54, 228, 0.1],
            [67, 218, 0.06]
          ]
        ],
        cheer: [
          16,
          264,
          72,
          344,
          [
            [71, 319, 0.21],
            [50, 316, 0.15]
          ],
          true
        ],
        stalk: [
          19,
          194,
          110,
          253,
          [
            [46, 253, 0.23],
            [51, 239, 0.16],
            [67, 229, 0.14]
          ]
        ],
        casting: [
          44,
          279,
          79,
          318,
          [
            [56, 318, 0.14],
            [58, 303, 0.06]
          ]
        ],
        cuddle: [
          22,
          247,
          87,
          303,
          [
            [55, 303, 0.16],
            [56, 287, 0.13]
          ]
        ],
        wind: [
          15,
          245,
          74,
          296,
          [
            [54, 296, 0.197],
            [52, 282, 0.14]
          ]
        ],
        push: [
          4,
          222,
          64,
          283,
          [
            [41, 283, 0.14],
            [40, 259, 0.13]
          ]
        ],
        ready: [
          26,
          211,
          88,
          272,
          [
            [65, 272, 0.143],
            [63, 253, 0.13]
          ]
        ],
        scoop: [
          29,
          174,
          112,
          256,
          [
            [70, 256, 0.105],
            [71, 230, 0.1],
            [83, 213, 0.046]
          ]
        ],
        bat: [
          15,
          210,
          86,
          271,
          [
            [54, 271, 0.145],
            [52, 256, 0.152]
          ]
        ]
      };
      const bounds = new InkPath();
      bounds.rect(-55, 50, 395, 345, true);
      const edgePaths = {
        casting: "M44 318V300L55 287L69 281L79 285V318Z",
        cuddle: "M22 303V248H71L75 261Q84 267 80 276Q70 286 70 295L71 303Z",
        push: "M4 283V222H58L60 270L62 283Z",
        stalk: "M19 253V194H110V245L61 250L59 253Z",
        ready: "M26 272V211H88L81 252L74 272Z",
        bat: "M15 271V210H86L72 259L61 271Z",
        scoop: "M29 256V174H112V225L95 256Z",
        cheer: "M16 264H71V312L69 339H16Z"
      };
      for (const [name, p] of Object.entries(profiles)) {
        const [x, y, w, h] = p, cut = new InkPath(bounds);
        if (edgePaths[name]) cut.addPath(new InkPath(edgePaths[name]));
        else cut.rect(x, y, w - x, h - y);
        p[6] = cut;
        if (edgePaths[name]) {
          const outline = new InkPath(edgePaths[name]);
          if (!p[5]) outline.rect(x, h - 0.1, name === "cuddle" ? 48 : w - x, 4);
          else outline.rect(w - 0.1, y, 3, h - y);
          p[7] = outline;
        }
      }
      function paint(name, body, phase, strength, x = 121, y = 344, angle = 0, scale = 1) {
        const [left, top, right, bottom, chain, side, mask, contour] = profiles[name];
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.scale(scale, scale);
        c.translate(-121, -344);
        for (let j = 0; j < chain.length; j++) {
          const [px, py, amp] = chain[j], theta = phase - 0.54 * j, limit = chain[j + 1];
          const swing = side ? 0.5 - 0.5 * cos(theta) : 0.86 * sin(theta) + 0.14 * sin(theta * 2);
          const rad = amp * strength * swing;
          c.translate(px, py);
          c.rotate(rad);
          c.translate(-px, -py);
          const edge = limit ? limit[side ? 0 : 1] : side ? left : top;
          const hi = j ? chain[j][side ? 0 : 1] : side ? right : bottom;
          const extra = Math.min(j ? 5 : 3, Math.abs(rad) * 17 + 0.69);
          c.save();
          c.beginPath();
          if (side) c.rect(edge, top, hi - edge + extra, bottom - top);
          else c.rect(left, edge, right - left, hi - edge + extra);
          c.clip();
          if (contour) {
            clip(c, contour);
          }
          body();
          c.restore();
        }
        c.restore();
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.scale(scale, scale);
        c.translate(-121, -344);
        clip(c, mask, true);
        body();
        c.restore();
      }
      return paint;
    })();
    return flex;
  }

  // assets/scripts/BallAndBear.ts
  function ballAndBear(state, effects) {
    const { c, A, tau, spark, halo, ease, tiger, sprite, gate, txt, magic, oval } = state;
    const { ribbon, streak } = effects;
    const flex = createTail(c);
    const { sin, cos, PI } = Math, sat = (u) => Math.min(1, Math.max(0, u)), unit = (t, a, b) => sat((t - a) / (b - a)), lerp = (a, b, u) => a + (b - a) * u, out = (u) => u * (2 - u), smooth = (u) => u * u * (3 - 2 * u), arc = (u) => 4 * u * (1 - u);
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
      toss: [1265, 989, 0.405, 990, 530, 546, 494]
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
    function pose(key2, x, y = floor, a = 0) {
      const [ax, ay, s, l = 0, t = 0, w = 512, h = 512] = frames[key2];
      stamp(A[key2] || A.poses2, [l, t, w, h, ax, ay], x, y, s, a);
    }
    function fade(alpha, fn) {
      if (alpha <= 0) return;
      c.save();
      c.globalAlpha *= sat(alpha);
      fn();
      c.restore();
    }
    function shadow(x, z = 1) {
      c.fillStyle = "#9050272e";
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
      c.fillStyle = "#ed6486";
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
      [1020, 520, 516, 480, 1266, 928]
    ];
    function fx(k, x, y, width, a = 0) {
      stamp(A.ink, brush[k], x, y, width / 512, a);
    }
    function serve(t) {
      let u = unit(t, 0, 100), p = unit(t, 100, 344), b = unit(t, 388, 804);
      let x = 121 - 9 * u + 38 * out(unit(t, 100, 200)) - 29 * smooth(unit(t, 410, 750));
      shadow(x);
      pose(t < 100 ? "scoop" : t < 360 ? "down" : t < 480 ? "bat" : t < 758 ? "ready" : "scoop", x, 278);
      let bx = 153 - 5 * u + 210 * p - 205 * b * b, by = 250 - 32 * p - 15 * arc(p) + 32 * b - 57 * arc(b);
      fade(arc(p) ** 0.45, () => fx(0, bx - 6, by, 130 * out(p) + 15, -0.18 + 0.28 * p));
      ball(bx, by, p * 6.6 - b * 6.6);
    }
    function spike(t) {
      let wind = unit(t, 0, 140), leap = unit(t, 140, 452), strike = unit(t, 452, 645), fall = unit(t, 705, 940), back = unit(t, 970, 1250);
      const x = 121 - 13 * wind + 86 * out(leap) + 54 * strike - 127 * smooth(back), y = 278 - 76 * out(leap) + 50 * strike ** 2 + 26 * fall - 29 * arc(back);
      shadow(x, 0.98 - (278 - y) / 245);
      if (t < 140) pose("scoop", x, y);
      else if (t < 231) pose("hop", x, y, -0.13);
      else if (t < 465) pose("leap", x, y, -0.04);
      else if (t < 745) pose("spike", x, y, -0.18 + 0.25 * out(unit(t, 464, 600)));
      else if (t < 830) pose("down", x, y);
      else if (t < 970) pose("scoop", x, y);
      else if (t < 1150) pose("hop", x, y, 0.1);
      else pose("scoop", x, y);
      const a = unit(t, 96, 392), h = unit(t, 392, 500), p = unit(t, 500, 645), r = unit(t, 710, 1210);
      let bx = 154 - 6 * wind + 133 * out(a) + 4 * h + 87 * p - 218 * r * r, by = 250 - 181 * a - 44 * arc(a) + 143 * smooth(h * h) + 24 * p + 14 * r - 90 * arc(r);
      fade(unit(t, 356, 445) * (1 - unit(t, 465, 564)), () => spark(bx + 18, by - 21, 11, 0.15, "#fff49f"));
      fade(unit(t, 495, 551) * (1 - unit(t, 643, 702)), () => fx(0, bx, by, 58 + 70 * p, 0.23));
      ball(bx, by, 4 * a + 3 * p - 7 * r, 28 + 4 * p - 4 * r);
    }
    function push(t) {
      const u = unit(t, 0, 105), p = unit(t, 105, 335), b = unit(t, 401, 832);
      const x = 121 - 13 * u + 164 * smooth(p) - 151 * smooth(b), y = 278 - 24 * arc(p) - 36 * arc(b);
      shadow(x, 1 - (278 - y) * 6e-3);
      if (t < 105) pose("hug", x, 278, -0.08 * u);
      else if (t < 245) pose("run", x, y, 0.11);
      else if (t < 518) pose("push", x, y, 0.015);
      else if (t < 761) pose("run", x, y, -0.09);
      else pose("hug", x, 278);
      fade(arc(p), () => fx(3, x - 9, y - 59, 110, -0.08));
    }
    function toss(t) {
      const u = unit(t, 0, 175), wind = unit(t, 175, 351), release = unit(t, 351, 459), fly = unit(t, 393, 645), b = unit(t, 733, 1136);
      let x = 121 - 8 * u - 10 * wind + 49 * out(release) - 31 * smooth(b);
      shadow(x);
      if (t < 160) pose("cuddle", x, 278, -0.03);
      else if (t < 393) pose("wind", x, 278, -0.105 * wind + 0.16 * release);
      else if (t < 1136) pose("toss", x, 278, -0.235 * (1 - out(fly)) + 0.066 * arc(fly) - 0.04 * b);
      else pose("cuddle", 121, 278, 0.035 * sin((t - 1136) * 0.017));
      if (t < 393 || t >= 1136) return;
      const bx = 118 + 219 * out(fly) - 145 * b, by = 92 + 117 * fly - 88 * arc(fly) - 13 * b - 98 * arc(b);
      fade(
        unit(t, 468, 548) * (1 - unit(t, 630, 721)),
        () => fx(3, bx - 7, by, 92 + 54 * fly, Math.atan2(117 - 352 * (1 - 2 * fly), 300 * (1 - fly) + 65))
      );
      bear(bx, by, 1.01 - 0.63 * out(fly) - 0.45 * b, 77 + 49 * out(fly) - 52 * b, t > 542 && t < 820);
    }
    function hit(id, k, q, x, y) {
      const heavy = k === 2, base = id ? 3 : 0;
      if (q < 0 || q > 590) return;
      const u = unit(q, 0, heavy ? 342 : 207), r = unit(q, 0, heavy ? 560 : 367);
      if (heavy) fade((1 - u * u) * 0.95, () => fx(base + 2, x, 282, 101 + 147 * out(u)));
      fade(
        1 - smooth(unit(u, 0.28, 1)),
        () => fx(base + 1, x, y, (heavy ? 149 : 102) * (0.56 + 0.58 * out(sat(u * 2))), 0.21 * u)
      );
      for (let i = 0; i < (heavy ? 13 : 6); i++) {
        const a = i * 2.396 + 1.28, l = (34 + i * 43 % 85) * (heavy ? 1 : 0.7), v = out(r);
        const px = x + l * v * cos(a), py = y + l * v * sin(a) - 49 * arc(r) + r * r * 48;
        fade(
          1 - r * r,
          () => id && i % 3 === 0 ? heart(px, py, 7 * (1 - r * r), a * 0.2) : spark(px, py, (4 + i % 6) * (1 - r * r), a + r, i % 2 ? "#fffad2" : id ? "#ec73ab" : "#1b9776")
        );
      }
    }
    const steps = [
      [0, 0, 510, 503, 244, 485],
      [523, 0, 477, 501, 715, 479],
      [1034, 0, 494, 488, 1281, 440],
      [0, 555, 500, 466, 253, 937],
      [524, 511, 498, 513, 786, 732],
      [1033, 543, 503, 478, 1290, 946]
    ];
    function dance(i, x, y, angle = 0, scale = 1, flip = false) {
      const size = scale * [0.386, 0.391, 0.391, 0.408, 0.401, 0.417][i];
      stamp(A.parade, steps[i], x, y, flip ? -size : size, angle, size);
    }
    function march(t) {
      const beats = marks[3][3];
      const x = 112 + 49 * smooth(unit(t, 262, 940)) - 40 * smooth(unit(t, 1170, 1510));
      const beat = t < 565 ? 0 : t < 794 ? 1 : t < 1018 ? 2 : 3;
      const phase = unit(t, beats[beat] - 116, beats[beat] + 116), step = arc(phase);
      const leap = arc(unit(t, 1010, 1300)), hop = arc(unit(t, 1340, 1540));
      shadow(x, 1 - 0.34 * leap - 0.18 * hop);
      if (t < 92) pose("hug", 121 - 9 * unit(t, 0, 92));
      else if (t < 215) pose("wind", 112, 278, -0.096 + 0.16 * unit(t, 92, 215));
      else if (t < 338) pose("toss", 112, 278, -0.22 + 0.25 * out(unit(t, 215, 338)));
      else if (t < 565) dance(0, x, 278 - 12 * step, -0.1 + 0.16 * phase);
      else if (t < 794) {
        dance(1, x, 278 - 22 * step, 0.08 - 0.16 * phase);
        if (t > 664) fade(arc(unit(t, 664, 794)), () => heart(x + 73, 169 - 47 * phase, 13, 0.2));
      } else if (t < 962) key(3, x, 278 - 10 * step, 182, -0.12 + 0.23 * phase);
      else if (t < 1028) dance(3, x, 278);
      else if (t < 1300) dance(2, x, 278 - 87 * leap, -0.18 + 0.31 * unit(t, 1028, 1300));
      else if (t < 1398) dance(5, x, 278);
      else if (t < 1530) dance(0, x, 278 - 23 * hop, -0.08);
      else pose("cuddle", 121);
      for (let j = 0; j < beats.length; j++) {
        const dt = t - beats[j], span = j === 0 ? 239 : 277;
        if (dt < -span || dt > 163 || j === 3 && t >= 1220) continue;
        const u = unit(dt, -span, 0), p = unit(dt, 0, 163);
        const size = 73 + 37 * u + 9 * j;
        const X = (j ? 201 : 112) + (j ? 122 : 211) * out(u) + (j === 3 ? 22 : 209) * p;
        const Y = lerp(j ? 255 : 88, 206, u) - (j === 0 ? 55 : j === 1 ? 50 : j === 2 ? 96 : 147) * arc(u) - 42 * arc(p);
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
    function mount(t) {
      const hitTime = marks[3][4][0], release = hitTime + 248, board = 544;
      if (t < 0) return;
      if (t < board) {
        const h = unit(t, 180, board), j = unit(t, 262, board);
        if (t >= 180) {
          const X = lerp(104, 260, out(h)), Y = lerp(171, 507, h) - 145 * arc(h);
          halo(X, Y, 116, "#ffdee2");
          bear(X, Y, 0.73 * (1 - h), 74 + 218 * h * h, false);
        }
        fade(1 - j, () => {
          c.save();
          c.translate(0, 66);
          shadow(121, 1 - j * 0.6);
          c.restore();
        });
        if (t < 82) pose("hug", 121, 344);
        else if (t < 180) pose("wind", 115, 344, -0.12 + 0.15 * unit(t, 82, 180));
        else if (t < 262) dance(3, 118, 344);
        else {
          const X = lerp(118, 232, j), Y = lerp(282, 333, j) - 123 * arc(j);
          dance(4, X, Y, -0.16 + 0.63 * j, 1 - 0.21 * j);
        }
        return;
      }
      if (t < release) {
        const u = unit(t, board, hitTime), p = smooth(unit(t, 1220, hitTime));
        const x2 = lerp(260, 371, p), y2 = lerp(465 - 47 * arc(u), 232, p);
        const w = 377 + 62 * ease((t - board) / 413) + 58 * unit(t, 900, 1200) ** 2;
        if (t < hitTime) key(1, x2, y2, lerp(w, 245, p), -0.1 + 0.16 * u);
        else {
          const age = t - hitTime, grip = arc(unit(t, hitTime, release)), b2 = A.embrace;
          halo(x2, y2, 188, "#ffdda1");
          stamp(
            b2,
            [0, 0, b2.width, b2.height, b2.width * 0.51, b2.height * 0.53],
            x2 - 14 * grip,
            y2 - 6 * grip,
            (237 + 38 * grip) / b2.width,
            0.036 * cos(age * 0.03)
          );
          for (let i = 0; i < 8; i++)
            heart(
              x2 + sin(i * 2.4) * (121 + 18 * grip),
              y2 + cos(i * 2.4) * (109 + 24 * grip),
              6 + 6 * grip,
              i * 0.14
            );
        }
        return;
      }
      const jump = unit(t, release, 2150), b = unit(t, release, 2265), land = unit(t, 2150, 2290);
      const x = lerp(353, 121, jump), y = lerp(157, 276, jump) - 71 * arc(jump);
      fade(jump, () => {
        c.save();
        c.translate(0, 66);
        shadow(x, 0.65 + jump * 0.35);
        c.restore();
      });
      if (t < 2150) dance(4, x, y, -0.16 - 0.85 * jump, 0.69 + 0.31 * jump, true);
      else if (t < 2265) dance(5, 121, 344, -0.03 * arc(land));
      else if (t < 2390) pose("cuddle", 121, 344, 0.03 * sin(land * PI));
      else pose("hug", 121, 344);
      if (t < 2265)
        bear(lerp(372, 169, b * b), lerp(248, 287, b) - 67 * arc(b), 0.48 * (1 - b), 187 - 112 * out(b), false);
    }
    const rests = (() => {
      const lengths = [
        [1780, 1370],
        [1430, 1780],
        [1370, 1640],
        [1550, 1690]
      ];
      const captions = [
        ["\u6253\u4E2A\u76F9", "\u4E3E\u722A\u6B22\u547C"],
        ["\u4F0F\u4F4E\u89C2\u5BDF", "\u7EB8\u9C7C\u73AF\u6E38"],
        ["\u8FD0\u7403\u70ED\u8EAB", "\u9AD8\u629B\u63A5\u7403"],
        ["\u62B1\u718A\u8E6D\u8E6D", "\u4E3E\u9AD8\u9AD8"]
      ];
      const last = [-1, -1, -1, -1];
      let cat = -1, nextAt = 0, since = 0, which2 = -1;
      const wait = () => 3e3 + 4e3 * Math.random();
      function reset() {
        cat = state.active;
        which2 = -1;
        nextAt = state.now + wait();
      }
      function update() {
        if (state.attack || state.auto || state.over) return;
        if (cat !== state.active) {
          reset();
          return;
        }
        if (which2 < 0 && state.now >= nextAt) {
          which2 = last[cat] < 0 ? Math.floor(Math.random() * 2) : 1 - last[cat];
          last[cat] = which2;
          since = state.now;
        }
        if (which2 >= 0 && state.now >= since + lengths[cat][which2]) reset();
      }
      const tail = [
        [47, 246, "M15 247H65L101 224V181H15Z"],
        [40, 231, "M22 232H57L88 218V175H22Z"],
        [63, 261, "M40 262H82L91 237V222H40Z"],
        [62, 305, "M32 306H72L75 289L82 269H32Z"]
      ].map(([x, y, d]) => [x, y, new InkPath(d)]);
      function restingBody(id, t) {
        const phase = t * tau / [2740, 2390, 2130, 2570][id] + id * 1.71;
        const breath = sin(phase), pivot = id === 2 ? 151 : 121;
        const body = () => {
          if (id === 0) tiger(0, 123, 344);
          else if (id === 1) sprite(0, 121, 344);
          else pose(id === 2 ? "idle" : "hug", 121, 344);
        };
        c.save();
        c.translate(pivot, 344);
        c.rotate(9e-3 * sin(phase + 0.72));
        c.scale(1 - 5e-3 * breath, 1 + 0.018 * breath);
        c.translate(-pivot, -344);
        const [x, y, tip] = tail[id], mask = new InkPath(tip);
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
          ["crouch", "cheer", "nap"][idx],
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
              fade(
                0.76 * arc(a),
                () => txt("z", 209 + 11 * sin(4 * a), 294 - 54 * a, 15 + 10 * a, "#83573e", 3)
              );
            }
          }
        } else {
          const hop = arc(unit(u, 0.15, 0.43)), second = arc(unit(u, 0.49, 0.78));
          if (u < 0.15 || u > 0.84) orangePose(1, 123, 345, u * tau);
          else orangePose(3, 119 + 4 * sin(u * 12), 345 - 25 * hop - 14 * second, u * tau * 2.5 - 0.85, 1.18);
          for (let i = 0; i < 2; i++) {
            let p = unit(u, 0.19 + i * 0.31, 0.46 + i * 0.31);
            fade(arc(p), () => spark(200 + i * 10, 190 - 31 * p, 8 + 3 * arc(p), 0.3 + p * 0.5, "#eea83a"));
          }
        }
      }
      function moonRest(v, u) {
        if (!v) {
          const f = sin(u * PI), peek = sin(u * 4 * PI);
          c.save();
          c.translate(121, 344);
          c.scale(1 + 9e-3 * f, 1 - 0.044 * f + 0.026 * peek);
          c.translate(-121, -344);
          flex("stalk", () => sprite(1, 121, 344), u * PI * 3.8 - 0.62, 0.86 * f);
          c.restore();
          for (let j = 0; j < 2; j++) {
            const p2 = unit(u, 0.26 + j * 0.36, 0.48 + j * 0.36);
            fade(arc(p2), () => spark(232, 272 - 15 * p2, 8, 0.3, "#63afd1"));
          }
          return;
        }
        const p = smooth(unit(u, 0.1, 0.93)), a = 1.6 * PI + tau * p;
        const x = 132 + 101 * cos(a), y = 226 + 64 * sin(a);
        const fish = () => {
          const side = sin(a) < 0 ? 1 : -1;
          fade(gate(u, 0.065, 0.94, 0.097), () => {
            c.save();
            c.translate(x, y);
            c.scale(side, 1);
            magic(4, 0, 0, 0.65 + 0.12 * sin(a), 0.35 * cos(a) * side);
            c.restore();
            spark(x - 26 * side, y + 9, 4, 0.25, "#ebab2c");
          });
        };
        if (sin(a) < 0) fish();
        flex("casting", () => magic(1, 121, 344, 0.94), u * PI * 3.3, 0.96, 122, 344, -0.022 * sin(u * tau));
        if (sin(a) >= 0) fish();
      }
      function swayPose(name, phase, x, angle = 0) {
        flex(name, () => pose(name, 121, 344), phase, 1, x, 344, angle);
      }
      function ballRest(v, u) {
        const phase = tau * u * (v ? 1.35 : 2) + 0.3;
        if (v === 0) {
          let a = u < 0.53 ? u / 0.53 : (u - 0.53) / 0.47;
          let x = 152 + 24 * sin(PI * u), y = 316 - (u < 0.53 ? 56 : 40) * arc(a);
          if (a < 0.06 || a > 0.94) swayPose("scoop", phase, 121);
          else swayPose(a < 0.47 ? "bat" : "ready", phase, 121, 0.014 * sin(a * tau));
          ball(x, y, 2.2 * sin(PI * u));
        } else {
          const p = unit(u, 0.14, 0.83), x = 154 + 88 * (1 - (2 * p - 1) ** 4), y = 316 - 165 * arc(p);
          if (u < 0.14 || u > 0.83) swayPose("scoop", phase, 120);
          else if (p < 0.25 || p > 0.8) swayPose("bat", phase, 121, 0.024 * sin(u * tau));
          else swayPose("ready", phase, 118 - 6 * arc(p), -0.033 * arc(p));
          ball(x, y, p * tau);
          fade(arc(unit(u, 0.39, 0.62)), () => spark(x + 27, y - 18, 9, 0.19, "#e8a533"));
        }
      }
      function plushRest(v, u) {
        if (!v) {
          swayPose("cuddle", u * PI * 3.4 + 0.4, 121, 0.035 * sin(u * PI * 3) * sin(PI * u));
          for (let i = 0; i < 2; i++) {
            const a = unit(u, 0.08 + i * 0.26, 0.59 + i * 0.26);
            fade(arc(a), () => heart(197 + i * 14 + 10 * a, 210 - 58 * a, 8 + 4 * a, 0.22 + 0.17 * sin(a * 6)));
          }
        } else {
          const lift = unit(u, 0.18, 0.8);
          if (u < 0.18 || u > 0.8) swayPose("push", u * PI * 3, 119, -0.046 * arc(u));
          else {
            swayPose("wind", u * PI * 3, 120, 0.052 * sin(lift * PI * 3) * sin(lift * PI));
            for (let j = 0; j < 2; j++) {
              const a = unit(u, 0.23 + 0.21 * j, 0.53 + 0.21 * j);
              fade(arc(a), () => heart(54 + 98 * j, 154 - 31 * a, 9, 0.3 - j * 0.6));
            }
          }
        }
      }
      function paintIdle(id, v, ms, time) {
        const u = v < 0 ? 0 : sat(ms / lengths[id][v]);
        oval(121, 344, id === 1 ? 86 : 70, 7, "#97603431");
        if (v < 0 || u === 0 || u >= 1) {
          restingBody(id, time);
          return;
        }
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
        paintIdle(state.active, cat === state.active ? which2 : -1, state.now - since, state.now);
      }
      return {
        reset,
        update,
        draw,
        paintIdle,
        lengths,
        captions,
        state: () => ({ cat, nextAt, since, which: which2 })
      };
    })();
    const stars = [
      [0, 0, 603, 585, 309, 321],
      [640, 0, 606, 627, 931, 315],
      [0, 660, 606, 488, 295, 1099],
      [625, 657, 628, 590, 918, 1204]
    ];
    function key(i, x, y, w, angle = 0, flip = 1) {
      const box = stars[i], sc = w / box[2];
      stamp(A.finals, box, x, y, sc * flip, angle, sc);
    }
    function enter(id, x, y, z, left) {
      c.save();
      c.translate(x, y);
      c.scale(left ? -z : z, z);
      if (id === 3) pose("run", 0, 0, -0.09);
      else {
        pose("hop", 0, 0, 0.08);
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
        [1310, 154, 250]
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
        [1542, 154, 250]
      ]
    ];
    function track(keys, t) {
      let i = 1;
      while (i < keys.length - 1 && keys[i][0] < t) i++;
      let [a, x, y] = keys[i - 1], [b, X, Y] = keys[i], f = unit(t, a, b);
      return [lerp(x, X, f), lerp(y, Y, f) - arc(f) * (i === keys.length - 1 ? 67 : 11)];
    }
    function lightning(x, y, X, Y, t, n) {
      c.beginPath();
      c.moveTo(x, y);
      for (let i = 1; i <= 9; i++) {
        const p = i / 9, r = sin(i * 78 + Math.floor(t / 38) * 5 + n) * 13 * arc(p);
        c.lineTo(lerp(x, X, p) + r, lerp(y, Y, p) + 0.8 * r);
      }
      c.lineJoin = "round";
      c.lineWidth = 5;
      c.strokeStyle = "#74ff8a";
      c.stroke();
      c.strokeStyle = "#ffffcf";
      c.lineWidth = 1.8;
      c.stroke();
    }
    function volley(t, z) {
      const keys = paths[z], last = keys[keys.length - 2][0], time = (v) => track(keys, v);
      const [x, y] = time(t), [px, py] = time(t - 16);
      const jump = z ? arc(unit(t, 813, 1180)) : arc(unit(t, 352, 687));
      const lunge = arc(unit(t, 91, 355)), p = unit(t, last + 85, last + 300);
      let X = 117 + 36 * lunge + 37 * jump - 14 * arc(p);
      shadow(X, 1 - 0.24 * jump);
      if (t < 100 || t > last + 270) pose("scoop", X);
      else if (t < 265) pose("down", X);
      else if (jump > 0.25) {
        if (z) key(0, X, 196 - 66 * jump, 164, -0.34 + 0.73 * unit(t, 822, 1152));
        else pose("leap", X, 278 - 69 * jump, 0.13);
      } else if (t > 735 && t < 915 && !z || z && t > 295 && t < 664) {
        key(2, X - 24, 274 - 18 * sin(unit(t, 300, 650) * PI), 183, -0.07);
      } else pose("ready", X, 278, -0.04);
      if (t > 136 && t < last + 96) {
        if (z) {
          let [X2, Y] = time(t - 170);
          lightning(X2, Y, x, y, t, 2);
          lightning(X2 - 12, Y + 6, x, y, t, 9);
          for (let j = 1; j <= 4; j++) {
            let [a, b] = time(t - 42 * j);
            fade(0.27 - j * 0.045, () => ball(a, b, t * 0.02, 25 - j));
          }
        }
        ribbon(time, t, z ? 108 : 72, z ? 23 : 17, [
          [-1, 1, "#008d6d"],
          [-0.8, 0.55, "#94ef59"],
          [-0.44, 0.1, "#fff9a4"]
        ]);
        fx(0, x, y, z ? 115 : 83, Math.atan2(y - py, x - px));
        halo(x, y, 49, "#dcff93");
      }
      ball(x, y, (t - 107) * 0.019, 26 + (z ? 3 : 0));
    }
    function rally(t, parade) {
      if (parade) return march(t);
      const shot = 961, r = unit(t, shot + 73, shot + 390);
      let x = 121 - 18 * arc(unit(t, 0, 272));
      shadow(x);
      if (t < 100) pose("hug", x);
      else if (t < 230) pose("wind", x, 278, -0.09);
      else if (t < 352) pose("toss", x, 278, -0.1);
      else if (r < 0.63) key(3, x, 278, 184 + 6 * sin(t * 0.02), sin(t * 0.021) * 0.055);
      else if (r < 0.94) pose("toss", x, 278, -0.04);
      else pose("cuddle", x);
      if (t < 230 || r >= 0.94) return;
      {
        const m = [501, 710, 961];
        let age = t - m[0];
        for (const at of m) if (t >= at - 126) age = t - at;
        const u = unit(t, 230, 501), p = unit(t, shot + 70, shot + 364);
        const jab = arc(unit(age, -106, 129)), cx = lerp(120, 262, out(u)) + 43 * jab - 128 * p, cy = lerp(94, 212, u) - 72 * arc(u) - 21 * jab - 71 * arc(p);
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
        g.addColorStop(0, id ? "#593e85" : "#0d4248");
        g.addColorStop(1, id ? "#ffc3d5" : "#61bd89");
        c.fillStyle = g;
        c.fillRect(0, 77, 520, 281);
        for (let i = 0; i < 26; i++) {
          const x = (i * 123 + t * (id ? 0.04 : 0.46)) % 556, y = 88 + i * 61 % 260;
          if (!id) streak(x - 70, y + 18, x, y, 1 + i % 3, "#f4ffab83");
          else if (i % 2) heart(x, y + 10 * sin(t * 4e-3 + i), 4 + i % 7, 0.29);
          else spark(x, y, 3 + i % 5, t * 2e-3, "#fff6bc");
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
        if (t < 190 || t > 1900) pose("idle", 121);
        else if (t < 508) pose("scoop", 121);
        else key(2, 141, 278, 202);
      }
      if (k >= 0 && k < 4)
        for (const [j, h] of state.attack.hits.entries()) {
          const q = t - h.t, final = j === state.attack.hits.length - 1;
          if (q < 0 || q > 570) continue;
          const x = id ? k === 0 ? 363 : 389 : k === 0 ? 373 : 386, y = k < 2 ? id ? 205 : k ? 239 : 216 : id ? 199 : paths[k - 2][j * 2 + 1][2];
          hit(id, k === 1 || k > 1 && final ? 2 : 1, q, x, y);
          if (!id && k === 3 && q < 118) lightning(330 + cos(t * 0.04) * 44, 83 + j * 25, x, y, t, j);
        }
      c.restore();
    }
    function finale(id, t) {
      const at = id ? 1550 : 1560, age = t - at, u = unit(t, 283, at), power = unit(t, 1140, at), send = power ** 2;
      fade(gate(t, id ? 278 : 196, at + 43, 198), () => {
        let g = c.createLinearGradient(0, 0, 0, 1024);
        for (let [p, col2] of id ? [
          [0, "#392463"],
          [0.38, "#a361a1"],
          [0.71, "#fa9fae"],
          [1, "#ffdfaf"]
        ] : [
          [0, "#062139"],
          [0.47, "#0a7164"],
          [0.8, "#36aa76"],
          [1, "#082e37"]
        ])
          g.addColorStop(p, col2);
        c.fillStyle = g;
        c.fillRect(0, 0, 520, 1024);
        halo(260, 483, 383, id ? "#fff5b5" : "#bcff75");
        for (let i = 0; i < 58; i++) {
          let a = i * 2.4 + 2e-3 * t, r = 54 + (i * 75 + t * 0.34) % 654;
          let x = 260 + r * cos(a), y = 459 + r * sin(a);
          if (id) {
            if (i % 3) heart(x, y, 6 + i % 17, a * 0.2);
            else spark(x, y, 13, a, "#fff4c2");
          } else streak(x, y, x + cos(a) * 137, y + sin(a) * 137, i % 3 + 2, i % 2 ? "#99fe7d" : "#f9ffc2");
        }
        if (id) {
          for (let i = 0; i < 4; i++) fx(5, 60 + i * 137, 853 + 39 * cos(i + t * 2e-3), 346, 0.05 * sin(i));
        } else {
          for (let i = 0; i < 6; i++) {
            let a = i * tau / 6 + t * 3e-3;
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
          txt(id ? "\u5DE8 \u718A \u62B1 \u62B1" : "\u8D85\u7EA7\u4E16\u754C\u6CE2", 260, 116, id ? 62 : 56, id ? "#81305d" : "#13574a", 9);
          txt(
            state.attack.g.length + " \u53EA" + names[id + 2] + "\u5408\u51FB",
            260,
            901,
            29,
            id ? "#783250" : "#044737",
            6
          );
        });
        const size = 86 + 340 * ease((t - 296) / 530) + 90 * unit(t, 787, 1160) ** 2;
        if (!id) key(0, 222 - 38 * u, 469 - 33 * arc(u), size, -0.51 + 0.71 * u);
      });
      if (!id)
        fade(gate(t, 523, 1674, 110), () => {
          let x = lerp(373, 387, send), y = lerp(491 + 78 * (1 - u), 293, send), r = 29 + 48 * ease((t - 516) / 530) + 119 * sin(PI * power) - 22 * send;
          halo(x, y, r * 1.65, "#ddff8a");
          fx(0, x, y, 4 * r, -1.05);
          ball(x, y, t * 0.013, r);
          for (let j = 0; j < 4; j++) {
            let a = t * 6e-3 + j * 1.57;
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
      if (id) mount(t);
      const burst = age - (id ? 248 : 0);
      if (burst >= 0) {
        const q = unit(burst, 0, 575);
        fade(1 - q, () => {
          halo(378, 293, 282, id ? "#ffbee7" : "#ceffa6");
          fx(id ? 5 : 2, 352, 371, 180 + (id ? 216 : 431) * out(q));
          fx(id ? 4 : 1, 378, 283, 90 + (id ? 163 : 382) * out(q), q * 0.8);
          for (let i = 0; i < 48; i++) {
            const a = i * 2.4, r = (88 + i * 13) * out(q) + (id ? 83 : 41), x = 378 + r * cos(a), y = 269 + r * sin(a) + 173 * q * q;
            if (id && i % 3) heart(x, y, 5 + i % 11, a + q);
            else spark(x, y, 6 + i % 11, a + q, id ? "#fffbea" : "#fff69e");
          }
        });
      }
    }
    return { play, enter, backdrop, finale, rests };
  }

  // assets/scripts/Board.ts
  var ids = Array.from({ length: 36 }, (_, i) => i);
  var col = (i) => i % 6;
  var row = (i) => Math.floor(i / 6);
  var near = (i, j) => j >= 0 && j < 36 && Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1;
  function group(b, i) {
    const s = /* @__PURE__ */ new Set([i]);
    for (const a of s) for (const j of [a - 6, a + 6, a - 1, a + 1]) if (near(a, j) && b[a] === b[j]) s.add(j);
    return [...s];
  }
  function options(s) {
    const a = [];
    for (const i of ids) {
      const g = group(s.b, i);
      if (g.length >= 2 && i === Math.min(...g)) a.push({ i, g });
    }
    return a.sort((x, y) => y.g.length - x.g.length);
  }
  function randomCat(s) {
    s.seed = Math.imul(s.seed, 1664525) + 1013904223 >>> 0;
    return Math.floor(s.seed / 4294967296 * 4);
  }
  function fresh(s) {
    do {
      s.b = ids.map(() => randomCat(s));
    } while (!options(s).length);
  }
  var which = (n) => Math.min(4, Math.floor(n / 2) - 1);
  var damage = (n) => n * (n >= 5 ? 2 : 1);
  function drop(s, g) {
    const from = [], out = new Set(g);
    for (let x = 0; x < 6; x++) {
      let dest = 30 + x;
      for (let i = dest; i >= 0; i -= 6)
        if (!out.has(i)) {
          s.b[dest] = s.b[i];
          from[dest] = i;
          dest -= 6;
        }
      for (let i = dest; i >= 0; i -= 6) {
        s.b[i] = randomCat(s);
        from[i] = i - dest - 6 + x;
      }
    }
    return from;
  }

  // assets/scripts/Game.ts
  function createGame(cv, A, makeCanvas, playTone) {
    const c = cv.getContext("2d", { alpha: false });
    const scale = cv.width / 520;
    const { pic, ginger, atlas } = A, tau = Math.PI * 2;
    const clamp = (x) => Math.max(0, Math.min(x, 1)), mix = (x, y, t) => x + (y - x) * t, ease = (t) => 1 - (1 - clamp(t)) ** 3;
    const box = (x, y, w, h, r, color, border) => {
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
    function txt(v, x, y, sz, fill = "#614027", outline = 0) {
      c.font = "bold " + sz + 'px KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
      c.textBaseline = "middle";
      c.textAlign = "center";
      c.lineJoin = "round";
      if (outline) {
        c.lineWidth = outline;
        c.strokeStyle = "#fff7de";
        c.strokeText(v, x, y);
      }
      c.fillStyle = fill;
      c.fillText(v, x, y);
    }
    const poses = [
      [
        689,
        386,
        0.695,
        "M568 309Q570 289 581 278C528 233 570 170 614 180Q645 193 618 208C589 209 580 238 597 260Q640 211 700 246L717 234Q701 213 725 168Q736 160 768 201Q790 163 795 171L807 213Q832 228 824 265Q818 283 791 291L775 307L769 349Q771 359 784 369Q789 385 760 382L741 354L735 371Q745 391 709 385L697 342L666 341L655 351Q655 362 668 371Q673 385 641 380L628 352L614 358Q606 365 615 378Q610 390 582 382Q580 351 593 337Q599 301 611 293L597 294Z"
      ],
      [
        1026,
        386,
        0.695,
        "M886 351Q888 322 913 293C877 245 931 180 979 212Q1001 227 977 239C943 225 927 252 936 282Q985 250 1024 293Q1013 244 1083 283Q1089 225 1139 298Q1165 316 1158 351L1152 368Q1179 394 1113 384L1095 383Q1070 393 994 384Q933 394 917 366L914 351Z"
      ],
      [
        1346,
        284,
        0.65,
        "M1238 278C1230 202 1309 190 1365 198L1371 188C1330 160 1325 113 1404 132Q1404 80 1458 122Q1492 129 1502 166Q1500 198 1471 215C1504 213 1487 254 1441 266L1400 303L1357 331Q1332 381 1323 360L1331 337L1317 347Q1290 399 1278 383L1315 306Q1278 319 1249 359Q1225 367 1224 343Q1231 301 1318 288L1329 274Q1300 291 1280 246Q1251 247 1238 278Z"
      ],
      [
        704,
        701,
        0.65,
        "M552 675Q601 606 686 651L715 659Q674 561 760 619Q758 562 805 626Q829 646 826 679L820 689L850 681Q875 676 863 700L778 733L721 753L610 774Q568 803 561 783Q558 766 606 748L626 734Q584 720 553 740Q533 744 539 721Q550 685 616 711L646 716L660 707Q632 708 614 675Q592 660 552 675Z"
      ],
      [
        1001,
        687,
        0.62,
        "M945 626C847 603 913 508 950 533Q970 546 943 561Q914 580 945 612Q974 596 994 616C1034 566 1000 561 975 560C999 523 1114 580 1059 643L1062 670Q1107 608 1105 698Q1125 755 1083 774L1099 803Q1138 812 1112 835Q1089 836 1045 780L1025 784L1018 768Q982 756 967 706Q957 743 932 728L944 672L930 691Q884 699 918 640L933 637Z"
      ],
      [
        1354,
        848,
        0.69,
        "M1228 766L1237 737C1179 676 1274 619 1302 659Q1310 681 1287 678Q1244 667 1255 717Q1323 660 1361 725Q1367 644 1425 718Q1472 653 1467 736C1498 784 1471 824 1422 820Q1457 851 1399 844Q1378 857 1350 843Q1301 850 1281 825Q1233 807 1265 750L1253 749Z"
      ],
      [
        418,
        342,
        1,
        "M363 318L356 302L363 279L372 263L384 264L376 251L391 247L397 231L410 235L435 221L426 233L447 231L441 242L464 237L462 251L478 266L474 272L482 287L470 309L450 333L415 342L384 337L375 323Z"
      ]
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
      const g = bg.getContext("2d");
      g.scale(scale, scale);
      g.fillStyle = "#fff0da";
      g.fillRect(0, 0, 520, 1024);
      g.drawImage(pic, 530, 0, 670, 156, 0, 0, 520, 80);
      g.drawImage(pic, 0, 80, 519, 96, 0, 76, 520, 148);
      const grad = g.createLinearGradient(0, 166, 0, 222);
      grad.addColorStop(0, "#fff0da00");
      grad.addColorStop(0.58, "#fff0daa8");
      grad.addColorStop(1, "#fff0da");
      g.fillStyle = grad;
      g.fillRect(0, 166, 520, 60);
      g.globalAlpha = 0.28;
      g.drawImage(pic, 0, 357, 518, 38, 0, 224, 520, 166);
      g.globalAlpha = 1;
      g.drawImage(pic, 0, 949, 518, 74, 0, 940, 520, 84);
      g.drawImage(pic, 528, 4, 475, 135, 0, 938, 520, 86);
    }
    function spark(x, y, r, rot = 0, col2 = "#ffb12d") {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        let a = i * tau / 8, rr = i % 2 ? r * 0.28 : r;
        c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
      }
      c.closePath();
      c.fillStyle = col2;
      c.fill();
      c.restore();
    }
    function puff(age, x, y, dir) {
      if (age < 0 || age > 310) return;
      let t = age / 310;
      c.save();
      c.globalAlpha = (1 - t) * 0.85;
      for (let j = 0; j < 6; j++) {
        let r = (4 + j % 3 * 2) * (1 + t * 0.46);
        oval(x + dir * t * (18 + j * 8), y - (9 + j % 3 * 9) * Math.sin(t * 2.3), r * 1.3, r, "#deb888");
        oval(x + dir * t * (18 + j * 8), y - (9 + j % 3 * 9) * Math.sin(t * 2.3) - 2, r * 1.3, r, "#fff9e7");
      }
      c.restore();
    }
    const rects = [
      [22, 80, 459, 369, 255, 425, 0.46],
      [534, 83, 440, 372, 744, 419, 0.46],
      [993, 119, 541, 280, 1262, 371, 0.441],
      [37, 533, 422, 425, 265, 936, 0.46],
      [523, 527, 448, 430, 743, 937, 0.457],
      [991, 711, 544, 257, 1263, 933, 0.435]
    ];
    function tiger(k, x, y, z = 1, flip = false, angle = 0) {
      const [sx, sy, w, h, ax, ay, scale2] = rects[k];
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale((flip ? -1 : 1) * scale2 * z, scale2 * z);
      c.drawImage(ginger, sx, sy, w, h, sx - ax, sy - ay, w, h);
      c.restore();
    }
    let active = 1;
    function entry(a, t) {
      const u = clamp(t / a.delay), q = clamp(u * 1.85), x = 122 - 258 * q * q;
      if (q < 1) {
        oval(x, 344, 60, 6, "#97603428");
        if (a.before > 1) duo.enter(a.before, x, 344, 0.97, true);
        else if (a.before === 0) tiger(q < 0.25 ? 1 : 2, x, 343 - 22 * Math.sin(q * Math.PI), 1, true);
        else sprite(q < 0.25 ? 1 : 3, x, q < 0.25 ? 345 : 279 - 21 * Math.sin(q * Math.PI), 0.95, true);
      }
      puff(t - 15, 78, 343, 1);
    }
    function fromTile(a, t) {
      const u = clamp((t - 48) / (a.delay - 48));
      if (u <= 0 || u >= 1) return;
      const p = 1 - (1 - u) ** 2, ix = tileX(a.i), iy = tileY(a.i), x = mix(ix, 123, p), y = mix(iy, 344, p) - Math.sin(u * Math.PI) * 85;
      const z = 0.31 + 0.69 * ease(u);
      c.save();
      const color = ["#ffcb70", "#94e7f8", "#92df76", "#ff9aba"][a.cat];
      for (let j = 1; j < 7; j++) {
        const v = Math.max(0, u - j * 0.027), r = 1 - (1 - v) ** 2;
        oval(mix(ix, 123, r), mix(iy, 344, r) - Math.sin(v * Math.PI) * 85, 17 - j * 2, 17 - j * 2, color);
      }
      if (a.cat > 1) duo.enter(a.cat, x, y, z, false);
      else if (a.cat === 0) tiger(u < 0.79 ? 2 : 1, x, y, z);
      else sprite(u < 0.79 ? 3 : 1, x, y - (u < 0.79 ? 52 * z : 0), z);
      c.restore();
    }
    function tone(when, f, to, d, volume, wave = "sine") {
      if (sound) playTone(when, f, to, d, volume, wave);
    }
    const tileRect = [
      [18, 414, 81, 83],
      [18, 501, 81, 82]
    ], cx = (i) => 58 + col(i) * 81, cy = (i) => 456 + row(i) * 86;
    function grid(t) {
      const a = attack, preview2 = !a && !over && !showing && now - started > 3500, hi = preview2 ? options(s)[0]?.i : null;
      const marked = hi != null ? group(s.b, hi) : queue >= 0 ? group(s.b, queue) : [];
      box(11, 404, 498, 533, 27, "#b7b989");
      c.save();
      c.beginPath();
      roundRect(c, 11, 404, 498, 533, 27);
      c.clip();
      for (let i = 0; i < 36; i++) {
        let x = cx(i), y = cy(i), z = 1;
        const selected2 = a && a.g.includes(i);
        let cat = a && t < 175 ? a.old[i] : s.b[i];
        if (a && t < 175 && selected2)
          z = t < 65 ? 1 + 0.1 * Math.sin(t / 65 * 3.14) : 1 - clamp((t - 65) / 110);
        if (a && t >= 175 && a.from[i] !== i) {
          const q = clamp((t - 175 - col(i) * 7) / 297);
          const v = q < 0.82 ? (q / 0.82) ** 1.85 : 1;
          y += (a.from[i] - i) / 6 * 86 * (1 - v) + (q >= 0.82 ? 6 * Math.sin((q - 0.82) / 0.18 * Math.PI) : 0);
        }
        if (now - badtime < 300 && i === wrong) x += 4 * Math.sin((now - badtime) * 0.07);
        const glow = marked.includes(i);
        if (glow) {
          const wave = Math.sin(now * 8e-3);
          z = 0.97 + 0.035 * wave;
          c.shadowColor = "#fffbc0";
          c.shadowBlur = 18;
          box(x - 40, y - 41, 80, 82, 18, "#fffaca", "#fff8ad");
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
      if (hi != null && preview2) {
        let x = cx(hi) + 19, y = cy(hi) + 18;
        c.save();
        c.globalAlpha = 0.77;
        oval(x, y, 10, 10, "white");
        c.beginPath();
        c.arc(x, y, 13 + 6 * (now % 720 / 720), 0, tau);
        c.strokeStyle = "white";
        c.lineWidth = 3;
        c.stroke();
        c.restore();
      }
      if (a && t < 320 && !a.delay) {
        for (let j = 0; j < a.g.length; j++) {
          const i = a.g[j], v = clamp((t - 55 - j * 9) / 210);
          if (v === 0 || v === 1) continue;
          let x = mix(cx(i), 151, v) + 32 * Math.sin(Math.PI * v), y = mix(cy(i), 258, v);
          c.save();
          c.globalAlpha = Math.sin(v * Math.PI);
          spark(x, y, 12, v * 3, "#fffbc7");
          oval(x, y, 4, 4, "#ffbe45");
          c.restore();
        }
      }
    }
    const cos = Math.cos, sin = Math.sin;
    let now = 0, attack = null, s, started = 0, auto = false, paused = false, rate = 1, over = "", wrong = -1, badtime = -5e3, next = 0, sound = true, queue = -1, focus = 14, stage = -1, showing = false;
    const frames = [
      [18, 90, 486, 377, 259, 446, 0.465],
      [539, 60, 431, 419, 761, 453, 0.468],
      [1033, 40, 487, 416, 1289, 249, 0.424],
      [7, 545, 502, 451, 260, 776, 1],
      [540, 602, 463, 332, 782, 767, 0.21],
      [1053, 557, 454, 411, 1275, 767, 0.24]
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
    function line(x, y, X, Y, w, col2) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.strokeStyle = col2;
      c.lineWidth = w;
      c.lineCap = "round";
      c.stroke();
    }
    function ring(x, y, r, col2, w = 2, sy = 1) {
      if (r <= 0) return;
      c.beginPath();
      ellipse(c, x, y, r, r * sy, 0, 0, tau);
      c.strokeStyle = col2;
      c.lineWidth = w;
      c.stroke();
    }
    function halo(x, y, r, col2 = "#ffe77b") {
      if (r <= 0) return;
      let g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col2);
      g.addColorStop(1, col2 + "00");
      oval(x, y, r, r, g);
    }
    function moon(x, y, r, rot, col2) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.beginPath();
      c.arc(0, 0, r, -1.42, 1.42);
      c.bezierCurveTo(-r * 0.06, r * 0.88, -r * 0.08, -r * 0.88, r * 0.15, -r * 0.989);
      c.fillStyle = col2;
      c.fill();
      c.restore();
    }
    function beam(x, y, X, Y, w, col2) {
      let g = c.createLinearGradient(x, y, X, Y);
      g.addColorStop(0, col2 + "00");
      g.addColorStop(1, col2);
      line(x, y, X, Y, w, g);
    }
    function sigil(x, y, r, angle, sy = 1) {
      c.save();
      c.translate(x, y);
      c.scale(1, sy);
      c.rotate(angle);
      ring(0, 0, r, "#ffdc79", 2);
      ring(0, 0, r * 0.93, "#fff9e3", 1.1);
      ring(0, 0, r * 0.75, "#6ee9fb", 1.5);
      for (let i = 0; i < 24; i++) {
        c.rotate(tau / 24);
        if (i % 3 === 0) {
          spark(r, 0, r * 0.097, 0, "#ffe88e");
          line(r * 0.75, 0, 0, r * 0.75, 1, "#ffeaa695");
        } else line(r * 0.89, 0, r * 0.85, 0, 2, "#95edff");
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
        g.addColorStop(0, "#0c1d52");
        g.addColorStop(0.65, "#1d4177");
        g.addColorStop(1, "#457e9a");
        c.fillStyle = g;
        c.fillRect(0, 77, 520, 277);
        for (let j = 0; j < 47; j++)
          spark(
            (j * 183 + 45) % 530,
            85 + (j * 69 + t * 0.013) % 259,
            1 + j % 4 * 0.7,
            0,
            j % 2 ? "#a3eeff" : "#ffefb5"
          );
      });
    }
    let selected = 1, saved = null;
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
      }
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
      streak
    } = effects;
    const tileX = (i) => showing ? 260 + (cx(i) - 260) * 0.84 : cx(i), tileY = (i) => showing ? 401 + (cy(i) - 404) * 0.84 : cy(i);
    function tile(id, x, y, w, h) {
      if (id < 2) c.drawImage(pic, ...tileRect[id], x, y, w, h);
      else {
        const a = A.icons, W = a.width / 2;
        c.drawImage(a, W * (id - 2) + 11, 19, W - 25, a.height - 28, x, y, w, h);
      }
    }
    let free = true, swapNum = 0;
    function refill(state, first = false) {
      for (let n = 0; n < 1300; n++) {
        fresh(state);
        const choices = options(state), best = choices[0].g.length;
        if (best >= (first ? 8 : 4) && best <= (first ? 12 : 6) && new Set(choices.map((x) => state.b[x.i])).size === 4)
          return;
      }
    }
    function init(sandbox = free) {
      free = sandbox;
      saved = null;
      rate = 1;
      s = {
        b: "223311203001223011123331222013320133".split("").map(Number),
        seed: 56,
        hp: 0,
        max: free ? 60 : 24,
        moves: 6,
        turn: 0,
        round: 1
      };
      s.hp = s.max;
      if (!free) refill(s);
      active = free ? 2 : 1;
      selected = active;
      auto = false;
      paused = false;
      attack = null;
      started = now;
      over = "";
      badtime = -5e3;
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
    function prepare(k, continuous = false, n = tierSizes[k], cat = selected) {
      if (!showing) saved = { s, active };
      stage = k;
      showing = true;
      auto = continuous;
      active = selected = cat;
      attack = null;
      queue = -1;
      started = now;
      badtime = -5e3;
      next = now + 380;
      duo.rests.reset();
      const g = [14, 15, 20, 21, 13, 19, 8, 9, 16, 22, 26, 27].slice(0, n);
      s = {
        seed: 17091,
        hp: 36,
        max: 36,
        moves: 6,
        turn: 0,
        b: ids.map((i) => g.includes(i) ? cat : (cat + 1 + (i * 5 + row(i)) % 3) % 4)
      };
      focus = 14;
    }
    function preview(k) {
      prepare(k);
      start(focus);
    }
    function controls() {
      if (!showing) {
        for (const [x, w, str, on] of [
          [13, 145, "\u62DB\u5F0F\u9884\u89C8", true],
          [167, 111, free ? "\u6362\u68CB\u76D8" : "\u91CD\u6765", false],
          [287, 124, free ? "\u9650\u6B65\u95EF\u5173" : "\u81EA\u7531\u8BD5\u73A9", false],
          [420, 87, sound ? "\u9759\u97F3" : "\u6709\u58F0", false]
        ]) {
          box(x, 950, w, 59, 16, on ? "#437969" : "#f4dfb9", on ? "#315c50" : "#d9ba8c");
          txt(str, x + w / 2, 980, 22, on ? "#fff7df" : "#623d29");
        }
        return;
      }
      for (let id = 0; id < 4; id++) {
        const x = 8 + 127 * id, on = selected === id;
        box(x, 855, 121, 46, 12, on ? colors[id] : "#fff6e5", on ? "#f7ce72" : "#d3b285");
        tile(id, x + 8, 861, 34, 34);
        txt(names[id], x + 79, 879, 20, on ? "#fff6d9" : "#664731");
      }
      for (let j = 0; j < 5; j++) {
        const x = 58 + 101 * j, on = stage === j, col2 = colors[selected];
        box(x - 47, 907, 94, 59, 13, on ? col2 : "#fff7e8", on ? "#e7bb5d" : "#d4ba8b");
        txt(labels[j], x, 924, 20, on ? "#fff2bc" : col2);
        txt(artNames[selected][j], x, 949, artNames[selected][j].length > 4 ? 17 : 19, on ? "#fff" : col2);
      }
      for (let [x, v, on] of [
        [67, auto ? "\u505C\u6B62" : "\u8FDE\u64AD", auto],
        [195, rate < 1 ? "\u6B63\u5E38" : "\u6162\u653E", rate < 1],
        [324, "\u56DE\u5230\u68CB\u76D8", true],
        [452, sound ? "\u9759\u97F3" : "\u6709\u58F0", false]
      ]) {
        box(x - 59, 973, 118, 43, 14, on ? "#456853" : "#eed9b6");
        txt(v, x, 995, 21, on ? "#ffefd7" : "#654025");
      }
    }
    function clickAt(x, y) {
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
          else sound = !sound;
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
          sound = !sound;
          return;
        }
        if (attack) return;
        if (x < 163) {
          selected = active;
          preview(1);
        } else if (x < 283) {
          if (!free) init(false);
          else {
            s.seed = Date.now() + ++swapNum * 239967 >>> 0;
            refill(s, true);
            started = now;
            badtime = -5e3;
          }
        } else init(!free);
        return;
      }
      if (y < 413 || x < 18 || x >= 504 || y >= 929) return;
      const i = Math.floor((y - 413) / 86) * 6 + Math.floor((x - 18) / 81);
      if (!attack) start(i);
      else if (now - attack.t >= 520 && queue === -1 && (free || s.moves > 0 && attack.prev > attack.d)) {
        if (group(s.b, i).length >= 2) queue = i;
        else {
          wrong = i;
          badtime = now;
        }
      }
    }
    function start(i) {
      if (attack || paused || over) return;
      const g = group(s.b, i);
      if (g.length < 2) {
        wrong = i;
        badtime = now;
        tone(0, 170, 90, 0.13, 0.085);
        return;
      }
      const old = s.b.slice(), cat = old[i], before = active, delay = cat === before ? 0 : 288;
      const k = which(g.length), from = drop(s, g), d = damage(g.length);
      active = cat;
      const times = marks[cat][k];
      const hits = times.map((t, j) => ({
        t,
        d: Math.floor(d * (j + 1) / times.length) - Math.floor(d * j / times.length),
        done: false
      }));
      attack = { old, g, cat, before, delay, k, hits, i, from, t: now, d, prev: s.hp, slam: d >= 10 };
      s.turn++;
      if (!free) s.moves--;
      badtime = -5e3;
      for (let j = 0; j < Math.min(5, g.length); j++) tone(0.03 * j, 390 + j * 78, 630 + j * 98, 0.12, 0.052);
    }
    function tick(dt) {
      if (paused) return;
      now += dt * rate;
      if (attack) {
        const a = attack, t = now - a.t - a.delay, k = a.k;
        if (t >= 95 && !a.began) {
          a.began = true;
          tone(0, active ? 160 : 91, active ? 670 : 322, k > 1 ? 0.39 : 0.15, 0.075, "triangle");
          if (k === 4) {
            tone(0.08, 74, 145, 0.72, 0.13);
            tone(0.14, 330, 660, 0.62, 0.055);
          }
        }
        if (k === 1 && active === 1 && t >= 297 && !a.dive) {
          a.dive = true;
          tone(0, 1160, 192, 0.195, 0.089, "triangle");
          tone(0.021, 708, 120, 0.19, 0.044);
        }
        if (k === 4 && t > 630 && !a.chime) {
          a.chime = true;
          (active === 3 ? [523, 659, 784, 988, 1175, 1568] : active === 2 ? [196, 294, 392, 587, 784, 1175] : active ? [392, 523, 659, 784, 1046, 1320] : [146, 196, 220, 294, 370, 440]).forEach((f, i) => tone(0.074 * i, f, f * 1.015, 0.56, 0.08, active ? "sine" : "triangle"));
        }
        if (k === 4 && t > 1240 && !a.fall) {
          a.fall = true;
          tone(0, active ? 1150 : 740, 77, 0.35, 0.165, "triangle");
        }
        a.hits.forEach((h, j) => {
          if (t >= h.t - 109 && !h.cast) {
            h.cast = true;
            tone(0, active ? 780 : 485, k === 2 && active ? 1150 : 106, 0.148, 0.086, "triangle");
          }
          if (t < h.t || h.done) return;
          h.done = true;
          h.hp0 = s.hp;
          s.hp = Math.max(0, s.hp - h.d);
          tone(0, active ? 217 : 142, 39, k === 4 ? 0.6 : 0.26, k === 4 ? 0.35 : 0.25);
          tone(8e-3, active ? 947 + j * 120 : 548 + j * 35, active ? 306 : 97, 0.117, 0.12, "triangle");
          if (active > 1) {
            const f = (active === 2 ? 502 : 803) * 1.13 ** j;
            tone(0.012, f, active === 2 ? f * 0.44 : f * 1.15, 0.24, 0.12, active === 2 ? "triangle" : "sine");
          } else if (k === 2 || k === 3)
            tone(
              0.02,
              active ? [658, 784, 988, 1318][j] : 167,
              active ? [658, 784, 988, 1318][j] : 68,
              0.28,
              0.103
            );
          if (k === 4 || k === 1) {
            tone(0.063, 117, 32, 0.43, 0.21, "triangle");
            tone(0.09, active ? 1568 : 295, active ? 784 : 71, 0.5, 0.08);
          }
        });
        if (t >= durations[active][k]) {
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
              over = s.hp ? "\u518D\u8BD5\u4E00\u6B21" : "\u5EAD\u9662\u5B88\u4F4F\u5566";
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
      const a = attack, h = a?.hits.slice().reverse().find((h2) => h2.done), q = h ? t - h.t - (caught ? 248 : 0) : 999, k = a?.k ?? 0;
      let kick = sin(Math.PI * (1 - (1 - clamp((q - 37) / 290)) ** 2)), fade = !s.hp && a && a.hits.every((h2) => h2.done) ? ease((q - 125) / 330) : 0;
      if (!s.hp && !attack) return;
      let x = 410 + kick * [17, 35, 19, 21, 47][k], y = 343 - kick * [21, 58, 26, 45, 113][k] - 3 * (1 + sin(now * 5e-3)), angle = 0.26 * kick;
      if (!active && k === 3 && t >= 382 && t < 956) {
        let u = t < 641 ? 0.5 * zone(t, 382, 641) : 0.5 + 0.5 * zone(t, 641, 956) ** 2.2;
        x = 410 - 23 * sin(Math.PI * u);
        y = 342 - 127 * (1 - (2 * u - 1) ** 2);
        angle = sin(Math.PI * u) * 0.79;
      }
      if (!active && k === 4 && t > 1530) y -= 26 * kick;
      alpha(1 - fade, () => {
        oval(x, 344, 62, 7, "#97603438");
        if (q < 79) c.filter = "brightness(1.42)";
        sprite(6, x, y, 1 - fade * 0.8, false, angle + 0.035 * sin(now * 4e-3));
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
          const X = 436 - j % 2 * 66, Y = 146 - 28 * ease(age / 250) - j % 2 * 9;
          alpha(clamp((326 - age) / 133), () => txt("\u2212" + h.d, X, Y, [39, 57, 40, 39][k], colors[active], 6));
        }
      }
    }
    function render() {
      const elapsed = attack ? now - attack.t : -1, t = attack ? elapsed - attack.delay : -1, k = attack?.k ?? -1;
      const lastHit = attack?.hits.slice().reverse().find((h) => h.done), age = lastHit ? t - lastHit.t : 999;
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.drawImage(bg, 0, 0, 520, 1024);
      const hp = lastHit ? mix(lastHit.hp0, s.hp, ease(age / 145)) : s.hp;
      txt(showing ? names[active] : free ? "\u7B2C " + s.round + " \u6CE2" : "\u5269 " + s.moves + " \u6B65", 76, 42, 27);
      box(145, 27, 291, 30, 15, "#cda982");
      if (hp > 0) box(145, 27, 291 * clamp(hp / s.max), 30, 15, "#d9653f");
      txt(s.hp + " / " + s.max, 290, 43, 23, "#fffcef");
      box(467, 29, 8, 26, 4, "#604022");
      box(481, 29, 8, 26, 4, "#604022");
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
          g.addColorStop(0, "#671c35e3");
          g.addColorStop(0.69, "#ac3019ab");
          g.addColorStop(1, "#ffac465c");
          c.fillStyle = g;
          c.fillRect(0, 77, 520, 288);
          for (let i = 0; i < 34; i++) {
            let y = 348 - (t * 0.12 + i * 61) % 265;
            streak(i * 53 % 524, y, i * 53 % 524 + 4, y - 13, 4, "#ffdb66");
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
      let title = now - badtime < 710 ? "\u4E24\u53EA\u76F8\u8FDE\u624D\u80FD\u51FA\u51FB" : queue >= 0 ? "\u4E0B\u4E00\u51FB \xB7 " + names[s.b[queue]] : attack ? artNames[active][k] + "   /   " + n + " \u53EA" : showing ? artNames[active][stage] + "   /   " + labels[stage] + " \u53EA" : "\u70B9\u76F8\u8FDE\u7684\u540C\u79CD\u732B\u54AA\u51FA\u51FB";
      if (rate < 1) title = "\xBD   " + title;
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
            const i = attack.g[j], x = tileX(i), y = tileY(i), u = zone(t, j * 9, 340 + j * 5);
            const X = mix(x, 260, u), Y = mix(y, 317, u);
            beam(x, y, X, Y, 3, "#fff7b0");
            spark(X, Y, 10, t * 6e-3, "#fff7bf");
          }
        });
        if (active >= 2) duo.finale(active - 2, t);
        else if (active) cosmos(t);
        else sunsetScene(t);
        const damageAge = age - (active === 3 ? 240 : 0);
        if (damageAge < 633)
          alpha(gate(damageAge, 112, 633, 96), () => txt("\u2212" + attack.d, 387, 149, 69, "#bf3414", 7));
      }
      if (paused || over) {
        box(0, 0, 520, 1024, 0, "#31251d66");
        box(68, 407, 384, 183, 26, "#fff4da");
        txt(paused ? "\u6682\u505C\u4F11\u606F" : over, 260, 465, 40);
        txt(paused ? "\u8F7B\u70B9\u7EE7\u7EED" : "\u8F7B\u70B9\u518D\u73A9\u4E00\u6B21", 260, 537, 25);
      }
    }
    paper();
    init();
    render();
    return {
      clickAt,
      tick,
      render,
      init,
      key(code) {
        if (code === " " && !over) paused = !paused;
        if (code === "r") init();
        if (code === "s") rate = rate === 1 ? 0.5 : 1;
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
          rest: duo.rests.state(),
          options: options(s)
        };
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
        setActive(id) {
          active = id;
          duo.rests.reset();
        }
      }
    };
  }

  // docs/wechat/evidence/bench/bench-entry.ts
  window.createBenchGame = (cv, A, makeCanvas) => createGame(cv, A, makeCanvas, () => {
  });
})();
