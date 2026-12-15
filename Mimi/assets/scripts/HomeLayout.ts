import type { ScreenMetrics } from './Layout';

// The courtyard home is authored in a 390-wide page. The page starts at the
// original design's header (55px below the top) and ends at the bottom of the
// navigation dock (824px), so its content height is 769 design units. Keeping
// that content block inside the safe area lets the full-bleed background cover
// notches and home-indicator regions without moving any button.
export const HOME_WIDTH = 390;
export const HOME_HEIGHT = 769;

export function homeLayout(m: ScreenMetrics) {
  const { width: w, height: h } = m;
  const safe = m.safeArea || { left: 0, top: 0, right: w, bottom: h };
  const cap = m.capsule;
  const l = safe.left,
    r = safe.right;
  const padding = Math.min(34, Math.max(8, (h - w * 1.94) / 2));
  const bottom = Math.min(h - padding, safe.bottom);
  let top = Math.max(safe.top, Math.min(47, Math.max(5, (h - w * 1.93) / 2)));
  let u = Math.min((r - l) / HOME_WIDTH, (bottom - top) / HOME_HEIGHT);
  // WeChat can expand its game shortcut left of the reported capsule.
  if (cap && top < cap.bottom + 4) {
    top = cap.bottom + 4;
    u = Math.min((r - l) / HOME_WIDTH, (bottom - top) / HOME_HEIGHT);
  }
  u = Math.max(u, 0.01);
  const spare = Math.max(0, bottom - top - HOME_HEIGHT * u);
  const x0 = (l + r - HOME_WIDTH * u) / 2;
  const y0 = top + spare / 2;
  return {
    w,
    h,
    capsule: cap,
    u,
    x0,
    y0,
    top,
    bottom,
    x: (x0 * 520) / w,
    sx: (u * 520) / w,
    sy: (u * 1024) / h,
    height: h / u,
    span: w / u,
    margin: x0 / u,
    contentY: y0 / u,
  };
}

export type HomeLayout = ReturnType<typeof homeLayout>;

export function homePoint(g: HomeLayout, x: number, y: number) {
  return { x: (x - g.x) / g.sx, y: y / g.sy };
}

/** Screen-space logical point -> page-relative home coordinates. */
export function homePagePoint(g: HomeLayout, x: number, y: number) {
  return { x: (x - g.x) / g.sx - g.margin, y: y / g.sy - g.contentY };
}
