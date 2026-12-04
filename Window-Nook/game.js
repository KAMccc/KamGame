(function () {
  'use strict';

  const { TARGET, CAPACITY, ORDER_SLOTS, TYPES, LEVELS, createCampaign, createRun, getBlocker, pick, undoTray, encodeSave, decodeSave } = window.WindowNook;
  const { contains } = window.WindowNookGeometry;
  const saveKey = 'zisu-sort:save';
  const scene = document.querySelector('#scene');
  const world = document.querySelector('#world');
  const game = document.querySelector('.game');
  const home = document.querySelector('#home');
  const play = document.querySelector('#play');
  const start = document.querySelector('#start');
  const startLabel = document.querySelector('#start-label');
  const stageCount = document.querySelector('#stage-count');
  const stageNumber = document.querySelector('#stage-number');
  const stageTotal = document.querySelector('#stage-total');
  const stageTitle = document.querySelector('#stage-title');
  const roomMode = document.querySelector('#room-mode');
  const tray = document.querySelector('#tray');
  const trayCount = document.querySelector('#tray-count');
  const trayUndo = document.querySelector('#tray-undo');
  const statusLine = document.querySelector('#status');
  const progressCount = document.querySelector('#progress-count');
  const progressBar = document.querySelector('#progress-bar');
  const resultDialog = document.querySelector('#result');
  const resultAction = document.querySelector('#result-action');
  const resultUndo = document.querySelector('#result-undo');
  const restart = document.querySelector('#restart');
  const flights = document.querySelector('#flights');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const props = new Map();
  const pointers = new Map();
  const paletteCells = window.WindowNookPropVariants.cells;
  const paletteImages = new Map();
  const transparentPixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  let state = null;
  let level;
  let campaign = [];
  let currentFlight = null;
  let sceneVersion = 0;
  let assetFailed = false;
  let pinch = null;
  let drag = null;
  let cameraLayout;
  let camera = { x: 0, y: 0, zoom: 1 };
  let targetCamera = camera;
  let cameraFrame = 0;
  let glide = null;
  let observedSave = null;
  let saveUnavailable = false;
  let saveChangedElsewhere = false;

  function paintSprite(image, name) {
    if (image.dataset.sprite === name) return;
    image.dataset.sprite = name;
    const cell = paletteCells[name];
    if (!cell) {
      delete image.dataset.palette;
      image.style.removeProperty('--sprite-ratio');
      image.style.backgroundImage = '';
      image.style.backgroundSize = '';
      image.style.backgroundPosition = '';
      image.src = `art/${name}.${name.startsWith('styles/') ? 'webp' : 'png'}`;
      return;
    }

    const [sheet, x, y, width, height, sheetWidth, sheetHeight] = cell;
    const url = `art/palettes/${sheet}.webp`;
    if (!paletteImages.has(sheet)) {
      const preload = new Image();
      preload.addEventListener('error', () => {
        paletteImages.delete(sheet);
        if (level?.types.includes(sheet)) flagAssetError();
      }, { once: true });
      preload.src = url;
      paletteImages.set(sheet, preload);
    }
    image.dataset.palette = sheet;
    image.style.setProperty('--sprite-ratio', width / height);
    image.style.backgroundImage = `url("${url}")`;
    image.style.backgroundSize = `${100 * sheetWidth / width}% ${100 * sheetHeight / height}%`;
    image.style.backgroundPosition = `${100 * x / (sheetWidth - width)}% ${100 * y / (sheetHeight - height)}%`;
    image.src = transparentPixel;
  }

  function setStatus(message) {
    if (assetFailed) statusLine.textContent = '有素材未加载，请检查 art 文件夹。';
    else if (saveChangedElsewhere) statusLine.textContent = '另一标签页已更新存档，刷新可继续。';
    else if (saveUnavailable) statusLine.textContent = '当前浏览器无法保存进度。';
    else statusLine.textContent = message;
  }

  function readSave() {
    try {
      return window.localStorage.getItem(saveKey);
    } catch {
      saveUnavailable = true;
      return null;
    }
  }

  function refreshHome() {
    const save = decodeSave(readSave());
    startLabel.textContent = save?.finished ? '再玩一次' : save ? '继续游戏' : '开始游戏';
  }

  function writeSave() {
    if (saveChangedElsewhere) return;
    try {
      const storage = window.localStorage;
      const current = storage.getItem(saveKey);
      if (current !== observedSave) {
        saveChangedElsewhere = true;
        return;
      }
      const next = encodeSave(state, campaign);
      if (next !== current) storage.setItem(saveKey, next);
      observedSave = next;
      saveUnavailable = false;
    } catch {
      saveUnavailable = true;
    }
  }

  function flagAssetError() {
    assetFailed = true;
    setStatus('');
  }

  function makeProp(item) {
    const prop = document.createElement('button');
    prop.type = 'button';
    prop.className = 'prop';
    prop.dataset.id = item.id;
    prop.setAttribute('aria-label', `${item.label}，${TYPES[item.type].label}`);
    prop.style.setProperty('--x', `${item.x}%`);
    prop.style.setProperty('--y', `${item.y}%`);
    prop.style.setProperty('--width', `${item.width}%`);
    prop.style.setProperty('--angle', `${item.angle}deg`);
    prop.style.setProperty('--layer', item.layer);
    if (item.upright) {
      const base = (item.baseY - item.y) / item.shape.height + .5;
      prop.style.setProperty('--contact-y', `${base * 100}%`);
    }
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    const version = sceneVersion;
    image.addEventListener('error', () => {
      if (version === sceneVersion) flagAssetError();
    }, { once: true });
    paintSprite(image, item.sprite);
    prop.append(image);
    world.append(prop);
    return prop;
  }

  function makeOrderCard() {
    const card = document.querySelector('#order-card').content.firstElementChild.cloneNode(true);
    document.querySelector('#orders').append(card);
    return {
      card,
      icon: card.querySelector('img'),
      title: card.querySelector('strong'),
      count: card.querySelector('b'),
      batch: card.querySelector('small'),
      pips: card.querySelectorAll('.pips i'),
    };
  }

  const roomImage = world.querySelector('.room-art');
  roomImage.addEventListener('error', flagAssetError);

  const cards = Array.from({ length: ORDER_SLOTS }, makeOrderCard);
  const slots = Array.from({ length: CAPACITY }, () => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    document.querySelector('#slots').append(slot);
    return slot;
  });

  function render() {
    for (const [id, prop] of props) {
      prop.hidden = state.collected.has(id);
      prop.classList.remove('is-flying');
      const available = !prop.hidden && !getBlocker(state, level.items[id]);
      prop.setAttribute('aria-disabled', String(!available));
      prop.tabIndex = available ? 0 : -1;
    }

    state.orders.forEach((order, index) => {
      const { card, icon, title, count, batch, pips } = cards[index];
      const type = order ? TYPES[order.type] : null;
      const waiting = !order && state.queue.length > 0;
      card.dataset.type = order?.type ?? (waiting ? 'waiting' : 'complete');
      card.dataset.active = String(Boolean(order));
      if (type) paintSprite(icon, type.icon);
      icon.hidden = !type;
      title.textContent = type?.label ?? (waiting ? '待补单' : '已完成');
      count.textContent = order ? `${order.count}/${TARGET}` : '';
      batch.textContent = order ? `第 ${order.batch} / ${level.orderTotals[order.type]} 单` : '';
      card.style.setProperty('--type-ink', type?.accent ?? '');
      card.style.setProperty('--type-paper', type?.paper ?? '');
      pips.forEach((pip, pipIndex) => pip.classList.toggle('filled', pipIndex < (order?.count ?? 0)));
    });

    slots.forEach((slot, index) => {
      const item = level.items[state.tray[index]];
      slot.replaceChildren();
      slot.dataset.item = item?.id ?? '';
      if (!item) return;
      const icon = new Image();
      icon.alt = item.label;
      paintSprite(icon, item.sprite);
      slot.append(icon);
    });
    tray.dataset.warning = String(state.tray.length >= CAPACITY - 1);
    trayCount.textContent = `${state.tray.length}/${CAPACITY}`;
    trayUndo.hidden = !state.lastTrayId;
    trayUndo.disabled = false;
    const total = level.drawOrder.length;
    const sorted = total - state.remaining - state.tray.length;
    progressCount.textContent = `${sorted}/${total}`;
    progressBar.style.width = `${sorted / total * 100}%`;
  }

  function fly(prop, target, item) {
    const source = prop.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const startX = source.x + source.width / 2;
    const startY = source.y + source.height / 2;
    const moveX = end.x + end.width / 2 - startX;
    const moveY = end.y + end.height / 2 - startY;
    const width = prop.offsetWidth;
    const height = prop.offsetHeight;
    const scale = Math.min(end.width / width, end.height / height, .79);
    const image = prop.querySelector('img').cloneNode();
    image.className = 'flight';
    Object.assign(image.style, {
      left: `${startX - width / 2}px`,
      top: `${startY - height / 2}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    prop.classList.add('is-flying');
    flights.append(image);
    const { scaleX, scaleY } = cameraLayout;
    const animation = image.animate([
      { transform: `scale(${scaleX * camera.zoom}, ${scaleY * camera.zoom}) rotate(${item.angle}deg)` },
      { transform: `translate(${moveX * .57}px, ${moveY * .65 - 22}px) rotate(-8deg) scale(.82)`, offset: .63 },
      { transform: `translate(${moveX}px, ${moveY}px) rotate(0) scale(${scale})`, opacity: .8 },
    ], { duration: motion.matches ? 1 : 225, easing: 'cubic-bezier(.3,.07,.38,1)' });
    return { animation, image };
  }

  function animateClass(element, name) {
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  }

  function showResult() {
    cancelCamera();
    const won = state.status === 'won';
    const nextLevel = LEVELS[campaign[campaign.indexOf(state.levelIndex) + 1]];
    const lastStored = level.items[state.lastTrayId];
    paintSprite(document.querySelector('#result-art'), won || !lastStored ? TYPES[level.types[0]].icon : lastStored.sprite);
    const title = document.querySelector('#result-title');
    const copy = document.querySelector('#result-copy');
    resultUndo.hidden = won || !state.lastTrayId;
    resultAction.classList.toggle('secondary', !resultUndo.hidden);
    resultAction.classList.toggle('primary', resultUndo.hidden);
    if (!won) {
      title.textContent = '暂存格满了';
      copy.textContent = '撤回刚放进去的物品，继续本关。';
      resultAction.textContent = '重试本关';
    } else if (nextLevel) {
      title.textContent = '收纳完成！';
      copy.textContent = `${level.title} · ${state.completed.length} 单已完成`;
      resultAction.textContent = '下一关';
    } else {
      title.textContent = `${campaign.length} 关全部通关！`;
      const total = campaign.reduce((sum, index) => sum + LEVELS[index].itemCount, 0);
      copy.textContent = `共收纳 ${total} 件道具。`;
      resultAction.textContent = '返回首页';
    }
    resultDialog.showModal();
    (resultUndo.hidden ? resultAction : resultUndo).focus({ preventScroll: true });
  }

  function reportMove(move) {
    if (move.completedOrder) {
      const { type, batch } = move.completedOrder;
      const label = TYPES[type].label;
      const autoSorted = move.transferred.length ? `，暂存转入 ${move.transferred.length} 件` : '';
      setStatus(`${label}第 ${batch} 单完成${autoSorted}。`);
    } else if (move.destination.kind === 'tray') {
      setStatus(state.tray.length === CAPACITY - 1 ? '暂存只剩一格，先找订单需要的物件。' : `${move.item.label}放入暂存。`);
    } else {
      setStatus(`${move.item.label}已归箱。`);
    }
  }

  async function collectAt(event, keyboard) {
    if (state?.status !== 'playing' || currentFlight) return;
    let prop = event.target.closest('.prop');
    if (!keyboard) {
      const bounds = world.getBoundingClientRect();
      const x = (event.clientX - bounds.left) * 100 / bounds.width;
      const y = (event.clientY - bounds.top) * 100 / bounds.height;
      const item = level.drawOrder.findLast(item => !state.collected.has(item.id) && contains(item, x, y));
      prop = item ? props.get(item.id) : null;
    }
    if (!prop) return;

    const move = pick(state, prop.dataset.id);
    if (move.kind === 'blocked') {
      animateClass(props.get(move.blocker.id), 'shake');
      setStatus(`先拿走上面的${move.blocker.label}。`);
      return;
    }
    if (move.kind !== 'picked') return;

    state = move.state;
    writeSave();
    const version = sceneVersion;
    const { kind, index } = move.destination;
    const target = kind === 'order' ? cards[index].icon : slots[index];
    const flight = fly(prop, target, move.item);
    currentFlight = flight;
    trayUndo.disabled = true;
    try {
      await flight.animation.finished;
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
    } finally {
      flight.image.remove();
    }
    if (version !== sceneVersion) return;

    currentFlight = null;
    render();
    reportMove(move);
    if (kind === 'order') animateClass(cards[index].card, 'pulse');
    if (state.status !== 'playing') showResult();
    else if (keyboard) {
      const nextItem = level.drawOrder.find(item => item.blockers.includes(move.item.id) && props.get(item.id).tabIndex === 0);
      const nextProp = nextItem ? props.get(nextItem.id) : [...props.values()].find(button => button.tabIndex === 0);
      nextProp?.focus({ preventScroll: true });
    }
  }

  scene.addEventListener('click', event => {
    if (!pointers.size && event.detail === 0 && !event.pointerType && !event.sourceCapabilities?.firesTouchEvents) {
      void collectAt(event, true);
    }
  });

  const dragThreshold = 5;
  const maxZoom = 1.5;

  function projectedRoom(zoom) {
    const { width, height, size, scaleX, scaleY } = cameraLayout;
    const roomWidth = size * scaleX * zoom;
    const roomHeight = size * scaleY * zoom;
    return {
      width: roomWidth, height: roomHeight,
      maxX: Math.max(0, roomWidth - width),
      maxY: Math.max(0, roomHeight - height),
      top: Math.max(0, (height - roomHeight) / 2),
    };
  }

  function constrainCamera(x, y, zoom) {
    const { maxX, maxY } = projectedRoom(zoom);
    return {
      x: Math.min(maxX, Math.max(0, x)),
      y: zoom === 1 ? maxY / 2 : Math.min(maxY, Math.max(0, y)),
      zoom,
    };
  }

  function roomPoint(x, y, view) {
    const room = projectedRoom(view.zoom);
    return { x: (x + view.x) / room.width, y: (y + view.y - room.top) / room.height };
  }

  function cameraAt(point, x, y, zoom) {
    const room = projectedRoom(zoom);
    return constrainCamera(point.x * room.width - x, point.y * room.height - y + room.top, zoom);
  }

  function applyCamera(view, resized = false) {
    if (!resized && view.x === camera.x && view.y === camera.y && view.zoom === camera.zoom) return;
    const { scaleX, scaleY } = cameraLayout;
    const top = projectedRoom(view.zoom).top - view.y;
    world.style.transform = `translate3d(${-view.x}px, ${top}px, 0) scale(${scaleX * view.zoom}, ${scaleY * view.zoom})`;
    camera = view;
  }

  function queueCamera() {
    if (!cameraFrame) cameraFrame = requestAnimationFrame(paintCamera);
  }

  function paintCamera(time) {
    cameraFrame = 0;
    if (glide) {
      const elapsed = Math.min(200, Math.max(0, time - glide.started));
      const distance = 70 * (1 - Math.exp(-elapsed / 70));
      const { origin, vx, vy } = glide;
      const x = origin.x + vx * distance;
      const y = origin.y + vy * distance;
      targetCamera = constrainCamera(x, y, origin.zoom);
      if (elapsed === 200 || ((!vx || targetCamera.x !== x) && (!vy || targetCamera.y !== y))) glide = null;
    }
    applyCamera(targetCamera);
    if (glide) queueCamera();
  }

  function cancelCamera() {
    const ids = [...pointers.keys()];
    pointers.clear();
    drag = null;
    pinch = null;
    for (const id of ids) {
      if (scene.hasPointerCapture(id)) scene.releasePointerCapture(id);
    }
    scene.classList.remove('dragging');
    glide = null;
    if (cameraFrame) cancelAnimationFrame(cameraFrame);
    cameraFrame = 0;
    targetCamera = camera;
  }

  function measureCamera(reset = false) {
    if (play.hidden) return;
    const { width, height } = scene.getBoundingClientRect();
    if (!width || !height) return;
    if (!reset && cameraLayout?.width === width && cameraLayout.height === height) return;
    const focus = reset || !cameraLayout ? { x: .5, y: .5 }
      : roomPoint(cameraLayout.width / 2, cameraLayout.height / 2, camera);
    const zoom = reset ? 1 : camera.zoom;
    const size = Math.max(width, height);
    cancelCamera();
    cameraLayout = {
      width, height, size,
      scaleX: level.furnished ? Math.min(1, width * 1.16 / size) : 1,
      scaleY: level.furnished ? Math.min(1, height / size) : 1,
    };
    targetCamera = cameraAt(focus, width / 2, height / 2, zoom);
    applyCamera(targetCamera, true);
  }

  function revealProp(prop) {
    const viewport = scene.getBoundingClientRect();
    const bounds = prop.getBoundingClientRect();
    const dx = Math.min(0, bounds.left - viewport.left - 8) || Math.max(0, bounds.right - viewport.right + 8);
    const dy = Math.min(0, bounds.top - viewport.top - 8) || Math.max(0, bounds.bottom - viewport.bottom + 8);
    const view = constrainCamera(camera.x + dx, camera.y + dy, camera.zoom);
    if (view.x === camera.x && view.y === camera.y) return;
    cancelCamera();
    targetCamera = view;
    applyCamera(view);
  }

  const resizeObserver = new ResizeObserver(() => measureCamera());
  resizeObserver.observe(scene);
  scene.addEventListener('focusin', event => {
    if (event.target.matches('.prop:focus-visible')) revealProp(event.target);
  });

  function startDrag(id, { x, y }, time, canTap) {
    drag = {
      id, x, y, origin: targetCamera, canTap, moved: false,
      lastX: x, lastY: y, lastTime: time, vx: 0, vy: 0,
    };
  }

  function pinchPosition(viewport) {
    const [a, b] = pointers.values();
    return {
      x: (a.x + b.x) / 2 - viewport.left,
      y: (a.y + b.y) / 2 - viewport.top,
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
    };
  }

  function updatePinch() {
    const { x, y, distance } = pinchPosition(pinch.viewport);
    const zoom = Math.max(1, Math.min(maxZoom, pinch.zoom * distance / pinch.distance));
    targetCamera = cameraAt(pinch.anchor, x, y, zoom);
    queueCamera();
  }

  scene.addEventListener('pointerdown', event => {
    if (state?.status !== 'playing' || event.button !== 0 || pointers.size >= 2) return;
    const first = pointers.values().next().value;
    if (first && (first.type !== 'touch' || event.pointerType !== 'touch')) return;
    if (!first) cancelCamera();
    const point = { x: event.clientX, y: event.clientY, type: event.pointerType };
    pointers.set(event.pointerId, point);
    scene.setPointerCapture(event.pointerId);
    if (!first) {
      startDrag(event.pointerId, point, event.timeStamp, true);
      return;
    }
    const viewport = scene.getBoundingClientRect();
    const { x, y, distance } = pinchPosition(viewport);
    pinch = { viewport, distance, zoom: targetCamera.zoom, anchor: roomPoint(x, y, targetCamera) };
    drag = null;
    scene.classList.add('dragging');
  });

  scene.addEventListener('pointermove', event => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    point.x = event.clientX;
    point.y = event.clientY;
    if (pinch) {
      updatePinch();
      return;
    }
    if (drag?.id !== event.pointerId) return;
    const dx = point.x - drag.x;
    const dy = point.y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < dragThreshold) return;
    if (!drag.moved) {
      drag.moved = true;
      scene.classList.add('dragging');
    }
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) {
      drag.vx = (drag.lastX - point.x) / elapsed;
      drag.vy = drag.origin.zoom > 1 ? (drag.lastY - point.y) / elapsed : 0;
    }
    drag.lastX = point.x;
    drag.lastY = point.y;
    drag.lastTime = event.timeStamp;
    targetCamera = constrainCamera(drag.origin.x - dx, drag.origin.y - dy, drag.origin.zoom);
    queueCamera();
  });

  function finishPointer(event, cancelled) {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    if (pinch && !cancelled) {
      point.x = event.clientX;
      point.y = event.clientY;
      updatePinch();
    }
    pointers.delete(event.pointerId);
    if (pinch) {
      pinch = null;
      const [remaining] = pointers;
      if (remaining) startDrag(remaining[0], remaining[1], event.timeStamp, false);
      scene.classList.remove('dragging');
      return;
    }
    const gesture = drag;
    drag = null;
    scene.classList.remove('dragging');
    if (cancelled || !gesture) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.moved) {
      if (gesture.canTap && Math.hypot(dx, dy) < dragThreshold) void collectAt(event, false);
      return;
    }
    targetCamera = constrainCamera(gesture.origin.x - dx, gesture.origin.y - dy, gesture.origin.zoom);
    if (!motion.matches && event.timeStamp - gesture.lastTime < 85 && Math.hypot(gesture.vx, gesture.vy) > .16) {
      glide = {
        origin: targetCamera, started: performance.now(),
        vx: Math.max(-1.25, Math.min(1.25, gesture.vx)),
        vy: Math.max(-1.25, Math.min(1.25, gesture.vy)),
      };
    }
    queueCamera();
  }

  scene.addEventListener('pointerup', event => finishPointer(event, false));
  scene.addEventListener('pointercancel', event => finishPointer(event, true));
  scene.addEventListener('lostpointercapture', event => finishPointer(event, true));
  window.addEventListener('blur', cancelCamera);

  function loadLevel(index, restoredState = null) {
    sceneVersion += 1;
    currentFlight?.animation.cancel();
    currentFlight?.image.remove();
    currentFlight = null;
    cancelCamera();
    assetFailed = false;
    state = restoredState ?? createRun(index);
    level = LEVELS[index];
    writeSave();
    if (resultDialog.open) resultDialog.close();
    home.hidden = true;
    play.hidden = false;
    game.dataset.screen = 'play';
    const position = campaign.indexOf(index) + 1;
    stageNumber.textContent = String(position).padStart(2, '0');
    stageTotal.textContent = `/ ${String(campaign.length).padStart(2, '0')}`;
    stageCount.setAttribute('aria-label', `第 ${position} / ${campaign.length} 关`);
    stageTitle.textContent = level.title;
    roomMode.textContent = `${level.difficulty.label} · ${level.itemCount} 件`;
    scene.classList.toggle('furnished', level.furnished);
    game.style.setProperty('--room-paper', level.color);
    const roomPath = `art/${level.art}`;
    if (roomImage.getAttribute('src') !== roomPath) roomImage.src = roomPath;
    if (roomImage.complete && !roomImage.naturalWidth) flagAssetError();
    for (const decoration of world.querySelectorAll('.scene-fixture')) decoration.remove();
    const version = sceneVersion;
    for (const { art, x, y, width, height } of level.fixtures) {
      const decoration = new Image();
      decoration.className = 'scene-fixture';
      decoration.alt = '';
      decoration.draggable = false;
      decoration.style.left = `${x}%`;
      decoration.style.top = `${y}%`;
      decoration.style.width = `${width}%`;
      decoration.style.height = `${height}%`;
      decoration.addEventListener('error', () => {
        if (version === sceneVersion) flagAssetError();
      }, { once: true });
      decoration.src = `art/${art}`;
      world.append(decoration);
    }
    for (const prop of props.values()) prop.remove();
    props.clear();
    for (const item of Object.values(level.items)) props.set(item.id, makeProp(item));
    scene.setAttribute('aria-label', `${level.title}，可双指缩放和拖动`);
    cards.forEach(({ card }) => card.classList.remove('pulse'));
    render();
    measureCamera(true);
    setStatus('双指缩放，拖动查看');
    if (state.status === 'lost') showResult();
  }

  function enterLevel(index, restoredState = null) {
    loadLevel(index, restoredState);
    if (!resultDialog.open) stageTitle.focus({ preventScroll: true });
  }

  function undoLastPickup() {
    if (!state || currentFlight) return;
    const move = undoTray(state);
    if (move.kind !== 'undone') return;
    state = move.state;
    writeSave();
    if (resultDialog.open) resultDialog.close();
    render();
    const prop = props.get(move.item.id);
    animateClass(prop, 'returned');
    prop.focus({ preventScroll: true });
    revealProp(prop);
    setStatus(`${move.item.label}已回到原位。`);
  }

  trayUndo.addEventListener('click', undoLastPickup);
  resultUndo.addEventListener('click', undoLastPickup);
  start.addEventListener('click', () => {
    saveChangedElsewhere = false;
    observedSave = readSave();
    const save = decodeSave(observedSave);
    campaign = save?.campaign ?? createCampaign();
    enterLevel(save?.levelIndex ?? campaign[0], save?.state);
  });
  restart.addEventListener('click', () => loadLevel(state.levelIndex));
  resultAction.addEventListener('click', () => {
    const nextIndex = campaign[campaign.indexOf(state.levelIndex) + 1];
    if (state.status === 'lost') {
      enterLevel(state.levelIndex);
    } else if (nextIndex !== undefined) {
      enterLevel(nextIndex);
    } else {
      resultDialog.close();
      play.hidden = true;
      home.hidden = false;
      game.dataset.screen = 'home';
      state = null;
      campaign = [];
      refreshHome();
      start.focus({ preventScroll: true });
    }
  });
  resultDialog.addEventListener('cancel', event => event.preventDefault());
  window.addEventListener('storage', event => {
    if (event.key !== saveKey && event.key !== null) return;
    if (!state) refreshHome();
    else if (readSave() !== observedSave) {
      saveChangedElsewhere = true;
      setStatus('');
    }
  });
  refreshHome();
}());
