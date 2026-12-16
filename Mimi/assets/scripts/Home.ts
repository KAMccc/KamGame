import type { Art } from './Art';
import { homePagePoint, type HomeLayout } from './HomeLayout';
import { levels } from './Levels';
import { loadLevelProgress, selectLevel } from './LevelProgress';
import {
  HOME_TEXT,
  MAPLE_HOME_HITS,
  MAPLE_SELECTOR,
  type MapleImageName,
} from './MapleUI';

type Ctx = CanvasRenderingContext2D;

export interface HomeOptions {
  onStart: () => void;
  cue?: (id: string) => void;
  soundOn: () => boolean;
  setSound: (on: boolean) => void;
  /** Continuous level campaign: Play uses the saved level and the first nav opens level select. */
  campaign?: boolean;
  fontFamily?: string;
  fontWeight?: string;
}

export interface HomeSnapshot {
  now: number;
  toast: string | null;
  toastUntil: number;
  selector: boolean;
  progress: { unlocked: number; current: number; completed: boolean };
  soundOn: boolean;
  cats: { active: boolean; activeUntil: number; progress: number }[];
}

export interface HomeApi {
  tick(dt: number): void;
  render(g: HomeLayout): void;
  press(rawX: number, rawY: number, g: HomeLayout): void;
  action(name: string, value?: number): void;
  reset(): void;
  snapshot(): HomeSnapshot;
  inspect(): {
    now: number;
    toast: string | null;
    cats: { name: string; active: boolean }[];
    selector: boolean;
    progress: { unlocked: number; current: number; completed: boolean };
  };
}

interface Cat {
  key: 'cow' | 'ragdoll';
  name: string;
  sprite: MapleImageName;
  cx: number;
  feetY: number;
  width: number;
  height: number;
  flip: boolean;
  period: number;
  phase: number;
}
const CATS: Cat[] = [
  {
    key: 'cow',
    name: '奶牛猫',
    sprite: 'cat_cow',
    cx: 94,
    feetY: 531,
    width: 153,
    height: (153 * 380) / 330,
    flip: false,
    period: 2900,
    phase: 0,
  },
  {
    key: 'ragdoll',
    name: '布偶猫',
    sprite: 'cat_ragdoll',
    cx: 287,
    feetY: 541,
    width: 169,
    height: (169 * 405) / 377,
    flip: true,
    period: 3300,
    phase: 1400,
  },
];
const STARS: [number, number, number][] = [
  [40, 148, 12], [59, 137, 8], [335, 126, 8], [304, 177, 9], [182, 349, 10], [352, 350, 10],
  [33, 562, 11], [45, 581, 6], [338, 614, 13], [356, 597, 7], [47, 633, 12], [176, 254, 7], [89, 205, 9],
];
const CAT_ACTION_MS = 1050;
const TOAST_MS = 2200;
// 1.0 home: only the real level-map entry remains, centered under the cats.
// The cats/wardrobe/shop slots and sample resource row are intentionally gone.
const NAV_ICONS: { key: MapleImageName; label: string; x: number; angle: number }[] = [
  { key: 'map', label: HOME_TEXT.nav[0], x: 195, angle: -5 },
];
const inside = (r: readonly number[], x: number, y: number) =>
  x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function createHome(c: Ctx, A: Art, opts: HomeOptions): HomeApi {
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'normal';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;
  let now = 0;
  let toast = '';
  let toastUntil = 0;
  let activeUntil = [0, 0];
  let selector = false;

  function notice(text: string) {
    toast = text;
    toastUntil = now + TOAST_MS;
  }

  function triggerCat(i: number) {
    if (i < 0 || i >= CATS.length || now < activeUntil[i]) return;
    activeUntil[i] = now + CAT_ACTION_MS;
    opts.cue?.(CATS[i].key === 'cow' ? 'cow' : 'doll');
  }

  function chooseLevel(index: number) {
    const progress = loadLevelProgress();
    if (index >= 0 && index < levels.length && index < progress.unlocked) {
      selectLevel(index);
      selector = false;
      opts.onStart();
    } else opts.cue?.('deny');
  }

  function action(name: string, value?: number) {
    if (selector) {
      if (name === 'selectorClose' || name === 'close') {
        selector = false;
        opts.cue?.('close');
        return;
      }
      if (name === 'level') {
        chooseLevel(Number(value));
        return;
      }
      // A tap outside the panel closes the map; taps on its background do nothing.
      if (name === 'outside') {
        selector = false;
        opts.cue?.('close');
      }
      return;
    }
    switch (name) {
      case 'settings':
        opts.setSound(!opts.soundOn());
        notice(opts.soundOn() ? '音效已开启' : '音效已关闭');
        return;
      case 'start':
        opts.onStart();
        return;
      case 'cat0':
        triggerCat(0);
        return;
      case 'cat1':
        triggerCat(1);
        return;
      case 'map':
        if (opts.campaign) {
          selector = true;
          opts.cue?.('open');
        }
        return;
    }
  }

  function press(rawX: number, rawY: number, g: HomeLayout) {
    const p = homePagePoint(g, rawX, rawY);
    const x = p.x,
      y = p.y;
    if (selector) {
      const [px, py, pw, ph] = MAPLE_SELECTOR.panel;
      if (inside(MAPLE_SELECTOR.close, x, y)) {
        action('selectorClose');
        return;
      }
      if (!(x >= px && x <= px + pw && y >= py && y <= py + ph)) {
        action('outside');
        return;
      }
      const col = Math.floor((x - MAPLE_SELECTOR.gridX) / (MAPLE_SELECTOR.cellW + MAPLE_SELECTOR.gapX));
      const row = Math.floor((y - MAPLE_SELECTOR.gridY) / (MAPLE_SELECTOR.cellH + MAPLE_SELECTOR.gapY));
      const index = row * 5 + col;
      const bx = MAPLE_SELECTOR.gridX + col * (MAPLE_SELECTOR.cellW + MAPLE_SELECTOR.gapX);
      const by = MAPLE_SELECTOR.gridY + row * (MAPLE_SELECTOR.cellH + MAPLE_SELECTOR.gapY);
      if (col >= 0 && col < 5 && row >= 0 && row < Math.ceil(levels.length / 5) && index < levels.length &&
          x >= bx && x <= bx + MAPLE_SELECTOR.cellW && y >= by && y <= by + MAPLE_SELECTOR.cellH)
        chooseLevel(index);
      return;
    }
    if (inside(MAPLE_HOME_HITS.settings, x, y)) return action('settings');
    if (inside(MAPLE_HOME_HITS.start, x, y)) return action('start');
    if (inside(MAPLE_HOME_HITS.cats[0], x, y)) return action('cat0');
    if (inside(MAPLE_HOME_HITS.cats[1], x, y)) return action('cat1');
    for (let i = 0; i < MAPLE_HOME_HITS.nav.length; i++)
      if (inside(MAPLE_HOME_HITS.nav[i], x, y)) return action('map');
  }

  function drawSprite(key: MapleImageName, cx: number, cy: number, w: number, h: number) {
    const img = A[key];
    if (!img) return;
    c.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  }

  // Width/height of a baked sprite as authored in tools/maple-ui-art.cjs
  // (includes any baked shadow padding). Kept here for the Canvas fallback.
  const DIM: Partial<Record<MapleImageName, [number, number]>> = {
    home_bg: [390, 844],
    gear: [47, 47], wood: [276, 126.74], mush: [126, 60.86], bubble: [48, 37.94], map: [67, 63.5],
    cat_shadow: [100, 32], star: [12, 13.7],
    toast_bg: [364, 40], panel: [346, 568], btn_round: [52, 48], btn_pill: [120, 44], lock: [14, 16],
  };
  const labelOutline = (text: string, x: number, y: number, size: number, fill: string, stroke: string, width: number, shadow = '') => {
    c.save();
    c.font = font(size);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (shadow) {
      c.shadowColor = shadow;
      c.shadowBlur = 3;
      c.shadowOffsetY = 2;
    }
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.strokeText(text, x, y);
    c.shadowColor = 'transparent';
    c.fillStyle = fill;
    c.fillText(text, x, y);
    c.restore();
  };

  function drawCat(i: number) {
    const cat = CATS[i];
    const busy = now < activeUntil[i];
    const progress = busy ? 1 - (activeUntil[i] - now) / CAT_ACTION_MS : 0;
    const breath = busy ? 0 : (1 - Math.cos((Math.PI * 2 * (now + cat.phase)) / cat.period)) / 2;
    const bounce = busy ? -12 * Math.sin(Math.PI * clamp(progress * (CAT_ACTION_MS / 360))) : 0;
    const img = A[cat.sprite];
    // ground shadow (baked radial sprite) follows the same local anchor as the CSS original
    c.save();
    c.globalAlpha = 0.95;
    drawSprite('cat_shadow', cat.cx, cat.feetY - 2, cat.width * 1.04, 32);
    c.restore();
    if (!img) return;
    c.save();
    c.translate(cat.cx, cat.feetY + bounce);
    c.scale(1 - 0.006 * breath, 1 + 0.019 * breath);
    if (cat.flip) c.scale(-1, 1);
    c.drawImage(img, -cat.width / 2, -cat.height, cat.width, cat.height);
    c.restore();
  }

  function drawBubble() {
    const img = A.bubble;
    if (!img) return;
    let pulse = 1;
    for (let i = 0; i < 2; i++) {
      if (now < activeUntil[i]) {
        const p = 1 - (activeUntil[i] - now) / 400;
        if (p > 0 && p < 1) pulse = 1 + 0.22 * Math.sin(Math.PI * p);
      }
    }
    c.save();
    c.translate(173, 334 + Math.sin(now * 0.0022) * 1.2);
    c.rotate((-10 * Math.PI) / 180);
    c.scale(pulse, pulse);
    c.drawImage(img, -24, -19, 48, 37.94);
    c.restore();
  }

  function drawPlay() {
    const progress = loadLevelProgress();
    const levelText = opts.campaign ? '第 ' + progress.current + ' 关' : '自由试玩';
    c.save();
    c.translate(195, 618);
    c.rotate((-2 * Math.PI) / 180);
    // Baked sign content is centered 1.65 above the CSS play box centre.
    if (A.wood) c.drawImage(A.wood, -138, -1.65 - 126.74 / 2, 276, 126.74);
    c.save();
    c.font = font(17);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.save();
    c.translate(-37.1, -3.3);
    c.strokeStyle = '#6f2f0f';
    c.lineWidth = 1.2;
    c.strokeText(levelText, 0, 0);
    c.fillStyle = '#6f2f0f';
    c.fillText(levelText, 0, 0);
    c.restore();
    c.save();
    c.translate(35.8, -5.1);
    c.shadowColor = '#ffefae';
    c.shadowOffsetY = 2;
    c.shadowBlur = 0;
    c.strokeStyle = '#6f2f0f';
    c.lineWidth = 2;
    c.strokeText(HOME_TEXT.start, 0, 0);
    c.shadowColor = 'transparent';
    c.shadowOffsetY = 0;
    c.fillStyle = '#6f2f0f';
    c.fillText(HOME_TEXT.start, 0, 0);
    c.restore();
    c.restore();
    c.restore();
  }

  function drawNav() {
    for (const item of NAV_ICONS) {
      const dim = DIM[item.key] || [67, 65];
      c.save();
      c.translate(item.x, 745.5);
      c.rotate((item.angle * Math.PI) / 180);
      drawSprite(item.key, 0, 0, dim[0], dim[1]);
      c.restore();
      labelOutline(item.label, item.x, 789, 18, '#fff8d3', '#5c3016', 3.2, '#562919');
    }
  }

  function drawToast() {
    if (!toast || now >= toastUntil) return;
    const fade = Math.min(1, (toastUntil - now) / 240);
    c.save();
    c.globalAlpha *= fade;
    drawSprite('toast_bg', 195, 221, 364, 40);
    c.font = font(15);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff6da';
    c.fillText(toast, 195, 221.5);
    c.restore();
  }

  function drawSelector(g: HomeLayout) {
    const progress = loadLevelProgress();
    c.save();
    c.fillStyle = 'rgba(40,24,13,0.62)';
    c.fillRect(g.viewLeft, g.viewTop, g.viewRight - g.viewLeft, g.viewBottom - g.viewTop);
    drawSprite('panel', 195, 364, 346, 568);
    c.font = font(26);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#6d3a1d';
    c.fillText('关卡选择', 195, 137);
    c.font = font(13);
    c.fillStyle = '#9a6a3d';
    c.fillText(progress.completed ? '20 / 20' : progress.unlocked + ' / ' + levels.length, 195, 164);
    for (let i = 0; i < levels.length; i++) {
      const col = i % 5,
        row = Math.floor(i / 5),
        x = MAPLE_SELECTOR.gridX + col * (MAPLE_SELECTOR.cellW + MAPLE_SELECTOR.gapX),
        y = MAPLE_SELECTOR.gridY + row * (MAPLE_SELECTOR.cellH + MAPLE_SELECTOR.gapY),
        unlocked = i < progress.unlocked,
        current = i + 1 === progress.current,
        cleared = progress.completed || i + 1 < progress.unlocked;
      c.fillStyle = !unlocked ? '#ece1cd' : current ? '#c56b2e' : cleared ? '#3e7a5c' : '#4d8b69';
      c.strokeStyle = !unlocked ? '#d2c3a9' : current ? '#ffd77d' : '#a9c98e';
      c.lineWidth = current ? 3 : 2;
      c.beginPath();
      c.roundRect(x, y, MAPLE_SELECTOR.cellW, MAPLE_SELECTOR.cellH, 14);
      c.fill();
      c.stroke();
      c.font = font(current ? 23 : 21);
      c.fillStyle = !unlocked ? '#b6a991' : '#fffbe4';
      c.fillText(String(i + 1), x + MAPLE_SELECTOR.cellW / 2, y + MAPLE_SELECTOR.cellH / 2 + 1);
      if (!unlocked) {
        const lock = DIM.lock!;
        c.globalAlpha = 0.9;
        drawSprite('lock', x + MAPLE_SELECTOR.cellW - 10, y + 11, lock[0], lock[1]);
        c.globalAlpha = 1;
      }
    }
    const [cx, cy, cw, ch] = MAPLE_SELECTOR.close;
    c.fillStyle = '#a75a32';
    c.strokeStyle = '#f9bd63';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(cx, cy, cw, ch, ch / 2);
    c.fill();
    c.stroke();
    c.font = font(20);
    c.fillStyle = '#fff8df';
    c.fillText('返回', cx + cw / 2, cy + ch / 2 + 1);
    c.restore();
  }

  function render(g: HomeLayout) {
    c.save();
    c.imageSmoothingQuality = 'high';
    // Full-bleed background: always cover the complete view, including notch and bottom.
    const bg = A.home_bg;
    if (bg) {
      const vw = g.viewRight - g.viewLeft,
        vh = g.viewBottom - g.viewTop;
      const scale = Math.max(vw / 390, vh / 844);
      const dw = 390 * scale,
        dh = 844 * scale;
      c.drawImage(bg, g.viewLeft + (vw - dw) / 2, g.viewTop + (vh - dh) / 2, dw, dh);
    }
    // Scenery stars and mushrooms.
    for (const [x, y, w] of STARS) {
      const dim = DIM.star!;
      drawSprite('star', x + w / 2, y + (w * dim[1]) / dim[0] / 2, w, (w * dim[1]) / dim[0]);
    }
    drawSprite('mush', -26 + 63, 615 + 30.43, 126, 60.86);
    c.save();
    c.translate(333 + 41, 638 + 19.8);
    c.scale(-1, 1);
    drawSprite('mush', 0, 0, 82, 39.6);
    c.restore();
    for (let i = 0; i < CATS.length; i++) drawCat(i);
    drawBubble();
    drawPlay();
    drawNav();
    const gd = DIM.gear!;
    drawSprite('gear', 358.5, 80.5, gd[0], gd[1]);
    drawToast();
    if (selector) drawSelector(g);
    c.restore();
  }

  return {
    tick(dt: number) {
      now += Math.max(0, Number(dt) || 0);
    },
    render,
    press,
    action,
    reset() {
      toast = '';
      toastUntil = 0;
      activeUntil = [0, 0];
      selector = false;
    },
    snapshot() {
      return {
        now,
        toast: toast && now < toastUntil ? toast : null,
        toastUntil,
        selector,
        progress: loadLevelProgress(),
        soundOn: opts.soundOn(),
        cats: CATS.map((_, i) => ({
          active: now < activeUntil[i],
          activeUntil: activeUntil[i],
          progress: now < activeUntil[i] ? 1 - (activeUntil[i] - now) / CAT_ACTION_MS : 0,
        })),
      };
    },
    inspect() {
      return {
        now,
        toast: toast && now < toastUntil ? toast : null,
        cats: CATS.map((cat, i) => ({ name: cat.name, active: now < activeUntil[i] })),
        selector,
        progress: loadLevelProgress(),
      };
    },
  };
}
