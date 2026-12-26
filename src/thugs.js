// 據點裡的人：巡邏、起疑、呼叫同伴、找掩體、探頭開槍、從側面包抄；沒發現你的可以從背後放倒。
// 每個人同時是 gigs.foes 裡的一筆（血量、鎖定、傷害沿用無人機那一套）和 people.js 裡的一個路人（外觀與動作）。
import { heading } from './fall.js';
import { RIG, PIECE, only } from './rig.js';
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[Math.floor(Math.random() * l.length)];
const CELL = 1.3, SEE = 15, HALF = 0.95, GUN = only(PIECE.RIFLE);
const SAY = { spot: ['有人上來了！', '那是誰？開槍！', '你走錯樓了！', '他在那裡！'], down: ['有人倒了！', '他們幾個人啊？', '回話啊！'], lost: ['人呢？', '他跑哪去了？', '找，一層一層找。'], huh: ['……誰？', '你有聽到嗎？', '不要鬧喔。'] };

export class Thugs {
  constructor(g) { this.g = g; /* Gigs */ this.sayT = 0; }
  get people() { return this.g.g.chat?.people; }
  /** 找得到人演就回傳一筆敵人；路人沒開或還沒載入就回傳 null，改用無人機 */
  spawn(d, at, heavy) {
    const P = this.people, p = P?.enlist?.(at[0], at[1], d.y); if (!p) return null; const f = this.g.spawn([{ x: at[0], z: at[1], y: d.y, on: null, face: Math.random() * 6 }], { den: d, roof: true, man: p, piece: 'RIFLE', alt: 0, armor: heavy ? 1.05 : 1.9, heavy, act: 'wait', t: rnd(1, 4), way: null, shots: 0, gun: rnd(0.6, 1.6), aim: 0 });
    f.y = d.y; f.eye = 0; p.foe = f; p.gear = heavy ? 1 & p.rig.gear || p.gear : p.gear; p.size = heavy ? 1.07 : 1; return f; }
  free(f) { if (f.man) { f.man.foe = null; f.man.on = false; f.man.fallT = undefined; f.man.aimK = 0; f.man.size = 1; f.man.wild = false; f.man = null; } }
  say(k, f) { const n = this.g.time; if (n < this.sayT) return; this.sayT = n + 3.2; this.g.g.inside?.tell(f.den.gang[0], pick(SAY[k])); }
  // ---------- 平台格子 ----------
  key(d, x, z) { return `${Math.round((x - d.l.x) / CELL)},${Math.round((z - d.l.z) / CELL)}`; }
  /** 平台上的最短路徑（格子），回傳途經點 */
  path(d, ax, az, bx, bz) {
    const l = d.l, C = (x, z) => [Math.round((x - l.x) / CELL), Math.round((z - l.z) / CELL)], near = (c) => { if (d.set.has(c.join())) return c; for (let r = 1; r < 4; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (d.set.has(`${c[0] + i},${c[1] + j}`)) return [c[0] + i, c[1] + j]; return null; }, s = near(C(ax, az)), e = near(C(bx, bz)); if (!s || !e) return []; const E = e.join(), from = new Map([[s.join(), null]]), q = [s]; for (let h = 0; h < q.length; h++) { const c = q[h]; if (c.join() === E) break; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = [c[0] + i, c[1] + j], k = n.join(); if (from.has(k) || !d.set.has(k) || (i && j && !(d.set.has(`${c[0] + i},${c[1]}`) && d.set.has(`${c[0]},${c[1] + j}`)))) continue; from.set(k, c); q.push(n); } }
    if (!from.has(E)) return []; const out = []; for (let c = e; c; c = from.get(c.join())) out.push([l.x + c[0] * CELL, l.z + c[1] * CELL]); return out.reverse().slice(1); }
  /** 從 (x, z) 高度 h 到玩家身上有沒有東西擋 */
  open(d, x, z, h, p = this.g.g.pl) { const S = this.g.g.sky, y0 = d.y + h, y1 = this.g.feet() + 1.2 * (this.g.foot?.tall ?? 1), l = hyp(p.x - x, p.z - z), n = Math.ceil(l / 0.45); for (let i = 1; i < n; i++) { const t = i / n, y = y0 + (y1 - y0) * t; if (S.hit(x + (p.x - x) * t, z + (p.z - z) * t, 0.05, y - 0.04, y + 0.04)) return false; } return true; }
  /** 挑掩體：蹲下打不到、站起來打得到，離玩家不遠不近，跟同伴錯開方向（包抄） */
  cover(f) {
    const d = f.den, p = d.known || this.g.g.pl, mates = this.g.foes.filter((o) => o !== f && o.den === d && o.man && !o.wreck); let best = null, bs = -1e9; for (let i = 0; i < 26; i++) { const s = pick(d.spots), r = hyp(s[0] - p.x, s[1] - p.z), run = hyp(s[0] - f.x, s[1] - f.z); if (r < 4.5 || r > 26 || run > 22 || mates.some((o) => hyp((o.to || o.route[0]).x - s[0], (o.to || o.route[0]).z - s[1]) < 2.2)) continue; const high = this.open(d, s[0], s[1], 1.5, p); if (!high) continue; const low = !this.open(d, s[0], s[1], 0.55, p), a = Math.atan2(s[0] - p.x, s[1] - p.z); let side = 3; for (const o of mates) side = Math.min(side, Math.abs(wrap(Math.atan2(o.x - p.x, o.z - p.z) - a))); const q = (low ? 9 : 0) - Math.abs(r - 11) * 0.45 - run * 0.28 + Math.min(side, 1.6) * 2.4 + Math.random(); if (q > bs) { bs = q; best = { x: s[0], z: s[1], low }; } } return best; }
  sees(f) { const p = this.g.g.pl, low = this.g.foot?.low; if (!p.foot || this.g.time < this.g.calm) return false; const dx = p.x - f.x, dz = p.z - f.z, l = hyp(dx, dz), y = this.g.feet() - f.den.y; if (l > SEE * (low ? 0.6 : 1) || y > 5 || y < -2 || this.g.foot?.wing) return false; if (l > (low ? 0.6 : 1.1) && Math.abs(wrap(Math.atan2(dx, dz) - f.yaw)) > HALF) return false; return this.open(f.den, f.x, f.z, 1.6); }
  /** 潛行狀態（給畫面下方的提示）：[樣式, 文字, 進度 0..1]；附近沒有敵人就回傳 null */
  status() { const p = this.g.g.pl, L = this.g.foes.filter((f) => !f.wreck && f.mode !== 'gone' && hyp(f.x - p.x, f.z - p.z) < 60); if (!L.length) return null; const H = L.filter((f) => f.mode === 'hunt'); if (H.some((f) => f.lost < 1.2)) return ['hot', '被發現了', 1]; if (H.length) return ['seek', '他們在找你', clamp(1 - Math.min(...H.map((f) => f.lost)) / (H.some((f) => f.man) ? 11 : 5.5), 0, 1)]; const e = Math.max(...L.map((f) => f.eye || 0)); return e > 0.04 ? ['warn', '有人起疑', e] : ['hid', '沒人發現你', 0]; }
  /** 放倒：沒發現你、在你面前、你在他背後 */
  get prey() { const p = this.g.g.pl, w = this.g.g.ware, any = w?.has('arm'); if (!p.foot || p.foot.film || p.foot.air) return null; for (const f of this.g.foes) { if (!f.man || f.wreck || Math.abs(this.g.feet() - f.den.y) > 1) continue; const dx = f.x - p.x, dz = f.z - p.z, l = hyp(dx, dz); if (l > 1.75 || l > 0.2 && (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / l < 0.5) continue; const back = Math.cos(f.yaw - Math.atan2(dx, dz)) > 0.25; if (any || (back && (f.mode === 'patrol' || f.plan === 'search'))) return f; } return null; }
  take(f) { const loud = f.mode === 'hunt' && f.plan !== 'search'; f.quiet = !loud; f.hp = 0; this.g.audio?.sfx('grab'); this.g.kill(f); this.g.g.pl.foot.bob = 1; return true; }
  down(f) { const p = this.g.g.pl; f.wreck = this.g.time || 1e-3; { const S = this.g.g.sky, m = f.man, d = f.den, a = heading(f.x, f.z, Math.atan2(f.x - p.x, f.z - p.z), (x, z) => d.inside(x, z) && !S.hit(x, z, 0.22, d.y + 0.08, d.y + 0.6)); m.fallT = 0; m.fallA = wrap(a - m.yaw); m.fallB = Math.cos(m.fallA) < 0; m.fallM = Math.random() < 0.5; } f.man.arm = ''; this.g.audio?.sfx('hurt'); if (!f.quiet) { const L = this.g.foes.filter((o) => o.den === f.den && o.man && !o.wreck); if (L.length) this.say('down', L[0]); } }
  // ---------- 每幀 ----------
  step(f, dt) {
    const G = this.g, pl = G.g.pl, p = f.man, d = f.den, T = G.time, dist = hyp(pl.x - f.x, pl.z - f.z); f.flash = Math.max(0, f.flash - dt); f.t -= dt; let v = 0, face = f.yaw; f.vx = f.vz = 0;
    if (f.mode === 'gone') { G.g.chat && this.free(f); f.dead = true; return; }
    const go = (sp) => { const w = f.way?.[0]; if (!w) return false; const dx = w[0] - f.x, dz = w[1] - f.z, l = hyp(dx, dz); if (l < 0.18) { f.way.shift(); return !!f.way.length; } v = Math.min(sp, l / dt); f.x += dx / l * v * dt; f.z += dz / l * v * dt; face = Math.atan2(dx, dz); return true; }, toYou = Math.atan2(pl.x - f.x, pl.z - f.z);
    if (f.mode === 'patrol') {
      const see = this.sees(f); f.eye = clamp(f.eye + (see ? dt / (0.8 + 1.7 * dist / SEE) * (pl.speed > 4.5 ? 1.5 : G.foot?.low ? 0.5 : 1) : -dt * 0.35), 0, 1); if (!see && pl.foot && pl.speed > 4.5 && dist < 6 && Math.abs(G.feet() - d.y) < 1) f.eye = Math.min(0.55, f.eye + dt * 0.7); // 在旁邊跑步會被聽到
      if (f.eye >= 1) { this.say('spot', f); G.alarm(f); } else if (f.eye > 0.3) { face = toYou; f.act = 'look'; if (!f.huh) { f.huh = true; this.say('huh', f); } } else { if (f.eye < 0.05) f.huh = false; if (f.way?.length) go(1.35); else if (f.t < 0) { if (f.idle) { f.idle = false; const s = pick(d.spots); f.way = this.path(d, f.x, f.z, s[0], s[1]).slice(0, 14); f.t = 1; } else { f.idle = true; f.act = pick(['wait', 'listen', 'look', 'text', 'talk']); f.t = rnd(3, 9); } } }
      f.lost = 0;
    } else {
      // 看得到才知道你在哪；看不到就只記得最後的位置（同伴之間會互相通報）。跟丟之後要重新看清楚才會再開槍
      let see = pl.foot && this.open(d, f.x, f.z, 1.5) && Math.abs(G.feet() - d.y) < 9 && dist < (G.foot?.low ? (f.plan === 'hide' ? 2 : f.plan === 'move' ? 5 : 9.5) : 40) && (dist < 2.5 || Math.abs(wrap(toYou - f.yaw)) < 1.15); /* 追擊時也只看得到面向的方向 */ if (f.lost > (G.foot?.low ? 0.45 : 1.2)) { see = this.sees(f); f.find = see ? (f.find || 0) + dt : 0; if (f.find < (0.4 + dist * 0.06) * (G.foot?.low ? 2.2 : 1)) see = false; } if (see) { d.known = { x: pl.x, z: pl.z }; d.seenT = T; } f.lost = see ? 0 : T - (d.seenT ?? T); const K = d.known || pl, last = Math.atan2(K.x - f.x, K.z - f.z);
      if (f.lost > 11) { f.mode = 'patrol'; f.eye = 0; f.way = null; f.plan = null; f.t = 1; if (T > (d.calmT || 0)) { d.calmT = T + 8; G.toast('他們找不到你，回去巡邏了', 2600); } return; }
      if (f.lost > 2.5) { // 搜索：先去最後看到你的地方，再往四周找
        if (f.plan !== 'search') { f.plan = 'search'; f.t = 0; f.first = G.foes.filter((o) => o !== f && o.den === d && !o.wreck && o.plan === 'search' && o.first).length < 2; f.post = [f.x, f.z]; f.way = null; f.spin = 0; this.say('lost', f); f.next = f.first ? [K.x, K.z] : null; }
        if (!f.way?.length && f.t < 0) { /* 兩個人在最後看到你的附近找，其他人守在原地四處張望 */ const [cx, cz, R] = f.first ? [K.x, K.z, 4 + f.lost * 0.35] : [f.post[0], f.post[1], 3], L = d.spots.filter((s) => hyp(s[0] - cx, s[1] - cz) < R), s = f.next || (L.length ? pick(L) : [f.x, f.z]); f.next = null; f.way = this.path(d, f.x, f.z, s[0], s[1]).slice(0, 16); f.t = 0.5; f.spin = 0; } if (go(2.1)) f.t = rnd(1.2, 2.4); else { f.spin += dt; face = f.yaw + Math.sin(f.spin * 1.7 + f.ph) * 0.9; }
      } else {
        if (f.plan === 'search') { f.plan = 'peek'; f.t = 3; f.gun = 0.6; f.shots = 0; f.to = null; f.way = null; } const toYou = last; // 以下的「面向你」都是面向最後看到的位置
      if (!f.plan || f.t < 0 && f.plan === 'move' || false) { const c = this.cover(f) || { x: pick(d.spots)[0], z: pick(d.spots)[1], low: false }; f.to = c; f.way = this.path(d, f.x, f.z, c.x, c.z); f.plan = 'move'; f.t = 7; f.shots = 0; }
      if (f.plan === 'move') { if (!go(f.heavy ? 2.9 : 4.3)) { f.plan = f.to?.low ? 'hide' : 'peek'; f.t = rnd(0.5, 1.2); f.gun = 0.45; } else if (see && dist < 9) { f.gun -= dt; } }
      else if (f.plan === 'hide') { face = toYou; if (f.t < 0) { f.plan = 'peek'; f.t = 3; f.gun = rnd(0.4, 0.8); } }
      else { face = toYou; if (!f.to?.low && Math.sin(T * 0.8 + f.ph) > 0.35) { const s = Math.sin(T * 0.4 + f.ph) > 0 ? 1 : -1, x = f.x + Math.cos(toYou) * s * dt * 1.2, z = f.z - Math.sin(toYou) * s * dt * 1.2; if (d.inside(x, z)) { f.x = x; f.z = z; v = 1.2; } } this.shoot(f, dt, dist, see); if (f.shots >= 3 || f.t < -1) { f.shots = 0; if (Math.random() < 0.45 || !f.to?.low) { f.plan = 'move'; f.t = -1; } else { f.plan = 'hide'; f.t = rnd(0.9, 2); } } }
      }
    }
    for (const o of G.foes) if (o !== f && o.man && !o.wreck) { const x = f.x - o.x, z = f.z - o.z, m = hyp(x, z); if (m < 0.8 && m > 1e-3) { const X = f.x + x / m * dt, Z = f.z + z / m * dt; if (d.inside(X, Z)) { f.x = X; f.z = Z; } } } if (dist < 0.62 && dist > 0.01 && Math.abs(G.feet() - d.y) < 1.6) { pl.x = f.x + (pl.x - f.x) / dist * 0.62; pl.z = f.z + (pl.z - f.z) / dist * 0.62; }
    f.yaw = wrap(f.yaw + clamp(wrap(face - f.yaw), -dt * 7, dt * 7)); f.gy = f.y = d.y; const ox = p.x, oz = p.z; p.x = f.x; p.z = f.z; p.y = d.y; p.yaw = f.yaw; p.d = hyp(p.x - ox, p.z - oz); if (p.d > 1.5) p.fresh = true; p.v += (v - p.v) * Math.min(1, dt * 12); p.mode = p.v > 0.3 ? 'walk' : 'stand'; const hunt = f.mode === 'hunt'; p.act = hunt ? (f.plan === 'hide' ? 'crouch' : 'wait') : f.act; const aim = hunt && f.plan !== 'hide' && f.plan !== 'search' && !(f.plan === 'move' && v > 3.5); f.aim += ((aim ? 1 : 0) - f.aim) * Math.min(1, dt * 7); p.aimK = f.aim; p.pitch = Math.atan2(G.feet() + 1.25 * (G.foot?.tall ?? 1) - (d.y + 1.42), Math.max(dist, 1)); }
  shoot(f, dt, l, see) {
    const G = this.g, g = G.g, p = g.pl; if (!see || l > 34 || g.dead > 0) { f.gun = Math.max(f.gun, 0.35); return; } if ((f.gun -= dt) > 0) return; if (!f.burst) { if (G.foes.filter((o) => o.burst && !o.wreck).length >= 2) { f.gun = 0.35; return; } f.burst = f.heavy ? 5 : 3; } if ((f.sh = (f.sh || 0) - dt) > 0) return; f.sh = f.heavy ? 0.13 : 0.15; if (--f.burst <= 0) { f.burst = 0; f.gun = rnd(0.8, 1.5); f.shots++; }
    const a = this.muzzle(f), hit = Math.random() < (0.5 - l * 0.011) * (1 - Math.min(p.speed / 11, 0.6)) * (G.foot?.low ? 0.7 : 1), m = hit ? 0.18 : 0.9, e = [p.x + rnd(-m, m), G.feet() + rnd(0.8, 1.5) * (G.foot?.tall ?? 1), p.z + rnd(-m, m)], A = G.arms; if (!A) return; A.tracer(7, a, e); G.E.fx.flash(...a, G.time, 0.2, 0.4, [1, 0.6, 0.25]); G.audio?.gun('smg', A.side(f, { far: clamp(l / 45, 0.1, 1), g: 0.55 })); if (!hit) { if (Math.random() < 0.4) G.audio?.sfx('whiz'); return; } A.struck(f); if (p.foot) { G.foot.safe = 0; G.foot.shot(f.heavy ? 0.05 : 0.055); } }
  muzzle(f) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); return [f.x + s * 0.85 - c * 0.12, f.den.y + 1.42, f.z + c * 0.85 + s * 0.12]; }
  /** 手上的槍（給實例表） */
  item(f, cx, cz) { const p = f.man; if (!p || !p.on || f.wreck) return null; const d = hyp(f.x - cx, f.z - cz); if (d > 90) return null; const h = this.people.hand(p); if (!h) return null; const k = f.aim, s = Math.sin(f.yaw), c = Math.cos(f.yaw), pt = k > 0.5 ? -(p.pitch || 0) : 0.95; return { k: f.id, t: RIG, x: h[0] + s * 0.06, y: h[1] - (k > 0.5 ? 0.045 : 0), z: h[2] + c * 0.06, yaw: f.yaw, pitch: pt, roll: 0, col: [0.4, 0.05, 0.05], brake: 0, d: d + 40, dmg: GUN, fresh: false }; }
}
