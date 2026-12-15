// Additional home skins on top of the unmodified H1 courtyard and cat actors.
(async () => {
  const id = new URLSearchParams(location.search).get('v');
  const view = ['D', 'E', 'F'].includes(id) ? id : 'D';
  const stage = document.querySelector('main');
  const fetchSheet = async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  const [sheet, garden] = await Promise.all([
    fetchSheet('../home-garden/sheet.png'),
    fetchSheet('../../../assets/art/garden.png'),
  ]);
  while (!window.done) await new Promise(requestAnimationFrame);
  stage.querySelectorAll('.frame').forEach((el) => el.remove());
  stage.classList.add(view);
  const items = art.items;
  // Edges measured in native texels. Game sprites are just sampled, never edited.
  const rect = {
    map: [sheet, 24, 74, 283, 265],
    book: [sheet, 335, 62, 284, 285],
    cape: [sheet, 630, 53, 299, 288],
    shop: [sheet, 946, 54, 286, 292],
    gear: [sheet, 20, 396, 294, 294],
    wrap: [sheet, 328, 390, 288, 301],
    maple: [sheet, 23, 742, 583, 208],
    ocean: [sheet, 636, 743, 596, 206],
    scroll: [sheet, 623, 998, 614, 224],
    star: [garden, 16, 801, 24, 31],
    kitty: [items, 31, 33, 386, 385],
    dress: [items, 429, 20, 383, 394],
    parcel: [items, 419, 442, 404, 378],
    energy: [items, 9, 871, 403, 353],
    coin: [items, 426, 855, 378, 379],
    fish: [items, 819, 869, 431, 345],
  };
  const sprite = (name, w, h, cls = 'token') => {
    const [source, x, y, sw, sh] = rect[name];
    const cv = document.createElement('canvas'),
      ctx = cv.getContext('2d');
    h = h || Math.round((w * sh) / sw);
    cv.className = cls;
    cv.setAttribute('aria-hidden', 'true');
    const scale = Math.max(1, devicePixelRatio);
    cv.width = Math.round(w * scale);
    cv.height = Math.round(h * scale);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, x, y, sw, sh, 0, 0, cv.width, cv.height);
    return cv;
  };
  const buttons = stage.querySelectorAll('nav button');
  const verbs = {
    D: [
      ['map', 59],
      ['kitty', 55],
      ['cape', 57],
      ['shop', 54],
    ],
    E: [
      ['map', 55],
      ['book', 54],
      ['cape', 55],
      ['shop', 51],
    ],
    F: [
      ['map', 51],
      ['kitty', 50],
      ['dress', 49],
      ['shop', 48],
    ],
  }[view];
  buttons.forEach((btn, i) => {
    btn.querySelector('canvas').replaceWith(sprite(...verbs[i]));
    if (view === 'D' && i < 3) {
      btn.append(sprite('star', 11, 14, 'trim'));
      if (i === 0) btn.append(sprite('star', 10, 13, 'trim'));
    }
  });
  const settings = stage.querySelector('#settings');
  settings.querySelector('canvas').replaceWith(sprite('gear', 28));
  stage
    .querySelector('#gift canvas')
    .replaceWith(sprite(view === 'E' ? 'parcel' : 'wrap', view === 'D' ? 44 : 45));
  stage.querySelectorAll('section button').forEach((btn, i) => {
    const w = { D: [28, 26, 32], E: [35, 33, 37], F: [29, 26, 31] }[view][i];
    btn.querySelector('canvas').replaceWith(sprite(['energy', 'coin', 'fish'][i], w));
  });
  const play = stage.querySelector('#play');
  play.replaceChildren(document.createTextNode('第 3 关'));
  if (view === 'D') {
    // Same vector seal as the battle wave label in concepts/garden.html.
    play.insertAdjacentHTML(
      'afterbegin',
      '<svg class="badge" aria-hidden="true" viewBox="0 0 48 48" stroke="#773f22" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="23" fill="#f5bb5e"/><circle cx="24" cy="24" r="19" fill="#d98739" stroke="#ffeeab"/><g transform="translate(5 5) scale(.8)" fill="#fff5cd" stroke="none"><ellipse cx="10" cy="20" rx="5" ry="6" transform="rotate(-25 10 20)"/><ellipse cx="19" cy="12" rx="4.7" ry="6"/><ellipse cx="30" cy="12" rx="4.7" ry="6"/><ellipse cx="39" cy="20" rx="5" ry="6" transform="rotate(25 39 20)"/><path d="M12 32Q24 12 36 32C40 46 28 38 24 38S8 46 12 32Z"/></g></svg>'
    );
  } else if (view === 'E') {
    play.prepend(sprite('maple', 238, 77, 'backing'));
    stage.querySelector('nav').prepend(sprite('scroll', 383, 109, 'backing'));
  } else {
    play.prepend(sprite('ocean', 220, 73, 'backing'));
    for (const prop of ['right', 'left']) {
      const star = sprite('star', 13, 16, 'trim');
      star.style[prop] = '20px';
      play.append(star);
    }
  }
  stage.classList.add('dressed');
  await document.fonts.ready;
  window.dressed = true;
})();
