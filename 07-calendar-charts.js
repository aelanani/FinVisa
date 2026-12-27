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
      g.type === it.type && g.done === it.done && g.dueKey === it.dueKey &&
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
    items.push({ name: (v.name || 'بطاقة') + ' — تجديد سنوي', groupKey: 'visa-renew-' + vIdx, type: '🔄 تجديد الفيزا', day: ren.target.getDate(), amount: parseNum(v.renewFee), done: false, isIncome: false, isYearly: true, yearlyDaysUntil: ren.daysUntil, yearlyWeekday: ren.weekday });
  });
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
    if (it.nextMode) { overdue = false; daysUntil = Math.round((_visaDueNextDate(it.day, today) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000); }
    it.daysUntil = it.isYearly ? it.yearlyDaysUntil : daysUntil;
    it.overdue = it.isYearly ? false : overdue;
    if (it.type === '💳 فيزا' && it.overdue) it.daysLate = todayDay - it.day;
    if (it.type === '💳 فيزا') {   // بعد ما يوم الاستحقاق فات (متأخر) أيام العمل بتتصفّر
      it.alertDays = parseInt(((d.visa || [])[it.visaIdx] || {}).alertDays) || 3;
      it.businessDaysUntil = it.overdue ? 0 : _businessDaysBetween(new Date(today.getFullYear(), today.getMonth(), today.getDate()), it.nextMode ? _visaDueNextDate(it.day, today) : new Date(today.getFullYear(), today.getMonth() + (it.day < todayDay ? 1 : 0), it.day));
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

