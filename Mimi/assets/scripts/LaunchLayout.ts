import { ScreenMetrics, CapsuleRect } from './Layout';
import { LAUNCH_COPY } from './LaunchCopy';

// Standalone launch page (A 奶油棋盘): 390 units wide, origin at the page's
// top-left. The page height follows the full physical screen (390 x H) so the
// background can bleed behind the notch, capsule and home indicator. Foreground
// geometry follows docs/ui/launch-board-handoff.md §4; modal geometry is shared
// by the Canvas fallback and the native LaunchView.
export const LAUNCH_W = 390;
export const LAUNCH_H = 844;

export const LAUNCH_TITLE_BASE = { x: 7, y: 82, w: 376, h: 215.95897 } as const;
export const LAUNCH_CATS_BASE = { x: 0, y: 276, w: 390, h: 288 } as const;
export const LAUNCH_GOLD_BASE = { x: 155, y: 291, w: 80, h: 80 } as const;
export const LAUNCH_BUTTON_BASE = { x: 40, y: 543, w: 310, h: 145.3125 } as const;
// The visible wooden plate is smaller than the transparent sprite rectangle.
export const LAUNCH_START_HIT_BASE = { x: 76, y: 578, w: 238, h: 79 } as const;
export const LAUNCH_RATING_BASE = { x: 12, y: 54, w: 140 / 3, h: 60 } as const;
export const LAUNCH_ADVICE_BASE = { x: 23, y: 753, w: 344, h: 54 } as const;
// Visible glyph centres relative to the advice layer (three native Labels).
export const LAUNCH_ADVICE_CENTERS = [10, 28, 44] as const;
export const LAUNCH_MODAL_PANEL = { w: 304, h: (304 * 1136) / 692 } as const;
export const LAUNCH_MODAL_BODY_STEP = 27;
export const LAUNCH_MODAL_BODY_FIRST = 187;
export const LAUNCH_MODAL_CLOSE_Y = 421;
export const LAUNCH_HOME_GUARD_MS = 320;

export interface LaunchRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LaunchModalLayout {
  dim: LaunchRect;
  panel: LaunchRect;
  title: LaunchRect;
  badge: LaunchRect;
  body: LaunchRect;
  bodyLines: number[];
  close: LaunchRect;
  closeHit: LaunchRect;
  scale: number;
}

export interface LaunchLayout {
  w: number;
  h: number;
  capsule?: CapsuleRect;
  u: number;
  x0: number;
  y0: number;
  /** 520x1024 layer transform used by App/host touch mapping (HomeLayout convention). */
  x: number;
  y: number;
  sx: number;
  sy: number;
  H: number;
  t: number;
  q: number;
  viewLeft: number;
  viewTop: number;
  viewRight: number;
  viewBottom: number;
  safeTop: number;
  safeBottomInset: number;
  titleTop: number;
  catsY: number;
  buttonTop: number;
  adviceY: number;
  backdrop: LaunchRect;
  title: LaunchRect;
  cats: LaunchRect;
  fish: LaunchRect;
  button: LaunchRect;
  buttonHit: LaunchRect;
  advice: LaunchRect;
  adviceLineY: [number, number, number];
  rating: LaunchRect;
  ratingHit: LaunchRect;
  modal: LaunchModalLayout;
}

const rect = (x: number, y: number, w: number, h: number): LaunchRect => ({ x, y, w, h });
export const insideRect = (r: LaunchRect, x: number, y: number) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const expand = (r: LaunchRect, padX: number, padY: number): LaunchRect =>
  rect(r.x - padX, r.y - padY, r.w + padX * 2, r.h + padY * 2);

export function launchLayout(m: ScreenMetrics): LaunchLayout {
  const w = Math.max(1, Number(m.width) || 1);
  const h = Math.max(1, Number(m.height) || 1);
  const rawSafe = m.safeArea || { left: 0, top: 0, right: w, bottom: h };
  let left = Math.max(0, Math.min(w, rawSafe.left || 0));
  let right = Math.max(left, Math.min(w, rawSafe.right || w));
  // Guard against a corrupt safe area: fall back to the full viewport.
  if (right - left < 160) {
    left = 0;
    right = w;
  }
  const safeBottom = Math.max(0, Math.min(h, rawSafe.bottom || h));
  const safeTopPx = Math.max(0, Math.min(h, rawSafe.top || 0));
  const capsule =
    m.capsule &&
    Number.isFinite(m.capsule.left) &&
    Number.isFinite(m.capsule.right) &&
    Number.isFinite(m.capsule.top) &&
    Number.isFinite(m.capsule.bottom) &&
    m.capsule.right > m.capsule.left &&
    m.capsule.bottom > m.capsule.top
      ? m.capsule
      : undefined;
  let u = Math.max(0.01, (right - left) / LAUNCH_W);
  // The stage is the full physical viewport in launch units. We deliberately
  // do not fit the 390x844 page into the safe area here: the approved formula
  // and reference images use the full screen height, and only 8+/advice are
  // clamped against the safe insets.
  //
  // The approved formula only covers 9:16–9:21. For shorter/wider portrait
  // viewports (e.g. 4:3 tablets), fitting the 693-unit short reference by
  // height keeps title/cats/fish/button from overlapping; the stage is centred
  // horizontally and the background still covers the whole view.
  let x0 = left;
  if (h / u < 693) {
    const fitHeightU = h / 693;
    if (fitHeightU < u) {
      u = fitHeightU;
      x0 = left + (right - left - LAUNCH_W * u) / 2;
    }
  }
  const y0 = 0;
  const H = h / u;
  const t = H - LAUNCH_H;
  const q = Math.max(0.35, Math.min(1, (H - 225) / 619));
  const viewLeft = -x0 / u;
  const viewRight = (w - x0) / u;
  const viewTop = 0;
  const viewBottom = H;

  // Capsule/notch clearance is expressed in launch units. The title already
  // starts at 82 in the approved layout; only push it when a device's safe
  // top/capsule would genuinely overlap it.
  const topClearPx = Math.max(safeTopPx, capsule ? capsule.bottom + 4 : 0);
  const titleBaseY = 82 - Math.min(t, 0) * 0.02;
  const titleTop = Math.max(titleBaseY, topClearPx / u + 0.5);

  const catsY = 276 + t * (t < 0 ? 0.34 : 0.46);
  const titleH = LAUNCH_TITLE_BASE.h * q;
  const title: LaunchRect = rect(195 - (LAUNCH_TITLE_BASE.w * q) / 2, titleTop, LAUNCH_TITLE_BASE.w * q, titleH);
  const cats: LaunchRect = rect(195 - (LAUNCH_CATS_BASE.w * q) / 2, catsY, LAUNCH_CATS_BASE.w * q, LAUNCH_CATS_BASE.h * q);
  const fish: LaunchRect = rect(
    195 - (LAUNCH_GOLD_BASE.w * q) / 2,
    catsY + 15 * q,
    LAUNCH_GOLD_BASE.w * q,
    LAUNCH_GOLD_BASE.h * q
  );

  const buttonTop = 543 + t * 0.755;
  const button: LaunchRect = rect(
    195 - (LAUNCH_BUTTON_BASE.w * q) / 2,
    buttonTop,
    LAUNCH_BUTTON_BASE.w * q,
    LAUNCH_BUTTON_BASE.h * q
  );
  // Transform the visible wooden plate (base x=76..314, y=578..657) with the
  // same scale and offset as the sprite. The hit area never moves on press.
  const buttonHit: LaunchRect = rect(
    195 + (LAUNCH_START_HIT_BASE.x - 195) * q,
    buttonTop + (LAUNCH_START_HIT_BASE.y - LAUNCH_BUTTON_BASE.y) * q,
    LAUNCH_START_HIT_BASE.w * q,
    LAUNCH_START_HIT_BASE.h * q
  );

  // Bottom inset: the last line normally sits ~42 units above the physical
  // bottom; raise the whole advice block when the gesture area is taller.
  const safeBottomInset = Math.max(0, h - safeBottom) / u;
  const adviceShift = Math.max(0, safeBottomInset + 8 - 41.6);
  const adviceY = H - 91 - adviceShift;
  const advice: LaunchRect = rect(LAUNCH_ADVICE_BASE.x, adviceY, LAUNCH_ADVICE_BASE.w, LAUNCH_ADVICE_BASE.h);
  const adviceLineY: [number, number, number] = [
    adviceY + LAUNCH_ADVICE_CENTERS[0],
    adviceY + LAUNCH_ADVICE_CENTERS[1],
    adviceY + LAUNCH_ADVICE_CENTERS[2],
  ];

  // 8+ is independent of q. Keep the design size/ratio, clamp below the notch,
  // avoid the capsule if a narrow viewport ever puts them side by side, and
  // enforce the 10%-of-short-side minimum from the handoff.
  let ratingW = LAUNCH_RATING_BASE.w;
  let ratingH = LAUNCH_RATING_BASE.h;
  const minShort = 0.1 * Math.min(w, h) + 0.6;
  if (ratingW * u < minShort) {
    ratingW = minShort / u;
    ratingH = (ratingW * LAUNCH_RATING_BASE.h) / LAUNCH_RATING_BASE.w;
  }
  let ratingY = Math.max(LAUNCH_RATING_BASE.y, safeTopPx / u + 4);
  if (capsule) {
    const capsuleLeft = capsule.left / u;
    const capsuleBottom = capsule.bottom / u;
    if (LAUNCH_RATING_BASE.x + ratingW + 4 > capsuleLeft && ratingY < capsuleBottom + 4) {
      ratingY = capsuleBottom + 4;
    }
  }
  const rating: LaunchRect = rect(LAUNCH_RATING_BASE.x, ratingY, ratingW, ratingH);
  const ratingHit = expand(rating, 4, 4);

  // Modal: beige panel from the existing courtyard modal family. Its base size
  // fits inside every supported portrait height; for unusually short views the
  // whole modal is scaled uniformly around the centre.
  const modalScale = Math.min(1, Math.max(0.6, (H - 16) / LAUNCH_MODAL_PANEL.h));
  const panelW = LAUNCH_MODAL_PANEL.w * modalScale;
  const panelH = LAUNCH_MODAL_PANEL.h * modalScale;
  const panel: LaunchRect = rect(195 - panelW / 2, H / 2 - panelH / 2, panelW, panelH);
  const bodyLines = LAUNCH_COPY.rating.body;
  const bodyLineY = bodyLines.map((_, i) => panel.y + (LAUNCH_MODAL_BODY_FIRST + i * LAUNCH_MODAL_BODY_STEP) * modalScale);
  const bodyCenterY = bodyLineY.length
    ? (bodyLineY[0] + bodyLineY[bodyLineY.length - 1]) / 2
    : panel.y + LAUNCH_MODAL_BODY_FIRST * modalScale;
  const bodyH =
    (bodyLineY.length ? (bodyLineY.length - 1) * LAUNCH_MODAL_BODY_STEP + 28 : 28) * modalScale;
  const body: LaunchRect = rect(
    195 - 132 * modalScale,
    bodyCenterY - bodyH / 2,
    264 * modalScale,
    bodyH
  );
  const badgeW = LAUNCH_RATING_BASE.w * modalScale;
  const badgeH = LAUNCH_RATING_BASE.h * modalScale;
  const closeCenterY = panel.y + LAUNCH_MODAL_CLOSE_Y * modalScale;
  const close: LaunchRect = rect(195 - 78 * modalScale, closeCenterY - 24 * modalScale, 156 * modalScale, 48 * modalScale);
  const closeHit = expand(close, 6 * modalScale, 6 * modalScale);
  const modal: LaunchModalLayout = {
    dim: rect(viewLeft, viewTop, viewRight - viewLeft, viewBottom - viewTop),
    panel,
    // Rect centre is the visible glyph centre: panel top + 54.
    title: rect(195 - 120 * modalScale, panel.y + 37 * modalScale, 240 * modalScale, 34 * modalScale),
    badge: rect(195 - badgeW / 2, panel.y + 128 * modalScale - badgeH / 2, badgeW, badgeH),
    body,
    bodyLines: bodyLineY,
    close,
    closeHit,
    scale: modalScale,
  };

  const cover = Math.max((viewRight - viewLeft) / LAUNCH_W, (viewBottom - viewTop) / LAUNCH_H);
  const backdropW = LAUNCH_W * cover;
  const backdropH = LAUNCH_H * cover;
  const backdrop: LaunchRect = rect(
    (viewLeft + viewRight) / 2 - backdropW / 2,
    (viewTop + viewBottom) / 2 - backdropH / 2,
    backdropW,
    backdropH
  );

  return {
    w,
    h,
    capsule,
    u,
    x0,
    y0,
    x: (x0 * 520) / w,
    y: (y0 * 1024) / h,
    sx: (u * 520) / w,
    sy: (u * 1024) / h,
    H,
    t,
    q,
    viewLeft,
    viewTop,
    viewRight,
    viewBottom,
    safeTop: safeTopPx / u,
    safeBottomInset,
    titleTop,
    catsY,
    buttonTop,
    adviceY,
    backdrop,
    title,
    cats,
    fish,
    button,
    buttonHit,
    advice,
    adviceLineY,
    rating,
    ratingHit,
    modal,
  };
}

export type LaunchLayoutData = ReturnType<typeof launchLayout>;

/** Screen logical point -> launch design point (for tests/evidence). */
export function launchScreenPoint(g: LaunchLayout, x: number, y: number) {
  return { x: g.x0 + x * g.u, y: g.y0 + y * g.u };
}

/** 520x1024 layer point (App input space) -> launch design point. */
export function launchPoint(g: LaunchLayout, rawX: number, rawY: number) {
  return { x: (rawX - g.x) / g.sx, y: (rawY - g.y) / g.sy };
}

export type LaunchHit = 'start' | 'rating' | 'close' | 'panel' | 'dim' | 'none';

/**
 * State-aware geometric hit test. When the 8+ modal is open it is topmost and
 * owns every touch (close/panel/dim); otherwise only the start plate and 8+
 * badge are actionable. Passing the modal state here is essential because the
 * modal close button sits over the start plate's former position.
 */
export function launchHit(g: LaunchLayout, rawX: number, rawY: number, modalOpen = false): LaunchHit {
  const p = launchPoint(g, rawX, rawY);
  if (modalOpen) {
    if (insideRect(g.modal.closeHit, p.x, p.y)) return 'close';
    if (insideRect(g.modal.panel, p.x, p.y)) return 'panel';
    if (insideRect(g.modal.dim, p.x, p.y)) return 'dim';
    return 'none';
  }
  if (insideRect(g.buttonHit, p.x, p.y)) return 'start';
  if (insideRect(g.ratingHit, p.x, p.y)) return 'rating';
  return 'none';
}
