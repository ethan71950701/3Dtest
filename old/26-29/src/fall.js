// 倒地：膝蓋先軟掉、身體往後仰或往前趴、最後手腳攤開貼地。只算姿勢，每根骨頭都用相對站立姿勢的角度寫，貼地由 cast.js 的 solve 處理
const RAD = Math.PI / 360, S = Math.sin, K = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (v) => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const mul = (a, b) => [a[0] * b[3] + a[3] * b[0] + a[1] * b[2] - a[2] * b[1], a[1] * b[3] + a[3] * b[1] + a[2] * b[0] - a[0] * b[2], a[2] * b[3] + a[3] * b[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** 角度（度）：x 往前後彎、y 沿骨頭轉、z 往側邊張。人面向 +z，左手在 +x */
const rot = (x, y, z) => mul(mul([0, 0, S(z * RAD), K(z * RAD)], [S(x * RAD), 0, 0, K(x * RAD)]), [0, S(y * RAD), 0, K(y * RAD)]);
/** 姿勢：骨頭 → [x, y, z]；L_／R_ 都用左邊的寫法，右邊自動左右相反。Pelvis 只寫前後傾 */
const LAY = {
  // 膝蓋軟掉，上身縮起來
  buckleB: { Pelvis: [-26, 0, 0], Spine: [14, 0, 0], Spine1: [12, 0, 0], Neck: [16, 0, 0], L_Thigh: [-38, 8, 6], R_Thigh: [-52, 6, 5], L_Calf: [78, 0, 0], R_Calf: [88, 0, 0], L_Foot: [-14, 0, 0], R_Foot: [-10, 0, 0], L_UpperArm: [-28, 0, -26], R_UpperArm: [-18, 0, -32], L_Forearm: [-42, 0, 0], R_Forearm: [-34, 0, 0] },
  buckleF: { Pelvis: [20, 0, 0], Spine: [10, 0, 0], Spine1: [10, 0, 0], Neck: [18, 0, 0], L_Thigh: [-44, 6, 5], R_Thigh: [-30, 6, 5], L_Calf: [92, 0, 0], R_Calf: [84, 0, 0], L_Foot: [6, 0, 0], R_Foot: [12, 0, 0], L_UpperArm: [-34, 0, -24], R_UpperArm: [-20, 0, -30], L_Forearm: [-46, 0, 0], R_Forearm: [-36, 0, 0] },
  // 以下兩個用真實網格微調過，讓各部位離地都在幾公分內（測試分支 tests/logic/fall.mjs）
  // 仰躺：一手攤開、一手靠在身側，一腳微彎往外倒
  back: { Pelvis: [-90, 0, 0], Spine: [2, 0, 3], Spine1: [2, 0, 2], Neck: [-10, 34, -2], Head: [-4, 30, -4], L_Thigh: [-10, 52, 16], L_Calf: [44, 10, -1], L_Foot: [4, 4, -10], R_Thigh: [2, 58, 5], R_Calf: [2, 8, 0], R_Foot: [24, 4, 0], L_Clavicle: [-4, 4, 9], L_UpperArm: [-1, 14, 24], L_Forearm: [-10, 22, 28], R_UpperArm: [10, 12, -15], R_Forearm: [-7, 11, -9] },
  // 趴著：臉轉一側，一手舉在頭旁、一手在身側，一腳往側邊彎
  front: { Pelvis: [78, 0, 0], Spine: [10, 0, -3], Spine1: [-3, 0, 2], Neck: [28, 35, -1], Head: [4, 38, 12], L_Thigh: [-4, 56, 50], L_Calf: [31, -5, 0], L_Foot: [24, -16, -7], R_Thigh: [2, 30, 12], R_Calf: [4, 2, 0], R_Foot: [46, 0, -1], L_Clavicle: [0, -4, 3], L_UpperArm: [12, -14, 72], L_Forearm: [14, -20, 52], R_UpperArm: [0, -1, -22], R_Forearm: [8, -17, -12] },
};
/** 只動上半身的姿勢：挨打往後仰、舉起槍托、砸下來 */
Object.assign(LAY, {
  daze: { Spine: [-12, 14, 5], Spine1: [-12, 12, 4], Neck: [-14, 22, 6], Head: [-8, 16, 4], L_UpperArm: [-30, 0, 8], L_Forearm: [-50, 0, 0], R_UpperArm: [-12, 0, 6], R_Forearm: [-42, 0, 0] },
  wind: { Spine: [-6, -18, 0], Spine1: [-6, -20, 0], Neck: [4, 22, 0], R_UpperArm: [-70, 0, 22], R_Forearm: [-100, 0, 0], L_UpperArm: [-58, 0, -6], L_Forearm: [-84, 0, 0] },
  smash: { Spine: [16, 20, 0], Spine1: [14, 22, 0], Neck: [-14, -22, 0], R_UpperArm: [-78, 0, -20], R_Forearm: [-26, 0, 0], L_UpperArm: [-34, 0, -14], L_Forearm: [-88, 0, 0] },
});
/** 槍托打到人的時間（秒） */
export const BLOW = 0.5;
const FLIP = (n) => (n[1] === '_' ? (n[0] === 'L' ? 'R' : 'L') + n.slice(1) : n);
/** 某一具骨架擺成某個姿勢時，每根骨頭的區域旋轉；m＝左右相反 */
function local(C, rig, name, m) {
  const c = rig.lay ||= {}, k = name + (m ? 'm' : ''); if (c[k]) return c[k]; const out = new Map();
  for (const [n0, e] of Object.entries(LAY[name])) { const n = m ? FLIP(n0) : n0, i = C.ix[n], s = n0[0] === 'R' && n0[1] === '_' ? -1 : 1, f = s * (m ? -1 : 1), q = [...rig.inv.subarray(i * 4, i * 4 + 4)], b = [-q[0], -q[1], -q[2], q[3]], a = C.par[i], P = a < 0 ? [0, 0, 0, 1] : [...rig.inv.subarray(a * 4, a * 4 + 4)]; out.set(i, a < 0 ? [rot(...e), b] : mul(mul(P, rot(e[0], e[1] * f, e[2] * f)), b)); }
  for (let i = 1; i < C.par.length; i++) if (!out.has(i) && !/Finger/.test(C.meta.bones[i])) { const q = rig.inv, o = i * 4, a = C.par[i] * 4; out.set(i, mul([q[a], q[a + 1], q[a + 2], q[a + 3]], [-q[o], -q[o + 1], -q[o + 2], q[o + 3]])); } // 沒寫的骨頭回到站直的角度
  return (c[k] = out);
}
/** 把倒地姿勢混進 C.q、C.root。p：fallT 經過秒數、fallA 倒向（相對身體）、fallB 往後仰、fallM 左右相反 */
export function collapse(C, p) {
  const t = p.fallT, B = p.fallB, Q = C.q, turn = B ? Math.atan2(S(p.fallA + Math.PI), K(p.fallA + Math.PI)) : p.fallA;
  const put = (name, k0, h, kr = k0) => { if (kr <= 0) return; for (const [i, v] of local(C, p.rig, name, p.fallM)) { const k = i ? k0 : kr; let q = v; if (i === 0) q = mul(mul([0, S(h / 2), 0, K(h / 2)], v[0]), v[1]); const o = i * 4, s = Q[o] * q[0] + Q[o + 1] * q[1] + Q[o + 2] * q[2] + Q[o + 3] * q[3] < 0 ? -1 : 1; let l = 0; for (let e = 0; e < 4; e++) { Q[o + e] = Q[o + e] * (1 - k) + q[e] * k * s; l += Q[o + e] ** 2; } l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) Q[o + e] *= l; } };
  const up = clamp((C.root[1] - 0.45) / 0.35, 0, 1); /* 本來就蹲著的直接倒，不會先站起來 */ put(B ? 'buckleB' : 'buckleF', ease(t / 0.3) * up, turn * 0.6); const u = clamp((t - 0.16) / 0.5, 0, 1), k = u * u * (1.6 - 0.6 * u); put(B ? 'back' : 'front', k, turn, k + (1 - k) * (1 - up) * ease(t / 0.42)); /* 蹲著的先倒身體、腿再伸直 */ // 越倒越快
  const d = 0.14 * ease(t / 0.3) + 0.42 * k; C.root[0] = C.root[0] * (1 - k) + S(p.fallA) * d; C.root[2] = C.root[2] * (1 - k) + K(p.fallA) * d;
}
/** 挨打與揮槍托：疊在原本動作上。p：dz 踉蹌程度、dzT 挨打後幾秒、blow 揮擊經過秒數 */
export function brawl(C, p) {
  const Q = C.q, put = (name, k) => { if (k <= 0.004) return; const L = local(C, p.rig, name, false); for (const n in LAY[name]) { const i = C.ix[n], q = L.get(i), o = i * 4, s = Q[o] * q[0] + Q[o + 1] * q[1] + Q[o + 2] * q[2] + Q[o + 3] * q[3] < 0 ? -1 : 1; let l = 0; for (let e = 0; e < 4; e++) { Q[o + e] = Q[o + e] * (1 - k) + q[e] * k * s; l += Q[o + e] ** 2; } l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) Q[o + e] *= l; } };
  if (p.blow !== undefined) { const t = p.blow, end = 1 - ease((t - BLOW - 0.12) / 0.33); put('wind', ease(t / 0.32) * end); put('smash', clamp((t - BLOW + 0.1) / 0.1, 0, 1) * end); } put('daze', (p.dz || 0) * (0.8 + 0.2 * K(p.dzT * 9)));
}
/** 選倒下的方向：先照子彈的方向，前面有牆、欄杆或樓邊就換一邊。free(x, z) 為能不能躺；回傳世界方向 */
export function heading(x, z, a, free) {
  let best = a, bs = 1e9; for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) { let s = Math.abs(o) * 0.3; for (const r of [0.45, 0.8, 1.15, 1.5]) if (!free(x + S(a + o) * r, z + K(a + o) * r)) s += 2; if (s < bs) { bs = s; best = a + o; } } return best;
}
const LEN = 0.7, HALF = 0.03, slide = (v) => 1 - (1 - clamp(v, 0, 1)) ** 3;
/** 掉槍：a 倒向、p 倒地資料、g 倒下那一刻的槍 { x, y, z, yaw, pitch }、floor 地面高、free(x, z) 能不能放。仰躺掉在腳前，趴著掉在伸直腿的那一側，不會被身體壓住 */
export function toss(x, z, a, p, g, floor, free) {
  const s = p.fallM ? 1 : -1, L = p.fallB ? [[-0.62, 0.25 * s], [-0.62, -0.25 * s], [-0.2, 0.75], [-0.2, -0.75]] : [[-0.05, 0.75 * s], [0.4, 0.85 * s], [-0.65, 0], [-0.2, -0.85 * s]]; // [沿倒向, 往左]
  let to = null; for (const [f, l] of L) { const X = x + S(a) * f + K(a) * l, Z = z + K(a) * f - S(a) * l; if (free(X, Z)) { to = [X, Z]; break; } } to ||= [x, z];
  const h = Math.max(0, g.y - floor - HALF), up = 0.7; return { ...g, to, floor, up, land: (up + Math.sqrt(up * up + 19.6 * h)) / 9.8, spin: (p.fallM ? 1 : -1) * (0.9 + p.seed), side: p.fallM ? 1 : -1 };
}
/** 掉下去 t 秒後的位置與角度：先在空中翻成側面，落地彈一小下再滑一段 */
export function dropped(o, t) {
  const u = clamp(t / o.land, 0, 1), r = clamp((t - o.land) / 0.45, 0, 1), k = 0.7 * u + 0.3 * slide(r), pitch = o.pitch * (1 - ease(u)), roll = o.side * Math.PI / 2 * ease(u * 1.05), hop = r < 0.5 ? 0.045 * S(r * 2 * Math.PI) : 0;
  const y = u < 1 ? o.y + o.up * t - 4.9 * t * t : o.floor + HALF + hop, low = o.floor + LEN * Math.abs(S(pitch)) + 0.11 * Math.abs(K(roll)) + HALF * Math.abs(S(roll)); // 槍口、彈匣都不能插進地裡
  return { x: o.x + (o.to[0] - o.x) * k, y: Math.max(y, low), z: o.z + (o.to[1] - o.z) * k, yaw: o.yaw + o.spin * (0.75 * u + 0.25 * slide(r)), pitch, roll };
}
