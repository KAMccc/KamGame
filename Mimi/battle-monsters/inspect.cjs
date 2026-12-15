const { launch } = require('./build.cjs');

const path = require('node:path');
const { pathToFileURL } = require('node:url');
async function run(fn) {
  const browser = await launch();
  try {
    const p = await browser.newPage({ viewport: { width: 1120, height: 780 } });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e);
      console.error(e);
    });
    await p.goto(pathToFileURL(path.resolve('preview/Monsters.html')).href + '#test');
    await p.waitForFunction(() => window.lab, undefined, { timeout: 10000 });
    await fn(p);
    if (errors.length) throw errors[0];
  } finally {
    await browser.close();
  }
}
module.exports = run;
