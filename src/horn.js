// 車流的喇叭：被玩家擋住太久、被高速擦過、被撞到時按。兩個音疊在一起，大車比較低沉；距離與左右依鏡頭計算。
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
export class Horn {
  /** o：E tr pl audio */
  constructor(o) { Object.assign(this, o); this.cool = 0; this.m = new WeakMap(); const f = this.pl.onBump; this.pl.onBump = (imp, car) => { f?.(imp, car); if (car && imp > 0.14 && !car.wreck && !car.down && this.tr.cars.includes(car)) this.blow(car, rnd(0.5, 0.9)); }; }
  /** 按一聲；n 段短音 */
  blow(c, len, n = 1) {
    const A = this.audio; if (!A?.on || A.paused || this.cool > 0) return false; const k = this.E.cam, e = k.matrixWorld.elements, dx = c.x + (c.ox || 0) - k.position.x, dz = c.z + (c.oz || 0) - k.position.z, d = hyp(dx, dz); if (d > 70) return false;
    const m = this.of(c), g = 0.2 / (1 + (d / 13) ** 1.6), pan = clamp((dx * e[0] + dz * e[2]) / Math.max(d, 4), -0.85, 0.85), t = A.c.currentTime + 0.02; for (let i = 0; i < n; i++) for (const r of [1, m.r]) A.tone(A.fx, t + i * (len + 0.09), m.f * r, len, { type: 'sawtooth', shape: 'pad', rel: 0.06, g, cut: 900 + 1500 / (1 + d / 20), pan, atk: 0.012, rev: 0.12 }); this.cool = 0.5 + len * n; return true;
  }
  of(c) { let m = this.m.get(c); if (!m) { const big = this.big.has(c.kind); this.m.set(c, m = { f: big ? rnd(165, 190) : rnd(330, 420), r: Math.random() < 0.5 ? 1.26 : 1.19, t: 0, wait: rnd(1.6, 3.8), n: 0, near: 0 }); } return m; }
  update(dt) {
    this.cool -= dt; const p = this.pl, v = hyp(p.vx || 0, p.vz || 0), y = p.y + (p.foot?.h || 0);
    for (const c of this.tr.cars) {
      const x = p.x - c.x - (c.ox || 0), z = p.z - c.z - (c.oz || 0); if (Math.abs(x) + Math.abs(z) > 26 || Math.abs((c.y || 0) - y) > 2.5 || c.wreck || c.halt) continue; const s = Math.sin(c.yaw), q = Math.cos(c.yaw), fw = x * s + z * q, lat = Math.abs(x * q - z * s), m = this.of(c);
      if (fw > 0 && fw < 10.5 && lat < 2.4 && Math.abs(c.v) < 1.2 && v < 2.5) { if ((m.t += dt) > m.wait && this.blow(c, m.n > 1 ? rnd(0.7, 1.3) : rnd(0.12, 0.2), m.n > 1 ? 1 : 2)) { m.n++; m.t = 0; m.wait = rnd(2.2, 5); } } else { m.t = Math.max(0, m.t - dt * 2); if (!m.t) m.n = 0; }
      const d = hyp(x, z); m.near -= dt; if (!p.foot && v > 17 && d < 4.6 && m.near <= 0) { m.near = 8; if (Math.random() < 0.55) this.blow(c, rnd(0.45, 0.8)); }
    }
  }
}
