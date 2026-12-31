// 地圖上的東西：圖形、名稱、說明，以及哪些要顯示。大地圖、小地圖、圖示說明和點下去的卡片都從這裡拿，新增一種圖示只要改這裡。
import { SHOP } from './inside.js';
import { hours } from './hours.js';
import { PADS } from './heli.js';
import { OPEN } from './school.js';
import { MINE } from './turf.js';
const Y = '#fcee0a', C = '#25e6f0', R = '#ff3350', W = '#f1eff0', DIM = '#7b747a', BG = '#070608', KEY = 'nh-mapf';
/** 24×24 的線條圖形，畫布與網頁共用 */
export const GLYPH = {
  story: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z',
  race: 'M6 3v18M6 4h12l-3 4 3 4H6', delivery: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', drift: 'M5 20c0-8 4-12 13-12M14 4l4.500 4-4 4M4 12c1-3 3-5 6-7', chase: 'M6 17v-4a6 6 0 0 1 12 0v4M4 17h16v3.500H4zM12 2v2.500M3.500 6l2 1.500M20.500 6l-2 1.500', walk: 'M12.500 2.500a1.800 1.800 0 1 0 .01 0M12 8.500l-1.500 6 4 6.500M10.500 14.500L7 21M7 12.500l4-4 3.500 2.500 3 .5',
  den: 'M5 10a7 7 0 0 1 14 0v4l-2 2v3.500H7V16l-2-2zM9.200 11v1M14.800 11v1M10.200 19.500V17M13.800 19.500V17', heli: 'M3 5h18M12 5v3.500M6 13a6 4.500 0 0 1 12 0v1a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM18 13h4M7 20.500h10', top: 'M6 21V8.500L12 3l6 5.500V21M12 19v-8M9 13.500l3-3 3 3', shard: 'M12 3l6.500 7L12 21 5.500 10zM5.500 10h13', stunt: 'M12 8a6.500 6.500 0 1 0 .01 0M12 14.500V11M9.500 3h5M12 3v5', who: 'M12 3.500a4 4 0 1 0 .01 0M4 21c0-5 3-7 8-7s8 2 8 7', zip: 'M2.500 5l19 8M9 8v4.500M5.500 17l3.500-4.500 3.500 4.500', car: 'M4 14l2.200-5.500h11.600L20 14v4.500H4zM7 14.200v.1M17 14.200v.1',
  ramen: 'M3 11h18c0 5-4 8.500-9 8.500S3 16 3 11zM9 8c0-2 2-2 2-4M14 8c0-2 2-2 2-4', konbini: 'M5 8.500h14L18 20.500H6zM9 8.500V7a3 3 0 0 1 6 0v1.500', bar: 'M5 4h14l-7 8.500zM12 12.500V20M8 20.500h8', arcade: 'M7 8h10a4 4 0 0 1 4 4v3.500a2.300 2.300 0 0 1-4.300 1L15 15H9l-1.700 1.500a2.300 2.300 0 0 1-4.300-1V12a4 4 0 0 1 4-4zM8 10v3M6.500 11.500h3M16 11.500v.1', boutique: 'M8 4l4 2 4-2 5 4-3 3-1-1v10H7V10l-1 1-3-3z', tech: 'M20 6.500l-3 3-2.500-2.500 3-3a5 5 0 0 0-6 6.500L4 18l2.500 2.500 7.500-7.500a5 5 0 0 0 6-6.500z', clinic: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', laundry: 'M5 3h14v18H5zM12 9a4 4 0 1 0 .01 0M8 6v.1M11 6v.1',
};
const P = {}; const path = (k) => (P[k] ||= new Path2D(GLYPH[k]));
export const svg = (k, col = 'currentColor', s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${GLYPH[k]}"/></svg>`;
export const JOBS = { race: ['競速', '照路線跑完，比時間'], delivery: ['送貨', '限時把東西送到'], drift: ['甩尾', '限時內累積甩尾分數'], chase: ['擺脫警察', '把通緝甩掉'], walk: ['步行委託', '下車潛入、駭入或清場'] };
/** 圖層：shape 是外框形狀；on 是預設要不要顯示 */
export const LAYERS = [
  { id: 'story', name: '主線劇情', col: Y, shape: 'dia', on: 1, desc: '故事的下一步。' },
  { id: 'job', name: '委託', col: Y, shape: 'dia', on: 1, glyph: 'delivery', desc: '賺錢和聲望的工作，點下去可以直接接。灰色是聲望還不夠。' },
  { id: 'den', name: '幫派據點', col: R, shape: 'cir', on: 1, desc: '頂樓有守衛和貨箱。搶到貨、離開頂樓，那棟就是你的。綠色是你的地盤，在閃的是有人來搶。' },
  { id: 'heli', name: '直升機', col: W, shape: 'cir', on: 1, desc: '停機坪，走過去就能開。' },
  { id: 'shop', name: '店家', col: C, shape: 'sq', on: 0, glyph: 'konbini', desc: '走得進去的店：補體力、買消息、裝義體、解除通緝。灰色是還沒開門。' },
  { id: 'top', name: '觀景大樓', col: C, shape: 'cir', on: 0, desc: '有電梯上頂樓，第一次到有 $150。灰色是去過了。' },
  { id: 'stunt', name: '街頭挑戰', col: C, shape: 'sq', on: 0, desc: '開車經過就開始計分，測速、甩尾、均速都有，拿星星換錢。' },
  { id: 'shard', name: '記憶碎片', col: C, shape: 'cir', on: 0, desc: '收集品，藏在天橋和屋頂，要下車去拿。' },
  { id: 'who', name: '認識的人', col: W, shape: 'cir', on: 0, desc: '委託人平常待的地方，可以去找他們聊天。' },
  { id: 'zip', name: '滑索', col: C, shape: 'line', on: 0, desc: '屋頂之間的纜繩，搭電梯上去就能滑。' },
];
const BY = Object.fromEntries(LAYERS.map((l) => [l.id, l]));
export class MapKit {
  constructor(store) { this.store = store; this.peek = {}; this.gate = () => true; this.stage = () => -1; this.all = Object.fromEntries(LAYERS.map((l) => [l.id, l.on])); try { const s = JSON.parse(store?.get(KEY) || 'null'); if (s && typeof s === 'object') for (const l of LAYERS) if (l.id in s) this.all[l.id] = s[l.id] ? 1 : 0; } catch { /* 用預設 */ } }
  /** 新玩家照主線進度一層一層亮起：還沒介紹到的先關著，自己打開也行（不存檔） */
  get on() { const n = this.stage(); if (n < 0) return this.all; if (this.vn !== n) { this.vn = n; this.view = Object.fromEntries(LAYERS.map((l) => [l.id, this.gate(l.id) ? this.all[l.id] : this.peek[l.id] || 0])); } return this.view; }
  save() { this.vn = null; this.store?.set(KEY, JSON.stringify(this.all)); }
  toggle(id) { const v = this.on[id] ? 0 : 1; (this.gate(id) ? this.all : this.peek)[id] = v; this.save(); }
  preset(k) { for (const l of LAYERS) if (this.gate(l.id)) this.all[l.id] = k === 'all' ? 1 : l.on; else this.peek[l.id] = +(k === 'all'); this.save(); }
  /** 目前要顯示的東西；all 為真時不看開關（算數量用） */
  items(ui, all) {
    const G = ui.game, L = [], add = (layer, id, x, z, glyph, name, desc, o = {}) => { if (all || this.on[layer]) L.push({ poi: true, id: 'p:' + id, layer, x, z, glyph, name, desc, col: BY[layer].col, ...o }); }; if (!G) return L;
    for (const q of G.shards?.list || []) if (!q.got) add('shard', 'sh' + q.id, q.x, q.z, 'shard', '記憶碎片', q.node ? '在天橋上，走樓梯上去駭入。' : '在屋頂上，要爬上去拿。');
    for (const l of G.lifts?.list || []) if (!G.dens?.list.some((d) => d.l === l)) { const s = G.lifts.seen.has(l.key); add('top', 'lf' + l.id, l.x, l.z, 'top', l.name, `走進發光的電梯框就能上到 ${Math.round(l.y1)} 公尺高的頂樓。${s ? '已經去過。' : '第一次到有 $150。'}`, { dim: s }); }
    for (const [i, r] of (ui.E?.city?.rooms || []).entries()) add('shop', 'rm' + i, r.door.x, r.door.z, r.type, SHOP[r.type].name, SHOP[r.type].what + (hours.open(r.type) ? '' : `現在打烊，${hours.opens(r.type)} 開門。`), { dim: !hours.open(r.type) });
    for (const q of G.meet?.homes || []) add('who', 'hm' + q.id, q.x, q.z, 'who', q.name, '平常待在這個轉角，走過去可以聊天。');
    for (const q of G.stunts?.list || []) add('stunt', '', q.x, q.z, 'stunt', q.name, '', { id: '*' + q.id, src: q, stars: q.stars });
    PADS.forEach((q, i) => add('heli', 'pd' + i, q[0], q[1], 'heli', '停機坪', '走到直升機旁邊就能登機，免費。'));
    for (const d of G.dens?.list || []) { const s = G.dens.cleared(d), T = G.turf, hit = T?.hit(d); add('den', 'dn' + d.id, d.x, d.z, 'den', s ? '你的地盤' : `${d.gang[0]}的據點`, hit ? `${d.gang[0]}要來搶，趕到頂樓就能打退他們。` : s ? `${T?.name(d) ?? d.l.name}，沒有守衛。目前累積 $${T?.pot(d) ?? 0}，上頂樓就能領，最多存到 $600。${T?.tip(d) || ''}` : `在 ${Math.round(d.y)} 公尺高的頂樓，難度 ${'★'.repeat(d.lvl)}。搭電梯、開直升機或滑翔過去都可以。${T?.tip(d) || ''}`, s ? { col: hit && performance.now() % 700 < 350 ? '#ff3350' : MINE } : {}); }
    for (const m of G.missions || []) { const st = !!m.story; if (!st && !all && !this.peek.job && !this.gate(m.type) && m.id !== G.book && m !== G.cur?.m) continue; add(st ? 'story' : 'job', '', m.x, m.z, st ? 'story' : m.boss ? 'den' : m.type, m.name, m.desc, { id: m.id, src: m, ...(m.boss ? { col: '#ff3350' } : {}), dim: !!ui.locked(m), lock: !!ui.locked(m) }); }
    return L; }
  /** 一個圖示：深色底、有色外框、白話的圖形 */
  draw(g, q, x, y, r, hot) {
    const l = BY[q.layer], col = q.dim ? DIM : q.col; g.lineWidth = Math.max(1.4, r * 0.13); g.strokeStyle = col; g.fillStyle = hot ? col : BG; g.beginPath(); if (l.shape === 'dia') { const k = r * 1.24; g.moveTo(x, y - k); g.lineTo(x + k, y); g.lineTo(x, y + k); g.lineTo(x - k, y); g.closePath(); } else if (l.shape === 'sq') g.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8); else g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    const s = r * (l.shape === 'dia' ? 1.12 : 1.22) / 24; g.save(); g.translate(x - 12 * s, y - 12 * s); g.scale(s, s); g.lineWidth = 2.3; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = hot ? BG : col; g.stroke(path(q.glyph)); g.restore();
    if (q.stars !== undefined) for (let i = 0; i < 3; i++) { g.fillStyle = i < q.stars ? Y : '#57505a'; g.fillRect(x + (i - 1) * r * 0.62 - r * 0.2, y + r * 1.12, r * 0.4, r * 0.24); } }
  /** 只畫圖形 */
  pic(g, k, x, y, size, col) { const s = size / 24; g.save(); g.translate(x - 12 * s, y - 12 * s); g.scale(s, s); g.lineWidth = 2.6; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col; g.stroke(path(k)); g.restore(); }
  /** 右側的圖示說明 */
  legend(ui) {
    const n = {}; for (const q of this.items(ui, true)) n[q.layer] = (n[q.layer] || 0) + 1; const row = (l) => `<li><button class="ly" data-ly="${l.id}" role="switch" aria-checked="${!!this.on[l.id]}">${svg(l.glyph || l.id, l.col, 26)}<span><b>${l.name}${n[l.id] ? `<em>${n[l.id]}</em>` : ''}</b><small>${this.gate(l.id) ? l.desc : `主線第 ${OPEN[l.id]} 段後介紹。`}</small></span><i></i></button>${l.id === 'job' && this.on.job ? `<ul class="lyj">${Object.entries(JOBS).map(([k, v]) => `<li>${svg(k, Y, 18)}<b>${v[0]}</b>${v[1]}</li>`).join('')}</ul>` : ''}</li>`;
    return `${this.gate('heli') ? '' : '<p class="lyn">先跟著主線走，其他東西會一樣一樣出現在地圖上。</p>'}<div class="acts lyb"><button class="k" data-lp="key">只看重點</button><button class="k" data-lp="all">全部顯示</button></div><ul class="lys">${LAYERS.map(row).join('')}</ul><h3>線條</h3><ul id="legend"><li><i style="background:${Y};height:4px"></i>黃線：現在要走的路</li><li><i style="border-top:3px dashed ${W};height:0"></i>白虛線：任務後面的路，圓圈是順序</li><li><i style="background:${C}"></i>青色：目的地</li><li><i style="background:#5b606c;height:4px"></i>灰線：高架道路</li><li><i style="border-top:4px dashed #4a505f;height:0"></i>灰虛線：地下道</li><li><i style="border-top:2px dotted #77747a;height:0"></i>細點線：高架列車</li><li><i style="background:${W}"></i>白箭頭：你</li><li><i style="background:linear-gradient(90deg,${R} 50%,#4d8bff 50%)"></i>紅藍箭頭：警車</li>${ui.mates?.().length ? '<li><i style="background:#5dff9a"></i>綠箭頭：連線的朋友</li>' : ''}</ul>`; }
}
