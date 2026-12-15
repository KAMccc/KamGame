// Sleep coordinates are independent of the standing pose. Both orientations use the same local frame.
const Nap = (() => {
  const width = 768,
    height = 384,
    eyeBox = [552, 168, 192, 72];
  let eyes, back, tip, still;
  function layer(w = width, h = height) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el.getContext('2d');
  }
  async function load(root = '.') {
    const [body, eyelids] = await Promise.all(
      ['nap.png', 'peek.png'].map(async (path) => {
        const img = new Image();
        img.src = root + '/' + path;
        await img.decode();
        return img;
      })
    );
    if (
      body.width !== width ||
      body.height !== height ||
      eyelids.width !== eyeBox[2] ||
      eyelids.height !== eyeBox[3]
    )
      throw Error('睡姿资源尺寸不匹配');
    eyes = eyelids;
    const fixed = layer();
    fixed.drawImage(body, 0, 0);
    // The chest rises under the cloth. Keep the head, clasp, tail and resting legs fixed.
    const matte = layer();
    matte.filter = 'blur(8px)';
    matte.fill(new Path2D('M60 165L160 25H437L426 130L442 176L435 240L305 261L170 205Z'));
    const cap = layer();
    cap.drawImage(body, 0, 0);
    cap.globalCompositeOperation = 'destination-in';
    cap.drawImage(matte.canvas, 0, 0);
    const roll = cap.createLinearGradient(95, 0, 202, 0);
    roll.addColorStop(0, 'transparent');
    roll.addColorStop(1, 'black');
    cap.fillStyle = roll;
    cap.fillRect(0, 0, width, height);
    back = cap.canvas;
    // Articulated end of the tail. Keep an overlapping root and put the hidden cream fur behind it.
    const end = new Path2D('M270 315 C296 316 331 294 360 294 Q405 290 426 324 L426 341 L270 380Z');
    const tail = layer();
    tail.clip(end);
    tail.drawImage(body, 0, 0);
    tip = tail.canvas;
    fixed.save();
    fixed.clip(new Path2D('M282 317 L310 308 Q366 282 426 305 L427 339 L386 342 L286 369Z'));
    fixed.clearRect(298, 270, 133, 114);
    fixed.clip(new Path2D('M307 266 H435 L435 325 Q369 323 307 318Z'));
    fixed.drawImage(body, 313, 250, 125, 41, 303, 290, 125, 38);
    fixed.restore();
    still = fixed.canvas;
  }
  function paint(c, { openness = 0, breath = 0, flick = 0, mirror = false } = {}) {
    c.save();
    if (mirror) {
      c.translate(width, 0);
      c.scale(-1, 1);
    }
    c.drawImage(still, 0, 0);
    if (breath > 0) {
      c.save();
      c.translate(435, 172);
      c.rotate(0.015 * breath);
      c.translate(-435, -172);
      c.drawImage(back, 0, 0);
      c.restore();
    }
    {
      c.save();
      c.translate(282, 354);
      c.rotate(-0.08 * flick);
      c.translate(-282, -354);
      c.drawImage(tip, 0, 0);
      c.restore();
    }
    if (openness > 0) {
      c.globalCompositeOperation = 'source-atop';
      c.globalAlpha = openness;
      c.drawImage(eyes, ...eyeBox);
    }
    c.restore();
  }
  function touches(x, y, mirror) {
    const u = mirror ? width - 1 - Math.floor(x) : Math.floor(x),
      v = Math.floor(y);
    if (u < 0 || u >= width || v < 0 || v >= height) return false;
    const row = napHitRows[v];
    for (let i = 0; i < row.length; i += 2) {
      if (u >= row[i] && u < row[i + 1]) return true;
    }
    return false;
  }
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  function track() {
    let start = -Infinity,
      from = 0;
    function eye(t) {
      const d = t - start;
      if (d < 0 || d >= 2800) return 0;
      if (d < 260) return from + (1 - from) * smooth(d / 260);
      if (d < 1670) return 1;
      if (d < 2120) return 1 - 0.58 * smooth((d - 1670) / 450);
      return 0.42 * (1 - smooth((d - 2120) / 680));
    }
    function wake(t) {
      from = eye(t);
      start = t;
    }
    function sample(t) {
      const phase = (t % 3650) / 3650,
        age = t - start;
      const breath = phase < 0.4 ? smooth(phase / 0.4) : 1 - smooth((phase - 0.4) / 0.6);
      const beat = age < 3200 ? age - 420 : (t % 10800) - 7000;
      const flick =
        beat < 0 || beat > 980 ? 0 : beat < 340 ? smooth(beat / 340) : 1 - smooth((beat - 340) / 640);
      return {
        openness: eye(t),
        breath,
        flick,
        label: age < 260 ? '听见了' : age < 1670 ? '偷偷看你' : age < 2800 ? '又困了' : '晒太阳',
      };
    }
    return { wake, sample };
  }
  return { load, paint, touches, track, width, height, eyeBox };
})();
