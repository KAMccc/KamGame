const fs = require('node:fs'),
  path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\r\n/g, '\n');
const out = path.resolve(process.argv[2] || path.join(__dirname, '../outputs/FourPaws/local'));
fs.mkdirSync(out, { recursive: true });
const assets = [
  'parade',
  'embrace',
  'icons',
  'finals',
  'poses2',
  'ink',
  'idle',
  'ready',
  'bat',
  'down',
  'hop',
  'ball',
  'hug',
  'push',
  'run',
  'bear',
];
const source = ['board', 'levels', 'paint', 'effects', 'sim'].map((x) => read(x + '.js'));
source.push(
  'const duo=(()=>{',
  ...['pets', 'ragdoll', 'tail', 'idle', 'tricks'].map((x) => read(x + '.js')),
  '})();',
  read('scene.js'),
  read('game.js'),
  'const ready=[];',
);
for (const key of [...assets, 'pic', 'ginger', 'atlas', 'wash', 'sunset']) {
  const variable = assets.includes(key) ? 'A.' + key : key;
  if (assets.includes(key)) source.push(variable + '=new Image();');
  const img = fs.readFileSync(path.join(__dirname, 'art', key + '.webp'));
  source.push(
    variable +
      ".src='data:image/webp;base64," +
      img.toString('base64') +
      "';ready.push(" +
      variable +
      '.decode());',
  );
}
source.push(`Promise.all(ready).then(()=>{
 paper();load();listen();render();
 document.getElementById('loading').remove();cv.hidden=false;
 requestAnimationFrame(frame)
}).catch(err=>{document.getElementById('loading').textContent='加载失败，请刷新重试';console.error(err)});`);
const game = source.join('\n');
new Function(game);
fs.writeFileSync(
  path.join(out, 'index.html'),
  read('shell.html').replace('/*GAME*/', () => game),
);
