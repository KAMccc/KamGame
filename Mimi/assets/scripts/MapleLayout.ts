import { ScreenMetrics, fitDesignPage } from './Layout';
import { EDGE, LEFT, TOP, pickCell } from './Grid';
import type { GardenLayout } from './GardenLayout';

// 枫林小径 battle page (390x844, origin top-left). Goal strip y=249..324,
// board x=10 y=329 edge 370, four tool buttons top y=735 (centres y=771.5).
export const MAPLE_W = 390;
export const MAPLE_H = 844;
export const MAPLE_GRID_X = 10;
export const MAPLE_GRID_Y = 329;
export const MAPLE_GRID_SIZE = 370;
export const MAPLE_GOAL_Y = 249;
export const MAPLE_GOAL_H = 75;
export const MAPLE_TOOLS_TOP = 735;
export const MAPLE_TOOLS_CENTER = 771.5;
export const MAPLE_TOOL_X = [54.3, 148.1, 241.9, 335.7] as const;

export function mapleLayout(m: ScreenMetrics) {
  const fit = fitDesignPage(m, MAPLE_W, MAPLE_H, 56);
  const gridScale = MAPLE_GRID_SIZE / EDGE;
  const boardLeft = MAPLE_GRID_X - LEFT * gridScale;
  const boardTop = MAPLE_GRID_Y - TOP * gridScale;
  const board = {
    x: fit.x + fit.sx * boardLeft,
    y: fit.y + fit.sy * boardTop,
    sx: fit.sx * gridScale,
    sy: fit.sy * gridScale,
  };
  const battleScale = 0.71;
  return {
    ...fit,
    maple: true as const,
    goal: MAPLE_GOAL_Y,
    goalH: MAPLE_GOAL_H,
    grid: MAPLE_GRID_Y,
    tools: MAPLE_TOOLS_TOP,
    toolY: MAPLE_TOOLS_CENTER,
    toolX: MAPLE_TOOL_X,
    foot: MAPLE_H,
    hud: 56,
    footScale: 1,
    gridScale,
    boardLeft,
    boardTop,
    board,
    battleScale,
    ground: 240,
    battleLeft: 195 - 260 * battleScale,
    // The cat/monster stage in the approved screen sits between the top bar
    // (y~110) and the goal strip (y=249).
    battleTop: 240 - 344 * battleScale,
    pageW: MAPLE_W,
    pageH: MAPLE_H,
    // Dev attack preview (P key) keeps its 520x1024 sheet, fitted into the
    // 390x844 page so the old preview controls remain reachable in the mainline.
    preview: {
      x: fit.x,
      y: fit.y + fit.sy * ((MAPLE_H - 1024 * 0.75) / 2),
      sx: fit.sx * 0.75,
      sy: fit.sy * 0.75,
    },
  } as GardenLayout & {
    maple: true;
    toolX: readonly number[];
    pageW: number;
    pageH: number;
  };
}
export type MapleLayout = ReturnType<typeof mapleLayout>;

export function maplePoint(g: GardenLayout, x: number, y: number) {
  return { x: (x - g.x) / g.sx, y: (y - g.y) / g.sy };
}
export function mapleCell(g: GardenLayout, x: number, y: number) {
  const p = mapleBoardPoint(g, x, y);
  return pickCell(p.x, p.y);
}
export function mapleBoardPoint(g: GardenLayout, x: number, y: number) {
  const p = maplePoint(g, x, y);
  return { x: (p.x - MAPLE_GRID_X) / g.gridScale + LEFT, y: (p.y - MAPLE_GRID_Y) / g.gridScale + TOP };
}
export function mapleToolAt(g: GardenLayout, x: number, y: number) {
  const p = maplePoint(g, x, y);
  if (p.y < 720 || p.y > 820) return -1;
  for (let i = 0; i < 4; i++) if (Math.abs(p.x - MAPLE_TOOL_X[i]) <= 43) return i;
  return -1;
}
