// 擬真模式每一款車：和對應真車的公開數據比（0→100、極速、100→0、定圓側向）
import {V} from './base.mjs';
const D=await import(process.argv[2]+'/src/dynamics.js');
const DT=1/60,mk=(kind,v0=0)=>{const p=new V.Player({push:()=>null});p.sim=true;p.kind=kind;p.x=-240;p.z=-100;p.yaw=0;p.vz=v0;const C=D.specOf(kind);p.mul={engine:C.base[0],top:C.base[1],grip:C.base[2],nitro:1,armor:1}/* 遊戲裡沒買升級時 pl.mul 就是車款加成 */;return p};
const run=(p,t,inp,f)=>{for(let i=0;i<Math.round(t*60);i++){p.x=-240;p.z=-100;if(p.rig){p.rig.x=p.x;p.rig.zz=p.z}p.boost=0;p.step(DT,{steer:0,throttle:0,hand:false,boost:false,...inp});if(f?.((i+1)/60)===false)break}return p},v=p=>Math.hypot(p.vx,p.vz);
const beta=p=>Math.abs(Math.atan2(-(p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw)),p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw)));
export function measure(k){const o={};{const p=mk(k);run(p,40,{throttle:1},t=>{if(v(p)>=100/3.6){o.a100=+t.toFixed(1);return false}})}{const p=mk(k,30);run(p,70,{throttle:1});o.top=Math.round(v(p)*3.6)}
{const from=Math.min(100,o.top-2),p=mk(k,from/3.6);run(p,.4,{});p.vz=from/3.6;let d=0;run(p,25,{throttle:-1},()=>{d+=v(p)*DT;return v(p)>.3});o.stop=Math.round(d*(100/from)**2)}
{let best=0;const sp=Math.min(27,o.top/3.6*.7);for(let s=.15;s<=1.001;s+=.085){const p=mk(k,sp);let sum=0,n=0;run(p,4,{steer:s,throttle:.35},t=>{const f=v(p);if(f>sp){p.vx*=sp/f;p.vz*=sp/f}if(t>3){sum+=Math.abs(p.yr)*v(p)/9.81;n++}});if(beta(p)<.22)best=Math.max(best,sum/n)}o.g=+best.toFixed(2)}return o}
// [車種, 名稱, 0→100 秒, 極速公里, 100→0 公尺, 側向 g]
const T=[[0,'超跑',[2.6,3.5],[320,350],[28,36],[1.1,1.5]],[7,'肌肉車',[3.3,4.4],[295,325],[33,41],[.85,1.1]],[8,'豪華跑車',[3.2,4.3],[290,315],[31,39],[.95,1.2]],[9,'越野車',[5.2,7],[165,185],[38,48],[.65,.9]],[10,'復古後驅',[7.5,10],[180,205],[37,46],[.78,1]],[11,'賽道原型',[2,3],[320,365],[20,30],[1.7,2.9]],[1,'房車',[7.5,10],[200,212],[36,46],[.8,1.02]],[2,'廂型車',[11,16],[150,165],[39,50],[.65,.92]],[5,'警車',[5,7],[210,228],[34,44],[.82,1.05]],[13,'電動計程車',[4.3,6],[190,202],[36,46],[.8,1.02]],[6,'卡車',[0,0],[85,92],[48,75],[.4,.75]],[14,'公車',[0,0],[80,87],[45,70],[.45,.8]]];
let bad=0;for(const [k,n,a,top,st,g] of T){const m=measure(k),miss=[];const inr=(x,r)=>x>=r[0]&&x<=r[1];if(a[1]&&!inr(m.a100??99,a))miss.push('加速');if(!inr(m.top,top))miss.push('極速');if(!inr(m.stop,st))miss.push('煞車');if(!inr(m.g,g))miss.push('過彎');if(miss.length)bad++;console.log(miss.length?'FAIL':'OK',n,JSON.stringify(m),miss.join())}
console.log('失敗',bad);process.exit(bad?1:0);
