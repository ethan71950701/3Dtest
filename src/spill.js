// 摔車：機車騎士被甩出去、翻滾、滑一段、爬起來。玩家與路上的騎士共用。
// 人是 13 個點用固定長度的骨頭連起來（會順著路緣石、車頂、斜坡垂下去），爬起來與走路才用寫好的姿勢；不動著色器，肢體是 moto.js 的 doll。
import { MOTO, DUMMY, DOLL } from './moto.js';
import { groundY, ride, rails, pose, WALK, FELL } from './vehicles.js';
import { probe } from './ways.js';
import { RIM, WATER_Z } from './city.js';
import { HS } from './damage.js';
import * as THREE from 'three';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** 手感數值：fall 撞擊超過每秒幾公尺會摔（8.5 約時速 30 公里）、tap 路上的機車被撞多大力會摔、max 飛出去的最高速度 */
export const SPILL = { fall: 8.5, tap: 4.5, max: 21, g: 11, slide: 19, most: 5 };
const [SL, SR, HL, HR, EL, ER, WL, WR, KL, KR, FL, FR, HD] = Array.from({ length: 13 }, (_, i) => i), RAD = [0.12, 0.12, 0.12, 0.12, 0.055, 0.055, 0.05, 0.05, 0.068, 0.068, 0.075, 0.075, 0.15];
const UA = 0.28, FA = 0.26, TH = 0.47, SH = 0.46, TOR = 0.48, H = 1 / 120;
// [點, 點, 長度, 只限最短]
const D = hyp(TOR, 0.28), BONES = [[SL, SR, 0.36], [HL, HR, 0.2], [SL, HL, hyp(TOR, 0.08)], [SR, HR, hyp(TOR, 0.08)], [SL, HR, D], [SR, HL, D], [HD, SL, hyp(0.2, 0.18)], [HD, SR, hyp(0.2, 0.18)], [HD, HL, 0.6, 1], [HD, HR, 0.6, 1], [SL, EL, UA], [SR, ER, UA], [EL, WL, FA], [ER, WR, FA], [HL, KL, TH], [HR, KR, TH], [KL, FL, SH], [KR, FR, SH], [KL, KR, 0.17, 1], [FL, FR, 0.17, 1], [WL, SL, 0.24, 1], [WR, SR, 0.24, 1], [FL, HL, 0.36, 1], [FR, HR, 0.36, 1], [EL, HL, 0.3, 1], [ER, HR, 0.3, 1], [WL, HD, 0.24, 1], [WR, HD, 0.24, 1], [KL, SL, 0.36, 1], [KR, SR, 0.36, 1]];
/** 騎在車上的姿勢（機車座標），對應 moto.js 的騎士 */
const RIDE = [[0.18, 1.28, 0], [-0.18, 1.28, 0], [0.1, 0.92, -0.31], [-0.1, 0.92, -0.31], [0.33, 1.11, 0.12], [-0.33, 1.11, 0.12], [0.325, 1.03, 0.34], [-0.325, 1.03, 0.34], [0.25, 0.79, 0.14], [-0.25, 0.79, 0.14], [0.2, 0.45, -0.24], [-0.2, 0.45, -0.24], [0, 1.47, 0.17]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hyp(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** 兩節肢體：從 a 到 b，中間的關節往 pole 那邊彎；太遠就伸直。回傳 [關節, 末端] */
function ik(a, b, l1, l2, pole) { let d = sub(b, a), l = hyp(...d) || 1e-6; const u = d.map((v) => v / l), m = l1 + l2 - 0.005; if (l > m) { b = a.map((v, i) => v + u[i] * m); l = m; } const c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1), q = Math.sqrt(1 - c * c), k = dot(pole, u), n = unit(pole.map((v, i) => v - u[i] * k)); return [a.map((v, i) => v + (u[i] * c + n[i] * q) * l1), b]; }
/** 寫好的姿勢（自己的座標，腳下是原點）：h 髖高、z 髖前後、lean 前傾、w 左右手、f 左右腳 */
function body(o) {
  const c = Math.cos(o.lean), s = Math.sin(o.lean), hc = Math.cos(o.lean * 0.4), hs = Math.sin(o.lean * 0.4), P = new Array(13); for (const [i, e] of [[0, 1], [1, -1]]) { P[HL + i] = [e * 0.1, o.h, o.z]; P[SL + i] = [e * 0.18, o.h + c * TOR, o.z + s * TOR]; [P[EL + i], P[WL + i]] = ik(P[SL + i], o.w[i], UA, FA, [e * 0.5, -0.3, -1]); [P[KL + i], P[FL + i]] = ik(P[HL + i], o.f[i], TH, SH, [e * 0.15, 0.2, 1]); } P[HD] = [0, o.h + c * TOR + hc * 0.2, o.z + s * TOR + hs * 0.2]; return P;
}
const STAND = body({ h: 0.985, z: 0, lean: 0.04, w: [[0.25, 0.97, 0.05], [-0.25, 0.97, 0.05]], f: [[0.11, 0.08, 0.03], [-0.11, 0.08, -0.04]] }), CROUCH = body({ h: 0.52, z: -0.12, lean: 0.75, w: [[0.2, 0.42, 0.3], [-0.24, 0.05, 0.42]], f: [[0.13, 0.08, 0.14], [-0.13, 0.08, -0.22]] });
const FOURS = body({ h: 0.46, z: -0.2, lean: 1.4, w: [[0.24, 0.05, 0.36], [-0.24, 0.05, 0.36]], f: [[0.12, 0.08, -0.5], [-0.12, 0.08, -0.56]] }), SIT = body({ h: 0.13, z: 0, lean: -0.25, w: [[0.32, 0.05, -0.34], [-0.32, 0.05, -0.34]], f: [[0.15, 0.08, 0.5], [-0.15, 0.08, 0.66]] });
const walk = (t) => { const f = (a, x) => { const s = Math.sin(a), l = Math.max(0, Math.cos(a)); return [x, 0.08 + l * 0.1, s * 0.33]; }, a = t * Math.PI; return body({ h: 0.99 - Math.abs(Math.sin(a)) * 0.03, z: 0, lean: 0.09, w: [[0.25, 0.99, 0.05 - Math.sin(a) * 0.2], [-0.25, 0.99, 0.05 + Math.sin(a) * 0.2]], f: [f(a, 0.1), f(a + Math.PI, -0.1)] }); };

class Doll {
  /** bike：{ x, y, z, yaw, pitch, roll }；v：飛出去的速度；spin：往前翻的角速度 */
  constructor(S, bike, v, spin, col, c) {
    Object.assign(this, { S, col, c, id: ++S.n, state: 'fly', t: 0, still: 0, on: c.on ? { ...c.on } : null, fresh: true }); const m = pose([], bike.x, bike.y, bike.z, bike.yaw, bike.pitch || 0, bike.roll || 0); this.p = RIDE.map((r) => [0, 1, 2].map((i) => m[i * 4] * r[0] + m[i * 4 + 1] * r[1] + m[i * 4 + 2] * r[2] + m[i * 4 + 3]));
    const o = this.hip, sp = hyp(v[0], v[2]) || 1, ax = [v[2] / sp, 0, -v[0] / sp].map((a) => a * spin); ax[1] = rnd(-1, 1) * spin * 0.35; this.dir = [v[0] / sp, v[2] / sp]; this.q = this.p.map((p) => { const w = cross(ax, sub(p, o)); return p.map((a, i) => a - (v[i] + w[i] + rnd(-0.35, 0.35)) * H); });
  }
  get hip() { return mid(this.p[HL], this.p[HR]); }
  get speed() { const o = this.hip, l = mid(this.q[HL], this.q[HR]); return hyp(...sub(o, l)) / H; }
  floor(x, z, y) { if (this.on) { const q = probe(this.on, x, z); if (!q.end) return q.h; } return groundY(x, z, y); }
  bones(n) { const P = this.p; for (let k = 0; k < n; k++) for (const [a, b, l, min] of BONES) { const A = P[a], B = P[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], d = hyp(dx, dy, dz) || 1e-6; if (min && d >= l) continue; const e = (d - l) / d * 0.5; A[0] += dx * e; A[1] += dy * e; A[2] += dz * e; B[0] -= dx * e; B[1] -= dy * e; B[2] -= dz * e; } }
  /** 膝蓋只能往前彎：跑到後面就推回來 */
  knees() { const P = this.p, f = this.front(); for (const i of [0, 1]) { const h = P[HL + i], k = P[KL + i], a = P[FL + i], m = mid(h, a), b = dot(sub(k, m), f); if (b < 0.02) for (let j = 0; j < 3; j++) { k[j] += f[j] * (0.02 - b) * 0.5; a[j] -= f[j] * (0.02 - b) * 0.25; } } }
  front() { const P = this.p; return unit(cross(sub(P[SL], P[SR]), sub(mid(P[SL], P[SR]), mid(P[HL], P[HR])))); }
  tick(cars) {
    const P = this.p, Q = this.q, S = this.S; P.forEach((p, i) => { const q = Q[i]; for (let j = 0; j < 3; j++) { const v = (p[j] - q[j]) * 0.9985; q[j] = p[j]; p[j] += v; } p[1] -= SPILL.g * H * H; }); this.bones(7); this.knees();
    for (let i = 0; i < 13; i++) {
      const p = P[i], q = Q[i], r = RAD[i]; let g = this.gh[i];
      for (const c of cars) { const [a, b] = S.foot.local(c, p[0], p[2]), h = HS[c.kind], ex = h[0] + r - Math.abs(a), ez = h[1] + r - Math.abs(b); if (ex <= 0 || ez <= 0) continue; const top = (c.y ?? groundY(c.x, c.z)) + S.foot.skin(c.kind)(clamp(a, -h[0] + 0.1, h[0] - 0.1), clamp(b, -h[1] + 0.1, h[1] - 0.1)); if (top - g < 0.05 || p[1] - r > top) continue; if (p[1] - r > top - 0.22) { g = top; continue; } const y = c.yaw + (c.oy || 0), s = Math.sin(y), k = Math.cos(y), sa = Math.sign(a) || 1, sb = Math.sign(b) || 1; this.wall(p, q, ...(ex < ez ? [k * sa, -s * sa, ex] : [s * sb, k * sb, ez])); }
      if (this.on) { const b = rails(this.on, p[0], p[2], r); if (b) this.wall(p, q, b.nx, b.nz, b.d); } if (!this.on || this.flat) { const b = S.solids.push(p[0], p[2], r); if (b) this.wall(p, q, b.nx, b.nz, b.d); }
      const L = RIM - 0.6; if (Math.abs(p[0]) > L) this.wall(p, q, -Math.sign(p[0]), 0, Math.abs(p[0]) - L); if (p[2] > L) this.wall(p, q, 0, -1, p[2] - L); else if (p[2] < WATER_Z + 1.6) this.wall(p, q, 0, 1, WATER_Z + 1.6 - p[2]);
      if (p[1] < g + r) { const vy = (p[1] - q[1]) / H; if (vy < -3 && this.thump < 0) { this.thump = 0.16; this.thud = -vy; } p[1] = g + r; q[1] = p[1] + Math.max(0, -vy - 1.5) * -0.18 * H; const dx = p[0] - q[0], dz = p[2] - q[2], l = hyp(dx, dz), k = l > 1e-9 ? Math.max(0, l - SPILL.slide * H * H) / l : 0; q[0] = p[0] - dx * k; q[2] = p[2] - dz * k; }
    }
  }
  wall(p, q, nx, nz, d) { const e = Math.min(d, 0.12); p[0] += nx * e; p[2] += nz * e; const vn = (p[0] - q[0]) * nx + (p[2] - q[2]) * nz; if (vn < 0 || d > 0.0001) { const v = (p[0] - q[0] - nx * e) * nx + (p[2] - q[2] - nz * e) * nz; if (v < 0) { q[0] = p[0] + nx * v * 0.25; q[2] = p[2] + nz * v * 0.25; } else { q[0] += nx * e; q[2] += nz * e; } } }
  /** 物理那一段：回傳是否已經停下來 */
  fall(dt, cars) {
    this.t += dt; this.acc = Math.min(0.05, (this.acc || 0) + dt); this.thump = (this.thump ?? -1) - dt; this.thud = 0; const near = cars.filter((c) => c !== this.c && Math.abs(c.x + (c.ox || 0) - this.p[HL][0]) + Math.abs(c.z + (c.oz || 0) - this.p[HL][2]) < 12 && Math.abs((c.y || 0) - this.p[HL][1]) < 4);
    { const o = this.hip, r = { x: o[0], z: o[2], y: this.on ? this.floor(o[0], o[2], o[1]) : o[1] > 1.4 ? o[1] - 1 : 0, on: this.on }; const w = ride(r); this.on = r.on; this.flat = !!w?.w.flat; } this.gh = this.p.map((q) => this.floor(q[0], q[2], q[1])); /* 地面高度一幀查一次就夠 */ while (this.acc >= H) { this.acc -= H; this.tick(near); }
    if (this.thud > 0) { this.S.audio?.crash?.(clamp(this.thud / 16, 0.12, 0.5)); const o = this.hip; if (this.thud > 4) this.S.fx?.scrape?.(o[0], o[1] - 0.1, o[2], this.dir[0] * 4, this.dir[1] * 4, this.S.time); }
    this.still = this.speed < 0.45 ? this.still + dt : 0; return this.still > 0.3 || this.t > 5.5;
  }
  /** 躺著的位置與要面向哪裡：趴著往頭的方向撐起來，仰躺往腳的方向坐起來 */
  settle() { const P = this.p, u = sub(mid(P[SL], P[SR]), this.hip), prone = this.front()[1] < 0, l = hyp(u[0], u[2]) || 1, s = prone ? 1 : -1; this.key = prone ? FOURS : SIT; { const r = this.root = [this.hip[0], this.hip[2]]; if (!this.on || this.flat) for (let i = 0; i < 6; i++) { const b = this.S.solids.push(r[0], r[1], 0.46); if (!b) break; r[0] += b.nx * b.d; r[1] += b.nz * b.d; } /* 站起來要離牆遠一點 */ } this.a = l < 0.1 ? 0 : Math.atan2(s * u[0], s * u[2]); this.lie = P.map((p) => [...p]); }
  world(L) { const s = Math.sin(this.a), c = Math.cos(this.a), y = this.floor(this.root[0], this.root[1], this.p[HL][1]); this.gy = y; return L.map((v) => [this.root[0] + c * v[0] + s * v[2], y + v[1], this.root[1] - s * v[0] + c * v[2]]); }
  put(P) { this.p = P; this.q = P.map((p) => [...p]); }
  /** 爬起來：0..1 */
  rise(k) { const K = [this.lie, this.world(this.key), this.world(CROUCH), this.world(STAND)], T = [0, 0.4, 0.68, 1]; let i = 0; while (i < 2 && k > T[i + 1]) i++; const u = ease((k - T[i]) / (T[i + 1] - T[i])); this.put(K[i].map((a, j) => lerp3(a, K[i + 1][j], u))); this.bones(6); this.p.forEach((p, j) => { p[1] = Math.max(p[1], this.gy + RAD[j]); }); }
  /** 被車碰到：整個人再被推出去 */
  shove(x, z, vx, vz) { this.q.forEach((q, i) => { const p = this.p[i]; q[0] = p[0] - vx * H; q[1] = p[1] - 1.2 * H; q[2] = p[2] - vz * H; }); this.state = 'fly'; this.t = this.still = 0; }
  items(d) {
    const P = this.p, f = this.front(), up = unit(sub(mid(P[SL], P[SR]), mid(P[HL], P[HR]))), out = [], add = (part, o, dn, z, near) => { const y = unit(dn).map((v) => -v), k = dot(z, y); let w = z.map((v, i) => v - y[i] * k); if (hyp(...w) < 0.05) w = cross([1, 0, 0], y); w = unit(w); const x = cross(y, w); out.push({ k: `s${this.id}_${out.length}`, t: DUMMY, x: o[0], y: o[1], z: o[2], R: [x[0], y[0], w[0], x[1], y[1], w[1], x[2], y[2], w[2]], yaw: 0, pitch: 0, roll: 0, own: false, col: this.col, brake: 0, d: near ? d : 131, far: d, fresh: this.fresh, door: null, dmg: null, hide: 0x1fe & ~(1 << DOLL[part]) }); }, neg = up.map((v) => -v), sf = unit(cross(sub(P[SL], P[SR]), up)), hf = unit(cross(sub(P[HL], P[HR]), up)), neck = mid(P[SL], P[SR]);
    add('chest', neck, neg, sf, true); add('hips', mid(P[HL], P[HR]), neg, hf, true); add('head', P[HD], sub(neck, P[HD]), sf);
    for (const i of [0, 1]) { add('arm', P[SL + i], sub(P[EL + i], P[SL + i]), sf); add('fore', P[EL + i], sub(P[WL + i], P[EL + i]), sf); const th = sub(P[KL + i], P[HL + i]), sh = sub(P[FL + i], P[KL + i]), bend = sub(P[KL + i], mid(P[HL + i], P[FL + i])), z = f.map((v, j) => v * 0.25 + bend[j] * 3); add('thigh', P[HL + i], th, z, true); add('shin', P[KL + i], sh, z);
      // 腳掌：貼近地面時腳尖不要插進地裡
      const a = P[FL + i], dn = unit(sh), k = dot(z, dn); let toe = unit(z.map((v, j) => v - dn[j] * k)); const g = this.floor(a[0], a[2], a[1]); if (a[1] - g < 0.24 && toe[1] < 0) { toe[1] = 0; if (hyp(...toe) < 0.35) toe = [dn[0], 0, dn[2]]; toe = unit(toe); } add('boot', a, Math.abs(dot(dn, toe)) > 0.9 ? f.map((v) => v) : a[1] - g < 0.1 && this.state !== 'fly' && this.state !== 'lie' ? [0, -1, 0] : dn, toe); }
    this.fresh = false; return out;
  }
}

export class Spill {
  constructor(o) { Object.assign(this, o); /* pl tr game foot solids audio fx crash accent(騎士顏色) toast */ this.n = 0; this.on = true; this.list = []; this.mine = null; this.blend = null; this.walks = []; this.time = 0; this.foot.spill = this; this.crash.onWreck = (c) => { if (c.kind === MOTO && this.tr.cars.includes(c) && !c.down && this.on) this.agent(c, 5.5, 5); }; }
  /** 玩家這一幀的物理跑完之後：v0 是撞擊前的速度 */
  check(v0) {
    const p = this.pl, G = this.game, k = p.thud || 0, tap = this.tr.tap; p.thud = 0; this.tr.tap = null; if (tap && !p.foot && this.on) { const [c, f] = tap; if (c.kind === MOTO && !c.wreck && !c.down && f > SPILL.tap && this.tr.cars.includes(c)) this.agent(c, Math.min(9, f * 0.45), 1.6 + f * 0.09, [v0[0] * 0.35, v0[1] * 0.35]); }
    const dead = G.dead > 0, was = this.dead; this.dead = dead; if (!this.on || p.foot || p.kind !== MOTO || this.mine || (p.hold && !dead)) return; if (dead && !was) return this.throw(v0, 6, 'dead'); if (!dead && k > SPILL.fall) this.throw(v0, k, G.cur && !G.cur.walk ? 'race' : 'free');
  }
  throw(v0, k, mode) {
    const p = this.pl, sp = hyp(...v0), m = Math.min(1, SPILL.max / Math.max(sp, 1)) * 0.9, side = p.roll > 0.05 ? 1 : p.roll < -0.05 ? -1 : Math.random() < 0.5 ? 1 : -1, v = [v0[0] * m, 1.7 + Math.min(3.2, k * 0.11), v0[1] * m];
    if (sp < k * 0.6) { v[0] = p.vx * 0.9; v[2] = p.vz * 0.9; } // 停著被撞：跟著被推的方向
    this.mine = new Doll(this, p, v, 1.5 + Math.min(4, k * 0.16), this.accent(), p); this.mine.mode = mode; this.mine.k = k; this.list.push(this.mine); p.down = side; p.wheelie = p.boosting = p.knee = 0; p.low = false; this.spin = rnd(1.2, 2.6) * side * Math.min(1, sp / 14); this.view = null; this.blend = null; this.foot.brake = 0; this.audio?.sfx?.('scrap');
  }
  /** 路上的騎士被撞下來 */
  agent(c, k, up, push = [0, 0]) {
    const s = Math.sin(c.yaw), q = Math.cos(c.yaw), x = c.x + (c.ox || 0), z = c.z + (c.oz || 0); if (hyp(x - this.pl.x, z - this.pl.z) > 160) { c.down = 0; return; } const v = [s * c.v * 0.8 + clamp(c.vox || 0, -k, k) * 0.7 + push[0], up, q * c.v * 0.8 + clamp(c.voz || 0, -k, k) * 0.7 + push[1]];
    const d = new Doll(this, { x, y: c.y ?? groundY(x, z), z, yaw: c.yaw + (c.oy || 0), pitch: c.pitch, roll: c.roll }, v, 1.5 + k * 0.3, c.col, c); d.mode = 'npc'; this.list.push(d); c.down = Math.random() < 0.5 ? 1 : -1; d.tag = c.down; c.v = 0; const o = this.list.filter((e) => e.mode === 'npc'); if (o.length >= SPILL.most) this.end(o[0]);
  }
  end(d) { this.list = this.list.filter((e) => e !== d); if (d.mode === 'npc') { if (!d.lost && !d.c.wreck) d.c.down = 0; } else if (this.mine === d) { this.mine = null; this.pl.down = 0; } }
  cancel() { const d = this.mine; if (d) this.end(d); this.blend = this.view = null; }
  clear() { for (const d of [...this.list]) this.end(d); this.blend = this.view = null; }
  /** 倒地的機車自己滑：取代 Player.step */
  skid(dt) {
    const p = this.pl, c = { x: p.x, z: p.z, y: p.y, on: p.on, yaw: p.yaw, kind: MOTO, ox: 0, oz: 0, oy: 0, vox: p.vx, voz: p.vz, voy: this.spin, pitch: p.pitch }; if (hyp(p.vx, p.vz) > 5 && Math.random() < dt * 26) this.fx?.scrape?.(p.x, p.y + 0.08, p.z, p.vx, p.vz, this.time); this.foot.physics(c, dt); this.spin = c.voy; Object.assign(p, { x: c.x, z: c.z, on: c.on, yaw: c.yaw, vx: c.vox, vz: c.voz, speed: 0, steer: 0, st: 0, yr: 0, throttle: 0, brake: 0, boosting: 0, slip: 0, rpm: 0.12, gear: 1, vy: 0, hit: Math.max(0, p.hit - dt * 2.4) });
    p.y += ((c.y ?? groundY(p.x, p.z)) - p.y) * Math.min(1, dt * 18); p.pitch += (c.pitch - p.pitch) * Math.min(1, dt * 10); p.roll += (FELL * p.down - p.roll) * Math.min(1, dt * 9);
  }
  /** 每幀（行人之後、車流之前）：所有摔下來的人 */
  step(dt, time) {
    this.time = time; const p = this.pl; for (const w of this.walks) { const i = WALK.indexOf(w); if (i >= 0) WALK.splice(i, 1); } this.walks.length = 0; if (this.blend && (this.blend.t += dt) > this.blend.T) this.blend = null; if (!this.list.length || !(dt > 0)) return;
    const cars = [...this.foot.all(), ...(this.game.rivals || [])], sp = hyp(p.vx, p.vz), s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    for (const d of [...this.list]) {
      if (d.mode === 'npc' ? !d.lost && d.c.down !== d.tag && !d.c.wreck : d !== this.mine && d.state !== 'ghost') { this.end(d); continue; } const o = d.hip; if (!Number.isFinite(o[0] + o[1] + o[2])) { if (d === this.mine) this.back(d); else this.end(d); continue; }
      if (d.mode === 'npc') { if (hyp(o[0] - p.x, o[2] - p.z) > 150) { this.end(d); continue; } const x = o[0] - p.x, z = o[2] - p.z, a = x * c - z * s, b = x * s + z * c, h = HS[p.kind]; if (!p.foot && !p.down && sp > 2.5 && Math.abs(a) < h[0] + 0.3 && Math.abs(b) < h[1] + 0.35 && Math.abs(o[1] - p.y) < 1.4) { const e = (Math.sign(a) || 1) * (2 + sp * 0.12); d.shove(o[0], o[2], p.vx * 0.6 + c * e, p.vz * 0.6 - s * e); } } // 被玩家的車碰到：往旁邊推開
      if (d.state === 'fly') { if (d.fall(dt, cars)) { d.state = 'lie'; d.w = d.mode === 'npc' ? rnd(1.4, 3) : d.mode === 'race' ? 0.1 : 0.45; d.settle(); } }
      else if (d.state === 'lie') { if (d.mode === 'dead') { if (!(this.game.dead > 0)) this.back(d); } else if ((d.lost || !(d.mode === 'npc' && d.c.wreck)) && (d.w -= dt) <= 0) { d.state = 'up'; d.t = 0; } }
      else if (d.state === 'up') { d.t += dt / (d.mode === 'npc' ? 1.7 : d.mode === 'race' ? 0.8 : 1.25); d.rise(Math.min(1, d.t)); if (d.t >= 1) { if (d.mode === 'npc') { d.state = 'walk'; d.t = d.ph = 0; } else if (d.mode === 'race') this.back(d); else this.rise(d); } }
      else if (d.state === 'walk') { if (d.lost) { if (this.chase(d, dt)) { this.end(d); continue; } } else this.home(d, dt, cars); } else if (d.state === 'mount') { d.t += dt / 0.7; const q = d.c, x = q.x + q.ox, z = q.z + q.oz, m = pose([], x, q.y ?? groundY(x, z), z, q.yaw + q.oy, q.pitch || 0, (q.roll || 0)), k = ease(d.t); d.put(RIDE.map((r, i) => lerp3(d.lie[i], [0, 1, 2].map((j) => m[j * 4] * r[0] + m[j * 4 + 1] * r[1] + m[j * 4 + 2] * r[2] + m[j * 4 + 3]), k))); d.bones(3); if (d.t >= 1) { this.end(d); continue; } }
      else if (d.state === 'ghost' && (d.t -= dt) <= 0) { this.end(d); continue; }
      if (d.state !== 'fly' && d.state !== 'ghost' && d.state !== 'mount' && !this.game.off) { const h = d.hip, w = { x: h[0], z: h[2], y: d.on ? h[1] : 0 }; this.walks.push(w); WALK.push(w); } // 車流會讓
    }
  }
  /** 玩家把倒地的機車騎走了：騎士爬起來追幾步，追不到就算了 */
  robbed(c) { const d = this.list.find((e) => e.mode === 'npc' && e.c === c && !e.lost); if (!d) return; d.lost = true; d.gone = 0; d.c = { x: c.x, z: c.z, ox: 0, oz: 0, wreck: 0 }; if (d.state === 'mount') { d.settle(); d.state = 'lie'; d.w = 0.4; } }
  chase(d, dt) {
    const p = this.pl, l = hyp(p.x - d.root[0], p.z - d.root[1]); d.gone += dt; if (l > 60 || (d.gone > 14 && l > 25) || d.gone > 40) return true; if (!d.told) { d.told = true; if (l < 30) this.game.inside?.tell('騎士', '喂！那是我的車！'); }
    const run = d.gone < 7 && l > 2.6, a = Math.atan2(p.x - d.root[0], p.z - d.root[1]); this.stride(d, dt, a, run ? 3.6 : 0, [...this.foot.all(), ...(this.game.rivals || [])]); return false; }
  /** 這個位置有沒有車擋著（c：自己的車不算） */
  taken(d, x, z, cars, r = 0.36) { for (const c of cars) { if (c === d.c || Math.abs(c.x + (c.ox || 0) - x) + Math.abs(c.z + (c.oz || 0) - z) > 14 || Math.abs((c.y ?? 0) - (d.on ? d.gy ?? 0 : c.y ?? 0)) > 2.5) continue; const [a, b] = this.foot.local(c, x, z), h = HS[c.kind]; if (Math.abs(a) < h[0] + r && Math.abs(b) < h[1] + r) return c; } return null; }
  /** 往 a 方向走一步：前面有車或牆就往旁邊繞，繞的方向記住不來回換 */
  stride(d, dt, a, sp, cars) {
    const [x, z] = d.root, walled = (X, Z) => (!d.on || d.flat) && !!this.solids.push(X, Z, 0.3), bad = (o, r) => { const s = Math.sin(a + o), c = Math.cos(a + o); for (const k of r ? [0.5, 1, 1.5] : [0.45, 0.9]) if (this.taken(d, x + s * k, z + c * k, cars, r) || walled(x + s * k, z + c * k)) return true; return false; };
    if (sp > 0 && bad(0, d.w1 ? 0.5 : undefined) /* 繞到一半要看得更遠才回正 */) { const T = [0.5, 0.9, 1.3, 1.7, 2.2, 2.7], find = (w) => T.find((o) => !bad(o * w)); if (!d.w1) { const l = find(1) ?? 9, r = find(-1) ?? 9; d.w1 = l <= r ? 1 : -1; } let o = find(d.w1); if (o === undefined) { d.w1 = -d.w1; o = find(d.w1); } if (o !== undefined) a += o * d.w1; d.w2 = 0.8; } else if ((d.w2 = (d.w2 || 0) - dt) <= 0) d.w1 = 0;
    d.a += clamp(wrap(a - d.a), -dt * 6, dt * 6); const v = sp * Math.max(0, Math.cos(wrap(a - d.a))), X = x + Math.sin(d.a) * v * dt, Z = z + Math.cos(d.a) * v * dt; d.root[0] = X; d.root[1] = Z; { const c = this.taken(d, X, Z, cars, 0.3); if (c) { /* 貼著車身滑過去，不穿進車裡 */ const [p, q] = this.foot.local(c, X, Z), h = HS[c.kind], ep = h[0] + 0.3 - Math.abs(p), eq = h[1] + 0.3 - Math.abs(q), y = c.yaw + (c.oy || 0), s = Math.sin(y), k = Math.cos(y), m = Math.min(ep, eq, dt * 4 + 0.02), e = ep < eq ? Math.sign(p) || 1 : Math.sign(q) || 1; if (ep < eq) { d.root[0] += k * e * m; d.root[1] -= s * e * m; } else { d.root[0] += s * e * m; d.root[1] += k * e * m; } } } if (!d.on || d.flat) { const b = this.solids.push(d.root[0], d.root[1], 0.35); if (b) { d.root[0] += b.nx * b.d; d.root[1] += b.nz * b.d; } } d.ph += v * dt / (v > 2.5 ? 1.05 : 0.72); d.put(d.world(v > 0.2 ? walk(d.ph) : STAND)); return v;
  }
  /** 路上的騎士走回自己的車旁，扶起來騎走 */
  home(d, dt, cars) {
    const c = d.c, y = c.yaw + c.oy, x = c.x + c.ox, z = c.z + c.oz, e = Math.sign((d.root[0] - x) * Math.cos(y) - (d.root[1] - z) * Math.sin(y)) || 1, tx = x + Math.cos(y) * e * 0.62, tz = z - Math.sin(y) * e * 0.62, dx = tx - d.root[0], dz = tz - d.root[1], l = hyp(dx, dz); d.t += dt; if (c.wreck) { d.settle(); d.state = 'lie'; return; }
    if (l < 0.25 || d.t > 22) { if (d.t > 22 && l > 3) return this.end(d); d.state = 'mount'; d.t = 0; d.lie = d.p.map((q) => [...q]); c.down = d.tag = 1e-3; /* 車開始立起來 */ return; }
    this.stride(d, dt, Math.atan2(dx, dz), Math.min(1.75, l * 3), l < 1.2 ? [] : cars);
  }
  /** 任務中或報廢後：直接回到車上 */
  back(d) { const p = this.pl; this.shift(0.7); this.end(d); p.roll *= 0.5; p.vx = p.vz = 0; }
  /** 站起來：變成步行，車子留在倒下的地方 */
  rise(d) {
    const p = this.pl, G = this.game, F = this.foot, side = p.down; if ((G.cur && !G.cur.walk) || G.dead > 0 || p.hold) return this.back(d); p.vx = p.vz = 0; const [x, z] = d.root; F.exit(); if (!p.foot) return this.back(d); const c = F.own || this.tr.loose[this.tr.loose.length - 1]; c.down = side; F.film = null; p.down = 0; if (F.free(x, z) || d.on) { p.x = x; p.z = z; p.on = d.on ? { ...d.on } : null; p.y = d.floor(x, z, d.p[HL][1]); }
    F.e = -0.12; { const to = Math.atan2(c.x - p.x, c.z - p.z), q = this.view?.q; p.yaw = to; if (q) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q), y = Math.atan2(f.x, f.z), e = wrap(to - y); p.yaw = Math.abs(e) < 0.9 ? to : y; } } /* 沿用跟拍時看的方向，車就在前面才對準它，不會突然大轉身 */ F.safe = 1.2; if (this.crash.on) F.hp = Math.max(0.35, 1 - Math.max(0, d.k - 8) * 0.022); this.mine = null; d.state = 'ghost'; d.t = 0.3; this.shift(0.6); if (!this.told) { this.told = true; this.toast('走到機車旁邊就能扶起來繼續騎', 3200); }
  }
  // ---------- 鏡頭 ----------
  /** 從現在的跟拍鏡頭接回一般鏡頭 */
  shift(T) { if (this.view) this.blend = { t: 0, T, p: this.view.p.clone(), q: this.view.q.clone(), f: this.view.f }; this.view = null; }
  /** 蓋在一般鏡頭之上：此時 C 是一般鏡頭的位置 */
  camera(C, dt, clip) {
    const d = this.mine; if (d) { const o = d.hip, V = this.view ||= { p: C.position.clone(), l: new THREE.Vector3(o[0], o[1] + 0.2, o[2]), q: new THREE.Quaternion(), f: C.fov, a: Math.atan2(d.dir[0], d.dir[1]) }, k = 1 - Math.exp(-dt * 5.5), g = d.floor(o[0], o[2], o[1]), up = d.state === 'up' ? 1 : 0; this.v ||= new THREE.Vector3(); this.v.set(o[0] - Math.sin(V.a + 0.35) * (3.1 - up * 0.4), g + 1.5 + Math.max(0, o[1] - g - 0.9) * 0.6, o[2] - Math.cos(V.a + 0.35) * (3.1 - up * 0.4)); clip(this.v); V.p.lerp(this.v, k); V.p.y = Math.max(V.p.y, g + 0.4); this.v.set(o[0], o[1] + 0.15, o[2]); V.l.lerp(this.v, 1 - Math.exp(-dt * 11)); V.f += (58 - V.f) * k; C.position.copy(V.p); C.up.set(0, 1, 0); C.lookAt(V.l); C.fov = V.f; V.q.copy(C.quaternion); return; }
    const B = this.blend; if (B) { const k = ease(B.t / B.T); C.position.lerpVectors(B.p, C.position, k); C.quaternion.copy((this.q ||= new THREE.Quaternion()).copy(B.q).slerp(C.quaternion, k)); /* 不能拿 C.quaternion 同時當來源與結果：會整段不動、最後一格才跳過去 */ C.fov = B.f + (C.fov - B.f) * k; }
  }
  /** 給實例表：最近的先進光追 */
  items(cx, cz) { const out = []; for (const d of this.list) { const o = d.hip, l = hyp(o[0] - cx, o[2] - cz); if (l < 170) out.push(...d.items(d.mode === 'npc' ? l : -0.9)); } return out; }
}
