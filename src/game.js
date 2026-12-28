// 玩法層：街頭競速、限時快遞、甩尾挑戰、警方追緝、金錢／聲望／升級。
// 只處理邏輯，不碰 DOM 與渲染；畫面端讀 state / markers / route / cops，並接 onEvent。
import { Walk, straight } from './walk.js';
import { Shards } from './shards.js';
import { halfW, rng } from './city.js';
import { Agent, ride, rails, MOTO, lean } from './vehicles.js';
import { WAYS, BY, probe, at, slice, detour, around } from './ways.js';
import { TYPES } from './carmesh.js';
import { School } from './school.js';
import { Story } from './story.js';
import { Stunts } from './stunts.js';
import { Dispatch } from './dispatch.js';
import { Meet } from './meet.js';
import { Beats } from './beats.js';
import { Gigs } from './gigs.js';
import { Rep, levelOf } from './rep.js';
import { hours, TIPS } from './hours.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot;
const ARRIVE = 16, DOCK = 18; // 終點：16 公尺內、時速 65 公里以下就算到
const SLOT = [[0, -9.5], [-4.3, -5], [4.3, -5], [0, -18], [-4, -15], [4, -15]]; // 隊形：左右、前後（公尺）
const TOW = 5.6, FIXED = 2.3; // 爆炸到能開車共幾秒；剩幾秒時（畫面全黑）換成修好的車
const SAVE = 'nh-game', SQUAD = [0, 1, 2, 4, 5, 6]; // 各通緝等級的追緝車數
const COL = { race: [1, 0.16, 0.36], delivery: [0.08, 0.85, 0.95], drift: [0.75, 0.25, 1], chase: [1, 0.42, 0.06], check: [1, 0.85, 0.05], way: [0.1, 1, 0.55], story: [1, 0.85, 0.05], walk: [0.45, 1, 0.12] };
const POLICE = () => { const i = TYPES.findIndex((t) => t.name === 'police'); return i < 0 ? 1 : i; };
export const fmtTime = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(2).padStart(5, '0')}`; };

// ---------- 任務資料：節點座標以 M 為 1（離中心第 6 條街），大於 1 就是外圈 ----------
const M = 6;
// at: [節點 x 比例, 節點 z 比例, 沿 z=0 / 沿 x=1, 方向]；lock：需要的聲望等級；soft：逾時只扣酬勞；hot：取貨後引來警方，甩開才能交貨
const DEF = [
  { id: 'r1', type: 'race', name: '霓虹環線', desc: '繞街區一圈。輸的人請全場吃麵。', at: [-0.25, -0.5, 1, 1], pts: [[0.5, -0.5], [0.5, 0], [0, 0], [0, 0.25], [-0.5, 0.25], [-0.5, -0.5]], reward: 900, skill: 31 },
  { id: 'r2', type: 'race', name: '貨運直線', desc: '橫貫全城的貨運大道，油門踩到底就對了。', at: [-1, 0.75, 1, 1], pts: [[-0.5, 0.75], [0, 0.75], [0.5, 0.75], [1, 0.75]], reward: 700, skill: 38 },
  { id: 'r3', type: 'race', name: '之字刀鋒', desc: '六個直角彎，煞車比引擎重要。', at: [0.25, 1, 0, -1], pts: [[0.25, 0.5], [0.5, 0.5], [0.5, 0], [0.75, 0], [0.75, -0.5], [1, -0.5], [1, -1]], reward: 1200, skill: 33 },
  { id: 'r4', type: 'race', name: '中軸折返', desc: '衝到城市盡頭再殺回來，保全公司不會喜歡。', at: [0, 0.25, 0, -1], pts: [[0, -0.5], [0, -1], [0.5, -1], [0.5, -0.25], [0, -0.25], [0, 0.25]], reward: 1300, skill: 35 },
  { id: 'r5', type: 'race', name: '外環狂飆', desc: '整座城市的外環，一圈定生死。', at: [-0.25, -1, 1, 1], pts: [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [-0.25, -1]], reward: 2800, skill: 40, lock: 4 },
  { id: 'd1', type: 'delivery', name: '熱湯快遞', desc: '一碗拉麵，湯灑了就不算數。', at: [0.5, 0.25, 0, 1], pts: [[-0.25, 0.75]], reward: 450, pace: 21 },
  { id: 'd2', type: 'delivery', name: '義眼急件', desc: '診所等著開刀。遲到還是收，只是酬勞減半。', at: [-0.75, 0, 1, 1], pts: [[0.75, -0.75]], reward: 700, pace: 25, soft: true },
  { id: 'd3', type: 'delivery', name: '三處夜宵', desc: '三個客人，三種脾氣，一個時限。', at: [0, 0.5, 1, -1], pts: [[-0.75, 0.5], [-0.75, -0.25], [0.25, -0.5]], reward: 950, pace: 22 },
  { id: 'd4', type: 'delivery', name: '冷藏記憶', desc: '一箱凍存的回憶，逾時就會融化。', at: [0.75, 1, 1, -1], pts: [[-1, -0.5]], reward: 1100, pace: 25 },
  { id: 'd5', type: 'delivery', name: '原型電池', desc: '去停車場接走不屬於你的東西，甩掉追兵再交貨。', at: [-1, 0.25, 0, 1], pts: [[-0.5, 0.75], [0.5, 0.5]], reward: 1600, hot: 2 },
  { id: 'd6', type: 'delivery', name: '五點黑箱', desc: '別問裡面是什麼。五個點，別回頭。', at: [1, -0.25, 0, 1], pts: [[0.5, 1], [0, 0.5], [-0.5, 1], [-1, 0.5], [-0.25, 0]], reward: 1800, pace: 23 },
  { id: 'r6', type: 'race', name: '上天入地', desc: '先飆上天際快速道路，再鑽進深層隧道。', at: [-0.3333, 1, 1, -1], pts: [[-0.6667, 1], { w: 'sky', s: 420 }, { w: 'sky', s: 1080 }, [0.6667, -0.6667], { w: 'low', s: 560 }, [-0.3333, 0.1667]], reward: 2000, skill: 38 },
  { id: 'r7', type: 'race', name: '斜街亂舞', desc: '風箏大道、月牙街，全是彎。', at: [0.8333, 1, 0, -1], pts: [{ w: 'moon', s: 300 }, [0.1667, 0.8333], [0.3333, 0.3333], [0.8333, 0.5], { w: 'kite', s: 260 }, [0.3333, 0.1667]], reward: 1700, skill: 33 },
  { id: 'r8', type: 'race', name: '環城極速', desc: '七公里環城快速道路，從頭到尾不用煞車。', at: [-0.1667, 1.3333, 1, 1], pts: [{ w: 'ring', s: 300 }, { w: 'ring', s: 1450 }, { w: 'ring', s: 2700 }, { w: 'ring', s: 3500 }, { w: 'ring', s: 4600 }, { w: 'ring', s: 5800 }, { w: 'ring', s: 6850 }], reward: 3400, skill: 47, lock: 5 },
  { id: 'd8', type: 'delivery', name: '屋頂交車', desc: '沿尖塔螺旋停車場一路繞上屋頂。', at: [0, -0.5, 0, 1], pts: [{ w: 'spire', s: 540 }], reward: 900, pace: 11 },
  { id: 'd9', type: 'delivery', name: '井底取件', desc: '霓虹井底下有人等你，拿了就上來。', at: [-0.3333, 0, 0, 1], pts: [{ w: 'well', s: 350 }, [-0.3333, 0.5]], reward: 1100, pace: 11 },
  { id: 'd7', type: 'delivery', name: '地下市集', desc: '貨要送到地底大廳，再從另一頭鑽出來。', at: [-1, 0, 0, -1], pts: [{ w: 'deep', s: 580 }, [0.5, 0.8333]], reward: 1300, pace: 24 },
  { id: 'f1', type: 'drift', name: '雨夜橫移', desc: '濕地是朋友。60 秒內甩出分數。', at: [0.25, -0.25, 0, 1], target: 2200, limit: 60, reward: 500 },
  { id: 'f2', type: 'drift', name: '十字刻痕', desc: '在路口寫下你的名字。', at: [-0.5, -0.75, 1, 1], target: 4500, limit: 75, reward: 900 },
  { id: 'f3', type: 'drift', name: '鐵鏽芭蕾', desc: '碼頭工人會打分數，而且很嚴格。', at: [-0.75, 1, 1, 1], target: 6000, limit: 90, reward: 1900, lock: 3 },
  { id: 'c1', type: 'chase', name: '甩掉巡邏', desc: '有人報了你的車牌。讓他們找不到。', at: [0.5, -0.75, 0, -1], heat: 2, reward: 800 },
  { id: 'c2', type: 'chase', name: '誘餌行動', desc: '把警力全引開，我們的人才好辦事。', at: [1, 0.25, 0, 1], heat: 3, reward: 1400 },
  { id: 'c3', type: 'chase', name: '全城通緝', desc: '五星通緝，特勤隊出動。能回來就算傳說。', at: [-0.25, 0.25, 0, -1], heat: 5, reward: 4000, lock: 6 },
];
const TYPE_NAME = { race: '街頭競速', delivery: '限時快遞', drift: '甩尾挑戰', chase: '警匪追逐', walk: '步行委託' };

// ---------- 沿街道格線尋路 ----------
class Grid {
  constructor(P, N) { this.P = P; this.N = N; }
  snap(x, z) { // 投影到最近的道路中心線，回傳所在路段兩端的路口
    const { P, N } = this, L = P * N; x = clamp(x, -L, L); z = clamp(z, -L, L); const i = clamp(Math.round(x / P), -N, N), j = clamp(Math.round(z / P), -N, N), dx = Math.abs(x - i * P), dz = Math.abs(z - j * P);
    if (dx < 14 && dz < 14) return { p: [i * P, j * P], n: [[i, j]] };
    const alongZ = dx <= dz, a = clamp(Math.floor((alongZ ? z : x) / P), -N, N - 1); return { p: alongZ ? [i * P, z] : [x, j * P], n: alongZ ? [[i, a], [i, a + 1]] : [[a, j], [a + 1, j]] };
  }
  /** 回傳 [{x,z}…]，由起點沿路到終點；yaw 用來避免一開始就要求迴轉 */
  path(ax, az, bx, bz, yaw) {
    const P = this.P, A = this.snap(ax, az), B = this.snap(bx, bz), same = A.n.length === 2 && B.n.length === 2 && String(A.n) === String(B.n); let out;
    if (same) out = [A.p, B.p];
    else {
      let best = Infinity, sel = null; const fx = Math.sin(yaw ?? 0), fz = Math.cos(yaw ?? 0);
      for (const a of A.n) for (const b of B.n) for (const first of [0, 1]) { // first=1：先走 z 再走 x
        const x = a[0] * P, z = a[1] * P, dx = b[0] - a[0], dz = b[1] - a[1]; if (first && (!dx || !dz)) continue;
        const la = hyp(x - A.p[0], z - A.p[1]); let c = la + (Math.abs(dx) + Math.abs(dz)) * P + hyp(b[0] * P - B.p[0], b[1] * P - B.p[1]);
        if (yaw !== undefined) { const s = la > 1 ? [(x - A.p[0]) / la, (z - A.p[1]) / la] : first || !dx ? [0, Math.sign(dz)] : [Math.sign(dx), 0], f = s[0] * fx + s[1] * fz; c += f < -0.4 ? 70 : f > 0.7 ? -5 : 0; }
        if (la > 1 && dx && dz && first !== (Math.abs(x - A.p[0]) > 1 ? 0 : 1)) c += 4; // 少一個彎優先
        if (c < best) { best = c; sel = [a, b, first]; }
      }
      const [a, b, first] = sel, mid = first ? [a[0], b[1]] : [b[0], a[1]]; out = [A.p, [a[0] * P, a[1] * P], [mid[0] * P, mid[1] * P], [b[0] * P, b[1] * P], B.p];
    }
    const r = [{ x: ax, z: az }], put = (x, z) => { const l = r[r.length - 1], k = r[r.length - 2]; if (hyp(l.x - x, l.z - z) < 0.5) return; if (k && Math.abs((l.x - k.x) * (z - l.z) - (l.z - k.z) * (x - l.x)) < 1e-3 && (l.x - k.x) * (x - l.x) + (l.z - k.z) * (z - l.z) > 0) { l.x = x; l.z = z; return; } r.push({ x, z }); };
    for (const [x, z] of out) put(x, z); put(bx, bz); return r;
  }
}
const pathLen = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += hyp(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return s; };

// ---------- AI 駕駛：警車與對手共用 ----------
export class Driver extends Agent {
  constructor(R, kind, col) { super(R, kind); this.col = col; this.path = null; this.seg = 0; this.off = 4; this.stuckT = 0; this.back = 0; }
  setPath(p) { this.path = p; this.seg = 0; }
  /** p[k] 是匝道口而且要迴轉：得先開過頭，不能從匝道底下鑽 */
  flip(k) { const p = this.path, a = p[k - 1], b = p[k], e = p[k + 1]; if (!a || !e || !b.w || !a.w === !e.w) return false; const ux = b.x - a.x, uz = b.z - a.z, vx = e.x - b.x, vz = e.z - b.z; return ux * vx + uz * vz < -0.5 * hyp(ux, uz) * hyp(vx, vz); }
  aim(look) { // 沿路徑往前看 look 公尺，靠右偏移 off；同時回傳到下一個彎的距離
    const p = this.path, len = (i) => hyp(p[i + 1].x - p[i].x, p[i + 1].z - p[i].z) || 1e-6; let i = Math.min(this.seg, p.length - 2), l, t;
    for (; ;) { const a = p[i], b = p[i + 1]; l = len(i); t = ((this.x - a.x) * (b.x - a.x) + (this.z - a.z) * (b.z - a.z)) / l; if (t > (this.flip(i + 1) ? l + 9 : l - 5) && i < p.length - 2) i++; else break; } this.seg = i; if (p[i].w && p[i + 1].w && !this.on && !this.near) { const o = around(this.x, this.z).find((q) => q.id === p[i].w && !q.end && Math.abs(q.lat) < 15 && Math.abs(q.h) > 1); if (o) { this.on = { id: o.id, i: o.i }; this.x = o.w.S[o.i].x; this.z = o.w.S[o.i].z; this.y = o.h; } } // 沒切進匝道又離玩家很遠：直接擺回路上
    let c = i, s = Math.max(0, t), rem = l - s, d = look, turn = rem; for (let k = i + 1; ; k++) { if (k >= p.length - 1 || k > i + 30) { turn = 1e9; break; } const a = p[k - 1], b = p[k], e = p[k + 1]; if (((b.x - a.x) * (e.x - b.x) + (b.z - a.z) * (e.z - b.z)) / (len(k - 1) * len(k)) < 0.9) break; turn += len(k); } // 高架上的小折角不算彎 while (d > rem && c < p.length - 2 && !this.flip(c + 1)) { d -= rem; c++; s = 0; rem = len(c); }
    const A = p[c], B = p[c + 1], L = len(c), ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, past = this.flip(c + 1), back = this.flip(c), q = Math.min(s + d, past ? L + 16 : L); const up = (past && !A.w) || (back && !B.w) ? 0 : A.w || B.w || p[c + 2]?.w || p[c + 3]?.w, off = up ? Math.min(this.off, 2.8) : this.off, X = A.x + ux * q - uz * off, Z = A.z + uz * q + ux * off; /* 接近匝道先靠內，才對得準入口 */ if (up && (B.w || A.w)) return { x: X, z: Z, turn }; const o = detour(X, Z); return { x: o[0], z: o[1], turn }; // 地面上遇到匝道走外側
  }
  /** 座標一旦變成無效值就退回上一個正常位置重新找路，不讓一輛車拖垮整個模擬 */
  sane() { if (Number.isFinite(this.x + this.z + this.yaw + this.v + this.ox + this.oz + (this.vox || 0) + (this.voz || 0))) { this.ok = [this.x, this.z, this.yaw]; return; } const [x, z, yaw] = this.ok || [0, 0, 0]; Object.assign(this, { x, z, yaw, v: 0, ox: 0, oz: 0, oy: 0, vox: 0, voz: 0, voy: 0, on: null, w: null, turn: null, y: undefined, pitch: 0, path: null, goal: null }); }
  settle(dt) { this.sane(); this.x += this.ox + this.vox * dt; this.z += this.oz + this.voz * dt; this.yaw = wrap(this.yaw + this.oy + (this.voy || 0) * dt); this.ox = this.oz = this.oy = 0; const k = Math.exp(-dt * 3.2); this.vox *= k; this.voz *= k; this.voy = (this.voy || 0) * k; } // 吸收撞擊位移
  walls(dt, solids) { let bump = false; this.w = null; const way = ride(this); this.y = way ? way.h : undefined; this.pitch = way ? -Math.atan(way.k * (Math.sin(this.yaw) * way.tx + Math.cos(this.yaw) * way.tz)) : 0; for (const o of [1.3, 0, -1.3]) { const h = this.on && !way?.w.flat ? rails(this.on, this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o, 1) : solids.push(this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o, 1.0); if (h) { this.x += h.nx * h.d; this.z += h.nz * h.d; const vn = (Math.sin(this.yaw) * h.nx + Math.cos(this.yaw) * h.nz) * this.v; if (vn < 0) this.v *= Math.max(0.2, 1 + vn / Math.max(8, Math.abs(this.v)) * 0.8 * Math.min(1, dt * 30)); bump = true; } } return bump; }
  drive(dt, ax, az, vmax, solids, traffic) { this.free = true; // 離開了車流的軌道，要重新安排位置才能恢復巡邏
    this.settle(dt); let d = wrap(Math.atan2(ax - this.x, az - this.z) - this.yaw), want = vmax * (1 - 0.72 * Math.min(1, Math.abs(d) / 1.1)); if (this.back > 0) { this.back -= dt; want = -6; d = -d; }
    const dv = want - this.v; this.v += clamp(dv * 3, -26, 15) * dt; this.brake += ((dv < -2 ? 1 : 0) - this.brake) * Math.min(1, dt * 8);
    const rate = Math.min(2.4, 24 / Math.max(6, Math.abs(this.v))) * clamp(Math.abs(this.v) / 4, 0, 1); this.yaw = wrap(this.yaw + clamp(d * 4.5, -rate, rate) * dt);
    this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt;
    for (const c of traffic) { if (c === this) continue; const dx = c.x + c.ox - this.x, dz = c.z + c.oz - this.z; if (Math.abs(dx) + Math.abs(dz) > 6 || Math.abs((c.y || 0) - (this.y || 0)) > 2.5) continue; const l = hyp(dx, dz); if (l > 3.3 || l < 1e-3) continue; const o = 3.3 - l, nx = dx / l, nz = dz / l; c.ox += nx * o * 0.6; c.oz += nz * o * 0.6; this.x -= nx * o * 0.4; this.z -= nz * o * 0.4; c.vox += nx * Math.abs(this.v) * 0.12; c.voz += nz * Math.abs(this.v) * 0.12; this.v *= Math.exp(-dt * 2.5); }
    const bump = this.walls(dt, solids); this.stuckT = Math.abs(this.v) < 1.6 && vmax > 4 && this.back <= 0 ? this.stuckT + dt : bump ? this.stuckT : Math.max(0, this.stuckT - dt); if (this.stuckT > 1.4) { this.stuckT = 0; this.back = 1.1; }
  }
  follow(dt, vmax, solids, traffic, corner = 13.5) { { const p = traffic.pl; this.near = p && hyp(p.x - this.x, p.z - this.z) < 90; } const a = this.aim(8 + Math.abs(this.v) * 0.34); let v = vmax; if (a.turn < 1e8) v = Math.min(v, Math.sqrt(corner * corner + 26 * Math.max(0, a.turn - 9))); this.drive(dt, a.x, a.z, v, solids, traffic); return a; }
}
let copId = 0;
class Cop extends Driver {
  constructor(R, kind) { super(R, kind, [0.035, 0.045, 0.075]); this.id = copId++; this.siren = false; this.chasing = false; this.leave = 0; this.block = 0; this.see = false; this.rt = 0; this.side = R.pick([-1, 1]); this.vmax = 12; this.mass = 1; }
  promote() { this.elite = true; this.mass = 1.8; this.col = [0.012, 0.012, 0.014]; } // 特勤隊：更快、更重
}

export class Game {
  constructor({ pl, tr, solids, P, N, store }) {
    Object.assign(this, { pl, tr, solids, P, N, store }); this.R = rng(4242); this.grid = new Grid(P, N); this.L = P * N; this.onEvent = () => {};
    this.rest = 6; /* 讀檔後先讓玩家看清楚在哪裡 */ this.data = { money: 500, rep: 0, best: {}, up: { engine: 0, grip: 0, nitro: 0, armor: 0 } };
    try { const s = JSON.parse(store?.get(SAVE) || 'null'), D = this.data, n = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d); if (s && typeof s === 'object') { D.money = n(s.money, 500); D.rep = n(s.rep, 0); for (const k in s.best || {}) if (Number.isFinite(s.best[k])) D.best[k] = s.best[k]; for (const k in D.up) D.up[k] = clamp(Math.round(n(s.up?.[k], 0)), 0, 5); D.story = s.story; D.stunts = s.stunts; } } catch { /* 存檔毀損就重新開始 */ }
    this.rep = new Rep(this); /* 改裝價格與車輛倍率會用到 */ this.shop = [['engine', '引擎調校', '加速與極速提升', 800], ['grip', '軟質胎', '過彎抓地力提升', 700], ['nitro', '氮氣瓶組', '氮氣更耐用、恢復更快', 600], ['armor', '複合裝甲', '碰撞損傷降低', 650]].map(([id, name, desc, base]) => ({ id, name, desc, base, price: 0, level: 0, max: 5 })); this.applyUpgrades();
    this.used = []; this.missions = DEF.map((d) => this.place(d));
    this.state = { money: 0, rep: 0, level: 1, mode: null, title: '', objective: '', timeLeft: null, elapsed: null, score: null, combo: 1, progress: null, heat: 0, near: null, target: null, distance: null, health: 1, place: null, racers: null, countdown: 0, type: null, repNext: 0, wanted: null };
    this.markers = []; this.nav = null; this.route = []; this.walk = new Walk(); this.cops = []; this.rivals = []; this.way = null; this.cur = null; this.heatP = 0; this.lost = 0; this.bust = 0; this.health = 1; this.heal = 0; this.dead = 0; this.rb = 6; this.known = { x: 0, z: 0 }; this.knownK = 0; this.met = 0; this.rt = 0; this.mt = 0; this.time = 0; this.dr = { cur: 0, t: 0, idle: 0, combo: 1 }; this.nm = new Map(); this.chain = 0; this.chainT = 0; this.traffic = [];
    for (let i = 0; i < 3; i++) this.cops.push(new Cop(rng(900 + i * 17), POLICE())); tr.extra = []; pl.onBump = (imp, car) => this.bump(imp, car); this.dispatch = new Dispatch(this, store); this.stunts = new Stunts(this); this.gigs = new Gigs(this); this.beats = new Beats(this); this.meet = new Meet(this); this.shards = new Shards(this, store); this.school = new School(this); this.story = new Story(this); /* 主線一定要最後：有進度的存檔會立刻設導航點，用到前面兩個 */ if (this.story.s.f.gift) this.applyUpgrades(); this.publish();
  }

  // ---------- 位置 ----------
  node(f) { const N = this.N; return [clamp(Math.round(f[0] * M), -N, N), clamp(Math.round(f[1] * M), -N, N)]; }
  clear(x, z, r) { return !this.solids.inside(x, z, r) && !this.tr.parked.some((c) => hyp(c.x - x, c.z - z) < r + 3); }
  place(d) {
    const [i, j] = this.node(d.at), axis = d.at[2], P = this.P, N = this.N, k = axis ? j : i, n = axis ? i : j; let dir = d.at[3]; if (Math.abs(n + dir) > N) dir = -dir;
    let x = 0, z = 0, ok = false; for (const lane of [4, 5, 3]) { for (const s of [45, 52, 38, 60, 32, 68, 76, 84]) { const run = n * P + dir * s; x = axis ? run : k * P - dir * lane; z = axis ? k * P + dir * lane : run; if (this.clear(x, z, 3) && !this.used.some((u) => hyp(u[0] - x, u[1] - z) < 35)) { ok = true; break; } } if (ok) break; }
    this.used.push([x, z]); const pts = (d.pts || []).map((f) => { if (f.w) { const q = at(f.w, f.s, 0); return { x: q.x, z: q.z, y: q.y, w: f.w, s: f.s }; } const [a, b] = this.node(f); return { x: a * P, z: b * P }; });
    return { ...d, typeName: TYPE_NAME[d.type], x, z, yaw: axis ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI, pts, best: this.data.best[d.id] ?? null };
  }
  /** 斜街和棋盤馬路重疊的地方（路口、兩端併入的那一段）：在這裡不必沿著斜街開到底才能離開 */
  merged(q, o) { if (!BY[q.id].flat) return false; const P = this.P, i = Math.round(o.x / P), j = Math.round(o.z / P); return (Math.abs(o.x - i * P) < halfW(i) + 1 && Math.abs(i) <= this.N) || (Math.abs(o.z - j * P) < halfW(j) + 1 && Math.abs(j) <= this.N); }
  /** 導航路徑：起點、終點都可能在高架或隧道裡；via 為真時會比較走立體道路是不是更近 */
  go(a, b, via = true) {
    const G = this.grid, onway = (o) => (o.w ? { id: o.w, s: o.s } : o.on ? probe(o.on, o.x, o.z) : null), A = onway(a), B = onway(b); if (A && B && A.id === B.id) return slice(A.id, A.s, B.s);
    const ends = (o, q, out) => (q ? (q.w?.dead || BY[q.id].dead ? [0] : [0, 1]).map((e) => { const L = BY[q.id].L, s1 = e ? L : 0, d = e ? 1 : -1, r = slice(q.id, q.s, s1), t = at(q.id, q.s), f = out && a.yaw !== undefined ? (Math.sin(a.yaw) * t.tx + Math.cos(a.yaw) * t.tz) * d : 1; return { ...r[r.length - 1], pts: out ? r : r.reverse(), len: Math.abs(s1 - q.s) + (f < 0 ? 90 : 0) }; }) : []).concat(!q || this.merged(q, o) ? [{ x: o.x, z: o.z, pts: [], len: 0, off: true }] : []);
    let best = Infinity, sel = null; const leg = (x, y, yaw) => G.path(x.x, x.z, y.x, y.z, yaw), take = (len, l) => { if (len < best) { best = len; sel = l; } };
    for (const x of ends(a, A, true)) for (const y of ends(b, B, false)) {
      const yaw = x.off ? a.yaw : undefined, base = x.len + y.len, g = leg(x, y, yaw); take(base + pathLen(g), [x.pts, g, y.pts]); if (!via || hyp(x.x - y.x, x.z - y.z) < 260) continue;
      for (const w of WAYS) { if (w.dead || w.id === A?.id || w.id === B?.id) continue; for (const e of [0, 1]) { const s = w.S[e ? w.n : 0], t = w.S[e ? 0 : w.n]; if (base + w.L + hyp(x.x - s.x, x.z - s.z) + hyp(y.x - t.x, y.z - t.z) + 40 > best) continue; const g1 = leg(x, s, yaw), g2 = leg(t, y); take(base + w.L + pathLen(g1) + pathLen(g2) + 40, [x.pts, g1, slice(w.id, e ? w.L : 0, e ? 0 : w.L), g2, y.pts]); } }
    }
    const out = []; for (const l of sel) for (const q of l) { const e = out[out.length - 1]; if (e && hyp(e.x - q.x, e.z - q.z) < 0.5) { if (q.w) e.w = q.w; continue; } out.push({ ...q }); } return via ? this.square(out, a) : out;
  }
  /** 匝道口在你背後那一側時，本來要開過頭再迴轉、還得擠過路中間的缺口：改從旁邊的街繞過去，正面開進匝道（多不到 330 公尺才繞） */
  square(r, a) {
    const P = this.P, N = this.N, turn = (o, q, e) => { const ux = q.x - o.x, uz = q.z - o.z, vx = e.x - q.x, vz = e.z - q.z; return (ux * vx + uz * vz) / ((hyp(ux, uz) || 1) * (hyp(vx, vz) || 1)); };
    for (let k = 1; k < r.length - 1; k++) {
      { const o = r[k - 1], c = r[k], z = r[k + 1]; if (!o.w && c.w && z.w && turn(o, c, z) < -0.8) { const ax = Math.abs(c.x - o.x) > Math.abs(c.z - o.z), d = Math.sign(ax ? c.x - o.x : c.z - o.z), f = d > 0 ? Math.ceil : Math.floor, n = ax ? { x: f(c.x / P) * P, z: c.z } : { x: c.x, z: f(c.z / P) * P }; if (hyp(n.x - c.x, n.z - c.z) < 45 && Math.abs(ax ? n.x : n.z) <= N * P) r.splice(k, 0, n); } } /* 在洞口原地調頭的：先補上前面那個路口 */
      const q = r[k], e = r[k + 1]; if (r[k - 1].w || q.w || !e.w || turn(r[k - 1], q, e) > -0.8) continue; const i = Math.round(q.x / P), j = Math.round(q.z / P); if (hyp(q.x - i * P, q.z - j * P) > 6) continue; let from = k - 1; while (from > 0 && !r[from - 1].w) from--; const o = r[from], old = pathLen(r.slice(from, k + 1)), ax = Math.abs(e.x - q.x) > Math.abs(e.z - q.z); let best = null, bl = old + 330;
      const sx = ax ? Math.sign(q.x - r[k - 1].x) : 0, sz = ax ? 0 : Math.sign(q.z - r[k - 1].z), yaw = from === 0 ? a.yaw : undefined; for (const d of [-1, 1]) {
        const n = [i + (ax ? 0 : d), j + (ax ? d : 0)], c1 = [n[0] - sx, n[1] - sz]; if (Math.abs(n[0]) > N || Math.abs(n[1]) > N) continue; const G = this.grid; // 兩種繞法：直接去旁邊的路口，或提前一條街就先轉出去
        for (const g of [G.path(o.x, o.z, n[0] * P, n[1] * P, yaw), Math.abs(c1[0]) > N || Math.abs(c1[1]) > N ? null : [...G.path(o.x, o.z, c1[0] * P, c1[1] * P, yaw), { x: n[0] * P, z: n[1] * P }]]) {
          if (!g) continue; const m = g.length, u = g.filter((c, t) => !t || hyp(c.x - g[t - 1].x, c.z - g[t - 1].z) > 0.5); if (u.some((c, t) => t && !(t === 1 && hyp(c.x - u[0].x, c.z - u[0].z) < 15) /* 起點對齊到路口的那一小段不算 */ && (turn(u[t - 1], c, u[t + 1] || q) < -0.8 || hyp(c.x - q.x, c.z - q.z) < 8))) continue; const l = pathLen(u) + P; if (m && l < bl) { bl = l; best = u; }
        } }
      if (best) { r.splice(from, k - from, ...best.map((c, t) => (t ? { ...c } : { ...o }))); k = from + best.length; }
    } return r;
  }
  dist(q) { const p = this.pl; return hyp(q.x - p.x, q.z - p.z) + (Math.abs((q.y || 0) - p.y) > 3 ? 60 : 0); } // 不同層就算遠
  sight(c, max) { const p = this.pl, dx = p.x - c.x, dz = p.z - c.z, d = hyp(dx, dz); if (this.sky?.up && p.y > 4) return d < Math.min(max, 75) && p.y < 130; /* 飛在頭上：抬頭就看得到，要拉高或飛遠才甩得掉 */ if (d > max || Math.abs((c.y || 0) - p.y) > 3.2) return false; if (c.on && p.on) return c.on.id === p.on.id && d < 85; const n = Math.ceil(d / 5); for (let i = 1; i < n; i++) if (this.solids.inside(c.x + dx * i / n, c.z + dz * i / n, 0)) return false; return true; }

  // ---------- 經濟 ----------
  emit(type, data = {}) { try { this.onEvent(type, data); this.story?.on(type, data); } catch (e) { console.error(e); } }
  persist() { this.store?.set(SAVE, JSON.stringify(this.data)); }
  pay(n, reason) { n = Math.round(n); if (!n) return; this.data.money = Math.max(0, this.data.money + n); this.persist(); this.emit('money', { delta: n, total: this.data.money, reason, text: `${n > 0 ? '+' : '−'}$${Math.abs(n).toLocaleString()}` }); }
  static level(rep) { return levelOf(rep); }
  addRep(n) { const a = Game.level(this.data.rep); this.data.rep += Math.round(n); const b = Game.level(this.data.rep); if (b > a) { this.pay(b * 150, '升級獎金'); this.rep.sync(); } this.persist(); }
  applyUpgrades() { const u = this.data.up; for (const s of this.shop) { s.level = u[s.id]; s.price = s.level >= s.max || (!s.level && this.story?.s.f.gift) /* 阿樺送的第一次 */ ? 0 : Math.round(Math.round(s.base * Math.pow(1.7, s.level) / 50) * 5 * this.rep.price) * 10; } this.pl.mul = { engine: 1 + u.engine * 0.07, top: 1 + u.engine * 0.03, grip: 1 + u.grip * 0.07, nitro: 1 + u.nitro * 0.18, armor: (1 - u.armor * 0.13) * this.rep.armor, gas: this.rep.gas }; for (const k in this.pl.base) this.pl.mul[k] *= this.pl.base[k]; } // base：車款本身的差異
  /** 爆炸之後：看它燒 → 畫面變黑「拖吊中」→ 車修好、拖吊車開走 → 說明原因與費用 */
  /** 拖吊送回來的車：撞在人行道或正對著牆的話，放回車道上，不要一起步又撞 */
  reset(p) {
    const F = this.gigs?.foot; if (!F?.spot || p.on || Math.abs(p.y || 0) > 1) return; const P = this.P, dx = Math.abs(p.x - Math.round(p.x / P) * P), dz = Math.abs(p.z - Math.round(p.z / P) * P), s = Math.sin(p.yaw), c = Math.cos(p.yaw), road = dx < halfW(Math.round(p.x / P)) - 1 || dz < halfW(Math.round(p.z / P)) - 1;
    if (road && ![4, 8, 12, 16].some((d) => this.solids.inside(p.x + s * d, p.z + c * d, 1.1))) return; const g = F.spot(p); if (g && !g.on && !this.solids.inside(g.x, g.z, 1.2)) Object.assign(p, { x: g.x, z: g.z, yaw: g.yaw, vx: 0, vz: 0, speed: 0 });
  }
  towing(dt, p) {
    p.hold = true; this.heal = 0; this.dead -= dt; if (!this.fixed && this.dead <= FIXED) {
      this.fixed = true; this.health = 1; this.reset(p); this.emit('repaired', { tow: true, text: '' }); const s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = TYPES.findIndex((t) => t.name === 'truck'); if (k >= 0 && !(p.on && !BY[p.on.id].flat)) this.towCar = { x: p.x + s * 9, z: p.z + c * 9, yaw: p.yaw, kind: k, col: [0.62, 0.4, 0.02], v: 0, t: 0, brake: 0 };
    }
    if (this.dead > 0) return; const fee = this.rep.has('tow') ? 0 : Math.min(300, Math.round(this.data.money * 0.08)), H = this.harm || {}; this.dead = 0; p.hold = false; this.harm = null; this.emit('towed', { fee, why: (H.shot || 0) > (H.hit || 0) ? '被警察開槍打壞' : '撞太多次，車子撐不住', text: '' }); this.pay(-fee, '緊急維修');
  }
  /** 修車：依車損收費，錢不夠就有多少收多少；被通緝時不能修 */
  repair(sum = 0) { if (this.heatP >= 1) { this.emit('toast', { text: '被通緝時不能修車' }); return false; } if (this.dead > 0) return false; const fee = Math.min(this.data.money, this.fee(sum)); this.health = 1; this.emit('repaired', { text: fee ? `修好了，費用 $${fee}` : '修好了' }); if (fee) this.pay(-fee, '修車'); return true; }
  fee(sum) { return Math.round((60 * (1 - this.health) + 45 * Math.min(sum, 6)) * this.rep.repair / 10) * 10; }
  buy(id) { const s = this.shop.find((q) => q.id === id); if (!s || s.level >= s.max) return false; if (this.data.money < s.price) { this.emit('toast', { text: `餘額不足，還差 $${(s.price - this.data.money).toLocaleString()}` }); return false; } const p = s.price; this.data.up[id]++; if (!p) { this.story.s.f.gift = 0; if (this.school.errand?.id === 'up') this.school.end('bye'); } this.applyUpgrades(); if (p) this.pay(-p, s.name); else this.persist(); this.emit('toast', { text: `${s.name} 升至 ${s.level} 級` }); this.publish(); return true; }

  // ---------- 任務流程 ----------
  /** 追蹤中的主線：來過電話就自動帶路，不用接受。手上有任務、委託、自己設的導航點，或被通緝時先讓開。跟 book（已接受的委託）分開，所以路上的通報、挑戰照常 */
  get lead() { const S = this.story, m = S?.step; return m && S.live && !S.s.off && !this.cur && !this.book && !this.way && this.heatP < 1 && !(this.dead > 0) && this.missions.includes(m) && !this.rep.locked(m) ? m : null; }
  /** 追蹤或先不追蹤主線；下一段來的時候會自動恢復追蹤 */
  track(on) { const S = this.story, m = S?.step; if (!m || !S.live) return false; if (!on && S.re) { S.unre(); this.plan = null; this.publish(); return true; } S.s.off = !on; if (on) { if (this.book) this.emit('drop'); this.way = this.book = null; if (m.free) { this.rest = 0; this.shy = false; } } this.rt = this.mt = 0; this.plan = null; this.persist(); this.publish(); return true; }
  interact() { if (this.gigs.press()) return true; const n = this.state.near; if (n?.again && this.redo?.id === n.id) return this.restart(); return !!n && n.id === this.gigs.card?.id && !!this.gigs.again(); }
  /** 接受任務，所有種類都一樣：人在起點就直接開始；離得遠就導航過去，到了自動開始。swap：先放棄手上的再接 */
  accept(id, swap) {
    const m = this.missions.find((q) => q.id === id), no = (text) => { this.emit('toast', { text }); return false; }; if (!m || this.dead > 0 || this.book === id || this.cur?.m === m) return false; const why = this.rep.locked(m); if (why) return no(`「${m.name}」${why}，你現在 ${this.rep.level} 級`); if (this.cur && !swap) return no('先完成或放棄手上的任務'); if (this.heatP >= 1 && !(this.cur && swap)) return no('被通緝時不能接任務，先甩開警察'); if (this.cur) this.quit(); else if (this.book) this.emit('drop'); this.redo = null;
    const go = (this.loose(m) || this.dist(m) < 16) && !this.pl.foot && !this.sky?.on && !this.meet.want(id); this.emit('accept', { id, type: m.type, name: m.name, far: !go, story: m.story }); if (m.story) this.story.s.off = false; if (go) return this.begin(id); if (m.story) return this.track(true); this.way = { x: m.x, z: m.z }; this.book = id; this.rt = this.mt = 0; this.publish(); return true;
  }
  begin(id) {
    const m = this.missions.find((q) => q.id === id); if (!m || this.cur) return false; if (this.pl.foot && m.type !== 'walk') { this.emit('toast', { text: '先上車才能開始' }); return false; } this.shy = false; this.way = null; this.book = null; this.dr = { cur: 0, t: 0, idle: 0, combo: 1 };
    const c = this.cur = { m, i: 0, t: 0, score: 0, count: 0, dmg: 0, pts: m.pts, limit: null, late: false, open: m.ways || null, aim: null, way: null, hot: m.hot, tip: hours.tip(m.type) }; this.pos = 1;
    if (m.type === 'race') { c.count = 3; if (m.lend) { this.story.s.f.bike = this.pl.kind === MOTO ? 1 : undefined; c.ask = 45; } /* 先選要騎機車還是開自己的車，選好才倒數 */ this.spawnRivals(m); if (this.rep.friend('dj')) this.pl.boost = 1; }
    if (m.type === 'delivery' && m.pace) { let l = 0, a = m; for (const q of m.pts) { l += pathLen(this.go(a, q, false)); a = q; } c.limit = Math.round(l / m.pace + 8 + (m.story ? m.pts.length * 3 : 3 + (m.pts.length - 1) * 0.5)); /* 中間點不用減速，每點只留半秒；要停的只有終點 */ }
    if (m.type === 'drift' && !m.beats) c.limit = m.limit; if (m.beats) this.beats.start(c); else if (m.type === 'walk') this.gigs.start(c, this.gigs.saved?.id === m.id ? this.gigs.saved.keep : undefined); const K = m.final && this.beats.mark?.id === m.id ? this.beats.mark : null; if (K) { this.beats.mark = null; Object.assign(c, { way: K.way, pts: K.way.pts, hot: K.way.hot, open: null, i: K.i, from: Math.max(1, K.i) }); if (K.heat >= 1 && K.way.hot && K.i) this.setHeat(K.way.hot + 0.05); }
    this.pl.hold = c.count > 0; this.rt = this.mt = 0; this.emit('start', { id, type: m.type, name: m.name, limit: c.limit, text: `${m.typeName}：${m.name}` }); if (c.from || (c.walk && c.line > 1)) this.emit('toast', { text: '從剛剛那一步接著做', ms: 3000 }); if (m.type === 'chase' && !m.beats) this.setHeat(m.heat + 0.05); this.publish(); return true;
  }
  spawnRivals(m) { // 對手排在起點前方，沿檢查點路線行駛
    if (this.mercy(m.id)) this.emit('toast', { text: '對手這次放慢了一點', ms: 3000 }); this.rivals = []; const s = Math.sin(m.yaw), q = Math.cos(m.yaw), cols = [[0.7, 0.02, 0.05], [0.03, 0.4, 0.5], [0.45, 0.45, 0.5]]; let path = null, a = m, yaw = m.yaw;
    for (const t of m.pts) { const r = this.go({ x: a.x, z: a.z, w: a.w, s: a.s, yaw }, t, false); if (r.length > 1) { const e = r[r.length - 1], f = r[r.length - 2]; yaw = Math.atan2(e.x - f.x, e.z - f.z); } path = path ? path.concat(r.slice(1)) : r; a = t; }
    const k = this.grid.snap(m.x, m.z).p; path[0] = { x: k[0], z: k[1] }; path = path.filter((o, i) => !i || hyp(o.x - path[i - 1].x, o.z - path[i - 1].z) > 1); const e = path[path.length - 1], f = path[path.length - 2], l = hyp(e.x - f.x, e.z - f.z); path.push({ x: e.x + (e.x - f.x) / l * 25, z: e.z + (e.z - f.z) / l * 25 });
    const base = hyp(m.x - k[0], m.z - k[1]); for (let i = 0; i < (m.duel ? 1 : 3); i++) { const r = new Driver(rng(70 + i), [7, 10, 11][i], cols[i]), fw = 8 + i * 6, lat = (i % 2 ? 5.5 : 2.6) - base; r.land(); r.x = m.x + s * fw - q * lat; r.z = m.z + q * fw + s * lat; r.yaw = m.yaw; r.v = 0; r.off = i % 2 ? 5.2 : 3; r.cp = 0; r.done = 0; r.skill = m.skill * (1 - i * 0.045) * (1 - 0.07 * this.mercy(m.id)); r.turn = null; r.fresh = true; r.setPath(path); if (m.lend) { r.kind = MOTO; r.mass = 0.5; } r.name = m.duel || ['緋狐', '零式', '白噪'][i]; this.rivals.push(r); }
  }
  /** 放棄或取消：進行中、前往起點途中都用這個。回傳有沒有東西可以放棄 */
  abort() { if (this.cur) { this.quit(); return true; } const T = this.turf?.leave(); if (T) { this.emit('toast', { text: T, ms: 3000 }); this.publish(); return true; } if (this.school.now) { this.school.end('bye'); this.publish(); return true; } if (this.lead) { this.track(false); this.emit('toast', { text: '先不追蹤主線，要繼續時從地圖或主線分頁打開', ms: 3000 }); return true; } if (!this.book) return false; const m = this.missions.find((q) => q.id === this.book); this.clearWaypoint(); this.emit('drop'); this.emit('toast', { text: `已取消：${m?.name ?? '任務'}` }); return true; }
  /** 自己放棄不算失敗：不跳失敗畫面、任務引來的警察一起收隊 */
  quit() { const c = this.cur, m = c.m; if (m.free && !this.story.re) this.story.s.off = true; /* 沒有起點的主線：放棄後先不追蹤，從地圖再按一次就會重來 */ if (m.story) this.shy = true; /* 人還在起點附近，要先離開再回來才會重新開始 */ if (this.beats.mark?.id === m.id) this.beats.mark = null; this.gigs.saved = null; /* 放棄就從頭 */ if (c.walk) { this.gigs.wipe(); this.gigs.retry = null; } this.end(); this.way = this.redo = null; if (this.heatP > 0 && (m.type === 'chase' || c.hot || c.walk)) this.standDown(true); this.emit('fail', { id: m.id, type: m.type, name: m.name, quit: true }); this.publish(); }
  /** 不必先開到起點的主線：本來就沒有起點，或是做到一半失敗、要接著做 */
  loose(m) { return !!m.free || (!!m.story && this.beats.mark?.id === m.id); }
  /** 失敗後重試：直接回到起點重新開始（步行任務由 gigs.again 處理） */
  restart() {
    const R = this.redo, m = R && this.missions.find((q) => q.id === R.id), p = this.pl; if (!m || this.cur || this.dead > 0) return false; if (p.foot) { this.emit('toast', { text: '先上車才能重試' }); return false; } this.redo = null; if (this.heatP > 0) this.standDown(true);
    if (this.loose(m)) { this.health = 1; this.plan = null; this.emit('repaired', {}); return this.begin(m.id); } /* 沒有起點的主線：在原地重來 */ Object.assign(p, { x: m.x, z: m.z, yaw: m.yaw ?? p.yaw, vx: 0, vz: 0, vy: 0, speed: 0, yr: 0, st: 0, dir: 0, dr: 0, slip: 0, on: m.w ? { id: m.w, i: at(m.w, m.s).i } : null, y: m.y || 0 }); this.health = 1; this.plan = null; this.emit('repaired', {}); this.emit('warp'); return this.begin(m.id);
  }
  /** 有任務在身、而且是不能下車的那種 */
  get tied() { const c = this.cur; return !!c && !c.walk && !(c.beat && !c.m.wheels); }
  end() { this.rest = Math.max(this.rest || 0, 8); /* 剛做完或放棄別的事，沒有起點的主線先等一下再開始 */ this.cur = null; this.rivals = []; this.pl.hold = false; this.rt = this.mt = 0; }
  /** 比賽連輸兩次以後對手放慢一點、最後的倒數也多一點；跑完一次就恢復。沒輸過的人難度不變 */
  mercy(id) { return Math.min(4, Math.max(0, (this.losses?.[id] || 0) - 1)); }
  fail(why) { const c = this.cur; if (!c) return; const m = c.m; if (m.type === 'race') (this.losses ||= {})[m.id] = (this.losses[m.id] || 0) + 1; /* 主線從失敗的那一步接著做；放棄才會從頭 */ if (m.story && c.beat && c.n > 0) this.beats.mark = { id: m.id, n: c.n, loud: c.loud, heat: c.heat0 || 0 }; if (m.final && c.way) this.beats.mark = { id: m.id, way: c.way, i: c.i, heat: c.heat0 || 0 }; if (m.story) this.shy = true; if (this.loose(m)) this.rest = 8; if (c.walk) this.gigs.failed(c); else this.redo = { id: m.id, t: 20 }; this.end(); if (this.heatP > 0 && (m.type === 'chase' || c.hot)) this.standDown(true); // 任務引來的警察跟著任務一起結束
    this.emit('fail', { id: m.id, type: m.type, name: m.name, reason: why, text: `任務失敗：${why}` }); }
  complete(factor, value, note) { if (this.cur && this.losses) delete this.losses[this.cur.m.id];
    const m = this.cur.m, tip = this.cur.tip || 0, late = this.cur.late, way = this.cur.way, pos = this.pos, b = m.best, first = b == null, rec = first || (m.type === 'drift' ? value > b : value < b); if (rec) { m.best = value; this.data.best[m.id] = value; }
    const plus = this.rep.pay(m.type) + tip, reward = way ? (this.data.story.ends.includes(way.id) ? 0 : way.reward || 0) : Math.round(m.reward * factor * (first ? 1 : 0.6) * plus / 10) * 10, rep = m.final ? 60 : Math.round(m.reward * factor * (first ? 0.1 : 0.07)); if (!way && plus > 1 && reward) note += `　加成 +${Math.round((plus - 1) * 100)}%${tip ? `（含${TIPS[m.type][1]}）` : ''}`; this.end(); this.emit('complete', { id: m.id, type: m.type, name: m.name, reward: reward || null, way, pos, rep, value, late, record: rec, first, note, text: `${m.name} 完成　${note}${rec && !first ? '　新紀錄' : ''}` }); this.pay(reward, m.name); this.addRep(rep); this.rep.sync(); if (m.boss) this.turf?.beat(m);
  }
  /** 自己設導航點。任務進行中不能設；前往起點途中設，會明講已取消那個任務 */
  free(text) { if (this.cur) { this.emit('toast', { text: '任務進行中，要去別的地方請先放棄任務' }); return false; } if (this.book) { const m = this.missions.find((q) => q.id === this.book); this.book = null; this.emit('drop'); this.emit('toast', { text: `改去導航點，已取消「${m?.name ?? '任務'}」`, ms: 2600 }); } return true; }
  setWaypoint(x, z) { if (!this.free()) return false; const s = this.grid.snap(x, z); this.way = { x: s.p[0], z: s.p[1] }; this.rt = this.mt = 0; this.publish(); return true; }
  clearWaypoint() { this.way = null; this.book = null; this.rt = this.mt = 0; this.publish(); }

  // ---------- 警方 ----------
  need(h) { return (4 + h * 1.4) * this.rep.hide * (this.turf?.here('lotus') ? 0.5 : 1); } // 脫離視線多久才會解除通緝
  setHeat(v) { const cm = this.cur?.m; if (cm?.type === 'race' && !this.cur.hot && v > this.heatP) return; /* 比賽時警察不追你 */ if (cm?.type === 'chase' && v > this.heatP) v = Math.min(v, cm.heat + 0.9); const a = Math.floor(this.heatP); // 追逐任務的星等有上限
    this.heatP = clamp(v, 0, 5.99); const b = Math.floor(this.heatP); const why = this.why; this.why = ''; /* 原因只算當下這一次，不要拿很久以前的來用 */ if (b === a) return; /* 沒有升降就不要通知，警察看著你時每一幀都會進來 */ if (b > a) { if (!a) this.for = why || (this.cur ? '任務的一部分' : '警方盯上你'); } this.emit('heat', { heat: b, up: b > a, text: b > a ? (a ? '' : `因為${this.for}。`) + `通緝等級 ${b}：${['', '警方要求你停車', '警方獲准開火', '警方設置路障', '大批警力出動', '特勤隊出動'][b]}` : b ? `通緝降至 ${b}` : '' }); if (b > a) { if (!a) { this.lost = this.bust = 0; this.rb = 6; this.met = 0; } this.callCops(); } }
  /** 離車子遠時提醒可以叫車；car 沒給就一定提醒 */
  callTip(car) { const F = this.gigs.foot, p = this.pl, d = this.gigs.ui?.dev; if (!F?.own || (car && hyp(car.x - p.x, car.z - p.z) < 60)) return ''; return d === 'touch' ? '，可以點「叫車」' : d === 'pad' ? '，可以按十字鍵下叫車' : '，可以按 X 叫車'; }
  /** why：做了什麼（會寫在通緝提示與逮捕卡片上）；seen=false：沒有警察看到，只累積到快滿，不會憑空被通緝 */
  crime(n, why = '違規', seen = true) { if (this.pl.hold) return; const h0 = this.heatP; this.why = why; if (this.cur?.m.eyes) n *= 0.3; /* 找花店那段不要動不動就被追 */ n *= this.rep.crime; if (this.cur) n *= this.cur.m.type === 'drift' ? 0.25 : 0.5; this.setHeat(seen || h0 >= 1 ? h0 + n : Math.max(h0, Math.min(0.9, h0 + n))); if (h0 < 0.5 && this.heatP >= 0.5 && this.heatP < 1) this.emit('toast', { text: `小心：${why}，再犯就會被警察追`, ms: 2600 }); }
  /** 增援：玩家在高架或隧道裡就從同一條路的後方出現，否則從附近街上來 */
  send(c) { const p = this.pl, q = p.on && probe(p.on, p.x, p.z), w = q?.w, d = q && Math.sin(p.yaw) * q.tx + Math.cos(p.yaw) * q.tz < 0 ? -1 : 1, s = q ? q.s - d * this.R.range(110, 170) : 0; if (!q || s < 20 || s > w.L - 20) { c.place(p.x, p.z, 120, 210); c.w = null; return; } const g = at(w.id, s, -3 * d); c.place(); c.land(); Object.assign(c, { x: g.x, z: g.z, y: g.y, on: { id: w.id, i: g.i }, yaw: Math.atan2(g.tx * d, g.tz * d), fresh: true }); }
  callCops() { // 依通緝等級補足追緝車輛；五星加派特勤隊
    const p = this.pl, h = Math.floor(this.heatP), want = SQUAD[h], dist = (c) => hyp(c.x - p.x, c.z - p.z), pool = () => this.cops.filter((c) => !c.block && !c.wreck); while (pool().length < want) { const c = new Cop(rng((this.R() * 1e6) | 0), POLICE()); c.place(p.x, p.z, 120, 240); this.cops.push(c); }
    pool().sort((a, b) => dist(a) - dist(b)).forEach((c, i) => { if (i >= want || c.chasing) return; if (dist(c) > 240) this.send(c); if (h === 5 && !c.elite && dist(c) > 60) c.promote(); c.chasing = c.siren = true; c.leave = 0; c.turn = null; c.rt = 0; c.path = null; });
  }
  roadblock(dt) { // 三星以上：在玩家前方約 150 公尺橫停警車，兩側留空隙
    const p = this.pl, h = Math.floor(this.heatP); if (h < 3 || (this.rb -= dt) > 0 || hyp(p.vx, p.vz) < 14) return; const s = Math.sin(p.yaw), q = Math.cos(p.yaw), ax = Math.abs(s) > Math.abs(q), dir = Math.sign(ax ? s : q), P = this.P, across = ax ? p.z : p.x, k = Math.round(across / P); if (Math.abs(across - k * P) > halfW(k) || Math.max(Math.abs(s), Math.abs(q)) < 0.94) return;
    let run = (ax ? p.x : p.z) + dir * 150; const n = Math.floor(run / P); run = n * P + clamp(run - n * P, 30, P - 30); if (Math.abs(run) > this.L - 20) return; this.rb = 26 - h * 2; const wide = halfW(k) > 10, sh = this.R.pick([-1, 1]) * (wide ? 2.5 : 1.6); let made = 0;
    for (const o of wide ? [-6.4, 0, 6.4] : [-3, 3]) { const a = k * P + o + sh, x = ax ? run : a, z = ax ? a : run; if (!this.clear(x, z, 2.5)) continue; const c = new Cop(rng((this.R() * 1e6) | 0), POLICE()); c.land(); c.x = x; c.z = z; c.yaw = (ax ? 0 : Math.PI / 2) + this.R.range(-0.25, 0.25); c.v = 0; c.turn = null; c.block = 22; c.siren = true; c.brake = 1; c.mass = 1.3; this.cops.push(c); made++; } if (made) this.emit('toast', { text: '前方設有路障' });
  }
  /** 主線的回收車（beats.js）：用警車的追車邏輯，但不是警察 */
  repo(n) { const p = this.pl, L = [], k = TYPES.findIndex((t) => t.name === 'van'); for (let i = 0; i < n; i++) { const c = new Cop(rng((Math.random() * 1e6) | 0), k < 0 ? POLICE() : k); for (let t = 0; t < 40; t++) { c.place(p.x, p.z, 55, 140); const d = hyp(c.x - p.x, c.z - p.z); if (!c.w && d > 50 && d < 145) break; } /* 一次只抽四十個地點，不一定抽得到附近 */ c.land(); Object.assign(c, { repo: true, chasing: true, siren: false, mass: 1.5, hp: 3.2, col: [0.5, 0.33, 0.02], rt: 0, turn: null, path: null }); this.cops.push(c); L.push(c); } return L; }
  /** 擊毀警車：增援要隔幾秒才到，讓你有機會脫身 */
  downed() { this.wave = Math.max(3.5, 8.5 - Math.floor(this.heatP)); this.addRep(4); this.emit('toast', { text: '擊毀警車' }); }
  /** 追車隊形：後方、兩側、後排；偶爾派一台上來撞。回傳 [x, z, 速度]，null = 直接衝向玩家 */
  slot(c, i, d, sp, top, h) {
    const p = this.pl; if (c.ram > 0 || sp < 8 || d > 34 || h < 1) return null; const a = Math.atan2(p.vx, p.vz), s = Math.sin(a), q = Math.cos(a); if (Math.cos(c.yaw - a) < 0.2) return null; const S = SLOT[i % 6]; let l = S[0]; const at = (k, f) => [p.x + q * k + s * f, p.z - s * k + q * f];
    if (l && (this.solids.inside(...at(l, S[1]), 1.2) || this.solids.inside(...at(l, S[1] + 14), 1.2))) l = 0; const [tx, tz] = at(l, l ? S[1] : Math.min(S[1], -9 - (i % 6) * 3)), e = (tx - c.x) * s + (tz - c.z) * q, [x, z] = at(l, S[1] + 13); return [x + p.vx * 0.15, z + p.vz * 0.15, clamp(sp + e * 0.8, 3, top + 4)];
  }
  /** 巡邏車數量跟著時段走：不夠時從看不到的地方補一輛 */
  patrol(dt) { if (this.heatP >= 1 || (this.pt = (this.pt || 0) - dt) > 0) return; this.pt = 1; const p = this.pl; if (this.cops.filter((c) => !c.block && !c.wreck).length >= hours.beat) return; const c = new Cop(rng((Math.random() * 1e6) | 0), POLICE()); c.place(p.x, p.z, 130, 250); if (!this.sight(c, 260) && !hours.sees(c.x, c.z)) this.cops.push(c); }
  /** 這個任務現在的時段加成；進行中的以開始那一刻為準 */
  tip(m) { return this.cur?.m === m ? this.cur.tip || 0 : hours.tip(m.type); }
  standDown(clear) { const p = this.pl; for (const c of this.cops) { if (c.block) { c.block = 1e-3; c.siren = false; } if (!c.chasing) continue; c.chasing = c.siren = false; if (clear) c.place(p.x, p.z, 150, 260); else { c.leave = 14; const n = this.grid.snap(c.x + (c.x - p.x || 1) * 3, c.z + (c.z - p.z || 1) * 3).n[0]; c.setPath(this.go(c, { x: n[0] * this.P, z: n[1] * this.P }, false)); } } this.heatP = 0; this.bust = this.lost = 0; this.emit('heat', { heat: 0, up: false, text: '' }); }
  police(dt, time) { for (const c of this.cops) c.sane();
    const p = this.pl, h = Math.floor(this.heatP), sp = hyp(p.vx, p.vz), eye = 70 + h * 10; let seen = false, close = 0, idx = 0, rank = 0; const beat = hours.beat, watch = hours.watch; this.roadblock(dt); this.patrol(dt); this.wave = Math.max(0, (this.wave || 0) - dt);
    if (h > 1 && (this.ramT = (this.ramT ?? 5) - dt) <= 0) { this.ramT = this.R.range(5, 9) - h * 0.7; const c = this.cops.filter((q) => q.chasing && !q.wreck && q.see).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (c && hyp(c.x - p.x, c.z - p.z) < 26) c.ram = 1.8; } // 一星只跟車喊停，二星起才會撞
    for (const c of this.cops) {
      if (c.wreck) { c.settle(dt); c.walls(dt, this.solids); const d = hyp(c.x - p.x, c.z - p.z); if (d > 280 || (d > 90 && time - c.wreck > 20)) c.dead = true; continue; }
      const d = hyp(c.x - p.x, c.z - p.z), lvl = Math.abs((c.y || 0) - p.y) < 3; c.rt -= dt; const i = idx++;
      if (c.block) { c.settle(dt); c.walls(dt, this.solids); c.block = Math.max(1e-3, c.block - dt); if (c.rt <= 0) { c.rt = 0.4; c.see = this.sight(c, 80); } if (h && c.see) seen = true; if (d < 10.5 && lvl) close++; if ((c.block <= 1e-3 && (d > 90 || !c.see)) || d > 280) c.dead = true; }
      else if (c.chasing) {
        if (c.w) c.w = null; /* 改由追車邏輯開 */ if ((d > 300 || (p.on && !c.on && d > 150)) && h > 2 && this.lost < 3) { this.send(c); c.turn = null; c.path = null; c.rt = 0; c.v = 18; }
        if (c.rt <= 0) { c.rt = 0.35 + i * 0.03; c.see = this.sight(c, eye); if (!(c.see && d < 60)) { // 看得到（或剛跟丟）就追；跟丟後改往最後目擊點附近的路口搜索
            let q = p; if (this.lost > 1.5) { if (!c.goal || c.goalK !== this.knownK || hyp(c.goal.x - c.x, c.goal.z - c.z) < 14) { const a = Math.round(this.known.x / this.P), b = Math.round(this.known.z / this.P), w = c.goalK === this.knownK ? 2 : 1; c.goal = { x: clamp(a + this.R.int(-w, w), -this.N, this.N) * this.P, z: clamp(b + this.R.int(-w, w), -this.N, this.N) * this.P }; c.goalK = this.knownK; } q = c.goal; }
            c.age = (c.age || 0) + 0.35; if (!c.path || c.path.length < 2 || c.age > 5 || hyp(q.x - c.tx, q.z - c.tz) > 22) { c.age = 0; c.tx = q.x; c.tz = q.z; c.setPath(this.go(c, q, false)); } } else c.path = null; }
        if (c.see) seen = true; const top = Math.min(31 + h * 3, Math.max(d > 70 ? 22 : 17, sp + (d > 70 ? 11 : 4))) + (c.elite ? 4 : 0); // 貼近後只比玩家快一點，留下甩開的機會
        if (c.see && d < 60) { // 直接攔截：瞄準玩家前方，輪流取左右側包夾
          c.ram = Math.max(0, (c.ram || 0) - dt); const n = rank++, F = this.slot(c, n, d, sp, top, h); if (F) { c.drive(dt, F[0], F[1], F[2], this.solids, this.traffic); if (d < 10.5 && lvl) close++; continue; }
          const lead = clamp(d / 45, 0, 0.9), ang = p.yaw + c.side * (d < 16 ? 0.5 : 1.2) * (i % 2 ? 1 : 0.3), r = d > 14 ? 3.2 : 0; c.drive(dt, p.x + p.vx * lead + Math.sin(ang) * r, p.z + p.vz * lead + Math.cos(ang) * r, sp < 4 && d < (n > 2 ? 15 : 8.5) ? 0 : d < 11 ? Math.max(5, sp + 5) : top, this.solids, this.traffic);
        } else if (c.path?.length > 1) c.follow(dt, top, this.solids, this.traffic, 11.5 + h * 0.5 + (c.elite ? 1 : 0));
        if (d < 10.5 && lvl) close++;
      } else if (c.leave > 0) { c.leave -= dt; if (c.path?.length > 1) c.follow(dt, 14, this.solids, this.traffic); if (d > 170 || (c.leave <= 0 && !this.sight(c, 130))) { c.leave = 0; c.place(p.x, p.z, 150, 260); c.vmax = 12; } else c.leave = Math.max(c.leave, 0.5); }
      else if (c.free) { c.leave = 0.5; } // 剛從追逐脫身：先走「離開」流程，看不到之後才重新安排
      else { // 巡邏：看到超速就起念頭
        if (d > 280) { c.place(p.x, p.z, 120, 260); c.vmax = 12; } c.step(dt, time, this.tr.cars, p); if (c.rt <= 0) { c.rt = 0.3; c.see = this.sight(c, 40 + 15 * watch); } if (c.see && sp > 42 - 6 * watch && h === 0) this.crime(dt * 0.45 * watch, '在警車面前超速'); // 白天看得比較遠、容忍度低、反應快
        if (!h && this.cops.length > beat && idx > beat && d > 90 && !c.see && !this.sight(c, 220)) c.dead = true;
      }
    }
    if (this.cops.some((c) => c.dead)) this.cops = this.cops.filter((c) => !c.dead);
    if (h > 0) {
      if (this.met < 20) { this.met = seen ? 99 : this.met + dt; if (!seen) this.lost = 0; } // 第一次照面後才開始計算躲藏時間
      if (seen || this.lost < 1.5) { this.known = { x: p.x, z: p.z }; if (seen && this.lost > 1.5) this.knownK++; } this.lost = seen || this.met < 20 ? 0 : this.lost + dt; if (seen) this.setHeat(this.heatP + dt * 0.006); this.bust = close >= (h >= 3 ? 2 : 1) && sp < 3 && !this.sky?.up && !(this.dead > 0 && this.cur?.tow) ? this.bust + dt * (this.cur?.soft ? 0.5 : 1) : Math.max(0, this.bust - dt * 1.5);
      if (this.bust > this.rep.hold) { const fine = Math.round(Math.min(this.data.money * 0.08, 250 * h) * this.rep.fine); const m = this.cur?.m, free = !!m?.nofine, secs = Math.round(this.rep.hold / (this.cur?.soft ? 0.5 : 1)), why = this.for; this.standDown(true); this.fail('遭到逮捕'); this.emit('busted', { fine: free ? 0 : fine, free, secs, why, name: m ? m.name : '', text: free ? '遭到逮捕' : `遭到逮捕　罰款 $${fine.toLocaleString()}` }); /* 放在任務失敗後面，卡片才不會被蓋掉 */ if (!free) this.pay(-fine, '罰款'); }
      else if (this.lost > this.need(h)) { const bonus = 60 * h * h, c = this.cur; this.standDown(false); this.emit('escaped', { heat: h, bonus, text: `甩開警方　+$${bonus}　聲望 +${10 * h}` }); this.pay(bonus, '甩開警方'); this.addRep(10 * h); if (c?.m.type === 'chase' && !c.beat) this.complete(1, c.t, `耗時 ${fmtTime(c.t)}`); }
      else if (!this.wave && this.cops.filter((c) => c.chasing).length < SQUAD[Math.floor(this.heatP)]) this.callCops();
    } else if (this.heatP > 0) this.heatP = Math.max(0, this.heatP - dt * 0.05);
  }
  bump(imp, car) {
    if (this.pl.foot) return this.pl.foot.hurt(imp); this.dispatch.ram(imp, car);
    if (!(imp > 0.05) || this.dead > 0 || (this.time - (this.lastBump ?? -9) < 0.15 && imp < 0.35)) return; this.lastBump = this.time;
    { const H = (this.harm ||= { hit: 0, shot: 0 }); H.hit += Math.max(0, imp - 0.1) * 0.06; }
    this.health = clamp(this.health - Math.max(0, imp - 0.1) * (this.rivals.includes(car) ? 0.03 : this.cops.includes(car) ? 0.045 : 0.075) * this.pl.mul.armor * (this.cur?.soft ? 0.35 : 1), 0, 1); this.heal = 0; if (this.cur) this.cur.dmg += imp;
    if (imp > 0.15 && this.dr.cur > 0) { const was = this.dr.cur; this.dr.cur *= imp > 0.5 ? 0.25 : 0.5; const d = this.dr, s = Math.round(d.cur); this.stunts.drift(s - s / (imp > 0.5 ? 0.25 : 0.5)); this.dr = { cur: 0, t: 0, idle: 0, combo: 1 }; if (this.cur?.m.type === 'drift') this.cur.score += s; if (was >= 120) this.emit('drift', { score: s, lost: Math.round(was - s), combo: 1, text: '撞到了，甩尾分數變少' }); /* 分數太少就不提，平常撞一下不用跳出來 */ }
    if (!car) return; const t = this.nm.get(car); if (t) t.hit = true;
    if (car.repo) return; /* 主線的回收車：打它不算惹警察 */ if (this.cops.includes(car)) { if (this.heatP < 1 && (car.leave > 0 || hyp(this.pl.vx, this.pl.vz) < 2)) return; /* 正在離開的警車擦到你、或你停著被撞，不算你的 */ if (!car.chasing && !car.block && this.heatP < 1) { this.why = '撞到警車'; this.setHeat(1.2); } else this.crime(imp * 0.04, '撞到警車'); } else if (!this.rivals.includes(car) && imp > 0.12) { const seen = this.cops.some((c) => this.sight(c, 110)); this.crime(imp * (seen ? 0.9 : 0.3), '撞到別人的車', seen); }
  }

  // ---------- 每幀 ----------
  update(dt, time) {
    if (!(dt > 0)) return; this.time = time; this.dispatch.update(dt); if (this.safe && this.dead <= 0) this.health = 1; /* 關掉車輛損毀：完全不會壞 */ const p = this.pl, sp = hyp(p.vx, p.vz), c = this.cur; this.traffic = [...this.tr.cars, ...this.cops, ...this.rivals, ...(this.tr.loose || [])]; this.traffic.pl = p;
    const n = dt > 0.022 ? 2 : 1; for (let i = 0; i < n; i++) { this.police(dt / n, time); this.race(dt / n); } this.tr.extra = [...this.cops, ...this.rivals];
    this.heal += dt; if (this.heal > 6 - this.rep.early && this.heatP < 1) { this.health = Math.min(1, this.health + dt * 0.035 * this.rep.mend); if (this.health >= 1) this.harm = null; } if (this.dead > 0) this.towing(dt, p); if (this.towCar && (this.towCar.t += dt) > 9) this.towCar = null; else if (this.towCar) { const T = this.towCar; T.v = Math.min(16, T.v + dt * (T.t > 0.6 ? 5 : 0)); T.x += Math.sin(T.yaw) * T.v * dt; T.z += Math.cos(T.yaw) * T.v * dt; }
    if (!(this.dead > 0) && this.health <= 0 && !this.safe) { const q = this.cur, keep = q && !q.tow && this.rep.has('tow'); /* 拖吊會員：每個任務有一次不算失敗 */ if (keep) q.tow = true; else { this.fail('車輛損毀'); if (this.heatP >= 1) this.standDown(true); /* 車都炸了就不再追，不要拖吊又罰款 */ } this.dead = TOW; this.fixed = false; p.hold = true; p.vx *= 0.3; p.vz *= 0.3; this.emit('wrecked', { text: keep ? '車輛爆炸，拖吊車馬上到，任務繼續' : '車輛爆炸', ms: keep ? 3000 : undefined }); } // 先爆炸，再看到拖吊
    this.rep.update(dt); this.story.update(dt); this.school.update(dt); this.turf?.update(dt); this.gigs.update(dt, time); this.shards.update(dt); this.beats.update(dt); this.meet.update(dt); this.drifting(dt, sp); this.stunts.update(dt); this.misses(dt, sp); if (this.cur && this.cur === c) this.mission(dt);
    this.rest = Math.max(0, (this.rest || 0) - dt); if (this.book && !this.cur) { const m = this.missions.find((q) => q.id === this.book); if (!m) this.clearWaypoint(); else if (!p.foot && !this.sky?.on && !this.meet.want(m.id) && this.heatP < 1 && !this.dead && this.dist(m) < 15) this.begin(m.id); }
    else if (!this.cur && this.lead && !this.turf?.hot) { const m = this.lead, d = this.dist(m); const at0 = this.loose(m); if (at0 ? !this.rest : d > 45) this.shy = false; if ((at0 ? !this.rest : d < 15) && !this.shy && !p.foot && !this.sky?.on && !this.meet.want(m.id) && ((!this.dispatch.car && !this.stunts.live) || sp < 4)) { if (this.dispatch.car) this.dispatch.clear(); this.stunts.run = this.stunts.live = null; /* 停在起點就是要開始，別的事讓開 */ this.story.tune(m); this.begin(m.id); } } // 主線：開到起點就開始；正在追贓車或計分時不打斷
    else if (this.way && !this.cur && this.dist(this.way) < 14) { this.way = null; this.emit('toast', { text: '已抵達標記地點' }); }
    if (this.redo) { if (this.cur || this.book) this.redo = null; else if (!(this.dead > 0) && (this.redo.t -= dt) <= 0) this.redo = null; }
    this.publish(dt);
  }
  mission(dt) {
    const c = this.cur, m = c.m, p = this.pl; if (c.ask > 0) { const k = this.story.s.f.bike; c.ask = k === undefined ? c.ask : 0; if (k === 1 && p.kind !== MOTO) this.gigs.foot?.lend?.(MOTO, [0.95, 0.62, 0.02]); return; } if (c.count > 0) { const a = Math.ceil(c.count); c.count = Math.max(0, c.count - dt); const b = Math.ceil(c.count); if (!b) p.hold = false; if (b !== a) this.emit('toast', { text: b ? String(b) : '出發！' }); return; } c.t += dt; c.heat0 = this.heatP; if (c.beat) return;
    if (m.type === 'race' || m.type === 'delivery') {
      if (c.open) { const v = hyp(p.vx, p.vz), pick = c.open[c.aim]; for (const o of c.open) if (this.dist(o.pts[0]) > 30) (c.left0 ||= new Set()).add(o);
        /* 選好了就只認那一個，路過別的地方不算；還沒選的話，要離開過再開回來、而且停下來才算 */ const w = pick ? (this.dist(pick.pts[0]) < 12 && (pick.pass?.includes(0) || v < 14) ? pick : null) : c.open.find((o) => c.left0?.has(o) && this.dist(o.pts[0]) < 12 && v < 2); if (!w) return; c.way = w; c.pts = w.pts; c.hot = w.hot; c.open = null; } // 最後一章：開到哪裡就是哪個結局
      const S = c.way || m, race = m.type === 'race', q = c.pts[c.i], hot = c.hot && this.heatP >= 1, last = c.i === c.pts.length - 1, pass = race || !last, by = !last && S.pass?.includes(c.i) && this.dist(c.pts[c.i + 1]) < 20; /* 中間的點開過去就算，多快都行；劇情路過點沒碰到、但已經到下一個，也算過。只有終點要停靠 */ if (by || this.dist(q) < (pass ? 20 : ARRIVE) && (pass || (hyp(p.vx, p.vz) < DOCK && !hot))) {
        c.i++; this.rt = this.mt = 0; if (c.i >= c.pts.length) {
          if (race) { const pos = 1 + this.rivals.filter((o) => o.done).length; this.complete([1, 0.6, 0.35, 0.15][pos - 1], c.t, `第 ${pos} 名　${fmtTime(c.t)}`); }
          else { const f = m.story ? 1 : clamp(1 - c.dmg * 0.12, 0.5, 1), k = c.late ? 0.5 : c.limit ? 1 + (1 - c.t / c.limit) * 0.6 : 1; this.complete(f * k, c.t, (c.late ? '逾時，酬勞減半' : c.limit ? `剩餘 ${(c.limit - c.t).toFixed(1)} 秒` : `耗時 ${fmtTime(c.t)}`) + (f < 0.99 && !m.story ? `　貨損 ${Math.round((1 - f) * 100)}%` : '')); } return; }
        this.emit('checkpoint', { i: c.i, n: c.pts.length, elapsed: c.t, text: race ? `檢查點 ${c.i}/${c.pts.length}　${fmtTime(c.t)}` : S.goals ? S.goals[c.i] : m.hot ? '到手了，追兵已經上路' : `已送達 ${c.i}/${c.pts.length}` }); if (c.hot && c.i === 1) this.setHeat(c.hot + 0.05); }
      if (race && m.duel && this.rivals[0]?.done) return this.fail(`${m.duel}先到了`);
      if (race && this.rivals.every((o) => o.done)) { const l = Math.max(...this.rivals.map((o) => o.done)) + (45 + 15 * this.mercy(m.id)) - c.t; if (c.left == null) this.emit('toast', { text: `對手都到終點了。${45 + 15 * this.mercy(m.id)} 秒內跑完還是算完賽`, ms: 3600 }); c.left = Math.max(0, l); if (l <= 0) return this.fail(`對手到終點後，你沒在 ${45 + 15 * this.mercy(m.id)} 秒內跑完`); }
    }
    if (m.type === 'drift' && c.t < c.limit && c.score + this.dr.cur >= m.target) { this.bank(); if (c.score >= m.target) { const left = c.limit - c.t, s = Math.round(c.score); return this.complete(m.story ? 1 : 1 + 0.6 * left / c.limit, s, `${s.toLocaleString()} 分　剩 ${Math.floor(left)} 秒`); } } /* 分數夠了就結束，不用等時間到；剩越多時間獎金越高 */
    if (!c.limit || c.t < c.limit || c.late) return;
    if (m.type === 'drift') { this.bank(); const s = Math.round(c.score); if (s >= m.target) this.complete(1, s, `${s.toLocaleString()} 分`); else this.fail(`只有 ${s.toLocaleString()} 分`); }
    else if (m.soft) { c.late = true; this.emit('toast', { text: '逾時，酬勞減半' }); } else this.fail('時間到');
  }
  race(dt) {
    const c = this.cur, p = this.pl; if (!this.rivals.length || c?.m.type !== 'race' || c.count > 0) return; const n = c.pts.length, goal = c.pts[Math.min(c.i, n - 1)], mine = c.i * 1e5 - hyp(goal.x - p.x, goal.z - p.z);
    for (const r of this.rivals) { if (r.done) { r.follow(dt, 0, this.solids, this.traffic); continue; } const q = c.pts[r.cp], d = hyp(q.x - r.x, q.z - r.z); r.prog = r.cp * 1e5 - d; const gap = r.cp === c.i ? r.prog - mine : (r.cp - c.i) * 250; // 橡皮筋：領先太多放慢、落後就加速
      r.follow(dt, r.skill * clamp(1 - gap / 1400, 0.8, 1.22), this.solids, this.traffic, p.sim ? 11 : 14.5 /* 擬真：你過彎慢，對手也照現實放慢 */); if (r.kind === MOTO && dt > 0) { r.roll = (r.roll || 0) + (lean(r.v, clamp(wrap(r.yaw - (r.y0 ?? r.yaw)) / dt, -2, 2)) - (r.roll || 0)) * Math.min(1, dt * 6); r.y0 = r.yaw; } if (d < 16 && ++r.cp >= n) r.done = c.t || 0.01; } this.pos = 1 + this.rivals.filter((r) => r.done || r.prog > mine).length;
  }
  drifting(dt, sp) { const p = this.pl, d = this.dr, slip = p.knee > 0.5 ? 8 : p.slip; /* 機車不甩尾，壓低過彎一樣算分 */ if (slip > 3.2 && sp > 9 && p.speed > 3) { d.t += dt; d.idle = 0; d.combo = Math.min(6, 1 + 0.5 * Math.floor(d.t / 1.1)); d.base = (d.base || 0) + Math.min(slip, 16) * sp * 1.1 * dt; const was = d.cur; d.cur = d.base * d.combo; this.stunts.drift(d.cur - was); } /* 底分 × 倍率 ＝ 總分，畫面上就照這樣寫；每 1.1 秒加 0.5，跟以前「每 1.1 秒加 1、逐段累加」的總分差不多 */ else if (d.cur > 0 && (d.idle += dt) > 1.3) this.bank(); }
  bank() { const d = this.dr, k = d.combo, base = Math.round(d.cur / k / 2) * 2, s = Math.round(base * k); /* 底分取偶數，乘出來一定是整數，畫面上的算式才會剛好相等 */ this.dr = { cur: 0, t: 0, idle: 0, combo: 1 }; if (s < 120) return; const m = this.cur?.m.type === 'drift', name = this.pl.low !== undefined && this.pl.kind === 20 ? '壓車' : '甩尾'; const pay = s >= 400 && !m ? Math.round(Math.min(250, s / 25)) : 0; if (m) this.cur.score += s; this.emit('drift', { score: s, combo: k, name, base, pay, text: `${name} ${s.toLocaleString()}${k > 1 ? ` ×${k}` : ''}` }); if (s >= 400) { if (pay) this.pay(pay, name); this.addRep(Math.min(12, s / 400)); } }
  misses(dt, sp) { // 高速貼近車流而沒撞上
    const p = this.pl; if (this.chainT > 0 && (this.chainT -= dt) <= 0) this.chain = 0;
    for (const c of this.tr.cars) { const d = hyp(c.x + c.ox - p.x, c.z + c.oz - p.z) + (Math.abs((c.y || 0) - p.y) > 2.5 ? 50 : 0); let t = this.nm.get(c); if (d < 7) { if (!t) this.nm.set(c, t = { min: 99, hit: false, v: 0 }); if (d < t.min) { t.min = d; t.v = hyp(p.vx - Math.sin(c.yaw) * c.v, p.vz - Math.cos(c.yaw) * c.v); } } else if (t) { this.nm.delete(c); if (t.hit || t.min > 3.7 || t.v < 16 || sp < 18) continue; this.chain = Math.min(10, this.chain + 1); this.chainT = 4; p.boost = Math.min(1, p.boost + 0.1); const pay = 10 * this.chain; this.emit('nearmiss', { n: this.chain, reward: pay, text: `驚險擦身 ×${this.chain}` }); this.pay(pay, '驚險擦身'); this.addRep(1); } }
  }

  /** 任務後面還沒走到的路段：[目前的點 → 下一點, …]，地圖一次畫完。每段只算一次 */
  legs() {
    const c = this.cur, P = c && !c.open && !c.walk ? c.pts : null; if (!P || P.length < 2) return []; if (c.lp !== P) { c.lp = P; let yaw; c.ls = P.slice(1).map((q, i) => { const r = this.go({ ...P[i], yaw }, q), e = r[r.length - 1], f = r[r.length - 2]; if (f) yaw = Math.atan2(e.x - f.x, e.z - f.z); return r; }); }
    return c.ls.slice(c.i);
  }
  guide(t) { // 導航：還在原路線上就沿用（避免在路口左右跳），偏離或倒著開才重算
    const p = this.pl, on = p.on?.id, flat = on && BY[on].flat, c = this.cur; let L = this.plan, seed = false; if (c && c.ls && c.lp === c.pts && c.i && t === c.pts[c.i] && (!L || L.tx !== t.x || L.tz !== t.z)) { L = { tx: t.x, tz: t.z, pts: c.ls[c.i - 1], min: Infinity }; seed = true; } /* 剛過中繼點：沿用地圖上已經畫出來的那一段 */ if (L && L.tx === t.x && L.tz === t.z) {
      let best = 15, at = -1, qx = 0, qz = 0, rest = 0; for (let i = L.pts.length - 2, tail = 0; i >= 0; i--) { const a = L.pts[i], b = L.pts[i + 1], l = hyp(b.x - a.x, b.z - a.z) || 1e-6; if (!flat && (on ? a.w !== on && b.w !== on : a.w && b.w)) { tail += l; continue; } const u = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l, 0, l), x = a.x + (b.x - a.x) * u / l, z = a.z + (b.z - a.z) * u / l, y0 = a.y ?? b.y ?? 0, y1 = b.y ?? a.y ?? 0, d = hyp(x - p.x, z - p.z) + Math.max(0, Math.abs(y0 + (y1 - y0) * u / l - (p.y || 0)) - 1) * 8; /* 螺旋坡道：不同圈不算同一條 */ if (d < best - 0.5) { best = d; at = i; qx = x; qz = z; rest = tail + l - u; } tail += l; }
      if (at >= 0 && rest < L.min + 35) { L.min = Math.min(L.min, rest); const out = [{ x: p.x, z: p.z }]; for (const q of [{ x: qx, z: qz }, ...L.pts.slice(at + 1)]) { const e = out[out.length - 1]; if (hyp(e.x - q.x, e.z - q.z) > 0.5) out.push(seed ? { ...q } : { x: q.x, z: q.z }); } this.route = out; if (seed) { this.plan = L; this.nav = this.navPath(t); } return; }
    }
    this.route = this.go(p, t); this.nav = this.navPath(t); this.plan = { tx: t.x, tz: t.z, pts: this.route.slice(this.route.length > 2 ? 1 : 0), min: Infinity };
  }

  navPath(t) { // 路面導航線用的中線折線：車 → 目標 → 下一個檢查點，全部貼齊路網
    const G = this.grid, a = G.snap(this.pl.x, this.pl.z).p, e = G.snap(t.x, t.z).p, c = this.cur, n = c?.pts[c.i + 1], ang = (r) => { const q = r[r.length - 1], w = r[r.length - 2]; return w ? Math.atan2(q.x - w.x, q.z - w.z) : this.pl.yaw; };
    const r = this.route.slice(this.route.length > 2 ? 1 : 0).map((o) => ({ ...o })); if (!this.pl.on) r[0] = { x: a[0], z: a[1] }; if (!t.w) { while (r.length > 1 && hyp(r[r.length - 1].x - e[0], r[r.length - 1].z - e[1]) < 14) r.pop(); r.push({ x: e[0], z: e[1] }); } if (!n || r.length < 2) return r; if (n.w || t.w) return r.concat(this.go({ x: t.x, z: t.z, w: t.w, s: t.s, yaw: ang(r) }, n, false).slice(1));
    const f = G.snap(n.x, n.z).p; return r.concat(G.path(e[0], e[1], f[0], f[1], ang(r)).slice(1));
  }

  // ---------- 對外狀態 ----------
  /** 還沒開始的主線現在該去哪：等著的人、自己的車、或起點 */
  whom(m, p) { if (this.meet.want(m.id)) { const a = this.meet.actor; return a?.p && hyp(a.at.x - p.x, a.at.z - p.z) < 60 ? a.at : m; } const c = p.foot && this.beats.car(); return c ? { x: c.x, z: c.z, y: c.y } : this.loose(m) ? null : m; }
  /** 夠近可以叫人停車了：在地下道或高架上不算；進出範圍留一段，文字才不會跳來跳去 */
  beside(m, p) { const d = hyp(m.x - p.x, m.z - p.z); return (this.close = !(p.on && !BY[p.on.id].flat) && Math.abs(p.y) < 3 && d < (this.close ? 65 : 42) && (!!p.foot || this.close || straight(this.solids, p, m, 0))); /* 還隔著一棟樓就先不要叫人下車 */ }
  publish(dt = 0) {
    const s = this.state, c = this.cur, m = c?.m, p = this.pl, h = Math.floor(this.heatP), D = this.data, race = m?.type === 'race', drift = m?.type === 'drift' && !m.beats, left = h && this.lost > 0.6 ? Math.max(0, this.need(h) - this.lost) : null;
    s.money = D.money; s.rep = D.rep; s.level = Game.level(D.rep); s.repNext = 60 * s.level * s.level; s.heat = h; s.health = p.foot ? 1 : this.health; s.combo = this.dr.combo; s.mode = m ? m.type : h ? 'chase' : null; s.type = m?.type ?? null; s.countdown = c ? Math.ceil(c.count) : 0;
    s.wanted = h ? { hidden: left !== null, escape: clamp(this.lost / this.need(h), 0, 1), bust: clamp(this.bust / this.rep.hold, 0, 1) } : null;
    const tf = m ? null : this.turf?.now, bk = !m && !tf && this.book && this.missions.find((q) => q.id === this.book); s.book = bk ? bk.id : null; const ld = m || bk || tf ? null : this.lead, er = tf || (m || bk || ld ? null : this.school.now), go = bk || ld || er; s.trail = ld ? ld.id : er ? er.id : null; s.title = m ? m.name : go ? go.name : h ? '被警方通緝' : ''; s.kind = m ? 'job' : tf ? tf.kind || 'turf' : bk ? 'book' : ld || er ? 'story' : h ? 'heat' : null; s.elapsed = m ? c.t : null; s.timeLeft = tf?.left != null ? tf.left : c?.left != null ? c.left : c?.limit ? Math.max(0, c.limit - c.t) : c ? null : left; s.score = drift ? Math.round(c.score + this.dr.cur) : this.dr.cur > 0 ? Math.round(this.dr.cur) : null; s.progress = c?.pts.length && !c.beat ? [c.i, c.pts.length] : null; s.place = race ? this.pos : null; s.racers = race ? this.rivals.length + 1 : null;
    const t = m ? (c.walk || c.beat ? c.goal : c.open ? c.open[c.aim]?.pts[0] : c.pts[c.i]) || null : this.way || (ld && this.whom(ld, p)) || er?.at || (tf?.kind === 'amb' && !p.foot && this.lead && this.whom(this.lead, p)) /* 被攔路時主線的導航還在，才繞得過去 */ || null, S = c?.way || m, td = t ? hyp(t.x - p.x, t.z - p.z) : 1e9, sp = hyp(p.vx, p.vz), slow = !!m && c.i === c.pts?.length - 1 && sp > DOCK && td < Math.max(45, sp * 3), /* 車越快越早提醒 */ run = h ? (left !== null ? '躲藏中，別被看見' : this.bust > 0.3 ? `停在警車旁會被逮捕，快開走　${Math.max(1, Math.ceil(this.rep.hold - this.bust))} 秒` : '脫離警方視線') : '';
    s.objective = !m || (m.type === 'chase' && !c.beat) ? run : c.ask > 0 ? '選一台車，選好就開始' : s.countdown ? `準備　${s.countdown}` : c.walk || c.beat ? c.obj : race ? `檢查點 ${c.i + 1}/${c.pts.length}　名次 ${s.place}/${s.racers}` : drift ? `目標 ${m.target.toLocaleString()} 分` : c.open ? (c.open[c.aim] ? `前往${c.open[c.aim].name}（隨時可改）` : '選一個地方，或直接開過去停下來') : S.goals && !(c.hot && h && c.i) ? (slow ? '減速停靠' : S.goals[c.i]) : c.hot ? (h && c.i ? `${m.story ? '先甩開警方' : '先甩開警方再交貨'}${left !== null ? '（躲藏中）' : ''}` : c.i ? '前往交貨地點' : '前往取貨') : c.late ? '逾時，酬勞減半' : slow ? '減速停靠' : (c.pts.length > 1 ? `送往第 ${c.i + 1}/${c.pts.length} 個地點` : '送到目的地');
    if (er) s.objective = er.text; else if (go) s.objective = h ? `${run}（甩開後才能開始）` : this.meet.want(go.id) ? (this.meet.talk ? `和${this.meet.name(go.id)}談話` : !this.beside(go, p) ? `去見${this.meet.name(go.id)}` : p.foot ? `走過去找${this.meet.name(go.id)}` : `停在路邊，下車找${this.meet.name(go.id)}`) : p.foot ? '回到車上' + this.callTip(this.beats.car()) : ld && this.beats.mark?.id === ld.id ? '準備好就從剛剛那一步接著做' : this.redo && ld?.id === this.redo.id ? '可以馬上重試，或開回起點' : ld?.free ? '準備好就開始' : ld && this.shy ? '離開一段路再回來，就會重新開始' : '開到起點，到了自動開始';
    s.target = t ? { x: t.x, z: t.z, y: t.y } : null; this.rt -= dt; if (!t || (this.toCar > 0 && p.foot) || (!c && p.foot) || (c?.walk && p.foot) || (c?.beat && (p.foot || (td < 90 && !t.w)))) { this.plan = null; this.nav = null; const car = this.toCar > 0 && p.foot && this.gigs?.foot?.own; this.toCar = p.foot ? Math.max(0, (this.toCar || 0) - dt) : 0; /* 按了 F 但車在牆另一側：先帶去車那裡 */ const L = p.foot && !p.foot.film ? this.walk.update(dt, this.solids, p, car && !car.drv ? { x: car.x, z: car.z, y: car.y } : t) : (this.walk.clear(), null); /* 走路：隔著建築就畫出怎麼繞 */ if (L) this.route = L; else if (this.route.length) this.route = []; s.distance = t ? (L && !car ? this.walk.len : td) : null; } else if (this.walk.path && (this.walk.clear(), this.route = [], this.rt = 0), this.rt <= 0) { this.rt = 0.25; this.guide(t); s.distance = pathLen(this.route); }
    s.near = null; /* 任務只從地圖接；這裡只剩失敗後的重試提示 */ const R = !m && !(this.dead > 0) && this.redo && this.missions.find((q) => q.id === this.redo.id); if (R) s.near = { id: R.id, again: true, name: R.name, type: R.story ? 'story' : R.type, typeName: this.beats.mark?.id === R.id ? '重試任務（從剛剛那一步接著做）' : '重試任務（回到起點）', desc: R.desc, reward: R.reward }; if (!s.near) s.near = this.gigs?.card || null;
    this.mt -= dt; if (this.mt > 0) return; this.mt = 0.1; const k = this.markers = [];
    if (c?.walk) return this.gigs.marks(k); if (c?.beat) return this.beats.marks(k);
    if (c?.open) { c.open.forEach((o, i) => k.push({ x: o.pts[0].x, z: o.pts[0].z, r: 9, col: i === c.aim ? COL.story : COL.delivery, kind: 'goal', name: o.name })); return; }
    if (m) { const z = c.pts[c.i + 1]; if (t) k.push({ x: t.x, z: t.z, y: t.y, r: race || z ? 11 : 7, col: z || m.story ? COL.check : COL[m.type], kind: z ? 'check' : 'goal' }); if (z && race) k.push({ x: z.x, z: z.z, y: z.y, r: 8, col: COL.check.map((v) => v * 0.3), kind: c.pts[c.i + 2] ? 'check' : 'goal' }); return; }
    const ld0 = this.lead; { const a = !this.meet.talk && this.meet.actor; if (a?.p) k.push({ x: a.p.x, z: a.p.z, y: a.p.y, r: 1.1, col: COL.story, kind: 'goal' }); } // 等著見面的人
    if (t && !(ld0 && this.meet.want(ld0.id) && this.meet.actor?.p && t === this.meet.actor.at)) k.push({ x: t.x, z: t.z, r: !this.way && p.foot ? 2.4 : 6, col: COL.way, kind: 'way' }); this.dens?.marks(k); this.turf?.raid?.con?.marks(k); this.dispatch.marks(k); this.stunts.marks(k, 16 - k.length); // 16：fx.js 的標記上限
  }
}
