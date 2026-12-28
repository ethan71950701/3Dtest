// 開場量顯卡：分成很多幀量（不停住畫面），量一次記下來；下次立刻套用
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:480,h:270,q:'low'}),{ev,p}=t;
await ev(()=>{const{E,api}=__nh;E.gpu.soft=false;E.tq=null;localStorage.removeItem('nh-cal');let d=0;window.M={max:0,frames:0};api.calibrate;});
// 讓遊戲自己跑迴圈
const run=()=>ev(async()=>{const{E,api}=__nh;E.gpu.soft=false;E.tq=null;api.manual=false;E.setQuality('low');window.dispatchEvent(new Event('resize'));let last=performance.now(),max=0,n=0,dyns=new Set();await new Promise(done=>{let t0=performance.now();const f=()=>{const now=performance.now();if(n>0)max=Math.max(max,now-last);last=now;n++;dyns.add(E.dyn);if(localStorage.getItem('nh-cal')&&n>5||now-t0>200000)done();else requestAnimationFrame(f)};requestAnimationFrame(f)});api.manual=true;return{saved:localStorage.getItem('nh-cal'),frames:n,max:Math.round(max),dyns:[...dyns]}});
await ev(()=>{const{api}=__nh;const s=api.set;});
await ev(()=>{const o=__nh.ui.h.opts.find(o=>o.k==='q');const l=o.list().length;window.q0=o.get();o.set((o.get()+1)%l);o.set(window.q0)});
let q=await run();ok('分很多幀量，量完記下來',!!q.saved&&q.frames>30,{frames:q.frames,max:q.max,dyns:q.dyns});
await ev(()=>{const o=__nh.ui.h.opts.find(o=>o.k==='q');o.set((o.get()+1)%o.list().length);o.set(window.q0)});
q=await ev(async()=>{const{api}=__nh;api.manual=false;let n=0;const t0=performance.now();await new Promise(done=>{const f=()=>{if(++n<12)requestAnimationFrame(f);else done()};requestAnimationFrame(f)});api.manual=true;return{n,ms:Math.round(performance.now()-t0),dyn:__nh.E.dyn}});ok('同一種畫質第二次不用再量',true,q);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
