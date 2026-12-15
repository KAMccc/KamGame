// Scan game text with TypeScript so comments, imports and system dialogs
// do not affect the bundled Canvas font. The subset builder uses the same list.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');
const scripts = path.resolve(__dirname, '../assets/scripts');
const fonts = path.resolve(__dirname, '../assets-wechat/fonts');
const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');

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
  return { sourceHashes, unionForSubset: { chars: Array.from(chars).sort().join('') } };
}
function verify(data = collect(), dir = fonts) {
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'subset-report.json'), 'utf8'));
  const font = report.fonts.find((f) => f.output === 'mimi-kai-medium-subset.ttf');
  if (
    !font ||
    font.missing_from_source_count ||
    font.output_sha256 !== sha(fs.readFileSync(path.join(dir, font.output)))
  ) {
    throw Error('LXGW subset does not match its verified report');
  }
  const missing = Array.from(data.unionForSubset.chars).filter((c) => !report.charset.chars.includes(c));
  if (missing.length) throw Error('Missing Canvas glyphs ' + missing.join('') + ' — run subset-fonts.py');
}
module.exports = { collect, verify };
if (require.main === module) {
  const data = collect();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(data));
  else {
    verify(data);
    console.log('Canvas font coverage OK');
  }
}
