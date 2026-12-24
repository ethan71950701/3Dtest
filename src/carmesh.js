// 車輛網格：以縱向截面放樣，產生原創造型。同一函式輸出高模（光柵化）與低模（光追 BVH）。
import { ext } from './guns.js';
import { buildBVH } from './bvh.js';
import { garageBuilders, GARAGE_TYPES } from './carmodels.js';
export const M = { PAINT: 20, GLASS: 21, BLACK: 22, RUBBER: 23, HEAD: 24, TAIL: 25, RIM: 26, GLOW: 27, CABIN: 28, JET: 29, BARR: 30, BARB: 31, WHITE: 32, PLATE: 33, AMBER: 34, SCREEN: 35 };

export class Soup {
  constructor() { this.p = []; this.m = []; this.pt = 0; this.cur = 0; } // pt：接下來的形狀屬於哪個可脫落零件；[左, 右] 依 x 正負挑
  side(x) { this.cur = Array.isArray(this.pt) ? this.pt[x > 0 ? 0 : 1] : this.pt; }
  tri(a, b, c, m) { this.p.push(...a, ...b, ...c); this.m.push(m + this.cur * 100); }
  quad(a, b, c, d, m) { this.tri(a, b, c, m); this.tri(a, c, d, m); }
  box(x, y, z, hx, hy, hz, m, o = {}) {
    this.side(x); const r = o.rx || 0, t = o.taper ?? 1, c = Math.cos(r), s = Math.sin(r);
    const v = (i, j, k) => { const q = j > 0 ? t : 1, Y = j * hy, Z = k * hz * q; return [x + i * hx * q, y + Y * c - Z * s, z + Y * s + Z * c]; };
    const F = [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
    for (const f of F) this.quad(...f.map((q) => v(...q)), m);
    if (o.mirror) this.box(-x, y, z, hx, hy, hz, m, { ...o, mirror: false });
  }
  cylX(x, y, z, r, hw, n, m, cap) { this.side(x); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = [Math.cos(a) * r, Math.sin(a) * r], B = [Math.cos(b) * r, Math.sin(b) * r]; this.quad([x - hw, y + A[1], z + A[0]], [x + hw, y + A[1], z + A[0]], [x + hw, y + B[1], z + B[0]], [x - hw, y + B[1], z + B[0]], m); for (const s of [-1, 1]) this.tri([x + s * hw, y, z], [x + s * hw, y + A[1], z + A[0]], [x + s * hw, y + B[1], z + B[0]], cap ?? m); } }
  cylZ(x, y, z, r, hl, n, m, cap) { this.side(x); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = [Math.cos(a) * r, Math.sin(a) * r], B = [Math.cos(b) * r, Math.sin(b) * r]; this.quad([x + A[0], y + A[1], z - hl], [x + B[0], y + B[1], z - hl], [x + B[0], y + B[1], z + hl], [x + A[0], y + A[1], z + hl], m); this.tri([x, y, z - hl], [x + B[0], y + B[1], z - hl], [x + A[0], y + A[1], z - hl], cap ?? m); } }
  cylY(x, y, z, r, hh, n, m, cap) { this.side(x); for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = [Math.cos(a) * r, Math.sin(a) * r], B = [Math.cos(b) * r, Math.sin(b) * r]; this.quad([x + A[0], y - hh, z + A[1]], [x + A[0], y + hh, z + A[1]], [x + B[0], y + hh, z + B[1]], [x + B[0], y - hh, z + B[1]], m); this.tri([x, y - hh, z], [x + A[0], y - hh, z + A[1]], [x + B[0], y - hh, z + B[1]], cap ?? m); this.tri([x, y + hh, z], [x + B[0], y + hh, z + B[1]], [x + A[0], y + hh, z + A[1]], m); } }
  // rows: [{z, pts:[[x,y]...]}]；mat(k, z) 決定材質
  loft(rows, mat, capF, capB, part, pF = 0, pB = 0) {
    this.cur = 0;
    for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1]; for (let k = 0; k < a.pts.length - 1; k++) { const m = mat(k, (a.z + b.z) / 2); if (m < 0) continue; for (const s of [1, -1]) { this.cur = part ? part(k, (a.z + b.z) / 2, s) : 0; const v = (r, q) => [r.pts[q][0] * s, r.pts[q][1], r.z + (r.pts[q][2] || 0)]; const q = [v(a, k), v(b, k), v(b, k + 1), v(a, k + 1)]; if (s < 0) q.reverse(); this.quad(...q, m); } } }
    for (const [r, m, d, pt] of [[rows[0], capB, -1, pB], [rows[rows.length - 1], capF, 1, pF]]) { if (m == null) continue; this.cur = pt; const cy = (r.pts[0][1] + r.pts[r.pts.length - 1][1]) / 2; for (let k = 0; k < r.pts.length - 1; k++) for (const s of [1, -1]) { const A = [r.pts[k][0] * s, r.pts[k][1], r.z], B = [r.pts[k + 1][0] * s, r.pts[k + 1][1], r.z]; if (s * d > 0) this.tri([0, cy, r.z], B, A, m); else this.tri([0, cy, r.z], A, B, m); } }
  }
}
const key = (pts) => (z) => { // Catmull-Rom 內插的控制曲線
  if (z <= pts[0][0]) return pts[0][1]; const n = pts.length; if (z >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (z > pts[i + 1][0]) i++; const a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, n - 1)], h = c[0] - b[0], t = (z - b[0]) / h;
  const m1 = (c[1] - a[1]) / (c[0] - a[0]) * h, m2 = (d[1] - b[1]) / (d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2; };

function body(S, o, hi) {
  const { z0, z1, w, hood, sh, sill, wf, wr, r } = o; const n = hi ? 84 : 26, rows = [], ar = r + 0.075, W = key(w), H = key(hood), Sh = key(sh);
  const zs = []; for (let i = 0; i <= n; i++) zs.push(z0 + (z1 - z0) * i / n); for (const c of [wf, wr]) if (c != null) for (const e of [-1, -0.999, 0.999, 1]) zs.push(c + e * ar);
  for (const c of o.cuts || []) zs.push(c); // 零件邊界一定要有截面
  const seams = hi ? o.seams || [] : [], hs = hi ? o.hoodSeams || [] : [], SW = 0.007; for (const c of [...seams, ...hs]) zs.push(c - SW, c + SW); zs.sort((a, b) => a - b); // 板件接縫：插入兩排截面，中間那條改黑
  const cut = (k, z) => (k >= 2 && k <= 5 ? seams : k < 2 ? hs : []).some((c) => Math.abs(z - c) < SW * 0.99);
  for (const z of zs) {
    const ww = W(z), yc = H(z), ys = Math.max(Sh(z), 0); let yb = sill; for (const c of [wf, wr]) if (c != null && Math.abs(z - c) < ar) yb = Math.max(yb, r + Math.sqrt(ar * ar - (z - c) ** 2));
    const y3 = Math.max(ys - 0.13, yb + 0.05), y4 = Math.max(sill + 0.17, yb + 0.025), top = Math.max(ys, y3 + 0.03);
    rows.push({ z, pts: [[0, yc], [ww * 0.5, yc - 0.004], [ww * 0.62, yc - 0.03], [ww * 0.88, top], [ww, y3], [ww * 0.955, (y3 * 0.45 + y4 * 0.55)], [ww * 0.985, y4], [ww * 0.94, yb], [ww * 0.6, yb], [ww * 0.58, o.bot ?? 0.17], [0, o.bot ?? 0.17]] });
  }
  S.loft(rows, (k, z) => k >= 6 || cut(k, z) ? M.BLACK : (o.trim ? o.trim(k, z) : M.PAINT), o.capF ?? M.BLACK, o.capB ?? M.BLACK, o.part, o.part ? 1 : 0, o.part ? 2 : 0);
}
// 零件拆掉後才看得到的內部：防撞梁、水箱、動力單元、車室
function inner(S, f, b, hood, door, w, dy = 0) {
  S.pt = 0; const [h0, h1, hy] = hood, hc = (h0 + h1) / 2, hl = (h1 - h0) / 2;
  S.box(0, 0.42 + dy, f - 0.03, w * 0.74, 0.2, 0.012, M.BLACK); S.box(0, 0.46 + dy, f + 0.02, w * 0.72, 0.05, 0.03, M.RIM); S.box(0.5, 0.4 + dy, f + 0.01, 0.03, 0.14, 0.04, M.RIM, { mirror: true });
  S.box(0, 0.5 + dy, b + 0.03, w * 0.76, 0.24, 0.012, M.BLACK); S.box(0, 0.48 + dy, b - 0.02, w * 0.72, 0.05, 0.03, M.RIM);
  S.box(0, hy - 0.2, hc, 0.46, 0.06, hl * 0.86, M.BLACK); S.box(0.17, hy - 0.115, hc - hl * 0.15, 0.1, 0.035, hl * 0.6, M.RIM, { mirror: true }); S.box(0, hy - 0.1, hc - hl * 0.15, 0.025, 0.012, hl * 0.6, M.GLOW); S.box(0, hy - 0.11, h1 - 0.16, 0.38, 0.025, 0.05, M.RIM);
  S.box(0, 0.45 + dy, (door[0] + door[1]) / 2, w * 0.7, 0.22, (door[1] - door[0]) / 2 + 0.05, M.BLACK); S.box(0.36, 0.7 + dy, door[0] + 0.16, 0.2, 0.2, 0.07, M.BLACK, { mirror: true, rx: 0.2 });
}
function canopy(S, o, hi) { const n = hi ? 34 : 12, rows = [], Y = key(o.y), Wt = key(o.wt), Wb = key(o.wb), B = key(o.base); for (let i = 0; i <= n; i++) { const z = o.z0 + (o.z1 - o.z0) * i / n, y = Y(z), b = B(z); const t = Math.max(y, b + 0.005); rows.push({ z, pts: [[0, t], [Wt(z) * 0.6, t - 0.012], [Wt(z), t - 0.06 * Math.min(1, (t - b) * 4)], [Wb(z), b]] }); } S.loft(rows, o.mat, null, o.capB ?? null); }

const builders = {
  // 0：玩家座駕「VANTA R」— 低趴楔形
  hero(S, hi) {
    const o = { z0: -2.32, z1: 2.38, wf: 1.42, wr: -1.38, r: 0.37, sill: 0.2,
      w: [[-2.32, 0.84], [-2.1, 0.95], [-1.38, 1.03], [-0.4, 0.95], [0.4, 0.94], [1.42, 1.0], [2.05, 0.93], [2.38, 0.72]],
      hood: [[-2.32, 0.86], [-1.6, 0.93], [-0.8, 0.9], [0.4, 0.84], [1.2, 0.75], [1.9, 0.62], [2.38, 0.47]],
      sh: [[-2.32, 0.84], [-1.75, 0.95], [-1.3, 0.96], [-0.5, 0.8], [0.4, 0.77], [1.05, 0.87], [1.5, 0.875], [1.95, 0.72], [2.38, 0.46]],
      trim: (k, z) => (k < 2 && z > 0.75 && z < 1.12 ? M.BLACK : k < 2 && z < -1.35 ? M.BLACK : k === 5 && z > -0.75 && z < -0.35 ? M.BLACK : M.PAINT), seams: [0.86, -0.3, -1.93], hoodSeams: [1.98, 0.66], cuts: [1.98, 0.66, 0.86, -0.3, -1.93],
      part: (k, z, s) => (z > 1.98 ? 1 : z < -1.93 ? 2 : k < 2 && z > 0.66 ? 3 : k >= 2 && k <= 5 && z > -0.3 && z < 0.86 ? (s > 0 ? 5 : 6) : 0) };
    body(S, o, hi);
    canopy(S, { z0: -1.75, z1: 1.02, y: [[-1.75, 0.92], [-1.1, 1.07], [-0.5, 1.17], [0, 1.175], [0.45, 1.05], [1.02, 0.77]], wt: [[-1.75, 0.42], [-0.5, 0.52], [0.1, 0.55], [1.02, 0.66]], wb: [[-1.75, 0.6], [-0.5, 0.8], [0.3, 0.8], [1.02, 0.72]], base: [[-1.75, 0.88], [-0.6, 0.84], [0.4, 0.8], [1.02, 0.74]], mat: (k, z) => (z < -0.62 ? (k < 2 ? (Math.floor((z + 5) * 9) % 2 ? M.BLACK : M.GLASS) : M.PAINT) : k < 2 && z < 0.12 && z > -0.62 ? M.PAINT : Math.abs(z + 0.52) < 0.05 && k === 2 ? M.BLACK : M.GLASS) }, hi);
    inner(S, 1.98, -1.93, [0.72, 1.92, 0.66], [-0.28, 0.84], 0.94); S.pt = 1;
    S.box(0, 0.555, 2.27, 0.66, 0.014, 0.05, M.HEAD); S.box(0.71, 0.56, 2.13, 0.13, 0.026, 0.09, M.HEAD, { mirror: true }); S.box(0.8, 0.44, 2.12, 0.016, 0.1, 0.05, M.HEAD, { mirror: true });
    S.box(0, 0.2, 2.34, 0.86, 0.018, 0.2, M.BLACK); S.box(0.4, 0.33, 2.36, 0.24, 0.07, 0.04, M.BLACK, { mirror: true });
    S.pt = 2; S.box(0, 0.76, -2.335, 0.8, 0.018, 0.025, M.TAIL); S.box(0.8, 0.678, -2.31, 0.024, 0.1, 0.05, M.TAIL, { mirror: true }); S.box(0, 0.5, -2.33, 0.62, 0.14, 0.03, M.BLACK); S.box(0, 0.27, -2.32, 0.7, 0.05, 0.14, M.BLACK); for (const x of [-0.45, -0.15, 0.15, 0.45]) S.box(x, 0.27, -2.36, 0.012, 0.09, 0.16, M.BLACK);
    for (const s of [-1, 1]) S.cylZ(s * 0.27, 0.5, -2.37, 0.065, 0.06, hi ? 16 : 6, M.RIM, M.JET);
    S.pt = 4; S.box(0, 1.13, -2.12, 0.92, 0.016, 0.17, M.BLACK, { rx: 0.1 }); S.box(0.9, 1.1, -2.12, 0.012, 0.1, 0.2, M.PAINT, { mirror: true }); S.box(0.5, 1.02, -2.05, 0.014, 0.11, 0.06, M.BLACK, { mirror: true });
    S.pt = [9, 10]; S.box(0.95, 0.2, 0.02, 0.05, 0.03, 0.85, M.BLACK, { mirror: true }); S.box(0.93, 0.168, 0.02, 0.018, 0.008, 0.8, M.GLOW, { mirror: true }); S.pt = [7, 8]; S.box(0.99, 0.94, 0.42, 0.1, 0.045, 0.06, M.PAINT, { mirror: true, taper: 0.8 }); S.box(0.87, 0.88, 0.44, 0.06, 0.012, 0.02, M.BLACK, { mirror: true });
    S.pt = 2; S.box(0, 0.93, -1.95, 0.42, 0.02, 0.2, M.BLACK); S.box(0, 0.5, -2.385, 0.15, 0.05, 0.012, M.PLATE);
    if (hi) { // 近看才看得到的細節：引擎蓋散熱縫、側進氣口、擾流翼片、鰭狀天線、加深的擴散器、尾網格
      S.pt = 3; for (let i = 0; i < 4; i++) S.box(0.36, 0.735 - i * 0.022, 1.3 + i * 0.09, 0.15, 0.014, 0.022, M.BLACK, { mirror: true, rx: 0.5 });
      S.pt = 0; for (let i = 0; i < 4; i++) S.box(0.965, 0.6 - i * 0.055, -0.62 - i * 0.03, 0.03, 0.01, 0.15, M.BLACK, { mirror: true, rx: -0.12 });
      S.pt = 1; S.box(0.93, 0.36, 2.14, 0.07, 0.01, 0.13, M.BLACK, { mirror: true, rx: 0.16 }); S.box(0.96, 0.47, 2.02, 0.05, 0.01, 0.1, M.BLACK, { mirror: true, rx: 0.16 });
      S.pt = 0; S.box(0, 1.215, -0.42, 0.012, 0.05, 0.1, M.BLACK, { taper: 0.55 }); S.box(0, 1.17, -0.95, 0.16, 0.05, 0.24, M.BLACK, { taper: 0.75 }); S.box(0.24, 0.94, 0.86, 0.2, 0.008, 0.012, M.BLACK, { mirror: true, rx: 0.4 });
      S.pt = 2; for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) S.box(x, 0.2, -2.3, 0.01, 0.1, 0.24, M.BLACK, { rx: -0.18 }); S.box(0, 0.14, -2.28, 0.78, 0.012, 0.24, M.BLACK, { rx: -0.18 });
      for (let i = 0; i < 5; i++) S.box(0, 0.405 + i * 0.048, -2.362, 0.58, 0.006, 0.01, M.RIM); S.pt = [5, 6]; S.box(0.72, 0.7, 0.1, 0.24, 0.012, 0.075, M.BLACK, { mirror: true });
      S.pt = 0; S.box(0.62, 0.9, 1.42, 0.05, 0.012, 0.3, M.BLACK, { mirror: true }); S.pt = 1; S.box(0.985, 0.66, 1.98, 0.012, 0.012, 0.06, M.AMBER, { mirror: true });
    }
  },
  // 1：街車
  sedan(S, hi, cop) {
    const PT = cop ? M.WHITE : M.PAINT; // 警車共用車身：車門與車頂改白
    inner(S, 1.9, -1.86, [1.1, 1.86, 0.86], [-0.18, 0.84], 0.9);
    body(S, { seams: [1.9, 0.86, -0.2, -1.12, -1.86], hoodSeams: [1.9, 1.02, -1.62], cuts: [1.9, 1.02, 0.86, -0.2, -1.86], part: (k, z, s) => (z > 1.9 ? 1 : z < -1.86 ? 2 : k < 2 && z > 1.02 ? 3 : k >= 2 && k <= 5 && z > -0.2 && z < 0.86 ? (s > 0 ? 5 : 6) : 0), trim: (k, z) => (cop && k >= 3 && k <= 5 && z < 0.86 && z > -1.12 ? M.WHITE : M.PAINT), z0: -2.2, z1: 2.25, wf: 1.38, wr: -1.34, r: 0.35, sill: 0.24, w: [[-2.2, 0.84], [-1.4, 0.94], [0, 0.92], [1.4, 0.93], [2.25, 0.76]], hood: [[-2.2, 0.98], [-1.2, 1.0], [0.6, 0.96], [1.4, 0.88], [2.25, 0.7]], sh: [[-2.2, 0.95], [-1.3, 0.97], [0, 0.92], [1.35, 0.9], [2.25, 0.68]] }, hi);
    canopy(S, { z0: -2.0, z1: 1.15, y: [[-2.0, 1.0], [-1.3, 1.33], [-0.4, 1.46], [0.2, 1.42], [1.15, 0.93]], wt: [[-2, 0.55], [-0.4, 0.6], [1.15, 0.68]], wb: [[-2, 0.7], [0, 0.82], [1.15, 0.74]], base: [[-2, 0.96], [0, 0.93], [1.15, 0.89]], mat: (k, z) => (k < 2 && z > -1.2 && z < 0.25 ? PT : Math.abs(z + 0.45) < 0.06 || Math.abs(z + 1.35) < 0.08 ? M.BLACK : M.GLASS) }, hi);
    S.pt = 1; S.box(0.56, 0.68, 2.222, 0.2, 0.03, 0.05, M.HEAD, { mirror: true }); S.box(0, 0.68, 2.24, 0.34, 0.008, 0.02, M.HEAD); S.pt = 2; S.box(0, 0.86, -2.205, 0.76, 0.03, 0.02, M.TAIL); S.pt = 1; S.box(0, 0.42, 2.25, 0.6, 0.1, 0.03, M.BLACK); S.pt = 2; S.box(0, 0.4, -2.2, 0.62, 0.12, 0.04, M.BLACK); S.pt = [7, 8]; S.box(0.98, 1.0, 0.55, 0.09, 0.05, 0.06, M.PAINT, { mirror: true });
    S.pt = 2; S.box(0, 0.7, -2.222, 0.2, 0.052, 0.012, M.PLATE);
    if (hi) {
      S.pt = [7, 8]; S.box(0.87, 0.97, 0.57, 0.05, 0.012, 0.02, M.BLACK, { mirror: true }); for (const z of [0.05, -0.95]) S.pt = z > 0 ? [5, 6] : 0, S.box(0.925, 0.79, z, 0.014, 0.012, 0.07, M.BLACK, { mirror: true });
      S.pt = 1; for (let i = 0; i < 4; i++) S.box(0, 0.35 + i * 0.045, 2.285, 0.56, 0.008, 0.012, M.RIM); S.box(0, 0.22, 2.27, 0.72, 0.012, 0.09, M.BLACK); S.pt = 2; S.box(0, 0.24, -2.2, 0.7, 0.05, 0.09, M.BLACK); for (const s of [-1, 1]) S.cylZ(s * 0.5, 0.27, -2.28, 0.045, 0.05, 12, M.RIM, M.BLACK);
      S.box(0.79, 0.52, -2.17, 0.05, 0.02, 0.05, M.AMBER, { mirror: true }); S.pt = 0; S.box(0.905, 0.56, 1.86, 0.012, 0.014, 0.06, M.AMBER, { mirror: true }); if (!cop) S.box(0, 1.475, -0.75, 0.012, 0.045, 0.09, M.BLACK, { taper: 0.5 });
      S.pt = [9, 10]; S.box(0.94, 0.27, 0.02, 0.03, 0.03, 0.9, M.BLACK, { mirror: true }); S.pt = 4; S.box(0, 1.02, -2.08, 0.72, 0.012, 0.09, M.PAINT, { rx: 0.16 });
    }
  },
  // 5：警車
  police(S, hi) {
    builders.sedan(S, hi, true);
    S.pt = 11; S.box(0, 1.475, -0.35, 0.6, 0.03, 0.15, M.BLACK); S.box(0.33, 1.545, -0.35, 0.24, 0.045, 0.1, M.BARR); S.box(-0.33, 1.545, -0.35, 0.24, 0.045, 0.1, M.BARB); S.box(0, 1.535, -0.35, 0.06, 0.05, 0.12, M.BLACK);
    S.pt = 1; S.box(0.34, 0.56, 2.33, 0.07, 0.022, 0.02, M.BARR); S.box(-0.34, 0.56, 2.33, 0.07, 0.022, 0.02, M.BARB); S.pt = 0; S.box(0.5, 1.05, -1.86, 0.1, 0.022, 0.025, M.BARR); S.box(-0.5, 1.05, -1.86, 0.1, 0.022, 0.025, M.BARB);
    S.pt = 1; S.box(0, 0.47, 2.39, 0.62, 0.02, 0.025, M.BLACK); S.box(0.4, 0.47, 2.36, 0.022, 0.16, 0.03, M.BLACK, { mirror: true });
    if (hi) { S.box(0, 0.62, 2.39, 0.44, 0.016, 0.022, M.BLACK); S.pt = 0; S.cylY(0.4, 1.62, -1.35, 0.006, 0.32, 5, M.BLACK); S.cylY(-0.62, 1.09, 0.72, 0.045, 0.06, 10, M.BLACK); }
  },
  // 6：貨櫃卡車（三軸）
  truck(S, hi) {
    body(S, { z0: 1.7, z1: 3.5, wf: 2.65, r: 0.5, sill: 0.42, seams: [1.98, 3.22], w: [[1.7, 1.18], [3.1, 1.18], [3.5, 1.08]], hood: [[1.7, 1.78], [3.0, 1.74], [3.5, 1.5]], sh: [[1.7, 1.68], [3.0, 1.64], [3.5, 1.42]] }, hi);
    canopy(S, { z0: 1.62, z1: 3.42, y: [[1.62, 3.02], [2.5, 3.04], [2.95, 2.88], [3.42, 1.54]], wt: [[1.62, 1.0], [2.95, 0.98], [3.42, 1.0]], wb: [[1.62, 1.16], [3.42, 1.06]], base: [[1.62, 1.64], [3.42, 1.48]], mat: (k, z) => (z < 2.05 || (k < 2 && z < 2.85) || (k === 2 && z > 2.78 && z < 2.92) ? M.PAINT : M.GLASS) }, hi);
    S.box(0, 0.66, -0.9, 0.5, 0.12, 2.7, M.BLACK); S.box(0, 2.2, -1.1, 1.2, 1.12, 2.5, M.BLACK); S.box(0, 3.14, 2.02, 0.86, 0.12, 0.34, M.BLACK, { taper: 0.8 });
    S.box(1.21, 1.2, -1.1, 0.025, 0.025, 2.35, M.GLOW, { mirror: true }); S.box(1.21, 3.18, -1.1, 0.025, 0.025, 2.35, M.GLOW, { mirror: true }); S.box(1.21, 2.2, -2.95, 0.025, 0.75, 0.05, M.GLOW, { mirror: true }); S.box(1.21, 2.2, -2.72, 0.025, 0.75, 0.05, M.GLOW, { mirror: true }); S.box(1.215, 2.2, -0.7, 0.016, 0.83, 1.78, M.SCREEN, { mirror: true });
    S.box(0.92, 0.82, -3.63, 0.16, 0.06, 0.03, M.TAIL, { mirror: true }); S.box(0.98, 3.22, -3.62, 0.1, 0.025, 0.035, M.TAIL, { mirror: true }); S.box(0, 0.82, -3.6, 1.12, 0.1, 0.025, M.BLACK); S.box(0, 0.82, -3.635, 0.2, 0.052, 0.022, M.PLATE);
    S.box(0.8, 0.98, 3.52, 0.17, 0.05, 0.04, M.HEAD, { mirror: true }); S.box(0, 1.24, 3.53, 0.62, 0.014, 0.035, M.HEAD); S.pt = 1; S.box(0, 0.52, 3.5, 1.06, 0.13, 0.09, M.BLACK); S.pt = 0; S.box(0, 3.09, 2.56, 0.7, 0.02, 0.05, M.AMBER);
    if (hi) {
      for (let i = 0; i < 9; i++) S.box(1.205, 2.2, 1.05 - i * 0.42, 0.018, 0.9, 0.035, M.BLACK, { mirror: true }); for (const x of [-0.6, 0.6]) S.cylY(x, 2.2, -3.63, 0.018, 1.02, 6, M.RIM); S.box(0, 2.2, -3.605, 0.008, 1.05, 0.012, M.RIM);
      for (let i = 0; i < 5; i++) S.box(0, 0.76 + i * 0.075, 3.515, 0.56, 0.014, 0.03, M.RIM); for (const s of [-1, 1]) { S.cylZ(s * 0.86, 0.68, 0.75, 0.27, 0.62, 16, M.RIM, M.BLACK); S.cylY(s * 1.06, 2.35, 1.5, 0.055, 0.98, 10, M.RIM, M.BLACK); }
      S.pt = [7, 8]; S.box(1.33, 2.12, 3.02, 0.05, 0.24, 0.05, M.BLACK, { mirror: true }); S.box(1.2, 2.3, 3.04, 0.12, 0.014, 0.018, M.BLACK, { mirror: true }); S.pt = 0; S.box(1.12, 0.5, 2.0, 0.1, 0.03, 0.18, M.BLACK, { mirror: true }); for (const z of [0.9, -0.6]) S.box(1.21, 1.12, z, 0.03, 0.022, 0.07, M.AMBER, { mirror: true });
      S.box(1.0, 0.72, -3.42, 0.2, 0.18, 0.012, M.BLACK, { mirror: true }); S.cylY(0.75, 3.5, 1.75, 0.006, 0.4, 5, M.BLACK);
    }
  },
  // 2：貨車（貨箱側面是燈箱）
  van(S, hi) {
    body(S, { z0: 0.9, z1: 2.7, wf: 1.75, r: 0.42, sill: 0.3, w: [[0.9, 1.05], [2.2, 1.04], [2.7, 0.98]], hood: [[0.9, 1.3], [1.9, 1.28], [2.7, 1.1]], sh: [[0.9, 1.24], [2.0, 1.22], [2.7, 1.05]] }, hi);
    canopy(S, { z0: 0.85, z1: 2.62, y: [[0.85, 2.2], [1.6, 2.24], [2.05, 2.1], [2.62, 1.12]], wt: [[0.85, 0.86], [2.05, 0.84], [2.62, 0.9]], wb: [[0.85, 1.02], [2.62, 0.95]], base: [[0.85, 1.22], [2.62, 1.08]], mat: (k, z) => (z < 1.15 || (k < 2 && z < 1.95) ? M.PAINT : M.GLASS) }, hi);
    S.box(0, 0.5, -1.1, 0.8, 0.14, 2.1, M.BLACK); S.box(0, 1.78, -1.15, 1.1, 1.1, 1.95, M.RIM); S.box(1.105, 1.85, -1.15, 0.01, 0.75, 1.65, M.SCREEN, { mirror: true }); S.box(1.1, 1.85, -1.15, 0.008, 0.8, 1.7, M.BLACK, { mirror: true }); S.box(0, 2.92, -1.15, 1.0, 0.04, 1.85, M.BLACK); S.box(0.95, 2.6, -3.11, 0.06, 0.2, 0.02, M.TAIL, { mirror: true }); S.box(0.85, 0.62, -3.12, 0.16, 0.05, 0.02, M.TAIL, { mirror: true }); S.box(0.7, 0.86, 2.7, 0.22, 0.05, 0.03, M.HEAD, { mirror: true }); S.box(0, 2.3, 1.4, 0.6, 0.03, 0.05, M.HEAD); S.pt = 1; S.box(0, 0.5, 2.7, 0.9, 0.1, 0.06, M.BLACK); S.pt = 0; S.box(0, 0.62, -3.125, 0.2, 0.052, 0.012, M.PLATE);
    if (hi) {
      S.box(0, 1.8, -3.108, 0.008, 1.0, 0.012, M.BLACK); for (const x of [-0.3, 0.3]) S.box(x, 1.75, -3.12, 0.014, 0.7, 0.014, M.BLACK); S.pt = 2; S.box(0, 0.42, -3.1, 0.95, 0.06, 0.07, M.BLACK);
      S.pt = [7, 8]; S.box(1.13, 1.42, 2.1, 0.06, 0.15, 0.05, M.BLACK, { mirror: true }); S.box(1.04, 1.3, 2.12, 0.08, 0.014, 0.018, M.BLACK, { mirror: true }); S.pt = 0; S.box(0.3, 3.04, -0.7, 0.42, 0.1, 0.45, M.RIM, { taper: 0.9 }); S.cylY(0.3, 3.16, -0.7, 0.26, 0.02, 14, M.BLACK);
      for (let i = 0; i < 4; i++) S.box(0, 0.68 + i * 0.06, 2.715, 0.42, 0.012, 0.02, M.BLACK); for (const z of [0.6, -0.8, -2.2]) S.box(1.11, 0.78, z, 0.025, 0.02, 0.06, M.AMBER, { mirror: true }); S.box(0.95, 0.34, 0.3, 0.1, 0.03, 0.55, M.BLACK, { mirror: true });
    }
  },
  // 3：浮空車
  av(S, hi) {
    const n = hi ? 40 : 14, rows = [], W = key([[-3.4, 0.7], [-2, 1.25], [0, 1.45], [2.2, 1.1], [3.4, 0.4]]), T = key([[-3.4, 1.3], [-1.5, 1.85], [0.6, 1.9], [2, 1.35], [3.4, 0.75]]), B = key([[-3.4, 0.8], [-1.5, 0.35], [1.5, 0.3], [3.4, 0.55]]);
    for (let i = 0; i <= n; i++) { const z = -3.4 + 6.8 * i / n, w = W(z), t = T(z), b = B(z), m = (t + b) / 2; rows.push({ z, pts: [[0, t], [w * 0.55, t - 0.05], [w * 0.95, m + 0.12], [w, m], [w * 0.85, b + 0.08], [0, b]] }); }
    S.loft(rows, (k, z) => (k < 2 && z > 0.5 && z < 2.6 ? M.GLASS : k === 2 ? M.BLACK : M.PAINT), M.BLACK, M.BLACK);
    for (const z of [1.5, -1.9]) for (const s of [-1, 1]) { S.cylY(s * 1.95, 0.85, z, 0.6, 0.28, hi ? 18 : 8, M.BLACK, M.JET); S.box(s * 1.3, 0.95, z, 0.4, 0.07, 0.25, M.PAINT); }
    S.box(0, 0.75, 3.38, 0.36, 0.05, 0.04, M.HEAD); S.box(0, 1.12, -3.42, 0.6, 0.05, 0.03, M.TAIL); S.box(1.48, 1.06, -0.2, 0.01, 0.03, 1.5, M.GLOW, { mirror: true }); S.box(0, 2.1, -2.2, 0.05, 0.4, 0.5, M.PAINT); S.box(0, 0.28, 0, 0.5, 0.02, 1.4, M.GLOW);
    if (hi) { S.box(1.0, 1.72, -1.5, 0.04, 0.02, 0.9, M.BLACK, { mirror: true }); for (let i = 0; i < 4; i++) S.box(0.5, 1.8 - i * 0.03, -2.0 - i * 0.16, 0.22, 0.02, 0.04, M.BLACK, { mirror: true }); S.box(0, 0.6, 3.36, 0.5, 0.02, 0.12, M.BLACK); S.box(0.62, 1.05, -3.42, 0.07, 0.07, 0.05, M.JET, { mirror: true }); S.box(0, 2.52, -2.32, 0.7, 0.02, 0.18, M.PAINT, { rx: 0.1 }); }
  },
  // 4：單軌列車車廂
  train(S) {
    S.box(0, 1.75, 0, 1.45, 1.55, 9.6, M.RIM); S.box(0, 3.4, 0, 1.2, 0.12, 9.3, M.BLACK); S.box(1.455, 2.15, 0, 0.01, 0.55, 9.0, M.CABIN, { mirror: true }); S.box(1.455, 1.15, 0, 0.01, 0.05, 9.4, M.GLOW, { mirror: true }); for (let z = -8; z <= 8; z += 4) S.box(1.465, 2.15, z, 0.012, 0.6, 0.12, M.BLACK, { mirror: true }); S.box(0, 0.12, 0, 1.1, 0.12, 9.2, M.BLACK); S.box(0, 1.3, 9.61, 1.1, 0.06, 0.03, M.HEAD); S.box(0, 2.4, 9.61, 1.2, 0.5, 0.02, M.GLASS); S.box(0, 1.3, -9.61, 1.1, 0.06, 0.03, M.TAIL);
  },
};
Object.assign(builders, garageBuilders({ body, canopy, inner, M }), {
  // 12：車頂砲塔，原點在車頂；雙管、散熱套、彈箱與瞄具
  turret(S, hi) {
    if (!hi) { S.cylY(0, 0.03, 0, 0.2, 0.06, 8, M.BLACK, M.RIM); S.box(0, 0.22, -0.04, 0.13, 0.11, 0.24, M.BLACK); S.box(0.07, 0.24, 0.52, 0.03, 0.03, 0.38, M.RIM, { mirror: true }); return; }
    S.cylY(0, 0.02, 0, 0.23, 0.03, 28, M.BLACK, M.RIM); S.cylY(0, 0.07, 0, 0.17, 0.03, 28, M.RIM, M.BLACK); S.cylY(0, 0.12, 0, 0.1, 0.05, 20, M.BLACK); const e = (P, hw, b, m, x = 0) => ext(S, P, hw, b, m, x);
    e([[-0.34, 0.15], [-0.36, 0.3], [-0.24, 0.36], [0.14, 0.34], [0.24, 0.28], [0.24, 0.17], [0.1, 0.13]], 0.115, 0.03, M.BLACK); for (const s of [1, -1]) { e([[-0.2, 0.12], [-0.22, 0.3], [0.06, 0.3], [0.1, 0.12]], 0.05, 0.015, M.RIM, s * 0.165); e([[-0.16, 0.16], [-0.17, 0.27], [0.03, 0.27], [0.05, 0.16]], 0.006, 0.002, M.BLACK, s * 0.218); }
    for (const s of [1, -1]) { const x = s * 0.07; S.cylZ(x, 0.24, 0.5, 0.021, 0.42, 16, M.RIM, M.BLACK); S.cylZ(x, 0.24, 0.42, 0.036, 0.2, 16, M.BLACK); for (let i = 0; i < 6; i++) S.cylZ(x, 0.24, 0.26 + i * 0.062, 0.042, 0.011, 16, M.RIM); S.cylZ(x, 0.24, 0.9, 0.034, 0.05, 16, M.BLACK); S.box(x, 0.24, 0.9, 0.037, 0.008, 0.02, M.RIM); }
    S.box(0, 0.385, -0.02, 0.05, 0.035, 0.09, M.BLACK); S.cylZ(0, 0.39, 0.075, 0.026, 0.01, 16, M.RIM, M.GLOW); S.box(0.117, 0.31, -0.05, 0.002, 0.008, 0.13, M.GLOW, { mirror: true }); S.box(0, 0.24, -0.355, 0.06, 0.03, 0.01, M.TAIL);
  },
});
export const TYPES = [
  { name: 'hero', wf: 1.42, wr: -1.38, tx: 0.86, r: 0.37, tw: 0.15, jet: [0.27, 0.5, -2.42], eye: [1.06, 0.62] }, { name: 'sedan', wf: 1.38, wr: -1.34, tx: 0.78, r: 0.35, tw: 0.12, jet: [0.5, 0.32, -2.3], eye: [1.2, 0.6] }, { name: 'van', wf: 1.75, wr: -2.1, tx: 0.86, r: 0.42, tw: 0.15, jet: [0.6, 0.35, -3], eye: [1.75, 1.5] }, { name: 'av' }, { name: 'train' },
  { name: 'police', wf: 1.38, wr: -1.34, tx: 0.78, r: 0.35, tw: 0.12 }, { name: 'truck', wf: 2.65, wr: -2.05, ax: [-3.1], tx: 1.0, r: 0.5, tw: 0.17 },
  ...GARAGE_TYPES, // 7–11：車庫車款
  { name: 'turret' }, // 12：車頂砲塔，跟車一樣用實例畫，倒影裡也看得到
];

function smoothNormals(p, crease = 0.82) {
  const n = p.length / 9, fn = new Float32Array(n * 3), map = new Map(), out = new Float32Array(p.length), K = (i) => `${Math.round(p[i] * 500)},${Math.round(p[i + 1] * 500)},${Math.round(p[i + 2] * 500)}`;
  for (let t = 0; t < n; t++) { const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; fn[t * 3] = ay * bz - az * by; fn[t * 3 + 1] = az * bx - ax * bz; fn[t * 3 + 2] = ax * by - ay * bx; for (let v = 0; v < 3; v++) { const k = K(o + v * 3); (map.get(k) || map.set(k, []).get(k)).push(t); } }
  const L = (t) => Math.hypot(fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]) || 1e-9;
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) { const i = t * 9 + v * 3; let x = 0, y = 0, z = 0; const lt = L(t); for (const q of map.get(K(i))) { const lq = L(q), d = (fn[t * 3] * fn[q * 3] + fn[t * 3 + 1] * fn[q * 3 + 1] + fn[t * 3 + 2] * fn[q * 3 + 2]) / (lt * lq); if (d > crease) { x += fn[q * 3]; y += fn[q * 3 + 1]; z += fn[q * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; }
  return out;
}
export const pack = (S) => { const pos = new Float32Array(S.p), normal = smoothNormals(pos), mat = new Float32Array(S.m.length * 3); S.m.forEach((m, i) => mat.fill(m, i * 3, i * 3 + 3)); return { pos, normal, mat }; };

/** 從完整車身挑出單一零件（沿用車身座標）；脫落後當成獨立剛體畫 */
function split(g) {
  const out = {}; for (let t = 0; t < g.mat.length; t += 3) { const id = Math.floor(g.mat[t] / 100); if (id) (out[id] ||= []).push(t); }
  for (const id in out) { const l = out[id], n = l.length * 9, pos = new Float32Array(n), normal = new Float32Array(n), mat = new Float32Array(l.length * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    l.forEach((t, i) => { pos.set(g.pos.subarray(t * 3, t * 3 + 9), i * 9); normal.set(g.normal.subarray(t * 3, t * 3 + 9), i * 9); mat.fill(g.mat[t] % 100, i * 3, i * 3 + 3); }); // 材質去掉零件編號，畫的時候才不會被當成「已脫落」
    for (let i = 0; i < n; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } out[id] = { pos, normal, mat, c: lo.map((v, i) => (v + hi[i]) / 2), h: lo.map((v, i) => Math.max(0.02, (hi[i] - v) / 2)) }; }
  return out;
}

export function buildCars() {
  const parts = [], raster = [], nodes = [], tris = [], meta = [], quant = []; let nb = 0, tb = 0;
  for (const T of TYPES) {
    const H = new Soup(); builders[T.name](H, true); raster.push(pack(H)); parts.push(split(raster[raster.length - 1]));
    const S = new Soup(); builders[T.name](S, false); if (T.r) for (const z of [T.wf, T.wr, ...(T.ax || [])]) for (const s of [-1, 1]) S.cylX(s * T.tx, T.r, z, T.r, T.tw, 10, M.RUBBER, M.BLACK);
    const n = S.m.length, b = new Float32Array(n * 6); let rad = 0; for (let i = 0; i < n; i++) { const o = i * 9; for (let a = 0; a < 3; a++) { b[i * 6 + a] = Math.min(S.p[o + a], S.p[o + 3 + a], S.p[o + 6 + a]) - 1e-4; b[i * 6 + 3 + a] = Math.max(S.p[o + a], S.p[o + 3 + a], S.p[o + 6 + a]) + 1e-4; } for (let v = 0; v < 3; v++) rad = Math.max(rad, Math.hypot(S.p[o + v * 3], S.p[o + v * 3 + 1] - 0.7, S.p[o + v * 3 + 2])); }
    const { data, nodeCount, org, inv } = buildBVH(b, n, 1, null, tb); nodes.push(data); meta.push([nb, nodeCount, rad + 0.05, 0]); quant.push([...org, 0], [...inv, 0]); nb += nodeCount;
    const t = new Float32Array(n * 12); for (let i = 0; i < n; i++) { const p = S.p, o = i * 9; t.set([p[o], p[o + 1], p[o + 2], S.m[i], p[o + 3] - p[o], p[o + 4] - p[o + 1], p[o + 5] - p[o + 2], 0, p[o + 6] - p[o], p[o + 7] - p[o + 1], p[o + 8] - p[o + 2], 0], i * 12); } tris.push(t); tb += n;
  }
  const cat = (arr) => { const o = new arr[0].constructor(arr.reduce((s, a) => s + a.length, 0)); let k = 0; for (const a of arr) { o.set(a, k); k += a.length; } return o; };
  // 輪子（只供光柵化；光追低模已內含簡化輪子）
  const W = new Soup(), n = 40, prof = [[-1, 0.7], [-1, 0.93], [-0.82, 1], [0.82, 1], [1, 0.93], [1, 0.7]];
  for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; for (let k = 0; k < prof.length - 1; k++) { const v = (q, t) => [prof[q][0] * 0.15, Math.sin(t) * prof[q][1] * 0.37, Math.cos(t) * prof[q][1] * 0.37]; W.quad(v(k, a), v(k + 1, a), v(k + 1, b), v(k, b), M.RUBBER); } }
  for (const s of [-1, 1]) { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, v = (x, r, t) => [x, Math.sin(t) * r, Math.cos(t) * r]; W.quad(v(s * 0.148, 0.268, a), v(s * 0.148, 0.268, b), v(s * 0.13, 0.245, b), v(s * 0.13, 0.245, a), M.RIM); W.tri([s * 0.06, 0, 0], v(s * 0.06, 0.25, a), v(s * 0.06, 0.25, b), M.BLACK); W.quad(v(s * 0.13, 0.245, a), v(s * 0.13, 0.245, b), v(s * 0.06, 0.25, b), v(s * 0.06, 0.25, a), M.BLACK); }
    for (let i = 0; i < 5; i++) for (const e of [-0.13, 0.13]) { const a = i / 5 * 6.28319 + e, c = Math.cos(a), q = Math.sin(a), p = [-q, c], w = 0.017, P = (r, k, x) => [x, q * r + p[1] * k * w, c * r + p[0] * k * w]; W.quad(P(0.03, -1, s * 0.125), P(0.03, 1, s * 0.125), P(0.255, 1, s * 0.142), P(0.255, -1, s * 0.142), M.RIM); W.quad(P(0.03, 1, s * 0.125), P(0.03, 1, s * 0.08), P(0.255, 1, s * 0.1), P(0.255, 1, s * 0.142), M.RIM); W.quad(P(0.03, -1, s * 0.125), P(0.03, -1, s * 0.08), P(0.255, -1, s * 0.1), P(0.255, -1, s * 0.142), M.RIM); } W.cylX(s * 0.11, 0, 0, 0.045, 0.025, 10, M.BLACK); }
  return { raster, parts, wheel: pack(W), nodes: cat(nodes), tris: cat(tris), meta, quant };
}
