const { chromium } = require('playwright-core'),
  path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => p && fs.existsSync(p)),
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    await p.goto(pathToFileURL(path.join(__dirname, 'siamese.html')).href);
    await p.waitForFunction(() => window.ready);
    await p.screenshot({ path: path.join(__dirname, 'siamese.png'), fullPage: true });
  } finally {
    await browser.close();
  }
})();
