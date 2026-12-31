// 主線帶出玩法：新玩家玩到第幾段才在地圖上亮起什麼、第一次碰到才教的操作，以及兩段主線之間的順路小事。
// 只管新存檔（story.s.g = 2；1 是前半剛上線時、第 7 段後就全開的存檔）；舊存檔一律全開、不教。藏的是圖示和提示，功能本身隨時都能用。
import { ZIPS } from './zips.js';
import { PADS } from './heli.js';
import { P, halfW } from './city.js';
/** 天橋的目標：走路時先指到最近的樓梯口，不要指在橋下的馬路中央 */
const stair = (g, d) => { if (!d.node) return null; const p = g.pl, w = halfW(Math.round((d.ax ? d.z : d.x) / P)) + 3.45; return [-1, 1].map((e) => (d.ax ? { x: d.x + 12.4, z: d.z + e * w } : { x: d.x + e * w, z: d.z + 12.4 })).filter((q) => !g.solids.inside(q.x, q.z, 0.42)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; };
/** 完成幾段主線後打開。沒列到的一開始就有 */
export const OPEN = { news: 1, delivery: 4, chase: 4, job: 4, dispatch: 4, race: 5, stunt: 5, drift: 6, den: 7, shop: 7, street: 7, walk: 8, who: 8, shard: 9, top: 10, zip: 11, heli: 16 };
/** 預設關著的圖層，介紹到的時候幫忙打開一次 */
const LIT = ['shard', 'top', 'zip'];
const hyp = Math.hypot;
/** 完成第幾段的結算卡片要寫什麼 */
const ADDS = { 2: '阿樺要送你一次免費改裝', 4: '地圖上多了委託：送貨和擺脫警察', 5: '地圖上多了競速，路上的街頭挑戰也開始計分', 6: '地圖上多了甩尾委託', 7: '地圖上多了幫派據點，店家的圖示也可以自己打開', 8: '地圖上多了步行委託', 9: '地圖上多了記憶碎片', 10: '地圖上多了有電梯的觀景大樓', 11: '地圖上多了滑索', 14: '柯醫師補貼你下一次裝義體 $2,500', 16: '地圖上多了直升機，整張地圖都打開了' };
/** 順路小事：完成第 at 段之後、下一通電話之前。做完、跳過或失敗一次就往下走，不會卡住主線 */
const ERRANDS = [
  { id: 'up', at: 2, name: '阿樺的見面禮', max: 75, say: ['hua:等一下，第一次改裝算我的。', 'hua:你挑一樣，我現在就幫你裝。'], bye: [] },
  { id: 'den', at: 5, name: '麥姨的箱子', say: ['mai:幫我拿一個箱子，有人把它搬到頂樓去了，還派了人看守。', 'mai:蹲低一點，別浪費時間跟他們講道理。'], done: ['mai:箱子收到了，裡面是茶葉。你別笑，那很貴的。', 'mai:那棟頂樓現在是你的了，記得常常上去收錢。他們要是想搬回去，我會打給你。'], bye: ['mai:算了，那個箱子又不會自己跑掉。'] },
  { id: 'hack', at: 9, name: '天橋上的訊號', say: ['ye:附近的天橋上有個訊號一直斷斷續續的，聽起來跟我很像。', 'ye:你幫我上去看看好嗎？從樓梯上去，駭進那個節點就行了。'], done: ['ye:原來是別人。對方把自己切成好多片，全藏在高的地方。', 'ye:剩下的碎片，你有空就順便撿一撿吧。'], bye: ['ye:沒關係，它在那裡很久了，晚一點再去也行。'],
    pick: (g) => near(g.shards?.list.filter((q) => q.node && !q.got), g), ok: (g, d) => d.got, text: (g, d, far) => far ? '開到有訊號的天橋' : !g.pl.foot ? '下車，走樓梯上天橋' : '從人行道的樓梯上天橋，駭入節點' },
  { id: 'top', at: 10, name: '換個高度', say: ['fox:你在地上被追夠了吧？附近有棟樓，電梯可以直達屋頂。', 'fox:上去之後直接往下跳，你外套裡有滑翔翼。'], done: ['fox:你居然沒尖叫，我第一次跳的時候叫到整條街都聽見。'], bye: ['fox:怕高就直說，我又不會笑你。好吧，我會。'],
    pick: (g) => near(g.lifts?.list.filter((l) => l.y1 > 50 && plain(g, l)), g), ok: (g) => !!g.pl.foot?.wing, text: (g, d, far) => up(g, d) ? '從屋頂跳下去，在空中張開滑翔翼' : climb(g, far) },
  { id: 'zip', at: 11, name: '維修工的捷徑', say: ['hua:進總部之前，你先把退路練熟。屋頂之間有滑索，是維修工人拉的。', 'hua:你挑一條滑滑看。萬一要跑，它比樓梯快多了。'], done: ['hua:你的手還好嗎？那條線很燙，我忘了提醒你戴手套。對不起。'], bye: ['hua:好吧，你先休息。滑索一直都在那裡。'],
    pick: (g) => near(g.lifts?.list.filter((l) => plain(g, l) && ZIPS.some((q) => hooked(q, l))), g), ok: (g) => !!g.zips?.ride, text: (g, d, far) => up(g, d) ? '找到發青光的柱子，抓住滑索' : climb(g, far) },
  { id: 'ware', at: 14, name: '預防醫學', say: ['ke:我是柯醫師。你最近受的傷，我這裡都有紀錄。', 'ke:你來診所裝個義體，這次我補貼你兩千五百塊。這叫預防醫學，我可沒有在推銷。'], done: ['ke:零件有保固，你沒有。開車小心點。'], bye: ['ke:不急，補貼我幫你留著。反正你還會再受傷。'],
    pick: (g) => (g.ware && !g.ware.own.size ? near(g.ware.E?.city.rooms.filter((r) => r.type === 'clinic').map((r) => r.door), g) : null), ok: (g) => g.ware.own.size > 0, text: (g, d, far) => g.ware.here ? '走到櫃台打開義體清單，選一個安裝' : far ? '開到診所' : g.pl.foot ? '走進診所' : '下車，走進診所' },
  { id: 'heli', at: 16, name: '借來的天空', say: ['mai:警察這次丟臉丟大了，接下來路上會很擠。', 'mai:停機坪有一架直升機，我跟看門的講好了。你去飛一圈，先認認路。'], done: ['mai:看門的問你有沒有駕照。我說有，他沒問是哪一種。'], bye: ['mai:那你先開車吧，我叫他把直升機留著。'],
    pick: (g) => (g.sky ? near(PADS.map(([x, z]) => ({ x, z })), g) : null), ok: (g) => g.sky.up && g.sky.alt > 25, text: (g, d, far) => g.sky.on ? '升到半空中' : far ? '開到停機坪' : g.pl.foot ? '走到直升機旁登機' : '下車，走到直升機旁登機' },
];
const near = (L, g) => (L || []).slice().sort((a, b) => hyp(a.x - g.pl.x, a.z - g.pl.z) - hyp(b.x - g.pl.x, b.z - g.pl.z))[0] || null, feet = (g) => g.pl.y + (g.pl.foot?.h || 0);
/** 不是據點的電梯；人在這棟的屋頂上；滑索的一頭就在這棟屋頂 */
const plain = (g, l) => !g.dens?.list.some((d) => d.l === l), up = (g, l) => !!g.pl.foot && Math.abs(feet(g) - l.y1) < 3 && hyp(l.x - g.pl.x, l.z - g.pl.z) < 30, hooked = (q, l) => [0, 3].some((e) => Math.abs(q[e + 1] - 3.3 - l.y1) < 1.6 && hyp(q[e] - l.x, q[e + 2] - l.z) < 17);
const climb = (g, far) => far ? '開到那棟大樓' : g.lifts.ride ? '電梯上升中' : g.pl.foot ? '走進發光的電梯，上屋頂' : '下車，走進發光的電梯';
/** 第一次碰到才教：when 出現、done 學會；{X} 會畫成按鍵。kb／pad／touch 沒寫的用 all */
const TIPS = [
  { id: 'drive', max: 60, when: (g, i) => i === 0 && !g.pl.foot, done: (g) => g.pl.speed > 12, kb: '{W} 加速　{A} {D} 轉向　{S} 煞車', pad: '{RT} 加速　{LS} 轉向　{LT} 煞車', touch: '右下「油門」加速，左下滑桿轉向' },
  { id: 'gas', max: 30, when: (g, i) => i === 0 && g.cur?.m.id === 's1' && g.cur.t > 12 && g.pl.speed > 9 && !g.story.choice, done: (g) => g.pl.boosting > 0.3, kb: '直路上按住 {Shift} 噴氮氣', pad: '直路上按住 {LB} 噴氮氣', touch: '直路上按住「氮氣」衝刺' },
  { id: 'cops', max: 90, when: (g, i) => i === 1 && g.heatP >= 1 && g.cur, done: (g) => g.heatP < 1, all: '甩掉警察：拉開距離、轉進別條路，看不到你就會開始倒數' },
  { id: 'burn', max: 60, when: (g, i) => g.beats.step?.on === 'burn' && !g.story.choice, done: () => false, kb: '按 {F} 會自動停車。上面黃底的目標滑進框時按 {空白鍵}', pad: '按 {B} 會自動停車。上面黃底的目標滑進框時按 {A}', touch: '點右側的「燒掉追蹤器」會自動停車。上面黃底的目標滑進框時點一下' },
  { id: 'guns', max: 40, when: (g, i) => (g.beats.step?.on === 'wreck' || (i >= 1 && g.heatP >= 2 && !g.pl.foot && !g.pl.hold)) && !g.story.choice, done: (g) => (g.beats.crew || []).some((c) => c.wreck), kb: '滑鼠指向敵人，按住開火；{T} 發射飛彈', pad: '鏡頭對準敵人，按住 {RB} 開火；{L3} 發射飛彈', touch: '按住「射擊」拖動瞄準，框變紅就打得到' },
  { id: 'jobs', max: 25, when: (g, i) => i === 4 && !g.cur && !g.story.busy, done: (g) => !!(g.book || g.cur), kb: '想賺錢就按 {Tab} 開地圖，點黃色圖示接委託', pad: '想賺錢就按 {VIEW} 開地圖，選黃色圖示接委託', touch: '想賺錢就點小地圖，再點黃色圖示接委託' },
  { id: 'drift', max: 40, when: (g) => g.cur?.m.id === 's6' && !g.cur.count, done: (g) => g.dr.cur > 350, kb: '按著 {W}，打方向再點一下 {空白鍵} 甩尾', pad: '踩著 {RT}、推方向，再點一下 {LT} 甩尾', touch: '按著「油門」、打方向，再點一下「甩尾」' },
  { id: 'sneak', max: 30, when: (g) => !!g.pl.foot && !!g.dens?.cur && !g.dens.cur.raid, done: (g) => g.dens?.cur?.state === 'run', kb: '按 {C} 蹲下，從背後靠近按 {F} 放倒；被發現就躲到掩體後', pad: '按一下 {L3} 蹲下，從背後靠近按 {B} 放倒；被發現就躲到掩體後', touch: '點「蹲下」，從背後靠近再點右側按鈕放倒；被發現就躲到掩體後' },
  { id: 'wing', max: 40, when: (g, i) => (i >= 10 || g.beats.leap) && !!g.pl.foot && !g.pl.foot.film && (g.beats.leap || !g.dens?.cur) && !g.lifts?.ride && !g.zips?.ride && feet(g) > 30, done: (g) => !!g.pl.foot?.wing, kb: '按 {空白鍵} 往外跳，空中再按一次張開滑翔翼，{Shift} 衝刺', pad: '按 {A} 往外跳，空中再按一次張開滑翔翼，{RB} 衝刺', touch: '點「跳」往外跳，空中再點一次張開滑翔翼' },
  { id: 'fly', max: 40, when: (g) => !!g.sky?.on, done: (g) => g.sky.up && g.sky.alt > 25, kb: '按住 {空白鍵} 升高　{Shift} 下降　{W} {S} 前後　{A} {D} 轉向', pad: '{RT} 升高　{LT} 下降　{LS} 前後與轉向', touch: '按住「上升」離地，按「油門」前進，左下滑桿轉向' },
  { id: 'walk', max: 14, when: (g) => !!g.pl.foot && !g.pl.foot.film, done: () => false, kb: '{W} {A} {S} {D} 走路　{Shift} 快跑　{空白鍵} 跳　{F} 上車或動手', pad: '{LS} 走路　{RB} 快跑　{A} 跳　{B} 上車或動手', touch: '左下搖桿走路，推到底是快跑，右側按鈕動手' },
];

export class School {
  constructor(g) { this.g = g; this.tip = null; this.t = 0; this.et = 0; }
  get s() { return this.g.story?.s; }
  get on() { return !!this.s?.g; }
  /** 這種東西亮了沒 */
  open(k) { return !this.on || (this.s.g === 1 && this.s.i >= 7) || this.s.i >= (OPEN[k] || 0); }
  /** 結算卡片下面那句；d 是剛完成的任務，這時候主線還沒往前推 */
  adds(d) { return this.on && (this.s.g > 1 || this.s.i < 7 || this.s.i === 12) && !this.g.story.re && d.id === this.g.story.step?.id ? ADDS[this.s.i + 1] || '' : ''; }
  /** 主線完成一段之後（story 呼叫） */
  passed() { if (!this.on) return; this.et = 0; const n = this.s.i, lit = LIT.filter((k) => OPEN[k] === n); if (lit.length) this.g.emit('lit', { ids: lit }); if (n === 13) this.s.f.vouch = 1; const e = this.errand; if (!e) return; if (e.id === 'up') { this.s.f.gift = 1; this.g.applyUpgrades(); } this.g.story.say(e.say); }

  // ---------- 順路小事 ----------
  /** 現在該做的順路小事（不管手上有沒有別的事） */
  get errand() { const s = this.s; if (!this.on || this.g.story.live) return null; const e = ERRANDS.find((q) => q.at === s.i); return e && !s.f['e_' + e.id] && (e.pick ? this.goal(e) : e.id !== 'den' || this.den) ? e : null; }
  /** 這件事的地點：第一次問的時候挑離玩家最近的，之後不換 */
  goal(e) { if (this.at?.id === e.id) return this.at.d; const d = e.pick(this.g); if (d) this.at = { id: e.id, d }; return d; }
  /** 麥姨的箱子在哪：第五段終點附近最簡單的據點 */
  get den() { const D = this.g.dens; if (!D) return null; if (this.box && !D.cleared(this.box)) return this.box; const q = this.g.story.steps[4].pts.at(-1); return (this.box = D.list.filter((d) => d.lvl === 1 && !D.cleared(d)).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0] || null); }
  /** 任務列要顯示的：名稱、目標、要去哪 */
  get now() {
    const g = this.g, e = !g.cur && !g.book && !g.way && g.heatP < 1 && !(g.dead > 0) && !g.story.busy && this.errand; if (!e) return null; if (e.id === 'up') return { id: 'e:up', name: e.name, text: '打開選單的「改裝」，免費升級一項', at: null };
    if (e.pick) { const d = this.goal(e), p = g.pl, far = this.off = hyp(d.x - p.x, d.z - p.z) > (this.off ? 42 : 62); /* 進出留一段，文字才不會跳來跳去 */ return { id: 'e:' + e.id, name: e.name, at: up(g, d) || g.sky?.on || g.ware?.here ? null : (!far && p.foot && stair(g, d)) || { x: d.x, z: d.z }, text: e.text(g, d, far) }; }
    const d = this.den, p = g.pl, near = this.close = Math.hypot(d.x - p.x, d.z - p.z) < (this.close ? 62 : 42), on = g.dens.cur === d; return { id: 'e:den', name: e.name, at: on ? null : { x: d.x, z: d.z }, text: on ? (d.state === 'run' ? '帶著箱子離開頂樓' : '找到箱子，打開它') : !near ? '開到那棟大樓' : p.foot ? '走進發光的電梯，上頂樓' : '下車，走進發光的電梯' };
  }
  end(how) { const e = this.errand; if (!e) return false; this.s.f['e_' + e.id] = 1; const g = this.g; g.story.wait = Math.max(g.story.wait, 5); if (e[how]?.length) g.story.say(e[how]); g.rt = g.mt = 0; g.persist(); return true; }
  /** 據點清掉了（dens 呼叫） */
  cleared(d) { if (this.errand?.id === 'den' && d === this.box) this.landed = true; /* 等人落地再講話 */ }
  /** 在據點倒下（dens 呼叫） */
  miss() { if (this.errand?.id === 'den') this.end('bye'); }

  // ---------- 每幀 ----------
  update(dt) { if (this.landed) { const p = this.g.pl; if (!p.foot || (!p.foot.air && !p.foot.wing && !this.g.zips?.ride)) { this.landed = false; this.end('done'); } }
    if (!this.on) return; const g = this.g, f = this.s.f, e = this.errand; if (e?.pick && e.ok(g, this.goal(e))) this.end('done'); if (e?.max && !g.story.busy && (this.et += dt) > e.max) this.end('');
    const T = this.tip; if (T) { this.t += dt; const ok = T.done(g), off = !ok && !T.when(g, this.s.i); if (off && T.id !== 'cops') { this.tip = null; return; } if (ok || off || this.t > T.max) { f['t_' + T.id] = 1; this.tip = null; g.persist(); } return; }
    if (g.dead > 0 || g.meet?.talk) return; const n = TIPS.find((q) => !f['t_' + q.id] && q.when(g, this.s.i)); if (n) { if (n.done(g)) { f['t_' + n.id] = 1; return; } this.tip = n; this.t = 0; }
  }
  /** 依裝置的說明文字 */
  text(dev) { const t = this.tip; return t ? t[dev] || t.all : ''; }
}
