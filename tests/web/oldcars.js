// 路邊舊車近看：OUT=前綴 node oldcars.js
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:960,h:540,q:'medium',ls:{'nh-split':'1'}}),{ev,errs}=t;
await ev(()=>{const{api,pl,game:G,tr}=__nh;G.story.clear?.();G.story.wait=1e9;api.set({wx:0,tod:2});tr.cars.length=0;for(const k of['hud','toast'])document.getElementById(k).style.display='none';Object.assign(pl,{x:-260,z:-112,y:0,on:null,vx:0,vz:0});for(let i=0;i<20;i++)api.step(1/60,1);
const c=tr.parked.slice(0,4),K=[1,8,23,2],C=[[.62,.62,.6],[.5,.02,.03],[.02,.12,.45],[.75,.6,.02]];tr.parked.length=4;c.forEach((q,i)=>{Object.assign(q,{x:-243+i*.1,z:-106+i*6.2,y:undefined,yaw:0,kind:K[i],col:C[i],dmg:null,ox:0,oz:0,oy:0,wreck:0,own:false})});window.OK=1});
const V=[[[-235,2.1,-110],[-243,.6,-98],50],[[-238.5,1.5,-107],[-243,.6,-104],45]];for(let i=0;i<2;i++){await ev(v=>{__nh.api.freeCam(...v);for(let k=0;k<12;k++)__nh.api.draw(1/60)},V[i]);await t.shot(process.env.OUT+i+'.png')}
console.log('舊傷',await ev(()=>__nh.tr.parked.map(q=>q.wear?1:0).join('')));ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
