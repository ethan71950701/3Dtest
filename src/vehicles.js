// 玩家車輛物理、車流 AI、浮空車、單軌列車
import { P, N, EDGE, RIM, HALF, WATER_Z, halfW, rng, RAIL_Z, RAIL_Y, RAIL_V } from './city.js';
import { WAYS, BY, POSTS, FOOT, LANE, FORKS, CROSS, COIL, probe, around, enter, surface, at, cutAt } from './ways.js';
import { hours } from './hours.js';
import { drive, rig, specOf } from './dynamics.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 機車（模型在 moto.js）：TYPES 裡的索引、靠側柱停著的傾斜、倒在地上的傾斜 */
export const MOTO = 20, STAND = -0.13, FELL = 1.32;
/** 過彎該壓多斜（弧度，負的是往左）：速度乘轉向率就是側向加速度 */
export const lean = (v, yr, low = 0) => { const m = 0.82 + 0.2 * low; return -clamp(Math.atan(v * yr / 9.8) * (0.86 + 0.14 * low), -m, m); }; // low：壓低過彎

const local = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return s.yaw ? [Math.cos(s.yaw) * dx - Math.sin(s.yaw) * dz, Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz] : [dx, dz]; };
export class Solids { // 2D 碰撞格網（有 yaw 的是斜街旁轉了方向的房子）
  constructor(list, cell = 20) { this.c = cell; this.m = new Map(); for (const s of list) { const r = s.yaw ? Math.hypot(s.hx, s.hz) : 0, ex = Math.max(s.hx, r) + 3, ez = Math.max(s.hz, r) + 3; for (let i = Math.floor((s.x - ex) / cell); i <= Math.floor((s.x + ex) / cell); i++) for (let j = Math.floor((s.z - ez) / cell); j <= Math.floor((s.z + ez) / cell); j++) { const k = i * 4096 + j; if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(s); } } }
  near(x, z) { return this.m.get(Math.floor(x / this.c) * 4096 + Math.floor(z / this.c)) || []; }
  push(x, z, r) { // 圓對方塊：回傳推出向量
    let hit = null; for (const s of this.near(x, z)) { const [dx, dz] = local(s, x, z), qx = clamp(dx, -s.hx, s.hx), qz = clamp(dz, -s.hz, s.hz); let ex = dx - qx, ez = dz - qz, d = Math.hypot(ex, ez); if (d > r) continue; if (d < 1e-4) { const ox = s.hx - Math.abs(dx), oz = s.hz - Math.abs(dz); if (ox < oz) { ex = Math.sign(dx) || 1; ez = 0; d = -ox; } else { ex = 0; ez = Math.sign(dz) || 1; d = -oz; } hit = { nx: ex, nz: ez, d: r - d }; } else hit = { nx: ex / d, nz: ez / d, d: r - d }; if (s.yaw) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), { nx, nz } = hit; hit.nx = c * nx + n * nz; hit.nz = c * nz - n * nx; } x += hit.nx * hit.d; z += hit.nz * hit.d; }
    return hit && { ...hit, x, z };
  }
  inside(x, z, r) { for (const s of this.near(x, z)) { let dx = x - s.x, dz = z - s.z; if (s.yaw) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), q = c * dx - n * dz; dz = n * dx + c * dz; dx = q; } if (Math.abs(dx) < s.hx + r && Math.abs(dz) < s.hz + r) return true; } return false; }
}
/** 路面高度；給了 y 就先找那個高度附近的高架或地下路面 */
export const groundY = (x, z, y) => (y !== undefined && surface(x, z, y)?.h) || flatY(x, z);
/** 車子在立體道路上的狀態：從貼地的頭尾開進來、從頭尾開出去。回傳目前所在位置的投影，在地面時為 null */
export function ride(o) {
  if (o.on) { const q = probe(o.on, o.x, o.z); if (q.end || (Math.abs(q.h) < FOOT && !q.rail && Math.abs(q.lat) > q.hw - 0.3)) { o.on = null; return null; } o.on = { id: q.id, i: q.i }; return q; }
  if (Math.abs(o.y || 0) > 0.8) return null; const q = enter(o.x, o.z); if (q) o.on = { id: q.id, i: q.i }; return q;
}
/** 立體道路的護欄與柱子：半徑 r 的圓要被推多少 */
export function rails(on, x, z, r) {
  const q = probe(on, x, z); if (q.w.dead && q.raw > q.w.L - r) return { nx: -q.tx, nz: -q.tz, d: q.raw - q.w.L + r }; const over = Math.abs(q.lat) - (q.hw - r); if ((Math.abs(q.h) > FOOT || q.rail) && !q.end && over > 0) { const e = -Math.sign(q.lat); return { nx: e * q.tz, nz: -e * q.tx, d: over }; }
  if (q.hw > 7) for (const p of POSTS) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (p.id === on.id && d < p.r + r && d > 1e-3) return { nx: dx / d, nz: dz / d, d: p.r + r - d }; } return null;
}
const flatY = (x, z) => { if (z < -EDGE) return 0.15 * clamp((-EDGE - halfW(N) - z) / 0.35, 0, 1); const k = clamp(Math.round(x / P), -N, N), j = clamp(Math.round(z / P), -N, N); const dx = Math.abs(x - k * P) - halfW(k), dz = Math.abs(z - j * P) - halfW(j); return 0.15 * clamp(Math.min(dx, dz) / 0.35, 0, 1); };

/** 寫入剛體矩陣（yaw→pitch→roll）到 3 列 */
export function pose(out, x, y, z, yaw, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry * Rx * Rz
  out[0] = cy * cr + sy * sp * sr; out[1] = -cy * sr + sy * sp * cr; out[2] = sy * cp; out[3] = x;
  out[4] = cp * sr; out[5] = cp * cr; out[6] = -sp; out[7] = y;
  out[8] = -sy * cr + cy * sp * sr; out[9] = sy * sr + cy * sp * cr; out[10] = cy * cp; out[11] = z; return out;
}

const OFF = { k: 0, D: 0, rem: 9, ye: 0, held: 0, soft: 0 }, UNIT = { engine: 1, top: 1, grip: 1, nitro: 1, armor: 1 };
export class Player {
  constructor(solids) { this.S = solids; this.kind = 0; this.x = -3; this.z = -60; this.yaw = 0; this.vx = 0; this.vz = 0; this.steer = 0; this.pitch = 0; this.roll = 0; this.pv = 0; this.rv = 0; this.y = 0; this.vy = 0; this.spin = 0; this.brake = 0; this.speed = 0; this.slip = 0; this.boost = 1; this.boosting = 0; this.hit = 0; this.rpm = 0; this.gear = 1; this.throttle = 0; this.st = this.yr = this.dr = this.dir = this.off = 0; this.wheelie = 0; this.knee = 0; this.low = false; this.assist = true; }
  /** 是否正在棋盤街道上（彎街與它平面相交時，直行的車不要被彎街帶走） */
  grid() { const k = Math.round(this.x / P), j = Math.round(this.z / P), a = Math.abs(Math.sin(this.yaw)) > 0.7; return a ? Math.abs(this.z - j * P) < halfW(clamp(j, -N, N)) : Math.abs(this.x - k * P) < halfW(clamp(k, -N, N)); }
  static T = { lat: 29, low: 0.2, rad: 4.8, ease: 0.7, scrub: 0.35, att: 7, attV: 3, ret: 22, exp: 1.3, yaw: 24, al: 5, alc: 0.9, slide: 32, spin: 10, push: 16, hold: 5.2, a0: 0.11, a1: 0.62, aH: 0.1, save: 0.75, base: 0.24, grow: 0.33, fall: 1.3, cut: 2.6 }; // a0／a1：方向放開、打滿時的甩尾角（弧度），aH：拉著手煞再多一點；save：反打收尾後保護幾秒
  /**
   * 路口過彎輔助：只調整「這一刻的車有多好轉」，方向與時機永遠由玩家決定，不接管路線。
   * k 0..1：離路口夠近而且正在打方向；rem：行進方向離橫街還差幾度（弧度）；soft 0..1：快擺正時放軟，避免轉過頭。
   */
  junction(dt, inp, S) {
    const Q = Math.PI / 2, a = Math.abs(S), J = this.jn, vh = Math.atan2(this.vx, this.vz), v = Math.hypot(this.vx, this.vz);
    if (J) { J.idle = a < 0.12 && !this.dir ? J.idle + dt : 0; if (J.idle > 0.3 || S * J.D < -0.25 && !this.dir || v < 3) this.jn = null; }
    if (!this.jn) {
      if (this.assist === false || inp.free || a < 0.2 || v < 6 || (this.on && !BY[this.on.id].flat) || !this.grid()) return OFF; const y0 = Math.round(vh / Q) * Q; if (Math.abs(wrap(vh - y0)) > 0.4) return OFF;
      const D = Math.sign(S), ux = Math.round(Math.sin(y0)), uz = Math.round(Math.cos(y0)), ax = ux !== 0, sg = ax ? ux : uz, ye = y0 + D * Q, e = Math.round(ax ? Math.cos(ye) : Math.sin(ye)), j = Math.round((ax ? this.z : this.x) / P), run = ax ? this.x : this.z, off = D * LANE, k = sg > 0 ? Math.ceil((run - off - 6) / P) : Math.floor((run + off + 6) / P);
      if (Math.abs(k) > N || Math.abs(j + e) > N) return OFF; this.jn = { D, ye, line: k * P + off * sg, ax, sg, idle: 0, k: 0, t: 0, held: 0 }; }
    const c = this.jn, g = (c.line - (c.ax ? this.x : this.z)) * c.sg, rem = wrap(c.ye - vh) * c.D, need = 13 + Math.max(0, v * v - 300) / 44 + v * 0.22, near = clamp((need + 10 - g) / 12, 0, 1); c.k += ((rem > -0.2 ? near : 0) - c.k) * Math.min(1, dt * 7);
    c.held = a > 0.45 || this.dir ? c.held + dt : 0; c.t = rem < 0.12 ? c.t + dt : 0; return { k: c.k, D: c.D, rem, ye: c.ye, held: c.held, soft: c.k * (1 - clamp((c.t - 0.45) / 0.35, 0, 1)) }; // 擺正後還一直按著方向，就放手讓玩家繼續轉
  }
  /** 擬真操控：四輪輪胎與懸吊（dynamics.js）。甩尾計分沿用 slip／dr */
  realDrive(dt, inp, mu) {
    let R = this.rig; const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), f = this.vx * sy + this.vz * cy, l = this.vx * cy - this.vz * sy;
    const C = specOf(this.kind); if (!R || R.kind !== this.kind || (R.x !== null && Math.hypot(this.x - R.x, this.z - R.zz) > 4)) { R = this.rig = rig(); R.kind = this.kind; R.w.fill(f / C.R); this.yr = 0; while (R.gear < C.gears.length && Math.abs(f) / C.R * C.gears[R.gear - 1] * C.final * 9.55 > C.red * 0.8) R.gear++; } // 剛切換、換車或被傳送：輪速與檔位跟上車速
    let S = clamp(inp.steer, -1, 1); { const T = Player.T, c = this.st * S < 0 ? 0 : this.st, away = Math.abs(S) > Math.abs(c), rate = away ? T.att - T.attV * clamp(Math.abs(f) / 50, 0, 1) : T.ret; this.st = c + clamp(S - c, -rate * dt, rate * dt); }
    const wantBoost = inp.boost && this.boost > 0.02 && inp.throttle > 0; this.boosting += ((wantBoost ? 1 : 0) - this.boosting) * Math.min(1, dt * 5); this.boost = clamp(this.boost + (wantBoost ? -0.28 / mu.nitro : (0.11 + 0.14 * this.dr) * mu.nitro * (mu.gas ?? 1)) * dt, 0, 1);
    let throttle = inp.throttle; if (inp.limit && this.assist !== false && !inp.boost && f > inp.limit) throttle = Math.min(throttle, 1 - clamp((f - inp.limit) / 4, 0, 1) * 1.55);
    // 路面高低（人行道邊緣會透過輪胎與避震傳上來）與坡道重力
    let road = null; if (!this.on) { const h = [0, 1, 2, 3].map((i) => { const x = i < 2 ? C.a : -C.b, y = i & 1 ? C.half : -C.half; return groundY(this.x + sy * x + cy * y, this.z + cy * x - sy * y); }), mid = (h[0] + h[1] + h[2] + h[3]) / 4; road = h.map((q) => clamp(q - mid, -0.1, 0.1)); }
    const g = this.on && this.grade, down = g ? -9.81 * Math.sin(Math.atan(g.k)) : 0, gx = g ? down * (g.tx * sy + g.tz * cy) : 0, gy = g ? down * (g.tx * cy - g.tz * sy) : 0;
    const o = drive(R, dt, { f, l, r: this.yr, st: this.st, throttle, hand: !!inp.hand, assist: this.assist !== false, boost: this.boosting, wet: inp.wet || 0, mu, spec: C, gx, gy, road });
    this.gear = R.gear; this.rpm = clamp(R.rpm / C.red, 0.12, 1);
    this.yr = o.r; this.yaw = wrap(this.yaw + o.yawed); const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); this.vx = s2 * o.f + c2 * o.l; this.vz = c2 * o.f - s2 * o.l; this.steer = o.delta; this.slip = Math.abs(o.l);
    const beta = Math.abs(o.f) > 4 ? Math.atan2(-o.l, o.f) : 0, sliding = Math.abs(beta) > 0.2 && Math.hypot(o.f, o.l) > 8; this.dr += ((sliding ? 1 : 0) - this.dr) * Math.min(1, dt * 5); if (this.dr < 0.01) this.dr = 0; this.dir = sliding && inp.hand ? Math.sign(beta) : 0; this.donut = 0;
    this.throttle = Math.max(0, inp.throttle); this.brake = o.brake > 0 || inp.hand || (o.reverse && f > -0.5) ? 1 : 0;
  }
  /**
   * 街機式操控：直接決定「車頭每秒轉多少」與「側滑收斂多快」，不模擬輪胎。
   * 重點：轉向隨速度收斂、打方向與回正速率分開、過彎不掉速、甩尾角度由輔助控制（不會打轉）、擦牆會滑過去。
   */
  step(dt, inp) {
    const bike = this.kind === MOTO; if (bike) { /* 機車不甩尾：同樣的操作（手煞＋方向）變成壓低過彎，彎轉得更緊；方向放開就結束。沒打方向時手煞就是煞車 */ const s = Math.abs(clamp(inp.steer, -1, 1)), v = this.speed, on = (inp.hand || this.low) && s > 0.25 && v > 9; this.low = on; this.knee += ((on ? 1 : 0) - this.knee) * Math.min(1, dt * 5); this.dir = this.donut = 0; const stop = inp.hand && !on && v > 1 && (inp.throttle <= 0 || s <= 0.25); inp = { ...inp, hand: false, throttle: stop ? -0.6 : inp.throttle }; } else this.knee = 0;
    const mu = this.mul || UNIT; if (this.hold) { inp = { ...inp, throttle: 0, boost: false }; const k = Math.exp(-dt * 5); this.vx *= k; this.vz *= k; } // mul：升級倍率；hold：起跑倒數時鎖定
    const real = this.sim && !bike; let acc = 0, f = 0; if (real) { this.realDrive(dt, inp, mu); f = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw); } else { this.rig = null; this.heave = 0;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); f = this.vx * sy + this.vz * cy; let l = this.vx * cy - this.vz * sy; const sp = Math.abs(f), v0 = Math.hypot(f, l), wet = inp.wet || 0; let S = clamp(inp.steer, -1, 1); /* 反打保護：剛用反打收掉甩尾時，方向還打在另一邊；慢慢才交還，車子不會又往那邊歪 */ if (this.sv > 0) { if (S * this.sd > -0.1 || inp.hand) this.sv = 0; else { this.sv -= dt; const k = 1 - clamp(this.sv / Player.T.save, 0, 1); S *= k * k; } } const jn = this.junction(dt, inp, S), jk = jn.k * (S * jn.D > 0 || this.dir ? 1 : 0);
    if (inp.limit && this.assist !== false && !inp.boost && f > inp.limit) inp = { ...inp, throttle: Math.min(inp.throttle, 1 - clamp((f - inp.limit) / 4, 0, 1) * 1.55) }; // 導航前方要轉彎：太快就先收油，再輕輕煞
    // 方向盤：打出去較緩（高速更緩），回正與反打很快
    { const T = Player.T, c = this.st * S < 0 ? 0 : this.st, away = Math.abs(S) > Math.abs(c), rate = away ? T.att - T.attV * clamp(sp / 50, 0, 1) : T.ret; this.st = c + clamp(S - c, -rate * dt, rate * dt); } // 換邊時立即歸中，不用等方向盤慢慢轉回來
    const wantBoost = inp.boost && this.boost > 0.02 && inp.throttle > 0; this.boosting += ((wantBoost ? 1 : 0) - this.boosting) * Math.min(1, dt * 5); this.boost = clamp(this.boost + (wantBoost ? -0.28 / mu.nitro : (0.11 + 0.14 * Math.max(this.dr, this.knee)) * mu.nitro * (mu.gas ?? 1)) * dt, 0, 1); // 甩尾會多回氮氣
    const top = (62 + 24 * this.boosting) * mu.top; this.brake = 0; this.throttle = Math.max(0, inp.throttle);
    if (inp.throttle > 0) { acc = f < -0.5 ? 30 : (17 + 13 * this.boosting) * mu.engine * inp.throttle * Math.max(inp.throttle < 0.97 ? -0.5 : 0, 1 - Math.pow(Math.max(0, f) / (top * (inp.throttle < 0.97 ? 0.12 + 0.85 * inp.throttle : 1)), 1.35)); /* 油門踩一半就停在一半的速度，不會慢慢爬到極速 */ if (f < -0.5) this.brake = 1; }
    if (bike && f < 0 && !inp.throttle) acc += Math.min(3, -f * 6); // 雙腳煞住
    if (inp.throttle < 0) { if (f > 0.6) { acc = 40 * inp.throttle; this.brake = 1; } else acc = bike ? 6 * inp.throttle * Math.max(0, 1 + f / 1.4) /* 機車沒有倒檔：雙腳撐地往後推，約 5 km/h */ : 11 * inp.throttle * Math.max(0, 1 + f / 13); }
    const T0 = Player.T, turn = Math.abs(this.st) * (1 - this.dr); if (acc > 0 && f > 0) acc *= (1 - T0.ease * turn * clamp((f - 9) / 12, 0, 1)) * (this.dir && inp.hand ? 0.35 : 1); acc -= f * (inp.throttle > 0 ? 0.012 : 0.1) + Math.sign(f) * Math.min(0.7, sp * 2) + Math.max(0, f - 14) * T0.scrub * turn * turn; if (jk > 0 && f > 15) acc -= Math.min(20, (f - 15) * 1.5) * jk * this.st * this.st * (this.dir ? 0.8 : 1) * clamp((jn.held - 0.16) / 0.3, 0, 1); // 路口：方向打越多、收速越多。打滿方向時自動收油、帶一點煞車，彎才收得進來
     if (inp.hand) { this.brake = 1; if (this.dr < 0.3) acc -= Math.sign(f) * Math.min(7, sp * 3); }
    // 車頭轉速上限：低速受最小迴轉半徑限制，高速受側向加速度限制；煞車時車頭更願意進彎
    const T = Player.T, lat = T.lat * (1 + T.low * clamp(1 - sp / 32, 0, 1)) * (0.75 + 0.25 * mu.grip) * (1 - 0.08 * wet) * (inp.throttle < 0 && f > 6 ? 1.22 : inp.throttle === 0 ? 1.08 : 1) * (1 + 0.42 * jk) * (1 + 0.28 * this.knee), ra = sp / (bike ? (f < 0 ? 1.6 : 3.4) : T.rad), rb = lat / Math.max(sp, 1), cap = ra * rb / Math.max(1e-6, Math.pow(ra ** 4 + rb ** 4, 0.25));
    // 甩尾：手煞車 + 方向觸發，之後只要維持方向就會繼續滑；反打或回正一下就收
    // 原地甩尾：低速時手煞＋油門＋方向同時按著就連續繞圈，不必先衝到甩尾門檻；放開任一個（容許短暫鬆手）才結束
    { const on = inp.hand && inp.throttle > 0.25 && Math.abs(S) > 0.2 && f > -2; if (on && v0 < (this.donut ? 12 : this.dir || this.slid > 0 ? 3 : 8.5)) { this.donut = 0.18; this.dside = Math.sign(S); } else this.donut = Math.max(0, (this.donut || 0) - dt); if (v0 > 12) this.donut = 0; }
    if (this.donut > 0) { this.dir = 0; this.flip = 0; }
    const beta = v0 > 3 && f > 0 ? Math.atan2(-l, f) : 0; if (!this.donut && inp.hand && f > 9 && !this.dir && Math.abs(this.st) > 0.25) { this.dir = Math.sign(this.st); this.off = 0; }
    // 甩尾角沒有固定目標：方向、油門、手煞車把車尾推出去，輪胎把它拉回來，角度越大拉力越強（所以不會打轉）
    this.flip = this.dir && inp.hand && S * this.dir < -0.3 ? 0.7 : Math.max(0, (this.flip || 0) - dt); if (this.dir && this.flip > 0 && S * this.dir < -0.3 && beta * this.dir < 0.08) { this.dir = -this.dir; this.flip = 0; } // 拉著手煞反打：直接接到另一邊
    this.slid = this.dir ? 0.8 : Math.max(0, (this.slid || 0) - dt); if (this.dir) { const bd = beta * this.dir, into = S * this.dir; this.off = inp.hand || into > 0.1 ? 0 : this.off + dt; if (f < 5 || (!inp.hand && bd < 0.15 && (this.off > (into < -0.1 && into > -0.65 ? 0.55 : 0.1) || inp.throttle < 0))) { if (into < -0.1) { this.sv = Player.T.save; this.sd = this.dir; this.st = 0; } this.dir = 0; this.tg = 0; } }
    this.dr += ((this.dir || this.donut ? 1 : 0) - this.dr) * Math.min(1, dt * (this.dir || this.donut ? 5 : 4)); if (this.dr < 0.01) this.dr = 0; const D = this.dir;
    let side = 0, yr = Math.sign(this.st) * Math.pow(Math.abs(this.st), T.exp) * cap * Math.sign(f || 1); if (!D && yr * jn.D > 0) yr *= 1 - jn.soft * (1 - clamp(jn.rem / 0.5, 0.04, 1)); if (D) {
      const into = this.st * D, bd = beta * D, gas = inp.throttle > 0 ? inp.throttle : 0, ez = jn.D === D ? jn.soft * (1 - clamp(jn.rem / 0.75, 0, 1)) : 0, /* 行進方向快對準橫街：車尾收回來 */ over = jn.D === D ? jn.soft * clamp((0.15 - wrap(jn.ye - this.yaw) * D) / 0.45, 0, 1) : 0, /* 車頭已經超過橫街方向：不再往裡甩 */ slow = 1 - 0.32 * jk * clamp((19 - v0) / 8, 0, 1), a = into > 0 ? T.a0 + (T.a1 - T.a0) * into : T.a0 * (1 + 2.2 * into), /* 方向打多少，就甩多開；反打就收 */
        want = (a + (inp.hand ? T.aH : 0)) * (inp.throttle < 0 && !inp.hand ? 0.35 : 0.72 + 0.28 * gas) * slow * (1 - 0.35 * ez) * (1 - 0.5 * over), g0 = this.tg || 0; /* 搖桿多半推到底，所以層次靠時間：先很快到小角度，再慢慢長大（拉著手煞長得快）；放開慢慢收，反推收得快 */ this.tg = want > g0 ? (g0 < T.base ? Math.min(want, g0 + (T.base + 0.06 - g0) * (1 - Math.exp(-dt * 13))) : Math.min(want, g0 + dt * T.grow * (inp.hand ? 1.9 : 1))) : Math.max(want, g0 - dt * (into < -0.1 ? T.cut : T.fall));
      side = D * T.slide * (into > 0 ? 0.45 + 0.67 * into : 0.45 + 0.3 * into) * (0.75 + 0.25 * mu.grip) * (1 - 0.08 * wet) * (inp.hand ? 0.6 + 0.5 * jk : 1) * (1 + 0.45 * jk * (1 - ez)) * (1 - 0.8 * ez * clamp((0.12 - jn.rem) / 0.12, 0, 1)) * Math.tanh(bd / 0.2) * clamp(v0 / 11, 0, 1); acc += T.push * (inp.throttle < 0 || inp.hand ? 0 : 0.5 + 0.5 * gas) * Math.min(1, Math.abs(bd) / 0.5) * clamp((52 - v0) / 30, 0, 1); /* 補回一部分橫滑掉的速度 */ // 滑動中輪胎往彎內拉的力：車身越橫，掉速越多
      yr = (side * Math.cos(beta) + acc * Math.sin(beta)) / Math.max(v0, 5) + D * clamp((this.tg - bd) * T.hold, -2.6, 1.9); } // 車頭轉速 = 路線彎曲 + 車尾甩出，帶慣性
    if (this.donut) { const s = this.dside, k = Math.max(0.45, Math.abs(S)), q = Math.min(1, dt * 3.2), g = clamp(inp.throttle, 0.4, 1), v = 4.6 + 2.6 * g; yr = s * (1.5 + 1.2 * k + 0.6 * g); side = 0; acc = 0; f += (v * Math.cos(0.95) - f) * q; l += (-s * v * Math.sin(0.95) - l) * q; } // 車頭朝圈內、車尾繞外圈，速度固定才不會斷斷續續
    // 直線輔助：手離開方向時，車頭慢慢對齊道路（道路都是正交的）
    if (this.assist !== false && !D && !this.donut && this.dr < 0.2 && Math.abs(S) < 0.05 && Math.abs(this.st) < 0.3 && f > 5) { const q = Math.PI / 2; let e = wrap(Math.round(this.yaw / q) * q - this.yaw), m = this.jn ? 0.45 : 0.3; if (this.on && !(BY[this.on.id].flat && Math.abs(e) < 0.12 && this.grid())) { const p = probe(this.on, this.x, this.z), d = Math.sign(sy * p.tx + cy * p.tz) || 1, a = at(p.id, p.s + d * f * 0.22); e = wrap(Math.atan2(a.tx * d, a.tz * d) - this.yaw); m = 0.55; } /* 高架與隧道：對齊彎道切線 */ if (Math.abs(e) < m) yr += clamp(e * T.al, -T.alc, T.alc); }
    this.yr += (yr - this.yr) * (D || this.donut ? 1 - Math.exp(-dt * T.spin) : Math.min(1, dt * T.yaw * (1 - 0.7 * this.dr))); l += side * dt; this.yaw = wrap(this.yaw + this.yr * dt); f += acc * dt;
    // 抓地：平常側滑很快收斂，收掉的側向速度大多轉回前進（過彎不掉速）；甩尾時由輪胎側向力與引擎推力決定路線
    let wx = sy * f + cy * l, wz = cy * f - sy * l;
    { const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); let F = wx * s2 + wz * c2, L = wx * c2 - wz * s2; const v = Math.hypot(F, L), g = D || this.donut ? 0 : (11 - 2.5 * clamp(sp / 60, 0, 1)) * (1 - 0.14 * wet) * (0.6 + 0.4 * mu.grip) * (1 - 0.72 * this.dr); L *= Math.exp(-g * dt); if (F > 2) F += (Math.sqrt(Math.max(0, v * v - L * L)) - F) * 0.9; wx = s2 * F + c2 * L; wz = c2 * F - s2 * L; this.slip = Math.abs(L); }
    this.vx = wx; this.vz = wz; this.steer = this.st * 0.5 / (1 + sp * 0.03) - (D ? beta * 0.55 : this.donut ? this.st * 0.35 : 0); }
    const s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw); // 只給畫面用的前輪角度，甩尾時自動反打
    const x0 = this.x, z0 = this.z; let touch = false; this.x += this.vx * dt; this.z += this.vz * dt; this.hit = Math.max(0, this.hit - dt * 2.4);
    const bump = (h, o) => { touch = true; this.x += h.nx * h.d; this.z += h.nz * h.d; const vn = this.vx * h.nx + this.vz * h.nz; if (vn >= 0) return; this.thud = Math.max(this.thud || 0, -vn); /* 給摔車判斷 */
      this.vx -= h.nx * vn * 1.15; this.vz -= h.nz * vn * 1.15; const v = Math.hypot(this.vx, this.vz), k = 1 - Math.min(0.3, -vn * 0.012); this.vx *= k; this.vz *= k; // 只依撞擊力道扣速，貼著牆滑不會被黏住
      if (vn < -2) { this.hit = Math.min(1, -vn / 16); this.onHit?.(this.hit); this.onBump?.(this.hit, null); this.onDent?.(this.hit, null, -(h.nx * c2 - h.nz * s2) * R, o - (h.nx * s2 + h.nz * c2) * R); if (vn < -6) this.dir = 0; }
      if (v > 4 && f > 0) { const e = wrap(Math.atan2(this.vx, this.vz) - this.yaw); if (Math.abs(e) < 1.1) this.yaw += clamp(e, -0.6, 0.6) * Math.min(0.5, 0.1 - vn * 0.02); } // 車頭順著牆轉
    };
    const R = RAD(this); const way = ride(this); for (const o of SPAN[this.kind] || SPAN[0]) { if (this.on && !way?.w.flat) { const h = rails(this.on, this.x + s2 * o, this.z + c2 * o, R); if (h) bump(h, o); continue; }
      const h = this.S.push(this.x + s2 * o, this.z + c2 * o, R); if (h) bump(h, o);
      // 地圖外圈與岸邊也走同一套碰撞反應；只夾住位置的話速度會留著
      const px = this.x + s2 * o, pz = this.z + c2 * o, L = RIM - R, N0 = WATER_Z + 2.2; if (Math.abs(px) > L) bump({ nx: -Math.sign(px), nz: 0, d: Math.abs(px) - L }, o); if (pz > L) bump({ nx: 0, nz: -1, d: pz - L }, o); else if (pz < N0) bump({ nx: 0, nz: 1, d: N0 - pz }, o); }
    // 保險：碰著東西又幾乎沒有真的前進（卡在夾縫），速度就歸零
    { const v = Math.hypot(this.vx, this.vz); this.jam = touch && v > 1 && Math.hypot(this.x - x0, this.z - z0) < v * dt * 0.5 ? (this.jam || 0) + dt : Math.max(0, (this.jam || 0) - dt * 0.5); if (this.jam > 0.15) { this.vx *= 0.6; this.vz *= 0.6; } }
    this.speed = this.vx * s2 + this.vz * c2; const g = way ? way.h : groundY(this.x, this.z), rise = way ? way.k * (this.vx * way.tx + this.vz * way.tz) : 0; this.grade = way ? { k: way.k, tx: way.tx, tz: way.tz } : null; this.y += rise * dt; /* 坡度直接跟上，彈簧只管起伏 */ this.vy += ((g - this.y) * 260 - this.vy * 22) * dt; this.y += this.vy * dt;
    const pt = clamp(-acc * 0.0021, -0.045, 0.045) - (way ? Math.atan(way.k * (s2 * way.tx + c2 * way.tz)) : 0), rt = bike ? lean(f, this.yr, this.knee) : clamp(this.yr * f * 0.0026, -0.075, 0.075); { const w = bike && inp.throttle > 0.9 && f > 3 && !this.dir && Math.abs(this.yr) < 0.5 ? 0.3 * this.boosting * clamp((46 - f) / 22, 0, 1) + (f < 13 ? 0.07 : 0) : 0; this.wheelie += (w - this.wheelie) * Math.min(1, dt * (w > this.wheelie ? 3.2 : 5)); } /* 機車：往彎內壓車；直線噴氮氣會翹孤輪 */ if (real) { const R = this.rig; this.pitch = R.th - (way ? Math.atan(way.k * (s2 * way.tx + c2 * way.tz)) : 0); this.roll = R.ph; this.pv = this.rv = 0; this.heave = -R.z; R.x = this.x; R.zz = this.z; this.spin += (R.w[0] + R.w[1]) / 2 * dt; }
    else { this.pv += ((pt - this.pitch) * 90 - this.pv * 11) * dt; this.pitch += this.pv * dt; this.rv += ((rt - this.roll) * 80 - this.rv * (bike ? 15 : 10)) * dt; this.roll += this.rv * dt; this.spin += this.speed / (bike ? 0.325 : 0.37) * dt; }
    if (!real) { const kmh = Math.abs(this.speed) * 3.6; const gears = [0, 45, 85, 130, 180, 240, 340]; this.gear = 1; while (this.gear < 6 && kmh > gears[this.gear]) this.gear++; const a = gears[this.gear - 1], b = gears[this.gear]; this.rpm = clamp(0.28 + 0.68 * (kmh - a * 0.55) / (b - a * 0.55), 0.12, 1); }
  }
}

const EXTRA = { 2: 0.6, 6: 1.3, 14: 3, 23: -0.3, 24: 0.55, 25: 0.5, 26: 0.6, 27: 0.4, 28: 0.2, 29: -0.15, [MOTO]: -1.17 }, ext = (c) => EXTRA[c.kind] || 0, SPOTS = { 6: [-2.6, -1.3, 0, 1.3, 2.6], 14: [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2], [MOTO]: [-0.66, 0, 0.66], 23: [-0.95, 0, 0.95], 24: [-1.85, -0.6, 0.6, 1.85], 25: [-1.8, -0.6, 0.6, 1.8], 26: [-1.9, -0.63, 0.63, 1.9], 27: [-1.7, -0.57, 0.57, 1.7], 29: [-1.1, 0, 1.1] }, RAD = (c) => (c.kind === MOTO ? 0.42 : 0.98) /* 碰撞圓的半徑 */, SPAN = { [MOTO]: [0.66, 0, -0.66], 0: [1.35, 0, -1.35], 2: [1.9, 0, -1.9], 6: [2.5, 1.2, 0, -1.2, -2.5], 14: [4.2, 2.1, 0, -2.1, -4.2], 23: [0.95, 0, -0.95], 24: [1.8, 0, -1.8], 25: [1.75, 0, -1.75], 26: [1.85, 0, -1.85], 27: [1.65, 0, -1.65], 29: [1.1, 0, -1.1] }; // 長車：比轎車多出的半長、碰撞圓的位置
const LANES = (k) => (halfW(k) > 10 ? [3, 9] : [4]);
const RIDE = WAYS.filter((w) => !w.dead); // 一般車流會走的路線（螺旋停車場除外）
/** 走在馬路上的行人（people.js 每步更新），車流會煞車讓他們 */
export const WALK = [];
const LEN = (c) => 2.25 + ext(c), WID = (c) => (c.kind === MOTO ? 0.42 : c.kind === 6 || c.kind === 14 ? 1.12 : 0.95);
/** 兩車（有方向的長方形）重疊時回傳最淺的推開方向 [nx, nz, 深度]，由 b 指向 a；沒碰到回傳 null */
export function overlap(a, b) {
  const ax = a.x + a.ox, az = a.z + a.oz, dx = ax - b.x - b.ox, dz = az - b.z - b.oz, la = LEN(a), lb = LEN(b), wa = WID(a), wb = WID(b); if (dx * dx + dz * dz > (la + lb + 1) ** 2) return null;
  const sa = Math.sin(a.yaw + a.oy), ca = Math.cos(a.yaw + a.oy), sb = Math.sin(b.yaw + b.oy), cb = Math.cos(b.yaw + b.oy); let m = 1e9, nx = 0, nz = 0;
  for (const [x, z] of [[sa, ca], [ca, -sa], [sb, cb], [cb, -sb]]) { const q = dx * x + dz * z, d = la * Math.abs(sa * x + ca * z) + wa * Math.abs(ca * x - sa * z) + lb * Math.abs(sb * x + cb * z) + wb * Math.abs(cb * x - sb * z) - Math.abs(q); if (d <= 0) return null; if (d < m) { m = d; const k = q < 0 ? -1 : 1; nx = x * k; nz = z * k; } }
  return [nx, nz, m];
}
export class Agent {
  constructor(R, kind) { this.R = R; this.kind = kind; this.ox = this.oz = this.oy = 0; this.vox = this.voz = this.voy = 0; this.stuck = 0; this.brake = 0; this.place(); }
  place(px, pz, near = 0, far = 1e9) { const R = this.R; this.free = false; this.dmg = null; this.wreck = this.down = 0; this.w = null; this.on = null; this.y = undefined; this.pitch = 0; this.hp = this.hv = undefined; this.hy = 0; /* 換一輛新的 */ for (let t = 0; t < 40; t++) { this.axis = R.int(0, 1); this.k = R.int(-N, N); this.dir = R.chance(0.5) ? 1 : -1; this.i = this.dir > 0 ? R.int(-N, N - 1) : R.int(-N + 1, N); this.lane = R.pick(LANES(this.k)); this.s = R.range(26, 90); this.turn = null; this.laneX = undefined; this.v = this.vmax = R.range(9, 15); if (this.kind !== 0 && R.chance(0.2)) { const w = R.pick(RIDE), wd = R.chance(0.5) ? 1 : -1; this.w = w.id; this.ws = R.range(30, w.L - 30); this.wd = wd; if (w.flat && CROSS[w.id].some((c) => { const a = (c.s - this.ws) * wd; return a > -c.half - 4 && a < c.half + 34; })) continue; /* 不要生成在路口的等候隊伍裡 */ this.wl = R.range(-0.3, 0.3); } else { this.w = this.on = null; this.y = undefined; this.pitch = 0; /* 上一次試到高架路時留下的記號要清掉，不然車會以為自己在橋上 */ if (this.lane < 5 && cutAt(this.axis, this.k * P, this.i * P + this.dir * this.s, 8)) this.lane = 9; } this.update(); if (px === undefined) break; const d = Math.hypot(this.x - px, this.z - pz); if (d > near && d < far && !this.peers?.some((o) => o !== this && Math.abs(o.x - this.x) + Math.abs(o.z - this.z) < 13)) break; } this.stuck = this.held = this.swing = 0; this.halt = false; this.choose(); this.fresh = true; }
  at(axis, k, dir, i, lane, s) { const run = i * P + dir * s; return axis === 0 ? [k * P - dir * lane, run, dir > 0 ? 0 : Math.PI] : [run, k * P + dir * lane, dir > 0 ? Math.PI / 2 : -Math.PI / 2]; }
  choose() { const j = this.i + this.dir, d = this.dir, opt = []; if (Math.abs(j + d) <= N) opt.push(0, 0, 0); const r = this.axis === 0 ? -d : d, l = -r; if (Math.abs(this.k + r) <= N) opt.push(1); if (Math.abs(this.k + l) <= N) opt.push(-1); this.next = this.R.pick(opt); if (this.next === 1) this.lane = Math.max(...LANES(this.k)); if (this.next === -1) this.lane = Math.min(...LANES(this.k)); }
  // 立體道路上：沿中線靠右行駛，到頭就變回地面車
  onWay(dt) { const w = BY[this.w]; this.ws += this.v * this.wd * dt; if (w.dead) { this.wd = -1; if (this.ws > 5) return this.update(); return this.leave(w); } if (this.wd > 0 ? this.ws < w.L - 6 : this.ws > 6) return this.update(); const e = this.wd > 0, q = w.S[e ? w.n : 0], tx = q.tx * this.wd, tz = q.tz * this.wd; this.axis = Math.abs(tx) > 0.7 ? 1 : 0; this.dir = Math.sign(this.axis ? tx : tz); this.k = Math.round((this.axis ? q.z : q.x) / P); const run = this.axis ? this.x : this.z; this.i = this.dir > 0 ? Math.floor(run / P) : Math.ceil(run / P); this.s = (run - this.i * P) * this.dir; this.lane = this.laneX = LANE; this.w = this.on = null; this.y = undefined; this.pitch = 0; this.turn = null; this.choose(); { const l = LANES(this.k); this.lane = this.next === 1 ? Math.max(...l) : Math.min(...l); } this.laneX = LANE; this.update(); }
  update() { if (this.w) { const q = at(this.w, this.ws, -(LANE + this.wl) * this.wd); this.x = q.x; this.z = q.z; this.y = q.y; this.yaw = Math.atan2(q.tx * this.wd, q.tz * this.wd); this.pitch = -Math.atan(q.k * this.wd); this.on = { id: this.w, i: q.i }; return; } this.on = null; if (this.turn) { const t = this.turn, u = t.u, a = 1 - u; this.x = a * a * t.p[0] + 2 * a * u * t.c[0] + u * u * t.q[0]; this.z = a * a * t.p[1] + 2 * a * u * t.c[1] + u * u * t.q[1]; const dx = 2 * a * (t.c[0] - t.p[0]) + 2 * u * (t.q[0] - t.c[0]), dz = 2 * a * (t.c[1] - t.p[1]) + 2 * u * (t.q[1] - t.c[1]); this.yaw = Math.atan2(dx, dz); } else { if (this.laneX === undefined) this.laneX = this.lane; [this.x, this.z, this.yaw] = this.at(this.axis, this.k, this.dir, this.i, this.laneX, this.s); } }
  /** 從停車場出來：右轉併入門前的街道 */
  leave(w) { const q = w.S[0], ax = Math.abs(q.tx) > 0.7 ? 1 : 0, d = -Math.sign(ax ? q.tx : q.tz), nd = ax ? d : -d, na = 1 - ax, k = Math.round((ax ? q.x : q.z) / P), lane = Math.max(...LANES(k)), run = (ax ? this.z : this.x) + nd * 13, i = nd > 0 ? Math.floor(run / P) : Math.ceil(run / P), s = (run - i * P) * nd, e = this.at(na, k, nd, i, lane, s), c = na ? [this.x, e[1]] : [e[0], this.z], p = [this.x, this.z]; this.land(); this.axis = na; this.turn = { p, c, q: e, u: 0, len: (Math.hypot(c[0] - p[0], c[1] - p[1]) + Math.hypot(e[0] - c[0], e[1] - c[1])) * 0.82, axis: na, k, dir: nd, i, lane, s }; this.update(); }
  land() { this.w = this.on = null; this.y = undefined; this.pitch = 0; }
  /** 彎街遇到棋盤街道：橫向有車就停在路口前，最多等六秒 */
  yield(w, want, all, dt) { for (const c of CROSS[w.id]) { const a = (c.s - this.ws) * this.wd - c.half - 5; if (a < -3 || a > 24) continue; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), busy = all.some((o) => o !== this && o.w !== this.w && Math.abs(o.y || 0) < 2 && Math.hypot(o.x - c.x, o.z - c.z) < 30 && Math.abs(Math.sin(o.yaw) * fz - Math.cos(o.yaw) * fx) > 0.3 && (o.x - c.x) * Math.sin(o.yaw) + (o.z - c.z) * Math.cos(o.yaw) < 7 && o.v > 1); if (busy && (this.wait = (this.wait || 0) + (this.v < 1 ? dt : 0)) < 6) return Math.min(want, Math.max(0, a * 0.8)); if (this.v > 4) this.wait = 0; return Math.min(want, 9); } return want; }
  /** t 秒後大概在哪裡（轉彎中沿著彎走） */
  ahead(t, v = this.v || 0) { const T = this.turn; if (!T) return [this.x + this.ox + Math.sin(this.yaw) * v * t, this.z + this.oz + Math.cos(this.yaw) * v * t]; const u = T.u + v * t / T.len, w = Math.min(u, 1), a = 1 - w, o = Math.max(0, u - 1) * T.len, ex = T.q[0] - T.c[0], ez = T.q[1] - T.c[1], l = Math.hypot(ex, ez) || 1; return [a * a * T.p[0] + 2 * a * w * T.c[0] + w * w * T.q[0] + ex / l * o, a * a * T.p[1] + 2 * a * w * T.c[1] + w * w * T.q[1] + ez / l * o]; }
  /** 不同方向的車再過一兩秒會撞在一起，而且該我讓：轉彎讓直行，同類的看編號 */
  giveWay(o) {
    const dx = o.x - this.x, dz = o.z - this.z; if (!o.ahead || o.wreck || !(o.v > 0.8) || Math.abs(dx) + Math.abs(dz) > 46 || Math.abs((o.y || 0) - (this.y || 0)) > 2.5) return false; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw); if (fx * Math.sin(o.yaw) + fz * Math.cos(o.yaw) > 0.8 || dx * fx + dz * fz < -1) return false;
    const mt = !!this.turn, ot = !!o.turn; if (mt !== ot ? !mt : (this.id || 0) < (o.id || 0)) return false; const v = Math.max(this.v, 3.5), r = 2.9 + (ext(this) + ext(o)) * 0.7; for (const t of [0.5, 1, 1.5, 2]) { const a = this.ahead(t, v), b = o.ahead(t); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < r) return true; } return false;
  }
  /** 旁邊車道空不空：前後十公尺內沒有車 */
  clear(lane, all, pl) { const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), m = lane - this.laneX, rx = -fz, rz = fx, me = ext(this); for (const o of pl ? [...all, pl] : all) { if (o === this || Math.abs((o.y || 0) - (this.y || 0)) > 2.5) continue; const dx = o.x + (o.ox || 0) - this.x, dz = o.z + (o.oz || 0) - this.z, a = dx * fx + dz * fz, b = dx * rx + dz * rz; if (Math.abs(a) < 8 + me + ext(o) && b * Math.sign(m) > 0.9 && Math.abs(b) < Math.abs(m) + 1.6) return false; } return true; }
  green(t) { const ph = (t + (this.axis === 0 ? 0 : 10)) % 20; return ph < 8.6; }
  step(dt, time, all, pl, noStop) {
    if (this.wreck || this.down /* 騎士摔下來了，等他回來扶 */) { const k = Math.exp(-dt * 2.8); this.ox += this.vox * dt; this.oz += this.voz * dt; this.oy += this.voy * dt; this.vox *= k; this.voz *= k; this.voy *= k; this.v = 0; this.brake = -0.2; return; } // 殘骸留在原地
    const j = this.i + this.dir, hc = halfW(clamp(j, -N, N)), stop = P - hc - 6.6 - 2.4 - ext(this); let want = this.vmax; if (this.next !== 0 && this.s > P - hc - 26) want = 7;
    if (!this.turn && !noStop && !this.green(time) && this.s < stop + 1.5 && this.s > stop - 34) want = Math.min(want, Math.max(0, (stop - this.s) * 0.75)); if (this.turn) want = noStop ? 9 : 7;
    if (this.w) { const w = BY[this.w]; want = this.vmax * (w.flat || w.dead ? 1 : 1.55); if (w.flat) want = this.yield(w, want, all, dt); } if (this.halt) want = 0; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), my = this.y || 0; let blocked = false; const me = ext(this), chk = (ox, oz, r, oy, e = 0) => { e += me; if (Math.abs((oy || 0) - my) > 2.5) return; const dx = ox - this.x, dz = oz - this.z, a = dx * fx + dz * fz; if (a > 0.5 && a < 8 + e + this.v * 1.1) { const b = Math.abs(dx * fz - dz * fx); if (b < r) { want = Math.min(want, Math.max(0, (a - 7 - e) * 0.9)); blocked = true; } } };
    const late = this.stuck > 5, reach = Math.max(47, 26 + me * 1.42 + this.v * 1.56); for (const o of all) if (o !== this) { if (!late && Math.abs(o.x - this.x) + Math.abs(o.z - this.z) > reach + Math.abs(o.ox) + Math.abs(o.oz)) continue; /* 遠到不可能相關的車先跳過，結果不變 */ /* 卡太久時不再等橫向的車，慢慢擠過去；同方向的隊伍永遠要排 */ if (late && !o.wreck && !o.parked && fx * Math.sin(o.yaw) + fz * Math.cos(o.yaw) < 0.6) { want = Math.min(want, 2.2); continue; } chk(o.x + o.ox, o.z + o.oz, 1.9, o.y, ext(o)); if (!late && !blocked && this.giveWay(o)) { want = 0; blocked = true; } } if (pl) chk(pl.x, pl.z, 2.2, pl.y + (pl.foot?.h || 0)); for (const w of WALK) chk(w.x, w.z, 1.5, w.y); this.stuck = this.v < 0.4 && blocked ? this.stuck + dt : Math.max(0, this.stuck - dt * (late ? 0.8 : 2));
    this.held = this.v < 0.6 && blocked && (this.green(time) || this.s < stop - 12) ? (this.held || 0) + dt : 0; if (this.held > 2.5 && !this.turn && !this.w) { this.held = 1; const ls = LANES(this.k), ok = (q) => Math.abs(q - this.laneX) > 1.5 && Math.abs(q - this.laneX) < 6.5 && this.clear(q, all, pl); let l = ls.filter(ok); if (!l.length) l = [0.4].filter(ok); /* 只有一條車道：借一點中線 */ if (l.length) { this.lane = this.R.pick(l); this.swing = 3; if (this.next && this.s < P - hc - 12) this.next = 0; } } // 前面被擋住（停著的車、殘骸）：換車道繞過去
    if (this.swing > 0 && !this.halt) { this.swing -= dt; want = Math.max(want, 2.4 * Math.min(1, Math.abs(this.lane - this.laneX))); }
    const dv = want - this.v; this.brake += ((dv < -0.6 || this.v < 0.3 ? 1 : 0) - this.brake) * Math.min(1, dt * 8); this.v = Math.max(0, this.v + clamp(dv * 2.4, -17, 5.5) * dt);
    if (this.w) this.onWay(dt); else if (this.turn) { this.turn.u += this.v * dt / this.turn.len; if (this.turn.u >= 1) { const t = this.turn; this.axis = t.axis; this.k = t.k; this.dir = t.dir; this.i = t.i; this.lane = this.laneX = t.lane; this.s = t.s; this.turn = null; this.choose(); } }
    else { this.laneX ??= this.lane; let lr = 2; { const run = this.i * P + this.dir * this.s, q = halfW(this.k) > 10 && cutAt(this.axis, this.k * P, run + this.dir * 8, 46); if (q) { // 前方是匝道：內側車道順向就開上去，否則靠外側繞過
        const w = BY[q.id], e = Math.abs((q.ax ? w.S[0].x : w.S[0].z) - (q.a + q.b) / 2) < Math.abs((q.ax ? w.S[w.n].x : w.S[w.n].z) - (q.a + q.b) / 2) ? 0 : 1, m = w.S[e ? w.n : 0], d = e ? -1 : 1, into = Math.sign(q.ax ? m.tx : m.tz) * d === this.dir, st = (run - (q.ax ? m.x : m.z)) * this.dir; if (into && this.laneX < 3.6 && st < 4) { if (st > 0) { this.w = w.id; this.wd = d; this.ws = e ? w.L - st : st; this.wl = 0; this.next = 0; this.update(); return; } } else if (st < 60 || !into) { this.lane = 9; lr = 4.5; } } }
      if (this.laneX < 4.6 && this.next === 0) for (const f of FORKS) { if (f.ax !== this.axis || f.k !== this.k || f.dir !== this.dir) continue; const st = (this.i * P + this.dir * this.s - f.run) * this.dir; if (st < 0 || st > this.v * dt + 0.01 || !this.R.chance(0.7)) continue; const w = BY[f.id]; this.w = w.id; this.wd = f.wd; this.ws = f.e ? w.L - st : st; this.wl = this.laneX - LANE; this.update(); return; } // 轉進彎街
      if (this.lane < 2 && !(this.swing > 0) && this.clear(Math.min(...LANES(this.k)), all, pl)) this.lane = Math.min(...LANES(this.k)); /* 超過去就回自己的車道 */ if (Math.abs(this.lane - this.laneX) > 0.05 && lr === 2 && !this.clear(this.lane, all, pl)) lr = 0; this.laneX += clamp(this.lane - this.laneX, -dt * lr, dt * lr); this.s += this.v * dt; const end = P - hc - 2;
      if (this.next === 0) { if (this.s >= P) { this.s -= P; this.i += this.dir; this.choose(); if (this.R.chance(0.3)) this.lane = this.next === 0 ? this.R.pick(LANES(this.k)) : this.lane; } }
      else if (this.s >= end) { const d = this.dir, r = this.axis === 0 ? -d : d, nd = this.next === 1 ? r : -r, na = 1 - this.axis, ls = LANES(j), lane = this.next === 1 ? Math.max(...ls) : Math.min(...ls), s2 = halfW(this.k) + 2; const p = this.at(this.axis, this.k, d, this.i, this.laneX, this.s), q = this.at(na, j, nd, this.k, lane, s2); const c = this.axis === 0 ? [p[0], q[1]] : [q[0], p[1]]; const L = Math.hypot(c[0] - p[0], c[1] - p[1]) + Math.hypot(q[0] - c[0], q[1] - c[1]); this.turn = { p, c, q, u: 0, len: L * 0.82, axis: na, k: j, dir: nd, i: this.k, lane, s: s2 }; } }
    this.update();
    // 被撞後的位移會彈回車道
    this.ox += this.vox * dt; this.oz += this.voz * dt; this.oy += this.voy * dt; const k = Math.exp(-dt * 2.6); this.vox = (this.vox - this.ox * 2.2 * dt) * k; this.voz = (this.voz - this.oz * 2.2 * dt) * k; this.voy = (this.voy - this.oy * 3 * dt) * k; const e = Math.exp(-dt * 0.7); this.ox *= e; this.oz *= e; this.oy *= e;
  }
}
const srgb = (h) => [16, 8, 0].map((s) => Math.pow(((h >> s) & 255) / 255, 2.2));
const PAINTS = [0x15171c, 0x8f979f, 0xb02020, 0x1c4e63, 0xd8d8d2, 0x3a2a55, 0xc06a10, 0x24282c, 0x0f5a4a].map(srgb);
const CABS = [0xe0a010, 0xd8d8d2].map(srgb), BUSES = [0x7a1420, 0x12405c, 0xb8b8b0].map(srgb);
const NE = [0xff2a6d, 0x05d9e8, 0xfcd80a, 0xff6a00, 0xa13df0].map(srgb);

export class Traffic {
  constructor(n, solids, seed = 7) { const R = rng(seed); this.R = R; this.max = n; this.rest = []; this.tt = 0; this.cars = []; let big = false; for (let i = 0; i < n; i++) { const a = new Agent(R, R.chance(0.24) ? 2 : R.chance(0.13) ? 6 : 1); a.col = a.kind === 6 ? R.pick(NE) : a.kind === 2 ? R.pick([...NE, ...PAINTS]) : R.pick(PAINTS); a.vmax *= a.kind === 1 ? 1 : 0.85; if (a.kind === 1 && i % 4 === 1) a.kind = [8, 23, 26, 25, 10, 28, 9, 24, 27, 7][(i >> 2) % 10]; else if (a.kind === 1 && i % 6 === 2) { a.kind = MOTO; a.vmax *= 1.12; a.col = NE[(i / 6 | 0) % NE.length]; a.mass = 0.4; } else if (a.kind === 1 && i % 12 === 3) a.kind = 29; else if (a.kind === 1 && i % 3 === 0) { a.kind = 13; a.col = CABS[i % 2]; } else if (a.kind === 6 && (big = !big)) { a.kind = 14; a.col = BUSES[i % 3]; a.mass = 3; } if (a.kind === 6) a.mass = 2; this.cars.push(a); }
    this.cars.forEach((c, i) => { c.id = i; c.peers = this.cars; }); for (const c of this.cars) if (this.cars.some((o) => o.id < c.id && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 13)) c.place(0, 0);
    this.parked = []; for (let t = 0; t < 2800 && this.parked.length < 230; t++) { const ax = R.int(0, 1), k = R.int(-N, N), j = R.int(-N, N - 1), side = R.chance(0.5) ? 1 : -1, w = halfW(k); if (w < 10) continue; const s = j * P + R.range(26, 94), a = side * (w - 1.35), x = ax ? s : k * P + a, z = ax ? k * P + a : s; if (this.parked.some((c) => Math.hypot(c.x - x, c.z - z) < 7) || around(x, z).some((q) => Math.abs(q.h) < 1 && Math.abs(q.lat) < q.hw + 3.5 && (!q.end || q.w.coil))) continue; this.parked.push({ x, z, yaw: ax ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? Math.PI : 0), kind: R.chance(0.2) ? 2 : this.parked.length % 5 === 2 ? [8, 23, 9, 26, 25, 10, 28, 24, 29, 27][(this.parked.length / 5 | 0) % 10] : 1, col: R.pick(PAINTS), brake: -0.2, parked: true, ox: 0, oz: 0, oy: 0, vox: 0, voz: 0 }); }
    for (const w of WAYS) if (w.hall) for (let s = w.hall[0] + 12; s < Math.min(w.hall[1], w.L + 9) - 12; s += 5.8) for (const e of [-1, 1]) { if (R.chance(0.42)) continue; const q = at(w.id, s, e * 11.9), T = Math.atan2(q.tx, q.tz) + (e > 0 ? Math.PI / 2 : -Math.PI / 2); this.parked.push({ x: q.x, z: q.z, y: q.y, yaw: T, kind: R.pick([1, 2, 8, 9, 10, 7, 23, 24, 25, 26, 28, 29]), col: R.pick([...PAINTS, ...NE]), brake: -0.2, parked: true, ox: 0, oz: 0, oy: 0, vox: 0, voz: 0 }); } // 地下大廳的停車格
    for (const w of WAYS) if (w.coil) for (let s = w.coil.s1 + 10; s < w.coil.s2 - 8; s += 4.2) { if (R.chance(0.6)) continue; const o = Math.sign((at(w.id, s).x - w.coil.c[0]) * at(w.id, s).tz - (at(w.id, s).z - w.coil.c[1]) * at(w.id, s).tx), q = at(w.id, s, o * 6.7); this.parked.push({ x: q.x, z: q.z, y: q.y, yaw: Math.atan2(q.tx, q.tz) + o * Math.PI / 2 * R.pick([1, -1]), kind: R.pick([1, 8, 9, 10, 23, 25, 28, 29]), col: R.pick([...PAINTS, ...NE]), brake: -0.2, parked: true, ox: 0, oz: 0, oy: 0, vox: 0, voz: 0 }); } // 螺旋坡道外圈的停車格
    this.parked.forEach((c, i) => { if (c.kind === 1 && i % 6 === 3) { c.kind = MOTO; c.col = NE[(i / 6 | 0) % NE.length]; c.mass = 0.4; c.roll = STAND; } }); // 路邊與停車場的機車，靠側柱往左斜
    this.avs = []; for (let i = 0; i < 40; i++) this.avs.push({ axis: R.int(0, 1), k: R.int(-N, N), dir: R.chance(0.5) ? 1 : -1, h: R.pick([30, 44, 60, 78]) + R.range(-3, 3), off: R.range(-5, 5), s: R.range(-HALF, HALF), v: R.range(16, 30), kind: 3, col: R.pick(PAINTS), ph: R() * 6 }); this.trainS = -200; }
  /** 路上車輛開關：收起來的車先存著，打開時放回原位；太靠近玩家的車流重新找位置 */
  setTraffic(on, pl) { if (on === !this.off) return; this.off = !on; if (!on) { this.stash = [this.cars, this.parked]; this.cars = []; this.parked = []; return; } const near = (c) => Math.hypot(c.x - pl.x, c.z - pl.z); [this.cars, this.parked] = this.stash; this.stash = null; for (const c of this.cars) if (near(c) < 60) c.place(pl.x, pl.z, 130, 260); this.parked = this.parked.filter((c) => near(c) > 6); }
  /** 依時段增減車輛：只在鏡頭看不到的地方收走或放出來；now 為真（剛載入、畫面全黑）時一次到位 */
  tide(pl, now) {
    if (this.off) return; const want = Math.round(this.max * hours.cars), L = this.cars, dist = (c) => Math.hypot(c.x - pl.x, c.z - pl.z);
    while (L.length > want) { const i = L.findIndex((c) => !c.halt && !c.wreck && (now || (dist(c) > 110 && !hours.sees(c.x, c.z)))); if (i < 0) break; this.rest.push(L[i]); const e = L.pop(); if (i < L.length) { L[i] = e; e.fresh = true; } if (!now) break; }
    while (L.length < want && this.rest.length) { const c = this.rest.pop(); c.place(pl.x, pl.z, now ? 45 : 130, 260); if (!now && hours.sees(c.x, c.z)) { this.rest.unshift(c); break; } L.push(c); if (!now) break; }
  }
  /** 車與車的實體碰撞：前後方向退回自己的車道位置，左右方向推開後會慢慢回正 */
  separate(all, dt) {
    const L = all.filter((c) => c.ox !== undefined); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 17 || Math.abs((a.y || 0) - (b.y || 0)) > 2) continue; if (a.wreck && b.wreck) continue; const h = overlap(a, b); if (!h) continue;
      const still = (c) => c.parked || c.wreck || c.down || c.loose, ka = still(a) ? 0.15 : 1 / (a.mass || 1), kb = still(b) ? 0.15 : 1 / (b.mass || 1), [nx, nz, d] = h, D = Math.min(d, dt * 9);
      for (const [c, k, m] of [[a, ka / (ka + kb), 1], [b, kb / (ka + kb), -1]]) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), px = nx * D * k * m, pz = nz * D * k * m, f = px * fx + pz * fz, into = (nx * fx + nz * fz) * m; if (c.parked) { c.x += px; c.z += pz; c.mv = true; continue; }
        if (c.lane === undefined || c.path !== undefined || c.wreck) { c.ox += px; c.oz += pz; } else { let g = f; if (c.w) c.ws += f * c.wd; else if (c.turn) c.turn.u = Math.max(0, c.turn.u + f / c.turn.len); else if (c.s + f > 0) c.s += f; else g = 0; c.ox += px - fx * g; c.oz += pz - fz * g; const l = Math.hypot(c.ox, c.oz); if (l > 2.4) { c.ox *= 2.4 / l; c.oz *= 2.4 / l; } c.update(); }
        if (into < -0.3 && c.v > 0) c.v *= Math.exp(-dt * 14 * -into); } } }
  step(dt, time, pl) {
    const lo = [...(this.loose?.filter((c) => !c.side) || []), ...this.parked.filter((c) => c.mv && Math.abs(c.x - pl.x) + Math.abs(c.z - pl.z) < 300)], all = this.extra?.length || lo.length ? this.cars.concat(this.extra || [], lo) : this.cars; // extra：警車與競速對手（由 game.js 提供）
    for (const c of this.cars) { const d = Math.hypot(c.x - pl.x, c.z - pl.z); if (d > 270 || (c.wreck && d > 110 && time - c.wreck > 30)) c.place(pl.x, pl.z, 130, 260); const y0 = c.yaw; c.step(dt, time, all, pl); if (c.kind === MOTO && dt > 0) { const w = c.wreck || c.down ? FELL * (c.down || 1) : lean(c.v, clamp(wrap(c.yaw - y0) / dt, -2, 2)); c.roll = (c.roll || 0) + (w - (c.roll || 0)) * Math.min(1, dt * 6); } }
    if ((this.tt -= dt) < 0) { this.tide(pl, this.ebb === undefined); this.ebb = 1; this.tt = 0.3; }
    this.separate(all, dt);
    for (const a of this.avs) { a.s += a.v * dt; if (a.s > HALF + 40) { a.s = -HALF - 40; a.fresh = true; } const r = a.s * a.dir, bob = Math.sin(time * 0.8 + a.ph) * 0.5; a.x = a.axis ? r : a.k * P + a.off; a.z = a.axis ? a.k * P + a.off : r; a.y = a.h + bob; a.yaw = a.axis ? (a.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (a.dir > 0 ? 0 : Math.PI); a.roll = Math.sin(time * 0.6 + a.ph) * 0.05; }
    this.trainS += RAIL_V * dt; if (this.trainS > HALF + 120) { this.trainS = -HALF - 120; this.trainFresh = true; }
  }
  collide(pl) { // 玩家與其他車：兩圓近似
    let imp = 0, who = null, at = null; const ps = Math.sin(pl.yaw), pc = Math.cos(pl.yaw); for (const list of [this.cars, this.parked, this.extra || [], this.loose || []]) for (const c of list) { const ms = c.mass || 1, cx = c.x + c.ox, cz = c.z + c.oz; if (Math.abs(cx - pl.x) + Math.abs(cz - pl.z) > 9 + (ext(c) + ext(pl)) * 1.5 || Math.abs((c.y || 0) - pl.y) > 2) continue; const s = Math.sin(c.yaw + c.oy), q = Math.cos(c.yaw + c.oy); for (const a of SPOTS[pl.kind] || [-1.3, 0, 1.3]) for (const b of SPOTS[c.kind] || [-1.3, 0, 1.3]) { const dx = pl.x + ps * a - cx - s * b, dz = pl.z + pc * a - cz - q * b, d = Math.hypot(dx, dz), r = RAD(pl) + RAD(c) - 0.01; if (d < r && d > 1e-3) { const nx = dx / d, nz = dz / d, o = r - d; pl.x += nx * o * 0.6; pl.z += nz * o * 0.6; if (c.parked) { c.mv = true; c.x -= nx * o * 0.4; c.z -= nz * o * 0.4; } else { c.ox -= nx * o * 0.4; c.oz -= nz * o * 0.4; } const cvx = c.parked ? 0 : s * c.v + c.vox, cvz = c.parked ? 0 : q * c.v + c.voz, vn = (pl.vx - cvx) * nx + (pl.vz - cvz) * nz; if (vn < 0) { pl.vx -= nx * vn * 0.7; pl.vz -= nz * vn * 0.7; if (!c.parked) { c.vox += nx * vn * 0.6 / ms; c.voz += nz * vn * 0.6 / ms; c.voy = (c.voy || 0) + vn * 0.06 * (b || 0.4) * (nx * q - nz * s); c.v *= 0.6; } if (-vn / 18 > imp) { imp = -vn / 18; who = c; at = [-(nx * pc - nz * ps), a - (nx * ps + nz * pc), nx * q - nz * s, b + nx * s + nz * q]; } } } } }
    this.tap = who && [who, imp * 18]; if (imp > 0) pl.thud = Math.max(pl.thud || 0, imp * 18); if (imp > 0.08) { pl.hit = Math.min(1, imp); pl.onHit?.(pl.hit); pl.onBump?.(pl.hit, who); pl.onDent?.(pl.hit, who, ...at); } }
  /** 連線朋友的車：和 collide 一樣用圓近似，但只推自己這台（對方那邊推他自己）。回傳撞擊力 0～1 */
  peer(pl, o) {
    if (Math.abs(o.x - pl.x) + Math.abs(o.z - pl.z) > 9 + (ext(o) + ext(pl)) * 1.5 || Math.abs((o.y || 0) - pl.y) > 2) return 0;
    const ps = Math.sin(pl.yaw), pc = Math.cos(pl.yaw), s = Math.sin(o.yaw), q = Math.cos(o.yaw), mass = (k) => (k === MOTO ? 0.4 : 1), share = mass(o.kind) / (mass(o.kind) + mass(pl.kind)); let imp = 0;
    for (const a of SPOTS[pl.kind] || [-1.3, 0, 1.3]) for (const b of SPOTS[o.kind] || [-1.3, 0, 1.3]) {
      const dx = pl.x + ps * a - o.x - s * b, dz = pl.z + pc * a - o.z - q * b, d = Math.hypot(dx, dz), r = RAD(pl) + RAD(o) - 0.01; if (d >= r || d <= 1e-3) continue;
      const nx = dx / d, nz = dz / d; pl.x += nx * (r - d) * share; pl.z += nz * (r - d) * share; const vn = (pl.vx - o.vx) * nx + (pl.vz - o.vz) * nz; if (vn >= 0) continue;
      pl.vx -= nx * vn * 1.3 * share; pl.vz -= nz * vn * 1.3 * share; imp = Math.max(imp, -vn / 18);
    }
    if (imp > 0) pl.thud = Math.max(pl.thud || 0, imp * 18); if (imp > 0.08) { pl.hit = Math.min(1, imp); pl.onHit?.(pl.hit); }
    return imp;
  }
  train() { return [0, 1, 2].map((i) => ({ x: this.trainS - i * 19.8, y: RAIL_Y - 0.25, z: RAIL_Z, yaw: Math.PI / 2 })); }
}
