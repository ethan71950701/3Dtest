// 連線的預測、緩衝調整、碰撞（不開瀏覽器）
const R=process.argv[2];const{unpack,level,take,advance}=await import(R+'/src/net.js'),{Traffic}=await import(R+'/src/vehicles.js');
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,x===''?'':JSON.stringify(x))};
const msg=(x,vx,rtt=40)=>unpack([x,0,0,Math.PI/2,0,0,1,1,1,vx,0,rtt]);
ok('壞資料不收',unpack([1,2,3])===null&&unpack(Array(12).fill(NaN))===null&&unpack([9e9,0,0,0,99,0,1,1,1,999,0,-5]).x===5000);
// 對方以 28 m/s（約時速 100）前進；網路單趟 20ms、抖動 jit，每 16ms 一筆
const run=(jit,rtt)=>{const p={};let now=10000,err=0,max=0,step=0,last=null,n=0,q=[];let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<600;i++){const t=10000+i*16;q.push({at:t+rtt/2+rnd()*jit,ts:t,x:28*(t-10000)/1000});}
for(let t=10000;t<19000;t+=16){while(q.length&&q[0].at<=t){const m=q.shift();take(p,msg(m.x,28,rtt),m.ts,t,rtt)}advance(p,t,rtt);if(t>12000&&p.shown){const e=Math.abs(p.shown.x-28*(t-10000)/1000);err+=e;max=Math.max(max,e);if(last!=null)step=Math.max(step,Math.abs(p.shown.x-last));n++;last=p.shown.x}}return{avg:+(err/n).toFixed(2),max:+max.toFixed(2),step:+step.toFixed(2),tau:Math.round(p.tau*1000),lv:level(rtt,p.jit)}};
let a=run(5,40);ok('網路穩：緩衝 30 毫秒、每幀傳、位置誤差不到 1 公尺',a.tau===30&&a.lv===0&&a.avg<1,a);
let b=run(70,230);ok('網路差：緩衝自動加大、降低傳送次數、畫面不亂跳',b.tau>100&&b.lv===2&&b.step<1.2&&b.avg<2.5,b);
let c=run(3,6);ok('區域網路：修正時間降到 5 毫秒',c.tau===5&&c.lv===0&&c.avg<0.5,c);
// 碰撞：只推自己這台
const tr=Object.create(Traffic.prototype),car=(o)=>({x:0,z:0,y:0,yaw:0,kind:0,vx:0,vz:0,...o});
let me=car({z:0,vz:20}),o=car({z:3.2,vz:0}),imp=tr.peer(me,o);ok('追撞前車：自己被擋下、對方資料不動',imp>0.5&&me.vz<10&&me.z<0&&o.z===3.2&&o.vz===0,[imp,me.vz,me.z]);
me=car({z:3.2,vz:0});o=car({z:0,vz:20});tr.peer(me,o);ok('被後車撞：自己往前彈',me.vz>8&&me.z>3.2,[me.vz,me.z]);
me=car({x:0,vz:20});o=car({x:1.8,vz:20});imp=tr.peer(me,o);ok('並排擦到：輕輕推開，不算重撞',me.x<0&&imp===0&&me.vz===20,[me.x,imp]);
me=car({vz:20});o=car({z:30});ok('離很遠沒事',tr.peer(me,o)===0&&me.vz===20);
me=car({z:0,vz:0,kind:20});o=car({z:1.8,vz:-10});tr.peer(me,o);let bike=-me.vz;me=car({z:0});o=car({z:2.8,vz:-10});tr.peer(me,o);ok('機車被撞飛得比汽車遠',bike>-me.vz,[bike,-me.vz]);
console.log('失敗',bad);process.exit(bad?1:0);
