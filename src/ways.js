// 立體道路：高架與地下道。路線是「折線＋圓弧」的中心線加上高度曲線，
// 幾何（city.js）、碰撞與高度（vehicles.js）、車流、警車、導航與地圖都讀同一份取樣。
// 每條路線只在兩端接地，且兩端都在寬路中央，所以地面車輛走外側車道就能繞過匝道。
const DS = 4, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
export const HW = 6, CEIL = 5.2, FOOT = 0.35, LANE = 3; // 半寬、隧道淨高、貼地判定、車道離中線距離

// p：折線頂點；h：[頂點序＋比例, 高度]…；hall：加寬成地下大廳的範圍（沿線公尺）
export const COIL = { r: 15, hw: 9, pitch: 4.6 }; // 螺旋坡道：中線半徑、半寬、每圈升降
const GARAGES = [
  { id: 'spire', name: '尖塔螺旋停車場', en: 'SPIRE HELIX PARK', col: 'cyan', c: [-40, -163], u: [-1, 0], m: 1, up: true, turns: 5, lead: 28, out: 68 },
  { id: 'lotusp', name: '紅蓮螺旋停車場', en: 'LOTUS HELIX PARK', col: 'pink', c: [40, 527], u: [1, 0], m: 1, up: true, turns: 4, lead: 28, out: 68 },
  { id: 'well', name: '霓虹井停車場', en: 'NEON WELL', col: 'pink', c: [-200, 193], u: [1, 0], m: -1, up: false, turns: 3, lead: 28, out: 68 },
  { id: 'shaft', name: '鏽井停車場', en: 'RUST SHAFT', col: 'orange', c: [520, -77], u: [1, 0], m: 1, up: false, turns: 3, lead: 28, out: 68 },
];
const DEF = [
  { id: 'sky', name: '天際快速道路', en: 'SKYLINE EXPRESSWAY', col: 'cyan', p: [[-480, 588], [-480, 330], [-90, -60], [220, -60], [480, -300], [480, -466]], h: [[0, 0], [96, 8.6], [130, 8.8], [290, 20.5], [470, 20.5], [650, 14], [820, 18.5], [1010, 18.5], [1180, 12], [-150, 8.6], [-96, 8.6], [-0.01, 0]] },
  { id: 'arc', name: '紅蓮高架', en: 'LOTUS VIADUCT', col: 'pink', p: [[588, 480], [300, 480], [0, 180], [0, -350]], h: [[0, 0], [96, 8.6], [330, 9.5], [500, 20.5], [680, 20.5], [850, 8.6], [-96, 8.6], [-0.01, 0]] },
  { id: 'deep', name: '地下幹道', en: 'UNDERLINE', col: 'orange', p: [[-588, -240], [-300, -240], [-120, -60], [130, -60], [240, 50], [240, 466]], h: [[0, 0], [96, -8], [440, -8], [500, -9.6], [660, -9.6], [740, -8], [-96, -8], [-0.01, 0]], hall: [512, 648, 15] },
  { id: 'low', name: '深層隧道', en: 'DEEP TUNNEL', col: 'cyan', p: [[588, -480], [300, -480], [120, -300], [-120, -300], [-240, -180], [-240, 106]], h: [[0, 0], [96, -8], [330, -8], [520, -16], [960, -16], [-160, -8], [-96, -8], [-0.01, 0]] },
  // 繞城一圈的高架：大半徑彎、兩個匝道口在南側正對，下來直走 260 公尺就能再上去跑一圈
  { id: 'ring', name: '環城快速道路', en: 'ORBITAL EXPRESSWAY', col: 'purple', R: 240, p: [[132, 960], [960, 960], [960, -960], [-960, -960], [-960, 960], [-132, 960]], h: [[0, 0], [110, 9], [900, 9], [1250, 20.5], [1650, 20.5], [2100, 13], [2700, 13], [3500, 24], [4300, 13], [5100, 13], [5380, 20.5], [5740, 20.5], [6100, 9], [-110, 9], [-0.01, 0]] },
  // 地面上的斜街與彎街：貼地，兩端併入棋盤街道
  ...[['melt', '融街', 'MELT STREET', 'pink', [[-360, 588], [-360, 510], [-120, 290], [-120, 132]]],
    ['kite', '風箏大道', 'KITE AVENUE', 'purple', [[600, 440], [600, 330], [390, 120], [262, 120]]],
    ['rust', '鏽鏈路', 'RUSTCHAIN ROAD', 'orange', [[120, -700], [120, -640], [360, -400], [360, -262]]],
    ['tide', '潮線彎道', 'TIDELINE BEND', 'cyan', [[-706, -360], [-610, -360], [-500, -540], [-380, -430], [-280, -600], [-134, -600]]],
    ['moth', '夜蛾斜街', 'MOTH CUT', 'yellow', [[-600, 440], [-600, 330], [-360, 90], [-360, -40]]],
    ['moon', '月牙街', 'CRESCENT ROW', 'red', [[706, 600], [560, 600], [420, 690], [270, 600], [134, 600]]]].map(([id, name, en, col, p]) => ({ id, name, en, col, p, flat: true, h: [[0, 0], [60, 0], [-0.01, 0]] })),
  ...GARAGES.map(coil),
];
/** 螺旋停車場：進場直線 → 繞圈坡道 → 沿原方向直出到屋頂平台（或地下大廳）。c 圓心、u 進場方向、m 轉彎方向 */
function coil({ id, name, en, col, c, u, m, up, turns, lead, out }) {
  const v = [-u[1] * m, u[0] * m], line = [], P = (a, b) => line.push([c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b]); for (let a = -lead; a < 0; a += 2) P(a, -COIL.r);
  const n = turns * 72; for (let i = 0; i <= n; i++) { const t = i / 72 * Math.PI * 2; P(COIL.r * Math.sin(t), -COIL.r * Math.cos(t)); } for (let a = 2; a <= out; a += 2) P(a, -COIL.r);
  const s1 = lead, s2 = lead + turns * COIL.r * Math.PI * 2, H = (up ? 1 : -1) * turns * COIL.pitch; return { id, name, en, col, line, coil: { c, u, v, m, s1, s2, turns, H, lead }, dead: true, ds: 3, h: [[0, 0], [s1 - 5, 0], [s2 + 3, H], [-0.01, H]], hall: [s2 + 26, 1e4, 14] };
}

function build(d) {
  const R = d.R || 90, out = [], P = d.p || d.line; let cur = [...P[0]], acc = 0; const line = []; // 先得到很細的折線，再等距取樣
  const push = (x, z) => line.push([x, z]); push(...cur);
  if (d.line) { line.length = 0; line.push(...d.line); } else for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], l1 = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1]; if (!c) { push(...b); break; }
    const l2 = hyp(c[0] - b[0], c[1] - b[1]), v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1)), T = Math.min(R * Math.tan(th / 2), l1 * 0.48, l2 * 0.48), r = T / Math.tan(th / 2), s = Math.sign(u[0] * v[1] - u[1] * v[0]);
    const p0 = [b[0] - u[0] * T, b[1] - u[1] * T], o = [p0[0] - u[1] * r * s, p0[1] + u[0] * r * s], n = Math.max(2, Math.ceil(th * r / 1.5)); for (let k = 0; k <= n; k++) { const q = th * k / n * s, cx = p0[0] - o[0], cz = p0[1] - o[1]; push(o[0] + cx * Math.cos(q) - cz * Math.sin(q), o[1] + cx * Math.sin(q) + cz * Math.cos(q)); }
  }
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = cum[cum.length - 1], n = Math.round(L / (d.ds || DS)), ds = L / n, H = d.h.map(([s, h]) => [s < 0 ? (s > -1 ? L : L + s) : s, h]);
  const ramp = (s) => { let i = 1; while (i < H.length - 1 && H[i][0] < s) i++; const [a, p] = H[i - 1], [b, q] = H[i], t = clamp((s - a) / (b - a), 0, 1), e = Math.min(0.5, 14 / (b - a)); /* 兩端 14 公尺緩坡，中間等坡度 */ const k = 1 / (1 - e), f = t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); return p + (q - p) * f; };
  for (let i = 0, j = 1; i <= n; i++) { const s = i * ds; while (j < cum.length - 1 && cum[j] < s) j++; const a = line[j - 1], b = line[j], t = clamp((s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), 0, 1); let hw = HW; if (d.coil) { const c = d.coil; hw += (COIL.hw - HW) * smooth(clamp((s - c.s1 + 16) / 14, 0, 1)); if (s > c.s2 + 14) hw = COIL.hw; } if (d.hall) { const [a0, a1, w] = d.hall; hw += (w - hw) * smooth(clamp(Math.min(s - a0, a1 - s) / 22 + 0.5, 0, 1)); } out.push({ s, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: ramp(s), hw }); }
  out.forEach((q, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(n, i + 1)], l = hyp(b.x - a.x, b.z - a.z); q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; q.k = (b.h - a.h) / l; });
  const up = d.coil ? d.coil.H > 0 : d.h[1][1] > 0, ceil = (q) => CEIL + (q.hw > HW + 4 ? 1.2 : 0); for (const q of out) q.top = !up && q.h + ceil(q) < -0.15 ? q.h + ceil(q) : null; // top：有頂蓋時的天花板高度
  if (d.coil) for (const q of out) { const c = d.coil, past = q.s - c.s2; q.rail = q.s > 7; if (!up && past > 0) { q.top = q.h + (past < 22 ? 3.4 : ceil(q)); continue; } q.top = null; for (const o of out) if (o.h > q.h + 2.5 && hyp(o.x - q.x, o.z - q.z) < 5) q.top = Math.min(q.top ?? 1e9, o.h - 0.5); } // 上一圈的底面就是這一圈的天花板
  return { ...d, up, S: out, L, n, ds };
}
export const WAYS = DEF.map(build), BY = Object.fromEntries(WAYS.map((w) => [w.id, w]));

const CELL = 24, grid = new Map(), key = (i, j) => i * 4096 + j; // 取樣點格網
WAYS.forEach((w) => w.S.forEach((q, i) => { const k = key(Math.floor(q.x / CELL), Math.floor(q.z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([w, i]); }));
const near = function* (x, z) { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = grid.get(key(i, j)); if (l) yield* l; } };

/** 投影到路線 w 上（從第 i 個取樣附近找）。lat 以 (tz, -tx) 為正向；end 代表已經超出路線頭尾 */
function project(w, x, z, i) {
  let b = 1e9, n = i; for (let k = Math.max(0, i - 6); k <= Math.min(w.n, i + 6); k++) { const q = w.S[k], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) { b = d; n = k; } }
  const q = w.S[n], a0 = (x - q.x) * q.tx + (z - q.z) * q.tz, m = clamp(n + (a0 >= 0 ? 1 : -1), 0, w.n), o = w.S[m], t = m === n ? 0 : clamp(Math.abs(a0) / w.ds, 0, 1), f = (p) => q[p] + (o[p] - q[p]) * t, tx = f('tx'), tz = f('tz'), l = hyp(tx, tz);
  const cx = f('x'), cz = f('z'); return { id: w.id, w, i: n, raw: q.s + a0, rail: q.rail, s: clamp(q.s + a0, 0, w.L), lat: ((x - cx) * tz - (z - cz) * tx) / l, h: f('h'), hw: f('hw'), tx: tx / l, tz: tz / l, k: f('k'), top: q.top, end: (n === 0 && a0 < 0) || (n === w.n && a0 > 0 && !w.dead) };
}
export const probe = (on, x, z) => project(BY[on.id], x, z, on.i);
/** 該點附近所有路線的投影（每條路線取最近的一段；螺旋坡道每一圈各算一段） */
export function around(x, z) { const m = new Map(); for (const [w, i] of near(x, z)) { const q = w.S[i], d = (q.x - x) ** 2 + (q.z - z) ** 2, k = w.coil ? w.id + Math.floor(clamp((q.s - w.coil.s1) / (Math.PI * 2 * COIL.r) + 1, 0, 99)) : w.id, o = m.get(k); if (!o || d < o[0]) m.set(k, [d, i, w]); } return [...m.values()].map(([, i, w]) => project(w, x, z, i)); }
/** 從地面開上來：只能在貼地的頭尾進入 */
export const enter = (x, z) => around(x, z).find((q) => !q.end && Math.abs(q.lat) < q.hw - 0.3 && Math.abs(q.h) < FOOT) || null;
/** y 高度附近的路面（給殘骸、輪胎痕、瞬移後判定用） */
export const surface = (x, z, y, tol = 1.6) => around(x, z).filter((q) => !q.end && Math.abs(q.lat) < q.hw + 0.4 && Math.abs(q.h - y) < tol).sort((a, b) => Math.abs(a.h - y) - Math.abs(b.h - y))[0] || null;
/** 沿線距離 s、橫向 lat 的位置與朝向 */
export function at(id, s, lat = 0) { const w = BY[id], f = clamp(s / w.ds, 0, w.n), i = Math.min(w.n - 1, Math.floor(f)), t = f - i, a = w.S[i], b = w.S[i + 1], g = (p) => a[p] + (b[p] - a[p]) * t, tx = g('tx'), tz = g('tz'), l = hyp(tx, tz); return { x: g('x') + lat * tz / l, z: g('z') - lat * tx / l, y: g('h'), tx: tx / l, tz: tz / l, k: g('k'), hw: g('hw'), i }; }
/** 沿線折線，給導航用 */
export function slice(id, s0, s1) { const w = BY[id], d = Math.sign(s1 - s0) || 1, out = []; for (let s = s0; (s1 - s) * d > (w.coil ? 2 : 4); s += d * (w.coil ? 4 : 8)) { const q = at(id, s); out.push({ x: q.x, y: q.y, z: q.z, w: id, s }); } const q = at(id, s1); out.push({ x: q.x, y: q.y, z: q.z, w: id, s: s1 }); return out; }
/** 占用體積：平面上半徑 r 的圓是否碰到方塊，且高度重疊。地底有頂蓋的部分不算（不影響地面建築） */
export function hits(x0, x1, z0, z1, y0 = -1e9, y1 = 1e9, pad = 1.2) {
  for (let i = Math.floor((x0 - 20) / CELL); i <= Math.floor((x1 + 20) / CELL); i++) for (let j = Math.floor((z0 - 20) / CELL); j <= Math.floor((z1 + 20) / CELL); j++) for (const [w, n] of grid.get(key(i, j)) || []) { const q = w.S[n]; if ((q.top !== null && !w.up) || y1 < Math.min(0, q.h) - 1.4 || y0 > Math.max(q.h, 0) + 7) continue; if (w.up && y1 < q.h - 1.5) continue; if (hyp(q.x - clamp(q.x, x0, x1), q.z - clamp(q.z, z0, z1)) < q.hw + pad) return true; }
  return false;
}

/** 同 hits，但方塊可以轉向：斜著蓋的樓要用它，用外接正方框會把沒擋到路的樓身也判成擋路 */
export function hitsBox({ x, z, hx, hz, yaw }, y0, y1, pad) {
  const c = Math.cos(yaw), n = Math.sin(yaw), r = hyp(hx, hz) + 20;
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const [w, k] of grid.get(key(i, j)) || []) { const q = w.S[k]; if ((q.top !== null && !w.up) || y1 < Math.min(0, q.h) - 1.4 || y0 > Math.max(q.h, 0) + 7 || (w.up && y1 < q.h - 1.5)) continue; const dx = q.x - x, dz = q.z - z, a = dx * c - dz * n, b = dx * n + dz * c; if (hyp(a - clamp(a, -hx, hx), b - clamp(b, -hz, hz)) < q.hw + pad) return true; }
  return false;
}

// 地面上被匝道或引道占掉的長條（軸對齊）：碰撞、車道避讓與地面開口都用它
export const CUTS = [], HOLES = [], POSTS = [];
for (const w of WAYS) if (!w.flat && !w.coil) for (const e of [0, 1]) {
  const S = e ? [...w.S].reverse() : w.S, solid = S.filter((q, i) => i < 60 && Math.abs(q.h) > FOOT && (w.up ? q.h < 3.6 : q.top === null)), open = w.up ? [] : S.filter((q, i) => i < 60 && q.h < -0.02 && q.top === null), ax = Math.abs(S[0].tx) > 0.7 ? 1 : 0, r = (l) => { const v = l.map((q) => (ax ? q.x : q.z)); return [Math.min(...v), Math.max(...v)]; };
  if (w.up) for (const g of segments(w)) if ((g.s > w.L / 2) === !!e && Math.min(g.a.h, g.b.h) < 3.6) solid.push(...[g.a, g.b].filter((q) => q.h > FOOT)); // 落地的坡體以幾何分段為準
  const [a, b] = r(solid), c = ax ? S[0].z : S[0].x; CUTS.push({ id: w.id, ax, c, a, b, up: w.up, nose: Math.sign(ax ? S[50].x - S[0].x : S[50].z - S[0].z) }); if (open.length) { const [p, q] = r(open), g = HW + 0.05; HOLES.push(ax ? [p, c - g, q, c + g] : [c - g, p, c + g, q]); }
}
export const cutBoxes = () => CUTS.map((q) => { const l = (q.b - q.a) / 2, m = (q.a + q.b) / 2, w = HW + 0.45; return q.ax ? { x: m, z: q.c, hx: l, hz: w } : { x: q.c, z: m, hx: w, hz: l }; });
// 螺旋停車場的地面開口（圓形）與外圍碰撞；開上坡道的車改用護欄判定，不受這些方塊影響
export const COILS = WAYS.filter((w) => w.coil), RING = COIL.r + COIL.hw;
for (const w of COILS) if (!w.up) { const [x, z] = w.coil.c, r = RING + 0.1; HOLES.push([x - r, z - r, x + r, z + r, r]); }
export const coilBoxes = () => COILS.flatMap((w) => { const { c, u, v, lead } = w.coil, r = RING + 0.5, box = (a0, a1, b0, b1) => { const a = (a0 + a1) / 2, b = (b0 + b1) / 2, ha = (a1 - a0) / 2, hb = (b1 - b0) / 2; return { x: c[0] + u[0] * a + v[0] * b, z: c[1] + u[1] * a + v[1] * b, hx: Math.abs(u[0]) * ha + Math.abs(v[0]) * hb, hz: Math.abs(u[1]) * ha + Math.abs(v[1]) * hb }; };
  const l = Array.from({ length: 6 }, (_, i) => ({ x: c[0], z: c[1], hx: r, hz: r * Math.tan(Math.PI / 12), yaw: i * Math.PI / 6 + 1e-4 })); /* 六塊交疊成正十二邊形 */ l.push(box(7 - lead, -8, -COIL.r - HW - 0.7, -COIL.r + HW + 0.7)); if (w.up) { /* 平台底下是空的停車樓：只有柱子擋（位置同 waygeo.js 的立柱） */ const a0 = RING + 1.4, a1 = w.L - w.coil.s2 + 0.6, m = (a0 + a1) / 2, h = (a1 - a0) / 2; for (const e of [-12.6, 12.6]) for (const k of [-0.9, 0, 0.9]) l.push(box(m + k * h - 0.42, m + k * h + 0.42, e - COIL.r - 0.42, e - COIL.r + 0.42)); } return l; });
// 彎街與棋盤街道的接點（車流從這裡轉進去）和平面路口（彎街的車要禮讓）
export const FORKS = [], CROSS = {};
export function layout(P, N, halfW) { for (const w of WAYS) if (w.flat) { for (const e of [0, 1]) { const q = w.S[e ? w.n : 0], d = e ? -1 : 1, ax = Math.abs(q.tx) > 0.7 ? 1 : 0; FORKS.push({ id: w.id, e, wd: d, ax, k: Math.round((ax ? q.z : q.x) / P), run: ax ? q.x : q.z, dir: Math.sign((ax ? q.tx : q.tz) * d) }); }
  const l = (CROSS[w.id] = []); for (let i = 1; i <= w.n; i++) for (const ax of [0, 1]) { const f = (q) => (ax ? q.z : q.x), a = f(w.S[i - 1]), b = f(w.S[i]), k = Math.round(a / P); if (Math.abs(k) <= N && (a - k * P) * (b - k * P) < 0 && Math.abs(b - a) > 1) l.push({ s: w.S[i].s, ax, k, x: w.S[i].x, z: w.S[i].z, half: Math.min(24, halfW(k) / Math.max(0.35, Math.abs(ax ? w.S[i].tz : w.S[i].tx))) }); } } }
/** 沿 ax 方向、位置 run 的中央車道是否被占用（ext：前後多留的公尺數） */
export const cutAt = (ax, c, run, ext = 26) => CUTS.find((q) => q.ax === ax && Math.abs(q.c - c) < 2 && run > q.a - ext && run < q.b + ext) || null;
/** 地面導航線遇到匝道時往外側車道平移；skip：正要開上去的路線 */
export function detour(x, z, skip) { for (const q of CUTS) { if (skip?.has(q.id)) continue; const run = q.ax ? x : z, lat = (q.ax ? z : x) - q.c; if (Math.abs(lat) > 9 || run < q.a - 26 || run > q.b + 26) continue; const k = smooth(clamp(Math.min(run - q.a + 26, q.b + 26 - run) / 22, 0, 1)), n = lat + ((Math.sign(lat) || 1) * 9 - lat) * k; return q.ax ? [x, q.c + n] : [q.c + n, z]; } return [x, z]; }
// 地下大廳的柱子
for (const w of WAYS) if (w.hall && !w.up) for (let s = w.hall[0] + 16; s <= Math.min(w.hall[1], w.L + 8) - 14; s += 15) for (const l of [-7.6, 7.6]) { const q = at(w.id, s, l); POSTS.push({ id: w.id, s, x: q.x, z: q.z, y: q.y, r: 0.75 }); }

/** 把取樣合併成直的小段：直線段長、彎道短；每段是一塊剪切過的方塊 */
export function segments(w) {
  const out = []; let i = 0; while (i < w.n) { const a = w.S[i]; let j = i + 1; for (let k = i + 2; k <= w.n && k - i <= 6; k++) { const b = w.S[k], m = w.S[(i + k) >> 1]; if (a.tx * b.tx + a.tz * b.tz < Math.cos(0.075) || Math.abs(m.h - (a.h + (b.h - a.h) * (m.s - a.s) / (b.s - a.s))) > 0.03 || Math.abs(b.hw - a.hw) > 0.6 || (w.coil && Math.abs((b.top ?? 0) - (a.top ?? 0)) > 0.3) || (a.top === null) !== (b.top === null)) break; j = k; }
    const b = w.S[j], l = hyp(b.x - a.x, b.z - a.z); out.push({ a, b, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: (a.h + b.h) / 2, len: l, yaw: Math.atan2(b.x - a.x, b.z - a.z), k: (b.h - a.h) / l, hw: Math.max(a.hw, b.hw), top: a.top !== null && b.top !== null ? (a.top + b.top) / 2 : null, s: a.s, bend: 1 - (a.tx * b.tx + a.tz * b.tz) }); i = j; }
  return out;
}
