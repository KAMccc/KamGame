// Render real attacks on a deterministic board. Optional contact sheet for tuning.
const fs = require('node:fs');
const assert = require('node:assert/strict');
require('./run.cjs')(async (p) => {
  // Use a two-cell swap to isolate the four board slices and the swap cue.
  // Observe real WebAudio calls and the quantity painted in the same update.
  await p.evaluate(() => {
    init();
    active = 1;
    s.b = ids.map((i) => (i === 40 || i === 41 ? 0 : 1));
    render();
    window.notes = [];
    const startSample = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, ...rest) {
      if (!this.loop) notes.push([now - attack.t, when - this.context.currentTime, this.buffer.length]);
      return startSample.call(this, when, ...rest);
    };
  });
  const bounds = await p.locator('canvas').boundingBox();
  await p.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + ((await p.evaluate(()=>cy(40))) / 1024) * bounds.height);
  const audio = await p.evaluate(() => {
    const ctx = document.querySelector('canvas').getContext('2d');
    const original = ctx.fillText;
    const counts = [];
    ctx.fillText = function (text, ...args) {
      if (text === '2') counts.push(now - attack.t);
      return original.call(this, text, ...args);
    };
    for (const dt of [0, 44, 1, 54, 1, 50, 24, 1]) {
      tick(dt);
      render();
    }
    ctx.fillText = original;
    return { notes, counts };
  });
  assert.deepEqual(
    audio.notes.map(([time]) => time),
    [0, 45, 99, 100, 175] // swap at 52 ms, observed on first crossing, here 99
  );
  assert.deepEqual(audio.notes.filter(([t]) => t !== 99).map(n => n[2]), [45,55,75,244].map(ms => ms*32));
  assert(audio.notes.every(([, delay]) => delay <= 0));
  assert.deepEqual(audio.counts, [175]);
  console.log('Real touch: WebAudio at 0/45/100/175 ms, first count on the 175 ms frame');
  const { samples, sheet } = await p.evaluate((capture) => {
    const cv = document.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const out = document.createElement('canvas');
    const times = [45, 100, 148, 210, 320];
    const groups = [
      [40, 41, 49, 50, 39, 48, 31],
      [40, 41, 49, 50, 39],
      [40, 41, 49, 50, 39, 48, 31, 32, 42],
      [40, 41, 49, 50, 39, 48, 31, 32, 42, 51, 58, 59],
      [0, 1],
      [79, 80],
      ids,
    ];
    out.width = 264 * times.length;
    out.height = 254 * 4;
    const pen = out.getContext('2d');
    pen.fillStyle = '#fff2d9';
    pen.fillRect(0, 0, out.width, out.height);
    const fillText = ctx.fillText;
    let labels = [];
    ctx.fillText = function (text, ...args) {
      if (/^[0-9]+$/.test(text)) labels.push(text);
      return fillText.call(this, text, ...args);
    };
    let samples = 0;
    groups.forEach((cells, row) => {
      init();
      const cat = row % 4;
      active = row % 2 ? (cat + 1) % 4 : cat;
      s.b = ids.map((i) => (cells.includes(i) ? cat : (cat + 1 + (i % 3)) % 4));
      clickAt(cx(cells[0]), cy(cells[0]));
      if (attack.g.length !== cells.length) throw Error('bad fixture');
      let prev = 0;
      for (const ms of [45, 100, 148, 174, 175, 210, 275, 319, 320, 528]) {
        tick(ms - prev);
        prev = ms;
        labels = [];
        const before = JSON.stringify([s, attack]);
        render();
        if (before !== JSON.stringify([s, attack])) throw Error('render changed simulation');
        const expected = ms >= 175 && ms < 320 ? String(cells.length) : '';
        if (labels.join(',') !== expected) throw Error(JSON.stringify({ row, ms, labels, expected }));
        samples++;
        if (!capture || row >= 4 || !times.includes(ms)) continue;
        const x = 264 * times.indexOf(ms),
          y = 254 * row;
        const z = cv.width / 520;
        pen.drawImage(cv, 145 * z, 554 * z, 280 * z, 248 * z, x + 4, y + 3, 256, 226);
        pen.fillStyle = '#66452c';
        pen.font = 'bold 15px sans-serif';
        pen.textAlign = 'center';
        pen.fillText(String(ms) + ' ms', x + 132, y + 246);
      }
    });
    return { samples, sheet: capture ? out.toDataURL() : null };
  }, process.argv.includes('--sheet'));
  assert.equal(samples, 70);
  if (sheet) fs.writeFileSync('preview/clear-feedback.png', Buffer.from(sheet.split(',')[1], 'base64'));
  console.log(samples, 'clear frames: one count per group, edges, swap, all cells, render purity OK');
  if (!sheet) return;
  await p.goto(new URL('ClearFeedback.html', p.url()).href);
  await p.waitForSelector('#play:enabled');
  const result = await p.evaluate(() => {
    const names = new Set(),
      marks = [];
    const cue = document.querySelector('#clock'),
      slider = document.querySelector('#time');
    for (const cat of document.querySelectorAll('#cats button')) {
      cat.click();
      for (const n of document.querySelectorAll('#sizes button')) {
        n.click();
        names.add(document.querySelector('#move').textContent);
        const row = [];
        for (const step of document.querySelectorAll('#steps button')) {
          step.click();
          row.push(parseInt(cue.textContent));
        }
        marks.push(row);
      }
    }
    slider.value = '528';
    slider.dispatchEvent(new Event('input'));
    return { count: names.size, marks, end: document.querySelector('#phase').textContent };
  });
  assert.equal(result.count, 20);
  assert.equal(result.end, '补位完成');
  for (const row of result.marks) {
    assert.deepEqual(row.slice(0, 5), [0, 45, 100, 175, 320]);
    assert(row[5] >= 419 && row[5] <= 475);
  }
  await p.locator('#mute').check();
  await p.locator('#play').click();
  await p.waitForFunction(() => document.querySelector('#play').textContent === '从头播放');
  assert.equal(await p.locator('output').innerText(), '2450 ms');
  for (const width of [320, 375, 390, 560, 740, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' overflow');
  }
  console.log('Review page: 20 combinations x 6 cues, seek, mute, playback and 8 widths passed');
}, 'FourPaws.html', 'wave-studio');
