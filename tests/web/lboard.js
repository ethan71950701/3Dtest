// 地圖點比賽看得到排行榜（雲端用假的）；舊版後台只顯示第一名。OUT=截圖
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev,p,errs}=t;
await ev(()=>{const{api,ui,game:G}=__nh;ui.setDev('touch');G.story.clear();G.story.wait=1e9;for(let i=0;i<10;i++){api.step(1/60,1);ui.frame(1/60)}document.getElementById('toast').className='';
 ui.cloud.url='x';window.old=false;ui.cloud.call=async(u,b)=>{if(u==='/board')return old?{err:'login'}:{top:['阿凱','小魚','deadstar','阿二','路人<b>','人六'].map((name,i)=>({name,t:100+i*2.5,kind:0}))};if(u==='/wr')return{wr:{r1:{name:'阿凱',t:100}}};return{}};
 window.open1=()=>{ui.openMenu('map');const m=G.missions.find(q=>q.id==='r1');ui.select(m,true)}});
const card=()=>ev(()=>{const c=document.getElementById('mapc');return c?{rows:[...c.querySelectorAll('.lbd li')].map(l=>[...l.children].map(e=>e.textContent).join('|')),text:c.textContent,btn:c.querySelector('[data-lbx]')?.textContent||''}:null});const w=()=>new Promise(r=>setTimeout(r,500));
await ev(()=>open1());await w();let q=await card();ok('地圖卡片有前三名',q&&q.rows.length===3&&q.rows[0]==='1|阿凱|1:40.00'&&q.btn==='看前 6 名',q);
if(process.env.OUT)await p.screenshot({path:process.env.OUT,timeout:200000});
const tap=async(sel)=>{const e=p.locator(sel);await e.scrollIntoViewIfNeeded();const r=await e.boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await w()};
await tap('#mapc [data-lbx]');q=await card();ok('手指點得開全部，名字裡的符號原樣顯示',q.rows.length===6&&q.rows[4].includes('路人<b>')&&q.btn==='收起',q);
await ev(()=>{__nh.ui.closeMenu();old=true;open1()});await w();q=await card();ok('後台還沒更新：只顯示第一名',q&&q.rows.length===1&&q.rows[0].startsWith('1|阿凱'),q);
ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
