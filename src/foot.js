// 下車步行（第一人稱）與車輛駭入。玩家本體沿用 pl：步行時 pl.foot 指向這裡，車子留在 tr.loose。
import { straight } from './walk.js';
import { Climb, STEP } from './climb.js';
import * as THREE from 'three';
import { P, N, rng, RIM, WATER_Z, halfW } from './city.js';
import { HELI } from './heli.js';
import { Wing } from './wing.js';
import { ride, rails, groundY, pose, MOTO, FELL } from './vehicles.js';
import { surface, probe, at, cutAt, BY } from './ways.js';
import { HS } from './damage.js';
import { unweld } from './carmesh.js';
import { Driver } from './game.js';
import { CARS } from './garage.js';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NAME = { 1: 'KESTREL 轎車', 2: 'MULE 廂型車', 5: '警車', 6: 'OX 貨車', 13: '無人計程車', 14: '市區公車', 16: 'HERON 直升機', ...Object.fromEntries(CARS.map((c) => [c.kind, `${c.name} ${c.cls}`])) };
// 廂型車與轎車不在車庫裡，給它們自己的性能
const MUL = { 5: { engine: 1, top: 0.95, grip: 1, nitro: 1, armor: 0.7 }, 6: { engine: 0.55, top: 0.6, grip: 0.72, nitro: 0.7, armor: 0.45 }, 13: { engine: 0.84, top: 0.82, grip: 0.93, nitro: 0.8, armor: 1 }, 14: { engine: 0.5, top: 0.52, grip: 0.7, nitro: 0.6, armor: 0.4 }, 1: { engine: 0.86, top: 0.86, grip: 0.95, nitro: 0.9, armor: 1.1 }, 2: { engine: 0.78, top: 0.76, grip: 0.86, nitro: 0.9, armor: 0.8 }, ...Object.fromEntries(CARS.map((c) => [c.kind, c.mul])) };
const REACH = 40, EYE = 1.66, UNLOCK = 1.4; // 駭入距離、眼高、解鎖秒數
let uid = 0;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Foot {
  constructor(o) { Object.assign(this, o); /* E pl tr solids game crash audio gar toast cut */ this.own = null; this.e = 0; this.h = this.vh = 0; this.hp = 1; this.safe = 0; this.job = null; this.target = null; this.near = null; this.phase = 0; this.bob = 0; this.time = 0; this.v3 = new THREE.Vector3();  this.tr.loose = []; }
  get on() { return !!this.pl.foot; }

  // ---------- 上下車 ----------
  /** hand：只動手不說話（手把 B），旁邊有人可以交談時也照樣上車 */
  use(hand) { if (this.talk) return hand ? undefined : void this.game.gigs.press(); if (this.busy || (!(hand && ['meet', 'say'].includes(this.game.gigs.prompt?.k)) && this.game.gigs.press())) return; if (!this.on) return this.leave(); const c = this.near; if (c && (c.own || c.open)) return this.enter(c); if (c && this.fallen(c)) return this.grabBike(c); const t = c || this.target; if (t) this.hack(t); else this.toast(this.h > 3 || this.game.dens?.cur || this.game.cur?.walk ? '這裡沒有可以動手的東西，再靠近一點試試' : this.own && !this.own.wreck && hyp(this.own.x - this.pl.x, this.own.z - this.pl.z) < 60 ? (this.game.toCar = 25, `你的車在 ${Math.round(hyp(this.own.x - this.pl.x, this.own.z - this.pl.z))} 公尺外，${straight(this.solids, this.pl, this.own, 0.3) ? '再靠近一點' : '隔著牆，跟著地上的黃圈繞過去'}`) : `附近沒有能開的車${this.game.callTip()}`, 3000); }
  /** 下車：還在動就先自動煞停；再按一次取消 */
  leave() { const p = this.pl, G = this.game; if (this.sky?.up) return this.toast('先降落再下機'); if (this.brake) { this.brake = 0; return; } if (G.tied) return this.toast('任務中不能下車'); if (G.dead > 0 || p.hold) return; if (hyp(p.vx, p.vz) > 3) { this.brake = 1e-3; return; } this.exit(); }
  /** 自動煞停：每幀在物理之前呼叫；回傳 true 代表接管油門 */
  stopping(dt) { const p = this.pl; if (!this.brake) return false; const G = this.game; if (G.tied || G.dead > 0 || p.hold) { this.brake = 0; return false; } this.brake += dt; const v = hyp(p.vx, p.vz), k = Math.max(0, v - 17 * dt) / (v || 1); p.vx *= k; p.vz *= k; if (v < 1.2) { this.brake = 0; this.exit(); } return true; }
  exit() {
    const p = this.pl, G = this.game; if (G.tied) return this.toast('任務中不能下車'); if (G.dead > 0 || p.hold) return; if (hyp(p.vx, p.vz) > 4) return this.toast('先把車停下來'); const from = this.shotAt();
    const fly = p.kind === HELI, off = fly ? this.sky.step_off(p) : null; if (fly && (this.sky.up || !off)) return this.toast(off ? '先降落再下機' : '旁邊沒有地方站，換個位置降落');
    const c = { x: p.x, z: p.z, y: p.on || fly ? p.y : undefined, on: p.on, yaw: p.yaw, pitch: p.on ? p.pitch : 0, ...(fly ? { spool: this.sky.spool, rot: this.sky.a } : null), kind: p.kind, col: p.stolen || this.gar.col, own: !p.stolen, open: true, taken: true, dmg: p.dmg, hpv: G.health };
    this.loose(c); this.last = c; if (c.own) this.own = c; if (p.dmg) { this.crash.hurt.delete(p); this.crash.hurt.add(c); p.dmg = null; } p.stolen = null; G.health = 1; G.bank();
    const s = Math.sin(p.yaw), q = Math.cos(p.yaw), [hw, hl] = HS[c.kind]; let to = off && [off.x, off.z], side = off?.side || 0; if (!fly) for (const [a, b] of [[hw + 0.7, -0.5], [-hw - 0.7, -0.5], [0, -hl - 0.6], [0, hl + 0.6]]) { const x = p.x + q * a + s * b, z = p.z - s * a + q * b; if (this.free(x, z)) { to = [x, z]; side = Math.abs(a) > hw ? Math.sign(a) : 0; break; } } if (to) [p.x, p.z] = to;
    p.foot = this; Object.assign(p, { vx: 0, vz: 0, speed: 0, slip: 0, boosting: 0, throttle: 0, brake: 0, rpm: 0, steer: 0, st: 0, yr: 0, dr: 0, dir: 0, hit: 0, pitch: 0, roll: 0, pv: 0, rv: 0, vy: 0 }); this.e = 0; this.h = this.vh = 0; if (fly) { p.y = groundY(p.x, p.z); this.h = Math.max(0, off.y - p.y); } this.air = false; this.jc = 0; this.pull = null; this.lift = 0; this.climb ||= new Climb(this.E.city.prims.concat(this.E.city.ghosts || []), this.solids); document.body.classList.add('foot'); this.cut(true); this.lock(); this.roll(c, from, side, false);
  }
  enter(c, now) { this.low = false; this.cr = 0;
    const p = this.pl, G = this.game; if (c.wreck) return; this.wing = null; if (c.kind === HELI && G.cur) return this.toast('任務進行中，直升機先停著'); const from = this.shotAt(), [la, lb] = this.local(c, p.x, p.z), [dw] = HS[c.kind]; c.drv = null; let side = Math.sign(la) || 1; { const y = c.yaw + (c.oy || 0), ok = (k) => this.free(c.x + Math.cos(y) * k * (dw + 0.75) + Math.sin(y) * -0.35, c.z - Math.sin(y) * k * (dw + 0.75) + Math.cos(y) * -0.35); if (c.kind !== HELI && !ok(side)) side = ok(-side) ? -side : 0; } const seen = G.cops.some((k) => !k.wreck && G.sight(k, 90)); this.drop(c); this.job = null; p.foot = null; document.body.classList.remove('foot'); this.unlock();
    if (!c.dmg && c.wear) this.crash.dmg(c); /* 路邊舊車的凹痕，上車後還在 */
    Object.assign(p, { x: c.x + (c.ox || 0), z: c.z + (c.oz || 0), yaw: wrap(c.yaw + (c.oy || 0)), kind: c.kind, on: this.real(c), vx: 0, vz: 0, vy: 0, speed: 0, hit: 0, stolen: c.own ? null : c.col, dmg: c.dmg || null }); p.y = p.on ? probe(p.on, p.x, p.z).h : groundY(p.x, p.z); if (c.down) { p.roll = FELL * c.down; c.down = 0; } if (c.kind === HELI) this.sky.board(c);
    if (c.dmg) { this.crash.hurt.delete(c); this.crash.hurt.add(p); } G.health = c.hpv ?? 1; p.base = c.own ? this.gar.spec.mul : MUL[c.kind]; G.applyUpgrades(); if (c.own) this.own = null; if (now) { this.film = null; this.audio.sfx('door'); this.cut(); } else { this.cut(true); this.roll(p, from, side, true, la, lb); }
    if (!c.own && !c.taken) { G.crime(seen ? 1.1 : 0.4, '偷車被看到', !!seen); if (!seen) this.toast('得手了，沒有人看見'); }
  }
  // ---------- 上下車運鏡 ----------
  get busy() { return this.talk || !!this.spill?.mine || !!this.game.lifts?.ride || !!this.game.zips?.ride || (!!this.film && this.film.t < this.film.lock); }
  get eye() { return EYE; }
  shotAt() { const C = this.E.cam; return { p: C.position.clone(), f: this.v3.set(0, 0, -1).applyQuaternion(C.quaternion).clone(), fov: C.fov }; }
  /** 建立關鍵影格（車身座標，跟著車走）；live 代表「當下真正的鏡頭」，所以頭尾都接得起來 */
  roll(c, from, side, into, la = 0, lb = 0) {
    const [hw, hl] = HS[c.kind], eye = this.E.types[c.kind].eye || [1.2, 0.6], zs = eye[1] - 0.75, top = Math.min(eye[0] + 0.32, 1.6), K = [], F = { c, side, into, t: 0, from: null, fov: from.fov, K, id: side > 0 ? 5 : 6 }, L = (p) => this.toCar(c, p); F.from = [L([from.p.x, from.p.y, from.p.z]), L([from.p.x + from.f.x * 5, from.p.y + from.f.y * 5, from.p.z + from.f.z * 5])];
    const cab = this.view() === 1, add = (t, p, l) => K.push({ t, p, l }), door = [side * (hw + 0.75), 1.5, zs - 0.4], inn = [side * (hw + 0.22), top, zs - 0.1], swing = [side * (hw + 1.5), 1.62, -hl * 0.55]; add(0, F.from[0], F.from[1]);
    if (c.kind === MOTO) { add(into ? 0.42 : 0.4, [(side || 1) * 1.35, 1.7, -1.15], [0, 0.95, 0.5]); add(into ? 0.95 : 0.85); F.lock = into ? 0.42 : 0.45; F.open = null; } /* 機車沒有門：繞到車後跨上去 */
    else if (!side) { add(0.6, [0, 2.6, -hl * 0.3], [0, 1, 2]); add(1.2); F.lock = 0.9; F.open = null; }
    else if (into) { let t = 0; if (Math.sign(la) !== side && Math.abs(lb) < hl) { t = 0.45; add(t, [0, 2.7, zs], [side * hw, 1, zs]); } else if (Math.abs(lb) > hl * 0.75) { t = 0.35; add(t, [side * (hw + 0.8), 1.62, Math.sign(lb) * hl * 0.8], [side * hw * 0.6, 0.9, zs]); }
      t += clamp(hyp(la - door[0], lb - door[2]) * 0.16, 0.3, t ? 0.36 : 0.6); add(t, door, [side * 0.2, 0.75, zs + 0.45]); F.open = [t - 0.25, t + 0.15]; t += 0.42; add(t, inn, [0, top - 0.28, zs + 1.5]);
      if (cab) { add(t + 0.3, [side * 0.25, eye[0], zs + 0.45], [0, eye[0] - 0.05, zs + 6]); F.shut = [t + 0.3, t + 0.6]; add(t + 0.7); } else { F.shut = [t + 0.1, t + 0.42]; add(t + 0.42, swing, [0, 0.95, 0.8]); add(t + 0.98); } F.lock = F.shut[1]; }
    else { let t = 0; if (cab) add(t = 0.4, [side * 0.25, eye[0], zs + 0.4], [side * 4, top - 0.2, zs + 3.4]); else add(t = 0.5, swing, [0, 0.9, 0.5]); F.open = [t - 0.2, t + 0.18]; add(t + 0.4, inn, cab ? [side * 4.5, top - 0.1, zs + 4] : [side * 0.3, 0.9, zs + 1.4]); add(t + 0.85); F.shut = [t + 0.62, t + 0.95]; F.lock = t + 0.7; }
    F.T = K[K.length - 1].t; this.film = F;
  }
  toCar(c, p) { const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), dx = p[0] - c.x - (c.ox || 0), dz = p[2] - c.z - (c.oz || 0); return [q * dx - s * dz, p[1] - (c.y ?? groundY(c.x, c.z)), s * dx + q * dz]; }
  /** 車門開合：回傳 { id, a }，a 為弧度（左正右負） */
  door(c) { const F = this.film; if (!F || F.c !== c || !F.open || !this.E.cars.parts[c.kind][F.id] || c.dmg?.gone(F.id)) return null; const a = smooth(...F.open, F.t) - smooth(...F.shut, F.t); return a > 0.002 ? { id: F.id, a: -F.side * a * 1.08 } : null; }
  reel(dt) { const F = this.film; if (!F) return; const o = F.t; F.t += dt; if (F.open) for (const m of [F.open[0] + 0.05, F.shut[1] - 0.05]) if (o < m && F.t >= m) this.audio.sfx('door'); if (F.t > Math.max(F.T, F.shut?.[1] || 0) || F.c.wreck) this.film = null; }
  /** 蓋在一般鏡頭之上：此時 C 已經是「當下真正的鏡頭」 */
  shoot(C, clip) {
    const F = this.film; if (!F || F.t >= F.T) return; const c = F.c, f = this.v3.set(0, 0, -1).applyQuaternion(C.quaternion), P = C.position, end = [this.toCar(c, [P.x, P.y, P.z]), this.toCar(c, [P.x + f.x * 5, P.y + f.y * 5, P.z + f.z * 5])], K = F.K, n = K.length; K[n - 1].p = end[0]; K[n - 1].l = end[1]; let i = 0; while (i < n - 2 && F.t > K[i + 1].t) i++;
    const h = K[i + 1].t - K[i].t, u = clamp((F.t - K[i].t) / h, 0, 1), a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u), e = u * u * (u - 1), tan = (k, w, x) => { if (!k || k === n - 1) return 0; const d0 = K[k].t - K[k - 1].t, d1 = K[k + 1].t - K[k].t; return ((K[k][w][x] - K[k - 1][w][x]) / d0 * d1 + (K[k + 1][w][x] - K[k][w][x]) / d1 * d0) / (d0 + d1); }, at = (w) => [0, 1, 2].map((x) => K[i][w][x] * (1 - a) + K[i + 1][w][x] * a + (b * tan(i, w, x) + e * tan(i + 1, w, x)) * h), p = at('p'), l = at('l');
    const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), gy = c.y ?? groundY(c.x, c.z), W = (v) => [c.x + (c.ox || 0) + q * v[0] + s * v[2], gy + v[1], c.z + (c.oz || 0) - s * v[0] + q * v[2]]; C.position.set(...W(p)); if (F.t / F.T < 0.85) clip(C.position); C.up.set(0, 1, 0); C.lookAt(...W(l)); const m = smooth(0, F.T, F.t); C.fov = F.fov + (C.fov - F.fov) * m;
  }
  /** 借一台車當場換上：原本的車停在後面，之後叫得到 */
  lend(kind, col) {
    const p = this.pl, G = this.game; if (p.foot || p.kind === kind || p.kind === HELI) return; const s = Math.sin(p.yaw), q = Math.cos(p.yaw), c = { x: p.x, z: p.z, y: undefined, on: null, yaw: p.yaw, pitch: 0, kind: p.kind, col: p.stolen || this.gar.col, own: !p.stolen, open: true, taken: true, dmg: p.dmg, hpv: G.health };
    for (const b of [8, 12, 17, 23]) { const g = { x: p.x - s * b, z: p.z - q * b }; c.x = g.x; c.z = g.z; if (!this.solids.inside(g.x, g.z, 1.5) && this.clear(g, c)) break; } this.loose(c); this.last = c; if (c.own) this.own = c; if (p.dmg) { this.crash.hurt.delete(p); this.crash.hurt.add(c); p.dmg = null; }
    p.kind = kind; p.stolen = col; p.roll = 0; p.base = MUL[kind]; G.health = 1; G.applyUpgrades(); this.audio?.sfx('door'); this.cut();
  }
  /** 偷來的車報廢，或被撞倒之後：自己的車送到身邊 */
  home() { const p = this.pl; if (p.stolen) { if (p.kind === HELI) Object.assign(p, { y: 0, pitch: 0, roll: 0, vx: 0, vz: 0, vy: 0 }, this.spot(p), { y: 0 }); this.crash.repair(); p.stolen = null; p.kind = this.gar.spec.kind; p.base = this.gar.spec.mul; this.game.applyUpgrades(); if (this.own) this.drop(this.own); this.own = null; this.cut(); } }
  /** 玩家身邊的停車點 */
  spot(c) {
    const p = this.pl;
    let g = null; if (p.on) { const q = probe(p.on, p.x, p.z), d = Math.sin(p.yaw) * q.tx + Math.cos(p.yaw) * q.tz < 0 ? -1 : 1; for (const a of [9, -9, 15, -15]) { const s = q.s + a * d; if (s < 4 || s > q.w.L - 4) continue; const r = at(q.id, s, -3 * d); g = { x: r.x, z: r.z, y: r.y, on: { id: q.id, i: r.i }, yaw: Math.atan2(r.tx * d, r.tz * d), pitch: -Math.atan(r.k * d) }; if (this.clear(g, c)) break; } }
    else { const dx = Math.abs(p.x - Math.round(p.x / P) * P), dz = Math.abs(p.z - Math.round(p.z / P) * P), ax = dz < dx ? 1 : 0, k = clamp(Math.round((ax ? p.z : p.x) / P), -N, N), run = ax ? p.x : p.z, f = ax ? Math.sin(p.yaw) : Math.cos(p.yaw), d = f < 0 ? -1 : 1; for (const a of [9, -9, 15, -15, 22, -22]) { const s = clamp(run + a * d, -N * P, N * P), l = halfW(k) > 10 ? 9 : cutAt(ax, k * P, s, 14) ? 9 : 4; g = ax ? { x: s, z: k * P + l * d, yaw: d * Math.PI / 2 } : { x: k * P - l * d, z: s, yaw: d > 0 ? 0 : Math.PI }; g.y = g.on = undefined; g.pitch = 0; if (this.clear(g, c)) break; } }
    return g;
  }
  fix(c) { if (!c.wreck) return false; const fee = this.game.rep.has('tow') ? 0 : Math.min(300, this.game.data.money); c.wreck = 0; c.hpv = 1; c.hp = c.hv = undefined; c.hy = 0; this.crash.hurt.delete(c); c.dmg = null; if (fee) this.game.pay(-fee, '拖吊維修'); return true; }
  /** 直接送到身邊：只用在被擊倒、畫面本來就會切換的時候 */
  bring() { const c = this.own; if (!c) return; this.fix(c); Object.assign(c, this.spot(c), { drv: null, down: 0, v: 0, ox: 0, oz: 0, oy: 0, vox: 0, voz: 0, fresh: true }); }
  /** 叫車：車子從停的地方自己開過來 */
  recall() {
    const c = this.own, p = this.pl, G = this.game; if (!c) return; const d = hyp(c.x - p.x, c.z - p.z); if (c.drv) return this.toast(`車子在路上，還有 ${Math.round(d)} 公尺`); if (d < 12 && !c.wreck && Math.abs((c.y || 0) - p.y) < 3) return this.toast('車子就在旁邊');
    const R = rng((performance.now() | 0) + 7), D = new Driver(R, c.kind, this.gar.col), tow = this.fix(c), k = G.rep.valet; if (tow || (k > 1 && d > 170 && !G.sight(c, 300))) { const [a, b] = k > 1 ? [90, 160] : [110, 190]; for (let t = 0, r = 0; t < 30; t++) { D.place(p.x, p.z, a, b); r = hyp(D.x - p.x, D.z - p.z); if (r > a && r < b && !G.sight(D, b)) break; } /* 一次抽四十個地點不一定抽得到附近的 */ D.w = null; Object.assign(c, { x: D.x, z: D.z, y: D.y, on: D.on ? { ...D.on } : null, yaw: D.yaw, fresh: true }); } // 報廢的車由拖吊場從附近送來；和小滿有交情，停太遠的車也是
    c.down = 0; D.land(); Object.assign(D, { x: c.x, z: c.z, y: c.y, on: c.on ? { ...c.on } : null, yaw: c.yaw, v: 0, turn: null, w: null, off: 4, t: 0, idle: 0, px: c.x, pz: c.z }); c.drv = D; this.plan(c); this.audio.sfx('accept'); this.toast(`你的車開過來了，約 ${Math.max(3, Math.round(D.len / (17 * k) + 3))} 秒`, 2600);
  }
  plan(c) { const D = c.drv, p = this.pl; D.goal = this.spot(c); D.at = [p.x, p.z]; const r = this.game.go({ x: D.x, z: D.z, on: D.on, yaw: D.yaw }, D.goal); D.len = 0; for (let i = 1; i < r.length; i++) D.len += hyp(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); D.setPath(r); }
  /** 自動開車：沿導航路徑走，最後 22 公尺慢慢靠過去停好 */
  chauffeur(c, dt) {
    const D = c.drv, p = this.pl, G = this.game; if (c.wreck) { c.drv = null; return; } D.ox += c.ox; D.oz += c.oz; D.oy += c.oy; D.vox += c.vox; D.voz += c.voz; c.ox = c.oz = c.oy = c.vox = c.voz = 0; D.t += dt;
    if (p.foot && (D.pt = (D.pt || 0) - dt) <= 0 && hyp(p.x - D.at[0], p.z - D.at[1]) > 12) { D.pt = 1; this.plan(c); } const g = D.goal, d = hyp(g.x - D.x, g.z - D.z), same = Math.abs((D.y || 0) - (g.y || 0)) < 2.5, s = Math.sin(D.yaw), q = Math.cos(D.yaw), dx = p.x - D.x, dz = p.z - D.z, f = dx * s + dz * q, l = Math.abs(dx * q - dz * s), block = p.foot && f > 0 && f < 4 + D.v * 0.9 && l < 1.7 && Math.abs((D.y || 0) - p.y) < 2.5;
    const T = (G.traffic || []).filter((o) => o !== c); T.pl = p; if (block) { D.drive(dt, D.x + s * 9, D.z + q * 9, 0, this.solids, T); D.v = Math.max(0, D.v - 20 * dt); } else if (d < 22 && same) { D.stuckT = 0; D.drive(dt, g.x, g.z, clamp(d * 0.8, 2.2, 9), this.solids, T); } else if (D.path?.length > 1) D.follow(dt, (d > 140 ? 30 : 21) * G.rep.valet, this.solids, T, 13 * Math.sqrt(G.rep.valet));
    const near = hyp(D.x - p.x, D.z - p.z); D.idle += dt; if (hyp(D.x - D.px, D.z - D.pz) > 7) { D.idle = 0; D.px = D.x; D.pz = D.z; }
    if (D.idle > 7 && !block) { D.idle = 0; if (near > 40 && !G.sight(c, 120) && D.path?.length > 1) { const e = D.path[Math.min(D.seg + 1, D.path.length - 1)]; if ((!e.w || !D.path[D.seg].w) && hyp(e.x - p.x, e.z - p.z) > 40) { D.x = e.x; D.z = e.z; D.on = null; D.y = undefined; c.fresh = true; } } this.plan(c); } // 卡住又沒人看見：從下一個路口接著開
    Object.assign(c, { x: D.x, z: D.z, y: D.y, on: D.on ? { ...D.on } : null, yaw: D.yaw, pitch: D.pitch || 0, v: D.v, brake: Math.max(0, D.brake) });
    /* 要停在走得到的那一條路上：隔著護欄或在地下道裡，看起來很近也不算到 */ const deck = (o) => (o && !BY[o.id].flat ? o.id : 0), here = deck(D.on) === deck(g.on); if (D.t > 75 && near < 90) { c.drv = null; this.bring(c); this.toast('你的車到了'); return; }
    if (same && here && (d < 2.4 || (near < 7 && D.v < 3) || (d < 9 && D.idle > 3))) { c.drv = null; c.v = 0; c.brake = 0; this.toast('你的車到了'); }
  }
  free(x, z) { const p = this.pl; if (Math.abs(x) > RIM - 1 || z > RIM - 1 || z < WATER_Z + 1.6) return false; if (p.on && !probe(p.on, x, z).w.flat) return !rails(p.on, x, z, 0.42); return !this.solids.push(x, z, 0.42); }
  clear(g, me) { return this.all().every((c) => c === me || Math.abs((c.y || 0) - (g.y || 0)) > 2.5 || hyp(c.x - g.x, c.z - g.z) > 5.5) && hyp(g.x - this.pl.x, g.z - this.pl.z) > 3; }
  all() { return [...this.tr.cars, ...this.tr.parked, ...this.tr.loose, ...this.game.cops]; }
  /** 車子真的在那條立體道路上才算（高度與橫向都要對得上），記號過期就當作在地面 */
  real(c) { if (c.on) { const q = probe(c.on, c.x + (c.ox || 0), c.z + (c.oz || 0)); if (!q.end && Math.abs(q.h - (c.y || 0)) < 1.6 && Math.abs(q.lat) < q.hw + 1) return { ...c.on }; } return this.way(c); }
  way(c) { if (c.y === undefined || Math.abs(c.y) < 0.3) return null; const q = surface(c.x, c.z, c.y); return q ? { id: q.id, i: q.i } : null; }

  // ---------- 脫離原本駕駛的車 ----------
  loose(c) { Object.assign(c, { ox: 0, oz: 0, oy: 0, vox: c.vox || 0, voz: c.voz || 0, voy: 0, brake: -0.2, v: 0, lid: ++uid, fresh: true }); c.on ??= this.way(c); this.tr.loose.push(c); return c; }
  drop(c) { for (const l of [this.tr.loose, this.tr.parked]) { const i = l.indexOf(c); if (i >= 0) { const e = l.pop(); if (e !== c) { l[i] = e; e.fresh = true; } } } }
  physics(c, dt) {
    // 停著的車：被撞開之後滑一段再停下
    const kick = hyp(c.vox, c.voz); if (kick < 0.03 && !c.ox && !c.oz && !c.voy) return; const k = Math.exp(-dt * 3.2), n = Math.max(1, Math.ceil(kick * dt / 0.6)), h = dt / n; c.yaw = wrap(c.yaw + c.oy + c.voy * dt); c.x += c.ox; c.z += c.oz; c.ox = c.oz = c.oy = 0;
    for (let i = 0; i < n; i++) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); c.x += c.vox * h; c.z += c.voz * h; const w = ride(c); c.y = w ? w.h : undefined; c.pitch = w ? -Math.atan(w.k * (s * w.tx + q * w.tz)) : 0; const l = HS[c.kind][1] * 0.58;
      for (const o of [l, 0, -l]) { const x = c.x + s * o, z = c.z + q * o; let b = c.on && !w?.w.flat ? rails(c.on, x, z, 0.98) : this.solids.push(x, z, 0.98); if (!b && !(c.on && !w?.w.flat)) { const L = RIM - 1; b = Math.abs(x) > L ? { nx: -Math.sign(x), nz: 0, d: Math.abs(x) - L } : z > L ? { nx: 0, nz: -1, d: z - L } : z < WATER_Z + 2.2 ? { nx: 0, nz: 1, d: WATER_Z + 2.2 - z } : null; } if (!b) continue; c.x += b.nx * b.d; c.z += b.nz * b.d; } }
    c.vox *= k; c.voz *= k; c.voy *= k; if (hyp(c.vox, c.voz) < 0.03) c.vox = c.voz = 0; if (Math.abs(c.voy) < 0.02) c.voy = 0;
  }
  // ---------- 駭入 ----------
  /** 行駛中的車：駭入期間煞停，解鎖後換成一輛停在原地、可以上的車；車流另外補一輛到遠處 */
  halt(c, on) { if (c.path === undefined && this.tr.cars.includes(c)) c.halt = on; }
  seize(c) { if (!this.tr.cars.includes(c)) return c; const q = { x: c.x + c.ox, z: c.z + c.oz, y: c.y, on: this.real(c), yaw: wrap(c.yaw + c.oy), pitch: c.pitch || 0, kind: c.kind, col: c.col, mass: c.mass, dmg: c.dmg, hp: c.hp }; if (c.dmg) { this.crash.hurt.delete(c); this.crash.hurt.add(q); } c.halt = false; c.place(this.pl.x, this.pl.z, 130, 260); return this.loose(q); }
  get unlockT() { return UNLOCK * this.game.rep.pick * (this.game.inside?.fast ?? 1); }
  can(c) { return !(c.kind === MOTO && this.tr.cars.includes(c)) /* 上面有人騎 */ && !c.own && !c.wreck && !c.open && !(c.wait > this.time); }
  /** 騎士摔下來、還沒人扶的路上機車：不用解鎖，直接騎走 */
  fallen(c) { return c.kind === MOTO && !c.wreck && Math.abs(c.down || 0) === 1 && this.tr.cars.includes(c); }
  grabBike(c) { const down = c.down; this.spill?.robbed(c); const o = this.seize(c); o.down = down; o.open = true; this.target = null; this.enter(o); }
  hack(c) { if (!this.on || this.job || !this.can(c)) return; this.target = c; this.job = { c, t: 0 }; this.halt(c, true); this.audio.sfx('hack'); }
  blocked(c, d) { const p = this.pl, n = Math.ceil(d / 2), y = Math.abs(p.y) > 2 || Math.abs(c.y || 0) > 2; if (y) return p.on?.id !== (c.on || this.way(c))?.id; for (let i = 1; i < n; i++) { const x = p.x + (c.x - p.x) * i / n, z = p.z + (c.z - p.z) * i / n; for (const s of this.solids.near(x, z)) { if (s.hx < 1.4 || s.hz < 1.4) continue; const dx = x - s.x, dz = z - s.z, a = s.yaw || 0; if (Math.abs(Math.cos(a) * dx - Math.sin(a) * dz) < s.hx && Math.abs(Math.sin(a) * dx + Math.cos(a) * dz) < s.hz) return true; } } return false; }
  scan() {
    const p = this.pl, fx = Math.sin(p.yaw) * Math.cos(this.e), fz = Math.cos(p.yaw) * Math.cos(this.e), fy = Math.sin(this.e), ey = p.y + this.h + EYE; let best = null, bs = 1, near = null, nd = 1.5;
    for (const c of [...this.tr.parked, ...this.tr.loose, ...this.tr.cars]) { const dx = c.x + (c.ox || 0) - p.x, dz = c.z + (c.oz || 0) - p.z; if (Math.abs(dx) > REACH || Math.abs(dz) > REACH) continue; const y = c.y ?? groundY(c.x, c.z), dy = y + 0.75 - ey, d = hyp(dx, dz), H = c.kind === HELI; if (Math.abs(y - p.y - (H ? this.h : 0)) > 4 || d > REACH) continue;
      if (d < 6 && !c.wreck && Math.abs(y - p.y - (H ? this.h : 0)) < 1.5) { const [a, b] = this.local(c, p.x, p.z), h = HS[c.kind], e = hyp(Math.max(0, Math.abs(a) - h[0]), Math.max(0, Math.abs(b) - h[1])) - (c.own ? 0.9 : 0) /* 自己的車優先：摔倒的機車常常就在別台車旁邊 */; if (e < nd && (H || this.h < 1.6)) { nd = e; near = c; } }
      if (!this.can(c)) continue; const a = dx * fx + dy * fy + dz * fz; if (a < 0.5) continue; const off = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - a * a)) / (2 + d * 0.05); if (off < bs && !this.blocked(c, d)) { bs = off; best = c; } }
    this.near = near; if (!this.job) this.target = best;
  }
  local(c, x, z) { const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), dx = x - c.x - (c.ox || 0), dz = z - c.z - (c.oz || 0); return [q * dx - s * dz, s * dx + q * dz]; }

  // ---------- 每幀 ----------
  /** 無論在車上或步行都要跑：停在路上的車與解鎖進度 */
  world(dt, time) {
    this.time = time; const p = this.pl, L = this.tr.loose;
    this.reel(dt); for (const c of L) { if (c.drv) this.chauffeur(c, dt); else this.physics(c, dt); if (c.on) c.side = false; else { const f = (v) => { const k = clamp(Math.round(v / P), -N, N); return Math.abs(v - k * P) > (halfW(k) > 10 ? 10.5 : 5.9); }; c.side = f(c.x) && f(c.z); } }
    for (const c of [...L]) if (!c.own && (hyp(c.x - p.x, c.z - p.z) > (c.kind === HELI ? 900 : 260) || (c.wreck && time - c.wreck > 30 && hyp(c.x - p.x, c.z - p.z) > 90) || (L.length > 16 && c.kind !== HELI && hyp(c.x - p.x, c.z - p.z) > 90))) { this.crash.hurt.delete(c); this.drop(c); }
    const J = this.job; if (J) { if (!this.on || J.c.wreck || hyp(J.c.x - p.x, J.c.z - p.z) > REACH + 8) { this.halt(J.c, false); this.job = null; } else if ((J.t += dt) >= this.unlockT) { this.job = null; const c = J.c, ok = () => { const o = this.seize(c); o.open = true; this.target = null; this.audio.sfx('accept'); this.toast(c.kind === MOTO ? '機車已解鎖' : '車門已解鎖'); }; if (!this.breach || !this.play) ok(); else this.breach({ title: NAME[c.kind] || '車輛', risk: '觸發警報，8 秒後才能再試', level: [8, 11, 7].includes(c.kind) ? 2 : 1, ease: this.game.rep.hack, done: (y) => { if (y) return ok(); this.halt(c, false); c.wait = this.time + 8; this.game.crime(0.3, '觸發車子的警報'); this.toast('觸發防盜警報，8 秒後才能再試'); } }); } }
  }
  /** 蹲下：走得慢、沒有腳步聲、比較難被看到，矮掩體擋得住。快跑、跳、離地會自動站起來 */
  duck(v = !this.low) { if (v && (!this.on || this.air || this.pull || this.wing || this.film || this.talk)) return; if (!!this.low === v) return; this.low = v; this.audio.sfx('step'); }
  /** 身高比例：站著 1，全蹲約一半。敵人看不看得到、打不打得到都用這個 */
  get tall() { return 1 - 0.48 * (this.cr || 0); }
  look(dx, dy, k = 0.0026) { k *= this.zoom ?? 1; /* 開瞄具時轉得慢 */ this.pl.yaw = wrap(this.pl.yaw - dx * k); this.e = clamp(this.e - dy * k, -1.35, 1.35); }
  step(dt, i) { // i：{ f 前後, s 左正右負, run, jump }
    if (this.low && (i.burst || (i.jump && !this.jumped) || this.air || this.pull || this.wing)) { if (i.jump) this.jumped = true; this.duck(false); } this.cr = (this.cr || 0) + ((this.low ? 1 : 0) - (this.cr || 0)) * Math.min(1, dt * 11);
    if (this.wing) return this.wing.step(dt, i); const p = this.pl, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, m = hyp(i.f, i.s), top = this.low ? 1.9 : i.run && i.f > 0.2 ? 7.4 * (this.game.inside?.run ?? 1) : 3.4, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), g = m > 0.05 ? Math.min(1, m) * top / m : 0, wx = (sy * i.f + cy * i.s) * g, wz = (cy * i.f - sy * i.s) * g; this.safe -= dt; p.hit = Math.max(0, p.hit - dt * 2.4); if (this.safe < this.game.rep.early - 4) this.hp = Math.min(1, this.hp + dt * 0.12 * this.game.rep.mend * (this.game.ware?.has('heart') ? 2 : 1));
    this.carry(); for (let a = 0; a < n; a++) {
      if (this.pull) { this.hoist(h); continue; } const air = this.air, k = 1 - Math.exp(-h * (air ? 2.2 : 11)); p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; if (i.jump && !this.jumped) this.jump(wx, wz, m); const x0 = p.x, z0 = p.z; p.x += p.vx * h; p.z += p.vz * h;
      let w = ride(p); if (w?.w.up && !w.w.coil && this.air && this.h > 0.9 && p.y > 3) { /* 跳過高架的矮護欄：跳得夠高就翻得出去，之後照一般墜落（可以張開滑翔翼） */ if (Math.abs(w.lat) > w.hw + 0.35) { const Y = p.y + this.h; p.on = null; w = null; p.y = groundY(p.x, p.z); this.h = Y - p.y; } } else if (p.on && !w?.w.flat) { for (let t = 0; t < 2; t++) { const b = rails(p.on, p.x, p.z, 0.42); if (b) this.stop(b); } } else { for (let t = 0; t < 3; t++) { const b = this.climb.push(p.x, p.z, p.y + this.h, 0.34); if (b) this.stop(b); } const L = RIM - 0.6; if (Math.abs(p.x) > L) this.stop({ nx: -Math.sign(p.x), nz: 0, d: Math.abs(p.x) - L }); if (p.z > L) this.stop({ nx: 0, nz: -1, d: p.z - L }); if (p.z < WATER_Z + 1.4) this.stop({ nx: 0, nz: 1, d: WATER_Z + 1.4 - p.z }); }
      if (!p.on && this.climb.solid(p.x, p.z, p.y + this.h, -0.02) && !this.climb.solid(x0, z0, p.y + this.h, -0.02)) { p.x = x0; p.z = z0; p.vx = p.vz = 0; } // 夾在岸邊與牆之間：退回原位
      const y = w ? w.h : groundY(p.x, p.z), y0 = p.y; p.y += (y - p.y) * Math.min(1, h * 18); if (this.h > 0) this.h = Math.max(0, this.h - (p.y - y0)); // 腳的高度 = 路面 + h
      const feet = p.y + this.h, up = w && !w.w.flat, dk = this.h > 0.2 || this.air ? this.under() : null, base = up ? p.y : Math.max(this.climb.floor(p.x, p.z, feet + (this.vh > 0 ? 0.05 : STEP), p.y), dk && dk.top <= feet + (this.vh > 0 ? 0.05 : STEP) ? dk.top : p.y, p.y), H = base - p.y;
      if (this.air) { if (!this.told && this.vh < -5 && this.gap() > 9) { this.told = true; this.toast('再按一次跳，張開滑翔翼', 2600); } this.vh -= 14 * h; const o = this.h; this.h += this.vh * h; if (this.vh > 0 && !up && this.climb.room(p.x, p.z, feet + 1.5, feet + 1.78, 0.1)) this.vh = 0; if (this.vh <= 0 && this.h <= H && o >= H - STEP) this.land(H); else if (m > 0.3 && this.vh < 2.5 && !up) this.grab(wx, wz, 1.95); }
      else if (this.h - H > 0.6) { this.air = true; this.vh = 0; this.jc = 1; } /* 走出邊緣 */ else { const d = H - this.h; this.h = H; this.lift -= d; }
    }
    this.lift *= Math.exp(-dt * 13); if (!i.jump) this.jumped = false; this.cars(); { const u = !this.air && !this.pull && this.h > 0.3 ? this.under() : null; this.deck = u && Math.abs(u.top - p.y - this.h) < 0.12 ? { c: u.c, a: u.a, b: u.b, yaw: u.c.yaw + (u.c.oy || 0) } : null; }  p.speed = hyp(p.vx, p.vz);
    const v = p.speed; if (!this.air && !this.pull && v > 0.6) { const o = this.phase; this.phase += v * dt / (v > 5 ? 1.25 : 0.82); if (Math.floor(this.phase) !== Math.floor(o) && !this.low) this.audio.sfx('step'); } this.bob += ((this.air ? 0 : clamp(v / 7.4, 0, 1)) - this.bob) * Math.min(1, dt * 7); this.scan();
  }
  /** 跳：地上一次、空中再一次；面前有搆得到的邊緣就直接攀上去 */
  jump(wx, wz, m) {
    this.jumped = true; const p = this.pl, up = p.on && Math.abs(p.y) > 1; if (this.air && (this.jc > (this.game.ware?.has('legs') ? 2 : 1) || this.vh < -3) && this.gap() > 5) { this.wing = new Wing(this); return; } if (this.jc > (this.game.ware?.has('legs') ? 2 : 1)) return; if (!up && this.grab(m > 0.2 ? wx : Math.sin(p.yaw), m > 0.2 ? wz : Math.cos(p.yaw), this.air ? 2.05 : 1.75)) return;
    this.vh = (this.jc ? 5.7 : 5.1) * (this.game.ware?.has('legs') ? 1.24 : 1); if (this.jc) this.audio.sfx('leap'); this.jc++; this.air = true; if (this.h <= 0) this.h = 0.001;
  }
  /** 腳下離最近的落腳處多高 */
  gap() { const p = this.pl, y = p.y + this.h; return p.on && Math.abs(p.y) > 1 ? this.h : y - this.climb.floor(p.x, p.z, y + 0.1, p.y); }
  /** 攀上邊緣：先往上拉、再往前翻 */
  grab(wx, wz, reach) {
    const p = this.pl, l = hyp(wx, wz); if (l < 0.2 || this.pull) return false; const g = this.climb.ledge(p.x, p.z, wx / l, wz / l, p.y + this.h, reach, p.y); if (!g) return false; const d = g[2] - p.y - this.h; this.pull = { t: 0, T: 0.22 + d * 0.17, a: [p.x, p.z, p.y + this.h], b: g }; p.vx = p.vz = 0; this.vh = 0; this.audio.sfx('grab'); return true;
  }
  hoist(h) { const p = this.pl, q = this.pull, [a, b] = [q.a, q.b]; q.t += h; const u = Math.min(1, q.t / q.T), e = smooth(0, 0.72, u), f = smooth(0.5, 1, u); p.x = a[0] + (b[0] - a[0]) * f; p.z = a[1] + (b[1] - a[1]) * f; const y = a[2] + (b[2] - a[2]) * e; p.y += (groundY(p.x, p.z) - p.y) * Math.min(1, h * 18); this.h = Math.max(0.001, y - p.y); this.bob *= 0.98; if (u >= 1) { this.pull = null; this.air = false; this.jc = 0; this.vh = 0; } }
  land(H) { const v = -this.vh; this.h = H; this.vh = 0; this.air = false; this.jc = 0; this.lift -= Math.min(0.28, v * 0.022); this.audio.sfx('step'); if (v > (this.game.ware?.has('legs') ? 17 : 12.5)) { this.safe = 0; this.fell = true; this.hurt(Math.min(0.75, (v - 12) * 0.075)); this.fell = false; } } // 約五公尺半以上才會受傷
  stop(b) { const p = this.pl; p.x += b.nx * b.d; p.z += b.nz * b.d; const v = p.vx * b.nx + p.vz * b.nz; if (v < 0) { p.vx -= b.nx * v; p.vz -= b.nz * v; } }
  /** 車身表面的高度：第一次用到才從模型算出每 20 公分一格的高度圖，引擎蓋、車頂、後車廂都能站 */
  skin(kind) {
    return (this.skins ||= {})[kind] ||= (() => { const S = 0.2, [hw, hl] = HS[kind], W = Math.ceil((hw + 0.3) / S) * 2 + 1, L = Math.ceil((hl + 0.3) / S) * 2 + 1, G = new Float32Array(W * L), cx = W >> 1, cz = L >> 1, P = unweld(this.E.cars.raster[kind]).pos, put = (x, y, z) => { const i = Math.round(x / S) + cx, j = Math.round(z / S) + cz; if (i >= 0 && j >= 0 && i < W && j < L && y > G[j * W + i]) G[j * W + i] = y; };
      for (let t = 0; t < P.length; t += 9) { const e = Math.max(Math.abs(P[t] - P[t + 3]), Math.abs(P[t + 2] - P[t + 5]), Math.abs(P[t] - P[t + 6]), Math.abs(P[t + 2] - P[t + 8]), Math.abs(P[t + 3] - P[t + 6]), Math.abs(P[t + 5] - P[t + 8])), n = Math.min(24, Math.max(1, Math.ceil(e / S * 1.5))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(P[t] * w + P[t + 3] * u + P[t + 6] * v, P[t + 1] * w + P[t + 4] * u + P[t + 7] * v, P[t + 2] * w + P[t + 5] * u + P[t + 8] * v); } }
      return (a, b) => { const x = Math.max(0, Math.min(W - 1.001, a / S + cx)), z = Math.max(0, Math.min(L - 1.001, b / S + cz)), i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, o = j * W + i; return (G[o] * (1 - u) + G[o + 1] * u) * (1 - v) + (G[o + W] * (1 - u) + G[o + W + 1] * u) * v; }; })();
  }
  /** 腳下的車：回傳 { c, top 世界高度, a, b }，沒有就是 null */
  under(r = 0.12) {
    const p = this.pl; let best = null; for (const c of this.all()) { if (Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > 9 || Math.abs((c.y || 0) - p.y - (c.kind === HELI ? this.h : 0)) > 2.6 || (c.kind !== HELI && (Math.abs((c.y || 0) - p.y) > 2 || this.h > 4))) continue; const [a, b] = this.local(c, p.x, p.z), H = HS[c.kind]; if (Math.abs(a) > H[0] + r || Math.abs(b) > H[1] + r) continue; const top = (c.y ?? groundY(c.x, c.z)) + this.skin(c.kind)(clamp(a, -H[0] + 0.1, H[0] - 0.1), clamp(b, -H[1] + 0.1, H[1] - 0.1)); if (!best || top > best.top) best = { c, top, a, b }; } return best;
  }
  /** 站在車上時跟著車走（含轉彎） */
  carry() { const D = this.deck, p = this.pl; if (!D || this.air || this.pull) return; const c = D.c; if (!this.all().includes(c)) { this.deck = null; return; } const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), x = c.x + (c.ox || 0) + q * D.a + s * D.b, z = c.z + (c.oz || 0) - s * D.a + q * D.b; if (hyp(x - p.x, z - p.z) > 3) { this.deck = null; return; } p.x = x; p.z = z; p.yaw = wrap(p.yaw + wrap(y - D.yaw)); }
  cars() { // 車身是方塊，人是圓；被移動中的車頂到會受傷
    const p = this.pl; for (const c of this.all()) { if (Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > 9 || Math.abs((c.y || 0) - p.y - (c.kind === HELI ? this.h : 0)) > 2.6 || (c.kind !== HELI && (Math.abs((c.y || 0) - p.y) > 2 || this.h > 4))) continue; const [a, b] = this.local(c, p.x, p.z), H = HS[c.kind], ox = H[0] + 0.36 - Math.abs(a), oz = H[1] + 0.36 - Math.abs(b); if (ox <= 0 || oz <= 0) continue;
      const feet = p.y + this.h, top = (c.y ?? groundY(c.x, c.z)) + this.skin(c.kind)(clamp(a, -H[0] + 0.1, H[0] - 0.1), clamp(b, -H[1] + 0.1, H[1] - 0.1)); if (feet > top - STEP) continue; /* 腳已經在車身上面 */ if (this.air && Math.min(ox, oz) > 0.5 && feet > top - 1) { const d = top - feet; this.lift -= d; this.vh = 0; this.land(this.h + d); continue; } // 人已經在車子上方、只差一點：撐上去，不要彈開
      const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), sx = Math.sign(a) || 1, sz = Math.sign(b) || 1, [nx, nz, d] = ox < oz ? [q * sx, -s * sx, ox] : [s * sz, q * sz, oz]; this.stop({ nx, nz, d }); const v = c.parked ? 0 : c.v || 0, vn = (s * nx + q * nz) * v; if (vn > 3 && !c.own) { p.vx = nx * vn * 0.8; p.vz = nz * vn * 0.8; this.vh = Math.min(3.5, vn * 0.25); this.air = true; this.jc = 1; this.h = Math.max(this.h, 0.01); this.hurt(vn / (this.game.cops.includes(c) ? 40 : 24)); } }
  }
  hurt(k) {
    if (!this.on || this.safe > 0 || k < 0.05) return; this.safe = 0.7; k *= (this.game.inside?.tough ?? 1) * (this.game.ware?.has('heart') ? 0.7 : 1); this.hp -= k; this.pl.hit = clamp(0.3 + k, 0, 1); this.audio.crash?.(0.3 + k * 0.4); if (this.hp > 0 || this.spare()) return;
    this.down(this.fell ? '你從高處摔了下來' : '你被撞倒了');
  }
  shot(k) { if (!this.on) return; this.hp -= k * (this.game.inside?.tough ?? 1) * (this.game.ware?.has('heart') ? 0.7 : 1); this.safe = Math.min(this.safe, 0); this.pl.hit = Math.max(this.pl.hit, 0.3); if (this.hp <= 0 && !this.spare()) this.down('你中彈倒下了'); }
  /** 柯醫師的備用心跳：倒下前先救一次，三分鐘後才能再用 */
  spare() { if (this.time < (this.ready ?? 0) || !this.game.rep.friend('ke')) return false; this.ready = this.time + 180; this.hp = 0.4; this.safe = 1.2; this.toast('備用心跳啟動。柯醫師：下一顆要等三分鐘', 3200); return true; }
  down(why) {
    const G = this.game, gig = !!G.cur?.walk, job = gig || !!G.cur?.beat, fee = job ? 0 : Math.min(200, Math.round(G.data.money * 0.08)); if (gig) G.fail(why); this.hp = 1; this.wing = null; this.low = false; if (G.dens) G.dens.fail = true; if (G.street) G.street.fail = true; if (G.turf) { G.turf.amb.fail = true; G.turf.ko = true; } this.vh = this.h = 0; this.air = false; this.pull = null; G.standDown(true); if (!this.own) return; this.bring(); this.enter(this.own, true); if (!gig) this.toast(job ? `${why}，任務繼續` : fee ? `${why}，醫療費 $${fee}` : why, 3500); if (fee) G.pay(-fee, '醫療費');
  }
  /** 臉貼著牆時整個畫面只剩一片暗牆：身後有空位就把鏡頭往後退一點（最多 0.8 公尺） */
  ease(C, s, c) {
    const p = this.pl, dt = clamp(this.time - (this.ct ?? this.time), 0, 0.1); this.ct = this.time; let w = 0; if (this.h < 0.5 && Math.abs(p.y) < 1 && !p.on && !this.air && !this.talk && !this.film && !this.wing) { let d = 0.3; while (d < 1.3 && !this.solids.inside(p.x + s * d, p.z + c * d, 0)) d += 0.1; if (d < 1.25) { const room = 1.3 - d; while (w < room && w < 0.8 && !this.solids.inside(p.x - s * (w + 0.35), p.z - c * (w + 0.35), 0.12)) w += 0.1; } }
    this.pull0 = (this.pull0 || 0) + (w - (this.pull0 || 0)) * Math.min(1, dt * 7); if (this.pull0 > 0.01) { C.position.x -= s * this.pull0; C.position.z -= c * this.pull0; }
  }
  camera(C) { const p = this.pl, b = this.bob, a = this.phase * Math.PI, y = p.y + this.h + (this.lift || 0) + EYE - 0.72 * (this.cr || 0) + Math.abs(Math.sin(a)) * 0.055 * b - 0.03 * b, sw = Math.sin(a) * 0.03 * b, s = Math.sin(p.yaw), c = Math.cos(p.yaw), k = Math.cos(this.e), h = p.hit * 0.06; C.position.set(p.x + c * sw + Math.sin(this.time * 61) * h, y + Math.sin(this.time * 73) * h, p.z - s * sw); C.up.set(c * sw * 0.18, 1, -s * sw * 0.18); C.lookAt(C.position.x + s * k, C.position.y + Math.sin(this.e), C.position.z + c * k); if (this.wing) { const r = this.wing.roll * 0.5; C.up.set(-Math.cos(p.yaw) * Math.sin(r), Math.cos(r), Math.sin(p.yaw) * Math.sin(r)); C.lookAt(C.position.x + s * k, C.position.y + Math.sin(this.e), C.position.z + c * k); } C.up.set(0, 1, 0); this.ease(C, s, c); C.fov = 70 + 7 * clamp((p.speed - 3.4) / 4, 0, 1) - (this.lean || 0); }
  /** 滑鼠鎖定；不支援（內嵌頁、手機）時改用拖曳環視 */
  lock() { if (this.touch || document.body.classList.contains('pad')) return; try { $('gl').requestPointerLock?.()?.catch?.(() => {}); } catch { /* 改用拖曳 */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  hud(cam) {
    this.game.ware?.hud(cam);
    const p = this.pl, on = this.on, G = this.game, set = (id, h) => { if ($(id).hidden !== h) $(id).hidden = h; }; set('foot', !on); if (this.tkc !== !!this.talk) document.body.classList.toggle('meet', this.tkc = !!this.talk);
    const s = G.state, near = this.near, gp = this.film ? null : on ? G.gigs.prompt : G.beats.burn, idle = !G.tied && !(G.dead > 0) && hyp(p.vx, p.vz) < 1.5, txt = this.film || this.talk || this.spill?.mine ? '' : gp ? gp.t : on ? (this.job ? '' : near ? (near.kind === HELI ? '登機' : near.own || near.open ? (near.down ? '扶起機車' : '上車') : this.fallen(near) ? '騎走機車' : this.can(near) ? '解鎖車門' : '') : this.target ? '解鎖車門' : '') : idle && !s.near && !this.auto() ? (this.sky?.on ? (this.sky.down ? '下機' : '') : '下車') : ''; if (this.touch) { const n = gp ? gp.t : !on ? (this.brake ? '停車中' : '下車') : near && !this.job && (near.own || near.open || this.fallen(near)) ? '上車' : this.target ? '解鎖' : this.own?.drv ? Math.round(hyp(this.own.x - p.x, this.own.z - p.z) / 5) * 5 + ' m' : '叫車'; if (n !== this.tn) { this.tn = n; $('tf').textContent = n; } $('tf').classList.toggle('on', !!this.brake); $('tf').classList.toggle('gp', !!gp); } if (txt !== this.ut) { this.ut = txt; $('use').hidden = !txt; $('use').innerHTML = txt && `${this.kbd(on && (gp?.k === 'meet' || gp?.k === 'say') ? 'say' : on ? 'f' : 'out')}${txt}`; } G.gigs.hud(); { const st = on && !this.film && !this.talk ? (this.low ? ['low', '蹲下', 0] : null) : null, e = $('stl'), k = st ? st[0] + st[1] + !!this.low : ''; if (k !== this.stk) { this.stk = k; e.hidden = !st; if (st) { e.className = st[0]; e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${this.low ? 'M14 4a2 2 0 1 0 .01 0M12 9l-4 4 5 2-1 5M8 13l-3 5M12 9l4 3 3-1' : 'M12 2.500a2 2 0 1 0 .01 0M12 8v7M12 9l-4 4M12 9l4 4M12 15l-3 6.500M12 15l3 6.500'}"/></svg><b>${st[1]}</b><u></u>`; } } if (st) e.lastChild.style.transform = `scaleX(${st[2].toFixed(2)})`; } if (!on) return;
    const c = gp || G.gigs.job || G.gigs.brk ? null : this.target, J = this.job; set('tgt', !c); set('hack', !c); $('fhp').style.width = this.hp * 100 + '%'; if (!c) return;
    // 框住目標：八個角投影到畫面
    const m = [], y = c.yaw + (c.oy || 0), H = HS[c.kind], cx = c.x + (c.ox || 0), cz = c.z + (c.oz || 0), cy = c.y ?? groundY(cx, cz); pose(m, cx, cy, cz, y); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, back = false; for (let i = 0; i < 8; i++) { const a = i & 1 ? H[0] : -H[0], b = i & 2 ? 1.4 : 0.1, d = i & 4 ? H[1] : -H[1], v = this.v3.set(m[0] * a + m[1] * b + m[2] * d + m[3], m[4] * a + m[5] * b + m[6] * d + m[7], m[8] * a + m[9] * b + m[10] * d + m[11]).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.2) { back = true; continue; } v.applyMatrix4(cam.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const W = innerWidth, h = innerHeight, f = (v, S) => Math.round(clamp((v + 1) / 2, 0.02, 0.98) * S); if (back) $('tgt').hidden = true; else { const t = $('tgt').style; t.transform = `translate(${f(x0, W) - 8}px,${f(-y1, h) - 8}px)`; t.width = f(x1, W) - f(x0, W) + 16 + 'px'; t.height = f(-y0, h) - f(-y1, h) + 16 + 'px'; }
    const d = Math.round(hyp(cx - p.x, cz - p.z)); if (c !== this.shown) { this.shown = c; $('hn').textContent = NAME[c.kind] || '車輛'; }
    if (d !== this.dk) { this.dk = d; $('hd').textContent = d + ' m'; } $('hu').style.width = J ? clamp(J.t / this.unlockT, 0, 1) * 100 + '%' : '0';
  }
}
