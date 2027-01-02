import { MAT_LIB } from './mats.js';
import { COMMON, TRACE, DEFS, DENT } from './scene.js';

/** 送進顯示卡前瘦身：去掉註解、空白、`if(false)` 的內容與沒用到的函式。每支原本都帶著整份共用程式（約 60 KB），瘦身後編譯與傳送都快很多 */
const slimmed = new Map(); export function slim(src) {
  if (slimmed.has(src)) return slimmed.get(src);
  const close = (s, i) => { let d = 0; for (; i < s.length; i++) if (s[i] === '{') d++; else if (s[i] === '}' && --d === 0) return i; return -1; };
  let s = src.replace(/\/\*[^]*?\*\//g, ' ').replace(/\/\/.*$/gm, '').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean).join('\n').replace(/\bfalse(\|\|false)+\b/g, 'false').replace(/\((false)\)&&/g, 'false&&');
  for (let i = 0; (i = s.indexOf('if(false){', i)) >= 0; i += 11) { const e = close(s, i + 9); if (e > 0) s = s.slice(0, i + 10) + s.slice(e); }
  for (let again = true; again;) { // 反覆刪掉沒人呼叫的函式，直到沒有為止
    again = false; const F = [], n = {}; let i = 0, d = 0; for (const w of s.match(/[A-Za-z_]\w*/g)) n[w] = (n[w] || 0) + 1;
    const re = /(?:^|(?<=[;}\n]))[ ]*(?:void|bool|float|int|uint|[iuv]+ec[234]|mat[234]|[A-Z]\w*) (\w+)\([^(){};]*\) ?\{|[{}]/g; let m; while ((m = re.exec(s))) { if (m[0] === '{') d++; else if (m[0] === '}') d--; else { const e = close(s, re.lastIndex - 1); if (d === 0 && m[1] !== 'main') F.push([m[1], m.index, e + 1]); if (d === 0) re.lastIndex = e + 1; else d++; } }
    const own = {}; for (const [k, a, b] of F) own[k] = (own[k] || 0) + s.slice(a, b).match(new RegExp(`\\b${k}\\b`, 'g')).length;
    for (const [k, a, b] of F.reverse()) if (n[k] === own[k]) { const t = s.slice(a, b), pp = t.match(/^#.*$/gm); if (pp && (pp.filter((l) => /^#if/.test(l)).length !== pp.filter((l) => /^#endif/.test(l)).length)) continue; s = s.slice(0, a) + s.slice(b); again = true; }
  }
  slimmed.set(src, s); return s;
}
export const FS_VERT = /* glsl */ `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

const GB_OUT = /* glsl */ `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
in vec4 vCur, vPrev;
void put(Surf s, vec3 n, float dyn){ o0=vec4(sqrt(clamp(s.alb,0.,1.)),s.metal); o1=vec4(octE(normalize(n)),s.rough,dyn); o2=vec4(min(s.emi,vec3(200.)),1.); vec2 v=(vCur.xy/vCur.w-vPrev.xy/vPrev.w)*.5; o3=vec4(v,vPrev.w,1.); }
`;

// ---------- 城市圖元（instanced） ----------
export const PRIM_VERT = /* glsl */ `
precision highp float;
in vec3 position; in vec3 normal; in vec4 iA; in vec4 iB; in vec4 iC; in vec4 iD;
uniform mat4 uVPj, uVP, uPVP; uniform vec3 uCam; uniform vec2 uPix;
out vec3 vPl; out vec3 vWp; flat out vec4 fA; flat out vec4 fB; flat out vec4 fC; flat out vec4 fD; out vec3 vNl; out vec4 vCur, vPrev;
void main(){ vec3 ps=position,nr=normal; bool hide=false;
  int lod=int(floor((iC.z+2.)/10.)); vec4 C=vec4(iC.xy,iC.z-float(lod)*10.,iC.w); // lod 1：只在 30 公尺內畫（細緻版）；2：30 公尺內不畫（簡單版）
  if(lod>0&&(distance(uCam.xz,iA.xz)<30.)!=(lod==1)){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 B=iB.xyz; float em=iD.w; if(abs(iA.w-7.)<.5||abs(iA.w-10.)<.5){ // 比一個像素還細的燈條會隨抖動時有時無：撐到約一個像素寬，亮度照比例降低
    B=max(B,vec3(.55*uPix.x*length(uCam-iA.xyz))); vec3 k=iB.xyz/B; em*=k.x*k.y*k.z/max(min(k.x,min(k.y,k.z)),1e-4); }
  bool cy=C.z>.5&&C.z<1.5; float sh=C.z>1.5?C.z-4.:0.; // sh：坡度，盒子沿自己的 z 軸剪切
  if(!cy){ // 盒子只有三個面的幾何：依攝影機方位翻到看得見的那一側；翻面時連同一條面內軸一起翻，維持環繞方向
    vec3 c=uCam-iA.xyz; c.xz=vec2(C.x*c.x-C.y*c.z,C.y*c.x+C.x*c.z); c.y-=sh*c.z; hide=dot(normal,abs(c)-B)<=0.; if(dot(normal,c)<0.){ nr=-normal; ps*=1.-2.*(normal+normal.zxy); } }
  vec3 l=ps*B; vPl=l; vNl=abs(nr.y)>.5?normalize(vec3(nr.x,nr.y,-nr.y*sh)):nr; fA=iA; fB=iB; fC=C; fD=vec4(iD.rgb,em); vec3 w=vec3(C.x*l.x+C.y*l.z,l.y+sh*l.z,-C.y*l.x+C.x*l.z)+iA.xyz; vWp=w; vCur=uVP*vec4(w,1.); vPrev=uPVP*vec4(w,1.); gl_Position=hide?vec4(2.,2.,2.,1.):uVPj*vec4(w,1.); }`;
export const PRIM_FRAG = MAT_LIB + COMMON + GB_OUT + /* glsl */ `
in vec3 vPl; in vec3 vWp; in vec3 vNl; flat in vec4 fA; flat in vec4 fB; flat in vec4 fC; flat in vec4 fD; uniform vec3 uCam; uniform float uLod;
void main(){ bool cy=fC.z>.5&&fC.z<1.5; vec3 nl=cy&&abs(vNl.y)<.5?normalize(vec3(vNl.x,0.,vNl.z)):vNl; vec3 v=normalize(vWp-uCam); vec3 vl=vec3(fC.x*v.x-fC.y*v.z,v.y,fC.y*v.x+fC.x*v.z);
  vec3 dx=dFdx(vWp),dy=dFdy(vWp); float fw=clamp(sqrt(length(dx)*length(dy))*uLod,.0004,8.);
  mGx=dx.xz*uLod; mGy=dy.xz*uLod; mPx=dFdx(vPl)*uLod; mPy=dFdy(vPl)*uLod; Surf s=surfPrim(int(fA.w+.5),vPl,nl,fB.xyz,fB.w,fC.w,fD.rgb,fD.w,vWp,vl,fw,true,cy); vec3 q=s.n; put(s,vec3(fC.x*q.x+fC.y*q.z,q.y,-fC.y*q.x+fC.x*q.z),0.); }`;

export const GROUND_VERT = /* glsl */ `precision highp float; in vec3 position; uniform mat4 uVPj,uVP,uPVP; out vec3 vWp; out vec4 vCur,vPrev; void main(){ vWp=position; vCur=uVP*vec4(position,1.); vPrev=uPVP*vec4(position,1.); gl_Position=uVPj*vec4(position,1.); }`;
export const GROUND_FRAG = MAT_LIB + COMMON + GB_OUT + /* glsl */ `in vec3 vWp; uniform float uLod; void main(){ if(hole(vWp.xz)) discard; vec3 dx=dFdx(vWp),dy=dFdy(vWp); float fw=clamp(sqrt(length(dx)*length(dy))*uLod,.0004,8.); mGx=dx.xz*uLod; mGy=dy.xz*uLod; Surf s=surfGround(vWp.xz,fw,true); put(s,s.n,0.); }`;

// ---------- 車輛（實例矩陣存在 tInst） ----------
export const CAR_VERT = /* glsl */ `
precision highp float; precision highp sampler2D;
in vec3 position; in vec3 normal; in float mat; in float iId; uniform sampler2D tInst; uniform mat4 uVPj,uVP,uPVP;
uniform vec3 uCam; out vec3 vVl; flat out float vMat; out vec3 vN; out vec3 vPl; out vec3 vWp; out float vDm; flat out vec4 vCol; flat out vec4 vEx; out vec4 vCur,vPrev; ${DENT}
void main(){ int k=int(iId+.5); vec4 a[8]; for(int i=0;i<8;i++) a[i]=texelFetch(tInst,ivec2(i,k),0); int fl=int(a[7].y+.5), pt=int(mat+.5)/100, ty=int(a[6].w+.5); vec3 lp=position; vDm=0.;
  if(pt>0&&((fl>>pt)&1)==1){ vN=vPl=vWp=vVl=vec3(0.); vMat=0.; vCol=vEx=vCur=vPrev=vec4(0.); gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 l0=lp; if(ty!=40&&a[7].z+a[7].w>.5){ vec4 d=dent(lp,ty,a[7]); lp+=d.xyz; vDm=d.w; if(pt==1&&(fl&4096)!=0) lp+=vec3(0.,-(.8-l0.x)*.09,.03); else if(pt==3&&(fl&8192)!=0) lp.y+=max(0.,l0.z-(ty==0?.66:1.02))*.24; else if(pt==2&&(fl&16384)!=0) lp+=vec3(0.,-(l0.x+.8)*.09,-.03); lp.y=max(lp.y,.05); }
  vec3 nn=normal; if(int(mat+.5)==51){ vec2 u=normalize(a[1].yz+vec2(1e-5,0.)); lp.yz=vec2(lp.y*u.x-lp.z*u.y,lp.y*u.y+lp.z*u.x); nn.yz=vec2(nn.y*u.x-nn.z*u.y,nn.y*u.y+nn.z*u.x); } // 卡鉗固定在懸吊上，不跟著輪子轉
  vec4 p=vec4(lp,1.); vec3 w=vec3(dot(a[0],p),dot(a[1],p),dot(a[2],p)), q=vec3(dot(a[3],p),dot(a[4],p),dot(a[5],p));
  vN=vec3(dot(a[0].xyz,nn),dot(a[1].xyz,nn),dot(a[2].xyz,nn)); vMat=float(int(mat+.5)%100); vPl=l0; vWp=w; { vec3 cw=uCam-vec3(a[0].w,a[1].w,a[2].w); vVl=l0-(a[0].xyz*cw.x+a[1].xyz*cw.y+a[2].xyz*cw.z); } vCol=a[6]; vEx=a[7]; vCur=uVP*vec4(w,1.); vPrev=uPVP*vec4(q,1.); gl_Position=uVPj*vec4(w,1.); }`;
export const CAR_FRAG = COMMON + GB_OUT + /* glsl */ `in vec3 vVl; flat in float vMat; in vec3 vN,vPl,vWp; in float vDm; flat in vec4 vCol; flat in vec4 vEx; uniform vec3 uCam;
// 座艙（只有車內視角會畫）：36 螢幕、37 內裝、38 後照鏡、39 燈條。vEx.x = 時速整數 + 轉速小數
float seg(vec2 p,int d){ if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.; int m=int[10](119,36,93,109,46,107,123,37,127,111)[d]; vec2 q=vec2(p.x,p.y*1.8); float h=0.,w=.17; bool mx=p.x>.08&&p.x<.92;
  if(mx){ if((m&1)!=0&&q.y>1.8-w) h=1.; if((m&8)!=0&&abs(q.y-.9)<w*.5) h=1.; if((m&64)!=0&&q.y<w) h=1.; } bool up=q.y>.9; if(p.x<w&&(m&(up?2:16))!=0) h=1.; if(p.x>1.-w&&(m&(up?4:32))!=0) h=1.; return h; }
Surf cabin(int m,vec3 n){ Surf s; s.n=n; s.metal=0.; s.rough=.72; s.alb=vec3(.03,.028,.032); s.emi=vec3(0.); vec3 c=vCol.rgb/max(max(vCol.r,max(vCol.g,vCol.b)),.05);
  if(m==38){ s.alb=vec3(.82); s.metal=1.; s.rough=.012; return s; } if(m==39){ s.emi=c*.9; return s; }
  if(m==37){ // 儀表台上緣是壓紋皮，會映出一點擋風玻璃外的光；中控、門板飾條是鋼琴黑，反射清楚；柱子與椅子是織布
    float up=smoothstep(.55,.9,n.y),dash=smoothstep(.3,.5,vPl.z)*(1.-smoothstep(-.28,-.2,vPl.y)),fw=length(fwidth(vPl)),k=smoothstep(.004,.0012,fw); bool gl=(abs(vPl.x)<.13&&vPl.z<.75&&vPl.y<-.4)||(vPl.y<-.29&&vPl.y>-.36&&vPl.z<.66)||(dash>.5&&up<.4);
    if(gl){ s.alb=vec3(.30,.31,.34); s.metal=.93; s.rough=.05; } else if(dash>.5){ vec2 g=vPl.xz*420.; float h=vn(g)-.5,h2=vn(g+vec2(.7,0.))-.5; s.n=normalize(n+vec3(h-h2,0.,vn(g+vec2(0.,.7))-.5-h)*.10*k); s.alb=vec3(.24,.24,.27); s.metal=.9; s.rough=.17; } else if(vPl.y>-.3){ s.rough=.3; s.alb=vec3(.13); s.metal=.8; } else { s.rough=.3; s.alb=vec3(.12,.115,.13); s.metal=.75; }
    s.emi=vec3(.0016,.0014,.002)*(1.+n.y)+c*.0016*exp(-max(0.,abs(vPl.y+.35)*9.))*smoothstep(-.6,.5,vPl.z); return s; }
  s.alb=vec3(.004); s.rough=.25; float v=floor(vEx.x),r=fract(vEx.x)/.95; vec2 p=vec2(vEx.z*.001-vPl.x,vPl.y); vec3 e=vec3(0.);
  if(p.x<.17){ p.y+=.262; p/=.048; vec2 g=vec2(p.x+1.15,p.y+.42); int k=int(floor(g.x/.77)); if(k>=0&&k<3){ int q=int(v)/(k==0?100:k==1?10:1); if(k==2||q>0) e+=vec3(.95,.93,.96)*seg(vec2((g.x-float(k)*.77)/.58,g.y/1.1),q%10); }
    float x=(p.x+2.9)/5.8; if(x>0.&&x<1.&&abs(p.y+.76)<.09){ float on=step(x,r); e+=(x>.82?vec3(1.,.08,.12):c)*step(.25,fract(x*32.))*mix(.09,1.,on); } if(abs(p.y-.84)<.03) e+=c*.35; if(p.x>1.5&&p.x<2.6&&abs(p.y)<.4) e+=c*.6*step(.4,fract(p.y*4.))*step((p.y+.4)/.8,vEx.w*.01); }
  else { p.x-=.36; p.y+=.36; p/=.052; float b=floor(p.x*4.+.5),h=.15+.75*abs(sin(uTime*(2.+mod(b*1.7,3.))+b*2.1)*sin(uTime*1.3+b)); if(abs(p.x)<2.&&abs(p.y)<.8) e+=mix(c,vec3(1.,.1,.35),clamp(p.y+.5,0.,1.))*step(abs(p.y),h*.75)*step(.3,fract(p.x*4.+.5))*.6; }
  s.emi=e*1.1; return s; }
// 第一人稱武器：40 金屬、41 強化塑膠、42 燈、43 手套、44 鍍鉻關節、45 彈數螢幕、46 槍膛、47 塗裝。vEx.x = 彈數 + 剩餘比例；vPl 為公尺
Surf gunS(int m,vec3 n){ Surf s; s.n=n; s.emi=vec3(0.); s.metal=0.; vec3 c=vCol.rgb/max(max(vCol.r,max(vCol.g,vCol.b)),.05),q=vPl*100.; float g=vn(q.zy*vec2(.35,3.)+q.x)*.6+vn(q.zy*1.7)*.4;
  if(m==40){ s.metal=1.; s.alb=vec3(.20,.205,.22)*(.72+.5*g); s.rough=.24+.2*g; } else if(m==41){ s.alb=vec3(.026,.026,.029)*(.8+.4*g); s.rough=.52+.1*g; if(q.y<.9&&q.z<1.4&&q.y>-8.2){ vec2 h=fract(vec2(q.z+q.y*.5,q.y-q.z*.5)*2.6)-.5; s.n=normalize(n+vec3(0.,h.y,h.x)*.55*smoothstep(.5,.2,length(h))); s.alb*=.8; } }
  else if(m==42){ s.alb=vec3(.01); s.rough=.4; s.emi=c*2.2; } else if(m==43){ vec2 h=fract(vec2(q.z+q.x,q.y-q.x)*5.)-.5; s.alb=vec3(.034,.032,.036)*(.7+.5*g)*(.82+.3*step(0.,h.x*h.y)); s.rough=.74; } else if(m==44){ s.metal=1.; s.alb=vec3(.5,.48,.46); s.rough=.2+.12*g; } else if(m==46){ s.alb=vec3(.004); s.rough=.7; }
  else if(m==47){ s.alb=vCol.rgb*.5*(.75+.35*g); s.rough=.34; float w=step(.63,vn(q.zy*vec2(2.3,3.1)+7.)); s.alb=mix(s.alb,vec3(.09),w*.7); }
  else { s.alb=vec3(.004); s.rough=.3; int v=int(vEx.x); vec2 p=vec2(-q.x+.52,q.y); float y0=vPl.z>-.05?4.4:vPl.z>-.1?5.2:4.6; p.y=(p.y-y0+.38)/.76; vec3 e=c*.05; vec3 k=fract(vEx.x)<.24?vec3(1.,.1,.12):c; if(v>9) e+=k*seg(vec2(p.x/.46,p.y),v/10)*1.6; e+=k*seg(vec2((p.x-.58)/.46,p.y),v%10)*1.6; s.emi=e; }
  // 手上的槍永遠在鏡頭前，補一組街燈般的主光與霓虹邊光，暗處也看得出輪廓
  vec3 V=normalize(uCam-vWp),R=normalize(cross(vec3(0.,1.,0.),V)),U=cross(V,R),N=s.n; float fr=pow(1.-max(dot(N,V),0.),2.5),gl=mix(60.,7.,s.rough),mt=mix(.16,1.,s.metal); vec3 al=max(s.alb,vec3(.03)); vec3 f=mix(vec3(.05),al,s.metal);
  vec3 L1=normalize(U*1.1+V*.5-R*.35),L2=normalize(R*1.2+U*.2-V*.15),L3=normalize(-R*1.2+U*.35-V*.1); vec3 c1=vec3(1.,.93,.86)*.5,c2=vec3(1.,.2,.5)*.55,c3=vec3(.12,.65,1.)*.55; vec3 k=vec3(0.);
  k+=c1*(al*(1.-.6*s.metal)*(.35+max(dot(N,L1),0.))+f*pow(max(dot(N,normalize(L1+V)),0.),gl)*gl*.09); k+=c2*(al*.5*max(dot(N,L2),0.)+f*pow(max(dot(N,normalize(L2+V)),0.),gl*.5)*gl*.07+mt*fr*.05); k+=c3*(al*.5*max(dot(N,L3),0.)+f*pow(max(dot(N,normalize(L3+V)),0.),gl*.5)*gl*.07+mt*fr*.05);
  if(m!=42&&m!=45&&m!=46) s.emi+=k*.75;
  return s; }
vec3 volC(vec3 p){ if(vWp.y>-.3) p.y=max(p.y,.25); return volN(p); } // 車在地面上時不取到地底隧道的固定燈光（會在車門切出一塊硬邊的黃色）
void main(){ bool ghost=vEx.x<-5.; if(ghost&&(vEx.x<-11.?fract(gl_FragCoord.y/6.)<.5 /* 世界紀錄：橫紋 */:fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<.55)) discard; /* 幽靈車：挖掉一半像素，看得穿後面 */ vec3 n=normalize(vN); if(dot(n,uCam-vWp)<0.) n=-n; if(vMat>39.5&&vMat<47.5){ Surf s=gunS(int(vMat+.5),n); put(s,s.n,1.); return; } if(vMat>35.5&&vMat<39.5){ Surf s=cabin(int(vMat+.5),n); put(s,s.n,1.); return; } if(vDm>.02){ vec3 f=normalize(cross(dFdx(vWp),dFdy(vWp))); if(dot(f,n)<0.) f=-f; n=normalize(mix(n,f,min(vDm*1.5,.85))); } int m=int(vMat+.5); if(m==28) gVl=vVl; Surf s=surfCar(m,vCol.rgb,n,vPl,vEx.x,vEx.y,length(fwidth(vPl)));
  if(!ghost&&(int(vEx.y+.5)&1)==0&&(m==20||m==32||m==21)){ // 路上的車不會是剛出廠的：下半部濺泥、車頂落灰，每台髒的程度不同（自己的車不加）
    float k=h11(dot(vCol.rgb,vec3(17.3,41.9,7.7))+vCol.w*3.1), amt=.2+.8*k*k;
    float n1=vn(vPl.zy*3.1+k*19.), n2=vn(vPl.xz*23.+vPl.y*17.);
    float low=smoothstep(.95,.25,vPl.y+.28*(n1-.5))*(.55+.75*n2), top=smoothstep(.9,1.,n.y)*smoothstep(.45,.75,vn(vPl.xz*2.3+k*7.))*.35, run=smoothstep(.72,.92,vn(vec2(vPl.z*11.+k*31.,vPl.y*1.3)))*.4;
    float d=clamp((low*1.25+top+run*1.4)*amt,0.,.9)*(m==21?.45:1.); s.alb=mix(s.alb,vec3(.060,.049,.036)*(.6+.8*n2),d); s.rough=mix(s.rough,.62,d); s.metal*=1.-d; } if(vEx.y>1.5||vDm>0.) wear(s,m,vPl,vEx,vDm); float bn=float((int(vEx.y+.5)>>15)&15)/15.; if(bn>0.){ // 燒過的車殼：不是純黑，有鏽、灰燼與露出的鋼板；還在燒的時候（bn 未滿）裂縫發紅
    float c1=fbm(vPl.xz*2.6+vPl.y*2.1+3.),c2=vn(vPl.zy*17.+vPl.x*9.),c3=vn(vPl.xz*6.+vPl.y*7.); float kb=clamp(bn*1.7-.7*vn(vPl.xz*5.+vPl.y*4.),0.,1.)*.92; vec3 ch=mix(vec3(.030,.028,.027),vec3(.070,.034,.021),smoothstep(.40,.72,c1)); ch=mix(ch,vec3(.088,.085,.083),smoothstep(.5,.95,c2)*(.35+.65*smoothstep(.1,.8,n.y))*.75); s.alb=mix(s.alb,ch*(.7+.6*c3),kb); s.rough=mix(s.rough,.86,kb);
    float hot=smoothstep(1.,.55,bn),cr=pow(1.-abs(c3*2.-1.),18.)+pow(1.-abs(c2*2.-1.),20.)*.3; if(m!=23) s.emi+=vec3(1.,.20,.025)*hot*cr*kb*(1.9+1.5*sin(uTime*5.+vPl.z*7.+c1*20.)*c2); } if(m==20||m==21){ vec2 g=vPl.xz*46.+vec2(0.,vPl.y*31.); vec2 q=fract(g)-.5; float d=uRain*step(.86,h21(floor(g)))*smoothstep(.42,.1,length(q)); s.n=normalize(n+vec3(q.x,0.,q.y)*d*.5*smoothstep(9.,3.,length(vWp-uCam))); } if(m==20&&s.metal<.5&&s.rough<.1){ s.metal*=.8; vec2 a=abs(n.y)>.6?vPl.xz:vPl.zy; vec3 tu=abs(n.y)>.6?vec3(1.,0.,0.):vec3(0.,0.,1.),tv=abs(n.y)>.6?vec3(0.,0.,1.):vec3(0.,1.,0.); vec2 q=a*110.; float h=vn(q); s.n=normalize(s.n+(tu*(h-vn(q+vec2(.5,0.)))+tv*(h-vn(q+vec2(0.,.5))))*.012*smoothstep(.005,.0015,length(fwidth(vPl)))); } // 清漆的倒影幾乎不帶車色；近看有極輕微的橘皮
  if(m==20||m==32){ // 分層車漆：清漆的鏡面交給光追，這裡補底漆的寬亮帶與金屬粉
    vec3 V=normalize(uCam-vWp),R=reflect(-V,s.n); float d=length(vWp-uCam),fl=mix(h21(floor(vPl.xz*420.)+floor(vPl.y*420.)*13.),.5,smoothstep(1.2,4.,d)); vec3 L=mix(volC(vWp+R*4.5+vec3(0.,1.2,0.)),volC(vWp+s.n*3.+vec3(0.,.8,0.)),.5); s.emi+=s.alb*(L*1.5+vec3(.012,.013,.018))*(.82+.36*fl*fl)*(.35+.65*max(dot(s.n,V),0.)); }
  if(m==20||m==21||m==22||m==26||m==48||m==53){ vec3 V=normalize(uCam-vWp); float k=pow(1.-max(dot(s.n,V),0.),3.2); vec3 e=volC(vWp+s.n*5.+vec3(0.,1.,0.)); s.emi+=(e*2.4+vec3(.03,.055,.075))*k*(m==22||m>=48?.35:1.); } /* 四周霓虹在車身邊緣勾出的輪廓光 */ if(ghost){ float rim=pow(1.-max(dot(s.n,normalize(uCam-vWp)),0.),2.); s.alb*=.15; s.emi=(vEx.x<-11.?vec3(.8,.03,.08):vec3(.02,.5,.7))*(.3+1.6*rim); } put(s,s.n,1.+float(int(vEx.y+.5)&1)); }`;

// ---------- 一般網格：電纜 ----------
export const MESH_VERT = /* glsl */ `
precision highp float; in vec3 position; in vec3 normal; in vec4 color; uniform mat4 uVPj,uVP,uPVP; out vec4 vC; out vec3 vN; out vec3 vWp; out vec4 vCur,vPrev;
void main(){ vC=color; vN=normal; vWp=position; vCur=uVP*vec4(position,1.); vPrev=uPVP*vec4(position,1.); gl_Position=uVPj*vec4(position,1.); }`;
export const MESH_FRAG = COMMON + GB_OUT + /* glsl */ `in vec4 vC; in vec3 vN,vWp; void main(){ Surf s; s.alb=vC.rgb*.6+.004; s.metal=0.; s.rough=.55; s.emi=vC.rgb*vC.a; s.n=normalize(vN); put(s,s.n,0.); }`;
// ---------- 光線追蹤主 pass ----------
export const RT_FRAG = COMMON + TRACE + /* glsl */ `
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS;
uniform sampler2D g0,g1,gDepth,tLights,tCells; uniform mat4 uInvVP; uniform vec3 uCam; uniform vec2 uGSize,uRJ; uniform float uRatio; uniform int uFrame,uRis,uSteps,uGI; uniform float uRT; uniform vec4 uSpP[8],uSpD[8]; uniform int uSpN; uniform vec4 uUnder,uUnderC,uSir[2],uSirC[2]; uniform vec2 uPix;
uint sd; float rnd(){ sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u; w=(w>>22u)^w; return float(w>>8u)/16777216.; }
void basis(vec3 n,out vec3 t,out vec3 b){ float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),c=n.x*n.y*a; t=vec3(1.+s*n.x*n.x*a,s*c,-s*n.x); b=vec3(c,s+n.y*n.y*a,-n.y); }
vec3 ggx(vec3 v,vec3 n,float a){ vec3 t,b; basis(n,t,b); vec3 w=vec3(dot(v,t),dot(v,b),dot(v,n)); vec3 s=normalize(vec3(a*w.xy,w.z)); float ph=2.*PI*rnd(), z=(1.-rnd()*.92)*(1.+s.z)-s.z, st=sqrt(clamp(1.-z*z,0.,1.)); vec3 h=vec3(st*cos(ph),st*sin(ph),z)+s; h=normalize(vec3(a*h.xy,max(h.z,1e-4))); return normalize(t*h.x+b*h.y+n*h.z); }
float spot(vec3 p,int i,out vec3 L,out float d){ L=uSpP[i].xyz-p; d=length(L); L/=d; float c=dot(-L,uSpD[i].xyz); float k=smoothstep(uSpD[i].w,mix(uSpD[i].w,1.,.55),c); vec3 q=-L; float cut=smoothstep(.10,-.02,q.y-uSpD[i].y); return uSpP[i].w*k*(.25+.75*cut)/(d*d+2.); }
void main(){
  ivec2 px=ivec2(min((floor(gl_FragCoord.xy)+uRJ)*uRatio,uGSize-1.)); float z=texelFetch(gDepth,px,0).r; if(z>=1.){ oD=vec4(0.); oS=vec4(0.,0.,0.,400.); return; }
  vec2 uv=(vec2(px)+.5)/uGSize; vec4 wp=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.); vec3 p=wp.xyz/wp.w; vec4 G1=texelFetch(g1,px,0),G0=texelFetch(g0,px,0); vec3 n=octD(G1.xy); float rough=G1.z;
  vec3 v=normalize(uCam-p); float dist=length(uCam-p); if(dot(n,v)<.02) n=normalize(n+v*(.03-dot(n,v)));
  sd=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame&1023)*26699u; rnd(); sd^=uint(px.x)<<16u; rnd();
  vec3 o=p+n*(.012+dist*.0006+(G1.w>.5?.035:0.));
  if(uRT<.5){ // 對照組：關閉光追，只剩預計算環境光
    vec3 L; float d; oD=vec4(volAt(p+n*1.5)*.9+(uSun.w>.5?uSunC*max(dot(n,uSun.xyz),0.)*sunVis(p+vec3(n.x*3.5,.3,n.z*3.5)):vec3(0.)),1.); for(int i=0;i<uSpN;i++){ float s=spot(p,i,L,d); oD.rgb+=vec3(.8,.92,1.)*s*max(dot(n,L),0.); } vec3 r=reflect(-v,n); oS=vec4(mix(volAt(p+r*10.),sky(vec3(r.x,abs(r.y)+.02,r.z)),.5),50.); return; }
  vec3 D=vec3(0.);
  // --- 直接光：每像素從該格的重要光源中做 RIS 重取樣，只對勝出者射一條陰影光線 ---
  ivec3 ce=ivec3(clamp((p.xz+n.xz*1.+EXT)/16.,0.,float(CELLS-1)),p.y<-1.5?4:(p.y<9.?0:(p.y<24.?1:(p.y<55.?2:3)))); int cell=(ce.z*CELLS+ce.y)*CELLS+ce.x; float wS=0.,pB=0.; vec3 cB=vec3(0.),dB=vec3(0.); float tB=0.;
  for(int m=0;m<uRis;m++){ float x=rnd(); x*=x; int k=min(int(x*16.),15); float pdf=(sqrt(float(k+1)/16.)-sqrt(float(k)/16.)); float li=fx(tCells,cell*4+(k>>2))[k&3]; float r1=rnd()*2.-1.,r2=rnd()*2.-1.,r3=rnd(); if(li<0.) continue; int l=int(li)*4; vec4 a=fx(tLights,l),u=fx(tLights,l+1),w=fx(tLights,l+2),c=fx(tLights,l+3);
    vec3 nn=cross(u.xyz,w.xyz); float ar=length(nn); nn/=ar; vec3 q=a.xyz+u.xyz*r1+w.xyz*r2; if(a.w>.5){ if(dot(nn,p-q)<0.) nn=-nn; q+=nn*u.w; } vec3 dl=q-p; float d2=dot(dl,dl),d=sqrt(d2); dl/=d; float g=max(dot(n,dl),0.)*max(-dot(nn,dl),0.)*ar*4./(PI*(d2+.15)); vec3 e=c.rgb*(g*mix(uLit.x,1.,c.w)); float ph=lum(e), wt=ph/(pdf*float(uRis)); wS+=wt; if(rnd()*wS<wt){ pB=ph; cB=e; dB=dl; tB=d; } }
  for(int i=0;i<uSpN;i++){ vec3 L; float d; float s=spot(p,i,L,d)*max(dot(n,L),0.); if(s<1e-4) continue; vec3 e=vec3(.8,.92,1.)*s; float ph=lum(e); wS+=ph; if(rnd()*wS<ph){ pB=ph; cB=e; dB=L; tB=d; } }
  if(uUnderC.w>0.){ vec3 L=uUnder.xyz-p; L.y=.22-p.y; float d2=dot(L,L); if(d2<36.) D+=uUnderC.rgb*max(n.y,.15)*exp(-d2*.32)*uUnderC.w; }
  for(int i=0;i<2;i++) if(uSirC[i].w>0.){ vec3 L=uSir[i].xyz-p; float d2=dot(L,L); if(d2<1200.) D+=uSirC[i].rgb*uSirC[i].w*(max(dot(n,L)/sqrt(d2),0.)*.9+.1)/(d2+5.)*(1.-d2/1200.); } // 警燈照亮周圍（無陰影，只取最近兩輛）
  // --- 三條光線共用一個迴圈（陰影 / GI / 反射）：只展開一次走訪程式碼，編譯快很多 ---
  vec3 S=vec3(0.); float hT=60.; bool mir=rough<.5, gi=uGI>0, sh=pB>1e-5; if(sh&&uGI==1){ // 省光線：只跳過貢獻低於可見程度的（極致品質 uGI=2 全部照射）
    if(wS*lum(G0.rgb*G0.rgb)*(1.-G0.a)<4e-4&&rough>.3) sh=false; if(dist>150.) gi=false;
    if(rough>.25&&G0.a<.1&&dot(n,v)>.45) mir=false; }
  if(!gi) D+=volAt(p+n*2.)*.35+dayIn(p+n*2.)*.65; if(!mir) S=volAt(p+reflect(-v,n)*8.);
  bool sr; vec3 sB=sunK(o,n,dist,sr); if(!sr) D+=sB; // 太陽多一條陰影光線（k=-1），共用同一份走訪程式碼
  for(int k=sr?-1:(sh?0:1);k<3;k++){ if(k==0&&!sh) continue; if(k==1&&!gi) continue; if(k==2&&!mir) break; vec3 d; float tm; int ms=uSteps;
    if(k<0){ d=normalize(uSun.xyz+(vec3(rnd(),rnd(),rnd())-.5)*.012); tm=1400.; ms*=2; } else if(k==0){ d=dB; tm=tB-.08; } else if(k==1){ vec3 t,b; basis(n,t,b); float r=sqrt(rnd()),ph=6.2831853*rnd(); d=normalize(t*r*cos(ph)+b*r*sin(ph)+n*(sqrt(max(1.-r*r,0.))+1e-3)); tm=220.; } else { vec3 h=rough<.03?n:ggx(v,n,max(rough*rough,.0004)); d=reflect(-v,h); if(dot(d,n)<=0.) d=normalize(d-n*(dot(d,n)-.02)); tm=600.; ms+=ms/2; }
    Hit h; h.t=tm; h.prim=-1; h.inst=-1; h.tri=-1; h.n=vec3(0.,1.,0.); h.pl=vec3(0.); bool gr=false; if(k>0&&d.y<-1e-4){ float t=groundT(o,d); if(t>1e-3&&t<h.t){ h.t=t; gr=true; } }
    bool a=traceCity(o,d,h,k<1,ms), c=(k<1&&a)?false:traceCars(o,d,h,k<1,-1); if(k<0){ if(!a&&!c){ D+=sB; if(sh&&wS<.03*lum(sB)) sh=false; } continue; } /* 曬得到太陽的地方，微弱的燈就不追了 */ if(k==0){ if(!a&&!c) D+=min(cB/pB*wS,vec3(24.)); continue; } if(a||c) gr=false;
    float hd; vec3 L=shade(o,d,h,a,c,gr,k==2,k==2&&rough<.3,k==1?.03:uPix.x+rough*rough*.5,hd); if(k==1) D+=min(L,vec3(6.)); else { S=L*min(1.,18./max(lum(L),1e-3)); hT=hd; } }
  if(any(isnan(D))||any(isinf(D))) D=vec3(0.); if(any(isnan(S))||any(isinf(S))) S=vec3(0.);
  D*=min(1.,24./max(lum(D),1e-3)); oD=vec4(D,1.); oS=vec4(S,min(hT,400.)); }`;

// ---------- 分段版光追：直接光 → 走訪 → 著色 ----------
// 手機顯卡（尤其 Adreno）很怕巨大的單一著色器：暫存器用量高，能同時跑的像素就少，像素走不同材質時又要互相等。
// 拆開後走訪那段完全沒有材質程式碼，著色那段沒有走訪迴圈。算式與單段版相同，只有亂數序列不同。
const RT_DECL = /* glsl */ `uniform sampler2D g0,g1,gDepth,tLights,tCells; uniform mat4 uInvVP; uniform vec3 uCam; uniform vec2 uGSize,uRJ; uniform float uRatio; uniform int uFrame,uRis,uSteps,uGI; uniform float uRT; uniform vec4 uSpP[8],uSpD[8]; uniform int uSpN; uniform vec4 uUnder,uUnderC,uSir[2],uSirC[2]; uniform vec2 uPix;
uint sd; float rnd(){ sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u; w=(w>>22u)^w; return float(w>>8u)/16777216.; }
void basis(vec3 n,out vec3 t,out vec3 b){ float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),c=n.x*n.y*a; t=vec3(1.+s*n.x*n.x*a,s*c,-s*n.x); b=vec3(c,s+n.y*n.y*a,-n.y); }
vec3 ggx(vec3 v,vec3 n,float a){ vec3 t,b; basis(n,t,b); vec3 w=vec3(dot(v,t),dot(v,b),dot(v,n)); vec3 s=normalize(vec3(a*w.xy,w.z)); float ph=2.*PI*rnd(), z=(1.-rnd()*.92)*(1.+s.z)-s.z, st=sqrt(clamp(1.-z*z,0.,1.)); vec3 h=vec3(st*cos(ph),st*sin(ph),z)+s; h=normalize(vec3(a*h.xy,max(h.z,1e-4))); return normalize(t*h.x+b*h.y+n*h.z); }
float spot(vec3 p,int i,out vec3 L,out float d){ L=uSpP[i].xyz-p; d=length(L); L/=d; float c=dot(-L,uSpD[i].xyz); float k=smoothstep(uSpD[i].w,mix(uSpD[i].w,1.,.55),c); vec3 q=-L; float cut=smoothstep(.10,-.02,q.y-uSpD[i].y); return uSpP[i].w*k*(.25+.75*cut)/(d*d+2.); }
`;
const RT_SETUP = /* glsl */ `  ivec2 px=ivec2(min((floor(gl_FragCoord.xy)+uRJ)*uRatio,uGSize-1.)); float z=texelFetch(gDepth,px,0).r; if(z>=1.){ oD=vec4(0.); oS=vec4(0.,0.,0.,400.); return; }
  vec2 uv=(vec2(px)+.5)/uGSize; vec4 wp=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.); vec3 p=wp.xyz/wp.w; vec4 G1=texelFetch(g1,px,0),G0=texelFetch(g0,px,0); vec3 n=octD(G1.xy); float rough=G1.z;
  vec3 v=normalize(uCam-p); float dist=length(uCam-p); if(dot(n,v)<.02) n=normalize(n+v*(.03-dot(n,v)));
  sd=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame&1023)*26699u; rnd(); sd^=uint(px.x)<<16u; rnd();
  vec3 o=p+n*(.012+dist*.0006+(G1.w>.5?.035:0.));
`;
/* 二次光線：k=1 漫反射、k=2 反射；各自重新播種，走訪與著色兩段才會得到同一條光線 */
const RT_RAYS = /* glsl */ `
#define NEED bool mir=rough<.5, gi=uGI>0; if(uGI==1){ if(dist>150.) gi=false; if(rough>.25&&G0.a<.1&&dot(n,v)>.45) mir=false; }
vec3 ray(int k,ivec2 px,vec3 n,vec3 v,float rough,out float tm){ sd=uint(px.x)*2503u+uint(px.y)*7919u+uint(uFrame&1023)*(k==1?31337u:48611u); rnd(); sd^=uint(px.y)<<16u; rnd();
  if(k==1){ vec3 t,b; basis(n,t,b); float r=sqrt(rnd()),ph=6.2831853*rnd(); tm=220.; return normalize(t*r*cos(ph)+b*r*sin(ph)+n*(sqrt(max(1.-r*r,0.))+1e-3)); }
  vec3 h=rough<.03?n:ggx(v,n,max(rough*rough,.0004)), d=reflect(-v,h); if(dot(d,n)<=0.) d=normalize(d-n*(dot(d,n)-.02)); tm=600.; return d; }`;
export const RT1_FRAG = COMMON + TRACE + `layout(location=0) out vec4 oD; layout(location=1) out vec4 oS;` + RT_DECL + RT_RAYS + `void main(){` + RT_SETUP + /* glsl */ `  if(uRT<.5){ // 對照組：關閉光追，只剩預計算環境光
    vec3 L; float d; oD=vec4(volAt(p+n*1.5)*.9+(uSun.w>.5?uSunC*max(dot(n,uSun.xyz),0.)*sunVis(p+vec3(n.x*3.5,.3,n.z*3.5)):vec3(0.)),1.); for(int i=0;i<uSpN;i++){ float s=spot(p,i,L,d); oD.rgb+=vec3(.8,.92,1.)*s*max(dot(n,L),0.); } vec3 r=reflect(-v,n); oS=vec4(mix(volAt(p+r*10.),sky(vec3(r.x,abs(r.y)+.02,r.z)),.5),50.); return; }
  vec3 D=vec3(0.);
  // --- 直接光：每像素從該格的重要光源中做 RIS 重取樣，只對勝出者射一條陰影光線 ---
  ivec3 ce=ivec3(clamp((p.xz+n.xz*1.+EXT)/16.,0.,float(CELLS-1)),p.y<-1.5?4:(p.y<9.?0:(p.y<24.?1:(p.y<55.?2:3)))); int cell=(ce.z*CELLS+ce.y)*CELLS+ce.x; float wS=0.,pB=0.; vec3 cB=vec3(0.),dB=vec3(0.); float tB=0.;
  for(int m=0;m<uRis;m++){ float x=rnd(); x*=x; int k=min(int(x*16.),15); float pdf=(sqrt(float(k+1)/16.)-sqrt(float(k)/16.)); float li=fx(tCells,cell*4+(k>>2))[k&3]; float r1=rnd()*2.-1.,r2=rnd()*2.-1.,r3=rnd(); if(li<0.) continue; int l=int(li)*4; vec4 a=fx(tLights,l),u=fx(tLights,l+1),w=fx(tLights,l+2),c=fx(tLights,l+3);
    vec3 nn=cross(u.xyz,w.xyz); float ar=length(nn); nn/=ar; vec3 q=a.xyz+u.xyz*r1+w.xyz*r2; if(a.w>.5){ if(dot(nn,p-q)<0.) nn=-nn; q+=nn*u.w; } vec3 dl=q-p; float d2=dot(dl,dl),d=sqrt(d2); dl/=d; float g=max(dot(n,dl),0.)*max(-dot(nn,dl),0.)*ar*4./(PI*(d2+.15)); vec3 e=c.rgb*(g*mix(uLit.x,1.,c.w)); float ph=lum(e), wt=ph/(pdf*float(uRis)); wS+=wt; if(rnd()*wS<wt){ pB=ph; cB=e; dB=dl; tB=d; } }
  for(int i=0;i<uSpN;i++){ vec3 L; float d; float s=spot(p,i,L,d)*max(dot(n,L),0.); if(s<1e-4) continue; vec3 e=vec3(.8,.92,1.)*s; float ph=lum(e); wS+=ph; if(rnd()*wS<ph){ pB=ph; cB=e; dB=L; tB=d; } }
  if(uUnderC.w>0.){ vec3 L=uUnder.xyz-p; L.y=.22-p.y; float d2=dot(L,L); if(d2<36.) D+=uUnderC.rgb*max(n.y,.15)*exp(-d2*.32)*uUnderC.w; }
  for(int i=0;i<2;i++) if(uSirC[i].w>0.){ vec3 L=uSir[i].xyz-p; float d2=dot(L,L); if(d2<1200.) D+=uSirC[i].rgb*uSirC[i].w*(max(dot(n,L)/sqrt(d2),0.)*.9+.1)/(d2+5.)*(1.-d2/1200.); } // 警燈照亮周圍（無陰影，只取最近兩輛）
  bool sr; vec3 sB=sunK(o,n,dist,sr); if(!sr) D+=sB; bool sh=pB>1e-5&&(uGI==0||wS*lum(G0.rgb*G0.rgb)*(1.-G0.a)>=(uGI==1?4e-4:1e-4)||rough<=.3);
  for(int j=sr?0:1;j<2;j++){ if(j==1&&!sh) break; vec3 d=j==0?normalize(uSun.xyz+(vec3(rnd(),rnd(),rnd())-.5)*.012):dB; Hit h; h.t=j==0?1400.:tB-.08; h.prim=-1; h.inst=-1; h.tri=-1; h.n=h.pl=vec3(0.); if(!traceCity(o,d,h,true,j==0?uSteps*2:uSteps)&&!traceCars(o,d,h,true,-1)){ if(j==0){ D+=sB; if(wS<.03*lum(sB)) break; } else D+=min(cB/pB*wS,vec3(24.)); } } // 太陽與燈各一條陰影光線，共用走訪程式碼
  NEED if(!gi) D+=volAt(p+n*2.)*.35+dayIn(p+n*2.)*.65; if(any(isnan(D))||any(isinf(D))) D=vec3(0.); oD=vec4(D,1.); oS=vec4(0.,0.,0.,60.); }`;
// 每條光線存兩個整數：距離、命中編號（0 沒打到、1 地面、2 起為城市圖元、最高位為車輛：實例 << 26 | 三角形）
// 漫射光線以棋盤格只追一半像素（uGW=2 時目標寬度減半），合成時由上下左右補齊；半寬的目標才會真的少算，不是算了再丟
const GI_SETUP = 'uniform float uGW; vec2 fc(){ vec2 f=floor(gl_FragCoord.xy); if(uGW>1.5) f.x=f.x*2.+float((int(f.y)+uFrame)&1); return f; }', atGI = (c) => c.replace('floor(gl_FragCoord.xy)', 'fc()');
/* 粗糙表面的反射本來就模糊，棋盤格輪流追一半像素；沒追的標成負值，由時間累積用鄰居與歷史補上 */
const SKIP = 'uniform float uGW; bool skipS(ivec2 q,float r){ return uGW>1.5&&r>.22&&((q.x^(q.y+uFrame))&1)==1; }';
const trace = (K) => COMMON + TRACE + `layout(location=0) out uvec4 oH;` + RT_DECL + RT_RAYS + (K === 1 ? GI_SETUP : SKIP) + `void main(){ oH=uvec4(0u); ivec2 at=ivec2(gl_FragCoord.xy);` + (K === 1 ? atGI : (c) => c)(RT_SETUP).replace('oD=vec4(0.); oS=vec4(0.,0.,0.,400.); return;', 'return;') + /* glsl */ `
  NEED const int k=${K}; if(k==1?!gi:!mir) return; ${K === 2 ? 'if(skipS(at,rough)) return;' : ''} float tm; vec3 d=ray(k,px,n,v,rough,tm); Hit h; h.t=tm; h.prim=-1; h.inst=-1; h.tri=-1; h.n=h.pl=vec3(0.); uint id=0u;
    if(d.y<-1e-4){ float t=groundT(o,d); if(t>1e-3&&t<h.t){ h.t=t; id=1u; } }
    if(traceCity(o,d,h,false,k==2?uSteps+uSteps/2:uSteps)) id=uint(h.prim)+2u; if(traceCars(o,d,h,false,-1)) id=0x80000000u|(uint(h.inst)<<26u)|uint(h.tri);
    oH=uvec4(floatBitsToUint(h.t),id,0u,0u); }`;
export const RT2G_FRAG = trace(1), RT2S_FRAG = trace(2);
const REBUILD = /* glsl */ `uniform usampler2D tHit;
void rebuild(vec3 ro,vec3 rd,uint id,inout Hit h){ // 由編號還原命中點的局部座標與法線
  if(id>=0x80000000u){ int k=int((id>>26u)&31u), t=int(id&0x3ffffffu); h.inst=k; h.tri=t; h.prim=-1; if(k==31){ h.n=pplN(t,ro+rd*h.t); return; } vec4 m0=texelFetch(tInst,ivec2(0,k),0),m1=texelFetch(tInst,ivec2(1,k),0),m2=texelFetch(tInst,ivec2(2,k),0); vec3 w=ro+rd*h.t-vec3(m0.w,m1.w,m2.w), n=normalize(cross(fx(tMTris,t*3+1).xyz,fx(tMTris,t*3+2).xyz)); h.pl=w.x*m0.xyz+w.y*m1.xyz+w.z*m2.xyz; h.n=vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n)); if(dot(h.n,rd)>0.) h.n=-h.n; return; }
  int q=int(id)-2; h.prim=q; vec4 pc=fx(tPrims,q*4),e=fx(tPrims,q*4+1),r=fx(tPrims,q*4+2); vec3 o=ro-pc.xyz,d=rd; o.xz=vec2(r.x*o.x-r.y*o.z,r.y*o.x+r.x*o.z); d.xz=vec2(r.x*d.x-r.y*d.z,r.y*d.x+r.x*d.z);
  if(r.z<.5||r.z>1.5){ float sh=r.z>1.5?r.z-4.:0.; o.y-=sh*o.z; d.y-=sh*d.z; vec3 iv=1./(d+vec3(equal(d,vec3(0.)))*1e-7),x1=-iv*o-abs(iv)*e.xyz; float ta=max(max(x1.x,x1.y),x1.z); h.n=-sign(d)*vec3(ta==x1.x,ta==x1.y&&ta!=x1.x,ta==x1.z&&ta!=x1.x&&ta!=x1.y); if(h.n.y!=0.) h.n=normalize(vec3(0.,h.n.y,-h.n.y*sh)); h.pl=o+d*h.t; }
  else { h.pl=o+d*h.t; float iy=1./(abs(d.y)<1e-7?1e-7:d.y),y1=(-sign(iy)*e.y-o.y)*iy; h.n=h.t-y1>1e-3*(1.+abs(y1)*.01)?vec3(h.pl.x,0.,h.pl.z)/e.x:vec3(0.,-sign(d.y),0.); } }
Hit load(uvec2 r,vec3 o,vec3 d){ Hit h; h.t=uintBitsToFloat(r.x); h.prim=-1; h.inst=-1; h.tri=-1; h.n=vec3(0.,1.,0.); h.pl=vec3(0.); if(r.y>1u) rebuild(o,d,r.y,h); return h; }`;
// 著色依命中的東西拆開，各畫一次、只處理自己的像素：建築材質全放在一支裡，Windows 的編譯器要 17 秒，拆開每支 1～3 秒，而且能同時編。
// 沒用到的材質在原始碼裡就關掉（mat==N 換成 false），編譯器才不會去展開它
const WIN = [1, 2, 5, 13, 17, 18], only = (src, on) => { const i = src.indexOf('Surf surfPrim0('), j = src.indexOf('Surf surfPrim(int', i); return src.slice(0, i) + src.slice(i, j).replace(/mat==(\d+)(?!\d)/g, (m, n) => (on(+n) ? m : 'false')) + src.slice(j); };
const noPrim = (src) => src.replace(/s=surfPrim\([^;]*;/, 's.alb=vec3(0.); s.rough=1.; s.metal=0.; s.emi=vec3(0.); s.n=h.n;'), isPrim = 'r.y>1u&&r.y<0x80000000u', winP = `bool winP(uint id){ int m=int(fx(tPrims,(int(id)-2)*4).w+.5); return ${WIN.map((n) => 'm==' + n).join('||')}; }`;
const rt3g = (P) => COMMON + (P ? TRACE : noPrim(TRACE)) + `out vec4 oD;` + RT_DECL + RT_RAYS + GI_SETUP + REBUILD + `void main(){ oD=vec4(0.);` + atGI(RT_SETUP).replace('oD=vec4(0.); oS=vec4(0.,0.,0.,400.); return;', P ? 'discard;' : 'return;') + /* glsl */ `
  NEED if(!gi) ${P ? 'discard' : 'return'}; float tm; vec3 d=ray(1,px,n,v,rough,tm); uvec2 r=texelFetch(tHit,ivec2(gl_FragCoord.xy),0).xy; ${P ? `if(!(${isPrim})) discard;` : `if(${isPrim}) return;`} Hit h=load(r,o,d); bool c=r.y>=0x80000000u; float hd;
  vec3 L=min(shade(o,d,h,${P ? 'true,false,false' : 'false,c,r.y==1u'},false,false,.03,hd),vec3(6.)); if(any(isnan(L))||any(isinf(L))) L=vec3(0.); oD=vec4(L,1.); }`;
export const RT3G_FRAG = rt3g(0), RT3GP_FRAG = rt3g(1);
// 反射與漫射分成兩支、各只輸出一張圖：Windows 的 D3D 遇到多重輸出，第一次畫時會整支重編一次（GTX 1060 量到 37 秒）。大支的著色器都要維持單一輸出
export const RT3D_FRAG = COMMON + `out vec4 oD; uniform sampler2D tDir,tGI; uniform vec2 uRSize; uniform float uNear,uFar,uGW;` + RT_DECL + RT_RAYS + /* glsl */ `
float linZ(float z){ return 2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); }
vec3 giAt(ivec2 q,vec3 p,vec3 n,float z){ if(uGW<1.5) return texelFetch(tGI,q,0).rgb; if(((q.x^(q.y+uFrame))&1)==0) return texelFetch(tGI,ivec2(q.x>>1,q.y),0).rgb;
  vec4 s=vec4(0.); float l=linZ(z); for(int i=0;i<4;i++){ ivec2 e=clamp(q+(i<2?ivec2(i*2-1,0):ivec2(0,i*2-5)),ivec2(0),ivec2(uRSize)-1); vec4 g=texelFetch(tGI,ivec2(e.x>>1,e.y),0); ivec2 x=ivec2(min((vec2(e)+uRJ)*uRatio,uGSize-1.)); vec3 m=octD(texelFetch(g1,x,0).xy); float w=g.a*(pow(max(dot(m,n),0.),16.)*exp(-abs(linZ(texelFetch(gDepth,x,0).r)-l)/(l*.03+.03))+1e-4); s+=vec4(g.rgb*w,w); }
  return s.a>0.?s.rgb/s.a:volAt(p+n*2.)*.35+dayIn(p+n*2.)*.65; }
void main(){` + RT_SETUP.replace('oS=vec4(0.,0.,0.,400.);', '') + /* glsl */ `
  ivec2 at=ivec2(gl_FragCoord.xy); vec3 D=texelFetch(tDir,at,0).rgb; NEED if(gi) D+=giAt(at,p,n,z);
  if(any(isnan(D))||any(isinf(D))) D=vec3(0.); D*=min(1.,24./max(lum(D),1e-3)); oD=vec4(D,1.); }`;
/* P：0 地面、車、行人、天空；1 有窗的外牆；2 其他建築 */
const rt3 = (P) => COMMON + (P ? TRACE : noPrim(TRACE)) + `out vec4 oS;` + RT_DECL + RT_RAYS + SKIP + REBUILD + (P ? winP : '') + `void main(){` + (P ? RT_SETUP.replace('oD=vec4(0.); oS=vec4(0.,0.,0.,400.); return;', 'discard;') : RT_SETUP.replace('oD=vec4(0.);', '')) + /* glsl */ `
  ivec2 at=ivec2(gl_FragCoord.xy); vec3 S=vec3(0.); float hT=60.; NEED
  ${P ? 'if(!mir||skipS(at,rough)) discard;' : 'if(!mir) S=volAt(p+reflect(-v,n)*8.); else if(skipS(at,rough)) hT=-1.; else'} { float tm,hd; vec3 d=ray(2,px,n,v,rough,tm); uvec2 r=texelFetch(tHit,at,0).xy; ${P ? `if(!(${isPrim})||winP(r.y)!=${P === 1}) discard;` : `if(${isPrim}){ oS=vec4(0.); return; }`} Hit h=load(r,o,d); bool c=r.y>=0x80000000u; vec3 L=shade(o,d,h,${P ? 'true,false,false' : 'false,c,r.y==1u'},true,rough<.3,uPix.x+rough*rough*.5,hd); S=L*min(1.,18./max(lum(L),1e-3)); hT=hd; }
  if(any(isnan(S))||any(isinf(S))) S=vec3(0.); oS=vec4(S,min(hT,400.)); }`;
export const RT3_FRAG = rt3(0), RT3W_FRAG = only(rt3(1), (n) => WIN.includes(n)), RT3X_FRAG = only(rt3(2), (n) => !WIN.includes(n));

// ---------- 時間累積 ----------
export const TEMPORAL_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS; layout(location=2) out vec4 oG;
uniform sampler2D tD,tS,hD,hS,hG,g1,g3,gDepth; uniform mat4 uInvVP,uPVP; uniform vec3 uCam; uniform vec2 uGSize,uSize,uRJ; uniform float uRatio,uReset,uMaxD,uMaxS,uNear,uFar;
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); ivec2 px=ivec2(min((floor(gl_FragCoord.xy)+uRJ)*uRatio,uGSize-1.)); float z=texelFetch(gDepth,px,0).r; vec4 D=texelFetch(tD,q,0),S=texelFetch(tS,q,0);
  if(z>=1.){ oD=vec4(0.); oS=S; oG=vec4(0.,0.,1e4,0.); return; }
  vec2 uv=(vec2(px)+.5)/uGSize; vec4 w=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.); vec3 p=w.xyz/w.w; vec4 G1=texelFetch(g1,px,0),V=texelFetch(g3,px,0); float lin=2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); vec3 n=octD(G1.xy); oG=vec4(G1.xy,lin,G1.z);
  vec3 m1=vec3(0.),m2=vec3(0.),s1=vec3(0.),s2=vec3(0.),sm=vec3(0.); float sn=0.,mn=0.,mh=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 c=clamp(q+ivec2(i,j),ivec2(0),ivec2(uSize)-1); vec3 a=texelFetch(tD,c,0).rgb; vec4 b=texelFetch(tS,c,0); m1+=a; m2+=a*a; if(b.a<0.) continue; s1+=b.rgb; s2+=b.rgb*b.rgb; sn++; if(i==0||j==0){ sm+=b.rgb; mh+=b.a; mn++; } } m1/=9.; sn=max(sn,1.); s1/=sn; vec3 sd=sqrt(max(m2/9.-m1*m1,0.)),ss=sqrt(max(s2/sn-s1*s1,0.));
  if(S.a<0.) S=mn>0.?vec4(sm,mh)/mn:vec4(s1,60.); // 這一幀沒追的像素
  vec2 pu=uv-V.xy; bool ok=all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))&&uReset<.5; vec4 hg=texture(hG,pu); vec4 HD=vec4(0.); float N=0.;
  if(ok){ vec3 hn=octD(hg.xy); float rel=abs(hg.z-V.z)/max(V.z,.1); float vz=max(abs(dot(n,normalize(uCam-p))),.08); if(rel<.02+.012/vz&&(dot(hn,n)>.82)){ HD=texture(hD,pu); N=HD.a; } }
  N=min(N+1.,uMaxD); vec3 cd=clamp(HD.rgb,m1-sd*3.-.02,m1+sd*3.+.02); vec3 hd=mix(HD.rgb,cd,.5); oD=vec4(mix(hd,D.rgb,1./N),N);
  // 反射：用「鏡中虛像點」重投影，路面倒影才不會糊
  float dyn=step(.5,G1.w); vec3 dir=normalize(p-uCam); vec2 su=pu; if(dyn<.5&&G1.z<.45){ vec3 vp=p+dir*S.a*(1.-smoothstep(.2,.45,G1.z)); vec4 c=uPVP*vec4(vp,1.); su=c.xy/c.w*.5+.5; }
  bool so=all(greaterThan(su,vec2(0.)))&&all(lessThan(su,vec2(1.)))&&uReset<.5; float NS=0.; vec4 HS=vec4(0.); if(so){ vec4 g=texture(hG,su); if(dot(octD(g.xy),n)>.9&&abs(g.w-G1.z)<.2&&abs(g.z-lin)<lin*.35+2.){ HS=texture(hS,su); NS=min(N,uMaxS); } }
  if(NS<1.) NS=1.; float k=mix(1.5,3.,smoothstep(.05,.3,G1.z)), few=step(sn,8.5)*step(.22,G1.z); k*=1.+few*.6; /* 樣本少時變異數會低估，放寬才不會把亮的反射削掉 */ vec3 cs=clamp(HS.rgb,s1-ss*k-.01,s1+ss*k+.01); float al=1./NS; if(dyn>.5) al=max(al,.14); oS=vec4(mix(mix(HS.rgb,cs,.75-few*.4),S.rgb,al),S.a);
}`;

// ---------- À-trous 邊緣感知降噪 ----------
export const ATROUS_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS; uniform sampler2D tD,tS,tG; uniform int uStep; uniform vec2 uSize;
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 G=texelFetch(tG,q,0),D=texelFetch(tD,q,0),S=texelFetch(tS,q,0); if(G.z>9e3){ oD=D; oS=S; return; }
  vec3 n=octD(G.xy); float ld=lum(D.rgb),ls=lum(S.rgb); vec4 aD=vec4(D.rgb,1.)*.36; vec4 aS=vec4(S.rgb,1.)*.36; float r=G.w; float sr=smoothstep(.02,.34,r)*float(uStep<5); float young=1.+4./max(D.a,1.); vec2 dg=vec2(texelFetch(tG,min(q+ivec2(1,0),ivec2(uSize)-1),0).z-texelFetch(tG,max(q-ivec2(1,0),ivec2(0)),0).z, texelFetch(tG,min(q+ivec2(0,1),ivec2(uSize)-1),0).z-texelFetch(tG,max(q-ivec2(0,1),ivec2(0)),0).z)*.5; dg=clamp(dg,-G.z*.05,G.z*.05); float iz=1./(G.z*.006+.02),id=1./(.55*young*(ld+.12)),is=1./((.4+3.*r)*young*(ls+.05));
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ if(i==0&&j==0) continue; ivec2 o=ivec2(i,j)*uStep,c=q+o; if(any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,ivec2(uSize)))) continue; vec4 g=texelFetch(tG,c,0); vec3 d=texelFetch(tD,c,0).rgb; float k=(i==0||j==0)?.12:.06; float zw=abs(g.z-G.z-dot(dg,vec2(o)))*iz; float nd=max(dot(octD(g.xy),n),0.); nd*=nd; nd*=nd; nd*=nd; nd=nd*nd*nd; // nd^24
    aD+=vec4(d,1.)*(k*nd*exp(-zw-abs(lum(d)-ld)*id));
    if(sr>0.){ vec3 s=texelFetch(tS,c,0).rgb; aS+=vec4(s,1.)*(k*nd*nd*sr*exp(-zw-abs(lum(s)-ls)*is-abs(g.w-r)*14.)); } }
  oD=vec4(aD.rgb/aD.a,D.a); oS=vec4(aS.rgb/aS.a,S.a); }`;

// ---------- 合成 + 體積霧 ----------
const FOG = /* glsl */ `
uniform vec3 uCam; uniform float uFog,uFogL; uniform int uFogN,uFrame,uSpN,uSpMine; uniform vec4 uSpP[8],uSpD[8];
// 沿視線取樣城市輻照體積，霓虹光暈會真的染到空氣上。回傳 (散射, 透射率)
vec4 fogAt(vec3 rd,float dist,bool sk,float jit){ float mx=min(dist,260.); vec3 sc=vec3(0.); float tr=1.,pt=0.; vec3 sf=uSunC*(.035+.16*pow(max(dot(rd,uSun.xyz),0.),5.)); // 朝太陽看時空氣較亮，大樓的陰影切出光束
  for(int i=0;i<uFogN;i++){ float a=(float(i)+jit)/float(uFogN); float t=mx*a*a; float dt=t-pt; pt=t; vec3 q=uCam+rd*t; float de=uFog*(.35+.9*exp(-max(q.y,0.)*.045))*(q.y<-1.?.45:1.); vec3 L; if(uLit.w>0.){ vec4 v=volT(q); float a=skyVis(q,v.a); L=(q.y<-1.2?volN(q):v.rgb*uLit.x)*1.15+mix(vec3(.036,.018,.031),uFogCol*.5,smoothstep(0.,.25,a)); if(uSun.w>.5) L+=sf*sunVis(q); } else L=volAt(q)*1.15+uFogCol*.5; for(int k=0;k<min(uSpN,uSpMine+4);k++){ vec3 l=uSpP[k].xyz-q; float d=length(l); l/=d; float cc=dot(-l,uSpD[k].xyz); L+=vec3(.8,.92,1.)*uSpP[k].w*smoothstep(uSpD[k].w,1.,cc)/(d*d+6.)*(k<uSpMine?uFogL:.35*min(1.,.0078/max(uFog,1e-4))); } float e=exp(-de*dt); sc+=L*tr*(1.-e); tr*=e; }
  if(dist>260.){ float e=exp(-uFog*.4*(min(dist,900.)-260.)); sc+=(uFogCol*.8+sf*uSun.w)*tr*(1.-e); tr*=sk?mix(1.,e,.35):e; } return vec4(sc,tr); }
`;
export const FOG_FRAG = COMMON + FOG + /* glsl */ `
out vec4 o; uniform sampler2D gDepth; uniform mat4 uInvVP; uniform vec2 uGSize,uRJ; uniform float uFR;
void main(){ ivec2 px=ivec2(min((floor(gl_FragCoord.xy)+uRJ)*uFR,uGSize-1.)); float z=texelFetch(gDepth,px,0).r; vec4 w=uInvVP*vec4((vec2(px)+.5)/uGSize*2.-1.,min(z,.999999)*2.-1.,1.); vec3 d=w.xyz/w.w-uCam; float l=length(d); o=fogAt(d/l,z>=1.?900.:l,z>=1.,fract(52.9829189*fract(dot(gl_FragCoord.xy+float(uFrame&63)*5.588238,vec2(.06711056,.00583715))))); }`;
export const SKY_FRAG = COMMON + /* glsl */ `out vec4 o; in vec2 vUv; void main(){ float y=vUv.y*vUv.y, a=(vUv.x-.5)*2.*PI, c=sqrt(max(1.-y*y,0.)); o=vec4(sky(vec3(cos(a)*c,y,sin(a)*c)),1.); }`;
/** 太陽陰影高度圖：每一步把「往太陽方向 2 的 n 次方格」的結果併進來，十步就涵蓋整張圖 */
export const SUNH_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC1; uniform vec4 uSh; void main(){ vec4 c=textureLod(tC1,vUv,0.); vec2 u=vUv+uSh.xy; vec4 d=any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))?vec4(0.):textureLod(tC1,u,0.); o=uSh.w>.5?vec4(max(d.r-uSh.z,0.),c.r,max(d.g-uSh.z,0.),1.):vec4(max(c.r,d.r-uSh.z),c.g,max(c.b,d.b-uSh.z),1.); }`;
export const COPY_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D tC; void main(){ o=texelFetch(tC,ivec2(gl_FragCoord.xy),0); }`;

export const COMPOSITE_FRAG = COMMON + FOG + /* glsl */ `
out vec4 o; in vec2 vUv; uniform sampler2D g0,g1,g2,gDepth,tD,tS,tG,tF; uniform mat4 uInvVP; uniform vec2 uGSize,uRSize,uRJ,uFS; uniform float uRatio,uFR,uNear,uFar; uniform int uView; uniform vec4 uFl[2]; uniform vec3 uFlC[2]; uniform vec4 uBolt; // x 方位、y 亮度、z 種子
const vec3 BC=vec3(.62,.72,1.);
float boltN(float y,float s){ float a=0.,k=1.; for(int i=0;i<4;i++){ float v=y*(9.*k)+s*7.,f=fract(v); a+=(mix(h11(floor(v)+s),h11(floor(v)+1.+s),f)-.5)/k; k*=2.1; } return a; }
vec3 boltSky(vec3 d){ float da=atan(d.z,d.x)-uBolt.x; da=abs(da)>PI?da-sign(da)*2.*PI:da; float y=d.y; vec3 c=BC*(.05+.5*exp(-da*da*2.2)*exp(-abs(y-.45)*2.)*(.55+.6*fbm(d.xz/(max(d.y,0.)+.15)*1.6+uBolt.z)));
  if(y>0.&&y<.75){ float x=abs(da-boltN(y,uBolt.z)*.16); c+=vec3(.8,.87,1.)*(9.*smoothstep(.0032,.0006,x)+.35*exp(-x*70.)); float b=y-.34; if(b<0.&&b>-.2){ float x2=abs(da-boltN(.34,uBolt.z)*.16+b*.55-boltN(y,uBolt.z+4.)*.07); c+=BC*3.5*smoothstep(.0024,.0004,x2)*(1.+b*5.); } }
  return c; }
vec3 envF(vec3 f0,float r,float nv){ vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 b=vec2(-1.04,1.04)*a+q.zw; return f0*b.x+b.y; }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); float z=texelFetch(gDepth,px,0).r; vec4 w=uInvVP*vec4(vUv*2.-1.,min(z,.999999)*2.-1.,1.); vec3 p=w.xyz/w.w,rd=normalize(p-uCam); float dist=z>=1.?900.:length(p-uCam); vec3 c; vec3 Dd=vec3(0.),Ss=vec3(0.),alb=vec3(0.),nn=vec3(0.);
  if(z>=1.){ c=sky(rd)+sunDisc(rd); if(uBolt.y>.003) c+=boltSky(rd)*uBolt.y; } else { vec4 G0=texelFetch(g0,px,0),G1=texelFetch(g1,px,0); alb=G0.rgb*G0.rgb; vec3 n=octD(G1.xy); nn=n; float lin=2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); vec3 D=vec3(0.),S=vec3(0.);
    if(uRatio<1.01){ D=texelFetch(tD,px,0).rgb; S=texelFetch(tS,px,0).rgb; } else { vec2 q=gl_FragCoord.xy/uRatio-.5, f=fract(q); ivec2 b=ivec2(floor(q)); float W=0.; for(int k=0;k<4;k++){ ivec2 e=ivec2(k&1,k>>1),t=clamp(b+e,ivec2(0),ivec2(uRSize)-1); vec4 g=texelFetch(tG,t,0); float k2=(e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)+.01; k2*=exp(-abs(g.z-lin)/(lin*.02+.03))*pow(max(dot(octD(g.xy),n),0.),8.)+1e-4; D+=texelFetch(tD,t,0).rgb*k2; S+=texelFetch(tS,t,0).rgb*k2; W+=k2; } D/=W; S/=W; }
    float nv=clamp(-dot(n,rd),0.,1.); vec3 f0=mix(vec3(.045),alb,G0.a); vec3 F=envF(f0,G1.z,nv); Dd=D; Ss=S; c=alb*(1.-G0.a)*D*(1.-F)+S*F+texelFetch(g2,px,0).rgb; if(uView==0&&uBolt.y>.003&&dist>1.4){ vec3 L=normalize(vec3(cos(uBolt.x),.75,sin(uBolt.x))),rf=reflect(rd,n); c+=(alb*(1.-G0.a)*(.16+.62*max(dot(n,L),0.)+.2*max(n.y,0.))+F*(1.-G1.z)*(.07+.5*pow(max(dot(rf,L),0.),5.))*smoothstep(-.05,.35,rf.y))*BC*uBolt.y*1.15; } // 閃電：整條街一起亮，濕地面朝閃電方向反光
    if(uView==0) for(int i=0;i<2;i++) if(uFl[i].w>0.){ vec3 L=uFl[i].xyz-p; float q=dot(L,L); L/=sqrt(q)+1e-4; vec3 H=normalize(L-rd); float sp=pow(max(dot(n,H),0.),mix(90.,6.,G1.z))*(1.2-G1.z); c+=(alb*(1.-G0.a)*max(dot(n,L),0.)+f0*sp*max(dot(n,L),0.))*uFlC[i]*uFl[i].w/(q+.3); } } // 槍口與爆炸的瞬間閃光：不經降噪，才不會拖影
  if(uView==1){ o=vec4(Dd*.5,1.); return; } if(uView==2){ o=vec4(Ss,1.); return; } if(uView==3){ o=vec4(alb*2.,1.); return; } if(uView==4){ o=vec4(z>=1.?vec3(0.):nn*.5+.5,1.); return; }
  // 體積霧：以較低解析度算好後依深度上採樣；找不到同深度鄰居（細桿、邊緣）的像素才就地重算
  vec4 fg=vec4(0.); float fw=0.; if(uView==0){ vec2 q=gl_FragCoord.xy/uFR-.5, f=fract(q); ivec2 b=ivec2(floor(q)); float l0=z>=1.?900.:min(2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)),900.); for(int k=0;k<4;k++){ ivec2 e=ivec2(k&1,k>>1),t=clamp(b+e,ivec2(0),ivec2(uFS)-1); float g=min(texelFetch(tG,ivec2(min((vec2(t)+uRJ)*uFR/uRatio,uRSize-1.)),0).z,900.); float k2=((e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)+.01)*max(0.,1.-abs(g-l0)/(l0*.08+.6)); fg+=texelFetch(tF,t,0)*k2; fw+=k2; } }
  if(fw>.04) fg/=fw; else fg=fogAt(rd,dist,z>=1.,fract(52.9829189*fract(dot(gl_FragCoord.xy+float(uFrame&63)*5.588238,vec2(.06711056,.00583715)))));
  vec3 sc=fg.rgb; float tr=fg.a;
  o=vec4(max(c*tr+sc,0.),1.); if(any(isnan(o))) o=vec4(0.,0.,0.,1.); }`;

// ---------- 半透明：全息錦鯉 / 蒸氣 / 雨 ----------
export const KOI_VERT = /* glsl */ `precision highp float; in vec3 position; in vec3 normal; in float part; uniform mat4 uVPj; uniform float uTime; uniform vec4 uKoiA; uniform vec4 uKoiC; out vec3 vN,vW,vK; out float vS; out float vP;
void main(){ float s=position.z; float sg=sign(uKoiA.x); float an=uTime*uKoiA.x+uKoiA.y+s/uKoiA.z*sg; float R=uKoiA.z+sin(uTime*2.+s*.55)*1.1*smoothstep(4.,-7.,s); vec3 c=vec3(cos(an)*R,uKoiA.w+sin(an*2.)*2.5,sin(an)*R); vec3 r=vec3(cos(an),0.,sin(an)); vec3 w=c+r*position.x+vec3(0.,1.,0.)*position.y; vec3 f=vec3(-sin(an),0.,cos(an))*sg; vN=r*normal.x+vec3(0.,1.,0.)*normal.y+f*normal.z; vK=w; w=uKoiC.xyz+w*uKoiC.w; vW=w; vS=s; vP=part; gl_Position=uVPj*vec4(w,1.); }`;
export const KOI_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec3 vN,vW,vK; in float vS,vP; out vec4 o; uniform sampler2D gDepth; uniform vec3 uCam,uCol; uniform float uTime;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ if(gl_FragCoord.z>texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r) discard; vec3 v=normalize(uCam-vW); float fr=pow(1.-abs(dot(normalize(vN),v)),1.6); float sl=.55+.45*sin(vK.y*14.-uTime*7.)*smoothstep(.45,.12,fwidth(vK.y)*2.2); float sp=smoothstep(.52,.6,vn(vec2(vS*.55,vN.y*1.4+vN.x*.4)+4.)); vec2 sc=vec2(vS*1.9,atan(vN.y,vN.x)*4.); sc.x+=mod(floor(sc.y),2.)*.5; float scale=smoothstep(.32,.5,length(fract(sc)-.5)); vec3 c=mix(uCol,vec3(1.,.92,.85),sp*.75); float gl=.65+.35*step(.03,h(vec2(floor(vK.y*3.),floor(uTime*5.)))); float a=(.05+fr*1.05+scale*.16*(1.-vP)+sp*.12)*sl*gl; if(vP>.5) a*=.7+.5*sin(vS*9.); o=vec4(c*a*2.3*exp(-max(length(uCam-vW)-60.,0.)*.0022),1.); }`;

// 全息舞者。part：0 身體、1 彩帶、2 光束、3 環繞字幕
export const HOLO_VERT = /* glsl */ `precision highp float; in vec3 position; in vec3 normal; in float part; uniform mat4 uVPj; uniform float uTime,uHs; uniform vec4 uHo; out vec3 vN,vW,vL; out float vP;
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
void main(){ vec3 q=position,n=normal; float t=uTime+uHs*9.; vP=part; vL=q; if(part>2.5){ float a=t*.22,c=cos(a),s=sin(a); q.xz=mat2(c,s,-s,c)*q.xz; q.y+=.012*sin(t*.8); vL=vec3(normal.xy,0.); n=normalize(vec3(q.x,0.,q.z)); }
  else if(part<1.5){ float y=q.y; if(part>.5) q+=n*.035*sin(t*1.7+y*9.)+vec3(0.,.03*sin(t*1.3+q.x*6.),0.); float a=t*.16+.2*sin(t*.9)*(y-.95); q.x+=.045*sin(t*.9+.6)*(y-.95)*(y-.95); q.y+=.018*sin(t*1.1); float arm=smoothstep(.16,.6,abs(q.x))*step(1.1,y); q.y+=arm*.07*sin(t*1.1+sign(q.x)); float c=cos(a),s=sin(a); q.xz=mat2(c,-s,s,c)*q.xz; n.xz=mat2(c,-s,s,c)*n.xz; float k=floor(y*22.),g=floor(t*9.); q.x+=(h1(k+g*17.)-.5)*.16*step(.965,h1(k*3.1+floor(t*1.3)*7.))*step(.55,h1(floor(t*.5)+uHs*5.)); }
  vN=n; vW=uHo.xyz+q*uHo.w; gl_Position=uVPj*vec4(vW,1.); }`;
export const HOLO_FRAG = DEFS + /* glsl */ `precision highp float; precision highp sampler2D; in vec3 vN,vW,vL; in float vP; out vec4 o; uniform sampler2D gDepth,tAtlas; uniform vec4 uTiles[44]; uniform vec3 uCam,uCa,uCb; uniform float uTime,uHs; uniform int uTi;
void main(){ if(gl_FragCoord.z>texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r) discard; vec3 V=normalize(uCam-vW),n=normalize(vN); float nv=dot(n,V),d=length(uCam-vW),fade=exp(-max(d-70.,0.)*.0021); vec3 c; float a;
  if(vP>2.5){ vec2 f=vec2(fract(vL.x),1.-vL.y); vec4 r=uTiles[uTi]; vec3 t=textureLod(tAtlas,vec2(mix(r.x,r.z,f.x),mix(r.y,r.w,f.y)),clamp(log2(fwidth(vL.x)*512.),0.,4.)).rgb; a=(nv<0.?.9:.16)*(gl_FrontFacing?1.:1.); a=nv>0.?1.:.14; float edge=smoothstep(.06,.0,min(vL.y,1.-vL.y)); o=vec4((t*t*2.2+mix(uCb,vec3(1.),.2)*edge*1.2)*a*fade,1.); return; }
  if(vP>1.5){ float v=n.y; a=pow(clamp(v,0.,1.),1.6)*.34*pow(abs(dot(normalize(vec3(vN.x,0.,vN.z)),normalize(vec3(V.x,.001,V.z)))),1.5); o=vec4(uCb*a*fade,1.); return; }
  if(vP<.5&&nv<-.05) discard; nv=abs(nv); float fr=pow(1.-nv,2.2), w=fwidth(vL.y), ln=.5+.5*sin(vL.y*330.-uTime*5.), sl=mix(.62,ln,.75*smoothstep(.012,.004,w)); // 遠看時掃描線併成平均亮度，不會閃
  c=mix(uCa,uCb,smoothstep(.45,1.55,vL.y+.12*sin(uTime*.7))); if(vP>.5){ a=.32+.5*fr; c=mix(uCb,vec3(1.),.12); }
  else { float ct=abs(fract(vL.y*18.)-.5), cl=smoothstep(.07+w*18.,.0,ct)*smoothstep(.05,.015,w); a=.13+1.25*fr+.22*cl; float sw=fract(uTime*.13+uHs); a+=.9*exp(-abs(vL.y-sw*2.6+.3)*34.); // 往上掃的亮線
    float vis=smoothstep(.013,.006,abs(vL.y-1.652))*step(.045,vL.z)*step(abs(vL.x-.01),.07); a+=vis*2.4; c=mix(c,vec3(1.),clamp(fr*fr*.45+vis*.5,0.,.8)); } // 面部只有一道護目鏡光條
  o=vec4(c*a*sl*4.2*fade,1.); }`;

export const STEAM_VERT = DEFS + /* glsl */ `precision highp float; precision highp sampler3D; in vec3 position; in vec4 iS; in float iR; uniform mat4 uVPj; uniform vec3 uCam; uniform float uTime; uniform sampler3D tVol; uniform vec3 uAmb; uniform vec4 uLit; out vec2 vU; out float vA; out vec3 vL; out float vR;
void main(){ float t=fract(uTime*.09+iR*7.); /* 每團霧速度要一樣：不同速會慢慢擠成一堆，變成一亮一暗 */ vec3 c=iS.xyz+vec3(sin(iR*40.+t*3.)*.5*t*iS.w,t*iS.w*3.6,cos(iR*31.+t*2.)*.4*t*iS.w); float sz=iS.w*(.6+t*1.25); vec3 f=normalize(uCam-c),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r); float d=length(uCam-c); vU=position.xy; vA=.5*smoothstep(0.,.3,t)*(1.-t)*(1.-t)*smoothstep(1.,4.,d)*smoothstep(160.,90.,d); vR=iR; vec3 q=vec3(c.x/VSIZE+.5,sqrt(clamp(c.y+1.,0.,239.)/240.),c.z/VSIZE+.5); { vec4 v=textureLod(tVol,q,0.); vL=v.rgb*uLit.x+uAmb*v.a*.6; } gl_Position=uVPj*vec4(c+(r*position.x+u*position.y)*sz,1.); if(vA<.002) gl_Position=vec4(2.,2.,2.,1.); }`;
export const STEAM_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vU; in float vA,vR; in vec3 vL; out vec4 o; uniform sampler2D gDepth; uniform float uNear,uFar,uTime;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float L(float z){ return 2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); }
void main(){ float d=L(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r)-L(gl_FragCoord.z); float n=vn(vU*2.3+vR*50.+uTime*.2)*.6+vn(vU*5.+vR*20.-uTime*.3)*.4; float a=smoothstep(1.,.1,length(vU)+.5*(n-.5))*vA*smoothstep(0.,.8,d)*n*.75; o=vec4((vL*1.5+.01)*a,a); }`;

export const RAIN_VERT = DEFS + /* glsl */ `precision highp float; precision highp sampler3D; in vec3 position; in vec4 iS; uniform mat4 uVP; uniform vec3 uCam,uCamV; uniform float uTime; uniform vec4 uIn; uniform sampler3D tVol; uniform vec3 uAmb; uniform vec4 uLit; out vec2 vU; out vec3 vL; out float vA;
void main(){ vec3 B=vec3(44.,26.,44.); vec3 vel=vec3(1.6,-21.-iS.w*7.,.8); vec3 b=iS.xyz*B+vel*uTime; vec3 c=uCam+mod(b-uCam,B)-B*.5; vec3 rel=vel-uCamV; vec3 ax=normalize(rel); float len=clamp(length(rel)*.016,.25,1.3); vec3 f=normalize(uCam-c),r=normalize(cross(ax,f)); float d=length(c-uCam); vec3 p=c+ax*position.y*len+r*position.x*(.0035+d*.00055); vU=position.xy; vA=smoothstep(1.,3.5,d)*smoothstep(24.,12.,d)*step(0.,c.y); if(c.y<3.6&&c.x>uIn.x&&c.x<uIn.y&&c.z>uIn.z&&c.z<uIn.w) vA=0.; vec3 q=vec3(c.x/VSIZE+.5,sqrt(clamp(c.y,0.,239.)/240.),c.z/VSIZE+.5); { vec4 v=textureLod(tVol,q,0.); vL=v.rgb*uLit.x+uAmb*v.a*.7; } gl_Position=uVP*vec4(p,1.); }`;
export const RAIN_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vU; in vec3 vL; in float vA; out vec4 o; uniform sampler2D gDepth; uniform vec2 uGSize,uOut; void main(){ if(gl_FragCoord.z>texelFetch(gDepth,ivec2(gl_FragCoord.xy*uGSize/uOut),0).r) discard; float a=(1.-abs(vU.x))*(1.-vU.y*vU.y)*vA; o=vec4((vL*.55+vec3(.03,.035,.05))*a,1.); }`;

// 暴雨打在地面的水花。每顆水花固定在世界座標，落點高度由深度緩衝讀回：路面、人行道、車頂、高架橋面都會有，牆面與水面以下不會
// iS.w < .4 是攤平在地上的漣漪，其餘是立起來的水冠
export const SPLASH_VERT = DEFS + /* glsl */ `precision highp float; precision highp sampler3D; precision highp sampler2D; in vec3 position; in vec4 iS; uniform mat4 uVP,uInvVP; uniform vec3 uCam; uniform float uTime,uRain,uGy; uniform vec4 uIn; uniform sampler3D tVol; uniform vec3 uAmb; uniform vec4 uLit; uniform sampler2D gDepth,g1; out vec2 vU; out vec3 vL; out float vA,vT,vR; flat out int vK;
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
void main(){ gl_Position=vec4(2.,2.,2.,1.); vK=iS.w<.4?0:1; float life=vK==0?.42:.26, tt=uTime/life+iS.z*7., cy=floor(tt); vT=tt-cy; vR=iS.y; vU=position.xy; vA=0.; vL=vec3(0.);
  float B=mix(16.,46.,iS.x*iS.x); vec2 h=h2(vec2(iS.x*913.+mod(cy,977.),iS.y*771.+iS.z*331.)); vec2 b=uCam.xz+mod(h*B-uCam.xz,B)-B*.5; // 落在鏡頭四周，近處較密
  vec3 p=vec3(b.x,uGy,b.y); vec4 q=uVP*vec4(p,1.); if(q.w<.6) return; vec2 s=q.xy/q.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return;
  float z=textureLod(gDepth,s,0.).r; vec4 w=uInvVP*vec4(vec3(s,z)*2.-1.,1.); vec3 g=w.xyz/w.w; if(z>=1.||abs(g.y-uGy)>1.7||distance(g.xz,p.xz)>5.) return; vec2 e=textureLod(g1,s,0.).xy; vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.y=(1.-abs(e.x))*sign(e.y); if(n.y/length(vec3(n.xz,n.y))<.75) return;
  float d=length(g-uCam); vA=smoothstep(.45,.95,uRain)*smoothstep(24.,9.,d)*smoothstep(.8,2.2,d); if(vA<.01||g.y<3.6&&g.x>uIn.x&&g.x<uIn.y&&g.z>uIn.z&&g.z<uIn.w) return; { vec4 v=textureLod(tVol,vec3(g.x/VSIZE+.5,sqrt(clamp(g.y+.6,0.,239.)/240.),g.z/VSIZE+.5),0.); vL=v.rgb*uLit.x+uAmb*v.a*.5; }
  float sz=(.06+.075*h.y*h.y)*(1.+d*.05); if(vK==0){ sz*=1.7; g+=vec3(position.x*sz,.012,position.y*sz); } else { vec3 f=normalize(vec3(uCam.x-g.x,0.,uCam.z-g.z)); g+=vec3(f.z,0.,-f.x)*position.x*sz+vec3(0.,(position.y*.5+.5)*sz*1.5,0.); }
  gl_Position=uVP*vec4(g,1.); gl_Position.z-=.0004*gl_Position.w; }`;
export const SPLASH_FRAG = /* glsl */ `precision highp float; in vec2 vU; in vec3 vL; in float vA,vT,vR; flat in int vK; out vec4 o;
void main(){ float a=0.; if(vK==0){ float r=length(vU), R=.15+.75*vT; a=smoothstep(.16,.0,abs(r-R))*(1.-vT)*.055; }
  else { vec2 p=vec2(vU.x,(vU.y*.5+.5)); float up=4.*vT*(1.-vT); // 水冠：兩側弧形水壁＋中間水柱＋飛散水珠
    float w=.2+.55*vT, x0=vU.x/w, rim=.42*up*(.55+.45*x0*x0), y=p.y; a=smoothstep(rim+.1,rim*.35,y)*smoothstep(1.25,.75,abs(x0))*(.22+.5*x0*x0)*smoothstep(0.,.05,y+.02)*(1.-vT)*1.1; // 半透明水冠，邊緣較亮
    a+=exp(-dot(vec2(vU.x*3.2,p.y*5.),vec2(vU.x*3.2,p.y*5.)))*.55*(1.-vT)*(1.-vT); // 落點的水霧
    for(int i=0;i<6;i++){ float k=float(i),s=fract(vR*(17.+k*9.)+k*.37),x=(s*2.-1.)*(.15+.8*vT),yy=(.3+.65*fract(s*7.3))*up; vec2 e=vec2(vU.x-x,(p.y-yy)*1.3); a+=exp(-dot(e,e)*(420.+500.*fract(s*3.7)))*.95; } a*=(1.-vT*vT)*smoothstep(0.,.22,p.y)*smoothstep(1.,.7,abs(vU.x)); }
  a=min(a,1.2)*vA; o=vec4((vL*1.5+vec3(.085,.095,.12))*a,1.); }`;

// ---------- TAA ----------
export const TAA_FRAG = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC,tH,g3,gDepth; uniform vec2 uGSize,uOut,uJit; uniform float uReset,uKern; uniform mat4 uInvVPn,uPVP;
vec3 T(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 I(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),1e-4); }
vec3 Y(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 R(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
vec4 cat(sampler2D t,vec2 uv,vec2 s){ vec2 p=uv*s,c=floor(p-.5)+.5,f=p-c; vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2; vec2 a=(c-1.)/s,b=(c+2.)/s,m=(c+w2/w12)/s; vec4 r=texture(t,vec2(m.x,a.y))*w12.x*w0.y+texture(t,vec2(a.x,m.y))*w0.x*w12.y+texture(t,m)*w12.x*w12.y+texture(t,vec2(b.x,m.y))*w3.x*w12.y+texture(t,vec2(m.x,b.y))*w12.x*w3.y; float W=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y; return max(r/W,0.); }
void main(){ ivec2 mxp=ivec2(uGSize)-1; vec2 ic=vUv*uGSize-uJit; ivec2 q=clamp(ivec2(floor(ic)),ivec2(0),mxp); vec2 dd=ic-(vec2(q)+.5);
  vec3 m=vec3(0.),s=vec3(0.),c=vec3(0.); float zm=1.,cw=0.; ivec2 zq=q; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ ivec2 e=clamp(q+ivec2(i,j),ivec2(0),mxp); vec3 a=Y(T(texelFetch(tC,e,0).rgb)); m+=a; s+=a*a; vec2 o=vec2(i,j)-dd; float k=exp(-dot(o,o)*uKern); c+=a*k; cw+=k; float z=texelFetch(gDepth,e,0).r; if(z<zm){ zm=z; zq=e; } } c/=cw; m/=9.; s=sqrt(max(s/9.-m*m,0.)); float conf=exp(-dot(dd,dd)*uKern*.6); vec2 v;
  if(zm>=1.){ vec4 w=uInvVPn*vec4(vUv*2.-1.,.9999,1.); vec4 p=uPVP*vec4(w.xyz/w.w,1.); v=vUv-(p.xy/p.w*.5+.5); } else v=texelFetch(g3,zq,0).xy; vec2 hu=vUv-v; bool ok=uReset<.5&&all(greaterThan(hu,vec2(0.)))&&all(lessThan(hu,vec2(1.))); if(!ok){ o=vec4(I(R(c)),1.); return; }
  vec3 h=Y(T(cat(tH,hu,uOut).rgb)); float mv=length(v*uGSize); float gs=mix(2.6,1.35,smoothstep(.02,.6,mv)); // 畫面上幾乎不動的東西（含跟拍的車）放寬裁切範圍，細燈條才不會隨抖動閃爍
  vec3 d=h-m,e=abs(d/max(s*gs,1e-4)); float k=max(e.x,max(e.y,e.z)); if(k>1.) h=m+d/k; float al=mix(.075,.15,clamp(mv*.05,0.,1.))*mix(.35,1.,conf); vec3 r=mix(h,c,al); o=vec4(max(I(clamp(R(r),0.,.9995)),0.),1.); }`;

// ---------- 拍照：樣本平均 ----------
// uDof：x 鏡頭半徑換算的像素、y 對焦距離、z 樣本數。失焦處把每個鏡頭取樣點攤開成一小片，光斑才不會變成一堆小點
export const ACC_FRAG = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; out vec4 o; uniform sampler2D tC,tH,gDepth; uniform vec3 uDof,uSs; uniform float uMix,uNear,uFar; uniform vec2 uGSize; uniform int uFrame;
uint sd; float rnd(){ sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u; w=(w>>22u)^w; return float(w>>8u)/16777216.; }
float coc(ivec2 q){ float z=2.*uNear*uFar/(uFar+uNear-(texelFetch(gDepth,q,0).r*2.-1.)*(uFar-uNear)); return uDof.x*abs(1./z-1./uDof.y); }
void main(){ ivec2 O=ivec2(gl_FragCoord.xy),q=O; if(uSs.x>1.5){ if(any(notEqual(O&1,ivec2(uSs.yz)))){ o=texelFetch(tH,O,0); return; } q=O>>1; } ivec2 e=q; float r=coc(q); // 分格填 4K：每個樣本只更新四分之一的像素
  if(r>1.){ sd=uint(q.x)*1973u+uint(q.y)*9277u+uint(uFrame&4095)*26699u; rnd(); float a=6.2831853*rnd(); vec2 d=vec2(cos(a),sin(a))*sqrt(rnd())*r*1.7/sqrt(uDof.z); e=clamp(q+ivec2(floor(d+.5)),ivec2(0),ivec2(uGSize)-1); if(coc(e)<r*.6) e=q; }
  vec3 c=texelFetch(tC,e,0).rgb; c*=min(1.,60./max(max(c.r,max(c.g,c.b)),1e-3)); o=vec4(mix(texelFetch(tH,O,0).rgb,c,uMix),1.); }`;
export const PICK_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D gDepth; uniform vec2 uGSize,uPx; void main(){ float z=1.; for(int i=0;i<25;i++) z=min(z,texelFetch(gDepth,clamp(ivec2(uPx*uGSize)+ivec2(i%5-2,i/5-2),ivec2(0),ivec2(uGSize)-1),0).r); float s=floor(z*16777215.); o=vec4(mod(s,256.),mod(floor(s/256.),256.),floor(s/65536.),255.)/255.; }`;

// ---------- 動態模糊 ----------
// 先求每格磚與鄰磚的最大速度，再沿該方向收集樣本（McGuire 2012 重建濾鏡）。uMb：每幀位移換算成曝光時間內位移的倍率；uMbR：半徑上限（佔畫面高度）
const VEL = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC,tMb,tMv,g1,g3,gDepth; uniform vec2 uGSize,uOut,uMbT; uniform float uMb,uMbR,uNear,uFar; uniform mat4 uInvVPn,uPVP; uniform int uFrame;
// 回傳曝光時間內的半位移（單位：畫面高度）；自己的車固定清晰
vec2 vel(ivec2 q){ q=clamp(q,ivec2(0),ivec2(uGSize)-1); vec2 v; if(texelFetch(gDepth,q,0).r>=1.){ vec2 uv=(vec2(q)+.5)/uGSize; vec4 w=uInvVPn*vec4(uv*2.-1.,.9999,1.),p=uPVP*vec4(w.xyz/w.w,1.); v=uv-(p.xy/p.w*.5+.5); } else { if(texelFetch(g1,q,0).w>1.5) return vec2(0.); v=texelFetch(g3,q,0).xy; }
  v*=uMb*.5*vec2(uOut.x/uOut.y,1.); float l=length(v); return l<1e-6?vec2(0.):v*(uMbR*(1.-exp(-l/uMbR))/l); }`;
// 速度、線性深度、是否自己的車，先合併成一張圖，收集時每個樣本只需讀兩次
export const MBV_FRAG = VEL + /* glsl */ ` void main(){ ivec2 q=ivec2(gl_FragCoord.xy); float z=texelFetch(gDepth,q,0).r; o=vec4(vel(q),2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)),z<1.&&texelFetch(g1,q,0).w>1.5?1.:0.); }`;
export const MBT_FRAG = VEL + /* glsl */ ` void main(){ vec2 m=vec2(0.); float b=0.; for(int j=0;j<6;j++) for(int i=0;i<6;i++){ vec2 uv=(floor(gl_FragCoord.xy)+(vec2(i,j)+.5)/6.)/uMbT; vec2 v=texelFetch(tMv,ivec2(uv*uGSize),0).xy; float l=dot(v,v); if(l>b){ b=l; m=v; } } o=vec4(m,0.,1.); }`;
export const MBN_FRAG = VEL + /* glsl */ ` void main(){ vec2 m=vec2(0.); float b=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 v=texelFetch(tMb,clamp(ivec2(gl_FragCoord.xy)+ivec2(i,j),ivec2(0),ivec2(uMbT)-1),0).xy; float l=dot(v,v); if(l>b){ b=l; m=v; } } o=vec4(m,0.,1.); }`;
export const MB_FRAG = VEL + /* glsl */ `
void main(){ vec3 c=textureLod(tC,vUv,0.).rgb; o=vec4(c,1.); float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+float(uFrame&63)*5.588238,vec2(.06711056,.00583715)))), n2=fract(n*7.13+.37);
  vec2 vm=texelFetch(tMb,clamp(ivec2(vUv*uMbT+(vec2(n,n2)-.5)*.5),ivec2(0),ivec2(uMbT)-1),0).xy; float lm=length(vm); if(lm*uOut.y<.6) return; // 磚塊邊界用抖動打散
  vec4 X=texelFetch(tMv,ivec2(vUv*uGSize),0); if(X.w>.5) return;
  vec2 asp=vec2(uOut.y/uOut.x,1.), vx=X.xy; float lx=max(length(vx),.35/uOut.y), zx=X.z, W=.6/(lx*uOut.y+1.)+.04; vec3 S=c*W; int N=lm*uOut.y<5.?5:lm*uOut.y<16.?9:13;
  for(int i=0;i<N;i++){ float t=(float(i)+n)/float(N)*2.-1.; vec2 dv=((i&1)==0||dot(vx,vx)<1e-8)?vm:mix(vm,vx,.5+.5*step(.25*lm,lx)); vec2 uv=vUv+dv*t*asp; if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.)))) continue; vec4 G=texelFetch(tMv,ivec2(uv*uGSize),0);
    if(G.w>.5) continue; // 不把自己的車抹到背景上
    float ly=max(length(G.xy),.35/uOut.y), zy=G.z, d=length(dv*t), f=clamp(1.+(zx-zy)/(.04*min(zx,zy)+.05),0.,1.), b=clamp(1.+(zy-zx)/(.04*min(zx,zy)+.05),0.,1.);
    float w=f*clamp(1.-d/ly,0.,1.)+b*clamp(1.-d/lx,0.,1.)+2.*(1.-smoothstep(.95*ly,1.05*ly,d))*(1.-smoothstep(.95*lx,1.05*lx,d)); w/=lm*uOut.y; vec3 a=textureLod(tC,uv,0.).rgb; S+=a*w; W+=w; }
  o=vec4(S/W,1.); }`;

export const DOWN_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC; uniform vec2 uPx; uniform float uFirst,uBl; vec3 S(vec2 d){ vec3 c=textureLod(tC,vUv+d*uPx,0.).rgb; if(uFirst<.5) return c; float b=max(c.r,max(c.g,c.b)),k=clamp(b-.35-uBl,0.,1.1); return c*max(k*k*.4545,b-.9-uBl)/max(b,1e-4)/(1.+b*.06); } // 柔和門檻：只有真正的光源會暈開，牆面與櫥窗反光不會糊成一片

void main(){ vec3 a=S(vec2(-2,2)),b=S(vec2(0,2)),c=S(vec2(2,2)),d=S(vec2(-2,0)),e=S(vec2(0)),f=S(vec2(2,0)),g=S(vec2(-2,-2)),h=S(vec2(0,-2)),i=S(vec2(2,-2)),j=S(vec2(-1,1)),k=S(vec2(1,1)),l=S(vec2(-1,-1)),m=S(vec2(1,-1)); o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.); }`;
export const UP_FRAG = /* glsl */ `precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC,tB; uniform vec2 uPx; uniform float uMix; vec3 S(vec2 d){ return textureLod(tC,vUv+d*uPx,0.).rgb; } void main(){ vec3 c=S(vec2(0))*4.+(S(vec2(-1,0))+S(vec2(1,0))+S(vec2(0,1))+S(vec2(0,-1)))*2.+S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)); o=vec4(mix(textureLod(tB,vUv,0.).rgb,c/16.,uMix),1.); }`;

export const FINAL_FRAG = /* glsl */ `precision highp float; precision highp int; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tC,tB; uniform vec2 uOut,uGSize; uniform float uTime,uExp,uHit,uSplit,uGr,uPeak; uniform vec2 uHurt; uniform int uView;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// ---- 鏡頭與擋風玻璃上的雨滴：只位移取樣座標，不加模糊 ----
uniform vec4 uLens,uLens2; uniform mat3 uRg; uniform mat4 uInvVPn; uniform vec3 uCam; uniform sampler2D gDepth; uniform float uNear,uFar,uGl;
// 一格一滴：回傳 xy=折射方向，z=遮罩。st.y 拉長成水痕
vec3 drop(vec2 p,float cell,float dens,float grow,float sq,float sd){ vec2 g=p/cell,id=floor(g),f=fract(g)-.5; float a=h(id+sd),b=h(id*1.7+sd+9.),c=h(id*2.3+sd+21.); if(a>dens) return vec3(0.); f-=(vec2(b,c)-.5)*.5; f.y*=sq; float r=(.09+.2*b*b)*grow,l=length(f)/max(r,1e-3); return l>1.?vec3(0.):vec3(f/max(r,1e-3)*l,smoothstep(1.,.72,l)); }
vec4 lens(vec2 uv){ // xy 位移、z 遮罩、w 雨刷
  float A=uLens.x; vec2 q=(uv-.5)*vec2(uOut.x/uOut.y,1.);
  if(uLens.y<.5){ // 一般視角：畫面中央保持乾淨，速度越快越往外流
    float len=length(q),sp=uLens2.y,keep=smoothstep(.2,.5,len); vec3 s=vec3(0.);
    float T=uTime*.22; for(int i=0;i<2;i++){ float k=T+float(i)*.5,e=fract(k); vec2 pp=q+vec2(0.,e*e*.035*(1.-sp)); vec3 d=drop(pp,.075,.2,smoothstep(0.,.12,e)*(1.-smoothstep(.72,1.,e))*(1.-.45*sp),1.,floor(k)*7.3+float(i)*31.); if(d.z>s.z) s=d; }
    if(sp>.15){ vec2 o=vec2(atan(q.y,q.x)*1.1,log(len+.02)-uLens.z*.9); vec3 d=drop(o*vec2(1.,.45),.085,.24*sp,1.,.55,5.); vec2 rr=q/max(len,1e-3); d.xy=rr*d.y+vec2(-rr.y,rr.x)*d.x; if(d.z>s.z) s=d; }
    return vec4(-s.xy*.045,s.z*keep*A,0.); }
  float z=texture(gDepth,uv).r,lin=2.*uNear*uFar/(uFar+uNear-(z*2.-1.)*(uFar-uNear)); if(lin<1.12) return vec4(0.); // 儀表台、A 柱不沾水
  vec4 w=uInvVPn*vec4(uv*2.-1.,.5,1.); vec3 d=uRg*normalize(w.xyz/w.w-uCam); float den=d.y*.808+d.z*.589; if(den<.05||d.z<0.) return vec4(0.);
  float t=.3026/den; vec2 g=vec2(uLens2.x+d.x*t,(d.y*t+.34)*.589-(d.z*t-.98)*.808); if(abs(g.x)>1.05||g.y<-.05||g.y>1.) return vec4(0.); // 玻璃平面座標（公尺），轉頭時雨滴留在玻璃上
  float age=9.,arm=0.; float px=.0016; for(int i=0;i<2;i++){ vec2 e=g-vec2(i==0?-.62:.06,-.03); float r=length(e),an=atan(e.y,e.x),ph=fract(uLens.w),am=.08+1.62*(.5-.5*cos(ph*6.2832)); // 雨刷由右往左再回來
    if(r<.68){ float s=(an-.08)/1.62; if(s>0.&&s<1.&&r>.1){ float u=acos(1.-2.*s)/6.2832; age=min(age,min(fract(ph-u),fract(ph-1.+u))*1.25); } vec2 ax=vec2(cos(am),sin(am)); float along=dot(e,ax),off=abs(dot(e,vec2(-ax.y,ax.x))); arm=max(arm,smoothstep(.0085+px,.0085-px,off)*step(.0,along)*step(along,.67)); } }
  float wet=uLens2.z,gr=clamp(age*1.1,0.,1.); vec3 s=vec3(0.); float fl=uLens.z; for(int i=0;i<2;i++){ float cs=i==0?.03:.052; vec3 k=drop(g+float(i)*3.7,cs,(i==0?.55:.3)*min(1.,.25+age*.7)+wet*.4,gr,1.,floor(uTime*.35+float(i)*.5)*3.1+float(i)*17.); if(k.z>s.z) s=k; }
  { vec3 k=drop(vec2(g.x+.004*sin(g.y*40.),g.y-fl)*vec2(1.,.34),.04,.2+.25*uLens2.y+wet*.4,gr,1.,3.); if(k.z>s.z) s=k; } // 被風往上推（停車時往下流）的水痕
  return vec4(-s.xy*.05+vec2(sin(g.x*30.+uTime*9.),cos(g.y*26.-uTime*11.))*.012*wet,s.z*A,arm*min(1.,A*4.+step(.03,fract(uLens.w)))); }
vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
// ---- 全像電梯（lifts.js）：往上或往下衝。x 強度、y 畫面捲動量、z 正往上負往下，1 只做淡出 ----
uniform vec3 uWarp;
float wpY(float y){ return 1.-abs(1.-mod(y,2.)); } // 超出畫面就鏡射，不會露邊
vec3 wpImg(vec2 u){ float w=uWarp.x,L=.42*w*w; vec3 s=vec3(0.); float j=h(gl_FragCoord.xy+fract(uTime)*91.); for(int i=0;i<14;i++){ float k=(float(i)+j)/14.-.5; s+=min(texture(tC,vec2(u.x,wpY(u.y+uWarp.y+k*L))).rgb,vec3(24.)); } return s/14.; }
vec3 wpCol(vec3 c){ float w=uWarp.x,dir=uWarp.z<0.?-1.:1.,ax=abs(vUv.x-.5)*2.; c*=1.-w*.55*smoothstep(.25,1.,ax); c=mix(c,vec3(.004,.016,.024)+c*.10,smoothstep(.45,1.,w)); // 邊緣先暗，最快的時候整個沉下來
  float a=uOut.x/uOut.y; vec3 g=vec3(0.); for(int i=0;i<3;i++){ float fi=float(i),n=(26.+fi*22.)*a,x=vUv.x*n+fi*3.7,id=floor(x),r=h(vec2(id,fi*9.+4.)),r1=h(vec2(id*1.7,fi+31.)); if(r>.34) continue; float len=.25+.5*r1,y=fract(vUv.y*(.55+.25*fi)+dir*uTime*(1.7+1.5*r1)+r*17.),t=dir>0.?y:1.-y; // 光線往下飛掠（往上衝時）
    float tail=smoothstep(len,0.,t)*smoothstep(0.,.012,t),wd=exp(-pow((fract(x)-.5)*(5.+3.*fi),2.)); g+=mix(vec3(.10,.72,.95),r1>.86?vec3(1.,.82,.12):vec3(.75,.97,1.),tail*tail)*tail*wd*(.35+.65*smoothstep(0.,.7,ax))*(1.-.22*fi); }
  float base=dir>0.?vUv.y:1.-vUv.y; return c+g*w*w*.95+vec3(.02,.20,.27)*w*exp(-base*4.5)*.8; }
void main(){ vec2 d=vUv-.5; float r2=dot(d,d); vec2 ca=d*r2*(.0012+.05*uHit),uv=vUv; bool wp=uWarp.x>.001&&uWarp.z<.5; vec4 Ln=vec4(0.); if(uView==0&&uLens.x>0.&&!wp){ Ln=lens(vUv); uv+=Ln.xy*step(.01,Ln.z); } float gl=max(uHurt.x,uGl); // 中彈：畫面水平撕裂加色散
  if(gl>.01&&!wp){ float t=floor(uTime*22.),b=floor(uv.y*26.+h(vec2(t,2.))*3.); uv.x+=(h(vec2(b,t))-.5)*.085*gl*step(.74,h(vec2(b*1.7,t+3.))); ca+=vec2(.0075*gl,0.)+d*.012*gl; }
  vec3 c=wp?wpImg(uv):vec3(texture(tC,uv-ca).r,texture(tC,uv).g,texture(tC,uv+ca).b);
  float gm=1., pk=max(uPeak,1.), pg=pow(pk,1./2.2); // HDR：原始亮度越高的燈與招牌拉得越亮。先降下來再套電影色調、最後乘回去，燈的顏色才不會洗成白的（和介紹影片同一條曲線）。除掉峰值存進 8 位元畫布，HDR 那邊再乘回來
  if(uView==0){ vec2 e=1./uOut; if(wp) {} else if(Ln.z<.01){ vec3 N1=texture(tC,vUv+vec2(e.x,0.)).rgb,N2=texture(tC,vUv-vec2(e.x,0.)).rgb,N3=texture(tC,vUv+vec2(0.,e.y)).rgb,N4=texture(tC,vUv-vec2(0.,e.y)).rgb; // 對比自適應銳化，結果夾在鄰域範圍內避免白邊
    vec3 lo=min(c,min(min(N1,N2),min(N3,N4))),hi=max(c,max(max(N1,N2),max(N3,N4))); c=clamp(c+(c-(N1+N2+N3+N4)*.25)*.85,lo*.8,hi*1.12); } else c=mix(texture(tC,vUv).rgb,c*1.12+.004,Ln.z); c*=1.-.93*Ln.w;
    vec3 b=texture(tB,vUv).rgb*(1.-uWarp.x); c+=b*.24+b*b/(b+1.)*.2; c*=uExp*(1.-r2*.7); if(pk>1.001){ float y=max(c.r,max(c.g,c.b)),g=pow(1.+y*y/.3025,.31)-1.; gm=1.+g/(1.+g/(pk-1.)); } c=aces(c/gm); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.2); // 霓虹光暈
    if(uGr>0.) c=mix(c,vec3(l),uGr*(.16+.3*smoothstep(.12,.55,l))); // 白天亮處稍微褪色：日曬與粉塵感，牆面不會像玩具
    c*=mix(mix(vec3(.80,1.01,1.13),vec3(.94,1.,1.06),uGr),mix(vec3(1.05,1.,.95),vec3(1.05,1.,.90),uGr),smoothstep(.0,.42,l)); c=max(c-.0014,0.); c=sqrt(c); c=mix(c,c*c*(3.-2.*c),.3-.2*uGr); c*=c; } // 暗部偏青、亮部偏暖，黑的更黑
  else if(uView==4||uView==3) c=c; else c=aces(c*uExp);
  { float ed=smoothstep(.08,.52,r2),k=ed*clamp(uHurt.x*.8+uHurt.y*(.5+.12*sin(uTime*5.5)),0.,.9); c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.5,.12,.17)+vec3(.09,0.,.008),k); c*=1.-.22*gl*step(.5,fract(gl_FragCoord.y*.25)); }
  if(wp) c=wpCol(c); else c*=1.-uWarp.x*uWarp.z;
  c=pow(max(c*gm/pk,0.),vec3(1./2.2)); float gr=mix(.006,.022,smoothstep(.05,.45,max(c.r,max(c.g,c.b))*pg)); /* 底片顆粒：暗部少一點，不然黑色的地方像雜訊；不能低於一階，否則夜空和霧會有色帶 */ c+=(h(gl_FragCoord.xy+fract(uTime)*311.)-.5)*max(gr/pg,.0043); o=vec4(c,1.); }`;

/** 手機用半精度版本：只用在輸入本來就是半精度貼圖、沒有世界座標的濾鏡；貼圖座標仍為全精度 */
export const half = (f) => f.replace('precision highp float;', 'precision mediump float;').replace('in vec2 vUv;', 'in highp vec2 vUv;').replace('uniform vec2 uPx;', 'uniform highp vec2 uPx;');
