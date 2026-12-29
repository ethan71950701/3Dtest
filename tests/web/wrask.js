// 沒登入破紀錄的暱稱卡片：手機點得到、打得進字、按上榜會送出（雲端用假的）。OUT=截圖
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:844,h:390,touch:true,q:'low'}),{ev,p,errs}=t;
await ev(()=>{const{ui,G}=__nh;ui.setDev('touch');window.sent=[];window.fake={on:true,linked:false,call:async(u,b)=>{if(u==='/wr')return{guest:1,wr:{}};sent.push(b);return b.name==='撞名'?{err:'taken'}:{record:true}}};
 localStorage.removeItem('nh-wr-name');ui.ghost.guest(fake,{race:'d1',t:83.2,kind:0,d:'[]'})});
await new Promise(r=>setTimeout(r,500));ok('跳出暱稱卡片',await p.locator('#wrask').count()===1);
const tap=async(sel)=>{const r=await p.locator(sel).boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);await new Promise(r=>setTimeout(r,400))};
await tap('#wrask input');ok('手指點得到輸入框',await ev(()=>document.activeElement===document.querySelector('#wrask input')));
await p.keyboard.press('Control+A');await p.keyboard.type('撞名');if(process.env.OUT)await p.screenshot({path:process.env.OUT,timeout:200000});await tap('#wrask .pri');ok('撞名會叫你換',await ev(()=>document.querySelector('#wrask small')?.textContent.includes('有人用了')));
await tap('#wrask input');await p.keyboard.press('Control+A');await p.keyboard.type('阿凱 v');await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');await p.keyboard.press('Enter');await new Promise(r=>setTimeout(r,500));
ok('換名後送出並收起',await ev(()=>!document.getElementById('wrask')&&sent.at(-1).name==='阿凱'&&localStorage.getItem('nh-wr-name')==='阿凱'&&/^[0-9a-f]{48}$/.test(sent.at(-1).id)),await ev(()=>sent.at(-1)));
ok('打字時沒有觸發遊戲操作',await ev(()=>__nh.ui.mode==='drive'),await ev(()=>__nh.ui.mode));ok('沒有錯誤',!errs.length,errs.slice(0,3));await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,400));process.exit(1)});
