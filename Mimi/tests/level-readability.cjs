const assert = require('node:assert/strict');

async function simulateColourVision(sheet) {
  await sheet.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      '<svg width="0" height="0" style="position:absolute"><filter id="sim" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="0.367 0.861 -0.228 0 0 0.280 0.673 0.047 0 0 -0.012 0.043 0.969 0 0 0 0 0 1 0"/></filter></svg>'
    )
  );
  await sheet.addStyleTag({ content: 'img{filter:url(#sim)}' });
}

// Sample the actual opening frame of level 5 in each display mode, including the cat under the ice.
exports.comparePieces = async function comparePieces(p, dir) {
  const capture = () =>
    p.evaluate(() => {
      const cv = document.querySelector('canvas');
      const { board } = mimi.inspect().layout;
      const crop = (i, cells, size) => {
        const target = document.createElement('canvas');
        target.width = target.height = size;
        const c = target.getContext('2d');
        const dx = (board.sx * cv.width) / 520;
        const dy = (board.sy * cv.height) / 1024;
        c.drawImage(
          cv,
          (cx(i) * cv.width) / 520 - 28 * dx,
          (cy(i) * cv.height) / 1024 - 28 * dy,
          56 * cells * dx,
          56 * cells * dy,
          0,
          0,
          size,
          size
        );
        return target.toDataURL();
      };
      return { pieces: [40, 30, 22, 41, 80].map((i) => crop(i, 1, 108)), grid: crop(0, 9, 740) };
    });
  const current = await capture();
  await p.keyboard.press('v');
  const classic = await capture();
  await p.keyboard.press('v');
  assert.deepEqual(await capture(), current);
  assert.equal(new Set(current.pieces).size, 5);
  current.pieces.forEach((src, i) => assert(src !== classic.pieces[i], 'changed piece ' + i));
  const sheet = await p
    .context()
    .browser()
    .newPage({ viewport: { width: 792, height: 588 } });
  try {
    const labels = ['纸箱', '冰块', '小鱼干', '爆米花兔', '星光猫头鹰'];
    await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;background:#fff3d6;color:#623619;font:bold 17px "Microsoft YaHei",sans-serif;text-align:center}
      header,main{display:flex;justify-content:space-between;margin:18px}
      header{margin:18px 44px 10px}img{display:block;border-radius:10px;margin:0 auto 6px}
      main{margin-top:0}main img{width:370px;margin-top:8px}
      </style><header>${current.pieces.map((src, i) => '<div><img src="' + src + '">' + labels[i] + '</div>').join('')}</header>
      <main><section>原版<img src="${classic.grid}"></section><section>新版<img src="${current.grid}"></section></main>`);
    await sheet.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
    await sheet.screenshot({ path: dir + '/pieces.png' });
    await sheet.addStyleTag({ content: 'img{filter:grayscale(1)}' });
    await sheet.screenshot({ path: dir + '/pieces-gray.png' });
    await simulateColourVision(sheet);
    await sheet.screenshot({ path: dir + '/pieces-colour.png' });
  } finally {
    await sheet.close();
  }
};

// Recreate the reported 6/7 position for rendering only. No fixture goes into the game.
exports.compareBoards = async function compareBoards(p, dir) {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => mimi.inspect().layout.w === 390);
  await p.evaluate(() => {
    mimi.inspect().level.index = 0;
    mimi.init();
    const rabbit = s.b[28],
      box = s.b[56];
    const fixture = [
      '012310000',
      '222330122',
      '032220011',
      '1R1221321',
      '232111100',
      '031122330',
      '30B201111',
      '331131113',
      '222001100',
    ].join('');
    s.b = Array.from(fixture, (k) => (k === 'R' ? rabbit : k === 'B' ? box : Number(k)));
    s.hp = 1;
    mimi.inspect().level.boxCount = 6;
    render();
  });
  const state = () => p.evaluate(() => JSON.stringify([s, mimi.inspect().level.boxCount, now]));
  const snapshot = await state();
  // Copy the live canvas view into a comparison layout without touching the source assets.
  const capture = async () =>
    p.evaluate(() => {
      const g = mimi.inspect().layout;
      const cv = document.querySelector('canvas');
      const target = document.createElement('canvas');
      target.width = 780;
      target.height = 790;
      target
        .getContext('2d')
        .drawImage(
          cv,
          0,
          ((g.grid - 12) * cv.height) / g.h,
          cv.width,
          (395 * cv.height) / g.h,
          0,
          0,
          780,
          790
        );
      return target.toDataURL();
    });
  const after = await capture();
  await p.keyboard.press('v');
  const before = await capture();
  assert(before !== after, 'classic and focus differ');
  await p.keyboard.press('v');
  assert.equal(await state(), snapshot);
  assert((await capture()) === after, 'visual toggle is reversible');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.evaluate(() => render());
  const still = await capture();
  await p.evaluate(() => {
    tick(675);
    render();
  });
  assert((await capture()) === still, 'reduced motion keeps the board still');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.evaluate(() => {
    tick(750);
    render();
  });
  assert((await capture()) !== still, 'partner motion resumes');
  const sheet = await p.context().browser().newPage();
  try {
    await sheet.setViewportSize({ width: 820, height: 458 });
    await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
      body{margin:0;background:#fff3d6;display:flex;gap:16px;padding:12px;font:bold 19px "Microsoft YaHei";color:#70421f}
      section{text-align:center;line-height:38px}img{width:390px;display:block;border-radius:12px}
      </style><section>调整前<img src="${before}"></section><section>调整后<img src="${after}"></section>`);
    await sheet.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())));
    await sheet.screenshot({ path: dir + '/comparison.png' });
    await sheet.addStyleTag({ content: 'img{filter:grayscale(1)}' });
    await sheet.screenshot({ path: dir + '/grayscale.png' });
    await simulateColourVision(sheet);
    await sheet.screenshot({ path: dir + '/colour-check.png' });
  } finally {
    await sheet.close();
  }
};
