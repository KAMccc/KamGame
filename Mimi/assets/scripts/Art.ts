import type { MapleImageName } from './MapleUI';
import type { LaunchImageName } from './LaunchUI';

export const artNames = [
  'parade',
  'embrace',
  'icons',
  'finals',
  'poses2',
  'ink',
  'idle',
  'ready',
  'bat',
  'down',
  'hop',
  'ball',
  'hug',
  'push',
  'run',
  'bear',
  'pic',
  'ginger',
  'atlas',
  'wash',
  'sunset',
  'garden',
  'homebg',
  'homehud',
  'homeplay',
  'homenav',
  'levelPieces',
] as const;
export type ArtKey = (typeof artNames)[number];
export type Art = Record<ArtKey, HTMLImageElement> &
  Partial<Record<MapleImageName | LaunchImageName, HTMLImageElement>>;
