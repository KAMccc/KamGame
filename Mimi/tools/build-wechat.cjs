#!/usr/bin/env node
// One-click WeChat Mini Game build:
//   1. optional close of the WeChat DevTools project window (so the old build can be replaced)
//   2. Cocos Creator 3.8.8 CLI build (release, trimmed 2D engine, art subpackage)
//   3. copy the bundled OFL font into the code package
//   4. compress the art subpackage in place (post-build, keeps source art untouched)
//   5. audit main/total package size and key configuration, write a build report
//
// Usage:
//   node tools/build-wechat.cjs                  # dev/experience build (diagnostics on) -> build/wechatgame
//   node tools/build-wechat.cjs --release        # review/release build (diagnostics off) -> build/wechatgame-release
//   node tools/build-wechat.cjs --skip-art       # skip art compression (debug only)
//   node tools/build-wechat.cjs --skip-build     # only re-run post-processing on existing build
//   node tools/build-wechat.cjs --allow-oversize # do not fail the size gate (dev only)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { materialize, FORBIDDEN_RELEASE_TOKENS, DEV_REQUIRED_TOKENS } = require('./build-variant.cjs');

const root = path.resolve(__dirname, '..');
const CADPA_SHA256 = '9307e1edff62fa2b571ab6fda03c0b4dfb8a42fe7f59413c5ee72aa8d233a631';
function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
const argv = process.argv.slice(2);
const args = new Set(argv);
function readVariant() {
  const inline = argv.find((arg) => arg.startsWith('--variant='));
  if (inline) return inline.slice('--variant='.length);
  const index = argv.indexOf('--variant');
  if (index >= 0) return argv[index + 1];
  return args.has('--release') ? 'release' : 'dev';
}
const variant = readVariant();
if (variant !== 'dev' && variant !== 'release') {
  console.error('unknown build variant: ' + variant + ' (expected dev or release)');
  process.exit(1);
}
const flags = {
  skipArt: args.has('--skip-art'),
  skipBuild: args.has('--skip-build'),
  allowOversize: args.has('--allow-oversize'),
  noClose: args.has('--no-close'),
};
const creator = process.env.COCOS_CREATOR || 'E:/CocosCreator/3.8.8/CocosCreator.exe';
const clientName = process.env.WECHATIDE_CLIENT || 'DeepSeek';
const outputName = variant === 'release' ? 'wechatgame-release' : 'wechatgame';
const buildDir = path.join(root, 'build', outputName);
const buildInfoFile = path.join(root, 'build', outputName + '.buildinfo.json');
const baseConfigPath = path.join(root, 'config', 'wechatgame.build.json');
function variantConfigPath() {
  if (variant === 'dev') return baseConfigPath;
  const dir = path.join(root, 'temp', 'builder-config');
  fs.mkdirSync(dir, { recursive: true });
  const base = JSON.parse(fs.readFileSync(baseConfigPath, 'utf8'));
  base.outputName = outputName;
  const file = path.join(dir, 'wechatgame-release.build.json');
  fs.writeFileSync(file, JSON.stringify(base, null, 2) + '\n', 'utf8');
  return file;
}
const configPath = variantConfigPath();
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
  try {
    fs.rmSync(buildInfoFile, { force: true });
  } catch {
    /* ignore */
  }
  log('Cocos build:', creator, '--project', root, '--build', 'configPath=' + configPath);
  const started = Date.now();
  // Materialize the chosen variant under assets/scripts only while Cocos reads
  // the source tree; always restore the dev sources afterwards.
  materialize(variant);
  try {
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
    const finishedTask = new RegExp(
      'build Task \\(' + outputName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\) Finished'
    );
    if (!finishedTask.test(out) || !fs.existsSync(path.join(buildDir, 'game.js'))) {
      log('Cocos stdout tail:\n' + out.split('\n').slice(-20).join('\n'));
      fatalf('Cocos build did not produce build/' + outputName);
    }
    if (/Read meta .* failed|Invalid Bundle config ID/.test(out + err)) fatalf('Cocos build reported meta/bundle warnings; inspect ' + logFile);
  } finally {
    materialize('dev');
  }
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
  const scriptText = files
    .filter((f) => rel(f.path).startsWith('assets/') && /\.(js|json)$/i.test(rel(f.path)))
    .map((f) => fs.readFileSync(f.path, 'utf8'))
    .join('\n');
  const forbiddenDiagnostics =
    variant === 'release' ? FORBIDDEN_RELEASE_TOKENS.filter((token) => scriptText.includes(token)) : [];
  const missingDiagnostics =
    variant === 'dev' ? DEV_REQUIRED_TOKENS.filter((token) => !scriptText.includes(token)) : [];
  const mainLimit = 4 * 1024 * 1024;
  const totalLimit = 30 * 1024 * 1024;
  // Launch page art: 7 native UUIDs come from tools/launch-ui-art.manifest.json
  // (separate from assets-wechat/manifest.json, which only covers the 27
  // originals). After optimize-art the build natives must equal the
  // pre-compressed assets/art/launch bytes and CADPA 8+ must stay the raw
  // original SHA-256. --skip-art is debug-only, so its hash checks are reported
  // but not enforced.
  const launchManifestFile = path.join(__dirname, 'launch-ui-art.manifest.json');
  if (!fs.existsSync(launchManifestFile)) fatalf('tools/launch-ui-art.manifest.json missing — run node tools/launch-ui-art.cjs');
  const launchManifest = JSON.parse(fs.readFileSync(launchManifestFile, 'utf8'));
  const launchEntries = Object.entries(launchManifest.images || {});
  if (!launchEntries.length) fatalf('tools/launch-ui-art.manifest.json has no images — run node tools/launch-ui-art.cjs');
  const launchByUuid = new Map(launchEntries.map(([key, entry]) => [entry.uuid, { key, ...entry }]));
  const launchNativeByUuid = new Map();
  for (const f of artFiles) {
    const uuid = path.basename(f.path).replace(/\.(png|jpe?g)$/i, '');
    if (launchByUuid.has(uuid)) launchNativeByUuid.set(uuid, f.path);
  }
  const launchCadpaEntry = launchEntries.find(([, entry]) => entry.cadpa);
  if (!launchCadpaEntry) fatalf('launch manifest has no CADPA 8+ entry');
  const launchCadpaNative = launchNativeByUuid.get(launchCadpaEntry[1].uuid);
  if (!launchCadpaNative) fatalf('CADPA 8+ native missing from art subpackage (' + launchCadpaEntry[1].uuid + ')');
  const launchCadpaSha = sha256File(launchCadpaNative);
  const launchHashMismatches = [];
  if (!flags.skipArt) {
    for (const [, entry] of launchEntries) {
      const nat = launchNativeByUuid.get(entry.uuid);
      if (!nat) continue;
      const cur = sha256File(nat);
      if (cur !== entry.outputSha256) launchHashMismatches.push(entry.file + ' (' + cur.slice(0, 12) + ' != ' + String(entry.outputSha256).slice(0, 12) + ')');
    }
    if (launchCadpaSha !== CADPA_SHA256 || launchCadpaSha !== launchCadpaEntry[1].outputSha256) {
      fatalf('CADPA 8+ build native hash mismatch: ' + launchCadpaSha + ' (expected ' + CADPA_SHA256 + ')');
    }
    if (launchHashMismatches.length) fatalf('launch native hash mismatch (run optimize-art / rebuild): ' + launchHashMismatches.join('; '));
  }
  const launchInfo = {
    manifest: 'tools/launch-ui-art.manifest.json',
    expected: launchEntries.length,
    actual: launchNativeByUuid.size,
    hashesVerified: !flags.skipArt,
    keys: launchEntries.map(([key]) => key),
    cadpa: {
      key: launchCadpaEntry[0],
      uuid: launchCadpaEntry[1].uuid,
      expectedSha256: CADPA_SHA256,
      sha256: launchCadpaSha,
      verified: launchCadpaSha === CADPA_SHA256,
    },
  };
  const report = {
    time: new Date().toISOString(),
    version,
    variant,
    outputName,
    diagnostics: {
      enabled: variant === 'dev',
      forbiddenReleaseTokensFound: forbiddenDiagnostics,
      missingDevTokens: missingDiagnostics,
    },
    appid: JSON.parse(fs.readFileSync(path.join(buildDir, 'project.config.json'), 'utf8')).appid,
    mainBytes,
    audio: require('./audio.cjs').verify(buildDir),
    mainMiB: +(mainBytes / 1048576).toFixed(2),
    totalBytes,
    totalMiB: +(totalBytes / 1048576).toFixed(2),
    artBytes,
    artMiB: +(artBytes / 1048576).toFixed(2),
    artImages: artFiles.length,
    launchImages: launchInfo.actual,
    launch: launchInfo,
    limits: { mainBytes: mainLimit, totalBytes: totalLimit },
    font: fs.existsSync(path.join(buildDir, 'fonts', 'mimi.ttf')),
    subpackages: JSON.parse(fs.readFileSync(path.join(buildDir, 'game.json'), 'utf8')).subpackages,
    largest: big,
    files: files.length,
  };
  fs.writeFileSync(path.join(reportDir, 'build-' + stamp + '.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(reportDir, 'build-latest.json'), JSON.stringify(report, null, 2) + '\n');
  log('--- package audit ---');
  log('version:', version, ' variant:', variant, ' appid:', report.appid);
  log(
    'diagnostics:',
    variant === 'release' ? 'OFF (build-time release variant)' : 'ON (dev/experience variant)',
    variant === 'release'
      ? 'release forbidden tokens: ' + (forbiddenDiagnostics.join(', ') || 'none')
      : 'dev tokens present ' + DEV_REQUIRED_TOKENS.length + '/' + DEV_REQUIRED_TOKENS.length
  );
  log('main package:', report.mainMiB, 'MiB (limit 4 MiB)  files:', main.length);
  let mapleImageCount = 0;
  try {
    mapleImageCount = Object.keys(require('./maple-ui-art.manifest.json').sprites || {}).length;
  } catch {
    mapleImageCount = 0;
  }
  log('art subpackage:', report.artMiB, 'MiB, images:', artFiles.length, `(27 original + ${mapleImageCount} maple + ${launchInfo.actual} launch)`);
  log(
    'launch art:',
    launchInfo.actual + '/' + launchInfo.expected,
    '| CADPA',
    launchInfo.cadpa.verified ? 'SHA OK' : 'SHA MISMATCH',
    '| hashes',
    launchInfo.hashesVerified ? 'verified' : 'skipped (--skip-art, debug only)'
  );
  log('total package:', report.totalMiB, 'MiB (limit 30 MiB)  files:', files.length);
  log('largest files:', big.map((f) => f.file + '=' + (f.bytes / 1048576).toFixed(2) + 'MiB').join(', '));
  if (artFiles.length !== 27 + mapleImageCount + launchInfo.expected)
    fatalf(
      `expected ${27 + mapleImageCount + launchInfo.expected} art images in subpackage (27 original + ${mapleImageCount} 枫林 UI + ${launchInfo.expected} launch), found ` +
        artFiles.length
    );
  if (launchInfo.actual !== launchInfo.expected) fatalf(`expected ${launchInfo.expected} launch art images in subpackage, found ` + launchInfo.actual);
  if (!report.font) fatalf('fonts/mimi.ttf missing');
  if (forbiddenDiagnostics.length) fatalf('release build still contains diagnostic tokens: ' + forbiddenDiagnostics.join(', '));
  if (missingDiagnostics.length) fatalf('dev build is missing diagnostic tokens: ' + missingDiagnostics.join(', '));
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
  log('=== Mimi WeChat build', new Date().toISOString(), 'variant', variant, 'version', version, '===');
  require('./font-coverage.cjs').verify();
  if (!flags.skipBuild) runCocosBuild();
  else if (!fs.existsSync(path.join(buildDir, 'game.js'))) fatalf('no existing build to post-process');
  copyFont();
  optimizeArt();
  require('./audio.cjs').install(buildDir);
  normalizeConfig();
  const report = audit();
  fs.writeFileSync(
    buildInfoFile,
    JSON.stringify(
      {
        variant,
        diagnostics: variant === 'dev',
        outputName,
        version,
        artifact: path.relative(root, buildDir).replace(/\\/g, '/'),
        time: new Date().toISOString(),
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
  log('build variant:', variant, '| diagnostics:', variant === 'dev' ? 'on' : 'off', '| artifact: build/' + outputName);
  log('build info:', buildInfoFile);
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
