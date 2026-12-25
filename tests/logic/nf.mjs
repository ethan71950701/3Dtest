// 螺旋道導航：沿坡道開，量路線起點有沒有跳到別圈
const root=process.argv[2];globalThis.window=globalThis;globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>null}),hidden:false};
const V=await import(root+'/src/vehicles.js'),C=await import(root+'/src/city.js'),G=await import(root+'/src/game.js'),W=await import(root+'/src/ways.js'),NL=await import(root+'/src/navline.js');
const S=new V.Solids([]),tr=new V.Traffic(0,S),pl=new V.Player(S);tr.loose=[];const g=new G.Game({pl,tr,solids:S,P:C.P,N:C.N,store:{get:()=>null,set(){}}});g.story.wait=1e9;
for(const w of W.WAYS.filter(w=>w.coil)){for(const up of [1,0]){const guide=new NL.Guide(),nav=Object.create(NL.NavLine.prototype);Object.assign(nav,{mode:2,key:null,path:null,show:0,pos:{array:new Float32Array(96*6)},aux:{array:new Float32Array(96*8)},m:{}});
 let jump=0,re=0,bad=0,n=0,py=null,pn=null;const tgt=up?W.at(w.id,w.L-5):null;g.plan=null;g.book=null;g.cur=null;g.way=up?{x:tgt.x,z:tgt.z,y:tgt.y,w:w.id,s:w.L-5}:{x:0,z:0};
 for(let s=up?6:w.L-6;up?s<w.L-25:s>25;s+=(up?1:-1)*.2){const q=W.at(w.id,s,up?-3:3);pl.x=q.x;pl.z=q.z;pl.y=q.y;pl.on={id:w.id,i:q.i};pl.yaw=Math.atan2(q.tx,q.tz)+(up?0:Math.PI);pl.vx=Math.sin(pl.yaw)*12;pl.vz=Math.cos(pl.yaw)*12;pl.speed=12;g.rt=0;g.heatP=0;g.publish(1/60);if(!g.nav)continue;if(pn&&pn!==g.nav)re++;pn=g.nav;nav.update(1/60,pl,g.nav);const y=nav.pos.array[1]-pl.y;n++;if(Math.abs(y)>1.6)bad++;if(py!==null&&Math.abs(y-py)>1)jump++;py=y;guide.next(pl,g.nav)}
 console.log(w.id,up?'上':'下','取樣',n,'高度跳動',jump,'指到別層',bad,'重算路線',re)}}process.exit()
