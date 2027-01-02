// 街頭打架：用拳頭打到路人，他（和同伴）會直接跟你打；偶爾路人自己打起來，可以勸架（看聲望等級）或打其中一個加入另一邊。
// 打架的人是 people.js 裡原本的路人，暫時登記成 gigs.foes 的一筆（血量、倒地、挨打沿用 thugs.js），打完還回去繼續走路。
import { groundY } from './vehicles.js';
import { BLOW } from './fall.js';
const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const REACH = 3.2, MAX = 4, THANKS = 60, TIRED = 45; // 勸架距離、同時最多幾個人跟你打、幫忙的謝禮、兩人互打最久幾秒
const SAY = { hey: ['你敢打我？來啊！', '你他媽的有病啊！', '你是不是找死！'], mate: ['你敢動我朋友？', '一起上！'], start: ['有種你再說一次！', '錢呢？今天就要還！', '你踩到我的腳還敢瞪我？'], calm: ['……算了，不值得。', '好吧，這次看你的面子。'], bad: ['關你什麼事！', '少管閒事，連你一起打！'], ally: ['謝了！一起揍他！', '好，算你講義氣！'], thanks: ['我欠你一次，這點錢你拿著。', '你這個人不錯，我請你喝一杯。'], won: ['下次小心一點。', '哼。'], quit: ['跑什麼跑！', '算你跑得快。'] };
export class Street {
  /** o：game pl foot audio toast sky */
  constructor(o) { Object.assign(this, o); this.next = rnd(40, 80); this.t = 0; this.told = false; }
  get G() { return this.game.gigs; }
  get people() { return this.game.chat?.people; }
  get list() { return this.G.foes.filter((f) => f.street && !f.wreck && f.mode !== 'gone'); }
  get feud() { const L = this.list.filter((f) => f.vs && !f.ally); return L.length === 2 ? L : null; }
  /** 聲望越高越勸得動：一級 40%，每升一級多 12%，最高 95% */
  get odds() { return Math.min(0.95, 0.4 + 0.12 * (this.game.constructor.level(this.game.data.rep) - 1)); }
  say(k, who = '路人') { this.game.inside?.tell(who, pick(SAY[k])); }
  /** 這個位置站不站得了人 */
  clear(x, z, y = groundY(x, z)) { return !this.game.solids.inside(x, z, 0.3) && !this.sky.hit(x, z, 0.3, y + 0.5, y + 1.7) && Math.abs(groundY(x, z) - y) < 0.4; }
  /** 可以變成對手的路人：不含店員、委託人、守衛 */
  able(p) { return p.on && !p.foe && !p.fix && !p.at?.room && !p.seat && !p.rise && this.people.list.includes(p) && Math.abs(p.y - groundY(p.x, p.z)) < 0.4; }
  /** 任務現場與據點裡不把路人拉進來 */
  get closed() { return !!this.G.cur || !!this.game.dens?.cur || !this.people?.ready; }
  /** 路人 → 打架的人 */
  recruit(p, o) {
    const P = this.people; if (p.pal) p.pal = p.pal.pal = null; P.drop(p); Object.assign(p, { mode: 'stand', act: 'wait', v: 0, d: 0, fear: 0, cross: null, umb: false, text: 0, tk: 0, armC: '', armK: 0, fall: 0, fallT: undefined, aimK: 0, dz: 0, blow: undefined });
    const d = { street: true, y: p.y, l: { x: p.x, z: p.z }, gang: ['路人'], inside: (x, z) => this.clear(x, z) }, f = this.G.spawn([{ x: p.x, z: p.z, y: p.y, on: null, face: p.yaw }], { den: d, man: p, street: true, fists: true, piece: 'RIFLE', alt: 0, armor: 2.1, act: 'wait', aim: 0, bored: 0, jab: rnd(0.4, 1), age: 0, ...o }); f.y = p.y; f.eye = 0; p.foe = f; return f; }
  /** 打完了，回去當路人；scared 會跑開 */
  release(f, scared) { const p = f.man; this.G.foes = this.G.foes.filter((o) => o !== f); f.dead = true; if (!p) return; f.man = null; Object.assign(p, { foe: null, blow: undefined, dz: 0, aimK: 0, act: 'wait' }); this.people.leave(p); if (scared) this.people.scare(this.pl.x, this.pl.z, hyp(p.x - this.pl.x, p.z - this.pl.z) + 0.5); }
  /** 全部收掉：接任務、被打倒、走遠 */
  stop() { for (const f of this.G.foes.filter((f) => f.street)) if (f.wreck || f.tale) { this.G.thugs.free(f); f.dead = true; } else this.release(f); this.G.foes = this.G.foes.filter((f) => !f.dead); }
  cops() { const G = this.game; if (G.cops.some((c) => !c.wreck && G.sight(c, 55))) G.crime(0.7, '在警察面前打人'); } // 警車看得到才算
  /** 面前最近的路人（出拳時也用來往前跨一步） */
  aim(r) { if (this.closed || this.pl.on) return null; const p = this.pl, s = Math.sin(p.yaw), c = Math.cos(p.yaw); let b = null, bd = r; for (const q of this.people.list) { const x = q.x - p.x, z = q.z - p.z, l = hyp(x, z); if (l > bd || !this.able(q) || Math.abs(q.y - this.G.feet()) > 1 || (l > 0.5 && (x * s + z * c) / l < 0.72)) continue; b = q; bd = l; } return b; }
  /** fists.js：拳頭揮到的路人。回傳他變成的對手 */
  provoke(r) {
    const b = this.aim(r); if (!b) return null;
    const pal = b.pal && this.able(b.pal) && hyp(b.pal.x - b.x, b.pal.z - b.z) < 4 ? b.pal : null, f = this.recruit(b, { mode: 'hunt' }); this.say('hey'); this.cops(); if (pal && this.list.length < MAX && Math.random() < 0.7) { this.recruit(pal, { mode: 'hunt', wait0: 0.7 }); this.palT = 1.2; } this.crowd(b.x, b.z); return f; }
  /** 旁邊的人停下來看熱鬧、拍照 */
  crowd(x, z) { let n = 0; for (const q of this.people.list) { const d = hyp(q.x - x, q.z - z); if (d > 12 || d < 3 || q.re || q.fear > 0 || q.cross || !this.able(q) || Math.random() < 0.35) continue; this.people.react(q, pick(['photo', 'photo', 'look']), rnd(6, 12), rnd(0.3, 1.2)); if (++n > 5) break; } }
  /** gigs.js：你打中了打架的人 */
  struck(f) {
    f.bored = 0; if (!f.vs) return; const o = f.vs; if (f.ally) { f.ally = false; f.vs = null; f.mode = 'hunt'; this.say('hey'); return; } // 打到幫你的人
    f.vs = null; f.mode = 'hunt'; this.cops(); if (o.vs === f && !o.wreck) { o.ally = true; this.say('ally'); } }
  get prompt() { const L = this.pl.foot && !this.foot.air && this.feud, p = this.pl; if (!L || Math.min(...L.map((f) => hyp(f.x - p.x, f.z - p.z))) > REACH || Math.abs(this.G.feet() - L[0].y) > 1.2) return null; return { t: `勸架　成功率 ${Math.round(this.odds * 100)}%`, k: 'calm', p: L }; }
  press(L, roll = Math.random()) {
    if (roll < this.odds) { for (const f of L) this.release(f); this.game.addRep(12); this.audio?.sfx('accept'); this.say('calm'); this.toast('勸架成功，聲望 +12', 2600); } else { for (const f of L) { f.vs = null; f.mode = 'hunt'; f.bored = 0; f.jab = rnd(0.6, 1.1); } this.audio?.sfx('heat'); this.say('bad'); this.toast('勸架失敗，他們連你一起打', 2600); } return true; }
  /** 找兩個站在一起或靠得近的路人打起來 */
  begin(lo = 10, hi = 38) {
    const p = this.pl, L = this.people.list.filter((q) => this.able(q) && !q.cross && !(q.fear > 0) && this.clear(q.x, q.z)), near = L.filter((q) => { const d = hyp(q.x - p.x, q.z - p.z); return d > lo && d < hi; }); let a = near.find((q) => q.pal && L.includes(q.pal)), b = a?.pal; if (!a) for (const q of near) { b = L.find((o) => o !== q && hyp(o.x - q.x, o.z - q.z) < 5); if (b) { a = q; break; } } if (!a) return false;
    const f = this.recruit(a, { mode: 'feud' }), g = this.recruit(b, { mode: 'feud' }); f.vs = g; g.vs = f; if (hyp(f.x - p.x, f.z - p.z) < 25) this.say('start'); this.crowd(f.x, f.z); if (!this.told) { this.told = true; this.toast('有人打起來了。走近可以勸架，打其中一個就是幫另一個', 4200); } return true; }
  /** 主線的打手（beats.js）：站在樓頂或屋頂停車場，範圍由 den.inside 決定；打不完不會散 */
  hire(x, z, d) {
    const P = this.people, man = (q) => /^m/.test(q.rig?.id || ''), used = this.G.foes.filter((f) => f.tale && f.man).map((f) => f.man.rig), e = (fit) => P?.enlist?.(x, z, d.y, fit), p = e((q) => man(q) && !used.includes(q.rig)) || e((q) => !used.includes(q.rig)) || e(); /* 長相儘量不要一樣，優先找男的 */ if (!p) return null; const f = this.G.spawn([{ x, z, y: d.y, on: null, face: Math.atan2(this.pl.x - x, this.pl.z - z) }], { den: d, man: p, street: true, tale: true, fists: true, piece: 'RIFLE', alt: 0, armor: 1.9, mode: 'hunt', act: 'wait', aim: 0, bored: 0, jab: rnd(0.8, 1.6), age: 0 }); f.y = d.y; f.eye = 0; p.foe = f; p.wild = false; return f; }
  /** 往目標走：直走，被擋住就往旁邊繞 */
  walk(f, x, z, sp, dt) { const a = Math.atan2(x - f.x, z - f.z), w = f.turn || 1; for (const o of [0, 0.6 * w, -0.6 * w, 1.2 * w, -1.2 * w, 1.8 * w]) { const s = Math.sin(a + o), c = Math.cos(a + o); if (!(f.tale ? f.den.inside(f.x + s * 0.35, f.z + c * 0.35) : this.clear(f.x + s * 0.35, f.z + c * 0.35, f.y))) continue; if (o) f.turn = Math.sign(o); f.x += s * sp * dt; f.z += c * sp * dt; f.face = a + o; return sp; } return 0; }
  /** thugs.js 每幀呼叫 */
  step(f, dt) {
    const T = this.G.thugs, p = this.pl; f.flash = Math.max(0, f.flash - dt); f.age += dt; f.vx = f.vz = 0; T.shove(f, dt); const o = f.vs; let v = 0, face = f.yaw; f.face = undefined;
    if (o && (o.wreck || o.dead)) { f.vs = null; if (f.ally) { this.say('thanks'); this.game.pay(THANKS, '幫忙打架的謝禮'); this.game.addRep(5); } else if (hyp(f.x - p.x, f.z - p.z) < 20) this.say('won'); return this.release(f); }
    if (f.daze > 0) { /* 站不穩 */ } else if (o) { const dx = o.x - f.x, dz = o.z - f.z, l = hyp(dx, dz); face = Math.atan2(dx, dz); if (f.blow !== undefined) this.swing(f, o, l, dt); else if (l > 1.25) v = this.walk(f, o.x, o.z, l > 3 ? 4 : 1.8, dt); else if ((f.jab -= dt) < 0 && o.blow === undefined) { f.blow = 0; f.hitd = false; if (hyp(f.x - p.x, f.z - p.z) < 12) this.audio?.sfx('swing'); } }
    else { // 跟你打：貼近揮拳，前兩個人上、其他人在外圈
      const l = hyp(p.x - f.x, p.z - f.z), on = p.foot && Math.abs(this.G.feet() - f.y) < 1.3 && !(this.game.dead > 0); face = Math.atan2(p.x - f.x, p.z - f.z); if (this.brawl(f, dt, l, on)) f.bored = 0; else if (on && l < 24) { const n = this.list.filter((q) => q !== f && !q.vs && hyp(q.x - p.x, q.z - p.z) < l).length, want = n < 2 ? 1.3 : 2.9; if (l > want) v = this.walk(f, p.x, p.z, l > 5 ? 5 : 4, dt); } f.bored = on && l < 12 && (l < 3 || v) ? 0 : f.bored + dt; if (f.bored > 5 && !f.tale) { if (l < 30) this.say('quit'); return this.release(f); } }
    if (f.face !== undefined) face = f.face; const y = f.tale ? f.den.y : groundY(f.x, f.z); f.den.y = f.y += Math.max(-dt * 2, Math.min(dt * 2, y - f.y)); T.pose(f, dt, v, face); }
  brawl(f, dt, l, on) { return this.G.thugs.brawl(f, dt, l, on); }
  /** 路人打路人：互有輸贏，打太久就有一個倒下 */
  swing(f, o, l, dt) { f.blow += dt; const p = this.pl, near = hyp(f.x - p.x, f.z - p.z) < 14; if (!f.hitd && f.blow >= BLOW) { f.hitd = true; if (l < 1.7) { const T = this.G.thugs; if (near) this.audio?.sfx('thud'); o.hp -= f.ally ? 0.12 : 0.05; if (o.hp <= 0.15 && !(f.ally || f.age > TIRED)) o.hp = 0.15; if (o.hp <= 0 || f.age > TIRED) { o.quiet = true; this.G.kill(o); } else T.stagger(o, [(o.x - f.x) / (l || 1), (o.z - f.z) / (l || 1)], 1.4, 0.45); } } if (f.blow > BLOW + 0.45) { f.blow = undefined; f.jab = rnd(0.5, 1.6); } }
  update(dt) {
    const p = this.pl, G = this.game, any = this.G.foes.some((f) => f.street && !f.tale); if (this.palT > 0 && (this.palT -= dt) <= 0 && this.list.length > 1) this.say('mate');
    if (any) { if (this.fail || G.cur || G.dens?.cur || this.G.foes.every((f) => !f.street || hyp(f.x - p.x, f.z - p.z) > 85)) this.stop(); this.fail = false; if (this.feud) this.next = Math.max(this.next, rnd(110, 200)); return; } this.fail = false;
    if ((this.t -= dt) > 0) return; this.t = 0.5; if (!this.closed && !this.sky.m && p.foot) { this.sky.job ||= this.sky.index(); this.t = 0; const t = performance.now(); while (performance.now() - t < 2 && !this.sky.m) this.sky.job.next(); return; } // 碰撞索引分幾幀慢慢做
    if (this.closed || !G.school.open('street') || G.cur || G.heatP >= 1 || G.dead > 0 || G.meet?.talk || G.story?.busy || p.on || !p.foot || p.foot.h > 1.5 || !this.sky.m) return; if ((this.next -= 0.5) > 0) return; this.next = this.begin() ? rnd(110, 200) : 6; }
}
