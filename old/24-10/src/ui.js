// 介面：行車 HUD、小地圖、任務列、提示、暫停選單（地圖／任務／改裝／設定／操作）、拍照模式、開場畫面。
// 遊戲邏輯（game）與電台（audio.stations）都是選用的：沒有時相關區塊自動隱藏。
import * as City from './city.js';
import { WAYS, BY } from './ways.js';
import { CAST, CHAPTERS, ENDS } from './story.js';
import { CLIENTS, SIDE } from './side.js';
import { pad as GP, B, glyph } from './pad.js';
import { verButton } from './version.js';
import { CARS, STATS, COLORS, PATTERNS, FINISH, PRESETS } from './garage.js';
const { P, N, RAIL_Z, halfW, districtOf, DISTRICT_NAME } = City;
const HALF = () => City.HALF || 600;
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const Y = '#fcee0a', C = '#25e6f0', R = '#ff3350', INK = '#f1eff0', BG = '#070608', CJK = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const TYPE = { race: ['街頭競速', '競'], delivery: ['限時快遞', '送'], drift: ['甩尾挑戰', '甩'], chase: ['甩掉追兵', '追'], story: ['主線', '主'] }, kd = (m) => (m.story ? 'story' : m.type), ty = (t) => TYPE[t] || ['任務', '任'];
const num = (v) => Math.round(v || 0).toLocaleString('en-US'), cash = (v) => '$' + num(v), pad = (v, n = 2) => String(v).padStart(n, '0');
const clock = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };
const metres = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m');
const css = (c) => (Array.isArray(c) ? `rgb(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')})` : typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c || Y);
const KEYS = [['W A S D', '駕駛（方向鍵亦可）'], ['空白鍵', '手煞車甩尾'], ['Shift', '氮氣加速'], ['V', '定速：維持現在的車速，煞車或再按一次解除'], ['E', '接受任務／互動'], ['1 2 3', '通話中選擇回應'], ['Enter', '跳過這句對話'], ['Tab', '選單與地圖'], ['G', '全螢幕'], ['C', '切換視角'], ['拖曳', '自由轉動視角，滾輪調遠近'], ['U', '鏡頭轉回車後（或雙擊畫面）'], ['F', '下車（自動煞停）／上車；看著路邊的車可以解鎖'], ['滑鼠', '步行時看四周，點畫面鎖定游標'], ['Z', '自動駕駛'], ['L', '路面導航線：全程／彎前／關'], ['J', '駕駛輔助：直線自動扶正'], ['K', '修車'], ['O', '車輛損毀開關'], ['X', '回到路上；步行時叫車（車會自己開過來）'], ['R', '開車：開槍（被通緝時也可按住滑鼠左鍵）；步行：換彈'], ['1 2 3 4', '切換武器（步行也可用滾輪）'], ['左鍵 右鍵', '步行時開槍、瞄準'], ['T', '飛彈（被通緝時也可按滑鼠右鍵）'], ['N', '下一個電台'], ['M', '音樂開關'], ['B', '拍照模式'], ['P', '換塗裝'], ['.', '換天氣'], [',', '光追開關'], ['Y', '動態模糊開關'], ['Q', '光追品質'], ['0', '解析度'], ['I', '幀數上限'], ['H', '隱藏介面']];
const PAD = [['LS', '轉向'], ['RT', '油門（線性扳機可控制輕重）'], ['LT', '煞車，停住後變倒車'], ['A', '手煞車甩尾'], ['LB', '氮氣（按住）'], ['RS', '自由轉動視角'], ['R3', '鏡頭轉回車後'], ['X', '接受任務／跳過對話'], ['B', '下車（自動煞停）'], ['RB', '開槍'], ['L3', '切換車載武器'], ['Y', '飛彈；沒被通緝時按住，回到路上'], ['U', '定速：維持現在的車速，煞車解除'], ['L', '下一個電台'], ['R', '切換視角'], ['D', '自動駕駛'], ['L U R', '通話中選擇回應'], ['VIEW', '地圖'], ['MENU', '選單']];
const PADF = [['LS', '移動，推到底會跑'], ['L3', '切換快跑'], ['RS', '看四周'], ['A', '跳'], ['X', '解鎖車門／上車'], ['RT', '開槍（打完自動換彈）'], ['LT', '瞄準'], ['Y', '切換武器'], ['R', '叫車'], ['L', '下一個電台'], ['U', '拍照模式']];
const PADM = [['LS', '移動選項；地圖上移動準星'], ['A', '確定／設定導航點'], ['B', '返回'], ['LB RB', '換分頁'], ['RS', '捲動頁面；車庫裡旋轉車子'], ['LT RT', '地圖與車庫縮放'], ['X', '地圖清除導航；車庫切換車款、塗裝、車色'], ['Y', '地圖回到車子']];
// 畫面上的按鍵提示：[鍵盤, 手把, 觸控]，依目前使用的裝置顯示
const HINT = { e: ['E', 'X', '接受'], f: ['F', 'X', '點'], out: ['F', 'B', '點'], prev: ['Q', 'LB'], next: ['E', 'RB'], close: ['Esc', 'B'], n: ['N', 'L'], c: ['C', 'R'], z: ['Z', 'D'], b: ['B', ''], x: ['X', 'Y'], r1: ['1', 'L', '1'], r2: ['2', 'U', '2'], r3: ['3', 'R', '3'], go: ['Enter', 'A'] };
const TOUCH = [['左下滑桿', '轉向'], ['右下按鈕', '油門、煞車、甩尾、氮氣'], ['定速', '時速旁的按鈕：維持現在的車速，煞車或再點一次解除'], ['右上按鈕', '全螢幕、選單'], ['拖曳畫面', '自由轉動視角；點兩下轉回車後'], ['下車', '右側按鈕，會自動煞停；步行時變成上車、解鎖或叫車'], ['射擊', '被通緝時出現；按住開火，點一下切換自動射擊'], ['換槍', '切換武器'], ['飛彈', '射向鎖定的警車，5 秒裝填'], ['步行', '左下搖桿推到底會跑，拖曳畫面看四周，看著路邊的車點「解鎖」'], ['任務提示', '點一下接受任務'], ['通話框', '點選項回應，點文字跳過']];
const PARTS = [['map', '小地圖'], ['speed', '時速'], ['mission', '任務列'], ['pop', '彈出提示']];

export class UI {
  /** h：main.js 的掛鉤 { touch, store, audio, opts, act(k), start(full), fullscreen(), release(), wake(), free(cam|null), capture(cb), time() } */
  constructor(h) {
    this.h = h; this.game = this.E = this.pl = this.tr = this.wp = this.view = this.cash = null; this.mode = 'intro'; this.tab = 'map'; this.t = this.fps = 0; this.dev = h.touch ? 'touch' : 'kb'; this.txt = new Map(); this.perf = h.store.get('nh-perf') === '1';
    const load = (k, d) => { try { return { ...d, ...JSON.parse(h.store.get(k) || '{}') }; } catch { return d; } }; this.wait = null; this.dl = null; try { Promise.resolve(window.claude?.use?.('downloads')).then((d) => { this.dl = d || null; }, () => {}); } catch { /* 一般網頁沒有這項能力 */ }
    this.vol = load('nh-vol', { master: 0.8, music: 0.8, sfx: 0.8, rain: 0.5, ...h.audio?.vol }); this.parts = load('nh-hud', { map: 1, speed: 1, mission: 1, pop: 1 }); this.applyParts();
    $('go').onclick = () => h.start(false); $('gofs').onclick = () => h.start(true); for (const [id, tab] of [['goset', 'set'], ['gohelp', 'help']]) $(id).onclick = () => { h.start(false); this.openMenu(tab); }; this.glOn = h.store.get('nh-gl') !== '0'; this.titleGlitch(); $('fs').onclick = () => { h.fullscreen(); $('fs').blur(); }; $('gear2').onclick = () => this.openMenu(); $('cru').onclick = () => { $('cru').blur(); this.h.act('v'); }; $('near').onclick = () => { $('near').blur(); this.h.act('e'); }; $('card').onclick = () => this.hideCard();
    $('perf').hidden = !this.perf; this.buildMenu(); this.buildPhoto(); this.buildMusic(); this.skyline(); addEventListener('resize', () => { if (this.frozen) h.wake(); if (this.mode === 'menu' && this.tab === 'map') this.drawBig(); });
  }

  // ---------- 開場 ----------
  loading(p, s) { $('bar').firstChild.style.width = p * 100 + '%'; this.set('pct', pad(Math.round(p * 100), 3)); $('msg').textContent = s; }
  failed(s) { $('msg').textContent = s; $('load').classList.add('bad'); this.set('pct', ''); }
  skyline() { // 引擎載入前的靜態夜景剪影
    const c = $('sky'), w = c.width = Math.min(1600, innerWidth), h = c.height = Math.min(1000, innerHeight), g = c.getContext('2d'); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#0a0709'; g.fillRect(0, 0, w, h);
    for (let l = 0; l < 3; l++) for (let x = -20; x < w;) { const bw = 34 + rnd() * 80, bh = h * (0.2 + rnd() * rnd() * (0.62 - l * 0.13)); g.fillStyle = ['#1c0d15', '#140910', '#0b0508'][l]; g.fillRect(x, h - bh, bw, bh); const col = [C, '#ff2a6d', '#ffb35c', Y][Math.floor(rnd() * 4)]; for (let i = 0; i < bw * bh / 1500; i++) { g.globalAlpha = 0.12 + rnd() * 0.35; g.fillStyle = rnd() < 0.7 ? '#ffb87a' : col; g.fillRect(x + 4 + Math.floor(rnd() * (bw - 10) / 7) * 7, h - bh + 6 + Math.floor(rnd() * bh / 9) * 9, 4, 3); } if (rnd() < 0.3) { g.globalAlpha = 0.8; g.fillStyle = col; g.fillRect(x + bw * 0.3, h - bh * 0.85, 3, bh * 0.35); } g.globalAlpha = 1; x += bw + rnd() * 6; }
  }
  /** 引擎與世界就緒後呼叫一次；game 也可以之後再用 bind() 補上 */
  attach({ E, pl, tr, game = null }) {
    this.E = E; this.pl = pl; this.tr = tr; this.base = this.drawBase(); this.applyVol();
    const q = this.h.opts.find((o) => o.k === 'q'); $('qual').insertAdjacentHTML('beforeend', q.list().map((n, i) => `<label class="k"><input type="radio" name="q" value="${i}" ${i === q.get() ? 'checked' : ''}>${n}</label>`).join('')); $('qual').addEventListener('change', (e) => q.set(+e.target.value));
    this.keys();
    if (game) this.bind(game); $('load').hidden = true; $('menu').hidden = false; $('sky').classList.add('off'); if (this.dev === 'pad') this.first();
  }
  bind(game) { this.game = game; if (game.story) { game.story.onUi = (k, d) => this.talk(k, d); $('call').onclick = (e) => { const b = e.target.closest('button'); if (b) { b.blur(); this.reply(+b.dataset.n); } else game.story.skip(); }; } game.onEvent = (t, d) => this.event(t, d); const s = game.state; this.cash = s.money; if (s.rep > 0) { $('save').hidden = false; $('save').textContent = `上次進度　${cash(s.money)}　聲望等級 ${s.level ?? 1}`; } }
  start() { this.glitch(0.8); this.mode = 'drive'; $('intro').classList.add('off'); setTimeout(() => { $('intro').hidden = true; $('sky').remove(); }, 500); $('hud').hidden = $('tools').hidden = false; $('touch').hidden = !this.touch; document.activeElement?.blur(); GP.swallow(); }
  // ---------- 目前使用的裝置 ----------
  get touch() { return this.dev === 'touch'; }
  hint(k) { const h = HINT[k]; if (!h) return this.dev === 'kb' ? k.toUpperCase() : ''; return this.dev === 'pad' ? glyph(h[1]) : this.touch ? h[2] || '' : h[0]; }
  kbd(k) { return `<kbd data-h="${k}">${this.hint(k)}</kbd>`; }
/** 開始畫面右下角的系統資訊：都是真的數值 */
  keys() { const E = this.E; if (E?.ow && this.mode === 'intro') $('sys').innerHTML = `<span>${esc(E.gpu.name)}</span><span>${E.ow} × ${E.oh}　即時光線追蹤</span>`; }
  /** 標誌故障：平常靜止，每隔幾秒切片錯位一次，背景跟著撕裂 */
  titleGlitch() { const go = () => { if (this.mode !== 'intro') return; this.keys(); if (!document.hidden) this.glitch(0.4); setTimeout(go, 3800 + Math.random() * 4200); }; setTimeout(go, 900); }
  glitch(k) { if (!this.glOn || matchMedia('(prefers-reduced-motion:reduce)').matches) return; this.h.glitch?.(k); if (this.mode === 'intro') { const l = document.querySelector('.logo'); l.classList.remove('gl'); void l.offsetWidth; l.classList.add('gl'); } }
  /** 換裝置：整個介面的提示與觸控按鈕一起換 */
  setDev(d) {
    const ps = d === 'pad' && GP.ps; if (d === this.dev && ps === this.psOn) return; const old = this.dev; this.dev = d; this.psOn = ps; const c = document.body.classList; c.toggle('touch', d === 'touch'); c.toggle('pad', d === 'pad'); this.h.device?.(d, old); $('touch').hidden = !this.touch || this.mode === 'intro';
    for (const e of document.querySelectorAll('[data-h]')) e.innerHTML = this.hint(e.dataset.h); this.photoHint(); this.keys(); if (this.mode === 'menu') { this.renderTab(); if (d === 'pad' && !document.activeElement?.closest?.('#pmb')) this.first(); } else if (this.mode === 'intro' && d === 'pad' && !$('menu').hidden) this.first();
    const a = document.activeElement; for (const e of document.querySelectorAll('.pf')) e.classList.remove('pf'); if (d === 'pad' && a !== document.body) a?.classList.add('pf');
  }
  get root() { return this.mode === 'intro' ? $('menu') : this.mode === 'photo' ? $('phb') : $('pm'); }
  /** 手把進入一個畫面時的起始選項：目前選中的優先 */
  first() { if (this.mode === 'menu' && this.tab === 'map') { this.cross = true; document.activeElement?.blur(); this.drawBig(); return; } const r = this.mode === 'menu' ? $('pmb') : this.root, L = [...r.querySelectorAll('button,input')].filter((b) => b.offsetParent && b.getAttribute('role') !== 'tab'); const e = (this.mode === 'menu' && this.tab === 'car' && L.find((b) => b.getAttribute('aria-checked') === 'true')) || L[0]; if (e) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); } else document.activeElement?.blur(); }
  get frozen() { return this.mode === 'menu' || this.mode === 'photo'; }
  get garage() { return this.mode === 'menu' && this.tab === 'car'; }
  get photo() { return this.mode === 'photo'; }

  // ---------- 提示 ----------
  set(id, s) { if (this.txt.get(id) !== s) { this.txt.set(id, s); $(id).textContent = s; } }
  toast(s, ms = 1600) { const t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), ms); }
  pop(label, pts, mult) { const c = $('combo'); c.innerHTML = `<b>${esc(label)}</b>${pts != null ? `<i>${typeof pts === 'number' ? num(pts) : esc(pts)}</i>` : ''}${mult > 1 ? `<em>×${+(+mult).toFixed(1)}</em>` : ''}`; c.classList.add('on'); clearTimeout(this.ct); this.ct = setTimeout(() => c.classList.remove('on'), 1400); }
  hudHidden(v = !document.body.classList.contains('nohud')) { document.body.classList.toggle('nohud', v); }
  applyParts() { for (const [k] of PARTS) document.body.classList.toggle('no-' + k, !this.parts[k]); }
  hideCard() { $('card').hidden = true; clearTimeout(this.kt); }
  card(ok, title, name, rows, ms = 6500) { const c = $('card'); c.className = 'k ' + (ok ? 'ok' : 'bad'); c.innerHTML = `<h2>${esc(title)}</h2>${name ? `<p>${esc(name)}</p>` : ''}<dl>${rows.filter((r) => r && r[1] != null && r[1] !== '').map(([k, v, hi]) => `<div${hi ? ' class="hi"' : ''}><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><i style="animation-duration:${ms}ms"></i>`; c.hidden = false; clearTimeout(this.kt); this.kt = setTimeout(() => this.hideCard(), ms); }
  /** 遊戲事件；data 的欄位都是選用的 */
  event(type, d = {}) {
    if (typeof d === 'string') d = { text: d }; d ||= {}; const n = d.name ?? '', t = d.time ?? d.elapsed;
    if (type === 'toast' && /^(\d|出發！)$/.test(d.text)) { this.count(d.text); return; } // 起跑倒數
    if (['checkpoint', 'complete', 'fail', 'money', 'busted', 'escaped', 'drift', 'nearmiss', 'start'].includes(type) && !d.lost || (type === 'heat' && d.up !== false)) this.h.audio?.sfx?.(type);
    if (type === 'accept') { this.hideCard(); if (d.far) this.toast('已接受：' + n, 2200); } else if (type === 'start') { this.hideCard(); this.toast(d.text || '任務開始：' + n, 2200); }
    else if (type === 'checkpoint') this.toast(d.text || `檢查點 ${d.i}/${d.n}`, 1300);
    else if (type === 'complete') this.card(true, '任務完成', n, [['成績', d.note || (t ? clock(t) : d.score ? num(d.score) : '')], ['獎金', d.reward != null ? '+' + cash(d.reward) : null, 1], ['聲望', d.rep ? '+' + d.rep : null, 1], d.record ? ['紀錄', d.first ? '首次完成' : '刷新個人最佳', 1] : null]);
    else if (type === 'fail') this.card(false, '任務失敗', n, [['原因', d.reason ?? d.text]], 5000);
    else if (type === 'busted') this.card(false, '遭到逮捕', '', [['罰款', d.fine != null ? '-' + cash(d.fine) : d.text]], 5000);
    else if (type === 'money') this.money(d.total ?? this.game?.state.money, d.delta);
    else if (type === 'drift') { if (d.lost) this.pop('連段中斷'); else this.pop('甩尾', d.score, d.combo); } else if (type === 'nearmiss') this.pop('驚險擦身', d.reward != null ? '+' + cash(d.reward) : null, d.n ?? d.combo);
    else if (d.text) this.toast(d.text, d.ms ?? 1900); // heat、escaped、toast 與日後新增的事件
    if (this.mode === 'menu') this.renderTab();
  }
  // ---------- 通話 ----------
  talk(k, d) {
    const c = $('call'), A = this.h.audio, show = (id, cls) => { const p = CAST[id] || CAST.ye; this.who = id; c.className = cls; c.style.setProperty('--w', p.col); this.set('cn', p.name); this.set('cr', p.role); c.hidden = false; A?.talk?.(true); this.face(); };
    if (k === 'ring') { show(d, 'ring'); this.set('cx', '來電中'); $('cc').innerHTML = ''; A?.sfx?.('ring'); }
    else if (k === 'line') { show(d.who, ''); this.set('cx', d.text); $('cc').innerHTML = ''; A?.sfx?.('talk'); }
    else if (k === 'choice') { const L = d.nav ? this.game.cur.open.map((o) => [o.name, o.hint]) : d.c.map((o) => [o[0]]); c.className = d.nav ? 'ask nav' : 'ask'; if (c.hidden) { show('ye', c.className); } if (d.nav) this.set('cx', '要開去哪裡？'); $('cc').innerHTML = L.map(([t, h], i) => `<button data-n="${i}">${this.kbd('r' + (i + 1))}<span>${esc(t)}${h ? `<small>${esc(h)}</small>` : ''}</span></button>`).join(''); A?.sfx?.('ui'); }
    else if (k === 'quiet') { if (!this.game.story.q.length) { c.hidden = true; A?.talk?.(false); } }
    else if (k === 'sms') { this.toast(`${CAST[d.who].name}：${d.text}`, 5200); A?.sfx?.('sms'); }
    else if (k === 'unlock') this.toast(`新主線：${d.name}`, 3000);
    else if (k === 'ending') { this.endPage = true; if (this.mode === 'drive') this.openMenu('story'); }
  }
  reply(i) { if (this.game?.story.answer(i)) this.h.audio?.sfx?.('accept'); }
  face() { // 全像通話的半身像：純幾何剪影加掃描線；夜鶯與錄音沒有臉，只有聲波
    const g = $('cf').getContext('2d'), p = CAST[this.who] || CAST.ye, t = performance.now() / 1000, on = !!this.game?.story.line, S = 144; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#121019'; g.fillRect(0, 0, S, S); const poly = (a, f) => { g.beginPath(); a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = f; g.fill(); };
    if (p.look < 0) { g.fillStyle = p.col; for (let i = 0; i < 21; i++) { const e = 1 - Math.abs(i - 10) / 11, h = 3 + (on ? 46 : 7) * e * Math.abs(Math.sin(t * (5 + i % 4) + i * 1.7) * Math.sin(t * 2.3 + i * 0.6)); g.globalAlpha = 0.45 + 0.55 * e; g.fillRect(10 + i * 6, 72 - h, 3, h * 2); } g.globalAlpha = 1; }
    else { const y = Math.sin(t * 1.4) * 1.5, L = p.look, dk = '#3a3245', md = '#8a7c92'; g.save(); g.translate(0, y); poly([[14, 144], [24, 112], [56, 100], [88, 100], [120, 112], [130, 144]], dk); poly([[58, 84], [86, 84], [90, 108], [72, 118], [54, 108]], md); poly([[46, 40], [58, 28], [86, 28], [98, 40], [97, 68], [84, 90], [72, 95], [60, 90], [47, 68]], md); poly([[72, 28], [86, 28], [98, 40], [97, 68], [84, 90], [72, 95]], '#5b5064'); g.fillStyle = p.col;
      if (L === 0) { poly([[44, 44], [48, 24], [72, 14], [96, 24], [100, 44], [84, 34], [60, 34]], '#0f0c12'); g.beginPath(); g.arc(72, 12, 13, 0, 7); g.fillStyle = '#0f0c12'; g.fill(); g.fillStyle = p.col; g.fillRect(84, 3, 22, 3); g.fillRect(54, 54, 14, 3); g.fillRect(77, 54, 14, 3); g.fillRect(44, 66, 3, 9); }
      else if (L === 1) { poly([[42, 50], [44, 26], [66, 16], [100, 24], [103, 56], [96, 40], [66, 36], [50, 42]], '#0f0c12'); g.strokeStyle = p.col; g.lineWidth = 3; for (const x of [60, 85]) { g.beginPath(); g.arc(x, 55, 10, 0, 7); g.stroke(); } g.fillRect(70, 53, 5, 3); }
      else if (L === 2) { poly([[40, 78], [42, 30], [70, 14], [102, 28], [106, 84], [96, 74], [95, 44], [60, 38], [49, 52], [48, 82]], p.col); poly([[50, 48], [94, 48], [92, 60], [74, 63], [70, 63], [52, 60]], '#0b090d'); g.fillStyle = '#fff'; g.fillRect(56, 52, 9, 2); g.fillRect(79, 52, 9, 2); }
      else if (L === 4) { poly([[42, 44], [46, 22], [72, 12], [98, 22], [102, 44], [72, 36]], p.col); poly([[98, 34], [118, 28], [112, 44], [100, 44]], p.col); g.fillStyle = '#e8e0e6'; poly([[56, 70], [72, 66], [88, 70], [90, 77], [72, 73], [54, 77]], '#d8ccd4'); g.fillStyle = '#0b090d'; g.fillRect(56, 54, 11, 2); g.fillRect(78, 54, 11, 2); }
      else if (L === 5) { poly([[44, 46], [46, 24], [72, 15], [98, 24], [100, 46], [92, 34], [54, 32]], '#c9c3cf'); poly([[50, 64], [94, 64], [90, 86], [72, 94], [54, 86]], '#cfe9e0'); g.strokeStyle = p.col; g.lineWidth = 4; g.beginPath(); g.arc(84, 52, 9, 0, 7); g.stroke(); g.fillStyle = p.col; g.fillRect(82, 50, 5, 5); g.fillRect(93, 48, 10, 4); g.fillStyle = '#0b090d'; g.fillRect(55, 52, 12, 2); }
      else if (L === 6) { poly([[30, 112], [34, 40], [72, 6], [110, 40], [114, 112], [96, 90], [98, 44], [72, 28], [46, 44], [48, 90]], '#262038'); poly([[48, 48], [96, 48], [94, 61], [50, 61]], '#0b090d'); g.fillStyle = p.col; for (const x of [54, 64, 74, 84]) g.fillRect(x, 53, 6, 3); }
      else if (L === 7) { poly([[42, 42], [48, 20], [72, 12], [96, 20], [102, 42]], p.col); poly([[38, 42], [108, 42], [118, 49], [70, 47], [38, 47]], '#0f0c12'); g.fillStyle = '#0f0c12'; g.fillRect(66, 22, 12, 12); g.fillStyle = '#fff'; g.fillRect(57, 54, 8, 5); g.fillRect(80, 54, 8, 5); g.fillStyle = '#0b090d'; g.fillRect(60, 54, 4, 5); g.fillRect(83, 54, 4, 5); }
      else if (L === 8) { poly([[42, 54], [42, 28], [72, 12], [102, 28], [102, 54], [92, 36], [52, 36]], '#b9b2c0'); g.beginPath(); g.arc(98, 16, 11, 0, 7); g.fillStyle = '#b9b2c0'; g.fill(); poly([[45, 32], [99, 32], [97, 43], [47, 43]], p.col); g.fillStyle = '#0b090d'; g.fillRect(53, 35, 16, 5); g.fillRect(76, 35, 16, 5); g.fillRect(56, 55, 11, 2); g.fillRect(78, 55, 11, 2); g.fillStyle = p.col; g.fillRect(88, 60, 2, 13); }
      else if (L === 9) { poly([[52, 70], [92, 70], [86, 90], [72, 96], [58, 90]], '#4b4354'); g.fillStyle = p.col; g.fillRect(50, 34, 26, 2); g.fillRect(74, 34, 2, 10); g.fillRect(94, 46, 9, 14); g.fillRect(94, 62, 3, 16); g.fillRect(80, 77, 16, 2); g.fillStyle = '#0b090d'; g.fillRect(55, 54, 12, 2); g.fillRect(78, 54, 12, 2); }
      else if (L === 10) { poly([[46, 44], [54, 10], [66, 22], [76, 4], [84, 22], [98, 14], [98, 44], [72, 34]], p.col); poly([[48, 48], [70, 48], [68, 62], [52, 62]], '#0b090d'); poly([[74, 48], [96, 48], [92, 62], [76, 62]], '#0b090d'); g.fillStyle = '#2a2333'; g.fillRect(34, 44, 13, 26); g.fillRect(97, 44, 13, 26); g.fillStyle = p.col; g.fillRect(37, 50, 4, 14); g.fillRect(103, 50, 4, 14); }
      else { poly([[45, 42], [50, 24], [74, 18], [97, 26], [99, 42], [88, 32], [58, 34]], '#5d5966'); poly([[56, 106], [72, 122], [88, 106], [98, 144], [46, 144]], '#0b090d'); poly([[69, 118], [75, 118], [78, 144], [66, 144]], p.col); g.fillRect(55, 54, 12, 2); g.fillRect(78, 54, 12, 2); }
      g.fillStyle = '#0b090d'; g.fillRect(65, 77, 14, on ? 2 + Math.abs(Math.sin(t * 13)) * 4 : 2); g.restore(); }
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(0,0,0,.38)'; for (let y = (t * 14 % 4) | 0; y < S; y += 4) g.fillRect(0, y, S, 1.6); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.1; g.fillStyle = p.col; g.fillRect(0, 0, S, S); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (Math.sin(t * 2.1) > 0.93) { const y = (t * 97 % 110) | 0; g.drawImage(g.canvas, 0, y, S, 14, 7, y, S, 14); }
  }
  count(s) { const c = $('count'); c.textContent = s; c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); this.h.audio?.sfx?.(s === '出發！' ? 'accept' : 'ui'); }
  money(total, delta) { if (total == null) return; delta ??= this.cash == null ? 0 : total - this.cash; this.cash = total; if (!delta) return; const c = $('cash'); c.innerHTML = `${cash(total)} <b class="${delta < 0 ? 'neg' : ''}">${delta > 0 ? '+' : '-'}${cash(Math.abs(delta))}</b>`; c.classList.add('on'); clearTimeout(this.mt); this.mt = setTimeout(() => c.classList.remove('on'), 3200); }

  // ---------- 每幀 ----------
  frame(dt) { // 行駛中每幀呼叫；dt 為真實秒數
    const { pl } = this; this.fps = lerp(this.fps || 1 / Math.max(dt, 1e-3), 1 / Math.max(dt, 1e-3), 0.06); this.set('num', String(Math.round(Math.abs(pl.speed) * 3.6))); $('rpm').firstChild.style.width = Math.round(clamp(pl.rpm, 0, 1) * 20) * 5 + '%'; $('nos').firstChild.style.width = pl.boost * 100 + '%'; this.set('gear', pl.speed < -0.5 ? 'R' : String(pl.gear));
    this.t += dt; if (this.t < 0.05) return; this.t = 0;
    const wy = pl.on && Math.abs(pl.y) > 3 ? BY[pl.on.id] : null, d = wy ? wy.id : districtOf(pl.x, pl.z); if (d !== this.district) { this.district = d; const n = wy ? [wy.name, wy.en] : DISTRICT_NAME[d] || [d, '']; this.set('pz', n[0]); this.set('pe', n[1]); $('place').classList.remove('show'); void $('place').offsetWidth; $('place').classList.add('show'); }
    if (this.wp && !this.game && Math.hypot(this.wp.x - pl.x, this.wp.z - pl.z) < 16) { this.wp = null; this.toast('已到達導航點'); }
    this.set('clk', this.clk()); this.set('pos', this.pos()); if (this.perf) this.set('perf', this.perfText('\n')); this.hud(); this.mini();
  }
  clk() { const m = (160 + this.h.time() / 10) % 600; return pad((19 + Math.floor(m / 60)) % 24) + ':' + pad(Math.floor(m % 60)); } // 遊戲內時間：19:00–05:00 之間循環
  pos() { const f = (v) => (v < 0 ? '-' : '') + pad(Math.abs(Math.round(v)), 3); return `X${f(this.pl.x)} Y${f(this.pl.z)}`; }
  perfText(j) { const E = this.E; return [`${Math.round(this.fps)} FPS`, E.tq?.ms ? `顯卡 ${E.tq.ms.toFixed(1)} ms` : '', `輸出 ${E.ow}×${E.oh}`, `渲染 ${E.w}×${E.h}`, `光追 ${E.rw}×${E.rh}`].filter(Boolean).join(j); }
  /** 定速顯示：0 = 關閉 */
  cruise(v) { const b = $('cru'); b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', !!v); this.set('cru', v ? `定速 ${v}` : '定速'); }
  hud() {
    const s = this.game?.state, heat = s?.heat | 0, tl = s?.timeLeft, on = !!s && !!(s.mode || s.book || (heat && (s.objective || tl != null))); $('mission').hidden = !on; $('mission').classList.toggle('hot', heat > 0);
    if (on) { this.set('mt', s.title || (s.mode ? ty(s.mode)[0] : '警方搜索中')); this.set('mo', s.objective || ''); this.set('mc', tl != null ? clock(tl) : s.elapsed != null ? clock(s.elapsed) : ''); $('mc').classList.toggle('low', tl != null && tl < 10); this.set('mp', [s.distance != null ? metres(s.distance) : '', s.progress && !/\d\/\d/.test(s.objective) ? `${s.progress[0]}/${s.progress[1]}` : '', s.score != null ? num(s.score) + ' 分' : ''].filter(Boolean).join('　'));
      const w = s.wanted, v = w ? (w.bust > 0.02 ? w.bust : w.hidden ? w.escape : 0) : 0; $('wb').hidden = !v; if (v) { const b = w.bust > 0.02; $('wb').className = b ? 'bust' : ''; this.set('wt', b ? '逮捕中' : '躲藏中'); $('wb').lastElementChild.firstChild.style.width = v * 100 + '%'; } }
    if (heat !== this.heat) { this.heat = heat; $('heat').hidden = !heat; $('heat').setAttribute('aria-label', `通緝 ${heat} 級`); $('heat').innerHTML = '<span>通緝</span>' + Array.from({ length: 5 }, (_, i) => `<i class="${i < heat ? 'on' : ''}"></i>`).join(''); }
    if (s) { if (s.money !== this.cash) this.money(s.money); const h = s.health ?? 1; $('hp').hidden = h > 0.98; $('hp').firstChild.style.width = clamp(h, 0, 1) * 100 + '%'; $('hp').classList.toggle('low', h < 0.3); }
    if (!$('call').hidden) { this.face(); const st = this.game.story, q = st.choice; $('cb').firstChild.style.width = q && !q.nav ? clamp(st.left / st.total, 0, 1) * 100 + '%' : '0'; }
    const near = s?.near, key = near ? String(near.id) : ''; if (key !== this.nearId) { this.nearId = key; $('near').hidden = !near; if (near) $('near').innerHTML = `${this.kbd('e')}<span><b>${esc(near.name)}</b><small><span class="nt">接受任務　</span>${esc(near.typeName || ty(near.type)[0])}</small></span>${near.reward ? `<em>${cash(near.reward)}</em>` : ''}`; }
  }

  // ---------- 地圖 ----------
  cells() { // 街區範圍與分區名稱位置，只算一次
    if (this._c) return this._c; const cs = [], lab = {}; for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) { const x = (i + 0.5) * P, z = (j + 0.5) * P, l = (lab[districtOf(x, z)] ||= [0, 0, 0]); cs.push([i * P + halfW(i), j * P + halfW(j), (i + 1) * P - halfW(i + 1), (j + 1) * P - halfW(j + 1)]); l[0] += x; l[1] += z; l[2]++; }
    return (this._c = { cs, lab: Object.entries(lab).map(([d, l]) => ({ n: DISTRICT_NAME[d] || [d, ''], x: l[0] / l[2], z: l[1] / l[2] })) }); }
  world(g, px, box) { // 以公尺座標畫底圖：道路留黑，建築是細紅框；px = 一個像素幾公尺，box = 可視範圍
    const H = HALF(), see = (a, b, c, d) => !box || (c > box[0] && a < box[2] && d > box[1] && b < box[3]); g.fillStyle = BG; g.fillRect(-H, -H, H * 2, H * 2); if (City.WATER_Z) { g.fillStyle = 'rgba(60,150,220,.17)'; g.fillRect(-H, -H, H * 2, H + City.WATER_Z); } g.fillStyle = 'rgba(255,90,110,.055)'; for (const c of this.cells().cs) if (see(...c)) g.fillRect(c[0], c[1], c[2] - c[0], c[3] - c[1]);
    g.beginPath(); for (const s of this.E.city.solids) if (s.hx >= 1 && !s.yaw && see(s.x - s.hx, s.z - s.hz, s.x + s.hx, s.z + s.hz)) g.rect(s.x - s.hx, s.z - s.hz, s.hx * 2, s.hz * 2); g.fillStyle = 'rgba(255,70,95,.08)'; g.fill(); g.strokeStyle = 'rgba(255,92,114,.72)'; g.lineWidth = px; g.stroke();
    for (const w of [...WAYS].sort((a, b) => !!b.flat - !!a.flat)) { g.beginPath(); w.S.forEach((q, i) => (i ? g.lineTo(q.x, q.z) : g.moveTo(q.x, q.z))); g.lineJoin = g.lineCap = 'round'; if (w.flat) { g.strokeStyle = 'rgba(255,92,114,.72)'; g.lineWidth = 17 + px * 2; g.stroke(); g.strokeStyle = BG; g.lineWidth = 17; g.stroke(); } else if (w.coil) { g.strokeStyle = w.up ? 'rgba(252,238,10,.75)' : 'rgba(5,217,232,.8)'; g.lineWidth = Math.max(4, px * 1.6); g.stroke(); const [x, z] = w.coil.c; g.fillStyle = BG; g.beginPath(); g.arc(x, z, 11, 0, 7); g.fill(); g.fillStyle = g.strokeStyle; g.font = '900 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', x, z + 1); } else if (w.up) { g.strokeStyle = 'rgba(8,6,10,.9)'; g.lineWidth = Math.max(16, px * 5); g.stroke(); g.strokeStyle = 'rgba(252,238,10,.62)'; g.lineWidth = Math.max(9, px * 2.4); g.stroke(); } else { g.strokeStyle = 'rgba(5,217,232,.6)'; g.lineWidth = Math.max(7, px * 2); g.lineCap = 'butt'; g.setLineDash([Math.max(18, px * 6), Math.max(10, px * 4)]); g.stroke(); g.setLineDash([]); } } // 高架：黃實線；地下：青虛線
    if (RAIL_Z != null) { g.strokeStyle = 'rgba(241,239,240,.5)'; g.lineWidth = Math.max(1.5, px * 1.5); g.setLineDash([10, 7]); g.beginPath(); g.moveTo(-H, RAIL_Z); g.lineTo(H, RAIL_Z); g.stroke(); g.setLineDash([]); } }
  drawBase() { const H = HALF(), S = Math.min(2400, H * 3), c = document.createElement('canvas'), k = S / (H * 2); c.width = c.height = S; const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, S / 2, S / 2); this.world(g, 1.5 / k); return c; }
  target() { return this.game ? this.game.state.target : this.wp; }
  route(g, w) { const r = this.game?.route; if (!r?.length) return; const line = () => { g.beginPath(); g.moveTo(this.pl.x, this.pl.z); for (const p of r) g.lineTo(p.x, p.z); g.stroke(); }; g.lineJoin = 'miter'; g.strokeStyle = BG; g.lineWidth = w * 2; line(); g.strokeStyle = Y; g.lineWidth = w; line(); }
  icon(g, type, x, y, r, on) { g.fillStyle = on ? Y : BG; g.strokeStyle = Y; g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = on ? BG : Y; g.font = `900 ${r * 0.92}px ${CJK}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ty(type)[1], x, y + r * 0.06); }
  arrow(g, x, y, a, s, col) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.strokeStyle = BG; g.lineWidth = s * 0.3; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.4); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  mini() {
    if (!this.parts.map || document.body.classList.contains('nohud')) return; const g = $('mm').getContext('2d'), { pl, game: G } = this, cx = 180, cy = 222, H = HALF(), z = (this.mz = lerp(this.mz || 1.7, 1.75 - clamp(Math.abs(pl.speed) / 60, 0, 1) * 0.65, 0.05)), a = pl.yaw + Math.PI, ca = Math.cos(a) * z, sa = Math.sin(a) * z;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = BG; g.fillRect(0, 0, 360, 360); g.translate(cx, cy); g.rotate(a); g.scale(z, z); g.translate(-pl.x, -pl.z); g.drawImage(this.base, -H, -H, H * 2, H * 2); this.route(g, 7 / z);
    g.fillStyle = 'rgba(241,239,240,.75)'; g.beginPath(); for (const q of this.tr.cars) if (Math.abs(q.x - pl.x) + Math.abs(q.z - pl.z) < 260) { g.moveTo(q.x + 2.2, q.z); g.arc(q.x, q.z, 2.2, 0, 7); } g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
    const at = (x, w) => { const dx = x - pl.x, dz = w - pl.z; return [cx + dx * ca - dz * sa, cy + dx * sa + dz * ca]; }, inb = (p) => p[0] > 4 && p[0] < 356 && p[1] > 4 && p[1] < 356;
    if (G) {
      for (const m of G.markers || []) { if (m.kind === 'start' || m.kind === 'way') continue; const p = at(m.x, m.z); if (!inb(p)) continue; g.strokeStyle = css(m.col); g.lineWidth = 5; g.beginPath(); g.arc(p[0], p[1], Math.max(8, (m.r || 6) * z), 0, 7); g.stroke(); }
      if (!G.state.type && !G.state.mode) for (const m of G.missions || []) { const p = at(m.x, m.z); if (inb(p)) this.icon(g, kd(m), p[0], p[1], 24, m.id === G.state.near?.id); }
      (G.cops || []).forEach((q, i) => { const p = at(q.x, q.z), idle = q.siren === false, o = idle ? [...p, null] : this.edge(p, cx, cy); if (idle && !inb(p)) return; this.arrow(g, o[0], o[1], o[2] ?? a - q.yaw + Math.PI, idle ? 13 : 17, idle || (i + (performance.now() / 350 | 0)) % 2 ? '#4d8bff' : R); });
    }
    const o = this.foot?.own; if (o) { const p = this.edge(at(o.x, o.z), cx, cy); g.fillStyle = Y; g.strokeStyle = BG; g.lineWidth = 5; g.strokeRect(p[0] - 14, p[1] - 14, 28, 28); g.fillRect(p[0] - 14, p[1] - 14, 28, 28); g.fillStyle = BG; g.font = `900 20px ${CJK}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('車', p[0], p[1] + 1); }
    const t = this.target(); if (t) { const p = at(t.x, t.z), o = this.edge(p, cx, cy); if (o[2] != null) this.arrow(g, o[0], o[1], o[2], 24, C); else { g.strokeStyle = BG; g.lineWidth = 10; const r = 13; g.beginPath(); g.moveTo(p[0], p[1] - r); g.lineTo(p[0] + r, p[1]); g.lineTo(p[0], p[1] + r); g.lineTo(p[0] - r, p[1]); g.closePath(); g.stroke(); g.fillStyle = C; g.fill(); } }
    this.arrow(g, cx, cy, 0, 20, INK);
  }
  edge(p, cx, cy) { const dx = p[0] - cx, dy = p[1] - cy, m = 28, k = Math.min(dx > 0 ? (360 - m - cx) / dx : dx < 0 ? (m - cx) / dx : 9, dy > 0 ? (360 - m - cy) / dy : dy < 0 ? (m - cy) / dy : 9); return k >= 1 ? [p[0], p[1], null] : [cx + dx * k, cy + dy * k, Math.atan2(dx, -dy)]; }

  // ---------- 暫停選單 ----------
  buildMenu() {
    this.tabs = { map: '地圖', story: '主線', jobs: '任務', car: '車庫', shop: '改裝', radio: '電台', set: '設定', help: '操作' }; $('pm').innerHTML = `<header><nav role="tablist" aria-label="選單分頁"></nav><button id="pmx" class="k pri">繼續駕駛${this.kbd('close')}</button></header><div id="pmt"></div><div id="pmb"></div><footer><span id="pmh"></span><span id="pmp"></span><claude-share></claude-share></footer>`; $('pmx').onclick = () => this.closeMenu(); this.nav = $('pm').querySelector('nav');
    this.nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.setTab(b.dataset.t); }); $('pmb').addEventListener('click', (e) => { if (e.target.id === 'bt' || e.target.id === 'lt') { this.h[e.target.id === 'bt' ? 'bench' : 'limit']((t) => { this.bo = t; const o = $('bo'); if (o) { o.hidden = false; o.textContent = t; } }); return; } this.click(e); });
    $('pmb').addEventListener('input', (e) => { const v = e.target.dataset.vol; if (!v) return; this.vol[v] = +e.target.value; e.target.style.setProperty('--v', this.vol[v] * 100 + '%'); e.target.nextElementSibling.textContent = Math.round(this.vol[v] * 100); this.applyVol(); this.h.store.set('nh-vol', JSON.stringify(this.vol)); });
  }
  applyVol() { const a = this.h.audio; if (a?.setVolume) for (const k in this.vol) a.setVolume(k, this.vol[k]); }
  tabList() { return Object.keys(this.tabs).filter((t) => (t === 'radio' ? !!this.h.audio?.stations?.length : this.game || !['jobs', 'shop', 'story'].includes(t))); }
  openMenu(tab = this.tab) { if (this.mode !== 'drive') return; this.h.release(); this.h.wake(); this.mode = 'menu'; this.view = null; this.cross = false; $('pm').hidden = false; document.body.classList.add('paused'); this.setTab(this.tabList().includes(tab) ? tab : 'map'); }
  closeMenu() { if (this.mode !== 'menu') return; this.sure = false; this.leaveCar(); this.mode = 'drive'; $('pm').hidden = true; document.body.classList.remove('paused'); document.activeElement?.blur(); GP.swallow(); }
  setTab(t) { if (t !== 'car') this.leaveCar(); this.tab = t; $('pm').classList.toggle('see', t === 'car'); const L = this.tabList(); this.nav.innerHTML = this.kbd('prev') + L.map((k) => `<button role="tab" data-t="${k}" aria-selected="${k === t}">${this.tabs[k]}</button>`).join('') + this.kbd('next'); this.renderTab(true); if (this.dev === 'pad') this.first(); else this.nav.querySelector('[aria-selected=true]').focus({ preventScroll: true }); }
  renderTab(fresh) {
    const b = $('pmb'), s = this.game?.state, all = () => [...b.querySelectorAll('button,input')], keep = !fresh ? all().indexOf(document.activeElement) : -1, top = b.querySelector('.scroll')?.scrollTop || 0, t = this.tab, D = DISTRICT_NAME[districtOf(this.pl.x, this.pl.z)] || ['', ''];
    $('pmt').innerHTML = `<small>${pad(this.tabList().indexOf(t) + 1)}</small><h2>${this.tabs[t]}</h2><i></i>${s ? `<b>${cash(s.money)}</b><span>聲望等級 ${s.level ?? 1}${s.repNext ? `<small>${num(s.rep)}/${num(s.repNext)}</small>` : ''}</span>` : ''}`; b.className = 'p-' + t; b.innerHTML = { map: () => this.tMap(), story: () => this.tStory(), jobs: () => this.tJobs(), car: () => this.tCar(), shop: () => this.tShop(), radio: () => this.tRadio(), set: () => this.tSet(), help: () => this.tHelp() }[t]();
    $('pmh').innerHTML = this.dev === 'pad' ? (t === 'map' ? [['LS', '移動準星'], ['A', '選任務／設定導航'], ['U D', '任務清單'], ['LT RT', '縮放'], ['X', '清除導航'], ['Y', '回到車子']] : [['LS', '選擇'], ['A', '確定'], ...(t === 'car' ? [['X', '車款／塗裝／車色'], ['RS', '旋轉'], ['LT RT', '縮放']] : [['RS', '捲動']]), ['B', '返回']]).map(([k, n]) => `<span>${glyph(k)}${n}</span>`).join('') : this.touch ? (t === 'map' ? '點任務可直接接受，點路面設定導航，雙指縮放' : t === 'car' ? '拖曳旋轉，雙指縮放' : '') : t === 'map' ? '點任務可直接接受，點路面設定導航　滾輪縮放　WASD 移動　Esc 繼續' : t === 'car' ? '拖曳旋轉　滾輪縮放　方向鍵選擇　Enter 確定　Esc 繼續' : '方向鍵選擇　Enter 確定　Esc 繼續'; $('pmp').textContent = t === 'set' ? this.perfText('　') : `${D[0]} ${D[1]}　${this.pos()}　${this.clk()}`;
    if (t === 'story') { const l = $('slog'); l.scrollTop = l.scrollHeight; } if (t === 'map') this.initBig(); if (t === 'car') this.initStage(); if (t === 'radio') this.fillTracks(); const sc = b.querySelector('.scroll'); if (sc && !fresh) sc.scrollTop = top; if (fresh) b.scrollTop = 0; if (keep >= 0) all()[keep]?.focus({ preventScroll: true });
  }
  sorted() { const p = this.pl; return (this.game?.missions || []).map((m) => ({ ...m, d: Math.hypot(m.x - p.x, m.z - p.z) })).sort((a, b) => !!b.story - !!a.story || a.d - b.d); }
  best(m) { return m.best ? `最佳 ${m.type === 'drift' ? num(m.best) + ' 分' : clock(m.best)}` : ''; }
  tMap() {
    const L = this.sorted(), t = this.target(), li = (st, n) => `<li><i style="${st}"></i>${n}</li>`; const nav = t && !this.game?.state.type; return `<div id="bigw" class="k"><canvas id="big" aria-label="城市地圖"></canvas><div id="bigb"><button class="k" data-z="1.5" aria-label="放大">+</button><button class="k" data-z="0.667" aria-label="縮小">−</button><button class="k" data-c="1" aria-label="回到車輛位置"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 1v5M10 14v5M1 10h5M14 10h5"/><circle cx="10" cy="10" r="4"/></svg></button></div></div>
    <aside class="scroll">${this.pickCard()}${nav && !this.game?.state.book ? `<button class="k wide" data-clear="1">清除導航<em>${metres(Math.hypot(t.x - this.pl.x, t.z - this.pl.z))}</em></button>` : ''}${L.length ? `<h3>附近任務</h3>${L.map((m) => `<button class="job" data-sel="${esc(m.id)}" aria-pressed="${m.id === this.sel}"><i class="dia">${ty(kd(m))[1]}</i><span><b>${esc(m.name)}</b><small>${ty(kd(m))[0]}　${metres(m.d)}</small></span>${m.reward ? `<em>${cash(m.reward)}</em>` : ''}</button>`).join('')}` : ''}
    <h3>圖例</h3><ul id="legend">${li('background:' + INK, '你的車')}${li('background:' + C, '導航點')}${this.game ? li(`background:${Y};height:3px`, '路線') + li(`border:1px solid ${Y};transform:rotate(45deg)`, '任務') + li(`background:linear-gradient(90deg,${R} 50%,#4d8bff 50%)`, '警車') : ''}${li('border-top:2px dashed ' + INK + ';height:0', '高架列車')}</ul></aside>`; }
  /** 地圖上選到的任務：看說明、直接接受，不必開到起點 */
  pickCard() { const G = this.game, bk = G?.state.book, m = G && !G.cur && G.missions.find((q) => q.id === (bk || this.sel)); if (!m) return ''; const t = SIDE[m.id], w = t && CLIENTS[G.story.lead(t)]; return `<section class="k pickm"><small>${ty(kd(m))[0]}${w ? `　委託人 ${w.name}` : ''}</small><b>${esc(m.name)}</b><p>${esc(m.desc)}</p><p class="n">${m.reward ? cash(m.reward) + '　' : ''}${metres(Math.hypot(m.x - this.pl.x, m.z - this.pl.z))}</p>${bk ? '<button class="k" data-abort="1">取消任務</button>' : `<button class="k pri" data-take="${esc(m.id)}">接受任務</button><button class="k" data-go="${esc(m.id)}">只導航</button>`}</section>`; }
  select(m) { this.sel = m.id; this.view.x = m.x; this.view.z = m.z; this.renderTab(); const b = document.querySelector('.pickm button'); if (b) { b.scrollIntoView({ block: 'nearest' }); if (this.dev !== 'touch') b.focus({ preventScroll: true }); } this.cross = false; }
  take(id) { if (this.game.accept(id)) { this.sel = null; this.h.manual?.(); this.h.audio?.sfx?.('accept'); this.closeMenu(); } else this.renderTab(); }
  tJobs() { const s = this.game.state, bk = !s.type && s.book; return `<div class="scroll">${bk || (s.type === undefined ? s.mode : s.type) ? `<section class="k active"><div><small>進行中</small><b>${esc(s.title || ty(s.mode)[0])}</b><p>${esc(s.objective)}</p></div><button class="k" data-abort="1">放棄任務</button></section>` : ''}<ul class="rows">${this.sorted().map((m) => `<li class="k"><i class="dia">${ty(kd(m))[1]}</i><div class="t"><b>${esc(m.name)}</b><p>${esc(m.desc)}</p></div><div class="n"><b>${m.reward ? cash(m.reward) : '主線'}</b><small>${this.best(m) || metres(m.d)}</small></div><button class="k pri" data-take="${esc(m.id)}" ${s.type || bk || s.heat ? 'aria-disabled="true"' : ''}>接受</button><button class="k" data-go="${esc(m.id)}">導航</button></li>`).join('') || '<li>目前沒有任務</li>'}</ul></div>`; }
  tStory() {
    const G = this.game, S = G.story, s = S.s, f = s.f, E = s.end && ENDS[s.end], now = S.step, open = G.cur?.open, busy = !!G.cur;
    const act = E ? `<section class="end"><small>結局</small><h3>${E.name}</h3>${E.text(f).map((t) => `<p>${t}</p>`).join('')}<p class="got">解鎖塗裝「${E.livery}」，在車庫的塗裝分頁</p><div class="acts"><button class="k pri" data-rw="0" ${busy ? 'aria-disabled="true"' : ''}>回到最後的抉擇</button><button class="k" data-rw="1" ${busy ? 'aria-disabled="true"' : ''}>${this.sure ? '確定重來？' : '從頭開始'}</button></div></section>`
      : `<section class="k active"><div><small>${CHAPTERS[now.ch]}</small><b>${s.called ? now.name : '等待來電'}</b><p>${esc(open ? '開到哪裡，就是哪個結局。可以隨時改變主意。' : G.cur?.m === now ? G.state.objective : s.called ? now.desc : busy || G.state.heat ? '手上的事忙完，就會有人打來。' : '開一段路，馬上會有人打來。')}</p></div>${s.called && !busy ? `<button class="k pri" data-go="${now.id}">導航</button>` : ''}</section>${open ? `<div class="acts">${open.map((o, i) => `<button class="k" role="radio" aria-checked="${G.cur.aim === i}" data-aim="${i}">${o.name}　${o.hint}</button>`).join('')}</div>` : ''}`;
    const log = s.log.map(([w, t, k]) => (w === 'you' ? `<li class="me">${esc(t)}</li>` : `<li${k ? ' class="sms"' : ''}><b style="color:${CAST[w]?.col}">${CAST[w]?.name || ''}${k ? '<small>訊息</small>' : ''}</b>${esc(t)}</li>`)).join('');
    return `<div class="scroll">${act}<ol id="chs">${CHAPTERS.map((n, c) => `<li><h3>第 ${c + 1} 章　${n}</h3><ul>${S.steps.map((m, i) => (m.ch !== c ? '' : `<li class="${i < s.i ? 'did' : i === s.i && s.called ? 'now' : ''}">${i < s.i || (i === s.i && s.called) ? m.name : '尚未開始'}</li>`)).join('')}</ul></li>`).join('')}</ol><p id="ends">看過的結局 ${s.ends.length}/3${s.ends.length ? '：' + s.ends.map((k) => ENDS[k].name).join('、') : ''}</p></div><aside><h3>通話與訊息</h3><ul class="scroll" id="slog">${log || '<li>還沒有紀錄</li>'}</ul></aside>`; }
  tShop() { const G = this.game, m = G.state.money, sum = this.pl.dmg?.sum || 0, hp = Math.round(100 * Math.min(G.health, 1 - Math.min(sum, 6) / 8)), ok = hp > 98, fee = G.fee(sum); return `<div class="scroll"><ul class="rows"><li class="k"><div class="t"><b>修車</b><p>恢復車況，裝回掉落的零件</p></div><span>車況 ${hp}%</span><button class="k ${ok ? '' : 'pri'}" data-a="k" ${ok ? 'aria-disabled="true"' : ''}>${ok ? '車況良好' : fee ? cash(Math.min(fee, m)) : '免費'}</button></li>${(this.game.shop || []).map((i) => { const full = i.level >= i.max; return `<li class="k"><div class="t"><b>${esc(i.name)}</b><p>${esc(i.desc)}</p></div><div class="pips" role="img" aria-label="等級 ${i.level}／${i.max}">${Array.from({ length: i.max }, (_, k) => `<i class="${k < i.level ? 'on' : ''}"></i>`).join('')}</div><button class="k ${full || m < i.price ? '' : 'pri'}" data-buy="${esc(i.id)}" ${full || m < i.price ? 'aria-disabled="true"' : ''}>${full ? '已滿級' : cash(i.price)}</button></li>`; }).join('')}</ul></div>`; }
  tSet() {
    const key = (k) => (k && k.length === 1 ? this.kbd(k) : ''), seg = (n, list, cur, attr, k) => `<div class="opt"><span>${n}${key(k)}</span><div class="seg" role="radiogroup" aria-label="${n}">${list.map((v, i) => `<button class="k" role="radio" aria-checked="${i === cur}" ${attr}="${i}">${esc(v)}</button>`).join('')}</div></div>`, a = this.h.audio, opt = (k) => { const o = this.h.opts.find((x) => x.k === k); return o ? seg(o.name, o.list(), o.get(), `data-o="${k}" data-i`, k) : ''; };
    const vol = a?.setVolume ? [['master', '主音量'], ['music', '音樂音量'], ['sfx', '音效音量'], ['rain', '雨聲音量']].map(([k, n]) => `<div class="opt"><span>${n}</span><div class="rng"><input type="range" min="0" max="1" step="0.05" value="${this.vol[k]}" data-vol="${k}" aria-label="${n}" style="--v:${this.vol[k] * 100}%"><output>${Math.round(this.vol[k] * 100)}</output></div></div>`).join('') : '';
    return `<div class="scroll"><div class="acts"><button class="k" data-a="b">拍照模式${key('b')}</button><button class="k" data-a="g">全螢幕${key('g')}</button><button class="k" data-a="x">回到路上${key('x')}</button><button class="k" id="bt">效能檢測</button><button class="k" id="lt">極限測試（約 1 分鐘）</button></div>${verButton()}<pre id="bo" ${this.bo ? '' : 'hidden'}>${esc(this.bo || '')}</pre><div class="cols"><section><h3>畫面</h3><p class="gpu">顯示卡：${esc(this.E.gpu.name)}${this.E.gpu.api ? `（${this.E.gpu.api}）` : ''}${this.E.gpu.soft ? '<b>沒有用到顯示卡，會非常慢。請在瀏覽器設定開啟「硬體加速」後重開。</b>' : this.E.gpu.igpu ? '<b>這是內建顯示。若電腦有獨立顯卡，請在系統的圖形設定把瀏覽器設為「高效能」。</b>' : ''}</p>${opt('q')}${opt('0')}${opt('i')}${opt(',')}${opt('y')}${opt('layer')}${opt('.')}${opt('bolt')}${opt('lens')}<h3>介面</h3>${opt('gl')}${seg('行車介面', ['隱藏', '顯示'], +!document.body.classList.contains('nohud'), 'data-hud', 'h')}<div class="opt"><span>顯示項目</span><div class="seg">${PARTS.map(([k, n]) => `<button class="k" role="switch" aria-checked="${!!this.parts[k]}" data-part="${k}">${n}</button>`).join('')}</div></div>${seg('效能資訊', ['關', '開'], +this.perf, 'data-perf')}</section><section><h3>駕駛</h3>${opt('cars')}${opt('l')}${opt('j')}${opt('o')}${opt('u')}${opt('c')}${opt('lk')}${opt('tg')}${opt('f')}<h3>聲音</h3>${opt('m')}${vol}</section></div></div>`; }
  tHelp() { const P = () => { const g = (r) => r.map(([k, v]) => [glyph(k), v]); return this.dev === 'pad' ? L('手把：駕駛', g(PAD)) + L('手把：步行', g(PADF)) + L('手把：選單', g(PADM)) : L('手把', g(PAD)); }, L = (t, r) => `<section><h3>${t}</h3><dl class="ks">${r.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></section>`; return `<div class="scroll"><div class="cols">${this.dev === 'pad' ? P() : this.touch ? L('觸控', TOUCH) + P() : L('鍵盤', KEYS) + P()}</div></div>`; }
  click(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, g = this.game, A = this.h.audio; this.h.wake(); if (b.getAttribute('aria-disabled') !== 'true') A?.sfx?.('ui');
    if (d.sel) this.select(g.missions.find((q) => String(q.id) === d.sel)); else if (d.take) this.take(d.take);
    else if (d.go) { const m = g.missions.find((q) => String(q.id) === d.go); this.mark(m.x, m.z, m.name); if (this.tab === 'map') { this.view.x = m.x; this.view.z = m.z; this.renderTab(); } else this.closeMenu(); }
    else if (d.aim) { g.story.aim(+d.aim); if (g.story.choice?.nav) g.story.answer(+d.aim); this.closeMenu(); } else if (d.rw) { if (b.getAttribute('aria-disabled') === 'true') return; if (d.rw === '1' && !this.sure) { this.sure = true; this.renderTab(); return; } this.sure = false; g.story.rewind(d.rw === '1'); this.closeMenu(); }
    else if (d.clear) { if (g) g.clearWaypoint(); else this.wp = null; this.renderTab(); } else if (d.abort) { g.abort(); this.closeMenu(); }
    else if (d.buy) { const i = g.shop.find((q) => String(q.id) === d.buy); if (i.level >= i.max) this.toast('已經滿級了'); else if (g.buy(i.id)) A?.sfx?.('accept'); this.cash = g.state.money; this.renderTab(); }
    else if (d.o) { this.h.opts.find((q) => q.k === d.o).set(+d.i); this.renderTab(); } else if (d.perf) { this.perf = d.perf === '1'; $('perf').hidden = !this.perf; this.h.store.set('nh-perf', d.perf); this.renderTab(); } else if (d.hud) { this.hudHidden(d.hud === '0'); this.renderTab(); }
    else if (d.part) { this.parts[d.part] = this.parts[d.part] ? 0 : 1; this.applyParts(); this.h.store.set('nh-hud', JSON.stringify(this.parts)); this.renderTab(); } else if (d.st) { this.station(+d.st); this.renderTab(); }
    else if (d.tr) { A.playTrack(+d.tr); this.renderTab(); } else if (d.rm) { A.removeTrack(+d.rm); this.renderTab(); } else if (d.nx) { A.nextTrack(+d.nx); this.renderTab(); } else if (d.m === 'pick') this.pickFiles(); else if (d.m === 'shuffle') { A.shuffle = !A.shuffle; this.renderTab(); } else if (d.m === 'clear') { A.clearTracks(); this.renderTab(); }
    else if (d.car || d.gs || d.pre || d.gp || d.gc || d.ga || d.gf) this.setCar(d); else if (d.a === 'b') this.openPhoto(); else if (d.a === 'x') { this.closeMenu(); this.h.act('x'); } else if (d.a) this.h.act(d.a); else if (d.z) this.zoom(+d.z); else if (d.c) { this.view.x = this.pl.x; this.view.z = this.pl.z; this.drawBig(); }
  }
  mark(x, z, name) { this.toast(this.game?.state.type ? '任務結束後才會導航到這裡' : name ? '導航：' + name : '已設定導航點'); const H = HALF(); x = clamp(x, -H, H); z = clamp(z, -H, H); if (this.game) this.game.setWaypoint(x, z); else this.wp = { x, z }; }

  // ---------- 車庫：左邊即時看車，右邊選車款、塗裝、車色 ----------
  tCar() {
    const G = this.h.gar, s = this.gs || 'car', c = G.spec, sw = (k, on, i, q) => `<button class="sw" role="radio" aria-checked="${on === i}" aria-label="${q.n}" title="${q.n}" data-${k}="${i}" style="--q:${q.css}"></button>`, chip = (k, on, l) => `<div class="chips" role="radiogroup">${l.map((n, i) => `<button class="k" role="radio" aria-checked="${on === i}" data-${k}="${i}">${n}</button>`).join('')}</div>`;
    const body = { car: () => `<ul class="cars" role="radiogroup" aria-label="車款">${CARS.map((q, i) => `<li><button class="job st" role="radio" aria-checked="${i === G.car}" data-car="${i}"><i class="dot"></i><span><b>${q.name}</b><small>${q.cls}　${q.desc}</small></span></button></li>`).join('')}</ul>`,
      liv: () => `<h3>套裝</h3><div class="pre" role="radiogroup" aria-label="套裝塗裝">${PRESETS.map(([n, a, b], i) => `<button class="k" role="radio" aria-checked="${G.preset === i}" ${G.locked(i) ? 'aria-disabled="true"' : ''} data-pre="${i}"><i style="background:linear-gradient(115deg,${COLORS[a].css} 58%,${COLORS[b].css} 58%)"></i>${n}</button>`).join('')}</div><h3>圖案</h3>${chip('gp', G.p, PATTERNS)}`,
      col: () => `<h3>主色<em>${COLORS[G.c].n}</em></h3><div class="sws" role="radiogroup" aria-label="主色">${COLORS.map((q, i) => sw('gc', G.c, i, q)).join('')}</div><h3>副色與底盤燈<em>${COLORS[G.a].n}</em></h3><div class="sws" role="radiogroup" aria-label="副色">${COLORS.map((q, i) => sw('ga', G.a, i, q)).join('')}</div><h3>質感</h3>${chip('gf', G.f, FINISH)}` }[s]();
    return `<div id="stage" class="s-${s}" aria-label="${c.name} 預覽，拖曳可旋轉"><div><small>${c.cls}</small><h2>${c.name}</h2><dl>${STATS.map(([n, f]) => `<div><dt>${n}</dt><dd><i style="width:${Math.round(clamp(f(c.mul), 0.06, 1) * 100)}%"></i></dd></div>`).join('')}</dl></div></div><aside id="gar"><div class="seg" role="tablist">${[['car', '車款'], ['liv', '塗裝'], ['col', '車色']].map(([k, n]) => `<button class="k" role="tab" aria-selected="${k === s}" aria-checked="${k === s}" data-gs="${k}">${n}</button>`).join('')}</div><div class="scroll">${body}</div></aside>`; }
  setCar(d) {
    const G = this.h.gar; if (d.gs) { this.gs = d.gs; this.renderTab(); return; }
    if (d.car) { if (+d.car === G.car) return; const s = this.game?.state; if (s && (s.type ?? s.mode)) return this.toast('任務結束後才能換車'); if (this.game?.dead > 0) return this.toast('拖吊完成後才能換車'); if ((this.game?.heatP || 0) >= 1) return this.toast('被通緝時不能換車'); G.car = +d.car; this.h.useCar(); this.gc.a += 0.5; }
    else if (d.pre) { if (G.locked(+d.pre)) return this.toast('看過對應的主線結局才能使用'); G.preset = +d.pre; } else if (d.gp) G.p = +d.gp; else if (d.gc) G.c = +d.gc; else if (d.ga) G.a = +d.ga; else if (d.gf) G.f = +d.gf; G.save(); this.renderTab(); }
  initStage() {
    const v = $('stage'), pt = new Map(); let pinch = 0; if (!this.gc) { this.gc = { a: this.pl.yaw + 0.72, e: 0.2, d: 1, spin: 1, ca: null }; this.dyn0 = this.E.dyn; this.E.dyn = Math.max(this.E.dyn, 0.8); } const c = this.gc;
    v.onpointerdown = (e) => { v.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; c.spin = 0; };
    v.onpointermove = (e) => { const o = pt.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) c.d = clamp(c.d * pinch / d, 0.6, 1.7); pinch = d; } else { c.a -= dx * 0.008; c.e = clamp(c.e + dy * 0.005, 0.02, 1.2); } };
    v.onpointerup = v.onpointercancel = (e) => { pt.delete(e.pointerId); pinch = 0; }; v.onwheel = (e) => { e.preventDefault(); c.d = clamp(c.d * Math.exp(e.deltaY * 0.001), 0.6, 1.7); }; }
  /** 每幀：讓車子落在選單沒蓋住的區域中央；沒有碰過時慢慢自轉 */
  aimCar() {
    const c = this.gc, v = $('stage'); if (!c || !v) return; const n = performance.now(), dt = Math.min(0.1, (n - (c.t || n)) / 1000), p = this.pl, W = innerWidth, H = innerHeight, r = v.getBoundingClientRect(), th = Math.max(3.15 * H / r.width, 1.8 * H / r.height) / 7.8, F = Math.atan(th) * 360 / Math.PI; /* 距離固定、用視角配合版面，直式手機才不會退到牆後 */ c.t = n; if (c.spin) c.a += dt * 0.22;
    const q = 1 - Math.exp(-dt * 11); if (c.ca == null) { c.ca = c.a; c.ce = c.e; c.cd = c.d; } c.ca += (c.a - c.ca) * q; c.ce += (c.e - c.ce) * q; c.cd += (c.d - c.cd) * q;
    const D = c.cd * 7.8, nx = (r.left + r.width / 2) / W * 2 - 1, ny = 1 - (r.top + r.height / 2) / H * 2, ce = Math.cos(c.ce), sa = Math.sin(c.ca), ca = Math.cos(c.ca), side = -nx * D * th * W / H, k = c.ce + Math.atan(ny * th);
    const x = p.x + ca * side, z = p.z - sa * side, y = p.y + 0.62, cx = x + sa * ce * D, cy = Math.max(0.22, y + Math.sin(c.ce) * D), cz = z + ca * ce * D; // 左右用平移、上下用俯仰，鏡頭才不會鑽進地面
    this.h.free({ p: [cx, cy, cz], l: [cx - sa * Math.cos(k), cy - Math.sin(k), cz - ca * Math.cos(k)], f: F }); }
  leaveCar() { if (!this.gc) return; this.gc = null; this.E.dyn = this.dyn0; this.h.free(null); this.h.wake(); }

  // 大地圖
  initBig() {
    const c = $('big'), p = this.pl, pt = new Map(), pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; this.view ||= { x: p.x, z: p.z, s: 0 }; let moved = 0, pinch = 0;
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); pt.set(e.pointerId, pos(e)); moved = pt.size > 1 ? 99 : 0; pinch = 0; this.cross = false; };
    c.onpointermove = (e) => { const o = pt.get(e.pointerId), q = pos(e), v = this.view; if (!o) { const m = this.pick(q); if (m !== this.hv) { this.hv = m; c.style.cursor = m ? 'pointer' : ''; this.drawBig(); } return; } v.x -= (q[0] - o[0]) / v.s / pt.size; v.z -= (q[1] - o[1]) / v.s / pt.size; moved += Math.hypot(q[0] - o[0], q[1] - o[1]); pt.set(e.pointerId, q); if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) v.s *= d / pinch; pinch = d; } this.drawBig(); };
    c.onpointerup = (e) => { if (!pt.delete(e.pointerId) || moved > 6 || pt.size) return; const w = this.unproj(pos(e)), m = this.pick(pos(e)); if (m && !this.game.cur) return this.select(m); this.sel = null; this.mark(m ? m.x : w[0], m ? m.z : w[1], m?.name); this.renderTab(); }; c.onpointercancel = (e) => pt.delete(e.pointerId); c.onwheel = (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), pos(e)); }; this.drawBig();
  }
  unproj([x, y]) { const c = $('big'), v = this.view; return [v.x + (x - c.clientWidth / 2) / v.s, v.z + (y - c.clientHeight / 2) / v.s]; }
  proj(x, z) { const c = $('big'), v = this.view; return [(x - v.x) * v.s + c.clientWidth / 2, (z - v.z) * v.s + c.clientHeight / 2]; }
  pick(p) { let b = null, bd = 20; for (const m of this.game?.missions || []) { const q = this.proj(m.x, m.z), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; b = m; } } return b; }
  zoom(k, p) { const c = $('big'); if (!c) return; p ||= [c.clientWidth / 2, c.clientHeight / 2]; const a = this.unproj(p); this.view.s *= k; this.limit(); const b = this.unproj(p); this.view.x += a[0] - b[0]; this.view.z += a[1] - b[1]; this.drawBig(); }
  limit() { const c = $('big'), H = HALF(), v = this.view, mn = Math.min(c.clientWidth, c.clientHeight) / (H * 2.1); if (!v.s) v.s = Math.max(mn, 0.62, Math.min(c.clientWidth, c.clientHeight) / 850); v.s = clamp(v.s, mn, 5); v.x = clamp(v.x, -H, H); v.z = clamp(v.z, -H, H); }
  panMap(dx, dz) { this.cross = true; this.view.x += dx / this.view.s; this.view.z += dz / this.view.s; this.drawBig(); }
  drawBig() {
    const c = $('big'); if (!c?.clientWidth) return; this.limit(); const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, v = this.view, g = c.getContext('2d'), G = this.game, W = Math.round(w * r), K = Math.round(h * r); if (c.width !== W || c.height !== K) { c.width = W; c.height = K; }
    g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = BG; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.scale(v.s, v.s); g.translate(-v.x, -v.z); this.world(g, 1 / v.s, [...this.unproj([0, 0]), ...this.unproj([w, h])]); this.route(g, 3 / v.s); g.restore();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = BG; g.lineJoin = 'round'; for (const l of this.cells().lab) { const p = this.proj(l.x, l.z); g.fillStyle = INK; if ('letterSpacing' in g) g.letterSpacing = '5px'; g.font = `600 15px "Chakra Petch",sans-serif`; g.lineWidth = 6; g.strokeText(l.n[1], p[0], p[1] - 10); g.fillText(l.n[1], p[0], p[1] - 10); g.font = `900 14px ${CJK}`; g.strokeText(l.n[0], p[0], p[1] + 11); g.fillText(l.n[0], p[0], p[1] + 11); if ('letterSpacing' in g) g.letterSpacing = '0px'; }
    if (G) { for (const m of G.markers || []) { if (m.kind === 'start' || m.kind === 'way') continue; const p = this.proj(m.x, m.z); g.strokeStyle = css(m.col); g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 6, 0, 7); g.stroke(); } for (const m of G.missions || []) this.icon(g, kd(m), ...this.proj(m.x, m.z), 14, m === this.hv); (G.cops || []).forEach((q, i) => this.arrow(g, ...this.proj(q.x, q.z), Math.PI - q.yaw, 8, i % 2 ? '#4d8bff' : R)); }
    const t = this.target(); if (t) { const [x, y] = this.proj(t.x, t.z); g.strokeStyle = BG; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9, y - 13); g.lineTo(x, y - 26); g.lineTo(x + 9, y - 13); g.closePath(); g.stroke(); g.fillStyle = C; g.fill(); }
    this.arrow(g, ...this.proj(this.pl.x, this.pl.z), Math.PI - this.pl.yaw, 11, INK);
    if (this.hv && G?.missions.includes(this.hv)) { const p = this.proj(this.hv.x, this.hv.z), s = `${this.hv.name}　${cash(this.hv.reward)}`; g.font = `600 14px "Chakra Petch",${CJK}`; const tw = g.measureText(s).width + 20, x = clamp(p[0], tw / 2 + 4, w - tw / 2 - 4), y = p[1] < 50 ? p[1] + 34 : p[1] - 34; g.fillStyle = Y; g.fillRect(x - tw / 2, y - 13, tw, 26); g.fillStyle = BG; g.fillText(s, x, y + 1); }
    if (this.cross) { g.strokeStyle = C; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2 - 14, h / 2); g.lineTo(w / 2 + 14, h / 2); g.moveTo(w / 2, h / 2 - 14); g.lineTo(w / 2, h / 2 + 14); g.stroke(); }
  }

  // ---------- 電台與自己的音樂 ----------
  buildMusic() {
    const a = this.h.audio, f = $('files'); if (!a?.addFiles) return; f.onchange = () => { this.addFiles([...f.files]); f.value = ''; };
    a.onTracks = () => { const n = a.now?.name; if (n && n !== this.playing) this.toast('正在播放：' + this.short(n), 2400); this.playing = n; if (this.mode === 'menu' && this.tab === 'radio') this.renderTab(); };
    const has = (e) => [...(e.dataTransfer?.types || [])].includes('Files'); let off; addEventListener('dragover', (e) => { if (!has(e)) return; e.preventDefault(); $('drop').hidden = false; clearTimeout(off); off = setTimeout(() => { $('drop').hidden = true; }, 250); }); addEventListener('drop', (e) => { if (!has(e)) return; e.preventDefault(); $('drop').hidden = true; this.addFiles([...e.dataTransfer.files]); });
  }
  short(s, n = 36) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  async addFiles(list) {
    if (!list.length) return; const a = this.h.audio, first = !a.tracks.length; this.toast('讀取音訊檔…', 20000); let r; try { r = await a.addFiles(list); } catch { r = { added: 0, failed: list.map((f) => f.name) }; } const bad = r.failed.length;
    if (r.added && (first || this.wait)) { this.wait = null; a.playTrack(a.tracks.length - r.added); } this.playing = a.now?.name; this.toast(bad ? `${r.added ? `加入 ${r.added} 首；` : ''}無法播放：${r.failed.slice(0, 2).map((n) => this.short(n, 24)).join('、')}${bad > 2 ? ` 等 ${bad} 個檔案` : ''}` : `已加入 ${r.added} 首`, bad ? 4500 : 2200); if (this.mode === 'menu' && this.tab === 'radio') this.renderTab();
  }
  /** 選檔案的視窗屬於系統，瀏覽器不讓手把開啟 */
  pickFiles() { if (this.dev === 'pad' && navigator.userActivation && !navigator.userActivation.isActive) { this.toast('瀏覽器不讓手把開啟選檔視窗，這一步請用滑鼠、鍵盤或觸控', 4200); return false; } $('files').click(); return true; }
  station(i) { const a = this.h.audio; if (a.stations[i].local && !a.tracks?.length) { if (this.pickFiles()) this.wait = 1; return; } a.setStation(i); }
  /** N 鍵：沒有加入檔案時跳過「我的音樂」 */
  nextStation() { const a = this.h.audio, n = a?.stations?.length; if (!n) return; let i = (a.station + 1) % n; if (a.stations[i].local && !a.tracks?.length) i = (i + 1) % n; a.setStation(i); this.toast('電台：' + a.stations[i].name); }
  tRadio() {
    const a = this.h.audio, n = a.tracks?.length || 0; return `<div class="scroll"><div class="cols"><section><h3>電台${this.kbd('n')}</h3>${a.stations.map((s, i) => `<button class="job st" role="radio" aria-checked="${i === a.station}" data-st="${i}"><i class="dot"></i><span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small></span></button>`).join('')}</section>
    ${a.addFiles ? `<section><h3>我的音樂</h3><div class="acts"><button class="k pri" data-m="pick">選擇音訊檔</button>${n ? `<button class="k" data-nx="-1">上一首</button><button class="k" data-nx="1">下一首</button><button class="k" role="switch" aria-checked="${!!a.shuffle}" data-m="shuffle">隨機</button>` : ''}</div><p class="note">${this.dev === 'kb' ? '也可以把檔案直接拖進畫面。' : ''}檔案只留在這台裝置，不會上傳。</p>${n ? `<div id="now" hidden><span></span><div><i></i></div></div><ul id="trk"></ul><button class="k" data-m="clear">全部移除</button>` : ''}</section>` : ''}</div></div>`; }
  fillTracks() { // 檔名只用 textContent 寫入
    const u = $('trk'), a = this.h.audio; if (!u) return; const mk = (tag, cls, text, data = {}) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; Object.assign(e.dataset, data); return e; };
    u.replaceChildren(...a.tracks.map((t, i) => { const li = document.createElement('li'), b = mk('button', 'job', '', { tr: i }), x = mk('button', 'rm', '×', { rm: i }), d = Math.round(t.dur || 0); b.append(mk('span', '', t.name), mk('em', '', `${Math.floor(d / 60)}:${pad(d % 60)}`)); b.setAttribute('aria-current', !!a.now && i === a.track); x.setAttribute('aria-label', '移除'); li.append(b, x); return li; })); this.nowBar();
  }
  nowBar() { const e = $('now'), n = this.h.audio.now; if (!e) return; e.hidden = !n; if (n) { e.firstChild.textContent = n.name; e.querySelector('i').style.width = (n.dur ? clamp(n.time / n.dur, 0, 1) * 100 : 0) + '%'; } }

  // ---------- 拍照模式 ----------
  buildPhoto() {
    $('photo').innerHTML = `<div id="phv"></div><div id="phb"><label>視野<input id="phf" type="range" min="18" max="100" step="1" value="50" aria-label="視野角度"></label><button class="k" data-a=".">天氣</button><button class="k" data-a="p">塗裝</button><button id="phx" class="k">離開</button><button id="phs" class="k pri">存成圖片</button></div><p id="phh"></p><figure id="pho" class="k" hidden><img alt="剛拍的照片"><figcaption></figcaption></figure>`;
    this.photoHint(); const v = $('phv'), pt = new Map(); let pinch = 0; v.oncontextmenu = (e) => e.preventDefault(); v.onpointerdown = (e) => { v.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY, e.button]); pinch = 0; $('pho').hidden = true; };
    v.onpointermove = (e) => { const o = pt.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1], c = this.pc; pt.set(e.pointerId, [e.clientX, e.clientY, o[2]]); if (pt.size === 2) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) c.d = clamp(c.d * pinch / d, 1.5, 90); pinch = d; this.pan(-dx * 0.5, dy * 0.5); } else if (o[2] === 2 || e.shiftKey) this.pan(-dx, dy); else { c.a -= dx * 0.006; c.e = clamp(c.e + dy * 0.004, -0.3, 1.45); } this.aim(); };
    v.onpointerup = v.onpointercancel = (e) => { pt.delete(e.pointerId); pinch = 0; }; v.onwheel = (e) => { e.preventDefault(); this.pc.d = clamp(this.pc.d * Math.exp(e.deltaY * 0.001), 1.5, 90); this.aim(); };
    $('phf').oninput = (e) => { this.pc.f = +e.target.value; this.fovBar(); this.aim(); }; $('phs').onclick = () => { this.shoot(); $('phs').blur(); }; $('phx').onclick = () => this.closePhoto(); $('phb').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) { this.h.act(b.dataset.a); b.blur(); } });
  }
  photoHint() { $('phh').innerHTML = this.dev === 'pad' ? [['LS', '移動'], ['RS', '環繞'], ['LT RT', '遠近'], ['LB RB', '升降'], ['L R', '視野'], ['U', '塗裝'], ['D', '天氣'], ['Y', '隱藏這一列'], ['A', '存圖'], ['B', '離開']].map(([k, n]) => `<span>${glyph(k)}${n}</span>`).join('') : this.touch ? '單指環繞，雙指縮放與平移' : '拖曳環繞　滾輪遠近　右鍵拖曳平移　WASD 移動　Q／E 升降　Enter 存圖　H 隱藏這一列　Esc 離開'; }
  fovBar() { const f = $('phf'); f.style.setProperty('--v', (f.value - 18) / 82 * 100 + '%'); }
  openPhoto() { this.closeMenu(); if (this.mode !== 'drive') return; this.h.release(); this.mode = 'photo'; this.hideCard(); const p = this.pl; this.pc = { a: p.yaw + Math.PI + 0.7, e: 0.16, d: 6.4 * clamp(1.2 * innerHeight / innerWidth, 1, 2), x: p.x, y: p.y + 0.8, z: p.z, f: 50 }; this.dyn = this.E.dyn; this.E.dyn = 1; $('phf').value = 50; this.fovBar(); $('photo').hidden = false; $('photo').classList.remove('bare'); $('pho').hidden = true; document.body.classList.add('photo'); this.aim(); }
  closePhoto() { if (this.mode !== 'photo') return; this.mode = 'drive'; this.E.dyn = this.dyn; $('photo').hidden = true; document.body.classList.remove('photo'); this.h.free(null); document.activeElement?.blur(); GP.swallow(); }
  pan(right, up, fwd = 0) { const c = this.pc, k = c.d * Math.tan(c.f * Math.PI / 360) * 2 / innerHeight, s = Math.sin(c.a), o = Math.cos(c.a), M = 60; c.x += (o * right - s * fwd) * k; c.z -= (s * right + o * fwd) * k; c.y = clamp(c.y + up * k, 0.2, 120); const D = Math.hypot(c.x - this.pl.x, c.z - this.pl.z); if (D > M) { c.x = this.pl.x + (c.x - this.pl.x) * M / D; c.z = this.pl.z + (c.z - this.pl.z) * M / D; } }
  aim() { const c = this.pc, ce = Math.cos(c.e); this.h.free({ p: [c.x + Math.sin(c.a) * ce * c.d, Math.max(0.25, c.y + Math.sin(c.e) * c.d), c.z + Math.cos(c.a) * ce * c.d], l: [c.x, c.y, c.z], f: c.f }); }
  shoot() { this.h.capture((blob) => { if (!blob) { this.toast('擷取失敗'); return; } this.savePhoto(blob); }); }
  async savePhoto(blob) { // 只有確定存好才說已儲存
    const name = `neon-harbor-${Date.now()}.png`, img = $('pho').querySelector('img'), say = (s) => { $('pho').querySelector('figcaption').textContent = s; }, hand = this.touch ? '長按圖片，選「儲存圖片」' : '在圖片上按右鍵，選「另存圖片」'; URL.revokeObjectURL(this.url); this.url = URL.createObjectURL(blob);
    img.onerror = () => { img.onerror = null; const r = new FileReader(); r.onload = () => { img.src = r.result; }; r.readAsDataURL(blob); }; img.src = this.url; $('pho').hidden = false; this.h.audio?.sfx?.('ui');
    if (this.dl) { say('等待確認儲存…'); try { await this.dl.save({ filename: name, data: blob }); say('已儲存'); } catch { say('沒有儲存。' + hand); } } else if (window.self === window.top) { const a = document.createElement('a'); a.href = this.url; a.download = name; a.click(); say('已交給瀏覽器下載。沒有出現時，' + hand); } else say(hand);
  }

  // ---------- 鍵盤與手把 ----------
  /** main.js 在處理行駛按鍵之前呼叫；回傳 true 代表介面已處理 */
  key(e, k) {
    const el = document.activeElement, range = el?.type === 'range';
    if (this.mode === 'drive') { const st = this.game?.story; if (st && !e.repeat) { if (st.choice && '123'.includes(k)) { this.reply(+k - 1); return true; } if (k === 'enter' && !st.choice && st.skip()) return true; } if (k !== 'tab' && k !== 'escape') return false; e.preventDefault(); if (!e.repeat) this.openMenu(k === 'tab' ? 'map' : this.tab); return true; }
    if (this.mode === 'menu') {
      const map = this.tab === 'map', step = { w: [0, -60], s: [0, 60], a: [-60, 0], d: [60, 0] }[k];
      if (k === 'escape' || k === 'tab') { e.preventDefault(); if (!e.repeat) this.closeMenu(); } else if (k === 'q' || k === 'e') this.cycle(k === 'e' ? 1 : -1); else if (k === 'g') { if (!e.repeat) this.h.act('g'); } else if (k.startsWith('arrow')) { if (!range || k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); this.move(k.slice(5)); } }
      else if (this.tab === 'car' && step) { this.gc.spin = 0; this.gc.a -= step[0] * 0.004; this.gc.e = clamp(this.gc.e - step[1] * 0.003, 0.02, 1.2); } else if (map && step) this.panMap(...step); else if (map && '+=-'.includes(k)) this.zoom(k === '-' ? 0.8 : 1.25); else if (map && k === ' ' && this.cross) { e.preventDefault(); this.mark(this.view.x, this.view.z); this.renderTab(); } return true; }
    if (this.mode === 'photo') { const c = this.pc, step = { a: [-40, 0], d: [40, 0], w: [0, 0, 40], s: [0, 0, -40], arrowleft: [-40, 0], arrowright: [40, 0], arrowup: [0, 40], arrowdown: [0, -40], q: [0, -40], e: [0, 40] }[k];
      if (k === 'escape' || k === 'b' || k === 'tab') { e.preventDefault(); if (!e.repeat) this.closePhoto(); } else if (k === 'enter') { if (!el?.closest?.('#phb button') && !e.repeat) this.shoot(); } else if (k === 'h') $('photo').classList.toggle('bare'); else if ('rptgv'.includes(k)) { if (!e.repeat) this.h.act(k); } else if (step && !(range && k.startsWith('arrow'))) { e.preventDefault(); this.pan(...step); this.aim(); } return true; }
    return false;
  }
  cycle(d) { const L = this.tabList(); this.setTab(L[(L.indexOf(this.tab) + d + L.length) % L.length]); }
  move(dir) { // 依畫面位置找下一個可選項目
    const all = [...this.root.querySelectorAll('button,input')].filter((b) => b.offsetParent && !(this.dev === 'pad' && b.closest('header,#bigb'))); if (this.dev === 'pad' && !all.includes(document.activeElement)) { const e = all.find((b) => b.closest('#pmb')) || all[0]; e?.focus({ preventScroll: true }); e?.scrollIntoView({ block: 'nearest' }); return !!e; } if (!all.length) return false; const cur = all.includes(document.activeElement) ? document.activeElement : all[0], a = cur.getBoundingClientRect(), h = dir === 'left' || dir === 'right', s = dir === 'right' || dir === 'down' ? 1 : -1; let best = null, bd = 1e9;
    for (const b of all) { if (b === cur) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - a.left - a.width / 2, dy = r.top + r.height / 2 - a.top - a.height / 2, m = (h ? dx : dy) * s, o = h ? Math.max(0, r.top - a.bottom + 4, a.top - r.bottom + 4) : Math.max(0, r.left - a.right, a.left - r.right); if (m < 6) continue; const d = m + o * (h ? 6 : 1.6) + (h ? 0 : Math.abs(dx) * 0.05); if (d < bd) { bd = d; best = b; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); } return !!best; }
  /** 每幀呼叫（含暫停時）：手把的選單、互動與視角按鍵，以及播放進度 */
  poll() {
    if (this.garage) this.aimCar();
    if (this.mode === 'menu' && this.tab === 'radio') this.nowBar();
    const t = performance.now(), dt = Math.min(0.1, (t - (this.pt || t)) / 1000), had = GP.id >= 0; this.pt = t; if (GP.read(t)) this.setDev('pad'); else if (had && !GP.g && this.dev === 'pad') { this.setDev(this.h.touch ? 'touch' : 'kb'); if (this.mode === 'drive') { this.openMenu(); this.toast('手把已中斷', 3000); } }
    if (!GP.g) return; const hit = (i) => GP.hit(i), [lx, ly, lm] = GP.stick(0), [rx, ry, rm] = GP.stick(1), z = GP.v(B.LT) - GP.v(B.RT), k = dt * 60;
    if (this.mode === 'intro') { if ($('menu').hidden) return; const d = GP.dir(t); if (d) this.move(d); if (hit(B.MENU)) this.h.start(false); else if (hit(B.A)) { if (!$('menu').contains(document.activeElement)) this.first(); document.activeElement.click(); } return; }
    if (this.mode === 'drive') {
      const A = this.h.act, foot = !!this.pl.foot, st = this.game?.story, G = this.game; if (st?.choice) { const i = [B.L, B.U, B.R].findIndex(hit); if (i >= 0) return this.reply(i); }
      if (hit(B.MENU)) return this.openMenu(); if (hit(B.VIEW)) return this.openMenu('map'); if ((hit(B.L3) && GP.b(B.R3)) || (hit(B.R3) && GP.b(B.L3))) return A('b'); if (hit(B.R3) && !foot) A('home'); if (hit(foot ? B.Y : B.L3)) A('wp');
      if (hit(B.X)) { if (foot ? this.foot.near || this.foot.target : G?.state.near) A(foot ? 'f' : 'e'); else if (!(st && !st.choice && st.skip()) && foot) A('f'); }
      if (hit(B.B) && !foot) A('f');
      if (!st?.choice) { if (hit(B.U)) return A(foot ? 'b' : 'v'); if (hit(B.L)) A('n'); if (hit(B.R)) A(foot ? 'x' : 'c'); } if (hit(B.D) && !foot) A('z');
      if (!foot) { const hot = (G?.heatP || 0) >= 1; if (hit(B.Y)) { this.yt = 0; if (hot) { A('t'); this.yt = 9; } } if (GP.b(B.Y) && this.yt < 9) { this.yt += dt; if (this.yt > 0.5) { this.yt = 9; A('x'); } } else if (GP.was[B.Y] && !GP.b(B.Y) && this.yt < 9) { this.yt = 9; this.toast('按住可以回到路上', 1500); } }
      return; }
    if (this.mode === 'photo') { const c = this.pc; if (hit(B.B) || hit(B.MENU)) return this.closePhoto(); if (hit(B.A)) this.shoot(); if (hit(B.Y)) $('photo').classList.toggle('bare'); if (hit(B.U)) this.h.act('p'); if (hit(B.D)) this.h.act('.');
      const fv = (GP.b(B.R) ? 1 : 0) - (GP.b(B.L) ? 1 : 0), up = (GP.b(B.RB) ? 1 : 0) - (GP.b(B.LB) ? 1 : 0); if (fv) { c.f = clamp(c.f + fv * 0.6 * k, 18, 100); $('phf').value = c.f; this.fovBar(); } if (lm || rm || up || fv || Math.abs(z) > 0.05) { this.pan(lx * 9 * k, up * 7 * k, -ly * 9 * k); c.a -= rx * 0.04 * k; c.e = clamp(c.e + ry * 0.03 * k, -0.3, 1.45); c.d = clamp(c.d * (1 + z * 0.03 * k), 1.5, 90); this.aim(); } return; }
    if (hit(B.MENU) || hit(B.B) || hit(B.VIEW)) return this.closeMenu(); if (hit(B.LB)) return this.cycle(-1); if (hit(B.RB)) return this.cycle(1);
    const map = this.tab === 'map', d = GP.dir(t, !map), el = document.activeElement;
    if (d) { if (map) this.cross = false; if (el?.type === 'range' && (d === 'left' || d === 'right')) { el.value = +el.value + (d === 'right' ? 1 : -1) * (+el.step || 0.05); el.dispatchEvent(new Event('input', { bubbles: true })); } else if (!this.move(d) && (d === 'up' || d === 'down')) $('pmb').querySelector('.scroll')?.scrollBy(0, d === 'up' ? -70 : 70); if (map) this.drawBig(); }
    if (hit(B.A)) { if (map && (this.cross || !$('pmb').contains(el))) { const c = $('big'), m = this.pick([c.clientWidth / 2, c.clientHeight / 2]); if (m && !this.game.cur) return this.select(m); this.sel = null; this.mark(m ? m.x : this.view.x, m ? m.z : this.view.z, m?.name); this.cross = true; this.renderTab(); } else if ($('pm').contains(el)) el.click(); else this.first(); if (this.mode !== 'menu') return; }
    if (this.garage && hit(B.X)) { const L = ['car', 'liv', 'col']; this.setCar({ gs: L[(L.indexOf(this.gs || 'car') + 1) % 3] }); this.first(); }
    if (this.garage) { if (rm) { this.gc.spin = 0; this.gc.a -= rx * 0.04 * k; this.gc.e = clamp(this.gc.e + ry * 0.03 * k, 0.02, 1.2); } if (Math.abs(z) > 0.05) this.gc.d = clamp(this.gc.d * (1 + z * 0.02 * k), 0.6, 1.7); }
    else if (map) { if (lm) { document.activeElement?.blur(); this.panMap(lx * 10 * k, ly * 10 * k); const c = $('big'), m = this.pick([c.clientWidth / 2, c.clientHeight / 2]); if (m !== this.hv) { this.hv = m; this.drawBig(); } } if (Math.abs(z) > 0.05) this.zoom(1 - z * 0.03 * k); if (hit(B.X) && this.target()) { if (this.game) this.game.clearWaypoint(); else this.wp = null; this.renderTab(); } if (hit(B.Y)) { this.view.x = this.pl.x; this.view.z = this.pl.z; this.cross = true; this.drawBig(); } }
    if (rm && !this.garage) { const S = $('slog') || (map ? $('pmb').querySelector('aside') : el?.closest?.('.scroll') || $('pmb').querySelector('.scroll')); S?.scrollBy(0, ry * 14 * k); }
  }
}
