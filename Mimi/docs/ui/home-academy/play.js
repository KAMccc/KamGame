const scenes = {
  h: {
    label: '星灯',
    zone: [71, 139, 118, 124],
    feet: [
      [106, 518],
      [268, 478],
    ],
    glints: [
      [133, 196],
      [323, 169],
      [238, 310],
      [72, 364],
      [202, 459],
    ],
  },
  i: {
    label: '星纹彩窗',
    zone: [114, 102, 164, 204],
    feet: [
      [109, 501],
      [270, 558],
    ],
    glints: [
      [191, 123],
      [109, 240],
      [267, 298],
      [162, 319],
      [318, 387],
    ],
  },
  j: {
    label: '星仪',
    zone: [6, 148, 174, 202],
    feet: [
      [111, 566],
      [267, 514],
    ],
    glints: [
      [88, 239],
      [70, 132],
      [213, 197],
      [347, 292],
      [197, 463],
    ],
  },
};

const combos = ['01', '02', '03', '12', '13', '23'];
const [param, chosen] = location.hash.slice(1).split('-');
const finish = ['h1', 'h2'].includes(param) ? param : '';
const code = Object.hasOwn(scenes, param) ? param : 'h';
const config = scenes[code];
const pair = combos.includes(chosen) ? chosen : combos[Math.floor(Math.random() * 6)];
const fx = document.querySelector('#sparkles');
const hotspot = document.querySelector('#landmark');

function at(node, x, y) {
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  fx.append(node);
  return node;
}
function mark(name, x, y) {
  const e = at(document.createElement('i'), x, y);
  e.className = name;
  return e;
}
function fly(el, poses, duration, delay) {
  const keys = reduce.matches
    ? [{ opacity: 1 }, { opacity: 0 }]
    : poses.map(([x, y, rot, s, o]) => ({
        transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + rot + 'deg) scale(' + s + ')',
        opacity: o,
      }));
  const a = el.animate(keys, {
    duration: reduce.matches ? 580 : duration,
    delay,
    fill: 'both',
    easing: 'ease-in-out',
  });
  a.onfinish = () => el.remove();
}
function react() {
  if (hotspot.busy) return;
  hotspot.busy = true;
  setTimeout(() => (hotspot.busy = false), 1940);
  if (code === 'h') {
    for (let i = 0; i < 6; i++) {
      const leaf = mark('leaf', 64 + ((i * 31) % 90), 133 + i * 7);
      leaf.style.backgroundColor = ['#b64c24', '#f19a32', '#dc7b2b'][i % 3];
      const t = i % 2 ? 1 : -1;
      fly(
        leaf,
        [
          [0, 0, 0, 0.3, 0],
          [t * 46, 42, 60, 0.9, 1],
          [t * 22, 82, 156, 1, 1],
          [65, 135, 197, 0.7, 0.93],
          [117, 178, 261, 1, 0.9],
          [104, 237, 360, 0.74, 0],
        ],
        1380,
        87 * i
      );
    }
  } else if (code === 'i') {
    for (let i = 0; i < 3; i++) {
      const fish = at(document.createElement('canvas'), 173, 155);
      render(fish, 'fish', 48 - i * 6, true);
      fish.style.filter = 'drop-shadow(0 1px 4px #ffefbc)';
      fly(
        fish,
        [
          [0, 0, 0, 0.1, 0],
          [-47, -19, 24, 0.9, 1],
          [-114, 12, -9, 1, 1],
          [-80, 62, -45, 1, 1],
          [-6, 81, -145, 0.8, 1],
          [58, 44, -190, 0.3, 0],
        ],
        1440,
        i * 192
      );
    }
  } else {
    for (let i = 0; i < 4; i++)
      fly(
        mark('trail', 287 + i * 17, 107 + i * 24),
        [
          [0, 0, -29, 0.15, 0],
          [-70, 39, -29, 0.92, 1],
          [-181, 100, -29, 1, 1],
          [-244, 135, -29, 0.02, 0],
        ],
        1040,
        i * 242
      );
  }
}
function placeCat(id, side) {
  let [x, y] = config.feet[side];
  const [name, base, pose, action, aw] = [
    ['橘猫', 174, 'nap', 'ginger', 150],
    ['暹罗猫', 173, 'stand', 'watch', 167],
    ['奶牛猫', 135, 'ball', 'hop', 145],
    ['布偶猫', 147, 'bear', 'run', 154],
  ][id];
  if (code === 'h') {
    if (!side) y = id === 0 ? 505 : 558;
    if (side) y = id === 1 ? 543 : 569;
  }
  if (code === 'j' && id === 0) y = 535;
  if (id === 1 && code === 'i') y = 525;
  // Keep both rectangular touch zones disjoint, even for the two widest poses.
  x = side ? Math.max(x, 198 + base / 2) : Math.min(x, 192 - base / 2);
  pet(name, x, y, base, pose, !!side, action, aw);
  const el = main.querySelector('.cats').lastElementChild;
  el.classList.toggle('sleep', id === 0);
  el.style.zIndex = y;
}
function paintTokens(sheet) {
  const boxes = [
    [52, 16, 369, 378],
    [450, 36, 344, 356],
    [824, 58, 398, 308],
    [21, 416, 390, 361],
    [438, 403, 364, 386],
    [827, 394, 396, 396],
    [22, 792, 392, 414],
    [436, 801, 370, 396],
    [838, 811, 395, 384],
  ];
  const ids = [4, 5, 6, 3, 7, -1, 0, 1, 2];
  for (const btn of main.querySelectorAll('[data-id], #settings')) {
    const id = btn.id === 'settings' ? 8 : ids[+btn.dataset.id];
    const cv = document.createElement('canvas'),
      ctx = cv.getContext('2d');
    const size = [25, 24, 29, 37, 37, 37, 38, 42, 28][id];
    const [l, t, w, h] = boxes[id],
      s = (3 * size) / Math.max(w, h);
    cv.width = cv.height = size * 3;
    cv.style.width = size + 'px';
    cv.className = 'token';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sheet, l, t, w, h, (cv.width - w * s) / 2, (cv.height - h * s) / 2, w * s, h * s);
    btn.querySelector('canvas,svg').replaceWith(cv);
  }
}
async function setup() {
  main.className = code;
  if (finish) main.classList.add('quiet', finish);
  const [scene, icons] = await Promise.all(
    [finish || 'scenes', 'icons'].map(async (key) => {
      const img = new Image();
      img.src = '../home-academy/' + key + '.png';
      await img.decode();
      return img;
    })
  );
  const bg = document.createElement('canvas');
  bg.width = 780;
  bg.height = 1688;
  bg.className = 'scenery';
  const c = bg.getContext('2d'),
    x = finish ? 0 : 'hij'.indexOf(code) * 512 + 3;
  c.scale(2, 2);
  c.imageSmoothingQuality = 'high';
  const top = code === 'j' ? 86 : code === 'i' ? 21 : 47;
  // H1 needs the same extra canopy as H to keep the arch star clear of the gift.
  if (finish === 'h2') {
    c.drawImage(scene, 0, 0, 390, 844);
  } else if (code === 'j') {
    c.drawImage(scene, x, 0, 315, 92, 0, 0, 390, top + 1);
    c.drawImage(scene, x, 0, 506, 1024, 0, top, 390, 844 - top);
  } else {
    const cut = 90,
      w = finish ? scene.naturalWidth : 506,
      h = scene.naturalHeight,
      src = ((cut - top) * h) / (844 - top);
    c.drawImage(scene, x, 0, w, src, 0, 0, 390, cut + 0.5);
    c.drawImage(scene, x, src, w, h - src, 0, cut, 390, 844 - cut);
  }
  const fade = c.createLinearGradient(0, 0, 0, top + 42);
  fade.addColorStop(0, '#10172642');
  fade.addColorStop(0.55, '#141c2b33');
  fade.addColorStop(1, '#10172600');
  c.fillStyle = fade;
  c.fillRect(0, 0, 390, top + 43);
  main.prepend(bg);
  while (!window.ready) await new Promise(requestAnimationFrame);
  paintTokens(icons);
  brasswork();
  if (finish) {
    // Keep the V2 button hit targets. Replace spiked tips with a single curved gold seam.
    for (const frame of main.querySelectorAll('.frame')) {
      const { width: w, height: h } = frame.viewBox.baseVal;
      const play = frame.parentElement.id === 'play';
      const r = play ? 25 : h === 39 ? 15 : 18;
      const border = (pad, stroke, width, fill = 'none') =>
        '<rect x="' +
        pad +
        '" y="' +
        pad +
        '" width="' +
        (w - 2 * pad) +
        '" height="' +
        (h - 2 * pad) +
        '" rx="' +
        (r - pad) +
        '" fill="' +
        fill +
        '" stroke="' +
        stroke +
        '" stroke-width="' +
        width +
        '"/>';
      const star = (x) =>
        '<path transform="translate(' +
        x +
        ' ' +
        h / 2 +
        ')" d="M0 -8 Q1 -1 6 0 Q1 1 0 8 Q-1 1 -6 0 Q-1 -1 0 -8" fill="#fae4a6"/>';
      const bars = play
        ? star(23) + star(w - 23)
        : (h === 39 ? [108, 216] : [89, 178, 267])
            .map(
              (x) =>
                '<path d="M' +
                x +
                ' ' +
                h * 0.25 +
                'v' +
                h * 0.5 +
                '" stroke="#cfac78" opacity=".57" stroke-width=".8"/>'
            )
            .join('');
      frame.innerHTML =
        border(0, '#5e3c2f', 1.5, play ? 'url(#jade)' : 'url(#leather)') +
        border(1, '#d5ae72', 1.55) +
        border(4, '#edcd90', 0.55) +
        bars;
    }
  }
  const [l, t, w, h] = config.zone;
  hotspot.style.cssText = 'left:' + l + 'px;top:' + t + 'px;width:' + w + 'px;height:' + h + 'px';
  hotspot.setAttribute('aria-label', config.label);
  hotspot.onclick = react;
  (finish ? [] : config.glints).forEach(([x, y], i) => {
    const star = mark('glint', x, y);
    star.style.animationDelay = -i * 0.73 + 's';
  });
  main.querySelector('.cats').replaceChildren();
  const ids = Array.from(pair, Number);
  if (ids[0] === 1) ids.reverse();
  ids.forEach(placeCat);
  main.style.visibility = 'visible';
  window.done = true;
}
setup();
