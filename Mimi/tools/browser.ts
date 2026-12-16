import { gardenLayout } from '../assets/scripts/GardenLayout';
import { homeLayout } from '../assets/scripts/HomeLayout';
import { launchLayout } from '../assets/scripts/LaunchLayout';
import { createApp } from '../assets/scripts/App';
import { Art, ArtKey, artNames } from '../assets/scripts/Art';
import { browserSound } from './audio-browser';
import { createLevelView } from './level-view';
import { createMapleCanvasHud } from '../assets/scripts/MapleCanvasHud';
import { mapleLayout } from '../assets/scripts/MapleLayout';
import { MAPLE_IMAGE_NAMES, type MapleImageName } from '../assets/scripts/MapleUI';
import { LAUNCH_IMAGE_NAMES, type LaunchImageName } from '../assets/scripts/LaunchUI';
import { loadSoundSetting, saveSoundSetting } from '../assets/scripts/Platform';
declare const LEGACY_LEVELS: boolean;
declare const images: Record<ArtKey | MapleImageName | LaunchImageName, string>;
// Embedded by tools/preview.cjs from assets-wechat/fonts/mimi-rounded-subset.ttf.
// Archive rendering keeps the old system-font look for pixel comparison.
const FONT_FAMILY = '"MimiRoundedSubset", KaiTi, STKaiti, "Microsoft YaHei", sans-serif';
const FONT_WEIGHT = 'normal';
const font = (size: number) => FONT_WEIGHT + ' ' + size + 'px ' + FONT_FAMILY;
async function loadImage(name: keyof typeof images) {
  const image = new Image();
  image.src = images[name];
  await image.decode();
  return image;
}
function canvas(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}
async function boot() {
  const cv = document.querySelector('canvas')!;
  const A = {} as Art;
  await Promise.all(
    [...artNames, ...MAPLE_IMAGE_NAMES, ...LAUNCH_IMAGE_NAMES].map(async (name) => {
      A[name] = await loadImage(name);
    })
  );
  const archive = location.hash.includes('archive');
  const audio = browserSound();
  const sound = archive || loadSoundSetting();
  audio.setMuted(!sound);
  const wave = location.hash.includes('wave');
  const legacyLevels = !!LEGACY_LEVELS && !archive;
  // The mainline is the continuous level campaign plus the courtyard home.
  // Wave mode and the old free-switch level page stay reachable as dev previews.
  const mainline = !archive && !wave && !legacyLevels;
  const metrics = () =>
    mainline ? mapleLayout(screenMetrics()) : gardenLayout(screenMetrics());
  const launchMetrics = () => launchLayout(screenMetrics());
  function screenMetrics() {
    const { width, height } = cv.getBoundingClientRect();
    const style = getComputedStyle(document.body);
    const inset = (side: string) => parseFloat(style.getPropertyValue('--' + side)) || 0;
    return {
      width,
      height,
      safeArea: {
        left: inset('left'),
        top: inset('top'),
        right: width - inset('right'),
        bottom: height - inset('bottom'),
      },
    };
  }
  if (!archive && document.fonts) {
    try {
      await document.fonts.load('normal 16px "MimiRoundedSubset"');
      await document.fonts.ready;
    } catch {
      // Missing/blocked web font falls back to the system stack in Game.ts.
    }
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const levels =
    mainline || legacyLevels
      ? createLevelView(A, A.levelPieces, font, {
          campaign: mainline,
          reducedMotion: () => reduced.matches,
        })
      : undefined;
  const game = createApp(cv, A, canvas, audio.play, {
    levels,
    home: !archive && !legacyLevels,
    garden: archive ? undefined : metrics(),
    homeLayout: !archive && !legacyLevels ? homeLayout(screenMetrics()) : undefined,
    launch: mainline,
    launchLayout: mainline ? launchMetrics() : undefined,
    mapleUI: mainline,
    mapleHud: mainline ? createMapleCanvasHud(A, font) : undefined,
    onHome: () => window.dispatchEvent(new Event('mimi-home')),
    reducedMotion: () => reduced.matches,
    sound,
    audio: archive ? undefined : audio.bank,
    onSoundChange: (on) => {
      audio.setMuted(!on);
      if (!archive) saveSoundSetting(on);
    },
    fontFamily: archive ? undefined : FONT_FAMILY,
    fontWeight: archive ? undefined : FONT_WEIGHT,
  });
  if (!archive)
    window.addEventListener('resize', () => {
      game.resize(
        metrics(),
        !legacyLevels ? homeLayout(screenMetrics()) : undefined,
        mainline ? launchMetrics() : undefined
      );
      game.render();
    });
  function point(e: PointerEvent): [number, number] {
    const r = cv.getBoundingClientRect();
    return [((e.clientX - r.left) * 520) / r.width, ((e.clientY - r.top) * 1024) / r.height];
  }
  cv.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    audio.unlock();
    cv.setPointerCapture(e.pointerId);
    game.press(...point(e), e.pointerId);
    audio.bank.sync();
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.isPrimary) game.aim(...point(e), e.pointerId);
  });
  cv.addEventListener('pointerup', (e) => {
    if (e.isPrimary) game.release(...point(e), e.pointerId);
  });
  cv.addEventListener('pointercancel', (e) => {
    if (e.isPrimary) game.cancelAim(e.pointerId);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode() === 'launch') game.cancelAim();
  });
  window.addEventListener('blur', () => {
    if (game.mode() === 'launch') game.cancelAim();
  });
  window.addEventListener('keydown', (e) => {
    if (levels && e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (game.mode() === 'launch') return;
      if (!e.repeat) levels.toggle();
      game.render();
    } else game.key?.(e.key);
  });
  let wasPaused = false;
  let last: number | undefined;
  function frame(t: number) {
    game.tick(last == null ? 0 : Math.min(55, t - last));
    last = t;
    if (!wasPaused || !game.isPaused()) game.render();
    wasPaused = game.isPaused();
    requestAnimationFrame(frame);
  }
  Object.assign(window, { loaded: true, mimi: game, mimiAudio: () => audio.state() });
  if (!location.hash.includes('studio')) requestAnimationFrame(frame);
}
boot().catch((e) => {
  document.body.textContent = '加载失败 ' + String(e);
  throw e;
});
