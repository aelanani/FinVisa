// طبقة المؤثرات البصرية لكل الواجهة (شيل السكربت ده من index.html لو عايز ترجع للشكل القديم)
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // procedural noise (بيدّي إحساس normal + roughness على الأسطح)
  var noise = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n' x='0' y='0'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/%3E%3CfeDiffuseLighting surfaceScale='1.4' lighting-color='white'%3E%3CfeDistantLight azimuth='225' elevation='55'/%3E%3C/feDiffuseLighting%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
  var CARD = '.section-card,.cc-stat,.bgt-card,.item-card,.modal-box,.bgt-modal,.totals-row';
  var BTN = '.btn,.btn-add,.btn-primary,.btn-green,.gauth-btn,.pay-btn,.hbtn';
  var st = document.createElement('style');
  st.textContent = `
@media screen {
:is(.bgt-app,.table-wrap){background-image:radial-gradient(120% 420px at 15% 0,rgba(150,220,255,.14),transparent 70%),radial-gradient(90% 360px at 100% 100%,rgba(47,211,154,.12),transparent 70%),${noise}!important;background-size:auto,auto,160px 160px!important;background-blend-mode:normal,normal,soft-light!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px rgba(150,220,255,.22),inset 0 0 34px -8px rgba(0,0,0,.14),0 3px 6px rgba(0,0,0,.12),16px 28px 54px -20px rgba(0,0,0,.42)!important}
#fxBg{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.42}
body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:2147483000;opacity:.07;mix-blend-mode:soft-light;background:${noise}}
:is(${CARD}){box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -10px 18px -14px rgba(0,0,0,.45),0 2px 3px rgba(0,0,0,.14),10px 16px 30px -12px rgba(0,0,0,.34)!important}
:is(${CARD}):hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 0 0 1px rgba(150,220,255,.35),inset 0 0 18px rgba(150,220,255,.14),14px 22px 38px -12px rgba(0,0,0,.4)!important}
.fx-lit{background-image:radial-gradient(420px circle at var(--mx,20%) var(--my,0%),rgba(255,255,255,.11),transparent 45%)!important}
:is(${BTN}){box-shadow:inset 0 1px 1px rgba(255,255,255,.35),inset 0 -6px 12px -6px rgba(255,190,130,.45),4px 7px 14px -6px rgba(0,0,0,.4)}
:is(.tab.active,.bgt-subtab.active){filter:drop-shadow(0 0 7px rgba(47,211,154,.55))}
:is(.cc-stat,.totals-row,.bgt-total-row,.due-amount,.modal-value){text-shadow:0 0 12px rgba(47,211,154,.3)}
.header .mz-logo,.gauth-logo .mz-logo,.auth-logo .mz-logo{filter:drop-shadow(0 0 8px rgba(47,211,154,.55)) drop-shadow(3px 6px 4px rgba(0,0,0,.35));-webkit-box-reflect:below 1px linear-gradient(transparent 62%,rgba(0,0,0,.28))}
}`;
  document.head.appendChild(st);

  // إضاءة تتبع اللمس على الكروت اللي ملهاش خلفية مرسومة أصلًا
  var pending;
  addEventListener('pointermove', function (e) {
    if (pending) return;
    pending = requestAnimationFrame(function () {
      pending = 0;
      var c = e.target.closest && e.target.closest(CARD);
      if (!c) return;
      if (!c.classList.contains('fx-lit') && getComputedStyle(c).backgroundImage !== 'none') return;
      var r = c.getBoundingClientRect(); c.classList.add('fx-lit');
      c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  }, { passive: true });

  // خلفية WebGL: ضباب حجمي + caustics + bloom + ACES بدقة منخفضة و 20fps
  var cv = document.createElement('canvas'); cv.id = 'fxBg'; cv.setAttribute('aria-hidden', 'true');
  cv.setAttribute('data-html2canvas-ignore', 'true');
  var gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  var FS = `precision mediump float;uniform vec2 R;uniform float T;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*437.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/R,p=u*vec2(R.x/R.y,1.);
 float fog=.55*n(p*2.+T*.04)+.3*n(p*4.-T*.06)+.15*n(p*8.);
 float ray=pow(n(vec2((p.x+p.y*.6)*5.,T*.08)),3.)*u.y;
 vec2 k=p*9.;for(int i=0;i<3;i++)k+=vec2(sin(k.y+T*.5),cos(k.x-T*.4));
 float caus=pow(1.-abs(sin(k.x)*sin(k.y)),8.)*smoothstep(.45,0.,u.y);
 vec3 c=vec3(.1,.7,.55)*(fog*fog*.35+caus*.5)+vec3(1.,.8,.45)*ray*.5;
 c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
 gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}`;
  var pr = gl.createProgram();
  [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) {
    var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(pr, o);
  });
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T');
  document.body.prepend(cv);
  function size() { cv.width = Math.ceil(innerWidth / 3); cv.height = Math.ceil(innerHeight / 3); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uR, cv.width, cv.height); draw(); }
  function draw() { gl.uniform1f(uT, performance.now() / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  addEventListener('resize', size); size();
  if (!reduce) setInterval(function () { if (!document.hidden) draw(); }, 50);
})();

// تغطية شاملة: أي سطح أو أيقونة في أي تبويب (حتى اللي بيترسم بعدين) بياخد المؤثرات تلقائيًا
(function () {
  var st = document.createElement('style');
  st.textContent = `
@media screen {
svg:not(.mz-logo):not(.mz-logo *):not([width="0"]),lord-icon,i[class*="icon"]{filter:drop-shadow(0 -0.5px 0 rgba(255,255,255,.55)) drop-shadow(1px 2px 1.5px rgba(0,0,0,.35)) drop-shadow(0 0 4px rgba(47,211,154,.45))}
.tab,.bgt-subtab,[role="tab"]{box-shadow:inset 0 1px 1px rgba(255,255,255,.3),inset 0 -5px 10px -6px rgba(0,0,0,.3),3px 6px 12px -7px rgba(0,0,0,.4)}
.fx-deep{box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 0 0 1px rgba(150,220,255,.2),inset 0 -12px 22px -16px rgba(0,0,0,.4),0 2px 4px rgba(0,0,0,.12),10px 18px 34px -14px rgba(0,0,0,.36)!important}
.fx-grain{background-image:radial-gradient(130% 260px at 12% 0,rgba(150,220,255,.14),transparent 70%),radial-gradient(90% 220px at 100% 100%,rgba(47,211,154,.11),transparent 70%)!important}
}`;
  document.head.appendChild(st);
  function scan() {
    var els = document.body.querySelectorAll('div,section,article,li,nav,aside,header,details');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.classList.contains('fx-deep') || e.offsetWidth < 90 || e.offsetHeight < 36 || e.closest('#splashScreen')) continue;
      var s = getComputedStyle(e), c = s.backgroundColor.match(/[\d.]+/g);
      var painted = c && (c.length < 4 || +c[3] > .5);
      if (!painted || parseFloat(s.borderTopLeftRadius) < 6) continue;
      e.classList.add('fx-deep');
      if (s.backgroundImage === 'none') e.classList.add('fx-grain');
    }
  }
  var t;
  function later() { clearTimeout(t); t = setTimeout(scan, 250); }
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  addEventListener('click', later, true); later();
})();

// العناصر الداخلية + العايمة + حركة الإظهار/الإخفاء
(function () {
  var st = document.createElement('style');
  st.textContent = `
@media screen {
input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea{box-shadow:inset 0 3px 7px -3px rgba(0,0,0,.28),inset 0 -1px 0 rgba(255,255,255,.35)}
input:focus,select:focus,textarea:focus{box-shadow:inset 0 2px 5px -3px rgba(0,0,0,.25),0 0 0 3px rgba(47,211,154,.28),0 0 16px rgba(47,211,154,.4)}
button{box-shadow:inset 0 1px 1px rgba(255,255,255,.3),inset 0 -5px 10px -6px rgba(0,0,0,.28),3px 6px 12px -7px rgba(0,0,0,.4)}
button:active{box-shadow:inset 0 3px 8px rgba(0,0,0,.3),0 0 14px rgba(47,211,154,.45)}
tr:hover>td,li:hover{text-shadow:0 0 10px rgba(47,211,154,.35)}
.fx-float{box-shadow:inset 0 1px 1px rgba(255,255,255,.4),0 0 0 1px rgba(150,220,255,.35),0 0 20px rgba(47,211,154,.4),10px 18px 30px -10px rgba(0,0,0,.5)!important}
.fx-deep,.fx-grain,details[open]>*{animation:fxReveal .45s ease-out}
}
@keyframes fxReveal{from{opacity:0;filter:blur(5px) brightness(1.5)}}
@media (prefers-reduced-motion:reduce){.fx-deep,.fx-grain,details[open]>*{animation:none!important}}`;
  document.head.appendChild(st);
  function floats() {
    document.body.querySelectorAll('div,button,a,nav,aside').forEach(function (e) {
      if (e.classList.contains('fx-float') || e.closest('#splashScreen')) return;
      var s = getComputedStyle(e), w = e.offsetWidth, h = e.offsetHeight;
      if (s.position === 'fixed' && w > 30 && h > 30 && w < innerWidth * .9 && h < innerHeight * .5 && s.backgroundColor !== 'rgba(0, 0, 0, 0)') e.classList.add('fx-float');
    });
  }
  var t;
  function later() { clearTimeout(t); t = setTimeout(floats, 300); }
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  later();
})();
