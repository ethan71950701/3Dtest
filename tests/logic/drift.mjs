// 甩尾任務：分數夠了就結束，不用等時間到；剩越多時間獎金越高
import {make,step} from './base.mjs';
let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};
const run=(at,score,cur)=>{const g=make(),L=[];const e=g.onEvent;g.onEvent=(t,d)=>{if(t==='complete'||t==='fail')L.push([t,d.reward,d.note||d.reason]);e?.(t,d)};g.story.clear();g.story.wait=1e9;const m=g.missions.find(m=>m.id==='f1');Object.assign(g.pl,{x:m.x,z:m.z,yaw:m.yaw,vx:0,vz:0});g.begin('f1');step(g,5);g.story.clear();const c=g.cur;c.t=at;c.score=score;g.dr={cur,t:1,idle:0,combo:1,base:cur};step(g,1);return{L,cur:!!g.cur}};
const a=run(20,2250,0),b=run(50,2250,0),c=run(20,2000,250),d=run(20,1500,300);
ok('分數夠了馬上完成',!a.cur&&a.L[0][0]==='complete'&&/剩/.test(a.L[0][2]),a);ok('剩越多時間獎金越高',a.L[0][1]>b.L[0][1],[a.L,b.L]);ok('正在甩的分數加起來夠也算',!c.cur&&c.L[0][0]==='complete',c);ok('不夠就繼續',d.cur&&!d.L.length,d);console.log('失敗',bad);
