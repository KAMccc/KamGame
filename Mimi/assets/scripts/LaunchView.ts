import { _decorator, Color, Component, Label, Node, Sprite, UITransform } from 'cc';
import { LAUNCH_COPY } from './LaunchCopy';
import type { LaunchLayout } from './LaunchLayout';
import type { LaunchSnapshot } from './LaunchUI';

const { ccclass } = _decorator;

const START_NORMAL = new Color(167, 90, 50, 255);
const START_PRESSED = new Color(143, 76, 43, 255);

// Native Cocos mirror of the launch page. Every Sprite/Label lives in
// LaunchView.prefab and remains editable in Creator; launch input is handled by
// the shared App/LaunchUI state machine so browser and WeChat use the same
// press/cancel/modal rules. This component only applies layout and mirrors the
// pressed/modal snapshot.
@ccclass('LaunchView')
export class LaunchView extends Component {
  private nodes: Record<string, Node> = {};
  private ready = false;
  private pendingLayout?: LaunchLayout;
  private lastPressed?: boolean;
  private lastModal?: boolean;
  private lastClosePressed?: boolean;
  private closeButton?: Sprite;
  private bodyLabel?: Label;
  private modalRoot?: Node;
  private startNormal?: Node;
  private startPressed?: Node;

  protected onLoad() {
    this.collect(this.node);
    this.ready = true;
    this.modalRoot = this.nodes.Modal || null;
    this.startNormal = this.nodes.Normal || null;
    this.startPressed = this.nodes.Pressed || null;
    this.closeButton = this.nodes.Btn?.getComponent(Sprite) || null;
    this.bodyLabel = this.nodes.ModalBody?.getComponent(Label) || null;
    this.setLabel('AdviceHeader', LAUNCH_COPY.advice.header);
    this.setLabel('AdviceLine1', LAUNCH_COPY.advice.lines[0]);
    this.setLabel('AdviceLine2', LAUNCH_COPY.advice.lines[1]);
    this.setLabel('ModalTitle', LAUNCH_COPY.rating.title);
    this.setLabel('CloseLabel', LAUNCH_COPY.rating.close);
    if (this.bodyLabel) this.bodyLabel.string = LAUNCH_COPY.rating.body.join('\n');
    if (this.modalRoot) this.modalRoot.active = false;
    if (this.startPressed) this.startPressed.active = false;
    if (this.startNormal) this.startNormal.active = true;
    if (this.pendingLayout) this.applyPlace(this.pendingLayout);
  }

  private collect(root: Node) {
    const visit = (node: Node) => {
      if (node !== root) this.nodes[node.name] = node;
      for (const child of node.children) visit(child);
    };
    visit(root);
  }

  private setLabel(name: string, value: string) {
    const label = this.nodes[name]?.getComponent(Label);
    if (label) label.string = value;
  }

  private setRect(name: string, x: number, y: number, w: number, h: number) {
    const node = this.nodes[name];
    if (!node) return;
    const ui = node.getComponent(UITransform);
    if (ui) ui.setContentSize(w, h);
    node.setPosition(x + w / 2, -(y + h / 2), 0);
  }

  private setCenter(name: string, x: number, y: number, sx = 1, sy = sx) {
    const node = this.nodes[name];
    if (!node) return;
    node.setPosition(x, -y, 0);
    node.setScale(sx, sy, 1);
  }

  place(g: LaunchLayout) {
    this.pendingLayout = g;
    if (this.ready) this.applyPlace(g);
  }

  private applyPlace(g: LaunchLayout) {
    this.node.setPosition(g.x - 260, 512 - g.y, 0);
    this.node.setScale(g.sx, g.sy, 1);
    this.setRect('Backdrop', g.backdrop.x, g.backdrop.y, g.backdrop.w, g.backdrop.h);
    this.setRect('Title', g.title.x, g.title.y, g.title.w, g.title.h);
    this.setRect('Cats', g.cats.x, g.cats.y, g.cats.w, g.cats.h);
    this.setRect('Gold', g.fish.x, g.fish.y, g.fish.w, g.fish.h);
    // The start container keeps its 310x145.3125 base size; scaling it keeps
    // both state sprites and the visible wooden plate on the same anchor.
    this.setCenter(
      'StartButton',
      g.button.x + g.button.w / 2,
      g.button.y + g.button.h / 2,
      g.button.w / 310,
      g.button.h / 145.3125
    );
    for (let i = 0; i < g.adviceLineY.length && i < 3; i++) {
      const name = ['AdviceHeader', 'AdviceLine1', 'AdviceLine2'][i];
      this.setCenter(name, 195, g.adviceLineY[i]);
    }
    this.setRect('Rating', g.rating.x, g.rating.y, g.rating.w, g.rating.h);

    const m = g.modal;
    this.setRect('ModalDim', m.dim.x, m.dim.y, m.dim.w, m.dim.h);
    this.setRect('ModalPanel', m.panel.x, m.panel.y, m.panel.w, m.panel.h);
    this.setRect('ModalTitle', m.title.x, m.title.y, m.title.w, m.title.h);
    this.setRect('ModalBadge', m.badge.x, m.badge.y, m.badge.w, m.badge.h);
    this.setRect('ModalBody', m.body.x, m.body.y, m.body.w, m.body.h);
    if (this.bodyLabel) {
      this.bodyLabel.fontSize = 14 * m.scale;
      this.bodyLabel.lineHeight = 27 * m.scale;
      this.bodyLabel.string = LAUNCH_COPY.rating.body.join('\n');
    }
    this.setCenter('ModalClose', m.close.x + m.close.w / 2, m.close.y + m.close.h / 2, m.close.w / 156);
  }

  sync(snap: LaunchSnapshot | null) {
    if (!snap) return;
    if (this.lastModal !== snap.modal) {
      this.lastModal = snap.modal;
      if (this.modalRoot) this.modalRoot.active = snap.modal;
    }
    if (this.lastPressed !== snap.pressed) {
      this.lastPressed = snap.pressed;
      if (this.startPressed) this.startPressed.active = snap.pressed;
      if (this.startNormal) this.startNormal.active = !snap.pressed;
    }
    if (this.lastClosePressed !== snap.closePressed) {
      this.lastClosePressed = snap.closePressed;
      if (this.closeButton) this.closeButton.color = snap.closePressed ? START_PRESSED : START_NORMAL;
    }
  }

  protected onDestroy() {
    this.nodes = {};
    this.pendingLayout = undefined;
    this.ready = false;
  }
}
