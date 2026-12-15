import type { Art, ArtKey } from './Art';
import { roundRect } from './Drawing';
import { homePagePoint, type HomeLayout } from './HomeLayout';
import { levels } from './Levels';
import { loadLevelProgress, selectLevel } from './LevelProgress';

type Ctx = CanvasRenderingContext2D;

export interface HomeOptions {
  onStart: () => void;
  soundOn: () => boolean;
  setSound: (on: boolean) => void;
  /** Continuous level campaign: Play uses the saved level and the first nav opens level select. */
  campaign?: boolean;
  fontFamily?: string;
  fontWeight?: string;
}

export interface HomeApi {
  tick(dt: number): void;
  render(g: HomeLayout): void;
  press(x: number, y: number, g: HomeLayout): void;
  reset(): void;
  inspect(): {
    now: number;
    toast: string | null;
    cats: { name: string; active: boolean }[];
    selector: boolean;
    progress: { unlocked: number; current: number; completed: boolean };
  };
}

// Capture offsets of the baked hybrid buttons relative to the 390x769 home
// content column. See tools/home-atlas.cjs for the source rectangles.
const LAYERS = {
  hud: { x: 0, y: -17, w: 390, h: 130 },
  play: { x: 60, y: 570, w: 270, h: 105 },
  nav: { x: 0, y: 667, w: 390, h: 122 },
};
const HIT = {
  settings: [331, -4, 54, 48],
  energy: [15, 0, 108, 39],
  coin: [123, 0, 108, 39],
  fish: [231, 0, 89, 39],
  gift: [329, 49, 52, 52],
  play: [87, 590, 216, 72],
  nav: [17, 682, 356, 88],
} as const;

interface Frame {
  art: ArtKey;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}
interface Cat {
  name: string;
  x: number;
  y: number;
  idle: Frame;
  base: number;
  action: Frame;
  actionWidth: number;
  flip: boolean;
  period: number;
  phase: number;
}
const TAU = Math.PI * 2;
const CATS: Cat[] = [
  {
    name: '奶牛猫',
    x: 106,
    y: 503,
    idle: { art: 'idle', sx: 94, sy: 106, sw: 330, sh: 380 },
    base: 135,
    action: { art: 'hop', sx: 48, sy: 50, sw: 417, sh: 434 },
    actionWidth: 145,
    flip: false,
    period: 2900,
    phase: 0,
  },
  {
    name: '布偶猫',
    x: 271.5,
    y: 514,
    idle: { art: 'hug', sx: 66, sy: 80, sw: 377, sh: 405 },
    base: 147,
    action: { art: 'run', sx: 46, sy: 77, sw: 424, sh: 412 },
    actionWidth: 154,
    flip: true,
    period: 3300,
    phase: 1400,
  },
];
const CAT_ACTION_MS = 1050;
const TOAST_MS = 2200;
const SELECTOR = {
  panel: [32, 90, 326, 548] as const,
  close: [135, 558, 120, 44] as const,
  gridX: 45,
  gridY: 170,
  cellW: 52,
  cellH: 48,
  gapX: 10,
  gapY: 16,
};

const inside = (r: readonly number[], x: number, y: number) =>
  x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

export function createHome(c: Ctx, A: Art, opts: HomeOptions): HomeApi {
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'bold';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;
  let now = 0;
  let toast = '';
  let toastUntil = 0;
  let activeUntil = [0, 0];
  let selector = false;

  function hint(text: string) {
    toast = text;
    toastUntil = now + TOAST_MS;
  }

  function catAt(x: number, y: number) {
    for (let i = 0; i < CATS.length; i++) {
      const cat = CATS[i],
        h = (cat.base * cat.idle.sh) / cat.idle.sw;
      if (x >= cat.x - cat.base / 2 - 8 && x <= cat.x + cat.base / 2 + 8 && y >= cat.y - h - 8 && y <= cat.y + 6)
        return i;
    }
    return -1;
  }

  function press(rawX: number, rawY: number, g: HomeLayout) {
    const p = homePagePoint(g, rawX, rawY);
    const x = p.x,
      y = p.y;
    if (selector) {
      const progress = loadLevelProgress();
      if (inside(SELECTOR.close, x, y)) {
        selector = false;
        return;
      }
      if (!inside(SELECTOR.panel, x, y)) {
        selector = false;
        return;
      }
      const col = Math.floor((x - SELECTOR.gridX) / (SELECTOR.cellW + SELECTOR.gapX));
      const row = Math.floor((y - SELECTOR.gridY) / (SELECTOR.cellH + SELECTOR.gapY));
      const index = row * 5 + col;
      if (
        col >= 0 &&
        col < 5 &&
        row >= 0 &&
        row < Math.ceil(levels.length / 5) &&
        index < levels.length &&
        x >= SELECTOR.gridX + col * (SELECTOR.cellW + SELECTOR.gapX) &&
        x <= SELECTOR.gridX + col * (SELECTOR.cellW + SELECTOR.gapX) + SELECTOR.cellW &&
        y >= SELECTOR.gridY + row * (SELECTOR.cellH + SELECTOR.gapY) &&
        y <= SELECTOR.gridY + row * (SELECTOR.cellH + SELECTOR.gapY) + SELECTOR.cellH
      ) {
        if (index < progress.unlocked) {
          selectLevel(index);
          selector = false;
          opts.onStart();
        }
      }
      return;
    }
    if (inside(HIT.settings, x, y)) {
      opts.setSound(!opts.soundOn());
      hint(opts.soundOn() ? '音效已开启' : '音效已关闭');
      return;
    }
    if (inside(HIT.energy, x, y)) {
      hint('体力为展示样例，正式系统暂未接入');
      return;
    }
    if (inside(HIT.coin, x, y)) {
      hint('猫爪币为展示样例，商店暂未开放');
      return;
    }
    if (inside(HIT.fish, x, y)) {
      hint('水晶鱼为展示样例，衣橱暂未开放');
      return;
    }
    if (inside(HIT.gift, x, y)) {
      hint('礼盒奖励暂未开放');
      return;
    }
    if (inside(HIT.play, x, y)) {
      opts.onStart();
      return;
    }
    if (inside(HIT.nav, x, y)) {
      const i = Math.max(0, Math.min(3, Math.floor((x - HIT.nav[0]) / (HIT.nav[2] / 4))));
      if (i === 0) {
        if (opts.campaign) selector = true;
        else hint('关卡选择暂未开放，直接进入当前波次');
      } else hint(['', '猫咪养成暂未开放', '衣橱暂未开放', '商店暂未开放'][i]);
      return;
    }
    const cat = catAt(x, y);
    if (cat >= 0 && now >= activeUntil[cat]) activeUntil[cat] = now + CAT_ACTION_MS;
  }

  function groundShadow(x: number, y: number, width: number) {
    c.save();
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, 'rgba(92,48,22,0.3)');
    shade.addColorStop(0.55, 'rgba(92,48,22,0.14)');
    shade.addColorStop(1, 'rgba(92,48,22,0)');
    c.translate(x, y - 1);
    c.scale(width * 0.34, 9);
    c.fillStyle = shade;
    c.beginPath();
    c.arc(0, 0, 1, 0, TAU);
    c.fill();
    c.restore();
  }

  function drawCat(i: number) {
    const cat = CATS[i],
      busy = now < activeUntil[i],
      frame = busy ? cat.action : cat.idle,
      width = busy ? cat.actionWidth : cat.base,
      height = (width * frame.sh) / frame.sw,
      progress = busy ? 1 - (activeUntil[i] - now) / CAT_ACTION_MS : 0;
    groundShadow(cat.x, cat.y, cat.base);
    const breath = busy ? 0 : (1 - Math.cos((TAU * (now + cat.phase)) / cat.period)) / 2;
    const bounce = busy ? -10 * Math.sin(Math.PI * progress) : 0;
    c.save();
    c.translate(cat.x, cat.y + bounce);
    c.scale(1 - 0.006 * breath, 1 + 0.019 * breath);
    if (cat.flip) c.scale(-1, 1);
    c.drawImage(A[frame.art], frame.sx, frame.sy, frame.sw, frame.sh, -width / 2, -height, width, height);
    c.restore();
  }

  function drawToast() {
    if (!toast || now >= toastUntil) return;
    const fade = Math.min(1, (toastUntil - now) / 240);
    c.save();
    c.globalAlpha *= fade;
    c.font = font(14);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = Math.min(346, Math.ceil(c.measureText(toast).width) + 34),
      x = (390 - w) / 2,
      y = 126,
      h = 36;
    c.shadowColor = '#8451122e';
    c.shadowBlur = 13;
    c.shadowOffsetY = 3;
    c.beginPath();
    roundRect(c, x, y, w, h, h / 2);
    c.fillStyle = '#fff9eb';
    c.fill();
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.fillStyle = '#6b3418';
    c.fillText(toast, 195, y + h / 2 + 0.5);
    c.restore();
  }

  function drawPlayLabel() {
    const progress = loadLevelProgress();
    const text = opts.campaign ? '第 ' + progress.current + ' 关' : '自由试玩';
    c.save();
    c.font = font(34);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.shadowColor = '#7b3d1770';
    c.shadowBlur = 3;
    c.shadowOffsetY = 2;
    c.strokeStyle = '#a84b1b';
    c.lineWidth = 5;
    c.strokeText(text, 213, 624);
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    const face = c.createLinearGradient(0, 606, 0, 642);
    face.addColorStop(0, '#fffdf0');
    face.addColorStop(0.55, '#fff4c9');
    face.addColorStop(1, '#ffe4a2');
    c.fillStyle = face;
    c.fillText(text, 213, 624);
    c.restore();
  }

  function drawSelector(g: HomeLayout) {
    const progress = loadLevelProgress();
    const [px, py, pw, ph] = SELECTOR.panel;
    c.save();
    c.fillStyle = 'rgba(40,24,13,0.62)';
    c.fillRect(-g.margin, -g.contentY, g.span, g.height);
    c.shadowColor = '#30190b66';
    c.shadowBlur = 18;
    c.shadowOffsetY = 8;
    c.beginPath();
    roundRect(c, px, py, pw, ph, 26);
    c.fillStyle = '#fff7e2';
    c.fill();
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.beginPath();
    roundRect(c, px + 3, py + 3, pw - 6, ph - 6, 23);
    c.strokeStyle = '#d4a25a';
    c.lineWidth = 2.4;
    c.stroke();
    c.beginPath();
    roundRect(c, px + 10, py + 10, pw - 20, ph - 20, 18);
    c.strokeStyle = '#f0cf9b';
    c.lineWidth = 1.2;
    c.stroke();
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
        x = SELECTOR.gridX + col * (SELECTOR.cellW + SELECTOR.gapX),
        y = SELECTOR.gridY + row * (SELECTOR.cellH + SELECTOR.gapY),
        unlocked = i < progress.unlocked,
        current = i + 1 === progress.current,
        cleared = progress.completed || i + 1 < progress.unlocked;
      c.beginPath();
      roundRect(c, x, y, SELECTOR.cellW, SELECTOR.cellH, 14);
      c.fillStyle = !unlocked ? '#ece1cd' : current ? '#c56b2e' : cleared ? '#3e7a5c' : '#4d8b69';
      c.fill();
      c.strokeStyle = !unlocked ? '#d2c3a9' : current ? '#ffd77d' : '#a9c98e';
      c.lineWidth = current ? 3 : 2;
      c.stroke();
      c.font = font(current ? 23 : 21);
      c.fillStyle = !unlocked ? '#b6a991' : '#fffbe4';
      c.fillText(String(i + 1), x + SELECTOR.cellW / 2, y + SELECTOR.cellH / 2 + 1);
      if (!unlocked) {
        // Small padlock at the top-right corner.
        c.beginPath();
        c.arc(x + SELECTOR.cellW - 12, y + 14, 4.2, Math.PI, 0);
        c.strokeStyle = '#a8977e';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#a8977e';
        c.fillRect(x + SELECTOR.cellW - 17, y + 14, 10, 8);
      } else if (cleared && !current) {
        c.beginPath();
        c.arc(x + SELECTOR.cellW - 11, y + 12, 4, 0, TAU);
        c.fillStyle = '#ffe17b';
        c.fill();
        c.strokeStyle = '#c68d2a';
        c.lineWidth = 1.2;
        c.stroke();
      }
    }
    const [cx, cy, cw, ch] = SELECTOR.close;
    c.beginPath();
    roundRect(c, cx, cy, cw, ch, ch / 2);
    c.fillStyle = '#a75a32';
    c.fill();
    c.strokeStyle = '#f9bd63';
    c.lineWidth = 2;
    c.stroke();
    c.font = font(20);
    c.fillStyle = '#fff8df';
    c.fillText('返回', cx + cw / 2, cy + ch / 2 + 1);
    c.restore();
  }

  function render(g: HomeLayout) {
    c.save();
    c.imageSmoothingQuality = 'high';
    // Full-bleed courtyard, with a cover crop when the screen is not 390x844.
    const sw = A.homebg.width,
      sh = A.homebg.height,
      scale = Math.max(g.span / sw, g.height / sh),
      dw = sw * scale,
      dh = sh * scale;
    c.drawImage(A.homebg, -g.margin + (g.span - dw) / 2, (g.height - dh) / 2, dw, dh);
    c.translate(g.margin, g.contentY);
    for (let i = 0; i < CATS.length; i++) drawCat(i);
    for (const [key, rect] of [
      ['homehud', LAYERS.hud],
      ['homeplay', LAYERS.play],
      ['homenav', LAYERS.nav],
    ] as const) {
      const img = A[key];
      c.drawImage(img, rect.x, rect.y, rect.w, rect.h);
    }
    drawPlayLabel();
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
    reset() {
      toast = '';
      toastUntil = 0;
      activeUntil = [0, 0];
      selector = false;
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
