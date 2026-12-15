const run = require('../browser.cjs');
run('cycle/index.html', async (p, write) => {
  const closeUp = process.argv.includes('--ears');
  const result = await p.evaluate(async (closeUp) => {
    const cv = document.createElement('canvas');
    cv.width = 864;
    cv.height = 720;
    const c = cv.getContext('2d');
    const animal = document.createElement('canvas');
    animal.width = 680;
    animal.height = 510;
    const g = animal.getContext('2d');
    const sky = new Image();
    sky.src = '../../home-v2/courtyard.png';
    await sky.decode();
    const t = Motion.track(() => 0.5),
      stream = cv.captureStream(30),
      data = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/mp4;codecs=avc1.42001E',
      videoBitsPerSecond: 5500000,
    });
    const end = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.ondataavailable = (e) => data.push(e.data);
    t.act('auto');
    const cues = closeUp
      ? [
          [450, 'ear'],
          [1320, 'farEar'],
          [2180, 'pet'],
          [3550, 'ear'],
          [4350, 'farEar'],
          [5140, 'pet'],
        ]
      : [
          [520, 'ear'],
          [1400, 'pet'],
          [2670, 'down'],
          [4650, 'pet'],
          [7870, 'stretch'],
        ];
    let clock = 0;
    function render(elapsed) {
      const slow = closeUp && elapsed >= 3200;
      const ms = slow ? 3200 + (elapsed - 3200) / 2 : elapsed;
      while (cues.length && cues[0][0] <= ms) {
        const [at, cmd] = cues.shift();
        t.tick(at - clock);
        clock = at;
        t.act(cmd);
      }
      const state = t.tick(ms - clock);
      clock = ms;
      c.drawImage(sky, 0, 340, sky.width, (sky.width * 720) / 864, 0, 0, 864, 720);
      Cat.draw(g, state, true);
      if (closeUp) {
        c.drawImage(animal, 14, 110, 1210, 908);
        c.fillStyle = '#fffcf2eb';
        c.beginPath();
        c.roundRect(602, 42, 213, 58, 29);
        c.fill();
        c.font = 'bold 26px Microsoft YaHei';
        c.textAlign = 'center';
        c.fillStyle = '#2d6a59';
        c.fillText(slow ? '动耳朵 · 半速' : '动耳朵 · 原速', 709, 80);
      } else c.drawImage(animal, 92, 155);
    }
    render(0);
    recorder.start();
    const begin = performance.now();
    await new Promise((resolve) => {
      function step(now) {
        render(Math.max(0, now - begin));
        if (now - begin < (closeUp ? 9050 : 12000)) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
    recorder.stop();
    await end;
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(data, { type: 'video/mp4' });
    const video = document.createElement('video');
    video.src = URL.createObjectURL(blob);
    video.muted = true;
    await new Promise((ok, no) => {
      video.onloadedmetadata = ok;
      video.onerror = no;
    });
    const preview = [];
    for (const time of closeUp ? [4.12] : [0.6, 2.96, 4.1, 5.5, 9.25, 11.2]) {
      await new Promise((resolve) => {
        video.onseeked = resolve;
        video.currentTime = time;
      });
      const sample = document.createElement('canvas');
      sample.width = 360;
      sample.height = 300;
      sample.getContext('2d').drawImage(video, 0, 0, 360, 300);
      preview.push(sample.toDataURL());
    }
    const file = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
    return { file, preview };
  }, closeUp);
  if (closeUp) {
    write('cycle/ears.mp4', result.file);
    write('cycle/ears-preview.png', result.preview[0]);
    return;
  }
  write('cycle/day.mp4', result.file);
  for (const [i, url] of result.preview.entries()) write('cycle/frame-' + i + '.png', url);
});
