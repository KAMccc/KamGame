const WalkView = (() => {
  async function load(src = (id) => '../parts/' + id + '.png') {
    const images = {};
    await Promise.all(
      rig.parts.map(async ({ id }) => {
        const img = (images[id] = new Image());
        img.src = src(id);
        await img.decode();
      })
    );
    return images;
  }
  function shade(c, x, y, w, h, a) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(95,53,23,' + a + ')');
    g.addColorStop(1, 'rgba(95,53,23,0)');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  // Draw both sections into a shared buffer, joined on a source pixel boundary.
  // Both bones use the same horizontal axis there, even during toe roll.
  const buffers = new Map();
  function paw(c, img, p, bones) {
    const [x, y, w, h] = p.rect;
    const id = p.parent,
      pad = bones[id + 'Pad'],
      shin = bones[p.id];
    const cut = Walk.legs.find((l) => l.id === id).sole[1] - 11;
    const span = cut - y;
    const a = pad[0] * shin[2] + pad[1] * shin[3];
    const b = pad[0] * shin[3] - pad[1] * shin[2];
    const W = w + 100,
      H = h + 60;
    if (!buffers.has(id)) {
      const cv = document.createElement('canvas');
      cv.width = W * rig.density;
      cv.height = H * rig.density;
      buffers.set(id, cv.getContext('2d'));
    }
    const g = buffers.get(id);
    g.setTransform(rig.density, 0, 0, rig.density, 0, 0);
    g.clearRect(0, 0, W, H);
    g.translate(50, 40 + span);
    g.drawImage(img, 0, span * rig.density, img.width, img.height - span * rig.density, 0, 0, w, h - span);
    g.transform(1, 0, a, b, 0, 0);
    g.drawImage(img, 0, 0, img.width, span * rig.density, 0, -span, w, span);
    c.transform(...pad);
    c.drawImage(g.canvas, x - 50, y - 40, W, H);
  }
  // The drawn underside of the standing thigh crosses the belly on the
  // forward step. Feather only the overlap, preserving its outside edge.
  function thigh(c, images, p, bones) {
    const [x, y, w, h] = p.rect;
    if (!buffers.has(p.id + 'Blend')) {
      const cv = document.createElement('canvas');
      cv.width = w * rig.density;
      cv.height = h * rig.density;
      buffers.set(p.id + 'Blend', cv.getContext('2d'));
    }
    const g = buffers.get(p.id + 'Blend');
    g.setTransform(rig.density, 0, 0, rig.density, 0, 0);
    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(-x, -y);
    const relative = new DOMMatrix(bones[p.id]).inverse().multiply(new DOMMatrix(bones.body));
    g.transform(relative.a, relative.b, relative.c, relative.d, relative.e, relative.f);
    g.drawImage(images.body, ...(images.bounds?.body ?? rig.parts.find((node) => node.id === 'body').rect));
    g.restore();
    const fade = g.createLinearGradient(43, 38, 56, 48);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(1, 'rgba(0,0,0,.76)');
    g.globalCompositeOperation = 'destination-in';
    g.globalAlpha = Math.max(
      0,
      Math.min(1, (Walk.transform(bones[p.id + 'Pad'], Walk.legs[0].sole)[0] - Walk.legs[0].sole[0]) / 40)
    );
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-out';
    g.drawImage(images[p.id], 0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    c.transform(...bones[p.id]);
    c.drawImage(g.canvas, ...p.rect);
  }
  // Bind a grid to the original C-shaped tail by its angular position around
  // the curl. Blend adjacent bones at each vertex, so its root stays pinned.
  const spineAngle = ([x, y]) => Math.atan2(76 - y, 69 - x);
  const zones = Walk.spine.slice(1).map((p, i) => (spineAngle(Walk.spine[i]) + spineAngle(p)) / 2);
  function vertex(x, y) {
    const angle = spineAngle([x, y]);
    let i = 0;
    while (i < zones.length - 2 && angle > zones[i + 1]) i++;
    const weight = Math.min(1, Math.max(0, (angle - zones[i]) / (zones[i + 1] - zones[i])));
    return { src: [x, y], i, weight };
  }
  const tailRect = rig.parts.find((p) => p.id === 'tail').rect;
  const grid = Array.from({ length: 13 }, (_, r) =>
    Array.from({ length: 10 }, (_, k) =>
      vertex(tailRect[0] + (k * tailRect[2]) / 9, tailRect[1] + (r * tailRect[3]) / 12)
    )
  );
  // Source triangles are axis aligned at the first corner. Draw once at
  // source density using additive coverage to avoid hairlines on shared edges.
  function triangle(g, img, A, B, C) {
    const [x, y] = A.src,
      [u, v] = A.dst;
    const dx = B.src[0] - x,
      dy = C.src[1] - y;
    g.save();
    g.translate(u, v);
    g.transform((B.dst[0] - u) / dx, (B.dst[1] - v) / dx, (C.dst[0] - u) / dy, (C.dst[1] - v) / dy, 0, 0);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(dx, 0);
    g.lineTo(0, dy);
    g.closePath();
    g.clip();
    g.drawImage(img, tailRect[0] - x, tailRect[1] - y, tailRect[2], tailRect[3]);
    g.restore();
  }
  function tail(c, img, links) {
    const d = rig.density;
    if (!buffers.has('tail')) {
      const cv = document.createElement('canvas');
      cv.width = 160 * d;
      cv.height = 180 * d;
      buffers.set('tail', cv.getContext('2d'));
    }
    const g = buffers.get('tail');
    g.setTransform(d, 0, 0, d, 24 * d, 24 * d);
    g.clearRect(-24, -24, 160, 180);
    g.globalCompositeOperation = 'lighter';
    for (const row of grid)
      for (const v of row) {
        const a = Walk.transform(links[v.i], v.src),
          b = Walk.transform(links[v.i + 1], v.src);
        v.dst = [a[0] + (b[0] - a[0]) * v.weight, a[1] + (b[1] - a[1]) * v.weight];
      }
    for (let r = 1; r < grid.length; r++)
      for (let k = 1; k < grid[r].length; k++) {
        // Skip the empty space between the tip and base.
        if (k >= 6 && r >= 6 && r <= 8) continue;
        const B = grid[r - 1][k],
          C = grid[r][k - 1];
        triangle(g, img, grid[r - 1][k - 1], B, C);
        triangle(g, img, grid[r][k], C, B);
      }
    c.drawImage(g.canvas, -24, -24, 160, 180);
  }
  function draw(c, images, pose, { coat = true, guides = false, flip = false, small = false, face, heads } = {}) {
    const { width: w, height: h } = c.canvas;
    const scale = small ? ((165 / 270) * w) / c.canvas.clientWidth : Math.min(w / 331, h / 270);
    c.save();
    c.translate(w / 2, small ? h * 0.64 : h / 2);
    c.scale(flip ? -scale : scale, scale);
    c.translate(-141, -112);
    shade(c, 136, 224, 133, 11, 0.19);
    pose.steps.forEach(({ foot: [x, y] }, i) => {
      const floor = Walk.legs[i].sole[1];
      shade(c, x, floor, 21, 3.4, 0.31 * Math.exp((y - floor) / 5));
    });
    for (const p of rig.parts) {
      if (!coat && p.slot === 'coat') continue;
      c.save();
      if (p.id === 'tail' && pose.tailLinks) tail(c, images.tail, pose.tailLinks);
      else if (p.id === 'hindNear') thigh(c, images, p, pose.bones);
      else if (p.id.endsWith('Paw')) paw(c, images[p.id], p, pose.bones);
      else {
        c.transform(...pose.bones[p.id]);
        if (face && p.id.startsWith('ear')) CatRig.render(c, images, face, [], p.id);
        else c.drawImage(face && p.id === 'head' ? heads[face.eye] : images[p.id], ...(images.bounds?.[p.id] ?? p.rect));
      }
      c.restore();
    }
    if (guides) {
      c.lineCap = 'round';
      for (const { shoulder, knee, foot, support } of pose.steps) {
        const color = support ? '#006452' : '#ac4b13';
        for (const [width, ink] of [
          [2.7, '#fff7df'],
          [1.35, color],
        ]) {
          c.lineWidth = width;
          c.strokeStyle = ink;
          c.beginPath();
          c.moveTo(...shoulder);
          c.lineTo(...knee);
          c.lineTo(...foot);
          if (support) {
            c.moveTo(foot[0] - 9, foot[1]);
            c.lineTo(foot[0] + 9, foot[1]);
          }
          c.stroke();
        }
        for (const [x, y] of [shoulder, knee, foot]) {
          c.beginPath();
          c.arc(x, y, 2.9, 0, Math.PI * 2);
          c.fillStyle = color;
          c.fill();
          c.lineWidth = 1;
          c.strokeStyle = '#fff7df';
          c.stroke();
        }
      }
    }
    c.restore();
  }
  return { load, draw };
})();
