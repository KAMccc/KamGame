import { CLEAR, levels, tileScale } from './ClearFeedback';
import { CELL, LEFT, TOP, EDGE, cx, cy } from './Grid';
import { roundRect } from './Drawing';
import type { Attack } from './Session';

type Ctx = CanvasRenderingContext2D;
type Font = (size: number) => string;
const palette = [
  { ink: '#ad4920', light: '#ffac32' },
  { ink: '#236098', light: '#7addff' },
  { ink: '#267653', light: '#8ae378' },
  { ink: '#ab3867', light: '#ff94bd' },
];
const tau = 2 * Math.PI;

// Draw after the unselected tiles so the bottom and right edges can pop too.
export function drawSelection(
  c: Ctx,
  a: Attack,
  t: number,
  tile: (id: number, x: number, y: number, w: number, h: number) => void,
  mixed = false
) {
  const z = tileScale(t, a.k);
  const w = (CELL - 2) * z.x,
    h = (CELL - 2) * z.y;
  const rim = 1 - Math.max(0, (t - CLEAR.burst) / (CLEAR.drop - CLEAR.burst));
  for (const i of a.g) {
    const x = cx(i) - w / 2,
      y = cy(i) - h / 2;
    c.save();
    c.beginPath();
    roundRect(c, x, y, w, h, 13 * Math.min(z.x, z.y));
    c.clip();
    tile(mixed ? a.old[i] : a.cat, x, y, w, h);
    c.globalAlpha = rim;
    c.lineWidth = 5;
    c.strokeStyle = '#fff6ba';
    c.stroke();
    c.restore();
  }
}

function dot(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}

// Unit paths, rendered on both Canvas hosts without Path2D or extra textures.
function fleck(c: Ctx, cat: number, paw: boolean, star: boolean) {
  const { ink, light } = palette[cat];
  const cream = '#fff9d4';
  if (paw) {
    dot(c, 0, 0.35, 0.56, ink);
    dot(c, 0, 0.3, 0.45, cream);
    for (let i = -1; i <= 1; i++) dot(c, i * 0.56, -0.64 + Math.abs(i) * 0.22, 0.23, cream);
    return;
  }
  if (!star && cat === 2) {
    dot(c, 0, 0, 0.83, ink);
    dot(c, 0, -0.04, 0.68, light);
    dot(c, -0.22, -0.31, 0.25, cream);
    return;
  }
  c.beginPath();
  if (star || cat === 0) {
    const width = star ? 0.88 : 0.34;
    c.moveTo(0, -1.14);
    c.quadraticCurveTo(0.15, -0.16, width, 0);
    c.quadraticCurveTo(0.15, 0.16, 0, 1.14);
    c.quadraticCurveTo(-0.15, 0.16, -width, 0);
    c.quadraticCurveTo(-0.15, -0.16, 0, -1.14);
  } else if (cat === 1) {
    c.moveTo(0.16, -1);
    c.bezierCurveTo(-1.68, -0.64, -0.49, 1.92, 0.97, 0.32);
    c.bezierCurveTo(-0.04, 0.59, -0.48, -0.44, 0.16, -1);
  } else {
    c.moveTo(0, 0.9);
    c.bezierCurveTo(-1.96, -0.44, -0.46, -1.38, 0, -0.55);
    c.bezierCurveTo(0.46, -1.38, 1.96, -0.44, 0, 0.9);
  }
  c.closePath();
  c.lineWidth = 0.18;
  c.strokeStyle = star ? light : ink;
  c.stroke();
  c.fillStyle = star ? cream : light;
  c.fill();
}

// Choose a real cleared cell near the group centre, including L and U shapes.
export function countAnchor(group: number[]) {
  let x = 0,
    y = 0;
  for (const i of group) {
    x += cx(i);
    y += cy(i);
  }
  x /= group.length;
  y /= group.length;
  let best = Infinity,
    cell = group[0];
  for (const i of group) {
    const d = (cx(i) - x) ** 2 + (cy(i) - y) ** 2;
    if (d < best) {
      cell = i;
      best = d;
    }
  }
  return {
    x: Math.max(LEFT + 50, Math.min(LEFT + EDGE - 50, cx(cell))),
    y: Math.max(TOP + 48, cy(cell)),
  };
}

function count(c: Ctx, a: Attack, t: number, x: number, y: number, font: Font) {
  const u = (t - CLEAR.drop) / (CLEAR.end - CLEAR.drop);
  const size = levels[a.k].size;
  const scale =
    u < 0.24 ? 0.76 + 0.34 * Math.sin(((u / 0.24) * Math.PI) / 2) : 1 + 0.1 * Math.max(0, (0.5 - u) / 0.26);
  c.save();
  c.translate(x, y - 22 * (1 - (1 - u) ** 2));
  c.scale(scale, scale);
  c.globalAlpha = Math.min(1, (1 - u) / 0.33);
  c.lineJoin = c.lineCap = 'round';
  c.font = font(size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const digits = String(a.g.length);
  const ink = a.k === 4 ? '#914217' : palette[a.cat].ink;
  const fill = a.k === 4 ? '#ffdb4e' : '#fffbea';
  // Hand-drawn multiplication mark. The bundled font only needs ASCII digits.
  const mark = -size * (digits.length === 1 ? 0.34 : 0.64);
  const r = size * 0.135;
  c.beginPath();
  c.moveTo(mark - r, -r);
  c.lineTo(mark + r, r);
  c.moveTo(mark + r, -r);
  c.lineTo(mark - r, r);
  c.lineWidth = size * 0.24;
  c.strokeStyle = ink;
  c.stroke();
  c.lineWidth = size * 0.1;
  c.strokeStyle = fill;
  c.stroke();
  c.strokeStyle = ink;
  c.lineWidth = size * 0.16;
  c.strokeText(digits, size * 0.23, 0);
  c.fillStyle = fill;
  c.fillText(digits, size * 0.23, 0);
  c.restore();
}

export function drawBurst(c: Ctx, a: Attack, t: number, font: Font) {
  if (t < CLEAR.burst || t >= CLEAR.end) return;
  const level = levels[a.k],
    center = countAnchor(a.g);
  const u = (t - CLEAR.burst) / (CLEAR.end - CLEAR.burst);
  const travel = 1 - (1 - u) ** 3;
  c.save();
  c.lineJoin = 'round';
  if (a.k >= 3 && u < 0.65) {
    c.globalAlpha = 0.85 * (1 - u / 0.65);
    c.lineWidth = 3 * (1 - u) + 1;
    c.strokeStyle = a.k === 4 ? '#ffe170' : '#fffad1';
    c.beginPath();
    c.arc(center.x, center.y, 12 + travel * 42, 0, tau);
    c.stroke();
  }
  // Distribute a fixed budget across the entire group. No board RNG or timers.
  for (let j = 0; j < level.particles; j++) {
    const i = a.g[Math.floor((j * a.g.length) / level.particles)];
    const angle = j * 2.39996 + a.i * 0.71;
    const distance = CELL * 0.46 + level.reach * travel * (0.36 + (j % 5) * 0.09);
    const r = (j % 3 === 0 ? 9 : 6) * (1 - u * u) * Math.min(1, 0.45 + u * 4);
    c.save();
    c.globalAlpha = Math.min(1, (1 - u) * 2.1);
    c.translate(cx(i) + Math.cos(angle) * distance, cy(i) + Math.sin(angle) * distance - 14 * u);
    c.rotate(j % 2 ? angle + u : 0.5 * Math.sin(angle + u * 3));
    c.scale(r, r);
    if (a.cat === 3 && j % 6 === 2) {
      c.lineWidth = 0.15;
      c.strokeStyle = '#ffe2ef';
      c.beginPath();
      c.arc(0, 0, 0.8, 0, tau);
      c.stroke();
      dot(c, -0.32, -0.31, 0.19, '#fff9ed');
    } else fleck(c, a.cat, a.k >= 2 && j % 8 === 0, j % 2 === 1);
    c.restore();
  }
  c.restore();
  if (t >= CLEAR.drop) count(c, a, t, center.x, center.y, font);
}
