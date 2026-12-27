#!/usr/bin/env python3
"""混音：全部用網路上的 CC0 素材，只做剪輯、變速、倒放、音量。來源列在 README.md。
用法：python3 mix.py 素材資料夾 旁白資料夾或 - 輸出.wav"""
import subprocess, sys, json, re, os, numpy as np
SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__)); A, NAR, OUT = sys.argv[1:4]; S = A + '/s/'; G = HERE + '/../snd/'
BAR = 60 / 160.35 * 4; b = lambda n: 99.0 + BAR * n; END = 209.5; N = int((END + .5) * SR); mus = np.zeros((N, 2), np.float32); fx = np.zeros((N, 2), np.float32); voc = np.zeros((N, 2), np.float32); rd = np.random.default_rng(7); cache = {}
def load(f, sp=1.0):
    if (f, sp) not in cache:
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-af', f'aresample={SR},asetrate={int(SR * sp)},aresample={SR}', '-f', 'f32le', '-'], capture_output=True).stdout; cache[f, sp] = np.frombuffer(r, np.float32).reshape(-1, 2)
        if not len(cache[f, sp]): raise SystemExit('讀不到 ' + f)
    return cache[f, sp]
def put(bus, y, t, g=1.0, fi=.005, fo=.03, pan=0.0):
    i = int(t * SR); y = y.copy()
    if i < 0: y = y[-i:]; i = 0
    y = y[:max(0, N - i)]; n = len(y)
    if n < 10: return
    a, c = min(n, max(1, int(fi * SR))), min(n, max(1, int(fo * SR))); y[:a] *= np.linspace(0, 1, a)[:, None] ** 1.5; y[n - c:] *= np.linspace(1, 0, c)[:, None] ** 1.5; bus[i:i + n] += y * g * np.array([1 - max(0, pan), 1 + min(0, pan)], np.float32)
def norm(y, p=.8): return y / max(1e-6, np.abs(y).max()) * p
def cut(f, a, d, sp=1.0): y = load(f, sp); return y[int(a * SR):int((a + d) * SR)]
def bed(f, t0, t1, g, fi=1.5, fo=1.5, off=0.0, sp=1.0):
    y = load(f, sp)[int(off * SR):]; n = int((t1 - t0) * SR); x = int(.35 * SR); out = np.zeros((n + len(y), 2), np.float32); i = 0  # 首尾交疊接成長的
    while i < n:
        z = y.copy(); z[:x] *= np.linspace(0, 1, x)[:, None]; z[-x:] *= np.linspace(1, 0, x)[:, None]; m = min(len(z), len(out) - i); out[i:i + m] += z[:m]; i += len(y) - x
    put(fx, out[:n], t0, g, fi, fo)
def lp(y, fc): k = np.fft.rfft(y, axis=0); f = np.fft.rfftfreq(len(y), 1 / SR); return np.fft.irfft(k / (1 + (f / fc) ** 4)[:, None], len(y), axis=0).astype(np.float32)
SW = lambda i, sp=.34: norm(load(f'{S}swishes-sound-pack/x/swishes/swish-{i}.wav', sp), .8)
BOOM = f'{S}muffled-distant-explosion/' + os.listdir(S + 'muffled-distant-explosion')[0]; boom = lambda sp=1.0: norm(load(BOOM, sp), .95); AIR = f'{S}air-whoosh/whoosh2_0.wav'; K = f'{S}40-cc0-water-splash-slime-sfx/x/'; H = f'{S}100-cc0-sfx-2/x/sfx100v2_'; WAVE = f'{S}sea-and-river-wave-sounds/VistulaShort_0.mp3'; RUM = f'{S}underwater-or-space-engine-rumble/deep_rumble.ogg'; THU = f'{S}rain-long-thunder/rain-thunder.ogg'; TY = S + 'keyboard-soundpack-1-typing-and-single-keystrokes/x/Generated Typing/generated-00'
riser = lambda t, d, g: put(fx, norm(boom(.7)[::-1], .9)[-int(d * SR):], t - d, g, d * .7, .01)
def whoosh(t, i=9, g=.5, sp=.3, pan=0): y = SW(i, sp); put(fx, y, t - len(y) / SR * .35, g, .02, .1, pan)
def typing(t0, t1, g=.10, n='3_slow'): y = norm(load(f'{TY}{n}.wav'), .8); put(fx, y[int(1 * SR):int((1 + t1 - t0) * SR)], t0, g, .01, .05)

# ---------- 音樂 ----------
MS, CD, MD = A + '/m/cyberpunk-moonlight-sonata.0.mp3', A + '/m/corrupt-data-stream.0.mp3', A + '/m/midnight-drive.0.ogg'
y = cut(MS, 0, 60.5); d = lp(y, 900); n = len(y); k = np.clip((np.arange(n) / SR - 14) / 5, 0, 1) * np.clip((31 - np.arange(n) / SR) / 3, 0, 1); k = .25 + .75 * k; put(mus, d * (1 - k)[:, None] + y * k[:, None], 0.6, .55, 3.0, 4.0)
put(mus, cut(CD, 4, 45), 56.0, 1.9, 4.0, 3.5); m0 = 24.153 - 7.5; y = cut(MD, m0, 91.5); put(mus, y, 99.0 - 7.5, .62, 6.5, 3.2); y = cut(MS, 117 - 28.3, 28.3); put(mus, y, 180.6, .5, 2.2, 3.5)
# ---------- 海 ----------
bed(WAVE, 0, 27.0, .42, 2.0, .6, 20); bed(WAVE, b(55) - .3, END, .34, 1.6, 2.5, 160); 
whoosh(8.5, 7, .55, .22); put(fx, norm(load(H + 'misc_12.ogg')), 8.3, .13); typing(9.6, 11.6, .16); typing(11.9, 13.0, .16); bed(H + 'loop_ambient_03.ogg', 8.6, 17.2, .28); whoosh(16.6, 9, .5, .2)
riser(17.7, 3.0, .35); put(fx, boom(.8), 17.7, .55); [put(fx, norm(load(K + f'splash_{q}.ogg', .7)), 17.9 + i * .24, .22, pan=(i - 3) * .22) for i, q in enumerate(['04', '08', '06', '13', '04', '08'])]
put(fx, norm(load(K + 'splash_04.ogg', .55)), 26.35, .8); put(fx, norm(load(K + 'splash_08.ogg', .5)), 26.4, .6); bed(RUM, 26.3, 30.0, .9, .3, 1.2); put(fx, norm(load(S + 'bubble-sound-effects/bubbles-loop1-amp.wav')), 26.5, .45, .1, .8)
# ---------- 雨夜城市 ----------
bed(G + 'rain.mp3', 28.6, 46.5, .5, 1.6, 2.0); put(fx, cut(THU, 21.6, 9), 29.6, .5, .2, 3); whoosh(32.4, 8, .3, .3, -.3); typing(32.9, 34.1, .12); whoosh(36.2, 6, .3, .3, .3); typing(36.7, 38.1, .12); riser(44.7, 2.2, .3); whoosh(44.7, 9, .55, .24)
bed(H + 'loop_highway.ogg', 30.5, 45.0, .22, 2, 1)
# ---------- 夜鶯 ----------
bed(H + 'loop_ambient_03.ogg', 44.8, 60, .3); typing(46.9, 48.1, .13); typing(50.6, 52.6, .13); typing(54.2, 55.4, .13)
# ---------- 測試道 ----------
T0 = 59.2; bed(RUM, T0, 74.6, .8, .6, .3, 30, 1.25); bed(H + 'loop_highway.ogg', T0 + 5, 71.0, .45, 1, .05, 3, .8); whoosh(T0 + .3, 9, .6, .22); whoosh(T0 + 4.6, 7, .5, .3)
t = T0 + 5.0
while t < T0 + 11.5: put(fx, norm(load(S + 'beep-tone-sound-sfx/beep.wav', .55), .8), t, .16 + .10 * (t - T0 - 5) / 6.5); t += .53
riser(T0 + 11.6, 3.0, .6); put(fx, boom(.62), T0 + 11.6, 1.0); put(fx, norm(load(S + 'dark-ambiences/x/dark_ambiences/ambience-2.wav', .7)), T0 + 11.6, .5)
# ---------- 第四十一條、名牌、記憶 ----------
T0 = 74.4; put(fx, norm(load(H + 'misc_05.ogg')), T0, .2); [whoosh(T0 + q, i, .28, .3, p) for q, i, p in ((.6, 8, -.4), (1.9, 6, .4))]; put(fx, boom(.9), T0 + 2.2, .5); typing(T0 + 3, T0 + 4.6, .16); put(fx, norm(load(H + 'hit_01.ogg', .5)), T0 + 5.72, .8); put(fx, boom(1.1), T0 + 5.72, .55)
T0 = 82.6
for i in range(1, 48):
    if i != 7: put(fx, norm(load(H + f'metal_0{1 + i % 5}.ogg', .8 + .5 * rd.random())), T0 + .55 + (i * .618 % 1) * 3.2, .035 + .03 * rd.random(), pan=rd.random() * 1.4 - .7)
put(fx, norm(load(H + 'metal_hit_01.ogg', .6)), T0 + 3.9, .30); bed(S + 'dark-ambiences/x/dark_ambiences/ambience-1.wav', T0 + 5.4, T0 + 13, .16, 2, 2); [whoosh(T0 + 8 + i * .42, 8, .12, .22, rd.random() - .5) for i in range(7)]; typing(T0 + 12.1, T0 + 13.4, .14); riser(99.0, 4.2, .7)
# ---------- 玩法：切換都在拍子上 ----------
put(fx, boom(1.0), b(0), .85); whoosh(b(0), 9, .5)
for q, p in ((1.2, .5), (3.6, -.5), (6.4, .5)): whoosh(b(0) + q, 9, .38, .36, p)
for n, i in ((6, 3), (7.5, 7), (9, 9)): whoosh(b(n), i, .6, .34, (-.4, .4, -.4)[int((n - 6) / 1.5)])
put(fx, cut(G + 'siren.mp3', 0, 3.2), b(9) + .1, .14, .3, .9); put(fx, boom(1.2), b(10.5), .5)
for i in range(1, 4): whoosh(b(10.5) + .3 + i * 1.8, 6, .45, .4)
typing(b(10.5) + 2.2, b(10.5) + 3.8, .13, '5_fast'); put(fx, norm(load(H + 'hit_02.ogg', .8)), b(10.5) + 4.45, .3); put(fx, norm(load(H + 'hit_01.ogg', .9)), b(10.5) + 5.1, .3)
[put(fx, norm(load(G + 'smg.mp3')), b(10.5) + 5.9 + q, .16) for q in (0, .11, .22, .33, .8, .91, 1.02)]
riser(b(15.5) + 2.7, 2.6, .5); whoosh(b(15.5) + 2.8, 9, .6, .2); put(fx, cut(AIR, 0, 5.2), b(15.5) + 2.6, .5, .6, 1.2); [whoosh(b(15.5) + q, 7, .4, .36, p) for q, p in ((3.5, .4), (5.3, -.4), (7.1, .4))]; put(fx, boom(1.0), b(21.5), .5)
for i in range(5): put(fx, norm(load(H + 'wood_hit_01.ogg', .5 + i * .05)), b(21.5) + 2.3 + i * .65, .55); put(fx, boom(1.5), b(21.5) + 2.3 + i * .65, .22)
put(fx, boom(.8), b(21.5) + 5.6, .55); whoosh(b(26.5), 9, .55, .3); [put(fx, norm(load(H + f'metal_0{1 + i % 5}.ogg', .6)), b(26.5) + .2 + i * .19, .12) for i in range(14)]; whoosh(b(26.5) + 3.7, 7, .45, .24); [put(fx, norm(load(H + 'metal_hit_02.ogg', .7)), b(26.5) + 4.3 + i * .29, .15) for i in range(6)]
# ---------- 特色 ----------
T0 = b(31.5); put(fx, boom(.7), T0, .5); [whoosh(T0 + q, 8, .25, .3) for q in (1.0, 2.6, 4.1)]; [put(fx, norm(load(H + 'glass_01.ogg', .8 + i * .2)), T0 + q, .10) for i, q in enumerate((4.4, 4.8, 5.15))]; whoosh(T0 + 7, 9, .45, .26); whoosh(T0 + 9.4, 7, .4, .16)
T0 = b(39.5); put(fx, boom(.9), T0, .4); [put(fx, norm(load(H + 'wood_hit_02.ogg', 1.5)), T0 + .3 + i * .28, .05) for i in range(22)]
T0 = b(44); bed(G + 'rain.mp3', T0, b(49) + .5, .42, 1, .5); typing(T0 + .2, T0 + 1.5, .13); [put(fx, norm(load(H + 'misc_07.ogg', .8)), T0 + q, .10) for q in (1.9, 2.6, 3.3)]; put(fx, norm(load(H + 'misc_08.ogg', .7)), T0 + 4.05, .2); typing(T0 + 5.3, T0 + 7, .12)
T0 = b(49); put(fx, norm(load(H + 'misc_05.ogg')), T0, .2); put(fx, boom(1.0), T0 + .2, .6); [whoosh(T0 + q, 9, .4, .32, p) for q, p in ((2.1, -.5), (2.8, .5), (3.5, .2))]; typing(T0 + 5.4, T0 + 6.8, .16, '4_medium')
T0 = b(55); put(fx, norm(load(K + 'splash_04.ogg', .4)), T0 + .1, .5); put(fx, cut(WAVE, 110, 4), T0 - .1, .5, .4, 2); riser(T0 + 8.7, 2.5, .22); put(fx, boom(.75), T0 + 8.8, .4); typing(T0 + 14.6, T0 + 17.2, .12)
# ---------- 旁白（可有可無）----------
if NAR != '-':
    src = open(HERE + '/script.js').read()
    for m in re.finditer(r"\['(n\d+)', ([^,]+), ([\d.]+), '", src):
        t = eval(m[2], {'b': b}); y = load(f'{NAR}/{m[1]}.wav'); a = np.abs(y).max(1); i0 = max(0, int(np.argmax(a > .02)) - 900); y = y[i0:]; r = np.sqrt((y[np.abs(y).max(1) > .02] ** 2).mean()); y = y * (.115 / r); w = y.copy()
        for dl, g in ((.031, .10), (.047, .08), (.073, .06), (.109, .045), (.151, .03)): k = int(dl * SR); w = np.pad(w, ((0, max(0, len(y) + k - len(w))), (0, 0))); w[k:k + len(y)] += lp(y, 3200) * g * np.array([1, .8] if int(dl * 1000) % 2 else [.8, 1], np.float32)
        put(voc, w, t, 1.0, .01, .05)
    e = np.abs(voc).max(1); w = int(.02 * SR); p = np.maximum.reduceat(e, np.arange(0, N, w)); on = (p > .01).astype(float); ker = np.ones(25) / 25; k = np.clip(np.convolve(on, ker, 'same') * 1.8, 0, 1); k = np.interp(np.arange(N), np.arange(len(k)) * w, k); mus *= (1 - .52 * k)[:, None]; fx *= (1 - .35 * k)[:, None]
o = mus + fx + voc; o = np.tanh(o * .95); o[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None]
p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-15:TP=-1.2:LRA=14', '-ar', str(SR), OUT], stdin=subprocess.PIPE); p.communicate(o.astype(np.float32).tobytes()); print('ok', OUT, 'music', round(float(np.sqrt((mus**2).mean())), 3), 'fx', round(float(np.sqrt((fx**2).mean())), 3), 'voc', round(float(np.sqrt((voc**2).mean())), 3))
