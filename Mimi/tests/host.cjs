// Contract tests for the real host/game modules with deterministic Cocos and wx adapters.
const assert = require('node:assert/strict');
const { buildSync, build } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function buildOptions(plugins) {
  return {
    stdin: {
      contents:
        'export * from "./assets/scripts/FourPaws"; export * from "./assets/scripts/Perf"; export * from "./assets/scripts/Sound";',
      resolveDir: root,
    },
    tsconfig: path.join(root, 'tsconfig.check.json'),
    bundle: true,
    external: ['cc'],
    write: false,
    platform: 'node',
    format: 'cjs',
    ...(plugins ? { plugins } : {}),
  };
}
const code = buildSync(buildOptions()).outputFiles[0].text;
// Same source tree, but with the build-time release variant of BuildVariant.ts
// and Diagnostics.ts, as tools/build-wechat.cjs --release materializes it.
let releaseCode;
async function buildReleaseCode() {
  const result = await build(
    buildOptions([
      {
        name: 'mimi-release-variant',
        setup(build) {
          build.onLoad({ filter: /[\\/]assets[\\/]scripts[\\/](?:BuildVariant|Diagnostics)\.ts$/ }, (args) => ({
            contents: fs.readFileSync(
              path.join(root, 'tools', 'variants', 'release', path.basename(args.path)),
              'utf8'
            ),
            loader: 'ts',
            resolveDir: path.dirname(args.path),
          }));
        },
      },
    ])
  );
  return result.outputFiles[0].text;
}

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
function fixture(env, variant = 'dev') {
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
  const source = variant === 'release' ? releaseCode : code;
  new Function('module', 'exports', 'require', 'wx', source)(mod, mod.exports, () => cc, wx);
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
const { test, before } = require('node:test');
before(async () => {
  releaseCode = await buildReleaseCode();
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Physical touches at the simulator's 390x844 window (3x pixels). Page points
// are 390x844 design units; the host fixture has no safe insets/capsule, so the
// launch and home pages map 1:1 to the screen (x0=0, u=1).
const LAUNCH_START = [195, 617.5]; // visible wooden plate = buttonHit centre
const LAUNCH_RATING = [35.332, 84]; // 8+ badge centre
const LAUNCH_FISH = [195, 331]; // decorative fish (inert)
const LAUNCH_BLANK = [372, 420]; // empty background (inert)
const LAUNCH_PANEL_LOW = [195, 645]; // modal panel below the close button
const HOME_START = [195, 625];
const HOME_SETTINGS = [358.5, 80.5];
const PAUSE_HOME_RAW = [260, 567]; // 520x1024 pause card home exit
function touch(host, type, point, id = 1) {
  const [x, y] = point;
  host.onTouch({ type, getID: () => id, getLocation: () => ({ x: x * 3, y: (844 - y) * 3 }) });
}
const press = (host, point, id = 1) => touch(host, 'start', point, id);
const move = (host, point, id = 1) => touch(host, 'move', point, id);
const release = (host, point, id = 1) => touch(host, 'end', point, id);
const cancel = (host, point, id = 1) => touch(host, 'cancel', point, id);
function enterHome(host, id = 1) {
  press(host, LAUNCH_START, id);
  release(host, LAUNCH_START, id);
}
function homeStart(host, id = 1) {
  press(host, HOME_START, id);
  release(host, HOME_START, id);
}
const launchState = (host) => host.game.inspect().launch;

test('release waits for attacks and foreground, updates only on confirmation', async () => {
  const { host, calls, step } = fixture('release');
  await host.start();
  const g = host.game;
  assert.equal(g.mode(), 'launch');
  assert(!g.inspect && !g.debug && !g.key);
  enterHome(host);
  assert.equal(g.mode(), 'home');
  g.startRun();
  assert.equal(g.mode(), 'battle');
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
    enterHome(host);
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
  enterHome(host);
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
  enterHome(host);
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
  enterHome(host);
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

test('dev variant exposes diagnostics in develop and keeps the command bridge', async () => {
  const { host, calls, step, wx } = fixture('develop');
  await host.start();
  assert.equal(host.diag.enabled, true);
  assert.equal(typeof wx.__MIMI__, 'object', 'dev build installs __MIMI__');
  assert.equal(typeof wx.__MIMI_BOOT__, 'object', 'dev build publishes boot diagnostics');
  assert.ok(calls.storage.has('mimi.diag'), 'dev build writes mimi.diag');
  const id = 'cmd-dev-bridge';
  calls.storage.set('mimi.cmd', { id, action: 'snapshot' });
  step(2);
  assert.equal(calls.storage.get('mimi.cmdResult')?.id, id, 'dev build polls mimi.cmd');
  host.onDestroy();
  assert.equal(typeof wx.__MIMI__, 'undefined', 'destroy removes the dev alias');
});

test('build-time release variant hides all diagnostics even in develop', async () => {
  const { host, calls, step, wx } = fixture('develop', 'release');
  calls.storage.set('mimi.cmd', { id: 'cmd-stale-release', action: 'snapshot' });
  await host.start();
  const game = host.game;
  assert.equal(host.diag.enabled, false);
  assert.equal(game.inspect, undefined);
  assert.equal(game.debug, undefined);
  assert.equal(game.key, undefined);
  assert.equal(game.currentAttack, undefined);
  assert.equal(typeof wx.__MIMI__, 'undefined');
  assert.equal(typeof wx.__MIMI_DIAG__, 'undefined');
  assert.equal(typeof wx.__MIMI_BOOT__, 'undefined');
  assert.equal(typeof globalThis.__MIMI__, 'undefined');
  assert.equal(calls.storage.has('mimi.diag'), false);
  assert.equal(calls.storage.has('mimi.errors'), false);
  assert.equal(calls.storage.has('mimi.trace'), false);
  step(30);
  assert.equal(calls.storage.has('mimi.cmdResult'), false, 'release build never polls mimi.cmd');
  // Player flow still works, including a home entry and battle start.
  enterHome(host);
  assert.equal(game.mode(), 'home');
  game.startRun();
  assert.equal(game.mode(), 'battle');
  game.clickAt(315, 568);
  step(20);
  assert.equal(calls.storage.has('mimi.diag'), false);
  assert.equal(calls.storage.has('mimi.cmdResult'), false);
  host.onDestroy();
});

test('Cocos native board stays hidden while the mainline level board is drawn on canvas', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game, cats } = host;
  // Cold start is the standalone launch page; the real start touch opens home.
  assert.equal(game.inspect().mode, 'launch');
  assert.equal(game.inspect().s, undefined);
  assert(!!cats.root.active === false);
  enterHome(host);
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

test('native BattleHUD hides under the 10+ ultimate and returns after it', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game } = host;
  enterHome(host);
  game.startRun();
  step();
  // The Node host has no prefab runtime; attach the minimal native battle
  // nodes so syncNativeViews runs its real visibility branch.
  host.nativeReady = true;
  host.spriteComp = { enabled: false };
  host.battleRoot = { active: true };
  let syncs = 0;
  host.battleHud = {
    sync() {
      syncs++;
    },
  };
  step();
  assert.equal(host.battleRoot.active, true, 'HUD is visible during ordinary play');
  assert.ok(syncs > 0, 'HUD syncs during ordinary play');

  // Put a 10+ group on the level board and start the real k=4 attack.
  const board = Array.from({ length: 81 }, (_, i) => 1 + (i % 3));
  for (let i = 0; i < 10; i++) board[i] = 0;
  game.inspect().s.b = board;
  game.debug.start(0);
  assert.equal(game.inspect().attack?.k, 4, '10+ group starts the full-screen ultimate');
  assert.equal(game.uiState().ultimate, true, 'uiState exposes the ultimate cover');
  step();
  assert.equal(host.battleRoot.active, false, 'native HUD yields to the full-screen ultimate');
  const hiddenSyncs = syncs;
  step(2);
  assert.equal(syncs, hiddenSyncs, 'hidden HUD stops syncing');
  assert.equal(game.uiState().ultimate, true, 'ultimate still covers after the first frames');

  let guard = 0;
  while (game.inspect().attack && guard++ < 300) step();
  assert.equal(game.inspect().attack, null, 'ultimate ends');
  step();
  assert.equal(game.uiState().ultimate, false);
  assert.equal(host.battleRoot.active, true, 'native HUD returns after the ultimate');
  assert.ok(syncs > hiddenSyncs, 'HUD resumes syncing after the ultimate');
  host.onDestroy();
});

test('Cocos physical touch coordinates hit the level tools and board, including a cancelled slide', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game } = host;
  enterHome(host);
  game.startRun();
  step();
  const g = game.inspect().layout;
  const send = (type, x, y, id = 1) => touch(host, type, [x, y], id);
  const cellCss = (i) => [
    10 + ((i % 9) + 0.5) * (370 / 9),
    329 + (Math.floor(i / 9) + 0.5) * (370 / 9),
  ];
  const button = (x, y) => {
    send('start', x, y);
    send('end', x, y);
    step();
  };
  const board = game.inspect().s.b;
  const catsHit = board.map((v, i) => (v >= 0 ? i : -1)).filter((i) => i >= 0);
  assert.equal(g.maple, true);
  button(148.1, 771.5);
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
  button(31.5, 87);
  assert.equal(game.isPaused(), true);
  button(31.5, 87);
  assert.equal(game.isPaused(), false);
  host.onDestroy();
});

test('courtyard home opens first and pause makes a small return trip', async () => {
  const { host, step } = fixture('develop');
  await host.start();
  const { game, cats } = host;
  assert.equal(game.inspect().mode, 'launch');
  assert(!!cats.root.active === false);
  enterHome(host);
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

// ---------------------------------------------------------------------------
// Standalone launch page on the real FourPaws host: real touches on the 390x844
// window drive Press/aim/release/cancel (no pointer-id auto-skip), silence and
// modal exclusivity are observed through the Sound/AudioBank spies, and the
// debug/command bridges cannot bypass the first screen.
// ---------------------------------------------------------------------------
function audioSpy(host) {
  const audio = host.audio;
  const scenes = [];
  const cues = [];
  const scene = audio.bank.scene.bind(audio.bank);
  const cue = audio.bank.cue.bind(audio.bank);
  audio.bank.scene = (track) => {
    scenes.push(track);
    return scene(track);
  };
  audio.bank.cue = (id, volume, from, to) => {
    cues.push(id);
    return cue(id, volume, from, to);
  };
  return { audio, scenes, cues };
}

test('launch first: real single-touch press/release enters home only and stays silent', async () => {
  const { host, calls, step } = fixture('develop');
  calls.storage.set('mimi.levels', { unlocked: 20, current: 4, completed: false });
  calls.storage.set('mimi.sound', false);
  const { audio, scenes, cues } = audioSpy(host);
  await host.start();
  const { game } = host;
  const snapshot = () => launchState(host);
  let s = game.inspect();
  assert.equal(s.mode, 'launch');
  assert.equal(s.sound, false, 'stored mute is honoured on the launch page');
  assert.deepEqual(s.levelProgress, { unlocked: 20, current: 4, completed: false });
  assert.equal(s.launch.copyApproved, false, '8+ explanation wording is still pending approval');
  assert.equal(s.launch.pressed, false);
  assert.equal(s.launch.modal, false);
  assert.equal(s.launch.closePressed, false);
  assert.equal(s.launch.started, false);
  assert.equal(s.launch.pointer, null);
  assert.equal(typeof s.launch.now, 'number');
  assert(s.launchLayout && s.launchLayout.buttonHit && s.homeLayout, 'launch/home layouts exposed');
  for (const field of ['now', 's', 'attack', 'active', 'won', 'victory', 'options', 'level', 'paused'])
    assert.equal(s[field], undefined, 'launch inspect must not expose battle field ' + field);
  // Nothing has started audio or battle while the launch page is up.
  assert.deepEqual(scenes, [], 'no audio.scene during launch');
  assert.deepEqual(cues, [], 'no cue during launch');
  assert.equal(audio.bank.track, undefined);
  assert.equal(audio.state().plays, 0);
  assert.equal(audio.state().created, false);
  assert.equal(audio.state().last, '');
  assert.equal(game.launchSnapshot().started, false);

  // Press on the wooden plate: pressed mirror, launch clock advances, battle stays frozen.
  press(host, LAUNCH_START, 7);
  step(6);
  s = game.inspect();
  assert.equal(s.mode, 'launch');
  assert.equal(s.launch.pressed, true);
  assert.equal(s.launch.pointer, 7);
  assert.equal(s.launch.started, false);
  assert(s.launch.now >= 90, 'launch clock ticks while pressed: ' + s.launch.now);
  assert.equal(s.s, undefined);
  assert.equal(s.attack, undefined);
  assert.equal(audio.bank.track, undefined);
  assert.deepEqual(scenes, []);

  // Sliding off the plate restores the normal look; releasing outside is ignored.
  move(host, LAUNCH_FISH, 7);
  assert.equal(snapshot().pressed, false);
  assert.equal(snapshot().pointer, 7);
  release(host, LAUNCH_FISH, 7);
  s = game.inspect();
  assert.equal(s.mode, 'launch');
  assert.equal(s.launch.pressed, false);
  assert.equal(s.launch.pointer, null);
  assert.equal(s.launch.started, false);
  assert.equal(audio.bank.track, undefined);

  // Cancel restores the pressed state and a later release cannot start.
  press(host, LAUNCH_START, 8);
  assert.equal(snapshot().pressed, true);
  cancel(host, LAUNCH_START, 8);
  assert.equal(snapshot().pressed, false);
  assert.equal(snapshot().pointer, null);
  release(host, LAUNCH_START, 8);
  assert.equal(game.inspect().mode, 'launch');
  assert.deepEqual(scenes, []);

  // Blank, fish, title and advice are inert.
  for (const [point, label] of [
    [LAUNCH_BLANK, 'blank'],
    [LAUNCH_FISH, 'fish'],
    [[195, 150], 'title'],
    [[195, 781], 'advice'],
  ]) {
    press(host, point, 9);
    release(host, point, 9);
    assert.equal(game.inspect().mode, 'launch', label + ' must not start');
    assert.equal(snapshot().pressed, false, label + ' must not press the plate');
  }
  assert.deepEqual(scenes, [], 'inert touches never start music');
  assert.deepEqual(cues, []);

  // 8+ opens on a real tap, owns every touch, closes via close/dim, never starts.
  press(host, LAUNCH_RATING, 10);
  release(host, LAUNCH_RATING, 10);
  assert.equal(snapshot().modal, true);
  assert.equal(game.inspect().mode, 'launch');
  assert.deepEqual(scenes, []);
  // The modal close button sits over the start plate's former area: pressing
  // there starts the modal close press, dragging off cancels it, and releasing
  // on the panel keeps the modal open.
  press(host, LAUNCH_START, 11);
  assert.equal(snapshot().closePressed, true, 'plate centre is the modal close button');
  move(host, LAUNCH_PANEL_LOW, 11);
  assert.equal(snapshot().closePressed, false, 'dragging off restores the close button');
  release(host, LAUNCH_PANEL_LOW, 11);
  assert.equal(snapshot().modal, true, 'panel release keeps the modal open');
  assert.equal(game.inspect().mode, 'launch');
  press(host, LAUNCH_PANEL_LOW, 12);
  release(host, LAUNCH_PANEL_LOW, 12);
  assert.equal(snapshot().modal, true, 'panel tap keeps the modal open');
  assert.equal(game.inspect().mode, 'launch');
  press(host, LAUNCH_BLANK, 13);
  release(host, LAUNCH_BLANK, 13);
  assert.equal(snapshot().modal, false, 'dim tap closes the modal');
  assert.equal(game.inspect().mode, 'launch');
  // Reopen and close through the real close button geometry.
  press(host, LAUNCH_RATING, 14);
  release(host, LAUNCH_RATING, 14);
  assert.equal(snapshot().modal, true);
  const close = s.launchLayout.modal.close;
  const closeCenter = [close.x + close.w / 2, close.y + close.h / 2];
  press(host, closeCenter, 15);
  assert.equal(snapshot().closePressed, true);
  release(host, closeCenter, 15);
  assert.equal(snapshot().modal, false);
  assert.equal(game.inspect().mode, 'launch');
  assert.deepEqual(scenes, [], '8+ interaction must not start music');
  assert.deepEqual(cues, []);
  assert.equal(audio.state().created, false, 'touching 8+/blank never creates AudioContext in the host fixture');

  // A real press+release on the plate enters home only.
  press(host, LAUNCH_START, 16);
  release(host, LAUNCH_START, 16);
  const home = game.inspect();
  assert.equal(home.mode, 'home');
  assert.equal(home.launch, null);
  assert.equal(game.launchSnapshot(), null, 'launch snapshot clears after entering home');
  assert.equal(home.home.selector, false);
  assert.equal(home.home.toast, null);
  assert.deepEqual(home.levelProgress, { unlocked: 20, current: 4, completed: false });
  assert.equal(audio.bank.track, 'home');
  assert.deepEqual(scenes, ['home'], 'entering home starts the home scene once');
  assert.deepEqual(cues, [], 'first entry into home plays no close cue');
  assert.equal(audio.state().muted, true, 'stored mute still applies at home');
  assert.deepEqual(game.inspect().levelProgress, { unlocked: 20, current: 4, completed: false });

  // The 320ms guard swallows the overlapping second tap; waiting lets it start
  // the saved current level (4) with no audio scene replay.
  homeStart(host, 17);
  homeStart(host, 18);
  assert.equal(game.inspect().mode, 'home', 'guard swallows the immediate second tap');
  assert.equal(audio.bank.track, 'home');
  await sleep(360);
  homeStart(host, 19);
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(game.inspect().level.index, 3, 'battle starts from the saved current level');
  assert.equal(game.inspect().sound, false, 'mute survives launch -> home -> battle');
  assert.equal(audio.bank.track, 'rush', 'level 4 (damage goal) starts the rush scene');
  assert.deepEqual(scenes, ['home', 'rush']);
  assert.deepEqual(cues, ['start'], 'home start keeps its start cue; launch itself played nothing');
  host.onDestroy();
});

test('launch rejects debug/progress bypasses and blocks the command bridge', async () => {
  const { host, calls, step } = fixture('develop');
  calls.storage.set('mimi.levels', { unlocked: 20, current: 4, completed: false });
  calls.storage.set('mimi.sound', false);
  const { audio, scenes } = audioSpy(host);
  await host.start();
  const { game } = host;
  const saved = { unlocked: 20, current: 4, completed: false };
  const savedBefore = JSON.stringify(calls.storage.get('mimi.levels'));
  // Every debug/test entry point is ignored while launch is the first screen.
  game.startRun();
  game.init();
  game.init(true);
  game.showHome();
  game.resetProgress();
  game.debug?.start(0);
  game.debug?.preview(0);
  game.debug?.setActive(1);
  game.key('p');
  game.key(' ');
  game.action('pause');
  game.action('mute');
  game.action('tool', 1);
  game.homeAction('start');
  game.homeAction('selector');
  game.toggleSound();
  game.togglePause();
  game.chooseTool(0);
  step(10);
  let s = game.inspect();
  assert.equal(s.mode, 'launch');
  assert.equal(s.launch.started, false);
  assert.equal(s.launch.modal, false);
  assert.equal(s.s, undefined);
  assert.equal(s.paused, undefined);
  assert.equal(s.sound, false);
  assert.equal(s.now, undefined, 'battle clock never advanced during launch');
  assert.equal(calls.storage.get('mimi.levels') && JSON.stringify(calls.storage.get('mimi.levels')), savedBefore);
  assert.deepEqual(s.levelProgress, saved);
  assert.equal(audio.bank.track, undefined);
  assert.deepEqual(scenes, []);
  // Launch action helpers only drive the modal/cancel state machine.
  game.action('rating');
  assert.equal(game.inspect().launch.modal, true);
  game.action('closeRating');
  assert.equal(game.inspect().launch.modal, false);
  game.action('cancel');
  game.action('start');
  assert.equal(game.inspect().mode, 'launch');
  assert.equal(game.inspect().launch.pressed, false);
  assert.equal(game.inspect().launch.modal, false);

  // DevTools command bridge: debug/init commands are refused during launch.
  const command = (action, extra = {}) => {
    const id = 'cmd-' + action + '-' + Math.random().toString(36).slice(2);
    host.diag.cmdAt = 0;
    calls.storage.set('mimi.cmd', { id, action, ...extra });
    step(2);
    const result = calls.storage.get('mimi.cmdResult');
    assert(result && result.id === id, 'command result id for ' + action);
    return result;
  };
  for (const [action, extra] of [
    ['init', { free: true }],
    ['start', { i: 0 }],
    ['preview', { k: 0 }],
    ['setActive', { cat: 0 }],
    ['key', { code: 'p' }],
  ]) {
    assert.equal(command(action, extra).result, 'blocked:launch', action + ' must be blocked during launch');
  }
  step(2);
  assert.equal(game.inspect().mode, 'launch');
  assert.equal(game.inspect().s, undefined);
  // resetProgress is accepted by the bridge but ignored by App during launch:
  // the launch page and the existing save both stay untouched.
  assert.equal(command('resetProgress').result, 'ok');
  step(2);
  assert.equal(game.inspect().mode, 'launch');
  assert.equal(JSON.stringify(calls.storage.get('mimi.levels')), savedBefore);
  assert.deepEqual(game.inspect().levelProgress, saved);
  assert.deepEqual(scenes, []);

  // After the real start touch the same bridge/debug helpers behave as before.
  enterHome(host);
  assert.equal(game.inspect().mode, 'home');
  assert.deepEqual(scenes, ['home']);
  step(2);
  assert.equal(command('init', { free: true }).result, 'ok');
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(command('resetProgress').result, 'ok');
  step(2);
  assert.equal(game.inspect().mode, 'home');
  assert.deepEqual(calls.storage.get('mimi.levels'), { unlocked: 1, current: 1, completed: false });
  assert.equal(audio.bank.track, 'home');
  host.onDestroy();
});

test('launch modal and press survive background/resize without resetting the page', async () => {
  const { host, calls, step } = fixture('develop');
  await host.start();
  const { game } = host;
  const snapshot = () => launchState(host);
  // Backgrounding cancels a held press but never resets the launch page; the
  // release that arrives afterwards cannot start the game.
  press(host, LAUNCH_START, 3);
  step(3);
  assert.equal(snapshot().pressed, true);
  const before = snapshot().now;
  calls.hide();
  assert.equal(snapshot().pressed, false);
  assert.equal(snapshot().pointer, null);
  assert.equal(game.inspect().mode, 'launch');
  calls.show();
  step(4);
  assert.equal(game.inspect().mode, 'launch');
  assert(snapshot().now > before, 'launch page kept running after returning to foreground');
  release(host, LAUNCH_START, 3);
  assert.equal(game.inspect().mode, 'launch', 'release after backgrounding cannot start');

  // An open 8+ modal survives background/foreground and resize; a held close
  // press is cancelled by both, so the later release cannot close it.
  press(host, LAUNCH_RATING, 4);
  release(host, LAUNCH_RATING, 4);
  assert.equal(snapshot().modal, true);
  const close = game.inspect().launchLayout.modal.close;
  const closeCenter = [close.x + close.w / 2, close.y + close.h / 2];
  press(host, closeCenter, 5);
  assert.equal(snapshot().closePressed, true);
  calls.hide();
  assert.equal(snapshot().closePressed, false);
  assert.equal(snapshot().modal, true, 'modal survives hide');
  calls.show();
  assert.equal(snapshot().modal, true, 'modal survives show + relayout');
  assert.equal(game.inspect().mode, 'launch');
  release(host, closeCenter, 5);
  assert.equal(snapshot().modal, true, 'a release after backgrounding does not close the modal');
  press(host, closeCenter, 6);
  assert.equal(snapshot().closePressed, true);
  calls.resize();
  assert.equal(snapshot().closePressed, false);
  assert.equal(snapshot().pointer, null);
  assert.equal(snapshot().modal, true, 'modal survives resize');
  release(host, closeCenter, 6);
  assert.equal(snapshot().modal, true, 'a release after resize does not close the modal');
  // The real close button still works after the lifecycle churn.
  press(host, closeCenter, 7);
  release(host, closeCenter, 7);
  assert.equal(snapshot().modal, false);
  assert.equal(game.inspect().mode, 'launch');

  // Resize while the start plate is held cancels the press; the release cannot
  // start, but the next full tap still enters home.
  press(host, LAUNCH_START, 8);
  assert.equal(snapshot().pressed, true);
  calls.resize();
  assert.equal(snapshot().pressed, false);
  assert.equal(snapshot().pointer, null);
  release(host, LAUNCH_START, 8);
  assert.equal(game.inspect().mode, 'launch');
  press(host, LAUNCH_START, 9);
  release(host, LAUNCH_START, 9);
  assert.equal(game.inspect().mode, 'home');
  host.onDestroy();
});

test('launch multi-touch and double-tap enter home once; guard expires after 320ms', async () => {
  const { host, calls, step } = fixture('develop');
  calls.storage.set('mimi.levels', { unlocked: 20, current: 4, completed: false });
  await host.start();
  const { game, audio } = host;
  // Two fingers on the plate: only the first pointer owns the press; the second
  // finger's release is ignored and the first release starts the game once.
  press(host, LAUNCH_START, 21);
  press(host, LAUNCH_START, 22);
  let s = launchState(host);
  assert.equal(s.pressed, true);
  assert.equal(s.pointer, 21, 'second pointer is ignored while the first is down');
  release(host, LAUNCH_START, 22);
  s = launchState(host);
  assert.equal(s.pressed, true, 'a foreign pointer release does not lift the press');
  assert.equal(s.pointer, 21);
  assert.equal(game.inspect().mode, 'launch');
  release(host, LAUNCH_START, 21);
  assert.equal(game.inspect().mode, 'home');
  assert.equal(audio.bank.track, 'home');
  assert.equal(game.launchSnapshot(), null);
  // Double tap: the overlapping second tap lands on the home start button right
  // after the transition and is swallowed by the 320ms shield.
  homeStart(host, 23);
  homeStart(host, 24);
  game.clickAt(260, 758.2938388625593); // raw 520x1024 home start (195,625)
  game.action('start');
  assert.equal(game.inspect().mode, 'home', '320ms guard swallows the overlapping second tap');
  assert.equal(audio.bank.track, 'home');
  assert.equal(game.inspect().s, undefined, 'guard also prevents any battle state');
  await sleep(340);
  homeStart(host, 25);
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(game.inspect().level.index, 3);
  assert.equal(audio.bank.track, 'rush', 'level 4 (damage goal) starts the rush scene');
  host.onDestroy();
});

test('pause and victory returns go to home and never back to launch', async () => {
  const { host, calls, step } = fixture('develop');
  calls.storage.set('mimi.levels', { unlocked: 20, current: 4, completed: false });
  const { audio, scenes, cues } = audioSpy(host);
  await host.start();
  const { game } = host;
  enterHome(host);
  await sleep(360);
  homeStart(host, 30);
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(game.inspect().s.round, 4);
  step(2);
  // The pause card's small home exit (maple page 195,462 = raw 260,~560.5)
  // returns to the courtyard, never to launch.
  game.key(' ');
  step(2);
  assert.equal(game.isPaused(), true);
  touch(host, 'start', [195, 462], 31);
  touch(host, 'end', [195, 462], 31);
  assert.equal(game.inspect().mode, 'home');
  assert.equal(game.launchSnapshot(), null);
  assert.equal(audio.bank.track, 'home');
  assert.deepEqual(scenes, ['home', 'rush', 'home'], 'home -> battle -> home scene flow');
  assert.deepEqual(cues, ['start', 'pause', 'close'], 'pause exit keeps the original close cue');
  await sleep(360);
  // Back into battle, win quickly through the debug helper, then press 返回.
  homeStart(host, 32);
  assert.equal(game.inspect().mode, 'battle');
  step(2);
  const st = game.inspect();
  st.s.hp = 1;
  game.debug.start(st.options[0].i);
  for (let n = 0; n < 200 && !game.inspect().won; n++) {
    game.tick(50);
    game.render();
  }
  assert.equal(game.inspect().won, true);
  game.tick(1000);
  const victory = game.inspect().victory;
  assert.equal(victory.ready, true);
  const b = victory.buttons.home;
  touch(host, 'start', [b.x + b.w / 2, b.y + b.h / 2], 33);
  touch(host, 'end', [b.x + b.w / 2, b.y + b.h / 2], 33);
  assert.equal(game.inspect().mode, 'home');
  assert.equal(game.launchSnapshot(), null);
  assert.equal(game.inspect().launch, null);
  assert.equal(audio.bank.track, 'home');
  assert.equal(game.inspect().levelProgress.current, 5, 'victory still saves progress through home');
  await sleep(360);
  // A fresh battle from home starts in battle, never launch.
  homeStart(host, 34);
  assert.equal(game.inspect().mode, 'battle');
  assert.equal(game.inspect().s.round, 5);
  assert.deepEqual(scenes, ['home', 'rush', 'home', 'rush', 'home', 'rush'], 'all returns replay the home scene');
  assert.equal(cues[0], 'start', 'the first cue is the real home start, never a launch close');
  assert.equal(cues.filter((id) => id === 'close').length, 2, 'close only on pause/victory returns, never on launch');
  assert.equal(cues.includes('muteoff'), false);
  host.onDestroy();
});
