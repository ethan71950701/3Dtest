// 幽靈車與世界紀錄：（真的 SQLite）、壞資料、刪帳號一起刪
import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';
const R=process.argv[2];const tmp=new URL('./.worker2.mjs',import.meta.url);fs.copyFileSync(R+'/cloud/worker.js',tmp);const W=(await import(tmp.href)).default;fs.unlinkSync(tmp);const {Cloud}=await import(R+'/src/cloud.js'),{Saves}=await import(R+'/src/save.js'),{Ghost,at,valid}=await import(R+'/src/ghost.js');
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,x===''?'':JSON.stringify(x))};
const sq=new DatabaseSync(':memory:'),st=(q,a=[])=>({bind:(...b)=>st(q,b),first:async()=>sq.prepare(q).get(...a)??null,all:async()=>({results:sq.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(sq.prepare(q).run(...a).changes)}})}),DB={prepare:q=>st(q),batch:async L=>{for(const s of L)await s.run()}};
const send=(u,o)=>W.fetch(new Request(u,{method:o.method,body:o.body,headers:{...o.headers,Origin:'https://ethan71950701.github.io'}}),{DB});const wait=()=>new Promise(r=>setTimeout(r,60));
const dev=()=>{const box=new Map([['nh-game','{"money":1,"rep":0}']]),db={getItem:k=>box.get(k)??null,setItem:(k,v)=>box.set(k,String(v)),removeItem:k=>box.delete(k)},store={get:k=>db.getItem(k),set:(k,v)=>db.setItem(k,v),off:false},saves=new Saves(db,store),c=new Cloud({saves,url:'https://x.dev',fetch:send,say(){},reload(){}}),game={pl:{x:0,y:0,z:0,yaw:0,kind:0,sim:false},cur:null},toasts=[],g=new Ghost({game,store,cloud:()=>c,toast:t=>toasts.push(t)});return{c,g,game,toasts,box}};
// 跑一場：speed 公尺/秒往 z 方向跑 T 秒
const race=async(d,T,speed,id='r1')=>{d.g.on('start',{id,type:'race'});await wait();const cur={m:{id},t:0,count:3};d.game.cur=cur;d.g.tick();cur.count=0;for(let i=0;i<=T*60;i++){cur.t=i/60;d.game.pl.z=cur.t*speed;d.g.tick()}d.g.on('complete',{id,value:T});d.game.cur=null;await wait()};
const A=dev(),B=dev();await A.c.enter(true,'阿明','secret1');await B.c.enter(true,'bob','secret1');
await race(A,60,20);let w=await A.g.records();ok('跑完存下自己的紀錄，並成為世界紀錄',A.g.local('r1')?.t===60&&w.r1?.name==='阿明'&&w.r1.t===60&&A.toasts.some(t=>/世界紀錄/.test(t)),w);
await race(A,70,17);ok('比較慢不蓋掉',A.g.local('r1').t===60&&(await A.g.records()).r1.t===60&&A.toasts.some(t=>/慢 10\.00/.test(t)),A.toasts.slice(-2));
await race(B,50,24);w=await A.g.records();ok('別人更快就換人',w.r1.name==='bob'&&w.r1.t===50,w);
await race(A,55,20);ok('比世界紀錄慢不蓋掉，但自己的紀錄有更新',(await A.g.records()).r1.name==='bob'&&A.g.local('r1').t===55);
A.g.on('start',{id:'r1',type:'race'});await wait();await wait();ok('兩台：自己最快和世界紀錄',A.g.run.me?.t===55&&A.g.run.wr?.t===50&&A.g.run.wr.name==='bob',[A.g.run.me?.t,A.g.run.wr?.name]);
A.game.cur={m:{id:'r1'},t:10,count:0};let L=A.g.items(0,200),it=L[0],o=L[1];ok('照各自的跑法走，顏色花紋不同',it&&o&&Math.abs(it.z-200)<3&&Math.abs(o.z-240)<3&&it.brake===-9&&o.brake===-13&&it.col[1]>0.8&&o.col[0]>0.9,L.map(q=>[q.z,q.brake]));
A.game.cur.t=0;A.game.cur.count=3;ok('倒數時停在起點',A.g.items(0,0)[0]?.z===0,A.g.items(0,0)[0]?.z);A.game.cur={m:{id:'r2'},t:1,count:0};ok('換別的任務不畫',!A.g.items(0,0).length);
A.g.on('fail',{id:'r1'});ok('失敗不記',!A.g.rec);A.g.mode=0;A.g.on('start',{id:'r1',type:'race'});await wait();ok('關掉就不畫',!A.g.run.me&&!A.g.run.wr);A.g.on('fail',{id:'r1'});A.g.mode=1;A.g.on('start',{id:'r1',type:'race'});await wait();ok('只看自己',!!A.g.run.me&&!A.g.run.wr);A.g.on('fail',{id:'r1'});A.g.mode=2;A.g.on('start',{id:'r1',type:'race'});await wait();await wait();ok('只看世界紀錄',!A.g.run.me&&!!A.g.run.wr);A.g.on('fail',{id:'r1'});A.g.mode=3;B.g.on('start',{id:'r1',type:'race'});await wait();await wait();ok('紀錄保持人只看到一台',!B.g.run.me&&B.g.run.wr?.name==='bob');B.g.on('fail',{id:'r1'});
A.game.pl.sim=true;await race(A,80,15);w=await A.g.records();ok('擬真和街機分開記',w.r1s?.t===80&&w.r1.t===50,w);A.game.pl.sim=false;
B.g.upload=false;await race(B,40,30);ok('關掉就不登世界紀錄',B.g.local('r1').t===40&&(await A.g.records()).r1.t===50);
const put=(o)=>A.c.call('/wr/put',{token:A.c.s.token,race:'r1',t:20,kind:0,d:JSON.stringify(Array(400).fill(1)),...o});
ok('亂填的成績擋掉',(await put({t:3})).err==='bad'&&(await put({race:"r1'; DROP"})).err==='bad'&&(await put({t:999})).err==='bad'&&(await put({t:'20'})).err==='bad'&&(await put({d:'[1,2,3]'})).err==='bad'&&(await put({kind:99})).err==='bad'&&(await put({t:300})).err==='bad');
ok('沒登入不能上傳',(await A.c.call('/wr/put',{token:'x',race:'r1',t:20})).err==='login');
ok('壞掉的路線不畫',!valid([1,2,3])&&!valid(null)&&Number.isFinite(at([0,0,0,3.1,0,0,4,-3.1,0,0,8,-3.1],0.1).yaw));
await B.c.leave(true);w=await A.g.records();ok('刪帳號，他的世界紀錄一起移除',!w.r1&&w.r1s?.name==='阿明',w);
// 沒登入：打暱稱上榜
{const C=dev(),D=dev(),asked=[];for(const d of [C,D])d.g.prompt=(c,run,why)=>asked.push({c,run,why,g:d.g});
await race(C,60,20,'r3');await wait();ok('沒登入破紀錄會問暱稱',asked.length===1&&asked[0].run.t===60,asked.length);
const{c,run}=asked[0];ok('暱稱太短、撞到帳號名稱都擋',await C.g.submit(c,run,'x')==='name'&&await C.g.submit(c,run,'阿明')==='taken');
ok('打暱稱就上榜',await C.g.submit(c,run,'小路人')===''&&(await C.g.records()).r3?.name==='小路人');
await race(C,50,24,'r3');await wait();ok('之後自動用同一個暱稱，不再問',asked.length===1&&(await C.g.records()).r3.t===50);
const top=async(id='r3')=>(await C.c.call('/board',{race:id})).top.map(q=>q.name+':'+q.t);
ok('排行榜每人只留最快的一次',(await top()).join()==='小路人:50',await top());
await race(C,55,20,'r3');await wait();ok('比較慢不蓋掉排行榜',(await top()).join()==='小路人:50');
await race(D,40,30,'r3');await wait();const q=asked[1];ok('別台不能冒用暱稱',q&&await D.g.submit(q.c,q.run,'小路人')==='taken'&&await D.c.enter(true,'小路人','secret1')==='taken');
ok('本人可以用自己的暱稱開帳號',await C.c.enter(true,'小路人','secret1')==='');
ok('第二名也上排行榜',await D.g.submit(q.c,{...q.run,t:60,d:JSON.stringify(Array(1200).fill(1))},'阿二')===''&&(await top()).join()==='小路人:40,阿二:60'||(await top()).join()==='小路人:50,阿二:60',await top());
for(let i=0;i<10;i++)await D.c.call('/wr/guest',{...q.run,race:'r5',t:20+i,d:JSON.stringify(Array((20+i)*20).fill(1)),name:'人'+i+'號',id:String(i).repeat(48)});
const E2=dev();E2.g.prompt=(c,run,why,place)=>asked.push({place,run,g:E2.g});const n=asked.length;await race(E2,35,20,'r5');await wait();ok('擠不進前十名不打擾',asked.length===n&&(await top('r5')).length===10);
await race(E2,25,20,'r5');await wait();ok('擠得進前十名會問名次',asked.length===n+1&&asked[n].place===7,asked[n]?.place);
E2.g.declined=true;await race(E2,24,20,'r5');await wait();ok('按過不用就不再問',asked.length===n+1);
ok('亂填的訪客成績擋掉',(await D.c.call('/wr/guest',{...q.run,name:'壞人',id:'123'})).err==='bad'&&(await D.c.call('/wr/guest',{...q.run,t:3,name:'壞人',id:'a'.repeat(48)})).err==='bad')}
console.log('失敗',bad);process.exit(bad?1:0);
