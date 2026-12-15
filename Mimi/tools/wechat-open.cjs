#!/usr/bin/env node
// Open the built WeChat project in WeChat DevTools (simulator window).
const fs = require('node:fs');
const path = require('node:path');
const { project, wechatTool, ensureLogin } = require('./wechat-cli.cjs');

(async () => {
  if (!fs.existsSync(path.join(project, 'game.js'))) {
    console.error('build/wechatgame 不存在，请先运行：npm run build:wechat');
    process.exit(1);
  }
  const user = ensureLogin();
  const mode = process.argv.includes('--full') ? 'fullMode' : 'liteMode';
  console.log('登录账号：' + (user.loginUser?.nickName || 'unknown') + '；打开项目窗口 ' + project);
  const result = wechatTool('open_project_window', ['--project', project, '--window-mode', mode]);
  console.log('已打开：' + JSON.stringify(result.result));
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
