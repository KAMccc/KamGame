import { Board, SIDE, ids, row, col, options, fresh, randomCat, group, randomUnit } from './Board';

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
// First-pass mainline move budgets are deliberately generous: the routes in
// tests/level-routes.cjs leave at least 10 spare moves and never tap the owl.
export const levels: Level[] = [
  {
    seed: 35,
    moves: 15,
    goal: 'boxes',
    boxes: [20, 24, 38, 40, 42, 56, 60],
    ice: [],
    fish: [],
    rocks: [],
    rabbit: 28,
  },
  {
    seed: 2,
    moves: 15,
    goal: 'ice',
    boxes: [],
    ice: [21, 22, 23, 31, 40, 49, 57, 58, 59],
    fish: [],
    rocks: [],
    owl: 52,
  },
  { seed: 9, moves: 17, goal: 'fish', boxes: [], ice: [], fish: [37, 31, 43], rocks: [] },
  {
    seed: 9,
    moves: 17,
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
    moves: 21,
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
  {
    seed: 3,
    moves: 21,
    goal: 'ice',
    boxes: [],
    ice: [20, 21, 29, 30, 40, 41, 49, 50, 60, 61, 69, 70],
    fish: [],
    rocks: [],
    owl: 23,
    rabbit: 39,
  },
  {
    seed: 19,
    moves: 17,
    goal: 'boxes',
    boxes: [21, 22, 23, 29, 33, 38, 42, 47, 51, 56, 57, 58],
    ice: [31, 40, 49],
    fish: [],
    rocks: [13, 67],
    rabbit: 30,
  },
  {
    seed: 5,
    moves: 17,
    goal: 'fish',
    boxes: [46, 50, 61],
    ice: [45, 53],
    fish: [28, 32, 43],
    rocks: [13, 17, 31, 35, 47, 51, 67],
    rabbit: 49,
  },
  {
    seed: 2,
    moves: 22,
    goal: 'damage',
    damage: 130,
    bonus: 25,
    boxes: [37, 40, 43],
    ice: [46, 49, 52],
    fish: [28, 31, 34],
    rocks: [20, 29, 38, 47, 56, 24, 33, 42, 51, 60],
    owl: 76,
    rabbit: 39,
  },
  {
    seed: 6,
    moves: 20,
    goal: 'fish',
    boxes: [48, 50, 61],
    ice: [57, 59, 70],
    fish: [23, 39, 41, 43],
    rocks: [10, 11, 17, 28, 34, 46, 64],
    owl: 12,
    rabbit: 49,
  },
  {
    seed: 4,
    moves: 22,
    goal: 'damage',
    damage: 150,
    boxes: [],
    ice: [32, 41, 50],
    fish: [],
    rocks: [29, 30, 31, 33, 34, 35, 47, 48, 49, 51, 52, 53],
    owl: 76,
    rabbit: 59,
  },
  {
    seed: 1,
    moves: 16,
    goal: 'boxes',
    boxes: [20, 21, 23, 24, 30, 31, 32, 41, 48, 49, 50, 56, 58, 60],
    ice: [22, 28, 34, 38, 42, 52],
    fish: [],
    rocks: [14, 26, 68, 74],
    rabbit: 40,
  },
  {
    seed: 3,
    moves: 21,
    goal: 'ice',
    boxes: [31, 41],
    ice: [20, 21, 22, 23, 24, 29, 33, 38, 42, 47, 51, 56, 57, 58, 59, 60],
    fish: [],
    rocks: [13, 67],
    owl: 40,
    rabbit: 49,
  },
  {
    seed: 5,
    moves: 18,
    goal: 'fish',
    boxes: [55, 61, 67],
    ice: [18, 26, 72],
    fish: [22, 49, 37, 43],
    rocks: [13, 45, 53, 80],
    rabbit: 56,
  },
  {
    seed: 17,
    moves: 18,
    goal: 'boxes',
    boxes: [20, 21, 22, 23, 24, 29, 33, 38, 42, 47, 51, 56, 57, 58, 59, 60],
    ice: [30, 32, 40, 49],
    fish: [],
    rocks: [28, 34, 46, 52],
    rabbit: 31,
  },
  {
    seed: 7,
    moves: 17,
    goal: 'fish',
    boxes: [56, 60],
    ice: [65, 69],
    fish: [20, 47, 24, 51],
    rocks: [9, 17, 30, 32, 48, 50, 75, 77],
    owl: 13,
    rabbit: 57,
  },
  {
    seed: 9,
    moves: 21,
    goal: 'ice',
    boxes: [28, 34],
    ice: [12, 13, 14, 21, 22, 23, 37, 38, 39, 40, 41, 42, 48, 49, 50, 57, 58, 59],
    fish: [],
    rocks: [18, 26, 54, 62],
    owl: 4,
    rabbit: 67,
  },
  {
    seed: 6,
    moves: 23,
    goal: 'damage',
    damage: 170,
    bonus: 40,
    boxes: [30, 32, 49],
    ice: [48, 50, 58],
    fish: [21, 23, 40],
    rocks: [20, 24, 29, 33, 36, 44, 45, 53],
    owl: 76,
    rabbit: 39,
  },
  {
    seed: 9,
    moves: 18,
    goal: 'boxes',
    boxes: [22, 31, 38, 39, 40, 41, 42, 49, 20, 24, 56, 60, 66, 68, 36, 44, 58, 74],
    ice: [13, 15, 67, 69],
    fish: [],
    rocks: [0, 8, 72, 80],
    rabbit: 30,
  },
  {
    seed: 8,
    moves: 23,
    goal: 'damage',
    damage: 200,
    bonus: 40,
    boxes: [31, 39, 40, 41, 56],
    ice: [48, 49, 50, 58, 60],
    fish: [22, 30, 32],
    rocks: [18, 26, 36, 44, 54, 62, 74, 78],
    owl: 12,
    rabbit: 67,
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
  used = -1;
  action: Piece | undefined;
  // Dev previews can open the attack showcase from a level and return to the
  // same board. Keep the level-side state with the saved board snapshot.
  snapshot() {
    return {
      index: this.index,
      ice: Array.from(this.ice),
      cracked: this.cracked.slice(),
      opened: this.opened.slice(),
      caught: this.caught.slice(),
      spawned: Array.from(this.spawned),
      fishCount: this.fishCount,
      boxCount: this.boxCount,
      bonus: this.bonus,
      shuffled: this.shuffled,
      used: this.used,
      action: this.action,
    };
  }
  restore(snapshot: ReturnType<LevelRun['snapshot']>) {
    this.index = snapshot.index;
    this.ice = new Set(snapshot.ice);
    this.cracked = snapshot.cracked.slice();
    this.opened = snapshot.opened.slice();
    this.caught = snapshot.caught.slice();
    this.spawned = new Set(snapshot.spawned);
    this.fishCount = snapshot.fishCount;
    this.boxCount = snapshot.boxCount;
    this.bonus = snapshot.bonus;
    this.shuffled = snapshot.shuffled;
    this.used = snapshot.used;
    this.action = snapshot.action;
  }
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
    this.used = -1;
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
      const colors = [0, 1, 2, 3].filter((cat) => s.b.includes(cat));
      if (!colors.length) return;
      const cat = colors[Math.floor(randomUnit(s) * colors.length)];
      const target = ids.find((j) => s.b[j] === cat);
      if (target === undefined) return;
      this.used = i;
      this.action = 'owl';
      return { i: target, cells: ids.filter((j) => s.b[j] === cat) };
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
