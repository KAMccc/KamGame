const W = 6,
  ids = Array.from({ length: 36 }, (_, i) => i),
  col = (i) => i % 6,
  row = (i) => Math.floor(i / 6);
const near = (i, j) => j >= 0 && j < 36 && Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1;
function group(b, i) {
  const s = new Set([i]);
  for (const a of s) for (const j of [a - 6, a + 6, a - 1, a + 1]) if (near(a, j) && b[a] === b[j]) s.add(j);
  return [...s];
}
function options(s) {
  const a = [];
  for (const i of ids) {
    const g = group(s.b, i);
    if (g.length >= 2 && i === Math.min(...g)) a.push({ i, g });
  }
  return a.sort((x, y) => y.g.length - x.g.length);
}
function randomCat(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((s.seed / 4294967296) * 4);
}
function drop(s, g) {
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
