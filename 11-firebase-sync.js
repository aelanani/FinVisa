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

      window._unsubBudget = onValue(bgtRef, (snapshot) => {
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
        if (hasPendingLocalEdit) return;
        if (fbLoaded && typeof updateHeaderStats === 'function') updateHeaderStats();
        if (document.querySelector('.tab.active')?.getAttribute('onclick')?.includes('budget')) {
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

function _doPageInit() {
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
