// 頂樓幫派據點：無人機巡邏、哨戒砲守著一箱貨。潛入開箱酬勞較高；驚動了會有增援，拿到貨之後要離開頂樓（跳下去、滑索、直升機都行）才算數。
// 敵人沿用 gigs.js 的無人機；這裡管哪些頂樓是據點、平台上站得住的範圍、箱子與流程。
import { RIG, PIECE, only } from './rig.js';
import { districtOf } from './city.js';
const hyp = Math.hypot, KEY = 'nh-dens', CRATE = only(PIECE.CRATE), REACH = 2.4, AWAY = 45, GOLD = [1, 0.62, 0.05], OFF = [0.05, 0.06, 0.07];
export const GANGS = { corp: ['消音社', '他們偷的是資料，賣的是安靜。'], neontown: ['鏽牙會', '收保護費收到連販賣機都有份。'], harbor: ['鐵鴉', '碼頭少一個貨櫃，他們就多一間倉庫。'], lotus: ['紙傘幫', '下雨天才出門，出門就沒好事。'], coast: ['退潮', '海水退了，他們就去撿別人的東西。'] };
export class Dens {
  /** o：game pl foot audio store toast lifts sky */
  constructor(o) {
    Object.assign(this, o); let n = 0; this.list = this.lifts.list.filter((l) => /交叉|鋼架|疊樓|爛尾/.test(l.name) && n++ % 2 === 0).map((l, i) => ({ l, id: i, x: l.x, y: l.y1, z: l.z, gang: GANGS[districtOf(l.x, l.z)] || GANGS.neontown, kind: districtOf(l.x, l.z), lvl: 1 + i % 3, state: 'idle', spots: null, crate: null }));
    this.done = new Set(); try { const s = JSON.parse(o.store?.get(KEY) || '[]'); if (Array.isArray(s)) for (const k of s) if (this.list.some((d) => d.l.key === k)) this.done.add(k); } catch { /* 存檔壞掉就重來 */ } this.cur = null; this.t = 0; this.busy = null; }
  save() { this.store?.set(KEY, JSON.stringify([...this.done])); }
  /** 主線借用的頂樓（beats.js）：守衛與箱子照舊，但不算據點、不記進度，什麼時候收掉由任務決定 */
  tale(l, o) { return { l, id: 'tale', x: l.x, y: l.y1, z: l.z, kind: 'corp', lvl: 1, state: 'idle', spots: null, crate: null, tale: true, ...o }; }
  feet() { return this.pl.y + (this.pl.foot?.h || 0); }
  cleared(d) { return this.done.has(d.l.key); }
  /** 平台上從電梯走得到、四周有空間的點 */
  survey(d) {
    const S = this.sky, l = d.l, out = [], seen = new Set(), q = [[0, 0]], C = 1.3; S.ready(); while (q.length) { const [i, j] = q.pop(), k = i * 999 + j; if (seen.has(k) || Math.abs(i) > 17 || Math.abs(j) > 17) continue; seen.add(k); const x = l.x + i * C, z = l.z + j * C; if (i || j) { if (Math.abs(S.floor(x, z, d.y + 0.6, 0.05) - d.y) > 0.4 || S.hit(x, z, 0.5, d.y + 0.55, d.y + 2)) continue; } q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); out.push([x, z]); }
    d.set = new Set(out.map(([x, z]) => `${Math.round((x - l.x) / C)},${Math.round((z - l.z) / C)}`)); d.inside = (x, z) => d.set.has(`${Math.round((x - l.x) / C)},${Math.round((z - l.z) / C)}`); const core = out.filter(([x, z]) => [[C, 0], [-C, 0], [0, C], [0, -C]].every(([a, b]) => d.inside(x + a, z + b))); d.spots = core.length > 8 ? core : out; }
  wake(d) {
    if (!d.spots) this.survey(d); const G = this.game.gigs, l = d.l, L = d.spots.slice().sort((a, b) => hyp(b[0] - l.x, b[1] - l.z) - hyp(a[0] - l.x, a[1] - l.z)); if (L.length < 6) { if (!d.tale) this.done.add(l.key); return; } const c = L[0], far0 = L.filter((q) => hyp(q[0] - l.x, q[1] - l.z) > 9), F = far0.length > 5 ? far0 : L; /* 守衛不站在電梯口 */ d.known = null; d.seenT = undefined; d.crate = { x: c[0], z: c[1], yaw: Math.atan2(l.x - c[0], l.z - c[1]), open: false }; d.state = 'on'; d.alarm = false; d.wave = 0; this.cur = d;
    const pick = () => d.spots[Math.floor(Math.random() * d.spots.length)], pt = (q) => ({ x: q[0], z: q[1], y: d.y, on: null, face: Math.random() * 6 }), o = { den: d, roof: true };
    let men = 0; for (let i = 0; i < Math.min(4, 2 + d.lvl); i++) { const a = F[Math.floor(F.length * (0.08 + 0.19 * i)) % F.length]; if (G.thugs.spawn(d, a, d.lvl > 1 && i === 0)) men++; } // 人；路人關掉時改用無人機
    for (let i = 0; i < (men ? Math.min(1, d.lvl - 1) : 1 + d.lvl); i++) { const a = F[Math.floor(F.length * (0.1 + 0.25 * i)) % F.length]; G.spawn([pt(a), pt(pick()), pt(pick())], o); }
    if (d.lvl > 2 || (d.lvl > 1 && !men)) { const far = L.find((q) => { const e = hyp(q[0] - c[0], q[1] - c[1]); return e > 3.5 && e < 11 && hyp(q[0] - l.x, q[1] - l.z) > 5; }); /* 哨戒砲守在貨箱附近 */ const gun = (q) => G.spawn([pt(q)], { ...o, piece: 'SENTRY', still: true, armor: 1.3, alt: 0, wait: 1e9 }); if (far) gun(far); if (far && d.lvl > 4) { const two = L.find((q) => { const e = hyp(q[0] - far[0], q[1] - far[1]); return e > 4 && e < 13 && hyp(q[0] - l.x, q[1] - l.z) > 5; }); if (two) gun(two); } /* 五級：兩座互相掩護 */ } if (d.lvl > 3) { const q = d.spots.filter((s) => { const e = hyp(s[0] - l.x, s[1] - l.z); return e > 3.4 && e < 7; })[0]; const f = q && G.thugs.spawn(d, q, true); if (f) f.yaw = f.base = Math.atan2(l.x - q[0], l.z - q[1]); } /* 四級以上：重裝守衛守著電梯口，走滑索、滑翔或直升機比較好進去 */
    if (!this.game.school?.on || this.game.story.s.f.t_sneak) { const u = G.ui, k = u?.dev === 'pad' ? '按下左搖桿' : u?.dev === 'touch' ? '點「蹲下」' : '按 C'; this.toast(`${d.tale ? '有守衛' : d.gang[0] + '的據點'}。${k}蹲下，躲在掩體後面就看不到你`, 5200); } }
  live(d) { return this.game.gigs.foes.filter((f) => f.den === d && !f.wreck && f.mode !== 'gone'); }
  /** gigs.js 呼叫：據點的守衛發現玩家 */
  alarmed(d) { if (!d || d.alarm || d.raid) return; d.alarm = true; this.audio?.sfx('heat'); this.toast('被發現了！離開視線、蹲下躲好，他們找不到就會放棄', 3600); }
  more(d) { const G = this.game.gigs, p = this.pl, n = Math.min(4, d.lvl + 1); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + 1, S = () => d.spots[Math.floor(Math.random() * d.spots.length)], q = S(), pt = (s) => ({ x: s[0], z: s[1], y: d.y, on: null, face: a }); G.spawn([pt(q), pt(S()), pt(S())], { den: d, roof: true, mode: 'hunt', eye: 1, alt: 9, gun: 1.8 + Math.random() * 2 }); } this.audio?.sfx('heat'); void p; }
  get prompt() { const d = this.cur, p = this.pl, c = d?.crate; if (!c || c.open || !p.foot || this.busy || this.foot.film || this.foot.air || Math.abs(this.feet() - d.y) > 0.9 || hyp(c.x - p.x, c.z - p.z) > REACH) return null; return this.live(d).some((f) => f.mode === 'hunt') ? { t: '守衛在找你，先躲好或清掉', k: 'wait' } : { t: d.box ? '打開' + d.box : '撬開貨箱', k: 'den', p: d }; }
  press(d) { if (this.game.ware?.has('arm')) { this.audio?.sfx('grab'); this.loot(d); return true; } const ui = this.game.gigs.ui, win = () => this.loot(d); if (!ui?.breach) { win(); return true; } this.busy = d; ui.breach({ title: d.box || `${d.gang[0]}的貨箱`, level: d.lvl, risk: '守衛會發現你', ease: this.game.rep.hack, done: (ok) => { this.busy = null; if (this.cur !== d) return; if (ok) win(); else for (const f of this.live(d)) this.game.gigs.alarm(f); } }); return true; }
  loot(d) { d.crate.open = true; d.state = 'run'; this.audio?.sfx('shard'); if (!d.tale) this.toast('貨到手了。離開頂樓！跳下去、滑索，或搭電梯', 4600); if (d.alarm || d.lvl > 1) this.more(d); }
  finish(d) { const quiet = !d.alarm, n = Math.round((500 + 350 * d.lvl) * (quiet ? 1.5 : 1)), G = this.game; G.school?.cleared(d); /* 要在記成清掉之前 */ this.done.add(d.l.key); d.state = 'idle'; this.cur = null; for (const f of this.live(d)) f.mode = 'gone'; G.pay(n, `${d.gang[0]}的貨`); G.addRep(20 + 10 * d.lvl); this.audio?.sfx('complete'); const k = this.list.filter((q) => this.cleared(q)).length; void k; this.toast(`${G.turf ? G.turf.won(d) : '據點清除'}　${quiet ? '沒有人發現，酬勞 +50%' : '硬闖成功'}`, 4800); this.save(); }
  sleep(d) { for (const f of this.game.gigs.foes) if (f.den === d && f.man) this.game.gigs.thugs.free(f); d.state = 'idle'; d.crate = null; this.cur = null; this.game.gigs.foes = this.game.gigs.foes.filter((f) => f.den !== d); }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = 0.2; const p = this.pl, G = this.game, y = p.foot ? this.feet() : p.y, d = this.cur; if (d?.tale || d?.raid) return; /* 主線借用的、正在守的，各自處理 */
    if (d) { const r = hyp(d.x - p.x, d.z - p.z), off = r > AWAY || y < d.y - 14; if (d.state === 'run') { if (off && p.foot && !(G.dead > 0)) return this.finish(d); if (r > 260) this.finish(d); } else if (r > 95 || y < d.y - 40 || G.cur) this.sleep(d); if (this.fail) { this.fail = false; if (this.cur) { G.school?.miss(); this.sleep(d); } } return; }
    const P = G.gigs.thugs?.people; if (P && !this.arming && this.list.some((q) => !this.cleared(q) && hyp(q.x - p.x, q.z - p.z) < 160)) { const g = P.rigs.find((g) => !g.armJob); if (g) { this.arming = true; P.arm(g).finally(() => (this.arming = false)); } } /* 快到據點時先把護甲做好，一次一種身形 */
    this.fail = false; if (G.cur || this.lifts.ride || y < 14) { const R = this.lifts.ride; if (!R || G.cur || R.b < R.a || R.t / R.T < 0.45) return; } for (const q of this.list) if (!this.cleared(q) && hyp(q.x - p.x, q.z - p.z) < 30 && (this.lifts.ride?.l === q.l || Math.abs(y - q.y) < 16)) return this.wake(q); }
  items(cx, cz) { const L = []; for (const d of this.cur?.tale ? [...this.list, this.cur] : this.list) { const c = d.crate, r = hyp(d.x - cx, d.z - cz); if (!c || r > 200) continue; L.push({ k: 'dn' + d.id, t: RIG, x: c.x, y: d.y, z: c.z, yaw: c.yaw, pitch: 0, roll: 0, col: c.open ? OFF : GOLD, brake: 0, d: r, dmg: CRATE, fresh: false }); } return L; }
  marks(k) { const d = this.cur; if (d?.crate && !d.crate.open && !this.live(d).some((f) => f.mode === 'hunt')) k.push({ x: d.crate.x, z: d.crate.z, y: d.y, r: 1.2, col: [0.5, 0.34, 0.03], kind: 'check' }); }
}
