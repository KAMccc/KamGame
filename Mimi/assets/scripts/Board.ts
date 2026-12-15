export interface Board {
  b: number[];
  seed: number;
  max: number;
  hp: number;
  turn: number;
  moves: number;
  round?: number;
}
export const ids = Array.from({ length: 36 }, (_, i) => i),
  col = (i: number) => i % 6,
  row = (i: number) => Math.floor(i / 6);
const near = (i: number, j: number) =>
  j >= 0 && j < 36 && Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1;
export function group(b: number[], i: number) {
  const s = new Set([i]);
  for (const a of s) for (const j of [a - 6, a + 6, a - 1, a + 1]) if (near(a, j) && b[a] === b[j]) s.add(j);
  // NOTE: keep Array.from here. Cocos' Babel build transforms `[...set]` into
  // `[].concat(set)`, which yields [Set] (length 1) on WeChat and breaks every
  // match/attack. Array.from works identically in browsers and the mini game.
  return Array.from(s);
}
export function options(s: Board) {
  const a: { i: number; g: number[] }[] = [];
  for (const i of ids) {
    const g = group(s.b, i);
    if (g.length >= 2 && i === Math.min(...g)) a.push({ i, g });
  }
  return a.sort((x, y) => y.g.length - x.g.length);
}
function randomCat(s: Board) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((s.seed / 4294967296) * 4);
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
  for (let x = 0; x < 6; x++) {
    let dest = 30 + x;
    for (let i = dest; i >= 0; i -= 6)
      if (!out.has(i)) {
        s.b[dest] = s.b[i];
        from[dest] = i;
        dest -= 6;
      }
    for (let i = dest; i >= 0; i -= 6) {
      s.b[i] = randomCat(s);
      from[i] = i - dest - 6 + x;
    }
  }
  return from;
}
