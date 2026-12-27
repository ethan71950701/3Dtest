// 地標大樓的電梯與頂樓觀景點。電梯井和平台由 oddblocks.js 蓋好，放在 city.lifts：{ x, z, y0 地面, y1 頂樓, name, c 燈色 }
import { groundY } from './vehicles.js';
export const LIFT = 18; // TYPES 裡的索引
const hyp = Math.hypot, KEY = 'nh-tops', PAY = 150, FULL = 5000;
export const liftBuilders = ({ M }) => ({
  /** 開放式的車廂：踏板、四角立柱、兩側扶手、頂框 */
  lift(S, hi) {
    S.box(0, -0.05, 0, 1.36, 0.05, 1.36, M.BLACK); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(a * 1.32, 1.25, b * 1.32, 0.035, 1.25, 0.035, M.RIM); for (const a of [-1, 1]) { S.box(a * 1.32, 2.5, 0, 0.05, 0.05, 1.36, M.BLACK); S.box(0, 2.5, a * 1.32, 1.36, 0.05, 0.05, M.BLACK); S.box(a * 1.3, 0.01, 0, 0.03, 0.012, 1.3, M.GLOW); S.box(0, 0.01, a * 1.3, 1.3, 0.012, 0.03, M.GLOW); }
    if (hi) for (const a of [-1, 1]) { S.box(a * 1.32, 1.0, 0, 0.025, 0.025, 1.3, M.RIM); S.box(a * 1.32, 0.55, 0, 0.012, 0.012, 1.3, M.RIM); } S.box(1.26, 1.25, 1.12, 0.02, 0.2, 0.1, M.GLOW);
  },
});
export class Lifts {
  /** o：game pl foot audio E store toast */
  constructor(o) {
    Object.assign(this, o); this.list = (o.E.city.lifts || []).map((l, i) => ({ ...l, id: i, y: l.y0, key: `${Math.round(l.x)},${Math.round(l.z)}${/上層/.test(l.name) ? 'b' : ''}` })); this.ride = null; this.t = 0; this.seen = new Set(); try { const s = JSON.parse(o.store?.get(KEY) || '[]'); if (Array.isArray(s)) for (const k of s) if (this.list.some((l) => l.key === k)) this.seen.add(k); } catch { /* 存檔壞掉就重來 */ } }
  feet() { return this.pl.y + (this.pl.foot?.h || 0); }
  get prompt() { const p = this.pl, f = this.foot; if (this.ride || !p.foot || f.film || f.job || f.air || this.game.heatP >= 1 && this.game.lost < 1) return null; const y = this.feet(); for (const l of this.list) if (Math.abs(l.x - p.x) < 1.45 && Math.abs(l.z - p.z) < 1.45) { if (Math.abs(y - l.y0) < 0.7) return { t: `搭電梯上樓　${Math.round(l.y1)} 公尺`, k: 'lift', p: l, to: l.y1 }; if (Math.abs(y - l.y1) < 0.8) return { t: '搭電梯下樓', k: 'lift', p: l, to: l.y0 }; } return null; }
  press(a) { const l = a.p, y = this.feet(), d = Math.abs(a.to - y); this.ride = { l, a: y, b: a.to, t: 0, T: Math.min(9, Math.max(2.4, 1.2 + d / 14)) }; l.y = y; this.audio?.sfx('door'); return true; }
  /** 搭乘中：代替步行的物理；look 讓玩家照常轉頭 */
  step(dt, look) {
    look(dt); const R = this.ride, p = this.pl, f = this.foot, u = Math.min(1, (R.t += dt) / R.T), e = u * u * u * (u * (u * 6 - 15) + 10), k = Math.min(1, dt * 4), y = R.a + (R.b - R.a) * e; p.x += (R.l.x - p.x) * k * (Math.abs(R.l.x - p.x) > 0.5 ? 1 : 0); p.z += (R.l.z - p.z) * k * (Math.abs(R.l.z - p.z) > 0.5 ? 1 : 0); p.vx = p.vz = p.speed = 0; p.on = null; p.y = groundY(p.x, p.z); f.h = Math.max(0, y - p.y); f.vh = 0; f.air = false; f.jc = 0; f.pull = null; f.bob *= 0.9; R.l.y = y; if (u >= 1) { this.ride = null; this.audio?.sfx('door'); }
  }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.3; const p = this.pl; if (!p.foot || this.ride) return; const y = this.feet(); if (y < 12) return;
    for (const l of this.list) if (!this.seen.has(l.key) && Math.abs(y - l.y1) < 1.2 && hyp(l.x - p.x, l.z - p.z) < 16) { this.seen.add(l.key); this.store?.set(KEY, JSON.stringify([...this.seen])); const n = this.seen.size, G = this.game; G.pay(PAY, '觀景點'); this.audio?.sfx('shard'); this.toast(`觀景點 ${n}／${this.list.length}　${l.name}，${Math.round(l.y1)} 公尺`, 4200); if (n === this.list.length) G.pay(FULL, '全城觀景點'); }
  }
  items(cx, cz) { const L = []; for (const l of this.list) { const d = hyp(l.x - cx, l.z - cz); if (d < 180) L.push({ k: 'lf' + l.id, t: LIFT, x: l.x, y: l.y + 0.02, z: l.z, yaw: 0, pitch: 0, roll: 0, col: l.c, brake: 0, d: this.ride?.l === l ? 3 : d + 20, fresh: false }); } return L; }
}
