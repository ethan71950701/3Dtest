// 事件推進的任務：一段任務由好幾個小段（beat）接起來，玩家「做到某件事」才往下走，不是開到某個點。
// 小段的內容寫在 story.js 的 beats，這裡只管現在是第幾段、目標在哪、誰站在哪裡、什麼時候算做到。
//   on：foot 下車、car 回到車上、talk 跟人說完話、top 上到空橋、thief 趕走車旁邊的人
//       in 開進隧道、hold 撐住 secs 秒不踩煞車（踩了走另一條）、out 開出隧道
//       lure 讓警察看著你 secs 秒（看不到就不算）、lose 甩掉他們
//       reach 開到 site 那裡、fight 打倒走上來的人（數量是 m.hot + 1；開車離開也算，走另一組台詞 fled）
//       steal 避開守衛打開箱子（dens.js 的據點借用在 m.site 的電梯頂樓）、away 離開頂樓；car 帶 alert：被發現過就有警察
//       burn 坐在車上按一個鍵：自動停車、玩一次攔截（hack.js），成功才往下；失手兩次就算過，不會卡住
//       reach 帶 pt：開到 pts[0] 停下；lose 帶 chase：一定會先碰到警察，不會悄悄結束
//       find 照描述找一個看得到的東西（to、r）：沒有導航線，只顯示訊號強弱；沒有變近就說方向，再找不到才開導航（c.helped）
//       roam 隨便開，開滿 far 公尺（at 的時間點改算公尺）；stop 把車停下來
//       bend 在 pts[pt] 那個路口甩尾過彎（m.need 分）；連續三次沒甩成，之後轉過去就算
//       do：每幀交給 tick(beats, c, dt, b) 自己處理（boss.js 的對決）
//       room 走進 to 旁邊那間店；hear 站著聽完 enter 的話
//       wreck 打掉 n 台來拖車的回收車（甩得夠遠、或拖太久也會往下）；gone 開離 site 至少 r 公尺；bell 走到 home 那一家按一下
//       home：第幾個 pts 的路口轉角當成一戶人家的門口（talk、bell 用）；heat：進這一段時警察來了（m.heat）
//   from：這個人從 [沿線, 橫向] 走過來，不是一開始就站在那裡
//   goal 目標文字；enter 進入這一段說的話；hint 一陣子沒進展的提醒（卡住也走得下去）
import { groundY } from './vehicles.js';
import { P, halfW } from './city.js';
import { at, probe, BY } from './ways.js';
import { roomAt } from './rooms.js';
import { RIG, PIECE, only } from './rig.js';

const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), LATE = 9, QUICK = 45, SHY = 9, FAR = 45, PACE = 20, DEEP = -6, FLED = 45, DROP = 14, RANGE = 560, STRAY = 12, GUIDE = 48, SHAKE = 60, BEND = 48, GIVEUP = 120, BOX = only(PIECE.TERM); // 訊號多遠歸零；多久沒有變近就說方向、多久開導航 // PACE：隧道裡夜鶯收著油門的車速（公尺／秒）
const val = (x, ...a) => (typeof x === 'function' ? x(...a) : x);

export class Beats {
  constructor(g) { this.g = g; this.mess = []; this.guest = null; this.thief = null; }
  get cur() { const c = this.g.cur; return c?.beat ? c : null; }
  get step() { const c = this.cur; return c ? c.m.beats[c.n] : null; }
  /** 教滑翔翼的時機：現在可以從高處跳下去 */
  get leap() { return !!this.step?.leap; }
  get meet() { return this.g.meet; }

  start(c) {
    const m = c.m, s = m.site; this.den = null; if (this.g.turf) this.g.turf.ko = false; this.gang = null; this.crew = null; this.box = null; this.door = null; Object.assign(c, { beat: true, n: -1, bt: 0, late: false, quick: false, note: '', left: null, miss: 0, helped: false }); this.wipe(); this.lift = null; this.spot = null; { const k = this.mark; if (k?.id === m.id) { this.mark = null; const n = (m.back || {})[k.n] ?? k.n; if (n > 0) { c.n = n - 1; c.from = n; c.loud = k.loud; c.heat1 = n === k.n ? k.heat : 0; c.all = 1; /* 接著做的不算一次就過 */ } } } if (!s) return this.next(true);
    if (s.w) { const q = at(s.w, s.s, s.lat), r = at(s.w, s.s, 0); this.spot = { x: q.x, z: q.z, y: q.y, w: s.w, s: s.s, yaw: Math.atan2(r.x - q.x, r.z - q.z) }; return this.next(true); } this.spot = null;
    // 電梯沒載入時（測試）用資料裡的位置頂著，流程照樣走得完
    this.lift = (this.g.lifts?.list || []).filter((l) => hyp(l.x - s.x, l.z - s.z) < 6).sort((a, b) => Math.abs(a.y1 - s.y1) - Math.abs(b.y1 - s.y1))[0] || { x: s.x, z: s.z, y0: 0.2, y1: s.y1, y: 0.2 };
    this.next(true);
  }
  wipe() { for (const f of this.mess.splice(0)) f(); const M = this.meet; if (this.guest) M?.leave(this.guest); if (this.thief) M?.leave(this.thief); this.guest = this.thief = null; this.said = this.wait = 0; this.ran = false; this.unburn(); this.calm(); this.box = this.door = null; }
  /** 收掉打手與守衛 */
  calm() { const G = this.g; for (const f of G.gigs?.foes || []) if (f.tale || f.den?.tale) { if (f.man) G.gigs.thugs.free(f); f.dead = true; } if (G.gigs) G.gigs.foes = G.gigs.foes.filter((f) => !f.dead); if (G.dens?.cur?.tale) { G.dens.busy = null; G.dens.cur = null; } this.den = this.gang = null; if (this.crew) { const L = this.crew; this.crew = null; for (const q of L) q.chasing = false; G.cops = G.cops.filter((q) => !L.includes(q) || q.wreck); } }
  /** 往下一小段 */
  next(first) {
    const c = this.cur, G = this.g; if (!c) return; c.n++; c.bt = 0; c.nag = 0; c.k = 0; c.best = 1e9; c.stray = 0; c.told = 0; c.guide = false; c.left = null; c.seen = new Set(); this.wait = this.press = this.gone = 0; this.ran = false; const b = this.step; if (!b) { this.finish(c); return; }
    this.door = null; if (b.home != null && b.who && this.guest && this.guest.who !== b.who) { this.meet?.leave(this.guest); this.guest = null; } if (b.heat) G.setHeat(Math.max(G.heatP, c.m.heat + 0.05)); else if (first && c.heat1 >= 1 && b.on === 'lose') G.setHeat(Math.max(G.heatP, Math.floor(c.heat1) + 0.05)); /* 甩警察時失敗：警察還在追 */
    if (!first) { G.emit('checkpoint', { i: c.n, n: c.m.beats.length, text: this.text(b) }); } if (b.enter && !first) G.story.say(b.scene && !c.loud ? [{ scene: b.scene, lines: b.enter.slice(0, 1) }, ...b.enter.slice(1)] : b.enter); /* 被追著跑時不演，免得打斷 */ /* 第一步的由 story 接在開場白後面，不然會被清掉 */ G.rt = G.mt = 0; G.plan = null;
  }
  finish(c) { if (c.m.gift) { c.quick = true; c.note = '三碗麵都送到了'; } if (c.m.eyes && !c.helped) { c.quick = true; c.note = '沒有靠導航，自己找到的'; } const q = c.quick, t = `${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, '0')}`; this.wipe(); this.g.complete(q ? 1.25 : 1, c.t, q ? `${c.note || '動作夠快，當場嚇跑他'}　酬勞 +25%` : c.note || `耗時 ${t}`); }

  // ---------- 位置 ----------
  feet() { const p = this.g.pl; return p.y + (p.foot?.h || 0); }
  /** 人在空橋那一層 */
  get up() { return !!this.g.pl.foot && Math.abs(this.feet() - this.lift.y1) < 4 && hyp(this.g.pl.x - this.lift.x, this.g.pl.z - this.lift.z) < 40; }
  /** 要回去的車：自己的車，或剛下的那台別人的車，看哪台近 */
  car() { const F = this.g.gigs.foot, L = this.g.tr.loose || []; const p = this.g.pl, d = (c) => hyp(c.x - p.x, c.z - p.z), A = [F?.last, F?.own].filter((c) => c && !c.wreck && L.includes(c)); return A.sort((a, b) => d(a) - d(b))[0] || F?.own || L.filter((c) => c.taken && !c.wreck).at(-1) || null; }
  /** 現在該去的地方 */
  aim(b) {
    const c = this.cur, p = this.g.pl, s = c.m.site, l = this.lift; if (b.tick || ['lure', 'lose', 'fight', 'away', 'burn', 'hear', 'wreck', 'gone', 'roam', 'stop'].includes(b.on)) return null; if (b.on === 'bend') return c.pts[b.pt]; if (b.home != null) return this.door || c.pts[b.home]; if (b.pt) return c.pts[0]; if (b.on === 'find') return c.guide ? { x: b.to[0], z: b.to[1] } : null; if (b.on === 'room') { const R = this.g.inside?.rooms, r = R && roomAt(R, b.to[0], b.to[1], 0.5), o = r?.door; if (!o || roomAt(R, p.x, p.z, 0.3) === r || hyp(o.x - p.x, o.z - p.z) < 1.6) return { x: b.to[0], z: b.to[1] }; const l = hyp(o.x - b.to[0], o.z - b.to[1]) || 1; return { x: o.x + (o.x - b.to[0]) / l * 0.8, z: o.z + (o.z - b.to[1]) / l * 0.8 }; /* 先帶到門口，不要叫人穿牆走直線 */ }
    if (b.on === 'steal' && this.up) { const k = this.den?.crate; return k && !k.open ? { x: k.x, z: k.z, y: l.y1 } : null; } if (b.on === 'steal') return { x: l.x, z: l.z, y: l.y0 };
    if (this.spot) { const w = BY[s.w]; if (b.on === 'in' || (b.on === 'hold' && !this.inside)) { const q = at(s.w, 160, 0); return { x: q.x, z: q.z, y: q.y, w: s.w, s: 160 }; } if (b.on === 'out') { const q = at(s.w, w.L, 0); return { x: q.x, z: q.z, y: q.y, w: s.w, s: w.L }; } if (b.on !== 'car') return this.spot; }
    if (b.on === 'top') return this.up ? null : { x: l.x, z: l.z, y: l.y0 };
    if (b.on === 'talk') return b.high && !this.up ? { x: l.x, z: l.z, y: l.y0 } : { ...(b.high ? s.high : s.low), y: b.high ? l.y1 : undefined };
    if (b.on === 'foot') return { ...(s.low || l) }; if (!p.foot) return null; const h = b.on === 'thief' && this.thief; if (h?.p) return { x: h.at.x, z: h.at.z }; const q = this.car(); return q ? { x: q.x, z: q.z, y: q.y } : null;
  }
  /** 車子在隧道裡面 */
  get inside() { const s = this.cur?.m.site, p = this.g.pl; return !!s?.w && p.on?.id === s.w && p.y < DEEP; }
  text(b) { const p = this.g.pl; if (b.tick) return this.cur.obj || ''; if (b.home != null) { const q = this.door || this.cur.pts[b.home]; return (this.far = hyp(q.x - p.x, q.z - p.z) > (this.far ? 42 : 62)) ? b.go : (p.foot ? '' : '下車，') + b.goal; } if (b.on === 'hold' && !this.inside) return '開回隧道裡'; if (b.on === 'steal' && !this.up) return p.foot ? '搭貨梯回到頂樓' : '下車，搭貨梯回到頂樓'; if (b.high && !this.up) return p.foot ? '搭電梯回到空橋上' : '下車，搭電梯回到空橋上'; if (p.foot && ['in', 'hold', 'out', 'lure', 'lose', 'gone'].includes(b.on)) return '回到車上'; if (!p.foot && (b.on === 'talk' || b.on === 'fight' || b.on === 'room' || (b.on === 'top' && !b.far))) return '下車，' + val(b.goal, this.g); return val(b.goal, this.g) + (b.on === 'car' && p.foot ? this.g.callTip(this.car()) : ''); }

  // ---------- 人 ----------
  /** 讓阿樺站在這一段該在的地方；搭電梯時跟著一起上去 */
  cast(b, c) {
    const M = this.meet; if (!M?.people || !b.who) return null; const s = c.m.site, l = this.lift, p = this.g.pl;
    if (!this.guest) { if (b.home != null && !this.door) return null; const q = this.door || this.spot || (b.high ? s.high : s.low); if (hyp(q.x - p.x, q.z - p.z) > 135) return null; const at = { x: q.x, z: q.z, yaw: q.yaw || 0, ...(b.high ? { y: l.y1 } : this.spot && !this.door ? { y: q.y } : null) }; this.guest = M.put('guest' + c.n, b.who, at); this.guest.who = b.who; this.guest.came = !b.from; }
    const a = this.guest, q = M.live(a); if (!q) return null; if (!a.came) { a.came = true; const f = at(this.spot.w, ...b.from); q.x = f.x; q.z = f.z; q.y = f.y; q.fresh = true; } const ride = !!l && this.g.lifts?.ride?.l === l, go = (x, z, y) => { q.hx = a.at.x = x; q.hz = a.at.z = z; q.hy = y; };
    if (b.on === 'top') { if (ride || a.in) { const y = ride ? l.y : this.up ? l.y1 : l.y; if (!a.in || hyp(q.x - l.x, q.z - l.z) > 1.6) { q.x = l.x + 0.75; q.z = l.z + 0.75; q.fresh = true; } a.in = true; go(l.x + 0.75, l.z + 0.75, y); q.y = y; } else go(l.x + 0.75, l.z + 0.75, undefined); }
    else if (b.high) { a.in = false; go(s.high.x, s.high.z, l.y1); } q.rush = 1.95; q.face = !ride && M.near(a) < 14; return a;
  }
  /** 可以開口了：同一層、夠近 */
  get prompt() { const b = this.step, a = this.guest; return b?.on === 'talk' && a?.p && this.g.pl.foot && Math.abs(a.p.y - this.feet()) < 2 && (!(b.high || b.from) || hyp(a.p.x - a.p.hx, a.p.z - a.p.hz) < 1.2) && this.meet.near(a) < 2.9 ? a : null; }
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
    const c = this.cur; if (!c) { if (this.mess.length || this.guest || this.thief || this.den || this.gang || this.hot0 || this.crew || this.box) this.wipe(); return; } const G = this.g, p = G.pl, b = this.step; if (!b) return; if (!this.meet?.talk) c.bt += dt; /* 談話時不算拖延，談完才不會又催一次 */ const S = G.story, hot = G.heatP >= 1; if (b.home != null && !this.door) this.porch(c, b); this.cast(b, c);
    c.obj = hot && !b.hot ? '先甩開警方' : this.meet?.talk ? `和${this.meet.nick(b.who)}談話` : this.text(b); c.goal = (hot && !b.hot) || this.meet?.talk ? null : this.aim(b); if (c.m.boss) { if (G.turf?.ko) return G.fail('你倒下了'); if (c.m.hush && c.loud) return G.fail('被發現了'); } if (this.meet?.talk && p.foot) p.foot.safe = 1; /* 談話時不會被車撞傷 */ if (G.dead > 0) return;
    if (b.hint && c.nag < 1 && c.bt > (b.wait || 40) && !S.busy && !hot) { c.nag = 1; S.say(b.hint); }
    if (b.on === 'foot') { if (p.foot) this.next(); }
    else if (b.on === 'burn') this.burning(c, b, dt);
    else if (b.on === 'find') this.find(c, b, dt);
    else if (b.on === 'room') { const R = G.inside?.rooms, q = R && roomAt(R, p.x, p.z), d = hyp(b.to[0] - p.x, b.to[1] - p.z); if (p.foot && p.foot.h < 1 && d < 14 && (R ? !!q : d < 6)) this.next(); }
    else if (b.on === 'roam') { c.soft = true; if (!p.foot) c.k += hyp(p.vx, p.vz) * dt; this.cue(c, b); if (c.k >= b.far && !S.busy) { c.soft = false; this.next(); } }
    else if (b.on === 'stop') { if (!p.foot && !S.busy && !hot && hyp(p.vx, p.vz) < 1) { if ((this.wait += dt) > 0.8) this.next(); } }
    else if (b.tick) b.tick(this, c, dt, b);
    else if (b.on === 'bend') this.bend(c, b, dt);
    else if (b.on === 'hear') { if (!S.busy) this.next(); }
    else if (b.pt) { c.k += dt; this.cue(c, b); const q = c.pts[0]; if (!hot && !p.foot && !p.on && hyp(q.x - p.x, q.z - p.z) < 15 && hyp(p.vx, p.vz) < 16) this.next(); }
    else if (b.on === 'reach') { const q = this.spot; if (hyp(q.x - p.x, q.z - p.z) < 15 && Math.abs(p.y - q.y) < 2) this.next(); else if (G.sky && !G.sky.m) this.index(); }
    else if (b.on === 'fight') this.fight(c, b, dt);
    else if (b.on === 'wreck') this.repo(c, b, dt);
    else if (b.on === 'gone') { const q = this.spot; if (!p.foot && hyp(q.x - p.x, q.z - p.z) > b.r) this.next(); }
    else if (b.on === 'steal' || b.on === 'away') this.raid(c, b);
    else if (b.on === 'car') { if (!p.foot) { if (b.alert && c.loud) G.setHeat(Math.max(G.heatP, c.m.hot + 0.05)); this.next(); } }
    else if (b.on === 'in') { if (!p.foot && this.inside) this.next(); }
    else if (b.on === 'out') { if (!p.foot && !p.on) this.next(); }
    else if (b.on === 'hold') this.hold(c, b, dt);
    else if (b.on === 'lure') this.lure(c, b, dt);
    else if (b.on === 'lose') { if ((b.chase || c.from === c.n) && hot && !c.met) { if (G.met > 20 && G.lost < 1) c.met = true; else { G.met = Math.min(G.met, 10); if (c.bt > 4 && (this.tail = (this.tail || 0) - dt) <= 0) { this.tail = 2; this.follow(); } } } if (!hot) this.next(); }
    else if (b.on === 'top') { const R = G.lifts?.ride; if (b.raid && !this.den && ((R?.l === this.lift && R.b > R.a && R.t / R.T > 0.5) || (this.up && !R))) this.guard(c.m); if (this.up && !R) this.next(); else if (b.raid && G.sky && !G.sky.m && p.foot) this.index(); }
    else if (b.on === 'talk') { // 人物載不到：改用耳機講完，不會卡住
      if (!this.guest?.p && (b.home == null || (p.foot && hyp(c.pts[b.home].x - p.x, c.pts[b.home].z - p.z) < 40)) && (!b.high || this.up || this.wait > LATE) && !hot && (this.wait += dt) > LATE && !this.said) { this.said = 1; S.cut(); S.say(b.say); } else if (this.said && !S.busy) { this.said = 0; this.next(); }
    } else if (b.on === 'thief') {
      this.shady(c, dt); const q = this.car(), a = this.thief, d = a ? hyp(a.at.x - p.x, a.at.z - p.z) : q ? hyp(q.x - p.x, q.z - p.z) : 0, moved = a && q && !!q.drv && hyp(q.x - this.home.x, q.z - this.home.z) > 5, /* 真的叫走才算；被別的車撞開不算 */ low = this.feet() < 6; /* 把車叫走也算；直接上車也算 */
      if (!p.foot || moved || (d < SHY && low)) { c.quick = !moved && c.bt < QUICK; if (moved) c.note = '車子自己開走了'; this.bolt(); S.cut(); S.say(moved ? b.moved : c.quick ? b.fast : b.slow); this.next(); }
    }
    if (this.thief?.p && this.ran && this.meet.near(this.thief) > FAR) { this.meet.people.fire('beat2'); this.thief = null; }
  }
  /** 樓頂的碰撞索引分幾幀慢慢做，不要到現場才卡一下 */
  index() { const S = this.g.sky; S.job ||= S.index(); const t = performance.now(); while (performance.now() - t < 2 && !S.m) S.job.next(); }

  // ---------- 三個指定的彎 ----------
  bend(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story, q = c.pts[b.pt], d = hyp(q.x - p.x, q.z - p.z), cur = G.dr.cur, need = c.m.need; c.soft = true;
    if (d < BEND && p.y < 4) { if (c.yaw0 == null) { c.yaw0 = p.yaw; c.turned = 0; c.k = 0; c.was = cur; } c.turned = Math.max(c.turned, Math.abs(wrap(p.yaw - c.yaw0))); c.k += Math.max(0, cur - c.was); c.was = cur; if (d < 22) c.in = true; }
    else if (c.yaw0 != null && d > BEND + 12) { const hit = c.in; c.yaw0 = null; c.in = false; c.k = 0; if (hit) { c.miss++; if (!c.easy && !S.busy) S.say(b.miss); if (c.miss === 3) c.easy = true; } }
    const ok = c.yaw0 != null && c.in && c.turned > 0.7; { if (cur <= 8) c.slide = false; const n = Math.min(need, Math.round(c.k)); /* 甩的時候告訴玩家算不算分、還差什麼 */ c.obj = c.easy ? `${b.goal}（轉過去就算）` : c.yaw0 == null && cur > 8 && !c.slide ? '還沒到黃圈，這裡甩不算分' : c.yaw0 != null && c.k >= need ? (c.in ? '分數夠了，把彎轉過去' : '分數夠了，開進黃圈轉過去') : `${b.goal}　${n}/${need}`; } if (!ok || (c.k < need && !c.easy)) return;
    if (c.easy && c.k < need) { c.helped = true; S.cut(); S.say(b.help); } c.yaw0 = null; c.in = false; c.easy = false; c.soft = false; c.all = (c.all || 0) + c.miss; c.miss = 0; c.slide = true; /* 上一個彎的尾巴還在滑，先不要說不算分 */ G.gigs.audio?.sfx('accept'); if (b.pt === c.pts.length - 1 && !c.all) { c.quick = true; c.note = '三個彎都一次就過'; } this.next();
  }

  // ---------- 照她說的樣子找路 ----------
  find(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story, d = hyp(b.to[0] - p.x, b.to[1] - p.z); if (d < b.r && p.y < 4) { this.next(); return; }
    const over = p.y > 4; c.obj = `${val(b.goal, G)}　訊號 ${Math.max(3, Math.round(100 * (1 - Math.max(0, d - b.r) / RANGE)))}%${over && d < 260 ? '（在下面，先下高架）' : ''}`; if (over && d < 200 && !c.under && !S.busy) { c.under = true; S.say(['ye:訊號在我們下面。先開到高架的出口，下去再找。']); } if (d < c.best - 8) { c.best = d; c.stray = 0; } else c.stray += dt;
    if (S.busy || c.guide) return; if (c.stray > GUIDE || c.bt > 150) { c.guide = c.helped = true; G.rt = 0; S.say(['ye:沒關係，我把導航打開。剩下的，用看的就好。']); return; }
    if (c.told < 2 && c.stray > STRAY * (c.told * 1.4 + 1)) { c.told++; const a = wrap(Math.atan2(b.to[0] - p.x, b.to[1] - p.z) - p.yaw), w = Math.abs(a) < 0.6 ? '就在前面' : Math.abs(a) > 2.4 ? '在我們後面' : a > 0 ? '在你的左手邊' : '在你的右手邊'; S.say([c.told > 1 ? `ye:我確定${w}。慢慢開，我會看著訊號。` : `ye:訊號${d > c.best + 25 ? '變弱了' : '沒有變強'}。應該${w}。`]); }
  }

  // ---------- 坐在車上駭入 ----------
  /** 現在可以按的動作（gigs.js、foot.js 用）；任何車速都能按，按了會自動停車 */
  get burn() { const b = this.step, G = this.g; return b?.on === 'burn' && !this.hot0 && !G.pl.foot && !G.pl.hold && !(G.dead > 0) && G.heatP < 1 ? { t: b.act, k: 'burn' } : null; }
  ignite() { this.hot0 = 1; this.g.gigs.audio?.sfx('hack'); return true; }
  unburn() { const on = this.hot0 === 2; this.hot0 = 0; if (on) { this.g.pl.hold = false; this.g.gigs.ui?.breachClose?.(); } }
  burning(c, b, dt) {
    const G = this.g, p = G.pl, ui = G.gigs.ui, S = G.story; if (G.heatP >= 1 || p.foot) { if (this.hot0) this.unburn(); return; } if (this.hot0 !== 1) return;
    const v = hyp(p.vx, p.vz), k = Math.max(0, v - 17 * dt) / (v || 1); p.vx *= k; p.vz *= k; if (v > 1 || (ui?.breach && ui.mode !== 'drive')) return; this.hot0 = 2; p.hold = true;
    const done = (ok) => { if (this.cur !== c || this.step !== b || this.hot0 !== 2) return; /* 被收掉的不算失手 */ this.hot0 = 0; p.hold = false; if (!ok && ++c.miss < 2) { S.say(b.miss); return; } S.cut(); S.say(ok ? b.ok : b.help); G.why = '追蹤器被你燒掉了'; G.setHeat(Math.max(G.heatP, c.m.hot + 0.05)); this.next(); };
    if (ui?.breach) ui.breach({ title: b.box, risk: '沒關係，可以再試', level: 1, kind: 'ring', ease: G.rep.hack, done }); else done(true);
  }

  // ---------- 一戶一戶拜訪 ----------
  /** 路口轉角當成門口；bell 沒有人，只有一個信箱面板 */
  porch(c, b) {
    const M = this.meet, q = c.pts[b.home], p = this.g.pl; if (hyp(q.x - p.x, q.z - p.z) > 120) return; const at = M?.people ? M.corner(q, true) : null; this.door = at || { x: q.x + 9, z: q.z + 7, yaw: 0 }; if (b.on === 'bell') this.box = this.door;
  }
  get bell() { const b = this.step, p = this.g.pl, q = this.door; return b?.on === 'bell' && q && p.foot && !this.g.gigs.foot?.film && this.g.heatP < 1 && p.foot.h < 1.5 && hyp(q.x - p.x, q.z - p.z) < 2.6 ? { t: b.act, k: 'bell' } : null; }
  get key() { return this.burn || this.bell; }
  /** 信箱面板（給實例表） */
  items(cx, cz) { const q = this.box, d = q && hyp(q.x - cx, q.z - cz); return q && d < 160 ? [{ k: 'bx0', t: RIG, x: q.x, y: groundY(q.x, q.z), z: q.z, yaw: q.yaw, pitch: 0, roll: 0, col: [0.05, 0.6, 0.7], brake: 0, d, dmg: BOX, fresh: false }] : []; }

  // ---------- 回收車 ----------
  repo(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story; c.soft = true; if (!this.crew) { this.crew = G.repo(b.n); G.gigs.audio?.sfx('heat'); } const live = this.crew.filter((q) => !q.wreck && G.cops.includes(q)), end = (say, note) => { c.soft = false; c.note = note; S.cut(); S.say(say); this.calm(); this.next(); };
    for (const q of live) q.chasing = true; c.obj = `${b.goal}　剩 ${live.length}`; if (!live.length) return end(b.ok, '兩台回收車都沒能開回去'); if (live.length < b.n && !c.half) { c.half = true; S.say(b.half); }
    const far = Math.min(...live.map((q) => hyp(q.x - p.x, q.z - p.z))); if (c.bt < SHAKE) { if (far > 110 && (this.tail = (this.tail || 0) - dt) <= 0) { this.tail = 3; this.follow(); } } else if (far > 200) return end(b.fled, '把回收車甩掉了'); if (c.bt > GIVEUP) end(b.late, '夜鶯鎖住了回收車的煞車');
  }

  // ---------- 屋頂上的打手 ----------
  /** 從你背後、看不到的那一側走上來 */
  hire(c) {
    const G = this.g, p = G.pl, q = this.spot, S = G.sky, w = q.w; S?.ready(); const inside = (x, z) => { const r = probe({ id: w, i: p.on?.id === w ? p.on.i : at(w, q.s, 0).i }, x, z); return !!r && Math.abs(r.lat) < 9.5 && r.s > q.s - 13 && r.s < q.s + 14 && !S?.hit(x, z, 0.3, q.y + 0.5, q.y + 1.7); };
    const d = { tale: true, street: true, y: q.y, l: { x: q.x, z: q.z }, gang: ['討債的'], inside }, L = [], sx = Math.sin(p.yaw), sz = Math.cos(p.yaw); for (let s = -12; s <= 13; s += 2.5) for (let k = -8; k <= 8; k += 2) { const r = at(w, q.s + s, k), dx = r.x - p.x, dz = r.z - p.z, l = hyp(dx, dz); if (l > 6.5 && inside(r.x, r.z)) L.push([(dx * sx + dz * sz) / l * 6 + Math.abs(l - 11), r.x, r.z]); }
    L.sort((a, b) => a[0] - b[0]); this.gang = []; for (const [, x, z] of L) { if (this.gang.length > c.m.hot) break; if (this.gang.some((f) => hyp(f.x - x, f.z - z) < 1.8)) continue; const f = G.street?.hire(x, z, d); if (!f) break; this.gang.push(f); }
    if (this.gang.length) { if (this.step.come) { G.story.cut(); G.story.say(this.step.come); { const L = this.gang; p.yaw = Math.atan2(L.reduce((a, f) => a + f.x, 0) / L.length - p.x, L.reduce((a, f) => a + f.z, 0) / L.length - p.z); } /* 演完就面對他們 */ } G.gigs.audio?.sfx('heat'); if (!G.gigs.arms?.w?.melee) G.gigs.arms?.pick(4); /* 他們空手，你也先換成拳頭；要換槍隨你 */ }
  }
  fight(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story, q = this.spot, off = hyp(p.x - q.x, p.z - q.z) > FLED || p.y < q.y - 6; if (off) { S.cut(); S.say(b.fled); c.fled = true; this.calm(); return this.next(); }
    if (!this.gang?.length) { if (p.foot && c.bt > (b.delay || 0)) { this.hire(c); if (!this.gang.length && (this.wait += dt) > LATE) this.next(); } return; } /* 沒有路人可以演：不打了，直接往下 */
    const live = this.gang.filter((f) => !f.wreck && !f.dead); c.obj = p.foot ? `打倒他們　剩 ${live.length}` : `下車，打倒他們　剩 ${live.length}`; if (!live.length) { c.note = '把討債的全部打倒'; this.next(); }
  }

  // ---------- 潛入頂樓 ----------
  guard(m) { const G = this.g, D = G.dens; if (!D || !this.lift.key || !G.sky) return; if (D.cur) D.sleep(D.cur); this.den = D.tale(this.lift, m.den); D.wake(this.den); if (this.den.state !== 'on') this.den = null; }
  raid(c, b) {
    const G = this.g, p = G.pl, l = this.lift, d = this.den, y = this.feet(), R = G.lifts?.ride, rise = R?.l === l && R.b > R.a, low = y < l.y1 - DROP || hyp(p.x - l.x, p.z - l.z) > 45; if (G.dens?.fail) G.dens.fail = false; if (d?.alarm) c.loud = true;
    if (b.on === 'steal') {
      if (d?.state === 'run') return this.next(); if (!p.foot || (!rise && y < l.y1 - 40)) { if (d) this.calm(); } else if (!d && (rise ? R.t / R.T > 0.5 : this.up)) this.guard(c.m);
      if (!this.den && this.up && (this.wait += 1 / 60) > LATE) return this.next(); /* 沒有守衛與箱子可用：不卡住 */ if (d && this.up && G.gigs.foes.some((f) => f.den === d && !f.wreck && f.mode === 'hunt')) { c.obj = '被發現了，先躲好或打倒他們'; c.goal = null; } return;
    }
    if (!low) return; if (!c.loud) { c.quick = true; c.note = '全程沒被發現'; } else c.note = '硬闖成功'; if (d) for (const f of G.gigs.foes) if (f.den === d && !f.wreck) f.mode = 'gone'; if (G.dens?.cur === d) G.dens.cur = null; this.den = null; this.next();
  }
  /** 倒數途中到了第幾秒要說的話 */
  cue(c, b) { for (const t in b.at || {}) if (c.k >= +t && !c.seen.has(t)) { c.seen.add(t); this.g.story.say(b.at[t]); } }
  /** 隧道裡的四十秒：夜鶯收著油門，你只管方向盤。踩煞車不算失敗，是另一種結果 */
  hold(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story, v = hyp(p.vx, p.vz); c.left = b.secs - c.k; if (p.foot || !this.inside) { this.press = 0; return; }
    if (v > PACE) { const k = Math.max(PACE, v - 20 * dt) / v; p.vx *= k; p.vz *= k; } if (v > 8) c.k += dt; c.left = Math.max(0, b.secs - c.k); this.cue(c, b);
    if ((this.beep = (this.beep || 0) - dt) <= 0) { this.beep = c.left < 10 ? 0.5 : 1; G.gigs.audio?.sfx('ping'); } /* 故障警告，最後十秒變快 */
    this.press = p.brake > 0.5 && c.bt > 3 ? this.press + dt : 0; const q = probe(p.on, p.x, p.z), end = q && Math.abs(q.s - this.spot.s) < 12, cut = this.press > 0.45; if (c.left > 0 && !cut && !end) return;
    c.note = cut ? '你踩了煞車' : '四十秒，一次都沒踩煞車'; S.s.f.held = cut ? 0 : 1; S.cut(); S.say(cut ? b.cut : b.held); this.next();
  }
  /** 當誘餌：警察看得到你才計時，越久來越多；跟丟了他們會折回來，不會就此脫身 */
  lure(c, b, dt) {
    const G = this.g, p = G.pl, S = G.story, max = c.m.heat, seen = G.met > 20 && G.lost < 1; c.soft = true; if (G.heatP < 1) G.setHeat(Math.min(max, 2) + 0.05); c.left = Math.max(0, b.secs - c.k); c.eyed = seen;
    if (seen) c.met = true; else if (!c.met && c.bt > 2.5 && (this.tail = (this.tail || 0) - dt) <= 0) { this.tail = 2; this.follow(); } if (G.met >= 20 && !c.met) { G.met = 0; }
    if (seen) { c.k += dt; this.gone = 0; const h = Math.min(max, 2 + Math.floor(c.k / 30)); if (Math.floor(G.heatP) < h) G.setHeat(h + 0.05); }
    else if (G.met >= 20) { this.gone += dt; if (this.gone > 3) c.slip = true; if (this.gone > 5 && !c.nagged) { c.nagged = true; S.say(b.gone); } G.lost = Math.min(G.lost, 6); if (this.gone > 4.5) { this.gone = 3.1; if (hyp(p.vx, p.vz) > 5) this.follow(); /* 還在街上開：很快又被看到；停著躲起來就要自己出去 */ G.known = { x: p.x, z: p.z }; G.knownK++; for (const q of G.cops) if (q.chasing) { q.goal = q.path = null; q.rt = 0; } } }
    this.cue(c, b); if (c.k < b.secs) return; c.soft = false; G.setHeat(Math.max(G.heatP, max + 0.05)); if (!c.slip) { c.quick = true; c.note = '他們的眼睛一秒都沒離開你'; } this.next();
  }
  /** 一路猛開時警察追不到你：從後方看不到的地方派一台跟上來，開場就碰得到面 */
  follow() {
    const G = this.g, p = G.pl, s = Math.sin(p.yaw), q = Math.cos(p.yaw), c = G.cops.filter((c) => c.chasing && !c.wreck && !c.block).sort((a, b) => hyp(b.x - p.x, b.z - p.z) - hyp(a.x - p.x, a.z - p.z))[0]; if (!c) return; if (p.on && !BY[p.on.id].flat) { /* 高架、隧道：放在同一條路後方 50～75 公尺，一定碰得到面 */ const r = probe(p.on, p.x, p.z), d = s * r.tx + q * r.tz < 0 ? -1 : 1, z = r.s - d * (50 + Math.random() * 25); if (c.on?.id === r.id && hyp(c.x - p.x, c.z - p.z) < 90) return; if (z < 6 || z > r.w.L - 6) { G.send(c); return; } const g = at(r.id, z, -3 * d); c.place(); c.land?.(); Object.assign(c, { x: g.x, z: g.z, y: g.y, on: { id: r.id, i: g.i }, yaw: Math.atan2(g.tx * d, g.tz * d), fresh: true, chasing: true, siren: true, leave: 0, turn: null, path: null, rt: 0, v: Math.min(30, hyp(p.vx, p.vz) + 4) }); return; }
    if (G.cops.some((o) => o.chasing && o.see && hyp(o.x - p.x, o.z - p.z) < 70)) return;
    for (let i = 0; i < 60; i++) { c.place(p.x, p.z, 45, 85); c.land?.(); if (hyp(c.x - p.x, c.z - p.z) < 95 && (c.x - p.x) * s + (c.z - p.z) * q < -20 && G.sight(c, 90)) break; }
    c.chasing = c.siren = true; c.leave = 0; c.turn = c.path = null; c.rt = 0; c.v = Math.min(30, hyp(p.vx, p.vz) + 4); c.yaw = Math.atan2(p.x - c.x, p.z - c.z);
  }
  marks(k) { this.cur.z?.con?.marks(k); if (this.cur.z?.con) return; const c = this.cur, b = this.step, t = c.goal; for (const q of this.crew || []) if (!q.wreck) k.push({ x: q.x, z: q.z, y: q.y ?? groundY(q.x, q.z), r: 2.4, col: [1, 0.16, 0.2], kind: 'goal' }); if (!t || !b || b.on === 'out') return; if (b.on === 'bend') k.push({ x: t.x, z: t.z, y: groundY(t.x, t.z), r: 22, col: [1.6, 1.2, 0.05], kind: 'dot' }); /* 要開進來的範圍 */ const p = this.g.pl, bad = b.on === 'thief'; k.push({ x: t.x, z: t.z, y: t.y ?? groundY(t.x, t.z), r: p.foot ? (b.on === 'talk' && !(b.high && !this.up) ? 1.1 : bad ? 0.8 : b.on === 'steal' && this.up ? 1.2 : 2.2) : 7, col: bad ? [1, 0.16, 0.2] : [1, 0.85, 0.05], kind: 'goal' }); }
}
