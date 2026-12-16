import type { GameAudio } from './AudioBank';
import { CLEAR, firstLanding, clearSounds } from './ClearFeedback';
import type { Attack } from './Session';
import type { Tone } from './Sound';
import type { LevelRun } from './Levels';
import { marks } from './Catalog';

export const attackParts = marks.map((cat, c) =>
  cat.map((times, k) => {
    const points = [95];
    if (k === 4) points.push(630, 1240);
    if (c === 1 && k === 1) points.push(297);
    for (const hit of times) {
      if (hit - 109 - points[points.length - 1] >= 45) points.push(hit - 109);
      points.push(hit);
    }
    return points;
  })
);

// Crossings belong to the simulation clock. A swap holds back only the
// character. The last board cue follows the actual leftmost moving column.
export function actionSounds(
  audio: GameAudio | undefined,
  a: Attack,
  run: LevelRun | undefined,
  prev: number,
  now: number,
  tone: Tone
) {
  const crossed = (t: number) => prev < t && now >= t;
  const k = a.k;
  if (prev < 500) {
    const landing = firstLanding(a.g);
    const board = [0, CLEAR.press, CLEAR.burst, CLEAR.drop, landing];
    const cuts = [0, 45, 100, 175, 419];
    if (!audio) clearSounds(prev, now, k, a.g, tone);
    else
      for (let i = 0; i < board.length; i++) {
        if (crossed(board[i]) && !audio.cue('pop' + k, 0.72, cuts[i], cuts[i + 1] || 0))
          clearSounds(board[i] - 0.01, board[i], k, a.g, tone);
      }
    if (audio && run) {
      if (crossed(0) && (run.action === 'rabbit' || run.action === 'owl')) audio.cue(run.action, 0.66);
      if (crossed(CLEAR.drop)) {
        if (run.opened.length) audio.cue('box', run.cracked.length ? 0.4 : 0.62);
        if (run.cracked.length) audio.cue('ice', 0.57);
      }
      if (crossed(490) && run.caught.length) audio.cue('fish', 0.67);
    }
    if (a.delay && crossed(52)) audio?.cue('swap', 0.24);
  }
  const parts = attackParts[a.cat][k];
  if (audio)
    for (let i = 0; i < parts.length; i++) {
      if (crossed(a.delay + parts[i])) {
        a.sampled = audio.cue('cat' + a.cat + k, 0.91, parts[i], parts[i + 1] || 0);
      }
    }
}
