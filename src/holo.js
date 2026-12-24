// 巨型全息投影：飄在路口上空的舞者與成對錦鯉。舞者用平滑混合的距離場塑形，再以 surface nets 轉成網格。
const { hypot, min, max, sqrt, sin, cos, PI, abs } = Math;
const COL = { cyan: [0.02, 0.7, 0.95], pink: [1, 0.05, 0.32], violet: [0.42, 0.1, 1], gold: [1, 0.42, 0.05], mint: [0.04, 0.95, 0.5] };
const MIX = [['pink', 'cyan'], ['cyan', 'violet'], ['gold', 'pink'], ['violet', 'pink'], ['mint', 'cyan']];
export const HOLO_S = 23; // 舞者每單位幾公尺（身高約 1.9 單位）

/** 選路口：上空要淨空、彼此拉開距離 */
export function placeHolos(prims, P, halfW, N) {
  const tall = prims.filter((p) => p.y + p.hy > 9.2), out = [], cand = [];
  for (let i = -N + 2; i <= N - 2; i++) for (let j = -N + 2; j <= N - 2; j++) cand.push([i, j, (halfW(i) + halfW(j) > 20 ? 0 : 3) + hypot(i, j - 1) * 0.25]);
  cand.sort((a, b) => a[2] - b[2]);
  for (const [i, j] of cand) { const x = i * P, z = j * P; if (out.some((h) => hypot(h.x - x, h.z - z) < 330)) continue;
    if (tall.some((p) => { const s = abs(sin(p.yaw || 0)), c = abs(cos(p.yaw || 0)); return abs(p.x - x) < 15 + c * p.hx + s * p.hz && abs(p.z - z) < 15 + s * p.hx + c * p.hz; })) continue;
    const n = out.length, m = MIX[n % MIX.length]; out.push({ kind: n % 3 === 2 ? 'koi' : 'dancer', x, z, y: n % 3 === 2 ? 24 : 15.5, a: COL[m[0]], b: COL[m[1]], seed: n * 1.7, tile: 28 + (n * 5) % 16 }); }
  return out;
}

const cap = (x, y, z, a, b, r0, r1) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz))); return hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - r0 - (r1 - r0) * t; };
const ell = (x, y, z, c, r) => { const X = x - c[0], Y = y - c[1], Z = z - c[2], k = hypot(X / r[0], Y / r[1], Z / r[2]), q = hypot(X / (r[0] * r[0]), Y / (r[1] * r[1]), Z / (r[2] * r[2])); return q < 1e-6 ? -min(...r) : k * (k - 1) / q; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
function body(x, y, z) {
  let d = ell(x, y, z, [0, 1.27, 0], [0.135, 0.17, 0.09]); d = smin(d, ell(x, y, z, [0, 1.26, 0.045], [0.12, 0.075, 0.075]), 0.05); d = smin(d, ell(x, y, z, [0, 1.07, 0], [0.092, 0.16, 0.072]), 0.08); d = smin(d, ell(x, y, z, [0.012, 0.93, 0], [0.142, 0.12, 0.105]), 0.08);
  d = smin(d, cap(x, y, z, [0, 1.4, -0.005], [0.005, 1.55, 0.012], 0.042, 0.036), 0.05); d = smin(d, cap(x, y, z, [-0.15, 1.385, 0], [0.15, 1.395, 0], 0.045, 0.045), 0.05);
  let h = ell(x, y, z, [0.01, 1.635, 0.02], [0.074, 0.106, 0.09]); h = smin(h, cap(x, y, z, [0.01, 1.56, 0.07], [0.01, 1.6, 0.085], 0.022, 0.03), 0.05); // 頭與下巴
  let w = ell(x, y, z, [0.01, 1.665, -0.02], [0.092, 0.105, 0.1]); w = max(w, -(ell(x, y, z, [0.01, 1.61, 0.115], [0.07, 0.1, 0.085]))); w = smin(w, ell(x, y, z, [0.01, 1.79, -0.05], [0.06, 0.052, 0.06]), 0.02); w = smin(w, cap(x, y, z, [0.01, 1.74, -0.1], [-0.16, 1.34, -0.24], 0.05, 0.034), 0.04); w = smin(w, cap(x, y, z, [-0.16, 1.34, -0.24], [-0.42, 1.08, -0.3], 0.034, 0.006), 0.05); // 髮髻與飄起的長馬尾
  d = min(smin(d, h, 0.025), w);
  const arm = (s, e, u) => { let q = cap(x, y, z, s, e, 0.041, 0.031); q = smin(q, cap(x, y, z, e, u, 0.031, 0.02), 0.03); const f = [u[0] + (u[0] - e[0]) * 0.34, u[1] + (u[1] - e[1]) * 0.34, u[2] + (u[2] - e[2]) * 0.34]; return smin(q, cap(x, y, z, u, f, 0.024, 0.008), 0.025); };
  d = smin(d, arm([0.155, 1.385, 0], [0.33, 1.58, 0.03], [0.2, 1.8, 0.07]), 0.045); d = smin(d, arm([-0.155, 1.375, 0], [-0.38, 1.26, 0.06], [-0.6, 1.4, 0.12]), 0.045);
  const leg = (a, k, f, t) => { let q = cap(x, y, z, a, k, 0.078, 0.046); q = smin(q, cap(x, y, z, k, f, 0.046, 0.024), 0.04); return smin(q, cap(x, y, z, f, t, 0.026, 0.012), 0.03); };
  d = smin(d, leg([0.07, 0.86, 0], [0.085, 0.46, 0.05], [0.04, 0.09, 0], [0.06, 0.0, 0.07]), 0.05); d = smin(d, leg([-0.07, 0.86, 0], [-0.2, 0.52, 0.1], [-0.34, 0.24, -0.14], [-0.4, 0.13, -0.16]), 0.05);
  // 開展的短裙：薄殼加波浪裙褶
  const a = Math.atan2(z, x), v = max(0, min(1, (1.0 - y) / 0.44)), R = 0.1 + 0.27 * v ** 1.25 + sin(a * 9 + v * 2) * 0.028 * v, s = max(abs(hypot(x - 0.012, z) - R) * 0.8 - 0.011, y - 1.0, 0.56 + 0.04 * sin(a * 2 + 1) - y); return smin(d, s, 0.02);
}
/** 表面網（naive surface nets） */
function nets(f, lo, hi, s) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / s) + 1), [X, Y, Z] = n, F = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z).fill(-1), p = [], q = [], at = (i, j, k) => (k * Y + j) * X + i, E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let K = 0; K < Z; K += 6) for (let J = 0; J < Y; J += 6) for (let I = 0; I < X; I += 6) { // 6³ 一塊，離表面遠的整塊跳過
    const m = f(lo[0] + (I + 2.5) * s, lo[1] + (J + 2.5) * s, lo[2] + (K + 2.5) * s), far = abs(m) > s * 9; for (let k = K; k < min(Z, K + 6); k++) for (let j = J; j < min(Y, J + 6); j++) for (let i = I; i < min(X, I + 6); i++) F[at(i, j, k)] = far ? m : f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s); }
  const g = new Float32Array(8); for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { let m = 0; for (let c = 0; c < 8; c++) { g[c] = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (g[c] < 0) m |= 1 << c; } if (!m || m === 255) continue; let x = 0, y = 0, z = 0, e = 0; for (const [a, b] of E) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; e++; } id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (i + x / e) * s, lo[1] + (j + y / e) * s, lo[2] + (k + z / e) * s); }
  const quad = (a, b, c, d, r) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; r ? q.push(a, c, b, a, d, c) : q.push(a, b, c, a, c, d); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const v = F[at(i, j, k)] < 0; if (v !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !v); if (v !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !v); if (v !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !v); }
  return { p, q };
}
/** part：0 身體、1 彩帶、2 光束、3 環繞字幕（normal.xy 當貼圖座標） */
export function dancerMesh(step = 0.0165) {
  const { p, q } = nets(body, [-0.78, -0.06, -0.42], [0.48, 1.98, 0.42], step), n = [], part = [], e = 0.004;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], a = body(x + e, y, z) - body(x - e, y, z), b = body(x, y + e, z) - body(x, y - e, z), c = body(x, y, z + e) - body(x, y, z - e), l = hypot(a, b, c) || 1; n.push(a / l, b / l, c / l); part.push(0); }
  const grid = (U, V, f, k) => { const o = p.length / 3; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const [a, b] = f(i / U, j / V); p.push(...a); n.push(...b); part.push(k); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = o + i * (V + 1) + j; q.push(a, a + V + 1, a + 1, a + 1, a + V + 1, a + V + 2); } };
  const ribbon = (s, h, w) => grid(90, 3, (t, v) => { const a = s + t * 7.2, r = 0.3 + 0.42 * sin(PI * t) + 0.08 * sin(t * 11), y = h[0] + (h[1] - h[0]) * t + 0.1 * sin(t * 9 + s); return [[cos(a) * r, y + (v - 0.5) * w * sqrt(max(0, sin(PI * min(1, t * 1.02)))), sin(a) * r], [cos(a), 0.2, sin(a)]]; }, 1);
  ribbon(0.6, [1.86, 0.25], 0.075); ribbon(3.4, [1.42, 0.5], 0.055);
  grid(40, 6, (t, v) => { const a = t * 2 * PI, r = 0.07 + 0.3 * v; return [[cos(a) * r, -0.3 + 0.42 * v, sin(a) * r], [cos(a), 1 - v, sin(a)]]; }, 2);
  grid(72, 1, (t, v) => { const a = -t * 2 * PI; return [[cos(a) * 0.5, -0.06 + 0.115 * v, sin(a) * 0.5], [t * 6, v, 0]]; }, 3);
  return { p, n, part, q };
}
/** 給光追倒影用的光球：每個投影 6 顆 [x,y,z,r] */
const BLOB = [[-0.02, 0.35, 0, 0.13], [0, 0.75, 0, 0.27], [0, 1.07, 0, 0.13], [0, 1.32, 0, 0.17], [0.01, 1.68, 0, 0.12], [0.24, 1.72, 0.05, 0.08]];
export function blobs(h, t, set) {
  if (h.kind === 'dancer') { const a = t * 0.16 + h.seed, c = cos(a), s = sin(a); BLOB.forEach(([x, y, z, r], i) => set(i, h.x + (x * c + z * s) * HOLO_S, h.y + y * HOLO_S, h.z + (z * c - x * s) * HOLO_S, r * HOLO_S)); return; }
  for (let i = 0; i < 6; i++) { const k = i < 3 ? 0 : 1, u = (i % 3 - 1) * 3.6, a = t * h.w + k * PI + u / h.R; set(i, h.x + cos(a) * h.R * h.S, h.y + (k * h.dy + sin(a * 2) * 2.5) * h.S, h.z + sin(a) * h.R * h.S, [1.3, 2, 1.5][i % 3] * h.S); }
}
