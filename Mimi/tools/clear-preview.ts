// Local review page only. All artwork, feedback, attacks and sound come from the real game.
import { createGame } from '../assets/scripts/Game';
import { Art, ArtKey, artNames } from '../assets/scripts/Art';
import { names, artNames as moves, durations, tierSizes } from '../assets/scripts/Catalog';
import { CLEAR, firstLanding } from '../assets/scripts/ClearFeedback';
import { browserSound } from './audio-browser';
import { SIDE, ids } from '../assets/scripts/Board';

declare const images: Record<ArtKey, string>;
function surface(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}
const el = (id: string) => document.getElementById(id)!;
const slider = el('time') as HTMLInputElement;
const play = el('play') as HTMLButtonElement;
const checked = (id: string) => (el(id) as HTMLInputElement).checked;

async function boot() {
  const art = {} as Art;
  await Promise.all(
    artNames.map(async (key) => {
      const image = new Image();
      image.src = images[key];
      await image.decode();
      art[key] = image;
    })
  );
  const audio = browserSound();
  const game = createGame(document.querySelector('canvas')!, art, surface, audio.play, {
    // Audition only the board and attack, without music or the settings acknowledgement.
    audio: {
      scene() {},
      mix() {},
      cue: (id, ...args) => id === 'muteoff' || audio.bank.cue(id, ...args),
    },
    onSoundChange: (on) => audio.setMuted(!on),
  });
  let cat = 0,
    tier = 2,
    frame = 0,
    duration = 0,
    elapsed = 0;
  const settled = CLEAR.drop + CLEAR.fall + (SIDE - 1) * CLEAR.stagger;
  slider.max = String(settled);
  const center = Math.floor(ids.length / 2);
  const cells = [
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
    SIDE * 2,
    SIDE * 2 + 1,
  ].map((i) => i + center);
  const phases = [
    { at: 0, name: '按下', hint: '观察浅黄色轮廓和纵向挤压，听第一声轻响。' },
    { at: CLEAR.press, name: '弹起', hint: '猫咪弹回并放大。消除数量越多，弹起幅度越大。' },
    { at: CLEAR.burst, name: '爆散', hint: '短促的啵声伴随粒子出现，图块开始向中心收缩。' },
    { at: CLEAR.drop, name: '飘字', hint: '乘号后的数字表示消除数量。补位开始，数字轻轻上飘。' },
    { at: CLEAR.end, name: '收尾', hint: '粒子和数量已经淡出，观察棋盘补位与上方攻击。' },
    { at: 0, name: '触底', hint: '最早落下的一列触底时响一次。后续列继续回弹，攻击照常进行。' },
  ];
  function buttons(id: string, labels: string[], choose: (i: number) => void) {
    labels.forEach((label, i) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.onclick = () => choose(i);
      el(id).appendChild(b);
    });
  }
  function select(id: string, index: number) {
    Array.from(el(id).children).forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === index)));
  }
  function setup(audible: boolean) {
    cancelAnimationFrame(frame);
    play.textContent = '从头播放';
    game.setSound(false);
    game.init(true);
    game.setSound(audible && !checked('mute'));
    game.debug.setActive(checked('swap') ? (cat + 1) % 4 : cat);
    const group = cells.slice(0, tierSizes[tier]);
    game.inspect().s.b = ids.map((i) =>
      group.includes(i) ? cat : (cat + 1 + ((i + Math.floor(i / SIDE)) % 3)) % 4
    );
    game.debug.start(center);
    phases[5].at = Math.ceil(firstLanding(group));
    duration = durations[cat][tier] + game.currentAttack().delay;
    el('move').textContent = moves[cat][tier];
    select('cats', cat);
    select('sizes', tier);
    elapsed = 0;
  }
  function draw(dt: number) {
    game.tick(dt);
    elapsed += dt;
    game.render();
    slider.value = String(Math.floor(elapsed));
    const index = elapsed >= settled ? -1 : phases.filter((p) => p.at <= elapsed).length - 1;
    select('steps', index);
    el('clock').textContent = Math.floor(elapsed) + ' ms';
    el('phase').textContent = phases[index]?.name ?? '补位完成';
    el('hint').textContent = phases[index]?.hint ?? '棋盘已稳定。拖动时间轴可以回看消除过程。';
  }
  function seek(ms: number) {
    setup(false);
    draw(Math.min(ms, Number(slider.max)));
  }
  buttons('cats', names, (i) => {
    cat = i;
    seek(210);
  });
  buttons(
    'sizes',
    tierSizes.map((n) => n + ' 只'),
    (i) => {
      tier = i;
      seek(210);
    }
  );
  buttons(
    'steps',
    phases.map((p) => p.name),
    (i) => seek(phases[i].at)
  );
  slider.oninput = () => seek(Number(slider.value));
  el('swap').onchange = () => seek(Number(slider.value));
  el('mute').onchange = () => game.setSound(!checked('mute'));
  play.onclick = () => {
    audio.unlock();
    setup(true);
    draw(0);
    play.textContent = '重新播放';
    let last = performance.now();
    function animate(now: number) {
      const dt = Math.min(55, Math.max(0, now - last)) * (checked('slow') ? 0.5 : 1);
      last = now;
      draw(Math.min(dt, duration - elapsed));
      if (elapsed < duration) frame = requestAnimationFrame(animate);
      else play.textContent = '从头播放';
    }
    frame = requestAnimationFrame(animate);
  };
  seek(210);
  play.disabled = false;
}
boot().catch((e) => {
  el('hint').textContent = String(e);
  throw e;
});
