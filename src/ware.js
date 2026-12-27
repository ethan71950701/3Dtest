// 義體：在診所花錢安裝，永久有效。這裡管價目、存檔與發動；各系統用 game.ware.has(id) 來問。
const KEY = 'nh-ware', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const WARE = [
  { id: 'legs', slot: '雙腿', name: '回彈小腿', price: 2500, desc: '跳得更高，空中可以多跳一次，從十公尺以內掉下來不會受傷。', tag: '跳躍' },
  { id: 'wing', slot: '脊椎', name: '翼骨接點', price: 2200, desc: '滑翔翼的空中衝刺恢復時間減半，衝得也更遠。', tag: '滑翔' },
  { id: 'eyes', slot: '眼睛', name: '熱影瞳', price: 3200, desc: '步行時，隔著牆也看得到 45 公尺內的敵人。', tag: '偵察' },
  { id: 'arm', slot: '手臂', name: '液壓前臂', price: 4200, desc: '敵人發現你之後，近身一樣能放倒；據點的貨箱可以直接扳開，不用駭入。', tag: '近身' },
  { id: 'heart', slot: '循環', name: '第二幫浦', price: 4800, desc: '受到的傷害減少三成，體力恢復快一倍。', tag: '存活' },
  { id: 'nerve', slot: '神經', name: '慢門突觸', price: 6500, desc: '步行時按下去，周圍慢下來四秒，你照常行動。用完要等二十秒。', tag: '反應', use: true },
];
const LAST = 4, REST = 20;
export class Ware {
  /** o：game pl foot audio store toast E */
  constructor(o) { Object.assign(this, o); this.own = new Set(); try { const s = JSON.parse(o.store?.get(KEY) || '[]'); if (Array.isArray(s)) for (const k of s) if (WARE.some((w) => w.id === k)) this.own.add(k); } catch { /* 存檔壞掉就重來 */ } this.slow = 0; this.cd = 0; this.k = 0; this.dots = []; }
  has(id) { return this.own.has(id); }
  /** 在診所裡才能裝 */
  get here() { return this.game.inside?.here?.type === 'clinic'; }
  /** 實際要付多少；柯醫師的補貼用一次 */
  cost(w) { return Math.max(0, Math.round(w.price * (this.game.turf?.off ?? 1) / 10) * 10 - (this.game.story?.s.f.vouch ? 2500 : 0)); }
  buy(id) { const w = WARE.find((q) => q.id === id), G = this.game; if (!w || this.has(id)) return false; if (!this.here) { this.toast('要到診所才能安裝：地圖打開「店家」，找十字圖示', 2800); return false; } const cost = this.cost(w); if (G.data.money < cost) { this.toast(`餘額不足，還差 $${(cost - G.data.money).toLocaleString()}`, 2600); return false; } if (cost < w.price) G.story.s.f.vouch = 0; if (cost) G.pay(-cost, w.name); else G.persist(); this.own.add(id); this.store?.set(KEY, JSON.stringify([...this.own])); this.audio?.sfx('complete'); this.toast(`${w.name}安裝完成`, 2600); return true; }
  /** 慢門突觸 */
  fire() { if (!this.pl.foot || !this.has('nerve')) { if (this.pl.foot) this.toast('還沒安裝慢門突觸，到診所看看', 2200); return; } if (this.slow > 0) return void (this.slow = 0.01); if (this.cd > 0) { this.audio?.sfx('dry'); this.toast(`還要 ${Math.ceil(this.cd)} 秒`, 900); return; } this.slow = LAST; this.cd = REST; this.audio?.sfx('leap'); }
  /** 這一格世界要走多少時間；玩家自己照常 */
  pace(dt) { if (!this.pl.foot) this.slow = 0; if (this.slow > 0) this.slow -= dt; else if (this.cd > 0) this.cd -= dt; this.k += ((this.slow > 0 ? 1 : 0) - this.k) * Math.min(1, dt * 7); if (this.k < 0.002) this.k = 0; return dt * (1 - 0.72 * this.k); }
  hud(cam) {
    const on = !!this.pl.foot; if (!this.el) { const e = this.el = document.createElement('div'); e.id = 'ware'; e.innerHTML = '<i class="sl"></i><b hidden><u></u></b>'; document.getElementById('hud').append(e); } const [sl, b] = this.el.children, show = on && this.has('nerve'); if (show !== this.was) document.body.classList.toggle('nerve', this.was = show); if (b.hidden === show) b.hidden = !show; if (show) { const v = this.slow > 0 ? this.slow / LAST : 1 - clamp(this.cd / REST, 0, 1); b.firstChild.style.transform = `scaleX(${v.toFixed(3)})`; b.className = this.slow > 0 ? 'on' : v >= 1 ? 'ok' : ''; } sl.style.opacity = this.k.toFixed(2);
    const L = on && this.has('eyes') ? this.game.gigs.foes.filter((f) => !f.wreck && f.mode !== 'gone' && Math.hypot(f.x - this.pl.x, f.z - this.pl.z) < 45).slice(0, 10) : []; while (this.dots.length < L.length) { const d = document.createElement('s'); this.el.append(d); this.dots.push(d); }
    this.dots.forEach((d, i) => { const f = L[i]; if (!f) { if (!d.hidden) d.hidden = true; return; } const v = this.v ||= cam.position.clone(); v.set(f.x, f.y + (f.man ? 1 : 0.7), f.z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.5) { d.hidden = true; return; } const l = -v.z; v.applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { d.hidden = true; return; } const h = innerHeight * (f.man ? 1.75 : 0.7) / (2 * l * Math.tan(cam.fov * Math.PI / 360)); d.hidden = false; d.className = f.mode === 'hunt' ? 'hot' : ''; d.style.cssText = `transform:translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%);width:${Math.max(8, h * 0.42).toFixed(0)}px;height:${Math.max(12, h).toFixed(0)}px`; }); }
}
