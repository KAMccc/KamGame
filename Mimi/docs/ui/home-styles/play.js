// The V2 prototype owns the buttons, art crops, pose masks, hints and energy demo.
const scenes = {
  d: {
    label: '飞鱼飞艇',
    zone: [45, 108, 318, 192],
    ground: [
      [111, 551, 1.03],
      [266, 500, 0.96],
    ],
    sky: 0,
    glints: [
      [81, 186],
      [276, 259],
      [315, 394],
      [188, 437],
      [145, 513],
    ],
  },
  e: {
    label: '橘子树',
    zone: [0, 95, 208, 110],
    ground: [
      [147, 464, 0.94],
      [243, 616, 1.15],
    ],
    sky: 0,
    glints: [
      [59, 156],
      [176, 206],
      [293, 117],
      [50, 468],
    ],
  },
  f: {
    label: '月亮',
    zone: [0, 102, 175, 175],
    ground: [
      [112, 570, 1.1],
      [265, 513, 0.92],
    ],
    sky: 44,
    glints: [
      [185, 152],
      [270, 104],
      [59, 329],
      [259, 251],
      [350, 196],
      [199, 245],
      [71, 681],
      [351, 716],
    ],
  },
  g: {
    label: '立体绘本',
    zone: [22, 177, 346, 228],
    ground: [
      [108, 542, 1.04],
      [273, 587, 1.16],
    ],
    sky: 49,
    glints: [
      [97, 245],
      [248, 250],
      [199, 344],
      [128, 310],
    ],
  },
};
const combos = ['01', '02', '03', '12', '13', '23'];
const [param, chosen] = location.hash.slice(1).split('-');
const code = Object.hasOwn(scenes, param) ? param : 'g';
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
  setTimeout(() => (hotspot.busy = false), 1950);
  if (code === 'd') {
    for (let i = 0; i < 3; i++) {
      const fish = at(document.createElement('canvas'), 169, 197);
      render(fish, 'fish', 46 - i * 6, true);
      fish.style.filter = 'drop-shadow(0 2px 2px #18568442)';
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
  } else if (code === 'e') {
    for (let i = 0; i < 2; i++) {
      const fruit = at(document.createElement('canvas'), 30 + i * 85, 145 - i * 39);
      fruit.width = fruit.height = 98;
      fruit.style.width = '35px';
      const c = fruit.getContext('2d');
      c.beginPath();
      c.ellipse(49, 53, 46, 39, 0, 0, Math.PI * 2);
      c.clip();
      c.drawImage(art.scenery, 18, 256, 180, 180, 0, 0, 98, 98);
      const dy = 220 + 42 * i;
      fly(
        fruit,
        [
          [0, 0, -9, 0.3, 0],
          [6, 20, 0, 0.92, 1],
          [22, dy * 0.45, 48, 1, 1],
          [45, dy, 125, 1, 1],
          [63, dy - 37, 210, 0.98, 1],
          [91, dy, 322, 1, 1],
          [109, dy + 3, 360, 0.8, 0],
        ],
        1490,
        i * 300
      );
    }
  } else if (code === 'f') {
    for (let i = 0; i < 4; i++) {
      fly(
        mark('trail', 298 + i * 17, 107 + i * 24),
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
  } else {
    for (let i = 0; i < 3; i++) {
      const dir = i === 1 ? -1 : 1;
      fly(
        mark('butterfly', 181, 339),
        [
          [0, 0, -10, 0.2, 0],
          [dir * 40, -23, -22, 0.7, 1],
          [dir * 81, -46, 20, 0.95, 1],
          [dir * 69, -99, -7, 1, 1],
          [dir * 112, -139, 25, 0.65, 1],
          [dir * 140, -156, 40, 0.2, 0],
        ],
        1500,
        i * 204
      );
    }
  }
}

function placeCat(id, side) {
  let [x, y, z] = config.ground[side];
  if (code === 'e' && id === 0) {
    x = 157;
    y = 451;
  }
  const [name, base, pose, action, aw] = [
    ['橘猫', 158, 'nap', 'ginger', 144],
    ['暹罗猫', 163, 'stand', 'watch', 158],
    ['奶牛猫', 124, 'ball', 'hop', 135],
    ['布偶猫', 134, 'bear', 'run', 141],
  ][id];
  pet(name, x, y, base * z, pose, !!side, action, aw * z);
  const el = main.querySelector('.cats').lastElementChild;
  el.classList.toggle('sleep', id === 0);
  el.style.zIndex = y;
}
async function setup() {
  main.className = code;
  const img = (art.scenery = new Image());
  img.src = '../home-styles/' + code + '.png';
  await img.decode();
  const bg = document.createElement('canvas');
  bg.width = 780;
  bg.height = 1688;
  bg.className = 'scenery';
  const c = bg.getContext('2d'),
    head = config.sky * 2;
  // Keep the crescent and the paper sun below the original resource strip.
  c.drawImage(img, 0, 0, img.width, 80, 0, 0, 780, head + 65);
  c.drawImage(img, 0, 80, img.width, img.height - 80, 0, head + 64, 780, 1688 - head - 64);
  main.prepend(bg);
  while (!window.ready) await new Promise(requestAnimationFrame);
  const [x, y, w, h] = config.zone;
  hotspot.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px';
  hotspot.setAttribute('aria-label', config.label);
  hotspot.onclick = react;
  config.glints.forEach(([x, y], i) => {
    const star = mark('glint', x, y);
    star.style.animationDelay = -i * 0.73 + 's';
  });
  main.querySelector('.cats').replaceChildren();
  let ids = Array.from(pair, Number);
  if (ids[0] === 1) ids.reverse();
  if (code === 'e' && ids[1] === 1 && !ids.includes(0)) ids.reverse();
  ids.forEach(placeCat);
  main.style.visibility = 'visible';
  window.done = true;
}
setup();
