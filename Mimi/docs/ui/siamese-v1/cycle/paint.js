// Frame registration in a 680 x 510 local space. Offsets pin feet to y=452.
// [sheet, source x,y,w,h, draw x, contact y in the source, uniform scale]
const Cat = (() => {
  const poses = {
    bend: [0, 48, 3, 552, 405, 54, 402, 1.08],
    kneel: [0, 658, 33, 572, 381, 34, 402, 1.04],
    fold: [0, 12, 443, 600, 365, 22, 794, 1],
    tuck: [0, 640, 450, 600, 360, 20, 788, 1],
    rest: [0, 30, 855, 586, 363, 28, 1178, 1.015],
    sink: [0, 642, 874, 610, 340, 32, 1179, 1.012],
    lift: [1, 85, 74, 506, 315, 49, 371, 1.13],
    push: [1, 692, 44, 508, 348, 71, 369, 1.1],
    reach: [1, 86, 428, 518, 374, 77, 792, 1.08],
    bow: [1, 676, 409, 566, 400, 92, 800, 1.035],
    brace: [1, 64, 853, 510, 383, 88, 1215, 1.1],
    arch: [1, 692, 832, 495, 405, 106, 1217, 1.095],
  };
  const sheets = [],
    faces = {};
  async function load() {
    await Promise.all([
      Siamese.load('..'),
      Nap.load('../sleep'),
      ...['lower', 'stretch'].map(async (key, i) => {
        const img = (sheets[i] = new Image());
        img.src = key + '.png';
        await img.decode();
      }),
    ]);
    for (const eye of ['open', 'half', 'closed']) {
      const cv = document.createElement('canvas');
      cv.width = 570;
      cv.height = 464;
      const c = cv.getContext('2d');
      c.scale(2, 2);
      Siamese.paint(c, eye);
      faces[eye] = cv;
    }
  }
  const tip = new Path2D('M0 0H163V120L112 113L47 147L0 148Z');
  const tipFill = new Path2D('M0 0H163V121L112 126L47 157L0 158Z');
  // Pin the fur line. Sample the existing ear along its height so the cartilage
  // can turn first and the last few millimetres of the tip can follow.
  function pinna(c, img, x, w, base, top, axis, travel, turn, tip) {
    if (!turn && !tip) return;
    const length = base - top;
    for (let y = 0; y < base; y++) {
      const t = Math.min(1, (base - y) / length);
      const bend = t * t * (1.9 - 0.9 * t);
      const a = bend * (turn + (tip - turn) * t * 0.67);
      const dx = travel * a;
      const dy = (0.33 * a + 0.12 * a * a) * Math.abs(travel);
      const width = 1 - 0.11 * a;
      if (y < dy) continue;
      c.drawImage(img, x, y - dy, w, 1, x + dx + (axis - x) * (1 - width), y, w * width, 1);
    }
  }
  function stand(c, f) {
    c.save();
    c.translate(65, 2);
    const img = faces[f.eye || 'open'];
    const near = f.ear || f.tip,
      far = f.far || f.farTip;
    if (!f.tail && !near && !far) {
      c.drawImage(img, 0, 0);
      c.restore();
      return;
    }
    const cut = new Path2D();
    cut.rect(0, 0, 570, 464);
    if (f.tail) cut.addPath(tip);
    if (near) cut.rect(292, 0, 148, 78);
    if (far) cut.rect(440, 0, 123, 72);
    c.save();
    c.clip(cut, 'evenodd');
    c.drawImage(img, 0, 0);
    c.restore();
    function hinge(path, x, y, rad) {
      c.save();
      c.translate(x, y);
      c.rotate(rad);
      c.translate(-x, -y);
      c.clip(path);
      c.drawImage(img, 0, 0);
      c.restore();
    }
    if (f.tail) hinge(tipFill, 78, 120, 0.088 * f.tail);
    if (near) pinna(c, img, 292, 148, 78, 13, 365, -26, f.ear, f.tip ?? f.ear);
    if (far) pinna(c, img, 440, 123, 72, 18, 483, 19, f.far, f.farTip ?? f.far);
    c.restore();
  }
  function paint(c, f, mirror = false) {
    c.save();
    if (mirror) {
      c.translate(680, 0);
      c.scale(-1, 1);
    }
    if (f.name === 'stand') stand(c, f);
    else if (f.name === 'sleep' || f.name === 'peek') {
      c.save();
      c.translate(31, 188);
      c.scale(0.8, 0.8);
      Nap.paint(c, f);
      c.restore();
    } else {
      const [sheet, x, y, w, h, left, ground, s] = poses[f.name];
      c.drawImage(sheets[sheet], x, y, w, h, left, 452 - (ground - y) * s, w * s, h * s);
    }
    c.restore();
  }
  function hit(x, y, state, mirror) {
    const u = mirror ? 680 - x : x;
    if (state.name === 'sleep') return Nap.touches((u - 31) / 0.8, (y - 188) / 0.8, false) ? 'pet' : null;
    if (state.name !== 'stand') return null;
    if (((u - 444) / 55) ** 2 + ((y - 58) / 53) ** 2 <= 1) return 'ear';
    if (((u - 548) / 36) ** 2 + ((y - 61) / 38) ** 2 <= 1) return 'farEar';
    if (Siamese.headHit((u - 65) / 2, (y - 2) / 2, false)) return 'pet';
    return null;
  }
  function draw(c, f, mirror) {
    c.clearRect(0, 0, 680, 510);
    paint(c, f, mirror);
    c.save();
    if (mirror) {
      c.translate(680, 0);
      c.scale(-1, 1);
    }
    c.globalCompositeOperation = 'destination-over';
    function shadow(x, y, w, h) {
      c.save();
      c.translate(x, y);
      c.scale(w, h);
      const fill = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      fill.addColorStop(0, '#763d1566');
      fill.addColorStop(1, '#783c1200');
      c.fillStyle = fill;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    const low = ['fold', 'tuck', 'rest', 'sink', 'sleep', 'peek', 'lift'].includes(f.name);
    const forward = f.name === 'bow' || f.name === 'reach';
    shadow(345, 450, low ? 330 : 300, 31);
    shadow(low ? 198 : 176, low ? 458 : 451, low ? 190 : 112, low ? 27 : 16);
    shadow(forward ? 540 : low ? 484 : 464, 451, forward ? 138 : 120, 16);
    c.restore();
  }
  return { load, paint, draw, poses, hit };
})();
