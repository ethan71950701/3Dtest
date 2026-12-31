// 車輛網格：以縱向截面放樣，產生原創造型。同一函式輸出高模（光柵化）與低模（光追 BVH）。
import { ext } from './extrude.js';
import { buildBVH } from './bvh.js';
import { garageBuilders, GARAGE_TYPES } from './carmodels.js';
import { fleetBuilders, FLEET_TYPES } from './fleet.js';
import { heliBuilders, liftBuilders, wingBuilders, motoBuilders, MOTO_TYPE } from './craft.js';
import { newBuilders, NEW_TYPES } from './newcars.js';
import { builders1, TYPES1 } from './future1.js';
import { builders2, TYPES2 } from './future2.js';
import { heroBuilder } from './hero.js';
import { rigBuilder } from './rig.js';
import { buildWheel } from './shell.js';
export const M = { PAINT: 20, GLASS: 21, BLACK: 22, RUBBER: 23, HEAD: 24, TAIL: 25, RIM: 26, GLOW: 27, CABIN: 28, JET: 29, BARR: 30, BARB: 31, WHITE: 32, PLATE: 33, AMBER: 34, SCREEN: 35, /* 36–47 是座艙與手持武器 */ CARBON: 48, MESH: 49, DISC: 50, CALIPER: 51, TREAD: 52, SPOKE: 53, CALIPER2: 54, CLOTH: 22 };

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
function inner(S, f, b, hood, door, w, dy = 0, df = dy) {
  S.pt = 0; const [h0, h1, hy] = hood, hc = (h0 + h1) / 2, hl = (h1 - h0) / 2;
  if (!S.core) { // 有骨架（shell.js 的 core）的車不用這幾塊方盒
  S.box(0, 0.42 + df, f - 0.03, w * 0.74, 0.2, 0.012, M.BLACK); S.box(0, 0.46 + df, f + 0.02, w * 0.72, 0.05, 0.03, M.RIM); S.box(0.5, 0.4 + df, f + 0.01, 0.03, 0.14, 0.04, M.RIM, { mirror: true });
  S.box(0, 0.5 + dy, b + 0.03, w * 0.76, 0.24, 0.012, M.BLACK); S.box(0, 0.48 + dy, b - 0.02, w * 0.72, 0.05, 0.03, M.RIM);
  S.box(0, hy - 0.2, hc, 0.46, 0.06, hl * 0.86, M.BLACK); S.box(0.17, hy - 0.115, hc - hl * 0.15, 0.1, 0.035, hl * 0.6, M.RIM, { mirror: true }); S.box(0, hy - 0.1, hc - hl * 0.15, 0.025, 0.012, hl * 0.6, M.GLOW); S.box(0, hy - 0.11, h1 - 0.16, 0.38, 0.025, 0.05, M.RIM);
  }
  S.box(0, 0.45 + dy, (door[0] + door[1]) / 2, w * 0.7, 0.22, (door[1] - door[0]) / 2 + 0.05, M.BLACK); S.box(0.36, 0.7 + dy, door[0] + 0.16, 0.2, 0.2, 0.07, M.BLACK, { mirror: true, rx: 0.2 });
}
function canopy(S, o, hi) { const n = hi ? 34 : 12, rows = [], Y = key(o.y), Wt = key(o.wt), Wb = key(o.wb), B = key(o.base); for (let i = 0; i <= n; i++) { const z = o.z0 + (o.z1 - o.z0) * i / n, y = Y(z), b = B(z); const t = Math.max(y, b + 0.005); rows.push({ z, pts: [[0, t], [Wt(z) * 0.6, t - 0.012], [Wt(z), t - 0.06 * Math.min(1, (t - b) * 4)], [Wb(z), b]] }); } S.loft(rows, o.mat, null, o.capB ?? null); }

const builders = {
  // 0：玩家座駕「VANTA R」，見 hero.js
  hero: heroBuilder({ key, inner, M }),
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
Object.assign(builders, garageBuilders({ key, inner, M }), fleetBuilders({ key, inner, M }), heliBuilders({ key, M }), liftBuilders({ M }), wingBuilders({ M }), motoBuilders({ key, M }), newBuilders({ key, inner, M }), builders1({ key, inner, M }), builders2({ key, inner, M }), {
  rig: rigBuilder({ M }), // 15：步行任務的機具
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
  { name: 'hero', rim: 'y', wf: 1.42, wr: -1.38, tx: 0.86, r: 0.37, tw: 0.15, jet: [0.27, 0.5, -2.42], eye: [1.06, 0.62] }, { name: 'sedan', rim: 'five', dish: 0.03, wf: 1.42, wr: -1.36, tx: 0.785, r: 0.34, tw: 0.12, jet: [0.46, 0.32, -2.38], eye: [1.29, 0.65] }, { name: 'van', rim: 'eight', dish: 0.03, wf: 1.95, wr: -1.75, tx: 0.88, r: 0.37, tw: 0.14, jet: [0.6, 0.35, -3.1], eye: [1.72, 1.6] }, { name: 'av' }, { name: 'train' },
  { name: 'police', rim: 'five', dish: 0.03, wf: 1.42, wr: -1.36, tx: 0.785, r: 0.34, tw: 0.12, eye: [1.29, 0.65] }, { name: 'truck', rim: 'eight', dish: 0.04, wf: 2.65, wr: -2.05, ax: [-3.1], tx: 1.0, r: 0.5, tw: 0.17 },
  ...GARAGE_TYPES, // 7–11：車庫車款
  { name: 'turret' }, // 12：車頂砲塔，跟車一樣用實例畫，倒影裡也看得到
  ...FLEET_TYPES, // 13 無人計程車、14 公車
  { name: 'rig' }, // 15：無人機、終端、貨箱…（rig.js）
  { name: 'heli', nose: [1.15, 3.0], eye: [1.75, 1.5] }, { name: 'rotor' }, { name: 'lift' }, { name: 'wing' }, MOTO_TYPE, { name: 'rider', lod: true }, { name: 'doll', lod: true }, ...NEW_TYPES /* 23～25（newcars.js） */, ...TYPES1, ...TYPES2 /* 26～29（future1.js、future2.js） */, /* 20～22：機車、騎士、摔車的騎士（moto.js） */ // 16、17：直升機與旋翼（heli.js）
];

function smoothNormals(p, crease = 0.82) { // 位置相同的頂點共用法線；用整數編號代替字串，省下一半以上的時間
  const m = p.length / 3, n = m / 3, fn = new Float32Array(m), len = new Float64Array(n), map = new Map(), id = new Int32Array(m), next = new Int32Array(m).fill(-1), head = [], tail = [], out = new Float32Array(p.length), Q = (v) => Math.round(v * 500) + 65536;
  for (let t = 0; t < n; t++) { const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2], x = fn[t * 3] = ay * bz - az * by, y = fn[t * 3 + 1] = az * bx - ax * bz, z = fn[t * 3 + 2] = ax * by - ay * bx; len[t] = Math.sqrt(x * x + y * y + z * z) || 1e-9; }
  for (let v = 0; v < m; v++) { const o = v * 3, k = (Q(p[o]) * 131072 + Q(p[o + 1])) * 131072 + Q(p[o + 2]); let g = map.get(k); if (g === undefined) { map.set(k, g = head.length); head.push(v); } else next[tail[g]] = v; tail[g] = v; id[v] = g; }
  for (let v = 0; v < m; v++) { const t = (v / 3 | 0) * 3, fx = fn[t], fy = fn[t + 1], fz = fn[t + 2], c = crease * len[t / 3]; let x = 0, y = 0, z = 0; for (let e = head[id[v]]; e >= 0; e = next[e]) { const u = e / 3 | 0, q = u * 3, a = fn[q], b = fn[q + 1], d = fn[q + 2]; if (fx * a + fy * b + fz * d > c * len[u]) { x += a; y += b; z += d; } } const l = Math.sqrt(x * x + y * y + z * z) || 1, i = v * 3; out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; }
  return out;
}
export const pack = (S) => { const pos = new Float32Array(S.p), normal = smoothNormals(pos), mat = new Float32Array(S.m.length * 3); S.m.forEach((m, i) => mat.fill(m, i * 3, i * 3 + 3)); return { pos, normal, mat }; };

/** 合併位置、法線、材質都相同的頂點，改用索引：記憶體少一大半，顯示卡要算的頂點也少 */
export function weld(g) {
  if (!g || g.index) return g; const n = g.mat.length, index = new Uint32Array(n), P = new Uint32Array(g.pos.buffer, g.pos.byteOffset, n * 3), N = g.normal; let size = 1; while (size < n * 2) size <<= 1; const T = new Int32Array(size).fill(-1), keep = new Uint32Array(n); let k = 0;
  const q = new Int32Array(n); for (let i = 0; i < n; i++) q[i] = (Math.round(N[i * 3] * 511) + 512) << 20 | (Math.round(N[i * 3 + 1] * 511) + 512) << 10 | (Math.round(N[i * 3 + 2] * 511) + 512);
  for (let i = 0; i < n; i++) { const o = i * 3; let h = (Math.imul(P[o], 73856093) ^ Math.imul(P[o + 1], 19349663) ^ Math.imul(P[o + 2], 83492791) ^ Math.imul(q[i], 2654435761 | 0) ^ g.mat[i] * 7919) >>> 0; h = (h ^ h >>> 15) & size - 1; for (;;) { const j = T[h]; if (j < 0) { T[h] = k; keep[k] = i; index[i] = k++; break; } const m = keep[j], e = m * 3; if (P[e] === P[o] && P[e + 1] === P[o + 1] && P[e + 2] === P[o + 2] && q[m] === q[i] && g.mat[m] === g.mat[i]) { index[i] = j; break; } h = h + 1 & size - 1; } }
  const pos = new Float32Array(k * 3), normal = new Float32Array(k * 3), mat = new Float32Array(k); for (let j = 0; j < k; j++) { const o = keep[j] * 3; for (let a = 0; a < 3; a++) { pos[j * 3 + a] = g.pos[o + a]; normal[j * 3 + a] = N[o + a]; } mat[j] = g.mat[keep[j]]; }
  const { pos: _p, normal: _n, mat: _m, ...rest } = g; return { ...rest, pos, normal, mat, index: k < 65536 ? Uint16Array.from(index) : index };
}
/** 還原成每三個頂點一個三角形（座艙、踩車頂要逐面看） */
export function unweld(g) { const I = g.index; if (!I) return g; const n = I.length, pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), mat = new Float32Array(n); for (let i = 0; i < n; i++) { const o = I[i] * 3; for (let a = 0; a < 3; a++) { pos[i * 3 + a] = g.pos[o + a]; normal[i * 3 + a] = g.normal[o + a]; } mat[i] = g.mat[I[i]]; } return { pos, normal, mat }; }

/** 從完整車身挑出單一零件（沿用車身座標）；脫落後當成獨立剛體畫 */
function split(g) {
  const out = {}; for (let t = 0; t < g.mat.length; t += 3) { const id = Math.floor(g.mat[t] / 100); if (id) (out[id] ||= []).push(t); }
  for (const id in out) { const l = out[id], n = l.length * 9, pos = new Float32Array(n), normal = new Float32Array(n), mat = new Float32Array(l.length * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    l.forEach((t, i) => { pos.set(g.pos.subarray(t * 3, t * 3 + 9), i * 9); normal.set(g.normal.subarray(t * 3, t * 3 + 9), i * 9); mat.fill(g.mat[t] % 100, i * 3, i * 3 + 3); }); // 材質去掉零件編號，畫的時候才不會被當成「已脫落」
    for (let i = 0; i < n; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } out[id] = { pos, normal, mat, c: lo.map((v, i) => (v + hi[i]) / 2), h: lo.map((v, i) => Math.max(0.02, (hi[i] - v) / 2)) }; }
  return out;
}

export function buildCars() {
  const parts = [], raster = [], far = [], nodes = [], tris = [], meta = [], quant = []; let nb = 0, tb = 0;
  for (const T of TYPES) {
    const H = new Soup(); builders[T.name](H, true); raster.push(pack(H)); parts.push(split(raster[raster.length - 1]));
    const S = new Soup(); builders[T.name](S, false); far.push(T.r || T.lod ? pack(S) : null); /* 遠處的車直接用光追低模畫 */ if (T.r) for (const z of [T.wf, T.wr, ...(T.ax || [])]) for (const s of T.bike ? [1] : [-1, 1]) S.cylX(s * T.tx, T.r, z, T.r, T.tw, 10, M.RUBBER, M.BLACK);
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
  const wheels = {}; TYPES.forEach((T, t) => { if (T.rim) { const Q = new Soup(); buildWheel(Q, M, { style: T.rim, dish: T.dish, r: T.r, tw: T.tw }); if (T.bike) { const n = Q.p.length; for (let i = 0; i < n; i += 9) { const p = Q.p.slice(i, i + 9), k = Q.m[i / 9]; if (k === M.RUBBER || k === M.TREAD) continue; Q.tri([-p[0], p[1], p[2]], [-p[6], p[7], p[8]], [-p[3], p[4], p[5]], k); } const at = (x, r, i) => { const t = i / 48 * 6.28319; return [x, Math.sin(t) * r, Math.cos(t) * r]; }; for (const x of [0.077, -0.077]) for (let i = 0; i < 48; i++) Q.quad(at(x, 0.234, i), at(x, 0.24, i), at(x, 0.24, i + 1), at(x, 0.234, i + 1), M.GLOW); } /* 機車的輪子兩面都看得到，輪框一圈燈 */ wheels[t] = pack(Q); } }); for (const k in wheels) wheels[k] = weld(wheels[k]); return { raster: raster.map(weld), far: far.map(weld), parts: parts.map((q) => Object.fromEntries(Object.entries(q).map(([k, g]) => [k, weld(g)]))), wheel: weld(pack(W)), wheels, nodes: cat(nodes), tris: cat(tris), meta, quant };
}
