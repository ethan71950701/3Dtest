// 連線（P2P）：開房拿到 4 個字的房間碼，朋友輸入就看得到彼此的車。最多 4 人。
// 雲端（cloud/worker.js 的 /room/*）只幫忙交換一次連線資料，之後位置和訊息都是瀏覽器直接互傳；
// 來賓只連房主，房主轉給其他人。別人傳來的東西一律當不可信：數字夾範圍、名字截短。
export const SAYS = ['嗨', '跟我來', '等我一下', '再來一場', '厲害', '我先走了'];
export const MAX = 4;
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const LAG = 120, LOST = 20000, EVERY = 66;
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
export const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 12) || '玩家';
/** 位置：[x, y, z, 車頭方向, 車款, 步行, r, g, b] */
export const unpack = (s) => (Array.isArray(s) && s.length === 9 && s.every(Number.isFinite) ? { x: num(s[0], -5000, 5000), y: num(s[1], -100, 1000), z: num(s[2], -5000, 5000), yaw: num(s[3], -7, 7), kind: Number.isInteger(s[4]) && s[4] >= 0 && s[4] <= 20 ? s[4] : 0, foot: !!s[5], col: [num(s[6], 0, 2), num(s[7], 0, 2), num(s[8], 0, 2)] } : null);
/** 在兩筆位置之間內插；bufs 依收到時間排序 */
export function sample(buf, t) {
  let i = buf.length - 1; while (i > 0 && buf[i - 1].at >= t) i--; const b = buf[i], a = buf[i - 1] || b, k = b.at > a.at ? Math.min(1, Math.max(0, (t - a.at) / (b.at - a.at))) : 1;
  if (Math.hypot(b.x - a.x, b.z - a.z) > 40) return b; /* 傳送：不要滑過去 */
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return { ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + turn * k };
}

export class Net {
  /** o：{ cloud() 雲端物件, state() 我的位置陣列, event(類型, 資料), RTC } */
  constructor(o) { Object.assign(this, o); this.RTC ||= globalThis.RTCPeerConnection; this.reset(); }
  reset() { this.room = null; this.links = new Map(); this.players = new Map(); this.lobby = null; this.busy = false; this.err = ''; clearInterval(this.sendT); clearTimeout(this.pollT); }
  get on() { return !!this.room; }
  get ready() { return !!(this.cloud()?.on && this.RTC); }
  get me() { return this.room?.id; }
  nameOf(id) { return id === this.me ? this.room.name : this.players.get(id)?.name || '玩家'; }
  call(path, body) { return this.cloud().call(path, body); }
  start(room) { this.room = room; this.sendT = setInterval(() => this.tick(), EVERY); this.event('change'); }

  async host(name) {
    if (this.on || this.busy) return; this.busy = true; this.err = ''; this.event('change'); const r = await this.call('/room/new', {}); this.busy = false;
    if (!r.code) return this.fail(r.err); this.start({ code: r.code, key: r.key, host: true, id: 'h', name: cleanName(name), seen: new Set() }); this.poll();
  }
  /** 房主：每 3 秒看有沒有人要進來 */
  async poll() {
    const R = this.room; if (!R?.host) return;
    if (this.links.size < MAX - 1) {
      const r = await this.call('/room/poll', { code: R.code, key: R.key }); if (this.room !== R) return;
      for (const k of r.knocks || []) { if (R.seen.has(k.id) || this.links.size >= MAX - 1) continue; R.seen.add(k.id); this.accept(R, k).catch(() => this.drop(String(k.id))); }
    }
    this.pollT = setTimeout(() => this.poll(), 3000);
  }
  async accept(R, k) {
    const L = this.link(String(k.id)); await L.pc.setRemoteDescription({ type: 'offer', sdp: k.offer }); await L.pc.setLocalDescription(await L.pc.createAnswer()); await this.gathered(L.pc);
    if (this.room === R) await this.call('/room/answer', { code: R.code, key: R.key, id: k.id, answer: L.pc.localDescription.sdp });
  }
  async join(code, name) {
    code = String(code ?? '').toUpperCase().trim(); if (this.on || this.busy) return; if (!/^[A-Z2-9]{4}$/.test(code)) return this.fail('code');
    this.busy = true; this.err = ''; this.event('change'); const L = this.link('h'), stop = (e) => { if (this.links.get('h') !== L) return; this.leave(); this.fail(e); };
    try {
      await L.pc.setLocalDescription(await L.pc.createOffer()); await this.gathered(L.pc);
      const r = await this.call('/room/knock', { code, offer: L.pc.localDescription.sdp }); if (!r.id) return stop(r.err);
      let answer; for (let i = 0; i < 40 && !answer; i++) { await new Promise((f) => setTimeout(f, 1500)); if (this.links.get('h') !== L) return; answer = (await this.call('/room/wait', { code, id: r.id })).answer; }
      if (!answer) return stop('nohost'); this.room = { code, id: r.id, name: cleanName(name), host: false }; await L.pc.setRemoteDescription({ type: 'answer', sdp: answer });
      setTimeout(() => { if (this.links.get('h') === L && !L.open) stop('path'); }, 15000);
    } catch { stop('path'); }
  }
  fail(e) { this.busy = false; this.err = e === 'code' ? '房間碼是 4 個字' : e === 'noroom' ? '沒有這個房間' : e === 'full' ? '房間滿了' : e === 'nohost' ? '房主沒有回應' : e === 'path' ? '兩邊網路連不起來（換個 Wi-Fi 試試）' : e === 'net' ? '沒有網路' : '連線後台還沒更新'; this.event('change'); }
  gathered(pc) { return new Promise((done) => { if (pc.iceGatheringState === 'complete') return done(); const t = setTimeout(done, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); done(); } }); }); }
  link(id) {
    const pc = new this.RTC({ iceServers: ICE }), L = { id, pc, open: false, safe: pc.createDataChannel('safe', { negotiated: true, id: 0 }), fast: pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }), heard: Date.now() };
    L.safe.onopen = () => { L.open = true; L.heard = Date.now(); if (!this.room) return; if (!this.room.host) { clearInterval(this.sendT); this.busy = false; this.sendT = setInterval(() => this.tick(), EVERY); } this.send({ t: 'hi', name: this.room.name }, L); this.event('change'); };
    L.safe.onmessage = L.fast.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof e.data === 'string' && e.data.length < 2000) this.got(L, m); };
    L.safe.onclose = () => this.drop(id); pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') this.drop(id); });
    this.links.set(id, L); return L;
  }
  drop(id) {
    const L = this.links.get(id); if (!L) return; this.links.delete(id); L.safe.onclose = null; L.pc.close();
    if (!this.room?.host) { if (id !== 'h') return; const was = L.open; this.leave(); if (was) this.event('toast', '房主離開了，連線結束'); else this.fail('path'); return; } this.gone(id); this.relay({ t: 'bye', f: id });
  }
  gone(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); this.lobby?.in.delete(id); if (this.lobby?.by === id) this.lobby = null; this.event('toast', `${p.name} 離開了`); this.event('change'); }
  leave() { for (const L of this.links.values()) { L.safe.onclose = null; L.pc.close(); } this.reset(); this.event('change'); }

  raw(L, m, fast) { const c = fast ? L.fast : L.safe; if (c.readyState === 'open' && !(fast && c.bufferedAmount > 8000)) c.send(JSON.stringify(m)); }
  send(m, L, fast) { const msg = { ...m, f: this.me }; if (L) return this.raw(L, msg, fast); for (const l of this.links.values()) this.raw(l, msg, fast); }
  /** 房主把一個人的訊息轉給其他人 */
  relay(m, from, fast) { for (const l of this.links.values()) if (l !== from && l.id !== m.f) this.raw(l, m, fast); }
  got(L, m) {
    L.heard = Date.now(); if (this.room?.host) m.f = L.id; const id = String(m.f ?? 'h'); if (id === this.me) return;
    if (m.t === 'bye') { if (!this.room?.host) this.gone(id); return; }
    let p = this.players.get(id); const fresh = !p; if (fresh) { if (this.players.size >= MAX - 1) return; p = { id, name: '玩家', buf: [] }; this.players.set(id, p); }
    if (this.room?.host) this.relay(m, L, m.t === 's');
    if (m.t === 's') { const s = unpack(m.s); if (!s) return; s.at = Date.now(); p.buf.push(s); if (p.buf.length > 20) p.buf.shift(); if (fresh) this.event('change'); }
    else if (m.t === 'hi') { const was = p.hello; p.hello = true; p.name = cleanName(m.name); if (!was) { this.event('toast', `${p.name} 進來了`); if (this.room?.host) for (const q of this.players.values()) if (q !== p && q.hello) this.raw(L, { t: 'hi', name: q.name, f: q.id }); if (this.lobby?.by === this.me) this.send({ t: 'race', id: this.lobby.race }, L); } this.event('change'); }
    else if (m.t === 'say' && SAYS[m.i]) { p.say = SAYS[m.i]; p.sayAt = Date.now(); this.event('toast', `${p.name}：${p.say}`); }
    else if (m.t === 'race' && /^[a-z]\d{1,2}$/.test(m.id)) { if (this.lobby && this.lobby.by !== id) return; this.lobby = { race: m.id, by: id, in: new Set([id]) }; this.event('invite', { name: p.name, race: m.id }); this.event('change'); }
    else if (m.t === 'in' && this.lobby?.race === m.id) { this.lobby.in.add(id); this.event('change'); }
    else if (m.t === 'off' && this.lobby?.by === id) { this.lobby = null; this.event('change'); }
    else if (m.t === 'go' && this.lobby?.by === id && Array.isArray(m.in)) { const list = m.in.slice(0, MAX).map(String), race = this.lobby.race; this.lobby = null; if (list.includes(this.me)) this.event('go', { race, i: list.indexOf(this.me), n: list.length }); this.event('change'); }
    else if (m.t === 'done') { const t = num(m.sec, 0, 3600); this.event('toast', t > 0 ? `${p.name} 完成比賽　${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : `${p.name} 沒有跑完`); }
  }
  say(i) { if (!SAYS[i]) return; this.send({ t: 'say', i }); this.event('toast', `你：${SAYS[i]}`); }
  /** 開一場：先讓大家按加入，再由開的人按開始 */
  offer(race) { if (!this.on || (this.lobby && this.lobby.by !== this.me)) return; this.lobby = { race, by: this.me, in: new Set([this.me]) }; this.send({ t: 'race', id: race }); this.event('change'); }
  enter() { const b = this.lobby; if (!b || b.in.has(this.me)) return; b.in.add(this.me); this.send({ t: 'in', id: b.race }); this.event('change'); }
  cancel() { if (this.lobby?.by !== this.me) return; this.lobby = null; this.send({ t: 'off' }); this.event('change'); }
  go() { const b = this.lobby; if (b?.by !== this.me) return; const list = [...b.in]; this.lobby = null; this.send({ t: 'go', in: list }); this.event('go', { race: b.race, i: list.indexOf(this.me), n: list.length }); this.event('change'); }
  done(sec) { if (this.on) this.send({ t: 'done', sec }); }
  tick() {
    const s = this.state(); if (s) this.send({ t: 's', s }, null, true);
    const now = Date.now(); if (now - this.ticked > 3000) for (const L of this.links.values()) L.heard = now; /* 自己剛剛卡住或切到別的 App：重新計時，不要把人踢掉 */ this.ticked = now; for (const L of [...this.links.values()]) if (L.open && now - L.heard > LOST) this.drop(L.id);
  }
  /** 要畫的車與名牌 */
  view(cx, cz) {
    const items = [], tags = [], now = Date.now();
    for (const p of this.players.values()) {
      if (!p.buf.length) continue; const q = sample(p.buf, now - LAG), d = Math.hypot(q.x - cx, q.z - cz); if (d > 300) continue;
      if (!q.foot) items.push({ k: 'net' + p.id, t: q.kind, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: 0, roll: 0, col: q.col, brake: 0, d });
      const said = p.say && now - p.sayAt < 5000; tags.push({ who: 'n' + p.id, x: q.x, y: q.y + (q.foot ? 2.3 : 2.1), z: q.z, d, text: p.name + (q.foot ? '（步行）' : '') + (said ? `：${p.say}` : ''), css: '#fcee0a' });
    }
    return { items, tags };
  }
}
