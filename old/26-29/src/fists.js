// 近身肉搏：第一人稱看得到的雙手、連打、蓄力重拳、格擋與彈開，以及拿槍時的快速一拳。敵人怎麼挨打與還手在 thugs.js
import { Soup, pack } from './carmesh.js';
import { tube, G } from './guns.js';
const { min, max, abs, sin, cos, hypot, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), wrap = (a) => atan2(sin(a), cos(a)), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** 出招：side 1 左手 -1 右手、dur 全長、at 打到的時間、dmg 傷害（單位同 guns.js）、push 推開（公尺／秒）、daze 對方踉蹌幾秒 */
export const MOVES = {
  jab: { side: 1, dur: 0.34, at: 0.1, dmg: 0.12, push: 0.8, daze: 0.35, reach: 1.95 },
  cross: { side: -1, dur: 0.38, at: 0.12, dmg: 0.14, push: 0.9, daze: 0.4, reach: 1.95 },
  hook: { side: 1, dur: 0.52, at: 0.17, dmg: 0.21, push: 2.4, daze: 0.85, reach: 1.95 },
  heavy: { side: -1, dur: 0.64, at: 0.13, dmg: 0.36, push: 4.4, daze: 1.3, reach: 2.2 },
  quick: { side: 1, dur: 0.44, at: 0.12, dmg: 0.14, push: 1.8, daze: 0.55, reach: 1.95 },
  grab: { side: 1, dur: 0.62, at: 0.1 },
};
/** 駭入時的手：張開手掌，在面板兩側的投影鍵盤上打字。寫法同 P；x 會依面板寬度調整 */
const WIRE = [-0.3, -0.15, 0.5, 0.95, -0.04, -0.08];
const COMBO = ['jab', 'cross', 'hook'], PARRY = 0.26;
/** 手的位置與角度，都用右手寫，左手自動左右相反：[x 左正, y 上, z 前（公尺）, 抬起, 往內轉, 拇指往上翻] */
const P = {
  guard: [-0.17, -0.17, 0.43, 0.8, 0.3, 0.75], chin: [-0.15, -0.16, 0.36, 0.95, 0.35, 0.85], block: [-0.085, -0.115, 0.36, 1.2, 0.5, 1.15], cock: [-0.25, -0.16, 0.3, 0.45, 0.1, 0.9], off: [-0.24, -0.62, 0.2, 0.5, 0.1, 0.6],
  jab: [[-0.19, -0.17, 0.36, 0.7, 0.25, 0.7], [-0.045, -0.07, 0.66, 0.46, 0.34, 0.2]], cross: [[-0.21, -0.16, 0.3, 0.65, 0.2, 0.7], [-0.03, -0.075, 0.7, 0.46, 0.36, 0.1]], hook: [[-0.38, -0.15, 0.42, 0.5, 0.5, 0.6], [0.05, -0.06, 0.58, 0.42, 1.0, 0.35]],
  heavy: [[-0.27, -0.14, 0.26, 0.5, 0.05, 0.9], [-0.01, -0.045, 0.72, 0.4, 0.34, 0.05]], quick: [[-0.26, -0.2, 0.34, 0.55, 0.2, 0.7], [-0.02, -0.06, 0.66, 0.46, 0.36, 0.2]], grab: [[-0.24, -0.12, 0.42, 0.5, 0.1, 0.4], [-0.09, -0.1, 0.56, 0.6, 0.5, 0.9]],
};
/** 張開的四指，從食指到小指：[往外張, 長度, 粗細] */
const FING = [[1.22, 0.94, 1.02], [1.08, 1.06, 1.05], [1.12, 1, 1], [1.4, 0.78, 0.88]], knuckle = (s, i) => [-s * (3.05 - i * 2.02) / 100, 0.009, 0.024];
const cm = (S) => { const o = pack(S); for (let i = 0; i < o.pos.length; i++) o.pos[i] /= 100; return o; };
/** 一根手指，原點在指根；指尖發光 */
function finger(s, i) {
  const S = new Soup(), f = G.METAL, x = 3.05 - i * 2.02, [w, l, r] = FING[i], q = (k, y, z) => [-s * (x * k - x), y, z], T = (a, b, ra, rb, m) => tube(S, a, b, ra, rb, m, 10), A = q(1, 0, 0), B = q(w, 0.6, 3.6 * l), C = q(w * 1.05, -0.4, 6.1 * l), D = q(w * 1.06, -2, 7.7 * l);
  T(A, B, r, r * 0.92, f); T(B, C, r * 0.9, r * 0.8, f); T(C, D, r * 0.79, r * 0.68, G.GLOVE); T([D[0], D[1] - 0.2, D[2] + 0.2], [D[0], D[1] - 0.45, D[2] + 0.42], r * 0.56, r * 0.5, G.GLOW); T([B[0] - 0.3, B[1] + 0.12, B[2]], [B[0] + 0.3, B[1] + 0.12, B[2]], r * 0.95, r * 0.95, G.CHROME); return cm(S);
}
/** 投影鍵盤（半片）與亮起來的一顆鍵；鍵的位置對著指尖 */
const KEYX = [6.7, 4, 1.3, -1.4, -4.1, -6.8], KEYZ = [5, 7.6, 10.2, 12.8], KEYY = -2.6;
function board(s) {
  const S = new Soup(), L = (a, b, r = 0.055) => tube(S, [-s * a[0], KEYY, a[1]], [-s * b[0], KEYY, b[1]], r, r, G.GLOW, 4), box = (x, z, h, v, r) => { L([x - h, z - v], [x + h, z - v], r); L([x - h, z + v], [x + h, z + v], r); L([x - h, z - v], [x - h, z + v], r); L([x + h, z - v], [x + h, z + v], r); };
  for (const x of KEYX) for (const z of KEYZ) box(x, z, 1.12, 1.08); box(-0.05, 8.9, 8.6, 5.9, 0.1); return cm(S);
}
const keycap = () => { const S = new Soup(); for (let i = -4; i <= 4; i++) tube(S, [-0.95, 0, i * 0.23], [0.95, 0, i * 0.23], 0.13, 0.13, G.GLOW, 4); return cm(S); };
/** 一隻手臂：拳心朝下、指節朝 +z，前臂往 -z；s 為 1 左手、-1 右手。cy：裝了液壓前臂，換成金屬外殼。單位公分 */
function arm(s, cy, open) {
  const S = new Soup(), g = G.GLOVE, f = G.METAL, /* 義體手：金屬外殼、黑色關節 */ q = (x, y, z) => [-s * x, y, z], T = (a, b, ra, rb, m, n = 12) => tube(S, q(...a), q(...b), ra, rb, m, n); // x 以右手為準：拇指在 +x
  T([1.6, -0.2, -5], [2.4, 0.4, 1.6], 2.3, 1.9, f); T([-1.4, -0.3, -5], [-2, 0, 1.4], 2.3, 1.9, f); T([0, -1.3, -4], [0.3, -1.2, 1], 2.4, 2, g); T([0.15, 2.35, -4], [0.3, 2.1, 0.6], 0.32, 0.32, G.GLOW, 8); T([0, 0.1, -5.4], [0, 0.1, -5.9], 2.9, 2.9, g, 16); // 手掌
  if (open) { // 張開的手：四根手指另外畫（finger），才能各自敲鍵
    for (let i = 0; i < 4; i++) { const x = 3.05 - i * 2.02, r = FING[i][2]; T([x * 0.75, 0.9, -2.6], [x, 0.9, 2.4], r * 0.85, r, f, 10); T([x - 0.3, 1.02, 2.4], [x + 0.3, 1.02, 2.4], r * 1.04, r * 1.04, G.CHROME, 10); }
    T([2.8, -0.5, -3.8], [5, -1, -0.9], 1.45, 1.2, f); T([5, -1, -0.9], [6.3, -1.4, 1.8], 1.12, 0.98, f); T([6.3, -1.4, 1.8], [6.7, -2.1, 4], 0.95, 0.78, g);
  } else for (let i = 0; i < 4; i++) { const x = 3.05 - i * 2.02, k = [0, 0.35, 0.15, -0.5][i], r = [1.12, 1.16, 1.1, 0.98][i], A = [x, 1.2 + k * 0.5, 2.6 + k], B = [x * 0.96, -2, 4 + k], C = [x * 0.92, -3.2, 0.9], D = [x * 0.9, -1.6, 0.3]; T([x * 0.75, 0.9, -2.6], A, r * 0.8, r, f, 10); const M = A.map((v, j) => v + (B[j] - v) * 0.3); T(A, B, r * 0.8, r * 0.8, g, 10); const N = A.map((v, j) => v + (B[j] - v) * 0.8); T(M, N, r * 0.99, r * 0.95, f, 10); T(B, C, r * 0.93, r * 0.85, f, 10); T(C, D, r * 0.85, r * 0.8, f, 10); T([x - 0.32, 1.75 + k * 0.5, 2.9 + k], [x + 0.32, 1.75 + k * 0.5, 2.9 + k], 0.86, 0.86, G.CHROME, 10); }
  if (!open) T([3, -0.7, -3.6], [4.5, -1.6, 0], 1.5, 1.25, f); if (!open) { T([4.5, -1.6, 0], [3.4, -3.3, 3.2], 1.22, 1.1, f); T([3.4, -3.3, 3.2], [0.9, -3.8, 4.2], 1.08, 0.95, f); } // 拇指橫扣在食指與中指外
  const F = cy ? G.METAL : G.POLY, z0 = -7.5; T([0, -0.4, -5], [0, -0.7, -9], 2.5, 2.5, g, 16); T([0, -0.7, z0], [0, -0.7, z0 - 0.7], 2.72, 2.72, G.CHROME, 18); T([0, -0.8, -10], [0, -1.6, -26], 2.65, 3.7, F, 20); T([0, -1.6, -26], [0, -2, -58], 3.75, 4.3, G.POLY, 18);
  for (const z of cy ? [-12, -18, -24] : [-13]) { const r = 2.82 + (-z - 10) * 0.066; T([0, -0.9 - (-z - 10) * 0.05, z], [0, -0.9 - (-z - 10) * 0.05, z - 0.45], r, r, G.GLOW, 20); }
  if (cy) for (const x of [-1.9, 0, 1.9]) { T([x, 1.75 - abs(x) * 0.35, -10.5], [x * 1.2, 2.1 - abs(x) * 0.35, -23], 0.55, 0.55, G.CHROME, 10); } else { T([0, 1.75, -14.5], [0, 2.0, -22], 0.7, 0.8, G.CHROME, 10); T([-1.5, 1.35, -15], [-1.7, 1.55, -21], 0.35, 0.35, G.METAL, 8); T([1.5, 1.35, -15], [1.7, 1.55, -21], 0.35, 0.35, G.METAL, 8); }
  const o = pack(S); for (let i = 0; i < o.pos.length; i++) o.pos[i] /= 100; return o;
}

export class Fists {
  constructor(a) { this.a = a; /* Arms */ this.mv = null; this.t = 0; this.n = 0; this.idle = 9; this.ch = 0; this.held = 0; this.was = false; this.want = 0; this.tap = false; this.bk = 0; this.bt = 9; this.stop = 0; this.k = 0; this.sets = {}; this.pv = {}; }
  get on() { const a = this.a; return !!a.pl.foot && !!a.w.melee && a.next < 0; }
  /** 正在擋：'parry' 剛舉起來那一下、'block' 一般格擋、'' 沒擋 */
  get guard() { return this.blocking ? (this.bt < PARRY ? 'parry' : 'block') : ''; }
  start(k) { this.mv = k; this.t = 0; this.done = false; this.idle = 0; this.want = 0; this.ch = 0; if (k !== 'grab') { this.a.audio.sfx('swing'); this.lunge(MOVES[k]); } }
  /** 拿著槍（或空手）也能直接揮一拳 */
  quick() { const a = this.a; if (!this.ready || this.mv) return false; if (this.on && a.out > 0.8) { this.tap = true; return true; } if (a.next >= 0 || a.rl > 0) return false; this.start('quick'); return true; }
  /** 從背後放倒：雙手伸出去 */
  grab() { this.start('grab'); this.done = true; }
  /** 面前打得到的敵人（最近、最正的那一個） */
  find(r, wide = 0.75) { const a = this.a, p = a.pl, G = a.game.gigs, y = a.E.cam.position.y; let best = null, bs = 1e9; for (const f of a.foes()) { const dx = f.x - p.x, dz = f.z - p.z, d = hypot(dx, dz), o = abs(wrap(atan2(dx, dz) - p.yaw)), h = f.y + (f.man ? 1.2 : 0.4) - y; if (d > r || abs(h) > 1.25 || (d > 0.75 && o > wide) || o > 1.6 || !G.los(f, p)) continue; const s = d + o * 1.5; if (s < bs) { bs = s; best = f; } } return best; }
  /** 差一步就打得到時往前跨 */
  lunge(m) { const p = this.a.pl, e = this.tg = this.find(2.9, 0.6), f = e || (p.foot && this.a.game.street?.aim(2.2)); if (!f || p.foot.air) return; const dx = f.x - p.x, dz = f.z - p.z, d = hypot(dx, dz), v = clamp((d - 1.3) * 11, 0, 9); if (v > 0) { p.vx += dx / d * v; p.vz += dz / d * v; } }
  land(m, k) {
    const a = this.a, p = a.pl, C = a.E.cam, f = this.find(m.reach) || (this.a.pl.foot && a.game.street?.provoke(m.reach)), S = a.sp, big = k === 'heavy' || k === 'hook'; S.r.v += m.side * (big ? 1.2 : 0.5); S.cy.v += -m.side * (big ? 0.5 : 0.22);
    if (f) { const d = hypot(f.x - p.x, f.z - p.z) || 1, dir = [(f.x - p.x) / d, (f.z - p.z) / d], y = f.y + (f.man ? (k === 'hook' ? 1.5 : 1.3) : 0.4), at = [f.x - dir[0] * 0.25, y, f.z - dir[1] * 0.25], sly = f.mode === 'patrol'; this.stop = big ? 0.07 : 0.035; a.punch = max(a.punch, big ? 0.7 : 0.3); S.cp.v += big ? 0.5 : 0.2; a.audio.sfx(big ? 'smash' : 'thud');
      a.damage(f, m.dmg * (this.strong ? 1.45 : 1) * (sly ? 1.7 : 1), at[0], at[2], sly, at); if (f.heavy || !f.man || this.strong) a.sparks(...at, big ? 7 : 3, [dir[0], 0, dir[1]]); if (!f.wreck) { if (f.man) a.game.gigs.thugs.stagger(f, dir, m.push, m.daze); else { f.vx += dir[0] * m.push * 1.6; f.vz += dir[1] * m.push * 1.6; } } return; }
    const d = a.f.set(0, 0, -1).applyQuaternion(C.quaternion).toArray(), r = a.ray(C.position.toArray(), d, 1.35, false); if (r.solid || r.hits.length) { const e = C.position.toArray().map((v, i) => v + d[i] * r.t); a.sparks(...e, big ? 5 : 2, d); a.punch = max(a.punch, 0.3); this.stop = 0.03; a.audio.sfx('thud'); } // 打到牆或車：只有聲音和火星
    const P = a.game.chat?.people, s = sin(p.yaw), c = cos(p.yaw); if (P?.list?.some((q) => q.on && !q.foe && abs(q.y - (p.y + p.foot.h)) < 2 && hypot(q.x - p.x - s, q.z - p.z - c) < 1.3)) P.scare(p.x, p.z, 7); // 揮空：旁邊的人會嚇跑
  }
  step(dt, free, i) {
    const a = this.a, p = a.pl, wd = !!p.foot && a.foot.wired; this.wd = clamp((this.wd || 0) + (wd && a.out < 0.05 ? dt : -dt) * 4.5, 0, 1); /* 武器收好才抬手 */ this.dt = dt; this.ready = free && !a.foot.busy && !(a.game.dead > 0) && !p.foot?.wing; this.strong = !!a.game.ware?.has('arm'); this.idle += dt; this.want = max(0, this.want - dt); if (!this.ready) { this.mv = null; this.ch = this.held = 0; this.blocking = false; this.tap = false; this.was = !!i.fire; this.bk = max(0, this.bk - dt * 8); this.k = 0; return; }
    const on = this.on && a.out > 0.8, press = on && ((i.fire && !this.was) || this.tap), let_go = this.was && !i.fire; if (press) { this.want = 0.32; this.held = 0; } this.tap = false; this.held = on && i.fire ? this.held + dt : 0; const chg = this.ch;
    const wasB = this.blocking; this.blocking = on && !!i.aim && !this.mv; this.bt = this.blocking ? (wasB ? this.bt + dt : 0) : 9; if (this.blocking) { this.ch = 0; this.held = 0; } this.bk += ((this.blocking ? 1 : 0) - this.bk) * min(1, dt * 20);
    if (on && !this.mv && !this.blocking) { if (this.want > 0) { this.n = this.idle > 0.75 ? 0 : (this.n + 1) % 3; this.start(COMBO[this.n]); } else if (this.held > 0.3) this.ch = min(1, this.ch + dt / 0.55); else if (let_go && chg > 0.45) this.start('heavy'); else if (!i.fire) this.ch = 0; } this.was = !!i.fire; // 按下馬上出拳；一直按著就蓄力，放開打出去
    if (this.mv) { const m = MOVES[this.mv], f = this.tg; a.shown = max(a.shown, on ? 6 : 0); if (f && !f.wreck && a.assist && this.t < m.at) p.yaw = wrap(p.yaw + wrap(atan2(f.x - p.x, f.z - p.z) - p.yaw) * min(1, dt * 12)); if (this.stop > 0) this.stop -= dt; else this.t += dt; if (!this.done && this.t >= m.at) { this.done = true; this.land(m, this.mv); } if (this.t >= m.dur) { this.mv = null; this.idle = 0; } }
    if (this.blocking || this.ch > 0) a.shown = max(a.shown, 6); this.k += ((this.mv === 'quick' || this.mv === 'grab' ? 1 : 0) - this.k) * min(1, dt * 16);
  }
  /** 擋到了：手震一下 */
  caught(parry) { const a = this.a; a.audio.sfx(parry ? 'parry' : 'thud'); a.sp.z.v -= parry ? 0.6 : 1.4; a.punch = max(a.punch, parry ? 0.35 : 0.5); if (parry) { const v = a.v.set(0, -0.06, -0.55).applyQuaternion(a.E.cam.quaternion).add(a.E.cam.position); a.sparks(v.x, v.y, v.z, 8); } }
  /** 一隻手現在的位置；base 為沒出拳時的姿勢 */
  pose(s, base) {
    const k = this.mv, m = k && MOVES[k]; if (!m || !(m.side === s || k === 'grab')) return m && base === P.guard ? mix(base, P.chin, sin(clamp(this.t / m.dur, 0, 1) * Math.PI)) : base; const [w, e] = P[k], t = this.t, a = m.at, from = k === 'heavy' ? P.cock : base;
    if (t < a * 0.45) return mix(from, w, ease(t / (a * 0.45))); if (t < a) { const u = (t - a * 0.45) / (a * 0.55); return mix(w, e, u * (2 - u)); } const h = k === 'grab' ? 0.2 : 0.05; return mix(e, base, ease((t - a - h) / (m.dur - a - h)));
  }
  /** 駭入時手該在哪：貼著面板左右兩側；螢幕太窄就往畫面裡收 */
  wire() { const w = document.querySelector('#brk>*')?.offsetWidth, h = innerHeight, k = Math.tan(this.a.E.cam.fov * Math.PI / 360) * WIRE[2], q = WIRE.slice(); if (w) this.wx = min(k * (w / h) + 0.095, k * innerWidth / h - 0.06); q[0] = -(this.wx || -WIRE[0]); return q; }
  /** 四根手指、投影鍵盤與正在敲的那顆鍵；都掛在手掌（a.L）底下 */
  type(put, cut, s, key, tap, e) {
    const a = this.a, W = (this.wm ||= {})[s] ||= { f: [0, 1, 2, 3].map((i) => a.E.solo(finger(s, i), -42)), b: a.E.solo(board(s), -42), k: a.E.solo(keycap(), -42), pv: {} }, V = this.tmp ||= { m: a.L.clone(), c: a.L.clone() }, C = [0.05, 0.85, 0.95];
    const draw = (h, n, x, y, z, rx, col) => { V.c.makeRotationX(rx); V.c.setPosition(x, y, z); const m = V.m.set(-e[0], e[4], -e[8], e[12], -e[1], e[5], -e[9], e[13], -e[2], e[6], -e[10], e[14], 0, 0, 0, 1).multiply(a.L).multiply(V.c).elements, B = new Float32Array([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]]), o = W.pv[n]; h.id.array[0] = put(B, !cut && o ? o : B, col, 40, 0, 0); h.id.needsUpdate = true; h.m.visible = true; W.pv[n] = B; };
    W.f.forEach((h, i) => draw(h, i, ...knuckle(s, i), (i === key ? tap * 0.2 : 0) + sin(a.time * 1.3 + i * 1.9) * 0.02 - 0.04, C)); draw(W.b, 'b', 0, 0, 0, 0, [0.02, 0.4, 0.46]); if (tap > 0.35) draw(W.k, 'k', -s * KEYX[key + 1] / 100, KEYY / 100, KEYZ[2] / 100, 0, C); else W.pv.k = null;
  }
  /** 畫雙手；put 同 Arms.view */
  view(put, cut) {
    for (const k in this.sets) for (const s of [1, -1]) this.sets[k][s].m.visible = false; for (const s in this.wm) { const w = this.wm[s]; for (const h of [...w.f, w.b, w.k]) h.m.visible = false; } const a = this.a, p = a.pl, own = this.on, fast = this.mv === 'quick' || this.mv === 'grab', up = own ? ease(a.out) : 0, wk = this.mv ? 0 : ease(this.wd || 0); if (!p.foot || a.foot.film || !(up > 0.01 || fast || wk > 0.01)) { this.pv = {}; return; }
    const wire = wk > 0.01, st = (this.strong ? 'cy' : 'std') + (wire ? 'w' : ''), M = (this.sets[st] ||= { 1: a.E.solo(arm(1, this.strong, wire), -42), [-1]: a.E.solo(arm(-1, this.strong, wire), -42) }), C = a.E.cam, S = a.sp, b = a.foot.bob, ph = a.foot.phase * Math.PI, R = own ? this.run = (this.run || 0) + ((this.mv || this.blocking ? 0 : clamp((p.speed - 4.6) / 2.4, 0, 1)) - (this.run || 0)) * min(1, (this.dt || 0.016) * 9) : 0, gun = !own && a.out > 0.01;
    for (const s of [1, -1]) { let key = -1, tap = 0, base = null;
      if (s < 0 && !own && !(wk > 0.01) && (gun || this.mv !== 'grab')) { this.pv[s] = null; continue; } let q = own ? mix(P.off, P.guard, up) : P.off; if (own && up > 0.99) q = P.guard; if (own) { q = mix(q, P.block, this.bk); if (s < 0 && this.ch > 0) q = mix(q, P.cock, ease(this.ch * 1.6)); } q = this.pose(s, q).slice(); if (wk > 0) { q = mix(q, this.wire(), wk); const n = a.time * 6 + (s > 0 ? 0.5 : 0), u = Math.floor(n), fi = (u * u * 7 + u * (s > 0 ? 3 : 5)) % 6; key = fi < 4 ? fi : -1; tap = key < 0 ? 0 : sin((n - u) * Math.PI) ** 2; base = q.slice(); q[1] -= tap * 0.0025 * wk; }
      const busy = this.mv ? 0.3 : 1, sw = sin(ph + (s > 0 ? 0 : 1.2)), br = sin(a.time * 1.7 + s) * 0.003, sh = this.ch > 0.9 && s < 0 ? sin(a.time * 70) * 0.0025 : 0; q[0] += sw * 0.012 * b * busy + sh; q[1] += br - abs(cos(ph)) * 0.014 * b * busy - S.sy.x * 0.1 - R * 0.05 + sin(ph * 1 + (s > 0 ? 0 : Math.PI)) * 0.05 * R; q[2] += S.z.x + sin(ph + (s > 0 ? 0 : Math.PI)) * 0.07 * R; q[3] -= R * 0.25;
      a.v.set(-s * q[0] + S.sx.x * 0.12, q[1], q[2]); a.eu.set(-q[3] + S.sy.x * 0.4, -s * q[4] + S.sx.x * 0.4, -s * q[5] + S.r.x * 0.3, 'YXZ'); a.L.compose(a.v, a.q.setFromEuler(a.eu), a.one); const e = C.matrixWorld.elements, m = a.P.set(-e[0], e[4], -e[8], e[12], -e[1], e[5], -e[9], e[13], -e[2], e[6], -e[10], e[14], 0, 0, 0, 1).multiply(a.L).elements, B = new Float32Array([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]]), o = this.pv[s], h = M[s];
      h.id.array[0] = put(B, !cut && o ? o : B, wire ? [0.05, 0.85, 0.95] : this.strong ? [1, 0.4, 0.05] : [0.95, 0.72, 0.02], 40, 0, 0); h.id.needsUpdate = true; h.m.visible = true; this.pv[s] = B; if (base) this.type(put, cut, s, key, tap, C.matrixWorld.elements);
    }
  }
}
