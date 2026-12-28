// 雲端存檔：後台（真的 SQLite）＋兩台裝置。帳號重複、密碼、比較新的蓋過去、離線、時鐘不準、備份、人次
import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';import {pathToFileURL} from 'node:url';
const R=process.argv[2];const tmp=new URL('./.worker.mjs',import.meta.url);fs.copyFileSync(R+'/cloud/worker.js',tmp);const W=(await import(tmp.href)).default;fs.unlinkSync(tmp);const {Cloud}=await import(R+'/src/cloud.js'),{Saves}=await import(R+'/src/save.js');
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,x===''?'':JSON.stringify(x))};
const sq=new DatabaseSync(':memory:');const st=(q,a=[])=>({bind:(...b)=>st(q,b),first:async()=>sq.prepare(q).get(...a)??null,all:async()=>({results:sq.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(sq.prepare(q).run(...a).changes)}})});const DB={prepare:q=>st(q),batch:async L=>{for(const s of L)await s.run()}};
let T=1.8e12;const real=Date.now;Date.now=()=>T;let net=true,O='https://ethan71950701.github.io';const send=async(u,o={})=>{if(!net)throw Error('off');return W.fetch(new Request(u,{method:o.method,body:o.body,headers:{...o.headers,Origin:O}}),{DB})};
const save=(m,i=0)=>({app:'neon-harbor-2088',v:1,at:0,d:{'nh-game':JSON.stringify({money:m,rep:0,story:{i}})}});
const dev=(skew=0,m=500,box=new Map())=>{if(!box.size)for(const[k,v]of Object.entries(save(m).d))box.set(k,v);const db={getItem:k=>box.has(k)?box.get(k):null,setItem:(k,v)=>box.set(k,String(v)),removeItem:k=>box.delete(k)},store={off:false},d={box,reloads:0,says:[]};const open=()=>{store.off=false;d.saves=new Saves(db,store);d.c=new Cloud({saves:d.saves,url:'https://x.dev',now:()=>T+skew,fetch:send,reload:()=>{d.reloads++},say:t=>d.says.push(t)});return d};d.open=open;d.play=m=>box.set('nh-game',JSON.stringify({money:m,rep:0}));Object.defineProperty(d,'money',{get:()=>JSON.parse(box.get('nh-game')).money});return open()};
const A=dev(0,1000),B=dev(-7200e3,500);/* B 的時鐘慢兩小時 */
ok('名稱太短、密碼太短會擋',await A.c.enter(true,'a','123456')==='name'&&await A.c.enter(true,'小明','123')==='pass');
ok('開帳號並上傳',await A.c.enter(true,'小明_88','secret1')===''&&A.c.s.ver===1,A.c.s?.ver);
ok('同名（含大小寫、全形）不能再開',await B.c.enter(true,'小明_８８','other99')==='taken');
const E1=dev();await E1.c.enter(true,'Neon','abcdef');ok('大小寫視為同名',await dev().c.enter(true,'nEON','abcdef')==='taken');
ok('密碼錯進不去',await B.c.enter(false,'小明_88','wrong11')==='wrong'&&!B.c.linked);
ok('第二台登入：換成雲端進度，原本的可復原',await B.c.enter(false,'小明_88','secret1')===''&&B.money===1000&&B.reloads===1&&B.saves.undo?.b.d['nh-game'].includes('500'),[B.money,B.reloads]);
B.open();await B.c.sync();T+=60e3;B.play(3000);await B.c.sync();ok('B 玩了就上傳',B.c.err===''&&B.c.s.ver===2,B.c.s.ver);
T+=600e3;A.open();await A.c.sync();ok('A 重開：B 比較新，自動換過來（時鐘差兩小時也對）',A.money===3000&&A.reloads===1,[A.money]);
A.open();await A.c.sync();ok('沒變化就不重傳、不重載',A.reloads===1&&A.c.s.ver===2,A.c.s.ver);
// 離線：A 離線玩，之後 B 玩得更晚並上傳 → A 連線後拿 B 的；反過來 A 較晚就蓋過去，舊的留在後台
net=false;T+=60e3;A.play(4000);await A.c.sync();ok('離線照樣玩，進度在本機',A.money===4000&&A.c.err==='' ||A.c.err==='net',A.c.err);net=true;T+=60e3;B.play(5000);await B.c.sync();ok('B 較晚上傳成功',B.c.s.ver===3,B.c.s.ver);T+=10e3;await A.c.sync();ok('A 連線：B 比較晚，換成 B 的，A 的可復原',A.money===5000&&A.saves.undo.b.d['nh-game'].includes('4000'),[A.money]);
A.open();await A.c.sync();net=false;T+=60e3;B.play(6000);await B.c.sync();net=true;/* B 沒傳上去 */T+=60e3;A.play(7000);await A.c.sync();T+=60e3;B.play(8000);await B.c.sync();ok('B 較晚：蓋過 A，A 的留在後台',B.money===8000&&JSON.parse((await B.c.call('/load',{token:B.c.s.token})).d).d['nh-game'].includes('8000')&&B.says.length===1,B.says);
const o=await B.c.old();ok('拿得回被蓋掉的那份',o.n===2&&B.saves.slot(2).d['nh-game'].includes('7000'),o);
// 新開的遊戲太快開始玩，不會蓋掉雲端
{const C=dev(0,500);await C.c.enter(false,'小明_88','secret1');C.open();await C.c.sync();T+=3600e3;B.play(20000);await B.c.sync();T+=3600e3;C.open();C.play(8050);/* 一打開就玩了幾秒，還沒連上 */T+=5e3;await C.c.sync();ok('開太快先玩幾秒，不會用舊進度蓋掉雲端',C.money===20000&&(await B.c.call('/load',{token:B.c.s.token})).d.includes('20000'),C.money)}
// 換到別格不會同步
{A.open();await A.c.sync();A.open();A.box.set('nh-slot','3');A.play(1);const v=A.c.s.ver;await A.c.sync();ok('換到別的存檔格不會上傳',A.c.s.ver===v&&!A.c.here);A.box.delete('nh-slot')}
{let w=0;for(let i=0;i<11;i++){const r=await dev().c.enter(false,'Neon','nope'+i+'xx');if(r==='wait')w++}ok('連錯十次會鎖住',w>=1,w);T+=16*60e3;ok('十五分鐘後可再試',await dev().c.enter(false,'Neon','abcdef')==='')}
{O='https://evil.example';ok('別的網站不能用',(await B.c.call('/load',{token:B.c.s.token})).err==='no');O='https://ethan71950701.github.io';ok('亂傳資料會擋',(await B.c.call('/save',{token:B.c.s.token,base:1,d:'xx'})).err==='bad'&&(await B.c.call('/load',{token:"' OR 1=1"})).err==='login')}
{const row=sq.prepare('SELECT * FROM acc WHERE name=?').get('neon');ok('後台沒有原本的密碼',!JSON.stringify(row).includes('abcdef'),Object.keys(row).join())}
{const D=dev();ok('人次：第一次算 new，同一天只算一次',D.c.hit('open')==='new'&&D.c.hit('open')===false);T+=86400e3;D.open();ok('隔天算 back；過關只算一次',D.c.hit('open')==='back'&&D.c.hit('s1')==='s1'&&D.c.hit('s1')===false);D.c.stat=false;T+=86400e3;ok('關掉就不送',D.c.hit('open')===false);await new Promise(r=>setTimeout(r,30));const s=await(await W.fetch(new Request('https://x.dev/stats'),{DB})).json();ok('人次頁',s.合計.new===1&&s.合計.back===1&&s.合計.s1===1&&!s.合計._join,s.合計)}
{const F=dev(0,500);F.box.set('nh-game',JSON.stringify({money:90000,rep:5000,story:{i:18}}));await F.c.enter(true,'reset_me','secret1');F.saves.wipe(1);F.open();F.box.set('nh-game',JSON.stringify({money:500,rep:0,story:{i:0}}));await F.c.sync();F.play(600);T+=60e3;await F.c.sync();const o=await F.c.old();ok('重新開始後再玩，舊進度仍拿得回',o.n>0&&F.saves.slot(o.n).d['nh-game'].includes('90000'),o)}
{ok('刪除帳號',await E1.c.enter(false,'Neon','abcdef')===''&&await E1.c.leave(true)===''&&await dev().c.enter(false,'Neon','abcdef')==='wrong')}
{const Z=new Cloud({saves:A.saves,url:''});ok('沒設定網址就完全不動',!Z.on&&Z.hit('open')===false&&await Z.sync()==='')}
console.log('失敗',bad);process.exit(bad?1:0);
