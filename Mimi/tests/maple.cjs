// Shared 枫林小径 UI model and editable prefab checks. The component scripts
// consume this model, and the generated prefabs must keep the same five goal
// layouts, button targets, font and sprite references as the live session.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildSync } = require('esbuild');

const mod = { exports: {} };
new Function(
  'module',
  'exports',
  buildSync({
    stdin: {
      contents: ['MapleUI', 'MapleLayout', 'Levels', 'LevelHints']
        .map((name) => 'export * from "./assets/scripts/' + name + '"')
        .join(';'),
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
  }).outputFiles[0].text
)(mod, mod.exports);
const {
  MAPLE_HOME_HITS,
  MAPLE_TOOL_X,
  HOME_TEXT,
  mapleBattleHudVisible,
  mapleDamageGeometry,
  mapleFishGeometry,
  mapleGardenGeometry,
  mapleGoalHint,
  mapleGoalStatus,
  mapleToolHint,
} = mod.exports;
const { levels } = mod.exports;
const { levelTips, goalNames } = mod.exports;

const statusFor = (index, hp = null, caught = 0, bonus = 0) => {
  const level = levels[index];
  const run = { level, index, fishCount: caught, bonus };
  const state = { hp: hp == null ? (level.goal === 'damage' ? level.damage : level[level.goal].length) : hp, max: level.goal === 'damage' ? level.damage : level[level.goal].length };
  return { status: mapleGoalStatus(level, run, state), run };
};

test('20 campaign levels map to five goal profiles and the approved bonus values', () => {
  assert.equal(levels.length, 20);
  assert.deepEqual(new Set(levels.map((l) => l.goal)), new Set(['boxes', 'ice', 'fish', 'damage']));
  const bonusLevels = levels
    .map((l, i) => ({ i: i + 1, goal: l.goal, damage: l.damage, bonus: l.bonus || 0, fish: l.fish.length }))
    .filter((l) => l.bonus > 0);
  assert.deepEqual(
    bonusLevels.map((l) => [l.i, l.damage, l.bonus, l.fish]),
    [
      [5, 140, 30, 3],
      [9, 130, 25, 3],
      [18, 170, 40, 3],
      [20, 200, 40, 3],
    ]
  );
  // Boxes and ice over nine targets are split into two balanced rows.
  for (const [index, count, goal] of [[16, 18, 'ice'], [18, 18, 'boxes']]) {
    const { status } = statusFor(index);
    assert.equal(levels[index].goal, goal);
    assert.equal(status.total, count);
    const geo = mapleGardenGeometry(status);
    assert.equal(geo.rows.length, 2);
    assert.equal(geo.per, 9);
    assert.equal(geo.items.length, 18);
    assert(geo.items[0].y < geo.items[9].y, 'dense rows split the items');
    assert.equal(geo.items.filter((i) => i.x > 195).length, 8);
  }
});

test('goal-strip rows and item states follow settled session values', () => {
  // Level 1: seven boxes, and after three box drops three flowers + four boxes.
  let { status } = statusFor(0);
  assert.equal(status.total, 7);
  assert.equal(status.done, 0);
  assert.equal(status.dense, false);
  assert.equal(mapleGardenGeometry(status).items.length, 7);
  status = statusFor(0, 4).status;
  assert.equal(status.done, 3);
  const geo = mapleGardenGeometry(status);
  assert.equal(geo.items.filter((i) => i.done).length, 3);
  assert.equal(geo.icy, false);
  assert.equal(geo.branchType, 'maple');
  // Level 2: nine ice blocks on the frost branch.
  ({ status } = statusFor(1));
  assert.equal(status.total, 9);
  assert.equal(mapleGardenGeometry(status).icy, true);
  assert.equal(mapleGardenGeometry(status).branchType, 'frost');
  // Fish-only levels keep the shallow stream and use the caught count.
  for (const [index, count] of [[2, 3], [9, 4], [15, 4]]) {
    ({ status } = statusFor(index, null, count));
    assert.equal(status.fishOnly, true);
    assert.equal(status.fishTotal, count);
    assert.equal(mapleFishGeometry(status).length, count);
    assert(mapleFishGeometry(status).every((slot) => slot.active));
  }
  // A settled fish drop must not pre-spend progress before Session counts it.
  ({ status } = statusFor(2, 2, 0));
  assert.equal(status.done, 1);
  assert.equal(status.caught, 0);
  assert.equal(mapleFishGeometry(status).filter((slot) => slot.active).length, 0);
});

test('damage bar keeps zero, partial, full and both level-5 endings', () => {
  const zero = mapleDamageGeometry(statusFor(3, null).status);
  assert.equal(zero.ratio, 0);
  assert.equal(zero.showPaw, true);
  assert.equal(zero.showMonster, true);
  assert.equal(zero.showSpark, false);
  assert.equal(zero.title.text, '伤害  0 / 90');

  const partial = mapleDamageGeometry(statusFor(3, 46).status);
  assert.equal(partial.ratio, 44 / 90);
  assert(partial.showPaw === false);
  assert.equal(partial.flameX, 42 + (341 - 42) * (44 / 90));

  const full = mapleDamageGeometry(statusFor(3, 0).status);
  assert.equal(full.ratio, 1);
  assert.equal(full.showMonster, false);
  assert.equal(full.showSpark, true);

  // Mixed level 5: the optional fish bonus owns the bonus strip until all
  // three fish are caught. A direct win hides it and centers the damage text.
  const mixed = statusFor(4, 140 - 60, 2).status;
  assert.equal(mixed.fishTotal, 3);
  assert.equal(mixed.bonus, 30);
  assert.equal(mixed.bonusActive, false);
  let damage = mapleDamageGeometry(mixed);
  assert.equal(damage.showBonus, true);
  assert.equal(damage.title.x, 90);
  assert.equal(damage.bonusText, '集齐 +30');
  assert.equal(mapleFishGeometry(mixed).filter((s) => s.active).length, 2);

  const got = statusFor(4, 70, 3).status;
  assert.equal(got.bonusActive, true);
  damage = mapleDamageGeometry(got);
  assert.equal(damage.bonusText, '已加 30');
  assert.equal(damage.bonusGot, true);
  assert.equal(damage.showBonus, true);

  const direct = statusFor(4, 0, 0).status;
  assert.equal(direct.direct, true);
  assert.equal(direct.bonusActive, false);
  assert.equal(direct.complete, true);
  damage = mapleDamageGeometry(direct);
  assert.equal(damage.showBonus, false);
  assert.equal(damage.showMonster, false);
  assert.equal(damage.title.x, 195);
  assert.deepEqual(mapleFishGeometry(direct), []);
});

test('goal hints and real tool centres stay in the approved page', () => {
  for (const index of [0, 1, 2, 3, 4]) {
    const { run, status } = statusFor(index, null, 0);
    const hint = mapleGoalHint(index, run, { hp: status.total, max: status.total });
    assert(hint.startsWith(goalNames[levels[index].goal] + ' 0/'));
    assert(hint.includes(levelTips[index] || levelTips[0]));
    if (levels[index].goal === 'damage' && levels[index].bonus) assert(!hint.includes('集齐鱼干追加'));
  }
  assert.deepEqual([...MAPLE_TOOL_X], [54.3, 148.1, 241.9, 335.7]);
  assert.equal(mapleToolHint(-1, { tool: -1, stock: [1, 1, 1, 1] }), '');
  assert.equal(mapleToolHint(1, { tool: 0, stock: [1, 1, 1, 1] }), '再点一次取消');
  assert.equal(mapleToolHint(2, { tool: 0, stock: [1, 1, 0, 1] }), '道具已用完');
  // Home hit rectangles cover the 390x844 page and keep to the capsule-safe
  // top row while the background alone bleeds.
  assert(MAPLE_HOME_HITS.start[1] > 500);
  assert.equal(MAPLE_HOME_HITS.nav.length, 1);
  assert.deepEqual([...MAPLE_HOME_HITS.nav[0]], [153.5, 709, 83, 90]);
  assert.equal(MAPLE_HOME_HITS.nav[0][0] + MAPLE_HOME_HITS.nav[0][2] / 2, 195);
  assert(MAPLE_HOME_HITS.nav.every(([x, y, w, h]) => x >= 0 && y >= 700 && x + w <= 390 && y + h <= 844));
  for (const key of ['energy', 'coin', 'crystal', 'gift']) assert.equal(key in MAPLE_HOME_HITS, false);
  // 1.0 keeps only the real start/map copy; placeholder values are gone.
  assert.deepEqual(Object.keys(HOME_TEXT).sort(), ['nav', 'start']);
  assert.deepEqual([...HOME_TEXT.nav], ['关卡']);
  assert.equal(HOME_TEXT.start, '出发');
});

test('native battle HUD yields to the full-screen 10+ ultimate', () => {
  assert.equal(mapleBattleHudVisible({}), true);
  assert.equal(
    mapleBattleHudVisible({ paused: false, won: false, over: '', showing: false, ultimate: false }),
    true
  );
  assert.equal(mapleBattleHudVisible({ ultimate: true }), false);
  assert.equal(mapleBattleHudVisible({ showing: true }), false);
  assert.equal(mapleBattleHudVisible({ paused: true }), false);
  assert.equal(mapleBattleHudVisible({ won: true }), false);
  assert.equal(mapleBattleHudVisible({ over: 'lost' }), false);
});

const prefabDir = path.join('assets', 'art', 'maple');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const prefabFiles = ['HomeView.prefab', 'BattleHUD.prefab'];
const readPrefab = (file) => readJson(path.join(prefabDir, file));
const resolveRef = (p, ref) => p[ref && ref.__id__];
const REMOVED_HOME_NODES = [
  'EnergyHit', 'EnergyIcon', 'EnergyText',
  'CoinHit', 'CoinIcon', 'CoinText',
  'CrystalHit', 'CrystalIcon', 'CrystalText',
  'GiftButton', 'Gift',
  'NavCats', 'NavWardrobe', 'NavShop',
  'Icon_book', 'Label_book', 'Icon_cape', 'Label_cape', 'Icon_shop', 'Label_shop',
];
const REMOVED_HOME_STRINGS = [
  '18/30', '2,680', '120',
  '体力为展示样例，正式系统暂未接入',
  '猫爪币为展示样例，商店暂未开放',
  '水晶鱼为展示样例，衣橱暂未开放',
  '礼盒奖励暂未开放',
  '猫咪养成暂未开放',
  '衣橱暂未开放',
  '商店暂未开放',
];

test('1.0 HomeView removes placeholder entries and keeps the level map centered', () => {
  const prefab = readPrefab('HomeView.prefab');
  const nodes = prefab.filter((c) => c && c.__type__ === 'cc.Node');
  const names = nodes.map((node) => node._name);
  for (const name of REMOVED_HOME_NODES) assert(!names.includes(name), 'HomeView still contains ' + name);
  for (const name of ['PlayButton', 'NavMap', 'SettingsButton', 'CowCat', 'RagdollCat', 'Selector', 'SelectorPanel', 'SelectorClose']) {
    assert(names.includes(name), 'HomeView missing ' + name);
  }
  const nav = nodes.find((node) => node._name === 'NavMap');
  assert.equal(nav._lpos.x, 195, 'NavMap is centered under the cats');
  assert.equal(nav._lpos.y, -754);
  const navUI = (nav._components || [])
    .map((ref) => resolveRef(prefab, ref))
    .find((component) => component && component.__type__ === 'cc.UITransform');
  assert(navUI, 'NavMap has a hit UITransform');
  assert.deepEqual([navUI._contentSize.width, navUI._contentSize.height], [83, 90]);
  const childNames = (node) => (node._children || []).map((ref) => resolveRef(prefab, ref)._name);
  assert.deepEqual(childNames(nodes.find((node) => node._name === 'TopBar')), ['SettingsButton']);
  assert.deepEqual(childNames(nodes.find((node) => node._name === 'Nav')), ['NavMap']);
  const labels = prefab.filter((c) => c && c.__type__ === 'cc.Label').map((c) => c._string);
  for (const text of REMOVED_HOME_STRINGS) assert(!labels.includes(text), 'HomeView label still shows ' + text);
  assert(labels.includes('关卡'));
  assert(labels.includes('出发'));
  const allowedLabels = new Set([
    '第 1 关', '出发', '关卡', '关卡选择', '1 / 20', '返回', '文本',
    ...Array.from({ length: 20 }, (_, i) => String(i + 1)),
  ]);
  for (const label of labels) assert(allowedLabels.has(label), 'unexpected HomeView label: ' + label);
  const source = fs.readFileSync(path.join(prefabDir, 'HomeView.prefab'), 'utf8');
  for (const text of REMOVED_HOME_STRINGS.filter((item) => item !== '120')) {
    assert(!source.includes(text), 'HomeView prefab still contains ' + text);
  }
});

test('1.0 home scripts expose no placeholder actions, hints or sample values', () => {
  const home = fs.readFileSync(path.join('assets', 'scripts', 'Home.ts'), 'utf8');
  const nativeHome = fs.readFileSync(path.join('assets', 'scripts', 'MapleHomeView.ts'), 'utf8');
  const shared = fs.readFileSync(path.join('assets', 'scripts', 'MapleUI.ts'), 'utf8');
  const textOnly = REMOVED_HOME_STRINGS.filter((item) => item !== '120');
  for (const source of [home, nativeHome, shared]) {
    for (const text of textOnly) assert(!source.includes(text), 'source still contains ' + text);
  }
  for (const action of ['energy', 'coin', 'crystal', 'gift', 'cats', 'wardrobe', 'shop']) {
    assert(!home.includes("case '" + action + "'"), 'Canvas home still handles ' + action);
  }
  for (const name of ['GiftButton', 'EnergyHit', 'CoinHit', 'CrystalHit', 'NavCats', 'NavWardrobe', 'NavShop']) {
    assert(!nativeHome.includes(name), 'MapleHomeView still binds ' + name);
  }
});

test('editable prefabs reference the project font and bundled art', () => {
  const fontUuid = readJson(path.join(prefabDir, 'fonts', 'mimi-rounded-subset.ttf.meta')).uuid;
  const artMetas = new Map(
    fs
      .readdirSync(prefabDir)
      .filter((name) => name.endsWith('.png.meta'))
      .map((name) => {
        const meta = readJson(path.join(prefabDir, name));
        return [meta.uuid, name];
      })
  );
  for (const file of prefabFiles) {
    const prefab = readPrefab(file);
    const labels = prefab.filter((c) => c && c.__type__ === 'cc.Label');
    assert(labels.length > 8, file + ' labels');
    for (const label of labels) assert.equal(label._font && label._font.__uuid__, fontUuid, file + ' font: ' + label._string);
    const sprites = prefab.filter((c) => c && c.__type__ === 'cc.Sprite');
    assert(sprites.length > 60, file + ' sprites');
    for (const sprite of sprites) {
      if (!sprite._spriteFrame) continue;
      const base = String(sprite._spriteFrame.__uuid__).split('@')[0];
      assert(artMetas.has(base), file + ' sprite frame ' + base + ' in ' + (sprite._name || 'unnamed'));
    }
    const script = prefab.find((c) => c && c.__type__ && !String(c.__type__).startsWith('cc.'));
    assert(script, file + ' has a component script');
  }
});

test('native buttons keep their visual children and use real component targets', () => {
  for (const file of prefabFiles) {
    const prefab = readPrefab(file);
    for (const node of prefab.filter((c) => c && c.__type__ === 'cc.Node')) {
      const comps = (node._components || []).map((ref) => resolveRef(prefab, ref));
      const sprite = comps.find((c) => c && c.__type__ === 'cc.Sprite');
      const children = (node._children || []).map((ref) => resolveRef(prefab, ref));
      if (!sprite || !children.length) continue;
      // A Sprite color alpha multiplies into nested renderers on 3.8.8: an
      // invisible fill would hide icons/labels. Hit-only buttons have no Sprite.
      assert(!(sprite._color && sprite._color.a === 0), file + ': alpha-0 parent ' + node._name + ' hides its children');
    }
    const buttons = prefab.filter(
      (c) => c && c.__type__ === 'cc.Button' && c._target && c._target.__id__ != null
    );
    assert(buttons.length > 0, file + ' buttons');
    for (const button of buttons) {
      const target = resolveRef(prefab, button._target);
      assert(target && target.__type__ === 'cc.Node', file + ' button target');
    }
    for (const name of file === 'HomeView.prefab'
      ? ['PlayButton', 'NavMap', 'SettingsButton', 'CowCat', 'RagdollCat']
      : ['PauseButton', 'MuteButton', 'GoalHit', 'Tool0', 'Tool1', 'Tool2', 'Tool3']) {
      assert(prefab.some((c) => c && c.__type__ === 'cc.Node' && c._name === name), file + ' missing ' + name);
    }
  }
});
