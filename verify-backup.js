// الاستخدام: node tools/verify-backup.js vault-backup-....json
function check(b) {
  const errors = [];
  if (!b || b.app !== 'mataa-backup') errors.push('app غير صحيح');
  if (!b || ![1, 2].includes(b.version)) errors.push('version غير معروف');
  const d = (b && b.data) || {};
  if (!d.state || typeof d.state !== 'object') errors.push('data.state ناقص');
  else if (!Object.keys(d.state).some(k => /^\d{4}-\d{2}$/.test(k))) errors.push('مفيش أي شهر في state');
  return errors;
}
module.exports = check;
if (require.main === module) {
  const data = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  const errors = check(data);
  console.log(errors.length ? errors.join('\n') : 'النسخة سليمة' + (data.data.budget ? '' : ' (تنبيه: من غير ميزانية)'));
  process.exitCode = errors.length ? 1 : 0;
}
