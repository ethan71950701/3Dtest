// 共用 GLSL：雜訊、材質（光柵化與光追命中點共用同一份）、天空、光線走訪。
import { P, N, EXT, WATER_Z, WATER_Y } from '../city.js';
import { CELL } from '../lighting.js';
import { HOLES } from '../ways.js';
const f1 = (v) => v.toFixed(1);
export const DEFS = `
#define PITCH ${f1(P)}
#define ROADS ${f1(N)}
#define EXT ${f1(EXT)}
#define VSIZE ${f1(EXT * 2)}
#define CELLS ${CELL}
#define WATER_Z ${f1(WATER_Z)}
#define WATER_Y ${f1(WATER_Y)}
`;
export const DENT = /* glsl */ `// ---------- 車損 ----------
// 實例的第 8 格：x 煞車、y 旗標（0 玩家、1–11 已脫落零件、12–14 鬆脫的前保桿／引擎蓋／後保桿、15–18 燒焦、19–20 玻璃）、zw 八個方位的凹陷量（各 5 位元）
const float P32[4]=float[4](1.,32.,1024.,32768.); const vec2 ZC[8]=vec2[8](vec2(0,1),vec2(1,1),vec2(1,0),vec2(1,-1),vec2(0,-1),vec2(-1,-1),vec2(-1,0),vec2(-1,1));
const vec2 CHS[16]=vec2[16](vec2(.97,2.35),vec2(.92,2.22),vec2(1.05,2.9),vec2(1.5,3.4),vec2(1.45,9.6),vec2(.92,2.22),vec2(1.2,3.57),vec2(.98,2.45),vec2(.97,2.49),vec2(1.,2.4),vec2(.87,2.06),vec2(1.02,2.45),vec2(1.),vec2(.93,2.24),vec2(1.27,5.25),vec2(.8,.7));
float zone(vec4 e,int i){ return mod(floor((i<4?e.z:e.w)/P32[i&3]),32.)/31.; }
/** 回傳位移 xyz 與該點的受損程度 w；越靠近撞擊面推得越多，再加上皺褶 */
vec4 dent(vec3 p,int ty,vec4 e){ if(e.z+e.w<.5) return vec4(0.); vec2 hs=CHS[ty],u=p.xz/hs; vec3 D=vec3(0.); float W=0.;
  for(int i=0;i<8;i++){ float q=zone(e,i); if(q<=0.) continue; vec2 c=ZC[i]; bool co=c.x*c.y!=0.; vec2 K=c.x==0.?vec2(.85,3.):(c.y==0.?vec2(1.5,1.25):vec2(1.2,2.5)); float w=q*smoothstep(1.,0.,length((u-c)*K)); D.xz-=c*vec2(.22,.42)*w*(co?.75:1.); W=max(W,w); }
  D+=W*vec3(.04,.055,.05)*vec3(sin(p.y*13.+p.z*9.),sin(p.x*7.+p.z*11.+1.),sin(p.x*10.+p.y*8.)); D.y=max(D.y,.06-p.y); return vec4(D,W); }`;

export const COMMON = DEFS + /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define PI 3.14159265
uniform float uTime, uWet, uRain, uWall; // uWall：外牆立體細節（低畫質為 0）
uniform vec3 uFogCol;
uniform sampler2D tAtlas; uniform sampler3D tVol;
uniform vec4 uTiles[44];

float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+7.1)*.25+vn(p*4.1+3.7)*.125+vn(p*8.3+1.3)*.0625+.03; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float aa(float e,float x,float w){ return clamp((x-e)/max(w,1e-4)+.5,0.,1.); }
float band(float x,float a,float b,float w){ return aa(a,x,w)*(1.-aa(b,x,w)); }
vec2 octE(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); }
vec3 octD(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }

// 城市輻照體積（預先由所有霓虹燈計算）：霧、二次反彈、反射中的物體都吃它
vec4 volT(vec3 p){ return textureLod(tVol,vec3(p.x/VSIZE+.5, sqrt(clamp(p.y,0.,239.)/240.), p.z/VSIZE+.5),0.); }
// ---------- 日光 ----------
// uSun：太陽方向，w=0 表示沒有太陽（夜晚、下雨）；uLit：路燈打出的光、窗戶、招牌的亮度倍率，w 是白天的比例，夜晚為 (1,1,1,0)
// tSun：太陽陰影高度圖。R 這個位置多高以下曬不到太陽、G 建築本身的高度、B 只算實心落地的量體（用來確定一定曬不到）
uniform vec4 uSun,uLit; uniform vec3 uSunC,uAmb,uSkyZ,uSkyH,uSkyC; uniform sampler2D tSun;
float sunVis(vec3 p){ if(uSun.w<.5||p.y<-.5) return 0.; vec2 h=textureLod(tSun,p.xz/VSIZE+.5,0.).rg; return p.y<h.y-1.?0.:smoothstep(-1.3,1.3,p.y-h.x); }
// 看得到多少天空；室內與地底幾乎沒有
float skyVis(vec3 p,float a){ return p.y<-1.2?0.:a*(p.y<textureLod(tSun,p.xz/VSIZE+.5,0.).g-1.?.04:1.); }
vec3 volN(vec3 p){ if(p.y<-1.2) return vec3(.2,.165,.15); return volT(p).rgb*uLit.x; } // 只有人造光
vec3 volAt(vec3 p){ if(p.y<-1.2) return vec3(.2,.165,.15); vec4 v=volT(p); vec3 c=v.rgb*uLit.x; if(uLit.w>0.) c+=uAmb*skyVis(p,v.a); return c; }
vec3 dayIn(vec3 p){ return uLit.w>0.?uAmb*skyVis(p,volT(p).a):vec3(0.); } // 只有天空光
vec3 fogC(vec3 p){ return uLit.w>0.?mix(vec3(.072,.036,.062),uFogCol,smoothstep(0.,.25,skyVis(p,volT(p).a))):uFogCol; }
vec3 sunDisc(vec3 d){ return uSunC*(uSun.w*2.5*smoothstep(.99955,.9998,dot(d,uSun.xyz))); }

struct Surf{ vec3 alb; float rough; float metal; vec3 emi; vec3 n; };

vec3 tileTex(int id, vec2 f, float lod){ vec4 r=uTiles[id]; vec3 c=textureLod(tAtlas, vec2(mix(r.x,r.z,f.x),mix(r.w,r.y,f.y)), min(lod,4.)).rgb; return pow(c,vec3(2.2)); }

vec3 tint(float h){ // 室內燈色：多為暖黃與冷白，少數霓虹
  if(h<.42) return vec3(1.,.62,.28); if(h<.70) return vec3(.62,.82,1.); if(h<.76) return vec3(1.,.24,.38);
  if(h<.88) return vec3(.08,.85,.95); if(h<.94) return vec3(.55,.2,1.); return vec3(1.,.4,.08); }

// 室內映射：把窗戶當成盒狀房間的開口，射線打到哪面牆就畫哪面牆
vec3 room(vec2 f, vec2 cs, vec3 d, float h, vec3 tn, float dep){
  d.z=max(d.z,.05); d.xy+=vec2(1e-4);
  vec3 b=vec3(d.x>0.?cs.x:0., d.y>0.?cs.y:0., dep), tm=(b-vec3(f,0.))/d; float t=min(tm.x,min(tm.y,tm.z)); vec3 q=vec3(f,0.)+d*t; vec3 c;
  if(t==tm.y){ if(d.y>0.){ vec2 k=abs(vec2(q.x/cs.x-.5, fract(q.z/2.)-.5)); c=tn*(k.x<.3&&k.y<.12?5.:.35);} else c=tn*vec3(.16,.13,.11); }
  else if(t==tm.z){ float s=h21(floor(vec2(q.x*1.6,h*91.))); float fh=.5+s*1.3; c=tn*(q.y<fh?.12:.5); if(h>.55&&abs(q.x/cs.x-.5)<.24&&abs(q.y-1.7)<.42) c=mix(vec3(.1,.7,1.),vec3(1.,.2,.5),fract(h*17.+floor(uTime*.7+h*9.)*.37))*1.6; }
  else { float s=h21(floor(vec2(q.z*1.3,h*37.))); c=tn*(q.y<.4+s*1.6?.14:.42); }
  vec3 lp=q-vec3(cs.x*.5,cs.y,dep*.45); return c*2.1/(1.+.55*dot(lp,lp)); // 離吸頂燈越遠越暗，房間才有深度
}

// 店內：八種離線算好的場景。後牆、側牆、地板、天花板加一層前景，視差正確；反射裡只用上中下三段平均色
const vec3 SHB[24]=vec3[24](vec3(0.032,0.012,0.005),vec3(0.570,0.230,0.085),vec3(0.199,0.064,0.025),vec3(0.047,0.054,0.051),vec3(0.269,0.331,0.338),vec3(0.456,0.502,0.511),vec3(0.221,0.087,0.199),vec3(0.550,0.243,0.321),vec3(0.337,0.147,0.222),vec3(0.125,0.101,0.124),vec3(0.269,0.221,0.277),vec3(0.474,0.396,0.696),vec3(0.104,0.095,0.091),vec3(0.280,0.232,0.214),vec3(0.571,0.348,0.433),vec3(0.076,0.082,0.083),vec3(0.258,0.304,0.255),vec3(0.256,0.285,0.274),vec3(0.140,0.167,0.171),vec3(0.209,0.254,0.254),vec3(0.638,0.404,0.434),vec3(0.155,0.145,0.122),vec3(0.223,0.254,0.202),vec3(0.433,0.502,0.450));
vec3 shopFar(int k,float y){ y/=3.7; return mix(SHB[k*3],mix(SHB[k*3+1],SHB[k*3+2],smoothstep(.45,.85,y)),smoothstep(.1,.5,y)); }
#ifdef MATS
vec3 shT(float k,vec4 r,vec2 uv,float l){ vec2 e=min(vec2(exp2(l)*.0006)/r.zw,.4); uv=clamp(vec2(uv.x,1.-uv.y),e,1.-e); return textureLod(tShop,vec3(r.xy+uv*r.zw,k),l).rgb; }
vec3 shL(vec3 t){ t*=t; return t/max(1.-t,.05); }
vec3 shop(vec2 f,vec2 cs,vec3 d,float h,float fw){
  int id=int(h*7.999); float k=float(id); if(uShop<.5) return shopFar(id,f.y); if(f.y>3.34) return SHB[id*3]*.12;
  if(fract(h*31.7)>.5){ f.x=cs.x-f.x; d.x=-d.x; } d.z=max(d.z,.05); d.xy+=vec2(1e-4);
  vec3 b=vec3(d.x>0.?cs.x:0.,d.y>0.?3.35:0.,3.75), tm=(b-vec3(f,0.))/d; float t=min(tm.x,min(tm.y,tm.z)), sc=max(cs.x,4.4), l0=log2(max(fw/.0102,1e-3)); vec3 q=vec3(f,0.)+d*t, c;
  #define SX(X_) (.5+((X_)-cs.x*.5)/sc)
  if(t==tm.z) c=shL(shT(k,vec4(0.,0.,.5,.375),vec2(SX(q.x),q.y/3.9),max(l0-log2(d.z),0.)));
  else if(t==tm.x) c=shL(shT(k,vec4(.5,.375,.5,.375),vec2(q.z/4.,q.y/3.9),max(l0-log2(max(abs(d.x),.1)),0.)));
  else { float l=max(l0-log2(max(abs(d.y),.1)),0.); c=d.y<0.?shL(shT(k,vec4(0.,.75,.5,.25),vec2(SX(q.x),q.z/4.),l)):shL(shT(k,vec4(.5,.75,.5,.25),vec2(SX(q.x),1.-q.z/4.),l)); }
  float tz=(id==2?1.85:id==3?1.3:id==6?1.7:1.55)/d.z; if(tz<t){ vec2 p=f+d.xy*tz, uv=vec2(SX(p.x),p.y/3.9); float l=max(l0-log2(d.z),0.); c=c*(1.-shT(k,vec4(0.,.375,.5,.375),uv,l).g)+shL(shT(k,vec4(.5,0.,.5,.375),uv,l)); }
  return c; }
#endif

// 內凹的開口（解析求交，不用逐步推進）：f 落在 a..b 內就沿視線走到深度 dep；先碰到側邊則回傳側邊法線 sd。回傳走到的深度比例，-1 = 不在開口內
float inset(inout vec2 f,vec2 a,vec2 b,vec3 d,float dep,out vec2 sd){ sd=vec2(0.); if(f.x<a.x||f.y<a.y||f.x>b.x||f.y>b.y) return -1.; vec2 e=d.xy+vec2(equal(d.xy,vec2(0.)))*1e-5, tm=(mix(a,b,step(0.,e))-f)/e; float t=dep/d.z, m=min(tm.x,tm.y); if(t<=m){ f+=d.xy*t; return 1.; } f+=d.xy*m; sd=tm.x<tm.y?vec2(-sign(e.x),0.):vec2(0.,-sign(e.y)); return m/t; }
// 故障燈：只有極少數，平常恆亮，每隔幾秒才短暫抖動一下
float fault(float seed,float lim){ if(seed<lim) return 1.; float k=floor(uTime/7.+seed*50.), t=fract(uTime/7.+seed*50.)*7.; if(t>.45||h11(k+seed*31.)<.5) return 1.; return .45+.55*step(.45,h11(floor(uTime*9.)+seed*99.)); }
// 立面主函式。pl/nl/vl 皆為圖元局部座標；fw = 像素在世界中的大小（公尺），用來做解析抗鋸齒
Surf surfPrim0(int mat, vec3 pl, vec3 nl, vec3 h, float seed, float prm, vec3 col, float em, vec3 wp, vec3 vl, float fw, bool det, bool cyl){
  Surf s; s.alb=col; s.rough=.6; s.metal=0.; s.emi=vec3(0.); s.n=nl;
  bool top=abs(nl.y)>.5;
  if(mat==7&&prm<1.5){ s.alb=vec3(.02); s.emi=col*em*fault(seed,.985); return s; }
  if(mat==10){ s.alb=vec3(.02); s.emi=col*em*(prm>.5?smoothstep(.2,1.,sin(uTime*2.4+seed*6.28)*.5+.5):1.); return s; }
  vec3 T=vec3(nl.z,0.,-nl.x); float L=cyl?2.*PI*h.x:2.*(abs(nl.x)>.5?h.z:h.x); float H=2.*h.y;
  float u=cyl?(atan(pl.x,pl.z)+PI)*h.x:dot(pl,T)+L*.5; float v=pl.y+h.y;
  if(mat==16&&nl.y>.5){ // 高架與隧道路面：標線跟著路線走；地底是乾的
    float x=pl.x, S=prm+pl.z, ax=abs(x), nz=det?fbm(wp.xz*.4):.5, n2=det?fbm(wp.xz*3.1):.5, wet=wp.y<-1.?0.:uWet, e=h.x-.4, aa=fw+.01; s.alb=vec3(.036,.036,.04)*(.7+.6*n2)*(.82+.36*nz); s.alb*=1.-.22*smoothstep(1.1,.2,abs(ax-3.)); // 車輪磨痕
    vec2 mn=vec2(0.); float mh=0.;
#ifdef MATS
    if(fw<.3){ float kf=smoothstep(.3,.1,fw); vec4 m1=mtex(1.,wp.xz,mGx,mGy,11.); float c=m1.w*smoothstep(.4,.6,nz)*kf; s.alb*=1.+(m1.z-.5)*.8*kf; s.alb=mix(s.alb,vec3(.009),c*.85); mn+=m1.xy*c; if(fw<.06){ float k2=smoothstep(.06,.015,fw); vec4 m0=mtex(0.,wp.xz,mGx,mGy,1.7); s.alb*=1.+(m0.z-.45)*1.7*k2; mn+=m0.xy*k2; mh=(m0.w-.35)*k2; } }
#endif
    float ln=band(ax,.1,.24,aa)*.9+band(ax,min(e,6.)-.62,min(e,6.)-.46,aa); if(e>7.) ln+=step(6.,ax)*band(abs(fract(S/2.9)-.5)*2.9,-1.,.06,aa)*step(ax,e-1.)*step(e-6.5,6.); ln*=.55+.45*smoothstep(.25,.6,n2); if(prm<0.) ln=0.; s.alb=mix(s.alb,ax<.5?vec3(.42,.27,.03):vec3(.4),clamp(ln,0.,1.));
    float j=abs(fract(S/27.)-.5)*27.; if(wp.y>1.) s.alb*=1.-.7*band(j,-1.,.09,aa); float pd=smoothstep(.5,.68,nz-mh*.06)*wet; float film=uRain*step(.001,wet); s.n=normalize(nl+vec3(mn.x,0.,mn.y)*.55*(1.-pd)*(1.-.65*film)); s.rough=mix(mix(wet>.0?mix(.62,.3,wet):.68,.085+.05*n2,film),.05,pd); s.alb*=1.-.45*max(pd,film*.8); return s; }
  if(mat==16){ float n2=det?fbm(vec2(u*.5,v*2.)):.5; s.alb=vec3(.075,.075,.08)*(.6+.7*n2); s.rough=.75; return s; }
  if(mat==0&&prm<-1.5){ // 室內：木板、磁磚、粉刷牆，永遠是乾的
    vec2 q=top?wp.xz:vec2(u,v); float n=det?fbm(q*1.7):.5; s.alb=col*(.8+.4*n);
    if(prm>-2.5){ vec2 g=q.yx/vec2(.14,1.6); float r=floor(g.x); g.y+=h11(r)*.9; vec2 f=fract(g); float w=h21(vec2(r,floor(g.y))); s.alb*=(.65+.6*w)*(1.-.6*(1.-band(f.x,.03,.97,fw/.14))); s.rough=.34+.2*w; }
    else if(prm>-3.5){ vec2 g=q/.42, f=fract(g); float e=1.-band(f.x,.02,.98,fw/.42)*band(f.y,.02,.98,fw/.42); s.alb*=(.86+.28*h21(floor(g)))*(1.-.5*e); s.rough=mix(.14+.1*n,.6,e); }
    else s.rough=.7; return s; }
  if(top&&mat!=9&&prm>-4.5){ // 屋頂：積水的防水層
    float nz=det?fbm(wp.xz*.35):.5; s.alb=mix(vec3(.045),col*.4,.4)*(.6+.8*nz); s.rough=mix(mix(.55,.13,uRain),.09,uWet*smoothstep(.45,.6,nz)); if(nl.y<0.) s.rough=.8; if(mat==6||mat==14) s.alb=vec3(.03); return s; }
  if(mat==7){ // 販賣機正面：上方燈箱、五排背光飲料、價格燈、取物口，玻璃有反光
    s.alb=vec3(.02); s.rough=.08; vec2 f=vec2(u/L,v/H); float k=smoothstep(.05,.015,fw), hd=step(.86,f.y), win=band(f.x,.05,.95,fw/L)*band(f.y,.14,.83,fw/H);
    vec2 g=vec2((f.x-.05)/.9*6.,(f.y-.14)/.69*5.), id=floor(g), e=fract(g); float r=h21(id+seed*37.), can=smoothstep(.36,.30,abs(e.x-.5))*step(.2,e.y)*step(e.y,.62+.24*step(.5,h21(vec2(id.y,seed*9.)))); vec3 pc=mix(vec3(.75),clamp(abs(fract(r*7.3+vec3(0.,.67,.33))*6.-3.)-1.,0.,1.),.7)*(.35+.5*r);
    vec3 bk=vec3(.8,.9,1.)*(.35+.4*e.y); vec3 sh=mix(bk,pc*(1.-.9*abs(e.x-.5)),can); sh=mix(sh,vec3(.02),step(e.y,.13)); sh+=step(e.y,.1)*step(.02,e.y)*step(abs(e.x-.5),.13)*mix(vec3(.1,1.,.3),vec3(1.,.08,.05),step(.85,r))*1.2; sh=mix(vec3(.4,.43,.46),sh,k);
    s.emi=(win*sh*.75+hd*col*(.55+.45*step(.35,h21(vec2(floor(f.x*13.),floor(f.y*34.)+seed*5.))*k)))*em*.55; return s; }
  if(mat==6){ bool xf=h.x<h.z; if((abs(nl.x)>.5)!=xf||top){ s.alb=vec3(.02); s.rough=.4; return s; }
    vec2 f=vec2(u/L,v/H); int id=int(prm+.5); float tr=0.;
    if(id>=100){ float q=uTime/9.+seed*8.; id=(id-100+int(floor(q)))%8; tr=smoothstep(.965,1.,fract(q)); float gl=h11(floor(f.y*24.)+floor(uTime*20.)); f.x=fract(f.x+tr*(gl-.5)*.6); }
    float lod=log2(max(fw/L*float(id<12?(id<8?512:1024):(id<28?128:512)),1.));
    vec3 c=tileTex(id,f,lod); if(id<12){ float px=smoothstep(.12,.02,fw); vec2 g=abs(fract(vec2(u,v)*9.)-.5); c*=mix(1.,1.35*smoothstep(.5,.3,max(g.x,g.y)),px); c*=.93+.07*sin(v*3.-uTime*5.); }
    float fl=fault(seed,.98);
    s.alb=vec3(.015); s.rough=.18; s.emi=c*em*fl*(1.-tr*.5); return s; }
  if(mat==12){ s.alb=vec3(.015); s.rough=.3; bool alongZ=abs(nl.z)>.5; float ph=mod(uTime+(alongZ?0.:10.),20.); int on=ph<8.?0:(ph<10.?1:2); vec2 q=vec2(u-L*.5,fract(v/H*3.)*H/3.-H/6.); int c=int(v/H*3.);
    float k=1.-aa(.155,length(q),fw); vec3 cc=c==0?vec3(.05,1.,.45):(c==1?vec3(1.,.55,.05):vec3(1.,.04,.08)); s.emi=cc*k*(c==on?em:.15); return s; }
  if(mat==8||mat==14){ s.rough=.42; s.metal=.5; if(mat==14&&det&&fw<.05){ float g=band(fract(u*5.),.1,.35,fw*5.); s.alb*=1.-.6*g; } return s; }
  if(mat==11){ s.rough=.75; s.alb*=.7+.5*band(fract(u*1.4),.0,.5,fw*1.4); return s; }

  vec2 nt=vec2(0.); float gr=det&&fw<.6?fbm(vec2(u*.9+seed*40.,v*.16)):.5; float faceSd=cyl?seed*61.:seed*61.+floor(nl.x*3.+nl.z*7.+.5);
  vec3 vt=vec3(dot(vl,T),vl.y,max(-dot(vl,nl),.02)); float rl=det&&!cyl?uWall*smoothstep(.14,.07,fw):0., rv=0., ao=1.; vec2 sd=vec2(0.); // rl 凹凸強度、rv 是否打到窗洞側面

  if(mat==0){ vec2 g=vec2(u,v)/vec2(3.2,2.4); vec2 f=(fract(g)-.5)*vec2(3.2,2.4); float e=max(aa(1.57,abs(f.x),fw),aa(1.17,abs(f.y),fw)); s.alb=col*(.55+.9*gr)*(1.-.6*e); s.rough=.62; if(det&&fw<.2){ vec2 th=abs(f)-vec2(1.,.75); s.alb*=1.-.6*(1.-aa(.035,length(th),fw))*smoothstep(.1,.02,fw); s.alb*=1.-.55*smoothstep(.3,.55,vn(vec2(u*4.+seed*70.,v*.22))*vn(vec2(u*.8,seed*31.))*1.4); } }
  else if(mat==1||mat==13){ // 住宅／巨型大樓
    bool mg=mat==13; vec2 cw=mg?vec2(2.9,3.2):vec2(2.8+seed*1.1,3.2); vec2 cnt=max(floor(vec2(L,H)/cw),1.), cs=vec2(L,H)/cnt, g=vec2(u,v)/cs, id=floor(g), f=(g-id)*cs;
    // 樓板線凸出 A、窗洞再內凹 B：先走到牆面，再決定是哪一格
    float A=.32*rl, slab=0.; if(rl>0.){ if(f.y<.17){ slab=1.; } else { float tw=A/vt.z, te=((vt.y>0.?cs.y:.17)-f.y)/(abs(vt.y)<1e-5?1e-5:vt.y), t=min(tw,te); if(te<tw){ sd=vec2(0.,-sign(vt.y)); slab=1.; ao*=vt.y>0.?.35:1.; } u=clamp(u+vt.x*t,.01,L-.01); f.y+=vt.y*t; id.x=floor(u/cs.x); f.x=u-id.x*cs.x; } }
    float hh=h21(id+floor(faceSd*17.)), h2=h11(hh*91.7+seed); vec3 wall=col;
    if(mg){ vec2 mid=floor(id/vec2(4.,3.)); float mh=h21(mid+faceSd); if(mh>.8) wall=mix(col,mh>.93?vec3(.02,.13,.15):vec3(.26,.075,.015),.8); vec2 mf=(id-mid*vec2(4.,3.))*cs+f; vec2 ms=cs*vec2(4.,3.);
      float edge=max(max(1.-aa(.45,mf.x,fw),aa(ms.x-.45,mf.x,fw)),max(1.-aa(.4,mf.y,fw),0.)); wall=mix(wall,vec3(.05,.05,.055),edge*.8); float st=band(mf.y,ms.y-.24,ms.y-.12,fw)*step(.45,h11(mid.y*3.1+seed*9.)); s.emi+=st*vec3(1.,.55,.22)*3.; }
    // 窗型：同一直排相同——小氣窗、落地窗、偏一側的窄窗、一般窗
    float hc=mg?h21(floor(id/vec2(4.,3.))+seed*9.):h11(id.x*1.73+seed*23.+faceSd); vec2 wa=vec2(.38,.85), wb=vec2(cs.x-.38,2.62); bool std=true; if(hc<.11){ wa=vec2(cs.x*.5-.46,1.45); wb=vec2(cs.x*.5+.46,2.4); std=false; } else if(hc<.3){ wa=vec2(.26,.3); wb=vec2(cs.x-.26,2.74); std=false; } else if(hc<.42) wb.x=cs.x*.62;
    float acv=0.; vec2 aq=vec2(0.); if(rl>0.&&slab<.5){ if(std&&h11(hh*13.7+seed)>.55){ // 冷氣室外機是真的凸出來的盒子
        vec2 c0=vec2(cs.x*.5-.1,.45), p0=f-vt.xy*(A/vt.z)-c0, hb=vec2(.46,.27), dd=vt.xy+vec2(equal(vt.xy,vec2(0.)))*1e-5, t1=(-sign(dd)*hb-p0)/dd, t2=(sign(dd)*hb-p0)/dd; float te=max(t1.x,t1.y); if(te<min(t2.x,t2.y)&&te<A/vt.z&&min(t2.x,t2.y)>0.){ acv=1.; aq=p0+dd*max(te,0.); if(te>0.) sd=t1.x>t1.y?vec2(-sign(dd.x),0.):vec2(0.,-sign(dd.y)); } else ao*=1.-.55*smoothstep(.3,.0,length(max(abs(f-c0+vec2(0.,.12))-hb,0.))); }
      if(acv<.5){ float q=inset(f,wa,wb,vt,.36*rl,sd); if(q>=0.&&q<1.){ rv=1.; ao*=mix(.9,.45,q); } if(q==1.) ao*=.55+.45*smoothstep(0.,.35,min(wb.y-f.y,min(f.x-wa.x,wb.x-f.x)+.12)); else ao*=mix(.5,1.,smoothstep(0.,.55,cs.y-f.y)); } }
    float wx=band(f.x,wa.x,wb.x,fw), wy=band(f.y,wa.y,wb.y,fw), win=wx*wy*(1.-rv)*(1.-slab)*(1.-acv);
    float fr=win*(1.-band(f.x,wa.x+.08,wb.x-.08,fw)*band(f.y,wa.y+.08,wb.y-.08,fw)); float mull=band(f.x,cs.x*.5-.03,cs.x*.5+.03,fw)*win*(std&&hc>.42?1.:0.);
    float lit=step(mix(.47,.77,h11(id.y*3.3+seed*41.)),hh); vec3 tn=tint(h2);
    vec3 in_=vec3(0.); if(lit>.5){ float dm=.35+1.05*h11(hh*37.); in_=((det&&fw<.22)?room(f,cs,vt,h2,tn,3.+2.5*h2):tn*(.12+.36*smoothstep(.85,2.62,f.y)))*dm; in_*=mix(.14,1.5,pow(h11(hh*53.+seed*7.),2.6)); /* 多數窗戶壓暗，只留少數亮的 */ if(h2>.3&&h2<.62){ float bl=band(fract(f.y*9.),.25,1.,fw*9.); in_=mix(tn*.5,in_*.3,det&&fw<.1?1.-bl:.45); } if(h2>.62||h2<.18){ float cu=.12+.34*h11(hh*61.), x=(f.x-wa.x)/(wb.x-wa.x), c0=max(smoothstep(cu+.02,cu-.02,x),smoothstep(cu+.02,cu-.02,1.-x)); in_=mix(in_,tn*(.10+.07*sin(x*95.)*smoothstep(.06,.02,fw))*(.5+.5*f.y/cs.y),c0); } in_*=.7+.45*gr; } else if(hh>.04&&hh<.085) in_=((det&&fw<.22)?room(f,cs,vt,.2,vec3(.2,.38,.9),4.):vec3(.05,.1,.24))*(.3+.4*vn(vec2(uTime*.7+hh*900.,3.))); // 窗簾與玻璃髒污；關了燈的房間偶爾有電視光，緩慢變化
    float k=win*(1.-fr)*(1.-mull); s.alb=mix(wall*(.45+1.05*gr),vec3(.012),k); s.alb=mix(s.alb,vec3(.03),max(fr,mull));
    float und=(1.-aa(wa.y,f.y,fw+.5))*wx; s.alb*=1.-.35*und*gr; s.rough=mix(.68-.1*gr,.05,k); s.metal=k; s.alb+=vec3(.19,.215,.24)*k; s.emi+=in_*k*1.15; if(rv>.5){ s.alb=wall*(.5+.7*gr); s.emi+=tn*lit*.05*(1.-k); }
    if(slab>.5) s.alb=wall*(.75+.6*gr)*(sd.y>0.?1.25:1.); if(acv>.5){ float gd=length(aq-vec2(.14,0.)), gl=band(fract(aq.y*16.),.2,.7,fw*16.), fc=step(abs(sd.x)+abs(sd.y),.5); s.alb=vec3(.2,.2,.19)*(.55+.7*gr)*mix(1.,.12+.5*gl*smoothstep(.05,.02,fw),fc*(1.-aa(.21,gd,fw))); s.rough=.5; }
    if(det&&fw<.25){ float kf=smoothstep(.25,.06,fw); s.alb*=1.-.45*kf*band(f.y,-.1,.05,fw)-.3*kf*(1.-aa(.03,min(f.x,cs.x-f.x),fw)); // 樓板線與板縫
      float st=vn(vec2(u*5.+seed*90.,v*.35))*vn(vec2(u*1.3,seed*50.)); s.alb*=1.-.75*kf*smoothstep(.28,.55,st)*(1.-k)*smoothstep(3.2,.4,f.y+.6); // 窗台往下流的水漬
      if(rl<=0.&&std&&h11(hh*13.7+seed)>.55){ vec2 a=f-vec2(cs.x*.5-.1,.42); float b=band(a.x,-.46,.46,fw)*band(a.y,-.3,.3,fw), gd=length(a-vec2(.14,0.)), gl=band(fract(a.y*16.),.2,.7,fw*16.); vec3 ac=vec3(.17,.17,.16)*(.6+.6*gr); ac=mix(ac,vec3(.02)+.07*gl*smoothstep(.05,.02,fw),1.-aa(.23,gd,fw)); s.alb=mix(s.alb,ac,b*kf); s.alb*=1.-.6*kf*band(a.x,-.46,.46,fw)*band(a.y,-.42,-.3,fw); s.alb=mix(s.alb,vec3(.07,.03,.015),kf*.6*band(a.x,-.4,-.32,fw)*(1.-aa(-.3,a.y,fw))*gr); nt.y+=(band(a.y,.24,.3,fw)-band(a.y,-.3,-.24,fw))*b*.8; nt.x+=(band(a.x,.4,.46,fw)-band(a.x,-.46,-.4,fw))*b*.8; } } // 冷氣室外機
    float fl_=.6*(1.-rl); nt.x+=(band(f.x,wa.x-.05,wa.x+.04,fw)-band(f.x,wb.x-.04,wb.x+.05,fw))*wy*fl_; nt.y+=(band(f.y,wa.y-.07,wa.y+.05,fw)-band(f.y,wb.y-.04,wb.y+.08,fw))*wx*fl_;
  }
  else if(mat==17){ // 圓窗：每層一個，內凹並有金屬框
    float fh=H/max(floor(H/4.2),1.), id=floor(v/fh); vec2 f=vec2(u-L*.5,v-(id+.5)*fh); float R=min(1.25,L*.34); s.alb=col*(.45+.95*gr); s.rough=.55; float e=max(1.-band(fract(v/fh)*fh,.05,fh-.05,fw),aa(L*.5-.1,abs(f.x),fw)); s.alb*=1.-.55*e; s.alb*=1.-.5*smoothstep(.3,.55,vn(vec2(u*4.+seed*70.,v*.2))*1.1);
    if(L>2.6){ float r0=length(f); vec2 p=f+vt.xy/vt.z*.4*rl; float k=1.-aa(R,r0,fw), in2=k*(1.-aa(R,length(p),fw)); float hh=h11(id*7.7+faceSd*3.), lit=step(.45,hh); vec3 tn=tint(h11(hh*77.)); s.alb=mix(s.alb,vec3(.05,.035,.03),band(r0,R-.02,R+.24,fw)); s.alb=mix(s.alb,col*.12,k); float mb=min(aa(.04,abs(p.x),fw),aa(.04,abs(p.y),fw)); float g=in2*mb; s.metal=g; s.rough=mix(s.rough,.05,g); s.alb=mix(s.alb,vec3(.2,.22,.25),g); s.emi=tn*lit*g*(.12+.6*h11(hh*31.))*(.5+.5*smoothstep(-R,R,p.y)); } }
  else if(mat==18){ // 巨型排風扇：葉片慢慢轉，後面透出一點光
    vec2 f=vec2(u-L*.5,v-H*.5); float R=min(L,H)*.5-.35, r0=length(f), a=atan(f.y,f.x), sp=uTime*(.7+seed*1.6); s.alb=col*(.5+.8*gr); s.rough=.42; s.metal=.4; if(L>1.5){ float k=1.-aa(R,r0,fw), bl=smoothstep(.0,.12,abs(fract((a+sp+r0*.5)/6.2832*7.)-.5)-.17), rg=aa(.035,abs(fract(r0*2.2)-.5)/2.2,fw), sk=aa(.03,abs(fract(a/6.2832*12.)-.5)*r0*.52,fw); vec3 c=mix(vec3(.006),vec3(.06,.06,.055),bl); c=mix(vec3(.15,.15,.14),c,rg*sk); c=mix(c,vec3(.13,.12,.11),1.-aa(R*.18,r0,fw)); s.alb=mix(s.alb,c,k); s.alb=mix(s.alb,vec3(.04),band(r0,R,R+.12,fw)); s.emi=vec3(1.,.42,.12)*.16*k*(1.-bl)*rg*sk*step(.4,seed); } }
  else if(mat==2){ // 玻璃帷幕
    vec2 cw=vec2(1.55,3.8), cnt=max(floor(vec2(L,H)/cw),1.), cs=vec2(L,H)/cnt, g=vec2(u,v)/cs, id=floor(g), f=(g-id)*cs;
    float hh=h21(id+floor(faceSd*13.)), fl=h11(id.y*1.37+seed*50.), oc=h21(vec2(floor(id.x/4.),id.y)+faceSd);
    if(rl>0.){ float q=inset(f,vec2(.05,.08),vec2(cs.x-.05,cs.y),vt,.2*rl,sd); if(q>=0.&&q<1.) rv=1.; else if(q==1.) ao*=.6+.4*smoothstep(0.,.25,min(cs.y-f.y,min(f.x,cs.x-f.x))); } // 直橫料凸出玻璃
    float mu=max(rv,max(1.-band(f.x,.05,cs.x-.05,fw),1.-band(f.y,.08,cs.y,fw))), sp=1.-aa(.75,f.y,fw);
    float lit=max(step(.7,fl*.45+oc*.65),step(.94,fl)); /* 偶爾整層亮著 */ vec3 tn=fl>.55?vec3(.7,.86,1.):vec3(1.,.72,.42); if(oc>.965) tn=vec3(1.,.1,.25);
    vec3 in_=vec3(0.); if(lit>.5){ vec2 rc=vec2(cs.x*4.,cs.y); vec2 rf=vec2((id.x-floor(id.x/4.)*4.)*cs.x+f.x,f.y); in_=(det&&fw<.25)?room(rf,rc,vt,oc,tn,6.)*(.6+.5*hh):tn*(.10+.42*f.y/cs.y)*(.55+.7*hh); }
    s.alb=mix(col*.8,vec3(.03),mu); s.rough=mix(.035,.3,mu); s.metal=mix(.72,.6,mu); s.alb=mix(s.alb+vec3(.27,.30,.33),s.alb,mu); s.emi=in_*(1.-mu)*(1.-.85*sp)*mix(.16,.85,pow(h11(oc*71.+fl*13.),2.));
    vec2 tl=(h22(id+faceSd)-.5)*.022; nt+=tl*(1.-mu);
  }
  else if(mat==3){ // 工業金屬板
    float row=floor(v/2.6), rh=h11(row*3.7+seed*77.), pw=2.2+rh*3.6; float cx=floor(u/pw+rh), fx=(u/pw+rh-cx)*pw, fy=v-row*2.6; float hh=h21(vec2(cx,row)+faceSd);
    float e=max(1.-band(fx,.05,pw-.05,fw),1.-band(fy,.05,2.55,fw)); s.alb=col*(.45+.9*hh)*(.55+.9*gr); s.rough=.34+.3*gr; s.metal=.55;
    if(hh>.66){ float r=band(fract(fy*3.2),.15,.6,fw*3.2)*band(fx,.35,pw-.35,fw)*band(fy,.35,2.25,fw); s.alb*=1.-.75*r; nt.y+=(r-.5)*.5*step(fw,.2); }
    if(hh<.07){ float r=band(fx,.5,pw-.5,fw)*band(fy,1.1,1.28,fw); s.emi=vec3(1.,.42,.06)*r*7.; } else if(hh<.12){ vec2 q=vec2(fx-.4,fy-2.2); s.emi=vec3(1.,.04,.08)*(1.-aa(.09,length(q),fw))*12.*(.25+.75*smoothstep(.2,.8,.5+.5*sin(uTime*1.6+hh*400.))); }
    s.alb*=1.-.8*e; nt+=vec2(band(fx,0.,.1,fw)-band(fx,pw-.1,pw,fw),band(fy,0.,.1,fw)-band(fy,2.5,2.6,fw))*.5; float rust=smoothstep(.55,.75,gr); s.alb=mix(s.alb,vec3(.14,.05,.02),rust*.6); s.metal*=1.-rust*.8;
  }
  else if(mat==4){ // 黑色拋光板 + 細光縫
    vec2 cs=vec2(4.4,3.6), g=vec2(u,v)/cs, id=floor(g), f=(g-id)*cs; float e=max(1.-band(f.x,.03,cs.x-.03,fw),1.-band(f.y,.03,cs.y-.03,fw)); float hh=h21(id+faceSd);
    s.alb=vec3(.018)*(1.+hh); s.rough=mix(.1+.12*hh,.5,e); s.metal=.35; float ln=mod(id.x,3.)<.5?1.:0.; float seg=step(.3,h21(vec2(id.x,floor(id.y/5.))+seed*5.)); s.emi=col*band(f.x,2.14,2.26,fw)*ln*seg*9.; nt+=(h22(id+faceSd)-.5)*.014; }
  else if(mat==5){ // 店面
    vec2 cnt=max(floor(vec2(L/5.2,1.)),1.), cs=vec2(L/cnt.x,H); float ix=floor(u/cs.x), fx=u-ix*cs.x, hh=h11(ix*7.3+faceSd*3.1), h2=h11(hh*53.); float base=min(v,5.5); float bandY=band(v,3.95,4.5,fw);
    if(rl>0.){ vec2 q2=vec2(fx,v); float q=inset(q2,vec2(.35,.3),vec2(cs.x-.35,3.7),vt,.45*rl,sd); if(q>=0.){ fx=q2.x; v=q2.y; u=ix*cs.x+fx; if(q<1.){ rv=1.; ao*=mix(.95,.5,q); } } } // 櫥窗內縮
    s.alb=col*(.5+.9*gr); s.rough=.6; if(det&&fw<.15){ float kf=smoothstep(.15,.04,fw); vec2 tg=vec2(u/.3+.5*mod(floor(v/.15),2.),v/.15), te=fract(tg); float jt=max(1.-band(te.x,.03,.97,fw*3.3),1.-band(te.y,.06,.94,fw*6.7)); s.alb*=1.+kf*((.35*h21(floor(tg))-.18)-.55*jt); s.rough=mix(s.rough,.28+.3*gr,kf*(1.-jt)); s.alb*=1.-.6*kf*smoothstep(.9,.05,v+.5*gr); } float ow=band(fx,.35,cs.x-.35,fw)*band(v,.3,3.7,fw)*(1.-rv);
    if(hh<.36){ float r=band(fract(v*5.),.0,.5,fw*5.); s.alb=mix(s.alb,vec3(.11,.115,.12)*(.6+.5*r),ow); nt.y+=ow*(r-.5)*.6*step(fw,.12); s.rough=mix(s.rough,.4,ow); s.metal=.4*ow;
      if(det&&fw<.12){ vec2 q=vec2(fx,v)*1.3+hh*40.; float gf=smoothstep(.5,.56,fbm(q*1.2))*smoothstep(.72,.6,fbm(q*2.3+9.)); s.alb=mix(s.alb,tint(.7+.3*h2)*.35,gf*ow*.8); } }
    else { vec3 tn=tint(h2); float fr=ow*(1.-band(fx,.45,cs.x-.45,fw)*band(v,.42,3.6,fw)); float mu=ow*band(abs(fx-cs.x*.5),-.1,.035,fw); 
#ifdef MATS
      vec3 in_=shop(vec2(fx,v),vec2(cs.x,3.9),vt,h2,fw)*1.5;
#else
      vec3 in_=shopFar(int(h2*7.999),v)*1.5;
#endif

      { float gk=ow*(1.-max(fr,mu)); s.alb=mix(s.alb,mix(vec3(.01),vec3(.19,.21,.235),gk),ow); s.metal=gk; } s.emi=in_*(ow-max(fr,mu)*ow)*1.5; s.rough=mix(s.rough,.03,ow); s.emi+=tn*fr*3.5*step(.7,h2); }
    float bl=step(.45,h11(hh*19.)); float pn=fract(u/1.3), lb=(v-4.225)/.2; s.emi+=bandY*bl*mix(tint(h2),vec3(1.),.3)*(.45+1.5*exp(-lb*lb*3.))*(1.-.85*(1.-band(pn,.012,.988,fw/1.3)))*(.6+.55*h11(floor(u/1.3)*7.1+hh*90.))*(.6+.6*gr); } // 燈箱：中間亮、有接縫、每片新舊不同
  else if(mat==15){ // 貨櫃：波浪鋼板、角柱、門鎖桿、噴漆編號
    bool end=L<4.; float e=max(1.-band(u,.12,L-.12,fw),1.-band(v,.14,H-.12,fw)), r=end?0.:abs(fract(u/.3)-.5)*2.; s.alb=col*(.55+.75*gr)*(1.-.5*e); s.rough=.46; s.metal=.25;
    if(!end){ s.alb*=mix(.82,1.-.35*smoothstep(.55,.2,r),smoothstep(.14,.03,fw)*(1.-e)); nt.x+=(step(.5,fract(u/.3))-.5)*smoothstep(.55,.3,abs(r-.5))*smoothstep(.07,.02,fw)*(1.-e)*.8; vec2 q=vec2(u-L*.62,v-H*.62); if(fw<.25&&seed>.3){ vec2 g=q/vec2(.34,.62); vec2 id=floor(g), f=g-id; float on=step(0.,g.x)*step(g.x,9.)*step(0.,g.y)*step(g.y,1.)*step(.16,f.x)*step(.22,h21(vec2(id.x*3.+floor(f.x*2.6),floor(f.y*4.)+seed*70.))); s.alb=mix(s.alb,vec3(.42),on*.55); } }
    else { float b=max(max(band(abs(u-L*.5),.42,.48,fw),band(abs(u-L*.5),.86,.92,fw)),band(abs(u-L*.5),-.1,.02,fw)); s.alb=mix(s.alb,vec3(.16),b*.6); }
    float rust=smoothstep(.56,.74,gr); s.alb=mix(s.alb,vec3(.09,.032,.014),rust*.75); s.metal*=1.-rust; s.rough=mix(s.rough,.8,rust); }
  else if(mat==9){ // 人行道
    if(!top){ s.alb=vec3(.12); s.rough=.5; return s; }
    vec2 q=wp.xz; vec2 g=abs(fract(q/.8)-.5)*.8; float e=max(aa(.385,g.x,fw),aa(.385,g.y,fw))*smoothstep(.7,.15,fw); vec2 ed=h.xz-abs(pl.xz); float d=min(ed.x,ed.y); float nz=det?fbm(q*.28):.5; float hh=h21(floor(q/.8));
    s.alb=vec3(.085,.085,.09)*(.6+.5*nz+.25*hh*smoothstep(1.,.2,fw))*(1.-.5*e); s.alb=mix(s.alb,vec3(.2),1.-aa(.3,d,fw)); float tac=band(d,1.6,2.,fw); vec2 dt=fract(q*6.)-.5; s.alb=mix(s.alb,vec3(.42,.3,.03)*(fw<.05?.7+.6*(1.-aa(.28,length(dt),fw*6.)):1.),tac);
#ifdef MATS
    if(fw<.2){ float kf=smoothstep(.2,.05,fw); vec2 of=floor(h22(floor(q/.8))*8.)/8.*3.; vec4 m=mtex(2.,q+of,mGx,mGy,3.); s.alb*=mix(vec3(1.),photo(1.,q+of,mGx,mGy,3.),.75*kf); s.alb*=1.+(m.z-.5)*.8*kf; s.alb=mix(s.alb,vec3(.018),m.w*.6*kf); s.n=normalize(vec3(m.x*.55*kf,1.,m.y*.55*kf)); }
#endif
    float pd=smoothstep(.56,.66,nz)*uWet; if(det&&fw<.05){ float gm=h21(floor(q*3.1)); s.alb*=1.-.6*step(.86,gm)*(1.-aa(.05+.03*gm,length(fract(q*3.1)-.5)/3.1,fw)); } s.rough=mix(mix(mix(.55,.3+.14*hh,uWet),.09+.05*hh+.05*e,uRain),.05,pd); s.alb*=mix(1.,.45,uWet*.6+max(pd,uRain*.8)*.4);
    return s; }
  if(det&&(mat==0||mat==1||mat==13||mat==3||mat==5)){ // 外牆共通：表面顆粒、霓虹染色、雨水
    float wl=1.-smoothstep(.1,.3,s.metal*step(s.rough,.1)); // 玻璃不算牆
    if(wl>.5){ float kb=smoothstep(.045,.012,fw); s.alb=s.alb*1.45+.008; 
#ifdef MATS
      if(fw<.22){ // 水泥孔洞與髮絲裂縫；上漆的牆會剝落露出底層；鐵板生鏽。每棟的老舊程度不同
        float kf=smoothstep(.22,.05,fw), ag=h11(seed*91.7+3.), pt=mat==0?0.:(mat==3?1.:step(.38,h11(seed*47.3))); vec2 dx=vec2(cyl?fw:dot(mPx,T),mPx.y), dy=vec2(cyl?0.:dot(mPy,T),cyl?fw:mPy.y), q=vec2(u,v)+floor(seed*vec2(97.,61.)); vec4 m=mtex(pt>.5?3.:2.,q,dx,dy,4.3);
        s.alb*=mix(vec3(1.),photo(1.,q,dx,dy,4.3),(pt>.5?.6:.95)*kf); s.alb*=1.+(m.z-.5)*(pt>.5?1.45:.7)*kf; nt-=m.xy*(mat==3?.5:1.15)*kf;
        if(pt>.5){ float lo=smoothstep(2.6,.2,wp.y)*.07, th=mix(.70,.55,ag)-lo+(mat==3?.05:0.), w=.012+fw*.12, pl=smoothstep(th-w,th+w,m.w)*kf, eg=pl*(1.-smoothstep(th+w,th+w+.035,m.w)); if(mat==3){ s.alb=mix(s.alb,vec3(.13,.045,.016)*(.5+m.z),pl*.85); s.metal*=1.-pl; s.rough=mix(s.rough,.8,pl); } else { s.alb=mix(s.alb,vec3(.115,.108,.098)*(.35+1.2*m.z),pl*.9); s.alb*=1.-.55*eg; s.rough=mix(s.rough,.78,pl); } }
        else { s.alb=mix(s.alb,s.alb*.22,m.w*kf); }
        s.alb*=1.-.55*kf*smoothstep(1.5,.1,wp.y+(gr-.5)*1.4)*step(-.5,wp.y); } // 牆腳濺起的泥水
#else
      if(kb>0.&&mat!=3){ vec2 q=vec2(u*15.,v*11.)+seed*30.; float a0=vn(q), b0=a0+.5*vn(q*2.7), e=.12; nt+=vec2(a0-vn(q+vec2(e,0.)),a0-vn(q+vec2(0.,e)))*3.4*kb; s.alb*=1.-.2*kb*smoothstep(.9,.2,b0)-.25*kb*smoothstep(.55,.8,vn(vec2(u*1.1,v*.7)+seed*60.)); }
#endif
      float W=max(uWet*.4,uRain); if(W>.01){ float c0=vn(vec2(u*2.1+seed*40.,v*.09)), c1=vn(vec2(u*7.+seed*13.,v*.2+3.)), sk=smoothstep(.5,.72,c0*.6+c1*.55)*smoothstep(.3,.08,fw); s.alb*=1.-W*(.22+.33*sk); { float rw=mix(s.rough,mix(.52,.2,sk),W*.85); s.rough=uRain>.3?rw:max(rw,min(s.rough,.52)); } /* 沒下大雨就不讓牆面觸發反射光線，省效能 */ // 整面變深、水痕發亮
        if(uRain>.3&&fw<.03){ float x=u*7.,ci=floor(x),r=h11(ci+seed*77.),dx=fract(x)-.5-.22*(vn(vec2(v*1.6,ci))-.5); float y=fract(v*.22+uTime*(.18+.25*r)+r*9.), tr=step(.45,r)*smoothstep(.0,.25,y)*smoothstep(.3,.0,y-.0)+step(.45,r)*smoothstep(.16,.0,y); float d=smoothstep(.16,.03,abs(dx))*min(tr,1.)*smoothstep(.03,.012,fw)*uRain; s.rough=mix(s.rough,.07,d); nt.x+=sign(dx)*d*.5; s.alb*=1.-.4*d; } } // 往下流的水
      vec3 na=volN(wp-vec3(0.,2.5,0.)),nc=volN(wp+vec3(0.,2.5,0.)),nb=(na+nc)*.5; float l=lum(nb),gy=clamp((lum(na)-lum(nc))/(l+.02)*1.5+.35,-1.,1.); /* 光多半從街上往上打：樓板底面與窗楣較亮 */ s.emi+=(s.alb+.012)*nb*smoothstep(.015,.2,l)*7.5/(1.+l*2.)*(1.-.6*s.metal)*ao*clamp(1.-(sd.y+nt.y*.6)*gy+(sd.x+nt.x*.8)*.35,.25,2.); } } // 只有靠近招牌的牆會被染亮，其他地方維持暗
  s.alb*=ao; if(rl>0.) nt=nt*(1.-.6*rv)+sd*1.05; // 側面法線保留一部分朝外，反射與陰影射線才不會鑽進牆裡
  s.n=normalize(nl+T*nt.x+vec3(0.,nt.y,0.));
  if(uWet>0.){ s.rough=mix(s.rough,s.rough*.72,uWet*.6); }
  return s;
}

// 白天：多數窗戶不亮、招牌退到後面但仍看得到
Surf surfPrim(int mat, vec3 pl, vec3 nl, vec3 h, float seed, float prm, vec3 col, float em, vec3 wp, vec3 vl, float fw, bool det, bool cyl){ Surf s=surfPrim0(mat,pl,nl,h,seed,prm,col,em,wp,vl,fw,det,cyl); s.emi*=mat==1||mat==2||mat==13||mat==17?uLit.y:uLit.z; return s; }

float roadHW(float k){ return mod(abs(k),2.)<.5?12.:8.; }
// 地面：y=0 平面，標線、井蓋、裂縫、積水全由世界座標推得
// 海面：近處是解析波紋，遠處波紋小於像素時改用粗糙度表現，倒影才會拉長而不閃爍
Surf surfWater(vec2 q, float fw, bool det){
  Surf s; s.metal=0.; s.emi=vec3(0.); s.alb=vec3(.004,.007,.009); float t=uTime*.35, k=smoothstep(.9,.05,fw), k2=det?smoothstep(.16,.02,fw):0.;
  vec2 g=(vec2(vn(q*vec2(.21,.34)+t),vn(q*vec2(.21,.34)+vec2(9.3-t,4.1)))-.5)*.075*k+(vec2(vn(q*1.1+vec2(t*1.7,3.)),vn(q*1.1+vec2(7.,-t*1.9)))-.5)*.06*k2;
  s.n=normalize(vec3(g.x,1.,g.y)); s.rough=mix(.17,.035,max(k*.75,k2)); return s; }
// 光線與地面的距離：陸地在 y=0，岸線以北是較低的海面
// 引道開口：地面在這幾塊長方形裡是空的
bool hole(vec2 q){ return ${HOLES.map((h) => h[4] ? `(length(q-vec2(${((h[0] + h[2]) / 2).toFixed(2)},${((h[1] + h[3]) / 2).toFixed(2)}))<${h[4].toFixed(2)})` : `(q.x>${h[0].toFixed(2)}&&q.x<${h[2].toFixed(2)}&&q.y>${h[1].toFixed(2)}&&q.y<${h[3].toFixed(2)})`).join('||')}; }
float groundT(vec3 o, vec3 d){ float t=-o.y/d.y; if(t>1e-3){ vec2 q=o.xz+d.xz*t; if(q.y>=WATER_Z&&!hole(q)) return t; } t=(WATER_Y-o.y)/d.y; return t>1e-3&&o.z+d.z*t<WATER_Z?t:1e9; }
Surf surfGround(vec2 q, float fw, bool det){
  if(q.y<WATER_Z) return surfWater(q,fw,det);
  Surf s; s.metal=0.; s.emi=vec3(0.); s.n=vec3(0.,1.,0.);
  vec2 k=clamp(floor(q/PITCH+.5),-ROADS,ROADS), a=q-k*PITCH; vec2 hw=vec2(roadHW(k.x),roadHW(k.y)); bool inX=abs(a.x)<hw.x, inZ=abs(a.y)<hw.y; // inX: 在沿 z 的道路上
  float n1=det?fbm(q*.45):.5, n2=det?fbm(q*.075+3.):.5; vec3 alb=vec3(.043,.043,.045)*(.55+.9*n1); float g3=det&&fw<.12?vn(q*8.):.5, chip=det&&fw<.1?smoothstep(.2,.42,vn(q*6.3)*.6+vn(q*19.)*.4):1., trk=0.; 
  vec2 mn=vec2(0.); float mh=0., crk=0., pat=0., gmet=0.; bool alongX=inZ&&!inX; vec2 qr=alongX?q.yx:q; // qr：y 沿著道路
  if(det&&fw<.6){ // 管線開挖後的補丁：長條溝槽或方形，新舊不同，邊緣有封邊瀝青
    vec2 pz=vec2(6.5,17.), pc=floor(qr/pz), pr=h22(pc+31.); float ph=h21(pc+7.); if(ph>.5){ vec2 ps=ph>.78?vec2(.55+.3*pr.x,4.+3.*pr.y):vec2(1.1+pr.x,1.2+1.2*pr.y), pp=abs(qr-(pc+.5)*pz-(pr-.5)*vec2(2.4,3.5)); pp.x+=(vn(qr*3.)-.5)*.05; float di=min(ps.x-pp.x,ps.y-pp.y); pat=aa(0.,di,fw); float tn=h21(pc+77.); alb=mix(alb,vec3(.03+.035*tn)*(.7+.6*n1),pat*.85); alb=mix(alb,vec3(.010),band(di,-.045,.05,fw)*.9*smoothstep(.35,.05,fw)); } }
#ifdef MATS
  if(fw<.3){ alb*=mix(vec3(1.),photo(0.,q,mGx,mGy,2.4),.8*smoothstep(.3,.07,fw)*(1.-.6*pat)); }
  if(fw<.4){ float kf=smoothstep(.4,.12,fw); vec4 m1=mtex(1.,q,mGx,mGy,12.7); crk=m1.w*smoothstep(.45,.65,vn(q*.07+5.))*(1.-.85*pat)*kf; alb*=1.+(m1.z-.5)*.95*kf; mn+=m1.xy*crk*1.2;
    if(fw<.07){ float k2=smoothstep(.07,.016,fw); vec4 m0=mtex(0.,q,mGx,mGy,1.6); alb*=1.+(m0.z-.45)*mix(2.1,1.1,pat)*k2; mn+=m0.xy*k2*mix(1.,.55,pat); mh=(m0.w-.35)*k2; } }
#endif
  if(inX!=inZ){ float l=inX?a.x:a.y, w=inX?hw.x:hw.y, s_=inX?a.y:a.x, wo=inX?hw.y:hw.x; float e=abs(s_)-wo; float al=abs(l); float run=inX?q.y:q.x; float wear=.55+.45*n1; float mk=0.; vec3 mc=vec3(.55);
    if(e>6.5){ float cl=band(al,.12,.24,fw); mk=max(mk,cl); if(cl>0.) mc=vec3(.62,.4,.04); mk=max(mk,band(al,w-.55,w-.4,fw)); if(w>10.) mk=max(mk,band(al,5.93,6.07,fw)*band(fract(run/8.),.0,.42,fw/8.)); }
    if(e>5.4&&e<6.1&&l*(s_>0.?1.:-1.)*(inX?1.:-1.)>.3) mk=max(mk,band(e,5.5,6.,fw)); 
    if(e>.9&&e<4.9) mk=max(mk,band(e,1.1,4.6,fw)*band(fract(l/1.3),.0,.52,fw/1.3)*(1.-aa(w-.5,al,fw)));
    if(e>8.5&&e<13.6&&l*(s_>0.?1.:-1.)*(inX?1.:-1.)>.3){ float ax=abs(al-(w>10.?(al>6.?9.:3.):4.)), y=e-8.8; mk=max(mk,max(aa(0.,(y*.36-ax),fw)*band(y,0.,1.75,fw),(1.-aa(.11,ax,fw))*band(y,1.7,4.5,fw))); } // 路口前的直行箭頭
    trk=band(abs(al-(w>10.?(al>6.?9.:3.):4.)),.55,1.15,.35); float worn=mk*.8*mix(1.,chip,smoothstep(.1,.03,fw))*(1.-.35*trk)*(1.-.8*crk)*(1.-.75*pat)*clamp(1.+mh*1.1,.25,1.); alb=mix(alb,mc*wear*(.75+.4*g3),worn); mn*=1.-.5*worn;
    { float gx=al-(w-.24), gy=(fract(run/31.)-.5)*31., gt=band(gx,-.17,.17,fw)*band(abs(gy),-1.,.48,fw); if(gt>0.){ float sl=band(fract(gy*11.),.0,.45,fw*11.); alb=mix(alb,mix(vec3(.004),vec3(.10,.10,.105),sl),gt); gmet=gt*sl; mn.y+=(sl-.5)*.3*gt*step(fw,.04); } } // 路緣排水溝蓋
    float ov=step(6.,e)*band(abs(abs(l)-(w>10.?3.2:4.)),.5,1.1,.5)*.25; alb*=1.-ov;
  }
  vec2 mg=floor(q/23.), mo=(h22(mg)-.5)*14.+(mg+.5)*23.; float md=length(q-mo); if(md<.75){ float r=1.-aa(.45,md,fw); alb=mix(alb,vec3(.024)*(.7+.6*n1),1.-aa(.68,md,fw)); alb=mix(alb,vec3(.004),band(md,.44,.475,fw)); mn=mix(mn,normalize(q-mo+1e-4)*(band(md,.36,.40,fw)-band(md,.40,.44,fw))*.35,r); gmet=max(gmet,r*.7); float pt=band(fract(q.x*7.),.2,.8,fw*7.)*band(fract(q.y*7.),.2,.8,fw*7.); alb=mix(alb,vec3(.06)*(.5+pt),r); }
  float tar=0.;
#ifndef MATS
  if(det&&fw<.12){ vec2 w=q+(vec2(vn(q*2.1),vn(q*2.1+9.))-.5)*.55; float m=smoothstep(.5,.62,vn(q*.11+5.)), c=abs(vn(w*.42)-.5); tar=(1.-smoothstep(.006,.012+fw*.5,c))*m*smoothstep(.12,.03,fw); alb=mix(alb,vec3(.011),tar*.9); // 補過的裂縫
    float ag=.5; if(fw<.02){ vec2 r=mat2(.8,.6,-.6,.8)*q; ag=vn(r*76.); if(fw<.007) ag+=(vn(r.yx*190.)-.5)*smoothstep(.007,.0025,fw)*1.2; } alb*=1.+(ag-.5)*.9*smoothstep(.02,.006,fw); }
#else
  tar=crk; alb=mix(alb,vec3(.008),crk*.88);
#endif
  // 積水：低頻雜訊 + 路緣排水溝
  float gut=0.; if(inX!=inZ){ float al=inX?abs(a.x):abs(a.y), w=inX?hw.x:hw.y; gut=smoothstep(w-2.2,w-.2,al)*.12; }
  float pd=smoothstep(.525,.60,n2+gut+(n1-.5)*.22+(g3-.5)*.05+trk*.018-mh*.045+crk*.05-pat*.02)*uWet; // 石粒會從薄水膜裡露出來
  s.metal=gmet*.6; s.rough=mix(mix(mix(mix(.7,.42,gmet),.19+.19*n1+.1*(g3-.5)-.05*trk-.1*tar+.10*mh-.06*pat,uWet),.07+.05*n1+.03*(g3-.5),uRain),.028,pd); s.alb=alb*mix(1.,.5,uWet*.5+max(pd,uRain*.8)*.5);
  float wp_=max(pd,uRain*.55); // 暴雨時整片路面都有一層水膜：漣漪與微波到處都有，積水處更明顯
#ifdef MATS
  s.n.xz+=mn*.6*(1.-pd)*(1.-.68*uRain); s.n=normalize(s.n);
#endif
  if(det&&fw<.05){
#ifndef MATS
    vec2 g=vec2(vn(q*41.),vn(q*41.+17.))-.5; float f=smoothstep(.05,.008,fw)*(1.-pd); s.n.xz+=g*.16*f*(1.-.75*uRain);
#endif

    if(wp_>.01&&uRain>0.){ vec2 rn=vec2(0.); for(int i=0;i<2;i++){ vec2 g2=q*(1.7+float(i)*.9)+float(i)*5.3; vec2 c=floor(g2); vec2 r=h22(c); float t=fract(uTime*(1.1+r.x*.5)+r.y); vec2 o=fract(g2)-(.25+.5*r); float dd=length(o)+1e-4; float wv=sin((dd-t*.45)*48.)*smoothstep(.09,.0,abs(dd-t*.45))*(1.-t); rn+=o/dd*wv*step(.45,h21(c+7.3)); } s.n.xz+=rn*.032*wp_*uRain*smoothstep(.05,.015,fw); } s.n=normalize(s.n); }
  if(det&&wp_>.01){ float t=uTime*.5; s.n.xz+=((vec2(vn(q*1.7+t),vn(q*1.7+vec2(5.-t,3.)))-.5)*.014+(vec2(vn(q*7.+vec2(t*2.,1.)),vn(q*7.+vec2(3.,-t*2.)))-.5)*.010*smoothstep(.08,.02,fw))*wp_*(.45+.55*uRain); s.n=normalize(s.n); } // 風吹的微波
  return s;
}

${DENT}
/** 刮傷露底材、皺褶、玻璃裂痕、壞掉的車燈、燒焦 */
void wear(inout Surf s,int m,vec3 p,vec4 e,float W){ int b=int(e.y+.5); float burn=float((b>>15)&15)/15.; int gl=(b>>19)&3;
  if(m==24||m==25){ float q=zone(e,p.z>0.?(p.x>0.?1:7):(p.x>0.?3:5)); q=max(q,zone(e,p.z>0.?0:4)-.3); float off=smoothstep(.26,.36,q); s.emi*=1.-off; s.alb=mix(s.alb,vec3(.10,.10,.11),off); }
  else if(m==21){ if(gl>0){ vec2 q=vec2(p.x*4.5+p.y*3.,p.z*4.-p.y*4.),f=floor(q); float d1=9.,d2=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=f+vec2(i,j); float d=length(g+h22(g)-q); if(d<d1){ d2=d1; d1=d; } else d2=min(d2,d); }
      float ln=smoothstep(.07,.01,d2-d1)*(gl==1?smoothstep(.5,.62,vn(q*.35+3.)):1.); if(gl==3&&vn(q*.55+9.)>.36){ s.alb=vec3(.004); s.rough=.95; s.metal=0.; } else { s.alb=mix(s.alb,vec3(.26,.28,.3),ln*.7); s.rough=mix(s.rough,.5,ln); } } }
  else if(m==35){ float q=max(zone(e,p.x>0.?2:6),max(zone(e,p.x>0.?1:7),zone(e,p.x>0.?3:5))); s.emi*=step(q*.8,h11(floor(p.y*9.)+floor(p.z*1.7)*7.)); }
  else if(W>.015&&m!=23&&m!=27){ vec2 q=vec2(p.x*5.+p.z*4.,p.y*9.+p.x*2.); float n=vn(q*1.9),n2=vn(q*6.+5.); vec2 g=vec2(vn(q*1.9+vec2(.3,0.))-n,vn(q*1.9+vec2(0.,.3))-n)/.3; s.n=normalize(s.n+vec3(g.x*.7,g.y,-g.x*.7)*min(W*1.3,.8));
    if(m==20||m==32){ float st=vn(vec2(p.y*42.,p.z*2.6+p.x*3.)), k=smoothstep(.60,.70,n*.42+st*.38+W*.5)*smoothstep(.015,.08,W); vec3 under=vec3(.115,.11,.105)*(.55+.9*n2); if(((b>>21)&1)==1){ k*=.55*smoothstep(.52,.72,vn(p.zy*vec2(2.2,3.4)+p.x)); under=mix(s.alb*.4,vec3(.07,.032,.014),.45+.4*n2); } s.alb=mix(s.alb,under,k); s.rough=mix(max(s.rough,.05+.22*W),.4,k); s.metal=mix(s.metal,.7,k*(((b>>21)&1)==1?0.:1.)); } }
  if(burn>0.){ float k=clamp(burn*1.7-.7*vn(p.xz*5.+p.y*4.),0.,1.); s.alb=mix(s.alb,vec3(.013,.012,.011),k); s.rough=mix(s.rough,.8,k); s.metal*=1.-k; s.emi*=1.-min(1.,burn*1.4); } }
// ---------- 玩家塗裝 ----------
// uLivA：副色 rgb、w 圖案；uLivF：質感（0 亮面、1 金屬漆、2 消光、3 鏡面鉻）。p 是未變形的車身座標（公尺）
uniform vec4 uLivA; uniform float uLivF;
void livery(inout Surf s,vec3 p){ int k=int(uLivA.w+.5); vec3 a=uLivA.rgb,b=s.alb; float x=abs(p.x),m=0.;
  if(uLivF<.5){ s.rough=.05; s.metal=.3; } else if(uLivF<1.5){ float f=h21(floor(p.xz*260.)+floor(p.y*260.)*7.); s.rough=.15; s.metal=.62; s.alb*=.82+.4*f; } else if(uLivF<2.5){ s.rough=.52; s.metal=.12; } else { s.rough=.025; s.metal=1.; s.alb=mix(vec3(.62),s.alb,.62); }
  vec3 A=uLivF>2.5?mix(vec3(.62),a,.62):a; float e=.006;
  if(k==1) m=(smoothstep(.24+e,.24-e,x)*smoothstep(.055-e,.055+e,x));
  else if(k==2){ float l=p.y-(.6+.05*p.z); m=smoothstep(e,-e,l); if(abs(l-.03)<.009) s.alb=vec3(.02); }
  else if(k==3) m=smoothstep(1.5,-1.7,p.z+(p.y-.6)*.7);
  else if(k==4){ vec3 q=floor(p*vec3(9.,9.,7.)); float n=.6*vn(q.xz*.33+q.y*.41+4.)+.4*h21(q.xz+q.y*17.); m=step(.52,n); if(n>.42&&n<.52){ s.alb=b*.35; } }
  else if(k==5){ vec2 g=(x>.8?p.zy:p.xz)*46.; vec2 c=floor(g); float w=mod(c.x+c.y,2.)<.5?fract(g.x):fract(g.y); s.alb=mix(vec3(.012),vec3(.05),w)+b*.05; s.rough=.12; s.metal=.35; m=smoothstep(.42+e,.42-e,p.y)+smoothstep(.02,.02-e,abs(x-.32)); }
  else if(k==6){ vec2 g=(p.y>.72&&x<.72?p.xz:vec2(p.y,p.z))*vec2(7.,4.); vec2 c=floor(g),f=fract(g); float q=h21(c+3.); float l=q<.42?abs(f.x-.5)/7.:(q<.7?abs(f.y-.5)/4.:(q<.84?min(abs(f.x-.5)/7.+step(f.y,.5),abs(f.y-.5)/4.+step(f.x,.5)):1.)); float o=q>.93?abs(length((f-.5)/vec2(7.,4.))-.03):1.; float t=smoothstep(.013,.006,min(l,o)); s.alb=mix(b,a,t); s.emi=a*t*1.6*(.35+.65*smoothstep(-.2,1.,sin(p.z*2.2+uTime*1.4))); }
  else if(k==7){ float u=p.z*.8+p.y*1.1,f=abs(fract(u*2.4)-.5); m=smoothstep(.02,-.02,f-.36*smoothstep(1.1,-2.,p.z)); }
  else if(k==8){ vec2 g=vec2(p.z*2.1+p.y*1.4,(p.y+x*.8)*3.); vec2 c=floor(g),f=fract(g); float t=step(f.x,f.y),h=h21(c*2.+t+9.); m=step(h,smoothstep(1.6,-1.9,p.z)); s.alb=mix(s.alb,s.alb*(.55+.9*h),.7); A*=.6+.7*h; }
  else if(k==9){ float w=.5+.5*sin(dot(s.n,vec3(2.1,3.4,-1.7))*1.5+p.z*.75); m=smoothstep(.12,.88,w); s.metal=max(s.metal,.6); }
  else if(k==10){ float u=p.z+p.y*.9+.05*vn(p.yz*7.),d=1.; for(int i=0;i<4;i++){ float c=-.9+float(i)*.32; d=min(d,abs(u-c)-.055*smoothstep(.15,.5,p.y)*smoothstep(1.15,.8,p.y)); } float t=smoothstep(.004,-.004,d)*step(.5,x); s.alb=mix(s.alb,a*.3,t); s.emi=a*t*1.8; }
  else if(k==11){ vec2 c=floor(vec2(x>.72&&p.y<.95?p.y:p.x,p.z)/.13); m=mod(c.x+c.y,2.)*smoothstep(.1,-.1,p.z+.35-.3*h21(c)); }
  s.alb=mix(s.alb,A,clamp(m,0.,1.)); }
// 貨車側面的廣告螢幕：四則廣告輪播＋底部跑馬燈；每台車的節奏不同
vec3 adScreen(vec3 p,vec3 col,float fw){ bool big=abs(p.x)>1.16; vec2 c=big?vec2(-.7,2.2):vec2(-1.15,1.85),hs=big?vec2(1.78,.83):vec2(1.65,.75); vec2 f=vec2((p.x>0.?-1.:1.)*(p.z-c.x),p.y-c.y)/hs*.5+.5; if(f.x<0.||f.x>1.||f.y<0.||f.y>1.) return vec3(0.);
  float sd=h11(dot(col,vec3(37.,91.,53.))+3.),q=uTime/6.5+sd*20.,t=smoothstep(.9,1.,fract(q)); int k=int(floor(q)); float x=f.x+t; if(x>1.){ x-=1.; k++; } float W=hs.x*2.,H=hs.y*2.; vec3 e;
  if(f.y>.17){ vec2 g=vec2(x,(f.y-.17)/.83); g=.5+(g-.5)*(.95-.05*cos(fract(q)*PI)); e=tileTex(8+k%4,g,log2(max(fw/W*1024.,1.))); e*=1.+.5*exp(-pow((f.x+f.y*.25-fract(uTime*.16+sd)*2.2)*9.,2.)); } // 偶爾掃過的亮帶
  else { float w=.17*H*4.,s=f.x*W/w+uTime*.32; e=tileTex(28+int(mod(floor(s)+floor(sd*16.),16.)),vec2(fract(s),f.y/.17),log2(max(fw/w*512.,1.)))*1.2+vec3(.004,.012,.016); }
  vec2 g=abs(fract(vec2(p.z,p.y)*42.)-.5); e*=mix(1.,1.3*smoothstep(.5,.25,max(g.x,g.y)),smoothstep(.012,.003,fw)); return e; }
vec3 gVl=vec3(0.); // 車身座標的視線方向；只有直接看到的車才有，倒影裡是 0
// 公車與列車的車廂：視線穿過玻璃後，依序碰到近側座位、扶手、站著的人、遠側座位，最後是車廂的六個面
vec3 busIn(vec3 p,vec3 d,float hs,float fw){
  float W=abs(p.x)-.03,sx=p.x<0.?-1.:1.; bool tr=W>1.35; float fl=tr?.55:.62,ce=tr?3.05:2.84,zl=tr?9.4:4.85; d.x=-sx*max(abs(d.x),.03); d.yz+=vec2(1e-4); vec3 o=vec3(sx*W,p.yz);
  vec3 lt=mix(vec3(1.,.80,.56),vec3(.80,.92,1.),step(.45,hs)); vec3 tm=(vec3(-sx*W,d.y>0.?ce:fl,d.z>0.?zl:-zl)-o)/d; float t=min(tm.x,min(tm.y,tm.z)); vec3 q=o+d*t,c;
  if(t==tm.y){ if(d.y>0.){ float a=abs(abs(q.x)-.52); c=lt*(.10+2.6*smoothstep(.085,.06,a)*step(.06,abs(fract(q.z/2.4)-.5)*2.)); } else c=vec3(.05,.052,.058)*(.7+.6*step(.5,fract(q.x*2.5))); }
  else if(t==tm.x){ float g=fract((q.z+4.7)/1.2),w=step(1.34,q.y)*step(q.y,2.44)*step(.06,g); vec2 id=floor(vec2(q.z*1.7,q.y*3.1)); c=mix(vec3(.17,.175,.19)*lt,vec3(.012,.012,.02)+.16*tint(h21(id+3.))*step(.78,h21(id)),w); if(q.y>2.5) c=mix(c,tint(h11(floor(q.z*.9)+hs*9.))*.42,step(.12,fract(q.z*.9))*step(q.y,2.76)); }
  else c=vec3(.13,.135,.15)*lt;
  c*=.55+.45*smoothstep(fl,ce,q.y); if(fw>.09) return c;
  float cov=1.; vec3 acc=vec3(0.);
  for(int i=0;i<4;i++){ float X=i==0?sx*(W-.42):i==1?sx*.30:i==2?-sx*.05:-sx*(W-.42), tl=(X-o.x)/d.x; if(tl>t||tl<0.) continue; vec3 s=o+d*tl; if(s.y<fl||s.y>ce) continue; float y=s.y-fl,a=0.; vec3 k=vec3(0.),sh=lt*(.35+.5*smoothstep(0.,2.,y));
    if(i==1){ a=step(abs(fract(s.z/1.7+.2)-.5)*1.7,.017)+step(abs(y-2.0),.016); k=vec3(.95,.62,.05)*.75; }
    else if(i==2){ float id=floor(s.z/1.5),r=h21(vec2(id,hs*77.)); if(r>.62){ float z=(fract(s.z/1.5)-.5)*1.5; float hd=length((vec2(z,y-1.62))*vec2(1.15,.9)),bd=length(max(abs(vec2(z,y-.98))-vec2(.13,.40),0.))-.09; a=step(min(hd-.105,bd),0.); k=hd<.105?vec3(.20,.13,.10):mix(vec3(.05),tint(fract(r*31.))*.16,step(.5,fract(r*57.))); if(y<.72) k=vec3(.022,.024,.032); } }
    else { float P=.88,id=floor(s.z/P),z=fract(s.z/P)*P,r=h21(vec2(id,hs*41.+float(i))); float seat=max(step(z,.11)*step(y,1.16),step(z,.52)*step(.34,y)*step(y,.48)); a=seat; k=(tr?vec3(.05,.16,.2):vec3(.10,.03,.045))*(z<.11?.9:1.4); if(z<.11&&y>1.09) k=vec3(.95,.62,.05)*.6;
      if(r>.42){ float hd=length(vec2(z-.27,y-1.24)*vec2(1.1,.92)),bd=length(max(abs(vec2(z-.27,y-.80))-vec2(.09,.22),0.))-.11; if(min(hd-.11,bd)<0.){ a=1.; k=hd<.11?(fract(r*91.)>.5?vec3(.21,.14,.10):vec3(.028,.022,.02)):mix(vec3(.05,.055,.07),tint(fract(r*17.))*.22,step(.55,fract(r*73.))); } if(fract(r*133.)>.6&&length(vec2(z-.46,y-1.0))<.045){ a=1.; k=vec3(.45,.75,1.)*1.6; } } }
    a=min(a,1.); acc+=cov*a*k*sh*1.5; cov*=1.-a; if(cov<.01) break; }
  return acc+cov*c; }
Surf surfCar(int mat, vec3 col, vec3 n, vec3 pl, float brake, float own, float fw){
  float siren=step(5.,brake); brake-=siren*10.; // 警笛開啟時實例的煞車值 +10
  if(mat>=48){ Surf q; q.n=n; q.emi=vec3(0.); q.metal=0.; q.alb=vec3(.02); q.rough=.3; float A=atan(pl.y,pl.z),r=length(pl.yz);
    if(mat==48){ vec2 g=(abs(n.y)>.6?pl.xz:vec2(pl.y,pl.z+pl.x))*95.; vec2 c=floor(g); float t=step(mod(c.x-c.y,4.),1.5),f=t>.5?fract(g.x):fract(g.y),k=smoothstep(.012,.003,fw); q.alb=vec3(mix(.022,mix(.009,.042,t)*(.6+.8*sin(f*PI)),k)); q.rough=.09; q.metal=.12; } // 斜紋碳纖維，外層亮光漆
    else if(mat==49){ vec2 g=(abs(pl.z)>1.9?pl.xy:pl.zy)*vec2(46.,53.); g.x+=.5*mod(floor(g.y),2.); vec2 f=abs(fract(g)-.5); float e=smoothstep(.3,.42,max(f.x,f.y*.9+f.x*.25)),k=smoothstep(.02,.006,fw); q.alb=vec3(mix(.012,mix(.002,.06,e),k)); q.rough=.35; q.metal=.5*e; } // 蜂巢網
    else if(mat==50){ float h=smoothstep(.0042,.0032,length(vec2(fract(A*5.7296+r*22.)-.5,0.)*r/5.7296*vec2(1.,0.)+vec2(0.,(fract(r*42.)-.5)/42.))); q.metal=1.; q.alb=vec3(.34,.33,.32)*(.8+.2*sin(r*2600.*step(fw,.002)))*(1.-.9*h*smoothstep(.006,.002,fw)); q.rough=.24; }
    else if(mat==51||mat==54){ q.alb=mod(floor(own+.5),2.)>.5?max(uLivA.rgb,vec3(.06))*.8:vec3(.55,.03,.03); q.rough=.2; q.metal=mat==54?.7:.1; }
    else if(mat==52){ float s=abs(pl.x)>.1?A*13.4+pl.x*20.:A*9.55+abs(pl.x)*26.; float g=smoothstep(.12,.06,abs(fract(s)-.5))*smoothstep(.02,.005,fw); q.alb=vec3(.013)*(1.-.75*g); q.rough=.7; }
    else { q.alb=vec3(.05,.052,.058); q.rough=.2; q.metal=.9; }
    return q; }
  if(mat>=30){ Surf q; q.n=n; q.metal=0.; q.emi=vec3(0.); q.rough=.3; q.alb=vec3(.02);
    if(mat==32){ q.alb=vec3(.46,.47,.5); q.rough=.12; q.metal=.05; } else if(mat==34){ q.emi=vec3(1.,.3,.02)*3.2; } else if(mat==35){ q.rough=.12; q.emi=adScreen(pl,col,fw)*2.6; }
    else if(mat==33){ vec2 g=vec2(pl.x*32.,pl.y*24.); vec2 f=fract(g)-.5; float k=step(.32,h21(floor(g*vec2(1.,2.))+3.))*step(abs(f.x),.34)*step(abs(pl.x),.13); q.alb=mix(vec3(.5,.46,.3),vec3(.03),k); q.emi=q.alb*.35; }
    else { float w=.5+.5*sin(uTime*9.4248+(mat==30?0.:PI)); w=smoothstep(.25,.85,w); vec3 c=mat==30?vec3(1.,.02,.03):vec3(.03,.16,1.); q.emi=c*mix(.35,1.5+15.*w,siren); } // 紅藍 1.5Hz 平滑交替
    return q; }
  Surf s; s.n=n; s.alb=col; s.rough=.5; s.metal=0.; s.emi=vec3(0.);
  if(mat==20){ s.rough=.04; s.metal=.42; s.alb*=1.2; if(mod(floor(own+.5),2.)>.5) livery(s,pl); } else if(mat==21){ s.alb=vec3(.27,.30,.33); s.rough=.012; s.metal=1.; /* 鍍膜玻璃：正面也看得到約三成的倒影，斜看更亮 */ } else if(mat==22){ s.alb=vec3(.014); s.rough=.17; }
  else if(mat==23){ s.alb=vec3(.012); s.rough=.75; } else if(mat==24){ s.alb=vec3(.02); s.emi=vec3(.75,.92,1.)*11.; } else if(mat==25){ s.alb=vec3(.02,0.,0.); s.emi=vec3(1.,.012,.03)*(4.+12.*brake); }
  else if(mat==26){ s.alb=vec3(.42,.43,.46); s.rough=.16; s.metal=1.; } else if(mat==27){ s.alb=vec3(.01); s.emi=(mod(floor(own+.5),2.)>.5?max(uLivA.rgb,vec3(.015)):col)*7.; } else if(mat==28){ s.alb=vec3(.17,.19,.21); s.rough=.015; s.metal=1.; float hs=h11(dot(col,vec3(37.,91.,53.))); s.emi=dot(gVl,gVl)>.1?busIn(pl,normalize(gVl),hs,fw)*1.05:mix(vec3(1.,.80,.56),vec3(.80,.92,1.),step(.45,hs))*(.16+.4*smoothstep(1.4,2.5,pl.y)); } else if(mat==29){ s.alb=vec3(.02); s.emi=vec3(.1,.55,1.)*9.; }
  return s; }

vec3 sky(vec3 d){
  float y=max(d.y,0.); vec3 c=mix(vec3(.092,.038,.064),vec3(.010,.015,.031),pow(y,.38)); c+=vec3(.15,.05,.028)*exp(-y*9.);
  if(uLit.w>0.){ float mu=max(dot(d,uSun.xyz),0.); c=mix(c,mix(uSkyH,uSkyZ,pow(y,.36))+uSunC*(.02*pow(mu,5.)+.10*pow(mu,40.)+.22*pow(mu,400.)),uLit.w); }
  if(d.y>.02){ vec2 p=d.xz/(d.y+.12); float n=fbm(p*.9+uTime*.006); float cl=smoothstep(.35,.8,n); c=mix(c,mix(vec3(.072,.043,.066),uSkyC,uLit.w)*(.35+n),cl*mix(.8,.62,uLit.w)); }
  float az=atan(d.z,d.x); for(int i=0;i<2;i++){ float f=i==0?26.:44.; float a=az*f/PI*2.; float id=floor(a), hh=h11(id*1.7+float(i)*31.); float ht=(i==0?.1:.045)+hh*hh*(i==0?.2:.16); if(d.y<ht&&d.y>-.1){ vec3 b=vec3(.022,.016,.03); vec2 w=vec2(fract(a)*9.,d.y*170.); float l=h21(floor(w)+id*13.); b+=step(.8,l)*tint(fract(l*31.))*.22*uLit.y*step(.12,fract(w.y))*step(.15,fract(w.x)); b=mix(b,mix(vec3(.12,.05,.07),uSkyH*.82,uLit.w),(i==0?.62:.38)+uLit.w*.2); c=b; } }
  return c; }
`;

export const TRACE = /* glsl */ `
precision highp usampler2D;
uniform usampler2D tNodes,tMNodes,tGrid; uniform vec4 uGrid; uniform sampler2D tPrims,tMTris,tInst,tSky; uniform vec3 uBO,uBI; uniform vec4 uTyQ[32]; uniform vec4 uCarS[24]; uniform int uNodes; uniform int uRtN; uniform vec4 uType[16]; uniform vec4 uKoi[24],uKoiL[8]; uniform int uKoiN; uniform vec4 uPpl[20]; uniform int uPplN;
vec4 fx(sampler2D t,int i){ return texelFetch(t,ivec2(i&2047,i>>11),0); }
uvec4 fu(usampler2D t,int i){ return texelFetch(t,ivec2(i&2047,i>>11),0); }
// 預烤的天空（每幾幀更新）：只給模糊的環境項與漫反射光線用，鏡面反射直接看到的天空仍逐像素計算
vec3 skyE(vec3 d){ return textureLod(tSky,vec2(atan(d.z,d.x)*.15915494+.5,sqrt(max(d.y,0.))),0.).rgb; }
struct Hit{ float t; int prim; int inst; int tri; vec3 n; vec3 pl; };
// 地底往上的光線會不會被地面擋住（地面是平面，不在加速結構裡）
bool roofed(vec3 o,vec3 d){ if(o.y>-.05||d.y<=0.) return false; vec2 q=o.xz-d.xz*(o.y/d.y); return q.y>=WATER_Z&&!hole(q); }
// 太陽直射：回傳沒被遮住時的照度；ray=false 表示已有結論，不必射線。高度圖確定在大樓陰影裡就省下一條光線
vec3 sunK(vec3 o,vec3 n,float dist,out bool ray){ ray=false; if(uSun.w<.5) return vec3(0.); vec3 c=uSunC*max(dot(n,uSun.xyz),0.); if(c.r<.02||roofed(o,uSun.xyz)) return vec3(0.); vec2 u=o.xz/VSIZE+.5, e=vec2(4./VSIZE,-4./VSIZE);
  if(o.y>-.5&&o.y<min(min(textureLod(tSun,u+e.xx,0.).b,textureLod(tSun,u+e.xy,0.).b),min(textureLod(tSun,u+e.yx,0.).b,textureLod(tSun,u+e.yy,0.).b))-2.5) return vec3(0.);
  if(uWall<.5&&dist>110.) return c*sunVis(o+vec3(n.x*3.5,.3,n.z*3.5)); ray=true; return c; } // 低畫質：遠處只查高度圖

// 城市：xz 平面 30 公尺格子 + 每格一棵無堆疊 BVH（8 個方向各有一份近似由近到遠的順序）。
// 換格與走訪節點共用同一個迴圈，相鄰像素才不會互相等待
bool traceCity(vec3 ro, vec3 rd, inout Hit h, bool any, int maxS){
  vec3 inv=1./(rd+vec3(equal(rd,vec3(0.)))*1e-7); int base=((rd.x<0.?1:0)+(rd.y<0.?2:0)+(rd.z<0.?4:0))*uNodes; int i=0,en=0; bool got=false; vec3 qo=(ro-uBO)*uBI, qi=inv/uBI; // 光線轉進量化格座標，節點不必解碼回世界座標
  vec2 g=(ro.xz-uBO.xz)/uGrid.z; ivec2 c=ivec2(floor(g)), sg=ivec2(inv.x<0.?-1:1,inv.z<0.?-1:1), dim=ivec2(uGrid.xy); vec2 nx=(vec2(c+max(sg,0))-g)*uGrid.z*inv.xz, dl=abs(uGrid.z*inv.xz); float te=0.;
  for(int s=0;s<maxS;s++){
    if(i>=en){ if(te>=h.t||c.x<0||c.y<0||c.x>=dim.x||c.y>=dim.y) break; uvec4 k=texelFetch(tGrid,c,0); float tx=min(nx.x,nx.y); if(min(ro.y+rd.y*te,ro.y+rd.y*min(tx,h.t))<=uintBitsToFloat(k.z)){ i=int(k.x); en=int(k.y); } te=tx; if(nx.x<nx.y){ c.x+=sg.x; nx.x+=dl.x; } else { c.y+=sg.y; nx.y+=dl.y; } continue; }
    uvec4 w=fu(tNodes,base+i); bool leaf=w.w>=0x80000000u; vec3 t0=(vec3(w.xyz&65535u)-qo)*qi,t1=(vec3(w.xyz>>16u)-qo)*qi, mn=min(t0,t1), mx=max(t0,t1);
    float tn=max(max(mn.x,mn.y),max(mn.z,0.)), tf=min(min(mx.x,mx.y),min(mx.z,h.t));
    if(tn>tf){ i=leaf?i+1:int(w.w); continue; }
    if(leaf){ int id=int(w.w&0x7fffffffu); vec4 pc=fx(tPrims,id*4), e=fx(tPrims,id*4+1), r=fx(tPrims,id*4+2); vec3 o=ro-pc.xyz, d=rd; o.xz=vec2(r.x*o.x-r.y*o.z,r.y*o.x+r.x*o.z); d.xz=vec2(r.x*d.x-r.y*d.z,r.y*d.x+r.x*d.z);
      if(r.z<.5||r.z>1.5){ float sh=r.z>1.5?r.z-4.:0.; o.y-=sh*o.z; d.y-=sh*d.z; vec3 iv=1./(d+vec3(equal(d,vec3(0.)))*1e-7), n0=-iv*o, k=abs(iv)*e.xyz, x1=n0-k, x2=n0+k; float ta=max(max(x1.x,x1.y),x1.z), tb=min(min(x2.x,x2.y),x2.z);
        if(ta<tb&&ta>1e-3&&ta<h.t){ if(any) return true; h.t=ta; h.prim=id; h.n=-sign(d)*vec3(ta==x1.x,ta==x1.y&&ta!=x1.x,ta==x1.z&&ta!=x1.x&&ta!=x1.y); if(h.n.y!=0.) h.n=normalize(vec3(0.,h.n.y,-h.n.y*sh)); h.pl=o+d*ta; got=true; } }
      else { float A=dot(d.xz,d.xz),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-e.x*e.x,D=B*B-A*C; float iy=1./(abs(d.y)<1e-7?1e-7:d.y); float y1=(-sign(iy)*e.y-o.y)*iy,y2=(sign(iy)*e.y-o.y)*iy;
        if(D>0.&&A>1e-9){ D=sqrt(D); float c1=(-B-D)/A,c2=(-B+D)/A; float ta=max(c1,y1),tb=min(c2,y2); if(ta<tb&&ta>1e-3&&ta<h.t){ if(any) return true; h.t=ta; h.prim=id; h.pl=o+d*ta; h.n=c1>y1?vec3(h.pl.x,0.,h.pl.z)/e.x:vec3(0.,-sign(d.y),0.); got=true; } } }
    } i++; }
  return got; }

// 行人：反射與影子裡用 11 顆膠囊加一把傘近似，資料在 tInst 第 640 列之後，每人 3 列
vec4 pt(int k,int i){ return texelFetch(tInst,ivec2(i&7,640+k*3+(i>>3)),0); }
vec3 pplN(int id,vec3 p){ int k=id/16,c=id&15; if(c==11) return normalize(p-pt(k,22).yzw); vec4 a=pt(k,c*2),b=pt(k,c*2+1); vec3 u=b.xyz-a.xyz; return normalize(p-a.xyz-u*clamp(dot(p-a.xyz,u)/max(dot(u,u),1e-6),0.,1.)); }
bool tracePpl(vec3 ro,vec3 rd,inout Hit h,bool any){ bool got=false;
  for(int k=0;k<uPplN;k++){ vec4 s=uPpl[k]; vec3 o=ro-s.xyz; float b=dot(o,rd),c=dot(o,o)-s.w*s.w; if(b*b<c||(b>0.&&c>0.)||-b-s.w>h.t) continue; if(dot(o.xz,o.xz)<.4&&o.y>-s.w+.2) continue; // 從自己身上射出的光線不打自己
    for(int i=0;i<11;i++){ vec4 A=pt(k,i*2),B=pt(k,i*2+1); vec3 ba=B.xyz-A.xyz,oa=ro-A.xyz; float r=A.w,bb=dot(ba,ba),bd=dot(ba,rd),bo=dot(ba,oa),rdo=dot(rd,oa),oo=dot(oa,oa),qa=bb-bd*bd,qb=bb*rdo-bo*bd,qc=bb*oo-bo*bo-r*r*bb,D=qb*qb-qa*qc,t=-1.;
      if(D>=0.&&qa>1e-7){ t=(-qb-sqrt(D))/qa; float y=bo+t*bd; if(y<=0.||y>=bb){ vec3 oc=y<=0.?oa:ro-B.xyz; float e=dot(rd,oc),f=e*e-dot(oc,oc)+r*r; t=f>0.?-e-sqrt(f):-1.; } }
      if(t>.02&&t<h.t){ if(any) return true; h.t=t; h.prim=-1; h.inst=31; h.tri=k*16+i; got=true; } }
    vec4 U=pt(k,22); if(U.x>.5){ vec3 oc=ro-U.yzw; float e=dot(rd,oc),f=e*e-dot(oc,oc)+.36; if(f>0.){ f=sqrt(f); float t=-e-f; if((ro+rd*t).y<U.z+.3) t=-e+f; if(t>.02&&t<h.t&&(ro+rd*t).y>U.z+.3){ if(any) return true; h.t=t; h.prim=-1; h.inst=31; h.tri=k*16+11; got=true; } } } }
  return got; }
Surf surfPpl(int id,vec3 p,vec3 n){ Surf s; int k=id/16,c=id&15; vec4 q=pt(k,23); float v=c==11?0.:pt(k,c*2+1).w; float m=v<.5?q.x:(v<1.5?q.y:q.z); vec3 a=vec3(mod(m,256.),mod(floor(m/256.),256.),floor(m/65536.))/255.; s.alb=c==11?vec3(.015):a*a; s.rough=.55; s.metal=0.; s.n=n; vec3 N=vec3[6](vec3(.05,.85,1.),vec3(1.,.08,.32),vec3(1.,.62,.05),vec3(.3,1.,.35),vec3(.65,.25,1.),vec3(.85,.9,1.))[int(q.w+.5)]; s.emi=vec3(0.);
  if(c==11){ float y=p.y-pt(k,22).z; s.emi=N*smoothstep(.335,.315,y)*1.2; } else if(c>6){ vec4 A=pt(k,c*2),B=pt(k,c*2+1); s.emi=N*.5*step(abs(length(p-B.xyz)-.09),.018); } return s; }

// 車輛：每輛是剛體實例，光線轉進局部空間後走三角形 BVH
bool traceCars(vec3 ro, vec3 rd, inout Hit h, bool any, int skip){
  bool got=false;
  for(int k=0;k<uRtN;k++){ if(k==skip) continue; vec4 sp=uCarS[k]; vec3 ce=ro-sp.xyz; float b=dot(ce,rd), c=dot(ce,ce)-sp.w*sp.w; if(b*b<c||(b>0.&&c>0.)||(-b-sp.w>h.t)) continue; // 包圍球放在 uniform：沒碰到的車不必讀貼圖
    vec4 m0=texelFetch(tInst,ivec2(0,k),0),m1=texelFetch(tInst,ivec2(1,k),0),m2=texelFetch(tInst,ivec2(2,k),0); vec4 q=texelFetch(tInst,ivec2(6,k),0); vec4 ty=uType[int(q.w+.5)]; vec4 ex=texelFetch(tInst,ivec2(7,k),0); int off=int(ex.y+.5); float t0m=c<0.&&ex.z+ex.w>.5?.45:1e-3;
    vec3 w=ro-vec3(m0.w,m1.w,m2.w);
    vec3 o=w.x*m0.xyz+w.y*m1.xyz+w.z*m2.xyz, d=rd.x*m0.xyz+rd.y*m1.xyz+rd.z*m2.xyz; vec3 inv=1./(d+vec3(equal(d,vec3(0.)))*1e-7); int base=int(ty.x), cnt=int(ty.y), i=0; int tq=int(q.w+.5)*2; vec3 qb=uTyQ[tq+1].xyz, qo=(o-uTyQ[tq].xyz)*qb, qi=inv/qb;
    for(int s=0;s<400;s++){ if(i>=cnt) break; uvec4 u=fu(tMNodes,base+i); bool leaf=u.w>=0x80000000u; vec3 t0=(vec3(u.xyz&65535u)-qo)*qi,t1=(vec3(u.xyz>>16u)-qo)*qi,mn=min(t0,t1),mx=max(t0,t1); float tn=max(max(mn.x,mn.y),max(mn.z,0.)),tf=min(min(mx.x,mx.y),min(mx.z,h.t)); if(tn>tf){ i=leaf?i+1:int(u.w); continue; }
      if(leaf){ int id=int(u.w&0x7fffffffu); vec4 v0=fx(tMTris,id*3); vec3 e1=fx(tMTris,id*3+1).xyz,e2=fx(tMTris,id*3+2).xyz; vec3 p=cross(d,e2); float det=dot(e1,p); if(abs(det)>1e-9){ float f=1./det; vec3 tv=o-v0.xyz; float uu=dot(tv,p)*f; vec3 qv=cross(tv,e1); float vv=dot(d,qv)*f, t=dot(e2,qv)*f; if(uu>=0.&&vv>=0.&&uu+vv<=1.&&t>t0m&&t<h.t&&(off<2||v0.w<99.5||((off>>(int(v0.w+.5)/100))&1)==0)){ if(any) return true; h.t=t; h.inst=k; h.tri=id; h.prim=-1; vec3 n=normalize(cross(e1,e2)); if(dot(n,d)>0.) n=-n; h.pl=o+d*t; h.n=vec3(dot(m0.xyz,n),dot(m1.xyz,n),dot(m2.xyz,n)); got=true; } } } i++; } }
  if(tracePpl(ro,rd,h,any)){ if(any) return true; h.n=pplN(h.tri,ro+rd*h.t); got=true; } return got; }

vec3 koiGlow(vec3 ro, vec3 rd, float tm){ vec3 c=vec3(0.); for(int i=0;i<uKoiN;i++){ vec3 o=ro-uKoi[i].xyz; float r=uKoi[i].w, b=dot(o,rd), q=r*r-(dot(o,o)-b*b); if(q>0.&&-b>0.&&-b<tm){ int g=i/6, j=i-g*6; vec4 kb=uKoiL[g*2+1]; float f=kb.w>.5?step(2.5,float(j)):float(j)*.2; c+=mix(uKoiL[g*2].rgb,kb.rgb,f)*q/(r*r)*(kb.w>.5?1.:.62+.38*sin((o.y-rd.y*b)*2.4))*exp(b*.0022); } } return c*2.4; }

// 對光線命中點著色。allEmi=false 時忽略已列入光源表的發光體（避免與直接光重複計算）
vec3 shade(vec3 ro, vec3 rd, Hit h, bool a, bool b, bool ground, bool allEmi, bool det, float cone, out float dist){
  vec3 kg=allEmi?koiGlow(ro,rd,h.t):vec3(0.);
  if(!a&&!b&&!ground){ dist=400.; if(uLit.w>0.&&roofed(ro,rd)) return vec3(0.); return (allEmi?sky(rd)+sunDisc(rd)*.45:skyE(rd)*(1.+uAmb.g*7.))+kg; } // 白天補強天空的漫射，陰影裡才看得到東西
  dist=h.t; vec3 p=ro+rd*h.t, n=h.n; float fw=h.t*cone+.002; Surf s;
  if(ground) s=surfGround(p.xz,fw,det);
  else if(b&&h.inst==31){ s=surfPpl(h.tri,p,h.n); if(!allEmi) s.emi*=.3; }
  else if(b){ vec4 q=texelFetch(tInst,ivec2(6,h.inst),0), q2=texelFetch(tInst,ivec2(7,h.inst),0); int mt=int(fx(tMTris,h.tri*3).w+.5)%100; s=surfCar(mt,q.rgb,h.n,h.pl,q2.x,q2.y,fw); if(q2.y>1.5||q2.z+q2.w>.5) wear(s,mt,h.pl,q2,dent(h.pl,int(q.w+.5),q2).w); if(!allEmi) s.emi*=.3; }
  else { vec4 c=fx(tPrims,h.prim*4),e=fx(tPrims,h.prim*4+1),r=fx(tPrims,h.prim*4+2),k=fx(tPrims,h.prim*4+3); vec3 vl=rd; vl.xz=vec2(r.x*rd.x-r.y*rd.z,r.y*rd.x+r.x*rd.z); int m=int(c.w+.5); s=surfPrim(m,h.pl,h.n,e.xyz,e.w,r.w,k.rgb,k.w,p,vl,fw,det,r.z>.5&&r.z<1.5); vec3 q=s.n; n=vec3(r.x*q.x+r.y*q.z,q.y,-r.y*q.x+r.x*q.z); if(!allEmi&&(m==6||m==7||m==10)) s.emi=vec3(0.); }
  vec3 E=volAt(p+n*2.5); vec3 L=s.emi+s.alb*(1.-s.metal)*E*1.15; 
  vec3 r=reflect(rd,n); float fr=pow(1.-clamp(-dot(rd,n),0.,1.),5.); L+=(mix(vec3(.04),s.alb,s.metal)+fr*(1.-s.rough)*.6)*mix(volAt(p+r*14.),skyE(vec3(r.x,abs(r.y),r.z))*(uLit.w>0.?skyVis(p,1.):1.),.35)*.8;
  if(uSun.w>.5) L+=s.alb*(1.-s.metal)*uSunC*(max(dot(n,uSun.xyz),0.)*sunVis(p+vec3(n.x*3.5,.5,n.z*3.5)));
  float f=exp(-h.t*.0032); return L*f+(uLit.w>0.?fogC(p):uFogCol)*(1.-f)*.6+kg; }
`;
