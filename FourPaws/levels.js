// The opening board and the subsequent drops are deterministic on retry.
const levels = [
  { name: '庭院初遇', hp: 40, moves: 6, cat: 2, seed: 56, board: '223311203001223011123331222013320133' },
  { name: '花架追踪', hp: 44, moves: 7, cat: 0, seed: 1 },
  { name: '午后突围', hp: 54, moves: 7, cat: 1, seed: 22 },
  { name: '暮色奇袭', hp: 68, moves: 8, cat: 3, seed: 10 },
  { name: '庭院决战', hp: 80, moves: 9, cat: 2, seed: 49 },
];
function damage(n) {
  return n * (n >= 5 ? 2 : 1);
}
function createLevel(index) {
  const L = levels[index],
    state = { index, seed: L.seed, hp: L.hp, max: L.hp, moves: L.moves, turn: 0 };
  state.b = L.board ? Array.from(L.board, Number) : ids.map(() => randomCat(state));
  return state;
}
function ensureMove(state) {
  if (options(state).length) return;
  // A dead board has no legal taps. Place a matching pair without using a move.
  const other = state.b.indexOf(state.b[0], 2);
  if (other >= 2) [state.b[1], state.b[other]] = [state.b[other], state.b[1]];
  else state.b[1] = state.b[0];
}
