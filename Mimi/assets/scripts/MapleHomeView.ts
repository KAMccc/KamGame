import {
  _decorator,
  BlockInputEvents,
  Button,
  Color,
  Component,
  Label,
  Node,
  Sprite,
  UITransform,
  UIOpacity,
} from 'cc';
import type { HomeLayout } from './HomeLayout';
import type { HomeSnapshot } from './Home';

const { ccclass } = _decorator;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const LEVEL_COUNT = 20;
const SELECTOR_COLORS = {
  locked: new Color(236, 225, 205, 255),
  current: new Color(197, 107, 46, 255),
  cleared: new Color(62, 122, 92, 255),
  open: new Color(77, 139, 105, 255),
  unlockedText: new Color(255, 251, 228, 255),
  lockedText: new Color(182, 169, 145, 255),
};

// Native Cocos component on HomeView.prefab. All visual nodes, labels, buttons
// and sprite references are authored in the prefab and editable in Creator; this
// script only binds click actions and mirrors the shared Home state each frame.
@ccclass('MapleHomeView')
export class MapleHomeView extends Component {
  private nodes: Record<string, Node> = {};
  private levelButtons: { node: Node; label: Label; lock: Node }[] = [];
  private onAction?: (name: string, value?: number) => void;
  private bound = false;
  private texts: Record<string, string> = {};
  private catBase = [
    { node: null as Node | null, feet: 531, period: 2900, phase: 0, flip: false },
    { node: null as Node | null, feet: 541, period: 3300, phase: 1400, flip: true },
  ];
  private bubble?: Node;
  private backdrop?: Node;
  private toastRoot?: Node;
  private toastOpacity?: UIOpacity | null;
  private toastLabel?: Label;
  private selector?: Node;
  private selectorDim?: Node;
  private selectorProgress?: Label;
  private lastProgress = '';
  private lastToast = '';
  private ready = false;
  private pendingLayout?: HomeLayout;

  protected onLoad() {
    this.collect(this.node);
    this.catBase[0].node = this.nodes.CowCat || null;
    this.catBase[1].node = this.nodes.RagdollCat || null;
    this.bubble = this.nodes.Bubble || null;
    this.backdrop = this.nodes.Backdrop || null;
    this.toastRoot = this.nodes.Toast || null;
    this.toastOpacity = this.toastRoot?.getComponent(UIOpacity) || null;
    this.toastLabel = this.nodes.ToastLabel?.getComponent(Label) || null;
    this.selector = this.nodes.Selector || null;
    this.selectorDim = this.nodes.SelectorDim || null;
    this.selectorProgress = this.nodes.SelectorProgress?.getComponent(Label) || null;
    for (let i = 0; i < LEVEL_COUNT; i++) {
      const name = 'Level' + String(i + 1).padStart(2, '0');
      const button = this.nodes[name];
      if (!button) continue;
      const label = this.find(button, 'Num')?.getComponent(Label);
      const lock = this.find(button, 'Lock');
      if (label) this.levelButtons.push({ node: button, label, lock });
    }
    if (this.selector) this.selector.active = false;
    if (this.toastRoot) this.toastRoot.active = false;
    this.ready = true;
    if (this.pendingLayout) this.applyPlace(this.pendingLayout);
    if (this.onAction) this.attach();
  }

  private collect(root: Node) {
    const visit = (node: Node) => {
      if (node !== root) this.nodes[node.name] = node;
      for (const child of node.children) visit(child);
    };
    visit(root);
  }

  private find(root: Node, name: string): Node | null {
    if (root.name === name) return root;
    for (const child of root.children) {
      const found = this.find(child, name);
      if (found) return found;
    }
    return null;
  }

  private bindClick(name: string, action: string, value?: number) {
    const node = this.nodes[name];
    if (!node) return;
    node.on(Button.EventType.CLICK, () => this.onAction?.(action, value), this);
  }

  bind(onAction: (name: string, value?: number) => void) {
    this.onAction = onAction;
    if (this.ready) this.attach();
  }

  private attach() {
    if (this.bound || !this.ready) return;
    this.bound = true;
    // 1.0 home only binds real actions: settings, play, both display cats and
    // the centered level map. Removed resource/gift/cats/wardrobe/shop nodes
    // are not authored in HomeView.prefab and have no handlers; 1.1 should add
    // real systems here with real save state instead of sample entries.
    this.bindClick('SettingsButton', 'settings');
    this.bindClick('PlayButton', 'start');
    this.bindClick('CowCat', 'cat0');
    this.bindClick('RagdollCat', 'cat1');
    this.bindClick('NavMap', 'map');
    this.bindClick('SelectorDim', 'outside');
    this.bindClick('SelectorClose', 'selectorClose');
    for (let i = 0; i < this.levelButtons.length; i++) {
      const { node } = this.levelButtons[i];
      node.on(Button.EventType.CLICK, () => this.onAction?.('level', i), this);
    }
    // Keep panel background taps from closing the map through the dim overlay.
    const panel = this.nodes.SelectorPanel;
    if (panel && !panel.getComponent(BlockInputEvents)) panel.addComponent(BlockInputEvents);
  }

  place(g: HomeLayout) {
    this.pendingLayout = g;
    this.applyPlace(g);
  }

  private applyPlace(g: HomeLayout) {
    this.node.setPosition(g.x - 260, 512 - g.y, 0);
    this.node.setScale(g.sx, g.sy, 1);
    if (this.backdrop) {
      const vw = g.viewRight - g.viewLeft;
      const vh = g.viewBottom - g.viewTop;
      const scale = Math.max(vw / 390, vh / 844);
      const size = this.backdrop.getComponent(UITransform);
      if (size) size.setContentSize(390 * scale, 844 * scale);
      this.backdrop.setPosition((g.viewLeft + g.viewRight) / 2, -(g.viewTop + g.viewBottom) / 2, 0);
    }
    if (this.selectorDim) {
      const vw = g.viewRight - g.viewLeft;
      const vh = g.viewBottom - g.viewTop;
      const size = this.selectorDim.getComponent(UITransform);
      if (size) size.setContentSize(vw, vh);
      this.selectorDim.setPosition((g.viewLeft + g.viewRight) / 2, -(g.viewTop + g.viewBottom) / 2, 0);
    }
  }

  private setText(key: string, label: Label | null | undefined, value: string) {
    if (!label || this.texts[key] === value) return;
    this.texts[key] = value;
    label.string = value;
  }

  private refreshLevelButtons(progress: HomeSnapshot['progress']) {
    if (!this.levelButtons.length) return;
    for (let i = 0; i < this.levelButtons.length; i++) {
      const item = this.levelButtons[i];
      const unlocked = i < progress.unlocked;
      const current = i + 1 === progress.current;
      const cleared = progress.completed || i + 1 < progress.unlocked;
      const color = !unlocked
        ? SELECTOR_COLORS.locked
        : current
          ? SELECTOR_COLORS.current
          : cleared
            ? SELECTOR_COLORS.cleared
            : SELECTOR_COLORS.open;
      const sprite = item.node.getComponent(Sprite);
      if (sprite) sprite.color = color;
      item.label.color = unlocked ? SELECTOR_COLORS.unlockedText : SELECTOR_COLORS.lockedText;
      if (item.lock) item.lock.active = !unlocked;
    }
  }

  sync(snap: HomeSnapshot | null) {
    if (!snap) return;
    const now = snap.now;
    const progress = snap.progress;
    const levelText = '第 ' + progress.current + ' 关';
    this.setText('level', this.nodes.LevelLabel?.getComponent(Label), levelText);
    const selectorOpen = !!snap.selector;
    if (this.selector && this.selector.active !== selectorOpen) {
      this.selector.active = selectorOpen;
      if (selectorOpen) this.refreshLevelButtons(progress);
    } else if (selectorOpen) {
      const key = [progress.unlocked, progress.current, progress.completed].join('/');
      if (key !== this.lastProgress) this.lastProgress = key;
      this.refreshLevelButtons(progress);
    }
    this.setText(
      'selectorProgress',
      this.selectorProgress,
      progress.completed ? '20 / 20' : progress.unlocked + ' / 20'
    );
    // Cat idle breathing + tap hop. Feet anchor is the prefab's bottom-centre.
    let bubblePulse = 1;
    for (let i = 0; i < this.catBase.length; i++) {
      const cat = this.catBase[i];
      const state = snap.cats[i];
      if (!cat.node || !state) continue;
      const active = state.active && now < state.activeUntil;
      const progress = active ? clamp(state.progress) : 0;
      const breath = active ? 0 : (1 - Math.cos((Math.PI * 2 * (now + cat.phase)) / cat.period)) / 2;
      const bounce = active ? -12 * Math.sin(Math.PI * clamp(progress * (1050 / 360))) : 0;
      cat.node.setPosition(94 + (i === 1 ? 193 : 0), -(cat.feet + bounce), 0);
      const sx = 1 - 0.006 * breath;
      const sy = 1 + 0.019 * breath;
      cat.node.setScale(cat.flip ? -sx : sx, sy, 1);
      if (active) {
        const p = clamp(progress * (1050 / 400));
        if (p > 0 && p < 1) bubblePulse = Math.max(bubblePulse, 1 + 0.22 * Math.sin(Math.PI * p));
      }
    }
    if (this.bubble) {
      this.bubble.setPosition(173, -(334 + Math.sin(now * 0.0022) * 1.2), 0);
      this.bubble.setScale(bubblePulse, bubblePulse, 1);
    }
    // Toast with soft fade from the same Home toast timer.
    if (this.toastRoot) {
      const show = !!snap.toast && now < snap.toastUntil;
      if (this.toastRoot.active !== show) this.toastRoot.active = show;
      if (show) {
        if (snap.toast !== this.lastToast) {
          this.lastToast = snap.toast || '';
          if (this.toastLabel) this.toastLabel.string = this.lastToast;
        }
        if (this.toastOpacity)
          this.toastOpacity.opacity = Math.round(255 * Math.min(1, Math.max(0, (snap.toastUntil - now) / 240)));
      }
    }
  }

}
