// 步行武器：數值、第一人稱模型（含雙手）與圖示。模型單位是公分，+z 槍口、+y 上、+x 左；輸出時縮成公尺。
import * as THREE from 'three';
import { Soup, pack } from './carmesh.js';
import { ext, tri, quad, sub, cross, dot, unit } from './extrude.js';
export const G = { METAL: 40, POLY: 41, GLOW: 42, GLOVE: 43, CHROME: 44, SCREEN: 45, BORE: 46, PAINT: 47 }; // 著色在 CAR_FRAG 的 gunS()

/** dmg 每發（1 = 一台普通警車）、cd 射擊間隔、spread 散布（弧度）、kick 上揚、back 後退（公尺）、aim 瞄準時視野、sight 準星高（公分） */
export const FOOT = [
  { id: 'pistol', name: '夜鴞', type: '手槍', mag: 14, cd: 0.13, hold: 0.24, dmg: 0.11, n: 1, spread: 0.007, bloom: 0.006, kick: 0.03, back: 0.035, reload: 1.35, aim: 52, sight: 6.55, col: [0.95, 0.72, 0.02], snd: 'pistol', shake: 0.25, at: [-0.105, -0.125, 0.4] },
  { id: 'smg', name: '蜂群', type: '衝鋒槍', mag: 36, cd: 0.075, dmg: 0.052, n: 1, spread: 0.014, bloom: 0.0045, kick: 0.011, back: 0.017, reload: 1.7, aim: 48, sight: 10.05, col: [0.02, 0.75, 0.85], snd: 'smg', shake: 0.16, at: [-0.115, -0.145, 0.43] },
  { id: 'shotgun', name: '碎浪', type: '霰彈槍', mag: 6, cd: 0.82, dmg: 0.062, n: 9, spread: 0.042, bloom: 0, kick: 0.085, back: 0.085, reload: 2.1, aim: 56, sight: 7.6, col: [0.9, 0.06, 0.08], snd: 'shotgun', shake: 0.8, at: [-0.115, -0.15, 0.47] },
  { id: 'rail', name: '雷針', type: '電磁步槍', mag: 4, cd: 1.05, dmg: 0.8, n: 1, spread: 0.02, bloom: 0, kick: 0.06, back: 0.07, reload: 2.2, aim: 24, sight: 11, col: [0.35, 0.3, 1], snd: 'rifle', beam: true, shake: 0.7, at: [-0.12, -0.155, 0.47] },
  { id: 'fist', name: '拳頭', type: '近身', melee: true, mag: 1, cd: 0.3, dmg: 0.12, n: 1, spread: 0.004, bloom: 0, kick: 0, back: 0, reload: 1, aim: 82, sight: 0, col: [0.95, 0.72, 0.02], shake: 0, at: [0, 0, 0] }, // 模型與出招在 fists.js
  { id: 'loot', name: '鏽鉤', type: '撿來的步槍', take: true, mag: 60, cd: 0.108, dmg: 0.088, n: 1, spread: 0.011, bloom: 0.0055, kick: 0.017, back: 0.026, reload: 1, aim: 46, sight: 9.85, col: [0.95, 0.09, 0.05], snd: 'mg', shake: 0.24, at: [-0.115, -0.15, 0.45] }, // 守衛掉的槍：不能換彈，打完就丟；mag 是最多能帶幾發
];
export const LOOT = FOOT.findIndex((w) => w.take);
/** 車載：由車頂砲塔發射，靠熱量限制 */
export const CAR = [
  { id: 'mg', name: '雙管機槍', cd: 0.085, dmg: 0.062, n: 1, spread: 0.008, heat: 0.024, snd: 'mg', shake: 0.14, col: [1, 0.55, 0.12] },
  { id: 'cannon', name: '電磁砲', cd: 1.1, dmg: 0.62, n: 1, spread: 0.002, heat: 0.3, snd: 'rifle', beam: true, shake: 0.6, col: [0.35, 0.3, 1] },
];

/** 面朝外：法線與 out 反向時翻轉 */
/** 側面輪廓 [[z, y]…] 往左右擠出，邊緣倒角 */
/** 兩端圓頭、可漸縮的管子 */
export function tube(S, a, b, ra, rb, m, n = 12) {
  const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), R = []; for (const [p, r, e] of [[a, ra, -1], [b, rb, 1]]) { const L = [90, 60, 30, 0].map((g) => { const q = g * Math.PI / 180, c = Math.cos(q) * r, h = Math.sin(q) * r * e; return Array.from({ length: n }, (_, i) => { const t = i / n * 6.28319, x = Math.cos(t) * c, y = Math.sin(t) * c; return [0, 1, 2].map((k) => p[k] + d[k] * h + u[k] * x + v[k] * y); }); }); R.push(...(e < 0 ? L : L.reverse())); }
  const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, A = R[i][j], C = R[i + 1][k]; quad(S, A, R[i][k], C, R[i + 1][j], m, sub(A.map((q, w) => (q + C[w]) / 2), mid)); }
}
const chain = (S, P, r, m, joint) => { for (let i = 0; i < P.length - 1; i++) { tube(S, P[i], P[i + 1], r * (1 - i * 0.06), r * (0.94 - i * 0.06), m, 10); if (joint && i) tube(S, [P[i][0] - 0.02, P[i][1], P[i][2]], [P[i][0] + 0.02, P[i][1], P[i][2]], r * 1.1, r * 1.1, G.CHROME, 10); } };
/** 圓柱（沿 z）：槍管、瞄具 */
const cyl = (S, x, y, z0, z1, r, m, cap = m, n = 20) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], p = (q, z) => [x + q[0] * r, y + q[1] * r, z]; quad(S, p(A, z0), p(B, z0), p(B, z1), p(A, z1), m, [A[0], A[1], 0]); tri(S, [x, y, z1], p(A, z1), p(B, z1), cap, [0, 0, 1]); tri(S, [x, y, z0], p(A, z0), p(B, z0), cap, [0, 0, -1]); } };
/** 空心圓管：瞄準鏡，看得穿 */
const ring = (S, x, y, z0, z1, r, t, m, n = 28) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, p = (g, k, z) => [x + Math.cos(g) * k, y + Math.sin(g) * k, z], o = [Math.cos(a), Math.sin(a), 0], q = r - t; quad(S, p(a, r, z0), p(b, r, z0), p(b, r, z1), p(a, r, z1), m, o); quad(S, p(a, q, z0), p(b, q, z0), p(b, q, z1), p(a, q, z1), G.BORE, [-o[0], -o[1], 0]); for (const [z, s] of [[z0, -1], [z1, 1]]) quad(S, p(a, r, z), p(b, r, z), p(b, q, z), p(a, q, z), m, [0, 0, s]); } };
const box = (S, x, y, z, hx, hy, hz, m) => S.box(x, y, z, hx, hy, hz, m), both = (S, x, y, z, hx, hy, hz, m) => { box(S, x, y, z, hx, hy, hz, m); box(S, -x, y, z, hx, hy, hz, m); };

const GRIP = [[1, 1.4], [-4.1, 2.2], [-4.6, 0.6], [-6.5, -8.4], [-2.1, -8.8], [-0.6, -3.2], [0.4, -1]];
function grip(S) { ext(S, GRIP, 1.5, 0.55, G.POLY); both(S, 1.5, -1.2, -2.4, 0.03, 0.35, 0.35, G.CHROME); chain(S, [[0, 1, 1], [0, -1.5, 1.6], [0, -2, 4.4], [0, -0.6, 5.7], [0, 1.4, 6]], 0.36, G.POLY); chain(S, [[0, 1.4, 2.9], [0, -0.1, 2.7], [0, -1.1, 3.2]], 0.3, G.CHROME); }
/** 右手：握住握把，食指在扳機上；義體關節是金屬 */
function handR(S) {
  const g = G.GLOVE; tube(S, [-1.7, -1.2, -6], [-1.6, -6.6, -7.6], 2.1, 2.2, g); tube(S, [-2, -0.8, -4.4], [-2, -6.6, -5.8], 1.3, 1.35, g); tube(S, [-1.4, -5.2, -7.6], [-4.6, -11.5, -17], 2.7, 3.1, g, 16); tube(S, [-4.6, -11.5, -17], [-10, -21, -36], 3.6, 5, G.POLY, 18);
  for (const [f, r] of [[0.18, 3.5], [0.24, 3.42]]) tube(S, [-1.4 - 3.2 * f, -5.2 - 6.3 * f, -7.6 - 9.4 * f], [-1.4 - 3.2 * (f + 0.03), -5.2 - 6.3 * (f + 0.03), -7.6 - 9.4 * (f + 0.03)], r - 0.5, r - 0.5, f < 0.2 ? G.CHROME : G.GLOW, 16);
  chain(S, [[-2.5, -0.5, -4.6], [-2.5, 0.2, -0.6], [-2, -0.3, 2.2], [-0.4, -0.5, 3.4]], 0.86, g, true); // 食指
  for (let i = 0; i < 3; i++) { const y = -2.3 - i * 1.85, z = y * 0.24; chain(S, [[-2.7, y + 0.3, -4 + z], [-2.7, y, -0.4 + z], [-0.2, y - 0.1, 1.3 + z], [2.2, y - 0.1, 0.2 + z], [2.5, y, -1.6 + z]], 0.9 - i * 0.05, g, true); }
  chain(S, [[-0.6, 0.6, -6.2], [1.5, 1.4, -4.6], [2.3, 1.7, -1.6], [2.2, 1.7, 0.6]], 0.92, g, true); // 拇指
}
/** 左手：wrap 包住右手（手槍）；否則從下方托住護木，o 是掌心 */
function handL(S, wrap, o = [0, 0, 0]) {
  const g = G.GLOVE, P = (x, y, z) => [x + o[0], y + o[1], z + o[2]];
  if (wrap) { tube(S, [3.1, -2, -3.4], [2.9, -6.6, -4.2], 1.7, 1.8, g); tube(S, [3.2, -5.6, -5.4], [7.4, -11.5, -16], 2.6, 3.1, g, 16); tube(S, [7.4, -11.5, -16], [15, -20, -34], 3.6, 5, G.POLY, 18); for (let i = 0; i < 4; i++) { const y = -1.9 - i * 1.8, z = y * 0.24; chain(S, [[3.8, y, -1.8 + z], [2.6, y - 0.1, 1.9 + z], [-0.4, y - 0.2, 3 + z], [-2.8, y - 0.2, 1.9 + z]], 0.88, g, true); } chain(S, [[3.2, -0.4, -4.6], [3.1, 1, -2.2], [2.8, 1.3, 1.2], [2.6, 1.2, 3.4]], 0.9, g, true); return; }
  tube(S, P(1.1, -2, -2.6), P(0.9, -2.1, 3), 1.6, 1.6, g); tube(S, P(2.2, -1.6, -2.4), P(2, -1.7, 2.8), 1.2, 1.2, g); tube(S, P(1.4, -2.6, -3), P(5.6, -7.6, -13.5), 2.6, 3.1, g, 16); tube(S, P(5.6, -7.6, -13.5), P(15, -17, -33), 3.6, 5, G.POLY, 18);
  for (let i = 0; i < 4; i++) { const z = -2 + i * 1.85; chain(S, [P(0.8, -2.2, z), P(-1.8, -1.7, z + 0.2), P(-2.9, 0.1, z + 0.2), P(-2.4, 1.6, z + 0.1)], 0.86, g, true); } chain(S, [P(2.2, -1.4, -2), P(3, 0.2, -0.4), P(2.7, 1.7, 1.2)], 0.92, g, true);
}
const dotSight = (S, y, z) => { ext(S, [[z - 2.4, y], [z + 2.4, y], [z + 2.4, y + 0.8], [z - 2.4, y + 0.8]], 1.2, 0.2, G.POLY); const h = y + 2.5; for (const e of [-1, 1]) box(S, e * 1.55, h, z + 1.2, 0.16, 1.75, 0.9, G.POLY); box(S, 0, h + 1.85, z + 1.2, 1.7, 0.16, 0.9, G.POLY); box(S, 0, h, z + 1.2, 0.07, 0.07, 0.02, G.GLOW); };
const rail = (S, y, z0, z1) => { for (let z = z0; z < z1; z += 1) box(S, 0, y, z, 0.95, 0.22, 0.28, G.METAL); };

const BUILD = {
  pistol(p) {
    const { body: S, slide: L, mag: M } = p; grip(S); ext(S, [[-4, 1.8], [-4, 3], [16.2, 3], [16.2, 1.5], [6, 1.1], [0, 1.1]], 1.32, 0.25, G.POLY); rail(S, 1.15, 8.5, 15.5); cyl(S, 0, 4.4, 10, 17.4, 0.78, G.METAL, G.BORE); both(S, 1.33, 2.35, 11.5, 0.025, 0.13, 3.6, G.GLOW); both(S, 1.34, 2.3, 3.6, 0.05, 0.35, 0.9, G.CHROME);
    ext(L, [[-4.2, 3.05], [16.8, 3.05], [16.8, 4.9], [15.8, 5.75], [-3.4, 5.75], [-4.2, 5.1]], 1.42, 0.34, G.METAL); for (let i = 0; i < 6; i++) both(L, 1.41, 4.35, -3.2 + i * 0.62, 0.035, 0.85, 0.15, G.BORE); for (let i = 0; i < 4; i++) both(L, 1.41, 4.35, 13 + i * 0.62, 0.035, 0.7, 0.15, G.BORE); ext(L, [[4.2, 4.4], [8.2, 4.4], [8.2, 5.2], [4.2, 5.2]], 0.09, 0.02, G.BORE, -1.4); both(L, 1.43, 4.4, 10.3, 0.03, 0.42, 1.6, G.PAINT); both(L, 0.62, 6.05, -2.9, 0.3, 0.32, 0.35, G.POLY); both(L, 0.62, 6.15, -3.26, 0.1, 0.1, 0.02, G.GLOW); box(L, 0, 6.05, 15.2, 0.16, 0.32, 0.4, G.POLY); box(L, 0, 6.2, 14.78, 0.1, 0.1, 0.02, G.GLOW); box(L, 0, 4.4, -4.22, 0.95, 0.55, 0.02, G.SCREEN);
    ext(M, [[-6.8, -8.5], [-2, -8.9], [-1.9, -9.9], [-6.9, -9.5]], 1.45, 0.25, G.POLY); ext(M, [[-5.9, -8.4], [-2.8, -8.6], [-1.2, -1], [-4, -1]], 0.95, 0.15, G.METAL); handR(S); handL(p.hand, true); return { muzzle: [0, 4.4, 18], port: [-1.6, 4.9, 6.2], slide: 3.6 };
  },
  smg(p) {
    const { body: S, slide: L, mag: M } = p; grip(S); ext(S, [[-9, 2.6], [-9, 6.2], [-7.5, 7], [15, 7], [19, 6], [19, 2.6], [12, 1.6], [0, 1.2], [-4, 1.6]], 1.85, 0.45, G.POLY); ext(S, [[6.2, 2], [10.6, 2], [10.2, -2.6], [6.6, -2.4]], 1.7, 0.3, G.POLY); ext(S, [[14, 2], [24, 3], [24, 6], [14, 6.6]], 1.5, 0.4, G.METAL); for (let i = 0; i < 4; i++) both(S, 1.5, 4.5, 16.8 + i * 1.8, 0.06, 0.9, 0.5, G.BORE); cyl(S, 0, 4.5, 23, 27.5, 1, G.METAL, G.BORE); for (const z of [25, 26.3]) both(S, 0.95, 4.5, z, 0.12, 0.35, 0.35, G.BORE);
    both(S, 1.87, 5.4, 4, 0.03, 0.5, 4.6, G.PAINT); both(S, 1.87, 2.9, 12, 0.03, 0.14, 3.4, G.GLOW); ext(S, [[-9, 5.6], [-9, 3.4], [-15, 2.4], [-15, 5.8]], 0.7, 0.25, G.METAL); ext(S, [[-15, 6.4], [-17, 6.4], [-16.6, -2.6], [-14.8, -2.6]], 1.4, 0.4, G.POLY); rail(S, 7.2, -5, 14); dotSight(S, 7.4, 1); box(S, 0, 5.2, -9.04, 1, 0.6, 0.02, G.SCREEN); ext(S, [[2, 4.6], [7, 4.6], [7, 6], [2, 6]], 0.08, 0.02, G.BORE, -1.84);
    box(L, 2, 6, 10, 0.6, 0.35, 0.5, G.CHROME); ext(M, [[7, -1], [10, -1], [10.6, -9], [12.4, -16.6], [9.2, -17.4], [7.6, -9.6]], 1.1, 0.25, G.METAL); ext(M, [[9.1, -17], [12.7, -16.2], [12.9, -17.4], [9.1, -18.3]], 1.35, 0.2, G.POLY); for (let i = 0; i < 4; i++) both(M, 1.11, -8.5 - i * 1.7, 9 + i * 0.35, 0.02, 0.4, 0.75, G.BORE); handR(S); handL(p.hand, false, [0, 2, 18]); return { muzzle: [0, 4.5, 28], port: [-2, 5.3, 4.5], slide: 5 };
  },
  loot(p) { // 守衛的步槍：短護木、長槍管、彎彈匣，補過漆又磨掉的舊貨
    const { body: S, slide: L, mag: M } = p; grip(S); ext(S, [[-8, 1.8], [-8.6, 5.6], [-7, 6.6], [13, 6.6], [13, 1.8], [10, 1], [0, 1.2], [-3.6, 1.6]], 1.7, 0.4, G.METAL); ext(S, [[-8, 5.8], [-8, 3.6], [-21, 2.6], [-21, 5.4]], 0.9, 0.3, G.METAL); ext(S, [[-20, 6], [-23, 5.8], [-23, -4.6], [-20.6, -4.2], [-18.6, 2]], 1.5, 0.45, G.POLY); ext(S, [[13, 2], [29, 2.6], [29, 6.2], [13, 6.5]], 1.75, 0.5, G.POLY); for (let i = 0; i < 5; i++) both(S, 1.75, 4.5, 15.4 + i * 2.8, 0.05, 0.7, 0.8, G.BORE);
    cyl(S, 0, 4.5, 28, 42, 0.8, G.METAL, G.BORE); cyl(S, 0, 4.5, 40.5, 46, 1.25, G.METAL, G.BORE); for (const z of [41.8, 43.2, 44.6]) both(S, 1.2, 4.5, z, 0.1, 0.4, 0.4, G.BORE); ext(S, [[30, 5], [32, 5], [31.6, 8.6], [30.6, 8.6]], 0.35, 0.1, G.METAL); both(S, 1.72, 5.4, 2.6, 0.03, 0.5, 4.4, G.PAINT); both(S, 1.77, 5.7, 20.5, 0.03, 0.13, 6, G.GLOW); rail(S, 6.8, -6, 12); dotSight(S, 7.2, 2); box(S, 0, 4.6, -8.64, 0.9, 0.55, 0.02, G.SCREEN); ext(S, [[2, 4], [7.6, 4], [7.6, 5.6], [2, 5.6]], 0.08, 0.02, G.BORE, -1.7);
    box(L, -2.2, 4.8, 8, 0.6, 0.3, 0.45, G.CHROME); ext(M, [[6.4, 1.6], [11, 1.6], [12, -5], [15, -12.6], [10.6, -14.2], [7.6, -6.4]], 1.05, 0.25, G.METAL); for (let i = 0; i < 4; i++) both(M, 1.06, -2.5 - i * 2.5, 9.2 + i * 0.85, 0.02, 0.35, 1.3, G.BORE); handR(S); handL(p.hand, false, [0, 1.8, 21]); return { muzzle: [0, 4.5, 46.5], port: [-2, 4.9, 5], slide: 4.5 };
  },
  shotgun(p) {
    const { body: S, slide: L, mag: M } = p; grip(S); ext(S, [[-7, 2], [-8.6, 5.4], [-7.4, 6.4], [13, 6.4], [13, 1.6], [0, 1.2], [-3.4, 1.6]], 1.9, 0.5, G.METAL); ext(S, [[-7, 5.8], [-7, 2.2], [-14, -0.6], [-21, -2.6], [-21, 4.9]], 1.7, 0.55, G.POLY); cyl(S, 0, 5, 12, 44, 1.15, G.METAL, G.BORE, 24); cyl(S, 0, 2.4, 12, 38, 1.05, G.METAL, G.CHROME); ext(S, [[36, 1.2], [38, 1.2], [38, 6], [36, 6]], 1.35, 0.3, G.POLY); cyl(S, 0, 5, 41, 46, 1.5, G.POLY, G.BORE); for (let i = 0; i < 3; i++) both(S, 1.45, 5, 42.2 + i * 1.2, 0.1, 0.5, 0.35, G.BORE);
    ext(S, [[13, 6.4], [36, 6.3], [36, 6.6], [13, 6.8]], 0.5, 0.08, G.POLY); both(S, 1.92, 4.6, 1, 0.03, 0.55, 5, G.PAINT); both(S, 1.92, 2.7, 6, 0.03, 0.13, 4, G.GLOW); ext(S, [[2.6, 3.4], [9, 3.4], [9, 5.4], [2.6, 5.4]], 0.08, 0.02, G.BORE, -1.9); for (let i = 0; i < 5; i++) { cyl(S, 2.7, 3.6, -4 + i * 2.3, -2.2 + i * 2.3, 0.88, G.PAINT, G.CHROME, 12); } box(S, 0, 7, 43, 0.14, 0.75, 0.3, G.GLOW); both(S, 0.7, 7.3, -5, 0.28, 0.5, 0.4, G.POLY); for (const [y, z] of [[2.3, -2], [2.3, 10.5], [5.4, -5]]) both(S, 1.91, y, z, 0.04, 0.28, 0.28, G.CHROME); ext(S, [[-7.2, 6.3], [12, 6.3], [12, 6.75], [-6.8, 6.75]], 0.75, 0.12, G.POLY); rail(S, 6.85, -2, 11); for (const z of [18, 33.5]) cyl(S, 0, 5, z, z + 1, 1.35, G.CHROME); ext(S, [[-20.8, -2.8], [-22, -2.9], [-22, 5.1], [-20.8, 5.1]], 1.75, 0.3, G.POLY);
    ext(L, [[20, 0.6], [32, 0.9], [32, 3.8], [31, 4.2], [20, 4.2]], 1.95, 0.55, G.POLY); for (let i = 0; i < 6; i++) both(L, 1.95, 2.3, 21.5 + i * 1.7, 0.05, 1.1, 0.35, G.BORE); box(M, 0, -30, 0, 0.01, 0.01, 0.01, G.BORE); handR(S); handL(p.hand, false, [0, 1.6, 25.5]); return { muzzle: [0, 5, 47], port: [-2, 4.6, 6], slide: 8, pump: true };
  },
  rail(p) {
    const { body: S, slide: L, mag: M } = p; grip(S); ext(S, [[-10, 1.6], [-11, 6], [-8, 7.4], [16, 7.4], [22, 6.4], [22, 1.8], [12, 0.8], [0, 1.2]], 2.1, 0.6, G.POLY); ext(S, [[-10, 6], [-10, 2], [-15, 0], [-20.5, -3], [-21, 5.4]], 1.6, 0.5, G.POLY); for (const y of [5.9, 2.7]) ext(S, [[20, y - 0.9], [50, y - 0.6], [53, y], [50, y + 0.7], [20, y + 0.9]], 1.05, 0.3, G.METAL); box(S, 0, 4.3, 36, 0.22, 0.42, 15, G.GLOW); for (let i = 0; i < 5; i++) ext(S, [[25 + i * 5, 1.6], [26.8 + i * 5, 1.6], [26.8 + i * 5, 7], [25 + i * 5, 7]], 1.4, 0.3, G.CHROME);
    both(S, 2.12, 5.2, 4, 0.03, 0.5, 7, G.PAINT); both(S, 2.12, 2.6, 13, 0.03, 0.15, 6, G.GLOW); rail(S, 7.6, -4, 14); for (const z of [0, 8]) ext(S, [[z, 7.6], [z + 1.6, 7.6], [z + 1.6, 10], [z, 10]], 1, 0.2, G.POLY); ring(S, 0, 11, -3, 12, 2.1, 0.18, G.POLY); ring(S, 0, 11, 11, 15, 2.6, 0.25, G.METAL); ring(S, 0, 11, -5.5, -3, 2.45, 0.22, G.METAL); cyl(S, 0, 13.3, 3, 5, 0.7, G.METAL, G.CHROME, 14); for (const e of [-1, 1]) { box(S, e * 0.75, 11, 12, 0.5, 0.025, 0.02, G.GLOW); box(S, 0, 11 + e * 0.75, 12, 0.025, 0.5, 0.02, G.GLOW); } box(S, 0, 11, 12, 0.035, 0.035, 0.02, G.GLOW); box(S, 1.6, 5.2, -11, 0.01, 0.01, 0.01, G.BORE); box(S, 0, 4.6, -10.72, 1, 0.6, 0.02, G.SCREEN);
    box(L, -2.5, 5.6, 3, 0.7, 0.3, 0.4, G.CHROME); ext(M, [[5, 1.4], [13, 1.4], [12.4, -5.6], [6, -5.6]], 1.6, 0.4, G.METAL); both(M, 1.62, -2, 9.2, 0.03, 1.6, 0.5, G.GLOW); handR(S); handL(p.hand, false, [0, 1.2, 23]); return { muzzle: [0, 4.3, 54], port: [-2.3, 5, 4], slide: 4 };
  },
};
/** 建出 { body, slide, mag, hand, muzzle, port, slide 行程, pump }，座標已換成公尺 */
export function buildGun(id) {
  const p = { body: new Soup(), slide: new Soup(), mag: new Soup(), hand: new Soup() }, i = BUILD[id](p), out = { info: { ...i, muzzle: i.muzzle.map((v) => v / 100), port: i.port.map((v) => v / 100), slide: i.slide / 100 } };
  for (const k in p) { const g = pack(p[k]); for (let j = 0; j < g.pos.length; j++) g.pos[j] /= 100; out[k] = g; } return out;
}
/** 介面用的側面剪影 */
const ICON = {
  fist: 'M14 8h7v9h-7zM23 6h7v11h-7zM32 7h7v10h-7zM41 9h6v9h-6zM12 19h26l3 5-4 3H22v2h18l8-5v-4h2v9l-8 5H18l-6-6z',
  pistol: 'M8 9h40v8H28l-2 4h-6l4 13H12L8 18z', loot: 'M2 11h6l10 2 3-4h10V5h8v4h9v2h14v3H48v3H34l5 12-7 2-5-14h-4l3 11h-7l-3-10-14 5z', smg: 'M4 12l10-2V7h34v4h12v4H44l-6 3v14h-6V19h-6l4 12h-8l-4-12H14L4 20z', shotgun: 'M2 14l16-5h16v2h28v3H34v4H22l3 9h-7l-5-9-11 5z', rail: 'M2 14l14-5h4V4h16v5h26v2H38v3h24v2H36v5h-6v5h-5v-5l3 9h-7l-5-9-14 4z',
  mg: 'M20 22h20v8H20zM22 10h16v12H22zM38 11h24v3H38zM38 17h24v3H38z', cannon: 'M20 22h20v8H20zM18 8h22v14H18zM40 9h22v2H40zM40 18h22v2H40zM42 13h18v3H42z',
};
export const icon = (id) => `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="${ICON[id]}" fill="currentColor"/></svg>`;
