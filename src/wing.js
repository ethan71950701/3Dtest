// 滑翔翼：從高處跳下時在空中再按一次跳就張開，再按一次收起。看哪裡就往哪裡飛；按前進會俯衝加速，後退會放慢、飄得更遠。
import { groundY } from './vehicles.js';
import { RIM, WATER_Z } from './city.js';
import { surface } from './ways.js';
export const WING = 19; // TYPES 裡的索引
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const wingBuilders = ({ M }) => ({
  /** 三角翼，原點在握把；機頭朝 +z */
  wing(S, hi) {
    const N = [0, 1.24, 1.3], K = [0, 1.36, -0.75], L = (s) => [s * 2.55, 1.02, -1.05], V = (s, u) => { const a = L(s); return [a[0] * u, K[1] + (a[1] - K[1]) * u + 0.1 * Math.sin(u * 3.14), K[2] + (a[2] - K[2]) * u - 0.22 * Math.sin(u * 3.14)]; }, F = (s, u) => { const a = L(s); return [N[0] + a[0] * u, N[1] + (a[1] - N[1]) * u + 0.12 * Math.sin(u * 3.14), N[2] + (a[2] - N[2]) * u]; }, n = hi ? 8 : 3;
    for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = F(s, i / n), b = F(s, (i + 1) / n), c = V(s, (i + 1) / n), d = V(s, i / n), m = i > n * 0.62 ? M.PAINT : M.BLACK, dn = (p) => [p[0], p[1] - 0.015, p[2]]; for (const [q, o] of [[[a, b, c, d], s < 0], [[a, b, c, d].map(dn), s > 0]]) S.quad(...(o ? q : q.reverse()), m); if (hi) { const e = 0.022, g = [[a[0], a[1] - 0.02, a[2]], [b[0], b[1] - 0.02, b[2]], [b[0], b[1] - 0.02 - e, b[2] - e], [a[0], a[1] - 0.02 - e, a[2] - e]]; S.quad(...g, M.GLOW); S.quad(...g.slice().reverse(), M.GLOW); } }
    const bar = (a, b, r, m) => { const k = hi ? 6 : 2; for (let i = 0; i <= k; i++) { const t = i / k; S.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, r + Math.abs(b[0] - a[0]) / k / 2, r + Math.abs(b[1] - a[1]) / k / 2, r + Math.abs(b[2] - a[2]) / k / 2, m); } };
    bar([0, 1.22, 1.25], [0, 1.33, -0.7], 0.016, M.RIM); S.box(0, 0, 0.12, 0.42, 0.018, 0.018, M.RIM); S.box(0.36, 0, 0.12, 0.07, 0.027, 0.027, M.BLACK, { mirror: true }); for (const s of [1, -1]) bar([s * 0.42, 0, 0.12], [0, 1.27, 0.3], 0.006, M.RIM);
    S.box(0, 1.22, 1.3, 0.05, 0.02, 0.04, M.GLOW); for (const s of [1, -1]) S.box(s * 2.5, 1.02, -0.98, 0.05, 0.02, 0.1, s > 0 ? M.BARR : M.BARB);
  },
});
export class Wing {
  /** foot：Foot；clear(foot) 為腳下淨空 */
  constructor(foot) { this.f = foot; const p = foot.pl; this.a = Math.hypot(p.vx, p.vz) > 2 ? Math.atan2(p.vx, p.vz) : p.yaw; this.v = clamp(Math.hypot(p.vx, p.vz), 7, 20); this.sink = Math.min(2, -foot.vh); this.fall = -foot.vh; this.roll = 0; this.t = 0; this.dash = 0; this.cd = 0; foot.audio.sfx('leap'); }
  step(dt, i) {
    const f = this.f, p = f.pl, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; this.t += dt; this.cd -= dt; p.hit = Math.max(0, p.hit - dt * 2.4); f.safe -= dt; if (i.s) p.yaw = wrap(p.yaw + i.s * dt * 1.25);
    if (i.run && !this.held && this.cd <= 0) { const w = f.game?.ware?.has('wing'); this.dash = w ? 0.75 : 0.5; this.cd = w ? 1.5 : 3; f.audio.sfx('leap'); } this.held = i.run; this.dash = Math.max(0, this.dash - dt); // 快跑鍵：空中衝刺，三秒一次
    let want = p.yaw; { const L = 26, ox = Math.abs(p.x) > RIM - L ? -Math.sign(p.x) : 0, oz = p.z > RIM - L ? -1 : p.z < WATER_Z + L ? 1 : 0; if (ox || oz) { const vx = Math.sin(this.a), vz = Math.cos(this.a); if ((ox && vx * ox < 0.3) || (oz && vz * oz < 0.3)) want = Math.atan2(ox || vx, oz || vz); } } // 城市邊緣：風把人往回帶
    const d = wrap(want - this.a), tr = clamp(d * 2.4, -1.5, 1.5); this.a = wrap(this.a + tr * dt); this.roll += (clamp(-tr * 0.42, -0.5, 0.5) - this.roll) * Math.min(1, dt * 5);
    const dive = clamp(i.f, -1, 1), V = (dive > 0 ? 13 + 8 * dive : 13 + 5 * dive) + (this.dash > 0 ? 14 : 0), Sk = dive > 0 ? 2 + 4.6 * dive : 2 + 0.7 * dive; this.v += (V - this.v) * Math.min(1, dt * (this.dash > 0 ? 6 : 1.1)); this.sink += (Sk - (this.dash > 0 ? 3.5 : 0) - this.sink) * Math.min(1, dt * 1.6); this.fall += (this.sink - this.fall) * Math.min(1, dt * 3.4);
    for (let k = 0; k < n; k++) {
      p.vx = Math.sin(this.a) * this.v; p.vz = Math.cos(this.a) * this.v; p.x += p.vx * h; p.z += p.vz * h; const g0 = p.y; p.y = groundY(p.x, p.z); let y = g0 + f.h - this.fall * h; for (let t = 0; t < 3; t++) { const b = f.sky.hit(p.x, p.z, 0.4, y + 0.45, y + 1.8); if (!b) break; p.x += b.nx * b.d; p.z += b.nz * b.d; const vn = Math.sin(this.a) * b.nx + Math.cos(this.a) * b.nz; if (vn < 0) { const hit = -vn * this.v; const vx = Math.sin(this.a) - b.nx * vn * 1.15, vz = Math.cos(this.a) - b.nz * vn * 1.15; this.a = Math.atan2(vx, vz); this.v = Math.max(5, this.v * (1 + vn * 0.7)); if (hit > 9) { p.hit = Math.max(p.hit, 0.3); f.audio.sfx('step'); } } } // 撞牆：順著牆面滑開
      const fl = Math.max(p.y, f.climb.floor(p.x, p.z, y + 0.6, p.y), f.sky.floor(p.x, p.z, y + 0.5, 0.05)); if (y <= fl + 0.02) { const w = surface(p.x, p.z, fl); f.h = fl - p.y; if (w && Math.abs(w.h - fl) < 0.8 && w.h > 0.8) { p.on = { id: w.id, i: w.i }; p.y = w.h; f.h = 0; } /* 落在高架上 */ return this.close(true); } f.h = y - p.y;
    }
    p.speed = this.v; f.bob *= 0.95; f.air = true; f.vh = -this.fall; if (i.jump && !f.jumped) { f.jumped = true; this.close(false); } else if (!i.jump) f.jumped = false;
  }
  close(land) { const f = this.f, p = f.pl; f.wing = null; f.jc = 2; f.audio.sfx(land ? 'step' : 'grab'); if (land) { f.air = false; f.jc = 0; f.vh = 0; f.lift -= Math.min(0.3, this.fall * 0.05); const k = Math.min(1, 7 / this.v); p.vx *= k; p.vz *= k; } else f.vh = -this.fall; }
}
