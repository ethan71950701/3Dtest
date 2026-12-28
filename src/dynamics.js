// 擬真操控：輪胎、懸吊、引擎與變速箱（設定「操控：擬真」時，玩家的汽車用這套；機車、車流、預設的街機操控不受影響）。
// 車身座標：x 向前、y 是 yaw 增加時車頭轉過去的那一側。輪序 0 前−y、1 前+y、2 後−y、3 後+y（和畫面的輪子一致）。單位一律公尺、公斤、秒、牛頓。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.81, RPM = 60 / (2 * Math.PI);

/** 車種規格。a／b：重心到前／後軸；k／bump／reb／arb：彈簧、壓縮與回彈阻尼、防傾桿 [前, 後]；mu／alpha：抓地係數與抓地最大時的側偏角 [前, 後]；torque：引擎扭力曲線 [轉速, Nm] */
export const SPEC = {
  sport: { m: 1450, a: 1.55, b: 1.15, half: 0.82, h: 0.42, R: 0.37, Iz: 2100, Ix: 580, Iy: 2000, Iw: 1.3, k: [56000, 74000], bump: [4200, 5200], reb: [7000, 8400], arb: [30000, 12000], travel: 0.08, mu: [1.27, 1.38], alpha: [0.125, 0.11], brake: 13500, front: 0.6, drag: 0.55, down: 0.6,
    torque: [[900, 380], [2000, 620], [3000, 720], [6000, 710], [7200, 620], [8200, 500]], gears: [3.1, 2.15, 1.65, 1.32, 1.08, 0.89, 0.74], final: 3.7, red: 8200, idle: 900, launch: 4200 },
  sedan: { m: 1500, a: 1.22, b: 1.5, half: 0.78, h: 0.54, R: 0.35, Iz: 2500, Ix: 620, Iy: 2400, Iw: 1.2, k: [30000, 28000], bump: [2400, 2200], reb: [4200, 4000], arb: [16000, 8000], travel: 0.1, mu: [0.98, 1.02], alpha: [0.14, 0.13], brake: 9500, front: 0.66, drag: 0.42, down: 0,
    torque: [[800, 220], [1800, 350], [4500, 350], [6000, 270], [6600, 220]], gears: [4.1, 2.45, 1.6, 1.18, 0.93, 0.76], final: 3.6, red: 6500, idle: 800, launch: 2600 },
  heavy: { m: 11000, a: 2.9, b: 2.2, half: 1.0, h: 1.25, R: 0.5, Iz: 85000, Ix: 14000, Iy: 70000, Iw: 14, k: [190000, 320000], bump: [18000, 28000], reb: [28000, 42000], arb: [160000, 160000], travel: 0.11, mu: [0.82, 0.86], alpha: [0.15, 0.14], brake: 52000, front: 0.45, drag: 2.6, down: 0,
    torque: [[600, 750], [1100, 1250], [1600, 1250], [2200, 1000], [2500, 750]], gears: [5.6, 4.2, 2.7, 1.8, 1.3, 1.0], final: 4.3, red: 2500, idle: 600, launch: 1200 },
};
export const specOf = (kind) => (kind === 6 || kind === 14 ? SPEC.heavy : kind === 0 || (kind >= 7 && kind <= 11) ? SPEC.sport : SPEC.sedan);
export const torqueAt = (C, rpm) => { const T = C.torque; if (rpm <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (rpm <= T[i][0]) { const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * (rpm - a) / (b - a); } return T[T.length - 1][1]; };
/** 抓地曲線（魔術公式）：s＝1 抓地最大，再滑下去慢慢掉。C 越大掉得越多 */
const curve = (s, C) => Math.sin(C * Math.atan(Math.tan(Math.PI / (2 * C)) * s));
/** 輪胎力：縱向滑移率 k、側偏角 al、垂直荷重 Fz。兩個方向共用一個抓地圓；荷重越大抓地係數越低 */
export function tire(k, al, Fz, mu, ap, Fz0 = 3600) {
  const sx = k / 0.11, sy = al / ap, s = Math.hypot(sx, sy); if (s < 1e-9 || Fz <= 0) return [0, 0];
  const C = (1.6 * sx * sx + 1.38 * sy * sy) / (s * s), F = mu * Fz * clamp(1 - 0.09 * (Fz / Fz0 - 1), 0.72, 1.12) * curve(s, C); return [F * sx / s, -F * sy / s];
}
export const rig = () => ({ z: 0, vz: 0, th: 0, vth: 0, ph: 0, vph: 0, w: [0, 0, 0, 0], u: [0, 0, 0, 0], vu: [0, 0, 0, 0], comp: [0, 0, 0, 0], load: [0, 0, 0, 0], k: [0, 0, 0, 0], al: [0, 0, 0, 0], gear: 1, shift: 0, rpm: 900, ax: 0, ay: 0, x: null, zz: 0 });

/** o：{ f 前進速度, l 側向速度, r 轉向率, st 方向盤 -1..1, throttle, hand, assist, boost 0..1, wet, mu 升級倍率, spec, gx gy 坡道重力, road [四輪路面高低] } */
export function drive(S, dt, o) {
  const C = o.spec || SPEC.sport, L = C.a + C.b, mu = o.mu, m = C.m, big = m / 1450;
  const X = [C.a, C.a, -C.b, -C.b], Y = [-C.half, C.half, -C.half, C.half], stat = [m * G * C.b / L / 2, m * G * C.a / L / 2], mw = 40 * big, kt = 250000 * big, ct = 900 * big, cd = 9000 * big;
  const road = o.road || [0, 0, 0, 0], muS = (0.8 + 0.2 * mu.grip) * (1 - 0.3 * o.wet), final = C.final / mu.top, gx = o.gx || 0, gy = o.gy || 0;
  let { f, l, r } = o, yawed = 0; const n = Math.max(1, Math.ceil(dt * 1000)), h = dt / n;
  const reverse = o.throttle < 0 && f <= 0.6, gas = reverse ? 0 : Math.max(0, o.throttle), brake = !reverse && o.throttle < 0 ? -o.throttle : 0;
  let delta = 0;
  for (let step = 0; step < n; step++) {
    // ---------- 懸吊：車身（簧上）與四個輪子（簧下）分開算 ----------
    const comp = [], rate = [], F = [], Fz = [];
    for (let i = 0; i < 4; i++) { comp[i] = S.u[i] + S.z + S.th * X[i] - S.ph * Y[i]; rate[i] = S.vu[i] + S.vz + S.vth * X[i] - S.vph * Y[i]; }
    for (let i = 0; i < 4; i++) {
      const e = i >> 1, c = comp[i], over = Math.max(0, Math.abs(c) - C.travel) * Math.sign(c); // 超過行程撞到緩衝塊，突然變很硬
      F[i] = C.k[e] * c + C.k[e] * 6 * over + (rate[i] > 0 ? C.bump : C.reb)[e] * rate[i] + C.arb[e] * (c - comp[i ^ 1]);
      Fz[i] = Math.max(0, stat[e] + kt * (road[i] - S.u[i]) - ct * S.vu[i]); // 路面透過輪胎的彈性頂上來；壓不到就是 0（離地）
    }
    // ---------- 方向盤 ----------
    const v = Math.abs(f), down = C.down * v * v, grip = C.mu[0] * muS * (G + down / m), lock = clamp(Math.atan(L * grip / Math.max(v * v, 1)) + C.alpha[0] * 1.15, 0.06, 0.6);
    const caster = f > 3 ? clamp(Math.atan2(l + r * C.a, f), -0.6, 0.6) : 0; delta = Math.abs(o.st) < 0.04 ? caster /* 放開方向盤：前輪被輪胎自己拉正（主銷後傾） */ : clamp(o.st * lock, -0.6, 0.6);
    if (o.assist && !o.hand && f > 3) { const beta = Math.atan2(l, f), w = clamp((Math.abs(beta) - 0.16) * 5, 0, 0.9); delta += (caster - delta) * w; } // 車身快打橫：主動轉向幫忙反打
    // ---------- 引擎與變速箱 ----------
    const wr = (S.w[2] + S.w[3]) / 2, ratio = reverse ? 3.2 * final : C.gears[S.gear - 1] * final, shaft = Math.abs(wr) * ratio * RPM, spin = Math.max(S.k[2], S.k[3]);
    const roll_ = Math.hypot(f, l) / C.R * RPM; // 換檔看車速：後輪鎖住或空轉時，變速箱不會被騙
    S.shift = Math.max(0, S.shift - h);
    if (reverse) S.gear = 1; else if (!o.hand && !S.shift) {
      if (S.gear < C.gears.length && shaft > C.red * (gas > 0.6 ? 0.96 : 0.55) && spin < 0.25) { S.gear++; S.shift = 0.09; }
      else if (S.gear > 1 && (roll_ * ratio < C.red * 0.3 || (gas > 0.9 && roll_ * C.gears[S.gear - 2] * final < C.red * 0.8))) { S.gear--; S.shift = 0.09; }
    }
    const rpm = clamp(Math.max(shaft, gas ? C.idle + (C.launch - C.idle) * gas : C.idle), C.idle, C.red * 1.04); S.rpm += (rpm - S.rpm) * Math.min(1, h * 18); // 起步時離合器打滑，引擎停在起步轉速
    let Te = 0; if (!o.hand && !S.shift) { // 拉手煞時踩著離合器，引擎不出力
      if (reverse) Te = shaft < 3000 ? -torqueAt(C, 2000) * 0.45 * -o.throttle : 0; else if (gas) Te = shaft > C.red ? 0 : torqueAt(C, rpm) * gas * mu.engine * (1 + 0.35 * o.boost); else if (shaft > C.idle * 1.3 && !(o.assist && Math.min(S.k[2], S.k[3]) < -0.08) /* 引擎煞車太強讓後輪打滑時，電腦會收掉 */) Te = -(20 + shaft * 0.008) * (C.red < 3000 ? 5 : 1) * Math.sign(wr); }
    // ---------- 電子穩定系統：和真車一樣，煞某一個輪子把車拉回方向盤指的方向 ----------
    let esc = -1, escT = 0, cut = 1; if (o.assist && !o.hand && f > 4) { const want = clamp(f * Math.tan(delta) / L, -grip / f, grip / f), err = r - want, beta = Math.atan2(l, f), slide = Math.abs(err) > 0.16 || Math.abs(beta) > 0.09; if (slide && Math.abs(err) > 0.06) { const over = Math.abs(r) > Math.abs(want) || Math.abs(beta) > 0.12, turn = Math.sign(r) || 1; esc = over ? (turn > 0 ? 0 : 1) /* 轉過頭：煞彎外前輪 */ : (turn > 0 ? 3 : 2) /* 推頭：煞彎內後輪 */; escT = clamp((Math.abs(err) - 0.06) * 9000 + Math.max(0, Math.abs(beta) - 0.09) * 18000, 0, 8000) * big; cut = over ? clamp(1 - (Math.abs(err) - 0.06) * 2.4, 0.15, 1) : 0.6; } }
    // ---------- 輪胎 ----------
    let Fx = 0, Fy = 0, Mz = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, e = i >> 1, d = front ? delta : 0, c = Math.cos(d), s = Math.sin(d), vx = f - r * Y[i], vy = l + r * X[i], wx = vx * c + vy * s, wy = -vx * s + vy * c, av = Math.abs(wx);
      // 輪胎要滾過一小段距離力量才建立起來（鬆弛長度）
      const ux = S.w[i] * C.R - wx; S.k[i] = clamp((S.k[i] + h * ux / 0.12) / (1 + h * Math.max(av, 1.5) / 0.12), -1.5, 1.5); S.al[i] = clamp((S.al[i] + h * wy / 0.3) / (1 + h * Math.max(av, 1.5) / 0.3), -1.2, 1.2);
      const tm = C.mu[e] * muS, [tx, ty] = tire(S.k[i], S.al[i], Fz[i], tm, C.alpha[e], stat[0] * 0.5 + stat[1] * 0.5), slow = clamp(1 - Math.hypot(av, wy) / 4, 0, 1), px = tx + cd * ux * slow, py = ty - cd * wy * slow; // 幾乎停住時多一點阻尼，不會原地抖
      const lim = tm * Fz[i] * 1.12, mag = Math.hypot(px, py), q = mag > lim ? lim / mag : 1, bx = (px * c - py * s) * q, by = (px * s + py * c) * q;
      Fx += bx; Fy += by; Mz += X[i] * by - Y[i] * bx; S.load[i] = Fz[i];
      let T = 0, Iw = C.Iw; if (!front) { T = Te * cut * ratio * 0.9 / 2; if (o.assist && gas && !o.hand && S.k[i] > 0.12) T *= clamp(1 - (S.k[i] - 0.12) * 12, 0, 1); /* 循跡控制 */ T -= (S.w[i] - S.w[i ^ 1]) * 110 * big; /* 限滑差速器 */ if (!o.hand && !S.shift) Iw += 0.11 * (C.red < 3000 ? 14 : 1) * ratio * ratio; /* 引擎飛輪 */ }
      let Tb = brake * C.brake * (front ? C.front : 1 - C.front) / 2; if (Tb && o.assist && S.k[i] < -0.11 && av > 2) Tb *= 0.25; /* 防鎖死 */ if (o.hand && !front) Tb += C.brake * 0.3; if (i === esc) Tb += escT;
      const K = tm * Fz[i] * 1.6 * Math.tan(Math.PI / 3.2) / 0.11, den = Iw + h * (K * h * C.R * C.R / 0.12 / (1 + h * Math.max(av, 1.5) / 0.12) + cd * slow * C.R * C.R); let w = S.w[i] + h * (T - px * q * C.R) / den;
      if (Tb) { const dw = h * Tb / den; w = Math.abs(w) <= dw ? 0 : w - Math.sign(w) * dw; } S.w[i] = w;
    }
    const speed = Math.hypot(f, l), roll = Math.min(0.015 * m * G, Math.abs(f) * m); Fx -= C.drag * speed * f + Math.sign(f) * roll; Fy -= C.drag * speed * l;
    const ax = Fx / m, ay = Fy / m; S.ax = ax; S.ay = ay;
    f += (ax + gx + r * l) * h; l += (ay + gy - r * f) * h; r += Mz / C.Iz * h; yawed += r * h;
    // ---------- 車身與輪子的上下運動：重心轉移由這裡自然產生 ----------
    let sum = 0, mx = 0, my = 0; for (let i = 0; i < 4; i++) { sum += F[i]; mx += F[i] * X[i]; my += F[i] * Y[i]; S.vu[i] += (kt * (road[i] - S.u[i]) - ct * S.vu[i] - F[i]) / mw * h; }
    S.vz += (down - sum) / m * h; S.vth += (-mx - m * ax * C.h) / C.Iy * h; S.vph += (my + m * ay * C.h) / C.Ix * h;
    S.z += S.vz * h; S.th += S.vth * h; S.ph += S.vph * h; for (let i = 0; i < 4; i++) { S.u[i] += S.vu[i] * h; S.comp[i] = clamp(comp[i], -C.travel - 0.03, C.travel + 0.03); }
  }
  // 停得住：踩著煞車、拉手煞，或在平地放著，慢到最後就完全停下
  if (!gas && !reverse && Math.hypot(f, l) < 0.25 && (brake || o.hand || Math.hypot(gx, gy) < 0.15)) { f *= 0.8; l *= 0.8; r *= 0.8; if (Math.hypot(f, l) < 0.05) { f = l = r = 0; S.k.fill(0); S.al.fill(0); S.w.fill(0); } }
  return { f, l, r, yawed, delta, reverse, brake };
}
