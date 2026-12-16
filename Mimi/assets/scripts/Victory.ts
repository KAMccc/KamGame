import type { Art } from './Art';
import type { GardenLayout } from './GardenLayout';
import { levels } from './Levels';
import type { LevelRun } from './Levels';
import type { createSession } from './Session';
import { roundRect } from './Drawing';

type Ctx = CanvasRenderingContext2D;
type State = ReturnType<typeof createSession>['state'];
type Font = (size: number) => string;

export type VictoryIcon = 'flower' | 'hit' | 'paw' | 'box' | 'ice' | 'fish';
export interface VictoryRow {
  icon: VictoryIcon;
  label: string;
  value: string;
}
export interface VictoryContent {
  title: string;
  heading: string;
  rows: [VictoryRow, VictoryRow];
  next: string;
  cat: number;
}
export interface VictoryRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface VictoryFrame {
  scale: number;
  x: number;
  y: number;
  centerY: number;
  buttons: { home: VictoryRect; next: VictoryRect };
}
export interface VictoryOptions {
  age: number;
  font: Font;
  pieces?: HTMLImageElement;
  reduced?: boolean;
}

export const VICTORY_READY_MS = 900;
const TAU = Math.PI * 2;
const WIN_W = 390;
// Extra height above the ribbon lets every cat pose show its whole body.
const CARD_SHIFT = 100;
const WIN_H = 510 + CARD_SHIFT;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
const easeOutBack = (v: number) => {
  const t = clamp(v) - 1;
  return 1 + 2.7 * t ** 3 + 1.7 * t ** 2;
};

const goalText: Record<string, string> = {
  boxes: '拆除纸箱',
  ice: '破冰',
  fish: '收集鱼干',
  damage: '累计伤害',
};
const goalIcon: Record<string, VictoryIcon> = {
  boxes: 'box',
  ice: 'ice',
  fish: 'fish',
  damage: 'hit',
};

// The same component feeds the free garden and the limited-move level preview.
// Keeping the copy here means the two modes cannot drift apart again.
export function victoryContent(state: State, run?: LevelRun): VictoryContent {
  const done = state.s.max - state.s.hp;
  if (run) {
    const goal = run.level.goal;
    return {
      title: '关卡胜利',
      heading: '第 ' + state.s.round + ' 关',
      rows: [
        { icon: goalIcon[goal], label: goalText[goal], value: done + ' / ' + state.s.max },
        { icon: 'paw', label: '剩余步数', value: state.s.moves + ' 步' },
      ],
      next: run.index === levels.length - 1 ? '再玩一次' : '下一关',
      cat: state.winnerCat,
    };
  }
  return {
    title: '胜利',
    heading: '第 ' + state.s.round + ' 波',
    rows: [
      { icon: 'flower', label: '桃花盛开', value: '10 / 10' },
      { icon: 'hit', label: '累计伤害', value: done + ' / ' + state.s.max },
    ],
    next: '下一波',
    cat: state.winnerCat,
  };
}

export function victoryFrame(g: GardenLayout): VictoryFrame {
  const scale = Math.max(0.01, Math.min(1, (g.foot - g.hud - 12) / WIN_H));
  const centerY = (g.hud + g.foot) / 2;
  const x = 195 - (WIN_W / 2) * scale;
  const y = centerY - (WIN_H / 2) * scale;
  const rect = (vx: number, vy: number, vw: number, vh: number): VictoryRect => ({
    x: x + vx * scale,
    y: y + vy * scale,
    w: vw * scale,
    h: vh * scale,
  });
  return {
    scale,
    x,
    y,
    centerY,
    buttons: {
      home: rect(55, 411 + CARD_SHIFT, 107, 51),
      next: rect(176, 411 + CARD_SHIFT, 159, 51),
    },
  };
}

// Button hit areas keep the visual size from the review sheet while respecting
// the 44px physical touch target on narrow phones.
export function victoryHit(g: GardenLayout, x: number, y: number): 'home' | 'next' | undefined {
  const frame = victoryFrame(g);
  const min = 44 / Math.max(0.01, g.u);
  for (const key of ['home', 'next'] as const) {
    const r = frame.buttons[key];
    const padY = Math.max(0, min - r.h) / 2;
    const padX = Math.max(0, min - r.w) / 2;
    if (x >= r.x - padX && x <= r.x + r.w + padX && y >= r.y - padY && y <= r.y + r.h + padY)
      return key;
  }
}

function fillRound(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient
) {
  c.beginPath();
  roundRect(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function strokeRound(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  width: number,
  dash?: number[]
) {
  c.save();
  if (dash && typeof c.setLineDash === 'function') c.setLineDash(dash);
  c.beginPath();
  roundRect(c, x, y, w, h, r);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

function label(
  c: Ctx,
  font: Font,
  value: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  align: CanvasTextAlign = 'center',
  thicken = 0
) {
  c.font = font(size);
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (thicken) {
    c.strokeStyle = fill;
    c.lineWidth = thicken;
    c.strokeText(value, x, y);
  }
  c.fillStyle = fill;
  c.fillText(value, x, y);
}

function tracked(
  c: Ctx,
  font: Font,
  value: string,
  x: number,
  y: number,
  size: number,
  spacing: number,
  fill: string,
  stroke: string,
  width: number
) {
  c.font = font(size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const chars = Array.from(value);
  const widths = chars.map((ch) => c.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let at = x - total / 2;
  for (let i = 0; i < chars.length; i++) {
    const mid = at + widths[i] / 2;
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.strokeText(chars[i], mid, y);
    c.fillStyle = fill;
    c.fillText(chars[i], mid, y);
    at += widths[i] + spacing;
  }
  return total;
}

function gardenStamp(
  c: Ctx,
  image: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  x: number,
  y: number,
  w: number,
  h: number
) {
  c.drawImage(image, sx * 2, sy * 2, sw * 2, sh * 2, x, y, w, h);
}

function rowIcon(
  c: Ctx,
  icon: VictoryIcon,
  x: number,
  y: number,
  size: number,
  A: Art,
  pieces?: HTMLImageElement
) {
  if (icon === 'flower') {
    gardenStamp(c, A.garden, 60, 486, 42, 42, x - size / 2, y - size / 2, size, size);
    return;
  }
  if (icon === 'paw') {
    c.save();
    c.beginPath();
    c.arc(x, y, size / 2, 0, TAU);
    c.clip();
    gardenStamp(c, A.garden, 122, 352, 42, 42, x - size / 2, y - size / 2, size, size);
    c.restore();
    return;
  }
  if (icon === 'hit') {
    c.save();
    c.translate(x, y);
    c.scale(size / 40, size / 40);
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(4, -18);
    c.lineTo(-14, 3);
    c.lineTo(-2, 2);
    c.lineTo(-5, 18);
    c.lineTo(15, -6);
    c.lineTo(2, -4);
    c.closePath();
    c.fillStyle = '#ffae23';
    c.fill();
    c.strokeStyle = '#9d431b';
    c.lineWidth = 3.5;
    c.stroke();
    c.beginPath();
    c.moveTo(1, -11);
    c.lineTo(-8, 0);
    c.lineTo(0, -1);
    c.lineTo(-1, 9);
    c.lineTo(10, -4);
    c.lineTo(0, -2);
    c.closePath();
    c.fillStyle = '#fff489';
    c.fill();
    c.restore();
    return;
  }
  if (!pieces) return;
  const frame = icon === 'box' ? 0 : icon === 'ice' ? 1 : 2;
  c.save();
  c.imageSmoothingQuality = 'high';
  c.drawImage(
    pieces,
    (frame % 3) * 160,
    Math.floor(frame / 3) * 160,
    160,
    160,
    x - size * 0.68,
    y - size * 0.68,
    size * 1.36,
    size * 1.36
  );
  c.restore();
}

function heroSource(A: Art, cat: number) {
  // The crops include the faint whisker/edge pixels so no pose is cut off.
  if (cat === 0) return { image: A.ginger, sx: 47, sy: 102, sw: 428, sh: 333 };
  if (cat === 1) return { image: A.atlas, sx: 557, sy: 89, sw: 384, sh: 372 };
  if (cat === 2) return { image: A.poses2, sx: 560, sy: 7, sw: 388, sh: 459 };
  return { image: A.hug, sx: 71, sy: 83, sw: 370, sh: 401 };
}

function hero(c: Ctx, A: Art, cat: number) {
  const source = heroSource(A, cat);
  const scale = Math.min(300 / source.sw, 228 / source.sh);
  const w = source.sw * scale,
    h = source.sh * scale;
  c.imageSmoothingQuality = 'high';
  c.drawImage(source.image, source.sx, source.sy, source.sw, source.sh, 195 - w / 2, 240 - h, w, h);
}

function leaf(c: Ctx, x: number, y: number, len: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.45, -len * 0.34, len, 0);
  c.quadraticCurveTo(len * 0.45, len * 0.34, 0, 0);
  c.closePath();
  c.fillStyle = '#83b548';
  c.fill();
  c.strokeStyle = '#527529';
  c.lineWidth = 1.1;
  c.stroke();
  c.restore();
}

function ribbonTails(c: Ctx) {
  for (const mirror of [false, true]) {
    c.save();
    if (mirror) {
      c.translate(WIN_W, 0);
      c.scale(-1, 1);
    }
    c.beginPath();
    c.moveTo(68, 179);
    c.quadraticCurveTo(37, 185, 10, 171);
    c.lineTo(23, 199);
    c.lineTo(9, 222);
    c.quadraticCurveTo(39, 236, 83, 224);
    c.lineTo(89, 199);
    c.closePath();
    c.fillStyle = '#d63f27';
    c.fill();
    c.strokeStyle = '#953915';
    c.lineWidth = 2.8;
    c.lineJoin = 'round';
    c.stroke();
    c.beginPath();
    c.moveTo(14, 177);
    c.quadraticCurveTo(35, 183, 54, 187);
    c.strokeStyle = '#ffa448';
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
}

function ribbonBand(c: Ctx) {
  c.beginPath();
  c.moveTo(42, 167);
  c.quadraticCurveTo(195, 130, 348, 167);
  c.lineTo(337, 224);
  c.quadraticCurveTo(195, 194, 53, 224);
  c.closePath();
  const velvet = c.createLinearGradient(0, 130, 0, 228);
  velvet.addColorStop(0, '#ffb64a');
  velvet.addColorStop(0.16, '#ff8353');
  velvet.addColorStop(0.68, '#e74629');
  velvet.addColorStop(1, '#bc261a');
  c.fillStyle = velvet;
  c.fill();
  c.lineJoin = 'round';
  c.strokeStyle = '#94371b';
  c.lineWidth = 9;
  c.stroke();
  const hem = c.createLinearGradient(0, 130, 0, 230);
  hem.addColorStop(0, '#fffdd7');
  hem.addColorStop(0.6, '#ffbd3d');
  hem.addColorStop(1, '#ffe998');
  c.strokeStyle = hem;
  c.lineWidth = 5;
  c.stroke();
  c.save();
  if (typeof c.setLineDash === 'function') c.setLineDash([4, 4]);
  c.strokeStyle = '#ffd283';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(54, 173);
  c.quadraticCurveTo(195, 140, 336, 173);
  c.stroke();
  c.beginPath();
  c.moveTo(63, 216);
  c.quadraticCurveTo(195, 189, 327, 216);
  c.stroke();
  c.restore();
}

function ribbonFlowers(c: Ctx, A: Art, amount: number) {
  if (amount <= 0) return;
  const flowers: [number, number, number, number][] = [
    [43, 191, 24, 20],
    [68, 224, 29, 67],
    [105, 216, 25, 18],
    [86, 206, 33, -15],
    [56, 205, 40, 25],
  ];
  for (const mirror of [false, true]) {
    const side = mirror ? -1 : 1;
    c.save();
    c.globalAlpha *= clamp(amount);
    if (mirror) {
      c.translate(WIN_W, 0);
      c.scale(-1, 1);
    }
    for (const [x, y, len, angle] of [
      [38, 211, 30, 0.42],
      [66, 236, 31, 1.08],
      [89, 226, 26, 0.32],
      [51, 197, 22, -0.14],
    ] as const) {
      leaf(c, x, y, len, angle * side);
    }
    for (const [x, y, size, angle] of flowers) {
      const pop = 0.62 + 0.38 * easeOutBack(amount);
      c.save();
      c.translate(x, y);
      c.rotate(((angle * side * Math.PI) / 180) * 0.5 + amount * 0.02 * side);
      c.scale(pop, pop);
      gardenStamp(c, A.garden, 60, 486, 42, 42, -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.restore();
  }
}

function stars(c: Ctx, x: number, y: number, r: number, rotation: number, alpha: number) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(rotation);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      rr = i % 2 ? r * 0.28 : r;
    if (i) c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
    else c.moveTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = '#fffcb3';
  c.fill();
  c.restore();
}

function petal(c: Ctx, x: number, y: number, w: number, h: number, rotation: number, alpha: number) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(rotation);
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.quadraticCurveTo(0, -h * 0.68, w / 2, 0);
  c.quadraticCurveTo(0, h * 0.68, -w / 2, 0);
  c.closePath();
  c.fillStyle = '#ff9d8b';
  c.fill();
  c.strokeStyle = '#e97769';
  c.lineWidth = 0.7;
  c.stroke();
  c.restore();
}

function arrowBack(c: Ctx, x: number, y: number, color: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = 2.8;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-6, -6);
  c.lineTo(-12, 0);
  c.lineTo(-6, 6);
  c.moveTo(-11, 0);
  c.lineTo(2, 0);
  c.quadraticCurveTo(10, 0, 10, 7);
  c.quadraticCurveTo(10, 10, 6, 10);
  c.stroke();
  c.restore();
}

function chevron(c: Ctx, x: number, y: number, color: string) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = 3.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(-6, -7);
  c.lineTo(2, 0);
  c.lineTo(-6, 7);
  c.stroke();
  c.restore();
}

function actionButton(
  c: Ctx,
  font: Font,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  green: boolean
) {
  fillRound(c, x + 1, y + 8, w, h, 32, green ? '#714021' : '#813c1e');
  fillRound(c, x, y + 4, w, h, 32, green ? '#286341' : '#ac6026');
  const face = c.createLinearGradient(0, y, 0, y + h);
  if (green) {
    face.addColorStop(0, '#95d65e');
    face.addColorStop(0.37, '#54af5b');
    face.addColorStop(0.85, '#268554');
  } else {
    face.addColorStop(0, '#fffadf');
    face.addColorStop(1, '#ffcf7b');
  }
  c.beginPath();
  roundRect(c, x, y, w, h, 32);
  c.fillStyle = face;
  c.fill();
  c.strokeStyle = green ? '#714021' : '#914520';
  c.lineWidth = 2.4;
  c.stroke();
  strokeRound(c, x + 4, y + 4, w - 8, h - 12, 27, green ? '#fff9b7' : '#fff7be', 1.4);
  const color = green ? '#fffde4' : '#763f1f';
  const size = green ? (Array.from(value).length > 3 ? 22 : 24) : 22;
  c.font = font(size);
  const textWidth = c.measureText(value).width;
  const iconWidth = green ? 15 : 19;
  const total = iconWidth + 7 + textWidth;
  const start = x + (w - total) / 2;
  const mid = y + h / 2 - 1;
  if (green) {
    label(c, font, value, start, mid, size, color, 'left');
    chevron(c, start + textWidth + 7 + 7, mid, color);
  } else {
    arrowBack(c, start + 9, mid, color);
    label(c, font, value, start + iconWidth + 7, mid, size, color, 'left');
  }
}

export function drawVictory(c: Ctx, g: GardenLayout, A: Art, content: VictoryContent, opts: VictoryOptions) {
  const reduced = !!opts.reduced;
  const age = Math.max(0, opts.age);
  if (!reduced && age < 200) return;
  const frame = victoryFrame(g);
  const dim = reduced ? 1 : ease(clamp((age - 200) / 280));
  const heroT = reduced ? 1 : clamp((age - 200) / 300);
  const glowT = reduced ? 1 : clamp((age - 470) / 300);
  const cardT = reduced ? 1 : clamp((age - 500) / 240);
  const ribbonT = reduced ? 1 : clamp((age - 520) / 260);
  const titleT = reduced ? 1 : clamp((age - 590) / 210);
  const uiT = reduced ? 1 : clamp((age - 800) / 100);
  const decorT = reduced ? 1 : clamp((age - 560) / 260);

  if (dim > 0) {
    c.save();
    const shade = c.createRadialGradient(195, frame.centerY, 20, 195, frame.centerY, Math.max(g.span, g.height) * 0.76);
    shade.addColorStop(0, 'rgba(73,39,32,' + (0.6 * dim).toFixed(3) + ')');
    shade.addColorStop(0.66, 'rgba(33,19,33,' + (0.8 * dim).toFixed(3) + ')');
    shade.addColorStop(1, 'rgba(23,15,26,' + (0.92 * dim).toFixed(3) + ')');
    c.fillStyle = shade;
    if (g.viewLeft != null && g.viewTop != null && g.viewRight != null && g.viewBottom != null)
      c.fillRect(g.viewLeft, g.viewTop, g.viewRight - g.viewLeft, g.viewBottom - g.viewTop);
    else c.fillRect(-g.margin, 0, g.span, g.height);
    c.restore();
  }

  c.save();
  c.translate(frame.x, frame.y);
  c.scale(frame.scale, frame.scale);

  // Rays sit behind the characters and fade out before the window edge.
  if (glowT > 0) {
    c.save();
    c.translate(195, 188);
    if (!reduced) c.rotate(age * 0.000025);
    const rays = c.createRadialGradient(0, 0, 12, 0, 0, 370);
    rays.addColorStop(0, 'rgba(255,212,122,' + (0.46 * glowT).toFixed(3) + ')');
    rays.addColorStop(0.58, 'rgba(255,212,122,' + (0.14 * glowT).toFixed(3) + ')');
    rays.addColorStop(1, 'rgba(255,212,122,0)');
    c.fillStyle = rays;
    for (let i = 0; i < 24; i += 2) {
      const a0 = (i * Math.PI) / 12,
        a1 = ((i + 1) * Math.PI) / 12;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a0) * 370, Math.sin(a0) * 370);
      c.lineTo(Math.cos(a1) * 370, Math.sin(a1) * 370);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  if (heroT > 0) {
    const pop = reduced ? 1 : 0.65 + 0.35 * easeOutBack(heroT);
    c.save();
    c.globalAlpha *= clamp(heroT);
    c.translate(195, 250);
    c.scale(pop, pop);
    c.translate(-195, -250);

    const glow = c.createRadialGradient(195, 142, 76, 195, 142, 238);
    glow.addColorStop(0, 'rgba(255,212,122,0.42)');
    glow.addColorStop(0.62, 'rgba(255,191,64,0.18)');
    glow.addColorStop(1, 'rgba(255,191,64,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(195, 142, 238, 0, TAU);
    c.fill();

    c.save();
    c.beginPath();
    c.arc(195, 142, 127, 0, TAU);
    c.clip();
    c.drawImage(A.garden, 136, 10, 508, 508, 68, 15, 254, 254);
    const inner = c.createRadialGradient(195, 112, 26, 195, 142, 142);
    inner.addColorStop(0, 'rgba(255,255,229,0.80)');
    inner.addColorStop(0.55, 'rgba(255,252,205,0.38)');
    inner.addColorStop(1, 'rgba(255,218,123,0.52)');
    c.fillStyle = inner;
    c.fillRect(68, 15, 254, 254);
    c.restore();
    for (const [radius, color, width] of [
      [128.5, '#fff3b4', 3],
      [131.7, '#e19a3d', 3],
      [134.2, '#854329', 2.2],
      [136.2, '#ffdd89', 2.2],
    ] as const) {
      c.beginPath();
      c.arc(195, 142, radius, 0, TAU);
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
    hero(c, A, content.cat);
    c.restore();
  }

  const slide = cardT > 0 ? (1 - ease(cardT)) * 16 : 0;
  if (cardT > 0) {
    c.save();
    c.globalAlpha *= clamp(cardT);
    c.translate(0, CARD_SHIFT + slide);

    fillRound(c, 28, 192, 334, 311, 34, 'rgba(39,18,6,0.12)');
    fillRound(c, 30, 185, 330, 310, 33, '#88441f');
    fillRound(c, 31, 182, 328, 309, 32, '#d98936');
    const paper = c.createLinearGradient(0, 181, 0, 488);
    paper.addColorStop(0, '#fffdf0');
    paper.addColorStop(0.72, '#fff2cc');
    paper.addColorStop(1, '#ffdda1');
    fillRound(c, 32, 181, 326, 307, 32, paper);
    strokeRound(c, 34, 183, 322, 303, 30, '#fff9d7', 2.1);
    strokeRound(c, 35, 184, 320, 301, 29, '#edb76b', 1.4);
    strokeRound(c, 42, 191, 306, 287, 24, 'rgba(223,157,84,0.52)', 1.2, [4, 4]);
    strokeRound(c, 33, 182, 324, 305, 31, '#fff8ce', 0.8);

    if (ribbonT > 0) {
      const rx = reduced ? 1 : 0.2 + 0.8 * ease(ribbonT);
      c.save();
      c.translate(195, 0);
      c.scale(rx, 1);
      c.translate(-195, 0);
      ribbonTails(c);
      ribbonBand(c);
      c.restore();
      ribbonFlowers(c, A, ribbonT);
    }
    if (titleT > 0) {
      c.save();
      c.globalAlpha *= clamp(titleT);
      const titleSize = Array.from(content.title).length <= 2 ? 46 : 36;
      tracked(
        c,
        opts.font,
        content.title,
        195,
        194,
        titleSize,
        titleSize <= 2 ? 13 : 5,
        '#fffbd7',
        '#ab3619',
        titleSize <= 2 ? 4.6 : 4.1
      );
      c.restore();
    }
    c.restore();
  }

  if (uiT > 0) {
    c.save();
    c.globalAlpha *= clamp(uiT);
    c.translate(0, CARD_SHIFT + (1 - ease(uiT)) * 9);
    const headingWidth = (() => {
      c.font = opts.font(22);
      return c.measureText(content.heading).width;
    })();
    label(c, opts.font, content.heading, 195, 253, 22, '#84411e', 'center', 0.5);
    for (const side of [-1, 1]) {
      const inner = 195 + side * (headingWidth / 2 + 11);
      const outer = inner + side * 34;
      c.beginPath();
      c.moveTo(inner, 254);
      c.lineTo(outer, 254);
      c.strokeStyle = '#d78a36';
      c.lineWidth = 1.5;
      c.stroke();
      c.save();
      c.translate(outer + side * 5, 254);
      c.rotate(Math.PI / 4);
      c.fillStyle = '#ffc75e';
      c.strokeStyle = '#b06a2b';
      c.lineWidth = 1;
      c.fillRect(-4, -4, 8, 8);
      c.strokeRect(-4, -4, 8, 8);
      c.restore();
      c.beginPath();
      c.moveTo(inner - side * 7, 254);
      c.lineTo(inner, 254);
      c.strokeStyle = '#e5ad67';
      c.lineWidth = 1;
      c.stroke();
    }

    fillRound(c, 59, 281, 272, 104, 21, 'rgba(255,225,167,0.72)');
    strokeRound(c, 59, 281, 272, 104, 21, '#efbd7a', 1.2);
    strokeRound(c, 60, 282, 270, 102, 20, '#fffefa', 0.8);
    c.beginPath();
    c.moveTo(77, 333);
    c.lineTo(313, 333);
    c.save();
    if (typeof c.setLineDash === 'function') c.setLineDash([4, 4]);
    c.strokeStyle = '#dda966';
    c.lineWidth = 1;
    c.stroke();
    c.restore();

    for (let i = 0; i < content.rows.length; i++) {
      const row = content.rows[i],
        y = i === 0 ? 310 : 357;
      rowIcon(c, row.icon, 94, y, 34, A, opts.pieces);
      label(c, opts.font, row.label, 119, y, 20, '#7b4021', 'left', 0.5);
      label(c, opts.font, row.value, 314, y, 21, '#236947', 'right', 0.8);
    }

    actionButton(c, opts.font, 55, 411, 107, 51, '返回', false);
    actionButton(c, opts.font, 176, 411, 159, 51, content.next, true);
    c.restore();
  }

  if (decorT > 0) {
    c.save();
    c.translate(0, CARD_SHIFT);
    const starList: [number, number, number][] = [
      [61, 99, 16],
      [96, 24, 11],
      [318, 84, 17],
      [347, 135, 10],
      [36, 139, 8],
      [280, 45, 9],
      [295, 115, 11],
      [120, 92, 12],
      [88, 137, 7],
      [285, 138, 7],
      [104, 182, 10],
      [286, 182, 10],
      [92, 188, 5],
      [298, 188, 5],
      [13, 267, 8],
      [369, 345, 9],
      [26, 455, 8],
      [358, 460, 11],
    ];
    for (let i = 0; i < starList.length; i++) {
      const [x, y, r] = starList[i];
      const twinkle = reduced ? 1 : 0.66 + 0.34 * Math.sin(age * 0.0035 + i * 1.7);
      stars(c, x, y, r, reduced ? 0 : age * 0.00004 + i, decorT * twinkle);
    }
    const petals: [number, number, number, number][] = [
      [30, 56, -32, 12],
      [75, 8, 62, 8],
      [317, 26, 35, 13],
      [366, 98, 75, 9],
      [17, 326, 15, 13],
      [376, 261, -53, 14],
      [13, 414, -65, 8],
      [373, 419, 3, 13],
      [298, 513, 50, 10],
      [77, 505, 38, 10],
    ];
    for (let i = 0; i < petals.length; i++) {
      const [x, y, angle, w] = petals[i];
      const bob = reduced ? 0 : Math.sin(age * 0.0016 + i * 2.1) * 8;
      const absAngle = reduced ? (angle * Math.PI) / 180 : ((angle + age * 0.008 * (i % 2 ? 1 : -1)) * Math.PI) / 180;
      petal(c, x, y + bob, w, w * 1.45, absAngle, decorT * 0.9);
    }
    c.restore();
  }

  c.restore();
}
