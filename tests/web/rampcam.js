// 開過每一條匝道的兩端，逐格看追車鏡頭有沒有突然跳動。
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev,p,errs}=t;
const out=await ev(async()=>{const W=await import(new URL('./src/ways.js'+(new URL(document.querySelector('script[type=importmap]')?'./':'./',location.href)).search,location.href).href).catch(()=>null);
 const map=JSON.parse(document.querySelector('script[type=importmap]')?.textContent||'{}').imports||{};const M=await import(new URL(map['./src/ways.js']||'./src/ways.js',location.href).href);
 const{api,pl,E,tr,ui,game:G}=__nh;api.manual=true;E.render=()=>{};G.story.clear();G.story.wait=1e9;tr.cars.forEach(c=>c.x+=9000);tr.parked.forEach(c=>c.x+=9000);for(let i=0;i<30;i++){api.step(1/60,1);api.draw(1/60)}
 const res=[];for(const w of M.WAYS)for(const e of [0,1]){const d=e?-1:1,s0=e?w.L:0,a=M.at(w.id,s0),tx=a.tx*d,tz=a.tz*d;if(Math.abs(a.y)>0.35)continue;
  const V=Number(window.V||24),L=Math.min(w.L-4,260);let s=-18,prev=null,list=[];pl.on=null;pl.y=0;
  for(let f=0;f<900&&s<L;f++){s+=V/60;const q=s<0?{x:a.x+tx*s,z:a.z+tz*s,tx:a.tx,tz:a.tz}:M.at(w.id,e?w.L-s:s);const hx=s<0?tx:q.tx*d,hz=s<0?tz:q.tz*d;pl.x=q.x;pl.z=q.z;pl.yaw=Math.atan2(hx,hz);pl.vx=hx*V;pl.vz=hz*V;pl.speed=V;
   api.step(1/60,1);api.draw(1/60);const C=E.cam,r=[C.position.x-pl.x,C.position.y-pl.y,C.position.z-pl.z],dir=C.getWorldDirection(C.position.clone());const cur={r,dir:[dir.x,dir.y,dir.z],cy:C.position.y,py:pl.y,on:pl.on?pl.on.id:'-'};
   if(prev&&f>20){const dp=Math.hypot(r[0]-prev.r[0],r[1]-prev.r[1],r[2]-prev.r[2]),ang=Math.acos(Math.min(1,cur.dir.reduce((x,v,i)=>x+v*prev.dir[i],0)))*57.3;if(dp>0.25||ang>1.6)list.push({s:+s.toFixed(1),dp:+dp.toFixed(2),ang:+ang.toFixed(1),y:+pl.y.toFixed(2),cam:[+prev.cy.toFixed(2),+cur.cy.toFixed(2)],on:prev.on+'>'+cur.on})}prev=cur}
  // 原路開出匝道口：鏡頭還在匝道上、車子已經出去
  {const q=M.at(w.id,e?w.L-45:45);const ox=-q.tx*d,oz=-q.tz*d;let k=45;const put=(v)=>{const h=k<0?{x:a.x+tx*k,z:a.z+tz*k,tx:a.tx,tz:a.tz}:M.at(w.id,e?w.L-k:k);const hx=k<0?-tx:-h.tx*d,hz=k<0?-tz:-h.tz*d;pl.x=h.x;pl.z=h.z;pl.yaw=Math.atan2(hx,hz);pl.vx=hx*v;pl.vz=hz*v;pl.speed=v};
   if(s>45){for(;s>45;s-=V/60){k=s;put(0);api.step(1/60,1)}for(let f=0;f<120;f++){put(0);api.step(1/60,1);api.draw(1/60)}prev=null;for(let f=0;f<300&&k>-22;f++){k-=V/60;put(V);api.step(1/60,1);api.draw(1/60);const C=E.cam,r=[C.position.x-pl.x,C.position.y-pl.y,C.position.z-pl.z];if(prev&&f>20){const dp=Math.hypot(r[0]-prev[0],r[1]-prev[1],r[2]-prev[2]);if(dp>1.5)list.push({out:1,s:+k.toFixed(1),dp:+dp.toFixed(2)})}prev=r}prev={py:pl.y}}}
  prev=prev||{py:0};
  res.push({id:w.id,e,n:list.length,top:+prev.py.toFixed(1),list:list.slice(0,4)})}
 return res});
for(const r of out)console.log((r.n?'FAIL':'OK ')+' '+r.id+' 端'+r.e+' 高 '+r.top+' 跳 '+r.n+' '+JSON.stringify(r.list));ok('沒有錯誤',!errs.length,errs.slice(0,2));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,600));process.exit(1)});
