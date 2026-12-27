// 駭入小遊戲：碼鏈、接線、攔截三種輪流出現，單局約二十秒。世界不暫停，所以附近有威脅時要快。
// 鍵盤、滑鼠、觸控、手把都靠一般按鈕操作；由 ui.js 的 breach() 開啟。
const pick = (a) => a[Math.floor(Math.random() * a.length)], shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ROW = 8, CELL = 3.1, HIT = 0.6, hex = (n) => Array.from({ length: n }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join(''); // 攔截：一排幾格、一格多寬（em，要跟 style.css 一致）、離中央幾格內算中
const CODES = ['K7', '3F', 'X0', '9D', 'V2', 'E5'], TIME = { chain: [24, 28, 32], wire: [26, 32, 38], ring: [18, 20, 22] }, NAME = { chain: '碼鏈', wire: '接線', ring: '攔截' };
const HELP = { chain: '依序選出上方的代碼。第一碼選最上面一列，之後行、列輪流', wire: '轉動線路，把訊號從左邊接到右邊', ring: '上面黃底那個是目標：它滑進中間的框時按下' };

export class Breach {
  /** o：{ sfx(name), dev(), glyph(s), closed() } */
  constructor(o) { this.o = o; this.bag = []; this.on = false; const e = this.el = document.createElement('section'); e.id = 'brk'; e.hidden = true; e.setAttribute('aria-label', '駭入小遊戲'); e.innerHTML = '<div class="bx"><header><b></b><small></small><em></em></header><i class="tm"><s></s></i><p class="rk"></p><div class="bd"></div><footer><span></span><button class="k" data-x>放棄</button></footer></div>'; document.body.append(e);
    e.addEventListener('click', (v) => { const b = v.target.closest('button'); if (!b || !this.on || this.end) return; if ('x' in b.dataset) return this.finish(false, '你放棄了'); if (this.kind !== 'ring') this.mark(+b.dataset.i); this.hit(+b.dataset.i); }); }
  open({ title = '電子鎖', level = 1, done, kind, ease = 1, risk = '' }) { this.risk = risk; /* 失敗會怎樣：一開始就寫在畫面上 */ // ease：時間倍率（灰仔的人情）
    if (!this.bag.length) this.bag = shuffle(['chain', 'wire', 'ring']); this.kind = kind || this.bag.pop(); this.lv = Math.min(3, Math.max(1, level)); this.done = done; this.on = true; this.end = 0; this.T = this.t = TIME[this.kind][this.lv - 1] * ease * (this.o.dev() === 'pad' && this.kind !== 'ring' ? 1.6 : 1); /* 搖桿一格一格移動，時間給多一點 */ this.cur = -1; const q = (s) => this.el.querySelector(s);
    q('header b').textContent = title; q('header small').textContent = NAME[this.kind]; q('.rk').textContent = risk && '失敗的話：' + risk; q('.rk').hidden = !risk; this.tips(); this.bd = q('.bd'); this.bd.className = 'bd ' + this.kind; this.el.hidden = false; this.el.classList.remove('ok', 'no'); delete this.bd.dataset.s; this[this.kind](); this.last = performance.now(); this.focus(); this.o.sfx('hack'); const go = () => { if (!this.on) return; this.tick(); requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  /** 自己的游標：不靠瀏覽器焦點（嵌在別的頁面裡時焦點常常不在這裡） */
  focus() { const B = this.keys(); if (this.kind === 'wire' && this.cur < 0) return this.mark(this.y0 * this.w); const V = B.map((b, i) => (b.disabled ? -1 : i)).filter((i) => i >= 0), g = this.kind === 'chain' ? V.find((i) => i === this.cur) ?? V[Math.floor(V.length / 2)] : 0; this.mark(g ?? -1); }
  keys() { return [...this.bd.querySelectorAll('button')]; }
  mark(i) { this.cur = i; this.keys().forEach((b, k) => { b.classList.toggle('cur', k === i); if (k === i) b.focus({ preventScroll: true }); }); }
  /** 方向：碼鏈只在目前可選的那一列（行）裡前後移動，任何方向都行；接線是上下左右，走到邊會繞回來 */
  go(d) {
    if (this.end || this.kind === 'ring') return; const s = d === 'right' || d === 'down' ? 1 : -1; if (this.kind === 'chain') { const V = this.keys().map((b, i) => (b.disabled ? -1 : i)).filter((i) => i >= 0); if (V.length) this.mark(V[(Math.max(0, V.indexOf(this.cur)) + s + V.length) % V.length]); }
    else { const { w, hh: h } = this, i = Math.max(0, this.cur), x = i % w, y = (i - x) / w; this.mark(d === 'left' || d === 'right' ? y * w + (x + s + w) % w : ((y + s + h) % h) * w + x); } this.o.sfx('ui');
  }
  /** 確定；back = 反方向轉（只有接線有差） */
  act(back) { if (this.end) return; if (this.kind === 'ring') this.press(); else if (this.cur < 0) this.focus(); else if (this.kind === 'wire') this.turn(this.cur, back); else if (!back) this.hit(this.cur); }
  /** 依目前的裝置顯示操作提示 */
  tips() { if (this.end || !this.on) return; const pad = this.o.dev() === 'pad', g = this.o.glyph, s = this.el.querySelector('footer span'), x = this.el.querySelector('[data-x]'); this.el.classList.toggle('pd', pad); if (pad) { s.innerHTML = { chain: `${g('LS')}選代碼　${g('A')}確定<br>先選一列，再選一行，照上方目標的順序`, wire: `${g('LS')}移動　${g('A')}順轉　${g('LB')}逆轉<br>把左邊的訊號接到右邊`, ring: `黃色代碼滑進中間的框時按 ${g('A')}` }[this.kind]; x.innerHTML = g('B') + '放棄'; } else { s.textContent = HELP[this.kind]; x.textContent = '放棄'; } }
  tick() {
    const n = performance.now(), dt = Math.min(0.1, (n - this.last) / 1000); this.last = n; if (this.end) { if (n > this.end) this.close(); return; } this.t -= dt; const k = Math.max(0, this.t / this.T); this.el.querySelector('.tm s').style.transform = `scaleX(${k})`; this.el.querySelector('header em').textContent = Math.max(0, this.t).toFixed(1); this.el.classList.toggle('low', k < 0.3);
    if (this.kind === 'ring') this.spin(dt); if (this.t <= 0) this.finish(false, '時間到了');
  }
  finish(ok, s) { if (this.end) return; this.ok = ok; this.end = performance.now() + (ok ? 550 : 800); this.el.classList.add(ok ? 'ok' : 'no'); this.bd.dataset.s = ok ? '駭入成功' : '駭入失敗'; this.el.querySelector('footer span').textContent = ok ? '已取得權限' : `${s}${this.risk ? '　' + this.risk : ''}`; this.o.sfx(ok ? 'accept' : 'fail'); }
  close() { if (!this.on) return; this.on = false; this.el.hidden = true; const f = this.done, ok = !!this.ok && !!this.end; this.done = null; this.ok = false; this.o.closed(); f?.(ok); }
  hit(i) { if (this.kind === 'chain') this.take(i); else if (this.kind === 'wire') this.turn(i); else this.press(); }
  /** 測試用：直接解開 */
  solve() { if (this.on) this.finish(true); }

  // ---------- 碼鏈：先走出一條合法路徑，再從路徑抄出目標，所以一定有解 ----------
  chain() {
    const n = this.n = this.lv > 1 ? 5 : 4, len = this.lv + 2; this.cells = Array.from({ length: n * n }, () => pick(CODES)); let at = Math.floor(Math.random() * n), path = [at]; for (let i = 1; i < len; i++) { const c = at % n, r = (at - c) / n, opt = Array.from({ length: n }, (_, k) => (i & 1 ? k * n + c : r * n + k)).filter((q) => !path.includes(q)); at = pick(opt); path.push(at); }
    this.path = path; this.goal = path.map((q) => this.cells[q]); this.buf = []; this.used = new Set(); this.max = len + 2; this.bd.innerHTML = `<div class="gl"></div><div class="bf"></div><div class="gd" style="--n:${n}">${this.cells.map((c, i) => `<button data-i="${i}">${c}</button>`).join('')}</div>`; this.at = null; this.show();
  }
  got() { for (let k = Math.min(this.goal.length, this.buf.length); k > 0; k--) if (this.goal.slice(0, k).every((v, i) => this.buf[this.buf.length - k + i] === v)) return k; return 0; } // 目前已接上幾碼
  show() { const n = this.n, g = this.got(), ok = (i) => { const c = i % n, r = (i - c) / n; return !this.used.has(i) && (this.at === null ? r === 0 : this.buf.length & 1 ? c === this.at % n : r === Math.floor(this.at / n)); }; this.bd.querySelector('.gl').innerHTML = '目標 ' + this.goal.map((v, i) => `<b class="${i < g ? 'y' : ''}">${v}</b>`).join(''); this.bd.querySelector('.bf').innerHTML = '已選 ' + Array.from({ length: this.max }, (_, i) => `<b>${this.buf[i] || ''}</b>`).join(''); [...this.bd.querySelectorAll('.gd button')].forEach((b, i) => { b.disabled = !ok(i); b.classList.toggle('u', this.used.has(i)); b.classList.toggle('w', !b.disabled && this.cells[i] === this.goal[g]); }); }
  take(i) { this.used.add(i); this.buf.push(this.cells[i]); this.at = i; this.o.sfx('ui'); this.show(); if (this.got() === this.goal.length) return this.finish(true); if (this.buf.length >= this.max || !this.bd.querySelector('.gd button:not(:disabled)')) return this.finish(false, '格子填滿了'); this.focus(); }

  // ---------- 接線：tile = 開口位元（上1 右2 下4 左8），點一下順時針轉 90 度 ----------
  wire() {
    const w = this.w = this.lv > 1 ? 5 : 4, h = this.hh = this.lv > 2 ? 5 : 4, D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; let P; do { let x = 0, y = this.y0 = Math.floor(Math.random() * h); const seen = new Set([y * w]); P = [[x, y]]; while (x < w - 1 || P.length < w + this.lv) { const o = D.filter(([a, b]) => x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && !seen.has((y + b) * w + x + a)); if (!o.length) { P = null; break; } const d = pick(o); x += d[0]; y += d[1]; seen.add(y * w + x); P.push([x, y]); if (x === w - 1 && P.length >= w + this.lv) break; } this.y1 = y; } while (!P);
    const t = this.tile = Array.from({ length: w * h }, () => pick([5, 3, 3, 7])), bit = (a, b) => D.find(([p, q]) => p === b[0] - a[0] && q === b[1] - a[1])[2]; P.forEach((p, i) => { t[p[1] * w + p[0]] = (i ? bit(p, P[i - 1]) : 8) | (i < P.length - 1 ? bit(p, P[i + 1]) : 2); }); this.rot = t.map(() => 0); do t.forEach((v, i) => { for (let k = Math.floor(Math.random() * 4); k--;) t[i] = this.cw(t[i]); }); while (this.live().win);
    this.bd.innerHTML = `<div class="gd" style="--n:${w}">${t.map((v, i) => `<button data-i="${i}" aria-label="線路 ${i % w + 1},${Math.floor(i / w) + 1}"><svg viewBox="0 0 40 40"><path d="${[[1, 'M20 20V0'], [2, 'M20 20H40'], [4, 'M20 20V40'], [8, 'M20 20H0']].filter(([b]) => v & b).map((q) => q[1]).join('')}"/><circle cx="20" cy="20" r="4"/></svg></button>`).join('')}</div>`; this.glow();
  }
  cw(v) { return ((v << 1) | (v >> 3)) & 15; }
  /** 從左側入口開始，找出通電的格子 */
  live() { const { w, hh: h, tile: t } = this, S = new Set(), Q = []; if (t[this.y0 * w] & 8) { S.add(this.y0 * w); Q.push(this.y0 * w); } while (Q.length) { const i = Q.pop(), x = i % w, y = (i - x) / w; for (const [a, b, o, e] of [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]) { const X = x + a, Y = y + b, j = Y * w + X; if (t[i] & o && X >= 0 && X < w && Y >= 0 && Y < h && t[j] & e && !S.has(j)) { S.add(j); Q.push(j); } } } const z = this.y1 * w + w - 1; return { S, win: S.has(z) && !!(t[z] & 2) }; }
  glow() { const { S, win } = this.live(); [...this.bd.querySelectorAll('button')].forEach((b, i) => { b.classList.toggle('y', S.has(i)); b.classList.toggle('in', i === this.y0 * this.w); b.classList.toggle('out', i === this.y1 * this.w + this.w - 1); }); if (win) this.finish(true); }
  turn(i, back) { for (let k = back ? 3 : 1; k--;) this.tile[i] = this.cw(this.tile[i]); this.rot[i] += back ? -90 : 90; this.bd.querySelectorAll('svg')[i].style.transform = `rotate(${this.rot[i]}deg)`; this.o.sfx('ui'); this.glow(); }

  // ---------- 攔截：每道防壁是一排滑動的代碼，黃色目標滑進中間的框時按下；失手扣 2.5 秒 ----------
  // a 是框中央目前對到第幾格（小數），c 是目標在第幾格，v 是每秒滑幾格；代碼頭尾相接
  ring() {
    this.need = this.lv + 2; this.n = 0; this.v = 2.6 + this.lv * 0.4; this.bd.innerHTML = `<button class="rg" data-i="0" aria-label="攔截"><span class="tg">攔截目標<b></b><i></i></span><span class="rows">${Array.from({ length: this.need }, (_, i) => `<span class="tr"><i>防壁 ${String(i + 1).padStart(2, '0')}</i><span class="vw"><span class="bl"></span></span><em>待命</em></span>`).join('')}</span></button><div class="lg"></div>`;
    this.rows = [...this.bd.querySelectorAll('.tr')]; for (const r of this.rows) { this.fill(r, -1, ''); r.querySelector('.bl').style.transform = `translateX(${-ROW * CELL}em)`; } this.a = Math.random() * ROW; this.log(`連線　通道 0x${hex(4)}`); this.log(`偵測到 ${this.need} 道防壁`); this.zone();
  }
  /** 一排代碼：目標只出現一次，前後各多接一輪才能無縫捲動 */
  fill(r, c, code) { const L = Array.from({ length: ROW }, (_, i) => (i === c ? code : pick(CODES.filter((q) => q !== code)))); r.querySelector('.bl').innerHTML = [0, 1, 2].map(() => L.map((q, i) => `<b class="${i === c ? 't' : ''}">${q}</b>`).join('')).join(''); }
  zone() {
    const r = this.rows[this.n]; if (!r) return; this.c = Math.floor(((this.a + Math.sign(this.v) * (3 + Math.random() * 3)) % ROW + ROW) % ROW); const code = pick(CODES.filter((q) => q !== this.code)); this.code = code; this.fill(r, this.c, code); r.className = 'tr on'; r.querySelector('em').textContent = '運轉中'; this.bd.querySelector('.tg b').textContent = code; this.bd.querySelector('.tg i').textContent = `${this.n}/${this.need}`; this.spin(0);
  }
  /** 目標離框中央幾格 */
  get off() { const d = ((this.a - this.c) % ROW + ROW) % ROW; return Math.min(d, ROW - d); }
  spin(dt) { const r = this.rows[this.n]; if (!r) return; this.a = ((this.a + this.v * dt) % ROW + ROW) % ROW; r.querySelector('.bl').style.transform = `translateX(${(-(this.a + ROW) * CELL).toFixed(3)}em)`; r.classList.toggle('in', this.off <= HIT); }
  press() {
    const r = this.rows[this.n]; if (!r) return; r.classList.remove('miss'); if (this.off > HIT) { this.t -= 2.5; void r.offsetWidth; r.classList.add('miss'); this.log('攔截落空　時限 −2.5 秒', 'r'); this.o.sfx('fail'); return; }
    r.className = 'tr ok'; r.querySelector('em').textContent = '已突破'; r.querySelector('.bl').style.transform = `translateX(${-(this.c + ROW) * CELL}em)`; this.n++; this.v = -this.v * 1.12; this.log(`防壁 ${String(this.n).padStart(2, '0')} 已突破　${this.code} → 0x${hex(6)}`, 'y'); this.bd.querySelector('.tg i').textContent = `${this.n}/${this.need}`; this.o.sfx('ui'); if (this.n >= this.need) return this.finish(true); this.zone();
  }
  /** 終端機記錄，只留最後三行 */
  log(s, k = '') { const e = this.bd.querySelector('.lg'); if (!e) return; const p = document.createElement('p'); p.className = k; p.textContent = '> ' + s; e.append(p); while (e.children.length > 3) e.firstChild.remove(); }
}
