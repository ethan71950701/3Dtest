// 車損：依撞擊方位累積凹陷、零件先鬆脫再掉落、玻璃碎裂、冒煙起火、爆炸。
// 只改實例資料與產生殘骸剛體；變形本身在著色器（shaders/scene.js 的 dent / wear）。
import { groundY } from './vehicles.js';
import { GARAGE_TYPES } from './carmodels.js';
import { FLEET_TYPES } from './fleet.js';
import { MOTO_TYPE } from './moto.js';
import { NEW_TYPES } from './newcars.js';
import { TYPES1 } from './future1.js';
import { TYPES2 } from './future2.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
// 半寬、半長（與著色器 CHS 相同）
export const HS = [[0.97, 2.35], [0.92, 2.22], [1.05, 2.9], [1.5, 3.4], [1.45, 9.6], [0.92, 2.22], [1.2, 3.57], ...GARAGE_TYPES.map((t) => t.hs), [1, 1] /* 砲塔 */, ...FLEET_TYPES.map((t) => t.hs), [0.8, 0.7] /* 步行任務機具 */, [1.05, 2.6] /* 直升機 */, [1, 1], [1, 1], [1, 1], MOTO_TYPE.hs, [0.4, 0.6] /* 騎士 */, [0.4, 0.6] /* 摔車的騎士 */, ...[...NEW_TYPES, ...TYPES1, ...TYPES2].map((t) => t.hs)];
const ZC = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]]; // 方位 0 = 正前，順著 +x（左側）繞一圈
export const PART = { FB: 1, RB: 2, HOOD: 3, WING: 4, DL: 5, DR: 6, ML: 7, MR: 8, SL: 9, SR: 10, BAR: 11, WHEEL: 0 };
const NAME = { 1: '前保險桿', 2: '後保險桿', 3: '引擎蓋', 4: '尾翼', 5: '左車門', 6: '右車門' };
const m3 = (z, a, b, c) => Math.max(z[a], z[b] * 0.9, z[c] * 0.9);
// [零件, 受力, 掉落門檻, 鬆脫門檻, 鬆脫旗標]：先掉保險桿與車燈，再掀引擎蓋，和 2077 的順序一樣
const RULES = [
  [1, (z) => m3(z, 0, 1, 7), 0.42, 0.22, 12], [3, (z) => m3(z, 0, 1, 7), 0.7, 0.46, 13], [2, (z) => m3(z, 4, 3, 5), 0.42, 0.22, 14], [4, (z) => m3(z, 4, 3, 5), 0.62],
  [5, (z) => z[2], 0.62], [6, (z) => z[6], 0.62], [7, (z) => Math.max(z[2], z[1]), 0.17], [8, (z) => Math.max(z[6], z[7]), 0.17],
  [9, (z) => Math.max(z[2], z[1], z[3]), 0.34], [10, (z) => Math.max(z[6], z[5], z[7]), 0.34], [11, (z) => z.reduce((s, v) => s + v, 0), 2.4]];
const HP = { 0: 1, 1: 1, 2: 1.3, 5: 1.3, 6: 2.6, 14: 3.2, 20: 0.6, 24: 1.4, 26: 1.5 };

export class Damage {
  constructor(type, parts) { this.t = type; this.parts = parts; this.z = new Float32Array(8); this.off = 0; this.loose = 0; this.glass = 0; this.burn = 0; this.wheels = 0; this.sum = 0; }
  /** 旗標與凹陷量打包成 3 個浮點數，給實例貼圖用 */
  get ex() { return (this.old ? 2097152 : 0) /* 舊傷：刮痕淡很多 */ + this.off + this.loose + Math.round(this.burn * 15) * 32768 + this.glass * 524288; }
  pack(k) { let v = 0; for (let i = 3; i >= 0; i--) v = v * 32 + Math.round(this.z[k + i] * 31); return v; }
  gone(id) { return !!(this.off & (1 << id)); }
  /** (x, z) 為車身座標的撞擊點；k 為凹陷增量。回傳這次掉下來的零件 */
  hit(x, z, k) {
    const [hw, hl] = HS[this.t]; let u = x / hw, v = z / hl; const s = Math.max(Math.abs(u), Math.abs(v), 1e-3); u /= s; v /= s;
    ZC.forEach((c, i) => { const w = Math.max(0, 1 - Math.hypot(u - c[0], v - c[1])); if (w > 0) this.z[i] = Math.min(1, this.z[i] + k * w * (1 - 0.5 * this.z[i])); });
    this.sum = this.z.reduce((a, b) => a + b, 0); const out = [];
    for (const [id, f, off, loose, bit] of RULES) { if (!this.parts[id] || this.gone(id)) continue; const q = f(this.z); if (q > off) { this.off |= 1 << id; if (bit) this.loose &= ~(1 << bit); out.push(id); } else if (loose && q > loose) this.loose |= 1 << bit; }
    const g = this.sum > 2.6 ? 3 : this.sum > 1.5 ? 2 : this.sum > 0.7 ? 1 : 0; this.shatter = g > this.glass; this.glass = Math.max(this.glass, g); return out;
  }
  /** 壞掉的頭燈：0 全好、1 全壞 */
  get lamps() { const q = (i) => clamp((Math.max(this.z[i], this.z[0] - 0.3) - 0.26) / 0.1, 0, 1); return this.gone(1) ? 1 : (q(1) + q(7)) / 2; }
}

/** 路上舊車本來就有的凹痕：大約四成的車有一兩處，深淺不一。只是外觀，不扣耐久 */
export function worn(c) {
  if (c.wear === undefined) { c.wear = null; if (Math.random() < 0.4) { const d = new Damage(c.kind, {}); d.old = true; for (let n = Math.random() < 0.65 ? 1 : 2; n-- > 0;) d.z[Math.floor(Math.random() * 8)] = 0.09 + Math.random() * 0.14; c.wear = d; } }
  return c.wear;
}
const MAXD = 44; // 地上最多同時留幾塊殘骸
export class Crash {
  constructor({ E, pl, tr, solids, game, audio }) { Object.assign(this, { E, pl, tr, S: solids, game, audio }); this.on = true; this.debris = []; this.hurt = new Set(); this.flash = null; this.time = 0; this.blasts = []; }
  get fx() { return this.E.fx; }
  dmg(c, t = c.kind) { this.hurt.add(c); if (!c.dmg) { c.dmg = new Damage(t, this.E.types[t].bike ? {} /* 機車沒有會掉的零件 */ : this.E.cars.parts[t]); if (c.wear) c.dmg.z.set(c.wear.z); /* 舊傷留著 */ } return c.dmg; }
  /** 玩家撞擊：imp 0..1，(x,z) 自己車上的位置；car 是對方（可無），(cx,cz) 對方車上的位置 */
  bump(imp, car, x, z, cx, cz) {
    if (!this.on || !this.E.cars) return; const p = this.pl, now = this.time; if (now - (this.lt ?? -9) < 0.1 && imp < (this.lk || 0) * 1.1) return; this.lt = now; this.lk = imp;
    if (!p.hold && !(this.game?.dead > 0)) { const out = this.crush(p, p.kind, x, z, imp * (car ? 0.8 : 1) * (p.mul?.armor ?? 1)), n = out.map((i) => NAME[i]).filter(Boolean); if (n.length) this.game?.emit('part', { text: `${n.join('、')}掉了` }); }
    if (car && !car.wreck) this.hurtCar(car, imp, cx, cz);
  }
  hurtCar(c, imp, x, z) {
    this.crush(c, c.kind, x, z, imp); const rival = !c.raider && this.game?.rivals.includes(c); c.hp = Math.max(rival ? 0.4 : 0, (c.hp ?? (HP[c.kind] || 1) * (c.elite ? 1.7 : 1)) - Math.max(0, imp - 0.12) * 0.5); if (c.hp <= 0) this.explode(c);
  }
  crush(c, t, x, z, imp) {
    const d = this.dmg(c, t), out = d.hit(x, z, 0.55 * Math.pow(imp, 1.25)); for (const id of out) this.drop(c, d, id, 1.6 + imp * 3.2);
    if (d.shatter || (imp > 0.55 && d.glass)) this.fx.shards(...this.world(c, x * 0.5, 0.95, z * 0.3), d.shatter ? 34 : 14, c.vx || 0, c.vz || 0, this.time); if (out.length) this.audio?.sfx?.('part'); return out;
  }
  pose(c) { const y = c.yaw + (c.oy || 0); return { x: c.x + (c.ox || 0), y: c.y ?? groundY(c.x, c.z), z: c.z + (c.oz || 0), s: Math.sin(y), c: Math.cos(y), vx: c === this.pl ? c.vx : Math.sin(y) * (c.v || 0) + (c.vox || 0), vz: c === this.pl ? c.vz : Math.cos(y) * (c.v || 0) + (c.voz || 0) }; }
  world(c, x, y, z) { const q = this.pose(c); return [q.x + q.c * x + q.s * z, q.y + y, q.z - q.s * x + q.c * z]; }
  /** 讓零件脫離車身成為剛體；id 0 = 車輪 */
  drop(c, d, id, pow, wheel) {
    const g = id ? this.E.cars.parts[d.t][id] : { c: wheel, h: [0.15, 0.36, 0.36] }; if (!g) return; const q = this.pose(c), o = g.c, l = Math.hypot(o[0], o[2]) || 1, ax = o[0] / l, az = o[2] / l, thin = g.h.indexOf(Math.min(...g.h));
    const own = c === this.pl, sd = own ? (Math.abs(o[0]) > 0.3 ? Math.sign(o[0]) : Math.random() < 0.5 ? 1 : -1) * rnd(1.5, 3.2) : 0; // 自己的零件往路邊飛，不擋視線
    const w = [q.x + q.c * o[0] + q.s * o[2], q.y + o[1], q.z - q.s * o[0] + q.c * o[2]], dx = q.c * ax + q.s * az, dz = -q.s * ax + q.c * az, v = pow * rnd(0.7, 1.3);
    const Z = { t: d.t, z: Float32Array.from(d.z) }; if (id === 1) for (const i of [0, 1, 7]) Z.z[i] = Math.max(Z.z[i], 0.45); if (id === 2) for (const i of [3, 4, 5]) Z.z[i] = Math.max(Z.z[i], 0.45); const pk = (k) => d.pack.call(Z, k); // 掉下來的保險桿：車燈一定是熄的
    this.debris.push({ t: d.t, id, col: c.own || (c === this.pl && !c.stolen) ? null : c.stolen || c.col, src: c, ex: (c.own || (c === this.pl && !c.stolen) ? 1 : 0) + Math.round(d.burn * 15) * 32768, z1: id ? pk(0) : 0, z2: id ? pk(4) : 0, c: o, h: g.h, thin, p: w, v: [q.vx * 0.7 + dx * v + q.c * sd + rnd(-1, 1), rnd(0.9, 1.7) * (1 + pow * 0.45), q.vz * 0.7 + dz * v - q.s * sd + rnd(-1, 1)], w: [rnd(-5, 5), rnd(-4, 4), rnd(-5, 5)].map((a) => a * (0.4 + pow * 0.14)), R: [q.c, 0, q.s, 0, 1, 0, -q.s, 0, q.c], born: this.time, rest: 0, key: 'd' + (this.dk = (this.dk || 0) + 1), fresh: true });
    if (this.debris.length > MAXD) this.debris.shift();
  }
  explode(c) {
    const me = c === this.pl, t = c.kind, d = this.dmg(c, t), q = this.pose(c), T = this.E.types[t]; if (!me && c.wreck) return; for (let i = 0; i < 8; i++) d.z[i] = Math.max(d.z[i], rnd(0.3, 0.7)); d.sum = 5; d.burn = 1; d.glass = 3; d.loose = 0;
    for (const id of Object.keys(d.parts).map(Number)) if (!d.gone(id) && (id === 1 || id >= 7 || Math.random() < 0.55)) { /* 不要全部飛光，留幾片燒焦的在車上才看得出是原來那台 */ d.off |= 1 << id; if (id < 7 || Math.random() < 0.5) this.drop(c, d, id, rnd(4, 8)); }
    if (T.r) for (const i of [Math.floor(rnd(0, 2)), Math.floor(rnd(2, 4))]) { if (d.wheels & (1 << i)) continue; d.wheels |= 1 << i; this.drop(c, d, 0, rnd(4, 7), [(i & 1 ? 1 : -1) * T.tx, T.r, i < 2 ? T.wf : T.wr]); }
    d.burn = 0.4; /* 飛出去的零件是全黑的；車身從這裡慢慢燒到全焦（update），著色器在燒的期間畫餘燼 */
    const pd = Math.hypot(q.x - this.pl.x, q.z - this.pl.z); this.boom(q, t, pd); if (!me) this.onWreck?.(c);
    if (!me) { c.wreck = this.time || 1e-3; c.siren = c.chasing = false; c.brake = -0.2; c.v = 0; c.vox = (c.vox || 0) * 0.6; c.voz = (c.voz || 0) * 0.6; c.voy = rnd(-1, 1); c.hv = 4.6; c.hy = 0; if (this.game?.cops.includes(c) && !c.repo) this.game.crime(0.4, '炸掉警車'); if (pd < 8) { const p = this.pl, k = 5 * (1 - pd / 9); p.vx += (p.x - q.x) / Math.max(pd, 1) * k; p.vz += (p.z - q.z) / Math.max(pd, 1) * k; p.hit = Math.max(p.hit, 0.6); this.game?.bump(0.55, null); } }
    this.blasts.push({ x: q.x, z: q.z, at: this.time + 0.16, src: c }); // 波及旁邊的車，稍微延後才有連鎖感
  }
  boom(q, t, pd) { this.fx.blast(q.x, q.y + 0.6, q.z, this.time, t === 6 || t === 14 ? 1.6 : 1); this.flash = { x: q.x, y: q.y + 2.4, z: q.z, t: 0 }; this.audio?.sfx?.(pd < 60 ? 'explode' : 'boom'); }
  /** 子彈或飛彈碎片：直接扣耐久，順便在中彈的那一側留下小凹痕 */
  shoot(c, k, x, z) { if (c.wreck) return; const rival = !c.raider && this.game?.rivals.includes(c); this.life(c); c.hp = Math.max(rival ? 0.4 : 0, c.hp - k); this.mark(c, c.kind, x, z, Math.min(0.5, 0.03 + k * 0.2)); if (c.hp <= 0) { if (this.game?.cops.includes(c) && !c.repo) this.game.downed(); this.explode(c); } }
  life(c) { c.hp ??= (HP[c.kind] || 1) * (c.elite ? 1.7 : 1); return clamp(c.hp / ((HP[c.kind] || 1) * (c.elite ? 1.7 : 1)), 0, 1); }
  graze(x, z) { const p = this.pl; if (this.on) this.mark(p, p.kind, x, z, 0.018); }
  mark(c, t, x, z, k) { if (!this.on) return; const dx = x - c.x, dz = z - c.z, s = Math.sin(c.yaw), q = Math.cos(c.yaw), d = this.dmg(c, t), out = d.hit(dx * q - dz * s, dx * s + dz * q, k); for (const id of out) this.drop(c, d, id, 2.2); if (d.shatter) this.fx.shards(...this.world(c, 0, 0.95, 0), 20, c.vx || 0, c.vz || 0, this.time); }
  repair() { this.pl.dmg = null; this.hurt.delete(this.pl); }
  clear() { for (const c of this.hurt) c.dmg = null; this.hurt.clear(); this.debris.length = 0; }

  update(dt, time) {
    this.time = time; const p = this.pl, G = this.game, fx = this.fx;
    for (const b of this.blasts.splice(0)) { if (time < b.at) { this.blasts.push(b); continue; } for (const c of [...this.tr.cars, ...this.tr.parked, ...(this.tr.loose || []), ...(G?.cops || [])]) { if (c === b.src || c.wreck) continue; const x = c.x + (c.ox || 0), z = c.z + (c.oz || 0), dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz); if (d > 6.5) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), k = 1 - d / 8; c.vox = (c.vox || 0) - dx / d * 4 * k; c.voz = (c.voz || 0) - dz / d * 4 * k; this.hurtCar(c, 0.35 + 0.65 * k, dx * q - dz * s, dx * s + dz * q); } }
    // 冒煙與起火：玩家看車況，其他車看耐久；殘骸燒一陣子後熄滅
    for (const c of this.hurt) {
      if (!c.dmg) { this.hurt.delete(c); continue; } const me = c === p; if (c.dmg.burn >= 0.4 && c.dmg.burn < 1) c.dmg.burn = Math.min(1, c.dmg.burn + dt * 0.04); if (c.hv !== undefined) { c.hv -= 13 * dt; c.hy += c.hv * dt; if (c.hy <= 0) { c.hy = 0; c.hv = c.hv < -2 ? -c.hv * 0.25 : undefined; } }
      const dx = c.x - p.x, dz = c.z - p.z; if (!me && dx * dx + dz * dz > 14000) continue; const age = c.wreck ? time - c.wreck : 0, h = me ? (G?.dead > 0 ? 0 : G?.health ?? 1) : c.wreck ? 0 : c.hp === undefined ? 1 /* 沒受過耐久傷害＝全滿；以前耐久大的車只要有凹痕就會冒煙 */ : c.hp / (HP[c.kind] || 1);
      const lv = c.wreck && age > 26 ? 0 : c.wreck && age > 15 ? 2 : h <= 0.14 ? 3 : h < 0.34 ? 2 : h < 0.58 ? 1 : 0; if (lv) { const f = E_FRONT[c.kind] ?? 1.4, [x, y, z] = this.world(c, 0, 0.78 + (c.hy || 0), f), q = this.pose(c); fx.burn(c.fid ||= 'b' + (this.dk = (this.dk || 0) + 1), x, y, z, lv, dt, time, q.vx, q.vz, me && !(G?.dead > 0) ? 0.42 : 1); /* 自己的煙淡一點，才看得到路 */ if (lv === 3 && (!this.fire || !me)) this.fire = { x, y: y + 0.9, z, at: time }; }
      if (me && Math.abs(p.speed) > 7 && (c.dmg.loose & (4096 | 16384))) { const fr = c.dmg.loose & 4096, w = this.world(p, fr ? -0.75 : 0.75, 0.05, fr ? 2.2 : -2.2); fx.drag(...w, p.vx, p.vz, dt, time); } // 鬆脫的保險桿刮地
    }
    if (this.fire && time - this.fire.at > 0.3) this.fire = null; if (this.flash && (this.flash.t += dt) > 0.9) this.flash = null;
    this.bodies(dt);
  }
  /** 殘骸剛體：彈跳、摩擦、翻滾後躺平；被車輾到會再飛起來 */
  bodies(dt) {
    const p = this.pl, ps = Math.sin(p.yaw), pc = Math.cos(p.yaw), sp = Math.hypot(p.vx, p.vz); if (this.debris.length && dt > 0) this.debris = this.debris.filter((d) => Math.abs(d.p[0] - p.x) + Math.abs(d.p[2] - p.z) < 260);
    for (const d of this.debris) {
      const P = d.p, V = d.v, W = d.w, R = d.R, H = d.h; const dx = P[0] - p.x, dz = P[2] - p.z, lx = dx * pc - dz * ps, lz = dx * ps + dz * pc;
      if (sp > 4 && this.time - d.born > (d.src === p ? 1.4 : 0.5) && Math.abs(lx) < 1.15 && Math.abs(lz) < 2.5 && P[1] < 0.9) { const k = Math.min(sp, 34); const e = (Math.sign(lx) || 1) * (2 + k * 0.2); V[0] = p.vx * 0.55 + rnd(-1, 1) + pc * e; V[2] = p.vz * 0.55 + rnd(-1, 1) - ps * e; V[1] = 0.8 + k * rnd(0.02, 0.06); /* 往兩側彈開，不要飛到鏡頭前 */ W[0] = rnd(-9, 9); W[1] = rnd(-6, 6); W[2] = rnd(-9, 9); d.rest = 0; d.born = this.time; this.audio?.sfx?.('scrap'); }
      if (d.rest > 0.5) continue; const n = dt > 0.02 ? 2 : 1, h = dt / n;
      for (let s = 0; s < n; s++) {
        V[1] -= 13 * h; for (let i = 0; i < 3; i++) P[i] += V[i] * h; const c = this.S.push(P[0], P[2], 0.25); if (c) { P[0] += c.nx * c.d; P[2] += c.nz * c.d; const vn = V[0] * c.nx + V[2] * c.nz; if (vn < 0) { V[0] -= c.nx * vn * 1.4; V[2] -= c.nz * vn * 1.4; } }
        for (let i = 0; i < 3; i++) { const a = R[i], b = R[3 + i], e = R[6 + i]; R[i] += (W[1] * e - W[2] * b) * h; R[3 + i] += (W[2] * a - W[0] * e) * h; R[6 + i] += (W[0] * b - W[1] * a) * h; } ortho(R);
        const ext = Math.abs(R[3]) * H[0] + Math.abs(R[4]) * H[1] + Math.abs(R[5]) * H[2], g = groundY(P[0], P[2], Math.abs(P[1]) > 2 || this.pl.on ? P[1] : undefined) + ext * 0.92;
        if (P[1] < g) { P[1] = g; if (V[1] < 0) { if (V[1] < -2.4) this.fx.scrape(P[0], P[1] - ext * 0.8, P[2], V[0], V[2], this.time); V[1] = V[1] < -1.1 ? -V[1] * 0.3 : 0; }
          const f = Math.exp(-h * 3); V[0] *= f; V[2] *= f; const a = d.thin, u = R[3 + a] < 0 ? -1 : 1, k = Math.exp(-h * 5); W[0] = W[0] * k + R[6 + a] * u * -26 * h; W[2] = W[2] * k + R[a] * u * 26 * h; W[1] *= k; } // 最薄的方向轉到朝上，才會躺平
      }
      if (Math.hypot(...V) < 0.25 && Math.abs(R[3 + d.thin]) > 0.985) d.rest += dt; else d.rest = 0;
    }
  }
  /** 給實例表用的列主序 3×4 矩陣 */
  matrix(d, out) { const R = d.R, c = d.id ? d.c : [0, 0, 0]; for (let i = 0; i < 3; i++) { out[i * 4] = R[i * 3]; out[i * 4 + 1] = R[i * 3 + 1]; out[i * 4 + 2] = R[i * 3 + 2]; out[i * 4 + 3] = d.p[i] - (R[i * 3] * c[0] + R[i * 3 + 1] * c[1] + R[i * 3 + 2] * c[2]); } return out; }
  /** 爆炸閃光或火光：回傳 [x, y, z, 強度] */
  light() { if (this.flash) { const f = this.flash, k = Math.exp(-f.t * 5); return [f.x, f.y, f.z, 20 + 420 * k]; } const f = this.fire; return f ? [f.x, f.y, f.z, 24 * (0.94 + 0.06 * Math.sin(this.time * 7))] : null; }
}
const E_FRONT = { 0: 1.35, 1: 1.4, 2: 2.0, 5: 1.4, 6: 2.8, 23: 1.15, 24: 1.7, 25: 1.8, 26: 1.8, 27: 1.6, 29: 1.2 };
function ortho(R) { // 以欄向量做正交化，避免累積誤差把零件拉扁
  let l = Math.hypot(R[0], R[3], R[6]) || 1; R[0] /= l; R[3] /= l; R[6] /= l; const d = R[0] * R[1] + R[3] * R[4] + R[6] * R[7]; R[1] -= d * R[0]; R[4] -= d * R[3]; R[7] -= d * R[6]; l = Math.hypot(R[1], R[4], R[7]) || 1; R[1] /= l; R[4] /= l; R[7] /= l;
  R[2] = R[3] * R[7] - R[6] * R[4]; R[5] = R[6] * R[1] - R[0] * R[7]; R[8] = R[0] * R[4] - R[3] * R[1];
}
