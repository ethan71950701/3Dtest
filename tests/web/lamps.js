// 大燈：汽車左右兩盞、機車一盞；其他車也一樣，最多 8 個光源
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev,errs}=t;
const r=await ev(()=>{const{api,ui,pl,E,tr,game:G}=__nh;api.manual=true;G.story.clear();G.story.wait=1e9;api.set({time:0});E.day.set(4);api.set({wx:3});const step=()=>{for(let i=0;i<3;i++){api.step(1/60,1);api.draw(1/60)}};
 const all=tr.cars.splice(0);const read=()=>{const U=E.U;return{n:U.uSpN.value,mine:U.uSpMine.value,p:U.uSpP.value.slice(0,U.uSpN.value).map(v=>[+v.x.toFixed(2),+v.z.toFixed(2),+v.w.toFixed(0)])}};
 step();const alone=read();
 const s=Math.sin(pl.yaw),c=Math.cos(pl.yaw);for(let i=0;i<6;i++){const a=all[i];Object.assign(a,{x:pl.x+s*(12+i*7),z:pl.z+c*(12+i*7),y:pl.y,yaw:pl.yaw,v:0,kind:1,brake:0,wreck:false,down:false});tr.cars.push(a)}
 api.draw(1/60);const many=read();const kinds={};for(const k of [0,13,14]){tr.cars.splice(0);const a=all[0];Object.assign(a,{x:pl.x+s*16,z:pl.z+c*16,kind:k});tr.cars.push(a);api.draw(1/60);kinds[k]=E.U.uSpN.value;if(k===0)kinds.p=E.U.uSpP.value.slice(2,E.U.uSpN.value).map(v=>[Math.round(v.x-pl.x),Math.round(v.z-pl.z),Math.round(v.w)])}return{kinds,alone,many,fog:E.U.uFog.value}});
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
ok('自己兩盞',r.alone.mine===2&&d(r.alone.p[0],r.alone.p[1])>1.2,r.alone);
ok('其他車也成對',r.many.n>2&&r.many.n<=8&&(r.many.n-2)%2===0,r.many);
ok('每一對左右分開',r.many.p.slice(2).every((q,i,a)=>i%2||d(q,a[i+1])>1.2),r.many.p);
ok('起始車款、計程車、公車也有燈',[0,13,14].every(k=>r.kinds[k]===4),r.kinds);
ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
