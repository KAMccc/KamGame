import type { Art } from './Art';
import type { GardenLayout } from './GardenLayout';
import {
  mapleDamageGeometry,
  mapleFishGeometry,
  mapleGardenGeometry,
  mapleGoalHint,
  mapleGoalStatus,
  type MapleGoalStatus,
  type MapleViewState,
} from './MapleUI';
import { MAPLE_GOAL_Y, MAPLE_TOOLS_CENTER, MAPLE_TOOL_X } from './MapleLayout';

type Ctx = CanvasRenderingContext2D;

// Browser-only Canvas fallback for the confirmed battle HUD. In Cocos/WeChat
// the same elements are native prefab nodes; the browser preview has no engine
// and paints this compatible copy. No game rule lives here.
export interface MapleCanvasHud {
  render(c: Ctx, g: GardenLayout, state: MapleViewState): void;
  tap(pageX: number, pageY: number, state: MapleViewState): boolean;
  notify(text: string, state: MapleViewState): void;
}

const DIM = {
  pause: [47, 47], mute: [47, 47], mute_off: [47, 47], ears: [95, 101.34], star: [12, 13.7],
  toast_bg: [364, 40], paw: [39, 39.79], monster_goal: [54, 54], check: [14, 14], wave: [43, 10],
  tool: [75, 75], glow: [100, 100], tool_shadow: [78, 18], fish: [62, 52], flame_tail: [210.14, 45],
  goal: [44, 44],
} as const;

export function createMapleCanvasHud(A: Art, font: (size: number) => string): MapleCanvasHud {
  let toast = '';
  let toastUntil = 0;
  let lastNow = 0;

  let c: Ctx | null = null;
  function img(key: keyof Art, cx: number, cy: number, w: number, h: number) {
    const a = A[key];
    if (a) c!.drawImage(a, cx - w / 2, cy - h / 2, w, h);
  }
  function outline(text: string, x: number, y: number, size: number, fill: string, stroke: string, width: number) {
    c!.save();
    c!.font = font(size);
    c!.textAlign = 'center';
    c!.textBaseline = 'middle';
    c!.lineJoin = 'round';
    c!.strokeStyle = stroke;
    c!.lineWidth = width;
    c!.strokeText(text, x, y);
    c!.fillStyle = fill;
    c!.fillText(text, x, y);
    c!.restore();
  }
  function plain(text: string, x: number, y: number, size: number, fill: string) {
    c!.font = font(size);
    c!.textAlign = 'center';
    c!.textBaseline = 'middle';
    c!.fillStyle = fill;
    c!.fillText(text, x, y);
  }
  function branch(type: 'maple' | 'frost' | 'river', centerY: number, width: number, height: number) {
    const edge = type === 'river' ? 0.192 : 0.17;
    const endW = width * edge * 0.92;
    const midW = width - endW * 2;
    const endH = height * 0.965;
    const y = MAPLE_GOAL_Y + centerY;
    img((type + '_left') as keyof Art, 195 - width / 2 + endW / 2, y, endW, endH);
    img((type + '_mid') as keyof Art, 195, y, midW, height);
    img((type + '_right') as keyof Art, 195 + width / 2 - endW / 2, y, endW, endH);
  }
  function drawFish(list: ReturnType<typeof mapleFishGeometry>, now: number, extra: boolean) {
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const bob = Math.sin(now * 0.0043 + i * 1.7) * (extra ? 0.6 : 1.6);
      const y = MAPLE_GOAL_Y + f.y + (f.active ? -3 : 3) + bob;
      if (!extra) {
        c!.save();
        c!.globalAlpha = 0.85;
        img('wave', f.x - 7, y + 14, 26, 6);
        img('wave', f.x + 10, y + 17, 16, 5);
        c!.restore();
      }
      const w = f.size;
      const h = (w * DIM.fish[1]) / DIM.fish[0];
      c!.save();
      c!.translate(f.x, y);
      if (f.flip) c!.scale(-1, 1);
      c!.rotate(f.active ? -0.12 : 0.04);
      img(f.active ? 'fish_gold' : 'fish_blue', 0, 0, w, h);
      c!.restore();
      if (f.active && !extra) {
        img('star', f.x + 21, y - 18, 7, 8);
      }
    }
  }
  function drawGarden(status: MapleGoalStatus, now: number) {
    const geo = mapleGardenGeometry(status);
    for (const row of geo.rows) branch(geo.branchType, row.y, row.width, row.height);
    for (const item of geo.items) {
      const s = item.size / 36;
      const w = DIM.goal[0] * s;
      const h = DIM.goal[1] * s;
      const y = MAPLE_GOAL_Y + item.y + Math.sin(now * 0.002 + item.x) * 0.35;
      c!.save();
      c!.translate(item.x, y);
      c!.rotate(item.angle);
      if (item.done) img(geo.icy ? 'sprout' : 'flower', 0, 0, w, h);
      else img(geo.icy ? 'ice_goal' : 'box_goal', 0, 0, w, h);
      c!.restore();
    }
  }
  function drawDamage(status: MapleGoalStatus, now: number) {
    const geo = mapleDamageGeometry(status);
    branch('maple', 46, 397, 50);
    const fillX = geo.x0 + (geo.x1 - geo.x0) * geo.ratio;
    img('bar_base', 195, MAPLE_GOAL_Y + 37.5, 390, 75);
    if (geo.ratio > 0) {
      c!.save();
      c!.beginPath();
      c!.rect(geo.x0 - 2, MAPLE_GOAL_Y, Math.max(0, fillX - geo.x0 + 2), 75);
      c!.clip();
      img('bar_fill', 195, MAPLE_GOAL_Y + 37.5, 390, 75);
      c!.restore();
    }
    img('bar_rim', 195, MAPLE_GOAL_Y + 37.5, 390, 75);
    if (geo.showPaw) {
      img('paw', geo.x0 + 10, MAPLE_GOAL_Y + geo.y, DIM.paw[0], DIM.paw[1]);
    } else {
      const tw = Math.min(258, Math.max(0, fillX - (geo.x0 - 6)));
      if (tw > 2) {
        c!.save();
        c!.beginPath();
        c!.rect(geo.x0 - 8, MAPLE_GOAL_Y, 390, 75);
        c!.clip();
        img('flame_tail', fillX - tw / 2, MAPLE_GOAL_Y + geo.y, tw, 45);
        c!.restore();
      }
      img('paw', fillX, MAPLE_GOAL_Y + geo.y, DIM.paw[0], DIM.paw[1]);
    }
    if (geo.showMonster) {
      c!.save();
      c!.translate(350, MAPLE_GOAL_Y + 42);
      c!.rotate(0.04 * Math.sin(now * 0.004));
      img('monster_goal', 0, 0, DIM.monster_goal[0], DIM.monster_goal[1]);
      c!.restore();
    }
    if (geo.showSpark) {
      img('star', 358, MAPLE_GOAL_Y + 27, 14, 16);
      img('star', 346, MAPLE_GOAL_Y + 47, 8, 9);
    }
    outline(geo.title.text, geo.title.x, MAPLE_GOAL_Y + geo.title.y, 16, '#713316', '#fffae1', 3.7);
    if (geo.showBonus) {
      drawFish(mapleFishGeometry(status), now, true);
      const bx = 293;
      const by = MAPLE_GOAL_Y + 18;
      outline(geo.bonusText, bx + (geo.bonusGot ? -8 : 0), by, 14, geo.bonusGot ? '#277448' : '#935221', '#fff8e1', 3.3);
      if (geo.bonusGot) img('check', 326, by, DIM.check[0], DIM.check[1]);
    }
  }
  function renderHud(state: MapleViewState) {
    const run = state.level;
    if (!run) return;
    const level = run.level;
    const status = mapleGoalStatus(level, run, state.s);
    const now = state.now;
    if (toast && now >= toastUntil) toast = '';
    // Top bar
    img('pause', 31.5, 87, DIM.pause[0], DIM.pause[1]);
    img(state.sound ? 'mute' : 'mute_off', 75.5, 87, DIM.mute[0], DIM.mute[1]);
    outline('第 ' + (run.index + 1) + ' 关', 195, 90, 25, '#664021', '#fff8dc', 4);
    img('star', 143, 91, 12, 13.7);
    img('star', 249, 91, 12, 13.7);
    img('ears', 336.5, 100.7, DIM.ears[0], DIM.ears[1]);
    const low = state.s.moves <= 2;
    outline(String(state.s.moves), 328.5, 109.5, 31, low ? '#f34327' : '#742e1a', low ? '#f34327' : '#742e1a', 1.1);
    plain('步', 357.5, 111.5, 13, '#6f2e18');
    // Goal strip
    c!.save();
    if (status.kind === 'damage') drawDamage(status, now);
    else if (status.kind === 'fish') {
      branch('river', 46, 394, 51);
      drawFish(mapleFishGeometry(status), now, false);
    } else drawGarden(status, now);
    c!.restore();
    // Tool bar
    for (let i = 0; i < 4; i++) {
      const x = MAPLE_TOOL_X[i];
      const raised = state.tool === i ? 8 : 0;
      const y = MAPLE_TOOLS_CENTER - raised;
      const stock = state.stock[i] || 0;
      img('tool_shadow', x, MAPLE_TOOLS_CENTER + 33.5 - raised, DIM.tool_shadow[0], DIM.tool_shadow[1]);
      if (raised) img('glow', x, y, DIM.glow[0], DIM.glow[1]);
      c!.save();
      if (!stock) c!.globalAlpha = 0.86;
      img(('tool_' + i + (stock ? '' : '_off')) as keyof Art, x, y, DIM.tool[0], DIM.tool[1]);
      c!.restore();
      outline(String(stock), x + 34, y - 24.5, 21, '#fffce8', '#70381f', 4.2);
    }
    if (toast) {
      const fade = Math.min(1, (toastUntil - now) / 220);
      c!.save();
      c!.globalAlpha = fade;
      img('toast_bg', 195, 221, DIM.toast_bg[0], 46);
      c!.font = font(13);
      const lines: string[] = [];
      let line = '';
      for (const ch of toast) {
        if (c!.measureText(line + ch).width > 338 && line) {
          lines.push(line);
          line = ch;
        } else line += ch;
      }
      if (line) lines.push(line);
      const shown = lines.slice(0, 2);
      shown.forEach((text, i) => plain(text, 195, 221.5 + (i - (shown.length - 1) / 2) * 16, 13, '#fff6da'));
      c!.restore();
    }
  }
  return {
    render(ctx, _g, state) {
      c = ctx;
      if (state.now < lastNow) {
        toast = '';
        toastUntil = 0;
      }
      lastNow = state.now;
      renderHud(state);
      c = null;
    },
    tap(_pageX, pageY, state) {
      const run = state.level;
      if (!run) return false;
      if (pageY >= MAPLE_GOAL_Y && pageY <= MAPLE_GOAL_Y + 75) {
        toast = mapleGoalHint(run.index, run, state.s);
        toastUntil = state.now + 2200;
        return true;
      }
      return false;
    },
    notify(text, state) {
      if (!text) return;
      toast = text;
      toastUntil = state.now + 2000;
    },
  };
}
