// فحص ثابت لملف القواعد (مش بديل عن تجربته في Rules Playground)
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const rules = JSON.parse(fs.readFileSync(path.join(root, 'database.rules.json'), 'utf8')).rules;
test('الافتراضي مقفول', () => { assert.strictEqual(rules['.read'], false); assert.strictEqual(rules['.write'], false); });
test('كل مسار بيكتب فيه التطبيق مسموح في القواعد', () => {
  const src = fs.readdirSync(path.join(root, 'src/app')).map(f => fs.readFileSync(path.join(root, 'src/app', f), 'utf8')).join('');
  for (const [, p] of src.matchAll(/uid \+ '\/(\w+)/g)) assert.ok(rules.$uid[p], p);
});
