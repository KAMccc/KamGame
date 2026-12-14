// Touch the actual canvas. Read the simulation to assert results, without adding player-facing test hooks.
const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
async function run() {
  const target = process.argv[2] || path.join(__dirname, '../outputs/FourPaws/local');
  const out = process.argv[3];
  if (out) fs.mkdirSync(out, { recursive: true });
  let server, b;
  try {
    let url = target;
    if (!/^https?:/.test(target)) {
      server = http.createServer((req, res) => {
        if (req.url === '/games/four-paws/') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          fs.createReadStream(path.join(target, 'index.html')).pipe(res);
        } else if (/^\/games\/four-paws\/art\/[a-z0-9]+-[0-9a-f]{64}\.webp$/.test(req.url)) {
          const file = path.join(target, 'art', path.basename(req.url));
          if (!fs.existsSync(file)) return res.writeHead(404).end();
          res.writeHead(200, {
            'Content-Type': 'image/webp',
            'Cache-Control': 'public, max-age=31536000, immutable',
          });
          fs.createReadStream(file).pipe(res);
        } else res.writeHead(404).end();
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      url = 'http://127.0.0.1:' + server.address().port + '/games/four-paws/';
    }
    b = await chromium.launch({
      executablePath: process.env.CHROME_PATH,
      channel: process.env.CHROME_PATH ? undefined : 'chrome',
    });
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [],
      turns = [],
      cats = new Set();
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 180));
    });
    p.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status());
    });
    const cv = p.locator('canvas');
    const shot = async (name) => {
      if (out) await p.screenshot({ path: path.join(out, name + '.png') });
    };
    const check = async (code) => assert.ok(await p.evaluate(code), code);
    const touch = async (x, y) => {
      const r = await cv.boundingBox();
      assert.ok(r.y >= -1 && r.y + r.height <= p.viewportSize().height + 1);
      await p.touchscreen.tap(r.x + (x * r.width) / 520, r.y + (y * r.height) / 1024);
    };
    async function move(best) {
      const [i, cat, turn] = await p.evaluate((best) => {
        const i = options(s).at(best ? 0 : -1).i;
        return [i, s.b[i], s.turn];
      }, best);
      await touch(58 + 81 * (i % 6), 456 + 86 * Math.floor(i / 6));
      await check('s.turn===' + (turn + 1) + ' && active===' + cat);
      cats.add(cat);
      await p.waitForFunction('!attack', null, { timeout: 11000 });
    }
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await cv.waitFor();
    await shot('start');
    await touch(479, 43);
    await check('paused');
    await touch(163, 578);
    await check('!sound');
    await touch(260, 648);
    await check('!paused');
    await move(false);
    await touch(479, 43);
    await touch(345, 580);
    await check('!paused && !s.turn && s.hp===40');
    while (await p.evaluate('!over')) await move(false);
    await check("over==='lost' && s.moves===0");
    await shot('lost');
    await touch(260, 630);
    await check('s.index===0 && !over && s.turn===0');
    console.log('Pause, sound, restart and defeat OK');
    for (let i = 0; i < 5; i++) {
      await check('s.index===' + i + ' && !s.turn');
      while (await p.evaluate('!over')) await move(true);
      await check(i === 4 ? "over==='won'" : "over==='clear'");
      turns.push(await p.evaluate('s.turn'));
      console.log('Stage', i + 1, 'cleared', turns[i]);
      if (i === 0) {
        await p.reload();
        await cv.waitFor();
        await check('s.index===1 && !sound');
        await p.setViewportSize({ width: 360, height: 640 });
        await shot('continue');
        await touch(479, 43);
        await touch(163, 578);
        await touch(260, 648);
        await check('sound && !paused');
      } else {
        if (i === 4) await shot('won');
        await touch(260, 630);
      }
    }
    await check('s.index===0 && !s.turn && !over');
    assert.deepEqual(errors, []);
    assert.equal(cats.size, 4);
    const result = {
      url,
      turns,
      cats: [...cats],
      errors,
      checked: new Date().toISOString(),
      browser: b.version(),
      touch: true,
      restart: true,
      loss: true,
      save: true,
      pause: true,
      sound: true,
    };
    if (out) fs.writeFileSync(path.join(out, 'play.json'), JSON.stringify(result, null, 2));
    console.log(result);
  } finally {
    if (b) await b.close();
    if (server) server.close();
  }
}
run().catch((e) => {
  console.error(String(e).slice(0, 600));
  process.exitCode = 1;
});
