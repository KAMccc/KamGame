// Renders a specimen of the generated font subsets with the game's actual UI
// copy + the 226-char required set. Uses a local HTTP server so FontFace can load
// the TTFs without file:// CORS issues. Writes docs/wechat/evidence/font-specimen.png.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..', '..', '..'); // E:/KamGame/Mimi
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].find((p) => p && fs.existsSync(p));

const charset = JSON.parse(fs.readFileSync(path.join(__dirname, 'mimi-characters.json'), 'utf8')).unionForSubset.chars;
const FONTS = [
  { key: 'tangyuan', file: 'mimi-rounded-subset.ttf', family: 'MimiRoundedSubset', weight: 'normal', label: '当前游戏字体：TangYuan 子集 74KB（280/280；· ½ − 已由 LXGW 补齐；normal）' },
  { key: 'lxgw-normal', file: 'mimi-kai-medium-subset.ttf', family: 'MimiKaiSubset', weight: 'normal', label: '备选：LXGW WenKai Medium 子集 133KB（normal）' },
  { key: 'lxgw-bold', file: 'mimi-kai-medium-subset.ttf', family: 'MimiKaiSubset', weight: 'bold', label: 'LXGW WenKai Medium 子集（bold 合成测试）' },
  { key: 'zcool', file: 'mimi-playful-subset.ttf', family: 'MimiPlayfulSubset', weight: 'normal', label: '备选：ZCOOL KuaiLe 子集 39KB（缺 ½，回退系统字体）' },
  { key: 'fallback', file: null, family: 'KaiTi, STKaiti, sans-serif', weight: 'bold', label: '系统字体栈回退（归档/加载失败时）：bold KaiTi, STKaiti, sans-serif' },
];

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__specimen') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><html><meta charset="utf-8"><body style="margin:0"><canvas id="c"></canvas></body></html>');
    return;
  }
  const p = path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'font/ttf', 'Access-Control-Allow-Origin': '*' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 1620 } });
    await page.goto(`http://127.0.0.1:${port}/__specimen`);
    const png = await page.evaluate(async ({ fonts, charset }) => {
      const loaded = [];
      for (const f of fonts) {
        if (!f.file) { loaded.push({ key: f.key, status: 'system' }); continue; }
        const face = new FontFace(f.family, `url(/assets-wechat/fonts/${f.file})`);
        await face.load();
        document.fonts.add(face);
        loaded.push({ key: f.key, status: face.status });
      }
      await document.fonts.ready;
      const W = 940, H = 1760;
      const cv = document.getElementById('c');
      cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      c.fillStyle = '#fff0da'; c.fillRect(0, 0, W, H);
      c.textBaseline = 'middle';
      let y = 34;
      for (const f of fonts) {
        const stack = f.file ? `"${f.family}", sans-serif` : f.family;
        c.fillStyle = '#437969';
        c.font = 'bold 16px sans-serif';
        c.textAlign = 'left';
        c.fillText(f.label, 20, y);
        y += 26;
        c.fillStyle = '#614027';
        c.textAlign = 'left';
        c.font = `${f.weight} 30px ${stack}`;
        c.fillText('喵了个咪 · 四猫出击', 20, y); y += 38;
        c.font = `${f.weight} 22px ${stack}`;
        c.fillText('橘猫  暹罗猫  奶牛猫  布偶猫', 20, y); y += 30;
        c.fillText('肉垫直拳 双爪撼地 火轮三撞 升龙坠击 大橘压顶', 20, y); y += 28;
        c.fillText('轻爪快拍 破空重扑 纸鱼三连 月影分身 星河神爪', 20, y); y += 28;
        c.fillText('喵喵发球 强力扣杀 弹射三连 闪电回旋 超级世界波', 20, y); y += 28;
        c.fillText('小熊出击 熊熊飞扑 玩偶连击 梦境游行 巨熊抱抱', 20, y); y += 28;
        c.fillText('2–3  4–5  6–7  8–9  10+   −24   −36   下一击 · 暹罗猫   ½ 慢放   剩 6 步   第 3 波', 20, y); y += 28;
        c.fillText('大 橘 压 顶    星 河 神 爪    巨 熊 抱 抱    猫咪准备中…', 20, y); y += 30;
        // Required 226 chars.
        c.fillStyle = '#8a6a48';
        c.font = `12px ${stack}`;
        for (let off = 0; off < charset.length; off += 70) {
          c.fillText(charset.slice(off, off + 70), 20, y);
          y += 17;
        }
        y += 9;
        c.strokeStyle = '#e0c9a8'; c.lineWidth = 1; c.beginPath(); c.moveTo(20, y - 12); c.lineTo(W - 20, y - 12); c.stroke();
        y += 12;
      }
      return { png: cv.toDataURL('image/png').split(',')[1], loaded };
    }, { fonts: FONTS, charset });
    fs.writeFileSync(path.join(__dirname, 'font-specimen.png'), Buffer.from(png.png, 'base64'));
    console.log(JSON.stringify(png.loaded, null, 2));
    console.log('saved font-specimen.png', fs.statSync(path.join(__dirname, 'font-specimen.png')).size, 'bytes');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); server.close(); process.exit(1); });
