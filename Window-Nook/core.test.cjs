'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { CAPACITY, LEVELS, TARGET, TYPES, createCampaign, createGame, createRun, encodeSave, decodeSave, getBlocker, pick, undoTray } = require('./core.js');

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const savedCampaign = createCampaign(seededRandom(81));

function availableItems(state) {
  return LEVELS[state.levelIndex].drawOrder.filter(item => !state.collected.has(item.id) && !getBlocker(state, item));
}

function finishRun(levelIndex) {
  for (let seed = 0; seed < 24; seed += 1) {
    const roll = seededRandom(seed * 913 + 1);
    let state = createRun(levelIndex, seed);
    while (state.status === 'playing') {
      const available = availableItems(state);
      const matching = available.filter(item => state.orders.some(order => order?.type === item.type));
      const choices = matching.length ? matching : available;
      assert(choices.length > 0);
      state = pick(state, choices[Math.floor(roll() * choices.length)].id).state;
    }
    if (state.status === 'won') return state;
  }
  throw new Error(`No winning run for stage ${levelIndex + 1}`);
}

function validateIssuance(before, move) {
  const active = move.state.orders.filter(Boolean).map(order => order.type);
  assert.equal(active.length, new Set(active).size);

  let lastIssued = before.lastIssued;
  const lastInSlot = before.lastInSlot.slice();
  for (const { type, slot } of move.issued) {
    assert.notEqual(type, lastIssued);
    assert.notEqual(type, lastInSlot[slot]);
    lastIssued = type;
    lastInSlot[slot] = type;
  }
  assert.equal(move.state.lastIssued, lastIssued);
  assert.deepEqual(move.state.lastInSlot, lastInSlot);
}

test('each seed can finish the order schedule in either box without repeating a category', () => {
  for (const [index, level] of LEVELS.entries()) {
    const sequences = new Set();
    const visited = new Set();
    function completeOrders(state, history) {
      const active = state.orders.filter(Boolean);
      if (!active.length) {
        assert.equal(state.status, 'won');
        assert.equal(state.queue.length, 0);
        for (const type of level.types) {
          const expected = Array.from({ length: level.orderTotals[type] }, (_, batch) => [batch + 1, TARGET]);
          assert.deepEqual(state.completed.filter(order => order.type === type).map(order => [order.batch, order.count]), expected);
        }
        sequences.add(history.join(','));
        return;
      }

      const key = JSON.stringify([state.orders, state.lastInSlot, state.lastIssued, state.queue]);
      if (visited.has(key)) return;
      visited.add(key);

      // Isolate completion order from the board so both boxes are tested at every decision.
      for (const order of active) {
        const item = level.drawOrder.find(item => item.type === order.type);
        const before = {
          ...state,
          collected: new Set(Object.keys(level.items).filter(id => id !== item.id)),
          orders: state.orders.map(card => card === order ? { ...order, count: TARGET - 1 } : card),
          remaining: 1,
        };
        const move = pick(before, item.id);
        assert.equal(move.completedOrder.type, order.type);
        validateIssuance(before, move);
        completeOrders(move.state, history.concat(move.issued.map(card => card.type)));
      }
    }

    for (let seed = 1; seed <= 24; seed += 1) {
      const state = createGame(index, seededRandom(seed * 773));
      completeOrders(state, state.orders.map(order => order.type));
    }
    assert(sequences.size > 1, `${level.title} should offer more than one order sequence`);
  }
});

test('each room has 80- and 120-item boards with complete five-piece orders', () => {
  assert.equal(LEVELS.length, 20);
  const rooms = ['kitchen', 'bedroom', 'cat-nook', 'journal', 'vanity', 'greenhouse', 'dessert', 'luggage', 'beads', 'picnic'];
  for (const room of rooms) {
    assert.deepEqual(LEVELS.filter(level => level.id === room).map(level => level.difficultyIndex), [0, 1]);
  }
  for (const level of LEVELS) {
    const count = level.difficultyIndex ? 120 : 80;
    assert.equal(level.drawOrder.length, count);
    assert.equal(level.itemCount, count);
    assert.equal(Object.keys(level.items).length, count);
    assert.equal(level.types.length, level.difficultyIndex ? 4 : 3);
    for (const type of level.types) {
      assert.equal(level.drawOrder.filter(item => item.type === type).length, level.orderTotals[type] * TARGET);
    }
  }
});

test('each of the forty categories has twenty appearances and mixes three sizes when active', () => {
  assert.equal(Object.keys(TYPES).length, 40);
  for (const [type, { styles }] of Object.entries(TYPES)) {
    assert.equal(styles.length, 20, type);
    assert.equal(new Set(styles.map(([sprite]) => sprite)).size, 20, type);
  }
  for (const level of LEVELS) {
    for (const type of level.types) {
      const props = level.drawOrder.filter(item => item.type === type);
      assert.equal(new Set(props.map(item => item.sprite)).size, 20, type);
      assert.deepEqual(new Set(props.map(item => item.size)), new Set(['small', 'medium', 'large']), type);
    }
  }
  for (const type of ['devices', 'travel-devices', 'picnic-extras', 'toys']) {
    const styles = TYPES[type].styles;
    const uniqueForms = styles.filter(([sprite, , form]) => sprite === form && form.startsWith('styles/'));
    assert(uniqueForms.length >= 5, type);
    assert(!styles.some(([sprite, , form]) => sprite.startsWith('palette/') && /camera|wand|teaser|slr|twin-lens/.test(form)), type);
  }
});

test('fresh campaigns shuffle every stage, with an easy opening and no consecutive rooms', () => {
  const sequences = new Set();
  for (let seed = 0; seed < 200; seed += 1) {
    const campaign = createCampaign(seededRandom(seed * 1327));
    assert.equal(campaign.length, LEVELS.length);
    assert.equal(new Set(campaign).size, LEVELS.length);
    assert(campaign.slice(0, 3).every(index => LEVELS[index].difficultyIndex === 0));
    const easyRooms = new Set();
    for (const [position, index] of campaign.entries()) {
      const { difficultyIndex, id } = LEVELS[index];
      assert.notEqual(LEVELS[campaign[position - 1]]?.id, id);
      if (difficultyIndex) assert(easyRooms.has(id));
      else easyRooms.add(id);
    }
    sequences.add(campaign.join(','));
  }
  assert.equal(sequences.size, 200);
});

test('every new board opens with all prop silhouettes inside the portrait frame', () => {
  for (const level of LEVELS.filter(level => level.furnished)) {
    const areas = new Set(level.drawOrder.map(item => item.surface));
    assert(areas.size >= 5, `${level.title} uses several supporting surfaces`);
    for (const item of level.drawOrder) {
      assert(item.shape.samples.every(([x, y]) => x >= 9 && x <= 91 && y >= 0 && y <= 98), item.id);
    }
  }
});

test('the expanded scenes spread their props across furniture and keep the largest surface below 55%', () => {
  for (const level of LEVELS.filter(level => level.furnished)) {
    const amounts = new Map();
    for (const item of level.drawOrder) amounts.set(item.surface, (amounts.get(item.surface) ?? 0) + 1);
    assert(amounts.size >= 6, level.title);
    assert(Math.max(...amounts.values()) < level.itemCount * .55, level.title);
    for (const { surface } of level.fixtures) assert.equal(amounts.get(surface.id), surface.counts[level.difficultyIndex]);
  }
});

test('every enlarged board has a complete route through the real stack and orders', () => {
  for (const [index, level] of LEVELS.entries()) {
    const final = finishRun(index);
    assert.equal(final.status, 'won', level.title);
    assert.equal(final.collected.size, level.itemCount, level.title);
  }
});

test('the picnic boards keep the opening coverage of the reviewed enlargement', () => {
  const covered = LEVELS.filter(level => level.id === 'picnic')
    .map(level => level.drawOrder.filter(item => item.blockers.length).length);
  assert(covered[0] >= 22 && covered[0] <= 29, `casual: ${covered[0]}`);
  assert(covered[1] >= 45 && covered[1] <= 55, `challenge: ${covered[1]}`);
});

test('foods, plants and flowerpots drawn in fixed colors each use twenty unique sprites', () => {
  for (const type of ['produce', 'sweets', 'picnic-food', 'potted-plants', 'garden-pots']) {
    const styles = TYPES[type].styles;
    assert.equal(new Set(styles.map(([sprite]) => sprite)).size, 20, type);
    for (const [sprite, label, form] of styles) assert.equal(sprite, form, `${type}: ${label}`);
  }
});

test('a matching item can wait for its category, then counts toward the new order', () => {
  let state = createGame(0, () => .9);
  const level = LEVELS[0];
  const exposed = () => level.drawOrder.filter(item => !state.collected.has(item.id) && !getBlocker(state, item));
  const waiting = exposed().find(item => !state.orders.some(order => order?.type === item.type));
  const stored = pick(state, waiting.id);
  assert.equal(stored.destination.kind, 'tray');
  assert.deepEqual(state.tray, []);
  state = stored.state;
  assert.deepEqual(state.tray, [waiting.id]);

  while (state.status === 'playing') {
    const available = exposed().find(item => state.orders.some(order => order?.type === item.type));
    assert(available);
    const move = pick(state, available.id);
    validateIssuance(state, move);
    state = move.state;
    if (move.transferred.includes(waiting.id)) {
      const order = state.orders.find(order => order?.type === waiting.type);
      assert.equal(order.count, 1);
      assert.deepEqual(state.tray, []);
      return;
    }
  }
  assert.fail('the stored item was never assigned to its category');
});

test('undo restores the exact tray item and expires after the next successful pickup', () => {
  const start = createGame(0, () => .9);
  const exposed = LEVELS[0].drawOrder.filter(item => !getBlocker(start, item));
  const waiting = exposed.find(item => !start.orders.some(order => order?.type === item.type));
  const matching = exposed.find(item => start.orders.some(order => order?.type === item.type));
  const stored = pick(start, waiting.id).state;
  const restored = undoTray(stored);
  assert.equal(restored.item, waiting);
  assert.deepEqual(restored.state, start);
  assert.deepEqual(stored.tray, [waiting.id]);
  assert.equal(undoTray(restored.state).kind, 'ignored');

  const continued = pick(stored, matching.id).state;
  assert.deepEqual(continued.tray, [waiting.id]);
  assert.equal(undoTray(continued).kind, 'ignored');
});

test('undo recovers a full tray without resetting other progress', () => {
  const level = LEVELS[0];
  let state = createGame(0, () => .9);
  let before;
  while (state.status === 'playing') {
    const exposed = level.drawOrder.filter(item => !state.collected.has(item.id) && !getBlocker(state, item));
    const next = exposed.find(item => !state.orders.some(order => order?.type === item.type)) ?? exposed[0];
    assert(next);
    before = state;
    state = pick(state, next.id).state;
  }
  assert.equal(state.status, 'lost');
  assert.equal(state.tray.length, CAPACITY);
  const restored = undoTray(state).state;
  assert.deepEqual(restored, { ...before, lastTrayId: null });
});

test('saving a partially played run restores the same orders, tray and last undo', () => {
  const stage = LEVELS.findIndex(level => level.id === 'kitchen' && level.difficultyIndex === 1);
  let run = createRun(stage, 81425);
  for (let move = 0; move < 7; move += 1) {
    const item = availableItems(run).find(item => run.orders.some(order => order?.type === item.type));
    assert(item);
    run = pick(run, item.id).state;
  }
  const stored = availableItems(run).find(item => !run.orders.some(order => order?.type === item.type));
  assert(stored);
  run = pick(run, stored.id).state;
  const restored = decodeSave(encodeSave(run, savedCampaign));
  assert.equal(restored.levelIndex, stage);
  assert.deepEqual(restored.campaign, savedCampaign);
  assert.deepEqual(restored.state, run);
  assert.deepEqual(undoTray(restored.state), undoTray(run));
});

test('restoring a full tray preserves its undo and restoring after undo does not unlock an older undo', () => {
  let run = createRun(0, 12);
  while (run.status === 'playing') {
    const items = availableItems(run);
    const item = items.find(item => !run.orders.some(order => order?.type === item.type)) ?? items[0];
    assert(item);
    run = pick(run, item.id).state;
  }
  assert.equal(run.status, 'lost');
  const fullTray = decodeSave(encodeSave(run, savedCampaign)).state;
  assert.deepEqual(fullTray, run);
  const undone = undoTray(fullTray).state;
  const restored = decodeSave(encodeSave(undone, savedCampaign)).state;
  assert.deepEqual(restored, undone);
  assert.equal(restored.tray.length, 4);
  assert.equal(undoTray(restored).kind, 'ignored');
});

test('winning saves the next level checkpoint or the completed campaign', () => {
  const last = savedCampaign.length - 1;
  const checkpoint = encodeSave(finishRun(savedCampaign[last - 1]), savedCampaign);
  assert.deepEqual(decodeSave(checkpoint), { levelIndex: savedCampaign[last], state: null, campaign: savedCampaign });
  assert.deepEqual(decodeSave(encodeSave(finishRun(savedCampaign[last]), savedCampaign)), { finished: true });
});

test('older saves retain the played stage prefix when upgraded to a randomized campaign', () => {
  const oldPrefix = ['kitchen:casual', 'bedroom:casual', 'cat-nook:casual', 'kitchen:challenge'];
  const stageKey = level => `${level.id}:${level.difficulty.id}`;
  const levelIndex = LEVELS.findIndex(level => stageKey(level) === oldPrefix.at(-1));
  const initial = createRun(levelIndex, 81425);
  const run = pick(initial, availableItems(initial)[0].id).state;
  const save = JSON.parse(encodeSave(run, savedCampaign));
  save.version = 1;
  delete save.campaign;

  const restored = decodeSave(JSON.stringify(save));
  assert.equal(restored.state, null);
  assert.equal(restored.campaign.length, 20);
  assert.deepEqual(restored.campaign.slice(0, oldPrefix.length).map(index => stageKey(LEVELS[index])), oldPrefix);
});

test('previous item counts migrate the campaign and restart the saved stage at the new count', () => {
  const index = LEVELS.findIndex(level => level.id === 'journal' && level.difficultyIndex === 1);
  const initial = createRun(index, 42);
  const save = JSON.parse(encodeSave(initial, savedCampaign));
  const id = availableItems(initial)[0].id;
  for (const version of [2, 3]) {
    const legacy = { ...save, version, moves: [id], canUndo: true };
    const migrated = decodeSave(JSON.stringify(legacy));
    assert.deepEqual(migrated, { state: null, levelIndex: index, campaign: savedCampaign });
    assert.equal(createRun(migrated.levelIndex, 42).remaining, 120);
  }
});

test('moving props preserves the same-count campaign, pickups and pending undo', () => {
  const greenhouse = LEVELS.findIndex(level => level.id === 'greenhouse' && level.difficultyIndex === 1);
  for (const [version, levelIndex, id] of [
    [4, 0, 'kitchen-baking-14'], [5, 0, 'kitchen-baking-14'], [6, 0, 'kitchen-baking-14'],
    [7, 0, 'kitchen-baking-10'], [8, 0, 'kitchen-baking-4'], [9, greenhouse, 'greenhouse-garden-pots-11'],
  ]) {
    const initial = createRun(levelIndex, 42);
    const save = JSON.parse(encodeSave(initial, savedCampaign));
    assert.equal(pick(initial, id).kind, 'blocked');
    const prior = { ...save, version, moves: [id], canUndo: true };
    const migrated = decodeSave(JSON.stringify(prior));
    assert.deepEqual(migrated.state.tray, [id]);
    assert.equal(migrated.state.remaining, initial.remaining - 1);
    assert.deepEqual(decodeSave(encodeSave(migrated.state, migrated.campaign)), migrated);
    const undone = undoTray(migrated.state).state;
    assert.deepEqual(decodeSave(encodeSave(undone, migrated.campaign)).state, initial);
    assert.equal(decodeSave(JSON.stringify({ ...save, moves: [id], canUndo: true })), null);
  }
});

test('damaged or incompatible saves are ignored', () => {
  assert.equal(decodeSave(null), null);
  assert.equal(decodeSave('{'), null);
  assert.equal(decodeSave('null'), null);
  const initial = JSON.parse(encodeSave(createRun(0, 0), savedCampaign));
  assert.equal(decodeSave(JSON.stringify({ ...initial, version: 100 })), null);
  assert.equal(decodeSave(JSON.stringify({ ...initial, stage: 'missing' })), null);
  assert.equal(decodeSave(JSON.stringify({ ...initial, campaign: Array(LEVELS.length).fill(initial.stage) })), null);
  assert.equal(decodeSave(JSON.stringify({ ...initial, moves: ['missing'] })), null);
  assert.equal(decodeSave(JSON.stringify({ ...initial, canUndo: true })), null);
  const id = availableItems(createRun(0, 0))[0].id;
  assert.equal(decodeSave(JSON.stringify({ ...initial, moves: [id, id] })), null);
});
