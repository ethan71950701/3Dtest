// 頁面內的模擬工具
module.exports=()=>{const {api,pl,game:G,foot,arms,ui,tr}=__nh,g=G.gigs;api.manual=true;api.setAuto(false);G.story.s.called=true;G.story.wait=1e9;if(G.meet)G.meet.want=()=>false;
window.S=(n=1)=>api.step(1/60,n);window.K=(k,t='keydown')=>dispatchEvent(new KeyboardEvent(t,{key:k}));window.TAP=k=>{K(k);S(1);K(k,'keyup')};window.WF=()=>{for(let i=0;i<300&&foot.film;i++)S(1)};
window.put=(q,yaw)=>{pl.x=q.x;pl.z=q.z;pl.y=q.y??0;pl.on=q.on?{...q.on}:null;pl.vx=pl.vz=pl.vy=0;if(yaw!==undefined)pl.yaw=yaw;foot.h=foot.vh=0};
window.car=(q)=>{put(q);pl.speed=0;S(2);pl.vx=pl.vz=0};window.outc=()=>{TAP('f');for(let i=0;i<120&&!pl.foot;i++)S(1);WF()};window.inc=()=>{const o=foot.own,a=o.yaw;for(const s of [1,-1]){const q={x:o.x+Math.cos(a)*s*1.75,z:o.z-Math.sin(a)*s*1.75,y:o.y??0,on:o.on};if(foot.free(q.x,q.z)){put(q);break}}S(2);const n=foot.near===o;TAP('f');S(1);WF();return n};
window.face=(q)=>{const dy=q.y+.72-(pl.y+foot.h+1.66);pl.yaw=Math.atan2(q.x-pl.x,q.z-pl.z);foot.e=Math.atan2(dy,Math.hypot(q.x-pl.x,q.z-pl.z))};
window.goalcar=()=>{const c=G.cur.goal;const q=c.w?{x:c.x,z:c.z,y:c.y,on:{id:c.w,i:0}}:{x:c.x,z:c.z,y:0};if(c.w){const w=G.gigs.spot(G.cur.m,G.cur.m.site);q.on=w.on;q.x=w.x;q.z=w.z}car(q)};
window.shootAll=()=>{let n=0;while(g.foes.some(d=>!d.wreck&&d.mode!=='gone')&&n<4000){const p=pl,d=g.foes.filter(d=>!d.wreck).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];face(d);__nh.E.cam.position.set(pl.x,pl.y+1.66,pl.z);__nh.foot.camera(__nh.E.cam);__nh.E.cam.updateMatrixWorld();dispatchEvent(new MouseEvent('mousedown',{button:0}));GF=1;S(2);n+=2}return n};
Object.defineProperty(document,'pointerLockElement',{get:()=>window.LOCK?document.body:null,configurable:true});
};
