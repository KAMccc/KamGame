export const names = ['橘猫', '暹罗猫', '奶牛猫', '布偶猫'];
export const artNames = [
  ['肉垫直拳', '双爪撼地', '火轮三撞', '升龙坠击', '大橘压顶'],
  ['轻爪快拍', '破空重扑', '纸鱼三连', '月影分身', '星河神爪'],
  ['喵喵发球', '强力扣杀', '弹射三连', '闪电回旋', '超级世界波'],
  ['小熊出击', '熊熊飞扑', '玩偶连击', '梦境游行', '巨熊抱抱'],
];
export const labels = ['2–3', '4–5', '6–7', '8–9', '10+'],
  tierSizes = [3, 5, 7, 9, 12];
export const marks = [
  [[225], [465], [347, 574, 826], [382, 956], [1530]],
  [[220], [468], [525, 728, 960], [467, 693, 910, 1196], [1560]],
  [[344], [645], [355, 673, 991], [381, 624, 867, 1190], [1560]],
  [[335], [645], [501, 710, 961], [454, 686, 918, 1150], [1550]],
];
export const durations = [
  [660, 1030, 1200, 1410, 2250],
  [635, 1040, 1290, 1560, 2240],
  [844, 1280, 1370, 1610, 2270],
  [859, 1400, 1450, 1660, 2450],
];
// Canonical idle pose anchor for each cat. Idle and every attack's final
// recovery frame settle to this screen-space landing point.
export interface HomePose {
  x: number;
  y: number;
  scale: number;
}
export const homePoses: HomePose[] = [
  { x: 123, y: 344, scale: 1 },
  { x: 121, y: 344, scale: 1 },
  { x: 121, y: 344, scale: 1 },
  { x: 121, y: 344, scale: 1 },
];
export const colors = ['#b34420', '#245e89', '#237150', '#a13264'];
