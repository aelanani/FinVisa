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

// ══════════════════════════════════════════
// MONTH SELECTOR
// ══════════════════════════════════════════
function initMonths() {
  const now = new Date();
  currentMonth = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  ensureMonth();
  loadCollapseState();
  // استرجاع حالة إخفاء/إظهار الملخص
  const savedSumVis = localStorage.getItem('summaryCardsVisible');
  if (savedSumVis === '0') {
    summaryCardsVisible = false;
    const cards = document.getElementById('summaryCards');
    const label = document.getElementById('summaryCardsToggleLabel');
    const hint  = document.getElementById('summaryCardsToggleIcon');
    if (cards) cards.style.display = 'none';
    if (label) label.textContent = '▼ إظهار الملخص';
    if (hint)  hint.textContent  = 'اضغط للعرض';
  }
  render();
}

function loadMonth() {
  ensureMonth();
  render();
}

function newMonth() {
  const sel = document.getElementById('monthSelect');
  currentMonth = sel.value;
  const d = getData();
  if (d.visa) d.visa.forEach(v => { v.paid = false; v.paidAmount = ''; v.payPct = ''; });
  if (d.debts) d.debts.forEach(dd => { dd.paid = false; });
  saveState(); render();
  toast('✅ تم بدء شهر جديد');
}

function confirmDeleteMonth() {
  if (confirm(`هل تريد حذف بيانات شهر ${currentMonth}؟ لا يمكن التراجع!`)) {
    delete state[currentMonth];
    saveState();
    const now = new Date();
    currentMonth = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    ensureMonth(); render();
    toast('🗑 تم حذف الشهر');
  }
}

// ══════════════════════════════════════════
// COLLAPSE
// ══════════════════════════════════════════
let summaryCardsVisible = true;
function toggleSummaryCards() {
  summaryCardsVisible = !summaryCardsVisible;
  const cards = document.getElementById('summaryCards');
  const label = document.getElementById('summaryCardsToggleLabel');
  const hint  = document.getElementById('summaryCardsToggleIcon');
  if (cards) cards.style.display = summaryCardsVisible ? '' : 'none';
  if (label) label.textContent = summaryCardsVisible ? '▲ إخفاء الملخص' : '▼ إظهار الملخص';
  if (hint)  hint.textContent  = summaryCardsVisible ? 'اضغط للطي' : 'اضغط للعرض';
  try { localStorage.setItem('summaryCardsVisible', summaryCardsVisible ? '1' : '0'); } catch(e){}
}
function toggleSection(header) {
  if (event.target.closest('.btn-add') || event.target.tagName === 'BUTTON' || event.target.tagName === 'SELECT') return;
  const body = header.nextElementSibling;
  const icon = header.querySelector('.collapse-icon');
  body.classList.toggle('hidden');
  icon.classList.toggle('open');
  saveCollapseState();
}
function saveCollapseState() {
  const cols = {};
  document.querySelectorAll('.section-header').forEach((h, i) => {
    const icon = h.querySelector('.collapse-icon');
    cols[i] = icon ? icon.classList.contains('open') : true;
  });
  localStorage.setItem('collapseState', JSON.stringify(cols));
}
function loadCollapseState() {
  try {
    const cols = JSON.parse(localStorage.getItem('collapseState') || '{}');
    document.querySelectorAll('.section-header').forEach((h, i) => {
      if (cols[i] === false) {
        const body = h.nextElementSibling;
        const icon = h.querySelector('.collapse-icon');
        if (body) body.classList.add('hidden');
        if (icon) icon.classList.remove('open');
      }
    });
  } catch(e) {}
}

// ══════════════════════════════════════════
// VISA
// ══════════════════════════════════════════
function addVisa() {
  getData().visa.push({ name: '', required: '', paidAmount: '', dueDay: '', startDate: '', period: '', paid: false, payPct: '', pointsPct: '', pointsRedeemed: false, imgFront: '', imgBack: '' });
  autoSave(); renderVisa();
}

function toggleVisaFilter() {
  visaFilterActive = !visaFilterActive;
  const btn = document.getElementById('visaFilterBtn');
  if (btn) {
    if (visaFilterActive) {
      btn.style.background = '#fdf0ec';
      btn.style.color = '#922b18';
      btn.style.borderColor = '#fecaca';
    } else {
      btn.style.background = 'var(--surface)';
      btn.style.color = 'var(--text2)';
      btn.style.borderColor = 'var(--border2)';
    }
  }
  renderVisa();
}

// فلتر نوع البطاقة: الكل → مضمونة → غير مضمونة → الكل ...
let visaTypeFilter = 'all';
const VISA_TYPE_LABELS = { all: '🗂 الكل', secured: '🔒 مضمونة', unsecured: '🔓 غير مضمونة' };
function cycleVisaTypeFilter() {
  const order = ['all', 'secured', 'unsecured'];
  visaTypeFilter = order[(order.indexOf(visaTypeFilter) + 1) % order.length];
  const btn = document.getElementById('visaTypeFilterBtn');
  if (btn) {
    btn.textContent = VISA_TYPE_LABELS[visaTypeFilter];
    if (visaTypeFilter === 'all') {
      btn.style.background = 'var(--surface)';
      btn.style.color = 'var(--text2)';
      btn.style.borderColor = 'var(--border2)';
    } else {
      btn.style.background = '#fdf0ec';
      btn.style.color = '#922b18';
      btn.style.borderColor = '#fecaca';
    }
  }
  renderVisa();
}

// ══════════════════════════════════════════
// FOCUS HELPERS — حفظ واستعادة موضع المؤشر
// ══════════════════════════════════════════
function _saveFocus(containerSelector) {
  const ae = document.activeElement;
  if (!ae || !ae.closest || !ae.closest(containerSelector)) return null;
  const container = document.querySelector(containerSelector);
  const trEl = ae.closest('tr');
  const tdEl = ae.closest('td');
  let selStart = null, selEnd = null;
  try { selStart = ae.selectionStart; selEnd = ae.selectionEnd; } catch(e) {}
  return {
    fieldId:   ae.id || null,
    rowIdx:    trEl && container ? Array.from(container.children).indexOf(trEl) : -1,
    dataLabel: tdEl ? (tdEl.getAttribute('data-label') || null) : null,
    selStart,
    selEnd
  };
}

function _restoreFocus(snap, container) {
  if (!snap) return;
  let el = snap.fieldId ? document.getElementById(snap.fieldId) : null;
  if (!el && snap.rowIdx >= 0 && snap.dataLabel && container) {
    const rows = container.querySelectorAll('tr');
    const row  = rows[snap.rowIdx];
    if (row) {
      const td = Array.from(row.querySelectorAll('td')).find(t => t.getAttribute('data-label') === snap.dataLabel);
      if (td) el = td.querySelector('input:not([type=checkbox]), select, textarea');
    }
  }
  if (!el) return;
  el.focus({ preventScroll: true });
  // استعادة موضع المؤشر — typeof لأن 0 يُعتبر falsy
  if (typeof snap.selStart === 'number' && typeof snap.selEnd === 'number') {
    try { el.setSelectionRange(snap.selStart, snap.selEnd); } catch(e) {}
  }
}
// ══════════════════════════════════════════

// ══════════════════════════════════════════
// ── معاد سداد الفيزا: لو الكارت معلّم "السداد في الشهر القادم" (زي بنك الإسكندرية: كشف الشهر ده بيتسدد يوم 5 الشهر الجاي)
//    يبقى المعاد دايمًا أقرب تاريخ قادم ليوم السداد ومبيتحسبش متأخر ──
function _visaNextDueMode(v) { return !!(v && v.dueNextMonth); }
function _visaDueNextDate(day, today, v) {
  let m = today.getMonth(), y = today.getFullYear();
  // كشف الشهر ده (اتسجل، أو يوم الكارت عدّى والمطلوب مكتوب) بيتسدد الشهر الجاي حتى لو يوم السداد لسه ماعداش
  const key = getCurrentMonthKey();
  const fresh = !!v && (v.stmt === key || (currentMonth === key && _stmtDay(v) > 0 && today.getDate() >= _stmtDay(v) && parseNum(v.required) > 0));
  if (fresh || day <= today.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } }
  return new Date(y, m, day);
}
// كشف الشهر اللي فات لكروت "السداد في الشهر القادم": معاده في الشهر الحالي، والشهر الجديد بيبدأ بمطلوب فاضي
function _visaCarry(today) {
  today = today || new Date();
  const cur = getCurrentMonthKey();
  const p = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const key = p.getFullYear() + '-' + String(p.getMonth() + 1).padStart(2, '0');
  // لو إنت فاتح الشهر اللي فات نفسه، كروته ظاهرة في القايمة أصلاً
  if (currentMonth === key || !state[key] || !state[cur]) return [];
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dim = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const out = [];
  (state[key].visa || []).forEach((v, i) => {
    const day = parseInt(v.dueDay), rem = _r2(parseNum(v.required) - parseNum(v.paidAmount));
    if (!_visaNextDueMode(v) || !day || v.paid || rem <= 0) return;
    const due = new Date(today.getFullYear(), today.getMonth(), Math.min(day, dim));
    const daysUntil = Math.round((due - t0) / 86400000);
    const vis = ((getData() || {}).visa || []).findIndex(x => x.name === v.name);
    out.push({ name: (v.name || 'بطاقة') + ' — كشف ' + monthLabel(key), groupKey: 'carry-' + i, type: '💳 فيزا', day: due.getDate(), amount: rem, done: false, isIncome: false,
      visaIdx: vis < 0 ? undefined : vis, cardName: v.name, carryKey: key, carryIdx: i, dueKey: 'carry-' + i, exact: true, daysUntil, overdue: daysUntil < 0,
      daysLate: Math.max(0, -daysUntil), businessDaysUntil: daysUntil < 0 ? 0 : _businessDaysBetween(t0, due), alertDays: parseInt(v.alertDays) || 3, weekdayLbl: _weekdayArOf(due) });
  });
  return out;
}
function payVisaCarry(key, i) {
  const v = state[key] && state[key].visa && state[key].visa[i]; if (!v) return;
  const rem = _r2(parseNum(v.required) - parseNum(v.paidAmount));
  if (!confirm(`تأكيد سداد ${fmt(rem)} ج.م من كشف ${monthLabel(key)} — ${v.name || 'بطاقة'}؟`)) return;
  v.paidAmount = parseNum(v.required).toFixed(2); v.payPct = 100; v.paid = true;
  autoSave(); renderVisa(); renderDueDates(); _dueRefreshOpen(); updateDueNotifBadge();
  toast('✅ اتسددت الفيزا بالكامل');
}
// ── كشف الحساب: يوم بداية دورة الكارت بتوصل رسالة المديونية، فبنسأل عنها لحد ما تتسجل (أو "مفيش مديونية") ──
function _stmtDay(v) { const f = parseInt(v.cycleFrom), t = parseInt(v.cycleTo); return f || (t ? (t % 31) + 1 : 0); }
function _stmtPending(today) {
  today = today || new Date();
  const key = getCurrentMonthKey(), m = state[key]; if (!m) return [];
  const dim = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return (m.visa || []).map((v, i) => ({ v, i, day: Math.min(_stmtDay(v), dim) }))
    .filter(x => x.day && today.getDate() >= x.day && x.v.stmt !== key && !x.v.paid && !parseNum(x.v.required));
}
function _stmtSave(i, amount, dateStr) {
  const key = getCurrentMonthKey(), v = state[key] && state[key].visa[i]; if (!v) return false;
  if (amount === null) { v.stmt = key; v.stmtNone = key; }
  else {
    const amt = parseNum(amount), mk = String(dateStr || '').slice(0, 7);
    const now = new Date(), n = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextKey = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0');
    if (!(amt > 0) || (mk !== key && mk !== nextKey)) return false;
    v.required = String(amt); v.dueDay = String(parseInt(dateStr.slice(8, 10))); v.dueNextMonth = mk === nextKey;
    v.stmt = key; delete v.stmtNone;
  }
  autoSave(); return true;
}
function openStmtModal() {
  document.getElementById('stmtModal')?.remove();
  const list = _stmtPending(); if (!list.length) return;
  const box = document.createElement('div'); box.id = 'stmtModal'; box.dir = 'rtl';
  box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:14px';
  const inp = 'width:100%;box-sizing:border-box;margin-top:4px';
  box.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:16px;padding:16px;width:min(420px,100%);max-height:85vh;overflow:auto">' +
    '<div style="font-weight:800;margin-bottom:10px">📩 كشف حساب الشهر ده</div>' +
    list.map(x => '<div data-i="' + x.i + '" style="border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:10px">' +
      '<b data-no-i18n>' + esc(x.v.name || 'بطاقة') + '</b> <small>· يوم ' + x.day + '</small>' +
      '<label style="display:block;margin-top:8px">المديونية<input class="cell-input" type="number" lang="en" inputmode="decimal" style="' + inp + '"></label>' +
      '<label style="display:block;margin-top:8px">آخر ميعاد للسداد<input class="cell-input" type="date" style="' + inp + '"></label>' +
      '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="vq-add" data-act="save">حفظ</button><button type="button" class="collapse-all-btn" data-act="none">مفيش مديونية الشهر ده</button></div></div>').join('') +
    '<button type="button" class="collapse-all-btn" data-act="later">بعدين</button></div>';
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'later') return box.remove();
    const row = b.closest('[data-i]'), f = row.querySelectorAll('input');
    const ok = b.dataset.act === 'none' ? _stmtSave(+row.dataset.i, null) : _stmtSave(+row.dataset.i, f[0].value, f[1].value);
    if (!ok) return toast('⚠️ اكتب المبلغ وتاريخ في الشهر ده أو الجاي');
    row.remove();
    renderVisa(); renderDueDates(); _dueRefreshOpen(); updateDueNotifBadge();
    if (!box.querySelector('[data-i]')) box.remove();
  });
  document.body.appendChild(box);
}
// بتفتح لوحدها مرة في اليوم (ومش قبل ما بيانات السحابة توصل)
let _stmtShownOn = '';
function _stmtAutoOpen() {
  if (!fbSet && !localStorage.getItem('localOnlyMode')) return;
  const day = new Date().toDateString();
  if (_stmtShownOn === day || !_stmtPending().length) return;
  _stmtShownOn = day; setTimeout(openStmtModal, 900);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && window._pageInitDone) _stmtAutoOpen(); });
// SORT MODE (افتراضي / الأحدث / الأقرب استحقاقًا)
// ══════════════════════════════════════════
const SORT_LABELS = { default: '🗂 ترتيبي (يدوي)', newest: '🆕 أحدث إضافة', due: '📅 الأقرب استحقاقًا', maturity: '⏳ الأقرب انتهاءً', type: '🔒 نوع البطاقة' };
function getSortMode(page) { return localStorage.getItem('sortMode_' + page) || (page === 'certs' ? 'maturity' : 'default'); }
function setSortMode(page, mode) { localStorage.setItem('sortMode_' + page, mode); }
function cycleSortMode(page) {
  const order = page === 'visa' ? ['default','newest','due','type'] : ['default','newest','due'];
  const cur = getSortMode(page);
  const next = order[(order.indexOf(cur) + 1) % order.length];
  setSortMode(page, next);
  const btn = document.getElementById(page + 'SortBtn');
  if (btn) btn.textContent = SORT_LABELS[next];
  if (page === 'visa') renderVisa();
  else if (page === 'debts') renderDebts();
}
function setCertSort(mode, btn) {
  setSortMode('certs', mode);
  if (btn) {
    const row = document.getElementById('certsSortTabs');
    if (row) row.querySelectorAll('.cert-type-btn').forEach(b => b.classList.toggle('active', b === btn));
  }
  renderCerts();
}
function _initCertsSortTabs() {
  const row = document.getElementById('certsSortTabs');
  if (!row) return;
  const mode = getSortMode('certs');
  row.querySelectorAll('.cert-type-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
}
document.addEventListener('DOMContentLoaded', _initCertsSortTabs);
function _initSortBtn(page) {
  const btn = document.getElementById(page + 'SortBtn');
  if (!btn) return;
  if (btn.tagName === 'SELECT') { const m = getSortMode(page); btn.value = [...btn.options].some(o => o.value === m) ? m : 'default'; }
  else btn.textContent = SORT_LABELS[getSortMode(page)];
}
function setVisaSort(mode) { setSortMode('visa', mode); renderVisa(); }
document.addEventListener('DOMContentLoaded', () => { ['visa','debts'].forEach(_initSortBtn); });
// بيرجع مصفوفة انديكسات مرتبة حسب الوضع المطلوب، من غير ما يغيّر ترتيب المصفوفة الأصلية
// ══════════════════════════════════════════
// ✋ سحب وإفلات لترتيب الكروت (فيزا + محافظ) — موبايل (لمس) + PC (ماوس)
// ══════════════════════════════════════════
function _enableCardDrag(gridRef, onDrop, opts) {
  opts = opts || {};
  const grid = typeof gridRef === 'string' ? document.getElementById(gridRef) : gridRef;
  if (!grid || grid.__dragBound) return;
  grid.__dragBound = true;
  const handleSel = opts.handleSel === null ? null : (opts.handleSel || '.drag-handle');
  const isItem = (c) => c && c.dataset && c.dataset.dragIdx !== undefined;
  const items = () => [...grid.children].filter(isItem);
  const EASE = 'transform .26s cubic-bezier(.2,.8,.2,1)';

  // FLIP: بيسجّل أماكن الكروت، ينفّذ التغيير، وبعدين يحرّك كل كارت من مكانه القديم لمكانه الجديد بنعومة
  const flip = (skip, mutate) => {
    const list = items();
    const first = new Map(list.map(el => [el, el.getBoundingClientRect()]));
    mutate();
    list.forEach(el => {
      if (el === skip) return;
      el.style.transition = 'none'; el.style.transform = '';
      const b = el.getBoundingClientRect(), a = first.get(el);
      const dx = a.left - b.left, dy = a.top - b.top;
      if (!dx && !dy) return;
      el.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
      void el.offsetWidth;
      el.style.transition = EASE; el.style.transform = '';
      const clean = () => { el.style.transition = ''; el.removeEventListener('transitionend', clean); };
      el.addEventListener('transitionend', clean);
      setTimeout(clean, 320);
    });
  };

  const begin = (card, ev) => {
    const pid = ev.pointerId;
    const noScroll = (e) => e.preventDefault();
    if (ev.pointerType === 'touch') document.addEventListener('touchmove', noScroll, { passive: false });

    const r0 = card.getBoundingClientRect();
    const grabX = ev.clientX - r0.left, grabY = ev.clientY - r0.top;
    let curDx = 0, curDy = 0, lastX = ev.clientX, lastY = ev.clientY, raf = 0, lockUntil = 0, done = false;
    const scroller = (() => {
      for (let n = grid.parentElement; n && n !== document.body; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n;
      }
      return null;
    })();

    grid.classList.add(opts.modeClass || 'drag-mode');
    card.classList.add('dragging');
    document.body.classList.add('no-select-drag');
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(12); } catch (e) {}

    // الكارت اللي بيتسحب بيمشي ورا الصباع/الماوس مباشرة (من غير أي transition)
    const place = () => {
      const r = card.getBoundingClientRect();
      const natL = r.left - curDx, natT = r.top - curDy;
      curDx = lastX - grabX - natL; curDy = lastY - grabY - natT;
      card.style.transform = 'translate3d(' + curDx + 'px,' + curDy + 'px,0) scale(1.02)';
    };
    const swapCheck = () => {
      if (performance.now() < lockUntil) return;
      for (const o of items()) {
        if (o === card) continue;
        const r = o.getBoundingClientRect();
        const px = Math.min(18, r.width * 0.18), py = Math.min(18, r.height * 0.22);   // منطقة وسط الكارت بس → بلا ارتعاش
        if (lastX >= r.left + px && lastX <= r.right - px && lastY >= r.top + py && lastY <= r.bottom - py) {
          const after = card.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING;
          flip(card, () => grid.insertBefore(card, after ? o.nextSibling : o));
          lockUntil = performance.now() + 160;
          break;
        }
      }
    };
    const tick = () => {
      raf = 0;
      if (done) return;
      const vh = window.innerHeight, edge = 70;
      let dy = 0;
      if (lastY < edge + 60) dy = -Math.ceil((edge + 60 - lastY) / 6);
      else if (lastY > vh - edge - 60) dy = Math.ceil((lastY - (vh - edge - 60)) / 6);
      if (dy) { const sc = scroller || window; if (sc.scrollBy) sc.scrollBy(0, dy); }
      place(); swapCheck(); place();
      if (dy) raf = requestAnimationFrame(tick);
    };
    const move = (e) => {
      if (e.pointerId !== pid) return;
      lastX = e.clientX; lastY = e.clientY;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const end = (e) => {
      if (e && e.pointerId !== pid) return;
      if (done) return; done = true;
      document.removeEventListener('touchmove', noScroll);
      const sup = (c) => { c.stopPropagation(); c.preventDefault(); };
      document.addEventListener('click', sup, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', sup, true), 120);
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', end, true);
      document.removeEventListener('pointercancel', end, true);
      if (raf) cancelAnimationFrame(raf);
      // إفلات ناعم: الكارت بيسلّك لمكانه الجديد بدل ما يقفز
      const a = card.getBoundingClientRect();
      card.style.transition = 'none'; card.style.transform = '';
      const b = card.getBoundingClientRect();
      card.classList.remove('dragging'); card.classList.add('drag-settle');
      card.style.transform = 'translate3d(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px,0) scale(1.02)';
      void card.offsetWidth;
      card.style.transition = EASE + ', box-shadow .26s ease';
      card.style.transform = '';
      grid.__settling = true;
      let fin = false;
      const finish = () => {
        if (fin) return; fin = true;
        card.style.transition = ''; card.classList.remove('drag-settle');
        grid.classList.remove(opts.modeClass || 'drag-mode');
        document.body.classList.remove('no-select-drag');
        grid.__settling = false;
        const order = items().map(c => parseInt(c.dataset.dragIdx));
        onDrop(order);
      };
      card.addEventListener('transitionend', finish, { once: true });
      setTimeout(finish, 330);
    };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', end, true);
    document.addEventListener('pointercancel', end, true);
    place();
  };

  grid.addEventListener('pointerdown', (ev) => {
    if (grid.__settling) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    const handle = handleSel && ev.target.closest && ev.target.closest(handleSel);
    if (handle) {
      const card = handle.closest('[data-drag-idx]');
      if (!card || card.parentElement !== grid) return;
      ev.preventDefault(); ev.stopPropagation();
      begin(card, ev); return;
    }
    if (!opts.gesture) return;
    const zone = ev.target.closest && ev.target.closest(opts.gesture);
    if (!zone || ev.target.closest('input,select,textarea,button,a,label,summary')) return;
    const card = zone.closest('[data-drag-idx]');
    if (!card || card.parentElement !== grid) return;
    const idx = card.dataset.dragIdx, pid = ev.pointerId, touch = ev.pointerType === 'touch';
    const sx = ev.clientX, sy = ev.clientY;
    let last = ev, timer = 0;
    const armed = !touch && grid.__lu && grid.__lu.idx === idx && (performance.now() - grid.__lu.t) < 500;
    const clear = () => {
      clearTimeout(timer);
      document.removeEventListener('pointermove', mv, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', cc, true);
    };
    const go = () => {
      clear();
      const live = grid.querySelector('[data-drag-idx="' + idx + '"]') || card;
      begin(live, last);
    };
    // ضغطة تانية بعد كليك (ماوس) أو ضغطة مطوّلة (لمس) → يبدأ السحب
    function mv(e) {
      if (e.pointerId !== pid) return;
      last = e;
      const far = Math.hypot(e.clientX - sx, e.clientY - sy);
      if (armed && far > 4) go(); else if (!armed && far > 8) clear();
    }
    function up(e) {
      if (e.pointerId !== pid) return;
      clear();
      if (!touch && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) grid.__lu = { idx, t: performance.now() };
    }
    function cc() { clear(); }
    document.addEventListener('pointermove', mv, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', cc, true);
    if (armed) { ev.preventDefault(); grid.__lu = null; timer = setTimeout(go, 160); }
    else if (touch) timer = setTimeout(go, 380);
  });
}
// بيطبّق الترتيب المعروض على المصفوفة الأصلية (الكروت المخفية بالفلتر/البحث بتفضل في أماكنها) ويرجّع خريطة قديم→جديد
function _applyDisplayedOrder(arr, displayed) {
  const slots = displayed.slice().sort((a, b) => a - b);
  const copy = arr.slice(), map = {};
  displayed.forEach((oldIdx, k) => { arr[slots[k]] = copy[oldIdx]; map[oldIdx] = slots[k]; });
  return map;
}
function _remapSet(set, map) { const old = [...set]; set.clear(); old.forEach(i => set.add(map[i] !== undefined ? map[i] : i)); }

function onVisaReorder(displayed) {
  const d = getData(); if (!d || !d.visa) return;
  const before = displayed.slice().sort((a, b) => a - b).join() === displayed.join();
  const map = _applyDisplayedOrder(d.visa, displayed);
  _remapSet(selectedVisaCards, map); _remapSet(visaOpenSet, map); _remapSet(visaEntriesOpenSet, map);
  // نفس الترتيب على باقي الشهور (بالاسم) عشان الترتيب يفضل ثابت وانت بتنتقل بين الشهور
  const rank = new Map(); d.visa.forEach((v, i) => { if (v && v.name && !rank.has(v.name)) rank.set(v.name, i); });
  Object.keys(state).forEach(k => {
    if (k === currentMonth || !/^\d{4}-\d{2}$/.test(k) || !state[k] || !Array.isArray(state[k].visa)) return;
    const arr = state[k].visa.map((v, i) => ({ v, i }));
    arr.sort((a, b) => ((rank.has(a.v && a.v.name) ? rank.get(a.v.name) : 1e6) - (rank.has(b.v && b.v.name) ? rank.get(b.v.name) : 1e6)) || (a.i - b.i));
    state[k].visa = arr.map(x => x.v);
  });
  if (getSortMode('visa') !== 'default') { setSortMode('visa', 'default'); _initSortBtn('visa'); }
  autoSave(); renderVisa(); updateVisaSelectBar();
  toast('↕️ تم حفظ ترتيب الفيزا');
}
function onWalletsReorder(displayed) {
  const map = _applyDisplayedOrder(globalWallets, displayed);
  _remapSet(selectedWallets, map); _remapSet(walletOpenSet, map); _remapSet(walletAddOpenSet, map); _remapSet(walletLogOpenSet, map);
  saveWallets(); renderWallets(); updateWalletsRemainingBar();
  toast('↕️ تم حفظ ترتيب المحافظ');
}


// ترتيب بالسحب لباقي التبويبات (شهادات / صناديق / مديونيات / عروض): نفس الترتيب بيتطبّق على باقي الشهور بالاسم
function _reorderPerMonth(prop, displayed, keyFn) {
  const d = getData(); if (!d || !Array.isArray(d[prop])) return null;
  const map = _applyDisplayedOrder(d[prop], displayed);
  const rank = new Map(); d[prop].forEach((x, i) => { const k = keyFn(x); if (k && !rank.has(k)) rank.set(k, i); });
  Object.keys(state).forEach(k => {
    if (k === currentMonth || !/^\d{4}-\d{2}$/.test(k) || !state[k] || state[k].closed || !Array.isArray(state[k][prop])) return;   // الشهور المقفولة ما بتتلمسش
    const arr = state[k][prop].map((x, i) => ({ x, i }));
    arr.sort((a, b) => ((rank.has(keyFn(a.x)) ? rank.get(keyFn(a.x)) : 1e6) - (rank.has(keyFn(b.x)) ? rank.get(keyFn(b.x)) : 1e6)) || (a.i - b.i));
    state[k][prop] = arr.map(o => o.x);
  });
  return map;
}
function _dragKey(x) { return x ? ((x.name || x.bank || '') + '|' + (x.num || '')) : ''; }
function _resetSortDefault(page) { if (getSortMode(page) !== 'default') { setSortMode(page, 'default'); if (typeof _initSortBtn === 'function') _initSortBtn(page); if (page === 'certs' && typeof _initCertsSortTabs === 'function') _initCertsSortTabs(); } }
function onCertsReorder(displayed) {
  const map = _reorderPerMonth('certs', displayed, _dragKey); if (!map) return;
  _remapSet(certOpenSet, map); _resetSortDefault('certs');
  autoSave(); renderCerts(); toast('↕️ تم حفظ ترتيب الشهادات');
}
function onFundsReorder(displayed) {
  const map = _reorderPerMonth('funds', displayed, _dragKey); if (!map) return;
  _remapSet(fundOpenSet, map);
  autoSave(); renderFunds(); toast('↕️ تم حفظ ترتيب الصناديق');
}
function onDebtsReorder(displayed) {
  const map = _reorderPerMonth('debts', displayed, _dragKey); if (!map) return;
  _remapSet(debtOpenSet, map); _remapSet(selectedDebtCards, map); _resetSortDefault('debts');
  autoSave(); renderDebts(); toast('↕️ تم حفظ ترتيب المديونيات');
}
function onOffersReorder(displayed) {
  const map = _reorderPerMonth('offers', displayed, _dragKey); if (!map) return;
  _remapSet(offerOpenSet, map);
  autoSave(); renderOffers(); toast('↕️ تم حفظ ترتيب العروض');
}
function _initAllCardDrag() {
  _enableCardDrag('visaGrid', onVisaReorder, { handleSel: null, gesture: '.cc-head' }); _enableCardDrag('walletsGrid', onWalletsReorder, { handleSel: null, gesture: '.wc-head' });
  const g = { gesture: '.cc-head' };
  _enableCardDrag('certsGrid', onCertsReorder, g); _enableCardDrag('fundsGrid', onFundsReorder, g);
  _enableCardDrag('debtsGrid', onDebtsReorder, g); _enableCardDrag('offersGrid', onOffersReorder, g);
}
document.addEventListener('DOMContentLoaded', _initAllCardDrag);
if (document.readyState !== 'loading') _initAllCardDrag();


function getSortedIndices(arr, mode, dayKey) {
  const idxs = arr.map((_, i) => i);
  if (mode === 'newest') { idxs.reverse(); return idxs; }
  if (mode === 'maturity') {
    const dist = (item) => {
      if (!item.endDate) return Infinity;
      const diff = new Date(item.endDate) - new Date();
      return diff >= 0 ? diff : Infinity; // خلصت بالفعل → آخر الترتيب
    };
    idxs.sort((a, b) => dist(arr[a]) - dist(arr[b]));
    return idxs;
  }
  if (mode === 'type') {
    idxs.sort((a, b) => (arr[b].secured ? 1 : 0) - (arr[a].secured ? 1 : 0));
    return idxs;
  }
  // ترتيبات الفيزا: نسبة/قيمة النقاط، المديونية (المطلوب)، المتبقي، الحد، الاسم — الأعلى أو الأقل أولًا (والتعادل بالترتيب الأصلي)
  const _vk = {
    pct: v => parseNum(v.pointsPct),
    pts: v => parseNum(v.required) * parseNum(v.pointsPct) / 100,
    debt: v => parseNum(v.required),
    rem: v => Math.max(0, parseNum(v.required) - parseNum(v.paidAmount)),
    limit: v => parseNum(v.limit)
  };
  const _mm = /^(pct|pts|debt|rem|limit)(Desc|Asc)$/.exec(mode || '');
  if (_mm) {
    const f = _vk[_mm[1]], sgn = _mm[2] === 'Desc' ? -1 : 1;
    idxs.sort((a, b) => (f(arr[a]) - f(arr[b])) * sgn || (a - b));
    return idxs;
  }
  if (mode === 'name') {
    idxs.sort((a, b) => String(arr[a].name || '').localeCompare(String(arr[b].name || ''), 'ar') || (a - b));
    return idxs;
  }
  if (mode === 'due' && dayKey) {
    const today = new Date().getDate();
    const dist = (day) => {
      if (!day) return 999;
      const diff = day - today;
      return diff >= 0 ? diff : diff + 31; // أقرب يوم استحقاق قادم في الشهر
    };
    idxs.sort((a, b) => dist(parseInt(arr[a][dayKey])) - dist(parseInt(arr[b][dayKey])));
    return idxs;
  }
  return idxs; // default
}

const VISA_ENTRY_CATS = ['مشتريات','سداد نقدي','مبيعات','أخرى'];
function _todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function _nowStamp() {
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const time = `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  return { date, time };
}
function _fmtEntryStamp(e) {
  if (!e || !e.date) return '';
  const parts = e.date.split('-');
  if (parts.length !== 3) return e.date + (e.time ? ' · ' + e.time : '');
  const names = ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
  const dObj = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
  const wd = names[dObj.getDay()];
  const disp = `${parts[2]}/${parts[1]}/${parts[0]}`;
  return e.time ? `${wd} · ${disp} · ${e.time}` : `${wd} · ${disp}`;
}
function _visaMoreToggle(i, open) { if (open) visaMoreOpenSet.add(i); else visaMoreOpenSet.delete(i); }
function renderVisa() {
  const d = getData();
  const search = (document.getElementById('visaSearch')?.value || '').toLowerCase();
  document.getElementById('visaCount').textContent = d.visa.length + ' بطاقة';
  const notesEl = document.getElementById('visaNotes');
  if (notesEl) notesEl.value = d.visaNotes || '';

  const colors = ['var(--accent)','var(--accent2)','#b08040','#b85c3a','#7c3aed','#0891b2','#0284c7','#15803d','#8b6020','#9333ea','#0f766e','#be123c'];
  const grid = document.getElementById('visaGrid');

  const focusSnap = _saveFocus('#visaGrid');

  // لحساب العدّاد التنازلي على يوم السداد
  const _todayD = new Date();
  const _todayDayNum = _todayD.getDate();
  const _daysInMonthNum = new Date(_todayD.getFullYear(), _todayD.getMonth()+1, 0).getDate();

  grid.innerHTML = '';
  let totalReq = 0, totalPaid = 0, shown = 0;

  getSortedIndices(d.visa, getSortMode('visa'), 'dueDay').forEach((origIdx) => {
    const row = d.visa[origIdx];
    if (search && !(row.name || '').toLowerCase().includes(search)) return;
    const req = parseNum(row.required);
    const paid = parseNum(row.paidAmount);
    const rem = _r2(req - paid);
    // فلتر "عليها فلوس": إظهار بس اللي عليها متبقي فعلاً
    if (visaFilterActive) {
      const fullyPaid = row.paid || (paid >= req && req > 0);
      const noDebt = req === 0 && paid === 0; // بطاقة فارغة
      if (fullyPaid || noDebt) return;
    }
    if (visaTypeFilter === 'secured' && !row.secured) return;
    if (visaTypeFilter === 'unsecured' && row.secured) return;
    shown++;
    totalReq += req; totalPaid += paid;
    const color = colors[origIdx % colors.length];
    const isOpen = visaOpenSet.has(origIdx);

    let statusBadge = '';
    if (row.paid || (paid >= req && req > 0)) statusBadge = '<span class="st-badge" style="--st:#10b981">✓ مكتمل</span>';
    else if (paid > 0) statusBadge = '<span class="st-badge" style="--st:#f59e0b">◑ جزئي</span>';
    else statusBadge = '<span class="st-badge" style="--st:#ef4444">⏳ معلق</span>';

    // ── عدّاد يوم السداد: كام يوم متبقي، وهل اتأخرنا عليه ──
    const isFullyPaid = row.paid || (paid >= req && req > 0);
    let dueBadgeHtml = '';
    const dueDayNum = parseInt(row.dueDay);
    if (dueDayNum) {
      let daysUntilDue = dueDayNum - _todayDayNum;
      let isOverdue = !isFullyPaid && dueDayNum < _todayDayNum;
      if (daysUntilDue < 0) daysUntilDue += _daysInMonthNum;
      if (_visaNextDueMode(row)) {
        const _nd = _visaDueNextDate(dueDayNum, _todayD, row);
        daysUntilDue = Math.round((_nd - new Date(_todayD.getFullYear(), _todayD.getMonth(), _todayD.getDate())) / 86400000);
        isOverdue = false;
      }
      let dueTxt, dueBg, dueColor;
      if (isFullyPaid) { dueTxt = `يوم ${dueDayNum}`; dueBg='transparent'; dueColor='var(--muted)'; }
      else if (isOverdue) { dueTxt = `⚠️ متأخر عن يوم ${dueDayNum}`; dueBg='#fdf0ec'; dueColor='#922b18'; }
      else if (daysUntilDue === 0) { dueTxt = `🔴 يوم السداد النهاردة!`; dueBg='#fdf0ec'; dueColor='#922b18'; }
      else if (daysUntilDue <= 3) { dueTxt = `متبقي ${daysUntilDue} ${daysUntilDue===1?'يوم':'أيام'} على يوم ${dueDayNum}`; dueBg='#fdf5e6'; dueColor='#8b6020'; }
      else { dueTxt = `متبقي ${daysUntilDue} يوم على يوم ${dueDayNum}${_visaNextDueMode(row)?' (الشهر القادم)':''}`; dueBg='transparent'; dueColor='var(--muted)'; }
      dueBadgeHtml = ` · <span style="display:inline-block;white-space:nowrap;${dueBg!=='transparent'?`background:${dueBg};padding:1px 7px;border-radius:6px;`:''}color:${dueColor};font-weight:700">${dueTxt}</span>`;
    }

    const _carry = _visaCarry(_todayD).find(c => c.cardName === row.name);
    if (_carry) dueBadgeHtml += ` · <span style="display:inline-block;background:#fdf0ec;color:#922b18;padding:1px 7px;border-radius:6px;font-weight:700">كشف ${monthLabel(_carry.carryKey)}: ${fmt(_carry.amount)} يوم ${_carry.day}</span>`;

    if (currentMonth === getCurrentMonthKey()) {
      if (_stmtPending(_todayD).some(x => x.i === origIdx)) dueBadgeHtml += ` · <button type="button" class="ur-mini pay" onclick="event.stopPropagation();openStmtModal()">📩 اكتب المديونية</button>`;
      else if (row.stmtNone === currentMonth && !req) dueBadgeHtml += ` · <b style="color:var(--accent2)">مفيش مديونية الشهر ده</b>`;
    }

    const limit = parseNum(row.limit);
    // ── دورة الكارت (من يوم X إلى يوم Y): هل إحنا جواها وباقي كام يوم ──
    let cycleBadgeHtml = '';
    const _cf = parseInt(row.cycleFrom), _ct = parseInt(row.cycleTo);
    if (_cf && _ct) {
      const inCycle = _cf <= _ct ? (_todayDayNum >= _cf && _todayDayNum <= _ct) : (_todayDayNum >= _cf || _todayDayNum <= _ct);
      let txt = '🔄 دورة ' + _cf + '←' + _ct;
      if (inCycle) { const left = _ct >= _todayDayNum ? _ct - _todayDayNum : _ct - _todayDayNum + _daysInMonthNum; txt += left === 0 ? ' · بتخلص النهاردة' : ' · باقي ' + left + ' يوم'; }
      else txt += ' · خارج الدورة';
      cycleBadgeHtml = ` · <span style="display:inline-block;white-space:nowrap;color:${inCycle?'var(--accent2)':'var(--muted)'};font-weight:700">${txt}</span>`;
    }

    const hasImgs = row.imgFront || row.imgBack;

    const div = document.createElement('div');
    div.className = 'item-card cc-card' + (isOpen ? ' cc-open' : '');
 div.id = 'visa-card-' + origIdx;
    div.dataset.dragIdx = origIdx;
    finStyle(div, isFullyPaid ? 'paid' : (paid > 0 ? 'partial' : (req > 0 ? 'due' : 'mute')));
    div.onclick = (ev) => toggleVisaCard(origIdx, ev);
    div.innerHTML = `
      <div class="cc-head">
        <input type="checkbox" id="visa-sel-head-${origIdx}" ${selectedVisaCards.has(origIdx)?'checked':''} onclick="event.stopPropagation()" onchange="toggleVisaCardSelect(${origIdx})" style="width:18px;height:18px;accent-color:var(--danger);cursor:pointer;flex-shrink:0;margin-left:8px;margin-top:2px" title="تحديد للمقارنة">
        ${_bankBadge(row.name)}<div class="cc-head-main">
          <div class="cc-title">${esc(row.name) || 'بطاقة بدون اسم'}</div>
          <div class="cc-sub">${statusBadge}${row.secured ? ' · <span style="color:var(--accent2);font-weight:700">🔒 مضمونة</span>' : ' · <span style="color:var(--accent3);font-weight:700">🔓 غير مضمونة</span>'}${dueBadgeHtml}${cycleBadgeHtml}</div>
          <div class="cc-stats">
            <span class="cc-stat">المطلوب: <b>${fmt(req)}</b></span>
            <span class="cc-stat">المتبقي: <b style="color:${rem>0?'var(--danger)':'var(--accent2)'}">${fmt(rem)}</b></span>
            ${parseNum(row.pointsPct) !== 0 ? `<span class="cc-stat" style="background:rgba(124,58,237,0.08);padding:2px 7px;border-radius:6px">🎁 ${parseNum(row.pointsPct)}%: <b style="color:${parseNum(row.pointsPct)<0?'var(--danger)':'#7c3aed'}">${req * parseNum(row.pointsPct) / 100 < 0 ? '-' : '='}${fmt(Math.abs(req * parseNum(row.pointsPct) / 100))} ج${req * parseNum(row.pointsPct) / 100 >= 0 ? ' نقدًا' : ''}</b></span> <span class="cc-stat" style="color:${row.pointsRedeemed?'var(--accent2)':'var(--muted)'};font-weight:700">${row.pointsRedeemed?'✅ استفدت':'⏳ لسه'}</span>` : ''}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0">
          <span class="drag-handle" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()">⠿</span>
          <button type="button" onclick="event.stopPropagation();openImgView(${origIdx})" title="صور البطاقة" aria-label="صور البطاقة" style="background:none;border:none;padding:4px;cursor:pointer;font-size:1rem;color:${hasImgs?'var(--accent3)':'var(--muted)'}">📷</button>
          <button class="btn-danger-sm" onclick="event.stopPropagation();deleteVisa(${origIdx})">🗑</button>
          <span class="cc-chevron">▼</span>
        </div>
      </div>
      <div class="visa-quick-pay" onclick="event.stopPropagation()">
        <div class="vq-line">
          <input id="vqamt-${origIdx}" class="cell-input" type="number" lang="en" inputmode="decimal" placeholder="💵 سداد جديد — المبلغ" onkeydown="if(event.key==='Enter'){addVisaEntry(${origIdx},true)}">
          <button type="button" class="vq-add" onclick="addVisaEntry(${origIdx},true)">+ سداد</button>
        </div>
        <div class="vq-line vq-line2">
          <input id="vqname-${origIdx}" class="cell-input" placeholder="البيان (اختياري)" onkeydown="if(event.key==='Enter'){addVisaEntry(${origIdx},true)}">
          ${rem > 0 ? `<button type="button" class="vq-rest" onclick="var a=document.getElementById('vqamt-${origIdx}');a.value='${rem}';a.focus()">الباقي ${fmt(rem)}</button>` : ''}
        </div>
      </div>
      <div class="cc-body">
        <div class="cc-body-inner" onclick="event.stopPropagation()">
          <div class="cc-row">
            <input class="cell-input wide" value="${esc(row.name)}" placeholder="اسم البطاقة" onchange="updateVisa(${origIdx},'name',this.value)" style="flex:1;font-weight:800">
            <button onclick="openImgModal(${origIdx})" style="flex-shrink:0;width:34px;height:34px;border-radius:8px;border:1px solid ${hasImgs?'var(--accent3)':'var(--border2)'};background:${hasImgs?'rgba(217,119,6,0.1)':'var(--surface)'};color:${hasImgs?'var(--accent3)':'var(--muted)'};font-size:1rem;cursor:pointer" title="صور البطاقة">📷</button>
          </div>
          <div class="vc-grid">
            <label class="vc-f"><span>المطلوب ج.م</span><input class="cell-input" type="number" lang="en" value="${row.required||''}" placeholder="0" inputmode="decimal" onchange="updateVisa(${origIdx},'required',this.value)" style="font-weight:700"></label>
            <label class="vc-f"><span>الحد الأقصى (Limit)</span><input class="cell-input" type="number" lang="en" value="${row.limit||''}" placeholder="مثال: 200000" inputmode="decimal" onchange="updateVisa(${origIdx},'limit',this.value)" style="font-weight:700"></label>
            <label class="vc-f"><span>📅 يوم السداد</span><input class="cell-input" type="number" lang="en" min="1" max="31" value="${row.dueDay||''}" placeholder="يوم" onchange="updateVisa(${origIdx},'dueDay',this.value)"></label>
            <label class="vc-f"><span>🎁 نسبة النقاط %</span><input class="cell-input" type="number" lang="en" step="0.01" value="${row.pointsPct||''}" placeholder="مثال: 0.86" inputmode="decimal" onchange="updateVisa(${origIdx},'pointsPct',this.value)" style="font-weight:700"></label>
            <label class="vc-f"><span>🔄 دورة الكارت: من يوم</span><input class="cell-input" type="number" lang="en" min="1" max="31" value="${row.cycleFrom||''}" placeholder="مثال: 11" onchange="updateVisa(${origIdx},'cycleFrom',this.value)"></label>
            <label class="vc-f"><span>🔄 إلى يوم</span><input class="cell-input" type="number" lang="en" min="1" max="31" value="${row.cycleTo||''}" placeholder="مثال: 27" onchange="updateVisa(${origIdx},'cycleTo',this.value)"></label>
          </div>
          <details class="vc-more" ${visaMoreOpenSet.has(origIdx)?'open':''} ontoggle="_visaMoreToggle(${origIdx},this.open)">
            <summary>⚙️ إعدادات إضافية (تنبيه، تجديد، نوع البطاقة…)</summary>
          <div class="cc-row"><span class="cc-row-label">📆 السداد في الشهر القادم</span><input type="checkbox" ${row.dueNextMonth?'checked':''} onchange="updateVisa(${origIdx},'dueNextMonth',this.checked)" style="width:20px;height:20px"></div>
          <div class="cc-row"><span class="cc-row-label">🔔 التنبيه قبل السداد بـ</span>
            <select class="cell-input" onchange="updateVisa(${origIdx},'alertDays',parseInt(this.value))" style="max-width:130px">
              <option value="1" ${(parseInt(row.alertDays)||3)===1?'selected':''}>يوم عمل واحد</option>
              <option value="2" ${(parseInt(row.alertDays)||3)===2?'selected':''}>يومين عمل</option>
              <option value="3" ${(parseInt(row.alertDays)||3)===3?'selected':''}>3 أيام عمل</option>
            </select>
          </div>
          <div class="cc-row" style="background:rgba(139,96,32,0.06);border-radius:8px;padding:7px 10px">
            <span class="cc-row-label">🪪 تاريخ انتهاء البطاقة</span>
            <input class="cell-input" type="date" value="${row.expiryDate||''}" onchange="updateVisa(${origIdx},'expiryDate',this.value)" style="max-width:150px">
          </div>
          ${row.expiryDate ? `<div class="cc-row"><span class="cc-row-label">💰 مصاريف التجديد السنوية</span><input class="cell-input" type="number" lang="en" value="${row.renewFee||''}" placeholder="مثال: 5000" inputmode="decimal" onchange="updateVisa(${origIdx},'renewFee',this.value)" style="max-width:110px;font-weight:700"></div>` : ''}
          ${parseNum(row.pointsPct) !== 0 ? `<div class="cc-row"><span class="cc-row-label">استفدت من النقاط؟</span><label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" ${row.pointsRedeemed?'checked':''} onchange="updateVisa(${origIdx},'pointsRedeemed',this.checked)" style="width:18px;height:18px;accent-color:var(--accent2);cursor:pointer"><span style="font-size:0.8rem;font-weight:700;color:${row.pointsRedeemed?'var(--accent2)':'var(--muted)'}">${row.pointsRedeemed?'✅ اتحصلت':'⏳ لسه'}</span></label></div>` : ''}
          <div class="cc-row"><span class="cc-row-label">نوع البطاقة</span>
            <select class="cell-input" onchange="updateVisa(${origIdx},'secured',this.value==='1')" style="max-width:150px;font-weight:700">
              <option value="0" ${!row.secured?'selected':''}>🔓 غير مضمونة (Unsecured)</option>
              <option value="1" ${row.secured?'selected':''}>🔒 مضمونة (Secured)</option>
            </select>
          </div>
          </details>
          <div class="visa-pay-section2">
            <div class="visa-pay-head2">
              <span class="visa-pay-title">💵 حركات السداد: <b>${fmt(paid)}</b> ج.م</span>
              ${(row.entries||[]).length > 0 ? `<button type="button" class="visa-entries-toggle" id="ventries-btn-${origIdx}" onclick="event.stopPropagation();toggleVisaEntries(${origIdx})">${visaEntriesOpenSet.has(origIdx) ? 'إخفاء' : `عرض (${row.entries.length})`}</button>` : ''}
            </div>
            <div class="visa-entry-add-row">
              <input id="vename-${origIdx}" class="cell-input" placeholder="البيان (اختياري)" onkeydown="if(event.key==='Enter'){document.getElementById('veamt-'+String(${origIdx})).focus();}">
              <input id="veamt-${origIdx}" class="cell-input" type="number" lang="en" placeholder="المبلغ" inputmode="decimal" onkeydown="if(event.key==='Enter'){addVisaEntry(${origIdx});}">
              <button type="button" class="visa-entry-add-btn" onclick="addVisaEntry(${origIdx})">+ إضافة</button>
            </div>
            <div id="ventries-${origIdx}" class="visa-entries-list" style="display:${visaEntriesOpenSet.has(origIdx) ? 'block' : 'none'}">
              ${(row.entries||[]).length ? (row.entries||[]).map((e,ei) => `
                <div style="display:flex;flex-direction:column;gap:2px;padding:6px 0;border-bottom:1px solid var(--border);background:transparent">
                  <div style="display:flex;align-items:center;gap:4px">
                    <input class="cell-input" value="${esc(e.name && e.name!=='بدون بيان' ? e.name : '')}" placeholder="البيان" onchange="editVisaEntry(${origIdx},${ei},'name',this.value)" style="flex:1;min-width:0;font-size:0.8rem;padding:5px 7px;height:30px;border:1.5px solid var(--border2);background:var(--bg)">
                    <input class="cell-input" type="number" lang="en" value="${e.amt}" onchange="editVisaEntry(${origIdx},${ei},'amt',this.value)" style="width:85px;flex-shrink:0;font-size:0.8rem;padding:5px 7px;height:30px;font-weight:700;border:1.5px solid var(--border2);background:var(--bg);color:var(--text)">
                    <button onclick="delVisaEntry(${origIdx},${ei})" style="flex-shrink:0;width:26px;height:30px;background:color-mix(in srgb,var(--danger) 10%,var(--surface));border:1px solid color-mix(in srgb,var(--danger) 30%,var(--border));border-radius:6px;cursor:pointer;color:var(--danger);font-size:1rem;display:flex;align-items:center;justify-content:center;padding:0;font-weight:700">×</button>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;padding:0 2px">
                    <span style="font-size:0.68rem;color:var(--muted)">🕐 ${_fmtEntryStamp(e)}</span>
                    <select class="cell-input" onchange="editVisaEntry(${origIdx},${ei},'category',this.value)" style="margin-right:auto;width:100px;font-size:0.7rem;padding:2px 5px;height:24px;border:1px solid var(--border2);background:var(--bg)">
                      ${VISA_ENTRY_CATS.map(c => `<option value="${c}" ${((e.category||VISA_ENTRY_CATS[0])===c)?'selected':''}>${c}</option>`).join('')}
                    </select>
                  </div>
                </div>`).join('') : '<div style="text-align:center;padding:8px;color:var(--muted);font-size:0.78rem">لا توجد حركات</div>'}
            </div>
          </div>
          <div class="visa-card-actions">
            ${row.paid ? `<button type="button" class="visa-act-btn visa-act-undo" onclick="updateVisa(${origIdx},'paid',false)">↩ إلغاء التحديد كمسدد</button>` : `<button type="button" class="visa-act-btn visa-act-paid" onclick="markVisaPaid(${origIdx})">✅ تحديد كمسدد</button>`}
            <button type="button" class="visa-act-btn visa-act-reset" onclick="resetVisaRow(${origIdx})" title="تصفير المطلوب والمسدد">🔄 تصفير</button>
          </div>
        </div>
      </div>
    `;
    grid.appendChild(div);
  });

  if (!d.visa.length) {
    grid.innerHTML = '<div class="empty">لا توجد بطاقات. اضغط + لإضافة بطاقة جديدة</div>';
  } else if (!shown) {
    grid.innerHTML = '<div class="empty">لا توجد بطاقات مطابقة.</div>';
  }

  document.getElementById('vTotal-required').textContent = fmt(totalReq);
  document.getElementById('vTotal-paid').textContent = fmt(totalPaid);
  const remTotal = totalReq - totalPaid;
  document.getElementById('vTotal-remaining').innerHTML = `<span style="color:${remTotal>0?'var(--danger)':'var(--accent2)'};font-weight:700">${fmt(remTotal)}</span>`;
  updateSummary();

  _restoreFocus(focusSnap, grid);
}

function payPct(i, pct) {
  const d = getData();
  const req = parseNum(d.visa[i].required);
  d.visa[i].paidAmount = (req * pct / 100).toFixed(2);
  d.visa[i].payPct = pct;
  if (pct === 100) d.visa[i].paid = true;
  autoSave(); renderVisa();
  toast(`✅ تم تعيين ${pct}% كمسدد`);
}

function updateVisa(i, field, val) {
  const d = getData();
  d.visa[i][field] = val;
  // Auto-update paid status when required or paidAmount changes
  if (field === 'required' || field === 'paidAmount') {
    const req = parseNum(d.visa[i].required);
    const paid = parseNum(d.visa[i].paidAmount);
    if (req > 0 && paid >= req) d.visa[i].paid = true;
    else if (paid === 0 && field === 'paidAmount') d.visa[i].paid = false;
  }
  autoSave(); renderVisa();
}

const visaEntriesOpenSet = new Set();
function toggleVisaEntries(idx) {
  const box = document.getElementById('ventries-' + idx);
  const btn = document.getElementById('ventries-btn-' + idx);
  if (!box) return;
  const open = !visaEntriesOpenSet.has(idx);
  open ? visaEntriesOpenSet.add(idx) : visaEntriesOpenSet.delete(idx);
  box.style.display = open ? 'block' : 'none';
  if (btn) { const n = (getData().visa[idx].entries || []).length; btn.textContent = open ? 'إخفاء' : `عرض (${n})`; }
}
// زرار (مش toggle): بيسدّد الكارت بالكامل بنفس منطق payVisaFull
function markVisaPaid(idx) { payVisaFull(idx); }

function addVisaEntry(i, quick) {
  const pre = quick ? 'vq' : 've';
  const nameEl = document.getElementById(pre + 'name-' + i);
  const amtEl = document.getElementById(pre + 'amt-' + i);
  const amt = parseNum(amtEl.value);
  if (!amt || isNaN(amt) || amt <= 0) { toast('❌ أدخل مبلغ صحيح'); return; }
  const d = getData();
  if (!d.visa[i].entries) d.visa[i].entries = [];
  const stamp = _nowStamp();
  d.visa[i].entries.push({ name: nameEl.value.trim(), amt: amt, date: stamp.date, time: stamp.time, category: VISA_ENTRY_CATS[0] });
  // Update paidAmount = sum of entries
  d.visa[i].paidAmount = d.visa[i].entries.reduce((s,e) => s + parseNum(e.amt), 0).toFixed(2);
  const req = parseNum(d.visa[i].required);
  if (parseNum(d.visa[i].paidAmount) >= req && req > 0) d.visa[i].paid = true;
  nameEl.value = ''; amtEl.value = '';
  autoSave(); renderVisa();
  toast(`➕ تم إضافة ${fmt(amt)} ج.م`);
}

function delVisaEntry(i, ei) {
  const d = getData();
  if (!d.visa[i].entries) return;
  d.visa[i].entries.splice(ei, 1);
  d.visa[i].paidAmount = d.visa[i].entries.reduce((s,e) => s + parseNum(e.amt), 0).toFixed(2);
  const req = parseNum(d.visa[i].required);
  const paid = parseNum(d.visa[i].paidAmount);
  if (paid < req) d.visa[i].paid = false;
  autoSave(); renderVisa();
}

function editVisaEntry(i, ei, field, val) {
  const d = getData();
  if (!d.visa[i].entries || !d.visa[i].entries[ei]) return;
  if (field === 'amt') {
    d.visa[i].entries[ei].amt = parseNum(val);
    // Recalculate total paidAmount from entries
    d.visa[i].paidAmount = d.visa[i].entries.reduce((s,e) => s + parseNum(e.amt), 0).toFixed(2);
    const req = parseNum(d.visa[i].required);
    const paid = parseNum(d.visa[i].paidAmount);
    if (req > 0 && paid >= req) d.visa[i].paid = true;
    else if (paid < req) d.visa[i].paid = false;
  } else {
    d.visa[i].entries[ei][field] = val;
  }
  autoSave(); renderVisa();
}

function deleteVisa(i) {
  if (confirm('هل تريد حذف هذه البطاقة؟')) { getData().visa.splice(i,1); autoSave(); renderVisa(); }
}

function resetVisaRow(i) {
  if (!confirm('هل تريد تصفير المطلوب والمسدد لهذه البطاقة؟')) return;
  const v = getData().visa[i];
  v.required = ''; v.paidAmount = ''; v.paid = false; v.payPct = ''; v.payHistory = []; v.entries = [];
  autoSave(); renderVisa();
  toast('🔄 تم تصفير المطلوب والمسدد والمعاملات');
}

function resetAllVisa() {
  const list = getData().visa;
  if (!list || !list.length) return;
  if (!confirm('تصفير المطلوب والمسدد لكل البطاقات؟')) return;
  list.forEach(v => { v.required = ''; v.paidAmount = ''; v.paid = false; v.payPct = ''; v.payHistory = []; v.entries = []; });
  autoSave(); renderVisa();
  toast('🔄 تم تصفير كل البطاقات');
}

// ══════════════════════════════════════════
// VISA IMAGE MODAL
// ══════════════════════════════════════════
let currentImgVisaIdx = -1;
let currentImgSide = 'front';

function openImgModal(idx) {
  currentImgVisaIdx = idx;
  const v = getData().visa[idx];
  document.getElementById('imgModalTitle').textContent = `📷 صور البطاقة - ${v.name || 'بطاقة'}`;
  refreshImgSlots();
  document.getElementById('imgModal').classList.add('open');
}

// عرض فقط (من الكارت المقفول)
function openImgView(idx) {
  const v = getData().visa[idx];
  const imgs = [v.imgFront, v.imgBack].filter(Boolean);
  if (!imgs.length) { toast('مفيش صورة للكارت ده'); return; }
  const w = document.createElement('div');
  w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px';
  imgs.forEach(src => { const im = new Image(); im.src = src; im.style.cssText = 'max-width:100%;min-height:0;flex:0 1 auto;object-fit:contain;border-radius:10px'; w.appendChild(im); });
  w.onclick = () => w.remove();
  document.body.appendChild(w);
}
// علّم الصورة إنها اتغيرت على الجهاز ده عشان تترفع
function _imgTouched(v, side) {
  try {
    const month = Object.keys(state).find(m => state[m] && state[m].visa && state[m].visa.includes(v));
    const p = JSON.parse(localStorage.getItem('vaultImgPending') || '{}');
    p[month + '|' + v.name + '|' + (side === 'front' ? 'f' : 'b')] = Date.now();
    localStorage.setItem('vaultImgPending', JSON.stringify(p));
  } catch (e) {}
  setTimeout(() => { if (window._imgSync) window._imgSync(); }, 800);
}

function refreshImgSlots() {
  const v = getData().visa[currentImgVisaIdx];
  const front = document.getElementById('imgSlotFront');
  const back = document.getElementById('imgSlotBack');
  if (v.imgFront) {
    front.innerHTML = `<img src="${v.imgFront}" alt="وجه" style="width:100%;max-height:130px;object-fit:contain;border-radius:7px"><div style="display:flex;gap:5px;margin-top:5px"><div class="img-slot-label" style="color:var(--accent2);flex:1">✓ محمّل</div><button onclick="event.stopPropagation();openImgZoom('${currentImgVisaIdx}','front')" style="background:var(--accent);color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:0.7rem;cursor:pointer;font-family:'Cairo',sans-serif">🔍 تكبير</button></div>`;
  } else {
    front.innerHTML = `<div class="img-slot-icon"><span style="font-size:40px;display:inline-block;vertical-align:middle;line-height:1">🖼️</span></div><div class="img-slot-label">اضغط لرفع صورة الوجه</div>`;
  }
  if (v.imgBack) {
    back.innerHTML = `<img src="${v.imgBack}" alt="ظهر" style="width:100%;max-height:130px;object-fit:contain;border-radius:7px"><div style="display:flex;gap:5px;margin-top:5px"><div class="img-slot-label" style="color:var(--accent2);flex:1">✓ محمّل</div><button onclick="event.stopPropagation();openImgZoom('${currentImgVisaIdx}','back')" style="background:var(--accent);color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:0.7rem;cursor:pointer;font-family:'Cairo',sans-serif">🔍 تكبير</button></div>`;
  } else {
    back.innerHTML = `<div class="img-slot-icon"><span style="font-size:40px;display:inline-block;vertical-align:middle;line-height:1">🖼️</span></div><div class="img-slot-label">اضغط لرفع صورة الظهر</div>`;
  }
}

function triggerImgUpload(side) {
  currentImgSide = side;
  document.getElementById('imgUploadInput').click();
}

function handleImgUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  const target = getData().visa[currentImgVisaIdx], side = currentImgSide;
  reader.onload = async ev => {
    const v = target, small = await _shrinkImg(ev.target.result);
    if (side === 'front') v.imgFront = small;
    else v.imgBack = small;
    _imgTouched(v, side);
    autoSave(); refreshImgSlots(); renderVisa();
    toast('✅ تم رفع الصورة');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

// ══ تصغير صور الكروت (مساحة المتصفح صغيرة) — 1200px و JPEG ══
function _shrinkImg(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', 0.75);
      res(out.length < src.length ? out : src);
    };
    im.onerror = () => res(src);
    im.src = src;
  });
}
// الصور الكبيرة المحفوظة من قبل بتتصغر مرة واحدة
async function _shrinkOldImgs() {
  let changed = false;
  for (const m of Object.values(state || {})) {
    for (const v of (m && m.visa) || []) {
      for (const f of ['imgFront', 'imgBack']) {
        const src = v && v[f];
        if (!src || src.length < 300000) continue;
        const out = await _shrinkImg(src);
        if (out !== src && v[f] === src) { v[f] = out; changed = true; }
      }
    }
  }
  if (changed) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
}
setTimeout(_shrinkOldImgs, 8000);

function clearVisaImgs() {
  const v = getData().visa[currentImgVisaIdx];
  v.imgFront = ''; v.imgBack = '';
  _imgTouched(v, 'front'); _imgTouched(v, 'back');
  autoSave(); refreshImgSlots(); renderVisa();
  toast('🗑 تم حذف الصور');
}

function closeImgModal() {
  document.getElementById('imgModal').classList.remove('open');
  currentImgVisaIdx = -1;
}

// ══════════════════════════════════════════
// CERTS
// ══════════════════════════════════════════
function filterCerts(type, btn) {
  certFilter = type;
  document.querySelectorAll('.cert-type-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderCerts();
}

function addCert() {
  getData().certs.unshift({ bank: '', num: '', type: 'fixed', amount: '', rate: '', startDate: '', endDate: '', dayOfMonth: '', decRates: {y1:26,y2:24,y3:20} });
  autoSave(); renderCerts();
}

function calcDecreasingMonthly(c) {
  const amt = parseNum(c.amount);
  if (!amt) return 0;
  const dr = c.decRates || {y1:26,y2:24,y3:20};
  // Average rate over 3 years
  const avgRate = (parseNum(dr.y1) + parseNum(dr.y2) + parseNum(dr.y3)) / 3;
  return amt * avgRate / 100 / 12;
}

function renderCerts() {
  const d = getData();
  const all = d.certs;
  const search = (document.getElementById('certsSearch')?.value || '').toLowerCase();
  let data = certFilter === 'all' ? all : all.filter(c => c.type === certFilter);
  if (search) {
    data = data.filter(c => (c.bank || '').toLowerCase().includes(search) || (c.num || '').toLowerCase().includes(search));
  }
  document.getElementById('certsCount').textContent = all.length + ' شهادة';
  const grid = document.getElementById('certsGrid');

  const focusSnap = _saveFocus('#certsGrid');

  const typeLabels = { fixed: '🔒 ثابتة', decreasing: '📉 متناقصة', variable: '📊 متغيرة' };
  const typeColors = { fixed: 'var(--accent)', decreasing: '#7c3aed', variable: 'var(--accent3)' };

  grid.innerHTML = '';

  if (!all.length) {
    grid.innerHTML = '<div class="empty">لا توجد شهادات. اضغط + لإضافة شهادة جديدة</div>';
    document.getElementById('cTotal-amount').textContent = '0';
    document.getElementById('cTotal-monthly').textContent = '0';
    updateSummary(); return;
  }
  if (!data.length) {
    grid.innerHTML = `<div class="empty">${search ? 'لا توجد نتائج مطابقة للبحث.' : 'لا توجد شهادات من هذا النوع.'}</div>`;
    document.getElementById('cTotal-amount').textContent = '0';
    document.getElementById('cTotal-monthly').textContent = '0';
    updateSummary(); return;
  }

  let totalAmount = 0, totalMonthly = 0;

  const sortedIdx = getSortedIndices(data, getSortMode('certs'), null);
  const sortedData = sortedIdx.map(i => data[i]);

  sortedData.forEach((c) => {
    const origIdx = all.indexOf(c);
    const amt = parseNum(c.amount);
    const color = typeColors[c.type] || 'var(--accent)';
    const dr = c.decRates || {y1:26,y2:24,y3:20};
    let monthly = 0;
    if (c.type === 'decreasing') {
      monthly = calcDecreasingMonthly(c);
    } else {
      monthly = amt * parseNum(c.rate) / 100 / 12;
    }
    totalAmount += amt;
    totalMonthly += monthly;
    const isOpen = certOpenSet.has(origIdx);

    // خانة الفائدة — لو متناقصة نعرض السنوات الثلاث
    let rateField = '';
    if (c.type === 'decreasing') {
      rateField = `<div style="display:flex;gap:4px;flex-wrap:wrap">
          <div style="text-align:center">
            <div style="font-size:0.6rem;color:var(--muted);font-weight:700">س1</div>
            <input class="cell-input" type="number" lang="en" step="0.1" value="${dr.y1}" placeholder="26" onchange="updateDecRate(${origIdx},'y1',this.value)" style="width:52px;font-size:0.78rem;padding:4px 5px;text-align:center">
          </div>
          <div style="text-align:center">
            <div style="font-size:0.6rem;color:var(--muted);font-weight:700">س2</div>
            <input class="cell-input" type="number" lang="en" step="0.1" value="${dr.y2}" placeholder="24" onchange="updateDecRate(${origIdx},'y2',this.value)" style="width:52px;font-size:0.78rem;padding:4px 5px;text-align:center">
          </div>
          <div style="text-align:center">
            <div style="font-size:0.6rem;color:var(--muted);font-weight:700">س3</div>
            <input class="cell-input" type="number" lang="en" step="0.1" value="${dr.y3}" placeholder="20" onchange="updateDecRate(${origIdx},'y3',this.value)" style="width:52px;font-size:0.78rem;padding:4px 5px;text-align:center">
          </div>
        </div>`;
    } else {
      rateField = `<input class="cell-input" type="number" lang="en" step="0.1" value="${c.rate||''}" placeholder="0" onchange="updateCert(${origIdx},'rate',this.value)" style="min-width:60px;font-weight:700">`;
    }

    const div = document.createElement('div');
    div.className = 'item-card cc-card' + (isOpen ? ' cc-open' : '');
    div.id = 'cert-card-' + origIdx;
    div.dataset.dragIdx = origIdx;
    finStyle(div, color);
    div.onclick = (ev) => toggleCertCard(origIdx, ev);
    div.innerHTML = `
      <div class="cc-head">
        ${_bankBadge(c.bank)}<div class="cc-head-main">
          <div class="cc-title">${esc(c.bank) || 'بدون اسم'}</div>
          <div class="cc-sub">${typeLabels[c.type] || ''}${c.num ? ' · ' + esc(c.num) : ''}</div>
          <div class="cc-stats">
            <span class="cc-stat">المبلغ: <b>${fmt(amt)}</b></span>
            <span class="cc-stat">العائد الشهري: <b style="color:${color}">${monthly > 0 ? fmt(monthly) : '—'}</b></span>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0">
          <button class="btn-danger-sm" onclick="event.stopPropagation();deleteCert(${origIdx})">🗑</button>
          <span class="cc-chevron">▼</span>
        </div>
      </div>
      <div class="cc-body">
        <div class="cc-body-inner" onclick="event.stopPropagation()">
          <div class="cc-row"><span class="cc-row-label">اسم البنك</span><input id="cbank-${origIdx}" class="cell-input wide" value="${esc(c.bank)}" placeholder="اسم البنك" onchange="updateCert(${origIdx},'bank',this.value)" style="font-weight:800"></div>
          <div class="cc-row"><span class="cc-row-label">رقم/كود</span><input id="cnum-${origIdx}" class="cell-input wide" value="${esc(c.num||'')}" placeholder="رقم/كود" onchange="updateCert(${origIdx},'num',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">النوع</span>
            <select class="cell-input" onchange="updateCert(${origIdx},'type',this.value)" style="font-size:0.8rem">
              <option value="fixed" ${c.type==='fixed'?'selected':''}>🔒 ثابتة</option>
              <option value="decreasing" ${c.type==='decreasing'?'selected':''}>📉 متناقصة</option>
              <option value="variable" ${c.type==='variable'?'selected':''}>📊 متغيرة</option>
            </select>
          </div>
          <div class="cc-row"><span class="cc-row-label">المبلغ ج.م</span><input class="cell-input" type="number" lang="en" value="${c.amount||''}" placeholder="0" inputmode="decimal" onchange="updateCert(${origIdx},'amount',this.value)" style="font-weight:700"></div>
          <div class="cc-row"><span class="cc-row-label">الفائدة %</span>${rateField}</div>
          <div class="cc-row"><span class="cc-row-label">تاريخ البداية</span><input class="cell-input" type="date" value="${c.startDate||''}" onchange="updateCert(${origIdx},'startDate',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">تاريخ الانتهاء</span><input class="cell-input" type="date" value="${c.endDate||''}" onchange="updateCert(${origIdx},'endDate',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">يوم الصرف</span><input class="cell-input" type="number" lang="en" value="${c.dayOfMonth||''}" placeholder="يوم" onchange="updateCert(${origIdx},'dayOfMonth',this.value)" style="max-width:80px"></div>
        </div>
      </div>
    `;
    grid.appendChild(div);
  });

  document.getElementById('cTotal-amount').textContent = fmt(totalAmount);
  document.getElementById('cTotal-monthly').textContent = fmt(totalMonthly) + ' ج.م';
  updateSummary();
  updateStickyBars();

  // استعادة الـ focus
  _restoreFocus(focusSnap, grid);
}


function updateCert(i, field, val) { getData().certs[i][field] = val; autoSave(); renderCerts(); }
function updateDecRate(i, year, val) {
  const c = getData().certs[i];
  if (!c.decRates) c.decRates = {y1:26,y2:24,y3:20};
  c.decRates[year] = val;
  autoSave(); renderCerts();
}
function deleteCert(i) {
  if (confirm('هل تريد حذف هذه الشهادة؟')) { getData().certs.splice(i,1); autoSave(); renderCerts(); }
}

// ══════════════════════════════════════════
// FUNDS (الصناديق الاستثمارية)
// ══════════════════════════════════════════

// حساب عدد الأيام من تاريخ الإيداع حتى اليوم
function calcFundDays(depositDate, endDate) {
  if (!depositDate) return 0;
  const start = new Date(depositDate);
  let now = new Date();
  if (endDate) {
    const end = new Date(endDate);
    if (!isNaN(end) && end < now) now = end;
  }
  start.setHours(0,0,0,0); now.setHours(0,0,0,0);
  return Math.max(0, Math.round((now - start) / (1000*60*60*24)));
}

// العائد التراكمي = مبلغ × ((1 + نسبة_يومية/100)^عدد_الأيام - 1)
// عدد الأيام بيتوقف عند تاريخ السحب (لو محدد وفات) بدل ما يفضل يكبر لحد النهاردة
function calcFundCumulativeReturn(fund) {
  const amt = parseNum(fund.amount);
  const dailyRate = parseNum(fund.dailyRate);
  if (!amt || !dailyRate) return 0;
  const days = calcFundDays(fund.depositDate, fund.endDate);
  if (!days) return 0;
  return amt * (Math.pow(1 + dailyRate / 100, days) - 1);
}

// حساب عائد تراكمي حتى تاريخ محدد (للسحب)
function calcFundCumulativeReturnUntil(fund, untilDate) {
  const amt = parseNum(fund.amount);
  const dailyRate = parseNum(fund.dailyRate);
  if (!amt || !dailyRate || !fund.depositDate || !untilDate) return 0;
  const start = new Date(fund.depositDate); start.setHours(0,0,0,0);
  const end = new Date(untilDate); end.setHours(0,0,0,0);
  const days = Math.max(0, Math.round((end - start) / (1000*60*60*24)));
  if (!days) return 0;
  return amt * (Math.pow(1 + dailyRate / 100, days) - 1);
}

// العائد الشهري المركب (توقعي) = مبلغ × ((1 + نسبة_يومية/100)^30 - 1)
// ⚠️ ده رقم توقعي بيفترض ٣٠ يوم كاملة — يُستخدم فقط للعرض التقديري/التوقعات المستقبلية
// وليس لحساب دخل الشهر الفعلي (استخدم calcFundReturnForMonth بدل كده)
function calcFundMonthlyReturn(fund) {
  const amt = parseNum(fund.amount);
  const dailyRate = parseNum(fund.dailyRate);
  if (!amt || !dailyRate) return 0;
  return amt * (Math.pow(1 + dailyRate / 100, 30) - 1);
}

// العائد الفعلي المتحقق لصندوق خلال شهر تقويمي معيّن (تراكمي يومي حقيقي)
// بيحسب الفرق بين العائد التراكمي عند نهاية الفترة وعند بداية الفترة داخل الشهر ده بالظبط —
// يعني بيحترم: (1) تاريخ الإيداع الفعلي لو وقع جوه الشهر، (2) عدد أيام الشهر الحقيقي، (3) اليوم الحالي لو الشهر لسه شغال
// untilDate اختياري: لو اتحددت (مثلاً تاريخ سحب) بيوقف الحساب عندها بدل النهاردة/نهاية الشهر
function calcFundReturnForMonth(fund, year, monthIdx, untilDate) {
  const amt = parseNum(fund.amount);
  const dailyRate = parseNum(fund.dailyRate);
  if (!amt || !dailyRate || !fund.depositDate) return 0;

  const depStart = new Date(fund.depositDate); depStart.setHours(0,0,0,0);
  const monthStart = new Date(year, monthIdx, 1); monthStart.setHours(0,0,0,0);
  const monthEnd = new Date(year, monthIdx + 1, 1); monthEnd.setHours(0,0,0,0); // بداية الشهر التالي (حد أقصى مفتوح)

  let endPoint;
  if (untilDate) {
    endPoint = new Date(untilDate); endPoint.setHours(0,0,0,0);
    if (endPoint > monthEnd) endPoint = monthEnd;
  } else {
    const today = new Date(); today.setHours(0,0,0,0);
    // إذا كان شهر الميزانية في المستقبل، نحسب العائد للشهر كاملاً
    if (monthStart > today) {
        endPoint = monthEnd;
    } else {
        endPoint = monthEnd < today ? monthEnd : today;
    }
  }

  const rangeStart = depStart > monthStart ? depStart : monthStart;
  if (endPoint <= rangeStart || depStart >= endPoint) return 0;

  const daysToRangeStart = Math.max(0, Math.round((rangeStart - depStart) / (1000*60*60*24)));
  const daysToEndPoint = Math.max(0, Math.round((endPoint - depStart) / (1000*60*60*24)));

  const cumAtStart = daysToRangeStart > 0 ? amt * (Math.pow(1 + dailyRate / 100, daysToRangeStart) - 1) : 0;
  const cumAtEnd = daysToEndPoint > 0 ? amt * (Math.pow(1 + dailyRate / 100, daysToEndPoint) - 1) : 0;

  return Math.max(0, cumAtEnd - cumAtStart);
}

// اختصار: العائد الفعلي المتحقق للصندوق خلال شهر التطبيق الحالي (currentMonth بصيغة YYYY-MM) حتى اليوم
function calcFundCurrentAppMonthReturn(fund) {
  if (!currentMonth) return 0;
  const [y, m] = currentMonth.split('-').map(Number);
  if (!y || !m) return 0;
  let untilDate;
  if (fund.endDate) {
    const endD = new Date(fund.endDate); endD.setHours(0,0,0,0);
    const today0 = new Date(); today0.setHours(0,0,0,0);
    if (endD <= today0) untilDate = fund.endDate;
  }
  return calcFundReturnForMonth(fund, y, m - 1, untilDate);
}

// اختصار: العائد الفعلي المتحقق للصندوق خلال شهر الميزانية المحدد حالياً في تبويب الميزانية (BG)
// اسم الشهر مش هو نفسه ترتيبه جوه مصفوفة months[] — المستخدم بيضيف شهور بالترتيب اللي هو حابب (زي أبريل،مايو،يونيو،يوليو من غير يناير:فبراير:مارس)
// فمينفعش نفترض إن index الشهر جوه المصفوفة = رقم الشهر الميلادي. الدالة دي بترجع الرقم الصح (0=يناير..11=ديسمبر) بناءً على *اسم* الشهر
// بيشيل حروف التحكم غير المرئية (RLM/LRM/ZWSP/BOM..إلخ) اللي بتتحط جوه النص أحيانًا
// من كيبوردات الموبايل العربية، عشان المقارنة بالاسم متفشلش رغم إن الاسم شكله سليم بصريًا
function _stripInvisible(s) {
  return String(s || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '').trim();
}
// بيحوّل الأرقام العربية/الفارسية (٠١٢٣٤٥٦٧٨٩ / ۰۱۲۳۴۵۶۷۸۹) لأرقام لاتينية عادية (0-9)
// عشان لو المستخدم كتب اسم السنة بكيبورد عربي (٢٠٢٦ بدل 2026)، المقارنة مع مفاتيح state
// ("2026-07") ومع Date.getFullYear() (بترجع أرقام لاتينية دايماً) متفشلش
function _normDigits(s) {
  return String(s || '')
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0));
}
function _bgtCalMonthIdx(monthObj) {
  if (!monthObj || !monthObj.name || typeof AR_MONTHS === 'undefined') return -1;
  const cleaned = _stripInvisible(monthObj.name);
  const exact = AR_MONTHS.indexOf(cleaned);
  if (exact !== -1) return exact;
  // ⚠️ إصلاح: لو اسم الشهر مكتوب بفرق بسيط (زي "يوليه" بدل "يوليو"، أو مسافة/تشكيل زيادة)،
  // المطابقة الحرفية كانت بترجع -1 فيضيع منها كل حساب الصناديق/الشهادات لشهر الميزانية ده تماماً
  // (بيرجع 0 أو {} من غير أي تنبيه). هنا بنستخدم نفس منطق المطابقة التقريبية (fuzzy) المستخدم
  // بالفعل لتجميع أسماء الصناديق/البنوك، عشان الأخطاء الإملائية البسيطة متكسرش الحساب.
  if (typeof _bgtFuzzySame === 'function') {
    const fuzzyIdx = AR_MONTHS.findIndex(name => _bgtFuzzySame(name, cleaned));
    if (fuzzyIdx !== -1) return fuzzyIdx;
  }
  return -1;
}

// لو اتبعت yearName/monthIdx صريح بيتحسب عليهم (عشان نقدر نحسب لأي شهر ميزانية غير الحالي المفتوح)
// لو من غيرهم، بيرجع لسلوكه القديم ويحسب على الشهر المفتوح حالياً (BG.curY/BG.curM)
function calcFundCurrentBudgetMonthReturn(fund, yearNameOverride, monthIdxOverride) {
  if (!BG || !BG.years || !BG.years.length) return 0;
  let yearName = yearNameOverride, monthIdx = monthIdxOverride;
  if (yearName === undefined || monthIdx === undefined) {
    const bm = (typeof bgtCurM === 'function') ? bgtCurM() : null;
    if (!bm) return 0;
    yearName = (BG.years[BG.curY]||{}).name;
    monthIdx = _bgtCalMonthIdx(bm);
  }
  if (!yearName || monthIdx == null || monthIdx < 0) return 0;
  // ⚠️ إصلاح: لو الصندوق ليه تاريخ سحب (endDate) وده فات بالفعل (يعني اتسحب فعلاً)، لازم
  // الحساب يقف عنده بدل ما يفضل يتراكم لحد النهاردة. لكن لو تاريخ السحب لسه في المستقبل
  // (صندوق لسه نشط ومجدول يتسحب بعدين)، متنوقفش الحساب بدري — يفضل يتحسب لحد النهاردة عادي.
  let untilDate;
  if (fund.endDate) {
    const endD = new Date(fund.endDate); endD.setHours(0,0,0,0);
    const today0 = new Date(); today0.setHours(0,0,0,0);
    if (endD <= today0) untilDate = fund.endDate;
  }
  return calcFundReturnForMonth(fund, parseInt(yearName), monthIdx, untilDate);
}

function addFund() {
  if (lockGuard()) return;
  getData().funds.push({ name: '', amount: '', dailyRate: '', depositDate: '', endDate: '' });
  autoSave(); renderFunds();
  if (BG && BG.years && BG.years.length && typeof bgtRender === 'function') bgtRender();
}

function renderFunds() {
  const d = getData();
  if (!d) return; // لسه مفيش بيانات شهر (بداية التشغيل) — الرسم هيتعمل بعد التهيئة
  if (!d.funds) d.funds = [];
  if (!d.finishedFunds) d.finishedFunds = [];
  document.getElementById('fundsCount').textContent = d.funds.length + ' صندوق';
  const grid = document.getElementById('fundsGrid');
  if (!grid) return;

  const focusSnap = _saveFocus('#fundsGrid');
  grid.innerHTML = '';

  let totalAmount = 0, totalCumulative = 0, totalMonthly = 0;

  if (!d.funds.length) {
    grid.innerHTML = '<div class="empty">لا توجد صناديق. اضغط + لإضافة صندوق جديد</div>';
    document.getElementById('fTotal-amount').textContent = '0';
    document.getElementById('fTotal-cumulative').textContent = '0';
    renderFinishedFunds();
    updateSummary(); return;
  }

  d.funds.forEach((f, i) => {
    const amt = parseNum(f.amount);
    const cumReturn = calcFundCumulativeReturn(f);
    const monthlyReturn = calcFundMonthlyReturn(f);
    const days = calcFundDays(f.depositDate, f.endDate);

    totalAmount += amt;
    totalCumulative += cumReturn;
    totalMonthly += monthlyReturn;
    const isOpen = fundOpenSet.has(i);

    const div = document.createElement('div');
    div.className = 'item-card cc-card' + (isOpen ? ' cc-open' : '');
    div.dataset.dragIdx = i;
    finStyle(div, 'info');
    div.onclick = (ev) => toggleFundCard(i, ev);
    div.innerHTML = `
      <div class="cc-head">
        <div class="cc-head-main">
          <div class="cc-title">${esc(f.name) || 'صندوق بدون اسم'}</div>
          <div class="cc-sub">${days > 0 ? `⏱ ${days} يوم منذ الإيداع` : ''}</div>
          <div class="cc-stats">
            <span class="cc-stat">المبلغ: <b>${fmt(amt)}</b></span>
            <span class="cc-stat">العائد التراكمي: <b style="color:var(--accent2)">${cumReturn > 0 ? fmt(cumReturn) : '—'}</b></span>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0">
          <button class="btn-danger-sm" onclick="event.stopPropagation();deleteFund(${i})">🗑</button>
          <span class="cc-chevron">▼</span>
        </div>
      </div>
      <div class="cc-body">
        <div class="cc-body-inner" onclick="event.stopPropagation()">
          <div class="cc-row"><span class="cc-row-label">اسم الصندوق</span><input id="fname-${i}" class="cell-input wide" value="${esc(f.name)}" placeholder="اسم الصندوق" onchange="updateFund(${i},'name',this.value)" style="font-weight:800"></div>
          <div class="cc-row"><span class="cc-row-label">المبلغ ج.م</span><input class="cell-input" type="number" lang="en" value="${f.amount||''}" placeholder="0" inputmode="decimal" onchange="updateFund(${i},'amount',this.value)" style="font-weight:700"></div>
          <div class="cc-row"><span class="cc-row-label">النسبة اليومية %</span><input class="cell-input" type="number" lang="en" step="0.001" value="${f.dailyRate||''}" placeholder="0.000" onchange="updateFund(${i},'dailyRate',this.value)" style="font-weight:700"></div>
          <div class="cc-row"><span class="cc-row-label">تاريخ الإيداع</span><input class="cell-input" type="date" value="${f.depositDate||''}" onchange="updateFund(${i},'depositDate',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">تاريخ السحب</span><input class="cell-input" type="date" value="${f.endDate||''}" onchange="updateFund(${i},'endDate',this.value)"></div>
          <button class="btn btn-warning" onclick="withdrawFund(${i})" style="font-size:0.75rem;padding:7px 10px;width:100%" title="ينقل الصندوق لقائمة الصناديق المنتهية ويثبّت عائده">✅ صندوق منتهي</button>
        </div>
      </div>
    `;
    grid.appendChild(div);
  });

  document.getElementById('fTotal-amount').textContent = fmt(totalAmount) + ' ج.م';
  document.getElementById('fTotal-cumulative').textContent = fmt(totalCumulative) + ' ج.م';

  renderFinishedFunds();
  updateSummary();
  updateStickyBars();
  _restoreFocus(focusSnap, grid);
}

function updateFund(i, field, val) {
  getData().funds[i][field] = val;
  autoSave(); renderFunds();
  if (BG && BG.years && BG.years.length && typeof bgtRender === 'function') bgtRender();
}

function deleteFund(i) {
  if (confirm('هل تريد حذف هذا الصندوق؟')) {
    getData().funds.splice(i, 1);
    autoSave(); renderFunds();
    if (BG && BG.years && BG.years.length && typeof bgtRender === 'function') bgtRender();
  }
}

// هل في شهر ميزانية (بين تاريخ الإيداع وتاريخ السحب) اتقفل/اتثبّت فيه عائد الصندوق قبل كده؟
// لو أيوه، يبقى جزء من عائد الصندوق اتحسب واتثبّت في شهره الصح خلاص، ومينفعش نضيف العائد الكلي تاني في شهر السحب (تكرار)
// لو لأ (الحالة الشائعة)، نضيف العائد الكلي المتحقق في شهر السحب عشان مايضيعش (خصوصاً الصناديق قصيرة العمر اللي بتتفتح وتتسحب في يوم/يومين حوالين حد الشهر)
function _fundHasClosedMonthBetween(depositDate, withdrawDate) {
  if (!BG || !BG.years || !BG.years.length || !depositDate) return false;
  const dep = new Date(depositDate); dep.setHours(0,0,0,0);
  const wd = new Date(withdrawDate); wd.setHours(0,0,0,0);
  if (isNaN(dep) || isNaN(wd)) return false;
  let cursor = new Date(dep.getFullYear(), dep.getMonth(), 1);
  const endCursor = new Date(wd.getFullYear(), wd.getMonth(), 1);
  let guard = 0;
  while (cursor <= endCursor && guard < 240) {
    const y = BG.years.find(yy => String(yy.name) === String(cursor.getFullYear()));
    const cursorMonthName = (typeof AR_MONTHS !== 'undefined') ? AR_MONTHS[cursor.getMonth()] : null;
    const mObj = y && y.months && cursorMonthName ? y.months.find(mm => mm.name === cursorMonthName) : null;
    if (mObj && mObj.closed) return true;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    guard++;
  }
  return false;
}

function withdrawFund(i) {
  const d = getData();
  const f = d.funds[i];
  const today = new Date().toISOString().split('T')[0];
  const defaultDate = f.endDate || today;
  const withdrawDate = prompt(`تاريخ السحب / الانتهاء (اتركه فارغاً لاستخدام ${defaultDate}):`) || defaultDate;
  if (!withdrawDate) return;

  const earnedReturn = calcFundCumulativeReturnUntil(f, withdrawDate);

  // عائد شهر السحب: لو مفيش شهر سابق اتقفل وثبّت جزء من العائد ده قبل كده، بنضيف العائد الكلي المتحقق في شهر السحب
  // (عشان صناديق قصيرة العمر — زي صندوق اتفتح آخر يوم في الشهر واتسحب أول يوم في الشهر اللي بعده — مايضيعش عائدها بسبب حسبة الأيام التقويمية)
  // لو فيه شهر سابق اتقفل فعلاً، بنكتفي بعائد شهر السحب فقط (تراكمي يومي حقيقي) عشان مايتكررش الحساب
  const wDate = new Date(withdrawDate);
  const amt = parseNum(f.amount);
  const monthStart = new Date(wDate.getFullYear(), wDate.getMonth(), 1);
  const depStartForCount = f.depositDate ? new Date(f.depositDate) : monthStart;
  const rangeStartForCount = depStartForCount > monthStart ? depStartForCount : monthStart;
  const daysInMonth = Math.max(1, Math.round((wDate - rangeStartForCount) / (1000*60*60*24)));
  const hadClosedMonth = _fundHasClosedMonthBetween(f.depositDate, withdrawDate);
  const partialMonthReturn = hadClosedMonth
    ? calcFundReturnForMonth(f, wDate.getFullYear(), wDate.getMonth(), withdrawDate)
    : earnedReturn;

  if (!confirm(`💰 تأكيد السحب\nالصندوق: ${f.name}\nالمبلغ: ${fmt(amt)} ج.م\nتاريخ السحب: ${withdrawDate}\nالعائد المحقق الكلي: ${fmt(earnedReturn)} ج.م\nعائد شهر السحب (${daysInMonth} يوم): ${fmt(partialMonthReturn)} ج.م\n\nسيتم نقل الصندوق لقائمة "صناديق منتهية" وإضافة عائد الشهر الحالي فقط.`)) return;

  // نقل الصندوق لقائمة المنتهية
  const finishedFund = {
    ...f,
    withdrawDate,
    earnedReturn,
    withdrawMonth: currentMonth
  };
  if (!d.finishedFunds) d.finishedFunds = [];
  // حماية من التكرار: لو نفس الصندوق (نفس تاريخ الإيداع/السحب/المبلغ) اتسحب بالفعل، متضيفهوش تاني
  const _newKey = _finishedFundKey(finishedFund);
  const _alreadyExists = d.finishedFunds.some(existing => _finishedFundKey(existing) === _newKey);
  if (!_alreadyExists) {
    d.finishedFunds.push(finishedFund);
  }
  d.funds.splice(i, 1);

  // تسجيل عائد الشهر الجزئي فقط في withdrawnFundReturns
  if (!d.withdrawnFundReturns) d.withdrawnFundReturns = {};
  const returnKey = `${Date.now()}_${i}`;
  const withdrawYM = `${wDate.getFullYear()}-${String(wDate.getMonth()+1).padStart(2,'0')}`;
  d.withdrawnFundReturns[returnKey] = { name: f.name, amount: partialMonthReturn, withdrawDate, month: withdrawYM };

  // تحديث ميزانيتي بالكامل — لازم bgtRender() (مش بس bgtRenderSummary) عشان يعيد بناء
  // m._autoCertsReturn المخزّن (الكاش) لكل الشهور، وإلا الشهر هيفضل شايل القيمة القديمة
  // لحد ما تدخل تاني على تبويب "ميزانيتي" يدويًا
  if (BG && BG.years && BG.years.length) {
    if (typeof bgtRender === 'function') bgtRender();
    else if (typeof bgtRenderSummary === 'function') bgtRenderSummary();
  }

  autoSave();
  renderFunds();
  toast(`✅ تم سحب الصندوق — عائد شهر السحب: ${fmt(partialMonthReturn)} ج.م (إجمالي: ${fmt(earnedReturn)} ج.م)`);
}

function renderFinishedFunds() {
  const d = getData();
  if (!d.finishedFunds) d.finishedFunds = [];
  const body = document.getElementById('finishedFundsBody');
  const card = document.getElementById('finishedFundsCard');
  if (!body || !card) return;
  if (!d.finishedFunds.length) { card.style.display = 'none'; return; }
  card.style.display = '';
  document.getElementById('finishedFundsCount').textContent = d.finishedFunds.length;
  body.innerHTML = '';
  d.finishedFunds.forEach((f, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td data-label="الصندوق" style="border-right:3px solid #10b981">
        <div style="font-weight:700">${esc(f.name)}</div>
        <div style="font-size:0.68rem;color:var(--text2);margin-top:2px">✅ انتهى</div>
      </td>
      <td data-label="المبلغ" style="font-weight:800">${fmt(parseNum(f.amount))} ج.م</td>
      <td data-label="تاريخ الإيداع" style="color:var(--muted)">${f.depositDate || '—'}</td>
      <td data-label="تاريخ السحب" style="color:var(--muted)">${f.withdrawDate || '—'}</td>
      <td data-label="العائد المحقق" style="font-weight:800;color:var(--accent2)">${fmt(parseNum(f.earnedReturn))} ج.م</td>
      <td>
        <button class="btn-danger-sm" onclick="deleteFinishedFund(${i})">🗑</button>
      </td>`;
    body.appendChild(tr);
  });
}

function deleteFinishedFund(i) {
  if (!confirm('حذف هذا الصندوق نهائياً؟')) return;
  const d = getData();
  d.finishedFunds.splice(i, 1);
  autoSave(); renderFinishedFunds();
  // تحديث ميزانيتي كمان عشان يشيل عائد الصندوق المحذوف من كل الشهور اللي كان محسوب ليها
  if (BG && BG.years && BG.years.length && typeof bgtRender === 'function') bgtRender();
}

// حساب إجمالي عائد الصناديق النشطة فقط للشهر الحالي (الصناديق المنتهية/المسحوبة لا تُحسب)
function calcFundsMonthlyReturnForSummary() {
  const d = getData();
  if (!d) return 0;
  // عائد الصناديق النشطة (المتحقق فعلياً حتى اليوم داخل الشهر الحالي — تراكمي يومي حقيقي، مش عائد شهري مفترض)
  return (d.funds || []).reduce((s, f) => s + calcFundCurrentAppMonthReturn(f), 0);
}

// ══════════════════════════════════════════
// WALLETS
// ══════════════════════════════════════════
let selectedWallets = new Set();

function toggleWalletSelect(i) {
  if (selectedWallets.has(i)) selectedWallets.delete(i);
  else selectedWallets.add(i);
  updateWalletsRemainingBar();
  renderWallets();
}

function clearWalletSelection() {
  selectedWallets.clear();
  updateWalletsRemainingBar();
  renderWallets();
}

function updateWalletsRemainingBar() {
  const bar = document.getElementById('walletsRemainingBar');
  const chipsEl = document.getElementById('walletsSelectedChips');
  const remEl = document.getElementById('walletsSelectedRemaining');
  if (!bar || !chipsEl || !remEl) return;
  if (selectedWallets.size === 0) {
    bar.style.display = 'none';
    return;
  }
  bar.style.display = 'flex';
  let totalRemaining = 0;
  const chips = [];
  selectedWallets.forEach(i => {
    const w = globalWallets[i];
    if (!w) return;
    const lim = parseNum(w.limit);
    const used = parseNum(w.used);
    const rem = lim - used;
    totalRemaining += rem;
    chips.push(`<span style="background:var(--surface);border:1px solid var(--accent);color:var(--accent);border-radius:20px;padding:2px 10px;font-size:0.72rem;font-weight:700">${esc(w.name||'محفظة')} — ${fmt(rem)} ج.م</span>`);
  });
  chipsEl.innerHTML = chips.join('');
  remEl.textContent = fmt(totalRemaining) + ' ج.م';
}

function addWallet() {
  globalWallets.push({ name: '', limit: '', used: 0, notes: '', entries: [], payHistory: [], pointsPct: '', pointsRedeemed: false });
  saveWallets(); renderWallets();
}

// ── حركات المحفظة مجمّعة حسب اليوم (نفس شكل الميزانية، تجميع بس من غير مجاميع أو إحصائيات) ──
const walletDayState = new Map(); // key -> true (مفتوح) / false (مقفول)؛ الافتراضي: كل الأيام مقفولة
function toggleWalletDayGroup(key) {
  const g = document.querySelector('[data-wday="' + key + '"]');
  if (!g) return;
  const open = !g.classList.contains('wday-open');
  g.classList.toggle('wday-open', open);
  walletDayState.set(key, open);
}
function renderWalletEntriesGrouped(entries, walletIdx, color) {
  const withIdx = entries.map((e, ei) => ({ e, ei }));
  const groups = [], byDate = {};
  withIdx.slice().reverse().forEach(it => {
    const d = (it.e.date || '').slice(0, 10) || '—';
    if (!byDate[d]) { byDate[d] = { date: d, list: [] }; groups.push(byDate[d]); }
    byDate[d].list.push(it);
  });
  groups.sort((a, b) => a.date === '—' ? 1 : b.date === '—' ? -1 : b.date.localeCompare(a.date));
  return groups.map((g, gi) => {
    const key = 'w' + walletIdx + '_' + g.date;
    const open = walletDayState.has(key) ? walletDayState.get(key) : false;   // كل الأيام مطوية تلقائيًا — بتفتح اللي تحتاجه
    const dayBox = g.date === '—'
      ? '<span class="bgt-item-date bgt-no-date"><span class="dd-lbl">بدون<br>تاريخ</span></span>'
      : bgtFmtDateBadge(g.date);
    const rows = g.list.map(({ e, ei }) => `
        <div class="bgt-item bgt-item2">
          <button type="button" class="bgt-del-btn" onclick="delWalletEntry(${walletIdx},${ei})" title="حذف">×</button>
          <span class="bgt-item-amt" style="color:${color}">${fmt(e.amt)} ${t('wallets_currency')}</span>
          <div class="bgt-item2-main">
            <span class="bgt-item-name">${esc(e.name || t('wallets_no_desc'))}</span>
            ${e.time ? `<div class="bgt-item2-meta"><span class="bgt-item-time">${esc(e.time)}</span></div>` : ''}
          </div>
        </div>`).join('');
    return `<div class="bgt-day-group wday ${open ? 'wday-open' : ''}" data-wday="${key}">
      <div class="bgt-day-head" onclick="toggleWalletDayGroup('${key}')" style="cursor:pointer">
        ${dayBox}
        <span class="wday-sum"><b>${fmt(g.list.reduce((a, it) => a + parseNum(it.e.amt), 0))}</b> ${t('wallets_currency')} · ${g.list.length}</span>
        <span class="bgt-day-chevron wday-chev">▾</span>
      </div>
      <div class="bgt-day-body bgt-day-body-open wday-body">${rows}</div>
    </div>`;
  }).join('');
}

// ═══ المحافظ: بطاقات مختصرة — التفاصيل والإضافة والسجل كل واحد بيفتح لوحده ═══
const walletOpenSet = new Set(), walletAddOpenSet = new Set(), walletLogOpenSet = new Set();
let _walletLastLen = -1;
function walletToggle(i, what) {
  const set = what === 'add' ? walletAddOpenSet : what === 'log' ? walletLogOpenSet : walletOpenSet;
  const on = !set.has(i); on ? set.add(i) : set.delete(i);
  const card = document.querySelector('#walletsGrid [data-drag-idx="' + i + '"]');
  if (card) card.classList.toggle(what === 'add' ? 'w-add-open' : what === 'log' ? 'w-log-open' : 'w-open', on);
  if (what === 'add' && on) { walletOpenSet.add(i); if (card) card.classList.add('w-open'); setTimeout(() => { const f = document.getElementById('wamt-' + i); if (f) f.focus(); }, 120); }
  if (what === 'log' && on) { walletOpenSet.add(i); if (card) card.classList.add('w-open'); }
}
// إضافة حركة من البطاقة وهي مقفولة — بتعدّي على نفس addWalletEntry (نفس الحساب والحفظ والمزامنة)
function walletQuickAdd(i) {
  const qa = document.getElementById('wqamt-' + i), qn = document.getElementById('wqname-' + i);
  const a = document.getElementById('wamt-' + i), n = document.getElementById('wname-' + i);
  if (!qa || !a || !n) return;
  const v = Number(String(qa.value).replace(/[,٬\s]/g, ''));
  if (!qa.value.trim() || !isFinite(v) || v <= 0 || v > 1e10) {
    qa.classList.add('ux-invalid'); qa.focus();
    if (typeof toast === 'function') toast(qa.value.trim() ? '⚠️ المبلغ لازم يكون رقم أكبر من صفر' : '⚠️ اكتب المبلغ الأول');
    setTimeout(() => qa.classList.remove('ux-invalid'), 1500);
    return;
  }
  n.value = qn ? qn.value : ''; a.value = v;
  window.__uxNoFocusUntil = Date.now() + 600;
  addWalletEntry(i);
  setTimeout(() => { const f = document.getElementById('wqamt-' + i); if (f && !walletOpenSet.has(i)) f.focus(); }, 90);   // جاهز للحركة اللي بعدها
}
function walletMenuClose() { const m = document.getElementById('wMenu'); if (m) m.remove(); document.removeEventListener('click', walletMenuClose, true); }
function walletMenu(i, ev) {
  ev.stopPropagation(); ev.preventDefault();
  const had = document.getElementById('wMenu'); walletMenuClose(); if (had && had.dataset.i == i) return;
  const m = document.createElement('div'); m.id = 'wMenu'; m.dataset.i = i; m.setAttribute('role', 'menu');
  m.innerHTML = `
    <button type="button" role="menuitem" onclick="walletMenuAct(${i},'edit')">✏️ تعديل بيانات المحفظة</button>
    <button type="button" role="menuitem" onclick="walletMenuAct(${i},'add')">➕ إضافة حركة</button>
    <button type="button" role="menuitem" onclick="walletMenuAct(${i},'log')">🧾 سجل الحركات</button>
    <div class="wm-sep"></div>
    <button type="button" role="menuitem" class="wm-warn" onclick="walletMenuAct(${i},'reset')">🔄 ${t('wallets_reset')}</button>
    <button type="button" role="menuitem" class="wm-danger" onclick="walletMenuAct(${i},'delete')">🗑 حذف المحفظة</button>`;
  document.body.appendChild(m);
  const r = ev.currentTarget.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  let left = r.left; if (left + mw > window.innerWidth - 8) left = window.innerWidth - mw - 8; if (left < 8) left = 8;
  let top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
  m.style.left = left + 'px'; m.style.top = top + 'px';
  setTimeout(() => document.addEventListener('click', walletMenuClose, true), 0);
}
function walletMenuAct(i, act) {
  walletMenuClose();
  if (act === 'reset') return resetWalletUsed(i);
  if (act === 'delete') return deleteWallet(i);
  if (act === 'edit') { if (!walletOpenSet.has(i)) walletToggle(i, 'open'); setTimeout(() => { const f = document.getElementById('wname-input-' + i); if (f) { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); f.focus(); } }, 150); return; }
  if (act === 'add') { if (!walletAddOpenSet.has(i)) walletToggle(i, 'add'); else walletToggle(i, 'open'); return; }
  if (act === 'log') { if (!walletLogOpenSet.has(i)) walletToggle(i, 'log'); else if (!walletOpenSet.has(i)) walletToggle(i, 'open'); }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') walletMenuClose(); });


// ══════════════════════════════════════════
// 💹 محفظة البورصة — إيداعات الشهر + قيمة المحفظة آخر الشهر → ربح/خسارة شهري
//   ربح الشهر = قيمة آخر الشهر − قيمة أول الشهر (= قيمة آخر الشهر اللي قبله) − صافي الإيداعات
//   (الإيداع بالموجب، والسحب بالسالب). بتتخزن في state.__stock["YYYY-MM"] وبتتزامن وبتتصدّر مع النسخة الاحتياطية.
// ══════════════════════════════════════════
let _stockMonth = null;
function _stockStore() { if (!state.__stock || typeof state.__stock !== 'object') state.__stock = {}; return state.__stock; }
function _stockKeys() {
  const st = _stockStore(); const ks = new Set(Object.keys(st).filter(k => /^\d{4}-\d{2}$/.test(k)));
  if (_stockMonth) ks.add(_stockMonth);
  return [...ks].sort();
}
function _stockEnd(k) { const r = _stockStore()[k]; return (r && r.end !== undefined && r.end !== '' && r.end !== null) ? parseNum(r.end) : null; }
function _stockDeps(k) { const r = _stockStore()[k]; return (r && Array.isArray(r.dep)) ? r.dep : []; }
// قيمة المحفظة بتترحّل من شهر للتاني (مش بتتصفّر). base = قيمة المحفظة (بتتعدّل يدوي)، end = قيمتها آخر الشهر
function _stockBase(k) { const r = _stockStore()[k]; return (r && r.base !== undefined && r.base !== '' && r.base !== null) ? parseNum(r.base) : null; }
function _stockCalc(k) {
  const st = _stockStore();
  const dep = x => _stockDeps(x).reduce((a, d) => a + parseNum(d.amt), 0);   // إيداعات متسجلة من النظام القديم
  let carried = 0;
  Object.keys(st).filter(x => /^\d{4}-\d{2}$/.test(x) && x < k).sort().forEach(x => {
    const b = _stockBase(x), e = _stockEnd(x);
    carried = e !== null ? e : (b !== null ? b : carried + dep(x));
  });
  const own = _stockBase(k), base = own !== null ? own : carried + dep(k), end = _stockEnd(k);
  const pl = end === null ? null : end - base;
  return { base, end, pl, manual: own !== null, pct: (pl !== null && base > 0) ? pl / base * 100 : null };
}
function _stockMonthLabel(k) { const [y, m] = k.split('-'); return (typeof ARABIC_MONTHS !== 'undefined' ? ARABIC_MONTHS[parseInt(m) - 1] : m) + ' ' + y; }
function _stockShift(k, d) { let [y, m] = k.split('-').map(Number); m += d; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + String(m).padStart(2, '0'); }
function stockNav(d) { _stockMonth = _stockShift(_stockMonth || currentMonth, d); renderStock(); }
function stockSetBase(val) {
  const k = _stockMonth || currentMonth, st = _stockStore(); if (!st[k]) st[k] = { dep: [], end: '' };
  if (String(val).trim() === '') delete st[k].base; else st[k].base = String(parseNum(val));
  autoSave(); renderStock();
}
function stockDelDep(i) {
  const k = _stockMonth || currentMonth, r = _stockStore()[k]; if (!r || !r.dep) return;
  r.dep.splice(i, 1); autoSave(); renderStock();
}
function stockSetEnd(val) {
  const k = _stockMonth || currentMonth, st = _stockStore(); if (!st[k]) st[k] = { dep: [], end: '' };
  st[k].end = String(val).trim() === '' ? '' : String(parseNum(val)); autoSave(); renderStock();
}
function _stockMoney(n, plus) { const a = Math.abs(n); return (n < 0 ? '-' : (plus && n > 0 ? '+' : '')) + fmt(Math.round(a * 100) / 100); }
function renderStock() {
  const grid = document.getElementById('walletsGrid'); if (!grid) return;
  if (!_stockMonth) _stockMonth = currentMonth;
  let card = document.getElementById('stockCard');
  if (!card) { card = document.createElement('div'); card.id = 'stockCard'; card.className = 'stock-card'; const sum = document.getElementById('walletsSummary'); grid.parentNode.insertBefore(card, sum || grid); }
  const k = _stockMonth, c = _stockCalc(k), deps = _stockDeps(k);
  const col = v => v === null ? 'var(--muted)' : v >= 0 ? 'var(--accent2)' : 'var(--danger)';
  const hist = _stockKeys().slice().reverse().map(x => {
    const h = _stockCalc(x); if (h.end === null && !h.manual && !_stockDeps(x).length) return '';
    return '<tr' + (x === k ? ' class="cur"' : '') + ' onclick="_stockMonth=\'' + x + '\';renderStock()"><td>' + _stockMonthLabel(x) + '</td><td>' + fmt(Math.round(h.base)) + '</td><td>' + (h.end === null ? '—' : fmt(Math.round(h.end))) + '</td><td style="color:' + col(h.pl) + ';font-weight:800">' + (h.pl === null ? '—' : _stockMoney(h.pl, true) + (h.pct !== null ? ' <small>(' + (h.pct >= 0 ? '+' : '') + h.pct.toFixed(1) + '%)</small>' : '')) + '</td></tr>';
  }).join('');
  const allK = _stockKeys(); let totPL = 0, lastEnd = null;
  allK.forEach(x => { const h = _stockCalc(x); if (h.pl !== null) totPL += h.pl; if (h.end !== null) lastEnd = h.end; });
  card.innerHTML =
    '<div class="stock-head"><div class="stock-title">💹 محفظة البورصة</div>' +
    '<div class="stock-nav"><button type="button" onclick="stockNav(-1)" aria-label="الشهر السابق">›</button><b>' + _stockMonthLabel(k) + '</b><button type="button" onclick="stockNav(1)" aria-label="الشهر التالي">‹</button></div></div>' +
    '<div class="stock-tiles">' +
      '<div class="stock-tile"><span>قيمة المحفظة</span><b>' + fmt(Math.round(c.base)) + '</b></div>' +
      '<div class="stock-tile"><span>آخر الشهر</span><b>' + (c.end === null ? '—' : fmt(Math.round(c.end))) + '</b></div>' +
      '<div class="stock-tile stock-pl" style="--c:' + col(c.pl) + '"><span>' + (c.pl === null ? 'ربح/خسارة الشهر' : c.pl >= 0 ? '📈 ربح الشهر' : '📉 خسارة الشهر') + '</span><b>' + (c.pl === null ? 'اكتب قيمة آخر الشهر' : _stockMoney(c.pl, true) + (c.pct !== null ? ' <small>(' + (c.pct >= 0 ? '+' : '') + c.pct.toFixed(1) + '%)</small>' : '')) + '</b></div>' +
    '</div>' +
    '<div class="stock-form">' +
    '<label class="stock-f" style="flex:1 1 140px"><span>💼 قيمة المحفظة</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="' + Math.round(c.base * 100) / 100 + '" onchange="stockSetBase(this.value)"></label>' +
    '<label class="stock-f" style="flex:1 1 140px"><span>💰 قيمتها آخر الشهر</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="' + (c.end === null ? '' : c.end) + '" placeholder="مثال: 120000" onchange="stockSetEnd(this.value)"></label></div>' +
    (deps.length ? '<div class="stock-deps">' + deps.map((d, i) => '<div class="stock-dep"><span>' + (parseNum(d.amt) >= 0 ? '⬆️ إيداع' : '⬇️ سحب') + (d.note ? ' · ' + esc(d.note) : '') + '<small> · ' + esc(d.date || '') + '</small></span><b style="color:' + (parseNum(d.amt) >= 0 ? 'var(--accent2)' : 'var(--danger)') + '">' + _stockMoney(parseNum(d.amt), true) + '</b><button type="button" onclick="stockDelDep(' + i + ')" aria-label="حذف">×</button></div>').join('') + '</div>' : '') +
    (hist ? '<div class="stock-hist"><div class="stock-hist-title">السجل الشهري <span>· إجمالي الربح/الخسارة <b style="color:' + col(totPL) + '">' + _stockMoney(totPL, true) + '</b>' + (lastEnd !== null ? ' · القيمة الحالية ' + fmt(Math.round(lastEnd)) : '') + '</span></div><div class="stock-tbl-wrap"><table class="stock-tbl"><thead><tr><th>الشهر</th><th>قيمة المحفظة</th><th>آخر الشهر</th><th>ربح/خسارة</th></tr></thead><tbody>' + hist + '</tbody></table></div></div>' : '');
}

function renderWallets() {
  try { renderStock(); } catch (e) { console.warn('stock', e); }
  const data = globalWallets;
  document.getElementById('walletsCount').textContent = data.length;
  const grid = document.getElementById('walletsGrid');
  // لو عدد المحافظ اتغيّر (إضافة/حذف) الأرقام بتتزحزح، فنقفل كل حاجة بدل ما تتفتح محفظة غلط
  if (_walletLastLen !== -1 && _walletLastLen !== data.length) { walletOpenSet.clear(); walletAddOpenSet.clear(); walletLogOpenSet.clear(); }
  _walletLastLen = data.length;

  // ملخص سريع فوق المحافظ
  let sum = document.getElementById('walletsSummary');
  if (!sum) { sum = document.createElement('div'); sum.id = 'walletsSummary'; grid.parentNode.insertBefore(sum, grid); }
  if (!data.length) { sum.innerHTML = ''; grid.innerHTML = `<div class="empty">${t('wallets_empty')}</div>`; return; }
  const totLimit = data.reduce((a, w) => a + parseNum(w.limit), 0), totUsed = data.reduce((a, w) => a + parseNum(w.used), 0), totAvail = totLimit - totUsed;
  sum.innerHTML = `<div class="ws-box"><span>إجمالي الحدود</span><b>${fmt(totLimit)} <small>${t('wallets_currency')}</small></b></div>
    <div class="ws-box ws-avail"><span>المتاح للاستخدام</span><b style="color:${totAvail < 0 ? 'var(--danger)' : 'var(--accent2)'}">${fmt(totAvail)} <small>${t('wallets_currency')}</small></b></div>`;

  const search = (document.getElementById('walletsSearch')?.value || '').toLowerCase();
  const focusSnap = _saveFocus('#walletsGrid');

  grid.innerHTML = '';
  let shownAny = false;
  data.forEach((w, i) => {
    if (search && !(w.name || '').toLowerCase().includes(search) && !(w.phone || '').toLowerCase().includes(search) && !(w.mobile || '').toLowerCase().includes(search)) return;
    shownAny = true;
    const limit = parseNum(w.limit);
    const used = parseNum(w.used);
    const avail = limit - used;
    const pct = limit > 0 ? Math.min(100, used/limit*100) : 0;
    const color = pct > 80 ? 'var(--danger)' : pct > 50 ? 'var(--accent3)' : 'var(--accent)';
    const entries = w.entries || [];
    const cls = ['item-card', 'wcard'];
    if (walletOpenSet.has(i)) cls.push('w-open'); if (walletAddOpenSet.has(i)) cls.push('w-add-open'); if (walletLogOpenSet.has(i)) cls.push('w-log-open');

    const div = document.createElement('div');
    div.className = cls.join(' ');
    div.dataset.dragIdx = i;
    finStyle(div, color);
    div.innerHTML = `
      <div class="wc-head" onclick="walletToggle(${i},'open')">
        <input type="checkbox" class="wc-sel" ${selectedWallets.has(i)?'checked':''} onclick="event.stopPropagation()" onchange="toggleWalletSelect(${i})" title="${t('wallets_compare_title')}">
        <div class="wc-main">
          <div class="wc-name">${esc(w.name || 'محفظة بدون اسم')}</div>
          <div class="wc-sub">${t('wallets_used')} <b>${fmt(used)}</b> / <b>${fmt(limit)}</b> ${t('wallets_currency')}</div>
        </div>
        <div class="wc-avail"><small>${t('wallets_available')}</small><b style="color:${avail < 0 ? 'var(--danger)' : 'var(--accent2)'}">${fmt(avail)}</b></div>
        <span class="drag-handle" title="اسحب لإعادة الترتيب" onclick="event.stopPropagation()">⠿</span>
        <button type="button" class="wc-menu-btn" aria-label="المزيد" aria-haspopup="menu" onclick="walletMenu(${i},event)">⋮</button>
        <span class="wc-chev" aria-hidden="true">▾</span>
      </div>
      <div class="wc-bar"><div class="progress-wrap"><div class="progress-bar" style="width:${pct.toFixed(0)}%;background:${color}"></div></div><span style="color:${color}">${pct.toFixed(0)}%</span></div>

      <div class="wc-quick" onclick="event.stopPropagation()">
        <input id="wqamt-${i}" class="cell-input" type="number" lang="en" inputmode="decimal" placeholder="💵 مبلغ جديد" onkeydown="if(event.key==='Enter'){walletQuickAdd(${i})}">
        <input id="wqname-${i}" class="cell-input" placeholder="${t('wallets_desc_placeholder')}" onkeydown="if(event.key==='Enter'){walletQuickAdd(${i})}">
        <button type="button" class="wc-quick-btn" onclick="walletQuickAdd(${i})" aria-label="إضافة حركة">+ إضافة</button>
      </div>

      <div class="wc-details"><div class="wc-inner">
        <div class="wc-fields">
          <label class="wc-f wc-f-wide"><span>اسم المحفظة</span>
            <input id="wname-input-${i}" class="cell-input" value="${esc(w.name)}" placeholder="${t('wallets_name_placeholder')}" onchange="updateWallet(${i},'name',this.value)"></label>
          <label class="wc-f"><span>📱 رقم الموبايل</span>
            <input class="cell-input" type="tel" lang="en" value="${esc(w.mobile||'')}" placeholder="01xxxxxxxxx" dir="ltr" onchange="updateWallet(${i},'mobile',this.value)"></label>
          <label class="wc-f"><span>${t('wallets_limit_label')} (${t('wallets_currency')})</span>
            <input class="cell-input" type="number" lang="en" value="${w.limit||''}" placeholder="200000" inputmode="decimal" onchange="updateWallet(${i},'limit',this.value)"></label>
          <label class="wc-f"><span>🎁 نسبة النقاط %</span>
            <input class="cell-input" type="number" lang="en" step="0.1" value="${w.pointsPct||''}" placeholder="مثال: 1" inputmode="decimal" onchange="updateWallet(${i},'pointsPct',this.value)"></label>
          ${parseNum(w.pointsPct) !== 0 ? `
          <div class="wc-f wc-points">
            <span class="cc-stat">= <b style="color:${parseNum(w.pointsPct)<0?'var(--danger)':'var(--accent3)'}">${used * parseNum(w.pointsPct) / 100 < 0 ? '-' : ''}${fmt(Math.abs(used * parseNum(w.pointsPct) / 100))}</b> ${t('wallets_currency')}</span>
            <label class="wc-redeem"><input type="checkbox" ${w.pointsRedeemed?'checked':''} onchange="updateWallet(${i},'pointsRedeemed',this.checked)">
              <span style="color:${w.pointsRedeemed?'var(--accent2)':'var(--muted)'}">${w.pointsRedeemed?'✅ استفدت':'⏳ لسه'}</span></label>
          </div>` : ''}
        </div>

        <div class="wc-actions">
          <button type="button" class="wc-act wc-act-add" onclick="walletToggle(${i},'add')"><span class="wc-act-plus">＋</span> إضافة حركة</button>
          <button type="button" class="wc-act wc-act-log" onclick="walletToggle(${i},'log')">🧾 سجل الحركات${entries.length ? ` <em>(${entries.length})</em>` : ''}</button>
        </div>

        <div class="wc-add">
          <div class="wc-add-lbl">${t('wallets_add_used_amount')}</div>
          <div class="wc-add-row">
            <input id="wname-${i}" class="cell-input" placeholder="${t('wallets_desc_placeholder')}" onkeydown="if(event.key==='Enter'){document.getElementById('wamt-${i}').focus();}">
            <input id="wamt-${i}" class="cell-input" type="number" lang="en" placeholder="${t('wallets_amount_placeholder')}" inputmode="decimal" onkeydown="if(event.key==='Enter'){addWalletEntry(${i});}">
            <button type="button" class="wc-add-btn" onclick="addWalletEntry(${i})">${t('common_add')}</button>
          </div>
        </div>

        <div class="wc-log">
          <div id="wentries-${i}" class="wallet-days">
            ${entries.length ? renderWalletEntriesGrouped(entries, i, color) : `<div style="text-align:center;padding:10px;color:var(--muted);font-size:0.78rem">${t('wallets_no_items')}</div>`}
          </div>
          <div class="wc-total">${t('wallets_total_movements')} <b>${fmt(entries.reduce((s,e)=>s+parseNum(e.amt),0))}</b> ${t('wallets_currency')}</div>
        </div>
      </div></div>
    `;
    grid.appendChild(div);
  });
  if (!shownAny) grid.innerHTML = `<div class="empty">🔍 لا توجد نتائج مطابقة</div>`;
  updateSummary();

  // استعادة الـ scroll والـ focus
  _restoreFocus(focusSnap, document.getElementById('walletsGrid'));
}

function updateWallet(i, field, val) { globalWallets[i][field] = val; saveWallets(); renderWallets(); }
function deleteWallet(i) {
  if (confirm(t('wallets_delete_confirm'))) { globalWallets.splice(i,1); saveWallets(); renderWallets(); }
}

function addWalletEntry(i) {
  const nameEl = document.getElementById('wname-' + i);
  const amtEl = document.getElementById('wamt-' + i);
  const amt = parseNum(amtEl.value);
  if (!amt || amt <= 0) { toast(t('wallets_invalid_amount')); return; }
  const w = globalWallets[i];
  if (!w.entries) w.entries = [];
  const stamp = _nowStamp();
  w.entries.push({ name: nameEl.value.trim() || t('wallets_no_desc'), amt: amt, date: stamp.date, time: stamp.time });
  w.used = w.entries.reduce((s,e) => s + parseNum(e.amt), 0);
  nameEl.value = ''; amtEl.value = '';
  saveWallets(); renderWallets();
  toast(t('wallets_added'));
}

function delWalletEntry(i, ei) {
  const w = globalWallets[i];
  if (!w.entries) return;
  w.entries.splice(ei, 1);
  w.used = w.entries.reduce((s,e) => s + parseNum(e.amt), 0);
  saveWallets(); renderWallets();
}

function resetWalletUsed(i) {
  if (!confirm('تصفير كل البنود في هذه المحفظة؟')) return;
  const w = globalWallets[i];
  w.used = 0; w.entries = []; w.payHistory = [];
  saveWallets(); renderWallets();
  toast('🔄 تم التصفير');
}

function resetAllWallets() {
  if (!globalWallets || !globalWallets.length) return;
  if (!confirm('تصفير كل البنود في كل المحافظ؟')) return;
  globalWallets.forEach(w => { w.used = 0; w.entries = []; w.payHistory = []; });
  saveWallets(); renderWallets();
  toast('🔄 تم تصفير كل المحافظ');
}

// ══════════════════════════════════════════
// DEBTS (with partial payment modal)
// ══════════════════════════════════════════
let currentDebtIdx = -1;
let debtUnpaidFilter = false;

// ══ [FIX] مصدر واحد للحقيقة في حسابات المديونية ══
// المسدد = paidBase (رصيد افتتاحي/تعديل يدوي) + مجموع كل دفعات payHistory
// المتبقي = الإجمالي - المسدد   (بيتحسب دايمًا، مبقاش بيعتمد على رقم مخزّن ممكن يبوظ)
// ══ [AUTO] وضع الأقساط التلقائي ══
// لو القسط الشهري + عدد الأقساط الكلي موجودين: الإجمالي = العدد × القسط، والمتبقي/الأقساط المتبقية/النسبة كلها بتتحسب.
// المدخلات الوحيدة: القسط الشهري • عدد الأقساط الكلي • عدد الأقساط المدفوعة (+ أي سداد بيتسجل من زر "سداد جزئي").
function isDebtAuto(d) { return parseNum(d.installmentsTotal) > 0 && parseNum(d.monthly) > 0; }
function getDebtTotal(d) {
  return isDebtAuto(d) ? _r2(parseNum(d.installmentsTotal) * parseNum(d.monthly)) : parseNum(d.totalDebt || d.total);
}
const DEBT_EPS = 0.5; // سماحية جنيه/نص جنيه لكسور آخر قسط
function _debtSumPayments(d) {
  return (d.payHistory || []).reduce((s, h) => s + parseNum(h.amount), 0);
}
function _debtInitBase(d) {
  // ترحيل تلقائي للبيانات القديمة: نحفظ المتبقي القديم كما هو بالظبط عن طريق paidBase
  if (d.paidBase !== undefined) return;
  const total = getDebtTotal(d);
  const rem = (d.remaining !== undefined && d.remaining !== '') ? parseNum(d.remaining) : total;
  d.paidBase = _r2(total - rem - _debtSumPayments(d));
}
function getDebtPaidTotal(d) {
  _debtInitBase(d);
  return _r2(_debtSumPayments(d) + parseNum(d.paidBase));
}
function getDebtRemaining(d) {
  const total = getDebtTotal(d);
  return Math.max(0, _r2(total - getDebtPaidTotal(d)));
}
function recalcDebt(d) {
  d.remaining = getDebtRemaining(d);
  const total = getDebtTotal(d);
  d.paid = total > 0 && d.remaining <= DEBT_EPS;
  if (isDebtAuto(d)) {   // نخلي الحقول المخزّنة متزامنة (بتُقرأ في الملخصات والتصدير والتنبيهات)
    d.totalDebt = total;
    d.installments = d.remaining <= DEBT_EPS ? 0 : Math.ceil(d.remaining / parseNum(d.monthly) - 0.01);
  }
  return d.remaining;
}
// هل قسط الشهر ده اتدفع بالكامل؟ (دفعة جزئية أقل من القسط = لسه "لم يسدد")
function isDebtMonthPaid(d, key) {
  key = key || getCurrentMonthKey();
  if (d.paid) return true;
  const total = getDebtTotal(d);
  if (total > 0 && getDebtRemaining(d) <= DEBT_EPS) return true;
  const paid = parseNum((d.monthlyPaid || {})[key]);
  if (paid <= 0) return false;
  const monthly = parseNum(d.monthly);
  return monthly > 0 ? paid >= monthly - 0.01 : true;
}
// هل الأقساط المتبقية × القسط متطابقة مع المتبقي؟ (آخر قسط ممكن يكون أصغر، فالمقبول: (n-1)×القسط < المتبقي ≤ n×القسط)
function getDebtConsistency(d) {
  const inst = parseNum(d.installments), m = parseNum(d.monthly);
  const total = getDebtTotal(d);
  if (isDebtAuto(d) || inst <= 0 || m <= 0 || total <= 0) return { ok: true };   // في الوضع التلقائي مفيش تعارض بالتصميم
  const rem = getDebtRemaining(d), exp = _r2(inst * m), tol = Math.max(1, m * 0.01);
  return { ok: rem <= exp + tol && rem > (inst - 1) * m - tol, exp, rem, inst, m };
}
// حل التعارض (1): اعتمد الأقساط → المسدد ثابت، والإجمالي = المسدد + (الأقساط × القسط)
function debtSyncByInstallments(i) {
  const d = getData().debts[i]; if (!d) return;
  _debtInitBase(d);
  d.totalDebt = _r2(getDebtPaidTotal(d) + parseNum(d.installments) * parseNum(d.monthly));
  recalcDebt(d); refreshDebtViews();
  toast('🔗 تمت المزامنة: المتبقي = ' + fmt(getDebtRemaining(d)) + ' ج.م');
}
// حل التعارض (2): اعتمد المتبقي → عدد الأقساط = المتبقي ÷ القسط (تقريب لأعلى)
function debtSyncByRemaining(i) {
  const d = getData().debts[i]; if (!d) return;
  const m = parseNum(d.monthly), rem = getDebtRemaining(d);
  d.installments = m > 0 ? (rem <= DEBT_EPS ? 0 : Math.ceil(rem / m - 0.01)) : d.installments;
  refreshDebtViews();
  toast('🔗 تمت المزامنة: ' + d.installments + ' قسط متبقي');
}
// إعادة رسم كل الأماكن اللي بتعتمد على المديونيات + الحفظ (localStorage + Firebase)
function refreshDebtViews() {
  autoSave();
  renderDebts();
  renderFinishedDebts();
  if (typeof updateDueNotifBadge === 'function') updateDueNotifBadge();
  if (document.getElementById('dueContent') && typeof renderDueDates === 'function') renderDueDates();
}
// لما نمسح عنصر بالـ splice الترقيم بيتزحلق → نظبط التحديد وحالة الفتح
function _debtIdxRemoved(i) {
  selectedDebtCards.clear();
  const shifted = [...debtOpenSet].filter(x => x !== i).map(x => x > i ? x - 1 : x);
  debtOpenSet.clear(); shifted.forEach(x => debtOpenSet.add(x));
}

function toggleDebtUnpaidFilter() {
  debtUnpaidFilter = !debtUnpaidFilter;
  const btn = document.getElementById('debtUnpaidBtn');
  if (btn) {
    if (debtUnpaidFilter) {
      btn.style.background = '#fdf0ec';
      btn.style.color = '#922b18';
      btn.style.borderColor = '#fecaca';
    } else {
      btn.style.background = 'var(--surface)';
      btn.style.color = 'var(--text2)';
      btn.style.borderColor = 'var(--border2)';
    }
  }
  renderDebts();
}

function addDebt() {
  getData().debts.push({ name: '', monthly: '', totalDebt: '', remaining: '', installments: '', dueDay: '', paid: false, payHistory: [], paidBase: 0, monthlyPaid: {}, createdAt: new Date().toISOString() });
  refreshDebtViews();
}

function renderDebts() {
  const data = getData().debts;
  const search = (document.getElementById('debtsSearch')?.value || '').toLowerCase();
  document.getElementById('debtsCount').textContent = data.length;
  const grid = document.getElementById('debtsGrid');

  const focusSnap = _saveFocus('#debtsGrid');

  grid.innerHTML = '';
  let totalMonthly = 0;
  let shown = 0;

  getSortedIndices(data, getSortMode('debts'), 'dueDay').forEach((i) => {
    const d = data[i];
    const monthly = parseNum(d.monthly);
    // الأهم: لو d.remaining موجودة (حتى لو صفر)، نستخدمها. لو مش موجودة، نرجع لـ totalDebt
    const remaining = getDebtRemaining(d);   // [FIX] محسوب من الدفعات مش رقم مخزّن
    totalMonthly += monthly;

    if (search && !(d.name || '').toLowerCase().includes(search)) return;

    // فلتر "لم يسدد": يُظهر بس اللي لم يسددوا قسط الشهر الحالي
    if (debtUnpaidFilter && isDebtMonthPaid(d, getCurrentMonthKey())) return;   // [FIX] القسط كامل فقط
    shown++;
    const totalDebt = getDebtTotal(d);
    const paidAmt = _r2(totalDebt - remaining);
    const paidPct = totalDebt > 0 ? Math.min(100, Math.max(0, (paidAmt / totalDebt) * 100)) : 0;
    const isOpen = debtOpenSet.has(i);

    // الأقساط المتبقية: القيمة المكتوبة يدويًا لو موجودة، وإلا بتتحسب (المتبقي ÷ القسط)
    const auto = isDebtAuto(d);
    const instLeft = auto ? (remaining <= DEBT_EPS ? 0 : Math.ceil(remaining / monthly - 0.01)) : parseNum(d.installments) > 0 ? parseNum(d.installments) : (monthly > 0 && remaining > 0 ? Math.ceil(remaining / monthly - 0.01) : 0);

    // ── حالة الشهر الحالي: مسدد (أخضر) / سداد جزئي (برتقالي) / لم يسدد (أحمر) ──
    const curKey = getCurrentMonthKey();
    const curLabel = getMonthLabel(curKey);
    const paidThisMonth = isDebtMonthPaid(d, curKey);
    const paidMonthAmt = parseNum((d.monthlyPaid || {})[curKey]);
    const st = paidThisMonth ? 'paid' : (paidMonthAmt > 0 ? 'partial' : 'due');
    const stText = st === 'paid' ? `✅ ${curLabel} مسدد`
                 : st === 'partial' ? `🟡 ${curLabel}: مسدد ${fmt(paidMonthAmt)} من ${fmt(monthly)}`
                 : `⏳ ${curLabel} لم يُسدَّد`;

    const paidCnt = auto ? Math.min(parseNum(d.installmentsTotal), Math.floor(getDebtPaidTotal(d) / monthly + 0.0001)) : '';
    const loan = parseNum(d.loanAmount);
    const hintHtml = auto && loan > 0 && totalDebt > loan
      ? `<div class="debt-hint debt-f-full">💡 هتدفع في المجمل <b>${fmt(totalDebt)}</b> مقابل قرض <b>${fmt(loan)}</b> ← فوائد ورسوم <b>${fmt(_r2(totalDebt - loan))}</b></div>` : '';
    const cons = getDebtConsistency(d);
    const warnHtml = cons.ok ? '' : `<div class="debt-warn" onclick="event.stopPropagation()">
        <div>⚠️ تعارض: المتبقي <b>${fmt(cons.rem)}</b> لكن ${fmt(cons.inst)} قسط × ${fmt(cons.m)} = <b>${fmt(cons.exp)}</b></div>
        <div class="debt-warn-btns"><button onclick="debtSyncByInstallments(${i})">اعتمد الأقساط</button><button onclick="debtSyncByRemaining(${i})">اعتمد المتبقي</button></div>
      </div>`;

    const div = document.createElement('div');
    div.className = 'item-card cc-card debt-card debt-st-' + st + (isOpen ? ' cc-open' : '');
    div.id = 'debt-card-' + i;
    div.dataset.dragIdx = i;
    div.onclick = (ev) => toggleDebtCard(i, ev);
    div.innerHTML = `
      <div class="cc-head">
        <input type="checkbox" id="debt-sel-head-${i}" ${selectedDebtCards.has(i)?'checked':''} onclick="event.stopPropagation()" onchange="toggleDebtCardSelect(${i})" style="width:18px;height:18px;accent-color:var(--danger);cursor:pointer;flex-shrink:0;margin-left:8px;margin-top:2px" title="تحديد">
        ${_bankBadge(d.name)}<div class="cc-head-main">
          <div class="cc-title">${esc(d.name) || 'بدون اسم'}</div>
          <div class="cc-sub"><span class="debt-badge">${stText}</span></div>
        </div>
        <span class="cc-chevron">▼</span>
      </div>
      <div class="debt-figures">
        <div class="debt-fig debt-fig-main"><span>المتبقي</span><b>${fmt(remaining)}<small> ج.م</small></b></div>
        <div class="debt-fig"><span>القسط الشهري</span><b>${fmt(monthly)}</b></div>
        <div class="debt-fig"><span>الإجمالي</span><b>${fmt(totalDebt)}</b></div>
      </div>
      ${totalDebt>0 ? `<div class="debt-progress" role="progressbar" aria-valuenow="${paidPct.toFixed(0)}" aria-valuemin="0" aria-valuemax="100"><div class="debt-progress-bar" style="width:${paidPct.toFixed(0)}%"></div></div>
      <div class="debt-progress-cap"><span>${paidPct.toFixed(0)}% مسدد (${fmt(paidAmt)})</span><span>${instLeft>0 ? instLeft+' قسط متبقي' : ''}</span></div>` : ''}
      ${d.dueDay ? `<div class="debt-meta">📅 يوم الاستحقاق: ${esc(String(d.dueDay))} من كل شهر</div>` : ''}
      ${warnHtml}
      <div class="debt-actions" onclick="event.stopPropagation()">
        <button class="debt-act debt-act-pay" onclick="openDebtModal(${i})">💳 سداد جزئي</button>
        <button class="debt-act" onclick="toggleDebtCard(${i}, event)">✏️ تعديل</button>
        <button class="debt-act debt-act-del" onclick="deleteDebt(${i})" title="حذف" aria-label="حذف">🗑</button>
      </div>
      <div class="cc-body">
        <div class="cc-body-inner" onclick="event.stopPropagation()">
          <div class="debt-form">
            <label class="debt-f debt-f-full"><span>البيان</span><input class="cell-input" value="${esc(d.name)}" placeholder="اسم القسط" onchange="updateDebt(${i},'name',this.value)"></label>
            <label class="debt-f"><span>القسط الشهري</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="${d.monthly}" placeholder="0" onchange="updateDebt(${i},'monthly',this.value)"></label>
            <label class="debt-f"><span>عدد الأقساط الكلي</span><input class="cell-input" type="number" lang="en" inputmode="numeric" value="${d.installmentsTotal||''}" placeholder="مثال: 84" onchange="updateDebt(${i},'installmentsTotal',this.value)"></label>
            <label class="debt-f"><span>أقساط مدفوعة</span><input class="cell-input" type="number" lang="en" inputmode="numeric" value="${paidCnt}" ${auto?'':'disabled'} placeholder="${auto?'0':'حدد العدد الكلي'}" onchange="updateDebt(${i},'installmentsPaid',this.value)"></label>
            <label class="debt-f"><span>أصل القرض (اختياري)</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="${d.loanAmount||''}" placeholder="0" onchange="updateDebt(${i},'loanAmount',this.value)"></label>
            ${hintHtml}
            <label class="debt-f"><span>إجمالي المديونية${auto?' · تلقائي':''}</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="${totalDebt||''}" ${auto?'readonly':''} placeholder="0" onchange="updateDebt(${i},'totalDebt',this.value)"></label>
            <label class="debt-f"><span>المسدد${auto?' · تلقائي':''}</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="${getDebtPaidTotal(d)}" ${auto?'readonly':''} placeholder="0" onchange="updateDebt(${i},'paidTotal',this.value)"></label>
            <label class="debt-f"><span>المتبقي الآن · تلقائي</span><input class="cell-input" type="number" lang="en" value="${remaining}" readonly></label>
            <label class="debt-f"><span>الأقساط المتبقية${auto?' · تلقائي':''}</span><input class="cell-input" type="number" lang="en" inputmode="numeric" value="${auto?instLeft:d.installments}" ${auto?'readonly':''} placeholder="0" onchange="updateDebt(${i},'installments',this.value)"></label>
            <label class="debt-f"><span>يوم الاستحقاق</span><input class="cell-input" type="number" lang="en" inputmode="numeric" value="${d.dueDay}" placeholder="يوم" onchange="updateDebt(${i},'dueDay',this.value)"></label>
            <label class="debt-f debt-f-full"><span>🔔 التنبيه قبل الاستحقاق</span>
              <select class="cell-input" onchange="updateDebt(${i},'alertDays',parseInt(this.value))">
                <option value="1" ${debtAlertDays(d)===1?'selected':''}>يوم عمل واحد</option>
                <option value="2" ${debtAlertDays(d)===2?'selected':''}>يومين عمل</option>
                <option value="3" ${debtAlertDays(d)===3?'selected':''}>3 أيام عمل</option>
              </select>
            </label>
          </div>
          <div class="cc-row" style="align-items:center">
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;flex:1">
              <input type="checkbox" ${d.autoBudget?'checked':''} onchange="updateDebt(${i},'autoBudget',this.checked)" style="width:17px;height:17px;accent-color:var(--accent2);cursor:pointer">
              <span style="font-size:0.76rem;font-weight:700;color:var(--text2)">🔁 يُضاف تلقائيًا كمصروف بالميزانية كل شهر</span>
            </label>
          </div>
          ${d.autoBudget ? `<div class="cc-row"><span class="cc-row-label">تصنيف المصروف</span>
            <select class="cell-input" onchange="updateDebt(${i},'autoBudgetCat',this.value)" style="max-width:160px">
              ${(typeof BGT_CATS !== 'undefined' ? BGT_CATS : []).map(c => `<option value="${c.k}" ${d.autoBudgetCat===c.k?'selected':''}>${esc(c.n)}</option>`).join('')}
            </select>
          </div>` : ''}
        </div>
      </div>
    `;
    grid.appendChild(div);
  });

  if (!data.length) {
    grid.innerHTML = '<div class="empty">لا توجد مديونيات. اضغط + لإضافة مديونية جديدة</div>';
  } else if (!shown) {
    grid.innerHTML = '<div class="empty">كل الأقساط مسددة لهذا الشهر 🎉</div>';
  }

  document.getElementById('dTotal-monthly').textContent = fmt(totalMonthly);
  updateSummary();
  updateStickyBars();
  updateDebtSelectBar();

  _restoreFocus(focusSnap, grid);
}

function renderFinishedDebts() {
  const dd = getData();
  if (!dd.finishedDebts) dd.finishedDebts = [];
  const el = document.getElementById('finishedDebtsBody');
  const card = document.getElementById('finishedDebtsCard');
  if (!el || !card) return;
  if (!dd.finishedDebts.length) { card.style.display = 'none'; return; }
  card.style.display = '';
  document.getElementById('finishedDebtsCount').textContent = dd.finishedDebts.length;
  el.innerHTML = '';
  dd.finishedDebts.forEach((d, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td data-label="البيان" style="border-right:3px solid #10b981">
        <div style="font-weight:700">${esc(d.name)}</div>
        <div style="font-size:0.68rem;color:var(--text2);margin-top:2px">✅ انتهى في ${d.finishedDate||'—'}</div>
      </td>
      <td data-label="القسط الشهري" style="color:var(--muted)">${fmt(parseNum(d.monthly))} ج.م</td>
      <td data-label="إجمالي المديونية" style="font-weight:800">${fmt(parseNum(d.totalDebt))} ج.م</td>
      <td data-label="عدد الدفعات" style="color:var(--muted)">${(d.payHistory||[]).length} دفعة</td>
      <td>
        <button class="btn-danger-sm" onclick="restoreDebt(${i})" title="استعادة" style="color:var(--accent)">↩</button>
        <button class="btn-danger-sm" onclick="deleteFinishedDebt(${i})">🗑</button>
      </td>`;
    el.appendChild(tr);
  });
}
function restoreDebt(i) {
  const dd = getData();
  if (!dd.finishedDebts) return;
  const d = dd.finishedDebts.splice(i, 1)[0];
  // [FIX] استعادة = المتبقي يرجع للإجمالي، مع الحفاظ على سجل الدفعات، وتصفير حالة الشهور
  d.paidBase = _r2(-_debtSumPayments(d));
  d.monthlyPaid = {};
  recalcDebt(d);
  dd.debts.push(d);
  refreshDebtViews();
  toast('↩ تم استعادة المديونية');
}
function deleteFinishedDebt(i) {
  if (!confirm('هل تريد حذف هذه المديونية نهائياً؟')) return;
  const dd = getData();
  dd.finishedDebts.splice(i, 1);
  autoSave(); renderFinishedDebts();
}

// أسماء الشهور العربية
const ARABIC_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
}
function getMonthLabel(key) {
  if (!key) return '';
  const [y, m] = key.split('-');
  return `${ARABIC_MONTHS[parseInt(m)-1]} ${y}`;
}

let _installPayCount = 1;

function setInstallCount(n) {
  _installPayCount = n;
  ['installPayBtn1','installPayBtn2','installPayBtnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  if (n === 1) document.getElementById('installPayBtn1').classList.add('active');
  else if (n === 2) document.getElementById('installPayBtn2').classList.add('active');
  else document.getElementById('installPayBtnCustom').classList.add('active');

  const d = getData().debts[currentDebtIdx];
  const monthly = parseNum(d.monthly);
  if (n > 0 && monthly > 0) {
    document.getElementById('debtPayInput').value = monthly * n;
  } else {
    document.getElementById('debtPayInput').value = '';
  }
  calcDebtPay();
}

function quickPayDebtsBulk(idxs) {
  // سداد القسط المستحق فعليًا (بعد خصم أي دفعة جزئية) لكل قسط في المجموعة — بنفس مسار السداد الفردي (confirmDebtPay)
  const d = getData();
  const today = new Date();
  const sortedIdxs = [...idxs].sort((a,b) => b - a);   // تنازليًا عشان الـ splice ما يزحلقش الترقيم
  const plan = [];
  sortedIdxs.forEach(idx => {
    const debt = d.debts[idx]; if (!debt) return;
    const nd = getDebtNextDue(debt, today);
    const amt = (nd && nd.amount > 0) ? nd.amount : parseNum(debt.monthly);
    plan.push({ idx, name: debt.name || 'قسط', amt });
  });
  const payable = plan.filter(x => x.amt > 0), skipped = plan.filter(x => !(x.amt > 0)).map(x => x.name);
  if (!payable.length) { toast('⚠️ مفيش قسط شهري محدد للسداد'); return; }
  const total = _r2(payable.reduce((a, x) => a + x.amt, 0));
  if (payable.length > 1 && !confirm(`سداد ${payable.length} أقساط (${payable.map(x => x.name).join('، ')}) بإجمالي ${fmt(total)} ج.م؟`)) return;
  _liveHaptic(16);
  payable.forEach(x => {
    currentDebtIdx = x.idx;
    document.getElementById('debtPayInput').value = x.amt;
    confirmDebtPay();
  });
  closeDebtModal();
  _dueRefreshOpen();
  toast(`✅ اتسدد ${payable.length} ${payable.length > 1 ? 'أقساط' : 'قسط'} · ${fmt(total)} ج.م` + (skipped.length ? ` — تخطينا (${skipped.join('، ')}) لأن مفيهاش قسط شهري` : ''));
}
// تحديث قايمة المواعيد في مكانها (من غير قفل/فتح ولا رجوع التمرير لفوق) + البادج + الصفحة
function _dueRefreshOpen() {
  try {
    updateDueNotifBadge();
    const dd = document.getElementById('dueDropdown');
    if (dd && dd.style.display !== 'none') {
      const c = document.getElementById('dueDropContent');
      const s1 = dd.scrollTop, s2 = c ? c.scrollTop : 0;
      renderDueDropdownContent();
      dd.scrollTop = s1; if (c) c.scrollTop = s2;
    }
    if (document.getElementById('dueContent')) renderDueDates();
  } catch (e) { console.warn('[due] refresh failed', e); }
}
// زرار الإجراء الموحّد لأي مجموعة تنبيه (قسط / فيزا / شهادة / تذكير) — بيستخدمه الصف العاجل والصف العادي
function _dueActionBtn(it, variant) {
  const urg = variant === 'ur';
  const base = urg ? 'ur-btn' : 'due-act';
  const n = it.count || 1;
  const stop = 'event.stopPropagation();';
  if (it.custom) {
    return it.done
      ? `<button class="${base} muted" onclick="${stop}deleteCustomReminder('${it.customId}')">🗑️ حذف</button>`
      : `<button class="${base} custom" onclick="${stop}markReminderDoneToday('${it.customId}')">✅ تم</button>`;
  }
  if (it.type === '📋 قسط' && !it.done && it.debtIdxs && it.debtIdxs.length) {
    return it.debtIdxs.length > 1
      ? `<button class="${base} pay all" onclick="${stop}quickPayDebtsBulk(${JSON.stringify(it.debtIdxs)})">💳 سداد الكل <b>${it.debtIdxs.length}</b></button>`
      : `<button class="${base} pay" onclick="${stop}closeDueDropdown();openDebtModal(${it.debtIdxs[0]})">💳 سداد</button>`;
  }
  if (it.carryKey) return `<button class="${base} pay" onclick="${stop}payVisaCarry('${it.carryKey}',${it.carryIdx})">💳 سداد بالكامل</button>`;
  if (it.type === '💳 فيزا' && !it.done && it.visaIdxs && it.visaIdxs.length) {
    return `<button class="${base} pay${it.visaIdxs.length > 1 ? ' all' : ''}" onclick="${stop}payVisaFull(${JSON.stringify(it.visaIdxs)})">💳 ${it.visaIdxs.length > 1 ? 'سداد الكل <b>' + it.visaIdxs.length + '</b>' : 'سداد بالكامل'}</button>`;
  }
  if (it.type === '🏦 عائد شهادة' && it.certIdxs && it.certIdxs.length) {
    return it.done
      ? `<button class="${base} muted" onclick="${stop}toggleCertReceived(${JSON.stringify(it.certIdxs)})">↩️ إلغاء</button>`
      : `<button class="${base} recv${it.certIdxs.length > 1 ? ' all' : ''}" onclick="${stop}toggleCertReceived(${JSON.stringify(it.certIdxs)})">✅ ${it.certIdxs.length > 1 ? 'استلمت الكل <b>' + it.certIdxs.length + '</b>' : 'استلمت'}</button>`;
  }
  return '';
}
function payVisaFull(idxOrArr) {
  _liveHaptic(16);
  // بيسدد المديونية بالكامل لكرت (أو أكتر) الفيزا: بيخلي المسدد = المطلوب و paid = true،
  // وده بينعكس فورًا في صفحة الفيزا وفي التنبيهات لأن كلهم بيقروا من نفس الداتا
  const idxs = Array.isArray(idxOrArr) ? idxOrArr : [idxOrArr];
  const d = getData();
  if (idxs.length > 1) {
    const tot = _r2(idxs.reduce((a, i) => a + (d.visa[i] ? Math.max(0, parseNum(d.visa[i].required) - parseNum(d.visa[i].paidAmount)) : 0), 0));
    if (!confirm(`سداد ${idxs.length} بطاقات بالكامل بإجمالي ${fmt(tot)} ج.م؟`)) return;
  }
  idxs.forEach(i => {
    const v = d.visa[i]; if (!v) return;
    const req = parseNum(v.required);
    v.paidAmount = req.toFixed(2);
    v.payPct = 100;
    v.paid = true;
  });
  autoSave();
  renderVisa();
  renderDueDates();
  _dueRefreshOpen();
  updateDueNotifBadge();
  toast(idxs.length > 1 ? `✅ اتسدد ${idxs.length} فيزا بالكامل` : '✅ اتسددت الفيزا بالكامل');
}
function _renderDebtMonthStatus(d) {
  const statusEl = document.getElementById('debtCurrentMonthStatus');
  if (!statusEl) return;
  const curKey = getCurrentMonthKey();
  const curLabel = getMonthLabel(curKey);
  const monthly = parseNum(d.monthly);
  const paidAmt = parseNum((d.monthlyPaid || {})[curKey]);
  if (isDebtMonthPaid(d, curKey)) {
    statusEl.style.background = 'rgba(16,185,129,0.1)';
    statusEl.style.borderColor = '#10b981';
    statusEl.style.color = 'var(--text2)';
    statusEl.innerHTML = `\u2705 قسط <strong>${curLabel}</strong> مسدد بالكامل (${fmt(paidAmt)} ج.م)`;
  } else if (paidAmt > 0) {
    statusEl.style.background = 'rgba(217,119,6,0.08)';
    statusEl.style.borderColor = '#f0d090';
    statusEl.style.color = '#92600a';
    statusEl.innerHTML = `\uD83D\uDFE1 قسط <strong>${curLabel}</strong> مسدد جزئيًا: ${fmt(paidAmt)} من ${fmt(monthly)} ج.م (باقي ${fmt(Math.max(0, monthly - paidAmt))})`;
  } else {
    statusEl.style.background = 'rgba(220,38,38,0.07)';
    statusEl.style.borderColor = '#e8b0a0';
    statusEl.style.color = '#b91c1c';
    statusEl.innerHTML = `\u23F3 قسط <strong>${curLabel}</strong> لم يُسدَّد بعد`;
  }
}
function _renderDebtModalInstallments(d) {
  const installEl = document.getElementById('debtModalInstallments');
  if (!installEl) return;
  const inst = parseNum(d.installments);
  installEl.textContent = inst > 0 ? `الأقساط المتبقية: ${inst} قسط` : '';
  installEl.style.display = inst > 0 ? '' : 'none';
}

function openDebtModal(idx) {
  currentDebtIdx = idx;
  _installPayCount = 1;
  const d = getData().debts[idx];
  const rem = getDebtRemaining(d);   // [FIX] مبقاش بيرجع للإجمالي لما المتبقي = 0
  document.getElementById('debtModalName').textContent = d.name || 'مديونية';
  document.getElementById('debtModalTotal').textContent = fmt(getDebtTotal(d)) + ' ج.م';
  document.getElementById('debtModalRemaining').textContent = fmt(rem) + ' ج.م';

  const monthly = parseNum(d.monthly);
  const def = monthly > 0 ? (rem > 0 ? Math.min(monthly, rem) : monthly) : '';
  document.getElementById('debtPayInput').value = def;

  ['installPayBtn1','installPayBtn2','installPayBtnCustom'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  document.getElementById('installPayBtn1').classList.add('active');
  calcDebtPay();

  _renderDebtModalInstallments(d);
  _renderDebtMonthStatus(d);
  refreshDebtHistory();
  document.getElementById('debtModal').classList.add('open');
}

function calcDebtPay() {
  const d = getData().debts[currentDebtIdx];
  if (!d) return;
  const rem = getDebtRemaining(d);   // [FIX]
  const pay = parseNum(document.getElementById('debtPayInput').value);
  const after = Math.max(0, rem - pay);
  document.getElementById('debtAfterPay').textContent = fmt(after) + ' ج.م';
}

function confirmDebtPay() {
  let pay = parseNum(document.getElementById('debtPayInput').value);
  if (!pay || pay <= 0) { toast('❌ أدخل مبلغ صحيح'); return; }
  const d = getData().debts[currentDebtIdx];
  if (!d) return;
  if (!d.payHistory) d.payHistory = [];
  if (!d.monthlyPaid) d.monthlyPaid = {};
  _debtInitBase(d);   // لازم قبل أي تعديل عشان الترحيل يثبّت المتبقي القديم

  const total = getDebtTotal(d);
  const hasTotal = total > 0;
  const remBefore = getDebtRemaining(d);
  // ما نسمحش بدفع أكتر من المتبقي
  if (hasTotal) {
    if (remBefore <= DEBT_EPS) { toast('✅ المديونية دي مسددة بالكامل'); return; }
    if (pay > remBefore) pay = remBefore;
  }

  const monthly = parseNum(d.monthly);
  const curKey = getCurrentMonthKey();
  const _wasConsistent = getDebtConsistency(d).ok;   // قبل الدفع: هل الأقساط متطابقة مع المتبقي؟

  // [FIX] توزيع الدفعة على الشهور بالمبلغ الفعلي: نكمّل الناقص من الشهر الحالي الأول،
  // وما زاد يروح للشهر اللي بعده... (قبل كده أي مبلغ كان بيسجّل القسط كامل)
  let left = pay, fullMonths = 0;
  const touched = [];
  const now = new Date();
  for (let k = 0; k < 120 && left > 0.004; k++) {
    const dt = new Date(now.getFullYear(), now.getMonth() + k, 1);
    const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const already = parseNum(d.monthlyPaid[mKey]);
    let put;
    if (monthly > 0) {
      const need = monthly - already;
      if (need <= 0.01) continue;             // الشهر ده مكتمل، كمّل على اللي بعده
      put = Math.min(left, need);
    } else {
      put = left;                              // مفيش قسط شهري محدد → كله على الشهر الحالي
    }
    d.monthlyPaid[mKey] = _r2(already + put);
    left = _r2(left - put);
    touched.push(getMonthLabel(mKey));
    if (monthly > 0 && already < monthly - 0.01 && already + put >= monthly - 0.01) fullMonths++;
  }
  const monthsStr = touched.join(' + ');

  // سجل الدفعة (المصدر الوحيد للمسدد) ثم نعيد حساب المتبقي منه
  d.payHistory.push({
    amount: pay,
    date: new Date().toLocaleDateString(_numLocale()),
    monthKey: curKey,
    monthLabel: monthsStr,
    installsCount: fullMonths,
    remaining: 0   // بيتحدّث تحت بعد الحساب
  });
  const after = recalcDebt(d);
  d.payHistory[d.payHistory.length - 1].remaining = after;

  // تقليل الأقساط المتبقية بعدد الشهور اللي اكتملت فعلاً فقط
  const hadInstallments = parseNum(d.installments) > 0;
  if (hadInstallments && !isDebtAuto(d)) {
    if (_wasConsistent && monthly > 0) {
      // مربوطة تمامًا: الأقساط المتبقية = المتبقي ÷ القسط (بيتحدث حتى مع الدفع الجزئي)
      d.installments = after <= DEBT_EPS ? 0 : Math.max(0, Math.ceil(after / monthly - 0.01));
    } else if (fullMonths > 0) {
      d.installments = Math.max(0, parseNum(d.installments) - fullMonths);
    }
  }

  // انتهاء المديونية: لو ليها إجمالي → لما المتبقي يبقى صفر. لو مالهاش إجمالي → لما الأقساط توصل صفر
  const installDone = hadInstallments && parseNum(d.installments) === 0;
  const finished = hasTotal ? after <= DEBT_EPS : installDone;

  if (finished) {
    d.paid = true;
    d.remaining = 0;
    const dd = getData();
    if (!dd.finishedDebts) dd.finishedDebts = [];
    const fin = JSON.parse(JSON.stringify(d));
    fin.finishedDate = new Date().toLocaleDateString(_numLocale());
    dd.finishedDebts.push(fin);
    dd.debts.splice(currentDebtIdx, 1);
    _debtIdxRemoved(currentDebtIdx);
    refreshDebtViews();
    closeDebtModal();
    toast('🎉 تم سداد المديونية بالكامل! انتقلت لقائمة المنتهيات');
    return;
  }

  const extraMsg = fullMonths > 1 ? ` (${fullMonths} أقساط: ${monthsStr})` : ` (${monthsStr})`;
  toast(`✅ تم سداد ${fmt(pay)} ج.م | المتبقي: ${fmt(after)} ج.م`);
  refreshDebtViews();   // [FIX] حفظ + إعادة رسم فورية (الفلتر والبادج والملخصات والتنبيهات)

  // تحديث الموديل نفسه
  const remEl = document.getElementById('debtModalRemaining');
  if (remEl) remEl.textContent = fmt(after) + ' ج.م';
  const inEl = document.getElementById('debtPayInput');
  if (inEl) inEl.value = monthly > 0 ? Math.min(monthly, after) : '';
  const afterEl = document.getElementById('debtAfterPay');
  if (afterEl) afterEl.textContent = fmt(after) + ' ج.م';
  _renderDebtMonthStatus(d);
  _renderDebtModalInstallments(d);
  refreshDebtHistory();
}

function resetDebt() {
  if (!confirm('إعادة تعيين المديونية للمبلغ الأصلي؟')) return;
  const d = getData().debts[currentDebtIdx];
  d.payHistory = [];
  d.paidBase = 0;
  d.monthlyPaid = {};   // [FIX] قبل كده كانت حالة الشهور بتفضل "مسدد" حتى بعد الريسيت
  recalcDebt(d);
  refreshDebtViews();
  closeDebtModal();
  toast('🔄 تم إعادة تعيين المديونية');
}

function refreshDebtHistory() {
  const d = getData().debts[currentDebtIdx];
  const hist = d.payHistory || [];
  const el = document.getElementById('debtPayHistory');
  if (!hist.length) { el.innerHTML = '<div style="padding:10px 12px;font-size:0.78rem;color:var(--muted)">لا توجد مدفوعات بعد</div>'; return; }
  el.innerHTML = hist.slice().reverse().map(h => {
    const monthTag = h.monthLabel ? `<span style="font-size:0.68rem;background:var(--surface);color:var(--text2);border-radius:12px;padding:1px 7px;font-weight:700">${h.monthLabel}</span>` : '';
    return `<div class="modal-history-item" style="flex-wrap:wrap;gap:4px">
      <span style="color:var(--muted)">${h.date}</span>
      ${monthTag}
      <span style="color:var(--accent2);font-weight:700">- ${fmt(h.amount)} ج.م</span>
      <span style="color:var(--muted)">متبقي: ${fmt(h.remaining)}</span>
    </div>`;
  }).join('');
}

function closeDebtModal() {
  document.getElementById('debtModal').classList.remove('open');
  currentDebtIdx = -1;
}

function updateDebt(i, field, val) {
  const d = getData().debts[i];
  if (!d) return;
  _debtInitBase(d);   // نثبّت المسدد الحالي قبل أي تعديل
  if (field === 'remaining') {
    // تعديل يدوي للمتبقي = ضبط رصيد المسدد الافتتاحي بحيث الإجمالي - المسدد = القيمة المكتوبة
    const want = Math.max(0, parseNum(val));
    const total = getDebtTotal(d);
    d.paidBase = _r2(total - want - _debtSumPayments(d));
    recalcDebt(d);
    refreshDebtViews();
    return;
  }
  if (field === 'installmentsTotal') {
    const wasAuto = isDebtAuto(d);
    const leftBefore = parseNum(d.installments);
    const n = Math.max(0, Math.floor(parseNum(val)));
    d.installmentsTotal = n || '';
    if (!wasAuto && isDebtAuto(d) && leftBefore > 0 && leftBefore <= n) {
      // أول تفعيل: المدفوع = (الكلي - المتبقي المكتوب قبل كده) × القسط، فأرقامك القديمة متضيعش
      d.paidBase = _r2((n - leftBefore) * parseNum(d.monthly) - _debtSumPayments(d));
    }
    recalcDebt(d); refreshDebtViews(); return;
  }
  if (field === 'installmentsPaid') {
    if (!isDebtAuto(d)) { toast('⚠️ اكتب القسط الشهري وعدد الأقساط الكلي الأول'); refreshDebtViews(); return; }
    const k = Math.max(0, Math.min(parseNum(d.installmentsTotal), Math.floor(parseNum(val))));
    d.paidBase = _r2(k * parseNum(d.monthly) - _debtSumPayments(d));   // المسدد = k × القسط
    recalcDebt(d); refreshDebtViews(); return;
  }
  if (field === 'paidTotal') {
    // تعديل يدوي للمسدد الكلي: paidBase = المسدد المطلوب - مجموع الدفعات المسجلة
    d.paidBase = _r2(Math.max(0, parseNum(val)) - _debtSumPayments(d));
    recalcDebt(d);
    refreshDebtViews();
    return;
  }
  // تعديل الإجمالي: المسدد ثابت والمتبقي يتحرك تلقائيًا (بيتحسب من الفرق)
  d[field] = val;
  if (field === 'totalDebt' || field === 'monthly') recalcDebt(d);
  refreshDebtViews();
}
function deleteDebt(i) {
  if (confirm('هل تريد حذف هذا القسط؟')) {
    getData().debts.splice(i, 1);
    _debtIdxRemoved(i);
    refreshDebtViews();
  }
}

// ══════════════════════════════════════════
// OFFERS
// ══════════════════════════════════════════
function addOffer() {
  getData().offers.push({ bank: '', title: '', minSpend: '', spendAmount: '', rewardPct: '', rewardAmount: '', startDate: '', endDate: '', notes: '', redeemed: false, movements: [], cashbackReceived: '', cashbackEntries: [] });
  autoSave(); renderOffers();
}

function renderOffers() {
  const d = getData();
  if (!d.offers) d.offers = [];
  document.getElementById('offersCount').textContent = d.offers.length;
  const body = document.getElementById('offersGrid');

  const focusSnap = _saveFocus('#offersGrid');

  // ── ملخص الكاش باك الكلي ──
  const summaryEl = document.getElementById('cashbackSummary');
  let totalExpected = 0, totalReceived = 0, totalSpent = 0;
  let countRedeemed = 0, countActive = 0;
  d.offers.forEach(o => {
    const spend = parseNum(o.spendAmount);
    const pct   = parseNum(o.rewardPct);
    const movTotal = (o.movements||[]).reduce((s,m)=>s+parseNum(m.amount),0);
    const actualSpend = movTotal > 0 ? movTotal : spend;
    const minSpend = parseNum(o.minSpend);
    const belowMin = minSpend > 0 && movTotal < minSpend;
    const eligibleSpend = spend > 0 ? Math.min(movTotal, spend) : movTotal;
    const calcReward = belowMin ? 0 : (pct > 0 ? eligibleSpend * pct / 100 : parseNum(o.rewardAmount));
    const currentBenefit = calcReward; // نفس طريقة حساب "حد الاستفادة الحالية" في كل عرض
    const received = o.redeemed ? calcReward : 0; // تلقائي: بيتحسب من نفسه لما يتحدد "مستفيد؟"
    totalExpected += currentBenefit;
    totalReceived += received;
    totalSpent    += actualSpend;
    if (o.redeemed) countRedeemed++; else countActive++;
  });
  if (summaryEl && d.offers.length) {
    const pending = totalExpected - totalReceived;
    summaryEl.style.display = 'block';
    summaryEl.innerHTML = `
      <div style="background:var(--surface);border:1.5px solid var(--border);border-radius:14px;padding:14px 16px">
        <div style="font-size:0.82rem;font-weight:800;color:var(--text2);margin-bottom:10px">💰 ملخص الكاش باك والمكافآت</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">
          <div style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:10px 12px;text-align:center">
            <div style="font-size:0.64rem;color:var(--muted);font-weight:700;margin-bottom:3px">🎯 حد الاستفادة الحالي</div>
            <div style="font-size:1.1rem;font-weight:900;color:var(--accent3)">${fmt(totalExpected)} ج.م</div>
            <div style="font-size:0.62rem;color:var(--muted)">${d.offers.length} عرض</div>
          </div>
          <div style="background:var(--card);border:1px solid ${pending>0?'var(--accent3)':'var(--border)'};border-radius:10px;padding:10px 12px;text-align:center">
            <div style="font-size:0.64rem;color:var(--muted);font-weight:700;margin-bottom:3px">⏳ قيد الانتظار</div>
            <div style="font-size:1.1rem;font-weight:900;color:${pending>0?'var(--accent3)':'var(--accent2)'}">${fmt(Math.max(0,pending))} ج.م</div>
            <div style="font-size:0.62rem;color:var(--muted)">${countActive} عرض نشط</div>
          </div>
          <div style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:10px 12px;text-align:center">
            <div style="font-size:0.64rem;color:var(--muted);font-weight:700;margin-bottom:3px">💳 إجمالي الإنفاق</div>
            <div style="font-size:1.1rem;font-weight:900;color:var(--accent)">${fmt(totalSpent)} ج.م</div>
            <div style="font-size:0.62rem;color:var(--muted)">${totalSpent>0?((totalReceived/totalSpent)*100).toFixed(1)+'% عائد':'—'}</div>
          </div>
        </div>
        ${totalReceived > 0 ? `<div style="margin-top:8px;padding:8px 12px;background:rgba(21,128,61,0.08);border-radius:8px;font-size:0.78rem;font-weight:700;color:var(--text2);text-align:center">🏆 وفّرت ${fmt(totalReceived)} ج.م من كاش باك ومكافآت!</div>` : ''}
      </div>`;
  } else if (summaryEl) {
    summaryEl.style.display = 'none';
  }

  body.innerHTML = '';
  if (!d.offers.length) {
    body.innerHTML = '<div class="empty">لا توجد عروض. اضغط + لإضافة عرض جديد</div>';
    document.getElementById('oTotal-spend').textContent = '0';
    document.getElementById('oTotal-expected').textContent = '0';
    document.getElementById('oTotal-received').textContent = '0';
    updateSummary(); return;
  }

  d.offers.forEach((o, i) => {
    const spend = parseNum(o.spendAmount);
    const pct = parseNum(o.rewardPct);
    const movs = o.movements || [];
    const movTotal = movs.reduce((s,m) => s + parseNum(m.amount), 0);
    const minSpend = parseNum(o.minSpend);
    const belowMin = minSpend > 0 && movTotal < minSpend;
    const eligibleSpend = spend > 0 ? Math.min(movTotal, spend) : movTotal;
    const calcReward = belowMin ? 0 : (pct > 0 ? eligibleSpend * pct / 100 : parseNum(o.rewardAmount));
    const currentBenefit = belowMin ? 0 : calcReward;
    const received = o.redeemed ? calcReward : 0; // تلقائي حسب حالة "مستفيد؟"
    const isExpired = o.endDate && new Date(o.endDate) < new Date();
    const isOpen = offerOpenSet.has(i);

    let statusBadge = '';
    if (o.redeemed) statusBadge = '<span class="badge badge-paid">مستفيد ✓</span>';
    else if (isExpired) statusBadge = '<span class="badge" style="background:#f3f4f6;color:#6b7280;border:1px solid #e5e7eb">منتهي</span>';
    else statusBadge = '<span class="badge badge-partial">فعّال</span>';

    const div = document.createElement('div');
    div.className = 'item-card cc-card' + (isOpen ? ' cc-open' : '');
    div.dataset.dragIdx = i;
    finStyle(div, o.redeemed ? 'paid' : (isExpired ? 'mute' : (movTotal > 0 ? 'partial' : 'info')));
    div.onclick = (ev) => toggleOfferCard(i, ev);
    div.innerHTML = `
      <div class="cc-head">
        ${_bankBadge(o.bank)}<div class="cc-head-main">
          <div class="cc-title">${esc(o.bank) || 'بدون اسم'}</div>
          <div class="cc-sub">${esc(o.title||'')} ${statusBadge}</div>
          <div class="cc-stats">
            <span class="cc-stat">الحد الأقصى: <b>${o.minSpend ? `من ${fmt(parseNum(o.minSpend))} إلى ` : ''}${spend > 0 ? fmt(spend) : '—'}</b></span>
            <span class="cc-stat">حركات الإنفاق: <b style="color:var(--accent3)">${fmt(movTotal)}</b></span>
          </div>
          ${o.minSpend && movTotal < parseNum(o.minSpend) ? `<div style="font-size:0.68rem;color:var(--danger);font-weight:700;margin-top:4px">⚠ أقل من الحد الأدنى — لا كاش باك (باقي ${fmt(parseNum(o.minSpend)-movTotal)})</div>` : ''}
          ${spend > 0 && movTotal >= parseNum(o.minSpend||0) && movTotal < spend ? `<div style="font-size:0.68rem;color:var(--accent3);font-weight:700;margin-top:4px">✓ داخل نطاق العرض — باقي ${fmt(spend-movTotal)} للوصول للحد الأقصى</div>` : ''}
          ${spend > 0 && movTotal >= spend ? `<div style="font-size:0.68rem;color:var(--accent2);font-weight:700;margin-top:4px">✅ وصلت للحد الأقصى</div>` : ''}
          ${currentBenefit > 0 ? `<div style="font-size:0.7rem;color:var(--accent2);font-weight:800;margin-top:5px">🎁 حد الاستفادة الحالية: ${fmt(currentBenefit)} ج.م</div>` : ''}
          ${spend > 0 && movTotal > 0 ? `<div class="progress-wrap" style="margin-top:8px"><div class="progress-bar" style="width:${Math.min(100,movTotal/spend*100).toFixed(0)}%;background:${movTotal>=spend?'var(--accent2)':'var(--accent3)'}"></div></div>` : ''}
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0">
          <button class="btn-danger-sm" onclick="event.stopPropagation();deleteOffer(${i})">🗑</button>
          <span class="cc-chevron">▼</span>
        </div>
      </div>
      <div class="cc-body">
        <div class="cc-body-inner" onclick="event.stopPropagation()">
          <div class="cc-row"><span class="cc-row-label">البنك</span><input id="obank-${i}" class="cell-input wide" value="${esc(o.bank)}" placeholder="البنك" onchange="updateOffer(${i},'bank',this.value)" style="font-weight:800"></div>
          <div class="cc-row"><span class="cc-row-label">وصف العرض</span><input id="otitle-${i}" class="cell-input wide" value="${esc(o.title)}" placeholder="وصف العرض" onchange="updateOffer(${i},'title',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">الحد الأدنى</span><input class="cell-input" type="number" lang="en" value="${o.minSpend||''}" placeholder="0" inputmode="decimal" onchange="updateOffer(${i},'minSpend',this.value)" style="font-weight:700;color:var(--danger)"></div>
          <div class="cc-row"><span class="cc-row-label">الحد الأقصى</span><input class="cell-input" type="number" lang="en" value="${o.spendAmount||''}" placeholder="0" inputmode="decimal" onchange="updateOffer(${i},'spendAmount',this.value)" style="font-weight:700">${movTotal > 0 ? `<span style="font-size:0.7rem;color:var(--accent3);font-weight:700;white-space:nowrap">أُنفق: ${fmt(movTotal)}</span>` : ''}</div>
          <div class="cc-row"><span class="cc-row-label">كاش باك %</span><input class="cell-input" type="number" lang="en" step="0.1" value="${o.rewardPct||''}" placeholder="0" onchange="updateOffer(${i},'rewardPct',this.value)" style="max-width:90px"></div>
          <div class="cc-row"><span class="cc-row-label">حتى تاريخ</span><input class="cell-input" type="date" value="${o.endDate||''}" onchange="updateOffer(${i},'endDate',this.value)"></div>
          <div class="cc-row"><span class="cc-row-label">مستفيد؟</span><input type="checkbox" class="paid-check" ${o.redeemed?'checked':''} onchange="updateOffer(${i},'redeemed',this.checked)"></div>

          ${calcReward>0 ? `<div style="border-top:1px solid var(--border);margin-top:6px;padding-top:9px">
            <div style="font-size:0.72rem;font-weight:700;color:${o.redeemed?'var(--accent2)':'var(--muted)'}">
              ${o.redeemed ? `🎉 اتحصّل تلقائي: ${fmt(calcReward)} ج.م` : `⏳ لسه معلق — هيتحسب تلقائي (${fmt(calcReward)} ج.م) لما تحدد "مستفيد؟"`}
            </div>
          </div>` : ''}

          <div style="border-top:1px solid var(--border);margin-top:9px;padding-top:9px">
            <div style="font-size:0.7rem;color:var(--muted);font-weight:700;margin-bottom:6px">🧾 حركات الإنفاق</div>
            <div style="display:flex;gap:4px;margin-bottom:6px;align-items:center">
              <input id="omovname-${i}" class="cell-input" placeholder="البيان" style="flex:1;min-width:0;font-size:0.8rem;padding:5px 7px;height:32px" onkeydown="if(event.key==='Enter'){document.getElementById('omovamt-${i}').focus();}">
              <input id="omovamt-${i}" class="cell-input" type="number" lang="en" placeholder="المبلغ" inputmode="decimal" style="width:80px;flex-shrink:0;font-size:0.8rem;padding:5px 7px;height:32px;font-weight:700;border:1px solid rgba(217,119,6,0.4)" onkeydown="if(event.key==='Enter'){addMovement(${i});}">
              <button onclick="addMovement(${i})" style="flex-shrink:0;padding:0 9px;height:32px;background:rgba(217,119,6,0.12);color:var(--accent3);border:1px solid rgba(217,119,6,0.35);border-radius:6px;font-family:'Cairo',sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;white-space:nowrap">+</button>
            </div>
            <div id="movements-${i}" style="max-height:160px;overflow-y:auto">
              ${movs.length ? movs.map((m,mi) => `
                <div style="display:flex;align-items:center;gap:4px;padding:4px 0;border-bottom:1px solid var(--border)">
                  <span style="flex:1;font-size:0.78rem;color:var(--text2)">${esc(m.desc||'بدون بيان')}</span>
                  <span style="font-weight:700;font-size:0.8rem;color:var(--accent3)">${fmt(parseNum(m.amount))}</span>
                  <button onclick="deleteMovement(${i},${mi})" style="background:none;border:none;cursor:pointer;color:var(--muted);font-size:0.85rem;padding:1px 4px">×</button>
                </div>`).join('') : '<div style="text-align:center;padding:6px;color:var(--muted);font-size:0.75rem">لا حركات</div>'}
            </div>
          </div>
        </div>
      </div>
    `;
    body.appendChild(div);
  });

  document.getElementById('oTotal-spend').textContent = fmt(d.offers.reduce((s,o)=>s+parseNum(o.spendAmount),0));
  document.getElementById('oTotal-expected').textContent = fmt(totalExpected);
  document.getElementById('oTotal-received').textContent = fmt(totalReceived);
  updateSummary();
  updateStickyBars();
  renderOfferPoints();

  _restoreFocus(focusSnap, body);
}

// ══════════════════════════════════════════
// النقاط الشهرية — قايمة مستقلة تمامًا عن الفيزا والمحافظ
// (بتتحفظ جوه بيانات الشهر نفسه، مش بتتأثر بتصفير الفيزا/المحافظ)
// ══════════════════════════════════════════
function _computeLivePointsGroups() {
  const d = getData();
  const groups = [];
  (d.visa||[]).forEach((v, idx) => {
    if (parseNum(v.pointsPct) === 0) return;
    const name = (v.name||'').trim() || `بطاقة ${idx+1}`;
    const amt = parseNum(v.required) * parseNum(v.pointsPct) / 100;
    groups.push({ id: 'op'+Date.now()+Math.random().toString(36).slice(2,7), name, amount: Math.round(amt*100)/100, redeemed: !!v.pointsRedeemed, sourceType: 'visa', sourceIndex: idx });
  });
  (globalWallets||[]).forEach((w, idx) => {
    if (parseNum(w.pointsPct) === 0) return;
    const name = (w.name||'').trim() || `محفظة ${idx+1}`;
    const amt = parseNum(w.used) * parseNum(w.pointsPct) / 100;
    groups.push({ id: 'op'+Date.now()+Math.random().toString(36).slice(2,7), name, amount: Math.round(amt*100)/100, redeemed: !!w.pointsRedeemed, sourceType: 'wallet', sourceIndex: idx });
  });
  return groups;
}
function getOfferPoints() {
  const d = getData();
  if (!Array.isArray(d.offerPoints)) {
    // أول مرة بس: نبني القايمة من النقاط المحسوبة حاليًا من الفيزا والمحافظ كنقطة بداية،
    // وبعد كده تبقى مستقلة تمامًا ومتعدّلة يدويًا — تصفير الفيزا/المحافظ متأثرش فيها تاني
    d.offerPoints = _computeLivePointsGroups();
    autoSave();
  }
  return d.offerPoints;
}
function importOfferPointsFromLive() {
  const live = _computeLivePointsGroups();
  if (!live.length) { alert('مفيش بطاقات أو محافظ عليها "نسبة النقاط %" في الفيزا أو المحافظ للشهر ده حاليًا.\nروح لصفحة الفيزا أو المحافظ وحط النسبة في خانة "🎁 نسبة النقاط %" الأول.'); return; }
  const d = getData();
  const existing = Array.isArray(d.offerPoints) ? d.offerPoints : [];
  let addedCount = 0, updatedCount = 0;
  live.forEach(item => {
    // المطابقة بمصدر البند (نفس البطاقة/المحفظة بالترتيب) عشان مايحصلش تكرار لو الأسماء فاضية أو متشابهة
    let found = existing.find(e => e.sourceType === item.sourceType && e.sourceIndex === item.sourceIndex);
    if (!found) found = existing.find(e => !e.sourceType && (e.name||'').trim() === item.name);
    if (found) { found.amount = item.amount; found.sourceType = item.sourceType; found.sourceIndex = item.sourceIndex; if (!found.name || !found.name.trim()) found.name = item.name; updatedCount++; }
    else { existing.push(item); addedCount++; }
  });
  d.offerPoints = existing;
  autoSave();
  renderOfferPoints();
  toast(`✅ اتضاف ${addedCount} بند جديد وتحدّث ${updatedCount} بند من الفيزا/المحافظ`);
}
function addOfferPoint() {
  getOfferPoints().push({ id: 'op'+Date.now()+Math.random().toString(36).slice(2,7), name: '', amount: '', redeemed: false });
  autoSave(); renderOfferPoints();
}
function updateOfferPoint(id, field, val) {
  const list = getOfferPoints();
  const item = list.find(x => x.id === id);
  if (!item) return;
  item[field] = field === 'amount' ? val : (field === 'redeemed' ? !!val : val);
  autoSave(); renderOfferPoints();
}
function deleteOfferPoint(id) {
  const d = getData();
  d.offerPoints = getOfferPoints().filter(x => x.id !== id);
  autoSave(); renderOfferPoints();
}
function renderOfferPoints() {
  return; // قسم النقاط اتشال من صفحة العروض
  const list = getOfferPoints();
  const countEl = document.getElementById('offerPointsCount');
  if (countEl) countEl.textContent = list.length;
  const focusSnap = _saveFocus('#offerPointsList');
  const body = document.getElementById('offerPointsList');
  if (!body) return;
  if (!list.length) {
    body.innerHTML = '<div style="text-align:center;padding:14px;color:var(--muted);font-size:0.8rem">لا توجد نقاط مضافة لهذا الشهر.</div>';
  } else {
    body.innerHTML = list.map(p => `
      <div style="display:flex;flex-direction:column;gap:6px;padding:9px 8px;border-bottom:1px solid var(--border)">
        <input class="cell-input" value="${esc(p.name)}" placeholder="اسم البطاقة/المحفظة" oninput="updateOfferPoint('${p.id}','name',this.value)" style="width:100%;font-weight:700;font-size:0.85rem">
        <div style="display:flex;align-items:center;gap:8px">
          <input class="cell-input" type="number" lang="en" step="0.01" value="${p.amount===''||p.amount===undefined?'':p.amount}" placeholder="المبلغ" inputmode="decimal" oninput="updateOfferPoint('${p.id}','amount',this.value)" style="flex:1;min-width:0;font-weight:700;font-size:0.85rem;text-align:center">
          <button onclick="updateOfferPoint('${p.id}','redeemed', ${!p.redeemed})" style="font-size:0.72rem;font-weight:700;padding:7px 10px;border-radius:8px;border:none;white-space:nowrap;cursor:pointer;background:${p.redeemed?'var(--accent2)':'var(--border2)'};color:${p.redeemed?'#fff':'var(--text2)'}">${p.redeemed?'✅ استفدت':'⏳ لسه'}</button>
          <button onclick="deleteCustomOfferPointConfirm('${p.id}')" style="background:none;border:none;font-size:0.9rem;cursor:pointer;color:var(--muted);padding:2px 6px;flex-shrink:0">🗑️</button>
        </div>
      </div>
    `).join('');
  }
  const redeemedTotal = list.filter(p=>p.redeemed).reduce((s,p)=>s+parseNum(p.amount),0);
  const pendingTotal = list.filter(p=>!p.redeemed).reduce((s,p)=>s+parseNum(p.amount),0);
  const bar = document.getElementById('offerPointsTotalBar');
  if (bar) {
    bar.innerHTML = `
      <div style="background:rgba(124,58,237,0.08);border-radius:9px;padding:6px 12px;font-size:0.75rem;font-weight:700;color:#7c3aed">✅ محسوب في الدخل: ${fmt(redeemedTotal)} ج.م</div>
      <div style="background:var(--bg2,#f7f7f9);border-radius:9px;padding:6px 12px;font-size:0.75rem;font-weight:700;color:var(--muted)">⏳ لسه: ${fmt(pendingTotal)} ج.م</div>
    `;
  }
  _restoreFocus(focusSnap, body);
}
function deleteCustomOfferPointConfirm(id) {
  if (confirm('هل تريد حذف هذا البند؟')) deleteOfferPoint(id);
}
function clearAllOfferPointsConfirm() {
  if (!confirm('هيتمسح كل بنود النقاط الشهرية دي (مش هيأثر على الفيزا أو المحافظ نفسها). متأكد؟')) return;
  const d = getData();
  d.offerPoints = [];
  autoSave();
  renderOfferPoints();
}
function updateOffer(i, field, val) {
  getData().offers[i][field] = field === 'redeemed' ? val : val;
  autoSave(); renderOffers();
}
function deleteOffer(i) {
  if (confirm('هل تريد حذف هذا العرض؟')) { getData().offers.splice(i,1); autoSave(); renderOffers(); }
}

function addCashbackEntry(i) {
  const nameEl = document.getElementById('ocbname-' + i);
  const amtEl  = document.getElementById('ocbamt-'  + i);
  const amt = parseNum(amtEl ? amtEl.value : 0);
  if (!amt || amt <= 0) { toast('❌ أدخل مبلغ صحيح'); return; }
  const d = getData();
  const o = d.offers[i];
  if (!o.cashbackEntries) o.cashbackEntries = [];
  o.cashbackEntries.push({ name: (nameEl ? nameEl.value.trim() : ''), amt: amt });
  o.cashbackReceived = o.cashbackEntries.reduce((s,e) => s + parseNum(e.amt), 0).toFixed(2);
  if (nameEl) nameEl.value = '';
  if (amtEl)  amtEl.value  = '';
  autoSave(); renderOffers();
  toast(`➕ تم إضافة ${fmt(amt)} ج.م كاش باك`);
}
function delCashbackEntry(i, ei) {
  const o = getData().offers[i];
  if (!o.cashbackEntries) return;
  o.cashbackEntries.splice(ei, 1);
  o.cashbackReceived = o.cashbackEntries.reduce((s,e) => s + parseNum(e.amt), 0).toFixed(2);
  autoSave(); renderOffers();
}

function addMovement(offerIdx) {
  const nameEl = document.getElementById('omovname-' + offerIdx);
  const amtEl  = document.getElementById('omovamt-'  + offerIdx);
  const amt = parseNum(amtEl ? amtEl.value : 0);
  if (!amt || amt <= 0) { toast('❌ أدخل مبلغ صحيح'); return; }
  const d = getData();
  if (!d.offers[offerIdx].movements) d.offers[offerIdx].movements = [];
  d.offers[offerIdx].movements.push({ desc: (nameEl ? nameEl.value.trim() : ''), amount: amt });
  if (nameEl) nameEl.value = '';
  if (amtEl)  amtEl.value  = '';
  autoSave(); renderOffers();
  const o = d.offers[offerIdx];
  const total = (o.movements||[]).reduce((s,m)=>s+parseNum(m.amount),0);
  const required = parseNum(o.spendAmount);
  if (required > 0) {
    const remaining = required - total;
    if (remaining > 0) toast(`⏳ باقي ${fmt(remaining)} ج.م علشان تستفيد من العرض`);
    else {
      const rewardPct = parseNum(o.rewardPct);
      const reward = rewardPct > 0 ? total * rewardPct / 100 : 0;
      toast(`✅ وصلت للمبلغ المطلوب!${reward>0?` العائد المتوقع ${fmt(reward)} ج.م`:''}`);
    }
  } else { toast(`➕ تم إضافة ${fmt(amt)} ج.م`); }
}
function updateMovement(offerIdx, movIdx, field, val) {
  const o = getData().offers[offerIdx];
  o.movements[movIdx][field] = val;
  autoSave(); renderOffers();
  // أول ما يتكتب مبلغ الحركة، قولّه باقي كام علشان يستفيد من العرض
  if (field === 'amount') {
    const total = (o.movements||[]).reduce((s,m)=>s+parseNum(m.amount),0);
    const required = parseNum(o.spendAmount);
    if (required > 0) {
      const remaining = required - total;
      if (remaining > 0) {
        toast(`⏳ باقي ${fmt(remaining)} ج.م علشان تستفيد من العرض`);
      } else {
        const rewardPct = parseNum(o.rewardPct);
        const reward = rewardPct > 0 ? total * rewardPct / 100 : 0;
        toast(`✅ وصلت للمبلغ المطلوب!${reward>0?` العائد المتوقع ${fmt(reward)} ج.م`:''}`);
      }
    }
  }
}
function deleteMovement(offerIdx, movIdx) {
  getData().offers[offerIdx].movements.splice(movIdx, 1);
  autoSave(); renderOffers();
}

// ══════════════════════════════════════════
// SUMMARY
// ══════════════════════════════════════════
// ══════════════════════════════════════════
// COUNTER ANIMATION HELPER
// ══════════════════════════════════════════
function animateCounter(el, target, duration) {
  if (!el) return;
  const startTime = performance.now();
  el.classList.add('summary-value-animating');
  function tick(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - (1 - progress) * (1 - progress);
    const current = Math.round(target * eased);
    el.textContent = current.toLocaleString(_numLocale());
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = fmt(target); // ensure exact final format
      el.classList.remove('summary-value-animating');
    }
  }
  requestAnimationFrame(tick);
}

function updateSummary() {
  const d = getData();
  const visaReq = d.visa.reduce((s,v) => s + parseNum(v.required), 0);
  const visaPaid = d.visa.reduce((s,v) => s + parseNum(v.paidAmount), 0);
  const visaRem = visaReq - visaPaid;
  const debtsTotal = d.debts.reduce((s,dd) => s + parseNum(dd.monthly), 0);
  const certsTotal = d.certs.reduce((s,c) => {
    if (c.type === 'decreasing') return s + calcDecreasingMonthly(c);
    return s + (parseNum(c.amount) * parseNum(c.rate) / 100 / 12);
  }, 0);
  // إضافة عائد الصناديق مع الشهادات (العائد المتحقق فعلياً حتى اليوم، مش عائد شهري مفترض)
  const activeFundsReturn = (d.funds||[]).reduce((s,f)=>s+calcFundCurrentAppMonthReturn(f),0);
  const withdrawnFundsReturn = Object.values(d.withdrawnFundReturns||{})
    .filter(r=>r.month===currentMonth)
    .reduce((s,r)=>s+parseNum(r.amount),0);
  const fundsReturn = activeFundsReturn + withdrawnFundsReturn;
  const totalCertsAndFunds = certsTotal + fundsReturn;
  const totalOut = visaReq + debtsTotal;
  const net = totalCertsAndFunds - totalOut;

  const visaPendingCount = d.visa.filter(v => !v.paid && parseNum(v.required) > 0 && parseNum(v.paidAmount) < parseNum(v.required)).length;

  document.getElementById('summaryCards').innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
      <div style="background:rgba(255,255,255,0.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.7);border-radius:10px;padding:9px 10px;box-shadow:0 2px 10px rgba(80,60,30,0.07);border-right:3px solid var(--accent)">
        <div style="font-size:0.62rem;color:var(--muted);font-weight:600;margin-bottom:3px">💳 مطلوب</div>
        <div id="sc-visaReq" style="font-size:0.95rem;font-weight:900;color:var(--accent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${fmt(visaReq)}</div>
        <div style="font-size:0.62rem;color:var(--muted);margin-top:2px">${d.visa.filter(v=>v.paid||(parseNum(v.paidAmount)>=parseNum(v.required)&&parseNum(v.required)>0)).length}/${d.visa.length} ✓</div>
      </div>
      <div style="background:rgba(255,255,255,0.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.7);border-radius:10px;padding:9px 10px;box-shadow:0 2px 10px rgba(80,60,30,0.07);border-right:3px solid ${visaRem>0?'#b85c3a':'var(--accent2)'}">
        <div style="font-size:0.62rem;color:var(--muted);font-weight:600;margin-bottom:3px">⏳ متبقي</div>
        <div id="sc-visaRem" style="font-size:0.95rem;font-weight:900;color:${visaRem>0?'#b85c3a':'var(--accent2)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${fmt(visaRem)}</div>
        <div style="font-size:0.62rem;color:var(--muted);margin-top:2px">${((visaPaid/(visaReq||1))*100).toFixed(0)}% سُدد</div>
      </div>
      <div style="background:rgba(255,255,255,0.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.7);border-radius:10px;padding:9px 10px;box-shadow:0 2px 10px rgba(80,60,30,0.07);border-right:3px solid #7c3aed">
        <div style="font-size:0.62rem;color:var(--muted);font-weight:600;margin-bottom:3px">🔴 للسداد</div>
        <div style="font-size:0.95rem;font-weight:900;color:#7c3aed">${visaPendingCount} بطاقة</div>
        <div style="font-size:0.62rem;color:var(--muted);margin-top:2px">${d.visa.length - visaPendingCount} مكتمل</div>
      </div>
    </div>
  `;
  // Animate counters
  animateCounter(document.getElementById('sc-visaReq'), visaReq, 600);
  animateCounter(document.getElementById('sc-visaRem'), visaRem, 600);

  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const [yr, mo] = currentMonth.split('-');
  const walletsTotal = globalWallets.reduce((s,w) => s + parseNum(w.limit), 0);
  const walletsUsed = globalWallets.reduce((s,w) => s + parseNum(w.used), 0);
  const totalDebtsRemaining = d.debts.reduce((s,dd) => s + getDebtRemaining(dd), 0);
  const fundsPrincipal = (d.funds||[]).reduce((s,f)=>s+parseNum(f.amount),0);

  document.getElementById('overviewContent').innerHTML = `
    <h3 style="margin-bottom:18px;color:var(--accent);font-size:1.05rem">${months[parseInt(mo)-1]} ${yr}</h3>
    <table class="overview-table">
      <tr><td style="color:var(--text2)">💳 إجمالي مطلوب فيزا</td><td style="text-align:left;font-weight:800;color:var(--accent)">${fmt(visaReq)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">✅ إجمالي تم سداده</td><td style="text-align:left;font-weight:800;color:var(--accent2)">${fmt(visaPaid)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">⏳ المتبقي من الفيزا</td><td style="text-align:left;font-weight:800;color:${visaRem>0?'var(--danger)':'var(--accent2)'}">${fmt(visaRem)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">📋 إجمالي أقساط المديونيات</td><td style="text-align:left;font-weight:800;color:var(--accent3)">${fmt(debtsTotal)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">🏦 إجمالي مديونيات متبقية</td><td style="text-align:left;font-weight:800;color:var(--danger)">${fmt(totalDebtsRemaining)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">🏦 عائد الشهادات والصناديق الشهري</td><td style="text-align:left;font-weight:800;color:var(--accent2)">${fmt(totalCertsAndFunds)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">🏦 ↳ عائد الشهادات</td><td style="text-align:left;font-weight:700;color:var(--accent);font-size:0.85rem">${fmt(certsTotal)} ج.م</td></tr>
      ${fundsReturn>0?`<tr><td style="color:var(--text2)">📦 ↳ عائد الصناديق</td><td style="text-align:left;font-weight:700;color:var(--accent2);font-size:0.85rem">${fmt(fundsReturn)} ج.م</td></tr>`:''}
      <tr><td style="color:var(--text2)">👛 المحافظ (الحد الكلي)</td><td style="text-align:left;font-weight:800;color:#7c3aed">${fmt(walletsTotal)} ج.م</td></tr>
      <tr><td style="color:var(--text2)">👛 المحافظ (المستخدم)</td><td style="text-align:left;font-weight:800;color:var(--muted)">${fmt(walletsUsed)} ج.م</td></tr>
      <tr style="border-top:2px solid var(--border)">
        <td style="padding-top:12px;font-weight:800;font-size:0.98rem">🏆 الصافي (عائد - كل المصروف)</td>
        <td style="padding-top:12px;text-align:left;font-weight:900;font-size:1.15rem;color:${net<0?'var(--danger)':'var(--accent2)'}">${fmt(net)} ج.م</td>
      </tr>
    </table>
    <div style="margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:9px">
      <div style="padding:11px;background:var(--bg);border-radius:10px;border:1px solid var(--border);text-align:center">
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:5px">بطاقات مكتملة</div>
        <div style="font-size:1.25rem;font-weight:900;color:var(--accent2)">${d.visa.filter(v=>v.paid||(parseNum(v.paidAmount)>=parseNum(v.required)&&parseNum(v.required)>0)).length} / ${d.visa.length}</div>
      </div>
      <div style="padding:11px;background:var(--bg);border-radius:10px;border:1px solid var(--border);text-align:center">
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:5px">أقساط مسددة</div>
        <div style="font-size:1.25rem;font-weight:900;color:var(--accent2)">${d.debts.filter(dd=>dd.paid).length} / ${d.debts.length}</div>
      </div>
      <div style="padding:11px;background:var(--bg);border-radius:10px;border:1px solid var(--border);text-align:center">
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:5px">عدد الشهادات</div>
        <div style="font-size:1.25rem;font-weight:900;color:var(--accent3)">${d.certs.length}</div>
      </div>
      <div style="padding:11px;background:var(--bg);border-radius:10px;border:1px solid var(--border);text-align:center">
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:5px">عدد الصناديق</div>
        <div style="font-size:1.25rem;font-weight:900;color:var(--accent2)">${(d.funds||[]).length}</div>
      </div>
      <div style="padding:11px;background:var(--bg);border-radius:10px;border:1px solid var(--border);text-align:center">
        <div style="font-size:0.72rem;color:var(--muted);margin-bottom:5px">عروض فعّالة</div>
        <div style="font-size:1.25rem;font-weight:900;color:var(--accent)">${(d.offers||[]).filter(o=>!o.redeemed&&(!o.endDate||new Date(o.endDate)>=new Date())).length}</div>
      </div>
    </div>
  `;
}

// ══════════════════════════════════════════
// SMART STATS — AI Insight for Overview
// ══════════════════════════════════════════

let _ssLastHash = '';
let _ssLoading = false;

function _ssDataHash(d) {
  // lightweight fingerprint — recompute insight only when data changes
  const funds = (d.funds||[]).map(f => `${f.name}:${f.amount}:${f.dailyRate}`).join('|');
  const certs = (d.certs||[]).map(c => `${c.name||''}:${c.amount}:${c.rate}:${c.type}`).join('|');
  const debts = (d.debts||[]).reduce((s,dd)=>s+parseNum(dd.monthly),0);
  const visa  = (d.visa||[]).reduce((s,v)=>s+parseNum(v.required),0);
  return `${funds}__${certs}__${debts}__${visa}`;
}

function _ssFormatNum(n) {
  if (n >= 1_000_000) return (n/1_000_000).toFixed(2) + 'M';
  if (n >= 1_000)    return Math.round(n).toLocaleString(_numLocale());
  return n.toFixed(0);
}

function _ssBuildStaticChips(d) {
  const funds = d.funds || [];
  const certs = d.certs || [];

  // Best fund by monthly return
  let bestFund = null, bestFundReturn = 0;
  funds.forEach(f => {
    const r = calcFundMonthlyReturn(f);
    if (r > bestFundReturn) { bestFundReturn = r; bestFund = f; }
  });

  // Best cert by monthly return
  let bestCert = null, bestCertReturn = 0;
  certs.forEach(c => {
    const r = c.type === 'decreasing' ? calcDecreasingMonthly(c) : (parseNum(c.amount)*parseNum(c.rate)/100/12);
    if (r > bestCertReturn) { bestCertReturn = r; bestCert = c; }
  });

  // Next 3-month fund projection (cumulative)
  const totalFundsPrincipal = funds.reduce((s,f) => s+parseNum(f.amount), 0);
  const avgDailyRate = funds.length
    ? funds.reduce((s,f) => s+parseNum(f.dailyRate), 0) / funds.length
    : 0;
  const proj3m = totalFundsPrincipal > 0 && avgDailyRate > 0
    ? totalFundsPrincipal * (Math.pow(1 + avgDailyRate/100, 90) - 1)
    : 0;

  const certsMonthly = certs.reduce((s,c) => {
    return s + (c.type === 'decreasing' ? calcDecreasingMonthly(c) : (parseNum(c.amount)*parseNum(c.rate)/100/12));
  }, 0);
  const fundsMonthly = funds.reduce((s,f) => s+calcFundMonthlyReturn(f), 0);
  const debtsTotal   = (d.debts||[]).reduce((s,dd) => s+parseNum(dd.monthly), 0);
  const visaTotal    = (d.visa||[]).reduce((s,v) => s+parseNum(v.required), 0);
  const net = certsMonthly + fundsMonthly - debtsTotal - visaTotal;

  const chips = [];

  if (bestFund) {
    chips.push(`
      <div class="ss-chip highlight" title="أعلى صندوق عائداً هذا الشهر">
        <span class="ss-emoji">🏆</span>
        <div>
          <div class="ss-label">أعلى صندوق</div>
          <div class="ss-val">${esc(bestFund.name||'—')} · ${_ssFormatNum(bestFundReturn)} ج.م/شهر</div>
        </div>
      </div>`);
  }

  if (proj3m > 0) {
    chips.push(`
      <div class="ss-chip" title="توقع عائد الصناديق خلال 90 يوماً القادمة (مركب)">
        <span class="ss-emoji">📈</span>
        <div>
          <div class="ss-label">توقع 3 أشهر (صناديق)</div>
          <div class="ss-val">${_ssFormatNum(proj3m)} ج.م</div>
        </div>
      </div>`);
  }

  if (bestCert) {
    chips.push(`
      <div class="ss-chip" title="أعلى شهادة عائداً شهرياً">
        <span class="ss-emoji">🏦</span>
        <div>
          <div class="ss-label">أعلى شهادة</div>
          <div class="ss-val">${esc(bestCert.name||bestCert.bank||'—')} · ${_ssFormatNum(bestCertReturn)} ج.م/شهر</div>
        </div>
      </div>`);
  }

  chips.push(`
    <div class="ss-chip ${net >= 0 ? 'highlight' : ''}" title="الصافي = عائد الكل - مصروف الكل">
      <span class="ss-emoji">${net >= 0 ? '✅' : '⚠️'}</span>
      <div>
        <div class="ss-label">الصافي الشهري</div>
        <div class="ss-val" style="color:${net>=0?'var(--accent2)':'var(--danger)'}">${net>=0?'+':''}${_ssFormatNum(net)} ج.م</div>
      </div>
    </div>`);

  return chips.join('');
}

async function _ssFetchInsight(d) {
  const funds = d.funds || [];
  const certs = d.certs || [];

  let bestFund = null, bestFundReturn = 0;
  funds.forEach(f => {
    const r = calcFundMonthlyReturn(f);
    if (r > bestFundReturn) { bestFundReturn = r; bestFund = f; }
  });

  const certsMonthly = certs.reduce((s,c) => {
    return s + (c.type==='decreasing' ? calcDecreasingMonthly(c) : (parseNum(c.amount)*parseNum(c.rate)/100/12));
  }, 0);
  const fundsMonthly = funds.reduce((s,f) => s+calcFundMonthlyReturn(f), 0);
  const totalIncome  = certsMonthly + fundsMonthly;
  const debtsTotal   = (d.debts||[]).reduce((s,dd) => s+parseNum(dd.monthly), 0);
  const visaTotal    = (d.visa||[]).reduce((s,v) => s+parseNum(v.required), 0);
  const totalExpense = debtsTotal + visaTotal;
  const net          = totalIncome - totalExpense;

  const totalFundsPrincipal = funds.reduce((s,f) => s+parseNum(f.amount), 0);
  const avgDailyRate = funds.length ? funds.reduce((s,f)=>s+parseNum(f.dailyRate),0)/funds.length : 0;
  const proj3m = totalFundsPrincipal > 0 && avgDailyRate > 0
    ? totalFundsPrincipal * (Math.pow(1+avgDailyRate/100, 90)-1) : 0;

  const fmt2 = n => Math.round(n).toLocaleString(_numLocale());

  // Smart rule-based insights
  const insights = [];

  if (bestFund && bestFundReturn > 0) {
    insights.push(`صندوق <strong>${esc(bestFund.name)}</strong> هو الأعلى أداءً بعائد شهري ${fmt2(bestFundReturn)} ج.م`);
  }

  if (net > 0) {
    insights.push(`صافيك الشهري إيجابي بـ <strong>${fmt2(net)} ج.م</strong> — وضعك المالي مستقر`);
  } else if (net < 0) {
    insights.push(`مصروفاتك تتجاوز عائدك بـ <strong>${fmt2(Math.abs(net))} ج.م</strong> — فكر في تقليل أقساط الفيزا`);
  }

  if (proj3m > 0) {
    insights.push(`بالمعدل الحالي، صناديقك ستحقق <strong>${fmt2(proj3m)} ج.م</strong> خلال 3 أشهر القادمة`);
  }

  if (debtsTotal > 0 && totalIncome > 0) {
    const debtRatio = (debtsTotal / totalIncome * 100).toFixed(0);
    if (debtRatio > 40) {
      insights.push(`نسبة الأقساط ${debtRatio}% من دخلك — يُنصح بألا تتجاوز 30%`);
    } else {
      insights.push(`نسبة الأقساط ${debtRatio}% من دخلك — نسبة صحية ومريحة`);
    }
  }

  if (certs.length === 0 && funds.length === 0) {
    return 'لا توجد شهادات أو صناديق مسجّلة بعد — أضف استثماراتك لتظهر هنا التحليلات الذكية.';
  }

  if (insights.length === 0) {
    return 'أضف بيانات الصناديق والشهادات والمصروفات لتظهر تحليلاتك المالية الذكية هنا.';
  }

  return insights.slice(0, 2).join(' ◆ ');
}

async function smartStatsRender(force) {
  const card = document.getElementById('smartStatsCard');
  const chipsEl = document.getElementById('ssChips');
  const insightEl = document.getElementById('ssInsight');
  const refreshBtn = document.getElementById('ssRefreshBtn');
  const refreshIcon = document.getElementById('ssRefreshIcon');
  if (!card || !chipsEl || !insightEl) return;

  const d = getData();
  const hash = _ssDataHash(d);

  // Always update chips instantly
  chipsEl.innerHTML = _ssBuildStaticChips(d);

  // Skip AI call if data unchanged and not forced
  if (!force && hash === _ssLastHash) return;
  if (_ssLoading) return;
  _ssLoading = true;

  _ssLastHash = hash;
  insightEl.className = 'smart-stats-insight loading';
  insightEl.innerHTML = '<div class="ss-spinner"></div><span style="font-size:0.78rem;color:var(--muted)">جاري تحليل بياناتك…</span>';
  if (refreshBtn) { refreshBtn.disabled = true; refreshIcon.style.animation = 'ssSpin 0.8s linear infinite'; refreshIcon.style.display='inline-block'; }

  try {
    const insight = await _ssFetchInsight(d);
    insightEl.className = 'smart-stats-insight';
    insightEl.innerHTML = `<div class="ss-insight-text">${insight.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')}</div>`;
  } catch(e) {
    insightEl.className = 'smart-stats-insight';
    insightEl.innerHTML = `<div class="ss-error">⚠️ تعذّر تحميل التحليل الذكي — تحقق من الاتصال وحاول مجدداً.</div>`;
  } finally {
    _ssLoading = false;
    if (refreshBtn) { refreshBtn.disabled = false; refreshIcon.style.animation = ''; }
  }
}

function smartStatsRefresh() {
  _ssLastHash = ''; // force re-fetch
  smartStatsRender(true);
}

// Hook into showPage to trigger render when overview tab is opened
const _origShowPage = typeof showPage === 'function' ? showPage : null;

// ══════════════════════════════════════════
// NAVIGATION
// ══════════════════════════════════════════
// ── إحساس حي بسيط: اهتزاز خفيف جدًا مع أهم التفاعلات (تنقل بين تابات، سداد، تم) ──
// بيشتغل بس على الأجهزة اللي بتدعم navigator.vibrate (أغلب الموبايلات)، ومحدش هيحس بيه على الديسكتوب
function _liveHaptic(ms) { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms || 8); } catch(e) {} }
function _livePulse(el) { try { if (!el) return; el.classList.remove('live-pulse-success'); void el.offsetWidth; el.classList.add('live-pulse-success'); } catch(e) {} }
function showPage(name, el) {
  _liveHaptic(6);
  // تصفير مكان السكرول (الصفحة + أي حاوية بتاسكرول جوّاها) قبل ما نبدّل الصفحة —
  // عشان مايفضلش جزء من محتوى الصفحة القديمة باين فوق الهيدر الثابت للحظة بعد التبديل
  try { window.scrollTo(0, 0); } catch(e) {}
  document.querySelectorAll('.page.active').forEach(p => { p.scrollTop = 0; });
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  if (name === 'budget-analytics') {
    document.getElementById('page-budget').classList.add('active');
    el.classList.add('active');
    localStorage.setItem('activePage', name);
    bgtSwitchPage('analytics');
    return;
  }
  document.getElementById('page-' + name).classList.add('active');
  el.classList.add('active');
  localStorage.setItem('activePage', name);
  if (name === 'budget') { bgtRender(); bgtSwitchPage(localStorage.getItem('bgtActiveSubTab') || 'summary'); setTimeout(() => { try { bgtMaybeAskClose(); } catch(e) {} }, 500); }
  if (name === 'overview') { setTimeout(() => smartStatsRender(false), 80); }
  if (name === 'reminders') { _refreshRemindersUI(); togglePgReminderTypeUI(); }
  // إخفاء كل شرائط الملخص عند تغيير الصفحة ثم إعادة الفحص
  ['debtsStickyBar','offersStickyBar','fundsStickyBar'].forEach(id => {
    const b = document.getElementById(id); if (b) b.classList.remove('visible');
  });
  setTimeout(() => { if (window._stickyBarCheck) window._stickyBarCheck(); }, 50);
  const bc = document.querySelector('.bgt-content'); if (bc) bc.scrollTop = 0;
}

// ══════════════════════════════════════════
// TABS DRAG & DROP REORDER
// ══════════════════════════════════════════
(function initTabDrag() {
  const TABS_ORDER_KEY = 'tabsOrder_v1';
  let dragSrc = null;

  function applyOrder() {
    try {
      const order = JSON.parse(localStorage.getItem(TABS_ORDER_KEY) || '[]');
      if (!order.length) return;
      const container = document.getElementById('mainTabs');
      if (!container) return;
      const tabs = Array.from(container.querySelectorAll('.tab[data-page]'));
      const nonDrag = Array.from(container.children).filter(c => !c.classList.contains('tab'));
      // reorder
      order.forEach(page => {
        const tab = tabs.find(t => t.getAttribute('data-page') === page);
        if (tab) container.insertBefore(tab, nonDrag[0] || null);
      });
      // append remaining tabs not in order
      tabs.forEach(t => {
        if (!order.includes(t.getAttribute('data-page'))) {
          container.insertBefore(t, nonDrag[0] || null);
        }
      });
    } catch(e) {}
  }

  function saveOrder() {
    const container = document.getElementById('mainTabs');
    if (!container) return;
    const order = Array.from(container.querySelectorAll('.tab[data-page]')).map(t => t.getAttribute('data-page'));
    localStorage.setItem(TABS_ORDER_KEY, JSON.stringify(order));
  }

  function attachDrag() {
    const container = document.getElementById('mainTabs');
    if (!container) return;
    container.querySelectorAll('.tab[data-page]').forEach(tab => {
      tab.addEventListener('dragstart', e => {
        dragSrc = tab;
        tab.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      tab.addEventListener('dragend', () => {
        tab.classList.remove('dragging');
        container.querySelectorAll('.tab').forEach(t => t.classList.remove('drag-over'));
        saveOrder();
      });
      tab.addEventListener('dragover', e => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragSrc && tab !== dragSrc) {
          container.querySelectorAll('.tab').forEach(t => t.classList.remove('drag-over'));
          tab.classList.add('drag-over');
        }
      });
      tab.addEventListener('dragleave', () => tab.classList.remove('drag-over'));
      tab.addEventListener('drop', e => {
        e.preventDefault();
        if (dragSrc && tab !== dragSrc) {
          const allTabs = Array.from(container.querySelectorAll('.tab[data-page]'));
          const srcIdx = allTabs.indexOf(dragSrc);
          const dstIdx = allTabs.indexOf(tab);
          const nonDrag = Array.from(container.children).filter(c => !c.classList.contains('tab'));
          if (srcIdx < dstIdx) {
            container.insertBefore(dragSrc, tab.nextSibling || nonDrag[0] || null);
          } else {
            container.insertBefore(dragSrc, tab);
          }
          tab.classList.remove('drag-over');
          saveOrder();
        }
      });
    });
  }

  // Apply saved order then attach drag events
  document.addEventListener('DOMContentLoaded', () => { applyOrder(); attachDrag(); });
  // Also apply after short delay in case DOM is already ready
  setTimeout(() => { applyOrder(); attachDrag(); }, 50);
})();

// ══════════════════════════════════════════
// RENDER ALL
// ══════════════════════════════════════════
function render() {
  // تحديد الـ section الحالي اللي فيه focus — متعيدش رسمه لو فيه input نشط
  const ae = document.activeElement;
  const skipVisa   = ae && ae.closest && ae.closest('#visaGrid');
  const skipCerts  = ae && ae.closest && ae.closest('#certsGrid');
  const skipDebts  = ae && ae.closest && ae.closest('#debtsGrid');
  const skipWallets= ae && ae.closest && ae.closest('#walletsGrid');

  renderMonthNav();
  if (!skipVisa)    renderVisa();
  if (!skipCerts)   renderCerts();
  if (!skipWallets) renderWallets();
  if (!skipDebts)   renderDebts();
  if (!skipDebts)   renderFinishedDebts();
  renderOffers();
  renderFunds();
  updateSummary();
  renderMonthGlance();
  renderDueDates();
  renderPerformance();
  renderCompare();
  renderLockBanner();
  renderCertTimeline();
  renderFutureIncome();
  updateDueNotifBadge();
  updateStickyBars();
  updateHeaderStats();
}

// ══════════════════════════════════════════
// AUTO SAVE
// ══════════════════════════════════════════
let saveTimer = null;
function autoSave() {
  const d = getData();
  if (document.getElementById('visaNotes')) d.visaNotes = document.getElementById('visaNotes').value;
  // ⚠️ التعديل ده لسه معلّق ومش اتبعت لـ Firebase (هيتبعت بعد الـ debounce تحت) —
  // لازم نعلّم إن فيه تعديل معلّق فوراً، وإلا لو وصل snapshot من Firebase خلال
  // الـ 400ms دول، هيدور على investPendingCount (لسه صفر) ويمسح تعديلنا قبل ما يتبعت
  pendingDebouncedInvestEdit = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveState(); }, 400);
}

// ══════════════════════════════════════════
// EXPORT / IMPORT
// ══════════════════════════════════════════
// ── نسخة احتياطية كاملة (JSON) — ملف واحد بيغطّي كل التبويبات:
//    الفيزا / الشهادات والصناديق / العروض والنقاط / المديونيات (كلها جوّه state الشهري)
//    + المحافظ + التذكيرات + الميزانية ──
const BACKUP_APP_ID = 'mataa-backup';
const BACKUP_VERSION = 2;
const _BK_MONTH_RE = /^\d{4}-\d{2}$/;
const _BK_MONTH_ARRAYS = ['visa', 'certs', 'debts', 'wallets', 'offers', 'funds', 'finishedFunds', 'finishedDebts'];

function _bkIsObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function _bkClone(x) { return JSON.parse(JSON.stringify(x)); }

// بيبني كائن النسخة الاحتياطية من الحالة الحالية في الذاكرة
function buildBackup() {
  const st = _bkClone(state);
  delete st.__wallets; delete st.__reminders; delete st.__lastUpdated; // بيانات مزامنة داخلية — بتتحفظ تحت في أماكنها الصحيحة
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      state: st,
      wallets: _bkClone(globalWallets || []),
      reminders: _bkClone(customReminders || []),
      baseData: _bkCollectBase(st),
      budget: (typeof BG !== 'undefined' && BG.years && BG.years.length && !_bkBudgetNotReady())
        ? _bkClone({ years: BG.years, expCats: BGT_CATS, incCats: BGT_INC_CATS })
        : null
    }
  };
}


// ── حارس المزامنة: ما نصدّرش ميزانية لسه ما اتحمّلتش من السحابة (كانت بتطلع فاضية/seed وبتبوّظ الاستيراد بعدين) ──
function _bkBudgetNotReady() {
  try {
    if (window._fbUser && !bgtFbLoaded) return true;
    const known = window._bgtKnownCount || 0;
    return known >= 8 && _bgtItemCount(BG.years) < known * 0.5;
  } catch (e) { return false; }
}
function _bkRichness(m) { return ((m && m.items) || []).length + ((m && m.incomeSources) || []).length; }
// دمج الميزانية بدل الاستبدال: كل شهر بياخد النسخة الأغنى (بنود أكتر) — مفيش بيانات بتتمسح
function _bkMergeBudget(cur, imp) {
  const nm = x => _normDigits(_stripInvisible(x));
  const out = _bkClone(cur && cur.years && cur.years.length ? cur : { years: [], expCats: BGT_CATS, incCats: BGT_INC_CATS });
  (imp.years || []).forEach(iy => {
    const oy = out.years.find(y => nm(y.name) === nm(iy.name));
    if (!oy) { out.years.push(_bkClone(iy)); return; }
    (iy.months || []).forEach((im, idx) => {
      let j = oy.months.findIndex(m => _stripInvisible(m.name) === _stripInvisible(im.name));
      if (j < 0) j = idx < oy.months.length && !oy.months[idx].name ? idx : -1;
      if (j < 0) { oy.months.push(_bkClone(im)); return; }
      if (_bkRichness(im) >= _bkRichness(oy.months[j])) oy.months[j] = _bkClone(im);
    });
  });
  out.years.sort((a, b) => nm(a.name) < nm(b.name) ? -1 : 1);
  const union = (a, b) => { const r = (a || []).slice(); (b || []).forEach(c => { if (!r.find(x => x.k === c.k)) r.push(c); }); return r; };
  out.expCats = union(imp.expCats, cur && cur.expCats);
  out.incCats = union(imp.incCats, cur && cur.incCats);
  return out;
}
// بعد الاستيراد: استنى لحد ما كل الكتابات توصل Firebase فعلاً، وبلّغ المستخدم
function _bkConfirmCloud() {
  if (!window._fbUser) return;
  const t0 = Date.now();
  const iv = setInterval(() => {
    const idle = investPendingCount === 0 && budgetPendingCount === 0 && !pendingDebouncedInvestEdit && !pendingDebouncedBudgetEdit;
    if (idle && Date.now() - t0 > 1200) { clearInterval(iv); toast('☁️ البيانات اترفعت للسحابة وتزامنت'); }
    else if (Date.now() - t0 > 25000) { clearInterval(iv); toast('⚠️ الرفع للسحابة اتأخر — اتأكد من النت وما تقفلش التطبيق'); }
  }, 400);
}

// ══ 📅 كل الشهور: الفيزا / المحافظ / المديونيات — الشهور السابقة + توقع القادمة ══
function _whKey(n) { return String(n || '').replace(/[.#$\/\[\]]/g, '_'); }
function _moLabel(k) { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }); }
function _moAdd(k, n) { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
const _MO_COL = { paid: 'var(--accent2)', partial: 'var(--accent3)', due: 'var(--danger)', none: 'var(--muted)' };
const _MO_BADGE = { paid: ['badge-paid', '✓'], partial: ['badge-pending', 'جزئي'], due: ['badge-danger', 'لم يُسدد'] };
// صف جوه الشهر: الاسم + المبلغ + شارة الحالة (بنفس مكونات التطبيق)
function _moRow(name, amt, sub, st, est) {
  const bd = _MO_BADGE[st];
  return '<div style="display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;margin-bottom:10px;' + (est ? 'opacity:.75;' : '') + '">' +
    '<div style="flex:1 1 auto;min-width:0"><div style="font-weight:700;font-size:var(--fs-sm);overflow-wrap:anywhere;line-height:1.35">' + name + '</div>' + (sub ? '<div class="cc-sub">' + sub + '</div>' : '') + '</div>' +
    '<div style="display:flex;align-items:center;gap:6px;flex:0 0 auto;white-space:nowrap">' + (bd ? '<span class="badge ' + bd[0] + '">' + bd[1] + '</span>' : '') +
    '<b style="font-size:.88rem;font-weight:800;min-width:64px;text-align:left">' + (est ? '~' : '') + amt + '</b></div></div>';
}
// كارت الشهر: item-card + cc-card (نفس كارت الفيزا والمديونيات) — الضغط على الرأس يفتح التفاصيل
function _moMonth(label, st, stats, rowsHtml, est, open) {
  const stat = stats.map(x => '<span class="cc-stat" style="flex:1 1 calc(50% - 6px);display:flex;justify-content:space-between;align-items:center;gap:6px;white-space:nowrap">' + x[0] + ': <b style="display:inline;margin:0;font-size:.82rem' + (x[2] ? ';color:' + x[2] : '') + '">' + x[1] + '</b></span>').join('');
  return '<div class="item-card cc-card fin-st' + (open ? ' cc-open' : '') + '" style="--st:' + (FIN_ST[st] || FIN_ST.mute) + ';margin-bottom:10px' + (est ? ';border-style:dashed' : '') + '">' +
    '<div class="cc-head"><div class="cc-head-main"><div class="cc-title">' + label + (est ? ' <span class="cc-sub" style="display:inline">(متوقع)</span>' : '') + '</div>' +
    (stat ? '<div class="cc-stats" style="display:flex;flex-wrap:wrap;gap:6px">' + stat + '</div>' : '') + '</div><span class="cc-chevron">▼</span></div>' +
    '<div class="cc-body"><div class="cc-body-inner" style="display:block"><div style="display:block;width:100%">' + (rowsHtml || '<div class="cc-sub" style="width:100%">مفيش بيانات مسجّلة للشهر ده.</div>') + '</div></div></div></div>';
}
function _moMonths(all) {
  const allPast = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  if (!allPast.length) return { past: [], future: [], allPast };
  return { past: all ? allPast : allPast.slice(-6), future: [1, 2, 3].map(i => _moAdd(allPast[allPast.length - 1], i)), allPast };
}

// نفس ترتيب تاب الفيزا (القايمة اللي فوق) بينعكس على الشهور والعوائد
function _moSortActive() { return getSortMode('visa') !== 'default'; }
function _moSortedVisa(arr) {
  arr = arr || [];
  if (!_moSortActive()) return arr;
  try { return getSortedIndices(arr, getSortMode('visa'), 'dueDay').map(i => arr[i]); } catch (e) { return arr; }
}
// نقاط الشهر ده من تبويب الفيزا بتاعه (للعرض جوه كارت الشهر)
function _moPtsStat(k) {
  try {
    const p = bgtGetVisaPointsTotal(k);
    if (!p) return [];
    return [['نقاط', (p < 0 ? '-' : '') + fmt(Math.round(Math.abs(p))), p < 0 ? 'var(--danger)' : 'var(--accent2)']];
  } catch (e) { return []; }
}
// شهر الميزانية المقابل لمفتاح "YYYY-MM"
function _moBgtMonth(k) {
  try {
    const yn = parseInt(k.slice(0, 4)), mi = parseInt(k.slice(5)) - 1;
    const y = (BG.years || []).find(y => parseInt((_normDigits(String(y.name)).match(/\d{4}/) || [])[0]) === yn);
    return y ? (y.months || []).find(m => _bgtCalMonthIdx(m) === mi) : null;
  } catch (e) { return null; }
}
function _moReturnsHtml(all) {
  const M = _moMonths(all); if (!M.past.length) return '<div class="cc-sub">لسه مفيش شهور.</div>';
  const lastKey = M.allPast[M.allPast.length - 1];
  const head = '<button class="btn btn-secondary" style="width:100%;margin-bottom:12px" onclick="document.getElementById(\'moModal\').remove();openCertPayModal()">📆 يوم نزول عائد الشهادات</button>';
  const out = M.past.slice().reverse().map(k => {
    const m = _moBgtMonth(k);
    if (!m) return _moMonth(_moLabel(k), 'mute', [['الحالة', 'مفيش بيانات ميزانية']], '', false);
    const certs = (m.closed && m.lockedCertsReturn !== undefined) ? m.lockedCertsReturn : (m._autoCertsReturn || 0);
    const pts = bgtGetEffectivePoints(m);
    const tot = certs + pts;
    const rows = _moRow('عوائد الشهادات والصناديق', fmt(Math.round(certs)), '', 'none') + _moRow('نقاط الفيزا والمحافظ', (pts < 0 ? '-' : '') + fmt(Math.round(Math.abs(pts))), m.closed ? '🔒 مثبّتة' : '', 'none');
    const _st = state[k];
    const _bk = _st ? _moSortedVisa(_st.visa).map(v => ({ n: (v.name || '').trim(), pct: parseNum(v.pointsPct), p: parseNum(v.required) * parseNum(v.pointsPct) / 100 })).filter(x => x.pct && x.p).sort((x, y) => _moSortActive() ? 0 : y.p - x.p) : [];
    const _bkRows = _bk.map(x => _moRow('🎁 ' + x.n, (x.p < 0 ? '-' : '') + fmt(Math.round(Math.abs(x.p))), x.pct + '%', 'none')).join('');
    return _moMonth(_moLabel(k), tot ? 'info' : 'mute', [['الإجمالي', fmt(Math.round(tot))], ['شهادات', fmt(Math.round(certs))], ['نقاط', (pts < 0 ? '-' : '') + fmt(Math.round(Math.abs(pts)))]], rows + (_bkRows ? '<div class="cc-sub" style="margin:8px 0;font-weight:800">النقاط حسب البطاقة</div>' + _bkRows : ''), false, k === lastKey);
    return _moMonth(_moLabel(k), tot ? 'info' : 'mute', [['الإجمالي', fmt(Math.round(tot))], ['شهادات', fmt(Math.round(certs))], ['نقاط', (pts < 0 ? '-' : '') + fmt(Math.round(Math.abs(pts)))]], rows, false, k === lastKey);
  });
  return head + out.join('');
}
function _moBuildHtml(tab, all) {
  if (tab === 'returns') return _moReturnsHtml(all);
  const M = _moMonths(all); if (!M.past.length) return '<div class="cc-sub">لسه مفيش شهور.</div>';
  const lastKey = M.allPast[M.allPast.length - 1];
  const out = [], fut = [];
  const _futHtml = () => fut.length ? '<div class="cc-sub" style="margin:14px 0 8px;font-weight:800">القادمة (تقدير)</div>' + fut.join('') : '';
  if (tab === 'visa') {
    const last3 = M.allPast.slice(-3); const avg = {};
    last3.forEach(k => (state[k].visa || []).forEach(v => { const r = parseNum(v.required); if (r > 0) (avg[v.name] = avg[v.name] || []).push(r); }));
    M.future.slice().reverse().forEach(k => {
      const names = Object.keys(avg); if (!names.length) return;
      const est = n => avg[n].reduce((a, b) => a + b, 0) / avg[n].length;
      fut.push(_moMonth(_moLabel(k), 'mute', [['متوقع', fmt(Math.round(names.reduce((s2, n) => s2 + est(n), 0)))]], names.map(n => _moRow(n, fmt(Math.round(est(n))), '', 'none', true)).join(''), true));
    });
    M.past.slice().reverse().forEach(k => {
      const cards = _moSortedVisa(state[k].visa).map(v => { const req = parseNum(v.required), paid = parseNum(v.paidAmount); return { n: v.name, req, paid: (v.paid && !paid) ? req : paid, pct: parseNum(v.pointsPct), pts: req * parseNum(v.pointsPct) / 100, day: parseInt(v.dueDay) || 0, nm: !!_visaNextDueMode(v) }; }).filter(c => c.req > 0 || c.paid > 0).sort((a, b) => _moSortActive() ? 0 : b.paid - a.paid);
      const paid = cards.reduce((s2, c) => s2 + c.paid, 0), req = cards.reduce((s2, c) => s2 + c.req, 0), rem = Math.max(0, req - paid);
      const rows = cards.map(c => { const st = (c.req > 0 && c.paid >= c.req) ? 'paid' : c.paid > 0 ? 'partial' : 'due'; const _sub = [c.day ? '📅 يوم السداد <b>' + c.day + '</b>' + (c.nm ? ' (الشهر القادم)' : '') : '', c.req > 0 && st !== 'paid' ? '<b style="color:var(--danger)">المتبقي ' + fmt(Math.round(Math.max(0, c.req - c.paid))) + '</b> من ' + fmt(c.req) : '', c.pct ? '🎁 ' + (c.pts < 0 ? '-' : '') + fmt(Math.round(Math.abs(c.pts))) + ' نقطة (' + c.pct + '%)' : ''].filter(Boolean).join(' · '); return _moRow(c.n, fmt(c.paid), _sub, st); }).join('');
      out.push(_moMonth(_moLabel(k), !cards.length ? 'mute' : rem > 0 ? 'partial' : 'paid', cards.length ? [['مسدد', fmt(Math.round(paid))], ['كروت', String(cards.length)], ['المتبقي', fmt(Math.round(rem)), rem > 0 ? 'var(--danger)' : 'var(--accent2)']].concat(_moPtsStat(k)) : [['الحالة', 'لسه مفيش سداد مسجّل']], rows, false, k === lastKey));
    });
    return out.join('') + _futHtml();
  }
  if (tab === 'wallets') {
    const H = state.__walletHist || {};
    M.past.slice().reverse().forEach(k => {
      const rec = H[k] || {}; const names = Object.keys(rec).filter(n => rec[n] > 0).sort((a, b) => rec[b] - rec[a]);
      const tot = names.reduce((s2, n) => s2 + rec[n], 0);
      // المتبقي لكل محفظة = الحد الحالي − استخدام الشهر
      const _lim = n => { const w = (globalWallets || []).find(x => (x.name || '').trim() === String(n).trim()); return w ? parseNum(w.limit) : 0; };
      let avTot = 0, hasLim = false;
      const wRows = names.map(n => {
        const lim = _lim(n), av = lim - rec[n];
        if (lim > 0) { hasLim = true; avTot += av; }
        const sub = lim > 0 ? '<b style="color:' + (av < 0 ? 'var(--danger)' : 'var(--accent2)') + '">المتبقي ' + fmt(Math.round(av)) + '</b> من ' + fmt(lim) : '';
        return _moRow(n, fmt(rec[n]), sub, 'none');
      }).join('');
      const wStats = names.length ? [['استخدام', fmt(Math.round(tot))], ['محافظ', String(names.length)]].concat(hasLim ? [['المتبقي', fmt(Math.round(avTot)), avTot < 0 ? 'var(--danger)' : 'var(--accent2)']] : []) : [['الحالة', 'لسه ما اتسجلش']];
      out.push(_moMonth(_moLabel(k), names.length ? 'info' : 'mute', wStats, wRows, false, k === lastKey));
    });
    return (Object.keys(H).length ? '' : '<div class="cc-sub" style="margin-bottom:10px">السجل بيبدأ من أول بند تضيفه لأي محفظة بعد التحديث ده (الشهور اللي فاتت مش محفوظة).</div>') + out.join('');
  }
  const keyOf = (arr, i) => arr[i].name + '#' + _bkOcc(arr, i);
  const lastArr = state[lastKey].debts || [];
  M.future.slice().reverse().forEach(k => {
    const j = M.future.indexOf(k) + 1; const rows = []; let tot = 0;
    lastArr.forEach(d => {
      const mon = parseNum(d.monthly), rem = parseNum(d.remaining); if (mon <= 0 || rem <= 0) return;
      const paidNow = parseNum((d.monthlyPaid || {})[lastKey]) > 0 || d.paid;
      const amt = Math.min(mon, Math.max(0, rem - mon * (j - 1 + (paidNow ? 0 : 1)))); if (amt <= 0) return;
      tot += amt; rows.push(_moRow(d.name, fmt(Math.round(amt)), '', 'none', true));
    });
    if (rows.length) fut.push(_moMonth(_moLabel(k), 'mute', [['أقساط متوقعة', fmt(Math.round(tot))]], rows.join(''), true));
  });
  M.past.slice().reverse().forEach(k => {
    const a = state[k].debts || []; let due = 0, paid = 0;
    const rows = a.map((d, i) => {
      const mon = parseNum(d.monthly); if (mon <= 0) return '';
      const li = lastArr.findIndex((x, ix) => keyOf(lastArr, ix) === keyOf(a, i));
      const pd = Math.max(parseNum((d.monthlyPaid || {})[k]), li >= 0 ? parseNum((lastArr[li].monthlyPaid || {})[k]) : 0, d.paid ? mon : 0);
      due += mon; paid += Math.min(pd, mon);
      const st = pd >= mon * 0.99 ? 'paid' : pd > 0 ? 'partial' : 'due';
      return _moRow(d.name, fmt(mon), [parseInt(d.dueDay) > 0 ? '📅 يوم السداد <b>' + parseInt(d.dueDay) + '</b>' : '', pd > 0 && st !== 'paid' ? 'مسدد ' + fmt(pd) : ''].filter(Boolean).join(' · '), st);
    }).join('');
    const rem = Math.max(0, due - paid);
    out.push(_moMonth(_moLabel(k), !due ? 'mute' : rem > 0.5 ? 'due' : 'paid', due ? [['الأقساط', fmt(Math.round(due))], ['مسدد', fmt(Math.round(paid))], ['المتبقي', fmt(Math.round(rem)), rem > 0.5 ? 'var(--danger)' : 'var(--accent2)']] : [['الحالة', 'مفيش أقساط']], rows, false, k === lastKey));
  });
  return out.join('') + _futHtml();
}
window.monthsOverviewOpen = function (tab, all) {
  tab = tab || 'visa';
  const old = document.getElementById('moModal'); if (old) old.remove();
  const w = document.createElement('div'); w.id = 'moModal'; w.className = 'modal-overlay open';
  const tabs = [['visa', '💳 الفيزا'], ['wallets', '👛 المحافظ'], ['debts', '📄 المديونيات'], ['returns', '💰 العوائد']];
  w.innerHTML = '<div class="modal-box" dir="rtl" style="max-width:560px;max-height:90vh;overflow:auto">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><div class="modal-title" style="margin:0">📅 كل الشهور</div><button id="moClose" class="hdr-dropdown-close">✕</button></div>' +
    '<div class="bgt-subtabs">' + tabs.map(t => '<button class="bgt-subtab' + (t[0] === tab ? ' active' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    '<label class="cc-sub" style="display:flex;align-items:center;gap:6px;margin:0 0 10px"><input type="checkbox" id="moAll" ' + (all ? 'checked' : '') + ' style="accent-color:var(--accent)"> عرض كل الشهور (الافتراضي آخر 6)</label>' +
    '<div>' + _moBuildHtml(tab, all) + '</div></div>';
  document.body.appendChild(w);
  const _moEsc = e => { if (e.key === 'Escape') { w.remove(); document.removeEventListener('keydown', _moEsc); } };
  document.addEventListener('keydown', _moEsc);
  w.addEventListener('click', ev => {
    const t = ev.target;
    if (t === w || (t.closest && t.closest('#moClose'))) { w.remove(); document.removeEventListener('keydown', _moEsc); return; }
    const tabBtn = t.closest('[data-t]'); if (tabBtn) { window.monthsOverviewOpen(tabBtn.dataset.t, document.getElementById('moAll').checked); return; }
    const head = t.closest('.cc-head'); if (head) head.closest('.cc-card').classList.toggle('cc-open');
  });
  w.querySelector('#moAll').addEventListener('change', e => window.monthsOverviewOpen(tab, e.target.checked));
};
window._hdrExtraBtn = function (id, title, svg, text, fn) {
  const wrap = document.getElementById('hdrBtnsWrap') || document.querySelector('.header-actions'); if (!wrap || document.getElementById(id)) return !!wrap;
  let g = document.getElementById('hdrExtraGroup');
  if (!g) { g = document.createElement('div'); g.className = 'hdr-group'; g.id = 'hdrExtraGroup'; wrap.insertBefore(g, wrap.firstChild); }
  const b = document.createElement('button'); b.id = id; b.className = 'hbtn'; b.title = title;
  b.innerHTML = '<svg class="hicon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + svg + '</svg><span class="hbtn-text"> ' + text + '</span>';
  b.onclick = fn; g.appendChild(b); return true;
};
(function _moBtn() {
  let n = 0; const iv = setInterval(() => {
    if (window._hdrExtraBtn('moBtn', 'كل الشهور', '<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 10h18M8 14h3M13 14h3M8 17.5h3"/>', 'الشهور والعوائد', () => window.monthsOverviewOpen('visa', false)) || ++n > 40) clearInterval(iv);
  }, 500);
})();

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


// ══════════════════════════════════════════
// MONTH NAVIGATOR (شريط شهور الاستثمار) - فكرة ١
// ══════════════════════════════════════════
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function monthLabel(key) {
  const [y, m] = key.split('-');
  return `${AR_MONTHS[parseInt(m)-1]} ${y}`;
}
function renderMonthNav() {
  const keys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const pills = keys.map(k => {
    const locked = state[k] && state[k].closed;
    return `<button class="month-nav-pill ${k===currentMonth?'active':''} ${locked?'locked':''}" onclick="switchMonth('${k}')">${monthLabel(k)}</button>`;
  }).join('');
  // شريط الفيزا
  const scroll = document.getElementById('monthNavScroll');
  if (scroll) {
    const _pl = scroll.scrollLeft, _had = !!scroll.firstChild;
    scroll.innerHTML = pills;
    _vxCenterActive(scroll, scroll.querySelector('.active'), _had ? _pl : null);
  }
}
function _vxSwapVisa(dir) {
  const pg = document.getElementById('page-visa');
  if (pg && pg.classList.contains('active')) _vxSwapAnim([...pg.children].filter(x => x.id !== 'monthNavBar'), dir);
}
function switchMonth(key) {
  if (!state[key]) return;
  const _dir = key > currentMonth ? 1 : -1, _same = key === currentMonth;
  currentMonth = key;
  ensureMonth();
  localStorage.setItem('activeMonth', key);
  render();
  if (!_same) _vxSwapVisa(_dir);
}
function navMonth(dir) {
  const keys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const idx = keys.indexOf(currentMonth);
  const next = idx + dir;
  if (next >= 0 && next < keys.length) switchMonth(keys[next]);
  else if (dir > 0) createNewMonth();
  else toast('ℹ️ مفيش شهر أقدم');
}
function createNewMonth() {
  // الشهر التالي للأحدث الموجود
  const keys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const lastKey = keys.length ? keys[keys.length-1] : currentMonth;
  const [y, m] = lastKey.split('-').map(Number);
  let ny = y, nm = m + 1;
  if (nm > 12) { nm = 1; ny++; }
  const newKey = `${ny}-${String(nm).padStart(2,'0')}`;
  if (state[newKey]) { switchMonth(newKey); toast('ℹ️ الشهر ده موجود بالفعل'); return; }
  currentMonth = newKey;
  ensureMonth();
  localStorage.setItem('activeMonth', newKey);
  render();
  _vxSwapVisa(1);
  toast(`✅ تم بدء شهر ${monthLabel(newKey)}`);
}

// ══════════════════════════════════════════
// ملخص الشهر السريع - فكرة ٢
// ══════════════════════════════════════════
function computeMonthStats(d, monthKey) {
  // ⚠️ إصلاح: لازم نفلتر withdrawnFundReturns بمفتاح شهر الـ d اللي بيتحسب فعلاً (monthKey)،
  // مش بالشهر المفتوح حالياً على الشاشة (currentMonth). قبل الإصلاح، أي استدعاء لـ computeMonthStats
  // على شهر غير الشهر النشط (مقارنة شهور، أداء كل الشهور، تصدير Excel/PDF لكل الشهور، ملخص كل الشهور)
  // كان بيفلتر عوائد الصناديق المسحوبة بمفتاح الشهر الحالي على الشاشة فقط، فتختفي عوائد الصناديق
  // المسحوبة في أي شهر تاني (زي يوليو) لما بتتحسب من شاشة شهر مختلف.
  const effectiveKey = monthKey || currentMonth;
  const visaReq = d.visa.reduce((s,v)=>s+parseNum(v.required),0);
  const visaPaid = d.visa.reduce((s,v)=>s+parseNum(v.paidAmount),0);
  const debtsMonthly = d.debts.reduce((s,dd)=>s+parseNum(dd.monthly),0);
  const certsReturn = d.certs.reduce((s,c)=>{
    if (c.type==='decreasing') return s+calcDecreasingMonthly(c);
    return s+(parseNum(c.amount)*parseNum(c.rate)/100/12);
  },0);
  const certsPrincipal = d.certs.reduce((s,c)=>s+parseNum(c.amount),0);
  // عائد الصناديق: نشطة (متحقق فعلياً حتى اليوم) + محقق من السحب في هذا الشهر
  const activeFundsReturn = (d.funds||[]).reduce((s,f)=>s+calcFundCurrentAppMonthReturn(f),0);
  const withdrawnFundsReturn = Object.values(d.withdrawnFundReturns||{})
    .filter(r=>r.month===effectiveKey)
    .reduce((s,r)=>s+parseNum(r.amount),0);
  const fundsReturn = activeFundsReturn + withdrawnFundsReturn;
  const fundsPrincipal = (d.funds||[]).reduce((s,f)=>s+parseNum(f.amount),0);
  const totalReturn = certsReturn + fundsReturn;
  const totalOut = visaReq + debtsMonthly;
  const net = totalReturn - totalOut;
  return { visaReq, visaPaid, visaRem: visaReq-visaPaid, debtsMonthly, certsReturn, certsPrincipal, fundsReturn, fundsPrincipal, totalReturn, totalOut, net };
}
// ── حساب متوسط التوفير الإجمالي من كل شهور التقارير ──
function calcOverallAvgSavings() {
  let months = [];
  (BG.years || []).forEach(y => y.months.forEach(m => months.push(m)));
  if (!months.length) return null;
  const incs = months.map(m => bgtTotalInc(m));
  const exps = months.map(m => bgtTotalExp(m));
  const totInc = incs.reduce((a, v) => a + v, 0);
  const totExp = exps.reduce((a, v) => a + v, 0);
  if (totInc <= 0) return null;
  const totNet = totInc - totExp;
  const pct = Math.round(totNet / totInc * 100);
  return { pct, totNet, totInc, months: months.length };
}

function renderMonthGlance() {
  const el = document.getElementById('monthGlanceContent');
  if (!el) return;
  const d = getData();
  const s = computeMonthStats(d);
  // مقارنة بالشهر السابق
  const keys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const idx = keys.indexOf(currentMonth);
  let netDelta = null;
  if (idx > 0 && state[keys[idx-1]]) {
    const prev = computeMonthStats(state[keys[idx-1]], keys[idx-1]);
    netDelta = s.net - prev.net;
  }
  let deltaHtml = '';
  if (netDelta !== null) {
    const up = netDelta >= 0;
    deltaHtml = `<div class="gl-sub" style="color:${up?'var(--accent2)':'var(--danger)'}">${up?'▲':'▼'} ${fmt(Math.abs(netDelta))} عن الشهر اللي فات</div>`;
  }
  el.innerHTML = `
    <div style="font-size:0.95rem;font-weight:800;color:var(--accent);margin-bottom:12px">${monthLabel(currentMonth)}</div>
    <div class="glance-grid">
      <div class="glance-box" style="background:var(--surface);border-color:var(--border)">
        <div class="gl-label"><span style="font-size:12px;display:inline-block;vertical-align:middle;line-height:1">💰</span> المستثمر (شهادات + صناديق)</div>
        <div class="gl-value" style="color:var(--accent)">${fmt(s.certsPrincipal + s.fundsPrincipal)}</div>
        <div class="gl-sub">${d.certs.length} شهادة + ${(d.funds||[]).length} صندوق</div>
      </div>
      ${(()=>{const avg=calcOverallAvgSavings();if(!avg)return`<div class="glance-box" style="background:var(--surface);border-color:var(--border)"><div class="gl-label">💹 متوسط التوفير</div><div class="gl-value" style="color:var(--muted)">—</div><div class="gl-sub">مفيش بيانات تقارير</div></div>`;const color=avg.pct>=0?'var(--accent2)':'var(--danger)';return`<div class="glance-box" style="background:var(--surface);border-color:var(--border)"><div class="gl-label">💹 متوسط التوفير الإجمالي</div><div class="gl-value" style="color:${color}">${avg.pct>=0?'+':''}${avg.pct}%</div><div class="gl-sub">${avg.months} شهر من التقارير</div></div>`;})()} 
      <div class="glance-box" style="background:#fdf5e6;border-color:#e8c87a">
        <div class="gl-label"><span style="font-size:12px;display:inline-block;vertical-align:middle;line-height:1">💳</span> إجمالي المصروف</div>
        <div class="gl-value" style="color:var(--accent3)">${fmt(s.totalOut)}</div>
        <div class="gl-sub">فيزا + أقساط</div>
      </div>
      <div class="glance-box" style="background:${s.net>=0?'var(--surface)':'rgba(220,38,38,0.08)'};border-color:${s.net>=0?'var(--border)':'rgba(220,38,38,0.3)'}">
        <div class="gl-label">🏆 الصافي</div>
        <div class="gl-value" style="color:${s.net>=0?'var(--accent2)':'var(--danger)'}">${fmt(s.net)}</div>
        ${deltaHtml || `<div class="gl-sub">${s.net>=0?'✅ فائض':'⚠️ عجز'}</div>`}
      </div>
    </div>
    ${renderGoalTracker(d, s)}`;
}

// متابعة الهدف الشهري - فكرة ٥
function renderGoalTracker(d, s) {
  const goal = parseNum(d.monthlyGoal);
  const actual = s.visaPaid;  // المبلغ المسدد فعلياً هذا الشهر
  let bar = '';
  if (goal > 0) {
    const pct = Math.min((actual / goal) * 100, 100);
    const reached = actual >= goal;
    const diff = actual - goal;
    const color = reached ? 'var(--accent2)' : 'var(--accent3)';
    let msg;
    if (reached) {
      msg = `<span style="color:var(--accent2);font-weight:800">✅ تحقق الهدف${diff>0?` وزيادة ${fmt(diff)} ج.م`:''}</span>`;
    } else {
      msg = `<span style="color:var(--accent3);font-weight:800">باقي ${fmt(goal-actual)} ج.م للوصول للهدف</span>`;
    }
    bar = `
      <div style="display:flex;justify-content:space-between;font-size:0.72rem;margin-bottom:5px">
        <span style="color:var(--text2);font-weight:700">المسدّد: ${fmt(actual)} ج.م</span>
        <span style="color:${color};font-weight:800">${pct.toFixed(0)}% من ${fmt(goal)}</span>
      </div>
      <div style="background:var(--border);border-radius:20px;height:9px;overflow:hidden">
        <div style="height:100%;border-radius:20px;width:${pct}%;background:${color};transition:width 0.6s"></div>
      </div>
      <div style="font-size:0.74rem;margin-top:6px;text-align:center">${msg}</div>`;
  } else {
    bar = `<div style="font-size:0.74rem;color:var(--muted);text-align:center;padding:4px">حدّد هدف تسديد شهري عشان تتابع تقدّمك</div>`;
  }
  return `
    <div style="margin-top:16px;padding:13px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius)">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap">
        <div style="font-size:0.82rem;font-weight:800;color:var(--text)">🎯 هدف التسديد الشهري</div>
        <div style="display:flex;align-items:center;gap:6px">
          <input class="cell-input" type="number" lang="en" inputmode="decimal" value="${d.monthlyGoal||''}" placeholder="مثال: 252500" onchange="setMonthlyGoal(this.value)" style="width:130px;font-weight:700">
          <span style="font-size:0.72rem;color:var(--muted)">ج.م</span>
        </div>
      </div>
      ${bar}
    </div>`;
}
function setMonthlyGoal(val) {
  if (lockGuard()) return;
  const d = getData();
  d.monthlyGoal = parseNum(val);
  saveState();
  renderMonthGlance();
  toast('🎯 تم تحديد الهدف الشهري');
}

// ══════════════════════════════════════════
// تقويم المواعيد القادمة - فكرة ١٢
// ══════════════════════════════════════════
// دمج ذكي: عناصر من نفس النوع، نفس اليوم، ونفس الاسم (fuzzy) بتتجمع في صف واحد
// (نفس فكرة تجميع "تفاصيل عائد الشهادات والصناديق" — زي ca 268 + ca 150 + ca 50 → ca (3))
function toggleCertReceived(idxOrArr) {
  const idxs = Array.isArray(idxOrArr) ? idxOrArr : [idxOrArr];
  const certs = getData().certs;
  const curKey = getCurrentMonthKey();
  // نحدد الاتجاه بناءً على أول شهادة (كلهم بنفس الحالة أصلاً عشان بس اتجمعوا سوا لو نفس done)
  const first = certs[idxs[0]];
  if (!first) return;
  if (!first.receivedMonths) first.receivedMonths = {};
  const willReceive = !first.receivedMonths[curKey];
  let names = [];
  idxs.forEach(idx => {
    const c = certs[idx];
    if (!c) return;
    if (!c.receivedMonths) c.receivedMonths = {};
    if (willReceive) c.receivedMonths[curKey] = true; else delete c.receivedMonths[curKey];
    names.push(c.bank || 'شهادة');
  });
  const label = idxs.length > 1 ? `${names[0]} (${idxs.length})` : names[0];
  toast(willReceive ? '✅ تم تأكيد استلام عائد ' + label : '↩️ اتلغى تأكيد استلام عائد ' + label);
  autoSave();
  updateDueNotifBadge();
  if (document.getElementById('dueContent')) renderDueDates();
  _dueRefreshOpen();
}
function _groupDueItems(items) {
  const groups = [];
  items.forEach(it => {
    const key = (it.groupKey || it.name || '').trim();
    const found = groups.find(g =>
      g.type === it.type && g.done === it.done && g.dueKey === it.dueKey && !it.carryKey && g.yearlyDaysUntil === it.yearlyDaysUntil &&
      // نفس اليوم — أو الاتنين متأخرين (المتأخر بيتجمّع حتى لو اليوم مختلف)
      (g.day === it.day || (g.overdue && it.overdue && !it.custom)) &&
      (it.custom ? g.groupKey === key : _dueSameName(g.groupKey, key))
    );
    if (found) {
      found.amount = (Number(found.amount) || 0) + (Number(it.amount) || 0);
      found.count++;
      found._keys.push(key);
      found.overdue = !!(found.overdue || it.overdue);
      found.daysLate = Math.max(found.daysLate || 0, it.daysLate || 0);
      if (it.businessDaysUntil !== undefined) found.businessDaysUntil = Math.min(found.businessDaysUntil ?? 99, it.businessDaysUntil);
      if (it.daysUntil !== undefined) found.daysUntil = Math.min(found.daysUntil ?? 999, it.daysUntil);
      found.debtIdx = undefined;
      if (it.debtIdx !== undefined) found.debtIdxs.push(it.debtIdx);
      if (it.certIdx !== undefined) found.certIdxs.push(it.certIdx);
      if (it.visaIdx !== undefined) found.visaIdxs.push(it.visaIdx);
    } else {
      groups.push({ ...it, groupKey: key, _keys: [key], count: 1, certIdxs: it.certIdx !== undefined ? [it.certIdx] : [], debtIdxs: it.debtIdx !== undefined ? [it.debtIdx] : [], visaIdxs: it.visaIdx !== undefined ? [it.visaIdx] : [] });
    }
  });
  groups.forEach(g => {
    if (g.count > 1) {
      // الاسم المعروض = أقصر اسم في المجموعة من غير أرقام في الآخر (ca 268 + ca 150 → ca)
      const shortest = g._keys.slice().sort((x, y) => x.length - y.length)[0] || g.groupKey;
      g.groupKey = shortest.replace(/[\s\-_]*[0-9\u0660-\u0669]+\s*$/, '').trim() || shortest;
    }
    if (g.count > 1 && g.isYearly) g.groupKey = 'تجديد الفيزا';
    g.displayName = g.count > 1 ? `${g.groupKey} (${g.count})` : g.name;
  });
  return groups;
}
function renderDueDates() {
  const el = document.getElementById('dueContent');
  if (!el) return;
  const d = getData();
  const today = new Date();
  const todayDay = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth()+1, 0).getDate();
  const items = [];
  d.visa.forEach((v, vIdx) => {
    const day = parseInt(v.dueDay);
    if (!day) return;
    const req = parseNum(v.required);
    const paid = parseNum(v.paidAmount);
    const rem = _r2(req - paid);
    const done = v.paid || (rem <= 0 && req > 0);
    // لا تُدرج البطاقات الفارغة (مطلوب = 0 ومسدد = 0)
    if (req === 0 && paid === 0) return;
    items.push({ name: v.name || 'بطاقة', groupKey: v.name || 'بطاقة', type: '💳 فيزا', day, amount: rem, done, isIncome:false, visaIdx: vIdx, nextMode: _visaNextDueMode(v) });
  });
  d.visa.forEach((v, vIdx) => {
    if (parseNum(v.renewFee) <= 0) return;
    const ren = _visaNextRenewal(v);
    if (!ren) return;
    items.push({ name: (v.name || 'بطاقة') + ' — تجديد سنوي', groupKey: 'visa-renew-' + vIdx, type: '🔄 تجديد الفيزا', day: ren.target.getDate(), amount: parseNum(v.renewFee), done: false, isIncome: false, visaIdx: vIdx, isYearly: true, yearlyDaysUntil: ren.daysUntil, yearlyWeekday: ren.weekday });
  });
  items.push(..._visaCarry(today));
  const curMonthKeyForCerts = getCurrentMonthKey();
  d.certs.forEach((c, cIdx) => {
    const day0 = parseInt(c.dayOfMonth);
    if (!day0) return;
    const day = certPayDay(day0);
    const monthly = c.type === 'decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
    const received = !!(c.receivedMonths && c.receivedMonths[curMonthKeyForCerts]);
    // مفتاح التجميع = اسم البنك بس (من غير رقم/كود الشهادة) عشان شهادات نفس البنك تتجمع مع بعض
    items.push({ name: `${c.bank} ${c.num||''}`.trim(), groupKey: (c.bank||'شهادة').trim(), type: '🏦 عائد شهادة', day, amount: monthly, done: received, isIncome:true, certIdx: cIdx });
  });
  d.debts.forEach((dd, dIdx) => {
    const nd = getDebtNextDue(dd, today); if (!nd) return;
    items.push({ name: dd.name || 'قسط', groupKey: dd.name || 'قسط', type: '📋 قسط', day: nd.due.getDate(), amount: nd.amount, done: false, isIncome: false, debtIdx: dIdx,
      businessDaysUntil: nd.bdays, alertDays: debtAlertDays(dd), exact: true, dueKey: nd.key, daysUntil: nd.daysUntil, overdue: nd.overdue, daysLate: nd.daysLate,
      weekdayLbl: _weekdayArOf(nd.due), dueLbl: _debtDueLbl(nd) });
  });
  if (!items.length) {
    el.innerHTML = '<div class="empty">لا توجد مواعيد محددة. أضف "يوم الاستحقاق" للبطاقات أو الأقساط.</div>';
    return;
  }
  const _refP = _alertRef(d);
  items.forEach(it => {
    if (it.exact) { _applyFz(it, _refP); return; }
    let daysUntil = it.day - todayDay;
    // القسط/الاستحقاق اتأخر (يومه فات الشهر ده) ولسه مش متسدد → يفضل "متأخر" لحد ما يتسدد فعلاً
    let overdue = !it.done && it.day < todayDay;
    if (daysUntil < 0) daysUntil += daysInMonth;
    if (it.nextMode) { overdue = false; daysUntil = Math.round((_visaDueNextDate(it.day, today, (d.visa || [])[it.visaIdx]) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000); }
    it.daysUntil = it.isYearly ? it.yearlyDaysUntil : daysUntil;
    it.overdue = it.isYearly ? false : overdue;
    if (it.type === '💳 فيزا' && it.overdue) it.daysLate = todayDay - it.day;
    if (it.type === '💳 فيزا') {   // بعد ما يوم الاستحقاق فات (متأخر) أيام العمل بتتصفّر
      it.alertDays = parseInt(((d.visa || [])[it.visaIdx] || {}).alertDays) || 3;
      it.businessDaysUntil = it.overdue ? 0 : _businessDaysBetween(new Date(today.getFullYear(), today.getMonth(), today.getDate()), it.nextMode ? _visaDueNextDate(it.day, today, (d.visa || [])[it.visaIdx]) : new Date(today.getFullYear(), today.getMonth() + (it.day < todayDay ? 1 : 0), it.day));
    }
    _applyFz(it, _refP);
  });
  const groupedItems = _groupDueItems(items);
  groupedItems.forEach(g => _applyFz(g, _refP));
  groupedItems.sort((a,b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return a.daysUntil - b.daysUntil;
  });
  el.innerHTML = '<div class="due-list">' + groupedItems.map(it => {
    let urgBg, urgColor, whenText, whenBg, whenColor;
    if (it.done) {
      urgBg = 'var(--surface)'; urgColor = 'var(--accent2)'; whenText = 'تم ✓'; whenBg = 'var(--surface)'; whenColor = 'var(--accent2)';
    } else if (it.overdue) {
      urgBg = '#fdf0ec'; urgColor = '#922b18'; whenText = it.daysLate > 0 ? remT('when_late', { d: remDays(it.daysLate) }) : '⚠️ متأخر!'; whenBg = '#fdf0ec'; whenColor = '#922b18';
    } else if (_isFzType(it.type) && it.fz && (it.fz.level === 'hot' || it.fz.level === 'warn')) {
      urgBg = '#fdf0ec'; urgColor = '#922b18'; whenText = _bdText(it.businessDaysUntil); whenBg = '#fdf0ec'; whenColor = '#922b18';
    } else if (_isFzType(it.type) && it.fz && it.fz.level === 'watch') {
      urgBg = '#fdf5e6'; urgColor = '#8b6020'; whenText = _bdText(it.businessDaysUntil); whenBg = '#fdf5e6'; whenColor = '#8b6020';
    } else if (it.daysUntil === 0) {
      urgBg = '#fdf0ec'; urgColor = '#922b18'; whenText = 'النهاردة!'; whenBg = '#fdf0ec'; whenColor = '#922b18';
    } else if (it.daysUntil <= 3) {
      urgBg = '#fdf0ec'; urgColor = '#922b18'; whenText = `بعد ${it.daysUntil} يوم`; whenBg = '#fdf0ec'; whenColor = '#922b18';
    } else if (it.daysUntil <= 7) {
      urgBg = '#fdf5e6'; urgColor = '#8b6020'; whenText = `بعد ${it.daysUntil} أيام`; whenBg = '#fdf5e6'; whenColor = '#8b6020';
    } else {
      urgBg = 'var(--surface)'; urgColor = 'var(--accent2)'; whenText = `بعد ${it.daysUntil} يوم`; whenBg = '#f2f2f2'; whenColor = 'var(--muted)';
    }
    const amtColor = it.done ? 'var(--muted)' : (it.isIncome ? 'var(--accent2)' : 'var(--text)');
    const amtPrefix = it.isIncome ? '+' : '';
    const canPay = it.type === '📋 قسط' && !it.done && it.debtIdxs && it.debtIdxs.length > 0;
    const canVisaPay = it.type === '💳 فيزا' && !it.done && it.visaIdxs && it.visaIdxs.length > 0;
    const canCertToggle = it.type === '🏦 عائد شهادة' && it.certIdxs && it.certIdxs.length > 0;
    let actionBtn = '';
    if (canPay) {
      actionBtn = it.debtIdxs.length > 1
        ? `<button onclick="quickPayDebtsBulk(${JSON.stringify(it.debtIdxs)})" style="margin-top:4px;font-size:0.68rem;font-weight:700;padding:4px 10px;border-radius:7px;border:none;background:var(--accent);color:#fff;cursor:pointer;white-space:nowrap">💳 سداد الكل (${it.debtIdxs.length})</button>`
        : `<button onclick="openDebtModal(${it.debtIdxs[0]})" style="margin-top:4px;font-size:0.68rem;font-weight:700;padding:4px 10px;border-radius:7px;border:none;background:var(--accent);color:#fff;cursor:pointer;white-space:nowrap">💳 سداد</button>`;
    } else if (canVisaPay) {
      actionBtn = `<button onclick="payVisaFull(${JSON.stringify(it.visaIdxs)})" style="margin-top:4px;font-size:0.68rem;font-weight:700;padding:4px 10px;border-radius:7px;border:none;background:var(--accent);color:#fff;cursor:pointer;white-space:nowrap">💳 سداد بالكامل${it.visaIdxs.length>1?` (${it.visaIdxs.length})`:''}</button>`;
    } else if (canCertToggle) {
      actionBtn = it.done
        ? `<button onclick="toggleCertReceived(${JSON.stringify(it.certIdxs)})" style="margin-top:4px;font-size:0.68rem;font-weight:700;padding:4px 10px;border-radius:7px;border:none;background:var(--surface);color:var(--muted);cursor:pointer;white-space:nowrap">↩️ إلغاء</button>`
        : `<button onclick="toggleCertReceived(${JSON.stringify(it.certIdxs)})" style="margin-top:4px;font-size:0.68rem;font-weight:700;padding:4px 10px;border-radius:7px;border:none;background:var(--accent2);color:#fff;cursor:pointer;white-space:nowrap">✅ استلمت</button>`;
    }
    return `<div class="due-row">
      <div class="due-day-badge" style="background:${urgBg};color:${urgColor}">
        <span class="dd-num">${it.day}</span><span class="dd-lbl">${it.yearlyWeekday || it.weekdayLbl || dueWeekdayAr(it.day)}</span>
      </div>
      <div class="due-info">
        <div class="di-name">${esc(it.displayName)}</div>
        <div class="di-type">${it.type}${it.dueLbl ? ' · ' + it.dueLbl : ''}</div>
      </div>
      <div class="due-amount" style="color:${amtColor}">${amtPrefix}${fmt(it.amount)}${(it.type === '💳 فيزا' && !it.done) ? '<small style="display:block;font-size:.6rem;font-weight:700;color:var(--danger);line-height:1.2">متبقي</small>' : ''}</div>
      <div class="due-when" style="display:flex;flex-direction:column;align-items:center;gap:4px"><span title="${_fzTitle(it)}" style="background:${whenBg};color:${whenColor};padding:2px 8px;border-radius:6px">${whenText}</span>${actionBtn}</div>
    </div>`;
  }).join('') + '</div>';
}

// ══════════════════════════════════════════
// الأداء عبر الشهور: رسم الصافي (٣) + الخريطة الحرارية (٤)
// ══════════════════════════════════════════
function sortedMonthKeys() {
  return Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
}
// لون متدرج حسب نسبة تحقق الصافي مقابل العائد (للخريطة الحرارية)
function heatColor(net, ratio) {
  // ratio: نسبة الصافي للعائد (0 = صفر، 1 = العائد كله فائض)
  if (net >= 0) {
    // أخضر: كل ما زاد الفائض، أغمق
    const r = Math.max(0, Math.min(1, ratio));
    const light = 92 - r * 30; // 92% → 62%
    return `hsl(142, 55%, ${light}%)`;
  } else {
    // أحمر للعجز
    const r = Math.max(0, Math.min(1, Math.abs(ratio)));
    const light = 92 - r * 28;
    return `hsl(0, 65%, ${light}%)`;
  }
}
function renderPerformance() {
  const el = document.getElementById('perfContent');
  if (!el) return;
  const keys = sortedMonthKeys();
  if (keys.length < 1) { el.innerHTML = '<div class="empty">لا توجد بيانات بعد</div>'; return; }
  // احسب الصافي لكل شهر
  const data = keys.map(k => {
    const s = computeMonthStats(state[k], k);
    return { key: k, net: s.net, ret: s.certsReturn, label: monthLabel(k) };
  });
  const maxAbs = Math.max(...data.map(d => Math.abs(d.net)), 1);

  // ── رسم الأعمدة (فكرة ٣) ──
  let chart = '<div style="font-size:0.78rem;font-weight:800;color:var(--text2);margin-bottom:8px">📈 صافي كل شهر (عائد − مصروف)</div>';
  chart += '<div class="netchart" id="netchartBars">';
  data.forEach((d, i) => {
    const h = Math.max(2, Math.round(Math.abs(d.net) / maxAbs * 130));
    const up = d.net >= 0;
    const color = up ? 'var(--accent2)' : 'var(--danger)';
    const isActive = d.key === currentMonth;
    chart += `<div class="netchart-col" onclick="switchMonth('${d.key}')" title="${d.label}">
      <div class="netchart-barwrap">
        <div class="netchart-val" style="color:${color}">${up?'':'-'}${fmt(Math.abs(d.net))}</div>
        <div class="netchart-bar" data-h="${h}" data-i="${i}" style="height:0px;background:${color};${isActive?'box-shadow:0 0 0 2px var(--accent)':''}"></div>
      </div>
      <div class="netchart-label ${isActive?'active':''}">${d.label.replace(' ','<br>')}</div>
    </div>`;
  });
  chart += '</div>';

  // ── الخريطة الحرارية (فكرة ٤) ──
  let heat = '<div style="font-size:0.78rem;font-weight:800;color:var(--text2);margin:18px 0 8px">🗺️ خريطة الأداء الشهرية</div>';
  heat += '<div class="heatmap">';
  data.forEach(d => {
    const ratio = d.ret > 0 ? d.net / d.ret : (d.net >= 0 ? 0 : -1);
    const bg = heatColor(d.net, ratio);
    const isActive = d.key === currentMonth;
    const txtColor = d.net >= 0 ? 'var(--accent2)' : 'var(--danger)';
    heat += `<div class="heat-cell ${isActive?'active':''}" style="background:${bg}" onclick="switchMonth('${d.key}')" title="${d.label}: صافي ${fmt(d.net)}">
      <div class="heat-month" style="color:${txtColor}">${d.label}</div>
      <div class="heat-net" style="color:${txtColor}">${d.net>=0?'+':''}${fmt(d.net)}</div>
    </div>`;
  });
  heat += '</div>';
  heat += `<div class="heat-legend">
    <div class="heat-legend-item"><span class="heat-swatch" style="background:hsl(142,55%,64%)"></span> فائض كبير</div>
    <div class="heat-legend-item"><span class="heat-swatch" style="background:hsl(142,55%,88%)"></span> فائض بسيط</div>
    <div class="heat-legend-item"><span class="heat-swatch" style="background:hsl(0,65%,88%)"></span> عجز بسيط</div>
    <div class="heat-legend-item"><span class="heat-swatch" style="background:hsl(0,65%,66%)"></span> عجز كبير</div>
  </div>`;

  el.innerHTML = chart + heat;

  // Animate bars from 0 → target height with stagger
  requestAnimationFrame(function() {
    requestAnimationFrame(function() {
      var bars = el.querySelectorAll('.netchart-bar[data-h]');
      bars.forEach(function(bar) {
        var targetH = bar.getAttribute('data-h');
        var idx = parseInt(bar.getAttribute('data-i')) || 0;
        bar.style.transition = 'none';
        bar.style.height = '0px';
        // Stagger each bar by 35ms
        setTimeout(function() {
          bar.style.transition = 'height 0.55s cubic-bezier(0.34,1.2,0.64,1)';
          bar.style.height = targetH + 'px';
        }, idx * 35);
      });
    });
  });
}

// ══════════════════════════════════════════
// مقارنة بين شهرين - فكرة ٦
// ══════════════════════════════════════════
let cmpA = '', cmpB = '';
function renderCompare() {
  const el = document.getElementById('compareContent');
  if (!el) return;
  const keys = sortedMonthKeys();
  if (keys.length < 2) {
    el.innerHTML = '<div class="empty">محتاج شهرين على الأقل للمقارنة. ابدأ شهر جديد من شريط الشهور فوق.</div>';
    return;
  }
  // افتراضياً: قارن آخر شهرين
  if (!cmpA || !keys.includes(cmpA)) cmpA = keys[keys.length-2];
  if (!cmpB || !keys.includes(cmpB)) cmpB = keys[keys.length-1];

  const opts = (sel) => keys.map(k => `<option value="${k}" ${k===sel?'selected':''}>${monthLabel(k)}</option>`).join('');
  const sA = computeMonthStats(state[cmpA], cmpA);
  const sB = computeMonthStats(state[cmpB], cmpB);

  const metric = (label, a, b, goodWhenUp) => {
    const diff = b - a;
    const pct = a !== 0 ? (diff / Math.abs(a) * 100) : (b !== 0 ? 100 : 0);
    const up = diff >= 0;
    // اللون حسب إذا كان الاتجاه كويس ولا لأ
    const good = goodWhenUp ? up : !up;
    const color = diff === 0 ? 'var(--muted)' : (good ? 'var(--accent2)' : 'var(--danger)');
    const arrow = diff === 0 ? '=' : (up ? '▲' : '▼');
    return `<div class="cmp-card">
      <div class="cmp-card-label">${label}</div>
      <div class="cmp-row"><span class="cmp-a">${monthLabel(cmpA)}</span><span>${fmt(a)}</span></div>
      <div class="cmp-row"><span class="cmp-a">${monthLabel(cmpB)}</span><span class="cmp-b">${fmt(b)}</span></div>
      <div class="cmp-delta" style="color:${color}">${arrow} ${fmt(Math.abs(diff))} <span style="font-size:0.72rem;font-weight:700">(${diff>=0?'+':'-'}${Math.abs(pct).toFixed(1)}%)</span></div>
    </div>`;
  };

  el.innerHTML = `
    <div class="cmp-selects">
      <select onchange="setCmp('a',this.value)">${opts(cmpA)}</select>
      <span class="cmp-arrow">←</span>
      <select onchange="setCmp('b',this.value)">${opts(cmpB)}</select>
    </div>
    <div class="cmp-grid">
      ${metric('🏆 الصافي', sA.net, sB.net, true)}
      ${metric('📈 عائد الشهادات والصناديق', sA.totalReturn, sB.totalReturn, true)}
      ${metric('💰 المبلغ المستثمر', sA.certsPrincipal + sA.fundsPrincipal, sB.certsPrincipal + sB.fundsPrincipal, true)}
      ${metric('💳 إجمالي المصروف', sA.totalOut, sB.totalOut, false)}
      ${metric('🏦 مطلوب الفيزا', sA.visaReq, sB.visaReq, false)}
      ${metric('📋 الأقساط الشهرية', sA.debtsMonthly, sB.debtsMonthly, false)}
    </div>`;
}
function setCmp(which, val) {
  if (which === 'a') cmpA = val; else cmpB = val;
  renderCompare();
}

// ══════════════════════════════════════════
// قفل الشهور القديمة - فكرة ٧
// ══════════════════════════════════════════
function renderLockBanner() {
  // ابحث عن بانر موجود وامسحه
  const existing = document.getElementById('lockBanner');
  if (existing) existing.remove();
  const d = getData();
  if (!d || !d.closed) return;
  const content = document.querySelector('.content');
  const summaryCards = document.getElementById('summaryCards');
  if (!content || !summaryCards) return;
  const banner = document.createElement('div');
  banner.id = 'lockBanner';
  banner.className = 'lock-banner';
  banner.innerHTML = `<span>🔒 شهر ${monthLabel(currentMonth)} مغلق للحماية من التعديل عن طريق الخطأ</span><button onclick="exportToExcel('${currentMonth}');_expMarkExported('${currentMonth}')" style="margin-inline-start:6px">📊 Excel</button><button onclick="exportToPDF('${currentMonth}');_expMarkExported('${currentMonth}')" style="margin-inline-start:6px">📄 PDF</button><button onclick="unlockMonth()">فتح للتعديل</button>`;
  summaryCards.insertAdjacentElement('afterend', banner);
}
function unlockMonth() {
  const d = getData();
  if (!d) return;
  if (confirm(`فتح شهر ${monthLabel(currentMonth)} للتعديل؟`)) {
    d.closed = false;
    saveState();
    render();
    toast('🔓 تم فتح الشهر للتعديل');
  }
}
// حارس يمنع التعديل في الشهور المغلقة
function lockGuard() {
  const d = getData();
  if (d && d.closed) {
    if (!confirm(`⚠️ شهر ${monthLabel(currentMonth)} مغلق. تحب تفتحه وتعدّل؟`)) return true;
    d.closed = false;
    saveState();
    setTimeout(render, 50);
  }
  return false;
}

// ══════════════════════════════════════════
// 💰 الميزانية (ميزانيتي) - مدمج
// ══════════════════════════════════════════
const BGT_CATS_DEFAULT = [
  {k:'fawateer',n:'فواتير وعمولات',c:'var(--accent)',bg:'var(--surface)',tc:'var(--text2)'},
  {k:'beit',    n:'بيت',           c:'#7C3AED',bg:'#F5F3FF',tc:'#6D28D9'},
  {k:'arabia',  n:'عربية',         c:'#b08040',bg:'#fdf5e6',tc:'#8b6020'},
  {k:'personal',n:'شخصية',         c:'var(--accent2)',bg:'var(--surface)',tc:'var(--text2)'},
  {k:'lillah',  n:'لله',           c:'#b85c3a',bg:'#fdf0ec',tc:'#922b18'},
];
const BGT_INC_CATS_DEFAULT = [
  {k:'rateb',    n:'مرتب',    c:'var(--accent2)',bg:'var(--surface)',tc:'var(--text2)'},
  {k:'invest',   n:'استثمار', c:'#b08040',bg:'#fdf5e6',tc:'#8b6020'},
  {k:'asnan',    n:'أسنان',   c:'var(--accent)',bg:'var(--surface)',tc:'var(--text2)'},
  {k:'noqat',    n:'نقاط',    c:'#7C3AED',bg:'#F5F3FF',tc:'#6D28D9'},
  {k:'other_inc',n:'أخرى',    c:'#666',   bg:'#F5F5F5',tc:'#444'},
];
// لوحة ألوان تتلف دورياً على أي تصنيف جديد يضيفه المستخدم
const BGT_CAT_PALETTE = [
  {c:'#2563eb',bg:'#eff6ff',tc:'#1d4ed8'},
  {c:'#059669',bg:'#ecfdf5',tc:'#047857'},
  {c:'#d97706',bg:'#fffbeb',tc:'#b45309'},
  {c:'#db2777',bg:'#fdf2f8',tc:'#be185d'},
  {c:'#0891b2',bg:'#ecfeff',tc:'#0e7490'},
  {c:'#7c3aed',bg:'#f5f3ff',tc:'#6d28d9'},
  {c:'#dc2626',bg:'#fef2f2',tc:'#b91c1c'},
];
// BGT_CATS / BGT_INC_CATS هي المصفوفات الفعلية المستخدمة في كل الكود — بتتحمّل من بيانات
// المستخدم (bgtLoadFromData) لو عنده تصنيفات مخصّصة محفوظة، وإلا بترجع للافتراضي
let BGT_CATS = JSON.parse(JSON.stringify(BGT_CATS_DEFAULT));
let BGT_INC_CATS = JSON.parse(JSON.stringify(BGT_INC_CATS_DEFAULT));
function _bgtSlugify(name) {
  return 'cat_' + Array.from(name).map(ch => ch.charCodeAt(0).toString(36)).join('').slice(0, 12) + '_' + Date.now().toString(36).slice(-4);
}
const BGT_SEED = {
  years:[
    {name:'2025',months:[
      {name:'سبتمبر',incomeSources:[],income:0,items:[]},
      {name:'أكتوبر',incomeSources:[],income:0,items:[]},
      {name:'نوفمبر',incomeSources:[],income:0,items:[]},
      {name:'ديسمبر',incomeSources:[],income:0,items:[]},
    ]},
    {name:'2026',months:[
      {name:'يناير',incomeSources:[],income:0,items:[]},
      {name:'فبراير',incomeSources:[],income:0,items:[]},
      {name:'مارس',incomeSources:[],income:0,items:[]},
      {name:'أبريل',incomeSources:[],income:0,items:[]},
      {name:'مايو',incomeSources:[],income:0,items:[]},
      {name:'يونيو',incomeSources:[],income:0,items:[]},
      {name:'يوليو',incomeSources:[],income:0,items:[]},
      {name:'أغسطس',incomeSources:[],income:0,items:[]},
      {name:'سبتمبر',incomeSources:[],income:0,items:[]},
      {name:'أكتوبر',incomeSources:[],income:0,items:[]},
      {name:'نوفمبر',incomeSources:[],income:0,items:[]},
      {name:'ديسمبر',incomeSources:[],income:0,items:[]},
    ]},
  ]
};
const BGT_KEY = 'budgetApp_v1';
let BG = { curY:1, curM:4, curCat:'__all__', curInc:'__all__', curSec:'exp', curPage:'summary', aYear:-1, years:[] };
let bgtPY=null, bgtPMY=null, bgtPMI=null, bgtSaveTimer=null;
// Firebase budget sync
let bgtFbSet = null;
let bgtFbLoaded = false;
function setBgtStatus(msg, color, bg, border) {
  const el = document.getElementById('bgtSyncStatus');
  if (!el) return;
  el.textContent = msg;
  el.style.color = color;
  if (bg) el.style.background = bg;
  if (border) el.style.border = '1px solid ' + border;
}
let bgtSnapshotHidden = false;
let bgtKpisHidden = false;

function bgtToggleSnapshot() {
  bgtSnapshotHidden = !bgtSnapshotHidden;
  const el  = document.getElementById('bgtSnapshot');
  const lbl = document.getElementById('bgtSnapshotToggleLbl');
  if (el)  el.style.display  = bgtSnapshotHidden ? 'none' : 'grid';
  if (lbl) lbl.textContent   = bgtSnapshotHidden ? '▼ إظهار الملخص الكلي' : '▲ إخفاء الملخص الكلي';
}

function bgtToggleKpis() {
  bgtKpisHidden = !bgtKpisHidden;
  const el  = document.getElementById('bgtKpis');
  const lbl = document.getElementById('bgtKpisToggleLbl');
  if (el)  el.style.display  = bgtKpisHidden ? 'none' : '';
  if (lbl) lbl.textContent   = bgtKpisHidden ? '▼ إظهار ملخص الشهر' : '▲ إخفاء ملخص الشهر';
}

function bgtLoadFromData(data) {
  // تحميل تصنيفات مخصّصة (لو المستخدم عدّل/أضاف)، وإلا نفضل على الافتراضي
  BGT_CATS = (data && data.expCats && data.expCats.length) ? data.expCats : JSON.parse(JSON.stringify(BGT_CATS_DEFAULT));
  BGT_INC_CATS = (data && data.incCats && data.incCats.length) ? data.incCats : JSON.parse(JSON.stringify(BGT_INC_CATS_DEFAULT));
  BG.years = (data && data.years && data.years.length) ? data.years : JSON.parse(JSON.stringify(BGT_SEED.years));
  // استرجاع السنوات الأساسية إن لم تكن موجودة
  BGT_SEED.years.forEach(seedYear => {
    const exists = BG.years.find(y => y.name === seedYear.name);
    if (!exists) {
      const insertIdx = BG.years.findIndex(y => y.name > seedYear.name);
      if (insertIdx === -1) BG.years.push(JSON.parse(JSON.stringify(seedYear)));
      else BG.years.splice(insertIdx, 0, JSON.parse(JSON.stringify(seedYear)));
    }
  });
  BG.years.forEach(y=>{
    // ⚠️ إصلاح: تطبيع اسم السنة (أرقام عربية → لاتينية) هنا في نقطة التحميل الوحيدة
    // بيصلّح البيانات القديمة تلقائياً في كل مرة تتحمّل، بدل ما نصلّح كل مكان بيقارن باسم السنة على حدة
    y.name = _normDigits(_stripInvisible(y.name));
    y.months.forEach(m=>{
      if(!m.incomeSources) m.incomeSources=[];
      const cleanedName = _stripInvisible(m.name);
      // ⚠️ إصلاح: لو اسم الشهر قريب من واحد في AR_MONTHS بس مش مطابق حرفياً (خطأ إملائي بسيط
      // زي "يوليه" بدل "يوليو")، نثبّته على الاسم الرسمي الصح مرة واحدة وللأبد هنا، عشان أي
      // مقارنة حرفية (indexOf) في باقي الكود تشتغل صح من غير ما نضطر نلحّق كل موضع بيقارن الاسم
      if (typeof AR_MONTHS !== 'undefined' && AR_MONTHS.indexOf(cleanedName) === -1 && typeof _bgtFuzzySame === 'function') {
        const fuzzyMatch = AR_MONTHS.find(name => _bgtFuzzySame(name, cleanedName));
        m.name = fuzzyMatch || cleanedName;
      } else {
        m.name = cleanedName;
      }
    });
  });
  // استرجاع آخر سنة/شهر مفتوح
  const sy = parseInt(localStorage.getItem('budget_curY'));
  const sm = parseInt(localStorage.getItem('budget_curM'));
  if (!isNaN(sy) && sy>=0 && sy<BG.years.length) {
    BG.curY = sy;
    if (!isNaN(sm) && sm>=0 && sm<(BG.years[sy].months.length||0)) BG.curM = sm;
  }
  if (BG.curY >= BG.years.length) BG.curY = Math.max(0, BG.years.length-1);
  // فتح التطبيق = الشهر الحالي دايمًا (طول ما المستخدم لسه ماتنقلش بإيده في الجلسة دي)
  if (!window._bgtUserNav) { try { bgtGoToToday(false); } catch(e) {} }
  if (BG.curCat !== '__all__' && !BGT_CATS.find(c=>c.k===BG.curCat)) BG.curCat = '__all__';
  if (BG.curInc !== '__all__' && !BGT_INC_CATS.find(c=>c.k===BG.curInc)) BG.curInc = '__all__';
}
// يودّيك للشهر الحالي (السنة الحالية + اسم الشهر). لو الشهر ناقص من السنة الموجودة بيتعمل في مكانه الصح.
function bgtGoToToday(save) {
  if (!BG.years || !BG.years.length || typeof AR_MONTHS === 'undefined') return false;
  const now = new Date(), cal = now.getMonth(), yr = String(now.getFullYear());
  const yi = BG.years.findIndex(y => String(y.name).indexOf(yr) !== -1);
  if (yi === -1) return false;
  const y = BG.years[yi];
  let mi = y.months.findIndex(m => _bgtCalMonthIdx(m) === cal);
  if (mi === -1) {
    const ins = y.months.findIndex(m => _bgtCalMonthIdx(m) > cal);
    const nm = _bgtBlankMonth(AR_MONTHS[cal]);
    if (ins === -1) { y.months.push(nm); mi = y.months.length - 1; } else { y.months.splice(ins, 0, nm); mi = ins; }
    if (save) { try { bgtSave(); } catch(e) {} }
  }
  BG.curY = yi; BG.curM = mi;
  try { localStorage.setItem('budget_curY', yi); localStorage.setItem('budget_curM', mi); } catch(e) {}
  return true;
}
function bgtJumpToToday() {
  window._bgtUserNav = true;
  if (bgtGoToToday(true)) bgtRender();
}
function bgtLoad() {
  try {
    const stored = localStorage.getItem(BGT_KEY);
    bgtLoadFromData(stored ? JSON.parse(stored) : null);
  } catch(e) { bgtLoadFromData(null); }
}

// Toggle الأكورديون بالضغط — يشتغل باللمس على الموبايل والكليك على الديسكتوب (event واحد لكل الحالتين)
document.addEventListener('click', function(e) {
  const wrap = e.target.closest('.tip-wrap');
  if (!wrap) {
    document.querySelectorAll('.tip-wrap.tip-open').forEach(el => { el.classList.remove('tip-open'); el.setAttribute('aria-expanded','false'); });
    return;
  }
  const wasOpen = wrap.classList.contains('tip-open');
  document.querySelectorAll('.tip-wrap.tip-open').forEach(el => { el.classList.remove('tip-open'); el.setAttribute('aria-expanded','false'); });
  if (!wasOpen) { wrap.classList.add('tip-open'); wrap.setAttribute('aria-expanded','true'); e.stopPropagation(); }
});
// دعم لوحة المفاتيح لعناصر role="button" (Enter / Space) عشان الأكورديون يبقى متاح بالكيبورد كمان
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const wrap = e.target.closest('.tip-wrap');
  if (!wrap) return;
  e.preventDefault();
  wrap.click();
});
// ══ حماية البيانات: عدّاد البنود + نسخ احتياطية تلقائية على الجهاز + حارس الانكماش ══
function _bgtItemCount(years) {
  let n = 0;
  (years || []).forEach(y => (y.months || []).forEach(m => { n += ((m.items || []).length) + ((m.incomeSources || []).length); }));
  return n;
}
function _vaultRingIfBigger(kind, localObj, cloudObj) {
  // قبل ما نبدّل نسخة الجهاز بنسخة السحابة: لو نسخة الجهاز أكبر بكتير، احتفظ بيها (آخر 3 نسخ)
  let lc, cc;
  if (kind === 'bgt') { lc = _bgtItemCount(localObj && localObj.years); cc = _bgtItemCount(cloudObj && cloudObj.years); }
  else { lc = JSON.stringify(localObj || {}).length; cc = JSON.stringify(cloudObj || {}).length; if (lc < 3000) return; }
  if (!(lc > cc * 1.15 && lc > (kind === 'bgt' ? 3 : 0))) return;
  const s = JSON.stringify(localObj, _noImg);
  if (s.length > 1500000) return;
  const K = 'vaultBak_' + kind;
  let arr = []; try { arr = JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) {}
  if (arr.length && arr[0].len === s.length) return;
  arr.unshift({ t: Date.now(), count: lc, len: s.length, data: localObj });
  arr = arr.slice(0, 3);
  try { localStorage.setItem(K, JSON.stringify(arr, _noImg)); } catch (e) { try { localStorage.setItem(K, JSON.stringify(arr.slice(0, 1), _noImg)); } catch (e2) {} }
}
window.vaultListBackups = function () {
  const out = [];
  ['bgt', 'invest'].forEach(kind => { let arr = []; try { arr = JSON.parse(localStorage.getItem('vaultBak_' + kind) || '[]'); } catch (e) {} arr.forEach((e, i) => out.push({ kind, i, t: e.t, count: e.count })); });
  return out;
};
window.vaultRestore = function (kind, idx) {
  let arr = []; try { arr = JSON.parse(localStorage.getItem('vaultBak_' + kind) || '[]'); } catch (e) {}
  const e = arr[idx]; if (!e) return;
  if (!confirm('استرجاع النسخة دي هيكتب فوق البيانات الحالية (على الجهاز وعلى السحابة). متأكد؟')) return;
  if (kind === 'bgt') { bgtLoadFromData(e.data); window._bgtKnownCount = 0; bgtSave(); try { bgtRender(); } catch (x) {} }
  else { state = e.data; try { restoreImages(); } catch (x) {} saveState(); try { render(); } catch (x) {} }
  toast('✅ اتسترجعت النسخة');
};
function bgtSave() {
  // ⚠️ نفس مشكلة investPendingCount: التعديل معلّق من دلوقتي مش من وقت ما الـ debounce يخلص
  pendingDebouncedBudgetEdit = true;
  clearTimeout(bgtSaveTimer);
  bgtSaveTimer = setTimeout(() => {
    pendingDebouncedBudgetEdit = false;
    // حارس الانكماش: لو الحفظ هيقلّل بنود الميزانية لأقل من نصف آخر عدد معروف من السحابة، اسأل قبل ما نكتب
    const _cnt = _bgtItemCount(BG.years);
    if (bgtFbSet && window._bgtKnownCount >= 8 && _cnt < window._bgtKnownCount * 0.5) {
      if (!confirm('⚠️ الحفظ ده هيقلّل بنود الميزانية من ' + window._bgtKnownCount + ' لـ ' + _cnt + '. ده مقصود؟\n(إلغاء = ما يتحفظش)')) { setBgtStatus('⚠️ الحفظ اتمنع', '#922b18', '#fdf0ec', '#fecaca'); return; }
    }
    window._bgtKnownCount = _cnt;
    localBudgetVersion = Date.now();
    const payload = { years: BG.years, expCats: BGT_CATS, incCats: BGT_INC_CATS, __lastUpdated: localBudgetVersion };
    // localStorage هنا cache للأوفلاين بس — Firebase مصدر البيانات الأساسي
    try { localStorage.setItem(BGT_KEY, JSON.stringify(payload)); } catch(e) {}
    _markDirty('bgt');
    if (bgtFbSet) {
      budgetPendingCount++;
      setBgtStatus('⏳ جاري الحفظ...', '#8b6020', '#fdf5e6', '#e8c87a');
      bgtFbSet(payload)
        .then(() => { budgetPendingCount = Math.max(0, budgetPendingCount - 1); setBgtStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)'); })
        .catch(() => { budgetPendingCount = Math.max(0, budgetPendingCount - 1); setBgtStatus('❌ فشل الحفظ', '#922b18', '#fdf0ec', '#fecaca'); });
    } else {
      // Firebase لسه مش جاهز — سجّل إن فيه تعديل هيتبعت أول ما يجهز
      budgetDirtyBeforeReady = true;
    }
  }, 500);
}
const bgtFmt = n => Number(n||0).toLocaleString(_numLocale(),{minimumFractionDigits:2,maximumFractionDigits:2});
const bgtCurY = () => BG.years[BG.curY];
const bgtCurM = () => bgtCurY()?.months[BG.curM];
// مفتاح فريد لكل صندوق منتهي (بيتجاهل الاسم لأنه ممكن يكون فاضي، وبيعتمد على البيانات المالية الفعلية)
function _finishedFundKey(f) {
  return [f.depositDate||'', f.withdrawDate||f.withdrawMonth||'', f.amount, f.dailyRate].join('|');
}
// إزالة أي نسخ مكررة (بسبب نسخ الصناديق تلقائياً بين الشهور، أو أي خطأ حفظ مزدوج)
function _dedupeFinishedFunds(list) {
  const seen = new Set();
  const out = [];
  list.forEach(f => {
    const key = _finishedFundKey(f);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(f);
  });
  return out;
}
// مصدر الحقيقة الوحيد لعائد الصناديق المنتهية: d.finishedFunds
// بيرجّع مصفوفة الصناديق اللي اتسحبت في سنة/شهر معينين بالظبط — ومش بتظهر في أي شهر تاني أبداً
function getFinishedFundReturnsForMonth(yearName, monthIdx) {
  if (!yearName || monthIdx == null || monthIdx < 0) return [];

  // تجميع كل الصناديق المنتهية من جميع الشهور بدلاً من الشهر النشط فقط
  const allFinished = [];
  Object.keys(state).forEach(k => {
     if (/^\d{4}-\d{2}$/.test(k) && state[k].finishedFunds) {
         allFinished.push(...state[k].finishedFunds);
     }
  });

  // إزالة التكرار الناتج عن نسخ الصناديق المنتهية تلقائياً بين الشهور
  const dedupedFinished = _dedupeFinishedFunds(allFinished);

  return dedupedFinished.reduce((out, f) => {
    const wd = f.withdrawDate || f.withdrawMonth;
    if (!wd) return out;
    const wDate = new Date(wd);
    if (isNaN(wDate)) return out;
    if (String(wDate.getFullYear()) !== _stripInvisible(yearName) || wDate.getMonth() !== monthIdx) return out;

    const hadClosedMonth = (typeof _fundHasClosedMonthBetween === 'function') && _fundHasClosedMonthBetween(f.depositDate, wd);

    let amount = 0;
    if (hadClosedMonth) {
      amount = calcFundReturnForMonth(f, wDate.getFullYear(), wDate.getMonth(), wd);
    } else {
      amount = f.earnedReturn !== undefined ? parseNum(f.earnedReturn) : calcFundReturnForMonth(f, wDate.getFullYear(), wDate.getMonth(), wd);
    }

    // السماح بالصفر وتخطي القيم غير الصالحة فقط بدلاً من !amount
    if (amount === undefined || amount === null || isNaN(amount)) return out;

    out.push({ name: f.name, amount });
    return out;
  }, []);
}
// لو اتبعت yearName/monthIdx صريح، بيحسب عائد شهر الميزانية ده بالذات (مهما كان الشهر المفتوح حالياً في الشاشة).
// من غيرهم بيرجع لسلوكه القديم: يحسب على الشهر المفتوح حالياً (BG.curY/BG.curM).
// ده مهم عشان أي كود بيحسب لعدة شهور مع بعض (تقارير، تحليلات، ملخص كلي) ميلخبطش عائد شهر بعائد شهر تاني.
// بيرجع بيانات تبويب "الاستثمار" (شهادات/صناديق) بتاعة شهر الميزانية ده بالذات —
// مش شهر تبويب الاستثمار المفتوح حالياً على الشاشة. المفتاح بنفس صيغة state: "YYYY-MM".
// ده أهم إصلاح في حساب "إجمالي الدخل" في ميزانيتي: قبل كده كان بياخد شهادات/صناديق
// شهر تاني تمامًا لو المستخدم فاتح شهر مختلف في تبويب الاستثمار.
function _investDataForBudgetMonth(yearName, monthIdx) {
  if (!yearName || monthIdx === undefined || monthIdx === null || monthIdx < 0) return getData() || {};
  const key = `${_stripInvisible(yearName)}-${String(monthIdx + 1).padStart(2, '0')}`;
  if (state[key]) return state[key];

  // ⚠️ إصلاح: الشهر ده لسه معملوش زيارة فعلية في تبويب "الاستثمار" (يعني state[key] مش موجود بعد)،
  // فمن غير الإصلاح ده أي صندوق/شهادة نشطة كانت بتختفي من حساب الميزانية لحد ما المستخدم يفتح
  // هو نفسه الشهر ده يدويًا في تبويب الاستثمار. الحل: نستخدم بدلاً منه أقرب شهر سابق موجود فعليًا
  // في state (بنفس منطق النقل التلقائي للصناديق بين الشهور اللي بيحصل جوه ensureMonth()).
  const priorKeys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k) && k < key).sort();
  const fallbackKey = priorKeys[priorKeys.length - 1];
  if (!fallbackKey || !state[fallbackKey]) return {};
  const fallback = state[fallbackKey];

  // نستبعد أي صندوق كان موجود في الشهر السابق ده كـ"نشط" لكنه اتسحب فعليًا (وقيد كمنتهي في أي شهر تاني)
  // قبل أو في نفس الشهر المطلوب — عشان مايتحسبش عائده مرتين (مرة كنشط زائف، ومرة كمنتهي)
  const finishedElsewhere = new Set();
  Object.keys(state).forEach(k => {
    if (/^\d{4}-\d{2}$/.test(k) && state[k].finishedFunds) {
      state[k].finishedFunds.forEach(f => {
        const wd = f.withdrawDate || f.withdrawMonth;
        if (wd && wd <= (key + '-31')) finishedElsewhere.add(_finishedFundKey(f));
      });
    }
  });

  return {
    ...fallback,
    funds: (fallback.funds || []).filter(f => !finishedElsewhere.has(_finishedFundKey(f)))
  };
}
function bgtGetCertsReturn(yearNameOverride, monthIdxOverride) {
  let bgtYear = yearNameOverride, bgtMonthIdx = monthIdxOverride;
  if (bgtYear === undefined || bgtMonthIdx === undefined) {
    const bm = (BG && typeof bgtCurM === 'function') ? bgtCurM() : null;
    bgtYear = bm && BG ? (BG.years[BG.curY]||{}).name : null;
    bgtMonthIdx = bm && BG ? _bgtCalMonthIdx(bm) : -1;
  }
  // مهم: نجيب الشهادات/الصناديق من شهر الاستثمار اللي بيطابق شهر الميزانية ده بالذات
  const d = _investDataForBudgetMonth(bgtYear, bgtMonthIdx);
  const certsReturn = (d.certs||[]).reduce((s,c) => {
    if (c.type === 'decreasing') return s + calcDecreasingMonthly(c);
    return s + (parseNum(c.amount) * parseNum(c.rate) / 100 / 12);
  }, 0);
  // إضافة عائد الصناديق النشطة فقط (المتحقق فعلياً حتى اليوم داخل شهر الميزانية ده بالذات — مش عائد شهري مفترض)
  // ⚠️ الصناديق المنتهية (المسحوبة) لا تُحسب هنا نهائياً بطلب المستخدم — العائد بيتحسب بس على الصناديق
  // النشطة حسب تاريخها الفعلي، وبمجرد ما الصندوق يتسحب بيتشال من d.funds فمش بيتحسب في أي شهر جديد بعد كده.
  const fundsReturn = (d.funds||[]).reduce((s,f) => s + calcFundCurrentBudgetMonthReturn(f, bgtYear, bgtMonthIdx), 0);
  return certsReturn + fundsReturn;
}
// عائد الشهادات والصناديق بدون الصناديق المنتهية (للشهور القديمة في الـ analytics)
function bgtGetCertsReturnOnly(yearNameOverride, monthIdxOverride) {
  const d = _investDataForBudgetMonth(yearNameOverride, monthIdxOverride);
  const certsReturn = (d.certs||[]).reduce((s,c) => {
    if (c.type === 'decreasing') return s + calcDecreasingMonthly(c);
    return s + (parseNum(c.amount) * parseNum(c.rate) / 100 / 12);
  }, 0);
  const fundsReturn = (d.funds||[]).reduce((s,f) => s + calcFundCurrentBudgetMonthReturn(f, yearNameOverride, monthIdxOverride), 0);
  return certsReturn + fundsReturn;
}
function bgtGetDebtsMonthly() {
  const d = getData();
  return (d.debts||[]).filter(dd => !dd.paid).reduce((s,dd) => s + parseNum(dd.monthly), 0);
}
function bgtMonthHasAutoDebts(yi, mi) {
  // يوليو 2026 فصاعداً — الـ index في 2026: يوليو = index 6
  const y = BG.years[yi];
  if (!y) return false;
  const yNum = parseInt(y.name);
  if (isNaN(yNum)) return false;
  if (yNum > 2026) return true;
  if (yNum < 2026) return false;
  // نفس السنة 2026 — شهر >= يوليو (index 6)
  return mi >= 6;
}
// monthKey (اختياري، "YYYY-MM"): نقاط الشهر ده بالذات من تبويب الفيزا بتاعه.
// من غيره = الشهر المفتوح حاليًا. ⚠️ لازم يتبعت لما بنثبّت/نحسب شهر ميزانية غير المفتوح،
// وإلا النقاط بتتحسب من فيزا الشهر الجديد (اللي اتصفّرت) وبتضيع من الشهر اللي اتقفل.
function _bgtStateKeyForMonth(m) {
  const yi = (BG && BG.years) ? BG.years.findIndex(y => (y.months||[]).includes(m)) : -1;
  if (yi < 0) return undefined;
  const yn = parseInt((_normDigits(String(BG.years[yi].name)).match(/\d{4}/) || [])[0]);
  const mi = _bgtCalMonthIdx(m);
  if (isNaN(yn) || mi < 0) return undefined;
  return yn + '-' + String(mi + 1).padStart(2, '0');
}
function bgtGetVisaPointsTotal(monthKey) {
  const useCur = !monthKey || monthKey === currentMonth;
  const d = useCur ? getData() : state[monthKey];
  if (!d) return 0;
  // لو فيه قايمة نقاط مستقلة (صفحة العروض والنقاط)، بناخد منها بس — عشان تصفير الفيزا/المحافظ ميأثرش
  if (false) { // القايمة المستقلة اتلغت — النقاط بتتحسب من الفيزا/المحافظ
    return d.offerPoints.filter(p=>p.redeemed).reduce((s,p)=>s+parseNum(p.amount),0);
  }
  const visaPts = (d.visa||[]).reduce((s,v) => {
    const pct = parseNum(v.pointsPct);
    if (pct === 0) return s;
    return s + (parseNum(v.required) * pct / 100);
  }, 0);
  // المحافظ بيانات لايف للشهر المفتوح بس — مش بنحسبها لشهر تاني
  const walletPts = !useCur ? 0 : (globalWallets||[]).reduce((s,w) => {
    const pct = parseNum(w.pointsPct);
    if (pct === 0 || !w.pointsRedeemed) return s;
    return s + (parseNum(w.used) * pct / 100);
  }, 0);
  return visaPts + walletPts;
}
function bgtGetEffectivePoints(m){
  if (m.closed && m.lockedPointsReturn !== undefined) return m.lockedPointsReturn;
  return m._autoPoints || 0;
}
function bgtInjectAutoPoints() {
  let healedAny = false;
  BG.years.forEach((y, yi) => {
    y.months.forEach((m, mi) => {
      if (bgtMonthHasAutoDebts(yi, mi)) {
        // نقاط كل شهر من تبويب الفيزا بتاع الشهر ده هو (مش بتاع الشهر المفتوح)
        const key = _bgtStateKeyForMonth(m);
        const hasVisaData = !!(key && state[key] && (state[key].visa||[]).some(v => parseNum(v.required) !== 0));
        const pointsMonthly = key ? bgtGetVisaPointsTotal(key) : 0;
        // إصلاح ذاتي: شهر اتثبّت على صفر بالغلط (بالنقاط المحسوبة من الشهر الجديد) وبياناته الحقيقية لسه موجودة
        const _zeroBug = m.closed && m.lockedPointsReturn === 0 && hasVisaData && pointsMonthly !== 0;
        if (m.closed && (m.lockedPointsReturn === undefined || _zeroBug) && hasVisaData) {
          // شهر مقفول ولسه معندوش قيمة مثبّتة — ثبّتها من بيانات الشهر نفسه (بس لو بياناته موجودة،
          // عشان ماتتثبّتش صفر بالغلط) وخزّنها فعليًا
          m.lockedPointsReturn = pointsMonthly;
          healedAny = true;
        }
        if (!(m.closed && m.lockedPointsReturn !== undefined)) {
          m._autoPoints = pointsMonthly;
        }
        if (!m.closed) delete m.lockedPointsReturn;
      } else {
        m._autoPoints = 0;
      }
    });
  });
  if (healedAny) bgtSave();
}
function bgtTotalInc(m){
  const s=m.incomeSources||[]; const manual = s.length?s.reduce((a,v)=>a+(v.amt||0),0):(m.income||0);
  // الأولوية للقيمة المثبّتة (شهر مغلق)، بعدها القيمة المحسوبة لشهر ده بالذات (m._autoCertsReturn)،
  // ولو الاتنين مش موجودين (مثلاً bgtInjectAutoCertsFunds لسه ما اتنداهاش) بنحسبها لايف بس بشهرها الصح
  let certsRet;
  if (m.closed && m.lockedCertsReturn !== undefined) certsRet = m.lockedCertsReturn;
  else if (m._autoCertsReturn !== undefined) certsRet = m._autoCertsReturn;
  else {
    const yi = (BG||{}).years ? BG.years.findIndex(y => (y.months||[]).includes(m)) : -1;
    const yr = yi >= 0 ? BG.years[yi].name : undefined;
    const mi = yi >= 0 ? _bgtCalMonthIdx(m) : undefined;
    certsRet = bgtGetCertsReturn(yr, mi);
  }
  return manual + certsRet + bgtGetEffectivePoints(m);
}
function bgtGetEffectiveDebts(m){
  // لو الشهر مغلق استخدم القيمة المثبّتة، غير كده استخدم القيمة المحسوبة
  if (m.closed && m.lockedDebtsMonthly !== undefined) return m.lockedDebtsMonthly;
  return m._autoDebts || 0;
}
function bgtTotalExp(m){
  const base = (m.items||[]).reduce((a,v)=>a+(v.amt||0),0);
  const autoDebts = bgtGetEffectiveDebts(m);
  return base + autoDebts;
}
function bgtByCat(m){
  const b={}; BGT_CATS.forEach(c=>b[c.k]=0);
  (m.items||[]).forEach(i=>b[i.cat]=(b[i.cat]||0)+i.amt);
  const autoDebts = bgtGetEffectiveDebts(m);
  if (autoDebts > 0) b['fawateer'] = (b['fawateer']||0) + autoDebts;
  return b;
}
function bgtByIncCat(m){ const b={}; BGT_INC_CATS.forEach(c=>b[c.k]=0); (m.incomeSources||[]).forEach(s=>b[s.cat]=(b[s.cat]||0)+s.amt); return b; }

function bgtInjectAutoDebts() {
  const debtsMonthly = bgtGetDebtsMonthly();
  BG.years.forEach((y, yi) => {
    y.months.forEach((m, mi) => {
      if (bgtMonthHasAutoDebts(yi, mi)) {
        // الشهر المغلق يحتفظ بقيمته المثبّتة في lockedDebtsMonthly
        // _autoDebts بيُستخدم فقط للشهور المفتوحة
        if (!(m.closed && m.lockedDebtsMonthly !== undefined)) {
          m._autoDebts = debtsMonthly;
        }
        // لو مش مغلق، نمسح أي lockedDebtsMonthly قديم
        if (!m.closed) delete m.lockedDebtsMonthly;
      } else {
        m._autoDebts = 0;
      }
    });
  });
}
// بتحسب عائد الشهادات/الصناديق الصحيح لكل شهر ميزانية بشهره هو بالذات (مش بشهر الشاشة المفتوحة حالياً)
// وبتثبّته في m._autoCertsReturn عشان أي كود بيلف على كذا شهر (تقارير/تحليلات/ملخص كلي)
// ياخد رقم كل شهر الصح بدل ما ياخد رقم الشهر اللي الشاشة فاتحاه بس
function bgtInjectAutoCertsFunds() {
  if (!BG || !BG.years) return;
  BG.years.forEach(y => {
    (y.months||[]).forEach(m => {
      // ⚠️ إصلاح: فيه فرق بين شهر "اتقفل يدويًا" بقرار صريح من المستخدم (m._userLocked)
      // وشهر "اتقفل تلقائيًا" لمجرد إن المستخدم فتح شهر جديد بعده (bgtAutoLockPrevious).
      // القفل اليدوي فقط هو المفروض يثبّت العائد للأبد. أما القفل التلقائي (أو أي شهر قديم
      // اتقفل من نسخة سابقة من الكود من غير الفلاج ده) لازم يفضل بيتحدّث، وإلا أي صندوق
      // بيتسحب بعد ما الشهر اتقفل تلقائيًا هيضيع عائده للأبد من غير ما المستخدم يقصد قفله.
      if (m.closed && m._userLocked && m.lockedCertsReturn !== undefined) return;
      const monthIdx = _bgtCalMonthIdx(m);
      if (monthIdx < 0 || !y.name) { m._autoCertsReturn = 0; return; }
      const freshValue = bgtGetCertsReturn(y.name, monthIdx);
      if (m.closed) {
        // شهر مغلق بس مش قفل يدوي مقصود — نحدّث القيمة المثبّتة نفسها عشان الشاشة تعرضها صح
        m.lockedCertsReturn = freshValue;
      } else {
        m._autoCertsReturn = freshValue;
      }
    });
  });
}
// ═══ انتقال ناعم عند تغيير الشهر/السنة: ظهور تدريجي + انزلاق خفيف في اتجاه التنقل ═══
function _vxSwapAnim(els, dir) {
  try {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rtl = getComputedStyle(document.body).direction === 'rtl';
    const dx = (dir > 0 ? 1 : -1) * (rtl ? -16 : 16);
    els.forEach(el => {
      if (!el || !el.animate) return;
      el.animate([{ opacity: 0, transform: 'translateX(' + dx + 'px)' }, { opacity: 1, transform: 'none' }],
                 { duration: 300, easing: 'cubic-bezier(.22,.61,.36,1)' });
    });
  } catch (e) {}
}
// سكرول ناعم للعنصر النشط في شريط أفقي (مع الحفاظ على مكان السكرول قبل إعادة الرسم)
function _vxCenterActive(sc, act, prevLeft) {
  if (!sc || !act) return;
  // instant (بدل smooth) عشان إعادة الرسم المتكررة وقت المزامنة ما تقطعش الحركة وتسيب الشهر مقطوع على الحافة
  const fix = () => {
    if (!sc.isConnected || !act.isConnected) return;
    const sr = sc.getBoundingClientRect(), ar = act.getBoundingClientRect();
    if (!sr.width) return;
    const d = (ar.left + ar.width / 2) - (sr.left + sr.width / 2);
    if (Math.abs(d) > 1) sc.scrollTo({ left: sc.scrollLeft + d, behavior: 'instant' });
  };
  if (prevLeft != null) sc.scrollTo({ left: prevLeft, behavior: 'instant' });
  fix(); requestAnimationFrame(fix); setTimeout(fix, 300);
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (sc.clientWidth) { fix(); ro.disconnect(); } }); ro.observe(sc); setTimeout(() => ro.disconnect(), 4000); }
}
function bgtRender() {
  bgtBackfillDates();
  bgtInjectAutoDebts();
  bgtInjectAutoCertsFunds();
  bgtInjectAutoPoints();
  bgtRenderSidebar(); bgtRenderMonthStrip(); bgtRenderTitle(); bgtRenderKPIs(); bgtRenderChips(); bgtRenderItems(); bgtRenderIncList(); bgtRenderSummary(); bgtRenderSnapshot(); bgtRenderLockBanner();
  if (BG.curPage==='analytics') bgtRenderAnalytics();
  // تحديث الدخل في الهيدر كلما اتغيرت الميزانية
  if (typeof updateHeaderStats === 'function') updateHeaderStats();
  // انتقال ناعم لما الشهر/السنة تتغير (مش مع كل تعديل في البيانات)
  const _pos = bgtMsFlat().findIndex(p => p[0] === BG.curY && p[1] === BG.curM);
  const _pg = document.getElementById('page-budget');
  if (window._bgtPrevPos !== undefined && window._bgtPrevPos !== _pos && _pg && _pg.classList.contains('active')) {
    const c = _pg.querySelector('.bgt-content');
    if (c) _vxSwapAnim([...c.children].filter(x => x.id !== 'bgtSubtabs'), _pos > window._bgtPrevPos ? 1 : -1);
  }
  window._bgtPrevPos = _pos;
}

// ══ شريط الشهور: تنقّل مباشر بين الشهور (بديل قائمة ☰) — بيقرا بس، مش بيكتب أي حاجة في الداتا ══
function bgtMsFlat() { const a = []; BG.years.forEach((y, yi) => y.months.forEach((m, mi) => a.push([yi, mi]))); return a; }
function bgtMsStep(dir) {   // dir: -1 = أقدم، +1 = أحدث
  const a = bgtMsFlat(), i = a.findIndex(p => p[0] === BG.curY && p[1] === BG.curM), t = a[i + dir];
  if (t) bgtSelMonth(t[0], t[1]);
}
function bgtMsYear(yi) { const y = BG.years[yi]; if (!y) return; bgtSelMonth(yi, Math.min(BG.curM, Math.max(0, y.months.length - 1))); }
function bgtRenderMonthStrip() {
  const el = document.getElementById('bgtMonthStrip'); if (!el) return;
  const y = bgtCurY(); if (!y) { el.innerHTML = ''; return; }
  const now = new Date(), nowYear = String(now.getFullYear()), nowName = (typeof AR_MONTHS !== 'undefined' ? AR_MONTHS[now.getMonth()] : null);
  const flat = bgtMsFlat(), pos = flat.findIndex(p => p[0] === BG.curY && p[1] === BG.curM);
  const arrow = (dir, off) => '<button type="button" class="bgt-ms-arrow" ' + (off ? 'disabled' : '') + ' onclick="bgtMsStep(' + dir + ')" aria-label="' + (dir < 0 ? 'الشهر السابق' : 'الشهر التالي') + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir < 0 ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6') + '"/></svg></button>';
  const years = BG.years.length > 1 ? '<div class="bgt-ms-years">' + BG.years.map((yy, yi) => '<button type="button" class="bgt-ms-year' + (yi === BG.curY ? ' active' : '') + '" onclick="bgtMsYear(' + yi + ')">' + esc(yy.name) + '</button>').join('') + '</div>' : '<span></span>';
  const pills = y.months.map((m, mi) => {
    const exp = bgtTotalExp(m), inc = bgtTotalInc(m), empty = !exp && !inc, over = inc > 0 && exp > inc;
    const isNow = String(y.name).indexOf(nowYear) !== -1 && m.name === nowName;
    return '<button type="button" class="bgt-ms-pill' + (mi === BG.curM ? ' active' : '') + (empty ? ' empty' : '') + (isNow ? ' now' : '') + '" onclick="bgtSelMonth(' + BG.curY + ',' + mi + ')">' +
      '<span class="bgt-ms-name">' + esc(m.name) + (m.closed ? ' <i>🔒</i>' : '') + '</span>' +
      '<span class="bgt-ms-sub' + (over ? ' over' : '') + '">' + (empty ? '—' : Math.round(exp).toLocaleString(_numLocale())) + '</span></button>';
  }).join('');
  const _oldSc = el.querySelector('.bgt-ms-scroll'), _prevLeft = _oldSc ? _oldSc.scrollLeft : null, _prevYear = el._bgtYear;
  el._bgtYear = BG.curY;
  el.innerHTML = '<div class="bgt-ms-top">' + years + '<button type="button" class="bgt-ms-manage" style="display:inline-block;border-style:solid;color:var(--accent)" onclick="bgtJumpToToday()" title="الشهر الحالي">📍 الآن</button>' + '<span class="bgt-ms-spacer"></span><div class="bgt-ms-menuwrap"><button type="button" class="bgt-ms-act" onclick="bgtMsMenuToggle(event)" title="تعديل / حذف الشهر والسنة">⚙️ خيارات</button><div class="bgt-ms-menu" id="bgtMsMenu" style="display:none">' +
    '<button type="button" onclick="bgtMsMenuClose();bgtOpenRM(' + BG.curY + ',' + BG.curM + ')">✏️ تعديل الشهر الحالي</button>' +
    '<button type="button" onclick="bgtMsMenuClose();bgtDelMonth(' + BG.curY + ',' + BG.curM + ')">🗑 حذف الشهر الحالي</button>' +
    '<button type="button" onclick="bgtMsMenuClose();bgtOpenRY(' + BG.curY + ')">✏️ تعديل السنة</button>' +
    '<button type="button" onclick="bgtMsMenuClose();bgtDelYear(' + BG.curY + ')">🗑 حذف السنة</button></div></div>' +
    '<button type="button" class="bgt-ms-act primary" onclick="bgtOpenModal(\'year\')" title="إضافة سنة جديدة">＋ سنة</button></div>' +
    '<div class="bgt-ms-nav">' + arrow(-1, pos <= 0) + '<div class="bgt-ms-scroll">' + pills + '</div>' + arrow(1, pos >= flat.length - 1) + '</div>';
  const sc = el.querySelector('.bgt-ms-scroll'), act = el.querySelector('.bgt-ms-pill.active');
  if (sc && _prevYear !== undefined && _prevYear !== BG.curY && sc.animate) sc.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  _vxCenterActive(sc, act, _prevYear !== undefined && _prevYear === BG.curY ? _prevLeft : null);
}
(function _bgtMsCss() {
  if (document.getElementById('bgtMsCss')) return;
  const st = document.createElement('style'); st.id = 'bgtMsCss';
  st.textContent = '.bgt-mstrip{width:100%}.bgt-ms-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;min-height:30px}.bgt-ms-years{display:flex;gap:6px}.bgt-ms-year{font-family:inherit;font-size:.78rem;font-weight:800;padding:5px 14px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--text2);cursor:pointer}.bgt-ms-year.active{background:var(--accent);color:#fff;border-color:var(--accent)}.bgt-ms-manage{font-family:inherit;font-size:.74rem;font-weight:800;padding:5px 12px;border-radius:999px;border:1px dashed var(--border2,var(--border));background:transparent;color:var(--muted);cursor:pointer}@media(min-width:769px){.bgt-ms-manage{display:none}}.bgt-ms-nav{display:flex;align-items:center;gap:6px}.bgt-ms-arrow{flex:0 0 auto;width:32px;height:44px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--text2);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.bgt-ms-arrow:disabled{opacity:.35;cursor:default}.bgt-ms-scroll{flex:1 1 auto;min-width:0;display:flex;gap:6px;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;padding:2px}.bgt-ms-scroll::-webkit-scrollbar{display:none}.bgt-ms-pill{flex:0 0 auto;scroll-snap-align:center;min-width:72px;display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 12px;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--text);font-family:inherit;cursor:pointer;transition:background .15s,color .15s}.bgt-ms-name{font-size:.84rem;font-weight:800;white-space:nowrap}.bgt-ms-name i{font-style:normal;font-size:.7rem}.bgt-ms-sub{font-size:.68rem;font-weight:700;color:var(--muted)}.bgt-ms-sub.over{color:var(--danger,#c0392b)}.bgt-ms-pill.empty{opacity:.6}.bgt-ms-pill.now:not(.active){border-color:var(--accent,#2563eb);box-shadow:inset 0 -3px 0 var(--accent,#2563eb)}.bgt-ms-pill.active{background:var(--accent);color:#fff;border-color:var(--accent);opacity:1}.bgt-ms-pill.active .bgt-ms-sub{color:rgba(255,255,255,.78)}';
  document.head.appendChild(st);
})();

function bgtMsMenuToggle(ev) { if (ev) ev.stopPropagation(); const m = document.getElementById('bgtMsMenu'); if (!m) return; const show = m.style.display === 'none'; m.style.display = show ? 'flex' : 'none'; }
function bgtMsMenuClose() { const m = document.getElementById('bgtMsMenu'); if (m) m.style.display = 'none'; }
document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.bgt-ms-menuwrap')) bgtMsMenuClose(); });
function bgtRenderSidebar() {
  // الأحدث أولًا: بنعرض بالعكس (الفهارس الأصلية yi/mi زي ما هي عشان الحفظ والتعديل ما يتأثروش)
  document.getElementById('bgtYearsList').innerHTML = BG.years.map((y,yi)=>({y,yi})).reverse().map(({y,yi})=>{
    const open = yi===BG.curY;
    return `<div class="bgt-year-group">
      <div class="bgt-year-hd" onclick="bgtToggleYear(${yi})">
        <div class="bgt-year-hd-left"><span class="bgt-chev ${open?'open':''}">▶</span><span>${esc(y.name)}</span></div>
        <div class="bgt-year-hd-actions">
          <button class="bgt-icon-btn" onclick="event.stopPropagation();bgtOpenRY(${yi})">✏️</button>
          <button class="bgt-icon-btn" onclick="event.stopPropagation();bgtDelYear(${yi})">🗑</button>
        </div>
      </div>
      <div class="bgt-months-list ${open?'open':''}">
        ${y.months.map((m,mi)=>({m,mi})).reverse().map(({m,mi})=>`
          <div class="bgt-month-item ${yi===BG.curY&&mi===BG.curM?'active':''}" onclick="bgtSelMonth(${yi},${mi})">
            <span>${esc(m.name)}</span>
            <div class="bgt-month-item-actions">
              <button class="bgt-icon-btn" onclick="event.stopPropagation();bgtOpenRM(${yi},${mi})">✏️</button>
              <button class="bgt-icon-btn" onclick="event.stopPropagation();bgtDelMonth(${yi},${mi})">✕</button>
            </div>
          </div>`).join('')}
        <button class="bgt-add-month-btn" onclick="bgtOpenModal('month',${yi})">+ شهر</button>
      </div>
    </div>`;
  }).join('');
}
function bgtRenderTitle() {
  const y=bgtCurY(), m=bgtCurM();
  document.getElementById('bgtPageTitle').textContent = m?`${y?.name} — ${m.name}`:(y?.name||'—');
}
function bgtRenderKPIs() {
  const m=bgtCurM(); const el=document.getElementById('bgtKpis');
  if(!m){el.innerHTML='';return;}
  const inc=bgtTotalInc(m),exp=bgtTotalExp(m),rem=inc-exp,pct=inc>0?Math.round(rem/inc*100):0;
  const remPos=rem>=0;
  const diffTxt = remPos ? `الدخل أعلى من المصروفات بـ ${bgtFmt(rem)} ج` : `المصروفات أعلى من الدخل بـ ${bgtFmt(Math.abs(rem))} ج`;
  el.innerHTML=`
    <div class="bgt-hero-wrap bgt-fade-in">
    <div class="bgt-hero" style="border-color:${remPos?'var(--accent2)':'#c0392b'}">
      <div class="bgt-hero-top">
        <span class="bgt-hero-lbl">المتبقي هذا الشهر</span>
        <span class="bgt-hero-badge ${pct>=0?'bgt-green':'bgt-red'}">${pct>=0?'↑':'↓'} ${Math.abs(pct)}% توفير</span>
      </div>
      <div class="bgt-hero-val ${remPos?'bgt-green':'bgt-red'}">${remPos?'+':'-'}${bgtFmt(Math.abs(rem))} ج</div>
      <div class="bgt-hero-sub">${esc(diffTxt)}</div>
      ${(inc>0 && exp/inc>=0.7 && exp/inc<1) ? `<div class="bgt-insight-warn">⚠️ المصروفات وصلت ${Math.round(exp/inc*100)}% من الدخل (تعدّت 70%) — راجع البنود الكبيرة</div>` : ''}
    </div>
    <div class="bgt-hero-row">
      <div class="bgt-hero-mini" style="border-bottom-color:var(--accent2)"><div class="bgt-hero-mini-lbl">💰 الدخل</div><div class="bgt-hero-mini-val bgt-green">${bgtFmt(inc)} ج</div></div>
      <div class="bgt-hero-mini" style="border-bottom-color:#b85c3a"><div class="bgt-hero-mini-lbl">💸 المصروفات</div><div class="bgt-hero-mini-val bgt-red">${bgtFmt(exp)} ج</div></div>
    </div>
    </div>`;
  if (bgtKpisHidden) el.style.display = 'none';
}
// ══════════════════════════════════════════
// تعديل التصنيفات (خانات المصروفات/الدخل): إعادة تسمية، إعادة ترتيب، إضافة، حذف
// ══════════════════════════════════════════
let bgtCatEditMode = { exp:false, inc:false };

function bgtToggleCatEdit(sec) {
  bgtCatEditMode[sec] = !bgtCatEditMode[sec];
  bgtRenderCatChips();
}

function _bgtCatsArr(sec) { return sec === 'exp' ? BGT_CATS : BGT_INC_CATS; }

function bgtRenderCatChips() {
  const addRowExp = document.getElementById('bgtAddRowExp');
  if (addRowExp) addRowExp.style.display = '';
  const addRowInc = document.getElementById('bgtAddRowInc');
  if (addRowInc) addRowInc.style.display = '';
  const expBtn = document.getElementById('bgtCatEditToggle');
  if (expBtn) {
    expBtn.classList.toggle('active', bgtCatEditMode.exp);
    expBtn.innerHTML = bgtCatEditMode.exp ? BGT_ICONS.check : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`;
    expBtn.title = bgtCatEditMode.exp ? 'تم' : 'تعديل التصنيفات';
  }
  const incBtn = document.getElementById('bgtIncCatEditToggle');
  if (incBtn) {
    incBtn.classList.toggle('active', bgtCatEditMode.inc);
    incBtn.innerHTML = bgtCatEditMode.inc ? BGT_ICONS.check : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`;
    incBtn.title = bgtCatEditMode.inc ? 'تم' : 'تعديل التصنيفات';
  }
  const catChipsExpEl = document.getElementById('bgtCatChips');
  if (catChipsExpEl) catChipsExpEl.classList.toggle('bgt-chips-scroll', !bgtCatEditMode.exp);
  const catChipsIncEl = document.getElementById('bgtIncChips');
  if (catChipsIncEl) catChipsIncEl.classList.toggle('bgt-chips-scroll', !bgtCatEditMode.inc);

  const expEl = document.getElementById('bgtCatChips');
  const expHtml = bgtCatEditMode.exp
    ? bgtCatChipsEditHtml('exp')
    : (BG.curCat === '__all__' ? '' : `<button class="bgt-chip active" onclick="bgtSwitchCat('__all__')">🔎 فلتر: ${esc((BGT_CATS.find(c=>c.k===BG.curCat)||{}).n||'')} ✕</button>`);
  _bgtCrossfadeHtml(expEl, expHtml, bgtCatEditMode.exp ? 'exp' : null);

  const incEl = document.getElementById('bgtIncChips');
  const incHtml = bgtCatEditMode.inc
    ? bgtCatChipsEditHtml('inc')
    : (BG.curInc === '__all__' ? '' : `<button class="bgt-chip active" onclick="bgtSwitchInc('__all__')">🔎 فلتر: ${esc((BGT_INC_CATS.find(c=>c.k===BG.curInc)||{}).n||'')} ✕</button>`);
  _bgtCrossfadeHtml(incEl, incHtml, bgtCatEditMode.inc ? 'inc' : null);
}

// كروس-فيد بسيط عشان التبديل بين وضع العرض العادي ووضع التعديل يحصل بنعومة بدل ما يقفز فجأة
function _bgtCrossfadeHtml(el, html, attachDragSec) {
  if (!el) return;
  el.style.transition = 'opacity 0.12s ease';
  el.style.opacity = '0';
  setTimeout(() => {
    el.innerHTML = html;
    el.style.opacity = '1';
    if (attachDragSec) _bgtAttachCatDrag(el, attachDragSec);
  }, 100);
}

// سحب و إفلات لإعادة ترتيب التصنيفات (نفس فكرة سحب التابات)
let _bgtCatDragSrc = null;
function _bgtAttachCatDrag(container, sec) {
  container.querySelectorAll('.bgt-cat-edit-chip').forEach(chip => {
    chip.addEventListener('dragstart', e => {
      _bgtCatDragSrc = chip;
      chip.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    chip.addEventListener('dragend', () => {
      chip.classList.remove('dragging');
      container.querySelectorAll('.bgt-cat-edit-chip').forEach(c => c.classList.remove('drag-over'));
    });
    chip.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (_bgtCatDragSrc && chip !== _bgtCatDragSrc) {
        container.querySelectorAll('.bgt-cat-edit-chip').forEach(c => c.classList.remove('drag-over'));
        chip.classList.add('drag-over');
      }
    });
    chip.addEventListener('dragleave', () => chip.classList.remove('drag-over'));
    chip.addEventListener('drop', e => {
      e.preventDefault();
      if (_bgtCatDragSrc && chip !== _bgtCatDragSrc) {
        const srcIdx = parseInt(_bgtCatDragSrc.getAttribute('data-cat-idx'));
        const dstIdx = parseInt(chip.getAttribute('data-cat-idx'));
        const cats = _bgtCatsArr(sec);
        const [moved] = cats.splice(srcIdx, 1);
        cats.splice(dstIdx, 0, moved);
        bgtSave(); bgtRenderCatChips();
      }
    });
  });
}

const BGT_ICONS = {
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
};

function bgtCatChipsEditHtml(sec) {
  const cats = _bgtCatsArr(sec);
  const rows = cats.map((c,idx) => `
    <div class="bgt-cat-edit-chip" draggable="true" data-cat-idx="${idx}" data-cat-sec="${sec}" style="background:${c.bg};border:1px solid ${c.c};color:${c.tc};animation-delay:${idx*0.03}s">
      <span class="bgt-cat-drag-handle" style="cursor:grab;color:${c.tc};opacity:0.6;padding:0 2px" title="اسحب لإعادة الترتيب">⠿</span>
      <span class="bgt-cat-edit-name" style="color:${c.tc}">${esc(c.n)}</span>
      <button class="bgt-cat-icon-btn" onclick="bgtCatMove('${sec}',${idx},-1)" ${idx===0?'disabled':''} title="حرّك لليمين" style="color:${c.tc}">${BGT_ICONS.left}</button>
      <button class="bgt-cat-icon-btn" onclick="bgtCatMove('${sec}',${idx},1)" ${idx===cats.length-1?'disabled':''} title="حرّك لليسار" style="color:${c.tc}">${BGT_ICONS.right}</button>
      <button class="bgt-cat-icon-btn" onclick="bgtCatRename('${sec}',${idx})" title="تعديل الاسم" style="color:${c.tc}">${BGT_ICONS.edit}</button>
      <button class="bgt-cat-icon-btn bgt-cat-del" onclick="bgtCatDelete('${sec}',${idx})" title="حذف" style="color:#922b18">${BGT_ICONS.trash}</button>
    </div>`).join('');
  return rows + `<button class="bgt-cat-add-chip" onclick="bgtCatAdd('${sec}')" style="animation-delay:${cats.length*0.03}s">${BGT_ICONS.plus} تصنيف جديد</button>`;
}

function bgtCatRename(sec, idx) {
  if (bgtLockGuard()) return;
  const cats = _bgtCatsArr(sec);
  const c = cats[idx]; if (!c) return;
  const newName = prompt('الاسم الجديد للتصنيف:', c.n);
  if (newName === null) return;
  const trimmed = newName.trim();
  if (!trimmed) { toast('❌ الاسم مايقدرش يكون فاضي'); return; }
  c.n = trimmed;
  bgtSave(); bgtRenderCatChips(); bgtRenderAll();
}

function bgtCatMove(sec, idx, dir) {
  if (bgtLockGuard()) return;
  const cats = _bgtCatsArr(sec);
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= cats.length) return;
  const tmp = cats[idx]; cats[idx] = cats[newIdx]; cats[newIdx] = tmp;
  bgtSave(); bgtRenderCatChips();
}

function bgtCatAdd(sec) {
  if (bgtLockGuard()) return;
  const name = prompt(sec === 'exp' ? 'اسم تصنيف المصروف الجديد:' : 'اسم تصنيف الدخل الجديد:');
  if (name === null) return;
  const trimmed = name.trim();
  if (!trimmed) { toast('❌ أدخل اسم صحيح'); return; }
  const cats = _bgtCatsArr(sec);
  if (cats.find(c => c.n === trimmed)) { toast('❌ التصنيف ده موجود بالفعل'); return; }
  const color = BGT_CAT_PALETTE[cats.length % BGT_CAT_PALETTE.length];
  cats.push({ k: _bgtSlugify(trimmed), n: trimmed, c: color.c, bg: color.bg, tc: color.tc });
  bgtSave(); bgtRenderCatChips(); bgtRenderAll();
}

function bgtCatDelete(sec, idx) {
  if (bgtLockGuard()) return;
  const cats = _bgtCatsArr(sec);
  const c = cats[idx]; if (!c) return;
  if (cats.length <= 1) { toast('❌ لازم يفضل تصنيف واحد على الأقل'); return; }
  // تحقّق هل التصنيف ده مُستخدم في أي بند/مصدر دخل في أي شهر قبل الحذف
  let usedCount = 0;
  (BG.years || []).forEach(y => (y.months || []).forEach(m => {
    const list = sec === 'exp' ? (m.items || []) : (m.incomeSources || []);
    usedCount += list.filter(i => i.cat === c.k).length;
  }));
  const msg = usedCount > 0
    ? `التصنيف "${c.n}" مستخدم في ${usedCount} بند. لو حذفته هتفضل البنود دي موجودة بس من غير تصنيف ظاهر. متأكد عاوز تحذف؟`
    : `متأكد عاوز تحذف تصنيف "${c.n}"؟`;
  if (!confirm(msg)) return;
  cats.splice(idx, 1);
  if (sec === 'exp' && BG.curCat === c.k) BG.curCat = '__all__';
  if (sec === 'inc' && BG.curInc === c.k) BG.curInc = '__all__';
  bgtSave(); bgtRenderCatChips(); bgtRenderAll();
}

// إعادة رسم شاملة بعد تعديل التصنيفات (تصنيفات جديدة بتأثر على القوائم/الملخص/الرسوم كلها)
function bgtRenderAll() {
  if (typeof bgtRenderKPIs === 'function') bgtRenderKPIs();
  if (typeof bgtRenderItems === 'function') bgtRenderItems();
  if (typeof bgtRenderIncList === 'function') bgtRenderIncList();
  if (typeof bgtRenderSummary === 'function') bgtRenderSummary();
  if (typeof bgtRenderSnapshot === 'function') bgtRenderSnapshot();
}

function bgtRenderChips() {
  bgtRenderCatChips();
}
function bgtBackfillDates(){
  // مبنعملش تخمين لتاريخ بنود قديمة متسجلش لها تاريخ فعلي — بتفضل "بدون تاريخ" لحد ما تحددها بنفسك يدويًا
}
function bgtEditItemDate(ri, isInc){
  if(bgtLockGuard())return;
  const m=bgtCurM(); if(!m) return;
  const list = isInc ? (m.incomeSources||[]) : (m.items||[]);
  const it = list[ri]; if(!it) return;
  const cur = it.date || bgtTodayISO();
  const input = prompt('حدد تاريخ البند (YYYY-MM-DD):\nمثال: 2026-09-10', cur);
  if(input===null) return;
  const v = input.trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ toast('❌ صيغة التاريخ غلط، استخدم YYYY-MM-DD'); return; }
  it.date = v;
  bgtSave();
  if(isInc){ bgtRenderIncList(); } else { bgtRenderItems(); }
  bgtRenderSummary(); bgtRenderSnapshot();
}
// ملاحظة: بعد التعديل، الـ Set ده بقى بيخزّن "الأيام المفتوحة/الموسّعة" (مش المطوية).
// يعني افتراضيًا كل مجموعات الأيام في تاب المعاملات بتكون مطوية، وأي مجموعة يضغط عليها المستخدم تتفتح وتفضل متذكّرة مفتوحة.
let bgtCollapsedDays = new Set();
// إظهار زرار الحذف بالضغط المطوّل (موبايل) بدل ما يكون ظاهر طول الوقت
(function bgtSetupLongPressDelete(){
  let pressTimer = null, activeEl = null;
  function clearActive(){ if(activeEl){ activeEl.classList.remove('bgt-show-del'); activeEl=null; } }
  document.addEventListener('touchstart', (e)=>{
    const row = e.target.closest('.bgt-item2');
    if(!row) return;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(()=>{ clearActive(); row.classList.add('bgt-show-del'); activeEl=row; }, 450);
  }, {passive:true});
  document.addEventListener('touchend', ()=>{ clearTimeout(pressTimer); }, {passive:true});
  document.addEventListener('touchmove', ()=>{ clearTimeout(pressTimer); }, {passive:true});
  document.addEventListener('click', (e)=>{
    if(activeEl && !e.target.closest('.bgt-item2')) clearActive();
  });
})();
function bgtSortDayGroups(groups){
  // الأحدث تاريخًا أولاً؛ "بدون تاريخ" في الآخر دايمًا
  return groups.sort((a,b)=>{
    if(a.date==='—' && b.date==='—') return 0;
    if(a.date==='—') return 1;
    if(b.date==='—') return -1;
    return b.date.localeCompare(a.date);
  });
}
function bgtToggleDayGroup(key){
  if(bgtCollapsedDays.has(key)) bgtCollapsedDays.delete(key); else bgtCollapsedDays.add(key);
  bgtRenderItems(); bgtRenderIncList();
}
// ── التزامات شهرية متكررة (زي الإيجار): بتتحط تلقائيًا كبند مصروف في أول ما تفتح ميزانية
// الشهر ده، من غير ما تحتاج تضيفها يدوي كل مرة. كل بند بيتوسم بـ recurId عشان منضيفوش مرتين
// لنفس الشهر حتى لو فتحت الصفحة كذا مرة.
function _autoInjectRecurringDebts() {
  try {
    const m = bgtCurM(); if (!m) return;
    if (!m.items) m.items = [];
    const debts = getData().debts || [];
    let changed = false;
    debts.forEach((d, i) => {
      if (!d.autoBudget) return;
      const monthly = parseNum(d.monthly); if (!monthly) return;
      const recurId = 'debt_' + i;
      if (m.items.some(it => it.recurId === recurId)) return;
      const st = bgtNowStamp();
      m.items.push({ cat: d.autoBudgetCat || (BGT_CATS[0] ? BGT_CATS[0].k : 'fawateer'), name: d.name || 'التزام شهري', amt: monthly, date: st.date, time: st.time, ts: st.ts, recurId });
      changed = true;
    });
    if (changed) bgtSave();
  } catch(e) { console.error('auto-inject recurring debts error:', e); }
}
function bgtRenderItems() {
  _autoInjectRecurringDebts();
  const m=bgtCurM(); const el=document.getElementById('bgtItemsList');
  bgtRenderAllItems();
  bgtRenderTopDayCard();
  const isAll=BG.curCat==='__all__';
  { const aw=document.getElementById('bgtAllItemsList'); if(aw&&aw.parentElement) aw.parentElement.style.display = isAll ? 'none' : ''; }
  const items=isAll ? (m?.items||[]).slice() : (m?.items||[]).filter(i=>i.cat===BG.curCat);
  if(!items.length){el.innerHTML='<div class="bgt-empty">مفيش بنود</div>';return;}
  const cat=BGT_CATS.find(c=>c.k===BG.curCat);
  // تجميع حسب اليوم، الأحدث أولاً
  const ordered=items.slice().reverse();
  const groups=[]; const byDate={};
  ordered.forEach(item=>{
    const d=item.date||'—';
    if(!byDate[d]){ byDate[d]={date:d,list:[]}; groups.push(byDate[d]); }
    byDate[d].list.push(item);
  });
  el.innerHTML=bgtSortDayGroups(groups).map(g=>{
    const groupKey='exp-'+g.date;
    const isCollapsed=!bgtCollapsedDays.has(groupKey);
    const dayBox=g.date==='—'?'<span class="bgt-item-date bgt-no-date"><span class="dd-lbl">بدون<br>تاريخ</span></span>':bgtFmtDateBadge(g.date);
    const dayTotal=g.list.reduce((s,it)=>s+parseNum(it.amt),0);
    const rows=g.list.map(item=>{
      const ri=(m.items||[]).indexOf(item);
      const itemCat=isAll?(BGT_CATS.find(c=>c.k===item.cat)||{n:item.cat||'',bg:'var(--bg)',tc:'var(--text2)'}):cat;
      const timeLbl=item.time?`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},false)" title="تعديل التاريخ">${esc(item.time)}</span>`:`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},false)" title="تحديد التاريخ">🗓 تحديد</span>`;
      return `<div class="bgt-item bgt-item2">
        <button class="bgt-del-btn" onclick="bgtDelItem(${ri})" title="حذف">×</button>
        <span class="bgt-item-amt">${bgtFmt(item.amt)} ج</span>
        <div class="bgt-item2-main">
          <span class="bgt-item-name">${esc(item.name)}</span>
          <div class="bgt-item2-meta">${timeLbl}<span class="bgt-item-badge" onclick="bgtPickItemCat('exp',${ri})" title="تغيير التصنيف" style="background:${itemCat.bg};color:${itemCat.tc}">${esc(itemCat.n)}</span></div>
        </div>
      </div>`;
    }).join('');
    return `<div class="bgt-day-group">
      <div class="bgt-day-head" onclick="bgtToggleDayGroup('${groupKey}')" style="cursor:pointer">
        ${dayBox}
        <span class="bgt-day-total">${bgtFmt(dayTotal)} ج <span class="bgt-day-count">· ${g.list.length} بند</span></span>
        <span class="bgt-day-chevron" style="transform:rotate(${isCollapsed?'0deg':'180deg'});transition:transform 0.15s">▾</span>
      </div>
      <div class="bgt-day-body ${isCollapsed?'':'bgt-day-body-open'}">${rows}</div>
    </div>`;
  }).join('');
}
function bgtRenderAllItems() {
  const m=bgtCurM(); const el=document.getElementById('bgtAllItemsList');
  if(!el) return;
  const items=(m?.items||[]).slice();
  if(!items.length){el.innerHTML='<div class="bgt-empty">مفيش مصروفات</div>';return;}
  const ordered=items.slice().reverse();
  const groups=[]; const byDate={};
  ordered.forEach(item=>{
    const d=item.date||'—';
    if(!byDate[d]){ byDate[d]={date:d,list:[]}; groups.push(byDate[d]); }
    byDate[d].list.push(item);
  });
  el.innerHTML=bgtSortDayGroups(groups).map(g=>{
    const groupKey='all-'+g.date;
    const isCollapsed=!bgtCollapsedDays.has(groupKey);
    const dayBox=g.date==='—'?'<span class="bgt-item-date bgt-no-date"><span class="dd-lbl">بدون<br>تاريخ</span></span>':bgtFmtDateBadge(g.date);
    const dayTotal=g.list.reduce((s,it)=>s+parseNum(it.amt),0);
    const rows=g.list.map(item=>{
      const ri=(m.items||[]).indexOf(item);
      const itemCat=BGT_CATS.find(c=>c.k===item.cat)||{n:item.cat||'',bg:'var(--bg)',tc:'var(--text2)'};
      const timeLbl=item.time?`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},false)" title="تعديل التاريخ">${esc(item.time)}</span>`:`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},false)" title="تحديد التاريخ">🗓 تحديد</span>`;
      return `<div class="bgt-item bgt-item2">
        <button class="bgt-del-btn" onclick="bgtDelItem(${ri})" title="حذف">×</button>
        <span class="bgt-item-amt">${bgtFmt(item.amt)} ج</span>
        <div class="bgt-item2-main">
          <span class="bgt-item-name">${esc(item.name)}</span>
          <div class="bgt-item2-meta">${timeLbl}<span class="bgt-item-badge" onclick="bgtPickItemCat('exp',${ri})" title="تغيير التصنيف" style="background:${itemCat.bg};color:${itemCat.tc}">${esc(itemCat.n)}</span></div>
        </div>
      </div>`;
    }).join('');
    return `<div class="bgt-day-group">
      <div class="bgt-day-head" onclick="bgtToggleDayGroup('${groupKey}')" style="cursor:pointer">
        ${dayBox}
        <span class="bgt-day-total">${bgtFmt(dayTotal)} ج <span class="bgt-day-count">· ${g.list.length} بند</span></span>
        <span class="bgt-day-chevron" style="transform:rotate(${isCollapsed?'0deg':'180deg'});transition:transform 0.15s">▾</span>
      </div>
      <div class="bgt-day-body ${isCollapsed?'':'bgt-day-body-open'}">${rows}</div>
    </div>`;
  }).join('');
}
function bgtRenderIncList() {
  const m=bgtCurM(); const el=document.getElementById('bgtIncList');
  const isAll=BG.curInc==='__all__';
  const srcs=isAll ? (m?.incomeSources||[]).slice() : (m?.incomeSources||[]).filter(s=>s.cat===BG.curInc);
  if(!srcs.length){el.innerHTML='<div class="bgt-empty">مفيش مصادر دخل</div>';return;}
  const cat=BGT_INC_CATS.find(c=>c.k===BG.curInc);
  // تجميع حسب اليوم، الأحدث أولاً
  const ordered=srcs.slice().reverse();
  const groups=[]; const byDate={};
  ordered.forEach(s=>{
    const d=s.date||'—';
    if(!byDate[d]){ byDate[d]={date:d,list:[]}; groups.push(byDate[d]); }
    byDate[d].list.push(s);
  });
  el.innerHTML=bgtSortDayGroups(groups).map(g=>{
    const groupKey='inc-'+g.date;
    const isCollapsed=!bgtCollapsedDays.has(groupKey);
    const dayBox=g.date==='—'?'<span class="bgt-item-date bgt-no-date"><span class="dd-lbl">بدون<br>تاريخ</span></span>':bgtFmtDateBadge(g.date);
    const dayTotal=g.list.reduce((s,it)=>s+parseNum(it.amt),0);
    const rows=g.list.map(s=>{
      const ri=(m.incomeSources||[]).indexOf(s);
      const incColor = s.amt < 0 ? 'var(--danger)' : 'var(--accent2)';
      const itemCat=isAll?(BGT_INC_CATS.find(c=>c.k===s.cat)||{n:s.cat||'',bg:'var(--bg)',tc:'var(--text2)'}):cat;
      const timeLbl=s.time?`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},true)" title="تعديل التاريخ">${esc(s.time)}</span>`:`<span class="bgt-item-time" onclick="bgtEditItemDate(${ri},true)" title="تحديد التاريخ">🗓 تحديد</span>`;
      return `<div class="bgt-item bgt-item2">
        <button class="bgt-del-btn" onclick="bgtDelInc(${ri})" title="حذف">×</button>
        <span class="bgt-item-amt" style="color:${incColor}">${s.amt<0?'':'+'}${bgtFmt(s.amt)} ج</span>
        <div class="bgt-item2-main">
          <span class="bgt-item-name">${esc(s.name)}</span>
          <div class="bgt-item2-meta">${timeLbl}<span class="bgt-item-badge" onclick="bgtPickItemCat('inc',${ri})" title="تغيير التصنيف" style="background:${itemCat.bg};color:${itemCat.tc}">${esc(itemCat.n)}</span></div>
        </div>
      </div>`;
    }).join('');
    return `<div class="bgt-day-group">
      <div class="bgt-day-head" onclick="bgtToggleDayGroup('${groupKey}')" style="cursor:pointer">
        ${dayBox}
        <span style="margin-right:auto;font-size:0.72rem;font-weight:800;color:var(--accent2)">${bgtFmt(dayTotal)} ج · ${g.list.length} بند</span>
        <span class="bgt-day-chevron" style="transform:rotate(${isCollapsed?'0deg':'180deg'});transition:transform 0.15s">▾</span>
      </div>
      <div class="bgt-day-body ${isCollapsed?'':'bgt-day-body-open'}">${rows}</div>
    </div>`;
  }).join('');
}
function bgtRenderSummary() {
  const m=bgtCurM(); if(!m){document.getElementById('bgtSummary').innerHTML='';return;}
  const bc=bgtByCat(m),maxC=Math.max(...Object.values(bc),1),inc=bgtTotalInc(m),exp=bgtTotalExp(m);
  const srcs=m.incomeSources||[];
  const certsRet = (m.closed && m.lockedCertsReturn !== undefined) ? m.lockedCertsReturn : bgtGetCertsReturn();
  // شهادات وصناديق منفصلين — لازم ناخدهم من شهر الاستثمار اللي بيطابق شهر الميزانية ده بالذات
  // (مش من الشهر المفتوح حالياً في تبويب الاستثمار)، وإلا "إجمالي الدخل" وكروت الشهادات/الصناديق
  // بتطلع بأرقام غير صحيحة أو بتختفي لو شهر الاستثمار المفتوح مختلف عن شهر الميزانية.
  const _bm0 = bgtCurM();
  const _bgtYear0 = _bm0 && BG ? (BG.years[BG.curY]||{}).name : null;
  const _bgtMonthIdx0 = _bm0 && BG ? _bgtCalMonthIdx(_bm0) : -1;
  const _d0 = _investDataForBudgetMonth(_bgtYear0, _bgtMonthIdx0);
  const certsOnly = (_d0.certs||[]).reduce((s,c) => c.type==='decreasing' ? s+calcDecreasingMonthly(c) : s+(parseNum(c.amount)*parseNum(c.rate)/100/12), 0);
  // ⚠️ الصناديق المنتهية (المسحوبة) لا تُدخل في الحساب هنا — فقط الصناديق النشطة حسب تاريخها الفعلي
  const fundsOnly = (_d0.funds||[]).reduce((s,f)=>s+calcFundCurrentBudgetMonthReturn(f, _bgtYear0, _bgtMonthIdx0),0);
  const manualInc=srcs.length?srcs.reduce((a,v)=>a+(v.amt||0),0):(m.income||0);
  const _autoPointsForMax = bgtGetEffectivePoints(m);
  const maxI=Math.max(manualInc, certsOnly, fundsOnly, _autoPointsForMax, 1);

  // tooltip الشهادات فقط (تفاصيل الصناديق منفصلة في fundsTooltip تحت)
  function certsTooltip() {
    const d = _d0; if (!d) return '';

    // تجميع الشهادات حسب اسم البنك (بعد تطبيع الاسم: شيل الأرقام وكلمات زي "شهادة/كارت" — عشان "الأهلي"
    // و"الأهلي 2 شهادة" ينضموا لبعض بدل ما يبانوا سطرين منفصلين)
    const certGroups = [];
    (d.certs||[]).forEach(c => {
      const monthly = c.type==='decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
      if (!monthly) return;
      const bankName = (c.bank||'').trim();
      const key = _bgtBankGroupKey(bankName);
      const found = certGroups.find(g => g.key === key || (key && _bgtLev(g.key, key) <= Math.max(1, Math.floor(Math.max(g.key.length, key.length) * 0.25))));
      if (found) { found.monthly += monthly; found.count++; if (bankName.length > found.canonical.length) found.canonical = bankName; }
      else certGroups.push({ canonical: bankName, key, monthly, count: 1 });
    });
    certGroups.sort((a,b) => b.monthly - a.monthly);
    const certRows = certGroups.map((g,idx) => {
      const pct = certsOnly > 0 ? Math.round(g.monthly/certsOnly*100) : 0;
      const badge = g.count > 1 ? ` <span style="font-size:0.6rem;opacity:0.55">(${g.count})</span>` : '';
      return tipRowBar(`🏦 ${esc(g.canonical)}${badge}`, `+${bgtFmt(g.monthly)} ج (${pct}%)`, pct, idx===0);
    }).join('');

    if (!certRows) return '';
    const avg = calcOverallAvgSavings();
    const avgRow = avg
      ? `<div class="tip-row" style="margin-top:6px;border-top:1px solid rgba(255,255,255,0.15);padding-top:6px"><span class="tip-lbl" style="color:rgba(255,255,255,0.7)">💹 متوسط التوفير الإجمالي</span><span class="tip-val" style="color:${avg.pct>=0?'#86efac':'#e8b0a0'};font-weight:900">${avg.pct>=0?'+':''}${avg.pct}% (${avg.months} شهر)</span></div>`
      : '';
    return `<div class="tip-box tip-up"><div class="tip-title">تفاصيل عائد الشهادات</div>${certRows}${avgRow}</div>`;
  }

  // tooltip موحّد: عائد الشهادات + الصناديق مع بعض، مقسّمين بوضوح تحت بعض
  // ده بيحل مشكلة إن الصناديق كانت بتختفي تماماً من نفس الـ tooltip اللي فيه الشهادات
  function combinedReturnTooltip() {
    const certsHtml = certsTooltip();
    const fundsHtml = fundsTooltip();

    // 🩺 تشخيص مرئي: لو مفيش عائد صناديق ظاهر بس فعلياً فيه صناديق نشطة أو منتهية في بيانات
    // شهر الاستثمار اللي اتربط بشهر الميزانية ده، أو الشهر ده نفسه مش لاقي بيانات خالص —
    // بنوريه سبب محتمل بدل ما يختفي الصف من غير أي تفسير. ده بيوضح فوراً هل المشكلة إن
    // شهر الميزانية المفتوح مش هو نفسه شهر الصندوق، أو حاجة تانية.
    let diagRow = '';
    if (fundsOnly === 0) {
      const activeFundsCount = (_d0.funds || []).length;
      const key = (_bgtYear0 && _bgtMonthIdx0 >= 0) ? `${_bgtYear0}-${String(_bgtMonthIdx0 + 1).padStart(2, '0')}` : null;
      const liveActiveCount = (typeof getData === 'function' && getData()?.funds) ? getData().funds.length : 0;
      if (activeFundsCount > 0 || liveActiveCount > 0) {
        const mismatch = key && typeof currentMonth !== 'undefined' && key !== currentMonth;
        diagRow = `<div class="tip-row" style="margin-top:6px;border-top:1px solid rgba(255,255,255,0.15);padding-top:6px"><span style="font-size:0.62rem;color:rgba(255,255,255,0.55);line-height:1.5">⚠️ فيه ${activeFundsCount || liveActiveCount} صندوق بس عائده 0 لشهر الميزانية ده (${key || '؟'})${mismatch ? ` — الصندوق فعليًا في شهر الاستثمار الحالي (${typeof currentMonth !== 'undefined' ? currentMonth : '؟'})، مختلف عن شهر الميزانية المفتوح. افتح شهر ${typeof currentMonth !== 'undefined' ? currentMonth : ''} في الميزانية عشان يظهر.` : ' — تحقق من تاريخ الإيداع/السحب المتوقع للصندوق.'}</span></div>`;
      }
    }

    if (!certsHtml && !fundsHtml && !diagRow) return '';
    const certsSub = certsOnly > 0
      ? `<div class="tip-row"><span class="tip-lbl tip-highlight">🏦 إجمالي عائد الشهادات</span><span class="tip-val">+${bgtFmt(certsOnly)} ج</span></div>`
      : '';
    const fundsSub = fundsOnly > 0
      ? `<div class="tip-row"><span class="tip-lbl tip-highlight">📦 إجمالي عائد الصناديق</span><span class="tip-val">+${bgtFmt(fundsOnly)} ج</span></div>`
      : '';
    // كل واحد من certsHtml/fundsHtml راجع كـ tip-box كامل لوحده — نفكّهم ونحط المحتوى الداخلي بس جوه tip-box واحدة موحّدة
    const stripBox = (html) => html.replace(/^<div class="tip-box tip-up"><div class="tip-title">[^<]*<\/div>/, '').replace(/<\/div>$/, '');
    const certsInner = certsHtml ? stripBox(certsHtml) : '';
    const fundsInner = fundsHtml ? stripBox(fundsHtml) : '';
    const divider = (certsSub && fundsSub) ? '<div style="margin:6px 0;border-top:1px dashed rgba(255,255,255,0.15)"></div>' : '';
    return `<div class="tip-box tip-up"><div class="tip-title">تفاصيل عائد الشهادات والصناديق</div><div class="tip-scroll-wrap"><div class="tip-rows-scroll">${certsSub}${certsInner}${divider}${fundsSub}${fundsInner}${diagRow}</div></div></div>`;
  }

  // tooltip الصناديق منفصل
  function fundsTooltip() {
    const d = _d0; if (!d) return '';
    const fundGroups2 = [];
    (d.funds||[]).forEach(f => {
      const monthly = calcFundCurrentBudgetMonthReturn(f, _bgtYear0, _bgtMonthIdx0);
      if (!monthly) return;
      const fname = (f.name||'').trim();
      const found = fundGroups2.find(g => _bgtFuzzySame(g.canonical, fname));
      if (found) { found.monthly += monthly; found.count++; }
      else fundGroups2.push({ canonical: fname, monthly, count: 1 });
    });
    fundGroups2.sort((a,b) => b.monthly - a.monthly);
    const fundRows2 = fundGroups2.map((g,idx) => {
      const pct = fundsOnly > 0 ? Math.round(g.monthly/fundsOnly*100) : 0;
      const badge = g.count > 1 ? ` <span style="font-size:0.6rem;opacity:0.55">(${g.count})</span>` : '';
      return tipRowBar(`📦 ${esc(g.canonical)}${badge}`, `+${bgtFmt(g.monthly)} ج (${pct}%)`, pct, idx===0);
    }).join('');
    if (!fundRows2) return '';
    return `<div class="tip-box tip-up"><div class="tip-title">تفاصيل عائد الصناديق</div>${fundRows2}</div>`;
  }

  // tooltip فئة مصروف
  function catTooltip(catKey, catName) {
    const items = (m.items||[]).filter(i=>i.cat===catKey);
    if (!items.length) return '';
    const total = items.reduce((s,i)=>s+(i.amt||0),0);
    const pctOfExp = exp > 0 ? Math.round(total/exp*100) : 0;

    // تطبيع النص: يوحّد الألف والياء ويشيل الهمزات والتشكيل
    function normalize(str) {
      return (str||'').trim()
        .replace(/[أإآا]/g, 'ا')       // توحيد الألف
        .replace(/[يىئ]/g, 'ي')        // توحيد الياء
        .replace(/[ةه]/g, 'ه')         // تاء مربوطة = هاء
        .replace(/[\u064B-\u065F]/g,'') // شيل التشكيل
        .replace(/\s+/g,' ')
        .toLowerCase();
    }

    // حساب مسافة Levenshtein مبسطة
    function levenshtein(a, b) {
      if (!a.length) return b.length;
      if (!b.length) return a.length;
      const matrix = [];
      for (let i=0; i<=b.length; i++) matrix[i]=[i];
      for (let j=0; j<=a.length; j++) matrix[0][j]=j;
      for (let i=1; i<=b.length; i++)
        for (let j=1; j<=a.length; j++)
          matrix[i][j] = b[i-1]===a[j-1]
            ? matrix[i-1][j-1]
            : 1 + Math.min(matrix[i-1][j-1], matrix[i][j-1], matrix[i-1][j]);
      return matrix[b.length][a.length];
    }

    // هل نصّين متشابهين فعلاً؟ (نسبة خطأ ≤ 25% أو أحدهم يحتوي الآخر كـ keyword)
    function isSimilar(a, b) {
      const na = normalize(a), nb = normalize(b);
      if (na === nb) return true;
      const maxLen = Math.max(na.length, nb.length);
      if (maxLen === 0) return true;
      // لو أحد الكلمتين موجود كـ كلمة كاملة في الآخر (مثل "سهولة" في "قسط سهولة")
      const shorter = na.length <= nb.length ? na : nb;
      const longer  = na.length <= nb.length ? nb : na;
      if (shorter.length >= 3) {
        const re = new RegExp('(^|\\s)' + shorter.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '(\\s|$)');
        if (re.test(longer)) return true;
      }
      const threshold = Math.max(1, Math.floor(maxLen * 0.25));
      return levenshtein(na, nb) <= threshold;
    }

    // تجميع fuzzy: كل عنصر يندمج مع أقرب مجموعة موجودة
    const groups = [];
    items.forEach(item => {
      const name = (item.name||'').trim();
      const found = groups.find(g => isSimilar(g.canonical, name));
      if (found) {
        found.amt += (item.amt||0);
        found.count++;
        // اسم المجموعة = الأطول عشان يكون أوضح
        if (name.length > found.canonical.length) found.canonical = name;
      } else {
        groups.push({ canonical: name, amt: item.amt||0, count: 1 });
      }
    });

    const sorted = groups.sort((a,b)=>b.count-a.count);
    const rows = sorted.map((g,idx) => {
      const pct = total > 0 ? Math.round(g.amt/total*100) : 0;
      const badge = g.count > 1 ? `<span style="font-size:0.58rem;opacity:0.5;margin-right:2px">×${g.count}</span>` : '';
      return tipRowBar(`${esc(g.canonical)}${badge}`, `${bgtFmt(g.amt)} ج (${pct}%)`, pct, idx===0);
    }).join('');
    return `<div class="tip-box tip-up"><div class="tip-title">${catName} — ${pctOfExp}% من المصروف</div><div class="tip-scroll-wrap"><div class="tip-rows-scroll">${rows}</div></div></div>`;
  }

  let incHtml=`<div style="font-size:0.7rem;font-weight:800;color:var(--text2);margin-bottom:6px">📥 مصادر الدخل</div>`;
  // ✅ إصلاح: قبل كده كان عندنا صفين منفصلين تماماً (عائد الشهادات لوحده، وعائد الصناديق لوحده)
  // وده كان بيخلي الـ tooltip بتاع الشهادات ميوريش الصناديق خالص. دلوقتي صف واحد موحّد
  // "عائد الشهادات والصناديق" بمبلغ إجمالي، والـ tooltip بتاعه فيه تفصيل كل نوع لوحده تحت بعض.
  if (certsOnly > 0 || fundsOnly > 0) {
    const combinedTotal = certsOnly + fundsOnly;
    const certsPct = Math.round(certsOnly / maxI * 100);
    const fundsPct = Math.round(fundsOnly / maxI * 100);
    incHtml += `<div class="bgt-sum-item tip-wrap" role="button" tabindex="0" aria-expanded="false"><div class="bgt-sum-row"><span>🏦📦 عائد الشهادات والصناديق <span class="tip-chevron">▾</span></span><span style="color:var(--accent);font-weight:700">+${bgtFmt(combinedTotal)} ج</span></div><div class="bgt-bar-track" style="display:flex"><div class="bgt-bar-fill" style="width:${certsPct}%;background:var(--accent)"></div><div class="bgt-bar-fill" style="width:${fundsPct}%;background:#f59e0b"></div></div>${combinedReturnTooltip()}</div>`;

    // 🔍 check: نتأكد إن الإجمالي الموحّد مطابق لمجموع الشهادات + الصناديق منفصلين (نفس القيم المستخدمة
    // في كارت "🏦 عائد الشهادات والصناديق الشهري" وفي التصدير Excel) — لو فيه فرق، بنطبعه في الـ console
    // عشان نقدر نلاحظ أي عدم تطابق بدري بدل ما يظهر فرق في الأرقام للمستخدم من غير تفسير.
    try {
      const _checkD = _d0;
      const _checkCertsTotal = (_checkD.certs||[]).reduce((s,c) => c.type==='decreasing' ? s+calcDecreasingMonthly(c) : s+(parseNum(c.amount)*parseNum(c.rate)/100/12), 0);
      const _checkFundsTotal = (_checkD.funds||[]).reduce((s,f)=>s+calcFundCurrentBudgetMonthReturn(f, _bgtYear0, _bgtMonthIdx0),0);
      const _diff = Math.abs((_checkCertsTotal + _checkFundsTotal) - combinedTotal);
      if (_diff > 1) {
        console.warn('[check] عدم تطابق في إجمالي عائد الشهادات/الصناديق:', { certsOnly, fundsOnly, combinedTotal, _checkCertsTotal, _checkFundsTotal, diff: _diff, year: _bgtYear0, monthIdx: _bgtMonthIdx0 });
      }
    } catch (e) { console.warn('[check] فشل التحقق من إجمالي عائد الشهادات/الصناديق:', e); }
  }
  if(srcs.length){
    const ibc=bgtByIncCat(m);
    incHtml+=BGT_INC_CATS.filter(c=>ibc[c.k]>0).map(c=>{
      const catSrcs = srcs.filter(s=>s.cat===c.k);
      const total = ibc[c.k];
      // تجميع fuzzy للدخل
      const incGroups = [];
      catSrcs.forEach(s => {
        const name = (s.name||'').trim();
        const found = incGroups.find(g => _bgtFuzzySame(g.canonical, name));
        if(found){ found.amt += (s.amt||0); found.count++; if(name.length > found.canonical.length) found.canonical = name; }
        else incGroups.push({ canonical: name, amt: s.amt||0, count: 1 });
      });
      incGroups.sort((a,b) => b.count - a.count);
      const pctOfInc = inc > 0 ? Math.round(total/inc*100) : 0;
      const tipRows = incGroups.map((g,idx) => {
        const pct = total > 0 ? Math.round(g.amt/total*100) : 0;
        const badge = g.count > 1 ? `<span style="font-size:0.58rem;opacity:0.5;margin-right:2px">x${g.count}</span>` : '';
        return tipRowBar(`${esc(g.canonical)}${badge}`, `+${bgtFmt(g.amt)} ج (${pct}%)`, pct, idx===0);
      }).join('');
      const tipHtml = tipRows ? `<div class="tip-box tip-up"><div class="tip-title">${c.n} — ${pctOfInc}% من الدخل</div><div class="tip-scroll-wrap"><div class="tip-rows-scroll">${tipRows}</div></div></div>` : '';
      return `<div class="bgt-sum-item tip-wrap" role="button" tabindex="0" aria-expanded="false"><div class="bgt-sum-row"><span>${c.n} <span class="tip-chevron">▾</span></span><span style="color:${c.c};font-weight:700">+${bgtFmt(ibc[c.k])} ج</span></div><div class="bgt-bar-track"><div class="bgt-bar-fill" style="width:${Math.round(ibc[c.k]/maxI*100)}%;background:${c.c}"></div></div>${tipHtml}</div>`;
    }).join('');
  }
  const autoPoints = bgtGetEffectivePoints(m);
  let autoPointsHtml = '';
  {
    const _ptKey = _bgtStateKeyForMonth(m);
    const _ptCur = !_ptKey || _ptKey === currentMonth;
    const d = (_ptCur ? getData() : state[_ptKey]) || { visa: [] };
    const pointGroups = [];
    if (false) { // القايمة المستقلة اتلغت — النقاط بتتحسب من الفيزا/المحافظ
      // القايمة المستقلة (صفحة العروض والنقاط) — لو موجودة، بناخد التفصيل منها هي عشان يتطابق مع الرقم المحقون فعليًا
      d.offerPoints.forEach(p => {
        const name = (p.name||'بند').trim() || 'بند';
        const amt = parseNum(p.amount);
        pointGroups.push({ canonical: name, amt, count: 1, redeemed: !!p.redeemed });
      });
    } else {
      (d.visa||[]).filter(v=>parseNum(v.pointsPct)!==0).forEach(v => {
        const name = (v.name||'بطاقة').trim();
        const amt = parseNum(v.required) * parseNum(v.pointsPct) / 100;
        const found = pointGroups.find(g => _bgtFuzzySame(g.canonical, name) && g.redeemed === !!v.pointsRedeemed);
        if (found) { found.amt += amt; found.count++; if (name.length > found.canonical.length) found.canonical = name; }
        else pointGroups.push({ canonical: name, amt, count: 1, redeemed: !!v.pointsRedeemed });
      });
      (_ptCur ? (globalWallets||[]) : []).filter(w=>parseNum(w.pointsPct)!==0).forEach(w => {
        const name = (w.name||'محفظة').trim();
        const amt = parseNum(w.used) * parseNum(w.pointsPct) / 100;
        const found = pointGroups.find(g => _bgtFuzzySame(g.canonical, name) && g.redeemed === !!w.pointsRedeemed);
        if (found) { found.amt += amt; found.count++; if (name.length > found.canonical.length) found.canonical = name; }
        else pointGroups.push({ canonical: name, amt, count: 1, redeemed: !!w.pointsRedeemed });
      });
    }
    pointGroups.sort((a,b) => (b.redeemed - a.redeemed) || (b.count - a.count));
    const redeemedTotal = pointGroups.filter(g=>g.redeemed).reduce((s,g)=>s+g.amt,0);
    const pendingTotal = pointGroups.filter(g=>!g.redeemed).reduce((s,g)=>s+g.amt,0);
    if (redeemedTotal + pendingTotal !== 0) {
      const pointRows = pointGroups.map(g => {
        const badge = g.count > 1 ? `<span style="font-size:0.58rem;opacity:0.5;margin-right:2px">×${g.count}</span>` : '';
        const statusTag = g.redeemed ? `<span style="font-size:0.6rem;color:var(--accent2)">✅</span>` : `<span style="font-size:0.6rem;opacity:0.5">⏳</span>`;
        return `<div class="tip-row"><span class="tip-lbl">${statusTag} ${esc(g.canonical)}${badge}</span><span class="tip-val">${g.amt<0?'-':''}${bgtFmt(Math.abs(g.amt))} ج</span></div>`;
      }).join('');
      const summaryRow = `<div class="tip-row" style="border-top:1px solid rgba(255,255,255,0.15);margin-top:4px;padding-top:5px"><span class="tip-lbl" style="color:#34d399">✅ استفدت (محسوب في الدخل)</span><span class="tip-val">${redeemedTotal<0?'-':''}${bgtFmt(Math.abs(redeemedTotal))} ج</span></div><div class="tip-row"><span class="tip-lbl" style="opacity:0.6">⏳ لسه (مش محسوب)</span><span class="tip-val">${pendingTotal<0?'-':''}${bgtFmt(Math.abs(pendingTotal))} ج</span></div>`;
      const pointsTip = pointRows ? `<div class="tip-box tip-up"><div class="tip-title">🎁 النقاط (فيزا + محافظ)</div><div class="tip-scroll-wrap"><div class="tip-rows-scroll">${pointRows}</div></div>${summaryRow}</div>` : '';
      incHtml += `<div class="bgt-sum-item tip-wrap" role="button" tabindex="0" aria-expanded="false"><div class="bgt-sum-row"><span>🎁 النقاط (تلقائي) <span class="tip-chevron">▾</span></span><span style="color:${autoPoints<0?'var(--danger)':'#7C3AED'};font-weight:700">${autoPoints<0?'-':'+'}${bgtFmt(Math.abs(autoPoints))} ج</span></div><div class="bgt-bar-track"><div class="bgt-bar-fill" style="width:${Math.max(0,Math.min(100,Math.round(autoPoints/maxI*100)))}%;background:#7C3AED"></div></div>${pointsTip}</div>`;
    }
  }
  incHtml+=`<div class="bgt-total-row"><span>إجمالي الدخل</span><span style="color:var(--accent2)">+${bgtFmt(inc)} ج</span></div>`;
  const autoDebts = bgtGetEffectiveDebts(m);
  let autoDebtsHtml = '';
  if (autoDebts > 0) {
    const d = getData();
    const debtGroups = [];
    (d.debts||[]).filter(dd=>!dd.paid).forEach(dd => {
      const name = (dd.name||'').trim();
      const amt = parseNum(dd.monthly);
      const found = debtGroups.find(g => _bgtFuzzySame(g.canonical, name));
      if (found) { found.amt += amt; found.count++; if (name.length > found.canonical.length) found.canonical = name; }
      else debtGroups.push({ canonical: name, amt, count: 1 });
    });
    debtGroups.sort((a,b) => b.count - a.count);
    const debtRows = debtGroups.map(g => {
      const badge = g.count > 1 ? `<span style="font-size:0.58rem;opacity:0.5;margin-right:2px">×${g.count}</span>` : '';
      return `<div class="tip-row"><span class="tip-lbl">${esc(g.canonical)}${badge}</span><span class="tip-val">${bgtFmt(g.amt)} ج</span></div>`;
    }).join('');
    const debtTip = debtRows ? `<div class="tip-box tip-up"><div class="tip-title">الأقساط الشهرية</div><div class="tip-scroll-wrap"><div class="tip-rows-scroll">${debtRows}</div></div></div>` : '';
    autoDebtsHtml = `<div class="bgt-sum-item tip-wrap" role="button" tabindex="0" aria-expanded="false"><div class="bgt-sum-row"><span>📋 أقساط شهرية (تلقائي) <span class="tip-chevron">▾</span></span><span style="color:#b85c3a;font-weight:700">${bgtFmt(autoDebts)} ج</span></div><div class="bgt-bar-track"><div class="bgt-bar-fill" style="width:${Math.round(autoDebts/maxC*100)}%;background:#b85c3a"></div></div>${debtTip}</div>`;
  }
  document.getElementById('bgtSummary').innerHTML=incHtml+
    `<div style="font-size:0.7rem;font-weight:800;color:var(--text2);margin-bottom:6px;margin-top:12px">📤 المصروفات</div>`+
    BGT_CATS.map(c=>`<div class="bgt-sum-item tip-wrap" role="button" tabindex="0" aria-expanded="false"><div class="bgt-sum-row"><span>${c.n}${bc[c.k]>0?' <span class="tip-chevron">▾</span>':''}</span><span style="color:${c.c};font-weight:700">${bgtFmt(bc[c.k])} ج</span></div><div class="bgt-bar-track"><div class="bgt-bar-fill" style="width:${Math.round(bc[c.k]/maxC*100)}%;background:${c.c}"></div></div>${catTooltip(c.k,c.n)}</div>`).join('')+
    autoDebtsHtml+
    `<div class="bgt-total-row"><span>إجمالي المصروفات</span><span>${bgtFmt(exp)} ج</span></div>`+
    (inc>0?`<div class="bgt-total-row"><span>المتبقي</span><span style="color:${inc-exp>=0?'var(--accent2)':'#b85c3a'}">${inc-exp>=0?'+':''}${bgtFmt(inc-exp)} ج</span></div>`:'');
}
function bgtRenderAnalytics() {
  // ── حساب البيانات فوراً (sync) ──
  document.getElementById('bgtYearFilt').innerHTML=[{n:'الكل',i:-1},...BG.years.map((y,i)=>({n:y.name,i}))].map(y=>`<button class="bgt-yfbtn ${BG.aYear===y.i?'active':''}" onclick="bgtSwitchAY(${y.i})">${esc(y.n)}</button>`).join('');
  let months=[];
  if(BG.aYear===-1) BG.years.forEach((y)=>y.months.forEach((m)=>months.push({m,label:y.name+' '+m.name})));
  else { const y=BG.years[BG.aYear]; if(y) y.months.forEach((m)=>months.push({m,label:m.name})); }
  if(!months.length){['bgtAKpis','bgtBestWorst','bgtNetChart','bgtIncExpChart','bgtCatChart','bgtSaveChart'].forEach(id=>document.getElementById(id).innerHTML='<div class="bgt-empty">مفيش بيانات</div>');return;}

  // ── حساب الأرقام مرة واحدة ──
  const nets=months.map(({m})=>bgtTotalInc(m)-bgtTotalExp(m));
  const incs=months.map(({m})=>bgtTotalInc(m));
  const exps=months.map(({m})=>bgtTotalExp(m));
  const totInc=incs.reduce((a,v)=>a+v,0),totExp=exps.reduce((a,v)=>a+v,0),totNet=nets.reduce((a,v)=>a+v,0);
  const avgSave=totInc>0?Math.round(totNet/totInc*100):0;
  const bi=nets.indexOf(Math.max(...nets)),wi=nets.indexOf(Math.min(...nets));
  const maxN=Math.max(...nets.map(Math.abs),1);
  const maxIE=Math.max(...incs,...exps,1);
  const totBC={}; BGT_CATS.forEach(c=>totBC[c.k]=0);
  months.forEach(({m})=>{const bc=bgtByCat(m);BGT_CATS.forEach(c=>totBC[c.k]+=bc[c.k]);});
  const maxBC=Math.max(...Object.values(totBC),1);

  // ── KPIs و Best/Worst فوراً (أهم شيء يظهر أول) ──
  document.getElementById('bgtAKpis').innerHTML=`
    <div class="bgt-kpi"><div class="bgt-kpi-lbl">إجمالي الدخل</div><div class="bgt-kpi-val bgt-green">${bgtFmt(totInc)} ج</div></div>
    <div class="bgt-kpi"><div class="bgt-kpi-lbl">إجمالي المصروفات</div><div class="bgt-kpi-val bgt-red">${bgtFmt(totExp)} ج</div></div>
    <div class="bgt-kpi"><div class="bgt-kpi-lbl">إجمالي المتبقي</div><div class="bgt-kpi-val ${totNet>=0?'bgt-green':'bgt-red'}">${totNet>=0?'+':''}${bgtFmt(totNet)} ج</div></div>
    <div class="bgt-kpi"><div class="bgt-kpi-lbl">متوسط التوفير</div><div class="bgt-kpi-val ${avgSave>=0?'bgt-green':'bgt-red'}">${avgSave}%</div></div>
    <div class="bgt-kpi"><div class="bgt-kpi-lbl">عدد الشهور</div><div class="bgt-kpi-val bgt-gray">${months.length}</div></div>`;
  document.getElementById('bgtBestWorst').innerHTML=`
    <div class="bgt-hl-card" style="background:var(--surface)"><div class="bgt-hl-lbl">🏆 أفضل شهر</div><div class="bgt-hl-name" style="color:var(--text2)">${esc(months[bi].label)}</div><div class="bgt-hl-val" style="color:var(--accent2)">صافي +${bgtFmt(nets[bi])} ج</div></div>
    <div class="bgt-hl-card" style="background:#fdf0ec"><div class="bgt-hl-lbl">⚠️ أسوأ شهر</div><div class="bgt-hl-name" style="color:#922b18">${esc(months[wi].label)}</div><div class="bgt-hl-val" style="color:#b85c3a">صافي ${bgtFmt(nets[wi])} ج</div></div>`;

  // ── الـ charts في frames منفصلة عشان الصفحة تظهر فوراً ──
  const charts = [
    () => { document.getElementById('bgtNetChart').innerHTML=months.map(({label},i)=>`<div class="bgt-bar-row"><div class="bgt-bar-label">${esc(label)}</div><div class="bgt-bar-track2"><div class="bgt-bar-fill2" style="width:${Math.round(Math.abs(nets[i])/maxN*100)}%;background:${nets[i]>=0?'var(--accent2)':'#b85c3a'}"></div></div><div class="bgt-bar-val" style="color:${nets[i]>=0?'var(--accent2)':'#b85c3a'}">${nets[i]>=0?'+':''}${bgtFmt(nets[i])}</div></div>`).join(''); },
    () => { document.getElementById('bgtIncExpChart').innerHTML=months.map(({label},i)=>`<div style="margin-bottom:10px"><div style="font-size:0.62rem;color:var(--muted);margin-bottom:3px;font-weight:700">${esc(label)}</div><div style="display:flex;align-items:center;gap:6px;font-size:0.62rem;margin-bottom:2px"><span style="width:35px;color:var(--accent2);text-align:right">دخل</span><div class="bgt-bar-track2" style="flex:1"><div class="bgt-bar-fill2" style="width:${Math.round(incs[i]/maxIE*100)}%;background:var(--accent2)"></div></div><span style="width:85px;color:var(--accent2);font-weight:700">${bgtFmt(incs[i])}</span></div><div style="display:flex;align-items:center;gap:6px;font-size:0.62rem"><span style="width:35px;color:#b85c3a;text-align:right">مصروف</span><div class="bgt-bar-track2" style="flex:1"><div class="bgt-bar-fill2" style="width:${Math.round(exps[i]/maxIE*100)}%;background:#b85c3a"></div></div><span style="width:85px;color:#b85c3a;font-weight:700">${bgtFmt(exps[i])}</span></div></div>`).join(''); },
    () => { 
      const totExp2 = Object.values(totBC).reduce((s,v)=>s+v,0);
      // دالة تطبيع للدمج
      function normCat(str) {
        return (str||'').trim()
          .replace(/[أإآا]/g,'ا').replace(/[يىئ]/g,'ي').replace(/[ةه]/g,'ه')
          .replace(/[\u064B-\u065F]/g,'').replace(/\s+/g,' ').toLowerCase();
      }
      document.getElementById('bgtCatChart').innerHTML=BGT_CATS.map(c=>{
        const pct = totExp2>0?Math.round(totBC[c.k]/totExp2*100):0;
        // أعلى شهر في هذه الفئة
        let topMonth = '', topAmt = 0;
        months.forEach(({m,label})=>{const bc=bgtByCat(m);if(bc[c.k]>topAmt){topAmt=bc[c.k];topMonth=label;}});
        // جمع كل البنود من جميع الشهور لهذه الفئة وتجميعها fuzzy
        const allItems = [];
        months.forEach(({m}) => (m.items||[]).filter(it=>it.cat===c.k).forEach(it=>allItems.push(it)));
        const groups = [];
        allItems.forEach(item => {
          const name = (item.name||'').trim();
          const nn = normCat(name);
          const found = groups.find(g => {
            const gn = normCat(g.canonical);
            if (gn === nn) return true;
            const shorter = gn.length <= nn.length ? gn : nn;
            const longer  = gn.length <= nn.length ? nn : gn;
            if (shorter.length >= 3) {
              const re = new RegExp('(^|\\s)' + shorter.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '(\\s|$)');
              if (re.test(longer)) return true;
            }
            return false;
          });
          if (found) { found.amt += (item.amt||0); found.count++; if(name.length > found.canonical.length) found.canonical = name; }
          else groups.push({ canonical: name, amt: item.amt||0, count: 1 });
        });
        groups.sort((a,b) => b.count - a.count);
        const topItems = groups.map((g,idx) => {
          const p = totBC[c.k]>0?Math.round(g.amt/totBC[c.k]*100):0;
          const badge = g.count>1?` <span style="font-size:0.58rem;opacity:0.5">×${g.count}</span>`:'';
          return tipRowBar(`${esc(g.canonical)}${badge}`, `${bgtFmt(g.amt)} ج (${p}%)`, p, idx===0);
        }).join('');
        const sep = topItems ? `<div style="border-top:1px solid rgba(255,255,255,0.15);margin:5px 0"></div>` : '';
        const tipHtml = totBC[c.k]>0 ? `<div class="tip-box tip-up"><div class="tip-title">${c.n} — ${pct}% من المصروف</div><div class="tip-row"><span class="tip-lbl">الإجمالي</span><span class="tip-val">${bgtFmt(totBC[c.k])} ج</span></div><div class="tip-row"><span class="tip-lbl">متوسط شهري</span><span class="tip-val">${bgtFmt(months.length?totBC[c.k]/months.length:0)} ج</span></div>${topMonth?`<div class="tip-row"><span class="tip-lbl tip-highlight">أعلى شهر</span><span class="tip-val">${esc(topMonth)}</span></div>`:''}${sep}<div class="tip-scroll-wrap"><div class="tip-rows-scroll">${topItems}</div></div></div>` : '';
        return `<div class="bgt-bar-row tip-wrap" style="position:relative" role="button" tabindex="0" aria-expanded="false"><div class="bgt-bar-label">${c.n}</div><div class="bgt-bar-track2"><div class="bgt-bar-fill2" style="width:${Math.round(totBC[c.k]/maxBC*100)}%;background:${c.c}"></div></div><div class="bgt-bar-val" style="color:${c.c}">${bgtFmt(totBC[c.k])} <span style="font-size:0.62rem;opacity:0.7">${pct}%</span> <span class="tip-chevron">▾</span></div>${tipHtml}</div>`;
      }).join(''); },
    () => { document.getElementById('bgtSaveChart').innerHTML=months.map(({label},i)=>{const pct=incs[i]>0?Math.round(nets[i]/incs[i]*100):0;return `<div class="bgt-bar-row"><div class="bgt-bar-label">${esc(label)}</div><div class="bgt-bar-track2"><div class="bgt-bar-fill2" style="width:${Math.min(Math.abs(pct),100)}%;background:${pct>=0?'var(--accent2)':'#b85c3a'}"></div></div><div class="bgt-bar-val" style="color:${pct>=0?'var(--accent2)':'#b85c3a'}">${pct}%</div></div>`;}).join(''); },
  ];
  let idx = 0;
  function runNext() { if(idx < charts.length){ charts[idx++](); requestAnimationFrame(runNext); } }
  requestAnimationFrame(runNext);
}

// ── أكشنز الميزانية ──
function bgtToggleYear(yi){ window._bgtUserNav=true; BG.curY=yi; if(BG.years[yi].months.length) BG.curM=0; localStorage.setItem('budget_curY',BG.curY); localStorage.setItem('budget_curM',BG.curM); bgtRender(); }
function bgtSelMonth(yi,mi){ window._bgtUserNav=true; BG.curY=yi; BG.curM=mi; localStorage.setItem('budget_curY',yi); localStorage.setItem('budget_curM',mi); bgtRender(); if(window.innerWidth<=768){ bgtCloseSidebar(); } }
function bgtSwitchCat(k){ BG.curCat=k; bgtRenderChips(); bgtRenderItems(); const dd=document.getElementById('bgtACDropdown'); if(dd) dd.style.display='none'; }
function bgtSwitchInc(k){ BG.curInc=k; bgtRenderChips(); bgtRenderIncList(); const dd=document.getElementById('bgtIncACDropdown'); if(dd) dd.style.display='none'; }
function bgtSwitchSection(s){
  BG.curSec=s;
  const expEl=document.getElementById('bgtSecExp'), incEl=document.getElementById('bgtSecInc');
  const showEl = s==='exp'?expEl:incEl, hideEl = s==='exp'?incEl:expEl;
  hideEl.style.display='none';
  showEl.style.display='';
  showEl.classList.remove('bgt-fade-in'); void showEl.offsetWidth; showEl.classList.add('bgt-fade-in');
  document.getElementById('bgtStab1').classList.toggle('active',s==='exp');
  document.getElementById('bgtStab2').classList.toggle('active',s==='inc');
}
function bgtSwitchPage(p){
  // توافق قديم: 'detail' كانت تعني الملخص+المعاملات مع بعض
  if(p==='detail') p='summary';
  BG.curPage=p;
  const bc = document.querySelector('.bgt-content'); if (bc) bc.scrollTop = 0;
  document.getElementById('bgtPaneSummary').style.display = p==='summary' ? '' : 'none';
  document.getElementById('bgtPaneTransactions').style.display = p==='transactions' ? '' : 'none';
  document.getElementById('bgtPageAnalytics').style.display = p==='analytics' ? '' : 'none';
  document.querySelectorAll('#bgtSubtabs .bgt-subtab').forEach(function(b){ b.classList.toggle('active', b.dataset.tab===p); });
  const ipBtn=document.getElementById('bgtInstapayBtn'); if(ipBtn) ipBtn.style.display=p==='analytics'?'none':'flex';
  localStorage.setItem('bgtActiveSubTab', p);
  if(p==='analytics') bgtRenderAnalytics();
}
function bgtSwitchAY(i){ BG.aYear=i; bgtRenderAnalytics(); }
function bgtTodayISO(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function bgtNowStamp(){ const d=new Date(); const date=bgtTodayISO(); const time=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); return {date,time,ts:d.getTime()}; }
function bgtFmtDateBadge(iso,time){ if(!iso) return ''; const p=iso.split('-'); if(p.length!==3) return ''; const y=parseInt(p[0],10), mi=parseInt(p[1],10)-1, day=parseInt(p[2],10); if(mi<0||mi>11||!day) return ''; const names=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت']; const dt=new Date(y,mi,day); const wd=names[dt.getDay()]||''; return `<span class="bgt-item-date"><span class="dd-num">${day}</span><span class="dd-lbl">${esc(wd)}</span></span>`; }
function bgtFmtDayLabel(iso){ if(!iso) return ''; const p=iso.split('-'); if(p.length!==3) return iso; const y=parseInt(p[0],10), mi=parseInt(p[1],10)-1, day=parseInt(p[2],10); const names=['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت']; const dt=new Date(y,mi,day); const wd=names[dt.getDay()]||''; return `${day} ${wd}`; }
let _bgtAddBusy = false;
function bgtAddItem(){ _bgtSmartAdd('exp'); }
let _bgtAddIncBusy = false;
function bgtAddInc(){ _bgtSmartAdd('inc'); }
function bgtGetTopDayInfo(){
  const m=bgtCurM();
  const items=(m?.items||[]);
  const byDay={};
  let undatedTotal=0, undatedCount=0;
  items.forEach(it=>{
    const d=it.date;
    if(!d){ undatedTotal+=parseNum(it.amt); undatedCount++; return; }
    if(!byDay[d]) byDay[d]={total:0,count:0};
    byDay[d].total+=parseNum(it.amt); byDay[d].count++;
  });
  const days=Object.keys(byDay).map(d=>({date:d,...byDay[d]})).sort((a,b)=>b.total-a.total);
  const datedTotal=days.reduce((s,d)=>s+d.total,0);
  const avgDaily = days.length ? datedTotal/days.length : 0;
  return { top: days[0]||null, undatedTotal, undatedCount, avgDaily, daysCount: days.length };
}
function bgtShowSingleDayDetails(date){
  const m=bgtCurM(); if(!m) return;
  const items=(m.items||[]).filter(it=>it.date===date);
  const total=items.reduce((s,it)=>s+parseNum(it.amt),0);
  const rowsHtml=items.slice().sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(it=>{
    const cat=BGT_CATS.find(c=>c.k===it.cat)||{n:it.cat||'',bg:'var(--bg)',tc:'var(--text2)'};
    const timeHtml=it.time?`<span style="font-size:0.66rem;color:var(--muted);min-width:36px">${esc(it.time)}</span>`:'';
    return `<div style="display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid var(--border)">${timeHtml}<span style="flex:1;font-size:0.8rem;font-weight:700">${esc(it.name)}</span><span style="font-size:0.64rem;background:${cat.bg};color:${cat.tc};padding:2px 8px;border-radius:20px;white-space:nowrap">${esc(cat.n)}</span><span style="font-size:0.8rem;font-weight:800">${bgtFmt(it.amt)} ج</span></div>`;
  }).join('');
  const modal=document.createElement('div');
  modal.className='bgt-overlay open';
  modal.innerHTML=`<div class="bgt-modal" style="max-width:420px;width:100%">
    <h3>🔥 مصاريف يوم ${esc(bgtFmtDayLabel(date))}</h3>
    <div style="font-size:0.78rem;color:var(--text2);margin-bottom:10px">الإجمالي: <strong style="color:var(--bgt-red,#b85c3a)">${bgtFmt(total)} ج</strong> · ${items.length} بند</div>
    <div style="max-height:55vh;overflow-y:auto">${rowsHtml || '<div class="bgt-empty">مفيش بنود</div>'}</div>
    <div class="bgt-modal-btns"><button class="bgt-btn-cancel" onclick="this.closest('.bgt-overlay').remove()">إغلاق</button></div>
  </div>`;
  document.body.appendChild(modal);
}
function bgtShowUndatedDetails(){
  const m=bgtCurM(); if(!m) return;
  const items=(m.items||[]).filter(it=>!it.date);
  const total=items.reduce((s,it)=>s+parseNum(it.amt),0);
  const rowsHtml=items.map(it=>{
    const ri=(m.items||[]).indexOf(it);
    const cat=BGT_CATS.find(c=>c.k===it.cat)||{n:it.cat||'',bg:'var(--bg)',tc:'var(--text2)'};
    return `<div style="display:flex;align-items:center;gap:6px;padding:6px 0;border-bottom:1px solid var(--border)"><span style="flex:1;font-size:0.8rem;font-weight:700">${esc(it.name)}</span><span style="font-size:0.64rem;background:${cat.bg};color:${cat.tc};padding:2px 8px;border-radius:20px;white-space:nowrap">${esc(cat.n)}</span><span style="font-size:0.8rem;font-weight:800">${bgtFmt(it.amt)} ج</span><button class="bgt-item-time" style="border-radius:8px" onclick="bgtEditItemDate(${ri},false);this.closest('.bgt-overlay').remove();bgtShowUndatedDetails();" title="تحديد التاريخ">🗓 تحديد</button></div>`;
  }).join('');
  const modal=document.createElement('div');
  modal.className='bgt-overlay open';
  modal.innerHTML=`<div class="bgt-modal" style="max-width:420px;width:100%">
    <h3>⚠️ مصروفات بدون تاريخ</h3>
    <div style="font-size:0.78rem;color:var(--text2);margin-bottom:10px">الإجمالي: <strong style="color:var(--bgt-red,#b85c3a)">${bgtFmt(total)} ج</strong> · ${items.length} بند — دي بنود قديمة اتضافت قبل ما نبدأ نسجل التاريخ تلقائي</div>
    <div style="max-height:55vh;overflow-y:auto">${rowsHtml || '<div class="bgt-empty">مفيش بنود</div>'}</div>
    <div class="bgt-modal-btns"><button class="bgt-btn-cancel" onclick="this.closest('.bgt-overlay').remove()">إغلاق</button></div>
  </div>`;
  document.body.appendChild(modal);
}
function bgtRenderTopDayCard(){
  const el = document.getElementById('bgtTopDayCard');
  if (!el) return;
  const info = bgtGetTopDayInfo();
  if (!info.top) { el.innerHTML=''; return; }
  const t = info.top;
  el.innerHTML = `
    <div class="bgt-topday-card bgt-fade-in" onclick="bgtShowSingleDayDetails('${t.date}')">
      <div class="bgt-topday-lbl">🔥 أعلى يوم مصاريف</div>
      <div class="bgt-topday-val">${bgtFmt(t.total)} ج</div>
      <div class="bgt-topday-sub">${esc(bgtFmtDayLabel(t.date))} · ${t.count} بند</div>
      <div class="bgt-topday-avg">متوسط المصروف اليومي: ${bgtFmt(info.avgDaily)} ج</div>
    </div>
    ${info.undatedCount>0 ? `<div class="bgt-topday-warn" onclick="bgtShowUndatedDetails()">⚠️ مصروفات بدون تاريخ: ${bgtFmt(info.undatedTotal)} ج — ${info.undatedCount} بند</div>` : ''}
  `;
}
function bgtDelItem(ri){ if(bgtLockGuard())return; const m=bgtCurM(); m.items.splice(ri,1); bgtSave(); bgtRenderKPIs(); bgtRenderItems(); bgtRenderSummary(); bgtRenderSnapshot(); }
function bgtDelInc(ri){ if(bgtLockGuard())return; const m=bgtCurM(); m.incomeSources.splice(ri,1); bgtSave(); bgtRenderKPIs(); bgtRenderIncList(); bgtRenderSummary(); bgtRenderSnapshot(); }
function bgtOpenModal(type,yi){ if(type==='year'){document.getElementById('bgtMYear').classList.add('open'); document.getElementById('bgtMYearInput').focus();} else {bgtPMY=yi; document.getElementById('bgtMMonthTitle').textContent='إضافة شهر في '+BG.years[yi].name; document.getElementById('bgtMMonth').classList.add('open'); document.getElementById('bgtMMonthInput').value=''; document.getElementById('bgtMMonthInput').focus();} }
function bgtOpenRM(yi,mi){ bgtPMY=yi; bgtPMI=mi; document.getElementById('bgtMRenameMInput').value=BG.years[yi].months[mi].name; document.getElementById('bgtMRenameM').classList.add('open'); document.getElementById('bgtMRenameMInput').focus(); }
function bgtOpenRY(yi){ bgtPY=yi; document.getElementById('bgtMRenameYInput').value=BG.years[yi].name; document.getElementById('bgtMRenameY').classList.add('open'); document.getElementById('bgtMRenameYInput').focus(); }
function bgtCloseModals(){ document.querySelectorAll('.bgt-overlay').forEach(o=>o.classList.remove('open')); bgtPY=bgtPMY=bgtPMI=null; }
function _bgtBlankMonth(name){ return {name:name, incomeSources:[], income:0, items:[]}; }
function bgtConfirmYear(){
  const n=_normDigits(document.getElementById('bgtMYearInput').value.trim()); if(!n)return;
  let yi = BG.years.findIndex(y => String(y.name) === n);
  const existed = yi !== -1;
  if (!existed) {
    // سنة جديدة = كل الـ 12 شهر جاهزين، ومترتبة في مكانها الصح بين السنين
    const ny = { name: n, months: AR_MONTHS.map(_bgtBlankMonth) };
    const num = parseInt(n);
    const ins = isNaN(num) ? -1 : BG.years.findIndex(y => { const v = parseInt(_normDigits(String(y.name))); return !isNaN(v) && v > num; });
    if (ins === -1) { BG.years.push(ny); yi = BG.years.length - 1; }
    else { BG.years.splice(ins, 0, ny); yi = ins; if (BG.aYear >= ins) BG.aYear++; }
  }
  // بعد الإضافة: نروح للشهر الحالي لو دي السنة الحالية، وإلا يناير
  const y = BG.years[yi], now = new Date();
  let mi = 0;
  if (String(y.name).indexOf(String(now.getFullYear())) !== -1) {
    const f = y.months.findIndex(m => _bgtCalMonthIdx(m) === now.getMonth());
    if (f !== -1) mi = f;
  }
  BG.curY = yi; BG.curM = mi;
  window._bgtUserNav = true;
  try { localStorage.setItem('budget_curY', yi); localStorage.setItem('budget_curM', mi); } catch(e) {}
  bgtCloseModals(); bgtSave(); bgtRender();
  if (existed) { try { toast('ℹ️ السنة دي موجودة بالفعل'); } catch(e) {} }
}
function bgtConfirmMonth(){
  let n=_stripInvisible(document.getElementById('bgtMMonthInput').value);
  if(!n||bgtPMY===null)return;
  // ⚠️ إصلاح: لو الاسم المكتوب قريب من اسم شهر رسمي (خطأ إملائي بسيط) نثبّته على الاسم الصح
  // من وقت الإنشاء نفسه، عشان مايوصلش أصلاً حالة فيها اسم شهر ملوش مطابقة في AR_MONTHS
  if (typeof AR_MONTHS !== 'undefined' && AR_MONTHS.indexOf(n) === -1 && typeof _bgtFuzzySame === 'function') {
    const fuzzyMatch = AR_MONTHS.find(name => _bgtFuzzySame(name, n));
    if (fuzzyMatch) n = fuzzyMatch;
  }
  BG.years[bgtPMY].months.push({name:n,incomeSources:[],income:0,items:[]}); BG.curY=bgtPMY; BG.curM=BG.years[bgtPMY].months.length-1; bgtCloseModals(); bgtSave(); bgtRender();
}
function bgtConfirmRenameM(){ const n=_stripInvisible(document.getElementById('bgtMRenameMInput').value); if(!n||bgtPMY===null)return; BG.years[bgtPMY].months[bgtPMI].name=n; bgtCloseModals(); bgtSave(); bgtRender(); }
function bgtConfirmRenameY(){ const n=_stripInvisible(document.getElementById('bgtMRenameYInput').value); if(!n||bgtPY===null)return; BG.years[bgtPY].name=n; bgtCloseModals(); bgtSave(); bgtRender(); }
function bgtDelYear(yi){ if(BG.years.length<=1){alert('لازم يكون فيه سنة واحدة على الأقل');return;} if(!confirm('هتحذف السنة دي وكل بياناتها؟'))return; BG.years.splice(yi,1); BG.curY=Math.min(BG.curY,BG.years.length-1); BG.curM=0; bgtSave(); bgtRender(); }
function bgtDelMonth(yi,mi){ if(!confirm('هتحذف الشهر ده وكل بياناته؟'))return; BG.years[yi].months.splice(mi,1); if(yi===BG.curY) BG.curM=Math.max(0,Math.min(BG.curM,BG.years[yi].months.length-1)); bgtSave(); bgtRender(); }
function bgtCloseSidebar(){
  document.getElementById('bgtSidebar').classList.remove('mob-open');
  const bd = document.getElementById('bgtSidebarBackdrop');
  if (bd) {
    bd.classList.remove('mob-open');
    setTimeout(() => { if (!bd.classList.contains('mob-open')) bd.style.display = 'none'; }, 300);
  }
  const cb = document.getElementById('bgtSidebarCloseBtn');
  if (cb) cb.style.display = 'none';
}
function bgtToggleSidebar(){
  const sb = document.getElementById('bgtSidebar');
  const isOpen = sb.classList.toggle('mob-open');
  const bd = document.getElementById('bgtSidebarBackdrop');
  const cb = document.getElementById('bgtSidebarCloseBtn');
  if (window.innerWidth <= 768) {
    if (bd) {
      if (isOpen) { bd.style.display = 'block'; requestAnimationFrame(() => bd.classList.add('mob-open')); }
      else { bd.classList.remove('mob-open'); setTimeout(() => { if (!bd.classList.contains('mob-open')) bd.style.display = 'none'; }, 300); }
    }
    if (cb) cb.style.display = isOpen ? 'flex' : 'none';
  }
}

// ══════════════════════════════════════════
// BUDGET AUTOCOMPLETE — اقتراحات ذكية بالـ fuzzy
// ══════════════════════════════════════════
// ══════════════════════════════════════════
// التصنيف الذكي للمصروفات/الدخل (محلي بالكامل — بيتعلم من بنودك القديمة)
//  ١) كلمة التصنيف نفسها في النص ("بيبسي بيت" → بيت) = أقوى إشارة
//  ٢) نفس الاسم اتسجّل قبل كده → بياخد تصنيفه الأغلب
//  ٣) كلمات الاسم vs تاريخك (fuzzy: "بنزيم" ≈ "بنزين")
//  ٤) قاموس كلمات جاهز للبداية من الصفر (للتصنيفات الأساسية)
// ══════════════════════════════════════════
const _SMART_SEED = {
  exp: {
    arabia: 'بنزين بنزيم سولار صيانه كاوتش اطار اطارات فرامل بطاريه ميكانيكي ونش سياره عربيه موتور كارته بوابه جراج موقف غسيل غسله مواصلات اوبر انديرايف توكتوك تاكسي ميكروباص ترخيص رخصه مخالفه',
    beit: 'بيت ماما بابا خضار فاكهه فراخ لحمه لحم سمك بقاله سوبر ماركت هايبر عيش لبن حليب جبنه بيض سكر ارز مكرونه طلبات كهرباء ماء مياه غاز انبوبه حفاضات مكوي منظفات',
    fawateer: 'فاتوره فواتير عموله عمولات رسوم فوري انستا انستاباي تحويل ضريبه ايجار قسط اقساط اشتراك رصيد شحن انترنت',
    personal: 'قهوه كافيه شاي فطار غداء عشا سيجاره حلاقه حلاق جيم لبس عطر ملابس لابتوب موبايل دواء علاج مطعم خروجه سينما',
    lillah: 'صدقه صدقات زكاه تبرع لله كفاله مسجد اطعام عمره حج فقير مسكين خير'
  },
  inc: {
    rateb: 'مرتب راتب حافز مكافاه بونص علاوه',
    invest: 'عائد ارباح شهاده شهادات استثمار صندوق فايده فوايد كوبون بورصه توزيعات',
    asnan: 'اسنان سنان حشو تقويم تنضيف عياده تركيب',
    noqat: 'نقاط نقطه كاش باك استرداد',
    other_inc: 'هديه عيديه بيع'
  }
};
function _sNorm(s) {
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[أإآٱ]/g, 'ا').replace(/[يىئ]/g, 'ي').replace(/[ةه]/g, 'ه').replace(/ؤ/g, 'و').toLowerCase();
}
function _sTokens(s) {
  return _sNorm(s).replace(/[0-9.,،]+/g, ' ').replace(/[^\u0621-\u064Aa-z\s]/g, ' ').split(/\s+/).filter(Boolean)
    .map(t => (t.length > 3 && t.indexOf('ال') === 0) ? t.slice(2) : t).filter(t => t.length >= 2);
}
function _sLev(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = [], cur = [];
  for (let j = 0; j <= a.length; j++) prev[j] = j;
  for (let i = 1; i <= b.length; i++) {
    cur = [i];
    for (let j = 1; j <= a.length; j++) cur[j] = b[i - 1] === a[j - 1] ? prev[j - 1] : 1 + Math.min(prev[j - 1], cur[j - 1], prev[j]);
    prev = cur;
  }
  return prev[a.length];
}
// تشابه كلمتين: 1 = نفس الكلمة، 0.8 = غلطة/اتنين إملاء، 0.7 = بداية الكلمة، 0 = مفيش
function _sSim(a, b) {
  if (a === b) return 1;
  const mn = Math.min(a.length, b.length), mx = Math.max(a.length, b.length);
  if (mn >= 4 && mx - mn <= 2) { const tol = mx >= 7 ? 2 : 1; if (_sLev(a, b) <= tol) return 0.8; }
  if (mn >= 3 && mx > mn && (a.indexOf(b) === 0 || b.indexOf(a) === 0) && mn / mx >= 0.6) return 0.7;
  return 0;
}
function _smartBuildModel(items, cats, sec) {
  const valid = new Set(cats.map(c => c.k));
  const tokenCats = new Map(), nameCats = new Map(), catN = {};
  const bump = (map, key, cat) => { let m = map.get(key); if (!m) map.set(key, m = {}); m[cat] = (m[cat] || 0) + 1; };
  items.forEach(it => {
    const nm = String(it && it.name || '').trim();
    if (!nm || !valid.has(it.cat) || /^اجمالي/.test(_sNorm(nm))) return;   // "إجمالي بيت" = صفوف مجمّعة مستوردة، مش اسم بند
    const toks = _sTokens(nm); if (!toks.length) return;
    catN[it.cat] = (catN[it.cat] || 0) + 1;
    bump(nameCats, toks.slice().sort().join(' '), it.cat);
    new Set(toks).forEach(t => bump(tokenCats, t, it.cat));
  });
  const seed = {};
  const raw = _SMART_SEED[sec] || {};
  cats.forEach(c => { if (raw[c.k]) seed[c.k] = new Set(raw[c.k].split(/\s+/).map(_sNorm)); });
  const catWords = {};
  cats.forEach(c => { catWords[c.k] = _sTokens(c.n); });
  return { cats, tokenCats, nameCats, vocab: Array.from(tokenCats.keys()), seed, catWords, catN };
}
function _smartClassify(model, text) {
  const toks = _sTokens(text);
  const scores = {}; const why = {};
  model.cats.forEach(c => { scores[c.k] = 0; });
  const add = (k, v, w) => { scores[k] += v; if (!why[k] || v > why[k].v) why[k] = { v, w }; };
  if (!toks.length) return { cat: null, conf: 0, scores, none: true, why };
  // ١) كلمة التصنيف نفسها
  toks.forEach(t => model.cats.forEach(c => (model.catWords[c.k] || []).forEach(w => { const s = _sSim(t, w); if (s >= 0.8) add(c.k, 6 * s, 'hint'); })));
  // ٢) نفس الاسم قبل كده
  const exact = model.nameCats.get(toks.slice().sort().join(' '));
  if (exact) { const tot = Object.values(exact).reduce((a, b) => a + b, 0); Object.keys(exact).forEach(k => add(k, 4 * (exact[k] / tot) * Math.min(1, 0.55 + 0.15 * tot), 'name')); }
  // ٣) كلمات الاسم vs تاريخك (fuzzy)
  toks.forEach(t => {
    const ms = [];
    model.vocab.forEach(v => { const s = _sSim(t, v); if (s >= 0.7) ms.push([v, s]); });
    ms.sort((a, b) => b[1] - a[1]); ms.slice(0, 3).forEach(([v, s]) => {
      const d = model.tokenCats.get(v), tot = Object.values(d).reduce((a, b) => a + b, 0);
      Object.keys(d).forEach(k => add(k, 2.2 * s * (d[k] / tot) * Math.min(1, tot / 2 + 0.4), 'hist'));
    });
  });
  // ٤) القاموس الجاهز
  toks.forEach(t => Object.keys(model.seed).forEach(k => { let best = 0; model.seed[k].forEach(w => { const s = _sSim(t, w); if (s > best) best = s; }); if (best >= 0.8) add(k, 3 * best, 'seed'); }));
  const arr = Object.keys(scores).map(k => [k, scores[k]]).sort((a, b) => b[1] - a[1]);
  const top = arr[0], total = arr.reduce((s, x) => s + x[1], 0);
  if (!top || top[1] < 1.2) return { cat: null, conf: 0, scores, none: true, why, alts: arr.map(x => x[0]) };
  const conf = (top[1] / total) * (1 - Math.exp(-top[1] / 2.5));
  return { cat: top[0], conf, scores, none: false, why, alts: arr.map(x => x[0]) };
}
// استخراج المبلغ من النص: "ماما 2000" / "ماما ٢٠٠٠" / "بنزين 350.5" / "ماما 2 ألف" / "ماما 2k"
function _smartParseEntry(text, amtField) {
  let t = String(text == null ? '' : text).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/٬/g, ',').trim();
  const fieldAmt = (amtField !== '' && amtField != null) ? Number(amtField) : NaN;
  if (isFinite(fieldAmt) && fieldAmt > 0) return { name: String(text || '').trim(), amt: fieldAmt, fromText: false };
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k|K|ك|الف|ألف|آلاف|الاف)?/g;
  let m, last = null; while ((m = re.exec(t))) last = m;
  if (!last) return { name: t, amt: NaN, fromText: false };
  let v = parseFloat(last[1].replace(/,/g, '')); if (last[2]) v *= 1000;
  const name = (t.slice(0, last.index) + ' ' + t.slice(last.index + last[0].length)).replace(/\s+/g, ' ').trim();
  return { name: name || t, amt: v, fromText: true };
}

// ───── طبقة التطبيق: حقل إضافة واحد ذكي (التصنيف تلقائي) ─────
const _BGT_SM = {
  exp: { name: 'bgtIName', amt: 'bgtIAmt', hint: 'bgtSmartHintExp', cats: () => BGT_CATS, cur: () => BG.curCat },
  inc: { name: 'bgtIncName', amt: 'bgtIncAmt', hint: 'bgtSmartHintInc', cats: () => BGT_INC_CATS, cur: () => BG.curInc }
};
const _bgtSmartState = { exp: { override: null, pending: false, open: false }, inc: { override: null, pending: false, open: false } };
const _bgtSmartCache = { exp: null, inc: null };
const _BGT_SMART_MIN_CONF = 0.45;   // أقل من كده → بنسألك مرة واحدة (وبنتعلّم من اختيارك)
function _bgtSmartModel(sec) {
  const cats = _BGT_SM[sec].cats(); const items = []; let h = 0;
  const mix = str => { for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; };
  BG.years.forEach(y => y.months.forEach(m => ((sec === 'exp' ? m.items : m.incomeSources) || []).forEach(it => { items.push(it); mix((it.cat || '') + '|' + (it.name || '')); })));
  cats.forEach(c => mix(c.k + c.n));
  const sig = h + ':' + items.length, c = _bgtSmartCache[sec];
  if (c && c.sig === sig) return c.model;
  const model = _smartBuildModel(items, cats, sec); _bgtSmartCache[sec] = { sig, model }; return model;
}
function _bgtSmartRead(sec) {
  const d = _BGT_SM[sec], nEl = document.getElementById(d.name), aEl = document.getElementById(d.amt);
  const af = aEl && aEl.value.trim() !== '' ? parseNum(aEl.value) : '';
  return { nEl, aEl, entry: _smartParseEntry(nEl ? nEl.value : '', af) };
}
function bgtSmartUpdate(sec) {
  const d = _BGT_SM[sec], hintEl = document.getElementById(d.hint); if (!hintEl) return;
  const st = _bgtSmartState[sec], { entry } = _bgtSmartRead(sec), cats = d.cats();
  if (!entry.name.trim()) { st.override = null; st.pending = false; st.open = false; hintEl.innerHTML = ''; hintEl.style.display = 'none'; return; }
  const filt = d.cur() !== '__all__';
  let cat = null, conf = 0, none = false, tag = '🤖 تصنيف تلقائي';
  if (st.override) { cat = st.override; tag = '📌 تصنيفك'; }
  else if (filt) { cat = d.cur(); tag = '🔎 فلتر نشط'; }
  else { const r = _smartClassify(_bgtSmartModel(sec), entry.name); cat = r.cat; conf = r.conf; none = r.none || r.conf < _BGT_SMART_MIN_CONF; }
  const c = cats.find(x => x.k === cat);
  const amtTxt = entry.fromText && isFinite(entry.amt) ? '<span class="bgt-smart-amt">' + bgtFmt(entry.amt) + ' ج</span>' : '';
  let html = '<div class="bgt-smart-row"><span class="bgt-smart-tag">' + (none && !st.override ? '🤖 مش متأكد' : tag) + '</span>';
  if (c && !(none && !st.override)) html += '<button type="button" class="bgt-smart-chip" style="background:' + c.bg + ';color:' + c.tc + ';border-color:' + (c.c || 'var(--border)') + '" onclick="bgtSmartTogglePicker(\'' + sec + '\')">' + esc(c.n) + (conf && !st.override && !filt ? ' <small>' + Math.round(conf * 100) + '%</small>' : '') + ' ▾</button>';
  else html += '<button type="button" class="bgt-smart-chip bgt-smart-ask" onclick="bgtSmartTogglePicker(\'' + sec + '\')">اختار التصنيف ▾</button>';
  html += amtTxt + '</div>';
  if (st.open || st.pending) {
    html += '<div class="bgt-smart-picker">' + (st.pending ? '<div class="bgt-smart-ask-msg">مش عارف أصنّف «' + esc(entry.name) + '» — اختار مرة واحدة وهفتكرها بعد كده</div>' : '') +
      cats.map(x => '<button type="button" class="bgt-chip' + (x.k === cat ? ' active' : '') + '" style="' + (x.k === cat ? 'background:' + x.bg + ';color:' + x.tc + ';border-color:' + (x.c || 'var(--border)') : '') + '" onclick="bgtSmartPick(\'' + sec + '\',\'' + x.k + '\')">' + esc(x.n) + '</button>').join('') + '</div>';
  }
  hintEl.innerHTML = html; hintEl.style.display = '';
  _bgtSmartPlaceDD(sec);
}
function _bgtSmartPlaceDD(sec) {
  const dd = document.getElementById(sec === 'exp' ? 'bgtACDropdown' : 'bgtIncACDropdown'), hint = document.getElementById(_BGT_SM[sec].hint);
  if (!dd || !dd.parentElement) return;
  const inp = document.getElementById(_BGT_SM[sec].name);
  // على الموبايل: القائمة تفتح فوق خانة الكتابة عشان الكيبورد ما يغطيهاش
  if (inp && window.matchMedia('(pointer: coarse)').matches) {
    const p = dd.parentElement.getBoundingClientRect(), r = inp.getBoundingClientRect();
    const room = r.top - (window.visualViewport ? window.visualViewport.offsetTop : 0) - 12;
    dd.style.top = 'auto';
    dd.style.bottom = Math.round(p.bottom - r.top + 4) + 'px';
    dd.style.maxHeight = Math.max(160, Math.min(320, Math.round(room))) + 'px';
    dd.style.overflowY = 'auto';
    return;
  }
  dd.style.bottom = 'auto';
  dd.style.maxHeight = ''; dd.style.overflowY = '';
  if (!hint || hint.style.display === 'none' || !hint.offsetHeight) { dd.style.top = 'calc(100% + 4px)'; return; }
  dd.style.top = Math.round(hint.getBoundingClientRect().bottom - dd.parentElement.getBoundingClientRect().top + 4) + 'px';
}
// الكيبورد بيفتح بعد التركيز بلحظة — نعيد ضبط مكان القائمة
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => ['exp', 'inc'].forEach(sec => {
  if (document.activeElement && document.activeElement.id === _BGT_SM[sec].name) _bgtSmartPlaceDD(sec);
}));
function bgtSmartTogglePicker(sec) { const st = _bgtSmartState[sec]; st.open = !st.open; if (!st.open) st.pending = false; bgtSmartUpdate(sec); }
function bgtSmartPick(sec, k) {
  const st = _bgtSmartState[sec]; st.override = k; st.open = false;
  if (st.pending) { st.pending = false; _bgtSmartAdd(sec); return; }
  bgtSmartUpdate(sec);
}
function _bgtSmartAdd(sec) {
  if (bgtLockGuard()) return;
  const isExp = sec === 'exp'; if (isExp ? _bgtAddBusy : _bgtAddIncBusy) return;
  const d = _BGT_SM[sec], st = _bgtSmartState[sec], { nEl, aEl, entry } = _bgtSmartRead(sec);
  const n = entry.name.trim(), a = entry.amt;
  if (!n || !a || !isFinite(a) || a <= 0) { toast('❌ اكتب الاسم والمبلغ — مثال: ماما 2000'); return; }
  let cat = st.override || (d.cur() !== '__all__' ? d.cur() : null);
  if (!cat) {
    const r = _smartClassify(_bgtSmartModel(sec), n);
    if (!r.none && r.conf >= _BGT_SMART_MIN_CONF) cat = r.cat;
    else { st.pending = true; st.open = true; bgtSmartUpdate(sec); return; }
  }
  const m = bgtCurM(); if (!m) return;
  if (isExp) _bgtAddBusy = true; else _bgtAddIncBusy = true;
  setTimeout(() => { if (isExp) _bgtAddBusy = false; else _bgtAddIncBusy = false; }, 400);
  const stamp = bgtNowStamp(), rec = { cat, name: n, amt: a, date: stamp.date, time: stamp.time, ts: stamp.ts };
  let arr; if (isExp) { if (!m.items) m.items = []; arr = m.items; } else { if (!m.incomeSources) m.incomeSources = []; arr = m.incomeSources; }
  arr.push(rec);
  nEl.value = ''; aEl.value = ''; st.override = null; st.pending = false; st.open = false; bgtSmartUpdate(sec);
  const dd = document.getElementById(isExp ? 'bgtACDropdown' : 'bgtIncACDropdown'); if (dd) dd.style.display = 'none';
  _liveHaptic(14); _livePulse(document.querySelector(isExp ? '.bgt-add-btn' : '.bgt-add-btn-green'));
  bgtSave(); bgtRenderKPIs(); if (isExp) bgtRenderItems(); else bgtRenderIncList(); bgtRenderSummary(); bgtRenderSnapshot();
  _bgtSmartSnack(sec, arr.length - 1, cat);
  try { nEl.focus(); } catch (e) {}
}
function _bgtSmartEnter(sec) { const { entry, aEl } = _bgtSmartRead(sec); if (entry.amt > 0) _bgtSmartAdd(sec); else if (aEl) aEl.focus(); }
function _bgtSmartSnack(sec, idx, catK) {
  const c = _BGT_SM[sec].cats().find(x => x.k === catK) || { n: catK };
  let el = document.getElementById('bgtSmartSnack');
  if (!el) { el = document.createElement('div'); el.id = 'bgtSmartSnack'; el.className = 'bgt-smart-snack'; document.body.appendChild(el); }
  el.innerHTML = '<span>🏷️ اتضاف في «' + esc(c.n) + '»</span><button type="button" onclick="bgtPickItemCat(\'' + sec + '\',' + idx + ')">تغيير</button>';
  el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 5000);
}
// تغيير تصنيف بند موجود (بالضغط على شارة التصنيف) — وبيتعلّم منه التصنيف الذكي تلقائياً
function bgtPickItemCat(sec, idx) {
  const m = bgtCurM(); if (!m) return; const arr = sec === 'exp' ? m.items : m.incomeSources, it = arr && arr[idx]; if (!it) return;
  const old = document.getElementById('bgtCatSheet'); if (old) old.remove();
  { const sn = document.getElementById('bgtSmartSnack'); if (sn) sn.classList.remove('show'); }
  const cats = _BGT_SM[sec].cats(), ov = document.createElement('div'); ov.id = 'bgtCatSheet'; ov.className = 'bgt-smart-sheet-ov';
  ov.innerHTML = '<div class="bgt-smart-sheet" dir="rtl"><div class="bgt-smart-sheet-t">تصنيف «' + esc(it.name) + '» — ' + bgtFmt(it.amt) + ' ج</div><div class="bgt-smart-picker">' +
    cats.map(x => '<button type="button" class="bgt-chip' + (x.k === it.cat ? ' active' : '') + '" style="' + (x.k === it.cat ? 'background:' + x.bg + ';color:' + x.tc + ';border-color:' + (x.c || 'var(--border)') : '') + '" data-k="' + x.k + '">' + esc(x.n) + '</button>').join('') + '</div></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (b) {
      if (bgtLockGuard()) { ov.remove(); return; }
      it.cat = b.dataset.k; ov.remove(); const sn = document.getElementById('bgtSmartSnack'); if (sn) sn.classList.remove('show');
      bgtSave(); bgtRenderKPIs(); bgtRenderItems(); bgtRenderIncList(); bgtRenderSummary(); bgtRenderSnapshot(); toast('✓ اتغيّر — وهفتكرها المرة الجاية');
    } else if (e.target === ov) ov.remove();
  });
}
(function _bgtSmartCss() {
  if (document.getElementById('bgtSmartCss')) return;
  const st = document.createElement('style'); st.id = 'bgtSmartCss';
  st.textContent = '.bgt-smart-hint{margin:8px 0 2px}.bgt-smart-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.bgt-smart-tag{font-size:.72rem;font-weight:700;color:var(--muted)}.bgt-smart-chip{font-family:inherit;font-size:.8rem;font-weight:800;padding:5px 12px;border-radius:999px;border:1px solid var(--border);cursor:pointer}.bgt-smart-chip small{font-weight:600;opacity:.75}.bgt-smart-ask{background:var(--bg);color:var(--text2);border-style:dashed}.bgt-smart-amt{margin-inline-start:auto;font-size:.8rem;font-weight:800;color:var(--text2)}.bgt-smart-picker{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bgt-smart-ask-msg{width:100%;font-size:.76rem;font-weight:700;color:var(--accent3,#b45309)}.bgt-smart-snack{position:fixed;left:50%;bottom:92px;transform:translate(-50%,16px);background:var(--text,#1b1f24);color:var(--surface,#fff);border-radius:999px;padding:8px 8px 8px 16px;display:flex;align-items:center;gap:12px;font-size:.82rem;font-weight:700;white-space:nowrap;max-width:94vw;z-index:99990;opacity:0;pointer-events:none;transition:opacity .18s,transform .18s;box-shadow:0 8px 24px rgba(0,0,0,.25)}.bgt-smart-snack.show{opacity:1;transform:translate(-50%,0);pointer-events:auto}.bgt-smart-snack button{font-family:inherit;font-weight:800;font-size:.78rem;border:0;border-radius:999px;padding:5px 12px;background:var(--surface,#fff);color:var(--text,#1b1f24);cursor:pointer}.bgt-smart-sheet-ov{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:99995;display:flex;align-items:flex-end;justify-content:center}.bgt-smart-sheet{background:var(--surface,#fff);color:var(--text);width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:16px 16px 26px}.bgt-smart-sheet-t{font-weight:800;font-size:.9rem;margin-bottom:6px}.bgt-item-badge[onclick]{cursor:pointer}';
  document.head.appendChild(st);
})();


function _bgtNorm(str) {
  return (str||'').trim()
    .replace(/[أإآا]/g,'ا').replace(/[يىئ]/g,'ي').replace(/[ةه]/g,'ه')
    .replace(/[\u064B-\u065F]/g,'').replace(/\s+/g,' ').toLowerCase();
}
// نسخة خاصة بتجميع "اسم البنك" في تقرير عائد الشهادات: بتشيل الأرقام وكلمات زي "شهادة/كارت/حساب"
// عشان "الأهلي" و"الأهلي 2 شهادة" ينضموا لبعض بدل ما يظهروا كصفين منفصلين (نفس فكرة تطبيع شارة البنك)
function _bgtBankGroupKey(str) {
  // ملحوظة: \b مش بيشتغل صح حوالين الحروف العربية في JS (مش معتبرها \w)، فبنحدد الحدود يدويًا بمسافة/بداية/نهاية النص
  return (' ' + _bgtNorm(str).replace(/[0-9٠-٩]+/g, ' ') + ' ')
    .replace(/ (شهاده|شهادات|كارت|بطاقه|حساب|رقم) /g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function _bgtLev(a,b) {
  if(!a.length) return b.length; if(!b.length) return a.length;
  const m=[];
  for(let i=0;i<=b.length;i++) m[i]=[i];
  for(let j=0;j<=a.length;j++) m[0][j]=j;
  for(let i=1;i<=b.length;i++) for(let j=1;j<=a.length;j++)
    m[i][j]=b[i-1]===a[j-1]?m[i-1][j-1]:1+Math.min(m[i-1][j-1],m[i][j-1],m[i-1][j]);
  return m[b.length][a.length];
}
function _bgtFuzzySame(a,b) {
  const na=_bgtNorm(a), nb=_bgtNorm(b);
  if(na===nb) return true; if(!na||!nb) return false;
  const maxL=Math.max(na.length,nb.length);
  return _bgtLev(na,nb) <= Math.max(1, Math.floor(maxL*0.25));
}

// ══════════════════════════════════════════
// تطابق الأسماء الذكي للتنبيهات (Smart name matcher) — حل موحّد لكل التجميعات
//  بيشيل الأرقام والكلمات العامة (قسط/شهادة/كارت…) ويقارن "الاسم الأساسي" بس:
//  سهولة 1 = سهولة 2 • فاليو = فاليه • ca 268 = CA 150 • الأهلي = الأهلي شهادة
// ══════════════════════════════════════════
function _dueBase(str) {
  let t = ' ' + _bgtNorm(str).replace(/[0-9\u0660-\u0669]+/g, ' ').replace(/[\-_—–·.,:;()\[\]\/\\|+#*]+/g, ' ') + ' ';
  t = t.replace(/ (قسط|اقساط|شهاده|شهادات|كارت|بطاقه|حساب|رقم|فيزا|تجديد|سنوي) /g, ' ').replace(/ (قسط|اقساط|شهاده|شهادات|كارت|بطاقه|حساب|رقم|فيزا) /g, ' ');
  t = t.replace(/ ال(?=\S{3,})/g, ' ').replace(/\s+/g, ' ').trim();   // الأهلي = أهلي
  return t || _bgtNorm(str);
}
function _dueSameName(a, b) {
  const x = _dueBase(a), y = _dueBase(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const sh = x.length <= y.length ? x : y, lg = x.length <= y.length ? y : x;
  if (sh.length >= 3 && (lg.startsWith(sh + ' ') || lg.endsWith(' ' + sh))) return true;      // "فاليو" ↔ "فاليو بنك"
  const maxL = lg.length;
  const tol = maxL <= 3 ? 0 : maxL <= 5 ? 1 : Math.max(1, Math.floor(maxL * 0.2));
  return Math.abs(x.length - y.length) <= tol && _bgtLev(x, y) <= tol;
}

let _bgtACIdx = 0;

function bgtGetSuggestions(query) {
  // جمع كل البنود من جميع الفئات والشهور (مش الفئة الحالية بس)
  const allItems = [];
  BG.years.forEach(y => y.months.forEach(m => (m.items||[]).forEach(it => { if(it.name) allItems.push(it); })));
  // تجميع fuzzy — مع تتبع الفئة الأكثر استخداماً لكل اسم
  const groups = [];
  allItems.forEach(it => {
    const name = (it.name||'').trim(); if(!name) return;
    // ساعة التسجيل (لو البند ليه وقت) — بنستخدمها في الترتيب الذكي حسب الوقت
    const _tm = /^(\d{1,2}):(\d{2})/.exec(it.time || '');
    const _hr = _tm ? (parseInt(_tm[1],10) + parseInt(_tm[2],10)/60) : null;
    // يوم الأسبوع (من تاريخ البند) — null لو مفيش تاريخ
    const _dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(it.date || '');
    const _dow = _dm ? new Date(+_dm[1], +_dm[2]-1, +_dm[3]).getDay() : null;
    const _occ = _hr !== null ? { h: _hr, dow: _dow } : null;
    const found = groups.find(g => _bgtFuzzySame(g.canonical, name));
    if(found) {
      found.total += (it.amt||0); found.count++;
      if(name.length > found.canonical.length) found.canonical = name;
      // تتبع الفئة الأكثر تكراراً
      found.catCounts[it.cat] = (found.catCounts[it.cat]||0) + 1;
      if(_occ) found.hrs.push(_occ);
    } else {
      const catCounts = {}; catCounts[it.cat] = 1;
      groups.push({ canonical:name, total:it.amt||0, count:1, catCounts, avgAmt: it.amt||0, hrs: _occ ? [_occ] : [] });
    }
  });
  // ── الترتيب الذكي حسب الوقت + يوم الأسبوع: البنود اللي عادةً بتتسجل في نفس الساعة ونفس اليوم بتطلع الأول ──
  const _nowD = new Date(), _nowH = _nowD.getHours() + _nowD.getMinutes()/60, _nowDow = _nowD.getDay();
  const _isWE = d => d === 5 || d === 6;                       // الجمعة والسبت = إجازة
  const _dayK = d => d === _nowDow ? 1 : (_isWE(d) === _isWE(_nowDow) ? 0.45 : 0.2);   // نفس اليوم > نفس نوع اليوم > باقي الأيام
  const _SIG = 1.0, _HBASE = _SIG * Math.sqrt(2*Math.PI) / 24;  // متوسط وزن الساعة لو التوزيع عشوائي على اليوم
  let _avgDayK = 0; for (let d = 0; d < 7; d++) _avgDayK += _dayK(d); _avgDayK /= 7;
  const _WD = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  groups.forEach(g => {
    let w = 0, sameDayNear = 0;
    g.hrs.forEach(o => {
      let dh = Math.abs(o.h - _nowH); dh = Math.min(dh, 24 - dh);
      const hk = Math.exp(-(dh*dh) / (2*_SIG*_SIG));
      w += hk * (o.dow === null ? _avgDayK : _dayK(o.dow));     // بدون تاريخ: وزن محايد
      if (o.dow === _nowDow && dh <= 1.5) sameDayNear++;
    });
    g.timeLift = w - g.hrs.length * _HBASE * _avgDayK;          // الزيادة عن المتوقع عشوائيًا
    g.timeHit = g.hrs.length >= 2 && g.timeLift >= 0.9;          // تكرر كفاية في الوقت/اليوم ده
    g.dayHit = g.timeHit && sameDayNear >= 2;                    // وتكرر في نفس اليوم بالذات
    g.dayName = _WD[_nowDow];
  });
  const _byTime = (a,b) => (b.timeHit - a.timeHit) || (a.timeHit && b.timeHit ? (b.timeLift - a.timeLift) : 0) || (b.count - a.count);
  // حساب المتوسط والفئة الأغلب لكل مجموعة
  groups.forEach(g => {
    g.avgAmt = g.count > 0 ? Math.round(g.total / g.count) : 0;
    let bestCat = null, bestCount = 0;
    Object.entries(g.catCounts).forEach(([cat, cnt]) => { if(cnt > bestCount) { bestCount = cnt; bestCat = cat; } });
    g.bestCat = bestCat;
  });
  // فلتر الفئة الحالية للعرض (بس نحتفظ ببيانات كل الفئات)
  const curCatGroups = groups.filter(g => g.catCounts[BG.curCat] > 0);
  const otherGroups = groups.filter(g => !g.catCounts[BG.curCat]);
  curCatGroups.sort(_byTime);
  otherGroups.sort(_byTime);
  const sorted = [...curCatGroups, ...otherGroups];
  const q = _bgtNorm(String(query||'').replace(/[0-9٠-٩.,٫٬]+/g,' ').trim());
  if(!q) return sorted.slice(0,6);
  return sorted.filter(g => {
    const n = _bgtNorm(g.canonical);
    if(n.startsWith(q)||n.includes(q)) return true;
    if(q.length >= 2) return _bgtLev(q, n.substring(0, q.length+2)) <= Math.max(1, Math.floor(q.length*0.45));
    return false;
  }).slice(0,6);
}

function bgtShowAC(input) {
  const suggestions = bgtGetSuggestions(input.value);
  const dd = document.getElementById('bgtACDropdown');
  if(!dd) return;
  if(!suggestions.length) { dd.style.display='none'; return; }
  _bgtACIdx = 0;
  dd.innerHTML = suggestions.map((s,i) => {
    const cat = BGT_CATS.find(c=>c.k===s.bestCat) || BGT_CATS.find(c=>c.k===BG.curCat) || BGT_CATS[0] || {n:'',bg:'var(--bg)',tc:'var(--text2)',c:'var(--border)'};
    const isSameCat = s.bestCat === BG.curCat;
    const catBadge = !isSameCat ? `<span class="bgt-ac-badge" style="background:${cat.bg};color:${cat.tc};border-color:${cat.c}">${cat.n}</span>` : '';
    const countLabel = (s.timeHit ? `<span class="bgt-ac-badge" style="background:#fff7e0;color:#8b6020;border-color:#e8c87a">${s.dayHit ? '📅 عادةً يوم ' + s.dayName + ' دلوقتي' : '🕐 عادةً دلوقتي'}</span>` : '') + (s.count > 1 ? `<span class="bgt-ac-badge">×${s.count} مرة</span>` : '');
    return `<div class="bgt-ac-item ${i===0?'bgt-ac-active':''}" data-name="${s.canonical.replace(/"/g,'&quot;')}"
      data-cat="${s.bestCat}" data-avg="${s.avgAmt}"
      onmousedown="event.preventDefault();bgtSelectAC(this.getAttribute('data-name'),this.getAttribute('data-cat'),this.getAttribute('data-avg'))">
      <span class="bgt-ac-name">${esc(s.canonical)}</span>
      <span class="bgt-ac-meta">${catBadge}${countLabel}</span>
    </div>`;
  }).join('');
  dd.style.display = 'block'; _bgtSmartPlaceDD('exp');
}

function bgtSelectAC(name, cat, avg) {
  { const cur = _bgtSmartRead('exp').entry; document.getElementById('bgtIName').value = name + (cur.fromText ? ' ' + cur.amt : ''); }
  // ١. التصنيف التلقائي — بدّل للفئة الأكثر استخداماً لهذا البند
  if(cat && BG.curCat !== '__all__' && cat !== BG.curCat) {
    bgtSwitchCat(cat);
    toast(`🏷️ تم التصنيف تلقائياً: ${BGT_CATS.find(c=>c.k===cat)?.n || cat}`);
  } else if(cat && BG.curCat === '__all__') { _bgtSmartState.exp.override = cat; }
  bgtSmartUpdate('exp');
  const dd = document.getElementById('bgtACDropdown');
  if(dd) dd.style.display = 'none';
  setTimeout(() => document.getElementById('bgtIAmt').focus(), 10);
}

function bgtHideAC() {
  setTimeout(() => { const dd=document.getElementById('bgtACDropdown'); if(dd) dd.style.display='none'; }, 160);
}

// ── Autocomplete للدخل (نفس منطق المصروفات) ──
let _bgtIncACIdx = 0;

function bgtGetIncSuggestions(query) {
  const catKey = BG.curInc;
  const groups = [];
  BG.years.forEach(y => y.months.forEach(m => (m.incomeSources||[]).forEach(it => {
    if(!it.name || !(catKey==='__all__' || it.cat===catKey)) return;
    const name = it.name.trim(); if(!name) return;
    const found = groups.find(g => _bgtFuzzySame(g.canonical, name));
    if(found) { found.total += (it.amt||0); found.count++; if(name.length > found.canonical.length) found.canonical = name; found.catCounts[it.cat] = (found.catCounts[it.cat]||0)+1; }
    else { const cc = {}; cc[it.cat] = 1; groups.push({ canonical:name, total:it.amt||0, count:1, catCounts:cc }); }
  })));
  groups.forEach(g => { let best = null, bc = 0; Object.entries(g.catCounts).forEach(([k,c]) => { if(c > bc) { bc = c; best = k; } }); g.bestCat = best; });
  groups.sort((a,b) => b.count - a.count);
  const q = _bgtNorm(String(query||'').replace(/[0-9٠-٩.,٫٬]+/g,' ').trim());
  if(!q) return groups.slice(0,6);
  return groups.filter(g => {
    const n = _bgtNorm(g.canonical);
    if(n.startsWith(q)||n.includes(q)) return true;
    if(q.length >= 2) return _bgtLev(q, n.substring(0, q.length+2)) <= Math.max(1, Math.floor(q.length*0.45));
    return false;
  }).slice(0,6);
}

function bgtShowIncAC(input) {
  const suggestions = bgtGetIncSuggestions(input.value);
  const dd = document.getElementById('bgtIncACDropdown');
  if(!dd) return;
  if(!suggestions.length) { dd.style.display='none'; return; }
  _bgtIncACIdx = 0;
  const cat = BGT_INC_CATS.find(c=>c.k===BG.curInc);
  dd.innerHTML = suggestions.map((s,i) => {
    const countLabel = (s.timeHit ? `<span class="bgt-ac-badge" style="background:#fff7e0;color:#8b6020;border-color:#e8c87a">${s.dayHit ? '📅 عادةً يوم ' + s.dayName + ' دلوقتي' : '🕐 عادةً دلوقتي'}</span>` : '') + (s.count > 1 ? `<span class="bgt-ac-badge">×${s.count} مرة</span>` : '');
    return `<div class="bgt-ac-item ${i===0?'bgt-ac-active':''}" data-name="${s.canonical.replace(/"/g,'&quot;')}"
      data-cat="${s.bestCat||''}"
      onmousedown="event.preventDefault();bgtSelectIncAC(this.getAttribute('data-name'),this.getAttribute('data-cat'))">
      <span class="bgt-ac-name">${esc(s.canonical)}</span>
      <span class="bgt-ac-meta">${countLabel}</span>
    </div>`;
  }).join('');
  dd.style.display = 'block'; _bgtSmartPlaceDD('inc');
}

function bgtSelectIncAC(name, cat) {
  { const cur = _bgtSmartRead('inc').entry; document.getElementById('bgtIncName').value = name + (cur.fromText ? ' ' + cur.amt : ''); }
  if(cat && BG.curInc === '__all__') _bgtSmartState.inc.override = cat;
  bgtSmartUpdate('inc');
  const dd = document.getElementById('bgtIncACDropdown');
  if(dd) dd.style.display = 'none';
  setTimeout(() => document.getElementById('bgtIncAmt').focus(), 10);
}

function bgtHideIncAC() {
  setTimeout(() => { const dd=document.getElementById('bgtIncACDropdown'); if(dd) dd.style.display='none'; }, 160);
}

function bgtIncACKeydown(e) {
  if (e.key === 'Enter' && _bgtSmartRead('inc').entry.fromText) { e.preventDefault(); _bgtSmartAdd('inc'); return; }
  const dd = document.getElementById('bgtIncACDropdown');
  if(!dd || dd.style.display==='none') {
    if(e.key==='Enter') _bgtSmartEnter('inc');
    return;
  }
  const items = dd.querySelectorAll('.bgt-ac-item');
  if(!items.length) return;
  if(e.key==='ArrowDown') {
    e.preventDefault();
    _bgtIncACIdx = Math.min(_bgtIncACIdx+1, items.length-1);
  } else if(e.key==='ArrowUp') {
    e.preventDefault();
    _bgtIncACIdx = Math.max(_bgtIncACIdx-1, 0);
  } else if(e.key==='Enter') {
    e.preventDefault();
    bgtSelectIncAC(items[_bgtIncACIdx].getAttribute('data-name'));
    return;
  } else if(e.key==='Escape') {
    dd.style.display='none'; _bgtIncACIdx=0; return;
  } else { return; }
  items.forEach((it,i) => it.classList.toggle('bgt-ac-active', i===_bgtIncACIdx));
}

function bgtACKeydown(e) {
  if (e.key === 'Enter' && _bgtSmartRead('exp').entry.fromText) { e.preventDefault(); _bgtSmartAdd('exp'); return; }
  const dd = document.getElementById('bgtACDropdown');
  if(!dd || dd.style.display==='none') {
    if(e.key==='Enter') _bgtSmartEnter('exp');
    return;
  }
  const items = dd.querySelectorAll('.bgt-ac-item');
  if(!items.length) return;
  if(e.key==='ArrowDown') {
    e.preventDefault();
    _bgtACIdx = Math.min(_bgtACIdx+1, items.length-1);
  } else if(e.key==='ArrowUp') {
    e.preventDefault();
    _bgtACIdx = Math.max(_bgtACIdx-1, 0);
  } else if(e.key==='Enter') {
    e.preventDefault();
    const sel = items[_bgtACIdx];
    bgtSelectAC(sel.getAttribute('data-name'), sel.getAttribute('data-cat'), sel.getAttribute('data-avg'));
    return;
  } else if(e.key==='Escape') {
    dd.style.display='none'; _bgtACIdx=0; return;
  } else { return; }
  items.forEach((it,i) => it.classList.toggle('bgt-ac-active', i===_bgtACIdx));
}

function bgtInit() {
  bgtLoad();
  BG.curCat = '__all__'; BG.curInc = '__all__';
  // إغلاق المودالات بالضغط برّه
  document.querySelectorAll('.bgt-overlay').forEach(o=>o.addEventListener('click',e=>{ if(e.target===o) bgtCloseModals(); }));
  // Enter للإضافة
  const bind = (id, fn) => { const el=document.getElementById(id); if(el) el.addEventListener('keydown',e=>{if(e.key==='Enter')fn();}); };
  bind('bgtIAmt', bgtAddItem);
  bind('bgtIncAmt', bgtAddInc);
  bind('bgtIncName', ()=>_bgtSmartEnter('inc'));
  bind('bgtMYearInput', bgtConfirmYear);
  bind('bgtMMonthInput', bgtConfirmMonth);
  bind('bgtMRenameMInput', bgtConfirmRenameM);
  bind('bgtMRenameYInput', bgtConfirmRenameY);
  // Autocomplete على حقل اسم المصروف
  const nameInput = document.getElementById('bgtIName');
  if(nameInput) {
    nameInput.addEventListener('input', () => { _bgtSmartState.exp.pending = false; bgtShowAC(nameInput); bgtSmartUpdate('exp'); });
    const amtInput = document.getElementById('bgtIAmt'); if (amtInput) amtInput.addEventListener('input', () => bgtSmartUpdate('exp'));
    nameInput.addEventListener('focus', () => bgtShowAC(nameInput));
    nameInput.addEventListener('blur', bgtHideAC);
    nameInput.addEventListener('keydown', bgtACKeydown);
  }
  // Autocomplete على حقل مصدر الدخل
  const incNameInput = document.getElementById('bgtIncName');
  if(incNameInput) {
    incNameInput.addEventListener('input', () => { _bgtSmartState.inc.pending = false; bgtShowIncAC(incNameInput); bgtSmartUpdate('inc'); });
    const incAmtInput = document.getElementById('bgtIncAmt'); if (incAmtInput) incAmtInput.addEventListener('input', () => bgtSmartUpdate('inc'));
    incNameInput.addEventListener('focus', () => bgtShowIncAC(incNameInput));
    incNameInput.addEventListener('blur', bgtHideIncAC);
    incNameInput.addEventListener('keydown', bgtIncACKeydown);
  }
}

// بنجبر منطقة السكرول جوه شيت "الملخص/المواعيد" تاخد ارتفاع رقمي محدد (مش معتمدة على حسابات
// الـ flexbox لوحدها)، عشان نضمن إن overflow-y:auto هيشتغل صح مهما كان سلوك المتصفح
function _fitHdrDropdownScroll(id) {
  const dd = document.getElementById(id);
  if (!dd) return;
  requestAnimationFrame(() => {
    const sticky = dd.querySelector('.hdr-dropdown-sticky');
    const scroll = dd.querySelector('.hdr-dropdown-scroll');
    const handle = dd.querySelector('.hdr-dropdown-handle');
    if (!scroll) return;
    // نفضي أي ارتفاع متحدد قبل كده علشان نقيس الارتفاع الطبيعي للصندوق (اللي بيحسب max-height) صح
    scroll.style.maxHeight = '';
    const totalH = dd.getBoundingClientRect().height;
    const stickyH = sticky ? sticky.getBoundingClientRect().height : 0;
    const handleH = handle ? handle.getBoundingClientRect().height : 0;
    // 24px هامش أمان لأي padding/margins إضافية حوالين المحتوى
    const avail = Math.max(60, totalH - stickyH - handleH - 24);
    scroll.style.maxHeight = avail + 'px';
  });
}
function toggleGlanceDropdown() {
  const dd = document.getElementById('glanceDropdown');
  if (dd.style.display === 'none') {
    openGlanceDropdown();
  } else {
    closeGlanceDropdown();
  }
}
function openGlanceDropdown() {
  closeDueDropdown();
  const dd = document.getElementById('glanceDropdown');
  const content = document.getElementById('glanceDropContent');
  // بناء المحتوى من computeMonthStats
  const d = getData();
  const s = computeMonthStats(d);
  const keys = Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const idx = keys.indexOf(currentMonth);
  let netDelta = null;
  if (idx > 0 && state[keys[idx-1]]) {
    const prev = computeMonthStats(state[keys[idx-1]], keys[idx-1]);
    netDelta = s.net - prev.net;
  }
  const deltaHtml = netDelta !== null
    ? `<div style="font-size:0.7rem;color:${netDelta>=0?'var(--accent2)':'var(--danger)'};font-weight:700;margin-top:2px">${netDelta>=0?'▲':'▼'} ${fmt(Math.abs(netDelta))} عن الشهر اللي فات</div>` : '';

  content.innerHTML = `
    <div style="font-size:0.82rem;font-weight:800;color:var(--text2);margin-bottom:10px">${monthLabel(currentMonth)}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
      <div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px">
        <div style="font-size:0.65rem;color:var(--muted);font-weight:700;margin-bottom:3px">💰 المستثمر</div>
        <div style="font-size:1.05rem;font-weight:900;color:var(--accent)">${fmt(s.certsPrincipal)} ج</div>
        <div style="font-size:0.62rem;color:var(--muted)">${d.certs.length} شهادة</div>
      </div>
      ${(()=>{const avg=calcOverallAvgSavings();const color=avg&&avg.pct>=0?'var(--accent2)':'var(--danger)';return`<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px"><div style="font-size:0.65rem;color:var(--muted);font-weight:700;margin-bottom:3px">💹 متوسط التوفير الإجمالي</div><div style="font-size:1.05rem;font-weight:900;color:${avg?color:'var(--muted)'}">${avg?(avg.pct>=0?'+':'')+avg.pct+'%':'—'}</div><div style="font-size:0.62rem;color:var(--muted)">${avg?avg.months+' شهر من التقارير':'مفيش بيانات'}</div></div>`;})()} 
      <div style="background:#fdf5e6;border:1px solid #e8c87a;border-radius:10px;padding:10px">
        <div style="font-size:0.65rem;color:var(--muted);font-weight:700;margin-bottom:3px">💳 المصروف</div>
        <div style="font-size:1.05rem;font-weight:900;color:var(--accent3)">${fmt(s.totalOut)} ج</div>
        <div style="font-size:0.62rem;color:var(--muted)">فيزا + أقساط</div>
      </div>
      <div style="background:${s.net>=0?'var(--surface)':'rgba(220,38,38,0.08)'};border:1px solid ${s.net>=0?'var(--border)':'rgba(220,38,38,0.3)'};border-radius:10px;padding:10px">
        <div style="font-size:0.65rem;color:var(--muted);font-weight:700;margin-bottom:3px">🏆 الصافي</div>
        <div style="font-size:1.05rem;font-weight:900;color:${s.net>=0?'var(--accent2)':'var(--danger)'}">${fmt(s.net)} ج</div>
        ${deltaHtml || `<div style="font-size:0.62rem;color:var(--muted)">${s.net>=0?'✅ فائض':'⚠️ عجز'}</div>`}
      </div>
    </div>
    <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;gap:8px;flex-wrap:wrap">
      <div style="flex:1;min-width:100px;text-align:center;padding:7px;background:var(--bg);border-radius:8px;font-size:0.72rem">
        <div style="color:var(--muted);margin-bottom:2px">بطاقات مكتملة</div>
        <div style="font-weight:900;color:var(--accent2)">${d.visa.filter(v=>v.paid||(parseNum(v.paidAmount)>=parseNum(v.required)&&parseNum(v.required)>0)).length} / ${d.visa.length}</div>
      </div>
      <div style="flex:1;min-width:100px;text-align:center;padding:7px;background:var(--bg);border-radius:8px;font-size:0.72rem">
        <div style="color:var(--muted);margin-bottom:2px">متبقي فيزا</div>
        <div style="font-weight:900;color:${s.visaRem>0?'var(--danger)':'var(--accent2)'}">${fmt(s.visaRem)} ج</div>
      </div>
      <div style="flex:1;min-width:100px;text-align:center;padding:7px;background:var(--bg);border-radius:8px;font-size:0.72rem">
        <div style="color:var(--muted);margin-bottom:2px">أقساط مسددة</div>
        <div style="font-weight:900;color:var(--accent2)">${d.debts.filter(dd=>dd.paid).length} / ${d.debts.length}</div>
      </div>
    </div>`;

  dd.style.display = 'block';
  document.getElementById('hdrDropdownBackdrop').classList.add('show');
  _fitHdrDropdownScroll('glanceDropdown');
  setTimeout(() => {
    document.addEventListener('click', glanceOutsideHandler);
  }, 10);
}
function closeGlanceDropdown() {
  document.getElementById('glanceDropdown').style.display = 'none';
  document.getElementById('glanceDropdown').style.transform = '';
  document.getElementById('glanceDropdown').classList.remove('dragging');
  document.getElementById('hdrDropdownBackdrop').classList.remove('show');
  document.removeEventListener('click', glanceOutsideHandler);
}
function glanceOutsideHandler(e) {
  const wrap = document.getElementById('glanceDropWrap');
  const dd = document.getElementById('glanceDropdown');
  const inWrap = wrap && wrap.contains(e.target);
  const inDd = dd && dd.contains(e.target);
  if (!inWrap && !inDd) closeGlanceDropdown();
}

// ══════════════════════════════════════════
// زر المواعيد القادمة في الهيدر
// ══════════════════════════════════════════
function toggleDueDropdown() {
  const dd = document.getElementById('dueDropdown');
  if (dd.style.display !== 'none') { closeDueDropdown(); return; }
  closeGlanceDropdown();
  renderDueDropdownContent();
  dd.style.display = 'block';
  document.getElementById('hdrDropdownBackdrop').classList.add('show');
  _fitHdrDropdownScroll('dueDropdown');
  setTimeout(() => { document.addEventListener('click', dueOutsideHandler); }, 10);
}
// أيام العمل عندنا: الأحد → الخميس (الجمعة والسبت عطلة)، مستخدمة في حساب تنبيه استحقاق الفيزا
function _isWorkDay(date) { const wd = date.getDay(); return wd !== 5 && wd !== 6; }
function _businessDaysBetween(fromMidnight, toDate) {
  let count = 0; const d = new Date(fromMidnight);
  while (d < toDate) { d.setDate(d.getDate() + 1); if (_isWorkDay(d)) count++; }
  return count;
}
// ══════════════════════════════════════════
// محرك التنبيهات الذكي
//  (1) getDebtNextDue: القسط القادم الفعلي لكل مديونية (الشهر ده لو لسه ماتسددش وإلا الشهر اللي بعده...) لحد ما المديونية تخلص
//  (2) fuzzyUrgency: درجة إلحاح 0..1 بالمنطق الضبابي (Takagi–Sugeno) من: أيام العمل المتبقية × حجم القسط نسبةً لالتزاماتك الشهرية
// ══════════════════════════════════════════
function debtAlertDays(d) { return parseInt(d && d.alertDays) || 2; }   // الافتراضي: يومين عمل قبل الاستحقاق لكل المديونيات
function _monthKeyOf(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0'); }
function _weekdayArOf(dt) { return ['أحد','إثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'][dt.getDay()]; }
function _dueMonthLbl(key) { const m = parseInt(String(key).split('-')[1]); return (remMonths()[m - 1]) || ''; }
function _debtDueLbl(nd) {
  const parts = [];
  if (nd.nextMonth) parts.push(_dueMonthLbl(nd.key));
  if (nd.partial) parts.push(remT('partial_lbl'));
  return parts.join(' · ');
}
// أول قسط لسه ماتسددش بالكامل: بيبدأ من الشهر الحالي ويكمّل للشهور اللي بعده (أي شهر اتسدد كامل بيتخطاه — حتى لو دفعت مقدّم)
function getDebtNextDue(d, today) {
  today = today || new Date();
  const day = parseInt(d.dueDay);
  if (!day || day < 1) return null;
  if (d.paid) return null;
  const hasTotal = getDebtTotal(d) > 0;
  const rem = getDebtRemaining(d);
  if (hasTotal && rem <= DEBT_EPS) return null;                       // المديونية اتسددت بالكامل → مفيش تنبيهات
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const monthly = parseNum(d.monthly);
  let created = null;
  if (d.createdAt) { const c = new Date(d.createdAt); if (!isNaN(c)) created = new Date(c.getFullYear(), c.getMonth(), c.getDate()); }
  for (let k = 0; k < 36; k++) {
    const first = new Date(todayMid.getFullYear(), todayMid.getMonth() + k, 1);
    const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const due = new Date(first.getFullYear(), first.getMonth(), Math.min(day, dim));   // يوم 31 في شهر 30 يوم → آخر يوم في الشهر
    const key = _monthKeyOf(first);
    if (isDebtMonthPaid(d, key)) continue;
    if (created && due < created) continue;                            // اتضافت بعد معاد الشهر ده → مش متأخرة
    const overdue = due < todayMid;
    const paidPart = parseNum((d.monthlyPaid || {})[key]);
    let amount = monthly > 0 ? Math.max(0, monthly - paidPart) : 0;
    if (hasTotal && amount > rem) amount = rem;                        // آخر قسط ممكن يبقى أصغر
    const daysUntil = Math.round((due - todayMid) / 86400000);
    return { key, due, overdue, daysLate: overdue ? -daysUntil : 0, daysUntil, bdays: overdue ? 0 : _businessDaysBetween(todayMid, due),
             amount, nextMonth: key !== _monthKeyOf(todayMid), partial: paidPart > 0 };
  }
  return null;
}
// إجمالي الالتزامات الشهرية (مرجع لحساب "حجم" القسط)
function _alertRef(d) {
  let s = 0;
  (d.visa || []).forEach(v => { s += parseNum(v.required); });
  (d.debts || []).forEach(x => { s += parseNum(x.monthly); });
  return s;
}
// تقسيم ضبابي مثلثي (مجموع الدرجات = 1)
function _fzPartition(x, c) {
  const n = c.length, m = new Array(n).fill(0);
  if (x <= c[0]) { m[0] = 1; return m; }
  if (x >= c[n - 1]) { m[n - 1] = 1; return m; }
  for (let i = 0; i < n - 1; i++) if (x >= c[i] && x <= c[i + 1]) { const w = (c[i + 1] - x) / (c[i + 1] - c[i]); m[i] = w; m[i + 1] = 1 - w; break; }
  return m;
}
// المدخلات: bdays (أيام عمل متبقية) • amount/ref (حجم القسط) • win (نافذة التنبيه بأيام العمل، الافتراضي 2)
// القواعد: كل ما الموعد قرب والقسط كبير → الإلحاح أعلى. القسط الكبير بيتنبّه له قبلها بيوم تقريبًا، والصغير في نطاق النافذة بس.
function fuzzyUrgency(o) {
  if (o.overdue) return { u: 1, level: 'late' };
  const T = [0, 1, 2, 3, 4, 6, 9];                 // أيام عمل
  const S = [0.05, 0.20, 0.45];                    // صغير / متوسط / كبير (نسبة القسط من الالتزامات الشهرية)
  const C = [                                      // الإلحاح الناتج لكل (حجم × أيام)
    [1, .85, .62, .35, .20, .10, .05],             // صغير
    [1, .90, .76, .52, .32, .15, .06],             // متوسط
    [1, .95, .88, .62, .44, .22, .08]              // كبير
  ];
  const win = Math.max(1, Number(o.win) || 2);
  const t = Math.max(0, Number(o.bdays) || 0) * (2 / win);       // نمطّ المحور حسب نافذة المستخدم
  const share = o.ref > 0 ? Math.max(0, Number(o.amount) || 0) / o.ref : 0;
  const mt = _fzPartition(t, T), ms = _fzPartition(share, S);
  let u = 0;
  for (let j = 0; j < S.length; j++) for (let i = 0; i < T.length; i++) u += ms[j] * mt[i] * C[j][i];
  u = Math.round(u * 1000) / 1000;
  return { u, level: u >= 0.75 ? 'hot' : u >= 0.45 ? 'warn' : u >= 0.25 ? 'watch' : 'calm', share: Math.round(share * 1000) / 1000 };
}
function _fzIsAlert(fz) { return !!fz && (fz.level === 'late' || fz.level === 'hot' || fz.level === 'warn'); }
function _isFzType(t) { return t === '💳 فيزا' || t === '📋 قسط'; }
function _applyFz(it, ref) {
  if (!_isFzType(it.type)) return;
  it.fz = it.done ? { u: 0, level: 'done' } : fuzzyUrgency({ bdays: it.businessDaysUntil, overdue: it.overdue, amount: it.amount, ref, win: it.alertDays || 3 });
}
function _bdText(n) {
  n = Number(n) || 0;
  if (n <= 0) return remT('when_today');
  if (APP_LANG === 'en') return n === 1 ? 'In 1 business day' : `In ${n} business days`;
  if (n === 1) return 'بعد يوم عمل واحد';
  if (n === 2) return 'بعد يومي عمل';
  return n <= 10 ? `بعد ${n} أيام عمل` : `بعد ${n} يوم عمل`;
}
function _dueChipText(it) {
  if (it.overdue) return remT('when_late', { d: remDays(Math.max(1, it.daysLate || 1)) });
  // الموعد لسه ماجاش بس مفيش يوم عمل قبله (جمعة/إجازة): نعرض اليوم الصح وننبه للدفع النهاردة
  if (it.daysUntil > 0 && !(it.businessDaysUntil > 0)) {
    const when = _dueWhenText(it.daysUntil, false);
    return APP_LANG === 'en' ? `${when} · holiday, pay today` : `${when} (إجازة، ادفع النهاردة)`;
  }
  return _bdText(it.businessDaysUntil);
}
function _fzTitle(it) { return it.fz && it.fz.level !== 'done' ? remT('fz_tip', { p: Math.round(it.fz.u * 100) }) : ''; }

function renderDueDropdownContent() {
  _renderDueDropdownList();
  const n = _stmtPending().length;
  if (n) document.getElementById('dueDropContent').insertAdjacentHTML('afterbegin', `<button type="button" class="ur-btn pay" style="width:100%;margin-bottom:8px" onclick="event.stopPropagation();closeDueDropdown();openStmtModal()">📩 اكتب مديونية ${n} كارت</button>`);
}
function _renderDueDropdownList() {
  const d = getData();
  const today = new Date();
  const todayDay = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth()+1, 0).getDate();
  const todayMidnight0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const items = [];
  d.visa.forEach((v, vIdx) => {
    const day = parseInt(v.dueDay); if (!day) return;
    const req = parseNum(v.required);
    const paid = parseNum(v.paidAmount);
    const rem = _r2(req - paid);
    const done = v.paid || (rem <= 0 && req > 0);
    if (req === 0 && paid === 0) return; // بطاقة فارغة — لا تُدرج
    // نحسب تاريخ الاستحقاق الفعلي (الشهر ده أو الجاي لو اليوم فات) عشان نحسب أيام العمل الحقيقية (أحد-خميس، من غير جمعة وسبت)
    let dueMonth = today.getMonth(), dueYear = today.getFullYear();
    if (day < todayDay) { dueMonth += 1; if (dueMonth > 11) { dueMonth = 0; dueYear += 1; } }
    const dueDateObj = _visaNextDueMode(v) ? _visaDueNextDate(day, today, v) : new Date(dueYear, dueMonth, day);
    const businessDaysUntil = _businessDaysBetween(todayMidnight0, dueDateObj);
    items.push({ name: v.name || 'بطاقة', groupKey: v.name || 'بطاقة', type: '💳 فيزا', day, amount: rem, done, isIncome: false, visaIdx: vIdx, businessDaysUntil, alertDays: parseInt(v.alertDays) || 3, nextMode: _visaNextDueMode(v) });
  });
  d.visa.forEach((v, vIdx) => {
    if (parseNum(v.renewFee) <= 0) return;
    const ren = _visaNextRenewal(v);
    if (!ren) return;
    items.push({ name: (v.name || 'بطاقة') + ' — تجديد سنوي', groupKey: 'visa-renew-' + vIdx, type: '🔄 تجديد الفيزا', day: ren.target.getDate(), amount: parseNum(v.renewFee), done: false, isIncome: false, visaIdx: vIdx, isYearly: true, yearlyDaysUntil: ren.daysUntil, yearlyWeekday: ren.weekday });
  });
  items.push(..._visaCarry(today));
  const curKeyForCertsDrop = getCurrentMonthKey();
  d.certs.forEach((c, cIdx) => {
    const day0 = parseInt(c.dayOfMonth); if (!day0) return;
    const day = certPayDay(day0);
    const monthly = c.type === 'decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
    const received = !!(c.receivedMonths && c.receivedMonths[curKeyForCertsDrop]);
    // مفتاح التجميع = اسم البنك بس عشان شهادات نفس البنك تتجمع مع بعض
    items.push({ name: `${c.bank} ${c.num||''}`.trim(), groupKey: (c.bank||'شهادة').trim(), type: '🏦 عائد شهادة', day, amount: monthly, done: received, isIncome: true, certIdx: cIdx });
  });
  d.debts.forEach((dd2, dIdx) => {
    // القسط القادم الفعلي (الشهر ده أو اللي بعده...) — مش حالة الشهر الحالي بس
    const nd = getDebtNextDue(dd2, today); if (!nd) return;
    items.push({ name: dd2.name || 'قسط', groupKey: dd2.name || 'قسط', type: '📋 قسط', day: nd.due.getDate(), amount: nd.amount, done: false, isIncome: false, debtIdx: dIdx,
      businessDaysUntil: nd.bdays, alertDays: debtAlertDays(dd2), exact: true, dueKey: nd.key, daysUntil: nd.daysUntil, overdue: nd.overdue, daysLate: nd.daysLate,
      weekdayLbl: _weekdayArOf(nd.due), dueLbl: _debtDueLbl(nd) });
  });
  // دمج التنبيهات الخاصة جوه نفس القايمة (بلون مميز) بدل ما تكون منفصلة في الآخر
  const todayKeyForDrop = _todayKey();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const arMonths = remMonths();
  (customReminders||[]).forEach(r => {
    try {
      if (!r) return;
      if (r.type === 'daily') {
        const st = _dailyReminderStatus(r);
        const totalDays = st.totalDays;
        // نحسب المدى الكامل للتذكير (من يوم الإنشاء لحد آخر يوم) عشان نعرضه كنطاق تاريخ
        let rangeText = '';
        if (r.createdKey) {
          const startD = new Date(r.createdKey + 'T00:00:00');
          if (!isNaN(startD)) {
            const endD = new Date(startD); endD.setDate(endD.getDate() + totalDays - 1);
            const sameMonth = startD.getMonth() === endD.getMonth();
            const sM = arMonths[startD.getMonth()], eM = arMonths[endD.getMonth()];
            rangeText = sameMonth ? `${startD.getDate()} - ${endD.getDate()} ${eM}` : `${startD.getDate()} ${sM} - ${endD.getDate()} ${eM}`;
          }
        }
        const progressText = st.finished ? '' : (st.overdue ? ' · ' + remT('due_missed_day') : ' · ' + remT('due_day_of', { current: st.doneCount+1, total: totalDays }));
        items.push({ name: r.text, groupKey: 'reminder-'+r.id, type: remT('due_type') + (rangeText ? ` · ${rangeText}` : '') + progressText, day: todayDay, amount: null, done: st.finished || st.doneToday, isIncome: false, custom: true, customId: r.id, daysUntilOverride: st.finished ? 999 : 0, overdueOverride: st.overdue });
      } else if (r.type === 'recurring') {
        const st = _recurringReminderStatus(r);
        const progressText = st.overdue ? ' · ' + remT('due_missed') : ' · ' + remEvery(st.interval);
        const _dd = new Date(st.nextDueKey + 'T00:00:00');   // تاريخ الاستحقاق الفعلي (مش تاريخ النهاردة)
        items.push({ name: r.text, groupKey: 'reminder-'+r.id, type: remT('due_type') + progressText, day: _dd.getDate(), weekdayLbl: _remShortWd(_dd), amount: null, done: false, isIncome: false, custom: true, customId: r.id, daysUntilOverride: st.daysLeft, overdueOverride: st.overdue });
      } else if (r.type === 'monthly') {
        const st = _monthlyReminderStatus(r);
        const progressText = st.overdue ? ' · ' + remT('due_missed') : ' · ' + remEveryMonths(st.every);
        const _md = new Date(st.nextDueKey + 'T00:00:00');
        items.push({ name: r.text, groupKey: 'reminder-'+r.id, type: remT('due_type') + progressText, day: _md.getDate(), weekdayLbl: _remShortWd(_md), amount: null, done: false, isIncome: false, custom: true, customId: r.id, daysUntilOverride: st.daysLeft, overdueOverride: st.overdue });
      } else if (r.type === 'weekly') {
        const st = _weeklyReminderStatus(r);
        const progressText = ' · ' + remT('due_every_weekday', { weekday: remWeekday(st.weekday) });
        const _wd = new Date(todayMidnight); _wd.setDate(_wd.getDate() + st.daysLeft);   // موعد الأسبوع الجاي الفعلي
        items.push({ name: r.text, groupKey: 'reminder-'+r.id, type: remT('due_type') + progressText, day: _wd.getDate(), weekdayLbl: _remShortWd(_wd), amount: null, done: st.doneToday, isIncome: false, custom: true, customId: r.id, daysUntilOverride: st.daysLeft, overdueOverride: false });
      } else {
        const dateVal = r.date;
        let day = todayDay, diffDays = 999, wdLbl;
        if (dateVal) {
          const dObj = new Date(dateVal + 'T00:00:00');
          if (!isNaN(dObj)) { day = dObj.getDate(); wdLbl = _remShortWd(dObj); diffDays = Math.round((dObj - todayMidnight) / 86400000); }
        }
        items.push({ name: r.text, groupKey: 'reminder-'+r.id, type: remT('due_type'), day, weekdayLbl: wdLbl, amount: null, done: !!r.done, isIncome: false, custom: true, customId: r.id, daysUntilOverride: diffDays, overdueOverride: !r.done && diffDays < 0 });
      }
    } catch(e) {}
  });
  const el = document.getElementById('dueDropContent');
  if (!items.length) {
    el.innerHTML = '<div style="text-align:center;padding:18px;color:var(--muted);font-size:0.82rem">لا توجد مواعيد محددة — أضف يوم الاستحقاق للبطاقات والأقساط.</div>';
  } else {
    const _ref = _alertRef(d);
    items.forEach(it => {
      if (it.exact) { _applyFz(it, _ref); return; }          // الأقساط: التواريخ محسوبة بدقة من getDebtNextDue
      let du = it.day - todayDay; let overdue = !it.done && it.day < todayDay; if (du < 0) du += daysInMonth;
      // كارت "السداد في الشهر القادم": المعاد أقرب تاريخ قادم ليوم السداد → مبيتحسبش متأخر (زي صفحة الفيزا ونافذة المواعيد)
      if (it.nextMode) { overdue = false; du = Math.round((_visaDueNextDate(it.day, today, (d.visa || [])[it.visaIdx]) - todayMidnight0) / 86400000); }
      it.daysUntil = it.custom ? it.daysUntilOverride : (it.isYearly ? it.yearlyDaysUntil : du);
      it.overdue = it.custom ? it.overdueOverride : (it.isYearly ? false : overdue);
      if (it.type === '💳 فيزا' && it.overdue) it.daysLate = todayDay - it.day;
      _applyFz(it, _ref);
    });
    // بيبني تفاصيل البنود اللي اتجمعت مع بعض (زي "فاليو (3)") — كل بند لوحده + زرار صغير لإجراء فردي
    const _dueGroupDetailRows = (it) => {
      // kind/idx → لو اتضغط على الصف نفسه يروح للكارت (الأزرار جواه بتستخدم stopPropagation فمفيش تعارض)
      const row = (icon, name, val, valColor, btn, kind, idx) => `<div class="due-sub-row"${kind ? ` onclick="dueJumpTo('${kind}', ${idx})" style="cursor:pointer"` : ''}><span class="dsr-name">${icon} ${esc(name)}</span><span class="dsr-val" style="color:${valColor}">${val}</span>${btn || ''}</div>`;
      if (it.type === '🏦 عائد شهادة' && it.certIdxs && it.certIdxs.length > 1) {
        return it.certIdxs.map(ci => {
          const c = d.certs[ci]; if (!c) return '';
          const monthly = c.type === 'decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
          const received = !!(c.receivedMonths && c.receivedMonths[curKeyForCertsDrop]);
          return row('🏦', ((c.bank||'')+' '+(c.num||'')).trim() || 'شهادة', received ? '✓ استلمت' : '+' + fmt(monthly), received ? 'var(--muted)' : 'var(--accent2)',
            received ? '' : `<button class="ur-mini recv" onclick="event.stopPropagation();toggleCertReceived([${ci}])">✓</button>`, 'cert', ci);
        }).join('');
      }
      if (it.type === '📋 قسط' && it.debtIdxs && it.debtIdxs.length > 1) {
        return it.debtIdxs.map(di => {
          const dd2 = d.debts[di]; if (!dd2) return '';
          const _nd = getDebtNextDue(dd2, today);
          return row('📋', dd2.name || 'قسط', _nd ? fmt(_nd.amount) : '✓ مسدد', _nd ? 'var(--text)' : 'var(--muted)',
            _nd ? `<button class="ur-mini pay" onclick="event.stopPropagation();closeDueDropdown();openDebtModal(${di})">سداد</button>` : '', 'debt', di);
        }).join('');
      }
      if (it.type === '🔄 تجديد الفيزا' && it.visaIdxs && it.visaIdxs.length > 1) {
        return it.visaIdxs.map(vi => {
          const v = d.visa[vi]; if (!v) return '';
          return row('🔄', v.name || 'بطاقة', fmt(parseNum(v.renewFee)), 'var(--text)', '', 'visa', vi);
        }).join('');
      }
      if (it.type === '💳 فيزا' && it.visaIdxs && it.visaIdxs.length > 1) {
        return it.visaIdxs.map(vi => {
          const v = d.visa[vi]; if (!v) return '';
          const rem = _r2(parseNum(v.required) - parseNum(v.paidAmount));
          return row('💳', v.name || 'بطاقة', fmt(rem), 'var(--text)',
            rem > 0 ? `<button class="ur-mini pay" onclick="event.stopPropagation();payVisaFull([${vi}])">سداد</button>` : '', 'visa', vi);
        }).join('');
      }
      return '';
    };
    // ── تجميع ذكي لكل البنود (العاجل والعادي) الأول، وبعدين نفصل العاجل فوق — عشان "سداد الكل / استلمت الكل" تشتغل في الاتنين ──
    const allGroups = _groupDueItems(items);
    allGroups.forEach(g => _applyFz(g, _ref));   // الإلحاح بيتحسب على إجمالي المجموعة
    const _isUrgent = it => !it.done && !it.isYearly && (it.overdue || (_isFzType(it.type) ? _fzIsAlert(it.fz) : it.daysUntil === 0));
    const urgentItems = allGroups.filter(_isUrgent).sort((a, b) => (Number(b.overdue) - Number(a.overdue)) || ((b.fz ? b.fz.u : 0.8) - (a.fz ? a.fz.u : 0.8)) || (a.daysUntil - b.daysUntil));
    const groupedItems = allGroups.filter(it => !_isUrgent(it));
    const urgentHtml = urgentItems.length ? `<div class="due-urg-box">
      <div class="due-urg-title">${remT('urg_title', { n: urgentItems.length })}</div>
      ${urgentItems.map((it, uIdx) => {
        const kind = it.custom ? 'custom' : it.visaIdxs && it.visaIdxs.length ? 'visa' : it.debtIdxs && it.debtIdxs.length ? 'debt' : it.certIdxs && it.certIdxs.length ? 'cert' : '';
        const idx = it.custom ? it.customId : (kind === 'visa' ? it.visaIdxs[0] : kind === 'debt' ? it.debtIdxs[0] : kind === 'cert' ? it.certIdxs[0] : '');
        const hot = it.overdue || (it.fz ? it.fz.level === 'hot' : it.daysUntil <= 0);
        const multi = it.count > 1 && !it.custom;
        const sub = it.custom ? it.type : `${it.type}${it.dueLbl ? ' · ' + it.dueLbl : ''} · ${remT('day_lbl', { d: it.day })}${it.amount ? ' · ' + remT('left_lbl', { a: fmt(it.amount) }) : ''}`;
        const detailId = `urgDetail_${uIdx}`;
        const meter = (it.fz && it.fz.level !== 'done') ? `<div class="ur-meter" title="${_fzTitle(it)}"><i style="width:${Math.max(6, Math.round(it.fz.u * 100))}%"></i></div>` : '';
        const clickAttr = multi ? `onclick="toggleDueGroupDetail('${detailId}')"` : (kind ? `onclick="dueJumpTo('${kind}', ${kind === 'custom' ? `'${idx}'` : idx})"` : '');
        return `<div class="due-urg-group ${hot ? 'hot' : 'warn'}${multi ? ' is-stack' : ''}">
        <div class="due-urg-row ${hot ? 'hot' : 'warn'}" ${clickAttr}>
          <div class="ur-main">
            <div class="ur-name" data-no-i18n>${esc(multi ? it.groupKey : it.name)}${multi ? ` <span class="ur-count">×${it.count}</span> <span id="chev_${detailId}" class="ur-chev">▾</span>` : ''}</div>
            <div class="ur-sub">${sub}</div>
            ${meter}
          </div>
          <div class="ur-side"><span class="ur-when" title="${_fzTitle(it)}">${_isFzType(it.type) ? _dueChipText(it) : _dueWhenText(it.daysUntil, it.overdue)}</span>${_dueActionBtn(it, 'ur')}</div>
        </div>
        ${multi ? `<div class="due-group-detail ur-detail" id="${detailId}" style="display:none">${_dueGroupDetailRows(it)}</div>` : ''}
        </div>`;
      }).join('')}
      <div class="due-urg-hint">${remT('urg_hint')}</div>
    </div>` : '';
    groupedItems.sort((a,b) => { if(a.done!==b.done) return a.done?1:-1; if(a.overdue!==b.overdue) return a.overdue?-1:1; return a.daysUntil-b.daysUntil; });
    el.innerHTML = urgentHtml + (urgentItems.length && groupedItems.length ? `<div class="due-sec-title">${remT('upcoming_title')}</div>` : '') + groupedItems.map((it, gIdx) => {
      let urgBg,urgColor,whenText,whenBg,whenColor;
      if (it.custom) {
        // لون مميز (بنفسجي) للتنبيهات الخاصة عادةً — بس يتحول لأحمر لو فاتك يوم بدون ما تعمل "تم"
        if (it.done) { urgBg='#f1e9fd'; urgColor='#6b21a8'; whenText='تم ✓'; whenBg='#f1e9fd'; whenColor='#6b21a8'; }
        else if (it.overdue) { urgBg='#fdf0ec'; urgColor='#922b18'; whenText='⚠️ فاتك يوم!'; whenBg='#fdf0ec'; whenColor='#922b18'; }
        else if (it.daysUntil===0) { urgBg='#f1e9fd'; urgColor='#6b21a8'; whenText='📌 النهاردة'; whenBg='#f1e9fd'; whenColor='#6b21a8'; }
        else { urgBg='#f1e9fd'; urgColor='#6b21a8'; whenText=`بعد ${it.daysUntil} يوم`; whenBg='#f1e9fd'; whenColor='#6b21a8'; }
      }
      else if(it.done){urgBg='var(--surface)';urgColor='var(--accent2)';whenText='تم ✓';whenBg='var(--surface)';whenColor='var(--accent2)';}
      else if(it.overdue){urgBg='#fdf0ec';urgColor='#922b18';whenText='⚠️ متأخر!';whenBg='#fdf0ec';whenColor='#922b18';}
      else if(_isFzType(it.type) && it.fz && it.fz.level !== 'calm'){
        const lv = it.fz.level;
        if (lv === 'hot' || lv === 'warn') { urgBg='#fdf0ec';urgColor='#922b18';whenBg='#fdf0ec';whenColor='#922b18'; whenText=_dueChipText(it); }
        else { urgBg='#fdf5e6';urgColor='#8b6020';whenBg='#fdf5e6';whenColor='#8b6020'; whenText=_bdText(it.businessDaysUntil); }
      }
      else if(it.daysUntil===0){urgBg='#fdf0ec';urgColor='#922b18';whenText='النهاردة!';whenBg='#fdf0ec';whenColor='#922b18';}
      else if(it.daysUntil<=3){urgBg='#fdf0ec';urgColor='#922b18';whenText=`بعد ${it.daysUntil} يوم`;whenBg='#fdf0ec';whenColor='#922b18';}
      else if(it.daysUntil<=7){urgBg='#fdf5e6';urgColor='#8b6020';whenText=`بعد ${it.daysUntil} أيام`;whenBg='#fdf5e6';whenColor='#8b6020';}
      else{urgBg='var(--surface)';urgColor='var(--accent2)';whenText=`بعد ${it.daysUntil} يوم`;whenBg='#f2f2f2';whenColor='var(--muted)';}
      const amtColor = it.done?'var(--muted)':(it.isIncome?'var(--accent2)':'var(--text)');
      const canPay = it.type === '📋 قسط' && !it.done && it.debtIdxs && it.debtIdxs.length > 0;
      const canVisaPay = it.type === '💳 فيزا' && !it.done && it.visaIdxs && it.visaIdxs.length > 0;
      const canCertToggle = it.type === '🏦 عائد شهادة' && it.certIdxs && it.certIdxs.length > 0;
      const actionBtn = _dueActionBtn(it, 'row');
      const hasDetail = it.count > 1 && !it.custom && (
        (it.certIdxs && it.certIdxs.length > 1) ||
        (it.debtIdxs && it.debtIdxs.length > 1) ||
        (it.visaIdxs && it.visaIdxs.length > 1)
      );
      const detailId = `dueDetail_${gIdx}`;
      const _jk = it.custom ? 'custom' : (it.visaIdxs && it.visaIdxs.length ? 'visa' : it.debtIdxs && it.debtIdxs.length ? 'debt' : it.certIdxs && it.certIdxs.length ? 'cert' : '');
      const _ji = it.custom ? `'${it.customId}'` : (_jk === 'visa' ? it.visaIdxs[0] : _jk === 'debt' ? it.debtIdxs[0] : _jk === 'cert' ? it.certIdxs[0] : '');
      const chevHtml = hasDetail ? ` <span id="chev_${detailId}" style="font-size:0.68rem;color:var(--muted)">▾</span>` : '';
      const detailHtml = hasDetail ? `<div class="due-group-detail" id="${detailId}" style="display:none;padding:0 4px 4px 4px">${_dueGroupDetailRows(it)}</div>` : '';
      return `<div class="due-group-wrap">
      <div class="due-row" ${hasDetail ? `onclick="toggleDueGroupDetail('${detailId}')" style="cursor:pointer"` : (_jk ? `onclick="dueJumpTo('${_jk}', ${_ji})" style="cursor:pointer"` : '')}>
        <div class="due-day-badge" style="background:${urgBg};color:${urgColor}"><span class="dd-num">${it.day}</span><span class="dd-lbl">${it.yearlyWeekday || it.weekdayLbl || dueWeekdayAr(it.day)}</span></div>
        <div class="due-info"><div class="di-name">${esc(it.displayName)}</div><div class="di-type">${it.type}${it.dueLbl ? ' · ' + it.dueLbl : ''}${chevHtml}</div></div>
        <div class="due-amount" style="color:${amtColor}">${it.custom ? '' : (it.isIncome?'+':'')+fmt(it.amount)}${(it.type === '💳 فيزا' && !it.done && !it.custom) ? '<small style="display:block;font-size:.6rem;font-weight:700;color:var(--danger);line-height:1.2">متبقي</small>' : ''}</div>
        <div class="due-when" style="display:flex;flex-direction:column;align-items:center;gap:4px"><span title="${_fzTitle(it)}" style="background:${whenBg};color:${whenColor};padding:2px 8px;border-radius:6px">${whenText}</span>${actionBtn}</div>
      </div>
      ${detailHtml}
      </div>`;
    }).join('');
    const _noDue = (d.debts || []).filter(x => !parseInt(x.dueDay) && parseNum(x.monthly) > 0 && !x.paid && !(getDebtTotal(x) > 0 && getDebtRemaining(x) <= DEBT_EPS)).length;
    if (_noDue) el.insertAdjacentHTML('beforeend', `<div style="margin:8px 4px 2px;padding:7px 10px;border-radius:9px;background:#fdf5e6;color:#8b6020;font-size:0.72rem;font-weight:700">${remT('no_due_day', { n: _noDue })}</div>`);
  }
}
// ── وقت الاستحقاق بصياغة مفهومة (بكرة / بعد يومين / بعد N أيام) ──
function _dueWhenText(du, overdue, isVisa, late) {
  if (overdue) return late > 0 ? remT('when_late', { d: remDays(late) }) : remT('when_overdue');
  if (du <= 0) return remT('when_today');
  if (isVisa) return _bdText(du);
  if (du === 1) return remT('when_tomorrow');
  if (du === 2) return remT('when_in2');
  return remT('when_inN', { n: du });
}
// ── الانتقال لبند معيّن من قايمة المواعيد (فيزا بالتحديد: يفتح الكارت ويعمله وميض) ──
function _gotoTabByName(name) {
  const t = document.querySelector('.tab[onclick*="\'' + name + '\'"]');
  if (t) showPage(name, t);
}
function dueJumpTo(kind, idx) {
  closeDueDropdown();
  const _cfg = {
    visa:   { tab: 'visa',      elId: 'visa-card-' + idx,      openSet: (typeof visaOpenSet !== 'undefined') ? visaOpenSet : null, render: () => renderVisa(),
              unfilter: () => { visaFilterActive = false; visaTypeFilter = 'all'; const q = document.getElementById('visaSearch'); if (q) q.value = ''; } },
    debt:   { tab: 'debts',     elId: 'debt-card-' + idx,      openSet: (typeof debtOpenSet !== 'undefined') ? debtOpenSet : null, render: () => renderDebts(),
              unfilter: () => { const q = document.getElementById('debtsSearch'); if (q) q.value = ''; } },
    cert:   { tab: 'certs',     elId: 'cert-card-' + idx,      openSet: (typeof certOpenSet !== 'undefined') ? certOpenSet : null, render: () => renderCerts(),
              unfilter: () => { if (typeof certFilter !== 'undefined') certFilter = 'all'; const q = document.getElementById('certsSearch'); if (q) q.value = ''; } },
    custom: { tab: 'reminders', elId: 'rem-card-' + idx,       openSet: null, render: () => { const el = document.getElementById('pgRemindersList'); if (el) el.innerHTML = _renderCustomRemindersList(); },
              unfilter: () => {} }
  };
  const c = _cfg[kind]; if (!c) return;
  _gotoTabByName(c.tab);
  setTimeout(() => {
    if (c.openSet) c.openSet.add(idx);
    c.render();
    let el = document.getElementById(c.elId);
    if (!el) { // الكارت مخفي بسبب فلتر أو بحث — نفكّه ونعيد الرسم
      c.unfilter(); c.render();
      el = document.getElementById(c.elId);
    }
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.remove('flash-hl'); void el.offsetWidth; el.classList.add('flash-hl');
    }
  }, 120);
}
function toggleDueGroupDetail(id) {
  const detailEl = document.getElementById(id);
  if (!detailEl) return;
  const chevEl = document.getElementById('chev_' + id);
  const isOpen = detailEl.style.display !== 'none';
  detailEl.style.display = isOpen ? 'none' : 'block';
  if (chevEl) chevEl.textContent = isOpen ? '▾' : '▴';
}
function closeDueDropdown() {
  document.getElementById('dueDropdown').style.display = 'none';
  document.getElementById('dueDropdown').style.transform = '';
  document.getElementById('dueDropdown').classList.remove('dragging');
  document.getElementById('hdrDropdownBackdrop').classList.remove('show');
  document.removeEventListener('click', dueOutsideHandler);
}
function dueOutsideHandler(e) {
  const wrap = document.getElementById('dueDropWrap');
  const dd = document.getElementById('dueDropdown');
  const inWrap = wrap && wrap.contains(e.target);
  const inDd = dd && dd.contains(e.target);
  if (!inWrap && !inDd) closeDueDropdown();
}

// ── إشعار محلي (Local Notification) لمواعيد سداد الفيزا اللي داخلة في نطاق الـ 3 أيام عمل ──
// ملحوظة مهمة: ده إشعار محلي بيتفعّل وقت ما التطبيق مفتوح (أو شغال في الخلفية جوه نفس تبويب المتصفح)،
// مش Push حقيقي بيوصل والتطبيق مقفول تمامًا — ده محتاج سيرفر خلفي (زي Firebase Cloud Messaging)
// يبعت الإشعار حتى لو التطبيق مقفول، وده مش متاح هنا لأن التطبيق كله Static (front-end بس بلا Backend).
function _requestNotifPermissionOnce() {
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default' && !localStorage.getItem('_notifAsked')) {
      localStorage.setItem('_notifAsked', '1');
      setTimeout(() => { try { Notification.requestPermission(); } catch(e) {} }, 3000);
    }
  } catch(e) {}
}
function _maybeLocalNotifyVisaDue(urgentList) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const due = urgentList.filter(u => u.isVisa);   // فيزا + أقساط (متأخر أو في نطاق الإلحاح)
    if (!due.length) return;
    const todayKeyN = _todayKey();
    const sentKey = '_visaNotifSent_' + todayKeyN;
    let sentSet;
    try { sentSet = JSON.parse(localStorage.getItem(sentKey) || '[]'); } catch(e) { sentSet = []; }
    due.forEach(u => {
      if (sentSet.includes(u.name)) return;
      const body = u.overdue ? `"${u.name}" متأخر ${u.late > 0 ? u.late + ' يوم' : ''} — سدّده في أقرب وقت`
        : u.du <= 0 ? `معاد سداد "${u.name}" النهاردة` : `باقي ${u.du} يوم عمل على معاد سداد "${u.name}"`;
      try {
        new Notification('💳 تذكير سداد — Vault', { body, icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar' });
      } catch(e) {}
      sentSet.push(u.name);
    });
    localStorage.setItem(sentKey, JSON.stringify(sentSet));
  } catch(e) {}
}
// ── notification badge للمواعيد القادمة ──
function updateDueNotifBadge() {
  const badge = document.getElementById('dueNotifBadge');
  if (!badge) return;
  _requestNotifPermissionOnce();
  const d = getData();
  const today = new Date();
  const todayDay = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth()+1, 0).getDate();
  const todayMidnight0b = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let urgentCount = 0;
  const urgentList = [];
  const items = [];
const _refB = _alertRef(d);
  d.visa.forEach(v => {
    const day = parseInt(v.dueDay); if (!day) return;
    const req = parseNum(v.required), paid = parseNum(v.paidAmount);
    const done = v.paid || (req > 0 && paid >= req);
    if (!done && req > 0) {
      const _nm = _visaNextDueMode(v);
      const overdue = !_nm && day < todayDay;
      const bdays = overdue ? 0 : _businessDaysBetween(todayMidnight0b, _nm ? _visaDueNextDate(day, today, v) : new Date(today.getFullYear(), today.getMonth(), day));
      items.push({ day, done, type: 'visa', name: v.name || 'بطاقة', businessDaysUntil: bdays, alertDays: parseInt(v.alertDays) || 3, overdue, daysLate: overdue ? todayDay - day : 0, amount: _r2(req - paid) });
    }
  });
  _visaCarry(today).forEach(c => items.push({ ...c, type: 'visa' }));
  d.debts.forEach(dd => {
    // القسط القادم الفعلي (الشهر ده لو لسه ماتسددش، وإلا الشهر اللي بعده...) ويفضل ينبّه لحد ما المديونية تخلص
    const nd = getDebtNextDue(dd, today); if (!nd) return;
    items.push({ day: nd.due.getDate(), done: false, type: 'debt', name: dd.name || 'قسط', businessDaysUntil: nd.bdays, alertDays: debtAlertDays(dd), overdue: nd.overdue, daysLate: nd.daysLate, amount: nd.amount });
  });

  d.certs.forEach(c => {
    const day0 = parseInt(c.dayOfMonth); if (!day0) return;
    const day = certPayDay(day0);
    const curKey4 = getCurrentMonthKey();
    const received = !!(c.receivedMonths && c.receivedMonths[curKey4]);
    items.push({ day, done: received, type: 'cert', name: ((c.bank||'') + ' ' + (c.num||'')).trim() || 'شهادة' });
  });
items.forEach(it => {
    let du = it.day - todayDay;
    if (du < 0) du += daysInMonth;
    if (it.type === 'visa' || it.type === 'debt') {
      // فيزا وأقساط: الإلحاح بالمنطق الضبابي (أيام العمل المتبقية × حجم القسط) — ويفضل كده لحد ما تتسدد فعلاً
      it.fz = fuzzyUrgency({ bdays: it.businessDaysUntil, overdue: it.overdue, amount: it.amount, ref: _refB, win: it.alertDays || 3 });
      if (!it.done && _fzIsAlert(it.fz)) { urgentCount++; urgentList.push({ name: it.name, kind: it.type, du: it.businessDaysUntil, overdue: it.overdue, isVisa: true, late: it.daysLate || 0, u: it.fz.u }); }
      return;
    }
    // الشهادات: زي ما كانت — عاجلة يوم الاستحقاق نفسه بس أو لو فات
    if (!it.done && (du === 0 || it.day < todayDay)) { urgentCount++; urgentList.push({ name: it.name, kind: 'cert', du, overdue: it.day < todayDay, isVisa: false, late: 0, u: it.day < todayDay ? 1 : 0.8 }); }
  });
  // تنبيهات المستخدم المخصّصة
  const todayKeyForBadge = _todayKey();
  (customReminders||[]).forEach(r => {
    try {
      if (!r) return;
      if (r.type === 'daily') {
        if (r.active !== false && !(r.doneDates && r.doneDates[todayKeyForBadge])) { urgentCount++; urgentList.push({ name: r.text, du: 0, overdue: false }); }
      } else if (r.type === 'recurring') {
        const st = _recurringReminderStatus(r);
        if (st.overdue || st.dueToday) { urgentCount++; urgentList.push({ name: r.text, du: 0, overdue: !!st.overdue }); }
      } else if (r.type === 'monthly') {
        const st = _monthlyReminderStatus(r);
        if (st.overdue || st.dueToday) { urgentCount++; urgentList.push({ name: r.text, du: 0, overdue: !!st.overdue }); }
      } else if (r.type === 'weekly') {
        const st = _weeklyReminderStatus(r);
        if (st.dueToday) { urgentCount++; urgentList.push({ name: r.text, du: 0, overdue: false }); }
      } else {
        if (!r.done && r.date && r.date <= todayKeyForBadge) { urgentCount++; urgentList.push({ name: r.text, du: 0, overdue: r.date < todayKeyForBadge }); }
      }
    } catch(e) {}
  });
  // دمج ذكي: نفس النوع + اسم متشابه (سهولة 1/2/3 • فاليو/فاليه • ca 268/150) = تنبيه واحد في العدّاد
  (function () {
    const merged = [];
    urgentList.forEach(u => {
      const f = u.kind && merged.find(m => m.kind === u.kind && m.overdue === u.overdue && _dueSameName(m.base, u.name));
      if (f) { f.n++; f.u = Math.max(f.u ?? 0, u.u ?? 0); f.late = Math.max(f.late || 0, u.late || 0); f.du = Math.min(f.du, u.du); }
      else merged.push({ ...u, base: u.name, n: 1 });
    });
    merged.forEach(m => { if (m.n > 1) m.name = _dueBase(m.base) + ' (' + m.n + ')'; });
    urgentList.length = 0; merged.forEach(m => urgentList.push(m));
    urgentCount = urgentList.length;
  })();
  // أخطر بند يتقدّم: متأخر/النهاردة ثم الأقرب — واسمه يظهر في tooltip الجرس وفي toast مرة واحدة كل جلسة
  urgentList.sort((a, b) => (Number(b.overdue) - Number(a.overdue)) || ((b.u ?? 0.8) - (a.u ?? 0.8)) || (a.du - b.du));
  _maybeLocalNotifyVisaDue(urgentList);
  const sev = urgentList.some(u => u.overdue || u.du <= 0 || (u.u ?? 0) >= 0.75) ? 'hot' : 'warn';
  const dueBtn = document.getElementById('dueDropBtn');
  if (dueBtn) {
    dueBtn.dataset.sev = urgentCount > 0 ? sev : '';
    dueBtn.title = urgentList.map(u => u.name + ' — ' + _dueWhenText(u.du, u.overdue, u.isVisa, u.late)).join('\n');
  }
  badge.dataset.sev = sev;
  if (urgentCount > 0) {
    badge.textContent = urgentCount;
    badge.style.display = 'flex';
    if (!window._duePeekShown && urgentList.length && typeof toast === 'function') {
      window._duePeekShown = true;
      const f = urgentList[0];
      setTimeout(() => toast(urgentList.length > 1
        ? remT('peek_more', { name: f.name, when: _dueWhenText(f.du, f.overdue, f.isVisa, f.late), n: urgentList.length - 1 })
        : remT('peek_one', { name: f.name, when: _dueWhenText(f.du, f.overdue, f.isVisa, f.late) }), true), 2600);
    }
  } else {
    badge.style.display = 'none';
  }
  // نفس العدّاد لازم يتزامن مع زرار الجرس المكرر في الشريط السفلي (الموبايل الرأسي)
  const badgeBn = document.getElementById('dueNotifBadgeBn');
  if (badgeBn) {
    if (urgentCount > 0) { badgeBn.textContent = urgentCount; badgeBn.dataset.sev = sev; badgeBn.style.display = 'flex'; }
    else { badgeBn.style.display = 'none'; }
  }
}

// ══════════════════════════════════════════
// Sticky Summary Bars — Certs / Debts / Offers
// ══════════════════════════════════════════
function updateStickyBars() {
  // ── Debts ──
  const debtsBar = document.getElementById('debtsStickyBar');
  if (debtsBar) {
    const d = getData();
    let totalMonthly = 0, totalRemaining = 0;
    d.debts.forEach(dd => {
      totalMonthly += parseNum(dd.monthly);
      totalRemaining += getDebtRemaining(dd);
    });
    const dm = document.getElementById('psb-debts-monthly');
    const dr = document.getElementById('psb-debts-remaining');
    const dc = document.getElementById('psb-debts-count');
    if (dm) dm.textContent = fmt(totalMonthly) + ' ج.م';
    if (dr) dr.textContent = fmt(totalRemaining) + ' ج.م';
    if (dc) dc.textContent = d.debts.length + ' قسط';
  }

  // ── Funds ──
  const fundsBarEl = document.getElementById('fundsStickyBar');
  if (fundsBarEl) {
    const d = getData();
    const fAmt = (d.funds||[]).reduce((s,f)=>s+parseNum(f.amount),0);
    const fCumul = (d.funds||[]).reduce((s,f)=>s+calcFundCumulativeReturn(f),0);
    const fa = document.getElementById('psb-funds-amount');
    const fc = document.getElementById('psb-funds-cumulative');
    if (fa) fa.textContent = fmt(fAmt) + ' ج.م';
    if (fc) fc.textContent = fmt(fCumul) + ' ج.م';
  }

  // ── Offers ──
  const offersBar = document.getElementById('offersStickyBar');
  if (offersBar) {
    const d = getData();
    let totalSpend = 0, totalExpected = 0, totalReceived = 0;
    (d.offers || []).forEach(o => {
      const spend = parseNum(o.spendAmount);
      const pct = parseNum(o.rewardPct);
      const movTotal = (o.movements||[]).reduce((s,m)=>s+parseNum(m.amount),0);
      const minSpend = parseNum(o.minSpend);
      const belowMin = minSpend > 0 && movTotal < minSpend;
      const eligibleSpend = spend > 0 ? Math.min(movTotal, spend) : movTotal;
      const calcReward = belowMin ? 0 : (pct > 0 ? eligibleSpend*pct/100 : parseNum(o.rewardAmount));
      totalSpend += movTotal > 0 ? movTotal : spend;
      totalExpected += calcReward;
      totalReceived += o.redeemed ? calcReward : 0;
    });
    const os = document.getElementById('psb-offers-spend');
    const oe = document.getElementById('psb-offers-expected');
    const or_ = document.getElementById('psb-offers-received');
    if (os) os.textContent = fmt(totalSpend) + ' ج.م';
    if (oe) oe.textContent = fmt(totalExpected) + ' ج.م';
    if (or_) or_.textContent = fmt(totalReceived) + ' ج.م';
  }
}

// إظهار / إخفاء الشريط بناءً على موضع التمرير
function setupStickyBarScroll() {
  const pages = [
    { pageId: 'page-debts',   barId: 'debtsStickyBar' },
    { pageId: 'page-offers',  barId: 'offersStickyBar' },
    { pageId: 'page-certs',   barId: 'fundsStickyBar' },
  ];

  function getFixedHeight() {
    const h = document.querySelector('.header');
    const t = document.querySelector('.tabs');
    return (h ? h.offsetHeight : 53) + (t ? t.offsetHeight : 42);
  }

  function checkBars() {
    const fixedH = getFixedHeight();
    const scrollY = window.scrollY || window.pageYOffset;

    pages.forEach(({ pageId, barId }) => {
      const page = document.getElementById(pageId);
      const bar  = document.getElementById(barId);
      if (!page || !bar) return;

      if (!page.classList.contains('active')) {
        bar.classList.remove('visible');
        return;
      }

      // نبحث عن أول section-header أو thead جوه الصفحة
      const anchor = page.querySelector('.section-header') || page.querySelector('thead');
      if (!anchor) { bar.classList.remove('visible'); return; }

      // getBoundingClientRect يديني الموضع النسبي للـ viewport دلوقتي
      const anchorBottom = anchor.getBoundingClientRect().bottom;

      // لو أسفل الـ anchor اختفى فوق خط الهيدر → اعرض الشريط
      if (anchorBottom < fixedH - 2) {
        bar.classList.add('visible');
      } else {
        bar.classList.remove('visible');
      }
    });
  }

  window.addEventListener('scroll', checkBars, { passive: true });
  window.addEventListener('resize', checkBars, { passive: true });
  window._stickyBarCheck = checkBars;
}

// ══════════════════════════════════════════
// فكرة ١٦ — خط زمني استحقاق الشهادات
// ══════════════════════════════════════════
function renderCertTimeline() {
  const el = document.getElementById('certTimelineContent');
  const badgeEl = document.getElementById('certTimelineBadge');
  if (!el) return;
  const d = getData();
  const today = new Date(); today.setHours(0,0,0,0);
  const certs = d.certs.filter(c => c.endDate).map(c => {
    const end = new Date(c.endDate);
    const diff = Math.round((end - today) / (1000*60*60*24));
    const monthly = c.type === 'decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
    return { ...c, daysLeft: diff, monthly, endDate: c.endDate };
  }).sort((a,b) => a.daysLeft - b.daysLeft);

  const alertCount = certs.filter(c => c.daysLeft >= 0 && c.daysLeft <= 60).length;
  if (badgeEl) badgeEl.textContent = alertCount > 0 ? `⚠️ ${alertCount} تستحق قريباً` : (certs.length ? `${certs.length} شهادة` : '');

  if (!certs.length) {
    el.innerHTML = '<div class="empty">لا توجد شهادات بتاريخ انتهاء. أضف تاريخ الانتهاء لكل شهادة لتفعيل هذه الميزة.</div>';
    return;
  }

  const warningHtml = alertCount > 0 ? `
    <div style="background:#fdf0ec;border:1.5px solid #fecaca;border-radius:10px;padding:10px 13px;margin-bottom:12px;font-size:0.82rem;color:#922b18;font-weight:700">
      ⚠️ ${alertCount} شهادة ${alertCount===1?'هتستحق':'هتستحقوا'} خلال 60 يوم — ابدأ التخطيط للتجديد
    </div>` : '';

  el.innerHTML = warningHtml + '<div class="cert-timeline-title">📅 ترتيب حسب أقرب تاريخ انتهاء</div>' + certs.map(c => {
    let color, bgColor, badgeBg, badgeColor, label;
    if (c.daysLeft < 0) {
      color = '#9ca3af'; bgColor = '#f9fafb'; badgeBg = '#f3f4f6'; badgeColor = '#6b7280';
      label = `انتهت منذ ${Math.abs(c.daysLeft)} يوم`;
    } else if (c.daysLeft <= 60) {
      color = '#b85c3a'; bgColor = '#fdf0ec'; badgeBg = '#f5ddd6'; badgeColor = '#b91c1c';
      label = c.daysLeft === 0 ? 'النهاردة!' : `بعد ${c.daysLeft} يوم`;
    } else if (c.daysLeft <= 120) {
      color = '#b08040'; bgColor = '#fdf5e6'; badgeBg = '#f5e8c0'; badgeColor = '#8b6020';
      label = `بعد ${c.daysLeft} يوم`;
    } else {
      color = 'var(--accent2)'; bgColor = 'var(--surface)'; badgeBg = 'var(--border)'; badgeColor = 'var(--accent2)';
      label = `بعد ${c.daysLeft} يوم`;
    }
    const typeLabel = { fixed: 'ثابتة', decreasing: 'متناقصة', variable: 'متغيرة' }[c.type] || 'ثابتة';
    const totalRem = c.daysLeft > 0 ? parseNum(c.amount) + c.monthly * Math.min(c.daysLeft/30, 1) : 0;
    return `<div class="cert-tl-item" style="background:${bgColor};border-color:color-mix(in srgb,${color} 28%,transparent)">
      <div class="cert-tl-progress" style="width:${c.daysLeft>0?Math.min(100,Math.round((1-c.daysLeft/365)*100)):100}%;background:${color}"></div>
      <div class="cert-tl-days" style="color:${color}">
        <div class="cert-tl-days-num">${c.daysLeft >= 0 ? c.daysLeft : '—'}</div>
        <div class="cert-tl-days-lbl">يوم</div>
      </div>
      <div class="cert-tl-info">
        <div class="cert-tl-name">${esc(c.bank)} ${esc(c.num||'')}</div>
        <div class="cert-tl-sub">${fmt(parseNum(c.amount))} ج.م | ${typeLabel} | العائد الشهري: <strong style="color:var(--accent2)">${fmt(c.monthly)} ج.م</strong></div>
        <div class="cert-tl-sub" style="margin-top:2px">📅 ينتهي: ${c.endDate}</div>
      </div>
      <div class="cert-tl-badge" style="background:${badgeBg};color:${badgeColor}">${label}</div>
    </div>`;
  }).join('');
}

// ══════════════════════════════════════════
// فكرة ١٧ — توقع الدخل المستقبلي
// ══════════════════════════════════════════
function renderFutureIncome() {
  const el = document.getElementById('futureIncContent');
  if (!el) return;
  const d = getData();
  const salary = parseNum(document.getElementById('fiSalary')?.value || 0);
  const clinic = parseNum(document.getElementById('fiClinic')?.value || 0);

  // احسب العائد الشهري من الشهادات
  const certsReturn = d.certs.reduce((s,c) => {
    if (c.type==='decreasing') return s + calcDecreasingMonthly(c);
    return s + (parseNum(c.amount)*parseNum(c.rate)/100/12);
  }, 0);
  const certsPrincipal = d.certs.reduce((s,c) => s + parseNum(c.amount), 0);
  // إضافة عائد الصناديق
  const fundsReturn = (d.funds||[]).reduce((s,f)=>s+calcFundMonthlyReturn(f),0);
  const fundsPrincipal = (d.funds||[]).reduce((s,f)=>s+parseNum(f.amount),0);
  const totalCertsAndFunds = certsReturn + fundsReturn;
  const totalMonthly = totalCertsAndFunds + salary + clinic;

  // ارسم الـ 6 شهور القادمة
  const now = new Date();
  const months = [];
  for (let i = 0; i < 6; i++) {
    const d2 = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const label = AR_MONTHS[d2.getMonth()] + ' ' + d2.getFullYear();
    months.push({ label, certsReturn, salary, clinic, total: totalMonthly });
  }

  // احسب الشهادات اللي ممكن تنتهي في الفترة دي
  d.certs.forEach(c => {
    if (!c.endDate) return;
    const endD = new Date(c.endDate);
    months.forEach((m, i) => {
      const mDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      if (endD < mDate) {
        const cReturn = c.type==='decreasing' ? calcDecreasingMonthly(c) : parseNum(c.amount)*parseNum(c.rate)/100/12;
        m.certsReturn -= cReturn;
        m.total -= cReturn;
        m.expiredNote = (m.expiredNote || '') + `⚠️ ${esc(c.bank)} ${esc(c.num||'')} انتهت `;
      }
    });
  });

  const maxTotal = Math.max(...months.map(m => m.total), 1);

  el.innerHTML = `
    <div style="margin-bottom:12px;padding:10px 13px;background:var(--surface);border:1px solid var(--border);border-radius:10px">
      <div style="font-size:0.72rem;color:var(--muted);margin-bottom:4px">📊 بناء على بياناتك الحالية</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap">
        <div><span style="font-size:0.72rem;color:var(--muted)">🏦 عائد شهادات: </span><strong style="color:var(--accent)">${fmt(certsReturn)} ج.م</strong></div>
        ${fundsReturn > 0 ? `<div><span style="font-size:0.72rem;color:var(--muted)">📦 عائد صناديق: </span><strong style="color:var(--accent2)">${fmt(fundsReturn)} ج.م</strong></div>` : ''}
        ${salary > 0 ? `<div><span style="font-size:0.72rem;color:var(--muted)">💼 مرتب: </span><strong style="color:var(--accent2)">${fmt(salary)} ج.م</strong></div>` : ''}
        ${clinic > 0 ? `<div><span style="font-size:0.72rem;color:var(--muted)">🏥 عيادة: </span><strong style="color:var(--accent2)">${fmt(clinic)} ج.م</strong></div>` : ''}
        <div><span style="font-size:0.72rem;color:var(--muted)">💰 المستثمر الكلي: </span><strong style="color:#7c3aed">${fmt(certsPrincipal + fundsPrincipal)} ج.م</strong></div>
      </div>
    </div>
    <div class="future-inc-grid">
      ${months.map((m, i) => `
        <div class="future-inc-month" style="border-top:3px solid ${i===0?'var(--accent)':'var(--border2)'}">
          <div class="fi-month-name">${m.label}${i===0?' <span style="font-size:0.6rem;color:var(--accent);font-weight:800">← الشهر الحالي</span>':''}</div>
          <div class="fi-row"><span style="color:var(--muted)"><span style="font-size:18px;display:inline-block;vertical-align:middle;line-height:1">🏦</span> شهادات</span><span style="color:var(--accent);font-weight:700">${fmt(m.certsReturn)}</span></div>
          ${salary>0?`<div class="fi-row"><span style="color:var(--muted)">💼 مرتب</span><span style="color:var(--accent2);font-weight:700">${fmt(m.salary)}</span></div>`:''}
          ${clinic>0?`<div class="fi-row"><span style="color:var(--muted)">🏥 عيادة</span><span style="color:var(--accent2);font-weight:700">${fmt(m.clinic)}</span></div>`:''}
          <div class="fi-total"><span>الإجمالي</span><span style="color:${m.total>=totalMonthly?'var(--accent2)':'var(--danger)'}">${fmt(m.total)}</span></div>
          ${m.expiredNote ? `<div style="font-size:0.62rem;color:var(--danger);margin-top:4px">${m.expiredNote}</div>` : ''}
          <div style="margin-top:6px;background:var(--border);border-radius:3px;height:4px;overflow:hidden"><div style="height:100%;border-radius:3px;width:${Math.round(m.total/maxTotal*100)}%;background:var(--accent2);transition:width 0.4s"></div></div>
        </div>`).join('')}
    </div>
    <div style="margin-top:12px;padding:10px 13px;background:var(--surface);border:1px solid var(--border);border-radius:10px;font-size:0.8rem;color:var(--accent2);font-weight:700;text-align:center">
      📈 توقع دخل 6 شهور: ${fmt(months.reduce((s,m)=>s+m.total,0))} ج.م
    </div>`;
}

// ══════════════════════════════════════════
// فكرة ٢ (ميزانية) — ملخص الشهر السريع
// ══════════════════════════════════════════
function bgtRenderSnapshot() {
  // الملخص الكلي تم إلغاؤه
}

// ══════════════════════════════════════════
// فكرة ٧ (ميزانية) — قفل الشهور
// ══════════════════════════════════════════
function bgtIsLocked() {
  const m = bgtCurM();
  return m && m.closed === true;
}

function bgtRenderLockBanner() {
  const el = document.getElementById('bgtLockBanner');
  if (!el) return;
  const m = bgtCurM();
  const lockBtnEl = document.getElementById('bgtLockBtn');
  if (lockBtnEl) lockBtnEl.style.display = (m && m.closed) ? 'none' : 'flex';
  if (m && m.closed) {
    const y = bgtCurY();
    el.style.display = 'flex';
    el.querySelector('span').textContent = `🔒 ${y?.name} — ${m.name} مغلق للحماية من التعديل عن طريق الخطأ`;
  } else {
    el.style.display = 'none';
  }
  // ── توقع الشهر الجاي: يظهر لو الشهر فارغ وفيه شهر سابق عنده بيانات ──
  bgtRenderPredictionBanner();
  try { bgtRenderCloseDueBanner(); } catch(e) {}
}

function bgtRenderPredictionBanner() {
  // شيل الـ banner القديم لو موجود
  const old = document.getElementById('bgtPredBanner');
  if (old) old.remove();
  const m = bgtCurM();
  if (!m || m.closed) return;
  // ابحث عن الشهر السابق اللي فيه بيانات
  let prevMonth = null;
  const yi = BG.curY, mi = BG.curM;
  if (mi > 0) {
    prevMonth = BG.years[yi]?.months[mi-1];
  } else if (yi > 0) {
    const prevYear = BG.years[yi-1];
    if (prevYear?.months?.length) prevMonth = prevYear.months[prevYear.months.length-1];
  }
  if (!prevMonth) return;
  const prevItems = (prevMonth.items||[]).reduce((s,i)=>s+(i.amt||0),0);
  const prevSrcs = prevMonth.incomeSources||[];
  const prevInc = prevSrcs.length ? prevSrcs.reduce((s,i)=>s+(i.amt||0),0) : (prevMonth.income||0);
  if (prevItems <= 0 && prevInc <= 0) return;

  // الشهر الحالي
  const curItems = (m.items||[]).reduce((s,i)=>s+(i.amt||0),0);
  const curSrcs = m.incomeSources||[];
  const curInc = curSrcs.length ? curSrcs.reduce((s,i)=>s+(i.amt||0),0) : (m.income||0);
  const isEmpty = curItems <= 0 && curInc <= 0;

  // بناء الـ banner
  const prevName = prevMonth.name;
  const banner = document.createElement('div');
  banner.id = 'bgtPredBanner';
  banner.style.cssText = 'background:var(--bg);border:1.5px solid var(--border2);border-radius:var(--radius);padding:10px 14px;margin-bottom:12px;font-size:0.82rem;';
  banner.classList.add('bgt-fade-in');

  // ملخص تصنيفات الشهر السابق
  const catBreakdown = BGT_CATS.map(c => {
    const total = (prevMonth.items||[]).filter(i=>i.cat===c.k).reduce((s,i)=>s+(i.amt||0),0);
    return total > 0 ? `<span style="display:inline-flex;align-items:center;gap:3px;background:${c.bg};color:${c.tc};border:1px solid ${c.c};border-radius:10px;padding:2px 8px;font-size:0.7rem;font-weight:700">${c.n} ${bgtFmt(total)}</span>` : '';
  }).filter(Boolean).join(' ');

  // مقارنة الشهر الحالي مع السابق — 3 صفوف بس (دخل / مصروف / متبقي) بشريط تقدم لكل واحد
  const curRem = curInc - curItems;
  const prevRem = prevInc - prevItems;
  const diffTxt = (cur, prev) => {
    if (prev === 0) return '';
    const diff = cur - prev;
    const pctDiff = Math.round(Math.abs(diff) / Math.max(Math.abs(prev), 1) * 100);
    return diff === 0 ? 'زي الشهر اللي فات' : (diff > 0 ? `زاد ${pctDiff}%` : `قلّ ${pctDiff}%`);
  };
  const barRow = (label, cur, prev, colorGood) => {
    const maxV = Math.max(cur, prev, 1);
    const pct = Math.round((cur / maxV) * 100);
    const diff = diffTxt(cur, prev);
    const diffColor = cur >= prev ? (colorGood ? 'var(--accent2)' : 'var(--danger)') : (colorGood ? 'var(--danger)' : 'var(--accent2)');
    return `<div style="margin-top:7px">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.74rem;margin-bottom:3px">
        <span style="color:var(--text2);font-weight:700">${esc(label)}</span>
        <span><strong style="color:var(--text)">${bgtFmt(cur)} ج</strong> ${diff?`<span style="color:${diffColor};font-weight:800;margin-right:4px">${diff}</span>`:''}</span>
      </div>
      <div style="background:var(--border);border-radius:6px;height:6px;overflow:hidden"><div style="background:${colorGood?'var(--accent2)':'#b85c3a'};height:100%;width:${pct}%"></div></div>
    </div>`;
  };
  let progressHtml = '';
  if (!isEmpty) {
    progressHtml = barRow('الدخل', curInc, prevInc, true) + barRow('المصروفات', curItems, prevItems, false)
      + `<div style="margin-top:7px;display:flex;justify-content:space-between;align-items:center;font-size:0.76rem">
          <span style="color:var(--text2);font-weight:700">المتبقي</span>
          <strong style="color:${curRem>=0?'var(--accent2)':'var(--danger)'}">${curRem>=0?'+':''}${bgtFmt(curRem)} ج</strong>
        </div>`;
  }

  const detailsBtnId = 'bgtCmpDetailsBtn';
  const importBtn = isEmpty
    ? `<button onclick="bgtApplyPrediction()" style="padding:6px 14px;background:var(--accent);color:#fff;border:none;border-radius:8px;font-family:'Cairo',sans-serif;font-size:0.78rem;font-weight:700;cursor:pointer;white-space:nowrap">📋 استيراد كبداية</button>`
    : '';

  banner.innerHTML = `
    <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <div style="flex:1">
        <div style="font-weight:800;color:var(--text);margin-bottom:4px">📊 ${isEmpty ? 'توقع الشهر بناءً على' : 'مقارنة مع'} ${esc(prevName)}</div>
        ${progressHtml}
        ${!isEmpty ? `<button id="${detailsBtnId}" onclick="bgtShowCmpDetails('${esc(prevName)}')" style="margin-top:9px;background:none;border:none;color:var(--bgt-blue,#2563eb);font-family:'Cairo',sans-serif;font-size:0.72rem;font-weight:700;cursor:pointer;padding:0">عرض تفاصيل المقارنة ›</button>` : ''}
      </div>
      ${importBtn}
    </div>`;

  // نحفظ بيانات المقارنة عشان المودال يقدر يستخدمها
  banner._cmpData = { prevMonth, curM: m };

  // ضيف الـ banner فوق قائمة البنود
  // ضيف الـ banner جوه تاب "الملخص" (فوق كارت "ملخص الشهر")
  const summaryCard = document.getElementById('bgtSummary')?.closest('.bgt-card');
  if (summaryCard) summaryCard.insertAdjacentElement('beforebegin', banner);
  else document.getElementById('bgtPaneSummary')?.appendChild(banner);
}
function bgtShowCmpDetails(prevName) {
  const m = bgtCurM(); if (!m) return;
  let prevMonth = null;
  const yi = BG.curY, mi = BG.curM;
  if (mi > 0) prevMonth = BG.years[yi]?.months[mi-1];
  else if (yi > 0) { const py = BG.years[yi-1]; if(py?.months?.length) prevMonth = py.months[py.months.length-1]; }
  if (!prevMonth) return;
  const rows = BGT_CATS.map(c => {
    const cur = (m.items||[]).filter(i=>i.cat===c.k).reduce((s,i)=>s+(i.amt||0),0);
    const prev = (prevMonth.items||[]).filter(i=>i.cat===c.k).reduce((s,i)=>s+(i.amt||0),0);
    if (cur===0 && prev===0) return '';
    let diffHtml = '';
    if (prev>0) {
      const pctDiff = Math.round(Math.abs(cur-prev)/prev*100);
      const up = cur>=prev;
      // "↑/↓ X% عن الشهر اللي فات" = الفرق بين الشهرين، مش نسبة من قيمة الشهر السابق
      diffHtml = `<div style="font-size:0.66rem;color:var(--muted);margin-top:2px">كان ${bgtFmt(prev)} ج الشهر اللي فات — <span style="color:${up?'var(--danger)':'var(--accent2)'};font-weight:800">${up?'زاد':'قلّ'} ${pctDiff}%</span></div>`;
    } else if (cur>0) {
      diffHtml = `<div style="font-size:0.66rem;color:var(--muted);margin-top:2px">بند جديد — مكانش موجود الشهر اللي فات</div>`;
    }
    return `<div style="padding:8px 0;border-bottom:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-size:0.78rem;font-weight:700;background:${c.bg};color:${c.tc};padding:3px 10px;border-radius:20px">${esc(c.n)}</span>
        <strong style="font-size:0.82rem">${bgtFmt(cur)} ج</strong>
      </div>
      ${diffHtml}
    </div>`;
  }).filter(Boolean).join('');
  const modal = document.createElement('div');
  modal.className = 'bgt-overlay open';
  modal.innerHTML = `<div class="bgt-modal" style="max-width:420px;width:100%">
    <h3>📊 تفاصيل المقارنة مع ${esc(prevName)}</h3>
    <div style="max-height:60vh;overflow-y:auto">${rows || '<div class="bgt-empty">مفيش بيانات كفاية للمقارنة</div>'}</div>
    <div class="bgt-modal-btns"><button class="bgt-btn-cancel" onclick="this.closest('.bgt-overlay').remove()">إغلاق</button></div>
  </div>`;
  document.body.appendChild(modal);
}

function bgtApplyPrediction() {
  if (bgtLockGuard()) return;
  const m = bgtCurM();
  if (!m) return;
  let prevMonth = null;
  const yi = BG.curY, mi = BG.curM;
  if (mi > 0) prevMonth = BG.years[yi]?.months[mi-1];
  else if (yi > 0) { const py = BG.years[yi-1]; if(py?.months?.length) prevMonth = py.months[py.months.length-1]; }
  if (!prevMonth) return;
  // نسخ البنود من الشهر السابق
  if (prevMonth.items && prevMonth.items.length) {
    m.items = JSON.parse(JSON.stringify(prevMonth.items));
  }
  // نسخ مصادر الدخل
  if (prevMonth.incomeSources && prevMonth.incomeSources.length) {
    m.incomeSources = JSON.parse(JSON.stringify(prevMonth.incomeSources));
  } else if (prevMonth.income) {
    m.income = prevMonth.income;
  }
  bgtSave();
  bgtRender();
  toast(`✅ تم استيراد بيانات ${prevMonth.name} كبداية للشهر الجديد — عدّل حسب احتياجاتك`);
}

function bgtManualLockMonth() {
  const m = bgtCurM();
  if (!m) return;
  if (m.closed) { toast('🔒 الشهر مغلق بالفعل'); return; }
  if (!confirm('هتقفل الشهر ده وتثبّت عائد الشهادات فيه؟ بعد القفل العائد هيفضل ثابت حتى لو الشهادات اتغيّرت.')) return;
  m.closed = true;
  m._userLocked = true; // قفل يدوي صريح — العائد هيفضل ثابت للأبد حتى لو اتحدثت بيانات الصناديق بعد كده
  m.lockedCertsReturn = bgtGetCertsReturn();
  m.lockedDebtsMonthly = m._autoDebts || 0;
  m.lockedPointsReturn = bgtGetVisaPointsTotal(_bgtStateKeyForMonth(m));
  bgtSave();
  // نبقى في نفس الشهر ولا ننتقل للشهر الجديد
  bgtRender();
  toast(`🔒 تم قفل الشهر — عائد الشهادات تثبّت عند ${bgtFmt(m.lockedCertsReturn)} ج — أقساط مثبّتة ${bgtFmt(m.lockedDebtsMonthly)} ج`);
  // نبّه المستخدم إنه يصدّر نسخة Excel/PDF من بيانات الميزانية بعد القفل
  setTimeout(() => showExportReminder(null, m.name), 700);
}

function bgtUnlockMonth() {
  const m = bgtCurM();
  if (!m) return;
  if (confirm('فتح الشهر ده للتعديل؟')) {
    m.closed = false;
    // لا نمسح lockedCertsReturn عشان لو قفله تاني يرجعله
    bgtSave();
    bgtRender();
    toast('🔓 تم فتح الشهر للتعديل');
  }
}

function bgtLockGuard() {
  if (bgtIsLocked()) {
    if (!confirm('⚠️ الشهر ده مغلق. تحب تفتحه وتعدّل؟')) return true;
    const m = bgtCurM();
    if (m) { m.closed = false; bgtSave(); bgtRender(); }
  }
  return false;
}

// ═══ قفل الشهر: بيتقفل بس لما المستخدم يوافق (بعد المراجعة) — مش تلقائي بمجرد التنقل ═══
function bgtAutoLockPrevious() { /* اتلغى: القفل بقى بطلب المستخدم بعد مراجعة الشهر */ }

function _bgtMonthYM(y, m) {
  const yn = parseInt((_normDigits(String(y.name)).match(/\d{4}/) || [])[0]);
  return isNaN(yn) ? null : yn * 12 + _bgtCalMonthIdx(m);
}
function _bgtMonthHasData(m) {
  return (m.items && m.items.length > 0) || (m.incomeSources && m.incomeSources.length > 0) || (m.income && m.income > 0);
}
// شهور خلصت (النهاردة أول يوم في شهر بعدها أو بعده) ولسه مفتوحة وفيها بيانات — الأقدم الأول
function _bgtDueToClose() {
  const now = new Date(), nowYM = now.getFullYear() * 12 + now.getMonth(), list = [];
  BG.years.forEach((y, yi) => y.months.forEach((m, mi) => {
    const ym = _bgtMonthYM(y, m);
    if (ym !== null && ym < nowYM && !m.closed && _bgtMonthHasData(m)) list.push({ yi, mi, ym, y, m });
  }));
  return list.sort((a, b) => a.ym - b.ym);
}
function bgtLockMonthAt(yi, mi) {
  const y = BG.years[yi], m = y && y.months[mi]; if (!m) return;
  m.closed = true; m._userLocked = true;
  m.lockedCertsReturn = bgtGetCertsReturn(y.name, _bgtCalMonthIdx(m));
  m.lockedDebtsMonthly = m._autoDebts || 0;
  m.lockedPointsReturn = bgtGetVisaPointsTotal(_bgtStateKeyForMonth(m));
  bgtSave(); bgtRender();
  toast('🔒 تم قفل ' + m.name + ' ' + y.name + ' — عائد الشهادات ' + bgtFmt(m.lockedCertsReturn) + ' ج');
  setTimeout(() => showExportReminder(null, m.name), 700);
}
function bgtCloseDueLockCurrent() {
  const m = bgtCurM(); if (!m) return;
  if (!confirm('راجعت ' + m.name + '؟ هتقفله وتثبّت عائد الشهادات والأقساط فيه.')) return;
  bgtLockMonthAt(BG.curY, BG.curM);
}
// شريط جوه الشهر المنتهي: "راجعه ثم اقفله"
function bgtRenderCloseDueBanner() {
  const old = document.getElementById('bgtCloseDueBanner'); if (old) old.remove();
  const m = bgtCurM(), y = bgtCurY(); if (!m || !y || m.closed) return;
  if (!_bgtDueToClose().some(d => d.yi === BG.curY && d.mi === BG.curM)) return;
  const anchor = document.getElementById('bgtLockBanner'); if (!anchor || !anchor.parentNode) return;
  const el = document.createElement('div');
  el.id = 'bgtCloseDueBanner';
  el.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:8px 0;padding:10px 14px;border-radius:12px;background:rgba(217,119,6,0.12);border:1px solid rgba(217,119,6,0.4);font-size:0.8rem;font-weight:700;color:var(--text)';
  el.innerHTML = '<span style="flex:1;min-width:180px;line-height:1.6">📅 ' + esc(m.name) + ' انتهى — راجع أرقامه، ولما تتأكد اقفله.</span><button type="button" onclick="bgtCloseDueLockCurrent()" style="padding:7px 14px;border:none;border-radius:9px;background:var(--accent);color:#fff;font-weight:800;font-family:inherit;cursor:pointer">🔒 قفل الشهر</button>';
  anchor.parentNode.insertBefore(el, anchor.nextSibling);
}
// نافذة سؤال: أول ما يدخل شهر جديد، تسأل المستخدم يراجع الشهر اللي فات ويقفله
function bgtMaybeAskClose() {
  if (document.getElementById('bgtCloseDueModal')) return;
  const now = new Date(), nowKey = now.getFullYear() + '-' + (now.getMonth() + 1);
  const due = _bgtDueToClose().filter(d => d.m._closeAskedMonth !== nowKey);
  if (!due.length) return;
  const d = due[0], more = due.length - 1;
  const ov = document.createElement('div');
  ov.id = 'bgtCloseDueModal';
  ov.style.cssText = 'position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;padding:16px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:16px;padding:20px;max-width:380px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,0.35);line-height:1.7">'
    + '<div style="font-size:1.05rem;font-weight:800;margin-bottom:8px">📅 دخلنا شهر جديد</div>'
    + '<div style="font-size:0.88rem;color:var(--text2);margin-bottom:16px">ميزانية <b>' + esc(d.m.name) + ' ' + esc(d.y.name) + '</b> لسه مفتوحة' + (more > 0 ? ' (و' + more + ' شهر تاني كمان)' : '') + '. تحب تراجعها وتقفلها دلوقتي؟</div>'
    + '<div style="display:flex;flex-direction:column;gap:8px">'
    + '<button id="bgtCDReview" style="padding:11px;border:none;border-radius:11px;background:var(--accent);color:#fff;font-weight:800;font-family:inherit;cursor:pointer">🔍 راجع الشهر الأول</button>'
    + '<button id="bgtCDLock" style="padding:11px;border:1.5px solid var(--border2);border-radius:11px;background:var(--surface);color:var(--text);font-weight:800;font-family:inherit;cursor:pointer">🔒 اقفله دلوقتي</button>'
    + '<button id="bgtCDLater" style="padding:10px;border:none;background:none;color:var(--muted);font-weight:700;font-family:inherit;cursor:pointer">لاحقًا</button>'
    + '</div></div>';
  document.body.appendChild(ov);
  const close = () => ov.remove();
  document.getElementById('bgtCDReview').onclick = () => {
    close(); window._bgtUserNav = true; BG.curY = d.yi; BG.curM = d.mi;
    try { localStorage.setItem('budget_curY', d.yi); localStorage.setItem('budget_curM', d.mi); } catch(e) {}
    bgtRender();
  };
  document.getElementById('bgtCDLock').onclick = () => {
    if (!confirm('هتقفل ' + d.m.name + ' وتثبّت عائد الشهادات والأقساط فيه. متأكد إنك راجعته؟')) return;
    close(); bgtLockMonthAt(d.yi, d.mi);
  };
  document.getElementById('bgtCDLater').onclick = () => {
    due.forEach(x => { x.m._closeAskedMonth = nowKey; }); bgtSave(); close();
  };
}

// ══════════════════════════════════════════
// متغيرات Firebase المشتركة
// ══════════════════════════════════════════
let fbSet = null;
let fbLoaded = false;
let sharedFbApp = null;
// عدّاد التعديلات المحلية اللي لسه ما اتبعتتش/اتأكدتش على Firebase.
// طول ما فيه تعديل معلّق، أي بيانات جايه من Firebase (echo لتعديلنا أو تحميل أولي)
// متبقاش تمسح الـ state المحلي — عشان Firebase يفضل مصدر الحقيقة الأساسي
// من غير ما ياكل تعديلات المستخدم اللي لسه في الطريق.
let investPendingCount = 0;
let pendingDebouncedInvestEdit = false;
let budgetPendingCount = 0;
let pendingDebouncedBudgetEdit = false;
// لو المستخدم عدّل قبل ما Firebase يجهز (لسه بيعمل auth)، نسجل ده هنا
// عشان أول ما fbSet/bgtFbSet يبقوا جاهزين نبعت التعديل فوراً بدل ما يضيع.
let investDirtyBeforeReady = false;
let budgetDirtyBeforeReady = false;
// وقت آخر تعديل محلي بعتناه إحنا — بيستخدم لاكتشاف تعارض حقيقي بين جهازين
// (يعني تعديل من جهاز تاني وصل أحدث من تعديلنا إحنا، مش مجرد echo لتعديلنا)
let localInvestVersion = 0;
let localBudgetVersion = 0;
let _conflictToastShownAt = 0;

// ══════════════════════════════════════════
// INIT — تحميل أولي من localStorage ريثما يحضر Firebase
// ══════════════════════════════════════════
loadState();
// لو فيه بيانات محلية نعرضها فوراً، وإلا ننتظر Firebase
if (Object.keys(state).length > 0) {
  initMonths();
}
bgtInit();

function _maybeWarnCrossDeviceConflict(remoteTs, localTs) {
  if (!remoteTs || remoteTs <= localTs) return;
  // منع تكرار التنبيه أكتر من مرة كل 10 ثواني
  if (Date.now() - _conflictToastShownAt < 10000) return;
  _conflictToastShownAt = Date.now();
  if (typeof toast === 'function') toast('⚠️ فيه تعديل وصل من جهاز تاني في نفس الوقت — هيتحفظ آخر تعديل عندك');
}

function setFbStatus(msg, color, bg, border) {
  // New header uses dot + text
  const dot  = document.getElementById('syncDot');
  const text = document.getElementById('syncText');
  if (dot) {
    dot.classList.remove('synced');
    // Map color to dot state
    if (color === 'var(--accent2)') { dot.style.background = 'var(--accent2)'; dot.classList.add('synced'); }      // synced = green
    else if (color === '#922b18') dot.style.background = '#b85c3a';  // offline/error = red
    else dot.style.background = '#b08040';                            // loading = amber
  }
  if (text) {
    // Short label only
    if (msg.includes('متزامن')) text.textContent = 'متزامن';
    else if (msg.includes('إنترنت')) text.textContent = 'أوفلاين';
    else if (msg.includes('حفظ')) text.textContent = 'جاري الحفظ';
    else if (msg.includes('فشل')) text.textContent = 'فشل الحفظ';
    else if (msg.includes('محلي')) text.textContent = 'محلي';
    else text.textContent = '...';
  }
}

// ── تحديث أرقام الهيدر ──
function getBudgetIncomeForMonth(monthKey) {
  // يرجع إجمالي الدخل من الميزانية (manual sources + عائد الشهادات)
  // بنفس حساب bgtTotalInc لكن بدون استدعاء bgtGetCertsReturn (عشان يتجنب loop)
  if (!monthKey || !BG || !BG.years || !BG.years.length) return null;
  try {
    const [yr, mo] = monthKey.split('-');
    const monthName = AR_MONTHS[parseInt(mo) - 1];
    const year = BG.years.find(y => String(y.name).trim() === String(yr).trim());
    if (!year) return null;
    const month = year.months.find(m => String(m.name).trim() === monthName);
    if (!month) return null;
    const s = month.incomeSources || [];
    const manual = s.length ? s.reduce((a, v) => a + (v.amt || 0), 0) : (month.income || 0);
    // لو مفيش دخل يدوي خالص، مش نعرض الرقم ده (نرجع null عشان يعرض عائد الشهادات)
    if (manual <= 0) return null;
    return manual;
  } catch(e) { return null; }
}

function updateHeaderStats() {
  // Month label
  const ml = document.getElementById('headerMonthLabel');
  if (ml && currentMonth) ml.textContent = monthLabel(currentMonth);

  const d = typeof getData === 'function' ? getData() : null;
  if (!d) return;

  const s = computeMonthStats(d);

  const r  = document.getElementById('hstat-return');
  const v  = document.getElementById('hstat-visa');
  const n  = document.getElementById('hstat-net');
  const db = document.getElementById('hstat-debts');

  // الدخل: من ميزانيتي (manual + عائد شهادات) = نفس رقم صفحة الميزانية
  if (r) {
    let displayIncome = null;
    if (BG && BG.years && BG.years.length && currentMonth) {
      try {
        const [yr, mo] = currentMonth.split('-');
        const monthName = AR_MONTHS[parseInt(mo) - 1];
        const year = BG.years.find(y => String(y.name).trim() === String(yr).trim());
        if (year) {
          const month = year.months.find(m => String(m.name).trim() === monthName);
          if (month) {
            const total = bgtTotalInc(month);
            if (total > 0) displayIncome = total;
          }
        }
      } catch(e) {}
    }
    r.textContent = fmt(displayIncome !== null ? displayIncome : s.totalReturn) + ' ج';
  }
  if (v)  { v.textContent  = fmt(s.visaReq) + ' ج'; }
  if (n)  {
    n.textContent = (s.net >= 0 ? '+' : '') + fmt(s.net) + ' ج';
    n.style.color = s.net >= 0 ? 'var(--accent2)' : 'var(--danger)';
  }
  if (db) { db.textContent = fmt(s.debtsMonthly) + ' ج'; }
}

function stateWithoutImages() {
  const copy = JSON.parse(JSON.stringify(state));
  Object.values(copy).forEach(m => {
    if (m && m.visa) m.visa.forEach(v => { v.imgFront = ''; v.imgBack = ''; });
  });
  // دايماً ضيف __wallets عشان متتمسحش لما saveState تحفظ على Firebase
  if (globalWallets && globalWallets.length) copy.__wallets = globalWallets;
  if (customReminders && customReminders.length) copy.__reminders = customReminders;
  // سجل استخدام المحافظ لكل شهر (من تواريخ البنود) — بيفضل محفوظ حتى بعد التصفير
  try {
    const h = JSON.parse(JSON.stringify(state.__walletHist || {}));
    (globalWallets || []).forEach(w => {
      const by = {};
      (w.entries || []).forEach(e => { const m = String(e.date || '').slice(0, 7); if (/^\d{4}-\d{2}$/.test(m)) by[m] = (by[m] || 0) + parseNum(e.amt); });
      Object.keys(by).forEach(m => { const k = _whKey(w.name); h[m] = h[m] || {}; h[m][k] = Math.max(h[m][k] || 0, Math.round(by[m] * 100) / 100); });
    });
    if (Object.keys(h).length) { copy.__walletHist = h; state.__walletHist = h; }
  } catch (e) {}
  // وقت هذا الحفظ — بيستخدم لاكتشاف تعارض حقيقي بين جهازين (مش مجرد echo لتعديلنا)
  localInvestVersion = Date.now();
  copy.__lastUpdated = localInvestVersion;
  return copy;
}

function restoreImages() {
  try {
    const local = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    Object.keys(state).forEach(k => {
      if (local[k] && local[k].visa && state[k] && state[k].visa) {
        state[k].visa.forEach((v, i) => {
          if (local[k].visa[i]) {
            if (!v.imgFront && local[k].visa[i].imgFront) v.imgFront = local[k].visa[i].imgFront;
            if (!v.imgBack  && local[k].visa[i].imgBack)  v.imgBack  = local[k].visa[i].imgBack;
          }
        });
      }
    });
  } catch(e) {}
}

// ══════════════════════════════════════════
// Firebase مشترك للاستثمار والميزانية
// ══════════════════════════════════════════
(async () => {
  const firebaseConfig = {
    apiKey: "AIzaSyBVDXs7msm8UKHfrQergD4DHFBPtwRmnCk",
    authDomain: "my-budget-f554a.firebaseapp.com",
    databaseURL: "https://my-budget-f554a-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "my-budget-f554a",
    storageBucket: "my-budget-f554a.firebasestorage.app",
    messagingSenderId: "603274277047",
    appId: "1:603274277047:web:e91386eb01d8f4118e1d32"
  };

  try {
    const { initializeApp, getApps, getApp } = await import("https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js");
    const { getDatabase, ref, set, update, onValue, get, remove } = await import("https://www.gstatic.com/firebasejs/12.13.0/firebase-database.js");
    const { getAuth, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, onAuthStateChanged, signOut } = await import("https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js");

    // استخدم نفس التطبيق لو موجود
    try {
      sharedFbApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig, 'main-app');
    } catch(e) {
      try { sharedFbApp = getApp('main-app'); } catch(e2) {
        sharedFbApp = initializeApp(firebaseConfig, 'main-app-' + Date.now());
      }
    }

    const db = getDatabase(sharedFbApp);
    const auth = getAuth(sharedFbApp);
    const provider = new GoogleAuthProvider();
    window._fbAuth = auth;
    // لو الدخول تم بالـ redirect (موبايل)، كمّل النتيجة هنا؛ onAuthStateChanged هيلقط المستخدم
    getRedirectResult(auth).catch(function (e) { window._lastAuthError = (e && e.code) || String(e); });

    // ── Google Sign-In ──
    window._googleSignIn = async () => {
      try {
        document.getElementById('authGoogleBtn').disabled = true;
        document.getElementById('authGoogleBtn').innerHTML = '<span class="auth-spinner"></span> جاري تسجيل الدخول...';
        await signInWithPopup(auth, provider);
      } catch(e) {
        window._lastAuthError = (e && e.code) || String(e);
        // على الموبايل الـ popup بيتقفل/يتمنع كتير — جرّب الـ redirect بدله
        if (['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/web-storage-unsupported','auth/cancelled-popup-request'].indexOf(e.code) > -1) {
          try { await signInWithRedirect(auth, provider); return; } catch(e2) { window._lastAuthError = (e2 && e2.code) || String(e2); e = e2; }
        }
        document.getElementById('authGoogleBtn').disabled = false;
        document.getElementById('authGoogleBtn').innerHTML = '<img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" width="18"> تسجيل الدخول بـ Google';
        if (e.code !== 'auth/popup-closed-by-user') {
          document.getElementById('authGoogleError').textContent = 'فشل تسجيل الدخول — حاول تاني' + (window._lastAuthError ? ' (' + window._lastAuthError + ')' : '');
          document.getElementById('authGoogleError').style.display = 'block';
        }
      }
    };

    window._googleSignOut = async () => {
      if (!confirm('تسجيل الخروج؟')) return;
      try { localStorage.removeItem('vaultHadSession'); } catch(e) {}
      await signOut(auth);
      location.reload();
    };

    // ── مراقبة حالة الـ Auth ──
    onAuthStateChanged(auth, (user) => {
      window._fbUser = user || null; window._fbAuthReady = true;
      if (!user) {
        // وضع "بدون حساب": بيانات محلية بس، من غير شاشة Google
        if (localStorage.getItem('localOnlyMode') === '1') { if (!fbLoaded) _enterLocalMode(); return; }
        // مش logged in — اعرض شاشة الدخول
        try { localStorage.removeItem('vaultHadSession'); } catch(e) {}
        showGoogleAuthScreen();
        return;
      }
      try { localStorage.removeItem('localOnlyMode'); } catch(e) {}
      // لو الحساب اتغيّر: نعزل بيانات السابق ونعيد التحميل. لو العزل فشل ما نكمّلش مزامنة
      try { if (_isolateAccount(user.uid)) { location.reload(); return; } }
      catch (e) { alert('تعذّر فصل بيانات الحساب السابق (التخزين مليان). المزامنة متوقفة.'); return; }

      try { localStorage.setItem('vaultHadSession', '1'); } catch(e) {}   // يسمح بالعرض الفوري من الجهاز في المرة الجاية
      // Logged in ✅ — أخفي شاشة الدخول وابدأ التطبيق
      hideGoogleAuthScreen(user);

      // إضافة زر الخروج في الهيدر
      const actionsDiv = document.querySelector('.header-actions');
      if (actionsDiv && !document.getElementById('signOutBtn')) {
        const btn = document.createElement('button');
        btn.id = 'signOutBtn';
        btn.title = user.displayName || user.email;
        btn.className = 'hbtn';
        btn.style.cssText = 'gap:6px;font-size:0.72rem;';
        btn.innerHTML = (user.photoURL ? `<img src="${user.photoURL}" width="20" height="20" style="border-radius:50%">` : '👤') + '<span class="hbtn-text"> خروج</span>';
        btn.onclick = window._googleSignOut;
        actionsDiv.insertBefore(btn, actionsDiv.firstChild);
      }

      // ── Firebase للاستثمار (invest) — بيانات كل مستخدم منفصلة ──
      const uid = user.uid;
      const investRef = ref(db, uid + '/invest');
      let investBase = null, budgetBase = null;
      const _writePart = (target, base, next, depth) => {
        if (!base) return set(target, next);
        const changes = _changedPaths(base, next, depth);
        return Object.keys(changes).length ? update(target, changes) : Promise.resolve();
      };
      // ⚠️ حماية: الكتابة على السحابة ما بتتفعّلش إلا بعد أول قراءة منها (عشان جهاز فاضي/قديم ما يمسحش بيانات السحابة)
      const _investSetImpl = (data) => { if (window._dbOnline === false) setFbStatus('📴 بدون إنترنت — محفوظ على الجهاز', '#922b18'); const next = JSON.parse(JSON.stringify(data)), base = investBase; investBase = next; return _trackedSet('invest', () => _writePart(investRef, base, next, 2).catch(e => { investBase = base; throw e; })); };
      window._investDeferred = investDirtyBeforeReady; investDirtyBeforeReady = false;

      // إلغاء الاستماع القديم لو موجود
      if (window._unsubInvest) window._unsubInvest();
      if (window._unsubBudget) window._unsubBudget();

      window._unsubInvest = onValue(investRef, (snapshot) => {
        const data = snapshot.val();
        const _firstInvest = !fbSet;
        if (_firstInvest) fbSet = _investSetImpl;
        // لو فيه تعديل محلي لسه بيتبعت (echo لتعديلنا احنا، أو تعديل حصل أثناء التحميل)،
        // متسبش الـ snapshot ده يمسحه — سيبه يكمل، تعديلنا هيوصل Firebase وهيبقى هو الأحدث
        const hasPendingLocalEdit = !_firstInvest && (investPendingCount > 0 || pendingDebouncedInvestEdit);
        let keptLocal = false;
        if (_firstInvest && data && _isDirty('invest')) {
          const local = _readJson(STORAGE_KEY, {});
          Object.assign(local, { __wallets: _readJson(WALLETS_KEY, []), __reminders: _readJson(REMINDERS_KEY, []) });
          const hasMonths = Object.keys(local).some(k => _BK_MONTH_RE.test(k));
          if (!hasMonths || _sameData(local, data)) _clearDirty('invest');
          else if (confirm(_ASK_UNSYNCED)) {
            // نحتفظ بنسخة السحابة قبل ما نكتب فوقها
            const key = 'p_' + Date.now();
            set(ref(db, uid + '/_snapshots/' + key), { t: Date.now(), label: 'pre-restore', invest: data, budget: null, bCount: 0 })
              .then(() => set(ref(db, uid + '/_snapIndex/' + key), { t: Date.now(), label: 'pre-restore', bCount: 0, hasBudget: false }))
              .catch(() => {});
            loadState(); loadWallets(); loadReminders();
            fbSet(stateWithoutImages()).catch(() => {});
            window._investDeferred = false; keptLocal = true;
          } else if (_stashLocal('invest', local, JSON.stringify(local).length)) _clearDirty('invest');
        }
        if (keptLocal) { /* نسخة الجهاز هي المعتمدة */ }
        else if (data && Object.keys(data).length > 0) {
          if (!hasPendingLocalEdit) {
            try { _vaultRingIfBigger('invest', state, data); } catch(e) {}
            if (_firstInvest && window._investDeferred) { window._investDeferred = false; setTimeout(function(){ toast('ℹ️ اتحمّلت بيانات السحابة — تعديلات الجهاز قبل الاتصال اتجاهلت لحماية بياناتك'); }, 600); }
            investBase = JSON.parse(JSON.stringify(data));
            state = data;
            restoreImages();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
            if (data.__wallets && Array.isArray(data.__wallets) && data.__wallets.length) {
              globalWallets = data.__wallets;
              try { localStorage.setItem(WALLETS_KEY, JSON.stringify(globalWallets)); } catch(e) {}
            } else {
              loadWallets();
            }
            if (data.__reminders && Array.isArray(data.__reminders) && data.__reminders.length) {
              customReminders = data.__reminders;
              try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(customReminders)); } catch(e) {}
            } else {
              loadReminders();
            }
          } else {
            _maybeWarnCrossDeviceConflict(data.__lastUpdated, localInvestVersion);
          }
        } else if (!fbLoaded) {
          // أول مرة يفتح فيها المستخدم التطبيق ومفيش بيانات على Firebase خالص —
          // استخدم أي نسخة محلية (cache قديم) كنقطة بداية وابعتها فوق كأساس أول
          loadState();
          if (Object.keys(state).length > 0) {
            fbSet(stateWithoutImages()).catch(() => {});
          }
        }
        if (!fbLoaded) {
          fbLoaded = true;
          window._lastSyncAt = Date.now();
          setFbStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)');
          _doPageInit();
          try { window._splashMark && window._splashMark('sync'); } catch (e) {}
        } else {
          window._lastSyncAt = Date.now();
          setFbStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)');
          if (!hasPendingLocalEdit) {
            render();
            // ⚠️ إصلاح: ملخص الميزانية (عائد الشهادات/الصناديق) بيقرأ بيانات الاستثمار مباشرة،
            // فلما بيانات الاستثمار تتحدّث من جهاز/تبويب تاني عن طريق Firebase وإحنا فاتحين
            // تبويب "ميزانية" بالفعل، لازم نعيد رسم الملخص برضه، وإلا الأرقام (وصف عائد
            // الصناديق تحديداً) تفضل زي ما كانت وقت آخر مرة اتفتح فيها تبويب الميزانية —
            // حتى لو البيانات الحقيقية اتغيّرت فعلاً (زي سحب صندوق من جهاز تاني).
            if (BG && BG.years && BG.years.length && typeof bgtRender === 'function' &&
                document.querySelector('.tab.active')?.getAttribute('onclick')?.includes('budget')) {
              bgtRender();
            }
          }
        }
      }, () => {
        setFbStatus('📴 بدون إنترنت', '#922b18', '#fdf0ec', '#fecaca');
        if (!fbLoaded) { fbLoaded = true; loadState(); _doPageInit(); }
        try { window._splashMark && window._splashMark('all'); } catch (e) {}
      });

      // ── Firebase للميزانية (budget) ──
      const bgtRef = ref(db, uid + '/budget');
      const _bgtSetImpl = (data) => { const next = JSON.parse(JSON.stringify(data)), base = budgetBase; budgetBase = next; return _trackedSet('bgt', () => _writePart(bgtRef, base, next, 4).catch(e => { budgetBase = base; throw e; })); };
      window._budgetDeferred = budgetDirtyBeforeReady; budgetDirtyBeforeReady = false;

      let _bgtLast = null, _bgtRetry = null;
      window._unsubBudget = onValue(bgtRef, function onBgt(snapshot) {
        _bgtLast = snapshot; clearTimeout(_bgtRetry);
        const data = snapshot.val();
        const _firstBudget = !bgtFbSet;
        if (_firstBudget) bgtFbSet = _bgtSetImpl;
        // نفس المبدأ: تعديل محلي معلّق (لسه بيتبعت) مبيتمسحش بـ snapshot جاي من Firebase
        const hasPendingLocalEdit = !_firstBudget && (budgetPendingCount > 0 || pendingDebouncedBudgetEdit);
        let keptLocal = false;
        if (_firstBudget && data && data.years && _isDirty('bgt')) {
          const local = _readJson(BGT_KEY, null);
          if (!local || !local.years || !local.years.length || _sameData(local.years, data.years)) _clearDirty('bgt');
          else if (confirm('الميزانية: ' + _ASK_UNSYNCED)) {
            _stashLocal('bgt', data, _bgtItemCount(data.years));   // نسخة من السحابة قبل الكتابة فوقها
            bgtLoadFromData(local);
            window._bgtKnownCount = _bgtItemCount(BG.years);
            bgtFbSet(local).catch(() => {});
            window._budgetDeferred = false; keptLocal = true;
          } else if (_stashLocal('bgt', local, _bgtItemCount(local.years))) _clearDirty('bgt');
        }
        if (keptLocal) { /* نسخة الجهاز هي المعتمدة */ }
        else if (data && data.years && data.years.length > 0) {
          if (!hasPendingLocalEdit) {
            try { _vaultRingIfBigger('bgt', { years: BG.years, expCats: BGT_CATS, incCats: BGT_INC_CATS }, data); } catch(e) {}
            if (_firstBudget && window._budgetDeferred) { window._budgetDeferred = false; setTimeout(function(){ toast('ℹ️ اتحمّلت ميزانية السحابة — تعديلات الجهاز قبل الاتصال اتجاهلت لحماية بياناتك'); }, 600); }
            budgetBase = JSON.parse(JSON.stringify(data));
            bgtLoadFromData(data);
            window._bgtKnownCount = _bgtItemCount(BG.years);
            try { localStorage.setItem(BGT_KEY, JSON.stringify({years: BG.years})); } catch(e) {}
          } else {
            _maybeWarnCrossDeviceConflict(data.__lastUpdated, localBudgetVersion);
          }
        } else if (!bgtFbLoaded) {
          bgtLoad();
          if (BG.years.length > 0) {
            bgtFbSet({ years: BG.years }).catch(() => {});
          }
        }
        bgtFbLoaded = true;
        try { window._splashMark && window._splashMark('bgt'); } catch (e) {}
        setBgtStatus('☁️ متزامن', 'var(--accent2)', 'var(--surface)', 'var(--border)');
        // تحديث وصل وإحنا بنحفظ: ما نرميهوش، نطبّقه بعد ما الحفظ يخلص
        if (hasPendingLocalEdit) { _bgtRetry = setTimeout(() => onBgt(_bgtLast), 700); return; }
        if (fbLoaded && typeof updateHeaderStats === 'function') updateHeaderStats();
        if (document.getElementById('page-budget')?.classList.contains('active') || document.querySelector('.tab.active')?.getAttribute('onclick')?.includes('budget')) {
          bgtRender();
        }
      }, () => {
        setBgtStatus('📴 بدون إنترنت', '#922b18', '#fdf0ec', '#fecaca');
        if (!bgtFbLoaded) { bgtFbLoaded = true; bgtLoad(); }
        try { window._splashMark && window._splashMark('all'); } catch (e) {}
      });


      // حالة الاتصال الفعلية بقاعدة البيانات (أدق من navigator.onLine)
      if (window._unsubConn) window._unsubConn();
      window._unsubConn = onValue(ref(db, '.info/connected'), (snap) => {
        const was = window._dbOnline;
        window._dbOnline = snap.val() === true;
        if (window._dbOnline) { if (fbLoaded && !_isDirty('invest')) setFbStatus('☁️ متزامن', 'var(--accent2)'); }
        else if (was) setFbStatus('📴 بدون إنترنت', '#922b18');
      });

      // ══ نسخ احتياطية على Firebase: يومية تلقائي + قبل أي استيراد/استرجاع (آخر 14 يومية و10 يدوية) ══
      // مسارها جنب بياناتك (مش جواها) فالتطبيق مابيقراهاش في الاستخدام العادي ومش بتتخلط بالبيانات الشغالة
      const _snapDate = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const _snapTrim = async () => {
        try {
          const idx = (await get(ref(db, uid + '/_snapIndex'))).val() || {};
          const drop = [];
          [['d_', 14], ['p_', 10]].forEach(([pre, keep]) => {
            const ks = Object.keys(idx).filter(k => k.indexOf(pre) === 0).sort();
            drop.push(...ks.slice(0, Math.max(0, ks.length - keep)));
          });
          for (const k of drop) { await remove(ref(db, uid + '/_snapshots/' + k)); await remove(ref(db, uid + '/_snapIndex/' + k)); }
        } catch (e) {}
      };
      // الـ payload بيتبني فوراً (قبل أي تعديل جاي) والكتابة بتكمّل في الخلفية
      window._snapSave = (label, key) => {
        try {
          if (!Object.keys(state || {}).some(k => /^\d{4}-\d{2}$/.test(k))) return Promise.resolve(false);
          const ready = !_bkBudgetNotReady();
          const p = {
            t: Date.now(), label,
            invest: JSON.parse(JSON.stringify(stateWithoutImages())),
            budget: ready ? JSON.parse(JSON.stringify({ years: BG.years, expCats: BGT_CATS, incCats: BGT_INC_CATS })) : null,
            bCount: ready ? _bgtItemCount(BG.years) : 0
          };
          return set(ref(db, uid + '/_snapshots/' + key), p)
            .then(() => set(ref(db, uid + '/_snapIndex/' + key), { t: p.t, label, bCount: p.bCount, hasBudget: !!p.budget }))
            .then(() => { _snapTrim(); return true; })
            .catch(e => { window._snapLastError = (e && e.code) || String(e); return false; });
        } catch (e) { return Promise.resolve(false); }
      };
      let _snapTries = 0, _snapWarned = false;
      const _snapDaily = async () => {
        const key = 'd_' + _snapDate();
        if (!(fbLoaded && bgtFbLoaded) || _bkBudgetNotReady()) { if (++_snapTries < 40) setTimeout(_snapDaily, 3000); return; }
        try { if ((await get(ref(db, uid + '/_snapIndex/' + key))).exists()) return; } catch (e) {}
        const ok = await window._snapSave('daily', key);
        if (!ok && !_snapWarned) { _snapWarned = true; toast('⚠️ النسخة اليومية على Firebase فشلت (' + (window._snapLastError || 'خطأ') + ') — راجع قواعد Firebase'); }
      };
      setTimeout(_snapDaily, 4000);
      window._snapList = async () => {
        const idx = (await get(ref(db, uid + '/_snapIndex'))).val() || {};
        return Object.keys(idx).map(k => Object.assign({ key: k }, idx[k])).sort((a, b) => b.t - a.t);
      };
      const _snapGet = async (key) => (await get(ref(db, uid + '/_snapshots/' + key))).val();
      window._snapDownload = async (key) => {
        const snap = await _snapGet(key); if (!snap || !snap.invest) { toast('النسخة مش موجودة'); return; }
        const st = JSON.parse(JSON.stringify(snap.invest)); const w = st.__wallets || [], r = st.__reminders || [];
        delete st.__wallets; delete st.__reminders; delete st.__lastUpdated;
        _bkDownload({ app: BACKUP_APP_ID, version: BACKUP_VERSION, exportedAt: new Date(snap.t).toISOString(), data: { state: st, wallets: w, reminders: r, budget: snap.budget || null } }, 'vault-snapshot-' + key + '.json');
      };
      window._snapRestore = async (key) => {
        const snap = await _snapGet(key); if (!snap || !snap.invest) { toast('النسخة مش موجودة'); return; }
        if (!confirm('استرجاع نسخة ' + new Date(snap.t).toLocaleString('ar-EG') + '؟\nهتستبدل الاستثمار' + (snap.budget ? ' والميزانية (' + snap.bCount + ' بند)' : '') + ' الحاليين بالنسخة دي.\n(هتتحفظ نسخة من الوضع الحالي الأول)')) return;
        // مفيش استرجاع قبل ما السيرفر يأكد حفظ نسخة من الوضع الحالي (مهلة 15 ثانية للأوفلاين)
        toast('⏳ بنحفظ نسخة من الوضع الحالي...');
        const saved = await Promise.race([
          window._snapSave('pre-restore', 'p_' + Date.now()),
          new Promise(res => setTimeout(() => res(false), 15000))
        ]);
        // لو مفيش بيانات حالية أصلاً، مفيش حاجة نخاف عليها
        if (!saved && Object.keys(state || {}).some(k => /^\d{4}-\d{2}$/.test(k))) { alert('الاسترجاع اتلغى: مقدرناش نحفظ نسخة من بياناتك الحالية. اتأكد من النت وحاول تاني.'); return; }
        state = snap.invest; try { restoreImages(); } catch (e) {} saveState();
        if (snap.budget && snap.budget.years) { bgtLoadFromData(snap.budget); window._bgtKnownCount = 0; bgtSave(); }
        try { render(); } catch (e) {} try { bgtRender(); } catch (e) {}
        toast('✅ اتسترجعت النسخة'); _bkConfirmCloud();
      };
      // ══ صور الكروت: بتتشفّر على الجهاز (PBKDF2 + AES-GCM) وتترفع في /_images — كلمة السر مابتتحفظش ══
      const _b64 = (buf) => { const a = new Uint8Array(buf); let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(t); };
      const _unb64 = (t) => Uint8Array.from(atob(t), c => c.charCodeAt(0));
      const _imgKey = async (pass, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
        await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const _imgOpen = async (box, pass) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: _unb64(box.iv) }, await _imgKey(pass, _unb64(box.salt)), _unb64(box.data))));
      const _imgLocal = () => {
        const out = {};
        Object.keys(state || {}).filter(m => /^\d{4}-\d{2}$/.test(m)).forEach(m => ((state[m] && state[m].visa) || []).forEach(v => {
          if (v && (v.imgFront || v.imgBack)) out[m + '|' + v.name] = { f: v.imgFront || '', b: v.imgBack || '' };
        }));
        return out;
      };
      const _askPass = (title, twice) => new Promise(res => {
        const w = document.createElement('div'); w.className = 'modal-overlay open';
        const inp = 'type="password" autocomplete="off" style="width:100%;margin-bottom:8px;padding:10px"';
        w.innerHTML = '<div class="modal-box" dir="rtl" style="max-width:420px"><div class="modal-title">' + title + '</div><input id="imgP1" placeholder="كلمة سر الصور (8 حروف على الأقل)" ' + inp + '>' +
          (twice ? '<input id="imgP2" placeholder="اكتبها تاني" ' + inp + '><div class="cc-sub">لو نسيتها، الصور اللي على السحابة مش هترجع.</div>' : '') +
          '<div class="modal-btns"><button class="hbtn" id="imgOk">تمام</button><button class="hbtn" id="imgNo">إلغاء</button></div></div>';
        document.body.appendChild(w);
        const done = (v) => { w.remove(); res(v); };
        w.querySelector('#imgNo').onclick = () => done(null);
        w.querySelector('#imgOk').onclick = () => {
          const a = w.querySelector('#imgP1').value;
          if (a.length < 8) { toast('كلمة السر قصيرة'); return; }
          if (twice && a !== w.querySelector('#imgP2').value) { toast('الكلمتين مش زي بعض'); return; }
          done(a);
        };
      });
      // مزامنة تلقائية: المفتاح (مش كلمة السر) بيتحفظ على الجهاز في IndexedDB ومايتقريش من الكود
      const _keyDb = (mode, val) => new Promise((res, rej) => {
        const o = indexedDB.open('vaultImgKey', 1);
        o.onupgradeneeded = () => o.result.createObjectStore('k');
        o.onerror = () => rej(o.error);
        o.onsuccess = () => {
          const st = o.result.transaction('k', mode).objectStore('k');
          const r = mode === 'readwrite' ? st.put(val, uid) : st.get(uid);
          r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        };
      });
      let _imgBusy = false, _imgAgain = false, _imgSkip = false;
      window._imgSync = async (manual) => {
        if (_imgBusy) { _imgAgain = true; return; }
        _imgBusy = true;
        try {
          if (manual) _imgSkip = false;
          const box = (await get(ref(db, uid + '/_images'))).val();
          const pend = _readJson('vaultImgPending', {});
          if (!box && !Object.keys(_imgLocal()).length) return;
          let saved = null; try { saved = await _keyDb('readonly'); } catch (e) {}
          let all = null;
          if (saved && box && saved.salt === box.salt) {
            try { all = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: _unb64(box.iv) }, saved.key, _unb64(box.data)))); } catch (e) { saved = null; }
          } else if (box) saved = null;
          if (!saved) {
            if (_imgSkip) return;
            const pass = await _askPass('🔒 مزامنة صور الكروت', !box);
            if (!pass) { _imgSkip = true; return; }
            const salt = box ? _unb64(box.salt) : crypto.getRandomValues(new Uint8Array(16));
            if (box) { try { all = await _imgOpen(box, pass); } catch (e) { _imgSkip = true; alert('كلمة السر غلط. حدّث الصفحة وحاول تاني.'); return; } }
            saved = { key: await _imgKey(pass, salt), salt: _b64(salt) };
            try { await _keyDb('readwrite', saved); } catch (e) {}
          }
          all = all || {};
          let upload = false, got = false;
          Object.keys(state || {}).filter(m => /^\d{4}-\d{2}$/.test(m)).forEach(m => ((state[m] && state[m].visa) || []).forEach(v => {
            if (!v) return;
            const k = m + '|' + v.name;
            [['f', 'imgFront'], ['b', 'imgBack']].forEach(([side, field]) => {
              const cloud = all[k] && all[k][side], mine = v[field] || '';
              // تعديل عملته على الجهاز ده (رفع أو حذف) هو اللي يكسب، غير كده السحابة
              if (pend[k + '|' + side] || (cloud === undefined && mine)) {
                if (cloud !== mine) { all[k] = all[k] || {}; all[k][side] = mine; upload = true; }
              } else if (cloud !== undefined && cloud !== mine) { v[field] = cloud; got = true; }
            });
          }));
          if (got) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} try { render(); } catch (e) {} }
          if (upload) {
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const data = _b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, saved.key, new TextEncoder().encode(JSON.stringify(all))));
            if (data.length > 9000000) { alert('حجم الصور كبير على الرفع. قلّل عدد الصور.'); return; }
            await set(ref(db, uid + '/_images'), { t: Date.now(), salt: saved.salt, iv: _b64(iv), data });
          }
          const now = _readJson('vaultImgPending', {});
          Object.keys(pend).forEach(k => { if (now[k] === pend[k]) delete now[k]; });
          localStorage.setItem('vaultImgPending', JSON.stringify(now));
          if (manual || upload || got) toast('✅ صور الكروت متزامنة');
        } catch (e) { if (manual || (e && e.code)) toast('⚠️ صور الكروت ما اتزامنتش: ' + ((e && e.code) || e)); }
        finally { _imgBusy = false; if (_imgAgain) { _imgAgain = false; window._imgSync(); } }
      };
      let _imgTries = 0;
      const _imgStart = () => { if (!fbLoaded) { if (++_imgTries < 40) setTimeout(_imgStart, 3000); return; } window._imgSync(); };
      setTimeout(_imgStart, 10000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden && fbLoaded) window._imgSync(); });
      window.snapOpen = async () => {
        let list = []; try { list = await window._snapList(); } catch (e) { toast('⚠️ مقدرتش أقرا النسخ: ' + ((e && e.code) || e)); return; }
        const old = document.getElementById('snapModal'); if (old) old.remove();
        const w = document.createElement('div'); w.id = 'snapModal'; w.className = 'modal-overlay open';
        const lbl = { daily: 'يومية', 'pre-import': 'قبل استيراد', 'pre-restore': 'قبل استرجاع' };
        w.innerHTML = '<div class="modal-box" dir="rtl" style="max-width:520px;max-height:90vh;overflow:auto">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><div class="modal-title" style="margin:0">🗂️ النسخ الاحتياطية</div><button id="snapClose" class="hdr-dropdown-close">✕</button></div>' +
          '<div class="modal-btns" style="margin-bottom:12px"><button class="hbtn" onclick="window._imgSync(true)">🔄 مزامنة صور الكروت</button></div>' +
          (list.length ? list.map(x => '<div class="item-card fin-st" style="--st:' + FIN_ST.info + ';margin-bottom:10px"><div class="cc-head"><div class="cc-head-main"><div class="cc-title">' + new Date(x.t).toLocaleString('ar-EG') + '</div><div class="cc-sub"><span class="badge badge-partial">' + (lbl[x.label] || x.label) + '</span> ' + (x.hasBudget ? x.bCount + ' بند ميزانية' : 'من غير ميزانية') + '</div></div></div><div class="modal-btns"><button class="hbtn" data-dl="' + x.key + '">⬇ تنزيل</button><button class="hbtn" data-rs="' + x.key + '">↩ استرجاع</button></div></div>').join('') : '<div class="cc-sub">لسه مفيش نسخ. أول نسخة بتتعمل تلقائي أول مرة تفتح التطبيق كل يوم.</div>') + '</div>';
        document.body.appendChild(w);
        w.addEventListener('click', ev => {
          const t = ev.target;
          if (t === w || t.id === 'snapClose') { w.remove(); return; }
          if (t.dataset && t.dataset.dl) window._snapDownload(t.dataset.dl);
          if (t.dataset && t.dataset.rs) { w.remove(); window._snapRestore(t.dataset.rs); }
        });
      };
      { let n = 0; const iv = setInterval(() => { if (window._hdrExtraBtn('snapBtn', 'النسخ الاحتياطية', '<rect x="2" y="3" width="20" height="5" rx="1.5"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>', 'نسخ', () => window.snapOpen()) || ++n > 20) clearInterval(iv); }, 400); }
    }); // end onAuthStateChanged

  } catch(e) {
    // Firebase فشل كلياً — استخدم localStorage
    setFbStatus('💾 محلي فقط', '#8b6020', '#fdf5e6', '#e8c87a');
    setBgtStatus('💾 محلي فقط', '#8b6020', '#fdf5e6', '#e8c87a');
    loadState();
    if (!bgtFbLoaded) { bgtFbLoaded = true; bgtLoad(); }
    _doPageInit();
    try { window._splashMark && window._splashMark('all'); } catch (e) {}
  }
})();

// ── وضع "بدون حساب": كل البيانات في localStorage على الجهاز، من غير Firebase ولا Gmail ──
function _enterLocalMode() {
  try { localStorage.setItem('localOnlyMode', '1'); } catch (e) {}
  hideGoogleAuthScreen();
  setFbStatus('💾 محلي فقط', '#8b6020', '#fdf5e6', '#e8c87a');
  setBgtStatus('💾 محلي فقط', '#8b6020', '#fdf5e6', '#e8c87a');
  loadState();
  if (!bgtFbLoaded) { bgtFbLoaded = true; bgtLoad(); }
  try { window._splashMark && window._splashMark('all'); } catch (e) {}
  const actionsDiv = document.querySelector('.header-actions');
  if (actionsDiv && !document.getElementById('linkAccountBtn')) {
    const btn = document.createElement('button');
    btn.id = 'linkAccountBtn'; btn.className = 'hbtn';
    btn.title = 'ربط حساب Google للمزامنة';
    btn.innerHTML = '🔑<span class="hbtn-text"> ربط حساب</span>';
    btn.onclick = () => { if (confirm('تفعيل تسجيل الدخول بـ Google؟ (بياناتك المحلية هتفضل زي ما هي)')) { localStorage.removeItem('localOnlyMode'); location.reload(); } };
    actionsDiv.insertBefore(btn, actionsDiv.firstChild);
  }
  if (!fbLoaded) { fbLoaded = true; _doPageInit(); }
}

// تبويب العروض اتلغى: بنمسح بياناته من كل الشهور. بعد ما بيانات السحابة توصل بس، عشان ما نكتبش نسخة جهاز قديمة فوقها
function _purgeOffers() {
  if (!fbSet && !localStorage.getItem('localOnlyMode')) return;
  let changed = false;
  Object.keys(state).filter(k => /^\d{4}-\d{2}$/.test(k)).forEach(k => {
    const m = state[k]; if (!m) return;
    if (m.offers && Object.keys(m.offers).length) { m.offers = []; changed = true; }
    if (m.offerPoints) { delete m.offerPoints; changed = true; }
  });
  if (changed) saveState();
}
function _doPageInit() {
  _purgeOffers();
  setTimeout(_stmtAutoOpen, 0);
  // أول استدعاء: تهيئة كاملة. الاستدعاء التاني (لما Firebase يرد بعد العرض الفوري من الجهاز): تحديث فقط
  if (window._pageInitDone) {
    try {
      if (!currentMonth || !state[currentMonth]) {
        const _sm = localStorage.getItem('activeMonth');
        if (_sm && state[_sm]) { currentMonth = _sm; ensureMonth(); } else { initMonths(); }
      } else { ensureMonth(); }
      loadWallets(); loadReminders(); updateDueNotifBadge(); _refreshRemindersUI(); render();
      if (typeof updateHeaderStats === 'function') updateHeaderStats();
      if (BG && BG.years && BG.years.length && typeof bgtRender === 'function' &&
          document.querySelector('.tab.active')?.getAttribute('onclick')?.includes('budget')) bgtRender();
    } catch (e) { console.warn('[init refresh]', e); }
    return;
  }
  window._pageInitDone = true;
  try { _doPageInitFull(); } finally { try { window._splashMark && window._splashMark('page'); } catch (e) {} }
}
function _doPageInitFull() {
  // تأكد إن currentMonth محدد صح
  if (!currentMonth) initMonths();
  const savedMonth = localStorage.getItem('activeMonth');
  if (savedMonth && state[savedMonth]) { currentMonth = savedMonth; ensureMonth(); }
  else if (!currentMonth || !state[currentMonth]) { initMonths(); }
  // تحميل المحافظ العامة
  loadWallets();
  loadReminders();
  updateDueNotifBadge();
  _refreshRemindersUI();
  render();
  // لو الميزانية من Firebase لسه بتتحمل، نعيد تحديث الهيدر لما تجهز
  if (!bgtFbLoaded) {
    const _retryHeader = setInterval(() => {
      if (bgtFbLoaded) {
        clearInterval(_retryHeader);
        if (typeof updateHeaderStats === 'function') updateHeaderStats();
      }
    }, 200);
    setTimeout(() => clearInterval(_retryHeader), 8000);
  }
  setupStickyBarScroll();
  updateStickyBars();
  setTimeout(() => { if (window._stickyBarCheck) window._stickyBarCheck(); }, 100);
  const savedPage = localStorage.getItem('activePage');
  if (savedPage && savedPage !== 'overview') {
    if (savedPage === 'budget-analytics') {
      const budgetTab = document.querySelector(`.tab[onclick="showPage('budget-analytics',this)"]`);
      if (budgetTab) showPage('budget-analytics', budgetTab);
      else { const bt = document.querySelector(`.tab[onclick="showPage('budget',this)"]`); if (bt) showPage('budget', bt); }
    } else {
      const tab = document.querySelector(`.tab[onclick="showPage('${savedPage}',this)"]`);
      if (tab) showPage(savedPage, tab);
    }
  } else if (savedPage === 'overview') {
    const ovTab = document.querySelector(`.tab[onclick="showPage('overview',this)"]`);
    if (ovTab) showPage('overview', ovTab);
    else setTimeout(() => smartStatsRender(false), 300);
  } else {
    const budgetTab = document.querySelector(`.tab[onclick="showPage('budget',this)"]`);
    if (budgetTab) showPage('budget', budgetTab);
    else {
      const visaTab = document.querySelector(`.tab[onclick="showPage('visa',this)"]`);
      if (visaTab) showPage('visa', visaTab);
    }
  }
}

// الهيدر: شلنا زر "ملخص"، وزر "عوائد" اندمج جوه "الشهور والعوائد"
(function () { const st = document.createElement('style'); st.textContent = '#glanceDropWrap, #certPayBtn { display: none !important; }'; (document.head || document.documentElement).appendChild(st); })();

// كارت الفيزا المفتوح: شبكة عمودين + الإعدادات الثانوية في قسم قابل للطي
(function () { const st = document.createElement('style'); st.textContent =
'.vc-grid,.vc-more{grid-column:1/-1}.vc-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 10px;margin:4px 0 8px;flex:0 0 100%;width:100%;box-sizing:border-box}' +
'.vc-f{display:flex;flex-direction:column;gap:3px;min-width:0}.vc-f>span{font-size:.72rem;font-weight:700;color:var(--muted);line-height:1.25}' +
'.vc-f .cell-input{width:100%;max-width:none;box-sizing:border-box;padding:6px 9px;height:36px}' +
'.vc-more{flex:0 0 100%;width:100%;box-sizing:border-box;margin:4px 0 8px;border:1px solid var(--border2);border-radius:10px;padding:0 10px;background:var(--bg)}' +
'.vc-more>summary{cursor:pointer;font-weight:700;font-size:.78rem;color:var(--text2);padding:8px 0;list-style:none}.vc-more>summary::-webkit-details-marker{display:none}' +
'.vc-more[open]>summary{border-bottom:1px solid var(--border);margin-bottom:6px}' +
'#visaGrid .cc-body-inner .cc-row{margin-bottom:6px}' +
'@media(min-width:900px){#visaGrid .cc-body-inner{max-width:560px}}';
(document.head || document.documentElement).appendChild(st); })();

// ميزانيتي: القائمة الجانبية اتشالت (الشهور فوق كفاية) — الخيارات في الشريط العلوي + إضافة سنة بس
(function () { const st = document.createElement('style'); st.textContent =
'#bgtSidebar,#bgtSidebarBackdrop,#bgtMobMenuBtn{display:none!important}' +
'.bgt-app{display:block!important}.bgt-main{width:100%}' +
'.bgt-ms-spacer{flex:1 1 auto}' +
'.bgt-ms-act{font-family:inherit;font-size:.74rem;font-weight:800;padding:5px 12px;border-radius:999px;border:1px solid var(--border2,var(--border));background:var(--surface);color:var(--text2);cursor:pointer;white-space:nowrap;display:inline-block!important}' +
'.bgt-ms-act.primary{background:var(--accent);border-color:var(--accent);color:#fff}' +
'.bgt-ms-top{flex-wrap:wrap}.bgt-ms-menuwrap{position:relative}' +
'.bgt-ms-menu{position:absolute;top:calc(100% + 6px);inset-inline-end:0;z-index:50;flex-direction:column;min-width:190px;background:var(--surface);border:1px solid var(--border2,var(--border));border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.18);padding:6px}' +
'.bgt-ms-menu button{font-family:inherit;font-size:.8rem;font-weight:700;text-align:start;padding:9px 10px;border:0;background:transparent;color:var(--text);border-radius:8px;cursor:pointer}.bgt-ms-menu button:hover{background:var(--bg)}';
(document.head || document.documentElement).appendChild(st); })();

// ── السلف (فلوس ليا عند صحابي) — state.__lent ──
function _lentList() { if (!Array.isArray(state.__lent)) state.__lent = []; return state.__lent; }
function _lentTotals(list) {
  const sum = owe => list.filter(x => (x.dir === 'عليا') === owe).reduce((a, x) => a + Number(x.amount), 0);
  return `ليا ${sum(false).toLocaleString('en')} • عليا ${sum(true).toLocaleString('en')}`;
}
function renderLent() {
  const box = document.getElementById('lentList'); if (!box) return;
  const list = Array.isArray(state.__lent) ? state.__lent : [];
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  box.innerHTML = list.map(x => {
    const n = Math.max(0, Math.round((day(new Date()) - day(new Date(x.date + 'T00:00'))) / 86400000));
    return `<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--border)">
      <div style="flex:1"><b>${esc(x.name)}</b> <span style="font-size:12px;color:${x.dir === 'عليا' ? '#e06c55' : '#4caf7d'}">${x.dir === 'عليا' ? 'عليا' : 'ليا'}</span><div style="font-size:12px;opacity:.7">${x.date}</div></div>
      <b>${Number(x.amount).toLocaleString('en')} ج</b>
      <span style="font-size:12px;color:${n >= 30 ? '#e06c55' : 'inherit'}">⏱ ${n} يوم</span>
      <button type="button" onclick="doneLent(${Number(x.id)})" style="border:1px solid var(--border);border-radius:8px;background:none;color:inherit;padding:6px 10px">✓ ${x.dir === 'عليا' ? 'سددت' : 'رجّع'}</button></div>`;
  }).join('');
  document.getElementById('lentTotal').textContent = _lentTotals(list);
}
function addLent() {
  const n = document.getElementById('lentName'), a = document.getElementById('lentAmt');
  const name = n.value.trim(), amount = parseFloat(a.value);
  if (!name || !(amount > 0)) { toast('اكتب الاسم والمبلغ'); return; }
  const d = new Date(), p = v => String(v).padStart(2, '0');
  _lentList().unshift({ id: Date.now(), name, amount, dir: document.getElementById('lentDir').value, date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` });
  n.value = a.value = ''; saveState(); renderLent();
}
function doneLent(id) {
  const x = _lentList().find(v => v.id === id);
  if (!x || !confirm((x.dir === 'عليا' ? `سددت ${x.amount} ج لـ ${x.name}؟` : `${x.name} رجّع ${x.amount} ج؟`) + ' هتتشال من القايمة.')) return;
  state.__lent = state.__lent.filter(v => v.id !== id); saveState(); renderLent();
}
// العدّاد بيتحدث مع فتح الصفحة ووصول البيانات
document.addEventListener('click', e => { if (e.target.closest('[data-page="debts"]')) setTimeout(renderLent, 0); });
setInterval(() => { const p = document.getElementById('page-debts'); if (p && p.classList.contains('active')) renderLent(); }, 3000);
function _lentHtml() {
  const list = Array.isArray(state.__lent) ? state.__lent : []; if (!list.length) return '';
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const td = 'style="border:1px solid #ccc;padding:6px;text-align:center"';
  const rows = list.map(x => `<tr><td ${td}>${x.dir === 'عليا' ? 'عليا' : 'ليا'}</td><td ${td}>${esc(x.name)}</td><td ${td}>${Number(x.amount)}</td><td ${td}>${esc(x.date)}</td><td ${td}>${Math.max(0, Math.floor((Date.now() - new Date(x.date + 'T00:00')) / 86400000))}</td></tr>`).join('');
  return `<h3>🤝 السلف — ${_lentTotals(list)}</h3><table style="width:100%;border-collapse:collapse"><tr><th ${td}>ليا/عليا</th><th ${td}>الاسم</th><th ${td}>المبلغ</th><th ${td}>التاريخ</th><th ${td}>عدد الأيام</th></tr>${rows}</table>`;
}

// الضغط في أي مكان في خانة التاريخ (أو على الإطار وعنوان "التاريخ:") يفتح التقويم على طول
document.addEventListener('click', e => {
  const t = e.target;
  if (!t || !t.closest) return;
  let inp = t.closest('input[type="date"], input[type="month"]');
  if (!inp) {
    const box = t.parentElement && (t.matches('label') ? t.parentElement : t);
    const found = box ? box.querySelectorAll(':scope > input[type="date"], :scope > input[type="month"]') : [];
    if (found.length === 1) inp = found[0];
  }
  if (!inp || inp.disabled || inp.readOnly || !inp.showPicker) return;
  try { inp.showPicker(); } catch (_) {}
});

// ═══ تصدير المواعيد والتذكيرات لملف تقويم (.ics) ═══
function buildVaultIcs() {
  const d = getData(), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const p = n => String(n).padStart(2, '0');
  const ymd = x => x.getFullYear() + p(x.getMonth() + 1) + p(x.getDate());
  const at = key => new Date(key + 'T00:00:00');
  const esc = s => String(s || '').replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vault//AR', 'CALSCALE:GREGORIAN'];
  const add = (uid, date, title, rule, early) => {
    if (date < today && !rule) return;
    out.push('BEGIN:VEVENT', 'UID:' + uid + '@vault', 'DTSTAMP:' + stamp, 'DTSTART:' + ymd(date) + 'T090000', 'DURATION:PT15M', 'SUMMARY:' + esc(title));
    if (rule) out.push('RRULE:' + rule);
    const alarm = t => out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:' + t, 'END:VALARM');
    alarm('PT0S');
    if (early) { // تنبيه في آخر يوم عمل قبل الميعاد
      const w = new Date(date); let n = 0;
      do { w.setDate(w.getDate() - 1); n++; } while (!_isWorkDay(w) && n < 10);
      alarm('-P' + n + 'D');
    }
    out.push('END:VEVENT');
  };
  const monthDay = (k, day) => { const f = new Date(today.getFullYear(), today.getMonth() + k, 1);
    return new Date(f.getFullYear(), f.getMonth(), Math.min(day, new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate())); };

  (d.debts || []).forEach((x, i) => {
    const day = parseInt(x.dueDay); if (!day || x.paid) return;
    const monthly = parseNum(x.monthly);
    let rem = getDebtTotal(x) > 0 ? getDebtRemaining(x) : Infinity;
    for (let k = 0; k < 12 && rem > DEBT_EPS; k++) {
      const due = monthDay(k, day);
      if (due < today || isDebtMonthPaid(x, _monthKeyOf(due))) continue;
      add('debt-' + i + '-' + ymd(due), due, 'قسط ' + (x.name || ''), null, true);
      if (monthly > 0) rem -= monthly;
    }
  });
  (d.visa || []).forEach((v, i) => {
    const day = parseInt(v.dueDay);
    if (day) for (let k = 0; k < 12; k++) { const due = monthDay(k, day); add('visa-' + i + '-' + ymd(due), due, 'سداد فيزا ' + (v.name || ''), null, true); }
    const ren = parseNum(v.renewFee) > 0 ? _visaNextRenewal(v) : null;
    if (ren) { const r = new Date(today); r.setDate(r.getDate() + ren.daysUntil); add('renew-' + i + '-' + ymd(r), r, 'تجديد فيزا ' + (v.name || ''), null, true); }
  });
  (customReminders || []).forEach(r => {
    if (!r || r.active === false) return;
    const uid = 'rem-' + r.id;
    if (r.type === 'once') { if (!r.done && r.date) add(uid, at(r.date), r.text); }
    else if (r.type === 'weekly') { const st = _weeklyReminderStatus(r), s = new Date(today); s.setDate(s.getDate() + st.daysLeft); add(uid, s, r.text, 'FREQ=WEEKLY'); }
    else if (r.type === 'recurring') { const st = _recurringReminderStatus(r); const s = at(st.nextDueKey); add(uid, s < today ? today : s, r.text, 'FREQ=DAILY;INTERVAL=' + st.interval); }
    else if (r.type === 'monthly') {
      const st = _monthlyReminderStatus(r);
      const days = st.day > 28 ? 'BYMONTHDAY=' + Array.from({ length: st.day - 27 }, (_, i) => 28 + i).join(',') + ';BYSETPOS=-1' : 'BYMONTHDAY=' + st.day;
      add(uid, at(st.nextDueKey), r.text, 'FREQ=MONTHLY;INTERVAL=' + st.every + ';' + days);
    } else if (r.type === 'daily') {
      const st = _dailyReminderStatus(r); const left = st.remaining;
      if (!st.finished && left > 0) { const s = new Date(today); if (st.doneToday) s.setDate(s.getDate() + 1); add(uid, s, r.text, 'FREQ=DAILY;COUNT=' + left); }
    }
  });
  out.push('END:VCALENDAR');
  return out.join('\r\n');
}
function downloadVaultIcs() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildVaultIcs()], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'vault-reminders.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
{
  const list = document.getElementById('pgRemindersList');
  if (list) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '📅 تصدير للتقويم';
    b.style.cssText = 'display:block;width:100%;margin:0 0 12px;padding:12px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer';
    b.onclick = downloadVaultIcs;
    list.before(b);
  }
}
