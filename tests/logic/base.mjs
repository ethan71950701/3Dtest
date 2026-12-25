export const root=process.argv[2];const V=await import(root+'/src/vehicles.js'),C=await import(root+'/src/city.js'),G=await import(root+'/src/game.js');export const W=await import(root+'/src/ways.js'),S=await import(root+'/src/story.js'),SD=await import(root+'/src/side.js');export {V,C,G};
globalThis.window=globalThis;globalThis.document={getElementById:()=>null};let sd=5;Math.random=()=>(sd=sd*16807%2147483647)/2147483647;
export const errs=[];const ce=console.error;console.error=(e)=>{errs.push(e?.stack||String(e))};
const city=C.buildCity({rects:Array(60).fill([0,0,1,1]),avg:Array(100).fill([.5,.5,.5])});export const solids=new V.Solids(city.solids);
export function make(save,cars=0){const box={v:save===undefined?null:typeof save==='string'?save:JSON.stringify(save)};const tr=new V.Traffic(cars,solids),pl=new V.Player(solids);tr.loose=[];pl.x=-243;pl.z=-100;const g=new G.Game({pl,tr,solids,P:C.P,N:C.N,store:{get:k=>k==='nh-game'?box.v:null,set:(k,v)=>{if(k==='nh-game')box.v=v}}});g.box=box;g.T=0;g.ev=[];g.onEvent=(t,d)=>g.ev.push([t,d]);g.ui=[];g.story.onUi=(k,d)=>g.ui.push([k,d]);return g}
export const step=(g,n=1,dt=1/60)=>{for(let i=0;i<n;i++){g.T+=dt;g.update(dt,g.T)}};
export const tp=(g,q)=>{const p=g.pl;Object.assign(p,{x:q.x,z:q.z,y:q.y||0,vx:0,vz:0,speed:0,on:q.w?{id:q.w,i:W.at(q.w,q.s).i}:null})};
export const need=(c,m)=>{if(!c)throw new Error(m)};
