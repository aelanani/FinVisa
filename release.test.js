const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('رقم الإصدار متطابق في release.js و package.json و CHANGELOG', () => {
  const v = JSON.parse(read('package.json')).version;
  assert.ok(read('release.js').includes(`VERSION = '${v}'`));
  assert.ok(read('CHANGELOG.md').includes(`## ${v}`));
});
test('سجل الأخطاء بيحتفظ بآخر 20 بس', () => {
  const store = {}, window = { addEventListener() {} };
  vm.runInNewContext(read('release.js'), { window, navigator: {}, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } } });
  for (let i = 0; i < 25; i++) window.logError('t', new Error('e' + i));
  assert.strictEqual(window.vaultDiagnostics().errors.length, 20);
});
