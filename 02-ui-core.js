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
function _visaDueNextDate(day, today) {
  let m = today.getMonth(), y = today.getFullYear();
  if (day <= today.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } }
  return new Date(y, m, day);
}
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
        const _nd = _visaDueNextDate(dueDayNum, _todayD);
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

