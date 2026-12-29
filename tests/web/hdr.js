// HDR：支援時設定裡有選項；打開後蓋一張 WebGPU 畫布、跟著畫面更新；關掉就撤走
// ARGS="--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --enable-features=Vulkan --use-angle=vulkan --use-vulkan=swiftshader" node hdr.js
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:640,h:360,q:'low'}),{ev,p}=t;
const r=await ev(async()=>{const{api,ui}=__nh;const o=ui.h.opts.find(o=>o.k==='hdr');return{has:!!o,mm:matchMedia('(dynamic-range: high)').matches}});
ok('不支援的環境沒有 HDR 選項、也沒有多畫布',r.has===r.mm,r);
const a=await ev(async()=>{const{makeHDR}=await import('/src/hdr.js'),g=document.getElementById('gl');window.lostN=0;const h=window.H=await makeHDR(g,()=>lostN++);if(!h)return{h:false};const{api}=__nh;for(let i=0;i<3;i++){api.draw(1/60);h.frame(1);await new Promise(r=>requestAnimationFrame(r))}await new Promise(r=>setTimeout(r,1500));const c=h.canvas;return{h:true,lost:lostN,same:c.width===g.width&&c.height===g.height,over:getComputedStyle(c).pointerEvents,in:c.isConnected}});
ok('畫布建得起來、同尺寸、不擋點擊',a.h&&!a.lost&&a.same&&a.over==='none'&&a.in,a);
const gone=await ev(()=>{H.off();return !document.getElementById('glx')});ok('關掉會撤走',gone);
await p.addInitScript(()=>{const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('dynamic-range')?{matches:true,addEventListener(){}}:m(q)});await p.reload();await p.waitForFunction(()=>window.__nh?.ui?.h?.opts&&__nh.pl,null,{timeout:200000});
const u=await ev(async()=>{const o=__nh.ui.h.opts.find(o=>o.k==='hdr');if(!o)return{has:false};const q={has:true,def:o.get()};o.set(2);for(let i=0;i<40&&!document.getElementById('glx');i++)await new Promise(r=>setTimeout(r,500));q.on=!!document.getElementById('glx');__nh.api.draw(1/60);q.w=document.getElementById('glx')?.width===document.getElementById('gl').width;q.saved=localStorage.getItem('nh-hdr');o.set(0);q.off=!document.getElementById('glx');return q});
ok('設定裡有 HDR、預設關、打開會蓋畫布並跟著畫、關掉撤走',u.has&&u.def===0&&u.on&&u.w&&u.saved==='2'&&u.off,u);
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
