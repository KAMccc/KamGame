(function () {
  'use strict';

  function group(id, label, ink, paper, variants) {
    return { id, label, ink, paper, variants };
  }

  function surface(id, casual, challenge, scale, outline, flatOnly = false) {
    return { id, counts: [casual, challenge], scale, outline, flatOnly };
  }

  const fixturePlanes = {
    'lilac-shelf': [[.055, .20], [.095, .035], [.91, .035], [.965, .20], [.95, .375], [.05, .375]],
    'cream-shelf': [[.05, .20], [.09, .035], [.92, .035], [.965, .20], [.95, .375], [.045, .375]],
    'lilac-tray': [[.065, .595], [.115, .25], [.885, .25], [.945, .60], [.925, .66], [.075, .66]],
    'sage-tray': [[.065, .595], [.115, .24], [.89, .24], [.95, .60], [.935, .66], [.075, .66]],
  };

  function fixture(id, kind, x, y, width, height, casual, challenge, scale, flatOnly = false) {
    const outline = fixturePlanes[kind].map(([u, v]) => [x + width * u, y + height * v]);
    return { art: `furniture/${kind}.png`, x, y, width, height, surface: surface(id, casual, challenge, scale, outline, flatOnly) };
  }

  // Variant fields: sprite stem, display name, width, and resting angle. Null means upright.
  const expansion = [
    {
      id: 'journal', title: '周末手账角', color: '#f1e2ec',
      mainSurfaces: [['desktop']],
      boardSeeds: { challenge: 29112 },
      groups: [
        group('journals', '手账本', '#664a83', '#f0e5fa', [
          ['spiral', '紫色线圈手账', 11.8, 5], ['open', '摊开的手账', 14.4, 4],
          ['coral', '布面手账', 11.4, -7], ['pocket', '随身手账', 9.4, 7],
        ]),
        group('journal-tools', '文具', '#337068', '#e2f1e8', [
          ['pens', '彩色笔', 9.7, 23], ['stapler', '订书机', 8.7, 8],
          ['scissors', '小剪刀', 8.9, 22], ['eraser', '橡皮擦', 7.2, -8],
        ]),
        group('journal-stickers', '贴纸胶带', '#a05b38', '#fae8d7', [
          ['peach-tape', '桃色胶带', 7.5, 8], ['lilac-tape', '紫色胶带', 7.9, -7],
          ['flower-stickers', '花朵贴纸', 10.3, -15], ['star-stickers', '星星贴纸', 9.7, 12],
        ]),
        group('journal-photos', '照片', '#47688c', '#e5eefa', [
          ['mountains', '山景拍立得', 9.6, -12], ['sunset', '日落拍立得', 9.6, 13],
          ['flowers', '野花相片', 10, -8], ['photos', '一叠相片', 11.8, 5],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'lilac-shelf', 34, 3.5, 59, 18, 10, 14, 0.63),
        fixture('floor-tray', 'lilac-tray', 77.5, 86, 18, 12, 4, 6, 0.62, true),
      ],
      surfaces: [
        surface('tray', 3, 5, 0.64, [[45, 17], [58, 18.5], [66, 21], [64, 25], [44, 23]], true),
        surface('right-shelf', 5, 7, 0.63, [[69, 24.7], [95, 27], [96, 32.5], [69, 30.7]], true),
        surface('left-cubby', 4, 5, 0.59, [[19, 32.5], [37, 30.5], [37, 34.5], [19, 37]], true),
        surface('desktop', 43, 65, 0.81, [[14, 41], [84, 41], [90, 44], [94, 71], [92, 73], [8, 73], [9, 55]]),
        surface('rug', 11, 18, 0.76, [[8, 92], [18, 89], [37, 84.5], [42, 92], [39, 97], [8, 97]], true),
      ],
    },
    {
      id: 'vanity', title: '出门前的梳妆台', color: '#f7dfdc',
      mainSurfaces: [['left-desk'], ['right-desk'], ['front-desk']],
      boardSeeds: { casual: 42164 },
      groups: [
        group('makeup', '彩妆', '#963f59', '#ffe2e9', [
          ['lipstick', '珊瑚口红', 7.6, null], ['compact', '粉饼盒', 9.6, -8],
          ['palette', '眼影盘', 10.1, 8], ['blush-brush', '腮红刷', 9.5, 23],
        ]),
        group('vanity-care', '护肤', '#725587', '#f0e7fb', [
          ['lotion', '紫色乳液', 7.3, null], ['toner', '爽肤水', 7, null],
          ['face-cream', '面霜罐', 7.7, null], ['mist', '保湿喷雾', 6.7, null],
        ]),
        group('hair-accessories', '发饰', '#a1623f', '#fde9d3', [
          ['hair-clip', '花朵发夹', 8.2, 14], ['scrunchie', '布发圈', 8.6, 8],
          ['comb', '玳瑁梳', 10.7, 20], ['hairband', '薄荷绿发箍', 9.8, -10],
        ]),
        group('vanity-jewels', '首饰', '#548075', '#e3f0e7', [
          ['pearls', '珍珠手链', 8.2, 8], ['necklace', '蓝宝石项链', 9.4, -12],
          ['earrings', '金色耳钉', 7.2, 8], ['brooch', '紫叶胸针', 7.4, -12],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'cream-shelf', 70, 12, 27, 13, 7, 10, 0.71),
      ],
      surfaces: [
        surface('riser', 4, 5, 0.75, [[69, 31], [79, 29], [87, 32], [87, 35], [77, 36], [69, 34]]),
        surface('left-desk', 13, 20, 0.87, [[9, 43], [27, 35], [35, 38], [36, 52], [12, 52]]),
        surface('right-desk', 13, 20, 0.87, [[47, 38], [62, 37], [88, 39], [94, 47], [94, 53], [48, 51]]),
        surface('front-desk', 20, 33, 0.9, [[10, 48], [94, 49], [93, 60], [86, 66], [20, 66], [9, 60]]),
        surface('seat', 12, 17, 0.8, [[28, 77], [39, 72], [62, 72], [71, 77], [70, 84], [28, 84]]),
        surface('rug-left', 5, 7, 0.77, [[16, 90], [24, 88], [36, 89], [42, 96], [16, 97]], true),
        surface('rug-right', 6, 8, 0.77, [[59, 91], [68, 88], [78, 92], [80, 97], [56, 97]], true),
      ],
    },
    {
      id: 'greenhouse', title: '雨后的阳台花房', color: '#e7ebcf',
      mainSurfaces: [['counter-left'], ['counter-right'], ['rug']],
      groups: [
        group('potted-plants', '小盆栽', '#46714e', '#e5f0d9', [
          ['succulent', '多肉盆栽', 8.6, null], ['geranium', '天竺葵花盆', 9.2, null],
          ['strawberry', '草莓苗', 9.1, null], ['violet', '紫罗兰花盆', 9.2, null],
        ]),
        group('garden-tools', '园艺工具', '#687744', '#f0f0ce', [
          ['watering-can', '浇水壶', 10, null], ['trowel', '园艺铲', 9.7, 20],
          ['shears', '修枝剪', 9.7, 16], ['glove', '园艺手套', 9.4, -8],
        ]),
        group('garden-seeds', '种子肥料', '#a25f3f', '#fae9d5', [
          ['carrot-seeds', '胡萝卜种子', 8.3, 12], ['daisy-seeds', '雏菊种子', 8.6, -11],
          ['fertilizer', '肥料罐', 7.7, null], ['plant-food', '营养肥袋', 8.3, null],
        ]),
        group('garden-pots', '花盆配件', '#5c6e87', '#e4edf5', [
          ['terracotta', '陶花盆', 8.3, null], ['planter', '奶油白花盆', 8.6, null],
          ['saucer', '花盆托盘', 9.6, -5], ['labels', '木质植物牌', 8.8, 17],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'cream-shelf', 51, 16, 44, 12, 8, 12, 0.83),
      ],
      surfaces: [
        surface('window-shelf', 6, 8, 0.81, [[8, 27], [46, 21.5], [50, 22], [50, 24.7], [8, 30]]),
        surface('counter-left', 21, 31, 0.86, [[8, 42], [37, 36], [56, 34], [61, 46], [57, 49], [8, 59]]),
        surface('counter-right', 14, 22, 0.88, [[56, 35], [62, 33], [94, 40], [94, 48], [88, 54], [66, 49], [55, 45]]),
        surface('rug', 23, 35, 0.89, [[13, 79], [62, 70], [69, 73], [80, 84], [79, 87], [21, 95], [16, 88]]),
        surface('floor', 8, 12, 0.84, [[69, 90], [91, 86], [93, 94], [93, 97], [62, 97]], true),
      ],
    },
    {
      id: 'dessert', title: '打烊前的甜品店', color: '#f7dfde',
      mainSurfaces: [['worktop']],
      groups: [
        group('sweets', '甜品', '#a05163', '#ffe3e5', [
          ['cake', '草莓蛋糕', 9.1, null], ['doughnut', '甜甜圈', 8.2, -8],
          ['tart', '蓝莓挞', 8.2, null], ['macarons', '马卡龙', 9.5, 9],
        ]),
        group('dessert-drinks', '饮品', '#3f756a', '#e1f0e4', [
          ['peach-juice', '桃汁', 7.3, null], ['carton', '果汁盒', 7.2, null],
          ['milk', '瓶装牛奶', 7.1, null], ['matcha', '冰抹茶', 7.9, null],
        ]),
        group('dessert-packaging', '包装', '#9a6642', '#faebd8', [
          ['cake-box', '外带蛋糕盒', 9.4, null], ['carry-bag', '纸提袋', 9.0, null],
          ['ribbon', '丝带卷', 7.8, -4], ['kraft-bag', '点心纸袋', 8.5, 13],
        ]),
        group('dessert-dishes', '餐具', '#416884', '#e8eff8', [
          ['teacup', '点心茶杯', 8.6, null], ['saucer', '花边小碟', 10.1, -5],
          ['fork', '甜品叉', 8.7, 22], ['spoon', '小茶匙', 8.3, 14],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'cream-shelf', 34, 6, 33, 14, 8, 10, 0.72),
      ],
      surfaces: [
        surface('back-counter', 5, 8, 0.81, [[35, 22], [44, 19.8], [62, 20.7], [65, 23.5], [65, 25.2], [34, 24.5]]),
        surface('worktop', 30, 50, 0.89, [[9, 36], [20, 33], [91, 39], [94, 44], [91, 57], [14, 51], [8, 49]]),
        surface('cart', 16, 22, 0.81, [[24, 72], [30, 68.5], [72, 71], [72, 74], [67, 79], [23, 76]]),
        surface('cart-shelf', 4, 8, 0.6, [[28, 81.5], [65, 83], [66, 88], [28, 86.5]], true),
        surface('floor-left', 7, 9, 0.81, [[8, 79], [17, 80], [23, 87], [29, 93], [35, 97], [8, 97]]),
        surface('floor-right', 10, 13, 0.81, [[78, 78], [93, 81], [94, 97], [68, 97], [73, 90]]),
      ],
    },
    {
      id: 'luggage', title: '明天出发的行李箱', color: '#efe1ed',
      mainSurfaces: [['open-case']],
      boardSeeds: { casual: 20412, challenge: 40112 },
      groups: [
        group('travel-clothes', '衣物', '#9a5a43', '#fae8d5', [
          ['shirt', '杏色短袖', 12.6, -10], ['polo', '紫色翻领衫', 12.8, 7],
          ['socks', '珊瑚短袜', 8.4, 23], ['scarf', '蓝白围巾', 11.7, 19],
        ]),
        group('travel-documents', '旅行证件', '#445a83', '#e6ecf8', [
          ['passport', '旅行护照', 9.5, -9], ['train-ticket', '火车票', 9.8, 12],
          ['case', '旅行证件包', 10.6, 8], ['boarding-cards', '登机牌', 11.2, -10],
        ]),
        group('travel-devices', '数码用品', '#5a6a87', '#ebecf9', [
          ['camera', '便携相机', 9.2, -8], ['charger', '旅行充电头', 7.4, 4],
          ['earbuds', '耳机盒', 8.2, 12], ['power-bank', '充电宝', 9.3, -10],
        ]),
        group('travel-toiletries', '洗漱用品', '#39756a', '#e1f0e9', [
          ['toothbrush', '软毛牙刷', 9.5, 21], ['toothpaste', '旅行牙膏', 8.4, -13],
          ['lotion', '旅行乳液', 7.5, null], ['wash-bag', '随身洗漱包', 10.1, 5],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'lilac-shelf', 36, 2.5, 35, 17, 8, 13, 0.64, true),
        fixture('floor-tray', 'lilac-tray', 32, 82.5, 37, 16, 9, 12, 0.71, true),
      ],
      surfaces: [
        surface('nightstand', 5, 5, 0.72, [[13.5, 17], [29, 12.5], [38, 15.5], [36, 18], [21, 22], [13, 19]]),
        surface('bench', 8, 11, 0.74, [[59, 17], [66, 13.5], [96, 20], [97, 24], [92, 26], [59, 20]], true),
        surface('open-case', 21, 34, 0.80, [[36, 48], [72, 55], [75, 59], [70, 70], [64, 75], [25, 69], [23, 65], [29, 52]]),
        surface('mat-left', 8, 12, 0.83, [[14, 40], [31, 39], [25, 48], [20, 58], [17, 65], [8, 62], [8, 48]], true),
        surface('mat-right', 9, 12, 0.83, [[81, 47], [94, 50], [94, 79], [84, 80], [76, 77], [78, 62]], true),
        surface('mat-front-left', 6, 10, 0.84, [[9, 80], [21, 83], [46, 88], [52, 95], [9, 96]], true),
        surface('mat-front-right', 6, 11, 0.87, [[69, 88], [81, 81], [94, 81], [94, 96], [55, 96]], true),
      ],
    },
    {
      id: 'beads', title: '午后的饰品手作铺', color: '#f5e3eb',
      mainSurfaces: [['desk-back', 'craft-mat']],
      groups: [
        group('craft-beads', '珠串', '#3e777d', '#e1f0ec', [
          ['mint-beads', '薄荷珠串', 9.6, -8], ['pearls', '白色珠串', 9.1, 12],
          ['rose-beads', '玫瑰圆珠', 8.7, 12], ['lilac-beads', '紫色切面珠', 8.9, -8],
        ]),
        group('craft-charms', '吊坠', '#8e6031', '#f9eacd', [
          ['star', '星星吊坠', 7.9, -11], ['moon', '月牙吊坠', 8.2, 10],
          ['teardrop', '水滴吊坠', 7.9, 8], ['heart', '爱心吊坠', 8.0, -6],
        ]),
        group('craft-ribbons', '线带', '#99536d', '#f8e2eb', [
          ['mint-ribbon', '薄荷丝带卷', 8.3, 2], ['rose-ribbon', '玫瑰缎带', 10.1, -9],
          ['thread', '棉线轴', 7.2, null], ['cord', '藏蓝棉绳', 9.5, 14],
        ]),
        group('craft-tools', '手作工具', '#675187', '#eee5f7', [
          ['pliers', '圆嘴钳', 10.3, 18], ['snips', '金色线剪', 8.8, -11],
          ['tweezers', '手作镊子', 9.1, 27], ['reamer', '珠孔工具', 9.0, 27],
        ]),
      ],
      fixtures: [
        fixture('wall-shelf', 'lilac-shelf', 33, 9, 32, 16, 8, 11, 0.61, true),
        fixture('floor-tray', 'lilac-tray', 79, 82, 20, 16, 5, 6, 0.66, true),
      ],
      surfaces: [
        surface('top-shelf', 4, 5, 0.62, [[67, 16], [75, 13.5], [92, 16], [92, 21], [67, 19]], true),
        surface('bottom-shelf', 4, 5, 0.59, [[67, 25], [73, 23.5], [92, 28], [92, 32], [68, 28]], true),
        surface('desk-back', 10, 17, 0.84, [[17, 32], [31, 24], [57, 28], [70, 34], [85, 34], [85, 40], [13, 40]]),
        surface('craft-mat', 34, 55, 0.89, [[13, 36], [82, 34], [89, 43], [94, 61], [92, 66], [9, 66], [7, 61], [9, 46]]),
        surface('stool', 9, 13, 0.72, [[51, 81], [55, 77], [67, 76], [74, 79], [76, 84], [73, 88], [50, 87]]),
        surface('floor', 6, 8, 0.71, [[36, 81], [48, 82], [48, 96], [34, 97], [32, 92]], true),
      ],
    },
    {
      id: 'picnic', title: '草地上的野餐', color: '#edf0c5',
      boardSeeds: { casual: 13080, challenge: 13469 },
      mainSurfaces: [['blanket-back', 'blanket-middle', 'blanket-front', 'blanket-lower-edge']],
      groups: [
        group('picnic-food', '食物', '#90652f', '#fbebca', [
          ['sandwich', '三明治', 10.3, -8], ['strawberries', '草莓', 8.0, 6],
          ['pear', '青梨', 8.3, null], ['snack', '独立小点心', 8.6, 10],
        ]),
        group('picnic-drinks', '饮品', '#406f88', '#e1eff7', [
          ['thermos', '保温壶', 8.5, null], ['water', '水壶', 7.7, null],
          ['cranberry', '莓果果汁', 7.4, null], ['peach', '桃子果汁', 7.6, null],
        ]),
        group('picnic-dishes', '餐具', '#a35d52', '#f8e4d9', [
          ['plate', '野餐盘', 11.7, 7], ['cup', '粉色杯子', 8.7, null],
          ['fork', '木叉', 9.5, 24], ['spoon', '木匙', 9.5, -12],
        ]),
        group('picnic-extras', '野餐小物', '#6d5484', '#f0e7f6', [
          ['camera', '野餐相机', 9.5, -6], ['book', '便携读物', 10.8, 10],
          ['napkin', '格纹餐巾', 11.2, -14], ['photos', '拍立得相片', 9.5, 13],
        ]),
      ],
      fixtures: [
        fixture('picnic-tray', 'sage-tray', 34, 15, 29, 15, 7, 12, 0.83),
      ],
      surfaces: [
        surface('board', 8, 10, 0.77, [[61, 23], [66, 19], [77, 20], [91, 24], [90, 28], [76, 30], [61, 26]]),
        surface('blanket-back', 14, 22, 0.86, [[18, 35], [40, 34], [93, 42], [95, 51], [15, 48]]),
        surface('blanket-middle', 18, 25, 0.91, [[10, 48], [94, 49], [93, 64], [9, 62]]),
        surface('blanket-front', 17, 24, 0.91, [[8, 62], [93, 63], [90, 81], [75, 92], [26, 90], [8, 85]]),
        surface('grass-left', 4, 6, 0.75, [[10, 31], [28, 30], [23, 35], [13, 41], [8, 40]], true),
        surface('blanket-lower-edge', 5, 8, 0.76, [[25, 83], [75, 83], [84, 85], [78, 90], [63, 93], [28, 89]], true),
        surface('grass-back', 7, 13, 0.84, [[66, 6], [91, 8], [94, 17], [69, 17]]),
      ],
    },
  ];

  if (typeof module === 'object' && module.exports) module.exports = expansion;
  else window.WindowNookExpansion = expansion;
}());
