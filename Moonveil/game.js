'use strict';
(async () => {
  const $ = (id) => document.getElementById(id);
  let world,
    s = Duel.create(),
    rig = Chase.create(s, innerWidth / innerHeight),
    muted = false,
    audio,
    noise;
  let paused = false,
    endTime = 0,
    elapsed = 0,
    acc = 0,
    last = 0;
  const held = new Set(),
    pressed = new Set(),
    touches = new Map();
  const pad = { id: null, x: 0, z: 0 };
  const bindings = {
    KeyA: 'left',
    KeyD: 'right',
    KeyW: 'up',
    KeyS: 'down',
    ArrowLeft: 'left',
    ArrowUp: 'up',
    ArrowRight: 'right',
    ArrowDown: 'down',
    KeyJ: 'attack',
    Space: 'jump',
    KeyK: 'jump',
    ShiftLeft: 'dash',
    ShiftRight: 'dash',
    KeyL: 'dash',
    KeyQ: 'heal',
  };
  function unlock() {
    if (muted || !window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  function tone(hz, to, dur, vol, delay = 0, type = 'sine') {
    if (muted || !audio) return;
    const t = audio.currentTime + delay,
      g = audio.createGain();
    let o;
    if (type === 'noise') {
      o = audio.createBufferSource();
      o.buffer = noise;
      const f = audio.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(hz, t);
      f.frequency.exponentialRampToValueAtTime(to, t + dur);
      o.connect(f);
      f.connect(g);
    } else {
      o = audio.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(to, t + dur);
      o.connect(g);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  }
  function sound(kind) {
    switch (kind) {
      case 'hit':
        tone(185, 46, 0.23, 0.29);
        tone(1510, 940, 0.26, 0.072);
        tone(3000, 270, 0.18, 0.38, 0, 'noise');
        break;
      case 'hurt':
        tone(220, 42, 0.38, 0.24, 0, 'triangle');
        tone(1300, 120, 0.28, 0.56, 0, 'noise');
        break;
      case 'jump':
        tone(260, 530, 0.135, 0.087);
        break;
      case 'slash':
      case 'dive':
      case 'dash':
        tone(2800, 186, 0.24, 0.29, 0, 'noise');
        break;
      case 'warn':
        tone(466, 442, 0.43, 0.092);
        tone(698, 663, 0.48, 0.055, 0.072);
        break;
      case 'rage':
      case 'slam':
      case 'spin':
      case 'rush':
      case 'bloom':
        tone(115, 36, 0.68, 0.33);
        tone(580, 110, 0.69, 0.58, 0, 'noise');
        break;
      case 'victory':
      case 'cured':
        [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.83, 0.108, i * 0.105));
        break;
    }
  }
  let drag = null;
  const canvas = $('world');
  const syncLock = () => $('lock').setAttribute('aria-pressed', String(rig.locked));
  function toggleLock() {
    if (paused || endTime) return;
    drag = null;
    Chase.toggle(rig);
    syncLock();
  }
  $('lock').onclick = toggleLock;
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (paused || endTime) return;
    if (e.button === 1) {
      e.preventDefault();
      toggleLock();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  canvas.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    Chase.orbitBy(rig, (dx * 4.8) / innerWidth, (dy * 2.3) / innerHeight);
    syncLock();
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => {
        if (drag?.id === e.pointerId) drag = null;
      };
  function release() {
    drag = null;
    pressed.clear();
    held.clear();
    touches.clear();
    pad.id = null;
    pad.x = pad.z = 0;
    $('pad').firstElementChild.style.transform = '';
  }
  function dialog() {
    const win = s.status === 'won';
    release();
    $('modal').hidden = false;
    document.querySelector('h1').textContent = paused ? '战斗暂停' : win ? '月庭复明' : '大黄蜂陨落';
    document.querySelector('p').textContent = paused
      ? '按 Esc 继续战斗'
      : win
        ? '击败丝之母　·　' + s.time.toFixed(1) + ' 秒'
        : '跳过震波，侧闪冲锋。';
    $('next').textContent = paused ? '继续战斗' : '再次挑战';
    $('retry').hidden = !paused;
  }
  function pause() {
    if (endTime || !['fight', 'ready'].includes(s.status)) return;
    paused = !paused;
    last = 0;
    acc = 0;
    if (paused) dialog();
    else $('modal').hidden = true;
  }
  function retry() {
    s = Duel.create();
    rig = Chase.create(s, innerWidth / innerHeight);
    syncLock();
    release();
    world.reset();
    paused = false;
    acc = last = endTime = elapsed = 0;
    $('modal').hidden = true;
  }
  $('pause').onclick = pause;
  $('next').onclick = () => (paused ? pause() : retry());
  $('retry').onclick = retry;
  $('sound').onclick = () => {
    muted = !muted;
    $('sound').classList.toggle('off', muted);
    unlock();
    tone(660, 660, 0.22, 0.1);
  };
  addEventListener('keydown', (e) => {
    const k = bindings[e.code];
    if (e.code === 'Tab' && !paused && !endTime) {
      e.preventDefault();
      if (!e.repeat) toggleLock();
      return;
    }
    if (k || e.code === 'Escape') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') pause();
    if (e.code === 'KeyR' && !$('modal').hidden) retry();
    if (k && !paused) {
      unlock();
      held.add(e.code);
      pressed.add(k);
    }
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => {
    release();
    if (s.status === 'fight' && !paused) pause();
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    acc = 0;
    if (document.hidden && s.status === 'fight' && !paused) pause();
  });
  document.querySelectorAll('[data-key]').forEach((btn) => {
    btn.onpointerdown = (e) => {
      e.preventDefault();
      unlock();
      btn.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, btn.dataset.key);
      pressed.add(btn.dataset.key);
    };
    btn.onlostpointercapture = btn.onpointercancel = btn.onpointerup = (e) => touches.delete(e.pointerId);
  });
  const stick = $('pad');
  stick.onpointerdown = (e) => {
    unlock();
    stick.setPointerCapture(e.pointerId);
    pad.id = e.pointerId;
    stick.onpointermove(e);
  };
  stick.onpointermove = (e) => {
    if (pad.id !== e.pointerId) return;
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = e.clientY - r.top - r.height / 2;
    const length = Math.max(r.width * 0.3, Math.hypot(x, z));
    pad.x = x / length;
    pad.z = z / length;
    stick.firstElementChild.style.transform = 'translate(' + pad.x * 70 + '%,' + pad.z * 70 + '%)';
  };
  stick.onpointerup =
    stick.onlostpointercapture =
    stick.onpointercancel =
      (e) => {
        if (pad.id === e.pointerId) {
          pad.id = null;
          pad.x = pad.z = 0;
          stick.firstElementChild.style.transform = '';
        }
      };
  function input() {
    let attack = pressed.has('attack');
    for (const k of held) if (bindings[k] === 'attack') attack = true;
    for (const a of touches.values()) if (a === 'attack') attack = true;
    const down = (k) => Number(held.has(k));
    const action = {
      x: pad.x + down('KeyD') + down('ArrowRight') - down('KeyA') - down('ArrowLeft'),
      z: pad.z + down('KeyS') + down('ArrowDown') - down('KeyW') - down('ArrowUp'),
      attack,
      strike: pressed.has('attack'),
      jump: pressed.has('jump'),
      dash: pressed.has('dash'),
      heal: pressed.has('heal'),
    };
    pressed.clear();
    const v = Chase.move(rig, s, action.x, action.z);
    return { ...action, ...v, free: !rig.locked };
  }
  $('life').innerHTML = '<div class="crystal"><b></b></div>'.repeat(Duel.LIFE);
  $('silk').innerHTML = '<i></i>'.repeat(9);
  function hud() {
    const { p, b } = s;
    Array.from($('life').children).forEach((o, i) => o.classList.toggle('on', i < p.hp));
    Array.from($('silk').children).forEach((o, i) => o.classList.toggle('on', i < p.silk));
    $('blood').style.width = (b.hp / Duel.HP) * 100 + '%';
    const text = (el, t) => {
      if (el.textContent !== t) el.textContent = t;
    };
    text($('healHint'), p.heal ? '织愈中…' : p.silk >= 6 ? '织愈已就绪' : '命中蓄丝　满 6 格可回复');
    text($('alert'), b.state === 'rage' ? '二 阶 段　·　千 丝 齐 发' : p.heal ? '织 愈 中' : '');
    for (const k of ['dash', 'heal']) {
      const el = document.querySelector('[data-key=' + k + ']');
      for (const x of [el, $(k)])
        x.classList.toggle(
          k === 'dash' ? 'cool' : 'ready',
          k === 'dash' ? p.cool > 0 : p.silk >= 6 && p.hp < Duel.LIFE,
        );
    }
  }
  function frame(ms) {
    const dt = last ? Math.min(0.085, (ms - last) / 1000) : 0;
    last = ms;
    if (!paused && $('modal').hidden) {
      elapsed += dt;
      acc += dt;
      while (acc >= Duel.DT) {
        Duel.step(s, input());
        Chase.update(rig, s, Duel.DT);
        acc -= Duel.DT;
        for (const e of s.events) {
          world.event(e);
          sound(e.kind);
        }
        s.events.length = 0;
      }
      world.draw(s, elapsed, dt, rig);
      hud();
      if (['won', 'lost'].includes(s.status)) {
        endTime += dt;
        if (endTime > 0.76) dialog();
      }
    }
    requestAnimationFrame(frame);
  }
  try {
    world = await makeWorld($('world'));
    world.draw(s, 0, 0, rig);
    hud();
    $('loading').hidden = true;
    addEventListener('resize', () => {
      world.resize();
      rig.aspect = innerWidth / innerHeight;
      world.draw(s, elapsed, 0, rig);
    });
    requestAnimationFrame(frame);
  } catch (e) {
    $('loading').textContent = '无法加载 3D 场景，请用支持 WebGL 2 的 Chrome 或 Edge 打开完整游戏目录。';
    console.error(e);
  }
})();
