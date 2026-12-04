(function () {
  'use strict';

  function category(label, accent, paper, art, variants) {
    return { label, accent, paper, icon: `${art}/${variants[0][0]}`, art, variants };
  }

  const ITEMS_PER_ORDER = 5;

  const TYPES = {
    produce: category('果蔬', '#a55a20', '#fff0cc', 'kitchen', [
      ['apple', '红苹果'], ['carrot', '胡萝卜'], ['lemon', '柠檬'],
      ['eggplant', '紫茄子'], ['tomato', '番茄'], ['pepper', '甜椒'],
    ]),
    dishes: category('餐具', '#397381', '#e7f1f4', 'kitchen', [
      ['plate', '蓝边盘子'], ['mug', '马克杯'], ['bowl', '花纹碗'],
      ['spoon', '汤匙'], ['fork', '餐叉'], ['glass', '水杯'],
    ]),
    baking: category('烘焙工具', '#88604b', '#f4e7d5', 'kitchen', [
      ['whisk', '打蛋器'], ['rolling-pin', '擀面杖'], ['spatula', '刮刀'], ['cutter', '饼干模'],
    ]),
    seasonings: category('调味品', '#875532', '#faecd9', 'kitchen', [
      ['honey', '蜂蜜罐'], ['soy', '酱油瓶'], ['jam', '果酱罐'], ['salt', '盐罐'],
      ['mill', '胡椒研磨瓶'], ['spice', '香料盒'], ['oil', '橄榄油瓶'], ['herbs', '香草罐'],
    ]),
    clothes: category('衣物', '#a75252', '#fce4de', 'bedroom', [
      ['cardigan', '开衫'], ['shirt', 'T恤'], ['socks', '短袜'],
      ['scarf', '围巾'], ['hoodie', '连帽衫'], ['shorts', '牛仔短裤'],
    ]),
    books: category('书本', '#59754d', '#eaf1da', 'bedroom', [
      ['picture-book', '山景绘本'], ['storybook', '故事书'], ['journal', '日记本'], ['notebook', '练习册'],
    ]),
    devices: category('电子产品', '#635797', '#ede6fa', 'bedroom', [
      ['camera', '相机'], ['controller', '游戏手柄'], ['headphones', '耳机'],
      ['handheld', '掌机'], ['phone', '手机'], ['remote', '遥控器'],
    ]),
    accessories: category('饰品', '#9b537d', '#f9e9f1', 'bedroom', [
      ['glasses', '圆框眼镜'], ['clip', '花朵发夹'], ['headband', '珍珠发箍'], ['scrunchie', '布发圈'],
      ['bow', '蝴蝶结发绳'], ['bracelet', '珠串手链'], ['brooch', '花朵胸针'], ['case', '眼镜盒'],
    ]),
    toys: category('玩具', '#ae622f', '#fff0d8', 'cat', [
      ['fish', '布鱼'], ['mouse', '毛绒老鼠'], ['ball', '铃铛球'], ['teaser', '逗猫棒'],
    ]),
    grooming: category('护理用品', '#476c8f', '#e7eff8', 'cat', [
      ['brush', '软毛刷'], ['comb', '排梳'], ['wipes', '宠物湿巾'], ['clippers', '指甲剪'],
    ]),
    feeding: category('喂食用品', '#54734c', '#e9f0d8', 'cat', [
      ['food-bowl', '食盆'], ['water-bowl', '水碗'], ['can', '猫罐头'], ['food-bag', '粮袋'],
    ]),
    linens: category('猫用织物', '#7c5790', '#f2e5f5', 'cat', [
      ['towel', '擦爪方巾'], ['blanket', '小毯子'], ['pillow', '布圆枕'], ['hammock', '棉布吊床'],
    ]),
  };

  const { spriteHeight, shapeFor, covers } = typeof module === 'object' && module.exports
    ? require('./sprite-geometry.js')
    : window.WindowNookGeometry;
  const expansion = typeof module === 'object' && module.exports
    ? require('./scenes-expansion.js')
    : (window.WindowNookExpansion ?? []);
  const propVariants = typeof module === 'object' && module.exports
    ? require('./prop-variants.js')
    : window.WindowNookPropVariants;
  const newPropPoses = new Map();

  const upright = new Set([
    'mug', 'glass', 'bowl', 'food-bowl', 'water-bowl', 'can', 'food-bag',
    'honey', 'soy', 'jam', 'salt', 'mill', 'spice', 'oil', 'herbs',
  ]);

  // Areas follow the visible furniture planes. Each entry gives left/right X, the sloping
  // back/front edges at those Xs, its share of the two layouts, optional side edges and width limit.
  const rooms = [
    {
      id: 'kitchen', title: '阳光厨房', art: 'kitchen/room.jpg', color: '#f4e5c6',
      boardSeeds: { casual: 26878 },
      mainAreas: [1, 2, 3],
      mainOutline: [[2.5, 43], [20, 35], [30, 36], [95.5, 50], [95.5, 59], [86, 68], [2.5, 53]],
      types: ['produce', 'dishes', 'baking', 'seasonings'],
      areas: [
        [45, 92, 21, 24.8, 23.4, 27.6, 12, 18, [41.5, 96.6]], // wall shelf
        [6, 38, 45.5, 38.7, 52.6, 58.3, 15, 23], // left counter
        [37, 79, 41, 46, 58.5, 66.2, 23, 33], // long worktop
        [79, 94, 47, 48.6, 64.9, 60.3, 12, 17], // worktop corner
        [9, 29, 72.3, 72, 78, 77.5, 8, 12, [7.2, 31.8]], // stool
        [34, 88, 89, 93, 94, 97, 10, 17], // foreground floor
      ],
    },
    {
      id: 'bedroom', title: '午后卧室', art: 'bedroom/room.jpg', color: '#f5dfd2',
      boardSeeds: { challenge: 10754 },
      mainAreas: [2],
      mainOutline: [[26, 57], [33, 46], [52, 35], [67, 31], [94, 34], [96.5, 40], [97, 65], [32, 68.5]],
      types: ['clothes', 'books', 'devices', 'accessories'],
      areas: [
        [27, 51, 24, 22.4, 28.6, 26.1, 12, 17, [23.8, 53.7]], // bedside cabinet
        [7, 17.5, 55, 58, 65.3, 62.7, 12, 18, [1.8, 20.4]], // low dresser
        [34, 93, 47, 34, 65, 65.1, 30, 46, [29, 98]], // quilt
        [46, 89, 76.7, 70.4, 84, 79.6, 17, 25, [42.5, 95.8]], // bench
        [25, 39, 80.7, 87, 93, 95.3, 9, 14], // floor beside the bed
      ],
    },
    {
      id: 'cat-nook', title: '猫咪的角落', art: 'cat/room.jpg', color: '#e9eacb',
      boardSeeds: { challenge: 49935 },
      mainAreas: [3],
      mainOutline: [[5, 63], [14, 55], [32, 53], [49, 55], [59, 62], [59, 70], [48, 77], [21, 80], [8, 74]],
      types: ['toys', 'grooming', 'feeding', 'linens'],
      areas: [
        [13.3, 25.3, 9.2, 9.3, 11.1, 11.3, 5, 7, [10.5, 28], 7], // top basket
        [8, 34, 30, 36.2, 34.5, 38.2, 12, 16, [5.7, 36.7]], // cat tree platform
        [77, 94, 42, 43, 46.3, 47.5, 10, 17, [74, 96.7]], // feeding bench
        [10, 55, 58, 56, 74.5, 75.4, 18, 27, [5, 60]], // floor mat
        [53, 92, 79.3, 74.3, 87.8, 83.8, 15, 23, [48.6, 95.9]], // toy tray
        [7, 88, 85, 90, 95, 96, 20, 30], // foreground floor
      ],
    },
  ];

  for (const { id, title, color, surfaces, mainSurfaces, groups, boardSeeds, fixtures = [] } of expansion) {
    for (const { id: type, label, ink, paper, variants } of groups) {
      TYPES[type] = category(label, ink, paper, id, variants.map(([key, name]) => [key, name]));
      for (const [key, , width, angle] of variants) newPropPoses.set(`${id}/${key}`, [width, angle]);
    }
    rooms.push({
      id, title, color, fixtures, boardSeeds, mainSurfaces, art: `${id}/room.jpg`,
      surfaces: [...surfaces, ...fixtures.map(fixture => fixture.surface)],
      types: groups.map(group => group.id),
    });
  }

  // Width and natural rotation keep the scale distinctions established for each sprite.
  const poses = {
    apple: [6.7, 0], carrot: [11.6, 25], lemon: [6.2, -12], eggplant: [10.8, 16], tomato: [6.3, 3], pepper: [7.1, 2],
    plate: [13.9, 10], mug: [7.6, 0], bowl: [9, 0], spoon: [10.8, -15], fork: [9.6, -13], glass: [6.1, 0],
    whisk: [12.2, 37], 'rolling-pin': [13, 9], spatula: [11.9, 34], cutter: [6.2, -13],
    honey: [6.6, 0], soy: [6.1, 0], jam: [6.9, 0], salt: [5.4, 0], mill: [5.7, 0], spice: [6, 0], oil: [6, 0], herbs: [5.8, 0],
    cardigan: [14.2, -13], shirt: [15.3, -12], socks: [8.1, 30], scarf: [14.6, 18], hoodie: [15.6, -14], shorts: [14.9, 17],
    'picture-book': [11.4, -12], storybook: [10.5, 13], journal: [11.8, 17], notebook: [11.5, 11],
    camera: [8.4, -7], controller: [9.9, -12], headphones: [9.4, 7], handheld: [9.2, -13], phone: [6.3, -21], remote: [7.6, 16],
    glasses: [8.1, 3], clip: [6.3, 6], headband: [7.9, 19], scrunchie: [6.6, -8], bow: [7, -10], bracelet: [6.2, 8], brooch: [5.9, -13], case: [7.3, 14],
    fish: [8.8, 11], mouse: [8.2, -12], ball: [5.7, 1], teaser: [11.8, 24], brush: [9.8, -15], comb: [8.8, 22], wipes: [8.8, -13], clippers: [7.6, -21],
    'food-bowl': [8.7, 0], 'water-bowl': [8.6, 0], can: [5.8, 0], 'food-bag': [9.5, 0],
    towel: [11.8, 10], blanket: [11.8, -10], pillow: [10.8, 5], hammock: [12.6, -16],
  };

  for (const [type, entry] of Object.entries(TYPES)) {
    entry.styles = propVariants?.categories[type] ?? entry.variants.map(([key, label]) => {
      const stem = `${entry.art}/${key}`;
      return [stem, label, stem];
    });
  }

  function spritePose(form) {
    const catalogPose = propVariants?.poses[form] ?? newPropPoses.get(form);
    if (catalogPose) return catalogPose;
    const key = form.slice(form.lastIndexOf('/') + 1);
    const [width, angle] = poses[key];
    return [width, upright.has(key) ? null : angle];
  }

  const difficulties = [
    { id: 'casual', label: '轻松', quantities: [30, 25, 25] },
    { id: 'challenge', label: '挑战', quantities: [30, 30, 30, 30] },
  ];
  const sizeNames = ['small', 'medium', 'large'];
  const sizeScale = { small: .77, medium: 1.01, large: 1.26 };
  const mainSurfaceScales = [1.18, 1.12, 1.06];

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  }

  function scatter(areas, difficultyIndex, random) {
    const placed = [];
    const spacing = difficultyIndex ? 5.5 : 8;
    for (const [area, bounds] of areas.entries()) {
      const [left, right, backLeft, backRight, frontLeft, frontRight, casual, challenge, sides, maxWidth = Infinity] = bounds;
      const quantity = difficultyIndex ? challenge : casual;
      const slope = (frontRight - frontLeft) / (right - left);
      for (let index = 0; index < quantity; index += 1) {
        let best;
        let bestScore = -Infinity;
        for (let attempt = 0; attempt < 31; attempt += 1) {
          const u = random();
          const v = random();
          const back = backLeft + (backRight - backLeft) * u;
          const front = frontLeft + (frontRight - frontLeft) * u;
          const x = left + (right - left) * u;
          const y = back + (front - back) * v;
          const distance = placed.reduce((min, point) => Math.min(min, Math.hypot(x - point.x, y - point.y)), spacing);
          const score = distance + random() * 1.5;
          if (score <= bestScore) continue;
          best = { area, x, y, depth: front - back, front, slope, sides, maxWidth };
          bestScore = score;
        }
        placed.push(best);
      }
    }
    return placed.sort((first, second) => first.y - second.y);
  }

  function fitToSurface(item, point) {
    const shape = shapeFor(item);
    const [left, right] = point.sides ?? [1.5, 98.5];
    const sideInset = .65;
    let minX = Infinity;
    let maxX = -Infinity;
    let frontmost = -Infinity;
    for (const [x, y] of shape.samples) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      frontmost = Math.max(frontmost, y - (x - item.x) * point.slope);
    }
    const dx = Math.max(left + sideInset - minX, Math.min(0, right - sideInset - maxX));
    const depthInset = Math.min(1.55, point.depth * .38);
    const dy = Math.min(0, point.front + dx * point.slope - depthInset - frontmost);
    return {
      ...item, x: item.x + dx, y: item.y + dy,
      shape: { ...shape, samples: shape.samples.map(([x, y]) => [x + dx, y + dy]) },
    };
  }

  function convexOutline(points) {
    const sorted = points.slice().sort(([x, y], [otherX, otherY]) => x - otherX || y - otherY);
    function chain(vertices) {
      const result = [];
      for (const point of vertices) {
        while (result.length > 1) {
          const [ax, ay] = result.at(-2);
          const [bx, by] = result.at(-1);
          if ((bx - ax) * (point[1] - ay) > (by - ay) * (point[0] - ax)) break;
          result.pop();
        }
        result.push(point);
      }
      return result.slice(0, -1);
    }
    return [...chain(sorted), ...chain(sorted.reverse())];
  }

  // Clip the set of legal anchors by one edge, shifted inward by the sprite's footprint.
  function clipPolygon(polygon, nx, ny, limit) {
    const result = [];
    for (const [index, a] of polygon.entries()) {
      const b = polygon[(index + 1) % polygon.length];
      const from = a[0] * nx + a[1] * ny - limit;
      const to = b[0] * nx + b[1] * ny - limit;
      if (from >= 0) result.push(a);
      if ((from >= 0) === (to >= 0)) continue;
      const t = from / (from - to);
      result.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return result;
  }

  function landingPolygon(outline, shape, footprint, yOffset, sideInset = 9.15) {
    let legal = outline;
    for (const [[x, y], [toX, toY]] of outline.map((point, index) => [point, outline[(index + 1) % outline.length]])) {
      const distance = Math.hypot(toX - x, toY - y);
      const nx = (y - toY) / distance;
      const ny = (toX - x) / distance;
      const inset = Math.min(...footprint.map(([px, py]) => nx * px + ny * py));
      legal = clipPolygon(legal, nx, ny, nx * x + ny * y - inset + .65);
      if (legal.length < 3) return [];
    }
    // Leave the silhouette inside the central frame, including the body of upright props.
    const left = Math.min(...shape.samples.map(([x]) => x));
    const right = Math.max(...shape.samples.map(([x]) => x));
    const top = Math.min(...shape.samples.map(([, y]) => y));
    const bottom = Math.max(...shape.samples.map(([, y]) => y));
    legal = clipPolygon(legal, 1, 0, sideInset - left);
    legal = clipPolygon(legal, -1, 0, right - (100 - sideInset));
    legal = clipPolygon(legal, 0, 1, 1.25 + yOffset - top);
    return clipPolygon(legal, 0, -1, bottom - yOffset - 97.6);
  }

  function insideOutline([x, y], polygon) {
    return polygon.every(([ax, ay], index) => {
      const [bx, by] = polygon[(index + 1) % polygon.length];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-8;
    });
  }

  function nearestAnchor(point, polygon) {
    if (insideOutline(point, polygon)) return point;
    const [x, y] = point;
    let best;
    let bestDistance = Infinity;
    for (const [[ax, ay], [bx, by]] of polygon.map((a, i) => [a, polygon[(i + 1) % polygon.length]])) {
      const dx = bx - ax;
      const dy = by - ay;
      const lengthSquared = dx * dx + dy * dy;
      if (!lengthSquared) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / lengthSquared));
      const px = ax + t * dx;
      const py = ay + t * dy;
      const distance = (x - px) ** 2 + (y - py) ** 2;
      if (distance < bestDistance) {
        best = [px, py];
        bestDistance = distance;
      }
    }
    return best;
  }

  function projectFootprint(item, width, angle, upright) {
    const shape = shapeFor({ ...item, x: 0, y: 0, width, angle });
    const bottom = Math.max(...shape.samples.map(([, y]) => y));
    const yOffset = upright ? bottom : 0;
    const footprint = upright
      ? shape.samples.filter(([, y]) => y >= bottom - Math.max(.65, shape.height * .17)).map(([x, y]) => [x, y - yOffset])
      : shape.samples;
    return { shape, footprint, yOffset };
  }

  function enlargeOnSurface(item, outline, sideInset) {
    for (const scale of mainSurfaceScales) {
      const width = item.width * scale;
      const { shape, yOffset, footprint } = projectFootprint(item, width, item.angle, item.upright);
      const legal = landingPolygon(outline, shape, footprint, yOffset, sideInset);
      if (legal.length < 3) continue;
      const [x, baseY] = nearestAnchor([item.x, item.baseY], legal);
      const y = baseY - yOffset;
      return { ...item, x, y, baseY, width, shape: { ...shape, samples: shape.samples.map(([sx, sy]) => [sx + x, sy + y]) } };
    }
    return item;
  }

  function chooseAnchor(polygon, shape, yOffset, upright, item, placed, random) {
    const left = Math.min(...polygon.map(([x]) => x));
    const top = Math.min(...polygon.map(([, y]) => y));
    const right = Math.max(...polygon.map(([x]) => x));
    const bottom = Math.max(...polygon.map(([, y]) => y));
    const center = polygon.reduce(([sx, sy], [x, y]) => [sx + x / polygon.length, sy + y / polygon.length], [0, 0]);
    let best;
    for (let attempt = 0; attempt < 35; attempt += 1) {
      const [x, baseY] = attempt === 0 ? center : [left + (right - left) * random(), top + (bottom - top) * random()];
      if (!insideOutline([x, baseY], polygon)) continue;
      const y = baseY - yOffset;
      let space = 11;
      let congestion = 0;
      for (const other of placed) {
        const dx = x - other.x;
        const dy = y - other.y;
        const distance = Math.hypot(dx, dy);
        const same = item.sprite === other.sprite;
        space = Math.min(space, distance - (same && distance < 12 ? 2 : 0));
        const horizontal = dx / (shape.radiusX + other.shape.radiusX + 1.25);
        const vertical = dy / (shape.radiusY + other.shape.radiusY + 1.25);
        const overlap = Math.max(0, 1 - horizontal ** 2 - vertical ** 2);
        congestion += overlap ** 2 * (same ? 1.4 : 1);
      }
      const score = space * .72 - congestion * 7 + random() * 1.6
        - Math.hypot(x - center[0], baseY - center[1]) * .025;
      if (!best || score > best.score) best = { x, y, baseY, score, upright };
    }
    return best;
  }

  function dressSurfaces(room, props, difficultyIndex, random) {
    const placed = [];
    const surfaces = room.surfaces.slice().sort((a, b) => Number(b.flatOnly) - Number(a.flatOnly) || a.scale - b.scale);
    for (const surface of surfaces) {
      const outline = convexOutline(surface.outline);
      for (let slot = 0; slot < surface.counts[difficultyIndex]; slot += 1) {
        let fitted;
        let options = 0;
        for (const [index, { priority, pose, ...item }] of props.entries()) {
          const [baseWidth, baseAngle] = pose;
          const upright = baseAngle === null;
          if (upright && surface.flatOnly) continue;
          const perspective = .37 + .57 * surface.scale;
          const width = baseWidth * perspective * (difficultyIndex ? .81 : .92) *
            sizeScale[item.size] * (.98 + random() * .04);
          const angle = upright ? 0 : baseAngle * .62 + (random() - .5) * 28;
          const { shape, yOffset, footprint } = projectFootprint(item, width, angle, upright);
          const legal = landingPolygon(outline, shape, footprint, yOffset);
          if (legal.length < 3) continue;
          const landing = chooseAnchor(legal, shape, yOffset, upright, item, placed, random);
          if (!landing) continue;
          const score = landing.score - index * .15 + (surface.scale <= .72 ? -.8 : .7) * (sizeScale[item.size] - 1);
          if (!fitted || score > fitted.score) {
            fitted = { ...item, ...landing, width, angle, shape, score, index, surface: surface.id };
          }
          options += 1;
          if (options === 3) break;
        }
        if (!fitted) throw Error(`No prop fits in ${room.id}/${surface.id} at slot ${slot + 1}`);
        const { index, shape, score, ...item } = fitted;
        props.splice(index, 1);
        placed.push({
          ...item,
          shape: { ...shape, samples: shape.samples.map(([sx, sy]) => [sx + item.x, sy + item.y]) },
        });
      }
    }
    const outlines = new Map();
    for (const group of room.mainSurfaces) {
      const outline = convexOutline(surfaces.filter(surface => group.includes(surface.id)).flatMap(surface => surface.outline));
      for (const id of group) outlines.set(id, outline);
    }
    return placed.map(item => outlines.has(item.surface) ? enlargeOnSurface(item, outlines.get(item.surface)) : item)
      .sort((a, b) => a.baseY - b.baseY);
  }

  function buildBoard(room, roomIndex, types, difficulty, difficultyIndex) {
    const defaultSeed = 7591 + roomIndex * 607 + difficultyIndex * 413;
    const random = seededRandom(room.boardSeeds?.[difficulty.id] ?? defaultSeed);
    const points = room.surfaces ? null : scatter(room.areas, difficultyIndex, random);
    const props = types.flatMap((type, typeIndex) => {
      const { styles } = TYPES[type];
      return Array.from({ length: difficulty.quantities[typeIndex] }, (_, index) => {
        const remainingIndex = index - styles.length;
        const variantIndex = remainingIndex < 0 ? index
          : (remainingIndex + roomIndex * 3 + typeIndex * 2 + difficultyIndex * 8) % styles.length;
        const [sprite, label, form] = styles[variantIndex];
        const size = sizeNames[(variantIndex + Math.floor(index / styles.length) + difficultyIndex) % sizeNames.length];
        return {
          id: `${room.id}-${type}-${index + 1}`, label, type, size, sprite, form,
          pose: spritePose(form), priority: random(),
        };
      });
    }).sort((first, second) => first.priority - second.priority);
    const mainOutline = room.mainOutline && convexOutline(room.mainOutline);
    const drawOrder = room.surfaces ? dressSurfaces(room, props, difficultyIndex, random) : points.map(point => {
      const scale = difficultyIndex ? .75 : .86;
      const fits = props.findIndex(prop => prop.pose[0] * scale * sizeScale[prop.size] <= point.maxWidth);
      const [{ pose: [baseWidth, baseAngle], priority, ...prop }] = props.splice(Math.max(0, fits), 1);
      const width = Math.min(point.maxWidth, baseWidth * scale * sizeScale[prop.size]) * (.98 + random() * .04);
      const standsOnBase = baseAngle === null;
      const angle = standsOnBase ? 0 : baseAngle + (random() - .5) * 38;
      const height = spriteHeight(prop.form, width);
      const y = point.y - (standsOnBase ? height * .48 : 0);
      const landed = fitToSurface({ ...prop, x: point.x, y, width, angle, upright: standsOnBase, area: point.area }, point);
      const baseY = standsOnBase ? Math.max(...landed.shape.samples.map(([, sy]) => sy)) : landed.y;
      landed.baseY = baseY;
      const enlarged = room.mainAreas.includes(point.area) ? enlargeOnSurface(landed, mainOutline, 2.15) : landed;
      return { ...enlarged, depth: point.y + enlarged.baseY - baseY };
    }).sort((first, second) => first.depth - second.depth);
    for (const [index, item] of drawOrder.entries()) {
      item.layer = index + 1;
      item.blockers = drawOrder.slice(index + 1).filter(upper => covers(upper, item)).map(upper => upper.id).reverse();
    }
    const items = Object.fromEntries(drawOrder.map(item => [item.id, item]));
    return { items, drawOrder };
  }

  function makeLevel(room, roomIndex, difficulty, difficultyIndex) {
    const { id, title, art, color, fixtures = [] } = room;
    const types = room.types.slice(0, difficulty.quantities.length);
    const orderTotals = Object.fromEntries(types.map((type, index) => [type, difficulty.quantities[index] / ITEMS_PER_ORDER]));
    const itemCount = difficulty.quantities.reduce((total, quantity) => total + quantity, 0);
    let board;
    const getBoard = () => (board ??= buildBoard(room, roomIndex, types, difficulty, difficultyIndex));
    return {
      id, title, art, color, fixtures, types, orderTotals, difficultyIndex, difficulty, itemCount, furnished: Boolean(room.surfaces),
      get items() { return getBoard().items; },
      get drawOrder() { return getBoard().drawOrder; },
    };
  }

  const LEVELS = difficulties.flatMap((difficulty, difficultyIndex) =>
    rooms.map((room, roomIndex) => makeLevel(room, roomIndex, difficulty, difficultyIndex)));

  const api = { TYPES, LEVELS, ITEMS_PER_ORDER, seededRandom };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.WindowNookLevels = api;
}());
