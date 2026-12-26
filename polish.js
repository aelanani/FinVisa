/* polish.js — يبدّل الإيموجي الملوّنة بأيقونات خطّية موحّدة (نفس السُمك والأسلوب واللون).
   - النص الأصلي بيفضل جوه span مخفي (.pl-t) فأي كود بيقرا textContent ميتأثرش.
   - بيراقب أي إعادة رسم (renderVisa/renderDebts…) ويبدّل تلقائي.
   - أي إيموجي مالهاش أيقونة بتتلفّ في .pl-emo (تشبّع أقل) بدل ما تنشاز. */
(function () {
  'use strict';
  var P = function (d) { return '<path d="' + d + '"/>'; };
  var I = {
    card:  '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/>' + P('M2.5 10h19M6.5 15h3'),
    hour:  P('M6.5 3h11M6.5 21h11M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9'),
    cal:   '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/>' + P('M3.5 10h17M8 3v4M16 3v4'),
    sync:  P('M20 11a8 8 0 0 0-14.3-4M4 4v4h4M4 13a8 8 0 0 0 14.3 4M20 20v-4h-4'),
    lock:  '<rect x="4.5" y="11" width="15" height="10" rx="2.5"/>' + P('M8 11V8a4 4 0 0 1 8 0v3'),
    unlock:'<rect x="4.5" y="11" width="15" height="10" rx="2.5"/>' + P('M8 11V8a4 4 0 0 1 7.6-1.7'),
    gift:  '<rect x="3.5" y="8" width="17" height="4" rx="1.2"/>' + P('M12 8v13M5 12v7.5a1.5 1.5 0 0 0 1.5 1.500h11a1.500 1.500 0 0 0 1.500-1.500V12M12 8c-1-3-2.500-4.500-4.200-4.500a2 2 0 0 0 0 4M12 8c1-3 2.500-4.500 4.200-4.500a2 2 0 0 1 0 4'),
    okc:   '<circle cx="12" cy="12" r="9"/>' + P('m8 12.500 2.700 2.700L16 9.600'),
    check: P('m5 12.500 4.500 4.500L19 7.500'),
    xc:    '<circle cx="12" cy="12" r="9"/>' + P('m9.200 9.200 5.600 5.600M14.800 9.200l-5.600 5.600'),
    x:     P('M6 6l12 12M18 6L6 18'),
    warn:  P('M10.300 3.900 2.400 18a2 2 0 0 0 1.700 3h15.800a2 2 0 0 0 1.700-3L13.700 3.900a2 2 0 0 0-3.400 0zM12 9.500v4M12 17.200v.1'),
    bank:  P('M3 9.500 12 4l9 5.500M5.500 10v8M9.800 10v8M14.200 10v8M18.500 10v8M3 21h18'),
    list:  '<rect x="5" y="4" width="14" height="17" rx="2.500"/>' + P('M9 3.500h6v2.500H9zM9 11h6M9 15h4'),
    bars:  P('M5 20V11M12 20V4M19 20v-6'),
    up:    P('m3 17 6-6 4 4 8-8M15 7h6v6'),
    down:  P('m3 7 6 6 4-4 8 8M15 17h6v-6'),
    cash:  '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><circle cx="12" cy="12" r="2.600"/>' + P('M6 12h.01M18 12h.01'),
    wallet:P('M19 7V5.500A1.500 1.500 0 0 0 17.500 4H5.500A2.500 2.500 0 0 0 3 6.500v11A2.500 2.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V15M3 6.500A2.500 2.500 0 0 0 5.500 9H19.500a1 1 0 0 1 1 1v5h-4a2 2 0 0 1 0-4h4'),
    save:  P('M5 3.500h10.500L20 8v11.500a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1zM7.500 3.500v5h7v-5M7.500 20.500v-6.500h9v6.500'),
    bell:  P('M6 8.500a6 6 0 0 1 12 0c0 6.500 2.500 8 2.500 8h-17S6 15 6 8.500M10.200 20a2 2 0 0 0 3.600 0'),
    box:   P('m21 8-9-4.500L3 8v8l9 4.500 9-4.500zM3.300 7.800 12 12.200l8.700-4.400M12 12.200V20.500'),
    dot:   '<circle class="f" cx="12" cy="12" r="5"/>',
    cloud: P('M7 18.500a4.500 4.500 0 0 1-.6-9A6 6 0 0 1 18 10.500a4 4 0 0 1-1 8z'),
    pin:   P('M12 17v4.500M8.500 3.500h7l-1 6 3 3.500v1.500h-11V13l3-3.500z'),
    dl:    P('M12 4v11m-4.500-4L12 15.500 16.500 11M5 20h14'),
    ul:    P('M12 20V9m-4.500 4L12 8.500 16.500 13M5 4h14'),
    search:'<circle cx="11" cy="11" r="6.500"/>' + P('m16 16 4.500 4.500'),
    file:  P('M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4'),
    pen:   P('M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14 7l3 3'),
    trash: P('M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3'),
    folder:P('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
    trophy:P('M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 3 3M16 6h4v1a3 3 0 0 1-3 3M12 13v4M8 21h8M10 17h4'),
    sort:  P('M8 4v16m-3-3 3 3 3-3M16 20V4m-3 3 3-3 3 3'),
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><circle class="f" cx="12" cy="12" r="1"/>',
    gear:  '<circle cx="12" cy="12" r="3"/>' + P('M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100'),
    clock: '<circle cx="12" cy="12" r="9"/>' + P('M12 7v5l3 2'),
    info:  '<circle cx="12" cy="12" r="9"/>' + P('M12 11v5M12 8v.1'),
    help:  '<circle cx="12" cy="12" r="9"/>' + P('M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17v.1'),
    plus:  P('M12 5v14M5 12h14'),
    key:   '<circle cx="8" cy="15" r="4"/>' + P('m11 12 9-9m-3 3 3 3'),
    link:  P('M10 14a4.500 4.500 0 0 0 6.400 0l3-3a4.500 4.500 0 0 0-6.400-6.400l-1 1M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1'),
    bulb:  P('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.800 10.600c.700.700 1 1.400 1 2.400h5.600c0-1 .300-1.700 1-2.400A6 6 0 0 0 12 3z'),
    cam:   P('M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z') + '<circle cx="12" cy="13" r="3.500"/>',
    phone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/>' + P('M11 18.500h2'),
    laptop:'<rect x="4.500" y="5" width="15" height="10.500" rx="1.500"/>' + P('M2.500 19h19'),
    bolt:  P('M13 2.500 4.500 13.500H11L10 21.500 19.500 10H13z'),
    spark: P('M12 3.500l1.800 5.200L19 10.500l-5.200 1.800L12 17.500l-1.800-5.200L5 10.500l5.200-1.800zM19 17v3M17.500 18.500h3'),
    heart: P('M12 20s-7.500-4.500-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z'),
    undo:  P('M9 14 4 9l5-5M4 9h10.500a5.500 5.500 0 0 1 0 11H11'),
    menu:  P('M4 7h16M4 12h16M4 17h16'),
    globe: '<circle cx="12" cy="12" r="9"/>' + P('M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'),
    brief: '<rect x="3" y="7.500" width="18" height="12" rx="2.500"/>' + P('M9 7.500V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v1.500M3 13h18'),
    tag:   P('M3.500 12.500V4.500h8l9 9-8 8zM8 8.500h.01'),
    flag:  P('M5 21V4M5 4h11l-2 4 2 4H5'),
    ruler: '<rect x="2.500" y="8" width="19" height="8" rx="1.500"/>' + P('M7 8v3M11 8v4M15 8v3M19 8v4'),
    scale: P('M12 4v16M7 20h10M5 8h14M5 8l-2.500 6a3 3 0 0 0 5 0zM19 8l-2.500 6a3 3 0 0 0 5 0z'),
    book:  P('M4 5.500A1.500 1.500 0 0 1 5.500 4H11v16H5.500A1.500 1.500 0 0 0 4 21.500zM20 5.500A1.500 1.500 0 0 0 18.500 4H13v16h5.500a1.500 1.500 0 0 1 1.500 1.500z'),
    kbd:   '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/>' + P('M6.500 10h.01M10 10h.01M14 10h.01M17.500 10h.01M7.500 14h9'),
    user:  '<circle cx="12" cy="8" r="4"/>' + P('M4 21a8 8 0 0 1 16 0'),
    pic:   '<rect x="3" y="4.500" width="18" height="15" rx="2.500"/><circle cx="9" cy="10" r="1.500"/>' + P('m21 16-5-5-8.500 8.500')
  };
  // إيموجي → [اسم الأيقونة, لون دلالي اختياري]
  var M = {
    '💳': ['card'], '⏳': ['hour', 'warn'], '⌛': ['hour', 'warn'], '📅': ['cal'], '📆': ['cal'], '🗓': ['cal'],
    '🔄': ['sync'], '🔃': ['sync'], '🔁': ['sync'], '↻': ['sync'], '🔒': ['lock'], '🔓': ['unlock'], '🔏': ['lock'], '🎁': ['gift', 'pts'],
    '✅': ['okc', 'ok'], '✓': ['check', 'ok'], '✔': ['check', 'ok'], '❌': ['xc', 'bad'], '✕': ['x'], '✖': ['x'], '⚠': ['warn', 'warn'],
    '🏦': ['bank'], '📋': ['list'], '📊': ['bars'], '📈': ['up', 'ok'], '📉': ['down', 'bad'],
    '💰': ['cash'], '💵': ['cash'], '💸': ['cash'], '💹': ['up', 'ok'], '👛': ['wallet'], '💾': ['save'], '🔔': ['bell'], '📦': ['box'],
    '🔴': ['dot', 'bad'], '🔵': ['dot', 'info'], '🟡': ['dot', 'warn'], '🟢': ['dot', 'ok'], '☁': ['cloud'], '📌': ['pin'],
    '⬇': ['dl'], '📥': ['dl'], '⬆': ['ul'], '📤': ['ul'], '🔍': ['search'], '🔎': ['search'], '📄': ['file'], '🧾': ['file'],
    '✏': ['pen'], '🗑': ['trash'], '🗂': ['folder'], '📇': ['folder'], '🏆': ['trophy'], '↕': ['sort'], '🎯': ['target'],
    '⚙': ['gear'], '⏰': ['clock'], '⏱': ['clock'], '🕐': ['clock'], '🕘': ['clock'], 'ℹ': ['info', 'info'], '❓': ['help'], '➕': ['plus'],
    '🔑': ['key'], '🔗': ['link'], '💡': ['bulb', 'warn'], '📷': ['cam'], '📱': ['phone'], '💻': ['laptop'], '⚡': ['bolt', 'warn'],
    '✨': ['spark'], '♡': ['heart'], '🧡': ['heart'], '↩': ['undo'], '☰': ['menu'], '🌐': ['globe'], '💼': ['brief'], '🏷': ['tag'],
    '🏁': ['flag'], '📏': ['ruler'], '⚖': ['scale'], '🖼': ['pic'], '📖': ['book'], '👤': ['user'], '📍': ['pin'], '⌨': ['kbd'], '🏥': ['bank'], '🔥': ['bolt', 'bad']
  };
  var keys = Object.keys(M).sort(function (a, b) { return b.length - a.length; });
  // أي إيموجي تانية (اللي مالهاش أيقونة) بنلفّها بس عشان نخفّف تشبّعها
  var ANY = '[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B50}\\u{2B06}\\u{2B07}\\u{23E9}-\\u{23F3}\\u{231B}\\u{2705}\\u{274C}\\u{2795}\\u{21A9}\\u{21BB}\\u{2194}-\\u{2199}]\\uFE0F?';
  var RE = new RegExp('(' + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')\\uFE0F?|(' + ANY + ')', 'gu');
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|OPTION|INPUT|SELECT|CODE|PRE|NOSCRIPT|TITLE|LORD-ICON|SVG)$/;

  function mk(ch, name, kind) {
    var s = document.createElement('span');
    s.className = 'pl-ic'; s.setAttribute('aria-hidden', 'true'); s.setAttribute('data-e', ch); s.setAttribute('data-n', name);
    if (kind) s.setAttribute('data-k', kind);
    s.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + I[name] + '</svg><i class="pl-t">' + ch + '</i>';
    return s;
  }
  function skip(n) {
    for (var e = n.parentNode; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP.test(e.nodeName) || e.classList.contains('pl-ic') || e.classList.contains('pl-emo') || e.isContentEditable || e.hasAttribute('data-pl-skip')) return true;
      if (e === document.body) break;
    }
    return false;
  }
  function conv(tn) {
    var t = tn.nodeValue; if (!t || t.length > 4000) return;
    RE.lastIndex = 0; if (!RE.test(t)) return;
    if (skip(tn)) return;
    RE.lastIndex = 0;
    var f = document.createDocumentFragment(), last = 0, m;
    while ((m = RE.exec(t))) {
      if (m.index > last) f.appendChild(document.createTextNode(t.slice(last, m.index)));
      var ch = (m[1] || m[2]).replace(/️/g, ''), def = M[ch];
      if (m[1] && def) f.appendChild(mk(ch, def[0], def[1]));
      else { var w = document.createElement('span'); w.className = 'pl-emo'; w.textContent = m[0]; f.appendChild(w); }
      last = m.index + m[0].length;
    }
    if (last < t.length) f.appendChild(document.createTextNode(t.slice(last)));
    tn.parentNode.replaceChild(f, tn);
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { conv(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.nodeName) || (root.classList && root.classList.contains('pl-ic'))) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) conv(list[i]);
  }
  // placeholders: الإيموجي جوّاها مينفعش تتبدّل → نشيلها عشان ميبقاش فيه رمز ملوّن لوحده
  function cleanPh(root) {
    if (!root.querySelectorAll) return;
    var els = root.querySelectorAll('[placeholder]');
    for (var i = 0; i < els.length; i++) {
      var p = els[i].getAttribute('placeholder'), q = p.replace(new RegExp(ANY + '\\s*', 'gu'), '');
      if (q !== p) els[i].setAttribute('placeholder', q);
    }
  }

  var queue = new Set(), raf = 0;
  function flush() {
    raf = 0; obs.disconnect();
    try { queue.forEach(function (n) { if (n.isConnected) { walk(n); if (n.nodeType === 1) cleanPh(n); } }); } finally {
      queue.clear(); obs.observe(document.body, cfg);
    }
  }
  var cfg = { childList: true, subtree: true, characterData: true };
  var obs = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'characterData') { if (m.target.parentNode) queue.add(m.target); }
      else for (var j = 0; j < m.addedNodes.length; j++) queue.add(m.addedNodes[j]);
    }
    if (!raf) raf = requestAnimationFrame(flush);
  });
  function start() { walk(document.body); cleanPh(document.body); obs.observe(document.body, cfg); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.plIcons = { refresh: function () { walk(document.body); } };
})();

/* ═══ كل القوايم والنوافذ: ما تتقصش من الشاشة، وزرار ✕ ثابت فوق مهما نزلت ═══ */
(function () {
  // [الإطار الخارجي، الصندوق اللي بيتسكرول]
  var DIALOGS = [['.modal-overlay', '.modal-box'], ['.bgt-overlay', '.bgt-modal'], ['#exportModal', ':scope > div'],
    ['.bgt-smart-sheet-ov', '.bgt-smart-sheet'], ['.img-modal-overlay', '.img-modal-box'], ['#uxQA', '.ux-qa-sheet'],
    ['#bkInfoOverlay', ':scope > div'], ['#themeDropdown', null], ['#hdrMoreDropdown', null]];
  function closeDialog(root, box) {
    if (root.id === 'themeDropdown') { closeThemeDrop(); return closeHdrMore(); }
    if (root.id === 'hdrMoreDropdown') return closeHdrMore();
    // الأفضل نستخدم زرار القفل/الإلغاء الأصلي عشان أي تنظيف مرتبط بيه يتنفذ
    var own = Array.prototype.filter.call(box.querySelectorAll('button'), function (b) {
      return !b.classList.contains('vx-close') && (/close/i.test(b.id + ' ' + b.className + ' ' + b.getAttribute('onclick')) || /(إغلاق|إلغاء|Close|Cancel|لاحق|✕)/.test(b.textContent));
    })[0];
    if (own) return own.click();
    root.classList.remove('open');
    if (!/Modal$/.test(root.id)) root.remove();
  }
  function fix(root, sel) {
    var box = sel ? root.querySelector(sel) : root;
    if (!box) return;
    box.classList.add('vx-fit');
    if (box.querySelector(':scope > .vx-bar')) return;
    var bar = document.createElement('div'); bar.className = 'vx-bar';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'vx-close'; x.setAttribute('aria-label', 'إغلاق'); x.textContent = '\u00d7';
    x.addEventListener('click', function (e) { e.stopPropagation(); closeDialog(root, box); });
    bar.appendChild(x); box.insertBefore(bar, box.firstChild);
  }
  function scan() { DIALOGS.forEach(function (d) { document.querySelectorAll(d[0]).forEach(function (r) { fix(r, d[1]); }); }); }
  var queued = false;
  new MutationObserver(function () {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; scan(); });
  }).observe(document.body, { childList: true, subtree: true });
  scan();
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && typeof closeThemeDrop === 'function') closeThemeDrop(); });
})();
