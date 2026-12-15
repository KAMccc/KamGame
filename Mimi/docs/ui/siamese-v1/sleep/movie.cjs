const run = require('../browser.cjs');
run('sleep/index.html', async (p, write) => {
  const result = await p.evaluate(async () => {
    const cv = document.createElement('canvas');
    cv.width = 864;
    cv.height = 648;
    const c = cv.getContext('2d');
    const animal = document.createElement('canvas');
    animal.width = 768;
    animal.height = 384;
    const g = animal.getContext('2d');
    const sky = new Image();
    sky.src = '../../home-v2/courtyard.png';
    await sky.decode();
    const t = Nap.track(),
      stream = cv.captureStream(30),
      data = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/mp4;codecs=avc1.42001E',
      videoBitsPerSecond: 5500000,
    });
    const end = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.ondataavailable = (e) => data.push(e.data);
    function shadow(x, y, w, h) {
      c.save();
      c.translate(x, y);
      c.scale(w, h);
      const fill = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      fill.addColorStop(0, '#823d136b');
      fill.addColorStop(1, '#753b0b00');
      c.fillStyle = fill;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    function render(ms) {
      c.drawImage(sky, 0, 507, sky.width, sky.width * 0.75, 0, 0, 864, 648);
      shadow(431, 539, 417, 42);
      shadow(592, 568, 237, 23);
      g.clearRect(0, 0, 768, 384);
      Nap.paint(g, { ...t.sample(ms), mirror: true });
      c.drawImage(animal, 48, 209);
    }
    render(0);
    recorder.start();
    t.wake(1930);
    const begin = performance.now();
    await new Promise((resolve) => {
      function step(now) {
        render(Math.max(0, now - begin));
        if (now - begin < 7300) requestAnimationFrame(step);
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
    for (const time of [0.7, 2.7, 6.6]) {
      await new Promise((resolve) => {
        video.onseeked = resolve;
        video.currentTime = time;
      });
      const sample = document.createElement('canvas');
      sample.width = 360;
      sample.height = 270;
      sample.getContext('2d').drawImage(video, 0, 0, 360, 270);
      preview.push(sample.toDataURL());
    }
    const file = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
    return { file, preview };
  });
  write('sleep/nap.mp4', result.file);
  for (const [i, url] of result.preview.entries()) write('sleep/frame-' + i + '.png', url);
});
