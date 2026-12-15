import type { Art } from './Art';
import type { GardenLayout } from './GardenLayout';
import { createGame, type GameApi, type GameOptions } from './Game';
import { createHome, type HomeApi } from './Home';
import type { HomeLayout } from './HomeLayout';
import { loadLevelProgress, resetLevelProgress } from './LevelProgress';
import { roundRect } from './Drawing';
import type { Tone } from './Sound';

export interface AppOptions extends GameOptions {
  /** Show the new courtyard home before the first battle. */
  home?: boolean;
  homeLayout?: HomeLayout;
}

export interface AppApi extends Omit<GameApi, 'resize'> {
  resize(garden: GardenLayout, home?: HomeLayout): void;
  /** Start a fresh wave battle from the home screen. */
  startRun(): void;
  /** Leave battle and return to the courtyard home. */
  showHome(): void;
  /** Dev/test helper: clear the saved campaign and return to the home screen. */
  resetProgress(): void;
}

// The button is drawn inside the existing 520x1024 pause card. It sits under
// "轻点继续" so tapping the rest of the card keeps the original resume behavior.
const PAUSE_HOME = [190, 550, 140, 34];
const PAUSE_HOME_HIT = [186, 546, 148, 42];
const inside = (r: number[], x: number, y: number) =>
  x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

export function createApp(
  cv: HTMLCanvasElement,
  A: Art,
  makeCanvas: (w: number, h: number) => HTMLCanvasElement,
  playTone: Tone,
  opts: AppOptions = {}
): AppApi {
  const c = cv.getContext('2d', { alpha: false })!;
  let mode: 'home' | 'battle' = opts.home && opts.homeLayout ? 'home' : 'battle';
  let home: HomeApi | undefined;
  let homeLayout = opts.homeLayout;
  let game!: GameApi;
  let soundOn = opts.sound !== false;
  const hostOnHome = opts.onHome;
  const hostOnSoundChange = opts.onSoundChange;
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'bold';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;

  function hideNative() {
    opts.boardLayer?.sync(null);
    opts.panels?.hide();
  }

  function homeVisible() {
    return mode === 'home' && !!home && !!homeLayout;
  }

  function paintHome() {
    if (!home || !homeLayout) return;
    const scale = cv.width / 520;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.save();
    c.translate(homeLayout.x, 0);
    c.scale(homeLayout.sx, homeLayout.sy);
    home.render(homeLayout);
    c.restore();
  }

  function showHome() {
    if (!home || !homeLayout) return;
    if (mode !== 'home') home.reset();
    mode = 'home';
    hideNative();
    paintHome();
  }

  function resetProgress() {
    resetLevelProgress();
    if (opts.levels?.campaign) opts.levels.run.index = 0;
    if (home && homeLayout) {
      home.reset();
      mode = 'home';
      hideNative();
      paintHome();
    } else {
      game.init(true);
    }
  }

  function startRun() {
    if (opts.levels?.campaign) {
      opts.levels.run.index = loadLevelProgress().current - 1;
    }
    mode = 'battle';
    game.init(true);
    game.render();
  }

  function render() {
    if (!homeVisible()) {
      game.render();
      // The victory screen has its own "返回" action. Pause keeps the original
      // card and gets one small, clearly labeled exit only in home-enabled builds.
      if (home && mode === 'battle' && game.isPaused()) {
        const [x, y, w, h] = PAUSE_HOME;
        c.save();
        c.setTransform(cv.width / 520, 0, 0, cv.width / 520, 0, 0);
        c.shadowColor = '#5c2d1538';
        c.shadowBlur = 4;
        c.shadowOffsetY = 2;
        c.beginPath();
        roundRect(c, x, y, w, h, h / 2);
        c.fillStyle = '#fff5dc';
        c.fill();
        c.shadowColor = 'transparent';
        c.shadowBlur = 0;
        c.shadowOffsetY = 0;
        c.beginPath();
        roundRect(c, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
        c.strokeStyle = '#bb743d';
        c.lineWidth = 2;
        c.stroke();
        c.beginPath();
        roundRect(c, x + 3, y + 3, w - 6, h - 8, h / 2);
        c.strokeStyle = '#fffdf2';
        c.lineWidth = 1.2;
        c.stroke();
        c.font = font(19);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#79401f';
        c.fillText('回小院', x + w / 2, y + h / 2 + 0.5);
        c.restore();
      }
      return;
    }
    hideNative();
    paintHome();
  }

  function routePress(x: number, y: number) {
    if (homeVisible()) {
      home!.press(x, y, homeLayout!);
      return;
    }
    if (home && homeLayout && game.isPaused() && inside(PAUSE_HOME_HIT, x, y)) {
      showHome();
      return;
    }
    game.press(x, y);
  }

  game = createGame(cv, A, makeCanvas, playTone, {
    ...opts,
    onSoundChange: (on) => {
      soundOn = !!on;
      hostOnSoundChange?.(on);
    },
    onHome: () => {
      if (home) showHome();
      hostOnHome?.();
    },
  });
  if (opts.home && homeLayout) {
    home = createHome(c, A, {
      onStart: startRun,
      soundOn: () => soundOn,
      setSound: (on) => game.setSound(on),
      campaign: !!opts.levels?.campaign,
      fontFamily: opts.fontFamily,
      fontWeight: opts.fontWeight,
    });
  }

  const app: AppApi = {
    clickAt(x: number, y: number) {
      if (homeVisible()) {
        home!.press(x, y, homeLayout!);
        return;
      }
      if (home && homeLayout && game.isPaused() && inside(PAUSE_HOME_HIT, x, y)) {
        showHome();
        return;
      }
      game.clickAt(x, y);
    },
    press: routePress,
    aim(x: number, y: number) {
      if (!homeVisible()) game.aim(x, y);
    },
    release(x: number, y: number) {
      if (!homeVisible()) game.release(x, y);
    },
    cancelAim() {
      if (!homeVisible()) game.cancelAim();
    },
    resize(garden: GardenLayout, home?: HomeLayout) {
      game.resize(garden);
      if (home) homeLayout = home;
    },
    tick(dt: number) {
      if (homeVisible()) home!.tick(dt);
      else game.tick(dt);
    },
    render,
    init(sandbox?: boolean) {
      mode = 'battle';
      if (opts.levels?.campaign) {
        opts.levels.run.index = loadLevelProgress().current - 1;
      }
      game.init(sandbox);
    },
    setSound(on: boolean) {
      game.setSound(on);
    },
    isPaused() {
      return homeVisible() ? false : game.isPaused();
    },
    canPromptUpdate() {
      return homeVisible() ? true : game.canPromptUpdate();
    },
    startRun,
    showHome,
    resetProgress,
  };
  // Dev diagnostics stay reachable through the scene coordinator, while the
  // release API remains exactly the core gameplay surface.
  if (game.inspect) {
    Object.assign(app, {
      key: (code: string) => {
        if (!homeVisible()) game.key?.(code);
      },
      inspect() {
        return {
          ...game.inspect!(),
          mode,
          home: home?.inspect(),
          homeLayout,
        };
      },
      resting: () => game.resting?.(),
      currentAttack: () => game.currentAttack?.(),
      debug: game.debug,
    });
  }
  render();
  return app;
}
