#!/usr/bin/env node
// One-click WeChat Mini Game build:
//   1. optional close of the WeChat DevTools project window (so the old build can be replaced)
//   2. Cocos Creator 3.8.8 CLI build (release, trimmed 2D engine, art subpackage)
//   3. copy the bundled OFL font into the code package
//   4. compress the art subpackage in place (post-build, keeps source art untouched)
//   5. audit main/total package size and key configuration, write a build report
//
// Usage:
//   node tools/build-wechat.cjs                  # full release build
//   node tools/build-wechat.cjs --skip-art       # skip art compression (debug only)
//   node tools/build-wechat.cjs --skip-build     # only re-run post-processing on existing build
//   node tools/build-wechat.cjs --allow-oversize # do not fail the size gate (dev only)
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const args = new Set(process.argv.slice(2));
const flags = {
  skipArt: args.has('--skip-art'),
  skipBuild: args.has('--skip-build'),
  allowOversize: args.has('--allow-oversize'),
  noClose: args.has('--no-close'),
};
const creator = process.env.COCOS_CREATOR || 'E:/CocosCreator/3.8.8/CocosCreator.exe';
const clientName = process.env.WECHATIDE_CLIENT || 'DeepSeek';
const buildDir = path.join(root, 'build', 'wechatgame');
const configPath = path.join(root, 'config', 'wechatgame.build.json');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version || '0.0.0';
const outputsDir = path.join(root, '..', 'outputs', 'Mimi');
const logDir = path.join(outputsDir, 'logs');
const reportDir = path.join(outputsDir, 'reports');
fs.mkdirSync(logDir, { recursive: true });
fs.mkdirSync(reportDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const logFile = path.join(logDir, 'wechat-build-' + stamp + '.log');
const lines = [];
function log(...parts) {
  const text = parts.join(' ');
  lines.push(text);
  console.log(text);
  fs.appendFileSync(logFile, text + '\n');
}
function fatalf(message) {
  log('FAIL: ' + message);
  process.exitCode = 1;
  throw new Error(message);
}

function closeWechatWindow() {
  if (flags.noClose) return;
  try {
    const cmd = ['wechatide', '-c', clientName, 'close_project_window', '--project', buildDir]
      .map((part) => (/[\s"]/.test(part) ? '"' + part.replace(/"/g, '\\"') + '"' : part))
      .join(' ');
    const result = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', cmd], {
      stdio: 'ignore',
      timeout: 20000,
      windowsHide: true,
    });
    log('close project window:', result.status === 0 ? 'requested' : 'not open/unavailable');
  } catch {
    log('close project window: skipped');
  }
}

function runCocosBuild() {
  if (!fs.existsSync(creator)) fatalf('Cocos Creator not found: ' + creator);
  closeWechatWindow();
  if (fs.existsSync(buildDir)) {
    let removed = false;
    let lastError = null;
    for (let attempt = 0; attempt < 12 && !removed; attempt++) {
      try {
        fs.rmSync(buildDir, { recursive: true, force: true });
        removed = true;
      } catch (error) {
        lastError = error;
        spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 700)']);
      }
    }
    if (!removed) fatalf('cannot remove old build (close WeChat DevTools window first): ' + (lastError && lastError.message));
  }
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE; // otherwise CocosCreator.exe runs as plain Node and rejects --project
  log('Cocos build:', creator, '--project', root, '--build', 'configPath=' + configPath);
  const started = Date.now();
  const result = spawnSync(
    creator,
    ['--project', root, '--build', 'configPath=' + configPath.replace(/\\/g, '/')],
    { env, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 15 * 60 * 1000 }
  );
  const out = result.stdout || '';
  const err = result.stderr || '';
  fs.writeFileSync(path.join(logDir, 'wechat-build-' + stamp + '.creator.log'), out + '\n--- STDERR ---\n' + err);
  log('Cocos exit:', result.status, 'in', ((Date.now() - started) / 1000).toFixed(1) + 's');
  if (err && /Read meta .* failed|Unexpected token|Invalid Bundle config ID|Error:/.test(err)) {
    log('Cocos stderr excerpt:\n' + err.split('\n').slice(0, 20).join('\n'));
  }
  if (result.status !== 0 && result.status !== 36) fatalf('Cocos build failed with exit code ' + result.status);
  if (!/build Task \(wechatgame\) Finished/.test(out) || !fs.existsSync(path.join(buildDir, 'game.js'))) {
    log('Cocos stdout tail:\n' + out.split('\n').slice(-20).join('\n'));
    fatalf('Cocos build did not produce build/wechatgame');
  }
  if (/Read meta .* failed|Invalid Bundle config ID/.test(out + err)) fatalf('Cocos build reported meta/bundle warnings; inspect ' + logFile);
}

function copyFont() {
  const src = path.join(root, 'assets-wechat', 'fonts', 'mimi-rounded-subset.ttf');
  if (!fs.existsSync(src)) fatalf('font file missing: ' + src);
  const fontsDir = path.join(buildDir, 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });
  fs.copyFileSync(src, path.join(fontsDir, 'mimi.ttf'));
  // TangYuan's OFL file carries upstream notices; LXGW is included because
  // the three glyphs missing from TangYuan (· ½ −) are merged from it.
  for (const name of ['LICENSE-MaoKenTangYuan.txt', 'OFL-LXGWWenKai.txt']) {
    const license = path.join(root, 'assets-wechat', 'fonts', name);
    if (!fs.existsSync(license)) fatalf('font license missing: ' + license);
    fs.copyFileSync(license, path.join(fontsDir, name));
  }
  log('font copied: fonts/mimi.ttf (' + fs.statSync(src).size + ' bytes) + OFL licenses');
}

function optimizeArt() {
  if (flags.skipArt) {
    log('art optimization skipped (--skip-art)');
    return;
  }
  const tool = path.join(__dirname, 'optimize-art.cjs');
  if (!fs.existsSync(tool)) fatalf('tools/optimize-art.cjs missing; run scripts/optimize-art or --skip-art');
  log('art optimization: node tools/optimize-art.cjs --build ' + buildDir);
  const result = spawnSync(process.execPath, [tool, '--build', buildDir], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: 10 * 60 * 1000,
  });
  if (result.stdout) log(result.stdout.trim());
  if (result.stderr) log(result.stderr.trim());
  if (result.status !== 0) fatalf('art optimization failed with exit code ' + result.status);
}

function normalizeConfig() {
  const configFile = path.join(buildDir, 'project.config.json');
  let config = {};
  try {
    config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  } catch {
    config = {};
  }
  config.description = '喵了个咪 · 四猫出击 微信小游戏项目配置';
  config.miniprogramRoot = './';
  config.compileType = 'game';
  config.projectname = 'mimi';
  config.libVersion = config.libVersion || 'widelyUsed';
  config.setting = {
    urlCheck: true,
    postcss: true,
    minified: true,
    newFeature: false,
    enhance: true,
    useIsolateContext: true,
    ...(config.setting || {}),
  };
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n', 'utf8');
  log('project.config.json normalized: appid=' + config.appid + ', compileType=game');
  if (!/^wx[0-9a-f]{16}$/.test(String(config.appid || ''))) fatalf('unexpected appid: ' + config.appid);

  const gameFile = path.join(buildDir, 'game.json');
  const game = JSON.parse(fs.readFileSync(gameFile, 'utf8'));
  game.deviceOrientation = 'portrait';
  if (!Array.isArray(game.subpackages) || !game.subpackages.some((s) => s.name === 'art')) {
    fatalf('game.json is missing the art subpackage');
  }
  fs.writeFileSync(gameFile, JSON.stringify(game, null, 4) + '\n', 'utf8');
  log('game.json verified: subpackages=' + JSON.stringify(game.subpackages));
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push({ path: full, size: fs.statSync(full).size });
  }
  return out;
}

function audit() {
  const files = walk(buildDir);
  const rel = (p) => path.relative(buildDir, p).replace(/\\/g, '/');
  const sub = files.filter((f) => rel(f.path).startsWith('subpackages/'));
  const main = files.filter((f) => !rel(f.path).startsWith('subpackages/'));
  const sum = (list) => list.reduce((n, f) => n + f.size, 0);
  const mainBytes = sum(main);
  const totalBytes = sum(files);
  const artFiles = files.filter((f) => rel(f.path).startsWith('subpackages/art/native/') && /\.(png|jpe?g)$/i.test(f.path));
  const artBytes = sum(artFiles);
  const big = [...files].sort((a, b) => b.size - a.size).slice(0, 8).map((f) => ({ file: rel(f.path), bytes: f.size }));
  const mainLimit = 4 * 1024 * 1024;
  const totalLimit = 30 * 1024 * 1024;
  const report = {
    time: new Date().toISOString(),
    version,
    appid: JSON.parse(fs.readFileSync(path.join(buildDir, 'project.config.json'), 'utf8')).appid,
    mainBytes,
    mainMiB: +(mainBytes / 1048576).toFixed(2),
    totalBytes,
    totalMiB: +(totalBytes / 1048576).toFixed(2),
    artBytes,
    artMiB: +(artBytes / 1048576).toFixed(2),
    artImages: artFiles.length,
    limits: { mainBytes: mainLimit, totalBytes: totalLimit },
    font: fs.existsSync(path.join(buildDir, 'fonts', 'mimi.ttf')),
    subpackages: JSON.parse(fs.readFileSync(path.join(buildDir, 'game.json'), 'utf8')).subpackages,
    largest: big,
    files: files.length,
  };
  fs.writeFileSync(path.join(reportDir, 'build-' + stamp + '.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(reportDir, 'build-latest.json'), JSON.stringify(report, null, 2) + '\n');
  log('--- package audit ---');
  log('version:', version, ' appid:', report.appid);
  log('main package:', report.mainMiB, 'MiB (limit 4 MiB)  files:', main.length);
  log('art subpackage:', report.artMiB, 'MiB, images:', artFiles.length);
  log('total package:', report.totalMiB, 'MiB (limit 30 MiB)  files:', files.length);
  log('largest files:', big.map((f) => f.file + '=' + (f.bytes / 1048576).toFixed(2) + 'MiB').join(', '));
  if (artFiles.length !== 22) fatalf('expected 22 art images in subpackage, found ' + artFiles.length);
  if (!report.font) fatalf('fonts/mimi.ttf missing');
  if (!flags.allowOversize) {
    if (mainBytes > mainLimit) fatalf('main package exceeds 4 MiB: ' + report.mainMiB + ' MiB');
    if (totalBytes > totalLimit) fatalf('total package exceeds 30 MiB: ' + report.totalMiB + ' MiB');
    if (totalBytes > 29 * 1024 * 1024) log('WARN: total package is close to the 30 MiB limit (' + report.totalMiB + ' MiB)');
  } else {
    log('WARN: size gate skipped (--allow-oversize)');
  }
  return report;
}

function main() {
  log('=== Mimi WeChat build', new Date().toISOString(), 'version', version, '===');
  require('./font-coverage.cjs').verify();
  if (!flags.skipBuild) runCocosBuild();
  else if (!fs.existsSync(path.join(buildDir, 'game.js'))) fatalf('no existing build to post-process');
  copyFont();
  optimizeArt();
  normalizeConfig();
  const report = audit();
  log('BUILD OK ->', buildDir);
  log('report:', path.join(reportDir, 'build-latest.json'));
  log('log:', logFile);
}
try {
  main();
} catch (error) {
  if (!process.exitCode) process.exitCode = 1;
  console.error('BUILD FAILED:', error.message);
}
