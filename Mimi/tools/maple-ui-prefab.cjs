#!/usr/bin/env node
// Generate the editable Cocos Creator 3.8 prefabs for 枫林小径:
//   assets/art/maple/HomeView.prefab  (MapleHomeView component)
//   assets/art/maple/BattleHUD.prefab (MapleBattleHUD component)
// Every sprite/label/button is a real prefab node with a real asset UUID, so the
// hierarchy, art, text and hit areas can be adjusted in Creator without code.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const mapleDir = path.join(root, 'assets', 'art', 'maple');
const manifest = require('./maple-ui-art.manifest.json');
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LAYER = 33554432;
const FONT_UUID = manifest.font.uuid;
const SYS_FONT = process.env.MAPLE_SYSFONT === '1';

const stableUuid = (key) => {
  const h = crypto.createHash('sha256').update('mimi-maple-prefab:' + key).digest('hex');
  return [h.slice(0, 8), h.slice(8, 12), '4' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
};
const compressUuid = (uuid) => {
  const hex = uuid.replace(/-/g, '');
  let out = hex.slice(0, 5);
  for (let i = 5; i < 32; i += 3) {
    const value = parseInt(hex.slice(i, i + 3), 16);
    out += ALPHABET[value >> 6] + ALPHABET[value & 63];
  }
  return out;
};
const fileId = (() => {
  let n = 0;
  return () => {
    const h = crypto.createHash('sha256').update('mimi-maple-file:' + ++n).digest('hex');
    return h.slice(0, 22);
  };
})();

function ensureFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function ensureScriptMeta(name) {
  const file = path.join(root, 'assets', 'scripts', name + '.ts.meta');
  if (fs.existsSync(file)) return readJson(file).uuid;
  const uuid = stableUuid('script:' + name + '.ts');
  ensureFile(
    file,
    JSON.stringify({ ver: '4.0.24', importer: 'typescript', imported: true, uuid, files: [], subMetas: {}, userData: {} }, null, 2) + '\n'
  );
  return uuid;
}
function ensureDirMeta(dir, imported) {
  const file = dir + '.meta';
  if (fs.existsSync(file)) return;
  ensureFile(
    file,
    JSON.stringify({ ver: '1.2.0', importer: 'directory', imported, uuid: stableUuid('dir:' + path.relative(root, dir)), files: [], subMetas: {}, userData: {} }, null, 2) + '\n'
  );
}

const scriptUuids = {};
for (const name of ['MapleHomeView', 'MapleBattleHUD', 'MapleCanvasHud', 'MapleLayout', 'MapleUI', 'LevelHints'])
  scriptUuids[name] = ensureScriptMeta(name);
ensureDirMeta(mapleDir, true);
ensureDirMeta(path.join(mapleDir, 'fonts'), true);

const color = (hex, alpha = 255) => {
  const h = hex.replace('#', '');
  return {
    __type__: 'cc.Color',
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
    a: alpha,
  };
};
const dim = (key) => {
  const s = manifest.sprites[key];
  if (!s) throw new Error('Missing Maple sprite: ' + key);
  return [s.displayWidth, s.displayHeight];
};
const spriteUuid = (key) => {
  const s = manifest.sprites[key];
  if (!s) throw new Error('Missing Maple sprite: ' + key);
  return s.spriteFrame;
};

function makePrefab(rootSpec, assetName) {
  const arr = [
    {
      __type__: 'cc.Prefab',
      _name: assetName,
      _objFlags: 0,
      _native: '',
      data: { __id__: 1 },
      optimizationPolicy: 0,
      asyncLoadAssets: false,
      persistent: false,
    },
  ];
  const prefabInfo = (nodeIdx) => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.PrefabInfo', root: { __id__: 1 }, asset: { __id__: 0 }, fileId: fileId() });
    return { __id__: idx };
  };
  const compInfo = () => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.CompPrefabInfo', fileId: fileId() });
    return { __id__: idx };
  };
  const addComp = (nodeIdx, comp, withPrefab = true) => {
    const c = { ...comp, node: { __id__: nodeIdx }, _enabled: true, __prefab: compInfo(), _id: '' };
    const idx = arr.length;
    arr.push(c);
    arr[nodeIdx]._components.push({ __id__: idx });
    return idx;
  };
  const addUI = (nodeIdx, spec) => {
    const anchor = spec.anchor || [0.5, 0.5];
    const idx = arr.length;
    arr.push({
      __type__: 'cc.UITransform',
      _name: '',
      _objFlags: 0,
      _priority: 0,
      _contentSize: { __type__: 'cc.Size', width: spec.w, height: spec.h },
      _anchorPoint: { __type__: 'cc.Vec2', x: anchor[0], y: anchor[1] },
    });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addSprite = (nodeIdx, key, spec) => {
    const s = manifest.sprites[key];
    if (!s) throw new Error('Missing Maple sprite: ' + key);
    const c = {
      _name: '',
      _objFlags: 0,
      _srcBlendFactor: 2,
      _dstBlendFactor: 4,
      _color: color(spec.color || '#ffffff', spec.alpha == null ? 255 : spec.alpha),
      _sharedMaterial: null,
      _spriteFrame: { __uuid__: s.spriteFrame },
      _type: spec.fill ? 3 : 0,
      _fillType: 0,
      _sizeMode: 0,
      _fillCenter: { __type__: 'cc.Vec2', x: 0, y: 0 },
      _fillStart: 0,
      _fillRange: spec.fillRange == null ? 0 : spec.fillRange,
      _isTrimmedMode: true,
      _useGrayscale: false,
      _atlas: null,
    };
    const idx = arr.length;
    arr.push({ __type__: 'cc.Sprite', ...c });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addLabel = (nodeIdx, spec) => {
    const ld = spec.label;
    const c = {
      __type__: 'cc.Label',
      _name: '',
      _objFlags: 0,
      _visFlags: 0,
      _customMaterial: null,
      _srcBlendFactor: 2,
      _dstBlendFactor: 4,
      _color: color(ld.color || '#ffffff'),
      _useOriginalSize: false,
      _string: ld.text || '文本',
      _horizontalAlign: 1,
      _verticalAlign: 1,
      _actualFontSize: ld.fontSize,
      _fontSize: ld.fontSize,
      _fontFamily: SYS_FONT ? 'MimiRoundedSubset' : 'Arial',
      _lineHeight: ld.lineHeight || Math.round(ld.fontSize * 1.25),
      _overflow: 1,
      _enableWrapText: !!ld.wrap,
      _font: SYS_FONT ? null : { __uuid__: FONT_UUID },
      _isSystemFontUsed: SYS_FONT,
      _spacingX: 0,
      _isItalic: false,
      _isBold: false,
      _isUnderline: false,
      _underlineHeight: 2,
      _cacheMode: 0,
      _enableOutline: !!ld.outlineWidth,
      _outlineColor: color(ld.outline || '#000000'),
      _outlineWidth: ld.outlineWidth || 0,
      _enableShadow: !!ld.shadow,
      _shadowColor: color(ld.shadow?.color || '#000000', ld.shadow?.alpha == null ? 255 : ld.shadow.alpha),
      _shadowOffset: { __type__: 'cc.Vec2', x: ld.shadow?.x || 0, y: ld.shadow?.y || 0 },
      _shadowBlur: ld.shadow?.blur || 0,
    };
    const idx = arr.length;
    arr.push(c);
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addButton = (nodeIdx) => {
    const idx = arr.length;
    arr.push({
      __type__: 'cc.Button',
      _name: '',
      _objFlags: 0,
      _visFlags: 0,
      _customMaterial: null,
      _srcBlendFactor: 2,
      _dstBlendFactor: 4,
      clickEvents: [],
      _interactable: true,
      _transition: 0,
      _normalColor: { __type__: 'cc.Color', r: 255, g: 255, b: 255, a: 255 },
      _hoverColor: { __type__: 'cc.Color', r: 255, g: 255, b: 255, a: 255 },
      _pressedColor: { __type__: 'cc.Color', r: 255, g: 255, b: 255, a: 255 },
      _disabledColor: { __type__: 'cc.Color', r: 124, g: 124, b: 124, a: 255 },
      _duration: 0.1,
      _zoomScale: 1.2,
      _target: { __id__: nodeIdx },
    });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addBlock = (nodeIdx) => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.BlockInputEvents', _name: '', _objFlags: 0 });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addOpacity = (nodeIdx, opacity = 255) => {
    const idx = arr.length;
    arr.push({ __type__: 'cc.UIOpacity', _name: '', _objFlags: 0, _opacity: opacity });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  const addScript = (nodeIdx, scriptName) => {
    const idx = arr.length;
    arr.push({
      __type__: compressUuid(scriptUuids[scriptName]),
      _name: '',
      _objFlags: 0,
    });
    arr[idx].node = { __id__: nodeIdx };
    arr[idx]._enabled = true;
    arr[idx].__prefab = compInfo();
    arr[idx]._id = '';
    arr[nodeIdx]._components.push({ __id__: idx });
  };
  let nodeCounter = 0;
  const buildNode = (spec, parentIdx, parentX, parentY) => {
    const idx = arr.length;
    nodeCounter++;
    const node = {
      __type__: 'cc.Node',
      _name: spec.name,
      _objFlags: 0,
      _parent: parentIdx == null ? null : { __id__: parentIdx },
      _children: [],
      _active: spec.active !== false,
      _components: [],
      _prefab: null,
      _lpos: { __type__: 'cc.Vec3', x: spec.x - parentX, y: parentY - spec.y, z: 0 },
      _lrot: { __type__: 'cc.Quat', x: 0, y: 0, z: 0, w: 1 },
      _lscale: { __type__: 'cc.Vec3', x: 1, y: 1, z: 1 },
      _mobility: 0,
      _layer: LAYER,
      _euler: { __type__: 'cc.Vec3', x: 0, y: 0, z: 0 },
      _id: '',
    };
    const angle = spec.angle || 0;
    if (angle) {
      const rad = (angle * Math.PI) / 180;
      node._lrot = { __type__: 'cc.Quat', x: 0, y: 0, z: Math.sin(rad / 2), w: Math.cos(rad / 2) };
      node._euler = { __type__: 'cc.Vec3', x: 0, y: 0, z: angle };
    }
    if (spec.scaleX != null || spec.scaleY != null) {
      node._lscale = { __type__: 'cc.Vec3', x: spec.scaleX ?? 1, y: spec.scaleY ?? 1, z: 1 };
    }
    arr.push(node);
    node._prefab = prefabInfo(idx);
    addUI(idx, spec);
    if (spec.kind === 'label') addLabel(idx, spec);
    else if (spec.kind === 'sprite') addSprite(idx, spec.sprite, spec);
    if (spec.sprite && spec.kind !== 'sprite') addSprite(idx, spec.sprite, spec);
    if (spec.button) addButton(idx);
    if (spec.block) addBlock(idx);
    if (spec.opacity) addOpacity(idx, spec.opacity);
    if (spec.script) addScript(idx, spec.script);
    for (const child of spec.children || []) {
      const childIdx = buildNode(child, idx, spec.x, spec.y);
      node._children.push({ __id__: childIdx });
    }
    return idx;
  };
  buildNode(rootSpec, null, 0, 0);
  arr[1]._parent = null;
  // Root PrefabInfo node reference must point at the root node (1).
  return arr;
}

// ---------------------------------------------------------------- node helpers
const group = (name, children, extra = {}) => ({
  name,
  x: 0,
  y: 0,
  w: 390,
  h: 844,
  anchor: [0, 1],
  children,
  ...extra,
});
const label = (name, x, y, w, h, text, fontSize, colorHex, extra = {}) => ({
  name,
  x,
  y,
  w,
  h,
  kind: 'label',
  label: { text, fontSize, color: colorHex, outlineWidth: 0, ...extra },
});
const sprite = (name, key, x, y, w, h, extra = {}) => {
  if (w == null || h == null) {
    const [dw, dh] = dim(key);
    w = w == null ? dw : w;
    h = h == null ? dh : h;
  }
  return { name, x, y, w, h, kind: 'sprite', sprite: key, ...extra };
};
const button = (name, x, y, w, h, extra = {}) => ({
  name,
  x,
  y,
  w,
  h,
  button: true,
  ...extra,
});
// Hit-only buttons have no renderer: Cocos multiplies a Sprite's color alpha
// into nested renderers, so an alpha-0 fill would hide its icon and label
// children. UITransform + Button alone is hit-testable.
const hitFill = (name, x, y, w, h) => ({ name, x, y, w, h, button: true });

// ------------------------------------------------------------------ HomeView
const starPositions = [
  [40, 148, 12], [59, 137, 8], [335, 126, 8], [304, 177, 9], [182, 349, 10], [352, 350, 10],
  [33, 562, 11], [45, 581, 6], [338, 614, 13], [356, 597, 7], [47, 633, 12], [176, 254, 7], [89, 205, 9],
];
const decorStars = starPositions.map(([x, y, w], i) => {
  const h = (w * dim('star')[1]) / dim('star')[0];
  return sprite('Star' + String(i + 1).padStart(2, '0'), 'star', x + w / 2, y + h / 2, w, h);
});
// 1.0 home keeps only the real level map, centered under the cats. The baked
// book/cape/shop icons and resource/gift art remain in assets/art/maple for
// 1.1, where new entries must bind real save data rather than sample values.
const navSpecs = [
  ['NavMap', 'map', '关卡', 195, 744.3, 5, -5],
].map(([name, icon, text, cx, iconY, angleCocos]) => {
  const [dw, dh] = dim(icon);
  const boxY = 754;
  const n = button(name, cx, boxY, 83, 90, {
    children: [
      sprite('Icon_' + icon, icon, cx, iconY, dw, dh, { angle: angleCocos }),
      label('Label_' + icon, cx, 789, 80, 28, text, 18, '#fff8d3', {
        outline: '#5c3016', outlineWidth: 2.8, shadow: { color: '#562919', x: 0, y: -1, blur: 2 },
      }),
    ],
  });
  return n;
});
const selectorLevelButtons = [];
for (let i = 0; i < 20; i++) {
  const col = i % 5, row = Math.floor(i / 5);
  const x = 45 + col * 62 + 26, y = 170 + row * 64 + 24;
  selectorLevelButtons.push(
    button('Level' + String(i + 1).padStart(2, '0'), x, y, 52, 48, {
      kind: 'sprite',
      sprite: 'btn_round',
      children: [
        label('Num', x, y + 1, 46, 36, String(i + 1), 21, '#fffbe4'),
        sprite('Lock', 'lock', x + 16, y - 13, 14, 16),
      ],
    })
  );
}
const homeSpec = {
  name: 'HomeView',
  x: 0,
  y: 0,
  w: 390,
  h: 844,
  anchor: [0, 1],
  script: 'MapleHomeView',
  children: [
    sprite('Backdrop', 'home_bg', 195, 422, 390, 844),
    group('Decor', [
      ...decorStars,
      sprite('MushLeft', 'mush', 37, 645.4, 126, 60.86),
      sprite('MushRight', 'mush', 374, 657.8, 82, 39.6, { scaleX: -1 }),
    ]),
    group('Cats', [
      sprite('CatShadowLeft', 'cat_shadow', 94, 529, 159, 32),
      sprite('CatShadowRight', 'cat_shadow', 287, 539, 176, 32),
      button('CowCat', 94, 531, 153, 176.18, {
        kind: 'sprite',
        sprite: 'cat_cow',
        anchor: [0.5, 0],
      }),
      button('RagdollCat', 287, 541, 169, 181.55, {
        kind: 'sprite',
        sprite: 'cat_ragdoll',
        anchor: [0.5, 0],
        scaleX: -1,
      }),
    ]),
    sprite('Bubble', 'bubble', 173, 334, 48, 37.94, { angle: 10 }),
    button('PlayButton', 195, 618, 264, 118, {
      angle: 2,
      children: [
        sprite('Wood', 'wood', 195, 616.35, 276, 126.74),
        label('LevelLabel', 157.9, 614.7, 150, 30, '第 1 关', 17, '#6f2f0f', { outline: '#6f2f0f', outlineWidth: 0.8 }),
        label('StartLabel', 230.8, 612.9, 150, 40, '出发', 28, '#6f2f0f', {
          outline: '#6f2f0f', outlineWidth: 1.4, shadow: { color: '#ffefae', x: 0, y: -2, blur: 0 },
        }),
      ],
    }),
    group('Nav', navSpecs),
    group('TopBar', [
      // 1.0 top row: settings only. The sample resource row and gift entry are
      // removed here; their baked icons stay in the art bundle for 1.1.
      button('SettingsButton', 358.5, 80.5, 50, 50, { children: [sprite('Gear', 'gear', 358.5, 80.5, ...dim('gear'))] }),
    ]),
    group('Selector', [
      button('SelectorDim', 195, 422, 390, 844, { kind: 'sprite', sprite: 'white', color: '#000000', alpha: 158 }),
      sprite('SelectorPanel', 'panel', 195, 364, 346, 568, { block: true }),
      label('SelectorTitle', 195, 137, 240, 40, '关卡选择', 26, '#6d3a1d'),
      label('SelectorProgress', 195, 164, 180, 24, '1 / 20', 13, '#9a6a3d'),
      ...selectorLevelButtons,
      button('SelectorClose', 195, 580, 120, 44, {
        kind: 'sprite',
        sprite: 'btn_pill',
        color: '#a75a32',
        children: [label('CloseLabel', 195, 580, 100, 30, '返回', 20, '#fff8df')],
      }),
    ], { active: false }),
    {
      name: 'Toast',
      x: 0,
      y: 0,
      w: 390,
      h: 844,
      anchor: [0, 1],
      active: false,
      opacity: 255,
      children: [
        sprite('ToastBg', 'toast_bg', 195, 221, 364, 40),
        label('ToastLabel', 195, 221.5, 350, 34, '', 15, '#fff6da'),
      ],
    },
  ],
};

// ---------------------------------------------------------------- BattleHUD
const itemPlaceholder = (name, key) => sprite(name, key, 195, 287, ...dim(key));
const branchPlaceholders = (prefix, kind) => {
  // row 0 defaults use the single-row geometry; row 1 is hidden until a dense
  // target (17/19) needs two rows. The component updates exact sizes at runtime.
  const res = [];
  const w = kind === 'ice' ? 404 : 392;
  const h = kind === 'ice' ? 53 : 62;
  const edge = 0.17;
  const endW = w * edge * 0.92;
  const midW = w - endW * 2;
  for (let r = 0; r < 2; r++) {
    const keyPrefix = kind === 'ice' ? 'frost' : 'maple';
    res.push(
      sprite(prefix + 'Branch' + r + 'Left', keyPrefix + '_left', 195 - w / 2 + endW / 2, 249 + 43, endW, h * 0.965, { active: r === 0 }),
      sprite(prefix + 'Branch' + r + 'Mid', keyPrefix + '_mid', 195, 249 + 43, midW, h, { active: r === 0 }),
      sprite(prefix + 'Branch' + r + 'Right', keyPrefix + '_right', 195 + w / 2 - endW / 2, 249 + 43, endW, h * 0.965, { active: r === 0 })
    );
  }
  return res;
};
const boxItems = Array.from({ length: 18 }, (_, i) => itemPlaceholder('BoxItem' + String(i + 1).padStart(2, '0'), 'box_goal'));
const iceItems = Array.from({ length: 18 }, (_, i) => itemPlaceholder('IceItem' + String(i + 1).padStart(2, '0'), 'ice_goal'));

const riverH = 51,
  riverW = 394,
  riverEdge = 0.192,
  riverEndW = riverW * riverEdge * 0.92,
  riverMidW = riverW - riverEndW * 2;
const fishPlaceholders = [];
for (let i = 0; i < 4; i++) {
  const x = [117, 195, 273, 351][i];
  const y = 249 + 40 + (i % 2 ? 2 : -1);
  fishPlaceholders.push(
    sprite('Fish' + i, 'fish_blue', x, y, 47, (47 * 52) / 62, {
      active: i < 3,
      children: [sprite('Wave' + i, 'wave', x, y + 12, 43, 10)],
    })
  );
}
const damageBranchW = 397,
  damageBranchH = 50,
  damageEndW = damageBranchW * 0.17 * 0.92,
  damageMidW = damageBranchW - damageEndW * 2;
const bonusFishSpecs = [0, 1, 2, 3].map((i) =>
  sprite('BonusFish' + i, 'fish_blue', 178 + i * 32, 269, 26, (26 * 52) / 62, {
    children: [],
    active: i < 3,
  })
);
const toolSpecs = [0, 1, 2, 3].map((i) => {
  const x = [54.3, 148.1, 241.9, 335.7][i];
  return button('Tool' + i, x, 771.5, 79, 73, {
    children: [
      sprite('ToolShadow' + i, 'tool_shadow', x, 805, ...dim('tool_shadow')),
      sprite('ToolGlow' + i, 'glow', x, 771.5, ...dim('glow'), { active: false }),
      sprite('ToolIcon' + i, 'tool_' + i, x, 771.5, ...dim('tool_' + i)),
      label('Count' + i, x + 34, 747, 42, 34, '3', 21, '#fffce8', { outline: '#70381f', outlineWidth: 3.2 }),
    ],
  });
});
const templateSprites = [
  ['TplBox', 'box_goal', 44, 44], ['TplFlower', 'flower', 44, 44], ['TplIce', 'ice_goal', 44, 44],
  ['TplSprout', 'sprout', 44, 44], ['TplFishBlue', 'fish_blue', 62, 52], ['TplFishGold', 'fish_gold', 62, 52],
  ['TplTool0On', 'tool_0', 75, 75], ['TplTool0Off', 'tool_0_off', 75, 75],
  ['TplTool1On', 'tool_1', 75, 75], ['TplTool1Off', 'tool_1_off', 75, 75],
  ['TplTool2On', 'tool_2', 75, 75], ['TplTool2Off', 'tool_2_off', 75, 75],
  ['TplTool3On', 'tool_3', 75, 75], ['TplTool3Off', 'tool_3_off', 75, 75],
].map(([name, key, w, h], i) => sprite(name, key, 30 + (i % 5) * 60, 60 + Math.floor(i / 5) * 60, w, h));
const battleSpec = {
  name: 'BattleHUD',
  x: 0,
  y: 0,
  w: 390,
  h: 844,
  anchor: [0, 1],
  script: 'MapleBattleHUD',
  children: [
    group('TopBar', [
      button('PauseButton', 31.5, 87, 51, 51, {
        children: [sprite('PauseIcon', 'pause', 31.5, 87, ...dim('pause'))],
      }),
      button('MuteButton', 75.5, 87, 51, 51, {
        children: [
          sprite('MuteIcon', 'mute', 75.5, 87, ...dim('mute')),
          sprite('MuteOffIcon', 'mute_off', 75.5, 87, ...dim('mute_off'), { active: false }),
        ],
      }),
      label('RoundLabel', 195, 90, 190, 36, '第 1 关', 25, '#664021', { outline: '#fff8dc', outlineWidth: 3.4 }),
      sprite('RoundStarL', 'star', 143, 91, 12, 13.7),
      sprite('RoundStarR', 'star', 249, 91, 12, 13.7),
      sprite('Ears', 'ears', 336.5, 100.7, ...dim('ears')),
      label('MovesNum', 328.5, 109.5, 52, 40, '15', 31, '#742e1a', { outline: '#742e1a', outlineWidth: 0.8 }),
      label('MovesStep', 357.5, 111.5, 26, 24, '步', 13, '#6f2e18'),
    ]),
    group('BoxesGroup', [...branchPlaceholders('Box', 'boxes'), ...boxItems], { active: false }),
    group('IceGroup', [...branchPlaceholders('Ice', 'ice'), ...iceItems], { active: false }),
    group('FishGroup', [
      sprite('FishRiverLeft', 'river_left', 195 - riverW / 2 + riverEndW / 2, 295, riverEndW, riverH * 0.965),
      sprite('FishRiverMid', 'river_mid', 195, 295, riverMidW, riverH),
      sprite('FishRiverRight', 'river_right', 195 + riverW / 2 - riverEndW / 2, 295, riverEndW, riverH * 0.965),
      ...fishPlaceholders,
    ], { active: false }),
    group('DamageGroup', [
      sprite('DamageBranchLeft', 'maple_left', 195 - damageBranchW / 2 + damageEndW / 2, 295, damageEndW, damageBranchH * 0.965),
      sprite('DamageBranchMid', 'maple_mid', 195, 295, damageMidW, damageBranchH),
      sprite('DamageBranchRight', 'maple_right', 195 + damageBranchW / 2 - damageEndW / 2, 295, damageEndW, damageBranchH * 0.965),
      sprite('BarBase', 'bar_base', 195, 286.5, 390, 75),
      // Keep the prefab as a simple sprite; MapleBattleHUD switches it to a
      // horizontal FILLED sprite at runtime once all UITransform onLoad callbacks
      // have completed (Cocos otherwise touches a null UITransform in bar-filled).
      sprite('BarFill', 'bar_fill', 195, 286.5, 390, 75),
      sprite('BarRim', 'bar_rim', 195, 286.5, 390, 75),
      sprite('FlameTail', 'flame_tail', 341, 296, 258, 45, { anchor: [1, 0.5], active: false }),
      sprite('Paw', 'paw', 52, 296, ...dim('paw')),
      sprite('Monster', 'monster_goal', 350, 291, ...dim('monster_goal')),
      sprite('FullSparkA', 'star', 358, 276, 14, 16, { active: false }),
      sprite('FullSparkB', 'star', 346, 296, 8, 9, { active: false }),
      label('DamageLabel', 191.5, 266, 200, 26, '伤害  0 / 90', 16, '#713316', { outline: '#fffae1', outlineWidth: 3.2 }),
      group('BonusGroup', [
        ...bonusFishSpecs,
        label('BonusLabel', 291, 267, 98, 24, '集齐 +30', 14, '#935221', { outline: '#fff8e1', outlineWidth: 3 }),
        sprite('BonusCheck', 'check', 326, 267, ...dim('check'), { active: false }),
        sprite('BonusStar', 'star', 210, 269, 14, 16, { active: false }),
      ], { active: false }),
    ], { active: false }),
    button('GoalHit', 0, 249, 390, 75, {
      anchor: [0, 1],
    }),
    group('ToolBar', toolSpecs),
    group('ToastRoot', [
      sprite('ToastBg', 'toast_bg', 195, 221, 364, 46),
      label('ToastLabel', 195, 221, 344, 40, '', 13, '#fff6da', { wrap: true, lineHeight: 17 }),
    ], { active: false, opacity: 255 }),
    group('Templates', templateSprites, { active: false }),
  ],
};

function writePrefab(spec, fileName) {
  const arr = makePrefab(spec, spec.name);
  const file = path.join(mapleDir, fileName + '.prefab');
  fs.writeFileSync(file, JSON.stringify(arr, null, 1) + '\n', 'utf8');
  const uuid = stableUuid('prefab:' + fileName);
  const meta = {
    ver: '1.1.27',
    importer: 'prefab',
    imported: true,
    uuid,
    files: ['.json'],
    subMetas: {},
    userData: { syncNodeName: spec.name },
  };
  fs.writeFileSync(file + '.meta', JSON.stringify(meta, null, 2) + '\n', 'utf8');
  return { arr, uuid, file };
}

const home = writePrefab(homeSpec, 'HomeView');
const battle = writePrefab(battleSpec, 'BattleHUD');
const report = {
  homePrefabUuid: home.uuid,
  battlePrefabUuid: battle.uuid,
  homeNodes: home.arr.filter((n) => n.__type__ === 'cc.Node').length,
  battleNodes: battle.arr.filter((n) => n.__type__ === 'cc.Node').length,
  scriptTypes: Object.fromEntries(Object.entries(scriptUuids).map(([k, v]) => [k, compressUuid(v)])),
};
ensureFile(path.join(root, 'tools', 'maple-ui-prefab.manifest.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Wrote', home.file, 'nodes', report.homeNodes, '|', battle.file, 'nodes', report.battleNodes);
