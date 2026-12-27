// 逐一完成每個步行任務；參數：起訖索引、stub=用假的 ui.breach
const {boot,ok}=require('./h'),lib=require('./lib');const [a,b,stub]=[+process.argv[2]||0,+(process.argv[3]||9),process.argv[4]];
(async()=>{const t=await boot();await t.ev(lib);if(stub)await t.ev(()=>{const u=__nh.ui;u.breach=o=>{window.BR=(window.BR||0)+1;u.mode='hack';u.brk={o,solve(){u.brk=null;u.mode='drive';o.done(true)}}};u.breachClose=()=>{if(!u.brk)return;const o=u.brk.o;u.brk=null;u.mode='drive';o.done(false)}});
const ids=['n2','n4','n10'];
for(const id of ids.slice(a,b)){const r=await t.ev((id)=>{const{game:G,pl,foot,ui}=__nh,g=G.gigs,L=[];G.missions=G.missions.filter(q=>!q.story);const st=G.story;st.clear();st.s.i=st.steps.findIndex(q=>q.id===id);st.s.called=true;st.s.f.more=1;st.unlock();const m=G.missions.find(q=>q.id===id);G.standDown(true);G.health=1;foot.hp=1;const money=G.data.money;
 car({x:m.x+40,z:m.z,y:0});L.push(['接',G.accept(id),G.book]);S(3);car({x:m.x,z:m.z,y:0});S(3);const c=G.cur;if(!c)return{L,fail:'沒開始',near:G.state.near};L.push(c.stage,G.state.objective);
 if(c.stage==='drive'){goalcar();S(4);L.push(c.stage)}
 // 可達性：從下車點用 0.6 公尺格走到每個點
 outc();S(3);L.push(['步行',!!pl.foot,c.stage]);if(!pl.foot)return{L,fail:'下不了車',toast:document.getElementById('toast').textContent};
 const reach=()=>{const st=.6,q=[[0,0]],seen=new Set(['0,0']),x0=pl.x,z0=pl.z,need=new Set(g.pts.map((p,i)=>i));while(q.length&&need.size&&seen.size<250000){const[i,j]=q.pop();const x=x0+i*st,z=z0+j*st;for(const k of [...need])if(Math.hypot(g.pts[k].x-x,g.pts[k].z-z)<2.4)need.delete(k);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const s=(i+a)+','+(j+b);if(seen.has(s)||Math.hypot((i+a)*st,(j+b)*st)>130)continue;const X=x0+(i+a)*st,Z=z0+(j+b)*st;seen.add(s);if(foot.free(X,Z))q.unshift([i+a,j+b])}}return[...need]};L.push(['走不到',reach()]);
 const near=(p)=>{const d=[[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].find(([x,z])=>foot.free(p.x+x,p.z+z))||[1.6,0];put({x:p.x+d[0],z:p.z+d[1],y:p.y,on:p.on});face(p)};
 if(m.kind==='clear'){foot.safe=0;let n=0;const E=__nh.E;while(c.stage==='work'&&n++<900){const d=g.foes.filter(d=>!d.wreck&&d.mode!=='gone').sort((a,b)=>Math.hypot(a.x-pl.x,a.z-pl.z)-Math.hypot(b.x-pl.x,b.z-pl.z))[0];foot.hp=1;if(d&&d.alt<4){face(d);foot.camera(E.cam);E.cam.updateMatrixWorld();window.LOCK=1;dispatchEvent(new MouseEvent('mousedown',{button:0}))}S(4);dispatchEvent(new MouseEvent('mouseup',{button:0}));window.LOCK=0;S(2)}L.push(['清除',n,c.stage,c.wave])}
 else{for(const d of g.foes)d.x+=500,d.route.forEach(q=>q.x+=500);
  for(const p of [...g.pts]){if(p.done||c.stage!=='work')continue;near(p);S(2);const pr=g.prompt?.t;if(m.kind==='find'&&p.i===0){}TAP('f');if(ui.mode==='hack'){ui.brk.solve();ui.brk.close()}S(230);L.push([p.i,pr,p.done||p.seen])}
  if(m.boom){L.push(['裝完',c.armed,G.state.objective]);const o=foot.own;put({x:o.x-30,z:o.z+2,y:0});let q=null;for(let i=0;i<40&&!q;i++){put({x:o.x-10-i*2,z:o.z,y:0});S(1);q=g.prompt}L.push(q?.t);TAP('f');S(240);L.push([c.stage,G.heatP.toFixed(2)])}}
 if(c.stage==='guard'){let i=0;for(;i<60*70&&c.stage==='guard';i++){foot.hp=1;S(1)}L.push(['守住',i/60|0,c.stage])}
 L.push([c.stage,G.state.objective,c.limit&&+(c.limit-c.t).toFixed(0)]);const hp=foot.hp;L.push(['上車',inc(),!pl.foot,c.stage]);S(3);L.push(G.state.objective);if(G.heatP>=1){G.standDown(true);S(2);L.push(G.state.objective)}
 if(m.end){goalcar();S(4)}else{car({x:m.x-200,z:m.z,y:0});S(4)}
 for(let i=0;i<1500&&(st.busy||st.after);i++){if(st.choice)st.answer(0);st.skip();S(1)}L.push(['旗標',JSON.stringify(st.s.f),st.step.id]);return{L,done:!G.cur&&st.s.f['x_'+id]===1,best:m.best,gain:G.data.money-money,card:document.getElementById('card').innerText.replace(/\s+/g,' '),foes:g.foes.length}},id);ok(id,r.done&&r.gain>0,r)}
if(stub)console.log('breach 次數',await t.ev(()=>window.BR));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,900));process.exit(1)});
