(function () {
  'use strict';

  const { TYPES, LEVELS, ITEMS_PER_ORDER, seededRandom } = typeof module === 'object' && module.exports
    ? require('./levels.js')
    : window.WindowNookLevels;
  const TARGET = ITEMS_PER_ORDER;
  const CAPACITY = 5;
  const ORDER_SLOTS = 2;
  const SAVE_VERSION = 10;

  function makeOrder(type, batch = 1, count = 0) {
    return { type, batch, count };
  }

  function shuffled(values, random) {
    const result = values.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const other = Math.floor(random() * (index + 1));
      [result[index], result[other]] = [result[other], result[index]];
    }
    return result;
  }

  function createCampaign(random = Math.random, prefix = []) {
    const order = prefix.slice();
    const clearedCasual = new Set(prefix.filter(index => !LEVELS[index].difficultyIndex).map(index => LEVELS[index].id));
    const remaining = LEVELS.map((_, index) => index).filter(index => !order.includes(index));
    while (remaining.length) {
      const lastRoom = LEVELS[order.at(-1)]?.id;
      const eligible = remaining.filter(index => {
        const stage = LEVELS[index];
        return !stage.difficultyIndex || clearedCasual.has(stage.id);
      });
      const separate = eligible.filter(index => LEVELS[index].id !== lastRoom);
      let choices = separate.length ? separate : eligible;
      if (remaining.length === 3) {
        // Leave the different room between the two difficulties of the last pair.
        const lastPair = choices.filter(index => remaining.some(other =>
          other !== index && LEVELS[other].id === LEVELS[index].id));
        if (lastPair.length) choices = lastPair;
      }
      const preferred = Number(order.length >= 3 && order.length % 2 === 1);
      const suitable = choices.filter(index => LEVELS[index].difficultyIndex === preferred);
      const pool = suitable.length ? suitable : choices;
      const index = pool[Math.floor(random() * pool.length)];
      order.push(index);
      remaining.splice(remaining.indexOf(index), 1);
      if (!LEVELS[index].difficultyIndex) clearedCasual.add(LEVELS[index].id);
    }
    return order;
  }

  function canFollow(pending, size, issuedType) {
    for (const [type, count] of pending) {
      const same = type === issuedType;
      const remaining = count - Number(same);
      const others = size - 1 - remaining;
      // The next order cannot repeat issuedType. Each remaining copy needs a separator.
      if (remaining > others + Number(!same)) return false;
    }
    return true;
  }

  function fillOrders(state, level, completedType) {
    const transferred = [];
    const issued = [];
    while (state.queue.length) {
      const pending = new Map();
      for (const { type } of state.queue) pending.set(type, (pending.get(type) ?? 0) + 1);
      const slotFor = type => state.orders.findIndex((order, slot) => !order && state.lastInSlot[slot] !== type);
      const canIssue = ({ type }) => type !== state.lastIssued && slotFor(type) >= 0 &&
        !state.orders.some(order => order?.type === type) && canFollow(pending, state.queue.length, type);
      let index = state.queue.findIndex(order => order.type !== completedType && canIssue(order));
      // If both boxes are empty, continue in a different box where the last type still differs.
      if (index < 0 && state.orders.every(order => !order)) index = state.queue.findIndex(canIssue);
      if (index < 0) break;

      const [{ type, batch }] = state.queue.splice(index, 1);
      const slot = slotFor(type);
      const ready = state.tray.filter(id => level.items[id].type === type);
      state.tray = state.tray.filter(id => level.items[id].type !== type);
      transferred.push(...ready);
      const order = makeOrder(type, batch, ready.length);
      state.orders[slot] = order;
      state.lastInSlot[slot] = type;
      state.lastIssued = type;
      issued.push({ ...order, slot });
    }
    return { transferred, issued };
  }

  function createGame(levelIndex = 0, random = Math.random) {
    const level = LEVELS[levelIndex];
    const opening = shuffled(level.types.slice(0, ORDER_SLOTS), random);
    const rest = shuffled(level.types.slice(ORDER_SLOTS), random);
    const queue = [...opening, ...rest].map(type => makeOrder(type));
    for (let batch = 2; batch <= Math.max(...Object.values(level.orderTotals)); batch += 1) {
      const eligible = level.types.filter(type => level.orderTotals[type] >= batch);
      queue.push(...shuffled(eligible, random).map(type => makeOrder(type, batch)));
    }
    const state = {
      levelIndex,
      collected: new Set(),
      orders: Array(ORDER_SLOTS).fill(null),
      lastInSlot: Array(ORDER_SLOTS).fill(null),
      lastIssued: null,
      queue,
      completed: [],
      tray: [],
      lastTrayId: null,
      remaining: level.itemCount,
      status: 'playing',
    };
    fillOrders(state, level);
    return state;
  }

  function createRun(levelIndex, seed = Math.floor(Math.random() * 2 ** 32)) {
    return { ...createGame(levelIndex, seededRandom(seed)), seed };
  }

  function getBlocker(state, item) {
    return item.blockers.find(id => !state.collected.has(id));
  }

  function pick(state, id) {
    return collect(state, id, false);
  }

  function collect(state, id, recordedOnFormerLayout) {
    const level = LEVELS[state.levelIndex];
    if (state.status !== 'playing' || !Object.hasOwn(level.items, id) || state.collected.has(id)) {
      return { state, kind: 'ignored' };
    }
    const item = level.items[id];
    const blocker = !recordedOnFormerLayout && getBlocker(state, item);
    if (blocker) return { state, kind: 'blocked', blocker: level.items[blocker] };

    const next = {
      ...state,
      collected: new Set(state.collected).add(id),
      orders: state.orders.slice(),
      lastInSlot: state.lastInSlot.slice(),
      queue: state.queue.slice(),
      completed: state.completed.slice(),
      tray: state.tray.slice(),
      lastTrayId: null,
      remaining: state.remaining - 1,
    };
    const orderIndex = next.orders.findIndex(order => order?.type === item.type);
    const destination = orderIndex < 0
      ? { kind: 'tray', index: next.tray.length }
      : { kind: 'order', index: orderIndex };
    let completedOrder = null;
    let transferred = [];
    let issued = [];

    if (orderIndex < 0) {
      next.tray.push(id);
      next.lastTrayId = id;
    } else {
      const previous = state.orders[orderIndex];
      const order = makeOrder(previous.type, previous.batch, previous.count + 1);
      if (order.count < TARGET) {
        next.orders[orderIndex] = order;
      } else {
        completedOrder = order;
        next.completed.push(order);
        next.orders[orderIndex] = null;
        ({ transferred, issued } = fillOrders(next, level, order.type));
      }
    }

    if (next.remaining === 0 && next.orders.every(order => !order) && !next.queue.length && !next.tray.length) {
      next.status = 'won';
    } else if (next.tray.length >= CAPACITY) {
      next.status = 'lost';
    }
    return { state: next, kind: 'picked', item, destination, completedOrder, transferred, issued };
  }

  function undoTray(state) {
    const id = state.lastTrayId;
    if (!id || state.tray.at(-1) !== id || !state.collected.has(id)) return { state, kind: 'ignored' };

    const collected = new Set(state.collected);
    collected.delete(id);
    const next = {
      ...state, collected, tray: state.tray.slice(0, -1), lastTrayId: null,
      remaining: state.remaining + 1, status: 'playing',
    };
    if (next.formerLayoutMoves > collected.size) {
      if (collected.size) next.formerLayoutMoves = collected.size;
      else delete next.formerLayoutMoves;
    }
    return {
      kind: 'undone',
      item: LEVELS[state.levelIndex].items[id],
      state: next,
    };
  }

  function stageKey(level) {
    return `${level.id}:${level.difficulty.id}`;
  }

  function encodeSave(state, campaign) {
    const cleared = state.status === 'won';
    const position = campaign.indexOf(state.levelIndex) + Number(cleared);
    const next = LEVELS[campaign[position]];
    const save = { version: SAVE_VERSION };
    if (!next) return JSON.stringify({ ...save, finished: true });

    save.campaign = campaign.map(index => stageKey(LEVELS[index]));
    save.stage = stageKey(next);
    if (!cleared) {
      save.seed = state.seed;
      save.moves = [...state.collected];
      if (state.formerLayoutMoves) save.formerLayoutMoves = state.formerLayoutMoves;
      // An undo removes the most recent pickup. This flag remembers that the earlier pickup stays final.
      save.canUndo = Boolean(state.lastTrayId);
    }
    return JSON.stringify(save);
  }

  function decodeSave(raw) {
    if (!raw || raw.length > 16 * 1024) return null;
    let save;
    try {
      save = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!Number.isInteger(save?.version) || save.version < 1 || save.version > SAVE_VERSION) return null;
    if (save.finished === true) return { finished: true };

    const levelIndex = LEVELS.findIndex(level => stageKey(level) === save.stage);
    if (levelIndex < 0) return null;
    let campaign;
    if (save.version === 1) {
      const oldOrder = ['casual', 'challenge'].flatMap(difficulty =>
        ['kitchen', 'bedroom', 'cat-nook'].map(room => LEVELS.findIndex(level => stageKey(level) === `${room}:${difficulty}`)));
      const legacyPosition = oldOrder.indexOf(levelIndex);
      if (legacyPosition < 0) return null;
      campaign = createCampaign(seededRandom(1729 + levelIndex), oldOrder.slice(0, legacyPosition + 1));
    } else {
      if (!Array.isArray(save.campaign) || save.campaign.length !== LEVELS.length) return null;
      campaign = save.campaign.map(key => LEVELS.findIndex(level => stageKey(level) === key));
      const casualRooms = new Set();
      if (!campaign.includes(levelIndex) || campaign.includes(-1) || new Set(campaign).size !== LEVELS.length) return null;
      for (const index of campaign) {
        const stage = LEVELS[index];
        if (stage.difficultyIndex && !casualRooms.has(stage.id)) return null;
        if (!stage.difficultyIndex) casualRooms.add(stage.id);
      }
    }
    // Earlier counts generated different orders and props. Retain their stage checkpoint.
    if (save.version < 4 || !['seed', 'moves', 'canUndo', 'formerLayoutMoves'].some(key => Object.hasOwn(save, key))) {
      return { levelIndex, state: null, campaign };
    }

    const { seed, moves, canUndo } = save;
    if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32 ||
        !Array.isArray(moves) || moves.length > LEVELS[levelIndex].drawOrder.length || typeof canUndo !== 'boolean') {
      return null;
    }
    const formerLayoutMoves = save.version < SAVE_VERSION ? moves.length : (save.formerLayoutMoves ?? 0);
    if (!Number.isInteger(formerLayoutMoves) || formerLayoutMoves < 0 || formerLayoutMoves > moves.length) return null;

    let state = createRun(levelIndex, seed);
    for (const [index, id] of moves.entries()) {
      if (typeof id !== 'string') return null;
      // The room can cover a prop the player already collected in the former layout.
      const result = collect(state, id, index < formerLayoutMoves);
      if (result.kind !== 'picked') return null;
      state = result.state;
    }
    if (state.status === 'won' || (canUndo && !state.lastTrayId) || (state.status === 'lost' && !canUndo)) return null;
    if (formerLayoutMoves) state.formerLayoutMoves = formerLayoutMoves;
    if (!canUndo) state.lastTrayId = null;
    return { levelIndex, state, campaign };
  }

  const api = Object.freeze({ TARGET, CAPACITY, ORDER_SLOTS, TYPES, LEVELS, createCampaign, createGame, createRun, getBlocker, pick, undoTray, encodeSave, decodeSave });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.WindowNook = api;
}());
