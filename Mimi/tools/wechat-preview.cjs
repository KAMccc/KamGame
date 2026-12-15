#!/usr/bin/env node
// Generate a phone preview for the built mini game.
//   node tools/wechat-preview.cjs          -> push preview to the developer's WeChat (auto_preview)
//   node tools/wechat-preview.cjs --qr     -> create a preview QR code (window + PNG under outputs/Mimi)
//   node tools/wechat-preview.cjs --qr --window-only
const fs = require('node:fs');
const path = require('node:path');
const { root, project, wechatTool, ensureLogin } = require('./wechat-cli.cjs');

(async () => {
  if (!fs.existsSync(path.join(project, 'game.js'))) {
    console.error('build/wechatgame 不存在，请先运行：npm run build:wechat');
    process.exit(1);
  }
  const user = ensureLogin();
  console.log('登录账号：' + (user.loginUser?.nickName || 'unknown'));
  const qr = process.argv.includes('--qr');
  if (qr) {
    const outDir = path.join(root, '..', 'outputs', 'Mimi', 'preview');
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, 'mimi-preview-qr.png');
    const args = ['--project', project, '--qr-output', file];
    if (!process.argv.includes('--window-only')) args.push('--qr-format', 'window');
    const result = wechatTool('create_preview_qrcode', args);
    console.log(JSON.stringify(result.result, null, 2));
    console.log('预览二维码：' + file);
    console.log('预览码有效期约 25 分钟，请用微信扫码；过期后重新运行本命令。');
  } else {
    const result = wechatTool('auto_preview', ['--project', project]);
    console.log(JSON.stringify(result.result, null, 2));
    console.log('已请求推送到开发者微信；请在手机上打开收到的预览消息。');
  }
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
