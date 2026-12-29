// 影片核心：畫面輸出、泛光、轉場、文字、實機畫面。全部由 render(秒數) 決定，同一秒永遠畫出同一張。
import * as THREE from 'three';
import * as opentype from 'opentype';
export { THREE };
export const W = 1920, H = 1080, FPS = 30;
export const C = { ink: 0x05060a, yellow: 0xfcee0a, cyan: 0x25e6f0, red: 0xff2a45, white: 0xf4f1e6, pink: 0xff3d8b, violet: 0x7a3cff, orange: 0xff8a2a, mint: 0x35f0a0 };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a)), smooth = (t) => t * t * (3 - 2 * t);
export const E = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, out5: (t) => 1 - Math.pow(1 - t, 5), expo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)), in5: (t) => t ** 5,
  back: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2), io5: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2), sin: (t) => 0.5 - Math.cos(Math.PI * t) / 2 };
/** 從 a 秒到 b 秒，套上緩動 */
export const ez = (t, a, b, f = E.io) => f(seg(t, a, b));
/** 進場再退場：a→b 出現、c→d 消失 */
export const io = (t, a, b, c, d) => E.out(seg(t, a, b)) * (1 - E.in(seg(t, c, d)));
export const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** 關鍵點之間平滑移動：keys = [[秒, x, y, z], …] */
export function path(keys, t, f = smooth) {
  if (t <= keys[0][0]) return keys[0].slice(1); const n = keys.length; if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (t > keys[i + 1][0]) i++; const u = f((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])); return keys[i].slice(1).map((v, k) => lerp(v, keys[i + 1][k + 1], u)); }
/** 連續曲線（不會在每個關鍵點停下來） */
export function spline(keys, t) {
  const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1); let i = 0; while (t > keys[i + 1][0]) i++;
  const k = (j) => keys[clamp(j, 0, n - 1)], [a, b, c, d] = [k(i - 1), k(i), k(i + 1), k(i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u;
  return b.slice(1).map((_, q) => { q++; const m0 = c === a ? 0 : (c[q] - a[q]) / (c[0] - a[0] || 1) * h, m1 = d === b ? 0 : (d[q] - b[q]) / (d[0] - b[0] || 1) * h; return (2 * u3 - 3 * u2 + 1) * b[q] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[q] + (u3 - u2) * m1; }); }

// ---------- 畫面輸出 ----------
export let R, canvas;
const tgt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const FSQ = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); FSQ.frustumCulled = false;
const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(FSQ);
export const pass = (m, t) => { FSQ.material = m; R.setRenderTarget(t); R.render(qs, qc); };
const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
export const quadMat = (fs, u = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
let A, B, X, dn, up, M;
export let scale = 1;
export function initGL(cv, s = 1) {
  canvas = cv; scale = s; const w = Math.round(W * s), h = Math.round(H * s); R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(w, h, false); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = true;
  A = tgt(w, h, { depthBuffer: true, samples: 4 }); B = tgt(w, h, { depthBuffer: true, samples: 4 }); X = tgt(w, h); dn = [1, 2, 3, 4, 5].map((i) => tgt(w >> i, h >> i)); up = [1, 2, 3, 4].map((i) => tgt(w >> i, h >> i));
  M = {
    down: quadMat('uniform sampler2D a;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);float W=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 s=min(texture2D(a,v+vec2(i,j)*px).rgb,vec3(24.));if(first>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.75,1.6,l);s/=1.+l*.06;}float w=(i==0?2.:1.)*(j==0?2.:1.);c+=s*w;W+=w;}gl_FragColor=vec4(c/W,1.);}', { a: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }),
    up: quadMat('uniform sampler2D a,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);c+=texture2D(b,v+px*vec2(-1,-1)).rgb+texture2D(b,v+px*vec2(1,-1)).rgb+texture2D(b,v+px*vec2(-1,1)).rgb+texture2D(b,v+px*vec2(1,1)).rgb;c+=2.*(texture2D(b,v+px*vec2(1,0)).rgb+texture2D(b,v+px*vec2(-1,0)).rgb+texture2D(b,v+px*vec2(0,1)).rgb+texture2D(b,v+px*vec2(0,-1)).rgb);c+=4.*texture2D(b,v).rgb;gl_FragColor=vec4(texture2D(a,v).rgb+c/16.*k,1.);}', { a: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }),
    mix: quadMat(MIX, { a: { value: null }, b: { value: null }, k: { value: 0 }, m: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Vector2(0.5, 0.5) }, tint: { value: new THREE.Color(1, 1, 1) } }),
    out: quadMat(OUT, { a: { value: null }, bl: { value: null }, s: { value: null }, sa: { value: 0 }, t: { value: 0 }, bloom: { value: 0.9 }, ca: { value: 0.0012 }, vig: { value: 0.5 }, fade: { value: 0 }, flash: { value: 0 }, bar: { value: 0 }, fx: { value: 0 }, glitch: { value: 0 }, grain: { value: 0.035 } }),
  }; }
const HASH = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n1(p);p=p*2.03+7.1;a*=.5;}return s;}\n';
export { HASH };
/** 轉場：0 淡接、1 水面湧過、2 往前衝（縮放殘影）、3 碎塊翻面、4 雜訊撕裂、5 圓形開口、6 水波紋擴散、7 斜切推移 */
const MIX = HASH + `uniform sampler2D a,b;uniform float k,t;uniform int m;uniform vec2 c;uniform vec3 tint;const float AR=16./9.;
void main(){vec2 u=v;vec3 o;
if(m==1){float w=.05*sin(u.x*9.+t*3.)+.03*sin(u.x*23.-t*5.)+.10*(fb(vec2(u.x*5.,t*1.4))-.5);float y=k*1.35-.17+w;float d=y-u.y;float under=smoothstep(-.002,.002,d);float e=exp(-abs(d)*38.);vec2 r=vec2(sin(u.y*40.+t*9.)*.006+(fb(u*7.+t)-.5)*.03,cos(u.x*30.+t*7.)*.004);vec3 A=texture2D(a,u+vec2(0.,e*.05)).rgb,B=texture2D(b,u+r*(1.-k)).rgb;float foam=smoothstep(.45,.75,fb(vec2(u.x*26.+t,d*42.-t*3.)))*exp(-max(d,0.)*16.)*step(0.,d);B=mix(B,B*vec3(.45,.85,1.05)+vec3(0.,.02,.035),(1.-k)*.8);o=mix(A,B,under)+tint*(e*.22+foam*.5)*(1.-smoothstep(.85,1.,k));}
else if(m==2){float s=k*k*(3.-2.*k);vec3 A=vec3(0.),B=vec3(0.);float W=0.;for(int i=0;i<12;i++){float f=(float(i)+h1(u*913.+t))/12.;float g=sin(k*3.14159);A+=texture2D(a,c+(u-c)*(1.-s*.55-f*.22*g)).rgb;B+=texture2D(b,c+(u-c)*(1.5-s*.5-f*.22*g)).rgb;}o=mix(A,B,smoothstep(.38,.62,k))/12.;o+=tint*pow(sin(k*3.14159),6.)*.12;}
else if(m==3){vec2 g=vec2(16.,9.);vec2 q=floor(u*g),f=fract(u*g)-.5;float d=k*1.9-(q.x/g.x*.55+(1.-q.y/g.y)*.25+h1(q)*.12);float r=clamp(d,0.,1.);float cs=cos(r*3.14159);float w=max(abs(cs),.02);vec2 p=vec2(f.x/w,f.y*(1.+.25*sin(r*3.14159)*f.x*sign(cs)));bool inn=abs(p.x)<.5&&abs(p.y)<.5;vec2 s=(q+.5+vec2(p.x,p.y))/g;o=cs>0.?texture2D(a,s).rgb:texture2D(b,s).rgb;o*=.35+.65*abs(cs);o+=tint*pow(1.-abs(cs),3.)*.35;if(!inn)o=vec3(.004,.005,.01);}
else if(m==4){float s=smoothstep(0.,1.,k);float y=floor(u.y*(18.+30.*h1(vec2(floor(t*24.),3.))));float j=(h1(vec2(y,floor(t*24.)))-.5)*sin(k*3.14159);j*=step(.35,h1(vec2(y,floor(t*24.)+9.)));vec2 q=u+vec2(j*.35,0.);float z=step(h1(vec2(y,2.)),s);vec3 A=vec3(texture2D(a,q+vec2(.012*abs(j)*4.,0.)).r,texture2D(a,q).g,texture2D(a,q-vec2(.012*abs(j)*4.,0.)).b),B=vec3(texture2D(b,q+vec2(.012*abs(j)*4.,0.)).r,texture2D(b,q).gb);o=mix(A,B,z);o+=tint*step(.93,h1(vec2(y,floor(t*24.)+31.)))*sin(k*3.14159)*.35;}
else if(m==5){vec2 d=(u-c)*vec2(AR,1.);float r=E3(k)*1.25;float l=length(d);o=l<r?texture2D(b,u).rgb:texture2D(a,u).rgb;o+=tint*smoothstep(.012,0.,abs(l-r))*1.4*(1.-k);}
else if(m==6){vec2 d=(u-c)*vec2(AR,1.);float l=length(d),r=k*1.7;float w=sin((l-r)*46.)*exp(-abs(l-r)*7.)*(1.-k);vec2 q=normalize(d+1e-5)*w*.035;float z=smoothstep(r+.02,r-.16,l);o=mix(texture2D(a,u+q).rgb,texture2D(b,u+q).rgb,z);o+=tint*max(w,0.)*.10;}
else if(m==7){float s=k*k*(3.-2.*k);float x=u.x+(u.y-.5)*.28;float p=1.28-s*1.56;float z=step(p,x-.0);vec3 A=texture2D(a,u+vec2(s*.25,0.)).rgb,B=texture2D(b,u-vec2((1.-s)*.25,0.)).rgb;o=mix(A,B,z);o=mix(o,tint*1.2,step(abs(x-p),.008)+step(abs(x-p-.03),.003));}
else o=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,smoothstep(0.,1.,k));
gl_FragColor=vec4(o,1.);}`.replace('E3(k)', '(k*k*(3.-2.*k))');
const OUT = HASH + `uniform sampler2D a,bl,s;uniform float sa,t,bloom,ca,vig,fade,flash,bar,fx,glitch,grain;
vec3 tm(vec3 x){vec3 y=max(x-.72,0.);return min(x,vec3(.72))+.28*(1.-exp(-y/.42));}
vec3 G(vec3 x){return mix(1.055*pow(max(x,0.),vec3(1./2.4))-.055,x*12.92,step(x,vec3(.0031308)));}
void main(){vec2 u=v,d=u-.5;float gt=floor(t*30.);if(glitch>0.){float y=floor(u.y*26.);float j=step(1.-glitch*.6,h1(vec2(y,gt)))*(h1(vec2(y,gt+5.))-.5);u.x+=j*.14*glitch;}
float q=ca*(1.+glitch*10.);vec3 c=vec3(texture2D(a,u+d*q*2.).r,texture2D(a,u).g,texture2D(a,u-d*q*2.).b)+texture2D(bl,u).rgb*bloom;
c*=1.-vig*smoothstep(.25,.85,length(d*vec2(1.25,1.)));c=c*(1.-fade)+flash;c=G(tm(c));
c+=(h1(v*vec2(1920.,1080.)*.37+fract(t*7.13))-.5)*grain*(1.-.5*c.g);vec4 S=texture2D(s,v);c=mix(c,S.rgb,S.a*sa);
if(abs(v.y-.5)>.5-bar)c=vec3(0.);gl_FragColor=vec4(c,1.);}`;

/** 合成：A 場景、（轉場時）B 場景 */
export function compose(t, a, b, tr, fx = {}) {
  R.info.autoReset = false; const draw = (s, T) => { s.draw ? s.draw(T) : (R.setRenderTarget(T), R.setClearColor(s.bg ?? C.ink, 1), R.clear(), R.render(s.scene, s.cam)); };
  draw(a, A); let src = A.texture; if (b) { draw(b, B); const u = M.mix.uniforms; u.a.value = A.texture; u.b.value = B.texture; u.k.value = tr.k; u.m.value = tr.m; u.t.value = t; if (tr.c) u.c.value.set(...tr.c); else u.c.value.set(0.5, 0.5); u.tint.value.set(tr.tint ?? 0xffffff); pass(M.mix, X); src = X.texture; }
  const d = M.down.uniforms; let p = src, pw = A.width, ph = A.height; dn.forEach((q, i) => { d.a.value = p; d.px.value.set(1 / pw, 1 / ph); d.first.value = i ? 0 : 1; pass(M.down, q); p = q.texture; pw = q.width; ph = q.height; });
  let l = dn[4]; const z = M.up.uniforms; for (let i = 3; i >= 0; i--) { z.a.value = dn[i].texture; z.b.value = l.texture; z.px.value.set(1 / l.width, 1 / l.height); z.k.value = 0.85; pass(M.up, up[i]); l = up[i]; }
  const o = M.out.uniforms; o.a.value = src; o.bl.value = l.texture; o.t.value = t; o.s.value = fx.sub || null; o.sa.value = fx.sa || 0; o.bloom.value = 0.32 * (fx.bloom ?? 1); for (const k of ['fade', 'flash', 'bar', 'glitch']) o[k].value = fx[k] || 0; o.ca.value = fx.ca ?? 0.0007; o.vig.value = fx.vig ?? 0.5; o.grain.value = fx.grain ?? 0.03; pass(M.out, null); }

// ---------- 字型與文字 ----------
const FONTS = {}; export async function loadFonts(base) {
  const L = { black: 'NotoSansTC_900Black.ttf', med: 'NotoSansTC_500Medium.ttf', serif: 'NotoSerifTC_700Bold.ttf', orb: 'Orbitron_900Black.ttf', chak: 'ChakraPetch_600SemiBold.ttf' };
  await Promise.all(Object.entries(L).map(async ([k, f]) => { const b = await (await fetch(base + f)).arrayBuffer(); const ff = new FontFace('F' + k, b.slice(0)); await ff.load(); document.fonts.add(ff); if (k === 'black' || k === 'orb' || k === 'serif') FONTS[k] = opentype.parse(b); })); }
const fam = { black: '900 S px Fblack', med: '500 S px Fmed', serif: '700 S px Fserif', orb: '900 S px Forb,Fblack', chak: '600 S px Fchak,Fmed' };
export const fnt = (k, s) => fam[k].replace('S px', s + 'px').replace(/F(\w+)/g, '"F$1"');
const mc = document.createElement('canvas').getContext('2d');
export function measure(s, f, px, ls = 0) { mc.font = fnt(f, px); let w = 0; for (const c of s) w += mc.measureText(c).width + ls * px; return w - ls * px; }
const TV = `attribute vec4 cc;attribute vec2 co;attribute vec4 rr;varying vec2 v;varying float al;varying float vk;
uniform float p,q,st,sq,time,type,wave;uniform vec3 from,to,rot,rotq;uniform float sc,scq,rnd,rndq;
vec3 rx(vec3 a,vec3 r){float c=cos(r.x),s=sin(r.x);a.yz=mat2(c,s,-s,c)*a.yz;c=cos(r.y);s=sin(r.y);a.xz=mat2(c,-s,s,c)*a.xz;c=cos(r.z);s=sin(r.z);a.xy=mat2(c,s,-s,c)*a.xy;return a;}
void main(){v=uv;float i=cc.w;float k=clamp((p*(1.+st)-i*st),0.,1.);float g=clamp((q*(1.+sq)-i*sq),0.,1.);float e=1.-pow(1.-k,3.),f=g*g*g;
vec3 o=vec3(co,0.);o*=mix(sc,1.,e)*mix(1.,scq,f);o=rx(o,rot*(1.-e)*(1.+rr.x*rnd*.6)+rotq*f*(1.+rr.y));vec3 c=cc.xyz+from*(1.-e)+(rr.xyz)*rnd*(1.-e)+to*f+rr.zxy*rndq*f;c.y+=sin(c.x*1.3+time*2.2)*wave;
al=type>.5?step(.5,k)*(1.-g):smoothstep(0.,.5,k)*(1.-smoothstep(.4,1.,g));vk=type>.5?1.-smoothstep(0.,.12,p-i):0.;gl_Position=projectionMatrix*modelViewMatrix*vec4(c+o,1.);}`;
const TF = 'uniform sampler2D map;uniform vec3 col;uniform float glow,op;varying vec2 v;varying float al,vk;void main(){vec4 m=texture2D(map,v);float a=m.a*al*op;if(a<.003)discard;gl_FragColor=vec4(m.rgb*col*(glow+vk*2.5),a);}';
/** 一段文字，每個字是一片可以單獨飛進飛出的平面。p 進場 0→1、q 退場 0→1 */
export class Text extends THREE.Mesh {
  constructor(str, o = {}) {
    const { font = 'black', size = 1, px = 128, color = C.white, glow = 1, align = 'c', ls = 0.04, lh = 1.35, from = [0, 0, 0], to = [0, 0, 0], rot = [0, 0, 0], rotq = [0, 0, 0], sc = 1, scq = 1, rnd = 0, rndq = 0, st = 6, sq = 6, type = false, wave = 0, add = false, depth = true, stroke = 0, colors = null } = o;
    const lines = str.split('\n'), k = size / px, pad = px * 0.22, cell = px * 1.5; let n = 0; const G = []; mc.font = fnt(font, px); let cx = 0, cy = 0; const cw = 2048;
    lines.forEach((L, li) => { const w = measure(L, font, px, ls); let x = align === 'c' ? -w / 2 : align === 'r' ? -w : 0; for (const ch of L) { const m = mc.measureText(ch).width, bw = m + pad * 2; if (ch !== ' ') { if (cx + bw > cw) { cx = 0; cy += cell; } G.push({ ch, u: cx, v: cy, bw, x: x + m / 2, y: -li * px * lh + (lines.length - 1) * px * lh / 2, li, n: n++ }); cx += Math.ceil(bw); } x += m + ls * px; } });
    const cv = document.createElement('canvas'); cv.width = cy ? cw : Math.min(cw, Math.max(4, Math.ceil(cx))); cv.height = Math.ceil(cy + cell); const g = cv.getContext('2d'); g.font = fnt(font, px); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = stroke * px; g.lineJoin = 'round';
    for (const q of G) (stroke ? g.strokeText : g.fillText).call(g, q.ch, q.u + pad, q.v + cell / 2 + px * 0.02);
    const N = G.length, P = new Float32Array(N * 12), U = new Float32Array(N * 8), CC = new Float32Array(N * 16), CO = new Float32Array(N * 8), RR = new Float32Array(N * 16), I = [], rd = rng(str.length * 31 + N); G.forEach((q, i) => { const r = [rd() * 2 - 1, rd() * 2 - 1, rd() * 2 - 1, rd()], h = cell / 2 * k, w = q.bw / 2 * k; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => { const s = i * 4 + j; U.set([(q.u + (a > 0 ? q.bw : 0)) / cv.width, 1 - (q.v + (b > 0 ? 0 : cell)) / cv.height], s * 2); CC.set([q.x * k, q.y * k, 0, N > 1 ? q.n / (N - 1) : 0], s * 4); CO.set([a * w, b * h], s * 2); RR.set(r, s * 4); P.set([q.x * k + a * w, q.y * k + b * h, 0], s * 3); }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('cc', new THREE.BufferAttribute(CC, 4)); geo.setAttribute('co', new THREE.BufferAttribute(CO, 2)); geo.setAttribute('rr', new THREE.BufferAttribute(RR, 4)); geo.setIndex(I);
    const tex = new THREE.CanvasTexture(cv); tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.premultiplyAlpha = false; const f = (v) => new THREE.Vector3(...v);
    super(geo, new THREE.ShaderMaterial({ vertexShader: TV, fragmentShader: TF, transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: depth, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: tex }, col: { value: new THREE.Color(color) }, glow: { value: glow }, op: { value: 1 }, p: { value: 1 }, q: { value: 0 }, st: { value: st }, sq: { value: sq }, time: { value: 0 }, type: { value: type ? 1 : 0 }, wave: { value: wave }, from: { value: f(from) }, to: { value: f(to) }, rot: { value: f(rot) }, rotq: { value: f(rotq) }, sc: { value: sc }, scq: { value: scq }, rnd: { value: rnd }, rndq: { value: rndq } } }));
    this.frustumCulled = false; this.w = Math.max(...lines.map((l) => measure(l, font, px, ls))) * k; this.n = N; this.u = this.material.uniforms; this.renderOrder = o.order ?? 5; }
  set(p, q = 0, t = 0) { this.u.p.value = p; this.u.q.value = q; this.u.time.value = t; this.visible = p > 0 && q < 1; return this; }
  at(x, y, z = 0) { this.position.set(x, y, z); return this; } }

/** 立體字：字型輪廓 → 擠出 → 倒角。回傳每個字一個網格的群組 */
export function solid(str, { font = 'black', size = 1, depth = 0.25, bevel = 0.02, mat, ls = 0.04, align = 'c', seg = 5 } = {}) {
  const F = FONTS[font], g = new THREE.Group(), K = size / F.unitsPerEm; let x = 0; const area = (P) => { let a = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p.x * q.y - q.x * p.y; } return a / 2; }, inside = (p, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > p.y) !== (P[j].y > p.y) && p.x < (P[j].x - P[i].x) * (p.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; };
  for (const ch of str) {
    let f = F, gl = F.charToGlyph(ch); if (gl.index === 0 && ch !== ' ') { f = FONTS.black; gl = f.charToGlyph(ch); } const kk = size / f.unitsPerEm, adv = gl.advanceWidth * kk; if (ch === ' ') { x += adv + ls * size; continue; }
    const cs = []; let cur; for (const c of gl.getPath(0, 0, f.unitsPerEm).commands) { const X = c.x * kk, Y = -c.y * kk; if (c.type === 'M') { cur = new THREE.Path(); cur.moveTo(X, Y); cs.push(cur); } else if (c.type === 'L') cur.lineTo(X, Y); else if (c.type === 'Q') cur.quadraticCurveTo(c.x1 * kk, -c.y1 * kk, X, Y); else if (c.type === 'C') cur.bezierCurveTo(c.x1 * kk, -c.y1 * kk, c.x2 * kk, -c.y2 * kk, X, Y); }
    const L = cs.map((c) => { const P = c.getPoints(seg); if (P.length > 1 && P[0].distanceTo(P.at(-1)) < 1e-6) P.pop(); return { P, a: area(P) }; }).filter((q) => Math.abs(q.a) > 1e-7), big = L.reduce((a, b) => (Math.abs(b.a) > Math.abs(a.a) ? b : a)), sg = Math.sign(big.a), outs = L.filter((q) => Math.sign(q.a) === sg), holes = L.filter((q) => Math.sign(q.a) !== sg);
    const S = outs.map((o) => { const s = new THREE.Shape(o.P); s._P = o.P; s._a = Math.abs(o.a); return s; }); for (const h of holes) { const c = S.filter((s) => inside(h.P[0], s._P)).sort((a, b) => a._a - b._a)[0]; if (c) c.holes.push(new THREE.Path(h.P)); }
    const geo = new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelOffset: -bevel * 0.3, bevelSegments: 2, curveSegments: seg }); geo.translate(-adv / 2, -size * 0.36, -depth / 2);
    const m = new THREE.Mesh(geo, mat); m.position.x = x + adv / 2; m.userData.x = m.position.x; g.add(m); x += adv + ls * size; }
  const w = x - ls * size; for (const m of g.children) { m.position.x -= align === 'c' ? w / 2 : align === 'r' ? w : 0; m.userData.x = m.position.x; } g.userData.w = w; return g; }

// ---------- 實機畫面 ----------
const clips = {}, wait = []; let INFO = {}; export const setInfo = (o) => { INFO = o; };
/** 遊戲實機片段：以 30 格逐張錄下的圖片序列；只有一張就是截圖 */
export class Clip {
  constructor(n) { this.n = n; this.count = INFO[n] || 1; this.tex = new THREE.Texture(); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 4; this.tex.flipY = false; this.cur = -1; this.cache = new Map(); }
  /** 播到第幾秒（超過就停在最後一格；loop 來回播） */
  seek(t, loop = false) { let i = Math.floor(t * FPS + 1e-4); const n = this.count; if (loop && n > 1) { i = ((i % (2 * n - 2)) + 2 * n - 2) % (2 * n - 2); if (i >= n) i = 2 * n - 2 - i; } i = clamp(i, 0, n - 1); if (i !== this.cur) { this.cur = i; wait.push(this.load(i)); } return this; }
  async load(i) { const r = await fetch(`${Clip.base}${this.n}/${String(i).padStart(4, '0')}.jpg`); if (!r.ok) { console.error('缺畫面 ' + this.n + ' ' + i); return; } const b = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none' }); this.tex.image?.close?.(); if (this.w !== b.width) { this.tex.dispose(); this.w = b.width; } this.tex.image = b; this.tex.needsUpdate = true; } }
/** 一塊螢幕依序播幾段：[[片段, 從第幾秒開始], …]，每段都用原速播 */
export const reel = (m, L, t) => { let q = L[0]; for (const x of L) if (t >= x[1]) q = x; const c = clip(q[0]); c.seek(Math.max(0, t - q[1])); m.u.map.value = c.tex; const d = t - q[1]; m.u.k.value = q !== L[0] && d < 0.16 ? 0.55 + d * 2.8 : 1; };
Clip.base = 'clips/'; export const clip = (n) => (clips[n] ||= new Clip(n)); export const settle = async () => { while (wait.length) await Promise.all(wait.splice(0)); };
/** 有框的螢幕：切角、邊線、掃描線；k 開啟 0→1 */
export function screen(w, h, tex, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, o.sx || 1, o.sy || 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { map: { value: tex }, col: { value: new THREE.Color(o.color ?? C.yellow) }, wh: { value: new THREE.Vector2(w, h) }, k: { value: 1 }, op: { value: 1 }, dim: { value: 1 }, cut: { value: o.cut ?? 0.09 * Math.min(w, h) }, ln: { value: o.line ?? 0.012 * Math.min(w, h) }, bend: { value: o.bend || 0 }, crop: { value: new THREE.Vector4(...(o.crop || [0, 0, 1, 1])) }, eg: { value: o.edge ?? 1.6 } },
    vertexShader: 'varying vec2 v;uniform float bend;uniform vec2 wh;void main(){v=uv;vec3 p=position;if(abs(bend)>1e-4){float a=p.x*bend;p.z+=(1.-cos(a))/bend;p.x=sin(a)/bend;}gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D map;uniform vec3 col;uniform vec2 wh;uniform float k,op,dim,cut,ln,eg;uniform vec4 crop;void main(){vec2 p=(v-.5)*wh;vec2 q=abs(p)-wh*.5*vec2(1.,smoothstep(0.,1.,k));float d=max(q.x,q.y);float c1=dot(p-vec2(wh.x,-wh.y)*.5,vec2(.7071,-.7071))+cut*.7071;float c2=dot(p-vec2(-wh.x,wh.y)*.5,vec2(-.7071,.7071))+cut*.7071;d=max(d,max(c1,c2));if(d>0.)discard;vec2 uvv=crop.xy+v*crop.zw;vec3 c=texture2D(map,uvv).rgb*dim;float e=step(-ln,d);c=mix(c,col*eg,e);c+=col*(1.-k)*1.2;gl_FragColor=vec4(c,op);}` }));
  m.u = m.material.uniforms; return m; }
export const basic = (c, i = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), ...o });
/** 粗一點的線：沿點串拉出細管 */
export const tube = (pts, r, mat, seg = 5, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), pts.length * 6, r, seg, closed), mat);
/** 金屬要有東西可以反射：用幾條霓虹燈管與漸層做一個環境 */
let envs = {}; export function env(kind = 'neon') {
  if (envs[kind]) return envs[kind]; const s = new THREE.Scene(), b = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basic(c, i, { side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  const P = { neon: [0x0a0c16, [C.yellow, C.cyan, C.red, 0xffffff]], night: [0x0a1524, [0x9fc4ff, 0x4aa0ff, 0xffffff, 0xff9050]], dawn: [0x6a4a50, [0xffb070, 0xff7a6a, 0xfff0d0, 0x7090ff]], gold: [0x120a04, [0xffb040, 0xffd890, 0xff5020, 0xffffff]] }[kind];
  s.background = new THREE.Color(P[0]).multiplyScalar(0.6); b(-8, 3, 0, 0.6, 12, 14, P[1][0], 3.2); b(8, 1, 2, 0.6, 9, 10, P[1][1], 3); b(0, 9, 0, 14, 0.5, 3, P[1][3], 4); b(0, -4, -9, 18, 0.7, 0.5, P[1][2], 5); b(3, 5, 9, 3, 6, 0.5, P[1][3], 1.6); b(-5, -2, 9, 5, 0.6, 0.5, P[1][1], 4);
  const g = new THREE.PMREMGenerator(R); envs[kind] = g.fromScene(s, 0.03).texture; return envs[kind]; }
