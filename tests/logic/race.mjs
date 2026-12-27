// 比賽：連輸兩次後對手放慢、倒數變長，完成後恢復；比賽中不增加通緝
import {make,step} from './base.mjs';
let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};
const g=make(),T=[];const e=g.onEvent;g.onEvent=(t,d)=>{T.push([t,d?.text]);e?.(t,d)};g.story.clear();g.story.wait=1e9;const m=g.missions.find(m=>m.id==='r1'),go=()=>{g.story.clear();if(g.cur)g.end();Object.assign(g.pl,{x:m.x,z:m.z,yaw:m.yaw,vx:0,vz:0,on:null});g.dead=0;g.begin('r1');return+g.rivals[0].skill.toFixed(2)};
const L=[go()];for(let i=0;i<6;i++){g.fail('測試');L.push(go())}
ok('輸一次不變',L[0]===m.skill&&L[1]===L[0],L);ok('第二次起放慢，有上限',L[2]<L[1]&&L[5]<L[2]&&L[6]===L[5]&&L[6]>=m.skill*.71,L);ok('會說明對手放慢',T.some(t=>/放慢/.test(t[1]||'')),0);
g.cur.count=0;g.pl.hold=false;g.rivals.forEach(r=>r.done=1);g.cur.t=1;step(g,2);ok('倒數變長',g.cur?.left>95,g.cur?.left);
g.pl.hold=false;g.crime(3,'撞到別人的車');g.setHeat(2);ok('比賽中不會被通緝',g.heatP===0,g.heatP);
g.complete(1,1,'');ok('跑完恢復難度',go()===m.skill,g.rivals[0].skill);g.end();g.pl.hold=false;g.crime(1.5,'撞到別人的車');ok('平常還是會被追',g.heatP>=1,g.heatP);console.log('失敗',bad);
