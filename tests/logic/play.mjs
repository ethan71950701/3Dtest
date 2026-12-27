import {S,SD,W,make,step,tp,need,errs,solids,G} from './base.mjs';
const {STEPS,ENDS,CAST,CHAPTERS}=S;const bad=[];const who=new Set;let lines=0;
const chk=(t)=>{const i=t.indexOf(':');if(i<1||!CAST[t.slice(0,i)])bad.push('說話者 '+t);if(/undefined|NaN|false|null/.test(t))bad.push('內容 '+t);who.add(t.slice(0,i));lines++};
// 說完所有台詞；pick：0 選項一、1 選項二、null 沉默
function talk(g,pick,lim=400,hook){const st=g.story;let t=0;while(t<lim&&(st.busy||st.after)&&g.dead<=0){if(st.choice&&!st.choice.nav){if(pick==null)st.left=0.001;else{const c=st.choice;need(c.c.length===2&&c.d,'選項格式');for(const o of c.c)need(o[0].length<=14,'選項太長 '+o[0]);need(st.answer(pick),'選不了')}}else if(st.choice?.nav)return;else if(st.line){chk(st.line.who+':'+st.line.text);st.left=0}st.update(1/60);t++;hook?.()}need(t<lim,'對話沒有結束')}
const lose=(g)=>{ // 甩開警方
 let n=0;while(g.heatP>=1&&n++<900){g.met=99;for(const c of g.cops)if(Math.hypot(c.x-g.pl.x,c.z-g.pl.z)<300){c.x=g.pl.x>0?-900:900;c.z=0;c.on=null;c.y=0;c.see=false}g.lost=50;step(g)}need(g.heatP<1,'甩不開')};
function walk(g){const c=g.cur,m=c.m,G1=g.gigs,p=g.pl;const car={};G1.foot={own:car,near:null,shot(){},safe:0};const home=G1.home;
 if(c.stage==='drive'){const s=m.go;tp(g,{...W.at(s.w,s.s),w:s.w,s:s.s});step(g,2);need(c.stage==='out','沒進現場 '+c.stage)}
 Object.assign(car,{x:p.x,z:p.z,y:p.y});const on=p.on;p.foot={h:0,hurt(){}};step(g,2);need(c.stage==='work','沒開始工作');
 if(G1.foes.length){const d=G1.foes[0];tp(g,{x:d.x,z:d.z,y:d.gy});p.on=on;d.eye=1;G1.alarm(d);need(c.alarms===1,'警報');G1.foes=[]}
 for(const q of [...G1.pts]){if(c.stage!=='work')break;Object.assign(p,{x:q.x+1,z:q.z,y:q.y});step(g,1);if(m.kind==='find'&&(q.done||q.seen))continue;const pr=G1.prompt;need(pr?.k==='use','不能互動 '+JSON.stringify(pr));G1.press();step(g,240);need(q.done||q.seen,'沒完成點')}
 need(c.stage==='back','沒全部完成 '+c.stage);Object.assign(p,{x:car.x,z:car.z,y:car.y});p.foot=null;step(g,2);need(c.stage==='leave','沒離開 '+c.stage);lose(g);
 if(m.end)tp(g,G1.end(m));else tp(g,{x:p.x>0?p.x-250:p.x+250,z:p.z,y:0});step(g,3)}
/** 事件推進的一段：照順序做每件事（沒有人物模型時，談話會改用耳機講完） */
function beat(g,pick,m){const p=g.pl,c=g.cur,F={own:null},B=g.beats;g.gigs.foot=F;let n=0;const drive=(w,s,v=0)=>{const a=W.at(w,s,-3);Object.assign(p,{x:a.x,z:a.z,y:a.y,vx:a.tx*v,vz:a.tz*v,on:{id:w,i:a.i},brake:0})};
 while(g.cur===c&&n++<60){const b=B.step,l=B.lift,at=c.n;let tick=()=>{};if(b.on==='foot'){F.own={x:p.x,z:p.z,y:p.y,on:p.on,yaw:0};p.foot={h:0,hurt(){}}}else if(b.on==='talk'){const q=B.spot||(b.high?m.site.high:m.site.low);Object.assign(p,{x:q.x+1,z:q.z});if(q.y!==undefined)p.y=q.y;p.foot.h=b.high?l.y1:0}else if(b.on==='top'){if(!p.foot){F.own={x:p.x,z:p.z,y:p.y,on:p.on,yaw:0};p.foot={h:0,hurt(){}}}Object.assign(p,{x:l.x,z:l.z});p.foot.h=l.y1}else if(b.on==='thief'){Object.assign(p,{x:F.own.x+2,z:F.own.z});p.foot.h=0}else if(b.on==='car')p.foot=null;
  else if(b.on==='burn'){B.ignite()}else if(b.on==='find'){p.foot=null;tp(g,{x:b.to[0],z:b.to[1]})}else if(b.on==='room'){F.own={x:p.x,z:p.z,y:0,yaw:0};p.foot={h:0,hurt(){}};Object.assign(p,{x:b.to[0],z:b.to[1]})}else if(b.on==='hear')tick=()=>{if(g.story.busy)talk(g,pick)};else if(b.pt)tick=()=>{g.standDown(true);tp(g,c.pts[0])};else if(b.on==='reach')drive(m.site.w,m.site.s);else if(b.on==='steal'){p.foot.h=l.y1}else if(b.on==='away'){if(p.foot)p.foot.h=0}
  else if(b.on==='in')drive(m.site.w,150);else if(b.on==='hold'){let s=150;tick=()=>{drive(m.site.w,s+=20/60,20);if(pick===1&&s>400)p.brake=1}}else if(b.on==='out')tp(g,{x:-240,z:125});else if(b.on==='lure')tick=()=>{g.met=99;g.lost=0;g.health=1;g.bust=0};else if(b.on==='lose')lose(g);
  for(let i=0;i<9000&&g.cur===c&&c.n===at;i++){tick();step(g);if(b.on==='talk'&&g.story.busy)talk(g,pick)}need(g.cur!==c||c.n>at,'事件沒往下走 '+b.on);if(g.cur===c&&b.on!=='talk')talk(g,pick)}}
/** 跑一段；way：結局索引；alt：在電塔選一起走 */
function run(g,pick,way,first){const st=g.story,m=st.step,id=m.id;let n=0;need(!g.missions.includes(m),'還沒來電就出現 '+id);
 while(!st.s.called&&n++<4000){if(g.school.errand&&!st.busy)g.school.end('bye');/* 順路小事由 web/school.js 測，這裡直接跳過 */if(st.ring<=0&&!st.busy&&!st.after)st.wait=Math.min(st.wait,.02);if(st.ring>0){g.ui.at(-1);st.ring=.001}step(g);if(st.busy&&st.ring<=0)talk(g,pick)}
 need(st.s.called&&g.missions[0]===m,'沒有解鎖 '+id);
 if(first){need(!solids.inside(m.x,m.z,2),'起點在建築裡 '+id);const r=g.go(g.pl,m);need(r.length>1&&r.every(q=>isFinite(q.x+q.z)),'到不了起點 '+id)}
 tp(g,{x:m.x+(m.x>0?-60:60),z:m.z});need(g.accept(id),'接不了 '+id);step(g,3);need(g.cur||g.book===id||g.lead?.id===id,'沒有預約或追蹤');tp(g,m);step(g,3);need(g.cur?.m===m,'沒有開始 '+id);const c=g.cur;
 if(m.beats){talk(g,pick);beat(g,pick,m)}
 else if(m.type==='chase'){need(g.heatP>=m.heat,'星等');talk(g,pick);step(g,2);c.t=60;st.update(.01);talk(g,pick);lose(g)}
 else if(m.type==='drift'){talk(g,pick);c.t=m.limit-20;st.update(.01);talk(g,pick);c.score=m.target+50;c.t=m.limit;step(g)}
  else if(m.type==='walk'){talk(g,pick);walk(g)}
 else{if(m.type==='race'){need(g.rivals.length===3,'對手');step(g,200);g.rivals.forEach((r,i)=>{if(pick!==1)r.done=0;})}
  if(m.ways){need(st.choice?.nav||(talk(g,pick),st.choice?.nav),'沒有選目的地');need(c.open.length===3,'選單數量 '+c.open.length);need(st.answer(way),'選不了目的地');talk(g,pick)}else talk(g,pick);
  let k=0;while(g.cur===c&&k++<20){const q=c.open?c.open[way].pts[0]:c.pts[c.i];if(first){if(!q.w)need(!solids.inside(q.x,q.z,3),'目標在建築裡 '+id);const a=g.go(g.pl,q);need(a.length>1&&a.every(o=>isFinite(o.x+o.z)),'到不了目標 '+id);g.guide(q);need(g.route.length>1,'導航 '+id)}
   const i=c.i;if(c.hot&&c.i&&g.heatP>=1){const S1=c.way||m;if(!S1.pass?.includes(c.i))lose(g)}tp(g,q);step(g,2);if(g.cur===c&&c.i===i)step(g,20);need(g.cur!==c||c.i>i,'檢查點沒過 '+id+' '+i+' heat '+g.heatP);if(g.cur===c)talk(g,pick)}}
 need(!g.cur,'沒有完成 '+id+' '+g.state.objective);need(st.steps[st.s.i-1]===m,'沒有前進 '+id);need(st.s.f['x_'+id]===1,'旗標');if(g.heatP>=1)g.standDown(true);
 const u=g.ui.length;talk(g,pick);const k=g.ui.slice(u).map(x=>x[0]);need(k.includes(m.final?'ending':'sms'),'沒有簡訊或結局 '+id);step(g,1)}
const sideAll={};for(const k in SD.SIDE)sideAll['x_'+k]=1;Object.assign(sideAll,{white:1,street:1,noon:1,box:1,roof:1,ink:2,luo:1});
const flat=(x,f,r)=>(typeof x==='function'?x(f,r):x)||[];let runs=0;const seen={};
const T0=Date.now();for(const [sn,side,rep]of[['無支線',{},0],['全支線',sideAll,9000]])for(const pick of[0,1,null])for(const way of[0,1,2]){const g=make({money:1000,rep,best:{},up:{},story:{v:2,i:0,called:false,f:side,ends:[],log:[]}});const tag=`${sn} 選${pick} 路${way}`;const D=JSON.stringify(STEPS);
 try{const s1=g.story.s;while(g.story.step){run(g,pick,way,!runs);const c=g.story.s;const sv=JSON.parse(g.box.v).story;need(sv.i===c.i&&sv.v===2,'存檔')}const E=s1.end,want=['back','free','stay'][way],exp=way===1&&pick===0&&rep?'all':want;need(E===exp,'結局 '+E);const tx=ENDS[E].text(s1.f);need(tx.length>=3&&tx.every(t=>typeof t==='string'&&t&&!/undefined/.test(t)),'結局文字');seen[E]=(seen[E]||0)+1;need(D===JSON.stringify(STEPS),'STEPS 被改');runs++;
  // 重新載入、回到抉擇、重來
  const g2=make(g.box.v);need(!g2.story.step&&g2.story.s.end===E,'重新載入後結局不見');need(g2.story.rewind(false)&&g2.story.step.final&&g2.missions[0]===g2.story.step&&!g2.story.s.end,'回到抉擇');const st=g2.story,m=st.step;need(g2.accept('s10'),'重選');tp(g2,m);step(g2,3);talk(g2,pick);need(st.answer(2),'重選目的地');for(const q of st.step.ways[2].pts){tp(g2,q);step(g2,2);talk(g2,pick)}talk(g2,pick);need(!st.step&&st.s.end==='stay'&&st.s.ends.includes('stay'),'第二個結局 '+st.s.end);need(st.rewind(true)&&st.s.i===0&&st.s.v===2&&st.s.f.lv>=1&&!g2.missions.some(q=>q.story)&&st.s.ends.length>=1,'重來');run(g2,0,0,false);need(st.s.i===1,'重來後第一段')
 }catch(e){bad.push(tag+'：'+g.story.step?.id+' '+e.message+' '+(e.stack||'').split('\n').slice(1,4).join('|'))}}
console.log('段落',STEPS.length,'章',CHAPTERS.length,STEPS.map(m=>m.id).join(' '));console.log('完整通關',runs,'/ 18　結局',JSON.stringify(seen),'台詞',lines,'說話者',[...who].join(),'秒',(Date.now()-T0)/1000|0);
// 每一句台詞（含各種旗標組合）的說話者都在 CAST
const N=(x,f)=>{for(const o of flat(x,f,{pos:1}).concat(flat(x,f,{pos:3}))){if(!o)continue;if(typeof o==='string')chk(o);else if(o.c){for(const c of [...o.c.map(q=>q[2]),o.d[1]])N(c,f)}else need(o.nav,'未知項目')}};
const flags=[{},sideAll,...Array.from({length:60},(_, i)=>{const f={};for(const k of ['ask','told','holt','more','keep','fox','gu','debt','hua','bro','read','dad','voice','egg','all'])if((i*7+k.length*3+k.charCodeAt(0))%4)f[k]=(i+k.charCodeAt(1))%3;for(const k in sideAll)if((i+k.charCodeAt(2)*k.charCodeAt(3||0))%3)f[k]=1;return f})];
for(const f of flags){Object.defineProperty(f,'lv',{value:4});for(const m of STEPS){for(const k of['call','start','done','fail'])N(m[k],f);for(const k in m.cp||{})N(m.cp[k],f);for(const k in m.when||{})N(m.when[k],f);for(const b of m.beats||[]){for(const k of['say','enter','hint','fast','slow','moved','held','cut','gone','fled','miss','help','ok'])N(b[k],f);for(const k in b.at||{})N(b.at[k],f)};if(m.sms)chk(typeof m.sms==='function'?m.sms(f):m.sms);for(const w of m.ways||[]){N(w.done,f);for(const k in w.cp||{})N(w.cp[k],f)}}for(const e in ENDS)for(const t of ENDS[e].text(f))if(typeof t!=='string'||!t)bad.push('結局 '+e)}
console.log('旗標組合',flags.length,'錯誤',bad.length,'console.error',errs.length);[...new Set(bad)].slice(0,12).forEach(b=>console.log(' ✗',b));errs.slice(0,3).forEach(e=>console.log(e.slice(0,400)));process.exit(bad.length||errs.length?1:0);
