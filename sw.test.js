const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
function load({ fail = '' } = {}) {
  const on = {}, added = [], cache = { add: r => { added.push(r); return r.url.includes(fail || '\0') ? Promise.reject(new Error('x')) : Promise.resolve(); }, match: async () => 'cached-index' };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8'), {
    self: { addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => {}, location: { origin: 'https://x' } },
    caches: { open: async () => cache }, Request: function (url, o) { this.url = url; this.cache = o.cache; }, URL, console: { log() {}, warn() {} }, fetch: async () => 'net'
  });
  const run = (n, e = {}) => { let p; on[n]({ ...e, waitUntil: x => { p = x; }, respondWith: x => { p = x; } }); return p; };
  return { run, added };
}
test('التثبيت بيتخطى كاش المتصفح', async () => { const s = load(); await s.run('install'); assert.ok(s.added.every(r => r.cache === 'reload')); });
test('فشل ملف كود بيفشل التثبيت', async () => { await assert.rejects(load({ fail: 'app-main' }).run('install')); });
test('فشل أيقونة ما يفشلش التثبيت', async () => { await load({ fail: 'icon-192' }).run('install'); });
test('فتح التطبيق من الكاش', async () => { assert.strictEqual(await load().run('fetch', { request: { url: 'https://x/FinVisa/', mode: 'navigate' } }), 'cached-index'); });
