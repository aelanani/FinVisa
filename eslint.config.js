// قواعد محدودة للأخطاء الحقيقية بس (الملفات بتتشارك globals فمش بنفعّل no-undef)
module.exports = [{
  files: ['*.js'],
  ignores: ['eslint.config.js'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'script' },
  rules: { 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-unreachable': 'warn', 'no-cond-assign': 'warn', 'valid-typeof': 'error', 'use-isnan': 'error' }
}];
