// 立體道路：高架與地下道。路線是「折線＋圓弧」的中心線加上高度曲線，
// 幾何（city.js）、碰撞與高度（vehicles.js）、車流、警車、導航與地圖都讀同一份取樣。
// 每條路線只在兩端接地，且兩端都在寬路中央，所以地面車輛走外側車道就能繞過匝道。
const DS = 4, hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
export const HW = 6, CEIL = 5.2, FOOT = 0.35, LANE = 3; // 半寬、隧道淨高、貼地判定、車道離中線距離

// p：折線頂點；h：[頂點序＋比例, 高度]…；hall：加寬成地下大廳的範圍（沿線公尺）
const DEF = [
  { id: 'sky', name: '天際快速道路', en: 'SKYLINE EXPRESSWAY', col: 'cyan', p: [[-480, 588], [-480, 330], [-90, -60], [220, -60], [480, -300], [480, -466]], h: [[0, 0], [96, 8.6], [130, 8.8], [290, 20.5], [470, 20.5], [650, 14], [820, 18.5], [1010, 18.5], [1180, 12], [-150, 8.6], [-96, 8.6], [-0.01, 0]] },
  { id: 'arc', name: '紅蓮高架', en: 'LOTUS VIADUCT', col: 'pink', p: [[588, 480], [300, 480], [0, 180], [0, -350]], h: [[0, 0], [96, 8.6], [330, 9.5], [500, 20.5], [680, 20.5], [850, 8.6], [-96, 8.6], [-0.01, 0]] },
  { id: 'deep', name: '地下幹道', en: 'UNDERLINE', col: 'orange', p: [[-588, -240], [-300, -240], [-120, -60], [130, -60], [240, 50], [240, 466]], h: [[0, 0], [96, -8], [440, -8], [500, -9.6], [660, -9.6], [740, -8], [-96, -8], [-0.01, 0]], hall: [512, 648, 15] },
  { id: 'low', name: '深層隧道', en: 'DEEP TUNNEL', col: 'cyan', p: [[588, -480], [300, -480], [120, -300], [-120, -300], [-240, -180], [-240, 106]], h: [[0, 0], [96, -8], [330, -8], [520, -16], [960, -16], [-160, -8], [-96, -8], [-0.01, 0]] },
];

function build(d) {
  const R = 90, out = [], P = d.p; let cur = [...P[0]], acc = 0; const line = []; // 先得到很細的折線，再等距取樣
  const push = (x, z) => line.push([x, z]); push(...cur);
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], l1 = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1]; if (!c) { push(...b); break; }
    const l2 = hyp(c[0] - b[0], c[1] - b[1]), v = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1)), T = Math.min(R * Math.tan(th / 2), l1 * 0.48, l2 * 0.48), r = T / Math.tan(th / 2), s = Math.sign(u[0] * v[1] - u[1] * v[0]);
    const p0 = [b[0] - u[0] * T, b[1] - u[1] * T], o = [p0[0] - u[1] * r * s, p0[1] + u[0] * r * s], n = Math.max(2, Math.ceil(th * r / 1.5)); for (let k = 0; k <= n; k++) { const q = th * k / n * s, cx = p0[0] - o[0], cz = p0[1] - o[1]; push(o[0] + cx * Math.cos(q) - cz * Math.sin(q), o[1] + cx * Math.sin(q) + cz * Math.cos(q)); }
  }
  const cum = [0]; for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const L = cum[cum.length - 1], n = Math.round(L / DS), ds = L / n, H = d.h.map(([s, h]) => [s < 0 ? (s > -1 ? L : L + s) : s, h]);
  const ramp = (s) => { let i = 1; while (i < H.length - 1 && H[i][0] < s) i++; const [a, p] = H[i - 1], [b, q] = H[i], t = clamp((s - a) / (b - a), 0, 1), e = Math.min(0.5, 14 / (b - a)); /* 兩端 14 公尺緩坡，中間等坡度 */ const k = 1 / (1 - e), f = t < e ? k * t * t / (2 * e) : t > 1 - e ? 1 - k * (1 - t) ** 2 / (2 * e) : k * (t - e / 2); return p + (q - p) * f; };
  for (let i = 0, j = 1; i <= n; i++) { const s = i * ds; while (j < cum.length - 1 && cum[j] < s) j++; const a = line[j - 1], b = line[j], t = clamp((s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), 0, 1); let hw = HW; if (d.hall) { const [a0, a1, w] = d.hall; hw += (w - HW) * smooth(clamp(Math.min(s - a0, a1 - s) / 22 + 0.5, 0, 1)); } out.push({ s, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: ramp(s), hw }); }
  out.forEach((q, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(n, i + 1)], l = hyp(b.x - a.x, b.z - a.z); q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; q.k = (b.h - a.h) / l; });
  const up = d.h[1][1] > 0, ceil = (q) => CEIL + (q.hw > HW + 4 ? 1.2 : 0); for (const q of out) q.top = !up && q.h + ceil(q) < -0.15 ? q.h + ceil(q) : null; // top：有頂蓋時的天花板高度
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
  const cx = f('x'), cz = f('z'); return { id: w.id, w, i: n, s: clamp(q.s + a0, 0, w.L), lat: ((x - cx) * tz - (z - cz) * tx) / l, h: f('h'), hw: f('hw'), tx: tx / l, tz: tz / l, k: f('k'), top: q.top, end: (n === 0 && a0 < 0) || (n === w.n && a0 > 0) };
}
export const probe = (on, x, z) => project(BY[on.id], x, z, on.i);
/** 該點附近所有路線的投影（每條路線取最近的一段） */
export function around(x, z) { const m = new Map(); for (const [w, i] of near(x, z)) { const q = w.S[i], d = (q.x - x) ** 2 + (q.z - z) ** 2, o = m.get(w); if (!o || d < o[0]) m.set(w, [d, i]); } return [...m].map(([w, [, i]]) => project(w, x, z, i)); }
/** 從地面開上來：只能在貼地的頭尾進入 */
export const enter = (x, z) => around(x, z).find((q) => !q.end && Math.abs(q.lat) < q.hw - 0.3 && Math.abs(q.h) < FOOT) || null;
/** y 高度附近的路面（給殘骸、輪胎痕、瞬移後判定用） */
export const surface = (x, z, y, tol = 1.6) => around(x, z).filter((q) => !q.end && Math.abs(q.lat) < q.hw + 0.4 && Math.abs(q.h - y) < tol).sort((a, b) => Math.abs(a.h - y) - Math.abs(b.h - y))[0] || null;
/** 沿線距離 s、橫向 lat 的位置與朝向 */
export function at(id, s, lat = 0) { const w = BY[id], f = clamp(s / w.ds, 0, w.n), i = Math.min(w.n - 1, Math.floor(f)), t = f - i, a = w.S[i], b = w.S[i + 1], g = (p) => a[p] + (b[p] - a[p]) * t, tx = g('tx'), tz = g('tz'), l = hyp(tx, tz); return { x: g('x') + lat * tz / l, z: g('z') - lat * tx / l, y: g('h'), tx: tx / l, tz: tz / l, k: g('k'), hw: g('hw'), i }; }
/** 沿線折線，給導航用 */
export function slice(id, s0, s1) { const w = BY[id], d = Math.sign(s1 - s0) || 1, out = []; for (let s = s0; (s1 - s) * d > 4; s += d * 8) { const q = at(id, s); out.push({ x: q.x, z: q.z, w: id, s }); } const q = at(id, s1); out.push({ x: q.x, z: q.z, w: id, s: s1 }); return out; }
/** 占用體積：平面上半徑 r 的圓是否碰到方塊，且高度重疊。地底有頂蓋的部分不算（不影響地面建築） */
export function hits(x0, x1, z0, z1, y0 = -1e9, y1 = 1e9, pad = 1.2) {
  for (let i = Math.floor((x0 - 20) / CELL); i <= Math.floor((x1 + 20) / CELL); i++) for (let j = Math.floor((z0 - 20) / CELL); j <= Math.floor((z1 + 20) / CELL); j++) for (const [w, n] of grid.get(key(i, j)) || []) { const q = w.S[n]; if (q.top !== null || y1 < Math.min(0, q.h) - 1.4 || y0 > Math.max(q.h, 0) + 7) continue; if (w.up && y1 < q.h - 1.5) continue; if (hyp(q.x - clamp(q.x, x0, x1), q.z - clamp(q.z, z0, z1)) < q.hw + pad) return true; }
  return false;
}

// 地面上被匝道或引道占掉的長條（軸對齊）：碰撞、車道避讓與地面開口都用它
export const CUTS = [], HOLES = [], POSTS = [];
for (const w of WAYS) for (const e of [0, 1]) {
  const S = e ? [...w.S].reverse() : w.S, solid = S.filter((q, i) => i < 60 && Math.abs(q.h) > FOOT && (w.up ? q.h < 3.6 : q.top === null)), open = w.up ? [] : S.filter((q, i) => i < 60 && q.h < -0.02 && q.top === null), ax = Math.abs(S[0].tx) > 0.7 ? 1 : 0, r = (l) => { const v = l.map((q) => (ax ? q.x : q.z)); return [Math.min(...v), Math.max(...v)]; };
  if (w.up) for (const g of segments(w)) if ((g.s > w.L / 2) === !!e && Math.min(g.a.h, g.b.h) < 3.6) solid.push(...[g.a, g.b].filter((q) => q.h > FOOT)); // 落地的坡體以幾何分段為準
  const [a, b] = r(solid), c = ax ? S[0].z : S[0].x; CUTS.push({ id: w.id, ax, c, a, b, up: w.up, nose: Math.sign(ax ? S[50].x - S[0].x : S[50].z - S[0].z) }); if (open.length) { const [p, q] = r(open), g = HW + 0.05; HOLES.push(ax ? [p, c - g, q, c + g] : [c - g, p, c + g, q]); }
}
export const cutBoxes = () => CUTS.map((q) => { const l = (q.b - q.a) / 2, m = (q.a + q.b) / 2, w = HW + 0.45; return q.ax ? { x: m, z: q.c, hx: l, hz: w } : { x: q.c, z: m, hx: w, hz: l }; });
/** 沿 ax 方向、位置 run 的中央車道是否被占用（ext：前後多留的公尺數） */
export const cutAt = (ax, c, run, ext = 26) => CUTS.find((q) => q.ax === ax && Math.abs(q.c - c) < 2 && run > q.a - ext && run < q.b + ext) || null;
/** 地面導航線遇到匝道時往外側車道平移；skip：正要開上去的路線 */
export function detour(x, z, skip) { for (const q of CUTS) { if (skip?.has(q.id)) continue; const run = q.ax ? x : z, lat = (q.ax ? z : x) - q.c; if (Math.abs(lat) > 9 || run < q.a - 26 || run > q.b + 26) continue; const k = smooth(clamp(Math.min(run - q.a + 26, q.b + 26 - run) / 22, 0, 1)), n = lat + ((Math.sign(lat) || 1) * 9 - lat) * k; return q.ax ? [x, q.c + n] : [q.c + n, z]; } return [x, z]; }
// 地下大廳的柱子
for (const w of WAYS) if (w.hall) for (let s = w.hall[0] + 16; s <= w.hall[1] - 14; s += 15) for (const l of [-7.6, 7.6]) { const q = at(w.id, s, l); POSTS.push({ id: w.id, s, x: q.x, z: q.z, y: q.y, r: 0.75 }); }

/** 把取樣合併成直的小段：直線段長、彎道短；每段是一塊剪切過的方塊 */
export function segments(w) {
  const out = []; let i = 0; while (i < w.n) { const a = w.S[i]; let j = i + 1; for (let k = i + 2; k <= w.n && k - i <= 6; k++) { const b = w.S[k], m = w.S[(i + k) >> 1]; if (a.tx * b.tx + a.tz * b.tz < Math.cos(0.075) || Math.abs(m.h - (a.h + (b.h - a.h) * (m.s - a.s) / (b.s - a.s))) > 0.03 || Math.abs(b.hw - a.hw) > 0.6 || (a.top === null) !== (b.top === null)) break; j = k; }
    const b = w.S[j], l = hyp(b.x - a.x, b.z - a.z); out.push({ a, b, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, h: (a.h + b.h) / 2, len: l, yaw: Math.atan2(b.x - a.x, b.z - a.z), k: (b.h - a.h) / l, hw: Math.max(a.hw, b.hw), top: a.top !== null && b.top !== null ? (a.top + b.top) / 2 : null, s: a.s, bend: 1 - (a.tx * b.tx + a.tz * b.tz) }); i = j; }
  return out;
}
