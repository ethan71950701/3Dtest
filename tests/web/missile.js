// 自己瞄：不鎖定。準星＝實際打到的地方；滑鼠指哪打哪；飛彈三發直飛
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev,p}=t;
const setup=()=>ev(()=>{const{api,game:G,arms,pl}=__nh;G.story.clear();G.missions=G.missions.filter(m=>!m.story);G.story.s.called=false;G.story.wait=1e9;for(let i=0;i<30;i++)api.step(1/60,1);
G.setHeat(5.5);for(let i=0;i<60*25&&G.cops.filter(c=>!c.wreck&&c.chasing).length<3;i++){api.step(1/60,1);G.dead=0;G.health=1}pl.speed=pl.vx=pl.vz=0;window.T=G.cops.find(c=>!c.wreck&&c.chasing);
window.put=(f,l)=>{const s=Math.sin(pl.yaw),c=Math.cos(pl.yaw);T.x=pl.x+s*f+c*l;T.z=pl.z+c*f-s*l;T.y=pl.y;T.v=T.vox=T.voz=0;T.ox=T.oz=T.oy=0;T.yaw=pl.yaw;for(const q of G.cops)if(q!==T){q.x=pl.x-s*80;q.z=pl.z-c*80}}});
await setup();
const run=(f,l,n)=>ev(([f,l,n])=>{const{api,game:G,arms,ui}=__nh;for(let i=0;i<n;i++){put(f,l);api.step(1/60,1);if(i%10===0)api.draw(1/60);G.health=1;G.dead=0}api.draw(1/60);arms.hud(__nh.E.cam);const k=document.getElementById('lk');return{shown:!k.hidden,red:k.classList.contains('on'),yaw:arms.yaw-__nh.pl.yaw,hp:T.hp??null}},[f,l,n]);
let a=await run(15,0,40);ok('正前方有敵車：準星出現且變紅',a.shown&&a.red,a);
let b=await run(15,9,40);ok('敵車在旁邊：不會自己轉過去（不鎖定）',b.shown&&!b.red&&Math.abs(b.yaw)<0.08,b);
let c=await ev(()=>{const{api,arms,E,pl,game:G}=__nh;put(15,9);api.draw(1/60);const v=new E.cam.position.constructor(T.x,T.y+0.6,T.z).project(E.cam),cur=[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight],q=arms.aimPoint(cur);return{cur:cur.map(Math.round),miss:Math.hypot(q[0]-T.x,q[2]-T.z)}});ok('滑鼠指到車上，瞄準點就在車上',c.miss<3.2,c);
let d=await ev(()=>{const{api,arms,game:G}=__nh;for(let i=0;i<30;i++){put(18,0);api.step(1/60,1)}arms.rk=0;arms.shown=6;arms.away=false;put(18,0);arms.launch();const n=arms.shots.length,rk=arms.rk;for(let i=0;i<90&&arms.shots.length;i++){put(18,0);api.step(1/60,1);G.health=1}return{n,rk,wreck:!!T.wreck,left:arms.shots.length}});ok('飛彈三發直飛、炸毀正前方的車、冷卻 8 秒',d.n===3&&d.rk===8&&d.wreck&&!d.left,d);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
