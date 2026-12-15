// Bundle a portable copy that runs from file:// without a build tool or a server.
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="style\.css"\s*\/?>/, () => '<style>' + read('style.css') + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const license = file === 'vendor/three.js' ? '/*\n' + read('vendor/three-LICENSE.txt') + '\n*/\n' : '';
    return '<script>' + license + read(file).replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
if (html.includes('<script src=') || !html.includes('<style>')) throw Error('Offline bundle is incomplete');
const out = path.resolve(__dirname, '../outputs/Moonveil/Moonveil.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(out);
