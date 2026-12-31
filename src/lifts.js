// 地標大樓的電梯與頂樓觀景點。全像快速電梯：光線飛掠、畫面往上衝，約一秒就到，中間不經過樓板。
// 電梯井和平台由 oddblocks.js 蓋好，放在 city.lifts：{ x, z, y0 地面, y1 頂樓, name, c 燈色 }
import { groundY } from './vehicles.js';
export const LIFT = 18; // TYPES 裡的索引
const hyp = Math.hypot, KEY = 'nh-tops', PAY = 150, FULL = 5000;
export { liftBuilders } from './craft.js';
const GO = 0.56, TIME = 1.25, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches; // 幾秒時換樓層、總共幾秒
export class Lifts {
  /** o：game pl foot audio E store toast */
  constructor(o) {
    Object.assign(this, o); this.list = (o.E.city.lifts || []).map((l, i) => ({ ...l, id: i, y: l.y0, key: `${Math.round(l.x)},${Math.round(l.z)}${/上層/.test(l.name) ? 'b' : ''}` })); this.ride = null; this.t = 0; this.seen = new Set(); try { const s = JSON.parse(o.store?.get(KEY) || '[]'); if (Array.isArray(s)) for (const k of s) if (this.list.some((l) => l.key === k)) this.seen.add(k); } catch { /* 存檔壞掉就重來 */ } }
  feet() { return this.pl.y + (this.pl.foot?.h || 0); }
  get prompt() { const p = this.pl, f = this.foot; if (this.ride || !p.foot || f.film || f.job || f.air || this.game.heatP >= 1 && this.game.lost < 1) return null; const y = this.feet(); for (const l of this.list) if (Math.abs(l.x - p.x) < 1.45 && Math.abs(l.z - p.z) < 1.45) { if (Math.abs(y - l.y0) < 0.7) return { t: `搭電梯上樓　${Math.round(l.y1)} 公尺`, k: 'lift', p: l, to: l.y1 }; if (Math.abs(y - l.y1) < 0.8) return { t: '搭電梯下樓', k: 'lift', p: l, to: l.y0 }; } return null; }
  press(a) { const l = a.p, y = this.feet(); this.ride = { l, a: y, b: a.to, t: 0, T: TIME, gone: false }; l.y = y; this.audio?.sfx('warp'); return true; }
  /** 搭乘中：代替步行的物理；look 讓玩家照常轉頭 */
  step(dt, look) {
    look(dt); const R = this.ride, l = R.l, p = this.pl, f = this.foot, k = Math.min(1, dt * 4); R.t += dt; for (const c of ['x', 'z']) if (Math.abs(l[c] - p[c]) > 0.5) p[c] += (l[c] - p[c]) * k;
    if (!R.gone && R.t >= GO) { R.gone = true; l.y = R.b; f.cut?.(); this.audio?.sfx('warp2'); } // 只剩光線的那一刻換樓層
    p.vx = p.vz = p.speed = 0; p.on = null; p.y = groundY(p.x, p.z); f.h = Math.max(0, l.y - p.y); f.vh = 0; f.air = false; f.jc = 0; f.pull = null; f.bob *= 0.9; if (R.t >= R.T) this.ride = null; else this.show(R.t, R.b > R.a ? 1 : -1);
  }
  /** 畫面效果（passes.js 的 uWarp）：越衝越快 → 只剩光線時換樓層 → 慢下來。不喜歡動感的人改成淡出淡入 */
  show(t, dir = 1) { const c = (v) => Math.max(0, Math.min(1, v)), a = c(t / GO), b = c((TIME - t) / (TIME - GO)), on = t > 0, w = !on ? 0 : t < GO ? a * a * (3 - 2 * a) : b * b * (3 - 2 * b); /* 開始時景物往下掉，到站時從上面落定 */ this.E.U.uWarp.value.set(w, dir * (t < GO ? 0.55 * a ** 3 : -0.4 * b ** 3), on && calm() ? 1 : dir * 0.25); this.wp = on; }
  update(dt) {
    if (!this.ride && this.wp) this.show(0);
    if ((this.t -= dt) > 0) return; this.t = 0.3; const p = this.pl; if (!p.foot || this.ride) return; const y = this.feet(); if (y < 12) return;
    for (const l of this.list) if (!this.seen.has(l.key) && Math.abs(y - l.y1) < 1.2 && hyp(l.x - p.x, l.z - p.z) < 16) { this.seen.add(l.key); this.store?.set(KEY, JSON.stringify([...this.seen])); const n = this.seen.size, G = this.game; G.pay(PAY, '觀景點'); this.audio?.sfx('shard'); this.toast(`觀景點 ${n}／${this.list.length}　${l.name}，${Math.round(l.y1)} 公尺`, 4200); if (n === this.list.length) G.pay(FULL, '全城觀景點'); }
  }
  items(cx, cz) { const L = [], y = this.pl.foot ? this.feet() : this.pl.y; for (const l of this.list) { if (this.ride?.l !== l) l.y = Math.abs(y - l.y1) < Math.abs(y - l.y0) ? l.y1 : l.y0; /* 車廂在離你近的那一層 */ const d = hyp(l.x - cx, l.z - cz); if (d < 180) L.push({ k: 'lf' + l.id, t: LIFT, x: l.x, y: l.y + 0.02, z: l.z, yaw: 0, pitch: 0, roll: 0, col: l.c, brake: 0, d: this.ride?.l === l ? 3 : d + 20, fresh: false }); } return L; }
}
