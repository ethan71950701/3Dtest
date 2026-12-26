// 據點守衛的護甲：依每個人的身形，從骨架往外打射線量出表面，再長出頭盔、背心、護肩、護膝。資料格式與 people.bin 的頂點相同，用既有材質畫
// 種類碼（見 shaders/people.js）：8 黑色硬殼、9 幫派色的光、10 金屬、14 霧面橡膠。配件代號：16 共通、32 一般頭盔、64 重裝
const { sin, cos, PI, min, max, abs, hypot, floor, round } = Math, clamp = (v, a, b) => max(a, min(b, v)), mixv = (a, b, t) => a + (b - a) * t;
export const KIT = 16, LIGHT = 32, HEAVY = 64;
/** 幫派燈色：people.js 的顏色由每人的種子決定，這裡挑出顏色對、衣服也偏深的種子 */
const HUE = { corp: 5, neontown: 2, harbor: 1, lotus: 4, coast: 0 }, fract = (x) => x - floor(x), POOL = {};
export function dye(gang) { const h = HUE[gang] ?? 2, L = POOL[h] ||= Array.from({ length: 2000 }, (_, i) => (h + (i + 0.5) / 2000) / 5.99).filter((s) => floor(s * 5.99) === h && floor(fract(s * 7.3) * 5.99) === h && [1, 5].includes(floor(fract(s * 3.7) * 5.99))); return L[floor(Math.random() * L.length)] ?? (h + 0.5) / 5.99; }

class Mesh3 {
  constructor() { this.v = []; this.i = []; this.grp = KIT; }
  /** 格子面。f(u, v, e) → 座標（e 往外的距離）；w(p) → [[骨頭, 權重]…]；closed 為繞一圈接起來；edge 為邊緣往內收的厚度 */
  sheet(nu, nv, f, e, kind, w, { edge = 0, closed = false } = {}) {
    const grid = (nu, nv, g) => { const o = this.v.length, P = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(g(i / nu, j / nv)); const at = (i, j) => P[i * (nv + 1) + j]; let s = 0;
      const N = P.map((p, k) => { const i = floor(k / (nv + 1)), j = k % (nv + 1), i0 = closed && i === 0 ? nu - 1 : max(0, i - 1), i1 = closed && i === nu ? 1 : min(nu, i + 1), a = at(i1, j), b = at(i0, j), c = at(i, min(nv, j + 1)), d = at(i, max(0, j - 1)), x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n) || 1; return n.map((q) => q / l); });
      return { o, P, N, nu, nv }; };
    const push = (G, out) => { const s = out ? 1 : -1, W = G.nv + 1; G.P.forEach((p, k) => this.v.push([p, G.N[k].map((q) => q * s), kind, this.grp, w(p)])); for (let i = 0; i < G.nu; i++) for (let j = 0; j < G.nv; j++) { const a = G.o + i * W + j; this.i.push(...(out ? [a, a + W, a + 1, a + 1, a + W, a + W + 1] : [a, a + 1, a + W, a + 1, a + W + 1, a + W])); } };
    const A = grid(nu, nv, (u, v) => f(u, v, e)), c = f(0.5, 0.5, e), d = f(0.5, 0.5, e + 0.01), m = A.N[round(nu / 2) * (nv + 1) + round(nv / 2)], out = (d[0] - c[0]) * m[0] + (d[1] - c[1]) * m[1] + (d[2] - c[2]) * m[2] > 0; push(A, out);
    if (edge) { push(grid(nu, 1, (u, v) => f(u, 0, e - edge * v)), !out); push(grid(nu, 1, (u, v) => f(u, 1, e - edge * v)), out); if (!closed) { push(grid(nv, 1, (u, v) => f(0, u, e - edge * v)), out); push(grid(nv, 1, (u, v) => f(1, u, e - edge * v)), !out); } }
  }
  /** 小方塊：中心 c、三個方向 X Y Z、半長 h */
  box(c, X, Y, Z, h, kind, w) { const A = [X, Y, Z]; for (let k = 0; k < 3; k++) for (const s of [1, -1]) { const o = this.v.length, a = (k + 1) % 3, b = (k + 2) % 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const P = [0, 1, 2].map((i) => c[i] + A[k][i] * h[k] * s + A[a][i] * h[a] * p + A[b][i] * h[b] * q); this.v.push([P, A[k].map((x) => x * s), kind, this.grp, w(P)]); } this.i.push(...(s > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); } }
  pack() { const n = this.v.length, b = new ArrayBuffer(n * 24), D = new DataView(b); this.v.forEach(([p, N, kind, grp, w], i) => { const o = i * 24; for (let k = 0; k < 3; k++) { D.setInt16(o + k * 2, round(p[k] * 16000), true); D.setInt8(o + 8 + k, round(N[k] * 127)); } D.setUint16(o + 6, kind | 255 << 8, true); D.setInt8(o + 11, grp); let r = 255; w = w.filter(([, k]) => k > 0.02); /* 著色器會略過太小的權重，留著總和就不到 1，頂點會飛走 */ w.forEach(([q, k], j) => { const v = j === w.length - 1 ? r : round(k * 255); r -= v; D.setUint8(o + 16 + j, q); D.setUint8(o + 20 + j, v); }); }); return { vert: new Uint8Array(b), ix: new Uint16Array(this.i) }; }
}

/** 一具身形的整套護甲，分段算（每段幾毫秒）。fine：近看用的細格子；memo 存量好的表面，粗細兩份共用；最後回傳 { vert, ix } */
export function* build(C, g, fine = true, memo = []) {
  let turn = 0;
  const M = new Mesh3(), ix = C.ix, v = g.vert, D = new DataView(v.buffer, v.byteOffset, v.length), J = (n) => [...g.pos.subarray(ix[n] * 3, ix[n] * 3 + 3)], q = (a, b) => (fine ? a : b), names = C.meta.bones;
  const info = (i) => { const o = i * 24; let b = 0; for (let k = 1; k < 4; k++) if (v[o + 20 + k] > v[o + 20 + b]) b = k; return { p: [0, 2, 4].map((k) => D.getInt16(o + k, true) / 16000), kind: v[o + 6], grp: v[o + 11], bone: names[v[o + 16 + b]] }; }, I = g.lods[1], tri = []; for (let k = 0; k < I.length; k += 3) { const t = [info(I[k]), info(I[k + 1]), info(I[k + 2])]; if (!t[0].grp && t[0].kind !== 2) tri.push(t); }
  const part = (re, kind) => tri.filter((t) => t.every((a) => re.test(a.bone) && (kind === undefined || a.kind === kind))).map((t) => t.map((a) => a.p));
  /** 從 o 往 d 方向最遠碰到表面的距離 */
  const cast = (T, o, d, far, miss) => { let h = 0; for (const [A, B, E] of T) { const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], bx = E[0] - A[0], by = E[1] - A[1], bz = E[2] - A[2], px = d[1] * bz - d[2] * by, py = d[2] * bx - d[0] * bz, pz = d[0] * by - d[1] * bx, det = ax * px + ay * py + az * pz; if (abs(det) < 1e-12) continue; const f = 1 / det, x = o[0] - A[0], y = o[1] - A[1], z = o[2] - A[2], u = (x * px + y * py + z * pz) * f; if (u < 0 || u > 1) continue; const qx = y * az - z * ay, qy = z * ax - x * az, qz = x * ay - y * ax, w = (d[0] * qx + d[1] * qy + d[2] * qz) * f; if (w < 0 || u + w > 1) continue; const t = (bx * qx + by * qy + bz * qz) * f; if (t > h && t < far) h = t; } return h || miss; };
  /** 半徑表：先量格點、補平凹凸，之後查表。ray(u, v) → [起點, 方向] */
  const skin = (T, nu, nv, ray, far, miss, closed = false, soft = 2) => { const slot = turn++; let H = memo[slot]; if (!H) { H = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) H.push(cast(T, ...ray(i / nu, j / nv), far, miss)); const raw = H.slice(), W = nv + 1, id = (i, j) => (closed ? (i + nu) % nu : clamp(i, 0, nu)) * W + clamp(j, 0, nv);
    for (let k = 0; k < soft; k++) H = H.map((h, n) => { const i = floor(n / W), j = n % W; return max((h * 2 + H[id(i - 1, j)] + H[id(i + 1, j)] + H[id(i, j - 1)] + H[id(i, j + 1)]) / 6, raw[id(i, j)] - 0.004); }); memo[slot] = H; } const W = nv + 1, id = (i, j) => (closed ? (i + nu) % nu : clamp(i, 0, nu)) * W + clamp(j, 0, nv);
    const R = (u, v) => { const x = clamp(u, 0, 1) * nu, y = clamp(v, 0, 1) * nv, i = min(nu - 1, floor(x)), j = min(nv - 1, floor(y)), a = x - i, b = y - j; return mixv(mixv(H[id(i, j)], H[id(i + 1, j)], a), mixv(H[id(i, j + 1)], H[id(i + 1, j + 1)], a), b); };
    return (u, v, e) => { const [o, d] = ray(u, v), r = R(u, v) + e; return [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r]; }; };
  const solid = (n) => () => [[ix[n], 1]];

  yield;
  // ---------- 背心：前後兩片硬板、側帶、肩帶 ----------
  const S = ['Pelvis', 'Spine', 'Spine1', 'Spine2'].map((n) => J(n)), torso = part(/Pelvis|Spine|Clav|Neck/), cz = S[2][2] + 0.012, y0 = S[2][1] - 0.03, y1 = S[3][1] + (g.f ? 0.1 : 0.115), y2 = S[1][1] - 0.03;
  const spine = (p) => { const y = p[1], m = [0, 1, 2].map((i) => (S[i][1] + S[i + 1][1]) / 2), m3 = max(m[2] + 0.02, S[3][1] - 0.03), L = [...m, m3]; if (y <= L[0]) return [[ix.Pelvis, 1]]; for (let i = 0; i < 3; i++) if (y < L[i + 1]) { const t = clamp((y - L[i]) / (L[i + 1] - L[i]), 0, 1), b = ['Pelvis', 'Spine', 'Spine1', 'Spine2']; return [[ix[b[i]], 1 - t], [ix[b[i + 1]], t]]; } return [[ix.Spine2, 1]]; };
  const wrap = (a0, a1, lo, hi) => (u, w) => { const a = mixv(a0, a1, u), y = mixv(lo, hi, w); return [[0, y, cz], [sin(a), 0, cos(a)]]; }, B = wrap(-PI, PI, y2, y1), body = skin(torso, 40, 14, B, 0.3, 0.13, true, 3), U = (a) => (a + PI) / (2 * PI), V = (y) => (y - y2) / (y1 - y2);
  const plate = (mid, half, lo, hi, e, kind, nu, nv, cut = 0) => M.sheet(nu, nv, (u, w, d) => { const k = abs(u * 2 - 1), top = hi - cut * max(0, k - 0.45) * 1.8, a = mid + (u * 2 - 1) * half * (1 - 0.12 * w), y = mixv(lo + 0.025 * k * k, top, w); let uu = U(a); uu -= floor(uu); return body(uu, V(y), d); }, e, kind, spine, { edge: 0.02 });
  for (const m of [0, PI]) { plate(m, 1.3, y0, y1, 0.02, 14, q(14, 6), q(9, 4), 0.05); plate(m, 1.0, y0 + 0.1, y1 - 0.025, 0.032, 8, q(10, 4), q(6, 2), 0.04); plate(m, 0.95, y0 + 0.022, y0 + 0.082, 0.03, 8, q(8, 4), 2); }
  plate(0, 0.42, y1 - 0.082, y1 - 0.072, 0.0355, 9, q(8, 4), 1); plate(PI, 0.5, y1 - 0.06, y1 - 0.044, 0.0355, 9, q(8, 4), 1); plate(PI, 0.5, y1 - 0.09, y1 - 0.084, 0.0355, 9, q(8, 4), 1); // 胸前一條、背後兩條幫派色
  for (const s of [1, -1]) { for (const y of [y0 + 0.05, y0 + 0.13]) plate(s * PI / 2, 0.45, y - 0.018, y + 0.018, 0.012, 14, q(6, 3), 1); const X = s * (g.f ? 0.085 : 0.1), o = [X, y1 - 0.06, cz], R = skin(torso, 12, 1, (u) => { const a = mixv(-1.25, 1.25, u); return [o, [0, cos(a), sin(a)]]; }, 0.24, 0.1, false, 3); M.sheet(q(12, 6), 1, (u, w, e) => { const p = R(u, 0, e); return [p[0] + (w - 0.5) * 0.05, p[1], p[2]]; }, 0.013, 14, () => [[ix.Spine2, 0.8], [ix[(s > 0 ? 'L' : 'R') + '_Clavicle'], 0.2]], { edge: 0.012 }); }
  yield;
  // ---------- 腰帶與彈袋 ----------
  const hip = part(/Pelvis|Spine$|Thigh/), yb = S[0][1] + 0.075, belt = skin(hip, 32, 2, wrap(-PI, PI, yb - 0.03, yb + 0.03), 0.26, 0.14, true, 3), pel = () => [[ix.Pelvis, 0.7], [ix.Spine, 0.3]];
  M.sheet(q(32, 14), 1, belt, 0.012, 14, pel, { edge: 0.012, closed: true }); for (const a of [0.42, 0.78, -0.42, -0.78, 2.5, -2.5]) { const p = belt(U(a), 0.4, 0.03), Z = [sin(a), 0, cos(a)]; M.box(p, [cos(a), 0, -sin(a)], [0, 1, 0], Z, [0.03, 0.045, 0.019], 14, pel); if (fine) M.box([p[0] + Z[0] * 0.02, p[1] + 0.026, p[2] + Z[2] * 0.02], [cos(a), 0, -sin(a)], [0, 1, 0], Z, [0.031, 0.02, 0.003], 8, pel); } if (fine) M.box(belt(0.5, 0.5, 0.016), [1, 0, 0], [0, 1, 0], [0, 0, 1], [0.026, 0.02, 0.005], 10, pel);
  yield;
  // ---------- 四肢的硬殼：沿著骨頭繞一圈量 ----------
  const limb = (T, a, b, ref, half, t0, t1, off, kind, w, nu, nv, edge = 0.014, taper = 0) => { const A = J(a), Z = J(b).map((x, i) => x - A[i]), l = hypot(...Z), n = Z.map((x) => x / l), k = ref[0] * n[0] + ref[1] * n[1] + ref[2] * n[2], r = ref.map((x, i) => x - n[i] * k), m = hypot(...r), X = r.map((x) => x / m), Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]], ray = (u, t) => { const c = (u * 2 - 1) * half * (1 - taper * (t * 2 - 1) ** 2), h = mixv(t0, t1, t); return [A.map((x, i) => x + n[i] * h), X.map((x, i) => x * cos(c) + Y[i] * sin(c))]; }, R = skin(T, 10, 6, ray, 0.16, 0.055, false, 3); M.sheet(nu, nv, R, off, kind, w, { edge }); return R; };
  for (const [s, k] of [['L', 1], ['R', -1]]) {
    const leg = part(new RegExp(`^${s}_(Thigh|Calf)`)), arm = part(new RegExp(`^${s}_(Clav|Upper|Fore)`)), kn = () => [[ix[s + '_Calf'], 0.6], [ix[s + '_Thigh'], 0.4]];
    limb(leg, s + '_Calf', s + '_Foot', [0, 0, 1], 1.05, -0.075, 0.085, 0.018, 8, kn, q(8, 4), q(6, 3), 0.018, 0.35); yield; limb(leg, s + '_Calf', s + '_Foot', [0, 0, 1], 1.0, 0.12, 0.29, 0.013, 14, solid(s + '_Calf'), q(8, 4), q(4, 2), 0.012, 0.2);
    yield; limb(arm, s + '_Forearm', s + '_Hand', [k * 0.7, 0.7, 0], 1.2, 0.05, 0.19, 0.012, 14, solid(s + '_Forearm'), q(8, 4), q(4, 2), 0.012, 0.15);
    const up = [k * 0.75, 0.66, 0], ua = solid(s + '_UpperArm'); M.grp = LIGHT; yield; limb(arm, s + '_UpperArm', s + '_Forearm', up, 1.0, 0.0, 0.11, 0.016, 8, ua, q(8, 4), q(5, 2), 0.016, 0.3);
    M.grp = HEAVY; yield; limb(arm, s + '_UpperArm', s + '_Forearm', up, 1.35, -0.035, 0.1, 0.038, 8, ua, q(10, 5), q(6, 3), 0.034, 0.25); limb(arm, s + '_UpperArm', s + '_Forearm', up, 1.15, 0.085, 0.185, 0.024, 8, ua, q(10, 5), q(4, 2), 0.022, 0.2); limb(arm, s + '_UpperArm', s + '_Forearm', up, 0.95, 0.02, 0.032, 0.0415, 9, ua, q(8, 4), 1, 0); M.grp = KIT;
  }
  yield;
  // ---------- 頭盔 ----------
  const F = g.face, eye = F ? (F.le[1] + F.re[1]) / 2 : J('Head')[1] + 0.08, ez = F ? F.le[2] - 0.075 : J('Head')[2] + 0.02, jaw = F ? F.jaw[1] : eye - 0.1, o = [0, eye + 0.018, ez], head = part(/Head|Neck/, 1).filter((t) => t.every((p) => !bulge(p, o))), hd = solid('Head'), FAR = 0.128;
  const dome = skin(head, 36, 20, (u, w) => { const a = (u * 2 - 1) * PI, e = mixv(-1.15, PI / 2, w); return [o, [sin(a) * cos(e), sin(e), cos(a) * cos(e)]]; }, FAR, 0.1, true, 4), El = (e) => (e + 1.15) / (PI / 2 + 1.15);
  const cap = (nu, nv, lo, hi, e, kind, opt, a0 = -PI, a1 = PI) => M.sheet(nu, nv, (u, w, d) => { const a = mixv(a0, a1, u); return dome((a / PI + 1) / 2, El(mixv(lo(a), hi(a), w)), d); }, e, kind, hd, opt), K = (x) => () => x, round4 = { closed: true, edge: 0.014 };
  yield; M.grp = LIGHT; const rim = (a) => { const c = cos(a); return c > 0 ? mixv(0.0, 0.4, c ** 0.7) : mixv(0.0, -0.42, (-c) ** 0.8); }; // 前緣在眉毛上、後面包到後頸
  cap(q(32, 14), q(10, 5), rim, K(PI / 2), 0.02, 8, round4); cap(q(32, 14), 1, (a) => rim(a) - 0.015, (a) => rim(a) + 0.075, 0.026, 14, round4); cap(q(6, 3), 1, (a) => rim(a) + 0.16, (a) => rim(a) + 0.2, 0.0235, 9, {}, 0.5, 1.5); cap(q(6, 3), 1, (a) => rim(a) + 0.16, (a) => rim(a) + 0.2, 0.0235, 9, {}, -1.5, -0.5);
  for (const s of [1, -1]) cap(q(6, 3), q(4, 2), K(-0.42), K(0.12), 0.03, 14, { edge: 0.02 }, s * 1.2, s * 1.95); // 耳罩
  M.grp = HEAVY; const low = (a) => mixv(-0.86, -0.98, (cos(a) + 1) / 2);
  cap(q(36, 16), q(16, 7), low, K(PI / 2), 0.026, 8, round4); cap(q(16, 8), q(3, 1), (a) => -0.17 + 0.05 * abs(a), (a) => 0.17 - 0.02 * abs(a), 0.031, 14, { edge: 0.01 }, -1.25, 1.25); cap(q(16, 8), 1, (a) => -0.055 + 0.05 * abs(a), (a) => 0.045 + 0.02 * abs(a), 0.0345, 9, {}, -1.05, 1.05); // 視窗：一道發光橫縫
  cap(q(8, 4), q(4, 2), K(-0.82), K(-0.3), 0.036, 14, { edge: 0.014 }, -0.55, 0.55); cap(q(4, 2), q(12, 6), K(0.32), K(PI / 2), 0.034, 14, { edge: 0.01 }, -0.12, 0.12); cap(q(4, 2), q(12, 6), K(-0.3), K(PI / 2), 0.034, 14, { edge: 0.01 }, PI - 0.12, PI + 0.12);
  yield; return M.pack();
}
/** 丸子頭、馬尾：離頭部中心太遠、又不在臉的那一側 */
const bulge = (p, o) => p[2] < o[2] + 0.02 && (p[1] > o[1] ? hypot(p[0], p[1] - o[1], p[2] - o[2]) > 0.13 : p[2] < o[2] - 0.12 && p[1] > o[1] - 0.45);
/** 戴頭盔時身體用的索引：拿掉頭髮和帽子，免得穿出來 */
export function bald(C, g) { const v = g.vert, hd = C.ix.Head, top = (i) => { const o = i * 24; let b = 0; for (let k = 1; k < 4; k++) if (v[o + 20 + k] > v[o + 20 + b]) b = k; return v[o + 16 + b]; }; const D = new DataView(v.buffer, v.byteOffset, v.length), F = g.face, o = F && [0, (F.le[1] + F.re[1]) / 2 + 0.018, F.le[2] - 0.075], pt = (i) => [0, 2, 4].map((k) => D.getInt16(i * 24 + k, true) / 16000); return g.lods.map((L) => { const out = []; for (let k = 0; k < L.length; k += 3) { const kind = v[L[k] * 24 + 6]; if (kind === 2 || (kind === 0 && top(L[k]) === hd) || (o && kind === 1 && [0, 1, 2].some((n) => bulge(pt(L[k + n]), o)))) continue; out.push(L[k], L[k + 1], L[k + 2]); } return new Uint16Array(out); }); }
