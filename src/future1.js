// 未來感車款之一（原創造型）：折面電動皮卡；玻璃超跑在 future3.js。介面同 newcars.js
// 折面車不用 makeShell：車身是一張由平面多邊形拼成的「紙」，folds() 把每條折線倒角、把門縫挖溝、把指定的折線換成發光縫。客艙車是一條沿平面輪廓繞一圈的曲面，所以所有水平線條都能從車頭一路繞到車尾。
import { hyaloBuilder, HYALO_TYPE } from './future3.js';
import { ShapeUtils, Vector2 } from 'three';
import { ext, sub, cross, dot, unit } from './extrude.js';
import { tools, mix, sm, seq, bell } from './shell.js';

export const FOLD = 26, POD = 27; // TYPES 裡的索引
export const TYPES1 = [
  { name: 'fold', rim: 'turbine', dish: 0.03, wf: 1.75, wr: -1.75, tx: 0.865, r: 0.48, tw: 0.17, hs: [1.03, 2.82], half: 2.85, dent: true, jet: [0.55, 0.5, -2.82], eye: [1.55, 0.95], hl: 2.8 },
  HYALO_TYPE, // 27：future3.js
];

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a) => Math.hypot(...a), Q3 = (p) => p.map((v) => Math.round(v * 1000)).join();
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const normal = (p) => { let n = [0, 0, 0]; p.forEach((a, i) => { n = add(n, cross(a, p[(i + 1) % p.length])); }); return unit(n); }; // 多邊形的平均法線（Newell）
const onSeg = (p, a, b, e = 0.002) => { const d = sub(b, a), l = dot(d, d), t = dot(sub(p, a), d) / l; return t > -1e-4 && t < 1.0001 && len(sub(p, add(a, d, t))) < e; };
/** 平面上的多邊形切成三角形（可以是凹的） */
const fan = (p, n) => { const u = unit(sub(p[1], p[0])), v = cross(n, u), V = p.map((q) => new Vector2(dot(q, u), dot(q, v))); return ShapeUtils.triangulateShape(V, []).map((t) => t.map((i) => p[i])); };
/** 太長的邊對半切：只看邊長決定，相鄰的面會切在同一點，不會裂開；車子撞凹時才彎得下去 */
const fine = (T, L, out) => { const st = [...T]; while (st.length) { const t = st.pop(), l = [0, 1, 2].map((i) => len(sub(t[(i + 1) % 3], t[i]))), k = l.indexOf(Math.max(...l)); if (l[k] <= L) { out(...t); continue; } const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = add(a, b).map((v) => v / 2); st.push([a, m, c], [m, b, c]); } };

/**
 * 折面車身（左半邊，右半邊鏡射）。faces：{ p 頂點, m 材質, pt 零件, tag 群組, o 朝外的方向（不給就從車內往外推） }
 * cuts：{ tag, f(p) } 沿平面切開留門縫，切完用 part(中心) 決定零件；lines：{ a, b, m, w } 指定的折線改成發光縫
 */
function folds(S, hi, M, faces, { cuts = [], lines = [], bev = 0.01, L = 0.1 } = {}) {
  let F = faces.map((f) => ({ ...f, c: [] }));
  for (const c of cuts) F = F.flatMap((f) => { if (!c.tag.includes(f.tag)) return [f]; const d = f.p.map((p) => { const v = c.f(p); return Math.abs(v) < 1e-5 ? 0 : v; }); if (!d.some((v) => v > 0) || !d.some((v) => v < 0)) return [{ ...f, c: [...f.c, c] }]; const A = [], B = []; f.p.forEach((p, i) => { const j = (i + 1) % f.p.length, a = d[i], b = d[j]; if (a >= 0) A.push(p); if (a <= 0) B.push(p); if (a * b < 0) { const q = p.map((v, k) => mix(v, f.p[j][k], a / (a - b))); A.push(q); B.push(q); } }); return [A, B].map((p) => ({ ...f, p, c: [...f.c, c] })); });
  const all = new Map(); for (const f of F) for (const p of f.p) all.set(Q3(p), p);
  for (const f of F) { // 別的面切出來的點補到共用的邊上，並把面轉成朝外
    f.p = f.p.flatMap((a, i) => { const b = f.p[(i + 1) % f.p.length], ka = Q3(a), kb = Q3(b); return [a, ...[...all].filter(([k, q]) => k !== ka && k !== kb && onSeg(q, a, b)).map(([, q]) => q).sort((x, y) => len(sub(x, a)) - len(sub(y, a)))]; });
    f.n = normal(f.p); const c = f.p.reduce((s, p) => add(s, p, 1 / f.p.length), [0, 0, 0]); if (dot(f.n, f.o || sub(c, [0, 0.8, c[2] * 0.72])) < 0) { f.p.reverse(); f.n = f.n.map((v) => -v); }
    if (f.part) f.pt = f.part(c) ?? f.pt; }
  const E = new Map(); for (const f of F) f.p.forEach((a, i) => { const b = f.p[(i + 1) % f.p.length], k = [Q3(a), Q3(b)].sort().join('|'); (E.get(k) || E.set(k, []).get(k)).push([f, i]); });
  const kind = (f, i) => { const a = f.p[i], b = f.p[(i + 1) % f.p.length], g = E.get([Q3(a), Q3(b)].sort().join('|')), o = g.find((q) => q[0] !== f)?.[0], ln = lines.find((l) => onSeg(a, l.a, l.b) && onSeg(b, l.a, l.b)); if (ln) return { k: 2, w: ln.w ?? 0.011, m: ln.m, o }; if (!o) return { k: 0, w: Math.abs(a[0]) + Math.abs(b[0]) < 1e-4 && Math.abs(f.n[0]) > 0.03 ? bev : 0, c: 1 }; if (o.m !== f.m || String(o.pt || 0) !== String(f.pt || 0) || f.c.some((c) => o.c.includes(c) && Math.abs(c.f(a)) + Math.abs(c.f(b)) < 1e-3)) return { k: 1, w: 0.0045, m: M.BLACK, o }; return dot(f.n, o.n) > 0.9994 ? { k: 0, w: 0, o } : { k: 3, w: bev, o }; };
  const put = (tri, m, pt) => { for (const s of [1, -1]) { S.pt = pt || 0; S.side(s); const q = tri.map((p) => [p[0] * s, p[1], p[2]]); if (s < 0) q.reverse(); S.tri(...q, m); } }, quad = (a, b, c, d, m, pt) => { fine([[a, b, c], [a, c, d]].filter((t) => len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-9), L, (...t) => put(t, m, pt)); };
  const inset = (f, W) => f.p.map((v, i) => { const n = f.p.length, h = (i + n - 1) % n, m1 = cross(f.n, unit(sub(v, f.p[h]))), m2 = cross(f.n, unit(sub(f.p[(i + 1) % n], v))), a = W[h], b = W[i], c = dot(m1, m2), t = 1 - c * c; if (t < 0.01) return add(v, m1, Math.max(a, b)); const q = add(add([0, 0, 0], m1, (a - b * c) / t), m2, (b - a * c) / t); return add(v, q, Math.min(1, 0.03 / (len(q) || 1))); }); // 尖角的內縮量設上限
  if (!hi) { for (const f of F) { for (const t of fan(inset(f, f.p.map((a, i) => (Math.abs(a[0]) + Math.abs(f.p[(i + 1) % f.p.length][0]) < 1e-4 ? 0 : 0.0016))), f.n)) put(t, f.m, f.pt); /* 面與面隔開 3 公釐，法線才不會糊在一起 */ f.p.forEach((a, i) => { const e = kind(f, i); if (e.k !== 2) return; const b = f.p[(i + 1) % f.p.length], d = unit(sub(b, a)), u = cross(f.n, d), up = (p, w) => add(add(p, u, w), f.n, 0.005); for (const t of [[up(a, 0), up(b, 0), up(b, e.w)], [up(a, 0), up(b, e.w), up(a, e.w)]]) put(t, e.m, f.pt); }); } S.pt = 0; return F; }
  const B0 = M.BLACK, V = new Map(); for (const f of F) { const n = f.p.length; f.e = f.p.map((_, i) => kind(f, i)); f.q = inset(f, f.e.map((e) => e.w)); f.p.forEach((v, i) => { const h = (i + n - 1) % n, k = Q3(v), g = (e) => e.k === 1 || e.k === 2; (V.get(k) || V.set(k, []).get(k)).push({ f, q: f.q[i], g: g(f.e[h]) || g(f.e[i]), l: [f.e[h], f.e[i]].find((e) => e.k === 2)?.m }); }); }
  for (const f of F) { fine(fan(f.q, f.n), L, (...t) => put(t, f.m, f.pt)); const n = f.p.length;
    f.p.forEach((a, i) => { const e = f.e[i], j = (i + 1) % n, b = f.p[j]; if (!e.w) return; if (e.c) return quad(f.q[j], f.q[i], [0, ...f.q[i].slice(1)], [0, ...f.q[j].slice(1)], f.m, f.pt); // 中線的折線
      const o = e.o, D = e.k === 1 ? 0.012 : 0.006, qa = f.q[i], qb = f.q[j]; if (e.k !== 3) { quad(qb, qa, add(qa, f.n, -D), add(qb, f.n, -D), M.BLACK, f.pt); const A = o ? add(f.n, o.n) : f.n, l = unit(A); quad(add(qb, f.n, -D), add(qa, f.n, -D), add(a, l, -D), add(b, l, -D), e.m, f.pt); return; }
      if (F.indexOf(o) < F.indexOf(f)) return; const ia = o.p.findIndex((p) => Q3(p) === Q3(a)), ib = o.p.findIndex((p) => Q3(p) === Q3(b)); const lap = (g, p) => add(add(p, unit(cross(g.n, sub(b, a))), (g === f ? 1 : -1) * 0.0045), g.n, -0.0006); quad(lap(f, qb), lap(f, qa), lap(o, o.q[ia]), lap(o, o.q[ib]), /* 倒角自己一片，不跟大面共用法線，面才會平 */ f.m === M.PAINT || o.m === M.PAINT ? M.PAINT : f.m, f.pt); }); }
  for (const l of V.values()) { if (l.some((q) => q.g) && l.every((q) => Math.abs(q.q[0]) < 0.02)) l.push(...l.map((q) => ({ ...q, q: [0, q.q[1], q.q[2]] }))); /* 中線上的交點補到中線 */ if (l.length < 3) continue; const v = [0, 0, 0]; let n = [0, 0, 0]; for (const q of l) { v.forEach((_, k) => { v[k] += q.q[k] / l.length; }); n = add(n, q.f.n); } n = unit(n); const u = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cross(n, u), g = l.some((q) => q.g), lm = l.filter((q) => q.l).length > 2 ? l.find((q) => q.l).l : B0, P = l.map((q) => ({ q: g ? add(q.q, n, -0.0055) : q.q, a: Math.atan2(dot(sub(q.q, v), w), dot(sub(q.q, v), u)) })).sort((x, y) => x.a - y.a); for (let i = 1; i < P.length - 1; i++) put([P[0].q, P[i].q, P[i + 1].q], g ? lm : l[0].f.m, l[0].f.pt); } // 三條折線以上的交點補一小片
  S.pt = 0; return F;
}

export const builders1 = ({ key, inner, M }) => {
  const mir = { mirror: true };
  // ---------- ORIGA 26 折面電動皮卡：所有折線都收在幾個交點上；一道斜切的發光縫從門檻直通車頂，把座艙和貨斗切開，後窗跟著它往外倒 ----------
  const SL = 0.48, cutZ = (z0) => (p) => p[2] - (z0 - SL * (p[1] - 1.24)); // 斜切線：後門縫、B 柱、發光縫都平行
  function fold(S, hi) {
    const { both, grid, tube } = tools(S, hi), P = M.PAINT, G = M.GLASS, B = M.BLACK, e = (p, hw, b, m, x = 0) => ext(S, p, hw, b, m, x), n_ = (a, b) => (hi ? a : b);
    // 車頭交點 N2、前輪拱 a0～a3、座艙前腳 A、車側焦點 K1、斜切線 G0 K1 D e1、後輪拱 r0～r3、車尾交點 U2
    const N0 = [0, 0.985, 2.8], N1 = [0.6, 1.0, 2.72], N2 = [0.95, 1.07, 2.42], J0 = [0, 1.115, 2.62], J1 = [0.48, 1.125, 2.55], C0 = [0, 1.25, 1.36], C1 = [0.7, 1.235, 1.18], C2 = C0.map((v, i) => mix(v, C1[i], 0.42)), A = [0.965, 1.22, 1.0];
    const F0 = [0, 0.68, 2.71], F1 = [0.42, 0.68, 2.665], F2 = [0.87, 0.56, 2.47], F3 = [0.85, 0.4, 2.44], F4 = [0.52, 0.42, 2.655], F5 = [0, 0.42, 2.755], a0 = [0.94, 0.4, 2.36], a1 = [0.985, 1.02, 2.1], a2 = [1.02, 1.02, 1.4], a3 = [0.935, 0.4, 1.14];
    const T0 = [0, 1.765, 0.5], T1 = [0.57, 1.742, 0.41], t1 = [0.66, 1.705, 0.33], R0 = [0, 1.815, -0.4], R1 = [0.59, 1.79, -0.38], r1 = [0.68, 1.75, -0.08 - SL * 0.51], E0 = [0, 1.835, -1.42], E1 = [0.56, 1.81, -1.31], e1 = [0.65, 1.765, -0.953 - SL * 0.525]; // 車頂往後越來越高，最後變成一片懸空的遮簷
    const D = [0.935, 1.24, -0.953], K1 = [1.02, 0.66, -0.953 + SL * 0.58], G0 = [0.935, 0.4, -0.953 + SL * 0.84], Y0 = [0, 1.225, -0.86], Y1 = [0.8, 1.235, -0.9], p0 = [0.935, 0.4, -1.14], p1 = [1.02, 1.02, -1.4], p2 = [1.0, 1.02, -2.1], p3 = [0.94, 0.4, -2.36];
    const V1 = [0.925, 1.3, -2.2], X0 = [0, 1.235, -2.63], X1 = [0.74, 1.245, -2.55], U0 = [0, 1.0, -2.8], U1 = [0.6, 1.012, -2.73], U2 = [0.95, 1.06, -2.46], L0 = [0, 0.66, -2.7], L1 = [0.44, 0.66, -2.66], L2 = [0.88, 0.56, -2.48], L3 = [0.86, 0.4, -2.45], L4 = [0.5, 0.42, -2.69], L5 = [0, 0.42, -2.75];
    { const on = (p, k, a, b, c) => { const n = cross(sub(b, a), sub(c, a)); p[k] = 0; p[k] = (dot(n, a) - dot(n, p)) / n[k]; }; // 把最後一個角壓到前三點的平面上，大片的面才是真的平
      on(t1, 0, A, r1, mix3(A, D, 1.08 / 1.953)); on(C1, 0, A, t1, T1); C2.splice(0, 3, ...C0.map((v, i) => mix(v, C1[i], 0.42))); on(T0, 2, C0, C1, T1); on(J0, 1, J1, C1, C2); on(N0, 2, N1, J1, J0); on(F0, 2, N0, N1, F1); on(F5, 2, F0, F1, F4); on(U0, 2, U1, X1, X0); on(L0, 2, U0, U1, L1); on(L5, 2, L0, L1, L4); on(Y0, 2, E0, E1, Y1); on(p2, 0, D, V1, p1); }
    const f = (p, m, pt, tag, o) => ({ p, m, pt, tag, o }), dr = (p) => ({ p, m: P, tag: 'side', part: (c) => (c[2] < 0.95 + 0.036 * (1.24 - c[1]) && cutZ(-0.08)(c) > 0 ? [5, 6] : 0) }), N2b = N2.map((v, i) => mix(v, A[i], 0.17)), U2b = U2.map((v, i) => mix(v, V1[i], 0.62));
    folds(S, hi, M, [
      f([N0, N1, J1, J0], P, 1), f([N1, N2, J1], P, 1), f([J0, C2, C0], B, 3, '', [0, 1, 0]), f([J0, J1, C1, C2], P, 3), f([J1, N2, C1], P, 3), f([N2, N2b, A, C1], P, 3, '', [0.3, 1, 0]), // 引擎蓋
      f([N0, N1, F1, F0], B, 1), f([N1, N2, F2], P, 1), f([N1, F2, F1], P, 1), f([F0, F1, F4, F5], B, 1), f([F1, F2, F4], B, 1), f([F2, F3, F4], B, 1), f([F5, F4, [0.44, 0.29, 2.5], [0, 0.29, 2.55]], M.RIM, 1, '', [0, -1, 1]), f([F4, F3, [0.7, 0.32, 2.42], [0.44, 0.29, 2.5]], B, 1, '', [0, -1, 1]), f([N2, a1, a0], P), f([N2, a0, F2], P, 1), f([a0, F3, F2], P, 1), // 車頭
      f([N2, N2b, A, a2, a1], P), dr([A, a2, K1]), dr([A, K1, D]), dr([a2, a3, K1]), dr([a3, G0, K1]), // 車側
      f([D, K1, p1], P), f([K1, p0, p1], P), f([K1, G0, p0], P), f([D, p1, p2, V1], P), f([V1, p2, U2b], P), f([p2, U2, U2b], P), f([U2, p2, p3], P), f([U2, p3, L2], P, 2), f([p3, L3, L2], P, 2), // 貨斗側面
      f([C0, C2, C1, T1, T0], G), f([T0, T1, R1, R0], G), f([R0, R1, E1, E0], G), f([C1, A, t1, T1], P), f([T1, t1, r1, R1], P), f([R1, r1, e1, E1], P), f([A, D, e1, r1, t1], G, 0, 'win', [1, 0.5, 0]), // 座艙
      f([E0, E1, Y1, Y0], G, 0, '', [0, -0.3, -1]), f([E1, e1, D], P, 0, '', [0, -0.3, -1]), f([E1, D, Y1], P, 0, '', [0, -0.3, -1]), f([D, V1, X1], P, 0, '', [0, 1, 0]), f([D, X1, Y1], P, 0, '', [0, 1, 0]), f([V1, U2b, X1], P, 0, '', [0, 1, -0.3]), // 後窗與貨斗上緣
      f([U0, U1, X1, X0], P, 2), f([U1, U2, X1], P, 2), f([U2, U2b, X1], P, 2, '', [0.3, 0.6, -1]), f([U0, U1, L1, L0], B, 2), f([U1, U2, L2], P, 2), f([U1, L2, L1], P, 2), f([L0, L1, L4, L5], B, 2), f([L1, L2, L4], B, 2), f([L2, L3, L4], B, 2), f([L5, L4, [0.44, 0.29, -2.5], [0, 0.29, -2.55]], M.RIM, 2, '', [0, -1, -1]), f([L4, L3, [0.7, 0.32, -2.42], [0.44, 0.29, -2.5]], B, 2, '', [0, -1, -1]), // 車尾
    ], { cuts: [{ tag: ['side'], f: (p) => p[2] - 0.95 - 0.036 * (1.24 - p[1]) }, { tag: ['side', 'win'], f: cutZ(-0.08) }], lines: [{ a: N0, b: N1, m: M.HEAD, w: 0.017 }, { a: N1, b: N2, m: M.HEAD, w: 0.017 }, { a: N2, b: N2b, m: M.HEAD, w: 0.012 }, { a: U0, b: U1, m: M.TAIL, w: 0.017 }, { a: U1, b: U2, m: M.TAIL, w: 0.017 }, { a: U2, b: U2b, m: M.TAIL, w: 0.012 }, { a: G0, b: K1, m: M.GLOW, w: 0.012 }, { a: K1, b: D, m: M.GLOW, w: 0.012 }, { a: D, b: e1, m: M.GLOW, w: 0.007 }] });
    // 輪拱：梯形護邊，外緣折一道；裡面是襯板
    const clad = (pts, pt) => { const z0 = pts.reduce((s, p) => s + p[2], 0) / pts.length, off = pts.map((p, i) => { const d = (a, b) => { const v = [b[2] - a[2], b[1] - a[1]], l = Math.hypot(...v), n = [v[1] / l, -v[0] / l], c = [(a[2] + b[2]) / 2 - z0, (a[1] + b[1]) / 2 - 0.48]; return n[0] * c[0] + n[1] * c[1] < 0 ? [-n[0], -n[1]] : n; }, a = i ? d(pts[i - 1], p) : null, b = i < pts.length - 1 ? d(p, pts[i + 1]) : null, m = a && b ? [a[0] + b[0], a[1] + b[1]] : a || b, k = a && b ? 1 / (1 + a[0] * b[0] + a[1] * b[1]) : 1; return [m[0] * k, m[1] * k]; });
      const ring = (prof) => pts.flatMap((p, i) => (i < pts.length - 1 ? seq(0, 1, n_(i === 1 ? 7 : 6, 1)).slice(0, -1) : [0]).map((u) => { const q = pts[i + 1] || p, o = off[i], o2 = off[i + 1] || o; return [...prof].reverse().map(([r, d, x]) => [x ?? mix(p[0], q[0], u) + d, mix(p[1] + o[1] * r, q[1] + o2[1] * r, u), mix(p[2] + o[0] * r, q[2] + o2[0] * r, u)]); }));
      S.pt = pt; grid(ring([[-0.004, -0.07], [-0.004, 0.022], [0.01, 0.034], [0.042, 0.03], [0.062, 0.008], [0.062, -0.03]]), B); S.pt = 0; grid(ring([[0, 0, 0.5], [0, -0.03]]), M.RUBBER); };
    const dn = (p, y, k) => [p[0] - 0.01, y, p[2] + (p[1] - y) * k]; clad([dn(a3, 0.33, -0.44), a2, a1, dn(a0, 0.36, 0.44)], 0); clad([dn(p3, 0.36, -0.44), p2, p1, dn(p0, 0.33, 0.44)], 0);
    S.box(0, 0.62, 0, 0.5, 0.36, 2.44, M.RUBBER); S.box(0, 0.36, 0, 0.9, 0.05, 1.06, B); S.box(0, 0.44, 2.4, 0.8, 0.04, 0.09, B); S.box(0, 0.44, -2.4, 0.8, 0.04, 0.09, B);
    // 門檻：折面的黑色踏板
    S.pt = [9, 10]; grid(seq(1.13, -1.13, n_(20, 1)).map((z) => [[0.93, 0.47, z], [0.972, 0.45, z], [0.985, 0.385, z], [0.91, 0.285, z], [0.6, 0.285, z]]), B); if (hi) { S.box(0.952, 0.3365, 0.2, 0.002, 0.004, 0.72, M.GLOW, { ...mir, }); }
    // 貼在折面上的飾件：pl 給平面，傳兩個座標求第三個
    const pl = (a, b, c, k) => { const n = normal([a, b, c]), [i, j] = [0, 1, 2].filter((q) => q !== k); return (u, v) => { const r = [0, 0, 0]; r[i] = u; r[j] = v; r[k] = a[k] - (n[i] * (u - a[i]) + n[j] * (v - a[j])) / n[k]; return r; }; };
    const patch = (pts, m, d, out, only) => { let n = normal(pts), p = pts; if (dot(n, out) < 0) { n = n.map((v) => -v); p = [...pts].reverse(); } p = p.map((q) => add(q, n, d)); fine(fan(p, n), 0.12, (...t) => both((s) => { if (only && s !== only) return; S.side(s); const q = t.map((v) => [v[0] * s, v[1], v[2]]); if (s < 0) q.reverse(); S.tri(...q, m); })); };
    // 前臉：黑色感測面板夾在兩片三角臉頰中間。遠光燈是平行於斜切線的短斜槓，左三右二，故意不對稱
    const cheek = pl(N1, N2, F2, 2), bar3 = (f, x, y, h, m, o, only) => { const q = (u, v) => f(x + u - v * 0.42, y + v); patch([q(-0.034, 0.012), q(0.034, 0.012), q(0.034, -h - 0.012), q(-0.034, -h - 0.012)], B, 0.003, o, only); patch([q(-0.02, 0), q(0.02, 0), q(0.02, -h), q(-0.02, -h)], m, 0.007, o, only); };
    S.pt = 1; for (const s of [1, -1]) for (let i = 0; i < (s > 0 ? 3 : 2); i++) bar3(cheek, 0.67 + i * 0.075, 0.965 + i * 0.012, 0.13 - i * 0.02, M.HEAD, [0, 0, 1], s);
    if (hi) { const fc = pl(N0, N1, F1, 2), fb = pl(F0, F1, F4, 2), o = [0, -0.2, 1]; for (let i = 0; i < 5; i++) { const y = 0.91 - i * 0.045, w = 0.47 - i * 0.028; patch([fc(0, y), fc(w, y), fc(w - 0.012, y - 0.02), fc(0, y - 0.02)], M.MESH, 0.004, o); } patch([fc(0, 0.944), fc(0.05, 0.944), fc(0.035, 0.925), fc(0, 0.925)], M.GLOW, 0.006, o); patch([fb(0.0, 0.62), fb(0.36, 0.62), fb(0.41, 0.48), fb(0, 0.48)], M.MESH, 0.004, o); for (const y of [0.59, 0.55, 0.51]) patch([fb(0, y), fb(0.37, y), fb(0.375, y - 0.012), fb(0, y - 0.012)], M.RIM, 0.008, o); const fd = pl(F1, F2, F4, 2); patch([fd(0.5, 0.615), fd(0.72, 0.565), fd(0.7, 0.55), fd(0.505, 0.595)], M.AMBER, 0.004, o); }
    // 車尾：紅色燈線下面同樣是黑色面板與斜槓；牌照
    const rc = pl(U1, U2, L2, 2), rf = pl(U0, U1, L1, 2); S.pt = 2; for (const s of [1, -1]) for (let i = 0; i < (s > 0 ? 3 : 2); i++) bar3(rc, 0.68 + i * 0.075, 0.965 + i * 0.012, 0.12 - i * 0.02, M.TAIL, [0, 0, -1], s);
    patch([rf(0, 0.875), rf(0.2, 0.875), rf(0.2, 0.775), rf(0, 0.775)], M.PLATE, 0.008, [0, 0, -1]); if (hi) { for (const y of [0.93, 0.73]) patch([rf(0, y), rf(0.42, y), rf(0.41, y - 0.014), rf(0, y - 0.014)], M.RIM, 0.004, [0, 0, -1]); const rb = pl(L0, L1, L4, 2); patch([rb(0, 0.6), rb(0.36, 0.6), rb(0.4, 0.49), rb(0, 0.49)], M.MESH, 0.004, [0, 0, -1]); patch([rb(0, 0.55), rb(0.37, 0.55), rb(0.375, 0.538), rb(0, 0.538)], M.RIM, 0.008, [0, 0, -1]); const rd = pl(L1, L2, L4, 2); patch([rd(0.52, 0.61), rd(0.74, 0.56), rd(0.72, 0.545), rd(0.525, 0.59)], M.TAIL, 0.004, [0, 0, -1]); }
    // 貨斗：捲簾蓋是一節一節的人字紋鋁片，沿著兩側滑軌收進座艙後面
    S.pt = 0; const hw = (z) => mix(Y1[0], X1[0], (z - Y1[2]) / (X1[2] - Y1[2])) - 0.004; grid([[0, Y0], [1, Y1]].map(([, p]) => [[p[0], p[1] + 0.004, p[2] - 0.002], [p[0], 1.1, p[2] - 0.002]]), B); grid([[-2.6, -2.44], [-0.7, -0.7]].map(([z, q]) => [[0, 1.168, z], [hw(q), 1.168, q]]), B); grid([Y1, X1, X0].map((p) => [[p[0], 1.16, p[2] + (p === Y1 ? 0 : 0.004)], [p[0], p[1], p[2]]]), B); { const n = n_(21, 5), d = 1.62 / n; for (let i = hi ? -2 : 0; i < n; i++) { const z = -0.93 - i * d, k = 0.16, v = (q) => { const zz = Math.min(-0.865, Math.max(-2.55, z - q * d)), ze = Math.max(-2.44, z - q * d - k); return [[0, zz], [hw(ze), ze]]; }, r = [[0, 1.168], [0.06, 1.186], [0.5, 1.196], [0.8, 1.192], [0.88, 1.168]].reverse().map(([q, y]) => v(q).map(([x, zz]) => [x, y, zz])); if (z - d * 0.5 > -2.5) grid(r, M.SPOKE); } }
    if (hi) { S.box(0, 1.2, -2.42, 0.12, 0.014, 0.03, B); S.box(0, 1.214, -2.42, 0.09, 0.002, 0.006, M.GLOW); }
    // 中空浮翼：翼片只靠兩側的三角端板撐著，下面是空的
    S.pt = 4; const wy = (x) => 1.45 - 0.02 * (x / 0.9), wz = (x) => (x < 0.6 ? 0.07 * x / 0.6 : 0.07 + 0.2 * (x - 0.6) / 0.3); grid([0, 0.3, 0.6, 0.76, 0.9].filter((_, i) => hi || i !== 1 && i !== 3).map((x) => [[-2.44, 0.004], [-2.56, 0.034], [-2.72, 0.03], [-2.79, 0.006], [-2.79, -0.008], [-2.58, -0.024], [-2.44, 0.004]].map(([z, y]) => [x, wy(x) + y, z + wz(x) * (z < -2.7 ? 0.95 : 1)])), (i, j) => (j > 3 ? B : j === 3 ? M.TAIL : P)); both((s) => e([[-2.04, 1.24], [-2.24, 1.46], [-2.55, 1.462], [-2.6, 1.43], [-2.34, 1.13]], 0.016, 0.006, P, s * 0.9));
    // 攝影機後視鏡：一片薄楔形
    S.pt = [7, 8]; both((s) => { e([[0.74, 1.29], [0.75, 1.325], [0.9, 1.318], [0.98, 1.292], [0.9, 1.28]], 0.07, 0.006, B, s * 0.985); if (hi) { S.side(s); S.box(s * 1.0, 1.307, 0.738, 0.03, 0.009, 0.004, M.GLASS); S.box(s * 1.05, 1.303, 0.86, 0.004, 0.003, 0.05, M.AMBER); } });
    // 車側小零件：充電埠的六角蓋、示廓燈
    S.pt = 0; if (hi) { const sp = pl(D, p1, V1, 0), hex = (r, m, d) => patch(seq(0, 5, 5).map((i) => sp(1.155 + Math.sin(i * 1.0472) * r, -1.62 + Math.cos(i * 1.0472) * r * 1.25)), m, d, [1, 0, 0], 1); hex(0.05, B, 0.0015); hex(0.044, P, 0.003); patch([sp(1.152, -1.585), sp(1.158, -1.585), sp(1.158, -1.655), sp(1.152, -1.655)], M.GLOW, 0.0045, [1, 0, 0], 1); const fr = pl(N2, a1, a0, 0); patch([fr(0.93, 2.36), fr(0.93, 2.325), fr(0.8, 2.36), fr(0.8, 2.39)], M.AMBER, 0.004, [1, 0, 0]); const rr = pl(U2, p2, p3, 0); patch([rr(0.93, -2.36), rr(0.93, -2.325), rr(0.8, -2.36), rr(0.8, -2.39)], M.TAIL, 0.004, [1, 0, 0]); }
    inner(S, 2.4, -2.4, [1.5, 2.4, 1.02], [-0.1, 0.9], 0.88, 0.12, 0.12); S.pt = 0; S.box(0, 1.04, 1.12, 0.86, 0.15, 0.015, B); // 引擎蓋掉了才看得到的防火牆
  }
  return { fold, hyalo: hyaloBuilder({ key, inner, M }) };
};
