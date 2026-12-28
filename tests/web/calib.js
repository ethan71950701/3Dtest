// 開場量顯卡只做一次：第一次會量並記下來，之後重開不再量（畫面不會停一下）
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:480,h:270,q:'low'}),{ev}=t;
const q=await ev(()=>{const{E,api}=__nh;E.gpu.soft=false;E.tq=null;let n=0;const d=E.render?.bind(E);localStorage.removeItem('nh-cal');const run=()=>{const t0=performance.now();api.calibrate();return{ms:Math.round(performance.now()-t0),dyn:E.dyn,C:E.costs?.map(Math.round)}};const a=run(),saved=localStorage.getItem('nh-cal'),b=run();localStorage.setItem('nh-cal','壞掉');const c=run();return{a,b,c,saved:!!saved}});
ok('第一次有量並記下來',q.saved&&q.a.C?.length===3,q.a);ok('第二次直接用記下的，幾乎不花時間、結果相同',q.b.ms<q.a.ms/5&&q.b.dyn===q.a.dyn,q.b);ok('紀錄壞掉就重量',q.c.ms>q.b.ms*3,q.c);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
