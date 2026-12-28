// 擬真操控：四輪各自算抓地與懸吊（設定「操控：擬真」時，玩家的汽車用這套；機車、車流、預設的街機操控不受影響）。
// 車身座標：x 向前、y 是 yaw 增加時車頭轉過去的那一側。輪序 0 前−y、1 前+y、2 後−y、3 後+y（和畫面的輪子一致）。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.81;
export const CAR = {
  m: 1400, a: 1.3, b: 1.4, half: 0.82, h: 0.42, R: 0.37, Iz: 2100, Ix: 560, Iy: 1900, Iw: 1.3,
  k: [62000, 70000], bump: [4600, 5000], reb: [7200, 7600], arb: [24000, 13000], travel: 0.075, // 彈簧、壓縮與回彈阻尼、防傾桿（前、後）、行程（公尺）
  mu: [1.62, 1.72], alpha: [0.13, 0.115], kappa: 0.12, C: 1.45, down: 2.2, drag: 1.5, // 抓地係數、抓地最大時的側偏角與滑移率、下壓力、風阻
};
const B = Math.tan(Math.PI / (2 * CAR.C)), curve = (s) => Math.sin(CAR.C * Math.atan(B * s)); // 魔術公式：s=1 抓地最大，再滑下去掉到約 76%
/** 輪胎力：縱向滑移 k、側偏角 al、垂直荷重 Fz。兩個方向共用一個抓地圓 */
export function tire(k, al, Fz, mu, ap) {
  const sx = k / CAR.kappa, sy = al / ap, s = Math.hypot(sx, sy); if (s < 1e-9 || Fz <= 0) return [0, 0];
  const F = mu * Fz * clamp(1 - 0.07 * (Fz / 3400 - 1), 0.75, 1.1) * curve(s); return [F * sx / s, -F * sy / s];
}
export const rig = () => ({ z: 0, vz: 0, th: 0, vth: 0, ph: 0, vph: 0, w: [0, 0, 0, 0], comp: [0, 0, 0, 0], load: [0, 0, 0, 0], slipK: [0, 0, 0, 0], ax: 0, ay: 0, x: null, zz: 0 });

/** o：{ f 前進速度, l 側向速度, r 轉向率, st 方向盤 -1..1, throttle, hand, assist, boost 0..1, wet, mu 升級倍率, heavy 大車, ground(輪子 i) 該輪地面高度 } */
export function drive(S, dt, o) {
  const C = CAR, L = C.a + C.b, big = o.heavy ? 3 : 1, m = C.m * big, Iz = C.Iz * big * (o.heavy ? 2 : 1), mu = o.mu;
  const X = [C.a, C.a, -C.b, -C.b], Y = [-C.half, C.half, -C.half, C.half], stat = [m * G * C.b / L / 2, m * G * C.a / L / 2];
  let { f, l, r } = o, yawed = 0; const top = 62 * (1 + 0.39 * o.boost) * mu.top, power = top * (C.drag * top * top + 200) * mu.engine * big, Fmax = 14500 * mu.engine * (1 + 0.45 * o.boost) * big;
  const ground = o.ground ? [0, 1, 2, 3].map((i) => o.ground(i)) : [0, 0, 0, 0], mean = (ground[0] + ground[1] + ground[2] + ground[3]) / 4, n = Math.max(1, Math.ceil(dt * 600)), h = dt / n;
  const reverse = o.throttle < 0 && f <= 0.6, gas = reverse ? 0 : Math.max(0, o.throttle), brake = !reverse && o.throttle < 0 ? -o.throttle : 0;
  for (let step = 0; step < n; step++) {
    // ---------- 懸吊 ----------
    const comp = [], vel = [], F = [];
    for (let i = 0; i < 4; i++) { comp[i] = S.z + S.th * X[i] - S.ph * Y[i] + clamp(ground[i] - mean, -0.12, 0.12) * 0.6; vel[i] = S.vz + S.vth * X[i] - S.vph * Y[i]; }
    for (let i = 0; i < 4; i++) {
      const e = i >> 1, c = comp[i], over = Math.max(0, Math.abs(c) - C.travel) * Math.sign(c); // 超過行程撞到緩衝塊，突然變很硬
      F[i] = (C.k[e] * c + C.k[e] * 5 * over + (vel[i] > 0 ? C.bump : C.reb)[e] * vel[i] + C.arb[e] * (c - comp[i ^ 1])) * big;
    }
    const v2 = f * f + l * l, down = C.down * v2 * big, Fz = []; for (let i = 0; i < 4; i++) Fz[i] = Math.max(0, stat[i >> 1] + F[i] + down * (i < 2 ? 0.22 : 0.28));
    // ---------- 方向盤 ----------
    const v = Math.abs(f), lock = clamp(Math.atan(L * 19 / Math.max(v * v, 1)) + 0.11, 0.07, 0.6); let delta = o.st * lock;
    const bf = f > 3 ? Math.atan2(l + r * C.a, f) : 0; delta += (bf - clamp(bf, -0.11, 0.11)) * (o.assist ? 0.75 : 0.3); delta = clamp(delta, -0.65, 0.65); // 車身打滑時前輪自己順向（反打）
    // ---------- 輪胎與傳動 ----------
    let Fx = 0, Fy = 0, Mz = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, d = front ? delta : 0, cd = Math.cos(d), sd = Math.sin(d), vx = f - r * Y[i], vy = l + r * X[i], wx = vx * cd + vy * sd, wy = -vx * sd + vy * cd, ref = Math.max(Math.abs(wx), 3);
      const k = clamp((S.w[i] * C.R - wx) / ref, -1.5, 1.5), al = Math.atan2(wy, ref), muT = C.mu[i >> 1] * (0.75 + 0.25 * mu.grip) * (1 - 0.2 * o.wet), [tx, ty] = tire(k, al, Fz[i], muT, C.alpha[i >> 1]);
      const bx = tx * cd - ty * sd, by = tx * sd + ty * cd; Fx += bx; Fy += by; Mz += X[i] * by - Y[i] * bx; S.load[i] = Fz[i]; S.slipK[i] = k;
      // 驅動（後輪）與煞車
      let T = 0; if (!front) { if (gas) { T = Math.min(Fmax, power / Math.max(v, 8)) * gas * C.R / 2; if (o.assist && !o.hand && k > 0.13) T *= clamp(1 - (k - 0.13) * 9, 0, 1); /* 循跡控制 */ } else if (reverse) T = o.throttle * 5200 * big * Math.max(0, 1 + f / 13) * C.R / 2; T -= (S.w[i] - S.w[i ^ 1]) * 90 * big; /* 限滑差速器 */ }
      let Tb = brake * 21000 * big * (front ? 0.31 : 0.19) * C.R; if (Tb && o.assist && k < -0.14) Tb *= 0.15; /* 防鎖死 */ if (o.hand && !front) Tb += 4200 * big; if (!o.throttle && !o.hand) T -= S.w[i] * 9 * big; // 引擎煞車
      const Iw = C.Iw * big, K = muT * Fz[i] * C.C * B / C.kappa * C.R * C.R / ref; let w = S.w[i] + h * (T - tx * C.R) / (Iw + h * K); // 半隱式，低速也穩
      if (Tb) { const dw = h * Tb / (Iw + h * K); w = Math.abs(w) <= dw ? 0 : w - Math.sign(w) * dw; } S.w[i] = w;
    }
    const speed = Math.hypot(f, l); Fx -= (C.drag * speed * f + Math.sign(f) * Math.min(200, Math.abs(f) * 400)) * big; Fy -= C.drag * speed * l * big;
    // 車身穩定系統：沒拉手煞卻快打轉時幫忙穩住（過彎輔助關掉就沒有）
    if (o.assist && !o.hand && f > 8) { const beta = Math.atan2(l, f), want = clamp(f * Math.tan(delta) / L, -19 / f, 19 / f); if (Math.abs(beta) > 0.18) Mz -= Iz * (r - want) * clamp((Math.abs(beta) - 0.18) * 14, 0, 3.5); }
    const ax = Fx / m, ay = Fy / m; S.ax = ax; S.ay = ay;
    f += (ax + r * l) * h; l += (ay - r * f) * h; r += Mz / Iz * h; yawed += r * h;
    // ---------- 車身：上下、俯仰、側傾（重心轉移由這裡自然產生） ----------
    let sum = 0, mx = 0, my = 0; for (let i = 0; i < 4; i++) { sum += F[i]; mx += F[i] * X[i]; my += F[i] * Y[i]; }
    S.vz += -sum / m * h; S.vth += (-mx - m * ax * C.h) / (C.Iy * big) * h; S.vph += (my + m * ay * C.h) / (C.Ix * big) * h;
    S.z += S.vz * h; S.th += S.vth * h; S.ph += S.vph * h; for (let i = 0; i < 4; i++) S.comp[i] = clamp(comp[i], -C.travel - 0.02, C.travel + 0.02);
  }
  if (!gas && !reverse && Math.hypot(f, l) < 0.3 && (brake || o.hand || !o.throttle)) { f *= 0.85; l *= 0.85; r *= 0.85; if (Math.hypot(f, l) < 0.05) f = l = r = 0; } // 停得住
  return { f, l, r, yawed, delta: o.st * clamp(Math.atan(L * 19 / Math.max(f * f, 1)) + 0.11, 0.07, 0.6), reverse, brake };
}
