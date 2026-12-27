// 光源前處理：每格最重要的 16 盞燈（給光追重取樣）+ 城市輻照體積（給霧與二次反彈）
import { EXT, WATER_Z } from './city.js';
export const CELL = EXT / 8, CELL_Y = [4.5, 16, 38, 90, -7], VOL = [Math.round(EXT * 2 / 7.75), 24, Math.round(EXT * 2 / 7.75)];
const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
export function prepLights(lights) {
  return lights.map((l) => { const { u, v } = l; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const a = Math.hypot(...n) || 1e-6; return { ...l, n: n.map((q) => q / a), area: a * 4, pow: lum(l.col) * a * 4 }; });
}
export function buildCells(L) {
  const K = 16, n = CELL * CELL * 5, imp = new Float32Array(n * K), idx = new Float32Array(n * K).fill(-1);
  L.forEach((l, id) => {
    const R = Math.min(70, Math.sqrt(l.pow / 0.02) + 10), c = l.c, i0 = Math.max(0, Math.floor((c[0] - R + EXT) / 16)), i1 = Math.min(CELL - 1, Math.floor((c[0] + R + EXT) / 16)), j0 = Math.max(0, Math.floor((c[2] - R + EXT) / 16)), j1 = Math.min(CELL - 1, Math.floor((c[2] + R + EXT) / 16));
    const under = c[1] < -1.2 && c[2] > WATER_Z; for (let y = under ? 4 : 0; y < (under ? 5 : 4); y++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * 16 - EXT - c[0], dy = CELL_Y[y] - c[1], dz = (j + 0.5) * 16 - EXT - c[2], d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) + 1e-3; let cs = (dx * l.n[0] + dy * l.n[1] + dz * l.n[2] + (l.two ? 0 : 9)) / (d + 9); cs = l.two ? Math.abs(cs) + 0.15 : cs; if (cs <= 0) continue;
      const w = l.pow * cs / (d2 + 60), o = ((y * CELL + j) * CELL + i) * K; if (w < 0.0012 || w <= imp[o + K - 1]) continue; let p = K - 1; while (p > 0 && imp[o + p - 1] < w) { imp[o + p] = imp[o + p - 1]; idx[o + p] = idx[o + p - 1]; p--; } imp[o + p] = w; idx[o + p] = id;
    }
  });
  return idx;
}
/** open：每格看得到多少天空（存在透明度），白天用 */
export function buildVolume(L, toHalf, open) {
  const [X, Y, Z] = VOL, a = new Float32Array(X * Y * Z * 3), sx = EXT * 2 / X, ys = []; for (let y = 0; y < Y; y++) ys.push(((y + 0.5) / Y) ** 2 * 240);
  for (const l of L) { if (l.c[1] < -1.2 && l.c[2] > WATER_Z) continue; // 地底的燈不照亮地面
    const R = Math.min(52, Math.sqrt(l.pow / 0.035) + 7), c = l.c, i0 = Math.max(0, Math.floor((c[0] - R + EXT) / sx)), i1 = Math.min(X - 1, Math.floor((c[0] + R + EXT) / sx)), j0 = Math.max(0, Math.floor((c[2] - R + EXT) / sx)), j1 = Math.min(Z - 1, Math.floor((c[2] + R + EXT) / sx));
    const [cx, cy, cz] = c, [nx, ny, nz] = l.n, [r, g, b] = l.col, R2 = R * R, K = l.area * 0.5 / Math.PI * (l.fog ?? 1), two = l.two;
    for (let y = 0; y < Y; y++) { const dy = ys[y] - cy; if (Math.abs(dy) > R) continue; for (let j = j0; j <= j1; j++) { const dz = (j + 0.5) * sx - EXT - cz, h2 = dy * dy + dz * dz; if (h2 > R2) continue; let o = (y * Z * X + j * X + i0) * 3; /* 之後轉成 z-y-x 排列 */ for (let i = i0; i <= i1; i++, o += 3) { const dx = (i + 0.5) * sx - EXT - cx, d2 = dx * dx + h2; if (d2 > R2) continue; let cs = (dx * nx + dy * ny + dz * nz) / (Math.sqrt(d2) + 1e-3); cs = two ? Math.abs(cs) * 0.8 + 0.2 : cs * 0.85 + 0.15; if (cs <= 0) continue; const f = 1 - d2 / R2, w = K * cs / (d2 + 16) * f * f; a[o] += r * w; a[o + 1] += g * w; a[o + 2] += b * w; } } }
  }
  const h = new Uint16Array(X * Y * Z * 4); for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const s = (y * Z * X + z * X + x) * 3, d = (z * Y * X + y * X + x) * 4, amb = 0.012; for (let k = 0; k < 3; k++) h[d + k] = toHalf(Math.min(a[s + k], 60) + amb * [0.8, 0.75, 1.1][k]); h[d + 3] = toHalf(open ? open[(z * Y + y) * X + x] : 1); }
  return h;
}
