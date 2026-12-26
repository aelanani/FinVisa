// طبقة المؤثرات: CSS ثابت فقط (من غير WebGL ولا مراقبة DOM ولا filters) عشان التحميل والسكرول يفضلوا ناعمين
(function () {
  var CARD = '.section-card,.cc-stat,.bgt-card,.item-card,.modal-box,.bgt-modal,.totals-row';
  var st = document.createElement('style');
  st.textContent = `
@media screen {
html body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:2147483000;background:url(fx-noise.png)}
.fx-vault{display:block;width:230px;height:230px}
body::before{content:"";position:fixed;inset:-6%;z-index:0;pointer-events:none;opacity:.5;background:url(fx-bg.webp) center/cover;will-change:transform;animation:fxDrift 14s ease-in-out infinite alternate}
:is(${CARD},.bgt-app){box-shadow:inset 0 1px 0 rgba(255,255,255,.28),inset 0 0 0 1px rgba(150,220,255,.18),0 1px 3px rgba(0,0,0,.12),4px 8px 18px -8px rgba(0,0,0,.28)!important}
:is(.btn,.btn-add,.btn-primary,.btn-green,.hbtn,.tab,.bgt-subtab){box-shadow:inset 0 1px 1px rgba(255,255,255,.3),2px 4px 8px -5px rgba(0,0,0,.4)}
:is(.tab.active,.bgt-subtab.active){box-shadow:inset 0 1px 1px rgba(255,255,255,.3),0 0 12px rgba(47,211,154,.5)}
input:focus,select:focus,textarea:focus{box-shadow:0 0 0 3px rgba(47,211,154,.3)}
:is(.tab,.bgt-subtab) svg,.hbtn svg,#splashScreen .mz-logo{filter:drop-shadow(0 0 5px rgba(47,211,154,.45))}
button{transition:transform .12s ease-out}
button:active{transform:scale(.97)}
.page.active{animation:fxIn .22s ease-out}
}
@keyframes fxDrift{to{transform:translate3d(3%,-3%,0) scale(1.05)}}
@media (prefers-reduced-motion:reduce){body::before{animation:none}}
@keyframes fxIn{from{opacity:0}}
@media (prefers-reduced-motion:reduce){.page.active{animation:none}button{transition:none}}`;
  document.head.appendChild(st);
  // الخزنة الـ 3D: صورة متحركة جاهزة، واللوجو القديم بيفضل لحد ما تتحمّل
  var box = document.querySelector('#splashScreen .splash-icon');
  if (box && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var img = new Image(); img.className = 'fx-vault'; img.alt = '';
    img.onload = function () { var v = box.querySelector('svg'); if (v) v.style.display = 'none'; box.style.width = box.style.height = '230px'; box.appendChild(img); };
    img.src = 'vault-3d.webp';
  }
})();
