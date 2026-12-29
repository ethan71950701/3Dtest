// 幽靈車：記下每場比賽跑得最快的路線，下次跑同一場時看到半透明的車照那次的跑法走（不會撞到）。
//   青色細點＝你自己最快（存在這台裝置）；紅色橫紋＝世界紀錄（存在雲端；登入帳號自動上榜，沒登入的打個暱稱就上榜，可以關掉）。
const STEP = 0.2, MAX = 1800, KEY = 'nh-ghosts';
/** 兩種幽靈車：brake 值讓著色器分辨花紋（-9 細點、-13 橫紋） */
const LOOK = { me: { col: [0.02, 0.85, 1], brake: -9, css: '#23e0ee' }, wr: { col: [1, 0.06, 0.12], brake: -13, css: '#ff3b52' } }; // 每 0.2 秒記一點，最長 6 分鐘
const J = (t) => { try { return JSON.parse(t); } catch { return null; } };
const r = (v) => Math.round(v * 100) / 100;
export const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
/** 路線是一串 x, y, z, 車頭方向；檢查格式，壞資料不畫 */
export const valid = (d) => Array.isArray(d) && d.length >= 8 && d.length % 4 === 0 && d.length <= MAX * 4 && d.every(Number.isFinite);
export function at(d, t) {
  const n = d.length / 4, i = Math.min(n - 1, Math.max(0, t / STEP)), a = Math.floor(i), b = Math.min(n - 1, a + 1), k = i - a, mix = (j) => d[a * 4 + j] + (d[b * 4 + j] - d[a * 4 + j]) * k, turn = Math.atan2(Math.sin(d[b * 4 + 3] - d[a * 4 + 3]), Math.cos(d[b * 4 + 3] - d[a * 4 + 3]));
  return { x: mix(0), y: mix(1), z: mix(2), yaw: d[a * 4 + 3] + turn * k, v: Math.hypot(d[b * 4] - d[a * 4], d[b * 4 + 2] - d[a * 4 + 2]) / STEP };
}

export class Ghost {
  /** o：{ game, store, cloud() 雲端物件, toast(文字) } */
  constructor(o) { Object.assign(this, o); this.rec = null; this.run = null; }
  /** 0 關、1 自己最快、2 世界紀錄、3 兩台都顯示 */
  get mode() { const v = this.store.get('nh-ghost'); return v === '0' || v === '1' || v === '2' ? +v : 3; }
  set mode(v) { this.store.set('nh-ghost', String(v)); }
  get upload() { return this.store.get('nh-ghost-up') !== '0'; }
  set upload(v) { this.store.set('nh-ghost-up', v ? '1' : '0'); }
  /** 街機和擬真跑出來的時間不能比，分開記 */
  key(id) { const p = this.game.pl; return id + (p.sim && p.kind !== 20 ? 's' : ''); }
  local(key) { const g = (J(this.store.get(KEY)) || {})[key]; return g && valid(g.d) ? g : null; }
  save(key, g) { const all = J(this.store.get(KEY)) || {}; all[key] = g; this.store.set(KEY, JSON.stringify(all)); }
  /** 所有比賽的世界紀錄 { 編號: { name, t } }；連不上回傳 null */
  async records() { const C = this.cloud(); if (!C?.on) return null; return (await C.call('/wr', {})).wr || null; }
  /** game 的事件：比賽開始、完成、失敗 */
  on(type, e) {
    if (type === 'start' && e.type === 'race') {
      const key = this.key(e.id), run = (this.run = { id: e.id, me: this.mode & 1 ? this.local(key) : null, wr: null }); this.rec = { id: e.id, key, d: [] };
      const show = () => { const t = [run.me && `青色：你最快 ${fmt(run.me.t)}`, run.wr && `紅色：世界紀錄 ${fmt(run.wr.t)}　${run.wr.name}`].filter(Boolean); if (t.length) this.toast(t.join('　｜　')); };
      const C = this.cloud(); if (!(this.mode & 2) || !C?.on) return void show();
      C.call('/wr/get', { race: key }).then((v) => { if (this.run !== run) return; const d = J(v.d); if (valid(d)) { const g = { d, t: v.t, k: v.kind, name: String(v.name) }; if (run.me && Math.abs(run.me.t - g.t) < 0.02) run.me = null; /* 紀錄就是你自己的：只畫一台 */ run.wr = g; } show(); }).catch(show);
    } else if (type === 'complete' && this.rec?.id === e.id) { this.finish(e.value); } else if (type === 'fail' && this.rec?.id === e.id) { this.rec = this.run = null; }
  }
  finish(t) {
    const { key, d } = this.rec, kind = this.game.pl.kind, wr = this.run?.wr; this.rec = this.run = null; if (!valid(d) || !(t > 0)) return;
    const best = this.local(key), say = [best && (t < best.t ? `刷新自己的紀錄，快了 ${(best.t - t).toFixed(2)} 秒` : `比自己最快慢 ${(t - best.t).toFixed(2)} 秒`), wr && t >= wr.t && `離世界紀錄 ${(t - wr.t).toFixed(2)} 秒`].filter(Boolean); if (say.length) this.toast(say.join('　｜　'));
    if (!best || t < best.t) this.save(key, { t: r(t), k: kind, d });
    const C = this.cloud(); if (!C?.on || !this.upload) return; const run = { race: key, t: r(t), kind, d: JSON.stringify(d) };
    if (C.linked) C.call('/wr/put', { token: C.s.token, ...run }).then((v) => this.placed(v, t));
    else this.guest(C, run);
  }
  /** 上傳後告訴玩家結果 */
  placed(v, t, as = '') { if (v.record) this.toast(`世界紀錄！${fmt(t)}${as}`); else if (v.rank <= 10) this.toast(`排行榜第 ${v.rank} 名　${fmt(t)}${as}`); }
  /** 沒登入：取過暱稱就直接上傳；還沒取過，擠得進前十名才問（按過「不用」這次就不再問） */
  async guest(C, run) {
    const v = await C.call('/wr', {}); if (!v.guest || !v.wr) return; /* 雲端還是舊版 */ const name = this.store.get('nh-wr-name');
    if (name && v.board) { if ((await this.submit(C, run, name)) === 'taken') this.prompt(C, run, `「${name}」有人用了，換一個`); return; }
    let place = 1;
    if (v.board) { const top = (await C.call('/board', { race: run.race })).top; if (!top) return; place = top.filter((q) => q.t <= run.t).length + 1; if (place > 10) return; }
    else { const old = v.wr[run.race]; if (old && old.t <= run.t) return; if (name && (await this.submit(C, run, name)) !== 'taken') return; } /* 還沒有排行榜的後台：只有破紀錄才傳 */
    if (!this.declined) this.prompt(C, run, name ? `「${name}」有人用了，換一個` : '', place);
  }
  /** 回傳錯誤代碼；成功回傳空字串 */
  async submit(C, run, name) {
    let id = this.store.get('nh-wr-id'); if (!/^[0-9a-f]{48}$/.test(id || '')) { id = [...crypto.getRandomValues(new Uint8Array(24))].map((v) => v.toString(16).padStart(2, '0')).join(''); this.store.set('nh-wr-id', id); }
    const v = await C.call('/wr/guest', { ...run, name, id }); if (v.err) return v.err; this.store.set('nh-wr-name', name); this.placed(v, run.t, `　以「${name}」上榜`); return '';
  }
  /** 輸入暱稱的小卡片。不搶游標（車可能還在開），40 秒沒理就自己收掉 */
  prompt(C, run, why, place = 1) {
    this.ask?.close(); const e = document.createElement('div'); e.id = 'wrask'; e.className = 'svf';
    e.innerHTML = `<b>${place === 1 ? '破世界紀錄！' : `排行榜第 ${place} 名！`}${fmt(run.t)}</b><small></small><input maxlength="16" aria-label="上榜暱稱"><div><button type="button" class="k pri">上榜</button><button type="button" class="k">不用</button></div>`;
    const [say, input, yes, no] = [e.querySelector('small'), e.querySelector('input'), ...e.querySelectorAll('button')]; say.textContent = why || '打個暱稱就能上榜，不用登入'; input.value = '玩家' + (1000 + Math.floor(Math.random() * 9000));
    const close = () => { clearTimeout(timer); e.remove(); if (this.ask?.el === e) this.ask = null; }, timer = setTimeout(close, 40e3);
    const send = async () => { clearTimeout(timer); yes.disabled = true; const err = await this.submit(C, run, input.value.trim()); yes.disabled = false; if (!err) return close(); say.textContent = { name: '暱稱要 2～16 個字（中文、英文、數字、底線）', taken: '這個暱稱有人用了，換一個', net: '連不上雲端，再按一次試試' }[err] || '上傳失敗'; };
    yes.onclick = send; no.onclick = () => { this.declined = true; close(); }; input.onfocus = () => clearTimeout(timer); e.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter' && !k.isComposing) send(); else if (k.key === 'Escape') close(); });
    document.body.append(e); this.ask = { el: e, yes: send, close };
  }
  /** 每幀：比賽開跑後記位置 */
  tick() {
    const R = this.rec, c = this.game.cur, p = this.game.pl; if (!R || c?.m.id !== R.id || c.count > 0 || c.ask > 0) return;
    while (R.d.length < MAX * 4 && (R.d.length / 4) * STEP <= c.t) R.d.push(r(p.x), r(p.y), r(p.z), r(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))));
  }
  /** 要畫的幽靈車 */
  items(cx, cz) {
    const run = this.run, c = this.game.cur, out = []; this.shown = []; if (!run || c?.m.id !== run.id) return out; const t = c.count > 0 || c.ask > 0 ? 0 : c.t;
    for (const who of ['me', 'wr']) {
      const g = run[who]; if (!g || t > (g.d.length / 4) * STEP + 2) continue; const q = at(g.d, t), dist = Math.hypot(q.x - cx, q.z - cz); if (dist > 250) continue; const L = LOOK[who];
      out.push({ k: 'ghost' + who, t: Number.isInteger(g.k) && g.k >= 0 && g.k <= 20 ? g.k : 0, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: 0, roll: 0, col: L.col, brake: L.brake, ghost: true, d: dist });
      this.shown.push({ who, x: q.x, y: q.y + 2.1, z: q.z, d: dist, text: who === 'me' ? `你最快 ${fmt(g.t)}` : `${g.name} ${fmt(g.t)}`, css: L.css });
    }
    return out;
  }
  /** 車頭上的名牌（幽靈車和連線玩家共用）。project(x, y, z) 回傳畫面座標（像素），在鏡頭後面回傳 null */
  tags(list, project) {
    if (typeof document === 'undefined') return; const E = (this.el ||= new Map()), used = [], live = new Set();
    for (const g of list) {
      const q = g.d < 140 ? project(g.x, g.y, g.z) : null; if (!q) continue; let e = E.get(g.who); if (!e) { e = document.createElement('div'); e.className = 'gtag'; document.getElementById('hud').append(e); E.set(g.who, e); }
      live.add(g.who); e.hidden = false; if (e.textContent !== g.text) e.textContent = g.text; if (e.dataset.css !== g.css) { e.dataset.css = g.css; e.style.color = e.style.borderColor = g.css; }
      let y = q[1]; for (const u of used) if (Math.abs(u[0] - q[0]) < 150 && Math.abs(u[1] - y) < 24) y = u[1] - 24; used.push([q[0], y]); /* 兩塊名牌上下錯開 */ e.style.transform = `translate(${q[0].toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -100%)`;
    }
    for (const [who, e] of E) if (!live.has(who)) { e.remove(); E.delete(who); }
  }
}
