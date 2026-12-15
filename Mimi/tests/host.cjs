// Contract tests for the real host/game modules with deterministic Cocos and wx adapters.
const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const code = buildSync({
  stdin: {
    contents:
      'export * from "./assets/scripts/FourPaws"; export * from "./assets/scripts/Perf"; export * from "./assets/scripts/Sound";',
    resolveDir: process.cwd(),
  },
  tsconfig: 'tsconfig.check.json',
  bundle: true,
  external: ['cc'],
  write: false,
  platform: 'node',
  format: 'cjs',
}).outputFiles[0].text;

class StubNode {
  static EventType = { TOUCH_START: 'start', TOUCH_END: 'end', TOUCH_CANCEL: 'cancel', TOUCH_MOVE: 'move' };
  addChild() {}
  addComponent(C) {
    return new C();
  }
  on() {}
  off() {}
  emit() {}
  destroy() {}
  setPosition() {}
  setScale() {}
  setContentSize() {}
}
class Sprite {
  static SizeMode = {};
}
function fixture(env) {
  const calls = { reads: 0, uploads: 0, draws: 0, prompts: [], applied: 0, storage: new Map() };
  const wx = {
    getAccountInfoSync() {
      calls.reads++;
      return { miniProgram: { envVersion: env } };
    },
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844 }),
    getStorageSync: (key) => calls.storage.get(key),
    setStorageSync: (k, v) => calls.storage.set(k, v),
    getUpdateManager: () => ({
      onUpdateReady: (fn) => (calls.ready = fn),
      applyUpdate: () => calls.applied++,
    }),
    showModal: (args) => calls.prompts.push(args),
    onNeedPrivacyAuthorization: (f) => (calls.privacy = f),
    onHide: (fn) => (calls.hide = fn),
    onShow: (fn) => (calls.show = fn),
    onWindowResize: (fn) => (calls.resize = fn),
    createCanvas: () => ({
      getContext: () =>
        new Proxy(
          { globalAlpha: 1, drawImage: () => calls.draws++ },
          { get: (obj, p) => obj[p] ?? (() => ({ addColorStop() {} })) }
        ),
    }),
  };
  const cc = {
    _decorator: { ccclass: () => (t) => t },
    Component: class {
      node = new StubNode();
    },
    Color: class {},
    Rect: class {},
    Node: StubNode,
    Label: class {},
    Sprite,
    SpriteFrame: StubNode,
    UITransform: StubNode,
    Texture2D: class extends StubNode {
      reset() {}
      uploadData() {
        calls.uploads++;
      }
    },
    screen: { windowSize: { width: 1170, height: 2532 } },
    view: { setDesignResolutionSize() {} },
    ResolutionPolicy: {},
    assetManager: {
      loadBundle: (s, o, cb) =>
        cb(null, {
          load: (k, t, fn) => fn(null, { data: { width: 1536, height: 1024 }, addRef() {}, decRef() {} }),
        }),
    },
  };
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', 'wx', code)(mod, mod.exports, () => cc, wx);
  const host = new mod.exports.FourPaws();
  return {
    host,
    wx,
    calls,
    ...mod.exports,
    step(n = 1) {
      for (let j = 0; j < n; j++) host.update(1 / 60);
    },
  };
}
const test = require('node:test');
test('release waits for attacks and foreground, updates only on confirmation', async () => {
  const { host, calls, step } = fixture('release');
  await host.start();
  const g = host.game;
  assert(!g.inspect && !g.debug && !g.key);
  g.startRun();
  g.clickAt(315, 568);
  calls.ready();
  assert.equal(calls.prompts.length, 0);
  step(12);
  calls.hide();
  step(100);
  assert.equal(calls.prompts.length, 0);
  calls.show();
  step(155);
  assert.equal(calls.prompts.length, 1);
  calls.prompts[0].success({ confirm: false });
  assert.equal(calls.applied, 0);
  calls.hide();
  calls.ready();
  assert.equal(calls.prompts.length, 1);
  calls.show();
  step();
  calls.prompts[1].success({ confirm: true });
  assert.equal(calls.applied, 1);
  assert(!calls.storage.has('mimi.diag'));
  host.onDestroy();
});
test('missing and throwing dialogs never infer consent or restart', async () => {
  for (const show of [
    undefined,
    () => {
      throw Error('modal unavailable');
    },
  ]) {
    const { host, calls, wx } = fixture('release');
    await host.start();
    wx.showModal = show;
    calls.ready();
    assert.equal(calls.applied, 0);
    if (calls.privacy) {
      let event;
      calls.privacy((r) => (event = r.event));
      assert.equal(event, 'disagree');
    }
    assert(!calls.storage.has('mimi.errors'));
    host.onDestroy();
  }
});
test('pause uploads once, foreground/resize repaint, idle remains animated', async () => {
  const { host, calls, step } = fixture('release');
  await host.start();
  host.game.startRun();
  step();
  const reads = calls.reads;
  host.game.clickAt(46, 85);
  const before = calls.uploads;
  step();
  assert.equal(calls.uploads, before + 1);
  const draws = calls.draws;
  step(60);
  assert.equal(calls.uploads, before + 1);
  assert.equal(calls.draws, draws);
  assert.equal(calls.reads, reads);
  calls.resize();
  step(3);
  assert.equal(calls.uploads, before + 2);
  calls.hide();
  step();
  calls.show();
  step(3);
  assert.equal(calls.uploads, before + 3);
  host.game.clickAt(260, 500);
  step(20);
  assert.equal(calls.uploads, before + 23);
  host.onDestroy();
});
test('mute disconnects already scheduled audio and does not replay it', async () => {
  const { host, wx } = fixture('release');
  const nodes = [];
  const param = { exponentialRampToValueAtTime() {}, setValueAtTime() {} };
  wx.createWebAudioContext = () => ({
    currentTime: 0,
    createOscillator: () => ({ frequency: param, start() {}, stop() {}, connect() {} }),
    createGain: () => {
      const n = {
        gain: param,
        connect() {},
        disconnect() {
          this.disconnected = true;
        },
      };
      nodes.push(n);
      return n;
    },
  });
  await host.start();
  host.game.startRun();
  host.audio.unlock();
  host.game.clickAt(315, 568);
  assert(nodes.length > 1);
  host.game.clickAt(116, 85);
  assert(nodes.some((n) => n.disconnected));
  host.game.clickAt(116, 85);
  assert(nodes.some((n) => n.disconnected));
  host.onDestroy();
});

test('pause during combat defers the release prompt until the user is back on the board', async () => {
  const { host, calls, step } = fixture('release');
  await host.start();
  host.game.startRun();
  host.game.clickAt(315, 568);
  calls.ready();
  step(45);
  assert.equal(calls.prompts.length, 0);

  host.game.clickAt(46, 85);
  step(60);
  assert.equal(calls.prompts.length, 0);
  host.game.clickAt(250, 500);
  step(165);
  assert.equal(calls.prompts.length, 1);
  host.onDestroy();
});
test('failed and cancelled privacy dialogs deny, explicit confirmation agrees', async () => {
  const { host, calls } = fixture('release');
  await host.start();
  for (const [handle, expected] of [
    [(dialog) => dialog.fail(), 'disagree'],
    [(dialog) => dialog.success({ confirm: false }), 'disagree'],
    [(dialog) => dialog.success({ confirm: true }), 'agree'],
  ]) {
    const events = [];
    calls.privacy((result) => events.push(result.event));
    handle(calls.prompts.pop());
    assert.deepEqual(events, [expected]);
  }
  host.onDestroy();
});
test('an unknown environment fails closed and ignores stale debug commands', async () => {
  const { host, calls, step } = fixture('unknown');
  await host.start();
  calls.storage.set('mimi.cmd', { action: 'setSound', on: false, id: 'stale' });
  step(3);
  assert.equal(host.game.inspect, undefined);
  assert.equal(host.game.currentAttack, undefined);
  assert(!calls.storage.has('mimi.diag'));
  assert(!calls.storage.has('mimi.sound'));
  assert(!calls.storage.has('mimi.cmdResult'));
  host.onDestroy();
});

test('Cocos native board stays hidden while the mainline level board is drawn on canvas', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game, cats } = host;
  assert.equal(game.inspect().mode, 'home');
  assert.equal(cats.root.active, false);
  game.startRun();
  step();
  assert.equal(game.inspect().mode, 'battle');
  assert(cats.cells.length === 81, '81 native cells remain allocated');
  // The continuous level campaign draws its special pieces and readable faces
  // through LevelView on the composited canvas; native cells stay hidden.
  assert.equal(cats.root.active, false);
  game.clickAt(game.debug.cx(32), game.debug.cy(32));
  step();
  assert(game.inspect().attack, 'touch starts a level attack');
  assert.equal(cats.root.active, false);
  step(165);
  assert.equal(cats.root.active, false);
  game.key('p');
  step(200);
  assert.equal(cats.root.active, false);
  host.onDestroy();
});

test('Cocos physical touch coordinates hit the level tools and board, including a cancelled slide', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game } = host;
  game.startRun();
  step();
  const g = game.inspect().layout;
  const send = (type, x, y) => host.onTouch({ type, getLocation: () => ({ x: x * 3, y: (844 - y) * 3 }) });
  const cellCss = (i) => {
    const rawX = game.debug.cx(i),
      rawY = game.debug.cy(i);
    return [(rawX * 390) / 520, (rawY * 844) / 1024];
  };
  const button = (x, y) => {
    send('start', x, y);
    send('end', x, y);
    step();
  };
  const board = game.inspect().s.b;
  const catsHit = board.map((v, i) => (v >= 0 ? i : -1)).filter((i) => i >= 0);
  button(g.x0 + 148 * g.u, (g.foot - 24) * g.u);
  assert.equal(game.inspect().tool, 1);
  const first = cellCss(catsHit[0]),
    second = cellCss(catsHit[catsHit.length - 1]);
  send('start', ...first);
  assert.equal(game.inspect().target, catsHit[0]);
  send('move', ...second);
  assert.equal(game.inspect().target, catsHit[catsHit.length - 1]);
  send('cancel', ...second);
  assert.equal(game.inspect().target, -1);
  assert.equal(game.inspect().stock[1], 3);
  button(...second);
  const group = game.inspect().attack.g;
  assert(group.length >= 1 && group.every((i) => board[i] >= 0), 'hammer clears only ordinary cats');
  assert.equal(game.inspect().stock[1], 2);
  step(20);
  assert.equal(game.inspect().s.moves, 14);
  button(g.x0 + 35 * g.u, (g.hud + 20) * g.u);
  assert.equal(game.isPaused(), true);
  button(g.x0 + 35 * g.u, (g.hud + 20) * g.u);
  assert.equal(game.isPaused(), false);
  host.onDestroy();
});

test('courtyard home opens first and pause makes a small return trip', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game, cats } = host;
  assert.equal(game.inspect().mode, 'home');
  assert.equal(cats.root.active, false);
  game.startRun();
  step();
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(cats.root.active, false);
  game.key(' ');
  step();
  assert.equal(game.isPaused(), true);
  game.press(260, 567);
  assert.equal(game.inspect().mode, 'home');
  assert.equal(game.isPaused(), false);
  assert.equal(cats.root.active, false);
  host.onDestroy();
});
