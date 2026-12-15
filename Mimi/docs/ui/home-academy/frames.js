// Decorative brasswork only. Real buttons and their V2 touch bounds sit above it.
function brasswork() {
  const metal = (name, stops, dir = 'y') =>
    '<linearGradient id="' +
    name +
    '" x2="' +
    (dir === 'x' ? 1 : 0) +
    '" y2="' +
    (dir === 'y' ? 1 : 0) +
    '">' +
    stops.map((s, i) => '<stop offset="' + i / (stops.length - 1) + '" stop-color="' + s + '"/>').join('') +
    '</linearGradient>';
  const gold = 'url(#brass)',
    edge = '#382017',
    glint = '#ffe6a4';
  const outline = (d, fill, stroke = 'none', width = 1) =>
    '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + width + '"/>';
  const translate = (x, y, shapes, sx = 1, sy = 1) =>
    '<g transform="translate(' + x + ' ' + y + ') scale(' + sx + ' ' + sy + ')">' + shapes + '</g>';
  const star = (x, y, s) =>
    translate(x, y, outline('M0 -9 Q1 -1.5 6 0 Q1 1 0 9 Q-1 1 -6 0 Q-1 -1.5 0 -9Z', glint), s, s);
  const mirror = (d, w) => d + translate(w, 0, d, -1);
  const board = (w, h, k = 10) => {
    function cut(b) {
      const q = k + b * 0.55;
      return (
        'M' +
        q +
        ' ' +
        b +
        ' H' +
        (w - q) +
        'L' +
        (w - b) +
        ' ' +
        q +
        'V' +
        (h - q) +
        'L' +
        (w - q) +
        ' ' +
        (h - b) +
        'H' +
        q +
        'L' +
        b +
        ' ' +
        (h - q) +
        'V' +
        q +
        'Z'
      );
    }
    const flair = outline('M1 ' + h / 2 + 'l4 -6 3 6 -3 6Z', gold, edge, 0.5);
    return (
      outline(cut(0), '#281920', edge, 2) +
      outline(cut(0.6), 'url(#leather)', gold, 1.8) +
      outline(cut(3.5), 'none', '#c99958', 0.65) +
      mirror(flair, w)
    );
  };
  const arch = (offset) => {
    const a = offset;
    return (
      'M' +
      a +
      ' 30 L' +
      (13 + a) +
      ' ' +
      (12 + a) +
      ' L' +
      (17 + a) +
      ' ' +
      (3 + a) +
      ' L81 ' +
      (3 + a) +
      ' L104 ' +
      (-1 + a) +
      ' L127 ' +
      (3 + a) +
      ' L' +
      (191 - a) +
      ' ' +
      (3 + a) +
      ' L' +
      (195 - a) +
      ' ' +
      (12 + a) +
      ' L' +
      (208 - a) +
      ' 30 L' +
      (195 - a) +
      ' ' +
      (48 - a) +
      ' L' +
      (191 - a) +
      ' ' +
      (57 - a) +
      ' H127 L104 ' +
      (61 - a) +
      ' L81 ' +
      (57 - a) +
      ' H' +
      (17 + a) +
      ' L' +
      (13 + a) +
      ' ' +
      (48 - a) +
      'Z'
    );
  };
  const end =
    outline(
      'M21 3 Q2 3 -18 18 L-3 18 L-11 26 L0 26 L6 30 L-1 36 L-10 36 L-3 42 L-14 42 Q1 56 22 57 L14 31Z',
      '#254743',
      gold,
      1.4
    ) + outline('M14 7 Q0 10 -10 16 L7 15 L1 21 L10 19 M14 52 Q0 49 -7 44 L8 45 L3 39 L11 41', gold);
  const play =
    mirror(end, 208) +
    translate(0, 3, outline(arch(0), '#44231c', edge, 3)) +
    outline(arch(0), 'url(#jade)', gold, 3) +
    outline(arch(4), 'none', '#f2d794', 0.95) +
    mirror(
      outline('M 21 11 Q19 23 11 30 Q19 37 21 49 Q22 38 30 30 Q22 22 21 11Z', '#12483b', '#dfb671', 0.8) +
        star(21, 30, 0.83) +
        star(38, 30, 0.42),
      208
    ) +
    mirror(outline('M23 11 Q57 12 94 5 Q76 12 23 11 M23 49 Q51 48 94 55 Q76 48 23 49', glint), 208) +
    translate(
      104,
      2,
      outline('M-14 1 Q-5 -3 0 -12 Q5 -3 14 1 Q7 1 0 9 Q-7 1 -14 1Z', '#183f3b', gold, 1.5) + star(0, 0, 0.8)
    );
  const divider = (x, h) =>
    translate(
      x,
      h * 0.5,
      outline('M0 -' + h * 0.32 + 'V' + h * 0.32, 'none', '#b88b53', 0.7) +
        outline('M0 -4L2.4 0 0 4 -2.4 0Z', '#ebca85')
    );
  const nav =
    board(356, 77, 13) +
    [89, 178, 267].map((x) => divider(x, 77)).join('') +
    mirror(
      outline(
        'M16 8 Q30 10 41 7 M16 8 Q12 16 9 19 M16 69 Q30 67 41 70 M16 69 Q12 61 9 58',
        'none',
        glint,
        0.85
      ),
      356
    ) +
    translate(
      178,
      1,
      outline('M-39 0Q-10 -1 0 -11 Q10 -1 39 0 Q13 0 0 8 Q-13 0 -39 0Z', '#1d3236', gold, 1.1) +
        star(0, 0, 0.67)
    );
  const defs =
    '<svg aria-hidden="true" width="0" height="0"><defs>' +
    metal('brass', ['#fff1bc', '#dfb267', '#aa6939', '#f9d896', '#b57c3f']) +
    metal('jade', ['#589776', '#30795e', '#20604d', '#144839']) +
    metal('leather', ['#374747', '#203738', '#1a292d', '#1c282d']) +
    '</defs></svg>';
  main.insertAdjacentHTML('afterbegin', defs);
  for (const [query, w, h, body] of [
    ['section', 305, 39, board(305, 39, 9) + divider(108, 39) + divider(216, 39)],
    ['nav', 356, 77, nav],
    ['#play', 208, 60, play],
  ]) {
    const target = main.querySelector(query);
    target.insertAdjacentHTML(
      'afterbegin',
      '<svg class="frame" aria-hidden="true" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>'
    );
  }
}
