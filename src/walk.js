// 步行帶路：目標在建築另一側時，找一條真的走得過去的路（只看地面的牆與大型物件），畫在小地圖上，地上也有光點。
const hyp = Math.hypot, R = 0.5, MAX = 14000;
/** 兩點之間能不能直走 */
export function straight(S, a, b, r = R) { const l = hyp(b.x - a.x, b.z - a.z), n = Math.ceil(l / 0.6); for (let i = 1; i < n; i++) if (S.inside(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, r)) return false; return true; }
/** 一公尺一格的 A*。目標本身常常貼著牆，走到 near 公尺內就算到；找不到回傳 null */
export function walkPath(S, a, b, near = 2.2) {
  const D = hyp(b.x - a.x, b.z - a.z), W = 4096, id = (i, j) => (i + 2048) * W + j + 2048, open = [], cost = new Map(), from = new Map(), shut = new Set(), wall = new Map();
  const hit = (i, j) => { const k = id(i, j); let v = wall.get(k); if (v === undefined) wall.set(k, (v = S.inside(a.x + i, a.z + j, R))); return v; }, h = (i, j) => hyp(a.x + i - b.x, a.z + j - b.z);
  const push = (f, i, j) => { let n = open.push([f, i, j]) - 1; while (n > 0) { const p = (n - 1) >> 1; if (open[p][0] <= open[n][0]) break; [open[p], open[n]] = [open[n], open[p]]; n = p; } };
  const pop = () => { const t = open[0], e = open.pop(); if (open.length) { open[0] = e; let n = 0; for (; ;) { let c = 2 * n + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[n][0] <= open[c][0]) break; [open[c], open[n]] = [open[n], open[c]]; n = c; } } return t; };
  cost.set(id(0, 0), 0); push(D, 0, 0); let end = null;
  for (let n = 0; open.length && n < MAX; n++) {
    const [, i, j] = pop(), k = id(i, j); if (shut.has(k)) { n--; continue; } shut.add(k); if (h(i, j) < near) { end = k; break; }
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const x = i + u, y = j + v, q = id(x, y); if (shut.has(q) || hit(x, y) || (u && v && (hit(i, y) || hit(x, j)))) continue; const g = cost.get(k) + (u && v ? 1.414 : 1); if (g < (cost.get(q) ?? Infinity)) { cost.set(q, g); from.set(q, k); push(g + h(x, y), x, y); } }
  }
  if (end === null) return null; const L = [{ x: b.x, z: b.z }]; for (let k = end; k !== undefined; k = from.get(k)) L.push({ x: a.x + Math.floor(k / W) - 2048, z: a.z + k % W - 2048 }); L.reverse();
  const out = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = Math.min(L.length - 1, i + 40); while (j > i + 1 && !straight(S, L[i], L[j], R - 0.05)) j--; out.push(L[j]); i = j; } return out; // 拉直
}
/** 走路時的路線；一秒最多重找一次 */
export class Walk {
  constructor() { this.path = null; this.t = 0; this.to = null; }
  clear() { this.path = null; this.to = null; this.t = 0; }
  update(dt, S, p, t) {
    const d = t ? hyp(t.x - p.x, t.z - p.z) : 0; if (!t || d < 7 || d > 170 || Math.abs(p.y || 0) > 2.5 || (p.foot?.h || 0) > 2.5 || Math.abs(t.y || 0) > 3 || p.on) { this.clear(); return null; }
    const moved = !this.to || hyp(this.to.x - t.x, this.to.z - t.z) > 3; if ((this.t -= dt) <= 0 || moved) { this.t = 1; let L = this.path; while (L && !moved && L.length > 2 && straight(S, p, L[2])) L.splice(1, 1); if (moved || !L || !straight(S, p, L[1])) { this.path = straight(S, p, t) ? null : walkPath(S, p, t); this.to = { x: t.x, z: t.z }; } }
    if (this.path) this.path[0] = { x: p.x, z: p.z }; return this.path;
  }
  get len() { let l = 0; for (let i = 1; i < this.path?.length; i++) l += hyp(this.path[i].x - this.path[i - 1].x, this.path[i].z - this.path[i - 1].z); return l; }
  /** 地上的光點：前面 30 公尺，每 5 公尺一個 */
  get dots() { const L = this.path, o = []; if (!L) return o; let s = 5; for (let i = 1; i < L.length && o.length < 6; i++) { const a = L[i - 1], b = L[i], l = hyp(b.x - a.x, b.z - a.z); while (s <= l && o.length < 6) { o.push({ x: a.x + (b.x - a.x) * s / l, z: a.z + (b.z - a.z) * s / l, r: 0.32, kind: 'dot', col: [1.6, 1.2, 0.05] }); s += 5; } s -= l; } return o; }
}
