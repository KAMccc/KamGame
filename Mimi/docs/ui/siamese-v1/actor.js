// Local units follow the original 285 x 232 standing crop. No DOM or Cocos state in timing.
const Siamese = (() => {
  const sheets = {};
  const width = 285,
    height = 232,
    anchor = [141, 225],
    head = [213, 68, 59, 58];
  async function load(root = '.') {
    await Promise.all(
      ['pic', 'half', 'closed'].map((key) => {
        const img = (sheets[key] = new Image());
        img.src = root + '/' + (key === 'pic' ? '../../../assets/art/pic.png' : key + '.png');
        return img.decode();
      })
    );
  }
  function paint(c, eye, mirror = false) {
    c.save();
    if (mirror) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    c.translate(-548, -161);
    c.clip(new Path2D(masks[0]));
    c.drawImage(sheets.pic, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    if (eye !== 'open') c.drawImage(sheets[eye], 755, 220, 72, 33);
    c.restore();
  }
  function headHit(x, y, mirror) {
    return (((mirror ? width - x : x) - head[0]) / head[2]) ** 2 + ((y - head[1]) / head[3]) ** 2 <= 1;
  }
  function track() {
    let start = -Infinity,
      kind = 'blink',
      release = 0,
      next = 2000,
      hold = null;
    function trigger(now, k, held = false) {
      start = now;
      kind = k;
      hold = held ? now : null;
      release = now + (k === 'blink' ? 95 : 740);
      next = release + 2500 + Math.random() * 3300;
    }
    function up(t) {
      if (hold === null) return;
      release = Math.max(t + 175, start + 700);
      hold = null;
      next = release + 3200;
    }
    function sample(now, auto = true) {
      if (hold !== null && now - hold > 4200) up(now);
      if (auto && hold === null && now >= next) trigger(now, 'blink');
      const pet = kind === 'pet',
        t = now - start;
      if (t < 0) return 'open';
      if (t < (pet ? 125 : 44)) return 'half';
      if (hold !== null || now < release) return 'closed';
      return now < release + (pet ? 175 : 65) ? 'half' : 'open';
    }
    return { trigger, up, sample };
  }
  return { load, paint, width, height, headHit, track, anchor };
})();
