// 當面談：有些委託不是接了就出發，中間人會站在起點旁邊的人行道上等，停好車走過去聊完才開始；有些貨是親手交給路口那個人。
// 只管「誰、站哪裡、什麼時候說話」。人由 people.js 畫，台詞走 story.js 的對話，鏡頭借用 foot.js 的步行視角。
import { P, halfW } from './city.js';
import { CLIENTS, SIDE } from './side.js';
import { HOMES, GIFTS } from './homes.js';

const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const NEAR = 2.9, SHOW = 135, GONE = 85, GIFT = 500; // 可以開口的距離、多近才放人出來、談完後多遠才收走
/** 人物的長相 */
const LOOKS = { lu: { rig: 'lu' }, luo: { rig: 'luo' }, mai: { rig: 'mai' }, po: { rig: 'po' }, ke: { rig: 'ke' }, hui: { rig: 'm5' }, man: { rig: 'm3' }, dj: { rig: 'm1', gear: 8 }, fox: { rig: 'f2' }, hua: { rig: 'f4', gear: 1 }, chuan: { rig: 'm4' }, tao: { rig: 'po', seed: 0.09, size: 0.97 }, holt: { rig: 'luo', seed: 0.62, gear: 1, size: 1.02 } }; // 陶媽媽、霍蘭借鐵婆、洛叔的模型，換主色與配件
const NAMES = { mai: '麥姨', fox: '緋狐', hua: '阿樺', chuan: '阿川', tao: '陶媽媽', holt: '霍蘭' }, name = (w) => NAMES[w] || CLIENTS[w]?.name || '聯絡人';

/** 支線：hi 是電話裡的那一句，原本的來電內容改成當面說 */
const SIDES = {
  d1: ['lu', ['lu:有碗麵要你送。電話裡講不清楚，我在路邊等你，下車聊兩句。']],
  d4: ['ke', ['ke:有件東西不方便在電話上講。來找我，我站在路邊，手很冰的那個。']],
  d7: ['hui', ['hui:這單當面講。我在路邊，戴帽子的那個。不要按喇叭。']],
  d8: ['man', ['man:您、您好！我會在路邊等您。我有穿制服，應該……應該看得出來。']],
  d9: ['man', ['man:您好，我在停車場外面等您。我不敢進去，所以很好找。']],
  r1: ['dj', ['dj:想跑比賽？先讓我看看你的臉！起跑線旁邊，最吵的那個就是我！']],
  r5: ['dj', ['dj:這場我想當面跟你說。我在起跑線旁邊，今天沒帶麥克風。']],
  r8: ['po', ['po:我在路邊等你。快一點，我有一張很了不起的卡片要給你看。']],
  c3: ['luo', ['luo:這次不能用頻道講。我在路邊，旁邊沒有別人。']],
  w1: ['lu', ['lu:過來一下，我在夜市外面。走過來就好，小聲一點。']],
  w5: ['luo', ['luo:下去之前，先來見我一面。有些事我想看著人講。']],
  w7: ['po', ['po:到擱淺灣找我。我站在看得到摩天輪的地方。']],
};
/** 主線：來電照舊，起點多一段當面說的話 */
const MAIN = {
  s5: ['fox', ['fox:你停車停得很正。她永遠停歪的，說直線要留給賽道。', { c: [['她是什麼樣的人？', {}, ['fox:很吵。笑起來整個車庫都聽得到。', 'fox:……跑完再說。現在講，我會開不好。']], ['我不是來聊天的。', {}, ['fox:好。她也討厭賽前聊天。']]], d: [{}, ['fox:不講話。行，省油。']] }, 'fox:上車吧。我在你旁邊那一格。']],
  n3: ['mai', ['mai:信封在這裡。……很輕，對，就是這麼輕。', 'mai:你吃飯了沒有？等一下回來，我煮湯。', { c: [['妳今天怪怪的。', {}, ['mai:天氣的關係。', 'mai:……快去吧。']], ['好，留一碗給我。', {}, ['mai:……留。一定留。']]], d: [{}, ['mai:不要這樣看我。快去。']] }]],
  s8: ['hua', ['hua:這個給你，貼在車頂。監視器會以為你是一台垃圾車。', 'hua:效果大概六分鐘。我只測過四分鐘，後面兩分鐘是信心。', { c: [['你不一起來？', {}, ['hua:我在那裡上過班，門口的警衛會跟我打招呼。', 'hua:那樣更糟。']], ['六分鐘夠了。', {}, ['hua:你每次這樣講，我都會先把茶泡好。']]], d: [{}, ['hua:……好，我把茶泡好等你。']] }]],
  n9: ['fox', ['fox:我把步驟寫在手上了。你看，寫到手腕。', 'ye:狐狸，字還是這麼醜。', 'fox:……她看得到？', 'ye:車頂有鏡頭。我一直都看得到。', 'fox:那我剛剛在那邊練了十分鐘的表情……算了，上車。']],
  n10: ['hua', ['hua:中繼器三個，便當一個。左邊這袋是中繼器。', 'hua:……還是右邊。你等我一下。', 'hua:好，確定了，這袋。她現在沒在聽，我把麥克風關了。']],
};
/** 交貨對象：任務 → 第幾個點 → 誰 */
const DROPS = { s1: { 1: 'mai' }, s2: { 0: 'hua' }, d2: { 0: { rig: 'f3' } }, d3: { 0: { rig: 'm2' }, 1: { rig: 'f1' } }, d5: { 1: { rig: 'f3' } }, d6: { 4: { rig: 'f5' } } };

export class Meet {
  constructor(game) { this.g = game; this.met = new Set(); this.id = null; this.talk = false; this.actor = null; this.bye = []; this.drop = null; this.home = this.with = null; this.k = 0; this.late = 0; this.heard = {}; }
  /** main.js 接上：people foot tr */
  link(o) { Object.assign(this, o); }
  spec(id) { return SIDES[id] || MAIN[id] || null; }
  /** 這個任務現在還需要先見面嗎；看過劇情或這次已經談過就不用 */
  want(id) { return !!id && !!this.spec(id) && !!this.people && !this.met.has(id) && this.g.story.s.f['x_' + id] !== 1; }
  /** 支線接案時電話裡說的話；null 代表照舊在電話裡全部講完 */
  hi(id) { return SIDES[id] && this.want(id) ? SIDES[id][1] : null; }
  nick(w) { return name(w); }
  name(id) { return name(this.spec(id)?.[0]); }

  // ---------- 平常待的地方 ----------
  /** 認識而且現在不在別處的人：[{ id, name, col, x, z }]，地圖與人脈頁用 */
  get homes() { const f = this.g.story.s.f, busy = this.away; return Object.entries(HOMES).filter(([k, h]) => !busy.includes(k) && (!h.know || h.know(f))).map(([id, h]) => { const [i, j] = this.g.node(h.at); return { id, name: name(id), x: i * P, z: j * P }; }); }
  /** 正在別的地方等你的人，不會同時出現在自己的地盤 */
  get away() { return [this.id && this.spec(this.id)?.[0], this.g.beats.guest?.who, this.g.cur?.beat && this.g.cur.m.beats[0].who, this.drop?.who, ...this.bye.map((b) => b.who)]; }
  chat(id) {
    const g = this.g, f = g.story.s.f; if (GIFTS[id] && g.rep.friend(id) && !f['g_' + id]) { f['g_' + id] = 1; g.pay(GIFT, `${name(id)}給的`); return GIFTS[id]; }
    const L = HOMES[id].talk.map((t, i) => [i, t]).filter(([, t]) => !t[0] || t[0](f, g)), H = (this.heard[id] ||= []), t = L.find(([i]) => !H.includes(i)) || L.sort((a, b) => H.indexOf(a[0]) - H.indexOf(b[0]))[0]; this.heard[id] = [...H.filter((i) => i !== t[0]), t[0]]; return t[1][1];
  }
  // ---------- 站的位置 ----------
  free(x, z) { const T = this.people, r = 0.42; if (T.obs ? T.blocked(x, z, r) : this.g.solids.inside(x, z, r)) return false; return ![...this.g.tr.parked, ...(this.g.tr.loose || [])].some((c) => Math.abs(c.x - x) < 6 && Math.abs(c.z - z) < 6 && hyp(c.x - x, c.z - z) < 2.6); }
  /** 起點那一側的人行道 */
  curb(m) {
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), ax = Math.abs(s) > 0.7, k = Math.round((ax ? m.z : m.x) / P), sx = -c, sz = s, W = halfW(k); for (const out of [1.5, 2.2, 2.9, 1.1]) for (const t of [5, 7, 3, 9, 1, 11, -2, 14, -5, -8, 17]) {
      const x = (ax ? m.x : k * P) + sx * (W + out) + s * t, z = (ax ? k * P : m.z) + sz * (W + out) + c * t; if (this.free(x, z) && this.free(x - sx * 1.5, z - sz * 1.5)) return { x, z, yaw: Math.atan2(-sx, -sz) }; }
    return null;
  }
  /** 路口的轉角：離玩家最近、站得下的那一個 */
  corner(q, fix) {
    const i = Math.round(q.x / P), j = Math.round(q.z / P), p = fix ? { x: q.x + 9, z: q.z + 7 } : this.g.pl, L = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const o of [1.4, 2.1, 3]) { const x = i * P + a * (halfW(i) + o), z = j * P + b * (halfW(j) + o); if (this.free(x, z)) L.push([hyp(x - p.x, z - p.z) + o * 6, x, z]); }
    if (!L.length) return null; L.sort((a, b) => a[0] - b[0]); return { x: L[0][1], z: L[0][2], yaw: Math.atan2(q.x - L[0][1], q.z - L[0][2]) };
  }
  put(key, who, at) { const L = typeof who === 'string' ? LOOKS[who] : who; return { key, who: typeof who === 'string' ? who : null, at, o: { id: key, act: 'wait', gear: 0, size: 1, ...L, ...at } }; }
  live(a) { const p = a && this.people.actor(a.o); if (p) { a.p = p; p.face = this.near(a) < 14; } return p; }
  near(a) { const p = this.g.pl; return hyp(a.at.x - p.x, a.at.z - p.z); }
  leave(a) { if (a && !this.bye.includes(a)) this.bye.push(a); }
  act(a, n) { if (a?.p && a.p.act !== n && this.people.C?.clips[a.p.g + n]) a.p.act = n; }

  // ---------- 互動 ----------
  get prompt() { if (this.talk || !this.g.pl.foot || this.g.heatP >= 1) return null; const e = this.g.beats.prompt; if (e) return { t: '交談', k: 'meet', a: e }; const a = this.actor, h = this.home; if (a?.p && this.want(this.id) && this.near(a) < NEAR) return { t: '交談', k: 'meet', a }; return h?.p && !this.g.cur && this.near(h) < NEAR ? { t: '交談', k: 'meet', a: h } : null; }
  press() {
    if (this.talk) { this.g.story.skip(); return true; } const q = this.prompt; if (!q) return false; const S = this.g.story, id = this.id; this.with = q.a; S.cut(); S.say(q.a === this.g.beats.guest ? this.g.beats.lines : q.a === this.home ? this.chat(q.a.who) : SIDES[id] ? SIDE[id].call : MAIN[id][1]); S.next(); this.talk = true; return true;
  }
  stop(done) {
    const w = this.with; this.talk = false; this.with = null; this.foot.talk = false; const id = this.id, a = this.actor; if (!done) { this.g.story.cut(); return; } if (w === this.g.beats.guest) { this.act(w, 'wait'); this.g.beats.spoke(true); return; } if (w === this.home) { this.act(w, 'wait'); return; } this.met.add(id); this.act(a, 'wave'); setTimeout(() => this.act(a, 'wait'), 2600); this.leave(a); this.actor = null;
    const m = this.g.missions.find((q) => q.id === id); if (m?.type === 'walk' && !m.go) this.g.begin(id); // 走路就能到的任務，談完直接開始
  }
  /** 閒站著的人不要擠在談話的地方 */
  room(at) { const T = this.people, p = this.g.pl; for (const q of T.list) { if (!q.on || hyp(q.x - at.x, q.z - at.z) > 4.6) continue; if (hyp(q.x - p.x, q.z - p.z) > 26 && !T.sees(q.x, q.z)) q.on = false; else if (q.mode === 'stand' && !q.wild) T.leave(q); } }
  clear() { if (this.talk && this.with !== this.home) { this.talk = false; this.with = null; this.foot.talk = false; } this.leave(this.actor); this.leave(this.drop); this.actor = this.drop = null; this.id = null; this.late = 0; }

  // ---------- 每幀 ----------
  update(dt) {
    if (!this.people) return; const g = this.g, p = g.pl, S = g.story, go = g.book || g.lead?.id, id = !g.cur && this.want(go) ? go : null; if (id !== this.id && !this.talk) { this.leave(this.actor); this.actor = null; this.id = id; this.late = 0; }
    // 起點的中間人
    if (this.id && !this.talk) {
      const m = g.missions.find((q) => q.id === this.id), d = m ? hyp(m.x - p.x, m.z - p.z) : 1e9; if (m && !this.actor && d < SHOW) { const at = this.curb(m); if (at) { this.bye = this.bye.filter((b) => b.key !== 'meet' || (this.people.fire('meet'), false)); this.actor = this.put('meet', this.spec(this.id)[0], at); } else this.late = 99; }
      if (this.actor) { this.live(this.actor); if ((this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.6; this.room(this.actor.at); } this.act(this.actor, d < 30 && d > 9 && !p.foot ? 'wave' : 'wait'); }
      if (d < 40 && !this.actor?.p && (this.late += dt) > 9) { const L = SIDES[this.id]; this.met.add(this.id); if (L) S.say(SIDE[this.id].call); } // 人物載不到：改回電話說完
    }
    if (this.talk) { if (!p.foot || g.heatP >= 1 || g.dead > 0 || !this.with?.p) this.stop(false); else if (!S.busy) this.stop(true); else this.frame(dt); }
    this.k = damp(this.k, this.talk ? 1 : 0, 5, dt); if (this.foot) { this.foot.talk = this.talk; this.foot.lean = this.k * 27; }
    if (this.E) { const K = this.E.U.uKey.value; if (this.talk && this.with?.p) { const a = this.with.p, s = Math.sin(p.yaw), q = Math.cos(p.yaw); K.set(a.x - s * 0.75 + q * 0.55, (a.y || 0) + 2.05, a.z - q * 0.75 - s * 0.55, this.k * 0.62); } else K.w = this.k * 0.62; }
    // 等著收貨的人
    const c = g.cur, w = c && !c.open && DROPS[c.m.id]?.[c.i], q = w && c.pts[c.i]; if (this.drop && this.drop.n !== (c ? c.m.id + c.i : '')) { this.leave(this.drop); this.drop = null; }
    if (w && q && !q.w && !this.drop && hyp(q.x - p.x, q.z - p.z) < SHOW) { const at = this.corner(q); if (at) { this.people.fire('drop'); this.bye = this.bye.filter((b) => b.key !== 'drop'); this.drop = this.put('drop', w, at); this.drop.n = c.m.id + c.i; } }
    if (this.drop) { this.live(this.drop); const d = this.near(this.drop); this.act(this.drop, d < 42 && d > 16 ? 'wave' : 'wait'); }
    // 待在自己地盤的人
    if (this.with !== this.home || !this.home) {
      if (this.home && (this.near(this.home) > SHOW + 25 || this.away.includes(this.home.who))) { this.people.fire('home'); this.home = null; }
      if (!this.home && !(this.ht > 0)) { this.ht = 0.5; const h = this.homes.find((q) => hyp(q.x - p.x, q.z - p.z) < SHOW), at = h && !(Math.abs(p.y || 0) > 3) && this.corner(h, true); if (at) this.home = this.put('home', h.id, at); } else this.ht -= dt;
    }
    if (this.home) { this.live(this.home); if (this.near(this.home) < 40 && !(this.hr > 0)) { this.hr = 0.8; this.room(this.home.at); } else this.hr -= dt; if (!this.talk) this.act(this.home, 'wait'); }
    for (const a of [this.actor, this.home, this.drop, this.g.beats.guest, ...this.bye]) if (a?.p && a.who) { const on = S.line?.who === a.who; if (on) { a.on = true; this.act(a, 'talk'); } else if (a.on) { a.on = false; this.act(a, this.talk ? 'listen' : 'wait'); } else if (this.talk && a === this.with) this.act(a, 'listen'); }
    this.bye = this.bye.filter((a) => { if (this.near(a) < GONE) return true; this.people.fire(a.key); return false; });
  }
  /** 談話時：站到對方面前，視線慢慢轉過去 */
  frame(dt) {
    const a = this.with, p = this.g.pl, f = this.foot, h = this.people.head?.(a.key) || [a.p.x, (a.p.y || 0) + 1.62, a.p.z]; let dx = p.x - a.p.x, dz = p.z - a.p.z, d = hyp(dx, dz) || 1e-3; const want = clamp(d, 1.35, 1.6), k = 1 - Math.exp(-4 * dt), nx = p.x + dx / d * (want - d) * k, nz = p.z + dz / d * (want - d) * k; if (!this.g.solids.inside(nx, nz, 0.3)) { p.x = nx; p.z = nz; } p.vx = p.vz = 0;
    dx = h[0] - p.x; dz = h[2] - p.z; d = hyp(dx, dz); const yaw = Math.atan2(dx, dz), e = Math.atan2(h[1] - 0.05 - (p.y + (f.h || 0) + f.eye), d), q = 1 - Math.exp(-5.5 * dt); p.yaw += wrap(yaw - p.yaw) * q; f.e += (clamp(e, -0.6, 0.6) - f.e) * q;
  }
}
