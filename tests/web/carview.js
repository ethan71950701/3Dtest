// 新車的視角截圖：追車、駕駛座、車頭。OUT=前綴 node carview.js 車庫編號
const {boot}=require('./h');(async()=>{const I=+process.argv[2],t=await boot({w:640,h:360,q:'low'}),{ev,p}=t;
await ev(I=>{const{api,pl,game:G}=__nh;G.story.clear?.();G.story.wait=1e9;api.set({car:I,wx:1,tod:4});Object.assign(pl,{x:-243,z:-112,y:0,yaw:0,on:null,vx:0,vz:0});document.getElementById('hud').style.display='none';document.getElementById('toast').style.display='none'},I);
for(const c of[0,1,5]){await ev(c=>{const{api}=__nh;api.set({cam:c});for(let i=0;i<8;i++){api.step(1/60,1);api.draw(1/60)}},c);await t.shot(process.env.OUT+I+'-'+c+'.png')}
await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
