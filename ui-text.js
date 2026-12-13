// ui-text.js — Tooltip عام لأي نص مقصوص (ellipsis / line-clamp / حقل إدخال) في التطبيق كله
(function () {
  'use strict';
  var tip, current = null;

  function isCut(el) {
    if (el.tagName === 'INPUT') {
      return /^(text|search|)$/.test(el.getAttribute('type') || '') && el.scrollWidth > el.clientWidth + 1;
    }
    var s = getComputedStyle(el);
    var clamp = parseInt(s.webkitLineClamp, 10) > 0;
    if (!clamp && s.textOverflow !== 'ellipsis') return false;
    return el.scrollWidth > el.clientWidth + 1 || (clamp && el.scrollHeight > el.clientHeight + 1);
  }
  // بنطلع من العنصر الملموس لحد 4 مستويات ندور على نص مقصوص
  function findCut(node) {
    for (var i = 0; node && node !== document.body && i < 4; i++, node = node.parentElement) {
      if (node.nodeType === 1 && isCut(node)) return node;
    }
    return null;
  }
  function hide() {
    if (!tip) return;
    tip.style.display = 'none';
    if (current) current.removeAttribute('aria-describedby');
    current = null;
  }
  function show(el) {
    var text = (el.tagName === 'INPUT' ? el.value : el.innerText).trim();
    if (!text) return;
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'uiTip';
      tip.setAttribute('role', 'tooltip');
      tip.setAttribute('data-no-i18n', '');
      document.body.appendChild(tip);
    }
    hide();
    current = el;
    el.setAttribute('aria-describedby', 'uiTip');
    tip.textContent = text;   // textContent = مفيش XSS
    tip.style.display = 'block';
    tip.style.left = tip.style.top = '0px';
    var r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
    var vw = document.documentElement.clientWidth, m = 8;
    var rtl = getComputedStyle(el).direction === 'rtl';
    var x = rtl ? r.right - t.width : r.left;
    x = Math.max(m, Math.min(x, vw - t.width - m));
    var y = r.top - t.height - 6;
    if (y < m) y = r.bottom + 6;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var el = findCut(e.target);
    if (el) { if (el !== current) show(el); } else hide();
  });

  // اللمس: أول ضغطة على نص مقصوص تعرض الاسم، والتانية تنفّذ الإجراء العادي للعنصر
  var lastPointer = 'mouse';
  document.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType; }, true);
  document.addEventListener('click', function (e) {
    if (lastPointer === 'mouse') return;
    if (e.target.closest('button, a, input, select, textarea, label')) { hide(); return; }
    var el = findCut(e.target);
    if (!el || el === current) { hide(); return; }
    e.preventDefault();
    e.stopPropagation();
    show(el);
  }, true);

  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
})();
