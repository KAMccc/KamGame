// Captures the final 枫林小径 build from the WeChat DevTools simulator.
// Preconditions: `npm run build:wechat`, the project window is open (liteMode
// is the reliable screenshot mode), and the simulator has finished loading.
// Some levels 5/17/19 may be locked in a fresh profile; this script expects all
// 20 levels unlocked and only records the evidence, it never edits game code.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const routes = require('../tests/level-routes.cjs');

const project = path.resolve('build', 'wechatgame');
const out = path.resolve('docs', 'wechat', 'evidence', 'maple-ui-2026-12-16');
fs.mkdirSync(out, { recursive: true });
const client = 'DeepSeek';
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function tool(name, args, timeout = 90000) {
  const script =
    "$OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);" +
    "$ErrorActionPreference='Continue';" +
    '$a = ConvertFrom-Json $env:WX_ARGS;' +
    '& wechatide @a 2>$null';
  const res = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    env: { ...process.env, WX_ARGS: JSON.stringify(['-c', client, name, ...args]) },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout,
    windowsHide: true,
  });
  const stdout = (res.stdout || '').trim();
  let json = null;
  const at = stdout.indexOf('{');
  if (at >= 0) {
    try {
      json = JSON.parse(stdout.slice(at));
    } catch {
      /* keep null */
    }
  }
  return { status: res.status, json, out: stdout, err: (res.stderr || '').trim() };
}

function wechat(name, args) {
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    last = tool(name, args);
    if (last.json && last.json.ok !== false) return last.json;
    if (!/ETIMEDOUT|ECONNRESET|socket hang up|APPID_ERROR|project window not found/i.test(JSON.stringify(last.json || last.out))) break;
    sleep(1200 * (attempt + 1));
  }
  throw new Error(name + ' failed: ' + (last && (last.json ? JSON.stringify(last.json) : last.out.slice(0, 500))));
}

function evaluate(source) {
  const res = wechat('automation_evaluate', ['--project', project, '--fn-source', source]);
  return res.result && res.result.result;
}

function literal(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(literal).join(',') + ']';
  return '{' + Object.keys(value).map((k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : literal(k)) + ':' + literal(value[k])).join(',') + '}';
}

function storageGet(key) {
  return evaluate("function(){var v=wx.getStorageSync(" + literal(key) + ");return typeof v==='undefined'?null:v;}");
}
function storageSet(key, value) {
  return evaluate('function(){wx.setStorageSync(' + literal(key) + ',' + literal(value) + ');return true;}');
}
function waitFor(label, fn, timeout = 12000, interval = 300) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      last = fn();
      if (last) return last;
    } catch (error) {
      last = String(error.message || error);
    }
    sleep(interval);
  }
  throw new Error('timeout waiting for ' + label + ' (last=' + JSON.stringify(last) + ')');
}
const diag = () => storageGet('mimi.diag');
const waitDiag = (label, predicate, timeout = 12000) =>
  waitFor(label, () => {
    const d = diag();
    return d && predicate(d) ? d : null;
  }, timeout);

let commandSeq = 0;
function command(action, extra = {}, timeout = 10000) {
  const id = 'ev-' + ++commandSeq + '-' + Date.now();
  storageSet('mimi.cmd', { id, action, ...extra });
  const result = waitFor('command ' + action, () => {
    const r = storageGet('mimi.cmdResult');
    return r && r.id === id ? r : null;
  }, timeout, 180);
  if (result.result !== 'ok') throw new Error('command ' + action + ' failed: ' + JSON.stringify(result));
  return result;
}

function tap(x, y) {
  wechat('automation_game_action', [
    '--project', project,
    '--action', 'tap',
    '--x', String(Math.round(x * 10) / 10),
    '--y', String(Math.round(y * 10) / 10),
    '--wait', '0.1',
  ]);
}

const stages = {};
let lastHash = '';
let shotSeq = 0;
function focusWeChat() {
  // DevTools stops repainting the simulator when its window is in the
  // background, which makes simulator_screenshot return a cached frame.
  const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class MapleFocus {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
}
"@
$ps = Get-Process | Where-Object { $_.MainWindowTitle -eq 'mimi' }
foreach($p in $ps){ [MapleFocus]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; [MapleFocus]::BringWindowToTop($p.MainWindowHandle) | Out-Null; [MapleFocus]::SetForegroundWindow($p.MainWindowHandle) | Out-Null }
`;
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
  });
}
function shot(name, d, delay = 700) {
  const file = path.join(out, String(++shotSeq).padStart(2, '0') + '-' + name + '.png');
  let res;
  for (let attempt = 0; attempt < 6; attempt++) {
    focusWeChat();
    sleep(attempt ? 1200 : delay);
    res = wechat('simulator_screenshot', ['--project', project, '--path', file, '--optimize', 'false']);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (hash !== lastHash) {
      lastHash = hash;
      break;
    }
    if (attempt === 5) throw new Error('stale screenshot: ' + name);
  }
  stages[name] = {
    file: path.relative(process.cwd(), file).replace(/\\/g, '/'),
    width: res?.result?.imageWidth,
    height: res?.result?.imageHeight,
    state: d
      ? d.state?.mode === 'home'
        ? {
            mode: 'home',
            selector: !!d.state.home?.selector,
            progress: d.state.levelProgress,
          }
        : {
            mode: d.state?.mode,
            level: d.state?.levelIndex == null ? null : d.state.levelIndex + 1,
            goal: d.state?.levelGoal,
            hp: d.state?.hp,
            max: d.state?.max,
            moves: d.state?.moves,
            fish: d.state?.levelFish,
            fishTotal: d.state?.levelFishTotal,
            bonus: d.state?.levelBonus,
            won: d.state?.won,
            over: d.state?.over,
            progress: d.state?.levelProgress,
            victoryTitle: d.state?.victory?.content?.title || null,
          }
      : null,
  };
  console.log('SHOT', stages[name].file, stages[name].state ? JSON.stringify(stages[name].state) : '');
}

async function currentDiag() {
  return diag();
}

function point(d, surface, x, y) {
  const l = surface === 'home' ? d.homeLayout : d.garden;
  return [l.x0 + x * l.u, l.y0 + y * l.u];
}

function tapPage(d, surface, x, y) {
  const [sx, sy] = point(d, surface, x, y);
  tap(sx, sy);
}

async function waitBattle(index) {
  const d = await waitDiag(
    'battle ' + (index + 1),
    (x) => x.state?.mode === 'battle' && x.state.levelIndex === index,
    8000
  );
  sleep(700);
  return await currentDiag();
}

async function returnHome() {
  for (let attempt = 0; attempt < 4; attempt++) {
    let d = await currentDiag();
    if (d.state?.mode === 'home') return d;
    if (d.state?.won) {
      d = await waitDiag('victory ready', (x) => x.state?.won && x.state?.victory?.ready, 7000);
      sleep(400);
      const home = d.state.victory.buttons.home;
      tapPage(d, 'battle', home.x + home.w / 2, home.y + home.h / 2);
      try {
        return await waitDiag('home after victory', (x) => x.state?.mode === 'home', 4000);
      } catch {
        // The four-second auto-next may have already moved to the next level.
        sleep(600);
        continue;
      }
    }
    if (d.state?.over) {
      tapPage(d, 'battle', 264, 466.5);
      try {
        return await waitDiag('home after loss', (x) => x.state?.mode === 'home', 4000);
      } catch {
        sleep(600);
        continue;
      }
    }
    tapPage(d, 'battle', 31.5, 87);
    try {
      d = await waitDiag('paused', (x) => x.state?.paused === true, 2200);
    } catch {
      // A touch right across a level transition can be lost; retry with the
      // freshly published page transform.
      sleep(500);
      continue;
    }
    tapPage(d, 'battle', 195, 462);
    try {
      return await waitDiag('home after pause', (x) => x.state?.mode === 'home', 5000);
    } catch {
      sleep(500);
    }
  }
  throw new Error('returnHome failed after retries');
}

async function openMap() {
  let d = await currentDiag();
  if (d.state?.mode !== 'home') d = await returnHome();
  if (!d.state.home?.selector) {
    tapPage(d, 'home', 195, 754);
    d = await waitDiag('level map', (x) => x.state?.home?.selector === true, 5000);
  }
  return d;
}

async function playLevel(index) {
  let d = await openMap();
  const col = index % 5,
    row = Math.floor(index / 5);
  tapPage(d, 'home', 45 + col * 62 + 26, 170 + row * 64 + 24);
  return await waitBattle(index);
}

async function playMove(cell, label) {
  const before = await currentDiag();
  await command('start', { i: cell });
  const after = await waitDiag(
    label,
    (d) =>
      d.state?.attack === null &&
      (d.state?.moves < before.state.moves ||
        d.state?.won ||
        d.state?.over ||
        d.state?.hp < before.state.hp),
    14000
  );
  return after;
}

async function main() {
  const status = wechat('check_wechatide_status', ['--skill-version', '0.3.9']);
  if (status.result?.loginExpired) throw new Error('WeChat DevTools login expired');
  let d = await waitDiag('game loaded', (x) => x.state?.mode && x.homeLayout && x.garden, 90000);
  if (d.state.mode !== 'home') d = await returnHome();
  if (!d.state.levelProgress || d.state.levelProgress.unlocked !== 20) {
    throw new Error('This evidence run expects all 20 levels unlocked; current=' + JSON.stringify(d.state.levelProgress));
  }
  console.log('progress', JSON.stringify(d.state.levelProgress));

  // Home and the level selector.
  d = await waitDiag('stable home', (x) => x.state?.mode === 'home' && x.state?.home?.selector === false, 5000);
  shot('home', d);
  d = await openMap();
  shot('level-map', d);

  // Level 1: 7 boxes → 2 route taps leave 3 flowers and 4 boxes.
  await playLevel(0);
  d = await currentDiag();
  shot('level1-boxes-start', d);
  for (const cell of routes[0].slice(0, 2)) d = await playMove(cell, 'level1 move');
  shot('level1-boxes-mid-3-of-7', d);
  await returnHome();

  // Level 2: 9 ice → 3 route taps.
  await playLevel(1);
  d = await currentDiag();
  shot('level2-ice-start', d);
  for (const cell of routes[1].slice(0, 3)) d = await playMove(cell, 'level2 move');
  shot('level2-ice-mid', d);
  await returnHome();

  // Level 3: 3 fish → fourth move catches the first fish.
  await playLevel(2);
  d = await currentDiag();
  shot('level3-fish-start', d);
  for (const cell of routes[2].slice(0, 4)) d = await playMove(cell, 'level3 move');
  shot('level3-fish-mid', d);
  await returnHome();

  // Level 4: 0 → 44 / 90 after three route taps.
  await playLevel(3);
  d = await currentDiag();
  shot('level4-damage-start', d);
  for (const cell of routes[3].slice(0, 3)) d = await playMove(cell, 'level4 move');
  shot('level4-damage-44-of-90', d);
  await returnHome();

  // Level 5, normal route: first 9 moves reach 116/140 with all three fish
  // caught (已加 30), then the run finishes at 140/140 with bonus active.
  await playLevel(4);
  d = await currentDiag();
  shot('level5-mixed-start', d);
  for (let i = 0; i < 9; i++) d = await playMove(routes[4][i], 'level5 normal move');
  shot('level5-mixed-bonus-got', d);
  for (let i = 9; i < routes[4].length; i++) d = await playMove(routes[4][i], 'level5 normal move');
  if (!d.state.won || d.state.levelFish !== 3) throw new Error('level 5 normal route did not win with 3 fish');
  if (!d.state.victory?.ready) d = await waitDiag('victory ready', (x) => x.state?.victory?.ready, 4000);
  shot('level5-mixed-victory', d, 80);
  await returnHome();

  // Level 5, direct no-fish route: still at 0 fish when damage passes 100/140,
  // and the final win works without the optional bonus.
  await playLevel(4);
  d = await currentDiag();
  shot('level5-direct-start', d);
  for (let i = 0; i < 9; i++) d = await playMove(routes.l5NoFish[i], 'level5 direct move');
  if (d.state.levelFish !== 0) throw new Error('direct route collected fish too early');
  shot('level5-direct-mid-no-fish', d);
  for (let i = 9; i < routes.l5NoFish.length; i++) d = await playMove(routes.l5NoFish[i], 'level5 direct move');
  if (!d.state.won || d.state.levelFish !== 0) throw new Error('level 5 direct route did not win without fish');
  if (!d.state.victory?.ready) d = await waitDiag('victory ready', (x) => x.state?.victory?.ready, 4000);
  shot('level5-direct-victory', d, 80);
  await returnHome();

  // The 18-target two-row layouts on the real build.
  for (const [index, name] of [[16, 'level17-ice-18'], [18, 'level19-boxes-18']]) {
    await playLevel(index);
    d = await currentDiag();
    shot(name, d);
    await returnHome();
  }

  fs.writeFileSync(
    path.join(out, 'simulator-stages.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), project, mode: 'WeChat DevTools simulator (liteMode, optimize=false)', stages }, null, 2) + '\n'
  );
  // Keep the simulator in a benign state for the next run.
  await returnHome();
  console.log('WECHAT EVIDENCE OK:', Object.keys(stages).length, 'screenshots →', path.relative(process.cwd(), out));
}

main().catch((error) => {
  console.error('WECHAT EVIDENCE FAILED:', error.stack || error);
  process.exitCode = 1;
});
