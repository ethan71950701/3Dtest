// 車內視角：座艙只在這個視角畫。座標以「車身中線、眼睛高度與前後位置」為原點，+x 是左、+z 是前。
import { Soup, pack, M, TYPES } from './carmesh.js';
import { HS } from './damage.js';
export const C = { DASH: 36, TRIM: 37, MIRROR: 38, STRIP: 39 };
/** 眼睛位置 [左右, 高度, 前後] */
export const seat = (t) => { const e = TYPES[t].eye || [1.2, 0.6]; if (TYPES[t].bike) return [0, ...e]; return [Math.min(0.36, HS[t][0] - 0.55), e[0], e[1] - 0.65]; };
export const WHEEL = [0, -0.405, 0.46]; // 方向盤中心（相對眼睛）
const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
function bar(S, a, b, w, d, m) { // 兩點之間的方柱（A 柱、C 柱）
  const c = [[-w, -d], [w, -d], [w, d], [-w, d]]; for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], v = (o, e) => [o[0] + e[0], o[1], o[2] + e[1]]; S.quad(v(a, p), v(a, q), v(b, q), v(b, p), m); } }
/** 後照鏡：法線取視線與「往正後方」的中間，鏡子裡才真的是後方 */
function mirror(S, ex, p, hw, hh, out) {
  const d = norm([p[0] - ex, p[1], p[2]]), o = norm(out), n = norm(o.map((v, i) => v - d[i])), u = norm([n[2], 0, -n[0]]), v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const at = (a, b, e) => p.map((q, i) => q + u[i] * a + v[i] * b + n[i] * e), face = (a, b, e, m) => S.quad(at(-a, -b, e), at(a, -b, e), at(a, b, e), at(-a, b, e), m); face(hw + 0.012, hh + 0.012, -0.004, C.TRIM); face(hw, hh, 0, C.MIRROR); }

export function buildCabin(t, full) {
  const [ex, ey, ez] = seat(t), w = HS[t][0] - 0.2, S = new Soup(), T = C.TRIM;
  // 儀表台：低而平，不擋路面；上緣一條燈
  S.box(0, -0.5, 0.78, w, 0.16, 0.16, T, { taper: 0.92 }); S.box(0, -0.335, 0.9, w * 0.98, 0.012, 0.14, T, { rx: -0.06 }); S.box(0, -0.352, 0.628, w * 0.9, 0.004, 0.004, C.STRIP); S.box(0, -0.62, 0.55, 0.11, 0.09, 0.5, T); S.box(0, -0.525, 0.4, 0.06, 0.006, 0.2, M.RIM);
  S.box(ex, -0.262, 0.7, 0.165, 0.058, 0.014, T); S.box(ex, -0.262, 0.684, 0.155, 0.048, 0.002, C.DASH); S.box(ex, -0.33, 0.72, 0.05, 0.02, 0.03, T); S.box(ex - 0.36, -0.36, 0.63, 0.13, 0.062, 0.012, T, { rx: 0.25 }); S.box(ex - 0.36, -0.36, 0.614, 0.12, 0.052, 0.002, C.DASH, { rx: 0.25 });
  for (const s of [1, -1]) {
    bar(S, [s * w, -0.34, 0.98], [s * w * 0.76, 0.2, 0.24], 0.017, 0.026, T); bar(S, [s * w * 0.98, -0.34, -1.25], [s * w * 0.74, 0.2, -0.7], 0.05, 0.07, T);
    S.box(s * w, -0.44, -0.1, 0.045, 0.13, 1.1, T); S.box(s * (w - 0.05), -0.315, 0.2, 0.003, 0.003, 0.5, C.STRIP); S.box(s * w * 0.76, 0.2, -0.25, 0.03, 0.022, 0.5, T); bar(S, [s * w * 0.97, -0.34, -0.42], [s * w * 0.76, 0.2, -0.36], 0.018, 0.045, T);
    S.box(s * 0.36, -0.42, -0.4, 0.21, 0.27, 0.06, T, { rx: -0.14, taper: 0.85 }); S.box(s * 0.36, -0.06, -0.45, 0.1, 0.07, 0.04, T);
    mirror(S, ex, [s * (w + 0.13), -0.235, 0.66], 0.085, 0.052, [s * 0.1, 0, -1]); }
  S.box(0, 0.215, 0.2, w * 0.78, 0.016, 0.05, T); S.box(0, 0.225, -0.27, w * 0.77, 0.01, 0.48, T); S.box(0, -0.4, -0.95, w, 0.06, 0.4, T); mirror(S, ex, [0, 0.15, 0.46], 0.1, 0.027, [0, -0.02, -1]); S.box(0, 0.2, 0.47, 0.007, 0.03, 0.007, T);
  // 方向盤：原點在中心，平面朝向駕駛
  const Q = new Soup(), R = 0.158, n = 40; for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) { const v = (a, b) => { const A = a / n * 6.28319, B = b / 8 * 6.28319, r = R + Math.cos(B) * 0.0125, y = Math.sin(A) * r; return [Math.cos(A) * r, Math.max(y, -0.128 + Math.cos(B) * 0.004), Math.sin(B) * 0.0125]; }; Q.quad(v(i, k), v(i + 1, k), v(i + 1, k + 1), v(i, k + 1), T); }
  Q.box(0, 0, 0.012, 0.045, 0.034, 0.012, T, { taper: 0.9 }); Q.box(0.095, 0, 0.006, 0.055, 0.012, 0.005, M.RIM, { mirror: true }); Q.box(0, -0.08, 0.006, 0.011, 0.05, 0.005, M.RIM); Q.box(0, 0, -0.002, 0.016, 0.004, 0.002, C.STRIP); Q.box(0, R, -0.011, 0.014, 0.006, 0.004, C.STRIP);
  // 車身：只留擋風玻璃前的引擎蓋與車尾，玻璃與車頂都不要
  const cut = ez + 0.86, back = ez - 1.3, P = full.pos, keep = []; for (let i = 0; i < full.mat.length; i += 3) { const o = i * 3, z = [P[o + 2], P[o + 5], P[o + 8]]; if (full.mat[i] % 100 === M.GLASS && TYPES[t].glass && Math.max(P[o + 1], P[o + 4], P[o + 7]) < ey - 0.17 && Math.min(...z) > cut) { keep.push(i); continue; } /* 玻璃引擎蓋要留著 */ if ([M.GLASS, M.HEAD, M.GLOW, M.RIM, M.SPOKE].includes(full.mat[i] % 100)) continue; if (full.mat[i] % 100 === M.BLACK && Math.min(Math.abs(P[o]), Math.abs(P[o + 3]), Math.abs(P[o + 6])) > 0.42) continue; /* 輪拱內側 */ const top = Math.max(P[o + 1], P[o + 4], P[o + 7]); if (top < (full.mat[i] % 100 === M.PAINT ? ey - 0.07 : ey - 0.2) && (Math.min(...z) > cut || Math.max(...z) < back)) keep.push(i); }
  const hood = { pos: new Float32Array(keep.length * 9), normal: new Float32Array(keep.length * 9), mat: new Float32Array(keep.length * 3) }; keep.forEach((i, k) => { hood.pos.set(P.subarray(i * 3, i * 3 + 9), k * 9); hood.normal.set(full.normal.subarray(i * 3, i * 3 + 9), k * 9); hood.mat.set(full.mat.subarray(i, i + 3), k * 3); });
  // 儀表台前緣到引擎蓋之間補一片黑色飾板，沿著這台車引擎蓋的高度走；不然坐得低的車會從縫裡看進車頭內部
  { const H = hood.pos, n = 24, X = Array.from({ length: n + 1 }, (_, i) => (i / n * 2 - 1) * (w + 0.16)), Y = X.map((x) => { let h = -1; for (let o = 0; o < H.length; o += 3) if (H[o + 2] > cut - 0.01 && H[o + 2] < cut + 0.16 && Math.abs(H[o] - x) < 0.09) h = Math.max(h, H[o + 1]); return h < 0 ? null : Math.min(h - ey - 0.012, -0.08); });
    for (let k = 0; k < 2; k++) { const o = Y.slice(); for (let i = 0; i <= n; i++) if (o[i] !== null) Y[i] = Math.min(o[i], o[i - 1] ?? o[i], o[i + 1] ?? o[i]); } // 取附近最低的，葉子板隆起處才不會出現一階一階的
    for (let i = 0; i < n; i++) if (Y[i] !== null && Y[i + 1] !== null) S.quad([X[i], -0.4, 0.98], [X[i + 1], -0.4, 0.98], [X[i + 1], Y[i + 1], cut - ez + 0.03], [X[i], Y[i], cut - ez + 0.03], T); }
  return { seat: [ex, ey, ez], room: pack(S), wheel: pack(Q), hood };
}
/** 3×4 矩陣（列優先）相乘 */
export function mul(a, b, o = new Float32Array(12)) { for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) o[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0); return o; }
export function wheelM(s, turn) { const c = Math.cos(turn), q = Math.sin(turn), t = 0.38, u = Math.cos(t), v = Math.sin(t); return [c, -q, 0, s[0] + WHEEL[0], u * q, u * c, -v, s[1] + WHEEL[1], v * q, v * c, u, s[2] + WHEEL[2]]; }
