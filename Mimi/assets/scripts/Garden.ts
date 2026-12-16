import type { GardenLayout } from './GardenLayout';
import type { createSession } from './Session';
import { roundRect } from './Drawing';

type State = ReturnType<typeof createSession>['state'];
type Ctx = CanvasRenderingContext2D;
type Surface = (w: number, h: number) => HTMLCanvasElement;
export interface GardenPanels {
  show(sheet: HTMLCanvasElement, g: GardenLayout, revision: number): void;
  hide(): void;
}
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function gardenView(
  c: Ctx,
  sheet: HTMLImageElement,
  state: State,
  surface: Surface,
  font: (n: number) => string,
  panels?: GardenPanels
) {
  const stamp = (
    ctx: Ctx,
    sx: number,
    sy: number,
    w: number,
    h: number,
    x: number,
    y: number,
    dw = w,
    dh = h
  ) => ctx.drawImage(sheet, sx * 2, sy * 2, w * 2, h * 2, x, y, dw, dh);
  const cache = surface(780, 360);
  const hud = cache.getContext('2d')!;
  let last = '',
    revision = 0;
  function label(
    ctx: Ctx,
    text: string,
    x: number,
    y: number,
    size: number,
    outline = '#20533d'
  ) {
    ctx.font = font(size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = outline;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fffde4';
    ctx.fillText(text, x, y);
  }
  // Repaint only when text, sound or selection changes. Native HUD and browser
  // fallback use exactly the same two texture regions.
  function updatePanels(challenge: boolean) {
    const key = [state.s.round, state.sound, state.tool, ...state.stock].join(',');
    if (last === key) return;
    last = key;
    revision++;
    hud.setTransform(2, 0, 0, 2, 0, 0);
    hud.clearRect(0, 0, 390, 180);
    stamp(hud, 0, 346, 267, 54, 0, 0);
    const wave = String(state.s.round);
    label(hud, '第 ' + wave + (challenge ? ' 关' : ' 波'), 207, 28, wave.length < 3 ? 20 : 16, '#27583f');
    if (!state.sound) {
      hud.beginPath();
      hud.moveTo(76, 12);
      hud.lineTo(100, 37);
      hud.lineWidth = 6;
      hud.strokeStyle = '#fff1c9';
      hud.stroke();
      hud.lineWidth = 3.5;
      hud.strokeStyle = '#ac4232';
      hud.stroke();
    }
    stamp(hud, 0, 662, 390, 116, 0, 64);
    for (let j = 0; j < 4; j++) {
      const x = 54 + 94 * j;
      if (state.tool === j || !state.stock[j]) {
        hud.beginPath();
        roundRect(hud, x - 40, 80, 80, 84, 24);
        hud.fillStyle = state.stock[j] ? '#ffce4226' : '#6246347a';
        hud.fill();
        hud.strokeStyle = state.stock[j] ? '#ff9700' : '#69441c4a';
        hud.lineWidth = 3;
        hud.stroke();
        if (state.tool === j) {
          hud.strokeStyle = '#fff6a7';
          hud.lineWidth = 2;
          hud.stroke();
        }
      }
      label(hud, String(state.stock[j]), x + 31, 88, 14);
    }
  }
  function backdrop(g: GardenLayout) {
    if (g.maple) {
      const vw = (g.viewRight ?? g.span) - (g.viewLeft ?? -g.margin);
      const vh = (g.viewBottom ?? g.height) - (g.viewTop ?? 0);
      const left = g.viewLeft ?? -g.margin;
      const top = g.viewTop ?? 0;
      // Full-bleed lower background: warm cream gradient behind the board.
      const cream = c.createLinearGradient(0, 330, 0, 844);
      cream.addColorStop(0, '#ffdd9a');
      cream.addColorStop(0.55, '#ffefc8');
      cream.addColorStop(1, '#fff0ca');
      c.fillStyle = cream;
      c.fillRect(left, top, vw, vh);
      // Approved garden stage (top 330px of the existing courtyard sheet, no baked HUD).
      const scale = Math.max(vw / 390, (330 - top) / 330);
      const dw = 390 * scale,
        dh = 330 * scale;
      c.save();
      c.imageSmoothingQuality = 'high';
      c.drawImage(sheet, 0, 0, 780, 660, 195 - dw / 2, top, dw, dh);
      c.restore();
      // Board frame (the cells themselves are painted by the shared grid renderer).
      const x = 10,
        y = 329,
        s = 370;
      c.save();
      c.shadowColor = 'rgba(120,67,21,.34)';
      c.shadowBlur = 8;
      c.shadowOffsetY = 6;
      c.beginPath();
      roundRect(c, x - 5, y - 5, s + 10, s + 10, 18);
      c.fillStyle = '#ffeca5';
      c.fill();
      c.restore();
      c.beginPath();
      roundRect(c, x - 5, y - 5, s + 10, s + 10, 18);
      c.fillStyle = '#ffeca5';
      c.fill();
      c.beginPath();
      roundRect(c, x - 3, y - 3, s + 6, s + 6, 16);
      c.fillStyle = '#8f4d24';
      c.fill();
      c.beginPath();
      roundRect(c, x - 1, y - 1, s + 2, s + 2, 15);
      c.fillStyle = '#874224';
      c.fill();
      return;
    }
    const width = g.span,
      left = -g.margin;
    c.fillStyle = '#ffdf9b';
    c.fillRect(left, 0, width, g.height);
    stamp(c, 0, 0, 390, 336, left, 0, width, g.grid + 18);
    const y = g.tools - 26 * g.footScale;
    stamp(
      c,
      0,
      778,
      390,
      20,
      left,
      y + 122 * g.footScale,
      width,
      Math.max(1, g.height - y - 122 * g.footScale)
    );
    c.fillStyle = '#ffeab7';
    c.fillRect(left, g.grid + 377, width, y + 2 - g.grid - 377);

    // Three nested borders, aligned with the native sprites and drop clip.
    for (const [pad, dy, color] of [
      [9, 5, '#954d27'],
      [9, 0, '#a26032'],
      [7.5, 0, '#ffecae'],
      [5, 0, '#db9552'],
      [3, 0, '#8a4d32'],
    ] as const) {
      c.fillStyle = color;
      c.beginPath();
      roundRect(c, 10 - pad, g.grid - pad + dy, 370 + 2 * pad, 370 + 2 * pad, 12 + pad);
      c.fill();
    }
  }
  function controls(g: GardenLayout, native: boolean, challenge = false) {
    updatePanels(challenge);
    if (native && panels) panels.show(cache, g, revision);
    else {
      panels?.hide();
      c.drawImage(cache, 0, 0, 534, 108, 0, g.hud - 5, 267, 54);
      if (!challenge) c.drawImage(cache, 0, 112, 780, 248, 0, g.tools - 26 * g.footScale, 390, 124 * g.footScale);
    }
    const top = g.grid - 66;
    stamp(c, 0, 400, 390, 60, 0, top);
    const total = state.s.max;
    const score = total - state.s.hp;
    for (let i = 0; i < 10; i++) {
      const x = 21 + 27.6 * i,
        y = top + 31.5 - 5 * Math.cos((i - 0.6) * 0.55) + (i % 2 ? 1.75 : -1.75);
      const n = (score * 10) / total - i;
      const t = clamp((state.now - state.flowers[i]) / 285);
      const open = n >= 1;
      const size = open ? 42 * (0.57 + 0.43 * t + 0.28 * Math.sin(t * Math.PI)) : 42 * (1 + 0.13 * clamp(n));
      c.save();
      c.translate(x, y);
      c.rotate(open ? i * 0.56 : i % 2 ? 0.62 : 0);
      stamp(c, open ? 60 : 10, 486, 42, 42, -size / 2, -size / 2, size, size);
      c.restore();
    }
    label(c, score + ' / ' + total, 330, top + 34, 14);
  }
  return { backdrop, controls };
}
