// 手機：單指、以及踩著油門時用第二指點小地圖，都要打開地圖
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev,p,errs}=t,c=await p.context().newCDPSession(p);
await ev(()=>{const{api,ui,game:G}=__nh;ui.setDev('touch');G.story.clear();G.story.wait=1e9;for(let i=0;i<20;i++){api.step(1/60,1);ui.frame(1/60)}document.getElementById('toast').className=''});
const mid=(id)=>ev(id=>{const r=document.getElementById(id).getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}},id);
const send=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts}),wait=()=>new Promise(r=>setTimeout(r,600));
const mode=()=>ev(()=>__nh.ui.mode+':'+__nh.ui.tab),close=()=>ev(()=>__nh.ui.closeMenu());
const m=await mid('map');await send('touchStart',[{...m,id:1}]);await send('touchEnd',[]);await wait();ok('單指點小地圖打開地圖',await mode()==='menu:map',await mode());
await close();await wait();const g=await mid('tg'),m2=await mid('map');await send('touchStart',[{...g,id:1}]);await send('touchStart',[{...g,id:1},{...m2,id:2}]);await send('touchEnd',[]);await wait();ok('踩著油門時第二指點小地圖也打開',await mode()==='menu:map',await mode());
ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,400));process.exit(1)});
