import { ScreenMetrics, fitDesignPage } from './Layout';

// 枫林小径 home page: 390x844 design units, origin at the page's top-left.
// The background bleeds beyond this page to fill the whole screen; all buttons
// and labels stay inside the safe page. See docs/ui/maple-cocos-handoff.md.
export const HOME_WIDTH = 390;
export const HOME_HEIGHT = 844;

export function homeLayout(m: ScreenMetrics) {
  const fit = fitDesignPage(m, HOME_WIDTH, HOME_HEIGHT, 56);
  return {
    ...fit,
    // Legacy diagnostics fields used by layout tests and old callers.
    contentY: fit.pageTop,
    pageW: HOME_WIDTH,
    pageH: HOME_HEIGHT,
  };
}

export type HomeLayout = ReturnType<typeof homeLayout>;

/** Legacy screen-space logical point -> page-relative home coordinates. */
export function homePoint(g: HomeLayout, x: number, y: number) {
  return { x: (x - g.x) / g.sx, y: (y - g.y) / g.sy };
}

/** Screen/canvas point in 520x1024 layer space -> 390x844 page coordinates. */
export function homePagePoint(g: HomeLayout, x: number, y: number) {
  return homePoint(g, x, y);
}
