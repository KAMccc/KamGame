const { chromium } = require('playwright-core');
const path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url');
module.exports = async (file, fn) => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => p && fs.existsSync(p)),
    args: ['--allow-file-access-from-files'],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1024, height: 900 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL(path.join(__dirname, file)).href);
    await p.waitForFunction(() => window.ready);
    await fn(p, (name, uri) =>
      fs.writeFileSync(path.join(__dirname, name), Buffer.from(uri.split(',')[1], 'base64'))
    );
    if (errors.length) throw errors[0];
  } finally {
    await browser.close();
  }
};
