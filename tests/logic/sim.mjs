// 擬真操控：加速、煞車、過彎、甩尾、重心轉移、懸吊、低速停得住、街機不受影響
import {V,C,solids} from './base.mjs';
const R=process.argv[2];let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};const D=await import(R+'/src/dynamics.js');
const mk=(sim=true)=>{const p=new V.Player({push:()=>null});p.sim=sim;p.x=-240;p.z=-100;p.yaw=0;return p};const DT=1/60;
const run=(p,t,inp,f)=>{for(let i=0;i<t*60;i++){p.x=-240;p.z=-100;if(p.rig){p.rig.x=p.x;p.rig.zz=p.z}p.step(DT,{steer:0,throttle:0,hand:false,boost:false,...inp});f?.(i/60,p)}return p};
const v=p=>Math.hypot(p.vx,p.vz),r2=x=>+x.toFixed(2),finite=p=>[p.vx,p.vz,p.yaw,p.pitch,p.roll,p.x,p.y].every(Number.isFinite);
let p=mk(),t100=0,squat=0;run(p,4,{throttle:1},(t)=>{if(!t100&&v(p)>27.8)t100=t;squat=Math.min(squat,p.pitch)});ok('0 到 100 約 2～4.5 秒',t100>1.8&&t100<4.5,r2(t100));ok('加速時車頭抬起',squat<-0.008,r2(squat*57.3));ok('加速直直走',Math.abs(p.yaw)<0.02,p.yaw);
run(p,14,{throttle:1});const top=v(p);ok('極速約 200～240 公里',top*3.6>195&&top*3.6<250,r2(top*3.6));
let dive=0,t0=v(p),ts=0;run(p,5,{throttle:-1},(t)=>{dive=Math.max(dive,p.pitch);if(!ts&&v(p)<1)ts=t});ok('煞停：減速 1.3～2.6 g、車頭下沉',ts>0&&t0/ts/9.81>1.2&&t0/ts/9.81<2.7&&dive>0.01,[r2(t0/ts/9.81),r2(dive*57.3)]);
p=mk();run(p,6,{});ok('放著不動完全停住',v(p)<0.01&&Math.abs(p.yaw)<1e-3&&Math.abs(p.pitch)<0.002,[v(p),p.pitch]);
p=mk();run(p,5,{throttle:-1});ok('可以倒車',p.speed<-5&&p.speed>-16,r2(p.speed));
// 過彎
const corner=(s,hold)=>{const p=mk();p.vz=30;let g=0,roll=0,out=null;run(p,3,{steer:s,throttle:hold},()=>{g=Math.max(g,Math.abs(p.yr)*v(p)/9.81);roll=Math.abs(p.roll)>Math.abs(roll)?p.roll:roll});return{p,g,roll,beta:Math.abs(Math.atan2(p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw),p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw)))}};
const a=corner(1,.35),b=corner(-1,.35);ok('滿舵過彎 1.2～2.3 g，不打轉',a.g>1.2&&a.g<2.4&&a.beta<0.35,[r2(a.g),r2(a.beta)]);ok('左右對稱',Math.abs(a.p.yaw+b.p.yaw)<0.05,[r2(a.p.yaw),r2(b.p.yaw)]);ok('車身往彎外側傾，左右相反',a.roll*b.roll<0&&Math.abs(a.roll)>0.015&&a.roll>0,[r2(a.roll*57.3),r2(b.roll*57.3)]);
ok('彎中外側輪荷重大',(()=>{const L=a.p.rig.load;return L[0]+L[2]>(L[1]+L[3])*1.25})(),a.p.rig.load.map(Math.round));
// 手煞甩尾
p=mk();p.vz=28;let mb=0,ms=0;run(p,.9,{steer:1,hand:true,throttle:1},()=>{ms=Math.max(ms,p.slip);mb=Math.max(mb,p.dr)});ok('手煞＋方向甩得出去、算得到分',ms>6&&mb>0.5,[r2(ms),r2(mb)]);run(p,2.5,{throttle:.3});ok('放開後自己救得回來',p.slip<1.5&&Math.abs(p.yr)<0.3,[r2(p.slip),r2(p.yr)]);
p=mk();p.vz=28;run(p,8,{steer:1,hand:true,throttle:1});ok('一直拉著也不會爆掉',finite(p)&&Math.abs(p.yr)<6,[r2(p.yr),r2(v(p))]);
// 掉幀與亂按
{const p=mk();let sd=7,rnd=()=>(sd=sd*16807%2147483647)/2147483647,okk=true,i2={};for(let i=0;i<6000;i++){if(i%20===0)i2={steer:rnd()*2-1,throttle:rnd()*2-1,hand:rnd()<.25,boost:rnd()<.2,wet:rnd()};p.x=-240;p.z=-100;if(p.rig){p.rig.x=p.x;p.rig.zz=p.z}p.step(rnd()<.05?.05:1/60,i2);if(!finite(p)||v(p)>100||Math.abs(p.roll)>0.3||Math.abs(p.pitch)>0.3){okk=[i,v(p),p.roll,p.pitch];break}}ok('亂按與掉幀 6000 步不會爆掉',okk===true,okk)}
{const p=mk();p.vz=15;p.x=-240;let t=performance.now();for(let i=0;i<600;i++)p.step(DT,{steer:.2,throttle:.5});const ms=(performance.now()-t)/600;ok('每幀計算很快',ms<1,r2(ms))}
{const p=mk(false);p.vz=30;run(p,1,{steer:1,throttle:1});ok('街機模式沒有懸吊狀態',!p.rig&&!p.heave&&Math.abs(p.yr)>0.5,[r2(p.yr)])}
console.log('失敗',bad);process.exit(bad?1:0);
