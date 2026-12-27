// 事件推進的任務：一段任務由好幾個小段（beat）接起來，玩家「做到某件事」才往下走，不是開到某個點。
// 小段的內容寫在 story.js 的 beats，這裡只管現在是第幾段、目標在哪、誰站在哪裡、什麼時候算做到。
//   on：foot 下車、car 回到車上、talk 跟人說完話、top 上到空橋、thief 趕走車旁邊的人
//   goal 目標文字；enter 進入這一段說的話；hint 一陣子沒進展的提醒（卡住也走得下去）
import { groundY } from './vehicles.js';
import { P, halfW } from './city.js';

const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), LATE = 9, QUICK = 45, SHY = 9, FAR = 45;
const val = (x, ...a) => (typeof x === 'function' ? x(...a) : x);

export class Beats {
  constructor(g) { this.g = g; this.guest = null; this.thief = null; }
  get cur() { const c = this.g.cur; return c?.beat ? c : null; }
  get step() { const c = this.cur; return c ? c.m.beats[c.n] : null; }
  /** 教滑翔翼的時機：現在可以從高處跳下去 */
  get leap() { return !!this.step?.leap; }
  get meet() { return this.g.meet; }

  start(c) {
    const m = c.m, s = m.site; Object.assign(c, { beat: true, n: -1, bt: 0, late: false, quick: false }); this.wipe();
    // 電梯沒載入時（測試）用資料裡的位置頂著，流程照樣走得完
    this.lift = (this.g.lifts?.list || []).filter((l) => hyp(l.x - s.x, l.z - s.z) < 6).sort((a, b) => Math.abs(a.y1 - s.y1) - Math.abs(b.y1 - s.y1))[0] || { x: s.x, z: s.z, y0: 0.2, y1: s.y1, y: 0.2 };
    this.next(true);
  }
  wipe() { const M = this.meet; if (this.guest) M?.leave(this.guest); if (this.thief) M?.leave(this.thief); this.guest = this.thief = null; this.said = this.wait = 0; this.ran = false; }
  /** 往下一小段 */
  next(first) {
    const c = this.cur, G = this.g; if (!c) return; c.n++; c.bt = 0; c.nag = 0; this.wait = 0; this.ran = false; const b = this.step; if (!b) { this.finish(c); return; }
    if (!first) { G.emit('checkpoint', { i: c.n, n: c.m.beats.length, text: this.text(b) }); } if (b.enter) G.story.say(b.enter); G.rt = G.mt = 0; G.plan = null;
  }
  finish(c) { const q = c.quick, t = `${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, '0')}`; this.wipe(); this.g.complete(q ? 1.25 : 1, c.t, q ? '動作夠快，當場嚇跑他　酬勞 +25%' : `耗時 ${t}`); }

  // ---------- 位置 ----------
  feet() { const p = this.g.pl; return p.y + (p.foot?.h || 0); }
  /** 人在空橋那一層 */
  get up() { return !!this.g.pl.foot && Math.abs(this.feet() - this.lift.y1) < 2.5 && hyp(this.g.pl.x - this.lift.x, this.g.pl.z - this.lift.z) < 40; }
  /** 自己停著的車；開別人的車來就是剛下的那台 */
  car() { const F = this.g.gigs.foot, L = this.g.tr.loose || []; return F?.own || L.filter((c) => c.taken && !c.wreck).at(-1) || null; }
  /** 現在該去的地方 */
  aim(b) {
    const c = this.cur, p = this.g.pl, s = c.m.site, l = this.lift; if (b.on === 'top') return this.up ? null : { x: l.x, z: l.z, y: l.y0 };
    if (b.on === 'talk') return b.high && !this.up ? { x: l.x, z: l.z, y: l.y0 } : { ...(b.high ? s.high : s.low), y: b.high ? l.y1 : undefined };
    if (b.on === 'foot') return { ...s.low }; if (!p.foot) return null; const h = b.on === 'thief' && this.thief; if (h?.p) return { x: h.at.x, z: h.at.z }; const q = this.car(); return q ? { x: q.x, z: q.z, y: q.y } : null;
  }
  text(b) { const p = this.g.pl; if (b.high && !this.up) return p.foot ? '搭電梯回到空橋上' : '下車，搭電梯回到空橋上'; if (!p.foot && b.on !== 'foot' && b.on !== 'car' && b.on !== 'thief') return '下車，' + val(b.goal, this.g); return val(b.goal, this.g); }

  // ---------- 人 ----------
  /** 讓阿樺站在這一段該在的地方；搭電梯時跟著一起上去 */
  cast(b, c) {
    const M = this.meet; if (!M?.people || !b.who) return null; const s = c.m.site, l = this.lift, p = this.g.pl;
    if (!this.guest) { const q = b.high ? s.high : s.low; if (hyp(q.x - p.x, q.z - p.z) > 135) return null; const at = { x: q.x, z: q.z, yaw: q.yaw || 0, ...(b.high ? { y: l.y1 } : null) }; this.guest = M.put('beat', b.who, at); this.guest.who = b.who; }
    const a = this.guest, q = M.live(a); if (!q) return null; const ride = this.g.lifts?.ride?.l === l, go = (x, z, y) => { q.hx = a.at.x = x; q.hz = a.at.z = z; q.hy = y; };
    if (b.on === 'top') { if (ride || a.in) { const y = ride ? l.y : this.up ? l.y1 : l.y; if (!a.in || hyp(q.x - l.x, q.z - l.z) > 1.6) { q.x = l.x + 0.75; q.z = l.z + 0.75; q.fresh = true; } a.in = true; go(l.x + 0.75, l.z + 0.75, y); q.y = y; } else go(l.x + 0.75, l.z + 0.75, undefined); }
    else if (b.high) { a.in = false; go(s.high.x, s.high.z, l.y1); } q.rush = 1.95; q.face = !ride && M.near(a) < 14; return a;
  }
  /** 可以開口了：同一層、夠近 */
  get prompt() { const b = this.step, a = this.guest; return b?.on === 'talk' && a?.p && this.g.pl.foot && Math.abs(a.p.y - this.feet()) < 2 && (!b.high || hyp(a.p.x - a.p.hx, a.p.z - a.p.hz) < 1.2) && this.meet.near(a) < 2.9 ? a : null; }
  get lines() { return this.step.say; }
  /** 談完了（meet 呼叫）；被打斷就重談 */
  spoke(done) { if (done && this.step?.on === 'talk') this.next(); }

  /** 車子旁邊的人：站在車門邊；趕走之後往遠離玩家的方向跑 */
  shady(c, dt) {
    const M = this.meet, G = this.g, p = G.pl, q = this.car(); if (!M?.people || !q) return; if (!this.thief) { const s = Math.sin(q.yaw), k = Math.cos(q.yaw); let at = null; for (const [a, b] of [[1.75, 0.2], [-1.75, 0.2], [0, 3.3], [0, -3.3]]) { const x = q.x + k * a + s * b, z = q.z - s * a + k * b; if (!G.solids.inside(x, z, 0.35)) { at = { x, z, yaw: Math.atan2(q.x - x, q.z - z) }; break; } } if (!at) return; this.thief = M.put('beat2', { rig: 'm4', gear: 2 }, at); this.thief.o.act = 'photo'; this.home = { x: q.x, z: q.z }; }
    const a = this.thief, r = M.live(a); if (r && !this.ran) r.face = false; if (r) M.act(a, this.ran ? 'wait' : 'photo');
  }
  bolt() {
    const a = this.thief, r = a?.p, p = this.g.pl; this.ran = true; if (!r) return; let best = null, bs = -1e9; for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8, s = Math.sin(t), k = Math.cos(t); let l = 0; while (l < 60 && !this.g.solids.inside(r.x + s * (l + 1.5), r.z + k * (l + 1.5), 0.5)) l += 1.5; const x = r.x + s * l, z = r.z + k * l, i0 = Math.round(x / P), j0 = Math.round(z / P), road = Math.abs(x - i0 * P) < halfW(i0) || Math.abs(z - j0 * P) < halfW(j0), v = Math.min(l, 40) + (Math.abs(wrap(Math.atan2(r.x - p.x, r.z - p.z) - t)) < 1.3 ? 25 : 0) - (road ? 8 : 0); if (l > 8 && v > bs) { bs = v; best = { x, z }; } }
    if (best) { r.hx = best.x; r.hz = best.z; } r.rush = 4.6; r.face = false; this.g.gigs.audio?.sfx('ping');
  }

  // ---------- 每幀 ----------
  update(dt) {
    const c = this.cur; if (!c) { if (this.guest || this.thief) this.wipe(); return; } const G = this.g, p = G.pl, b = this.step; if (!b) return; c.bt += dt; const S = G.story, hot = G.heatP >= 1; this.cast(b, c);
    c.obj = hot ? '先甩開警方' : this.meet?.talk ? '和阿樺談話' : this.text(b); c.goal = hot || this.meet?.talk ? null : this.aim(b); if (G.dead > 0) return;
    if (b.hint && c.nag < 1 && c.bt > (b.wait || 40) && !S.busy && !hot) { c.nag = 1; S.say(b.hint); }
    if (b.on === 'foot') { if (p.foot) this.next(); }
    else if (b.on === 'car') { if (!p.foot) this.next(); }
    else if (b.on === 'top') { if (this.up && !G.lifts?.ride) this.next(); }
    else if (b.on === 'talk') { // 人物載不到：改用耳機講完，不會卡住
      if (!this.guest?.p && (!b.high || this.up || this.wait > LATE) && !hot && (this.wait += dt) > LATE && !this.said) { this.said = 1; S.cut(); S.say(b.say); } else if (this.said && !S.busy) { this.said = 0; this.next(); }
    } else if (b.on === 'thief') {
      this.shady(c, dt); const q = this.car(), a = this.thief, d = a ? hyp(a.at.x - p.x, a.at.z - p.z) : q ? hyp(q.x - p.x, q.z - p.z) : 0, moved = a && q && hyp(q.x - this.home.x, q.z - this.home.z) > 5, low = this.feet() < 6; /* 把車叫走也算；直接上車也算 */
      if (!p.foot || moved || (d < SHY && low)) { c.quick = c.bt < QUICK; this.bolt(); S.cut(); S.say(moved ? b.moved : c.quick ? b.fast : b.slow); this.next(); }
    }
    if (this.thief?.p && this.ran && this.meet.near(this.thief) > FAR) { this.meet.people.fire('beat2'); this.thief = null; }
  }
  marks(k) { const c = this.cur, b = this.step, t = c.goal; if (!t || !b) return; const p = this.g.pl, bad = b.on === 'thief'; k.push({ x: t.x, z: t.z, y: t.y ?? groundY(t.x, t.z), r: p.foot ? (b.on === 'talk' && !(b.high && !this.up) ? 1.1 : bad ? 0.8 : 2.2) : 7, col: bad ? [1, 0.16, 0.2] : [1, 0.85, 0.05], kind: 'goal' }); }
}
