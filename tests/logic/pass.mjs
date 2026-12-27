// 任務點：中間的點多快開過都算、沒碰到但到了下一點也算、終點要停靠
import {S,make,step,tp,G} from './base.mjs';
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,x)};
const run=(id,f)=>{const g=make();g.unlock?.();const m=g.missions.find(q=>q.id===id)||g.story.steps?.find(q=>q.id===id);const c=g.cur={m,i:0,t:0,score:0,count:0,dmg:0,pts:m.pts,limit:null,late:false,open:null,aim:null,way:null,hot:m.hot};f(g,c,m)};
const at=(g,q,side,v)=>{const p=g.pl;p.x=q.x+side;p.z=q.z;p.y=q.y||0;p.vx=0;p.vz=v;p.speed=v};
const ids=[...G.MISSIONS||[]].map(m=>m.id);
run('d6',(g,c)=>{for(let i=0;i<4;i++){at(g,c.pts[i],14,55);g.mission(1/60);ok(`送貨第 ${i+1} 點，時速 198、偏 14 公尺`,c.i===i+1,c.i)}
 const q=c.pts[4];at(g,q,0,40);g.mission(1/60);ok('終點高速衝過不算',g.cur===c&&c.i===4);at(g,q,10,17);g.mission(1/60);ok('終點減速到 61 公里就算',g.cur!==c)});
run('d3',(g,c)=>{at(g,c.pts[1],0,20);g.mission(1/60);ok('送貨不能跳過客人',c.i===0,c.i)});
run('d6',(g,c)=>{c.m.story=true;c.m.pass=[0,1,2];at(g,c.pts[1],0,30);g.mission(1/60);g.mission(1/60);ok('劇情路過點：沒碰到第一個，到第二個就一起算',c.i===2,c.i)});
run('d6',(g,c)=>{c.m.story=true;at(g,c.pts[0],0,45);g.mission(1/60);ok('劇情中間點（原本要停）高速經過就算',c.i===1,c.i)});
run('d8',(g,c)=>{const q=c.pts[0];at(g,q,0,0);g.pl.y=(q.y||0)-8;g.mission(1/60);ok('不同樓層不算',c.i===0&&g.cur===c)});
for(const m of [...make().missions,...make().story.steps].filter(m=>m.pts?.length>1&&!m.ways))run(m.id,(g,c)=>{const t=performance.now(),L=g.legs(),ms=performance.now()-t;const gap=L.map((l,i)=>Math.max(Math.hypot(l[0].x-c.pts[i].x,l[0].z-c.pts[i].z),Math.hypot(l.at(-1).x-c.pts[i+1].x,l.at(-1).z-c.pts[i+1].z)));if(L.length!==c.pts.length-1||Math.max(...gap)>20||ms>60)ok('整條路線 '+m.id,false,[L.length,gap.map(Math.round),ms|0].join(' '))});ok('每個任務的整條路線都接得上',!bad);
run('d6',(g,c)=>{at(g,c.pts[0],0,20);g.guide(c.pts[0]);const want=g.legs()[0];g.mission(1/60);g.guide(c.pts[1]);const e=g.route;ok('過中繼點後沿用畫好的那段',g.plan.pts===want&&e.length>1&&g.nav.length>1,g.legs().length)});
console.log('失敗',bad);process.exit(bad?1:0);
