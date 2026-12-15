#!/usr/bin/env node
// Automated WeChat DevTools simulator regression for Mimi.
//
//   node tools/wechat-test.cjs
//   node tools/wechat-test.cjs --garden-only   (HUD, boosters, victory, next wave)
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

const root = path.resolve(__dirname, '..');
const project = path.join(root, 'build', 'wechatgame');
const client = process.env.WECHATIDE_CLIENT || 'DeepSeek';
const outputs = path.join(root, '..', 'outputs', 'Mimi', 'wechat-test');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const screens = path.join(outputs, 'screens-' + stamp);
fs.mkdirSync(screens, { recursive: true });
const reportFile = path.join(outputs, 'report-' + stamp + '.json');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const res = tool(name, args);
  if (!res.json || res.json.ok === false) {
    const msg = res.json ? JSON.stringify(res.json).slice(0, 600) : res.out.slice(0, 600) || res.err.slice(0, 600);
    throw new Error(name + ' failed: ' + msg);
  }
  return res.json;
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
  await storageSet('mimi.cmd', { id, action, ...extra });
  const result = await waitFor('command ' + action, async () => {
    const r = storageGet('mimi.cmdResult');
    return r && r.id === id ? r : null;
  }, timeout, 150);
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

let shotSeq = 0;
const imageHashes = new Map();
const capturesOnly = process.argv.includes('--screens-only');
async function shot(name) {
  const file = path.join(screens, String(++shotSeq).padStart(2, '0') + '-' + name + '.jpg');
  const res = wechatTool('simulator_screenshot', ['--project', project, '--path', file]);
  const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const duplicate = imageHashes.get(hash);
  if (duplicate) {
    check('fresh screenshot ' + name, false, {duplicate, file, reason: 'DevTools returned a cached frame; foreground simulator and rerun --screens-only'});
  }
  imageHashes.set(hash,name);
  return { file, width: res.result.imageWidth, height: res.result.imageHeight, sha256:hash };
}

const results = { startedAt: new Date().toISOString(), project, checks: [], shots: [], perf: [], attacks: [] };
function check(name, ok, detail) {
  results.checks.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  ' + JSON.stringify(detail).slice(0, 160) : ''));
  if (!ok) results.failures = (results.failures || 0) + 1;
}

(async () => {
  console.log('=== Mimi WeChat simulator test ===');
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
  }
  const first = await waitDiag(
    'game loaded',
    (d) => d.state && d.layout && d.state.now > 1500 && typeof d.font === 'string' && d.time > (capturesOnly ? Date.now() - 6000 : openedAt - 500),
    90000
  );
  await storageRemove(['mimi.cmd', 'mimi.cmdResult', 'mimi.trace', 'mimi.errors']);
  const layout = first.layout;
  const g=first.garden;
  const toLegacy=(x,y)=>[(x-layout.content.left)/layout.content.scale,(y-layout.content.top)/layout.content.scale];
  const hudPoint=(x,y)=>toLegacy(g.x0+x*g.u,y*g.u);
  const gridPoint=i=>toLegacy((g.board.x+(36+i%9*56)*g.board.sx)*g.w/520,(g.board.y+(442+Math.floor(i/9)*56)*g.board.sy)*g.h/1024);
  const openPreview=async()=>{await command('key',{code:'p'});return waitDiag('preview mode',d=>d.state.showing===true,5000)};
  check('garden HUD clears capsule',!g.capsule||g.hud*g.u>=g.capsule.bottom,g.hud);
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

  const toCanvas = (dx, dy) => [layout.content.left + dx * layout.content.scale, layout.content.top + dy * layout.content.scale];
  const tapDesign = (dx, dy) => {
    const [x, y] = toCanvas(dx, dy);
    tapCanvas(x, y);
  };
  const tapRetry = async (dx, dy, label, predicate, timeout = 5000) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      tapDesign(dx, dy);
      try {
        return await waitDiag(label, predicate, timeout);
      } catch {
        /* retry once: the first touch after a cold project window can be lost */
      }
    }
    throw new Error('touch did not take effect: ' + label);
  };

  async function captureUltimates() {
    // ---- Dedicated mid-attack captures for the four full-screen ultimates ----
    for (let cat = 0; cat < 4; cat++) {
      if (!(await diag()).state.showing) {
        await openPreview();
      }
      await tapRetry(68 + 127 * cat, 878, 'select capture cat', (d) => d.state.active === cat);
      await command('holdUltimate', {cat});
      try {
        tapDesign(462, 928);
        const live = await waitDiag('frozen ultimate frame', d => d.captured === cat &&
          d.state.attack?.k === 4 && d.state.attack.cat === cat && d.state.showing, 8500);
        results.shots.push(await shot('ultimate-live-' + (cat + 1)));
        check('captured 10+ ' + NAMES[cat][4], live.captured === cat && (await diag()).captured === cat, {cat});
      } finally {
        await command('releaseHold');
      }
    }
  }
  async function checkPause() {
    // ---- Pause / resume ----
    await command('snapshot');
    const paused = await tapRetry(...hudPoint(34,g.hud+20), 'pause', (d) => d.state.paused === true, 4000);
    check('pause button pauses', paused.state.paused === true, {});
    results.shots.push(await shot('paused'));
    const resumed = await tapRetry(260, 500, 'resume', (d) => d.state.paused === false, 4000);
    check('tap resumes from pause', resumed.state.paused === false, {});
  }
  async function checkGarden(){
    // Real board controls. Wait for the stock change even if a short attack
    // has already ended by the time the DevTools bridge reports the tap.
    await command('init',{free:true});
    const initial=await diag();
    const before=initial.state.board.slice().sort().join();
    const useTool=(i,predicate)=>tapRetry(...hudPoint(54+94*i,g.tools+30),'tool '+i,predicate);
    const shuffled=await useTool(0,d=>d.state.stock[0]===2);
    check('shuffle keeps cat counts',shuffled.state.board.slice().sort().join()===before,shuffled.state.stock);
    let remaining=60;
    for(const [tool,cell] of [[1,80],[2,40],[3,0],[2,8],[3,72]]){
      const selected=await useTool(tool,d=>d.state.tool===tool);
      const count=selected.state.stock[tool];
      await tapRetry(...gridPoint(cell),'use booster '+tool,d=>d.state.stock[tool]===count-1);
      const result=await waitDiag('resolve booster',d=>!d.state.attack);
      remaining=Math.max(0,remaining-(tool===1?4:18));
      check('booster '+tool+' on cell '+cell,result.state.hp===remaining&&result.state.tool===-1,result.state.hp);
      if(remaining===20)results.shots.push(await shot('garden-mid'));
    }
    const win=await waitDiag('garden win',d=>d.state.won);
    check('full bloom wins',win.state.hp===0,win.state.stock);
    results.shots.push(await shot('garden-win'));
    const next=await tapRetry(...hudPoint(284,g.ground-30*g.battleScale/.82),'next wave',d=>!d.state.won&&d.state.hp===60);
    check('next wave restocks',next.state.stock.join()==='3,3,2,2',next.state.stock);
  }
  if(process.argv.includes('--garden-only')){
    await command('init',{free:true});
    results.shots.push(await shot('home'));
    await checkGarden();
    await checkPause();
    const latest=await diag();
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
    results.shots.push(await shot('home'));
    await captureUltimates();
    await tapRetry(324,995,'back to board',d=>d.state.showing===false);
    await checkPause();
    results.finishedAt = new Date().toISOString();
    fs.writeFileSync(reportFile, JSON.stringify(results,null,2)+'\n');
    console.log('capture report:', reportFile);
    if (results.failures) process.exitCode = 1;
    return;
  }
  results.shots.push(await shot('home'));

  // ---- Preview mode: 4 cats x 5 tiers through real touches ----
  const preview = await openPreview();
  check('development hotkey opens 招式预览', preview.state.showing === true, { stage: preview.state.stage });

  for (let cat = 0; cat < 4; cat++) {
    // Selecting a cat in preview re-runs the current tier. Wait for that attack to settle first.
    const before = await tapRetry(68 + 127 * cat, 878, 'select cat ' + cat, (d) => d.state.active === cat);
    check('cat switch ' + (cat + 1) + '/4', before.state.active === cat, { cat, active: before.state.active });
    await command('snapshot');
    await waitDiag('settle after cat switch', (d) => d.state.attack === null, 6000);

    for (let stage = 0; stage < 5; stage++) {
      await command('resetPerf');
      const afterTap = await tapRetry(
        58 + 101 * stage,
        928,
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
  let boardDiag = await tapRetry(324, 995, 'back to board', (d) => d.state.showing === false && Array.isArray(d.state.board));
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

  // ---- Sound toggle + persistence ----
  await command('snapshot');
  let d = await diag();
  const beforeSound = d.state.sound;
  const muted = await tapRetry(...hudPoint(87,g.hud+20), 'mute', (x) => x.state.sound === !beforeSound, 4000);
  const stored = storageGet('mimi.sound');
  check('mute button toggles sound', muted.state.sound === !beforeSound, { before: beforeSound, after: muted.state.sound });
  check('mute setting persisted to storage', stored === !beforeSound, { stored });
  const unmuted = await tapRetry(...hudPoint(87,g.hud+20), 'unmute', (x) => x.state.sound === beforeSound, 4000);
  check('sound toggle restores', unmuted.state.sound === beforeSound, { sound: unmuted.state.sound });

  await checkGarden();

  // ---- Audio + errors ----
  d = await command('snapshot').then(() => diag());
  check('WebAudio context created after first touch', d.audio && d.audio.created === true && d.audio.disabled === false, d.audio);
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
});
