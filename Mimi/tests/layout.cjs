// Pure layout tests for common phone proportions and notches, plus the WeChat
// capsule metrics captured from the DevTools simulator on 2026-12-14.
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const { buildSync } = require('esbuild');

const code = buildSync({
  stdin: {
    contents:
      'export * from "./assets/scripts/Layout";export * from "./assets/scripts/GardenLayout";export * from "./assets/scripts/HomeLayout";',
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
  const { gardenLayout, gardenCell, toolAt, homeLayout, homePagePoint } = mod.exports;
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
  // The home page uses the same safe column/capsule rules as the battle HUD.
  assert(h.y0 >= h.top - 1e-6, name + ' home top');
  assert(h.y0 + 769 * h.u <= h.bottom + 0.01, name + ' home fits safe height');
  assert(h.x0 >= (metrics.safeArea?.left || 0) - 1e-6, name + ' home left');
  assert(h.x0 + 390 * h.u <= (metrics.safeArea?.right || metrics.width) + 1e-6, name + ' home right');
  if (metrics.capsule) assert(h.y0 >= metrics.capsule.bottom + 4 - 1e-6, name + ' home below capsule');
  // Home input round-trips through the same page transform used for drawing.
  const rawHomeX = h.x + (h.margin + 195) * h.sx;
  const rawHomeY = (h.contentY + 625) * h.sy;
  const backHome = homePagePoint(h, rawHomeX, rawHomeY);
  assert(
    Math.abs(backHome.x - 195) < 1e-6 && Math.abs(backHome.y - 625) < 1e-6,
    name + ' home input round trip'
  );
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
      `home ${(390 * h.u).toFixed(1)}x${(769 * h.u).toFixed(1)} @ (${h.x0.toFixed(1)},${h.y0.toFixed(1)})`
  );
}

// Capsule metrics captured from the DevTools simulator on 390x844.
const sim = computeLayout(devices[0].metrics);
assert(Math.abs(sim.content.top - 80) < 0.01, 'simulator content top should be capsule bottom 76 + 4');
assert(sim.content.top + sim.content.height <= 810 + 1e-6, 'simulator content above safe bottom');
console.log('Layout tests passed for', devices.length, 'screen profiles.');
