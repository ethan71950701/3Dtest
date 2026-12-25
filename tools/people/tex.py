# 行人離線製作（三）：把 Rocketbox 的貼圖改成暗色街頭風，畫上發光飾條，合成每人兩張 WebP
# 用法：python3 tex.py <raw 資料夾> <bake 輸出資料夾> <成品資料夾> [只做這幾個 id]
# 色彩圖 1024×1536：身體 1024²、左下頭 640×512、右下髮片 384×512；透明度 = 髮片鏤空，衣服上則是 1-發光
# 法線圖 512×768：RG 法線、B 粗糙度
import sys, os, numpy as np
from PIL import Image
RAW, TRI, OUT = sys.argv[1:4]; ONLY = sys.argv[4:]
W, H = 1024, 1536
lin = lambda c: np.power(c, 2.2)
SRC = dict(f1='Female_Adult_04', f2='Female_Adult_07', f3='Female_Adult_09', f4='Female_Adult_12', f5='Business_Female_01', m1='Male_Adult_04', m2='Male_Adult_07', m3='Male_Adult_10', m4='Male_Adult_12', m5='Male_Adult_18',
           lu='Male_Adult_05', luo='Male_Adult_03', mai='Business_Female_02', po='Female_Adult_13', ke='Business_Male_04')
# top/leg/shoe：目標反照率（線性）；keep 保留多少原色；gt/gl 粗糙度；waist 上衣下緣；wrist 袖口的 |x|；lines 發光飾條
STY = dict(
  f1=dict(top=(.030, .026, .028), leg=(.052, .050, .040), shoe=(.022, .020, .02), waist=.98, wrist=.475, gt=.40, gl=.78, lines=['piping', 'collar']),
  f2=dict(top=(.085, .016, .020), leg=(.038, .046, .060), shoe=(.03, .018, .015), waist=.93, wrist=.475, gt=.44, gl=.74, lines=['cuff', 'spine']),
  f3=dict(top=(.020, .048, .052), leg=(.018, .018, .021), shoe=(.03, .02, .02), waist=.72, wrist=.48, gt=.70, gl=.78, lines=['hem', 'cuff']),
  f4=dict(top=(.020, .020, .023), leg=(.026, .032, .045), shoe=(.05, .05, .055), waist=.93, wrist=.475, gt=.66, gl=.70, lines=['green', 'sole'], tights=.60),
  f5=dict(top=(.026, .028, .036), leg=(.022, .023, .029), shoe=(.03, .02, .018), waist=.86, wrist=.47, gt=.60, gl=.66, lines=['lapel']),
  m1=dict(top=(.026, .034, .028), leg=(.058, .048, .036), shoe=(.16, .15, .16), waist=.96, wrist=.53, gt=.52, gl=.80, lines=['ring', 'sole']),
  m2=dict(top=(.034, .036, .038), leg=(.030, .042, .058), shoe=(.05, .028, .02), waist=.88, wrist=.53, gt=.72, gl=.78, lines=['spine', 'cuff']),
  m3=dict(top=(.16, .10, .012), leg=(.022, .022, .025), shoe=(.17, .16, .16), waist=.96, wrist=.53, gt=.46, gl=.66, lines=['side']),
  m4=dict(top=(.022, .032, .058), leg=(.085, .092, .10), shoe=(.15, .15, .15), waist=1.0, wrist=.53, gt=.74, gl=.78, lines=['piping']),
  m5=dict(top=(.052, .046, .058), leg=(.016, .016, .018), shoe=(.028, .028, .026), waist=.93, wrist=.55, gt=.80, gl=.72, lines=['chest', 'sole', 'cuff']),
  lu=dict(top=(.020, .024, .022), leg=(.030, .024, .020), shoe=(.05, .03, .016), waist=.80, wrist=.56, gt=.70, gl=.78, lines=['piping', 'hem'], vest=(.150, .062, .016)),
  luo=dict(top=(.030, .040, .058), leg=(.016, .017, .021), shoe=(.02, .02, .022), waist=.78, wrist=.575, gt=.72, gl=.74, lines=['lapel', 'cuff'], red=.30),
  mai=dict(top=(.024, .022, .026), leg=(.017, .016, .018), shoe=(.02, .018, .016), waist=.86, wrist=.53, gt=.62, gl=.70, lines=['lapel', 'cuff']),
  po=dict(top=(.028, .030, .034), leg=(.022, .024, .030), shoe=(.028, .02, .018), waist=.93, wrist=.475, gt=.58, gl=.76, lines=['side', 'spine', 'sole'], bare=.20, white=1, age='Male_Adult_03'),
  ke=dict(top=(.044, .050, .048), leg=(.017, .018, .019), shoe=(.02, .02, .02), waist=.90, wrist=.56, gt=.66, gl=.72, lines=['cuff', 'collar']),
)
FEM = lambda pid: pid[0] == 'f' or pid in ('mai', 'po')
def raster(tri):
    P = np.zeros((H, W, 3), np.float32); N = np.zeros((H, W, 3), np.float32); M = np.zeros((H, W), bool)
    for t in tri:
        v = t[1:].reshape(3, 8); x = v[:, 0] * W - .5; y = v[:, 1] * H - .5
        x0, x1, y0, y1 = max(int(x.min()) - 1, 0), min(int(x.max()) + 2, W - 1), max(int(y.min()) - 1, 0), min(int(y.max()) + 2, H - 1)
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        gy, gx = np.mgrid[y0:y1 + 1, x0:x1 + 1]; a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; c = 1 - a - b
        e = .75 / max(np.sqrt(abs(d)), 1); m = (a > -e) & (b > -e) & (c > -e)
        if not m.any(): continue
        w = np.stack([a[m], b[m], c[m]], 1); P[gy[m], gx[m]] = w @ v[:, 2:5]; N[gy[m], gx[m]] = w @ v[:, 5:8]; M[gy[m], gx[m]] = True
    for _ in range(24):  # 往外擴張，接縫處才不會取到空白
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
            r = np.roll(M, s, ax) & ~M
            if r.any(): P[r] = np.roll(P, s, ax)[r]; N[r] = np.roll(N, s, ax)[r]; M = M | r
    return P, N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-6), M
def load(p, k, size, mode='RGB'):
    f = f'{RAW}/{p}/{k}.tga'
    if not os.path.exists(f): return np.zeros((size[1], size[0], len(mode)), np.float32)
    return np.asarray(Image.open(f).convert(mode).resize(size, Image.LANCZOS), np.float32) / 255
def atlas(p, k):
    a = np.zeros((H, W, 3), np.float32) + (.5 if k == 'normal' else 0)
    if k == 'normal': a[..., 2] = 1
    a[:1024] = load(p, 'body_' + k, (1024, 1024)); a[1024:, :640] = load(p, 'head_' + k, (640, 512)); return a
blur = lambda a, r: np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((max(a.shape[1] // r, 1), max(a.shape[0] // r, 1)), Image.BOX).resize((a.shape[1], a.shape[0]), Image.BICUBIC), np.float32)
ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
for pid, p in SRC.items():
    if ONLY and pid not in ONLY: continue
    S = STY[pid]; tri = np.fromfile(f'{TRI}/{pid}.tri', np.float32).reshape(-1, 25); Pm, Nm, cov = raster(tri[tri[:, 0] < 2]); C = atlas(p, 'color'); hair = load(p, 'opacity_color', (384, 512), 'RGBA'); L = lin(C); body = np.zeros((H, W), bool); body[:1024] = True; head = np.zeros((H, W), bool); head[1024:, :640] = True
    X, Y, Z = np.abs(Pm[..., 0]), Pm[..., 1], Pm[..., 2]; lum = L @ np.array([.2126, .7152, .0722]); mx, mn = C.max(2), C.min(2); sat = (mx - mn) / np.maximum(mx, .02)
    skinc = (C[..., 0] > C[..., 1]) & (C[..., 1] > C[..., 2] * .95) & (sat > .15) & (sat < .72) & (mx > .22)
    hand = body & cov & (X > S['wrist'] + .07) & (Y < 1.25); hc0 = np.median(C[hand], 0); near = np.abs(C / np.maximum(mx, .05)[..., None] - hc0 / hc0.max()).max(2); like = (near < .13) & (mx > hc0.max() * .5) & (mx < hc0.max() * 1.5)  # 與手掌同色才算皮膚
    skin = body & (((X > S['wrist'] - .03) & (Y < 1.25) & like) | hand | (like & (Y > 1.22) & (X < .10) & (Z > .02) & FEM(pid) & (C[..., 0] > hc0[0] * .72)) | (skinc & (Y < .16) & (pid in ('f5', 'f3'))) | (like & (X > S.get('bare', 9)) & (Y < 1.45)))
    arm = (X > .22) & (Y > .88); shoe = body & ~skin & (Y < .125); top = body & ~skin & ~shoe & ((Y > S['waist']) | arm); leg = body & ~skin & ~shoe & ~top
    out = L.copy(); rough = np.full((H, W), .8, np.float32)
    white = top & (lum > .45) & (sat < .2) & (Z > 0) & (X < .12) if pid in ('f5', 'm4') else np.zeros_like(top)  # 襯衫與 T 恤留白
    green = body & (sat > .45) & (mx > .35) if pid == 'f4' else np.zeros_like(top); red = top & (X < .10) & (Z > .02) & (sat > .5) & (mx > .3) if pid in ('m1', 'm2', 'f2', 'luo') else np.zeros_like(top)
    for m, col, r, con in ((top, S['top'], S['gt'], .85), (leg, S['leg'], S['gl'], .8), (shoe, S['shoe'], .5, .8)):
        if not m.any(): continue
        ref = np.median(lum[m & cov & (lum > .002)]); k = np.clip(np.power(np.maximum(lum[m], 1e-4) / ref, con), .12, 3.2)[:, None]; new = np.array(col) * k; g = L[m] / np.maximum(lum[m], 1e-3)[:, None]; new = new * .85 + .15 * new.mean(1, keepdims=True) * np.clip(g, 0, 2.5); out[m] = new; rough[m] = r
    if 'vest' in S:  # 背心另外上色，和裡面的毛衣分開
        q = body & cov & ~skin & ~shoe & (Y > .78) & (C[..., 0] > .42) & (C[..., 0] > C[..., 2] * 1.15); k = np.clip(np.power(np.maximum(lum[q], 1e-4) / np.median(lum[q]), .9), .12, 2.4)[:, None]; out[q] = np.array(S['vest']) * k; rough[q] = .62
    if pid == 'f4':  # 去掉胸前圖案；小腿改成黑色緊身褲
        q = green & (X < .16) & (Y > 1.0) & (Y < 1.4) & (Z > 0) & (X > .025); 
        for _ in range(5): q |= np.roll(q, 1, 0) | np.roll(q, -1, 0) | np.roll(q, 1, 1) | np.roll(q, -1, 1)
        q &= top; out[q] = np.array(S['top']) * .9; t = body & ~shoe & (Y < S['tights']) & skinc; out[t] = np.array((.014, .013, .017)) * (.7 + .6 * lum[t] / max(np.median(lum[t]), 1e-3))[:, None]; rough[t] = .46; green &= ~q
    if pid == 'm3':  # 袖子原本的白條塗掉
        q = top & (lum > .3); out[q] = np.array((.02, .02, .022)); rough[q] = .4
    if white.any(): out[white] = L[white] * .30; rough[white] = .75
    if red.any(): out[red] = L[red] * S.get('red', .45)
    sk = skin | (head & skinc); out[sk] = np.power(np.maximum(L[sk], 1e-4), 1.06) * .88; rough[sk] = .5; hr = head & ~skinc; out[hr] = L[hr] * .8; rough[hr] = .5
    if 'white' in S:  # 金髮改成灰白：依頭部貼圖的攤法圈出頭髮（扣掉耳朵），避免誤染皮膚
        yy, xx = np.mgrid[0:512, 0:640]; u, v = xx / 640, yy / 512; ear = lambda x: ss(1.25, .95, np.hypot((u - x) / .055, (v - .368) / .07)); k = np.maximum(ss(.012, -.012, u - (.455 - (v - .04) * .53)), ss(-.012, .012, u - (.55 + np.maximum(v - .08, 0) * .72))) * ss(.50, .43, v) * (1 - np.maximum(ear(.25), ear(.755)))
        k = np.maximum(k, ss(-.01, .01, u - (.715 - (v - .67) * .53)) * ss(.64, .66, v)); hairy = np.zeros((H, W)); hairy[1024:, :640] = k; k = hairy[..., None]; out = out * (1 - k) + np.power(lum, .9)[..., None] * np.array((.80, .86, .94)) * k
    if 'age' in S:  # 變老：借一位年長者臉上的紋路（同一種貼圖攤法，五官位置相同），腮紅與飽和度降低
        o = lin(load(S['age'], 'head_color', (640, 512))) @ np.array([.2126, .7152, .0722]); d = np.clip(o / np.maximum(blur(o, 14), 1e-3), .45, 1.35); yy, xx = np.mgrid[0:512, 0:640]; u, v = xx / 640, yy / 512; e = lambda x, y, a, b: np.clip(1.6 - np.hypot((u - x) / a, (v - y) / b), 0, 1)
        m = ss(.31, .36, u) * ss(.69, .64, u) * ss(.12, .17, v) * ss(.64, .58, v) * (1 - np.maximum(np.maximum(e(.43, .275, .035, .022), e(.57, .275, .035, .022)), np.maximum(e(.5, .355, .03, .014), e(.5, .405, .05, .016)))); m = m * (1 - hairy[1024:, :640]); q = out[1024:, :640]; q *= (1 + (np.power(d, 1.7) - 1) * m)[..., None]
        y = (q @ np.array([.2126, .7152, .0722]))[..., None]; sk1 = (1 - hairy[1024:, :640])[..., None]; q[...] = q * (1 - sk1) + (q * .60 + y * .40 * np.array((1.12, .99, .90))) * .90 * sk1
    eye = np.zeros_like(head); eye[1024 + 425:1024 + 512, 100:240] = True; eye &= head; rough[eye] = .12; out[eye] = L[eye] * .9
    sp = atlas(p, 'specular').mean(2); rough = np.clip(rough - sp * np.where(sk, .35, .5) + .03, .1, .95); metal = body & ~skin & (sp > .5); rough[metal] = .3
    E = np.zeros((H, W), np.float32); cl = body & ~skin & cov; w = .0045
    def line(d, m, ww=w): global E; E = np.maximum(E, np.where(m & cl, 1 - ss(ww * .8, ww * 1.35, np.abs(d)), 0))
    armz = np.zeros_like(Z); b = np.round(X / .02).astype(int); arms = cl & (Y > .95) & (X > .15)
    for i in range(7, 40):
        q = arms & (b == i)
        if q.any(): armz[b == i] = (np.percentile(Z[q], 5) + np.percentile(Z[q], 95)) / 2
    legz = np.zeros_like(Z); bl = np.round(Y / .04).astype(int); lg = cl & (Y < .9) & (X < .3)
    for i in range(1, 24):
        q = lg & (bl == i)
        if q.any(): legz[bl == i] = (np.percentile(Z[q], 10) + np.percentile(Z[q], 90)) / 2
    def smooth(a, b0, lo, hi):  # 各段中線取移動平均，飾條才不會鋸齒
        v = np.array([np.median(a[(b0 == i) & (a != 0)]) if ((b0 == i) & (a != 0)).any() else np.nan for i in range(hi)]); ok = ~np.isnan(v); v = np.interp(np.arange(hi), np.arange(hi)[ok], v[ok]); v = np.convolve(np.pad(v, 3, 'edge'), np.ones(7) / 7, 'valid'); return v
    axv = smooth(armz, b, 7, 40); armz = np.interp(X / .02, np.arange(40), axv); lxv = smooth(legz, bl, 1, 24); legz = np.interp(Y / .04, np.arange(24), lxv)
    nx, ny, nz = Nm[..., 0], Nm[..., 1], Nm[..., 2]; wr = S['wrist']
    for k in S['lines']:
        if k == 'piping': line(Z - armz - .004, arms & (ny > .35) & (X > .17) & (X < wr - .03), .0032)
        if k == 'cuff': line(X - (wr - .045), arms & (Y < 1.3), .0042)
        if k == 'ring': line(X - .30, arms, .006); line(X - .318, arms, .0025)
        if k == 'spine': line(X, (nz < -.35) & (Y > S['waist'] + .10) & (Y < 1.36) & top, .0036)
        if k == 'hem': line(Y - S['waist'] - .10, top & (X < .32), .0045)
        if k == 'side': line(Z - legz, leg & (np.sign(Pm[..., 0]) * nx > .5) & (Y > .14), .004)
        if k == 'sole': line(Y - .022, shoe, .004); E = np.where(shoe, E * .62, E)
        if k == 'chest': [line(Y - 1.23 + i * .016, top & (nz > .4) & (Pm[..., 0] > .045) & (Pm[..., 0] < .115 - i * .014), .0024) for i in range(3)]
        if k == 'collar': line(np.hypot(Pm[..., 0], (Z + .02) * .9) - .098, top & (Y > 1.36) & (ny > .1), .003)
        if k == 'lapel': line(Pm[..., 0] + .085 - (Y - 1.24) * .0, top & (nz > .3) & (Y > 1.20) & (Y < 1.255), .0028); line(Pm[..., 0] + .096, top & (nz > .3) & (Y > 1.20) & (Y < 1.24), .0018)
        if k == 'green': E = np.maximum(E, np.where(green & cl & ((Y > .55)), .85, 0))
    dark = E > .02; out[dark] = out[dark] * (1 - E[dark])[:, None] + E[dark][:, None] * .75; rough[dark] = .4
    A = 1 - E * .92; rgb = np.power(np.clip(out, 0, 1), 1 / 2.2); rgb[1024:, 640:] = np.power(lin(hair[..., :3]) * .8, 1 / 2.2); al = hair[..., 3]; hc = rgb[1024:, 640:]
    if 'white' in S: hc[...] = np.power(np.clip(np.power(lin(hair[..., :3]) @ np.array([.2126, .7152, .0722]), .9)[..., None] * np.array((.80, .86, .94)), 0, 1), 1 / 2.2)
    if pid == 'mai':  # 眼鏡貼圖放進右下角空位（bake.mjs 的 glass）
        g = load(p, 'glasses_opacity_color', (92, 82), 'RGBA'); x0, y0 = int(384 * .76), int(512 * .83); hc[y0:y0 + 82, x0:x0 + 92] = np.power(lin(g[..., :3]) * .5, 1 / 2.2); al[y0:y0 + 82, x0:x0 + 92] = g[..., 3]
    if al.max() > 0:  # 鏤空處填入髮色，遠處縮圖才不會發黑
        avg = (hc * al[..., None]).sum((0, 1)) / al.sum(); hc[...] = hc * al[..., None] + avg * (1 - al[..., None])
    A[1024:, 640:] = np.clip(al * 1.15, 0, 1); rough[1024:, 640:] = .5
    im = Image.fromarray((np.dstack([rgb, A]) * 255 + .5).astype(np.uint8), 'RGBA'); im.save(f'{OUT}/{pid}.webp', quality=72, alpha_quality=70, method=6, exact=True)
    n = atlas(p, 'normal')
    if 'age' in S: o = load(S['age'], 'head_normal', (640, 512)); n[1024:, :640, :2] += (o[..., :2] - .5) * (m * .9)[..., None]
    n = np.dstack([n[..., 0], n[..., 1], rough]); Image.fromarray((np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)).resize((512, 768), Image.BOX).save(f'{OUT}/{pid}n.webp', quality=78, method=6)
    im.convert('RGB').resize((256, 384)).save(f'{TRI}/{pid}_c.png'); print(pid, os.path.getsize(f'{OUT}/{pid}.webp') >> 10, os.path.getsize(f'{OUT}/{pid}n.webp') >> 10, 'KB 發光', round(float(E.sum())))
