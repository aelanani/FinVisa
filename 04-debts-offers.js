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

