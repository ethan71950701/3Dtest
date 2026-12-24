// 高架與地下道的幾何、燈光與支柱。坡道是「剪切過的方塊」（city.js 的 add 收 slope），光追與點陣用同一份資料
import { WAYS, POSTS, CUTS, HW, segments, at, around } from './ways.js';

// 匝道背面（從對向開來會撞上的那一頭）：防撞桶與發亮的分流箭頭
function nose({ add, light, MAT, NEON }, q) {
  const e = q.nose, m = e > 0 ? q.b : q.a, put = (l, r) => (q.ax ? [m + e * r, q.c + l] : [q.c + l, m + e * r]), Y = NEON.yellow;
  for (let i = -5; i <= 5; i++) { const [x, z] = put(i * 1.2, 0.55); add(x, 0.55, z, 0.42, 0.55, 0.42, MAT.CLOTH, { cyl: true, col: i % 2 ? [0.32, 0.2, 0.01] : [0.03, 0.03, 0.03] }); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (const v of [-1, 1]) { const [x, z] = put(s * (1.5 + k * 1.5 + (0.28)), 0.62); add(x, 1.65 + v * 0.2, z, q.ax ? 0.05 : 0.3, 0.09, q.ax ? 0.3 : 0.05, MAT.NEON, { col: Y, em: 9, prm: 0 }); }
  const [x, z] = put(0, 1.1); light([x, 1.65, z], q.ax ? [0, 0, 4] : [4, 0, 0], [0, 0.3, 0], Y.map((v) => v * 7), { two: true, off: 0.2 });
}
export function buildWays({ add, light, solids, MAT, NEON, R, tiles, halfW, P, N, RAIL_Z, lamp }) {
  const beam = (a, b, hx, hy, mat, o = {}, ext = 0.25) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1e-3, k = (b[1] - a[1]) / l; return add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, hx, hy, l / 2 + ext, mat, { ...o, yaw: Math.atan2(dx, dz), slope: Math.abs(k) < 1e-4 ? 0 : k }); };
  const off = (q, lat, y) => [q.x + lat * q.tz, y, q.z - lat * q.tx], dk = { col: [0.045, 0.045, 0.05] }, con = { col: [0.1, 0.1, 0.105] };
  // 某點能不能立柱：街廓內，或寬路的正中央；不能壓到路口、匝道與別條路
  const footing = (w, x, z, h) => { const i = Math.round(x / P), j = Math.round(z / P), dx = Math.abs(x - i * P), dz = Math.abs(z - j * P), inX = dx < halfW(i) + 1.6, inZ = dz < halfW(j) + 1.6; if (inX && inZ) return false; if ((inX && !(dx < 0.5 && halfW(i) > 10)) || (inZ && !(dz < 0.5 && halfW(j) > 10))) return false; if (Math.abs(z - RAIL_Z) < 5) return false; return !around(x, z).some((q) => q.w !== w && Math.abs(q.lat) < q.hw + 2 && !q.end && q.h < h && (q.h > -0.5 || q.top === null)); };
  for (const q of CUTS) nose({ add, light, MAT, NEON }, q);
  for (const w of WAYS) {
    const C = NEON[w.col], C2 = NEON[w.col === 'cyan' ? 'pink' : 'cyan'], at3 = (s, lat, dy) => { const q = at(w.id, s, lat); return [q, q.x, q.y + dy, q.z]; };
    for (const g of segments(w)) {
      const { a, b } = g, k = Math.abs(g.k), low = w.up && Math.min(a.h, b.h) < 3.6, hy = low ? (g.h + 0.15 + k * g.len / 2) / 2 : 0.45, open = !w.up && g.top === null && a.top === null && b.top === null, flat0 = Math.max(Math.abs(a.h), Math.abs(b.h)) < 0.35, lift = w.up ? 0.02 : 0;
      beam([a.x, a.h - hy + lift, a.z], [b.x, b.h - hy + lift, b.z], g.hw + 0.4, hy, MAT.ROAD, { col: [0.05, 0.05, 0.055], prm: (a.s + b.s) / 2 });
      for (const e of [-1, 1]) {
        const P0 = (lat, dy) => off(a, e * (a.hw + lat), a.h + dy), P1 = (lat, dy) => off(b, e * (b.hw + lat), b.h + dy);
        if (w.up) {
          if (flat0) continue; beam(P0(0.2, 0.42), P1(0.2, 0.42), 0.18, 0.44, MAT.CONCRETE, { col: [0.12, 0.12, 0.125] }); beam(P0(0.43, 0.5), P1(0.43, 0.5), 0.035, 0.06, MAT.NEON, { col: C, em: 7 }); beam(P0(0.01, 0.62), P1(0.01, 0.62), 0.03, 0.035, MAT.NEON, { col: C, em: 6 }); beam(P0(0.2, 1.05), P1(0.2, 1.05), 0.05, 0.05, MAT.DARK, dk);
          if (!low) { beam(P0(-2.4, -1.35), P1(-2.4, -1.35), 0.34, 0.5, MAT.DARK, { col: [0.06, 0.06, 0.07] }); }
        } else if (open) { // 引道：擋土牆高出地面一截，兼作護欄
          const lo = Math.min(a.h, b.h) - 0.3, top = 0.95, A = off(a, e * (a.hw + 0.25), (lo + top) / 2), B = off(b, e * (b.hw + 0.25), (lo + top) / 2); if (Math.max(a.h, b.h) > -0.02) { if (flat0) continue; } beam(A, B, 0.25, (top - lo) / 2, MAT.CONCRETE, { col: [0.13, 0.13, 0.135] }); const y = 0.97; beam(off(a, e * (a.hw + 0.25), y), off(b, e * (b.hw + 0.25), y), 0.27, 0.05, MAT.DARK, dk); beam(off(a, e * (a.hw - 0.02), 0.72), off(b, e * (b.hw - 0.02), 0.72), 0.03, 0.06, MAT.NEON, { col: C, em: 8 });
        } else {
          const H = Math.max(g.top ?? 0, a.top ?? -9, b.top ?? -9) - g.h, hall = g.hw > HW + 5; beam(P0(0.25, H / 2), P1(0.25, H / 2), 0.25, H / 2 + 0.25, hall ? MAT.METAL : MAT.CONCRETE, { col: hall ? [0.1, 0.07, 0.06] : [0.13, 0.125, 0.12] }); beam(P0(-0.12, 0.35), P1(-0.12, 0.35), 0.14, 0.42, MAT.CONCRETE, { col: [0.15, 0.15, 0.15] }); beam(P0(-0.03, 1.5), P1(-0.03, 1.5), 0.035, 0.07, MAT.NEON, { col: C, em: 7 }); beam(P0(-0.35, H - 0.35), P1(-0.35, H - 0.35), 0.16, 0.16, MAT.DARK, { col: [0.13, 0.08, 0.05] }); }
      }
      if (!w.up && !open) { // 天花板：洞口那一小段拉平，貼在地面下
        const mouth = a.top === null || b.top === null; if (mouth) beam([a.x, -0.3, a.z], [b.x, -0.3, b.z], g.hw + 0.5, 0.24, MAT.CONCRETE, con); else beam([a.x, a.top + 0.18, a.z], [b.x, b.top + 0.18, b.z], g.hw + 0.5, 0.2, MAT.CONCRETE, { col: [0.075, 0.075, 0.08] });
        if (mouth) { const q = a.top === null ? a : b, d = a.top === null ? -1 : 1, yaw = Math.atan2(q.tx, q.tz), px = q.x + q.tx * d * 0.3, pz = q.z + q.tz * d * 0.3; add(px, 0.55, pz, HW + 0.9, 1.05, 0.3, MAT.DARK, { ...dk, yaw }); add(px + q.tx * d * 0.36, 2.5, pz + q.tz * d * 0.36, 4.4, 1.1, 0.12, MAT.SIGN, { yaw, prm: tiles.h(), em: 4, col: [1, 1, 1] }); add(px, 2.5, pz, 4.7, 1.3, 0.2, MAT.DARK, { ...dk, yaw }); add(px + q.tx * d * 0.34, -0.42, pz + q.tz * d * 0.34, HW, 0.06, 0.04, MAT.NEON, { yaw, col: C, em: 12 }); light([px + q.tx * d * 0.6, 0.2, pz + q.tz * d * 0.6], [q.tz * d * 5, 0, -q.tx * d * 5], [0, 0.3, 0], C.map((v) => v * 5), { two: true, off: 0.1 }); }
      }
    }
    // 入口門架：上高架是向上箭頭，下隧道是向下箭頭
    for (const d of [1, -1]) { const q = at(w.id, d > 0 ? 9 : w.L - 9), yaw = Math.atan2(q.tx, q.tz), lat = (l, y, b = 0) => [q.x + l * q.tz - q.tx * d * b, y, q.z - l * q.tx - q.tz * d * b], y0 = 6.3, v = w.up ? 1 : -1; for (const e of [-1, 1]) { const p = lat(e * (HW + 0.75), 3.5); add(p[0], p[1], p[2], 0.15, 3.5, 0.15, MAT.METAL, { col: [0.08, 0.08, 0.09], yaw }); solids.push({ x: p[0], z: p[2], hx: 0.17, hz: 0.17 }); const g = lat(e * (HW + 0.75), 2.2, 0.17); add(...g, 0.05, 1.7, 0.03, MAT.NEON, { col: C, em: 9, yaw }); }
      add(q.x, 7, q.z, HW + 0.9, 0.12, 0.14, MAT.METAL, { col: [0.08, 0.08, 0.09], yaw }); { const p = lat(0, y0, 0.02); add(...p, 2.1, 0.62, 0.08, MAT.DARK, { ...dk, yaw }); } for (const l of [-1.15, 0, 1.15]) for (const e of [-1, 1]) beam(lat(l, y0 + v * 0.3, 0.14), lat(l + e * 0.5, y0 - v * 0.3, 0.14), 0.03, 0.09, MAT.NEON, { col: C, em: 11 }, 0.01); const p = lat(0, y0, 0.3); light(p, [q.tz * d * 2, 0, -q.tx * d * 2], [0, 0.4, 0], C.map((c) => c * 9), { two: true, off: 0.1 }); }
    // 沿線重複的東西
    if (w.up) {
      let n = 0; for (let s = 22; s < w.L - 18; s += 27, n++) { const e = n % 2 ? 1 : -1, [q, x, y, z] = at3(s, e * (HW + 0.45), 2.7), yaw = Math.atan2(q.tx, q.tz), lc = lamp(x, z); add(x, y, z, 0.08, 2.7, 0.08, MAT.DARK, { ...dk, yaw }); const [, ax, ay, az] = at3(s, e * (HW - 0.5), 5.35); add(ax, ay, az, 1.05, 0.07, 0.07, MAT.DARK, { ...dk, yaw }); const [, hx, ly, hz] = at3(s, e * (HW - 1.4), 5.27); add(hx, ly, hz, 0.7, 0.05, 0.16, MAT.LAMP, { col: lc, em: 22, yaw }); light([hx, ly - 0.1, hz], [q.tz * 0.7, 0, -q.tx * 0.7], [q.tx * 0.2, 0, q.tz * 0.2], lc.map((v) => v * 115), { fog: 0.6 }); }
      let last = -99; for (let s = 36; s < w.L - 34; s += 2) { const q = at(w.id, s); if (q.y < 4.6 || s - last < 23 || !footing(w, q.x, q.z, q.y)) continue; last = s; const yaw = Math.atan2(q.tx, q.tz), H = q.y - 1.85; add(q.x, H / 2 - 0.1, q.z, 0.85, H / 2 + 0.1, 0.85, MAT.CONCRETE, { ...con, yaw }); add(q.x, q.y - 1.6, q.z, 4.4, 0.42, 0.95, MAT.CONCRETE, { ...con, yaw }); add(q.x, 2.4, q.z, 0.9, 0.08, 0.9, MAT.NEON, { col: C, em: 6, yaw }); solids.push({ x: q.x, z: q.z, hx: 0.95, hz: 0.95 }); light([q.x, q.y - 2.1, q.z], [q.tz * 4, 0, -q.tx * 4], [q.tx * 0.3, 0, q.tz * 0.3], C.map((v) => v * 6)); }
      for (let s = 150; s < w.L - 120; s += 235) { const [q, x, y, z] = at3(s, 0, 6.6), yaw = Math.atan2(q.tx, q.tz); add(x, y + 1.35, z, HW + 0.7, 0.18, 0.18, MAT.METAL, { col: [0.07, 0.07, 0.08], yaw }); for (const e of [-1, 1]) { const [, px, py, pz] = at3(s, e * (HW + 0.6), 4); add(px, py, pz, 0.16, 4, 0.16, MAT.METAL, { col: [0.07, 0.07, 0.08], yaw }); const [, gx, gy, gz] = at3(s, e * 2.9, 6.6); add(gx, gy, gz, 2.6, 0.65, 0.14, MAT.SIGN, { prm: tiles.h(), em: 3.6, col: [1, 1, 1], yaw }); } }
    } else {
      let n = 0; for (let s = 14; s < w.L - 12; s += 12, n++) { const q = at(w.id, s), t = w.S[q.i].top, t2 = w.S[Math.min(w.n, q.i + 1)].top; if (t === null || t2 === null) continue; const yaw = Math.atan2(q.tx, q.tz), top = Math.min(t, t2) - 0.12, warm = NEON[w.id === 'deep' ? 'warm' : 'white'], hall = q.hw > HW + 5, U = [q.tz, 0, -q.tx], F = [q.tx, 0, q.tz];
        for (const l of hall ? [-9, 0, 9] : [0]) { const x = q.x + l * U[0], z = q.z + l * U[2]; add(x, top, z, 1.5, 0.06, 0.16, MAT.LAMP, { col: warm, em: 11, yaw }); light([x, top - 0.1, z], [U[0] * 1.5, 0, U[2] * 1.5], [F[0] * 0.25, 0, F[2] * 0.25], warm.map((v) => v * 120)); }
        for (const e of [-1, 1]) { const p = off(q, e * (q.hw - 0.14), q.y + 1.5); light(p, [F[0] * e * 5.6, 0, F[2] * e * 5.6], [0, 0.09, 0], C.map((v) => v * 11)); } // 牆上霓虹線染到路面
        if (n % 2 === 0 && !hall) for (const e of [-1, 1]) { const p = off(q, e * (q.hw - 0.06), 0), h2 = (top - q.y) / 2 - 0.35; add(p[0], q.y + h2 + 0.8, p[2], 0.05, h2 - 0.25, 0.09, MAT.NEON, { col: C2, em: 6, yaw }); light([p[0] - e * U[0] * 0.12, q.y + h2 + 0.8, p[2] - e * U[2] * 0.12], [F[0] * e * 0.2, 0, F[2] * e * 0.2], [0, h2, 0], C2.map((v) => v * 15), { two: true, off: 0.1 }); }
        if (n % 5 === 2) { const e = n % 2 ? 1 : -1, p = off(q, e * (q.hw - 0.12), 0); add(p[0], q.y + 2.95, p[2], 0.08, hall ? 1.35 : 0.8, hall ? 5.4 : 3.2, MAT.SIGN, { prm: tiles.h(), em: 4, col: [1, 1, 1], yaw }); light([p[0] - e * U[0] * 0.2, q.y + 2.95, p[2] - e * U[2] * 0.2], [F[0] * e * 3, 0, F[2] * e * 3], [0, 0.7, 0], C2.map((v) => v * 2.4), { two: true, off: 0.1 }); } }
      for (const q of POSTS) if (q.id === w.id) { add(q.x, q.y + 3.1, q.z, 0.7, 3.2, 0.7, MAT.CONCRETE, { ...con, yaw: at(w.id, q.s).tx ? Math.atan2(at(w.id, q.s).tx, at(w.id, q.s).tz) : 0 }); add(q.x, q.y + 1.9, q.z, 0.78, 0.09, 0.78, MAT.NEON, { col: C, em: 7, cyl: false, yaw: Math.atan2(at(w.id, q.s).tx, at(w.id, q.s).tz) }); }
    }
  }
}
