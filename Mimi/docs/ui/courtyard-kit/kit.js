(() => {
  const query = new URLSearchParams(location.search);
  const theme = ['a', 'b', 'c'].includes(query.get('t')) ? query.get('t') : 'a';
  document.body.className = theme;
  const get = (s) => document.querySelector(s);
  const box = get('main');
  const isBattle = box.classList.contains('battle');
  const params = location.search;
  const target = (page) => new URL(page + '.html' + params + location.hash, location.href).href;
  const level = () =>
    '<i>' +
    glyph(theme === 'b' ? 'sparkle' : 'paw') +
    '</i>第 3 关<i>' +
    glyph(theme === 'b' ? 'sparkle' : 'paw') +
    '</i>';
  const home = () => {
    if (!window.done) return requestAnimationFrame(home);
    box.querySelectorAll('.frame').forEach((e) => e.remove());
    for (const b of box.querySelectorAll('[data-id],#settings')) {
      const key =
        b.id === 'settings'
          ? 'gear'
          : ['cat', 'hanger', 'store', 'flag', 'gift', '', 'heart', 'coin', 'fish'][b.dataset.id];
      b.querySelector('canvas').outerHTML = glyph(key);
    }
    const play = get('#play');
    play.innerHTML = level();

    const remaining = Number(query.get('energy') ?? 18);
    get('strong').textContent = remaining + '/30';
    get('[data-id="6"]').onclick = () =>
      hint('每局消耗 5 点体力，还能玩 ' + Math.floor(remaining / 5) + ' 局');
    box.classList.add('dressed');
    play.onclick = () => {
      if (remaining < 5) return hint('体力不足，还差 ' + (5 - remaining) + ' 点');

      const url = new URL(target('battle'));
      url.searchParams.set('energy', remaining - 5);
      get('strong').textContent = remaining - 5 + '/30';
      location.href = url.href;
    };
    window.painted = true;
  };
  if (!isBattle) {
    home();
    return;
  }
  const resize = () => {
    box.style.transform = 'scale(' + Math.min(innerWidth / 390, innerHeight / 844) + ')';
  };
  resize();
  addEventListener('resize', resize);
  get('#pause').innerHTML = glyph('pause');
  const sets = ['shuffle', 'hammer', 'row', 'col'];
  get('.tools').innerHTML = sets
    .map(
      (g, i) =>
        '<div class="tool">' +
        glyph(g) +
        '<span>' +
        ['重新打乱', '猫爪锤', '消一行', '消一列'][i] +
        '</span><b></b></div>'
    )
    .join('');
  get('#back').onclick = () => (location.href = target('home'));
  const advance = (x, y) => window.mimi.clickAt((x / 390) * 520, (y / 844) * 1024);
  get('.cta').onclick = () =>
    get('#modal').classList.contains('win') ? advance(280, 235) : advance(190, 375);
  const palettes = {
    a: ['#fff0cf', '#92502e', '#ffd284', '#aa6437'],
    b: ['#222f50', '#1c2640', '#dfb770', '#293451'],
    c: ['#ffe6d8', '#843945', '#ffd5b9', '#733c42'],
  };
  // The main board and hit boxes are left to Game.ts. Only recolor the tray behind it.
  window.paintTray = (ctx, g) => {
    const [ground, outer, edge, inner] = palettes[theme];
    ctx.save();
    ctx.fillStyle = ground;
    ctx.fillRect(0, g.grid + 8, 390, 550);
    for (const [pad, color, dy] of [
      [9, outer, 3],
      [9, outer, 0],
      [7, edge, 0],
      [4, inner, 0],
    ]) {
      ctx.beginPath();
      ctx.roundRect(10 - pad, g.grid - pad + dy, 370 + 2 * pad, 370 + 2 * pad, pad + 11);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.restore();
  };
  let previous = '';
  window.refreshKit = (state, k) => {
    const { sound, stock, tool, paused, won, s } = state;
    const score = s.max - s.hp;
    const key = [sound, stock, tool, paused, won, s.round, score, k === 4].join('|');
    if (key === previous) return;
    previous = key;
    get('#controls').style.visibility = k === 4 ? 'hidden' : 'visible';
    get('#sound').innerHTML = glyph(sound ? 'sound' : 'mute');
    get('.wave').innerHTML = glyph(theme === 'b' ? 'sparkle' : 'paw') + '第 ' + s.round + ' 波';
    get('.meter').innerHTML =
      Array.from(
        { length: 10 },
        (_, i) =>
          '<i class="' + ((score * 10) / s.max >= i + 1 ? 'bloom' : '') + '">' + glyph('flower') + '</i>'
      ).join('') +
      '<b>' +
      score +
      ' / ' +
      s.max +
      '</b>';
    box.querySelectorAll('.tool').forEach((el, i) => {
      el.classList.toggle('selected', i === tool);
      el.classList.toggle('empty', !stock[i]);
      el.querySelector('b').textContent = stock[i];
    });
    const modal = get('#modal');
    modal.hidden = !paused && !won;
    modal.classList.toggle('win', won);
    get('h2').textContent = won ? '本波胜利' : '暂停休息';
    get('.cta').textContent = won ? '下一波' : '继续游戏';
    window.painted = true;
  };
})();
