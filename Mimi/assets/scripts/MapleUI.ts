import type { Level, LevelRun } from './Levels';
import { goalNames, levelTips } from './LevelHints';

// Shared, renderer-independent model for the confirmed 枫林小径 UI. Both the
// native Cocos HUD (prefabs) and the browser Canvas fallback consume this so
// goal items, labels and hints never diverge from the settled match state.
export const MAPLE_IMAGE_NAMES = [
  'home_bg', 'energy', 'coin', 'crystal', 'gear', 'gift', 'wood', 'mush', 'bubble',
  'map', 'book', 'cape', 'shop', 'cat_cow', 'cat_ragdoll', 'cat_shadow', 'star',
  'toast_bg', 'panel', 'btn_round', 'btn_pill', 'white', 'lock', 'pause', 'mute', 'mute_off',
  'ears', 'box_goal', 'flower', 'ice_goal', 'sprout', 'fish_blue', 'fish_gold',
  'flame_tail', 'paw', 'monster_goal', 'bar_base', 'bar_fill', 'bar_rim', 'glow',
  'tool_shadow', 'check', 'wave', 'maple_left', 'maple_mid', 'maple_right', 'frost_left',
  'frost_mid', 'frost_right', 'river_left', 'river_mid', 'river_right', 'tool_0', 'tool_0_off',
  'tool_1', 'tool_1_off', 'tool_2', 'tool_2_off', 'tool_3', 'tool_3_off',
] as const;
export type MapleImageName = (typeof MAPLE_IMAGE_NAMES)[number];
// The baked resource/nav icons stay in the art bundle for 1.1, but the 1.0
// home does not instantiate energy/coin/crystal/gift/book/cape/shop entries:
// those systems arrive later with real state, not sample values.

export const MAPLE_TOOL_NAMES = ['重新打乱', '猫爪锤', '消一行', '消一列'];
export const MAPLE_TOOL_HINTS = [
  '已重新打乱',
  '猫爪锤 · 点选九宫格中心',
  '消一行 · 选择一行',
  '消一列 · 选择一列',
];

export const MAPLE_HOME_HITS = {
  settings: [335, 58, 50, 50],
  start: [63, 559, 264, 118],
  cats: [
    [17, 350, 153, 182],
    [202, 355, 169, 187],
  ],
  /** 1.0 exposes only the level map, centered; removed placeholder slots are not hit-testable. */
  nav: [[153.5, 709, 83, 90]],
} as const;

export const MAPLE_SELECTOR = {
  panel: [32, 90, 326, 548],
  titleY: 137,
  progressY: 164,
  gridX: 45,
  gridY: 170,
  cellW: 52,
  cellH: 48,
  gapX: 10,
  gapY: 16,
  close: [135, 558, 120, 44],
} as const;

export interface MapleBattleChromeState {
  paused?: boolean;
  won?: boolean;
  over?: unknown;
  showing?: boolean;
  ultimate?: boolean;
}

/**
 * Native BattleHUD visibility. The 10+ ultimate (k=4) paints a full-screen
 * scene; keep every HUD node hidden while it runs so buttons, goals and tools
 * can neither cover the scene nor stay tappable underneath it.
 */
export function mapleBattleHudVisible(state: MapleBattleChromeState) {
  return !state.paused && !state.won && !state.over && !state.showing && !state.ultimate;
}

export interface MapleViewState {
  s: { b: number[]; hp: number; max: number; moves: number; round?: number };
  stock: number[];
  tool: number;
  target: number;
  paused: boolean;
  won: boolean;
  over: string;
  sound: boolean;
  now: number;
  showing?: boolean;
  level?: LevelRun;
  levelProgress?: { unlocked: number; current: number; completed: boolean };
  victory?: any;
}

export interface MapleGoalStatus {
  kind: Level['goal'];
  bonus: number;
  bonusActive: boolean;
  direct: boolean;
  total: number;
  done: number;
  caught: number;
  fishTotal: number;
  complete: boolean;
  dense: boolean;
  fishOnly: boolean;
}

export function mapleGoalStatus(level: Level, run: Pick<LevelRun, 'fishCount' | 'bonus'>, s: { hp: number; max: number }): MapleGoalStatus {
  const total = s.max;
  const done = Math.max(0, Math.min(total, total - s.hp));
  const caught = Math.max(0, Math.min(level.fish.length, run.fishCount));
  const bonus = level.bonus || 0;
  const fishTotal = level.fish.length;
  const fishOnly = level.goal === 'fish';
  const direct = level.goal === 'damage' && done >= total && caught < fishTotal;
  const bonusActive = level.goal === 'damage' && bonus > 0 && caught >= fishTotal;
  return {
    kind: level.goal,
    bonus,
    bonusActive,
    direct,
    total,
    done,
    caught,
    fishTotal,
    complete: done >= total,
    dense: (level.goal === 'boxes' || level.goal === 'ice') && total > 9,
    fishOnly,
  };
}

export interface MapleGardenItem {
  x: number;
  y: number;
  size: number;
  angle: number;
  done: boolean;
}
export interface MapleBranchRow {
  y: number;
  width: number;
  height: number;
}
export interface MapleGardenGeometry {
  icy: boolean;
  per: number;
  rows: MapleBranchRow[];
  items: MapleGardenItem[];
  branchType: 'maple' | 'frost';
}

/** Goal-strip-local coordinates (0..390 x 0..75). */
export function mapleGardenGeometry(status: MapleGoalStatus): MapleGardenGeometry {
  const icy = status.kind === 'ice';
  const total = status.total;
  const dense = status.dense;
  const per = dense ? Math.ceil(total / 2) : total;
  const gap = dense ? Math.min(40, 312 / per) : icy ? 34 : 42;
  const size = dense ? 23 : icy ? 29.5 : 36;
  const rows: MapleBranchRow[] = [];
  const items: MapleGardenItem[] = [];
  const rowCount = dense ? 2 : 1;
  for (let r = 0; r < rowCount; r++) {
    const n = Math.min(total - r * per, per);
    if (n <= 0) continue;
    const base = dense ? 23 + r * 29 : 38;
    rows.push({
      y: base + (dense ? 4 : 5),
      width: dense ? 411 : icy ? 404 : 392,
      height: dense ? 33 : icy ? 53 : 62,
    });
    for (let j = 0; j < n; j++) {
      const i = j + r * per;
      const x = 195 + (j - (n - 1) * 0.5) * gap;
      const y = base + (dense ? 0 : 2) - Math.pow((x - 195) / 145, 2) * (dense ? 4 : 9);
      const done = i < status.done;
      items.push({
        x,
        y,
        size,
        angle: (j % 2 ? 1 : -1) * (0.025 + (j % 3) * 0.025) * (done ? 2 : 1),
        done,
      });
    }
  }
  return { icy, per, rows, items, branchType: icy ? 'frost' : 'maple' };
}

export interface MapleFishSlot {
  x: number;
  y: number;
  size: number;
  flip: boolean;
  active: boolean;
}
export function mapleFishGeometry(status: MapleGoalStatus): MapleFishSlot[] {
  const slots: MapleFishSlot[] = [];
  if (status.fishOnly) {
    const n = status.total;
    const gap = n === 4 ? 64 : 78;
      for (let i = 0; i < n; i++) {
        const x = 195 + (i - (n - 1) * 0.5) * gap;
        const y = 40 + Math.cos((x - 195) / 66) * 3.2;
        slots.push({ x, y, size: n === 4 ? 43 : 47, flip: i % 2 === 1, active: i < status.caught });
      }
  } else if (status.bonus > 0 && !status.direct) {
    const n = status.fishTotal;
    for (let i = 0; i < n; i++) {
      slots.push({
        x: 210 + (i - (n - 1) * 0.5) * 32,
        y: 20 + (i === 1 ? 1 : 0),
        size: 26,
        flip: false,
        active: i < status.caught,
      });
    }
  }
  return slots;
}

export interface MapleDamageGeometry {
  ratio: number;
  x0: number;
  x1: number;
  y: number;
  flameX: number;
  title: { text: string; x: number; y: number };
  bonusText: string;
  bonusGot: boolean;
  showBonus: boolean;
  showPaw: boolean;
  showMonster: boolean;
  showSpark: boolean;
}
export function mapleDamageGeometry(status: MapleGoalStatus): MapleDamageGeometry {
  const ratio = status.total ? Math.max(0, Math.min(1, status.done / status.total)) : 0;
  const x0 = 42;
  const x1 = 341;
  const x = x0 + (x1 - x0) * ratio;
  const mixed = status.bonus > 0 && !status.direct;
  const got = status.bonusActive;
  const title = mixed
    ? { text: `伤害 ${status.done}/${status.total}`, x: 90, y: 18 }
    : status.bonus > 0
      ? { text: `伤害 ${status.done}/${status.total}`, x: 195, y: 18 }
      : { text: `伤害  ${status.done} / ${status.total}`, x: 191.5, y: 17 };
  return {
    ratio,
    x0,
    x1,
    y: 47,
    flameX: x,
    title,
    bonusText: (got ? '已加 ' : '集齐 +') + status.bonus,
    bonusGot: got,
    showBonus: mixed,
    showPaw: status.done <= 0,
    showMonster: !status.complete,
    showSpark: status.complete,
  };
}

export function mapleGoalHint(index: number, run: LevelRun, state: { hp: number; max: number }) {
  const level = run.level;
  const status = mapleGoalStatus(level, run, state);
  const head = goalNames[level.goal] + ' ' + status.done + '/' + status.total;
  const tip = levelTips[index] || levelTips[0];
  const tail =
    status.bonus > 0 && !tip.includes('追加')
      ? status.bonusActive
        ? '，已加 ' + status.bonus
        : '，集齐鱼干追加 ' + status.bonus + ' 点'
      : '';
  return head + ' · ' + tip + tail;
}

export function mapleToolHint(tool: number, state: { stock: number[]; tool: number }) {
  if (tool < 0) return '';
  if (!state.stock[tool]) return '道具已用完';
  if (tool === 0) return MAPLE_TOOL_HINTS[0];
  return state.tool === tool ? MAPLE_TOOL_HINTS[tool] : '再点一次取消';
}

export const HOME_TEXT = {
  start: '出发',
  nav: ['关卡'],
} as const;
