#!/usr/bin/env node
// Automated WeChat DevTools simulator regression for Mimi.
//
//   node tools/wechat-test.cjs
//   node tools/wechat-test.cjs --garden-only   (campaign, tools, victory, auto-next, pause/home)
//
// It uses the local `wechatide` CLI (already logged in) to open
// build/wechatgame, drives real canvas touches through the simulator, reads the
// in-game diagnostics written to local storage, captures screenshots and writes
// a report under ../outputs/Mimi/wechat-test/.
//
// Covered: 4 cats x 5 tiers (all 20 attacks), damage/hit sync, preview mode,
// normal board attack, idle-interruption, pause/resume, sound toggle/persist,
// layout/font/audio state, frame timings, error log.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const routes = require('../tests/level-routes.cjs');

const root = path.resolve(__dirname, '..');
const project = path.join(root, 'build', 'wechatgame');
const client = process.env.WECHATIDE_CLIENT || 'DeepSeek';
const outputs = path.join(root, '..', 'outputs', 'Mimi', 'wechat-test');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const screens = path.join(outputs, 'screens-' + stamp);
fs.mkdirSync(screens, { recursive: true });
const reportFile = path.join(outputs, 'report-' + stamp + '.json');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const lockFile = path.join(outputs, '.wechat-test.lock');

// Only one DevTools project window can be driven at a time. Two sessions
// launching this script together used to open the same project concurrently and
// corrupt each other's taps and reports; take an exclusive lock before any
// automation call and release it on every exit path.
async function acquireTestLock(timeout = 15 * 60 * 1000) {
  const started = Date.now();
  for (;;) {
    try {
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: Date.now() }));
      fs.closeSync(fd);
      const release = () => {
        try {
          const owner = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
          if (owner.pid === process.pid) fs.unlinkSync(lockFile);
        } catch {
          /* lock already gone */
        }
      };
      process.once('exit', release);
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
        process.once(signal, () => {
          release();
          process.exit(1);
        });
      return;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let owner = null;
      try {
        owner = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
      } catch {
        owner = null;
      }
      let alive = false;
      if (owner && owner.pid) {
        try {
          process.kill(owner.pid, 0);
          alive = true;
        } catch {
          alive = false;
        }
      }
      if (!alive) {
        try {
          fs.unlinkSync(lockFile);
        } catch {
          /* another waiter cleaned it */
        }
        continue;
      }
      if (Date.now() - started > timeout)
        throw new Error('another WeChat simulator test is still running (pid ' + owner.pid + ')');
      console.log('waiting for running WeChat simulator test (pid ' + owner.pid + ') ...');
      await sleep(2000);
    }
  }
}

const TIER_SIZES = [3, 5, 7, 9, 12];
const HITS = [
  [1, 1, 3, 2, 1],
  [1, 1, 3, 4, 1],
  [1, 1, 3, 4, 1],
  [1, 1, 3, 4, 1],
];
const NAMES = [
  ['肉垫直拳', '双爪撼地', '火轮三撞', '升龙坠击', '大橘压顶'],
  ['轻爪快拍', '破空重扑', '纸鱼三连', '月影分身', '星河神爪'],
  ['喵喵发球', '强力扣杀', '弹射三连', '闪电回旋', '超级世界波'],
  ['小熊出击', '熊熊飞扑', '玩偶连击', '梦境游行', '巨熊抱抱'],
];

function tool(name, args, timeout = 90000) {
  // Arguments travel through an environment variable and PowerShell splatting;
  // this avoids cmd.exe quoting issues with JS function sources and paths.
  const script =
    "$OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);" +
    "$ErrorActionPreference='Continue';" +
    "$a = ConvertFrom-Json $env:WX_ARGS;" +
    "& wechatide @a 2>$null";
  const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    env: { ...process.env, WX_ARGS: JSON.stringify(['-c', client, name, ...args]) },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout,
    windowsHide: true,
  });
  const out = (res.stdout || '').trim();
  let json = null;
  const start = out.indexOf('{');
  if (start >= 0) {
    try {
      json = JSON.parse(out.slice(start));
    } catch {
      /* leave null */
    }
  }
  return { status: res.status, json, out, err: (res.stderr || '').trim() };
}

function wechatTool(name, args) {
  let res;
  let msg = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    res = tool(name, args);
    if (res.json && res.json.ok !== false) return res.json;
    msg = res.json ? JSON.stringify(res.json).slice(0, 600) : res.out.slice(0, 600) || res.err.slice(0, 600);
    // DevTools automation occasionally loses its bridge for a few seconds
    // (ETIMEDOUT / APPID_ERROR), especially after long screenshot operations.
    if (!/ETIMEDOUT|ECONNRESET|socket hang up|APPID_ERROR/i.test(msg)) break;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500 * (attempt + 1));
  }
  throw new Error(name + ' failed: ' + msg);
}

function evaluate(fnSource) {
  const res = wechatTool('automation_evaluate', ['--project', project, '--fn-source', fnSource]);
  return res.result && res.result.result;
}

function jsLiteral(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(jsLiteral).join(',') + ']';
  return (
    '{' +
    Object.keys(value)
      .map((key) => (/^[A-Za-z_$][\w$]*$/.test(key) ? key : jsLiteral(key)) + ':' + jsLiteral(value[key]))
      .join(',') +
    '}'
  );
}

function storageGet(key) {
  return evaluate(
    'function(){var v=wx.getStorageSync(' + jsLiteral(key) + ');return typeof v===\'undefined\'?null:v;}'
  );
}

function storageSet(key, value) {
  return evaluate('function(){wx.setStorageSync(' + jsLiteral(key) + ',' + jsLiteral(value) + ');return true;}');
}

function storageRemove(keys) {
  return evaluate(
    'function(){' + jsLiteral(keys) + '.forEach(function(k){try{wx.removeStorageSync(k)}catch(e){}});return true;}'
  );
}

async function waitFor(label, fn, timeout = 15000, interval = 400) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      last = await fn();
      if (last) return last;
    } catch (error) {
      last = String(error.message || error);
    }
    await sleep(interval);
  }
  throw new Error('timeout waiting for ' + label + ' (last=' + JSON.stringify(last) + ')');
}

async function diag() {
  return storageGet('mimi.diag');
}

async function waitDiag(label, predicate, timeout = 12000) {
  return waitFor(label, async () => {
    const d = await diag();
    return d && predicate(d) ? d : null;
  }, timeout);
}

// Catch a short-lived idle rest in one evaluate round-trip: a Promise polls
// storage every 50ms inside the automator context (CLI calls are too slow to
// poll a 1.4-1.8s rest window reliably).
async function waitRest(timeout = 12000) {
  return evaluate(
    'function(){return new Promise(function(resolve){var t0=Date.now();var iv=setInterval(function(){' +
      "var d=wx.getStorageSync('mimi.diag')||{};" +
      'if(d.state&&d.state.rest&&d.state.rest.which>=0&&d.state.attack===null&&d.state.showing===false&&d.state.free===true){' +
      'clearInterval(iv);resolve({board:d.state.board,rest:d.state.rest,free:d.state.free,hp:d.state.hp,active:d.state.active,time:d.time});' +
      '}else if(Date.now()-t0>' +
      timeout +
      '){clearInterval(iv);resolve(null);}},50);});}'
  );
}

let commandSeq = 0;
async function command(action, extra = {}, timeout = 8000) {
  const id = 'cmd-' + ++commandSeq + '-' + Date.now();
  const send = () => storageSet('mimi.cmd', { id, action, ...extra });
  const poll = () =>
    waitFor('command ' + action, async () => {
      const r = storageGet('mimi.cmdResult');
      return r && r.id === id ? r : null;
    }, timeout, 150);
  await send();
  let result;
  try {
    result = await poll();
  } catch (firstError) {
    // A long full-suite run can outlive the DevTools automation bridge's
    // storage visibility. If the result was already written, read it; otherwise
    // re-send the same id once (init/releaseHold-style commands are safe).
    const written = storageGet('mimi.cmdResult');
    if (written && written.id === id) result = written;
    else {
      focusProjectWindow();
      await send();
      try {
        result = await poll();
      } catch (secondError) {
        throw new Error('command ' + action + ' failed after retry: ' + secondError.message);
      }
    }
  }
  if (result.result !== 'ok') throw new Error('command ' + action + ' failed: ' + JSON.stringify(result));
  return result;
}

function tapCanvas(x, y) {
  wechatTool('automation_game_action', [
    '--project', project,
    '--action', 'tap',
    '--x', String(Math.round(x * 10) / 10),
    '--y', String(Math.round(y * 10) / 10),
    '--wait', '0.08',
  ]);
}

function touchCanvas(action, x, y, wait = 0.06) {
  wechatTool('automation_game_action', [
    '--project', project,
    '--action', action,
    '--x', String(Math.round(x * 10) / 10),
    '--y', String(Math.round(y * 10) / 10),
    '--wait', String(wait),
  ]);
}

function focusProjectWindow() {
  // DevTools can throttle input/rendering while its window is behind the
  // terminal. Bring the visible project window back before critical actions;
  // this is a local test-environment issue, not a game behavior.
  const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class MimiFocus {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
}
"@
$ps = Get-Process | Where-Object { $_.MainWindowTitle -eq 'mimi' }
foreach($p in $ps){ [MimiFocus]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; [MimiFocus]::BringWindowToTop($p.MainWindowHandle) | Out-Null; [MimiFocus]::SetForegroundWindow($p.MainWindowHandle) | Out-Null }
`;
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  });
}

let shotSeq = 0;
const imageHashes = new Map();
const capturesOnly = process.argv.includes('--screens-only');
async function shot(name) {
  const file = path.join(screens, String(++shotSeq).padStart(2, '0') + '-' + name + '.jpg');
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    // DevTools can hand back the previous frame just after a scene/mode
    // change. Give the simulator a moment, and retry a stale capture.
    await sleep(attempt ? 800 : 350);
    const res = wechatTool('simulator_screenshot', ['--project', project, '--path', file]);
    const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    const duplicate = imageHashes.get(hash);
    last = { file, width: res.result.imageWidth, height: res.result.imageHeight, sha256: hash };
    if (!duplicate) {
      imageHashes.set(hash, name);
      return last;
    }
    last.duplicate = duplicate;
  }
  // DevTools sometimes keeps serving the previous canvas frame for a few
  // seconds (especially for frozen ultimate frames). That is a capture-bridge
  // artifact, not a gameplay/runtime failure, so keep it as an explicit
  // warning while still recording the screenshot for review.
  results.warnings.push({
    name,
    duplicate: last.duplicate,
    file,
    reason: 'DevTools returned a cached frame after three attempts',
  });
  console.log('WARN  fresh screenshot ' + name + '  duplicate=' + last.duplicate);
  imageHashes.set(last.sha256, name);
  return last;
}

const results = { startedAt: new Date().toISOString(), project, checks: [], shots: [], perf: [], attacks: [], warnings: [] };
function checkAudio(d) {
  check('selected WebAudio samples played without load errors', d.audio?.plays > 0 &&
    d.audio?.failed?.length === 0 && (!d.state.sound || !!d.audio?.track), d.audio);
}

function check(name, ok, detail) {
  results.checks.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  ' + JSON.stringify(detail).slice(0, 160) : ''));
  if (!ok) results.failures = (results.failures || 0) + 1;
}

let restoreMute = false;
(async () => {
  console.log('=== Mimi WeChat simulator test ===');
  await acquireTestLock();
  if (!fs.existsSync(path.join(project, 'game.js'))) throw new Error('build/wechatgame missing; run npm run build:wechat');
  const status = wechatTool('check_wechatide_status', ['--skill-version', '0.3.9']);
  if (status.result.loginExpired) throw new Error('WeChat DevTools login expired; run wechatide login first');
  check('WeChat DevTools logged in', status.result.loginExpired === false, status.result.loginUser?.nickName);

  let openedAt;
  if (!capturesOnly) {
    // Fresh project window so the latest build is loaded.
    try {
      tool('close_project_window', ['--project', project], 20000);
      await sleep(5000);
    } catch {
      /* ignore */
    }
    openedAt = Date.now();
    wechatTool('open_project_window', ['--project', project, '--window-mode', 'liteMode']);
    // DevTools compiles the project and loads engine + art subpackage on a cold
    // window; give it time before the automation bridge starts polling.
    await sleep(22000);
    focusProjectWindow();
  }
  const first = await waitDiag(
    'game loaded',
    (d) => d.state && d.layout && typeof d.font === 'string' && d.homeLayout && d.launchLayout &&
      ((d.state.mode === 'launch' && d.state.launch) || (d.state.mode === 'home' && d.state.home)) &&
      d.time > (capturesOnly ? Date.now() - 6000 : openedAt - 500),
    90000
  );
  await storageRemove(['mimi.cmd', 'mimi.cmdResult', 'mimi.trace', 'mimi.errors']);
  const layout = first.layout;
  const g=first.garden;
  const home=first.homeLayout;
  const launch = first.launchLayout || null;
  results.boot = {
    bootMs: first.bootMs,
    env: first.env,
    screen: [layout.screenWidth, layout.screenHeight],
    font: first.font,
  };
  check('component start -> interactive boot time recorded', typeof first.bootMs === 'number' && first.bootMs > 0, results.boot);
  const toLegacy=(x,y)=>[(x-layout.content.left)/layout.content.scale,(y-layout.content.top)/layout.content.scale];
  const battlePoint=(x,y)=>toLegacy(g.x0+x*g.u,g.y0+y*g.u);
  const launchPoint=(x,y)=>launch?toLegacy(launch.x0+x*launch.u,launch.y0+y*launch.u):[0,0];
  const launchScreen=(x,y)=>launch?[launch.x0+x*launch.u,launch.y0+y*launch.u]:[0,0];
  const previewPoint=(x,y)=>toLegacy(
    (g.preview.x+x*g.preview.sx)*layout.screenWidth/520,
    (g.preview.y+y*g.preview.sy)*layout.screenHeight/1024
  );
  const gridPoint=i=>toLegacy((g.board.x+(36+i%9*56)*g.board.sx)*g.w/520,(g.board.y+(442+Math.floor(i/9)*56)*g.board.sy)*g.h/1024);
  const openPreview=async()=>{await command('key',{code:'p'});return waitDiag('preview mode',d=>d.state.showing===true,5000)};
  check('maple top bar clears capsule',!g.capsule||g.y0+56*g.u>=g.capsule.bottom+4,g.y0);
  check('custom font loaded (TangYuan subset)', /MimiRoundedSubset/.test(first.font), first.font);
  check('font weight normal', first.fontWeight === 'normal', first.fontWeight);
  check('WeChat env develop + diagnostics', first.env === 'develop', first.env);
  check(
    'safe area: content clears capsule',
    layout.content.top >= 80 - 0.01 && layout.content.left + layout.content.width <= layout.safe.right + 0.01,
    { content: layout.content, safe: layout.safe }
  );
  check('simulator screen 390x844', layout.screenWidth === 390 && layout.screenHeight === 844, {
    w: layout.screenWidth,
    h: layout.screenHeight,
  });
  check('home layout clears capsule and fits safe area',
    !!home && (!home.capsule || home.y0 + 56 * home.u >= home.capsule.bottom + 3.9) && home.y0 + 844 * home.u <= home.bottom + 0.5,
    home && { y0: home.y0, bottom: home.bottom, u: home.u });

  const toCanvas = (dx, dy) => [layout.content.left + dx * layout.content.scale, layout.content.top + dy * layout.content.scale];
  const tapDesign = (dx, dy) => {
    const [x, y] = toCanvas(dx, dy);
    tapCanvas(x, y);
  };
  const tapRetry = async (dx, dy, label, predicate, timeout = 5000) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      focusProjectWindow();
      tapDesign(dx, dy);
      try {
        return await waitDiag(label, predicate, timeout);
      } catch {
        /* retry once: the first touch after a cold project window can be lost */
      }
    }
    throw new Error('touch did not take effect: ' + label);
  };
  const homePoint = (x, y) => toLegacy(home.x0 + x * home.u, home.y0 + y * home.u);

  // Standalone launch page: first interactive screen, 8+ modal, pressed/cancel
  // gestures, and a real "开始游戏" touch that enters home (never battle).
  let reset;
  if (first.state.mode === 'launch' && launch) {
    results.shots.push(await shot('launch'));
    check(
      'standalone launch is the first screen',
      first.state.launch?.pressed === false && first.state.launch?.modal === false && first.state.launch?.started === false,
      { mode: first.state.mode, launch: first.state.launch, layout: launch && { x0: launch.x0, y0: launch.y0, u: launch.u, H: launch.H } }
    );
    check(
      'launch cold start does not auto-play audio',
      first.audio?.track === '' && first.audio?.plays === 0,
      first.audio
    );
    check(
      'launch 8+ is at the top-left and at least 10% of the short side',
      Math.min(launch.rating.w * launch.u, launch.rating.h * launch.u) >= 0.1 * Math.min(layout.screenWidth, layout.screenHeight) - 0.01 &&
        launch.rating.x >= 0 && launch.rating.y >= 0,
      { rect: launch.rating, screen: launch.rating.w * launch.u }
    );
    check(
      'launch foreground clears capsule and fits the safe area',
      (!launch.capsule ||
        (launch.rating.y * launch.u >= launch.capsule.top - 0.01 &&
          launch.titleTop * launch.u >= launch.capsule.bottom - 0.01)) &&
        launch.button.y + launch.button.h <= launch.H + 0.01 &&
        launch.advice.y + launch.advice.h <= launch.H + 0.01,
      { capsule: launch.capsule, titleTop: launch.titleTop, button: launch.button, advice: launch.advice, H: launch.H }
    );

    // 8+ modal: opens, owns input, closes via the explicit button, repeats.
    const ratingPt = launchPoint(launch.rating.x + launch.rating.w / 2, launch.rating.y + launch.rating.h / 2);
    const opened = await tapRetry(...ratingPt, 'launch rating open', (d) => d.state.mode === 'launch' && d.state.launch?.modal === true, 6000);
    check('8+ badge opens the age-rating modal', opened.state.launch?.modal === true, opened.state.launch);
    check('8+ modal keeps the launch audio silent', opened.audio?.track === '', opened.audio);
    results.shots.push(await shot('launch-rating'));
    tapDesign(...launchPoint(195, 260)); // inside the panel, above the close pill
    await sleep(700);
    const panelTap = await diag();
    check(
      '8+ modal owns input (panel/title taps neither close nor start)',
      panelTap.state.mode === 'launch' && panelTap.state.launch?.modal === true && panelTap.state.launch?.started === false,
      { mode: panelTap.state.mode, launch: panelTap.state.launch }
    );
    const closePt = launchPoint(launch.modal.close.x + launch.modal.close.w / 2, launch.modal.close.y + launch.modal.close.h / 2);
    const closed = await tapRetry(...closePt, 'launch rating close', (d) => d.state.mode === 'launch' && d.state.launch?.modal === false, 6000);
    check('8+ close button returns to the launch page', closed.state.launch?.modal === false, closed.state.launch);
    await tapRetry(...ratingPt, 'launch rating reopen', (d) => d.state.launch?.modal === true, 6000);
    await tapRetry(...closePt, 'launch rating reclose', (d) => d.state.launch?.modal === false, 6000);
    check('8+ modal can be opened and closed repeatedly', true, {});

    // Start plate: pressed image, move-off cancel, release outside stays launch.
    const hit = launch.buttonHit;
    const startX = hit.x + hit.w / 2;
    const startY = hit.y + hit.h / 2;
    const startScreen = launchScreen(startX, startY);
    focusProjectWindow();
    touchCanvas('touchstart', startScreen[0], startScreen[1]);
    const pressed = await waitDiag(
      'launch pressed state',
      (d) => d.state.mode === 'launch' && d.state.launch?.pressed === true,
      6000
    );
    check('start plate switches to pressed state on touch', pressed.state.launch?.pressed === true, pressed.state.launch);
    results.shots.push(await shot('launch-pressed'));
    const off = launchScreen(startX, hit.y - 90);
    touchCanvas('touchmove', off[0], off[1]);
    const moved = await waitDiag(
      'launch press cancelled by move',
      (d) => d.state.mode === 'launch' && d.state.launch?.pressed === false,
      6000
    );
    check('moving off the start plate restores the normal state', moved.state.launch?.pressed === false, moved.state.launch);
    touchCanvas('touchend', off[0], off[1]);
    await sleep(800);
    const cancelled = await diag();
    check('releasing outside the plate stays on launch', cancelled.state.mode === 'launch', { mode: cancelled.state.mode, launch: cancelled.state.launch });

    // A real tap on the start plate enters home only; no battle, no close cue.
    const enteredHome = await tapRetry(
      ...launchPoint(startX, startY),
      'launch start -> home',
      (d) => d.state.mode === 'home' && !!d.state.home,
      8000
    );
    check(
      'start button enters home, not battle',
      enteredHome.state.mode === 'home' && !!enteredHome.state.home && enteredHome.state.levelIndex == null,
      { mode: enteredHome.state.mode, levelIndex: enteredHome.state.levelIndex }
    );
    check(
      'first home entry starts home music without a close cue',
      enteredHome.audio?.track === 'home' && enteredHome.audio?.last !== 'close',
      enteredHome.audio
    );
    results.shots.push(await shot('home-after-launch'));
    await sleep(500);
  } else {
    check('standalone launch is the first screen', false, { mode: first.state.mode });
  }

  await command('resetProgress');
  reset = await waitDiag(
    'campaign reset',
    (d) => d.state.mode === 'home' && d.state.levelProgress && d.state.levelProgress.current === 1,
    6000
  );
  check('campaign resets to level 1', reset.state.levelProgress.current === 1 && reset.state.levelProgress.unlocked === 1, reset.state.levelProgress);

  // The home screen is the mainline entry. Verify 1.0 has no placeholder
  // entries (their old positions are inert), settings and the centered level
  // map work, one cat reacts, then Play enters level 1.
  if (reset.state.mode === 'home') {
    results.shots.push(await shot('home'));
    if (!home) throw new Error('home layout missing from diagnostics');
    const cleanHome = await waitDiag(
      'clean home state',
      (d) => d.state.mode === 'home' && d.state.home && d.state.home.selector === false && !d.state.home.toast,
      6000
    );
    check(
      'home diagnostics expose no placeholder entries or sample values',
      !/18\/30|2,680|展示样例|暂未开放/.test(JSON.stringify(cleanHome.state.home || {})),
      cleanHome.state.home
    );
    // The first touch after a cold DevTools window can be swallowed while the
    // simulator pane takes focus. Spend it on empty sky, not on a real button.
    tapDesign(...homePoint(200, 190));
    await sleep(1200);
    if (!cleanHome.state.sound) {
      await command('setSound', {on:true});
      restoreMute = true;
    }
    // Resource row, gift, old left map slot and cats/wardrobe/shop positions
    // must do nothing: no toast, selector, cat hop or mode change.
    focusProjectWindow();
    for (const [x, y] of [
      [58, 81], [158, 81], [260, 81], [355.5, 142.4],
      [53.1, 754], [147.7, 754], [242.3, 754], [337.0, 754],
    ]) tapDesign(...homePoint(x, y));
    await sleep(1800);
    const inert = await diag();
    check(
      'removed placeholder positions are inert',
      inert.state.mode === 'home' &&
        inert.state.home?.selector === false &&
        inert.state.home?.toast === null &&
        inert.state.home?.cats?.every((cat) => cat.active === false),
      { mode: inert.state.mode, toast: inert.state.home?.toast, selector: inert.state.home?.selector, cats: inert.state.home?.cats }
    );
    // Settings is real on the native home too: toggle and restore the shared sound.
    const soundBeforeSettings = (await diag()).state.sound;
    const toggled = await tapRetry(
      ...homePoint(358.5, 80.5),
      'home settings toggle',
      (d) => d.state.mode === 'home' && d.state.sound === !soundBeforeSettings,
      5000
    );
    check('home settings toggles sound', toggled.state.sound === !soundBeforeSettings, {
      before: soundBeforeSettings,
      after: toggled.state.sound,
    });
    check(
      'home settings shows sound feedback',
      toggled.state.home?.toast === (soundBeforeSettings ? '音效已关闭' : '音效已开启'),
      toggled.state.home?.toast
    );
    const restored = await tapRetry(
      ...homePoint(358.5, 80.5),
      'home settings restore',
      (d) => d.state.mode === 'home' && d.state.sound === soundBeforeSettings,
      5000
    );
    check('home settings restores sound', restored.state.sound === soundBeforeSettings, {
      sound: restored.state.sound,
    });
    // The one-second cat hop can fall between two 1.5 s diagnostic publishes;
    // the cow cue is written in the same publish and proves the same tap.
    const catTap = await tapRetry(
      ...homePoint(94, 445),
      'home cat reaction',
      (d) => d.state.home?.cats?.[0]?.active === true || d.audio?.last === 'cow',
      5000
    );
    check(
      'home cats react to touch',
      catTap.state.home?.cats?.[0]?.active === true || catTap.audio?.last === 'cow',
      { cats: catTap.state.home?.cats, cue: catTap.audio?.last }
    );
    check('courtyard plays home music and cat response',catTap.audio?.track==='home' && catTap.audio?.last==='cow',catTap.audio);
    const map = await tapRetry(...homePoint(195, 754), 'home level map', (d) => d.state.home?.selector === true, 5000);
    check('centered home level nav opens level map', map.state.home?.selector === true, { selector: map.state.home?.selector });
    results.shots.push(await shot('home-level-map'));
    await tapDesign(...homePoint(133, 194)); // level 2 is locked
    await sleep(500);
    const locked = await diag();
    check('locked level cannot start', locked.state.mode === 'home' && locked.state.home?.selector === true, { mode: locked.state.mode, selector: locked.state.home?.selector });
    await tapRetry(...homePoint(195, 580), 'close level map', (d) => d.state.home?.selector === false, 4000);
    const entered = await tapRetry(
      ...homePoint(195, 625),
      'home start',
      (d) => d.state.mode === 'battle' && d.state.levelIndex === 0,
      6000
    );
    check('home main button enters level 1', entered.state.mode === 'battle' && entered.state.levelIndex === 0 && entered.state.levelGoal === 'boxes', {
      mode: entered.state.mode,
      level: entered.state.levelIndex,
      goal: entered.state.levelGoal,
      moves: entered.state.moves,
      stock: entered.state.stock,
    });
    check('campaign plays normal music',entered.audio?.track==='play',entered.audio);
    check('level 1 starts with tools and 15 moves', entered.state.moves === 15 && entered.state.stock?.join() === '3,3,2,2', { moves: entered.state.moves, stock: entered.state.stock });
  } else {
    results.shots.push(await shot('home'));
  }

  async function captureUltimates() {
    // ---- Dedicated mid-attack captures for the four full-screen ultimates ----
    for (let cat = 0; cat < 4; cat++) {
      if (!(await diag()).state.showing) {
        await openPreview();
      }
      await tapRetry(...previewPoint(68 + 127 * cat, 878), 'select capture cat', (d) => d.state.active === cat);
      await command('holdUltimate', {cat});
      try {
        tapDesign(...previewPoint(462, 928));
        const live = await waitDiag('frozen ultimate frame', d => d.captured === cat &&
          d.state.attack?.k === 4 && d.state.attack.cat === cat && d.state.showing, 8500);
        check('captured 10+ ' + NAMES[cat][4], live.captured === cat, { cat, captured: live.captured });
        results.shots.push(await shot('ultimate-live-' + (cat + 1)));
      } finally {
        await command('releaseHold');
      }
    }
  }
  async function checkPause() {
    // ---- Pause / resume ----
    await waitDiag('ready to pause', (d) => d.state.mode === 'battle' && d.state.attack === null, 5000);
    const paused = await tapRetry(...battlePoint(31.5, 87), 'pause', (d) => d.state.paused === true, 4000);
    check('pause button pauses', paused.state.paused === true, {});
    results.shots.push(await shot('paused'));
    const resumed = await tapRetry(260, 500, 'resume', (d) => d.state.paused === false, 4000);
    check('tap resumes from pause', resumed.state.paused === false, {});
  }
  async function checkPauseHome() {
    // Pause keeps the original card; the small extra exit lives inside it at
    // raw 520x1024 (260,567). Convert to screen logical coordinates, then to
    // the content-fit coordinates tapRetry expects.
    const before = await waitDiag('before pause home', (d) => d.state.mode === 'battle' && d.state.attack === null, 5000);
    await tapRetry(...battlePoint(31.5, 87), 'pause for home', (d) => d.state.paused === true, 4000);
    const exit = battlePoint(195, 462);
    const left = await tapRetry(...exit, 'pause exit to home', (d) => d.state.mode === 'home', 5000);
    check('pause card has a small home exit', left.state.mode === 'home', { mode: left.state.mode });
    const back = await tapRetry(...homePoint(195, 625), 'home re-entry', (d) => d.state.mode === 'battle' && d.state.paused === false, 6000);
    check(
      'home restarts the saved level after pause exit',
        back.state.mode === 'battle' &&
        back.state.paused === false &&
        back.state.levelIndex === before.state.levelIndex &&
        back.state.moves >= before.state.moves &&
        back.state.stock.join() === '3,3,2,2',
      { mode: back.state.mode, level: back.state.levelIndex, moves: back.state.moves, paused: back.state.paused, stock: back.state.stock }
    );
  }
  async function checkGarden(){
    // Mainline campaign: fixed level board, four tools (one step each), the
    // level-1 route, the shared victory dialog and the saved progress.
    await command('resetProgress');
    await command('init', { free: true });
    const initial = await waitDiag(
      'campaign level ready',
      (d) => d.state.mode === 'battle' && d.state.attack === null && d.state.levelIndex === 0 && d.state.moves === 15,
      8000
    );
    check('campaign level starts with 15 moves and four tools',
      initial.state.levelIndex === 0 && initial.state.moves === 15 && initial.state.stock.join() === '3,3,2,2',
      { level: initial.state.levelIndex, moves: initial.state.moves, stock: initial.state.stock });
    const useTool = (i, predicate) => tapRetry(...battlePoint([54.3, 148.1, 241.9, 335.7][i], 771.5), 'tool ' + i, predicate);

    // Hammer: only cats in the 3x3 are cleared, the adjacent box opens and one step is spent.
    await useTool(1, (d) => d.state.tool === 1);
    await tapRetry(...gridPoint(11), 'hammer target', (d) => d.state.stock[1] === 2, 5000);
    const hammered = await waitDiag('hammer settles', (d) => d.state.attack === null && d.state.stock[1] === 2, 7000);
    check('hammer opens a box and costs one move',
      hammered.state.moves === 14 && hammered.state.hp === 6 && hammered.state.stock[1] === 2,
      { moves: hammered.state.moves, hp: hammered.state.hp, stock: hammered.state.stock });

    // Fresh board for shuffle + row tool.
    await command('init', { free: true });
    const fresh = await waitDiag('fresh campaign board', (d) => d.state.moves === 15 && d.state.stock.join() === '3,3,2,2', 6000);
    const shuffled = await useTool(0, (d) => d.state.stock[0] === 2);
    check('shuffle keeps the piece multiset and costs one move',
      shuffled.state.board.slice().sort().join() === fresh.state.board.slice().sort().join() &&
        shuffled.state.moves === 14 &&
        shuffled.state.stock[0] === 2,
      { moves: shuffled.state.moves, stock: shuffled.state.stock });
    const rowTarget = shuffled.state.board.findIndex((v) => v >= 0);
    await useTool(2, (d) => d.state.tool === 2);
    await tapRetry(...gridPoint(rowTarget), 'row target', (d) => d.state.stock[2] === 1, 5000);
    const rowed = await waitDiag('row settles', (d) => d.state.attack === null && d.state.stock[2] === 1, 7000);
    check('row tool costs one move', rowed.state.moves === 13 && rowed.state.stock[2] === 1, {
      moves: rowed.state.moves,
      stock: rowed.state.stock,
    });

    // Win level 1 through the documented route, then let the 4s auto-next take.
    await command('init', { free: true });
    await waitDiag('level before route', (d) => d.state.levelIndex === 0 && d.state.moves === 15 && d.state.stock.join() === '3,3,2,2', 6000);
    for (const cell of routes[0]) {
      // A k=1 attack can finish before the next 400ms diagnostic poll over the
      // DevTools bridge. Accept the start.begin trace for this exact cell as
      // proof of the real touch too; the attack-end wait below still requires
      // the settled state.
      await tapRetry(
        ...gridPoint(cell),
        'level 1 route ' + cell,
        (d) =>
          !!d.state.attack ||
          (Array.isArray(d.trace) && d.trace.some((e) => e.event === 'start.begin' && e.data && e.data.i === cell)),
        5000
      );
      await waitDiag('level 1 route attack ends', (d) => d.state.attack === null, 7000);
    }
    const won = await waitDiag('level 1 win', (d) => d.state.won === true, 5000);
    // The first won diagnostic may already carry ready=true (victory is ready
    // 0.9s after the winning hit, auto-next is 4s); avoid a needless second
    // round-trip, and allow extra bridge latency while still inside that window.
    let ready = won;
    if (!ready.state.victory || !ready.state.victory.ready) {
      ready = await waitDiag('level victory ready', (d) => d.state.victory && d.state.victory.ready, 8000);
    }
    check('level victory content', ready.state.victory.content.title === '关卡胜利' &&
      ready.state.victory.content.heading === '第 1 关', ready.state.victory.content);
    check('level win unlocks level 2',
      ready.state.levelProgress.current === 2 && ready.state.levelProgress.unlocked === 2,
      ready.state.levelProgress);
    results.shots.push(await shot('level-victory'));
    const next = await waitDiag(
      'auto next level',
      (d) => d.state.levelIndex === 1 && d.state.won === false && d.state.moves === 15,
      9000
    );
    check('level 2 starts after victory', next.state.levelIndex === 1 && next.state.moves === 15 && next.state.stock.join() === '3,3,2,2', {
      level: next.state.levelIndex,
      moves: next.state.moves,
      stock: next.state.stock,
      progress: next.state.levelProgress,
    });
    check('progress persisted to storage', (await storageGet('mimi.levels'))?.current === 2, await storageGet('mimi.levels'));
  }
  if(process.argv.includes('--garden-only')){
    await command('init',{free:true});
    results.shots.push(await shot('battle-start'));
    await checkGarden();
    await checkPause();
    await checkPauseHome();
    const latest=await diag();
    checkAudio(latest);
    check('no captured runtime errors',latest.errors.length===0,latest.errors);
    const consoleRes=tool('get_simulator_console',['--project',project,'--command','grep -in error']);
    check('simulator console has no error lines',consoleRes.json?.ok===true&&!/error/i.test(String(consoleRes.json?.result||'')));
    results.finishedAt=new Date().toISOString();
    fs.writeFileSync(reportFile,JSON.stringify(results,null,2)+'\n');
    console.log('garden report:',reportFile);
    if(results.failures)process.exitCode=1;
    return;
  }
  if (capturesOnly) {
    await command('init',{free:true});
    results.shots.push(await shot('battle-start'));
    await captureUltimates();
    await tapRetry(...previewPoint(324,995),'back to board',d=>d.state.showing===false);
    await checkPause();
    results.finishedAt = new Date().toISOString();
    fs.writeFileSync(reportFile, JSON.stringify(results,null,2)+'\n');
    console.log('capture report:', reportFile);
    if (results.failures) process.exitCode = 1;
    return;
  }
  results.shots.push(await shot('battle-start'));

  // ---- Preview mode: 4 cats x 5 tiers through real touches ----
  const preview = await openPreview();
  check('development hotkey opens 招式预览', preview.state.showing === true, { stage: preview.state.stage });

  for (let cat = 0; cat < 4; cat++) {
    // Selecting a cat in preview re-runs the current tier. Wait for that attack to settle first.
    const before = await tapRetry(...previewPoint(68 + 127 * cat, 878), 'select cat ' + cat, (d) => d.state.active === cat);
    check('cat switch ' + (cat + 1) + '/4', before.state.active === cat, { cat, active: before.state.active });
    await waitDiag('settle after cat switch', (d) => d.state.attack === null, 6000);

    for (let stage = 0; stage < 5; stage++) {
      await command('resetPerf');
      const afterTap = await tapRetry(
        ...previewPoint(58 + 101 * stage, 928),
        'stage ' + stage,
        (d) => d.state.attack && d.state.attack.k === stage && d.state.attack.cat === cat,
        5000
      );
      const attack = afterTap.state.attack;
      check(
        `touch attack ${cat + 1}-${stage + 1} ${NAMES[cat][stage]}`,
        attack.k === stage && attack.cat === cat && attack.hits === HITS[cat][stage],
        { k: attack.k, cat: attack.cat, hits: attack.hits }
      );
      const ended = await waitDiag('attack ends ' + cat + '-' + stage,
        (d) => d.state.attack === null && d.lastMove?.cat === cat && d.lastMove.k === stage, 7000);
      const expectedDamage = TIER_SIZES[stage] * (TIER_SIZES[stage] >= 5 ? 2 : 1);
      check(
        `damage ${cat + 1}-${stage + 1}: ${expectedDamage}`,
        ended.state.hp === 36 - expectedDamage,
        { hp: ended.state.hp, expected: 36 - expectedDamage }
      );
      check('sample playback ' + cat + '-' + stage, ended.audio?.lastAttack === 'cat' + cat + stage &&
        ended.audio?.attackSlices > afterTap.audio?.attackSlices &&
        ended.audio?.failed?.length === 0, ended.audio);
      const { perf, hits, overflow } = ended.lastMove;
      let hp = 36;
      const sync = hits.length === HITS[cat][stage] && hits.every(h => {
        const valid = h.hpBefore === hp && h.actual >= h.expected && h.actual - h.expected <= 55.001;
        hp -= h.damage;
        return valid;
      });
      check('hit timing ' + cat + '-' + stage, sync && hp === ended.state.hp, hits);
      results.attacks.push({ cat, stage, name: NAMES[cat][stage], perf, hits, overflow });
      results.perf.push({ cat, stage, name: NAMES[cat][stage], ...perf });
      check(
        `perf ${cat + 1}-${stage + 1} (${NAMES[cat][stage]})`,
        !overflow && perf.frames > 0 && perf.fps >= 30 && perf.p95FrameMs <= 33.4,
        { fps: perf.fps, avgFrameMs: perf.avgFrameMs, avgTickMs: perf.avgTickMs, avgRenderMs: perf.avgRenderMs, avgUploadMs: perf.avgUploadMs, maxFrameMs: perf.maxFrameMs, jankFrames: perf.jankFrames }
      );
    }
  }

  await captureUltimates();

  // ---- Back to board: normal attack + idle interruption ----
  let boardDiag = await tapRetry(...previewPoint(324, 995), 'back to board', (d) => d.state.showing === false && Array.isArray(d.state.board));
  check('回到棋盘 restores board', boardDiag.state.showing === false, {});
  const groupOf = (b, i) => {
    const near = (x, y) => y >= 0 && y < 81 && Math.abs(Math.floor(x / 9) - Math.floor(y / 9)) + Math.abs((x % 9) - (y % 9)) === 1;
    const set = new Set([i]);
    for (const a of set) for (const j of [a - 9, a + 9, a - 1, a + 1]) if (near(a, j) && b[a] === b[j]) set.add(j);
    return Array.from(set);
  };
  let board = boardDiag.state.board;
  // Make sure the normal-attack and idle-rest checks run on a stable free-mode
  // board (challenge mode can replace the board between attack and rest).
  await command('init', { free: true });
  const freeReady = await waitDiag(
    'free mode ready',
    (d) => d.state.free === true && d.state.showing === false && d.state.attack === null && Array.isArray(d.state.board),
    8000
  );
  board = freeReady.state.board;
  check('9x9 playable board',board.length===81,{cells:board.length});
  let startIndex = -1;
  for (let i = 0; i < 81; i++) if (groupOf(board, i).length >= 2) { startIndex = i; break; }
  check('board has a valid group', startIndex >= 0, { index: startIndex });
  const normal = await tapRetry(
    ...gridPoint(startIndex),
    'normal board attack',
    (d) => d.state.attack && d.state.attack.cat === board[startIndex],
    5000
  );
  check('normal board tap starts attack immediately', !!normal.state.attack, {
    cat: normal.state.attack && normal.state.attack.cat,
    k: normal.state.attack && normal.state.attack.k,
  });
  await waitDiag('normal attack ends', (d) => d.state.attack === null, 7000);

  // Wait for an idle rest, then tap the board while resting and verify it interrupts immediately.
  try {
    // Use a fresh free-mode board for the idle-rest check. After an attack the
    // diag board snapshot can lag behind a refill; re-initialising gives the
    // test a stable board whose rest state we can observe accurately.
    await command('init', { free: true });
    await waitDiag(
      'free board before idle check',
      (d) => d.state.free === true && d.state.attack === null && d.state.showing === false && Array.isArray(d.state.board),
      8000
    );
    let resting = null;
    let interrupted = null;
    let attempts = 0;
    // A tap can race a board refill/rest transition; re-read the live board and
    // retry on the next rest instead of trusting a possibly stale snapshot.
    while (!interrupted && attempts < 4) {
      attempts++;
      resting = await waitRest(12000);
      if (!resting) throw new Error('timeout waiting for idle rest appears');
      if (attempts === 1) check('random idle rest occurs on WeChat', resting.rest.which >= 0, resting.rest);
      const liveBoard = resting.board;
      let liveIndex = -1;
      for (let i = 0; i < 81; i++) if (groupOf(liveBoard, i).length >= 2) { liveIndex = i; break; }
      if (liveIndex < 0) {
        await sleep(1500);
        continue;
      }
      tapDesign(...gridPoint(liveIndex));
      await sleep(420);
      const after = await diag();
      if (after.state.attack) {
        interrupted = { attack: after.state.attack, restBefore: resting.rest, board: liveBoard, index: liveIndex };
        break;
      }
      await sleep(1200);
    }
    check(
      'tap during idle rest attacks immediately',
      !!interrupted && !!interrupted.attack && interrupted.restBefore.which >= 0,
      interrupted
    );
    if (interrupted) {
      await waitDiag('interrupt attack ends', (d) => d.state.attack === null, 7000);
    }
  } catch (error) {
    check('idle rest interruption', false, { error: String(error.message || error) });
  }

  await checkPause();
  await checkPauseHome();

  // ---- Sound toggle + persistence ----
  let d = await waitDiag('ready for sound toggle', (x) => x.state.mode === 'battle' && x.state.attack === null, 5000);
  const beforeSound = d.state.sound;
  const muted = await tapRetry(...battlePoint(75.5, 87), 'mute', (x) => x.state.sound === !beforeSound, 4000);
  const stored = storageGet('mimi.sound');
  check('mute button toggles sound', muted.state.sound === !beforeSound, { before: beforeSound, after: muted.state.sound });
  check('mute setting persisted to storage', stored === !beforeSound, { stored });
  const unmuted = await tapRetry(...battlePoint(75.5, 87), 'unmute', (x) => x.state.sound === beforeSound, 4000);
  check('sound toggle restores', unmuted.state.sound === beforeSound, { sound: unmuted.state.sound });

  // ---- Audio + errors ----
  d = await diag();
  check('WebAudio context created after first touch', d.audio && d.audio.created === true && d.audio.disabled === false, d.audio);
  checkAudio(d);
  check('no captured runtime errors', Array.isArray(d.errors) && d.errors.length === 0, d.errors);
  const consoleRes = tool('get_simulator_console', ['--project', project, '--command', 'grep -in error']);
  const consoleText = consoleRes.json?.result || '';
  check('simulator console has no error lines', consoleRes.json?.ok === true && !/error/i.test(String(consoleText)), String(consoleText).slice(0, 120));
  results.shots.push(await shot('final-board'));

  // ---- Summary ----
  const slowest = [...results.perf].sort((a, b) => b.maxFrameMs - a.maxFrameMs)[0];
  const lowestFps = [...results.perf].sort((a, b) => a.fps - b.fps)[0];
  results.summary = {
    attacks: results.attacks.length,
    shots: results.shots.length,
    failures: results.failures || 0,
    warnings: results.warnings.length,
    fpsRange: results.perf.length ? [Math.min(...results.perf.map((p) => p.fps)), Math.max(...results.perf.map((p) => p.fps))] : [],
    slowestAttack: slowest ? { name: slowest.name, maxFrameMs: slowest.maxFrameMs, p95: slowest.p95FrameMs, jankFrames: slowest.jankFrames } : null,
    lowestFpsAttack: lowestFps ? { name: lowestFps.name, fps: lowestFps.fps } : null,
    finish: new Date().toISOString(),
  };
  results.finishedAt = new Date().toISOString();
  fs.writeFileSync(reportFile, JSON.stringify(results, null, 2) + '\n');
  fs.writeFileSync(path.join(outputs, 'report-latest.json'), JSON.stringify(results, null, 2) + '\n');
  console.log('--- summary ---');
  console.log(JSON.stringify(results.summary, null, 2));
  console.log('report:', reportFile);
  if (results.failures) process.exitCode = 1;
})().catch((error) => {
  console.error('TEST CRASHED:', error.stack || error);
  results.crash = String(error.stack || error);
  results.finishedAt = new Date().toISOString();
  try {
    fs.writeFileSync(reportFile, JSON.stringify(results, null, 2) + '\n');
  } catch {
    /* ignore */
  }
  process.exitCode = 1;
}).finally(async () => {
  if (restoreMute) {
    try {
      await command('setSound', {on:false});
      if (storageGet('mimi.sound') !== false) throw Error('mute storage did not update');
    } catch (err) {
      storageSet('mimi.sound',false);
      console.warn('Restored stored mute after bridge interruption:',err.message);
      process.exitCode=1;
    }
  }
});
