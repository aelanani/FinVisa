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
  return _bdText(it.businessDaysUntil);
}
function _fzTitle(it) { return it.fz && it.fz.level !== 'done' ? remT('fz_tip', { p: Math.round(it.fz.u * 100) }) : ''; }

function renderDueDropdownContent() {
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
    const dueDateObj = _visaNextDueMode(v) ? _visaDueNextDate(day, today) : new Date(dueYear, dueMonth, day);
    const businessDaysUntil = _businessDaysBetween(todayMidnight0, dueDateObj);
    items.push({ name: v.name || 'بطاقة', groupKey: v.name || 'بطاقة', type: '💳 فيزا', day, amount: rem, done, isIncome: false, visaIdx: vIdx, businessDaysUntil, alertDays: parseInt(v.alertDays) || 3, nextMode: _visaNextDueMode(v) });
  });
  d.visa.forEach((v, vIdx) => {
    if (parseNum(v.renewFee) <= 0) return;
    const ren = _visaNextRenewal(v);
    if (!ren) return;
    items.push({ name: (v.name || 'بطاقة') + ' — تجديد سنوي', groupKey: 'visa-renew-' + vIdx, type: '🔄 تجديد الفيزا', day: ren.target.getDate(), amount: parseNum(v.renewFee), done: false, isIncome: false, isYearly: true, yearlyDaysUntil: ren.daysUntil, yearlyWeekday: ren.weekday });
  });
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
      if (it.nextMode) { overdue = false; du = Math.round((_visaDueNextDate(it.day, today) - todayMidnight0) / 86400000); }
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
      const bdays = overdue ? 0 : _businessDaysBetween(todayMidnight0b, _nm ? _visaDueNextDate(day, today) : new Date(today.getFullYear(), today.getMonth(), day));
      items.push({ day, done, type: 'visa', name: v.name || 'بطاقة', businessDaysUntil: bdays, alertDays: parseInt(v.alertDays) || 3, overdue, daysLate: overdue ? todayDay - day : 0, amount: _r2(req - paid) });
    }
  });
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

