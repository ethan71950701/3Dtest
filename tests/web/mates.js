// 連線的朋友在小地圖與大地圖上看得到（用假的位置，不實際連線）。OUT=截圖前綴
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev,p,errs}=t,O=process.env.OUT;
const n=await ev(()=>{const{api,ui,pl,game:G}=__nh;ui.setDev('touch');G.story.clear();G.story.wait=1e9;for(let i=0;i<20;i++){api.step(1/60,1);ui.frame(1/60)}const real=ui.mates().length;
 ui.mates=()=>[{name:'阿凱',x:pl.x+30,z:pl.z+20,yaw:1,foot:false},{name:'小魚',x:pl.x+900,z:pl.z-700,yaw:2,foot:true}];for(let i=0;i<6;i++){api.step(1/60,1);ui.frame(1/60)}return real});
ok('沒連線時地圖上沒有人',n===0,n);
const green=(id)=>ev(id=>{const c=document.getElementById(id),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let k=0;for(let i=0;i<d.length;i+=4)if(d[i+1]>220&&d[i]<130&&d[i+2]>120&&d[i+2]<190)k++;return k},id);
const id=await ev(()=>[...document.querySelectorAll('#map canvas,canvas#map,#map')].map(e=>e.tagName==='CANVAS'?e.id:null).find(Boolean)||'');
const a=await green(id||'map');ok('小地圖看得到朋友（含很遠的）',a>60,a);if(O)await(await p.$('#'+(id||'map'))).screenshot({path:O+'small.png',timeout:150000});
await ev(()=>{__nh.ui.openMenu('map');for(let i=0;i<3;i++)__nh.ui.frame(1/60);__nh.ui.drawBig()});await new Promise(r=>setTimeout(r,800));
await ev(()=>__nh.ui.drawBig());const b=await green('big');ok('大地圖看得到朋友與名字',b>150,b);
ok('圖例有說明',await ev(()=>document.getElementById('pmb').textContent.includes('連線的朋友')||(__nh.ui.renderTab(),document.getElementById('pmb').innerHTML.includes('連線的朋友'))),'');
if(O)await p.screenshot({path:O+'big.png',timeout:200000});ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,400));process.exit(1)});
