// 店裡的事：誰在顧店、櫃檯能買什麼、買了有什麼用。房間本身見 rooms.js。
import { roomAt } from './rooms.js';
const hyp = Math.hypot, pick = (l) => l[Math.floor(Math.random() * l.length)];
/** ch 是地圖上的字；cook 是店員平常的動作 */
export const SHOP = {
  ramen: { what: '吃一碗 $28：體力全滿，三分鐘跑得比較快。', name: '拉麵店', ch: '麵', menu: 'cook', say: '吃一碗', price: 28, lines: ['加蛋自己拿，不收錢。……好啦，收一點。', '趁熱。涼掉就不是我煮的了。', '你吃飯的樣子，好像有人在追你。'] },
  konbini: { what: '能量飲 $15：一分半鐘跑得比較快。', name: '便利商店', ch: '超', menu: 'sell', say: '能量飲', price: 15, lines: ['要加熱嗎？飲料？……要加熱嗎？', '今天第二件九折。你只買一件。', '歡迎光臨。啊，你已經進來了。'] },
  bar: { what: '$40 買消息，把最近的記憶碎片標在地圖上。', name: '酒吧', ch: '酒', menu: 'sell', say: '買消息', price: 40, lines: [] },
  arcade: { what: '$10 玩一局小遊戲，贏了拿 $60。', name: '電玩場', ch: '玩', menu: 'sell', say: '挑戰一局', price: 10, lines: ['機台沒有作弊。是你的手慢。', '贏了有獎金，輸了有經驗。'] },
  boutique: { what: '$150 換外套，解除通緝。要先甩開警察的視線。', name: '服飾店', ch: '衣', menu: 'sell', say: '換件外套', price: 150, lines: ['這件很適合你。別人也不會覺得你眼熟。', '舊外套要留著嗎？……我幫你燒掉。'] },
  tech: { what: '解鎖晶片 $80：五分鐘內開車鎖快一倍。', name: '零件行', ch: '工', menu: 'sell', say: '解鎖晶片', price: 80, lines: ['五分鐘內，鎖都會變得很好說話。', '不要問哪裡來的，也不要問哪裡去。'] },
  clinic: { what: '安裝義體，或花 $120 治療。', name: '診所', ch: '醫', menu: 'sell', say: '義體與治療', price: 120, lines: ['幫你貼了防護凝膠，五分鐘內比較耐打。', '下次可以在受傷之前來。'] },
  laundry: { what: '$20 洗外套，通緝降一級。', name: '洗衣店', ch: '洗', menu: 'sell', say: '洗外套', price: 20, lines: ['味道洗掉了，監視器比較認不出你。', '口袋裡的東西我沒看。真的。'] },
};
export class Inside {
  /** o：game people pl foot audio E chat ui toast */
  constructor(o) { Object.assign(this, o); this.rooms = o.E.city.rooms || []; this.here = null; this.busy = false; this.t = 0; this.buff = { run: 0, tough: 0, pick: 0 }; for (const r of this.rooms) { r.staff = r.vend && { kind: 'vend', who: null, ...r.vend, menu: SHOP[r.type].menu, cover: true, room: r }; r.chairs = r.seats.map((s) => ({ kind: 'seat', who: null, ...s, room: r })); r.wait = 0; } }
  get run() { return this.buff.run > 0 ? 1.18 : 1; }
  get tough() { return this.buff.tough > 0 ? 0.6 : 1; }
  get fast() { return this.buff.pick > 0 ? 0.5 : 1; }
  get prompt() { const p = this.pl, r = this.here; if (!r?.till || !p.foot || this.busy || this.foot.job || this.foot.film || this.foot.h > 1 || hyp(r.till.x - p.x, r.till.z - p.z) > 1.35) return null; const S = SHOP[r.type]; return { t: r.type === 'clinic' ? S.say : `${S.say} $${S.price}`, k: 'shop', p: r }; }
  tell(name, text) { const c = this.chat, T = Math.max(2.8, 1.4 + text.length * 0.13); c.el.innerHTML = '<b></b><span></span>'; c.el.firstChild.textContent = name; c.el.lastChild.textContent = text; c.el.hidden = false; c.left = T; c.who = { on: true, fear: 0, x: this.pl.x, z: this.pl.z }; this.audio?.sfx?.('talk'); }
  press(r) {
    const G = this.game, F = this.foot, S = SHOP[r.type], no = (t) => { this.tell(S.name, t); return true; }, sold = (t, say) => { G.pay(-S.price, S.name); this.tell(S.name, say || pick(S.lines)); this.toast(t, 3200); return true; };
    if (r.type === 'clinic' && this.ui?.openMenu) { this.ui.openMenu('ware'); return true; }
    if (G.data.money < S.price) return no('錢不夠。沒關係，看看不用錢。'); if (r.wait > 0) return no('先讓我收拾一下，等等再來。');
    const hot = G.heatP >= 1, job = G.cur && (G.cur.m.type === 'chase' || G.cur.hot || G.cur.walk), seen = hot && G.lost < 2; if ((r.type === 'boutique' || r.type === 'laundry')) { if (!hot) return no(r.type === 'laundry' ? '你的外套很乾淨啊。沒有人在找你吧？' : '你這件還很新。等有人認得你的時候再來。'); if (seen) return no('外面的警察正看著你走進來。先甩掉他們。'); if (job) return no('你身上有工作吧？做完再換。'); }
    switch (r.type) {
      case 'ramen': F.hp = 1; this.buff.run = 180; return sold('體力全滿，三分鐘內跑得比較快');
      case 'konbini': this.buff.run = Math.max(this.buff.run, 90); return sold('一分半鐘內跑得比較快');
      case 'clinic': F.hp = 1; this.buff.tough = 300; return sold('體力全滿，五分鐘內受到的傷害減少四成');
      case 'tech': this.buff.pick = 300; return sold('五分鐘內解鎖車輛的時間減半');
      case 'boutique': G.standDown(false); return sold('警方失去你的特徵，通緝解除');
      case 'laundry': G.setHeat(G.heatP - 1); return sold('通緝降低一級');
      case 'bar': { const p = this.pl, q = G.shards.list.filter((s) => !s.got).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; if (!q) return no('我知道的都講完了。這杯我請。'); if (!G.setWaypoint(q.x, q.z)) return no('你在趕工作吧。忙完再來，消息不會跑。'); r.wait = 5; return sold('已在地圖標出最近的記憶碎片', '有人在高的地方留了東西，我幫你標在地圖上。別說是我講的。'); }
      case 'arcade': if (!this.ui?.breach) return no('機台在維修。'); this.busy = true; G.pay(-S.price, S.name); this.ui.breach({ title: '街機挑戰', level: 2, ease: 1, done: (ok) => { this.busy = false; r.wait = 45; if (ok) { G.pay(60, '街機獎金'); this.tell(S.name, '……你真的會玩。獎金拿去。'); } else this.tell(S.name, pick(S.lines)); } }); return true;
    } return true;
  }
  /** 義體分頁上的「治療」 */
  heal() { const G = this.game, S = SHOP.clinic; if (this.here?.type !== 'clinic') return this.toast('要到診所才能治療', 2200); if (G.data.money < S.price) return this.toast('餘額不足', 2000); this.foot.hp = 1; this.buff.tough = 300; G.pay(-S.price, S.name); this.toast('體力全滿，五分鐘內受到的傷害減少四成', 3200); }
  /** 店員和幾個客人：玩家走到附近時，把看不見的路人叫來補上 */
  crew(r) {
    const P = this.people; if (!P?.ready || !P.places) return; const put = (s) => { if (!s || (s.who?.on && s.who.at === s)) return; const p = this.pl, far = P.list.filter((q) => !q.at?.room && !q.pal && !q.cross && (!q.on || (hyp(q.x - p.x, q.z - p.z) > 26 && !P.sees(q.x, q.z)))), q = far.find((o) => !o.on) || far[0]; if (!q) return; P.drop(q); P.settle(q, s, 1e6); P.snap(q, s.x, s.z); q.wild = true; q.umb = false; q.mode = 'stand'; q.y = 0.165; Object.assign(q, { on: true, fresh: true, v: 0, fear: 0, cross: null, wait: 0, f: 1, plan: undefined, L: q.l }); q.clip = q.clip2 = q.act; q.tk = q.text; q.armC = q.arm; q.armK = q.arm ? 1 : 0; };
    put(r.staff); r.crowd ??= 1 + Math.floor(Math.random() * 3); let n = r.chairs.filter((s) => s.who?.on && s.who.at === s).length; for (let i = 0; i < r.chairs.length && n < r.crowd; i++) { const s = r.chairs[(i * 2 + (r.crowd & 1)) % r.chairs.length]; if (s.who?.on && s.who.at === s) continue; put(s); n++; }
  }
  update(dt) {
    const p = this.pl, b = this.buff; for (const k in b) if (b[k] > 0) b[k] -= dt; if (this.here) this.here.wait -= dt;
    if ((this.t -= dt) > 0) return; this.t = 0.25; let near = null, nd = 1e9; for (const r of this.rooms) { const d = hyp(r.x - p.x, r.z - p.z); if (d < nd) { nd = d; near = r; } }
    this.near = near; if (near) this.E.U.uIn.value.set(near.x0, near.x1, near.z0, near.z1); const low = Math.abs(p.y) < 1.5, h = low && p.foot && near && roomAt([near], p.x, p.z) ? near : null; if (h !== this.here) { this.here = h; if (h) this.toast(SHOP[h.type].name, 1600); } if (near && nd < 42 && low) this.crew(near);
  }
}
