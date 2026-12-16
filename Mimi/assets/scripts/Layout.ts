// Pure screen/safe-area layout math shared by Cocos and the Node tests.
// The 520x1024 game canvas is fitted inside the safe area and kept clear of
// the WeChat capsule; the result is expressed both in screen pixels (for
// diagnostics/tests) and as Cocos Canvas-relative offsets for FourPaws.
export const DESIGN_WIDTH = 520;
export const DESIGN_HEIGHT = 1024;

export interface SafeArea {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface CapsuleRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ScreenMetrics {
  width: number;
  height: number;
  safeArea?: SafeArea;
  capsule?: CapsuleRect;
  pixelRatio?: number;
}

export interface GameLayout {
  screenWidth: number;
  screenHeight: number;
  /** Design units -> screen logical pixels (Cocos SHOW_ALL scale). */
  viewScale: number;
  safe: { left: number; top: number; right: number; bottom: number; width: number; height: number };
  /** Game content rectangle in screen logical pixels (origin top-left). */
  content: { left: number; top: number; width: number; height: number; scale: number };
  /** Board node offset from Canvas centre in design units (Cocos y-up). */
  boardX: number;
  boardY: number;
  /** Board node scale so 520x1024 design units map onto content. */
  boardScale: number;
}

export function computeSafeRect(metrics: ScreenMetrics) {
  const width = metrics.width;
  const height = metrics.height;
  const area = metrics.safeArea || { top: 0, left: 0, right: width, bottom: height };
  // Keep the top HUD below the WeChat capsule; the capsule sits inside the
  // safe area horizontally, so the top inset must consider its bottom edge.
  const capsuleBottom = metrics.capsule ? metrics.capsule.bottom + 4 : 0;
  let top = Math.max(0, area.top || 0, capsuleBottom);
  let bottom = Math.min(height, area.bottom || height);
  let left = Math.max(0, area.left || 0);
  let right = Math.min(width, area.right || width);
  if (right - left < 160 || bottom - top < 240) {
    top = 0;
    bottom = height;
    left = 0;
    right = width;
  }
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function computeLayout(
  metrics: ScreenMetrics,
  designW = DESIGN_WIDTH,
  designH = DESIGN_HEIGHT
): GameLayout {
  const screenWidth = Math.max(1, metrics.width);
  const screenHeight = Math.max(1, metrics.height);
  const viewScale = Math.min(screenWidth / designW, screenHeight / designH);
  const safe = computeSafeRect(metrics);
  const fitScale = Math.min(safe.width / designW, safe.height / designH);
  const width = designW * fitScale;
  const height = designH * fitScale;
  const left = safe.left + (safe.width - width) / 2;
  const top = safe.top + (safe.height - height) / 2;
  const centerX = left + width / 2;
  const centerY = top + height / 2;
  return {
    screenWidth,
    screenHeight,
    viewScale,
    safe,
    content: { left, top, width, height, scale: fitScale },
    boardX: (centerX - screenWidth / 2) / viewScale,
    boardY: (screenHeight / 2 - centerY) / viewScale,
    boardScale: fitScale / viewScale,
  };
}

/** Screen pixels (origin top-left) -> game canvas coordinates (origin top-left). */
export function screenToGame(
  x: number,
  y: number,
  layout: GameLayout,
  designW = DESIGN_WIDTH,
  designH = DESIGN_HEIGHT
) {
  if (x < layout.content.left || y < layout.content.top) return null;
  const gx = (x - layout.content.left) / layout.content.scale;
  const gy = (y - layout.content.top) / layout.content.scale;
  if (gx < 0 || gy < 0 || gx >= designW || gy >= designH) return null;
  return { x: gx, y: gy };
}

// The approved 枫林小径 layouts use a 390x844 page (origin top-left). Keep the
// complete page inside the safe area while the painted background still bleeds
// to every screen edge. WeChat's capsule can reach lower than the safe-area
// top; only the page origin is nudged when that is needed, so the top row of
// buttons (design y~56+) always clears the capsule.
export function fitDesignPage(
  metrics: ScreenMetrics,
  pageWidth = 390,
  pageHeight = 844,
  topControlY = 56
) {
  const w = Math.max(1, metrics.width);
  const h = Math.max(1, metrics.height);
  const safe = metrics.safeArea || { left: 0, top: 0, right: w, bottom: h };
  const cap = metrics.capsule;
  const left = Math.max(0, safe.left || 0);
  const right = Math.min(w, safe.right || w);
  const bottom = Math.min(h, safe.bottom || h);
  let top = Math.max(0, safe.top || 0);
  let u = 0.01;
  for (let pass = 0; pass < 4; pass++) {
    u = Math.max(0.01, Math.min((right - left) / pageWidth, (bottom - top) / pageHeight));
    if (!cap) break;
    const need = cap.bottom + 4 - topControlY * u;
    if (need > top + 0.01) {
      top = Math.min(need, bottom - pageHeight * 0.01);
    } else break;
  }
  u = Math.max(0.01, Math.min((right - left) / pageWidth, (bottom - top) / pageHeight));
  const x0 = left + (right - left - pageWidth * u) / 2;
  const y0 = top + (bottom - top - pageHeight * u) / 2;
  const x = (x0 * DESIGN_WIDTH) / w;
  const y = (y0 * DESIGN_HEIGHT) / h;
  const sx = (u * DESIGN_WIDTH) / w;
  const sy = (u * DESIGN_HEIGHT) / h;
  return {
    w,
    h,
    capsule: cap,
    u,
    x0,
    y0,
    top,
    bottom,
    left,
    right,
    pageLeft: x0 / u,
    pageTop: y0 / u,
    pageRight: (x0 + pageWidth * u) / u,
    pageBottom: (y0 + pageHeight * u) / u,
    viewLeft: -x0 / u,
    viewTop: -y0 / u,
    viewRight: (w - x0) / u,
    viewBottom: (h - y0) / u,
    span: w / u,
    height: h / u,
    margin: x0 / u,
    x,
    y,
    sx,
    sy,
  };
}
