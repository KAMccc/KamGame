import { createGame, GameApi } from '../assets/scripts/Game';
import { gardenLayout } from '../assets/scripts/GardenLayout';
import { names, artNames, marks, durations, tierSizes } from '../assets/scripts/Catalog';
import { setNativePath2D } from '../assets/scripts/Drawing';
import { MonsterKind, poseAt, drawMonster, drawHeldParcel } from './runtime/Monster';
import type { Art } from '../assets/scripts/Art';
declare const images: Record<string, string>;
type Mode = 'idle' | 'hit' | 'exit';
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const canvas = $('full') as unknown as HTMLCanvasElement;
const zoom = $('zoom') as unknown as HTMLCanvasElement;
const art = {} as Art & { monsters: HTMLImageElement; monsterKind: MonsterKind | null };
const makeCanvas = (w: number, h: number) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
};
let game: GameApi,
  kind: MonsterKind | null = 'parcel',
  mode: Mode = 'idle',
  cat = 3,
  k = 0,
  width = 390,
  hp = 60;
let time = 0,
  playing = true,
  speed = 1,
  limit = 0;
const height = () => (width === 390 ? 844 : width === 320 ? 568 : 640);
function choices() {
  $('move').innerHTML = artNames[cat]
    .map((name, i) => '<option value="' + i + '">' + name + '</option>')
    .join('');
  $('move').value = String(k);
}
function setup(
  monster: MonsterKind | null,
  action: Mode,
  id: number,
  tier: number,
  w: number,
  remaining: number,
  fresh = false
) {
  kind = monster;
  mode = action;
  cat = id;
  k = tier;
  width = w;
  hp = remaining;
  art.monsterKind = kind;
  const garden = gardenLayout({ width, height: height() });
  canvas.style.aspectRatio = width + '/' + height();
  canvas.style.height = 'min(80vh,' + height() + 'px,calc((100vw - 34px) * ' + height() / width + '))';
  canvas.style.width = 'auto';
  if (!game || fresh)
    game = createGame(canvas, art, makeCanvas, () => {}, { dev: true, garden, sound: false });
  else {
    game.resize(garden);
    game.init(true);
  }
  game.debug!.setActive(cat);
  const s = game.inspect!().s;
  s.hp = mode === 'exit' ? 1 : hp;
  if (mode === 'hit' && hp <= 20) {
    s.max = 90;
    s.hp = 29;
  }
  if (mode !== 'idle') {
    // Isolated fixture: a connected, bounded group at the top left of the studio board.
    const n = tierSizes[k];
    s.b = s.b.map((v: number, i: number) => (i < n ? cat : i <= n + 9 && v === cat ? (cat + 1) % 4 : v));
    game.debug!.start(0);
  }
  limit = mode === 'idle' ? 3700 : durations[cat][k];
  time = 0;
  $('cat').value = String(cat);
  choices();
  for (const name of ['parcel', 'gray', 'hit', 'exit', 'idle'])
    $(name).classList.toggle('on', name === mode || name === kind);
  $('marks').textContent = mode === 'idle' ? '待机循环' : '命中 ' + marks[cat][k].join(' · ');
  $('seek').max = String(limit);
  $('next').disabled = mode === 'idle';
  $('wear').disabled = mode === 'exit';
  paint();
}
function paint() {
  game.render();
  const st = game.inspect!(),
    g = st.layout;
  const h = g.ground + 14;
  const zh = Math.round((zoom.width * h) / g.span);
  if (zoom.height !== zh) zoom.height = zh;
  zoom.getContext('2d')!.drawImage(canvas, 0, 0, canvas.width, 2 * h * g.sy, 0, 0, zoom.width, zh);
  $('time').textContent = Math.round(time) + ' / ' + limit + ' ms';
  $('seek').value = String(time);
  $('status').textContent =
    (kind === 'gray' ? '灰毛团' : '纸箱精') +
    '　·　' +
    names[cat] +
    '　/　' +
    (mode === 'idle' ? '待机' : artNames[cat][k]);
}
function seek(value: number) {
  if (value < time) setup(kind, mode, cat, k, width, hp, true);
  game.tick(value - time);
  time = value;
  paint();
}
function pause(on = true) {
  playing = !on;
  $('play').textContent = on ? '播放' : '暂停';
}
function start(action: Mode = mode) {
  setup(kind, action, cat, k, width, hp, true);
  pause(false);
}
async function boot() {
  await Promise.all(
    Object.entries(images).map(async ([key, src]) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      art[key] = im;
    })
  );
  $('cat').innerHTML = names.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('');
  for (const m of ['gray', 'parcel'] as const)
    $(m).onclick = () => {
      const at = time,
        on = playing;
      kind = m;
      start();
      seek(at);
      pause(!on);
    };
  for (const a of ['idle', 'hit', 'exit'] as const) $(a).onclick = () => start(a);
  $('hug').onclick = () => {
    cat = 3;
    k = 4;
    start('hit');
    pause();
    seek(1674);
  };
  $('play').onclick = () => pause(playing);
  $('slow').onclick = () => {
    speed = speed === 1 ? 0.5 : 1;
    $('slow').classList.toggle('on', speed === 0.5);
  };
  $('replay').onclick = () => start();
  $('next').onclick = () => {
    pause();
    seek(marks[cat][k].find((v) => v > time) ?? marks[cat][k][0]);
  };
  $('view').onclick = () => {
    $('view').textContent = $('stage').classList.toggle('all') ? '看近景' : '看全屏';
  };
  $('size').onchange = () => {
    width = +$('size').value;
    const at = time,
      on = playing;
    start();
    seek(at);
    pause(!on);
  };
  $('wear').onchange = () => {
    hp = +$('wear').value;
    start();
  };
  $('cat').onchange = () => {
    cat = +$('cat').value;
    start(mode === 'exit' ? 'exit' : 'hit');
  };
  $('move').onchange = () => {
    k = +$('move').value;
    start(mode === 'exit' ? 'exit' : 'hit');
  };
  $('seek').oninput = () => {
    pause();
    seek(+$('seek').value);
  };
  if (location.hash === '#test') pause();
  setup(kind, mode, cat, k, width, hp);
  Object.assign(window, {
    lab: {
      setup,
      seek,
      poseAt,
      drawMonster,
      drawHeldParcel,
      art,
      marks,
      durations,
      setNativePath2D,
      game: () => game,
    },
  });
  let previous = performance.now();
  function frame(now: number) {
    if (playing) {
      const next = time + Math.min(55, now - previous) * speed;
      if (next >= limit) {
        setup(kind, mode, cat, k, width, hp, true);
      } else seek(next);
    }
    previous = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  $('status').textContent = '加载失败 ' + e;
  throw e;
});
