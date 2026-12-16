const $ = (id) => document.getElementById(id),
  cv = $('view'),
  ctx = cv.getContext('2d');
const groups = {
  foreNear: '近前腿',
  foreFar: '远前腿',
  hindNear: '近后腿',
  hindFar: '远后腿',
  head: '头部',
  tail: '尾巴',
  cape: '披风',
  ears: '双耳',
};
const order = [
  'head',
  'earNear',
  'earFar',
  'body',
  'tail',
  'clasp',
  'foreNear',
  'foreNearPaw',
  'cape',
  'foreFar',
  'foreFarPaw',
  'hindNear',
  'hindNearPaw',
  'hindFar',
  'hindFarPaw',
];
const hidden = new Set(),
  pose = {},
  buttons = {},
  inputs = {};
let mode = 'rig',
  active = 'foreNear',
  images,
  flip = false,
  small = false,
  backdrop = 'yard',
  pins = false,
  slow = false;
let origin,
  scale,
  anim = null,
  last = 0,
  current = {};
const press = (el, on) => el.setAttribute('aria-pressed', String(on));
const isEar = (id) => id.startsWith('ear');
const clothing = rig.parts.filter((p) => p.slot === 'coat').map((p) => p.id);
function setup() {
  for (const [id, label] of Object.entries(groups)) {
    const b = (buttons[id] = document.createElement('button'));
    b.textContent = label;
    b.id = 'test-' + id;
    b.onclick = () => select(id);
    $('targets').append(b);
  }
  for (const id of order) {
    const p = CatRig.byId[id],
      label = document.createElement('label'),
      check = (inputs[id] = document.createElement('input'));
    check.type = 'checkbox';
    check.id = 'layer-' + id;
    check.onchange = () => {
      interactive();
      if (check.checked) hidden.delete(id);
      else hidden.add(id);
      update();
    };
    label.append(check, p.name);
    $('layers').append(label);
    const card = document.createElement('button'),
      img = images[id].cloneNode();
    img.alt = '';
    card.append(img, p.name);
    card.title = '单独查看' + p.name;
    card.onclick = () => {
      stop();
      mode = 'rig';
      hidden.clear();
      for (const other of order) if (other !== id) hidden.add(other);
      const target = isEar(id) ? 'ears' : id.replace('Paw', '');
      if (groups[target]) select(target);
      else update();
    };
    $('gallery').append(card);
  }
  for (const b of $('modes').children)
    b.onclick = () => {
      stop();
      mode = b.id;
      update();
    };
  $('large').onclick = () => {
    small = false;
    update();
  };
  $('small').onclick = () => {
    small = true;
    update();
  };
  $('plain').onclick = () => {
    backdrop = backdrop === 'plain' ? 'yard' : 'plain';
    update();
  };
  $('flip').onclick = () => {
    flip = !flip;
    update();
  };
  $('pins').onclick = () => {
    interactive();
    pins = !pins;
    update();
  };
  $('outfit').onclick = () => {
    interactive();
    const show = hidden.has('cape');
    for (const id of clothing) show ? hidden.delete(id) : hidden.add(id);
    update();
  };
  $('dark').onclick = () => {
    backdrop = backdrop === 'dark' ? 'yard' : 'dark';
    update();
  };
  $('show').onclick = () => {
    interactive();
    hidden.clear();
    update();
  };
  $('half').onclick = () => {
    slow = !slow;
    update();
  };
  $('play').onclick = () => play(active);
  $('reset').onclick = () => {
    stop();
    hidden.clear();
    for (const id in pose) delete pose[id];
    mode = 'rig';
    backdrop = 'yard';
    flip = small = pins = slow = false;
    select('foreNear');
  };
  cv.onpointerdown = hit;
  select(active);
  new ResizeObserver(draw).observe(cv);
}
function interactive() {
  if (mode !== 'pair') mode = 'rig';
}
function stop() {
  anim = null;
  cv.dataset.motion = '';
}
function select(key) {
  stop();
  active = key;
  interactive();
  for (const id in buttons) press(buttons[id], id === key);
  const nodes =
    key === 'ears' ? ['earNear', 'earFar'] : CatRig.byId[key + 'Paw'] ? [key, key + 'Paw'] : [key];
  $('sliders').replaceChildren();
  for (const id of nodes) {
    const p = CatRig.byId[id],
      label = document.createElement('label'),
      input = document.createElement('input'),
      out = document.createElement('output');
    input.id = 'angle-' + id;
    input.type = 'range';
    input.min = p.range[0];
    input.max = p.range[1];
    input.step = isEar(id) ? 0.01 : 1;
    input.value = pose[id] || 0;
    function value() {
      out.textContent = isEar(id) ? Math.round(input.value * 100) + '%' : input.value + '°';
    }
    input.oninput = () => {
      stop();
      interactive();
      pose[id] = Number(input.value);
      value();
      update();
    };
    value();
    label.append(p.name, input, out);
    $('sliders').append(label);
  }
  update();
}
function update() {
  const gallery = mode === 'pieces';
  for (const b of $('modes').children) press(b, b.id === mode);
  $('scene').hidden = gallery;
  $('gallery').hidden = !gallery;
  $('scale').hidden = gallery;
  $('stage').classList.toggle('yard', backdrop === 'yard');
  $('stage').classList.toggle('dark', backdrop === 'dark');
  $('labels').hidden = mode !== 'pair';
  for (const [id, state] of Object.entries({
    large: !small,
    small,
    plain: backdrop === 'plain',
    dark: backdrop === 'dark',
    flip,
    pins,
    half: slow,
  }))
    press($(id), state);
  $('outfit').textContent = hidden.has('cape') ? '穿上披风' : '脱下披风';
  for (const id in inputs) inputs[id].checked = !hidden.has(id);
  $('count').textContent = order.length - hidden.size + ' / ' + order.length;
  $('hint').textContent = gallery
    ? '点任意部件可单独查看，点「全部显示」重组。'
    : mode === 'original'
      ? '第一轮透明站姿 · 切换「分层重组」查看相同机位。'
      : mode === 'pair'
        ? '原画固定，重组可试动和切换图层。'
        : hidden.size === 14
          ? '当前只显示一个部件，点「全部显示」恢复。'
          : '轻点双耳、头、尾巴、披风或四爪，查看局部活动。';
  draw();
}
function play(id, far = false) {
  const previous = anim?.track;
  select(id);
  if (id === 'ears') {
    const track = previous || Motion.track(() => 0.9);
    if (track.automatic) track.act('auto');
    track.act(far ? 'farEar' : 'ear');
    anim = { id, track, start: track.sample().time, age: 0, duration: 545 };
    cv.dataset.motion = far ? 'earFar' : 'earNear';
  } else {
    anim = { id, age: 0, duration: 1050 };
    cv.dataset.motion = id;
  }
  last = performance.now();
  const run = anim;
  requestAnimationFrame((t) => frame(t, run));
}
function frame(now, run) {
  if (anim !== run) return;
  now = Math.max(last, now);
  anim.age += (now - last) * (slow ? 0.5 : 1);
  last = now;
  if (anim.age >= anim.duration) stop();
  draw();
  if (anim) requestAnimationFrame((t) => frame(t, run));
}
function sample() {
  const a = anim;
  if (!a) return { ...pose };
  if (a.track) {
    const f = a.track.tick(a.start + a.age - a.track.sample().time);
    return { ...pose, earNear: f.ear, earNearTip: f.tip, earFar: f.far, earFarTip: f.farTip };
  }
  const t = a.age / a.duration,
    amt = Math.sin(Math.PI * t) ** 2;
  const goals = { head: -7, cape: 5, tail: 8, foreNear: 14, foreFar: -12, hindNear: 11, hindFar: 9 };
  const result = { ...pose },
    key = a.id;
  const move = (id, end, k) => {
    result[id] = (pose[id] || 0) * (1 - k) + end * k;
  };
  move(key, goals[key], amt);
  if (CatRig.byId[key + 'Paw'])
    move(
      key + 'Paw',
      key === 'foreNear' ? 25 : key === 'foreFar' ? -8 : 11,
      Math.sin((Math.PI * Math.max(0, t - 0.07)) / 0.93) ** 2
    );
  return result;
}
function draw() {
  if (!images || mode === 'pieces' || !cv.clientWidth) return;
  const w = cv.clientWidth,
    pair = mode === 'pair',
    stack = pair && small && w < 372;
  $('scene').classList.toggle('stack', stack);
  const height = cv.clientHeight,
    cellW = pair && !stack ? w / 2 : w,
    cellH = stack ? height / 2 : height;
  const d = Math.max(2, devicePixelRatio);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(height * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(height * d);
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, height);
  scale = small ? 165 / 270 : Math.min(cellW / 331, (cellH - (pair ? 38 : 4)) / 269);
  const base = (cellH + 225 * scale) / 2 + (pair ? 19 : 1) + (small && !stack ? cellH * 0.14 : 0);
  current = sample();
  for (let i = 0; i < (pair ? 2 : 1); i++) {
    const original = mode === 'original' || (pair && !i);
    origin = [cellW * (i && !stack ? 1.5 : 0.5), base + (stack ? i * cellH : 0)];
    ctx.save();
    ctx.translate(...origin);
    ctx.scale(flip ? -scale : scale, scale);
    ctx.translate(-141, -225);
    if (backdrop === 'yard' && (original || hidden.size < 5)) {
      ctx.save();
      ctx.translate(144, 224);
      ctx.scale(135, 12);
      const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shadow.addColorStop(0, '#7039055c');
      shadow.addColorStop(1, '#70390500');
      ctx.fillStyle = shadow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    if (original) ctx.drawImage(images.original, 0, 0, ...rig.size);
    else {
      CatRig.render(ctx, images, current, Array.from(hidden));
      if (pins)
        for (const p of rig.parts) {
          if (hidden.has(p.id)) continue;
          const [x, y] = CatRig.point(p.id, current, ...p.pivot);
          ctx.beginPath();
          ctx.arc(x, y, 4 / scale, 0, 2 * Math.PI);
          ctx.fillStyle = p.slot === 'coat' ? '#d4502a' : '#007d72';
          ctx.fill();
          ctx.lineWidth = 1.6 / scale;
          ctx.strokeStyle = '#fff';
          ctx.stroke();
        }
    }
    ctx.restore();
  }
}
function hit(e) {
  if (mode === 'original') return;
  const box = cv.getBoundingClientRect();
  const x = ((e.clientX - box.left - origin[0]) * (flip ? -1 : 1)) / scale + 141,
    y = (e.clientY - box.top - origin[1]) / scale + 225;
  const [u, v] = CatRig.point('head', current, x, y, true);
  if (v < 66 && v > 0 && u >= 155 && u < 262) {
    const far = u > 220;
    if (!hidden.has(far ? 'earFar' : 'earNear')) return play('ears', far);
  }
  if (!hidden.has('head') && u >= 158 && u < 280 && v >= 47 && v < 131) return play('head');
  for (const [id, px, py] of [
    ['foreNear', 172, 207],
    ['foreFar', 218, 205],
    ['hindNear', 51, 207],
    ['hindFar', 102, 204],
  ]) {
    const [tx, ty] = CatRig.point(id + 'Paw', current, x, y, true);
    if (!hidden.has(id + 'Paw') && Math.abs(tx - px) < 22 && Math.abs(ty - py) < 36) return play(id);
  }
  const [tx, ty] = CatRig.point('tail', current, x, y, true);
  if (!hidden.has('tail') && tx > 0 && tx < 85 && ty > 6 && (ty < 47 || (tx < 45 && ty < 107)))
    return play('tail');
  if (!hidden.has('cape') && x > 22 && x < 240 && y > 70 && y < 148) play('cape');
}
CatRig.load()
  .then((data) => {
    images = data;
    setup();
    window.ready = true;
  })
  .catch((e) => {
    $('hint').textContent = '图片加载失败，请保留工程相对路径。';
    console.error(e);
  });
