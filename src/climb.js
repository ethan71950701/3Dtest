// 步行的立體碰撞：直接用城市的圖元當地板、牆與可攀爬的邊緣。第一次下車才建索引，之後只查腳邊那一格。
const CELL = 12, SKIP = new Set([6, 7, 10]); // 招牌、霓虹、燈具不擋人也不能踩
export const STEP = 0.55; // 直接跨得上去的高度
/** 點離圖元邊緣在 r 以內：圓柱用圓形算，不能用外框的方形，不然大圓樓的四角會多出看不見的牆 */
const over = (b, dx, dz, r) => (b.r ? dx * dx + dz * dz < (b.r + r) * (b.r + r) : Math.abs(b.c * dx - b.s * dz) < b.hx + r && Math.abs(b.s * dx + b.c * dz) < b.hz + r);
export class Climb {
  constructor(prims, solids) {
    this.S = solids; this.m = new Map(); for (const p of prims) {
      if ((p.type !== 0 && p.type !== 1) || SKIP.has(p.mat)) continue; const lo = p.y - p.hy; if ((lo > 60 && Math.min(p.hx, p.hz) < 0.8 && Math.max(p.hx, p.hz) < 0.9) || p.y + p.hy < 0.2 || Math.max(p.hx, p.hz) < 0.12) continue; const cy = p.type === 1, r = p.yaw && !cy ? Math.hypot(p.hx, p.hz) : 0, ex = Math.max(p.hx, r) + 0.6, ez = Math.max(cy ? p.hx : p.hz, r) + 0.6;
      const b = { x: p.x, z: p.z, r: cy ? p.hx : 0, hx: p.hx, hz: cy ? p.hx : p.hz, lo, hi: p.y + p.hy, c: p.yaw && !cy ? Math.cos(p.yaw) : 1, s: p.yaw && !cy ? Math.sin(p.yaw) : 0, floor: Math.min(cy ? p.hx : p.hz, p.hx) > 0.14, wall: p.hy > 0.1 && Math.max(p.hx, p.hz) > 0.16 && p.mat !== 11 };
      for (let i = Math.floor((p.x - ex) / CELL); i <= Math.floor((p.x + ex) / CELL); i++) for (let j = Math.floor((p.z - ez) / CELL); j <= Math.floor((p.z + ez) / CELL); j++) { const k = i * 4096 + j, l = this.m.get(k); if (l) l.push(b); else this.m.set(k, [b]); } }
  }
  near(x, z) { return this.m.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []; }
  /** 碰撞格網裡的方塊有多高（大樓當作無限高） */
  top(s) { if (s.top !== undefined) return s.top; if (s.up) return (s.top = 0); if (s.hx > 9 || s.hz > 9) return (s.top = 99); let t = 0; const c = Math.cos(s.yaw || 0), q = Math.sin(s.yaw || 0); for (const b of this.near(s.x, s.z)) { const dx = b.x - s.x, dz = b.z - s.z; if (b.lo < 6 && Math.abs(c * dx - q * dz) < s.hx + 0.1 && Math.abs(q * dx + c * dz) < s.hz + 0.1) t = Math.max(t, b.hi); } return (s.top = t || 99); }
  /** 腳下最高的落腳處；ground 是路面高度，max 是最高能算到哪裡 */
  floor(x, z, max, ground, r = 0.06) { let t = ground; for (const b of this.near(x, z)) { if (!b.floor || b.hi <= t || b.hi > max) continue; if (over(b, x - b.x, z - b.z, r)) t = b.hi; } return t; }
  /** 頭頂：從 from 往上到 to 之間有沒有東西 */
  room(x, z, from, to, r = 0.25) { for (const b of this.near(x, z)) { if (b.hi <= from || b.lo >= to) continue; if (over(b, x - b.x, z - b.z, r)) return b.lo; } return 0; }
  solid(x, z, feet, r) { if (feet > 7.5) return false; /* 屋頂上：碰撞格網只有平面範圍，改由圖元自己擋 */ for (const s of this.S.near(x, z)) { if (feet > this.top(s) - 0.12) continue; const c = Math.cos(s.yaw || 0), q = Math.sin(s.yaw || 0), dx = x - s.x, dz = z - s.z; if (Math.abs(c * dx - q * dz) < s.hx + r && Math.abs(q * dx + c * dz) < s.hz + r) return true; } return false; }
  /** 圓柱身體被牆推開：一次處理最深的那一個 */
  push(x, z, feet, r) {
    let hit = null; const one = (cx, cz, hx, hz, c, s) => { const dx = x - cx, dz = z - cz, a = c * dx - s * dz, b = s * dx + c * dz, qa = Math.max(-hx, Math.min(hx, a)), qb = Math.max(-hz, Math.min(hz, b)); let ea = a - qa, eb = b - qb, d = Math.hypot(ea, eb), k; if (d > r) return; if (d < 1e-4) { const oa = hx - Math.abs(a), ob = hz - Math.abs(b); if (oa < ob) { ea = Math.sign(a) || 1; eb = 0; k = oa + r; } else { ea = 0; eb = Math.sign(b) || 1; k = ob + r; } } else { ea /= d; eb /= d; k = r - d; } if (!hit || k > hit.d) hit = { nx: c * ea + s * eb, nz: -s * ea + c * eb, d: k }; };
    if (feet < 7.5) for (const s of this.S.near(x, z)) if (feet < this.top(s) - 0.12) one(s.x, s.z, s.hx, s.hz, Math.cos(s.yaw || 0), Math.sin(s.yaw || 0));
    for (const b of this.near(x, z)) if (b.wall && b.hi > feet + STEP && b.lo < feet + 1.68) { if (!b.r) { one(b.x, b.z, b.hx, b.hz, b.c, b.s); continue; } const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), k = b.r + r - d; if (k >= 0 && (!hit || k > hit.d)) hit = d > 1e-4 ? { nx: dx / d, nz: dz / d, d: k } : { nx: 1, nz: 0, d: k }; } return hit;
  }
  /** 前方有沒有搆得到、站得上去的邊緣：回傳 [x, z, 高度] */
  ledge(x, z, dx, dz, feet, reach, ground) {
    for (const k of [0.62, 0.95]) { const X = x + dx * k, Z = z + dz * k, t = this.floor(X, Z, feet + reach, -9, 0.05); if (t < feet + STEP) continue; const tx = x + dx * (k + 0.12), tz = z + dz * (k + 0.12); if (this.room(tx, tz, t + 0.05, t + 1.6, 0.2) || this.room(x, z, feet + 1.7, t + 1.6, 0.1) || this.solid(tx, tz, t, 0) || t < ground) continue; return [tx, tz, t]; } return null;
  }
}
