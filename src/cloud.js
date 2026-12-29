// 雲端存檔：自訂名稱＋密碼，換裝置登入就能接著玩。規則很簡單：最後玩的那份蓋過舊的，被蓋掉的後台留一份。
// URL 空白時整個功能不出現：只有正式網站會連後台，本機測試不會混進人次。後台程式與設定步驟在 cloud/。
export const URL_ = globalThis.location?.hostname === 'ethan71950701.github.io' ? 'https://neon-harbor.deadstar7195.workers.dev' : '';
const KEY = 'nh-cloud', EVERY = 60e3, MUTE = ['nh-hour', 'nh-mapf', 'nh-newsed']; // 時鐘、地圖篩選這些不算有進度
const J = (t) => { try { return JSON.parse(t); } catch { return null; } };
export const WHY = { name: '名稱要 2～16 個字，可以用中文、英文、數字、底線', pass: '密碼至少 6 個字', taken: '這個名稱有人用了，換一個', wrong: '名稱或密碼不對', wait: '試太多次了，請 15 分鐘後再試', full: '今天新開的帳號太多了，請明天再試', login: '登入過期了，請重新登入', net: '連不上雲端，進度還是存在這台裝置', server: '雲端出了問題，請稍後再試', space: '瀏覽器空間不夠，沒有換成雲端的進度' };
/** 密碼先在這台裝置上換算過才送出，後台看不到原本的密碼 */
export async function secret(name, pass) { const e = new TextEncoder(), n = String(name).normalize('NFKC').trim().toLowerCase(), k = await crypto.subtle.importKey('raw', e.encode(pass), 'PBKDF2', false, ['deriveBits']); return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('neon-harbor:' + n), iterations: 210000 }, k, 256))].map((v) => v.toString(16).padStart(2, '0')).join(''); }

export class Cloud {
  /** o：{ saves, url, say(文字), reload(), playing() } */
  constructor(o) { Object.assign(this, { now: () => Date.now(), fetch: (...a) => fetch(...a) }, o); this.url ??= URL_; this.ok = false; this.busy = null; this.err = ''; this.last = 0; this.s = J(this.saves.get(KEY)); if (this.s && typeof this.s.token !== 'string') this.s = null; this.boot = this.s?.sig ? this.s.at : null; }
  get on() { return !!this.url; }
  get linked() { return !!this.s; }
  /** 登入時在玩哪一格，就只同步那一格 */
  get here() { return !!this.s && this.s.slot === this.saves.cur; }
  keep() { return this.saves.write({ [KEY]: this.s && JSON.stringify(this.s) }); }
  sig(b) { const d = { ...b.d }; for (const k of MUTE) delete d[k]; const t = JSON.stringify(d); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h + ':' + t.length; }
  async call(path, body, o = {}) { let r; try { r = await this.fetch(this.url + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), ...o }); } catch { return { err: 'net' }; } const v = await r.json().catch(() => null); return v || { err: 'server' }; }
  /** 開新帳號或登入。join：開新的 */
  async enter(join, name, pass) {
    if (String(name ?? '').trim().length < 2) return 'name'; if (String(pass ?? '').length < 6) return 'pass'; const r = await this.call(join ? '/join' : '/login', { name, pass: await secret(name, pass), guest: this.saves.get('nh-wr-id') || undefined }); if (r.err) return r.err;
    this.s = { token: r.token, name: r.name, slot: this.saves.cur, ver: -1, at: 0, sig: '', sent: '' }; this.keep(); this.ok = false; return (await this.sync(!join)) || '';
  }
  async leave(all) { if (!this.s) return ''; const r = await this.call(all ? '/delete' : '/logout', { token: this.s.token }); if (all && r.err) return r.err; this.s = null; this.ok = false; this.keep(); return ''; }
  /** 有進度就記下時間；回傳現在的進度 */
  mark() { const b = this.saves.check(this.saves.live()); if (!b || !this.s) return null; const g = this.sig(b); if (g !== this.s.sig) { const first = !this.s.sig; this.s.sig = g; if (!first || !this.s.at) this.s.at = this.now(); this.keep(); } return b; }
  /** 換成雲端那份；這台原本的放進「復原」，再重新載入 */
  take(r) {
    const S = this.saves, b = S.check(r.d), me = S.check(S.live()); if (!b) return 'server'; const at = this.now() - (r.ago || 0), g = this.sig(b); if (me && this.sig(me) === g) { Object.assign(this.s, { ver: r.ver, at, sig: g, sent: g }); this.keep(); this.ok = true; return ''; }
    const s = { ...this.s, ver: r.ver, at, sig: g, sent: g }, o = { [KEY]: JSON.stringify(s), ...S.fields(b) }; if (me) o['nh-undo'] = JSON.stringify({ n: S.cur, b: me }); if (!S.swap(o)) return 'space'; this.s = s; this.reload(); return '';
  }
  /** 先看雲端再決定：雲端比較新就換過來，這台比較新就傳上去。first：剛登入，雲端有進度就以雲端為準 */
  async sync(first) { if (this.busy) return this.busy; this.busy = this.run(first).finally(() => { this.busy = null; }); return this.busy; }
  async run(first) {
    if (!this.on || !this.here || this.saves.store.off) return ''; const S = this.s; let mine = this.mark();
    if (!this.ok || first) { // 這次打開後第一次：一定要先看過雲端，才准上傳
      const r = await this.call('/load', { token: S.token }); if (r.err) return this.fail(r.err); if (this.s !== S || this.saves.store.off) return ''; const cloud = r.d ? this.now() - r.ago : 0, local = first || !mine ? 0 : S.sent === '' ? S.at : this.boot && !this.late ? this.boot : S.at;
      if (r.d && r.ver !== S.ver && cloud > local) return this.take(r); this.ok = true; /* 沒變過，或這台比較新 */ if (r.ver === S.ver && S.sent === S.sig) { this.done(); return ''; } if (!r.d) S.ver = r.ver;
    }
    mine = this.mark(); if (!mine || S.sent === S.sig) { this.done(); return ''; } const g = S.sig, r = await this.call('/save', { token: S.token, base: S.ver, ago: Math.max(0, this.now() - S.at), d: this.saves.text(mine) });
    if (r.err === 'old') return this.take(r); if (r.err === 'again') { this.ok = false; return ''; } if (r.err) return this.fail(r.err); S.ver = r.ver; S.sent = g; this.keep(); this.done(); if (r.kept) this.say?.('這台玩得比較晚，已蓋過雲端的舊進度；舊的那份還留著'); return '';
  }
  done() { this.err = ''; this.last = this.now(); }
  fail(e) { this.err = e; if (e === 'login') { this.s = null; this.keep(); } return e; }
  /** 關掉或切走時：能傳就傳。用 keepalive，頁面關了也會送完 */
  bye() { if (!this.on || !this.here || !this.ok || this.busy || this.saves.store.off) return; const b = this.mark(), S = this.s; if (!b || S.sent === S.sig) return; const body = JSON.stringify({ token: S.token, base: S.ver, ago: Math.max(0, this.now() - S.at), d: this.saves.text(b) }), g = S.sig; if (body.length > 60000) return void this.sync(); this.busy = this.fetch(this.url + '/save', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true }).then((r) => r.json()).then((r) => { if (r.ver && !r.err) { S.ver = r.ver; S.sent = g; this.keep(); this.done(); } else this.ok = false; }).catch(() => { this.ok = false; }).finally(() => { this.busy = null; }); }
  /** 拿回上次被蓋掉的那份，放進空的存檔格 */
  async old() { const r = await this.call('/prev', { token: this.s.token }); if (r.err) return { err: r.err }; const b = r.d && this.saves.check(r.d); if (!b) return { n: 0, none: true }; return { n: this.saves.add(b) }; }
  start() { if (!this.on) return; if (/[?&]nostat\b/.test(globalThis.location?.search || '')) { this.stat = false; this.say?.('這台裝置之後不列入遊玩人數'); } this.sync(); setTimeout(() => { this.late = true; }, 45e3); setInterval(() => { if (!document.hidden) this.sync(); }, EVERY); addEventListener('visibilitychange', () => (document.hidden ? this.bye() : this.sync())); addEventListener('online', () => this.sync()); addEventListener('pagehide', () => this.bye()); }

  // ---------- 匿名人次 ----------
  get stat() { return this.saves.get('nh-stat') !== '0'; }
  set stat(v) { try { this.saves.put('nh-stat', v ? '1' : '0'); } catch { /* 無痕 */ } }
  /** 每台裝置每件事只送一次；back 一天一次。不送任何編號 */
  hit(ev) { if (!this.on || !this.stat) return false; const k = 'nh-hits', o = J(this.saves.get(k)) || {}, d = new Date(this.now()).toISOString().slice(0, 10); if (ev === 'open') { ev = o.new ? 'back' : 'new'; if (o.day === d) return false; o.day = d; } else if (o[ev]) return false; o[ev] = 1; if (!this.saves.write({ [k]: JSON.stringify(o) })) return false; this.call('/hit', { ev }, { keepalive: true }); return ev; }
}
