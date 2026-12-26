// 斜著蓋的樓不能只剩屋頂、燈管飄在天上。屋頂板（0.5 厚的水泥）底下沒有樓身的數量
const R=process.argv[2];const C=await import(R+'/src/city.js');const c=C.buildCity({rects:Array(60).fill([0,0,1,1]),avg:Array(100).fill([.5,.5,.5])});
const P=c.prims,G=new Map();for(const p of P){if(p.hy<1.2||Math.min(p.hx,p.hz)<1.5)continue;const r=Math.hypot(p.hx,p.hz);for(let i=Math.floor((p.x-r)/16);i<=Math.floor((p.x+r)/16);i++)for(let j=Math.floor((p.z-r)/16);j<=Math.floor((p.z+r)/16);j++){const k=i*4096+j;(G.get(k)||G.set(k,[]).get(k)).push(p)}}
let n=0,b={0:0,1:0},ex=[];for(const p of P){if(p.mat!==0||Math.abs(p.hy-.5)>.06||Math.min(p.hx,p.hz)<3||Math.max(p.hx,p.hz)>30||p.y<8)continue;n++;const y=p.y-p.hy;const ok=(G.get(Math.floor(p.x/16)*4096+Math.floor(p.z/16))||[]).some(q=>{const dx=p.x-q.x,dz=p.z-q.z,C=Math.cos(q.yaw),S=Math.sin(q.yaw),u=dx*C-dz*S,v=dx*S+dz*C;return Math.abs(u)<q.hx+.5&&Math.abs(v)<q.hz+.5&&q.y+q.hy>y-1.6&&q.y-q.hy<y-1});if(!ok){b[p.yaw?1:0]++;ex.push([p.x|0,p.y|0,p.z|0,+p.yaw.toFixed(2)].join())}}
console.log('屋頂板',n,'懸空：正向',b[0],'斜向',b[1]);console.log(ex.slice(0,+process.argv[3]||12).join('  '));console.log('prims',P.length,'solids',c.solids.length,'lights',c.lights.length);
process.exit(b[1]?1:0);
