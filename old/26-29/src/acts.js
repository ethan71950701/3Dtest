// 街上的活動：從城市的圖元找出能坐的椅凳、攤位後面、櫥窗、販賣機、配電箱與站牌，給 people.js 分派；也決定一群人怎麼站、輪到誰做什麼
import { P, N, halfW, HALF, MAT, WATER_Z } from './city.js';
import { Solids } from './vehicles.js';
import { around } from './ways.js';
export const CELL = 60, cellOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
const { sin, cos, abs, atan2, floor, max, min, PI } = Math, fr = (v) => v - floor(v), h11 = (p) => { p = fr(p * 0.1031); p *= p + 33.33; p *= p + p; return fr(p); }, near = (a, b, e = 0.012) => abs(a - b) < e;
const pick = (a) => a[floor(Math.random() * a.length)], rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

/** 各區想看到的比例：座位、站牌、櫥窗、門口保全、販賣機、修配電箱、修車、聊天、吵架、拍照、跳舞、靠牆、顧攤 */
export const MIX = {
  corp: { seat: 3, bus: 2, shop: 3, guard: 2, mach: 1, box: 0.8, car: 0.4, talk: 4, argue: 0.3, photo: 1.2, dance: 0, wall: 3, vend: 3 },
  neontown: { seat: 3, bus: 1.5, shop: 3, guard: 0.8, mach: 1.4, box: 0.7, car: 0.7, talk: 4, argue: 0.7, photo: 1.2, dance: 1.7, wall: 3, vend: 4 },
  lotus: { seat: 4, bus: 1.5, shop: 2, guard: 0.6, mach: 1.2, box: 0.7, car: 0.8, talk: 4, argue: 1, photo: 0.8, dance: 0.9, wall: 4, vend: 4 },
  harbor: { seat: 3, bus: 1, shop: 1, guard: 0.6, mach: 1, box: 2.5, car: 2.2, talk: 3, argue: 0.8, photo: 0.2, dance: 0.3, wall: 4, vend: 3 },
  coast: { seat: 4, bus: 1.5, shop: 1.5, guard: 0.3, mach: 1, box: 0.4, car: 0.5, talk: 4, argue: 0.3, photo: 2, dance: 1.3, wall: 2, vend: 3 },
};
/** 一個人待著時輪流做的事 */
export const MENU = {
  shop: ['look', 'listen', 'look', 'wait', 'text', 'photo'], guard: ['wait', 'listen', 'look'], bus: ['wait', 'text', 'look', 'listen', 'wave'], wall: ['wait', 'text', 'drink', 'look', 'listen', 'drink'], squat: ['crouch'], drunk: ['drunk'], mach: ['fix', 'drink', 'look', 'drink'], box: ['fix', 'crouch', 'fix', 'look'], car: ['crouch'], hood: ['cook', 'cook', 'look'], works: ['fix', 'talk', 'look', 'listen'],
  cook: ['cook', 'cook', 'talk', 'wave', 'cook', 'excite'], sell: ['excite', 'listen', 'wave', 'talk', 'look', 'clap'], eat: ['wait', 'listen', 'talk2', 'text', 'drink', 'look', 'laugh', 'drink'], queue: ['wait', 'text', 'look', 'listen'],
};
/** 兩手都要用、不能撐傘的動作 */
export const BUSY = new Set(['sit', 'sit2', 'dance', 'dance2', 'photo', 'clap', 'cheer', 'fix', 'cook', 'crouch', 'drunk', 'excite', 'angry', 'wave']);

/** 找出整座城市的固定位置：Map「格子 → { 種類: [位置] }」；位置有 x、z、yaw，座位另有起身後站的 fx、fz 與看的方向 gaze */
export function places(city) { const m = new Map(), it = survey(city, m); while (!it.next().done); return m; }
/** 同上，但每看一萬個圖元就停一下，讓呼叫的人分好幾格畫面做完 */
export function* survey(city, map) {
  let seen = 0; const S = new Solids(city.solids.filter((s) => !s.up)), way = (x, z) => around(x, z).some((q) => !q.end && abs(q.lat) < q.hw + 0.7 && q.h < 2.4 && q.h > -9);
  const put = (kind, o) => { if (abs(o.x) > HALF || abs(o.z) > HALF || way(o.x, o.z)) return; const k = cellOf(o.x, o.z); let c = map.get(k); if (!c) map.set(k, c = {}); (c[kind] ||= []).push({ kind, who: null, ...o }); };
  const open = (x, z, dx, dz, r) => !S.inside(x + dx * r, z + dz * r, 0.02), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /** 從 (x, z) 往外走得出去，不是卡在兩個攤位中間 */
  const exit = (x, z, dx, dz) => { for (const r of [0.4, 0.9, 1.5]) if (S.inside(x + dx * r, z + dz * r, 0.3)) return false; return true; };
  yield;
  /** 離路緣多遠（人行道 0～4.2）；在街廓裡面會更大 */
  const kerb = (x, z) => { const f = (v) => { const k = Math.round(v / P); return abs(v - k * P) - halfW(max(-N, min(N, k))); }; return min(f(x), f(z)); };
  for (const p of city.prims) {
    if (++seen % 5000 === 0) yield; if (p.y > 9 || p.slope) continue; const m = p.mat, top = p.y + p.hy - 0.15, bot = p.y - p.hy - 0.15, yw = p.yaw || 0, thin = p.hx < p.hz, a = min(p.hx, p.hz), b = max(p.hx, p.hz);
    if (p.type === 1) { // 圓凳：膝蓋前面是攤位的檯面，所以側著坐、頭轉向檯面
      if (m !== MAT.CLOTH || !near(p.hx, 0.17) || top < 0.45 || top > 0.56) continue; let g = 1e9, d = null; for (const q of dirs) for (let r = 0.2; r < 0.95; r += 0.05) if (S.inside(p.x + q[0] * r, p.z + q[1] * r, 0)) { if (r < g) { g = r; d = q; } break; } if (!d) continue;
      const w = floor((p.x + p.z) / 6) & 1 ? 1 : -1, th = Math.acos(max(0, min(1, (g - 0.02) / 0.66))), a0 = atan2(d[0], d[1]), t = [d[1] * w, -d[0] * w]; put('seat', { x: p.x, z: p.z, yaw: a0 + w * th, gaze: -w * min(th, 1.05), fx: p.x + t[0] * 0.46 - d[0] * 0.16, fz: p.z + t[1] * 0.46 - d[1] * 0.16, food: true, cover: true }); continue; }
    if (p.type) continue;
    if (top > 0.42 && top < 0.57 && p.hy < 0.12 && a > 0.17 && a < 0.37 && b > 1.1 && b < 1.75 && (m === MAT.METAL || m === MAT.CLOTH)) { // 長椅：面向沒有東西擋的那一邊
      const n0 = yw ? [sin(yw), cos(yw)] : thin ? [1, 0] : [0, 1], A = open(p.x, p.z, n0[0], n0[1], 0.36), B = open(p.x, p.z, -n0[0], -n0[1], 0.36); let e = A && !B ? 1 : B && !A ? -1 : 0; if (!e) e = near(p.z, WATER_Z + 20, 1) ? (n0[1] > 0 ? -1 : 1) : kerb(p.x + n0[0], p.z + n0[1]) < kerb(p.x, p.z) ? 1 : -1;
      const n = [n0[0] * e, n0[1] * e], t = [n[1], -n[0]], y = atan2(n[0], n[1]), roof = b > 1.6 || b < 1.2, bus = roof; for (const u of b > 1.6 ? [-1.1, 0, 1.1] : b > 1.3 ? [-0.7, 0.7] : [-0.77, 0, 0.77]) put('seat', { x: p.x + t[0] * u, z: p.z + t[1] * u, yaw: y, gaze: 0, fx: p.x + t[0] * u + n[0] * 0.48, fz: p.z + t[1] * u + n[1] * 0.48, cover: roof });
      if (bus) for (const [u, d] of b > 1.6 ? [[-1.9, 0.75], [1.8, 0.8], [0.6, 1.0]] : [[-1.7, 1.6], [0.1, 1.5]]) put('bus', { x: p.x + t[0] * u + n[0] * d, z: p.z + t[1] * u + n[1] * d, yaw: y, cover: true }); continue; }
    if (m === MAT.METAL && near(p.hy, 0.28) && near(a, 0.4) && near(b, 0.5) && near(p.y, 0.4)) { // 路燈下的機箱：坐在朝馬路的那一邊
      const n0 = thin ? [1, 0] : [0, 1], e = kerb(p.x + n0[0], p.z + n0[1]) < kerb(p.x, p.z) ? 1 : -1, n = [n0[0] * e, n0[1] * e]; put('seat', { x: p.x + n[0] * 0.2, z: p.z + n[1] * 0.2, yaw: atan2(n[0], n[1]), gaze: 0, fx: p.x + n[0] * 0.72, fz: p.z + n[1] * 0.72 }); continue; }
    if (m === MAT.METAL && near(p.hy, 0.5) && near(p.y, 0.65)) {
      if (near(p.hx, 1.7) && near(p.hz, 1) && !yw) { put('vend', { x: p.x, z: p.z - 1.34, yaw: 0, menu: 'cook', cover: true }); for (let q = 0; q < 4; q++) put('queue', { x: p.x + 0.9, z: p.z + 1.75 + q * 0.8, yaw: PI, n: q }); } // 廣場的攤車：老闆在 -z 側，隊伍從 +z 側往外排
      else if (near(b, 1.4) && near(a, 0.55) && !yw) { const n0 = thin ? [1, 0] : [0, 1], e = kerb(p.x + n0[0], p.z + n0[1]) < kerb(p.x, p.z) ? 1 : -1, n = [n0[0] * e, n0[1] * e]; for (const s of [-1, 1]) put('vend', { x: p.x + (thin ? 0 : s * 1.78) - n[0] * 0.05, z: p.z + (thin ? s * 1.78 : 0) - n[1] * 0.05, yaw: atan2(n[0], n[1]) - s * (thin ? n[0] : -n[1]) * 0.5, menu: 'sell', twin: true }); } // 路邊小吃攤：後面是牆，老闆站在攤子旁
      else if (near(p.hx, 3.1) && near(p.hz, 0.22)) put('vend', { x: p.x - sin(yw) * 0.57, z: p.z - cos(yw) * 0.57, yaw: yw, menu: 'cook', cover: true }); continue; }
    if (m === MAT.METAL && near(p.hy, 0.47) && near(p.hx, 1.45) && near(p.hz, 0.34)) { put('vend', { x: p.x - sin(yw) * 0.48, z: p.z - cos(yw) * 0.48, yaw: yw, menu: 'sell', cover: true }); continue; } // 夜市攤
    if (m === MAT.NEON && p.prm === 2 && p.y > 1 && p.y < 1.8 && a < 0.04 && b > 0.4 && b < 0.46) { const n0 = yw ? [sin(yw), cos(yw)] : thin ? [1, 0] : [0, 1], e = open(p.x, p.z, n0[0], n0[1], 0.3) ? 1 : -1; if (exit(p.x + n0[0] * e * 0.52, p.z + n0[1] * e * 0.52, n0[0] * e, n0[1] * e)) put('mach', { x: p.x + n0[0] * e * 0.52, z: p.z + n0[1] * e * 0.52, yaw: atan2(-n0[0] * e, -n0[1] * e) }); continue; } // 販賣機：面對發光的面板
    if (m === MAT.FRAME && abs(bot) < 0.02 && ((near(a, 0.26) && near(b, 0.36) && top > 1) || (near(a, 0.3) && near(b, 0.7) && near(p.hy, 0.7)))) { const n0 = yw ? [sin(yw), cos(yw)] : thin ? [1, 0] : [0, 1], e = kerb(p.x + n0[0], p.z + n0[1]) < kerb(p.x, p.z) ? 1 : -1, d = a + 0.42; if (exit(p.x + n0[0] * e * d, p.z + n0[1] * e * d, n0[0] * e, n0[1] * e)) put('box', { x: p.x + n0[0] * e * d, z: p.z + n0[1] * e * d, yaw: atan2(-n0[0] * e, -n0[1] * e) }); continue; } // 配電箱
    if (m === MAT.STORE && !yw && bot < 0.3 && top > 3) for (const [fx, fz] of dirs) { // 店面：格子與店種跟材質的算法一致，拉下鐵門的不算
      const L = 2 * (fx ? p.hz : p.hx), n = max(1, floor(L / 5.2)), cs = L / n, out = fx ? p.hx : p.hz, sd = p.seed * 61 + floor(fx * 3 + fz * 7 + 0.5); if (L > 130) continue; for (let k = 0; k < n; k++) { const u = (k + 0.5) * cs - L / 2, x = p.x + fx * (out + 0.55) + fz * u, z = p.z + fz * (out + 0.55) - fx * u, l = kerb(x, z); if (l < 2.6 || l > 4.4 || S.inside(x, z, 0.24)) continue; const hh = h11(k * 7.3 + sd * 3.1); if (hh < 0.36) continue; const type = floor(h11(hh * 53) * 7.999);
        for (const e of [-0.9, 0.8]) if (!S.inside(x + fz * e, z - fx * e, 0.24) && exit(x + fz * e, z - fx * e, fx, fz)) put('shop', { x: x + fz * e, z: z - fx * e, yaw: atan2(-fx, -fz), type }); if ((type === 2 || type >= 4 && type < 7) && exit(x + fz * (cs / 2 - 0.1), z - fx * (cs / 2 - 0.1), fx, fz)) put('guard', { x: x + fz * (cs / 2 - 0.1), z: z - fx * (cs / 2 - 0.1), yaw: atan2(fx, fz) }); if (type === 2 || type === 3) put('stage', { x: x + fx * 0.75, z: z + fz * 0.75, yaw: atan2(fx, fz) }); } }
  }
  for (const s of city.scenes || []) if (s.kind === 'works') { const f = s.ax ? [0, -s.e] : [-s.e, 0], t = [f[1], -f[0]]; for (const u of [-2.4, 0.5, 2.9]) put('box', { x: s.x + t[0] * u + f[0] * 0.62, z: s.z + t[1] * u + f[1] * 0.62, yaw: atan2(-f[0], -f[1]), menu: 'works' }); } // 施工圍籬前的工人
}

/** 一群人的站法：中心 c、沿街 t、朝建築 n → 每人一個位置與角色 */
export function crew(kind, c, t, n) {
  const at = (u, l, role) => ({ kind, who: null, x: c[0] + t[0] * u + n[0] * l, z: c[1] + t[1] * u + n[1] * l, role }), face = (L, x, z) => { for (const s of L) s.yaw = atan2(x - s.x, z - s.z) + rnd(0.2, -0.2); return L; }; let S;
  if (kind === 'talk') { const k = pick([2, 3, 3, 4]), r = k === 2 ? 0.48 : k === 3 ? 0.62 : 0.76, a0 = rnd(6.28); S = face(Array.from({ length: k }, (_, i) => at(cos(a0 + i * 2 * PI / k) * r, sin(a0 + i * 2 * PI / k) * r, i)), ...c); }
  else if (kind === 'argue') S = face([at(-0.52, 0, 0), at(0.52, 0.1, 1), ...(Math.random() < 0.6 ? [at(0.1, 0.95, 2)] : [])], ...c);
  else if (kind === 'photo') { const w = Math.random() < 0.5 ? 1 : -1, d = rnd(1.35, 1.1); S = [at(-d * w, -0.1, 0), at(d * w, 0.1, 1), ...(Math.random() < 0.55 ? [at(d * w, -0.5, 2)] : [])]; const m = at(d * w, -0.1); face([S[0]], m.x, m.z); face(S.slice(1), S[0].x, S[0].z); }
  else { S = [at(-0.95, -0.15, 0), at(0.15, 0.35, 1), at(1.2, -0.1, 2), at(-2.15, 0.25, 5), at(2.4, 0.3, 6)]; face(S.slice(0, 3), c[0] - n[0] * 0.8, c[1] - n[1] * 0.8); face(S.slice(3), ...c); }
  const g = { kind, slots: S, t: 0, age: 0, lead: 0, live: 0 }; for (const s of S) s.g = g; return g;
}
/** 過一陣子換一輪：誰說話、誰笑、誰拍照 */
export function turns(g) {
  const live = g.slots.filter((s) => s.who?.on && s.who.at === s && s.who.mode === 'stand').map((s) => s.who); g.live = live.length; if (!live.length) return; g.t = rnd(9, 5);
  if (live.length === 1 && g.kind !== 'dance') { live[0].act = pick(['wait', 'text', 'look']); if (g.age > 12) live[0].hold = Math.min(live[0].hold, rnd(9, 3)); return; }
  g.lead = (g.lead + 1 + floor(Math.random() * (live.length - 1))) % live.length; const joke = Math.random() < 0.3;
  live.forEach((p, i) => { const r = p.at.role, L = i === g.lead;
    p.act = g.kind === 'talk' ? (L ? pick(['talk', 'talk2', 'talk2', 'excite']) : joke ? 'laugh' : pick(['listen', 'listen', 'wait', 'look'])) : g.kind === 'argue' ? (r === 2 ? pick(['look', 'listen']) : L || Math.random() < 0.35 ? 'angry' : 'listen') : g.kind === 'photo' ? (r ? pick(['cheer', 'wave', 'laugh', 'listen', 'cheer']) : Math.random() < 0.72 ? 'photo' : 'text') : r < 5 ? pick(['dance', 'dance2', 'dance', 'dance2', 'cheer']) : pick(['clap', 'clap', 'cheer', 'dance2', 'look']);
    if (p.umb && BUSY.has(p.act)) p.umb = false; });
}
