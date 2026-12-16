// Stateless pose math, independent of the preview DOM. Positions are in crop space.
const CatRig = (() => {
  const byId = Object.fromEntries(rig.parts.map((p) => [p.id, p]));
  function angle(id, pose) {
    const [min, max] = byId[id].range;
    return (Math.max(min, Math.min(max, pose[id] || 0)) * Math.PI) / 180;
  }
  function chain(id) {
    const nodes = [];
    for (let p = byId[id]; p; p = byId[p.parent]) nodes.unshift(p);
    return nodes;
  }
  function point(id, pose, x, y, inverse = false) {
    const nodes = chain(id);
    for (const node of inverse ? nodes : nodes.reverse()) {
      const [u, v] = node.pivot,
        a = angle(node.id, pose) * (inverse ? -1 : 1),
        s = Math.sin(a),
        c = Math.cos(a);
      if (node.id.startsWith('ear')) continue;
      [x, y] = [u + (x - u) * c - (y - v) * s, v + (x - u) * s + (y - v) * c];
    }
    return [x, y];
  }
  // V1 pinna curve, applied only to transparent ear sprites in 2x space.
  const cache = new WeakMap();
  function pinna(c, img, node, pose) {
    const [x, y, w, h] = node.rect,
      near = node.id === 'earNear',
      base = near ? 78 : 72,
      top = near ? 13 : 18,
      axis = near ? 365 : 483,
      travel = near ? -26 : 19,
      turn = pose[node.id] || 0,
      tip = pose[node.id + 'Tip'] ?? turn;
    if (!turn && !tip) {
      c.drawImage(img, x, y, w, h);
      return;
    }
    // Composite adjacent strips before rotation to avoid antialiased seams.
    let tmp = cache.get(img);
    if (!tmp) {
      const cv = document.createElement('canvas');
      cv.width = w * 2 + 64;
      cv.height = h * 2;
      tmp = cv.getContext('2d');
      cache.set(img, tmp);
    }
    tmp.clearRect(0, 0, w * 2 + 64, h * 2);
    for (let row = 0; row < h * 2; row++) {
      const t = Math.max(0, Math.min(1, (base - y * 2 - row) / (base - top)));
      const bend = t * t * (1.9 - 0.9 * t),
        a = bend * (turn + (tip - turn) * t * 0.67),
        width = 1 - 0.11 * a;
      const dy = (0.33 * a + 0.12 * a * a) * Math.abs(travel);
      if (row >= dy)
        tmp.drawImage(
          img,
          0,
          row - dy,
          w * 2,
          1,
          32 + travel * a + (axis - x * 2) * (1 - width),
          row,
          w * 2 * width,
          1
        );
    }
    c.drawImage(tmp.canvas, x - 16, y, w + 32, h);
  }
  function render(c, images, pose = {}, hidden = [], only = null) {
    for (const node of rig.parts) {
      const { id, rect } = node;
      if (hidden.includes(id) || (only && only !== id)) continue;
      c.save();
      for (const bone of chain(id)) {
        if (bone.id.startsWith('ear')) continue;
        const [x, y] = bone.pivot;
        c.translate(x, y);
        c.rotate(angle(bone.id, pose));
        c.translate(-x, -y);
      }
      if (id.startsWith('ear')) pinna(c, images[id], node, pose);
      else c.drawImage(images[id], ...rect);
      c.restore();
    }
  }
  async function load() {
    const images = {};
    await Promise.all(
      [...rig.parts.map((p) => p.id), 'original'].map(async (id) => {
        const img = (images[id] = new Image());
        img.src = id === 'original' ? '../siamese-v1/sleep/standing.png' : 'parts/' + id + '.png';
        await img.decode();
      })
    );
    return images;
  }
  // Replace a registered clothing set without touching any of the body textures.
  function withCoat(images, replacement) {
    const result = { ...images };
    for (const node of rig.parts.filter((p) => p.slot === 'coat')) {
      const sprite = replacement[node.id],
        [, , w, h] = node.rect;
      if (!sprite || sprite.width !== w * rig.density || sprite.height !== h * rig.density)
        throw new Error('Unexpected dimensions for ' + node.id);
      result[node.id] = sprite;
    }
    return result;
  }
  return { render, point, load, byId, withCoat };
})();
