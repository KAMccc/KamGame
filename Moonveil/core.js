'use strict';
const Duel = (() => {
  const DT = 1 / 120,
    R = 8.35,
    LIFE = 6,
    HP = 320;
  const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function toward(a, b) {
    const d = distance(a, b);
    return d < 0.001 ? { x: 1, z: 0 } : { x: (b.x - a.x) / d, z: (b.z - a.z) / d };
  }
  function shift(a, v, k) {
    a.x += k * v.x;
    a.z += k * v.z;
    const scale = Math.max(1, Math.hypot(a.x, a.z) / R);
    a.x /= scale;
    a.z /= scale;
  }
  function create() {
    return {
      status: 'ready',
      time: 0,
      stop: 0,
      events: [],
      shots: [],
      nextId: 1,
      p: {
        x: -3.55,
        z: 1.55,
        y: 0,
        vy: 0,
        hp: LIFE,
        silk: 0,
        face: toward({ x: -3.55, z: 1.55 }, { x: 3.1, z: -0.65 }),
        moving: false,
        inv: 0,
        dash: 0,
        cool: 0,
        atk: 0,
        swing: 0,
        combo: 0,
        chain: 0,
        heal: 0,
        buffer: 0,
        jump: 0,
        evade: 0,
        bind: 0,
        rebound: false,
      },
      b: {
        x: 3.1,
        z: -0.65,
        y: 0,
        hp: HP,
        face: toward({ x: 3.1, z: -0.65 }, { x: -3.55, z: 1.55 }),
        phase: 1,
        state: 'hunt',
        t: 1.15,
        duration: 1.15,
        turn: 0,
        flash: 0,
        ring: 0,
      },
    };
  }
  function step(s, keys = {}) {
    const p = s.p,
      b = s.b,
      dt = DT;
    const emit = (kind, pos, extra = {}) =>
      s.events.push({ kind, x: pos.x, y: pos.y || 0, z: pos.z, ...extra });
    if (s.status === 'ready' && (keys.x || keys.z || keys.dash || keys.jump || keys.attack))
      s.status = 'fight';
    if (s.status !== 'fight') return;
    if (keys.attack && (!p.rebound || keys.strike)) p.buffer = 0.15;
    if (keys.dash) p.evade = 0.12;
    if (keys.heal) p.bind = 0.125;
    if (keys.jump) p.jump = 0.13;
    if (s.stop > 0) {
      s.stop -= dt;
      return;
    }
    s.time += dt;
    for (const k of ['inv', 'dash', 'cool', 'atk', 'swing', 'chain', 'buffer', 'jump', 'evade', 'bind'])
      p[k] = Math.max(0, p[k] - dt);
    b.flash = Math.max(0, b.flash - dt);
    const move = { x: keys.x || 0, z: keys.z || 0 },
      speed = Math.hypot(move.x, move.z);
    if (speed > 1) {
      move.x /= speed;
      move.z /= speed;
    }
    p.moving = !!speed;
    if (!p.swing && !p.dash) {
      if (!keys.free) p.face = toward(p, b);
      else if (speed) p.face = toward({ x: 0, z: 0 }, move);
    }
    p.strafe = move.x * p.face.z - move.z * p.face.x;
    p.advance = move.x * p.face.x + move.z * p.face.z;
    if (p.evade && !p.cool && !p.heal) {
      p.evade = 0;
      p.dash = 0.165;
      p.cool = 0.75;
      p.inv = Math.max(p.inv, 0.24);
      p.vector = speed ? toward({ x: 0, z: 0 }, move) : { ...p.face };
      p.swing = 0;
      p.vy = 0;
      emit('dash', p);
    }
    if (p.heal > 0) {
      p.heal = Math.max(0, p.heal - dt);
      if (!p.heal) {
        p.hp = Math.min(LIFE, p.hp + 2);
        p.silk -= 6;
        emit('cured', p);
      }
    } else if (p.dash) {
      shift(p, p.vector, 24 * dt);
    } else {
      if (p.jump && !p.y) {
        p.vy = 12.2;
        p.jump = 0;
        emit('jump', p);
      }
      shift(p, move, dt * (p.swing && !p.y ? 4.8 : 7.1));
      if (p.bind && p.hp < LIFE && p.silk >= 6 && !p.y && !p.vy && !p.swing) {
        p.bind = 0;
        p.heal = 0.57;
        emit('heal', p);
      } else if (p.buffer && !p.atk) {
        p.buffer = 0;
        p.combo = p.chain ? (p.combo + 1) % 3 : 0;
        p.chain = 0.72;
        p.dive = p.y > 0.52;
        p.atk = p.dive ? 0.36 : p.combo === 2 ? 0.43 : 0.29;
        p.swing = 0.225;
        p.face = toward(p, b);
        p.struck = false;
        if (!p.y && distance(p, b) > 1.75) shift(p, p.face, 0.32);
        if (p.dive) p.vy = -9;
        emit(p.dive ? 'dive' : 'slash', p, { face: p.face, combo: p.combo });
      }
    }
    if (!p.dash) {
      p.vy -= 30 * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        if (p.vy < -5) emit('land', p);
        p.y = 0;
        p.vy = 0;
        p.rebound = false;
      }
    }
    function state(name, duration) {
      b.state = name;
      b.t = b.duration = duration;
    }
    function hurt(pos) {
      if (p.inv || p.hp <= 0) return;
      p.inv = 1.1;
      p.heal = 0;
      p.hp--;
      s.stop = 0.07;
      shift(p, toward(pos, p), 0.78);
      emit('hurt', p);
      if (!p.hp) s.status = 'lost';
    }
    if (
      p.swing > 0.052 &&
      p.swing < 0.193 &&
      !p.struck &&
      distance(p, b) < (p.dive ? 2.75 : 3.18) &&
      b.y - p.y < 1.86
    ) {
      p.struck = true;
      const damage = p.dive ? 10 : p.combo === 2 ? 8 : 5;
      b.hp = Math.max(0, b.hp - damage);
      b.flash = 0.125;
      p.silk = Math.min(9, p.silk + 1);
      s.stop = damage > 5 ? 0.055 : 0.032;
      if (p.dive) {
        p.rebound = true;
        p.buffer = 0;
        p.vy = 10.65;
        p.inv = Math.max(0.13, p.inv);
      }
      emit('hit', b, { damage, face: p.face });
      if (!b.hp) {
        s.status = 'won';
        s.shots = [];
        emit('victory', b);
        return;
      }
    }
    if (b.phase === 1 && b.hp <= HP / 2) {
      b.phase = 2;
      b.y = 0;
      b.ring = 0;
      b.turn = 0;
      state('rage', 1.04);
      emit('rage', b);
    }
    const fast = b.phase === 2,
      d = distance(p, b);
    b.t -= dt;
    const u = clamp(1 - b.t / b.duration, 0, 1);
    switch (b.state) {
      case 'hunt':
        b.face = toward(b, p);
        if (d > 2.12) shift(b, b.face, (fast ? 4.65 : 3.45) * dt);
        if (b.t <= 0) {
          const pattern = fast
            ? ['petals', 'rush', 'leap', 'sweep', 'rush', 'petals', 'leap']
            : ['rush', 'sweep', 'leap', 'rush', 'leap', 'sweep'];
          let action = pattern[b.turn++ % pattern.length];
          if (action === 'sweep' && d > 4) action = 'leap';
          if (action === 'leap') {
            b.from = { x: b.x, z: b.z };
            b.target = { x: p.x, z: p.z };
          }
          if (action === 'rush') {
            const dot = b.x * b.face.x + b.z * b.face.z;
            b.length = Math.min(10, Math.sqrt(Math.max(0, dot * dot + R * R - b.x * b.x - b.z * b.z)) - dot);
          }
          state(action, action === 'leap' ? 0.93 : fast ? 0.71 : 0.93);
          emit('warn', b);
        }
        break;
      case 'rage':
        if (b.t <= 0) state('hunt', 0.15);
        break;
      case 'rush':
        if (b.t <= 0) {
          state('charge', 0.34);
          emit('rush', b);
        }
        break;
      case 'charge':
        shift(b, b.face, (Math.min(dt, b.t + dt) * b.length) / b.duration);
        if (distance(p, b) < 1.36 && p.y < 1.36) hurt(b);
        if (b.t <= 0) state('rest', fast ? 0.59 : 0.92);
        break;
      case 'sweep':
        if (b.t <= 0) {
          state('spin', 0.31);
          emit('spin', b);
        }
        break;
      case 'spin':
        if (d < 3.62 && p.y < 1.12) hurt(b);
        if (b.t <= 0) state('rest', fast ? 0.65 : 0.93);
        break;
      case 'leap': {
        const f = clamp((u - 0.1) * 1.4, 0, 1);
        b.x = b.from.x + (b.target.x - b.from.x) * f;
        b.z = b.from.z + (b.target.z - b.from.z) * f;
        b.y = 3.95 * Math.sin(Math.PI * u);
        if (b.t <= 0) {
          b.y = 0;
          state('wave', 0.82);
          emit('slam', b);
          if (distance(p, b) < 2.3 && p.y < 1.18) hurt(b);
        }
        break;
      }
      case 'wave':
        b.ring = 0.55 + u * 8.9;
        if (Math.abs(d - b.ring) < 0.54 && p.y < 0.54) hurt(b);
        if (b.t <= 0) {
          b.ring = 0;
          state('rest', 0.48);
        }
        break;
      case 'petals':
        if (b.t <= 0) {
          for (let i = 0; i < 12; i++) {
            const a = Math.atan2(b.face.z, b.face.x) + (Math.PI * i) / 6;
            s.shots.push({ id: s.nextId++, x: b.x, z: b.z, y: 0.62, v: { x: Math.cos(a), z: Math.sin(a) } });
          }
          state('rest', 0.87);
          emit('bloom', b);
        }
        break;
      case 'rest':
        if (b.t <= 0) state('hunt', fast ? 0.49 : 0.81);
        break;
    }
    s.shots = s.shots.filter((q) => {
      q.x += q.v.x * dt * 6.6;
      q.z += q.v.z * dt * 6.6;
      if (distance(q, p) < 0.68 && p.y < 1.05) {
        hurt(q);
        return false;
      }
      return Math.hypot(q.x, q.z) < R + 0.6;
    });
    if (!p.dash && b.y < 1.3 && p.y < 1.2 && b.state !== 'charge') {
      const gap = 1.48 - distance(p, b);
      if (gap > 0) {
        const v = toward(b, p);
        shift(p, v, gap);
        shift(b, v, -Math.max(0, 1.48 - distance(p, b)));
      }
    }
  }
  return { DT, R, LIFE, HP, create, step, distance, toward };
})();
if (typeof module !== 'undefined') module.exports = Duel;
