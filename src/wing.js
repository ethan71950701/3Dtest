// 滑翔翼：從高處跳下時在空中再按一次跳就張開，再按一次收起。看哪裡就往哪裡飛；按前進會俯衝加速，後退會放慢、飄得更遠。
import { groundY } from './vehicles.js';
import { RIM, WATER_Z } from './city.js';
import { surface } from './ways.js';
export const WING = 19; // TYPES 裡的索引
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export { wingBuilders } from './craft.js';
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
