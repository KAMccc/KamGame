require('../browser.cjs')('index.html', async (p, write) => {
  write(
    'sleep/standing.png',
    await p.evaluate(() => {
      const cv = document.createElement('canvas');
      cv.width = 1140;
      cv.height = 928;
      const c = cv.getContext('2d');
      c.scale(4, 4);
      Siamese.paint(c, 'open');
      return cv.toDataURL();
    })
  );
});
