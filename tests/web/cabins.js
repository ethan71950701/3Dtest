// 一次開機看多台車的駕駛座視角：OUT=前綴 node cabins.js 車庫編號,編號
const {boot}=require('./h');(async()=>{const t=await boot({w:480,h:270,q:'low'}),{ev,errs}=t;
for(const I of process.argv[2].split(',').map(Number)){await ev(I=>{const{api,pl,game:G}=__nh;G.story.clear?.();G.story.wait=1e9;api.set({car:I,wx:1,tod:4,cam:1});Object.assign(pl,{x:-243,z:-112,y:0,yaw:0,on:null,vx:0,vz:0});for(const k of['hud','toast'])document.getElementById(k).style.display='none';for(let i=0;i<7;i++){api.step(1/60,1);api.draw(1/60)}},I);await t.shot(process.env.OUT+I+'.png')}
await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
