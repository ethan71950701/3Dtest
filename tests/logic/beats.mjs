// 事件推進的任務（src/beats.js）與「重玩單一章節」：順序、保底、被打斷、不影響主線進度
import {W,S,make,step,tp,errs,G as GM} from './base.mjs';
const {STEPS}=S;let n=0,bad=0;const ok=(t,v,x='')=>{n++;if(!v){bad++;console.log(' ✗',t,JSON.stringify(x))}};
const ix=id=>STEPS.findIndex(m=>m.id===id),save=(i,o={})=>({money:9000,rep:0,best:{},up:{},story:{v:2,i,called:true,f:{},end:null,ends:[],log:[],...o}});
const begin=(g)=>{const m=g.missions[0];g.gigs.foot={own:null};tp(g,m);if(m.free)g.accept(m.id);step(g,3);return m};
const quiet=(g)=>{let k=0;while((g.story.busy||g.story.after)&&k++<4000){if(g.story.choice)g.story.answer(0);else g.story.skip();step(g)}};
const foot=(g)=>{const p=g.pl;g.gigs.foot.own={x:p.x,z:p.z,y:0,yaw:0};p.foot={h:0,hurt(){}};step(g,2)};
{const g=make(save(2)),m=begin(g),p=g.pl;ok('到起點自動開始',g.cur?.beat&&g.cur.m.id==='s3',g.state.objective);ok('目標是做事',/下車/.test(g.state.objective),g.state.objective);ok('不算步行委託',!g.cur.walk&&!g.tied);
 step(g,60*45);quiet(g);ok('一直不下車不會失敗',g.cur?.n===0);foot(g);ok('下車就往下',g.cur.n===1);
 step(g,60*20);quiet(g);step(g,5);ok('人載不到改用耳機講',g.cur.n===2,g.cur.n);const l=g.beats.lift;Object.assign(p,{x:l.x,z:l.z});p.foot.h=l.y1;step(g,2);ok('到空橋就往下',g.cur.n===3);
 p.foot.h=0;step(g,2);ok('半路跌回地面：叫你搭電梯回去',/搭電梯回到/.test(g.state.objective)&&Math.abs(g.state.target.x-l.x)<1,g.state.objective);p.foot.h=l.y1;Object.assign(p,{x:m.site.high.x,z:m.site.high.z});
 g.setHeat(1.2);step(g,2);ok('被通緝先甩開',/甩開/.test(g.state.objective));g.standDown(true);step(g,60*12);quiet(g);step(g,3);ok('談完有人靠近車',g.beats.step?.on==='thief',g.cur?.n);ok('選了會告訴她',g.story.s.f.told===1);
 step(g,30);Object.assign(p,{x:g.gigs.foot.own.x+2,z:g.gigs.foot.own.z});p.foot.h=0;step(g,3);ok('趕走他',g.beats.step?.on==='car');ok('動作快',g.cur.quick);const w=g.data.money;p.foot=null;step(g,3);ok('上車就完成',!g.cur&&g.story.s.i===3,g.state.objective);ok('酬勞加成',g.data.money-w===Math.round(500*1.25/10)*10||g.data.money-w>=600,g.data.money-w);
 ok('夜鶯回應你的選擇',(quiet(g),g.story.s.log.some(q=>q[1].includes('討厭的是，我相信你'))));}
{const g=make(save(2));begin(g);foot(g);ok('放棄',g.abort()&&!g.cur&&g.story.s.i===2&&!g.beats.guest)}
{const g=make(save(2));const m=begin(g);foot(g);g.cur.n=3;g.beats.next();ok('趕人那段',g.beats.step.on==='thief');g.pl.foot.h=60;quiet(g);g.gigs.foot.own.x+=30;g.pl.foot.h=60;step(g,2);ok('沒有人物時不會誤判',g.beats.step.on==='thief');g.pl.foot=null;step(g,2);ok('直接上車也算',!g.cur&&g.story.s.i===3)}
// 第 7 段：隧道四十秒
{const go=()=>{const g=make(save(ix('n1')));begin(g);return g},put=(g,s,v=20)=>{const a=W.at('low',s,-3);Object.assign(g.pl,{x:a.x,z:a.z,y:a.y,vx:a.tx*v,vz:a.tz*v,on:{id:'low',i:a.i}})};
 for(const cut of [false,true]){const g=go(),t=cut?'踩煞車':'沒踩';ok('隧道：先開進去',g.beats.step?.on==='in',g.state.objective);put(g,150);step(g,2);ok('進去開始倒數 '+t,g.beats.step.on==='hold'&&g.state.timeLeft>39);let s=150;for(let i=0;i<60*44&&g.beats.step.on==='hold';i++){put(g,Math.min(s+=20/60,940));if(cut&&i>600)g.pl.brake=1;step(g)}
  ok('往下走 '+t,g.beats.step.on==='foot'&&g.story.s.f.held===(cut?0:1),g.story.s.f.held);ok('沒有時限失敗 '+t,!!g.cur)}
 const g=go();put(g,150);step(g,2);put(g,300,60);step(g,150);ok('夜鶯收油門',Math.hypot(g.pl.vx,g.pl.vz)<=20.1,Math.hypot(g.pl.vx,g.pl.vz));put(g,500,0);const k=g.cur.k;step(g,120);ok('停著不倒數',g.cur.k===k);tp(g,{x:-240,z:140});step(g,3);ok('開出去會叫你回隧道',/開回隧道/.test(g.state.objective),g.state.objective)}
// 第 16 段：當誘餌
{const g=make(save(ix('n8')));begin(g);const see=v=>{g.met=99;g.lost=v?0:3;g.bust=0;g.health=1};ok('誘餌：開場兩星、不能下車',g.heatP>=2&&g.heatP<3&&g.tied&&g.beats.step.on==='lure',g.heatP);for(let i=0;i<600;i++){see(true);step(g)}const k=g.cur.k;ok('被看到才算',k>8,k);g.sight=()=>false;for(const c of g.cops)c.see=false;for(let i=0;i<240;i++){see(false);step(g)}ok('沒看到不算',g.cur.k-k<.5&&/跟丟/.test(g.state.objective),g.state.objective);
 delete g.sight;let i=0;for(;i<9000&&g.beats.step?.on==='lure';i++){see(true);step(g)}ok('撐滿換成甩掉，四星',g.beats.step?.on==='lose'&&g.heatP>=4&&!g.cur.soft,g.heatP);ok('跟丟過沒有加成',!g.cur.quick);g.lost=999;g.met=99;for(let j=0;j<600&&g.cur;j++){g.lost=999;for(const c of g.cops)c.see=false;step(g)}ok('甩掉就完成',!g.cur&&g.story.step.id==='n9',g.state.objective)}
// 重玩
for(const i of [6,STEPS.length])for(const called of [true,false]){const g=make(save(i,{called:i<STEPS.length&&called,f:{told:0,x_s3:1,more:1},end:i<STEPS.length?null:'free',ends:['free']})),s=g.story.s,F=JSON.stringify(s.f),t=`${i} ${called}`;step(g,3);ok('不能重玩還沒玩到的 '+t,i===STEPS.length||!g.story.replay('n3'));ok('不能重玩結局 '+t,!g.story.replay('s10'));
 ok('重玩 '+t,g.story.replay('s3')&&g.lead?.id==='s3');ok('同時只有一個主線 '+t,g.missions.filter(m=>m.story).length===1);const h=make((g.persist(),g.box.v));ok('重玩中關掉遊戲，進度還在 '+t,h.story.s.i===i&&h.story.s.called===s.called&&!h.story.re);
 begin(g);ok('開始 '+t,g.cur?.m.id==='s3');foot(g);g.story.s.f.told=1;g.cur.n=g.cur.m.beats.length-1;g.pl.foot=null;step(g,3);ok('完成不推進主線 '+t,!g.cur&&s.i===i&&!g.story.re&&s.called===(i<STEPS.length&&called),s.i);ok('答案還原 '+t,JSON.stringify(s.f)===F,s.f);ok('原本的主線回來 '+t,g.missions.filter(m=>m.story).map(m=>m.id).join()===(i<STEPS.length&&called?STEPS[i].id:''));quiet(g);ok('收尾台詞照這次的答案 '+t,s.log.some(q=>q[1].includes('討厭的是，我相信你')));
 ok('重玩後放棄 '+t,g.story.replay('s1')&&g.abort()&&!g.story.re&&s.i===i&&s.called===(i<STEPS.length&&called));ok('重玩途中失敗再來 '+t,g.story.replay('s6')&&(begin(g),g.cur?.m.id==='s6')&&(g.fail('測試'),step(g,2),g.story.re&&g.interact()&&g.cur?.m.id==='s6'));g.abort();ok('放棄還原 '+t,!g.story.re&&s.i===i)}
// 起點搬家不能擠到別的主線
{const g=make();const p=g.story.steps.map(m=>`${m.id}:${m.x|0},${m.z|0}`).join(' ');ok('其他段落起點不變',p==='s1:-364,45 s2:-75,484 s3:-356,315 s4:-195,484 s5:165,604 s6:356,165 n1:675,-484 n2:-315,124 n3:-124,405 s7:356,-195 n4:-4,-202 s8:-285,-124 n5:-484,285 n6:405,604 n7:-555,604 n8:165,364 n9:-356,-645 n10:-396,-956 s9:-476,-45 s10:4,-405',p)}
console.log('檢查',n,'失敗',bad,'console.error',errs.length);errs.slice(0,3).forEach(e=>console.log(e.slice(0,500)));process.exit(bad||errs.length?1:0);
