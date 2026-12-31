// 連線（P2P）：開房拿到 4 個字的房間碼，朋友輸入就看得到彼此的車。最多 4 人。
// 雲端（cloud/worker.js 的 /room/*）只幫忙交換一次連線資料，之後位置和訊息都是瀏覽器直接互傳；
// 來賓只連房主，房主轉給其他人。別人傳來的東西一律當不可信：數字夾範圍、名字截短。
export const SAYS = ['嗨', '跟我來', '等我一下', '再來一場', '厲害', '我先走了'];
export const MAX = 4;
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const LOST = 20000, GAP = [7, 33, 66] /* 三種傳送間隔（毫秒）：每幀、每秒 30 次、每秒 15 次 */, TAU = [0.03, 0.15] /* 位置推錯時花多久修正回來（秒）：一般網路的上下限 */, LAN = 0.005 /* 區域網路 */;
const num = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0);
export const cleanName = (v) => String(v ?? '').replace(/[\u0000-\u001f<>&"'`]/g, '').trim().slice(0, 12) || '玩家';
/** 位置：[x, y, z, 車頭方向, 車款, 旗標（1 步行、2 現在不能撞）, r, g, b, vx, vz, 到房主的延遲毫秒] */
export const unpack = (s) => (Array.isArray(s) && s.length === 12 && s.every(Number.isFinite) ? { x: num(s[0], -5000, 5000), y: num(s[1], -100, 1000), z: num(s[2], -5000, 5000), yaw: num(s[3], -7, 7), kind: Number.isInteger(s[4]) && s[4] >= 0 && (s[4] <= 20 || s[4] >= 23 && s[4] <= 29) ? s[4] : 0, foot: !!(s[5] & 1), solid: !(s[5] & 3), col: [num(s[6], 0, 2), num(s[7], 0, 2), num(s[8], 0, 2)], vx: num(s[9], -120, 120), vz: num(s[10], -120, 120), rtt: num(s[11], 0, 2000) } : null);
/** 連線品質 0 好、1 普通、2 差 */
export const level = (rtt, jit) => (rtt < 80 && jit < 20 ? 0 : rtt < 200 && jit < 45 ? 1 : 2);
/** 收到一筆位置：量抖動、算轉向速度 */
export function take(p, s, ts, at, rtt = 999) {
  const transit = at - ts; (p.tr ||= []).push(transit); if (p.tr.length > 40) p.tr.shift(); const sorted = [...p.tr].sort((a, b) => a - b), jit = sorted[Math.floor((sorted.length - 1) * 0.9)] - sorted[0];
  p.jit = jit; const want = rtt < 35 && jit < 22 /* 延遲很低又穩（同一個區域網路；量到的數字含一個畫面的誤差） */ ? LAN : Math.min(TAU[1], Math.max(TAU[0], TAU[0] + (jit - 10) * 0.0025)); p.tau = p.tau == null || want > p.tau ? want : p.tau + (want - p.tau) * 0.02; /* 變差馬上加大，變好慢慢縮 */
  const dt = p.last ? (ts - p.last.ts) / 1000 : 0; s.w = dt > 0.004 && dt < 0.5 ? Math.max(-4, Math.min(4, Math.atan2(Math.sin(s.yaw - p.last.yaw), Math.cos(s.yaw - p.last.yaw)) / dt)) : p.last?.w || 0; s.ts = ts; s.at = at; p.last = s;
}
/** 往前推算對方「現在」在哪，再平順地追過去。rtt：我到房主的延遲（毫秒） */
export function advance(p, now, rtt) {
  const q = p.last; if (!q) return; const lead = Math.min(0.25, (now - q.at) / 1000 + (rtt + q.rtt) / 2000), x = q.x + q.vx * lead, z = q.z + q.vz * lead, yaw = q.yaw + q.w * Math.min(lead, 0.12), o = p.shown, dt = o ? Math.min(0.1, (now - o.now) / 1000) : 0;
  if (!o || Math.hypot(x - o.x, z - o.z) > 15) { p.shown = { ...q, x, z, yaw, now }; return; } /* 剛進來或傳送：直接放過去 */
  const k = 1 - Math.exp(-dt / p.tau), ox = o.x + q.vx * dt, oz = o.z + q.vz * dt, turn = Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw));
  p.shown = { ...q, x: ox + (x - ox) * k, y: o.y + (q.y - o.y) * k, z: oz + (z - oz) * k, yaw: o.yaw + turn * k, now };
}

export class Net {
  /** o：{ cloud() 雲端物件, state() 我的位置陣列, event(類型, 資料), RTC } */
  constructor(o) { Object.assign(this, o); this.RTC ||= globalThis.RTCPeerConnection; this.reset(); }
  reset() { this.room = null; this.links = new Map(); this.players = new Map(); this.lobby = null; this.board = null; this.busy = false; this.err = ''; this.hit = true; this.rtt = 0; this.lv = 0; this.sentAt = 0; this.better = 0; this.pingAt = 0; clearInterval(this.sendT); clearTimeout(this.pollT); }
  get on() { return !!this.room; }
  get ready() { return !!(this.cloud()?.on && this.RTC); }
  get me() { return this.room?.id; }
  nameOf(id) { return id === this.me ? this.room.name : this.players.get(id)?.name || '玩家'; }
  call(path, body) { return this.cloud().call(path, body); }
  start(room) { this.room = room; this.beat(); this.event('change'); }
  /** 畫面停住（切到別的 App）時還是要偶爾送一下，才不會被當成斷線 */
  beat() { clearInterval(this.sendT); this.sendT = setInterval(() => { if (Date.now() - this.sentAt > 400) this.tick(); }, 500); }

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
    L.safe.onopen = () => { L.open = true; L.heard = Date.now(); if (!this.room) return; if (!this.room.host) { this.busy = false; this.beat(); } this.send({ t: 'hi', name: this.room.name }, L); this.event('change'); };
    L.safe.onmessage = L.fast.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof e.data === 'string' && e.data.length < 2000) this.got(L, m); };
    L.safe.onclose = () => this.drop(id); pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') this.drop(id); });
    this.links.set(id, L); return L;
  }
  drop(id) {
    const L = this.links.get(id); if (!L) return; this.links.delete(id); L.safe.onclose = null; L.pc.close();
    if (!this.room?.host) { if (id !== 'h') return; const was = L.open; this.leave(); if (was) this.event('toast', '房主離開了，連線結束'); else this.fail('path'); return; } this.gone(id); this.relay({ t: 'bye', f: id });
  }
  gone(id) { const p = this.players.get(id); if (!p) return; const r = this.board?.rows.get(id); if (r && r.sec == null) r.left = true; this.players.delete(id); this.lobby?.in.delete(id); if (this.lobby?.by === id) this.lobby = null; this.event('toast', `${p.name} 離開了`); this.event('change'); }
  leave() { for (const L of this.links.values()) { L.safe.onclose = null; L.pc.close(); } this.reset(); this.event('change'); }

  raw(L, m, fast) { const c = fast ? L.fast : L.safe; if (c.readyState === 'open' && !(fast && c.bufferedAmount > 8000)) c.send(JSON.stringify(m)); }
  send(m, L, fast) { const msg = { ...m, f: this.me }; if (L) return this.raw(L, msg, fast); for (const l of this.links.values()) this.raw(l, msg, fast); }
  /** 房主把一個人的訊息轉給其他人 */
  relay(m, from, fast) { for (const l of this.links.values()) if (l !== from && l.id !== m.f) this.raw(l, m, fast); }
  got(L, m) {
    L.heard = Date.now(); if (this.room?.host) m.f = L.id; const id = String(m.f ?? 'h'); if (id === this.me) return;
    if (m.t === 'ping') { this.raw(L, { t: 'pong', a: m.a, f: this.me }, true); return; }
    if (m.t === 'pong') { const d = num(Date.now() - m.a, 0, 5000); L.rtt = L.rtt == null ? d : L.rtt * 0.7 + d * 0.3; if (!this.room.host) this.rtt = L.rtt; return; }
    if (m.t === 'opt') { if (id === 'h' && !this.room.host) { this.hit = !!m.hit; this.event('change'); } return; }
    if (m.t === 'bye') { if (!this.room?.host) this.gone(id); return; }
    let p = this.players.get(id); const fresh = !p; if (fresh) { if (this.players.size >= MAX - 1) return; p = { id, name: '玩家' }; this.players.set(id, p); }
    if (this.room?.host) this.relay(m, L, m.t === 's');
    if (m.t === 's') { const s = unpack(m.s); if (!s || !Number.isFinite(m.ts)) return; take(p, s, m.ts, Date.now(), this.rtt + s.rtt); if (fresh) this.event('change'); }
    else if (m.t === 'hi') { const was = p.hello; p.hello = true; p.name = cleanName(m.name); if (!was) { this.event('toast', `${p.name} 進來了`); if (this.room?.host) for (const q of this.players.values()) if (q !== p && q.hello) this.raw(L, { t: 'hi', name: q.name, f: q.id }); if (this.lobby?.by === this.me) this.send({ t: 'race', id: this.lobby.race }, L); if (this.room?.host) this.send({ t: 'opt', hit: this.hit }, L); } this.event('change'); }
    else if (m.t === 'say' && SAYS[m.i]) { p.say = SAYS[m.i]; p.sayAt = Date.now(); this.event('toast', `${p.name}：${p.say}`); }
    else if (m.t === 'race' && /^[a-z]\d{1,2}$/.test(m.id)) { if (this.lobby && this.lobby.by !== id) return; this.lobby = { race: m.id, by: id, in: new Set([id]) }; this.event('invite', { name: p.name, race: m.id }); this.event('change'); }
    else if (m.t === 'in' && this.lobby?.race === m.id) { this.lobby.in.add(id); this.event('change'); }
    else if (m.t === 'off' && this.lobby?.by === id) { this.lobby = null; this.event('change'); }
    else if (m.t === 'go' && this.lobby?.by === id && Array.isArray(m.in)) { const list = m.in.slice(0, MAX).map(String), race = this.lobby.race; this.lobby = null; if (list.includes(this.me)) { this.field(race, list); this.event('go', { race, i: list.indexOf(this.me), n: list.length }); } this.event('change'); }
    else if (m.t === 'done') { const t = num(m.sec, 0, 3600), r = this.board?.rows.get(id); if (r && r.sec == null) { r.sec = t > 0 ? t : 0; this.event('change'); } this.event('toast', t > 0 ? `${p.name} 完成比賽　${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : `${p.name} 沒有跑完`); }
  }
  say(i) { if (!SAYS[i]) return; this.send({ t: 'say', i }); this.event('toast', `你：${SAYS[i]}`); }
  /** 開一場：先讓大家按加入，再由開的人按開始 */
  offer(race) { if (!this.on || (this.lobby && this.lobby.by !== this.me)) return; this.lobby = { race, by: this.me, in: new Set([this.me]) }; this.send({ t: 'race', id: race }); this.event('change'); }
  enter() { const b = this.lobby; if (!b || b.in.has(this.me)) return; b.in.add(this.me); this.send({ t: 'in', id: b.race }); this.event('change'); }
  cancel() { if (this.lobby?.by !== this.me) return; this.lobby = null; this.send({ t: 'off' }); this.event('change'); }
  go() { const b = this.lobby; if (b?.by !== this.me) return; const list = [...b.in]; this.lobby = null; this.send({ t: 'go', in: list }); this.field(b.race, list); this.event('go', { race: b.race, i: list.indexOf(this.me), n: list.length }); this.event('change'); }
  /** 這一場有誰：名次表用 */
  field(race, list) { this.board = { race, rows: new Map(list.map((id) => [id, { name: this.nameOf(id), sec: null }])) }; }
  /** 我跑完（秒數）或沒跑完（0）。同一場只算第一次 */
  done(sec) { if (!this.on) return; const r = this.board?.rows.get(this.me); if (r && r.sec != null) return; this.send({ t: 'done', sec }); if (r) { r.sec = sec > 0 ? sec : 0; this.event('change'); } }
  /** 每幀：正在做的任務不是這場了（放棄、沒趕上、失敗）就算沒跑完 */
  watch(doing) { const r = this.board?.rows.get(this.me); if (r && r.sec == null && doing !== this.board.race) this.done(0); }
  setHit(v) { if (!this.room?.host) return; this.hit = !!v; this.send({ t: 'opt', hit: this.hit }); this.event('change'); }
  /** 送出我的位置（照連線品質決定多久一次）、量延遲、踢掉沒消息的人 */
  tick() {
    const now = Date.now(); if (now - this.ticked > 3000) for (const L of this.links.values()) L.heard = now; /* 自己剛剛卡住或切到別的 App：重新計時，不要把人踢掉 */ this.ticked = now;
    let want = 0; for (const p of this.players.values()) if (p.last) want = Math.max(want, level(this.rtt + p.last.rtt, p.jit || 0));
    if (want >= this.lv) { this.lv = want; this.better = now; } else if (now - this.better > 3000) { this.lv--; this.better = now; } /* 變差馬上降，穩 3 秒才升回一級 */
    if (now - this.sentAt >= GAP[this.lv]) { const s = this.state(); if (s) { this.sentAt = now; this.send({ t: 's', ts: now, s: [...s, Math.round(this.rtt)] }, null, true); } }
    if (now - this.pingAt > 1000) { this.pingAt = now; this.send({ t: 'ping', a: now }, null, true); this.event('stats'); }
    for (const L of [...this.links.values()]) if (L.open && now - L.heard > LOST) this.drop(L.id);
  }
  /** 每個畫面呼叫一次 */
  frame() { if (!this.on) return; this.tick(); const now = Date.now(); for (const p of this.players.values()) advance(p, now, this.rtt); }
  /** 房主看的是最慢的那位，其他人看自己到房主 */
  ping() { if (!this.room?.host) return Math.round(this.rtt); return Math.round(Math.max(0, ...[...this.links.values()].map((l) => l.rtt || 0))); }
  /** 目前修正時間（毫秒），取最慢的那位 */
  tau() { return Math.round(1000 * Math.max(LAN, ...[...this.players.values()].map((p) => p.tau || 0))); }
  /** 這個畫面要拿來碰撞的朋友車 */
  solids() { return this.hit ? [...this.players.values()].map((p) => p.shown).filter((q) => q && q.solid && q.kind !== 16 /* 直升機不算 */) : []; }
  /** 地圖用：所有人的位置，不管多遠 */
  where() { return [...this.players.values()].filter((p) => p.shown).map((p) => ({ name: p.name, x: p.shown.x, z: p.shown.z, yaw: p.shown.yaw, foot: !!p.shown.foot })); }
  /** 要畫的車與名牌 */
  view(cx, cz) {
    const items = [], tags = [], now = Date.now();
    for (const p of this.players.values()) {
      const q = p.shown; if (!q) continue; const d = Math.hypot(q.x - cx, q.z - cz); if (d > 300) continue;
      if (!q.foot) items.push({ k: 'net' + p.id, t: q.kind, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: 0, roll: 0, col: q.col, brake: 0, d });
      const said = p.say && now - p.sayAt < 5000; tags.push({ who: 'n' + p.id, x: q.x, y: q.y + (q.foot ? 2.3 : 2.1), z: q.z, d, text: p.name + (q.foot ? '（步行）' : '') + (said ? `：${p.say}` : ''), css: '#5dff9a' });
    }
    return { items, tags };
  }
}
