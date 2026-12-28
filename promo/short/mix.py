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
MD = load(A + '/m/midnight-drive.0.ogg'); m = lambda n: int((.206 + n * BAR) * SR)
def music(b0, b1, src, g=1.0, x=.03): y = MD[max(0, m(src) - int(x * SR)):m(src + b1 - b0) + int(x * SR)]; put(mus, y, b0 * BAR - x, g, x, x)
F, E0 = at['dawn'][0], at['end'][0]; music(0, F, 109); music(F, E0, 0); music(E0, b, 118)
def muffle(t0, t1, fc, a=.05, z=.3):  # 時間停住：音樂像隔著水
    i, j = int(t0 * SR), min(N, int(t1 * SR)); y = lp(mus[max(0, i - SR):j + SR], fc)[min(i, SR):][:j - i] * 1.25; n = j - i; k = np.minimum(1, np.minimum(np.arange(n) / (a * SR), np.arange(n)[::-1] / (z * SR)))[:, None]; mus[i:j] = mus[i:j] * (1 - k) + y * k
# ---------- 前 30 秒 ----------
glitch(0, 1.2, .3); glitch(1.2, .25, .2); glitch(2.3, .2, .2); bed(AIR, 1.0, Z('drop'), .55, 1.0, .02, 0, .6); bed(K + 'loop_rain.ogg', 0, Z('rise'), .28); t = T('rise'); put(fx, norm(load(K + 'splash_04.ogg', .5)), t, .9); put(fx, boom(.8), t, .8); whoosh(t + .7, 7, .5, .22)
c = T('crash'); hit = c + BAR * 2.25; fz = hit + 2.7  # 煞不住 → 撞上（慢動作）→ 全部停住
bed(RUM, c, hit, 1.0, .1, .01, 30, 1.5); bed(H + 'loop_highway.ogg', c, hit, .5, .05, .01, 3, 1.3); y = norm(load(H + 'loop_machine_04.ogg', 1.9)); bed(H + 'loop_machine_04.ogg', c + .1, hit, .16, .3, .01, 0, 1.9); beep = norm(load(S + 'beep-tone-sound-sfx/beep.wav', .55), .8)
t = c + .1
while t < hit - .1: put(fx, beep, t, .22); t += .32 - .15 * (t - c) / (hit - c)
whoosh(c + BAR * 1.1, 9, .5, .3); whoosh(hit - .62, 7, .5, .3); riser(hit, 2.4, .6)
put(fx, boom(.55), hit, 1.0); put(fx, boom(1.0), hit, .7); put(fx, h('metal_hit_01', .5), hit, .9); put(fx, h('metal_hit_02', .6), hit + .06, .8); put(fx, h('hit_02', .5), hit, .7)
[put(fx, h(f'glass_0{1 + i % 6}', .5 + .06 * i), hit + .5 + i * .16, .5, pan=(i - 4) * .2) for i in range(9)]; [put(fx, h(f'metal_0{1 + i % 6}', .4 + rd.random() * .4), hit + .15 + rd.random() * 2.3, .28, pan=rd.random() * 1.6 - .8) for i in range(26)]
muffle(hit + .12, Z('crash'), 300, .08, .2); mus[int((hit + .12) * SR):int(Z('crash') * SR)] *= .75; bed(S + 'dark-ambiences/x/dark_ambiences/ambience-2.wav', hit + .4, Z('crash'), .55, 1.2, .4, 0, .7); put(fx, norm(load(AIR, .4)[::-1]), fz - 1.2, .4); put(fx, boom(.45), fz, .5); [whoosh(fz + q, 8, .20, .16, p) for q, p in ((.8, -.5), (2.2, .5), (3.6, -.3))]
t, z = T('back'), Z('back'); r = np.zeros((int((z - t) * SR), 2), np.float32); L = len(r); k = t + (z - t) * .72
for q in range(26): y = h(f'{"metal" if q % 3 else "glass"}_0{1 + q % 6}', .45 + rd.random() * .3)[::-1]; i = int((.04 + .60 * (q / 26)) * L); r[i:i + len(y)] += y[:L - i] * (.14 + .012 * q)
put(fx, r, t, 1); y = h('metal_hit_01', .5)[::-1]; put(fx, y, k - len(y) / SR, .9); y = boom(.7)[::-1]; put(fx, y[-int(2.4 * SR):], k - 2.4, .9, 1.6, .01); muffle(t, k, 520, .02, 1.4); y = load(RUM, 1.4)[30 * SR:int(31.6 * SR)][::-1]; put(fx, y, k, .8, .02, .2); whoosh(z, 9, .5, .3)
t = T('rt1'); glitch(t, .2, .2); whoosh(t + .75, 9, .35, .16); t = T('flip'); muffle(t + .2, t + 2.4, 900, .4, .8); whoosh(t + 2.5, 9, .5, .16); [put(fx, norm(load(f'{K}bubble_0{1 + i % 3}.ogg', .6)), t + .5 + i * 1.1, .25) for i in range(4)]; put(fx, norm(load(K + 'splash_08.ogg', .6)), T('lapse'), .6); whoosh(T('lapse') + 1.2, 7, .3, .14)
# ---------- 後 2 分 30 秒 ----------
riser(T('dawn'), 1.5, .3); put(fx, boom(.7), T('dawn'), .6); bed(WAVE, T('dawn'), Z('dawn'), .42, .6, .8, 20); bed(G + 'rain.mp3', T('rear'), Z('body'), .30, 1, 1); bed(G + 'siren.mp3', T('rear') + .4, Z('rear'), .12, 1.5, .8); bed(H + 'loop_highway.ogg', T('rear'), Z('body'), .25); riser(T('hwy'), 2.4, .5); put(fx, boom(.9), T('hwy'), .8)
bed(H + 'loop_highway.ogg', T('hwy'), Z('nitro'), .30, .1, .3, 2, 1.2); bed(RUM, T('hwy'), Z('nitro'), .30, .1, .3, 20, 1.5); bed(G + 'siren.mp3', T('police'), Z('police'), .22, .1, .3); whoosh(T('nitro') + .3, 9, .7, .16); put(fx, boom(1.3), T('nitro') + .3, .4)
bed(G + 'rain.mp3', T('crowd'), Z('crowd'), .3); [put(fx, h('door_01', 1), T(n) + .5, .2) for n in ('in_konbini', 'in_arcade', 'in_ramen')]
[put(fx, h('hit_01', .9), T('fist') + (q * 12 + 5) / 30, .55) for q in range(7)]; y = norm(load(G + 'smg.mp3')); [put(fx, y[:int(.5 * SR)], T('gun') + .1 + q * .1, .16, .001, .1) for q in range(28) if q % 9 < 6]
bed(AIR, T('lift'), Z('zip'), .16, .6, .4, 0, .5); bed(H + 'loop_machine_02.ogg', T('heli'), Z('heli'), .22, .2, .3, 0, .8)
t, z = T('still'), Z('still'); muffle(t + .05, z - .2, 380, .05, .5); bed(S + 'dark-ambiences/x/dark_ambiences/ambience-1.wav', t, z, .25); whoosh(t + 1.6, 8, .22, .18, -.5); whoosh(t + 3.1, 8, .22, .18, .5); riser(z, 1.6, .4); put(fx, boom(.9), z, .7)
bed(WAVE, T('harbor'), Z('harbor'), .32, .3, .5, 20)
for i in range(12): put(fx, h(f'metal_0{1 + i % 6}', 1.2), T('paint', i * .75 * BAR), .22); whoosh(T('paint', i * .75 * BAR), 6, .20, .5, (-1) ** i * .4)
t = T('parts'); whoosh(t + .2, 9, .5, .2); [put(fx, h(f'metal_0{1 + i % 6}', .8 + rd.random() * .5), t + .15 + i * .07, .16, pan=rd.random() - .5) for i in range(12)]; [put(fx, h(f'metal_0{1 + i % 6}', .9 + rd.random() * .4), t + 4.8 + i * .06, .2, pan=rd.random() - .5) for i in range(14)]; put(fx, h('metal_hit_02', .8), t + 5.72, .5)
t = T('end'); glitch(t, .4, .25); put(fx, boom(.8), t, .8); bed(G + 'rain.mp3', t, END, .28, .5, 1.5); glitch(T('loop') + .7, .2, .18); riser(END, 2.5, .3)
tr = {'streak': (9, .28, .42), 'glitch': (8, .16, .5), 'up': (7, .4, .3)}
for c in CUT[8:]:
    if len(c) > 2 and c[2] in tr and c[0] not in ('paint', 'parts', 'end'): i, g, s = tr[c[2]]; whoosh(T(c[0]), i, g, s, rd.random() * .8 - .4)
    if len(c) > 2 and c[2] == 'glitch': glitch(T(c[0]), .18, .12)
# ---------- 總輸出 ----------
e = np.abs(fx).max(1); w = int(.05 * SR); e = np.convolve(e, np.ones(w) / w, 'same'); y = mus * .62 * (1 - .32 * np.clip(e * 1.5, 0, 1))[:, None] + fx * .80; y = np.tanh(y * 1.12) * .94
if ONLY: y = np.concatenate([y[round(T(n) * 30) * 1600:round(Z(n) * 30) * 1600] for n in ONLY])
p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', OUT], stdin=subprocess.PIPE); p.communicate(y.astype(np.float32).tobytes()); print(len(y) / SR, float(np.abs(y).max()), float(np.sqrt((y ** 2).mean())))
