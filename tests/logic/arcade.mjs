// 街機操控（預設）和指定的舊版逐步比對：node --import ./hook.mjs arcade.mjs /新版 /舊版
import {solids} from './base.mjs';
const A=await import(process.argv[3]+'/src/vehicles.js'),B=await import(process.argv[2]+'/src/vehicles.js');let max=0,n=0,who=null;
for(const kind of [0,6,14,20])for(let s=1;s<=30;s++){const a=new A.Player(solids),b=new B.Player(solids);for(const p of [a,b]){p.kind=kind;p.x=-243;p.z=-100+s*7;p.yaw=s}let sd=s*91;const r=()=>(sd=sd*16807%2147483647)/2147483647;let inp={};for(let i=0;i<1500;i++){if(i%30===0)inp={steer:r()*2-1,throttle:r()*2-1,hand:r()<.2,boost:r()<.2,wet:r(),limit:r()<.1?20:0};a.step(1/60,inp);b.step(1/60,inp);n++;for(const k of ['x','z','y','yaw','vx','vz','pitch','roll','spin','slip','boost','steer','wheelie','knee','dr','dir','brake','rpm']){const d=Math.abs(a[k]-b[k]);if(d>max){max=d;who=[kind,s,i,k]}}}}
console.log(max<1e-9?'OK':'FAIL','街機操控和舊版逐步相同',JSON.stringify({步數:n,最大差:max,who}));process.exit(max<1e-9?0:1);
