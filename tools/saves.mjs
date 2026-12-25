// 上線前執行：node tools/saves.mjs。用各種主線進度的存檔建立遊戲，任何一種載入失敗就以錯誤結束
import {register} from 'node:module';
const R=process.cwd();register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){return s==='three'?{url:'file://${R}/vendor/three.module.min.js',shortCircuit:true}:n(s,c)}`));
globalThis.document??={hidden:false,createElement:()=>({getContext:()=>null}),querySelector:()=>null,getElementById:()=>null};
const {Game}=await import(R+'/src/game.js'),{P,N,buildCity}=await import(R+'/src/city.js'),{Player,Traffic,Solids}=await import(R+'/src/vehicles.js');
const solids=new Solids([]);let bad=0,n=0;
for(const v of[undefined,2])for(let i=0;i<24;i++)for(const called of[false,true])for(const f of[{},{a:1,x_d5:1,more:1,all:1}])for(const extra of[{},{end:"x",ends:["x"]},{end:"free",ends:["free","all"]}]){const save=JSON.stringify({money:5000,rep:2000,best:{},up:{},story:{v,i,called,f,end:null,ends:[],log:[],...extra}});n++;try{const pl=new Player(solids),tr=new Traffic(8,solids),g=new Game({pl,tr,solids,P,N,store:{get:k=>k==='nh-game'?save:null,set(){}}});for(let k=0;k<30;k++)g.update?.(1/60,k/60)}catch(e){if(bad++<3)console.log(i,called,JSON.stringify(extra),e.message,e.stack.split('\n')[1])}}
console.log('存檔組合',n,'失敗',bad);process.exit(bad?1:0);
