// 飛彈齊射：最多三台、各一發、直接命中就毀並飛起來、8 秒冷卻
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev}=t;
const r=await ev(()=>{const{api,game:G,arms,pl,ui}=__nh;G.story.clear();G.missions=G.missions.filter(m=>!m.story);G.story.s.called=false;G.story.wait=1e9;for(let i=0;i<30;i++)api.step(1/60,1);
G.setHeat(5.5);for(let i=0;i<60*25&&G.cops.filter(c=>!c.wreck&&c.chasing).length<4;i++){api.step(1/60,1);G.dead=0;G.health=1}
const L=G.cops.filter(c=>!c.wreck&&c.chasing).slice(0,4),s=Math.sin(pl.yaw),c=Math.cos(pl.yaw);L.forEach((q,i)=>{const f=14+i*6,l=(i%2?4:-4);q.x=pl.x+s*f+c*l;q.z=pl.z+c*f-s*l;q.y=pl.y;q.v=0;q.ox=q.oz=0});
const see=G.sight;G.sight=()=>true;arms.target=L[0];arms.rk=0;const picked=arms.salvo().length;arms.launch();const n=arms.shots.length,rk=arms.rk,aim=arms.shots.map(m=>m.c);let hop=0;for(let i=0;i<60*3;i++){api.step(1/60,1);G.health=1;for(const q of aim)hop=Math.max(hop,q.hy||0)}G.sight=see;
const before=arms.shots.length;arms.launch();return{cops:L.length,picked,n,diff:new Set(aim).size,rk,wrecked:aim.filter(q=>q.wreck).length,hop:Math.round(hop*10)/10,again:arms.shots.length>before}});
ok('四台追兵裡一次鎖三台、各射一發',r.cops>=3&&r.n===3&&r.diff===3,r);ok('三台都炸毀、飛起來',r.wrecked===3&&r.hop>1.5,r);ok('冷卻 8 秒，冷卻中不能再射',r.rk===8&&!r.again,r);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
