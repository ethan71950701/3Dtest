// 武器與警方火力：步行四把槍（第一人稱）、車頂砲塔、追蹤飛彈、警察開槍，以及命中與中彈回饋。
import * as THREE from 'three';
import { groundY, MOTO, pose } from './vehicles.js';
import { HS } from './damage.js';
import { FOOT, CAR, LOOT, icon } from './guns.js';
import { Fists } from './fists.js';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const SMOKE = 0, SPARK = 2, FIRE = 3, DARK = 4, MINE = 6, COPS = 7, CASE = 9, BEAM = 10; // 粒子種類（fx.js）
const RANGE = 75, RELOAD = 8, SALVO = 3 /* 飛彈一次最多打幾台 */, GUNS = [0, 0, 1, 2, 3, 3], TALL = { 2: 2.3, 6: 3, 13: 1.6, 14: 3.1 }; // 鎖定距離、飛彈裝填、各星級同時開火的警車數、較高的車
export const TURRET = 12;
/** 彈簧：受力後彈回原位 */
class Spring { constructor(k, d) { this.k = k; this.d = d; this.x = this.v = 0; } step(dt) { const n = Math.ceil(dt / 0.008), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * this.x - this.d * this.v) * h; this.x += this.v * h; } } }

export class Arms {
  constructor(o) {
    Object.assign(this, o); /* E pl tr solids game crash audio foot toast touch */ this.target = null; this.heat = 0; this.jam = false; this.cd = 0; this.rk = 0; this.up = 0; this.yaw = 0; this.pit = 0; this.shown = 0; this.lt = 0; this.shots = []; this.time = 0; this.auto = false; this.roof = []; this.v = new THREE.Vector3(); this.f = new THREE.Vector3();
    this.fi = 0; this.ci = 0; this.ammo = FOOT.map((w) => (w.take ? 0 : w.mag)); this.prev = 0; this.rl = 0; this.out = 0; this.next = -1; this.bloom = 0; this.ads = 0; this.punch = 0; this.hurt = 0; this.beat = 0; this.held = false; this.side2 = 1; this.last = 9; this.assist = false; this.marks = []; this.nums = []; this.hm = 0; this.sp = { z: new Spring(260, 24), p: new Spring(190, 19), r: new Spring(170, 15), cp: new Spring(150, 21), cy: new Spring(150, 21), sx: new Spring(120, 17), sy: new Spring(120, 17) };
    this.fist = new Fists(this); this.M = new THREE.Matrix4(); this.L = new THREE.Matrix4(); this.P = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.eu = new THREE.Euler(0, 0, 0, 'YXZ'); this.pv = {}; this.one = new THREE.Vector3(1, 1, 1);
    const n = $('dn'); for (let i = 0; i < 14; i++) { const e = document.createElement('b'); n.append(e); this.nums.push({ e, t: 9 }); } const d = $('hd2'); for (let i = 0; i < 4; i++) { const e = document.createElement('i'); d.append(e); this.marks.push({ e, t: 9, c: null }); }
    $('gs').innerHTML = FOOT.map((w) => `<span>${icon(w.id)}</span>`).join(''); this.gs = [...$('gs').children];
  }
  get hot() { return this.game.heatP >= 1 || this.game.gigs.hot || !!this.game.beats?.crew; }
  get w() { return this.pl.foot ? FOOT[this.fi] : CAR[this.ci]; }
  enemies() { const L = this.game.cops.filter((c) => !c.wreck && (c.chasing || c.block > 0.01)); return this.pl.foot ? L.concat(this.foes()) : L; }
  /** 步行任務的無人機 */
  foes() { return this.game.gigs.foes.filter((d) => !d.wreck && d.mode !== 'gone'); }
  y(c) { return c.y ?? groundY(c.x, c.z); }
  get fx() { return this.E.fx; }
  // ---------- 切換、換彈 ----------
  /** 武器有沒有拿在外面（車頂砲塔或手上的槍） */
  get drawn() { return !this.away && (this.shown > 0 || (this.hot && !!this.pl.foot)); }
  /** 手動收起；開槍、瞄準、換武器或下一次被通緝才會再拿出來 */
  stow() { if (!this.drawn) { this.away = false; this.shown = 6; this.audio.sfx('swap'); return; } this.away = true; this.shown = 0; if (this.auto) { this.auto = false; $('ta').classList.remove('on'); } this.audio.sfx('swap'); this.toast('武器已收起', 1200); }
  cycle(d = 1) { const n = this.pl.foot ? FOOT.length : CAR.length, c = this.pl.foot ? (this.next >= 0 ? this.next : this.fi) : this.ci; let k = (c + d + n) % n; if (this.pl.foot && !this.has(k)) k = (k + d + n) % n; this.pick(k); }
  /** 撿來的槍沒子彈就等於沒有 */
  has(i) { return !FOOT[i]?.take || this.ammo[i] > 0; }
  /** 撿起地上的步槍；手上已經有就只補子彈 */
  loot(g) { const had = this.ammo[LOOT] > 0, n = Math.min(g.n, FOOT[LOOT].mag - this.ammo[LOOT]); if (n <= 0) return false; this.game.gigs.thugs.drops = this.game.gigs.thugs.drops.filter((q) => q !== g); this.ammo[LOOT] += n; this.audio.gun('rel2', { g: 0.7 }); if (had) this.toast(`步槍子彈 +${n}`, 1400); else { if (this.fi === LOOT) this.next = -1; else this.pick(LOOT); this.toast(`撿到步槍，${n} 發。不能換彈，再撿一把可以補子彈`, 3200); } return true; }
  pick(i) { if (this.foot.busy || !(this.pl.foot ? FOOT : CAR)[i]) return; if (this.pl.foot && !this.has(i)) return this.toast('還沒有步槍：打倒拿槍的人，撿他掉的', 1800); if (i === (this.pl.foot ? this.fi : this.ci) && this.next < 0) return this.stow(); this.away = false; this.shown = Math.max(this.shown, 6); if (!this.pl.foot) { this.ci = i; this.cd = 0.3; this.audio.sfx('swap'); return this.toast(`車載武器：${CAR[i].name}`, 1400); } if (!FOOT[i] || (i === this.fi && this.next < 0)) return; if (!FOOT[this.fi].take) this.prev = this.fi; this.next = i; this.rl = 0; this.audio.sfx('swap'); if (FOOT[i].melee && !this.told) { this.told = true; this.toast(this.touch ? '點「射擊」出拳，按住蓄力；「格擋」擋槍托' : this.assist ? 'RT 出拳，按住蓄力；LT 格擋' : '左鍵出拳，按住蓄力；右鍵格擋', 3200); } }
  reload() { const w = FOOT[this.fi]; if (!this.pl.foot || w.take || this.rl > 0 || this.next >= 0 || this.ammo[this.fi] >= w.mag) return false; this.rl = this.rl0 = w.reload * this.game.rep.reload; this.shown = Math.max(this.shown, 6); this.audio.gun(w.id === 'shotgun' ? 'pump' : w.id === 'pistol' ? 'rel1' : 'rel2', { g: 0.7 }); return true; }
  // ---------- 位置 ----------
  /** 車頂高度：直接從模型量，每種車只量一次 */
  mount(t) { if (t === MOTO) return [0.86, 0.6]; /* 機車裝在車頭上 */ return this.roof[t] ??= (() => { const p = this.E.cars.raster[t].pos, z = (this.E.types[t].eye?.[1] ?? 0.4) - 0.75; let h = 0.9; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.4 && Math.abs(p[i + 2] - z) < 0.45 && p[i + 1] < 2.6) h = Math.max(h, p[i + 1]); return [h, z]; })(); }
  /** 槍口的世界座標 */
  gun() {
    const p = this.pl; if (p.foot) { const g = this.E.gun(FOOT[this.fi].id).info, v = this.v.set(...g.muzzle).applyMatrix4(this.M); if (!this.seen) v.set(0.12, -0.1, -0.8).applyQuaternion(this.E.cam.quaternion).add(this.E.cam.position); return [v.x, v.y, v.z]; }
    const [h, z] = this.mount(p.kind), s = Math.sin(p.yaw), c = Math.cos(p.yaw), a = Math.sin(this.yaw), b = Math.cos(this.yaw), n = p.kind === MOTO ? 0.6 : 1, o = this.side2 * 0.07 * n, l = 0.95 * n; return [p.x + s * z + a * l + b * o, p.y + h + 0.24 * n + Math.sin(this.pit) * l, p.z + c * z + b * l - a * o];
  }
  /** 鎖定：開車時 360 度，優先挑鏡頭看著的方向；步行時只認準星附近（手把與觸控的輔助瞄準） */
  lock() {
    const p = this.pl, G = this.game, C = this.E.cam, f = this.f.set(0, 0, -1).applyQuaternion(C.quaternion); let best = null, bs = 1e9; if (!this.hot) return this.target = null;
    for (const c of this.enemies()) { const dx = c.x - p.x, dz = c.z - p.z, d = hyp(dx, dz); if (d > RANGE || Math.abs(this.y(c) - p.y - (c.roof ? p.foot?.h || 0 : 0)) > (c.roof ? 10 : 3.2)) continue; const dy = this.y(c) + 0.8 - C.position.y, ex = c.x - C.position.x, ez = c.z - C.position.z, a = Math.acos(clamp((ex * f.x + dy * f.y + ez * f.z) / Math.max(hyp(ex, dy, ez), 0.1), -1, 1)); if (p.foot && a > 0.09 + 1.6 / Math.max(d, 4)) continue; const q = d + a * 16 - (c === this.target ? 9 : 0); if (q < bs && (c.roof ? G.gigs.los(c, p) : G.sight(c, RANGE))) { bs = q; best = c; } }
    this.target = best;
  }
  /** 射線：車子用貼合車身的方盒判定。回傳打到的車（近到遠）與終點距離；pierce 可穿牆穿車 */
  ray(o, d, max, pierce) {
    let wall = max, solid = false; if (d[1] < -1e-3) { const g = this.pl.on ? this.pl.y : groundY(o[0], o[2]), t = (g - o[1]) / d[1]; if (t > 0 && t < wall) { wall = t; solid = true; } } if (!pierce && !(this.pl.on && this.pl.y < -2)) /* 地下不必管樓上的建築 */ for (let t = 0.6; t < wall; t += 0.6) if (this.foot.h > 7.5 ? this.game.sky.hit(o[0] + d[0] * t, o[2] + d[2] * t, 0.05, o[1] + d[1] * t - 0.05, o[1] + d[1] * t + 0.05) : o[1] + d[1] * t < 14 && this.solids.inside(o[0] + d[0] * t, o[2] + d[2] * t, 0)) { wall = t; solid = true; break; }
    const hits = []; for (const c of [...this.foot.all(), ...this.foes()]) {
      if (c.wreck) continue; const x = o[0] - c.x - (c.ox || 0), y = o[1] - this.y(c) - 0.12, z = o[2] - c.z - (c.oz || 0); if (hyp(x, z) > wall + 5) continue; const a = c.yaw + (c.oy || 0), s = Math.sin(a), k = Math.cos(a), O = [k * x - s * z, y, s * x + k * z], D = [k * d[0] - s * d[2], d[1], s * d[0] + k * d[2]], H = c.man ? [0.36, 0.34] : HS[c.kind], lo = [-H[0], 0, -H[1]], hi = [H[0], c.man ? (c.man.act === 'crouch' ? 1.15 : 1.72) : TALL[c.kind] || 1.32, H[1]]; let t0 = 0.05, t1 = wall;
      for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(D[i]) < 1e-6) { if (O[i] < lo[i] || O[i] > hi[i]) t1 = -1; continue; } const p = (lo[i] - O[i]) / D[i], q = (hi[i] - O[i]) / D[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (t0 <= t1) hits.push({ c, t: t0, crit: c.man ? O[1] + D[1] * t0 > hi[1] - 0.3 : O[2] + D[2] * t0 < -H[1] * 0.72 && O[1] + D[1] * t0 < 0.85 }); /* 車尾下半是油箱 */ }
    hits.sort((a, b) => a.t - b.t); if (!pierce && hits.length) { hits.length = 1; wall = hits[0].t; } return { t: wall, hits, solid: solid && !(hits.length && !pierce) };
  }
  tracer(k, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz) || 1, V = 230, s = Math.min(6, l * 0.45); if (l < 5) return; /* 光條往後拖好幾公尺，起點要往前挪，才不會穿過鏡頭 */ this.fx.part(k, this.time, a[0] + dx / l * s, a[1] + dy / l * s, a[2] + dz / l * s, dx / l * V, dy / l * V, dz / l * V, Math.max(0.03, (l - s) / V), 1, 1); }
  sparks(x, y, z, n = 3, d = null) { for (let i = 0; i < n; i++) { const v = rnd(2, 7); this.fx.part(SPARK, this.time, x, y, z, rnd(-3, 3) - (d ? d[0] * v : 0), rnd(0.5, 4), rnd(-3, 3) - (d ? d[2] * v : 0), rnd(0.12, 0.42), 1, rnd(0.5, 1)); } }
  /** 彈著點：車身噴火花與玻璃，牆面噴碎屑與灰 */
  impact(e, d, car, big) {
    this.sparks(...e, big ? 14 : car ? 7 : 4, d); this.fx.flash(...e, this.time, big ? 0.7 : 0.22, big ? 0.9 : 0, [1, 0.7, 0.4]); if (car) { if (Math.random() < (big ? 1 : 0.22)) this.fx.shards(e[0], e[1], e[2], big ? 12 : 4, 0, 0, this.time); return; }
    for (let i = 0; i < (big ? 6 : 2); i++) this.fx.part(SMOKE, this.time, e[0] - d[0] * 0.12, e[1], e[2] - d[2] * 0.12, -d[0] * rnd(0.6, 2) + rnd(-0.5, 0.5), rnd(0.2, 1.2), -d[2] * rnd(0.6, 2) + rnd(-0.5, 0.5), rnd(0.35, 0.8), big ? 0.5 : 0.24, 0.5);
  }
  // ---------- 射擊 ----------
  shoot() {
    const p = this.pl, on = !!p.foot, w = this.w, C = this.E.cam, t = this.target; this.cd = w.cd; this.last = 0; this.shown = 6; this.side2 *= -1; if (on) this.ammo[this.fi]--; else { this.heat += w.heat; if (this.heat >= 1) { this.heat = 1; this.jam = true; this.audio.sfx('jam'); } }
    const o = this.gun(), from = on ? C.position.toArray() : o, base = this.f; if (on && !(t && this.assist)) base.set(0, 0, -1).applyQuaternion(C.quaternion); else if (t) base.set(t.x + (t.ox || 0) - from[0], this.y(t) + (t.man ? 1.15 : 0.72) - from[1], t.z + (t.oz || 0) - from[2]).normalize(); else base.set(Math.sin(this.yaw) * Math.cos(this.pit), Math.sin(this.pit), Math.cos(this.yaw) * Math.cos(this.pit));
    const b = base.toArray(), rx = [b[2], 0, -b[0]], l = hyp(rx[0], rx[2]) || 1, R = [rx[0] / l, 0, rx[2] / l], Up = [b[1] * R[2], b[2] * R[0] - b[0] * R[2], -b[1] * R[0]], sp = (w.spread + this.bloom) * (1 - 0.72 * this.ads * (w.n > 1 ? 0.45 : 1)), sum = new Map(); this.bloom = Math.min(this.bloom + (w.bloom || 0), 0.045);
    for (let i = 0; i < w.n; i++) {
      const g = Math.random() * 6.283, m = Math.sqrt(Math.random()) * sp, x = Math.cos(g) * m, y = Math.sin(g) * m, d = [0, 1, 2].map((k) => b[k] + R[k] * x + Up[k] * y), r = this.ray(from, d, w.beam ? 150 : 110, w.beam), e = [0, 1, 2].map((k) => from[k] + d[k] * r.t);
      if (w.beam) this.beam(o, e); else if (w.n < 2 || i % 2 === 0) this.tracer(on ? COPS : MINE, o, e); for (const h of r.hits) { const q = [0, 1, 2].map((k) => from[k] + d[k] * h.t), S = sum.get(h.c) || { k: 0, p: q, crit: false }; S.k += w.dmg * (h.crit ? 1.7 : 1); S.crit ||= h.crit; sum.set(h.c, S); this.impact(q, d, true, w.beam); } if (r.solid) this.impact(e, d, false, w.beam);
    }
    for (const [c, S] of sum) if (c.street && !c.tale) this.game.crime(0.2, '開槍打路人'); for (const [c, S] of sum) this.damage(c, S.k, S.p[0], S.p[2], S.crit, S.p);
    // 槍口火光、煙、彈殼、後座力
    this.fx.flash(...o, this.time, w.beam ? 0.26 : w.n > 1 ? 0.3 : on ? 0.14 : 0.42, w.n > 1 ? 1 : 0.55, w.beam ? [0.45, 0.4, 1] : [1, 0.62, 0.28]); this.audio.gun(w.snd, { g: on ? 1 : 0.8 }); if (w.beam) this.audio.sfx('rail'); this.fx.part(SMOKE, this.time, ...o, b[0] * 1.5, 0.5, b[2] * 1.5, rnd(0.4, 0.8), w.n > 1 ? 0.4 : 0.2, 0.35); this.punch = Math.max(this.punch, w.shake);
    if (on) { const S = this.sp, k = 1 - 0.35 * this.ads; S.z.v -= w.back * 34; S.p.v += w.kick * 42 * k; S.r.v += rnd(-1, 1) * w.kick * 22; S.cp.v += w.kick * 15 * k; S.cy.v += rnd(-1, 1) * w.kick * 6 * k; this.foot.e = clamp(this.foot.e + w.kick * 0.22 * k, -1.35, 1.35); if (!w.beam && w.id !== 'shotgun') this.shell(); }
    else if (!w.beam) this.shell();
  }
  shell() { const C = this.E.cam, on = !!this.pl.foot; let o, r; if (on) { const v = this.v.set(...this.E.gun(FOOT[this.fi].id).info.port).applyMatrix4(this.M); o = [v.x, v.y, v.z]; r = this.f.set(1, 0, 0).applyQuaternion(C.quaternion); } else { o = this.gun(); o[0] -= Math.sin(this.yaw) * 0.8; o[2] -= Math.cos(this.yaw) * 0.8; r = this.f.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); } const k = rnd(1.4, 2.4); this.fx.part(CASE, this.time, ...o, r.x * k + this.pl.vx, rnd(1.2, 2.2), r.z * k + this.pl.vz, 0.9, on ? 1 : 1.8, 1); }
  /** 電磁光束：主光束加幾段錯開的電弧 */
  beam(a, b) { const d = b.map((v, i) => v - a[i]), l = hyp(...d) || 1; this.fx.part(BEAM, this.time, ...a, ...d, 0.42, 0.045, 1); for (let i = 0, n = Math.min(14, l / 2.2); i < n; i++) { const q = (i + Math.random()) / n, j = () => rnd(-0.16, 0.16); this.fx.part(BEAM, this.time, a[0] + d[0] * q + j(), a[1] + d[1] * q + j(), a[2] + d[2] * q + j(), d[0] / l * 1.2 + j(), d[1] / l * 1.2 + j(), d[2] / l * 1.2 + j(), rnd(0.15, 0.4), 0.012, 0.7); } }
  damage(c, k, x, z, crit = false, at = null) { // 打到無辜的車也算犯罪
    const cop = this.game.cops.includes(c); if (c.foe) { k *= c.armor; } else if (cop && !c.chasing && !c.block) { this.game.why = '攻擊警車'; this.game.setHeat(Math.max(2.1, this.game.heatP)); } else if (!cop && !this.game.rivals.includes(c)) { if (c === this.foot.own) k *= 0.3; else this.game.crime(k * 1.2, '攻擊別人的車'); }
    if (c.foe) this.game.gigs.hit(c, k / c.armor); else this.crash.shoot(c, k, x, z); const dead = !!c.wreck; this.hm = dead ? 0.55 : 0.22; this.hk = dead; this.hc = crit; this.audio.sfx(dead ? 'kill' : crit ? 'crit' : 'tick'); const n = this.nums.reduce((a, b) => (b.t > a.t ? b : a)); Object.assign(n, { t: 0, p: at || [x, this.y(c) + 1, z], j: rnd(-26, 26) }); n.e.textContent = dead ? (c.man ? '擊倒' : '擊毀') : Math.round(k * 1000 * rnd(0.93, 1.07)); n.e.className = dead ? 'dead' : crit ? 'crit' : '';
  }
  /** 自己中彈：方向指示、畫面故障、震動 */
  struck(c) { const m = this.marks.find((q) => q.c === c && q.t < 1.2) || this.marks.reduce((a, b) => (b.t > a.t ? b : a)); m.c = c; m.t = 0; if (this.time - (this.ht ?? -9) > 1.3) { this.ht = this.time; this.hurt = 0.85; } else this.hurt = Math.max(this.hurt, 0.16); /* 連續中彈只有第一發強烈故障，避免一直閃 */ this.punch = Math.max(this.punch, 0.45); this.audio.sfx('hurt'); }
  /** 聲音左右位置 */
  side(c, o) { const e = this.E.cam.matrixWorld.elements, p = this.E.cam.position, dx = c.x - p.x, dz = c.z - p.z; return { ...o, pan: clamp((dx * e[0] + dz * e[2]) / Math.max(hyp(dx, dz), 5), -1, 1) * 0.8 }; }
  /** 齊射目標：鎖定的那台，再加上射程內看得到的敵人（不限方向），由近到遠最多三台 */
  salvo() {
    const t = this.target, p = this.pl; if (!t) return []; const far = (c) => hyp(c.x - p.x, c.z - p.z);
    const more = this.enemies().filter((c) => c !== t && far(c) <= RANGE && Math.abs(this.y(c) - p.y) <= (c.roof ? 10 : 3.2) && (c.roof ? this.game.gigs.los(c, p) : this.game.sight(c, RANGE))).sort((a, b) => far(a) - far(b));
    return [t, ...more].slice(0, SALVO);
  }
  launch() {
    if (this.pl.foot || this.rk > 0 || this.pl.hold) return; const L = this.salvo(); if (!L.length) return this.toast('沒有鎖定目標'); const a = this.yaw; this.punch = 0.9; this.rk = RELOAD; this.away = false; this.shown = Math.max(this.shown, 3); this.audio.sfx('missile');
    L.forEach((t, i) => { const o = this.gun(), side = L.length > 1 ? (i - (L.length - 1) / 2) * 9 : 0; this.fx.flash(...o, this.time, 1.1, 1.2, [1, 0.6, 0.25]); this.shots.push({ p: o, v: [Math.sin(a) * 12 + Math.cos(a) * side + this.pl.vx, 9 + i, Math.cos(a) * 12 - Math.sin(a) * side + this.pl.vz], t: 0, c: t }); });
  }
  missiles(dt) {
    for (const m of this.shots) { const P = m.p, V = m.v, c = m.c; m.t += dt; const tx = c.x, tz = c.z, ty = this.y(c) + 0.6, dx = tx - P[0], dz = tz - P[2], d = hyp(dx, ty - P[1], dz) || 1, sp = 30 + Math.min(1, m.t * 1.6) * 45, k = 1 - Math.exp(-dt * (2 + m.t * 9)), up = d > 18 ? Math.min(3, d * 0.06) : 0;
      V[0] += (dx / d * sp - V[0]) * k; V[1] += ((ty + up - P[1]) / d * sp - V[1]) * k; V[2] += (dz / d * sp - V[2]) * k; const n = Math.ceil(sp * dt / 1.2); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) P[j] += V[j] * dt / n; this.fx.part(FIRE, this.time, P[0], P[1], P[2], 0, 0, 0, 0.12, 0.3, 1); if (i % 2 === 0) this.fx.part(DARK, this.time, P[0], P[1], P[2], rnd(-0.3, 0.3), 0.3, rnd(-0.3, 0.3), rnd(0.5, 0.9), 0.3, 0.4); if (hyp(c.x - P[0], ty - P[1], c.z - P[2]) < 2) break; }
      const near = hyp(c.x - P[0], ty - P[1], c.z - P[2]) < 2.4, wall = m.t > 0.35 && P[1] < 8 && this.solids.inside(P[0], P[2], 0); if (!near && !wall && m.t < 4 && P[1] > this.pl.y - 9) continue; m.done = true;
      this.fx.blast(P[0], P[1], P[2], this.time, 1.3); this.audio.sfx('explode'); if (near && !c.wreck && !c.foe) { this.damage(c, 4, P[0], P[2]); /* 直接命中：一發就毀 */ if (c.wreck) this.toss(c, P); } for (const q of this.foot.all()) { const l = hyp(q.x - P[0], q.z - P[2]); if (l < 5.5 && !q.wreck && Math.abs(this.y(q) - P[1]) < 3) this.damage(q, 2.4 * (1 - l / 7), P[0], P[2]); if (q.wreck) this.toss(q, P); } }
    if (this.shots.some((m) => m.done)) this.shots = this.shots.filter((m) => !m.done);
  }
  /** 被飛彈炸毀的車飛起來，往爆炸的反方向翻出去 */
  toss(c, P) { const dx = c.x - P[0], dz = c.z - P[2], d = hyp(dx, dz) || 1; c.hv = 9; c.hy ||= 0; c.vox = (c.vox || 0) + dx / d * 6 + rnd(-2, 2); c.voz = (c.voz || 0) + dz / d * 6 + rnd(-2, 2); }
  /** 二星起警察會開槍：短點放、有間隔，離得遠或你開得快就不容易打中 */
  police(dt) {
    const G = this.game, p = this.pl, h = Math.floor(G.heatP); if (h < 2 || G.dead > 0 || p.hold) return; let n = 0; const sp = hyp(p.vx, p.vz);
    for (const c of this.enemies()) { if (c.foe) continue; const d = hyp(c.x - p.x, c.z - p.z); c.gun ??= rnd(1.5, 3); if (!c.see || d > 48 || Math.abs(this.y(c) - p.y) > 3) { c.gun = Math.max(c.gun, 0.6); continue; } if (n >= GUNS[h]) continue; n++; c.gun -= dt; if (c.gun > 0) continue; if (c.gun < -0.75) { c.gun = rnd(1.8, 3.2); continue; } if ((c.sh = (c.sh || 0) - dt) > 0) continue; c.sh = 0.13;
      const hit = Math.random() < (0.55 - d * 0.007) * (1 - Math.min(sp / 75, 0.45)), s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = [c.x + q * 0.95 + s * 0.4, this.y(c) + 1.15, c.z - s * 0.95 + q * 0.4], m = hit ? 0.5 : 2, e = [p.x + rnd(-m, m), p.y + rnd(0.4, 1.2), p.z + rnd(-m, m)]; this.tracer(COPS, a, e); this.fx.flash(...a, this.time, 0.5, 0.4, [1, 0.6, 0.25]); this.audio.gun('pistol', this.side(c, { far: clamp(d / 55, 0.15, 1), g: 0.55 })); if (!hit) { if (Math.random() < 0.5) this.sparks(e[0], p.y + 0.05, e[2], 2); if (Math.random() < 0.35) this.audio.sfx('whiz'); continue; }
      const k = c.elite ? 1.4 : 1; this.struck(c); if (p.foot) this.foot.shot(0.035 * k); else { (G.harm ||= { hit: 0, shot: 0 }).shot += 0.014 * k; G.health = clamp(G.health - 0.014 * k * p.mul.armor * (G.cur?.m.type === 'chase' ? 0.6 : 1), 0, 1); G.heal = 0; this.sparks(...e, 2); this.crash.graze(e[0], e[2]); this.audio.sfx('ping'); } }
  }
  /** 每幀；i：{ fire 扳機, aim 瞄準 } */
  step(dt, time, i) {
    this.time = time; this.dt = dt; const p = this.pl, on = !!p.foot, w = this.w, S = this.sp; this.cd -= dt; this.last += dt; this.rk = Math.max(0, this.rk - dt); this.shown = Math.max(0, this.shown - dt); this.heat = Math.max(0, this.heat - dt * (this.jam ? 0.42 : i.fire ? 0.06 : 0.35) * this.game.rep.cool); if (this.jam && this.heat < 0.05) this.jam = false; this.bloom *= Math.exp(-dt * 6); this.punch *= Math.exp(-dt * 11); this.hurt = Math.max(0, this.hurt - dt * 2.6); this.hm = Math.max(0, this.hm - dt); for (const k in S) S[k].step(dt);
    if ((this.lt -= dt) <= 0 || this.target?.wreck) { this.lt = 0.12; this.lock(); } const t = this.target, hot = this.hot; if (hot && !this.was) this.away = false; if (hot && !this.was || (t && !on && !this.away)) this.shown = Math.max(this.shown, 6); if (!hot && this.was) this.away = false; this.was = hot; /* 開車被通緝：附近有目標才架著，甩開六秒後自己收 */ if (i.fire || (i.aim && on)) this.away = false; const show = !on && this.drawn; this.up = clamp(this.up + (show ? dt : -dt) * 4, 0, 1);
    // 步行：拿出、收起、換槍、換彈
    const free = on && !this.foot.film && !this.foot.job && !this.foot.wired && !p.hold; if (free && i.aim) this.shown = Math.max(this.shown, 2); const hold = free && this.next < 0 && this.drawn; this.out = clamp(this.out + (hold ? dt / 0.22 : -dt / 0.16), 0, 1); if (this.next >= 0 && (this.out <= 0 || !on)) { this.fi = this.next; this.next = -1; this.cd = 0.1; this.bloom = 0; this.last = 9; } if (this.rl > 0) { if (!on) this.rl = 0; else if ((this.rl -= dt) <= 0) { this.rl = 0; this.ammo[this.fi] = FOOT[this.fi].mag; } }
    this.ads += ((free && i.aim && !w.melee && this.rl <= 0 && this.out > 0.9 ? 1 : 0) - this.ads) * (1 - Math.exp(-dt * 16)); this.foot.zoom = 1 - this.ads * (1 - FOOT[this.fi].aim / 82); if (on && !this.ammo[this.fi] && this.rl <= 0 && this.last > 0.35 && this.next < 0) this.reload();
    if (on && w.take && !this.ammo[LOOT] && this.last > 0.3 && this.next < 0) { this.next = this.prev; this.audio.sfx('swap'); this.toast('步槍沒子彈了，丟掉', 1600); } if (on && this.ammo[LOOT] > 0 && this.ammo[LOOT] < FOOT[LOOT].mag) { const g = this.game.gigs.thugs.near; if (g) this.loot(g); }
    // 砲塔：有鎖定就追著打，沒有就朝鏡頭看的方向
    const f = this.f.set(0, 0, -1).applyQuaternion(this.E.cam.quaternion), want = t ? Math.atan2(t.x - p.x, t.z - p.z) : Math.atan2(f.x, f.z), wp = t ? Math.atan2(this.y(t) - p.y - 0.8, hyp(t.x - p.x, t.z - p.z)) : clamp(f.y + 0.1, -0.05, 0.3); this.yaw = on ? p.yaw : wrap(this.yaw + clamp(wrap(want - this.yaw), -dt * 11, dt * 11)); this.pit += (wp - this.pit) * Math.min(1, dt * 12);
    const aimed = on || Math.abs(wrap(want - this.yaw)) < 0.22, fire = i.fire || (this.auto && t), able = aimed && !p.hold && this.cd <= 0 && !(this.game.dead > 0) && !this.foot.busy && (on ? free : !this.jam);
    if (fire && on) this.shown = Math.max(this.shown, 6); if (fire && able) { if (!on) this.shoot(); else if (w.melee) { /* 出拳在 fists.js */ } else if (this.next < 0 && this.out >= 1 && !this.fist.mv) { if (this.ammo[this.fi] <= 0) { if (!this.held) this.audio.sfx('dry'); this.reload(); } else if (this.rl <= 0 && (!w.hold || !this.held || this.last > w.hold)) this.shoot(); } } this.held = !!fire;
    this.fist.step(dt, free, i); this.missiles(dt); this.police(dt); for (const m of this.marks) m.t += dt; for (const n of this.nums) n.t += dt;
    const hp = on ? this.foot.hp : this.game.health; this.low = clamp((0.36 - hp) / 0.3, 0, 1); if (this.low > 0 && !(this.game.dead > 0) && (this.beat -= dt) <= 0) { this.beat = 1.05 - 0.35 * this.low; this.audio.sfx('heart'); } this.E.U.uHurt.value.set(this.hurt, this.game.dead > 0 ? 0.6 : this.low);
  }
  /** 鏡頭後座力與震動：在攝影機擺好之後疊上去 */
  camera(C, dt) {
    const S = this.sp, on = !!this.pl.foot, a = this.punch; if (on) { C.rotateX(S.cp.x); C.rotateY(S.cy.x); C.fov += (FOOT[this.fi].aim - C.fov) * ease(this.ads); const y = this.pl.yaw, e = this.foot.e; if (this.oy !== undefined) { S.sx.v += clamp(wrap(y - this.oy), -0.3, 0.3) * 7; S.sy.v += clamp(e - this.oe, -0.3, 0.3) * 7; } this.oy = y; this.oe = e; } else this.oy = undefined;
    if (a > 0.01) { C.rotateZ(Math.sin(this.time * 83) * a * 0.012); C.position.y += Math.sin(this.time * 97) * a * (on ? 0.006 : 0.03); C.position.x += Math.sin(this.time * 71) * a * (on ? 0.004 : 0.025); }
  }
  /** 第一人稱的槍與雙手；put(矩陣, 上一幀矩陣, 顏色, 種類, 數值, 旗標) 回傳實例列 */
  view(put, cut) {
    for (const k in this.E.guns) for (const n of ['body', 'slide', 'mag', 'hand']) this.E.guns[k][n].m.visible = false; this.seen = false; this.fist.view(put, cut); if (!this.pl.foot || this.foot.film || this.out <= 0.01 || FOOT[this.fi].melee) { this.pv = {}; return; }
    const w = FOOT[this.fi], g = this.E.gun(w.id), I = g.info, S = this.sp, C = this.E.cam, a = ease(this.ads), dn = 1 - ease(this.out), b = this.foot.bob * (1 - 0.85 * a), ph = this.foot.phase * Math.PI, br = Math.sin(this.time * 1.7) * 0.0022 * (1 - a * 0.8), r = this.rl > 0 ? 1 - this.rl / this.rl0 : 0, tilt = this.rl > 0 ? ease(r / 0.18) * ease((1 - r) / 0.18) : 0, run = clamp((this.pl.speed - 4.6) / 2.4, 0, 1) * (1 - a) * (this.last > 0.6 && !this.rl ? 1 : 0); this.run = (this.run || 0) + (run - (this.run || 0)) * Math.min(1, (this.dt || 0.016) * 9);
    const R = this.run, J = this.fist.k, pos = this.v.set(-0.05 * J + w.at[0] * (1 - a) + Math.sin(ph) * 0.011 * b + S.sx.x * 0.12 * (1 - a) + 0.03 * tilt + 0.05 * R, w.at[1] * (1 - a) - w.sight / 100 * a - Math.abs(Math.cos(ph)) * 0.012 * b + br - 0.3 * dn - 0.05 * J - S.sy.x * 0.1 * (1 - a) + 0.015 * tilt - 0.03 * R, w.at[2] - 0.03 * a + S.z.x * (1 - 0.35 * a) - 0.05 * dn);
    this.eu.set(-(S.p.x * (1 - 0.7 * a) + 0.28 * tilt - 0.9 * dn - 0.32 * R - S.sy.x * 0.5 * (1 - a)), S.sx.x * 0.5 * (1 - a) + 0.02 * (1 - a) + 0.22 * tilt + 0.5 * R, S.r.x + 0.42 * tilt * (w.id === 'shotgun' ? -1 : 1) + S.sx.x * 0.5 * (1 - a) - 0.12 * R, 'YXZ'); this.L.compose(pos, this.q.setFromEuler(this.eu), this.one); const e = C.matrixWorld.elements; this.M.set(-e[0], e[4], -e[8], e[12], -e[1], e[5], -e[9], e[13], -e[2], e[6], -e[10], e[14], 0, 0, 0, 1).multiply(this.L); this.seen = true;
    // 零件：滑套後退、泵動、彈匣抽換、左手跟著動
    const empty = !this.ammo[this.fi] && !I.pump, T = this.last / Math.min(w.cd, 0.16), pump = I.pump ? ease((this.last - 0.24) / 0.14) * ease((0.66 - this.last) / 0.2) : 0, rack = r > 0.8 ? ease((r - 0.8) / 0.07) * ease((0.98 - r) / 0.08) : 0, sl = I.pump ? Math.max(pump, this.rl > 0 ? ease(Math.sin(r * 15.7) * 1.2) * tilt : 0) : empty && r < 0.88 ? 1 : Math.max(T < 1 ? Math.sin(T * Math.PI) : 0, rack), mg = this.rl > 0 && !I.pump ? ease((r - 0.1) / 0.18) * (1 - ease((r - 0.48) / 0.2)) : 0, gone = r > 0.26 && r < 0.5;
    const off = { body: [0, 0, 0], slide: [0, 0, -I.slide * sl], mag: gone ? [0, -9, 0] : [0.02 * mg, -0.3 * mg, -0.06 * mg], hand: I.pump ? [0, 0, -I.slide * sl] : w.id === 'pistol' ? [0.09 * mg, -0.26 * mg, -0.05 * mg] : [0.06 * mg, -0.2 * mg, -0.12 * mg] }, col = w.col;
    for (const n in off) { if (n === 'hand' && J > 0.12) { this.pv.hand = null; continue; } /* 左手去揮拳了 */ const m = this.P.copy(this.M).multiply(this.L.makeTranslation(...off[n])).elements, B = new Float32Array([m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]]), o = this.pv[n]; const q = g[n]; q.id.array[0] = put(B, !cut && o && this.pv.w === w.id ? o : B, col, 40, this.ammo[this.fi] + (this.ammo[this.fi] / w.mag) * 0.9, 0); q.id.needsUpdate = true; q.m.visible = true; this.pv[n] = B; } this.pv.w = w.id;
  }
  /** 給實例表：車頂砲塔 */
  items() {
    if (this.foot.talk) return []; // 談話時把槍收起來
    const p = this.pl, out = []; if (!p.foot && this.up > 0.02) { const [h, z] = this.mount(p.kind), s = Math.sin(p.yaw), c = Math.cos(p.yaw), l = h - 0.36 * (1 - this.up), k = this.last < 0.07 ? -0.03 : 0; out.push({ k: 'tur', t: TURRET, x: p.x + s * z * Math.cos(p.pitch) + s * h * p.pitch + Math.sin(this.yaw) * k, y: p.y + l - z * Math.sin(p.pitch), z: p.z + c * z * Math.cos(p.pitch) + c * h * p.pitch + Math.cos(this.yaw) * k, yaw: this.yaw, pitch: -this.pit, roll: 0, col: this.w.col, brake: 0, d: -0.5 }); if (p.kind === MOTO) { const q = out[out.length - 1], r = p.roll, w = p.wheelie || 0; q.x -= c * Math.sin(r) * l; q.z += s * Math.sin(r) * l; q.y += l * (Math.cos(r) - 1) + (z + 0.72) * Math.sin(w); const m = pose([], 0, 0, 0, q.yaw, q.pitch, 0); q.R = [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => m[i] * 0.6); q.d = 131; /* 機車上的砲塔縮小；縮過的矩陣不能進光追 */ } }
    return out;
  }
  hud(cam) {
    const p = this.pl, on = !!p.foot, live = this.drawn, t = this.target, k = $('lk'), w = $('wpn'), W = innerWidth, H = innerHeight, set = (e, h) => { if (e.hidden !== h) e.hidden = h; }, proj = (x, y, z) => { const v = this.v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse), d = -v.z; if (d < 0.3) return null; v.applyMatrix4(cam.projectionMatrix); return Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 ? [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, d] : null; };
    set(w, on || !live); if (!on && live) { if (this.wn !== this.ci) $('wn').textContent = CAR[this.wn = this.ci].name; $('wg').style.width = this.heat * 100 + '%'; w.classList.toggle('jam', this.jam); $('wr').style.width = (1 - this.rk / RELOAD) * 100 + '%'; if (this.touch) { $('ta').style.setProperty('--f', this.heat * 100 + '%'); $('tm').style.setProperty('--f', (1 - this.rk / RELOAD) * 100 + '%'); } }
    { const v = live || this.hot; if (this.live !== v) document.body.classList.toggle('armed', this.live = v); if (this.touch) $('tw').textContent = v ? '換槍' : '武器'; } const box = on && live && !this.foot.film && !this.foot.talk; set($('gun'), !box); { const v = box && !!FOOT[this.fi].melee; if (this.ml !== v) { document.body.classList.toggle('melee', this.ml = v); $('tm').textContent = v ? '格擋' : '飛彈'; if (v && this.auto) { this.auto = false; $('ta').classList.remove('on'); } } } $('foot').classList.toggle('gunup', box);
    if (box) { const g = FOOT[this.fi], key = `${this.fi} ${this.ammo[this.fi]} ${this.rl > 0}`; if (this.gk !== key) { this.gk = key; $('gn').textContent = g.name; $('gt').textContent = this.rl > 0 ? '換彈中' : g.type; $('ga').textContent = g.melee ? '' : this.ammo[this.fi]; $('gm').textContent = g.melee ? '' : g.take ? '發' : g.mag; $('gun').classList.toggle('dry', !g.melee && this.ammo[this.fi] <= g.mag * 0.25); this.gs.forEach((e, i) => { e.classList.toggle('on', i === this.fi); e.hidden = !this.has(i); }); } if (this.touch) $('ta').style.setProperty('--f', (1 - this.ammo[this.fi] / g.mag) * 100 + '%'); }
    // 準星隨散布張開；開瞄具時淡出
    if (box) { const g = FOOT[this.fi], q = (g.spread + this.bloom + clamp(p.speed / 7.4, 0, 1) * 0.006) / Math.tan(cam.fov * Math.PI / 360) * H / 2, x = $('xr'); x.style.setProperty('--g', Math.round(5 + q) + 'px'); x.style.opacity = clamp(1 - this.ads * 1.4 - (this.run || 0) - (this.rl > 0 ? 0.7 : 0), 0, 1); x.classList.toggle('ring', g.n > 1); }
    let at = null; if (t && !t.wreck) { at = proj(t.x, this.y(t) + 0.8, t.z); if (at) { const s = clamp(2.7 * H / (2 * Math.tan(cam.fov * Math.PI / 360) * at[2]), 26, H * 0.4); k.style.transform = `translate(${Math.round(at[0] - s / 2)}px,${Math.round(at[1] - s / 2)}px)`; k.style.width = k.style.height = Math.round(s) + 'px'; $('lh').style.width = this.crash.life(t) * 100 + '%'; } } set(k, !at);
    const h = $('hm'); set(h, this.hm <= 0); if (this.hm > 0) { const q = on ? [W / 2, H / 2] : at || this.ha || [W / 2, H / 2]; if (at) this.ha = at; h.style.transform = `translate(${Math.round(q[0])}px,${Math.round(q[1])}px) scale(${(this.hk ? 1.5 : 1) * (1 + this.hm * 1.4)})`; h.className = this.hk ? 'dead' : this.hc ? 'crit' : ''; }
    for (const n of this.nums) { const q = n.t < 0.85 ? proj(...n.p) : null; if (!q) { if (n.on) { n.on = false; n.e.style.opacity = 0; } continue; } n.on = true; const u = n.t / 0.85; n.e.style.opacity = u < 0.6 ? 1 : (1 - u) / 0.4; n.e.style.transform = `translate(${Math.round(q[0] + n.j + 22)}px,${Math.round(q[1] - 18 - 46 * (1 - (1 - u) ** 3))}px) scale(${1 + Math.max(0, 0.12 - n.t) * 5})`; }
    const f = this.f.set(0, 0, -1).applyQuaternion(cam.quaternion), y = Math.atan2(f.x, f.z); for (const m of this.marks) { const o = m.c && m.t < 1.6 ? Math.min(1, (1.6 - m.t) / 0.6) : 0; if (o || m.on) { m.e.style.opacity = o; m.on = o > 0; if (o) m.e.style.transform = `rotate(${(-wrap(Math.atan2(m.c.x - p.x, m.c.z - p.z) - y) * 57.296).toFixed(1)}deg)`; } }
  }
}
