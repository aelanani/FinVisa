const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'app-main.js'), 'utf8').replace(/\r/g, '');
const ctx = vm.createContext({});
vm.runInContext(['_norm', '_changedPaths'].map(n => src.match(new RegExp(`^function ${n}\\([\\s\\S]*?^\\}`, 'm'))[0]).join('\n'), ctx);
const apply = (doc, changes) => { const out = structuredClone(doc); for (const [p, v] of Object.entries(changes)) { const k = p.split('/'), last = k.pop(); let o = out; for (const s of k) o = o[s] = o[s] || {}; if (v === null) delete o[last]; else o[last] = structuredClone(v); } return out; };
test('جهاز قديم ما بيمسحش تعديل جهاز تاني', () => {
  const base = { '2026-11': { visa: [1] }, '2026-12': { visa: [1], certs: [1] } };
  const other = structuredClone(base); other['2026-12'].certs = [1, 2];
  const mine = structuredClone(base); mine['2026-12'].visa = [9];
  const merged = apply(other, ctx._changedPaths(base, mine, 2));
  assert.deepStrictEqual(merged['2026-12'], { visa: [9], certs: [1, 2] });
});
test('من غير تغيير مفيش كتابة، والمسح بيتبعت null', () => {
  assert.strictEqual(Object.keys(ctx._changedPaths({ a: 1, b: [] }, { a: 1 }, 2)).length, 0);
  assert.strictEqual(ctx._changedPaths({ a: 1 }, {}, 2).a, null);
});
