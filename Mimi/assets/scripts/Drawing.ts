// Cache clipping outlines. The mobile fallback replays absolute SVG segments
// directly, including cutouts on 2D contexts without Path2D or evenodd.
type Ctx = CanvasRenderingContext2D;
type Segment = (c: Ctx) => void;
// WeChat's Path2D can be missing or differ subtly on some devices; FourPaws
// switches to the verified absolute-segment fallback there. Browsers keep the
// native path so the archived visual comparison stays bit-identical.
let nativePath2D = true;
export function setNativePath2D(enabled: boolean) {
  nativePath2D = enabled;
}
export class InkPath {
  private parts: Segment[] = [];
  private clockwise = true;
  native?: Path2D;
  constructor(source?: string | InkPath) {
    if (nativePath2D && typeof Path2D !== 'undefined' && typeof Path2D.prototype.addPath === 'function') {
      this.native = new Path2D(source instanceof InkPath ? source.native : source);
      return;
    }
    if (source instanceof InkPath) {
      this.addPath(source);
      return;
    }
    if (!source) return;
    const tokens = source.match(/[A-Z]|-?(?:\d*\.)?\d+/g)!;
    let i = 0,
      x = 0,
      y = 0,
      area = 0;
    const num = () => Number(tokens[i++]);
    while (i < tokens.length) {
      const cmd = tokens[i++],
        px = x,
        py = y;
      if (cmd === 'Z') {
        this.parts.push((c) => c.closePath());
        continue;
      }
      if (cmd === 'Q') {
        const a = num(),
          b = num(),
          u = num(),
          v = num();
        this.parts.push((c) => c.quadraticCurveTo(a, b, u, v));
        x = u;
        y = v;
      } else if (cmd === 'C') {
        const a = num(),
          b = num(),
          d = num(),
          e = num(),
          u = num(),
          v = num();
        this.parts.push((c) => c.bezierCurveTo(a, b, d, e, u, v));
        x = u;
        y = v;
      } else if (['M', 'L', 'H', 'V'].includes(cmd)) {
        const u = cmd === 'V' ? x : num(),
          v = cmd === 'H' ? y : num();
        this.parts.push(cmd === 'M' ? (c) => c.moveTo(u, v) : (c) => c.lineTo(u, v));
        x = u;
        y = v;
      } else throw new Error('Unknown path command ' + cmd);
      if (cmd !== 'M') area += (x - px) * (y + py);
    }
    this.clockwise = area < 0;
  }
  addPath(path: InkPath) {
    if (this.native && path.native) {
      this.native.addPath(path.native);
      return;
    }
    this.parts.push(...path.parts);
    this.clockwise = path.clockwise;
  }
  rect(x: number, y: number, w: number, h: number, outer = false) {
    // Outer masks wind opposite to the tail, including when clip(rule) is unavailable.
    if (this.native) {
      this.native.rect(x, y, w, h);
      return;
    }
    const invert = outer ? this.clockwise : !this.clockwise;
    this.parts.push((c) => (invert ? c.rect(x + w, y, -w, h) : c.rect(x, y, w, h)));
  }
  draw(c: Ctx) {
    for (const draw of this.parts) draw(c);
  }
}
export function clip(c: Ctx, path: InkPath, hole = false) {
  if (path.native) {
    if (hole) c.clip(path.native, 'evenodd');
    else c.clip(path.native);
    return;
  }
  c.beginPath();
  path.draw(c);
  c.clip();
}
export function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  if (typeof c.roundRect === 'function') {
    c.roundRect(x, y, w, h, r);
    return;
  }
  r = Math.min(w / 2, h / 2, r);
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}
export function ellipse(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  start: number,
  end: number
) {
  if (typeof c.ellipse === 'function') {
    c.ellipse(x, y, w, h, angle, start, end);
    return;
  }
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, h);
  c.arc(0, 0, 1, start, end);
  c.restore();
}
