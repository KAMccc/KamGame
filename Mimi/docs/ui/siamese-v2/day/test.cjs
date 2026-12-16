// Exercise the actual file page with browser defaults and simulated touch.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function check(channel) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 870 }, hasTouch: true });
    const errors = [];
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('requestfailed', (req) => errors.push(req.url()));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await p.waitForFunction(() => window.ready);
    const seek = (t) => p.locator('#seek').evaluate((s, t) => {
      s.value = t;
      s.dispatchEvent(new Event('input'));
    }, t);
    const cv = p.locator('canvas');
    const digest = async () => createHash('sha256').update(await cv.screenshot()).digest('hex');
    const tap = async (x, y) => {
      const box = await cv.boundingBox();
      await p.touchscreen.tap(box.x + x * box.width / 680, box.y + y * box.height / 510);
    };
    await seek(3380);
    const result = await p.evaluate(() => {
      const names = [];
      let error = 0, gap = 0, b4 = 0;
      const checkPin = (m, a, b) => {
        const [x, y] = Walk.transform(m, a);
        error = Math.max(error, Math.hypot(x - b[0], y - b[1]));
      };
      for (let t = 0; t < Day.total; t += 5) {
        const state = Day.sample(t);
        if (state.name !== names.at(-1)) names.push(state.name);
        if (state.kind !== 'rig') continue;
        const { bones, steps, tailLinks } = state.pose;
        if (t >= 2200 && t <= 5200) {
          const orig = Walk.sample((t - 1300) / 1600 + 0.53);
          if (state.strength !== 1 || JSON.stringify(state.pose) !== JSON.stringify(orig))
            throw Error('B4 gait changed at ' + t);
          b4++;
        }
        if (tailLinks.length !== 7) throw Error('tail');
        tailLinks.forEach((m, i) => checkPin(m, Walk.spine[i],
          Walk.transform(tailLinks[i - 1] || bones.body, Walk.spine[i])));
        const heights = steps.map(({ id, shoulder, knee, foot }, i) => {
          const { sole } = Walk.legs[i];
          const hinge = CatRig.byId[id + 'Paw'].pivot;
          checkPin(bones[id], CatRig.byId[id].pivot, shoulder);
          checkPin(bones[id], hinge, knee);
          checkPin(bones[id + 'Paw'], hinge, knee);
          const ankle = [sole[0], sole[1] - 11];
          checkPin(bones[id + 'Paw'], ankle, Walk.transform(bones[id + 'Pad'], ankle));
          checkPin(bones[id + 'Pad'], sole, foot);
          return sole[1] - foot[1];
        });
        gap = Math.max(gap, Math.abs(Math.min(...heights)));
      }
      const ends = [Day.sample(15999.999), Day.sample(0)].map(({ pose }) =>
        [...Object.values(pose.bones), ...pose.tailLinks].flat());
      return { names, error, gap, b4, seam: Math.max(...ends[0].map((v, i) => Math.abs(v - ends[1][i]))),
        blink: Day.sample(710).face.eye, ear: Day.sample(950).face.earNear, peek: Day.sample(9600).openness };
    });
    assert.deepEqual(result.names, ('stand bend kneel fold tuck rest sink sleep peek lift tuck push reach ' +
      'bow reach push brace arch bend stand').split(' '));
    assert(result.error < 1e-6 && result.gap < 1e-6 && result.seam < 0.001, JSON.stringify(result));
    assert(result.b4 === 601 && result.blink === 'closed' && result.ear > 0.7 && result.peek === 1);
    const proof = async (name) => {
      if (channel === 'chrome') await p.locator('main').screenshot({ path: path.join(__dirname, name + '.png') });
    };
    await proof('preview');
    const clean = await digest();
    await tap(448, 64);
    assert.notEqual(await digest(), clean);
    await seek(3380);
    assert.equal(await digest(), clean);
    await tap(514, 142);
    assert.equal(await cv.getAttribute('data-eye'), 'closed');
    await p.click('#next');
    assert.equal(await cv.getAttribute('data-eye'), 'closed');
    await p.click('#back');
    await p.click('#flip');
    await p.click('#scale');
    for (const width of [861, 390, 320]) {
      await p.setViewportSize({ width, height: 800 });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert(Math.abs((await cv.boundingBox()).width - 208) < 1);
    }
    await seek(2550);
    const mirrored = await digest();
    await tap(680 - 545, 63);
    assert.notEqual(await digest(), mirrored);
    await seek(8500);
    const asleep = await digest();
    await tap(25, 26);
    assert.equal(await digest(), asleep);
    await tap(180, 350);
    assert.notEqual(await digest(), asleep);
    await tap(180, 350);
    assert.equal(await cv.getAttribute('data-pose'), 'peek');
    assert.equal(await p.inputValue('#seek'), '12400');
    await p.getByRole('button', { name: /偷看/ }).click();
    assert.equal(await p.locator('#pose').textContent(), '偷偷看你');
    await p.keyboard.press('Space');
    await p.waitForFunction(() => Number(document.querySelector('#seek').value) > 9600);
    await p.click('#slow');
    assert.equal(await p.getAttribute('#slow', 'aria-pressed'), 'true');
    await seek(13850);
    assert.equal(await cv.getAttribute('data-pose'), 'bow');
    await proof('small');
    await seek(15998);
    await p.keyboard.press('ArrowRight');
    assert(+await p.inputValue('#seek') < 20);
    await p.click('#reset');
    await p.waitForFunction(() => Number(document.querySelector('#seek').value) > 50);
    assert.deepEqual(errors, []);
    console.log(channel, 'PASS', result);
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const channel of ['chrome', 'msedge']) await check(channel);
})();
