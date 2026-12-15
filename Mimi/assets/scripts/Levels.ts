import { Board, SIDE, ids, row, col, options, fresh, randomCat, group } from './Board';

type Goal = 'boxes' | 'ice' | 'fish' | 'damage';
export interface Level {
  seed: number;
  moves: number;
  goal: Goal;
  damage?: number;
  boxes: number[];
  ice: number[];
  fish: number[];
  rocks: number[];
  bonus?: number;
  owl?: number;
  rabbit?: number;
}

// Positions are zero-based, row-major. Seeds advance through fresh() before refill.
export const levels: Level[] = [
  {
    seed: 35,
    moves: 8,
    goal: 'boxes',
    boxes: [20, 24, 38, 40, 42, 56, 60],
    ice: [],
    fish: [],
    rocks: [],
    rabbit: 28,
  },
  {
    seed: 2,
    moves: 9,
    goal: 'ice',
    boxes: [],
    ice: [21, 22, 23, 31, 40, 49, 57, 58, 59],
    fish: [],
    rocks: [],
    owl: 52,
  },
  { seed: 9, moves: 12, goal: 'fish', boxes: [], ice: [], fish: [37, 31, 43], rocks: [] },
  {
    seed: 9,
    moves: 9,
    goal: 'damage',
    damage: 90,
    boxes: [],
    ice: [],
    fish: [],
    rocks: [13, 22, 31, 37, 38, 39, 41, 42, 43, 49, 58, 67],
    owl: 52,
  },
  {
    seed: 5,
    moves: 12,
    goal: 'damage',
    damage: 140,
    bonus: 30,
    boxes: [37, 40, 43, 55, 61],
    ice: [30, 32, 48, 50],
    fish: [28, 22, 34],
    rocks: [29, 33, 47, 51],
    owl: 80,
    rabbit: 41,
  },
];

export type Piece = 'box' | 'rock' | 'fish' | 'owl' | 'rabbit';
const kinds: Piece[] = ['box', 'rock', 'fish', 'owl', 'rabbit'];
// Every non-cat has a unique negative ID, so the normal flood fill never joins obstacles.
export const piece = (id: number): Piece | undefined =>
  id < 0 ? kinds[Math.floor((-id - 1) / 100)] : undefined;
const token = (kind: Piece, i: number) => -(kinds.indexOf(kind) * 100 + i + 1);
export function neighbours(i: number) {
  return [i - SIDE, i + SIDE, i - 1, i + 1].filter(
    (j) => j >= 0 && j < ids.length && Math.abs(row(i) - row(j)) + Math.abs(col(i) - col(j)) === 1
  );
}

export class LevelRun {
  index = 0;
  get level() {
    return levels[this.index];
  }
  ice = new Set<number>();
  cracked: number[] = [];
  opened: number[] = [];
  caught: number[] = [];
  spawned = new Set<number>();
  fishCount = 0;
  boxCount = 0;
  bonus = 0;
  shuffled = false;
  selected = -1;
  used = -1;
  action: Piece | undefined;
  reset(s: Board) {
    const l = this.level;
    s.seed = l.seed;
    fresh(s);
    const used = new Set<number>();
    for (const [kind, cells] of [
      ['rock', l.rocks],
      ['box', l.boxes],
      ['fish', l.fish],
      ['ice', l.ice],
      ['rabbit', l.rabbit === undefined ? [] : [l.rabbit]],
      ['owl', l.owl === undefined ? [] : [l.owl]],
    ] as const) {
      for (const i of cells) {
        if (!ids.includes(i) || used.has(i)) throw Error('Invalid level cell ' + i);
        used.add(i);
        if (kind !== 'ice') s.b[i] = token(kind, i);
      }
    }
    for (const f of l.fish)
      if (l.rocks.some((r) => col(r) === col(f) && r > f)) throw Error('Blocked fish exit');
    this.ice = new Set(l.ice);
    this.selected = this.used = -1;
    this.action = undefined;
    this.fishCount = this.boxCount = 0;
    this.begin();
    s.round = this.index + 1;
    s.moves = l.moves;
    s.max = l.goal === 'damage' ? l.damage : l[l.goal].length;
    s.hp = s.max;
    this.ensurePlayable(s);
  }
  private begin() {
    this.cracked = [];
    this.opened = [];
    this.caught = [];
    this.spawned.clear();
    this.bonus = 0;
    this.shuffled = false;
  }
  ensurePlayable(s: Board) {
    if (options(s).length) return;
    // Supply a valid pair without moving an obstacle, fish or ice layer.
    for (const i of ids) {
      if (s.b[i] < 0) continue;
      const j = neighbours(i).find((k) => s.b[k] >= 0);
      if (j !== undefined) {
        s.b[j] = s.b[i];
        this.shuffled = true;
        return;
      }
    }
    throw Error('Level has no adjacent cat slots');
  }
  private area(i: number) {
    return ids.filter((j) => Math.abs(row(i) - row(j)) <= 1 && Math.abs(col(i) - col(j)) <= 1);
  }
  resolve(s: Board, i: number) {
    this.used = -1;
    this.action = undefined;
    const kind = piece(s.b[i]);
    if (kind === 'owl') {
      this.selected = this.selected === i ? -1 : i;
      return;
    }
    if (this.selected >= 0) {
      if (s.b[i] < 0) return;
      this.used = this.selected;
      this.selected = -1;
      this.action = 'owl';
      return { i, cells: ids.filter((j) => s.b[j] === s.b[i]) };
    }
    if (kind === 'rabbit') {
      const cells = this.area(i).filter((j) => s.b[j] >= 0);
      if (!cells.length) return;
      this.used = i;
      this.action = 'rabbit';
      return { i: cells[0], cells };
    }
    if (s.b[i] < 0) return;
    const cells = group(s.b, i);
    if (cells.length >= 2) return { i, cells };
  }
  remaining(s: Board, damage: number, last: boolean) {
    const goal = this.level.goal;
    if (goal === 'damage') return Math.max(0, s.hp - damage - (last ? this.bonus : 0));
    if (!last) return s.hp;
    if (goal === 'ice') return this.ice.size;
    return s.max - (goal === 'fish' ? this.fishCount : this.boxCount);
  }
  drop(s: Board, cells: number[]) {
    this.begin();
    const out = new Set<number>();
    if (this.used >= 0) out.add(this.used);
    if (this.action === 'rabbit') {
      for (const i of this.area(this.used))
        if (piece(s.b[i]) === 'box') {
          out.add(i);
          this.opened.push(i);
        }
    }
    for (const i of cells) {
      if (this.ice.delete(i)) this.cracked.push(i);
      else out.add(i);
      if (this.action !== 'rabbit')
        for (const j of neighbours(i))
          if (piece(s.b[j]) === 'box' && !out.has(j)) {
            out.add(j);
            this.opened.push(j);
          }
    }
    this.boxCount += this.opened.length;
    const from = ids.slice(),
      old = s.b.slice();
    // Resolve each open column segment independently. A newly thawed cat stays put this turn.
    const settle = (slots: number[]) => {
      if (!slots.length) return;
      const src = slots.filter((i) => !out.has(i));
      if (row(slots[0]) === SIDE - 1) {
        while (src.length && piece(old[src[0]]) === 'fish') this.caught.push(src.shift());
      }
      const internal = row(slots[slots.length - 1]) !== 0;
      slots.forEach((i, k) => {
        if (k < src.length) {
          s.b[i] = old[src[k]];
          from[i] = src[k];
        } else {
          s.b[i] = randomCat(s);
          if (internal) this.spawned.add(i);
          else from[i] = i - SIDE * (slots.length - src.length);
        }
      });
    };
    for (let x = 0; x < SIDE; x++) {
      let slots: number[] = [];
      for (let i = ids.length - SIDE + x; i >= 0; i -= SIDE) {
        const kind = piece(old[i]);
        if (
          kind === 'rock' ||
          (kind === 'box' && !out.has(i)) ||
          this.ice.has(i) ||
          this.cracked.includes(i)
        ) {
          settle(slots);
          slots = [];
        } else slots.push(i);
      }
      settle(slots);
    }
    this.fishCount += this.caught.length;
    if (this.caught.length && this.fishCount === this.level.fish.length) this.bonus = this.level.bonus || 0;
    return from;
  }
}
