import { durations, marks, tierSizes } from './Catalog';
import { pickCell } from './Grid';
import { actionSounds } from './AudioCues';
import type { GameAudio } from './AudioBank';
import {
  SIDE,
  ids,
  row,
  shuffle,
  toolCells,
  options,
  group,
  drop,
  fresh,
  which,
  damage,
  Board,
} from './Board';
import type { Tone } from './Sound';
import type { LevelRun } from './Levels';

interface Hit {
  t: number;
  d: number;
  done: boolean;
  hp0?: number;
  settledAt?: number;
  cast?: boolean;
}
export interface Attack {
  old: number[];
  g: number[];
  cat: number;
  before: number;
  delay: number;
  k: number;
  hits: Hit[];
  i: number;
  from: number[];
  t: number;
  d: number;
  prev: number;
  slam: boolean;
  sampled?: boolean;
  began?: boolean;
  dive?: boolean;
  chime?: boolean;
  fall?: boolean;
}
const focus = Math.floor(SIDE / 2) * (SIDE + 1);
// Every prefix is connected. The preview must trigger exactly its tier size.
const previewCells = [
  0,
  1,
  SIDE,
  SIDE + 1,
  -1,
  SIDE - 1,
  -SIDE,
  1 - SIDE,
  2,
  SIDE + 2,
  2 * SIDE,
  2 * SIDE + 1,
].map((d) => focus + d);
const opening = [
  '223311023',
  '203001213',
  '223011332',
  '123331021',
  '222013312',
  '320133203',
  '010221301',
  '313020122',
  '100332010',
]
  .join('')
  .split('')
  .map(Number);

export interface SessionOptions {
  levels?: LevelRun;
  garden?: boolean;
  sound?: boolean;
  playTone?: Tone;
  audio?: GameAudio;
  victoryCue?: () => 'win' | 'end' | 'unlock';
  onSoundChange?: (on: boolean) => void;
  onIdleReset?: () => void;
  trace?: (event: string, data?: any) => void;
}

// One source of truth for board state, input, skill timing and settlement.
// No Canvas, Cocos or WeChat objects are needed to advance a match.
export function createSession(opts: SessionOptions = {}) {
  const levels = opts.levels;
  const trace = opts.trace;
  const audio = opts.audio;
  let unlockAt = -1;
  const cue = (id: string, volume?: number) => sound && audio?.cue(id, volume);
  function finishLoss() {
    over = '再试一次';
    queue = -1;
    audio?.mix('result');
    cue('lose', 0.86);
  }
  function stepFeedback() {
    if (levels && s.moves === 3 && !won && !over) cue('low', 0.46);
  }
  function pause(on: boolean) {
    paused = on;
    audio?.mix(on ? 'paused' : attack?.k === 4 ? 'ultimate' : 'normal');
    cue(on ? 'pause' : 'resume');
  }
  let active = 1;
  let stock = [3, 3, 2, 2],
    tool = -1,
    target = -1,
    won = false,
    wonAt = 0,
    winnerCat = -1,
    shuffledAt = -5000;
  let flowers = Array(10).fill(-5000);
  function resetWave() {
    stock = [3, 3, 2, 2];
    tool = -1;
    target = -1;
    won = false;
    wonAt = 0;
    unlockAt = -1;
    winnerCat = -1;
    queue = -1;
    shuffledAt = -5000;
    flowers = Array(10).fill(-5000);
  }
  function nextWave() {
    if (!won || levels) return;
    resetWave();
    s.round++;
    s.hp = s.max;
    if (!options(s).length) refill(s, true);
    started = now;
    badtime = -5000;
    opts.onIdleReset?.();
    audio?.scene('play');
    if (!cue('ok')) tone(0, 660, 880, 0.15, 0.12);
  }
  function shuffleLevelCats(state: Board) {
    const movable = ids.filter((i) => state.b[i] >= 0);
    if (!movable.length) return false;
    const old = state.b.slice();
    for (let trial = 0; trial < 64; trial++) {
      const values = movable.map((i) => old[i]);
      for (let i = values.length - 1; i > 0; i--) {
        state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
        const j = Math.floor((state.seed / 4294967296) * (i + 1));
        const swap = values[i];
        values[i] = values[j];
        values[j] = swap;
      }
      const b = old.slice();
      movable.forEach((idx, k) => {
        b[idx] = values[k];
      });
      if (b.some((value, i) => value !== old[i]) && options({ ...state, b }).length) {
        state.b = b;
        return true;
      }
    }
    return false;
  }
  function chooseTool(index: number) {
    if (attack || over || won || showing || paused || !free) return;
    if (!stock[index]) {
      cue('deny');
      return;
    }
    if (levels && (!s.moves || !s.hp)) return;
    target = -1;
    badtime = -5000;
    started = now;
    tool = tool === index ? -1 : index;
    if (tool === 0) {
      // In the campaign, fixed boxes, ice, fish, rocks and partners stay put;
      // only ordinary cats are shuffled. Using the tool costs one step.
      const shuffled = levels ? shuffleLevelCats(s) : shuffle(s);
      if (shuffled) {
        stock[0]--;
        s.turn++;
        shuffledAt = now;
        if (!cue('shuffle')) tone(0, 290, 810, 0.17, 0.13);
        if (levels) {
          levels.used = -1;
          levels.action = undefined;
          s.moves--;
          if (!s.moves) finishLoss();
          else stepFeedback();
        }
      }
      tool = -1;
    } else if (!cue(tool === -1 ? 'cancel' : 'select')) tone(0, 550, tool === -1 ? 330 : 720, 0.07, 0.07);
  }
  function aim(i: number) {
    if (tool > 0 && !paused && !attack && !won) target = i;
  }
  let now = 0,
    attack: Attack | null = null,
    s: Board,
    started = 0,
    auto = false,
    paused = false,
    rate = 1,
    over = '',
    wrong = -1,
    badtime = -5000,
    next = 0,
    sound = opts.sound !== false,
    queue = -1,
    stage = -1,
    showing = false;
  let selected = 1,
    saved: {
      s: Board;
      active: number;
      stock: number[];
      flowers: number[];
      level?: ReturnType<LevelRun['snapshot']>;
    } | null = null;
  let free = true,
    swapNum = 0;
  function tone(
    when: number,
    f: number,
    to: number,
    d: number,
    volume: number,
    wave: OscillatorType = 'sine'
  ) {
    if (sound) opts.playTone?.(when, f, to, d, volume, wave);
  }
  function refill(state: Board, first = false) {
    // Keep all four cats available and provide a large group on a fresh sandbox board.
    for (let n = 0; n < 1300; n++) {
      fresh(state);
      const choices = options(state),
        best = choices[0].g.length;
      if (
        best >= (first ? 8 : 4) &&
        best <= (first ? 12 : 6) &&
        new Set(choices.map((x) => state.b[x.i])).size === 4
      )
        return;
    }
  }
  function init(sandbox = free) {
    resetWave();
    free = levels ? true : sandbox;
    saved = null;
    rate = 1;
    s = {
      b: opening.slice(),
      seed: 56,
      hp: 0,
      max: free ? 60 : 24,
      moves: 6,
      turn: 0,
      round: 1,
    };
    s.hp = s.max;
    levels?.reset(s);
    audio?.scene(levels?.level.goal === 'damage' ? 'rush' : 'play');
    if (!free) refill(s);
    active = free ? 2 : 1;
    selected = active;
    auto = false;
    paused = false;
    attack = null;
    started = now;
    over = '';
    badtime = -5000;
    queue = -1;
    stage = -1;
    showing = false;
    opts.onIdleReset?.();
  }
  function resumePlay() {
    const old = saved;
    init(free);
    if (old) {
      s = old.s;
      stock = old.stock;
      flowers = old.flowers;
      active = selected = old.active;
      if (old.level && levels) levels.restore(old.level);
      opts.onIdleReset?.();
    }
  }
  function prepare(k: number, continuous = false, n = tierSizes[k], cat = selected) {
    audio?.scene(levels?.level.goal === 'damage' ? 'rush' : 'play');
    if (!showing) saved = { s, active, stock, flowers, level: levels ? levels.snapshot() : undefined };
    tool = target = -1;
    stage = k;
    showing = true;
    auto = continuous;
    active = selected = cat;
    attack = null;
    queue = -1;
    started = now;
    badtime = -5000;
    next = now + 380;
    opts.onIdleReset?.();
    const g = previewCells.slice(0, n);
    s = {
      seed: 17091,
      hp: 36,
      max: 36,
      moves: 6,
      turn: 0,
      b: ids.map((i) => (g.includes(i) ? cat : (cat + 1 + ((i * 5 + row(i)) % 3)) % 4)),
    };
  }
  function preview(k: number) {
    trace?.('preview', { k, attack: !!attack, paused, over });
    prepare(k);
    start(focus);
  }
  function setSound(on: boolean) {
    sound = !!on;
    opts.onSoundChange?.(sound);
    if (sound) cue('muteoff');
    else unlockAt = -1;
  }
  function toggleSound() {
    setSound(!sound);
  }
  function clickAt(x: number, y: number) {
    trace?.('click', {
      x,
      y,
      showing,
      attack: !!attack,
      paused,
      over,
      active,
      selected,
      b: s.b.join(''),
      seed: s.seed,
    });
    if (paused) {
      pause(false);
      return;
    }
    if (won) return;
    if (over) {
      if (levels) return;
      init();
      return;
    }
    if (x > 444 && y < 78) {
      pause(true);
      return;
    }
    if (!showing && attack?.k === 4 && now - attack.t - attack.delay < 1745) return;
    if (showing) {
      if (y >= 970) {
        if (x < 132) {
          if (auto) auto = false;
          else {
            prepare(0, true);
            start(focus);
          }
        } else if (x < 261) rate = rate === 1 ? 0.5 : 1;
        else if (x < 387) resumePlay();
        else toggleSound();
      } else if (y >= 905) preview(Math.max(0, Math.min(4, Math.floor((x - 8) / 101))));
      else if (y >= 852) {
        selected = Math.max(0, Math.min(3, Math.floor((x - 8) / 127)));
        preview(stage);
      } else if (!attack) {
        if (y > 400 && y < 849) {
          resumePlay();
        } else preview(stage);
      }
      return;
    }
    if (y >= 944) {
      if (levels) return;
      if (x >= 416) {
        toggleSound();
        return;
      }
      if (attack) return;
      if (x < 163) {
        selected = active;
        preview(1);
      } else if (x < 283) {
        if (!free) init(false);
        else {
          s.seed = (Date.now() + ++swapNum * 239967) >>> 0;
          refill(s, true);
          started = now;
          badtime = -5000;
        }
      } else init(!free);
      return;
    }
    const i = pickCell(x, y);
    if (i < 0) return;
    if (levels && (!s.moves || !s.hp)) return;
    if (!attack && tool > 0) {
      let forced = toolCells(tool, i);
      if (levels) {
        // Tools target an ordinary (or iced) cat. Special pieces in the area
        // are left in place; boxes beside a cleared cat open through the
        // normal level settlement.
        if (s.b[i] < 0) return;
        forced = forced.filter((j) => s.b[j] >= 0);
        if (!forced.length) return;
        levels.used = -1;
        levels.action = undefined;
      }
      cue(['', 'hammer', 'row', 'col'][tool], 0.68);
      stock[tool]--;
      tool = target = -1;
      start(i, forced);
      return;
    }
    if (!attack) start(i);
    else if (now - attack.t >= 520 && queue === -1 && (free || (s.moves > 0 && attack.prev > attack.d))) {
      if (group(s.b, i).length >= 2) queue = i;
      else {
        wrong = i;
        badtime = now;
      }
    }
  }

  function start(i: number, forced?: number[]) {
    trace?.('start.begin', {
      i,
      attack: !!attack,
      paused,
      over,
      active,
      selected,
      b: s.b.join(''),
      seed: s.seed,
    });
    const levelActive = !!levels && !showing;
    if (attack || paused || over || won || (levelActive && (!s.moves || !s.hp || !ids.includes(i)))) return;
    if (levelActive && !forced) {
      const plan = levels!.resolve(s, i);
      if (!plan) {
        cue('miss', 0.45);
        if (s.b[i] < 0) return;
        wrong = i;
        badtime = now;
        return;
      }
      i = plan.i;
      forced = plan.cells;
    }
    const g = forced || group(s.b, i);
    trace?.('start.group', { i, len: g.length });
    if (!forced && g.length < 2) {
      wrong = i;
      badtime = now;
      if (!cue('miss', 0.45)) tone(0, 170, 90, 0.13, 0.085);
      return;
    }
    const old = s.b.slice(),
      cat = old[i],
      before = active,
      delay = cat === before ? 0 : 288;
    const k = Math.max(0, which(g.length)),
      from = levelActive ? levels!.drop(s, g) : drop(s, g),
      d = damage(g.length);
    active = cat;
    const times = marks[cat][k];
    const hits = times.map((t, j) => ({
      t,
      d: Math.floor((d * (j + 1)) / times.length) - Math.floor((d * j) / times.length),
      done: false,
    }));
    attack = { old, g, cat, before, delay, k, hits, i, from, t: now, d, prev: s.hp, slam: d >= 10 };
    trace?.('start.set', { i, k, delay, d, len: g.length, hits: hits.length });
    s.turn++;
    if (!free || levelActive) s.moves--;
    badtime = -5000;
    if (k === 4) audio?.mix('ultimate');
    if (sound) actionSounds(audio, attack, levelActive ? levels : undefined, -1, 0, tone);
  }
  function tick(dt: number) {
    if (paused) return;
    const previous = now;
    now += dt * rate;
    if (won && unlockAt >= 0 && now >= unlockAt) {
      unlockAt = -1;
      cue('unlock', 0.57);
    }
    if (attack) {
      const a = attack,
        t = now - a.t - a.delay,
        k = a.k;
      if (sound) actionSounds(audio, a, showing ? undefined : levels, previous - a.t, now - a.t, tone);
      // Legacy oscillator cues remain a fallback for hosts without sample playback.
      const attackTone: typeof tone = a.sampled ? () => {} : tone;
      if (t >= 95 && !a.began) {
        a.began = true;
        attackTone(0, active ? 160 : 91, active ? 670 : 322, k > 1 ? 0.39 : 0.15, 0.075, 'triangle');
        if (k === 4) {
          attackTone(0.08, 74, 145, 0.72, 0.13);
          attackTone(0.14, 330, 660, 0.62, 0.055);
        }
      }
      if (k === 1 && active === 1 && t >= 297 && !a.dive) {
        a.dive = true;
        attackTone(0, 1160, 192, 0.195, 0.089, 'triangle');
        attackTone(0.021, 708, 120, 0.19, 0.044);
      }
      if (k === 4 && t > 630 && !a.chime) {
        a.chime = true;
        (active === 3
          ? [523, 659, 784, 988, 1175, 1568]
          : active === 2
            ? [196, 294, 392, 587, 784, 1175]
            : active
              ? [392, 523, 659, 784, 1046, 1320]
              : [146, 196, 220, 294, 370, 440]
        ).forEach((f, i) => attackTone(0.074 * i, f, f * 1.015, 0.56, 0.08, active ? 'sine' : 'triangle'));
      }
      if (k === 4 && t > 1240 && !a.fall) {
        a.fall = true;
        attackTone(0, active ? 1150 : 740, 77, 0.35, 0.165, 'triangle');
      }
      a.hits.forEach((h, j) => {
        if (t >= h.t - 109 && !h.cast) {
          h.cast = true;
          attackTone(0, active ? 780 : 485, k === 2 && active ? 1150 : 106, 0.148, 0.086, 'triangle');
        }
        if (t < h.t || h.done) return;
        h.done = true;
        h.settledAt = t;
        h.hp0 = s.hp;
        s.hp =
          levels && !showing ? levels.remaining(s, h.d, j === a.hits.length - 1) : Math.max(0, s.hp - h.d);
        if (levels && !showing && j === a.hits.length - 1) {
          if (levels.bonus) cue('bonus', 0.52);
          else if (
            s.hp > 0 &&
            s.hp < h.hp0 &&
            levels.level.goal === 'damage' &&
            !levels.caught.length &&
            !levels.opened.length &&
            !levels.cracked.length
          )
            cue('goal', 0.3);
        }
        if (opts.garden && !showing && free) {
          const a0 = Math.floor((10 * (s.max - h.hp0)) / s.max);
          for (let n = a0; n < Math.floor((10 * (s.max - s.hp)) / s.max); n++)
            flowers[n] = now + 45 * (n - a0);
        }
        attackTone(0, active ? 217 : 142, 39, k === 4 ? 0.6 : 0.26, k === 4 ? 0.35 : 0.25);
        attackTone(0.008, active ? 947 + j * 120 : 548 + j * 35, active ? 306 : 97, 0.117, 0.12, 'triangle');
        if (active > 1) {
          const f = (active === 2 ? 502 : 803) * 1.13 ** j;
          attackTone(
            0.012,
            f,
            active === 2 ? f * 0.44 : f * 1.15,
            0.24,
            0.12,
            active === 2 ? 'triangle' : 'sine'
          );
        } else if (k === 2 || k === 3)
          attackTone(
            0.02,
            active ? [658, 784, 988, 1318][j] : 167,
            active ? [658, 784, 988, 1318][j] : 68,
            0.28,
            0.103
          );
        if (k === 4 || k === 1) {
          attackTone(0.063, 117, 32, 0.43, 0.21, 'triangle');
          attackTone(0.09, active ? 1568 : 295, active ? 784 : 71, 0.5, 0.08);
        }
      });
      if (t >= durations[active][k]) {
        if (k === 4) audio?.mix('normal');
        trace?.('attack.end', { k, t });
        attack = null;
        started = now;
        opts.onIdleReset?.();
        if (auto) {
          if (stage < 4) prepare(stage + 1, true);
          else {
            auto = false;
            stage = 4;
          }
        } else if (!showing) {
          if (free) {
            if (!s.hp) {
              if (opts.garden || levels) {
                won = true;
                wonAt = now;
                // Result art follows the cat that landed the final hit, never a random pick.
                winnerCat = active;
                queue = -1;
                audio?.mix('result');
                const win = opts.victoryCue?.() || 'win';
                if (win === 'unlock' && sound) unlockAt = now + 2020;
                if (!cue(win === 'end' ? 'end' : 'win', 0.91))
                  [523, 659, 784, 1046].forEach((hz, i) => tone(0.085 * i, hz, hz, 0.24, 0.09));
                return;
              }
              s.round++;
              s.hp = s.max;
            }
            if (levels) {
              if (!s.moves) {
                finishLoss();
              } else {
                levels.ensurePlayable(s);
                if (levels.shuffled) {
                  queue = -1;
                  cue('fix');
                }
                stepFeedback();
              }
            } else if (!options(s).length) refill(s, true);
          } else if (!s.hp || !s.moves) {
            over = s.hp ? '再试一次' : '庭院守住啦';
            queue = -1;
          } else if (!options(s).length) fresh(s);
        }
      }
    }
    if (!attack && !over && queue >= 0) {
      let i = queue;
      queue = -1;
      start(i);
    }
    if (!attack && auto && !over && now >= next) start(focus);
  }
  function key(code: string) {
    if (levels && code !== ' ' && code !== 'r' && code !== 'p') return;
    if (code === 'p' && !paused && !won && !attack && !over && !showing) {
      selected = active;
      preview(1);
      return;
    }
    if (code === 'c' && !attack && !paused && !showing) init(!free);
    if (code === ' ' && !over && !won) pause(!paused);
    if (code === 'r') init();
    if (code === 's') rate = rate === 1 ? 0.5 : 1;
  }
  const state = {
    get stock() {
      return stock;
    },
    get tool() {
      return tool;
    },
    get target() {
      return target;
    },
    get won() {
      return won;
    },
    get wonAt() {
      return wonAt;
    },
    get winnerCat() {
      return winnerCat;
    },
    get flowers() {
      return flowers;
    },
    get shuffledAt() {
      return shuffledAt;
    },
    get s() {
      return s;
    },
    get active() {
      return active;
    },
    get attack() {
      return attack;
    },
    get now() {
      return now;
    },
    get started() {
      return started;
    },
    get auto() {
      return auto;
    },
    get paused() {
      return paused;
    },
    get rate() {
      return rate;
    },
    get over() {
      return over;
    },
    get wrong() {
      return wrong;
    },
    get badtime() {
      return badtime;
    },
    get sound() {
      return sound;
    },
    get queue() {
      return queue;
    },
    get stage() {
      return stage;
    },
    get showing() {
      return showing;
    },
    get selected() {
      return selected;
    },
    get free() {
      return free;
    },
  };
  return {
    state,
    nextWave,
    chooseTool,
    togglePause() {
      if (paused) {
        pause(false);
        return;
      }
      if (won || over) return;
      pause(true);
    },
    aim,
    toggleSound,
    init,
    tick,
    clickAt,
    setSound,
    key,
    start,
    preview,
    setActive(id: number) {
      active = id;
      opts.onIdleReset?.();
    },
  };
}
