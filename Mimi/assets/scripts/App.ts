import type { Art } from './Art';
import type { GameAudio } from './AudioBank';
import type { GardenLayout } from './GardenLayout';
import { createGame, type GameApi, type GameOptions } from './Game';
import { createHome, type HomeApi } from './Home';
import type { HomeLayout } from './HomeLayout';
import { LAUNCH_HOME_GUARD_MS, type LaunchLayout } from './LaunchLayout';
import { createLaunch, type LaunchApi } from './LaunchUI';
import { loadLevelProgress, resetLevelProgress } from './LevelProgress';
import { roundRect } from './Drawing';
import type { Tone } from './Sound';

export type AppMode = 'launch' | 'home' | 'battle';

export interface AppOptions extends GameOptions {
  /** Show the new courtyard home before the first battle. */
  home?: boolean;
  homeLayout?: HomeLayout;
  /** Confirmed 枫林小径 mainline page (390x844) is in use. */
  mapleUI?: boolean;
  /** Cocos native prefabs draw the home page; Canvas keeps only battle effects. */
  nativeUI?: boolean;
  /** Standalone launch page before the first home entry (mainline only). */
  launch?: boolean;
  launchLayout?: LaunchLayout;
}

export interface AppApi extends Omit<GameApi, 'resize' | 'press' | 'aim' | 'release' | 'cancelAim'> {
  resize(garden: GardenLayout, home?: HomeLayout, launch?: LaunchLayout): void;
  press(x: number, y: number, pointerId?: number | null): void;
  aim(x: number, y: number, pointerId?: number | null): void;
  release(x: number, y: number, pointerId?: number | null): void;
  cancelAim(pointerId?: number | null): void;
  /** Start a fresh wave battle from the home screen. */
  startRun(): void;
  /** Leave battle and return to the courtyard home. */
  showHome(): void;
  /** Dev/test helper: clear the saved campaign and return to the home screen. */
  resetProgress(): void;
  mode(): AppMode;
  launchSnapshot(): any;
  homeAction(name: string, value?: number): void;
  action(name: string, value?: number): void;
  homeSnapshot(): any;
  uiState(): any;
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
  const launchConfigured = !!(opts.launch && opts.launchLayout && opts.home && opts.homeLayout);
  let mode: AppMode = launchConfigured ? 'launch' : opts.home && opts.homeLayout ? 'home' : 'battle';
  let home: HomeApi | undefined;
  let homeLayout = opts.homeLayout;
  let launch: LaunchApi | undefined;
  let launchLayout = opts.launchLayout;
  let homeGuardUntil = 0;
  let gameReady = false;
  let game!: GameApi;
  let soundOn = opts.sound !== false;
  const hostOnHome = opts.onHome;
  const hostOnSoundChange = opts.onSoundChange;
  const fontStack = opts.fontFamily || 'KaiTi,STKaiti,"Microsoft YaHei",sans-serif';
  const fontWeight = opts.fontWeight || 'bold';
  const font = (size: number) => fontWeight + ' ' + size + 'px ' + fontStack;

  // While the launch page is visible, every audio command (scene/mix/cue) is
  // dropped. This is a second line of defence on top of deferring Game.init():
  // an accidental early init/debug call can never leave a play/home track set
  // that the first touch would start.
  const gameAudio: GameAudio | undefined = opts.audio
    ? {
        scene(track) {
          if (mode !== 'launch') opts.audio!.scene(track);
        },
        mix(mix) {
          if (mode !== 'launch') opts.audio!.mix(mix);
        },
        cue(id, volume, fromMs, toMs) {
          if (mode === 'launch') return false;
          return opts.audio!.cue(id, volume, fromMs, toMs);
        },
      }
    : undefined;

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
    c.translate(homeLayout.x, homeLayout.y ?? 0);
    c.scale(homeLayout.sx, homeLayout.sy);
    home.render(homeLayout);
    c.restore();
  }

  function paintLaunch() {
    if (!launch || !launchLayout) return;
    const scale = cv.width / 520;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.save();
    c.translate(launchLayout.x, launchLayout.y ?? 0);
    c.scale(launchLayout.sx, launchLayout.sy);
    launch.render(launchLayout);
    c.restore();
  }

  // First entry into the courtyard from the launch page: no "close" cue (there
  // is nothing to close) and no battle initialization. A short input shield
  // stops the overlapping second tap of a double tap from hitting "出发".
  function enterHomeFromLaunch() {
    if (mode !== 'launch' || !home || !homeLayout) return;
    home.reset();
    mode = 'home';
    homeGuardUntil = Date.now() + LAUNCH_HOME_GUARD_MS;
    opts.audio?.scene('home');
    hideNative();
    if (!opts.nativeUI) paintHome();
  }

  function showHome() {
    // Never allow debug/test calls to bypass the launch page.
    if (mode === 'launch') return;
    if (!home || !homeLayout) return;
    if (mode !== 'home') home.reset();
    mode = 'home';
    opts.audio?.scene('home');
    opts.audio?.cue('close');
    hideNative();
    if (!opts.nativeUI) paintHome();
  }

  function resetProgress() {
    // During launch, keep both the page and the existing save untouched.
    if (mode === 'launch') return;
    resetLevelProgress();
    if (opts.levels?.campaign) opts.levels.run.index = 0;
    if (home && homeLayout) {
      home.reset();
      mode = 'home';
      opts.audio?.scene('home');
      hideNative();
      if (!opts.nativeUI) paintHome();
    } else {
      game.init(true);
      gameReady = true;
    }
  }

  function startRun() {
    if (mode === 'launch') return;
    if (opts.levels?.campaign) {
      opts.levels.run.index = loadLevelProgress().current - 1;
    }
    mode = 'battle';
    // On first entry the deferred Game initializes here, which is also when
    // Session.init() sets the play/rush music track.
    game.init(true);
    gameReady = true;
    game.render();
  }

  function render() {
    if (mode === 'launch') {
      if (!opts.nativeUI) paintLaunch();
      return;
    }
    if (!homeVisible()) {
      game.render();
      // The victory screen has its own "返回" action. Pause keeps the original
      // card and gets one small, clearly labeled exit only in home-enabled builds.
      if (home && mode === 'battle' && game.isPaused() && !opts.mapleUI) {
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
    if (!opts.nativeUI) paintHome();
  }

  function routePress(x: number, y: number, pointerId?: number | null) {
    if (mode === 'launch') {
      launch?.press(x, y, launchLayout!, pointerId);
      return;
    }
    if (homeVisible()) {
      if (Date.now() < homeGuardUntil) return;
      home!.press(x, y, homeLayout!);
      return;
    }
    if (home && homeLayout && !opts.mapleUI && game.isPaused() && inside(PAUSE_HOME_HIT, x, y)) {
      showHome();
      return;
    }
    game.press(x, y);
  }

  game = createGame(cv, A, makeCanvas, playTone, {
    ...opts,
    audio: gameAudio,
    defer: mode === 'launch',
    onSoundChange: (on) => {
      soundOn = !!on;
      hostOnSoundChange?.(on);
    },
    onHome: () => {
      if (home) showHome();
      hostOnHome?.();
    },
  });
  // Non-launch entries (wave/legacy/levels/archive) still initialize the
  // battle immediately inside createGame; reflect that in the diagnostics gate.
  if (mode !== 'launch') gameReady = true;
  if (opts.home && homeLayout) {
    home = createHome(c, A, {
      onStart: () => {
        startRun();
        opts.audio?.cue('start', 0.83);
      },
      cue: (id) => {
        if (soundOn) opts.audio?.cue(id);
      },
      soundOn: () => soundOn,
      setSound: (on) => game.setSound(on),
      campaign: !!opts.levels?.campaign,
      fontFamily: opts.fontFamily,
      fontWeight: opts.fontWeight,
    });
  }
  if (launchConfigured && home && homeLayout) {
    launch = createLaunch(c, A, {
      onStart: () => enterHomeFromLaunch(),
      fontFamily: opts.fontFamily,
      fontWeight: opts.fontWeight,
    });
  }

  const app: AppApi = {
    clickAt(x: number, y: number, pointerId?: number | null) {
      if (mode === 'launch') {
        launch?.press(x, y, launchLayout!, pointerId);
        launch?.release(x, y, launchLayout!, pointerId);
        return;
      }
      if (homeVisible()) {
        if (Date.now() < homeGuardUntil) return;
        home!.press(x, y, homeLayout!);
        return;
      }
      if (home && homeLayout && !opts.mapleUI && game.isPaused() && inside(PAUSE_HOME_HIT, x, y)) {
        showHome();
        return;
      }
      game.clickAt(x, y);
    },
    press: routePress,
    aim(x: number, y: number, pointerId?: number | null) {
      if (mode === 'launch') launch?.aim(x, y, launchLayout!, pointerId);
      else if (!homeVisible()) game.aim(x, y);
    },
    release(x: number, y: number, pointerId?: number | null) {
      if (mode === 'launch') launch?.release(x, y, launchLayout!, pointerId);
      else if (!homeVisible()) game.release(x, y);
    },
    cancelAim(pointerId?: number | null) {
      if (mode === 'launch') launch?.cancel(launchLayout, pointerId);
      else if (!homeVisible()) game.cancelAim();
    },
    resize(garden: GardenLayout, home?: HomeLayout, launchNext?: LaunchLayout) {
      game.resize(garden);
      if (home) homeLayout = home;
      if (launchNext) launchLayout = launchNext;
      // A layout change invalidates the press coordinates; keep an open 8+
      // modal but restore the pressed visuals and drop the active pointer.
      if (mode === 'launch') launch?.cancel();
    },
    tick(dt: number) {
      if (mode === 'launch') launch?.tick(dt);
      else if (homeVisible()) home!.tick(dt);
      else game.tick(dt);
    },
    render,
    init(sandbox?: boolean) {
      if (mode === 'launch') return;
      mode = 'battle';
      if (opts.levels?.campaign) {
        opts.levels.run.index = loadLevelProgress().current - 1;
      }
      game.init(sandbox);
      gameReady = true;
    },
    setSound(on: boolean) {
      game.setSound(on);
    },
    isPaused() {
      if (mode === 'launch') return false;
      return homeVisible() ? false : game.isPaused();
    },
    canPromptUpdate() {
      // Let a pending platform update wait until the player is in the home
      // page; never interrupt the standalone launch page.
      if (mode === 'launch') return false;
      return homeVisible() ? true : game.canPromptUpdate();
    },
    startRun,
    showHome,
    resetProgress,
    mode: () => mode,
    launchSnapshot: () => (mode === 'launch' ? (launch?.snapshot() ?? null) : null),
    homeAction(name: string, value?: number) {
      if (mode === 'launch' || !homeVisible() || Date.now() < homeGuardUntil) return;
      home!.action(name, value);
    },
    action(name: string, value?: number) {
      if (mode === 'launch') {
        launch?.action(name);
        return;
      }
      if (homeVisible()) {
        if (Date.now() < homeGuardUntil) return;
        home!.action(name, value);
        return;
      }
      if (name === 'pause') game.togglePause();
      else if (name === 'mute') game.toggleSound();
      else if (name === 'tool') game.chooseTool(Number(value));
      else if (name === 'home') showHome();
    },
    homeSnapshot: () => (home && homeLayout ? home.snapshot() : null),
    toggleSound: () => {
      if (mode !== 'launch') game.toggleSound();
    },
    togglePause: () => {
      if (mode === 'battle') game.togglePause();
    },
    chooseTool: (index: number) => {
      if (mode === 'battle') game.chooseTool(index);
    },
    uiState: () => {
      if (mode === 'launch' || !gameReady) {
        return {
          mode,
          launch: mode === 'launch' ? (launch?.snapshot() ?? null) : null,
          launchLayout,
          home: home?.inspect?.() ?? null,
          homeLayout,
        };
      }
      return {
        ...game.uiState(),
        mode,
        home: home?.inspect?.(),
        homeLayout,
        launch: null,
        layout: (game as any).inspect?.().layout,
      };
    },
  };
  // Dev diagnostics stay reachable through the scene coordinator, while the
  // release API remains exactly the core gameplay surface.
  if (game.inspect) {
    const guardedDebug = game.debug
      ? {
          ...game.debug,
          paperFrame: () => {
            if (mode === 'battle' && !homeVisible()) game.debug?.paperFrame();
          },
          start: (i: number) => {
            if (mode === 'battle' && !homeVisible()) game.debug?.start(i);
          },
          preview: (k: number) => {
            if (mode === 'battle' && !homeVisible()) game.debug?.preview(k);
          },
          setActive: (id: number) => {
            if (mode === 'battle' && !homeVisible()) game.debug?.setActive(id);
          },
        }
      : undefined;
    Object.assign(app, {
      key: (code: string) => {
        if (mode === 'battle' && !homeVisible()) game.key?.(code);
      },
      inspect() {
        if (mode === 'launch' || !gameReady) {
          return {
            mode,
            launch: mode === 'launch' ? (launch?.inspect() ?? null) : null,
            launchLayout,
            home: home?.inspect?.() ?? null,
            homeLayout,
            sound: soundOn,
            levelProgress: loadLevelProgress(),
          };
        }
        return {
          ...game.inspect!(),
          mode,
          home: home?.inspect(),
          homeLayout,
          launch: null,
        };
      },
      resting: () => (mode === 'battle' ? game.resting?.() ?? false : false),
      currentAttack: () => (mode === 'battle' ? game.currentAttack?.() ?? null : null),
      debug: guardedDebug,
    });
  }
  if (homeVisible()) opts.audio?.scene('home');
  render();
  return app;
}
