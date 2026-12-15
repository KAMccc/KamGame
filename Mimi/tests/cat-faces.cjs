// Regression: ordinary cats in the main garden use the readable face sheet
// (108/128 avatar, alpha 0.87, wider identity-colour band) and the rendered
// board samples that same sheet.
const assert = require('node:assert/strict');
require('./run.cjs')(async (p) => {
  const data = await p.evaluate(() => {
    mimi.init(true);
    mimi.render();
    const cv = document.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const st = mimi.inspect();
    const g = st.layout;
    const b = st.s.b;
    const faces = st.faces;
    if (!faces) return { error: 'no faces sheet' };
    const fc = faces.getContext('2d');
    const read = (c, x, y) => Array.from(c.getImageData(Math.round(x), Math.round(y), 1, 1).data).slice(0, 3);
    const sheet = (id, rx, ry) => read(fc, id * 128 + rx * 128, ry * 128);
    const tileW = (54 * g.board.sx * cv.width) / 520;
    const tileH = (54 * g.board.sy * cv.height) / 1024;
    const rendered = (i, rx, ry) => {
      const col = i % 9,
        row = Math.floor(i / 9);
      const cx = (g.board.x + (36 + col * 56) * g.board.sx) * cv.width / 520;
      const cy = (g.board.y + (442 + row * 56) * g.board.sy) * cv.height / 1024;
      return read(ctx, cx + (rx - 0.5) * tileW, cy + (ry - 0.5) * tileH);
    };
    const out = { w: faces.width, h: faces.height, cats: [] };
    for (let id = 0; id < 4; id++) {
      const i = b.indexOf(id);
      out.cats.push({
        id,
        i,
        fillTop: sheet(id, 0.5, 6 / 128),
        fillLeft: sheet(id, 6 / 128, 0.5),
        center: sheet(id, 0.5, 0.5),
        renderTop: rendered(i, 0.5, 6 / 128),
        renderLeft: rendered(i, 6 / 128, 0.5),
        renderCenter: rendered(i, 0.5, 0.5),
      });
    }
    return out;
  });
  assert(!data.error, data.error);
  assert.equal(data.w, 512);
  assert.equal(data.h, 128);
  const fills = [
    [255, 188, 96],
    [142, 205, 238],
    [187, 215, 111],
    [255, 157, 184],
  ];
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  for (const c of data.cats) {
    assert(c.i >= 0, 'missing cat ' + c.id);
    assert(dist(c.fillTop, fills[c.id]) <= 8, `sheet fill top cat ${c.id}: ${c.fillTop}`);
    assert(dist(c.fillLeft, fills[c.id]) <= 8, `sheet fill left cat ${c.id}: ${c.fillLeft}`);
    assert(dist(c.center, fills[c.id]) > 40, `avatar missing at cat ${c.id}: ${c.center}`);
    assert(dist(c.renderTop, c.fillTop) <= 10, `rendered top cat ${c.id}: ${c.renderTop} vs ${c.fillTop}`);
    assert(dist(c.renderLeft, c.fillLeft) <= 10, `rendered left cat ${c.id}: ${c.renderLeft} vs ${c.fillLeft}`);
    assert(dist(c.renderCenter, c.center) <= 24, `rendered center cat ${c.id}: ${c.renderCenter} vs ${c.center}`);
  }
  console.log('Readable cat faces (108/128, alpha, identity band) match rendered main board for all 4 cats OK');
}, 'FourPaws.html', 'wave-studio');
