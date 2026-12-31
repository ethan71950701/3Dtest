// 攝影棚：不開遊戲看車輛造型。THREE=three 套件資料夾 REF=參考模型資料夾 ROOT=遊戲資料夾 node run.js out.png 視角,… 項目,…   項目：數字=我們的車（TYPES 索引）、數字L=低模、數字S=零件掉光、r:名字:車長[:f 翻轉]=參考模型。W=格寬
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const S=__dirname,GAME=path.resolve(process.env.ROOT||'.');
const M={three:process.env.THREE,game:GAME,ref:process.env.REF||S+'/ref'};const T={'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary'};
(async()=>{const s=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),[,a,...b]=u.split('/'),f=a==='page.html'?S+'/page.html':M[a]&&path.join(M[a],...b);fs.readFile(f||'x',(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(u)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>s.listen(0,r));
const w=+(process.env.W||480),h=Math.round(w*9/16),b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:w,height:h}});p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));p.on('console',m=>m.type()==='error'&&console.log('ERR',m.text().slice(0,200)));
await p.goto(`http://localhost:${s.address().port}/page.html?col=${process.env.COL||0x3f5f86}`);await p.waitForFunction(()=>window.ready,null,{timeout:20000});const V=process.argv[3].split(',').map(v=>isNaN(+v)?v:+v),I=process.argv[4].split(',');const out=[];
for(const it of I){let info;if(it[0]==='r'){const[,n,l,f]=it.split(':');info=await p.evaluate(([n,l])=>ref(n,l),[n,+l]);if(f)await p.evaluate(()=>flip())}else info=await p.evaluate(([k,lo,st])=>own(k,lo,st),[parseInt(it),/L$/.test(it),/S$/.test(it)]);console.log(it,JSON.stringify(info,(k,v)=>typeof v==='number'?+v.toFixed(2):v));if(process.env.PROF)console.log(JSON.stringify(await p.evaluate(()=>prof())));
for(const v of V){await p.evaluate(([v,w,h])=>view(v,w,h),[v,w,h]);const f=process.argv[2]+'._'+out.length+'.png';await p.screenshot({path:f});out.push(f)}}
await b.close();s.close();process.on('exit',()=>out.forEach(f=>{try{fs.unlinkSync(f)}catch{}}));require('child_process').execFileSync('python3',['-c',`
import sys
from PIL import Image
F=sys.argv[4:];n=int(sys.argv[2]);w=int(sys.argv[3]);h=round(w*9/16);W=Image.new('RGB',(n*w,-(-len(F)//n)*h))
for i,f in enumerate(F): W.paste(Image.open(f).convert('RGB'),(i%n*w,i//n*h))
W.save(sys.argv[1])`,process.argv[2],String(V.length),String(w),...out])})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)});
