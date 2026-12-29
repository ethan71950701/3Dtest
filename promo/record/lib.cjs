const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const R=path.resolve(__dirname,'../..');
const T={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
exports.boot=async({w=1280,h=720,q='high',ls={}}={})=>{
const s=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=path.join(R,u==='/'?'index.html':u);fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>s.listen(0,r));
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));
await p.route(/fonts\.g/,r=>r.abort());await p.addInitScript(([q,ls])=>{localStorage.setItem('nh-q',q);localStorage.setItem('nh-fly','0');for(const k in ls)localStorage.setItem(k,ls[k])},[q,ls]);
const t0=Date.now();await p.goto(`http://localhost:${s.address().port}/?flat`);
await p.waitForFunction(()=>window.__nh&&!document.getElementById('menu').hidden,null,{timeout:300000});
await p.evaluate(()=>{const{api,game,ui,E}=__nh;api.manual=true;document.getElementById('go').click();api.setAuto(false);game.story.clear();game.story.wait=1e9;game.meet.want=()=>false;ui.glOn=false;ui.h.glitch=()=>{};E.dyn=1;
window.SS=(n)=>{for(let i=0;i<n;i++)api.step(1/60,1)}});
console.log('boot',(Date.now()-t0)/1000);
const people=()=>p.waitForFunction(()=>__nh.people&&__nh.people.ready&&__nh.people.rigs.length>1,null,{timeout:120000}).catch(()=>console.log('no people'));
const grab=async(f,ui=false)=>{ if(ui){await p.screenshot({path:f,...(f.endsWith('jpg')?{type:'jpeg',quality:93}:{})});return}
 const d=await p.evaluate(()=>new Promise(r=>{__nh.api.draw(1e-4);const c=document.getElementById('gl');r(c.toDataURL('image/jpeg',.94))}));fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'))};
return{p,ev:(f,a)=>p.evaluate(f,a),people,grab,end:async()=>{await b.close();s.close();process.exit()}}};
