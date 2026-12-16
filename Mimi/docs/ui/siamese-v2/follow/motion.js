// B4 operates in A's standing crop. All displacements are relative to the
// moving torso, so scrubbing has the same result as uninterrupted playback.
const Follow = (() => {
  const nodes = Object.fromEntries(rig.parts.map((node) => [node.id, node]));
  const smooth = (v) => {
    const u = Math.max(0, Math.min(1, v));
    return u * u * (3 - 2 * u);
  };
  const turn = 2 * Math.PI;
  // Sample progressively older torso positions towards the free end. The
  // slower component is the unequal loading of the near and far hind feet.
  function cloth(pose) {
    const values = [];
    for (let j = 0; j <= 12; j++) {
      const u = j / 12;
      const x = 190 - 171 * u;
      const pin = [x, 128];
      const lag = (0.045 + 0.245 * u * u) / Walk.cycle;
      const past = Walk.torso(pose.t - lag).body;
      const drift = Walk.transform(past, pin)[1] - Walk.transform(pose.bones.body, pin)[1];
      const ripple = Math.sin(turn * pose.t - 3.6 * u + 0.65);
      // A fold passes along the lower trim, fading at the fastener and tip.
      const fold = -2.6 * Math.sin(Math.PI * u) ** 2 * Math.cos(2 * turn * pose.t + 1.5 - 5.2 * u);
      values.push(smooth(u) * (1.16 * drift + 2.8 * u * ripple - 1.1 * u) + fold);
    }
    return values;
  }
  function capeShift(values, x, y) {
    if (x >= 190) return 0;
    const j = Math.min(12, ((190 - x) / 171) * 12);
    const i = Math.min(11, Math.floor(j));
    const wave = values[i] + (values[i + 1] - values[i]) * (j - i);
    // Keep the cloth lying on the spine. Release the whole hanging corner
    // behind the hip, and let the gold trim follow its surrounding fabric.
    const free = smooth((95 - x) / 50);
    return wave * (free + (1 - free) * (y - 70) / 68);
  }
  function bellyShift(t, x, y) {
    const weight = smooth((x - 80) / 48) * smooth((176 - x) / 48);
    const phase = turn * t;
    const rise = 1.32 * Math.sin(2 * phase - 1.08) + 0.55 * Math.sin(phase - 0.38);
    return weight * rise * (y - 102) / 78;
  }
  function clasp(pose, strength = 1) {
    const phase = turn * pose.t;
    const angle = 0.084 * Math.sin(2 * phase - 1.35) + 0.029 * Math.sin(phase - 0.42);
    const [x, y] = nodes.clasp.pivot;
    return new DOMMatrix(pose.bones.body)
      .translate(x, y - 9).rotate(strength * angle * 180 / Math.PI).translate(-x, 9 - y);
  }

  // Warp columns at the original sprite density before applying the body's
  // rotation. Shared integer edges prevent cracks through the seam or shadow.
  function makeLayer(id, pad) {
    const [x, y, w, h] = nodes[id].rect;
    const d = rig.density;
    const cv = document.createElement('canvas');
    cv.width = w * d;
    cv.height = (h + 2 * pad) * d;
    const g = cv.getContext('2d');
    return {
      rect: [x, y - pad, w, h + 2 * pad],
      paint(img, shift) {
        g.clearRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < cv.width; i++) {
          const u = x + (i + 0.5) / d;
          const top = shift(u, y);
          const bottom = shift(u, y + h);
          g.drawImage(img, i, 0, 1, h * d, i, (pad + top) * d, 1, (h + bottom - top) * d);
        }
        return cv;
      },
    };
  }
  function create() {
    const cape = makeLayer('cape', 16);
    const belly = makeLayer('body', 4);
    return function draw(c, images, pose, options) {
      const strength = options.strength ?? 1;
      if (strength === 0) return WalkView.draw(c, images, pose, options);
      const bounds = {};
      const layers = { ...images, bounds };
      if (options.drape && options.coat !== false) {
        const curve = cloth(pose);
        layers.cape = cape.paint(images.cape, (x, y) => strength * capeShift(curve, x, y));
        bounds.cape = cape.rect;
      }
      if (options.belly) {
        layers.body = belly.paint(images.body, (x, y) => strength * bellyShift(pose.t, x, y));
        bounds.body = belly.rect;
      }
      if (options.swing && options.coat !== false) {
        const { a, b, c, d, e, f } = clasp(pose, strength);
        pose = { ...pose, bones: { ...pose.bones, clasp: [a, b, c, d, e, f] } };
      }
      WalkView.draw(c, layers, pose, options);
    };
  }
  return { create, cloth, capeShift, bellyShift, clasp };
})();
