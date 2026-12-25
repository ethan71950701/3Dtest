// 直升機：垂直起降、懸停、停在任何夠平的地方（含屋頂）。放開所有按鍵就會自己停在空中。
// 模型也在這裡（carmesh.js 引用）；玩家坐上去時由 main.js 呼叫 step()，其他車的物理不變。
import { groundY } from './vehicles.js';
import { RIM, WATER_Z } from './city.js';
export const HELI = 16, ROTOR = 17; // TYPES 裡的索引
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 停機坪：[x, z, 朝向]。離線檢查過上空沒有東西、從街上走得到 */
export const PADS = [[-218, 40, 0], [-438, 210, 0], [78, 20, 0], [24, 176, 0], [376, 374, 0], [502, 260, 0], [194, -456, 0], [498, -50, 0], [378, -632, 0], [-262, -568, 0], [-812, -616, 0], [-582, 262, 0]];
export const isPad = (x, z, r = 7) => PADS.find((p) => hyp(p[0] - x, p[1] - z) < r);
const COLS = [[0.42, 0.035, 0.03], [0.04, 0.05, 0.07], [0.4, 0.3, 0.02], [0.02, 0.1, 0.12]], TOP = 285, CELL = 24;
export const MAST = [0, 2.98, -0.1], TAIL = [0.3, 2.05, -6.05]; // 主旋翼與尾旋翼的位置

/** 停機坪的標線與燈：圓圈、H、四角的綠燈 */
export function drawPads({ add, light, MAT, NEON }) {
  for (const [x, z] of PADS) {
    const o = { seed: 0.5 }; add(x, 0.17, z, 4.7, 0.03, 4.7, MAT.CONCRETE, { ...o, cyl: true, prm: -4, col: [0.045, 0.047, 0.052] }); const y = NEON.yellow || NEON.warm, S = (a, b, ha, hb, c = y, em = 1.5) => add(x + a, 0.206, z + b, ha, 0.006, hb, MAT.NEON, { ...o, col: c, em });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; add(x + Math.cos(a) * 4.2, 0.206, z + Math.sin(a) * 4.2, 0.09, 0.006, 0.42, MAT.NEON, { ...o, col: y, em: 1.5, yaw: -a }); }
    S(-0.95, 0, 0.17, 1.5); S(0.95, 0, 0.17, 1.5); S(0, 0, 0.8, 0.17); for (const a of [-1, 1]) for (const b of [-1, 1]) { const c = NEON.green || NEON.cyan; add(x + a * 3.7, 0.28, z + b * 3.7, 0.1, 0.09, 0.1, MAT.LAMP, { ...o, col: c, em: 16, prm: 1 }); } light([x, 0.35, z], [0, 0, 1.6], [1.6, 0, 0], y.map((v) => v * 0.9), { fog: 0.3 });
  }
}

export const heliBuilders = ({ key, M }) => ({
  heli(S, hi) {
    const mir = { mirror: true }, n = hi ? 46 : 14, rows = [], W = key([[-2.3, 0.3], [-1.6, 0.72], [-0.7, 0.98], [0.6, 1.04], [1.7, 0.9], [2.5, 0.52], [2.85, 0.12]]), T = key([[-2.3, 2.12], [-1.4, 2.4], [-0.3, 2.5], [0.7, 2.44], [1.5, 2.12], [2.2, 1.55], [2.85, 1.0]]), B = key([[-2.3, 1.62], [-1.5, 0.95], [-0.6, 0.6], [1.4, 0.56], [2.3, 0.7], [2.85, 0.88]]);
    for (let i = 0; i <= n; i++) { const z = -2.3 + 5.15 * i / n, w = W(z), t = T(z), b = B(z), h = t - b; rows.push({ z, pts: [[0, t], [w * 0.45, t - h * 0.03], [w * 0.8, t - h * 0.16], [w * 0.97, t - h * 0.42], [w, b + h * 0.42], [w * 0.93, b + h * 0.2], [w * 0.6, b + h * 0.03], [0, b]] }); }
    S.loft(rows, (k, z) => (z > 0.78 && z < 2.55 && k < 3 || z > 1.5 && k === 3 || z < 0.66 && z > -0.55 && k > 0 && k < 3 ? (z > 1.72 && z < 1.8 && k < 3 ? M.BLACK : M.GLASS) : k === 4 && z < 2.2 && z > -1.7 ? M.BLACK : k > 5 ? M.BLACK : M.PAINT), M.PAINT, M.PAINT);
    // 尾桁、垂直尾翼、水平尾翼
    const tail = []; for (let i = 0; i <= (hi ? 18 : 5); i++) { const u = i / (hi ? 18 : 5), z = -6.1 + 4.3 * u, r = 0.13 + 0.2 * u * u, y = 2.02 - 0.12 * u; tail.push({ z, pts: [[0, y + r], [r * 0.7, y + r * 0.7], [r, y], [r * 0.7, y - r * 0.7], [0, y - r]] }); } S.loft(tail, (k, z) => (z < -5.2 && z > -5.45 ? M.WHITE : M.PAINT), M.PAINT, M.PAINT);
    S.box(0, 2.62, -6.12, 0.05, 0.72, 0.34, M.PAINT, { rx: -0.32, taper: 0.7 }); S.box(0, 1.62, -5.95, 0.04, 0.42, 0.24, M.PAINT, { rx: 0.35, taper: 0.8 }); S.box(0.62, 2.06, -4.75, 0.58, 0.03, 0.22, M.PAINT, mir); S.box(1.21, 2.06, -4.75, 0.02, 0.2, 0.26, M.BLACK, mir); S.box(0.16, 2.05, -6.05, 0.13, 0.05, 0.05, M.RIM);
    // 引擎罩、進氣口、排氣、旋翼軸
    S.box(0, 2.56, -0.55, 0.52, 0.2, 1.05, M.BLACK, { taper: 0.82 }); S.box(0.33, 2.58, 0.42, 0.15, 0.11, 0.1, M.MESH, mir); S.cylZ(0.34, 2.52, -1.66, 0.12, 0.2, hi ? 18 : 8, M.RIM, M.BLACK); S.cylZ(-0.34, 2.52, -1.66, 0.12, 0.2, hi ? 18 : 8, M.RIM, M.BLACK); S.cylY(0, 2.83, -0.1, 0.075, 0.18, hi ? 14 : 6, M.RIM);
    // 滑橇
    for (const s of [-1, 1]) { S.cylZ(s * 1.02, 0.07, 0.1, 0.055, 1.75, hi ? 12 : 6, M.BLACK); S.box(s * 1.02, 0.17, 2.0, 0.05, 0.05, 0.2, M.BLACK, { rx: -0.6 }); for (const z of [1.05, -0.95]) S.tri([s * 0.62, 0.72, z - 0.05], [s * 1.02, 0.07, z], [s * 0.62, 0.72, z + 0.05], M.BLACK), S.tri([s * 0.62, 0.72, z + 0.05], [s * 1.02, 0.07, z], [s * 0.62, 0.72, z - 0.05], M.BLACK); }
    // 燈：機鼻探照燈、側面光條、航行燈、尾燈
    S.box(0, 0.68, 2.42, 0.3, 0.05, 0.1, M.HEAD); S.box(1.045, 1.12, 0.1, 0.012, 0.022, 1.35, M.GLOW, mir); S.box(0, 2.05, -6.44, 0.03, 0.07, 0.02, M.TAIL); S.box(1.23, 2.06, -4.75, 0.012, 0.05, 0.1, M.BARR); S.box(-1.23, 2.06, -4.75, 0.012, 0.05, 0.1, M.BARB); S.box(0, 0.56, 0, 0.4, 0.015, 0.8, M.GLOW);
    if (hi) { // 門縫、把手、腳踏、天線、機鼻感測器、旋翼連桿
      for (const z of [0.72, -0.62]) { const w = W(z) + 0.004, t = T(z), b = B(z), h = t - b, P = [[w * 0.8, t - h * 0.16], [w * 0.97, t - h * 0.42], [w, b + h * 0.42], [w * 0.93, b + h * 0.2]]; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = P[i], c = P[i + 1], q = [[a[0] * s, a[1], z - 0.012], [c[0] * s, c[1], z - 0.012], [c[0] * s, c[1], z + 0.012], [a[0] * s, a[1], z + 0.012]]; S.quad(...(s > 0 ? q : q.reverse()), M.BLACK); } }
      S.box(1.045, 1.42, 0.45, 0.02, 0.018, 0.09, M.RIM, mir); S.box(0.98, 0.42, 0.2, 0.09, 0.012, 0.35, M.MESH, mir); S.cylY(0, 0.44, 2.05, 0.17, 0.11, 18, M.BLACK); S.cylZ(0, 0.44, 2.2, 0.085, 0.05, 16, M.RIM, M.GLASS); S.cylY(0.0, 2.75, -2.2, 0.012, 0.32, 6, M.BLACK); S.box(0, 0.5, -1.0, 0.03, 0.14, 0.16, M.BLACK);
      for (let i = 0; i < 5; i++) S.box(0.525 - i * 0.004, 2.5 + i * 0.045, -0.5, 0.008, 0.009, 0.5, M.RIM, mir); for (const a of [0, 1.57, 3.14, 4.71]) S.box(Math.cos(a) * 0.1, 2.86, -0.1 + Math.sin(a) * 0.1, 0.012, 0.1, 0.012, M.SPOKE);
    }
  },
  /** 四葉旋翼，原點在軸心、繞 y 轉；尾旋翼用同一個縮小側放 */
  rotor(S, hi) {
    S.cylY(0, 0, 0, 0.16, 0.07, hi ? 20 : 8, M.RIM); S.cylY(0, 0.1, 0, 0.09, 0.05, hi ? 16 : 6, M.BLACK);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), k = hi ? 7 : 2, P = (r, w, y) => [c * r - s * w, y - 0.0045 * r * r, s * r + c * w]; for (let j = 0; j < k; j++) { const r0 = 0.12 + 4.88 * j / k, r1 = 0.12 + 4.88 * (j + 1) / k, w0 = r0 < 0.6 ? 0.07 : 0.19, w1 = r1 < 0.6 ? 0.07 : 0.19, m = j === k - 1 ? M.AMBER : M.BLACK, t = 0.018; S.quad(P(r0, -w0, t), P(r0, w0, -t + 0.02), P(r1, w1, -t + 0.02), P(r1, -w1, t), m); S.quad(P(r1, -w1, t - 0.02), P(r1, w1, -t), P(r0, w0, -t), P(r0, -w0, t - 0.02), m); } }
  },
});

/** 旋翼的 3×3 旋轉矩陣（列優先）；m 是機身姿態 */
export function rotors(m, a, out = []) {
  const c = Math.cos(a), s = Math.sin(a), mk = (R, p) => { const q = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) q[i * 3 + j] = m[i * 4] * R[j] + m[i * 4 + 1] * R[3 + j] + m[i * 4 + 2] * R[6 + j]; const w = (i) => m[i * 4] * p[0] + m[i * 4 + 1] * p[1] + m[i * 4 + 2] * p[2] + m[i * 4 + 3]; return { R: q, x: w(0), y: w(1), z: w(2) }; }, k = 0.15, e = a * 2.3, C = Math.cos(e) * k, D = Math.sin(e) * k;
  out[0] = mk([c, 0, s, 0, 1, 0, -s, 0, c], MAST); out[1] = mk([0, k, 0, -C, 0, D, D, 0, C], TAIL); return out;
}

export class Heli {
  constructor({ prims, pl, tr }) { this.prims = prims; this.pl = pl; this.tr = tr; this.m = null; this.down = true; this.spool = 0; this.a = 0; this.t = 0; this.alt = 0; this.near = null; }
  get on() { return this.pl.kind === HELI && !this.pl.foot; }
  get up() { return this.on && !this.down; }
  /** 全高度的障礙物索引；第一次靠近停機坪時分批建立 */
  *index() { const M = new Map(); let n = 0; for (const p of this.prims) {
    if (++n % 9000 === 0) yield; if (p.mat === 7 || p.mat === 10 || (p.mat === 6 && p.hy < 0.8)) continue; const cy = p.type === 1, hz0 = cy ? p.hx : p.hz; if (Math.max(p.hx, hz0) < 0.22 || p.y + p.hy < 0.19) continue; const k = p.type > 1.5 ? p.type - 4 : 0, r = p.yaw && !cy ? hyp(p.hx, hz0) : 0, ex = (r || p.hx) + 4.2, ez = (r || hz0) + 4.2;
    const b = { x: p.x, y: p.y, z: p.z, hx: p.hx, hy: p.hy, hz: hz0, k, c: p.yaw && !cy ? Math.cos(p.yaw) : 1, s: p.yaw && !cy ? Math.sin(p.yaw) : 0 }; for (let i = Math.floor((p.x - ex) / CELL); i <= Math.floor((p.x + ex) / CELL); i++) for (let j = Math.floor((p.z - ez) / CELL); j <= Math.floor((p.z + ez) / CELL); j++) { const q = i * 4096 + j, l = M.get(q); if (l) l.push(b); else M.set(q, [b]); } } this.m = M; }
  ready() { if (!this.m) { this.job ||= this.index(); while (!this.job.next().done); } return this.m; }
  at(x, z) { return this.m?.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []; }
  /** 最高的落腳面，不高於 max；r 是底座半徑 */
  floor(x, z, max, r = 1) { let t = z < WATER_Z ? -0.6 : Math.max(0, groundY(x, z)); for (const b of this.at(x, z)) { const dx = x - b.x, dz = z - b.z, u = b.c * dx - b.s * dz, v = b.s * dx + b.c * dz; if (Math.abs(u) > b.hx + r || Math.abs(v) > b.hz + r) continue; const h = b.y + b.hy + b.k * clamp(v, -b.hz, b.hz); if (h > t && h <= max) t = h; } return t; }
  /** 圓柱 (x, z, r, y0..y1) 最深的水平碰撞；頂面低於 y0 + step 的當作地板 */
  hit(x, z, r, y0, y1, step = 0) {
    let o = null; for (const b of this.at(x, z)) { const dx = x - b.x, dz = z - b.z, u = b.c * dx - b.s * dz, v = b.s * dx + b.c * dz, cv = clamp(v, -b.hz, b.hz), cu = clamp(u, -b.hx, b.hx), Y = b.y + b.k * cv; if (Y + b.hy <= y0 + step || Y - b.hy >= y1) continue; let eu = u - cu, ev = v - cv, d = hyp(eu, ev), k; if (d > r) continue;
      if (d < 1e-4) { const a = b.hx - Math.abs(u), c = b.hz - Math.abs(v); if (a < c) { eu = Math.sign(u) || 1; ev = 0; k = a + r; } else { eu = 0; ev = Math.sign(v) || 1; k = c + r; } } else { eu /= d; ev /= d; k = r - d; } if (!o || k > o.d) o = { nx: b.c * eu + b.s * ev, nz: -b.s * eu + b.c * ev, d: k, lo: Y - b.hy, hi: Y + b.hy }; } return o; }
  /** 上方最近的東西有多低 */
  roof(x, z, y, r = 1.2) { let t = 1e9; for (const b of this.at(x, z)) { const dx = x - b.x, dz = z - b.z, u = b.c * dx - b.s * dz, v = b.s * dx + b.c * dz; if (Math.abs(u) > b.hx + r || Math.abs(v) > b.hz + r) continue; const lo = b.y - b.hy + b.k * clamp(v, -b.hz, b.hz); if (lo > y && lo < t) t = lo; } return t; }
  /** 剛坐上來 */
  board(c) { this.ready(); const p = this.pl; p.on = null; p.y = c.y ?? this.floor(p.x, p.z, 1e9); this.down = true; this.spool = c.spool || 0; this.a = c.rot || 0; p.vy = 0; p.yr = 0; this.tip = 0; }
  /** i：{ turn 左正右負, f 前後, up 升降, boost } */
  step(dt, i) {
    const p = this.pl; if (p.hold) i = { turn: 0, f: 0, up: 0 }; this.spool = Math.min(1, this.spool + dt / 1.5); this.a += dt * 27 * this.spool ** 2; const live = this.spool > 0.7, up = live ? i.up : Math.min(0, i.up);
    if (this.down && up > 0.15) { this.down = false; p.vy = Math.max(p.vy, 0.6); } const air = !this.down;
    p.yr += ((air ? i.turn * (1.55 - 0.35 * Math.min(1, Math.abs(p.speed) / 50)) : 0) - p.yr) * Math.min(1, dt * 4.5); p.yaw = wrap(p.yaw + p.yr * dt); let s = Math.sin(p.yaw), c = Math.cos(p.yaw), f = p.vx * s + p.vz * c, l = p.vx * c - p.vz * s;
    const F = air ? i.f * (i.f > 0 ? (i.boost ? 62 : 40) : 15) : 0, da = clamp(F - f, -(i.f ? 15 : 12) * dt, (i.boost ? 20 : 13) * dt); f += air ? da : -f * Math.min(1, dt * 7); l *= Math.exp(-dt * (air ? 1.5 : 7));
    p.vx = s * f + c * l; p.vz = c * f - s * l; const steps = Math.max(1, Math.ceil(hyp(p.vx, p.vz, p.vy) * dt / 0.5)), h = dt / steps; let bang = 0;
    for (let n = 0; n < steps; n++) {
      p.x += p.vx * h; p.z += p.vz * h; const fl = Math.max(this.floor(p.x, p.z, p.y + 0.7), this.wet(p) ? 1.6 : -9), gap = p.y - fl; let tv = up * (up > 0 ? 12 : 11); if (tv < 0) tv = Math.max(tv, -(0.9 + gap * 0.9)); /* 接近地面自動放慢，不會摔下去 */ if (p.y > TOP - 15 && tv > 0 && this.t > (this.warn || 0)) { this.warn = this.t + 12; this.say?.('已經到飛行高度上限'); } if (p.y > TOP - 15 && tv > 0) tv *= clamp((TOP - p.y) / 15, 0, 1);
      if (air) { p.vy += (tv - p.vy) * Math.min(1, h * (p.vy < tv && p.vy < 0 ? 9 : 3.2)); p.y += p.vy * h; } if (p.vy > 0) { const r = this.roof(p.x, p.z, p.y + 1.6); if (r < p.y + 3.15) { p.y = r - 3.15; p.vy = 0; } }
      if (p.y <= fl + 0.01) { if (!this.wet(p) && up <= 0.15 && this.level(p, fl)) { this.down = true; p.vy = 0; } else { p.vy = Math.max(0, p.vy); if (up < -0.3 && !this.wet(p) && (this.slope = (this.slope || 0) + h) > 1.2) { this.slope = -8; this.say?.('這裡不夠平，換個位置降落'); } } p.y = fl; }
      s = Math.sin(p.yaw); c = Math.cos(p.yaw); for (const [o, r, a, b, st] of [[1.5, 1.25, 0, 2.7, 0.7], [-1.0, 1.15, 0, 2.7, 0.7], [-4.6, 0.6, 1.5, 2.8, 0], [-0.1, 3.4, 2.75, 3.1, 0]]) for (let t = 0; t < 2; t++) { const q = this.hit(p.x + s * o, p.z + c * o, r, p.y + a, p.y + b, st); if (!q) break; const d = Math.min(q.d, 0.8); p.x += q.nx * d; p.z += q.nz * d; const vn = p.vx * q.nx + p.vz * q.nz; if (vn < 0) { bang = Math.max(bang, -vn); p.vx -= q.nx * vn * 1.25; p.vz -= q.nz * vn * 1.25; } }
      { // 城市邊緣沒有牆：飛出去會被自動導航慢慢帶回來，越遠拉力越大
        const ox = Math.max(0, Math.abs(p.x) - RIM + 6) * Math.sign(p.x), oz = Math.max(0, p.z - RIM + 6) + Math.min(0, p.z - WATER_Z + 150); if (ox || oz) { p.vx -= Math.sign(ox) * (ox ? 10 + Math.abs(ox) * 1.1 : 0) * h; p.vz -= Math.sign(oz) * (oz ? 10 + Math.abs(oz) * 1.1 : 0) * h; if (this.t > (this.warn || 0)) { this.warn = this.t + 9; this.say?.('前方是管制空域，自動導航把你帶回市區'); } } }
    }
    f = p.vx * s + p.vz * c; p.speed = f; this.alt = Math.max(0, p.y - (this.wet(p) ? 0 : groundY(p.x, p.z))); this.t += dt; const w = air ? 1 : 0, q = Math.min(1, dt * 3.2);
    p.pitch += (w * (clamp(f / 62, -0.3, 1) * 0.2 + clamp((F - f) / 40, -1, 1) * 0.17 + Math.sin(this.t * 0.9) * 0.008) - p.pitch) * q; p.roll += (w * (-p.yr * (0.07 + 0.2 * clamp(Math.abs(f) / 40, 0, 1)) + Math.sin(this.t * 0.7) * 0.012) - p.roll) * q;
    p.hit = Math.max(0, p.hit - dt * 2.4); p.slip = 0; p.dr = 0; p.dir = 0; p.donut = 0; p.steer = 0; p.boosting = i.boost && air && i.f > 0 ? Math.min(1, p.boosting + dt * 2) : Math.max(0, p.boosting - dt * 2); p.brake = 0; p.throttle = clamp(Math.abs(i.f) * 0.6 + Math.max(0, up) * 0.7, 0, 1) * w; p.rpm = this.spool * (0.5 + 0.18 * p.throttle + 0.1 * Math.min(1, Math.abs(f) / 60)); p.gear = 1;
    if (bang > 3.5) { p.hit = clamp(bang / 22, 0.15, 1); this.onBang?.(p.hit); }
  }
  wet(p) { return p.z < WATER_Z - 1; }
  /** 夠不夠平：滑橇四個角都要踩得到 */
  level(p, y) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); let n = 0; for (const a of [-1, 1]) for (const b of [1.5, -1.3]) if (Math.abs(this.floor(p.x + c * a + s * b, p.z - s * a + c * b, y + 0.6, 0.1) - y) < 0.55) n++; return n >= 3; }
  /** 鏡頭與機身之間有東西擋住就拉近 */
  clear(x, y, z, C) { if (!this.m) return; const dx = C.x - x, dy = C.y - y, dz = C.z - z, d = hyp(dx, dy, dz), n = Math.ceil(d / 0.6); for (let i = 2; i <= n; i++) { const t = i / n; if (this.hit(x + dx * t, z + dz * t, 0.3, y + dy * t - 0.3, y + dy * t + 0.3)) { const k = Math.max(0.22, (i - 1.5) / n); C.x = x + dx * k; C.y = y + dy * k; C.z = z + dz * k; return; } } }
  /** 下來時站哪裡：同一個高度、旁邊沒有牆 */
  step_off(c) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); for (const [a, b] of [[1.75, 0.2], [-1.75, 0.2], [1.75, -1.4], [-1.75, -1.4], [0, 3.6], [2.6, 0.2], [-2.6, 0.2]]) { const x = c.x + q * a + s * b, z = c.z - s * a + q * b, y = this.floor(x, z, c.y + 0.7, 0.05); if (Math.abs(y - c.y) < 0.8 && !this.hit(x, z, 0.36, y + 0.55, y + 1.75) && z > WATER_Z + 2) return { x, z, y, side: Math.sign(a) }; } return null; }
  /** 停機坪補機、旋翼慢慢停下來；沒人坐的直升機放在 tr.loose */
  update(dt, foot) {
    const p = this.pl; for (const c of this.tr.loose) if (c.kind === HELI) { c.spool = Math.max(0, (c.spool || 0) - dt / 5); c.rot = (c.rot || 0) + dt * 27 * c.spool ** 2; }
    if (!this.m && PADS.some((q) => hyp(q[0] - p.x, q[1] - p.z) < 90)) { this.job ||= this.index(); const t = performance.now(); while (performance.now() - t < 2.5 && !this.m) this.job.next(); }
    if ((this.pt = (this.pt || 0) - dt) > 0) return; this.pt = 1; PADS.forEach((q, i) => { const d = hyp(q[0] - p.x, q[1] - p.z); if (d > 280) return; const here = (c) => c.kind === HELI && hyp(c.x - q[0], c.z - q[1]) < 9; if (this.tr.loose.some(here) || (this.on && here(p)) || (d < 40 && this.seen?.has(i))) return; (this.seen ||= new Set()).add(i); foot.loose({ x: q[0], z: q[1], y: 0.2, on: null, yaw: q[2], pitch: 0, kind: HELI, col: COLS[i % COLS.length], own: false, open: true, taken: true, hpv: 1 }); });
  }
}
