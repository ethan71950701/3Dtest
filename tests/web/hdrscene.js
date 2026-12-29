// HDR 著色器：暗部與一般亮度不變，燈與招牌超過一般白色。OUT=截圖前綴
const {boot,ok}=require('./h');(async()=>{const t=await boot({w:960,h:540,q:'high'}),{ev,p}=t;
await ev(()=>{const{api,ui,game:G}=__nh;G.story.clear();G.missions=G.missions.filter(m=>!m.story);G.story.s.called=false;G.story.wait=1e9;for(let i=0;i<60;i++){api.step(1/60,1);ui.frame(1/60)}for(let i=0;i<10;i++)api.draw(1/60)});
const read=(peak)=>ev((peak)=>{const{api,E}=__nh;Object.defineProperty(E,'peak',{get:()=>peak,set(){},configurable:true});api.manual=true;const g=document.getElementById('gl');api.draw(1e-4);const c=document.createElement('canvas');c.width=g.width;c.height=g.height;const x=c.getContext('2d');x.drawImage(g,0,0);const d=x.getImageData(0,0,c.width,c.height).data,k=Math.pow(peak,1/2.2),out=[];for(let i=0;i<d.length;i+=4*7)out.push(Math.pow(Math.max(d[i],d[i+1],d[i+2])/255*k,2.2));out.sort((a,b)=>a-b);const q=f=>Math.round(out[Math.floor(out.length*f)]*1000)/1000;return{p50:q(.5),p90:q(.9),p99:q(.99),p999:q(.999),over1:Math.round(out.filter(v=>v>1.05).length/out.length*1000)/10}},peak);
const a=await read(1),b=await read(3.5);console.log('SDR',JSON.stringify(a),'HDR',JSON.stringify(b));
ok('一般亮度幾乎不變',Math.abs(a.p50-b.p50)<0.02&&b.p90<a.p90*1.35+0.02,{a,b});ok('最亮的部分超過一般白色，但只占少數',b.p999>1.3&&b.over1>0.05&&b.over1<8,{a,b});
await t.end()})().catch(e=>{console.log('掛',e.message.slice(0,500));process.exit(1)});
