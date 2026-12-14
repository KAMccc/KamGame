// Gestures and battle timing never wait for the original sheets.
const mini = new Image();
const lookup = new Map();
const pending = new Set();
let downloads = 0;
for (const [key, sheet] of Object.entries(sheets)) {
  const im = artwork[key];
  im.width = sheet.w;
  im.height = sheet.h;
  lookup.set(im, sheet);
}
function drawSheet(im, x, y, w, h, dx, dy, dw, dh) {
  const sheet = lookup.get(im);
  if (sheet.ready) {
    c.drawImage(im, x, y, w, h, dx, dy, dw, dh);
    return;
  }
  c.drawImage(
    mini,
    sheet.left + x * sheet.sx,
    sheet.top + y * sheet.sy,
    w * sheet.sx,
    h * sheet.sy,
    dx,
    dy,
    dw,
    dh,
  );
  if (!sheet.busy && !pending.has(im) && (!sheet.retry || Date.now() > sheet.retry)) {
    pending.add(im);
    pump();
  }
}
async function decodeImage(im, url) {
  if (im.decode) {
    im.src = url;
    await im.decode();
  } else {
    await new Promise((resolve, reject) => {
      im.onload = resolve;
      im.onerror = reject;
      im.src = url;
    });
  }
}
function pump() {
  while (downloads < 2 && pending.size) {
    const im = pending.values().next().value;
    pending.delete(im);
    const sheet = lookup.get(im);
    sheet.busy = true;
    downloads++;
    im.fetchPriority = 'low';
    decodeImage(im, sheet.url)
      .then(
        () => {
          sheet.ready = true;
        },
        () => {
          sheet.retry = Date.now() + 60000;
        },
      )
      .finally(() => {
        sheet.busy = false;
        downloads--;
        pump();
      });
  }
}
// Prefetch the most promising group and the current cat. Other moves request
// their full-size sheets when first drawn. Conserve data on metered connections.
function warmUp() {
  if (navigator.connection?.saveData) return;
  const best = options(s)[0];
  if (!best) return;
  const cat = s.b[best.i];
  const keys = [
    ['ginger', 'sunset'],
    ['atlas', 'wash'],
    ['poses2', 'ball', 'ink', 'finals'],
    ['poses2', 'bear', 'ink', 'finals', 'embrace', 'parade'],
  ][cat];
  for (const key of [['ginger', null, 'idle', 'hug'][active], ...keys]) {
    if (key && !sheets[key].busy && !sheets[key].ready && !sheets[key].retry) pending.add(artwork[key]);
  }
  pump();
}
const meter = document.getElementById('bar'),
  label = document.getElementById('percent');
const total = bootFiles.pic.bytes + bootFiles.mini.bytes;
let received = 0;
function progress(bytes) {
  received += bytes;
  const value = Math.min(99, Math.floor((received * 100) / total));
  meter.style.width = value + '%';
  label.textContent = value + '%';
}
async function loadCore(im, file) {
  if (location.protocol === 'file:') {
    await decodeImage(im, file.url);
    progress(file.bytes);
    return;
  }
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 30000);
  try {
    const res = await fetch(file.url, { signal: abort.signal });
    if (!res.ok) throw Error('HTTP ' + res.status);
    let blob;
    if (res.body?.getReader) {
      const reader = res.body.getReader(),
        parts = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        progress(value.byteLength);
      }
      blob = new Blob(parts, { type: 'image/webp' });
    } else {
      blob = await res.blob();
      progress(blob.size);
    }
    const url = URL.createObjectURL(blob);
    try {
      await decodeImage(im, url);
    } finally {
      URL.revokeObjectURL(url);
    }
  } finally {
    clearTimeout(timer);
  }
}
async function boot() {
  try {
    await Promise.all([loadCore(pic, bootFiles.pic), loadCore(mini, bootFiles.mini)]);
    paper();
    load();
    listen();
    render();
    document.getElementById('loading').remove();
    cv.hidden = false;
    requestAnimationFrame(frame);
    requestAnimationFrame(warmUp);
  } catch (err) {
    document.getElementById('status').textContent = '猫咪走散了';
    const retry = document.getElementById('retry');
    retry.hidden = false;
    retry.onclick = () => location.reload();
    console.error(err);
  }
}
boot();
