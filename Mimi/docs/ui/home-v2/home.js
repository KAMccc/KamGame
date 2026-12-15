const main = document.querySelector('main'),
  art = {};
const fit = () => (main.style.zoom = Math.min(innerWidth / 390, innerHeight / 844));
fit();
window.onresize = fit;
const frames = {
  nap: ['ginger', 991, 711, 544, 257],
  ginger: ['ginger', 22, 80, 459, 369],
  stand: ['pic', 548, 161, 285, 232, 0],
  watch: ['pic', 879, 193, 292, 201, 1],
  cast: ['atlas', 539, 60, 431, 419],
  fish: ['atlas', 540, 602, 463, 332],
  ball: ['idle', 94, 106, 330, 380],
  hop: ['hop', 48, 50, 417, 434],
  bear: ['hug', 66, 80, 377, 405],
  run: ['run', 46, 77, 424, 412],
};
function render(cv, key, w, flip = false) {
  const [file, x, y, width, height, mask] = frames[key];
  cv.width = width;
  cv.height = height;
  cv.style.width = w + 'px';
  const c = cv.getContext('2d');
  if (flip) {
    c.translate(width, 0);
    c.scale(-1, 1);
  }
  c.translate(-x, -y);
  if (mask != null) c.clip(new Path2D(masks[mask]));
  c.drawImage(art[file], 0, 0);
}
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
function pet(name, x, y, w, pose, flip, action, aw) {
  const el = document.createElement('button'),
    cv = document.createElement('canvas');
  el.className = 'cat';
  el.setAttribute('aria-label', name);
  render(cv, pose, w, flip);
  el.style.cssText =
    'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + (w * cv.height) / cv.width + 'px';
  el.append(cv);
  main.querySelector('.cats').append(el);
  let count = 0;
  el.onclick = () => {
    if (el.busy) return;
    el.busy = true;
    const magic = pose === 'stand' && ++count % 2 === 0;
    if (magic) {
      render(cv, 'cast', 128, flip);
      const fish = document.createElement('canvas');
      render(fish, 'fish', 45);
      fish.style.cssText +=
        ';position:absolute;left:' + (reduce.matches ? '6%' : '50%') + ';bottom:55%;translate:-50% 50%';
      el.append(fish);
      if (!reduce.matches) {
        const keys = Array.from({ length: 61 }, (_, i) => {
          const a = (i * Math.PI) / 30;
          return {
            transform:
              'translate(' +
              -99 * Math.cos(a) +
              'px,' +
              -62 * Math.sin(a) +
              'px) scaleX(' +
              (i < 30 ? 1 : -1) +
              ')',
            zIndex: i < 30 ? -1 : 1,
            opacity: Math.min(1, i / 4, (60 - i) / 4),
          };
        });
        fish.animate(keys, { duration: 1520, easing: 'ease-in-out' });
      }
      setTimeout(() => fish.remove(), 1520);
    } else {
      render(cv, action, aw, flip);
      if (!reduce.matches && pose !== 'stand')
        cv.animate([{ translate: '0 0' }, { translate: '0 -10px' }, { translate: '0 0' }], { duration: 450 });
    }
    setTimeout(
      () => {
        render(cv, pose, w, flip);
        el.busy = false;
      },
      magic ? 1540 : 1050
    );
  };
}
function item(b) {
  const id = Number(b.dataset.id),
    w = id === 4 ? 39 : id < 4 ? 38 : 27;
  const cv = document.createElement('canvas');
  cv.width = cv.height = w * 2;
  cv.style.width = w + 'px';
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(
    art.items,
    418 * (id % 3),
    418 * Math.floor(id / 3),
    id === 7 ? 405 : 418,
    418,
    0,
    0,
    cv.width,
    cv.height
  );
  b.prepend(cv);
}
function hint(text) {
  const out = document.querySelector('output');
  clearTimeout(out.timer);
  out.textContent = text;
  out.hidden = false;
  out.timer = setTimeout(() => (out.hidden = true), 2200);
}
async function init() {
  await Promise.all(
    ['ginger', 'pic', 'atlas', 'idle', 'hop', 'hug', 'run', 'items', 'courtyard'].map((k) => {
      const src = (art[k] = new Image());
      src.src =
        (k === 'items' ? '../home-v1/' : k === 'courtyard' ? '' : '../../../assets/art/') + k + '.png';
      return src.decode();
    })
  );
  pet('橘猫', 94, 425, 155, 'nap', false, 'ginger', 146);
  pet('暹罗猫', 261, 462, 165, 'stand', true, 'watch', 160);
  pet('奶牛猫', 106, 591, 122, 'ball', false, 'hop', 134);
  pet('布偶猫', 268, 609, 136, 'bear', true, 'run', 143);
  let energy = 18;
  const messages = [
    '猫咪养成 · 入口预留',
    '衣橱 · 皮肤预览入口',
    '商店 · 兑换入口预留',
    '当前进度 · 第 3 关',
    '礼物 · 入口预留',
    '',
    '',
    '猫爪币 · 兑换养成用品',
    '水晶鱼 · 兑换皮肤',
  ];
  for (const b of document.querySelectorAll('[data-id]')) {
    item(b);
    b.onclick = () =>
      hint(
        +b.dataset.id === 6
          ? '每局消耗 5 点体力，还能玩 ' + Math.floor(energy / 5) + ' 局'
          : messages[b.dataset.id]
      );
  }
  document.querySelector('#settings').onclick = () => hint('设置 · 音乐与音效入口');
  document.querySelector('#play').onclick = () => {
    if (energy < 5) return hint('体力不足，还差 ' + (5 - energy) + ' 点');
    energy -= 5;
    document.querySelector('strong').textContent = energy + '/30';
    hint('第 3 关 · 模拟开局');
  };
  window.ready = true;
}
init();
