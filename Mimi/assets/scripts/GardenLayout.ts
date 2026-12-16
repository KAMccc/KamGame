import { ScreenMetrics, computeLayout } from './Layout';
import { EDGE, LEFT, TOP, pickCell } from './Grid';

// All main UI coordinates use a 390-wide safe column. The background bleeds
// beyond the column, including the notch and home-indicator regions.
export function gardenLayout(m: ScreenMetrics) {
  const { width: w, height: h } = m;
  const safe = m.safeArea || { left: 0, top: 0, right: w, bottom: h };
  const cap = m.capsule;
  const l = safe.left,
    r = safe.right;
  const padding = Math.min(34, Math.max(8, (h - w * 1.94) / 2));
  const bottom = Math.min(h - padding, safe.bottom);
  let top = Math.max(safe.top, Math.min(47, Math.max(5, (h - w * 1.93) / 2)));
  let u = Math.min((r - l) / 390, (bottom - top) / 692);
  // WeChat can expand its game shortcut left of the reported capsule.
  if (cap && top < cap.bottom + 4) {
    top = cap.bottom + 4;
    u = Math.min((r - l) / 390, (bottom - top) / 692);
  }
  u = Math.max(u, 0.01);
  const x0 = (l + r - 390 * u) / 2;
  const hud = top / u + 2;
  const compact = Math.max(0, Math.min(1, (750 - (bottom - top) / u) / 58));
  const foot = bottom / u;
  const footScale = 1 - 0.14 * compact;
  const tools = foot - 82 * footScale;
  const grid = tools - 404 + 3 * compact;
  const ground = grid - 62 + 5 * compact;
  const battleScale = Math.min(0.82, (ground - hud - 39) / 205);
  const battleLeft = 195 - 260 * battleScale;
  const battleTop = ground - 344 * battleScale;
  const gridScale = 370 / EDGE;
  const boardLeft = 10 - LEFT * gridScale;
  const boardTop = grid - TOP * gridScale;
  const old = computeLayout(m).content;
  const preview = {
    x: (old.left * 520) / w,
    y: (old.top * 1024) / h,
    sx: (old.scale * 520) / w,
    sy: (old.scale * 1024) / h,
  };
  const sx = (u * 520) / w,
    sy = (u * 1024) / h,
    x = (x0 * 520) / w;
  return {
    w,
    h,
    capsule: cap,
    x0,
    u,
    hud,
    foot,
    tools,
    footScale,
    grid,
    ground,
    battleLeft,
    battleTop,
    battleScale,
    gridScale,
    boardLeft,
    boardTop,
    preview,
    x,
    sx,
    sy,
    height: h / u,
    span: w / u,
    margin: x0 / u,
    board: { x: x + sx * boardLeft, y: sy * boardTop, sx: sx * gridScale, sy: sy * gridScale },
  };
}
// Union-compatible type for the classic wave layout and the 枫林小径 mainline
// page layout (mapleLayout). The extra fields are optional so old previews are
// unaffected while shared rendering code can branch on `maple`.
export type GardenLayout = ReturnType<typeof gardenLayout> & {
  maple?: boolean;
  pageW?: number;
  pageH?: number;
  goal?: number;
  goalH?: number;
  toolY?: number;
  toolX?: readonly number[];
  pageLeft?: number;
  pageTop?: number;
  pageRight?: number;
  pageBottom?: number;
  viewLeft?: number;
  viewTop?: number;
  viewRight?: number;
  viewBottom?: number;
  y?: number;
};
export function gardenPoint(g: GardenLayout, x: number, y: number) {
  return { x: (x - g.x) / g.sx, y: y / g.sy };
}
export function boardPoint(g: GardenLayout, x: number, y: number) {
  return { x: (x - g.board.x) / g.board.sx, y: (y - g.board.y) / g.board.sy };
}
export function gardenCell(g: GardenLayout, x: number, y: number) {
  const p = boardPoint(g, x, y);
  return pickCell(p.x, p.y);
}
export function toolAt(g: GardenLayout, x: number, y: number) {
  if (y < g.tools - 11 * g.footScale || y > g.foot + 1) return -1;
  const i = Math.floor((x - 7) / 94);
  return i >= 0 && i < 4 && Math.abs(x - (54 + 94 * i)) <= 44 ? i : -1;
}
