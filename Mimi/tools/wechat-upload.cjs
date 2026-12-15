#!/usr/bin/env node
// Upload the built package as a WeChat development/experience version.
// Requires the user's explicit approval (this is the "开发体验版" step).
//   node tools/wechat-upload.cjs [--version 1.0.0] [--desc "..."] [--poll]
const fs = require('node:fs');
const path = require('node:path');
const { root, project, sleep, tool, wechatTool, ensureLogin } = require('./wechat-cli.cjs');

(async () => {
  if (!fs.existsSync(path.join(project, 'game.js'))) {
    console.error('build/wechatgame 不存在，请先运行：npm run build:wechat');
    process.exit(1);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const argv = process.argv.slice(2);
  const arg = (name) => {
    const i = argv.indexOf('--' + name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const version = arg('version') || pkg.version;
  const desc = arg('desc') || '四猫点消战斗 微信开发体验版';
  const user = ensureLogin();
  console.log('登录账号：' + (user.loginUser?.nickName || 'unknown'));
  console.log('上传版本：' + version + '  (' + desc + ')');
  const result = tool('upload', ['--project', project, '--upload-version', version, '--desc', desc], 180000);
  console.log(JSON.stringify(result.json, null, 2));
  const outDir = path.join(root, '..', 'outputs', 'Mimi', 'upload');
  fs.mkdirSync(outDir, { recursive: true });
  const record = { time: new Date().toISOString(), version, desc, result: result.json };
  const file = path.join(outDir, 'upload-' + version + '.json');
  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  console.log('回执：' + file);
  const taskId = result.json?.result?.taskId || result.json?.taskId;
  if (result.json?.result?.status === 'pending' && taskId) {
    console.log('上传需要管理员在微信/开发者工具内确认。taskId=' + taskId);
    if (argv.includes('--poll')) {
      for (let i = 0; i < 24; i++) {
        await sleep(5000);
        const poll = tool('polling_task_result', ['--task-id', taskId], 30000);
        const status = poll.json?.result?.status || poll.json?.result?.rawResult?.status;
        console.log('poll ' + (i + 1) + ': ' + JSON.stringify(poll.json?.result || poll.json).slice(0, 300));
        if (status && status !== 'pending') {
          record.poll = poll.json?.result || poll.json;
          record.finishedAt = new Date().toISOString();
          fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
          break;
        }
      }
    } else {
      console.log('确认完成后可运行：wechatide -c ' + (process.env.WECHATIDE_CLIENT || 'DeepSeek') + ' polling_task_result --task-id ' + taskId);
    }
  }
})().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
