// 街道場景：夜市、麵攤轉角、販賣機牆、施工圍籬、公車轉運站、管線牆，以及散在各街的管束、配電箱、停車柱與垃圾堆。
// 用自己的亂數，並且在整座城市生成之後才執行：先查空位再放，不移動也不拿掉任何既有的東西。
import { hits } from './ways.js';
const { min, max, abs, floor, ceil, sin, cos, atan2, hypot } = Math;
const G = 0.15, CELL = 8, SW = 4.2; // 人行道高度、查詢格大小、人行道寬

export function dressStreets({ prims, solids, cables, steam, add, light, MAT, NEON, TILE, rng, P, N, halfW, RAIL_Z, districtOf }) {
  const Q = rng(9241), scenes = [], dim = (c, k) => c.map((v) => v * k);
  const DK = [0.045, 0.045, 0.05], ST = [0.13, 0.13, 0.135], RUST = [0.24, 0.105, 0.045], GALV = [0.3, 0.305, 0.31], INK = [0.01, 0.01, 0.01];

  // ---- 空位查詢：只收人行道附近的圖元 ----
  const map = new Map(), key = (i, j) => (i + 200) * 1000 + j + 200, band = (v, h) => { const k = Math.round(v / P), d = abs(v - k * P), w = halfW(k); return d + h > w - 1 && d - h < w + 7; };
  const put = (b) => { for (let i = floor(b[0] / CELL); i <= floor(b[1] / CELL); i++) for (let j = floor(b[4] / CELL); j <= floor(b[5] / CELL); j++) { const k = key(i, j), l = map.get(k); if (l) l.push(b); else map.set(k, [b]); } };
  for (const p of prims) { if (p.y - p.hy > 17 || p.y + p.hy < 0.2 || p.hx > 90 || p.hz > 90 || !(band(p.x, p.hx) || band(p.z, p.hz))) continue; const c = abs(cos(p.yaw)), s = abs(sin(p.yaw)), ex = c * p.hx + s * p.hz, ez = s * p.hx + c * p.hz; put([p.x - ex, p.x + ex, p.y - p.hy, p.y + p.hy, p.z - ez, p.z + ez, !p.yaw && p.hy > 1.4 && min(p.hx, p.hz) > 1.5 ? p : 0]); }
  for (const s of solids) if (max(s.hx, s.hz) < 12) { const r = s.yaw ? hypot(s.hx, s.hz) : 0; put([s.x - (r || s.hx), s.x + (r || s.hx), 0.2, 1.6, s.z - (r || s.hz), s.z + (r || s.hz), 0]); }
  const free = (x0, x1, y0, y1, z0, z1) => { for (let i = floor(x0 / CELL); i <= floor(x1 / CELL); i++) for (let j = floor(z0 / CELL); j <= floor(z1 / CELL); j++) for (const b of map.get(key(i, j)) || []) if (b[0] < x1 && b[1] > x0 && b[2] < y1 && b[3] > y0 && b[4] < z1 && b[5] > z0) return false; return true; };

  const fr = (v) => v - floor(v), h11 = (p) => { p = fr(p * 0.1031); p *= p + 33.33; p *= p + p; return fr(p); };

  // ---- 路段：u 沿街、d 由建築線往馬路（0 到 4.2），yaw 讓局部 +z 朝馬路 ----
  class Seg {
    constructor(ax, k, j, e) { const w = halfW(k) + SW; Object.assign(this, { ax, k, j, e, u0: j * P + halfW(j) + 9, u1: (j + 1) * P - halfW(j + 1) - 9 }); this.f = ax ? [0, -e] : [-e, 0]; this.t = [this.f[1], -this.f[0]]; this.sg = this.t[ax ? 0 : 1]; this.o = k * P + e * w; this.yaw = atan2(this.f[0], this.f[1]); this.dist = districtOf(...this.at(this.mid, 0)); }
    get mid() { return (this.u0 + this.u1) / 2; }
    at(u, d) { const c = this.o - this.e * d; return this.ax ? [u, c] : [c, u]; }
    box(u0, u1, d0, d1) { const a = this.at(u0, d0), b = this.at(u1, d1); return [min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])]; }
    ok(u, hu, d0, d1, y0, y1) { if (u - hu < this.u0 || u + hu > this.u1) return false; const b = this.box(u - hu, u + hu, d0, d1); return free(b[0], b[1], y0, y1, b[2], b[3]) && !hits(b[0], b[1], b[2], b[3], y0 - 1, y1, 1); }
    take(u, hu, d0, d1, y0, y1) { const b = this.box(u - hu, u + hu, d0, d1); put([b[0], b[1], y0, y1, b[2], b[3], 0]); }
    solid(u, d, hu, hd) { const [x, z] = this.at(u, d); solids.push(this.ax ? { x, z, hx: hu, hz: hd } : { x, z, hx: hd, hz: hu }); }
    /** 高度 y 處的牆面在 d 的哪裡；找不到傳回 null */
    wall(u, y, who) { const [x, z] = this.at(u, 0), a = this.ax ? 0 : 4, c = 4 - a; let r = null, w = null; for (const o of [0, -3]) { const [qx, qz] = o ? this.at(u, o) : [x, z]; for (const b of map.get(key(floor(qx / CELL), floor(qz / CELL))) || []) { if (!b[6] || b[2] > y || b[3] < y || b[a] > u || b[a + 1] < u) continue; const d = this.e > 0 ? this.o - b[c] : b[c + 1] - this.o; if (d < 1.5 && d > -3 && (r === null || d > r)) { r = d; w = b[6]; } } } return who ? w : r; }
    /** u 前面是哪一格店面：最近的柱子在哪、鐵門是不是拉下來（格子與亂數和店面材質的算法一致）；不是店面傳回 null */
    shop(u) { const p = this.wall(u, 2, true); if (!p || p.mat !== MAT.STORE) return null; const c = this.ax ? p.x : p.z, L = 2 * (this.ax ? p.hx : p.hz), n = max(1, floor(L / 5.2)), cs = L / n, v = (u - c) * this.sg + L / 2, k = min(n - 1, floor(v / cs)), b = max(0.35, min(L - 0.35, Math.round(v / cs) * cs)); return { post: c + (b - L / 2) * this.sg, shut: h11(k * 7.3 + (p.seed * 61 + floor(this.f[0] * 3 + this.f[1] * 7 + 0.5)) * 3.1) < 0.36 }; }
    /** 這一段不會擋到開著的店面：要嘛靠柱子，要嘛鐵門拉下 */
    dull(u, hu) { for (const q of [-hu, -hu / 2, 0, hu / 2, hu]) { const o = this.shop(u + q); if (o && !o.shut && abs(o.post - u - q) > 0.5) return false; } return true; }
  }
  let S = null, U = 0; // 目前的路段與中心
  /** 放一塊：u 沿街、y 離人行道面、d 離建築線；預設不進光追 */
  const B = (u, y, d, hu, hy, hd, mat, o = {}) => { const [x, z] = S.at(U + u * S.sg, d); return add(x, G + y, z, hu, hy, hd, mat, { rt: false, seed: Q(), yaw: S.yaw, ...o }); };
  const V3 = (t, k) => [t[0] * k, 0, t[1] * k], pos = (u, y, d) => { const [x, z] = S.at(U + u * S.sg, d); return [x, G + y, z]; };
  const down = (u, y, d, hu, hd, c, k, fog = 0.3) => light(pos(u, y, d), V3(S.t, hu), V3(S.f, hd), dim(c, k), { fog });
  const front = (u, y, d, hu, hy, c, k, fog = 0.3) => light(pos(u, y, d), V3(S.t, hu), [0, hy, 0], dim(c, k), { fog });
  const sign = (u, y, d, w, h, tile, em) => { B(u, y, d, w / 2 + 0.05, h / 2 + 0.05, 0.05, MAT.FRAME, { col: [0.03, 0.03, 0.035] }); B(u, y, d + 0.07, w / 2, h / 2, 0.035, MAT.SIGN, { prm: tile, em, col: [1, 1, 1] }); };
  const cable = (a, b, sag, o = {}) => cables.push({ a, b, sag, seg: 8, ...o });
  const vapor = (u, y, d, k) => steam.push([...pos(u, y, d), k]);

  // ---- 小物 ----
  const stool = (u, d, c = [0.22, 0.03, 0.03]) => { B(u, 0.23, d, 0.035, 0.23, 0.035, MAT.DARK, { cyl: true, col: ST }); B(u, 0.48, d, 0.17, 0.035, 0.17, MAT.CLOTH, { cyl: true, col: c }); B(u, 0.02, d, 0.14, 0.02, 0.14, MAT.DARK, { cyl: true, col: ST }); };
  const lantern = (u, y, d, c, r = 0.14, em = 6) => { B(u, y, d, r, r * 1.15, r, MAT.LAMP, { cyl: true, col: c, em }); for (const s of [-1, 1]) B(u, y + s * r * 1.2, d, r * 0.65, 0.025, r * 0.65, MAT.DARK, { cyl: true, col: INK }); };
  const bags = (u, d, n) => { for (let i = 0; i < n; i++) { const r = Q.range(0.2, 0.3), x = u + (i - (n - 1) / 2) * 0.38; B(x, r * 0.72, d + Q.range(-0.12, 0.12), r, r * 0.72, r * 0.85, MAT.DARK, { col: Q.pick([[0.018, 0.018, 0.022], [0.03, 0.03, 0.04], [0.02, 0.035, 0.05]]), yaw: Q() * 3 }); if (Q.chance(0.6)) B(x, r * 1.5, d, 0.05, 0.06, 0.05, MAT.DARK, { col: [0.02, 0.02, 0.025] }); } };
  const crates = (u, d, n) => { for (let i = 0; i < n; i++) { const c = Q.pick([[0.16, 0.1, 0.05], [0.03, 0.1, 0.13], [0.2, 0.06, 0.03], [0.05, 0.11, 0.05]]), y = 0.17 + i * 0.35; B(u + Q.range(-0.04, 0.04), y, d, 0.32, 0.17, 0.24, MAT.FRAME, { col: c }); B(u, y + 0.06, d + 0.245, 0.12, 0.025, 0.01, MAT.DARK, { col: INK }); } };
  const cone = (u, d) => { B(u, 0.03, d, 0.19, 0.03, 0.19, MAT.CLOTH, { col: [0.3, 0.07, 0.01] }); [[0.13, 0.17], [0.095, 0.4], [0.055, 0.6]].forEach(([r, y], i) => B(u, y, d, r, 0.12, r, MAT.CLOTH, { cyl: true, col: i === 1 ? [0.45, 0.44, 0.42] : [0.38, 0.08, 0.01] })); };
  const beacon = (u, y, d, c = NEON.orange) => { B(u, y, d, 0.075, 0.08, 0.075, MAT.LAMP, { cyl: true, col: c, em: 16, prm: 1 }); B(u, y - 0.1, d, 0.09, 0.03, 0.09, MAT.DARK, { cyl: true, col: DK }); };

  // ---- 夜市攤：棚布條紋、吊燈、貨架與椅凳 ----
  const PAL = ['#a01828', '#0c6a78', '#a86a10', '#5a2c98', '#1c7a48'].map((h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2))), CREAM = [0.3, 0.27, 0.22];
  const awning = (w, y, d0, d1, drop, c, n) => { // 斜棚：一整片進光追，條紋與垂邊只畫出來
    const m = (d0 + d1) / 2, h = (d1 - d0) / 2, k = -drop / (d1 - d0); B(0, y - drop / 2 - 0.035, m, w, 0.025, h - 0.02, MAT.CLOTH, { col: dim(c, 0.6), slope: k, rt: true });
    for (let i = 0; i < n; i++) { const u = -w + (i + 0.5) * 2 * w / n, q = i % 2 ? CREAM : c; B(u, y - drop / 2, m, w / n, 0.02, h, MAT.CLOTH, { col: q, slope: k }); B(u, y - drop - 0.12, d1, w / n, 0.12 + (i % 2) * 0.03, 0.015, MAT.CLOTH, { col: q }); } };
  const GOODS = [
    (w) => { for (const u of [-0.8, 0, 0.75]) { B(u, 1.1, 1.3, 0.24, 0.16, 0.24, MAT.METAL, { cyl: true, col: GALV }); B(u, 1.28, 1.3, 0.25, 0.02, 0.25, MAT.DARK, { cyl: true, col: [0.3, 0.3, 0.3] }); } for (let i = 0; i < 6; i++) B(-w + 0.4 + i * 0.36, 1.62, 0.55, 0.09, 0.05, 0.09, MAT.CLOTH, { cyl: true, col: Q.pick([CREAM, PAL[0], PAL[1]]) }); vapor(0, 1.35, 1.3, 0.9); }, // 熱食
    (w) => { for (let i = 0; i < 5; i++) { const u = -w + 0.42 + i * (w * 2 - 0.84) / 4, c = [[0.5, 0.05, 0.02], [0.5, 0.2, 0.01], [0.16, 0.36, 0.03], [0.45, 0.36, 0.03], [0.32, 0.03, 0.12]][i]; B(u, 1.05, 1.32, 0.24, 0.07, 0.24, MAT.FRAME, { col: [0.17, 0.1, 0.05] }); for (const [a, b] of [[-0.1, -0.1], [0.1, -0.08], [-0.09, 0.1], [0.11, 0.1]]) B(u + a, 1.16, 1.32 + b, 0.085, 0.07, 0.085, MAT.CLOTH, { cyl: true, col: c }); } }, // 水果
    (w) => { for (let i = 0; i < 6; i++) { const u = -w + 0.35 + i * (w * 2 - 0.7) / 5, c = NEON[Q.pick(['cyan', 'pink', 'green', 'yellow', 'white'])]; B(u, 1.12, 1.2, 0.17, 0.12, 0.06, MAT.DARK, { col: DK }); B(u, 1.13, 1.265, 0.14, 0.085, 0.01, MAT.NEON, { col: c, em: 1.6 }); if (i % 2) B(u, 1.0, 1.46, 0.12, 0.025, 0.07, MAT.METAL, { col: ST }); } for (let i = 0; i < 4; i++) B(-0.9 + i * 0.6, 1.7, 0.5, 0.05, 0.16, 0.05, MAT.NEON, { cyl: true, col: NEON[Q.pick(['cyan', 'pink', 'purple', 'green'])], em: 2.2 }); }, // 二手電子
    (w) => { for (let i = 0; i < 9; i++) { const u = -w + 0.3 + i * (w * 2 - 0.6) / 8; B(u, 1.75, 1.75, 0.12, 0.26 + Q() * 0.04, 0.02, MAT.CLOTH, { col: Q.pick([...PAL, CREAM]) }); if (i % 2) B(u, 1.03, 1.32, 0.17, 0.05, 0.2, MAT.CLOTH, { col: Q.pick(PAL) }); } B(0, 2.06, 1.75, w - 0.1, 0.015, 0.015, MAT.DARK, { col: ST }); }, // 布料
  ];
  /** 客人站的位置（面向攤位），給 people.js 用 */
  const crowd = (d, ...us) => { for (const u of us) { const [x, z] = S.at(U + u, d); scenes.crowd.push({ x, z, yaw: S.yaw + Math.PI }); } }; scenes.crowd = [];
  let board = 0; const market = (kind) => {
    const w = 1.45, c = Q.pick(PAL), warm = Q.chance(0.72) ? NEON.warm : NEON[Q.pick(['cyan', 'pink', 'green'])];
    B(0, 0.47, 1.3, w, 0.47, 0.34, MAT.METAL, { col: [0.12, 0.075, 0.05], rt: true }); B(0, 0.96, 1.32, w + 0.06, 0.025, 0.4, MAT.DARK, { col: [0.16, 0.12, 0.08] }); for (let i = 0; i < 4; i++) B(-w * 0.75 + i * w / 2, 0.55, 1.655, w / 4 - 0.02, 0.36, 0.012, MAT.CLOTH, { col: i % 2 ? dim(CREAM, 0.6) : dim(c, 0.8) });
    for (const u of [-w, w]) { B(u, 1.36, 0.42, 0.032, 1.36, 0.032, MAT.DARK, { col: ST }); B(u, 1.17, 1.95, 0.032, 1.17, 0.032, MAT.DARK, { col: ST }); } B(0, 1.45, 0.38, w, 1.0, 0.02, MAT.CLOTH, { col: dim(c, 0.5).map((v) => v + 0.02), rt: true });
    for (const y of [1.18, 1.55]) B(0, y, 0.55, w - 0.05, 0.02, 0.15, MAT.DARK, { col: [0.12, 0.08, 0.05] }); for (let i = 0; i < 7; i++) { const h = Q.range(0.07, 0.15); B(-w + 0.22 + i * 0.42, 1.2 + h, 0.55, Q.range(0.08, 0.15), h, 0.1, MAT.CLOTH, { col: Q.pick([...PAL, CREAM, [0.35, 0.12, 0.02]]) }); }
    awning(w + 0.18, 2.78, 0.3, 2.25, 0.42, c, 7); GOODS[kind](w);
    for (const u of [-0.75, 0.75]) { B(u, 2.32, 1.35, 0.008, 0.2, 0.008, MAT.DARK, { col: INK }); B(u, 2.1, 1.35, 0.075, 0.07, 0.075, MAT.LAMP, { cyl: true, col: warm, em: 13 }); B(u, 2.19, 1.35, 0.15, 0.02, 0.15, MAT.DARK, { cyl: true, col: DK }); } down(0, 2.02, 1.35, 0.95, 0.2, warm, 75, 0.12);
    lantern(-w - 0.02, 1.95, 2.2, Q.chance(0.6) ? NEON.red : NEON.orange, 0.13, 5); if (Q.chance(0.75)) { sign(0, 3.1, 1.2, 2.2, 0.55, TILE.HORI + [11, 10, 4, 1, 15, 5, 2][board++ % 7], 3.2); for (const u of [-0.9, 0.9]) B(u, 2.75, 1.2, 0.02, 0.14, 0.02, MAT.DARK, { col: ST }); }
    if (kind === 0) for (const u of [-0.9, -0.1, 0.7]) stool(u, 2.05); else if (Q.chance(0.6)) crates(w - 0.35, 2.0, Q.int(1, 2));
    S.solid(U, 1.15, w + 0.05, 0.85); S.take(U, w + 0.25, 0.25, 2.5, G, 3.6); crowd(2.75, -0.95, 0, 0.95);
  };
  /** 路段上依序找空位 */
  const scan = (s, hu, d0, d1, h, step, fn, u0 = s.u0, u1 = s.u1) => { const l = []; for (let u = u0 + hu; u <= u1 - hu; u += 0.4) if (s.ok(u, hu, d0, d1, G + 0.08, G + h)) { l.push(u); if (fn) { S = s; U = u; fn(l.length - 1); } u += step - 0.4; } return l; };

  // ---- 麵攤轉角：吧檯、暖簾、排煙管與大燈籠 ----
  const noodle = () => {
    const w = 3.1, warm = NEON.warm; crowd(2.8, -2.2, -1.1, 0, 1.1, 2.2); B(0, 0.5, 1.45, w, 0.5, 0.22, MAT.METAL, { col: [0.13, 0.06, 0.035], rt: true }); B(0, 1.03, 1.5, w + 0.08, 0.035, 0.36, MAT.CLOTH, { col: [0.2, 0.1, 0.045], rt: true }); for (let i = 0; i < 12; i++) B(-w + 0.26 + i * 0.507, 0.5, 1.68, 0.22, 0.42, 0.015, MAT.CLOTH, { col: i % 2 ? [0.15, 0.07, 0.035] : [0.11, 0.05, 0.028] });
    B(0, 1.45, 0.34, w, 1.3, 0.04, MAT.CLOTH, { col: [0.24, 0.13, 0.07], rt: true }); for (const u of [-w, w]) { B(u, 1.45, 0.85, 0.05, 1.3, 0.55, MAT.CLOTH, { col: [0.13, 0.03, 0.025], rt: true }); B(u, 1.3, 2.1, 0.05, 1.3, 0.05, MAT.CLOTH, { col: [0.13, 0.03, 0.025] }); }
    B(0, 2.76, 1.3, w + 0.25, 0.06, 1.05, MAT.DARK, { col: [0.05, 0.035, 0.03], rt: true }); for (let i = 0; i < 9; i++) B(-w + 0.35 + i * 0.68, 2.8, 1.35, 0.03, 0.05, 1.12, MAT.DARK, { col: [0.09, 0.05, 0.035] }); B(0, 2.66, 2.34, w + 0.2, 0.025, 0.02, MAT.NEON, { col: NEON.red, em: 6 });
    for (let i = 0; i < 9; i++) if (i !== 4) B(-w + 0.35 + i * 0.68, 2.36, 2.2, 0.3, 0.26, 0.012, MAT.CLOTH, { col: i % 2 ? [0.02, 0.05, 0.13] : [0.26, 0.025, 0.02] }); // 暖簾
    for (let r = 0; r < 2; r++) { B(0, 1.5 + r * 0.42, 0.52, w - 0.3, 0.02, 0.14, MAT.DARK, { col: [0.13, 0.07, 0.04] }); for (let i = 0; i < 12; i++) { const h = Q.range(0.06, 0.14); B(-w + 0.6 + i * 0.46, 1.52 + r * 0.42 + h, 0.52, Q.range(0.05, 0.1), h, 0.08, MAT.CLOTH, { cyl: Q.chance(0.6), col: Q.pick([...PAL, CREAM, CREAM]) }); } }
    for (const u of [-2.1, -1.4]) { B(u, 1.2, 0.95, 0.27, 0.22, 0.27, MAT.METAL, { cyl: true, col: GALV }); vapor(u, 1.5, 0.95, 1); } B(-1.75, 0.49, 0.95, 0.8, 0.49, 0.27, MAT.DARK, { col: ST }); for (let i = 0; i < 6; i++) { const u = -2.4 + i * 0.95; B(u, 1.11, 1.55, 0.11, 0.045, 0.11, MAT.CLOTH, { cyl: true, col: i % 2 ? CREAM : PAL[0] }); stool(u, 2.0); }
    for (const u of [-2, 0, 2]) { B(u, 2.5, 1.25, 0.01, 0.2, 0.01, MAT.DARK, { col: INK }); B(u, 2.27, 1.25, 0.1, 0.07, 0.1, MAT.LAMP, { cyl: true, col: warm, em: 13 }); } down(0, 2.18, 1.25, 2.4, 0.25, warm, 70, 0.12);
    lantern(-w - 0.32, 1.85, 2.15, NEON.red, 0.27, 5); lantern(w + 0.32, 1.85, 2.15, NEON.red, 0.27, 5); for (const u of [-1, 1]) B(u * (w + 0.32), 2.43, 2.15, 0.01, 0.27, 0.01, MAT.DARK, { col: INK }); front(0, 2.25, 2.5, w, 0.3, NEON.red, 3); sign(0, 3.25, 1.9, 3.4, 0.85, TILE.HORI + 10, 4.2); front(0, 3.25, 2.05, 1.7, 0.42, NEON.orange, 4); for (const u of [-1.3, 1.3]) B(u, 2.84, 1.9, 0.03, 0.04, 0.03, MAT.DARK, { col: ST });
    B(2.35, 3.2, 0.62, 0.2, 0.45, 0.2, MAT.METAL, { col: GALV }); B(2.35, 3.75, 0.62, 0.27, 0.1, 0.27, MAT.DARK, { col: ST }); vapor(2.35, 4, 0.62, 1.4);
    S.solid(U, 1, w + 0.1, 0.8); S.take(U, w + 0.7, 0.2, 2.6, G, 4);
  };

  // ---- 販賣機牆：棚架、一排機台、回收桶與長椅 ----
  const vendor = (u, c, tall) => { const h = tall ? 1.05 : 0.95; B(u, h, 0.72, 0.5, h, 0.38, MAT.DARK, { col: dim(c, 0.18).map((v) => v + 0.015), rt: true }); B(u, h + 0.26, 1.115, 0.44, h - 0.36, 0.02, MAT.NEON, { col: c, em: 2.4, prm: 2 }); B(u, 0.36, 1.12, 0.32, 0.1, 0.02, MAT.DARK, { col: INK }); };
  const vending = (n) => {
    const w = n * 0.53; for (let i = 0; i < n; i++) vendor((i - (n - 1) / 2) * 1.05, NEON[['cyan', 'white', 'pink', 'green', 'yellow', 'white', 'orange'][(i + abs(floor(U))) % 7]], i % 3 === 1);
    B(0, 2.52, 1.0, w + 0.25, 0.05, 0.75, MAT.DARK, { col: DK, rt: true }); for (const u of [-w - 0.15, w + 0.15]) B(u, 1.25, 1.65, 0.035, 1.25, 0.035, MAT.DARK, { col: ST }); const c = NEON[Q.pick(['cyan', 'pink'])]; B(0, 2.52, 1.77, w + 0.25, 0.03, 0.02, MAT.NEON, { col: c, em: 7 }); B(0, 2.43, 1.2, w - 0.2, 0.025, 0.04, MAT.LAMP, { col: NEON.white, em: 9 });
    front(0, 1.4, 1.25, w * 0.85, 0.6, NEON.white, 3); down(0, 2.38, 1.3, w * 0.9, 0.2, c, 9); sign(0, 2.98, 1.3, min(3.2, w * 1.4), min(0.8, w * 0.35), TILE.HORI + [0, 4][Q.int(0, 1)], 3.4);
    for (const [u, q] of [[w + 0.55, PAL[1]], [w + 0.95, PAL[4]]]) { B(u, 0.45, 0.8, 0.17, 0.45, 0.2, MAT.METAL, { col: dim(q, 0.7) }); B(u, 0.93, 0.8, 0.185, 0.035, 0.215, MAT.DARK, { col: DK }); B(u, 0.78, 1.01, 0.09, 0.03, 0.01, MAT.DARK, { col: INK }); } if (n > 4) bags(-w - 0.7, 0.75, 2);
    S.solid(U, 0.75, w, 0.45); S.take(U, w + 1.1, 0.2, 1.8, G, 3.5);
  };

  // ---- 施工圍籬：鷹架、防塵網、警示燈、交通錐與管料 ----
  const works = (L, H) => {
    const OR = [0.36, 0.09, 0.012], n = ceil(L / 2.1), bay = L / n, lv = Math.round(H / 2), net = [0.04, 0.2, 0.14]; for (let i = 0; i <= n; i++) for (const d of [0.55, 1.5]) B(-L / 2 + i * bay, H / 2 + 0.3, d, 0.03, H / 2 + 0.3, 0.03, MAT.DARK, { col: GALV, rt: d > 1 && i % 2 === 0 });
    for (let k = 1; k <= lv; k++) { const y = k * 2; B(0, y, 1.02, L / 2, 0.03, 0.5, MAT.CLOTH, { col: [0.15, 0.1, 0.055], rt: true }); for (const q of [0.55, 1.05]) if (q < 1 || k < lv) B(0, y + q, 1.52, L / 2, 0.02, 0.02, MAT.DARK, { col: q > 1 ? OR : GALV }); B(0, y + 0.1, 1.53, L / 2, 0.08, 0.012, MAT.CLOTH, { col: [0.3, 0.2, 0.02] }); }
    for (let i = 0; i < n; i++) for (let k = 0; k < lv; k++) { const u = -L / 2 + (i + 0.5) * bay; if ((i + k) % 3 === 0) { const [x, z] = S.at(U + u * S.sg, 1.57); add(x, G + k * 2 + 1, z, 0.018, 0.03, bay / 2, MAT.DARK, { rt: false, seed: Q(), col: GALV, yaw: S.yaw + Math.PI / 2, slope: ((i + k) % 2 ? 1 : -1) * 1.9 / bay }); } if (k > 0 && Q.chance(0.55)) { const h = Q.range(0.75, 0.96); B(u, k * 2 + 2 - h, 1.6, bay / 2 - 0.02, h, 0.008, MAT.CLOTH, { col: Q.chance(0.8) ? net : [0.06, 0.12, 0.26] }); } }
    const m = Math.round(L / 1.15), g = L / m; for (let i = 0; i < m; i++) { const u = -L / 2 + (i + 0.5) * g; if (i === m >> 1) continue; B(u, 0.95, 2.05, g / 2 - 0.02, 0.95, 0.03, MAT.METAL, { col: i % 2 ? [0.2, 0.2, 0.19] : [0.12, 0.13, 0.14], rt: true }); for (let q = 0; q < 4; q++) B(u + (q - 1.5) * g / 4, 1.62, 2.085, g / 8, 0.12, 0.008, MAT.CLOTH, { col: q % 2 ? INK : [0.42, 0.27, 0.01] }); if (i % 2 === 0) beacon(u, 2.03, 2.05, i % 4 ? NEON.red : NEON.orange); }
    for (let i = 0; i < 5; i++) cone(-L / 2 + 0.6 + i * (L - 1.2) / 4, 2.65); B(-L * 0.22, 1.0, 2.1, 0.9, 0.36, 0.02, MAT.CLOTH, { col: [0.45, 0.29, 0.01] }); for (let i = 0; i < 6; i++) B(-L * 0.22 - 0.72 + i * 0.29, 1.0, 2.125, 0.07, 0.29, 0.01, MAT.CLOTH, { col: INK });
    for (let i = 0; i < 5; i++) B(L * 0.2, 2.1 + (i > 2 ? 0.14 : 0), 0.75 + (i % 3) * 0.16 + (i > 2 ? 0.08 : 0), 1.5, 0.07, 0.07, MAT.METAL, { col: i % 2 ? RUST : GALV }); B(-L * 0.3, 2.33, 1, 0.4, 0.3, 0.3, MAT.FRAME, { col: [0.25, 0.16, 0.02] }); // 第一層堆的管料與工具箱
    for (const u of [-L * 0.33, L * 0.33]) { B(u, 3.88, 1.35, 0.3, 0.07, 0.1, MAT.LAMP, { col: NEON.warm, em: 13 }); down(u, 3.77, 1.35, 0.5, 0.2, NEON.warm, 420, 0.12); if (H > 7) { B(-u, 7.88, 1.35, 0.3, 0.07, 0.1, MAT.LAMP, { col: NEON.warm, em: 13 }); down(-u, 7.77, 1.35, 0.5, 0.2, NEON.warm, 420, 0.12); } }
    for (const u of [-L * 0.25, L * 0.25]) { B(u, 2.0, 2.3, 0.3, 0.1, 0.08, MAT.LAMP, { col: NEON.sodium, em: 10 }); B(u, 1.9, 2.17, 0.03, 0.03, 0.12, MAT.DARK, { col: ST }); const k = 0.16; light(pos(u, 2.14, 2.28), V3(S.t, 0.5), [S.f[0] * k * 0.75, k * 0.66, S.f[1] * k * 0.75], dim(NEON.sodium, 900), { fog: 0.12 }); } // 圍籬上的投光燈往鷹架照 for (const u of [-L / 2, L / 2]) beacon(u, H + 0.72, 1.5, NEON.red); down(0, 1.9, 2.3, L * 0.4, 0.12, NEON.orange, 3);
    S.solid(U, 1.25, L / 2, 0.95); S.take(U, L / 2 + 0.2, 0.2, 2.9, G, H + 1.2);
  };

  // ---- 公車轉運站：長棚、站名燈箱、動態螢幕與候車椅 ----
  const depot = () => {
    const w = 4.4, c = NEON.cyan; B(0, 2.62, 2.0, w + 0.2, 0.07, 0.95, MAT.METAL, { col: [0.06, 0.07, 0.08], rt: true }); B(0, 2.53, 2.92, w + 0.2, 0.05, 0.02, MAT.NEON, { col: c, em: 7 }); for (const u of [-w, -w / 3, w / 3, w]) { B(u, 1.28, 1.25, 0.05, 1.28, 0.05, MAT.DARK, { col: ST }); B(u, 2.49, 2.0, 0.035, 0.06, 0.85, MAT.DARK, { col: ST }); }
    for (let i = 0; i < 3; i++) { const u = (i - 1) * w * 2 / 3; B(u, 1.3, 1.2, w / 3 - 0.08, 0.95, 0.02, MAT.GLASS, { col: [0.02, 0.04, 0.045], rt: true }); B(u, 1.42, 1.24, w / 3 - 0.08, 0.025, 0.008, MAT.NEON, { col: c, em: 1.2 }); }
    for (const u of [-1.55, 1.45]) { B(u, 0.47, 1.62, 1.15, 0.035, 0.2, MAT.METAL, { col: GALV, rt: true }); for (const q of [-0.9, 0, 0.9]) B(u + q, 0.23, 1.62, 0.04, 0.23, 0.15, MAT.DARK, { col: ST }); for (const q of [-0.4, 0.4]) B(u + q, 0.62, 1.62, 0.025, 0.12, 0.17, MAT.DARK, { col: ST }); }
    B(-w - 0.45, 1.3, 1.95, 0.08, 1.3, 0.62, MAT.FRAME, { col: [0.035, 0.035, 0.04], rt: true }); const [px, pz] = S.at(U - (w + 0.45) * S.sg, 1.95); add(px, G + 1.45, pz, 0.5, 1.0, 0.1, MAT.SIGN, { rt: false, seed: Q(), yaw: S.yaw + Math.PI / 2, prm: 1, em: 2.6, col: [1, 1, 1] });
    B(0, 2.2, 1.55, 1.35, 0.25, 0.05, MAT.DARK, { col: [0.02, 0.02, 0.02], rt: true }); for (let r = 0; r < 3; r++) { let u = -1.2; while (u < 0.7) { const l = Q.range(0.06, 0.2); B(u + l, 2.34 - r * 0.14, 1.61, l, 0.028, 0.008, MAT.NEON, { col: r ? NEON.orange : NEON.yellow, em: 3.2 }); u += l * 2 + 0.07; } B(1.12, 2.34 - r * 0.14, 1.61, 0.12, 0.028, 0.008, MAT.NEON, { col: r === 1 ? NEON.red : NEON.green, em: 3.2 }); } // 到站時刻點陣
    B(w + 0.5, 1.9, 3.1, 0.05, 1.9, 0.05, MAT.DARK, { cyl: true, col: ST }); B(w + 0.5, 3.3, 3.1, 0.42, 0.42, 0.05, MAT.FRAME, { col: [0.02, 0.05, 0.08] }); B(w + 0.5, 3.3, 3.16, 0.35, 0.35, 0.02, MAT.NEON, { col: c, em: 1.8 }); B(w + 0.5, 3.36, 3.185, 0.22, 0.17, 0.01, MAT.DARK, { col: INK }); B(w + 0.5, 3.42, 3.2, 0.17, 0.06, 0.006, MAT.NEON, { col: NEON.white, em: 3 }); for (const q of [-0.13, 0.13]) B(w + 0.5 + q, 3.14, 3.185, 0.05, 0.05, 0.01, MAT.DARK, { col: INK }); // 站牌
    sign(0, 3.09, 2.55, 3.0, 0.65, TILE.HORI + 13, 3); for (const u of [-1.2, 1.2]) B(u, 2.71, 2.55, 0.025, 0.04, 0.025, MAT.DARK, { col: ST }); for (let i = 0; i < 18; i++) B(-w + 0.25 + i * w * 2 / 18, 0.012, 3.78, 0.2, 0.012, 0.14, MAT.CLOTH, { col: [0.36, 0.25, 0.015] }); // 導盲磚
    B(0, 2.52, 2.0, w - 0.3, 0.02, 0.05, MAT.LAMP, { col: NEON.white, em: 10 }); down(0, 2.46, 2.0, w - 0.4, 0.2, NEON.white, 34, 0.12); down(0, 2.44, 2.95, w, 0.06, c, 12); vendor(-w - 1.8, NEON.cyan, true); vendor(-w - 2.85, NEON.pink, false); front(-w - 2.3, 1.4, 1.25, 0.9, 0.6, NEON.white, 3); B(w - 0.35, 0.42, 1.65, 0.2, 0.42, 0.2, MAT.METAL, { cyl: true, col: ST });
    S.solid(U, 1.25, w, 0.15); S.solid(U - (w + 0.45) * S.sg, 1.95, 0.12, 0.62); S.solid(U - (w + 2.32) * S.sg, 0.75, 1.05, 0.42); S.solid(U + (w + 0.5) * S.sg, 3.1, 0.1, 0.1); S.take(U, w + 3.5, 0.2, 3.95, G, 3.8);
  };

  // ---- 牆面管束：各根粗細高低不同，每隔一段有固定架，頂端彎進牆裡 ----
  /** 從地面往上能爬多高（牆不能退太多、中途不能撞到招牌），爬不了傳回 0 */
  const reach = (s, u, hu, d1, tops) => { const w0 = s.wall(u, 2); if (w0 === null || w0 < -0.4 || w0 > 0.3) return 0; for (const h of tops) { if (!s.ok(u, hu, w0 + 0.05, d1, G + 0.08, h + 0.4)) continue; let ok = true; for (let y = 2; y <= h && ok; y += 2) for (const q of [-hu, 0, hu]) { const a = s.wall(u + q, y); if (a === null || a < -1.3) ok = false; } if (ok) return h; } return 0; };
  const pipes = (n, H, rich) => {
    const w0 = S.wall(U, 2), W = n * 0.27; for (let i = 0; i < n; i++) { const r = Q.pick([0.05, 0.07, 0.1, 0.12]), h = H - Q.range(0, H * 0.3) * (i % 3 ? 1 : 0), u = -W / 2 + (i + 0.5) * W / n, d = w0 + 0.32 + (i % 2) * 0.05, col = Q.pick([RUST, GALV, ST, [0.05, 0.1, 0.1], [0.2, 0.05, 0.03]]), t = S.wall(U + u * S.sg, G + h) ?? w0; B(u, h / 2, d, r, h / 2, r, MAT.DARK, { cyl: true, col, rt: rich && r > 0.08 }); B(u, h, (d + r + t) / 2, r, r, max(0.05, (d + r - t) / 2), MAT.DARK, { col });
      if (rich && i % 2) { const y = Q.range(1.1, 1.7); B(u, y, d + r + 0.05, 0.1, 0.1, 0.025, MAT.CLOTH, { col: [0.32, 0.03, 0.02] }); B(u, y + 0.35, d, r + 0.03, 0.04, r + 0.03, MAT.DARK, { cyl: true, col: ST }); } }
    for (let y = 1.6; y < H * 0.72; y += 2.3) { const t = S.wall(U, G + y) ?? w0; B(0, y, (w0 + 0.46 + t) / 2, W / 2 + 0.08, 0.035, max(0.05, (w0 + 0.46 - t) / 2), MAT.DARK, { col: DK }); } if (Q.chance(rich ? 1 : 0.45)) { const c = Q.pick([NEON.green, NEON.red, NEON.orange]); B(W / 2 + 0.22, 1.5, w0 + 0.16, 0.16, 0.24, 0.16, MAT.FRAME, { col: [0.09, 0.1, 0.1] }); B(W / 2 + 0.22, 1.6, w0 + 0.33, 0.03, 0.03, 0.01, MAT.NEON, { col: c, em: 7 }); }
    S.take(U, W / 2 + 0.4, 0, w0 + 0.6, G, H + 0.6);
  };
  const duct = (H) => { const w0 = S.wall(U, 2), c = [0.15, 0.155, 0.16], d = w0 + 0.42; B(0, H / 2 + 0.6, d, 0.36, H / 2 - 0.6, 0.28, MAT.METAL, { col: c, rt: true }); for (let y = 2; y < H; y += 1.5) B(0, y, d, 0.39, 0.03, 0.31, MAT.DARK, { col: ST }); const t = S.wall(U, G + H) ?? w0; B(0, H, (d + 0.32 + t) / 2, 0.4, 0.34, (d + 0.32 - t) / 2, MAT.METAL, { col: c }); B(0, 0.65, d, 0.5, 0.65, 0.38, MAT.METAL, { col: [0.1, 0.11, 0.11], rt: true }); for (let i = 0; i < 5; i++) B(0, 0.42 + i * 0.16, d + 0.39, 0.4, 0.045, 0.012, MAT.DARK, { col: [0.015, 0.015, 0.015] }); B(0.36, 1.22, d + 0.39, 0.03, 0.025, 0.01, MAT.NEON, { col: NEON.orange, em: 7 }); S.solid(U, d, 0.5, 0.38); S.take(U, 0.6, 0, d + 0.45, G, H + 0.6); };
  const cage = (u, y, c, k) => { const t = S.wall(U + u * S.sg, G + y) ?? 0, d = t + 0.95; B(u, y + 0.1, (t + d) / 2, 0.025, 0.025, (d - t) / 2, MAT.DARK, { col: ST }); B(u, y, d, 0.24, 0.06, 0.09, MAT.LAMP, { col: c, em: 13 }); B(u, y + 0.07, d, 0.28, 0.02, 0.13, MAT.DARK, { col: DK }); const [x, , z] = pos(u, 0, d), a = 0.72; light([x - S.f[0] * 0.05, G + y - 0.1, z - S.f[1] * 0.05], V3(S.t, 0.4), [S.f[0] * a * 0.16, -a * 0.16, S.f[1] * a * 0.16], dim(c, k), { fog: 0.12 }); }; // 往牆面斜照的工作燈
  const ductWall = (us, tops) => { // 直管之間再拉幾道橫管，配工作燈把牆面刷出來
    us.forEach((u, i) => { U = u; if (i % 3 === 1) duct(tops[i]); else pipes(i % 3 ? 5 : 6, tops[i], true); }); const a = us[0], b = us[us.length - 1]; U = (a + b) / 2; const w0 = S.wall(U, 2) ?? 0;
    for (const [y, r, c] of [[3.85, 0.09, RUST], [4.05, 0.06, GALV], [4.75, 0.12, GALV], [5.25, 0.1, [0.05, 0.13, 0.13]]]) for (let i = 0; i + 1 < us.length; i++) B((us[i] + us[i + 1]) / 2 * S.sg - U * S.sg, y, w0 + 0.6, (us[i + 1] - us[i]) / 2 + 0.03, r, r, MAT.DARK, { col: c });
    for (let i = 0; i + 1 < us.length; i++) cage(((us[i] + us[i + 1]) / 2 - U) * S.sg, i % 2 ? 6.6 : 3.9, i % 2 ? NEON.cyan : NEON.sodium, i % 2 ? 120 : 230);
  };

  // ---- 散件 ----
  const cabinet = () => { const w0 = S.wall(U, 2) ?? 0, n = Q.int(2, 3), d = w0 + 0.32; for (let i = 0; i < n; i++) { const h = Q.range(0.55, 0.85), u = (i - (n - 1) / 2) * 0.78; B(u, h, d, 0.36, h, 0.26, MAT.FRAME, { col: Q.pick([[0.08, 0.1, 0.09], [0.1, 0.1, 0.1], [0.06, 0.08, 0.1]]) }); B(u, h, d + 0.265, 0.008, h * 0.9, 0.005, MAT.DARK, { col: INK }); B(u + 0.24, h * 1.6, d + 0.27, 0.025, 0.025, 0.008, MAT.NEON, { col: Q.pick([NEON.green, NEON.green, NEON.red, NEON.orange]), em: 7 }); if (i % 2 === 0) B(u - 0.12, h * 1.3, d + 0.27, 0.11, 0.09, 0.006, MAT.CLOTH, { col: [0.38, 0.26, 0.01] }); B(u - 0.2, 0.35, w0 + 0.03, 0.03, 0.35, 0.03, MAT.DARK, { cyl: true, col: ST }); } S.solid(U, d, n * 0.39, 0.28); S.take(U, n * 0.42, 0, d + 0.4, G, 3); };
  const trash = () => { const k = Q.int(3, 5); bags(0, 0.55, k); if (Q.chance(0.6)) crates(k * 0.2 + 0.35, 0.5, Q.int(1, 3)); for (let i = 0; i < 4; i++) B(Q.range(-1, 1), 0.012, Q.range(0.9, 1.6), Q.range(0.05, 0.13), 0.01, Q.range(0.05, 0.1), MAT.CLOTH, { col: Q.pick([[0.3, 0.29, 0.26], [0.2, 0.15, 0.09], [0.25, 0.04, 0.03]]), yaw: Q() * 3 }); S.take(U, 1.3, 0.1, 1.1, G, 1.4); };
  const meter = () => { const c = Q.pick([NEON.cyan, NEON.green, NEON.orange]); B(0, 0.62, 3.62, 0.17, 0.62, 0.13, MAT.METAL, { col: [0.05, 0.055, 0.065], rt: true }); B(0, 1.32, 3.62, 0.2, 0.09, 0.16, MAT.DARK, { col: DK }); B(0, 1.05, 3.485, 0.12, 0.085, 0.008, MAT.NEON, { col: c, em: 2.6 }); B(0, 0.82, 3.485, 0.08, 0.02, 0.008, MAT.DARK, { col: INK }); B(0, 1.43, 3.62, 0.2, 0.018, 0.16, MAT.NEON, { col: c, em: 5 }); B(0, 1.05, 3.755, 0.1, 0.1, 0.008, MAT.NEON, { col: NEON.blue, em: 2 }); S.solid(U, 3.62, 0.18, 0.14); S.take(U, 0.3, 3.3, 3.9, G, 1.8); };
  const charger = () => { const c = Q.pick([NEON.green, NEON.cyan]); for (const u of [-1.4, 1.4]) { B(u, 0.8, 3.6, 0.24, 0.8, 0.14, MAT.DARK, { col: [0.05, 0.055, 0.06], rt: true }); for (const s of [-1, 1]) B(u + s * 0.25, 0.85, 3.6, 0.012, 0.7, 0.03, MAT.NEON, { col: c, em: 5 }); B(u, 1.25, 3.745, 0.15, 0.11, 0.008, MAT.NEON, { col: c, em: 1.8 }); B(u + 0.1, 0.72, 3.78, 0.045, 0.1, 0.04, MAT.DARK, { col: ST }); cable(pos(u + 0.1, 0.66, 3.8), pos(u - 0.2, 0.95, 3.76), 0.34, { r: 0.02 }); S.solid(U + u * S.sg, 3.6, 0.25, 0.15); } B(0, 0.012, 3.2, 1.7, 0.012, 0.04, MAT.NEON, { col: c, em: 2 }); S.take(U, 1.8, 3.1, 3.95, G, 2); };
  const cart = () => { const c = Q.pick(PAL); B(0, 0.7, 0.85, 0.85, 0.32, 0.42, MAT.METAL, { col: dim(c, 0.6), rt: true }); for (const u of [-0.6, 0.6]) B(u, 0.2, 1.22, 0.2, 0.2, 0.04, MAT.DARK, { col: [0.02, 0.02, 0.02] }); for (const u of [-0.8, 0.8]) B(u, 1.55, 0.85, 0.02, 0.6, 0.02, MAT.DARK, { col: ST }); awning(1.0, 2.25, 0.3, 1.55, 0.22, c, 5); lantern(0.95, 1.75, 1.5, NEON.orange, 0.1, 6); lantern(-0.95, 1.75, 1.5, NEON.red, 0.1, 5); crates(1.35, 0.7, 2); down(0, 1.72, 0.8, 0.6, 0.12, NEON.warm, 170, 0.12); down(0, 1.6, 1.75, 0.9, 0.1, NEON.orange, 90, 0.12); B(0, 1.77, 0.8, 0.5, 0.025, 0.025, MAT.LAMP, { col: NEON.warm, em: 9 }); S.solid(U, 0.85, 0.9, 0.45); S.take(U, 1.7, 0.2, 1.7, G, 2.5); };

  // ==== 場景選址：各找離目標最近、空位夠的路段 ====
  const segs = []; for (let ax = 0; ax < 2; ax++) for (let k = -N + 1; k < N; k++) for (let j = -N; j < N; j++) for (const e of [-1, 1]) { if (ax && k * P === RAIL_Z) continue; const s = new Seg(ax, k, j, e); if (s.dist !== 'coast') segs.push(s); }
  const id = (s, e = s.e) => `${s.ax},${s.k},${s.j},${e}`, byId = new Map(segs.map((s) => [id(s), s])), busy = new Set(), other = (s) => byId.get(id(s, -s.e)), far = (s, t) => { const p = s.at(s.mid, 2); return hypot(p[0] - t[0], p[1] - t[1]); };
  const pick = (t, need, test) => { let b = null; for (const s of segs) { if (busy.has(id(s)) || !need(s) || far(s, t) > 420) continue; const l = test(s); if (!l) continue; const v = l.v * 60 - far(s, t); if (!b || v > b.v) b = { s, l, v }; } if (b) { busy.add(id(b.s)); S = b.s; } return b; };
  const mark = (kind, u, n = 1) => { const p = S.at(u, 2.4); scenes.push({ kind, n, x: p[0], z: p[1], ax: S.ax, e: S.e }); };
  const backed = (s, u, hu) => [-0.8, 0, 0.8].every((q) => { const a = s.wall(u + q * hu, 1.5); return a !== null && a > -0.9; }); // 背後真的有牆
  const slot = (hu, d1, h) => (s) => { let b = null; for (let u = s.u0 + hu; u <= s.u1 - hu; u += 0.6) if (backed(s, u, hu) && s.ok(u, hu, 0.2, d1, G + 0.08, G + h)) { const v = s.dull(u, hu - 1) ? 2.5 : 1; if (!b || v > b.v) b = { v, u }; } return b; };

  // 夜市街：窄路兩側都擺攤，路上方拉燈籠串
  for (const t of [[-240, 120], [360, 240]]) { const count = (s) => scan(s, 1.7, 0.25, 2.5, 3.5, 3.6).length, r = pick(t, (s) => halfW(s.k) < 10 && s.e > 0 && s.dist !== 'harbor' && s.dist !== 'corp', (s) => { const o = other(s); if (!o || busy.has(id(o))) return null; const n = count(s) + count(o); return n > 6 ? { v: n * 0.5 } : null; }); if (!r) continue;
    const s0 = S, o = other(s0), us = []; busy.add(id(o)); let k = Q.int(0, 3); for (const s of [s0, o]) us.push(...scan(s, 1.7, 0.25, 2.5, 3.5, 3.6, () => market(k++ % 4))); for (const s of [s0, o]) { scan(s, 1.75, 0.25, 1.75, 2.6, 3.6, cart); scan(s, 1.4, 0.25, 1.1, 1.3, 9, trash); } us.sort((a, b) => a - b); S = s0; mark('market', us[us.length >> 1], us.length);
    for (let u = us[0]; u < us[us.length - 1] + 2; u += 7) { const [x, z] = S.at(u, SW + halfW(S.k)); if (hits(x - 9, x + 9, z - 9, z + 9, 4, 9, 1)) continue; const a = S.at(u, 0.2), b = o.at(u + 3, 0.2); cables.push({ a: [a[0], 6.6, a[1]], b: [b[0], 6.6, b[1]], sag: 0.8, lamps: true, col: NEON[Q.pick(['red', 'orange', 'warm'])] }); } }
  // 麵攤：靠近路口的那一端
  for (const t of [[-120, 60], [360, 420]]) { const r = pick(t, (s) => s.dist === 'neontown' || s.dist === 'lotus', (s) => { for (const a of [s.u0 + 3.8, s.u1 - 16]) for (let u = a; u < a + 12.2; u += 0.4) if (backed(s, u, 3.8) && s.ok(u, 3.8, 0.2, 2.6, G + 0.08, G + 3.9)) return { v: 1, u }; return null; }); if (r) { U = r.l.u; noodle(); mark('noodle', U); } }
  for (const t of [[-240, -60], [240, 120], [240, -420]]) { const r = pick(t, () => true, slot(4.4, 1.8, 3.5)); if (r) { U = r.l.u; vending(6); mark('vending', U); } }
  for (const t of [[-240, 240], [360, -120], [120, 360]]) { const r = pick(t, () => true, (s) => { for (const [L, h] of [[12.6, 12], [10.5, 12], [12.6, 10], [8.4, 12], [10.5, 10], [8.4, 10], [12.6, 8], [8.4, 8], [10.5, 6]]) for (let u = s.u0 + L / 2 + 0.2; u < s.u1 - L / 2; u += 1) if (s.dull(u, L / 2 - 2.6) && s.ok(u, L / 2 + 0.2, 0.4, 2.9, G + 0.08, G + h + 1) && [-0.45, -0.2, 0, 0.2, 0.45].every((q) => { const a = s.wall(u + q * L, 2), b = s.wall(u + q * L, h - 1); return a !== null && a > -0.6 && a < 0.45 && b !== null && b > -1.4; })) return { v: h * 0.6, L, h, u }; return null; }); if (r) { U = r.l.u; works(r.l.L, r.l.h); mark('works', U); } }
  for (const t of [[-240, -120], [240, 60], [240, -240], [-480, 360]]) { const r = pick(t, (s) => halfW(s.k) > 10, slot(7.6, 3.95, 3.7)); if (r) { U = r.l.u; depot(); mark('depot', U); } }
  for (const t of [[-240, 60], [240, 240], [120, -360]]) { const r = pick(t, () => true, (s) => { let b = null; const us = [], tp = []; for (let u = s.u0 + 1; u < s.u1 - 1;) { const h = s.dull(u, 0.7) && reach(s, u, 0.95, 1, [15, 12.5, 10, 8, 5.6]); if (h) { us.push(u); tp.push(h - 0.4); u += 2.2; } else u += 0.5; } for (let i = 0; i + 3 < us.length; i++) if (us[i + 3] - us[i] < 20) { const h = tp.slice(i, i + 4).reduce((a, v) => a + v, 0); if (!b || h > b.h) b = { h, us: us.slice(i, i + 4), tp: tp.slice(i, i + 4) }; } return b && { v: b.h / 20, ...b }; }); if (r) { ductWall(r.l.us, r.l.tp); mark('ducts', r.l.us[2]); } }

  /** 壁燈：一小圈彩色光，讓暗處的東西看得見 */
  const TINT = { neontown: ['sodium', 'pink', 'cyan', 'green'], lotus: ['sodium', 'red', 'green', 'sodium'], harbor: ['sodium', 'sodium', 'green'], corp: ['white', 'cyan'] };
  const glow = (u, p) => { if (!Q.chance(p)) return; for (const y of [2.7, 3.3]) { const w = S.wall(U + u * S.sg, G + y); if (w === null || w < -0.6 || !S.ok(U + u * S.sg, 0.32, w + 0.05, w + 1.15, G + y - 0.15, G + y + 0.2)) continue; const c = Q.pick(TINT[S.dist]); cage(u, y, NEON[c], { white: 40, cyan: 60, green: 60, red: 160 }[c] || 110); S.take(U + u * S.sg, 2.4, 0, w + 1.15, G + y - 0.2, G + y + 0.2); return; } };

  // ==== 全城散件：每段路各試幾次，沒空位就跳過 ====
  const seek = (s, hu, d0, d1, h, n = 5, dull) => { for (let i = 0; i < n; i++) { const u = Q.range(s.u0 + hu, s.u1 - hu); if ((!dull || s.dull(u, dull)) && s.ok(u, hu, d0, d1, G + 0.08, G + h)) { S = s; U = u; return true; } } return false; };
  for (const s of segs) { const port = s.dist === 'harbor', corp = s.dist === 'corp', m = busy.has(id(s)) ? 0.5 : 1, wide = halfW(s.k) > 10;
    for (let q = 0; q < 2; q++) if (Q.chance((corp ? 0.35 : 0.8) * m)) for (let i = 0; i < 6; i++) { let u = Q.range(s.u0 + 1, s.u1 - 1); const o = s.shop(u); if (o && !o.shut) u = o.post; const h = reach(s, u, 0.75, 0.75, [14, 11, 8, 5.4]); if (!h) continue; S = s; U = u; if (port && Q.chance(0.35) && s.ok(u, 0.6, 0.2, 1.2, G + 0.08, h + 0.3)) duct(h - 0.4); else pipes(o && !o.shut ? 2 : Q.int(2, 4), h - 0.4, false); glow(0.75, 0.35); break; }
    if (Q.chance((corp ? 0.3 : 0.55) * m) && seek(s, 1.25, 0.25, 0.8, 2.8, 14, 1)) { const a = s.wall(U, 2); if (a !== null && abs(a) < 0.45) { cabinet(); glow(Q.range(-0.4, 0.4), 0.55); } }
    if (!corp && Q.chance(0.65 * m) && seek(s, 1.4, 0.25, 1.1, 1.3, 14, 1)) { trash(); glow(Q.range(-0.6, 0.6), 0.55); } if (wide && Q.chance(0.5) && seek(s, 0.3, 3.35, 3.9, 1.6)) meter(); if (wide && m === 1 && Q.chance(corp ? 0.4 : 0.14) && seek(s, 1.8, 3.1, 3.95, 1.8)) charger();
    if (!corp && !port && Q.chance(0.3) && seek(s, 1.75, 0.25, 1.75, 2.6, 12, 0.8)) cart(); if (Q.chance(0.08) && seek(s, 2.7, 0.2, 1.8, 3.5, 12, 1.4)) vending(3);
  }
  // ==== 樣品：一個街角的牆面細節（冷氣室外機、電線管、電箱、海報、牆腳污漬） ====
  const R2 = rng(5150), flatBox = (u, y, d, hu, hy, hd, mat, col, o) => B(u, y, d, hu, hy, hd, mat, { col, ...o });
  const aircon = (y, d) => { flatBox(0, y, d + 0.2, 0.46, 0.3, 0.17, MAT.METAL, [0.22, 0.225, 0.22], { rt: true }); for (let i = 0; i < 5; i++) flatBox(-0.08, y - 0.18 + i * 0.09, d + 0.375, 0.3, 0.012, 0.006, MAT.DARK, [0.03, 0.03, 0.032]); flatBox(0.33, y, d + 0.376, 0.07, 0.2, 0.004, MAT.DARK, [0.08, 0.085, 0.085]); for (const q of [-0.3, 0.3]) flatBox(q, y - 0.34, d + 0.18, 0.02, 0.04, 0.18, MAT.DARK, ST); flatBox(0.4, y - 0.75, d + 0.06, 0.012, 0.45, 0.012, MAT.DARK, [0.25, 0.23, 0.19]); flatBox(-0.1, y - 0.55, d + 0.01, 0.16, 0.26, 0.004, MAT.CONCRETE, [0.025, 0.022, 0.018]); /* 水漬 */ };
  const poster = (y, d) => { const n = R2.int(3, 6); for (let i = 0; i < n; i++) { const w = R2.range(0.18, 0.3), h = R2.range(0.24, 0.4), u = R2.range(-0.55, 0.55), v = y + R2.range(-0.3, 0.35), c = R2.pick([[0.42, 0.4, 0.33], [0.45, 0.3, 0.02], [0.32, 0.03, 0.03], [0.03, 0.16, 0.2], [0.14, 0.12, 0.09], [0.36, 0.34, 0.31]]), dd = d + 0.012 + i * 0.004; flatBox(u, v, dd, w, h, 0.002, MAT.CLOTH, c); flatBox(u, v + h * 0.45, dd + 0.004, w * 0.75, h * 0.16, 0.001, MAT.CLOTH, [0.025, 0.022, 0.025]); for (let k = 0; k < 4; k++) flatBox(u - w * 0.1, v - k * h * 0.17, dd + 0.004, w * R2.range(0.4, 0.7), h * 0.028, 0.001, MAT.CLOTH, [0.05, 0.045, 0.045]); } };
  const ebox = (y, d) => { flatBox(0, y, d + 0.07, 0.2, 0.28, 0.07, MAT.METAL, [0.11, 0.115, 0.1], { rt: true }); flatBox(0, y + 0.05, d + 0.145, 0.16, 0.2, 0.004, MAT.METAL, [0.16, 0.17, 0.15]); flatBox(0.11, y, d + 0.152, 0.012, 0.05, 0.004, MAT.DARK, INK); flatBox(-0.06, y + 0.17, d + 0.152, 0.05, 0.035, 0.002, MAT.CLOTH, [0.45, 0.3, 0.01]); for (const q of [-0.1, 0.02, 0.12]) flatBox(q, y + 1.1, d + 0.035, 0.014, 0.85, 0.014, MAT.DARK, q > 0 ? ST : [0.02, 0.02, 0.02]); };
  for (const s of segs) { const m = s.at(s.mid, 0); if (hypot(m[0] + 236, m[1] + 112) > 75) continue; S = s;
    for (let u = s.u0 - 6; u < s.u1 + 6; u += 1.1) { U = u; const p = s.at(u, 0); if (hypot(p[0] + 236, p[1] + 112) > 55) continue;
      for (const y of [3.45, 3.62]) { const w = s.wall(u, y); if (w !== null && w > -1) flatBox(0, y, w + 0.05 + (y - 3.45) * 0.1, 0.56, 0.022, 0.022, MAT.DARK, y > 3.5 ? [0.2, 0.17, 0.1] : [0.015, 0.015, 0.017]); }
      const low = s.wall(u, 1.5), open = !s.dull(u, 0.6); if (low !== null && low > -1 && !open) { flatBox(0, 0.13, low + 0.012, 0.56, R2.range(0.08, 0.2), 0.006, MAT.CONCRETE, [0.018, 0.016, 0.014]); const t = R2(); if (t < 0.22) poster(1.55, low); else if (t < 0.34) ebox(1.35, low); }
      if (R2() < 0.3) { const y = R2.pick([4.5, 5.6, 7.9, 9.1]), w = s.wall(u, y); if (w !== null && w > -1) aircon(y, w); } }
  }
  return scenes;
}
