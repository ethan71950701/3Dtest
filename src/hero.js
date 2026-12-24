// 主角車「VANTA R」：整台車由一個連續曲面 P(t, z) 定義，燈、開口與碳纖維件都在曲面上取點，所以會貼合車身。
// 同一套函式以不同取樣密度輸出高模（光柵化）與低模（光追）。零件編號與 carmesh.js 相同。
import { ext } from './guns.js';

const mix = (a, b, t) => a + (b - a) * t, cl = (v) => Math.min(1, Math.max(0, v)), sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const R0 = 0.37, AR = R0 + 0.058, WF = 1.42, WR = -1.38, Z0 = -2.32, Z1 = 2.38, SILL = 0.19;
const seq = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

export const heroBuilder = ({ key, inner, M }) => {
  const W = key([[Z0, 0.87], [-2.0, 0.965], [WR, 1.03], [-0.75, 0.985], [-0.2, 0.945], [0.45, 0.94], [WF, 1.0], [1.95, 0.955], [Z1, 0.8]]);
  const H = key([[Z0, 0.87], [-1.7, 0.92], [-0.8, 0.9], [0.4, 0.84], [1.05, 0.765], [1.6, 0.68], [2.05, 0.575], [Z1, 0.455]]);
  const SH = key([[Z0, 0.865], [-1.85, 0.945], [WR, 0.985], [-0.75, 0.875], [-0.2, 0.79], [0.45, 0.785], [1.0, 0.865], [WF, 0.905], [1.8, 0.8], [2.1, 0.635], [Z1, 0.46]]);
  const sweep = (x, z) => (z > 0 ? -0.3 * Math.pow(Math.abs(x) / 0.8, 2.3) * sm(1.88, Z1, z) : 0.15 * Math.pow(Math.abs(x) / 0.87, 2.6) * sm(-1.9, Z0, z));
  const arch = (z) => { let y = SILL; for (const c of [WF, WR]) if (Math.abs(z - c) < AR) y = Math.max(y, R0 + Math.sqrt(AR * AR - (z - c) ** 2)); return y; };
  // 上半：車頂中線 → 谷 → 輪拱頂 → 腰線（t 0..1）；下半：腰線 → 側裙（t 1..2）
  const TX = [0, 0.3, 0.56, 0.72, 0.86, 0.965, 1], belt = (z) => SH(z) - 0.075;
  const side = (y, z, raw) => { const q = cl((belt(z) - y) / (belt(z) - SILL)), w = W(z), body = sm(-1.0, -0.5, z) * sm(1.02, 0.7, z); let x = w - (0.018 + 0.05 * body) * Math.sin(Math.PI * Math.min(1, q * 1.12)) - 0.045 * q ** 3; x += 0.012 * body * Math.exp(-(((q - 0.3) / 0.07) ** 2)); // 車門上的特徵線
    if (!raw && z > -0.66) x -= 0.15 * sm(0.12, -0.62, z) * sm(0.16, 0.3, q) * sm(0.93, 0.76, q); return x; }; // 車門後方往內收的進氣道
  const vent = (t, z) => 0.045 * sm(0.17, 0.2, t) * sm(0.47, 0.44, t) * sm(0.98, 1.3, z) * sm(1.375, 1.36, z);
  const P = (t, z) => { const w = W(z);
    if (t <= 1) { const h = H(z), s = SH(z), v = [h, h - 0.003, h - 0.022, mix(h - 0.022, s, 0.6), s, s - 0.026, belt(z)], u = t * 6, i = Math.min(5, Math.floor(u)), f = u - i, a = Math.max(0, i - 1), d = Math.min(6, i + 2), cr = (p) => { const m1 = i ? (p[i + 1] - p[a]) / 2 : p[1] - p[0], m2 = i < 5 ? (p[d] - p[i]) / 2 : p[6] - p[5]; return (2 * f ** 3 - 3 * f * f + 1) * p[i] + (f ** 3 - 2 * f * f + f) * (i ? m1 : 0) + (3 * f * f - 2 * f ** 3) * p[i + 1] + (f ** 3 - f * f) * (i === 5 ? m2 * 1.6 : m2); };
      const x = Math.max(0, i ? cr(TX) : TX[1] * f) * w, dome = 0.016 * sm(0.016, -0.004, x - (0.3 + 0.1 * (Z1 - z))) * sm(0.7, 0.95, z) * sm(2.3, 1.9, z); return [x, cr(v) + dome - vent(t, z), z + sweep(x, z)]; }
    const yb = Math.min(arch(z), belt(z) - 0.012), y = mix(belt(z), yb, t - 1), x = side(y, z); return [x, y, z + sweep(x, z)]; };
  const N = (t, z) => { const e = 0.004, a = P(Math.max(0, t - e), z), b = P(Math.min(2, t + e), z), c = P(t, z - e), d = P(t, z + e), u = b.map((v, i) => v - a[i]), v = d.map((q, i) => q - c[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; const s = n[0] * (t > 1 ? 1 : 0.001) + n[1] * (t > 1 ? 0.001 : 1) < 0 ? -1 : 1; return n.map((q) => q / l * s); };
  const off = (t, z, d) => { const p = P(t, z), n = N(t, z); return p.map((v, i) => v + n[i] * d); };

  return (S, hi) => {
    // ---- 小工具：兩側對稱的網格片、管子、薄板 ----
    const both = (f) => { for (const s of [1, -1]) f(s); }, mx = (p, s) => [p[0] * s, p[1], p[2]];
    const grid = (g, m, o = {}) => both((s) => { if (o.one && s < 0) return; for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < g[0].length - 1; j++) { const q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]].map((p) => mx(p, s)); if (s < 0) q.reverse(); S.side(o.one ? q[0][0] + 1e-6 : s); const mm = typeof m === 'function' ? m(i, j) : m; if (mm >= 0) S.quad(...q, mm); } });
    const skin = (t0, t1, z0, z1, nt, nz, d, m) => grid(seq(z0, z1, nz).map((z, i) => seq(0, 1, nt).map((u) => { const a = typeof t0 === 'function' ? t0(i / nz) : t0, b = typeof t1 === 'function' ? t1(i / nz) : t1; return off(mix(a, b, u), z, d); })), m);
    const tube = (pts, r, m, n = hi ? 7 : 4, one) => { const rings = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1, T = d.map((v) => v / l), up = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], A = [T[1] * up[2] - T[2] * up[1], T[2] * up[0] - T[0] * up[2], T[0] * up[1] - T[1] * up[0]], q = Math.hypot(...A), A1 = A.map((v) => v / q), B = [T[1] * A1[2] - T[2] * A1[1], T[2] * A1[0] - T[0] * A1[2], T[0] * A1[1] - T[1] * A1[0]]; return seq(0, 6.28319, n).map((t) => p.map((v, k) => v + (A1[k] * Math.cos(t) + B[k] * Math.sin(t)) * r)); }); grid(rings, m, { one }); };
    const blob = (c, r, m, nu = hi ? 18 : 5, nv = hi ? 12 : 4) => grid(seq(0, Math.PI, nv).map((a) => seq(0, 6.28319, nu).map((b) => { const e = (v) => Math.sign(v) * Math.abs(v) ** 0.8; return [c[0] + r[0] * e(Math.sin(a) * Math.cos(b)), c[1] + r[1] * e(Math.cos(a)), c[2] + r[2] * e(Math.sin(a) * Math.sin(b))]; })), m);

    // ---- 車身 ----
    const cuts = [1.98, 0.66, 0.86, -0.3, -1.93], zs = [...seq(Z0, Z1, hi ? 92 : 16), ...cuts, -0.62, -0.662]; for (const c of [WF, WR]) for (const a of seq(0, Math.PI, hi ? 34 : 6)) zs.push(c + Math.cos(a) * AR * 0.99995); if (hi) zs.push(0.98, 1.3, 1.36, 1.375); const G = 0.0032; if (hi) for (const c of cuts) zs.push(c - G, c + G);
    zs.sort((a, b) => a - b); const Zs = zs.filter((z, i) => !i || z - zs[i - 1] > 1e-5);
    const ts = hi ? [...seq(0, 0.17, 3), 0.2, 0.26, 0.32, 0.38, 0.44, 0.47, 0.5, 0.503, 0.507, ...seq(0.54, 1, 12), ...seq(1, 2, 18).slice(1)] : [0, 0.3, 0.505, 0.68, 0.84, 1, 1.4, 2];
    const seam = (t, z) => hi && (Math.abs(z - (t < 0.505 ? 0.66 : 0.86)) < G * 0.9 && (t < 0.505 || t > 0.55) || Math.abs(z - 1.98) < G * 0.9 || t > 0.62 && Math.abs(z + 0.3) < G * 0.9 || Math.abs(z + 1.93) < G * 0.9 || z > 0.66 && z < 1.98 && t > 0.503 && t < 0.507);
    const part = (t, z, s) => (z > 1.98 ? 1 : z < -1.93 ? 2 : t < 0.505 && z > 0.66 ? 3 : t > 0.55 && z > -0.3 && z < 0.86 ? (s > 0 ? 5 : 6) : 0);
    const bm = (t, z) => seam(t, z) ? M.BLACK : t < 0.505 && z < -1.45 ? M.CARBON : hi && t > 0.19 && t < 0.45 && z > 1.0 && z < 1.375 ? M.BLACK : t > 1.12 && t < 1.95 && z < -0.62 && z > -0.662 ? M.MESH : M.PAINT;
    { const V = Zs.map((z) => ts.map((t) => P(t, z))); for (let i = 0; i < Zs.length - 1; i++) for (let j = 0; j < ts.length - 1; j++) { const z = (Zs[i] + Zs[i + 1]) / 2, t = (ts[j] + ts[j + 1]) / 2, m = bm(t, z); both((s) => { S.cur = part(t, z, s); const q = [V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]].map((p) => mx(p, s)); if (s < 0) q.reverse(); S.quad(...q, m); }); } }
    S.pt = 0; // 底盤與輪拱內襯
    grid(Zs.map((z) => { const p = P(2, z), y = arch(z); return [p, [0.56, y, z], [0.55, 0.15, z], [0, 0.15, z]]; }), M.RUBBER);

    // ---- 車頭 ----
    S.pt = 1; const loop = (z, n) => { const k = hi ? 26 : 6; return [...seq(0, 2, k).map((t) => P(t, z)), ...seq(1, 0, n).slice(1).map((u) => { const e = P(2, z); return [e[0] * u, SILL, z + sweep(e[0] * u, z)]; })]; };
    const cap = (z, yc, steps, m) => { const L = loop(z, hi ? 10 : 3); grid(steps.map(([s, d]) => L.map((p) => { const x = p[0] * s, y = mix(yc, p[1], s); return [x, y, z + sweep(x, z) + d]; })), (i) => m[i]); };
    cap(Z1, 0.31, hi ? [[1, 0], [0.99, 0.014], [0.965, 0.02], [0.93, 0.012], [0.915, -0.035], [0, -0.05]] : [[1, 0], [0.96, 0.015], [0, -0.03]], hi ? [M.PAINT, M.PAINT, M.PAINT, M.BLACK, M.BLACK] : [M.PAINT, M.BLACK]);
    const fz = (x) => Z1 - 0.3 * Math.pow(Math.abs(x) / 0.8, 2.3), face = (x0, x1, y0, y1, d, m, nx = hi ? 10 : 2) => grid(seq(0, 1, 3).map((v) => seq(0, 1, nx).map((u) => { const x = mix(x0, x1, u), a = typeof y0 === 'function' ? y0(x) : y0, b = typeof y1 === 'function' ? y1(x) : y1; return [x, mix(a, b, v), fz(x) + d]; })), m);
    face(0, 0.4, 0.2, (x) => 0.35 - 0.05 * sm(0.28, 0.4, x), -0.03, M.MESH); face(0.47, 0.7, 0.2, (x) => 0.345 - 0.02 * (x - 0.47), -0.028, M.MESH);
    if (hi) { // 隔柵、內側刀片與燈下導流片
      for (const [a, b, c, d] of [[0.43, 0.2, 0.445, 0.365]]) tube([[a, b, fz(a) + 0.0], [mix(a, c, 0.5), mix(b, d, 0.5), fz(a) + 0.022], [c, d, fz(c) + 0.004]], 0.013, M.PAINT);
      face(0, 0.4, 0.262, 0.27, -0.008, M.CARBON); face(0.47, 0.7, 0.255, 0.262, -0.006, M.CARBON); face(0.47, 0.7, 0.3, 0.307, -0.006, M.CARBON);
    }
    // 前擾流：沿車頭弧線的碳纖維薄板，兩端上翹
    { const g = (y, d) => seq(0, 0.9, hi ? 22 : 5).map((x) => [x, y + 0.05 * sm(0.72, 0.9, x), Math.max(1.93, fz(x) + d)]); const a = g(0.145, 0.075), b = g(0.133, 0.075), c = seq(0, 0.9, a.length - 1).map((x) => [x, 0.15 + 0.05 * sm(0.72, 0.9, x), 1.9]), e = c.map((p) => [p[0], p[1] - 0.014, p[2]]); grid([c, a, b, e], M.CARBON); if (hi) for (const x of [0.3, 0.62]) tube([[x, 0.145, fz(x) + 0.05], [x, 0.21, fz(x) - 0.01]], 0.006, M.RIM); }
    // 頭燈：黑色燈腔、三顆透鏡，加一條沿引擎蓋前緣的細日行燈
    skin(0.6, 0.94, 2.12, 2.3, hi ? 10 : 2, hi ? 6 : 1, 0.003, M.BLACK); skin(0.0, 0.97, 2.332, 2.346, hi ? 34 : 4, 1, 0.005, M.HEAD); skin(0.925, 0.955, 2.08, 2.335, hi ? 2 : 1, hi ? 10 : 2, 0.006, M.HEAD);
    for (let i = 0; i < 3; i++) { const t = 0.645 + i * 0.09, d = 0.008; skin(t, t + 0.055, 2.2, 2.262, hi ? 4 : 1, hi ? 3 : 1, d, M.HEAD); if (hi) skin(t - 0.012, t + 0.067, 2.186, 2.19, 4, 1, 0.012, M.RIM); }
    if (hi) for (const [y, d] of [[0.33, 0.13], [0.42, 0.1]]) { const g = seq(0, 1, 8).map((u) => { const z = mix(2.1, 1.92, u), x = side(y, z, 1) - 0.01; return [[x, y + 0.075 * u, z + sweep(x, z)], [x + d * Math.sin(u * 1.9 + 0.35), y + 0.012 + 0.09 * u, z + sweep(x, z) - 0.03]]; }); grid(g, M.CARBON); grid(g.map((r) => r.map((p) => [p[0], p[1] - 0.007, p[2]])), M.CARBON); }

    // ---- 車尾 ----
    S.pt = 2; cap(Z0, 0.52, hi ? [[1, 0], [0.985, -0.016], [0.955, -0.02], [0.935, -0.008], [0.925, 0.075], [0, 0.075]] : [[1, 0], [0.95, -0.015], [0, 0.03]], hi ? [M.PAINT, M.PAINT, M.PAINT, M.BLACK, M.BLACK] : [M.PAINT, M.BLACK]);
    const rz = (x) => Z0 + 0.15 * Math.pow(Math.abs(x) / 0.87, 2.6), rear = (x0, x1, y0, y1, d, m, nx = hi ? 14 : 3, ny = 1) => grid(seq(0, 1, ny).map((v) => seq(0, 1, nx).map((u) => { const x = mix(x0, x1, u); return [x, mix(y0, y1, v), rz(x) + d]; })), m);
    rear(0, 0.77, 0.755, 0.77, -0.006, M.TAIL, hi ? 24 : 4); rear(0, 0.77, 0.75, 0.75, 0, M.BLACK); // 貫穿式尾燈＋兩側直立光片
    if (hi) { for (let i = 0; i < 11; i++) { const x = 0.42 + i * 0.033; S.box(x, 0.685 - 0.012 * i * 0.3, rz(x) + 0.028, 0.0055, 0.05 - i * 0.0012, 0.03, M.TAIL, { mirror: true }); S.box(x + 0.0165, 0.685 - 0.004 * i, rz(x) + 0.04, 0.0055, 0.056, 0.03, M.BLACK, { mirror: true }); } rear(0, 0.38, 0.62, 0.735, 0.055, M.MESH); rear(0.4, 0.74, 0.32, 0.6, 0.055, M.MESH); }
    else S.box(0.6, 0.68, -2.3, 0.18, 0.045, 0.02, M.TAIL, { mirror: true });
    skin(1.0, 1.045, -2.31, -2.12, 1, hi ? 8 : 1, 0.004, M.TAIL);
    S.box(0, 0.5, -2.3, 0.4, 0.1, 0.03, M.BLACK); S.box(0, 0.5, -2.335, 0.15, 0.05, 0.008, M.PLATE);
    both((s) => { if (!hi) return S.cylZ(s * 0.27, 0.5, -2.37, 0.065, 0.06, 6, M.RIM, M.JET); S.side(s); const C = [s * 0.27, 0.5], n = 28, ring = (r, z) => seq(0, 6.28319, n).map((a) => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, z]); const pr = [[0.074, -2.29], [0.074, -2.4], [0.07, -2.408], [0.063, -2.404], [0.058, -2.36], [0.055, -2.33]].map(([r, z]) => ring(r, z)); const keep = S.pt; grid(pr, (i) => (i > 3 ? M.BLACK : M.RIM), { one: 1 }); grid([ring(0.055, -2.345), ring(0.0, -2.345)], M.JET, { one: 1 }); S.pt = keep; });
    // 擴散器：由下往上揚的碳纖維面，配六片帶弧度的導流鰭
    grid(seq(0, 1, hi ? 8 : 2).map((u) => seq(0, 0.76, hi ? 8 : 2).map((x) => [x, 0.15 + 0.2 * u ** 1.5, mix(-1.92, rz(x) - 0.03, u)])), M.CARBON); rear(0, 0.76, 0.33, 0.352, -0.03, M.CARBON);
    if (hi) for (const x of [0.12, 0.34, 0.58]) both((s) => ext(S, [[-1.98, 0.15], [-2.1, 0.12], [-2.34, 0.115], [rz(x) - 0.06, 0.2], [rz(x) - 0.05, 0.34], [-2.2, 0.27]], 0.005, 0.002, M.CARBON, s * x)); else S.box(0.34, 0.2, -2.2, 0.01, 0.08, 0.15, M.CARBON, { mirror: true });
    // 車尾上緣的小鴨尾
    if (hi) grid(seq(0, 0.98, 26).map((t) => { const a = off(t, -2.2, 0.001), b = off(t, -2.31, 0.022), c = off(t, -2.325, 0.004); return [a, b, c]; }), M.CARBON);

    // ---- 座艙泡罩 ----
    S.pt = 0; const cy = key([[-1.8, 0.925], [-1.15, 1.075], [-0.5, 1.168], [-0.05, 1.18], [0.4, 1.085], [0.8, 0.915], [1.08, 0.76]]), cw = key([[-1.8, 0.5], [-1.1, 0.68], [-0.5, 0.785], [0.2, 0.79], [0.7, 0.735], [1.08, 0.6]]), cb = key([[-1.8, 0.905], [-0.8, 0.875], [-0.2, 0.79], [0.5, 0.775], [1.08, 0.735]]);
    const C = (a, z, d = 0) => { const th = a * Math.PI / 2, x = cw(z) * Math.cos(th) ** 0.74, h = Math.max(0.004, cy(z) - cb(z)), y = cb(z) + h * Math.sin(th) ** 0.86; return [x + d * Math.cos(th), y + d * Math.sin(th), z - 0.1 * (x / 0.75) ** 2 * sm(0.5, 1.08, z)]; };
    const as = hi ? [0, 0.05, 0.1, 0.17, 0.24, 0.31, 0.36, 0.42, 0.48, 0.54, 0.6, 0.68, 0.76, 0.84, 0.92, 1] : [0, 0.17, 0.36, 0.6, 0.8, 1], cz = [...seq(-1.8, 1.08, hi ? 56 : 10), ...(hi ? [0.16, 0.12, -0.5, -0.54, -0.58, -0.62] : [0.14, -0.6])].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 1e-4);
    const cm = (a, z) => a < 0.05 ? M.BLACK : z > 0.14 ? (a > 0.36 && a < 0.42 && z < 0.95 || z > 1.03 ? M.BLACK : M.GLASS) : z > -0.6 ? (a > 0.6 ? (z > 0.12 ? M.BLACK : M.CARBON) : a > 0.54 || z < -0.54 ? M.BLACK : a > 0.36 && a < 0.42 && z > 0.05 ? M.BLACK : M.GLASS) : a > 0.6 ? M.BLACK : M.PAINT;
    grid(cz.map((z) => as.map((a) => C(a, z))), (i, j) => cm((as[j] + as[j + 1]) / 2, (cz[i] + cz[i + 1]) / 2));
    if (hi) { // 引擎蓋百葉、進氣罩、鯊魚鰭、雨刷
      for (let i = 0; i < 6; i++) { const z = -0.66 - i * 0.165, L = (dz, d) => seq(0.62, 1, 10).map((a) => C(a, z + dz, d)); grid([L(0, 0.006), L(-0.06, 0.018), L(-0.125, 0.036), L(-0.13, 0.028), L(-0.06, 0.008)], M.CARBON); }
      grid(seq(0, 1, 12).map((u) => { const z = mix(-0.16, -0.78, u), w = 0.15 - 0.05 * u, h = 0.075 * sm(0, 0.16, u) * (1 - 0.65 * u); return seq(0, 1, 10).map((v) => [w * Math.cos(v * Math.PI / 2) ** 0.6, C(1, z)[1] - 0.004 + h * Math.sin(v * Math.PI / 2) ** 0.7, z]); }), M.CARBON);
      ext(S, [[-0.98, 1.1], [-1.42, 1.0], [-1.46, 1.075], [-1.4, 1.145], [-1.2, 1.125]], 0.005, 0.002, M.CARBON, 0);
      for (const x of [0.1]) tube(seq(0, 1, 8).map((u) => { const z = mix(0.99, 0.72, u), a = mix(0.88, 0.62, u); return C(a, z, 0.009); }), 0.0045, M.SPOKE);
    }
    inner(S, 1.98, -1.93, [0.72, 1.92, 0.6], [-0.28, 0.84], 0.9);

    // ---- 輪拱飾邊、側裙、門把 ----
    S.pt = 0; if (hi) for (const c of [WF, WR]) for (const [r, d, m] of [[AR + 0.006, 0.004, M.CARBON]]) { const pt = (a, rr, dd) => { const z = c + Math.cos(a) * rr, y = Math.max(SILL, R0 + Math.sin(a) * rr), b = belt(z), x = y > b ? P(1, z)[0] : side(y, z, c < 0 && z > -0.66 ? 0 : 1); return [x + dd, y, z + sweep(x, z)]; }; grid(seq(-0.42, Math.PI + 0.42, 44).map((a) => [pt(a, r - 0.006, -0.05), pt(a, r - 0.006, d), pt(a, r + 0.004, d + 0.011), pt(a, r + 0.018, d + 0.011), pt(a, r + 0.026, -0.002)]), m); }
    S.pt = [9, 10]; { const g = seq(-0.88, 0.95, hi ? 26 : 5).map((z) => { const x = side(SILL, z, 1), o = 0.035 + 0.05 * sm(0.6, -0.8, z), k = 0.07 * sm(-0.55, -0.88, z); return [[x - 0.04, SILL + 0.012, z], [x + 0.01, SILL + 0.006, z], [x + o, SILL - 0.018 + k, z], [x + o, SILL - 0.032 + k, z], [x - 0.04, SILL - 0.045, z]]; }); grid(g, M.CARBON); } S.box(0.9, 0.142, 0.03, 0.014, 0.005, 0.8, M.GLOW, { mirror: true });
    S.pt = [5, 6]; if (hi) { skin(1.05, 1.085, -0.2, -0.03, 2, 6, 0.0025, M.BLACK); }
    S.pt = [7, 8]; if (hi) { blob([1.02, 0.955, 0.5], [0.085, 0.042, 0.075], M.PAINT); grid([seq(0, 6.28319, 18).map((a) => [1.02 + 0.07 * Math.cos(a), 0.955 + 0.031 * Math.sin(a), 0.4265]), seq(0, 6.28319, 18).map(() => [1.02, 0.955, 0.4265])], M.GLASS); tube([[0.8, 0.8, 0.55], [0.87, 0.875, 0.535], [0.95, 0.93, 0.515]], 0.011, M.CARBON); } else S.box(1.02, 0.955, 0.5, 0.08, 0.036, 0.065, M.PAINT, { mirror: true });

    // ---- 尾翼：真正的翼型截面，鵝頸支架 ----
    S.pt = 4; const foil = hi ? [[0.16, 0.002], [0.13, 0.017], [0.06, 0.026], [-0.03, 0.022], [-0.11, 0.008], [-0.16, 0.012], [-0.16, 0.007], [-0.1, -0.006], [-0.02, -0.004], [0.08, -0.004], [0.14, -0.008], [0.16, 0.002]] : [[0.16, 0], [0, 0.022], [-0.16, 0.012], [0, -0.006], [0.16, 0]];
    grid(seq(0, 0.94, hi ? 20 : 3).map((x) => { const tw = 0.1 + 0.05 * sm(0.4, 0.9, x), yy = 1.155 - 0.03 * (x / 0.94) ** 2, c = Math.cos(tw), s = Math.sin(tw); return foil.map(([z, y]) => [x, yy + y * c - z * s, -2.12 + y * s + z * c]); }), M.CARBON);
    both((s) => { if (hi) { ext(S, [[-1.9, 1.17], [-2.3, 1.2], [-2.33, 1.0], [-2.24, 0.97], [-1.96, 1.05]], 0.006, 0.002, M.PAINT, s * 0.945); ext(S, [[-1.86, 0.9], [-1.99, 0.9], [-1.99, 1.04], [-2.03, 1.13], [-2.12, 1.165], [-2.12, 1.195], [-2.0, 1.185], [-1.9, 1.09]], 0.007, 0.002, M.CARBON, s * 0.46); } else { S.box(s * 0.945, 1.09, -2.12, 0.008, 0.1, 0.2, M.PAINT); S.box(s * 0.46, 1.03, -1.97, 0.01, 0.13, 0.06, M.CARBON); } });
    if (hi) { S.pt = 0; for (let i = 0; i < 5; i++) skin(0.755, 0.875, 1.27 + i * 0.065, 1.292 + i * 0.065, 6, 1, 0.003, M.BLACK); // 前輪拱上的洩壓縫
      S.pt = 3; for (let i = 0; i < 4; i++) { const z = 1.07 + i * 0.075; grid(seq(0.2, 0.44, 6).map((t) => { const p = P(t, z), q = P(t, z + 0.05), l = 0.045 * sm(0.98, 1.3, z); return [[p[0], p[1] + l * 0.95, z], [q[0], q[1] + l * 0.4, z + 0.05]]; }), M.CARBON); }
      S.pt = 1; skin(1.12, 1.2, 1.9, 1.99, 2, 4, 0.004, M.AMBER); S.pt = 2; skin(1.25, 1.33, -2.03, -1.94, 2, 3, 0.004, M.TAIL); }
  };
};

/** 主角車的高模輪子：三道溝槽的輪胎、內凹 Y 字輪輻、中央鎖、打孔碟盤與卡鉗（卡鉗在著色器裡不跟著轉） */
export function heroWheel(S, M) {
  const n = 60, ringX = (x, r) => seq(0, 6.28319, n).map((a) => [x, Math.sin(a) * r, Math.cos(a) * r]);
  const rev = (pf, m) => { for (let k = 0; k < pf.length - 1; k++) { const A = ringX(...pf[k]), B = ringX(...pf[k + 1]), mm = typeof m === 'function' ? m(k) : m; for (let i = 0; i < n; i++) S.quad(A[i], B[i], B[i + 1], A[i + 1], mm); } };
  const half = [[0.138, 0.276], [0.149, 0.292], [0.1515, 0.325], [0.146, 0.348], [0.134, 0.3625], [0.12, 0.368], [0.098, 0.3695], [0.095, 0.36], [0.079, 0.36], [0.076, 0.37], [0.012, 0.37], [0.009, 0.3605]];
  rev([...half, ...half.slice().reverse().map(([x, r]) => [-x, r])], (k) => (k < 3 || k > 19 ? M.RUBBER : M.TREAD));
  { const s = 1; // 只做外側；左邊的輪子由 main.js 轉半圈
    rev([[-0.138, 0.277], [-0.13, 0.25], [-0.05, 0.2], [-0.05, 0]], M.SPOKE);
    rev([[s * 0.138, 0.277], [s * 0.144, 0.273], [s * 0.142, 0.265], [s * 0.128, 0.262], [s * 0.11, 0.252], [0, 0.246]], (k) => (k < 3 ? M.RIM : M.SPOKE));
    rev([[s * 0.028, 0.075], [s * 0.028, 0.212], [s * 0.012, 0.212]], M.DISC); rev([[s * 0.034, 0], [s * 0.05, 0.03], [s * 0.05, 0.07], [s * 0.028, 0.078]], M.SPOKE);
    // 輪輻：截面是帶倒角的梯形，中段往內凹
    const X = (r) => 0.128 - 0.052 * Math.sin(Math.PI * cl((r - 0.03) / 0.235)) ** 1.2, spoke = (a0, a1, r0, r1, w0, w1) => { const K = 7, sec = seq(0, 1, K).map((u) => { const r = mix(r0, r1, u), a = mix(a0, a1, u), w = mix(w0, w1, u), x = X(r), c = Math.cos(a), q = Math.sin(a), pt = (k, d) => [s * (x - d), q * r + c * k * w, c * r - q * k * w]; return [pt(-1, 0.036), pt(-1, 0.007), pt(-0.55, 0), pt(0.55, 0), pt(1, 0.007), pt(1, 0.036)]; }); for (let i = 0; i < K; i++) for (let j = 0; j < 5; j++) S.quad(sec[i][j], sec[i + 1][j], sec[i + 1][j + 1], sec[i][j + 1], j === 2 ? M.RIM : M.SPOKE); };
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28319; spoke(a, a, 0.03, 0.13, 0.017, 0.014); for (const e of [-1, 1]) spoke(a + e * 0.03, a + e * 0.2, 0.12, 0.264, 0.009, 0.0085); }
    rev([[s * 0.1, 0.046], [s * 0.131, 0.043], [s * 0.134, 0.036], [s * 0.128, 0.03]], M.SPOKE); { const m6 = (r, x) => seq(0, 6.28319, 6).map((a) => [s * x, Math.sin(a) * r, Math.cos(a) * r]); const A = m6(0.026, 0.12), B = m6(0.024, 0.142); for (let i = 0; i < 6; i++) { S.quad(A[i], B[i], B[i + 1], A[i + 1], M.CALIPER2); S.tri([s * 0.142, 0, 0], B[i], B[i + 1], M.CALIPER2); } }
    // 卡鉗：抱住碟盤的弧形塊
    const cp = seq(-0.6, 0.6, 10).map((a) => { const t = a + 1.57, e = 1 - 0.22 * Math.abs(a / 0.6) ** 4, q = (r, x) => [s * x, Math.sin(t) * r, Math.cos(t) * r]; return [q(0.222, 0.012), q(0.226, 0.046 * e), q(0.218, 0.06 * e), q(0.16, 0.06 * e), q(0.15, 0.05 * e), q(0.15, 0.03)]; }); for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) S.quad(cp[i][j], cp[i + 1][j], cp[i + 1][j + 1], cp[i][j + 1], M.CALIPER); for (const e of [cp[0], cp[10]]) for (let j = 1; j < 5; j++) S.tri(e[0], e[j], e[j + 1], M.CALIPER);
  }
}
