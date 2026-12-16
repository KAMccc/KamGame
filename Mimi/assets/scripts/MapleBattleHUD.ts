import {
  _decorator,
  Button,
  Color,
  Component,
  Label,
  Node,
  Sprite,
  SpriteFrame,
  UITransform,
  UIOpacity,
} from 'cc';
import type { GardenLayout } from './GardenLayout';
import type { LevelRun } from './Levels';
import {
  MAPLE_GOAL_Y,
  MAPLE_TOOL_X,
  MAPLE_TOOLS_CENTER,
} from './MapleLayout';
import {
  MAPLE_TOOL_HINTS,
  mapleDamageGeometry,
  mapleFishGeometry,
  mapleGardenGeometry,
  mapleGoalHint,
  mapleGoalStatus,
  type MapleGoalStatus,
} from './MapleUI';

const { ccclass } = _decorator;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const TOAST_MS = 2400;

export interface MapleHudState {
  s: { b: number[]; hp: number; max: number; moves: number; round?: number };
  stock: number[];
  tool: number;
  target: number;
  paused: boolean;
  won: boolean;
  over: string;
  sound: boolean;
  soundOn?: boolean;
  now: number;
  ultimate?: boolean;
  level?: LevelRun;
  levelProgress?: any;
}

interface GardenNodes {
  group: Node;
  branches: Record<string, { node: Node; size: UITransform | null; sprite: Sprite | null }>;
  items: { node: Node; size: UITransform | null; sprite: Sprite | null }[];
  kind: 'boxes' | 'ice';
}
interface ToolNodes {
  node: Node;
  glow: Node | null;
  icon: Sprite | null;
  count: Label | null;
}
interface FishNodes {
  node: Node;
  sprite: Sprite | null;
  wave: Node | null;
  size: UITransform | null;
}

// Native Cocos component on BattleHUD.prefab. Top bar, goal strip, five target
// layouts and the four-tool bar are prefab nodes; this controller only mirrors
// settled Session/LevelRun data, swaps existing frames and moves existing
// nodes. No node is created per frame and no damage is re-applied here.
@ccclass('MapleBattleHUD')
export class MapleBattleHUD extends Component {
  private nodes: Record<string, Node> = {};
  private frames: Record<string, SpriteFrame | null> = {};
  private onAction?: (name: string, value?: number) => void;
  private bound = false;
  private state?: MapleHudState;

  private boxes?: GardenNodes;
  private ice?: GardenNodes;
  private fishGroup?: Node;
  private fish: FishNodes[] = [];
  private damageGroup?: Node;
  private bonusGroup?: Node;
  private bonusFish: FishNodes[] = [];
  private tools: ToolNodes[] = [];
  private roundLabel?: Label;
  private movesNum?: Label;
  private damageLabel?: Label;
  private bonusLabel?: Label;
  private bonusCheck?: Node;
  private bonusStar?: Node;
  private fill?: Sprite;
  private flameTail?: Node;
  private paw?: Node;
  private monster?: Node;
  private fullSparkA?: Node;
  private fullSparkB?: Node;
  private muteIcon?: Node;
  private muteOffIcon?: Node;
  private toastRoot?: Node;
  private toastLabel?: Label;
  private toastOpacity?: UIOpacity | null;

  private cache: Record<string, string> = {};
  private toast = '';
  private toastUntil = 0;
  private now = 0;
  private dt = 0;
  private ready = false;

  private lastKind = '';
  private lastRun = -1;
  private lastTotal = -1;
  private displayRatio = 0;
  private prevDone = 0;
  private popStart: number[] = [];
  private prevFishActive: boolean[] = [];
  private fishCatchStart: number[] = [];
  private fishReady = false;
  private prevBonusGot = false;
  private bonusStarStart = -1;
  private bonusFishPrev: boolean[] = [];
  private bonusFishStart: number[] = [];
  private bonusFishReady = false;

  protected onLoad() {
    this.collect(this.node);
    this.boxes = this.makeGarden('boxes', 'Box', 'BoxesGroup');
    this.ice = this.makeGarden('ice', 'Ice', 'IceGroup');
    this.fishGroup = this.nodes.FishGroup || null;
    for (let i = 0; i < 4; i++) {
      const node = this.nodes['Fish' + i];
      if (node)
        this.fish.push({
          node,
          sprite: node.getComponent(Sprite),
          wave: this.nodes['Wave' + i] || null,
          size: node.getComponent(UITransform),
        });
    }
    this.damageGroup = this.nodes.DamageGroup || null;
    this.bonusGroup = this.nodes.BonusGroup || null;
    for (let i = 0; i < 4; i++) {
      const node = this.nodes['BonusFish' + i];
      if (node) this.bonusFish.push({ node, sprite: node.getComponent(Sprite), wave: null, size: node.getComponent(UITransform) });
    }
    this.roundLabel = this.nodes.RoundLabel?.getComponent(Label) || null;
    this.movesNum = this.nodes.MovesNum?.getComponent(Label) || null;
    this.damageLabel = this.nodes.DamageLabel?.getComponent(Label) || null;
    this.bonusLabel = this.nodes.BonusLabel?.getComponent(Label) || null;
    this.bonusCheck = this.nodes.BonusCheck || null;
    this.bonusStar = this.nodes.BonusStar || null;
    this.fill = this.nodes.BarFill?.getComponent(Sprite) || null;
    this.flameTail = this.nodes.FlameTail || null;
    this.paw = this.nodes.Paw || null;
    this.monster = this.nodes.Monster || null;
    this.fullSparkA = this.nodes.FullSparkA || null;
    this.fullSparkB = this.nodes.FullSparkB || null;
    this.muteIcon = this.nodes.MuteIcon || null;
    this.muteOffIcon = this.nodes.MuteOffIcon || null;
    this.toastRoot = this.nodes.ToastRoot || null;
    this.toastLabel = this.nodes.ToastLabel?.getComponent(Label) || null;
    this.toastOpacity = this.toastRoot?.getComponent(UIOpacity) || null;
    for (let i = 0; i < 4; i++) {
      const node = this.nodes['Tool' + i];
      if (node)
        this.tools.push({
          node,
          glow: this.nodes['ToolGlow' + i] || null,
          icon: this.nodes['ToolIcon' + i]?.getComponent(Sprite) || null,
          count: this.nodes['Count' + i]?.getComponent(Label) || null,
        });
    }
    const names = [
      'TplBox', 'TplFlower', 'TplIce', 'TplSprout', 'TplFishBlue', 'TplFishGold',
      'TplTool0On', 'TplTool0Off', 'TplTool1On', 'TplTool1Off', 'TplTool2On', 'TplTool2Off',
      'TplTool3On', 'TplTool3Off',
    ];
    for (const name of names) {
      const sprite = this.nodes[name]?.getComponent(Sprite);
      this.frames[name.replace(/^Tpl/, '')] = sprite?.spriteFrame || null;
    }
    if (this.fill) {
      this.fill.type = Sprite.Type.FILLED;
      this.fill.fillType = Sprite.FillType.HORIZONTAL;
      this.fill.fillStart = 0;
    }
    if (this.toastRoot) this.toastRoot.active = false;
    this.hideAllGroups();
    this.ready = true;
    if (this.onAction) this.attach();
  }

  private makeGarden(kind: 'boxes' | 'ice', prefix: string, groupName: string): GardenNodes {
    const group = this.nodes[groupName];
    const branches: GardenNodes['branches'] = {};
    for (let r = 0; r < 2; r++) {
      for (const piece of ['Left', 'Mid', 'Right']) {
        const name = prefix + 'Branch' + r + piece;
        const node = this.nodes[name];
        if (node) branches[r + piece] = { node, size: node.getComponent(UITransform), sprite: node.getComponent(Sprite) };
      }
    }
    const items: GardenNodes['items'] = [];
    for (let i = 0; i < 18; i++) {
      const node = this.nodes[prefix + 'Item' + String(i + 1).padStart(2, '0')];
      if (node) items.push({ node, size: node.getComponent(UITransform), sprite: node.getComponent(Sprite) });
    }
    return { group, branches, items, kind };
  }

  private hideAllGroups() {
    for (const group of [this.boxes?.group, this.ice?.group, this.fishGroup, this.damageGroup]) {
      if (group) group.active = false;
    }
  }

  private collect(root: Node) {
    const visit = (node: Node) => {
      if (node !== root) this.nodes[node.name] = node;
      for (const child of node.children) visit(child);
    };
    visit(root);
  }

  private bindClick(name: string, handler: () => void) {
    const node = this.nodes[name];
    if (node) node.on(Button.EventType.CLICK, handler, this);
  }

  bind(onAction: (name: string, value?: number) => void) {
    this.onAction = onAction;
    if (this.ready) this.attach();
  }

  private attach() {
    if (this.bound || !this.ready) return;
    this.bound = true;
    this.bindClick('PauseButton', () => this.onAction?.('pause'));
    this.bindClick('MuteButton', () => this.onAction?.('mute'));
    this.bindClick('GoalHit', () => {
      const run = this.state?.level;
      if (run && this.state) this.showToast(mapleGoalHint(run.index, run, this.state.s));
    });
    for (let i = 0; i < 4; i++) {
      this.bindClick('Tool' + i, () => {
        const stock = this.state?.stock?.[i] || 0;
        const wasSelected = this.state?.tool === i;
        this.onAction?.('tool', i);
        if (!stock) this.showToast('道具已用完');
        else if (i === 0) this.showToast('已重新打乱');
        else if (!wasSelected) this.showToast(MAPLE_TOOL_HINTS[i]);
      });
    }
  }

  place(g: GardenLayout) {
    this.node.setPosition(g.x - 260, 512 - g.y, 0);
    this.node.setScale(g.sx, g.sy, 1);
  }

  private setText(key: string, label: Label | null | undefined, value: string) {
    if (!label || this.cache[key] === value) return;
    this.cache[key] = value;
    label.string = value;
  }

  private setActive(node: Node | null | undefined, active: boolean) {
    if (node && node.active !== active) node.active = active;
  }

  private setFrame(sprite: Sprite | null | undefined, key: string) {
    const frame = this.frames[key];
    if (sprite && frame && sprite.spriteFrame !== frame) sprite.spriteFrame = frame;
  }

  private showToast(text: string) {
    this.toast = text;
    this.toastUntil = this.now + TOAST_MS;
  }

  private resetAnimations(status: MapleGoalStatus, runIndex: number) {
    this.lastKind = status.kind;
    this.lastRun = runIndex;
    this.lastTotal = status.total;
    this.prevDone = status.done;
    this.popStart = [];
    this.prevFishActive = [];
    this.fishCatchStart = [];
    this.fishReady = false;
    this.bonusFishPrev = [];
    this.bonusFishStart = [];
    this.bonusFishReady = false;
    this.prevBonusGot = status.bonusActive;
    this.bonusStarStart = -1;
    this.displayRatio = status.total ? clamp(status.done / status.total) : 0;
  }

  private syncTopBar(state: MapleHudState, run: LevelRun) {
    this.setText('round', this.roundLabel, '第 ' + (run.index + 1) + ' 关');
    const moves = state.s.moves;
    this.setText('moves', this.movesNum, String(moves));
    if (this.movesNum) {
      const low = moves <= 2;
      const key = low ? 'low' : 'normal';
      if (this.cache.movesColor !== key) {
        this.cache.movesColor = key;
        this.movesNum.color = low ? new Color(243, 67, 39, 255) : new Color(116, 46, 26, 255);
      }
    }
    this.setActive(this.muteIcon, state.sound);
    this.setActive(this.muteOffIcon, !state.sound);
  }

  private syncGarden(g: GardenNodes, status: MapleGoalStatus, now: number) {
    const geo = mapleGardenGeometry(status);
    for (const key of Object.keys(g.branches)) {
      const piece = g.branches[key];
      piece.node.active = false;
    }
    for (let r = 0; r < geo.rows.length; r++) {
      const row = geo.rows[r];
      const edge = 0.17;
      const endW = row.width * edge * 0.92;
      const midW = row.width - endW * 2;
      const endH = row.height * 0.965;
      for (const [piece, w, h, x] of [
        ['Left', endW, endH, 195 - row.width / 2 + endW / 2],
        ['Mid', midW, row.height, 195],
        ['Right', endW, endH, 195 + row.width / 2 - endW / 2],
      ] as const) {
        const item = g.branches[r + piece];
        if (!item) continue;
        item.node.active = true;
        if (item.size) item.size.setContentSize(w, h);
        item.node.setPosition(x, -(MAPLE_GOAL_Y + row.y), 0);
      }
    }
    for (let i = 0; i < g.items.length; i++) {
      const item = g.items[i];
      const slot = i < geo.items.length ? geo.items[i] : null;
      if (!slot) {
        item.node.active = false;
        continue;
      }
      item.node.active = true;
      const size = 44 * (slot.size / 36);
      if (item.size) item.size.setContentSize(size, size);
      item.node.setPosition(slot.x, -(MAPLE_GOAL_Y + slot.y), 0);
      item.node.angle = (slot.angle * 180) / Math.PI;
      this.setFrame(item.sprite, slot.done ? (geo.icy ? 'Sprout' : 'Flower') : geo.icy ? 'Ice' : 'Box');
      let pop = 1;
      const start = this.popStart[i];
      if (slot.done && start != null && start >= 0) {
        const p = clamp((now - start) / 360);
        if (p < 1) pop = 0.3 + ease(p) * 0.7 + Math.sin(p * Math.PI) * 0.18;
        else this.popStart[i] = -1;
      }
      item.node.setScale(pop, pop, 1);
    }
  }

  private syncFishGroup(status: MapleGoalStatus, now: number) {
    const slots = mapleFishGeometry(status);
    if (!this.fishReady) {
      for (let i = 0; i < 4; i++) {
        this.prevFishActive[i] = false;
        this.fishCatchStart[i] = -1;
      }
      this.fishReady = true;
    }
    for (let i = 0; i < 4; i++) {
      const node = this.fish[i];
      const slot = i < slots.length ? slots[i] : null;
      if (!node) continue;
      if (!slot) {
        node.node.active = false;
        this.prevFishActive[i] = false;
        this.fishCatchStart[i] = -1;
        continue;
      }
      node.node.active = true;
      const active = slot.active;
      if (active && !this.prevFishActive[i]) this.fishCatchStart[i] = now;
      if (!active) this.fishCatchStart[i] = -1;
      this.prevFishActive[i] = active;
      const start = this.fishCatchStart[i];
      let lift = 0;
      let pop = 1;
      if (active && start != null && start >= 0) {
        const p = clamp((now - start) / 520);
        lift = 4 * p * (1 - p);
        pop = 1 + 0.07 * lift;
        if (p >= 1) this.fishCatchStart[i] = -1;
      }
      const bob = Math.sin(now * 0.0043 + i * 1.7) * (active ? 1.5 : 0.5);
      const rest = active ? -3 : 3;
      const size = slot.size * pop;
      if (node.size) node.size.setContentSize(size, (size * 52) / 62);
      node.node.setPosition(slot.x, -(MAPLE_GOAL_Y + slot.y + rest - 15 * lift + bob), 0);
      node.node.setScale((slot.flip ? -1 : 1) * pop, pop, 1);
      this.setFrame(node.sprite, active ? 'FishGold' : 'FishBlue');
      if (node.wave) {
        node.wave.active = true;
        node.wave.setScale(1 + 0.55 * lift, 1 + 0.45 * lift, 1);
      }
    }
  }

  private syncDamage(status: MapleGoalStatus, now: number) {
    const geo = mapleDamageGeometry(status);
    const target = geo.ratio;
    if (this.dt > 0) {
      const k = Math.min(1, this.dt * 8);
      this.displayRatio += (target - this.displayRatio) * k;
      if (Math.abs(target - this.displayRatio) < 0.0015) this.displayRatio = target;
    } else this.displayRatio = target;
    const ratio = clamp(this.displayRatio);
    if (this.fill) this.fill.fillRange = ratio;
    const flameX = geo.x0 + (geo.x1 - geo.x0) * ratio;
    if (this.paw) {
      this.paw.setPosition(geo.showPaw && ratio <= 0.002 ? geo.x0 + 10 : flameX, -(MAPLE_GOAL_Y + geo.y), 0);
      this.paw.active = true;
    }
    if (this.flameTail) {
      const tailW = Math.max(0, Math.min(258, flameX - (geo.x0 - 6)));
      this.flameTail.active = tailW > 2;
      this.flameTail.setPosition(flameX, -(MAPLE_GOAL_Y + geo.y), 0);
      this.flameTail.setScale(tailW / 258, 1, 1);
    }
    this.setActive(this.monster, geo.showMonster);
    this.setActive(this.fullSparkA, geo.showSpark);
    this.setActive(this.fullSparkB, geo.showSpark);
    if (this.damageLabel) {
      this.setText('damage', this.damageLabel, geo.title.text);
      this.damageLabel.node.setPosition(geo.title.x, -(MAPLE_GOAL_Y + geo.title.y), 0);
    }
    this.setActive(this.bonusGroup, geo.showBonus);
    if (geo.showBonus) {
      const slots = mapleFishGeometry(status);
      if (!this.bonusFishReady) {
        for (let i = 0; i < 4; i++) {
          this.bonusFishPrev[i] = slots[i]?.active || false;
          this.bonusFishStart[i] = -1;
        }
        this.bonusFishReady = true;
      }
      for (let i = 0; i < 4; i++) {
        const node = this.bonusFish[i];
        const slot = slots[i];
        if (!node) continue;
        if (!slot) {
          node.node.active = false;
          continue;
        }
        node.node.active = true;
        const active = slot.active;
        if (active && !this.bonusFishPrev[i]) this.bonusFishStart[i] = now;
        this.bonusFishPrev[i] = active;
        let lift = 0;
        const start = this.bonusFishStart[i];
        if (active && start != null && start >= 0) {
          const p = clamp((now - start) / 460);
          lift = 4 * p * (1 - p);
          if (p >= 1) this.bonusFishStart[i] = -1;
        }
        const size = slot.size * (1 + 0.07 * lift);
        if (node.size) node.size.setContentSize(size, (size * 52) / 62);
        node.node.setPosition(slot.x, -(MAPLE_GOAL_Y + slot.y + (active ? -3 : 3) - 6 * lift), 0);
        this.setFrame(node.sprite, active ? 'FishGold' : 'FishBlue');
      }
      if (this.bonusLabel) {
        this.bonusLabel.string = geo.bonusText;
        this.bonusLabel.color = geo.bonusGot ? new Color(39, 116, 72, 255) : new Color(147, 82, 33, 255);
        this.bonusLabel.node.setPosition(291, -(MAPLE_GOAL_Y + 18), 0);
      }
      this.setActive(this.bonusCheck, geo.bonusGot);
      if (geo.bonusGot && !this.prevBonusGot) this.bonusStarStart = now;
      this.prevBonusGot = geo.bonusGot;
      if (this.bonusStar) {
        let active = false;
        if (this.bonusStarStart >= 0) {
          const p = clamp((now - this.bonusStarStart) / 620);
          if (p < 1) {
            active = true;
            const startX = 210;
            const startY = 20 + 249;
            const endX = flameX;
            const endY = MAPLE_GOAL_Y + geo.y;
            this.bonusStar.setPosition(startX + (endX - startX) * p, -(startY + (endY - startY) * p - 14 * Math.sin(Math.PI * p)), 0);
            this.bonusStar.setScale(1.25 - 0.45 * p, 1.25 - 0.45 * p, 1);
          } else this.bonusStarStart = -1;
        }
        this.bonusStar.active = active;
      }
    }
  }

  private syncTools(state: MapleHudState) {
    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      const stock = state.stock[i] || 0;
      const selected = state.tool === i;
      tool.node.setPosition(MAPLE_TOOL_X[i], -(MAPLE_TOOLS_CENTER - (selected ? 8 : 0)), 0);
      this.setFrame(tool.icon, 'Tool' + i + (stock ? 'On' : 'Off'));
      this.setText('count' + i, tool.count, String(stock));
      this.setActive(tool.glow, selected);
    }
  }

  /** Called every frame by FourPaws with the app's inspect state and frame dt (s). */
  sync(state: MapleHudState, dt = 0) {
    this.state = state;
    this.now = state.now;
    this.dt = Math.max(0, dt || 0);
    const run = state.level;
    if (!run) return;
    const level = run.level;
    const status = mapleGoalStatus(level, run, state.s);
    const key = status.kind;
    if (key !== this.lastKind || run.index !== this.lastRun || status.total !== this.lastTotal) {
      this.resetAnimations(status, run.index);
    }
    if (status.done > this.prevDone) {
      for (let i = this.prevDone; i < Math.min(status.done, status.total); i++) this.popStart[i] = this.now;
    }
    this.prevDone = status.done;
    this.syncTopBar(state, run);
    this.setActive(this.boxes?.group, status.kind === 'boxes');
    this.setActive(this.ice?.group, status.kind === 'ice');
    this.setActive(this.fishGroup, status.kind === 'fish');
    this.setActive(this.damageGroup, status.kind === 'damage');
    if (status.kind === 'boxes' && this.boxes) this.syncGarden(this.boxes, status, this.now);
    if (status.kind === 'ice' && this.ice) this.syncGarden(this.ice, status, this.now);
    if (status.kind === 'fish') this.syncFishGroup(status, this.now);
    if (status.kind === 'damage') this.syncDamage(status, this.now);
    this.syncTools(state);
    if (this.toastRoot) {
      const show = !!this.toast && this.now < this.toastUntil;
      if (this.toastRoot.active !== show) this.toastRoot.active = show;
      if (show) {
        this.setText('toast', this.toastLabel, this.toast);
        if (this.toastOpacity)
          this.toastOpacity.opacity = Math.round(255 * Math.min(1, Math.max(0, (this.toastUntil - this.now) / 220)));
      }
    }
  }
}
