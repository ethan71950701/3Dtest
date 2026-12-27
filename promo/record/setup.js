(()=>{const {api,E,pl,game,people,ui,foot,tr,arms,crash}=__nh;
const css=document.createElement('style');css.textContent='#toast{display:none!important}';document.head.append(css);
window.HUD=v=>{for(const i of ['hud','tools'])if(document.getElementById(i))document.getElementById(i).style.visibility=v?'':'hidden'};HUD(0);
window.CAMS=(p,l,f=60,n=14,dt=.03)=>{api.freeCam(p,l,f);E.reset=E.resetT=1;for(let i=0;i<n;i++)api.draw(dt)};
window.HR=(h,wx)=>{E.day.mode=0;E.day.skip(h);if(wx!=null)api.set({wx})};
window.PUTC=(x,z,yaw=0,y=0,on=null)=>{Object.assign(pl,{x,z,y,yaw,vx:0,vz:0,on,speed:0,yr:0,st:0,dr:0,slip:0})};
window.F=(n,cam)=>{for(let i=0;i<n;i++)if(!ui.frozen){if(pl.foot)foot.camera(E.cam);api.step(1/60,1);ui.frame(1/60)}};
window.KY=(k,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{key:k,bubbles:true}));window.keys=new Set();window.HOLDK=(...a)=>{for(const k of [...keys])if(!a.includes(k)){KY(k,0);keys.delete(k)}for(const k of a)if(!keys.has(k)){KY(k,1);keys.add(k)}};
window.OUT=()=>{pl.vx=pl.vz=0;for(let i=0;i<60&&!pl.foot;i++){if(!foot.film){KY('f',1);F(1);KY('f',0)}F(8)}for(let i=0;i<300&&foot.film;i++)F(1);F(5)};
window.IN=()=>{if(pl.foot){foot.bring();foot.enter(foot.own,true);F(20)}};
window.ROOF=(x,z,h,yaw,e=0)=>{Object.assign(pl,{x,z,y:0.15,on:null,vx:0,vz:0,yaw});foot.h=h-.15;foot.vh=0;foot.air=false;foot.e=e;F(3)};
window.LFT=(re,k=0)=>game.lifts.list.filter(l=>re.test(l.name))[k];
// 跟車鏡頭：a 是車子座標系的 [右, 高, 前]
window.REL=(a,l,f)=>{const s=Math.sin(pl.yaw),c=Math.cos(pl.yaw),w=(q)=>[pl.x+c*q[0]+s*q[2],pl.y+q[1],pl.z-s*q[0]+c*q[2]];api.freeCam(w(a),w(l),f)};
window.WARM=(n=10)=>{E.reset=E.resetT=1;for(let i=0;i<n;i++)api.draw(1/30)};window.TICK=()=>{};
game.missions=game.missions.filter(m=>!m.story);game.dispatch&&(game.dispatch.on=false);game.crime=()=>{};if(game.school)game.school.on=false;if(game.turf)game.turf.on=false})()
