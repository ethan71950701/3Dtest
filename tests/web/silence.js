// 對話選項：有「（沉默）」、沒有時限；鍵盤、點擊都選得到。OUT 截圖、PHONE=1
const {boot,ok}=require('./h');(async()=>{const ph=!!process.env.PHONE,O=process.env.OUT,t=await boot({w:ph?844:1152,h:ph?390:648,touch:ph}),{ev,p}=t;let q;
await ev(()=>{const{api,ui,game:G}=__nh;ui.glOn=false;ui.h.glitch=()=>{};api.setAuto(false);window.F=n=>{for(let i=0;i<n;i++){api.step(1/60,1);ui.frame(1/60)}};const S=G.story;S.clear();S.wait=1e9;window.ASK=()=>{S.clear();delete S.s.f.zz;S.say(['hua:你在想什麼？',{c:[['妳。',{zz:1},['hua:喔。']],['晚餐。',{zz:2},['hua:我就知道。']]],d:[{zz:0},['hua:不說也可以。']]}]);for(let i=0;i<400&&!S.choice;i++){S.skip();F(1)}}});
q=await ev(()=>{ASK();F(60*60);const L=[...document.querySelectorAll('#cc button')].map(b=>b.textContent.trim());return{L,still:!!__nh.game.story.choice}});ok('最後一個是（沉默），等一分鐘也不會自己略過',q.L.length===3&&/（沉默）/.test(q.L[2])&&q.still,q);
if(O){await ev(()=>{const st=__nh.api.storm;if(st)st.gl=0;for(let i=0;i<14;i++)__nh.api.draw(.05)});await p.screenshot({path:O+'silence.png'})}
q=await ev(()=>{dispatchEvent(new KeyboardEvent('keydown',{key:'3'}));F(5);const S=__nh.game.story;return{zz:S.s.f.zz,line:S.line?.text,open:!!S.choice}});ok('按 3 選沉默，接沉默的回應',q.zz===0&&/不說也可以/.test(q.line)&&!q.open,q);
q=await ev(()=>{const o={};ASK();document.querySelectorAll('#cc button')[2].click();F(5);o.a=__nh.game.story.s.f.zz;ASK();dispatchEvent(new KeyboardEvent('keydown',{key:'2'}));F(5);o.b=__nh.game.story.s.f.zz;return o});ok('點得到沉默，其他選項照舊',q.a===0&&q.b===2,q);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
