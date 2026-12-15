import type { Art } from './Art';
export interface Stage {
  c: CanvasRenderingContext2D;
  A: Art;
  readonly now: number;
  readonly active: number;
  readonly attack: { g: number[]; hits: { t: number }[]; k: number; cat: number } | null;
  readonly gardenMain: boolean;
  readonly auto: boolean;
  readonly over: string;
  tau: number;
  clamp: (t: number) => number;
  mix: (x: number, y: number, t: number) => number;
  ease: (t: number) => number;
  zone: (t: number, a: number, b: number) => number;
  gate: (t: number, a: number, b: number, d: number) => number;
  alpha: (a: number, draw: () => void) => void;
  beam: (x: number, y: number, X: number, Y: number, w: number, color: string) => void;
  moon: (x: number, y: number, r: number, rot: number, color: string) => void;
  halo: (x: number, y: number, r: number, color?: string) => void;
  spark: (x: number, y: number, r: number, rot?: number, color?: string) => void;
  sigil: (x: number, y: number, r: number, angle: number, sy?: number) => void;
  oval: (x: number, y: number, w: number, h: number, color: string | CanvasGradient) => void;
  tiger: (k: number, x: number, y: number, z?: number, flip?: boolean, angle?: number) => void;
  sprite: Stage['tiger'];
  magic: (k: number, x: number, y: number, z?: number, angle?: number) => void;
  txt: (v: string | number, x: number, y: number, sz: number, color?: string, outline?: number) => void;
  line: (x: number, y: number, X: number, Y: number, w: number, color: string | CanvasGradient) => void;
}
