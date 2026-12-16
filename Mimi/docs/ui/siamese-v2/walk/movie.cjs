// Offline recording from the same rig, pose sampler and compositor as index.html.
const { chromium } = require('playwright-core');
const fs = require('node:fs'),
  path = require('node:path');
const follow = process.argv.includes('--follow');
const live = follow || !process.argv.includes('--gaze');
function png(file) {
  return 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, file)).toString('base64');
}
// Package the browser's opaque WebP frames without a separate encoder.
function animated(frames, width, height, ms) {
  function number(v, n) {
    const b = Buffer.alloc(n);
    b.writeUIntLE(v, 0, n);
    return b;
  }
  function chunk(tag, data) {
    return Buffer.concat([Buffer.from(tag), number(data.length, 4), data, Buffer.alloc(data.length % 2)]);
  }
  const size = Buffer.concat([number(width - 1, 3), number(height - 1, 3)]);
  const parts = [
    Buffer.from('WEBP'),
    chunk('VP8X', Buffer.concat([number(2, 4), size])),
    chunk('ANIM', Buffer.alloc(6)),
  ];
  for (const url of frames) {
    const still = Buffer.from(url.split(',')[1], 'base64');
    // Chrome can wrap the image in a VP8X header with an sRGB profile.
    let offset = 12;
    while (offset + 8 <= still.length && still.toString('ascii', offset, offset + 4) !== 'VP8 ') {
      const n = still.readUInt32LE(offset + 4);
      offset += 8 + n + (n % 2);
    }
    if (offset + 8 > still.length) throw Error('Missing VP8 chunk');
    const length = still.readUInt32LE(offset + 4);
    parts.push(
      chunk(
        'ANMF',
        Buffer.concat([
          Buffer.alloc(6),
          size,
          number(ms, 3),
          number(2, 1),
          still.subarray(offset, offset + 8 + length + (length % 2)),
        ])
      )
    );
  }
  return chunk('RIFF', Buffer.concat(parts));
}
module.exports = { animated };
if (require.main === module) (async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage();
    for (const f of ['../rig.js', '../draw.js', '../../siamese-v1/actor.js', '../../siamese-v1/sleep/nap.js',
      '../../siamese-v1/cycle/motion.js', 'gait.js', 'face.js', 'render.js'])
      await p.addScriptTag({ path: path.join(__dirname, f) });
    if (follow) await p.addScriptTag({ path: path.join(__dirname, '../follow/motion.js') });
    const files = await p.evaluate(() => rig.parts.map((x) => x.id));
    const { movie, sheet, frames } = await p.evaluate(
      async ({ src, yard, live, follow }) => {
        const render = follow ? Follow.create() : WalkView.draw;
        const options = { drape: true, swing: true, belly: true };
        const images = await WalkView.load((id) => src[id]);
        const heads = await WalkFace.load(images, (id) => src[id]);
        const bg = new Image();
        bg.src = yard;
        await bg.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 864;
        canvas.height = 648;
        const c = canvas.getContext('2d');
        const back = document.createElement('canvas');
        back.width = 864;
        back.height = 648;
        const bh = (864 * bg.height) / bg.width;
        back.getContext('2d').drawImage(bg, 0, (648 - bh) * 0.36, 864, bh);
        function paint(ms) {
          const half = ms >= 4800;
          const time = half ? (ms - 4800) * 0.5 : ms;
          c.drawImage(back, 0, 0);
          const msFace = follow && half ? 4800 + time : time;
          render(c, images, Walk.sample(time / 1600), live ? { ...options, heads, face: WalkFace.sample(msFace) } : {});
          c.fillStyle = '#fff8e4ee';
          c.beginPath();
          c.roundRect(22, 20, 178, 46, 23);
          c.fill();
          c.fillStyle = '#235847';
          c.font = 'bold 21px Microsoft YaHei';
          c.textAlign = 'center';
          c.fillText((follow ? '披风随动' : live ? '眨眼动耳' : '稳定视线') + (half ? ' · 半速' : ' · 原速'), 111, 51);
        }
        paint(0);
        const stream = canvas.captureStream(60);
        const rec = new MediaRecorder(stream, {
          mimeType: 'video/mp4;codecs=avc1.42001F',
          videoBitsPerSecond: 5600000,
        });
        const data = [];
        rec.ondataavailable = (e) => data.push(e.data);
        const done = new Promise((resolve) => (rec.onstop = resolve));
        rec.start();
        const start = performance.now();
        await new Promise((resolve) =>
          requestAnimationFrame(function frame(now) {
            paint(Math.max(0, now - start));
            if (now - start < 11200) requestAnimationFrame(frame);
            else resolve();
          })
        );
        rec.stop();
        await done;
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(data, { type: 'video/mp4' });
        const video = document.createElement('video');
        video.src = URL.createObjectURL(blob);
        video.muted = true;
        await new Promise((ok, no) => {
          video.onloadedmetadata = ok;
          video.onerror = no;
        });
        const sheet = document.createElement('canvas');
        sheet.width = 1040;
        sheet.height = 470;
        const g = sheet.getContext('2d');
        for (let i = 0; i < 8; i++) {
          await new Promise((ok, no) => {
            video.onseeked = ok;
            video.onerror = no;
            video.currentTime = live && !follow ? [5.9, 6.14, 6.23, 6.35, 6.56, 6.72, 6.81, 7.12][i] : 4.8 + i * 0.4;
          });
          const x = (i % 4) * 260,
            y = Math.floor(i / 4) * 235;
          g.fillStyle = '#fff9ed';
          g.fillRect(x, y, 260, 40);
          g.drawImage(video, 0, 0, 864, 648, x, y + 40, 260, 195);
          g.fillStyle = '#245b50';
          g.font = 'bold 13px Microsoft YaHei';
          g.textAlign = 'center';
          const name = follow ? '半速 · ' + (i * 0.4).toFixed(1) + ' 秒'
            : live ? ['睁眼', '合眼', '闭眼', '睁开', '起耳', '近耳先动', '远耳跟随', '回弹'][i]
            : i % 2 === 0 ? Walk.legs[i / 2].name + '落地' : '迈步';
          g.fillText(name, x + 130, y + 26);
        }
        const movie = await new Promise((ok) => {
          const r = new FileReader();
          r.onload = () => ok(r.result);
          r.readAsDataURL(blob);
        });
        const frames = [];
        const pair = document.createElement('canvas');
        pair.width = 864;
        pair.height = 394;
        const ctx = pair.getContext('2d');
        ctx.font = 'bold 20px Microsoft YaHei';
        ctx.textAlign = 'center';
        for (let frame = 0; frame < 64; frame++) {
          for (let side = 0; side < 2; side++) {
            const on = Boolean(side);
            c.clearRect(0, 0, 864, 648);
            const pose = Walk.sample(frame / 64, { headMode: live || on ? 'stable' : 'nod' });
            const paintSide = follow && on ? render : WalkView.draw;
            paintSide(c, images, pose, follow || (live && on)
              ? { ...options, heads, face: WalkFace.sample(frame * 25) } : {});
            ctx.fillStyle = on ? '#dfefe8' : '#f6eddb';
            ctx.fillRect(side * 432, 0, 432, 394);
            ctx.fillStyle = on ? '#1a6757' : '#6f5941';
            const label = follow ? (on ? 'B4 随动 · 半速' : 'B1 原版 · 半速')
              : live ? (on ? '眨眼动耳 · 半速' : '稳定视线 · 半速')
              : (on ? '新版 · 稳定视线' : '旧版 · 随步点头');
            ctx.fillText(label, side * 432 + 216, 38);
            if (live && !follow) ctx.drawImage(canvas, 392, 26, 464, 348, side * 432, 56, 432, 324);
            else ctx.drawImage(canvas, side * 432, 56, 432, 324);
          }
          frames.push(pair.toDataURL('image/webp', 0.89));
        }
        return { movie, sheet: sheet.toDataURL(), frames };
      },
      {
        live, follow,
        src: {
          ...Object.fromEntries(files.map((id) => [id, png('../parts/' + id + '.png')])),
          half: png('../../siamese-v1/half.png'), closed: png('../../siamese-v1/closed.png'),
        },
        yard: png('../../home-v2/courtyard.png'),
      }
    );
    const webp = animated(frames, 864, 394, live ? 50 : 25);
    await p.evaluate(async (data) => {
      const img = new Image();
      img.src = 'data:image/webp;base64,' + data;
      await img.decode();
      if (img.width !== 864 || img.height !== 394) throw Error('Invalid comparison size');
    }, webp.toString('base64'));
    const base = follow ? '../follow/cape' : live ? 'face' : 'gaze';
    fs.writeFileSync(path.join(__dirname, live ? base + '-compare.webp' : 'head-compare.webp'), webp);
    for (const [file, data] of [
      [base + '.mp4', movie],
      [base + '-steps.png', sheet],
    ])
      fs.writeFileSync(path.join(__dirname, file), Buffer.from(data.split(',')[1], 'base64'));
  } finally {
    await b.close();
  }
})();
