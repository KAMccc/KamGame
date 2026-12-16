(async () => {
  const $ = (id) => document.getElementById(id);
  const canvas = document.querySelector('#mainView canvas'),
    oldCanvas = document.querySelector('#oldView canvas'),
    ctx = canvas.getContext('2d'),
    oldCtx = oldCanvas.getContext('2d');
  const options = { sway: true, coat: true, flip: false, guides: false, small: false };
  const follow = $('details') ? Follow.create() : null;
  const effects = document.querySelectorAll('[data-effect]');
  for (const button of effects) options[button.id] = true;
  let headMode = follow ? 'follow' : 'live';
  const images = await WalkView.load();
  const headsByEye = await WalkFace.load(images);
  const taps = {};
  const time = () => t * Walk.cycle * 1000;
  const seek = $('seek');
  let loop = 0,
    t = 0,
    last = 0,
    playing = true,
    speed = 1;
  const frame = () => Math.floor(Walk.wrap(t) * Walk.frames + 1e-8) % Walk.frames;
  const rows = Walk.legs.map(({ name, beat }) => {
    const btn = document.createElement('button');
    btn.innerHTML = name + '<span></span><b></b>';
    const end = Walk.wrap(beat + Walk.stance);
    const points = [...new Set([0, beat, end, 1])].sort((a, b) => a - b);
    const bands = points.slice(1).map((v, i) => {
      const u = points[i],
        contact = Walk.wrap((u + v) / 2 - beat) < Walk.stance;
      return (contact ? '#408675' : '#f2c58f') + ' ' + u * 100 + '% ' + v * 100 + '%';
    });
    btn.querySelector('span').style.background = 'linear-gradient(90deg,' + bands.join(',') + ')';
    btn.onclick = () => go(beat * Walk.frames);
    $('steps').appendChild(btn);
    return btn;
  });
  function drawCat(context, mode) {
    const live = mode === 'live' || mode === 'follow';
    const pose = Walk.sample(t, { headMode: live ? 'stable' : mode, sway: options.sway });
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const render = mode === 'follow' ? follow : WalkView.draw;
    render(context, images, pose, live
      ? { ...options, face: WalkFace.sample(time(), taps), heads: headsByEye }
      : options);
    return pose;
  }
  function draw() {
    const pair = headMode === 'pair';
    if (pair) drawCat(oldCtx, follow ? 'live' : 'stable');
    const pose = drawCat(ctx, pair ? (follow ? 'follow' : 'live') : headMode);
    seek.value = frame();
    $('count').value = String(frame() + 1).padStart(2, '0') + ' / ' + Walk.frames;
    $('steps').style.setProperty('--progress', pose.t * 100 + '%');
    pose.steps.forEach((s, i) => {
      const row = rows[i];
      if (row.dataset.active !== String(s.support)) {
        row.dataset.active = String(s.support);
        row.classList.toggle('down', s.support);
        row.querySelector('b').textContent = s.support ? '支撑' : '抬爪';
      }
    });
  }
  function resize() {
    const ratio = Math.min(3, Math.max(2, window.devicePixelRatio));
    for (const view of [canvas, oldCanvas]) {
      if (!view.clientWidth) continue;
      view.width = Math.round(view.clientWidth * ratio);
      view.height = Math.round(view.clientHeight * ratio);
    }
    draw();
  }
  function tick(now) {
    if (!playing) return;
    if (last) t += ((now - last) * speed) / (1000 * Walk.cycle);
    last = now;
    draw();
    loop = requestAnimationFrame(tick);
  }
  function go(n) {
    cancelAnimationFrame(loop);
    playing = false;
    $('play').textContent = '播放';
    t = Math.floor(t) + n / Walk.frames;
    draw();
  }
  $('play').onclick = () => {
    if (playing) go(frame());
    else {
      playing = true;
      last = 0;
      $('play').textContent = '暂停';
      loop = requestAnimationFrame(tick);
    }
  };
  $('back').onclick = () => go(frame() - 1);
  $('next').onclick = () => go(frame() + 1);
  seek.oninput = () => go(Number(seek.value));
  function touchHead(e) {
    if (!follow && headMode !== 'live' && headMode !== 'pair') return;
    const box = e.currentTarget.getBoundingClientRect();
    const scale = options.small ? 165 / 270 : Math.min(box.width / 331, box.height / 270);
    const x = 141 + (e.clientX - box.left - box.width / 2) * (options.flip ? -1 : 1) / scale;
    const y = 112 + (e.clientY - box.top - box.height * (options.small ? 0.64 : 0.5)) / scale;
    const inv = new DOMMatrix(Walk.sample(t).bones.head).inverse();
    const point = inv.transformPoint({ x, y });
    const now = time();
    if (point.y >= 0 && point.y < 54 && point.x >= 151 && point.x <= 270) {
      taps.ear = {
        at: now - (playing ? 0 : 105),
        far: point.x > 220,
        strength: 1,
        previous: WalkFace.sample(now, taps),
      };
    } else if (Siamese.headHit(point.x, point.y, false)) {
      taps.blink = now - (playing ? 0 : 67);
    } else return;
    draw();
  }
  canvas.addEventListener('click', touchHead);
  if (follow) oldCanvas.addEventListener('click', touchHead);
  // Return pointer users to the player, leaving Tab / Space activation intact.
  document.addEventListener('click', (e) => {
    if (e.detail > 0 && e.target.closest('button')) seek.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      go(frame() + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.code === 'Space' && (!e.target.matches('button:focus-visible') || e.target === $('play'))) {
      e.preventDefault();
      $('play').click();
    }
  });
  for (const id of ['slow', 'normal'])
    $(id).onclick = () => {
      speed = id === 'slow' ? 0.5 : 1;
      for (const k of ['slow', 'normal']) $(k).setAttribute('aria-pressed', id === k);
    };
  const heads = document.querySelectorAll('[data-head]');
  function syncEffects() {
    for (const b of effects) b.disabled = headMode === 'live' || (!options.coat && b.id !== 'belly');
  }
  for (const button of heads)
    button.onclick = () => {
      headMode = button.dataset.head;
      for (const other of heads) other.setAttribute('aria-pressed', other === button);
      $('oldView').hidden = headMode !== 'pair';
      syncEffects();
      resize();
    };
  for (const key in options)
    $(key).onclick = () => {
      options[key] = !options[key];
      $(key).setAttribute('aria-pressed', options[key]);
      if (key === 'coat') syncEffects();
      draw();
    };
  const buttons = document.querySelectorAll('[data-bg]');
  for (const b of buttons)
    b.onclick = () => {
      for (const other of buttons) other.setAttribute('aria-pressed', other === b);
      $('stage').className = b.dataset.bg;
      draw();
    };
  document.addEventListener('visibilitychange', () => (last = 0));
  $('loading').hidden = true;
  resize();
  new ResizeObserver(resize).observe(canvas);
  loop = requestAnimationFrame(tick);
  window.ready = true;
})().catch((err) => {
  document.getElementById('loading').textContent = '载入失败，请检查上层目录中的部件图片。';
  console.error(err);
});
