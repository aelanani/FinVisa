// ══════════════════════════════════════════
// INITIAL DATA
// ══════════════════════════════════════════
const EXCEL_DATA = {
  visa: [],
  certs: [],
  wallets: [],
  debts: [],
  offers: [],
  funds: [],
  finishedFunds: [],
  visaNotes: '',
};

// ══════════════════════════════════════════
// STATE & STORAGE
// ══════════════════════════════════════════
let state = {};
let currentMonth = '';
let certFilter = 'all';
// حالة فتح/طي الكروت المضغوطة لكل تبويب (بيانات إضافية تظهر بالضغط)
const certOpenSet = new Set(), fundOpenSet = new Set(), debtOpenSet = new Set(), offerOpenSet = new Set(), visaOpenSet = new Set(), visaMoreOpenSet = new Set();
function toggleCertCard(i, ev) { if (ev) ev.stopPropagation(); certOpenSet.has(i) ? certOpenSet.delete(i) : certOpenSet.add(i); renderCerts(); }
function toggleFundCard(i, ev) { if (ev) ev.stopPropagation(); fundOpenSet.has(i) ? fundOpenSet.delete(i) : fundOpenSet.add(i); renderFunds(); }
function toggleDebtCard(i, ev) { if (ev) ev.stopPropagation(); debtOpenSet.has(i) ? debtOpenSet.delete(i) : debtOpenSet.add(i); renderDebts(); }
function toggleOfferCard(i, ev) { if (ev) ev.stopPropagation(); offerOpenSet.has(i) ? offerOpenSet.delete(i) : offerOpenSet.add(i); renderOffers(); }
function toggleVisaCard(i, ev) { if (ev) ev.stopPropagation(); visaOpenSet.has(i) ? visaOpenSet.delete(i) : visaOpenSet.add(i); renderVisa(); }
function toggleVisaCollapseAll() {
  const d = getData();
  const allOpen = d.visa.length > 0 && d.visa.every((_, i) => visaOpenSet.has(i));
  const btn = document.getElementById('visaCollapseAllBtn');
  if (allOpen) {
    visaOpenSet.clear();
    if (btn) btn.textContent = '📖 فرد الكل';
  } else {
    d.visa.forEach((_, i) => visaOpenSet.add(i));
    if (btn) btn.textContent = '📇 طي الكل';
  }
  renderVisa();
}
// ── طي/فرد كل الكروت في أي تبويب قابل للطي (شهادات / أقساط / عروض) ──
function toggleCollapseAll(kind) {
  const d = getData();
  const cfg = {
    certs:  { set: certOpenSet,  arr: d.certs,  render: () => renderCerts(),  btn: 'certsCollapseAllBtn' },
    debts:  { set: debtOpenSet,  arr: d.debts,  render: () => renderDebts(),  btn: 'debtsCollapseAllBtn' },
    offers: { set: offerOpenSet, arr: d.offers, render: () => renderOffers(), btn: 'offersCollapseAllBtn' }
  }[kind];
  if (!cfg || !cfg.arr) return;
  const allOpen = cfg.arr.length > 0 && cfg.arr.every((_, i) => cfg.set.has(i));
  const b = document.getElementById(cfg.btn);
  if (allOpen) { cfg.set.clear(); if (b) b.textContent = '📖 فرد الكل'; }
  else { cfg.arr.forEach((_, i) => cfg.set.add(i)); if (b) b.textContent = '📇 طي الكل'; }
  cfg.render();
}
// ── شارة البنك: مربع ملوّن بأول حرف/اختصار البنك (تمييز بصري سريع لكل كارت من غير صور خارجية) ──
const _BANK_STYLES = [
  { re: /(الأهلي|الاهلي|nbe|national bank)/i,        c1: '#0b5d3b', c2: '#16a34a', t: 'NBE' },
  { re: /(مصر|banque misr|bm\b)/i,                   c1: '#7f1d1d', c2: '#dc2626', t: 'BM' },
  { re: /(cib|التجاري الدولي)/i,                       c1: '#1e3a8a', c2: '#2563eb', t: 'CIB' },
  { re: /(كريدي|اجريكول|أجريكول|agricole|ca\b)/i,    c1: '#065f46', c2: '#10b981', t: 'CA' },
  { re: /(المشرق|mashreq)/i,                          c1: '#c2410c', c2: '#f97316', t: 'MSQ' },
  { re: /(qnb)/i,                                     c1: '#581c87', c2: '#9333ea', t: 'QNB' },
  { re: /(hsbc)/i,                                    c1: '#991b1b', c2: '#ef4444', t: 'HSBC' },
  { re: /(فيصل|faisal)/i,                             c1: '#0f766e', c2: '#14b8a6', t: 'FIB' },
  { re: /(العربي|arab)/i,                             c1: '#1e40af', c2: '#3b82f6', t: 'AAB' },
  { re: /(انستا|instapay)/i,                          c1: '#6d28d9', c2: '#8b5cf6', t: 'IP' },
  { re: /(فودافون|vodafone)/i,                        c1: '#b91c1c', c2: '#ef4444', t: 'VF' },
  { re: /(اورنج|أورانج|orange)/i,                     c1: '#c2410c', c2: '#fb923c', t: 'OR' },
  { re: /(اتصالات|etisalat|\be&)/i,                  c1: '#166534', c2: '#22c55e', t: 'e&' }
];
function _bankBadge(name) {
  // نطبّع الاسم: نشيل الأرقام والرموز ونوحّد ى/ي وأ/إ/ا، عشان "الأهلي 650" و"الأهلى 207" يطلعوا نفس البنك
  const n = String(name || '').replace(/[0-9٠-٩]+/g, ' ').replace(/[^\p{L}\s]/gu, ' ')
    .replace(/ى/g, 'ي').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim();
  if (!n) return '';
  const m = _BANK_STYLES.find(b => b.re.test(n));
  let c1, c2, t;
  if (m) { c1 = m.c1; c2 = m.c2; t = m.t; }
  else { // لون ثابت مشتق من الاسم عشان نفس البنك يطلع بنفس اللون دايمًا
    const key = n.split(' ')[0]; let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
    c1 = `hsl(${h} 55% 32%)`; c2 = `hsl(${h} 65% 48%)`; t = Array.from(n)[0].toUpperCase();
  }
  const fs = t.length > 3 ? '0.6rem' : t.length > 2 ? '0.66rem' : '0.78rem';
  return `<span class="bank-badge" style="background:linear-gradient(135deg,${c1},${c2});font-size:${fs}" aria-hidden="true">${t}</span>`;
}
let visaFilterActive = false;
let selectedVisaCards = new Set();

function toggleVisaCardSelect(origIdx) {
  if (selectedVisaCards.has(origIdx)) selectedVisaCards.delete(origIdx);
  else selectedVisaCards.add(origIdx);
  updateVisaSelectBar();
  // لا نعيد renderVisa كاملاً — بس نحدث الـ checkbox
  const cb = document.getElementById(`visa-sel-head-${origIdx}`);
  if (cb) cb.checked = selectedVisaCards.has(origIdx);
}

function clearVisaSelection() {
  selectedVisaCards.clear();
  updateVisaSelectBar();
  renderVisa();
}

function updateVisaSelectBar() {
  const bar = document.getElementById('visaSelectBar');
  const chipsEl = document.getElementById('visaSelectedChips');
  const remEl = document.getElementById('visaSelectedRemaining');
  if (!bar || !chipsEl || !remEl) return;
  if (selectedVisaCards.size === 0) { bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  const d = getData();
  let totalRem = 0;
  const chips = [];
  selectedVisaCards.forEach(i => {
    const v = d.visa[i]; if (!v) return;
    const rem = _r2(parseNum(v.required) - parseNum(v.paidAmount));
    totalRem += rem;
    chips.push(`<span style="background:#fdf0ec;border:1px solid #fecaca;color:#922b18;border-radius:20px;padding:2px 9px;font-size:0.7rem;font-weight:700">${esc(v.name||'بطاقة')} — ${fmt(rem)} ج.م</span>`);
  });
  chipsEl.innerHTML = chips.join('');
  remEl.textContent = fmt(totalRem) + ' ج.م';
}

let selectedDebtCards = new Set();

function toggleDebtCardSelect(i) {
  if (selectedDebtCards.has(i)) selectedDebtCards.delete(i);
  else selectedDebtCards.add(i);
  updateDebtSelectBar();
  // لا نعيد renderDebts كاملاً — بس نحدث الـ checkbox
  const cb = document.getElementById(`debt-sel-head-${i}`);
  if (cb) cb.checked = selectedDebtCards.has(i);
}

function clearDebtSelection() {
  selectedDebtCards.clear();
  updateDebtSelectBar();
  renderDebts();
}

function updateDebtSelectBar() {
  const bar = document.getElementById('debtSelectBar');
  const chipsEl = document.getElementById('debtSelectedChips');
  const remEl = document.getElementById('debtSelectedRemaining');
  const instAmountEl = document.getElementById('debtSelectedInstAmount');
  const instCountEl = document.getElementById('debtSelectInstCount');
  if (!bar || !chipsEl || !remEl) return;
  if (selectedDebtCards.size === 0) { bar.style.display = 'none'; return; }
  bar.style.display = 'flex';
  const data = getData().debts;
  let totalRem = 0, totalMonthly = 0;
  const chips = [];
  selectedDebtCards.forEach(i => {
    const d = data[i]; if (!d) return;
    const rem = getDebtRemaining(d);
    const monthly = parseNum(d.monthly);
    totalRem += rem;
    totalMonthly += monthly;
    chips.push(`<span style="background:#fdf0ec;border:1px solid #fecaca;color:#922b18;border-radius:20px;padding:2px 9px;font-size:0.7rem;font-weight:700">${esc(d.name||'قسط')} — ${fmt(rem)} ج.م</span>`);
  });
  chipsEl.innerHTML = chips.join('');
  remEl.textContent = fmt(totalRem) + ' ج.م';
  const count = Math.max(1, parseInt(instCountEl?.value) || 1);
  if (instAmountEl) instAmountEl.textContent = fmt(totalMonthly * count) + ' ج.م';
}
const STORAGE_KEY = 'financeApp_v3';
const WALLETS_KEY = 'financeApp_wallets_global';

// ── المحافظ بيانات ثابتة مش شهرية ──
let globalWallets = [];
function loadWallets() {
  try { globalWallets = JSON.parse(localStorage.getItem(WALLETS_KEY) || '[]'); } catch(e) { globalWallets = []; }
  // لو localStorage فاضي، دور على __wallets اللي جه من Firebase في state
  if (!globalWallets.length && state.__wallets && Array.isArray(state.__wallets) && state.__wallets.length) {
    globalWallets = JSON.parse(JSON.stringify(state.__wallets));
    localStorage.setItem(WALLETS_KEY, JSON.stringify(globalWallets));
  }
  // migrate من الشهر الحالي لو موجود
  if (!globalWallets.length) {
    const cur = state[currentMonth];
    if (cur && cur.wallets && cur.wallets.length) {
      globalWallets = JSON.parse(JSON.stringify(cur.wallets));
      saveWallets();
    }
  }
}
function saveWallets() {
  _markDirty('invest');
  localStorage.setItem(WALLETS_KEY, JSON.stringify(globalWallets));
  // مزامنة Firebase — stateWithoutImages() بتضيف __wallets تلقائياً
  if (fbSet) {
    investPendingCount++;
    setFbStatus('⏳ جاري الحفظ...', '#8b6020', '#fdf5e6', '#e8c87a');
    fbSet(stateWithoutImages())
      .then(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)'); })
      .catch(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('❌ فشل الحفظ', '#922b18', '#fdf0ec', '#fecaca'); });
  } else {
    investDirtyBeforeReady = true;
  }
}

// ── تنبيهات مخصّصة من المستخدم (زي المحافظ — بيانات عامة مش شهرية) ──
const REMINDERS_KEY = 'financeApp_reminders_global';
let customReminders = [];
function loadReminders() {
  try { customReminders = JSON.parse(localStorage.getItem(REMINDERS_KEY) || '[]'); } catch(e) { customReminders = []; }
  try {
    if (!customReminders.length && state.__reminders && Array.isArray(state.__reminders) && state.__reminders.length) {
      customReminders = JSON.parse(JSON.stringify(state.__reminders));
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(customReminders));
    }
  } catch(e) { /* لو الاستعادة من Firebase فشلت، نفضل بالقايمة المحلية اللي اتحمّلت فوق */ }
}
function saveReminders() {
  _markDirty('invest');
  try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(customReminders)); } catch(e) { /* تخزين محلي متاح مش متاح — نكمل عادي، البيانات في الذاكرة على الأقل */ }
  try {
    if (fbSet) {
      investPendingCount++;
      setFbStatus('⏳ جاري الحفظ...', '#8b6020', '#fdf5e6', '#e8c87a');
      fbSet(stateWithoutImages())
        .then(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)'); })
        .catch(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('❌ فشل الحفظ', '#922b18', '#fdf0ec', '#fecaca'); });
    } else {
      investDirtyBeforeReady = true;
    }
  } catch(e) { /* أي مشكلة في مزامنة Firebase متمنعش عرض التذكير محليًا */ }
}
function _todayKey() {
  const t = new Date();
  return t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0');
}
function _addDaysToKey(key, days) {
  const d = new Date(key + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
// بيحسب حالة تذكير "دوري" (زي: اعمل مكالمة كل 80 يوم): بيرجع تاريخ الاستحقاق الجاي وعدد الأيام المتبقية
function _recurringReminderStatus(r) {
  const interval = r.intervalDays || 80;
  const baseKey = r.lastDoneKey || r.createdKey || _todayKey();
  const nextDueKey = _addDaysToKey(baseKey, interval);
  const todayKey = _todayKey();
  const todayD = new Date(todayKey + 'T00:00:00');
  const dueD = new Date(nextDueKey + 'T00:00:00');
  const daysLeft = Math.round((dueD - todayD) / 86400000);
  return { interval, nextDueKey, daysLeft, overdue: daysLeft < 0, dueToday: daysLeft === 0 };
}
// بيحسب حالة تذكير "يومي لمدة أيام": هل مطلوب اليوم؟ هل اتأخر (فات يوم من غير ما تعمل "تم")؟ هل خلص؟
function _dailyReminderStatus(r) {
  const totalDays = r.totalDays || 1;
  const doneDates = r.doneDates && typeof r.doneDates === 'object' ? r.doneDates : {};
  const doneCount = Object.keys(doneDates).length;
  const todayKey = _todayKey();
  const doneToday = !!doneDates[todayKey];
  const finished = r.active === false || doneCount >= totalDays;
  // عدد الأيام اللي فاتت من يوم ما اتضاف التذكير (0 = يوم الإضافة نفسه)
  let expectedIndex = 0;
  if (r.createdKey) {
    const startD = new Date(r.createdKey + 'T00:00:00');
    const todayD = new Date(todayKey + 'T00:00:00');
    if (!isNaN(startD)) expectedIndex = Math.max(0, Math.round((todayD - startD) / 86400000));
  }
  // لو عدد الأيام اللي فاتت أكتر من عدد مرات "تم" اللي عملتها فعلاً، يبقى فاتك يوم — يتحول لأحمر
  const overdue = !finished && !doneToday && expectedIndex > doneCount;
  return { totalDays, doneCount, doneToday, finished, overdue, remaining: Math.max(0, totalDays - doneCount) };
}
// بيحسب حالة تذكير "أسبوعي" (زي: نظف البيت كل يوم خميس): بيرجع اسم اليوم وعدد الأيام المتبقية لحد الموعد الجاي
function _weeklyReminderStatus(r) {
  const dayNames = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  const targetDow = typeof r.weekday === 'number' ? r.weekday : 4;
  const todayKey = _todayKey();
  const todayDow = new Date(todayKey + 'T00:00:00').getDay();
  const doneToday = r.lastDoneKey === todayKey;
  let daysLeft = (targetDow - todayDow + 7) % 7;
  return { weekday: targetDow, weekdayName: dayNames[targetDow] || '', daysLeft: doneToday ? 7 : daysLeft, doneToday, dueToday: daysLeft === 0 && !doneToday };
}
// تاريخ شهر + N بنفس اليوم المطلوب (لو الشهر أقصر، بياخد آخر يوم فيه — مثلاً 31 في فبراير = 28/29)
function _monthDayKey(year, monthIdx, day) {
  const last = new Date(year, monthIdx + 1, 0).getDate();
  const d = new Date(year, monthIdx, Math.min(day, last));
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
function _addMonthsKey(key, months, day) {
  const d = new Date(key + 'T00:00:00');
  return _monthDayKey(d.getFullYear(), d.getMonth() + months, day);
}
// أول موعد شهري: الشهر ده لو اليوم لسه ماجاش (أو النهاردة نفسه)، وإلا الشهر الجاي
function _firstMonthlyKey(day) {
  const t = new Date();
  const thisMonth = _monthDayKey(t.getFullYear(), t.getMonth(), day);
  return thisMonth >= _todayKey() ? thisMonth : _monthDayKey(t.getFullYear(), t.getMonth() + 1, day);
}
// حالة تذكير "شهري" (كل X شهر في يوم معيّن): الموعد الجاي محفوظ في nextKey
function _monthlyReminderStatus(r) {
  const every = Math.max(1, r.everyMonths || 1);
  const day = Math.max(1, Math.min(31, r.monthDay || 1));
  const nextDueKey = r.nextKey || _firstMonthlyKey(day);
  const todayD = new Date(_todayKey() + 'T00:00:00');
  const dueD = new Date(nextDueKey + 'T00:00:00');
  const daysLeft = Math.round((dueD - todayD) / 86400000);
  return { every, day, nextDueKey, daysLeft, overdue: daysLeft < 0, dueToday: daysLeft === 0 };
}
function updatePgReminderAfterHint() {
  const el = document.getElementById('pgReminderAfterHint'), inp = document.getElementById('pgReminderAfterDays');
  if (!el || !inp) return;
  const n = parseInt(inp.value);
  el.textContent = n > 0 ? '→ ' + _addDaysToKey(_todayKey(), n) : '';
}
// ═══ تعديل التذكيرات (نفس فورم الإضافة بيتملي بالبيانات، ونوع التذكير بيتقفل عشان التقدّم ميضيعش) ═══
let _editingReminderId = null;
let _remFilter = 'all';
let _remSearch = '', _remFinishedOpen = false, _snoozeOpenId = null, _remUndo = null, _remUndoTimer = null;
// ═══ تراجع: snapshot كامل للتذكيرات قبل أي حذف/تم/تأجيل ═══
function _remPushUndo(label) {
  try { _remUndo = { snap: JSON.stringify(customReminders || []), label }; } catch(e) { return; }
  showRemUndoBar();
  clearTimeout(_remUndoTimer);
  _remUndoTimer = setTimeout(() => { _remUndo = null; showRemUndoBar(); }, 6000);
}
function showRemUndoBar() {
  const el = document.getElementById('pgReminderUndoBar'); if (!el) return;
  if (!_remUndo) { el.style.display = 'none'; el.innerHTML = ''; return; }
  el.style.display = 'flex';
  el.innerHTML = '<span>' + _remUndo.label + '</span><button onclick="undoReminderChange()">↩️ تراجع</button>';
}
function undoReminderChange() {
  if (!_remUndo) return;
  try { customReminders = JSON.parse(_remUndo.snap); } catch(e) { return; }
  _remUndo = null; clearTimeout(_remUndoTimer);
  saveReminders(); _refreshRemindersUI(); showRemUndoBar();
}
function toggleSnoozeMenu(id) { _snoozeOpenId = (_snoozeOpenId === id) ? null : id; _refreshRemindersUI(); }
function snoozeReminder(id, days) {
  const r = (customReminders||[]).find(x => x.id === id); if (!r) return;
  _remPushUndo('⏰ اتأجل ' + remDays(days));
  const today = _todayKey();
  const later = (a, b) => (a && a > b) ? a : b;
  if (r.type === 'monthly') {
    r.nextKey = _addDaysToKey(later(_monthlyReminderStatus(r).nextDueKey, today), days);
  } else if (r.type === 'recurring') {
    const st = _recurringReminderStatus(r);
    const newNext = _addDaysToKey(later(st.nextDueKey, today), days);
    r.lastDoneKey = _addDaysToKey(newNext, -st.interval);   // العداد يرجع بحيث الموعد الجاي = newNext
  } else if (r.type === 'once' || !r.type) {
    r.date = _addDaysToKey(later(r.date, today), days);
    r.done = false;
  }
  _snoozeOpenId = null;
  saveReminders(); _refreshRemindersUI();
}
// معاينة حيّة للموعد في الفورم
function _updateReminderPreview() {
  const el = document.getElementById('pgReminderPreview'); if (!el) return;
  const type = (document.querySelector('input[name="pgReminderType"]:checked')||{}).value || 'daily';
  const g = (id) => (document.getElementById(id)||{}).value;
  let txt = '';
  if (type === 'once') { const dv = g('pgReminderDate'); if (dv) txt = '📅 ' + dv; }
  else if (type === 'after') { const n = parseInt(g('pgReminderAfterDays')) || 0; if (n > 0) txt = '📅 ' + _addDaysToKey(_todayKey(), n); }
  else if (type === 'monthly') {
    const d = Math.max(1, Math.min(31, parseInt(g('pgReminderMonthDay')) || 1));
    const e = Math.max(1, parseInt(g('pgReminderMonthEvery')) || 1);
    const first = _firstMonthlyKey(d);
    txt = '📅 أول موعد: ' + first + ' ثم ' + remEveryMonths(e) + ' (' + _addMonthsKey(first, e, d) + ')';
  } else if (type === 'recurring') { const n = parseInt(g('pgReminderInterval')) || 0; if (n > 0) txt = '📅 أول موعد: ' + _addDaysToKey(_todayKey(), n); }
  else if (type === 'daily') { const n = parseInt(g('pgReminderDays')) || 0; if (n > 0) txt = '📅 من ' + _todayKey() + ' إلى ' + _addDaysToKey(_todayKey(), n - 1); }
  else if (type === 'weekly') { const w = parseInt(g('pgReminderWeekday')); if (!isNaN(w)) txt = '📅 كل يوم ' + remWeekday(w); }
  el.textContent = txt; el.style.display = txt ? '' : 'none';
}
function setReminderFilter(f) { _remFilter = f; _refreshRemindersUI(); }
function _remVal(id, v) { const el = document.getElementById(id); if (el) el.value = v; }
function startEditReminder(id) {
  const r = (customReminders||[]).find(x => x.id === id);
  if (!r) return;
  _editingReminderId = id;
  const type = r.type || 'once';
  _remVal('pgReminderText', r.text || '');
  const radio = document.querySelector('input[name="pgReminderType"][value="' + type + '"]');
  if (radio) radio.checked = true;
  if (type === 'daily') _remVal('pgReminderDays', r.totalDays || 1);
  else if (type === 'once') _remVal('pgReminderDate', r.date || '');
  else if (type === 'recurring') _remVal('pgReminderInterval', r.intervalDays || 80);
  else if (type === 'weekly') _remVal('pgReminderWeekday', typeof r.weekday === 'number' ? r.weekday : 4);
  else if (type === 'monthly') { _remVal('pgReminderMonthEvery', r.everyMonths || 1); _remVal('pgReminderMonthDay', r.monthDay || 1); }
  togglePgReminderTypeUI();
  const seg = document.querySelector('.rem-seg'); if (seg) seg.classList.add('rem-seg-locked');
  const t = document.getElementById('pgReminderFormTitle'); if (t) t.textContent = '✏️ تعديل التذكير';
  const b = document.getElementById('pgReminderSubmitBtn'); if (b) b.textContent = '💾 حفظ التعديل';
  const c = document.getElementById('pgReminderCancelEditBtn'); if (c) c.style.display = '';
  try { _updateReminderPreview(); } catch(e) {}
  _refreshRemindersUI();
  const form = document.getElementById('pgReminderFormTitle');
  if (form && form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const te = document.getElementById('pgReminderText'); if (te) te.focus();
}
function _resetReminderForm() {
  _editingReminderId = null;
  ['pgReminderText','pgReminderDays','pgReminderDate','pgReminderInterval','pgReminderAfterDays'].forEach(i => _remVal(i, ''));
  _remVal('pgReminderMonthEvery', 1); _remVal('pgReminderMonthDay', 1);
  const seg = document.querySelector('.rem-seg'); if (seg) seg.classList.remove('rem-seg-locked');
  const t = document.getElementById('pgReminderFormTitle'); if (t) t.textContent = '➕ إضافة تذكير جديد';
  const b = document.getElementById('pgReminderSubmitBtn'); if (b) b.textContent = '+ إضافة التذكير';
  const c = document.getElementById('pgReminderCancelEditBtn'); if (c) c.style.display = 'none';
  try { updatePgReminderAfterHint(); _updateReminderPreview(); } catch(e) {}
}
function cancelEditReminder() { _resetReminderForm(); _refreshRemindersUI(); }
function _saveReminderEdit(text) {
  const r = (customReminders||[]).find(x => x.id === _editingReminderId);
  if (!r) { _resetReminderForm(); return; }
  const num = (id, def, min, max) => { const v = parseInt((document.getElementById(id)||{}).value); return Math.max(min, Math.min(max, isNaN(v) ? def : v)); };
  r.text = text;
  if (r.type === 'daily') {
    r.totalDays = num('pgReminderDays', r.totalDays || 1, 1, 100000);
    const doneCount = Object.keys(r.doneDates || {}).length;
    r.active = doneCount < r.totalDays;   // لو زوّد الأيام يرجع نشط
  } else if (r.type === 'recurring') {
    r.intervalDays = num('pgReminderInterval', r.intervalDays || 80, 1, 100000);
  } else if (r.type === 'weekly') {
    r.weekday = num('pgReminderWeekday', r.weekday ?? 4, 0, 6);
  } else if (r.type === 'monthly') {
    const every = num('pgReminderMonthEvery', r.everyMonths || 1, 1, 120), day = num('pgReminderMonthDay', r.monthDay || 1, 1, 31);
    if (day !== r.monthDay) r.nextKey = _firstMonthlyKey(day);   // غيّر اليوم → نحسب الموعد الجاي من جديد
    r.everyMonths = every; r.monthDay = day;
  } else {
    const dv = (document.getElementById('pgReminderDate')||{}).value;
    if (!dv) { document.getElementById('pgReminderDate').focus(); return; }
    r.date = dv; r.done = false; r.type = 'once';
  }
  _resetReminderForm();
  saveReminders();
  _refreshRemindersUI();
  try { toast('✅ تم حفظ التعديل'); } catch(e) {}
}
function addCustomReminderFromPage() {
  try {
    const textEl = document.getElementById('pgReminderText');
    const typeEl = document.querySelector('input[name="pgReminderType"]:checked');
    const daysEl = document.getElementById('pgReminderDays');
    const dateEl = document.getElementById('pgReminderDate');
    const intervalEl = document.getElementById('pgReminderInterval');
    const text = (textEl.value || '').trim();
    if (!text) { textEl.focus(); return; }
    if (_editingReminderId) { _saveReminderEdit(text); return; }
    const type = typeEl ? typeEl.value : 'daily';
    if (type === 'daily') {
      const days = Math.max(1, parseInt(daysEl.value) || 1);
      customReminders.push({ id: 'r'+Date.now(), text, type: 'daily', totalDays: days, doneDates: {}, createdKey: _todayKey(), active: true });
    } else if (type === 'recurring') {
      const interval = Math.max(1, parseInt(intervalEl.value) || 80);
      customReminders.push({ id: 'r'+Date.now(), text, type: 'recurring', intervalDays: interval, createdKey: _todayKey(), lastDoneKey: null, active: true });
    } else if (type === 'after') {
      const afterEl = document.getElementById('pgReminderAfterDays');
      const n = parseInt(afterEl.value);
      if (!(n > 0)) { afterEl.focus(); return; }
      // "بعد X يوم" = تذكير مرة واحدة في تاريخ محسوب من النهاردة
      customReminders.push({ id: 'r'+Date.now(), text, type: 'once', date: _addDaysToKey(_todayKey(), n), done: false });
      afterEl.value = ''; updatePgReminderAfterHint();
    } else if (type === 'monthly') {
      const everyEl = document.getElementById('pgReminderMonthEvery'), dayEl = document.getElementById('pgReminderMonthDay');
      const every = Math.max(1, parseInt(everyEl.value) || 1);
      const day = Math.max(1, Math.min(31, parseInt(dayEl.value) || 1));
      customReminders.push({ id: 'r'+Date.now(), text, type: 'monthly', everyMonths: every, monthDay: day, nextKey: _firstMonthlyKey(day), createdKey: _todayKey(), active: true });
    } else if (type === 'weekly') {
      const weekdayEl = document.getElementById('pgReminderWeekday');
      const weekday = weekdayEl ? Math.max(0, Math.min(6, parseInt(weekdayEl.value))) : 4;
      customReminders.push({ id: 'r'+Date.now(), text, type: 'weekly', weekday, createdKey: _todayKey(), lastDoneKey: null, active: true });
    } else {
      const dateVal = dateEl.value;
      if (!dateVal) { dateEl.focus(); return; }
      customReminders.push({ id: 'r'+Date.now(), text, type: 'once', date: dateVal, done: false });
    }
    textEl.value = '';
    if (daysEl) daysEl.value = '';
    if (dateEl) dateEl.value = '';
    if (intervalEl) intervalEl.value = '';
  } catch(e) {
    alert('حصل خطأ أثناء إضافة التذكير: ' + e.message);
    return;
  }
  saveReminders();
  _refreshRemindersUI();
}
function markReminderDoneToday(id) {
  _liveHaptic(14);
  try {
    const r = customReminders.find(x => x.id === id);
    if (!r) return;
    _remPushUndo('✅ تم: ' + String(r.text).slice(0, 30));
    let autoDelete = false;
    if (r.type === 'daily') {
      if (!r.doneDates || typeof r.doneDates !== 'object') r.doneDates = {};
      r.doneDates[_todayKey()] = true;
      const doneCount = Object.keys(r.doneDates).length;
      if (doneCount >= (r.totalDays || 1)) { r.active = false; autoDelete = true; }
    } else if (r.type === 'recurring') {
      r.lastDoneKey = _todayKey();
    } else if (r.type === 'weekly') {
      r.lastDoneKey = _todayKey();
    } else if (r.type === 'monthly') {
      // الموعد الجاي = بعد X شهر من الموعد الحالي (ولو لسه قديم، بنكمّل لحد ما يبقى في المستقبل)
      const st = _monthlyReminderStatus(r);
      let nk = _addMonthsKey(st.nextDueKey, st.every, st.day);
      while (nk <= _todayKey()) nk = _addMonthsKey(nk, st.every, st.day);
      r.nextKey = nk; r.lastDoneKey = _todayKey();
    } else {
      // تذكير "في تاريخ محدد" — لما يتعمل خلاص مفيش له لازمة يفضل في القايمة، فبيتشال أوتوماتيك
      r.done = true;
      autoDelete = true;
    }
    // التذكيرات الدورية/الأسبوعية عمرها ما "بتخلص" فبتفضل — الحذف التلقائي بس للي فعلاً خلص (يومي/تاريخ محدد)
    if (autoDelete) customReminders = customReminders.filter(x => x.id !== id);
  } catch(e) { console.error('markReminderDoneToday error:', e); }
  saveReminders();
  _refreshRemindersUI();
}
function deleteCustomReminder(id) {
  if (_editingReminderId === id) _resetReminderForm();
  { const rr = (customReminders||[]).find(x => x.id === id); _remPushUndo('🗑️ اتحذف: ' + (rr ? String(rr.text).slice(0, 30) : '')); }
  try { customReminders = customReminders.filter(x => x.id !== id); } catch(e) { console.error(e); }
  saveReminders();
  _refreshRemindersUI();
}
function togglePgReminderTypeUI() {
  const sel = document.querySelector('input[name="pgReminderType"]:checked');
  const type = sel ? sel.value : 'daily';
  document.getElementById('pgReminderDailyFields').style.display = type === 'daily' ? 'flex' : 'none';
  document.getElementById('pgReminderOnceFields').style.display = type === 'once' ? 'flex' : 'none';
  document.getElementById('pgReminderRecurringFields').style.display = type === 'recurring' ? 'flex' : 'none';
  document.getElementById('pgReminderRecurringHint').style.display = type === 'recurring' ? 'block' : 'none';
  document.getElementById('pgReminderWeeklyFields').style.display = type === 'weekly' ? 'flex' : 'none';
  try { _updateReminderPreview(); } catch(e) {}
  document.getElementById('pgReminderAfterFields').style.display = type === 'after' ? 'flex' : 'none';
  document.getElementById('pgReminderMonthlyFields').style.display = type === 'monthly' ? 'flex' : 'none';
  // بنلوّن زرار الـ segmented control النشط يدويًا (بدل الاعتماد على :has() اللي مش مدعوم
  // في كل نسخ الـ WebView على الموبايل)
  document.querySelectorAll('.rem-seg label').forEach(l => {
    const inp = l.querySelector('input');
    l.classList.toggle('active', !!inp && inp.value === type);
  });
}
function _autoCleanFinishedReminders() {
  // بيشيل أوتوماتيك أي تذكير "خلصان" فعلاً (يومي خلص أيامه، أو تاريخ محدد وتم) — الدوري والأسبوعي
  // عمرهم ما بيتشالوا لوحدهم لأنهم بطبيعتهم بيتكرروا للأبد
  if (!Array.isArray(customReminders) || !customReminders.length) return false;
  const before = customReminders.length;
  customReminders = customReminders.filter(r => {
    if (!r || typeof r !== 'object') return true;
    if (r.type === 'daily') { try { return !_dailyReminderStatus(r).finished; } catch(e) { return true; } }
    if (r.type === 'once' || !r.type) return !r.done;
    return true;
  });
  return customReminders.length !== before;
}
// ═══ Reminders i18n — نصوص التذكيرات بتتولّد جاهزة باللغة الحالية (من غير استبدال كلمات بعد التوليد) ═══
const REM_I18N = {
  ar: {
    weekdays: ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],
    months: ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],
    daily_finished: '✅ خلصت ({days})',
    daily_overdue: '❌ فاتك يوم! (عملت {done} من {total} — كمّل تم النهاردة)',
    daily_progress: 'يوم {current} من {total} — باقي {left}',
    rec_overdue: '❌ متأخر! كان لازم يوم {date} — دوس "اتصلت" دلوقتي',
    rec_today: '📞 النهاردة موعد المكالمة! ({every})',
    rec_left: '🔁 باقي {left} على المكالمة الجاية ({every})',
    mon_overdue: '❌ متأخر! كان لازم يوم {date} — دوس "تم" دلوقتي',
    mon_today: '📌 النهاردة الموعد! ({every})',
    mon_left: '🗓️ باقي {left} — يوم {date} ({every})',
    weekly_done: '✅ اتعمل النهاردة — هيفضل يتكرر كل يوم {weekday}',
    weekly_today: '📌 النهاردة يوم {weekday}! معاد التذكير',
    weekly_left: '🗓️ كل يوم {weekday} — باقي {left}',
    once_done: '✅ تم',
    once_overdue: '⚠️ متأخر — كان يوم {date}',
    once_today: '📌 النهاردة',
    once_date: '📅 يوم {date}',
    empty: 'لا توجد تنبيهات مخصّصة.',
    btn_called: '✅ اتصلت',
    btn_done: '✅ تم',
    btn_done_today: '✅ تم النهاردة',
    due_type: '📌 تذكير خاص',
    due_missed: 'فاتك الموعد!',
    due_missed_day: 'فاتك يوم!',
    due_day_of: 'يوم {current}/{total}',
    due_every_weekday: 'كل يوم {weekday}',
    urg_title: '⚠️ يحتاج انتباهك الآن ({n})',
    urg_hint: 'اضغط على أي بند للانتقال إليه',
    upcoming_title: 'باقي المواعيد',
    when_overdue: '⚠️ متأخر',
    when_late: '⚠️ متأخر {d}',
    fz_tip: 'درجة الإلحاح {p}%',
    partial_lbl: 'جزئي',
    no_due_day: '⚠️ {n} قسط بدون يوم استحقاق — مش هتظهر له تنبيهات',
    when_today: '🔴 النهاردة',
    when_tomorrow: 'بكرة',
    when_in2: 'بعد يومين',
    when_inN: 'بعد {n} أيام',
    day_lbl: 'يوم {d}',
    left_lbl: 'المتبقي {a}',
    btn_pay: '💳 سداد',
    btn_received: '✅ استلمت',
    peek_one: '🔔 {name} — {when}',
    peek_more: '🔔 {name} — {when} (+{n})',
  },
  en: {
    weekdays: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
    months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    daily_finished: '✅ Completed ({days})',
    daily_overdue: '❌ You missed a day! (done {done} of {total} — mark today as done)',
    daily_progress: 'Day {current} of {total} — {left} left',
    rec_overdue: '❌ Overdue! It was due on {date} — tap "Called" now',
    rec_today: '📞 Call is due today! ({every})',
    rec_left: '🔁 {left} until the next call ({every})',
    mon_overdue: '❌ Overdue! Was due {date} — tap "Done" now',
    mon_today: '📌 Due today! ({every})',
    mon_left: '🗓️ {left} left — on {date} ({every})',
    weekly_done: '✅ Done today — repeats every {weekday}',
    weekly_today: '📌 Today is {weekday}! Reminder due',
    weekly_left: '🗓️ Every {weekday} — {left} left',
    once_done: '✅ Done',
    once_overdue: '⚠️ Overdue — was due on {date}',
    once_today: '📌 Today',
    once_date: '📅 On {date}',
    empty: 'No custom reminders yet.',
    btn_called: '✅ Called',
    btn_done: '✅ Done',
    btn_done_today: '✅ Done today',
    due_type: '📌 Custom reminder',
    due_missed: 'Missed!',
    due_missed_day: 'Missed a day!',
    due_day_of: 'Day {current}/{total}',
    due_every_weekday: 'Every {weekday}',
    urg_title: '⚠️ Needs your attention ({n})',
    urg_hint: 'Tap any item to jump to it',
    upcoming_title: 'Other due dates',
    when_overdue: '⚠️ Overdue',
    when_late: '⚠️ Overdue by {d}',
    fz_tip: 'Urgency {p}%',
    partial_lbl: 'partial',
    no_due_day: '⚠️ {n} installment(s) have no due day — no alerts will show for them',
    when_today: '🔴 Today',
    when_tomorrow: 'Tomorrow',
    when_in2: 'In 2 days',
    when_inN: 'In {n} days',
    day_lbl: 'Day {d}',
    left_lbl: 'Remaining {a}',
    btn_pay: '💳 Pay',
    btn_received: '✅ Received',
    peek_one: '🔔 {name} — {when}',
    peek_more: '🔔 {name} — {when} (+{n})',
  }
};
// عدد أيام بصياغة صحيحة: عربي (يوم واحد / يومان / ٣–١٠ أيام / ١١+ يومًا) — إنجليزي (1 day / N days)
function remDays(n) {
  n = Number(n) || 0;
  if (APP_LANG === 'en') return n === 1 ? '1 day' : n + ' days';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  if (n >= 3 && n <= 10) return n + ' أيام';
  return n + ' يومًا';
}
// "كل X" بصياغة صحيحة: كل يوم / كل يومين / كل ٥ أيام / كل ١٥ يومًا — every day / every N days
function remEvery(n) {
  n = Number(n) || 0;
  if (APP_LANG === 'en') return n === 1 ? 'every day' : 'every ' + n + ' days';
  if (n === 1) return 'كل يوم';
  if (n === 2) return 'كل يومين';
  if (n >= 3 && n <= 10) return 'كل ' + n + ' أيام';
  return 'كل ' + n + ' يومًا';
}
// اسم اليوم المختصر لتاريخ معيّن (للبادج في قائمة المواعيد)
function _remShortWd(d) {
  const ar = ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
  return (typeof APP_LANG !== 'undefined' && APP_LANG === 'en') ? remWeekday(d.getDay()).slice(0,3) : ar[d.getDay()];
}
function remEveryMonths(n) {
  n = Number(n) || 1;
  if (APP_LANG === 'en') return n === 1 ? 'every month' : 'every ' + n + ' months';
  if (n === 1) return 'كل شهر';
  if (n === 2) return 'كل شهرين';
  if (n >= 3 && n <= 10) return 'كل ' + n + ' شهور';
  return 'كل ' + n + ' شهرًا';
}
function remWeekday(i) { const w = (REM_I18N[APP_LANG] || REM_I18N.ar).weekdays; return w[i] || ''; }
function remMonths() { return (REM_I18N[APP_LANG] || REM_I18N.ar).months; }
function remT(key, vars) {
  const tpl = ((REM_I18N[APP_LANG] || REM_I18N.ar)[key]) ?? REM_I18N.ar[key] ?? key;
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined) ? vars[k] : m);
}
function _refreshRemindersUI() {
  // بيحدّث كل الأماكن اللي بتعرض التذكيرات (صفحة تذكيراتي + قايمة الجرس المفتوحة لو مفتوحة) من غير ما يقفل/يفتح أي حاجة
  try {
    if (_autoCleanFinishedReminders()) saveReminders();
    const pgList = document.getElementById('pgRemindersList');
    if (pgList) pgList.innerHTML = _renderCustomRemindersList();
  } catch(e) { console.error('reminders render error:', e); }
  try {
    const dd = document.getElementById('dueDropdown');
    if (dd && dd.style.display !== 'none') renderDueDropdownContent();
  } catch(e) { console.error('due dropdown refresh error:', e); }
  try { if (typeof updateDueNotifBadge === 'function') updateDueNotifBadge(); } catch(e) {}
  try { _updateRemindersTabBadge(); } catch(e) {}
}
function _updateRemindersTabBadge() {
  const tab = document.querySelector('.tab[data-page="reminders"]'); if (!tab) return;
  let b = tab.querySelector('.rem-tab-badge');
  if (!b) { b = document.createElement('span'); b.className = 'rem-tab-badge'; tab.appendChild(b); }
  const today = _todayKey();
  const n = (customReminders||[]).filter(r => {
    try {
      if (!r) return false;
      if (r.type === 'daily') { const st = _dailyReminderStatus(r); return !st.finished && !st.doneToday; }
      if (r.type === 'recurring') { const st = _recurringReminderStatus(r); return st.overdue || st.dueToday; }
      if (r.type === 'weekly') return _weeklyReminderStatus(r).dueToday;
      if (r.type === 'monthly') { const st = _monthlyReminderStatus(r); return st.overdue || st.dueToday; }
      return !r.done && r.date && r.date <= today;
    } catch(e) { return false; }
  }).length;
  b.textContent = n || ''; b.style.display = n ? '' : 'none';
}
function _renderCustomRemindersList() {
  const todayKey = _todayKey();
  const items = [];
  (customReminders||[]).forEach(r => {
    try {
      if (!r || typeof r !== 'object') return;
      if (r.type === 'daily') {
        const st = _dailyReminderStatus(r);
        const sub = st.finished ? remT('daily_finished', { days: remDays(st.totalDays) })
          : st.overdue ? remT('daily_overdue', { done: st.doneCount, total: st.totalDays })
          : remT('daily_progress', { current: st.doneCount+1, total: st.totalDays, left: remDays(st.remaining) });
        const badgeClass = st.finished ? 'rem-b-done' : st.overdue ? 'rem-b-overdue' : 'rem-b-active';
        items.push({ r, doneToday: st.doneToday, finished: st.finished, overdue: st.overdue, sub, badgeClass, sortDue: st.overdue ? -1 : 0 });
      } else if (r.type === 'recurring') {
        const st = _recurringReminderStatus(r);
        const sub = st.overdue
          ? remT('rec_overdue', { date: st.nextDueKey })
          : st.dueToday
          ? remT('rec_today', { every: remEvery(st.interval) })
          : remT('rec_left', { left: remDays(st.daysLeft), every: remEvery(st.interval) });
        const badgeClass = st.overdue ? 'rem-b-overdue' : st.dueToday ? 'rem-b-today' : 'rem-b-active';
        items.push({ r, doneToday: false, finished: false, overdue: st.overdue, sub, isRecurring: true, doneLabel: remT('btn_called'), badgeClass, sortDue: st.overdue ? -1 : st.daysLeft });
      } else if (r.type === 'monthly') {
        const st = _monthlyReminderStatus(r);
        const ev = remEveryMonths(st.every);
        const sub = st.overdue ? remT('mon_overdue', { date: st.nextDueKey })
          : st.dueToday ? remT('mon_today', { every: ev })
          : remT('mon_left', { left: remDays(st.daysLeft), date: st.nextDueKey, every: ev });
        const badgeClass = st.overdue ? 'rem-b-overdue' : st.dueToday ? 'rem-b-today' : 'rem-b-active';
        items.push({ r, doneToday: false, finished: false, overdue: st.overdue, sub, isRecurring: true, doneLabel: remT('btn_done'), badgeClass, sortDue: st.overdue ? -1 : st.daysLeft });
      } else if (r.type === 'weekly') {
        const st = _weeklyReminderStatus(r);
        const sub = st.doneToday
          ? remT('weekly_done', { weekday: remWeekday(st.weekday) })
          : st.dueToday
          ? remT('weekly_today', { weekday: remWeekday(st.weekday) })
          : remT('weekly_left', { weekday: remWeekday(st.weekday), left: remDays(st.daysLeft) });
        const badgeClass = st.doneToday ? 'rem-b-done' : st.dueToday ? 'rem-b-today' : 'rem-b-active';
        items.push({ r, doneToday: st.doneToday, finished: false, overdue: false, sub, isRecurring: true, doneLabel: remT('btn_done'), badgeClass, sortDue: st.daysLeft });
      } else {
        const date = r.date || '';
        const isToday = date === todayKey;
        const overdue = !r.done && date && date < todayKey;
        const finished = !!r.done;
        let sub;
        if (finished) sub = remT('once_done');
        else if (overdue) sub = remT('once_overdue', { date });
        else if (isToday) sub = remT('once_today');
        else sub = remT('once_date', { date: date || '—' });
        const badgeClass = finished ? 'rem-b-done' : overdue ? 'rem-b-overdue' : isToday ? 'rem-b-today' : 'rem-b-muted';
        let sortDue = 999;
        if (date) { const dObj = new Date(date + 'T00:00:00'); if (!isNaN(dObj)) sortDue = Math.round((dObj - new Date(todayKey + 'T00:00:00')) / 86400000); }
        items.push({ r, doneToday: !!r.done, finished, sub, isToday, overdue, badgeClass, sortDue });
      }
    } catch(e) { console.error('reminder item skipped due to error:', e, r); }
  });
  // فلاتر: الكل / يحتاج انتباه (متأخر أو النهاردة) / قادمة — مع العدّاد
  const _isAttn = (it) => !it.finished && (it.overdue || it.badgeClass === 'rem-b-today');
  const nAttn = items.filter(_isAttn).length, nAll = items.length;
  const fbar = document.getElementById('pgReminderFilters');
  if (fbar) {
    const chip = (k, label, n) => `<button class="rem-chip${_remFilter===k?' active':''}" onclick="setReminderFilter('${k}')">${label}<span class="rem-chip-n">${n}</span></button>`;
    fbar.innerHTML = chip('all', 'الكل', nAll) + chip('attention', '⚠️ يحتاج انتباه', nAttn) + chip('upcoming', '🔵 قادمة', nAll - nAttn);
  }
  if (!items.length) return '<div style="text-align:center;padding:18px 10px;color:var(--muted);font-size:0.8rem">' + remT('empty') + '</div>';
  if (_remFilter === 'attention') { for (let i = items.length - 1; i >= 0; i--) if (!_isAttn(items[i])) items.splice(i, 1); }
  else if (_remFilter === 'upcoming') { for (let i = items.length - 1; i >= 0; i--) if (_isAttn(items[i])) items.splice(i, 1); }
  const q = (_remSearch || '').trim().toLowerCase();
  if (q) { for (let i = items.length - 1; i >= 0; i--) if (!String(items[i].r.text || '').toLowerCase().includes(q)) items.splice(i, 1); }
  if (!items.length) return '<div style="text-align:center;padding:18px 10px;color:var(--muted);font-size:0.8rem">مفيش تذكيرات في الفلتر ده 👌</div>';
  // ترتيب القايمة حسب الاختيار: الأقرب أولاً (افتراضي) / النشط أولاً / الأحدث
  const sortSel = document.getElementById('pgReminderSort');
  const sortMode = sortSel ? sortSel.value : 'due';
  const createdTs = (r) => { const m = /^r(\d+)/.exec(r.id || ''); return m ? parseInt(m[1]) : 0; };
  if (sortMode === 'newest') {
    items.sort((a, b) => createdTs(b.r) - createdTs(a.r));
  } else if (sortMode === 'active') {
    items.sort((a, b) => {
      const aDone = a.doneToday ? 1 : 0, bDone = b.doneToday ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return (a.sortDue ?? 999) - (b.sortDue ?? 999);
    });
  } else {
    items.sort((a, b) => (a.sortDue ?? 999) - (b.sortDue ?? 999));
  }
  const canSnooze = (r) => r.type === 'once' || r.type === 'monthly' || r.type === 'recurring' || !r.type;
  const cardHtml = ({r,doneToday,finished,overdue,sub,isRecurring,doneLabel,badgeClass}) => `
    <div class="rem-card${overdue?' rem-overdue':''}${finished?' rem-finished':''}${_editingReminderId===r.id?' rem-editing':''}" id="rem-card-${esc(r.id)}">
      <div class="rem-card-body">
        <div class="rem-card-title">${isRecurring ? '<span class="rem-rec-badge" title="متكرر — مش بيتشال بعد تم">🔄</span>' : ''}${isRecurring?((r.type==='weekly'||r.type==='monthly')?'🗓️ ':'🔁 '):''}<span data-no-i18n>${esc(r.text)}</span></div>
        <span class="rem-badge ${badgeClass}">${sub}</span>
      </div>
      ${!finished ? `<button onclick="event.stopPropagation();markReminderDoneToday('${r.id}')" class="rem-act-btn" style="background:${overdue?'#c0392b':'var(--accent2)'}">${doneLabel || remT('btn_done_today')}</button>` : ''}
      ${!finished && canSnooze(r) ? `<button onclick="event.stopPropagation();toggleSnoozeMenu('${r.id}')" class="rem-edit-btn" title="تأجيل">⏰</button>` : ''}
      <button onclick="event.stopPropagation();startEditReminder('${r.id}')" class="rem-edit-btn" title="تعديل">✏️</button>
      <button onclick="event.stopPropagation();deleteCustomReminder('${r.id}')" class="rem-del-btn">🗑️</button>
    </div>
    ${_snoozeOpenId === r.id ? `<div class="rem-snooze-menu"><span>⏰ أجّل:</span><button onclick="snoozeReminder('${r.id}',1)">يوم</button><button onclick="snoozeReminder('${r.id}',3)">3 أيام</button><button onclick="snoozeReminder('${r.id}',7)">أسبوع</button><button onclick="snoozeReminder('${r.id}',30)">شهر</button></div>` : ''}
  `;
  // تجميع بصري: متأخر / النهاردة / خلال أسبوع / لاحقًا / خلصت
  const groups = { overdue: [], today: [], week: [], later: [], finished: [] };
  items.forEach(it => {
    if (it.finished) groups.finished.push(it);
    else if (it.overdue) groups.overdue.push(it);
    else if (it.badgeClass === 'rem-b-today') groups.today.push(it);
    else if ((it.sortDue ?? 999) <= 7) groups.week.push(it);
    else groups.later.push(it);
  });
  const defs = [['overdue','🔴 متأخر','rem-g-overdue'],['today','📌 النهاردة',''],['week','🗓️ خلال أسبوع',''],['later','🔵 لاحقًا','']];
  let html = '';
  defs.forEach(([k, label, cls]) => {
    if (!groups[k].length) return;
    html += `<div class="rem-group"><div class="rem-group-head ${cls}"><span>${label}</span><span>${groups[k].length}</span></div>${groups[k].map(cardHtml).join('')}</div>`;
  });
  if (groups.finished.length) {
    html += `<div class="rem-group"><div class="rem-group-head rem-group-toggle" onclick="_remFinishedOpen=!_remFinishedOpen;_refreshRemindersUI()"><span>✅ خلص مؤخرًا (${groups.finished.length})</span><span>${_remFinishedOpen?'▲':'▼'}</span></div>${_remFinishedOpen ? groups.finished.map(cardHtml).join('') : ''}</div>`;
  }
  return html;
}

// بيانات حساب ما تتخلطش بحساب تاني: بتتركن جانبًا باسم صاحبها وبترجع لما يدخل تاني (من غير مسح)
function _isolateAccount(uid) {
  const owner = localStorage.getItem('vaultOwner');
  if (!owner || owner === uid) { localStorage.setItem('vaultOwner', uid); return false; }
  [STORAGE_KEY, BGT_KEY, WALLETS_KEY, REMINDERS_KEY, 'vaultDirty_invest', 'vaultDirty_bgt', 'vaultBak_invest', 'vaultBak_bgt'].forEach(k => {
    const mine = localStorage.getItem(k), theirs = localStorage.getItem(k + '@' + uid);
    localStorage.removeItem(k + '@' + uid);
    if (mine !== null) { localStorage.removeItem(k); localStorage.setItem(k + '@' + owner, mine); }
    if (theirs !== null) localStorage.setItem(k, theirs);
  });
  localStorage.setItem('vaultOwner', uid);
  return true;
}
// حفظ الأجزاء اللي اتغيّرت بس (بدل الشجرة كلها) عشان جهاز قديم ما يمسحش تعديلات جهاز تاني
function _norm(x) { // نفس شكل Realtime Database: من غير قيم فاضية، وبترتيب مفاتيح ثابت
  if (!x || typeof x !== 'object') return x === undefined ? null : x;
  if (Array.isArray(x)) { const a = x.map(_norm); return a.some(v => v !== null) ? a : null; }
  const o = {};
  Object.keys(x).sort().forEach(k => { const v = _norm(x[k]); if (v !== null) o[k] = v; });
  return Object.keys(o).length ? o : null;
}
function _changedPaths(base, next, depth, prefix, out) {
  out = out || {}; prefix = prefix || '';
  const a = base || {}, b = next || {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach(k => {
    const x = _norm(a[k]), y = _norm(b[k]);
    if (JSON.stringify(x) === JSON.stringify(y)) return;
    if (depth > 1 && x && y && typeof x === 'object' && typeof y === 'object') _changedPaths(x, y, depth - 1, prefix + k + '/', out);
    else out[prefix + k] = y;
  });
  return out;
}
function loadState() {
  try { state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch(e) { state = {}; }
}
// ══ تعديلات لسه متأكدش وصولها للسحابة — العلامة محفوظة على الجهاز، فتفضل حتى لو التطبيق اتقفل ══
function _markDirty(kind) { try { localStorage.setItem('vaultDirty_' + kind, Date.now() + '-' + Math.random()); } catch (e) {} }
function _isDirty(kind) { try { return !!localStorage.getItem('vaultDirty_' + kind); } catch (e) { return false; } }
function _clearDirty(kind) { try { localStorage.removeItem('vaultDirty_' + kind); } catch (e) {} }
// العلامة بتتشال بس لو السيرفر أكد، ومفيش تعديل أحدث حصل في النص
function _trackedSet(kind, write) {
  const token = localStorage.getItem('vaultDirty_' + kind);
  return write().then(r => {
    if (localStorage.getItem('vaultDirty_' + kind) === token) _clearDirty(kind);
    window._lastSyncAt = Date.now();
    return r;
  });
}
// للمقارنة: ترتيب المفاتيح وتجاهل الفاضي (Realtime Database بيحذفه) وبيانات المزامنة الداخلية
function _canon(x) {
  if (!x || typeof x !== 'object') return x;
  const o = {};
  Object.keys(x).sort().forEach(k => {
    if (k === '__lastUpdated' || k === '__walletHist' || k === 'imgFront' || k === 'imgBack') return;
    const v = _canon(x[k]);
    if (v === null || v === undefined || (typeof v === 'object' && !Object.keys(v).length)) return;
    o[k] = v;
  });
  return o;
}
function _sameData(a, b) { return JSON.stringify(_canon(a)) === JSON.stringify(_canon(b)); }
function _readJson(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } }
// نسخ الأمان المحلية من غير صور (كانت بتكرر الصور وتملا مساحة المتصفح)
const _noImg = (k, v) => (k === 'imgFront' || k === 'imgBack') ? '' : v;
(function _cleanCopies() {
  try {
    Object.keys(localStorage).filter(k => /^(mataa_last_good_|vaultBak_invest)/.test(k)).forEach(k => {
      const old = localStorage.getItem(k), slim = JSON.stringify(JSON.parse(old), _noImg);
      if (slim.length < old.length) { localStorage.removeItem(k); localStorage.setItem(k, slim); }
    });
  } catch (e) {}
})();
function _stashLocal(kind, data, count) {
  const K = 'vaultBak_' + kind;
  const arr = _readJson(K, []);
  arr.unshift({ t: Date.now(), count, len: JSON.stringify(data).length, data });
  try { localStorage.setItem(K, JSON.stringify(arr.slice(0, 3), _noImg)); return true; } catch (e) { return false; }
}
const _ASK_UNSYNCED = 'فيه تعديلات على الجهاز ده لسه متحفظتش على السحابة.\n\nموافق = ارفع نسخة الجهاز\nإلغاء = استخدم نسخة السحابة (ونسيب نسخة من الجهاز للاسترجاع)';

function saveState() {
  _markDirty('invest');
  // التعديل بقى دلوقتي هيتبعت فعلياً (investPendingCount هيتزود تحت لو fbSet موجود) —
  // مبقاش محتاجين علم "معلّق" المؤقت
  pendingDebouncedInvestEdit = false;
  // localStorage هنا بيشتغل كـ cache سريع للأوفلاين بس — Firebase هو مصدر البيانات الأساسي
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const now = new Date();
  const el = document.getElementById('lastSaveTime');
  if (el) el.textContent = now.toLocaleString(_numLocale());
  // حفظ على Firebase لو متاح
  if (fbSet) {
    investPendingCount++;
    setFbStatus('⏳ جاري الحفظ...', '#8b6020', '#fdf5e6', '#e8c87a');
    fbSet(stateWithoutImages())
      .then(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)'); })
      .catch(() => { investPendingCount = Math.max(0, investPendingCount - 1); setFbStatus('❌ فشل الحفظ', '#922b18', '#fdf0ec', '#fecaca'); });
  } else {
    // Firebase لسه مش جاهز (بيعمل auth) — سجّل إن فيه تعديل هيتبعت أول ما يجهز
    investDirtyBeforeReady = true;
  }
}
function getData() { return state[currentMonth]; }

// ── تصميم موحد للكروت: --st (لون الحالة) بيتحكم في الشريط الجانبي فقط، ومحتوى/منطق كل تاب زي ما هو ──
const FIN_ST = { due: '#ef4444', partial: '#f59e0b', paid: '#10b981', info: 'var(--accent)', mute: 'var(--muted)' };
function finStyle(div, st) {
  div.classList.add('fin-st');
  div.style.setProperty('--st', FIN_ST[st] || st);   // st = اسم حالة أو أي لون CSS
}
function ensureMonth() {
  if (!state[currentMonth]) {
    const keys = Object.keys(state).sort();
    const lastKey = keys.filter(k => k < currentMonth).pop();
    if (lastKey) {
      // اقفل الشهر السابق تلقائياً عند بدء شهر جديد (فكرة ٧)
      if (state[lastKey]) state[lastKey].closed = true;
      // نبّه المستخدم إنه يصدّر بيانات الشهر المغلق Excel/PDF قبل ما ينساها
      setTimeout(() => showExportReminder(lastKey), 700);
      const last = JSON.parse(JSON.stringify(state[lastKey]));
      if (last.visa) last.visa.forEach(v => {
        v.paid = false;
        v.paidAmount = '';
        v.required = '';   // ريسيت المطلوب
        v.payPct = '';
        v.entries = [];
      });
      if (last.debts) last.debts.forEach(d => { d.paid = false; });
      if (last.wallets) last.wallets.forEach(w => {
        w.used = 0;        // ريسيت المستخدم
        w.entries = [];
        w.payHistory = [];
      });
      // الصناديق تنتقل تلقائياً بين الشهور وتستمر في احتساب العائد
      if (!last.funds) last.funds = [];
      if (!last.finishedFunds) last.finishedFunds = [];
      if (!last.offers) last.offers = [];
      delete last.offerPoints;
      last.closed = false;
      state[currentMonth] = last;
    } else {
      state[currentMonth] = JSON.parse(JSON.stringify(EXCEL_DATA));
    }
    saveState();
  }
  // Migrate existing data
  const d = state[currentMonth];
  if (!d.offers) d.offers = [];
  if (!d.finishedDebts) d.finishedDebts = [];
  if (!d.funds) d.funds = [];
  if (!d.finishedFunds) d.finishedFunds = [];
  // تنظيف تلقائي: إزالة أي صناديق منتهية مكررة اتخزنت عن طريق الخطأ (دبل كليك / تزامن Firebase)
  if (typeof _dedupeFinishedFunds === 'function' && d.finishedFunds.length) {
    const _cleaned = _dedupeFinishedFunds(d.finishedFunds);
    if (_cleaned.length !== d.finishedFunds.length) {
      d.finishedFunds = _cleaned;
    }
  }
  d.visa.forEach(v => {
    if (!v.imgFront) v.imgFront = '';
    if (!v.imgBack) v.imgBack = '';
    if (!v.payHistory) v.payHistory = [];
    if (!v.entries) v.entries = [];
  });
  d.debts.forEach(dd => {
    if (!dd.payHistory) dd.payHistory = [];
    if (dd.totalDebt === undefined) dd.totalDebt = dd.total || '';
    if (dd.remaining === undefined) dd.remaining = dd.total || '';
  });
  d.wallets.forEach(w => { if (!w.notes) w.notes = ''; if (!w.payHistory) w.payHistory = []; });
  // migrate cashbackEntries
  if (d.offers) d.offers.forEach(o => {
    if (!o.cashbackEntries) {
      o.cashbackEntries = [];
      if (o.cashbackReceived && parseNum(o.cashbackReceived) > 0) {
        o.cashbackEntries = [{ name: 'مبلغ سابق', amt: parseNum(o.cashbackReceived) }];
      }
    }
  });
}

