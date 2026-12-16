// Browser security stays at its defaults. Read screenshot bytes only, not the file-origin game canvas.
const assert = require('node:assert/strict'),
  { chromium } = require('playwright-core');
const path = require('node:path'),
  { pathToFileURL } = require('node:url');
async function test(channel) {
  const browser = await chromium.launch({ channel });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 850 }, hasTouch: true });
    const failures = [];
    p.on('pageerror', (e) => failures.push(e.message));
    p.on('requestfailed', (r) => failures.push(r.url()));
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await p.waitForFunction(() => window.ready);
    const click = (id) => p.locator('#' + id).click();
    const save = async (id, file) => {
      if (channel === 'chrome')
        await p.locator('#' + id).screenshot({ path: path.join(__dirname, file + '.png') });
    };
    const tap = async (x, y, id) => {
      const [a, b] = await p.evaluate(
        ([x, y]) => {
          const rect = cv.getBoundingClientRect();
          return [
            rect.left + origin[0] + (x - 141) * scale * (flip ? -1 : 1),
            rect.top + origin[1] + (y - 225) * scale,
          ];
        },
        [x, y]
      );
      await p.touchscreen.tap(a, b);
      assert.equal(await p.locator('#view').getAttribute('data-motion'), id);
    };
    assert.equal(
      await p.evaluate(() =>
        rig.parts.every(
          (n, i) =>
            n.z === i &&
            (!n.parent || CatRig.byId[n.parent]) &&
            images[n.id].width === n.rect[2] * rig.density &&
            images[n.id].height === n.rect[3] * rig.density
        )
      ),
      true
    );
    assert(
      await p.evaluate(() => {
        const cloth = {};
        for (const id of clothing) {
          let cv = document.createElement('canvas');
          cv.width = images[id].width;
          cv.height = images[id].height;
          cloth[id] = cv;
        }
        const replaced = CatRig.withCoat(images, cloth);
        return rig.parts.every((n) => replaced[n.id] === (n.slot === 'coat' ? cloth : images)[n.id]);
      })
    );
    // Bake-time alpha tests run on the same sprites loaded as in-memory bytes.
    // The actual file-origin preview remains subject to the browser's default security.
    const fs = require('node:fs');
    const localSprites = Object.fromEntries(
      (await p.evaluate(() => rig.parts.map((n) => n.id))).map((id) => [
        id,
        'data:image/png;base64,' +
          fs.readFileSync(path.join(__dirname, 'parts', id + '.png')).toString('base64'),
      ])
    );
    const samples = await p.evaluate(async (urls) => {
      const sprites = {};
      for (const [id, url] of Object.entries(urls)) {
        const img = (sprites[id] = new Image());
        img.src = url;
        await img.decode();
      }
      const surface = document.createElement('canvas');
      surface.width = 570;
      surface.height = 464;
      const g = surface.getContext('2d', { willReadFrequently: true });
      g.scale(2, 2);
      // Protect gold thread and stars from being cut away with stray background.
      g.drawImage(sprites.cape, ...CatRig.byId.cape.rect);
      const cloth = g.getImageData(0, 0, 570, 464).data;
      for (const [x, y] of [
        [126, 514],
        [192, 480],
        [276, 449],
        [362, 460],
        [449, 498],
        [525, 506],
        [601, 485],
        [676, 474],
        [745, 487],
        [786, 506],
        [393, 346],
        [522, 355],
      ]) {
        const index = 4 * (Math.floor(y / 2) * 570 + Math.floor(x / 2));
        const [red, green, blue, alpha] = cloth.slice(index, index + 4);
        if (alpha < 240 || red < 170 || green < 110 || red - blue < 60)
          throw Error('Gold detail lost ' + [x, y, red, green, blue, alpha]);
      }
      // Isolate each limb to prevent a solid torso or another leg masking a cut.
      let isolated = 0;
      for (const leg of ['hindFar', 'foreFar', 'hindNear', 'foreNear']) {
        const paw = leg + 'Paw';
        const hide = rig.parts.filter((p) => p.id !== leg && p.id !== paw).map((p) => p.id);
        const [lo, hi] = CatRig.byId[leg].range,
          [min, max] = CatRig.byId[paw].range;
        for (const angle of [lo, 0, hi])
          for (let k = 0; k <= 12; k++) {
            const pose = { [leg]: angle, [paw]: min + ((max - min) * k) / 12 };
            g.clearRect(0, 0, 285, 232);
            CatRig.render(g, sprites, pose, hide);
            const [cx, cy] = CatRig.point(paw, pose, ...CatRig.byId[paw].pivot);
            const pixels = g.getImageData(Math.round(cx * 2) - 20, Math.round(cy * 2) - 20, 41, 41).data;
            for (let v = -19; v <= 19; v++)
              for (let u = -19; u <= 19; u++) {
                if (u * u + v * v <= 361 && pixels[((v + 20) * 41 + u + 20) * 4 + 3] < 245)
                  throw Error('Uncovered joint ' + [leg, angle, k, u, v]);
              }
            isolated++;
          }
      }
      let inspected = 0;
      for (const clothes of [true, false])
        for (let i = 0; i <= 24; i++) {
          const pose = {
            foreFar: 11 - (23 * i) / 24,
            foreFarPaw: 14 - (27 * i) / 24,
            hindFar: -11 + (21 * i) / 24,
            hindFarPaw: 12 - (27 * i) / 24,
            tail: -8 + (17 * i) / 24,
            head: -7 + (14 * i) / 24,
            cape: 6 - (9 * i) / 24,
            foreNear: -19 + (34 * i) / 24,
            foreNearPaw: -11 + (37 * i) / 24,
            hindNear: -12 + i,
            hindNearPaw: -14 + (30 * i) / 24,
          };
          g.clearRect(0, 0, 285, 232);
          CatRig.render(g, sprites, pose, clothes ? [] : ['cape', 'clasp']);
          const pixels = g.getImageData(0, 0, 570, 464).data;
          function alpha(x, y) {
            return pixels[(Math.round(y) * 570 + Math.round(x)) * 4 + 3];
          }
          // A gap right of the clasp creates two disjoint vertical spans.
          for (let x = 454; x <= 490; x++) {
            let ended = false;
            for (let y = 215; y < 289; y++) {
              if (alpha(x, y) < 120) ended = true;
              if (ended && alpha(x, y) > 200) throw Error('Split collar ' + [x, y, i, clothes]);
            }
          }
          // Check the joint core as it moves, not a fixed spot on the body.
          for (const key of ['foreNearPaw', 'hindNearPaw', 'foreFarPaw', 'hindFarPaw']) {
            const [cx, cy] = CatRig.point(key, pose, ...CatRig.byId[key].pivot);
            for (let y = -19; y <= 19; y++)
              for (let x = -19; x <= 19; x++) {
                if (x * x + y * y <= 361 && alpha(cx * 2 + x, cy * 2 + y) < 245)
                  throw Error('Joint hole ' + [key, x, y, i]);
              }
          }
          inspected++;
        }
      return { inspected, isolated };
    }, localSprites);
    assert.deepEqual(samples, { inspected: 50, isolated: 156 });
    console.log(channel, 'neck and limb samples', samples);
    await click('dark');
    assert.equal(
      await p.locator('#stage').evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(35, 52, 57)'
    );
    await click('plain');
    const shot = async () => (await p.locator('#view').screenshot()).toString('base64');
    const combined = await shot();
    await click('original');
    const original = await shot();
    await click('rig');
    await click('outfit');
    const bare = await shot();
    assert.equal(await p.locator('#layers input:checked').count(), 13);
    // End-to-end check for accidental removal of blue eyes, shifted feet or baked clothing.
    const stats = await p.evaluate(
      async (frames) => {
        return Promise.all(
          frames.map(async (data) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + data;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0);
            const px = g.getImageData(0, 0, img.width, img.height).data;
            let iris = 0,
              blue = 0,
              lowest = 0;
            for (let i = 0; i < px.length; i += 4) {
              const x = (i / 4) % img.width,
                y = Math.floor(i / 4 / img.width);
              if (px[i + 2] - px[i] > 55) {
                if (y < origin[1] - scale * 130 && x > origin[0] + 64 * scale) iris++;
                else blue++;
              }
              if (px[i] < 130 && px[i + 1] < 110 && px[i + 2] < 85) lowest = y;
            }
            return { iris, blue, lowest };
          })
        );
      },
      [original, combined, bare]
    );
    const [a, b, c] = stats;
    assert(a.iris > 80 && a.blue > 2500);
    for (const s of [b, c]) {
      assert(Math.abs(s.iris / a.iris - 1) < 0.07);
      assert(Math.abs(s.lowest - a.lowest) <= 1);
    }
    assert(c.blue < 20 && b.blue > a.blue * 0.9);
    console.log(channel, 'original / assembled / unclothed', stats);
    await click('reset');
    await click('half');
    for (let side = 0; side < 2; side++) {
      if (side) await click('flip');
      for (const [x, y, id] of [
        [185, 22, 'earNear'],
        [244, 24, 'earFar'],
      ]) {
        await tap(x, y, id);
        await p.waitForFunction((key) => current[key] > 0.25, id);
        assert.equal(
          await p.evaluate(
            (key) => current[key] > (current[key === 'earNear' ? 'earFar' : 'earNear'] || 0),
            id
          ),
          true
        );
        await p.waitForFunction(() => !anim);
      }
      for (const [x, y, id] of [
        [214, 88, 'head'],
        [110, 96, 'cape'],
        [21, 66, 'tail'],
        [174, 208, 'foreNear'],
        [220, 204, 'foreFar'],
        [56, 203, 'hindNear'],
        [103, 200, 'hindFar'],
      ])
        await tap(x, y, id);
    }
    await click('reset');
    await click('pieces');
    assert.equal(await p.locator('#gallery img').count(), 15);
    await save('gallery', 'parts');
    await p.locator('#gallery button').first().click();
    assert.equal(await p.locator('#layers input:checked').count(), 1);
    await click('show');
    for (const box of await p.locator('#layers input').all()) {
      await box.uncheck();
      await box.check();
    }
    await click('pair');
    await click('small');
    await save('scene', 'courtyard');
    assert(Math.abs((await p.evaluate(() => scale)) * 270 - 165) < 1);
    await click('reset');
    await click('pins');
    await save('scene', 'pivots');
    await click('reset');
    await click('plain');
    await click('outfit');
    for (const key of ['foreNear', 'foreFar', 'hindNear', 'hindFar', 'head', 'tail', 'ears']) {
      await click('test-' + key);
      for (const slider of await p.locator('#sliders input').all()) {
        await slider.press('End');
        assert.equal(await slider.inputValue(), await slider.getAttribute('max'));
        await slider.press('Home');
        assert.equal(await slider.inputValue(), await slider.getAttribute('min'));
      }
    }
    await save('scene', 'limits');
    await click('reset');
    await click('outfit');
    await click('half');
    await click('play');
    await p.waitForFunction(() => current.foreNear > 13);
    await save('scene', 'lift');
    await click('reset');
    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 568 });
      await click('pair');
      await click('small');
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await tap(242, 25, 'earFar');
      await click('reset');
    }
    await p.setViewportSize({ width: 1240, height: 960 });
    await p.goto(pathToFileURL(path.join(__dirname, 'proof.html')).href);
    await p.waitForFunction(() => window.ready);
    if (channel === 'chrome')
      await p.locator('main').screenshot({ path: path.join(__dirname, 'comparison.png') });
    assert.deepEqual(failures, []);
    console.log(channel, 'PASS');
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const channel of ['chrome', 'msedge']) await test(channel);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
