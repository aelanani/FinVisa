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
function _stockCalc(k) {
  const st = _stockStore();
  const prevKeys = Object.keys(st).filter(x => /^\d{4}-\d{2}$/.test(x) && x < k && _stockEnd(x) !== null).sort();
  const start = prevKeys.length ? _stockEnd(prevKeys[prevKeys.length - 1]) : 0;
  const dep = _stockDeps(k).reduce((a, d) => a + parseNum(d.amt), 0);
  const end = _stockEnd(k);
  const base = start + dep;
  const pl = end === null ? null : end - base;
  return { start, dep, end, pl, pct: (pl !== null && base > 0) ? pl / base * 100 : null };
}
function _stockMonthLabel(k) { const [y, m] = k.split('-'); return (typeof ARABIC_MONTHS !== 'undefined' ? ARABIC_MONTHS[parseInt(m) - 1] : m) + ' ' + y; }
function _stockShift(k, d) { let [y, m] = k.split('-').map(Number); m += d; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y + '-' + String(m).padStart(2, '0'); }
function stockNav(d) { _stockMonth = _stockShift(_stockMonth || currentMonth, d); renderStock(); }
function stockAddDep(sign) {
  const k = _stockMonth || currentMonth;
  const a = document.getElementById('stockAmt'), n = document.getElementById('stockNote');
  const v = parseNum(a && a.value); if (!v) { toast('اكتب المبلغ'); return; }
  const st = _stockStore(); if (!st[k]) st[k] = { dep: [], end: '' }; if (!Array.isArray(st[k].dep)) st[k].dep = [];
  const stamp = _nowStamp();
  st[k].dep.push({ amt: sign * Math.abs(v), note: (n && n.value || '').trim(), date: stamp.date });
  autoSave(); renderStock(); toast(sign > 0 ? '✅ تم تسجيل الإيداع' : '✅ تم تسجيل السحب');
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
    const h = _stockCalc(x); if (h.end === null && !h.dep) return '';
    return '<tr' + (x === k ? ' class="cur"' : '') + ' onclick="_stockMonth=\'' + x + '\';renderStock()"><td>' + _stockMonthLabel(x) + '</td><td>' + fmt(Math.round(h.start)) + '</td><td>' + _stockMoney(h.dep, true) + '</td><td>' + (h.end === null ? '—' : fmt(Math.round(h.end))) + '</td><td style="color:' + col(h.pl) + ';font-weight:800">' + (h.pl === null ? '—' : _stockMoney(h.pl, true) + (h.pct !== null ? ' <small>(' + (h.pct >= 0 ? '+' : '') + h.pct.toFixed(1) + '%)</small>' : '')) + '</td></tr>';
  }).join('');
  const allK = _stockKeys(); let totPL = 0, totDep = 0, lastEnd = null;
  allK.forEach(x => { const h = _stockCalc(x); if (h.pl !== null) totPL += h.pl; totDep += h.dep; if (h.end !== null) lastEnd = h.end; });
  card.innerHTML =
    '<div class="stock-head"><div class="stock-title">💹 محفظة البورصة</div>' +
    '<div class="stock-nav"><button type="button" onclick="stockNav(-1)" aria-label="الشهر السابق">›</button><b>' + _stockMonthLabel(k) + '</b><button type="button" onclick="stockNav(1)" aria-label="الشهر التالي">‹</button></div></div>' +
    '<div class="stock-tiles">' +
      '<div class="stock-tile"><span>أول الشهر</span><b>' + fmt(Math.round(c.start)) + '</b></div>' +
      '<div class="stock-tile"><span>صافي الإيداعات</span><b>' + _stockMoney(c.dep, true) + '</b></div>' +
      '<div class="stock-tile stock-pl" style="--c:' + col(c.pl) + '"><span>' + (c.pl === null ? 'ربح/خسارة الشهر' : c.pl >= 0 ? '📈 ربح الشهر' : '📉 خسارة الشهر') + '</span><b>' + (c.pl === null ? 'اكتب قيمة آخر الشهر' : _stockMoney(c.pl, true) + (c.pct !== null ? ' <small>(' + (c.pct >= 0 ? '+' : '') + c.pct.toFixed(1) + '%)</small>' : '')) + '</b></div>' +
    '</div>' +
    '<div class="stock-form"><label class="stock-f"><span>💰 قيمة المحفظة آخر الشهر</span><input class="cell-input" type="number" lang="en" inputmode="decimal" value="' + (c.end === null ? '' : c.end) + '" placeholder="مثال: 120000" onchange="stockSetEnd(this.value)"></label></div>' +
    '<div class="stock-form"><label class="stock-f" style="flex:1 1 130px"><span>مبلغ داخل المحفظة</span><input id="stockAmt" class="cell-input" type="number" lang="en" inputmode="decimal" placeholder="مثال: 100000" onkeydown="if(event.key===\'Enter\')stockAddDep(1)"></label>' +
    '<label class="stock-f" style="flex:1 1 120px"><span>البيان (اختياري)</span><input id="stockNote" class="cell-input" placeholder="مثال: إيداع من الراتب" onkeydown="if(event.key===\'Enter\')stockAddDep(1)"></label>' +
    '<div class="stock-btns"><button type="button" class="vq-add" onclick="stockAddDep(1)">+ إيداع</button><button type="button" class="stock-wd" onclick="stockAddDep(-1)">− سحب</button></div></div>' +
    (deps.length ? '<div class="stock-deps">' + deps.map((d, i) => '<div class="stock-dep"><span>' + (parseNum(d.amt) >= 0 ? '⬆️ إيداع' : '⬇️ سحب') + (d.note ? ' · ' + esc(d.note) : '') + '<small> · ' + esc(d.date || '') + '</small></span><b style="color:' + (parseNum(d.amt) >= 0 ? 'var(--accent2)' : 'var(--danger)') + '">' + _stockMoney(parseNum(d.amt), true) + '</b><button type="button" onclick="stockDelDep(' + i + ')" aria-label="حذف">×</button></div>').join('') + '</div>' : '') +
    (hist ? '<div class="stock-hist"><div class="stock-hist-title">السجل الشهري <span>· إجمالي المودع ' + _stockMoney(totDep, false) + ' · إجمالي الربح/الخسارة <b style="color:' + col(totPL) + '">' + _stockMoney(totPL, true) + '</b>' + (lastEnd !== null ? ' · القيمة الحالية ' + fmt(Math.round(lastEnd)) : '') + '</span></div><div class="stock-tbl-wrap"><table class="stock-tbl"><thead><tr><th>الشهر</th><th>أول الشهر</th><th>إيداعات</th><th>آخر الشهر</th><th>ربح/خسارة</th></tr></thead><tbody>' + hist + '</tbody></table></div></div>' : '');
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

