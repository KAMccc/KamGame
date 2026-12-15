import { Node, Sprite, SpriteFrame, Texture2D, UITransform, Rect } from 'cc';
import { ids } from './Board';
import { CELL, cx, cy, paintTile } from './Grid';
import { roundRect } from './Drawing';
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
      c.save();
      c.beginPath();
      roundRect(c, x, 1, size, size, 13);
      c.clip();
      paintTile(c, art, id, x, 1, size, size);
      c.restore();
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
