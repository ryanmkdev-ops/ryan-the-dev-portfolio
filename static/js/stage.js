/* The 3D layer of the site: the glass brackets of the logo, and the keyboard keys.
   One WebGL context draws everything. Each scene is a plain canvas that scrolls with its own section,
   so nothing lags behind the page on a phone. A scene is only redrawn while something in it moves. */
window.RTD = (function () {
  "use strict";
  var root = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var glc = document.createElement("canvas"), gl = null, progs = {}, stages = [], running = false, last = 0, cur = "";

  /* ---------- shaders ---------- */
  var VERT = "attribute vec2 a;uniform vec4 uBox;uniform vec2 uView;varying vec2 q;varying vec2 vP;" +
    "void main(){q=a;vec2 p=uBox.xy+a*uBox.zw;vP=p;gl_Position=vec4(p.x/uView.x*2.-1.,p.y/uView.y*2.+1.,0.,1.);}";

  var LIGHT = "const vec3 KEY=vec3(-.473,.681,.558);" +
    "float win(vec2 p,vec2 c,vec2 h,float s){vec2 d=abs(p-c)-h;return 1.-smoothstep(-s,s,max(d.x,d.y));}";

  // a keycap: narrower at the top, a shallow dish under the finger, the legend printed on it. One unit is half a key wide.
  var CAP = "float map(vec3 p){float k=clamp(p.y*.909+.5,0.,1.);vec2 b=vec2(uW,1.)-.2*k;vec2 e=abs(p.xz)-b+.2;float s=length(max(e,0.))+min(max(e.x,e.y),0.)-.2;" +
    "vec2 u=p.xz/b;float top=p.y-.55+.1*max(0.,1.-dot(u,u));vec2 c=vec2(s,max(top,-.55-p.y))+.08;return (length(max(c,0.))+min(max(c.x,c.y),0.)-.08)*.86;}";
  var KEYCAP = "precision highp float;varying vec2 q;uniform float uExt,uPx,uAl,uW,uCut;uniform vec2 uCell,uD;uniform mat3 uR;uniform vec3 uA,uB,uG;uniform sampler2D uT;" + LIGHT +
    CAP +
    "void main(){vec3 o=vec3(q*uExt,uExt)*uR,f=vec3(0.,0.,-1.)*uR;float t=0.,best=9.,bt=0.;bool hit=false;" +
    "for(int i=0;i<44;i++){float h=map(o+f*t);if(h<.004){hit=true;break;}if(h<best){best=h;bt=t;}t+=h;if(t>2.*uExt)break;}" +
    "float al=1.;if(!hit){if(best>uPx)discard;al=1.-best/uPx;t=bt;}" +
    "vec3 p=o+f*t;if(p.y<uCut)discard;vec2 e=vec2(.012,-.012);vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));" +
    "vec2 uv=clamp(p.xz/1.5+.5,.01,.99);float m=texture2D(uT,(uCell+uv)/vec2(8.,4.)).a*smoothstep(.5,.7,n.y)*step(0.,p.y);" +
    "vec3 w=uR*n;float nl=dot(w,KEY);float dif=max(0.,(nl+.3)/1.3);dif*=dif*.35+.65;" +
    "vec3 amb=mix(uG*.45+.03,vec3(.24,.28,.36),w.y*.5+.5);vec3 k=mix(uA,uB,m);if(p.y<-.4&&n.y<-.6){vec2 z=abs(p.xz);float hole=step(max(z.x-uW+.2,z.y-.8),0.),stem=step(length(z),.4)*(1.-step(min(z.x,z.y),.08)*step(max(z.x,z.y),.3));k*=mix(1.,mix(.22,.8,stem),hole);}vec3 c=k*(amb+dif*vec3(1.06,1.03,1.))*mix(.72,1.,clamp(p.y+.75,0.,1.));" +
    "vec3 v=reflect(vec3(0.,0.,-1.),w);c+=pow(max(dot(v,KEY),0.),14.)*.13+.2*pow(1.-max(w.z,0.),4.)*mix(uG,vec3(.6,.75,1.),w.y*.5+.5);" +
    "gl_FragColor=vec4(pow(min(c,1.),vec3(1./2.2)),1.)*al*uAl;}";

  // the board the keys sit in: the same light on a flat box
  var BOARD = KEYCAP.replace(CAP, "float map(vec3 p){vec2 e=abs(p.xz)-uD+.45;float s=length(max(e,0.))+min(max(e.x,e.y),0.)-.45;vec2 c=vec2(s,abs(p.y)-.3)+.12;return length(max(c,0.))+min(max(c.x,c.y),0.)-.12;}");

  var SHADE = "precision mediump float;varying vec2 q;uniform float uSoft,uAl;void main(){vec2 z=q*q;float d=sqrt(sqrt(dot(z,z)));gl_FragColor=vec4(0.,0.,0.,(1.-smoothstep(1.-uSoft,1.,d))*uAl);}";

  var GLASS = "precision highp float;varying vec2 vP;uniform vec3 uCam;uniform float uPix,uAl,uDay,uIce;uniform mat3 uRa,uRb;uniform vec4 uAp,uBp;" +
    "uniform vec3 uG;uniform sampler2D uT;uniform vec4 uF;uniform vec4 uS[8];uniform vec3 uC[8];uniform vec2 uE[8];" + LIGHT +
    "const vec3 TA=vec3(.05,.2,.98),TB=vec3(.03,.78,.66);" +
    "vec3 lit(float id,float h){return id<.5?mix(vec3(.012,.07,.95),vec3(.07,.36,1.),h):mix(vec3(.0,.42,.5),vec3(.05,.95,.74),h);}" +
    // distance to one bracket: two round rods that meet at the elbow
    "float rod(vec3 p,mat3 R,vec4 c,float m,out vec3 n){vec3 l=((p-c.xyz)*R)/c.w;l.x*=m;float sy=l.y<0.?-1.:1.;l.y*=sy;" +
    "vec3 pa=l-vec3(11.,50.,0.),ba=vec3(-46.,-50.,0.);vec3 v=pa-ba*clamp(dot(pa,ba)/4616.,0.,1.);float d=max(length(v),1e-4);v/=d;v.y*=sy;v.x*=m;n=R*v;return (d-10.)*c.w;}" +
    "float map(vec3 p,out vec3 n,out float id){vec3 na,nb;float a=rod(p,uRa,uAp,1.,na),b=rod(p,uRb,uBp,-1.,nb);if(a<b){n=na;id=0.;return a;}n=nb;id=1.;return b;}" +
    "float self(vec3 p,float id,out vec3 n){if(id<.5)return rod(p,uRa,uAp,1.,n);return rod(p,uRb,uBp,-1.,n);}" +
    "vec3 env(vec3 d){vec3 c=mix(uG*.55,uG*.8+vec3(.05,.07,.12),d.y*.5+.5);" +
    "c+=vec3(1.,.98,.95)*2.6*win(d.xy,vec2(-.52,.6),vec2(.2,.13),.04);c+=vec3(.12,.85,.78)*1.3*win(d.xy,vec2(.84,.0),vec2(.045,.5),.03);" +
    "c+=vec3(.16,.36,1.)*1.6*win(d.xy,vec2(-.88,-.2),vec2(.045,.42),.03);c+=vec3(.85,.92,1.)*.55*win(d.xy,vec2(.2,-.82),vec2(.36,.03),.03);return c;}" +
    "vec4 photo(vec3 P){vec2 u=vec2((P.x-uF.x)/uF.z,(uF.y-P.y)/uF.w);if(uF.z<1.||u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);return texture2D(uT,u);}" +
    // what a ray sees once it has left the glass
    "vec3 back(vec3 p,vec3 d){float tm=1e6;vec3 c=uG;vec3 hit;" +
    "if(d.z>-.03)c=env(d);" +
    "if(d.z<-.03)for(int i=0;i<8;i++){if(uS[i].w<=0.)continue;float t=(uS[i].z-p.z)/d.z;if(t<=0.||t>=tm)continue;vec2 h=(p+d*t).xy-uS[i].xy;float a=uE[i].x,ca=cos(a),sa=sin(a);" +
    "h=vec2(ca*h.x+sa*h.y,ca*h.y-sa*h.x)/uS[i].w;vec2 g=abs(h)/vec2(uE[i].y,1.08);if(max(g.x,g.y)<1.){tm=t;c=uC[i]*(h.y>-.32?1.:.3);}}" +
    "if(p.z>0.&&d.z<-.03){float t=-p.z/d.z;if(t<tm){vec4 f=photo(p+d*t);c=mix(c,pow(f.rgb/max(f.a,.001),vec3(2.2)),f.a);}}return c;}" +
    "void main(){vec3 P0=vec3(vP,0.);vec3 d=normalize(P0-uCam);float sc=max(uAp.w,uBp.w);float reach=70.*sc;" +
    "float t=(uCam.z-reach)/-d.z,tEnd=(uCam.z+reach)/-d.z,best=1e6,bt=0.,id;vec3 n,p;float cov=0.;" +
    "for(int i=0;i<44;i++){p=uCam+d*t;float s=map(p,n,id);if(s<.12*uPix){cov=1.;break;}if(s<best){best=s;bt=t;}t+=s;if(t>tEnd)break;}" +
    "if(cov<.5){if(best>uPix)discard;p=uCam+d*bt;map(p,n,id);cov=1.-best/uPix;}" +
    "float al=cov*uAl;if(p.z<0.)al*=1.-photo(P0).a;if(al<=.003)discard;" +
    "vec3 col=vec3(0.),thr=vec3(1.);bool open=true;" +
    "for(int k=0;k<2;k++){float F=.04+.8*pow(1.-max(dot(-d,n),0.),5.);col+=thr*F*env(reflect(d,n))*1.2;thr*=1.-F;" +
    "float s1=id<.5?uAp.w:uBp.w;vec3 tint=id<.5?TA:TB;float hh=clamp((p.y-(id<.5?uAp.y:uBp.y))/(116.*s1)+.5,0.,1.);vec3 body=mix(lit(id,hh),id<.5?vec3(.62,.86,1.):vec3(.16,1.,.8),uIce*(id<.5?.8:.6));tint=mix(tint,body,max(uIce*.7,uDay*.8));float rim=pow(1.-max(dot(-d,n),0.),3.);col+=thr*mix(body*1.5,vec3(.75,.95,1.),rim*rim*.6)*rim*1.1;vec3 ri=refract(d,n,.69);float L=.6*s1;vec3 m;" +
    "for(int j=0;j<26;j++){float s=-self(p+ri*L,id,m);if(s<.03*s1&&L>1.5*s1)break;L+=max(s,.12*s1);if(L>90.*s1)break;}" +
    "float th=L/(20.*s1);col+=thr*body*(1.-exp(-1.1*th))*(.2+.55*max(0.,dot(n,KEY))+.25*max(0.,-n.y)+.25*uIce)*(1.-.45*uDay);" +
    "thr*=exp(-(1.-tint)*(id<.5?.5:.52)*(1.+1.1*uDay)*th);" +
    "p+=ri*L;vec3 ro=refract(ri,-m,1.45);col+=thr*.10*env(reflect(ri,-m));" +
    "if(dot(ro,ro)<.01){col+=thr*.55*env(reflect(ri,-m));open=false;break;}d=ro;" +
    // does the ray meet the other bracket next?
    "float t2=2.*s1;bool again=false;vec3 p2;for(int j=0;j<18;j++){p2=p+d*t2;float s=map(p2,n,id);if(s<.2*uPix){again=true;break;}t2+=s;if(t2>260.*s1)break;}" +
    "if(!again)break;p=p2;}" +
    "if(open)col+=thr*back(p,d);" +
    "col=col/(1.+max(max(col.r,col.g),col.b)*.12);gl_FragColor=vec4(pow(min(col,1.),vec3(1./2.2)),1.)*al;}";

  // compiling is started early and only asked about on first use, so a scene never stutters when it scrolls in
  var pending = {};
  function prepare(name, frag) {
    if (!gl || pending[name] || progs[name]) return;
    var p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); pending[name] = { p: p, sh: sh };
  }
  function program(name, frag) {
    prepare(name, frag); var p = pending[name].p;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ": " + pending[name].sh.map(function (s) { return gl.getShaderInfoLog(s); }).join(" "));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < n; i++) { var k = gl.getActiveUniform(p, i).name; u[k.replace("[0]", "")] = gl.getUniformLocation(p, k); }
    return (progs[name] = { p: p, u: u });
  }

  try {
    gl = glc.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (gl) {
      var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      if (!hp || !hp.precision) gl = null;
    }
    if (gl) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      program("key", KEYCAP); program("shade", SHADE);
      glc.addEventListener("webglcontextlost", function (e) { e.preventDefault(); gl = null; root.classList.remove("gl"); root.classList.add("no-gl"); });
    }
  } catch (e) { gl = null; if (window.console) console.warn(e); }
  root.classList.add(gl ? "gl" : "no-gl");

  /* ---------- small maths ---------- */
  function hex(h) { return [1, 3, 5].map(function (i) { return Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2); }); }
  function rgb(s) { var m = s.match(/[\d.]+/g) || [0, 0, 0]; return [0, 1, 2].map(function (i) { return Math.pow(m[i] / 255, 2.2); }); }
  function mul(a, b) { var o = new Float32Array(9); for (var c = 0; c < 3; c++) for (var r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; }
  function rx(t) { var c = Math.cos(t), s = Math.sin(t); return new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]); }
  function ry(t) { var c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]); }
  function rz(t) { var c = Math.cos(t), s = Math.sin(t); return new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1]); }
  function euler(x, y, z) { return mul(ry(y), mul(rx(x), rz(z || 0))); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function mix3(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  // a value on a spring: s.x follows s.to
  function spring(s, dt, k, c) { for (var i = 0; i < 2; i++) { s.v += (k * (s.to - s.x) - c * s.v) * dt / 2; s.x += s.v * dt / 2; } return Math.abs(s.v) > .002 || Math.abs(s.to - s.x) > .0008; }

  var COL = { cobalt: hex("#2456f5"), sky: hex("#7cc7ff"), teal: hex("#2be0cf"), ice: hex("#f2f8ff"), night: hex("#0a1433"), hot: hex("#ff5a30"), navy: hex("#1b3187") };
  function key(t, a, b, w) { return { t: t, a: a, b: b, w: w || 1 }; }
  // orange is a problem, teal is the answer; the rest are the keys a developer wears out first
  var KINDS = {
    esc: key("Esc", COL.hot, COL.night, 1.3), ask: key("?", COL.hot, COL.night), enter: key("enter", COL.teal, COL.night, 1.4), mark: key("mark", COL.cobalt, COL.ice),
    open: key("<", COL.ice, COL.night), slash: key("/", COL.ice, COL.cobalt), close: key(">", COL.ice, COL.night), brace: key("{ }", COL.sky, COL.night), semi: key(";", COL.navy, COL.teal), at: key("@", COL.sky, COL.night),
    four: key("4", COL.hot, COL.night), zero: key("0", COL.ice, COL.night)
  };

  // drawn legends: one small picture for each service
  var ART = {
    enter: [[[76, 26], [76, 58], [24, 58]], [[42, 40], [24, 58], [42, 76]]],
    web: [[[16, 24], [84, 24], [84, 76], [16, 76], [16, 24]], [[16, 41], [84, 41]]], app: [[[22, 78], [22, 54]], [[41, 78], [41, 26]], [[60, 78], [60, 60]], [[79, 78], [79, 40]]],
    mobile: [[[32, 16], [68, 16], [68, 84], [32, 84], [32, 16]], [[45, 71], [55, 71]]], pay: [[[14, 28], [86, 28], [86, 74], [14, 74], [14, 28]], [[14, 44], [86, 44]], [[26, 60], [44, 60]]],
    ticket: [[[14, 30], [86, 30], [86, 43], [78, 50], [86, 57], [86, 70], [14, 70], [14, 57], [22, 50], [14, 43], [14, 30]], [[60, 37], [60, 44]], [[60, 56], [60, 63]]], more: [[[50, 22], [50, 78]], [[22, 50], [78, 50]]],
    when: [[[18, 28], [82, 28], [82, 82], [18, 82], [18, 28]], [[18, 46], [82, 46]], [[36, 18], [36, 30]], [[64, 18], [64, 30]]]
  };

  /* the legends are drawn once into one picture that every key shares */
  var CELL = matchMedia("(min-width: 1080px)").matches ? 256 : 128, sheet = null, cells = {}, count = 0, sheetTex = null, stale = true;
  function legend(t) {
    if (!(t in cells)) { cells[t] = count++ % 32; if (sheet) print(t); stale = true; }
    return cells[t];
  }
  function print(t) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), z = CELL; c.width = c.height = z; x.lineCap = x.lineJoin = "round";
    function path(pts, w) { x.lineWidth = w; x.beginPath(); pts.forEach(function (p, i) { x[i ? "lineTo" : "moveTo"](p[0], p[1]); }); x.stroke(); }
    if (ART[t]) { x.scale(z / 100, z / 100); ART[t].forEach(function (p) { path(p, t === "enter" ? 9 : 7.5); }); }
    else if (t === "mark") {
      // the two woven brackets of the logo, each cut where the other one passes over it
      var k = z * .72 / 120; x.setTransform(k, 0, 0, k, z / 2 - 55 * k, z / 2 - 60 * k); path([[66, 10], [20, 60], [66, 110]], 20); x.globalCompositeOperation = "destination-out"; path([[39.4, 115], [75.3, 76]], 31);
      var d = c.cloneNode(), y = d.getContext("2d"); y.drawImage(c, 0, 0); x.globalCompositeOperation = "source-over"; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, z, z); x.restore();
      path([[44, 10], [90, 60], [44, 110]], 20); x.globalCompositeOperation = "destination-out"; path([[70.6, 5], [34.7, 44]], 31); x.globalCompositeOperation = "source-over"; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(d, 0, 0);
    } else { x.font = "600 " + z * ([0, .84, .62, .5, .4][t.length] || .3) + 'px "Figtree", system-ui, sans-serif'; x.textAlign = "center"; x.textBaseline = "alphabetic"; var m = x.measureText(t); x.fillText(t, z / 2, z / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); }
    var i = cells[t], g = sheet.getContext("2d"), X = i % 8 * z, Y = (i >> 3) * z; g.clearRect(X, Y, z, z); g.drawImage(c, X, Y);
  }
  function legends() {
    if (!sheet) { sheet = document.createElement("canvas"); sheet.width = CELL * 8; sheet.height = CELL * 4; Object.keys(cells).forEach(print); }
    gl.activeTexture(gl.TEXTURE1);
    if (!sheetTex) { sheetTex = gl.createTexture(); stale = true; }
    gl.bindTexture(gl.TEXTURE_2D, sheetTex);
    if (!stale) return;
    stale = false; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, gl.ALPHA, gl.UNSIGNED_BYTE, sheet); gl.generateMipmap(gl.TEXTURE_2D);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
  }
  if (document.fonts && document.fonts.load) document.fonts.load('600 40px "Figtree"').then(function () { if (!sheet) return; Object.keys(cells).forEach(print); stale = true; stages.forEach(function (s) { s.dirty = true; }); wake(); }).catch(function () {});

  /* ---------- a scene ---------- */
  function Stage(canvas, opts) {
    this.cv = canvas; this.host = opts.host || canvas.parentNode; this.ctx = canvas.getContext("2d");
    this.step = opts.step; this.paint = opts.paint; this.onsize = opts.size; this.q = 1; this.maxDpr = opts.dpr || 2; this.slow = 0; this.dirty = true; this.on = false; this.w = this.h = 0;
    var me = this; stages.push(this); this.measure();
    if ("ResizeObserver" in window) new ResizeObserver(function () { me.measure(); }).observe(canvas);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { me.on = e[e.length - 1].isIntersecting; if (me.on) { me.dirty = true; if (opts.enter) opts.enter(); wake(); } }, { rootMargin: "80px 0px" }).observe(canvas);
    else this.on = true;
  }
  Stage.prototype.measure = function () {
    var w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return;
    var d = Math.min(window.devicePixelRatio || 1, this.maxDpr) * this.q, pw = Math.round(w * d), ph = Math.round(h * d);
    var changed = w !== this.w || h !== this.h; this.w = w; this.h = h; this.d = d;
    var blank = this.cv.width !== pw || this.cv.height !== ph; if (blank) { this.cv.width = pw; this.cv.height = ph; }
    this.ground(); if (changed && this.onsize) this.onsize(w, h); this.dirty = true; wake();
    if (blank && this.on) this.draw(); // a new size empties the canvas: fill it at once, or it blinks while the window is being dragged
  };
  Stage.prototype.ground = function () {
    var el = this.host, c; while (el) { c = getComputedStyle(el).backgroundColor; if (c && !/, 0\)$|^transparent$/.test(c)) break; el = el.parentElement; }
    this.g = rgb(c || "rgb(6,13,36)");
  };
  Stage.prototype.draw = function () {
    if (!gl) return;
    var W = this.cv.width, H = this.cv.height;
    if (glc.width < W || glc.height < H) { glc.width = Math.max(glc.width, W); glc.height = Math.max(glc.height, H); }
    gl.viewport(0, glc.height - H, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    this.paint(this);
    this.ctx.clearRect(0, 0, W, H); this.ctx.drawImage(glc, 0, 0, W, H, 0, 0, W, H);
  };
  Stage.prototype.use = function (name, x, y, w, h) {
    var P = progs[name]; if (cur !== name) { gl.useProgram(P.p); cur = name; }
    gl.uniform4f(P.u.uBox, x, -y, w, h); gl.uniform2f(P.u.uView, this.w, this.h); return P.u;
  };
  // r is half the width of a one-unit key, R turns it, kind is one of KINDS; cut hides what has sunk into a board
  Stage.prototype.key = function (x, y, r, R, kind, alpha, cut) {
    var i = legend(kind.t), ext = Math.hypot(kind.w, 1.15) * 1.02, u = this.use("key", x, y, r * ext, r * ext);
    legends(); gl.uniform1i(u.uT, 1); gl.uniform2f(u.uCell, i % 8, i >> 3); gl.uniform1f(u.uExt, ext); gl.uniform1f(u.uW, kind.w); gl.uniform1f(u.uCut, cut == null ? -9 : cut); gl.uniform1f(u.uPx, 1.1 / (r * this.d)); gl.uniform1f(u.uAl, alpha == null ? 1 : alpha);
    gl.uniformMatrix3fv(u.uR, false, R); gl.uniform3fv(u.uA, kind.a); gl.uniform3fv(u.uB, kind.b); gl.uniform3fv(u.uG, this.g); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  Stage.prototype.board = function (x, y, r, R, w, d, color) {
    if (!progs.board) program("board", BOARD);
    var ext = Math.hypot(w, d, .3) * 1.02, u = this.use("board", x, y, r * ext, r * ext);
    legends(); gl.uniform1i(u.uT, 1); gl.uniform2f(u.uCell, 7, 3); gl.uniform2f(u.uD, w, d); gl.uniform1f(u.uExt, ext); gl.uniform1f(u.uW, 1); gl.uniform1f(u.uCut, -9); gl.uniform1f(u.uPx, 1.1 / (r * this.d)); gl.uniform1f(u.uAl, 1);
    gl.uniformMatrix3fv(u.uR, false, R); gl.uniform3fv(u.uA, color); gl.uniform3fv(u.uB, color); gl.uniform3fv(u.uG, this.g); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  Stage.prototype.shadow = function (x, y, w, h, soft, alpha) {
    var u = this.use("shade", x, y, w, h); gl.uniform1f(u.uSoft, soft); gl.uniform1f(u.uAl, alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  /* the two glass brackets. a and b: {x, y, z, s, R}; keys seen through them; photo: {tex, x, y, w, h} */
  var sBuf = new Float32Array(32), cBuf = new Float32Array(24), eBuf = new Float32Array(16);
  Stage.prototype.glass = function (a, b, keys, photo, alpha) {
    if (!progs.glass) program("glass", GLASS);
    var pad = 4, x0 = Math.min(a.x - 62 * a.s, b.x - 62 * b.s) - pad, x1 = Math.max(a.x + 62 * a.s, b.x + 62 * b.s) + pad, y0 = Math.min(a.y - 68 * a.s, b.y - 68 * b.s) - pad, y1 = Math.max(a.y + 68 * a.s, b.y + 68 * b.s) + pad;
    var u = this.use("glass", (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2);
    gl.uniform3f(u.uCam, (a.x + b.x) / 2, -(a.y + b.y) / 2, 620 * Math.max(a.s, b.s)); gl.uniform1f(u.uPix, 1 / this.d); gl.uniform1f(u.uAl, alpha == null ? 1 : alpha);
    gl.uniform1f(u.uIce, this.ice || 0); gl.uniform1f(u.uDay, clamp((this.g[1] - .4) * 2.5, 0, 1)); // on a light ground the glass tints instead of glowing
    gl.uniformMatrix3fv(u.uRa, false, a.R); gl.uniformMatrix3fv(u.uRb, false, b.R); gl.uniform4f(u.uAp, a.x, -a.y, a.z, a.s); gl.uniform4f(u.uBp, b.x, -b.y, b.z, b.s); gl.uniform3fv(u.uG, this.g);
    sBuf.fill(0); (keys || []).slice(0, 8).forEach(function (o, i) { if (o.wait > 0) return; sBuf[i * 4] = o.x; sBuf[i * 4 + 1] = -o.y; sBuf[i * 4 + 2] = o.z || -40; sBuf[i * 4 + 3] = o.r; eBuf[i * 2] = -(o.t || 0); eBuf[i * 2 + 1] = o.kind.w; cBuf.set(o.kind.a, i * 3); });
    gl.uniform4fv(u.uS, sBuf); gl.uniform3fv(u.uC, cBuf); gl.uniform2fv(u.uE, eBuf);
    if (photo && photo.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, photo.tex); gl.uniform1i(u.uT, 0); gl.uniform4f(u.uF, photo.x, -photo.y, photo.w, photo.h); } else gl.uniform4f(u.uF, 0, 0, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  function texture(img) {
    if (!gl) return null;
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    // a small copy is enough behind glass, and it saves memory on phones
    var s = Math.min(1, 900 / img.naturalHeight), c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
    return t;
  }

  /* ---------- one loop for every scene; it sleeps when nothing moves ---------- */
  function frame(now) {
    var raw = now - last, dt = Math.min(raw / 1000, .034); last = now; var busy = false, hold = root.classList.contains("is-loading"); // behind the loading screen everything is drawn but nothing moves yet
    stages.forEach(function (s) {
      if (!s.on || !s.w) return;
      var moving = s.step && !hold ? s.step(dt, now) : false;
      if (moving || s.dirty) { s.dirty = false; s.draw(); }
      if (moving) {
        busy = true;
        // a slow phone gets a slightly softer picture instead of a jerky one
        s.slow = raw > 30 && raw < 400 ? s.slow + 1 : Math.max(0, s.slow - 1);
        if (s.slow > 14 && s.q > .55 && !window.RTD_KEEP) { s.q *= .8; s.slow = 0; s.measure(); }
      }
    });
    if (busy) requestAnimationFrame(frame); else running = false;
  }
  function wake() { if (running || !gl) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  addEventListener("scroll", wake, { passive: true }); document.addEventListener("rtd:open", wake);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  function retheme() { stages.forEach(function (s) { s.ground(); s.dirty = true; }); wake(); }

  /* ---------- keys with weight: each one is four corners held together, so it can tip over, lean and stack ---------- */
  var TILT = .92, H = 1 / 120; // TILT: how far we look down on a key
  function Pile(stage, keys, o) { this.s = stage; this.b = keys; this.o = o || {}; this.still = 0; this.left = 0; this.ptr = { x: -999, y: -999, vx: 0, vy: 0, t: 0 }; keys.forEach(function (b, i) { b.t = b.t || 0; b.yaw = b.yaw == null ? (i % 2 ? .16 : -.14) : b.yaw; b.flip = b.flip || 0; cut(b, b.vx || 0, b.vy || 0); }); }
  function cut(b, vx, vy) {
    var w = b.r * b.kind.w * .97, h = b.r * 1.06, c = Math.cos(b.t), s = Math.sin(b.t); b.hw = w; b.hh = h; b.m = w * h;
    b.p = [[-w, -h], [w, -h], [w, h], [-w, h]].map(function (q) { var x = b.x + q[0] * c - q[1] * s, y = b.y + q[0] * s + q[1] * c; return { x: x, y: y, ox: x - vx * H, oy: y - vy * H, vy: 0, on: false }; });
    b.link = [[0, 1, 2 * w], [1, 2, 2 * h], [2, 3, 2 * w], [3, 0, 2 * h], [0, 2, 2 * Math.hypot(w, h)], [1, 3, 2 * Math.hypot(w, h)]]; read(b);
  }
  function read(b) { var p = b.p; b.x = (p[0].x + p[1].x + p[2].x + p[3].x) / 4; b.y = (p[0].y + p[1].y + p[2].y + p[3].y) / 4; b.t = Math.atan2(p[1].y - p[0].y + p[2].y - p[3].y, p[1].x - p[0].x + p[2].x - p[3].x); b.R = mul(rz(-b.t), mul(rx(TILT + b.flip), ry(b.yaw))); }
  function meet(a, b) {
    if (Math.hypot(a.x - b.x, a.y - b.y) > Math.hypot(a.hw, a.hh) + Math.hypot(b.hw, b.hh)) return;
    var best = 1e9, nx = 0, ny = 0, ref = null;
    for (var k = 0; k < 4; k++) {
      var P = k < 2 ? a : b, u = P.p[k % 2], v = P.p[k % 2 + 1], ex = v.y - u.y, ey = u.x - v.x, l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l;
      var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, i, d; for (i = 0; i < 4; i++) { d = a.p[i].x * ex + a.p[i].y * ey; if (d < a0) a0 = d; if (d > a1) a1 = d; d = b.p[i].x * ex + b.p[i].y * ey; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      d = Math.min(a1, b1) - Math.max(a0, b0); if (d <= 0) return; if (d < best) { best = d; nx = ex; ny = ey; ref = P; }
    }
    var other = ref === a ? b : a; if ((other.x - ref.x) * nx + (other.y - ref.y) * ny < 0) { nx = -nx; ny = -ny; }
    // the corner that went in deepest is pushed out; the edge it hit gives way, more where it was hit
    var deep = other.p[0], e = ref.p.slice().sort(function (i, j) { return j.x * nx + j.y * ny - i.x * nx - i.y * ny; }), e1 = e[0], e2 = e[1];
    other.p.forEach(function (q) { if (q.x * nx + q.y * ny < deep.x * nx + deep.y * ny) deep = q; });
    var dx = e2.x - e1.x, dy = e2.y - e1.y, t = clamp(((deep.x - e1.x) * dx + (deep.y - e1.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), share = ref.m / (ref.m + other.m), g = 1 / (t * t + (1 - t) * (1 - t)), back = best * (1 - share) * g;
    deep.x += nx * best * share; deep.y += ny * best * share; e1.x -= nx * back * (1 - t); e1.y -= ny * back * (1 - t); e2.x -= nx * back * t; e2.y -= ny * back * t; deep.on = deep.on || 2;
  }
  Pile.prototype.kick = function (x, y, power) {
    var me = this; this.still = 0;
    this.b.forEach(function (b, i) {
      if (b.wait > 0) return;
      var dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1, f = power * Math.max(0, 1 - d / (me.o.reach || 420)) * H; if (f <= 0) return;
      var up = f * (.8 + (i % 3) * .14), spin = f * .22 * (i % 2 ? 1 : -1); if (f > power * H * .45 && Math.abs(b.flip) < .5) b.flip += i % 2 ? 6.283 : -6.283;
      b.p.forEach(function (p, k) { p.ox -= dx / d * f * .7; p.oy += up + (k === 0 || k === 3 ? spin : -spin); });
    }); wake();
  };
  Pile.prototype.point = function (x, y) { var p = this.ptr, n = performance.now(), dt = Math.max(8, n - p.t); if (dt > 90) { p.vx = p.vy = 0; } else { p.vx = (x - p.x) / dt * 1000; p.vy = (y - p.y) / dt * 1000; } p.x = x; p.y = y; p.t = n; this.still = 0; wake(); };
  Pile.prototype.step = function (dt) {
    if (this.still > 24) return false;
    var at = this.at = this.room(), B = this.b, L = at.l, W = at.r, floor = at.y, ptr = this.ptr, live = performance.now() - ptr.t < 60, fast = 0, me = this;
    this.left = Math.min(this.left + dt, .05);
    while (this.left >= H) {
      this.left -= H; var up = B.filter(function (b) { if (b.wait > 0) { b.wait -= H; return false; } return true; });
      up.forEach(function (b) {
        // the base is the heavy end: it leans towards the right way up in the air, and rolls over if it lands on its side
        var right = (b.down && Math.abs(b.t) > .6 ? -(b.t > 0 ? 1 : -1) * 3000 / b.r : -Math.sin(b.t) * 12) * H * H;
        b.p.forEach(function (p) { var vx = (p.x - p.ox) * .9992, vy = (p.y - p.oy) * .9992; p.ox = p.x; p.oy = p.y; p.vy = vy; p.on = false; p.x += vx - (p.y - b.y) * right; p.y += vy + 2300 * H * H + (p.x - b.x) * right; });
        if (live) { var dx = b.x - ptr.x, dy = b.y - ptr.y, d = Math.hypot(dx, dy) || 1, m = b.hw + 22; if (d < m) b.p.forEach(function (p) { var near = 1 - clamp(Math.hypot(p.x - ptr.x, p.y - ptr.y) / (3 * b.r), 0, .85); p.ox -= (dx / d * 7 + clamp(ptr.vx, -900, 900) * .012) * near * H * 9; p.oy -= (dy / d * 4 + clamp(ptr.vy, -900, 900) * .008) * near * H * 9; }); }
      });
      for (var it = 0; it < 6; it++) {
        up.forEach(function (b) {
          b.link.forEach(function (l) { var u = b.p[l[0]], v = b.p[l[1]], dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 1, k = (d - l[2]) / d / 2; u.x += dx * k; u.y += dy * k; v.x -= dx * k; v.y -= dy * k; });
          b.p.forEach(function (p) { if (p.y > floor) { p.y = floor; p.on = true; } if (p.x < L) { p.x = L; } else if (p.x > W) p.x = W; });
          b.x = (b.p[0].x + b.p[2].x) / 2; b.y = (b.p[0].y + b.p[2].y) / 2;
        });
        for (var i = 0; i < up.length; i++) for (var j = i + 1; j < up.length; j++) meet(up[i], up[j]);
      }
      up.forEach(function (b) { b.down = false; b.p.forEach(function (p) { if (!p.on) return; b.down = true; p.ox = p.x - (p.x - p.ox) * .72; if (p.on === true && p.vy > 1.1) p.oy = p.y + p.vy * .3; }); });
    }
    B.forEach(function (b) { if (b.wait > 0) { fast = 999; return; } b.flip *= Math.exp(-dt * (b.down ? 9 : 3.4)); if (Math.abs(b.flip) < .004) b.flip = 0; b.p.forEach(function (p) { fast = Math.max(fast, Math.hypot(p.x - p.ox, p.y - p.oy) / H); }); if (b.flip) fast = Math.max(fast, 20); read(b); });
    this.still = fast < 14 ? me.still + 1 : 0;
    if (this.still > 24) { B.forEach(function (b) { b.p.forEach(function (p) { p.ox = p.x; p.oy = p.y; }); }); return false; }
    return true;
  };
  Pile.prototype.room = function () { var o = this.o; return { l: o.left ? o.left() : 0, r: o.right ? o.right() : this.s.w, y: o.floor ? o.floor() : this.s.h }; };
  // the page changed size: every key keeps its place along the floor and stays above it
  Pile.prototype.fit = function (scale) {
    var n = this.room(), was = this.at || n, k = (n.r - n.l) / (was.r - was.l || 1); this.at = n; this.still = 0;
    this.b.forEach(function (b) { b.r *= scale; var e = b.r * b.kind.w * 1.1; b.x = clamp(n.l + (b.x - was.l) * k, n.l + e, Math.max(n.l + e, n.r - e)); b.y = Math.min(n.y - (was.y - b.y) * scale, n.y - b.r * 1.06); cut(b, 0, 0); });
  };
  Pile.prototype.add = function (b) { b.t = b.t || 0; b.yaw = b.yaw || 0; b.flip = b.flip || 0; cut(b, b.vx || 0, b.vy || 0); this.b.push(b); this.still = 0; wake(); };
  Pile.prototype.paint = function () { var s = this.s; this.b.forEach(function (b) { if (b.wait > 0) return; s.shadow(b.x + b.r * .16, b.y + b.r * .1, b.r * (b.kind.w + .12), b.r * 1.16, .4, .24); s.key(b.x, b.y, b.r, b.R, b.kind); }); };

  /* ---------- piles placed in the page: <div data-pile="open,slash,close"> ---------- */
  function autoPile(host) {
    var cv = document.createElement("canvas"); cv.className = "stage"; cv.setAttribute("aria-hidden", "true"); host.appendChild(cv);
    var names = host.dataset.pile.split(","), pile, base = parseFloat(host.dataset.size || 34), dropped = false, unit = 0;
    function size() { return base * clamp(st.w / 1000, .62, 1.3); }
    var st = new Stage(cv, {
      host: host,
      size: function () { if (!pile) return; var u = size(); pile.fit(u / unit); unit = u; },
      enter: function () { if (!dropped && st) drop(); },
      step: function (dt) { return pile ? pile.step(dt) : false; }, paint: function () { if (pile) pile.paint(); }
    });
    function drop() {
      if (!st.w) return; dropped = true; unit = size();
      var from = parseFloat(host.dataset.from || .5), span = parseFloat(host.dataset.span || .5), line = "line" in host.dataset, n = names.length;
      pile = new Pile(st, names.map(function (name, i) {
        var r = (line ? 1 : [1.1, .86, 1, .8, 1.04, .9, .96][i % 7]) * unit, at = line ? (i + .5) / n : (i * .381 + .12) % 1, x = clamp(st.w * (from + span * at), r * 1.5, st.w - r * 1.5);
        return { kind: KINDS[name], r: r, x: x, y: reduced ? st.h - r * 1.06 : -r * 1.6, t: reduced ? 0 : (i % 3 - 1) * .5, flip: reduced ? 0 : (i % 2 ? 5 : -5), vx: reduced ? 0 : (line ? 0 : (i % 2 ? -1 : 1) * 70), wait: reduced ? 0 : .12 * i };
      }), { reach: 520 });
      if (reduced) for (var i = 0; i < 120; i++) pile.step(.016);
      st.dirty = true; wake();
    }
    var at = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    host.addEventListener("pointermove", function (e) { if (pile && e.pointerType === "mouse") pile.point.apply(pile, at(e)); });
    host.addEventListener("pointerdown", function (e) { if (pile && !reduced) { var p = at(e); pile.kick(p[0], p[1] + 30, 860); } });
    if (st.on) drop();
    return st;
  }

  if (gl) document.querySelectorAll("[data-pile]").forEach(autoPile);
  document.addEventListener("rtd:theme", retheme);

  // once the page is quiet, every scene further down is drawn once, so nothing has to be prepared while someone scrolls to it
  if (gl) window.addEventListener("load", function () {
    var idle = window.requestIdleCallback || function (f) { setTimeout(f, 300); }, i = 0;
    idle(function next() { if (i >= stages.length || !gl) return; var s = stages[i++]; if (!s.on && s.w) { s.draw(); s.dirty = true; } idle(next); });
  });

  return { get gl() { return gl; }, reduced: reduced, Stage: Stage, Pile: Pile, program: program, prepare: prepare, progs: progs, texture: texture, wake: wake, spring: spring, key: key, KINDS: KINDS, legend: legend, COL: COL, TILT: TILT, GLASS: GLASS, BOARD: BOARD,
    rx: rx, ry: ry, rz: rz, mul: mul, euler: euler, mix: mix, mix3: mix3, clamp: clamp, hex: hex };
})();
