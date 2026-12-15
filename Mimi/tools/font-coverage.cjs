// Scan game text with TypeScript so comments, imports and system dialogs
// do not affect the bundled Canvas font. The subset builder uses the same list.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');
const scripts = path.resolve(__dirname, '../assets/scripts');
const fonts = path.resolve(__dirname, '../assets-wechat/fonts');
const concept = path.resolve(__dirname, '../docs/ui/concepts');
const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');

// Visible text baked into assets/art/garden.png by tools/garden-atlas.cjs.
// These labels come from the concept sources, not from Canvas script literals;
// they need the same font coverage as on-screen text.
function bakedGardenText() {
  const html = fs.readFileSync(path.join(concept, 'garden.html'), 'utf8');
  const meters = fs.readFileSync(path.join(concept, 'garden-meters.js'), 'utf8');
  const texts = [];
  const actions = html.match(/const actions\s*=\s*\[([^\]]*)\]/);
  if (actions) {
    for (const m of actions[1].matchAll(/'([^']+)'|"([^"]+)"/g)) texts.push(m[1] || m[2]);
  }
  // Victory SVG text and the next-wave button are the only other visible text.
  for (const m of meters.matchAll(/<text\b[^>]*>([^<]+)<\/text>/g)) texts.push(m[1].trim());
  for (const m of meters.matchAll(/class="next">([^<]+)<\/button>/g)) texts.push(m[1].trim());
  if (!texts.length) throw new Error('No baked garden text found for font coverage');
  return texts;
}

function collect(dir = scripts) {
  const chars = new Set();
  const sourceHashes = {};
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.ts') || file === 'Platform.ts') continue;
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    sourceHashes[file] = sha(text);
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
    function visit(node) {
      if (
        ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      ) {
        for (const c of node.text) if (c.codePointAt(0) >= 0x80) chars.add(c);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  const bakedTexts = bakedGardenText();
  for (const text of bakedTexts) for (const c of text) if (c.codePointAt(0) >= 0x80) chars.add(c);
  return {
    sourceHashes,
    bakedArtTexts: bakedTexts,
    unionForSubset: { chars: Array.from(chars).sort().join('') },
  };
}
function verify(data = collect(), dir = fonts) {
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'subset-report.json'), 'utf8'));
  // The shipped WeChat font is the TangYuan subset (missing · ½ − are filled
  // from LXGW WenKai at subset-build time, see assets-wechat/fonts/README.md).
  const font = report.fonts.find((f) => f.output === 'mimi-rounded-subset.ttf');
  if (
    !font ||
    font.output_uncovered_count !== 0 ||
    font.output_sha256 !== sha(fs.readFileSync(path.join(dir, font.output)))
  ) {
    throw Error('TangYuan subset does not match its verified report');
  }
  const missing = Array.from(data.unionForSubset.chars).filter((c) => !report.charset.chars.includes(c));
  if (missing.length) throw Error('Missing Canvas glyphs ' + missing.join('') + ' — run subset-fonts.py');
}
module.exports = { collect, verify, bakedGardenText };
if (require.main === module) {
  const data = collect();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(data));
  else {
    verify(data);
    console.log('Canvas font coverage OK');
  }
}
