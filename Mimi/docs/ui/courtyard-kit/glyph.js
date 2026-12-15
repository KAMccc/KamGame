// Each pictogram uses a 40-unit grid. The same palette slots work on both screens.
function glyph(name) {
  const svg = (body) =>
    '<svg class="glyph ' +
    (name === 'cat' ? 'catface' : name) +
    '" aria-hidden="true" viewBox="0 0 40 40" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor">' +
    body +
    '</svg>';
  const path = (d, fill = 'none', stroke = 'var(--line)', w = 2.2) =>
    '<path d="' + d + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + w + '"/>';
  const dot = (x, y, r, fill, stroke = 'none') =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '"/>';
  const blobs = (d, color) => path(d, color, 'none');
  const a = 'var(--sun)',
    b = 'var(--berry)',
    c = 'var(--sky)',
    d = 'var(--pale)',
    ink = 'var(--line)',
    mark = 'var(--etch)',
    glow = 'var(--gleam)';
  const paw =
    '<g fill="currentColor" stroke="none"><ellipse cx="8" cy="18" rx="4.3" ry="5.5" transform="rotate(-24 8 18)"/><ellipse cx="15" cy="10" rx="4.1" ry="5.4"/><ellipse cx="25" cy="10" rx="4.1" ry="5.4"/><ellipse cx="32" cy="18" rx="4.3" ry="5.5" transform="rotate(24 32 18)"/><path d="M9 30Q9 26 15 21Q20 16 25 21Q31 26 31 30Q30 36 24 34Q20 32.3 16 34Q10 36 9 30"/></g>';
  const mini = (x, y, s, color) =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    s +
    ')" style="color:' +
    color +
    '">' +
    paw +
    '</g>';
  const defs = {
    paw,
    sparkle: blobs('M20 1Q23 18 36 20Q23 22 20 39Q17 22 4 20Q17 18 20 1', 'currentColor'),
    heart:
      path('M20 35C17 32 3 24 3 14C3 4 14 1 20 10C26 1 37 4 37 14C37 24 23 32 20 35Z', b) +
      path('M10 15Q10 11 14 11', 'none', glow, 3.2),
    coin: dot(20, 20, 17, a, ink) + dot(20, 20, 13, 'none', glow) + mini(6, 5.5, 0.7, mark),
    fish:
      path('M28 15L36 10L35 21L36 30L28 25Q15 36 2 20Q14 4 28 15Z', c) +
      dot(12, 19, 2.1, mark) +
      path('M18 14L23 20L18 26', 'none', glow, 2.6),
    gear:
      '<g stroke="currentColor" stroke-width="6">' +
      Array.from(
        { length: 8 },
        (_, i) => '<path transform="rotate(' + i * 45 + ' 20 20)" d="M20 5V9"/>'
      ).join('') +
      '<circle cx="20" cy="20" r="10"/></g>',
    gift:
      path('M20 14C5 13 6 3 12 4Q17 4 20 14C23 1 32 1 32 8Q32 14 20 14Z', a) +
      path('M6 17H34V32Q34 36 30 36H10Q6 36 6 32Z', b) +
      path('M4 13H36V21H4Z', b) +
      path('M17 13H23V36H17Z', a, ink, 1.8),
    flag:
      path('M5 32Q4 30 8 29L28 25L36 32Q37 34 34 35H7Q4 35 5 32Z', a) +
      path('M11 29V6', 'none', ink, 3.4) +
      path('M11 6C20 1 24 12 34 7L30 15L34 21C24 26 20 15 11 20Z', b) +
      dot(11, 5, 2, ink),
    cat:
      path('M5 16L5 6Q5 3 8 5L16 10Q20 9 24 10L32 5Q35 3 35 6L35 16C42 32 29 35 20 35C11 35 -2 32 5 16Z', a) +
      dot(13, 21, 1.85, mark) +
      dot(27, 21, 1.85, mark) +
      path('M16 26Q18 29 20 25Q22 29 24 26', 'none', mark, 1.9),
    hanger:
      path('M16 10A4.5 4.5 0 1 1 23 14Q20 15 20 18L36 28Q39 32 34 32H6Q1 32 4 28L20 18', 'none', ink, 5.5) +
      path('M20 18L36 28Q39 32 34 32H6Q1 32 4 28L20 18', 'none', c, 2.6),
    store:
      path('M6 15H34V35H6Z', a) +
      path('M15 35V27Q20 20 25 27V35Z', d) +
      path('M3 15L9 6H31L37 15Q38 23 29 19Q24 23 20 19Q15 23 11 19Q2 23 3 15Z', b) +
      path('M15 9L13 16M25 9L27 16', 'none', d, 3.6),
    pause: blobs('M9 8Q13 6 16 8V32Q13 34 9 32ZM24 8Q27 6 31 8V32Q27 34 24 32Z', 'currentColor'),
    sound:
      blobs('M3 15H10L19 7Q21 6 21 8V32Q21 34 19 33L10 25H3Z', 'currentColor') +
      path('M26 14Q31 20 26 26M31 9Q41 20 31 31', 'none', 'currentColor', 3),
    mute:
      blobs('M3 15H10L19 7Q21 6 21 8V32Q21 34 19 33L10 25H3Z', 'currentColor') +
      path('M26 16L35 25M26 25L35 16', 'none', 'currentColor', 3),
    shuffle:
      path('M5 19Q6 6 21 6Q27 6 30 10L34 6L35 18L23 17L26 14Q15 6 10 20Z', c) +
      path('M35 21Q34 34 19 34Q13 34 10 30L6 34L5 22L17 23L14 26Q25 34 30 20Z', a),
    hammer:
      '<g transform="rotate(35 20 20)">' +
      path('M17 16H23L24 35Q20 39 16 35Z', a) +
      path('M6 5Q20 3 34 5V21H6Z', b) +
      mini(11.5, 4.5, 0.43, d) +
      '</g>',
    row: path('M2 20L13 9V15H27V9L38 20L27 31V25H13V31Z', b) + path('M15 20H24', 'none', glow, 2.5),
    col: path('M20 2L9 13H15V27H9L20 38L31 27H25V13H31Z', c) + path('M20 15V24', 'none', glow, 2.5),
    flower:
      '<g fill="currentColor" stroke="none">' +
      Array.from(
        { length: 5 },
        (_, i) => '<ellipse cx="20" cy="11.5" rx="8" ry="10" transform="rotate(' + i * 72 + ' 20 20)"/>'
      ).join('') +
      dot(20, 20, 4.4, 'var(--plate)') +
      '</g>',
  };
  return svg(defs[name]);
}
