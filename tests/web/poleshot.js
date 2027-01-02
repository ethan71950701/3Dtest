// 路燈、號誌近看：OUT=前綴 [TOD=2] node poleshot.js
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:960,h:540,q:'medium',ls:{'nh-split':'1'}}),{ev,errs}=t;
const info=await ev(()=>{const{api,pl,game:G,tr,E}=__nh;G.story.clear?.();G.story.wait=1e9;api.set({wx:0,tod:2});tr.cars.length=0;tr.parked.length=0;for(const k of['hud','toast'])document.getElementById(k).style.display='none';Object.assign(pl,{x:-243,z:-112,y:0,on:null,vx:0,vz:0});for(let i=0;i<20;i++)api.step(1/60,1);
const L=E.city.prims;window.PV=[['lamp'],['signal']].map(([k])=>{const near=L.filter(p=>p.type===0&&Math.abs(p.hy-(k==='lamp'?4.2:2.9))<.01&&p.mat===8&&p.hx<.11).map(p=>[p,Math.hypot(p.x+236,p.z+112)]).sort((a,b)=>a[1]-b[1])[0][0];const v=(E.city.vends||[]).find(q=>q.t===k&&Math.abs(q.x-near.x)<.1&&Math.abs(q.z-near.z)<.1);return{x:near.x,z:near.z,yaw:v?v.yaw:null,k}});return{n:L.length,PV}});
console.log(JSON.stringify(info));
const V=[['lamp',[4,1.7,3],[0,1.6,0],45],['lamp',[7,3,6],[0,6.4,0],55],['signal',[3,1.7,2.5],[0,1.5,0],45],['signal',[4,3.5,3.4],[0,5,0],40]];
for(let i=0;i<V.length;i++){await ev(([k,c,a,f])=>{const{api,E}=__nh,p=PV[k==='lamp'?0:1];const yaw=p.yaw??(k==='lamp'?-1.5708:3.14159),fx=Math.sin(yaw),fz=Math.cos(yaw);E.vendAt=null;api.freeCam([p.x+fx*c[2]+fz*c[0],c[1],p.z+fz*c[2]-fx*c[0]],[p.x+fx*a[2],a[1],p.z+fz*a[2]],f);for(let n=0;n<18;n++)api.draw(1/60)},V[i]);await t.shot(process.env.OUT+i+'.png')}
ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
