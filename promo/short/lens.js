// 鏡頭景深：每個像素用實際距離算失焦大小，亮點散成圓形散景。前景的鐵絲網與雨珠是真的放在街上的一個平面，失焦用解析式算，所以沒有雜點
import * as THREE from '../../vendor/three.module.min.js';
const V = `precision highp float;in vec3 position;void main(){gl_Position=vec4(position,1.);}`, F = `precision highp float;precision highp sampler2D;out vec4 o;uniform sampler2D tC,gDepth;uniform vec2 uGSize,uOut;uniform vec3 uCam,uX,uY,uZ,uFP,uFX,uL;uniform vec2 uTan;uniform float uNear,uFar,uMax,uFence;
// uL：x 光圈換算成像素、y 對焦距離、z 沒用到
float dep(vec2 p){float z=texelFetch(gDepth,ivec2(clamp(p/uOut,0.,.9999)*uGSize),0).r*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
float coc(float z){return min(uMax,uL.x*abs(1./z-1./uL.y));}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 P=gl_FragCoord.xy;float z=dep(P),c=coc(z);vec3 s=texture(tC,P/uOut).rgb;float n=1.;
for(int i=1;i<220;i++){float r=sqrt(float(i)/220.)*uMax,a=float(i)*2.39996323;vec2 q=P+vec2(cos(a),sin(a))*r;float zs=dep(q),cs=coc(zs);if(zs>z)cs=min(cs,c*1.6);float m=smoothstep(r-1.,r+1.,cs);vec3 t=min(texture(tC,q/uOut).rgb,vec3(24.));float w=m*(1.+min(dot(t,vec3(.33)),6.)*.5);s+=t*w;n+=w;}
s/=n;
if(uFence>.004){vec2 k=(P/uOut*2.-1.)*uTan;vec3 d=uZ+uX*k.x+uY*k.y,N=cross(uFX,vec3(0,1,0));float t=dot(uFP-uCam,N)/dot(d,N);if(t>.05){vec3 w=uCam+d*t;vec2 q=vec2(dot(w-uFP,uFX),w.y);float px=t*uTan.y*2./uOut.y,C=min(uMax*2.6,uL.x*abs(1./t-1./uL.y))*px,L=.062,rw=.0021;vec2 g=vec2(q.x+q.y,q.x-q.y)*.70710678;g+=.0016*sin(g.yx*31.4159/L*.2);
float R2=C*C+rw*rw,cov=1.;for(int e=0;e<2;e++){float v=e==0?g.x:g.y,b=floor(v/L);for(int i=-3;i<=4;i++){float x=v-(b+float(i))*L;cov*=1.-clamp(4.*rw*sqrt(max(R2-x*x,0.))/(3.14159*R2),0.,1.);}}
vec3 lit=mix(vec3(.9,.10,.42),vec3(.06,.62,.80),smoothstep(-.35,.35,q.x+.25*sin(q.y*3.)))*.42;s=mix(s,lit+s*.12,(1.-cov)*min(1.,uFence*3.));
vec2 b=floor(g/L);for(int j=-3;j<=4;j++)for(int i=-3;i<=4;i++){vec2 id=b+vec2(i,j);float r=h(id);if(r>.24)continue;float rd=mix(.0026,.0058,h(id+7.3)),D2=C*C+rd*rd;vec2 x=g-id*L-vec2(.0022,-.0022);float l=dot(x,x)/D2;if(l>1.)continue;float f=h(id+3.1),hi=min(2.6,70.*rd*rd/D2);vec3 col=f<.35?vec3(1.,.16,.5):f<.65?vec3(.1,.8,1.):f<.85?vec3(1.,.62,.16):vec3(1.);float e=smoothstep(1.,.82,l),sh=C<rd?.10+1.6*smoothstep(.32,.0,length(x/rd-vec2(-.25,.3)))+.5*smoothstep(.5,1.,l):.62+.55*l;s+=col*hi*sh*e*uFence*(C<rd?1.:.62);}}}
o=vec4(s,1.);}`;
export function lens(E) {
  const U = E.U, v = () => ({ value: new THREE.Vector3() }), un = { tC: { value: null }, gDepth: U.gDepth, uGSize: U.uGSize, uOut: { value: new THREE.Vector2() }, uCam: v(), uX: v(), uY: v(), uZ: v(), uFP: v(), uFX: v(), uL: v(), uTan: { value: new THREE.Vector2() }, uNear: U.uNear, uFar: U.uFar, uMax: { value: 0 }, uFence: { value: 0 } }, M = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: F, uniforms: un, depthTest: false, depthWrite: false });
  const copy = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: `precision highp float;out vec4 o;uniform sampler2D tC;uniform vec2 uOut;void main(){o=texture(tC,gl_FragCoord.xy/uOut);}`, uniforms: { tC: un.tC, uOut: un.uOut }, depthTest: false, depthWrite: false });
  const top = new THREE.Scene(); top.matrixWorldAutoUpdate = false; let rt = null, use = null; const L = { top, on: null, fence: null };
  const B0 = E.bloom.bind(E), F0 = E.finish.bind(E);
  E.bloom = (out) => { use = null; if (!E.view && (L.on || top.children.some((m) => m.visible))) { const w = E.ow, h = E.oh, C = E.cam, r = E.r; if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); }
    un.tC.value = out; un.uOut.value.set(w, h); if (L.on) { const [f, A, m] = L.on, tn = Math.tan(C.fov * Math.PI / 360); C.matrixWorld.extractBasis(un.uX.value, un.uY.value, un.uZ.value); un.uZ.value.negate(); un.uCam.value.copy(C.position); un.uTan.value.set(tn * C.aspect, tn); un.uL.value.set(A * h / 2 / tn, f, 0); un.uMax.value = m * h; un.uFence.value = L.fence ? L.fence.k : 0; if (L.fence) { un.uFP.value.set(...L.fence.p); un.uFX.value.set(Math.cos(L.fence.a), 0, -Math.sin(L.fence.a)); } }
    E.pass(L.on ? M : copy, rt); if (top.children.some((m) => m.visible)) { const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(rt); r.render(top, E.qc); r.autoClear = ac; } use = rt.texture; } B0(use || out); };
  E.finish = (out) => { const p = E.q.photo; if (p && globalThis.SPP) { E.q.photo = 0; U.uGl.value = 0; U.uHurt.value.set(0, 0); U.uHit.value = 0; } /* 拍照模式會把擋風玻璃的雨刷和水珠關掉；真實曝光要留著 */ try { F0(use || out); } finally { E.q.photo = p; use = null; } }; return L;
}
