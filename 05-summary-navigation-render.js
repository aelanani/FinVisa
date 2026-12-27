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

