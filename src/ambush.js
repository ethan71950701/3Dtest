// 幫派的車：路上被攔（Ambush）與來搶地盤的車隊（Convoy）。車子都放進 game.rivals，繪製與碰撞沿用對手車那一套，撞它不算犯罪。
// 攔路：兩三輛廂型車先躲在前面路口的橫街，等你靠近才衝出來橫在路上，人下車等你。下車打贏有錢；掉頭或轉彎繞走也行，不會無故扣錢。
import { Driver } from './game.js';
import { halfW, rng, districtOf } from './city.js';
import { groundY } from './vehicles.js';
import { around } from './ways.js';
import { GANGS } from './dens.js';
const hyp = Math.hypot, rnd = (a, b) => a + (b - a) * Math.random(), pick = (l) => l[Math.floor(Math.random() * l.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const VAN = 2, COLS = { corp: [0.5, 0.52, 0.56], neontown: [0.36, 0.09, 0.02], harbor: [0.05, 0.05, 0.06], lotus: [0.45, 0.01, 0.03], coast: [0.02, 0.22, 0.26] }; // 廂型車、各幫派的車色
const HIDE = 26, SEEN = 82, IN = 2.3, FIGHT = 48, QUIT = 135, MEN = 3; // 躲在橫街多深、靠多近才衝出來、衝出來幾秒、多近開打、多遠算走掉、幾個人
const HEY = ['這條路今天要收過路費。', '車子不錯，下來聊一聊。', '聽說你拿了我們的頂樓？', '停車，別逼我們動手。'], BYE = ['算你跑得快！', '下次你就沒有路可以繞了！'], LOSE = ['好……好，路讓給你走。', '走了，我們走了！'];
export function van(kind, x, z, yaw, hp = 2.4) { const c = new Driver(rng((Math.random() * 1e6) | 0), VAN, COLS[kind] || COLS.neontown); c.land(); Object.assign(c, { x, z, yaw, v: 0, w: null, on: null, y: undefined, turn: null, off: 4, fresh: true, hp, mass: 1.6, raider: true, name: '幫派' }); return c; }
const drop = (g, L) => { for (const c of L) { c.dmg = null; } g.rivals = g.rivals.filter((o) => !L.includes(o)); };

export class Ambush {
  /** o：game turf toast audio */
  constructor(o) { Object.assign(this, o); this.next = rnd(150, 240); this.cur = null; this.t = 0; }
  get people() { return this.game.chat?.people; }
  /** 正在被攔：主線先不要自動開始 */
  get near() { const A = this.cur; return !!A && A.st === 'block' && !A.won && this.dist(A) < FIGHT + 25; }
  dist(A) { const p = this.game.pl; return hyp(A.x - p.x, A.z - p.z); }
  get now() { const A = this.cur; if (!A || A.st !== 'block' || A.won || A.mute || this.dist(A) > 90) return null; const p = this.game.pl, n = A.men.filter((f) => !f.wreck && !f.dead).length; return { id: 'e:amb', kind: 'amb', name: `${A.gang}攔路`, at: null, left: null, text: p.foot ? this.dist(A) > 38 ? `走過去打倒他們　${Math.round(this.dist(A))} 公尺` : `打倒他們　剩 ${n}` : this.dist(A) > 38 ? '開近一點；不想打就繞路' : '停車，下車打一架；不想打就繞路' }; }
  leave() { if (!this.now) return false; this.cur.mute = true; return true; }
  get free() { const G = this.game, p = G.pl; return this.turf.on && G.school.open('street') && this.turf.quiet() && !this.turf.raid && !p.foot && !p.on && Math.abs(p.y || 0) < 1 && !!this.people?.ready && this.people.list.length > 12; }
  update(dt) {
    const A = this.cur, G = this.game; if (A) return this.run(A, dt); if (!this.free) return; if ((this.next -= dt) > 0 || hyp(G.pl.vx, G.pl.vz) < 9) return; if (!this.spawn()) this.next = 1.2;
  }
  spawn() {
    const G = this.game, p = G.pl, P = G.P, N = G.N, s = Math.sin(p.yaw), q = Math.cos(p.yaw), ax = Math.abs(s) > 0.94 ? 1 : Math.abs(q) > 0.94 ? 0 : -1; if (ax < 0) return false;
    const dir = Math.sign(ax ? s : q), k = Math.round((ax ? p.z : p.x) / P), run = ax ? p.x : p.z, n = dir > 0 ? Math.ceil((run + 105) / P) : Math.floor((run - 105) / P), gap = Math.abs(n * P - run); if (gap > 215 || Math.abs(n) >= N || Math.abs(k) >= N || Math.abs((ax ? p.z : p.x) - k * P) > halfW(k)) return false;
    const W = halfW(k), C = halfW(n), at = (l, a) => { const r = n * P + dir * a; return ax ? [r, k * P + l] : [k * P + l, r]; }, [cx, cz] = at(0, C + 6), kind = districtOf(cx, cz), num = W > 10 ? 3 : 2, ends = num > 2 ? [-7.6, 0.4, 8] : [-3.9, 3.9]; /* l：橫向，a：沿著行進方向 */
    const flat = (x, z) => !around(x, z).some((o) => Math.abs(o.h) < 8 && Math.abs(o.lat) < o.hw + 5); if (![[0, C + 6], [W + HIDE, 0], [-W - HIDE, 0], [0, 0]].every((e) => flat(...at(...e)))) return false;
    const L = []; for (let i = 0; i < num; i++) { const side = i === 1 && num > 2 ? 1 : Math.sign(ends[i]) || 1, back = L.filter((o) => o.side === side).length, l0 = side * (W + HIDE + back * 8), [x, z] = at(l0, -side * dir * (ax ? -1 : 1) * 3.4), a0 = Math.atan2(at(0, 0)[0] - at(side, 0)[0], at(0, 0)[1] - at(side, 0)[1]); if (!G.clear(x, z, 2) || G.sight({ x, z }, 1e3) || G.solids.inside(...at(ends[i], C + 6), 1)) return false; L.push({ side, l0, l1: ends[i], a0, x, z, d: back * 0.7 + (i % 2) * 0.35 }); }
    const vans = L.map((o) => { const c = van(kind, o.x, o.z, o.a0); c.way = o; return c; }); G.rivals = [...G.rivals, ...vans]; this.cur = { st: 'hide', gang: GANGS[kind]?.[0] || '幫派', kind, vans, men: [], x: cx, z: cz, ax, k, dir, C, W, at, t: 0, node: at(0, 0) }; return true;
  }
  run(A, dt) {
    const G = this.game, p = G.pl, d = this.dist(A); A.t += dt; if (G.cur || G.dead > 0 || G.sky?.on || !A.vans.every((c) => G.rivals.includes(c))) return this.end(A);
    if (A.st === 'hide') { const g = hyp(A.node[0] - p.x, A.node[1] - p.z), off = Math.abs((A.ax ? p.z : p.x) - A.k * G.P) > A.W + 6; for (const c of A.vans) c.settle(dt); if (off || g > 240 || A.t > 40 || p.foot) return this.end(A, 45); if (g < SEEN + Math.max(0, hyp(p.vx, p.vz) - 18) * 1.6) { A.st = 'dash'; A.t = 0; this.audio?.sfx('heat'); } return; }
    if (A.st === 'dash') { let go = false; for (const c of A.vans) { const o = c.way, u = clamp((A.t - o.d) / IN, 0, 1); if (u < 1) go = true; const e = u * u * (3 - 2 * u), m = 1 - e, l = m * m * o.l0 + 2 * m * e * o.l1 + e * e * o.l1, a = m * m * 0 + 2 * m * e * 0.5 + e * e * (A.C + 6), [x, z] = A.at(l, a), vx = x - c.x, vz = z - c.z, v = hyp(vx, vz); if (v > 0.02 && u < 0.97) { const y = Math.atan2(vx, vz), cross = o.a0, w = clamp((u - 0.45) / 0.5, 0, 1); c.yaw = wrap(y + wrap(cross - y) * w); } c.v = v / Math.max(dt, 1e-3) * (u < 1 ? 1 : 0); c.x = x; c.z = z; c.brake = u > 0.6 ? 1 : 0; c.ox = c.oz = 0; } if (!go) this.stop(A); return; }
    for (const c of A.vans) { c.v = 0; if (!c.wreck) c.settle(dt); }
    if (p.foot && !A.fist && d < FIGHT) { A.fist = true; if (!G.gigs.arms?.w?.melee) G.gigs.arms?.pick(4); } /* 他們空手，你也先換成拳頭；要換槍隨你 */ const L = A.men.filter((f) => !f.wreck && !f.dead); if (this.fail) { this.fail = false; return this.end(A, rnd(420, 600)); } if (!A.won && A.men.length && !L.length) this.win(A);
    if (d > QUIT || (A.won && d > 70 && A.t > 6)) { if (!A.won && !A.mute && d < 200) G.inside?.tell(A.gang, pick(BYE)); if (!A.vans.some((c) => G.sight(c, 1e3)) || d > 260 || d > QUIT + 40) return this.end(A, rnd(420, 660)); if (!A.won) { A.won = A.mute = true; A.t = 0; } }
  }
  /** 停好了，人下車 */
  stop(A) {
    const G = this.game; A.st = 'block'; A.t = 0; this.fail = false; if (G.sky && !G.sky.m) G.sky.ready(); for (let i = 0; i < MEN; i++) { const [x, z] = A.at((i - 1) * 3.1, A.C + 2.4), y = groundY(x, z), d = { street: true, y, l: { x, z }, gang: [A.gang], inside: (a, b) => G.street.clear(a, b) }; const f = G.street?.hire(x, z, d); if (f) A.men.push(f); }
    if (!A.men.length) return this.end(A, 60); G.inside?.tell(A.gang, pick(HEY)); this.toast(`${A.gang}把路擋住了。下車打一架，或繞路走`, 4200); G.mt = 0;
  }
  win(A) { const G = this.game, n = 200 + 60 * A.men.length; A.won = true; A.t = 0; G.pay(n, `教訓${A.gang}`); G.addRep(12); this.audio?.sfx('complete'); G.inside?.tell(A.gang, pick(LOSE)); this.toast(`${A.gang}認輸了，錢留下　+$${n}`, 3600); }
  end(A, wait = 90) { const G = this.game; drop(G, A.vans); for (const f of A.men) { if (f.man) G.gigs.thugs.free(f); f.dead = true; } G.gigs.foes = G.gigs.foes.filter((f) => !f.dead); this.cur = null; this.next = wait; G.mt = 0; }
}

/** 來搶地盤的車隊：真的從路上開過去，半路打掉就不會來了 */
export class Convoy {
  /** n 輛，secs 秒後到 d 那棟 */
  constructor(game, d, n, secs, close = 0) { /* close：離玩家多近的地方出發（追車用），0 是照離目的地的距離挑 */
    this.g = game; this.d = d; this.left = n; this.all = n; this.vans = []; const p = game.pl, P = game.P, N = game.N; let best = null, bs = 1e9;
    for (let t = 0; t < 40; t++) { const i = Math.round(rnd(-N, N)), j = Math.round(rnd(-N, N)), x = i * P + 4, z = j * P + 34, l = hyp(x - d.x, z - d.z), q = hyp(x - p.x, z - p.z); if (q < 190 || !game.clear(x, z, 3) || !game.clear(x, z - 12 * (n - 1), 3) || game.sight({ x, z }, 1e3)) continue; const s = close ? Math.abs(q - close) + (l < 900 ? 900 - l : 0) : Math.abs(l - 900) + Math.max(0, 300 - q); if (s < bs) { bs = s; best = [x, z]; } }
    if (!best) return; for (let i = 0; i < n; i++) { const c = van(d.kind, best[0], best[1] - 12 * i, Math.PI, 2.4); const r = game.go(c, { x: d.x, z: d.z }, false); if (!r || r.length < 2) return; c.setPath(r); this.vans.push(c); } this.len = 0; const r = this.vans[0].path; for (let i = 1; i < r.length; i++) this.len += hyp(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); this.top = clamp(this.len / Math.max(30, secs - 15), 7, 17); game.rivals = [...game.rivals, ...this.vans];
  }
  get live() { return this.vans.filter((c) => !c.wreck); }
  /** 回傳這一幀被打掉幾輛 */
  step(dt) {
    const g = this.g, d = this.d; let n = 0; const s = dt > 0.022 ? 2 : 1; for (const c of this.vans) { if (c.wreck) { if (!c.out) { c.out = true; n++; this.left--; } continue; } const l = hyp(d.x - c.x, d.z - c.z), end = l < 34 || c.seg >= c.path.length - 2 && l < 95; if (end) c.here = true; for (let i = 0; i < s; i++) c.follow(dt / s, c.here ? 0 : this.top, g.solids, g.traffic, 9); } return n;
  }
  /** 沒被打掉的都到了 */
  get here() { return this.live.length > 0 && this.live.every((c) => c.here); }
  clear() { drop(this.g, this.vans); this.vans = []; }
  marks(k) { for (const c of this.live) k.push({ x: c.x, z: c.z, y: c.y, r: 4, col: [1, 0.2, 0.12], kind: 'foe' }); }
}
