#!/usr/bin/env node
// Runtime check for the review/release WeChat build opened in DevTools.
// It verifies that the 提审/发布 artifact stays diagnostic-free in the develop
// environment: no global alias in the automation context, no diagnostic storage
// keys written, and a queued mimi.cmd is never answered.
//
//   node tools/wechat-release-check.cjs [--build build/wechatgame-release]
//
// This never uploads, submits for review or publishes anything. It only opens
// the local simulator project window and inspects the local storage bridge.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { root, tool, wechatTool, sleep } = require('./wechat-cli.cjs');

const argv = process.argv.slice(2);
function argValue(name) {
  const inline = argv.find((a) => a.startsWith('--' + name + '='));
  if (inline) return inline.slice(name.length + 3);
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : undefined;
}
const project = path.resolve(root, argValue('build') || path.join('build', 'wechatgame-release'));
const buildInfoFile = path.join(path.dirname(project), path.basename(project) + '.buildinfo.json');
const outputs = path.join(root, '..', 'outputs', 'Mimi', 'release-check');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const screens = path.join(outputs, 'screens-' + stamp);
const reportFile = path.join(outputs, 'report-' + stamp + '.json');
fs.mkdirSync(screens, { recursive: true });
const lockFile = path.join(root, '..', 'outputs', 'Mimi', 'wechat-test', '.wechat-test.lock');

async function acquireTestLock(timeout = 15 * 60 * 1000) {
  const started = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(path.dirname(lockFile), { recursive: true });
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: Date.now(), tool: 'wechat-release-check' }));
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
      console.log('waiting for running WeChat automation (pid ' + owner.pid + ') ...');
      await sleep(2000);
    }
  }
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

function storageRemove(keys) {
  return evaluate(
    'function(){' + jsLiteral(keys) + '.forEach(function(k){try{wx.removeStorageSync(k)}catch(e){}});return true;}'
  );
}

function storageSet(key, value) {
  return evaluate('function(){wx.setStorageSync(' + jsLiteral(key) + ',' + jsLiteral(value) + ');return true;}');
}

const DIAGNOSTIC_KEYS = ['mimi.cmd', 'mimi.cmdResult', 'mimi.diag', 'mimi.trace', 'mimi.errors'];
const results = { startedAt: new Date().toISOString(), project, screens, checks: [], warnings: [] };
function check(name, ok, detail) {
  results.checks.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  ' + JSON.stringify(detail).slice(0, 300) : ''));
  if (!ok) results.failures = (results.failures || 0) + 1;
}

const snapshotSource = [
  'function(){',
  "var env='unknown';",
  'try{env=wx.getAccountInfoSync().miniProgram.envVersion;}catch(e){}',
  'var keys=[];',
  'try{keys=wx.getStorageInfoSync().keys||[];}catch(e){}',
  'var globals={};',
  "try{globals.globalThis=typeof __MIMI__!=='undefined';}catch(e){globals.globalThis='error';}",
  "try{globals.wx=typeof wx.__MIMI__!=='undefined';}catch(e){globals.wx='error';}",
  "try{globals.GameGlobal=typeof GameGlobal!=='undefined'&&typeof GameGlobal.__MIMI__!=='undefined';}catch(e){globals.GameGlobal='error';}",
  "try{globals.window=typeof window!=='undefined'&&typeof window.__MIMI__!=='undefined';}catch(e){globals.window='error';}",
  'function value(key){try{var v=wx.getStorageSync(key);return v===\'\'||typeof v===\'undefined\'?null:v;}catch(e){return null;}}',
  'return{',
  'env:env,globals:globals,keys:keys,',
  'diagnosticKeys:keys.filter(function(k){return /^mimi\\.(diag|cmd|cmdResult|trace|errors)$/.test(k);}),',
  "diag:value('mimi.diag'),errors:value('mimi.errors'),trace:value('mimi.trace'),cmdResult:value('mimi.cmdResult')",
  '};}',
].join('');

let shotSeq = 0;
async function shot(name) {
  const file = path.join(screens, String(++shotSeq).padStart(2, '0') + '-' + name + '.jpg');
  const res = wechatTool('simulator_screenshot', ['--project', project, '--path', file]);
  return { file, width: res.result.imageWidth, height: res.result.imageHeight };
}

function fileHash(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

// A cold DevTools project window may still show a black frame or the Cocos
// splash screen for tens of seconds after open_project_window returns. Wait for
// a real rendered frame before touching diagnostics or the player flow.
async function waitForRendered(label, timeoutMs, previousHash) {
  const started = Date.now();
  let last = null;
  for (;;) {
    const file = path.join(screens, 'wait-' + label + '.jpg');
    const res = wechatTool('simulator_screenshot', ['--project', project, '--path', file]);
    const size = fs.statSync(file).size;
    const hash = fileHash(file);
    last = { file, size, hash, width: res.result.imageWidth, height: res.result.imageHeight };
    const changed = !previousHash || hash !== previousHash;
    if (size >= 20000 && changed) return { ...last, waitedMs: Date.now() - started };
    if (Date.now() - started >= timeoutMs) {
      throw new Error('timed out waiting for rendered ' + label + ' frame; last=' + JSON.stringify(last));
    }
    await sleep(2000);
  }
}

(async () => {
  if (!fs.existsSync(path.join(project, 'game.js'))) {
    throw new Error('release build missing: ' + project + ' (run npm run release:wechat)');
  }
  if (!fs.existsSync(buildInfoFile)) throw new Error('build info missing: ' + buildInfoFile);
  const buildInfo = JSON.parse(fs.readFileSync(buildInfoFile, 'utf8'));
  if (buildInfo.variant !== 'release' || buildInfo.diagnostics !== false) {
    throw new Error('not a review/release build: ' + JSON.stringify(buildInfo));
  }
  results.buildInfo = buildInfo;
  await acquireTestLock();
  const status = wechatTool('check_wechatide_status', ['--skill-version', '0.3.9']);
  if (status.result.loginExpired) throw new Error('WeChat DevTools login expired; run wechatide login first');
  check('WeChat DevTools logged in', status.result.loginExpired === false, status.result.loginUser?.nickName);

  try {
    tool('close_project_window', ['--project', project], 20000);
    await sleep(3000);
    wechatTool('open_project_window', ['--project', project, '--window-mode', 'liteMode']);
    // Cold DevTools window: engine + art subpackage compile/load.
    results.openedAt = new Date().toISOString();
    const launchFrame = await waitForRendered('launch', 150000);
    results.launchReady = launchFrame;
    results.launchShot = await shot('launch');

    await storageRemove(DIAGNOSTIC_KEYS);
    // Give a hypothetical dev build time to republish its 1.5s diag interval.
    await sleep(2500);
    const initial = await evaluate(snapshotSource);
    results.initial = initial;
    check('review build runs in WeChat develop environment', initial.env === 'develop', initial.env);
    check('review build installs no __MIMI__ global alias', !initial.globals.globalThis && !initial.globals.wx, initial.globals);
    check('review build writes no diagnostic storage keys', initial.diagnosticKeys.length === 0, initial.diagnosticKeys);
    check('review build has no mimi.diag output', initial.diag === null, initial.diag);
    check('review build has no mimi.errors output', initial.errors === null, initial.errors);

    // Queue a command through the dev-only storage bridge. A dev build would
    // answer within ~250ms; the release build must ignore it forever.
    await storageSet('mimi.cmd', { id: 'release-check-' + Date.now(), action: 'inspect' });
    await sleep(2500);
    const afterCommand = await evaluate(snapshotSource);
    results.afterCommand = afterCommand;
    check(
      'queued mimi.cmd is not polled or answered',
      afterCommand.cmdResult === null && afterCommand.diag === null && afterCommand.diagnosticKeys.length <= 1,
      { cmdResult: afterCommand.cmdResult, diagnosticKeys: afterCommand.diagnosticKeys }
    );
    check('queued mimi.cmd result file absent', afterCommand.cmdResult === null, afterCommand.cmdResult);
    await storageRemove(['mimi.cmd']);

    // Real player touch: launch page -> home. This also proves the release
    // package is interactive while diagnostics are off.
    wechatTool('automation_game_action', [
      '--project', project,
      '--action', 'tap',
      '--x', '195',
      '--y', '617.5',
      '--wait', '0.08',
    ]);
    const homeFrame = await waitForRendered('home', 30000, launchFrame.hash);
    results.homeReady = homeFrame;
    results.homeShot = await shot('home-after-launch');
    await sleep(2500);
    const afterTouch = await evaluate(snapshotSource);
    results.afterTouch = afterTouch;
    check('normal launch tap does not create diagnostic storage', afterTouch.diagnosticKeys.length === 0, afterTouch.diagnosticKeys);
    check('normal launch tap writes no mimi.diag', afterTouch.diag === null, afterTouch.diag);

    const consoleRes = tool('get_simulator_console', ['--project', project, '--command', 'grep -in error']);
    const consoleText = consoleRes.json?.result || '';
    results.console = { ok: consoleRes.json?.ok === true, text: String(consoleText).slice(0, 2000) };
    check('simulator console has no error lines', consoleRes.json?.ok === true && !/error/i.test(String(consoleText)), results.console);
  } finally {
    try {
      tool('close_project_window', ['--project', project], 20000);
    } catch {
      /* best effort */
    }
  }

  results.finishedAt = new Date().toISOString();
  results.summary = { checks: results.checks.length, failures: results.failures || 0 };
  fs.writeFileSync(reportFile, JSON.stringify(results, null, 2) + '\n', 'utf8');
  console.log('--- summary ---');
  console.log(JSON.stringify(results.summary, null, 2));
  console.log('report:', reportFile);
  if (results.failures) process.exitCode = 1;
})().catch((error) => {
  console.error('RELEASE CHECK CRASHED:', error.stack || error);
  process.exit(1);
});
