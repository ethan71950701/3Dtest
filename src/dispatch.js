// 街頭通報：自由駕駛時偶爾有一輛贓車在附近逃竄，撞停或打停就有賞金；不理它，它自己會跑掉，沒有懲罰。
// 車子直接放進 game.rivals，繪製、碰撞、不算犯罪都沿用競速對手那一套；放開條件不成立時立刻收走。
import { Driver } from './game.js';
import { halfW, rng } from './city.js';
import { around } from './ways.js';

const hyp = Math.hypot, KEY = 'nh-disp', COL = [1, 0.42, 0.06], GAP = [80, 140], NEAR = 120, FAR = 260, LOST = 450, BORED = 75, HP = 10; // HP 給很大，車子不會自己爆炸，受損自己算
const TEXT = [
  (d) => `街頭通報：贓車往${d}逃逸，攔下它`,
  (d) => `街頭通報：有人把試駕開成長途，正往${d}`,
  (d) => `街頭通報：外送車連餐帶車不見了，往${d}`,
  (d) => `街頭通報：代客泊車泊到${d}去了，請代為歸還`,
];
const DONE = ['贓車攔下，車主很感動，保險公司沒有', '人車俱獲，車況請當作沒看到', '攔截成功，駕駛堅稱車是撿到的', '贓車停妥，這次總算有停在路邊'];
const COLS = [[0.75, 0.3, 0.02], [0.5, 0.02, 0.06], [0.06, 0.4, 0.42], [0.6, 0.55, 0.08]];

export class Dispatch {
  constructor(game, store) { this.g = game; this.store = store; this.live = store?.get(KEY) !== '0'; this.R = rng((Math.random() * 1e6) | 0); this.car = null; this.next = this.R.range(...GAP); this.n = (this.R() * 4) | 0; this.done = 0; this.mark = null; }
  get on() { return this.live; }
  set on(v) { this.live = !!v; this.store?.set(KEY, v ? '1' : '0'); if (!v) this.clear(); }
  /** 接上畫面端：槍要打得到這輛車、受損要冒煙 */
  link({ foot, crash }) { this.crash = crash; const f = foot.all; foot.all = () => (this.car ? [...f.call(foot), this.car] : f.call(foot)); }
  /** 只有自由駕駛才會有通報 */
  get free() { const g = this.g; return this.live && g.school.open('dispatch') && !g.cur && !g.book && g.heatP < 1 && !g.pl.foot && !(g.dead > 0); }
  clear() { const c = this.car, g = this.g; if (!c) return; this.car = this.mark = null; c.dmg = null; g.rivals = g.rivals.filter((o) => o !== c); g.mt = 0; this.next = this.R.range(...GAP); }

  // ---------- 每幀（要在 game.race 之前跑，任務一開始就先收車） ----------
  update(dt) {
    const g = this.g; if (this.car) { if (!this.free || !g.rivals.includes(this.car)) return this.clear(); const n = dt > 0.022 ? 2 : 1; for (let i = 0; i < n && this.car; i++) this.step(dt / n); return; }
    if (!this.free || g.story?.busy || g.stunts.auto()) return; if ((this.next -= dt) <= 0 && !this.spawn()) this.next = 1.5; // 找不到好位置就等一下再試
  }
  spawn() {
    const g = this.g, p = g.pl, R = this.R, P = g.P, N = g.N; if (Math.abs(p.y || 0) > 2.5) return false; // 玩家在高架或地下時不出現
    for (let t = 0; t < 24; t++) {
      const ax = R.int(0, 1), k = Math.round((ax ? p.z : p.x) / P) + R.int(-2, 2), j = Math.floor((ax ? p.x : p.z) / P) + R.int(-2, 2), run = j * P + R.range(28, P - 28); if (Math.abs(k) > N || j < -N || j >= N) continue; const x0 = ax ? run : k * P, z0 = ax ? k * P : run, d = hyp(x0 - p.x, z0 - p.z); if (d < NEAR + 6 || d > FAR - 6) continue;
      const dir = (ax ? x0 - p.x : z0 - p.z) >= 0 ? 1 : -1, x = ax ? run : k * P - dir * 4, z = ax ? k * P + dir * 4 : run; // 車頭朝遠離玩家的方向，靠右
      if (!g.clear(x, z, 3) || around(x, z).some((q) => Math.abs(q.h) < 6 && Math.abs(q.lat) < q.hw + 4)) continue; if ([...g.tr.cars, ...g.cops, ...(g.tr.loose || [])].some((c) => hyp(c.x + (c.ox || 0) - x, c.z + (c.oz || 0) - z) < 14)) continue;
      if (g.sight({ x, z }, 1e3)) continue; // 看得到的地方不憑空變出車
      const c = new Driver(rng((R() * 1e6) | 0), R.pick([7, 8, 10, 11]), R.pick(COLS)); c.land(); Object.assign(c, { x, z, yaw: ax ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI, v: 14, w: null, turn: null, off: 4, fresh: true, hp: HP, mass: 1.1, name: '贓車' });
      this.car = c; this.t = this.idle = this.slow = this.look = this.pin = 0; this.hurt = 0; this.stop = 0; this.hitT = -9; this.hitK = 0; this.gone = 0; if (!this.route()) { this.car = null; continue; }
      this.mark = { x, z, r: 5, col: COL, kind: 'goal' }; g.rivals = [...g.rivals, c]; g.mt = 0; g.emit('toast', { text: TEXT[this.n++ % TEXT.length](this.heading(c)), ms: 3600 }); return true;
    } return false;
  }
  heading(c) { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return Math.abs(s) > Math.abs(q) ? (s > 0 ? '東' : '西') : q > 0 ? '南' : '北'; }
  /** 挑一個離玩家約兩個街區、不必迴轉也不會迎面撞上玩家的路口當下一站；在附近繞才追得到 */
  route() {
    const g = this.g, c = this.car, p = g.pl, R = this.R, P = g.P, N = g.N, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), i = Math.round(c.x / P), j = Math.round(c.z / P); let best = 1e9, sel = null;
    for (let t = 0; t < 7; t++) {
      const a = Math.max(-N, Math.min(N, i + R.int(-4, 4))), b = Math.max(-N, Math.min(N, j + R.int(-4, 4))); if (Math.abs(a - i) + Math.abs(b - j) < 2) continue; const q = g.go(c, { x: a * P, z: b * P }, false); if (!q || q.length < 2) continue;
      let l = 0, e = 0; while (e < q.length - 2 && hyp(q[e + 1].x - c.x, q[e + 1].z - c.z) < 9) e++; const ux = q[e + 1].x - c.x, uz = q[e + 1].z - c.z, back = (ux * fx + uz * fz) / (hyp(ux, uz) || 1); for (const o of q) if (hyp(o.x - p.x, o.z - p.z) < 50) l += 120;
      const s = l + (back < 0 ? 400 : 0) + Math.abs(hyp(a * P - p.x, b * P - p.z) - 210) * 0.6 + R.range(0, 60); if (s < best) { best = s; sel = q; }
    } if (!sel) return false; c.setPath(sel); return true;
  }
  /** 前面有慢車就換到比較空的一側，路中央也算 */
  lane() {
    const c = this.car, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), wide = halfW(Math.round((Math.abs(fx) > 0.7 ? c.z : c.x) / this.g.P)) > 10, L = wide ? [4, 0.4, 6.2, 8.6] : [3.6, 0.4], cost = L.map((o) => (Math.abs(o - c.off) > 0.1 ? 0.6 : 0));
    const near = Math.abs(fx) > 0.94 || Math.abs(fz) > 0.94; if (!near) return; const own = Math.abs(fx) > 0.7 ? (c.z - Math.round(c.z / this.g.P) * this.g.P) * Math.sign(fx) : -(c.x - Math.round(c.x / this.g.P) * this.g.P) * Math.sign(fz);
    for (const o of this.g.traffic) { if (o === c) continue; const dx = o.x + (o.ox || 0) - c.x, dz = o.z + (o.oz || 0) - c.z, f = dx * fx + dz * fz; if (f < 1 || f > 34 || Math.abs(o.y || 0) > 2.5) continue; const lat = own + dz * fx - dx * fz; L.forEach((q, i) => { if (Math.abs(lat - q) < 2.7) cost[i] += 2 - f / 34; }); }
    L.forEach((q, i) => { const e = q - own, x = c.x - fz * e, z = c.z + fx * e; for (const f of [5, 11, 18, 26]) if (this.g.solids.inside(x + fx * f, z + fz * f, 1.1)) { cost[i] += 6; break; } }); // 路中央的柱子
    c.off = L[cost.indexOf(Math.min(...cost))];
  }
  step(dt) {
    const g = this.g, c = this.car, p = g.pl, d = hyp(c.x - p.x, c.z - p.z); this.t += dt; this.shots();
    if (this.stop) { this.stop += dt; const k = halfW(Math.round((Math.abs(Math.sin(c.yaw)) > 0.7 ? c.z : c.x) / g.P)); c.off = k - 2.6; c.follow(dt, this.stop < 2.6 && c.path ? 8 - this.stop * 2.4 : 0, g.solids, g.traffic); if (d > 110 || (this.stop > 14 && !g.sight(c, 110)) || this.stop > 60 && d > 60) return this.clear(); }
    else {
      this.idle = d > 90 ? this.idle + dt : Math.max(0, this.idle - dt * 2); if (d > LOST || this.idle > BORED || this.t > 300) return this.clear(); // 溜走，不吵玩家
      if ((this.look -= dt) <= 0) { this.look = 0.25; this.lane(); const e = c.path?.[c.path.length - 1]; if (!e || c.seg >= c.path.length - 2 && hyp(e.x - c.x, e.z - c.z) < 45) this.route(); }
      /* 離得遠就以為沒事而放慢，追得到才好玩 */ const top = (d < 45 ? 29.5 : d < 100 ? 27 : d < 170 ? 24 : 19) * (1 - 0.22 * this.hurt); c.follow(dt, top, g.solids, g.traffic, 11.5);
      this.pin = d < 9 && Math.abs(c.v) < 4 ? this.pin + dt : Math.max(0, this.pin - dt); if (this.pin > 2.5) return this.caught(); /* 被玩家頂住動彈不得也算攔下 */ this.slow = Math.abs(c.v) < 3 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 2.5) { this.slow = 0; c.off = c.off > 2 ? 0.4 : 5; this.look = 2; this.route(); if (++this.gone > 3 && d > 90 && !g.sight(c, 260)) return this.clear(); }
    }
    const m = this.mark; m.x = c.x; m.z = c.z; m.y = c.y; this.smoke(dt);
  }
  smoke(dt) { const c = this.car, fx = this.crash?.fx, h = this.stop ? 1 : this.hurt; if (!fx || h < 0.4) return; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), [x, y, z] = this.crash.world(c, 0, 0.78, 1.5); fx.burn('disp', x, y, z, h < 0.7 ? 1 : 2, dt, this.crash.time, s * c.v, q * c.v, 1); }

  // ---------- 命中 ----------
  /** 子彈由 crash.shoot 扣 hp，這裡換算成受損；撞擊造成的扣血另外由 ram 計 */
  shots() { const c = this.car, k = HP - c.hp; c.hp = HP; if (k > 0 && !this.rammed) this.harm(k * 0.5); this.rammed = false; }
  /** game.bump 轉來：imp 是相對撞擊速度 / 18（公尺每秒）；黏著磨擦只算最重的那一下 */
  ram(imp, car) {
    if (!car || car !== this.car || this.stop) return; this.shots(); if (!this.car || this.stop) return; this.rammed = true; const k = Math.min(0.36, 0.07 + Math.max(0, imp - 0.08) * 0.75), again = this.t - this.hitT < 0.45, add = again ? Math.max(0, k - this.hitK) : k; if (!again) this.hitT = this.t; this.hitK = again ? Math.max(k, this.hitK) : k; this.harm(add);
  }
  harm(k) { if (this.stop || !(k > 0)) return; this.hurt += k; this.idle = 0; if (this.hurt >= 1) this.caught(); }
  caught() {
    const g = this.g, pay = 250 + Math.round(35 * Math.max(0, 1 - this.t / 100)) * 10; this.stop = 1e-3; this.hurt = 1; this.done++; this.car.brake = 1; this.mark.col = [0.1, 1, 0.55]; // 越快攔下越多
    g.emit('toast', { text: DONE[this.done % DONE.length], ms: 3200 }); g.pay(pay, '街頭通報'); g.addRep(8 + Math.round((pay - 250) / 50));
  }
  marks(k) { if (this.car && !this.stop) k.push(this.mark); }
}
