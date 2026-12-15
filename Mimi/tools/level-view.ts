import type { LevelView } from '../assets/scripts/Game';
import type { GardenLayout } from '../assets/scripts/GardenLayout';
import { CLEAR } from '../assets/scripts/ClearFeedback';
import { LevelRun, levels, piece, type Piece } from '../assets/scripts/Levels';
import { CELL, cx, cy, LEFT, TOP, EDGE, paintTile } from '../assets/scripts/Grid';
import type { Art } from '../assets/scripts/Art';
import { col } from '../assets/scripts/Board';
import { ellipse, roundRect } from '../assets/scripts/Drawing';

type Ctx = CanvasRenderingContext2D;
const cream = '#fff5d6',
  ink = '#693820';
function brush(c: Ctx) {
  const paint = (fill: string, stroke = '', w = 2) => {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke();
    }
  };
  const rect = (x, y, w, h, r, color, border = '', width = 2) => {
    c.beginPath();
    roundRect(c, x, y, w, h, r);
    paint(color, border, width);
  };
  const oval = (x, y, w, h, color, border = '', width = 2) => {
    c.beginPath();
    ellipse(c, x, y, w, h, 0, 0, Math.PI * 2);
    paint(color, border, width);
  };
  const shape = (pts: number[], color: string, border = '', w = 2) => {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let j = 2; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]);
    if (color) c.closePath();
    paint(color, border, w);
  };
  const text = (value: string, x: number, y: number, size: number, color = ink) => {
    c.font = 'bold ' + size + 'px KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  return { oval, rect, shape, text };
}
type Icon = Piece | 'ice';
const frames = { box: 0, ice: 1, fish: 2, rabbit: 3, owl: 4, socket: 5 };
function paintPiece(c: Ctx, sheet: HTMLImageElement, id: Exclude<Icon, 'rock'>, bob: number) {
  c.imageSmoothingQuality = 'high';
  const stamp = (key: keyof typeof frames, w: number, h: number, dy = 0) => {
    const n = frames[key];
    c.drawImage(sheet, (n % 3) * 160, Math.floor(n / 3) * 160, 160, 160, -w / 2, dy - h / 2, w, h);
  };
  const { shape, rect, oval } = brush(c);
  if (id === 'box') {
    rect(-27, -27, 54, 54, 7, '#4f2333');
    stamp('box', 53, 52);
  } else if (id === 'ice') {
    // The window is transparent so the underlying cat stays part of the colour group.
    stamp('ice', 56, 56);
  } else if (id === 'fish') {
    shape([-26, -19, -20, -26, 20, -26, 26, -19, 26, 12, 0, 26, -26, 12], '#087879', '#123142', 2.5);
    shape([-26, 11, -26, -19, -20, -26, 20, -26, 26, -19, 0, 0], '#51e4cd');
    shape([-20, -26, 20, -26, 15, -21, -16, -21], '#dafff1');
    shape([-26, 11, 0, 20, 0, 26], '#28c4b0');
    shape([-22, -17, -17, -22, 17, -22, 22, -17, 22, 9, 0, 22, -22, 9], '#064354', '#affeeb', 1.6);
    shape([-21, -16, -16, -21, 16, -21, 21, -16, 21, -10, -21, 4], '#096767');
    shape([-8, 11, 0, 16, 8, 11], '', '#ffffcd', 3.6);
    c.translate(0, bob - 5);
    c.rotate(0.32);
    stamp('fish', 42, 37);
  } else {
    oval(0, 0, 26.8, 26.8, '#36183e');
    stamp('socket', 55, 55);
    if (id === 'rabbit') stamp(id, 43, 48, bob - 0.5);
    else stamp(id, 45, 45, bob);
  }
}

function drawIcon(c: Ctx, id: Icon, x: number, y: number, size: number, sheet?: HTMLImageElement, bob = 0) {
  c.save();
  c.translate(x, y);
  c.scale(size / 54, size / 54);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (sheet && id !== 'rock') {
    paintPiece(c, sheet, id, bob);
    c.restore();
    return;
  }
  const { rect, oval, shape } = brush(c);
  if (id === 'box') {
    rect(-25, -24, 50, 49, 6, '#bc692a', '#693715', 2.6);
    rect(-23, -10, 46, 30, 3, '#e69b4f');
    shape([-24, -11, -19, -23, 19, -23, 24, -11], '#ffc979', ink, 1.6);
    shape([-8, -23, 8, -23, 9, -2, 5, -5, 1, -2, -3, -5, -7, -2], '#ffdf90', '#b46527', 1.1);
    shape([-21, -9, 21, -9], '', '#fff1b6', 1.8);
    oval(0, 12, 6.5, 4.7, '#91441f');
    for (let j = -1; j <= 1; j++) oval(j * 6, 4 + 2 * Math.abs(j), 2.3, 2.5, '#91441f');
    shape([-20, 13, -20, 17, -14, 17], '', '#ffe2a8', 1.6);
    shape([17, 3, 17, 10], '', '#be6c35', 2);
  } else if (id === 'ice') {
    rect(-25, -25, 50, 50, 10, '#77e5ff58', '#168aca', 3);
    rect(-22, -22, 44, 44, 8, '#50cfff24', '#dbffff', 2.5);
    shape([-24, 12, -18, 10, -10, 21, 5, 14, 20, 18, 24, 10, 24, 23, -23, 24], '#42bef5cb');
    shape([-21, 2, -21, -15, -15, -21, 4, -21], '#f1ffffad');
    shape([-20, -8, -18, -17, -9, -20], '', 'white', 3);
    shape([21, -12, 13, -6, 18, 3], '', '#e5ffff', 2);
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(13, 14);
      c.rotate((j * Math.PI) / 3);
      shape([0, -8, 0, 8], '', '#fff', 2.4);
      c.restore();
    }
  } else if (id === 'rock') {
    shape(
      [-24, 8, -18, -14, -7, -22, 11, -22, 23, -6, 25, 14, 15, 23, -13, 23, -24, 16],
      '#657278',
      '#3c454a',
      3
    );
    shape([-24, 8, -18, -14, -6, -21, 10, -21, 17, -9, 7, -3, -6, -6, -15, 1], '#b7c4be');
    shape([-16, 1, -7, -5, 7, -2, 14, 10, 2, 16, -15, 13], '#879494');
    shape([8, -2, 19, -8, 23, 13, 14, 10], '#485b64');
    shape([-9, 3, -3, 0, 6, 2], '', '#ccd1c1', 2);
    for (let i = 0; i < 5; i++) oval(i * 6 - 15, -16 + Math.cos(i) * 2, 5, 4, i % 2 ? '#719553' : '#aabc61');
    shape([-15, -17, -11, -19, -8, -19], '', '#f8eb87', 2);
  } else if (id === 'owl') {
    const purple = '#513662';
    rect(-26, -26, 52, 52, 13, '#8a65bd', '#ffdf76', 2.5);
    shape([-19, 1, -20, -19, -8, -14, 8, -14, 20, -19, 19, 1], '#ce9fec', purple);
    oval(0, 6, 21, 18, '#cf9bed', purple);
    oval(0, 13, 13, 10, '#fff1db');
    for (const j of [-1, 1]) {
      oval(10 * j, 2, 10.5, 12, '#fff6e2', purple, 1.7);
      oval(9 * j, 3, 6.3, 8, '#573353');
      oval(9 * j - 2, 0, 2.8, 2.8, 'white');
      oval(9 * j + 1, 7, 1, 1, '#e8a4f9');
      oval(8 * j, 21, 4, 2.5, '#ffca40', purple, 1.2);
    }
    shape([-4, 8, 4, 8, 0, 14], '#f7a526', ink, 1.4);
    shape([0, -24, 3, -17, 10, -15, 3, -12, 0, -6, -3, -12, -10, -15, -3, -17], '#ffcf45', '#fff7bc', 1.7);
  } else if (id === 'rabbit') {
    rect(-26, -26, 52, 52, 13, '#de655a', '#ffe487', 2.5);
    for (const j of [-1, 1]) {
      c.save();
      c.translate(9 * j, -11);
      c.rotate(j * 0.29);
      oval(0, 0, 6.7, 13.6, cream, ink);
      oval(0, 0, 3.2, 9, '#fc9b90');
      c.restore();
    }
    oval(0, 6, 20, 16.6, '#fff8e5', ink);
    for (const j of [-1, 1]) {
      oval(8 * j, 4, 2.8, 4, ink);
      oval(8 * j - 0.6, 2.3, 1, 1, 'white');
      oval(14 * j, 9, 3.5, 2, '#ffb49a');
    }
    oval(0, 7, 2.3, 1.5, '#bc664e');
    shape([-14, 21, 6, 12, 12, 14, 12, 21, 8, 23], '#ff9639', '#923c14', 1.7);
    shape([12, 17, 18, 8, 18, 14, 24, 13, 18, 18, 22, 21, 13, 21], '#83ca60', '#38663e', 1.4);
    oval(-6, 16, 4.5, 3.7, cream, ink, 1.4);
    oval(6, 14, 4.5, 3.7, cream, ink, 1.4);
  } else if (id === 'fish') {
    rect(-26, -26, 52, 52, 13, '#34736c', '#ffe295', 2);
    c.save();
    c.rotate(-0.37);
    c.translate(0, -3);
    shape([6, 0, 21, -10, 19, 0, 21, 10], '#f19530', '#76390e');
    shape([-7, -6, 2, -15, 5, -5], '#f29130', '#76390e');
    oval(-4, 0, 16, 10, '#ffbf3e', '#813f13', 2.2);
    oval(-7, -4, 8, 3, '#ffe581');
    oval(-12, -1, 3, 3, '#562e22');
    shape([-3, -6, 0, 0, -3, 6], '', '#bb5f20', 1.7);
    shape([3, -5, 6, 0, 3, 5], '', '#bb5f20', 1.7);
    c.restore();
    shape([-7, 14, 0, 19, 7, 14], '', cream, 3.1);
  }
  c.restore();
}
// Cache the original four faces once, leaving a wider band of their identifying colours.
function softFaces(art: Art) {
  const sheet = document.createElement('canvas');
  sheet.width = 512;
  sheet.height = 128;
  const c = sheet.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  const { rect } = brush(c);
  for (const [id, fill] of ['#ffbc60', '#8ecdee', '#bbd76f', '#ff9db8'].entries()) {
    const x = id * 128;
    rect(x + 3, 3, 122, 122, 28, fill);
    c.globalAlpha = 0.87;
    paintTile(c, art, id, x + 10, 10, 108, 108);
    c.globalAlpha = 1;
  }
  return sheet;
}
const tips = [
  '消除纸箱上下左右的猫，拆光纸箱',
  '冰猫消一次解冻，再消才掉落',
  '消除鱼干下方的猫，让鱼干落到底',
  '石块隔开猫咪，连消 5 只起伤害翻倍',
  '收齐 3 条鱼追加 30 点，也可直接打满',
];
const names = ['拆纸箱', '破冰', '收鱼干', '伤害', '伤害'];
const marks: Icon[] = ['box', 'ice', 'fish', 'rock', 'fish'];
function rowY(g: GardenLayout) {
  return (g.grid + 379 + g.foot - 46) / 2;
}
export function createLevelView(art: Art, sheet: HTMLImageElement): LevelView & { toggle(): void } {
  const run = new LevelRun();
  const faces = softFaces(art);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let focus = true,
    clock = 0,
    motion = false,
    lastGoal = -1;
  const icon = (c: Ctx, id: Icon, x: number, y: number, size: number, bob = 0) =>
    drawIcon(c, id, x, y, size, focus ? sheet : undefined, bob);
  const cycle = (d: number) => (run.index + d + levels.length) % levels.length;
  return {
    run,
    toggle() {
      focus = !focus;
    },
    get faces() {
      return focus ? faces : undefined;
    },
    board(c, now, idle) {
      clock = now;
      lastGoal = -1;
      motion = idle && !reduced.matches;
      if (focus) brush(c).rect(LEFT - 5, TOP - 5, EDGE + 10, EDGE + 10, 20, '#b78b66');
    },
    cell(c, id, i, x, y, w, t) {
      const kind = piece(id);
      const ice = run.ice.has(i) || (t >= 0 && t < CLEAR.drop && run.cracked.includes(i));
      if (focus) {
        if (!kind && !ice) return;
        const bob = motion ? Math.sin(clock * 0.003 + (kind === 'owl' ? 2 : 0)) * 1.45 : 0;
        icon(c, ice ? 'ice' : kind, x, y, w, bob);
        const partner = kind === 'owl' || kind === 'rabbit';
        const goal = run.level.goal;
        const last =
          (kind === 'box' && goal === 'boxes' && run.level.boxes.length - run.boxCount === 1) ||
          (ice && goal === 'ice' && run.ice.size === 1) ||
          (kind === 'fish' && run.level.fish.length - run.fishCount === 1);
        if (!partner && !last) return;
        const { shape, oval, rect } = brush(c);
        c.save();
        c.translate(x, y);
        c.scale(w / 54, w / 54);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        if (partner) {
          if (run.selected === i) oval(0, 0, 24, 24, '#ffffff17', '#79ffff', 5);
          const u = motion ? (1 + Math.sin(clock * 0.004)) / 2 : 0.5;
          c.translate(19, -19);
          c.scale(0.57 + u * 0.15, 0.57 + u * 0.15);
          shape([0, -10, 3, -3, 10, 0, 3, 3, 0, 10, -3, 3, -10, 0, -3, -3], '#fff69a', '#6d3914', 1.7);
        } else if (t < 0) {
          if (goal !== 'damage') lastGoal = i;
          rect(-25, -25, 50, 50, 9, '', '#fffcbb', 2.8);
        }
        c.restore();
        return;
      }
      if (kind) icon(c, kind, x, y, w);
      if (run.selected === i) brush(c).rect(x - 24, y - 24, 48, 48, 12, '#fffacd40', '#fff479', 5);
      if (run.ice.has(i) || (t >= 0 && t < CLEAR.drop && run.cracked.includes(i))) icon(c, 'ice', x, y, w);
    },
    effects(c, t) {
      if (run.used >= 0 && t < 390) {
        const x = cx(run.used),
          y = cy(run.used),
          u = t / 390;
        c.save();
        c.globalAlpha = 1 - u;
        if (run.action === 'rabbit') {
          const w = 30 + 136 * Math.sin(u * Math.PI * 0.5);
          brush(c).rect(x - w / 2, y - w / 2, w, w, 19, '#ffb62566', '#ffe783', 6);
        } else {
          const { shape } = brush(c);
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8 + u * 0.5,
              r = 24 + u * 160;
            c.save();
            c.translate(x + r * Math.cos(a), y + r * Math.sin(a));
            shape([0, -12, 3, -3, 9, 0, 3, 3, 0, 12, -3, 3, -9, 0, -3, -3], '#ffef88', '#9866d3', 2);
            c.restore();
          }
        }
        c.restore();
      }
      const age = (t - CLEAR.drop) / 315;
      if (age < 0 || age > 1) return;
      c.save();
      const { rect } = brush(c);
      for (const i of run.opened.concat(run.cracked)) {
        for (let j = 0; j < 9; j++) {
          const a = j * 2.4 + i,
            r = 12 + age * (28 + j * 2);
          c.save();
          c.translate(cx(i) + Math.cos(a) * r, cy(i) + Math.sin(a) * r + 26 * age * age);
          c.rotate(a + age * 6);
          c.globalAlpha = 1 - age;
          rect(-5, -4, 10, 8, 2, run.cracked.includes(i) ? '#5eeaff' : '#ef962b', cream, 1.5);
          c.restore();
        }
      }
      for (const i of run.caught)
        icon(c, 'fish', cx(i), cy(i) + (cy(72 + col(i)) - cy(i)) * age ** 1.7, CELL * 0.95);
      c.restore();
    },
    hud(c, g, state) {
      c.save();
      const { rect, text } = brush(c);
      const { s, won, over, attack, now } = state;
      const k = run.index,
        done = s.max - s.hp,
        y = rowY(g);
      const elapsed = attack ? now - attack.t : -1;
      if (lastGoal >= 0 && !attack && !won && !over && run.selected < 0) {
        // One pointer, on the task object only. It never chooses a move for the player.
        const wave = motion ? Math.sin(now * 0.0036) : 0;
        c.save();
        c.translate(g.boardLeft + cx(lastGoal) * g.gridScale, g.grid + (cy(lastGoal) - TOP) * g.gridScale);
        c.scale(g.gridScale, g.gridScale);
        const { shape } = brush(c);
        c.lineJoin = 'round';
        rect(-28, -28, 56, 56, 9, '', '#673422', 3.5);
        rect(-27, -27, 54, 54, 8, '', '#fff46e', 4.5 + wave);
        if (lastGoal < 9) c.rotate(Math.PI);
        c.translate(0, -26 + wave * 2);
        const arrow = [-13, -7, 0, 5, 13, -7, 10, -12, 0, -7, -10, -12];
        shape(arrow, '#ff4c2e', '#632722', 6);
        shape(arrow, '#fa3f24', '#fffbe3', 3);
        c.restore();
      }
      rect(276, g.hud + 4, 103, 38, 18, s.moves > 2 ? '#376a53' : '#ac422b', '#ffe088', 2.5);
      text('剩 ' + s.moves + ' 步', 328, g.hud + 24, 18, cream);
      rect(8, g.grid + 380, 374, g.foot - (g.grid + 380), 18, '#fff2ce', '#be7438', 2);
      const first = run.level.goal !== 'damage';
      if (first || run.level.bonus) icon(c, marks[k], 29, y, 29);
      const fishCount = run.fishCount - (attack && elapsed < 490 ? run.caught.length : 0);
      const progress = run.level.bonus
        ? '鱼 ' + fishCount + '/' + run.level.fish.length
        : names[k] + ' ' + done + '/' + s.max;
      text(progress, k === 3 ? 66 : 83, y, 14.5, '#963e20');
      const hint = run.shuffled ? '没有相邻组合，已自动补出一组' : tips[k];
      const owl = s.b.some((id) => piece(id) === 'owl');
      const rabbit = s.b.some((id) => piece(id) === 'rabbit');
      const bonus = run.bonus && (!attack || attack.hits.every((h) => h.done));
      const action = bonus
        ? '鱼干集齐，追加 ' + run.bonus + ' 点伤害！'
        : run.selected >= 0
          ? '点一只猫清同色，再点猫头鹰取消'
          : owl && rabbit
            ? '猫头鹰清同色 · 兔子炸九格'
            : owl
              ? '点猫头鹰，再点一种猫全消'
              : rabbit
                ? '点兔子，炸开周围九格'
                : '';
      text(hint, 248, y - (action ? 9 : 0), 13.2, '#53402d');
      if (action) text(action, 248, y + 9, 13, bonus ? '#b54120' : '#703c87');
      const by = g.foot - 24;
      for (const [j, label] of ['上一关', '重新挑战', '下一关'].entries()) {
        const x = 74 + 121 * j;
        rect(
          x - 54,
          by - 18,
          108,
          36,
          15,
          j === 1 ? '#a75a32' : '#39745a',
          j === 1 ? '#f9bd63' : '#93b57c',
          1.8
        );
        text(label, x, by + 1, 16, cream);
      }
      if (attack && run.caught.length) {
        const flight = Math.min(450, attack.delay + attack.hits[attack.hits.length - 1].t - 490);
        const p = Math.max(0, Math.min(1, (elapsed - 490) / Math.max(120, flight)));
        if (elapsed >= 490 && p < 1)
          for (const i of run.caught) {
            const xx = g.boardLeft + cx(i) * g.gridScale,
              yy = g.grid + 351;
            icon(c, 'fish', xx + (29 - xx) * p, yy + (y - yy) * p - 95 * Math.sin(Math.PI * p), 38 - 12 * p);
          }
      }
      if (won || over) {
        const mid = g.grid + 185;
        rect(-g.margin, 0, g.span, g.height, 0, '#30221765');
        rect(35, mid - 95, 320, 190, 26, '#fff1cb', '#ac5c26', 3);
        rect(41, mid - 89, 308, 178, 22, '', '#eec580', 2);
        text(
          won ? (k === 4 ? '挑战成功！' : '庭院守住啦') : '还差一点',
          195,
          mid - 52,
          28,
          won ? '#296248' : '#a33f25'
        );
        text(names[k] + '  ' + done + ' / ' + s.max + '     剩余 ' + s.moves + ' 步', 195, mid - 10, 18);
        for (const j of [0, 1]) {
          const x = 126 + 138 * j;
          rect(x - 60, mid + 22, 120, 45, 19, j ? '#336b4f' : '#a15b30', '#f3bd6a');
          text(j ? (k === 4 ? '回到首关' : '下一关') : '再试一次', x, mid + 45, 18, cream);
        }
      }
      c.restore();
    },
    reward(c, g, bonus, age) {
      if (age < 0 || age >= 650) return;
      const top = g.grid - 85 - Math.min(18, age / 14);
      const { rect, text } = brush(c);
      c.globalAlpha = Math.min(1, (650 - age) / 190);
      rect(145, top - 17, 100, 34, 17, '#944322', '#ffdc7e');
      icon(c, 'fish', 166, top, 27);
      text('+' + bonus, 210, top + 1, 23, cream);
    },
    navigate(g, u, v, won, lost) {
      if (!won && !lost && u >= 122 && u <= 260 && v >= g.hud && v < g.hud + 46) {
        focus = !focus;
        return;
      }
      if (won || lost) {
        if (v < g.grid + 207 || v > g.grid + 252) return;
        if (Math.abs(u - 126) <= 60) return run.index;
        if (Math.abs(u - 264) <= 60) return cycle(1);
      } else if (v >= g.foot - 44 && v <= g.foot - 4) {
        for (let j = 0; j < 3; j++) if (Math.abs(u - (74 + j * 121)) <= 54) return cycle(j - 1);
      }
    },
  };
}
