// 換解析度那一瞬間畫面跳多少、以及手機中畫質吃緊時的光追尺寸。node dynflash.js
const {boot,ok}=require('./h'),fs=require('fs');(async()=>{const t=await boot({w:690,h:320,q:'medium',touch:true,ls:{'nh-split':'1'}}),{ev,errs,p}=t;
await ev(()=>{const{api,pl,game:G,tr}=__nh;G.story.clear?.();G.story.wait=1e9;api.set({wx:1,tod:4});tr.cars.length=0;for(const k of['hud','toast','touch'])document.getElementById(k).style.display='none';Object.assign(pl,{x:-243,z:-112,y:0,on:null,vx:0,vz:0});for(let i=0;i<20;i++)api.step(1/60,1);api.freeCam([-238,2,-125],[-232,.5,-105],60);const E=__nh.E,r=E.render;E.render=function(st){return r.call(this,{...st,time:600,cut:false})}});
const grab=()=>ev(()=>{__nh.api.draw(1/60);const c=document.createElement('canvas');c.width=345;c.height=160;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(document.querySelector('canvas'),0,0,345,160);return Array.from(g.getImageData(0,0,345,160).data)});
const diff=(a,b)=>{let s=0,n=0;for(let i=0;i<a.length;i+=4){const d=Math.abs(a[i]+a[i+1]+a[i+2]-b[i]-b[i+1]-b[i+2])/3;s+=d;if(d>20)n++}return[+(s/(a.length/4)).toFixed(2),n]};
await ev(()=>{__nh.E.dyn=.45;for(let i=0;i<14;i++)__nh.api.draw(1/60)});const size=await ev(()=>{const E=__nh.E;return[E.ow,E.oh,E.w,E.h,E.rw,E.rh]});
let a=await grab(),b=await grab();const calm=diff(a,b);await ev(()=>{__nh.E.dyn=.55});const c=await grab(),jump=diff(b,c);
console.log(JSON.stringify({輸出_渲染_光追:size,平常兩格差:calm,換解析度那格差:jump}));ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
