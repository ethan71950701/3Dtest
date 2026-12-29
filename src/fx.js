// 粒子與標記特效：輪胎煙、水花、碰撞火花、氮氣尾焰、胎痕、全息任務標記。
// CPU 只負責「出生」，之後的運動全在頂點著色器；都畫在半透明場景，和 G-buffer 深度比對。
import * as THREE from 'three';
import { NavLine } from './navline.js';
import { groundY } from './vehicles.js';
import { Scan } from './scan.js';

const NP = 1536, NS = 384, NM = 16; // 粒子、胎痕、標記上限
const SMOKE = 0, SPRAY = 1, SPARK = 2, FIRE = 3, DARK = 4, GLASS = 5, SHEET = 11;
const LIN = /* glsl */ `float LZ(float z){ return 2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); }`;
const NOISE = /* glsl */ `float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
const VOL = /* glsl */ `uniform vec3 uAmb; uniform vec4 uLit; vec3 vol(vec3 c){ vec4 v=textureLod(tVol,vec3((c.x-uVolO.x)*uVolO.z+.5,sqrt(clamp(c.y+.6,0.,239.)/240.),(c.z-uVolO.y)*uVolO.z+.5),0.); return v.rgb*uLit.x+uAmb*(v.a*.4); }`; // 後半是白天的天空光

// iA = 出生位置, 出生時間；iB = 速度, 壽命；iC = 種類, 大小, 亂數, 濃度
const PART_VERT = /* glsl */ `precision highp float; precision highp sampler3D;
in vec3 position; in vec4 iA,iB,iC; uniform mat4 uVPj; uniform vec3 uCam,uVolO; uniform float uTime; uniform sampler3D tVol; uniform vec4 uTail; out vec2 vU; out vec4 vC; out vec3 vL; flat out int vK;
${VOL}
void main(){ float t=uTime-iA.w; vU=position.xy; vK=int(iC.x+.5); gl_Position=vec4(2.,2.,2.,1.); vC=vec4(0.); vL=vec3(0.); if(t<0.||t>=iB.w) return; float a=t/iB.w;
  const float KD[12]=float[12](1.7,2.6,.9,2.,1.3,.7,.02,.02,.02,.5,.02,.9), KG[12]=float[12](.55,-4.2,-9.8,2.4,1.1,-9.8,0.,0.,0.,-9.8,0.,-9.8); bool puff=vK==0||vK==4, shot=vK==6||vK==7, thin=vK==2||vK==5||shot; float k=KD[vK], g=KG[vK]; float e=(1.-exp(-k*t))/k; vec3 p=iA.xyz+iB.xyz*e+vec3(0.,.5*g*t*t,0.); p.y=max(p.y,thin?.02:.06); vec3 vel=iB.xyz*exp(-k*t)+vec3(0.,g*t,0.);
  if(vK==10){ vec3 q=iA.xyz+iB.xyz*(position.y*.5+.5),ax=normalize(iB.xyz),r=normalize(cross(ax,normalize(uCam-q))); float d=length(uCam-q); gl_Position=uVPj*vec4(q+r*position.x*(iC.y*(1.+a*1.5)*clamp(d*.09,.05,1.)+d*.0013),1.); vU=vec2(position.x,0.); vC=vec4(mix(vec3(.75,.7,1.),vec3(.22,.12,1.),a)*14.*(1.-a)*(1.-a)*iC.w,0.); return; } // 電磁光束：速度欄位是長度向量
  vec3 f=normalize(uCam-p); float d=length(uCam-p);
  if(vK==8){ vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); gl_Position=uVPj*vec4(p+f*.03+(r*position.x+u*position.y)*iC.y*(.8+.5*a),1.); vC=vec4(iC.z,1.-a*.6,iC.w,0.); return; } // 槍口火光
  if(vK==9){ float w=t*27.+iC.z*40.; vec3 ax=normalize(vec3(sin(w),cos(w),sin(w*.37+iC.z*9.))),r=normalize(cross(ax,f)); p.y=max(p.y,.02); gl_Position=uVPj*vec4(p+ax*position.y*.0095*iC.y+r*position.x*(.0045*iC.y+d*.0003),1.); vC=vec4((vol(p)*3.+.05)*vec3(1.,.66,.24),0.); vC.a=9.; return; } // 彈殼
  if(vK==11){ vec3 ax=normalize(vel+vec3(1e-4,1e-3,0.)),r=normalize(cross(ax,f)); float w=iC.y*(.55+1.1*sqrt(a)),l=w*(1.05+min(length(vel)*.07,.9)); p+=ax*position.y*l+r*position.x*w; float fd=smoothstep(0.,.05,a)*smoothstep(1.,.72,a)*smoothstep(.8,2.4,d)*smoothstep(110.,60.,d); vC=vec4(iC.z,a,d,fd*iC.w); vec3 q=p-uTail.xyz; vL=vol(p); vL=mix(vL,vec3(dot(vL,vec3(.3,.55,.15))),.72)*vec3(.88,1.,1.18)*1.15+.006+vec3(1.,.03,.05)*uTail.w*.2/(1.+dot(q,q)*2.2); if(fd<.003) return; gl_Position=uVPj*vec4(p,1.); return; } // 水片
  if(thin){ vec3 ax=normalize(vel+vec3(1e-4)); vec3 r=normalize(cross(ax,f)); float len=shot?4.:.03+length(vel)*.016; p+=ax*position.y*len+r*position.x*(shot?.03+d*.0034:.006+d*.0007); vC=shot?vec4((vK==6?vec3(.25,.95,1.):vec3(1.,.42,.08))*85.*smoothstep(1.,7.,d),0.):vec4((vK==5?vec3(.45,.62,.7)*1.5:mix(vec3(1.,.62,.22),vec3(1.,.16,.02),a)*18.)*(1.-a)*iC.w,0.); }
  else { vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float sz=iC.y*(puff?.35+sqrt(a)*1.9:(vK==3?(.45+sqrt(a)*1.1)*(1.-.45*a):.45+a*2.)); p+=(r*position.x+u*position.y*(puff?.85:(vK==3?1.25:.7)))*sz; float fade=smoothstep(0.,puff?.12:.06,a)*(1.-a)*(1.-a)*smoothstep(1.2,4.2,d)*smoothstep(150.,90.,d); vC=vec4(vec3(iC.z),fade*iC.w);
    vec3 q=p-uTail.xyz; vL=vol(p)*2.3+.016+vec3(1.,.03,.05)*uTail.w*(vK==0?.8:.22)/(1.+dot(q,q)*2.2); vL=mix(vL,vec3(dot(vL,vec3(.3,.55,.15))),puff?.35:.7)*(puff?vec3(1.):vec3(.86,1.,1.2)); if(vK==4) vL=vL*.16+vec3(.05,.014,.003)*(1.-a)*(1.-a); if(vK==3) vL=mix(vec3(1.,.55,.14)*7.,vec3(1.,.13,.01)*2.6,smoothstep(0.,.7,a)); if(fade<.003) return; }
  gl_Position=uVPj*vec4(p,1.); }`;
const PART_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vU; in vec4 vC; in vec3 vL; flat in int vK; out vec4 o; uniform sampler2D gDepth; uniform float uNear,uFar,uTime; ${LIN} ${NOISE}
void main(){ float dz=LZ(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r)-LZ(gl_FragCoord.z); if(dz<=0.) discard;
  if(vK==8){ float l=length(vU),an=atan(vU.y,vU.x),q=vC.x*40.; float st=pow(abs(cos(an*2.5+q)),7.)*.75+pow(abs(cos(an*1.5-q)),14.)*.5; float a=smoothstep(.42,.0,l)*1.5+st*smoothstep(1.,.05,l)*smoothstep(0.,.1,l); a*=.7+.6*vn(vU*6.+q); o=vec4((vC.z>1.5?mix(vec3(.2,.1,1.),vec3(.8,.75,1.),clamp(a*1.1-.2,0.,1.)):mix(vec3(1.,.34,.06),vec3(1.,.86,.6),clamp(a*1.1-.2,0.,1.)))*a*vC.y*11.,0.); return; }
  if(vK==11){ // 一片薄水：邊緣厚、中間透，越飛越破，最後只剩水絲與水珠
    float s=vC.x*57.,age=vC.y; vec2 q=vec2(vU.x*2.1+s,vU.y*1.15-s*1.7); q+=(vec2(vn(q*1.7),vn(q*1.7+9.))-.5)*.9; float n=vn(q*1.6)*.46+vn(q*vec2(4.6,2.6))*.32+vn(q*vec2(11.,7.))*.22; float m=(1.-vU.x*vU.x)*(1.-pow(abs(vU.y),2.4)); float h0=n*(.35+.85*m),t=mix(.47,.70,age), w=.05+.004*vC.z;
    float body=smoothstep(t,t+w,h0), rim=body*smoothstep(t+w*3.4,t+w*.6,h0), dr=smoothstep(.80,.9,vn(q*vec2(17.,13.)))*smoothstep(.12,.5,m)*(.35+age); float a=clamp(body*(.07+.93*rim)+dr*.8,0.,1.)*vC.a*smoothstep(0.,.12,dz); float gl=pow(vn(q*vec2(8.,5.)+3.),6.)*5.; o=vec4(vL*(body*.10+rim*.75+dr*2.4+gl*rim*1.3)*vC.a*smoothstep(0.,.12,dz),a*.32); return; }
  if(vK==9){ float e=1.-vU.x*vU.x; o=vec4(vC.rgb*(.25+1.6*e*e*e),1.); return; }
  if(vK==2||vK==5||vK>5){ float a=(1.-vU.x*vU.x)*(1.-vU.y*vU.y); o=vec4(vC.rgb*a,0.); return; }
  if(vK==3){ float q=vC.x*40.,b=vn(vec2(vU.x*2.2+q,vU.y*1.7-uTime*2.6+q))*.65+vn(vec2(vU.x*5.-q,vU.y*3.6-uTime*4.4))*.35, r=length(vU*vec2(1.+.35*max(vU.y,0.),1.)); float a=smoothstep(.95,.1,r+.9*(b-.42))*min(vC.a*1.6,1.)*smoothstep(0.,.35,dz); o=vec4(vL*a*(.35+b),a*.22); return; }
  bool pf=vK==0||vK==4;
  float s=vC.x*60.,l=length(vU); float n=pf?vn(vU*1.9+s+uTime*.25)*.6+vn(vU*4.3-s-uTime*.35)*.4:vn(vU*3.6+s)*.45+vn(vU*9.-s)*.55; float a=smoothstep(1.,.15,l+.7*(n-.5))*vC.a*smoothstep(0.,pf?.7:.35,dz)*(pf?.55+.6*n:smoothstep(-.1,.95,n)*.8); a=clamp(a,0.,1.);
  o=vec4((vL*(pf?.9:1.35)+(pf?vec3(.004):vec3(.014,.017,.022)))*a,a*(vK==4?1.:(pf?.9:.6))); }`;

// 氮氣尾焰：貼在車尾排氣口，沿車身後方拉長的十字面片
const JET_VERT = /* glsl */ `precision highp float; in vec3 position; in vec3 iJ; uniform mat4 uVPj; uniform vec4 uJ0,uJ1,uJ2,uJP; uniform vec3 uCam; uniform float uJet; out vec2 vU; out float vR;
void main(){ vU=vec2(position.x,position.y*.5+.5); vR=iJ.z; float len=(.55+1.25*uJet)*uJet; vec3 b=vec3(sign(iJ.x)*uJP.x,uJP.y,uJP.z), tip=b-vec3(0.,0.,len); vec3 B=vec3(dot(uJ0,vec4(b,1.)),dot(uJ1,vec4(b,1.)),dot(uJ2,vec4(b,1.))),T=vec3(dot(uJ0,vec4(tip,1.)),dot(uJ1,vec4(tip,1.)),dot(uJ2,vec4(tip,1.))); vec3 ax=normalize(T-B+vec3(1e-5)),c=mix(B,T,vU.y); vec3 r=normalize(cross(ax,normalize(uCam-c))); vec3 u=cross(ax,r); float w=.15; gl_Position=uVPj*vec4(iJ.z<.5?c+r*position.x*w:B+ax*.02+(r*position.x+u*position.y)*(.1+.1*uJet),1.); if(uJet<.02) gl_Position=vec4(2.,2.,2.,1.); }`;
const JET_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vU; in float vR; out vec4 o; uniform sampler2D gDepth; uniform float uTime,uJet; ${NOISE}
void main(){ if(gl_FragCoord.z>texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r) discard; float x=abs(vU.x),y=vU.y;
  if(vR>.5){ float l=length(vec2(vU.x,y*2.-1.)); o=vec4(vec3(.25,.55,1.)*exp(-l*l*5.)*smoothstep(1.,.7,l)*5.*uJet,0.); return; }
  float n=vn(vec2(vU.x*2.5,y*5.-uTime*16.)); float w=mix(.52,.06,pow(y,.7))*(1.+.35*(n-.5)); float c=smoothstep(w,w*.15,x),h2=smoothstep(w*1.9,0.,x); float dm=.75+.25*cos(y*22.); // 馬赫環（固定位置）
  vec3 col=vec3(.75,.9,1.)*c*c*9.*dm+mix(vec3(.1,.4,1.),vec3(.95,.12,.75),smoothstep(.15,.85,y))*h2*3.4; o=vec4(col*(1.-smoothstep(.55,1.,y+.2*(n-.5)))*smoothstep(0.,.04,y)*uJet,0.); }`;

// 胎痕：iA = 起點 xz, 終點 xz；iB = 高度, 出生時間, 濃度, 寬
const SKID_VERT = /* glsl */ `precision highp float; in vec3 position; in vec4 iA,iB; uniform mat4 uVPj; uniform vec3 uCam; uniform float uTime; out vec2 vU; out float vA;
void main(){ float t=uTime-iB.y; vU=position.xy; vA=iB.z*smoothstep(22.,12.,t)*step(0.,t); vec2 d=iA.zw-iA.xy; vec2 n=normalize(vec2(-d.y,d.x)+1e-6); vec2 p=mix(iA.xy,iA.zw,position.y*.5+.5)+n*position.x*iB.w; vA*=smoothstep(110.,60.,length(vec3(p.x,iB.x,p.y)-uCam)); gl_Position=vA<.004?vec4(2.,2.,2.,1.):uVPj*vec4(p.x,iB.x,p.y,1.); }`;
const SKID_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vU; in float vA; out vec4 o; uniform sampler2D gDepth; uniform float uNear,uFar; ${LIN}
void main(){ float z=LZ(gl_FragCoord.z); if(abs(z-LZ(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r))>.02+z*.012) discard; o=vec4(0.,0.,0.,vA*smoothstep(1.,.55,abs(vU.x))*(.8+.2*cos(vU.x*14.))); }`;

// 標記：iM = x, z, 半徑, 種類(0 起點 1 檢查點 2 終點 3 導航)；iMC = rgb, 地面高
const MARK_VERT = /* glsl */ `precision highp float; in vec3 position; in float part; in vec4 iM,iMC; uniform mat4 uVPj; uniform vec3 uCam; out vec3 vP; out vec3 vW; flat out vec4 vM; flat out vec3 vC; flat out float vPt; flat out float vH;
void main(){ float k=iM.w; bool way=k>2.5; float R=way?min(iM.z,.55):iM.z, H=way?46.:(k>1.5?22.:(k>.5?9.:(k>.1?.01:7.))); vP=position; vPt=part; vM=iM; vC=iMC.rgb; vH=H; vec3 p=part<.5?vec3(position.x*R,position.y*H,position.z*R):vec3(position.x*iM.z*1.5,.05,position.z*iM.z*1.5); p+=vec3(iM.x,iMC.w,iM.y); vW=p; gl_Position=uVPj*vec4(p,1.); }`;
const MARK_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec3 vP,vW; flat in vec4 vM; flat in vec3 vC; flat in float vPt,vH; out vec4 o; uniform sampler2D gDepth; uniform vec3 uCam; uniform float uNear,uFar,uTime; ${LIN}
float ln(float x,float c,float w,float f){ return smoothstep(w+f,w,abs(x-c)); }
void main(){ float zf=LZ(gl_FragCoord.z),dz=LZ(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r)-zf; float k=vM.w,R=vM.z; vec3 V=uCam-vW; float d=length(V),fog=exp(-d*.0045),nr=smoothstep(1.2,3.4,length(uCam.xz-vM.xy)/max(R,1.)); // nr：鏡頭進到圈內就淡掉，不蓋住畫面
  if(vPt>.5){ if(dz<-.03-zf*.008) discard; float r=length(vP.xz)*1.5; if(r>1.5) discard; float an=atan(vP.z,vP.x)/6.2831853, fw=fwidth(r)+1e-4; float a=smoothstep(1.5,.95,r)*smoothstep(.2,1.,r)*.16; float w=.035/max(R,1.)*2.; a+=ln(r,1.,w,fw)*1.1; if(k<2.5){ float s=abs(fract(an*(k<.5?3.:8.)+uTime*.05)-.5); a+=ln(r,.86,w*1.6,fw)*smoothstep(.30,.27,s)*.7; } o=vec4(vC*a*fog*1.5*mix(.28,1.,nr),0.); return; }
  if(dz<=0.) discard; vec3 n=normalize(vec3(vP.x,0.,vP.z)); float y=vP.y, m=y*vH, an=atan(vP.z,vP.x)/6.2831853, fy=fwidth(m)+1e-4; float side=1.-abs(dot(n,normalize(vec3(V.x,0.,V.z)))); float a;
  if(k>2.5){ a=(1.-side)*(1.-side)*.55*(1.-y)*(.8+.2*sin(m*.9-uTime*2.)); a*=mix(.35,1.,smoothstep(8.,40.,d)); }
  else { a=(.10+.5*side*side)*pow(1.-y,2.6)*.8; a+=ln(m,.12,.03,fy)*.9; float ga=an*(k>1.5?24.:16.);
    if(k>1.5){ vec2 c=vec2(ga,(m-1.5)/.42); float ck=mod(floor(c.x)+floor(c.y),2.); a+=ck*step(0.,c.y)*step(c.y,2.)*.55; }
    else if(k>.5){ float t=m-1.6-abs(fract(ga*.5)-.5)*1.1; for(int i=0;i<3;i++) a+=ln(t,float(i)*.55,.10,fy)*(.5-.12*float(i))*(.6+.4*sin(uTime*2.2-float(i)*1.1)); }
    else a+=ln(m,1.7,.05,fy)*smoothstep(.36,.32,abs(fract(ga*.25+uTime*.06)-.5))*.8; }
  a*=smoothstep(.4,3.5,d)*clamp(dz*2.,0.,1.); if(k<2.5) a*=mix(.05,1.,nr); o=vec4(vC*a*fog*1.35,a*.06); }`;

export class FX {
  constructor(E, mat) {
    this.E = E; const add = { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const v4 = () => ({ value: new THREE.Vector4() }), quad = new THREE.PlaneGeometry(2, 2); this.u = { uTail: v4(), uJ0: v4(), uJ1: v4(), uJ2: v4(), uJP: v4(), uJet: { value: 0 }, uVolO: { value: new THREE.Vector3(0, 0, 1 / 1240) } }; // uVolO：輻照體積中心 xz 與 1/邊長
    const mesh = (n, attrs, vs, fs, uni, order, base = quad) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) if (k !== 'uv' && k !== 'normal') g.setAttribute(k, base.attributes[k]); const at = {};
      for (const [k, s] of Object.entries(attrs)) { const a = at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = n;
      const m = new THREE.Mesh(g, mat(vs, fs, add, Object.fromEntries(uni.map((k) => [k, this.u[k]])))); m.frustumCulled = false; m.visible = false; m.renderOrder = order; E.ts.add(m); return { m, g, at, n, head: 0, lo: 0, cnt: 0, end: -1e9 };
    };
    this.sk = mesh(NS, { iA: 4, iB: 4 }, SKID_VERT, SKID_FRAG, [], -5); this.pt = mesh(NP, { iA: 4, iB: 4, iC: 4 }, PART_VERT, PART_FRAG, ['uTail', 'uVolO'], 5); this.jt = mesh(4, { iJ: 3 }, JET_VERT, JET_FRAG, ['uJ0', 'uJ1', 'uJ2', 'uJP', 'uJet'], 6); this.jt.at.iJ.array.set([-0.27, 0.5, 0, 0.27, 0.5, 0, -0.27, 0.5, 1, 0.27, 0.5, 1]);
    const p = [], q = [], S = 48; for (let i = 0; i < S; i++) { const a = i / S * 6.28319, b = (i + 1) / S * 6.28319, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; for (const [c, y] of [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]]) { p.push(c[0], y, c[1]); q.push(0); } } for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x, 0, z); q.push(1); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mg.setAttribute('part', new THREE.Float32BufferAttribute(q, 1)); this.mk = mesh(NM, { iM: 4, iMC: 4 }, MARK_VERT, MARK_FRAG, [], 3, mg);
    this.nav = new NavLine(E, mat, LIN); this.scan = new Scan(E, mat, LIN);
    this.debt = {}; this.dt = 0.016; this.hit = 0; this.v = [0, 0]; this.last = null;
  }
  /** 拍照時收起導航線與任務標記 */
  set tidy(v) { this.clean = v; if (v) this.nav.m.visible = this.mk.m.visible = false; }
  set navMode(v) { this.nav.mode = v; } // 0 關、1 只在彎前、2 全程
  // 地圖尺寸改變時呼叫：輻照體積涵蓋的邊長（公尺）與中心
  setVolume(size, cx = 0, cz = 0) { this.u.uVolO.value.set(cx, cz, 1 / size); }
  push(b, rows, end) { const i = b.head; let k = 0; for (const a of Object.values(b.at)) a.array.set(rows[k++], i * a.itemSize); b.head = (i + 1) % b.n; b.cnt++; b.end = Math.max(b.end, end); }
  flush(b, time) { b.m.visible = time < b.end; if (!b.cnt) return; const n = Math.min(b.cnt, b.n), s = (b.head - n + b.n) % b.n; for (const a of Object.values(b.at)) { if (a.updateRanges.length > 40) { a.clearUpdateRanges(); a.addUpdateRange(0, a.array.length); } /* 上傳後 three 會自己清空；還沒畫就累積，才不會漏傳 */ if (s + n <= b.n) a.addUpdateRange(s * a.itemSize, n * a.itemSize); else { a.addUpdateRange(s * a.itemSize, (b.n - s) * a.itemSize); a.addUpdateRange(0, (s + n - b.n) * a.itemSize); } a.needsUpdate = true; } b.cnt = 0; }
  part(k, t, x, y, z, vx, vy, vz, life, size, den) { this.push(this.pt, [[x, y, z, t], [vx, vy, vz, life], [k, size, Math.random(), den]], t + life); }
  /** 閃光：火光貼片（size）加上照亮周圍的瞬間光源（power） */
  flash(x, y, z, t, size, power, col) { this.part(8, t, x, y, z, 0, 0, 0, Math.max(0.05, this.dt * 1.2), size, col[2] > col[0] ? 2 : 1); if (!power) return; const U = this.E.U, i = size > 2 ? 1 : 0; U.uFl.value[i].set(x, y, z, power * 9); U.uFlC.value[i].set(...col); }
  // ---------- 車損 ----------
  /** 碎玻璃 */
  shards(x, y, z, n, vx, vz, t) { const R = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < n; i++) this.part(GLASS, t, x + R(-0.6, 0.6), y + R(-0.15, 0.25), z + R(-0.6, 0.6), vx * 0.6 + R(-3, 3), R(0.5, 4), vz * 0.6 + R(-3, 3), R(0.5, 1.2), 1, R(0.4, 1)); }
  /** 零件落地擦出的火花 */
  scrape(x, y, z, vx, vz, t) { const R = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < 5; i++) this.part(SPARK, t, x, y + 0.03, z, vx * 0.6 + R(-1.6, 1.6), R(0.4, 2.4), vz * 0.6 + R(-1.6, 1.6), R(0.2, 0.5), 1, R(0.3, 0.8)); }
  /** 鬆脫的保險桿刮地 */
  drag(x, y, z, vx, vz, dt, t) { const R = (a, b) => a + Math.random() * (b - a); for (let i = this.rate('drag', 46, dt); i-- > 0;) this.part(SPARK, t - Math.random() * dt, x + R(-0.1, 0.1), y, z + R(-0.1, 0.1), vx * 0.55 + R(-1, 1), R(0.3, 1.9), vz * 0.55 + R(-1, 1), R(0.2, 0.55), 1, R(0.35, 0.9)); }
  /** 車頭冒煙：1 白煙、2 黑煙、3 起火 */
  burn(key, x, y, z, lv, dt, t, vx, vz, op = 1) {
    const R = (a, b) => a + Math.random() * (b - a), j = () => R(-0.32, 0.32); for (let i = this.rate(key, lv === 1 ? 9 : 15, dt); i-- > 0;) this.part(lv === 1 ? SMOKE : DARK, t - Math.random() * dt, x + j(), y, z + j(), vx * 0.3 + R(-0.3, 0.3), R(0.9, 1.7), vz * 0.3 + R(-0.3, 0.3), R(1.3, 2.4), lv === 1 ? R(0.45, 0.75) : R(0.7, 1.15), (lv === 1 ? 0.34 : 0.55) * op);
    if (lv > 2) for (let i = this.rate(key + 'f', 26, dt); i-- > 0;) this.part(FIRE, t - Math.random() * dt, x + j() * 1.5, y - 0.12, z + j() * 1.5, vx * 0.55 + R(-0.25, 0.25), R(0.7, 1.6), vz * 0.55 + R(-0.25, 0.25), R(0.45, 0.95), R(0.5, 0.9), R(0.7, 1));
  }
  blast(x, y, z, t, k = 1) {
    this.flash(x, y + 0.5, z, t, 3.4 * k, 26 * k, [1, 0.5, 0.18]);
    const R = (a, b) => a + Math.random() * (b - a), dir = (v) => { const a = R(0, 6.283), e = R(0.05, 1.3); return [Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v, Math.sin(a) * Math.cos(e) * v]; };
    for (let i = 0; i < 44 * k; i++) this.part(FIRE, t + R(0, 0.09), x + R(-0.7, 0.7), y + R(-0.2, 0.5), z + R(-0.7, 0.7), ...dir(R(2, 9.5) * k), R(0.45, 1.05), R(1.1, 2.3) * k, R(0.8, 1));
    for (let i = 0; i < 30 * k; i++) this.part(DARK, t + R(0.06, 0.5), x + R(-1, 1), y + R(0, 1), z + R(-1, 1), ...dir(R(1.5, 5.5) * k), R(2, 4.2), R(1.5, 2.7) * k, 0.8);
    for (let i = 0; i < 80; i++) this.part(SPARK, t, x, y, z, ...dir(R(6, 20)), R(0.5, 1.4), 1, R(0.6, 1)); this.shards(x, y + 0.4, z, 30, 0, 0, t);
  }
  rate(key, perSec, dt) { const d = (this.debt[key] || 0) + perSec * dt, n = Math.floor(d); this.debt[key] = d - n; return Math.min(n, 12); }

  update(dt, time, { pl, tr, game, mates } = {}) {
    this.dt = dt; { const L = this.E.U.uFl.value; for (const [i, k] of [[0, 34], [1, 5]]) { L[i].w *= Math.exp(-dt * k); if (L[i].w < 0.02) L[i].w = 0; } }
    if (!pl) return; const R = (a, b) => a + Math.random() * (b - a), s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), at = (x, z) => [pl.x + c * x + s * z, pl.z - s * x + c * z], sp = Math.abs(pl.speed), wet = this.E.U.uWet.value, U = this.u;
    // 尾燈照亮後方的煙與水霧
    { const [x, z] = at(0, this.E.types[pl.kind].bike ? -1.05 : -2.45); U.uTail.value.set(x, pl.y + 0.72, z, 0.35 + 1.1 * Math.max(0, pl.brake)); }
    // 打滑：煙 + 胎痕
    const sl = Math.min(1, Math.max(0, (pl.slip - 2.6) / 6)), { tx, wr } = this.E.types[pl.kind], wheels = [at(-tx, wr), at(tx, wr)];
    if (sl > 0 && sp > 2) for (let i = this.rate('smoke', 70 * sl * (1 - 0.55 * wet), dt); i-- > 0;) { const w = wheels[i & 1]; this.part(SMOKE, time - Math.random() * dt, w[0] + R(-0.15, 0.15), pl.y + 0.12, w[1] + R(-0.15, 0.15), pl.vx * 0.22 + R(-0.7, 0.7), R(0.2, 0.9), pl.vz * 0.22 + R(-0.7, 0.7), R(1.1, 2.1), R(0.8, 1.25), 0.42 * (0.4 + 0.6 * sl)); }
    if (sl > 0.05 && sp > 2) { if (!this.last) this.last = wheels; else if (Math.hypot(wheels[0][0] - this.last[0][0], wheels[0][1] - this.last[0][1]) > 0.45) { wheels.forEach((w, i) => { const q = this.last[i]; if (Math.hypot(w[0] - q[0], w[1] - q[1]) < 4) this.push(this.sk, [[...q, ...w], [(pl.on ? pl.y : groundY(w[0], w[1])) + 0.012, time, (0.75 - 0.35 * wet) * Math.min(1, 0.35 + sl), 0.13]], time + 22); }); this.last = wheels; } } else this.last = null;
    // 濕地水花：自己 + 附近的車
    if (wet > 0.3) {
      const spray = (key, x, z, vx, vz, sy, cy, v, hw, zr, k, y = 0) => { if (y < -0.5) return; /* 地下道是乾的 */ for (let i = this.rate(key, k * Math.min(1, (v - 7) / 26) * wet, dt); i-- > 0;) { const e = i & 1 || Math.random() < 0.3 ? 1 : -1, sx = e * hw, j = Math.random() * dt, px = x + cy * sx + sy * zr - vx * j, pz = z - sy * sx + cy * zr - vz * j, o = e * R(0.3, 1.5) * (0.4 + v * 0.03); this.part(SPRAY, time - j, px, y + 0.14, pz, vx * R(0.25, 0.6) + cy * o, R(0.9, 2.1) * (0.5 + v * 0.025), vz * R(0.25, 0.6) - sy * o, R(0.45, 0.85), R(0.6, 0.95) * (0.75 + v * 0.012), 0.62); } };
      if (sp > 7 && !pl.on && this.puddle) { // 壓過積水：每個輪胎在水窪上就往外掀起一片水牆
        const rn = this.E.U.uRain.value; for (const [k, sx, zr] of [['wl', -1, 1.35], ['wr', 1, 1.35], ['xl', -1, -1.35], ['xr', 1, -1.35]]) { const [wx, wz] = at(sx * 0.85, zr), dep = this.puddle(wx, wz) - (rn > 0.5 ? 0.47 : 0.52); if (dep < 0 || groundY(wx, wz) > 0.05) { this.debt[k] = 0; continue; }
          const v = Math.min(1, (sp - 5) / 24), amt = Math.min(1, 0.45 + dep * 5); this.wet = Math.max(this.wet || 0, v * amt);
          // 水片貼著地往外甩、水珠飛得更高更遠，最後才是一點點薄霧
          const q = 0.45 + v * 0.75, hi = zr > 0 ? 1 : 0.55; for (let i = this.rate(k, (zr > 0 ? 62 : 22) * (0.35 + 0.65 * v) * amt, dt); i-- > 0;) { const j = Math.random() * dt, u = Math.random(), o = sx * (2.4 + 5.2 * u) * q, f = R(0.35, 0.7); this.part(SHEET, time - j, wx - pl.vx * j + c * sx * 0.12, 0.06, wz - pl.vz * j - s * sx * 0.12, pl.vx * f + c * o, (1.6 + 3.6 * u * R(0.6, 1.1)) * q * hi, pl.vz * f - s * o, R(0.34, 0.68), R(0.2, 0.46), R(0.75, 1.1)); }
          for (let i = this.rate(k + 'd', (zr > 0 ? 230 : 80) * (0.3 + 0.7 * v) * amt, dt); i-- > 0;) { const j = Math.random() * dt, o = sx * R(1.8, 9) * q, f = R(0.25, 0.8); this.part(GLASS, time - j, wx - pl.vx * j, 0.08, wz - pl.vz * j, pl.vx * f + c * o, R(1.5, 7) * q * hi, pl.vz * f - s * o, R(0.4, 0.95), 1, R(0.05, 0.16)); }
          for (let i = this.rate(k + 'm', 22 * v * amt, dt); i-- > 0;) { const j = Math.random() * dt, o = sx * R(1, 3.4) * q, f = R(0.3, 0.6); this.part(SPRAY, time - j, wx - pl.vx * j, 0.12, wz - pl.vz * j, pl.vx * f + c * o, R(0.8, 2.6) * q, pl.vz * f - s * o, R(0.5, 0.9), R(0.35, 0.65), 0.5); } }
      }
      if (sp > 9) spray('me', pl.x, pl.z, pl.vx, pl.vz, s, c, sp, 0.86, -1.5, 95, pl.y);
      const near = (l, tag, k = 46) => l?.forEach((a, i) => { const v = Math.abs(a.v ?? a.speed ?? 0); if (v < 8 || Math.abs(a.x - pl.x) + Math.abs(a.z - pl.z) > 85) return; const y = a.yaw, sy = Math.sin(y), cy = Math.cos(y); spray(tag + i, a.x + (a.ox || 0), a.z + (a.oz || 0), sy * v, cy * v, sy, cy, v, 0.8, a.kind === 6 ? -3.1 : -1.6, k, a.y || 0); }); near(tr?.cars, 'c'); near(game?.cops, 'k'); near(game?.rivals, 'r', 70); near(mates, 'n', 70); // 比賽對手和連線的朋友，常常就跟在他們後面
    }
    // 碰撞火花：hit 上升沿
    if (pl.hit > this.hit + 0.04) { const l = Math.hypot(...this.v) || 1, dx = this.v[0] / l, dz = this.v[1] / l, n = Math.round(18 + 55 * pl.hit), x = pl.x + dx * 1.9, z = pl.z + dz * 1.9; for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = R(1.5, 9) * (0.5 + pl.hit); this.part(SPARK, time, x + R(-0.4, 0.4), pl.y + R(0.25, 0.8), z + R(-0.4, 0.4), Math.cos(a) * v + pl.vx * 0.6, R(0.5, 5.5), Math.sin(a) * v + pl.vz * 0.6, R(0.35, 1.0), 1, R(0.5, 1)); } }
    this.hit = pl.hit; this.v = [pl.vx, pl.vz];
    // 氮氣尾焰
    const m = this.jt.m; m.visible = pl.boosting > 0.02 && !!this.E.types[pl.kind]?.jet; /* 直升機沒有尾焰 */ if (m.visible) { const cp = Math.cos(pl.pitch), q = Math.sin(pl.pitch), cr = Math.cos(pl.roll), r = Math.sin(pl.roll); U.uJ0.value.set(c * cr + s * q * r, -c * r + s * q * cr, s * cp, pl.x); U.uJ1.value.set(cp * r, cp * cr, -q, pl.y); U.uJ2.value.set(-s * cr + c * q * r, s * r + c * q * cr, c * cp, pl.z); U.uJet.value = pl.boosting; { const T = this.E.types[pl.kind]; U.uJP.value.set(...T.jet, 0); } if (!this.jetUp) { this.jetUp = true; this.jt.at.iJ.needsUpdate = true; } }
    // 任務標記
    this.scan.update(game?.gigs?.cones);
    this.nav.update(dt, pl, this.clean ? null : game?.nav);
    const M = this.clean ? null : [...(game?.markers || []), ...(game?.shards?.marks || []), ...(game?.walk?.dots || [])], k = Math.min(NM, M?.length || 0), b = this.mk; b.m.visible = k > 0; if (k) { const K = { start: 0, dot: 0.25 /* 只有地上的圈 */, check: 1, goal: 2, way: 3 }; for (let i = 0; i < k; i++) { const o = M[i]; b.at.iM.array.set([o.x, o.z, o.r || 4, K[o.kind] ?? 1], i * 4); b.at.iMC.array.set([...(o.col || [0.1, 0.9, 1]), o.y ?? groundY(o.x, o.z)], i * 4); } b.g.instanceCount = k; b.at.iM.needsUpdate = b.at.iMC.needsUpdate = true; }
    this.flush(this.pt, time); this.flush(this.sk, time);
  }
}
