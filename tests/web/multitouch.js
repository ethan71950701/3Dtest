// 手機多指：一手踩著油門，另一手點對話回覆、下車、定速都要有反應（瀏覽器只替第一指發 click）
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev,p}=t;const s=await p.context().newCDPSession(p),T=(type,pts)=>s.send('Input.dispatchTouchEvent',{type,touchPoints:pts}),w=()=>new Promise(r=>setTimeout(r,200));
await ev(()=>{const{api,ui,game:G}=__nh;ui.glOn=false;ui.h.glitch=()=>{};ui.setDev('touch');G.story.clear();G.missions=G.missions.filter(m=>!m.story);G.story.s.called=false;G.story.wait=1e9;for(let i=0;i<30;i++){api.step(1/60,1);ui.frame(1/60)}document.getElementById('toast').hidden=true});
const at=sel=>ev(sel=>{const r=document.querySelector(sel).getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}},sel);
const two=async sel=>{const g=await at('#tg'),b=await at(sel);await T('touchStart',[{...g,id:1}]);await w();await T('touchStart',[{...g,id:1},{...b,id:2}]);await w();await T('touchMove',[{x:g.x+1,y:g.y,id:1}]);await w();await T('touchEnd',[]);await w()};
// 對話回覆
await ev(()=>{const c=document.getElementById('call');c.hidden=false;c.className='';c.innerHTML='<div><button data-n="1" style="display:block;width:200px;height:50px;pointer-events:auto">回覆二</button></div>';window.got=[];__nh.ui.reply=n=>got.push(n)});
console.log('DBG',JSON.stringify(await ev(()=>{const c=document.getElementById('call'),b=c.querySelector('button'),r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);window.ev_=[];for(const n of ['pointerdown','pointerup','click','pointercancel'])addEventListener(n,e=>ev_.push(n+':'+(e.target.id||e.target.tagName)),true);return[r.width,t?.id||t?.tagName,typeof c.onclick,String(c.onclick).slice(0,80)]})));await two('#call button');console.log('EV',JSON.stringify(await ev(()=>ev_)));ok('踩著油門時點對話回覆，只觸發一次',(await ev(()=>got.join()))==='1',await ev(()=>got));
await ev(()=>{got.length=0});const b=await at('#call button');await T('touchStart',[{...b,id:5}]);await w();await T('touchEnd',[]);await w();ok('單指點也只觸發一次',(await ev(()=>got.join()))==='1',await ev(()=>got));
await ev(()=>{document.getElementById('call').hidden=true});await two('#tf');q=await ev(()=>!!__nh.pl.foot);ok('踩著油門時按下車有反應',q);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
var q;
