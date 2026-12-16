import { GardenLayout, boardPoint, gardenPoint, gardenCell, toolAt } from './GardenLayout';
import { maplePoint, mapleCell, mapleBoardPoint, mapleToolAt, MAPLE_GOAL_Y } from './MapleLayout';
import type { MapleCanvasHud } from './MapleCanvasHud';
import { mapleToolHint } from './MapleUI';
import { gardenView, GardenPanels } from './Garden';
import { sunAndMoon } from './SunAndMoon';
import { ballAndBear } from './BallAndBear';
import { names, artNames, labels, durations, colors, homePoses } from './Catalog';
import { CELL_COUNT, options, group, toolCells } from './Board';
import { CLEAR, dropOffset } from './ClearFeedback';
import { drawSelection, drawBurst } from './ClearDrawing';
import { CELL, EDGE, LEFT, TOP, cx, cy, gridX, gridY, PREVIEW_SCALE, paintTile } from './Grid';
import { readableFaces } from './FaceCache';
import { createSession, Attack } from './Session';
import { Art } from './Art';
import { InkPath, clip, roundRect, ellipse } from './Drawing';
import { Tone } from './Sound';
import type { GameAudio } from './AudioBank';
import { levels as allLevels } from './Levels';
import type { LevelProgress } from './LevelProgress';
import type { LevelRun } from './Levels';
import { DIAGNOSTICS_BUILD } from './BuildVariant';
import {
  drawVictory,
  victoryContent,
  victoryFrame,
  victoryHit,
  VICTORY_READY_MS,
} from './Victory';
export interface LevelView {
  run: LevelRun;
  campaign?: boolean;
  progress?: LevelProgress;
  solve?(state: ReturnType<typeof createSession>['state']): void;
  autoNext?(state: ReturnType<typeof createSession>['state']): number | undefined;
  nextLevel?(): number;
  board(c: CanvasRenderingContext2D, now: number, idle: boolean): void;
  faces?: HTMLCanvasElement;
  pieces?: HTMLImageElement;
  cell(c: CanvasRenderingContext2D, id: number, i: number, x: number, y: number, size: number, elapsed: number): void;
  effects(c: CanvasRenderingContext2D, elapsed: number): void;
  hud(c: CanvasRenderingContext2D, g: GardenLayout, state: ReturnType<typeof createSession>['state']): void;
  loss?(c: CanvasRenderingContext2D, g: GardenLayout, state: ReturnType<typeof createSession>['state']): void;
  reward(c: CanvasRenderingContext2D, g: GardenLayout, bonus: number, age: number): void;
  navigate(g: GardenLayout, u: number, v: number, won: boolean, lost: boolean): number | 'home' | undefined;
}
export interface GameOptions {
  levels?: LevelView;
  /** Dev/test builds expose inspect/debug/key; release builds only return the core API. */
  dev?: boolean;
  /** Keep the battle uninitialized until the first real startRun(). */
  defer?: boolean;
  garden?: GardenLayout;
  panels?: GardenPanels;
  /** Cocos renders settled tiles. Keep transient effects in the composited canvas. */
  boardLayer?: { sync(board: number[] | null): void };
  /** Browser-only fallback painter for the confirmed 枫林小径 battle HUD. */
  mapleHud?: MapleCanvasHud;
  sound?: boolean;
  audio?: GameAudio;
  fontFamily?: string;
  fontWeight?: string;
  /** Host-owned navigation back to the courtyard/menu. */
  onHome?: () => void;
  reducedMotion?: () => boolean;
  onSoundChange?: (on: boolean) => void;
  /** Dev-only event trace (used by the WeChat diagnostics bridge). */
  trace?: (event: string, data?: any) => void;
}
export interface GameDebug {
  paperFrame(): void;
  start(i: number): void;
  forceUltimate(cat?: number): void;
  preview(k: number): void;
  rests: any;
  cx(i: number): number;
  cy(i: number): number;
  setActive(id: number): void;
}
export interface GameApi {
  clickAt(x: number, y: number): void;
  press(x: number, y: number): void;
  aim(x: number, y: number): void;
  release(x: number, y: number): void;
  cancelAim(): void;
  resize(g: GardenLayout): void;
  tick(dt: number): void;
  render(): void;
  init(sandbox?: boolean): void;
  setSound(on: boolean): void;
  toggleSound(): void;
  togglePause(): void;
  chooseTool(index: number): void;
  /** Release-safe lightweight state for native HUD/prefab synchronization. */
  uiState(): any;
  isPaused(): boolean;
  canPromptUpdate(): boolean;
  key?(code: string): void;
  inspect?(): any;
  resting?(): boolean;
  currentAttack?(): Attack | null;
  debug?: GameDebug;
}
export function createGame(
  cv: HTMLCanvasElement,
  A: Art,
  makeCanvas: (w: number, h: number) => HTMLCanvasElement,
  playTone: Tone,
  opts: GameOptions = {}
): GameApi {
  const c = cv.getContext('2d', { alpha: false })!;
  const scale = cv.width / 520;
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'bold';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;
  const session = createSession({
    levels: opts.levels?.run,
    garden: !!opts.garden,
    sound: opts.sound,
    audio: opts.audio,
    victoryCue: () => {
      const levels = opts.levels;
      if (!levels?.campaign) return 'win';
      const progress = levels.progress;
      const last = levels.run.index === allLevels.length - 1;
      if (last && !progress?.completed) return 'end';
      return !last && levels.run.index + 1 === progress?.unlocked ? 'unlock' : 'win';
    },
    playTone,
    onSoundChange: opts.onSoundChange,
    trace: opts.trace,
    onIdleReset: () => duo.rests.reset(),
  });
  const { state, init, clickAt, setSound, start, preview } = session;
  const hudState = () => ({ ...state, level: opts.levels?.run, levelProgress: opts.levels?.progress });
  let layout = opts.garden;
  const main = () => !!layout && state.free && !state.showing;
  // Smoothly move between the enlarged idle pose and the 1.0 attack pose.
  // Driven by simulated time so pause and slow motion stay consistent.
  const IDLE_SCALE_MS = 120;
  const idleScale = { from: 1, to: 1, start: 0 };
  function idleScaleAt(now: number) {
    const u = Math.max(0, Math.min(1, (now - idleScale.start) / IDLE_SCALE_MS));
    const e = u * u * (3 - 2 * u);
    return idleScale.from + (idleScale.to - idleScale.from) * e;
  }
  function syncIdleScale(now: number) {
    const target = state.attack ? 0 : 1;
    if (target === idleScale.to) return;
    idleScale.from = idleScaleAt(now);
    idleScale.to = target;
    idleScale.start = now;
  }
  const garden = layout ? gardenView(c, A.garden, state, makeCanvas, font, opts.panels) : null;
  // Readable ordinary-cat faces for the main garden board (Canvas + native
  // Cocos tiles). Archive and level pages keep their own sources.
  const ownFaces = layout && !opts.levels ? readableFaces(makeCanvas, A) : undefined;
  // Some Canvas 2D implementations (older iOS WKWebView) ignore the CSS filter
  // property. Probe once and omit the flash if unavailable.
  const supportsFilter = (() => {
    try {
      c.filter = 'brightness(1.01)';
      const ok = c.filter !== 'none' && c.filter !== '';
      c.filter = 'none';
      return ok;
    } catch {
      return false;
    }
  })();

  const { pic, ginger, atlas } = A,
    tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(x, 1)),
    mix = (x, y, t) => x + (y - x) * t,
    ease = (t) => 1 - (1 - clamp(t)) ** 3;
  const box = (x, y, w, h, r, color, border?: string) => {
    c.beginPath();
    roundRect(c, x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = 2;
      c.stroke();
    }
  };
  function oval(x, y, w, h, color) {
    c.beginPath();
    ellipse(c, x, y, w, h, 0, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function txt(v, x, y, sz, fill = '#614027', outline = 0) {
    c.font = font(sz);
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.lineJoin = 'round';
    if (outline) {
      c.lineWidth = outline;
      c.strokeStyle = '#fff7de';
      c.strokeText(v, x, y);
    }
    c.fillStyle = fill;
    c.fillText(v, x, y);
  }
  // Hand-traced clipping paths and registration points on the unmodified illustration.
  const poses: [number, number, number, string][] = [
    [
      689,
      386,
      0.695,
      'M568 309Q570 289 581 278C528 233 570 170 614 180Q645 193 618 208C589 209 580 238 597 260Q640 211 700 246L717 234Q701 213 725 168Q736 160 768 201Q790 163 795 171L807 213Q832 228 824 265Q818 283 791 291L775 307L769 349Q771 359 784 369Q789 385 760 382L741 354L735 371Q745 391 709 385L697 342L666 341L655 351Q655 362 668 371Q673 385 641 380L628 352L614 358Q606 365 615 378Q610 390 582 382Q580 351 593 337Q599 301 611 293L597 294Z',
    ],
    [
      1026,
      386,
      0.695,
      'M886 351Q888 322 913 293C877 245 931 180 979 212Q1001 227 977 239C943 225 927 252 936 282Q985 250 1024 293Q1013 244 1083 283Q1089 225 1139 298Q1165 316 1158 351L1152 368Q1179 394 1113 384L1095 383Q1070 393 994 384Q933 394 917 366L914 351Z',
    ],
    [
      1346,
      284,
      0.65,
      'M1238 278C1230 202 1309 190 1365 198L1371 188C1330 160 1325 113 1404 132Q1404 80 1458 122Q1492 129 1502 166Q1500 198 1471 215C1504 213 1487 254 1441 266L1400 303L1357 331Q1332 381 1323 360L1331 337L1317 347Q1290 399 1278 383L1315 306Q1278 319 1249 359Q1225 367 1224 343Q1231 301 1318 288L1329 274Q1300 291 1280 246Q1251 247 1238 278Z',
    ],
    [
      704,
      701,
      0.65,
      'M552 675Q601 606 686 651L715 659Q674 561 760 619Q758 562 805 626Q829 646 826 679L820 689L850 681Q875 676 863 700L778 733L721 753L610 774Q568 803 561 783Q558 766 606 748L626 734Q584 720 553 740Q533 744 539 721Q550 685 616 711L646 716L660 707Q632 708 614 675Q592 660 552 675Z',
    ],
    [
      1001,
      687,
      0.62,
      'M945 626C847 603 913 508 950 533Q970 546 943 561Q914 580 945 612Q974 596 994 616C1034 566 1000 561 975 560C999 523 1114 580 1059 643L1062 670Q1107 608 1105 698Q1125 755 1083 774L1099 803Q1138 812 1112 835Q1089 836 1045 780L1025 784L1018 768Q982 756 967 706Q957 743 932 728L944 672L930 691Q884 699 918 640L933 637Z',
    ],
    [
      1354,
      848,
      0.69,
      'M1228 766L1237 737C1179 676 1274 619 1302 659Q1310 681 1287 678Q1244 667 1255 717Q1323 660 1361 725Q1367 644 1425 718Q1472 653 1467 736C1498 784 1471 824 1422 820Q1457 851 1399 844Q1378 857 1350 843Q1301 850 1281 825Q1233 807 1265 750L1253 749Z',
    ],
    [
      418,
      342,
      1,
      'M363 318L356 302L363 279L372 263L384 264L376 251L391 247L397 231L410 235L435 221L426 233L447 231L441 242L464 237L462 251L478 266L474 272L482 287L470 309L450 333L415 342L384 337L375 323Z',
    ],
  ];
  const paths = poses.map((p) => new InkPath(p[3]));
  function sprite(k, x, y, z = 1, flip = false, angle = 0) {
    let [ax, ay, sc] = poses[k];
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale((flip ? -1 : 1) * sc * z, sc * z);
    c.translate(-ax, -ay);
    clip(c, paths[k]);
    c.drawImage(pic, 0, 0);
    c.restore();
  }
  const bg = makeCanvas(cv.width, cv.height);
  function paper() {
    const g = bg.getContext('2d');
    g.scale(scale, scale);
    g.fillStyle = '#fff0da';
    g.fillRect(0, 0, 520, 1024);
    g.drawImage(pic, 530, 0, 670, 156, 0, 0, 520, 80);
    g.drawImage(pic, 0, 80, 519, 96, 0, 76, 520, 148);

    const grad = g.createLinearGradient(0, 166, 0, 222);
    grad.addColorStop(0, '#fff0da00');
    grad.addColorStop(0.58, '#fff0daa8');
    grad.addColorStop(1, '#fff0da');
    g.fillStyle = grad;
    g.fillRect(0, 166, 520, 60);
    g.globalAlpha = 0.28;
    g.drawImage(pic, 0, 357, 518, 38, 0, 224, 520, 166);
    g.globalAlpha = 1;
    g.drawImage(pic, 0, 949, 518, 74, 0, 940, 520, 84);
    g.drawImage(pic, 528, 4, 475, 135, 0, 938, 520, 86);
  }
  function spark(x, y, r, rot = 0, col = '#ffb12d') {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      let a = (i * tau) / 8,
        rr = i % 2 ? r * 0.28 : r;
      c.lineTo(rr * Math.cos(a), rr * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.restore();
  }
  function puff(age, x, y, dir) {
    if (age < 0 || age > 310) return;
    let t = age / 310;
    c.save();
    c.globalAlpha = (1 - t) * 0.85;
    for (let j = 0; j < 6; j++) {
      let r = (4 + (j % 3) * 2) * (1 + t * 0.46);
      oval(x + dir * t * (18 + j * 8), y - (9 + (j % 3) * 9) * Math.sin(t * 2.3), r * 1.3, r, '#deb888');
      oval(x + dir * t * (18 + j * 8), y - (9 + (j % 3) * 9) * Math.sin(t * 2.3) - 2, r * 1.3, r, '#fff9e7');
    }
    c.restore();
  }

  const rects = [
    [22, 80, 459, 369, 255, 425, 0.46],
    [534, 83, 440, 372, 744, 419, 0.46],
    [993, 119, 541, 280, 1262, 371, 0.441],
    [37, 533, 422, 425, 265, 936, 0.46],
    [523, 527, 448, 430, 743, 937, 0.457],
    [991, 711, 544, 257, 1263, 933, 0.435],
  ];
  function tiger(k, x, y, z = 1, flip = false, angle = 0) {
    const [sx, sy, w, h, ax, ay, scale] = rects[k];
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale((flip ? -1 : 1) * scale * z, scale * z);
    c.drawImage(ginger, sx, sy, w, h, sx - ax, sy - ay, w, h);
    c.restore();
  }

  function entry(a: Attack, t: number) {
    const u = clamp(t / a.delay),
      q = clamp(u * 1.85),
      x = 122 - 258 * q * q;
    if (q < 1) {
      oval(x, 344, 60, 6, '#97603428');
      if (a.before > 1) duo.enter(a.before, x, 344, 0.97, true);
      else if (a.before === 0) tiger(q < 0.25 ? 1 : 2, x, 343 - 22 * Math.sin(q * Math.PI), 1, true);
      else sprite(q < 0.25 ? 1 : 3, x, q < 0.25 ? 345 : 279 - 21 * Math.sin(q * Math.PI), 0.95, true);
    }
    puff(t - 15, 78, 343, 1);
  }
  function fromTile(a: Attack, t: number) {
    const u = clamp((t - 48) / (a.delay - 48));
    if (u <= 0 || u >= 1) return;
    const p = 1 - (1 - u) ** 2,
      ix = main()
        ? (layout.boardLeft + cx(a.i) * layout.gridScale - layout.battleLeft) / layout.battleScale
        : tileX(a.i),
      iy = main()
        ? (layout.boardTop + cy(a.i) * layout.gridScale - layout.battleTop) / layout.battleScale
        : tileY(a.i),
      x = mix(ix, 123, p),
      y = mix(iy, 344, p) - Math.sin(u * Math.PI) * 85;
    const z = 0.31 + 0.69 * ease(u);
    c.save();
    const color = ['#ffcb70', '#94e7f8', '#92df76', '#ff9aba'][a.cat];
    for (let j = 1; j < 7; j++) {
      const v = Math.max(0, u - j * 0.027),
        r = 1 - (1 - v) ** 2;
      oval(mix(ix, 123, r), mix(iy, 344, r) - Math.sin(v * Math.PI) * 85, 17 - j * 2, 17 - j * 2, color);
    }
    if (a.cat > 1) duo.enter(a.cat, x, y, z, false);
    else if (a.cat === 0) tiger(u < 0.79 ? 2 : 1, x, y, z);
    else sprite(u < 0.79 ? 3 : 1, x, y - (u < 0.79 ? 52 * z : 0), z);
    c.restore();
  }
  // Refills replace b, while a drop mutates b and advances turn.
  // The highlight still animates every frame; its connected cells do not.
  let hintBoard: number[] | undefined;
  let hintTurn = -1;
  let hint: number[] = [];
  function grid(t: number) {
    const { attack, over, showing, now, started, s, queue, badtime, wrong } = state;
    const a = attack;
    // The attack showcase reuses a normal 81-cat board; keep level-only
    // special pieces, goal indicators and effects out of preview frames.
    const lv = showing ? undefined : opts.levels;
    const preview = !opts.levels && !a && !over && !showing && !state.won && state.tool < 0 && now - started > 3500;
    if (preview && (hintBoard !== s.b || hintTurn !== s.turn)) {
      hintBoard = s.b;
      hintTurn = s.turn;
      hint = options(s)[0]?.g || [];
    }
    const hi = preview ? hint[0] : null;
    const marked =
      state.tool > 0
        ? toolCells(state.tool, state.target).filter((j) => !lv || s.b[j] >= 0)
        : preview
          ? hint
          : queue >= 0
            ? group(s.b, queue)
            : [];
    if (!main()) box(LEFT - 5, TOP - 5, EDGE + 10, EDGE + 10, 20, '#b7b989');
    const native =
      !opts.levels &&
      opts.boardLayer &&
      main() &&
      now - state.shuffledAt >= 310 &&
      !a &&
      !over &&
      !state.won &&
      !state.paused &&
      !marked.length &&
      now - badtime >= 300;
    opts.boardLayer?.sync(native ? s.b : null);
    if (native) return;
    c.save();
    c.beginPath();
    roundRect(c, LEFT - 5, TOP - 5, EDGE + 10, EDGE + 10, 20);
    c.clip();
    lv?.board(c, now, !a && !over && !state.won);
    for (let i = 0; i < CELL_COUNT; i++) {
      let x = cx(i),
        y = cy(i),
        z = 1;
      if (a && t < CLEAR.drop && a.g.includes(i)) continue;
      const cat = a && t < CLEAR.drop ? a.old[i] : s.b[i];
      if (a && t >= CLEAR.drop && a.from[i] !== i) y += dropOffset(t, i, a.from[i], CELL);
      if (a && t >= CLEAR.drop && lv?.run.spawned.has(i)) z = ease((t - CLEAR.drop) / 230);
      if (now - badtime < 300 && i === wrong) x += 3 * Math.sin((now - badtime) * 0.07);
      if (now - state.shuffledAt < 310) z = 1 - 0.35 * Math.sin((Math.PI * (now - state.shuffledAt)) / 310);
      const glow = marked.includes(i);
      if (glow) {
        const wave = Math.sin(now * 0.008);
        z = 0.97 + 0.035 * wave;
        c.shadowColor = '#fffbc0';
        c.shadowBlur = 18;
        box(x - CELL / 2, y - CELL / 2, CELL, CELL, 14, '#fffaca', '#fff8ad');
        c.shadowBlur = 0;
      }
      if (z > 0) {
        c.save();
        c.beginPath();
        const size = (CELL - 2) * z;
        roundRect(c, x - size / 2, y - size / 2, size, size, (lv?.faces && cat < 0 ? 6 : 13) * z);
        c.clip();
        if (state.target >= 0 && !glow) c.globalAlpha = 0.48;
        if (cat >= 0) tile(cat, x - size / 2, y - size / 2, size, size);
        lv?.cell(c, cat, i, x, y, size, t);
        c.restore();
      }
    }
    if (a && t < CLEAR.drop) drawSelection(c, a, t, tile, lv?.run.action === 'rabbit');
    if (a) lv?.effects(c, t);
    if (a) drawBurst(c, a, t, font);
    c.restore();
    if (hi != null && preview) {
      let x = cx(hi) + 12,
        y = cy(hi) + 12;
      c.save();
      c.globalAlpha = 0.77;
      oval(x, y, 7, 7, 'white');
      c.beginPath();
      c.arc(x, y, 9 + 4 * ((now % 720) / 720), 0, tau);
      c.strokeStyle = 'white';
      c.lineWidth = 3;
      c.stroke();
      c.restore();
    }
    if (a && t < 320 && !a.delay) {
      for (let j = 0; j < a.g.length; j++) {
        const i = a.g[j],
          v = clamp((t - 55 - j * 9) / 210);
        if (v === 0 || v === 1) continue;
        let x = mix(cx(i), 151, v) + 32 * Math.sin(Math.PI * v),
          y = mix(cy(i), 258, v);
        c.save();
        c.globalAlpha = Math.sin(v * Math.PI);
        spark(x, y, 12, v * 3, '#fffbc7');
        oval(x, y, 4, 4, '#ffbe45');
        c.restore();
      }
    }
  }
  const cos = Math.cos,
    sin = Math.sin;
  const frames = [
    [18, 90, 486, 377, 259, 446, 0.465],
    [539, 60, 431, 419, 761, 453, 0.468],
    [1033, 40, 487, 416, 1289, 249, 0.424],
    [7, 545, 502, 451, 260, 776, 1],
    [540, 602, 463, 332, 782, 767, 0.21],
    [1053, 557, 454, 411, 1275, 767, 0.24],
  ];
  function magic(k, x, y, z = 1, r = 0) {
    const [sx, sy, w, h, ax, ay, f] = frames[k];
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(z * f, z * f);
    c.drawImage(atlas, sx, sy, w, h, sx - ax, sy - ay, w, h);
    c.restore();
  }
  function alpha(a, fn) {
    if (a <= 0) return;
    c.save();
    c.globalAlpha *= clamp(a);
    fn();
    c.restore();
  }
  function line(x, y, X, Y, w, col) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.stroke();
  }
  function ring(x, y, r, col, w = 2, sy = 1) {
    if (r <= 0) return;
    c.beginPath();
    ellipse(c, x, y, r, r * sy, 0, 0, tau);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function halo(x, y, r, col = '#ffe77b') {
    if (r <= 0) return;
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + '00');
    oval(x, y, r, r, g);
  }
  function moon(x, y, r, rot, col) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.beginPath();
    c.arc(0, 0, r, -1.42, 1.42);
    c.bezierCurveTo(-r * 0.06, r * 0.88, -r * 0.08, -r * 0.88, r * 0.15, -r * 0.989);
    c.fillStyle = col;
    c.fill();
    c.restore();
  }
  function beam(x, y, X, Y, w, col) {
    let g = c.createLinearGradient(x, y, X, Y);
    g.addColorStop(0, col + '00');
    g.addColorStop(1, col);
    line(x, y, X, Y, w, g);
  }
  function sigil(x, y, r, angle, sy = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, sy);
    c.rotate(angle);
    ring(0, 0, r, '#ffdc79', 2);
    ring(0, 0, r * 0.93, '#fff9e3', 1.1);
    ring(0, 0, r * 0.75, '#6ee9fb', 1.5);
    for (let i = 0; i < 24; i++) {
      c.rotate(tau / 24);
      if (i % 3 === 0) {
        spark(r, 0, r * 0.097, 0, '#ffe88e');
        line(r * 0.75, 0, 0, r * 0.75, 1, '#ffeaa695');
      } else line(r * 0.89, 0, r * 0.85, 0, 2, '#95edff');
    }
    c.restore();
  }
  function zone(t, a, b) {
    return clamp((t - a) / (b - a));
  }
  function gate(t, a, b, d) {
    return Math.min(zone(t, a, a + d), 1 - zone(t, b - d, b));
  }
  function sky(t, a, b, opacity, bleed?: [number, number, number, number]) {
    alpha(opacity * gate(t, a, b, 154), () => {
      let g = c.createLinearGradient(0, 70, 0, 375);
      g.addColorStop(0, '#0c1d52');
      g.addColorStop(0.65, '#1d4177');
      g.addColorStop(1, '#457e9a');
      c.fillStyle = g;
      const r = bleed || [0, 77, 520, 277];
      c.fillRect(r[0], r[1], r[2], r[3]);
      for (let j = 0; j < 47; j++)
        spark(
          (j * 183 + 45) % 530,
          85 + ((j * 69 + t * 0.013) % 259),
          1 + (j % 4) * 0.7,
          0,
          j % 2 ? '#a3eeff' : '#ffefb5'
        );
    });
  }

  const stageView = {
    c,
    A,
    clamp,
    mix,
    ease,
    zone,
    gate,
    alpha,
    tau,
    beam,
    moon,
    halo,
    spark,
    sigil,
    oval,
    tiger,
    sprite,
    magic,
    txt,
    line,
    get active() {
      return state.active;
    },
    get now() {
      return state.now;
    },
    get attack() {
      return state.attack;
    },
    get auto() {
      return state.auto;
    },
    get over() {
      return state.over;
    },
    get gardenMain() {
      return main();
    },
  };
  const effects = sunAndMoon(stageView);
  const {
    quick,
    heavy,
    fishCast,
    shadows,
    ultPose,
    jab,
    smash,
    roll,
    launch,
    sunsetPose,
    cosmos,
    sunsetScene,
    contact,
    chip,
    streak,
  } = effects;
  const tileX = (i) => gridX(cx(i), state.showing),
    tileY = (i) => gridY(cy(i), state.showing);
  function tile(id, x, y, w, h) {
    const faces = opts.levels?.faces ?? ownFaces;
    if (faces) c.drawImage(faces, 128 * id, 0, 128, 128, x, y, w, h);
    else if (main()) c.drawImage(A.garden, 2 * (10 + 80 * id), 1636, 128, 128, x, y, w, h);
    else paintTile(c, A, id, x, y, w, h);
  }
  function controls() {
    const { showing, free, sound, selected, stage, auto, rate } = state;
    if (!showing) {
      for (const [x, w, str, on] of [
        [13, 145, '招式预览', true],
        [167, 111, free ? '换棋盘' : '重来', false],
        [287, 124, free ? '限步闯关' : '自由试玩', false],
        [420, 87, sound ? '静音' : '有声', false],
      ] as [number, number, string, boolean][]) {
        box(x, 950, w, 59, 16, on ? '#437969' : '#f4dfb9', on ? '#315c50' : '#d9ba8c');
        txt(str, x + w / 2, 980, 22, on ? '#fff7df' : '#623d29');
      }
      return;
    }
    for (let id = 0; id < 4; id++) {
      const x = 8 + 127 * id,
        on = selected === id;
      box(x, 855, 121, 46, 12, on ? colors[id] : '#fff6e5', on ? '#f7ce72' : '#d3b285');
      tile(id, x + 8, 861, 34, 34);
      txt(names[id], x + 79, 879, 20, on ? '#fff6d9' : '#664731');
    }
    for (let j = 0; j < 5; j++) {
      const x = 58 + 101 * j,
        on = stage === j,
        col = colors[selected];
      box(x - 47, 907, 94, 59, 13, on ? col : '#fff7e8', on ? '#e7bb5d' : '#d4ba8b');
      txt(labels[j], x, 924, 20, on ? '#fff2bc' : col);
      txt(artNames[selected][j], x, 949, artNames[selected][j].length > 4 ? 17 : 19, on ? '#fff' : col);
    }
    for (let [x, v, on] of [
      [67, auto ? '停止' : '连播', auto],
      [195, rate < 1 ? '正常' : '慢放', rate < 1],
      [324, '回到棋盘', true],
      [452, sound ? '静音' : '有声', false],
    ] as [number, string, boolean][]) {
      box(x - 59, 973, 118, 43, 14, on ? '#456853' : '#eed9b6');
      txt(v, x, 995, 21, on ? '#ffefd7' : '#654025');
    }
  }
  function tick(dt: number) {
    if (state.paused) return;
    session.tick(dt);
    if (opts.levels?.campaign && state.won) {
      opts.levels.solve?.(state);
      const next = opts.levels.autoNext?.(state);
      if (next !== undefined) {
        opts.levels.run.index = next;
        init();
        return;
      }
    }
    syncIdleScale(state.now);
    if (!state.won) duo.rests.update();
  }

  const duo = ballAndBear(stageView, effects);
  function battle(t, bleed?: [number, number, number, number]) {
    const { attack, active, now } = state;
    if (!attack) {
      duo.rests.draw();
      return;
    }
    if (active > 1) {
      if (attack && t < 0) entry(attack, now - attack.t);
      else duo.play(active - 2, attack?.k ?? -1, t);
      return;
    }
    if (t < 0) {
      entry(attack, now - attack.t);
      return;
    }
    const k = attack.k;
    if (active) {
      if (k === 1) heavy(t, bleed);
      else [quick, heavy, fishCast, shadows, ultPose][k](t);
    } else [jab, smash, roll, launch, sunsetPose][k](t);
  }
  function enemy(t) {
    const { attack, active, now, s } = state;
    const caught = active === 3 && attack?.k === 4;
    if (caught && t >= 1550 && t < 1798) return;
    const a = attack,
      h = a?.hits
        .slice()
        .reverse()
        .find((h) => h.done),
      q = h ? t - h.t - (caught ? 248 : 0) : 999,
      k = a?.k ?? 0;
    let kick = sin(Math.PI * (1 - (1 - clamp((q - 37) / 290)) ** 2)),
      fade = !s.hp && a && a.hits.every((h) => h.done) ? ease((q - 125) / 330) : 0;
    if (!s.hp && !attack) return;
    let x = 410 + kick * [17, 35, 19, 21, 47][k],
      y = 343 - kick * [21, 58, 26, 45, 113][k] - 3 * (1 + sin(now * 0.005)),
      angle = 0.26 * kick;
    if (!active && k === 3 && t >= 382 && t < 956) {
      let u = t < 641 ? 0.5 * zone(t, 382, 641) : 0.5 + 0.5 * zone(t, 641, 956) ** 2.2;
      x = 410 - 23 * sin(Math.PI * u);
      y = 342 - 127 * (1 - (2 * u - 1) ** 2);
      angle = sin(Math.PI * u) * 0.79;
    }
    if (!active && k === 4 && t > 1530) y -= 26 * kick;
    alpha(1 - fade, () => {
      oval(x, 344, 62, 7, '#97603438');
      const flash = q < 79;
      const poseAngle = angle + 0.035 * sin(now * 0.004);
      if (flash && supportsFilter) c.filter = 'brightness(1.42)';
      sprite(6, x, y, 1 - fade * 0.8, false, poseAngle);
      if (flash && supportsFilter) c.filter = 'none';
      // No lighter/composite fallback: WeChat's iOS/Android 2D canvas does not
      // support the 'lighter' operator. A missed flash is better than a broken frame.
    });
  }
  function impacts(t) {
    const { attack, active } = state;
    if (!attack) return;
    let { hits, k } = attack;
    for (let [j, h] of hits.entries()) {
      const age = t - h.t;
      if (age < 0 || age > 440) continue;
      let x = active ? [382, 366, 379, 376, 384][k] : [380, 381, 372, 375, 366][k];
      let y = active ? [271, 300, 280, j === 3 ? 295 : 267, 292][k] : [270, 323, 271, j ? 310 : 253, 325][k];
      const z = [0.54, 1.09, 0.75, 0.85, 1.43][k];
      if (active < 2) {
        contact(age, x, y, z, !active);
        chip(age, x, y, !active, z, k === 1 ? 21 : 12);
      }
      if (k !== 4) {
        const X = 436 - (j % 2) * 66,
          Y = 146 - 28 * ease(age / 250) - (j % 2) * 9;
        alpha(clamp((326 - age) / 133), () =>
          txt((main() ? '+' : '−') + h.d, X, Y, [39, 57, 40, 39][k], colors[active], 6)
        );
      }
    }
  }
  function render() {
    const { attack, now, showing, active, free, s, badtime, queue, stage, rate, paused, over } = state;
    syncIdleScale(now);
    const elapsed = attack ? now - attack.t : -1,
      t = attack ? elapsed - attack.delay : -1,
      k = attack?.k ?? -1;
    const lastHit = attack?.hits
        .slice()
        .reverse()
        .find((h) => h.done),
      age = lastHit ? t - lastHit.t : 999;
    const live = main();
    const g = layout;
    function base() {
      c.setTransform(scale, 0, 0, scale, 0, 0);
      if (live) {
        c.translate(g.x, g.y ?? 0);
        c.scale(g.sx, g.sy);
      } else if (g) {
        const p = g.preview;
        c.translate(p.x, p.y);
        c.scale(p.sx, p.sy);
      }
    }
    base();
    if (live) {
      garden.backdrop(g);
    } else {
      opts.panels?.hide();
      if (g) {
        c.fillStyle = '#3c5f50';
        c.fillRect(-5000, -5000, 10520, 11024);
      }
      c.drawImage(bg, 0, 0, 520, 1024);
      const hp = lastHit ? mix(lastHit.hp0, s.hp, ease(age / 145)) : s.hp;
      txt(showing ? names[active] : free ? '第 ' + s.round + ' 波' : '剩 ' + s.moves + ' 步', 76, 42, 27);
      box(145, 27, 291, 30, 15, '#cda982');
      if (hp > 0) box(145, 27, 291 * clamp(hp / s.max), 30, 15, '#d9653f');
      txt(s.hp + ' / ' + s.max, 290, 43, 23, '#fffcef');
      box(467, 29, 8, 26, 4, '#604022');
      box(481, 29, 8, 26, 4, '#604022');
    }
    c.save();
    // Garden main mode: the 3rd/4th skill backdrops used to stop at the old
    // battle window, leaving the top strip and side margins as garden. Extend
    // them full-bleed (top of screen down to the flower garland) while the
    // board, garland, HUD and tools keep drawing on top afterwards.
    // k=2/3 are the 3rd/4th skill backdrops. Siamese k=1 (4-5 heavy) is the
    // only 2nd-tier attack with its own blue backdrop; the other cats have none.
    const bleed =
      live && (k === 2 || k === 3 || (k === 1 && active === 1)) && g
        ? (g.maple
            ? ([
                (g.viewLeft! - g.battleLeft) / g.battleScale,
                (g.viewTop! - g.battleTop) / g.battleScale,
                (g.viewRight! - g.viewLeft!) / g.battleScale,
                (g.grid - 6 - g.viewTop!) / g.battleScale,
              ] as [number, number, number, number])
            : ([
                (0 - g.battleLeft) / g.battleScale,
                (0 - g.battleTop) / g.battleScale,
                (g.span - g.battleLeft) / g.battleScale - (0 - g.battleLeft) / g.battleScale,
                (g.grid - 6 - g.battleTop) / g.battleScale - (0 - g.battleTop) / g.battleScale,
              ] as [number, number, number, number]))
        : undefined;
    if (live) {
      c.translate(g.battleLeft, g.battleTop);
      c.scale(g.battleScale, g.battleScale);
    }
    c.beginPath();
    if (bleed) c.rect(bleed[0], bleed[1], bleed[2], bleed[3]);
    else if (live && g?.maple) {
      c.rect(
        (0 - g.battleLeft) / g.battleScale,
        (0 - g.battleTop) / g.battleScale,
        390 / g.battleScale,
        330 / g.battleScale
      );
    } else c.rect(0, 77, 520, 281);
    c.clip();
    if (active >= 2) {
      duo.backdrop(active - 2, k, t, bleed);
    } else if (active === 1) {
      if (k === 3) sky(t, 27, 1460, 0.93, bleed);
      if (k === 2) sky(t, 65, 1206, 0.45, bleed);
    } else if (k >= 2 && k <= 3) {
      alpha(gate(t, 82, durations[0][k] - 80, 160), () => {
        const g = c.createLinearGradient(0, 77, 0, 357);
        g.addColorStop(0, '#671c35e3');
        g.addColorStop(0.69, '#ac3019ab');
        g.addColorStop(1, '#ffac465c');
        c.fillStyle = g;
        const r = bleed || [0, 77, 520, 288];
        c.fillRect(r[0], r[1], r[2], r[3]);
        for (let i = 0; i < 34; i++) {
          let y = 348 - ((t * 0.12 + i * 61) % 265);
          streak((i * 53) % 524, y, ((i * 53) % 524) + 4, y - 13, 4, '#ffdb66');
        }
      });
    }
    if (age < 170) {
      const j = [1.4, 6, 2.9, 4, 9][k] * (1 - age / 170);
      c.translate(j * sin(age * 0.109), j * cos(age * 0.13));
    }
    // The level campaign is the mainline now, so it gets the same idle/attack
    // scale tween and full-bleed skill backdrops as the wave preview.
    const gardenMain = live;
    if (gardenMain) {
      const idle = idleScaleAt(now);
      const enemyScale = 1 + 0.17 * idle;
      c.save();
      c.translate(410, 344);
      c.scale(enemyScale, enemyScale);
      c.translate(-410, -344);
      enemy(t);
      c.restore();
      const pivot = homePoses[attack && t < 0 ? attack.before : active];
      const catScale = 1 + 0.1 * idle;
      c.save();
      c.translate(pivot.x, pivot.y);
      c.scale(catScale, catScale);
      c.translate(-pivot.x, -pivot.y);
      battle(t, bleed);
      c.restore();
    } else if (live && !attack) {
      // Keep the idle silhouettes large and clear, including on compact screens.
      c.save();
      c.translate(410, 344);
      c.scale(1.17, 1.17);
      c.translate(-410, -344);
      enemy(t);
      c.restore();
      c.save();
      c.translate(121, 344);
      c.scale(1.1, 1.1);
      c.translate(-121, -344);
      battle(t, bleed);
      c.restore();
    } else {
      enemy(t);
      battle(t, bleed);
    }
    impacts(t);
    c.restore();
    if (!live) {
      const n = attack?.g.length;
      let title =
        now - badtime < 710
          ? '两只相连才能出击'
          : queue >= 0
            ? '下一击 · ' + names[s.b[queue]]
            : attack
              ? artNames[active][k] + '   /   ' + n + ' 只'
              : showing
                ? artNames[active][stage] + '   /   ' + labels[stage] + ' 只'
                : '点相连的同种猫咪出击';
      if (rate < 1) title = '½   ' + title;
      txt(title, 260, 378, 23, colors[active], 3);
    }
    c.save();
    if (live) {
      c.translate(g.boardLeft, g.boardTop);
      c.scale(g.gridScale, g.gridScale);
    }
    if (showing) {
      c.translate(260, 401);
      c.scale(PREVIEW_SCALE, PREVIEW_SCALE);
      c.translate(-260, -404);
    }
    grid(elapsed);
    c.restore();
    if (live) {
      if (g.maple) {
        if (!paused && !state.won && !state.over && k !== 4) opts.mapleHud?.render(c, g, hudState() as any);
      } else {
        garden.controls(g, !opts.levels && !paused && k !== 4 && !state.won, !!opts.levels);
        opts.levels?.hud(c, g, state);
      }
    } else controls();
    if (live && g?.maple && state.over) opts.levels?.loss?.(c, g, state);
    if (attack && t < 0) {
      c.save();
      if (live) {
        c.translate(g.battleLeft, g.battleTop);
        c.scale(g.battleScale, g.battleScale);
      }
      fromTile(attack, elapsed);
      c.restore();
    }
    if (live) c.setTransform(scale, 0, 0, scale, 0, 0);
    const exitFrame =
      live && g
        ? {
            x: g.x + g.battleLeft * g.sx,
            y: g.battleTop * g.sy,
            sx: g.battleScale * g.sx,
            sy: g.battleScale * g.sy,
          }
        : undefined;
    if (k === 4) {
      alpha(gate(t, 0, 440, 130), () => {
        for (let j = 0; j < attack.g.length; j++) {
          const i = attack.g[j],
            x = live ? g.board.x + cx(i) * g.board.sx : tileX(i),
            y = live ? g.board.y + cy(i) * g.board.sy : tileY(i),
            u = zone(t, j * 9, 340 + j * 5);
          const X = mix(x, 260, u),
            Y = mix(y, 317, u);
          beam(x, y, X, Y, 3, '#fff7b0');
          spark(X, Y, 10, t * 0.006, '#fff7bf');
        }
      });
      if (active >= 2) duo.finale(active - 2, t, exitFrame);
      else if (active) cosmos(t);
      else sunsetScene(t);
      const damageAge = age - (active === 3 ? 240 : 0);
      if (damageAge < 633)
        alpha(gate(damageAge, 112, 633, 96), () =>
          txt((main() ? '+' : '−') + attack.d, 387, 149, 69, '#bf3414', 7)
        );
    }
    if (live && opts.levels?.run.bonus && attack && attack.hits.every((hit) => hit.done)) {
      c.save();
      base();
      opts.levels.reward(c, g, opts.levels.run.bonus, age);
      c.restore();
    }
    if (paused && live && g?.maple) {
      c.save();
      base();
      c.fillStyle = 'rgba(49,37,29,0.42)';
      c.fillRect(g.viewLeft!, g.viewTop!, g.viewRight! - g.viewLeft!, g.viewBottom! - g.viewTop!);
      c.shadowColor = '#30170b55';
      c.shadowBlur = 12;
      c.shadowOffsetY = 5;
      box(45, 330, 300, 190, 26, '#fff4da');
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      box(48, 333, 294, 184, 23, '#fff4da', '#e8bd76');
      txt('暂停休息', 195, 368, 33, '#6f3a1b');
      txt('轻点继续', 195, 408, 20, '#7b4a2c');
      box(125, 443, 140, 38, 19, '#fff5dc', '#bb743d');
      txt('回小院', 195, 462.5, 19, '#79401f');
      c.restore();
    } else if (paused || (over && !opts.levels)) {
      box(0, 0, 520, 1024, 0, '#31251d66');
      box(68, 407, 384, 183, 26, '#fff4da');
      txt(paused ? '暂停休息' : over, 260, 465, 40);
      txt(paused ? '轻点继续' : '轻点再玩一次', 260, 537, 25);
    }
    if (live && g && state.won) {
      c.save();
      base();
      drawVictory(c, g, A, victoryContent(state, opts.levels?.run), {
        age: state.now - state.wonAt,
        font,
        pieces: opts.levels?.pieces,
        reduced: !!opts.reducedMotion?.(),
      });
      c.restore();
    }
  }

  // Player input is normalized to the host texture, then inverted through the
  // same per-region transforms used for the scene and the native grid.
  let aiming = false;
  let victoryLockedAt = -1;
  function victoryAction(action: 'home' | 'next') {
    if (state.now - state.wonAt < VICTORY_READY_MS) return;
    if (victoryLockedAt === state.wonAt) return;
    victoryLockedAt = state.wonAt;
    opts.trace?.('victory.' + action, {
      cat: state.winnerCat,
      level: opts.levels?.run.index,
    });
    if (action === 'home') {
      opts.levels?.solve?.(state);
      opts.onHome?.();
      return;
    }
    if (opts.levels) {
      const run = opts.levels.run;
      if (opts.levels.campaign) {
        opts.levels.solve?.(state);
        run.index = opts.levels.nextLevel?.() ?? run.index;
      } else if (run.index < allLevels.length - 1) run.index++;
      init();
      opts.audio?.cue('ok');
    } else session.nextWave();
  }
  function tap(x: number, y: number) {
    const g = layout;
    if (!g) return clickAt(x, y);
    if (state.paused) {
      if (g.maple) {
        const p = maplePoint(g, x, y);
        const hit = [117, 435, 156, 54];
        if (p.x >= hit[0] && p.x <= hit[0] + hit[2] && p.y >= hit[1] && p.y <= hit[1] + hit[3]) {
          opts.onHome?.();
          return;
        }
      }
      return clickAt(x, y);
    }
    if (!main()) {
      const p = g.preview;
      const px = (x - p.x) / p.sx,
        py = (y - p.y) / p.sy;
      if (px >= 0 && px < 520 && py >= 0 && py < 1024) clickAt(px, py);
      return;
    }
    const { x: u, y: v } = g.maple ? maplePoint(g, x, y) : gardenPoint(g, x, y);
    const ultimate = state.attack?.k === 4;
    if (state.won) {
      if (state.now - state.wonAt >= VICTORY_READY_MS) {
        const action = victoryHit(g, u, v);
        if (action) victoryAction(action);
      }
      return;
    }
    if (opts.levels) {
      const action = opts.levels.navigate(g, u, v, false, !!state.over);
      if (action === 'home') {
        opts.onHome?.();
        return;
      }
      if (typeof action === 'number' && !state.attack) {
        opts.levels.run.index = action;
        init();
        opts.audio?.cue('ok');
        return;
      }
      if (state.over) return;
    }
    if (g.maple) {
      // Browser-only fallback regions. In Cocos the native BattleHUD buttons
      // intercept these touches before the board layer sees them. During the
      // full-screen 10+ ultimate the HUD is hidden in both paths, so those
      // regions must be inert instead of falling through to the fallback.
      if (!ultimate && v >= 60 && v <= 114) {
        if (u >= 7 && u < 54) {
          session.togglePause();
          return;
        }
        if (u >= 54 && u <= 102) {
          session.toggleSound();
          return;
        }
      }
      if (!ultimate && v >= MAPLE_GOAL_Y && v <= MAPLE_GOAL_Y + 75 && opts.mapleHud?.tap(u, v, hudState() as any)) return;
      const tid = ultimate ? -1 : mapleToolAt(g, x, y);
      if (tid >= 0) {
        const before = state.stock[tid];
        const was = state.tool;
        session.chooseTool(tid);
        if (!before) opts.mapleHud?.notify('道具已用完', state);
        else if (tid === 0) {
          if (state.stock[0] < before) opts.mapleHud?.notify('已重新打乱', state);
        } else if (state.tool === tid && was !== tid) opts.mapleHud?.notify(mapleToolHint(tid, state), state);
        return;
      }
      const ci = mapleCell(g, x, y);
      if (ci >= 0) {
        const p = mapleBoardPoint(g, x, y);
        clickAt(p.x, p.y);
      }
      return;
    }
    if (v >= g.hud - 3 && v < g.hud + 47) {
      if (u >= 9 && u <= 60) clickAt(480, 42);
      if (u >= 63 && u <= 113) session.toggleSound();
      return;
    }
    const id = toolAt(g, u, v);
    if (id >= 0) {
      session.chooseTool(id);
      return;
    }
    const i = gardenCell(g, x, y);
    if (i >= 0) {
      const p = boardPoint(g, x, y);
      clickAt(p.x, p.y);
    }
  }
  function cancelAim() {
    aiming = false;
    session.aim(-1);
  }
  function press(x: number, y: number) {
    cancelAim();
    const cellAt = (px: number, py: number) => {
      const g = layout;
      if (!g) return -1;
      return g.maple ? mapleCell(g, px, py) : gardenCell(g, px, py);
    };
    if (main() && !state.paused && !state.won && state.tool > 0 && cellAt(x, y) >= 0) {
      aiming = true;
      session.aim(cellAt(x, y));
    } else tap(x, y);
  }
  function aim(x: number, y: number) {
    if (!aiming) return;
    if (layout?.maple) session.aim(mapleCell(layout, x, y));
    else if (layout) session.aim(gardenCell(layout, x, y));
  }
  function release(x: number, y: number) {
    if (!aiming) return;
    cancelAim();
    if (!layout) return;
    const cell = layout.maple ? mapleCell(layout, x, y) : gardenCell(layout, x, y);
    if (cell >= 0 && !state.paused && !state.won && state.tool > 0) tap(x, y);
  }
  paper();
  if (!opts.defer) {
    init();
    render();
  }
  const core: GameApi = {
    clickAt: tap,
    press,
    aim,
    release,
    cancelAim,
    resize(g) {
      cancelAim();
      layout = g;
    },
    tick,
    render,
    init,
    setSound,
    toggleSound: session.toggleSound,
    togglePause: session.togglePause,
    chooseTool: session.chooseTool,
    uiState: () => ({
      s: { b: state.s.b.slice(), hp: state.s.hp, max: state.s.max, moves: state.s.moves, round: state.s.round },
      stock: state.stock.slice(),
      tool: state.tool,
      target: state.target,
      paused: state.paused,
      won: state.won,
      over: state.over,
      showing: state.showing,
      // The full-screen 10+ ultimate owns the screen; native HUD and Canvas
      // fallback controls both yield to it for the length of the attack.
      ultimate: state.attack?.k === 4,
      sound: state.sound,
      now: state.now,
      level: opts.levels?.run,
      levelProgress: opts.levels?.progress,
    }),
    isPaused: () => state.paused,
    canPromptUpdate: () => !state.attack && !state.auto && !state.paused && !state.won,
  };
  // Build-time release variants always return only the core API, even if a
  // caller passes dev:true or WeChat runs the package in the develop env.
  if (opts.dev === false || !DIAGNOSTICS_BUILD) return core;
  return {
    ...core,
    key: session.key,
    currentAttack: () => state.attack,
    inspect() {
      const age = state.now - state.wonAt;
      const victory =
        layout && state.won
          ? {
              age,
              ready: age >= VICTORY_READY_MS,
              locked: victoryLockedAt === state.wonAt,
              content: victoryContent(state, opts.levels?.run),
              buttons: victoryFrame(layout).buttons,
            }
          : null;
      return {
        ...state,
        layout,
        rest: duo.rests.state(),
        options: options(state.s),
        level: opts.levels?.run,
        levelProgress: opts.levels?.progress,
        faces: opts.levels?.faces ?? ownFaces,
        victory,
      };
    },
    resting() {
      return duo.rests.state().which >= 0;
    },
    debug: {
      paperFrame() {
        c.setTransform(scale, 0, 0, scale, 0, 0);
        c.drawImage(bg, 0, 0, 520, 1024);
      },
      start,
      preview,
      /** Dev/test helper: put a 10+ group on the current board and start it. */
      forceUltimate(cat = 0) {
        if (!main() || state.paused || state.won || state.over || state.attack) return;
        const c = ((Math.floor(cat) % 4) + 4) % 4;
        const b = state.s.b;
        for (let i = 0; i < b.length; i++) b[i] = i < 10 ? c : (c + 1 + (i % 3)) % 4;
        start(0);
      },
      rests: duo.rests,
      cx: (i) => (main() ? layout.board.x + cx(i) * layout.board.sx : cx(i)),
      cy: (i) => (main() ? layout.board.y + cy(i) * layout.board.sy : cy(i)),
      setActive: session.setActive,
    },
  };
}
