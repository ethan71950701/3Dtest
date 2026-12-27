// 掃描光：無人機的偵測範圍（地上的扇形＋光錐）與搜索脈衝。偵測判定在 gigs.js，這裡只畫同一個形狀。
import * as THREE from 'three';
const N = 8, SEG = 28;
const VERT = /* glsl */ `precision highp float; in vec3 position; in vec4 iA,iB,iC; uniform mat4 uVPj; out vec3 vW; out vec3 vU; flat out vec4 vB,vC;
void main(){ float a=iA.w+position.x*iB.y, r=position.y*iB.x; vec3 p=vec3(iA.x+sin(a)*r,iA.y+.05,iA.z+cos(a)*r); if(position.z>.5&&position.y<.5) p=vec3(iA.x,iA.y+iB.z,iA.z); if(position.z>.5&&iB.w>.5){ gl_Position=vec4(2.,2.,2.,1.); return; } vW=p; vU=position; vB=iB; vC=iC; gl_Position=uVPj*vec4(p,1.); }`; // iA 位置與朝向、iB 半徑／半角／高度／種類、iC 顏色與強度（脈衝時是進度）
const FRAG = (LIN) => /* glsl */ `precision highp float; precision highp sampler2D; in vec3 vW,vU; flat in vec4 vB,vC; out vec4 o; uniform sampler2D gDepth; uniform vec3 uCam; uniform float uNear,uFar,uTime; ${LIN}
void main(){ float zf=LZ(gl_FragCoord.z),dz=LZ(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r)-zf, d=length(uCam-vW), r=vU.y*vB.x, u=vU.x, fr=fwidth(r)+1e-3, k=exp(-d*.012);
  if(vB.w>.5){ if(dz<-.05-zf*.01) discard; float q=r-vC.w*vB.x, a=smoothstep(fr+.1,0.,abs(q))*1.6+smoothstep(-7.,0.,q)*step(q,0.)*.22+smoothstep(fr+.03,0.,abs(fract(r/3.)-.5)*3.)*step(q,0.)*smoothstep(-9.,0.,q)*.25; o=vec4(vC.rgb*a*k*(1.-vC.w)*1.4,0.); return; } // 搜索脈衝
  if(vU.z>.5){ if(dz<=0.) discard; float a=.05*(1.-vU.y*.55)*smoothstep(0.,.5,dz)*smoothstep(.3,2.,d); a*=.75+.25*sin(r*5.-uTime*6.); o=vec4(vC.rgb*a*vC.w*k,0.); return; }
  if(dz<-.05-zf*.01) discard; float s=(1.-abs(u))*vB.y*max(r,.3), fs=fwidth(s)+1e-3, e=smoothstep(.05+fs,.02,s)+smoothstep(.06+fr,.02,vB.x-r); float w=sin(uTime*2.2)*.92, l=abs(u-w)*vB.y*r; e+=smoothstep(.05+fs,0.,l)*.8+smoothstep(1.4,0.,l)*.16*step(0.,(u-w)*-cos(uTime*2.2));
  float f=fract(r*.5-uTime*.5); e+=smoothstep(.12,0.,abs(f-.5))*.10; o=vec4(vC.rgb*(e*.62+.085)*smoothstep(.0,1.4,r)*vC.w*k,.0); }`;

export class Scan {
  constructor(E, mat, lin) {
    const p = [], g = this.g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < SEG; i++) { const a = i / SEG * 2 - 1, b = (i + 1) / SEG * 2 - 1; p.push(a, 0, 0, a, 1, 0, b, 1, 0, a, 0, 0, b, 1, 0, b, 0, 0, a, 0, 1, a, 1, 1, b, 1, 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.at = {}; for (const k of ['iA', 'iB', 'iC']) { const a = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.m = new THREE.Mesh(g, mat(VERT, FRAG(lin), { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = -3; E.ts.add(this.m);
  }
  /** l：[{ x, y, z, yaw, r 半徑, a 半角, h 光源高度, pulse, col, k 強度或進度 }] */
  update(l) { const n = Math.min(N, l?.length || 0); this.m.visible = n > 0; if (!n) return; for (let i = 0; i < n; i++) { const o = l[i]; this.at.iA.array.set([o.x, o.y, o.z, o.yaw || 0], i * 4); this.at.iB.array.set([o.r, o.a, o.h || 0, o.pulse ? 1 : 0], i * 4); this.at.iC.array.set([...o.col, o.k], i * 4); } this.g.instanceCount = n; for (const k in this.at) this.at[k].needsUpdate = true; }
}
