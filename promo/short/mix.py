#!/usr/bin/env python3
"""直式短片的混音：只剪輯網路上的 CC0 素材（來源見 ../README.md）。用法：python3 mix.py 素材資料夾 輸出.wav [只取哪幾段,用逗號隔開]"""
import json, os, subprocess, sys, numpy as np
SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__)); A, OUT = sys.argv[1:3]; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None; S = A + '/s/'; G = HERE + '/../../snd/'; BAR = 60 / 160.35 * 4
CUT = json.load(open(HERE + '/cut.json')); at, b = {}, 0
for c in CUT: at[c[0]] = (b, b + c[1]); b += c[1]
END = b * BAR; N = int((END + .02) * SR); mus = np.zeros((N, 2), np.float32); fx = np.zeros((N, 2), np.float32); rd = np.random.default_rng(3); cache = {}
def load(f, sp=1.0):
    if (f, sp) not in cache:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-af', f'aresample={SR},asetrate={int(SR * sp)},aresample={SR}', '-f', 'f32le', '-'], capture_output=True).stdout; cache[f, sp] = np.frombuffer(r, np.float32).reshape(-1, 2)
        if not len(cache[f, sp]): raise SystemExit('讀不到 ' + f)
    return cache[f, sp]
def put(bus, y, t, g=1.0, fi=.004, fo=.03, pan=0.0):
    i = int(t * SR); y = y.copy()
    if i < 0: y = y[-i:]; i = 0
    y = y[:max(0, N - i)]; n = len(y)
    if n < 10: return
    a, c = min(n, max(1, int(fi * SR))), min(n, max(1, int(fo * SR))); y[:a] *= np.linspace(0, 1, a)[:, None]; y[n - c:] *= np.linspace(1, 0, c)[:, None]; bus[i:i + n] += y * g * np.array([1 - max(0, pan), 1 + min(0, pan)], np.float32)
norm = lambda y, p=.8: y / max(1e-6, np.abs(y).max()) * p
def bed(f, t0, t1, g, fi=.4, fo=.4, off=0.0, sp=1.0):
    y = load(f, sp)[int(off * SR):]; n = int((t1 - t0) * SR); x = min(int(.35 * SR), len(y) // 3); out = np.zeros((n + len(y), 2), np.float32); i = 0
    while i < n: z = y.copy(); z[:x] *= np.linspace(0, 1, x)[:, None]; z[-x:] *= np.linspace(1, 0, x)[:, None]; out[i:i + len(z)] += z[:len(out) - i]; i += len(y) - x
    put(fx, out[:n], t0, g, fi, fo)
def lp(y, fc): k = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(len(y), 1 / SR); return np.fft.irfft(k / (1 + (f / fc) ** 4)[:, None], len(y), axis=0).astype(np.float32)
H, K = f'{S}100-cc0-sfx-2/x/sfx100v2_', f'{S}40-cc0-water-splash-slime-sfx/x/'; AIR = f'{S}air-whoosh/whoosh2_0.wav'; RUM = f'{S}underwater-or-space-engine-rumble/deep_rumble.ogg'; THU = f'{S}rain-long-thunder/rain-thunder.ogg'; WAVE = f'{S}sea-and-river-wave-sounds/VistulaShort_0.mp3'; BOOM = f'{S}muffled-distant-explosion/' + os.listdir(S + 'muffled-distant-explosion')[0]
h = lambda n, sp=1.0: norm(load(f'{H}{n}.ogg', sp)); boom = lambda sp=1.0: norm(load(BOOM, sp), .95); T = lambda n, d=0.0: at[n][0] * BAR + d; Z = lambda n: at[n][1] * BAR
def whoosh(t, i=9, g=.4, sp=.32, pan=0): y = norm(load(f'{S}swishes-sound-pack/x/swishes/swish-{i}.wav', sp)); put(fx, y, t - len(y) / SR * .35, g, .02, .1, pan)
def riser(t, d, g): put(fx, norm(boom(.7)[::-1], .9)[-int(d * SR):], t - d, g, d * .7, .01)
def glitch(t, d, g=.16):
    q = 0.0
    while q < d: put(fx, h(f'misc_{rd.integers(1, 38):02d}', 1 + rd.random())[:int(.07 * SR)], t + q, g * (.5 + rd.random() * .5), .001, .01, rd.random() - .5); q += .04 + rd.random() * .09
# ---------- 音樂：Midnight Drive（congusbongus，CC0）。三段都在小節線上接 ----------
HOT = os.environ.get('MUSIC', 'hot') == 'hot'  # hot＝Hot Roadway（MintoDog，CC0，160 BPM，只差 0.2%）；md＝Midnight Drive
MD = load(A + '/m/hot-roadway.ogg', 160.35 / 160) * .62 if HOT else load(A + '/m/midnight-drive.0.ogg'); m = lambda n: int(((0 if HOT else .206) + n * BAR) * SR)
def music(b0, b1, src, g=1.0, x=.03): y = MD[max(0, m(src) - int(x * SR)):m(src + b1 - b0) + int(x * SR)]; put(mus, y, b0 * BAR - x, g, x, x)
E0 = int(at['end'][0]) + 2; music(0, E0, 74 - E0 if HOT else 64); music(E0, b, 74 if HOT else 118)
def muffle(t0, t1, fc, a=.05, z=.3):  # 時間停住：音樂像隔著水
    i, j = int(t0 * SR), min(N, int(t1 * SR)); y = lp(mus[max(0, i - SR):j + SR], fc)[min(i, SR):][:j - i] * 1.25; n = j - i; k = np.minimum(1, np.minimum(np.arange(n) / (a * SR), np.arange(n)[::-1] / (z * SR)))[:, None]; mus[i:j] = mus[i:j] * (1 - k) + y * k
# ---------- 前 30 秒 ----------
q0 = T('cab'); m0 = T('macro'); put(fx, boom(1.3), 0, .8); put(fx, boom(.7), .22, .7); whoosh(.34, 9, .7, .16)
muffle(m0, Z('macro'), 380, .05, .02); mus[int(m0 * SR):int(Z('macro') * SR)] *= .55; bed(K + 'loop_rain.ogg', m0, Z('macro'), .30, .3, .05); bed(S + 'dark-ambiences/x/dark_ambiences/ambience-1.wav', m0, Z('macro'), .22, .4, .05); riser(T('race'), 1.0, .8); put(fx, boom(1.0), T('race'), .95)  # 靜下來看畫質，再一下爆衝
c = T('crash'); hit = c + BAR * 1.75; fz = hit + .8; rw = hit + 4.45  # 煞不住 → 撞上（慢動作）→ 全部停住
bed(RUM, c, hit, 1.0, .1, .01, 30, 1.5); bed(H + 'loop_highway.ogg', c, hit, .5, .05, .01, 3, 1.3); y = norm(load(H + 'loop_machine_04.ogg', 1.9)); bed(H + 'loop_machine_04.ogg', c + .1, hit, .16, .3, .01, 0, 1.9); beep = norm(load(S + 'beep-tone-sound-sfx/beep.wav', .55), .8)
t = c + .1
while t < hit - .1: put(fx, beep, t, .22); t += .32 - .15 * (t - c) / (hit - c)
whoosh(c + BAR * .85, 9, .5, .3); whoosh(hit - .42, 7, .5, .3); riser(hit, 2.4, .6)
put(fx, boom(.55), hit, 1.0); put(fx, boom(1.0), hit, .7); put(fx, h('metal_hit_01', .5), hit, .9); put(fx, h('metal_hit_02', .6), hit + .06, .8); put(fx, h('hit_02', .5), hit, .7)
[put(fx, h(f'glass_0{1 + i % 6}', .5 + .06 * i), hit + .02 + i * .05, .5, pan=(i - 4) * .2) for i in range(9)]; [put(fx, h(f'metal_0{1 + i % 6}', .4 + rd.random() * .4), hit + .03 + rd.random() * .7, .28, pan=rd.random() * 1.6 - .8) for i in range(26)]
muffle(hit + .25, rw, 300, .08, .2); mus[int((hit + .25) * SR):int(rw * SR)] *= .75; bed(S + 'dark-ambiences/x/dark_ambiences/ambience-2.wav', hit + .4, rw, .55, 1.2, .4, 0, .7); put(fx, norm(load(AIR, .4)[::-1]), fz - .5, .5); put(fx, boom(.45), fz, .5); [whoosh(fz + q, 8, .42, .3, p) for q, p in ((.05, -.6), (1.07, .6), (2.19, -.4))]
t, z = rw, Z('crash'); r = np.zeros((int((z - t) * SR), 2), np.float32); L = len(r); k = t + 1.72
for q in range(26): y = h(f'{"metal" if q % 3 else "glass"}_0{1 + q % 6}', .45 + rd.random() * .3)[::-1]; i = int((.02 + .42 * (q / 26)) * L); r[i:i + len(y)] += y[:L - i] * (.14 + .012 * q)
put(fx, r, t, 1); y = h('metal_hit_01', .5)[::-1]; put(fx, y, k - len(y) / SR, .9); y = boom(.7)[::-1]; put(fx, y[-int(2.4 * SR):], k - 2.4, .9, 1.9, .01); muffle(t, k, 520, .02, 1.0); whoosh(z - .25, 7, .45, .22); whoosh(z, 9, .5, .3)
whoosh(T('lapse') + 1.2, 7, .3, .14); whoosh(T('crash') + BAR * 1.75 + 6.85, 9, .9, .3, -.3)  # 倒退的車從鏡頭旁邊掃過
# ---------- 後 2 分 30 秒 ----------
whoosh(T('hwy') + BAR, 9, 1.0, .2, -.2)
[(bed(H + 'loop_highway.ogg', p, q, .42, .02, .05, 2, 1.8), bed(RUM, p, q, .38, .02, .05, 20, 2.1), None) for p, q in ((0, q0), (T('cab'), Z('cab')))]; [whoosh(.35 + q * .55, 6 + q % 4, .26, .4, (-1) ** q * .7) for q in range(int(q0 / .55))]  # 旁邊的車呼嘯而過
t, z = T('race'), Z('race'); bed(H + 'loop_highway.ogg', t, z, .42, .6, .2, 3, 1.8); bed(RUM, t, z, .42, .6, .2, 25, 2.2); [whoosh(t + q, 9 if i % 2 else 7, .5, .22, (-1) ** i * .7) for i, q in enumerate((.6, 2.3, 3.4, 5.4, 6.6, 8.6, 10.4))]  # 引擎與超車
whoosh(m0 + 1.2, 8, .4, .3); [(put(fx, boom(1.5), m0 + q, .55), put(fx, h('misc_12', .8)[:int(.10 * SR)], m0 + q, .30, .001, .05, p)) for q, p in ((1.62, .35), (1.92, -.35))]  # 對手的車燈先後亮起
t = T('end'); z = t + 2 * BAR; bed(AIR, t, z + .3, .6, .2, .3, 0, .8); bed(RUM, t, z + .2, .4, .2, .2, 20, 2.2); [whoosh(t + .3 + q * .3, 6 + q % 4, .32, .45, (-1) ** q * .8) for q in range(9)]; riser(z, 2.4, .6); put(fx, boom(.5), z + .15, .9); whoosh(z + .25, 9, .5, .14); muffle(z + .1, z + 2.6, 360, .15, 1.2)  # 衝到底 → 像撞進水裡
t = T('end'); bed(G + 'rain.mp3', T('loop') - 1, END, .28, .5, 1.5); glitch(T('loop') + .4, .2, .18); riser(END, 2.5, .3)
tr = {'streak': (9, .28, .42), 'glitch': (8, .16, .5), 'up': (7, .4, .3)}
for c in CUT[1:]:
    if len(c) > 2 and c[2] in tr and c[0] not in ('race', 'end'): i, g, s = tr[c[2]]; whoosh(T(c[0]), i, g, s, rd.random() * .8 - .4)
    if len(c) > 2 and c[2] == 'glitch': glitch(T(c[0]), .18, .12)
# ---------- 引擎：Racing car engine sound loops（domasx2，CC0）。照每一段的車速算轉速，再改變播放快慢；換檔時轉速會掉一截 ----------
EN = [load(f'{S}racing-car-engine-sound-loops/loop_{i}.wav') for i in (5, 2)]; GE = [0, 45, 85, 130, 180, 240, 340]
def loopat(y, ph): y = y.mean(1); n = len(y); x = 900; z = y[:n - x].copy(); w = np.linspace(0, 1, x); z[:x] = y[:x] * w + y[n - x:] * (1 - w); n = len(z); p = ph % n; i = p.astype(int); f = p - i; return z[i] * (1 - f) + z[(i + 1) % n] * f
def engine(t0, t1, kmh, g=.3, pan=None, vol=None, tone=1.0, boost=None, a=.03, b=.05):
    n = int((t1 - t0) * SR); u = np.arange(n) / SR; v = np.vectorize(kmh)(u[::480]); v = np.interp(u, u[::480], v); k = np.clip(np.searchsorted(GE, v) , 1, 6); lo, hi = np.array(GE)[k - 1] * .72, np.array(GE)[k]; rpm = np.clip(.46 + .54 * (v - lo) / (hi - lo), .3, 1.05); w = np.ones(1800) / 1800; rpm = np.convolve(np.pad(rpm, 900, 'edge'), w, 'same')[900:900 + n]
    r = (1.1 + 2.9 * rpm) * tone * (1 + .006 * np.sin(u * 41)); ph = np.cumsum(r); y = loopat(EN[0], ph) * .75 + loopat(EN[1], ph * .5) * .55 + loopat(EN[0], ph * 2.0) * .22; y = np.tanh(y * 1.8) * .55
    if boost: z = np.vectorize(boost)(u[::480]); z = np.interp(u, u[::480], z); hs = rd.standard_normal(n).astype(np.float32); hs = hs - lp(hs[:, None], 1800)[:, 0]; y = y * (1 + .25 * z) + hs * .16 * z
    if vol: y *= np.interp(u, u[::480], np.vectorize(vol)(u[::480]))
    p = np.interp(u, u[::480], np.vectorize(pan)(u[::480])) if pan else np.zeros(n); put(fx, np.stack([y * np.minimum(1, 1 - p), y * np.minimum(1, 1 + p)], 1).astype(np.float32), t0, g, a, b)
sm = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a)))); L = lambda a, b, k: a + (b - a) * k
engine(T('nitro'), Z('nitro'), lambda u: L(196, 238, sm(0, .75, u)) if u < .75 else L(262, 334, sm(.75, 3.2, u)), .50, boost=lambda u: sm(.0, .15, u) * (1 - .35 * sm(2.5, 4.4, u)))
tp = BAR; dop = lambda u, v=64., d=2.6: 343 / (343 + v * v * (u - tp) / ((v * (u - tp)) ** 2 + d * d) ** .5); near = lambda u, v=64., d=2.6: min(1, 7 / ((v * (u - tp)) ** 2 + d * d) ** .5) if u < 9 else .8
_e = engine  # 擦身而過：都卜勒，靠近時音高、離開時音低
for q in range(1): n = int(2 * BAR * SR); u = np.arange(n) / SR; r = np.interp(u, u[::240], [dop(x) for x in u[::240]]) * 3.3; ph = np.cumsum(r); y = np.tanh((loopat(EN[0], ph) * .8 + loopat(EN[1], ph * .5) * .5) * 1.8) * .55 * np.interp(u, u[::240], [near(x) for x in u[::240]]); p = np.interp(u, [0, tp - .1, tp + .1, 3], [-.35, -.5, .6, .35]); put(fx, np.stack([y * np.minimum(1, 1 - p), y * np.minimum(1, 1 + p)], 1).astype(np.float32), T('hwy'), .75, .05, .02)
engine(T('drift'), Z('drift'), lambda u: 72 + 11 * np.sin(u * 5.2) + 6 * np.sin(u * 11), .42)
for i, (o, p) in enumerate(((.0, .35), (.4, -.4))): engine(m0 + 1.62 + o * .75, Z('macro'), lambda u, o=o: 5 + 40 * max(0, np.sin(u * 5.6 + .3)) ** 2, .34, pan=lambda u, p=p: p, tone=.8 + i * .12, a=.3, b=.03)  # 對手在前面催油門
engine(T('cab'), Z('cab'), lambda u: L(182, 239, sm(0, 1.1, u)) if u < 1.12 else L(246, 330, sm(1.12, 3.4, u)), .40, boost=lambda u: sm(.3, .8, u) * .8)
engine(T('crash'), hit, lambda u: 176 + 26 * u, .42, a=.02, b=.004)
q = T('race'); engine(q, q + 1.9, lambda u: 262 + 6 * u, .34, vol=lambda u: 1 - sm(1.0, 1.9, u))
for t0, t1, tone, p in ((.9, 3.0, .92, -.3), (2.7, 4.3, 1.10, -.3), (3.9, 6.2, 1.22, .1), (5.6, 7.9, .74, .3), (7.6, 9.3, .84, .3), (9.0, 11.0, 1.5, .2)): engine(q + t0, q + t1, lambda u: 262 + 7 * np.sin(u * 2.1), .34, pan=lambda u, p=p: p, vol=lambda u, d=t1 - t0: np.sin(np.pi * min(1, u / d)) ** .6, tone=tone)  # 每台車聲音不同
engine(q + 9.2, Z('race'), lambda u: L(200, 238, sm(0, .55, u)) if u < .55 else L(262, 339, sm(.55, 2.6, u)), .52, pan=lambda u: L(-.45, 0, sm(1.3, 2.0, u)), vol=lambda u: L(.25, 1, sm(.1, 1.6, u)), boost=lambda u: sm(0, .4, u))
# ---------- 細節：真的雨夜開車會有的聲音 ----------
def noise(n): return rd.standard_normal((n, 2)).astype(np.float32)
def hp(y, fc): return y - lp(y, fc)
def reverb(y, sec=1.6, wet=.35, fc=3800): n = int(sec * SR); ir = lp(noise(n), fc) * np.exp(-6.9 * np.arange(n) / n)[:, None]; ir[:int(.012 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); N2 = len(y) + n; return y + np.fft.irfft(np.fft.rfft(y, N2, axis=0) * np.fft.rfft(ir, N2, axis=0), N2, axis=0)[:len(y)].astype(np.float32) * wet
def curve(n, pts): return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts])[:, None].astype(np.float32)
def hiss(t0, t1, pts, g):  # 輪胎把水擠開的嘶聲，越快越亮
    n = int((t1 - t0) * SR); y = hp(lp(noise(n), 7500), 1500); f = lp(np.abs(noise(n)), 9) ; put(fx, y * (.75 + .5 * f / f.mean()) * curve(n, pts), t0, g, .04, .06)
def crackle(t, g=.5, k=7):  # 換檔時排氣管的爆裂
    for i in range(k): n = int(.030 * SR); put(fx, np.tanh(hp(lp(noise(n), 5200), 180) * 3) * np.exp(-np.arange(n) / SR * 150)[:, None], t + .02 + i * .034 + rd.random() * .018, g * (1 - i / k * .7), .0005, .004, rd.random() * .5 - .25)
def blow(t, g=.3): n = int(.42 * SR); u = np.arange(n) / SR; put(fx, hp(lp(noise(n), 6500), 1900) * (np.exp(-u * 8) * (1 + .5 * np.sin(u * 150)))[:, None], t, g, .006, .05)  # 渦輪洩壓
hiss(T('nitro'), Z('nitro'), [(0, .7), (3, 1), (4.5, 1)], .11); hiss(T('hwy'), Z('hwy'), [(0, .05), (1.1, .25), (BAR - .03, 1.6), (BAR + .04, 1.5), (BAR + .35, .35), (3, .10)], .22)
hiss(T('drift'), Z('drift'), [(0, .7), (.4, 1.3), (1.0, .9), (1.6, 1.4), (2.3, 1.0), (3, 1.3)], .20); hiss(T('race'), Z('race'), [(0, .2), (1, .8), (9, .8), (10.8, 1.5), (12, 1.2)], .11); hiss(T('crash'), hit, [(0, .5), (2, 1.0), (2.7, 1.3)], .07)
crackle(.02, .45, 5)
for t in (T('nitro') + .75, T('cab') + 1.12, T('race') + 9.2 + .55): crackle(t, .42); blow(t, .16)
crackle(T('drift') + .55, .34, 9); crackle(T('drift') + 1.65, .34, 9); crackle(hit - .75, .3, 6)
# 車內：外面的聲音隔著玻璃悶掉，聽得到雨打在車頂和雨刷
i, j = int(T('cab') * SR), int(Z('cab') * SR); fx[i:j] = lp(fx[i:j], 1500) * 1.05 + hp(fx[i:j], 1500) * .18; bed(G + 'rain.mp3', T('cab'), Z('cab'), .24, .03, .03)
for q in range(5): n = int(.20 * SR); u = np.arange(n) / SR; put(fx, lp(noise(n), 700) * (np.sin(np.pi * u / .2) ** 2)[:, None], T('cab') + .30 + q * .74, .55, .01, .02, (-1) ** q * .35)
# 隧道：撞車之前全部有回音；大街有一點點樓房的反射
i, j = int(T('crash') * SR), int(hit * SR); fx[i:j] = reverb(fx[i:j], 1.9, .75, 2600)[:j - i]; i, j = 0, int(q0 * SR); fx[i:j] = reverb(fx[i:j], .8, .16, 4500)[:j - i]
# 撞擊的尾音在隧道裡散開
n = int(2.2 * SR); y = np.zeros((n, 2), np.float32); k = np.tanh(boom(.8)[:int(.5 * SR)] * 2); y[:len(k)] = k; put(fx, reverb(y, 2.4, 1.1, 1500) - y, hit, .55, .01, .5)
# ---------- 起伏：安靜的地方真的安靜，後面的爆發才有力 ----------
def duck(t0, t1, g, a=.02, z=.02): i, j = max(0, int(t0 * SR)), min(N, int(t1 * SR)); n = j - i; k = np.minimum(1, np.minimum(np.arange(n) / (a * SR + 1), np.arange(n)[::-1] / (z * SR + 1)))[:, None]; mus[i:j] *= 1 - k * (1 - g)
duck(m0, T('race'), .62, .3, .01); duck(T('race') - .12, T('race'), .0, .03, .002); fx[int((T('race') - .08) * SR):int(T('race') * SR)] *= .15  # 爆衝前一瞬間全停
i, j = int(T('lapse') * SR), int(Z('lapse') * SR); n = j - i; w = np.linspace(0, 1, n)[:, None]; mus[i:j] = lp(mus[i:j], 420) * (1 - w ** 2) * .95 + mus[i:j] * w ** 2 * .7  # 天黑：音樂悶掉再慢慢打開
duck(T('crash'), hit, .55, .05, .01); duck(hit - .10, hit, .0, .03, .002); fx[int((hit - .07) * SR):int(hit * SR)] *= .1; duck(hit + .2, rw, .55, .1, .3)  # 撞上前抽掉聲音
z = T('end') + 2 * BAR; duck(z - .12, z + .02, .0, .04, .01); fx[int((z - .08) * SR):int(z * SR)] *= .1; duck(z + .02, z + 2.2, .5, .02, 1.6); duck(T('end') + 3.6, END, .82, .5, .01)
# ---------- 總輸出 ----------
e = np.abs(fx).max(1); w = int(.05 * SR); e = np.convolve(e, np.ones(w) / w, 'same'); bus = hp(fx, 45); y = mus * .74 * (1 - .34 * np.clip(e * 1.3, 0, 1))[:, None] + bus * .74; y += hp(y, 3500) * .22; y *= .92 / max(.92, np.quantile(np.abs(y), .9995)); y = np.where(np.abs(y) < .7, y, np.sign(y) * (.7 + .25 * np.tanh((np.abs(y) - .7) / .25))) * .87  # 最高點留 1 dB 以上，平台重新壓縮才不會破音
if ONLY: y = np.concatenate([y[round(T(n) * 30) * 1600:round(Z(n) * 30) * 1600] for n in ONLY])
p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', OUT], stdin=subprocess.PIPE); p.communicate(y.astype(np.float32).tobytes()); print(len(y) / SR, float(np.abs(y).max()), float(np.sqrt((y ** 2).mean())))
