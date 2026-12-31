// 地標大樓的電梯與頂樓觀景點。電梯井和平台由 oddblocks.js 蓋好，放在 city.lifts：{ x, z, y0 地面, y1 頂樓, name, c 燈色 }
import { groundY } from './vehicles.js';
export const LIFT = 18; // TYPES 裡的索引
const part = (off) => ({ ex: off, pack: () => 0, gone: () => false, wheels: 0, lamps: 0, burn: 0 }), CAR = part(2), GATE = part(1); // 車廂本體、捲門（藏起另一個零件）
const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const hyp = Math.hypot, KEY = 'nh-tops', PAY = 150, FULL = 5000;
export { liftBuilders } from './craft.js';
export class Lifts {
  /** o：game pl foot audio E store toast */
  constructor(o) {
    Object.assign(this, o); this.list = (o.E.city.lifts || []).map((l, i) => ({ ...l, id: i, y: l.y0, key: `${Math.round(l.x)},${Math.round(l.z)}${/上層/.test(l.name) ? 'b' : ''}` })); this.ride = null; this.t = 0; this.seen = new Set(); try { const s = JSON.parse(o.store?.get(KEY) || '[]'); if (Array.isArray(s)) for (const k of s) if (this.list.some((l) => l.key === k)) this.seen.add(k); } catch { /* 存檔壞掉就重來 */ } }
  feet() { return this.pl.y + (this.pl.foot?.h || 0); }
  get prompt() { const p = this.pl, f = this.foot; if (this.ride || !p.foot || f.film || f.job || f.air || this.game.heatP >= 1 && this.game.lost < 1) return null; const y = this.feet(); for (const l of this.list) if (Math.abs(l.x - p.x) < 1.45 && Math.abs(l.z - p.z) < 1.45) { if (Math.abs(y - l.y0) < 0.7) return { t: `搭電梯上樓　${Math.round(l.y1)} 公尺`, k: 'lift', p: l, to: l.y1 }; if (Math.abs(y - l.y1) < 0.8) return { t: '搭電梯下樓', k: 'lift', p: l, to: l.y0 }; } return null; }
  /** 車廂停在高度 y 時，裡面有沒有樓板或牆 */
  solid(l, y) { const S = this.game.sky, m = (l.map ||= new Map()), k = Math.round(y * 2); let v = m.get(k); if (v === undefined) { S.ready(); m.set(k, v = !!S.hit(l.x, l.z, 1.3, k / 2 + 0.05, k / 2 + 2.6)); } return v; }
  /** 接下來 0.7 秒會不會碰到樓板；兩端的踏板不算 */
  shut(R) { const lo = Math.min(R.a, R.b) + 0.15, hi = Math.max(R.a, R.b) - 0.12, at = (t) => R.a + (R.b - R.a) * ease(Math.max(0, Math.min(1, t / R.T))), a = at(R.t - 0.15), b = at(R.t + 0.7), y0 = Math.min(a, b), y1 = Math.max(a, b); if (at(R.t) > hi && R.b > R.a && R.t > R.T / 2) return false; for (let y = Math.max(y0, lo); y <= Math.min(y1, hi) + 0.5; y += 0.5) if (this.solid(R.l, y)) return true; return false; }
  /** 捲門升降，每幀呼叫；完全關上時城市不用畫 */
  gate(dt) { const R = this.ride; for (const l of this.list) { if (l !== R?.l && !l.g) continue; l.g = Math.max(0, Math.min(1, (l.g || 0) + (R?.l === l && this.shut(R) ? dt : -dt) / 0.4)); } this.E.boxed = !!R && !!this.pl.foot && R.l.g >= 1; }
  press(a) { const l = a.p, y = this.feet(), d = Math.abs(a.to - y); this.ride = { l, a: y, b: a.to, t: 0, T: Math.min(9, Math.max(2.4, 1.2 + d / 14)) }; l.y = y; this.audio?.sfx('door'); return true; }
  /** 搭乘中：代替步行的物理；look 讓玩家照常轉頭 */
  step(dt, look) {
    look(dt); const R = this.ride, p = this.pl, f = this.foot, u = Math.min(1, (R.t += R.t < 0.1 && (R.l.g || 0) < 1 && this.shut(R) ? 0 : dt) / R.T) /* 門關好才開動 */, e = ease(u), k = Math.min(1, dt * 4), y = R.a + (R.b - R.a) * e; p.x += (R.l.x - p.x) * k * (Math.abs(R.l.x - p.x) > 0.5 ? 1 : 0); p.z += (R.l.z - p.z) * k * (Math.abs(R.l.z - p.z) > 0.5 ? 1 : 0); p.vx = p.vz = p.speed = 0; p.on = null; p.y = groundY(p.x, p.z); f.h = Math.max(0, y - p.y); f.vh = 0; f.air = false; f.jc = 0; f.pull = null; f.bob *= 0.9; R.l.y = y; if (u >= 1) { this.ride = null; this.audio?.sfx('door'); }
  }
  update(dt) {
    this.gate(dt);
    if ((this.t -= dt) > 0) return; this.t = 0.3; const p = this.pl; if (!p.foot || this.ride) return; const y = this.feet(); if (y < 12) return;
    for (const l of this.list) if (!this.seen.has(l.key) && Math.abs(y - l.y1) < 1.2 && hyp(l.x - p.x, l.z - p.z) < 16) { this.seen.add(l.key); this.store?.set(KEY, JSON.stringify([...this.seen])); const n = this.seen.size, G = this.game; G.pay(PAY, '觀景點'); this.audio?.sfx('shard'); this.toast(`觀景點 ${n}／${this.list.length}　${l.name}，${Math.round(l.y1)} 公尺`, 4200); if (n === this.list.length) G.pay(FULL, '全城觀景點'); }
  }
  items(cx, cz) { const L = []; for (const l of this.list) { const d = hyp(l.x - cx, l.z - cz); if (d < 180) { const o = { t: LIFT, x: l.x, z: l.z, yaw: 0, pitch: 0, roll: 0, col: l.c, brake: 0, d: this.ride?.l === l ? 3 : d + 20, fresh: false }; L.push({ ...o, k: 'lf' + l.id, y: l.y + 0.02, dmg: CAR }); if (l.g > 0) L.push({ ...o, k: 'lg' + l.id, y: l.y + 0.02 + (1 - ease(l.g)) * 2.45, dmg: GATE }); } } return L; }
}
