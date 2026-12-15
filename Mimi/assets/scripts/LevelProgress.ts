import { levels } from './Levels';
import { getStored, setStored } from './Platform';

// One continuous campaign for the mainline: clear a level to unlock the next
// one. Progress is intentionally tiny and local (no account, no cloud).
export interface LevelProgress {
  /** Highest unlocked level number, 1..levels.length. */
  unlocked: number;
  /** Level number that the home Play button starts. */
  current: number;
  /** True once the last level has been cleared at least once. */
  completed: boolean;
}

export const LEVEL_PROGRESS_KEY = 'mimi.levels';
export const defaultLevelProgress = (): LevelProgress => ({ unlocked: 1, current: 1, completed: false });

const clampLevel = (n: number) => Math.max(1, Math.min(levels.length, Math.floor(Number(n) || 1)));

export function normalizeLevelProgress(raw: any): LevelProgress {
  const value = raw && typeof raw === 'object' ? raw : {};
  const completed = value.completed === true;
  const unlocked = clampLevel(value.unlocked);
  const current = Math.max(1, Math.min(unlocked, clampLevel(value.current)));
  return { unlocked, current, completed };
}

export function loadLevelProgress(): LevelProgress {
  return normalizeLevelProgress(getStored<any>(LEVEL_PROGRESS_KEY, defaultLevelProgress()));
}

export function saveLevelProgress(progress: LevelProgress): LevelProgress {
  const normalized = normalizeLevelProgress(progress);
  setStored(LEVEL_PROGRESS_KEY, normalized);
  return normalized;
}

/** Select an already unlocked level. Locked levels are ignored. */
export function selectLevel(index: number): LevelProgress {
  const progress = loadLevelProgress();
  const level = clampLevel(index + 1);
  if (level <= progress.unlocked) {
    progress.current = level;
    saveLevelProgress(progress);
  }
  return progress;
}

/**
 * Mark the current level as cleared. The next level becomes current (and
 * unlocked); clearing the last level marks the campaign complete.
 */
export function completeLevel(index: number): LevelProgress {
  const progress = loadLevelProgress();
  const level = clampLevel(index + 1);
  if (level >= levels.length) {
    progress.unlocked = levels.length;
    progress.current = levels.length;
    progress.completed = true;
  } else {
    progress.unlocked = Math.max(progress.unlocked, level + 1);
    progress.current = level + 1;
  }
  return saveLevelProgress(progress);
}

export function resetLevelProgress(): LevelProgress {
  return saveLevelProgress(defaultLevelProgress());
}
