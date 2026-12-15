import { col, SIDE } from './Board';
import type { Tone } from './Sound';

// Board clock in game milliseconds. A character swap delays combat only.
export const CLEAR = {
  press: 45,
  burst: 100,
  drop: 175,
  end: 320,
  stagger: 7,
  fall: 297,
  contact: 0.82,
  bounce: 6,
} as const;

// Indexed by the existing attack tier. Never derive damage or skill timing here.
export const levels = [
  { peak: 1.09, particles: 5, reach: 30, size: 23, pitch: 1, gain: 0.046 },
  { peak: 1.11, particles: 9, reach: 34, size: 26, pitch: 1.08, gain: 0.054 },
  { peak: 1.13, particles: 14, reach: 37, size: 30, pitch: 1.16, gain: 0.061 },
  { peak: 1.14, particles: 18, reach: 41, size: 33, pitch: 1.24, gain: 0.067 },
  { peak: 1.15, particles: 24, reach: 45, size: 36, pitch: 1.32, gain: 0.073 },
] as const;

const unit = (v: number) => Math.min(1, Math.max(0, v));
export function tileScale(t: number, k: number) {
  if (t < CLEAR.press) {
    const u = Math.sin((Math.PI / 2) * (t / CLEAR.press));
    return { x: 1 + 0.035 * u, y: 1 - 0.14 * u };
  }
  const peak = levels[k].peak;
  if (t < CLEAR.burst) {
    const u = 1 - ((CLEAR.burst - t) / (CLEAR.burst - CLEAR.press)) ** 2;
    return { x: 1.035 + (peak - 1.035) * u, y: 0.86 + (peak - 0.86) * u };
  }
  const z = peak * (1 - unit((t - CLEAR.burst) / (CLEAR.drop - CLEAR.burst)) ** 1.55);
  return { x: z, y: z };
}

export function dropOffset(t: number, i: number, from: number, cell: number) {
  const q = unit((t - CLEAR.drop - col(i) * CLEAR.stagger) / CLEAR.fall);
  if (q >= 1) return 0;
  if (q < CLEAR.contact) return ((from - i) / SIDE) * cell * (1 - (q / CLEAR.contact) ** 1.85);
  return CLEAR.bounce * Math.sin(((q - CLEAR.contact) / (1 - CLEAR.contact)) * Math.PI);
}

export function firstLanding(group: number[]) {
  let first = SIDE;
  for (const i of group) first = Math.min(first, col(i));
  return CLEAR.drop + first * CLEAR.stagger + CLEAR.fall * CLEAR.contact;
}

// Crossings are evaluated exactly once per simulation step, even at half speed.
// Do not pre-schedule future notes on the independent WebAudio clock.
export function clearSounds(prev: number, t: number, k: number, group: number[], tone: Tone) {
  if (prev >= CLEAR.drop + CLEAR.fall + SIDE * CLEAR.stagger) return;
  const { pitch, gain } = levels[k];
  if (prev < 0 && t >= 0) tone(0, 460, 300, 0.055, 0.034, 'sine');
  if (prev < CLEAR.press && t >= CLEAR.press) tone(0, 390, 690 * pitch, 0.07, gain * 0.7, 'sine');
  if (prev < CLEAR.burst && t >= CLEAR.burst) {
    tone(0, 870 * pitch, 185, 0.115, gain, 'sine');
    if (k >= 2) tone(0, 370 * pitch, 95, 0.09, gain * 0.55, 'triangle');
  }
  if (prev < CLEAR.drop && t >= CLEAR.drop) tone(0, 784 * pitch, 1046 * pitch, 0.105, gain * 0.42, 'sine');
  if (t >= CLEAR.drop + CLEAR.fall * CLEAR.contact) {
    const landing = firstLanding(group);
    if (prev < landing && t >= landing) tone(0, 270, 116, 0.068, 0.023, 'triangle');
  }
}
