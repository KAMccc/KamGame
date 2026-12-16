const DayView = (() => {
  const root = '../../siamese-v1';
  async function sheet(name) {
    const img = new Image();
    img.src = root + '/cycle/' + name + '.png';
    await img.decode();
    return img;
  }
  async function load() {
    const [images, lower, stretch] = await Promise.all([
      WalkView.load(), sheet('lower'), sheet('stretch'), Nap.load(root + '/sleep'),
    ]);
    const heads = await WalkFace.load(images);
    const drawRig = Follow.create();
    const tmp = document.createElement('canvas');
    tmp.width = 662;
    tmp.height = 540;
    const g = tmp.getContext('2d');
    function draw(c, state, mirror = false) {
      c.clearRect(0, 0, 680, 510);
      c.save();
      if (mirror) {
        c.translate(680, 0);
        c.scale(-1, 1);
      }
      if (state.kind === 'rig') {
        g.clearRect(0, 0, 662, 540);
        drawRig(g, images, state.pose, {
          heads, face: state.face, strength: state.strength, drape: true, swing: true, belly: true,
        });
        // B4 projects (141,225) to (331,496). Match V1's (347,452).
        c.drawImage(tmp, 16, -44);
      } else {
        if (state.kind === 'nap') Cat.paint(c, state);
        else {
          const [id, x, y, w, h, left, contact, scale] = Cat.poses[state.name];
          c.drawImage(id ? stretch : lower, x, y, w, h, left, 452 - (contact - y) * scale, w * scale, h * scale);
        }
        c.globalCompositeOperation = 'destination-over';
        const low = ['fold', 'tuck', 'rest', 'sink', 'sleep', 'peek', 'lift'].includes(state.name);
        c.translate(337, 450);
        c.scale(low ? 322 : 272, low ? 29 : 22);
        const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        shadow.addColorStop(0, low ? '#6035185c' : '#6035183e');
        shadow.addColorStop(1, '#60351800');
        c.fillStyle = shadow;
        c.fillRect(-1, -1, 2, 2);
      }
      c.restore();
    }
    return draw;
  }
  function hit(state, mirror, x, y) {
    if (state.kind === 'nap') return Cat.hit(x, y, state, mirror) ? 'sleep' : null;
    if (state.kind !== 'rig') return null;
    const pt = new DOMMatrix(state.pose.bones.head).inverse().transformPoint({
      x: ((mirror ? 680 - x : x) - 65) / 2, y: (y - 2) / 2,
    });
    if (pt.y >= 0 && pt.y < 54 && pt.x >= 151 && pt.x <= 270) return pt.x > 220 ? 'far' : 'near';
    return Siamese.headHit(pt.x, pt.y, false) ? 'pet' : null;
  }
  return { load, hit };
})();
