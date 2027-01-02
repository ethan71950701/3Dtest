// 占地盤（企劃在 docs/turf-plan.md，全部四段；幫主對決在 boss.js）：搶下的據點就是你的；隔一陣子幫派會來搶回去，可以趕回頂樓打退他們，也可以不管。
// 據點的守衛、平台、箱子都在 dens.js；這裡管「誰的、什麼時候來搶、守不守得住、收入」。只算正在玩的時間，關掉遊戲不會掉地盤。
import { DISTRICT_NAME, districtOf } from './city.js';
import { Ambush, Convoy } from './ambush.js';
import { BOSS, CALL, PRIZE } from './boss.js';
const HI = ['老闆好，上面很安靜。', '老闆，電梯剛擦過，小心地滑。', '今天沒有人來鬧事。', '老闆，您的車停那邊，我幫您看著。', '錢都放在樓上，一毛都沒少。', '他們昨天來看過，可是沒敢上去。'];
/** 整區都是你的才有效，掉一棟就先停 */
export const PERK = { corp: '駭入時間多兩成', neontown: '店家與診所八折', harbor: '修車免費、改裝再八折', lotus: '在紅蓮區甩開警察快一倍', coast: '所有地盤的收入多一半' };
const KEY = 'nh-turf', hyp = Math.hypot, rnd = (a, b) => a + (b - a) * Math.random();
const FROM = 7, CALM = 600, COME = 240, PAY = 100 / 600, FULL = 600, TOP = 5, OFFROOF = 12, GAR = [0, 1500, 4000, 9000], ODDS = [0, 40, 65, 85]; // 主線第幾段後才會來搶、剛進遊戲幾秒內不來、多久會到、每秒收入、每棟最多累積、守衛最高級、離開頂樓幾秒算放棄、駐守三級的價錢與守住機率（%）
export const MINE = '#3dff9a';
export class Turf {
  /** o：game dens store toast audio */
  constructor(o) {
    Object.assign(this, o); this.sess = 0; this.saveT = 0; this.raid = null; this.data = { up: {}, pot: {}, gar: {}, boss: {}, won: {}, wins: 0, crown: 0, wait: rnd(600, 720), lost: 0, all: 0, on: 1 };
    try { const s = JSON.parse(o.store?.get(KEY) || 'null'), D = this.data, n = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d); if (s && typeof s === 'object') { for (const d of this.dens.list) { const k = d.l.key; if (s.up?.[k]) D.up[k] = Math.round(n(s.up[k], 0, TOP, 0)); if (s.pot?.[k]) D.pot[k] = n(s.pot[k], 0, FULL, 0); if (s.gar?.[k]) D.gar[k] = Math.round(n(s.gar[k], 0, 3, 0)); } D.wait = n(s.wait, 0, 3600, D.wait); D.lost = n(s.lost, 0, 2, 0); D.all = s.all ? 1 : 0; for (const k in BOSS) if (s.boss?.[k]) { D.boss[k] = s.boss[k] > 1 ? 2 : 1; } for (const k in BOSS) if (s.won?.[k] || D.boss[k] === 2) D.won[k] = 1; D.wins = Math.round(n(s.wins, 0, 99, 0)); D.crown = s.crown ? 1 : 0; D.on = s.on === 0 ? 0 : 1; } } catch { /* 存檔壞掉就重來 */ }
    for (const d of this.dens.list) { d.lv0 = d.lvl; this.grade(d); } this.amb = new Ambush({ game: this.game, turf: this, toast: this.toast, audio: this.audio }); for (const k in BOSS) if (this.data.boss[k] === 1) this.offer(k); this.game.applyUpgrades();
  }
  save() { this.store?.set(KEY, JSON.stringify(this.data)); }
  grade(d) { d.lvl = Math.min(TOP, d.lv0 + (this.data.up[d.l.key] || 0)); }
  get mine() { return this.dens.list.filter((d) => this.dens.cleared(d)); }
  get on() { return !!this.data.on; }
  set on(v) { this.data.on = v ? 1 : 0; if (!v && this.raid) this.stop(); this.save(); }
  name(d) { return `${(DISTRICT_NAME[d.kind] || [''])[0]}的${d.l.name}`; }
  pot(d) { return Math.floor(this.data.pot[d.l.key] || 0); }
  // ---------- 花錢駐守 ----------
  gar(d) { return this.data.gar[d.l.key] || 0; }
  /** 地圖卡片用：現在的狀況與下一級 */
  guard(d) { const n = this.gar(d), to = n < 3 ? GAR[n + 1] : 0; return { n, odds: ODDS[n], to, next: ODDS[n + 1], text: n ? `駐守 ${n} 級：你不去的時候，有 ${ODDS[n]}% 機率自己守住。` : '沒有人駐守：你不去就會被搶走。' }; }
  hire(d) { const q = this.guard(d); if (!q.to || !this.dens.cleared(d) || this.hit(d)) return false; if (this.game.data.money < q.to) { this.toast(`錢不夠，還差 $${(q.to - this.game.data.money).toLocaleString('en-US')}`, 2400); return false; } this.game.pay(-q.to, '駐守'); this.data.gar[d.l.key] = q.n + 1; this.audio?.sfx('accept'); this.save(); this.toast(`${this.name(d)}駐守升到 ${q.n + 1} 級`, 2600); return true; }
  /** 正在被搶（給地圖閃） */
  hit(d) { return this.raid?.d === d; }
  /** 主線的電話與自動開始先等一下 */
  get hot() { const R = this.raid; return (!!R && R.st !== 'away') || this.amb.near; }

  // ---------- 整區的好處與幫主 ----------
  zone(k) { return this.dens.list.filter((d) => d.kind === k); }
  perk(k) { const L = this.zone(k); return L.length > 0 && L.every((d) => this.dens.cleared(d)); }
  /** 整區是你的，而且人就在那一區 */
  here(k) { const p = this.game.pl; return districtOf(p.x, p.z) === k && this.perk(k); }
  get off() { return this.perk('neontown') ? 0.8 : 1; }
  get beaten() { return Object.keys(BOSS).filter((k) => this.data.boss[k] === 2); }
  /** 拿到過的獎勵不會因為再來一輪收回（garage.js 解鎖用） */
  get prizes() { return [...Object.keys(this.data.won), ...(this.data.wins > 1 ? ['again'] : [])]; }
  get title() { const n = this.data.wins; return n ? '霓港之主' + (n > 1 ? ` ×${n}` : '') : ''; }
  /** 地圖卡片用的一句話 */
  tip(d) { const L = this.zone(d.kind), n = L.filter((q) => !this.dens.cleared(q)).length, a = DISTRICT_NAME[d.kind][0]; return n ? `${a}還差 ${n} 棟，全拿下：${PERK[d.kind]}。` : `${a}整區是你的：${PERK[d.kind]}。`; }
  offer(k) { const G = this.game, d = BOSS[k]; if (G.missions.some((m) => m.id === d.id)) return; const m = G.place({ ...d, boss: k }); m.typeName = '幫主對決'; G.missions.push(m); G.mt = 0; }
  /** 整區拿下、手上沒事：幫主打電話來，地圖上多一場對決 */
  summon() { const k = Object.keys(BOSS).find((q) => !this.data.boss[q] && this.perk(q)); if (!k) return false; this.data.boss[k] = 1; this.save(); this.offer(k); this.audio?.sfx('heat'); this.game.story.say(CALL[k]); this.toast(`${DISTRICT_NAME[k][0]}的幫主找你，對決已放上地圖`, 4600); return true; }
  /** 打贏了（game.complete 呼叫） */
  beat(m) { const k = m.boss, G = this.game; if (this.data.boss[k] === 2) return; const old = this.data.won[k]; this.data.boss[k] = 2; this.data.won[k] = 1; this.save(); G.missions = G.missions.filter((q) => q !== m); G.rep.say(`${old ? '' : `得到${PRIZE[k]}，到車庫就能用。`}${this.zone(k)[0]?.gang[0] || ''}以後少來一半`, 5600); if (this.beaten.length === 5) G.rep.say(this.mine.length === this.dens.list.length ? '五個幫主都認你了' : '五個幫主都認你了。把頂樓全部拿下，整座城市就是你的', 4600); }

  // ---------- 全部拿下與再來一輪 ----------
  get full() { return this.mine.length === this.dens.list.length && this.beaten.length === Object.keys(BOSS).length; }
  /** 整座城市都是你的：演一段、給稱號，問要不要再來一輪 */
  finale() {
    const D = this.data, S = this.game.story; D.crown = 1; D.wins++; this.save(); this.audio?.sfx('complete'); delete S.s.f.turf2; this.ending = true;
    S.say([{ scene: 'crown', lines: ['mei:中樞現在很安靜，我們都照你的意思。', 'ya:霓虹町全部由我請客，帳算你的！', 'crow:碼頭的燈我幫你開著。', 'rain:剛剛雨停了一下，我差點不習慣。', 'tide:從這裡看出去，整片海都是你的。', 'mai:好了，現在整座城市都知道你是誰了。'] }, D.wins > 1 ? 'mai:又全部拿下一次，你都不會累嗎？' : 'mai:兩年前你來找我，說你什麼都能送。我沒想到你會把整座城市送到自己手上。', { c: [['讓他們再來一次。', { turf2: 1 }, ['mai:……你是認真的？好，我幫你把話放出去。這次他們會帶最厲害的人來。']], ['就這樣，很好。', { turf2: 0 }, ['mai:那你好好享受吧。想熱鬧一點的時候，就到地圖上點你的頂樓。']]], d: [{ turf2: 0 }, ['mai:不急。想熱鬧一點的時候，就到地圖上點你的頂樓。']] }]);
  }
  /** 再來一輪：據點全部還給幫派，守衛四級起跳；錢、改裝、拿過的獎勵都留著 */
  again() {
    const G = this.game, D = this.data; if (!D.crown || G.cur || this.raid) return false; const L = this.dens; if (L.cur) L.sleep(L.cur); L.done.clear(); L.save(); Object.assign(D, { pot: {}, gar: {}, boss: {}, up: {}, crown: 0, lost: 0 }); for (const d of L.list) { D.up[d.l.key] = d.lv0 > 2 ? TOP - d.lv0 : 4 - d.lv0; this.grade(d); } G.missions = G.missions.filter((m) => !m.boss); this.took = null; this.next(); G.applyUpgrades(); this.audio?.sfx('heat'); this.toast('幫派全面反攻，15 棟頂樓都被搶回去了。守衛四級起跳', 5200); return true;
  }
  // ---------- 街上看得出變化 ----------
  /** 你的人站在自己那棟樓下，經過會打招呼 */
  post(own) {
    const G = this.game, p = G.pl, M = G.meet, d = own.find((q) => hyp(q.x - p.x, q.z - p.z) < (this.man?.d === q ? 95 : 70)); if (this.man && (this.man.d !== d || this.hit(d))) { M?.leave(this.man.a); this.man = null; } if (!d || this.hit(d) || !M?.people?.ready || Math.abs(p.y || 0) > 3) return;
    this.man ||= { d, a: M.put('mine', { rig: ['m1', 'm4', 'm2'][d.id % 3], gear: 1 }, { x: d.x - 2.6, z: d.z - 2.6, yaw: 0 }), t: 0 }; const m = this.man; M.live(m.a); if (!m.said && p.foot && p.foot.h < 2 && hyp(d.x - 2.6 - p.x, d.z - 2.6 - p.z) < 7) { m.said = true; G.inside?.tell('你的人', HI[Math.floor(Math.random() * HI.length)]); }
  }

  /** 剛搶到一棟（dens 呼叫） */
  won(d) { this.data.pot[d.l.key] = 0; const n = this.mine.length, N = this.dens.list.length; if (n === N && !this.data.all) { this.data.all = 1; this.game.pay(8000, '全部據點'); } this.save(); this.game.applyUpgrades(); if (this.perk(d.kind) && n < N) return `${DISTRICT_NAME[d.kind][0]}整區是你的了：${PERK[d.kind]}`; return n === N ? '整座城市的頂樓都是你的了' : `這棟是你的了　地盤 ${n}／${N}`; }

  // ---------- 任務列 ----------
  get now() {
    const R = this.raid, p = this.game.pl; if (!R) return this.amb.now; if ((R.st !== 'go' && R.st !== 'fight')) return null; const d = R.d, id = 'e:turf', name = `守住${this.name(d)}`;
    if (R.st === 'fight') return { id, name, at: this.up(d) ? null : { x: d.x, z: d.z }, left: null, text: R.text || '' }; const near = this.close = hyp(d.x - p.x, d.z - p.z) < (this.close ? 62 : 42);
    return { id, name, at: { x: d.x, z: d.z }, left: R.t, text: !near ? R.con?.live.length ? `趕回頂樓，或半路攔下車隊（剩 ${R.con.live.length} 輛）` : '在他們到之前趕回去' : p.foot ? '走進發光的電梯，上頂樓' : '下車，搭電梯上頂樓' };
  }
  /** 人在那棟頂樓上 */
  up(d) { const p = this.game.pl; return !!p.foot && hyp(d.x - p.x, d.z - p.z) < 32 && Math.abs(this.dens.feet() - d.y) < 9; }
  /** 不管它：時間到就被搶走，途中想回去還是可以 */
  leave() { if (!this.raid && this.amb.leave()) return '不理他們，繞路走就好'; const R = this.raid; if (R?.st !== 'go') return false; R.st = 'away'; this.game.rt = this.game.mt = 0; return '不守了。時間到之前想回去還是可以'; }

  // ---------- 每幀 ----------
  update(dt) {
    const G = this.game, S = G.story; this.sess += dt; const own = this.mine, rate = PAY * (this.perk('coast') ? 1.5 : 1); for (const d of own) { const k = d.l.key, v = this.data.pot[k] || 0; if (v < FULL) this.data.pot[k] = Math.min(FULL, v + dt * rate); }
    if ((this.saveT += dt) > 20) { this.saveT = 0; if (own.length) this.save(); } if (G.pl.foot && !this.raid) this.collect(own);
    if ((this.pt = (this.pt || 0) - dt) <= 0) { this.pt = 0.4; this.post(own); } if (this.ending) { const f = S.s.f; if (f.turf2 !== undefined && !S.busy) { const go = f.turf2; delete f.turf2; this.ending = false; if (go) this.again(); } else if (f.turf2 === undefined && !S.busy) this.ending = false; return; }
    if (!this.raid && own.length && this.sess > 15 && (this.ask = (this.ask || 0) - dt) <= 0) { this.ask = 1; if (this.quiet() && !G.pl.foot) { if (this.full && !this.data.crown) return this.finale(); if (this.summon()) return; } }
    this.amb.update(dt); if (this.raid) return this.run(this.raid, dt); if (!this.on || own.length < 2 || (S.s.i < FROM && !S.s.end)) return;
    this.data.wait -= dt; if (this.data.wait > 0 || this.sess < CALM || !this.quiet()) { this.still = 0; return; } if ((this.still = (this.still || 0) + dt) > 4) this.call(own);
  }
  /** 手上沒事才會來電 */
  quiet() { const G = this.game, S = G.story; return !G.cur && !G.book && !S.busy && !S.calling && !S.re && G.heatP < 1 && !(G.dead > 0) && !G.school.now && !G.dispatch.car && !G.stunts.live && !this.dens.cur && !G.lifts?.ride && !G.zips?.ride && !G.pl.foot?.wing && !G.meet?.talk && !G.sky?.on; }
  collect(own) { const d = own.find((q) => this.up(q)); if (!d) { this.took = null; return; } if (this.took === d) return; this.took = d; const n = this.pot(d); if (n < 20) { this.toast('這棟是你的，沒有守衛', 2600); return; } this.data.pot[d.l.key] = 0; this.game.pay(n, '地盤收入'); this.toast(`收到地盤的錢 $${n}`, 3000); this.save(); }
  /** 來電：挑離玩家近一點的，趕得回去 */
  call(own) {
    own = own.filter((d) => this.data.boss[d.kind] !== 2 || Math.random() < 0.5); if (!own.length) { this.still = 0; this.next(); return; } /* 打贏過幫主的，少來一半 */ const G = this.game, p = G.pl, d = own.slice().sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[Math.floor(Math.random() * Math.min(3, own.length))], g = d.gang[0], S = G.story; this.still = 0; delete S.s.f.turf; this.raid = { d, t: COME, st: 'call', n: 0 }; this.audio?.sfx('heat');
    S.say([`mai:${g}往${this.name(d)}去了。那棟是你的。`, `mai:大概四分鐘會到。要守就現在過去，不守就給他們，之後還能搶回來。`, { c: [['我過去。', { turf: 1 }, ['mai:上頂樓等他們。小心一點。']], ['不管它。', { turf: 0 }, ['mai:好。東西丟了還能再拿。']]], d: [{ turf: 0 }, ['mai:沒空就算了。地圖上會閃，想去隨時去。']] }]);
  }
  run(R, dt) {
    const G = this.game, D = this.dens, d = R.d, f = G.story.s.f;
    if (R.st === 'call') { if (f.turf === undefined && (G.story.busy || (R.lag = (R.lag || 0) + dt) < 1)) return; const go = f.turf === 1; delete f.turf; R.st = go ? 'go' : 'away'; R.con = new Convoy(G, d, G.story.s.end ? 3 : 2, R.t); if (!R.con.vans.length) R.con = null; if (go) { G.way = null; G.rt = G.mt = 0; } return; }
    if (R.st === 'fight') return this.fight(R, d, dt);
    if (R.st === 'go' && (G.cur || G.book)) R.st = 'away'; if (R.con && G.cur) { R.con.clear(); R.con = null; } if (R.con) { const n = R.con.step(dt); R.lost = (R.lost || 0) + n; if (n) { if (!R.con.live.length) return this.win(true); this.toast(`攔下一輛，還剩 ${R.con.live.length} 輛`, 2600); } } /* 去接別的事了 */ R.t -= dt; const P = G.gigs.thugs?.people; if (P && !this.arming && hyp(d.x - G.pl.x, d.z - G.pl.z) < 200) { const g = P.rigs.find((q) => !q.armJob); if (g) { this.arming = true; P.arm(g).finally(() => (this.arming = false)); } } /* 先把護甲做好，開打才不會卡 */
    if (this.up(d) && !G.cur && !D.cur && !G.lifts?.ride) { R.st = 'fight'; R.t = Math.min(R.t, 6); R.w = 0; if (R.con) { R.con.clear(); R.con = null; } R.off = 0; if (!d.spots) D.survey(d); D.fail = false; d.raid = true; d.alarm = true; d.state = 'on'; d.crate = null; D.cur = d; G.way = null; G.rt = G.mt = 0; return; }
    if (R.t <= 0) { const n = this.gar(d); if (n && Math.random() * 100 < ODDS[n]) { this.clean(); this.next(); this.toast(`${d.gang[0]}來搶${this.name(d)}，駐守的人自己守住了`, 4600); return; } this.lose(n ? `駐守的人沒擋住（${ODDS[n]}% 機率）` : '沒有人守'); }
  }
  /** 主線走完前一波，之後兩波 */
  get waves() { return this.game.story.s.end ? 2 : 1; }
  fight(R, d, dt) {
    const G = this.game, D = this.dens, p = G.pl; if (D.fail) { D.fail = false; return this.lose('你倒下了'); } if (D.cur !== d || G.cur) return this.lose('你離開了');
    if (!this.up(d)) { R.off += dt; R.text = `回到頂樓　${Math.max(1, Math.ceil(OFFROOF - R.off))}`; if (R.off > OFFROOF) return this.lose('你離開了頂樓'); return; } R.off = 0;
    const L = D.live(d); if (!L.length) { if (R.w >= this.waves) return this.win(); R.t -= dt; R.text = R.w ? '還有一批，準備好' : `他們快上來了　${Math.max(1, Math.ceil(R.t))}`; if (R.t <= 0) { this.wave(d, R.w++); R.t = 7; } return; }
    R.text = `打退${d.gang[0]}　剩 ${L.length}`; if ((R.k = (R.k || 0) - dt) <= 0) { R.k = 1; d.known = { x: p.x, z: p.z }; d.seenT = G.gigs.time; for (const f of L) { f.lost = 0; if (f.mode !== 'hunt') { f.mode = 'hunt'; f.plan = null; } } } /* 他們就是來找你的，不會放棄 */
  }
  /** 從離你最遠的那一側上來；沒有人可以演就派無人機。人數不超過原本據點的上限 */
  wave(d, k) {
    const G = this.game, g = G.gigs, p = G.pl, F = d.spots.slice().sort((a, b) => hyp(b[0] - p.x, b[1] - p.z) - hyp(a[0] - p.x, a[1] - p.z)), n = Math.max(1, Math.min(4, 2 + (d.lvl > 1) + k) - (this.raid?.lost || 0)), /* 半路攔掉幾輛，上來的人就少幾個 */ pt = (q) => ({ x: q[0], z: q[1], y: d.y, on: null, face: Math.atan2(p.x - q[0], p.z - q[1]) }), got = []; d.known = { x: p.x, z: p.z }; d.seenT = g.time;
    for (const q of F) { if (got.length >= n) break; if (got.some((o) => hyp(o.x - q[0], o.z - q[1]) < 2.2)) continue; const f = g.thugs.spawn(d, q, d.lvl > 2 && !got.length); if (!f) break; got.push(f); }
    const fly = got.length ? 1 + (k > 0) : 2 + d.lvl; for (let i = 0; i < fly; i++) { const q = F[Math.floor(F.length * 0.12 * i) % F.length]; got.push(g.spawn([pt(q)], { den: d, roof: true, alt: 9 })); }
    for (const f of got) Object.assign(f, { mode: 'hunt', eye: 1, lost: 0, plan: null, gun: rnd(1.4, 3) }); this.audio?.sfx('heat'); this.toast(`${d.gang[0]}上來了`, 2600);
  }
  clean() { const R = this.raid; R?.con?.clear(); const D = this.dens, d = R?.d; this.raid = null; if (d) { for (const f of D.live(d)) f.mode = 'gone'; if (D.cur === d) D.cur = null; d.raid = false; d.alarm = false; d.state = 'idle'; } this.took = d; const G = this.game; G.rt = G.mt = 0; }
  stop() { this.clean(); this.next(); }
  next() { this.data.wait = this.game.story.s.end ? rnd(900, 1200) : rnd(1500, 1800); this.save(); }
  win(road) { const d = this.raid.d, G = this.game, n = 400 + 200 * d.lvl + (road ? 200 : 0); this.clean(); this.data.lost = 0; this.next(); G.pay(n, '守住地盤'); G.addRep(15 + 5 * d.lvl); this.audio?.sfx('complete'); this.toast(road ? `車隊全部攔下，${this.name(d)}沒事　+$${n}` : `守住了${this.name(d)}　+$${n}`, 4200); G.story.say([`mai:${d.gang[0]}退了。這陣子他們應該不敢來。`]); }
  lose(why) {
    const d = this.raid.d, D = this.dens, k = d.l.key; this.clean(); D.done.delete(k); D.save(); delete this.data.pot[k]; if (this.data.gar[k]) this.data.gar[k]--; /* 駐守退一級，不歸零 */ const top = this.game.story.s.end ? TOP : 3; if (d.lvl < top) this.data.up[k] = (this.data.up[k] || 0) + 1; /* 四、五級守衛主線走完才會出現 */ this.grade(d); this.next(); this.audio?.sfx('fail');
    if (++this.data.lost >= 2) { this.data.lost = 0; this.data.wait = 2400; } this.save(); this.game.applyUpgrades(); this.toast(`${d.gang[0]}搶走了${this.name(d)}：${why}。隨時可以搶回來`, 5600);
  }
}
