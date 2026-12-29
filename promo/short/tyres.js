// 輪胎：貼著路面滾。遊戲把輪子焊在車身上，車身一傾斜外側輪子就離地；別的車的轉速是用座標湊的，方向不對時還會倒著轉。
// 這裡在畫之前把每個輪子的矩陣重擺：高度與坡度照路面（車身的側傾、點頭只留在車身上），轉角＝實際滾過的距離 ÷ 輪胎半徑。
// 車子可以另外帶：rp 路面坡度、ry 路面高度（沒有就用 0 與車子的 y）、slip 後輪空轉的倍數（甩尾用）
const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; }, tp = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; }, ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
export function tyres({ E, pl, tr, game, TYPES }) {
  const WH = TYPES.length, NW = TYPES.filter((t) => t.rim).length + TYPES.length, old = new Map(), cars = () => (pl.foot ? [] : [pl]).concat(game.rivals, tr.cars, game.cops), last = new Map();
  return {
    /** 每格一次：照實際移動的距離累加轉角 */
    roll(dt) { for (const c of cars()) { const T = TYPES[c.kind ?? 0]; if (!T?.r) continue; const p = last.get(c), x = c.x, z = c.z; last.set(c, [x, z]); if (!p) continue; let dx = x - p[0], dz = z - p[1]; if (Math.hypot(dx, dz) > 9) { dx = dz = 0; } const f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), all = Math.hypot(dx, dz) * (Math.sign(f) || 1); c.wF = (c.wF || 0) + f / T.r; c.wR = (c.wR || 0) + (c.slip ? Math.max(all, f) * c.slip : f) / T.r; } },
    pose() {
      const d = E.instData; if (!d) return; const near = cars().filter((c) => TYPES[c.kind ?? 0]?.r && c.wF !== undefined);
      for (let k = WH; k < E.carMesh.length && k <= NW; k++) { const q = E.carMesh[k]; if (!q?.id || !q.n && !q.m?.geometry?.instanceCount) continue; const cnt = q.n || q.m.geometry.instanceCount;
        for (let i = 0; i < cnt; i++) { const o = q.id.array[i] * 32, X = d[o + 3], Y = d[o + 7], Z = d[o + 11]; let c = null, D = 9; for (const e of near) { const v = Math.hypot(e.x - X, e.z - Z) + Math.abs((e.y || 0) - Y + 0.4); if (v < D) { D = v; c = e; } } if (!c || D > 3.4) continue;
          const T = TYPES[c.kind ?? 0], me = c === pl, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), vx = X - c.x, vz = Z - c.z, lx = vx * cs - vz * sn, lz = vx * sn + vz * cs, front = lz > 0, bike = T.bike, side = bike ? 0 : Math.sign(lx), key = (front ? 1 : 0) + (side > 0 ? 2 : 0);
          const st0 = me && front ? (bike ? Math.max(-0.2, Math.min(0.2, pl.steer)) : pl.steer) : 0, st = front ? (me ? st0 : c.steer || 0) : 0, sp0 = me ? pl.spin : c.brake < 0 ? 0 : (c.x + c.z) / T.r, sp = front ? c.wF : c.wR;
          const B = mul(mul(ry(c.yaw), rx(c.pitch || 0)), rz(c.roll || 0)), W = [0, 1, 2].map((a) => [d[o + a * 4], d[o + a * 4 + 1], d[o + a * 4 + 2]]).flat(), base = mul(rx(-sp0), mul(ry(-st0), mul(tp(B), W))), lean = bike ? c.roll || 0 : 0, N = mul(mul(ry(c.yaw), rx(c.rp || 0)), rz(lean)), out = (a) => mul(mul(N, ry(st)), mul(rx(a), base));
          const h = mul(N, [0, 0, 0, 0, 0, 0, 0, 0, 0]), L = [bike ? lx * 0 : side * T.tx, T.r, front ? T.wf : T.wr], P = [0, 1, 2].map((a) => N[a * 3] * L[0] + N[a * 3 + 1] * L[1] + N[a * 3 + 2] * L[2]); void h; const M = out(sp), pos = [c.x + P[0], (c.ry ?? c.y ?? 0) + P[1], c.z + P[2]];
          const id = old.get(c) || old.set(c, {}).get(c), pv = id[key], jump = !pv || Math.hypot(pv[0] - pos[0], pv[2] - pos[2]) > 9, back = Math.max(-0.7, Math.min(0.7, jump ? 0 : sp - pv[3])), Mp = out(sp - back), pp = jump ? pos : pv;
          for (let a = 0; a < 3; a++) { for (let b = 0; b < 3; b++) { d[o + a * 4 + b] = M[a * 3 + b]; d[o + 12 + a * 4 + b] = Mp[a * 3 + b]; } d[o + a * 4 + 3] = pos[a]; d[o + 12 + a * 4 + 3] = pp[a]; } id[key] = [...pos, sp]; } }
    } };
}
