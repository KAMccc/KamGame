// Shared helper for calling the local WeChat DevTools `wechatide` CLI from
// Node scripts. Arguments are passed through an environment variable and
// PowerShell splatting so function sources and paths are not mangled by
// cmd.exe quoting.
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const project = path.join(root, 'build', 'wechatgame');
const client = process.env.WECHATIDE_CLIENT || 'DeepSeek';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

function wechatTool(name, args, timeout) {
  const res = tool(name, args, timeout);
  if (!res.json || res.json.ok === false) {
    const msg = res.json ? JSON.stringify(res.json).slice(0, 1200) : res.out.slice(0, 1200) || res.err.slice(0, 1200);
    throw new Error(name + ' failed: ' + msg);
  }
  return res.json;
}

function ensureLogin() {
  const status = wechatTool('check_wechatide_status', ['--skill-version', '0.3.9']);
  if (status.result.loginExpired) {
    throw new Error('微信开发者工具登录已过期，请先运行：wechatide -c ' + client + ' login --type window');
  }
  return status.result;
}

module.exports = { root, project, client, sleep, tool, wechatTool, ensureLogin };
