// 曲面車身工具：車身由連續曲面 P(t, z) 定義（t 0..1 車頂中線到腰線、1..2 腰線到側裙），燈、開口與飾件都在曲面上取點，所以會貼合。
// hero.js 用同一組網格工具；carmodels.js 的五台車用 makeShell＋kit 建造。
import { ext } from './extrude.js';

export const mix = (a, b, t) => a + (b - a) * t, cl = (v) => Math.min(1, Math.max(0, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bell = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
export const seq = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const TAU = 6.28319;

/** 兩側對稱的網格片、管子與橢球 */
export function tools(S, hi) {
  const both = (f) => { for (const s of [1, -1]) f(s); }, mx = (p, s) => [p[0] * s, p[1], p[2]];
  const grid = (g, m, o = {}) => both((s) => { if (o.one && s < 0) return; for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < g[0].length - 1; j++) { const q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]].map((p) => mx(p, s)); if (s < 0) q.reverse(); S.side(o.one ? q[0][0] + 1e-6 : s); const mm = typeof m === 'function' ? m(i, j) : m; if (mm >= 0) S.quad(...q, mm); } });
  const tube = (pts, r, m, n = hi ? 7 : 4, one) => { const rings = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1, T = d.map((v) => v / l), up = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], A = [T[1] * up[2] - T[2] * up[1], T[2] * up[0] - T[0] * up[2], T[0] * up[1] - T[1] * up[0]], q = Math.hypot(...A), A1 = A.map((v) => v / q), B = [T[1] * A1[2] - T[2] * A1[1], T[2] * A1[0] - T[0] * A1[2], T[0] * A1[1] - T[1] * A1[0]]; return seq(0, TAU, n).map((t) => p.map((v, k) => v + (A1[k] * Math.cos(t) + B[k] * Math.sin(t)) * r)); }); grid(rings, m, { one }); };
  const blob = (c, r, m, nu = hi ? 18 : 5, nv = hi ? 12 : 4, e0 = 0.8) => grid(seq(0, Math.PI, nv).map((a) => seq(0, TAU, nu).map((b) => { const e = (v) => Math.sign(v) * Math.abs(v) ** e0; return [c[0] + r[0] * e(Math.sin(a) * Math.cos(b)), c[1] + r[1] * e(Math.cos(a)), c[2] + r[2] * e(Math.sin(a) * Math.sin(b))]; })), m);
  return { both, mx, grid, tube, blob };
}

/**
 * 曲面定義。c：z0 z1 sill wf wr r gap、W／H／SH 控制點（半寬、中線高、輪拱頂高）、tx 截面橫向分布、
 * dv [頂面落差1, 落差2, 肩部混合, 肩落差, 腰線落差]、fs／rs [前後緣後掠量, 參考寬, 次方, 起點]、tuck waist crease[[q, 量, 寬]]、
 * fy／ry(y) 端面的側面輪廓：高度 y 處往車內縮多少（保桿凸、引擎蓋緣與行李廂蓋往內傾、下緣內收），不給就是垂直的；under [前, 後] 下緣在兩端抬高多少、
 * arch 輪拱方正度、top(橫向比例, z) 高度加減、sideX(q, z) 側面加減、cut { f h d1 d0 b th } 零件分界
 */
export function makeShell(key, c) {
  const W = key(c.W), H = key(c.H), SH = key(c.SH), AR = c.r + (c.gap ?? 0.058), [d1, d2, mxs, dsh, db] = c.dv, an = c.arch ?? 2, TX = c.tx;
  const swp = (x, z) => (z > 0 ? -c.fs[0] * Math.pow(Math.abs(x) / c.fs[1], c.fs[2]) * sm(c.fs[3], c.z1, z) : c.rs[0] * Math.pow(Math.abs(x) / c.rs[1], c.rs[2]) * sm(c.rs[3], c.z0, z));
  const vp = (y, z) => (z > 0 ? (c.fy ? -c.fy(y) * sm(c.fs[3], c.z1, z) : 0) : c.ry ? c.ry(y) * sm(c.rs[3], c.z0, z) : 0), un = c.under || [0, 0];
  const arch = (z) => { let y = c.sill + un[0] * sm(c.z1 - 0.55, c.z1, z) + un[1] * sm(c.z0 + 0.6, c.z0, z); for (const w of [c.wf, c.wr]) { const u = Math.abs(z - w) / AR; if (u < 1) y = Math.max(y, c.r + AR * (1 - u ** an) ** (1 / an)); } return y; };
  const belt = (z) => SH(z) - db;
  const side = (y, z, raw) => { const q = cl((belt(z) - y) / (belt(z) - c.sill)), body = sm(-1.0, -0.5, z) * sm(1.02, 0.7, z); let x = W(z) - (0.4 + body) * c.waist * Math.sin(Math.PI * Math.min(1, q * 1.12)) - c.tuck * q ** 3; for (const [k, a, w] of c.crease || []) x += a * body * Math.exp(-(((q - k) / w) ** 2)); if (!raw && c.sideX) x += c.sideX(q, z); return x; };
  const P = (t, z) => { const w = W(z);
    if (t <= 1) { const h = H(z), s = SH(z), v = [h, h - d1, h - d2, mix(h - d2, s, mxs), s, s - dsh, belt(z)], u = t * 6, i = Math.min(5, Math.floor(u)), f = u - i, a = Math.max(0, i - 1), d = Math.min(6, i + 2), cr = (p) => { const m1 = i ? (p[i + 1] - p[a]) / 2 : p[1] - p[0], m2 = i < 5 ? (p[d] - p[i]) / 2 : p[6] - p[5]; return (2 * f ** 3 - 3 * f * f + 1) * p[i] + (f ** 3 - 2 * f * f + f) * (i ? m1 : 0) + (3 * f * f - 2 * f ** 3) * p[i + 1] + (f ** 3 - f * f) * (i === 5 ? m2 * 1.6 : m2); };
      const x = Math.max(0, i ? cr(TX) : TX[1] * f) * w; const y = cr(v) + (c.top ? c.top(x / w, z) : 0); return [x, y, z + swp(x, z) + vp(y, z)]; }
    const yb = Math.min(arch(z), belt(z) - 0.012), y = mix(belt(z), yb, t - 1), x = side(y, z); return [x, y, z + swp(x, z) + vp(y, z)]; };
  const N = (t, z) => { const e = 0.004, a = P(Math.max(0, t - e), z), b = P(Math.min(2, t + e), z), p = P(t, z - e), d = P(t, z + e), u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; const s = n[0] * (t > 1 ? 1 : 0.001) + n[1] * (t > 1 ? 0.001 : 1) < 0 ? -1 : 1; return n.map((q) => q / l * s); };
  const off = (t, z, d) => { const p = P(t, z), n = N(t, z); return p.map((v, i) => v + n[i] * d); };
  const fz = (x) => c.z1 - c.fs[0] * Math.pow(Math.abs(x) / c.fs[1], c.fs[2]), rz = (x) => c.z0 + c.rs[0] * Math.pow(Math.abs(x) / c.rs[1], c.rs[2]);
  return { ...c, W, H, SH, AR, an, swp, vp, arch, belt, side, P, N, off, fz, rz };
}

/** 在 Soup 上建造：hi 為高模。每個函式都沿用 S.pt 當下的零件編號 */
export function kit(S, hi, M, B) {
  const T = tools(S, hi), { both, mx, grid, tube, blob } = T, { P, off, side, belt, arch, swp, vp, fz, rz, AR, an, cut } = B, fn = (v) => (typeof v === 'function' ? v : () => v), n_ = (a, b) => (hi ? a : b);
  const skin = (t0, t1, z0, z1, nt, nz, d, m) => grid(seq(z0, z1, n_(nz, 1)).map((z, i) => seq(0, 1, n_(nt, Math.min(nt, 3))).map((u) => off(mix(fn(t0)(i / n_(nz, 1)), fn(t1)(i / n_(nz, 1)), u), z, d))), m);
  /** 車身外殼、底盤；bm(t, z) 可覆寫材質（回傳 undefined 用烤漆） */
  const hull = (bm, exZ = [], exT = []) => {
    const G = 0.0032, th = cut.th, cuts = [cut.f, cut.h, cut.d1, cut.d0, cut.b], zs = [...seq(B.z0, B.z1, n_(92, 16)), ...cuts, ...exZ]; for (const w of [B.wf, B.wr]) for (const a of seq(0, Math.PI, n_(34, 6))) zs.push(w + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / an) * AR * 0.99995); if (hi) for (const w of cuts) zs.push(w - G, w + G);
    zs.sort((a, b) => a - b); const Zs = zs.filter((z, i) => !i || z - zs[i - 1] > 1e-5);
    const ts = (hi ? [...seq(0, 1, 26), th - 0.002, th + 0.002, ...seq(1, 2, 18).slice(1), ...exT] : [0, 0.3, th, 0.68, 0.84, 1, 1.4, 2]).sort((a, b) => a - b).filter((t, i, l) => !i || t - l[i - 1] > 1e-5);
    const near = (z, w) => Math.abs(z - w) < G * 0.9, seam = (t, z) => hi && (near(z, t < th ? cut.h : cut.d1) && (t < th || t > 0.55) || near(z, cut.f) || t > 0.62 && near(z, cut.d0) || near(z, cut.b) || z > cut.h && z < cut.f && Math.abs(t - th) < 0.0021);
    const part = (t, z, s) => (z > cut.f ? 1 : z < cut.b ? 2 : t < th && z > cut.h ? 3 : t > 0.55 && z > cut.d0 && z < cut.d1 ? (s > 0 ? 5 : 6) : 0);
    const V = Zs.map((z) => ts.map((t) => P(t, z))); for (let i = 0; i < Zs.length - 1; i++) for (let j = 0; j < ts.length - 1; j++) { const z = (Zs[i] + Zs[i + 1]) / 2, t = (ts[j] + ts[j + 1]) / 2, m = seam(t, z) ? M.BLACK : bm?.(t, z) ?? M.PAINT; both((s) => { S.cur = part(t, z, s); const q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]].map((p) => mx(p, s)); if (s < 0) q.reverse(); S.quad(...q, m); }); }
    core(); S.pt = 0; const bot = B.bot ?? 0.15, lx = B.liner ?? 0.56; const fl = (z) => { const p = P(2, z), y = arch(z), za = z + swp(lx, z) + vp(y, z), zb = Math.min(B.z1 - 0.3, Math.max(B.z0 + 0.3, za)); return [p, [lx, y, za], [lx - 0.01, bot, zb], [0, bot, zb]]; }, kF = Zs.findIndex((z) => z >= cut.f - 1e-6), kB = Zs.findIndex((z) => z >= cut.b - 1e-6); for (const [a, b, p] of [[0, kB, 2], [kB, kF < 0 ? Zs.length - 1 : kF, 0], [kF < 0 ? Zs.length : kF, Zs.length - 1, 1]]) if (b > a) { S.pt = p; grid(Zs.slice(a, b + 1).map(fl), M.RUBBER); } S.pt = 0; /* 前後兩端的底板跟著保桿一起掉 */ // 底盤在兩端往內收，不會從保桿下面伸出一塊方板
  };
  /** 保桿、引擎蓋掉了才看得到的內部：順著車身往內縮一層的深色骨架，外面一根根肋條、防撞梁、水箱與動力單元，所以永遠貼合這台車的形狀 */
  const core = () => {
    S.pt = 0; S.core = true; const D = 0.06, G2 = 0.04, end = (e) => {
      const zc = e > 0 ? Math.min(cut.f, B.wf + AR) - 0.02 : Math.max(cut.b, B.wr - AR) + 0.02, ze = (e > 0 ? B.z1 : B.z0) - e * 0.13, nz = n_(12, 2), zs = seq(zc, ze, nz), ts = [...seq(0.02, 1.88, n_(18, 5)), 1.98], pt = (t, z, d) => { const q = P(Math.min(t, 1.88), z), c = Math.min(1, t), y = Math.max(q[1] - d * (t < 1 ? 1.1 : mix(1.1, 0.2, (Math.min(t, 1.88) - 1) / 0.88)), B.sill + 0.05); return [Math.max(0, q[0] - d * c * 1.3) * (t > 1.88 ? (1.98 - t) / 0.1 : 1), y, q[2] - e * (0.03 + d * 0.8)]; };
      const R = zs.map((z) => ts.map((t) => pt(t, z, D))), L = R[nz], yc = L.reduce((s, p) => s + p[1], 0) / L.length, k = L.map((p) => [p[0] * 0.8, mix(yc, p[1], 0.78), p[2] - e * 0.04]), o = L.map((p) => [0, yc, p[2] - e * 0.05]); const g = [...R, k, o]; grid(e > 0 ? g : g.reverse(), (i) => { const j = e > 0 ? i : g.length - 2 - i; return j === nz + 1 ? M.MESH : M.BLACK; });
      if (!hi) return; for (const u of [0.1, 0.42, 0.74]) { const z = mix(zc, ze, u); grid([-0.014, 0.014].map((d) => ts.map((t) => pt(t, z + d, G2))), M.SPOKE); }
      const X = P(1, ze)[0] * 0.9, y0 = mix(yc, L[L.length - 1][1], 0.15), bz = (x) => (e > 0 ? fz(x) : rz(x)) - e * 0.1; for (const [y, r, m] of [[y0, 0.028, M.RIM], [y0 - 0.11, 0.016, M.SPOKE]]) tube(seq(0, X, 10).map((x) => [x, Math.max(y, B.sill + 0.03), bz(x)]), r, m, 8); for (const x of [0.3, 0.75]) tube([[X * x, y0, bz(X * x)], [X * x, y0 + 0.01, bz(X * x) - e * 0.16]], 0.02, M.SPOKE, 6);
    }; end(1); end(-1);
    // 引擎蓋下：內襯、中央動力蓋與散熱鰭片
    const h0 = cut.h - 0.03, h1 = Math.min(cut.f, B.z1 - 0.15), t1 = Math.min(cut.th + 0.02, 0.62); if (h1 - h0 < 0.25) return; const hp = (t, z, d) => { const p = P(t, z); return [p[0], p[1] - d, p[2]]; }; grid(seq(h0, h1, n_(12, 3)).map((z) => seq(0, t1, n_(8, 3)).map((t) => hp(t, z, 0.06 + 0.05 * sm(t1, 0, t)))), M.BLACK);
    if (!hi) return; const zm = (h0 + h1) / 2, hl = (h1 - h0) / 2; grid(seq(-0.82, 0.62, 14).map((u) => seq(0, t1 * 0.62, 6).map((t) => hp(t, zm + u * hl, 0.03 + 0.06 * sm(0.45, 0.8, Math.abs(u + 0.1)) + 0.04 * sm(t1 * 0.4, t1 * 0.62, t)))), M.SPOKE); for (let i = 0; i < 9; i++) { const z = zm + (-0.55 + i * 0.12) * hl; grid([-0.009, 0.009].map((d) => seq(0.02, t1 * 0.45, 5).map((t) => hp(t, z + d, 0.022))), M.RIM); } grid([zm - 0.6 * hl, zm + 0.42 * hl].map((z) => [0, 0.012].map((t) => hp(t, z, 0.018))), M.GLOW); both((s) => { S.side(s); }); for (const t of [t1 * 0.86]) tube(seq(h0 + 0.05, h1 - 0.04, 8).map((z) => hp(t, z, 0.05)), 0.014, M.RIM, 6);
  };
  /** 車頭／車尾封面：把端面輪廓往中心縮的同心圈。steps [[縮放, 前後位移]...] */
  const cap = (e, yc, steps, m) => { const z = e > 0 ? B.z1 : B.z0, k = n_(26, 6), L = [...seq(0, 2, k).map((t) => P(t, z)), ...seq(1, 0, n_(10, 3)).slice(1).map((u) => { const q = P(2, z); return [q[0] * u, q[1], z + swp(q[0] * u, z)]; })]; grid(steps.map(([s, d]) => L.map((p) => { const x = p[0] * s, y = mix(yc, p[1], s); return [x, y, z + swp(x, z) + vp(y, z) + d * e]; })), (i) => m[i]); };
  const Z = (e, x, y) => (e > 0 ? fz(x) : rz(x)) + (y === undefined ? 0 : vp(y, e > 0 ? B.z1 : B.z0));
  /** 端面上的薄片，與有厚度、倒圓邊的面板。y0、y1 可以是 x 的函式；d 往外為正，fade 讓兩端收進車身 */
  const face = (e, x0, x1, y0, y1, d, m, nx = 10) => grid([0, 0.5, 1].map((v) => seq(0, 1, n_(nx, 2)).map((u) => { const x = mix(x0, x1, u), y = mix(fn(y0)(x), fn(y1)(x), v); return [x, y, Z(e, x, y) + d * e]; })), m);
  const plate = (e, x0, x1, y0, y1, d, th, m, nx = 10, r = 0.008, fade = 0) => { const xs = seq(x0, x1, n_(nx, 2)), at = (x, dd, y) => { const k = fade * sm(x1 * 0.72, x1, x); return Z(e, x, y) + (dd * (1 - k) - 0.006 * k) * e; }, row = (yf, dd) => { const l = xs.map((x) => [x, yf(x), at(x, dd, yf(x))]), f = (x) => [x, yf(x), at(x, d - th, yf(x))]; return [...(x0 > 1e-6 ? [f(x0)] : []), ...l, f(x1)]; }, a = fn(y0), b = fn(y1); grid([row(a, d - th), row(a, d - r), row((x) => a(x) + r, d), row((x) => b(x) - r, d), row(b, d - r), row(b, d - th)], m); };
  /** 端面上的超橢圓環（燈環、進氣口框）；cx 為 0 時橫跨中線 */
  const loop = (e, cx, cy, rx, ry, w, d, th, m, pw = 3.2) => { const pt = (a, k, dd) => { const cs = Math.cos(a), sn = Math.sin(a), x = cx + Math.sign(cs) * Math.abs(cs) ** (2 / pw) * (rx + k), y = cy + Math.sign(sn) * Math.abs(sn) ** (2 / pw) * (ry + k); return [x, y, Z(e, x, y) + dd * e]; }; grid((cx ? seq(0, TAU, n_(40, 10)) : seq(-Math.PI / 2, Math.PI / 2, n_(36, 8))).map((a) => [pt(a, 0, d - th), pt(a, 0, d), pt(a, w, d), pt(a, w, d - th)]), m); };
  const disc = (e, cx, cy, r, d, m) => grid(seq(0, TAU, n_(26, 8)).map((a) => [r, r * 0.5, 0].map((q) => { const x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; return [x, y, Z(e, x, y) + d * e]; })), m);
  /** 排氣管：外翻的金屬管口，裡面是氮氣噴口 */
  const pipe = (x, y, z, r, len = 0.11) => both((s) => { if (!hi) return S.cylZ(s * x, y, z - 0.05, r * 0.9, 0.06, 6, M.RIM, M.JET); S.side(s); const ring = (q, w) => seq(0, TAU, 28).map((a) => [s * x + Math.cos(a) * q, y + Math.sin(a) * q, w]), keep = S.pt; if (Array.isArray(keep)) S.pt = keep[s > 0 ? 0 : 1]; grid([[1, 0], [1, -len], [0.95, -len - 0.008], [0.85, -len - 0.004], [0.78, -len + 0.04], [0.74, -len + 0.07]].map(([k, d]) => ring(r * k, z + d)), (i) => (i > 3 ? M.BLACK : M.RIM), { one: 1 }); grid([ring(r * 0.74, z - len + 0.055), ring(0, z - len + 0.055)], M.JET, { one: 1 }); S.pt = keep; });
  /** 前擾流薄板：沿端面弧線，兩端上翹 */
  const lip = (e, w, y, d, back, up, m, th = 0.013) => { const xs = seq(0, w, n_(22, 5)), u = (x) => up * sm(w * 0.8, w, x), o = xs.map((x) => [x, y + u(x), Z(e, x, y) + d * e]), i = xs.map((x) => [x, y + 0.004 + u(x), e > 0 ? Math.min(back, Z(e, x, y)) : Math.max(back, Z(e, x, y))]), dn = (l) => l.map((p) => [p[0], p[1] - th, p[2]]); grid([i, o, dn(o), dn(i)], m); };
  /** 輪拱上某角度的點，與沿輪拱的飾邊／寬體。prof [[徑向, 外擴]...] */
  const archPt = (w, a, r, dx) => { const q = (v) => Math.sign(v) * Math.abs(v) ** (2 / an), z = w + q(Math.cos(a)) * r, y = Math.max(B.sill, B.r + q(Math.sin(a)) * r), x = y > belt(z) ? P(1, z)[0] : side(y, z, 1); return [x + dx, y, z + swp(x, z) + vp(y, z)]; };
  const flare = (prof, m, a0 = 0.42) => { for (const w of [B.wf, B.wr]) { const a1 = Math.min(a0, Math.asin(cl((B.r - B.sill) / AR)) + 0.12); grid(seq(-a1, Math.PI + a1, n_(44, 8)).map((a) => prof.map(([r, d]) => archPt(w, a, AR + r, d))), m); } };
  const bolts = (r, d, n, m = M.RIM) => { if (hi) for (const w of [B.wf, B.wr]) for (let i = 0; i < n; i++) { const p = archPt(w, mix(0.12, Math.PI - 0.12, i / (n - 1)), AR + r, d); S.box(p[0], p[1], p[2], 0.004, 0.007, 0.007, m, { mirror: true }); } };
  /** 側裙：沿車身下緣的翼板與底部燈條 */
  const skirt = (z0, z1, o, m = M.CARBON, h = 0.032) => { const y = B.sill; grid(seq(z0, z1, n_(26, 5)).map((z) => { const x = side(y, z, 1), k = 0.05 * sm(z0 + 0.33, z0, z); return [[x - 0.04, y + 0.012, z], [x + 0.01, y + 0.006, z], [x + o, y - 0.016 + k, z], [x + o, y - 0.016 - h * 0.45 + k, z], [x - 0.04, y - h - 0.013, z]]; }), m); const zc = (z0 + z1) / 2, x = side(y, zc, 1); S.box(x - 0.045, y - h - 0.014, zc, 0.014, 0.005, (z1 - z0) / 2 - 0.1, M.GLOW, { mirror: true }); };
  /** 後視鏡：圓潤外殼、鏡面與支架 */
  const mirror = (c, r, foot, m = M.PAINT, e0 = 0.62) => { if (!hi) return S.box(c[0], c[1], c[2], r[0] * 0.95, r[1] * 0.85, r[2] * 0.85, m, { mirror: true }); blob(c, r, m, 18, 12, e0); const E = (a, k) => { const q = (v) => Math.sign(v) * Math.abs(v) ** 0.7; return [c[0] + r[0] * 0.84 * k * q(Math.cos(a)), c[1] + r[1] * 0.8 * k * q(Math.sin(a)), c[2] - r[2] * 0.985]; }; grid(seq(0, TAU, 20).map((a) => [E(a, 1), E(a, 0)]), M.GLASS); tube([foot, foot.map((v, i) => mix(v, c[i], 0.5) + (i === 1 ? 0.012 : 0)), [c[0] - r[0] * 0.5, c[1] - r[1] * 0.5, c[2] + 0.01]], 0.011, M.BLACK); };
  /** 門把：曲面上的淺槽加一根拉柄 */
  const handle = (t, z0, z1, m = M.PAINT) => { if (!hi) return; skin(t, t + 0.04, z0, z1, 2, 6, 0.0025, M.BLACK); tube(seq(0, 1, 6).map((u) => off(t + 0.018, mix(z0 + 0.01, z1 - 0.01, u), 0.004 + 0.014 * Math.sin(Math.PI * u) ** 0.4)), 0.0065, m, 6); };
  /** 機翼：翼型截面 */
  const foil = (hw, y, z, ch, m, o = {}) => { const F = hi ? [[1, 0.012], [0.81, 0.106], [0.375, 0.16], [-0.19, 0.138], [-0.69, 0.05], [-1, 0.075], [-1, 0.044], [-0.62, -0.038], [-0.12, -0.025], [0.5, -0.025], [0.87, -0.05], [1, 0.012]] : [[1, 0], [0, 0.14], [-1, 0.07], [0, -0.04], [1, 0]]; grid(seq(0, hw, n_(20, 3)).map((x) => { const k = x / hw, tw = (o.tw ?? 0.1) + 0.05 * sm(0.4, 0.95, k), c = Math.cos(tw), s = Math.sin(tw), yy = y - (o.drop ?? 0.03) * k * k; return F.map(([a, b]) => [x, yy + b * ch * c - a * ch * s, z + (o.sweep ?? 0) * k * k + b * ch * s + a * ch * c]); }), m); };
  /** 座艙：a 0..0.5 側窗（腰線到車頂邊）、0.5..1 車頂到中線 */
  const cabin = (o, key) => { const K = (v) => (Array.isArray(v) ? key(v) : () => v), cy = K(o.cy), wt = K(o.wt), wb = K(o.wb), cb = K(o.cb), dr = K(o.drop ?? 0.05), lean = K(o.lean ?? 0), bow = K(o.bow ?? 0.06), fil = o.fil ?? 0.07, bg = o.bulge ?? 0.012;
    const raw = (a, z) => { const b = cb(z), t = Math.max(b + 0.004, cy(z)), h = t - b, d = Math.min(dr(z), h * 0.45), e = t - d; if (a < 0.5) { const u = a * 2; return [mix(wb(z), wt(z), u) + bg * Math.sin(Math.PI * u) * Math.min(1, h * 3), mix(b, e, u)]; } const u = 2 * a - 1; return [wt(z) * (1 - u), e + d * (1 - (1 - u) ** 2.2)]; };
    const sec = (a, z) => { const f = Math.min(fil, a, 1 - a); if (f < 1e-4) return raw(a, z); let x = 0, y = 0; for (let i = -3; i <= 3; i++) { const q = raw(a + f * i / 3, z); x += q[0]; y += q[1]; } return [x / 7, y / 7]; };
    const C = (a, z, d = 0) => { let [x, y] = sec(a, z); if (d) { const p = sec(Math.max(0, a - 0.01), z), q = sec(Math.min(1, a + 0.01), z), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; x += (q[1] - p[1]) / l * d; y += (p[0] - q[0]) / l * d; } return [x, y, z + lean(z) * (y - cb(z)) - bow(z) * (x / 0.75) ** 2 * Math.sign(z) * sm(0, 0.55, Math.abs(z))]; }; // 弧度在車身中段（z = 0）歸零，側窗才不會折一下
    const as = (hi ? [...seq(0, 1, 26), ...(o.as || [])] : [0, 0.06, 0.25, 0.46, 0.54, 0.77, 1]).sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-4), zs = [...seq(o.z0, o.z1, n_(60, 9)), ...(o.zs || [])].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-4);
    grid(zs.map((z) => as.map((a) => C(a, z))), (i, j) => o.mat((as[j] + as[j + 1]) / 2, (zs[i] + zs[i + 1]) / 2));
    if (o.back) { const L = as.map((a) => C(a, o.z0)), y0 = cb(o.z0), y1 = cy(o.z0), yc = (y0 + y1) / 2; grid(o.back.map(([s, d]) => [[0, y0, L[0][2]], ...L].map((p) => [p[0] * s, mix(yc, p[1], s), p[2] - d])), (i) => o.backM[i]); }
    return C; };
  /** 擴散器：往上揚的底板加導流鰭 */
  const diffuser = (w, y1, fins, m = M.CARBON, fm = m, z0 = B.z0 + 0.42) => { const b = B.bot ?? 0.15; grid(seq(0, 1, n_(8, 2)).map((u) => seq(0, w, n_(8, 2)).map((x) => [x, b + (y1 - b) * u ** 1.5, mix(z0, rz(x) - 0.03, u)])), m); face(-1, 0, w, y1 - 0.02, y1 + 0.004, 0.03, m, 14); for (const x of fins) both((s) => { if (hi) ext(S, [[z0 - 0.06, b], [z0 - 0.18, b - 0.03], [B.z0 - 0.02, b - 0.035], [rz(x) - 0.06, b + 0.05], [rz(x) - 0.05, y1 - 0.01], [B.z0 + 0.1, y1 - 0.08]], 0.005, 0.002, fm, s * x); else S.box(s * x, (b + y1) / 2, B.z0 + 0.12, 0.01, (y1 - b) / 2, 0.15, fm); }); };
  /** 往外鼓的端面 */
  const dome = (e, y, d, m = M.PAINT) => cap(e, y, hi ? [[1, 0], [0.985, d * 0.25], [0.95, d * 0.5], [0.88, d * 0.74], [0.75, d * 0.9], [0.45, d], [0, d]] : [[1, 0], [0.88, d * 0.74], [0, d]], hi ? Array(6).fill(m) : [m, m]);
  /** 車身側面的板件接縫 */
  const seamLine = (z, t0, t1, m = M.BLACK, w = 0.003) => { if (!hi) return; const keep = S.pt; S.pt = 0; const L = seq(t0, t1, 14), f = fn(z); both((s) => { for (let i = 0; i < 14; i++) { const q = [[L[i], -1], [L[i], 1], [L[i + 1], 1], [L[i + 1], -1]].map(([t, k]) => mx(off(t, f(t) + k * w, 0.002), s)); S.quad(...(s < 0 ? q.reverse() : q), m); } }); S.pt = keep; };
  /** 牌照：跟著端面的斜度貼，外面一圈黑框 */
  const tag = (e, y, d, w = 0.2) => { plate(e, 0, w + 0.008, y - 0.058, y + 0.058, d + 0.004, 0.03, M.BLACK, 1, 0.003); plate(e, 0, w, y - 0.05, y + 0.05, d + 0.009, 0.02, M.PLATE, 1, 0.002); };
  return { ...T, ext: (p, hw, b, m, x) => ext(S, p, hw, b, m, x), skin, hull, cap, face, plate, loop, disc, pipe, lip, flare, bolts, skirt, mirror, handle, foil, cabin, diffuser, archPt, n_, Z, dome, seamLine, tag, core };
}

/** 高模輪子：三道溝槽的輪胎、內凹輪輻、中央鎖、打孔碟盤與卡鉗（卡鉗在著色器裡不跟著轉）。只做外側；左邊的輪子由 main.js 轉半圈。以半徑 0.37、半寬 0.15 建模再縮放 */
export function buildWheel(S, M, o = {}) {
  const n = 60, first = S.p.length, ringX = (x, r) => seq(0, TAU, n).map((a) => [x, Math.sin(a) * r, Math.cos(a) * r]), st = o.style || 'y';
  const rev = (pf, m) => { for (let k = 0; k < pf.length - 1; k++) { const A = ringX(...pf[k]), B = ringX(...pf[k + 1]), mm = typeof m === 'function' ? m(k) : m; for (let i = 0; i < n; i++) S.quad(A[i], B[i], B[i + 1], A[i + 1], mm); } };
  const half = [[0.138, 0.276], [0.149, 0.292], [0.1515, 0.325], [0.146, 0.348], [0.134, 0.3625], [0.12, 0.368], [0.098, 0.3695], [0.095, 0.36], [0.079, 0.36], [0.076, 0.37], [0.012, 0.37], [0.009, 0.3605]];
  rev([...half, ...half.slice().reverse().map(([x, r]) => [-x, r])], (k) => (k < 3 || k > 19 ? M.RUBBER : M.TREAD));
  if (st === 'mud') for (let i = 0; i < 30; i++) for (const s of [1, -1]) { const a = (i + (s > 0 ? 0 : 0.5)) / 30 * TAU, c = Math.cos(a), q = Math.sin(a), v = (x, r, w) => [x * s, q * r + c * w, c * r - q * w], w = 0.021; const A = [v(0.045, 0.367, -w), v(0.13, 0.36, -w), v(0.156, 0.33, -w), v(0.045, 0.367, w), v(0.13, 0.36, w), v(0.156, 0.33, w)], U = [v(0.05, 0.386, -w * 0.85), v(0.136, 0.378, -w * 0.85), v(0.165, 0.334, -w * 0.85), v(0.05, 0.386, w * 0.85), v(0.136, 0.378, w * 0.85), v(0.165, 0.334, w * 0.85)]; for (const [e, f] of [[0, 1], [1, 2]]) { S.quad(U[e], U[f], U[f + 3], U[e + 3], M.RUBBER); S.quad(A[e], A[f], U[f], U[e], M.RUBBER); S.quad(A[e + 3], A[f + 3], U[f + 3], U[e + 3], M.RUBBER); } S.quad(A[0], U[0], U[3], A[3], M.RUBBER); } // 越野胎的胎塊
  rev([[-0.138, 0.277], [-0.13, 0.25], [-0.05, 0.2], [-0.05, 0]], M.SPOKE);
  const LIP = st === 'five' || st === 'eight' ? M.RIM : M.SPOKE; rev([[0.138, 0.277], [0.144, 0.273], [0.142, 0.265], [0.128, 0.262], [0.11, 0.252], [0, 0.246]], (k) => (k < 3 ? M.RIM : k < 5 ? LIP : M.SPOKE));
  rev([[0.028, 0.075], [0.028, 0.212], [0.012, 0.212]], M.DISC); rev([[0.034, 0], [0.05, 0.03], [0.05, 0.07], [0.028, 0.078]], M.SPOKE);
  // 輪輻：截面是帶倒角的梯形，中段往內凹。dish 決定凹多深
  const dish = o.dish ?? 0.052, X = (r) => 0.128 - dish * Math.sin(Math.PI * cl((r - 0.03) / 0.235)) ** 1.2, spoke = (a0, a1, r0, r1, w0, w1, face = M.RIM, body = M.SPOKE, K = 7) => { const sec = seq(0, 1, K).map((u) => { const r = mix(r0, r1, u), a = mix(a0, a1, u), w = mix(w0, w1, u), x = X(r), c = Math.cos(a), q = Math.sin(a), pt = (k, d) => [x - d, q * r + c * k * w, c * r - q * k * w]; return [pt(-1, 0.036), pt(-1, 0.007), pt(-0.55, 0), pt(0.55, 0), pt(1, 0.007), pt(1, 0.036)]; }); for (let i = 0; i < K; i++) for (let j = 0; j < 5; j++) S.quad(sec[i][j], sec[i + 1][j], sec[i + 1][j + 1], sec[i][j + 1], j === 2 ? face : body); };
  const N = (k, f) => { for (let i = 0; i < k; i++) f(i / k * TAU); };
  if (st === 'five') N(5, (a) => { spoke(a, a, 0.03, 0.264, 0.03, 0.043, M.SPOKE, M.SPOKE); for (const e of [-1, 1]) spoke(a + e * 0.05, a + e * 0.12, 0.09, 0.262, 0.0035, 0.004, M.RIM, M.RIM, 5); });
  else if (st === 'turbine') N(22, (a) => spoke(a, a + 0.42, 0.05, 0.264, 0.005, 0.0115, M.RIM, M.RIM, 8));
  else if (st === 'mud') { N(8, (a) => spoke(a, a, 0.03, 0.262, 0.024, 0.02, M.SPOKE, M.SPOKE, 5)); rev([[0.128, 0.262], [0.15, 0.264], [0.153, 0.274], [0.15, 0.286], [0.138, 0.288]], M.RIM); N(20, (a) => { const c = Math.cos(a) * 0.275, q = Math.sin(a) * 0.275; S.box(0.155, q, c, 0.004, 0.006, 0.006, M.BLACK); }); }
  else if (st === 'eight') N(8, (a) => spoke(a, a, 0.03, 0.264, 0.013, 0.019, M.SPOKE, M.SPOKE, 7));
  else if (st === 'aero') { rev([[0.112, 0.262], [0.124, 0.2], [0.13, 0.12], [0.131, 0.11], [0.12, 0.105]], M.CARBON); N(10, (a) => { spoke(a, a + 0.12, 0.03, 0.125, 0.009, 0.012); const c = Math.cos(a), q = Math.sin(a), v = (x, r, w) => [x, q * r + c * w, c * r - q * w]; S.quad(v(0.1265, 0.2, -0.004), v(0.1325, 0.13, -0.004), v(0.1325, 0.13, 0.012), v(0.1265, 0.2, 0.012), M.BLACK); }); rev([[0.134, 0.24], [0.134, 0.247]], M.GLOW); }
  else if (st === 'blade') { N(5, (a) => { for (const e of [-1, 1]) spoke(a + e * 0.05, a + e * 0.17, 0.05, 0.264, 0.007, 0.013, M.RIM, M.SPOKE, 6); for (let k = 0; k < 6; k++) { const r = 0.15 + k * 0.019, w = 0.36; const c0 = a + 0.628 - w * (0.45 + k * 0.09), c1 = a + 0.628 + w * (0.45 + k * 0.09); const v = (x, q, t) => [x, Math.sin(t) * q, Math.cos(t) * q]; for (let j = 0; j < 5; j++) { const t0 = mix(c0, c1, j / 5), t1 = mix(c0, c1, (j + 1) / 5); S.quad(v(0.112, r, t0), v(0.112, r + 0.012, t0), v(0.112, r + 0.012, t1), v(0.112, r, t1), k % 2 ? M.SPOKE : M.RIM); } } }); }
  else N(7, (a) => { spoke(a, a, 0.03, 0.13, 0.017, 0.014); for (const e of [-1, 1]) spoke(a + e * 0.03, a + e * 0.2, 0.12, 0.264, 0.009, 0.0085); });
  if (st === 'five' || st === 'eight' || st === 'mud') { rev([[0.1, 0.05], [0.132, 0.046], [0.138, 0.03], [0.139, 0]], st === 'mud' ? M.BLACK : M.RIM); N(5, (a) => S.cylX(0.127, Math.sin(a) * 0.062, Math.cos(a) * 0.062, 0.0085, 0.01, 6, M.RIM)); } // 中心蓋與五顆螺帽
  else { rev([[0.1, 0.046], [0.131, 0.043], [0.134, 0.036], [0.128, 0.03]], M.SPOKE); const m6 = (r, x) => seq(0, TAU, 6).map((a) => [x, Math.sin(a) * r, Math.cos(a) * r]), A = m6(0.026, 0.12), B = m6(0.024, 0.142); for (let i = 0; i < 6; i++) { S.quad(A[i], B[i], B[i + 1], A[i + 1], M.CALIPER2); S.tri([0.142, 0, 0], B[i], B[i + 1], M.CALIPER2); } }
  const cp = seq(-0.6, 0.6, 10).map((a) => { const t = a + 1.57, e = 1 - 0.22 * Math.abs(a / 0.6) ** 4, q = (r, x) => [x, Math.sin(t) * r, Math.cos(t) * r]; return [q(0.222, 0.012), q(0.226, 0.046 * e), q(0.218, 0.06 * e), q(0.16, 0.06 * e), q(0.15, 0.05 * e), q(0.15, 0.03)]; }); for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) S.quad(cp[i][j], cp[i + 1][j], cp[i + 1][j + 1], cp[i][j + 1], M.CALIPER); for (const e of [cp[0], cp[10]]) for (let j = 1; j < 5; j++) S.tri(e[0], e[j], e[j + 1], M.CALIPER); // 卡鉗：抱住碟盤的弧形塊
  if (st === 'blade') for (let i = first; i < S.p.length; i += 3) { const y = S.p[i + 1], z = S.p[i + 2], r = Math.hypot(y, z); if (r < 1e-4) continue; const q = r < 0.276 ? r * 1.13 : r < 0.36 ? mix(0.312, 0.36, (r - 0.276) / 0.084) : r; S.p[i + 1] *= q / r; S.p[i + 2] *= q / r; } // 輪圈放大、胎壁變薄
  const kr = (o.r ?? 0.37) / 0.37, kw = (o.tw ?? 0.15) / 0.15; for (let i = first; i < S.p.length; i += 3) { S.p[i] *= kw; S.p[i + 1] *= kr; S.p[i + 2] *= kr; }
}
