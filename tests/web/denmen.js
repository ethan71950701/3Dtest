// 每個據點：上去時有幾個人、幾架無人機；開箱後的增援各幾個。[ORDER=x,z] 先列離這裡最近的
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:480,h:240,q:'low',touch:true}),{ev,errs}=t;
await t.p.waitForFunction(()=>__nh.people?.ready,null,{timeout:40000}).catch(()=>console.log('行人沒有就緒'));
const r=await ev(()=>{const{api,pl,game:G,foot,people:P}=__nh,D=G.dens,g=G.gigs,o=[];G.story.clear?.();G.story.wait=1e9;G.lifts.go?.(0);api.step(1/60,1);const L=D.list.slice().sort((a,b)=>Math.hypot(a.x+419,a.z-662)-Math.hypot(b.x+419,b.z-662));
const n=()=>{const A=g.foes.filter(f=>!f.wreck&&f.mode!=='gone'&&f.den===D.cur);return[A.filter(f=>f.man).length,A.filter(f=>!f.man&&f.piece==='DRONE').length,A.filter(f=>f.piece==='SENTRY').length].join('人 ')};
for(const d of L){if(D.cur)D.sleep(D.cur);g.foes=[];Object.assign(pl,{x:d.x,z:d.z});P.cx=undefined;for(let i=0;i<20;i++)P.update?.(1/30,G.time+i/30);D.wake(d);const a=D.cur?n():'沒有醒來';let b='';if(D.cur){D.loot(d);b=n()}o.push([Math.round(d.x),Math.round(d.z),d.gang[0],'★'+d.lvl,'高'+Math.round(d.y),'可站'+d.spots.length,'上去時 '+a,'開箱後 '+b].join(' '))}return{want:P.want,list:P.list.length,o}});
console.log('行人',r.want,r.list);console.log(r.o.join('\n'));ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)});
