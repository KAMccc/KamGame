// Pure layout tests for common phone proportions and notches, plus the WeChat
// capsule metrics captured from the DevTools simulator on 2026-12-14.
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const { buildSync } = require('esbuild');

const code = buildSync({
  stdin: {
    contents:
      'export * from "./assets/scripts/Layout";export * from "./assets/scripts/GardenLayout";export * from "./assets/scripts/MapleLayout";export * from "./assets/scripts/HomeLayout";export * from "./assets/scripts/LaunchLayout";export * from "./assets/scripts/LaunchCopy";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  target: 'es2020',
  tsconfig: 'tsconfig.check.json',
}).outputFiles[0].text;
const mod = new Module('layout');
mod._compile(code, 'layout.cjs');
const { computeLayout, screenToGame, DESIGN_WIDTH, DESIGN_HEIGHT } = mod.exports;
const {
  launchLayout,
  launchScreenPoint,
  launchPoint,
  launchHit,
  LAUNCH_W,
  LAUNCH_H,
  LAUNCH_HOME_GUARD_MS,
  LAUNCH_MODAL_PANEL,
  LAUNCH_MODAL_BODY_FIRST,
  LAUNCH_MODAL_BODY_STEP,
  LAUNCH_MODAL_CLOSE_Y,
  LAUNCH_ADVICE_CENTERS,
  LAUNCH_TITLE_BASE,
  LAUNCH_CATS_BASE,
  LAUNCH_GOLD_BASE,
  LAUNCH_BUTTON_BASE,
  LAUNCH_START_HIT_BASE,
  LAUNCH_RATING_BASE,
  LAUNCH_COPY,
} = mod.exports;

const devices = [
  {
    name: 'iPhone 12/13 (simulator 390x844)',
    metrics: {
      width: 390,
      height: 844,
      safeArea: { top: 47, left: 0, right: 390, bottom: 810 },
      capsule: { top: 44, bottom: 76, left: 292, right: 380 },
    },
  },
  {
    name: 'iPhone SE 375x667',
    metrics: {
      width: 375,
      height: 667,
      safeArea: { top: 20, left: 0, right: 375, bottom: 667 },
      capsule: { top: 24, bottom: 56, left: 278, right: 365 },
    },
  },
  {
    name: 'iPhone 14 Pro Max 430x932',
    metrics: {
      width: 430,
      height: 932,
      safeArea: { top: 59, left: 0, right: 430, bottom: 898 },
      capsule: { top: 54, bottom: 86, left: 332, right: 420 },
    },
  },
  {
    name: 'Android 360x800',
    metrics: {
      width: 360,
      height: 800,
      safeArea: { top: 24, left: 0, right: 360, bottom: 776 },
      capsule: { top: 32, bottom: 64, left: 270, right: 346 },
    },
  },
  {
    name: 'Android 412x915',
    metrics: {
      width: 412,
      height: 915,
      safeArea: { top: 28, left: 0, right: 412, bottom: 887 },
      capsule: { top: 36, bottom: 70, left: 316, right: 398 },
    },
  },
  {
    name: 'iPad 768x1024',
    metrics: {
      width: 768,
      height: 1024,
      safeArea: { top: 24, left: 0, right: 768, bottom: 1000 },
      capsule: { top: 24, bottom: 56, left: 680, right: 756 },
    },
  },
  {
    name: 'Short 360x640',
    metrics: {
      width: 360,
      height: 640,
      safeArea: { top: 24, left: 0, right: 360, bottom: 640 },
      capsule: { top: 28, bottom: 60, left: 268, right: 348 },
    },
  },
  {
    name: 'Desktop web 520x1024',
    metrics: { width: 520, height: 1024 },
  },
];

for (const { name, metrics } of devices) {
  const { gardenLayout, gardenCell, toolAt, homeLayout, homePagePoint, mapleLayout, mapleCell, mapleToolAt } = mod.exports;
  const g = gardenLayout(metrics);
  const h = homeLayout(metrics);
  const before = metrics.safeArea?.top || 0;
  assert(g.hud * g.u >= Math.max(before, metrics.capsule?.bottom || 0), name + ' garden HUD');
  assert(g.foot * g.u <= (metrics.safeArea?.bottom || metrics.height) + 0.01, name + ' home indicator');
  assert(g.grid + 384 <= g.tools - 18 * g.footScale + 0.01, name + ' board frame clearance');
  assert(g.ground - g.hud > g.battleScale * 180 + 40, name + ' stage clearance');
  assert(Math.abs((g.board.sx * g.w) / 520 - (g.board.sy * g.h) / 1024) < 1e-6, name + ' square cells');
  for (let i = 0; i < 81; i++) {
    const x = g.x + (10 + (((i % 9) + 0.5) * 370) / 9) * g.sx;
    const y = (g.grid + ((Math.floor(i / 9) + 0.5) * 370) / 9) * g.sy;
    assert.equal(gardenCell(g, x, y), i, name + ' touch ' + i);
  }
  for (let i = 0; i < 4; i++) assert.equal(toolAt(g, 54 + 94 * i, g.tools + 30), i);
  // The 枫林小径 home page is a 390x844 page inside the safe area; its top
  // interactive row (design y>=56) clears the WeChat capsule.
  assert(h.y0 >= h.top - 1e-6, name + ' home top');
  assert(h.y0 + 844 * h.u <= h.bottom + 0.01, name + ' home fits safe height');
  assert(h.x0 >= (metrics.safeArea?.left || 0) - 1e-6, name + ' home left');
  assert(h.x0 + 390 * h.u <= (metrics.safeArea?.right || metrics.width) + 1e-6, name + ' home right');
  if (metrics.capsule) assert(h.y0 + 56 * h.u >= metrics.capsule.bottom + 4 - 1e-6, name + ' home top row below capsule');
  // Home input round-trips through the same page transform used for drawing.
  const rawHomeX = h.x + 195 * h.sx;
  const rawHomeY = h.y + 625 * h.sy;
  const backHome = homePagePoint(h, rawHomeX, rawHomeY);
  assert(
    Math.abs(backHome.x - 195) < 1e-6 && Math.abs(backHome.y - 625) < 1e-6,
    name + ' home input round trip'
  );
  // Confirmed battle page: 390x844, goal y=249, board x=10 y=329 edge 370,
  // tool centres x=54.3/148.1/241.9/335.7 at y=771.5.
  const m = mapleLayout(metrics);
  assert(m.maple === true, name + ' maple flag');
  assert(m.y0 + 844 * m.u <= m.bottom + 0.01, name + ' maple fits safe height');
  assert(m.x0 >= (metrics.safeArea?.left || 0) - 1e-6, name + ' maple left');
  assert(m.x0 + 390 * m.u <= (metrics.safeArea?.right || metrics.width) + 1e-6, name + ' maple right');
  if (metrics.capsule) assert(m.y0 + 56 * m.u >= metrics.capsule.bottom + 4 - 1e-6, name + ' maple top row below capsule');
  assert(Math.abs((m.board.sx * m.w) / 520 - (m.board.sy * m.h) / 1024) < 1e-6, name + ' maple square cells');
  for (let i = 0; i < 81; i++) {
    const px = 10 + (((i % 9) + 0.5) * 370) / 9;
    const py = 329 + ((Math.floor(i / 9) + 0.5) * 370) / 9;
    const rawX = m.x + px * m.sx;
    const rawY = m.y + py * m.sy;
    assert.equal(mapleCell(m, rawX, rawY), i, name + ' maple touch ' + i);
  }
  for (let i = 0; i < 4; i++) assert.equal(mapleToolAt(m, m.x + m.toolX[i] * m.sx, m.y + 771.5 * m.sy), i, name + ' maple tool ' + i);
  const layout = computeLayout(metrics);
  const { content, safe, viewScale, boardX, boardY, boardScale } = layout;
  // Content stays inside the safe area, with the capsule bottom cleared by 4px.
  assert(content.left >= safe.left - 1e-6, name + ' left');
  assert(content.top >= safe.top - 1e-6, name + ' top');
  assert(content.left + content.width <= safe.right + 1e-6, name + ' right');
  assert(content.top + content.height <= safe.bottom + 1e-6, name + ' bottom');
  if (metrics.capsule) {
    assert(content.top >= metrics.capsule.bottom + 4 - 1e-6, name + ' capsule clear');
    assert(content.top >= metrics.capsule.bottom + 4 - 1e-6, name + ' capsule vertical clear');
  }
  // Aspect ratio is preserved.
  assert(Math.abs(content.width / content.height - DESIGN_WIDTH / DESIGN_HEIGHT) < 1e-9, name + ' aspect');
  // Cocos board position/scale reconstructs the same content rectangle.
  const centerX = metrics.width / 2 + boardX * viewScale;
  const centerY = metrics.height / 2 - boardY * viewScale;
  assert(Math.abs(centerX - (content.left + content.width / 2)) < 1e-6, name + ' board center x');
  assert(Math.abs(centerY - (content.top + content.height / 2)) < 1e-6, name + ' board center y');
  assert(Math.abs(boardScale * viewScale * DESIGN_WIDTH - content.width) < 1e-6, name + ' board width');
  assert(Math.abs(boardScale * viewScale * DESIGN_HEIGHT - content.height) < 1e-6, name + ' board height');
  // The top HUD (design y=29..55, pause at x=467..489) is below the capsule and
  // the bottom controls (design y=950..1009) are above the home indicator.
  const hudBottom = content.top + 55 * content.scale;
  const controlsBottom = content.top + 1009 * content.scale;
  if (metrics.capsule) assert(hudBottom > metrics.capsule.bottom, name + ' HUD below capsule');
  assert(controlsBottom <= safe.bottom + 1e-6, name + ' controls above safe bottom');
  // Screen -> game mapping round trips through the content rectangle.
  const gx = 123.5,
    gy = 678.25;
  const sx = content.left + gx * content.scale,
    sy = content.top + gy * content.scale;
  const back = screenToGame(sx, sy, layout);
  assert(back && Math.abs(back.x - gx) < 1e-6 && Math.abs(back.y - gy) < 1e-6, name + ' round trip');
  assert.equal(screenToGame(content.left - 1, content.top, layout), null, name + ' outside left');
  assert.equal(screenToGame(content.left, content.top - 1, layout), null, name + ' outside top');
  console.log(
    `${name}: content ${content.width.toFixed(1)}x${content.height.toFixed(1)} @ (${content.left.toFixed(1)},${content.top.toFixed(1)}), ` +
      `scale ${content.scale.toFixed(3)}, board (${boardX.toFixed(1)},${boardY.toFixed(1)}) x${boardScale.toFixed(3)}, ` +
      `home ${(390 * h.u).toFixed(1)}x${(844 * h.u).toFixed(1)} @ (${h.x0.toFixed(1)},${h.y0.toFixed(1)}), ` +
      `maple ${(390 * m.u).toFixed(1)}x${(844 * m.u).toFixed(1)} @ (${m.x0.toFixed(1)},${m.y0.toFixed(1)})`
  );
}

// ---------------------------------------------------------------------------
// Standalone launch page (A 奶油棋盘). The formulas follow
// docs/ui/launch-board-handoff.md §4 plus the short-viewport fallback: when
// fitting by width would make the stage shorter than the 693-unit reference
// (e.g. 768x1024, 320x568), the stage is fitted by height instead and centred
// horizontally, so H = h / u is always >= 693 and title/cats/fish/button do not
// collide.
// ---------------------------------------------------------------------------
const launchDevices = [
  { name: 'launch standard 390x844', metrics: { width: 390, height: 844 } },
  {
    name: 'launch simulator 390x844',
    metrics: {
      width: 390,
      height: 844,
      safeArea: { top: 47, left: 0, right: 390, bottom: 810 },
      capsule: { top: 44, bottom: 76, left: 292, right: 380 },
    },
  },
  {
    name: 'launch short 390x693',
    metrics: {
      width: 390,
      height: 693,
      safeArea: { top: 47, left: 0, right: 390, bottom: 659 },
      capsule: { top: 44, bottom: 76, left: 292, right: 380 },
    },
  },
  {
    name: 'launch long 390x910',
    metrics: {
      width: 390,
      height: 910,
      safeArea: { top: 47, left: 0, right: 390, bottom: 876 },
      capsule: { top: 44, bottom: 76, left: 292, right: 380 },
    },
  },
  { name: 'launch short 320x568', metrics: { width: 320, height: 568 } },
  {
    name: 'launch 360x640',
    metrics: {
      width: 360,
      height: 640,
      safeArea: { top: 24, left: 0, right: 360, bottom: 640 },
      capsule: { top: 28, bottom: 60, left: 268, right: 348 },
    },
  },
  {
    name: 'launch 375x667',
    metrics: {
      width: 375,
      height: 667,
      safeArea: { top: 20, left: 0, right: 375, bottom: 667 },
      capsule: { top: 24, bottom: 56, left: 278, right: 365 },
    },
  },
  {
    name: 'launch 430x932',
    metrics: {
      width: 430,
      height: 932,
      safeArea: { top: 59, left: 0, right: 430, bottom: 898 },
      capsule: { top: 54, bottom: 86, left: 332, right: 420 },
    },
  },
  {
    name: 'launch tablet 768x1024',
    metrics: {
      width: 768,
      height: 1024,
      safeArea: { top: 24, left: 0, right: 768, bottom: 1000 },
      capsule: { top: 24, bottom: 56, left: 680, right: 756 },
    },
  },
  { name: 'launch desktop 520x1024', metrics: { width: 520, height: 1024 } },
];
// Visible glyph bounds of the shipped 3x layers (alpha > 0), measured from
// docs/ui/launch-board/source/layers/*.png; used to prove the foreground
// layers do not overlap visually after scaling.
const VISIBLE = {
  title: [4 / 672, 667 / 672],
  cats: [109 / 864, 817 / 864],
  button: [106 / 450, 382 / 450],
};
// The handoff's 9:16..9:21 phone profiles, the 390x844 reference and the 4:3
// tablet / 520x1024 desktop previews must all keep the visible layers separated.
const launchVisualProfiles = new Set([
  'launch standard 390x844',
  'launch simulator 390x844',
  'launch short 390x693',
  'launch long 390x910',
  'launch short 320x568',
  'launch 360x640',
  'launch 375x667',
  'launch 430x932',
  'launch tablet 768x1024',
  'launch desktop 520x1024',
]);
const EPS = 1e-6;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
assert.equal(LAUNCH_HOME_GUARD_MS, 320, 'launch home input guard');

for (const { name, metrics } of launchDevices) {
  const g = launchLayout(metrics);
  const w = metrics.width,
    h = metrics.height;
  const safe = metrics.safeArea || { left: 0, top: 0, right: w, bottom: h };
  const cap = metrics.capsule;
  assert.equal(g.w, w, name + ' width');
  assert.equal(g.h, h, name + ' height');
  assert(near(g.H, h / g.u), name + ' H = h/u');

  // The stage uses the safe-area width, or is fitted to the 693 short reference
  // by height and centred when the viewport is shorter/wider than 9:16.
  const uWidth = (safe.right - safe.left) / LAUNCH_W;
  if (h / uWidth < 693) {
    assert(near(g.u, Math.min(uWidth, h / 693)), name + ' short-view u');
    assert(near(g.H, 693), name + ' short-view stage height 693');
    const leftGap = g.x0 - safe.left;
    const rightGap = safe.right - (g.x0 + LAUNCH_W * g.u);
    assert(near(leftGap, rightGap, 1e-6), name + ' short-view stage centred');
  } else {
    assert(near(g.u, uWidth, 1e-9), name + ' width-fitted u');
    assert(near(g.x0, safe.left), name + ' stage starts at safe left');
    assert(near(g.H, h / uWidth), name + ' width-fitted H');
  }
  assert(g.x0 >= safe.left - EPS && g.x0 + LAUNCH_W * g.u <= safe.right + EPS, name + ' stage inside safe width');
  assert(g.H >= 693 - EPS, name + ' stage at least the 693 reference');
  assert(near(g.y0, 0), name + ' stage top at screen top');
  assert(near(g.viewLeft * g.u + g.x0, 0), name + ' viewLeft maps to screen 0');
  assert(near(g.viewRight * g.u + g.x0, w), name + ' viewRight maps to screen width');
  assert(near(g.viewTop, 0) && near(g.viewBottom, g.H), name + ' view spans stage height');

  // Background covers the entire physical viewport (bleeds behind notch and
  // home indicator) and keeps the 390:844 design aspect.
  assert(g.backdrop.x <= g.viewLeft + EPS && g.backdrop.x + g.backdrop.w >= g.viewRight - EPS, name + ' backdrop cover x');
  assert(g.backdrop.y <= g.viewTop + EPS && g.backdrop.y + g.backdrop.h >= g.viewBottom - EPS, name + ' backdrop cover y');
  assert(near(g.backdrop.w / g.backdrop.h, LAUNCH_W / LAUNCH_H, 1e-9), name + ' backdrop aspect');
  assert(near(g.backdrop.x + g.backdrop.w / 2, (g.viewLeft + g.viewRight) / 2), name + ' backdrop centre x');
  assert(near(g.backdrop.y + g.backdrop.h / 2, (g.viewTop + g.viewBottom) / 2), name + ' backdrop centre y');

  // Every foreground layer stays inside the stage horizontally/vertically.
  const rects = {
    title: g.title,
    cats: g.cats,
    fish: g.fish,
    button: g.button,
    buttonHit: g.buttonHit,
    advice: g.advice,
    rating: g.rating,
    ratingHit: g.ratingHit,
  };
  for (const [key, r] of Object.entries(rects)) {
    assert(r.x >= g.viewLeft - EPS && r.x + r.w <= g.viewRight + EPS, name + ' ' + key + ' inside stage x');
    assert(r.y >= g.viewTop - EPS && r.y + r.h <= g.viewBottom + EPS, name + ' ' + key + ' inside stage y');
  }

  // Safe areas: title clears the notch/capsule, advice clears the home
  // indicator, 8+ clears the notch.
  const topClear = Math.max(safe.top || 0, cap ? cap.bottom + 4 : 0);
  assert(g.title.y * g.u >= topClear - EPS, name + ' title below notch/capsule');
  assert(g.rating.y * g.u >= (safe.top || 0) - EPS, name + ' 8+ below notch');
  if (cap) {
    const overlapsX =
      g.x0 + g.rating.x * g.u < cap.right &&
      g.x0 + (g.rating.x + g.rating.w) * g.u > cap.left;
    if (overlapsX) assert(g.rating.y * g.u >= cap.bottom + 4 - EPS, name + ' 8+ below capsule');
  }
  const safeBottom = Math.max(0, Math.min(h, safe.bottom || h));
  assert(g.adviceLineY[2] * g.u <= safeBottom - 4 + EPS, name + ' advice last line above safe bottom');
  assert(g.advice.y + g.advice.h <= g.viewBottom + EPS, name + ' advice inside view');

  // 8+ keeps its design size and ratio (not scaled by q), never falls below 10%
  // of the screen's short side and stays inside the stage.
  const shortSide = Math.min(w, h);
  assert(g.rating.w * g.u >= 0.1 * shortSide - EPS, name + ' 8+ width >= 10% short side');
  assert(g.rating.h * g.u >= 0.1 * shortSide - EPS, name + ' 8+ height >= 10% short side');
  assert(near(g.rating.w / g.rating.h, LAUNCH_RATING_BASE.w / LAUNCH_RATING_BASE.h, 1e-9), name + ' 8+ aspect');
  assert(near(g.rating.x, LAUNCH_RATING_BASE.x), name + ' 8+ x');
  assert(near(g.ratingHit.x, g.rating.x - 4) && near(g.ratingHit.w, g.rating.w + 8), name + ' 8+ hit padding');

  // Start plate: the visible wooden plate (base 76..314 x 578..657) is the hit
  // rect and moves with the same q/buttonTop as the sprite.
  assert(near(g.buttonHit.x, 195 + (LAUNCH_START_HIT_BASE.x - 195) * g.q), name + ' buttonHit x');
  assert(near(g.buttonHit.y, g.buttonTop + (LAUNCH_START_HIT_BASE.y - LAUNCH_BUTTON_BASE.y) * g.q), name + ' buttonHit y');
  assert(near(g.buttonHit.w, LAUNCH_START_HIT_BASE.w * g.q), name + ' buttonHit w');
  assert(near(g.buttonHit.h, LAUNCH_START_HIT_BASE.h * g.q), name + ' buttonHit h');
  assert(near(g.buttonHit.x + g.buttonHit.w / 2, 195), name + ' start plate centred');
  assert(g.buttonHit.x >= g.button.x - EPS && g.buttonHit.x + g.buttonHit.w <= g.button.x + g.button.w + EPS, name + ' hit inside button sprite x');
  assert(g.buttonHit.y >= g.button.y - EPS && g.buttonHit.y + g.buttonHit.h <= g.button.y + g.button.h + EPS, name + ' hit inside button sprite y');
  assert(g.button.y + g.button.h <= g.advice.y + EPS, name + ' button above advice');

  // Layer ordering and centring.
  assert(near(g.title.x + g.title.w / 2, 195) && near(g.cats.x + g.cats.w / 2, 195), name + ' title/cats centred');
  assert(near(g.fish.x + g.fish.w / 2, 195) && near(g.button.x + g.button.w / 2, 195), name + ' fish/button centred');
  assert(near(g.advice.x + g.advice.w / 2, 195), name + ' advice centred');
  assert(g.fish.y >= g.cats.y - EPS && g.fish.y + g.fish.h <= g.cats.y + g.cats.h + EPS, name + ' fish inside cats rect');
  assert(g.title.y < g.cats.y + g.cats.h && g.cats.y < g.buttonHit.y, name + ' top-to-bottom order');
  assert(near(g.adviceLineY[0], g.adviceY + LAUNCH_ADVICE_CENTERS[0]), name + ' advice line 1');
  assert(near(g.adviceLineY[1], g.adviceY + LAUNCH_ADVICE_CENTERS[1]), name + ' advice line 2');
  assert(near(g.adviceLineY[2], g.adviceY + LAUNCH_ADVICE_CENTERS[2]), name + ' advice line 3');
  assert(near(g.adviceLineY[1] - g.adviceLineY[0], 18) && near(g.adviceLineY[2] - g.adviceLineY[1], 16), name + ' advice line spacing');

  // Visible glyph separation on the supported phone/tablet profiles.
  if (launchVisualProfiles.has(name)) {
    const titleVisibleBottom = g.title.y + g.title.h * VISIBLE.title[1];
    const catsVisibleTop = g.cats.y + g.cats.h * VISIBLE.cats[0];
    const catsVisibleBottom = g.cats.y + g.cats.h * VISIBLE.cats[1];
    assert(titleVisibleBottom <= catsVisibleTop - 2, name + ' title glyphs clear the cats');
    assert(catsVisibleBottom <= g.buttonHit.y - 8, name + ' cats glyphs clear the start plate');
    const buttonVisibleBottom = g.button.y + g.button.h * VISIBLE.button[1];
    assert(buttonVisibleBottom <= g.advice.y - 8, name + ' start plate glyphs clear the advice');
    // The visible plate sits on the hit rect (transparent sprite margin excluded).
    const plateTop = g.button.y + g.button.h * VISIBLE.button[0];
    assert(Math.abs(g.buttonHit.y - plateTop) <= 2 * g.q, name + ' hit top follows visible plate');
    assert(Math.abs(g.buttonHit.y + g.buttonHit.h - buttonVisibleBottom) <= 10 * g.q, name + ' hit bottom follows visible plate');
    assert(g.rating.y + g.rating.h < g.title.y + g.title.h, name + ' 8+ does not cover the title');
  }

  // Modal: 304 x 499.05 beige panel centred on the stage, title glyph centre at
  // panel top + 54, body centre at panel top + 227.5, close centre at +421.
  const m = g.modal;
  assert(near(m.scale, 1, 1e-9), name + ' modal scale 1');
  assert(near(m.panel.w, LAUNCH_MODAL_PANEL.w) && near(m.panel.h, LAUNCH_MODAL_PANEL.h), name + ' modal panel size');
  assert(near(m.panel.x, 195 - m.panel.w / 2) && near(m.panel.y, g.H / 2 - m.panel.h / 2), name + ' modal centred');
  assert(near(m.title.y + m.title.h / 2, m.panel.y + 54), name + ' modal title centre');
  assert(near(m.bodyLines[0], m.panel.y + LAUNCH_MODAL_BODY_FIRST), name + ' modal body first line');
  assert(near(m.bodyLines[3], m.panel.y + LAUNCH_MODAL_BODY_FIRST + 3 * LAUNCH_MODAL_BODY_STEP), name + ' modal body last line');
  assert(near(m.body.y + m.body.h / 2, (m.bodyLines[0] + m.bodyLines[3]) / 2), name + ' modal body centred on lines');
  assert(near(m.close.y + m.close.h / 2, m.panel.y + LAUNCH_MODAL_CLOSE_Y), name + ' modal close centre');
  assert.equal(m.bodyLines.length, LAUNCH_COPY.rating.body.length);
  assert.equal(LAUNCH_COPY.rating.body.length, 4, '8+ explanation has four lines');
  for (const [key, r] of Object.entries({ panel: m.panel, title: m.title, badge: m.badge, body: m.body, close: m.close, closeHit: m.closeHit })) {
    assert(r.x >= g.viewLeft - EPS && r.x + r.w <= g.viewRight + EPS, name + ' modal ' + key + ' inside view x');
    assert(r.y >= g.viewTop - EPS && r.y + r.h <= g.viewBottom + EPS, name + ' modal ' + key + ' inside view y');
  }
  for (const r of [m.title, m.badge, m.body, m.close, m.closeHit]) {
    assert(r.x >= m.panel.x - EPS && r.x + r.w <= m.panel.x + m.panel.w + EPS, name + ' modal child inside panel x');
    assert(r.y >= m.panel.y - EPS && r.y + r.h <= m.panel.y + m.panel.h + EPS, name + ' modal child inside panel y');
  }
  assert(m.dim.x <= g.viewLeft + EPS && m.dim.x + m.dim.w >= g.viewRight - EPS, name + ' dim covers view x');
  assert(m.dim.y <= g.viewTop + EPS && m.dim.y + m.dim.h >= g.viewBottom - EPS, name + ' dim covers view y');
  // The close button overlaps the start plate's old area; the state-aware hit
  // test must therefore use the true modal flag.
  assert(
    launchHit(
      g,
      g.x + (g.buttonHit.x + g.buttonHit.w / 2) * g.sx,
      g.y + (g.buttonHit.y + g.buttonHit.h / 2) * g.sy
    ) === 'start',
    name + ' start hit (state-aware)'
  );
  assert(
    m.closeHit.x < g.buttonHit.x + g.buttonHit.w &&
      m.closeHit.x + m.closeHit.w > g.buttonHit.x &&
      m.closeHit.y < g.buttonHit.y + g.buttonHit.h &&
      m.closeHit.y + m.closeHit.h > g.buttonHit.y,
    name + ' modal close overlaps the start plate footprint'
  );

  // Input round trip: screen logical -> 520x1024 layer point -> design point,
  // plus the layer transform used to draw.
  for (const [dx, dy] of [[195, 617.5], [35.33, 84], [195, 331], [195, 753], [0, 0], [390, g.H]]) {
    const screen = launchScreenPoint(g, dx, dy);
    assert(near(screen.x, g.x0 + dx * g.u) && near(screen.y, g.y0 + dy * g.u), name + ' screen point');
    const rawX = (screen.x * 520) / w;
    const rawY = (screen.y * 1024) / h;
    assert(near(g.x + dx * g.sx, rawX, 1e-9) && near(g.y + dy * g.sy, rawY, 1e-9), name + ' app layer transform');
    const back = launchPoint(g, rawX, rawY);
    assert(near(back.x, dx, 1e-9) && near(back.y, dy, 1e-9), name + ' input round trip ' + dx + ',' + dy);
  }

  // State-aware hit tests round-trip from the screen point (via the same
  // 520x1024 layer transform App uses).
  const hitAt = (dx, dy, modalOpen = false) => {
    const s = launchScreenPoint(g, dx, dy);
    return launchHit(g, (s.x * 520) / w, (s.y * 1024) / h, modalOpen);
  };
  const startCenter = [g.buttonHit.x + g.buttonHit.w / 2, g.buttonHit.y + g.buttonHit.h / 2];
  assert.equal(hitAt(...startCenter), 'start', name + ' start hit');
  assert.equal(hitAt(g.buttonHit.x + 0.01, g.buttonHit.y + 0.01), 'start', name + ' start hit top-left');
  assert.equal(
    hitAt(g.buttonHit.x + g.buttonHit.w - 0.01, g.buttonHit.y + g.buttonHit.h - 0.01),
    'start',
    name + ' start hit bottom-right'
  );
  assert.equal(hitAt(g.buttonHit.x - 1, startCenter[1]), 'none', name + ' left of start');
  assert.equal(hitAt(startCenter[0], g.buttonHit.y - 1), 'none', name + ' above start');
  assert.equal(hitAt(startCenter[0], g.buttonHit.y + g.buttonHit.h + 1), 'none', name + ' below start');
  assert.equal(hitAt(g.buttonHit.x + g.buttonHit.w + 1, startCenter[1]), 'none', name + ' right of start');
  const ratingCenter = [g.rating.x + g.rating.w / 2, g.rating.y + g.rating.h / 2];
  assert.equal(hitAt(...ratingCenter), 'rating', name + ' 8+ hit');
  assert.equal(hitAt(g.ratingHit.x + 0.01, g.ratingHit.y + 0.01), 'rating', name + ' 8+ hit padding');
  assert.equal(hitAt(...[g.fish.x + g.fish.w / 2, g.fish.y + g.fish.h / 2]), 'none', name + ' fish inert');
  assert.equal(hitAt(195, g.title.y + g.title.h / 2), 'none', name + ' title inert');
  assert.equal(hitAt(...[g.cats.x + g.cats.w / 2, g.cats.y + g.cats.h / 2]), 'none', name + ' cats inert');
  assert.equal(hitAt(195, g.adviceLineY[1]), 'none', name + ' advice inert');
  assert.equal(hitAt(g.viewLeft + 2, g.viewTop + 2), 'none', name + ' blank corner inert');

  // Modal-open hits: close/panel/dim own every touch; the start plate's old
  // position must not fall through to start.
  const closeCenter = [m.close.x + m.close.w / 2, m.close.y + m.close.h / 2];
  assert.equal(hitAt(...closeCenter, true), 'close', name + ' modal close hit');
  // Where the modal close button overlaps the start plate's footprint, the
  // modal owns the touch; the start plate can never fire while the modal is open.
  const overlapX0 = Math.max(g.buttonHit.x, m.closeHit.x);
  const overlapX1 = Math.min(g.buttonHit.x + g.buttonHit.w, m.closeHit.x + m.closeHit.w);
  const overlapY0 = Math.max(g.buttonHit.y, m.closeHit.y);
  const overlapY1 = Math.min(g.buttonHit.y + g.buttonHit.h, m.closeHit.y + m.closeHit.h);
  assert(overlapX1 > overlapX0 && overlapY1 > overlapY0, name + ' close overlaps start plate');
  assert.equal(
    hitAt((overlapX0 + overlapX1) / 2, (overlapY0 + overlapY1) / 2, true),
    'close',
    name + ' overlapped start area belongs to modal close'
  );
  const startUnderModal = hitAt(...startCenter, true);
  assert(startUnderModal === 'close' || startUnderModal === 'panel', name + ' start plate is inert under modal');
  assert.equal(hitAt(195, m.panel.y + m.panel.h - 20, true), 'panel', name + ' modal panel below close');
  assert.equal(hitAt(...[m.panel.x + 20, m.panel.y + 30], true), 'panel', name + ' modal panel corner');
  assert.equal(hitAt(g.viewLeft + 2, g.viewTop + 2, true), 'dim', name + ' modal dim top-left');
  assert.equal(hitAt(g.viewRight - 2, g.viewTop + 2, true), 'dim', name + ' modal dim top-right');
  assert.equal(hitAt(g.viewLeft + 2, g.viewBottom - 2, true), 'dim', name + ' modal dim bottom-left');
  // Normal-state hits remain unchanged while the modal is closed (no modal leak):
  // the panel's upper area (title/badge region) is inert, while the close
  // button's footprint over the wooden plate still belongs to the start hit.
  assert.equal(hitAt(195, m.panel.y + 100, false), 'none', name + ' panel area is inert when closed');
  const closedCloseHit = hitAt(...closeCenter, false);
  assert(
    closedCloseHit === 'start' || closedCloseHit === 'none',
    name + ' no modal-only hit leaks when closed: ' + closedCloseHit
  );

  console.log(
    `${name}: stage ${(LAUNCH_W * g.u).toFixed(1)}x${(g.H * g.u).toFixed(1)} @ (${g.x0.toFixed(1)},${g.y0}), u ${g.u.toFixed(3)}, ` +
      `H ${g.H.toFixed(1)}, q ${g.q.toFixed(3)}, 8+ ${(g.rating.w * g.u).toFixed(1)}x${(g.rating.h * g.u).toFixed(1)}px, ` +
      `start hit (${(g.x0 + g.buttonHit.x * g.u).toFixed(1)},${(g.buttonHit.y * g.u).toFixed(1)})-(${(g.x0 + (g.buttonHit.x + g.buttonHit.w) * g.u).toFixed(1)},${((g.buttonHit.y + g.buttonHit.h) * g.u).toFixed(1)})`
  );
}

// Exact approved values at the 390x844 reference (q=1).
{
  const g = launchLayout({ width: 390, height: 844 });
  assert(near(g.q, 1) && near(g.t, 0) && near(g.u, 1), 'reference q/t/u');
  assert.deepEqual([g.title.x, g.title.y, g.title.w, g.title.h], [7, 82, 376, LAUNCH_TITLE_BASE.h]);
  assert(near(g.catsY, 276) && near(g.cats.x, 0) && near(g.cats.w, LAUNCH_CATS_BASE.w) && near(g.cats.h, LAUNCH_CATS_BASE.h));
  assert.deepEqual([g.fish.x, g.fish.y, g.fish.w, g.fish.h], [155, 291, 80, 80]);
  assert.deepEqual([g.button.x, g.button.y, g.button.w, g.button.h], [40, 543, 310, 145.3125]);
  assert.deepEqual([g.buttonHit.x, g.buttonHit.y, g.buttonHit.w, g.buttonHit.h], [76, 578, 238, 79]);
  assert.deepEqual(g.adviceLineY, [763, 781, 797]);
  assert.deepEqual([g.rating.x, g.rating.y, g.rating.w, g.rating.h], [12, 54, 140 / 3, 60]);
  assert(near(g.modal.panel.x, 43) && near(g.modal.panel.w, 304) && near(g.modal.scale, 1));
  assert(near(g.modal.title.y + g.modal.title.h / 2, 226.474, 1e-3));
  assert(near(g.modal.body.y + g.modal.body.h / 2, 399.974, 1e-3));
  assert(near(g.modal.close.y + g.modal.close.h / 2, 593.474, 1e-3));
  // 390 width: 8+ is 46.67 logical px (>= 39 = 10% of the short side).
  assert(g.rating.w >= 39 && g.rating.h >= 39);
}

// Short-screen fallback specifics: 390x693 keeps the reference, while 320x568
// and 768x1024 use the height-fitted 693 stage and centre it.
{
  const short = launchLayout({
    width: 390,
    height: 693,
    safeArea: { top: 47, left: 0, right: 390, bottom: 659 },
    capsule: { top: 44, bottom: 76, left: 292, right: 380 },
  });
  assert(near(short.u, 1) && near(short.H, 693) && near(short.x0, 0));
  assert(near(short.t, -151) && near(short.q, 468 / 619));
  assert(near(short.catsY, 276 - 151 * 0.34));
  assert(near(short.buttonTop, 543 - 151 * 0.755));
  assert(near(short.adviceY, 693 - 91 - Math.max(0, 34 + 8 - 41.6)));
  assert(near(short.titleTop, 82 + 151 * 0.02));
  const phone = launchLayout({ width: 320, height: 568 });
  assert(near(phone.u, 568 / 693) && near(phone.H, 693));
  assert(near(phone.x0, (320 - 390 * (568 / 693)) / 2));
  assert(near(phone.q, 468 / 619));
  assert(near(phone.titleTop, 82 + 151 * 0.02));
  const tablet = launchLayout({
    width: 768,
    height: 1024,
    safeArea: { top: 24, left: 0, right: 768, bottom: 1000 },
    capsule: { top: 24, bottom: 56, left: 680, right: 756 },
  });
  assert(near(tablet.u, 1024 / 693) && near(tablet.H, 693));
  assert(near(tablet.x0, (768 - 390 * (1024 / 693)) / 2));
  assert(tablet.rating.w * tablet.u >= 0.1 * 768);
  assert(near(tablet.rating.w, (0.1 * 768 + 0.6) / (1024 / 693), 1e-6));
}

// Corrupt safe areas fall back to the full viewport; a left-side capsule pushes
// 8+ below it; tiny viewports still keep 8+ >= 10% of the short side.
{
  const corrupt = launchLayout({ width: 390, height: 844, safeArea: { left: 0, top: 0, right: 100, bottom: 844 } });
  assert(near(corrupt.u, 1) && near(corrupt.x0, 0) && near(corrupt.H, 844));
  const leftCapsule = launchLayout({
    width: 320,
    height: 568,
    safeArea: { top: 40, left: 0, right: 320, bottom: 568 },
    capsule: { top: 40, bottom: 80, left: 0, right: 120 },
  });
  assert(leftCapsule.rating.y >= 80 / leftCapsule.u + 4 - 1e-6, '8+ clears a left-side capsule');
  assert(near(leftCapsule.rating.x, 12));
  const tiny = launchLayout({ width: 390, height: 240 });
  assert(near(tiny.H, 693) && tiny.u < 0.4);
  assert(tiny.rating.w * tiny.u >= 0.1 * 240 - 1e-6 && tiny.rating.h * tiny.u >= 0.1 * 240 - 1e-6);
  assert(tiny.rating.w / tiny.rating.h - 140 / 180 < 1e-9);
  assert(tiny.title.h > 0 && tiny.buttonHit.h > 0);
  assert(tiny.modal.panel.y >= 0 && tiny.modal.panel.y + tiny.modal.panel.h <= tiny.H);
}

// Copy contract shared by the Canvas and native launch pages.
assert.equal(LAUNCH_COPY.title, '喵了个喵咪呀');
assert.equal(LAUNCH_COPY.button, '开始游戏');
assert.equal(LAUNCH_COPY.advice.header, '健康游戏忠告');
assert.deepEqual([...LAUNCH_COPY.advice.lines], [
  '抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。',
  '适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。',
]);
assert.equal(LAUNCH_COPY.rating.title, '适龄提示');
assert.equal(LAUNCH_COPY.rating.badge, '8+');
assert.equal(LAUNCH_COPY.rating.close, '我知道了');
assert.equal(LAUNCH_COPY.rating.approved, false, '8+ explanation stays unapproved until platform confirmation');
console.log('Launch layout passed for', launchDevices.length, 'screen profiles.');

// Capsule metrics captured from the DevTools simulator on 390x844.
const sim = computeLayout(devices[0].metrics);
assert(Math.abs(sim.content.top - 80) < 0.01, 'simulator content top should be capsule bottom 76 + 4');
assert(sim.content.top + sim.content.height <= 810 + 1e-6, 'simulator content above safe bottom');
console.log('Layout tests passed for', devices.length, 'screen profiles.');
