#!/usr/bin/env node
/**
 * Verify a post-build art replacement (thin Node wrapper around tools/verify-art.py).
 *
 *   node tools/verify-art.cjs --build E:\KamGame\Mimi\build\wechatgame
 *
 * Checks 22/22 keys, sha256 vs the optimized set, pixel dimensions, alpha coverage/error,
 * 1x/2x rendered PSNR/SSIM/edge metrics, budget and writes comparison sheets + JSON report.
 * Requires Python 3 + Pillow/numpy (auto-detected: MIMI_PYTHON, DSH bundled Python, python).
 * Options: --src <assets/art> --art <assets-wechat/art> --out <verify dir> --no-sheets --json <path>
 */
'use strict';
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
const candidates = [
  process.env.MIMI_PYTHON,
  'C:/Users/Administrator/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe',
  'python',
  'python3',
].filter(Boolean);
let py = null;
for (const c of candidates) {
  const r = spawnSync(c, ['-c', 'import PIL, numpy; print("ok")'], { encoding: 'utf8' });
  if (r.status === 0 && /ok/.test(r.stdout || '')) {
    py = c;
    break;
  }
}
if (!py) {
  console.error('ERROR: Python 3 with Pillow + numpy is required for pixel checks. Set MIMI_PYTHON or install Pillow.');
  process.exit(1);
}
const r = spawnSync(py, [path.join(__dirname, 'verify-art.py'), ...args], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
