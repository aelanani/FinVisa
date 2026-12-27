const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('كل ملفات JS سليمة syntax', () => {
  for (const f of fs.readdirSync(root).filter(f => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', path.join(root, f)]);
});
test('الملفات المذكورة في index.html و sw.js موجودة', () => {
  for (const m of read('index.html').matchAll(/<(?:script|link)[^>]+(?:src|href)="(?!https?:|data:|#)([^"?]+)/g))
    assert.ok(fs.existsSync(path.join(root, m[1])), m[1]);
  for (const m of read('sw.js').matchAll(/'\.\/([^'?]+\.\w+)/g)) assert.ok(fs.existsSync(path.join(root, m[1])), m[1]);
});
test('manifest صالح وقواعد قاعدة البيانات مقفولة على صاحبها', () => {
  JSON.parse(read('manifest.json'));
  const rules = JSON.parse(read('database.rules.json')).rules;
  assert.deepStrictEqual(Object.keys(rules).filter(k => k[0] !== '.'), ['$uid']);
  for (const k of ['.read', '.write']) assert.match(rules.$uid[k], /auth\.uid === \$uid/);
});
test('أداة التحقق من النسخ', () => {
  const check = require('../tools/verify-backup.js');
  assert.deepStrictEqual(check({ app: 'mataa-backup', version: 2, data: { state: { '2026-12': {} } } }), []);
  assert.ok(check({}).length);
});

test('app-main.js و index.html مبنيين من src/ والإصدار متطابق', () => {
  const join = d => fs.readdirSync(path.join(root, 'src', d)).sort().map(f => read(`src/${d}/${f}`)).join('');
  assert.strictEqual(read('app-main.js'), join('app'), 'شغّل python3 build.py');
  const bare = s => s.replace(/\?v=[\w-]+/g, '');
  assert.strictEqual(bare(read('index.html')), bare(join('html')), 'شغّل python3 build.py');
});
