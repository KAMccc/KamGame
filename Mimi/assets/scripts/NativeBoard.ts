import { Node, Sprite, SpriteFrame, Texture2D, UITransform, Rect } from 'cc';
import { ids } from './Board';
import { CELL, cx, cy } from './Grid';
import type { GardenLayout } from './GardenLayout';
import type { Art } from './Art';

// Fixed positions in FourPaws' centered UI space. One upload for all four faces.
export class NativeBoard {
  private root = new Node('Cats');
  private texture = new Texture2D();
  private frames: SpriteFrame[] = [];
  private cells: Sprite[] = [];

  constructor(parent: Node, art: Art, surface: (w: number, h: number) => HTMLCanvasElement) {
    const size = CELL - 2,
      pitch = size * 2 + 4;
    const sheet = surface(pitch * 4, pitch);
    const c = sheet.getContext('2d')!;
    c.scale(2, 2);
    for (let id = 0; id < 4; id++) {
      const x = (id * pitch) / 2 + 1;
      c.drawImage(art.garden, (10 + 80 * id) * 2, 1636, 128, 128, x, 1, size, size);
    }
    this.texture.reset({ width: sheet.width, height: sheet.height });
    this.texture.uploadData(sheet);
    for (let id = 0; id < 4; id++) {
      const frame = new SpriteFrame();
      frame.texture = this.texture;
      frame.rect = new Rect(id * pitch + 2, 2, size * 2, size * 2);
      frame.packable = false;
      this.frames.push(frame);
    }
    this.root.layer = parent.layer;
    parent.addChild(this.root);
    for (const i of ids) {
      const cell = new Node('Cat' + i);
      cell.layer = parent.layer;
      this.root.addChild(cell);
      cell.addComponent(UITransform).setContentSize(size, size);
      const sprite = cell.addComponent(Sprite);
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      cell.setPosition(cx(i) - 260, 512 - cy(i), 0);
      this.cells.push(sprite);
    }
  }
  place(g: GardenLayout) {
    const r = g.board;
    this.root.setPosition(r.x + 260 * r.sx - 260, 512 - r.y - 512 * r.sy, 0);
    this.root.setScale(r.sx, r.sy, 1);
  }
  sync(board: number[] | null) {
    this.root.active = !!board;
    if (!board) return;
    for (const i of ids) {
      const frame = this.frames[board[i]];
      if (this.cells[i].spriteFrame !== frame) this.cells[i].spriteFrame = frame;
    }
  }
  destroy() {
    this.root.destroy();
    for (const frame of this.frames) frame.destroy();
    this.texture.destroy();
  }
}

// Two Cocos panels share a small, change-driven texture; no per-frame uploads.
export class NativePanels {
  private texture = new Texture2D();
  private frames: SpriteFrame[] = [];
  private nodes: Node[] = [];
  private revision = -1;
  private positioned?: GardenLayout;
  constructor(parent: Node) {
    this.texture.reset({ width: 780, height: 360 });
    for (const [name, y, w, h] of [
      ['Wave', 0, 267, 54],
      ['Boosters', 56, 390, 124],
    ] as const) {
      const n = new Node(name);
      n.layer = parent.layer;
      parent.addChild(n);
      const frame = new SpriteFrame();
      frame.texture = this.texture;
      frame.rect = new Rect(0, y * 2, w * 2, h * 2);
      frame.packable = false;
      n.addComponent(UITransform).setContentSize(w, h);
      const s = n.addComponent(Sprite);
      s.sizeMode = Sprite.SizeMode.CUSTOM;
      s.spriteFrame = frame;
      this.nodes.push(n);
      this.frames.push(frame);
    }
  }
  show(sheet: HTMLCanvasElement, g: GardenLayout, revision: number) {
    if (this.revision !== revision) {
      this.texture.uploadData(sheet);
      this.revision = revision;
    }
    if (this.positioned !== g) {
      this.positioned = g;
      this.nodes[0].setPosition(g.x + 133.5 * g.sx - 260, 512 - (g.hud + 22) * g.sy, 0);
      this.nodes[0].setScale(g.sx, g.sy, 1);
      this.nodes[1].setPosition(g.x + 195 * g.sx - 260, 512 - (g.tools + 36 * g.footScale) * g.sy, 0);
      this.nodes[1].setScale(g.sx, g.sy * g.footScale, 1);
    }
    for (const n of this.nodes) n.active = true;
  }
  hide() {
    for (const n of this.nodes) n.active = false;
  }
  destroy() {
    for (const n of this.nodes) n.destroy();
    for (const frame of this.frames) frame.destroy();
    this.texture.destroy();
  }
}
