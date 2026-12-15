const run = require('./inspect.cjs');
const fs = require('node:fs');
run(async (p) => {
  await p.screenshot({ path: 'preview/studio.png' });
  const result = await p.evaluate(() => {
    const cv = document.createElement('canvas');
    cv.width = 1160;
    cv.height = 1154;
    const c = cv.getContext('2d'),
      src = document.querySelector('#full');
    c.fillStyle = '#fff6e6';
    c.fillRect(0, 0, cv.width, cv.height);
    function text(t, x, y, size, ink = '#68452f', center = false) {
      c.fillStyle = ink;
      c.textAlign = center ? 'center' : 'left';
      c.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
      c.fillText(t, x, y);
    }
    text('庭院小怪   /   动作分镜', 32, 53, 32, '#2e624c');
    text('喵了个咪  ·  四猫出击', 900, 51, 21, '#9a6034');
    function shot(row, col, title, t, hug = false) {
      lab.seek(t);
      const x = 32 + col * 276,
        y = 82 + row * 267;
      c.save();
      c.beginPath();
      c.roundRect(x, y, 264, 216, 16);
      c.clip();
      if (hug) c.drawImage(src, 458, 180, 582, 476, x, y, 264, 216);
      else c.drawImage(src, 518, 216, 522, 427, x, y, 264, 216);
      c.restore();
      text(title, x + 132, y + 246, 20, '#70442b', true);
    }
    const set = (m, mode, cat, k, hp = 60) => lab.setup(m, mode, cat, k, 390, hp, true);
    set('gray', 'idle', 3, 0);
    shot(0, 0, '灰毛团 · 待机', 0);
    shot(0, 1, '眨眼', 1160);
    set('gray', 'hit', 3, 0);
    shot(0, 2, '弹跳受击', 464);
    set('gray', 'exit', 3, 0);
    shot(0, 3, '翻滚退场', 616);
    set('parcel', 'idle', 3, 0);
    shot(1, 0, '纸箱精 · 探头', 0);
    set('parcel', 'idle', 3, 0, 39);
    shot(1, 1, '箱角开裂', 1600);
    set('parcel', 'idle', 3, 0, 19);
    shot(1, 2, '封条剥落', 0);
    set('parcel', 'hit', 3, 0, 39);
    shot(1, 3, '缩回箱内', 436);
    set('parcel', 'exit', 3, 0);
    shot(2, 0, '炸箱', 506);
    shot(2, 1, '逃跑', 670);
    set('gray', 'hit', 3, 4);
    shot(2, 2, '灰毛团 · 巨熊抱抱', 1674, true);
    set('parcel', 'hit', 3, 4);
    shot(2, 3, '纸箱精 · 巨熊抱抱', 1674, true);
    set('parcel', 'hit', 3, 4);
    shot(3, 0, '抱起前  1549 ms', 1549, true);
    shot(3, 1, '合掌  1550 ms', 1550, true);
    shot(3, 2, '松手前  1797 ms', 1797, true);
    shot(3, 3, '松手  1798 ms', 1798, true);
    const held = document.createElement('canvas');
    held.width = 540;
    held.height = 430;
    const ctx = held.getContext('2d');
    ctx.drawImage(lab.art.embrace, -411, -471);
    lab.drawHeldParcel(ctx, lab.art.monsters, -411, -471, 1254, 1254);
    return [cv.toDataURL(), held.toDataURL()];
  });
  for (let i = 0; i < result.length; i++)
    fs.writeFileSync(
      'preview/' + ['keyframes', 'held'][i] + '.png',
      Buffer.from(result[i].split(',')[1], 'base64')
    );
});
