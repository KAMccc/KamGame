// Use V2's actual icon crops, pet actions, energy demo and button styling.
(async () => {
  const [scene, pair] = location.hash.slice(1).split('-');
  const option = ['a', 'b', 'c'].indexOf(scene);
  const theme = Math.max(0, option);
  const pairs = ['01', '02', '03', '12', '13', '23'];
  const show = pairs.includes(pair) ? pair : pairs[Math.floor(Math.random() * 6)];
  const bg = ['', 'meadow', 'porch'][theme];
  if (bg) {
    const img = new Image();
    img.src = '../home-options/' + bg + '.png';
    await img.decode();
    const layer = document.querySelector('#middle');
    layer.style.cssText =
      'inset:0;pointer-events:none;background:center/cover url(' +
      img.src +
      ');mask-image:linear-gradient(transparent 108px,black 138px,black 552px,transparent 640px)';
  }
  while (!window.ready) await new Promise(requestAnimationFrame);
  const cats = Array.from(main.querySelectorAll('.cat'));
  const positions = [
    [
      [107, 461, 1.19],
      [260, 501, 1.15],
      [108, 584, 1.23],
      [269, 589, 1.22],
    ],
    [
      [101, 439, 1.1],
      [269, 459, 1.0],
      [111, 597, 1.3],
      [263, 576, 1.18],
    ],
    [
      [112, 484, 1.25],
      [280, 480, 1.03],
      [117, 553, 1.19],
      [268, 585, 1.3],
    ],
  ][theme];
  // Put two left-side or right-side cats diagonally across from one another.
  if (show === '02') positions[2] = [262, 584, 1.26];
  if (show === '13') positions[3] = [105, 584, 1.23];
  if (show === '01') positions[1][1] += 47;
  if (show === '23') positions[2][1] -= 52;
  cats.forEach((el, i) => {
    if (!show.includes(String(i))) {
      el.remove();
      return;
    }
    const [x, y, z] = positions[i];
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.transformOrigin = 'center bottom';
    el.style.transform = 'scale(' + z + ')';
    if ((show === '02' && i === 2) || (show === '13' && i === 3)) el.style.transform += ' scaleX(-1)';
    el.classList.toggle('sleep', i === 0);
  });
  main.style.visibility = 'visible';
  window.done = true;
})();
