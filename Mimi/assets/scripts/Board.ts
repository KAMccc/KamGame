export interface Board {
  b: number[];
  seed: number;
  max: number;
  hp: number;
  turn: number;
  moves: number;
  round?: number;
}
export const SIDE = 9;
export const CELL_COUNT = SIDE * SIDE;
export const ids = Array.from({ length: CELL_COUNT }, (_, i) => i),
  col = (i: number) => i % SIDE,
  row = (i: number) => Math.floor(i / SIDE);
const near = (i: number, j: number) =>
  j >= 0 && j < CELL_COUNT && Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1;
export function group(b: number[], i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= CELL_COUNT) return [];
  const s = new Set([i]);
  for (const a of s)
    for (const j of [a - SIDE, a + SIDE, a - 1, a + 1]) if (near(a, j) && b[a] === b[j]) s.add(j);
  // NOTE: keep Array.from here. Cocos' Babel build transforms `[...set]` into
  // `[].concat(set)`, which yields [Set] (length 1) on WeChat and breaks every
  // match/attack. Array.from works identically in browsers and the mini game.
  return Array.from(s);
}
export function options(s: Board) {
  const a: { i: number; g: number[] }[] = [];
  const visited = new Uint8Array(CELL_COUNT);
  for (const i of ids) {
    if (visited[i]) continue;
    const g = group(s.b, i);
    for (const cell of g) visited[cell] = 1;
    if (g.length >= 2) a.push({ i, g });
  }
  return a.sort((x, y) => y.g.length - x.g.length);
}
export function randomUnit(s: Board) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
export function randomCat(s: Board) {
  return Math.floor(randomUnit(s) * 4);
}
export function fresh(s: Board) {
  do {
    s.b = ids.map(() => randomCat(s));
  } while (!options(s).length);
}
export const which = (n: number) => Math.min(4, Math.floor(n / 2) - 1);
export const damage = (n: number) => n * (n >= 5 ? 2 : 1);
export function drop(s: Board, g: number[]) {
  const from = [],
    out = new Set(g);
  for (let x = 0; x < SIDE; x++) {
    let dest = CELL_COUNT - SIDE + x;
    for (let i = dest; i >= 0; i -= SIDE)
      if (!out.has(i)) {
        s.b[dest] = s.b[i];
        from[dest] = i;
        dest -= SIDE;
      }
    for (let i = dest; i >= 0; i -= SIDE) {
      s.b[i] = randomCat(s);
      from[i] = i - dest - SIDE + x;
    }
  }
  return from;
}

// A shuffle preserves the four face counts, including on a near-dead board.
export function shuffle(s: Board) {
  const old = s.b;
  for (let trial = 0; trial < 32; trial++) {
    const b = old.slice();
    for (let i = b.length - 1; i > 0; i--) {
      s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((s.seed / 4294967296) * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    if (b.some((id, i) => old[i] !== id) && options({ ...s, b }).length) {
      s.b = b;
      return true;
    }
  }
  return false;
}
export function toolCells(tool: number, i: number) {
  if (i < 0 || i >= CELL_COUNT) return [];
  if (tool === 1) return ids.filter((j) => Math.abs(row(i) - row(j)) <= 1 && Math.abs(col(i) - col(j)) <= 1);
  if (tool === 2) return ids.filter((j) => row(i) === row(j));
  if (tool === 3) return ids.filter((j) => col(i) === col(j));
  return [];
}
