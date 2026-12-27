// 最後的抉擇：選好就只認那一個；路過、或一開始就停在別的地方都不算
import {make,step} from './base.mjs';let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};
const go=(aim,at)=>{const g=make(),S=g.story;S.s.i=S.steps.findIndex(m=>m.id==='s10');S.s.called=true;S.unlock();g.gigs.foot={own:null};const m=S.steps[S.s.i],W=Object.fromEntries(m.ways.map(w=>[w.id,w]));const put=(q)=>{Object.assign(g.pl,{x:q.x,z:q.z,y:q.y||0,on:null,vx:0,vz:0,speed:0,yaw:0});g.dead=0;g.health=1};put(at?W[at].pts[0]:{x:0,z:-60});g.begin('s10');step(g,20);if(aim)S.aim(m.ways.findIndex(w=>w.id===aim));return{g,put,W}};
{const{g,put,W}=go('free');put(W.back.pts[0]);step(g,120);ok('選電塔，停在 VANTA 不會結束',!!g.cur&&!g.cur.way,g.cur?.way?.id);put(W.stay.pts[0]);step(g,30);ok('經過外環也不算',!!g.cur&&!g.cur.way,0);put(W.free.pts[0]);step(g,5);ok('到選好的地方才算',g.cur?.way?.id==='free',g.cur?.way?.id)}
{const{g}=go(null,'back');step(g,300);ok('一開始就停在 VANTA 不會直接結束',!!g.cur&&!g.cur.way,g.cur?.way?.id);g.story.aim(g.cur.open.findIndex(w=>w.id==='back'));step(g,5);ok('在那裡選它就算',!g.cur||g.cur.way?.id==='back',0)}
{const{g,put,W}=go(null);put(W.back.pts[0]);g.pl.vx=8;step(g,1);ok('沒選，開過去不算',!g.cur?.way&&!!g.cur,0);put(W.back.pts[0]);step(g,3);ok('沒選，停下來就算',!g.cur||g.cur.way?.id==='back',0)}
{const{g,put,W}=go('free');g.story.aim(g.cur.open.findIndex(w=>w.id==='stay'));put(W.stay.pts[0]);g.pl.vz=15;step(g,2);ok('路上改選還是可以，外環開過就算',g.cur?.way?.id==='stay',g.cur?.way?.id)}
console.log('失敗',bad);process.exit(bad?1:0);
