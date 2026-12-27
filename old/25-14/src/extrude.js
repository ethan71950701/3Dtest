// 共用網格工具：把側面輪廓（z, y）擠出成有倒角的實體。獨立成檔，避免 guns / carmesh / shell 互相引用。
import * as THREE from 'three';
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const tri = (S, a, b, c, m, out) => (dot(cross(sub(b, a), sub(c, a)), out) < 0 ? S.tri(a, c, b, m) : S.tri(a, b, c, m)), quad = (S, a, b, c, d, m, out) => { tri(S, a, b, c, m, out); tri(S, a, c, d, m, out); };
export function ext(S, P, hw, bev, m, x = 0) {
  const V = P.map(([z, y]) => new THREE.Vector2(z, y)); if (THREE.ShapeUtils.area(V) < 0) V.reverse(); const n = V.length, nr = V.map((p, i) => { const q = V[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y) || 1; return [(q.y - p.y) / l, -(q.x - p.x) / l]; });
  const I = V.map((p, i) => { const a = nr[(i + n - 1) % n], b = nr[i], k = bev / Math.max(0.4, 1 + a[0] * b[0] + a[1] * b[1]); return [p.x - (a[0] + b[0]) * k, p.y - (a[1] + b[1]) * k]; }), T = THREE.ShapeUtils.triangulateShape(V, []);
  for (const s of [1, -1]) for (const t of T) { const [a, b, c] = t.map((i) => [x + s * hw, I[i][1], I[i][0]]); tri(S, a, b, c, m, [s, 0, 0]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, o = [0, nr[i][1], nr[i][0]], w = hw - bev, p = V[i], q = V[j]; quad(S, [x + w, p.y, p.x], [x + w, q.y, q.x], [x - w, q.y, q.x], [x - w, p.y, p.x], m, o); for (const s of [1, -1]) quad(S, [x + s * w, p.y, p.x], [x + s * w, q.y, q.x], [x + s * hw, I[j][1], I[j][0]], [x + s * hw, I[i][1], I[i][0]], m, [s, o[1], o[2]]); }
}
