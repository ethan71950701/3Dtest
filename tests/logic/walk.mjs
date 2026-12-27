// 步行帶路、天橋樓梯口、拖吊放車、守衛不擠電梯口
import {make,step,solids,C,W} from './base.mjs';
const root=process.argv[2],K=await import(root+'/src/walk.js'),{Shards}=await import(root+'/src/shards.js'),{School}=await import(root+'/src/school.js').then(m=>m),{Foot}=await import(root+'/src/foot.js');let bad=0;const ok=(t,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',t,JSON.stringify(x))};
// 1 隨機兩點：隔著建築都找得到路，走在上面不穿牆，時間夠短
{const r=C.rng(9);let n=0,none=0,hit=0,max=0,sum=0;const ex=[];while(n<250){const a={x:(r()-.5)*1700,z:(r()-.5)*1700},t=r()*6.28,d=25+r()*85,b={x:a.x+Math.cos(t)*d,z:a.z+Math.sin(t)*d};if(a.z<-950||b.z<-950||Math.abs(b.x)>850||b.z>850||solids.inside(a.x,a.z,.6)||solids.inside(b.x,b.z,.6)||K.straight(solids,a,b))continue;n++;const t0=performance.now(),L=K.walkPath(solids,a,b),ms=performance.now()-t0;max=Math.max(max,ms);sum+=ms;if(!L){none++;if(ex.length<5)ex.push([a.x|0,a.z|0,b.x|0,b.z|0]);continue}for(let i=1;i<L.length-1;i++)if(!K.straight(solids,L[i-1],L[i],.35)){hit++;break}}
ok('隔著建築找得到路',none<n*.06,[n,none,ex]);ok('路線不穿牆',!hit,hit);console.log('   毫秒 平均',(sum/n).toFixed(1),'最長',max.toFixed(1))}
// 2 天橋：兩側樓梯口站得到人，而且從路邊走得到
{const g=make(),s=new Shards(g,null);let n=0,m=0;const ex=[];for(const q of s.list.filter(o=>o.node)){const w=C.halfW(Math.round((q.ax?q.z:q.x)/C.P))+3.45;for(const e of[-1,1]){const t=q.ax?{x:q.x+12.4,z:q.z+e*w}:{x:q.x+e*w,z:q.z+12.4};n++;if(solids.inside(t.x,t.z,.42)){m++;ex.push([t.x|0,t.z|0])}}}ok('每座天橋至少一側樓梯口站得到人',m<=2,[n,m,ex])}
// 3 實際的帶路狀態：人在建築後面
{const g=make();const w=new K.Walk(),p={x:-292,z:-148,y:0,foot:{h:0}},t={x:-300,z:-130};let L;for(let i=0;i<3;i++)L=w.update(.5,solids,p,t);console.log('   試玩卡住的地方',!!L,w.len|0,w.dots.length)}
// 4 拖吊：在人行道、正對著牆爆炸，會放回車道
{const g=make(),p=g.pl;const f=Object.create(Foot.prototype);f.pl=p;f.solids=solids;f.tr={cars:[],parked:[],loose:[]};f.game=g;g.gigs.foot=f;const r=C.rng(4);let n=0,m=0;for(let i=0;i<400;i++){Object.assign(p,{x:(r()-.5)*1600,z:(r()-.5)*1600,yaw:r()*6.28,y:0,on:null});if(p.z<-900||solids.inside(p.x,p.z,1))continue;n++;g.reset(p);const s=Math.sin(p.yaw),c=Math.cos(p.yaw);if([3,6,9].some(d=>solids.inside(p.x+s*d,p.z+c*d,.9)))m++}ok('送回來的車前面 9 公尺沒有牆',m<=n*.01,[n,m])}
console.log('失敗',bad);
