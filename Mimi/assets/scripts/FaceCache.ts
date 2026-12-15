import type { Art } from './Art';
import { paintTile } from './Grid';
import { roundRect } from './Drawing';

// Shared readability cache for ordinary cat tiles: shrink the avatar to 108 of
// 128 (about 16%), lower its contrast (alpha 0.87) and keep a wider band of the
// cat's identity colour. Used by the main garden board (Canvas + native Cocos
// tiles) and the five-level readability preview; the classic/archive paths keep
// their original full-bleed faces.
export const FACE_SIZE = 128;
export const FACE_INSET = 10;
export const FACE_ALPHA = 0.87;
export const FACE_FILLS = ['#ffbc60', '#8ecdee', '#bbd76f', '#ff9db8'] as const;

export function readableFaces(
  surface: (w: number, h: number) => HTMLCanvasElement,
  art: Art
): HTMLCanvasElement {
  const sheet = surface(FACE_SIZE * 4, FACE_SIZE);
  const c = sheet.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  for (let id = 0; id < 4; id++) {
    const x = id * FACE_SIZE;
    c.fillStyle = FACE_FILLS[id];
    c.beginPath();
    roundRect(c, x + 3, 3, 122, 122, 28);
    c.fill();
    c.globalAlpha = FACE_ALPHA;
    paintTile(c, art, id, x + FACE_INSET, FACE_INSET, 108, 108);
    c.globalAlpha = 1;
  }
  return sheet;
}
