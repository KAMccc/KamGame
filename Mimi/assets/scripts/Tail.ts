import { InkPath, clip } from './Drawing';
export function createTail(c: CanvasRenderingContext2D) {
  const { sin, cos } = Math;
  // Pivots in the local 121,344 pose frame. Distal segments lag the base.
  // Crop boundaries pass through open space around the tail, never through a prop.
  const flex = (() => {
    const profiles: Record<
      string,
      [number, number, number, number, number[][], boolean?, InkPath?, InkPath?]
    > = {
      nap: [
        6,
        300,
        51,
        350,
        [
          [51, 327, 0.245],
          [37, 326, 0.33],
          [25, 327, 0.225],
        ],
        true,
      ],
      crouch: [
        17,
        180,
        109,
        242,
        [
          [48, 242, 0.14],
          [54, 228, 0.1],
          [67, 218, 0.06],
        ],
      ],
      cheer: [
        16,
        264,
        72,
        344,
        [
          [71, 319, 0.21],
          [50, 316, 0.15],
        ],
        true,
      ],
      stalk: [
        19,
        194,
        110,
        253,
        [
          [46, 253, 0.23],
          [51, 239, 0.16],
          [67, 229, 0.14],
        ],
      ],
      casting: [
        44,
        279,
        79,
        318,
        [
          [56, 318, 0.14],
          [58, 303, 0.06],
        ],
      ],
      cuddle: [
        22,
        247,
        87,
        303,
        [
          [55, 303, 0.16],
          [56, 287, 0.13],
        ],
      ],
      wind: [
        15,
        245,
        74,
        296,
        [
          [54, 296, 0.197],
          [52, 282, 0.14],
        ],
      ],
      push: [
        4,
        222,
        64,
        283,
        [
          [41, 283, 0.14],
          [40, 259, 0.13],
        ],
      ],
      ready: [
        26,
        211,
        88,
        272,
        [
          [65, 272, 0.143],
          [63, 253, 0.13],
        ],
      ],
      scoop: [
        29,
        174,
        112,
        256,
        [
          [70, 256, 0.105],
          [71, 230, 0.1],
          [83, 213, 0.046],
        ],
      ],
      bat: [
        15,
        210,
        86,
        271,
        [
          [54, 271, 0.145],
          [52, 256, 0.152],
        ],
      ],
    };
    const bounds = new InkPath();
    bounds.rect(-55, 50, 395, 345, true);
    const edgePaths = {
      casting: 'M44 318V300L55 287L69 281L79 285V318Z',
      cuddle: 'M22 303V248H71L75 261Q84 267 80 276Q70 286 70 295L71 303Z',
      push: 'M4 283V222H58L60 270L62 283Z',
      stalk: 'M19 253V194H110V245L61 250L59 253Z',
      ready: 'M26 272V211H88L81 252L74 272Z',
      bat: 'M15 271V210H86L72 259L61 271Z',
      scoop: 'M29 256V174H112V225L95 256Z',
      cheer: 'M16 264H71V312L69 339H16Z',
    };
    for (const [name, p] of Object.entries(profiles)) {
      const [x, y, w, h] = p,
        cut = new InkPath(bounds);
      if (edgePaths[name]) cut.addPath(new InkPath(edgePaths[name]));
      else cut.rect(x, y, w - x, h - y);
      p[6] = cut;
      if (edgePaths[name]) {
        const outline = new InkPath(edgePaths[name]);
        if (!p[5]) outline.rect(x, h - 0.1, name === 'cuddle' ? 48 : w - x, 4);
        else outline.rect(w - 0.1, y, 3, h - y);
        p[7] = outline;
      }
    }
    function paint(name, body, phase, strength, x = 121, y = 344, angle = 0, scale = 1) {
      const [left, top, right, bottom, chain, side, mask, contour] = profiles[name];
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scale, scale);
      c.translate(-121, -344);

      for (let j = 0; j < chain.length; j++) {
        const [px, py, amp] = chain[j],
          theta = phase - 0.54 * j,
          limit = chain[j + 1];
        const swing = side ? 0.5 - 0.5 * cos(theta) : 0.86 * sin(theta) + 0.14 * sin(theta * 2);
        const rad = amp * strength * swing;
        c.translate(px, py);
        c.rotate(rad);
        c.translate(-px, -py);
        const edge = limit ? limit[side ? 0 : 1] : side ? left : top;
        const hi = j ? chain[j][side ? 0 : 1] : side ? right : bottom;
        // Extend each joint into its parent slightly, as the two layers rotate apart.
        const extra = Math.min(j ? 5 : 3, Math.abs(rad) * 17 + 0.69);
        c.save();
        c.beginPath();
        if (side) c.rect(edge, top, hi - edge + extra, bottom - top);
        else c.rect(left, edge, right - left, hi - edge + extra);
        c.clip();
        if (contour) {
          clip(c, contour);
        }
        body();
        c.restore();
      }
      c.restore();
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(scale, scale);
      c.translate(-121, -344);
      clip(c, mask, true);
      body();
      c.restore();
    }
    return paint;
  })();
  return flex;
}
