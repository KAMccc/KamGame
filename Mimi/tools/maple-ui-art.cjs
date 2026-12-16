#!/usr/bin/env node
// Bake the confirmed 枫林小径 UI art (home C-left + battle round 5) into
// individual transparent Cocos SpriteFrame PNGs under assets/art/maple (art bundle).
// The source preview pages stay untouched; this only extracts/composes art.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'assets', 'art', 'maple');
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
};
const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && fs.existsSync(p));

function uuidFor(name) {
  const h = crypto.createHash('sha256').update('mimi-maple-ui:' + name).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
}

function imageMeta(uuid, name, w, h) {
  const vertices = {
    rawPosition: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, -w / 2, h / 2, 0, w / 2, h / 2, 0],
    indexes: [0, 1, 2, 2, 1, 3],
    uv: [0, h, w, h, 0, 0, w, 0],
    nuv: [0, 0, 1, 0, 0, 1, 1, 1],
    minPos: [-w / 2, -h / 2, 0],
    maxPos: [w / 2, h / 2, 0],
  };
  return {
    ver: '1.0.27',
    importer: 'image',
    imported: true,
    uuid,
    files: ['.json', '.png'],
    subMetas: {
      '6c48a': {
        importer: 'texture',
        uuid: uuid + '@6c48a',
        displayName: name,
        id: '6c48a',
        name: 'texture',
        ver: '1.0.22',
        imported: true,
        files: ['.json'],
        subMetas: {},
        userData: {
          wrapModeS: 'clamp-to-edge',
          wrapModeT: 'clamp-to-edge',
          minfilter: 'linear',
          magfilter: 'linear',
          mipfilter: 'none',
          anisotropy: 0,
          isUuid: true,
          imageUuidOrDatabaseUri: uuid,
        },
      },
      f9941: {
        importer: 'sprite-frame',
        uuid: uuid + '@f9941',
        displayName: name,
        id: 'f9941',
        name: 'spriteFrame',
        ver: '1.0.12',
        imported: true,
        files: ['.json'],
        subMetas: {},
        userData: {
          trimType: 'none',
          trimThreshold: 1,
          rotated: false,
          offsetX: 0,
          offsetY: 0,
          trimX: 0,
          trimY: 0,
          width: w,
          height: h,
          rawWidth: w,
          rawHeight: h,
          borderTop: 0,
          borderBottom: 0,
          borderLeft: 0,
          borderRight: 0,
          isUuid: true,
          imageUuidOrDatabaseUri: uuid + '@6c48a',
          atlasUuid: '',
          packable: true,
          vertices,
          pixelsToUnit: 100,
          pivotX: 0.5,
          pivotY: 0.5,
          meshType: 0,
        },
      },
    },
    userData: {
      hasAlpha: true,
      type: 'sprite-frame',
      redirect: uuid + '@6c48a',
      fixAlphaTransparencyArtifacts: true,
    },
  };
}

const ART_PAGE = String.raw`
(() => {
  const IMG = {};
  const PATHS = {
    props: '/preview/gui-art/props.png',
    sheet: '/docs/ui/home-garden/sheet.png',
    items: '/docs/ui/home-v1/items.png',
    branch: '/preview/maple-goals/branch.png',
    tips: '/preview/maple-fire/tips.png',
    homebg: '/assets/art/homebg.png',
    idle: '/assets/art/idle.png',
    hug: '/assets/art/hug.png',
    levelPieces: '/assets/art/levelPieces.png',
    garden: '/assets/art/garden.png',
    pic: '/assets/art/pic.png',
  };
  const TAU = Math.PI * 2;
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('failed to load ' + src));
      img.src = src;
    });
  }
  async function ready() {
    const entries = await Promise.all(Object.entries(PATHS).map(async ([k, p]) => [k, await loadImage(p)]));
    for (const [k, v] of entries) IMG[k] = v;
    return true;
  }
  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  const SHADOW_PX = (s, shadow) => {
    if (!shadow) return null;
    return {
      color: shadow.color,
      blur: (shadow.blur || 0) * s,
      ox: (shadow.ox || 0) * s,
      oy: (shadow.oy || 0) * s,
    };
  };
  // Crop a source rectangle, draw at logical width, optional baked shadow and filter.
  function iconFrame(img, sx, sy, sw, sh, dispW, opts = {}) {
    const scale = opts.scale || 3;
    const pad = opts.pad || 0;
    const dispH = opts.dispH != null ? opts.dispH : (dispW * sh) / sw;
    const source = typeof img === 'string' ? IMG[img] : img;
    if (!source) throw new Error('unknown art source: ' + img);
    const c = cv((dispW + pad * 2) * scale, (dispH + pad * 2) * scale);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.save();
    if (opts.filter) x.filter = opts.filter;
    if (opts.shadow) {
      x.shadowColor = opts.shadow.color;
      x.shadowBlur = (opts.shadow.blur || 0) * scale;
      x.shadowOffsetY = (opts.shadow.oy || 0) * scale;
      x.shadowOffsetX = (opts.shadow.ox || 0) * scale;
    }
    x.drawImage(source, sx, sy, sw, sh, pad * scale, pad * scale, dispW * scale, dispH * scale);
    x.restore();
    return { c, displayW: dispW + pad * 2, displayH: dispH + pad * 2 };
  }
  function iconFilePath(img, sx, sy, sw, sh, dispW, opts = {}) {
    return iconFrame(img, sx, sy, sw, sh, dispW, opts);
  }
  async function svgCanvas(svg, dispW, dispH, opts = {}) {
    const scale = opts.scale || 3;
    const pad = opts.pad || 0;
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    const c = cv((dispW + pad * 2) * scale, (dispH + pad * 2) * scale);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.save();
    if (opts.filter) x.filter = opts.filter;
    if (opts.shadow) {
      x.shadowColor = opts.shadow.color;
      x.shadowBlur = (opts.shadow.blur || 0) * scale;
      x.shadowOffsetY = (opts.shadow.oy || 0) * scale;
    }
    x.drawImage(img, pad * scale, pad * scale, dispW * scale, dispH * scale);
    x.restore();
    return { c, displayW: dispW + pad * 2, displayH: dispH + pad * 2 };
  }
  function canvasResult(c, dispW, dispH) {
    return { png: c.toDataURL('image/png'), w: c.width, h: c.height, displayW: dispW, displayH: dispH };
  }
  function starPath(c, r = 1, inner = 0.18) {
    c.beginPath();
    c.moveTo(0, -1.35 * r);
    c.quadraticCurveTo(0.17 * inner * 5 * r, -0.18 * r, 0.95 * r, 0);
    c.quadraticCurveTo(0.17 * inner * 5 * r, 0.18 * r, 0, 1.35 * r);
    c.quadraticCurveTo(-0.17 * inner * 5 * r, 0.18 * r, -0.95 * r, 0);
    c.quadraticCurveTo(-0.17 * inner * 5 * r, -0.18 * r, 0, -1.35 * r);
    c.closePath();
  }
  const monsterPath = new Path2D('M363 318L356 302L363 279L372 263L384 264L376 251L391 247L397 231L410 235L435 221L426 233L447 231L441 242L464 237L462 251L478 266L474 272L482 287L470 309L450 333L415 342L384 337L375 323Z');
  function drawMonster(c, x, y, w) {
    c.save();
    c.translate(x, y);
    c.scale(w / 126, w / 126);
    c.translate(-356, -221);
    c.clip(monsterPath);
    c.drawImage(IMG.pic, 0, 0);
    c.restore();
  }
  // ---- fish icons, copied from preview/maple-fire/goals.js (vector authoring source)
  function fishIcon(c, x, y, w, alive) {
    c.save();
    c.translate(x, y);
    c.scale(w / 62, w / 62);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const line = alive ? '#994315' : '#407d81';
    const gradient = (a, b, d) => {
      const g = c.createLinearGradient(0, -20, 0, 19);
      g.addColorStop(0, a);
      g.addColorStop(0.58, b);
      g.addColorStop(1, d);
      return g;
    };
    const fill = alive ? gradient('#ffdd66', '#ff9f21', '#ffd159') : gradient('#91cfcb', '#69b1b4', '#a7d8ce');
    const fin = alive ? '#ee7330' : '#77b6ba';
    const path = (d, f, s = null, z = 1.7) => {
      const a = new Path2D(d);
      if (f) {
        c.fillStyle = f;
        c.fill(a);
      }
      if (s) {
        c.strokeStyle = s;
        c.lineWidth = z;
        c.stroke(a);
      }
    };
    const oval = (x, y, rx, ry, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, TAU);
      c.fill();
    };
    const tail = 'M-11 0 Q-23 -12 -30 -10 Q-32 -5 -26 1 Q-32 6 -30 12 Q-22 13 -11 4Z';
    const body = 'M-17 1 C-12 -12 -1 -18 13 -15 Q26 -13 30 -2 Q32 5 25 11 C15 19 -6 19 -17 1Z';
    const top = 'M-9 -9 Q-6 -19 4 -20 Q8 -20 11 -13';
    const bottom = 'M-5 11 Q0 21 7 18 L9 14';
    c.save();
    c.shadowColor = '#53331945';
    c.shadowOffsetY = 2.5;
    c.shadowBlur = 3;
    for (const p of [top, tail, body, bottom]) path(p, '#fffbda', alive ? '#fff6d1' : '#eeffef', 5.7);
    c.restore();
    path(top, fin, line);
    path(bottom, fin, line);
    path(tail, fin, line);
    path(body, fill, line, 2.1);
    if (alive) {
      path('M-10 7 Q9 15 28 4 Q25 13 13 15 Q0 17 -10 7', '#ffe9a4');
      path('M-10 -5 Q-3 -14 10 -13', null, '#fff4b2', 2.3);
      oval(10, -12, 2.4, 1.3, '#fff6c4');
      path('M10 -13 Q2 0 11 13', null, '#d97118', 1.6);
      path('M-1 2 Q-9 0 -9 6 Q-7 10 0 5Z', '#ff7727', '#c45819', 1.4);
      path('M-5 -5Q-4 -1 -1 -4 M0 -7Q1 -3 4 -6', null, '#dc7718', 1.2);
      oval(14, 6, 4, 2.5, '#f9885c');
      oval(18, -3, 3.7, 4.3, '#492b22');
      oval(19, -4.4, 1.5, 1.6, 'white');
      path('M23 3Q25 6 28 3', null, '#90431f', 1.65);
    } else {
      path('M-11 -4 Q-2 -14 10 -12', null, '#bdebe0', 2.2);
      path('M-3 2 Q-9 1 -8 6 Q-4 9 0 4', '#6aabad', '#538f98', 1.3);
      oval(17, -3, 2.9, 3.4, '#366f79');
    }
    c.restore();
  }
  // Normalize the decorative branch into editable end/middle pieces (92% ends, 94% opacity, 90% saturation).
  function branchPiece(img, sx, sy, sw, sh, dw, dh, opts = {}) {
    const scale = 2;
    const c = cv(dw * scale, dh * scale);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.globalAlpha = 0.94;
    if (opts.filter) x.filter = opts.filter;
    x.drawImage(img, sx, sy, sw, sh, 0, 0, dw * scale, dh * scale);
    return canvasResult(c, dw, dh);
  }
  function branchAssets() {
    const out = {};
    const defs = {
      maple: { sy: 31, sh: 228, w: 392, h: 62, edge: 0.17 },
      frost: { sy: 516, sh: 187, w: 404, h: 53, edge: 0.17 },
      river: { sy: 268, sh: 222, w: 394, h: 51, edge: 0.192 },
    };
    for (const [k, d] of Object.entries(defs)) {
      const sw = 1254;
      const endW = d.w * d.edge * 0.92;
      const endH = d.h * 0.965;
      const midW = d.w - endW * 2;
      const srcEnd = sw * d.edge;
      out[k + '_left'] = branchPiece(IMG.tips, 0, d.sy, srcEnd, d.sh, endW, endH, { filter: 'saturate(.9) contrast(.96)' });
      out[k + '_mid'] = branchPiece(IMG.branch, srcEnd, d.sy, sw - srcEnd * 2, d.sh, midW, d.h);
      out[k + '_right'] = branchPiece(IMG.tips, sw - srcEnd, d.sy, srcEnd, d.sh, endW, endH, { filter: 'saturate(.9) contrast(.96)' });
    }
    return out;
  }
  function svgTail() {
    return '';
  }
  const svgHead = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40" stroke="#542f20" stroke-width="3.4" fill="#fff3cb" stroke-linejoin="round" style="paint-order:stroke fill">';
  const pauseSvg = svgHead + '<rect x="8" y="7" width="9" height="26" rx="3"/><rect x="23" y="7" width="9" height="26" rx="3"/></svg>';
  const muteSvg = svgHead + '<path d="M5 15H11L21 7V33L11 25H5Z"/><path d="M26 14Q32 20 26 26M31 9Q42 20 31 31" fill="none" stroke-width="6" stroke-linecap="round"/><path d="M26 14Q32 20 26 26M31 9Q42 20 31 31" fill="none" stroke="#fff5cf" stroke-width="3.2" stroke-linecap="round"/></svg>';
  const muteOffSvg = svgHead + '<path d="M5 15H11L21 7V33L11 25H5Z"/><path d="M26 14Q32 20 26 26M31 9Q42 20 31 31" fill="none" stroke-width="6" stroke-linecap="round"/><path d="M26 14Q32 20 26 26M31 9Q42 20 31 31" fill="none" stroke="#fff5cf" stroke-width="3.2" stroke-linecap="round"/><path d="M5 34L35 6" stroke="#ab3424" stroke-width="4.4" fill="none" stroke-linecap="round"/></svg>';
  const bubbleSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 62 49" width="62" height="49"><defs><linearGradient x2="0" y2="1" id="love"><stop stop-color="#ff9181"/><stop offset="1" stop-color="#ed3646"/></linearGradient></defs><path d="M16 37Q0 32 3 17Q5 1 32 2Q59 2 59 21Q58 41 28 40L13 47Z" fill="#fff9e0" stroke="#b36b39" stroke-width="2"/><path d="M31 33C21 26 15 21 18 14Q23 5 31 14Q39 5 44 14C48 22 39 28 31 33Z" fill="url(#love)" stroke="#c4372b" stroke-width="1.6"/><path d="M21 17Q22 13 25 14" fill="none" stroke="#fff6d6" stroke-width="3" stroke-linecap="round"/></svg>';
  const starSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.4 -1.6 2.8 3.2" width="112" height="128"><path d="M0 -1.35Q.17 -.18 .95 0Q.17 .18 0 1.35Q-.17 .18 -.95 0Q-.17 -.18 0 -1.35" stroke="#fffde4" stroke-width=".22" fill="#ffcb40"/></svg>';
  const checkSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5L9 17.5L20 5.5" stroke="#fff9df" stroke-width="7"/><path d="M4 12.5L9 17.5L20 5.5" stroke="#31844b" stroke-width="3.4"/></svg>';
  const lockSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 18" width="16" height="18"><path d="M4 8V5.5Q4 1.5 8 1.5Q12 1.5 12 5.5V8" fill="none" stroke="#a8977e" stroke-width="2"/><rect x="2" y="8" width="12" height="8.5" rx="2" fill="#a8977e"/></svg>';

  async function render(name) {
    const S = { color: 'rgba(255,255,255,0.001)' };
    switch (name) {
      case 'home_bg': {
        const c = cv(780, 1688);
        const x = c.getContext('2d');
        x.drawImage(IMG.homebg, 0, 0, 780, 1688);
        const g = x.createLinearGradient(0, 0, 0, 1688);
        g.addColorStop(0, 'rgba(66,31,12,0.231)');
        g.addColorStop(0.2, 'rgba(66,31,12,0)');
        g.addColorStop(0.75, 'rgba(39,24,10,0)');
        g.addColorStop(1, 'rgba(39,24,10,0.318)');
        x.fillStyle = g;
        x.fillRect(0, 0, 780, 1688);
        return canvasResult(c, 390, 844);
      }
      case 'energy': { const r = iconFrame('items', 9, 871, 403, 353, 31, { pad: 3, scale: 3, shadow: { color: 'rgba(69,34,11,.33)', blur: 3, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'coin': { const r = iconFrame('items', 426, 855, 378, 379, 31, { pad: 3, scale: 3, shadow: { color: 'rgba(69,34,11,.33)', blur: 3, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'crystal': { const r = iconFrame('items', 819, 869, 431, 345, 35, { pad: 3, scale: 3, shadow: { color: 'rgba(69,34,11,.33)', blur: 3, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'gear': { const r = iconFrame('sheet', 20, 396, 294, 294, 35, { pad: 6, scale: 3, shadow: { color: 'rgba(79,33,10,.43)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'gift': { const r = iconFrame('sheet', 328, 390, 288, 301, 45, { pad: 6, scale: 3, shadow: { color: 'rgba(79,33,10,.43)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'wood': { const r = iconFrame('props', 3, 3, 757, 329, 264, { pad: 6, scale: 2.5, filter: 'saturate(.91) brightness(1.08)', shadow: { color: 'rgba(88,41,9,.27)', blur: 3, oy: 5 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'mush': { const r = iconFrame('props', 1092, 87, 441, 213, 126, { pad: 0, scale: 2 }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'bubble': { const r = await svgCanvas(bubbleSvg, 48, 48 * 49 / 62, { scale: 3 }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'map': { const r = iconFrame('sheet', 24, 74, 283, 265, 55, { pad: 6, scale: 3, shadow: { color: 'rgba(37,15,6,.29)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'book': { const r = iconFrame('sheet', 335, 62, 284, 285, 55, { pad: 6, scale: 3, shadow: { color: 'rgba(37,15,6,.29)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'cape': { const r = iconFrame('sheet', 630, 53, 299, 288, 55, { pad: 6, scale: 3, shadow: { color: 'rgba(37,15,6,.29)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'shop': { const r = iconFrame('sheet', 946, 54, 286, 292, 55, { pad: 6, scale: 3, shadow: { color: 'rgba(37,15,6,.29)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'cat_cow': {
        const c = cv(330, 380);
        c.getContext('2d').drawImage(IMG.idle, 94, 106, 330, 380, 0, 0, 330, 380);
        return canvasResult(c, 153, 153 * 380 / 330);
      }
      case 'cat_ragdoll': {
        const c = cv(377, 405);
        c.getContext('2d').drawImage(IMG.hug, 66, 80, 377, 405, 0, 0, 377, 405);
        return canvasResult(c, 169, 169 * 405 / 377);
      }
      case 'cat_shadow': {
        const c = cv(200, 64);
        const x = c.getContext('2d');
        x.save();
        x.translate(100, 32);
        x.scale(92, 26);
        const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(100,38,25,.4)');
        g.addColorStop(0.55, 'rgba(100,38,25,.18)');
        g.addColorStop(1, 'rgba(100,38,25,0)');
        x.fillStyle = g;
        x.beginPath();
        x.arc(0, 0, 1, 0, TAU);
        x.fill();
        x.restore();
        return canvasResult(c, 100, 32);
      }
      case 'star': { const r = await svgCanvas(starSvg, 12, 13.7, { scale: 3 }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'toast_bg': {
        const c = cv(728, 80);
        const x = c.getContext('2d');
        x.fillStyle = 'rgba(67,39,18,.93)';
        roundRect(x, 0, 0, 728, 80, 40);
        x.fill();
        return canvasResult(c, 364, 40);
      }
      case 'panel': {
        const pad = 10, w = 326, h = 548, s = 2;
        const c = cv((w + pad * 2) * s, (h + pad * 2) * s);
        const x = c.getContext('2d');
        x.scale(s, s);
        x.save();
        x.shadowColor = '#30190b66';
        x.shadowBlur = 18;
        x.shadowOffsetY = 8;
        roundRect(x, pad, pad, w, h, 26);
        x.fillStyle = '#fff7e2';
        x.fill();
        x.restore();
        roundRect(x, pad + 3, pad + 3, w - 6, h - 6, 23);
        x.strokeStyle = '#d4a25a';
        x.lineWidth = 2.4;
        x.stroke();
        roundRect(x, pad + 10, pad + 10, w - 20, h - 20, 18);
        x.strokeStyle = '#f0cf9b';
        x.lineWidth = 1.2;
        x.stroke();
        return canvasResult(c, w + pad * 2, h + pad * 2);
      }
      case 'btn_round': {
        const c = cv(156, 144);
        const x = c.getContext('2d');
        roundRect(x, 0, 0, 156, 144, 42);
        x.fillStyle = '#ffffff';
        x.fill();
        return canvasResult(c, 52, 48);
      }
      case 'btn_pill': {
        const c = cv(360, 132);
        const x = c.getContext('2d');
        roundRect(x, 0, 0, 360, 132, 66);
        x.fillStyle = '#ffffff';
        x.fill();
        return canvasResult(c, 120, 44);
      }
      case 'white': {
        const c = cv(8, 8);
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, 8, 8);
        return canvasResult(c, 4, 4);
      }
      case 'lock': { const r = await svgCanvas(lockSvg, 14, 16, { scale: 3 }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'pause': { const r = await svgCanvas(pauseSvg, 35, 35, { scale: 3, pad: 6, shadow: { color: 'rgba(51,16,7,.31)', blur: 1.5, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'mute': { const r = await svgCanvas(muteSvg, 35, 35, { scale: 3, pad: 6, shadow: { color: 'rgba(51,16,7,.31)', blur: 1.5, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'mute_off': { const r = await svgCanvas(muteOffSvg, 35, 35, { scale: 3, pad: 6, shadow: { color: 'rgba(51,16,7,.31)', blur: 1.5, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'ears': { const r = iconFrame('props', 777, 0, 301, 324, 83, { pad: 6, scale: 3, shadow: { color: 'rgba(95,43,22,.25)', blur: 2, oy: 3 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'box_goal': {
        const c = cv((36 + 8) * 3, (36 + 8) * 3);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.save();
        x.shadowColor = 'rgba(83,35,12,.5)';
        x.shadowBlur = 6;
        x.shadowOffsetY = 6;
        x.drawImage(IMG.levelPieces, 0, 0, 160, 160, 12, 12, 108, 108);
        x.restore();
        return canvasResult(c, 44, 44);
      }
      case 'flower': {
        const c = cv((36 + 8) * 3, (36 + 8) * 3);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.save();
        x.shadowColor = 'rgba(83,35,12,.5)';
        x.shadowBlur = 6;
        x.shadowOffsetY = 6;
        x.drawImage(IMG.branch, 1, 976, 233, 237, 13, 15, 108, 106);
        x.restore();
        return canvasResult(c, 44, 44);
      }
      case 'ice_goal': {
        const c = cv((36 + 8) * 3, (36 + 8) * 3);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        const S = 36 * 3, pad = 4 * 3;
        x.save();
        x.shadowColor = 'rgba(83,35,12,.45)';
        x.shadowBlur = 6;
        x.shadowOffsetY = 6;
        roundRect(x, pad + S * 0.05, pad + S * 0.05, S * 0.9, S * 0.9, S * 0.18);
        x.fillStyle = '#b5e9ff';
        x.fill();
        x.drawImage(IMG.levelPieces, 160, 0, 160, 160, pad, pad, S, S);
        x.save();
        x.translate(pad + S * 0.5 - 0.8 * 3, pad + S * 0.5 - 1 * 3);
        x.rotate(-0.1);
        x.shadowColor = 'rgba(83,35,12,.35)';
        x.shadowBlur = 3;
        x.shadowOffsetY = 2;
        x.drawImage(IMG.branch, 751, 962, 236, 248, -S * 0.325, -S * 0.325, S * 0.65, S * 0.65);
        x.restore();
        x.restore();
        return canvasResult(c, 44, 44);
      }
      case 'sprout': {
        const c = cv((36 + 8) * 3, (36 + 8) * 3);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.save();
        x.shadowColor = 'rgba(0,0,0,0)';
        x.beginPath();
        x.ellipse(66, 12 + 108 * 0.64, 108 * 0.43, 108 * 0.09, 0, 0, TAU);
        x.fillStyle = '#98c9df';
        x.fill();
        x.shadowColor = 'rgba(83,35,12,.5)';
        x.shadowBlur = 5;
        x.shadowOffsetY = 5;
        x.drawImage(IMG.branch, 990, 995, 264, 203, 28, 16, 102, 78);
        x.restore();
        return canvasResult(c, 44, 44);
      }
      case 'fish_blue':
      case 'fish_gold': {
        const c = cv(62 * 4, 52 * 4);
        const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        fishIcon(x, 31 * 4, 26 * 4, 62 * 4, name === 'fish_gold');
        return canvasResult(c, 62, 52);
      }
      case 'flame_tail': {
        const r = iconFrame('branch', 5, 717, 990, 212, 990 / 212 * 45, { pad: 0, scale: 1.4, dispH: 45 });
        return canvasResult(r.c, r.displayW, r.displayH);
      }
      case 'paw': { const r = iconFrame('sheet', 944, 396, 293, 300, 33, { pad: 3, scale: 3, shadow: { color: 'rgba(81,35,9,.4)', blur: 2, oy: 2 } }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'monster_goal': {
        const pad = 4, w = 46, s = 3;
        const c = cv((w + pad * 2) * s, (w + pad * 2) * s);
        const x = c.getContext('2d');
        x.scale(s, s);
        drawMonster(x, pad, pad, w);
        return canvasResult(c, w + pad * 2, w + pad * 2);
      }
      case 'bar_base':
      case 'bar_fill':
      case 'bar_rim': {
        const s = 2;
        const c = cv(390 * s, 75 * s);
        const x = c.getContext('2d');
        x.scale(s, s);
        const x0 = 42, x1 = 341, y = 47;
        const path = () => { x.beginPath(); x.moveTo(x0, y - 3); x.bezierCurveTo(x0 + 35, y - 11, x1 - 30, y - 15, x1, y - 8); x.lineTo(x1, y + 7); x.bezierCurveTo(x1 - 30, y + 14, x0 + 40, y + 13, x0, y + 4); x.closePath(); };
        if (name === 'bar_base') {
          path();
          const g = x.createLinearGradient(0, y - 12, 0, y + 12);
          g.addColorStop(0, '#472222');
          g.addColorStop(1, '#914d25');
          x.fillStyle = g;
          x.fill();
        } else if (name === 'bar_fill') {
          path();
          const g = x.createLinearGradient(0, y - 12, 0, y + 12);
          g.addColorStop(0, '#ffed7e');
          g.addColorStop(0.38, '#ff9b16');
          g.addColorStop(1, '#e33717');
          x.fillStyle = g;
          x.fill();
        } else {
          path();
          x.lineJoin = 'round';
          x.strokeStyle = '#713919';
          x.lineWidth = 5;
          x.stroke();
          x.strokeStyle = '#ffdb84';
          x.lineWidth = 2;
          x.stroke();
        }
        return canvasResult(c, 390, 75);
      }
      case 'glow': {
        const c = cv(200, 200);
        const x = c.getContext('2d');
        const g = x.createRadialGradient(100, 100, 4, 100, 100, 96);
        g.addColorStop(0, 'rgba(255,214,80,.72)');
        g.addColorStop(0.45, 'rgba(255,164,23,.3)');
        g.addColorStop(1, 'rgba(255,164,23,0)');
        x.fillStyle = g;
        x.fillRect(0, 0, 200, 200);
        return canvasResult(c, 100, 100);
      }
      case 'tool_shadow': {
        const c = cv(156, 36);
        const x = c.getContext('2d');
        x.save();
        x.translate(78, 18);
        x.scale(74, 14);
        const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(131,51,13,.32)');
        g.addColorStop(0.69, 'rgba(131,51,13,.14)');
        g.addColorStop(1, 'rgba(131,51,13,0)');
        x.fillStyle = g;
        x.beginPath();
        x.arc(0, 0, 1, 0, TAU);
        x.fill();
        x.restore();
        return canvasResult(c, 78, 18);
      }
      case 'check': { const r = await svgCanvas(checkSvg, 14, 14, { scale: 3 }); return canvasResult(r.c, r.displayW, r.displayH); }
      case 'wave': {
        const c = cv(43 * 3, 10 * 3);
        const x = c.getContext('2d');
        x.scale(3, 3);
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(21, 5);
        x.bezierCurveTo(14, 1, 28, 9, 35, 5);
        x.strokeStyle = 'rgba(229,255,243,.95)';
        x.lineWidth = 1.6;
        x.stroke();
        x.beginPath();
        x.moveTo(6, 7);
        x.bezierCurveTo(11, 4, 21, 9, 27, 7);
        x.strokeStyle = 'rgba(18,125,135,.45)';
        x.lineWidth = 1.4;
        x.stroke();
        return canvasResult(c, 43, 10);
      }
      default:
        return null;
    }
  }
  // Tools are authored as SVG strings in the approved garden concept.
  async function toolSvgIndex() {
    const html = await (await fetch('/docs/ui/concepts/garden.html')).text();
    const start = html.indexOf('const grad = (id, c, d, e) =>');
    const end = html.indexOf("const actions = ['重新打乱'", start);
    const source = html.slice(start, end) + '\nreturn { palette, boosts };';
    return new Function(source)();
  }
  async function renderTool(i, off) {
    const { palette, boosts } = await toolSvgIndex();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.8" stroke="#883c28"><defs>' + palette + '</defs>' + boosts[i] + '</svg>';
    if (!off) {
      const r = await svgCanvas(svg, 63, 63, { scale: 3, pad: 6, shadow: { color: 'rgba(118,51,23,.37)', blur: 3, oy: 3 } });
      return canvasResult(r.c, r.displayW, r.displayH);
    }
    const c = cv(75 * 3, 75 * 3);
    const x = c.getContext('2d');
    const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
    x.save();
    x.filter = 'grayscale(1) opacity(.62)';
    x.shadowColor = 'rgba(0,0,0,.18)';
    x.shadowBlur = 6;
    x.shadowOffsetY = 6;
    x.drawImage(img, 18, 18, 189, 189);
    x.restore();
    return canvasResult(c, 75, 75);
  }
  window.__maple = {
    ready,
    render,
    renderTool,
    branches: branchAssets,
  };
})();
`;

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__maple_art__') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><meta charset="utf-8"><body></body>');
      return;
    }
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', (e) => console.error('pageerror', e));
    await page.goto(`http://127.0.0.1:${port}/__maple_art__`);
    await page.addScriptTag({ content: ART_PAGE });
    await page.evaluate(() => window.__maple.ready());

    const names = [
      'home_bg', 'energy', 'coin', 'crystal', 'gear', 'gift', 'wood', 'mush', 'bubble',
      'map', 'book', 'cape', 'shop', 'cat_cow', 'cat_ragdoll', 'cat_shadow', 'star',
      'toast_bg', 'panel', 'btn_round', 'btn_pill', 'white', 'lock',
      'pause', 'mute', 'mute_off', 'ears',
      'box_goal', 'flower', 'ice_goal', 'sprout', 'fish_blue', 'fish_gold',
      'flame_tail', 'paw', 'monster_goal', 'bar_base', 'bar_fill', 'bar_rim',
      'glow', 'tool_shadow', 'check', 'wave',
    ];
    const manifest = { generatedAt: new Date().toISOString(), sprites: {} };
    const built = [];
    for (const name of names) {
      const result = await page.evaluate(async (n) => await window.__maple.render(n), name);
      if (!result) throw new Error('No renderer for ' + name);
      built.push([name, result]);
    }
    const branches = await page.evaluate(() => window.__maple.branches());
    for (const [name, result] of Object.entries(branches)) built.push([name, result]);
    for (let i = 0; i < 4; i++) {
      built.push(['tool_' + i, await page.evaluate((i) => window.__maple.renderTool(i, false), i)]);
      built.push(['tool_' + i + '_off', await page.evaluate((i) => window.__maple.renderTool(i, true), i)]);
    }
    for (const [name, r] of built) {
      const b64 = r.png.replace(/^data:image\/png;base64,/, '');
      const buf = Buffer.from(b64, 'base64');
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      fs.writeFileSync(path.join(out, name + '.png'), buf);
      const uuid = uuidFor(name);
      fs.writeFileSync(path.join(out, name + '.png.meta'), JSON.stringify(imageMeta(uuid, name, w, h), null, 2) + '\n', 'utf8');
      manifest.sprites[name] = {
        uuid,
        spriteFrame: uuid + '@f9941',
        file: name + '.png',
        width: w,
        height: h,
        displayWidth: +(r.displayW || w).toFixed(2),
        displayHeight: +(r.displayH || h).toFixed(2),
      };
    }
    // Font as a native TTFont asset. The bytes are refreshed from the project subset.
    const fontsDir = path.join(out, 'fonts');
    fs.mkdirSync(fontsDir, { recursive: true });
    const fontSource = path.join(root, 'assets-wechat', 'fonts', 'mimi-rounded-subset.ttf');
    const fontFile = path.join(fontsDir, 'mimi-rounded-subset.ttf');
    fs.copyFileSync(fontSource, fontFile);
    const fontUuid = uuidFor('font:mimi-rounded-subset');
    fs.writeFileSync(
      fontFile + '.meta',
      JSON.stringify(
        {
          ver: '1.0.1',
          importer: 'ttf-font',
          imported: true,
          uuid: fontUuid,
          files: ['.json', 'mimi-rounded-subset.ttf'],
          subMetas: {},
          userData: {},
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
    manifest.font = { uuid: fontUuid, file: 'fonts/mimi-rounded-subset.ttf' };
    fs.writeFileSync(path.join(root, 'tools', 'maple-ui-art.manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log('Wrote', built.length, 'UI sprites to', out);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
