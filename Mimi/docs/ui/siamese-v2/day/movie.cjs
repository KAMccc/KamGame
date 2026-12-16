// Playwright serves only local UI files, keeping the canvas readable for export.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { animated } = require('../walk/movie.cjs');

(async () => {
  const root = path.resolve(__dirname, '../..');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage();
    await p.route('**/*', (route) => {
      const url = new URL(route.request().url());
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (url.hostname !== 'mimi.test' || !file.startsWith(root + path.sep) || !fs.existsSync(file))
        return route.abort();
      return route.fulfill({ path: file });
    });
    await p.goto('http://mimi.test/siamese-v2/day/index.html');
    await p.waitForFunction(() => window.ready);
    await p.click('#play');
    const { movie, sheet, frames, duration } = await p.evaluate(async () => {
      const draw = await DayView.load();
      const bg = new Image();
      bg.src = '../../home-v2/courtyard.png';
      await bg.decode();
      function layer(w, h) {
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        return cv.getContext('2d');
      }
      const back = layer(864, 648), cat = layer(680, 510), c = layer(864, 648);
      const bh = 864 * bg.height / bg.width;
      back.drawImage(bg, 0, (648 - bh) * 0.36, 864, bh);
      function render(ms) {
        draw(cat, Day.sample(ms));
        c.drawImage(back.canvas, 0, 0);
        c.drawImage(cat.canvas, 92, 84);
      }
      render(0);
      const stream = c.canvas.captureStream(60);
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/mp4;codecs=avc1.42001F', videoBitsPerSecond: 5400000,
      });
      const data = [];
      recorder.ondataavailable = (e) => data.push(e.data);
      const done = new Promise((ok, fail) => {
        recorder.onstop = ok;
        recorder.onerror = fail;
      });
      recorder.start();
      const start = performance.now();
      await new Promise((ok) => requestAnimationFrame(function tick(now) {
        render(Math.min(Day.total - 1, Math.max(0, now - start)));
        if (now - start < Day.total) requestAnimationFrame(tick);
        else ok();
      }));
      recorder.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(data, { type: 'video/mp4' });
      const video = document.createElement('video');
      video.src = URL.createObjectURL(blob);
      video.muted = true;
      await new Promise((ok, fail) => {
        video.onloadedmetadata = ok;
        video.onerror = fail;
      });
      const sheet = layer(1152, 765);
      const samples = [0.4, 2.9, 5.6, 7.04, 7.23, 7.58, 8.5, 9.85, 12.98, 13.83, 14.68, 15.52];
      for (const [i, sec] of samples.entries()) {
        await new Promise((ok, fail) => {
          video.onseeked = ok;
          video.onerror = fail;
          video.currentTime = sec;
        });
        const x = i % 4 * 288, y = Math.floor(i / 4) * 255;
        sheet.drawImage(video, x, y, 288, 216);
        sheet.fillStyle = '#fff9ed';
        sheet.fillRect(x, y + 216, 288, 39);
        sheet.fillStyle = '#235847';
        sheet.font = 'bold 16px Microsoft YaHei';
        sheet.fillText(Day.sample(sec * 1000).label, x + 16, y + 241);
        sheet.font = '14px monospace';
        sheet.fillText(sec.toFixed(2) + ' s', x + 209, y + 241);
      }
      const preview = layer(432, 324), frames = [];
      for (let ms = 0; ms < Day.total; ms += 50) {
        render(ms);
        preview.drawImage(c.canvas, 0, 0, 432, 324);
        frames.push(preview.canvas.toDataURL('image/webp', 0.84));
      }
      const movie = await new Promise((ok, fail) => {
        const reader = new FileReader();
        reader.onload = () => ok(reader.result);
        reader.onerror = fail;
        reader.readAsDataURL(blob);
      });
      return { movie, sheet: sheet.canvas.toDataURL(), frames, duration: video.duration };
    });
    if (!(duration >= 15.8 && duration <= 16.3)) throw Error('MP4 duration ' + duration);
    const webp = animated(frames, 432, 324, 50);
    await p.evaluate(async (data) => {
      const img = new Image();
      img.src = 'data:image/webp;base64,' + data;
      await img.decode();
      if (img.width !== 432 || img.height !== 324) throw Error('Invalid WebP size');
    }, webp.toString('base64'));
    fs.writeFileSync(path.join(__dirname, 'day.webp'), webp);
    for (const [name, url] of [['day.mp4', movie], ['steps.png', sheet]])
      fs.writeFileSync(path.join(__dirname, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('MP4 seconds', duration, 'WebP frames', frames.length);
  } finally {
    await browser.close();
  }
})();
