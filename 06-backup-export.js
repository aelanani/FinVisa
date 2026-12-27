// ── البيانات الأساسية للكروت والمديونيات (الحد الأقصى، تواريخ، إجمالي الدين…) — مستقلة عن المعاملات الشهرية ──
const _BK_VISA_BASE = ['name','limit','dueDay','startDate','period','pointsPct','pointsRedeemed','notes','dueNextMonth','cycleFrom','cycleTo'];
const _BK_DEBT_BASE = ['name','monthly','totalDebt','dueDay','createdAt','notes','startDate'];   // حقول ثابتة بس — المتبقي/المسدد/عدد الأقساط بتتحسب لكل شهر لوحده
function _bkPick(o, fields) { const r = {}; fields.forEach(f => { if (o[f] !== undefined && o[f] !== '') r[f] = _bkClone(o[f]); }); return r; }
// ترتيب الصف بين الصفوف اللي ليها نفس الاسم في نفس الشهر (عشان المديونيات المتكررة زي "سهولة" ما تتخلطش)
function _bkOcc(arr, i) { let n = 0; for (let j = 0; j < i; j++) if (arr[j] && arr[j].name === arr[i].name) n++; return n; }
// آخر قيمة معروفة لكل كارت/دين (بالاسم + رقم التكرار) عبر كل الشهور
function _bkCollectBase(st) {
  const out = { visa: {}, debts: {} };
  Object.keys(st).filter(k => _BK_MONTH_RE.test(k)).sort().forEach(k => {
    const m = st[k]; if (!_bkIsObj(m)) return;
    const col = (arr, bucket, fields) => (arr || []).forEach((r, i) => {
      if (!_bkIsObj(r) || !r.name) return;
      const key = r.name + '#' + _bkOcc(arr, i);
      bucket[key] = Object.assign(bucket[key] || {}, _bkPick(r, fields), { __k: key });
    });
    col(m.visa, out.visa, _BK_VISA_BASE); col(m.debts, out.debts, _BK_DEBT_BASE);
  });
  return { visa: Object.values(out.visa), debts: Object.values(out.debts) };
}
// بيكمّل الحقول الناقصة بس (مفيش استبدال لقيم موجودة). الملفات القديمة اللي من غير __k بتتطبّق على الأسماء الغير مكررة بس.
function _bkApplyBase(st, base) {
  if (!_bkIsObj(base)) return;
  const keys = Object.keys(st).filter(k => _BK_MONTH_RE.test(k));
  const apply = (arr, list) => {
    if (!Array.isArray(arr)) return;
    (list || []).forEach(b => {
      if (!_bkIsObj(b) || !b.name) return;
      arr.forEach((row, i) => {
        if (!_bkIsObj(row) || row.name !== b.name) return;
        if (b.__k) { if (b.__k !== row.name + '#' + _bkOcc(arr, i)) return; }
        else if (arr.filter(r => r && r.name === b.name).length > 1) return;   // اسم مكرر ومفيش طريقة نميّز بيها → نسيبه
        Object.keys(b).forEach(f => { if (f !== '__k' && (row[f] === undefined || row[f] === '')) row[f] = _bkClone(b[f]); });
      });
    });
  };
  keys.forEach(k => { const m = st[k]; apply(m.visa, base.visa); apply(m.debts, base.debts); });
}

function _bkDownload(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1500);
}
function _bkStamp() {
  const n = new Date();
  return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
}

function _exportJSONNow() {
  try {
    if (_bkBudgetNotReady()) { toast('⏳ الميزانية لسه بتتحمّل من السحابة — استنى لحد ما تظهر ☁️ متزامن وجرّب تاني'); return; }
    if (!Object.keys(state).some(k => _BK_MONTH_RE.test(k))) { toast('⚠️ مفيش بيانات لتصديرها لسه'); return; }
    const bk = buildBackup();
    _bkDownload(bk, `vault-backup-${_bkStamp()}.json`);
    try { localStorage.setItem('lastBackupTs', String(Date.now())); } catch (e) {}
    const d = bk.data;
    toast(`✅ تم تصدير نسخة كاملة (${Object.keys(d.state).filter(k => _BK_MONTH_RE.test(k)).length} شهر • ${d.wallets.length} محفظة • ${d.reminders.length} تذكير${d.budget ? ' • الميزانية' : ''})`);
  } catch (err) {
    console.error('export error:', err);
    toast('❌ حصل خطأ أثناء التصدير');
  }
}


// ══════════════════════════════════════════
// نافذة التحذير/الشرح (عربي + English) — بتظهر قبل أي تصدير أو استيراد
// ══════════════════════════════════════════
const _BK_INFO = {
  export: {
    icon: '💾', tone: 'info',
    ar: { title: 'حفظ نسخة احتياطية', lead: 'هنحفظ كل بياناتك في ملف واحد على جهازك.',
      steps: ['دوس على <b>تحميل الملف</b>.', 'الملف هينزل لوحده في مجلد <b>التنزيلات (Downloads)</b>.', 'انسخه في مكان آمن: جوجل درايف، أو ابعته لنفسك على واتساب، أو على فلاشة.'],
      warn: 'الملف فيه كل أرقام فلوسك. متبعتوش لأي حد.',
      ok: 'مفيش حاجة هتتغيّر أو تتمسح من التطبيق.', go: 'تحميل الملف', cancel: 'إلغاء' },
    en: { title: 'Save a backup', lead: 'We will save all your data in one file on your device.',
      steps: ['Tap <b>Download file</b>.', 'The file downloads by itself into your <b>Downloads</b> folder.', 'Copy it somewhere safe: Google Drive, WhatsApp to yourself, or a USB stick.'],
      warn: 'The file contains all your money numbers. Do not send it to anyone.',
      ok: 'Nothing will change or be deleted in the app.', go: 'Download file', cancel: 'Cancel' }
  },
  import: {
    icon: '⚠️', tone: 'danger',
    ar: { title: 'استرجاع نسخة احتياطية', lead: 'هترجّع بياناتك من ملف كنت حفظته قبل كده.',
      steps: ['دوس على <b>اختيار الملف</b>.', 'اختار ملف النسخة الاحتياطية (بينتهي بـ <b><bdi dir="ltr">.json</bdi></b>).', 'هتشوف ملخص للي في الملف. دوس <b>موافق</b> عشان تكمّل.', 'هننزّل لك <b>نسخة أمان</b> من بياناتك الحالية أوتوماتيك قبل أي تغيير.'],
      warn: 'تحذير: بياناتك الحالية هتتمسح وتتحط مكانها بيانات الملف. لو مش متأكد، اعمل تصدير الأول.',
      ok: '', go: 'اختيار الملف', cancel: 'إلغاء' },
    en: { title: 'Restore a backup', lead: 'You will bring back your data from a file you saved earlier.',
      steps: ['Tap <b>Choose file</b>.', 'Pick your backup file (it ends with <b>.json</b>).', 'You will see a summary of what is inside. Tap <b>OK</b> to continue.', 'We will automatically download a <b>safety copy</b> of your current data before changing anything.'],
      warn: 'Warning: your current data will be erased and replaced by the data in the file. If you are not sure, export first.',
      ok: '', go: 'Choose file', cancel: 'Cancel' }
  }
};

function _bkInfoBlock(o, dir, lang, tone) {
  const steps = o.steps.map((s, i) => `<li style="margin:5px 0"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;border-radius:50%;background:var(--accent2);color:#fff;font-size:0.72rem;font-weight:800;margin-inline-end:8px">${i + 1}</span>${s}</li>`).join('');
  const warnBg = tone === 'danger' ? 'rgba(220,38,38,0.12)' : 'rgba(217,119,6,0.13)';
  const warnBd = tone === 'danger' ? '#dc2626' : '#d97706';
  return `<div dir="${dir}" lang="${lang}" style="text-align:${dir === 'rtl' ? 'right' : 'left'};font-family:'Cairo',sans-serif">
    <div style="font-size:1rem;font-weight:800;color:var(--text);margin-bottom:4px">${o.title}</div>
    <div style="font-size:0.85rem;color:var(--text2);margin-bottom:8px">${o.lead}</div>
    <ol style="list-style:none;margin:0 0 8px;padding:0;font-size:0.84rem;line-height:1.7;color:var(--text)">${steps}</ol>
    <div style="background:${warnBg};border:1.5px solid ${warnBd};border-radius:10px;padding:8px 10px;font-size:0.82rem;font-weight:700;color:var(--text);line-height:1.6">⚠️ ${o.warn}</div>
    ${o.ok ? `<div style="margin-top:6px;font-size:0.8rem;color:var(--accent2);font-weight:700">✅ ${o.ok}</div>` : ''}
  </div>`;
}

function closeBackupInfo() {
  const el = document.getElementById('bkInfoOverlay');
  if (el) el.remove();
  document.removeEventListener('keydown', _bkInfoKey);
}
function _bkInfoKey(e) { if (e.key === 'Escape') closeBackupInfo(); }

// kind: 'export' | 'import' — onProceed بتتنفّذ لما المستخدم يدوس الزرار الرئيسي
function showBackupInfo(kind, onProceed) {
  const cfg = _BK_INFO[kind];
  closeBackupInfo();
  const ov = document.createElement('div');
  ov.id = 'bkInfoOverlay';
  ov.setAttribute('data-no-i18n', '');           // مايتترجمش أوتوماتيك — النافذة أصلاً بالعربي والإنجليزي
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9600;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;padding:14px;overflow-y:auto';
  ov.innerHTML = `
    <div style="background:var(--card);color:var(--text);border-radius:18px;width:100%;max-width:460px;max-height:94vh;overflow-y:auto;box-shadow:0 10px 40px rgba(0,0,0,0.35);padding:18px 16px 16px;border:1px solid var(--border)">
      <div style="text-align:center;font-size:2.2rem;line-height:1;margin-bottom:10px">${cfg.icon}</div>
      ${_bkInfoBlock(cfg.ar, 'rtl', 'ar', cfg.tone)}
      <div style="height:1px;background:var(--border);margin:14px 0"></div>
      ${_bkInfoBlock(cfg.en, 'ltr', 'en', cfg.tone)}
      <div style="display:flex;gap:10px;margin-top:16px">
        <button id="bkInfoCancel" type="button" style="flex:1;padding:12px;background:transparent;color:var(--text);border:2px solid var(--border);border-radius:12px;font-family:'Cairo',sans-serif;font-size:0.9rem;font-weight:800;cursor:pointer">${cfg.ar.cancel} / ${cfg.en.cancel}</button>
        <button id="bkInfoGo" type="button" style="flex:1.4;padding:12px;background:${cfg.tone === 'danger' ? '#dc2626' : 'var(--accent2)'};color:#fff;border:none;border-radius:12px;font-family:'Cairo',sans-serif;font-size:0.9rem;font-weight:800;cursor:pointer">${cfg.ar.go} / ${cfg.en.go}</button>
      </div>
    </div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeBackupInfo(); });
  document.body.appendChild(ov);
  document.getElementById('bkInfoCancel').onclick = closeBackupInfo;
  document.getElementById('bkInfoGo').onclick = () => {
    closeBackupInfo();
    // لازم يتنفّذ جوه نفس الضغطة عشان المتصفح يسمح بالتحميل/اختيار الملف
    try { onProceed(); } catch (err) { console.error(err); toast('❌ حصل خطأ'); }
  };
  document.addEventListener('keydown', _bkInfoKey);
  setTimeout(() => { const g = document.getElementById('bkInfoGo'); if (g) g.focus(); }, 30);
}

// نقاط الدخول العامة (كل الأزرار بتنادي دول)
function exportJSON() { showBackupInfo('export', _exportJSONNow); }
function askImport(inputId) {
  showBackupInfo('import', () => { const el = document.getElementById(inputId || 'importFile'); if (el) el.click(); });
}

// بيفحص الملف ويرجّعه بشكل موحّد { st, wallets, reminders, budget, full } أو { error }
function _bkParse(text) {
  let parsed;
  try { parsed = JSON.parse(String(text).replace(/^\uFEFF/, '')); }
  catch (e) { return { error: 'ملف غير صالح — مش JSON سليم' }; }
  if (!_bkIsObj(parsed)) return { error: 'الملف ده مش نسخة احتياطية من التطبيق' };

  let st, wallets = null, reminders = null, budget = null, full = false, baseData = null;
  if (parsed.app === BACKUP_APP_ID && _bkIsObj(parsed.data)) {
    // الصيغة الجديدة (كاملة)
    full = true;
    st = parsed.data.state;
    if (Array.isArray(parsed.data.wallets)) wallets = parsed.data.wallets;
    if (Array.isArray(parsed.data.reminders)) reminders = parsed.data.reminders;
    if (_bkIsObj(parsed.data.baseData)) baseData = parsed.data.baseData;
    const b = parsed.data.budget;
    if (_bkIsObj(b) && Array.isArray(b.years) && b.years.length &&
        b.years.every(y => _bkIsObj(y) && Array.isArray(y.months))) budget = b;
  } else {
    // الصيغة القديمة (الحالة الشهرية بس) — لسه بتتقبل للتوافق مع النسخ القديمة
    st = parsed;
    if (Array.isArray(parsed.__wallets)) wallets = parsed.__wallets;
    if (Array.isArray(parsed.__reminders)) reminders = parsed.__reminders;
  }
  if (!_bkIsObj(st)) return { error: 'الملف ده مش نسخة احتياطية من التطبيق' };

  const monthKeys = Object.keys(st).filter(k => _BK_MONTH_RE.test(k));
  const okMonths = monthKeys.filter(k => _bkIsObj(st[k]) && (Array.isArray(st[k].visa) || Array.isArray(st[k].debts) || Array.isArray(st[k].certs)));
  if (!monthKeys.length || !okMonths.length) return { error: 'الملف ده مش نسخة احتياطية من التطبيق — مفيش بيانات شهور صالحة' };

  // تنضيف: نشيل أي مفتاح شهر بايظ، ونضمن إن كل شهر فيه المصفوفات اللي الشاشات بتعتمد عليها
  const clean = {};
  okMonths.forEach(k => {
    const m = _bkClone(st[k]);
    _BK_MONTH_ARRAYS.forEach(f => { if (!Array.isArray(m[f])) m[f] = []; });
    clean[k] = m;
  });
  _bkApplyBase(clean, baseData || _bkCollectBase(clean));
  // محافظ/تذكيرات: نقبل بس العناصر اللي فعلاً كائنات
  if (wallets) wallets = wallets.filter(_bkIsObj);
  if (reminders) reminders = reminders.filter(_bkIsObj);
  if (_bkIsObj(st.__stock)) clean.__stock = _bkClone(st.__stock);
  if (Array.isArray(st.__lent)) clean.__lent = st.__lent.filter(_bkIsObj);
  if (_bkIsObj(st.__walletHist)) clean.__walletHist = _bkClone(st.__walletHist);
  return { st: clean, wallets, reminders, budget: budget ? _bkClone(budget) : null, full, monthCount: okMonths.length };
}

function importJSON(e) {
  const input = e.target;
  const file = input.files && input.files[0];
  if (!file) return;
  const done = () => { try { input.value = ''; } catch (x) {} };
  const isXlsx = /\.xlsx?$/i.test(file.name);
  const reader = new FileReader();
  reader.onerror = () => { toast('❌ تعذّرت قراءة الملف'); done(); };
  reader.onload = async ev => {
    try {
      let _src = ev.target.result;
      if (isXlsx) {
        if (!window.XLSX) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
        const wb = XLSX.read(new Uint8Array(_src), { type: 'array' });
        const ws = wb.Sheets['_mataa_data'];
        if (!ws) { toast('❌ ملف Excel ده مش من تصدير التطبيق (مفيش بيانات كاملة جواه)'); return; }
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
        if (!rows.length || rows[0][0] !== 'MATAA_BACKUP_V1') { toast('❌ ملف Excel غير صالح'); return; }
        _src = rows.slice(1).map(r => r[0] || '').join('');
      }
      const r = _bkParse(_src);
      if (r.error) { toast('❌ ' + r.error); return; }
      const lines = [`📅 ${r.monthCount} شهر (الفيزا / الشهادات والصناديق / العروض / المديونيات)`];
      lines.push(r.wallets ? `👛 ${r.wallets.length} محفظة` : '👛 المحافظ: هتفضل زي ما هي');
      lines.push(r.reminders ? `🔔 ${r.reminders.length} تذكير` : '🔔 التذكيرات: هتفضل زي ما هي');
      lines.push(r.budget ? `💰 الميزانية: ${r.budget.years.length} سنة (هتتدمج مع الحالية — الأغنى بالبنود بيكسب)` : '💰 الميزانية: هتفضل زي ما هي');
      const en = [`📅 ${r.monthCount} month(s): Visa / Certificates & Funds / Offers / Debts`,
        r.wallets ? `👛 ${r.wallets.length} wallet(s)` : '👛 Wallets: will stay as they are',
        r.reminders ? `🔔 ${r.reminders.length} reminder(s)` : '🔔 Reminders: will stay as they are',
        r.budget ? `💰 Budget: ${r.budget.years.length} year(s) (merged with current — richer month wins)` : '💰 Budget: will stay as it is'];
      if (!confirm('⚠️ الاستيراد هيستبدل بياناتك الحالية بمحتوى الملف ده:\n\n' + lines.join('\n') +
        '\n\nهنعمل نسخة أمان تلقائية من بياناتك الحالية (هتتنزّل كملف) قبل ما نكمل.\n\nمتابعة؟' +
        '\n\n─────────────\n\n⚠️ Import will REPLACE your current data with this file:\n\n' + en.join('\n') +
        '\n\nA safety copy of your current data will be downloaded automatically first.\n\nContinue?')) return;

      // نسخة أمان تلقائية من الوضع الحالي — لو الملف المستورد غلط، ده خط الرجوع
      try { if (window._snapSave) window._snapSave('pre-import', 'p_' + Date.now()); } catch (e) {}
      try { _bkDownload(buildBackup(), `vault-before-import-${_bkStamp()}.json`); }
      catch (err) { console.warn('safety backup failed:', err); }

      applyBackup(r);
      toast('✅ تم استيراد البيانات بنجاح');
      _bkConfirmCloud();
    } catch (err) {
      console.error('import error:', err);
      toast('❌ حصل خطأ أثناء تطبيق البيانات المستوردة');
    } finally { done(); }
  };
  if (isXlsx) reader.readAsArrayBuffer(file); else reader.readAsText(file);
}

// بيطبّق النسخة على كل التبويبات ويحفظها محليًا + Firebase
function applyBackup(r) {
  // 1) الاستثمار (فيزا/شهادات/عروض/مديونيات/صناديق) — أي شهر موجود عندنا وناقص من الملف بيفضل زي ما هو
  Object.keys(state || {}).forEach(k => { if (_BK_MONTH_RE.test(k) && !r.st[k]) r.st[k] = state[k]; });
  ['__stock', '__walletHist', '__lent'].forEach(k => { if (state && state[k] && !r.st[k]) r.st[k] = state[k]; });
  state = r.st;
  try { restoreImages(); } catch (e) {}   // ملفات Excel بدون صور الكروت
  // 2) المحافظ والتذكيرات لازم يتظبطوا قبل saveState لأنها بتضيفهم على نسخة Firebase
  if (r.wallets) {
    globalWallets = r.wallets;
    try { localStorage.setItem(WALLETS_KEY, JSON.stringify(globalWallets)); } catch (e) {}
  }
  if (r.reminders) {
    customReminders = r.reminders;
    try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(customReminders)); } catch (e) {}
  }
  // 3) الشهر الحالي لازم يكون موجود في البيانات الجديدة
  const keys = Object.keys(state).filter(k => _BK_MONTH_RE.test(k)).sort();
  const wanted = [localStorage.getItem('activeMonth'), currentMonth].find(k => k && state[k]);
  currentMonth = wanted || keys[keys.length - 1];
  try { localStorage.setItem('activeMonth', currentMonth); } catch (e) {}
  ensureMonth();          // بيكمّل أي حقول ناقصة في الشهر الحالي
  saveState();
  // 4) الميزانية
  if (r.budget) {
    const _merged = _bkMergeBudget({ years: BG.years, expCats: BGT_CATS, incCats: BGT_INC_CATS }, r.budget);
    bgtLoadFromData(_merged);
    bgtSave();
  }
  // 5) إعادة رسم كل حاجة
  render();
  try { _refreshRemindersUI(); } catch (e) {}
  try { updateDueNotifBadge(); } catch (e) {}
  try { if (typeof renderWallets === 'function') renderWallets(); } catch (e) {}
  try { if (typeof bgtRender === 'function' && BG.years.length) bgtRender(); } catch (e) {}
  try { if (typeof updateHeaderStats === 'function') updateHeaderStats(); } catch (e) {}
}

function exportReport() {
  const d = getData();
  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const [yr, mo] = currentMonth.split('-');
  const label = `${months[parseInt(mo)-1]} ${yr}`;
  const visaReq = d.visa.reduce((s,v) => s+parseNum(v.required),0);
  const visaPaid = d.visa.reduce((s,v) => s+parseNum(v.paidAmount),0);
  const debtsTotal = d.debts.reduce((s,dd) => s+parseNum(dd.monthly),0);
  const certsTotal = d.certs.reduce((s,c) => {
    if (c.type==='decreasing') return s+calcDecreasingMonthly(c);
    return s+(parseNum(c.amount)*parseNum(c.rate)/100/12);
  }, 0);

  let txt = `📊 تقرير المصروفات - ${label}\n${'═'.repeat(45)}\n\n`;
  txt += `💳 الفيزا:\n`;
  d.visa.forEach(v => {
    const rem = _r2(parseNum(v.required) - parseNum(v.paidAmount));
    txt += `  • ${v.name}: مطلوب ${fmt(parseNum(v.required))} | مسدد ${fmt(parseNum(v.paidAmount))} | متبقي ${fmt(rem)} ${v.paid?'✓':''}\n`;
  });
  txt += `\n  إجمالي: مطلوب ${fmt(visaReq)} | مسدد ${fmt(visaPaid)} | متبقي ${fmt(visaReq-visaPaid)}\n`;
  txt += `\n📋 المديونيات:\n`;
  d.debts.forEach(dd => {
    txt += `  • ${dd.name}: قسط ${fmt(parseNum(dd.monthly))} | متبقي ${fmt(getDebtRemaining(dd))} ج.م ${dd.paid?'✓':''}\n`;
  });
  txt += `\n🏦 الشهادات والصناديق - الشهادات:\n`;
  d.certs.forEach(c => {
    const m = c.type==='decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
    txt += `  • ${c.bank} ${c.num||''}: ${fmt(parseNum(c.amount))} | ${c.type} | عائد ${fmt(m)} ج.م/شهر\n`;
  });
  if (d.funds && d.funds.length) {
    txt += `\n📦 الشهادات والصناديق - الصناديق:\n`;
    d.funds.forEach(f => {
      txt += `  • ${f.name}: ${fmt(parseNum(f.amount))} | يومي ${f.dailyRate}% | عائد شهري ${fmt(calcFundMonthlyReturn(f))} ج.م\n`;
    });
  }
  if (d.offers && d.offers.length) {
    txt += `\n🎁 العروض:\n`;
    d.offers.forEach(o => txt += `  • ${o.bank} - ${o.title}: إنفاق ${fmt(parseNum(o.spendAmount))} بعائد ${o.rewardPct}% ${o.redeemed?'(مستفيد)':''}\n`);
  }
  txt += `\n${'═'.repeat(45)}\n📊 ملخص:\n`;
  txt += `  إجمالي المصروف: ${fmt(visaReq+debtsTotal)} ج.م\n`;
  txt += `  عائد الشهادات والصناديق: ${fmt(certsTotal + (d.funds||[]).reduce((s,f)=>s+calcFundCurrentAppMonthReturn(f),0))} ج.م\n`;
  txt += `  الصافي: ${fmt(certsTotal + (d.funds||[]).reduce((s,f)=>s+calcFundCurrentAppMonthReturn(f),0) -visaReq-debtsTotal)} ج.م\n`;

  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `تقرير-${label}.txt`;
  a.click();
  toast('✅ تم تصدير التقرير');
}

// ══════════════════════════════════════════
// تصدير CSV و PDF - فكرة ١١
// ══════════════════════════════════════════
function csvCell(v) {
  const s = String(v == null ? '' : v);
  // لو فيه فاصلة أو علامة تنصيص أو سطر جديد، حوّطه بعلامات تنصيص
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function exportCSV() {
  const d = getData();
  const label = monthLabel(currentMonth);
  const rows = [];
  rows.push([`تقرير ${label}`]);
  rows.push([]);
  // الفيزا
  rows.push(['💳 الفيزا']);
  rows.push(['البطاقة','المطلوب','المسدد','المتبقي','يوم الاستحقاق','الحالة']);
  d.visa.forEach(v => {
    const req = parseNum(v.required), paid = parseNum(v.paidAmount), rem = _r2(req - paid);
    const status = (v.paid || (paid>=req && req>0)) ? 'مكتمل' : (paid>0 ? 'جزئي' : 'معلق');
    rows.push([v.name, req, paid, rem, v.dueDay||'', status]);
  });
  const vReq = d.visa.reduce((s,v)=>s+parseNum(v.required),0);
  const vPaid = d.visa.reduce((s,v)=>s+parseNum(v.paidAmount),0);
  rows.push(['الإجمالي', vReq, vPaid, vReq-vPaid, '', '']);
  rows.push([]);
  // الشهادات
  rows.push(['🏦 الشهادات والصناديق - الشهادات']);
  rows.push(['البنك','الرقم','النوع','المبلغ','الفائدة %','العائد الشهري','يوم']);
  d.certs.forEach(c => {
    const monthly = c.type==='decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
    const typeLabel = c.type==='decreasing'?'متناقصة':(c.type==='variable'?'متغيرة':'ثابتة');
    rows.push([c.bank, c.num||'', typeLabel, parseNum(c.amount), c.rate||'', monthly.toFixed(2), c.dayOfMonth||'']);
  });
  rows.push([]);
  // الصناديق
  rows.push(['📦 الشهادات والصناديق - الصناديق']);
  rows.push(['الصندوق','المبلغ','النسبة اليومية %','تاريخ الإيداع','العائد التراكمي','العائد الشهري المركب']);
  (d.funds||[]).forEach(f => {
    rows.push([f.name, parseNum(f.amount), f.dailyRate||'', f.depositDate||'', calcFundCumulativeReturn(f).toFixed(2), calcFundMonthlyReturn(f).toFixed(2)]);
  });
  rows.push([]);
  // المديونيات
  rows.push(['📋 المديونيات والأقساط']);
  rows.push(['البيان','القسط الشهري','إجمالي المديونية','المتبقي','يوم','سُدد؟']);
  d.debts.forEach(dd => {
    rows.push([dd.name, parseNum(dd.monthly), parseNum(dd.totalDebt), getDebtRemaining(dd), dd.dueDay||'', dd.paid?'نعم':'لا']);
  });
  rows.push([]);
  // المحافظ
  rows.push(['👛 المحافظ']);
  rows.push(['المحفظة','الحد','المستخدم','المتاح']);
  d.wallets.forEach(w => {
    const lim = parseNum(w.limit), used = parseNum(w.used);
    rows.push([w.name, lim, used, lim-used]);
  });
  rows.push([]);
  // الملخص
  const s = computeMonthStats(d);
  rows.push(['📊 الملخص']);
  rows.push(['المبلغ المستثمر (شهادات)', s.certsPrincipal]);
  rows.push(['المبلغ المستثمر (صناديق)', s.fundsPrincipal]);
  rows.push(['العائد الشهري (شهادات)', s.certsReturn.toFixed(2)]);
  rows.push(['العائد الشهري (صناديق)', s.fundsReturn.toFixed(2)]);
  rows.push(['إجمالي العائد الشهري', s.totalReturn.toFixed(2)]);
  rows.push(['إجمالي المصروف', s.totalOut]);
  rows.push(['الصافي', s.net.toFixed(2)]);

  const csv = rows.map(r => r.map(csvCell).join(',')).join('\n');
  // BOM عشان Excel يقرا العربي صح
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `شيت-${label}.csv`;
  a.click();
  toast('📊 تم تصدير ملف CSV');
}

function exportPDF() {
  const d = getData();
  const label = monthLabel(currentMonth);
  const s = computeMonthStats(d);
  const now = new Date().toLocaleString(_numLocale());
  const dateStr = new Date().toLocaleDateString(_numLocale(), {year:'numeric',month:'long',day:'numeric'});

  // ── بيانات الفيزا ──
  const visaRows = d.visa.map((v,i) => {
    const req = parseNum(v.required), paid = parseNum(v.paidAmount), rem = _r2(req - paid);
    const done = v.paid || (paid >= req && req > 0);
    const partial = !done && paid > 0;
    const statusTxt = done ? 'مكتمل' : (partial ? 'جزئي' : 'معلق');
    const statusCls = done ? 'badge-done' : (partial ? 'badge-partial' : 'badge-pending');
    const rowCls = i % 2 === 0 ? '' : 'row-alt';
    return `<tr class="${rowCls}">
      <td class="bold">${esc(v.name)}</td>
      <td>${fmt(req)}</td>
      <td class="${paid > 0 ? 'green' : ''}">${fmt(paid)}</td>
      <td class="${rem > 0 ? 'red' : 'green'}">${fmt(rem)}</td>
      <td class="center">${v.dueDay || '—'}</td>
      <td class="center"><span class="${statusCls}">${statusTxt}</span></td>
    </tr>`;
  }).join('');
  const vReq = d.visa.reduce((a,v)=>a+parseNum(v.required),0);
  const vPaid = d.visa.reduce((a,v)=>a+parseNum(v.paidAmount),0);
  const vRem = vReq - vPaid;

  // ── بيانات الشهادات ──
  const certRows = d.certs.map((c,i) => {
    const monthly = c.type === 'decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount) * parseNum(c.rate) / 100 / 12;
    const typeLabel = c.type==='decreasing' ? 'متناقصة' : (c.type==='variable' ? 'متغيرة' : 'ثابتة');
    const rowCls = i % 2 === 0 ? '' : 'row-alt';
    const endDate = c.endDate ? new Date(c.endDate).toLocaleDateString(_numLocale()) : '—';
    return `<tr class="${rowCls}">
      <td class="bold">${esc(c.bank)}${c.num ? ' – ' + esc(c.num) : ''}</td>
      <td class="center">${typeLabel}</td>
      <td>${fmt(parseNum(c.amount))}</td>
      <td class="center">${c.rate || '—'}%</td>
      <td class="green bold">${fmt(monthly)}</td>
      <td class="center">${endDate}</td>
      <td class="center">${c.payDay || '—'}</td>
    </tr>`;
  }).join('');
  const cTotal = d.certs.reduce((a,c) => a + parseNum(c.amount), 0);
  const cMonthly = d.certs.reduce((a,c) => a + (c.type==='decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12), 0);

  // ── بيانات المديونيات ──
  const debtRows = d.debts.map((dd,i) => {
    const rowCls = i % 2 === 0 ? '' : 'row-alt';
    const rem = parseNum(dd.remaining) || parseNum(dd.totalDebt);
    return `<tr class="${rowCls}">
      <td class="bold">${esc(dd.name)}</td>
      <td class="amber bold">${fmt(parseNum(dd.monthly))}</td>
      <td class="red">${fmt(rem)}</td>
      <td class="center">${dd.dueDay || '—'}</td>
      <td class="center">${dd.paid ? '<span class="badge-done">✓ مسدد</span>' : '<span class="badge-pending">معلق</span>'}</td>
    </tr>`;
  }).join('');
  const dTotal = d.debts.reduce((a,dd)=>a+parseNum(dd.monthly),0);

  // ── بيانات المحافظ ──
  const walletRows = (d.wallets||[]).map((w,i) => {
    const rowCls = i % 2 === 0 ? '' : 'row-alt';
    return `<tr class="${rowCls}">
      <td class="bold">${esc(w.name)}</td>
      <td>${esc(w.bank||'—')}</td>
      <td class="green bold">${fmt(parseNum(w.balance))}</td>
      <td class="center">${esc(w.type||'—')}</td>
    </tr>`;
  }).join('');
  const wTotal = (d.wallets||[]).reduce((a,w)=>a+parseNum(w.balance),0);

  // ── بيانات الصناديق ──
  const fundRows = (d.funds||[]).map((f,i) => {
    const rowCls = i % 2 === 0 ? '' : 'row-alt';
    const days = Math.max(0, Math.floor((Date.now() - new Date(f.depositDate).getTime()) / 86400000));
    const cumulative = parseNum(f.amount) * (parseNum(f.dailyRate)/100) * days;
    const monthlyEst = parseNum(f.amount) * (parseNum(f.dailyRate)/100) * 30;
    return `<tr class="${rowCls}">
      <td class="bold">${esc(f.name)}</td>
      <td>${fmt(parseNum(f.amount))}</td>
      <td class="center">${f.dailyRate||'—'}%</td>
      <td class="center">${new Date(f.depositDate).toLocaleDateString(_numLocale())}</td>
      <td class="green">${fmt(cumulative)}</td>
      <td class="green bold">${fmt(monthlyEst)}</td>
    </tr>`;
  }).join('');
  const fTotal = (d.funds||[]).reduce((a,f)=>a+parseNum(f.amount),0);
  const fMonthly = (d.funds||[]).reduce((a,f)=>a+parseNum(f.amount)*(parseNum(f.dailyRate)/100)*30,0);

  // ── الصافي ──
  const netCls = s.net >= 0 ? 'green' : 'red';
  const invested = s.certsPrincipal + s.fundsPrincipal;

  const win = window.open('', '_blank');
  if (!win) { toast('❌ اسمح بالنوافذ المنبثقة للطباعة'); return; }

  win.document.write(`<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>تقرير Vault — ${label}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700;900&display=swap" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
    background: #f7f5f0;
    color: #1a1814;
    font-size: 12px;
    line-height: 1.5;
  }
  .page {
    background: #fff;
    max-width: 900px;
    margin: 0 auto;
    padding: 0;
    box-shadow: 0 2px 20px rgba(0,0,0,0.08);
  }

  /* ═══ HEADER ═══ */
  .pdf-header {
    background: linear-gradient(135deg, #4a5e3a 0%, var(--accent) 50%, var(--accent2) 100%);
    color: #fff;
    padding: 28px 32px 22px;
    position: relative;
    overflow: hidden;
  }
  .pdf-header::before {
    content: '';
    position: absolute;
    top: -40px; left: -40px;
    width: 180px; height: 180px;
    background: rgba(255,255,255,0.05);
    border-radius: 50%;
  }
  .pdf-header::after {
    content: '';
    position: absolute;
    bottom: -60px; right: 60px;
    width: 200px; height: 200px;
    background: rgba(255,255,255,0.04);
    border-radius: 50%;
  }
  .header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 18px;
    position: relative; z-index: 1;
  }
  .header-brand {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .brand-icon {
    width: 52px; height: 52px;
    background: rgba(255,255,255,0.15);
    border-radius: 14px;
    display: flex; align-items: center; justify-content: center;
    font-size: 26px;
    border: 2px solid rgba(255,255,255,0.25);
    backdrop-filter: blur(4px);
  }
  .brand-text h1 {
    font-size: 20px;
    font-weight: 900;
    color: #fff;
    letter-spacing: -0.02em;
    margin-bottom: 2px;
  }
  .brand-text .sub { font-size: 11px; color: rgba(255,255,255,0.7); font-weight: 600; }
  .header-meta {
    text-align: left;
    position: relative; z-index: 1;
  }
  .meta-month {
    font-size: 18px;
    font-weight: 900;
    color: #fff;
    margin-bottom: 3px;
  }
  .meta-date { font-size: 10px; color: rgba(255,255,255,0.65); }

  /* KPI strip */
  .kpi-strip {
    display: flex;
    gap: 0;
    border-top: 1px solid rgba(255,255,255,0.15);
    padding-top: 16px;
    position: relative; z-index: 1;
  }
  .kpi {
    flex: 1;
    text-align: center;
    padding: 0 12px;
    border-left: 1px solid rgba(255,255,255,0.15);
  }
  .kpi:last-child { border-left: none; }
  .kpi-lbl { font-size: 9px; color: rgba(255,255,255,0.65); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
  .kpi-val { font-size: 16px; font-weight: 900; color: #fff; }
  .kpi-val.amber-light { color: #fdd580; }
  .kpi-val.red-light { color: #ffb3a0; }
  .kpi-val.green-light { color: #b8e6a0; }

  /* ═══ BODY ═══ */
  .pdf-body { padding: 24px 32px; }

  /* Section heading */
  .section-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 24px 0 10px;
    padding-bottom: 7px;
    border-bottom: 2px solid #e8e0d0;
  }
  .section-title:first-child { margin-top: 0; }
  .section-icon {
    width: 28px; height: 28px;
    background: linear-gradient(135deg, var(--accent), #4a5e3a);
    border-radius: 7px;
    display: flex; align-items: center; justify-content: center;
    font-size: 14px; flex-shrink: 0;
  }
  .section-name {
    font-size: 14px;
    font-weight: 900;
    color: #2a2318;
    flex: 1;
  }
  .section-badge {
    font-size: 10px;
    background: var(--surface);
    color: #4a5e3a;
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 2px 10px;
    font-weight: 700;
  }

  /* ═══ TABLES ═══ */
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 11.5px;
    margin-bottom: 4px;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  }
  thead tr {
    background: linear-gradient(135deg, #4a5e3a, var(--accent));
    color: #fff;
  }
  th {
    padding: 9px 11px;
    text-align: right;
    font-weight: 700;
    font-size: 10.5px;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  td {
    padding: 8px 11px;
    text-align: right;
    border-bottom: 1px solid #f0ebe0;
    vertical-align: middle;
  }
  .row-alt td { background: #faf8f4; }
  .totals-row td {
    background: var(--surface) !important;
    font-weight: 900;
    font-size: 12px;
    border-top: 2px solid var(--border2);
    border-bottom: none;
  }

  /* ═══ COLORS ═══ */
  .green { color: #4a7a3a; }
  .red { color: #b85c3a; }
  .amber { color: #9a7030; }
  .blue { color: #3a5e8a; }
  .bold { font-weight: 700; }
  .center { text-align: center !important; }

  /* ═══ BADGES ═══ */
  .badge-done {
    display: inline-block;
    background: #eef7e8;
    color: #3a6a2a;
    border: 1px solid #a8d090;
    border-radius: 12px;
    padding: 2px 9px;
    font-size: 10px;
    font-weight: 700;
    white-space: nowrap;
  }
  .badge-partial {
    display: inline-block;
    background: #fff8e8;
    color: #8a6020;
    border: 1px solid #e0c080;
    border-radius: 12px;
    padding: 2px 9px;
    font-size: 10px;
    font-weight: 700;
    white-space: nowrap;
  }
  .badge-pending {
    display: inline-block;
    background: #fff0ee;
    color: #a03020;
    border: 1px solid #f0b8a8;
    border-radius: 12px;
    padding: 2px 9px;
    font-size: 10px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* ═══ EMPTY STATE ═══ */
  .empty-row td {
    text-align: center !important;
    color: #b0a090;
    font-style: italic;
    padding: 20px;
  }

  /* ═══ FOOTER ═══ */
  .pdf-footer {
    background: #f2ede4;
    border-top: 2px solid #e2d9cc;
    padding: 14px 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .footer-brand { font-size: 11px; font-weight: 700; color: #6a5a40; }
  .footer-note { font-size: 9.5px; color: #9e8f7a; }
  .footer-page { font-size: 10px; color: #9e8f7a; font-weight: 600; }

  /* ═══ PRINT ═══ */
  @media print {
    body { background: #fff !important; }
    .page { box-shadow: none !important; max-width: 100%; }
    .pdf-header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    thead tr { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .row-alt td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .totals-row td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h2, .section-title { page-break-after: avoid; }
    table { page-break-inside: auto; }
    tr { page-break-inside: avoid; }
  }

</head>
<body>
<div class="page">

  <!-- HEADER -->
  <div class="pdf-header">
    <div class="header-top">
      <div class="header-brand">
        <div class="brand-icon"><span style="font-size:68px;display:inline-block;vertical-align:middle;line-height:1">📊</span></div>
        <div class="brand-text">
          <h1>Vault</h1>
          <div class="sub">تقرير مالي شامل — نظام إدارة الاستثمارات</div>
        </div>
      </div>
      <div class="header-meta">
        <div class="meta-month">${label}</div>
        <div class="meta-date">صدر في ${dateStr}</div>
      </div>
    </div>
    <div class="kpi-strip">
      <div class="kpi">
        <div class="kpi-lbl">المبلغ المستثمر</div>
        <div class="kpi-val">${fmt(invested)} ج.م</div>
      </div>
      <div class="kpi">
        <div class="kpi-lbl">العائد الشهري</div>
        <div class="kpi-val green-light">${fmt(s.totalReturn)} ج.م</div>
      </div>
      <div class="kpi">
        <div class="kpi-lbl">إجمالي المصروف</div>
        <div class="kpi-val amber-light">${fmt(s.totalOut)} ج.م</div>
      </div>
      <div class="kpi">
        <div class="kpi-lbl">الصافي الشهري</div>
        <div class="kpi-val ${s.net>=0?'green-light':'red-light'}">${fmt(s.net)} ج.م</div>
      </div>
    </div>
  </div>

  <!-- BODY -->
  <div class="pdf-body">

    <!-- 1. VISA -->
    <div class="section-title">
      <div class="section-icon"><span style="font-size:44px;display:inline-block;vertical-align:middle;line-height:1">💳</span></div>
      <span class="section-name">بطاقات الفيزا والالتزامات الشهرية</span>
      <span class="section-badge">${d.visa.length} بطاقة</span>
    </div>
    <table>
      <thead><tr>
        <th>البطاقة / البنك</th>
        <th>المطلوب</th>
        <th>المسدد</th>
        <th>المتبقي</th>
        <th>يوم الاستحقاق</th>
        <th>الحالة</th>
      </tr></thead>
      <tbody>
        ${visaRows || '<tr class="empty-row"><td colspan="6">لا توجد بطاقات مسجلة</td></tr>'}
        ${d.visa.length > 0 ? `<tr class="totals-row">
          <td class="bold">الإجمالي</td>
          <td>${fmt(vReq)} ج.م</td>
          <td class="green">${fmt(vPaid)} ج.م</td>
          <td class="${vRem>0?'red':'green'}">${fmt(vRem)} ج.م</td>
          <td colspan="2"></td>
        </tr>` : ''}
      </tbody>
    </table>

    <!-- 2. CERTS -->
    <div class="section-title">
      <div class="section-icon"><span style="font-size:44px;display:inline-block;vertical-align:middle;line-height:1">🏦</span></div>
      <span class="section-name">الشهادات الاستثمارية</span>
      <span class="section-badge">${d.certs.length} شهادة</span>
    </div>
    <table>
      <thead><tr>
        <th>البنك / الكود</th>
        <th>النوع</th>
        <th>رأس المال</th>
        <th>الفائدة %</th>
        <th>العائد الشهري</th>
        <th>تاريخ الانتهاء</th>
        <th>يوم الصرف</th>
      </tr></thead>
      <tbody>
        ${certRows || '<tr class="empty-row"><td colspan="7">لا توجد شهادات مسجلة</td></tr>'}
        ${d.certs.length > 0 ? `<tr class="totals-row">
          <td colspan="2" class="bold">الإجمالي</td>
          <td>${fmt(cTotal)} ج.م</td>
          <td></td>
          <td class="green">${fmt(cMonthly)} ج.م</td>
          <td colspan="2"></td>
        </tr>` : ''}
      </tbody>
    </table>

    <!-- 3. DEBTS -->
    <div class="section-title">
      <div class="section-icon"><span style="font-size:44px;display:inline-block;vertical-align:middle;line-height:1">📄</span></div>
      <span class="section-name">المديونيات والأقساط</span>
      <span class="section-badge">${d.debts.length} بند</span>
    </div>
    <table>
      <thead><tr>
        <th>البيان</th>
        <th>القسط الشهري</th>
        <th>المتبقي</th>
        <th>يوم الاستحقاق</th>
        <th>الحالة</th>
      </tr></thead>
      <tbody>
        ${debtRows || '<tr class="empty-row"><td colspan="5">لا توجد مديونيات</td></tr>'}
        ${d.debts.length > 0 ? `<tr class="totals-row">
          <td class="bold">الإجمالي الشهري</td>
          <td class="amber">${fmt(dTotal)} ج.م</td>
          <td colspan="3"></td>
        </tr>` : ''}
      </tbody>
    </table>

    <!-- 4. WALLETS -->
    ${(d.wallets||[]).length > 0 ? `
    <div class="section-title">
      <div class="section-icon"><span style="font-size:44px;display:inline-block;vertical-align:middle;line-height:1">👛</span></div>
      <span class="section-name">المحافظ والحسابات</span>
      <span class="section-badge">${d.wallets.length} حساب</span>
    </div>
    <table>
      <thead><tr>
        <th>الاسم</th>
        <th>البنك / الجهة</th>
        <th>الرصيد</th>
        <th>النوع</th>
      </tr></thead>
      <tbody>
        ${walletRows}
        <tr class="totals-row">
          <td colspan="2" class="bold">إجمالي الأرصدة</td>
          <td class="green">${fmt(wTotal)} ج.م</td>
          <td></td>
        </tr>
      </tbody>
    </table>` : ''}

    <!-- 5. FUNDS -->
    ${(d.funds||[]).length > 0 ? `
    <div class="section-title">
      <div class="section-icon"><span style="font-size:44px;display:inline-block;vertical-align:middle;line-height:1">📦</span></div>
      <span class="section-name">الصناديق الاستثمارية</span>
      <span class="section-badge">${d.funds.length} صندوق</span>
    </div>
    <table>
      <thead><tr>
        <th>اسم الصندوق</th>
        <th>المبلغ</th>
        <th>النسبة اليومية</th>
        <th>تاريخ الإيداع</th>
        <th>العائد التراكمي</th>
        <th>العائد الشهري (تقدير)</th>
      </tr></thead>
      <tbody>
        ${fundRows}
        <tr class="totals-row">
          <td class="bold">الإجمالي</td>
          <td>${fmt(fTotal)} ج.م</td>
          <td colspan="3"></td>
          <td class="green">${fmt(fMonthly)} ج.م</td>
        </tr>
      </tbody>
    </table>` : ''}

    ${_lentHtml()}
  </div>

  <!-- FOOTER -->
  <div class="pdf-footer">
    <div class="footer-brand">📊 Vault — تقرير ${label}</div>
    <div class="footer-note">هذا التقرير للأغراض المالية الشخصية • البيانات من النظام فقط</div>
    <div class="footer-page">صدر في ${now}</div>
  </div>

</div>

</body>
</html>`);

  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 800);
  toast('📄 جاري فتح التقرير الاحترافي...');
}



// تقريب مالي لخانتين عشرية (يمنع أخطاء الفاصلة العائمة زي 0.1+0.2=0.30000000000000004)
function _r2(n) { return Math.round(((parseFloat(n) || 0) + Number.EPSILON) * 100) / 100; }
function parseNum(v) { return parseFloat(_normDigits(_stripInvisible(v))) || 0; }
function fmt(n) { return (parseFloat(n)||0).toLocaleString(_numLocale(), {maximumFractionDigits:2}); }
function esc(s) { return (s||'').toString().replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
// ── صف تفصيلي بميني بروجرس بار: يُستخدم لأي صف عنده نسبة مئوية (٪) عشان يبان وزنه بصريًا — دالة عامة يستخدمها أي تبويب ──
function tipRowBar(label, valTxt, pct, highlight) {
  const p = Math.max(0, Math.min(100, pct||0));
  return `<div class="tip-row"><div class="tip-row-top"><span class="tip-lbl ${highlight?'tip-highlight':''}">${label}</span><span class="tip-val">${valTxt}</span></div><div class="tip-mini-track"><div class="tip-mini-fill" style="width:${p}%"></div></div></div>`;
}
// ══ يوم نزول عائد الشهادة: لو صادف جمعة/سبت/أحد (إجازة بنوك) بينزل الخميس اللي قبله ══
function certPayDate(day, year, month) {
  const dim = new Date(year, month + 1, 0).getDate();
  const d0 = new Date(year, month, Math.min(day, dim));
  const wd = d0.getDay();                       // 5=جمعة 6=سبت 0=أحد
  if (wd !== 5 && wd !== 6 && wd !== 0) return d0;
  const back = (wd - 4 + 7) % 7;                // جمعة→1 ، سبت→2 ، أحد→3
  const d1 = new Date(year, month, d0.getDate() - back);
  return d1.getMonth() === month ? d1 : d0;     // لو الخميس وقع في الشهر اللي قبله نسيبه على يومه الأصلي
}
function certPayDay(day) { const t = new Date(); return certPayDate(day, t.getFullYear(), t.getMonth()).getDate(); }
// حساب أقرب موعد قادم لتاريخ سنوي متكرر (زي تاريخ انتهاء الفيزا) بالشهر واليوم
function _visaNextRenewal(v) {
  if (!v || !v.expiryDate) return null;
  const p = String(v.expiryDate).split('-');
  if (p.length !== 3) return null;
  const em = parseInt(p[1], 10), ed = parseInt(p[2], 10);
  if (!(em >= 1 && em <= 12 && ed >= 1 && ed <= 31)) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  let year = today.getFullYear();
  const lastDayOfMonth = new Date(year, em, 0).getDate();
  const safeDay = Math.min(ed, lastDayOfMonth);
  let target = new Date(year, em - 1, safeDay);
  if (target < today) {
    year += 1;
    const lastDayNext = new Date(year, em, 0).getDate();
    target = new Date(year, em - 1, Math.min(ed, lastDayNext));
  }
  const daysUntil = Math.round((target - today) / 86400000);
  const names = ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
  return { target, daysUntil, weekday: names[target.getDay()] };
}
// اسم اليوم (السبت/الأحد/...) لأقرب حدوث قادم ليوم استحقاق معين في الشهر
function dueWeekdayAr(day) {
  const names = ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
  const today = new Date();
  let year = today.getFullYear(), month = today.getMonth();
  if (day < today.getDate()) { month += 1; if (month > 11) { month = 0; year += 1; } }
  const daysInTarget = new Date(year, month+1, 0).getDate();
  const d = Math.min(day, daysInTarget);
  return names[new Date(year, month, d).getDay()];
}
function toast(msg, flyToBell) {
  const t = document.getElementById('toast');
  // لو كان لسه بيطير من نداء سابق، نوقف الأنيميشن القديمة عشان النداء الجديد يبدأ نضيف
  clearTimeout(t._hideTimer);
  t.classList.remove('fly-to-bell');
  t.style.transition = 'none';
  t.style.transform = ''; t.style.opacity = '';
  void t.offsetWidth;
  requestAnimationFrame(() => { t.style.transition = ''; });
  t.textContent = msg; t.classList.add('show');
  t._hideTimer = setTimeout(() => {
    if (flyToBell) { _toastFlyToBell(t); }
    else { t.classList.remove('show'); }
  }, 2400);
}
// ── الإشعار العائم بيطير لمكان جرس المواعيد ويختفي جواه، بدل ما يقف يهبط تحت الشاشة وميختفيش كامل ──
// ملحوظة: بنحسب هدف الطيران بإحداثيات الشاشة الثابتة (أعلى يمين، فين الجرس دايمًا في كل أحجام الشاشات)
// بدل ما نعتمد على getBoundingClientRect لزرار الجرس نفسه، لأن على بعض الشاشات الضيقة كان بيرجع
// أبعاد غلط (العنصر جوه صف بيعمل scroll أفقي) فكان الطيران بيفشل ويرجع الإشعار لمكانه.
function _toastFlyToBell(t) {
  try {
    const tRect = t.getBoundingClientRect();
    let targetX, targetY;
    const bell = document.getElementById('dueDropBtn');
    const bRect = bell ? bell.getBoundingClientRect() : null;
    if (bRect && bRect.width > 2 && bRect.height > 2) {
      targetX = bRect.left + bRect.width/2; targetY = bRect.top + bRect.height/2;
    } else {
      // احتياطي: الجرس دايمًا في أعلى يمين الهيدر (RTL) — بنطير لنفس المكان تقريبًا حتى لو مقدرناش نلاقي الزرار
      targetX = window.innerWidth - 40; targetY = 34;
    }
    const dx = targetX - (tRect.left + tRect.width/2);
    const dy = targetY - (tRect.top + tRect.height/2);
    t.style.willChange = 'transform, opacity';
    t.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.12)`;
    t.classList.add('fly-to-bell');
    setTimeout(() => {
      // المشكلة الأساسية كانت هنا: شيل الكلاسات ورجّع الـ transform/opacity الافتراضيين وهما لسه
      // بيتحركوا بـ transition — فكان بيعمل "طيران عكسي" مرئي يرجّع الإشعار تاني لمكانه تحت.
      // الحل: نوقف الـ transition تمامًا لحظة التصفير، نرجّع القيم فورًا من غير أنيميشن، ونجبر
      // المتصفح يطبّقها (reflow)، وبعدين نرجّع الـ transition تاني في الفريم اللي بعده.
      t.style.transition = 'none';
      t.classList.remove('show', 'fly-to-bell');
      t.style.transform = 'none'; t.style.opacity = '0';
      void t.offsetWidth; // إجبار المتصفح يطبّق القيم دي فورًا من غير أنيميشن
      requestAnimationFrame(() => {
        t.style.transition = '';
        t.style.willChange = '';
      });
      if (bell) bell.classList.add('bell-shake');
      const badge = document.getElementById('dueNotifBadge');
      if (badge) badge.classList.add('bell-bump');
      setTimeout(() => { if (bell) bell.classList.remove('bell-shake'); if (badge) badge.classList.remove('bell-bump'); }, 550);
    }, 520);
  } catch(e) {
    t.classList.remove('show', 'fly-to-bell');
    t.style.transition = 'none'; t.style.transform = 'none'; t.style.opacity = '0'; t.style.willChange = '';
    void t.offsetWidth;
    requestAnimationFrame(() => { t.style.transition = ''; });
  }
}

// qpay functions removed

// ══════════════════════════════════════════
// IMAGE ZOOM & OCR
// ══════════════════════════════════════════
let ocrVisaIdx = -1;
let ocrExtractedNumbers = '';

function openImgZoom(visaIdx, side) {
  const v = getData().visa[parseInt(visaIdx)];
  ocrVisaIdx = parseInt(visaIdx);
  const src = side === 'front' ? v.imgFront : v.imgBack;
  if (!src) return;
  const overlay = document.getElementById('imgZoomOverlay');
  document.getElementById('imgZoomImg').src = src;
  document.getElementById('ocrResultBar').style.display = 'none';
  document.getElementById('ocrLoading').style.display = 'none';
  overlay.classList.add('open');
  // Run OCR automatically
  runOCR(src);
}

function closeImgZoom() {
  document.getElementById('imgZoomOverlay').classList.remove('open');
}

async function runOCR(imgSrc) {
  document.getElementById('ocrLoading').style.display = 'block';
  document.getElementById('ocrResultBar').style.display = 'none';
  try {
    // Extract base64 data
    const base64Data = imgSrc.split(',')[1];
    const mediaType = imgSrc.split(';')[0].split(':')[1];

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 200,
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: base64Data } },
            { type: "text", text: "Extract ONLY the card number digits from this bank/credit card image. Return ONLY the digits grouped in the standard card format (e.g. 4 groups of 4 digits like: 1234 5678 9012 3456). If you cannot find a card number, reply with: NO_NUMBER_FOUND" }
          ]
        }]
      })
    });
    const data = await response.json();
    const result = data.content?.map(i => i.text || '').join('').trim();
    document.getElementById('ocrLoading').style.display = 'none';
    if (result && !result.includes('NO_NUMBER_FOUND') && /\d/.test(result)) {
      ocrExtractedNumbers = result.replace(/[^0-9 \-]/g, '').trim();
      document.getElementById('ocrNumbers').textContent = ocrExtractedNumbers;
      document.getElementById('ocrResultBar').style.display = 'flex';
    }
  } catch(e) {
    document.getElementById('ocrLoading').style.display = 'none';
  }
}

function copyOcrNumbers() {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(ocrExtractedNumbers).then(() => toast('📋 تم نسخ الأرقام'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = ocrExtractedNumbers;
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); document.body.removeChild(ta);
    toast('📋 تم نسخ الأرقام');
  }
}

function saveOcrToCard() {
  if (ocrVisaIdx < 0) return;
  const d = getData();
  // Append last 4 digits to card name if not already there
  const last4 = ocrExtractedNumbers.replace(/\s/g,'').slice(-4);
  if (last4 && d.visa[ocrVisaIdx]) {
    const oldName = d.visa[ocrVisaIdx].name;
    if (!oldName.includes(last4)) {
      d.visa[ocrVisaIdx].name = oldName ? `${oldName} (${last4})` : last4;
    }
    autoSave(); renderVisa();
    toast(`✅ تم إضافة الأرقام للبطاقة: ...${last4}`);
  }
}


document.getElementById('debtModal').addEventListener('click', function(e) {
  if (e.target === this) closeDebtModal();
});
document.getElementById('imgModal').addEventListener('click', function(e) {
  if (e.target === this) closeImgModal();
});


