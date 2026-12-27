const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app-main.js'), 'utf8').replace(/\r/g, '');
test('بيانات كل حساب بتتعزل وترجع لصاحبها', () => {
  const s = {}, ctx = { STORAGE_KEY: 'inv', BGT_KEY: 'bgt', WALLETS_KEY: 'w', REMINDERS_KEY: 'r', localStorage: { getItem: k => k in s ? s[k] : null, setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; } } };
  vm.runInNewContext(src.match(/^function _isolateAccount\([\s\S]*?^\}/m)[0], ctx);
  assert.strictEqual(ctx._isolateAccount('A'), false);
  s.inv = 'بيانات A';
  assert.strictEqual(ctx._isolateAccount('B'), true);
  assert.strictEqual(s.inv, undefined);
  s.inv = 'بيانات B';
  ctx._isolateAccount('A');
  assert.strictEqual(s.inv, 'بيانات A');
});
