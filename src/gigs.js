// 步行委託：開車到現場 → 下車完成目標 → 回車上離開。四種：hack 入侵終端、clear 清除無人機、find 掃描取貨、plant 裝設（可引爆）。
// 這裡管流程、無人機與機具的狀態；模型在 rig.js，掃描光在 scan.js，入侵小遊戲在 ui.breach（沒有時改用計時）。
import { LOOT } from './guns.js';
import { groundY, rails } from './vehicles.js';
import { at, POSTS, BY } from './ways.js';
import { RIG, PIECE, only } from './rig.js';
import { GIGS } from './gigdata.js';
import { Thugs } from './thugs.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a);
const SEE = 9.5, HALF = 0.5, REACH = 2.7, CLEAR = 35, FAR = 260, AGAIN = 40; // 掃描半徑、半角、互動距離、引爆安全距離、離現場上限、重試提示秒數
const C = { calm: [0.05, 0.75, 0.9], warn: [1, 0.62, 0.03], hot: [1, 0.06, 0.12], done: [1, 0.85, 0.05], off: [0.05, 0.06, 0.07] };
const SHOW = Object.fromEntries(Object.entries(PIECE).map(([k, v]) => [k, only(v)]));
const LOOK = { hack: 'TERM', find: 'CRATE' }, STEALTH = (m) => (m.drones?.length || m.late) && m.kind !== 'clear';
let uid = 0;

export class Gigs {
  constructor(game) { this.g = game; this.thugs = new Thugs(this); this.foes = []; this.pts = []; this.fx = []; this.cones = []; this.retry = null; this.job = null; this.brk = null; this.time = 0; game.missions.push(...GIGS.map((d) => { const m = game.place({ ...d, type: 'walk' }); m.pts = []; return m; })); }
  /** main.js 在各系統建好之後呼叫 */
  link(o) { Object.assign(this, o); /* ui foot arms crash audio E */ }
  get cur() { const c = this.g.cur; return c?.walk ? c : null; }
  get hot() { return !!this.g.pl.foot && this.foes.some((d) => !d.wreck && d.mode === 'hunt'); }
  /** 腳的高度：屋頂上 pl.y 仍是地面 */
  feet() { const p = this.g.pl; return p.y + (p.foot?.h || 0); }
  toast(text) { this.g.emit('toast', { text }); }
  say(i, text) { this.g.emit('checkpoint', { i, n: this.pts.length, text }); }

  // ---------- 位置 ----------
  /** 任務資料的 [x, z] 或 [沿線, 橫向] → 世界座標；face 是面向場地中央的方向 */
  spot(m, q) { if (!m.go) { const c = m.site || q; return { x: q[0], z: q[1], y: groundY(q[0], q[1]), on: null, face: Math.atan2(c[0] - q[0], c[1] - q[1]) }; } const r = at(m.go.w, q[0], q[1]), e = Math.sign(q[1]) || 1; return { x: r.x, z: r.z, y: r.y, on: { id: m.go.w, i: r.i }, face: Math.atan2(-e * r.tz, e * r.tx) }; }
  free(p, r) { const G = this.g; if (p.on ? rails(p.on, p.x, p.z, r) : G.solids.inside(p.x, p.z, r)) return false; return ![...G.tr.parked, ...(G.tr.loose || [])].some((c) => Math.abs((c.y || 0) - p.y) < 2 && hyp(c.x - p.x, c.z - p.z) < r + 2.3) && !this.pts.some((o) => hyp(o.x - p.x, o.z - p.z) < 2.4); }
  /** 被車子或攤位擋住就往旁邊挪 */
  fit(p, r = 0.9) { if (this.free(p, r)) return p; for (let d = 0.8; d < 9; d += 0.8) for (let k = 0; k < 10; k++) { const a = k * 0.628 + d, q = { ...p, x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (!this.free(q, r)) continue; q.y = p.on ? p.y : groundY(q.x, q.z); return q; } return p; }
  /** 兩點之間有沒有遮蔽：地面看建築與攤位，立體道路看柱子；貨箱太矮不算 */
  los(a, b) { if (a.roof || b.roof) { const S = this.g.sky, y0 = (a.y ?? 0) + 0.8, y1 = this.feet() + 1.3 * (this.foot?.tall ?? 1), d = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8); for (let i = 1; i < n; i++) { const t = i / n, y = y0 + (y1 - y0) * t; if (S?.hit(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.08, y - 0.05, y + 0.05)) return false; } return true; } const dx = b.x - a.x, dz = b.z - a.z, l = hyp(dx, dz) || 1e-6; if (a.on || b.on) { for (const p of POSTS) { if (p.id !== (a.on || b.on).id) continue; const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (l * l), 0, 1); if (hyp(a.x + dx * t - p.x, a.z + dz * t - p.z) < p.r) return false; } return true; } for (let i = 1, n = Math.ceil(l / 0.6); i < n; i++) if (this.g.solids.inside(a.x + dx * i / n, a.z + dz * i / n, 0)) return false; return true; }

  // ---------- 開始、失敗、重試 ----------
  start(c, keep) {
    const m = c.m; this.wipe(); this.retry = this.saved = null; Object.assign(c, { walk: true, goal: null, obj: '', stage: 'out', alarms: 0, wave: keep?.wave || 0, line: 1 + (keep?.done.length || 0) }); this.home = this.spot(m, m.site); c.stage = m.go && this.away() > 30 ? 'drive' : 'out';
    for (const [i, q] of (m.points || []).entries()) { const p = this.fit(this.spot(m, q)), done = !!keep?.done.includes(i); this.pts.push({ ...p, i, id: ++uid, yaw: m.kind === 'find' ? i * 1.7 : p.face, piece: LOOK[m.kind] || (m.boom ? 'TOWER' : 'BEACON'), done, seen: done, real: m.kind !== 'find' || m.real.includes(i), lock: 0 }); }
    if (STEALTH(m)) for (const r of m.drones || []) this.spawn(r.map((q) => this.spot(m, q))); if (m.late && this.pts.filter((q) => q.real && q.done).length >= m.late[0]) this.patrol(c);
  }
  /** 做到一半才飛來的巡邏機：從離玩家遠的那一頭開始，先飛一段才看得到人 */
  patrol(c) { const p = this.g.pl; if (c.came) return; c.came = true; for (const r of c.m.late[1]) { const R = r.map((q) => this.spot(c.m, q)).sort((a, b) => hyp(b.x - p.x, b.z - p.z) - hyp(a.x - p.x, a.z - p.z)), d = this.spawn(R, { alt: 5.5 }); d.y = d.gy + 5.5; } this.calm = Math.max(this.calm || 0, this.time + 3.5); this.audio?.sfx('heat'); }
  /** 目前離現場多遠；不同層算很遠 */
  away() { const p = this.g.pl, h = this.home; return hyp(p.x - h.x, p.z - h.z) + (Math.abs(p.y - h.y) > 3.5 ? 100 : 0); }
  spawn(route, o = {}) { const p = route[0], id = ++uid, d = { id: 'g' + id, foe: true, kind: RIG, piece: 'DRONE', hp: 1, armor: 2.3, mode: 'patrol', route, ri: route.length > 1 ? 1 : 0, /* 只有一個點就守在那裡 */ wait: 0, look: 0, x: p.x, z: p.z, y: p.y + 1.9, gy: p.y, alt: 1.9, on: p.on, yaw: p.face || 0, base: p.face || 0, pitch: 0, roll: 0, vx: 0, vz: 0, ph: Math.random() * 6, side: id % 2 ? 1 : -1, gun: rnd(1.6, 2.8), burst: 0, sh: 0, eye: 0, lost: 0, flash: 0, stuck: 0, fresh: true, ...o }; this.foes.push(d); return d; }
  wipe() { this.g.dens?.cur && this.g.dens.sleep(this.g.dens.cur); this.g.street?.stop(); this.foes = []; this.pts = []; this.fx = []; this.cones = []; this.job = null; this.count = 0; this.ping = 0; this.shut(); }
  shut() { if (!this.brk) return; this.brk = null; this.ui?.breachClose?.(); }
  /** game.fail 呼叫：機具飛走，留下重試提示；已完成的點保留 */
  failed(c) { this.shut(); this.job = null; this.saved = null; this.retry = { id: c.m.id, t: AGAIN, keep: { wave: c.wave, done: c.armed ? [] : this.pts.filter((p) => p.done).map((p) => p.i) } }; if (c.m.story) this.saved = this.retry; /* 提示過了再回來，主線的進度也還在 */ for (const d of this.foes) d.mode = 'gone'; if (this.g.heatP >= 1) this.g.standDown(false); }
  /** 失敗後原地重來；離現場太遠就照一般流程重新接 */
  again() { const R = this.retry, G = this.g; if (!R || G.cur || G.heatP >= 1 || G.dead > 0) return false; const m = G.missions.find((q) => q.id === R.id); this.home = this.spot(m, m.site); if (this.away() > 130) { this.retry = null; return G.pl.foot ? (this.toast('先上車才能接任務'), false) : G.accept(m.id); } G.story.cut(); G.way = null; G.book = null; const c = G.cur = { m, i: 0, t: 0, score: 0, count: 0, dmg: 0, pts: [], limit: null, late: false, open: null, aim: null, way: null }; this.start(c, R.keep); this.toast(R.keep.done.length || R.keep.wave ? '從上次的進度繼續' : '重新開始'); G.publish(); return true; }
  get card() { const R = this.retry, m = R && !this.g.cur && this.g.heatP < 1 && !(this.g.dead > 0) && this.g.missions.find((q) => q.id === R.id); return m ? { id: m.id, again: true, name: m.name, type: 'walk', typeName: '重試任務', desc: m.desc, reward: m.reward } : null; }

  // ---------- 互動 ----------
  /** 目前可以按的動作：{ t 文字, p 對象 }。鍵盤 E／F、手把 X、觸控右側按鈕共用 */
  get prompt() { const a = this.prompt0; return a || this.job || this.brk || this.foot?.film || this.foot?.near ? a : this.g.chat?.prompt || null; }
  get prompt0() {
    const w = !this.foot?.film && (this.g.meet?.prompt || this.g.beats?.key); if (w) return w;
    if (!this.job && !this.brk && !this.foot?.film) { const s = this.g.shards?.prompt; if (s) return s; const w2 = this.g.street?.prompt; if (w2) return w2; const y = this.thugs.prey; if (y) return { t: '放倒', k: 'take', p: y }; const i = this.g.inside?.prompt || this.g.dens?.prompt || this.g.zips?.prompt || this.g.lifts?.prompt; if (i) return i; const q = this.arms && !this.arms.has(LOOT) && this.thugs.near; if (q) return { t: '撿起步槍', k: 'gun', p: q }; }
    const c = this.cur, p = this.g.pl; if (!c || !p.foot || c.stage !== 'work' || this.job || this.brk || this.foot?.film) return null; const m = c.m;
    if (c.armed) return this.count ? null : this.clearOf() ? { t: '引爆', k: 'boom' } : null;
    let best = null, bd = REACH; for (const q of this.pts) { if (q.done || q.seen) continue; const d = hyp(q.x - p.x, q.z - p.z); if (d < bd && Math.abs(q.y - p.y) < 2) { bd = d; best = q; } }
    if (best) return best.lock > 0 ? { t: `鎖定中 ${Math.ceil(best.lock)}`, k: 'wait' } : { t: { hack: '入侵', find: '打開', plant: '裝設' }[m.kind], k: 'use', p: best };
    return m.kind === 'find' && !this.foot?.near ? { t: '掃描', k: 'scan' } : null;
  }
  press() {
    if (this.g.meet?.talk || this.g.meet?.prompt) return this.g.meet.press(); const a = this.prompt; if (!a) return !!this.job; if (a.k === 'burn') return this.g.beats.ignite(); if (a.k === 'bell') { this.audio?.sfx('ping'); this.g.beats.next(); return true; } if (a.k === 'say') return this.g.chat.press(a.p); if (a.k === 'calm') return this.g.street.press(a.p); if (a.k === 'gun') return this.arms.loot(a.p); if (a.k === 'take') return this.thugs.take(a.p); if (a.k === 'zip') return this.g.zips.press(a); if (a.k === 'den') return this.g.dens.press(a.p); if (a.k === 'lift') return this.g.lifts.press(a); if (a.k === 'shop') return this.g.inside.press(a.p); if (a.k === 'shard') return this.g.shards.press(a.p); if (a.k === 'wait') { this.audio?.sfx('dry'); return true; } if (a.k === 'scan') { this.pulse(); return true; } if (a.k === 'boom') { this.boom(); return true; }
    const c = this.cur, m = c.m; if (m.kind === 'hack') { if (this.foes.some((d) => !d.wreck && d.mode === 'hunt')) { this.toast('先甩開無人機'); this.audio?.sfx('dry'); return true; }
      if (this.ui?.breach) { const p = a.p; this.brk = p; this.ui.breach({ title: '保全終端', risk: '終端鎖 5 秒，無人機會過來看', level: m.level || 1, ease: this.g.rep.hack, done: (ok) => { if (this.brk !== p) return; this.brk = null; if (ok) this.finish(p); else this.trip(p); } }); return true; } }
    this.job = { p: a.p, t: 0, T: { hack: 3.2, find: 0.7, plant: 1.8 }[m.kind], name: { hack: '入侵終端', find: '打開貨箱', plant: '裝設裝置' }[m.kind] }; this.audio?.sfx('hack'); return true;
  }
  /** 入侵失敗：終端短暫鎖住，最近的無人機過來看 */
  trip(p) { p.lock = 5; this.audio?.sfx('jam'); this.toast('入侵失敗，終端鎖定 5 秒'); const d = this.foes.filter((q) => !q.wreck && q.mode === 'patrol').sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (d) { d.check = { x: p.x + (d.x - p.x) * 0.25, z: p.z + (d.z - p.z) * 0.25 }; d.wait = 0; d.stuck = 0; } }
  finish(p) {
    const c = this.cur; if (!c || p.done || p.seen) return; const m = c.m; p.seen = true; if (!p.real) { this.audio?.sfx('dry'); this.toast('空的'); return; } p.done = true; const need = this.pts.filter((q) => q.real), n = need.filter((q) => q.done).length; this.audio?.sfx('accept');
    this.say(c.line++, `${{ hack: '終端已入侵', find: '找到' + (m.item || '目標'), plant: '裝設完成' }[m.kind]} ${n}/${need.length}`); if (n < need.length) { if (m.late && n === m.late[0]) this.patrol(c); return; }
    if (m.boom) { c.armed = true; return; } this.over(c);
  }
  /** 點都做完了：有 guard 的先守住再走 */
  over(c) { if (c.m.guard && !c.held) { c.stage = 'guard'; c.left = c.m.guard.secs; c.wv = -1; return; } this.out(c); }
  /** 守住：打完兩批、或撐到時間到都算 */
  guard(c, on, far, dt) {
    const m = c.m, W = m.guard.waves, L = this.foes.filter((d) => !d.wreck && d.raid && d.mode !== 'gone'), done = () => { c.held = true; c.left = null; for (const d of this.foes) if (!d.wreck) d.mode = 'gone'; this.say('held', '訊號接上了，無人機退走了'); this.audio?.sfx('accept'); this.out(c); };
    c.goal = null; if (far > 75) { c.obj = '回到中繼器附近'; c.goal = this.home; return; } if (c.wv < 0 && this.g.story.busy && c.left === m.guard.secs && (c.lull = (c.lull || 0) + dt) < 7) { c.obj = '準備守住中繼器'; return; } /* 先讓她把話說完 */
    c.left = Math.max(0, c.left - dt); c.obj = `守住中繼器　剩 ${L.length} 架`; if (c.left <= 0 || (!L.length && c.wv >= W.length - 1)) return done();
    if (c.wv < W.length - 1 && (!L.length || c.left < m.guard.secs * (1 - (c.wv + 1) / W.length))) { c.wv++; for (const q of W[c.wv]) this.spawn([this.spot(m, q)], { mode: 'hunt', eye: 1, alt: 11, raid: true, gun: rnd(2.4, 4) }); this.audio?.sfx('heat'); if (c.wv) this.say('wave', '第二批來了'); else this.toast('無人機來了，守住中繼器'); }
  }
  /** 現場的事做完了，回車上 */
  out(c) { const m = c.m; c.stage = 'back'; if (m.rush) { c.limit = c.t + m.rush; this.toast(`${m.rush} 秒內回到車上`); } if (m.heat) this.g.setHeat(m.heat + 0.05); }
  pulse() { if (this.ping > 2.6) return; const p = this.g.pl; this.ping = 4; this.fx.push({ x: p.x, y: p.y, z: p.z, r: 32, a: 3.1416, pulse: true, col: C.calm, k: 0 }); this.audio?.sfx('ping'); }
  /** 離所有已裝設的點夠遠 */
  clearOf() { const p = this.g.pl; return this.pts.every((q) => hyp(q.x - p.x, q.z - p.z) > CLEAR); }
  boom() { this.count = 0.9; this.boomed = 0; this.audio?.sfx('accept'); }

  // ---------- 無人機 ----------
  /** 武器命中：k 是原始傷害 */
  hit(d, k) { if (d.wreck) return; if (d.street) { this.g.street.struck(d); d.hp -= k * d.armor; d.flash = 0.09; if (d.hp <= 0) this.kill(d); return; } d.hp -= k * d.armor; d.flash = 0.09; d.vx += rnd(-1.5, 1.5); d.vz += rnd(-1.5, 1.5); if (d.hp <= 0) this.kill(d); if (d.mode !== 'hunt' && !(d.wreck && d.den && !this.foes.some((o) => !o.wreck && o.den === d.den && hyp(o.x - d.x, o.z - d.z) < 45))) this.alarm(d); }
  kill(d) { if (d.man) return this.thugs.down(d); d.wreck = this.time || 1e-3; const E = this.E, y = d.y + 0.7; E.fx.blast(d.x, y, d.z, this.time, 0.34); this.audio?.sfx('explode'); if (this.crash) { const c = { ...d, own: false, v: 0, col: d.col || C.hot }, D = this.crash.dmg(c); this.crash.hurt.delete(c); D.burn = 1; for (const i of PIECE[d.piece]) this.crash.drop(c, D, i, rnd(2, 4)); this.crash.flash = { x: d.x, y: y + 0.6, z: d.z, t: 0.35 }; } }
  /** 警報：全部轉為追擊。clear 的無人機本來就是敵對的 */
  alarm(src) {
    const c = this.cur, L = this.foes.filter((d) => !d.wreck && d.mode !== 'gone'); if (!L.length) return; const was = L.some((d) => d.mode === 'hunt'); { const M = src.den || src, p = this.g.pl; M.known = { x: p.x, z: p.z }; M.seenT = this.time; if (!src.den) for (const d of L) d.known = M.known; } for (const d of L) if (d.den === src.den && (d === src || hyp(d.x - src.x, d.z - src.z) < 45)) { if (d.mode !== 'hunt' || d.plan === 'search') d.plan = null; d.mode = 'hunt'; d.lost = 0; d.eye = 1; d.check = null; d.gun = Math.max(d.gun, 1.1); }
    if (src.den) return this.g.dens?.alarmed(src.den); if (was || !c || c.m.kind === 'clear') return; c.alarms++; this.shut(); this.job = null; this.audio?.sfx('heat'); this.toast('被發現了，躲開視線或擊落它們'); if (c.alarms === 1) this.g.story.on('checkpoint', { i: 'alarm' });
  }
  /** 掃描範圍內、沒有遮蔽才算看見 */
  sees(d) { const p = this.g.pl; if (!p.foot || this.time < this.calm) return false; const dx = p.x - d.x, dz = p.z - d.z, l = hyp(dx, dz); return l < SEE * (this.foot?.low ? 0.65 : 1) && Math.abs(this.feet() - d.gy) < 2.5 && (l < 0.8 || Math.abs(wrap(Math.atan2(dx, dz) - d.yaw)) < HALF) && this.los(d, p); }
  fly(d, dt) {
    if (d.man) return this.thugs.step(d, dt);
    const G = this.g, p = G.pl, l = hyp(p.x - d.x, p.z - d.z), T = this.time; d.flash = Math.max(0, d.flash - dt); let gx = d.x, gz = d.z, v = 0, yaw = d.yaw, alt = d.want ?? 1.9;
    if (d.mode === 'gone') { d.alt += dt * 5; if (d.on && d.alt > 4.4 && G.pl.y < -3) d.dead = true; }
    else if (d.mode === 'patrol') {
      const see = (this.cur || d.den) && this.sees(d); d.eye = clamp(d.eye + (see ? dt * (this.foot?.low ? 0.55 : 1) / (0.8 + 1.1 * l / SEE) : -dt * 0.6), 0, 1); if (d.eye >= 1) this.alarm(d); if (see && d.eye > 0.15) yaw = Math.atan2(p.x - d.x, p.z - d.z);
      else { const q = d.check || d.route[d.ri]; if (d.wait > 0) { d.wait -= dt; yaw = d.base + Math.sin((2.4 - d.wait) * 2.1) * 0.85; if (d.wait <= 0) { d.ri = (d.ri + 1) % d.route.length; d.check = null; d.stuck = 0; } } else { const e = hyp(q.x - d.x, q.z - d.z); gx = q.x; gz = q.z; v = 2.1; yaw = d.base = Math.atan2(gx - d.x, gz - d.z); d.stuck += dt; if (e < 0.7 || d.stuck > 16) d.wait = 2.4; } }
    } else {
      let see = l < (d.lost > 1.5 ? 16 : 34) * (this.foot?.low ? 0.35 : 1) && (l < 3 || Math.abs(wrap(Math.atan2(p.x - d.x, p.z - d.z) - d.yaw)) < 1.3) && Math.abs(this.feet() - d.gy) < (d.roof ? 7 : 3) && this.los(d, p); if (d.lost > 0.6) { d.find = see ? (d.find || 0) + dt : 0; if (d.find < (this.foot?.low ? 0.9 : 0.35)) see = false; } const M = d.den || d, K = see ? (M.known = { x: p.x, z: p.z }) : M.known || p, clear = this.cur?.m.kind === 'clear' || !!d.raid || !!d.den?.raid; if (d.roof && !d.den.inside(p.x, p.z) && l > 60) d.lost += dt; d.lost = see ? 0 : d.lost + dt; if (d.den) { if (see) d.den.seenT = T; else d.lost = T - (d.den.seenT ?? T); } /* 據點裡大家一起跟丟、一起放棄 */ if (!clear && d.lost > (d.den ? 11 : 5.5)) { d.mode = 'patrol'; d.eye = 0; d.stuck = 0; if (!this.hot && !d.den) this.toast('無人機跟丟了'); return; }
      /* 跟丟時只飛到最後看到你的地方 */ const a = Math.atan2(d.x - K.x, d.z - K.z) + d.side * 0.35, r = d.still ? 0 : see ? 8.5 + 1.8 * Math.sin(T * 0.7 + d.ph) : 3; gx = K.x + Math.sin(a) * r; gz = K.z + Math.cos(a) * r; v = d.still ? 0 : l > 16 ? 6.5 : 3.6; alt = d.still ? 0 : 1.7 + 0.5 * Math.sin(T * 0.9 + d.ph * 2); yaw = see ? Math.atan2(p.x - d.x, p.z - d.z) : Math.atan2(K.x - d.x, K.z - d.z) + Math.sin(T * 1.3 + d.ph) * 1.2; this.fire(d, dt, l, see);
    }
    const e = hyp(gx - d.x, gz - d.z), k = 1 - Math.exp(-dt * 2.6), w = v * clamp(e / 1.6, 0, 1) / (e || 1), ax = (gx - d.x) * w - d.vx, az = (gz - d.z) * w - d.vz; d.vx += ax * k; d.vz += az * k; if (d.still) d.vx = d.vz = 0; d.x += d.vx * dt; d.z += d.vz * dt;
    for (const o of this.foes) { if (o === d || o.wreck || d.still) continue; const x = d.x - o.x, z = d.z - o.z, m = hyp(x, z); if (m < 2.4 && m > 1e-3) { d.x += x / m * (2.4 - m) * dt * 3; d.z += z / m * (2.4 - m) * dt * 3; } }
    if (d.roof && d.mode !== 'gone' && !d.den.inside(d.x, d.z)) { d.x -= d.vx * dt * 1.02; d.z -= d.vz * dt * 1.02; d.vx *= -0.3; d.vz *= -0.3; if (Math.random() < dt * 3) d.side *= -1; } /* 不飛出平台 */ if (d.mode !== 'gone') { const b = d.roof ? null : d.on ? rails(d.on, d.x, d.z, 0.75) : G.solids.push(d.x, d.z, 0.75); if (b) { d.x += b.nx * b.d; d.z += b.nz * b.d; if (Math.random() < dt * 0.8) d.side *= -1; } d.alt += (alt - d.alt) * (1 - Math.exp(-dt * 2)); }
    if (!d.on && !d.still && !d.roof) d.gy += (groundY(d.x, d.z) - d.gy) * Math.min(1, dt * 4); const s = Math.sin(d.yaw), c = Math.cos(d.yaw), q = d.still ? 0 : 1, m = 1 - Math.exp(-dt * 5); d.y = d.gy + d.alt + Math.sin(T * 1.8 + d.ph) * 0.07 * q; d.yaw = wrap(d.yaw + clamp(wrap(yaw - d.yaw) * 4, -2.6, 2.6) * dt); d.pitch += (clamp((ax * s + az * c) * 0.07 + (d.mode === 'patrol' ? 0.1 : 0), -0.35, 0.35) * q - d.pitch) * m; d.roll += (clamp((ax * c - az * s) * -0.08, -0.4, 0.4) * q - d.roll) * m;
  }
  /** 開火：先亮燈預告，再打三發；最多兩架同時射擊，跑動時比較打不中 */
  fire(d, dt, l, see) {
    const G = this.g, p = G.pl; if (!see || l > 26 || G.dead > 0) { d.gun = Math.max(d.gun, 0.7); d.burst = 0; return; } d.gun -= dt; if (d.gun > 0) return; if (!d.burst) { if (this.foes.filter((o) => o.burst && !o.wreck).length >= 2) { d.gun = 0.5; return; } d.burst = 3; d.sh = 0.12; } if ((d.sh -= dt) > 0) return; d.sh = 0.17; if (--d.burst <= 0) { d.burst = 0; d.gun = rnd(2, 3.4) * (d.still ? 0.8 : 1); }
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw), a = [d.x + s * 0.65, d.y + 0.5, d.z + c * 0.65], hit = Math.random() < (0.46 - l * 0.009) * (1 - Math.min(p.speed / 12, 0.55)), m = hit ? 0.25 : 1.3, e = [p.x + rnd(-m, m), p.y + (this.foot?.h || 0) + rnd(0.7, 1.5) * (this.foot?.tall ?? 1), p.z + rnd(-m, m)], A = this.arms; if (!A) return;
    A.tracer(7, a, e); this.E.fx.flash(...a, this.time, 0.26, 0.3, [1, 0.45, 0.2]); this.audio?.gun('smg', A.side(d, { far: clamp(l / 45, 0.1, 1), g: 0.5 })); if (!hit) { if (Math.random() < 0.4) this.audio?.sfx('whiz'); return; }
    A.struck(d); if (p.foot) { this.foot.safe = 0; this.foot.shot(0.065); } else { G.health = clamp(G.health - 0.006 * p.mul.armor, 0, 1); G.heal = 0; this.audio?.sfx('ping'); }
  }

  // ---------- 每幀 ----------
  update(dt, time) {
    this.time = time; const G = this.g, p = G.pl, c = this.cur; if (G.lifts?.ride) { this.calm = time + 14; this.out0 = [p.x, p.z]; } else if (this.out0 && hyp(p.x - this.out0[0], p.z - this.out0[1]) > 4.5) { this.out0 = null; this.calm = Math.min(this.calm, time + 4); } /* 剛出電梯：離開電梯口之前（最多 14 秒）守衛看不到你，先看清楚環境 */ if (this.retry && !G.cur && (this.retry.t -= dt) <= 0) this.retry = null; if (G.cur && !c) this.retry = null; this.ping = Math.max(0, this.ping - dt);
    for (const f of this.fx) f.k += dt / 1.5; this.fx = this.fx.filter((f) => f.k < 1); for (const d of this.foes) if (!d.wreck) try { this.fly(d, dt); } catch (e) { console.error('敵人', d.piece, d.mode, d.plan || '', d.den ? '據點' : '', e); if (d.man) this.thugs.free(d); d.dead = true; } /* 一個敵人出錯就移走它，不要拖垮整場 */ for (const d of this.foes) if (d.man && d.wreck && time - d.wreck > 20) { this.thugs.free(d); d.dead = true; } this.foes = this.foes.filter((d) => !d.dead && !(d.wreck && !d.man && time - d.wreck > 0.2) && !(d.mode === 'gone' && d.alt > 24)); for (const q of this.pts) q.lock = Math.max(0, q.lock - dt);
    if (c) { this.props(); this.stage(c, dt); } else if (this.pts.length && this.away() > 90) this.pts = [];
    if (!c && !this.retry) for (const d of this.foes) if (!d.den) d.mode = 'gone';
    this.cones = [...this.fx]; for (const d of this.foes) if (!d.wreck && !d.man && d.mode === 'patrol' && hyp(d.x - p.x, d.z - p.z) < 75) this.cones.push({ x: d.x, y: d.gy, z: d.z, yaw: d.yaw, r: SEE * (this.foot?.low ? 0.65 : 1), a: HALF, h: d.y - d.gy + 0.68, col: d.eye > 0.1 ? C.warn : C.calm, k: 0.55 + 0.6 * d.eye });
  }
  /** 機具擋人 */
  props() { const p = this.g.pl; if (!p.foot) return; for (const q of this.pts) { if (q.gone || q.piece === 'BEACON' && !q.done) continue; const dx = p.x - q.x, dz = p.z - q.z, d = hyp(dx, dz), r = q.piece === 'BEACON' ? 0.6 : 0.95; if (d < r && d > 1e-3 && Math.abs(q.y - p.y) < 2) { p.x = q.x + dx / d * r; p.z = q.z + dz / d * r; } } }
  stage(c, dt) {
    const m = c.m, G = this.g, p = G.pl, on = !!p.foot, far = this.away(), own = this.g.beats.car(), car = own ? { x: own.x, z: own.z, y: own.y ?? 0 } : null, left = this.pts.filter((q) => q.real && !q.done), J = this.job; c.goal = null;
    if (J) { if (!on || hyp(J.p.x - p.x, J.p.z - p.z) > REACH + 0.6) { this.job = null; this.toast('離得太遠，中斷了'); } else if ((J.t += dt) >= J.T) { this.job = null; this.finish(J.p); } }
    if (this.brk && (!on || hyp(this.brk.x - p.x, this.brk.z - p.z) > REACH + 2)) this.shut();
    if (c.stage === 'drive') { c.obj = `開到${m.where}`; const q = at(m.go.w, m.go.s, 0); c.goal = { x: q.x, z: q.z, y: q.y, w: m.go.w, s: m.go.s }; if (far < 24) { c.stage = 'out'; this.say('in', '到了，找地方停車'); } return; }
    if ((c.stage === 'out' || c.stage === 'work' || c.stage === 'guard') && far > FAR) return G.fail('離開現場太遠');
    if (c.stage === 'out') { c.goal = this.home; c.obj = '停好車，下車行動'; if (on) { c.stage = 'work'; c.obj = ''; } return; }
    if (c.stage === 'guard') return this.guard(c, on, far, dt);
    if (c.stage === 'work') {
      if (m.kind === 'clear') return this.waves(c, on); if (this.count > 0) return this.blow(c, dt); if (c.armed) { const ok = this.clearOf(); c.goal = ok ? null : car; c.obj = ok ? '安全了，按下引爆' : `退到 ${CLEAR} 公尺外`; if (ok && !on) this.boom(); return; }
      if (!left.length) return this.over(c); if (!on) { c.goal = this.home; c.obj = '下車行動'; return; } if (this.hot && m.kind !== 'find') { c.obj = '甩開或擊落無人機'; return; }
      const near = left.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0], all = this.pts.filter((q) => q.real).length, n = all - left.length; this.near = near; if (m.kind !== 'find') c.goal = near; c.obj = this.brk || J ? `${J ? J.name : '入侵中'}，別被看見` : { hack: `入侵終端 ${n}/${all}`, plant: `${m.boom ? '裝設炸藥' : '裝設中繼器'} ${n}/${all}`, find: `掃描尋找${m.item} ${n}/${all}${this.foes.some((d) => !d.wreck && d.mode !== 'gone') ? '，別被看見' : ''}` }[m.kind]; if (J && !STEALTH(m)) c.obj = J.name; return;
    }
    if (c.stage === 'back') { c.goal = on ? car : null; c.obj = '回到車上' + (on ? G.callTip(car) : ''); if (on) return; c.stage = 'leave'; c.limit = null; for (const d of this.foes) d.mode = 'gone'; this.say('car', m.end ? '前往交付地點' : '離開現場'); }
    const h = G.heatP >= 1, e = m.end && this.end(m), cw = p.on && BY[p.on.id], ramp = !e && cw?.coil; /* 螺旋停車場裡：指向坡道出口 */ c.goal = h ? null : e || (ramp ? { x: cw.S[0].x - cw.S[0].tx * 14, z: cw.S[0].z - cw.S[0].tz * 14 } : null); if (on) { c.goal = car; c.obj = '回到車上' + G.callTip(car); return; } c.obj = h ? '先甩開警方' : e ? (hyp(p.vx, p.vz) > 18 && G.dist(e) < Math.max(45, hyp(p.vx, p.vz) * 3) ? '減速停靠' : m.drop || '前往交付地點') : ramp ? `沿著坡道開${cw.up ? '下' : '上'}去，離開現場` : '離開現場 150 公尺'; if (h) return;
    if (m.brief || (e ? G.dist(e) < 16 && hyp(p.vx, p.vz) < 18 : far > 150)) { const quiet = STEALTH(m) && !c.alarms; G.complete(quiet ? 1.25 : 1, c.t, quiet ? `${m.guard ? '裝設時' : '全程'}沒被發現　酬勞 +25%` : `耗時 ${Math.floor(c.t / 60)}:${String(Math.floor(c.t % 60)).padStart(2, '0')}`); }
  }
  end(m) { const [a, b] = this.g.node(m.end); return { x: a * this.g.P, z: b * this.g.P }; }
  /** 清除：一波打完才來下一波 */
  waves(c, on) {
    const m = c.m, live = this.foes.filter((d) => !d.wreck && d.mode !== 'gone').length; if (!on && !live) { c.goal = this.home; c.obj = '下車行動'; return; } if (live) { c.obj = `擊落無人機　剩 ${live}`; const p = this.g.pl, n = this.foes.filter((d) => !d.wreck).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; c.goal = n ? { x: n.x, z: n.z, y: n.gy } : null; return; }
    if (c.spawned === c.wave) { c.wave++; this.say(c.wave, `第 ${c.wave} 波清空`); } if (c.wave >= m.waves.length) return this.out(c); c.spawned = c.wave; const W = m.waves[c.wave];
    for (const q of W) { const s = this.spot(m, q), f = q[2] === 'sentry'; if (f) Object.assign(s, this.fit(s)); this.spawn([s], { mode: 'hunt', eye: 1, alt: f ? 0 : s.on && s.y < -3 ? 3.6 : 11, gun: rnd(2.4, 4), ...(f ? { piece: 'SENTRY', still: true, armor: 1.3 } : {}) }); } this.audio?.sfx('heat'); this.toast(`第 ${c.wave + 1} 波，${W.length} 架接近`);
  }
  /** 引爆：每座間隔一點，最後一座炸完就離開 */
  blow(c, dt) { c.obj = '引爆'; this.count -= dt; if (this.count > 0) return; const q = this.pts.filter((o) => !o.gone)[0]; if (q) { q.gone = true; this.E.fx.blast(q.x, q.y + 1, q.z, this.time, 1.25); this.crash.flash = { x: q.x, y: q.y + 2.6, z: q.z, t: 0 }; const d = hyp(q.x - this.g.pl.x, q.z - this.g.pl.z); this.audio?.sfx(d < 60 ? 'explode' : 'boom'); this.g.pl.hit = Math.max(this.g.pl.hit, 0.35); this.count = 0.42; return; } this.say('boom', '目標全部摧毀'); this.count = 0; c.armed = false; this.out(c); }

  // ---------- 給畫面 ----------
  marks(k) { const c = this.cur, t = c.goal; if (t && c.stage !== 'work') k.push({ x: t.x, z: t.z, y: t.y, r: c.stage === 'back' || c.stage === 'leave' && this.g.pl.foot ? 2.6 : 7, col: C.done, kind: 'goal' }); else if (c.stage === 'work' && c.m.kind !== 'clear' && c.m.kind !== 'find' && !c.armed) for (const q of this.pts) if (!q.done) k.push({ x: q.x, z: q.z, y: q.y, r: 1.5, col: q === this.near ? [0.5, 0.42, 0.03] : [0.2, 0.17, 0.02], kind: 'check' }); }
  /** 實例表：無人機與機具。鏡頭在 (cx, cz) */
  items(cx, cz) {
    const L = [...(this.g.shards?.items(cx, cz) || []), ...(this.g.beats?.items(cx, cz) || []), ...this.thugs.lying(cx, cz)], put = (o, id, piece, col, y, fresh) => { const d = hyp(o.x - cx, o.z - cz); if (d < 220) L.push({ k: id, t: RIG, x: o.x, y, z: o.z, yaw: o.yaw, pitch: o.pitch || 0, roll: o.roll || 0, col, brake: 0, d, dmg: SHOW[piece], fresh }); };
    for (const d of this.foes) { if (d.man) { const q = this.thugs.item(d, cx, cz); if (q) L.push(q); continue; } if (d.wreck) continue; const w = d.burst || (d.mode === 'hunt' && d.gun < 0.45) ? 1.3 : 0.5, b = d.mode === 'hunt' ? C.hot : d.eye > 0.1 ? C.warn : C.calm; put(d, d.id, d.piece, d.flash > 0 ? [1.5, 1.4, 1.3] : (d.col = b).map((v) => v * w), d.y, d.fresh); d.fresh = false; }
    for (const q of this.pts) { if (q.gone || q.piece === 'BEACON' && !q.done) continue; const c = q.piece === 'CRATE' ? (q.done ? C.done : q.seen ? C.off : C.calm) : q.lock > 0 ? C.hot : q.done ? C.done : C.calm; put(q, 'q' + q.id, q.piece, c.map((v) => v * 0.7), q.y, false); if (q.done && q.piece === 'TOWER') put({ x: q.x + Math.sin(q.yaw) * 0.72, z: q.z + Math.cos(q.yaw) * 0.72, yaw: q.yaw }, 'b' + q.id, 'BEACON', C.hot, q.y, false); }
    return L;
  }
  /** 準星下方的小面板：進度、掃描結果、偵測程度 */
  hud() {
    const e = (this.el ||= Object.fromEntries(['gig', 'gx', 'gd', 'gu', 'ga2'].map((i) => [i, document.getElementById(i)]))), p = this.g.pl, c = this.cur, J = this.job, set = (el, k, v) => { if (el[k] !== v) el[k] = v; }; let v = null; const eye = (c || this.g.dens?.cur) && p.foot ? this.foes.reduce((m, d) => (!d.wreck && d.mode === 'patrol' ? Math.max(m, d.eye) : m), 0) : 0;
    if (eye > 0.06) v = this.g.dens?.cur && this.foes.some((d) => d.man && !d.wreck && d.eye === eye) ? ['有人起疑', '躲到掩體後面', eye, 'warn'] : ['被掃描到', '快離開光照範圍', eye, 'warn']; else if (J) v = [J.name, Math.round(clamp(J.t / J.T, 0, 1) * 100) + '%', J.t / J.T, ''];
    else if (this.g.dens?.cur && p.foot && ['hot', 'seek'].includes((v = this.thugs.status())?.[0])) v = v[0] === 'hot' ? this.arms?.fist.on ? null : /* 打近身時別擋住手 */ ['被發現了', this.foot?.low ? '換到他們看不到的地方' : '離開視線，蹲下躲好', 1, 'warn'] : ['他們在找你', '躲好別動', v[2], ''];
    else if (v?.[0] === 'hid' && this.foot?.low) v = ['蹲低了', '9 公尺外看不到你', 0, '']; /* 讓人知道蹲下有用 */
    else if (v = null, this.ping > 0 && c?.m.kind === 'find' && c.stage === 'work' && p.foot && this.near) { const d = hyp(this.near.x - p.x, this.near.z - p.z); v = [d < 7 ? '訊號很強' : d < 18 ? '訊號中等' : '訊號微弱', Math.round(d) + ' m', clamp(1 - d / 45, 0.06, 1), 'scan']; e.ga2.style.transform = `rotate(${(-wrap(Math.atan2(this.near.x - p.x, this.near.z - p.z) - p.yaw) * 57.3).toFixed(0)}deg)`; }
    set(e.gig, 'hidden', !v); if (!v) return; set(e.gig, 'className', v[3]); set(e.gx, 'textContent', v[0]); set(e.gd, 'textContent', v[1]); e.gu.style.width = Math.round(clamp(v[2], 0, 1) * 100) + '%';
  }
}
