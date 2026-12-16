import type { Art } from './Art';
import { roundRect } from './Drawing';
import { LAUNCH_COPY } from './LaunchCopy';
import {
  insideRect,
  launchHit,
  launchPoint,
  type LaunchLayout,
  type LaunchRect,
} from './LaunchLayout';

type Ctx = CanvasRenderingContext2D;
type LaunchTarget = 'start' | 'rating' | 'close' | 'dim' | 'panel';

/** Runtime art keys for the standalone launch page (all in the art bundle). */
export const LAUNCH_IMAGE_NAMES = [
  'launch_board',
  'launch_title',
  'launch_four_cats',
  'launch_gold',
  'launch_button',
  'launch_button_down',
  'launch_cadpa8',
] as const;
export type LaunchImageName = (typeof LAUNCH_IMAGE_NAMES)[number];

export interface LaunchSnapshot {
  pressed: boolean;
  modal: boolean;
  closePressed: boolean;
  started: boolean;
  pointer: number | null;
  now: number;
}

export interface LaunchInspect extends LaunchSnapshot {
  copyApproved: boolean;
}

export interface LaunchOptions {
  onStart: () => void;
  fontFamily?: string;
  fontWeight?: string;
}

export interface LaunchApi {
  tick(dt: number): void;
  render(g: LaunchLayout): void;
  press(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null): void;
  aim(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null): void;
  release(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null): void;
  cancel(g?: LaunchLayout, pointerId?: number | null): void;
  action(name: string): void;
  reset(): void;
  snapshot(): LaunchSnapshot;
  inspect(): LaunchInspect;
}

const clampPointer = (id?: number | null) => (id === undefined || id === null ? -1 : id);

export function createLaunch(c: Ctx, A: Art, opts: LaunchOptions): LaunchApi {
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'normal';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;
  let pointer: number | null = null;
  let target: LaunchTarget | null = null;
  let pressed = false;
  let closePressed = false;
  let modal = false;
  let started = false;
  let now = 0;

  function clearPointer() {
    pointer = null;
    target = null;
    pressed = false;
    closePressed = false;
  }

  function press(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null) {
    if (started || pointer !== null) return;
    const pid = clampPointer(pointerId);
    const hit = launchHit(g, rawX, rawY, modal);
    if (modal) {
      if (hit === 'panel' || hit === 'close') {
        pointer = pid;
        target = hit;
        closePressed = hit === 'close';
      } else if (hit === 'dim') {
        pointer = pid;
        target = 'dim';
      }
      return;
    }
    pointer = pid;
    if (hit === 'start') {
      target = 'start';
      pressed = true;
    } else if (hit === 'rating') {
      target = 'rating';
    } else {
      target = null;
    }
  }

  function aim(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null) {
    if (pointer === null || clampPointer(pointerId) !== pointer) return;
    const p = launchPoint(g, rawX, rawY);
    if (target === 'start') pressed = insideRect(g.buttonHit, p.x, p.y);
    else if (target === 'close') closePressed = insideRect(g.modal.closeHit, p.x, p.y);
  }

  function release(rawX: number, rawY: number, g: LaunchLayout, pointerId?: number | null) {
    if (pointer === null || clampPointer(pointerId) !== pointer) return;
    const p = launchPoint(g, rawX, rawY);
    if (target === 'start') {
      const fire = insideRect(g.buttonHit, p.x, p.y);
      clearPointer();
      if (fire && !started) {
        started = true;
        opts.onStart();
      }
      return;
    }
    if (modal) {
      if (target === 'close' && insideRect(g.modal.closeHit, p.x, p.y)) modal = false;
      else if (target === 'dim' && insideRect(g.modal.dim, p.x, p.y) && !insideRect(g.modal.panel, p.x, p.y))
        modal = false;
    } else if (target === 'rating' && insideRect(g.ratingHit, p.x, p.y)) {
      modal = true;
    }
    clearPointer();
  }

  function cancel(_g?: LaunchLayout, pointerId?: number | null) {
    if (pointer === null) return;
    if (pointerId !== undefined && pointerId !== null && clampPointer(pointerId) !== pointer) return;
    clearPointer();
  }

  function action(name: string) {
    if (started) return;
    if (name === 'rating' || name === 'openRating') {
      clearPointer();
      modal = true;
    } else if (name === 'closeRating' || name === 'close') {
      clearPointer();
      modal = false;
    } else if (name === 'cancel') {
      clearPointer();
    }
  }

  function drawImageOr(name: keyof Art, r: LaunchRect, fallback?: () => void) {
    const image = A[name] as HTMLImageElement | undefined;
    if (image) {
      c.drawImage(image, r.x, r.y, r.w, r.h);
      return;
    }
    fallback?.();
  }

  function fallbackTitle(r: LaunchRect) {
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffd66f';
    c.strokeStyle = '#8a3d13';
    c.lineWidth = Math.max(4, r.w * 0.018);
    c.font = font(Math.max(28, r.h * 0.34));
    c.strokeText(LAUNCH_COPY.title, r.x + r.w / 2, r.y + r.h / 2);
    c.fillText(LAUNCH_COPY.title, r.x + r.w / 2, r.y + r.h / 2);
    c.restore();
  }

  function fallbackButton(r: LaunchRect) {
    c.save();
    c.shadowColor = '#5c2d1538';
    c.shadowBlur = 8;
    c.shadowOffsetY = 3;
    c.fillStyle = pressed ? '#eab04c' : '#f6c96e';
    c.strokeStyle = '#a86b2f';
    c.lineWidth = 2.4;
    c.beginPath();
    roundRect(c, r.x + r.w * 0.12, r.y + r.h * 0.24, r.w * 0.76, r.h * 0.52, r.h * 0.14);
    c.fill();
    c.stroke();
    c.shadowColor = 'transparent';
    c.fillStyle = '#6b2e12';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = font(Math.max(18, r.h * 0.3));
    c.fillText(LAUNCH_COPY.button, r.x + r.w / 2, r.y + r.h / 2 + 1);
    c.restore();
  }

  function fallbackRating(r: LaunchRect) {
    c.save();
    c.fillStyle = '#57a639';
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(1.5, r.w * 0.05);
    c.beginPath();
    roundRect(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, r.w * 0.12);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + Math.round(r.h * 0.42) + 'px Arial, sans-serif';
    c.fillText(LAUNCH_COPY.rating.badge, r.x + r.w / 2, r.y + r.h * 0.4);
    c.font = 'bold ' + Math.max(6, Math.round(r.h * 0.12)) + 'px Arial, sans-serif';
    c.fillText('适龄提示', r.x + r.w / 2, r.y + r.h * 0.78);
    c.restore();
  }

  function drawPanel(r: LaunchRect) {
    const panel = A.panel as HTMLImageElement | undefined;
    if (panel) {
      c.drawImage(panel, r.x, r.y, r.w, r.h);
      return;
    }
    c.save();
    c.shadowColor = '#3d24163d';
    c.shadowBlur = 12;
    c.shadowOffsetY = 4;
    c.fillStyle = '#fff7df';
    c.strokeStyle = '#dba45c';
    c.lineWidth = 2.6;
    c.beginPath();
    roundRect(c, r.x, r.y, r.w, r.h, 22);
    c.fill();
    c.stroke();
    c.shadowColor = 'transparent';
    c.strokeStyle = '#f0cb8f';
    c.lineWidth = 1.2;
    c.beginPath();
    roundRect(c, r.x + 7, r.y + 7, r.w - 14, r.h - 14, 17);
    c.stroke();
    c.restore();
  }

  function drawClose(r: LaunchRect) {
    c.save();
    c.fillStyle = closePressed ? '#8f4c2b' : '#a75a32';
    c.strokeStyle = '#f9bd63';
    c.lineWidth = 2;
    c.beginPath();
    roundRect(c, r.x, r.y, r.w, r.h, r.h / 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#fff8df';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = font(18);
    c.fillText(LAUNCH_COPY.rating.close, r.x + r.w / 2, r.y + r.h / 2 + 1);
    c.restore();
  }

  function drawAdvice(g: LaunchLayout) {
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#70432b';
    c.font = font(12);
    c.fillText(LAUNCH_COPY.advice.header, 195, g.adviceLineY[0]);
    c.fillStyle = '#6a422c';
    c.font = font(10.8);
    c.fillText(LAUNCH_COPY.advice.lines[0], 195, g.adviceLineY[1]);
    c.fillText(LAUNCH_COPY.advice.lines[1], 195, g.adviceLineY[2]);
    c.restore();
  }

  function drawModal(g: LaunchLayout) {
    const m = g.modal;
    c.save();
    c.fillStyle = 'rgba(40,24,13,0.62)';
    c.fillRect(m.dim.x, m.dim.y, m.dim.w, m.dim.h);
    drawPanel(m.panel);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#6d3a1d';
    c.font = font(24);
    c.fillText(LAUNCH_COPY.rating.title, 195, m.title.y + m.title.h / 2);
    drawImageOr('launch_cadpa8', m.badge, () => fallbackRating(m.badge));
    c.fillStyle = '#6a422c';
    c.font = font(14);
    for (let i = 0; i < LAUNCH_COPY.rating.body.length; i++) {
      const y = m.bodyLines[i];
      if (y === undefined) break;
      c.fillText(LAUNCH_COPY.rating.body[i], 195, y);
    }
    drawClose(m.close);
    c.restore();
  }

  function render(g: LaunchLayout) {
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    drawImageOr('launch_board', g.backdrop, () => {
      c.fillStyle = '#fff6e4';
      c.fillRect(g.viewLeft, g.viewTop, g.viewRight - g.viewLeft, g.viewBottom - g.viewTop);
    });
    drawImageOr('launch_title', g.title, () => fallbackTitle(g.title));
    drawImageOr('launch_four_cats', g.cats);
    drawImageOr('launch_gold', g.fish);
    drawImageOr(pressed ? 'launch_button_down' : 'launch_button', g.button, () => fallbackButton(g.button));
    drawAdvice(g);
    drawImageOr('launch_cadpa8', g.rating, () => fallbackRating(g.rating));
    if (modal) drawModal(g);
    c.restore();
  }

  function snapshot(): LaunchSnapshot {
    return { pressed, modal, closePressed, started, pointer, now };
  }

  return {
    tick(dt: number) {
      now += Math.max(0, Number(dt) || 0);
    },
    render,
    press,
    aim,
    release,
    cancel,
    action,
    reset() {
      clearPointer();
      modal = false;
      started = false;
      now = 0;
    },
    snapshot,
    inspect() {
      return { ...snapshot(), copyApproved: LAUNCH_COPY.rating.approved };
    },
  };
}
