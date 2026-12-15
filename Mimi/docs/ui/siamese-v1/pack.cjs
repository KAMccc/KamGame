// Register both eye pairs against the original standing sprite. Store at 3x local scale.
require('./browser.cjs')('../home-v2/index.html', async (p, write) => {
  const layers = await p.evaluate(async () => {
    const img = new Image();
    img.src = '../siamese-v1/lids-source.png';
    await img.decode();
    function surface(w, h) {
      const el = document.createElement('canvas');
      el.width = w;
      el.height = h;
      return el.getContext('2d');
    }
    const mask = surface(576, 264);
    mask.translate(-400, -448);
    mask.fill(
      new Path2D(
        'M419 490 Q554 438 699 525 Q810 583 795 693 Q575 754 475 568 L453 534 L420 527Z M877 630 Q881 548 941 508 Q971 553 969 702 Q937 717 888 695Z'
      )
    );
    const blue = surface(576, 264);
    blue.filter = 'blur(6px)';
    blue.drawImage(mask.canvas, 0, 0);
    blue.filter = 'none';
    blue.drawImage(mask.canvas, 0, 0);
    return [false, true].map((closed) => {
      const ctx = surface(576, 264);
      ctx.translate(-400, -448);
      ctx.imageSmoothingQuality = 'high';
      // Local registration by eyelid corners. Never copy the full head.
      ctx.drawImage(img, closed ? 1237 : 345, 380, closed ? 342 : 362, 222, 400, 448, 404, 264);
      ctx.drawImage(img, closed ? 1649 : 759, 400, closed ? 82 : 81, 202, 859, 448, 110, 264);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(blue.canvas, 400, 448);
      const out = surface(216, 99);
      out.imageSmoothingQuality = 'high';
      out.drawImage(ctx.canvas, 0, 0, 216, 99);
      return out.canvas.toDataURL();
    });
  });
  write('half.png', layers[0]);
  write('closed.png', layers[1]);
});
