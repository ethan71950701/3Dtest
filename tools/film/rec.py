import sys, os, base64, time, threading, functools, http.server
from playwright.sync_api import sync_playwright
# 用真顯示卡錄載入畫面的短片：python rec.py 鏡頭 寬 高 張數 輸出資料夾（鏡頭：air car walk market）
G = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); shot, W, H, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); out = os.path.join(sys.argv[5], shot + ('P' if H > W else 'L')); os.makedirs(out, exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.mp4': 'video/mp4'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(S, directory=G)); threading.Thread(target=srv.serve_forever, daemon=True).start()
SETUP = r"""async([shot,VW,VH])=>{const{api,pl,tr,E,ui}=__nh;api.manual=true;api.setAuto(false);E.setQuality('ultra');{const rr=E.render.bind(E);E.render=(...a)=>{if(shot==='car')E.U.uSpP.value[0].w*=.1;return rr(...a)}}ui.glOn=false;if(api.storm){api.storm.bolt=0;api.storm.lens=0}
let R=7;Math.random=()=>{R=(R*16807)%2147483647;return R/2147483647};
{const f=E.finish.bind(E);E.finish=o=>{E.U.uGl.value=0;E.U.uHurt.value.set(0,0);E.U.uHit.value=0;E.U.uLens.value.x=0;f(o)}}const P=VH>VW,put=(x,z,y=0)=>{pl.on=null;pl.x=x;pl.z=z;pl.y=0;pl.yaw=y;pl.vx=0;pl.vz=0;pl.vy=0};
const SH={air:{car:[-243,-185],a:[[-247,34,-196],[-240,33,0]],b:[[-235,27,-158],[-240,32,0]],f:P?58:44},
 market:{car:[-181,70],a:[[-183.3,1.55,111],[-189.4,1.35,125]],b:[[-184.3,1.5,118],[-190,1.35,132]],f:P?60:42},
 car:{car:[-243,-150],a:[[-246.4,.75,-144.6],[-243,P?.95:.72,-149.6]],b:[[-242.2,.95,-143.2],[-243,P?.95:.72,-149.4]],f:P?62:44},
 walk:{car:[-243,-60],a:[[-251.4,1.55,-196],[-252.6,1.45,-180]],b:[[-251.4,1.55,-190],[-252.6,1.45,-174]],f:P?62:46}}[shot];window.SH=SH;
api.set({playing:true,wx:0,cam:0});put(...SH.car);const cam=u=>{const m=(p,q)=>p.map((v,i)=>v+(q[i]-v)*u);api.freeCam(m(SH.a[0],SH.b[0]),m(SH.a[1],SH.b[1]),SH.f)};window.CAM=shot==='walk'?u=>{const p=window.WHO;if(!p)return cam(u);const s=Math.sin(p.yaw),c=Math.cos(p.yaw),d=(P?3.6:3.1)-.5*u;window.CP=window.CP||[p.x,p.z,s,c];const q=window.CP,k=.12;q[0]+=(p.x-q[0])*k*3;q[1]+=(p.z-q[1])*k*3;q[2]+=(s-q[2])*k;q[3]+=(c-q[3])*k;api.freeCam([q[0]+q[2]*d+q[3]*.9,1.5,q[1]+q[3]*d-q[2]*.9],[q[0]-q[3]*.25,P?1.3:1.38,q[1]+q[2]*.25],P?50:38)}:cam;cam(0);api.draw(1/24);
for(let t=0;t<100&&!(__nh.people?.list?.length);t++){await new Promise(r=>setTimeout(r,200));api.step(1/60,1)}
for(let i=0;i<600;i++){api.step(1/60,1);put(...SH.car)}if(shot==='walk'){const seed=+(new URLSearchParams(location.search).get('n')||0),L=__nh.people.list.filter(q=>q.on&&q.umb&&q.mode==='walk'&&!q.cross).map(q=>[q,__nh.E.city.lights.length?0:0]);window.WHO=L[(window.SEED||0)%Math.max(1,L.length)]?.[0];console.warn('傘',L.length)}}"""
PRE = r"""async([f0,N])=>{const{api,pl}=__nh;for(let i=0;i<f0;i++){api.step(1/48,2);pl.x=SH.car[0];pl.z=SH.car[1];pl.vx=pl.vz=0}if(window.WHO)for(let i=0;i<30;i++){api.step(1/48,2);window.CAM(0)}window.CAM(f0/(N-1));for(let i=0;i<10;i++){api.draw(1/240)}}"""
FR = r"""async([f,N])=>{const{api,pl,E}=__nh,e=u=>u;api.step(1/48,2);pl.x=SH.car[0];pl.z=SH.car[1];pl.vx=pl.vz=0;pl.yaw=0;window.CAM(e(f/(N-1)));E.U.uGl.value=0;api.draw(1/24);for(let i=0;i<4;i++)api.draw(1e-5);return await new Promise(r=>document.getElementById('gl').toBlob(b=>{const q=new FileReader();q.onload=()=>r(q.result);q.readAsDataURL(b)},'image/jpeg',.96))}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu']); p = b.new_page(viewport={'width': W, 'height': H})
    p.add_init_script("localStorage.setItem('nh-q','medium')")
    p.goto(f'http://127.0.0.1:{srv.server_address[1]}/'); p.wait_for_function('()=>window.__nh', timeout=90000); p.click('#go', timeout=60000); time.sleep(3)
    p.evaluate("()=>{const s=document.createElement('style');s.textContent='body>*:not(canvas){display:none!important}';document.head.append(s)}"); t = time.time()
    p.evaluate(SETUP, [shot, W, H]); p.evaluate(PRE, [0, 100])
    for f in range(0, 100, 100 // n):
        u = p.evaluate(FR, [f, 100]); open(os.path.join(out, '%04d.jpg' % f), 'wb').write(base64.b64decode(u.split(',')[1]))
    print(shot, 'sec', round(time.time() - t, 1), p.evaluate('()=>[__nh.E.ow,__nh.E.oh,__nh.E.U.uShop.value].join()')); b.close()
