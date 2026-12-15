const fs = require('fs'),
  assert = require('node:assert/strict');
require('./run.cjs')(async (p) => {
  const frames = await p.evaluate(() => {
    const a = document.createElement('canvas');
    a.width = 1400;
    a.height = 1060;
    const g = a.getContext('2d');
    const rests = duo.rests,
      cv = document.querySelector('canvas');
    for (let i = 0; i < 4; i++)
      for (let [j, [v, f]] of [
        [-1, 0],
        [0, 0.47],
        [1, 0.32],
        [1, 0.51],
        [1, 0.74],
      ].entries()) {
        duo.paperFrame();
        rests.paintIdle(i, v, v < 0 ? 0 : rests.lengths[i][v] * f, 1800);
        g.drawImage(cv, 0, 174, 560, 530, 280 * j, 265 * i, 280, 265);
      }
    return a.toDataURL('image/jpeg', 0.94).split(',')[1];
  });
  fs.writeFileSync('preview/rests.jpg', Buffer.from(frames, 'base64'));
  const report = await p.evaluate(() => {
    let count = 0,
      interrupted = 0;
    const rest = duo.rests,
      check = (v, m) => {
        if (!v) throw Error(m);
      };
    for (let cat = 0; cat < 4; cat++) {
      init();
      active = cat;
      rest.reset();
      const before = JSON.stringify(s);
      let prev = -1;
      for (let j = 0; j < 12; j++) {
        let delta = rest.state().nextAt - now;
        check(delta >= 3000 && delta <= 7000, 'delay');
        tick(delta - 1);
        check(rest.state().which === -1, 'too soon');
        tick(2);
        let v = rest.state().which;
        check(v >= 0 && v !== prev, 'variant');
        prev = v;
        paused = true;
        const tmp = now;
        tick(3000);
        check(tmp === now, 'pause');
        paused = false;
        tick(rest.lengths[cat][v]);
        check(rest.state().which === -1, 'settle');
        count++;
      }
      check(before === JSON.stringify(s), 'puzzle changed');
      for (let target = 0; target < 4; target++)
        for (let k = 0; k < 2; k++) {
          init();
          active = cat;
          rest.reset();
          tick(rest.state().nextAt - now + 456);
          const i = options(s).find((g) => s.b[g.i] === target).i;
          render();
          clickAt(cx(i), cy(i));
          render();
          check(attack && active === target, 'tap interrupted');
          tick(3000);
          render();
          check(
            !attack &&
              rest.state().which === -1 &&
              rest.state().cat === target &&
              rest.state().nextAt >= now + 3000,
            'restart'
          );
          interrupted++;
        }
    }
    return { count, interrupted };
  });
  console.log(report);
}, 'FourPaws.html', 'wave-studio');
