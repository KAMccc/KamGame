require('./browser.cjs')('../home-v2/index.html', async (p, write) => {
  const src = await p.evaluate(() => {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.scale(8, 8);
    ctx.translate(-705, -164);
    ctx.clip(new Path2D(masks[0]));
    ctx.drawImage(art.pic, 0, 0);
    return cv.toDataURL();
  });
  write('reference.png', src);
});
