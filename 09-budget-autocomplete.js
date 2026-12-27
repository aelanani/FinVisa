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

