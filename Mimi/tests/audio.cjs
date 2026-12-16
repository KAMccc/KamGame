const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const routes = require('./level-routes.cjs');
const bank = require('../tools/audio.cjs').readBank();
const manifest = require('../audio/manifest.json');
const mod = { exports: {} };
new Function(
  'module',
  'exports',
  buildSync({
    stdin: {
      contents: ['Session', 'Levels', 'Catalog', 'AudioCues', 'Sound', 'Grid']
        .map((n) => 'export * from "./assets/scripts/' + n + '";')
        .join('\n'),
      resolveDir: process.cwd(),
    },
    tsconfig: 'tsconfig.check.json',
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
  }).outputFiles[0].text
)(mod, mod.exports);
const { createSession, LevelRun, levels, marks, durations, attackParts, Sound, cx, cy } = mod.exports;

function fixture(level, win = 'unlock') {
  const events = [],
    run = level === undefined ? undefined : new LevelRun();
  if (run) run.index = level;
  const audio = {
    scene: (id) => events.push({ scene: id }),
    mix: (mix) => events.push({ mix }),
    cue(id, gain, start = 0, end = 0) {
      assert(bank[id], 'unknown cue ' + id);
      assert(start * 64 < bank[id].length - 44);
      assert(!end || end * 64 <= bank[id].length - 44);
      events.push({ id, start, end, t: game.state.now });
      return true;
    },
  };
  const game = createSession({
    levels: run,
    audio,
    victoryCue: () => win,
    playTone() {
      assert.fail('unexpected oscillator');
    },
  });
  game.init(true);
  return { game, run, events, ids: () => events.filter((e) => e.id).map((e) => e.id) };
}
function finish(game) {
  for (let i = 0; i < 100 && game.state.attack; i++) game.tick(37);
  assert.equal(game.state.attack, null);
}
test('59 selected masters, mono 32 kHz, bounded levels, variant and timing contracts', () => {
  assert.equal(Object.keys(bank).length, 59);
  assert.deepEqual(
    ['home', 'play', 'rush', 'win', 'lose', 'end'].map((id) => manifest[id].choice),
    Array.from('BAABBB')
  );
  for (const [id, b] of Object.entries(bank)) {
    let peak = 0;
    for (let n = 44; n < b.length; n += 2) peak = Math.max(peak, Math.abs(b.readInt16LE(n)));
    assert(peak > 1000 && peak < 32767, id);
    if (/^pop/.test(id)) assert.equal(manifest[id].choice, 'B');
    if (/^cat/.test(id)) {
      const c = Number(id[3]),
        k = Number(id[4]);
      assert.equal(manifest[id].choice, 'ABAA'[c]);
      assert.equal((b.length - 44) / 64, durations[c][k]);
      for (const hit of marks[c][k]) {
        let max = 0;
        for (let j = hit * 64 + 44; j < (hit + 20) * 64 + 44; j += 2)
          max = Math.max(max, Math.abs(b.readInt16LE(j)));
        assert(max > 1000, id + ' at ' + hit);
      }
    }
  }
});
test('20 attacks, 38 hits, same/swap clocks, five board slices and no hidden old tones', () => {
  for (let c = 0; c < 4; c++)
    for (let k = 0; k < 5; k++)
      for (const swap of [false, true]) {
        const { game, events } = fixture();
        game.setActive(swap ? (c + 1) % 4 : c);
        game.state.s.b.fill(c);
        game.start(
          0,
          Array.from({ length: 2 * k + 2 }, (_, i) => i)
        );
        const delay = swap ? 288 : 0;
        for (let t = 1; t <= durations[c][k] + delay; t++) game.tick(1);
        const notes = events.filter((e) => e.id === 'cat' + c + k);
        assert.deepEqual(
          notes.map((e) => e.t - delay),
          attackParts[c][k]
        );
        for (const hit of marks[c][k])
          assert.equal(notes.filter((e) => e.t - delay === hit && e.start === hit).length, 1);
        assert.deepEqual(
          events.filter((e) => e.id === 'pop' + k).map((e) => e.t),
          [0, 45, 100, 175, 419]
        );
        assert.equal(events.filter((e) => e.id === 'swap').length, Number(swap));
      }
});
test('real campaign routes respect targets and progression, one cue per material and no replay', () => {
  const heard = new Set();
  for (let i = 0; i < levels.length; i++) {
    const { game, events, run, ids } = fixture(i, i === levels.length - 1 ? 'end' : 'unlock');
    assert.equal(events[0].scene, run.level.goal === 'damage' ? 'rush' : 'play');
    for (const pos of routes[i]) {
      const before = events.length,
        t = game.state.now;
      game.start(pos);
      finish(game);
      for (const [id, list, at] of [
        ['box', run.opened, 175],
        ['ice', run.cracked, 175],
        ['fish', run.caught, 490],
      ]) {
        const cues = events.slice(before).filter((e) => e.id === id);
        assert.equal(cues.length, Number(list.length > 0), id + ' level ' + (i + 1));
        if (cues.length) assert(cues[0].t - t >= at && cues[0].t - t < at + 37);
      }
    }
    assert(game.state.won);
    game.tick(2019);
    assert(!ids().includes('unlock'));
    game.tick(1);
    game.tick(4000);
    const last = i === levels.length - 1;
    assert.equal(ids().filter((id) => id === 'unlock').length, Number(!last));
    assert.equal(ids().filter((id) => id === (last ? 'end' : 'win')).length, 1);
    ids().forEach((id) => heard.add(id));
  }
  for (const id of ['box', 'ice', 'fish', 'goal', 'bonus', 'win', 'end', 'unlock']) assert(heard.has(id), id);
  const { game, ids } = fixture(0);
  for (const pos of routes[0]) {
    game.start(pos);
    finish(game);
  }
  game.setSound(false);
  game.setSound(true);
  game.tick(2200);
  assert(!ids().includes('unlock'));
});
test('pause, slow motion and mute skip stale slices; new board drops pending effects', () => {
  const { game, events, ids } = fixture();
  game.setActive(1);
  game.state.s.b.fill(0);
  game.start(7, [7, 8]);
  game.tick(44);
  game.key(' ');
  game.tick(999);
  assert.equal(game.state.now, 44);
  game.key(' ');
  game.key('s');
  game.tick(2);
  game.setSound(false);
  game.tick(112);
  game.setSound(true);
  game.tick(148);
  game.tick(586);
  assert.deepEqual(
    events.filter((x) => x.id === 'pop0').map((x) => x.t),
    [0, 45, 175, 468]
  );
  assert(ids().includes('pause') && ids().includes('resume'));
  game.init();
  const n = events.length;
  game.tick(5000);
  assert.equal(events.length, n);
});
test('partners, tools, three steps, loss from shuffle and attacks', () => {
  for (const [i, id] of [
    [0, 'rabbit'],
    [1, 'owl'],
  ]) {
    const { game, run, ids } = fixture(i);
    game.start(run.level[id]);
    finish(game);
    assert.equal(ids().filter((x) => x === id).length, 1);
  }
  for (const [i, id] of ['shuffle', 'hammer', 'row', 'col'].entries()) {
    const { game, ids } = fixture(0);
    game.state.s.moves = 4;
    if (i) {
      game.chooseTool(i);
      game.chooseTool(i);
      assert.deepEqual(ids(), ['select', 'cancel']);
    }
    game.chooseTool(i);
    if (i) game.clickAt(cx(0), cy(0));
    finish(game);
    assert(ids().includes(id));
    assert.equal(ids().filter((x) => x === 'low').length, 1);
  }
  for (const shuffle of [true, false]) {
    const { game, ids } = fixture(0);
    game.state.s.moves = 1;
    if (shuffle) game.chooseTool(0);
    else game.start(routes[0][0]);
    finish(game);
    game.tick(5000);
    assert.equal(ids().filter((x) => x === 'lose').length, 1);
  }
});
test('audio lifecycle, same-track continuation, missing sample isolation and mute', () => {
  const sources = [],
    loads = [];
  const ac = {
    currentTime: 0,
    createOscillator() {},
    createBuffer(n, len, sr) {
      return { duration: len / sr, getChannelData: () => new Float32Array(len) };
    },
    createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() {} }),
    createBufferSource: () => {
      const s = {
        connect() {},
        start() {
          sources.push(this);
        },
        stop() {
          this.stopped = true;
        },
      };
      return s;
    },
  };
  const sound = new Sound(
    () => ac,
    (id) => {
      loads.push(id);
      if (id === 'miss') throw Error('missing');
      return Uint8Array.from(bank[id]).buffer;
    }
  );
  const a = sound.bank;
  a.scene('home');
  assert.equal(sources.length, 0);
  sound.unlock();
  a.sync();
  assert.equal(sources.length, 1);
  a.scene('play');
  a.scene('play');
  assert.equal(sources.length, 2);
  assert(sources[0].stopped);
  assert(!a.cue('miss'));
  assert.deepEqual(a.state().failed, ['miss']);
  assert(a.cue('cow'));
  assert(a.cue('cow'));
  assert.equal(loads.filter((x) => x === 'cow').length, 1);
  sound.setSuspended(true);
  assert(!a.cue('owl'));
  sound.setSuspended(false);
  assert.equal(sources.length, 4);
  sound.setMuted(true);
  assert(sources.every((s) => s.stopped));
  a.scene('rush');
  assert.equal(sources.length, 4);
  sound.setMuted(false);
  assert.equal(a.state().track, 'rush');
  sound.dispose();
  assert(sources.every((s) => s.stopped));
});
test('interruption with foreground ticks does not queue oscillator fallback or unlock early', () => {
  let resumed = 0,
    oscillators = 0;
  const ac = {
    currentTime: 0,
    resume() {
      resumed++;
    },
    suspend() {},
    createOscillator() {
      oscillators++;
      throw Error('stale tone');
    },
  };
  const sound = new Sound(() => ac);
  sound.unlock();
  sound.setSuspended(true);
  sound.unlock();
  const game = createSession({ playTone: sound.play, audio: sound.bank });
  game.init(true);
  game.state.s.b.fill(2);
  game.start(0, [0, 1]);
  game.tick(480);
  assert.equal(resumed, 1);
  assert.equal(oscillators, 0);
  sound.setSuspended(false);
  game.tick(0);
  assert.equal(oscillators, 0);
  assert.equal(resumed, 2);
});
