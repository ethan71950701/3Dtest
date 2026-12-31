// 手機的測速不能誤降 30 幀：跑得順就維持 60，真的跑不動才降。另查蹲下提示不和教學提示重疊
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev}=t;
const run=(costs,ms,sec)=>ev(([C,F,sec])=>{const {E,api,ui}=__nh,i=ui.h.opts.find(o=>o.k==='i');api.manual=true;E.gpu.soft=false;E.tq=null;api.calibrate(()=>0,[1,1,1]);/* 清掉上一輪自動改的 30 */const f=eval('('+F+')');api.calibrate(()=>0,C);const d0=E.dyn,c0=i.list()[i.get()];let s=0;while(s<sec*1000){const m=f(E.dyn);api.adapt(m,{n:0});s+=m}const r={起始:d0,起始上限:c0,上限:i.list()[i.get()],解析度:E.dyn};return r},[costs,ms.toString(),sec]);
let r=await run([21.5,17,12.1],()=>16.7,14);ok('S25+：測速偏慢但跑得順，維持 60 幀',/60/.test(r.起始上限)&&/60/.test(r.上限)&&r.解析度>.9,r);
r=await run([70,52,38],(d)=>30+d*30,20);ok('真的很慢的手機：還是會改 30 幀',/^30/.test(r.上限),r);
r=await run([30,22,15],(d)=>d<=.5?16.7:25,14);ok('要降很多解析度才有 60：改 30 換清楚',/^30/.test(r.上限),r);
r=await run([12,10,8],()=>16.7,12);ok('本來就快：不變',/60/.test(r.上限)&&r.解析度===1,r);
r=await ev(()=>{const g=(i)=>document.getElementById(i);document.body.classList.add('foot');for(const i of ['foot','stl','less','use'])g(i).hidden=false;g('stl').className='low';g('stl').innerHTML='<svg viewBox="0 0 24 24"></svg><b>蹲下</b><u></u>';g('less').textContent='蹲下後走得慢、沒有腳步聲';g('use').textContent='上車';const a=g('stl').getBoundingClientRect(),b=g('less').getBoundingClientRect(),x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);return{stl:[a.top|0,a.height|0],less:[b.top|0,b.height|0],x:x|0,y:y|0}});ok('蹲下提示不和教學重疊',!(r.x>0&&r.y>0)&&r.stl[1]<60,r);
await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)});
