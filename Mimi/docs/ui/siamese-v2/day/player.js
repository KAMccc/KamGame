(async () => {
  const $ = (id) => document.getElementById(id);
  const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
  const draw = await DayView.load();
  let ms = 0, last = 0, paused = false, speed = 1, mirror = false, taps = {}, state;
  const buttons = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10].map((key) => {
    const [at, title] = Day.chapters[key];
    const b = document.createElement('button');
    b.innerHTML = title + '<time>' + (at / 1000).toFixed(2) + ' s</time>';
    b.onclick = () => jump(paused && (key === 7 || key === 8) ? at + 280 : at, paused);
    $('cues').append(b);
    return { b, key };
  });
  function render() {
    state = Day.sample(ms, taps);
    draw(ctx, state, mirror);
    canvas.dataset.pose = state.name;
    canvas.dataset.eye = state.face?.eye || '';
    $('pose').value = state.label;
    $('clock').value = (ms / 1000).toFixed(1) + ' / 16 s';
    $('seek').value = Math.floor(ms);
    let current = state.chapter === 4 ? 3 : state.chapter;
    if (state.name === 'sleep') current = state.openness > 0 || ms === 9240 ? 7 : 6;
    for (const { key, b } of buttons) {
      const on = String(key === current);
      if (b.getAttribute('aria-current') !== on) b.setAttribute('aria-current', on);
    }
    const hint = state.kind === 'rig' ? '轻点脸颊或耳朵，看看它的反应。'
      : state.name === 'sleep' ? '点一下偷偷看你，2.5 秒内再点一次起身。'
      : ms < Day.sleep ? '收起四爪，尾巴轻轻落地。' : '前爪向前伸，醒来再走一圈。';
    if ($('hint').textContent !== hint) $('hint').textContent = hint;
  }
  function play(still) {
    paused = still;
    last = 0;
    $('play').textContent = paused ? '播放' : '暂停';
  }
  function jump(to, still) {
    ms = Day.wrap(to);
    taps = {};
    play(still);
    render();
  }
  function frame(now) {
    if (!paused && last) {
      ms += (now - last) * speed;
      if (ms >= Day.total) {
        ms = Day.wrap(ms);
        taps = {};
      }
      render();
    }
    last = now;
    requestAnimationFrame(frame);
  }
  $('play').onclick = () => play(!paused);
  $('seek').oninput = () => jump(Number($('seek').value), true);
  function step(delta) {
    const to = ms + delta;
    if (to < 0 || to >= Day.total) return jump(to, true);
    ms = to;
    play(true);
    render();
  }
  $('next').onclick = () => step(1000 / 60);
  $('back').onclick = () => step(-1000 / 60);
  $('reset').onclick = () => jump(0, false);
  $('slow').onclick = () => {
    speed = speed === 1 ? 0.5 : 1;
    $('slow').setAttribute('aria-pressed', speed === 0.5);
  };
  $('flip').onclick = () => {
    mirror = !mirror;
    $('flip').setAttribute('aria-pressed', mirror);
    render();
  };
  $('scale').onclick = () => $('scale').setAttribute('aria-pressed', $('yard').classList.toggle('small'));
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect();
    const action = DayView.hit(state, mirror, (e.clientX - box.left) * 680 / box.width,
      (e.clientY - box.top) * 510 / box.height);
    if (!action) return;
    if (action === 'sleep') {
      if (ms >= taps.first && ms - taps.first < 2500) {
        ms = Day.wake;
        taps.peek = ms - 400;
      } else {
        taps.first = ms;
        taps.peek = ms - (paused ? 280 : 0);
      }
    } else {
      if (action === 'pet') taps.pet = ms - (paused ? 180 : 0);
      taps.ear = { at: ms - (paused ? 105 : 0), far: action === 'far',
        strength: action === 'pet' ? 0.53 : 1, previous: state.face };
    }
    render();
  };
  document.addEventListener('visibilitychange', () => { last = 0; });
  document.addEventListener('click', (e) => {
    if (e.detail > 0 && e.target.closest('button')) $('seek').focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      $(e.key === 'ArrowLeft' ? 'back' : 'next').click();
    } else if (e.code === 'Space' && !e.target.matches('button:focus-visible')) {
      e.preventDefault();
      $('play').click();
    }
  });
  render();
  window.ready = true;
  requestAnimationFrame(frame);
})().catch((err) => {
  document.getElementById('pose').value = '资源加载失败，请保留工程相对路径';
  console.error(err);
});
