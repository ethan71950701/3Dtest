// 記憶碎片：放在天橋與屋頂上，要下車用走的、爬的才拿得到。故事依「找到的順序」播放。
import { RIG, PIECE, only } from './rig.js';
import { P } from './city.js';
const hyp = Math.hypot, KEY = 'nh-shards', TERM = only(PIECE.TERM), ORB = only(PIECE.BEACON);
// 天橋（橋面中央）與屋頂；座標由離線檢查過：天橋兩側樓梯都走得上去，屋頂四周至少一側爬得上去
const DECK = [[-240, -77.2], [-240, -317.2], [-433.2, 120], [-557.2, -120], [120, -77.2], [-317.2, 360], [-360, -557.2], [-600, -433.2], [46.8, 360], [-557.2, 360], [360, -77.2], [240, -557.2], [-600, -673.2], [286.8, 360], [-317.2, 600], [-557.2, 600]];
const ROOF = [[178, 3.55, -374.8], [25.1, 2.75, -625.3], [302, 3.55, -614.8], [621.2, 2.75, -174.3], [621.2, 2.75, -654.3], [435.6, 2.75, -385.3], [449.1, 2.75, -697.8], [27.1, 2.75, -752]];
export const LORE = [
  '測試，測試。我叫阿霧，我是送信的，送真的用紙寫的那種信。', '這座城市的人都不抬頭，所以我把東西都藏在高的地方。', '哥，如果你撿到這一段，表示你終於肯下車走路了。', '天橋下面每分鐘會開過四十七輛車。我數過，沒有一輛停下來。',
  '今天的客人要我送一把鑰匙，他說那扇門已經不在了。', '站在貨櫃上看得到海。你以前說海是黑的，其實是紫色的。', '有人在跟蹤我。他穿灰色外套，鞋子太乾淨，不是這一區的人。', '我換了三條路線，他換了兩雙鞋。',
  '我把信拆開了，我知道我不應該拆。裡面是一張名單，第一個名字是你。', '名單上有十二個人。我去查過，有九個已經被「遷居」了。', '他們沒有搬家。他們被備份，然後被關掉了。', '所以我也開始備份我自己，把我切成二十四片。',
  '這一片是媽媽煮麵的味道，我不知道你讀不讀得到味道。', '這一片是你教我騎車，我在碼頭摔倒的那次。痛的部分我刪掉了。', '這一片我猶豫了很久。是你離開的那天，你說你很快就回來。', '灰外套今天跟我說話了。他說只要把名單交出來，我就可以繼續送信。',
  '我答應了，然後給了他一份菜單。', '他們會發現的，大概再兩天。', '名單的正本在最後一片裡。你別一個人去。', '我去看了你的舊車。輪胎沒氣了，可是鑰匙孔很新，有人常常來開。',
  '是你嗎？', '如果是你，為什麼不上來找我？', '雨停了十一分鐘。我站在橋上，整座城市都倒映在地上，好漂亮。', '最後一片，名單在這裡。哥，我沒有死，只是散得很開。謝謝你把我撿回來。'];

export class Shards {
  constructor(game, store) {
    this.g = game; this.store = store; this.t = 0; this.tip = false; this.busy = null;
    this.list = [...DECK.map(([x, z]) => { const ax = Math.abs(x / P - Math.round(x / P)) > 0.01; return { x: ax ? x : x + 0.02, z, y: 6.7, node: true, tx: ax ? x : x - 1.02, tz: ax ? z - 1.02 : z, yaw: ax ? 0 : Math.PI / 2, ax }; }), ...ROOF.map(([x, y, z]) => ({ x, y, z, node: false }))].map((q, i) => ({ ...q, id: i, got: false }));
    try { const s = JSON.parse(store?.get(KEY) || '[]'); if (Array.isArray(s)) { this.order = s.filter((i, k) => Number.isInteger(i) && this.list[i] && s.indexOf(i) === k); for (const i of this.order) this.list[i].got = true; } } catch { /* 存檔壞掉就重來 */ } this.order ||= [];
  }
  get lore() { return LORE; }
  get found() { return this.order.length; }
  get max() { return this.list.length; }
  say(text, ms) { this.g.emit('toast', { text, ms }); }
  feet() { const p = this.g.pl; return p.y + (p.foot?.h || 0); }
  update(dt) {
    this.t += dt; const p = this.g.pl; if (p.foot && !this.busy) { const f = this.feet(); for (const q of this.list) if (!q.got && !q.node && hyp(q.x - p.x, q.z - p.z) < 1.5 && Math.abs(q.y - f) < 1.2) this.take(q); }
    if (!this.tip && !this.g.cur && this.g.school.open('shard') && this.list.some((q) => !q.got && hyp(q.x - p.x, q.z - p.z) < 38)) { this.tip = true; this.say('附近高處有記憶碎片，下車爬上去看看', 4200); }
  }
  get prompt() { const p = this.g.pl; if (!p.foot || this.busy) return null; const f = this.feet(); for (const q of this.list) if (q.node && !q.got && hyp(q.tx - p.x, q.tz - p.z) < 1.9 && Math.abs(q.y - f) < 1.2) return { t: '駭入節點', k: 'shard', p: q }; return null; }
  press(q) { const ui = this.g.gigs.ui; if (!ui?.breach) { this.take(q); return true; } this.busy = q; ui.breach({ title: '記憶節點', risk: '沒關係，可以再試', ease: this.g.rep.hack, level: 1 + (this.found > 7) + (this.found > 15), done: (ok) => { this.busy = null; if (ok) this.take(q); } }); return true; }
  take(q) {
    if (q.got) return; q.got = true; this.order.push(q.id); this.store?.set(KEY, JSON.stringify(this.order)); const n = this.found, G = this.g; G.pay(q.node ? 200 : 150, '記憶碎片'); G.gigs.audio?.sfx('shard'); this.say(`記憶碎片 ${n}／${this.max}：${LORE[n - 1]}`, 9000); if (n === this.max) { G.pay(6000, '阿霧的名單'); }
  }
  /** 遠遠看得到的光柱：附近還沒拿的（跑車輛任務時不顯示） */
  get marks() { const G = this.g, p = G.pl; if (G.tied) return []; return this.list.filter((q) => !q.got && hyp(q.x - p.x, q.z - p.z) < 130).slice(0, 4).map((q) => ({ x: q.tx ?? q.x, z: q.tz ?? q.z, y: q.node ? 9.6 : q.y, r: 0.55, kind: 'start', col: [0.04, 0.75, 0.9] })); }
  /** 給實例表：天橋上的節點、屋頂上飄著的碎片 */
  items(cx, cz) {
    const L = []; for (const q of this.list) { const d = hyp(q.x - cx, q.z - cz); if (d > 170 || (q.got && !q.node)) continue; const b = 0.75 + 0.35 * Math.sin(this.t * 2.6 + q.id), col = q.got ? [0.02, 0.09, 0.05] : [0.05 * b, 0.95 * b, 1.1 * b];
      L.push({ k: 'sh' + q.id, t: RIG, x: q.node ? q.tx : q.x, y: q.node ? q.y : q.y + 0.75 + 0.08 * Math.sin(this.t * 1.7 + q.id), z: q.node ? q.tz : q.z, yaw: q.node ? q.yaw : this.t * 1.1, pitch: 0, roll: 0, col, brake: 0, d, dmg: q.node ? TERM : ORB, fresh: false }); } return L;
  }
}
