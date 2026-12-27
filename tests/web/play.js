// 假玩家：全新存檔從頭玩主線。真的按鍵開車、走路、打架、駭入，台詞照正常速度播，不畫光追（只在事件發生時拍照）。
// node play.js [從第幾段開始=0] [玩到第幾段=20]；OUT=截圖前綴；LOG=時間軸檔案；PHOTO=0 不拍照
const {boot}=require('./h'),fs=require('fs');const A=+(process.argv[2]||0),Z=+(process.argv[3]||20),OUT=process.env.OUT||'',LOG=process.env.LOG||'play.log',PHOTO=process.env.PHOTO!=='0';fs.writeFileSync(LOG,'');
(async()=>{const t=await boot({w:960,h:540}),{ev,p}=t;
await ev(async([A,F])=>{const{api,ui,game:G,pl,foot,arms,tr}=__nh,S=G.story;window.V=await import('/src/ways.js');window.W8=ms=>new Promise(r=>setTimeout(r,ms));api.setAuto(false);
if(A){S.clear();G.missions=G.missions.filter(q=>!q.story);S.s.i=A;S.s.called=false;S.wait=4;Object.assign(S.s.f,F);for(const m of S.steps.slice(0,A))S.s.f['x_'+m.id]=1}
const hyp=Math.hypot,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const B=window.BOT={T:0,log:[],shots:[],st:{},keys:{},hold:0,mis:null,sum:{},t0:0,last:{},stuck:0,rev:0,side:1,lane:4,fs:0,ftimer:0,done:false};
const L=(k,x)=>B.log.push([+B.T.toFixed(1),k,x]);B.L=L;const snap=n=>{if(!B.seen?.has(n)){(B.seen||=new Set()).add(n);B.shots.push(n)}};
const K=(k,d)=>{if(!!B.keys[k]===!!d)return;B.keys[k]=!!d;dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{key:k}))};B.K=K;const tap=k=>{dispatchEvent(new KeyboardEvent('keydown',{key:k}));B.up=k};
const fire=v=>{if(!!B.f===!!v)return;B.f=v;document.getElementById('ta').dispatchEvent(new PointerEvent(v?'pointerdown':'pointerup',{pointerType:'touch',bubbles:true}))};
const rel=()=>{for(const k in B.keys)K(k,0)};
const toast=ui.toast;ui.toast=function(x,m){L('提示',x);return toast.call(ui,x,m)};
const em=G.emit;G.emit=function(ty,d){if(['fail','busted','complete','start'].includes(ty))L(ty,d?.text||d?.why||d?.name||'');if(ty==='fail'){const s=B.sum[S.step?.id];if(s)s.fails.push(d?.why||d?.text||'?')}return em.call(this,ty,d)};
const down=foot.down;foot.down=function(w){L('倒下',w);B.cs&&B.cs.downs++;return down.call(this,w)};
/* 沿路線開車 */
const nav=()=>G.nav&&G.nav.length>1?[{x:pl.x,z:pl.z},...(()=>{let b=1e9,k=0;G.nav.forEach((q,i)=>{if(i>40)return;const d=hyp(q.x-pl.x,q.z-pl.z);if(d<b){b=d;k=i}});return G.nav.slice(k+1)})()]:G.route;const drive=(R,o={})=>{const v=pl.speed;B.press=false;if(!R||R.length<2){K('w',0);K('a',0);K('d',0);K('s',v>1);return}
 let look=clamp(v*.75,7,24),i=1,x=pl.x,z=pl.z,d=0;while(i<R.length-1&&d+hyp(R[i].x-x,R[i].z-z)<look){d+=hyp(R[i].x-x,R[i].z-z);x=R[i].x;z=R[i].z;i++}const s=hyp(R[i].x-x,R[i].z-z)||1,f=Math.min(1,(look-d)/s);let tx=x+(R[i].x-x)*f,tz=z+(R[i].z-z)*f;const ux=(R[i].x-x)/s,uz=(R[i].z-z)/s,on=!!pl.on;
 let ln=on?3:B.lane;/* 前面有車就換到旁邊 */const all=[...tr.cars,...G.cops.filter(c=>c.block)];for(const c of all){const cx=c.x+(c.ox||0)-pl.x,cz=c.z+(c.oz||0)-pl.z,a=cx*Math.sin(pl.yaw)+cz*Math.cos(pl.yaw),b=cx*Math.cos(pl.yaw)-cz*Math.sin(pl.yaw);if(a>2&&a<8+v*.9&&Math.abs(b)<2.4&&Math.abs((c.y||0)-pl.y)<2){B.dodge=60;B.dl=on?-ln:(ln>5?1.5:7.5);break}}if(B.dodge>0){B.dodge--;ln=B.dl}
 let tot=0;for(let j=1;j<R.length;j++)tot+=hyp(R[j].x-R[j-1].x,R[j].z-R[j-1].z);if(tot<18)ln*=.3;tx+=-uz*ln;tz+=ux*ln;if(!pl.on){const w=new Set(R.slice(0,8).map(q=>q.w).filter(Boolean));const q=V.detour(tx,tz,w);tx=q[0];tz=q[1]}
 const e=wrap(Math.atan2(tx-pl.x,tz-pl.z)-pl.yaw);let vm=o.fast?38:27;d=0;for(let j=1;j<R.length-1&&d<130;j++){d+=hyp(R[j].x-R[j-1].x,R[j].z-R[j-1].z);const a=Math.abs(wrap(Math.atan2(R[j+1].x-R[j].x,R[j+1].z-R[j].z)-Math.atan2(R[j].x-R[j-1].x,R[j].z-R[j-1].z)));if(a>.35)vm=Math.min(vm,Math.sqrt((a>1.2?90:260)+2*11*Math.max(0,d-8)))}if(o.stop!=null)vm=Math.min(vm,Math.sqrt(2*9*Math.max(0,tot-o.stop)));if(o.max)vm=Math.min(vm,o.max);if(Math.abs(e)>.9)vm=Math.min(vm,8);
 if(B.rev>0){B.rev--;K('w',0);K('s',1);K('a',e<0);K('d',e>0);return}
 K('a',e>.05);K('d',e<-.05);K('w',v<vm);K('s',v>vm+3);K('shift',!!o.fast&&v<vm-4&&Math.abs(e)<.1&&pl.boost>.4);
 if(vm>2&&v<1.2)B.stuck++;else B.stuck=0;if(B.stuck>70){B.stuck=0;B.rev=75;B.cs&&B.cs.stuck++;if(B.lastSt&&hyp(B.lastSt.x-pl.x,B.lastSt.z-pl.z)<12){if(++B.lastSt.n===4)L('卡車',[pl.x|0,pl.z|0,+pl.y.toFixed(1),G.state.objective].join(' '))}else B.lastSt={x:pl.x,z:pl.z,n:1}}};
/* 走路 */
const walk=(x,z,o={})=>{const d=hyp(x-pl.x,z-pl.z),a=wrap(Math.atan2(x-pl.x,z-pl.z)-pl.yaw);pl.yaw=wrap(pl.yaw+clamp(a,-.09,.09));if(o.aim==null)foot.e*=.9;const near=d<(o.r??1);K('w',!near&&Math.abs(a)<1);K('shift',d>9&&!o.slow);const sp=pl.speed;if(!near&&sp<.6&&Math.abs(a)<.5)B.fs++;else if(sp>1.5)B.fs=Math.max(0,B.fs-3);if(B.fs>25){B.fs=0;B.ftimer=45;B.side*=Math.random()<.3?1:-1;B.cs&&B.cs.fstuck++;tap(' ')}if(B.ftimer>0){B.ftimer--;K(B.side>0?'a':'d',1);K(B.side>0?'d':'a',0)}else{K('a',0);K('d',0)}return d};
const use=()=>{if(B.cool>0)return;B.cool=25;tap('f')};
const toCar=()=>{const c=G.beats.car?.()||foot.own;if(!c)return;if(foot.near&&foot.near===c||hyp(c.x-pl.x,c.z-pl.z)<2.6&&foot.near){K('w',0);use();return}const s=Math.sin(c.yaw),q=Math.cos(c.yaw),L1=[1,-1].map(e=>({x:c.x+q*e*1.9,z:c.z-s*e*1.9})).sort((a,b)=>hyp(a.x-pl.x,a.z-pl.z)-hyp(b.x-pl.x,b.z-pl.z));if(hyp(c.x-pl.x,c.z-pl.z)>120&&!(B.called>0)){B.called=60*20;L('叫車',hyp(c.x-pl.x,c.z-pl.z)|0);tap('x')}walk(L1[0].x,L1[0].z,{r:.4})};
const foes=()=>G.gigs.foes.filter(f=>!f.wreck&&f.mode!=='gone'&&!f.dead);
const shoot=f=>{const d=hyp(f.x-pl.x,f.z-pl.z),a=wrap(Math.atan2(f.x-pl.x,f.z-pl.z)-pl.yaw);pl.yaw=wrap(pl.yaw+clamp(a,-.12,.12));foot.e=Math.atan2((f.y+(f.man?1.1:.2))-(pl.y+foot.h+1.6),d);if(arms.w?.melee){if(B.pk!==1){B.pk=1;arms.pick(0)}}fire(Math.abs(a)<.12&&(B.n%14)<9);K('w',d>16);K('s',0)};
const punch=f=>{const d=hyp(f.x-pl.x,f.z-pl.z);if(!arms.w?.melee&&!B.pf){B.pf=1;arms.pick(4)}if(d>1.6){walk(f.x,f.z,{r:1.3});fire(0)}else{K('w',0);pl.yaw=wrap(pl.yaw+clamp(wrap(Math.atan2(f.x-pl.x,f.z-pl.z)-pl.yaw),-.15,.15));fire(B.n%24<4)}};
const go=(q,o)=>{if(!B.rt||B.rt.x!==q.x||B.n%20===0)B.rt={x:q.x,z:q.z,R:G.go(pl,q,true)};drive([{x:pl.x,z:pl.z},...B.rt.R.slice(1),...(B.rt.R.length<2?[q]:[])],o)};
const flee=()=>{/* 甩警察：一直往離警察遠的路口開 */if(!B.fl||hyp(B.fl.x-pl.x,B.fl.z-pl.z)<25||B.n%900===0){let b=null,bs=-1e9;for(let k=0;k<30;k++){const q={x:(Math.random()*12-6|0)*120,z:(Math.random()*10-4|0)*120},d=hyp(q.x-pl.x,q.z-pl.z);if(d<200||d>520)continue;const s=Math.min(400,...G.cops.filter(c=>c.chasing).map(c=>hyp(c.x-q.x,c.z-q.z)))-(Math.abs(wrap(Math.atan2(q.x-pl.x,q.z-pl.z)-pl.yaw))>1.2?200:0);if(s>bs){bs=s;b=q}}B.fl=b||{x:0,z:0}}go(B.fl,{fast:true})};
const out=()=>{K('w',0);K('a',0);K('d',0);if(!foot.brake)use()};
B.tick=()=>{B.n=(B.n||0)+1;if(B.up){dispatchEvent(new KeyboardEvent('keyup',{key:B.up}));B.up=null}B.cool=Math.max(0,(B.cool||0)-1);B.called=Math.max(0,(B.called||0)-1);const c=G.cur,m=c?.m,b=G.beats.step,F=!!pl.foot,h=G.heatP>=1,s=G.state;
 if(S.choice){B.ct=(B.ct||0)+1;if(B.ct===130){L('選擇',S.choice.c.map(q=>q[0]).join('／'));snap('選擇-'+S.step?.id);tap('1')}}else B.ct=0;
 if(ui.mode==='hack'){const q=ui.brk;rel();if(!q.end){if(q.kind==='ring'){if(q.off<.3&&B.cool<1){B.cool=8;tap(' ')}}else{B.hk=(B.hk||0)+1;if(B.hk%240===0)q.solve()}}return}
 if(ui.mode!=='drive'){L('畫面',ui.mode);ui.closeMenu?.();ui.hideCard?.();return}if(foot.film||G.lifts.ride||G.zips.ride||pl.hold){if(!pl.hold)rel();return}if(G.meet.talk){rel();return}if(G.dead>0){rel();return}
 if(!(b?.on==='fight'||b?.on==='wreck'||G.gigs.hot||(b?.on==='steal')))fire(0);if(b?.on!=='wreck'){K('e',0)}
 const g=s.target,pr=G.gigs.prompt,d=g?hyp(g.x-pl.x,g.z-pl.z):1e9;
 if(!c){if(F){if(G.meet.want(G.lead?.id)&&G.meet.actor?.p){if(pr?.k==='meet'){rel();use();return}const a=G.meet.actor.at;walk(a.x,a.z,{r:1.5});return}toCar();return}
  if(h)return flee();if(G.lead){if(G.meet.want(G.lead.id)&&G.meet.actor&&hyp(G.meet.actor.at.x-pl.x,G.meet.actor.at.z-pl.z)<24)return out();if(d<30&&G.meet.want(G.lead.id)){drive([{x:pl.x,z:pl.z},g],{stop:2,max:8});return}drive(G.route.length>1?G.route:g?[{x:pl.x,z:pl.z},g]:null);return}
  if(G.school.now){B.er=(B.er||0)+1;if(B.er===1)L('順路小事',G.school.now.text||G.school.now.id);if(B.er===240){L('跳過順路小事',G.school.now.id);snap('小事-'+G.school.now.id);G.abort()}drive(null);return}B.er=0;drive(null);return}
 if(c.beat){const on=b?.on;
  if(on==='car'){if(F)toCar();return}
  if(h&&on!=='lose'&&on!=='lure'&&!F&&!b.hot)return flee();
  if(on==='foot')return F?rel():(d<28||G.route.length<2)?out():drive(G.route.length>1?G.route:[{x:pl.x,z:pl.z},g||pl],{stop:6});
  if(on==='burn'){B.bt=(B.bt||0)+1;if(!F&&pr?.k==='burn'&&B.bt>200){B.bt=0;use()}else if(pr)drive(null);return}
  if(on==='lose')return F?toCar():flee();if(on==='lure'){if(F)return toCar();const v={x:Math.round(pl.x/120)*120,z:Math.round(pl.z/120)*120};if(!B.lu||hyp(B.lu.x-pl.x,B.lu.z-pl.z)<22||B.n%1500===0)B.lu={x:clamp(v.x+(Math.random()<.5?240:-240),-600,600),z:clamp(v.z+(Math.random()<.5?240:-240),-600,600)};return go(B.lu,{max:16})}
  if(on==='wreck'){K('e',!!arms.target);if(arms.target&&B.n%90===0)tap('t');if(!B.lu||hyp(B.lu.x-pl.x,B.lu.z-pl.z)<22)B.lu={x:Math.round(pl.x/120+(Math.random()<.5?2:-2))*120,z:Math.round(pl.z/120)*120};return go(B.lu,{max:13})}
  if(on==='find'){if(F)return toCar();return go({x:b.to[0],z:b.to[1]},{max:20})}
  if(on==='hold'||on==='in'||on==='out'||on==='gone'){if(F)return toCar();if(on==='gone'){const q=V.probe(pl.on||{id:'sky',i:0},pl.x,pl.z),a=V.at('sky',q.s+20,-3);return drive([{x:pl.x,z:pl.z},a],{})}if(on==='hold'){const q=V.probe(pl.on||{id:'low',i:0},pl.x,pl.z),a=V.at('low',q.s+16,-3),e=wrap(Math.atan2(a.x-pl.x,a.z-pl.z)-pl.yaw);K('w',1);K('s',0);K('a',e>.04);K('d',e<-.04);return}return drive(G.route.length>1?G.route:[{x:pl.x,z:pl.z},g||pl])}
  if(on==='reach')return F?toCar():drive(G.route.length>1?G.route:g?[{x:pl.x,z:pl.z},g]:null,{stop:4});
  if(on==='hear'){rel();return}
  if(on==='fight'){if(!F)return out();const f=(G.beats.gang||[]).filter(f=>!f.wreck&&!f.dead).sort((a,b)=>hyp(a.x-pl.x,a.z-pl.z)-hyp(b.x-pl.x,b.z-pl.z))[0];if(f)punch(f);else rel();return}
  if(on==='thief'){if(!F)return;const y=pl.y+foot.h;if(y>10){const l=G.beats.lift;if(pr?.k==='lift'){rel();use();return}walk(l.x,l.z,{r:.5});return}const a=G.beats.thief?.at||G.beats.car();if(a)walk(a.x,a.z,{r:2});return}
  if(on==='steal'){if(!F)return d<30?out():drive(G.route.length>1?G.route:[{x:pl.x,z:pl.z},g]);if(pr?.k==='den'||(pr?.k==='lift'&&pl.y+foot.h<20)){rel();use();return}const H=foes().filter(f=>f.mode==='hunt');if(H.length){const f=H.sort((a,b)=>hyp(a.x-pl.x,a.z-pl.z)-hyp(b.x-pl.x,b.z-pl.z))[0];return shoot(f)}fire(0);const D=G.beats.den;if(D?.crate&&!D.crate.open&&pl.y+foot.h>20){if(!foot.low&&!B.lw){B.lw=1;tap('c')}if(!B.dp||B.n%60===0)B.dp=G.gigs.thugs.path(D,pl.x,pl.z,D.crate.x,D.crate.z);const w=B.dp.find(q=>hyp(q[0]-pl.x,q[1]-pl.z)>1)||[D.crate.x,D.crate.z];walk(w[0],w[1],{r:.3,slow:true})}else if(g)walk(g.x,g.z,{r:.5});return}
  if(on==='away'){if(foot.low&&B.lw){B.lw=0;tap('c')}if(pr?.k==='zip'){rel();use();return}walk(-425.2,-185.2,{r:.6});return}
  if(!F){if(d<30||(on==='room'&&d<38))return out();return drive(G.route.length>1?G.route:g?[{x:pl.x,z:pl.z},g]:null,{stop:12})}
  if(pr&&(pr.k==='meet'||pr.k==='bell')){rel();use();return}if(on==='top'){if(pr?.k==='lift'){rel();use();return}}
  if(b.high&&pl.y+foot.h<20){const l=G.beats.lift;if(pr?.k==='lift'){rel();use();return}walk(l.x,l.z,{r:.5});return}
  if(on==='talk'&&G.beats.guest?.p){const a=G.beats.guest.p;walk(a.x,a.z,{r:1.6});return}if(on==='room'&&hyp(b.to[0]-pl.x,b.to[1]-pl.z)>4&&!(Math.abs(pl.z-b.to[1])<.8&&pl.x>b.to[0])){walk(b.to[0]+9,b.to[1],{r:.5});return}if(g)walk(g.x,g.z,{r:.6});else rel();return}
 if(c.walk){const J=G.gigs;if(!F){if(c.stage==='drive'||c.stage==='leave')return h?flee():drive(G.route.length>1?G.route:g?[{x:pl.x,z:pl.z},g]:(()=>{const a=pl.yaw;return[{x:pl.x,z:pl.z},{x:pl.x+Math.sin(a)*40,z:pl.z+Math.cos(a)*40}]})(),{stop:c.goal?6:null});return out()}
  if(c.stage==='back'||c.stage==='leave')return toCar();if(J.job)return rel();const H=foes().filter(f=>f.mode==='hunt');if(H.length){const f=H.sort((a,b)=>hyp(a.x-pl.x,a.z-pl.z)-hyp(b.x-pl.x,b.z-pl.z))[0];return shoot(f)}
  if(pr?.k==='use'||(pr?.k==='scan'&&!(J.ping>0)&&B.n%200<3)){rel();use();return}const q=J.pts.filter(q=>!q.done&&!q.seen).sort((a,b)=>hyp(a.x-pl.x,a.z-pl.z)-hyp(b.x-pl.x,b.z-pl.z))[0];if(q)walk(q.x,q.z,{r:1.2});else rel();return}
 if(F)return toCar();
 if(m.type==='drift'){/* 原地繞圈甩尾 */K('w',1);K('a',1);K(' ',B.n%100<12);if(hyp(pl.vx,pl.vz)<1&&B.n%200>150){K('w',0);K('s',1)}else K('s',0);return}
 if(m.type==='chase')return flee();if(h&&c.hot&&c.i)return flee();if(c.open){const o=c.open[0];return go(o.pts[0],{})}
 drive(G.route.length>1?G.route:g?[{x:pl.x,z:pl.z},g]:null,{fast:m.type==='race',stop:m.type==='race'?null:c.i===c.pts.length-1?3:null})};
/* 每一步之後記錄 */
B.watch=()=>{const c=G.cur,id=S.step?.id||'end',key=id;if(B.mis!==key){if(B.cs){B.cs.end=B.T;L('段落結束',B.mis)}B.mis=key;B.cs=B.sum[key]={i:S.s.i,beg:B.T,drive:0,foot:0,talk:0,quiet:0,maxq:0,km:0,hits:0,stuck:0,fstuck:0,downs:0,fails:[],cut:[],start:null};L('====段落',`${S.s.i+1} ${S.step?.name||'結局'}`);rel();B.lu=B.fl=B.rt=null;B.pf=B.pk=B.lw=0}
 const s=B.cs,dt=1/60;if(c&&s.start==null){s.start=B.T;snap('開始-'+id)}pl.foot?s.foot+=dt:s.drive+=dt;if(!pl.foot)s.km+=pl.speed*dt/1000;const busy=!!S.line;if(busy)s.talk+=dt;/* 安靜：沒有台詞也沒有新目標 */
 const o=G.state.objective||'',ln=S.line?.text||S.line?.t||(S.line?JSON.stringify(S.line).slice(0,80):'');const oo=o.replace(/\d+/g,'#');if(oo!==B.last.o){B.last.o=oo;L('目標',o);B.q=0}
 if(S.line!==B.last.lr){if(B.last.lr&&B.last.left>.6&&!B.last.sk){s.cut.push([B.last.ln.slice(0,24),+B.last.left.toFixed(1)])}B.last.lr=S.line;if(S.line){L('台詞',`${S.line.who||''}:${ln}`);B.q=0}}B.last.left=S.left;B.last.ln=ln;
 B.q=(B.q||0)+dt;if(!busy)s.quiet+=dt;if(B.q>s.maxq){s.maxq=B.q;s.mq=o}
 const bt=c?.beat?c.n+':'+G.beats.step?.on:'';if(bt!==B.last.b){B.last.b=bt;if(bt){L('事件',bt);snap(`${id}-${bt.replace(':','')}`);B.fs=0}}
 if(pl.hit>(B.last.hit||0)+.12)s.hits++;B.last.hit=pl.hit;const pt=G.gigs.prompt?.t||'';if(pt!==B.last.pt){B.last.pt=pt;if(pt)L('按鍵',pt)}const pp=[pl.x,pl.y+(pl.foot?.h||0),pl.z];
 if(B.T-s.beg>(s.start==null?420:600)&&!s.bail){s.bail=true;L('!!假玩家過不去',`${o} @${pp.map(v=>v|0)} 事件${bt}`);snap('卡住-'+id);const m=S.step;if(!c){if(pl.foot&&foot.own)foot.enter(foot.own,true);G.standDown(true);Object.assign(pl,{x:m.x,z:m.z,y:0,on:null,yaw:m.yaw,vx:0,vz:0});G.meet.met.add(m.id);if(!S.s.called){S.s.called=true;S.unlock()}G.begin(m.id)}setTimeout(()=>{},0);B.force=true}
 if(B.force&&G.cur){B.force=false;if(pl.foot&&foot.own)foot.enter(foot.own,true);G.complete(1,99,'')}};
B.run=async n=>{for(let i=0;i<n;i++){if(!ui.frozen){try{B.tick()}catch(e){L('假玩家錯誤',e.message+(e.stack||'').split('\n')[1]);if((B.err=(B.err||0)+1)>20)return}}if(pl.foot)foot.camera(__nh.E.cam);else{__nh.E.cam.position.set(pl.x-Math.sin(pl.yaw)*6,pl.y+3,pl.z-Math.cos(pl.yaw)*6)}api.step(1/60,1);ui.frame(1/60);B.T+=1/60;B.watch();if(ui.mode==='hack'||i%240===0)await W8(ui.mode==='hack'?5:4);if(B.shots.length)return}};
},[A,process.env.FLAGS?JSON.parse(process.env.FLAGS):{}]);
let k=0,errs=0;const t0=Date.now();for(;;){const o=await ev(async()=>{const B=BOT;await B.run(1800);const o={T:B.T,log:B.log.splice(0),shots:B.shots.splice(0),i:__nh.game.story.s.i,end:__nh.game.story.s.end};return o});for(const l of o.log)fs.appendFileSync(LOG,l.join('\t')+'\n');
if(PHOTO)for(const n of o.shots){await ev(()=>{for(let i=0;i<4;i++)__nh.api.draw(.016)});await p.screenshot({path:`${OUT}${String(k++).padStart(3,'0')}-${n}.png`,timeout:60000}).catch(()=>{})}
if(o.i>=Z||o.end||o.T>60*150||Date.now()-t0>(+process.env.MAX||1500)*1000)break}
const sum=await ev(()=>BOT.sum);fs.writeFileSync(LOG+'.json',JSON.stringify(sum));for(const id in sum){const s=sum[id];console.log(`${s.i+1} ${id} 共${((s.end||0)-s.beg).toFixed(0)}秒 開到起點${s.start==null?'-':(s.start-s.beg).toFixed(0)} 開車${s.drive|0} 走路${s.foot|0} 說話${s.talk|0} 最久沒事${s.maxq|0}(${s.mq}) ${s.km.toFixed(2)}km 撞${s.hits} 卡${s.stuck}/${s.fstuck} 倒${s.downs} 失敗${s.fails.join('|')||0} 截斷${s.cut.length} ${s.bail?'★假玩家過不去':''}`)}
console.log('真實秒數',(Date.now()-t0)/1000|0);await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,900));process.exit(1)});
