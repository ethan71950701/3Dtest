// 武器與警方火力：車頂自動砲塔（機槍）、追蹤飛彈、步行手槍，以及警察開槍。
import * as THREE from 'three';
import { groundY } from './vehicles.js';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
const SPARK = 2, FIRE = 3, DARK = 4, MINE = 6, COPS = 7; // 粒子種類（fx.js）
const RANGE = 75, RELOAD = 5, GUNS = [0, 0, 1, 2, 3, 3]; // 鎖定距離、飛彈裝填、各星級同時開火的警車數
export const TURRET = 12, PISTOL = 13;

export class Arms {
  constructor(o) { Object.assign(this, o); /* E pl tr solids game crash audio foot toast touch */ this.target = null; this.heat = 0; this.jam = false; this.cd = 0; this.rk = 0; this.up = 0; this.yaw = 0; this.kick = 0; this.shown = 0; this.lt = 0; this.shots = []; this.time = 0; this.auto = false; this.roof = []; this.v = new THREE.Vector3(); this.f = new THREE.Vector3(); }
  get hot() { return this.game.heatP >= 1; }
  enemies() { return this.game.cops.filter((c) => !c.wreck && (c.chasing || c.block > 0.01)); }
  y(c) { return c.y ?? groundY(c.x, c.z); }
  /** 車頂高度：直接從模型量，每種車只量一次 */
  mount(t) { return this.roof[t] ??= (() => { const p = this.E.cars.raster[t].pos, z = (this.E.types[t].eye?.[1] ?? 0.4) - 0.75; let h = 0.9; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.4 && Math.abs(p[i + 2] - z) < 0.45 && p[i + 1] < 2.6) h = Math.max(h, p[i + 1]); return [h, z]; })(); }
  gun() { const p = this.pl, s = Math.sin(p.yaw), c = Math.cos(p.yaw); if (p.foot) { const C = this.E.cam; this.v.set(0.17, -0.12, -0.75).applyQuaternion(C.quaternion).add(C.position); return [this.v.x, this.v.y, this.v.z]; } const [h, z] = this.mount(p.kind); return [p.x + s * z, p.y + h + 0.2, p.z + c * z]; }
  /** 鎖定：開車時 360 度，優先挑鏡頭看著的方向；步行時只認準星附近 */
  lock() {
    const p = this.pl, G = this.game, C = this.E.cam, f = this.f.set(0, 0, -1).applyQuaternion(C.quaternion); let best = null, bs = 1e9; if (!this.hot) return this.target = null;
    for (const c of this.enemies()) { const dx = c.x - p.x, dz = c.z - p.z, d = hyp(dx, dz); if (d > RANGE || Math.abs(this.y(c) - p.y) > 3.2) continue; const dy = this.y(c) + 0.8 - C.position.y, ex = c.x - C.position.x, ez = c.z - C.position.z, a = Math.acos(clamp((ex * f.x + dy * f.y + ez * f.z) / Math.max(hyp(ex, dy, ez), 0.1), -1, 1)); if (p.foot && a > 0.09 + 1.6 / Math.max(d, 4)) continue; const q = d + a * 16 - (c === this.target ? 9 : 0); if (q < bs && G.sight(c, RANGE)) { bs = q; best = c; } }
    this.target = best;
  }
  /** 沒鎖定時的射線：回傳準星或砲口前方第一台車 */
  ray(o, d, max) { let best = null, bt = max; for (const c of this.foot.all()) { if (c.wreck) continue; const dx = c.x + (c.ox || 0) - o[0], dz = c.z + (c.oz || 0) - o[2], t = dx * d[0] + dz * d[2]; if (t < 0.5 || t > bt) continue; const y = o[1] + d[1] * t - this.y(c); if (hyp(dx - d[0] * t, dz - d[2] * t) < 1.3 && y > -0.2 && y < 1.9) { bt = t; best = c; } } for (let t = 2; t < bt; t += 2) if (o[1] + d[1] * t < 14 && this.solids.inside(o[0] + d[0] * t, o[2] + d[2] * t, 0)) return { t, c: null }; return { t: bt, c: best }; }
  tracer(k, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz) || 1, V = 170, s = Math.min(4, l * 0.3); this.fx.part(k, this.time, a[0] + dx / l * s, a[1] + dy / l * s, a[2] + dz / l * s, dx / l * V, dy / l * V, dz / l * V, Math.max(0.03, (l - s) / V), 1, 1); }
  sparks(x, y, z, n = 3) { for (let i = 0; i < n; i++) this.fx.part(SPARK, this.time, x, y, z, rnd(-4, 4), rnd(0.5, 4), rnd(-4, 4), rnd(0.12, 0.3), 1, rnd(0.4, 0.9)); }
  get fx() { return this.E.fx; }
  shoot() {
    const p = this.pl, on = !!p.foot, o = this.gun(), t = this.target; this.cd = on ? 0.16 : 0.1; this.kick = 1; this.shown = 3; this.audio.sfx('shot'); if (!on) { this.heat += 0.03; if (this.heat >= 1) { this.heat = 1; this.jam = true; this.audio.sfx('jam'); } }
    let e, hit = null; if (t) { const d = hyp(t.x - p.x, t.z - p.z); hit = Math.random() < 0.94 - d * 0.005 ? t : null; const m = hit ? 0.5 : 1.7; e = [t.x + rnd(-m, m), this.y(t) + rnd(0.45, 1.1) + (hit ? 0 : rnd(-0.3, 0.6)), t.z + rnd(-m, m)]; }
    else { const a = this.yaw, d = on ? this.f.set(0, 0, -1).applyQuaternion(this.E.cam.quaternion).toArray() : [Math.sin(a), -0.012, Math.cos(a)], s = on ? this.E.cam.position.toArray() : o, r = this.ray(s, d, 90); hit = r.c; e = [s[0] + d[0] * r.t, s[1] + d[1] * r.t, s[2] + d[2] * r.t]; }
    this.tracer(MINE, o, e); if (hit) { this.sparks(...e); this.damage(hit, on ? 0.075 : 0.06, e[0], e[2]); } else if (e[1] < 12) this.sparks(...e, 1);
  }
  damage(c, k, x, z) { // 打到無辜的車也算犯罪
    const cop = this.game.cops.includes(c); if (cop && !c.chasing && !c.block) this.game.setHeat(Math.max(2.1, this.game.heatP)); else if (!cop && !this.game.rivals.includes(c)) { if (c === this.foot.own) k *= 0.3; else this.game.crime(k * 1.2); } this.crash.shoot(c, k, x, z);
  }
  launch() {
    if (this.pl.foot || this.rk > 0 || this.pl.hold) return; const t = this.target; if (!t) return this.toast('沒有鎖定目標'); const o = this.gun(), a = this.yaw; this.rk = RELOAD; this.shown = 3; this.audio.sfx('missile'); this.shots.push({ p: o, v: [Math.sin(a) * 12 + this.pl.vx, 9, Math.cos(a) * 12 + this.pl.vz], t: 0, c: t });
  }
  missiles(dt) {
    for (const m of this.shots) { const P = m.p, V = m.v, c = m.c; m.t += dt; const tx = c.x, tz = c.z, ty = this.y(c) + 0.6, dx = tx - P[0], dz = tz - P[2], d = hyp(dx, ty - P[1], dz) || 1, sp = 30 + Math.min(1, m.t * 1.6) * 45, k = 1 - Math.exp(-dt * (2 + m.t * 9)), up = d > 18 ? Math.min(3, d * 0.06) : 0;
      V[0] += (dx / d * sp - V[0]) * k; V[1] += ((ty + up - P[1]) / d * sp - V[1]) * k; V[2] += (dz / d * sp - V[2]) * k; const n = Math.ceil(sp * dt / 1.2); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) P[j] += V[j] * dt / n; this.fx.part(FIRE, this.time, P[0], P[1], P[2], 0, 0, 0, 0.12, 0.3, 1); if (i % 2 === 0) this.fx.part(DARK, this.time, P[0], P[1], P[2], rnd(-0.3, 0.3), 0.3, rnd(-0.3, 0.3), rnd(0.5, 0.9), 0.3, 0.4); if (hyp(c.x - P[0], ty - P[1], c.z - P[2]) < 2) break; }
      const near = hyp(c.x - P[0], ty - P[1], c.z - P[2]) < 2.4, wall = m.t > 0.35 && P[1] < 8 && this.solids.inside(P[0], P[2], 0); if (!near && !wall && m.t < 4 && P[1] > this.pl.y - 9) continue; m.done = true;
      this.fx.blast(P[0], P[1], P[2], this.time, 0.7); this.audio.sfx('explode'); for (const q of this.foot.all()) { const l = hyp(q.x - P[0], q.z - P[2]); if (l < 5.5 && !q.wreck && Math.abs(this.y(q) - P[1]) < 3) this.damage(q, 2.4 * (1 - l / 7), P[0], P[2]); } }
    if (this.shots.some((m) => m.done)) this.shots = this.shots.filter((m) => !m.done);
  }
  /** 二星起警察會開槍：短點放、有間隔，離得遠或你開得快就不容易打中 */
  police(dt) {
    const G = this.game, p = this.pl, h = Math.floor(G.heatP); if (h < 2 || G.dead > 0 || p.hold) return; let n = 0; const sp = hyp(p.vx, p.vz);
    for (const c of this.enemies()) { const d = hyp(c.x - p.x, c.z - p.z); c.gun ??= rnd(1.5, 3); if (!c.see || d > 48 || Math.abs(this.y(c) - p.y) > 3) { c.gun = Math.max(c.gun, 0.6); continue; } if (n >= GUNS[h]) continue; n++; c.gun -= dt; if (c.gun > 0) continue; if (c.gun < -0.75) { c.gun = rnd(1.8, 3.2); continue; } if ((c.sh = (c.sh || 0) - dt) > 0) continue; c.sh = 0.13;
      const hit = Math.random() < (0.55 - d * 0.007) * (1 - Math.min(sp / 75, 0.45)), s = Math.sin(c.yaw), q = Math.cos(c.yaw), a = [c.x + q * 0.95 + s * 0.4, this.y(c) + 1.15, c.z - s * 0.95 + q * 0.4], m = hit ? 0.5 : 2, e = [p.x + rnd(-m, m), p.y + rnd(0.4, 1.2), p.z + rnd(-m, m)]; this.tracer(COPS, a, e); this.audio.sfx(d < 25 ? 'shotc' : 'shotf'); if (!hit) { if (Math.random() < 0.5) this.sparks(e[0], p.y + 0.05, e[2], 1); continue; }
      const k = c.elite ? 1.4 : 1; if (p.foot) this.foot.shot(0.035 * k); else { G.health = clamp(G.health - 0.014 * k * p.mul.armor * (G.cur?.m.type === 'chase' ? 0.6 : 1), 0, 1); G.heal = 0; this.sparks(...e, 2); this.crash.graze(e[0], e[2]); this.audio.sfx('ping'); } }
  }
  /** 每幀；i：{ fire 扳機, rocket 飛彈 } */
  step(dt, time, i) {
    this.time = time; const p = this.pl; this.cd -= dt; this.rk = Math.max(0, this.rk - dt); this.kick = Math.max(0, this.kick - dt * 9); this.shown = Math.max(0, this.shown - dt); this.heat = Math.max(0, this.heat - dt * (this.jam ? 0.42 : i.fire ? 0.06 : 0.35)); if (this.jam && this.heat < 0.05) this.jam = false;
    if ((this.lt -= dt) <= 0 || this.target?.wreck) { this.lt = 0.12; this.lock(); } const t = this.target, on = !!p.foot, show = !on && (this.hot || this.shown > 0); this.up = clamp(this.up + (show ? dt : -dt) * 4, 0, 1);
    const want = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.yaw; this.yaw = on ? p.yaw : wrap(this.yaw + clamp(wrap(want - this.yaw), -dt * 11, dt * 11)); const ok = on || !t || Math.abs(wrap(want - this.yaw)) < 0.22;
    if ((i.fire || (this.auto && t)) && ok && !p.hold && !this.jam && this.cd <= 0 && !(this.game.dead > 0) && !(on && this.foot.job) && !this.foot.busy) this.shoot(); if (i.rocket) this.launch(); this.missiles(dt); this.police(dt);
  }
  /** 給實例表：砲塔與手槍 */
  items() {
    const p = this.pl, out = []; if (p.foot) { if (!this.foot.film && (this.hot || this.shown > 0)) { const C = this.E.cam, e = C.matrixWorld.elements, k = this.kick; this.v.set(0.17, -0.17, -0.42 + 0.05 * k).applyQuaternion(C.quaternion).add(C.position); out.push({ k: 'gun', t: PISTOL, x: this.v.x, y: this.v.y, z: this.v.z, R: [-e[0], e[4], -e[8], -e[1], e[5], -e[9], -e[2], e[6], -e[10]], yaw: 0, col: [0.02, 0.7, 0.85], brake: 0, d: -0.5 }); } }
    else if (this.up > 0.02) { const [h, z] = this.mount(p.kind), s = Math.sin(p.yaw), c = Math.cos(p.yaw), l = h - 0.3 * (1 - this.up); out.push({ k: 'tur', t: TURRET, x: p.x + s * z * Math.cos(p.pitch) + s * h * p.pitch, y: p.y + l - z * Math.sin(p.pitch), z: p.z + c * z * Math.cos(p.pitch) + c * h * p.pitch, yaw: this.yaw, pitch: 0, roll: 0, col: [0.9, 0.02, 0.05], brake: 0, d: -0.5 }); }
    return out;
  }
  hud(cam) {
    const p = this.pl, on = !!p.foot, live = !on && (this.hot || this.shown > 0), t = this.target, k = $('lk'), w = $('wpn'); if (w.hidden === live) w.hidden = !live; if (live) { $('wg').style.width = this.heat * 100 + '%'; w.classList.toggle('jam', this.jam); $('wr').style.width = (1 - this.rk / RELOAD) * 100 + '%'; if (this.touch) { $('ta').style.setProperty('--f', this.heat * 100 + '%'); $('tm').style.setProperty('--f', (1 - this.rk / RELOAD) * 100 + '%'); } }
    if (this.live !== (this.hot || this.shown > 0)) document.body.classList.toggle('armed', this.live = this.hot || this.shown > 0); let vis = false;
    if (t && !t.wreck) { const v = this.v.set(t.x, this.y(t) + 0.8, t.z).applyMatrix4(cam.matrixWorldInverse), z = -v.z; if (z > 1) { v.applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) { vis = true; const s = clamp(2.7 * innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * z), 26, innerHeight * 0.4); k.style.transform = `translate(${Math.round((v.x + 1) / 2 * innerWidth - s / 2)}px,${Math.round((1 - v.y) / 2 * innerHeight - s / 2)}px)`; k.style.width = k.style.height = Math.round(s) + 'px'; $('lh').style.width = this.crash.life(t) * 100 + '%'; } } } if (k.hidden === vis) k.hidden = !vis;
  }
}
