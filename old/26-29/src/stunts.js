// 街頭挑戰：固定在街上的測速照相、區間測速、甩尾區。開過去就算，不必按鍵；只處理邏輯，畫面端讀 list / live 並接 stunt 事件。
import { P, halfW } from './city.js';
import { BY, at, slice } from './ways.js';

const hyp = Math.hypot, KMH = 3.6, NEAR = 210; // NEAR：多近才看得到路上的標記（公尺）
export const KIND = {
  trap: { name: '測速照相', icon: '速', unit: 'km/h', col: [1, 0.86, 0.04] },
  zone: { name: '區間測速', icon: '均', unit: 'km/h', col: [0.08, 0.85, 0.95] },
  slide: { name: '甩尾區', icon: '甩', unit: '分', col: [1, 0.1, 0.2] },
};
export const PAY = [150, 250, 400]; // 第一、二、三顆星的獎金

// g：[沿 x 方向, 第幾條街, 起點, 終點]（公尺）；w：[路線, 起點, 終點]；p：折線。goal 是三顆星各自的門檻
const DEF = [
  { id: 't1', type: 'trap', name: '中軸快門', g: [0, 0, 660], goal: [130, 165, 200] },
  { id: 't2', type: 'trap', name: '貨運閃光', g: [1, 6, -300], goal: [140, 175, 210] },
  { id: 't3', type: 'trap', name: '碼頭側拍', g: [1, -6, 300], goal: [135, 170, 205] },
  { id: 't4', type: 'trap', name: '窄巷定格', g: [0, -5, -300], goal: [120, 155, 190] },
  { id: 't5', type: 'trap', name: '紅蓮剪影', g: [1, 5, 780], goal: [120, 155, 190] },
  { id: 't6', type: 'trap', name: '天際一瞬', w: ['sky', 580], goal: [150, 185, 220] },
  { id: 't7', type: 'trap', name: '地底曝光', w: ['deep', 330], goal: [130, 155, 180] },
  { id: 't8', type: 'trap', name: '環城東線', w: ['ring', 1450], goal: [170, 205, 240] },
  { id: 't9', type: 'trap', name: '環城西線', w: ['ring', 5550], goal: [170, 205, 240] },
  { id: 'z1', type: 'zone', name: '環城北段', w: ['ring', 2950, 4050], goal: [160, 195, 225] },
  { id: 'z2', type: 'zone', name: '環城東彎', w: ['ring', 500, 1250], goal: [150, 180, 205] },
  { id: 'z3', type: 'zone', name: '深隧長征', w: ['low', 380, 900], goal: [130, 155, 175] },
  { id: 'z4', type: 'zone', name: '蓮橋急行', w: ['arc', 360, 800], goal: [130, 160, 185] },
  { id: 'z5', type: 'zone', name: '南街直送', g: [1, 6, 180, 540], goal: [120, 155, 190] },
  { id: 'z6', type: 'zone', name: '西城長街', g: [0, -6, -660, -300], goal: [120, 155, 190] },
  { id: 'z7', type: 'zone', name: '東城長街', g: [0, 6, 300, 660], goal: [120, 155, 190] },
  { id: 's1', type: 'slide', name: '月牙側滑', w: ['moon', 90, 400], goal: [800, 1800, 3600] },
  { id: 's2', type: 'slide', name: '潮線蛇行', w: ['tide', 70, 560], goal: [1200, 3200, 6500] },
  { id: 's3', type: 'slide', name: '鏽鏈橫擺', w: ['rust', 60, 460], goal: [1000, 2800, 5500] },
  { id: 's4', type: 'slide', name: '夜蛾振翅', w: ['moth', 60, 500], goal: [1000, 2500, 4500] },
  { id: 's5', type: 'slide', name: '風箏拉線', w: ['kite', 60, 420], goal: [800, 2000, 3600] },
  { id: 's6', type: 'slide', name: '融街溶解', w: ['melt', 50, 420], goal: [900, 2200, 4500] },
  { id: 's7', type: 'slide', name: '直角練習', p: [[720, -420], [720, -240], [540, -240]], goal: [1200, 3000, 6000] },
];

/** 一道門：位置、進場方向（單位向量）、可通過的半寬 */
const gate = (x, z, y, tx, tz, half) => ({ x, z, y, tx, tz, half });
function place(d) {
  let pts, half, L = 0; if (d.w) { const [id, a, b] = d.w, w = BY[id]; pts = b === undefined ? [at(id, a - 1), at(id, a)] : slice(id, a, b); half = w.flat ? 8.5 : at(id, a).hw; }
  else if (d.p) { pts = d.p.map(([x, z]) => ({ x, z, y: 0 })); half = 12; } else { const [ax, k, a, b] = d.g, f = (r) => ({ x: ax ? r : k * P, z: ax ? k * P : r, y: 0 }); pts = b === undefined ? [f(a - 1), f(a)] : [f(a), f(b)]; half = halfW(k); }
  const n = pts.length - 1, dir = (a, b) => { const l = hyp(b.x - a.x, b.z - a.z); return [(b.x - a.x) / l, (b.z - a.z) / l]; }; pts = pts.map((q) => ({ x: q.x, z: q.z, y: q.y, s: 0 })); for (let i = 1; i <= n; i++) pts[i].s = L += hyp(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const b = pts[n], [ux, uz] = dir(pts[n - 1], b), last = gate(b.x, b.z, b.y, -ux, -uz, half); let gates = [last]; if (d.type !== 'trap') { const a = pts[0]; gates = [gate(a.x, a.z, a.y, ...dir(a, pts[1]), half), last]; }
  const w = d.w, m = d.type === 'trap' ? b : pts[0]; return { ...d, kind: KIND[d.type], pts, L, half, gates, x: m.x, z: m.z, y: m.y, way: w ? w[0] : null, s: w ? w[1] : 0, limit: d.type === 'trap' ? 0 : L / 6 + 8, best: 0, stars: 0 };
}

export class Stunts {
  constructor(game) {
    this.g = game; this.auto = () => false; this.list = DEF.map(place); this.run = null; this.live = null; this.px = game.pl.x; this.pz = game.pl.z; this.cool = 0; this.was = null;
    const D = game.data, old = D.stunts && typeof D.stunts === 'object' ? D.stunts : {}; D.stunts = {}; for (const q of this.list) { const s = old[q.id]; if (!Array.isArray(s) || !(s[0] > 0) || !Number.isFinite(s[0])) continue; q.best = s[0]; q.stars = Math.max(0, Math.min(3, Math.round(s[1]) || 0)); D.stunts[q.id] = [q.best, q.stars]; }
  }
  get total() { return this.list.reduce((n, q) => n + q.stars, 0); }
  get max() { return this.list.length * 3; }
  static stars(q, v) { return (v >= q.goal[0]) + (v >= q.goal[1]) + (v >= q.goal[2]); }
  /** 步行、自動駕駛、任務中、倒數或拖吊時不計 */
  get off() { const g = this.g; return !!(!g.school.open('stunt') || g.cur || g.pl.foot || g.pl.hold || g.dead > 0 || this.auto()); }

  // ---------- 每幀 ----------
  update(dt) {
    const p = this.pl = this.g.pl, ax = this.px, az = this.pz, jump = hyp(p.x - ax, p.z - az); this.px = p.x; this.pz = p.z; this.cool -= dt; if (this.off || jump > 14) { this.run = this.live = null; return; } // 瞬移不算通過
    const r = this.run; if (r) { r.t += dt; this.track(r); } if (jump < 1e-4) return;
    for (const q of this.list) for (let i = 0; i < q.gates.length; i++) {
      const g = q.gates[i], dx = p.x - g.x, dz = p.z - g.z; if (dx > 20 || dx < -20 || dz > 20 || dz < -20 || Math.abs(p.y - g.y) > 3) continue;
      const b = dx * g.tx + dz * g.tz, a = (ax - g.x) * g.tx + (az - g.z) * g.tz; if (a < 0 === b < 0 || Math.abs(dx * g.tz - dz * g.tx) > g.half + 1) continue; this.pass(q, i, b > a, dt * Math.abs(b) / Math.abs(b - a)); // 最後一項：過線之後已經走掉的時間
    }
  }
  pass(q, i, inward, late) {
    const p = this.pl, r = this.run; if (q.type === 'trap') { const v = hyp(p.vx, p.vz) * KMH; if (v < 40 || (this.cool > 0 && this.was === q)) return; this.cool = 2.5; this.was = q; this.finish(q, v); return; }
    if (inward) { this.run = { q, from: i, t: late, score: 0, i: i ? q.pts.length - 2 : 0, gone: 0 }; this.live = { q, value: 0, stars: 0 }; this.g.mt = 0; return; }
    if (!r || r.q !== q) return; this.run = this.live = null; this.g.mt = 0; if (r.from !== i) this.finish(q, q.type === 'zone' ? q.L / Math.max(0.1, r.t - late) * KMH : r.score);
  }
  /** 挑戰進行中：確認還在路線上，更新即時成績 */
  track(r) {
    const p = this.pl, q = r.q, S = q.pts; let b = 1e9, n = r.i, s = 0, y = 0; for (let k = Math.max(0, r.i - 2); k <= Math.min(S.length - 2, r.i + 2); k++) { const a = S[k], c = S[k + 1], l = c.s - a.s, u = Math.max(0, Math.min(1, ((p.x - a.x) * (c.x - a.x) + (p.z - a.z) * (c.z - a.z)) / (l * l))), d = hyp(a.x + (c.x - a.x) * u - p.x, a.z + (c.z - a.z) * u - p.z); if (d < b) { b = d; n = k; s = a.s + l * u; y = a.y + (c.y - a.y) * u; } } r.i = n;
    if (r.from) s = q.L - s; if (b > q.half + 7 || Math.abs(p.y - y) > 4) return this.quit('離開挑戰路段'); if (r.t > q.limit) return this.quit('逾時');
    const L = this.live, v = Math.floor(q.type === 'zone' ? (r.t > 0.4 ? s / r.t : hyp(p.vx, p.vz)) * KMH : r.score); /* 無條件捨去：畫面上的數字到了門檻就一定有星 */ L.value = v; L.stars = Stunts.stars(q, v);
  }
  quit(why) { const r = this.run; this.run = this.live = null; this.g.mt = 0; if (r.t > 1.5) this.g.emit('stunt', { q: r.q, fail: why }); }
  /** 甩尾得分（由 Game.drifting 逐幀給，已含連段倍率）；撞擊時 k 為負，扣掉損失的連段 */
  drift(k) { const r = this.run; if (r && r.q.type === 'slide') r.score = Math.max(0, r.score + k); }
  finish(q, v) {
    v = Math.floor(v + 0.01); const g = this.g, n = Stunts.stars(q, v), old = q.stars, prev = q.best, rec = v > prev; let pay = 0; if (rec) { for (let i = old; i < n; i++) pay += PAY[i]; q.best = v; q.stars = Math.max(old, n); g.data.stunts[q.id] = [q.best, q.stars]; }
    g.emit('stunt', { q, value: v, stars: n, fresh: Math.max(0, n - old), best: q.best, record: rec && prev > 0, next: q.goal[n] ?? null, total: this.total }); if (pay) { g.pay(pay, q.name); g.addRep(6 * (n - old)); } else if (rec) g.persist();
  }

  // ---------- 給畫面 ----------
  /** 附近的門（最多 room 道）放進路面標記；進行中只留終點 */
  marks(out, room) {
    if (this.off) return; const p = this.g.pl, r = this.run, put = (q, g) => out.push({ x: g.x, z: g.z, y: g.y, r: Math.min(g.half, 9), col: q.kind.col, kind: 'gate' }); if (r) return put(r.q, r.q.gates[1 - r.from]);
    const L = []; for (const q of this.list) for (const g of q.gates) { const d = hyp(g.x - p.x, g.z - p.z) + Math.abs(g.y - p.y) * 6; if (d < NEAR) L.push([d, q, g]); } L.sort((a, b) => a[0] - b[0]); for (const [, q, g] of L.slice(0, room)) put(q, g);
  }
  /** 導航到挑戰起點；高架與地下的點要帶著路線編號，才不會導到正下方的街上 */
  guide(q) { const g = this.g; if (!g.free()) return false; g.way = q.way ? { x: q.x, z: q.z, y: q.y, w: q.way, s: q.s } : { x: q.x, z: q.z }; g.rt = g.mt = 0; g.publish(); return true; }
}
