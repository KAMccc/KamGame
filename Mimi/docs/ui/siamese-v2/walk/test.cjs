const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

async function run(channel) {
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({ viewport: { width: 1260, height: 850 }, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('requestfailed', (r) => errors.push(r.url()));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.setDefaultTimeout(6000);
    await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href);
    await page.waitForFunction(() => window.ready);
    const click = (id) => page.locator('#' + id).click();
    const frame = () => page.locator('#seek').inputValue().then(Number);
    const seek = async (n) =>
      page.locator('#seek').evaluate((e, n) => {
        e.value = n;
        e.dispatchEvent(new Event('input'));
      }, n);
    const save = async (name, selector = 'main') => {
      if (channel === 'chrome')
        await page.locator(selector).screenshot({ path: path.join(__dirname, name + '.png') });
    };
    await seek(0);
    await click('back');
    assert.equal(await frame(), 95);
    await click('next');
    assert.equal(await frame(), 0);
    await page.keyboard.press('ArrowRight');
    assert.equal(await frame(), 1);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await frame(), 0);
    for (let i = 0; i < 4; i++) {
      await page.locator('#steps button').nth(i).click();
      assert.equal(await frame(), 24 * i);
      assert.equal(await page.locator('#steps .down').count(), 3);
    }
    for (const [id, rate] of [
      ['slow', 0.5],
      ['normal', 1],
    ]) {
      await seek(0);
      await click(id);
      await click('play');
      const speed = await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame((start) => {
              const from = Number(document.querySelector('#seek').value);
              const check = (now) => {
                if (now - start < 400) return requestAnimationFrame(check);
                resolve(
                  ((Number(document.querySelector('#seek').value) - from + 96) % 96) / ((now - start) * 0.06)
                );
              };
              requestAnimationFrame(check);
            })
          )
      );
      assert.ok(Math.abs(speed - rate) < 0.09, JSON.stringify({ id, speed }));
      await click('play');
    }
    await click('slow');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#play').textContent(), '暂停');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#play').textContent(), '播放');
    await click('normal');
    await seek(60);
    // Keep resampling of the courtyard photograph out of exact pose comparisons.
    await page.locator('[data-bg=light]').tap();
    const snap = async () => require('node:crypto').createHash('sha256')
      .update(await page.locator('#mainView canvas').screenshot()).digest('hex');
    const choose = async (mode) => {
      const before = await frame();
      await page.locator('[data-head=' + mode + ']').tap();
      assert.equal(await page.locator('[data-head][aria-pressed=true]').getAttribute('data-head'), mode);
      assert.equal(await frame(), before);
      assert.equal(await page.locator('#oldView').isVisible(), mode === 'pair');
    };
    assert.equal(await page.locator('[data-head][aria-pressed=true]').getAttribute('data-head'), 'live');
    const tapFace = async (x, y, mirror = false, small = false) => {
      const box = await page.locator('#mainView canvas').boundingBox();
      const scale = small ? 165 / 270 : Math.min(box.width / 331, box.height / 270);
      await page.touchscreen.tap(
        box.x + box.width / 2 + (x - 141) * scale * (mirror ? -1 : 1),
        box.y + box.height * (small ? 0.64 : 0.5) + (y - 112) * scale
      );
    };
    await choose('stable');
    const active = await snap();
    await tapFace(241, 78);
    assert.deepEqual(active, await snap());
    await choose('live');
    await tapFace(241, 78);
    const closed = await snap();
    assert.notDeepEqual(closed, active);
    await save('face-preview');
    await tapFace(182, 24);
    assert.notDeepEqual(await snap(), closed);
    await choose('pair');
    await page.locator('[data-bg=yard]').tap();
    await save('face-pair', '#player');
    await page.locator('[data-bg=light]').tap();
    await choose('stable');
    assert.deepEqual(active, await snap());
    await choose('nod');
    const nod = await snap();
    assert.notDeepEqual(active, nod);
    await choose('original');
    const original = await snap();
    assert.notDeepEqual(nod, original);
    await tapFace(243, 26);
    assert.deepEqual(original, await snap());
    await choose('pair');
    await choose('stable');
    assert.deepEqual(active, await snap());
    await click('sway');
    assert.equal(await frame(), 60);
    assert.notDeepEqual(active, await snap());
    await choose('nod');
    assert.equal(await page.locator('#sway').getAttribute('aria-pressed'), 'false');
    await choose('stable');
    await click('sway');
    assert.deepEqual(active, await snap());
    await seek(9);
    for (const id of ['guides', 'flip', 'coat', 'small']) {
      const btn = page.locator('#' + id);
      const before = await btn.getAttribute('aria-pressed');
      await btn.tap();
      assert.notEqual(await btn.getAttribute('aria-pressed'), before);
    }
    await page.locator('[data-bg=dark]').tap();
    assert.equal(await page.locator('#stage').getAttribute('class'), 'dark');
    await choose('pair');
    await seek(95);
    await click('next');
    assert.equal(await frame(), 0);
    await page.locator('[data-bg=light]').tap();
    assert.equal(await page.locator('#stage').getAttribute('class'), 'light');
    await choose('stable');
    for (const id of ['guides', 'flip', 'coat']) await click(id);
    await page.locator('[data-bg=yard]').tap();
    for (const [width, height] of [
      [390, 844],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height });
      const beat = width === 390 ? 2 : 0;
      await page.locator('#steps button').nth(beat).tap();
      assert.equal(await frame(), beat * 24);
      await choose('live');
      await click('flip');
      await page.locator('#stage').scrollIntoViewIfNeeded();
      const before = await snap();
      await tapFace(244, 23, true, true);
      assert.notDeepEqual(before, await snap());
      await tapFace(241, 78, true, true);
      if (width === 390) await save('face-small', '#stage');
      await click('flip');
      await choose('pair');
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('button')].every(
              (b) => b.getBoundingClientRect().right <= innerWidth && b.scrollWidth <= b.clientWidth
            ) &&
            [...document.querySelectorAll('canvas')].every((c) =>
              c.clientWidth >= 165 && c.clientHeight >= 200 &&
              c.getBoundingClientRect().top >= c.nextElementSibling.getBoundingClientRect().bottom
            )
        )
      );
      await choose('stable');
    }
    // Data URLs in an isolated page allow alpha checks without file-origin permission changes.
    const lab = await browser.newPage();
    for (const file of ['../rig.js', '../draw.js', '../../siamese-v1/actor.js', '../../siamese-v1/sleep/nap.js',
      '../../siamese-v1/cycle/motion.js', 'gait.js', 'face.js', 'render.js'])
      await lab.addScriptTag({ path: path.join(__dirname, file) });
    const src = Object.fromEntries(
      fs
        .readdirSync(path.join(__dirname, '../parts'))
        .filter((f) => f.endsWith('.png'))
        .map((f) => [
          path.basename(f, '.png'),
          'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '../parts', f)).toString('base64'),
        ])
    );
    for (const key of ['half', 'closed'])
      src[key] = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '../../siamese-v1', key + '.png')).toString('base64');
    const metrics = await lab.evaluate(async (src) => {
      const blank = document.createElement('canvas');
      const pics = await WalkView.load((id) => src[id]);
      const cv = document.createElement('canvas');
      cv.width = 662;
      cv.height = 540;
      const c = cv.getContext('2d', { willReadFrequently: true });
      const heads = await WalkFace.load(pics, (id) => src[id]);
      const eye = [649, 650, 693, 694, 744, 745, 809, 810].map((ms) => WalkFace.sample(ms).eye);
      const near = WalkFace.sample(920), far = WalkFace.sample(3540);
      const override = { blink: 300, ear: { at: 420, far: true, strength: 1 } };
      if (WalkFace.sample(955, override).earNear || WalkFace.sample(700, override).eye !== 'open')
        throw Error('Interrupted automatic action resumed mid-gesture');
      if (!(near.earNear > near.earNearTip && near.earNearTip > 0 && near.earFar === 0 &&
            far.earFar > far.earFarTip && far.earFarTip > 0 && far.earNear === 0))
        throw Error('Ear lead or lag');
      const eyes = [0, 670, 720].map((ms) => {
        c.clearRect(0, 0, cv.width, cv.height);
        WalkView.draw(c, pics, Walk.sample(0), { heads, face: WalkFace.sample(ms) });
        const data = c.getImageData(465, 164, 150, 65).data;
        let blue = 0;
        for (let i = 0; i < data.length; i += 4)
          if (data[i + 2] > data[i] + 35 && data[i + 1] > 120) blue++;
        return blue;
      });
      const nodes = Object.fromEntries(rig.parts.map((p) => [p.id, p]));
      let err = 0,
        min = 255;
      const delta = (a, b) => (err = Math.max(err, ...a.map((v, i) => Math.abs(v - b[i]))));
      const count = [0, 0, 0, 0];
      const ground = {};
      const tip = [], head = { stable: [], nod: [] };
      const sheet = document.createElement('canvas');
      sheet.width = 1248;
      sheet.height = 880;
      const detail = sheet.getContext('2d');
      const shots = [0, 12, 24, 36, 48, 60, 72, 95];
      let coverage = 255;
      function probe(pixels, [x, y]) {
        const cx = Math.round(2 * (x + 24.5)), cy = Math.round(2 * (y + 23));
        for (let row = cy - 2; row <= cy + 2; row++)
          for (let col = cx - 2; col <= cx + 2; col++)
            coverage = Math.min(coverage, pixels[4 * (row * cv.width + col) + 3]);
      }
      for (let j = 0; j < 960; j++) {
        const t = j / 960,
          p = Walk.sample(t),
          q = Walk.sample(t + 1);
        const old = Walk.sample(t, { headMode: 'original', sway: false });
        const nod = Walk.sample(t, { headMode: 'nod' });
        if (old.tailLinks || old.bones.tail !== old.bones.body) throw Error('Baseline tail');
        for (const [id, m] of Object.entries(old.bones)) {
          if (['head', 'earNear', 'earFar'].includes(id)) continue;
          delta(m, p.bones[id]);
          delta(m, nod.bones[id]);
        }
        for (const [key, pose] of Object.entries({ stable: p, nod })) {
          const h = pose.bones.head;
          for (const ear of ['earNear', 'earFar']) delta(h, pose.bones[ear]);
          head[key].push([
            Math.atan2(h[1], h[0]) * 180 / Math.PI,
            Walk.transform(h, [272, 92])[1],
            Walk.transform(h, [241, 78])[1],
          ]);
        }
        if (p.tailLinks.length !== 7 || nod.tailLinks.length !== 7) throw Error('Tail segment count');
        for (const [i, link] of p.tailLinks.entries()) {
          delta(link, q.tailLinks[i]);
          delta(link, nod.tailLinks[i]);
          const parent = i === 0 ? p.bones.body : p.tailLinks[i - 1];
          delta(Walk.transform(link, Walk.spine[i]), Walk.transform(parent, Walk.spine[i]));
        }
        tip.push(Walk.transform(p.tailLinks.at(-1), Walk.spine.at(-1)));
        if (j % 10 === 0)
          for (const coat of [true, false]) {
            c.clearRect(0, 0, 662, 540);
            WalkView.draw(c, pics, p, { coat, heads, face: WalkFace.sample(t * 1600) });
            let pixels = c.getImageData(0, 0, cv.width, cv.height).data;
            for (const [i, link] of p.tailLinks.entries()) {
              for (const w of [0, 0.25, 0.5, 0.75]) {
                const v = Walk.spine[i].map((a, k) => a + w * (Walk.spine[i + 1][k] - a));
                probe(pixels, Walk.transform(link, v));
              }
            }
            const shot = shots.indexOf(j / 10);
            if (shot >= 0) {
              const x = (shot % 4) * 312, y = (Math.floor(shot / 4) + (coat ? 0 : 2)) * 220;
              detail.fillStyle = shot % 2 ? '#fff6e4' : '#263d41';
              detail.fillRect(x, y, 312, 220);
              detail.drawImage(cv, 319, 180, 312, 220, x, y, 312, 220);
              detail.fillStyle = shot % 2 ? '#263d41' : '#fff6e4';
              detail.font = 'bold 14px Arial';
              detail.fillText(j / 10 + 1, x + 8, y + 18);
            }
            // Trace the overlap from the shoulder to the clasp and under the jaw.
            for (const pose of [p, nod]) {
              if (pose === nod) {
                c.clearRect(0, 0, 662, 540);
                WalkView.draw(c, pics, pose, { coat });
                pixels = c.getImageData(0, 0, cv.width, cv.height).data;
              }
              for (let x = 169; x <= 229; x += 5)
                for (let y = 98; y <= (x > 219 ? 118 : 138); y += 5)
                  probe(pixels, Walk.transform(pose.bones.body, [x, y]));
            }
          }
        const n = p.steps.filter((s) => s.support).length;
        if (n !== 2 && n !== 3) throw Error('Invalid supports at ' + j);
        for (const [id, m] of Object.entries(p.bones)) {
          delta(m, q.bones[id]);
          if (m[0] * m[3] - m[1] * m[2] <= 0) throw Error('Inverted ' + id);
        }
        for (const [i, s] of p.steps.entries()) {
          const { id, knee, foot, phase, shoulder } = s,
            leg = Walk.legs[i],
            pad = p.bones[id + 'Pad'],
            shin = p.bones[id + 'Paw'];
          delta(Walk.transform(p.bones[id], nodes[id].pivot), shoulder);
          delta(Walk.transform(p.bones[id], nodes[id + 'Paw'].pivot), knee);
          delta(Walk.transform(shin, nodes[id + 'Paw'].pivot), knee);
          delta(Walk.transform(pad, leg.sole), foot);
          for (const dx of [-14, 14]) {
            const seam = [leg.sole[0] + dx, leg.sole[1] - 11];
            delta(Walk.transform(shin, seam), Walk.transform(pad, seam));
          }
          if (s.support) {
            count[i]++;
            delta(
              [foot[0] + Walk.stride * phase, foot[1], pad[1]],
              [leg.track + (Walk.stride * Walk.stance) / 2, leg.sole[1], 0]
            );
          }
          if (j % 10) continue;
          c.clearRect(0, 0, 662, 540);
          // Isolate the two limb pieces. Ignore the faint contact shadow.
          const only = { ...pics };
          for (const key in only) if (key !== id && key !== id + 'Paw') only[key] = blank;
          WalkView.draw(c, only, old);
          for (const point of [knee, [foot[0], foot[1] - 9]]) {
            const x = Math.round(2 * (point[0] + 24.5)),
              y = Math.round(2 * (point[1] + 23));
            const px = c.getImageData(x - 4, y - 4, 9, 9).data;
            for (let k = 3; k < px.length; k += 4) min = Math.min(min, px[k]);
          }
          if (s.support) {
            const data = c.getImageData(0, 440, 662, 100).data;
            let k = data.length - 1;
            while (k > 0 && data[k] < 160) k -= 4;
            (ground[id] ??= new Set()).add(440 + Math.floor(k / 4 / 662));
          }
        }
      }
      const span = (values) =>
        values[0].map((_, k) => Math.max(...values.map((p) => p[k])) - Math.min(...values.map((p) => p[k])));
      return {
        eye, eyes, coverage,
        tip: span(tip),
        stable: span(head.stable),
        nod: span(head.nod),
        sheet: sheet.toDataURL(),
        err,
        min,
        count,
        ground: Object.fromEntries(Object.entries(ground).map(([k, v]) => [k, [...v]])),
      };
    }, src);
    if (channel === 'chrome')
      fs.writeFileSync(path.join(__dirname, 'face-neck.png'), Buffer.from(metrics.sheet.split(',')[1], 'base64'));
    delete metrics.sheet;
    console.log(channel, metrics);
    assert.deepEqual(metrics.eye, ['open', 'half', 'half', 'closed', 'closed', 'half', 'half', 'open']);
    assert.ok(metrics.eyes[0] > metrics.eyes[1] && metrics.eyes[1] > 100 && metrics.eyes[2] === 0);
    assert.ok(metrics.coverage >= 210);
    for (const [key, target] of Object.entries({
      stable: [1.74, 4.73, 4.33],
      nod: [8.67, 10.20, 5.55],
      tip: [24.2, 31.3],
    })) {
      target.forEach((v, i) => assert.ok(Math.abs(metrics[key][i] - v) < (key === 'tip' ? 0.06 : 0.01), key));
    }
    assert.ok(metrics.err < 1e-8 && metrics.min > 235);
    for (const n of metrics.count) assert.ok(Math.abs(n / 960 - 0.64) < 0.002);
    for (const ys of Object.values(metrics.ground))
      assert.ok(Math.min(...ys) > 470 && Math.max(...ys) - Math.min(...ys) <= 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const channel of ['chrome', 'msedge']) await run(channel);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
