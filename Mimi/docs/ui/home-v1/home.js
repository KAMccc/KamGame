const main = document.querySelector('main');
const names = ['橘猫', '暹罗猫', '奶牛猫', '布偶猫'];
const data = [
  ['a', '桃花闯关路', 3, '院门 · 栗子雨'],
  ['b', '四猫小院', 3, '院门 · 栗子雨'],
  ['c', '灯池夜游', 13, '灯池 · 捉流萤'],
];
const art = {};
const icon = (id, w) => '<i data-item="' + id + '" style="width:' + w + 'px;height:' + w + 'px"></i>';
const poses = [
  ['ginger', 22, 80, 459, 369],
  [
    'pic',
    548,
    161,
    285,
    232,
    'M568 309Q570 289 581 278C528 233 570 170 614 180Q645 193 618 208C589 209 580 238 597 260Q640 211 700 246L717 234Q701 213 725 168Q736 160 768 201Q790 163 795 171L807 213Q832 228 824 265Q818 283 791 291L775 307L769 349Q771 359 784 369Q789 385 760 382L741 354L735 371Q745 391 709 385L697 342L666 341L655 351Q655 362 668 371Q673 385 641 380L628 352L614 358Q606 365 615 378Q610 390 582 382Q580 351 593 337Q599 301 611 293L597 294Z',
  ],
  ['idle', 94, 106, 330, 380],
  ['hug', 66, 80, 377, 405],
  ['ginger', 534, 83, 440, 372],
  ['atlas', 539, 60, 431, 419],
  ['hop', 48, 50, 417, 434],
  ['run', 46, 77, 424, 412],
];
function draw(cv, id, flip = false) {
  const [name, x, y, w, h, path] = poses[id];
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (flip) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.translate(-x, -y);
  if (path) ctx.clip(new Path2D(path));
  ctx.drawImage(art[name], 0, 0);
}
// The ball leaves the original idle pose and lands back at the paw.
function playBall(s, x, y, w) {
  const ball = art.ball.cloneNode();
  ball.style.cssText =
    'pointer-events:none;z-index:4;left:' +
    (x - w * 0.15) +
    'px;top:' +
    (y - w * 0.4) +
    'px;width:' +
    w * 0.38 +
    'px';
  s.append(ball);
  const dx = Math.min(145, 350 - x);
  const frames = Array.from({ length: 64 }, (_, k) => {
    const t = k / 63;
    const h = t < 0.7 ? 125 * (1 - ((t - 0.35) / 0.35) ** 2) : 41 * (1 - ((t - 0.85) / 0.15) ** 2);
    return {
      transform: 'translate(' + dx * Math.sin(t * Math.PI) + 'px,' + -h + 'px) rotate(' + 720 * t + 'deg)',
    };
  });
  ball.animate(frames, { duration: 1120 }).onfinish = () => ball.remove();
}
function blossoms(s, x, y) {
  for (let n = 0; n < 12; n++) {
    const petal = document.createElement('div');
    petal.style.cssText =
      'pointer-events:none;z-index:4;left:' +
      x +
      'px;top:' +
      y +
      'px;background:linear-gradient(45deg,#ff7092,#fff3e4);width:9px;height:13px;border-radius:75% 12%;box-shadow:0 1px 2px #96394850';
    s.append(petal);
    const dx = (n - 5.5) * 18;
    petal.animate(
      [
        { transform: 'translate(0,0)' },
        {
          transform: 'translate(' + dx * 0.8 + 'px,' + (-50 - (n % 4) * 15) + 'px) rotate(160deg)',
          offset: 0.36,
        },
        { transform: 'translate(' + dx + 'px,42px) rotate(390deg)', opacity: 0 },
      ],
      { duration: 870 + (n % 4) * 87 }
    ).onfinish = () => petal.remove();
  }
}
function pet(s, id, x, y, w, flip = false, hint = '') {
  const el = document.createElement('button');
  el.className = 'cat';
  el.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px';
  el.setAttribute('aria-label', names[id]);
  const cv = document.createElement('canvas');
  draw(cv, id, flip);
  cv.style.width = w + 'px';
  cv.style.height = (w * cv.height) / cv.width + 'px';
  cv.style.objectFit = 'contain';
  cv.style.objectPosition = 'bottom';
  el.append(cv);
  s.append(el);
  const say = (msg) => {
    el.querySelector('.bubble')?.remove();
    if (msg) el.insertAdjacentHTML('beforeend', '<span class="bubble">' + msg + '</span>');
  };
  say(hint);
  el.onclick = () => {
    if (el.busy) return;
    el.busy = true;
    draw(cv, id + 4, flip);
    say(['开饭啦！', '抓到啦！', '接球！', '抱抱～'][id]);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (id === 2) playBall(s, x, y, w);
      else blossoms(s, x, y - parseFloat(cv.style.height) * 0.73);
      el.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(-16px)', offset: 0.35 },
          { transform: 'translateY(0)' },
        ],
        { duration: 430 }
      );
    }
    setTimeout(() => {
      draw(cv, id, flip);
      el.busy = false;
      say(hint);
    }, 1150);
  };
  return el;
}
function flower(state) {
  const tint = {
    done: ['#fff6ba', '#ffbf57', '#53b97e'],
    current: ['#fff4cb', '#ff8176', '#ff9d22'],
    lock: ['#ffffed', '#eece99', '#ffefc5'],
  }[state];
  return (
    '<svg viewBox="0 0 80 80">' +
    Array.from(
      { length: 5 },
      (_, i) =>
        '<path transform="rotate(' +
        i * 72 +
        ' 40 40)" d="M40 45 C9 15 30 -6 40 7 C50 -6 71 15 40 45" stroke="#a76130" stroke-width="2.5" fill="' +
        tint[1] +
        '"/>'
    ).join('') +
    '<circle cx="40" cy="40" r="24" fill="' +
    tint[2] +
    '" stroke="' +
    tint[0] +
    '" stroke-width="4"/></svg>'
  );
}
function lamp(state) {
  return (
    '<svg viewBox="0 0 74 80"><ellipse cx="37" cy="67" rx="31" ry="6" fill="none" stroke="#ffe393" opacity=".8"/><ellipse cx="37" cy="74" rx="15" ry="2" fill="#fff1a8" opacity=".5"/><path d="M37 64Q10 66 2 45Q14 45 18 48L12 31Q29 38 37 55Q45 38 62 31L56 48Q60 45 72 45Q64 66 37 64" fill="#f48088" stroke="#ffe39d" stroke-width="2"/><path d="M37 60Q-2 45 37 6Q76 45 37 60" fill="' +
    (state === 'lock' ? '#bce4e4' : '#ffdf71') +
    '" stroke="#fff4c1" stroke-width="3"/><path d="M37 64Q17 63 13 47Q29 49 37 59Q45 49 61 47Q57 63 37 64" fill="#ffada6" stroke="#fff0c6" stroke-width="2"/></svg>'
  );
}
function paintItems(root) {
  for (const el of root.querySelectorAll('i[data-item]')) {
    const id = +el.dataset.item;
    const cv = document.createElement('canvas');
    cv.width = cv.height = parseInt(el.style.width) * 2;
    cv.style.width = '100%';
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const end = id === 7 ? 405 : 418;
    ctx.drawImage(
      art.items,
      418 * (id % 3),
      418 * Math.floor(id / 3),
      end,
      418,
      0,
      0,
      (cv.width * end) / 418,
      cv.height
    );
    el.replaceChildren(cv);
  }
}
function toast(s, msg) {
  s.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  s.append(t);
  setTimeout(() => t.remove(), 1850);
}
function dialog(s, title, desc, id, action, fn) {
  const d = document.createElement('div');
  d.className = 'dialog';
  d.innerHTML =
    '<article><button class="close" aria-label="关闭">×</button>' +
    icon(id, 70) +
    '<h2>' +
    title +
    '</h2><p>' +
    desc +
    '</p><button class="ok">' +
    action +
    '</button></article>';
  paintItems(d);
  s.append(d);
  d.querySelector('.close').onclick = () => d.remove();
  d.onclick = (e) => {
    if (e.target === d) d.remove();
  };
  d.querySelector('.ok').onclick = () => {
    d.remove();
    fn?.();
  };
}
function build([key, title, level, area]) {
  const f = document.createElement('figure');
  f.id = key;
  f.innerHTML =
    '<figcaption><a href="#' +
    key +
    '">' +
    key.toUpperCase() +
    '　' +
    title +
    '</a></figcaption><div class="screen ' +
    key +
    '"></div>';
  main.append(f);
  const s = f.lastChild;
  const wallet = [
    ['体力', '18/30'],
    ['猫爪币', '2,680'],
    ['水晶鱼', '120'],
  ];
  let energy = 18,
    selected = level;
  const nav =
    key === 'a'
      ? [
          [0, '猫咪'],
          [1, '衣橱'],
          [5, '图鉴'],
          [2, '商店'],
        ]
      : [
          [3, '关卡'],
          [0, '猫咪'],
          [1, '衣橱'],
          [2, '商店'],
        ];
  s.innerHTML =
    '<div class="capsule">•••</div><div class="hud">' +
    wallet
      .map(
        ([label, value], i) =>
          '<button class="chip" aria-label="' +
          label +
          '">' +
          icon(i + 6, 34) +
          '<span>' +
          value +
          '</span><b>+</b></button>'
      )
      .join('') +
    '<button class="gear" aria-label="设置"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><circle cx="12" cy="12" r="7"/>' +
    Array.from(
      { length: 8 },
      (_, i) => '<path d="M12 1v4" transform="rotate(' + i * 45 + ' 12 12)" stroke-linecap="round"/>'
    ).join('') +
    '<circle cx="12" cy="12" r="1"/></svg></button></div><nav>' +
    nav.map(([id, label]) => '<button data-i="' + id + '">' + icon(id, 54) + label + '</button>').join('') +
    '</nav><button class="start"><strong></strong><span>消耗 ' +
    icon(6, 23) +
    ' 5</span></button>';
  const start = s.querySelector('.start');
  function sync() {
    s.querySelector('.chip span').textContent = energy + '/30';
    start.firstChild.textContent = '第 ' + selected + ' 关';
  }
  sync();
  function energyBox() {
    dialog(
      s,
      '体力 ' + energy + ' / 30',
      '每局消耗 5 点，还能玩 ' + Math.floor(energy / 5) + ' 局。\n恢复规则待定。',
      6,
      '重置演示体力',
      () => {
        energy = 18;
        sync();
      }
    );
  }
  start.onclick = () => {
    if (energy < 5)
      return dialog(s, '体力不足', '还差 ' + (5 - energy) + ' 点体力。\n可以先去院里逗逗猫。', 6, '回到首页');
    energy -= 5;
    sync();
    toast(s, '模拟开局 · 第 ' + selected + ' 关　体力 −5');
  };
  const entries = [
    ['猫咪养成', '用猫爪币兑换养成用品。\n四只猫都可以陪你出战。'],
    ['衣橱', '用水晶鱼兑换猫咪皮肤。\n试穿与换装功能预留。'],
    ['商店', '猫爪币换养成用品。\n水晶鱼换限定外观。'],
    ['桃花庭院', '当前进度 · 第 ' + level + ' 关\n' + area],
    ['庭院礼物', '签到与庭院礼物入口预留。'],
    ['庭院图鉴', '收集栗壳铃、戏面、荷灯和桃枝花冠。'],
    null,
    ['猫爪币', '可兑换猫咪养成用品。'],
    ['水晶鱼', '可兑换猫咪皮肤。'],
  ];
  function show(id) {
    dialog(s, ...entries[id], id, '知道了');
  }
  s.querySelectorAll('.chip').forEach((e, i) => (e.onclick = () => (i ? show(i + 6) : energyBox())));
  s.querySelectorAll('nav button').forEach((e) => (e.onclick = () => show(+e.dataset.i)));
  s.querySelector('.gear').onclick = () => toast(s, '设置 · 音乐与音效入口预留');
  const put = (html) => s.insertAdjacentHTML('beforeend', html);
  const side = () => {
    put('<button class="side">' + icon(4, 46) + '<span>好礼</span></button>');
    s.querySelector('.side').onclick = () => show(4);
  };
  if (key !== 'b') {
    put('<button class="sign">' + (key === 'a' ? '桃花庭院' : '灯池 · 捉流萤') + '</button>');
    s.querySelector('.sign').onclick = () => show(3);
    const spots =
      key === 'a'
        ? [
            [173, 607],
            [298, 502],
            [104, 382],
            [230, 272],
            [202, 169],
          ]
        : [
            [43, 379],
            [116, 329],
            [194, 373],
            [272, 329],
            [347, 379],
          ];
    spots.forEach(([x, y], i) => {
      const index = level + i - 2,
        state = i === 2 ? 'current' : i < 2 ? 'done' : 'lock';
      const b = document.createElement('button');
      b.className = (key === 'a' ? 'flower ' : 'lotus ') + state;
      b.style.cssText = 'left:' + x + 'px;top:' + y + 'px';
      b.innerHTML =
        (key === 'a' ? flower(state) : lamp(state)) +
        '<strong>' +
        index +
        '</strong>' +
        (i === 2 ? '<span class="pointer">挑战</span>' : i < 2 && key === 'a' ? '<em>✓</em>' : '');
      b.onclick = () => {
        if (i > 2) return toast(s, '通过第 ' + (index - 1) + ' 关后解锁');
        s.querySelector('.picked')?.classList.remove('picked');
        b.classList.add('picked');
        selected = index;
        sync();
        toast(s, '已选择第 ' + index + ' 关');
      };
      s.append(b);
    });
  }
  if (key === 'a') {
    side();
    pet(s, 1, 322, 292, 98, true);
    pet(s, 0, 218, 421, 131, true);
    pet(s, 2, 93, 545, 88);
    pet(s, 3, 285, 633, 91, true);
  } else if (key === 'b') {
    put(
      '<div class="logo"><div><b>喵</b><b>了</b><b>个</b><b>咪</b></div><span class="sign">四猫出击</span></div><button class="stage">桃花庭院 · 栗子雨　›</button>'
    );
    s.querySelector('.stage').onclick = () => show(3);
    side();
    s.querySelector('.side').style.top = '264px';
    pet(s, 1, 256, 418, 136, true);
    pet(s, 0, 118, 457, 183, false, '摸摸我～');
    pet(s, 2, 112, 593, 120);
    pet(s, 3, 274, 588, 146, true);
  } else {
    put('<div class="crew"></div>');
    const crew = s.querySelector('.crew');
    names.forEach((n, id) => {
      const el = document.createElement('button');
      el.setAttribute('aria-label', '选' + n + '领队');
      const cv = document.createElement('canvas');
      cv.width = cv.height = 110;
      const ctx = cv.getContext('2d');
      if (id < 2) ctx.drawImage(art.pic, 18, id ? 501 : 414, 81, id ? 82 : 83, 0, 0, 110, 110);
      else ctx.drawImage(art.icons, 887 * (id - 2) + 11, 19, 862, 859, 0, 0, 110, 110);
      el.append(cv);
      crew.append(el);
      el.onclick = () => {
        s.querySelector('.cat')?.remove();
        crew.querySelector('.chosen')?.classList.remove('chosen');
        el.classList.add('chosen');
        pet(s, id, 195, 552, id < 2 ? 164 : 122);
      };
    });
    crew.lastChild.click();
  }
  paintItems(s);
}
function fit() {
  const target = location.hash.slice(1),
    solo = data.some(([k]) => k === target);
  document.body.classList.toggle('solo', solo);
  for (const f of main.children) {
    f.classList.toggle('focus', f.id === target);
    f.style.zoom = solo
      ? Math.min(innerWidth / 390, innerHeight / 844)
      : Math.min(1, (innerWidth - 16) / 390);
  }
}
window.onhashchange = fit;
window.onresize = fit;
Promise.all(
  ['ginger', 'pic', 'idle', 'hug', 'hop', 'run', 'atlas', 'icons', 'ball', 'items', 'gardens'].map(
    async (key) => {
      const img = (art[key] = new Image());
      img.src = (['items', 'gardens'].includes(key) ? '' : '../../../assets/art/') + key + '.png';
      await img.decode();
    }
  )
).then(() => {
  data.forEach(build);
  fit();
  window.ready = true;
});
