// بيقفل على عدد أخطاء الأنواع الحالي: يفشل لو أي ملف زادت أخطاؤه.  تحديث الأساس: node tools/typecheck.js --update
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), file = path.join(__dirname, 'type-baseline.json');
const r = spawnSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', 'jsconfig.json', '--pretty', 'false'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
if (r.error || ![0, 1, 2].includes(r.status)) { console.error(r.error || r.stdout + r.stderr); process.exit(1); }
const now = {};
for (const m of r.stdout.matchAll(/^(.+?)\(\d+,\d+\): error (TS\d+)/gm)) now[`${m[1]} ${m[2]}`] = (now[`${m[1]} ${m[2]}`] || 0) + 1;
if (process.argv.includes('--update')) { fs.writeFileSync(file, JSON.stringify(now, null, 1) + '\n'); process.exit(0); }
const base = JSON.parse(fs.readFileSync(file, 'utf8'));
const worse = Object.keys(now).filter(k => now[k] > (base[k] || 0));
worse.forEach(k => console.error(`${k}: ${base[k] || 0} -> ${now[k]}`));
console.log(worse.length ? 'ظهرت أخطاء أنواع جديدة' : 'مفيش أخطاء أنواع جديدة');
process.exit(worse.length ? 1 : 0);
