import type { Art } from './Art';
// Logical coordinates shared by touch picking, Canvas FX and Cocos sprites.
import { SIDE, col, row } from './Board';
export const CELL = 56;
export const EDGE = SIDE * CELL;
export const LEFT = (520 - EDGE) / 2;
export const TOP = 414;
export const PREVIEW_SCALE = 0.84;
export const cx = (i: number) => LEFT + (col(i) + 0.5) * CELL;
export const cy = (i: number) => TOP + (row(i) + 0.5) * CELL;
export const gridX = (x: number, preview: boolean) => (preview ? 260 + (x - 260) * PREVIEW_SCALE : x);
export const gridY = (y: number, preview: boolean) => (preview ? 401 + (y - 404) * PREVIEW_SCALE : y);
export function pickCell(x: number, y: number) {
  const c = Math.floor((x - LEFT) / CELL);
  const r = Math.floor((y - TOP) / CELL);
  return c >= 0 && c < SIDE && r >= 0 && r < SIDE ? r * SIDE + c : -1;
}

const tileRect: [number, number, number, number][] = [
  [18, 414, 81, 83],
  [18, 501, 81, 82],
];
export function paintTile(
  c: CanvasRenderingContext2D,
  A: Art,
  id: number,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (id < 2) c.drawImage(A.pic, ...tileRect[id], x, y, w, h);
  else {
    const a = A.icons,
      W = a.width / 2;
    c.drawImage(a, W * (id - 2) + 11, 19, W - 25, a.height - 28, x, y, w, h);
  }
}
