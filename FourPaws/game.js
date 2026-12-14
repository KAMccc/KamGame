const storageKey = 'four-paws.progress.v1';
function save(index) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ index, sound }));
  } catch {}
}
function load() {
  let d;
  try {
    d = JSON.parse(localStorage.getItem(storageKey));
  } catch {}
  sound = d?.sound !== false;
  init(Number.isInteger(d?.index) && levels[d.index] ? d.index : 0);
}
function init(index) {
  s = createLevel(index);
  active = levels[index].cat;
  paused = false;
  attack = null;
  queue = -1;
  started = now;
  badtime = -5000;
  over = '';
  duo.rests.reset();
  save(index);
  if (!cv.hidden) warmUp();
}
function finishTurn() {
  if (s.hp > 0 && s.moves > 0) {
    ensureMove(s);
    return;
  }
  queue = -1;
  over = s.hp ? 'lost' : s.index === levels.length - 1 ? 'won' : 'clear';
  save(over === 'clear' ? s.index + 1 : s.index);
  if (over !== 'lost') [523, 659, 784, 1046].forEach((n, i) => tone(0.105 * i, n, n, 0.42, 0.08));
}
function hud(hp) {
  txt('第 ' + (s.index + 1) + ' 关', 70, 41, 28);
  box(138, 26, 291, 31, 15, '#d3b38d');
  if (hp > 0) box(138, 26, 291 * clamp(hp / s.max), 31, 15, '#d9653f');
  txt(s.hp + ' / ' + s.max, 284, 43, 23, '#fffcef');
  box(449, 13, 55, 55, 20, '#f7e2be', '#d9b482');
  for (let x of [465, 480]) box(x, 29, 8, 24, 4, '#694326');
}
function footer() {
  const warm = s.moves <= 2;
  box(14, 948, 169, 62, 22, warm ? '#ae451f' : '#3c7161');
  txt('还剩 ' + s.moves + ' 步', 98, 979, 26, '#fff6df');
  txt(s.index === 0 && s.turn < 2 ? '一次消 5 只起，伤害翻倍' : '消 10 只以上放大招', 350, 981, 23, '#795333');
}
function button(x, y, w, h, text, main = false) {
  box(x, y + 4, w, h, 18, main ? '#214f42' : '#c29b6f');
  box(x, y, w, h, 18, main ? '#39765f' : '#f4dfb9', main ? '#31634f' : '#dfba86');
  txt(text, x + w / 2, y + h / 2 + 1, 26, main ? '#fff8de' : '#6b482c');
}
function dialog() {
  box(0, 0, 520, 1024, 0, '#30221891');
  box(53, 338, 414, 371, 35, '#80583868');
  box(53, 330, 414, 371, 35, '#fff2d9', '#dbaf7d');
  const pass = over === 'clear' || over === 'won';
  for (let i = 0; i < 5; i++) {
    let x = 160 + 50 * i;
    if (i < s.index || (pass && i === s.index)) spark(x, 386, 18, 0.18, '#eb9e27');
    else if (i === s.index) oval(x, 386, 10, 10, '#417662');
    else oval(x, 386, 6, 6, '#d7be99');
  }
  txt(
    paused ? '休息一下' : over === 'won' ? '五关全胜！' : pass ? '过关啦！' : '还差 ' + s.hp + ' 点伤害',
    260,
    454,
    40,
  );
  txt('第 ' + (s.index + 1) + ' 关  ·  ' + levels[s.index].name, 260, 508, 24, '#906239');
  if (paused) {
    button(92, 553, 161, 51, sound ? '关闭音效' : '打开音效');
    button(267, 553, 161, 51, '本关重来');
    button(92, 619, 336, 55, '继续战斗', true);
  } else {
    txt(
      pass ? '用了 ' + s.turn + ' 步   剩余 ' + s.moves + ' 步' : '试试先把同种猫咪凑到一起',
      260,
      564,
      23,
      '#97542d',
    );
    button(92, 606, 336, 62, over === 'won' ? '从头再玩' : pass ? '下一关' : '再试一次', true);
  }
}
function clickAt(x, y) {
  if (over) {
    if (x >= 92 && x <= 428 && y >= 606 && y <= 672)
      init(over === 'clear' ? s.index + 1 : over === 'won' ? 0 : s.index);
    return;
  }
  if (paused) {
    if (y >= 619 && y <= 678 && x >= 92 && x <= 428) paused = false;
    else if (y >= 553 && y <= 608) {
      if (x >= 92 && x <= 253) {
        sound = !sound;
        save(s.index);
        tone(0, 530, 770, 0.17, 0.07);
      }
      if (x >= 267 && x <= 428) init(s.index);
    }
    return;
  }
  if (x > 438 && y < 78) {
    paused = true;
    return;
  }
  if (x < 18 || x >= 504 || y < 413 || y >= 929) return;
  const i = Math.floor((y - 413) / 86) * 6 + Math.floor((x - 18) / 81);
  if (!attack) start(i);
  else if (
    queue === -1 &&
    s.moves > 0 &&
    attack.prev > attack.d &&
    now - attack.t >= (attack.k === 4 ? attack.delay + 1830 : 520)
  ) {
    if (group(s.b, i).length >= 2) queue = i;
    else {
      wrong = i;
      badtime = now;
    }
  }
}
function listen() {
  cv.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (window.AudioContext) {
      audioCtx ??= new AudioContext();
      audioCtx.resume().catch(() => {});
    }
    const r = cv.getBoundingClientRect();
    clickAt(((e.clientX - r.left) * 520) / r.width, ((e.clientY - r.top) * 1024) / r.height);
  });
  window.addEventListener('keydown', (e) => {
    if (!e.repeat && e.key === 'Escape' && !over) paused = !paused;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !over) paused = true;
  });
}
let last;
function frame(t) {
  tick(last == null ? 0 : Math.min(55, t - last));
  last = t;
  render();
  requestAnimationFrame(frame);
}
