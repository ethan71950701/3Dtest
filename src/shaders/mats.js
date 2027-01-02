// 開機時由顯示卡烘焙的無縫材質（四層陣列貼圖，含多級縮圖）。只給光柵化使用，光追命中點不取樣。
// 每層 RG = 法線斜率、B = 明暗（平均約 0.5）、A = 遮罩：0 柏油石粒（A 高度）、1 路面龜裂（A 裂縫）、2 水泥（A 孔洞與髮絲裂縫）、3 舊油漆（A 剝落場，用門檻值切）
import * as THREE from 'three';
export const SIZE = 1024;
const VERT = /* glsl */ `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position,1.); }`;
const FRAG = /* glsl */ `precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform int uK;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p,float N){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 a=mod(i,N),b=mod(i+1.,N); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fb(vec2 u,float N,int k){ float s=0.,a=.5,w=0.; for(int i=0;i<k;i++){ s+=a*vn(u*N+float(i)*3.,N); w+=a; a*=.5; N*=2.; } return s/w; } // u 為 0..1，任何 N 都能無縫接合
/** 蜂巢：x 到最近點、y 到邊界的距離、z 這一格的亂數 */
vec3 vo(vec2 u,float N){ vec2 p=u*N,i=floor(p),f=p-i; vec2 mg,mr; float d=9.; float id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,N),r=g+.12+.76*h2(c+N)-f; float q=dot(r,r); if(q<d){ d=q; mr=r; mg=g; id=h1(c+N*2.+.5); } } float e=9.; for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),r=g+.12+.76*h2(mod(i+g,N)+N)-f; vec2 q=r-mr; if(dot(q,q)>1e-4) e=min(e,dot(.5*(mr+r),normalize(q))); } return vec3(sqrt(d),e,id); }
/** 回傳 x 高度、y 明暗、z 遮罩 */
vec3 M(vec2 u){
  if(uK==0){ vec3 a=vo(u,58.),b=vo(u+.37,131.); float sa=smoothstep(.0,.2,a.y)*(.45+.55*a.z), sb=smoothstep(.0,.22,b.y)*(.35+.65*b.z), big=step(.42,a.z), t=mix(sb*.62,sa,big), id=big>.5?a.z:b.z; float g=fb(u,180.,2); return vec3(t+.12*g,.26+t*.34*(.55+fract(id*17.3)*.9)+.12*g,t); }
  if(uK==1){ vec2 w=u+(vec2(fb(u,14.,4),fb(u+.31,14.,4))-.5)*.05; vec3 a=vo(w,5.),b=vo(w+.13,38.); float cut=smoothstep(.5,.6,fb(u+.7,5.,3)), al=smoothstep(.62,.7,fb(u+.2,4.,4)); float c=(1.-smoothstep(.004,.015,a.y))*cut, d=(1.-smoothstep(.03,.13,b.y))*al; float k=max(c,d*.85), z=fb(u,6.,5); return vec3(-k*.9-al*.12*(1.-b.z*.6),.5+(z-.5)*.75-al*.05+al*(b.z-.5)*.1,k); }
  if(uK==2){ float n=fb(u,5.,7), g=fb(u,140.,2), s=fb(u*vec2(1.,1.)+.4,18.,4); vec3 p=vo(u,46.), q=vo(u+.21,97.), c=vo(u+(vec2(fb(u,20.,4),fb(u+.5,20.,4))-.5)*.06,3.); float hole=step(.8,p.z)*(1.-smoothstep(.10,.16+.12*fract(p.z*31.),p.x))+step(.86,q.z)*(1.-smoothstep(.10,.2,q.x))*.8; float cr=(1.-smoothstep(.002,.007,c.y))*smoothstep(.45,.6,fb(u+.8,6.,3)); float m=min(1.,hole+cr); return vec3(n*.5+g*.16-m*.8,.5+(n-.5)*.85+(s-.5)*.35+(g-.5)*.14-m*.3,m); }
  float n=fb(u,7.,7), g=fb(u,120.,3), d=fb(vec2(u.x,u.y)+.3,26.,3); return vec3(g*.35+d*.2,.5+(d-.5)*.55+(g-.5)*.2,n); }
void main(){ float e=1./${SIZE}.; vec3 c=M(vUv),x=M(vUv+vec2(e,0.)),y=M(vUv+vec2(0.,e)); float k=uK==0?1.9:uK==1?1.5:uK==2?2.6:3.; o=vec4(clamp(vec2(c.x-x.x,c.x-y.x)*k+.5,0.,1.),clamp(c.y,0.,1.),clamp(c.z,0.,1.)); }`;

/** 烘焙用的小場景。電腦會先送去編譯（bakeMats 的 pre），用到時已經編好 */
export function bakeScene() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { uK: { value: 0 } }, depthTest: false, depthWrite: false }), q = new THREE.Mesh(g, m), s = new THREE.Scene(), c = new THREE.Camera(); q.frustumCulled = false; s.add(q); return { g, m, s, c };
}
export function bakeMats(r, aniso, pre) {
  const rt = new THREE.WebGLArrayRenderTarget(SIZE, SIZE, 4, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, anisotropy: Math.min(aniso, r.capabilities.getMaxAnisotropy()) });
  const { g, m, s, c } = pre || bakeScene();
  for (let k = 0; k < 4; k++) { rt.texture.generateMipmaps = k === 3; /* 畫完最後一層才產生縮圖 */ m.uniforms.uK.value = k; m.uniformsNeedUpdate = true; r.setRenderTarget(rt, k); r.render(s, c); }
  r.setRenderTarget(null); g.dispose(); m.dispose(); rt.texture.userData.rt = rt; return rt.texture;
}

/** 把實拍貼圖（assets/tex，CC0）蓋到第 0、2 層；沒載到就維持程式算出來的花紋 */
export async function photoMats(r, tex, { U, aniso }) {
  const rt = tex.userData.rt, base = new URL('../../assets/tex/', import.meta.url).href, list = [[0, 'grit'], [2, 'wall']];
  const get = async (n, w) => { const res = await fetch(base + n + '.webp'); if (!res.ok) throw new Error(n); const t = new THREE.Texture(await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: w, resizeQuality: 'high' } : null) })); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const CW = 1024 /* 2K 試過：畫面上分不出差別 */, imgs = await Promise.all(list.map(([, n]) => get(n))), cols = await Promise.all(['grit_col', 'wall_col'].map((n) => get(n)));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o=texture(t,vUv); }', uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), q = new THREE.Mesh(g, m), s = new THREE.Scene(), c = new THREE.Camera(); q.frustumCulled = false; s.add(q);
  list.forEach(([k], i) => { rt.texture.generateMipmaps = i === list.length - 1; m.uniforms.t.value = imgs[i]; m.uniformsNeedUpdate = true; r.setRenderTarget(rt, k); r.render(s, c); });
  const C = new THREE.WebGLArrayRenderTarget(CW, CW, 2, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, type: THREE.UnsignedByteType, anisotropy: Math.min(aniso, r.capabilities.getMaxAnisotropy()) });
  cols.forEach((t, k) => { C.texture.generateMipmaps = k === 1; m.uniforms.t.value = t; m.uniformsNeedUpdate = true; r.setRenderTarget(C, k); r.render(s, c); });
  r.setRenderTarget(null); g.dispose(); m.dispose(); for (const t of [...imgs, ...cols]) { t.image.close?.(); t.dispose(); }
  U.tPhoto.value.dispose(); U.tPhoto.value = C.texture;
}

/** 取樣函式：放在 COMMON 之前，只有光柵化的著色器會加上 */
export const MAT_LIB = /* glsl */ `#define MATS
precision highp float; precision mediump sampler2DArray; uniform sampler2DArray tMat,tShop,tPhoto; uniform float uShop; vec2 mGx,mGy; vec3 mPx,mPy; // 目前像素的世界 xz 與局部座標梯度
vec4 mtex(float k,vec2 q,vec2 dx,vec2 dy,float sz){ vec4 t=textureGrad(tMat,vec3(q/sz,k),dx/sz,dy/sz); t.xy-=.5; return t; }
// 實拍貼圖的顏色（k：0 路面、1 水泥牆），除掉平均色後的「相對色」，乘在原本的顏色上：只帶進色斑、污漬與剝落，不改整體明暗與色調。還沒載到時是 1
vec3 photo(float k,vec2 q,vec2 dx,vec2 dy,float sz){ return textureGrad(tPhoto,vec3(q/sz,k),dx/sz,dy/sz).rgb*1.992; }
`;
