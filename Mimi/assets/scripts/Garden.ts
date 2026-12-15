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
    outline = '#20533d',
    chinese = false
  ) {
    ctx.font = chinese ? font(size) : 'bold ' + size + 'px Arial,sans-serif';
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
    label(hud, '第 ' + wave + (challenge ? ' 关' : ' 波'), 207, 28, wave.length < 3 ? 20 : 16, '#27583f', true);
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
    if (state.won && !challenge) {
      const z = g.battleScale / 0.82;
      c.save();
      c.translate(284, g.ground);
      c.scale(z, z);
      stamp(c, 165, 469, 224, 180, -120, -180);
      c.restore();
      for (let j = 0; j < 19; j++) {
        const age = state.now - state.wonAt;
        const x = (43 * j + Math.sin(age / 550 + j) * 11 + 10) % 390;
        const y = g.hud + 45 + ((j * 71 + age * 0.032) % (g.ground - g.hud - 32));
        c.save();
        c.translate(x, y);
        c.rotate(j + age * 0.001);
        c.fillStyle = j % 2 ? '#ff9b8f' : '#ffc9ad';
        c.beginPath();
        roundRect(c, -3, -5, 6, 10, 3);
        c.fill();
        c.restore();
      }
    }
  }
  return { backdrop, controls };
}
