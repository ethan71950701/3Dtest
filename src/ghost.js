// 幽靈車：記下每場比賽跑得最快那一次的路線，下次跑同一場時看到一台半透明的青色車照那次的跑法走（不會撞到）。
// 自己的紀錄存在這台裝置；有登入雲端帳號時，最快紀錄會上傳到排行榜（可以關掉）。
const STEP = 0.2, MAX = 1800, KEY = 'nh-ghosts', COL = [0.02, 0.85, 1]; // 每 0.2 秒記一點，最長 6 分鐘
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
  get mode() { const v = this.store.get('nh-ghost'); return v === '0' ? 0 : v === '2' ? 2 : 1; }
  set mode(v) { this.store.set('nh-ghost', String(v)); }
  get upload() { return this.store.get('nh-ghost-up') !== '0'; }
  set upload(v) { this.store.set('nh-ghost-up', v ? '1' : '0'); }
  /** 街機和擬真跑出來的時間不能比，分開記 */
  key(id) { const p = this.game.pl; return id + (p.sim && p.kind !== 20 ? 's' : ''); }
  local(key) { const g = (J(this.store.get(KEY)) || {})[key]; return g && valid(g.d) ? { ...g, name: '你' } : null; }
  save(key, g) { const all = J(this.store.get(KEY)) || {}; all[key] = g; this.store.set(KEY, JSON.stringify(all)); }
  async top(key) { const C = this.cloud(); if (!C?.on) return []; const v = await C.call('/ghost/top', { race: key }); return v.top || []; }
  async fetch(key) {
    const C = this.cloud(), first = (await this.top(key))[0]; if (!first) return null;
    const v = await C.call('/ghost/get', { race: key, name: first.name }), d = J(v.d); return valid(d) ? { d, t: v.t, k: v.kind, name: v.name } : null;
  }
  /** game 的事件：比賽開始、完成、失敗 */
  on(type, e) {
    if (type === 'start' && e.type === 'race') {
      const key = this.key(e.id), run = (this.run = { id: e.id, key, g: null }); this.rec = { id: e.id, key, d: [] }; if (!this.mode) return;
      run.g = this.local(key); const show = () => run.g && this.toast(`幽靈車：${run.g.name}　${fmt(run.g.t)}`); if (this.mode !== 2) return void show();
      this.fetch(key).then((g) => { if (this.run !== run) return; if (g) run.g = g; show(); }).catch(show);
    } else if (type === 'complete' && this.rec?.id === e.id) { this.finish(e.value); } else if (type === 'fail' && this.rec?.id === e.id) { this.rec = this.run = null; }
  }
  finish(t) {
    const { key, d } = this.rec, ghost = this.run?.g, kind = this.game.pl.kind; this.rec = this.run = null; if (!valid(d) || !(t > 0)) return;
    if (ghost) this.toast(t < ghost.t ? `比幽靈車快 ${(ghost.t - t).toFixed(2)} 秒` : `比幽靈車慢 ${(t - ghost.t).toFixed(2)} 秒`);
    const best = this.local(key); if (!best || t < best.t) this.save(key, { t: r(t), k: kind, d });
    const C = this.cloud(); if (C?.on && C.linked && this.upload) C.call('/ghost/put', { token: C.s.token, race: key, t: r(t), kind, d: JSON.stringify(d) });
  }
  /** 每幀：比賽開跑後記位置 */
  tick() {
    const R = this.rec, c = this.game.cur, p = this.game.pl; if (!R || c?.m.id !== R.id || c.count > 0 || c.ask > 0) return;
    while (R.d.length < MAX * 4 && (R.d.length / 4) * STEP <= c.t) R.d.push(r(p.x), r(p.y), r(p.z), r(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))));
  }
  /** 要畫的幽靈車 */
  items(cx, cz) {
    const g = this.run?.g, c = this.game.cur; if (!g || c?.m.id !== this.run.id) return []; const t = c.count > 0 || c.ask > 0 ? 0 : c.t; if (t > (g.d.length / 4) * STEP + 2) return []; const q = at(g.d, t), dist = Math.hypot(q.x - cx, q.z - cz); if (dist > 250) return [];
    return [{ k: 'ghost', t: Number.isInteger(g.k) && g.k >= 0 && g.k <= 20 ? g.k : 0, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: 0, roll: 0, col: COL, brake: -9 /* 著色器用這個值認出幽靈車 */, ghost: true, d: dist }];
  }
}
