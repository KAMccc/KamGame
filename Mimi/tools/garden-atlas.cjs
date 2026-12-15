// Bake the approved DOM/SVG artwork into a single transparent 2x runtime sheet.
// No device chrome, character poses, changing text or gameplay logic in the atlas.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const font = fs.readFileSync('assets-wechat/fonts/mimi-rounded-subset.ttf').toString('base64');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 900 },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    await p.goto(pathToFileURL(path.resolve('docs/ui/concepts/garden.html')).href + '?meter=bloom#win');
    await p.waitForFunction(() => window.ready);
    await p.addStyleTag({
      content: `
 @font-face{font-family:"MimiRoundedSubset";src:url(data:font/ttf;base64,${font}) format("truetype");font-weight:normal;font-style:normal;font-display:block}
 #screen .tool,#screen .next,#screen .victory .award text{font-family:"MimiRoundedSubset",KaiTi,'Microsoft YaHei',sans-serif;font-weight:700}
 html,body,#screen{width:390px;height:900px;background:transparent}
 .sky{overflow:hidden}.sky:before{content:"";position:absolute;inset:0;background:url(landscapes.png) center top/488px 300%;filter:saturate(.78) blur(1.15px);mask-image:linear-gradient(transparent 5%,#0008 19%,#000 34%,#000 75%,#0007 82%,transparent 95%)}.sky:after{background:linear-gradient(180deg,#fffae800 8%,#fff6df38 38%,#fff2d04f 59%,#fff1ca57 68%,#ffebb43b 82%,#facf8b),radial-gradient(ellipse 92px 84px at 76% 56%,#fff4de47,transparent)}
 .sky{height:350px;clip-path:inset(0 0 12px 0)}
 .hero,.foe,.wx,.notch,.home,.tray,.shadow,.petalFx,.counterFx,.hp .stage,.hp #amount{display:none}
 #screen .wave,#screen .round{transform:translateY(302px)}
 #screen .wave,.count{font-size:0; text-shadow:none}
 #screen .hp{top:400px}
 #screen .victory{top:386px;visibility:visible;opacity:1}
 #screen .next{pointer-events:none}
 #screen .tools {top:680px}
 #screen .petals {bottom:101px}
 #screen .chip{width:42px;height:42px;position:absolute;overflow:visible;filter:drop-shadow(0 1.2px 1px #67402357)}
 #screen .chip .bud, #screen .chip .openFlower{opacity:1;transform:none}
 #screen .sample{position:absolute;top:818px;width:64px;height:64px}
 `,
    });
    await p.evaluate(() => {
      const screen = document.querySelector('#screen');
      screen.classList.remove('won');
      for (const el of document.querySelectorAll('.tool')) el.disabled = false;
      const wrap = document.createElement('div');
      wrap.style.cssText =
        'position:absolute;top:654px;left:0;width:390px;height:145px;background:radial-gradient(ellipse 395px 810px at 50% 110%,#fffada,#ffe7b0 36%,#e8ae69)';
      screen.insertBefore(wrap, screen.querySelector('.petals'));
      const stage = document.querySelector('.stage');
      for (const [i, selector] of ['.bud', '.openFlower'].entries()) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        el.setAttribute('viewBox', '0 4 42 42');
        el.setAttribute('class', 'chip');
        el.style.cssText = 'left:' + (10 + i * 50) + 'px;top:486px';
        el.append(stage.querySelector(selector).cloneNode(true));
        screen.append(el);
      }
      for (let i = 0; i < 4; i++) {
        const orig = document.querySelector('[data-face="' + i + '"]').parentElement;
        const el = orig.cloneNode(true);
        el.classList.add('sample');
        el.style.left = 10 + i * 80 + 'px';
        el.querySelector('canvas').getContext('2d').drawImage(orig.querySelector('canvas'), 0, 0);
        screen.append(el);
      }
    });
    await p.evaluate(() => document.fonts.ready);
    if (!(await p.evaluate(() => document.fonts.check('16px "MimiRoundedSubset"'))))
      throw new Error('MimiRoundedSubset failed to load for garden atlas');
    await p.screenshot({ path: 'assets/art/garden.png', omitBackground: true });
  } finally {
    await b.close();
  }
})();
