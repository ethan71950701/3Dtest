// 濕地上，比賽對手和連線朋友的車後面有水霧；地下道沒有
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev,errs}=t;
const r=await ev(()=>{const{api,ui,pl,E,tr,game:G}=__nh;api.manual=true;E.render=()=>{};G.story.clear();G.story.wait=1e9;api.set({wx:0});for(let i=0;i<20;i++){api.step(1/60,1);api.draw(1/60)}tr.cars.forEach(c=>c.x+=9000);
 let n=[];const part=E.fx.part.bind(E.fx);E.fx.part=(k,t,x,y,z,...a)=>{if(k===1)n.push([x,y,z]);return part(k,t,x,y,z,...a)};pl.vx=pl.vz=0;pl.speed=0;
 const run=(o)=>{n=[];for(let i=0;i<60;i++)E.fx.update(1/60,i/60,o);const c=o.game?.rivals[0]||o.mates?.[0];return{n:n.length,near:n.filter(q=>Math.hypot(q[0]-c.x,q[2]-c.z)<6).length,y:n.length?+Math.min(...n.map(q=>q[1])).toFixed(2):null}};
 const car=(y,v)=>({x:pl.x+10,z:pl.z+10,y,yaw:0,v,kind:0});const base={pl,tr,game:null};
 return{wet:E.U.uWet.value,rival:run({...base,game:{rivals:[car(0,30)],cops:[],markers:[]}}),mate:run({...base,mates:[car(0,30)]}),up:run({...base,mates:[car(9,30)]}),under:run({...base,mates:[car(-8,30)]}),slow:run({...base,mates:[car(0,3)]})}});
ok('雨天',r.wet>0.3,r.wet);ok('對手車後有水霧',r.rival.n>20&&r.rival.near===r.rival.n,r.rival);ok('朋友車後有水霧',r.mate.n>20&&r.mate.near===r.mate.n,r.mate);ok('高架上的水霧在車的高度',r.up.n>20&&r.up.y>9,r.up);ok('地下道與慢速沒有',r.under.n===0&&r.slow.n===0,[r.under,r.slow]);ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
