// Standalone UI studies, isolated from both the playable game and the original mockup.
(() => {
  const opts = new URLSearchParams(location.search);
  const blooming = opts.get('meter') === 'bloom';
  const type = blooming ? 'b' : opts.get('meter');
  if (!['a', 'b', 'c'].includes(type)) return;
  const bar = document.querySelector('.hp');
  const foe = document.querySelector('.foe');
  const style = document.createElement('style');
  style.textContent = `
  #screen .hp{left:0;right:0;top:258px;height:70px;display:block;background:none;box-shadow:none;border:0;border-radius:0;padding:0;z-index:3;pointer-events:none}
  #screen .hp .meter{width:390px;height:70px;position:static;overflow:visible;filter:none;display:block;}
  .hp .hit{position:absolute;inset:11px 6px 10px;pointer-events:auto;cursor:pointer}
  .hp text{letter-spacing:.25px;font-family:'Trebuchet MS',Arial,sans-serif;font-weight:900;text-shadow:none;text-anchor:middle;paint-order:stroke;stroke-linejoin:round}
  .hp .artwork{filter:drop-shadow(0 1.5px 1px #67402357)}
  .hp .fill{transition:width .4s ease}
  .hp .pointer{transition:transform .4s ease}
  .hp .portrait{position:absolute;left:327px;top:13px;width:39px;height:38px;filter:drop-shadow(0 1px 1px #60351266)}
  @media(prefers-reduced-motion:reduce){.hp .fill,.hp .pointer{transition:none}}
 `;
  document.head.appendChild(style);
  const grad = (id, ...colors) =>
    '<linearGradient id="' +
    id +
    '" x1="0" x2="0" y1="0" y2="1">' +
    colors
      .map((color, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + color + '"/>')
      .join('') +
    '</linearGradient>';
  const defs =
    '<defs>' +
    grad('leaf', '#cde66a', '#91bc4d', '#579349') +
    grad('shade', '#92cc67', '#549852', '#2b7248') +
    grad('bloom', '#fff5d6', '#ffcbad', '#ff9588') +
    grad('berry', '#ffb39b', '#ff746b', '#dc4453') +
    grad('pale', '#fffef4', '#fff6d8', '#e8cf9f') +
    grad('honey', '#fff8b6', '#ffc94e', '#e4852d') +
    grad('wood', '#fff0ae', '#f4cd84', '#e6ae62', '#ba7337') +
    grad('coral', '#ffc78f', '#ff8865', '#f66a58', '#e04b48', '#f67850') +
    grad('shell', '#fffdf0', '#fff6d6', '#f5d193') +
    grad('soil', '#764131', '#90503d', '#a25e46') +
    grad('jade', '#74ac75', '#4b8f67', '#26624c') +
    grad('ribbon', '#ffe7a2', '#fff8d2', '#fff4cb', '#f4d087') +
    '<linearGradient id="thread"><stop stop-color="#de5b47"/><stop offset=".55" stop-color="#f17a54"/><stop offset="1" stop-color="#ffb84e"/></linearGradient>' +
    '</defs>';
  const at = (x, y, angle, s, body) =>
    '<g transform="translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + s + ')">' + body + '</g>';
  const leaf = (x, y, r, s = 1, dark = false) =>
    at(
      x,
      y,
      r,
      s,
      '<path d="M0 0Q-1 -12 19 -10Q17 3 0 0Z" fill="url(#' +
        (dark ? 'shade' : 'leaf') +
        ')" stroke="#4f793c" stroke-width=".8"/><path d="M0 0Q6 -5 14 -8" fill="none" stroke="#f3f6a2" stroke-width="1.1"/><path d="M4 -8Q8 -11 15 -10" fill="none" stroke="#fffbc1" opacity=".74"/>'
    );
  const flower = (x, y, r, s, paint = 'bloom') =>
    at(
      x,
      y,
      r,
      s,
      Array.from(
        { length: 5 },
        (_, i) =>
          '<g transform="rotate(' +
          i * 72 +
          ')"><path d="M0 1C-9 -4 -7 -13 -2 -12Q0 -12 0 -10C5 -16 10 -5 0 1Z" stroke="' +
          (paint === 'pale' ? '#c1a16c' : paint === 'berry' ? '#ac493b' : '#da785c') +
          '" stroke-width=".85" fill="url(#' +
          paint +
          ')"/><path d="M-4 -6Q-5 -10 -2 -10M1 -3L3 -6" stroke="#fffbea" stroke-linecap="round" stroke-width="1.1" fill="none" opacity=".83"/></g>'
      ).join('') +
        '<circle r="3.85" fill="url(#honey)" stroke="#bd632d" stroke-width=".9"/><circle cx="-1" cy="-1.4" r="1.35" fill="#fffad8"/>'
    );
  const glint = (x, y, s = 1) =>
    at(
      x,
      y,
      0,
      s,
      '<path d="M0 -7Q.7 -.7 5 0Q.7 .7 0 7Q-.7 .7 -5 0Q-.7 -.7 0 -7Z" fill="#fffbd5" stroke="#f5ad37" stroke-width=".55"/>'
    );
  const endSprig = () =>
    '<path d="M1 55Q31 55 44 38Q32 46 36 58M21 47Q22 30 8 23" fill="none" stroke="#67803a" stroke-width="2"/>' +
    leaf(14, 47, -88, 1.06, true) +
    leaf(23, 45, -57, 1.1) +
    leaf(25, 48, -3, 1.12, true) +
    leaf(17, 49, 182, 0.94) +
    leaf(30, 51, 41, 1.23) +
    leaf(39, 54, 14, 0.86, true) +
    leaf(44, 56, 40, 0.81) +
    flower(15, 33, -14, 0.85, 'pale') +
    flower(31, 44, -12, 1.14) +
    flower(11, 53, 14, 0.67, 'pale');
  const curl = (x, y, s) =>
    at(
      x,
      y,
      0,
      s,
      '<path d="M0 0Q33 -5 58 5C75 12 78 -2 68 -1Q61 1 67 4" fill="none" stroke="#607a36" stroke-width="1.5"/>' +
        leaf(20, 0, 49, 0.92, true) +
        leaf(46, 3, 46, 0.8) +
        leaf(52, 2, 2, 0.63, true)
    );
  const number = (x, y, color, edge, size) =>
    '<text id="amount" x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    size +
    '" fill="' +
    color +
    '" stroke="' +
    edge +
    '" stroke-width="2"></text>';
  const A = () => `<g class="artwork">
  <path d="M16 59Q29 56 37 40L44 26Q49 20 64 21L323 21Q344 19 352 39Q356 54 377 59Z" fill="url(#wood)" stroke="#985125" stroke-width="2"/>
  <path d="M39 35Q46 22 62 23L326 23Q343 23 348 35M55 52Q128 54 167 52T320 52" fill="none" stroke="#fff4bc" stroke-width="2"/>
  <path d="M81 56Q113 51 152 56M189 54Q228 59 262 55T314 55" fill="none" stroke="#9d5f2d" opacity=".53" stroke-width="1"/>
  <rect x="38" y="26" width="314" height="23" rx="12" fill="url(#soil)" stroke="#ffeaad" stroke-width="1.7"/>
  <rect x="39" y="27" width="312" height="21" rx="10.5" stroke="#6a4027" stroke-width="1.2" fill="none"/>
  <rect class="fill" data-range="310" x="40" y="28" height="19" rx="9.5" fill="url(#coral)"/>
  <g class="pointer" data-range="310">${glint(40, 30, 0.88)}</g>
  ${curl(28, 51, 0.96)}<g transform="translate(390 0) scale(-1 1)">${curl(28, 51, 0.96)}</g>
  ${endSprig()}<g transform="translate(390 0) scale(-1 1)">${endSprig()}</g>
  ${glint(49, 22, 0.91)}${glint(338, 22, 0.85)}
  ${number(195, 43, '#fffef0', '#853927', 15)}
 </g>`;
  const bud = (x, y, i) =>
    at(
      x,
      y,
      i % 2 ? 20 : -19,
      1,
      `
      <g stroke-linejoin="round" stroke-width=".9">
        <path d="M0 9C-10 4 -7 -7 0 -12C7 -8 10 3 0 9" fill="url(#pale)" stroke="#ae7944"/>
        <path d="M-3 5Q-4 -3 2 -8Q1 1 6 4" fill="url(#bloom)" stroke="#da9276"/>
        <path d="M0 9Q-10 6 -9 -4Q-4 1 0 2Q6 0 8 -4Q9 5 0 9" fill="url(#pale)" stroke="#bd8c53"/>
        <path d="M0 11Q-7 9 -9 3L-1 7Q5 7 8 3Q6 9 0 11Z" fill="url(#leaf)" stroke="#548046"/>
        <path d="M-4 -3L-2 -7M-6 0L-3 3" fill="none" stroke="#fffdf2" stroke-width="1.4" stroke-linecap="round"/>
      </g>`
    );

  const B = () => {
    let branch =
      '<path d="M-6 35C82 16 192 58 308 32Q340 28 395 47" stroke="#804b25" stroke-width="5" fill="none"/><path d="M-6 34C82 15 192 57 308 31Q340 27 395 46" stroke="#ce9651" stroke-width="2" fill="none"/>';
    let blossoms = '';
    for (let i = 0; i < 10; i++) {
      const x = 21 + i * 27.6,
        y = 31.5 - 5 * Math.cos((i - 0.6) * 0.55) + (i % 2 ? 1.75 : -1.75);
      branch +=
        leaf(x - 2, y + 3, i % 2 ? -89 : 70, 0.94, i % 3 === 0) +
        leaf(x + 2, y - 1, i % 2 ? 63 : -48, 0.98, i % 3 !== 0);
      if (blooming) {
        blossoms +=
          '<g class="stage"><g class="bud">' +
          bud(x, y, i) +
          '</g><g class="openFlower">' +
          flower(x, y, i * 33, 1.035, 'berry') +
          '</g></g>';
        continue;
      }
      blossoms +=
        '<clipPath id="petal' +
        i +
        '"><rect class="fill" data-slot="' +
        i +
        '" x="' +
        (x - 13.5) +
        '" y="5" height="55"/></clipPath>' +
        flower(x, y, i * 33, 1.035, 'pale') +
        '<g clip-path="url(#petal' +
        i +
        ')">' +
        flower(x, y, i * 33, 1.035, 'berry') +
        '</g>';
    }
    return (
      '<g class="artwork">' +
      branch +
      leaf(364, 40, -32, 1.28) +
      leaf(367, 37, 58, 1.1, true) +
      leaf(304, 38, 139, 1) +
      leaf(301, 33, -59, 0.74, true) +
      blossoms +
      '<path d="M287 33Q309 6 372 26Q355 64 296 45Z" fill="url(#jade)" stroke="#365e35" stroke-width="1.6"/><path d="M291 32Q315 10 369 27Q353 59 299 44" fill="none" stroke="#dfed94" stroke-width="1.3"/>' +
      number(330, 39, '#fffde4', '#2a6245', 14) +
      glint(14, 8, 0.84) +
      glint(157, 15, 0.84) +
      glint(285, 15, 0.74) +
      '</g>'
    );
  };
  const C = () => `<g class="artwork">
  <path d="M1 66L3 55Q5 41 24 41H366Q385 41 388 55L389 66Q385 58 371 58H19Q5 58 1 66Z" fill="url(#wood)" stroke="#ac642e" stroke-width="1.6"/>
  <path d="M9 49Q16 42 28 43H356" stroke="#fff3b0" stroke-width="2" fill="none"/>
  <rect x="15" y="45.5" width="362" height="10" rx="5" stroke="#ffea9f" stroke-width="1.5" fill="#7a4630"/>
  <rect data-range="360" class="fill" x="16" y="46.5" height="8" rx="4" fill="url(#thread)"/>
  <g data-range="360" class="pointer"><circle cx="16" cy="50.5" r="5.5" fill="#ffce56" stroke="#fff6b7"/>${glint(16, 50.5, 1.3)}</g>
  <path d="M241 43L222 33L236 30L230 17L260 25Z" fill="#e29c51" stroke="#994f28" stroke-width="1.2"/>
  <path d="M240 18Q289 25 348 17L351 40Q284 48 240 41Z" fill="url(#ribbon)" stroke="#a96231" stroke-width="1.4"/>
  <path d="M245 22Q294 28 342 21M246 38Q291 44 332 38" stroke="#cd8e47" stroke-dasharray="3 3" fill="none"/>
  ${number(286, 36, '#733d28', '#fffbe1', 15)}
  ${leaf(363, 35, -25, 1.1)}${leaf(360, 36, 40, 1.2, true)}
  <circle cx="346.5" cy="32" r="22" fill="url(#wood)" stroke="#965636" stroke-width="1.8"/>
  <circle cx="346.5" cy="32" r="18.8" fill="url(#shell)" stroke="#fffaba" stroke-width="1.8"/>
  ${leaf(17, 52, -98, 0.98, true)}${leaf(14, 53, -34, 0.86)}${flower(12, 45, 30, 0.61, 'pale')}
 </g>`;
  bar.innerHTML =
    '<svg class="meter" viewBox="0 0 390 70" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    defs +
    { a: A, b: B, c: C }[type]() +
    '</svg><div class="hit"></div>';
  if (type === 'c') {
    const face = document.createElement('canvas');
    face.className = 'portrait';
    face.width = foe.width;
    face.height = foe.height;
    bar.append(face);
    const copy = () =>
      window.ready ? face.getContext('2d').drawImage(foe, 0, 0) : requestAnimationFrame(copy);
    copy();
  }
  function bloomScene() {
    const screen = document.querySelector('#screen');
    document.title = '四猫出击 · 一枝春桃';
    style.textContent += `
      .bud,.openFlower{transform-box:fill-box;transform-origin:center;transition:transform .36s cubic-bezier(.24,1.55,.48,1),opacity .22s ease;transition-delay:var(--lag,0ms)}
      .bud{transform:scale(1);opacity:1}
      .openFlower{transform:scale(.12) rotate(-24deg);opacity:0}
      .flourish .openFlower{transform:scale(1);opacity:1}
      .flourish .bud{transform:scale(.5);opacity:0}
      .victory{top:0;left:0;width:390px;height:273px;pointer-events:none;visibility:hidden;opacity:0}
      .won .victory{visibility:visible;opacity:1}
      .won .sky:after{background:radial-gradient(ellipse 145px 130px at 284px 176px,#fffad9f5,transparent),linear-gradient(transparent 20%,#ffecaa33,#ffe5ad)}
      .won .foe,.won .shadow.right{visibility:hidden}
      .won .tray,.won .tools{pointer-events:none}
      .victory .award{position:absolute;width:217px;height:135px;top:83px;left:166px;overflow:visible;filter:drop-shadow(0 3px 2px #9c532451)}
      .won .award{animation:unfold .55s cubic-bezier(.18,1.55,.44,1)}
      .next{position:absolute;left:213px;top:212px;width:125px;height:41px;background:linear-gradient(#89ca76,#459966 58%,#398b69);border:2px solid #fff8c0;box-shadow:0 0 0 1.5px #87572f,0 4px #724825,inset 0 -3px #267054,0 7px 5px #84542844;border-radius:25px;color:#ffffde;font:bold 20px KaiTi,"Microsoft YaHei",sans-serif;letter-spacing:1px;text-shadow:0 2px #165443;cursor:pointer}
      .won .next{pointer-events:auto}
      .next:after{content:"";border:solid #fff8d8;border-width:0 3px 3px 0;height:7px;width:7px;display:inline-block;transform:translateY(-2px) rotate(-45deg);margin-left:6px;border-radius:1px}
      .next:active{transform:translateY(2px)}
      .won .hp .artwork{filter:drop-shadow(0 1px 1px #8c3a2080) drop-shadow(0 0 5px #fff0a4)}
      .petalFx{position:absolute;width:var(--w);height:calc(var(--w)*1.45);background:linear-gradient(120deg,#fff9e7,#ffb09b 60%,#fa7789);border-radius:87% 16% 84% 22%;transform:rotate(var(--roll));filter:drop-shadow(0 1px 1px #ae492831)}
      .won .petalFx{animation:drift 3.4s infinite ease-in-out alternate;animation-delay:var(--delay)}
      .counterFx{position:absolute;top:110px;left:245px;width:90px;pointer-events:none;color:#fffad3;font:900 28px Arial;letter-spacing:-1px;-webkit-text-stroke:4px #b05328;paint-order:stroke;text-shadow:0 3px #a84219;text-align:center;opacity:0}
      .won .counterFx{display:none}
      @keyframes drift{to{transform:translate(6px,9px) rotate(calc(var(--roll) + 55deg))}}
      @keyframes unfold{from{transform:scale(.5);opacity:0}to{transform:scale(1);opacity:1}}
      @media(prefers-reduced-motion: reduce){.won .award,.won .petalFx{animation:none}.bud,.openFlower{transition:none}}
    `;
    const art = bar.querySelector('.artwork');
    const stages = art.querySelectorAll('.stage');
    const star = (x, y, scale, rotation) =>
      at(
        x,
        y,
        rotation,
        scale,
        `<path d="M-4 -20Q0 -29 4 -20L10 -9L23 -7Q32 -6 25 1L16 10L18 22Q19 29 12 26L0 20L-12 26Q-19 29 -18 22L-16 10L-25 1Q-32 -6 -23 -7L-10 -9Z" fill="url(#honey)" stroke="#b96323" stroke-width="2.7"/><path d="M-19 -2L-7 -5L0 -17L6 -5L19 -3" fill="none" stroke="#fff9c2" stroke-width="3.2" stroke-linecap="round"/><path d="M0 0L16 19L0 14L-15 20Z" fill="#ef9123" opacity=".56"/>`
      );
    const panel = document.createElement('div');
    panel.className = 'victory';
    const scatter = [
      [12, 123],
      [160, 100],
      [388, 150],
      [180, 200],
      [368, 240],
      [105, 168],
      [30, 175],
      [198, 237],
      [343, 106],
      [147, 221],
      [375, 117],
      [40, 262],
      [184, 144],
      [210, 104],
      [97, 252],
      [278, 119],
      [345, 222],
      [8, 224],
      [363, 178],
      [176, 262],
    ];
    const petals = scatter
      .map(
        ([x, y], i) =>
          '<i class="petalFx" style="left:' +
          x +
          'px;top:' +
          y +
          'px;--w:' +
          (5 + (i % 5)) +
          'px;--roll:' +
          i * 67 +
          'deg;--delay:-' +
          (i % 8) * 0.41 +
          's"></i>'
      )
      .join('');
    panel.innerHTML =
      petals +
      `<svg class="award" viewBox="0 0 220 140" aria-label="胜利">
    <path d="M51 87Q5 93 4 60L25 69L21 46Q38 45 52 69M165 92Q211 96 216 60L194 70L199 46Q176 48 165 77" stroke="#a3372a" stroke-width="2" fill="url(#berry)"/>
    <g transform="translate(110 74)">${Array.from({ length: 18 }, (_, i) => at(0, 0, i * 20, 1, '<path d="M-4 -36L0 -68L4 -36Z" fill="#ffdc69" opacity=".66"/>')).join('')}</g>
    ${leaf(48, 75, -95, 1.55, true)}${leaf(170, 74, -34, 1.6, true)}
    ${star(62, 43, 0.69, -20)}${star(158, 43, 0.69, 17)}${star(110, 29, 1.04, 0)}
    <path d="M27 64Q110 36 193 64L186 111Q110 92 34 111Z" fill="url(#honey)" stroke="#a64c26" stroke-width="3"/>
    <path d="M30 65Q110 39 190 65L184 105Q110 86 36 105Z" fill="url(#ribbon)" stroke="#fff6cf" stroke-width="1.8"/>
    <path d="M38 68Q110 45 182 68M43 100Q110 84 177 100" fill="none" stroke="#cc8836" stroke-dasharray="4 3" stroke-width="1.3"/>
    ${leaf(42, 100, 168, 1.5, true)}${leaf(46, 105, 83, 1.15)}${leaf(177, 102, 78, 1.28, true)}${leaf(178, 105, 11, 1.42)}
    ${flower(34, 91, -12, 1.12, 'pale')}${flower(51, 103, 9, 1.32, 'berry')}${flower(74, 107, 15, 0.74)}${flower(190, 92, 11, 1, 'pale')}${flower(170, 103, -12, 1.33, 'berry')}${flower(147, 106, 7, 0.76)}
    <text x="113" y="90" font-family="KaiTi, Microsoft YaHei, sans-serif" font-size="36" font-weight="900" letter-spacing="6" text-anchor="middle" fill="#9c3b22" stroke="#ffedc0" stroke-width="3" paint-order="stroke">胜利</text>
    ${glint(24, 25, 1.6)}${glint(197, 28, 1.36)}${glint(79, 11, 0.95)}${glint(100, 111, 1.22)}${glint(152, 11, 0.84)}
    </svg><button class="next">下一波</button>`;
    screen.append(panel);
    const counter = document.createElement('div');
    counter.className = 'counterFx';
    screen.append(counter);
    const next = panel.querySelector('.next');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let score = 0,
      wave = 1;
    function paint(points, instant = false) {
      const prior = score;
      score = Math.min(60, points);
      const win = score === 60;
      screen.classList.toggle('won', win);
      stages.forEach((el, i) => {
        el.style.setProperty('--lag', instant ? '0ms' : Math.max(0, i - Math.floor(prior / 6)) * 90 + 'ms');
        el.classList.toggle('flourish', score >= (i + 1) * 6);
      });
      art.querySelector('#amount').textContent = score + ' / 60';
      bar.setAttribute('aria-label', '开花进度 ' + score + ' / 60' + (win ? '，胜利' : '，点击预览攻击'));
      panel.setAttribute('aria-hidden', String(!win));
      next.tabIndex = win ? 0 : -1;
      if (win) preview(-1);
      for (const el of document.querySelectorAll('.tool')) el.disabled = win;
      if (!instant && !reduced && !win && score > prior) {
        counter.textContent = '+' + (score - prior);
        counter.getAnimations().forEach((a) => a.cancel());
        counter.animate(
          [
            { opacity: 0, transform: 'translateY(25px) scale(.7)' },
            { opacity: 1, offset: 0.22, transform: 'translateY(4px) scale(1.13)' },
            { opacity: 1, offset: 0.65, transform: 'translateY(-2px)' },
            { opacity: 0, transform: 'translateY(-20px)' },
          ],
          { duration: 680 }
        );
      }
    }
    function strike() {
      if (score < 60) paint(score + 12);
    }
    foe.onclick = bar.onclick = strike;
    bar.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        strike();
      }
    };
    next.onclick = () => {
      wave++;
      document.querySelector('.wave').lastChild.textContent = '第 ' + wave + ' 波';
      paint(0, true);
    };
    paint({ mid: 36, win: 60 }[location.hash.slice(1)] || 0, true);
  }
  if (blooming) {
    bloomScene();
    return;
  }
  let value = 36;
  function repaint() {
    const ratio = value / 60;
    for (const el of bar.querySelectorAll('.fill')) {
      const w = el.hasAttribute('data-slot')
        ? 27 * Math.max(0, Math.min(1, ratio * 10 - Number(el.dataset.slot)))
        : ratio * Number(el.dataset.range);
      el.style.width = w + 'px';
    }
    bar
      .querySelectorAll('.pointer')
      .forEach((p) => (p.style.transform = 'translateX(' + ratio * Number(p.dataset.range) + 'px)'));
    bar.querySelector('#amount').textContent = value + ' / 60';
    bar.setAttribute('aria-label', '怪物血量 ' + value + ' / 60，点击切换');
  }
  function cycle() {
    value = value === 36 ? 12 : value === 12 ? 60 : 36;
    repaint();
  }
  foe.onclick = bar.onclick = cycle;
  bar.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cycle();
    }
  };
  repaint();
})();
