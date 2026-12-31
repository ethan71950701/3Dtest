// 車款造型截圖：OUT=前綴 node carshots.js 車庫編號,編號 [視角 0-4,…]；銀灰車色、白天，方便看曲面
const {boot}=require('./h');(async()=>{const L=process.argv[2].split(',').map(Number),VI=(process.argv[3]||'0,1,2').split(',').map(Number),t=await boot({w:800,h:450,q:'medium',ls:{'nh-split':'1'}}),{ev}=t;
const V=[[[3.6,1.35,4.9],[0,.65,.35],36],[[-3.6,1.5,-5],[0,.65,-.3],36],[[7.2,1.1,0],[0,.7,0],40],[[0,1,7],[0,.65,0],26],[[0,1.1,-7],[0,.65,0],26]];
for(const I of L){await ev(I=>{const{api,ui,pl,E,tr,game:G}=__nh;G.story.clear?.();G.story.wait=1e9;tr.setTraffic(false,pl);ui.h.gar.c=13;api.set({tod:2,wx:2,car:I});Object.assign(pl,{x:-243,z:-112,y:0,yaw:.35,on:null,vx:0,vz:0});for(let i=0;i<20;i++)api.step(1/60,1);E.dyn=1;for(const k of['hud','toast'])document.getElementById(k).style.display='none';document.getElementById('ui')},I);
for(const v of VI){await ev(([c,l,f])=>{const{api,pl}=__nh,s=Math.sin(pl.yaw),q=Math.cos(pl.yaw),W=a=>[pl.x+q*a[0]+s*a[2],pl.y+a[1],pl.z-s*a[0]+q*a[2]];api.freeCam(W(c),W(l),f);for(let i=0;i<9;i++)api.draw(1/60);__nh.E.U.uTime&&0},V[v]);await t.shot(`${process.env.OUT}${I}-${v}.png`)}}
await t.end()})().catch(e=>{console.log('CRASH',e.message.slice(0,300));process.exit(1)});
