// 連線：三個分頁真的用 WebRTC 對接（房間用本機跑的 cloud/worker.js）。一個是完整遊戲，兩個只載 net.js 當朋友。OUT 截圖
const {boot,ok}=require('./h'),{DatabaseSync}=require('node:sqlite'),fs=require('fs'),http=require('http');(async()=>{const O=process.env.OUT,f=__dirname+'/.n'+process.pid+'.mjs';fs.writeFileSync(f,fs.readFileSync(process.env.ROOT+'/cloud/worker.js','utf8').replace("okO = ORIGINS.includes(o)","okO = true"));const W=(await import(f)).default;fs.unlinkSync(f);
const sq=new DatabaseSync(':memory:'),st=(q,a=[])=>({bind:(...b)=>st(q,b),first:async()=>sq.prepare(q).get(...a)??null,all:async()=>({results:sq.prepare(q).all(...a)}),run:async()=>({meta:{changes:Number(sq.prepare(q).run(...a).changes)}})}),DB={prepare:q=>st(q),batch:async L=>{for(const s of L)await s.run()}};
const sv=http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d).on('end',async()=>{const x=await W.fetch(new Request('http://x'+q.url,{method:q.method,headers:q.headers,body:q.method==='POST'?b:undefined}),{DB});r.writeHead(x.status,Object.fromEntries(x.headers));r.end(await x.text())})}).listen(0);await new Promise(r=>sv.once('listening',r));const api='http://localhost:'+sv.address().port,wait=ms=>new Promise(r=>setTimeout(r,ms));
const t=await boot({w:900,h:506,q:'medium'}),{ev,p}=t,origin=new URL(p.url()).origin;
const friend=async()=>{const q=await p.context().newPage();await q.goto(origin+'/style.css');await q.evaluate(async([o,api])=>{const{Net}=await import(o+'/src/net.js');window.log=[];window.pos=[0,0,0,0,0,0,1,0,0,0,0];window.N=new Net({cloud:()=>({on:true,call:(path,b)=>fetch(api+path,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(b)}).then(r=>r.json())}),state:()=>window.pos,event:(k,d)=>log.push([k,d])});setInterval(()=>N.frame(),16)},[origin,api]);return q};
const A=await friend(),B=await friend();
const until=async(fn,ms=30000)=>{const t0=Date.now();let v;while(!(v=await fn())&&Date.now()-t0<ms)await wait(300);return v};
await ev(async u=>{const{api,ui,game:G}=__nh;ui.glOn=false;ui.h.glitch=()=>{};api.setAuto(false);G.story.clear();G.missions=G.missions.filter(m=>!m.story);G.story.s.called=false;G.story.wait=1e9;ui.cloud.url=u},api);
await ev(()=>{const{ui}=__nh;ui.openMenu('net');document.getElementById('nname').value='房主<b>';document.querySelector('[data-net=host]').click()});
const code=await until(()=>ev(()=>__nh.ui.net.room?.code));ok('選單開房拿到房間碼',/^[A-Z2-9]{4}$/.test(code),code);
await A.evaluate(c=>N.join('ZZZZ'===c?'YYYY':'ZZZZ','小安'),code);ok('房間碼打錯會說',await A.evaluate(()=>N.err==='沒有這個房間'&&!N.on&&!N.busy),await A.evaluate(()=>N.err));
await A.evaluate(c=>{N.join(c.toLowerCase(),'小安')},code);await B.evaluate(c=>{N.join(c,'阿波')},code);
const names=async q=>q.evaluate(()=>[...N.players.values()].map(x=>x.name).sort().join());
let got=await until(async()=>(await names(A))&&(await names(A)).split(',').length===2&&(await names(B)).split(',').length===2);ok('三個人互相看得到（朋友之間由房主轉）',!!got,[await names(A),await names(B),await ev(()=>[...__nh.ui.net.players.values()].map(x=>x.name))]);
ok('名字裡的符號拿掉',/房主b/.test(await names(A)),await names(A));
// 把朋友放到我前面
const me=await ev(()=>{const{pl}=__nh;Object.assign(pl,{x:-75,z:-356,yaw:1.57,y:0,on:null,vx:0,vz:0});return[pl.x,pl.z]});
await A.evaluate(()=>{pos=[-66,0,-353.5,1.57,7,0,.02,.5,1,0,0]});await B.evaluate(()=>{pos=[-64,0,-359,1.57,0,1,1,0,0,0,0]});await wait(1500);
await ev(()=>{__nh.ui.net.players.forEach(()=>{});__nh.ui.renderTab()});await p.screenshot({path:O+'menu.png',timeout:150000});
let q=await ev(()=>{const{ui,pl,api}=__nh;ui.closeMenu();for(let i=0;i<30;i++){api.step(1/60,1);ui.net.frame();ui.frame(1/60)}const v=ui.net.view(pl.x,pl.z);return{items:v.items.map(i=>[i.t,Math.round(i.x)]),tags:v.tags.map(t=>t.text)}});ok('朋友的車畫在對的位置；步行的只有名牌',q.items.length===1&&q.items[0].join()==='7,-66'&&q.tags.length===2&&q.tags.some(x=>/阿波（步行）/.test(x)),q);
await A.evaluate(()=>N.say(1));ok('快捷訊息傳到大家',!!await until(async()=>(await B.evaluate(()=>log.some(l=>l[1]==='小安：跟我來')))&&(await ev(()=>/小安：跟我來/.test(document.getElementById('toast').textContent)))));
await ev(()=>{for(let i=0;i<14;i++)__nh.api.draw(.03)});q=await ev(()=>[...document.querySelectorAll('.gtag')].filter(e=>!e.hidden).map(e=>e.textContent));ok('畫面上有名牌',q.some(x=>/小安/.test(x)),q);await ev(()=>{document.getElementById('toast').hidden=true});await p.screenshot({path:O+'run.png',timeout:150000});
// 碰撞：朋友的車擋在路上
q=await ev(()=>{const{ui,pl,api}=__nh,N=ui.net,run=()=>{Object.assign(pl,{x:-72,z:-353.5,yaw:Math.PI/2,y:0,on:null,vx:18,vz:0});for(let i=0;i<40;i++){N.frame();api.step(1/60,1)}return Math.round(pl.x*10)/10};const on=run();N.setHit(false);const off=run();N.setHit(true);return{on,off,line:N.ping(),lv:N.lv}});ok('撞得到朋友的車；房主關掉就穿過去',q.on<-67&&q.off>-64,q);
ok('關掉碰撞會傳給朋友',!!await until(()=>A.evaluate(()=>N.hit===true)),await A.evaluate(()=>[N.hit,N.ping(),N.lv]));
q=await ev(()=>{const{ui}=__nh;ui.openMenu('net');const t=document.getElementById('pmb').textContent;ui.closeMenu();return t});ok('連線頁顯示延遲與碰撞開關',/延遲約 \d+ 毫秒/.test(q)&&/車子碰撞：開/.test(q),q.slice(0,120));
// 比賽
await ev(()=>__nh.ui.net.offer('r1'));await until(()=>A.evaluate(()=>N.lobby?.race==='r1'));await A.evaluate(()=>N.enter());q=await until(()=>ev(()=>__nh.ui.net.lobby?.in.size===2));ok('房主看得到誰加入',!!q,[await ev(()=>[__nh.ui.net.on,__nh.ui.net.players.size,__nh.ui.net.lobby?.in.size]),await A.evaluate(()=>[N.on,N.lobby?.race,log.slice(-4)])]);
await ev(()=>{__nh.ui.openMenu('net');document.querySelector('[data-net=go]').click()});ok('按開始後大家收到，沒加入的人不傳送',!!await until(async()=>(await A.evaluate(()=>log.some(l=>l[0]==='go'&&l[1].n===2)))&&!(await B.evaluate(()=>log.some(l=>l[0]==='go')))));
q=await ev(()=>{const{game:G,pl,ui}=__nh,m=G.missions.find(x=>x.id==='r1');return{cur:G.cur?.m.id,d:Math.hypot(pl.x-m.x,pl.z-m.z),mode:ui.mode}});ok('自己在起點開始比賽',q.cur==='r1'&&q.d<3&&q.mode==='drive',q);
await ev(()=>__nh.game.complete(1,33.5,''));ok('完成時間傳給朋友',!!await until(()=>A.evaluate(()=>log.some(l=>/完成比賽　0:33\.50/.test(l[1])))));
// 名次表
const rb=()=>ev(()=>{const e=document.getElementById('rboard');return e?{title:e.querySelector('b').textContent,rows:[...e.querySelectorAll('li')].map(l=>[...l.children].map(c=>c.textContent).join('|')),btn:[...e.querySelectorAll('button')].map(b=>b.textContent),p:e.querySelector('p')?.textContent||''}:null});
q=await until(async()=>{const r=await rb();return r&&r.rows.length===2&&r});ok('自己跑完就跳名次表，別人還在跑',!!q&&q.rows[0].startsWith('1|房主b|0:33.50')&&q.rows[1].includes('還在跑'),q);
await A.evaluate(()=>N.done(35.75));q=await until(async()=>{const r=await rb();return r&&r.rows[1].includes('0:35.75')&&r});ok('朋友回報後名次與秒差更新',!!q&&q.rows[1]==='2|小安|0:35.75|+2.25'&&q.btn[0]==='再來一場',q||await rb());
if(O)await p.screenshot({path:O+'board.png',timeout:150000});
await ev(()=>document.querySelector('#rboard [data-a=again]').click());q=await until(()=>A.evaluate(()=>N.lobby?.race==='r1'));ok('再來一場：朋友收到邀請',!!q);
await A.evaluate(()=>N.enter());q=await until(async()=>{const r=await rb();return r&&r.btn[0]==='開始（2 人）'&&r});ok('朋友加入後可以直接按開始',!!q,q||await rb());
await ev(()=>document.querySelector('#rboard [data-a=go]').click());ok('開始後兩邊都開賽、名次表收起',!!await until(async()=>!(await rb())&&(await A.evaluate(()=>log.filter(l=>l[0]==='go').length===2))&&(await ev(()=>__nh.game.cur?.m.id==='r1'))));
await ev(()=>{__nh.game.abort();__nh.api.step(1/60,1);__nh.ui.net.watch(__nh.game.cur?.m.id)});q=await until(async()=>{const r=await rb();return r&&r});ok('中途放棄算沒跑完',!!q&&q.rows.some(x=>x.startsWith('—|房主b|沒跑完')),q);
await A.evaluate(()=>N.done(40));await until(async()=>(await rb())?.rows[0].includes('0:40'));await ev(()=>document.querySelector('#rboard [data-a=close]').click());ok('按關閉就收掉',!await rb());
await B.evaluate(()=>N.leave());ok('朋友離開後名單更新',!!await until(async()=>(await A.evaluate(()=>N.players.size===1))&&(await ev(()=>__nh.ui.net.players.size===1))));
await ev(()=>__nh.ui.net.leave());ok('房主離開，朋友知道',!!await until(()=>A.evaluate(()=>!N.on&&log.some(l=>/房主離開/.test(l[1])))));
sv.close();await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,700));process.exit(1)});
