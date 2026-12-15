import { createGame } from '../assets/scripts/Game';
import { Art, ArtKey, artNames } from '../assets/scripts/Art';
import { Sound } from '../assets/scripts/Sound';
declare const images: Record<ArtKey, string>;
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
    artNames.map(async (name) => {
      const image = new Image();
      image.src = images[name];
      await image.decode();
      A[name] = image;
    })
  );
  const audio = new Sound(() => new AudioContext());
  const game = createGame(cv, A, canvas, audio.play, { onSoundChange: (on) => audio.setMuted(!on) });
  cv.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    audio.unlock();
    const r = cv.getBoundingClientRect();
    game.clickAt(((e.clientX - r.left) * 520) / r.width, ((e.clientY - r.top) * 1024) / r.height);
  });
  window.addEventListener('keydown', (e) => game.key?.(e.key));
  let wasPaused = false;
  let last: number | undefined;
  function frame(t: number) {
    game.tick(last == null ? 0 : Math.min(55, t - last));
    last = t;
    if (!wasPaused || !game.isPaused()) game.render();
    wasPaused = game.isPaused();
    requestAnimationFrame(frame);
  }
  Object.assign(window, { loaded: true, mimi: game });
  if (!location.hash.includes('studio')) requestAnimationFrame(frame);
}
boot().catch((e) => {
  document.body.textContent = '加载失败 ' + String(e);
  throw e;
});
