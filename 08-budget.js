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

