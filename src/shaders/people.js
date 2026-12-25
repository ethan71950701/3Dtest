// 行人著色器：每人一列骨頭矩陣（tPpl 這一幀、tPplP 上一幀），頂點在顯示卡上蒙皮
import { COMMON } from './scene.js';
export const PPL_SKIN = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
in vec4 aPos; in vec4 aNrm; in vec2 aUv; in vec4 aBone; in vec4 aW; in vec4 iA; uniform sampler2D tPpl,tPplP;
/* 每根骨頭三個像素；權重低於一點點的就不讀 */
void skin(sampler2D t,int k,out vec4 a,out vec4 b,out vec4 c){ a=b=c=vec4(0.); for(int i=0;i<4;i++){ float w=aW[i]; if(w<.004) continue; int x=int(aBone[i]+.5)*3; a+=texelFetch(t,ivec2(x,k),0)*w; b+=texelFetch(t,ivec2(x+1,k),0)*w; c+=texelFetch(t,ivec2(x+2,k),0)*w; } }
`;
export const PPL_VERT = PPL_SKIN + /* glsl */ `uniform mat4 uVPj,uVP,uPVP;
out vec3 vN,vWp,vB; out vec2 vUv; out float vAo; flat out int vK; flat out vec4 vI; out vec4 vCur,vPrev;
void main(){ int k=int(iA.x+.5), gr=int(aNrm.w+.5); float q=aPos.w<0.?aPos.w+65536.:aPos.w; vK=int(mod(q,256.)+.5); vAo=floor(q/256.)/255.; vUv=aUv; vI=iA; vB=aPos.xyz/16000.;
  if(gr>0&&(int(iA.y+.5)&gr)==0){ vN=vWp=vec3(0.); vCur=vPrev=vec4(0.); gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 p=vec4(vB,1.),a,b,c; skin(tPpl,k,a,b,c); vec3 w=vec3(dot(a,p),dot(b,p),dot(c,p)); vN=vec3(dot(a.xyz,aNrm.xyz),dot(b.xyz,aNrm.xyz),dot(c.xyz,aNrm.xyz)); vWp=w; vCur=uVP*vec4(w,1.); gl_Position=uVPj*vec4(w,1.);
  skin(tPplP,k,a,b,c); vPrev=uPVP*vec4(dot(a,p),dot(b,p),dot(c,p),1.); }`;
export const PPL_FRAG = COMMON + /* glsl */ `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
in vec3 vN,vWp,vB; in vec2 vUv; in float vAo; flat in int vK; flat in vec4 vI; in vec4 vCur,vPrev; uniform sampler2D tA,tN,tPpl; uniform vec3 uCam; uniform vec4 uKey; uniform float uLod; uniform int uFrame;
const vec3 NC[6]=vec3[6](vec3(.05,.85,1.),vec3(1.,.08,.32),vec3(1.,.62,.05),vec3(.3,1.,.35),vec3(.65,.25,1.),vec3(.85,.9,1.));
const vec3 TT[6]=vec3[6](vec3(1.),vec3(.62,.66,.75),vec3(1.25,1.05,.9),vec3(.75,.95,1.1),vec3(1.2,.85,.9),vec3(.8,.8,.72));
void main(){ vec3 V=normalize(uCam-vWp),N=normalize(vN); if(!gl_FrontFacing) N=-N; float sd=vI.z,dist=length(uCam-vWp); int md=int(vI.w+.5); bool umb=(md&4)!=0; vec3 c1=NC[int(sd*5.99)],c2=NC[int(fract(sd*7.3)*5.99)],e=vec3(0.),b; float r=.5,mt=0.,skin=0.,wet=umb?uRain*.15:uRain;
  if(vK<8){ vec4 t=texture(tA,vUv,log2(uLod)); if(vK==2){ float a=(t.a-.5)/max(fwidth(t.a),.08)+.5; if(a<.25+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy+float(uFrame&63)*5.588,vec2(.06711,.005837))))) discard; } /* 髮絲邊緣用抖動，交給 TAA 補平 */
    b=t.rgb*t.rgb*(.87+.13*t.rgb); vec3 m=texture(tN,vUv,log2(uLod)).xyz; r=m.z; float warm=b.r/max(b.b,.004);
    skin=vK==1?smoothstep(1.25,1.6,warm)*smoothstep(.02,.05,b.r):(vK==0&&(abs(vB.x)>.47||(vB.y>1.22&&abs(vB.x)<.11&&vB.z>.0))?smoothstep(1.5,1.9,warm)*smoothstep(.045,.09,b.r):0.);
    if(vK<2){ vec2 q=(m.xy*2.-1.)*smoothstep(26.,7.,dist); vec3 dx=dFdx(vWp),dy=dFdy(vWp); vec2 ux=dFdx(vUv),uy=dFdy(vUv); vec3 a=cross(dy,N),d=cross(N,dx),T=a*ux.x+d*uy.x,B=a*ux.y+d*uy.y; float k=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); N=normalize(N+(T*q.x-B*q.y)*k*1.15); }
    if(vK==0){ float glow=1.-t.a; b*=mix(TT[int(fract(sd*(vB.y>.95||abs(vB.x)>.24?3.7:5.9))*5.99)],vec3(1.),skin); if(glow>.04){ e=c1*glow*glow*2.1; b*=1.-glow; } }
    else if(vK==2||skin<.5){ b*=mix(vec3(1.),vec3(.35,.34,.38),step(.72,fract(sd*11.3))); } // 部分人的頭髮染深
    b*=skin>.5?1.2:1.55; b*=mix(1.,skin>.5?.95:.72,wet); r=mix(r,skin>.5?.3:r*.62,wet*(.45+.55*max(N.y,0.)));
    if(wet>.1&&dist<9.){ vec2 g=vB.xy*vec2(150.,110.)+vB.z*90.,q=fract(g)-.5; N=normalize(N+vec3(q.x,q.y,0.)*step(.9,h21(floor(g)))*smoothstep(.4,.1,length(q))*wet*.7*smoothstep(9.,4.,dist)); } }
  else if(vK==9){ b=vec3(.01); e=c1*1.6; } else if(vK==13){ b=vec3(.02); e=c2*1.5; } else if(vK==10){ b=vec3(.42); mt=1.; r=.28; } else if(vK==12){ b=mix(vec3(.012,.012,.015),c2*.05,.5); r=.32; e=b*volAt(vWp+vec3(0.,3.,0.))*.5; }
  else if(vK==11){ b=vec3(.004); r=.12; vec2 q=vec2(1.-vUv.x,vUv.y); float l=step(.35,fract(q.y*9.))*step(q.x,.35+.55*h11(floor(q.y*9.)+floor(sd*40.)+floor(uTime*.7)))*step(.08,q.x)*step(.06,q.y); e=mix(vec3(.10,.15,.22),mix(c1,vec3(.8,.9,1.),.5),l)*(q.y>.68&&q.y<.95?1.4:1.)*.9; }
  else if(vK==8){ b=vec3(.012); r=.13; } else { b=vec3(.022); r=.62; }
  float ao=mix(.3,1.,vAo),nv=max(dot(N,V),0.); b*=mix(.55,1.,vAo);
  if((md&3)!=0&&vK<3){ int k=int(vI.x+.5); vec3 L=vec3(texelFetch(tPpl,ivec2(126,k),0).w,texelFetch(tPpl,ivec2(127,k),0).w,texelFetch(tPpl,ivec2(128,k),0).w)-vWp; float d2=dot(L,L); e+=b*mix(c1,vec3(.7,.85,1.),.6)*max(dot(N,L)/sqrt(d2+1e-4)*.8+.2,0.)*.085/(d2+.03)*(md==2?.3:1.); } // 手機的光打在臉上
  if(uKey.w>.002){ vec3 L=uKey.xyz-vWp; float d2=dot(L,L); e+=b*vec3(1.,.8,.62)*max(dot(N,L)/sqrt(d2+1e-4)*.8+.2,0.)*uKey.w/(d2+.35)*smoothstep(4.,1.2,d2)*ao; } // 當面談話時補一盞柔光
  { vec3 E=volAt(vWp+N*3.+vec3(0.,.6,0.)); float k=pow(1.-nv,3.); e+=(E+vec3(.012,.018,.026))*k*(skin>.5?.65:1.4)*ao*(vK==2?.1:1.); e+=b*(E*3.1+vec3(.03,.031,.038))*(.7+.3*N.y)*ao*(skin>.5?1.5:1.); if(skin>.5) e+=b*vec3(1.,.32,.2)*volAt(vWp-N*2.+vec3(0.,.8,0.))*.4*ao; } // 霓虹在輪廓上的邊光；皮膚多一點透光的暖色
  o0=vec4(sqrt(clamp(b,0.,1.)),mt); o1=vec4(octE(N),clamp(r,.08,1.),1.); o2=vec4(min(e,vec3(60.)),1.); o3=vec4((vCur.xy/vCur.w-vPrev.xy/vPrev.w)*.5,vPrev.w,1.); }`;
