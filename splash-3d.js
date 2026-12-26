// خزنة الـ Splash بـ WebGL (raymarching). لو WebGL مش متاح، لوجو الـ SVG بيفضل زي ما هو.
(function () {
  var splash = document.getElementById('splashScreen');
  var box = splash && splash.querySelector('.splash-icon');
  if (!box) return;
  var cv = document.createElement('canvas');
  var gl = cv.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = `
precision highp float;
uniform vec2 R; uniform float T; uniform vec3 METAL, BASE, GLOW;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*noise(p)+.3*noise(p*2.1)+.2*noise(p*4.3);}
float cyl(vec3 p,float r,float d){vec2 q=vec2(length(p.xy)-r,abs(p.z)-d);return min(max(q.x,q.y),0.)+length(max(q,0.))-.025;}
float tor(vec3 p,float r,float t){return length(vec2(length(p.xy)-r,p.z))-t;}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
// id: 1 معدن ، 2 مركز شبه شفاف ، 3 حلقة مضيئة
vec2 map(vec3 p){
 vec2 r=vec2(cyl(p,.82,.1),1.);
 r=U(r,vec2(tor(p-vec3(0,0,.13),.82,.07),1.));
 float a=atan(p.y,p.x)+T*.5, s=6.2831/12.;
 a=mod(a+s*.5,s)-s*.5;
 vec3 q=vec3(length(p.xy)*vec2(cos(a),sin(a)),p.z-.15);
 vec3 b=abs(q-vec3(.6,0,0))-vec3(.08,.055,.045);
 r=U(r,vec2(length(max(b,0.))-.02,1.));
 r=U(r,vec2(tor(p-vec3(0,0,.14),.36,.028),3.));
 r=U(r,vec2(length((p-vec3(0,0,.1))*vec3(1,1,1.7))/1.7-.15,2.));
 return r;
}
vec3 nrm(vec3 p){vec2 e=vec2(.002,0);return normalize(vec3(
 map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
float shadow(vec3 p,vec3 l){float s=1.,t=.03;for(int i=0;i<24;i++){float d=map(p+l*t).x;s=min(s,10.*d/t);t+=clamp(d,.02,.15);if(s<.01||t>2.5)break;}return clamp(s,0.,1.);}
float ao(vec3 p,vec3 n){float o=0.;for(int i=1;i<=4;i++){float d=.045*float(i);o+=(d-map(p+n*d).x)/float(i);}return clamp(1.-4.*o,0.,1.);}
vec3 env(vec3 d){return mix(BASE*.25,vec3(.9,.95,1.),smoothstep(-.2,.9,d.y))+GLOW*pow(max(d.x,0.),6.);}
vec4 march(vec3 ro,vec3 rd,out float halo){
 float t=0.;halo=0.;
 for(int i=0;i<70;i++){vec3 p=ro+rd*t;vec2 m=map(p);
  halo+=.0022/(.012+pow(tor(p-vec3(0,0,.14),.36,.028),2.)*18.)*min(m.x,.2)*5.;
  if(m.x<.0015){
   vec3 n=nrm(p);
   // normal map إجرائي (خدوش مصقولة) + roughness map
   vec3 g=p*vec3(9.,9.,9.);float n0=fbm(g);
   n=normalize(n+.22*(vec3(fbm(g+vec3(.3,0,0)),fbm(g+vec3(0,.3,0)),fbm(g+vec3(0,0,.3)))-n0));
   float rough=clamp(.18+.6*fbm(p*4.),.1,.8);
   vec3 l=normalize(vec3(-.6,.8,.75)),v=-rd;
   float dif=max(dot(n,l),0.)*shadow(p+n*.01,l),occ=ao(p,n);
   float spe=pow(max(dot(n,normalize(l+v)),0.),mix(120.,8.,rough))*(1.-rough)*2.;
   float fr=pow(1.-max(dot(n,v),0.),4.);
   vec3 alb=METAL*(.75+.35*fbm(p*14.));
   vec3 c=alb*(dif*1.1+.3*occ)+spe*dif+env(reflect(rd,n))*(.25+.7*fr)*occ*(1.-rough*.6)*alb;
   c+=GLOW*fr*1.2; // rim
   if(m.y>1.5&&m.y<2.5){ // subsurface scattering
    float thick=max(map(p-l*.12).x+.12,0.);
    c=GLOW*(.2+.5*dif+1.3*exp(-thick*14.)*(.4+.6*pow(max(dot(rd,-l)+.8,0.),2.)))*occ+spe*dif+fr*.6;
   }
   if(m.y>2.5)c=GLOW*(3.2+.8*sin(T*3.));
   return vec4(c,1.);
  }
  t+=m.x*.85;if(t>8.)break;}
 return vec4(0.);
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 vec2 uv=(2.*gl_FragCoord.xy-R)/R.y;
 float yaw=sin(T*.7)*.3;
 vec3 ro=vec3(sin(yaw)*3.4,.35,cos(yaw)*3.4),f=normalize(vec3(0,-.14,0)-ro),
      rt=normalize(cross(f,vec3(0,1,0))),up=cross(rt,f),rd=normalize(f*2.5+uv.x*rt+uv.y*up);
 float halo;vec4 c=march(ro,rd,halo);
 float wy=-1.02,tw=(wy-ro.y)/rd.y;
 if(rd.y<0.&&(c.a<.5)){ // ماء: انعكاس مستوي + caustics
  vec3 p=ro+rd*tw;
  float fade=smoothstep(1.5,.3,length(p.xz*vec2(.8,1.)));
  if(fade>0.){
   vec3 n=normalize(vec3(.035*sin(p.x*11.+T*2.)+.02*sin(p.z*17.-T*2.6),1.,.035*cos(p.z*13.+T*1.7)));
   float h2;vec3 rr=reflect(rd,n);vec4 m=march(p+rr*.02,rr,h2);
   vec2 k=p.xz*6.;for(int i=0;i<3;i++)k+=vec2(sin(k.y+T),cos(k.x-T*.8));
   float caus=pow(1.-abs(sin(k.x)*sin(k.y)),7.);
   float fr=.2+.8*pow(1.-max(-rd.y,0.),4.);
   vec3 w=BASE*.2+m.rgb*fr+GLOW*(caus*.5+h2*.6);
   c=vec4(w,fade*.85*smoothstep(1.,.45,abs(uv.x))*smoothstep(-1.,-.65,uv.y));
  }
 }
 // ضباب حجمي (شعاع نور) + bloom
 float beam=0.;for(int i=0;i<16;i++){vec3 p=ro+rd*(1.8+float(i)*.2);
  float d=abs(dot(p.xy-vec2(-.9,1.1),normalize(vec2(.8,.7))));
  beam+=exp(-d*d*7.)*fbm(p*2.5+vec3(0,-T*.3,0))*.012;}
 float edge=smoothstep(1.,.55,length(uv));
 vec3 add=(GLOW*halo+mix(GLOW,vec3(1),.6)*beam)*edge;
 vec3 col=aces(c.rgb*c.a+add);
 col=pow(col,vec3(1./2.2));
 gl_FragColor=vec4(col,max(c.a,max(col.r,max(col.g,col.b))));
}`;
  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[splash-3d]', gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  var v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
  if (!v || !f) return;
  var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  // ألوان الثيم الحالي، محوّلة لـ linear
  var probe = document.createElement('i'); box.appendChild(probe);
  function color(name, fallback) {
    probe.style.color = fallback; probe.style.color = 'var(' + name + ', ' + fallback + ')';
    return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(function (n) { return Math.pow(n / 255, 2.2); });
  }
  var u = function (n) { return gl.getUniformLocation(pr, n); };
  gl.uniform3fv(u('METAL'), color('--lg-b2', '#d4af61'));
  gl.uniform3fv(u('BASE'), color('--lg-t1', '#16325c'));
  gl.uniform3fv(u('GLOW'), color('--lg-glow', '#2fd39a'));
  probe.remove();
  var css = 230, px = Math.round(css * Math.min(window.devicePixelRatio || 1, 1.5));
  cv.width = cv.height = px; cv.style.cssText = 'display:block;width:' + css + 'px;height:' + css + 'px';
  cv.setAttribute('aria-hidden', 'true');
  gl.viewport(0, 0, px, px); gl.uniform2f(u('R'), px, px);
  var svg = box.querySelector('svg'); if (svg) svg.style.display = 'none';
  box.style.width = box.style.height = css + 'px';
  box.appendChild(cv);
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  (function draw(now) {
    if (!splash.isConnected || getComputedStyle(splash).display === 'none') return;
    gl.uniform1f(u('T'), still ? 1 : ((now || t0) - t0) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still) requestAnimationFrame(draw);
  })();
})();
