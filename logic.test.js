// بيسحب دوال من app-main.js ويختبرها من غير متصفح
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app-main.js'), 'utf8').replace(/\r/g, '');
function grab(name) {
  const m = src.match(new RegExp(`^function ${name}\\(.*\\}$`, 'm')) || src.match(new RegExp(`^function ${name}\\([\\s\\S]*?^\\}`, 'm'));
  assert.ok(m, `الدالة ${name} مش موجودة`);
  return m[0];
}
const ctx = vm.createContext({ BGT_CATS: [], BGT_INC_CATS: [], _normDigits: s => String(s), _stripInvisible: s => String(s || '') });
vm.runInContext(['_bkClone', '_bkRichness', '_bkMergeBudget', '_bgtItemCount'].map(grab).join('\n'), ctx);
const year = (name, items) => ({ name, months: [{ name: 'يناير', items, incomeSources: [] }] });

test('عدّ بنود الميزانية', () => assert.strictEqual(ctx._bgtItemCount([year('2026', [1, 2])]), 2));
test('الدمج ما بيمسحش الشهر الأغنى ببيانات', () => {
  const out = ctx._bkMergeBudget({ years: [year('2026', [1, 2])] }, { years: [year('2026', [1])] });
  assert.strictEqual(ctx._bgtItemCount(out.years), 2);
});
test('الدمج بيضيف السنين الجديدة بالترتيب', () => {
  const out = ctx._bkMergeBudget({ years: [year('2026', [])] }, { years: [year('2025', [1])] });
  assert.strictEqual(out.years.map(y => y.name).join(), '2025,2026');
});
