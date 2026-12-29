// 手機（有橫向外框）按「有新版，點我更新」要真的換到新版。伺服器照 GitHub Pages 給 max-age=600。
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),R=process.env.ROOT;
let next=false;const NEW='2099.01.01-01';
const s=http.createServer((q,r)=>{const u=q.url.split('?')[0],f=path.join(R,u.endsWith('/')?u+'index.html':u);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}let t=d;if(next&&/(version\.js|index\.html)$/.test(f)){const old=/VERSION = '([^']+)'/.exec(fs.readFileSync(R+'/src/version.js','utf8'))[1];t=String(d).split(old).join(NEW)}
 r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600'});r.end(t)})});
s.listen(0,async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},screen:{width:390,height:844},isMobile:true,hasTouch:true}),p=await c.newPage();
const ver=async()=>{for(let i=0;i<120;i++){const f=p.frames().find(x=>x!==p.mainFrame());try{const t=f&&await f.evaluate(()=>document.querySelector('.ver')?.textContent);if(t&&!/檢查中|點我檢查/.test(t))return t}catch{}await new Promise(r=>setTimeout(r,1000))}return'沒出現'};
await p.goto(`http://localhost:${s.address().port}/`);const a=await ver();console.log('OK  開啟時',a);next=true;await p.reload();const m=await ver();console.log('OK  重新整理後',m);
const f=p.frames().find(x=>x!==p.mainFrame());await f.evaluate(()=>document.querySelector('.ver').click());await new Promise(r=>setTimeout(r,8000));const z=await ver();const good=z.startsWith('版本 '+NEW);console.log(good?'OK':'FAIL','按更新後是新版',z);await b.close();s.close()});
