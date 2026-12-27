// بيانات الإصدار + سجل أخطاء محلي (على الجهاز بس، مفيش أي إرسال). من الـ Console: vaultDiagnostics()
(function () {
  var VERSION = '1.1.3', KEY = 'vaultErrorLog';
  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  window.logError = function (kind, err) {
    try {
      var log = read();
      log.push({ at: new Date().toISOString(), v: VERSION, kind: kind, msg: String((err && err.message) || err).slice(0, 300), stack: String((err && err.stack) || '').slice(0, 800) });
      localStorage.setItem(KEY, JSON.stringify(log.slice(-20)));
    } catch (e) {}
  };
  window.APP_VERSION = VERSION;
  window.vaultDiagnostics = function () { return { version: VERSION, userAgent: navigator.userAgent, errors: read() }; };
  window.addEventListener('error', function (e) { window.logError('error', e.error || e.message); });
  window.addEventListener('unhandledrejection', function (e) { window.logError('promise', e.reason); });
})();
