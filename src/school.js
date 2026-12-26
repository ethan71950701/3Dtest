// 主線帶出玩法：新玩家玩到第幾段才在地圖上亮起什麼、第一次碰到才教的操作，以及兩段主線之間的順路小事。
// 只管新存檔（story.s.g = 1）；舊存檔一律全開、不教。藏的是圖示和提示，功能本身隨時都能用。
/** 完成幾段主線後打開。沒列到的一開始就有 */
export const OPEN = { news: 1, delivery: 4, chase: 4, job: 4, dispatch: 4, race: 5, stunt: 5, drift: 6, walk: 7, den: 7, heli: 7, shop: 7, top: 7, shard: 7, who: 7, zip: 7, street: 7 };
/** 完成第幾段的結算卡片要寫什麼 */
const ADDS = { 2: '阿樺要送你一次免費改裝', 4: '地圖上多了委託：送貨和擺脫警察', 5: '地圖上多了競速，路上的街頭挑戰也開始計分', 6: '地圖上多了甩尾委託', 7: '整張地圖都打開了：據點、步行委託、直升機，還有更多圖示可以自己開' };
/** 順路小事：完成第 at 段之後、下一通電話之前。做完、跳過或失敗一次就往下走，不會卡住主線 */
const ERRANDS = [
  { id: 'up', at: 2, name: '阿樺的見面禮', max: 75, say: ['hua:先等等。第一次改裝算我的，選一樣，我現在就裝。'], bye: [] },
  { id: 'den', at: 7, name: '麥姨的箱子', say: ['mai:順路幫我拿個箱子。被人搬到頂樓去了，還派了人看著。', 'mai:蹲低一點，別跟他們講道理。拿到就走。'], done: ['mai:箱子到了。裡面是茶葉。別笑，那茶很貴。'], bye: ['mai:箱子不急，人比較急。以後想拿再去拿。'] },
];
/** 第一次碰到才教：when 出現、done 學會；{X} 會畫成按鍵。kb／pad／touch 沒寫的用 all */
const TIPS = [
  { id: 'drive', max: 60, when: (g, i) => i === 0 && !g.pl.foot, done: (g) => g.pl.speed > 12, kb: '{W} 加速　{A} {D} 轉向　{S} 煞車', pad: '{RT} 加速　{LS} 轉向　{LT} 煞車', touch: '右下「油門」加速，左下滑桿轉向' },
  { id: 'gas', max: 30, when: (g, i) => i === 0 && g.cur?.m.id === 's1' && g.cur.t > 12 && g.pl.speed > 9 && !g.story.choice, done: (g) => g.pl.boosting > 0.3, kb: '直路上按住 {Shift} 噴氮氣', pad: '直路上按住 {LB} 噴氮氣', touch: '直路上按住「氮氣」衝刺' },
  { id: 'cops', max: 90, when: (g, i) => i === 1 && g.heatP >= 1 && g.cur, done: (g) => g.heatP < 1, all: '甩掉警察：拉開距離、轉進別條路，看不到你就會開始倒數' },
  { id: 'jobs', max: 25, when: (g, i) => i === 4 && !g.cur && !g.story.busy, done: (g) => !!(g.book || g.cur), kb: '想賺錢就按 {Tab} 開地圖，點黃色圖示接委託', pad: '想賺錢就按 {VIEW} 開地圖，選黃色圖示接委託', touch: '想賺錢就點小地圖，再點黃色圖示接委託' },
  { id: 'drift', max: 40, when: (g) => g.cur?.m.id === 's6' && !g.cur.count, done: (g) => g.dr.cur > 350, kb: '按著 {W}，打方向再點一下 {空白鍵} 甩尾', pad: '踩著 {RT}、推方向，再點一下 {LT} 甩尾', touch: '按著「油門」、打方向，再點一下「甩尾」' },
  { id: 'sneak', max: 30, when: (g) => !!g.pl.foot && !!g.dens?.cur, done: (g) => g.dens?.cur?.state === 'run', kb: '按 {C} 蹲下，從背後靠近按 {F} 放倒；被發現就躲到掩體後', pad: '按一下 {L3} 蹲下，從背後靠近按 {B} 放倒；被發現就躲到掩體後', touch: '點「蹲下」，從背後靠近再點右側按鈕放倒；被發現就躲到掩體後' },
  { id: 'walk', max: 14, when: (g) => !!g.pl.foot && !g.pl.foot.film, done: () => false, kb: '{W} {A} {S} {D} 走路　{Shift} 快跑　{空白鍵} 跳　{F} 上車或動手', pad: '{LS} 走路　{RB} 快跑　{A} 跳　{B} 上車或動手', touch: '左下搖桿走路，推到底是快跑，右側按鈕動手' },
];

export class School {
  constructor(g) { this.g = g; this.tip = null; this.t = 0; this.et = 0; }
  get s() { return this.g.story?.s; }
  get on() { return !!this.s?.g; }
  /** 這種東西亮了沒 */
  open(k) { return !this.on || this.s.i >= (OPEN[k] || 0); }
  /** 結算卡片下面那句；d 是剛完成的任務，這時候主線還沒往前推 */
  adds(d) { return this.on && d.id === this.g.story.step?.id ? ADDS[this.s.i + 1] || '' : ''; }
  /** 主線完成一段之後（story 呼叫） */
  passed() { if (!this.on) return; this.et = 0; const e = this.errand; if (!e) return; if (e.id === 'up') { this.s.f.gift = 1; this.g.applyUpgrades(); } this.g.story.say(e.say); }

  // ---------- 順路小事 ----------
  /** 現在該做的順路小事（不管手上有沒有別的事） */
  get errand() { const s = this.s; if (!this.on || s.called) return null; const e = ERRANDS.find((q) => q.at === s.i); return e && !s.f['e_' + e.id] && (e.id !== 'den' || this.den) ? e : null; }
  /** 麥姨的箱子在哪：第七段終點附近最簡單的據點 */
  get den() { const D = this.g.dens; if (!D) return null; if (this.box && !D.cleared(this.box)) return this.box; const q = this.g.story.steps[6].pts.at(-1); return (this.box = D.list.filter((d) => d.lvl === 1 && !D.cleared(d)).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0] || null); }
  /** 任務列要顯示的：名稱、目標、要去哪 */
  get now() {
    const g = this.g, e = !g.cur && !g.book && !g.way && g.heatP < 1 && !(g.dead > 0) && !g.story.busy && this.errand; if (!e) return null; if (e.id === 'up') return { id: 'e:up', name: e.name, text: '打開選單的「改裝」，免費升級一項', at: null };
    const d = this.den, p = g.pl, near = Math.hypot(d.x - p.x, d.z - p.z) < 45, up = g.dens.cur === d; return { id: 'e:den', name: e.name, at: up ? null : { x: d.x, z: d.z }, text: up ? (d.state === 'run' ? '帶著箱子離開頂樓' : '找到箱子，打開它') : !near ? '開到那棟大樓' : p.foot ? '走進發光的電梯，上頂樓' : '下車，走進發光的電梯' };
  }
  end(how) { const e = this.errand; if (!e) return false; this.s.f['e_' + e.id] = 1; const g = this.g; g.story.wait = Math.max(g.story.wait, 5); if (e[how]?.length) g.story.say(e[how]); g.rt = g.mt = 0; g.persist(); return true; }
  /** 據點清掉了（dens 呼叫） */
  cleared(d) { if (this.errand?.id === 'den' && d === this.box) this.end('done'); }
  /** 在據點倒下（dens 呼叫） */
  miss() { if (this.errand?.id === 'den') this.end('bye'); }

  // ---------- 每幀 ----------
  update(dt) {
    if (!this.on) return; const g = this.g, f = this.s.f, e = this.errand; if (e?.max && !g.story.busy && (this.et += dt) > e.max) this.end('');
    const T = this.tip; if (T) { this.t += dt; const ok = T.done(g), off = !ok && !T.when(g, this.s.i); if (off && T.id !== 'cops') { this.tip = null; return; } if (ok || off || this.t > T.max) { f['t_' + T.id] = 1; this.tip = null; g.persist(); } return; }
    if (g.dead > 0 || g.meet?.talk) return; const n = TIPS.find((q) => !f['t_' + q.id] && q.when(g, this.s.i)); if (n) { if (n.done(g)) { f['t_' + n.id] = 1; return; } this.tip = n; this.t = 0; }
  }
  /** 依裝置的說明文字 */
  text(dev) { const t = this.tip; return t ? t[dev] || t.all : ''; }
}
