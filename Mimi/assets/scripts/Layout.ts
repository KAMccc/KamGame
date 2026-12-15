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
