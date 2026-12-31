// 擬真操控：輪胎、懸吊、引擎與變速箱（設定「操控：擬真」時，玩家的汽車用這套；機車、車流、預設的街機操控不受影響）。
// 車身座標：x 向前、y 是 yaw 增加時車頭轉過去的那一側。輪序 0 前−y、1 前+y、2 後−y、3 後+y（和畫面的輪子一致）。單位一律公尺、公斤、秒、牛頓。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), G = 9.81, RPM = 60 / (2 * Math.PI);

/**
 * 各車款規格，數值照最接近的量產車（不在遊戲裡提品牌）。車重含一名駕駛。
 * wb 軸距（和模型一致）、front 前軸配重、drive 前輪分到的驅動力（0 後驅、1 前驅）、freq 懸吊頻率 [前, 後]、
 * mu／alpha 抓地係數與抓地最大時的側偏角、drag 風阻 ½ρCdA、down 下壓力係數、vmax 電子限速（公尺／秒）、base 街機模式的車款加成（擬真不重複計算）
 */
const car = (o) => {
  const a = o.wb * (1 - o.front), b = o.wb * o.front, ms = o.m * 0.91, corner = [ms * b / o.wb / 2, ms * a / o.wb / 2], k = o.freq.map((f, i) => corner[i] * (2 * Math.PI * f) ** 2), z = o.zeta || 0.65;
  return { h: 0.5, half: 0.8, R: 0.35, travel: 0.09, drive: 0, J: 0.11, alpha: [0.13, 0.12], brakeFront: 0.64, down: 0, vmax: 0, idle: 800, launch: 2500, base: [1, 1, 1], ...o, a, b, k,
    bump: k.map((v, i) => 2 * z * 0.75 * Math.sqrt(v * corner[i])), reb: k.map((v, i) => 2 * z * 1.25 * Math.sqrt(v * corner[i])), arb: o.arb || [k[0] * 0.55, k[1] * 0.22],
    Iz: o.m * a * b * 1.0, Iy: o.m * a * b * 0.95, Ix: o.m * (0.3 + (o.h || 0.5) * 0.18), Iw: o.Iw || 1.2, brake: o.brake || o.m * 9.81 * o.mu[0] * (o.R || 0.35) * 1.25 };
};
export const SPEC = {
  // 0 中置 V8 超跑
  sport: car({ m: 1510, wb: 2.8, front: 0.415, half: 0.86, h: 0.42, R: 0.37, freq: [2.3, 2.6], travel: 0.075, mu: [1.3, 1.42], alpha: [0.122, 0.108], down: 0.9, drag: 0.52, brakeFront: 0.6, J: 0.1,
    torque: [[900, 420], [2000, 660], [3250, 770], [6000, 745], [7000, 722], [8000, 620]], gears: [3.13, 2.19, 1.71, 1.36, 1.1, 0.9, 0.73], final: 4.2, red: 8000, idle: 900, launch: 4200 }),
  // 7 機械增壓 V8 肌肉車
  muscle: car({ m: 2100, wb: 2.9, front: 0.57, half: 0.86, h: 0.52, R: 0.38, freq: [1.7, 1.85], mu: [1.04, 1.32] /* 後胎比前胎寬得多 */, drag: 0.63, J: 0.16, base: [1.14, 1.02, 0.9],
    torque: [[800, 520], [2000, 780], [4000, 881], [5700, 860], [6000, 840], [6300, 780]], gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], final: 2.62, red: 6200, idle: 800, launch: 2800 }),
  // 8 四驅雙渦輪豪華跑車
  gt: car({ m: 2070, wb: 3.05, front: 0.55, half: 0.85, h: 0.48, R: 0.39, freq: [1.8, 2.0], mu: [1.13, 1.18], drag: 0.54, drive: 0.35, base: [1.02, 1.07, 1],
    torque: [[800, 450], [1960, 770], [4500, 770], [5750, 671], [6800, 540]], gears: [5.97, 3.24, 2.08, 1.42, 1.05, 0.84, 0.68, 0.53], final: 3.36, red: 6800, launch: 3800 }),
  // 9 高性能越野車
  offroad: car({ m: 2675, wb: 2.84, front: 0.55, half: 0.9, h: 0.82, R: 0.48, freq: [1.35, 1.5], travel: 0.17, mu: [0.88, 0.9], alpha: [0.16, 0.15], drag: 0.95, drive: 0.4, vmax: 49, Iw: 3, base: [0.96, 0.9, 0.96],
    torque: [[800, 350], [1800, 560], [3000, 597], [5000, 590], [5750, 516], [6200, 450]], gears: [4.69, 2.99, 2.15, 1.77, 1.52, 1.28, 1.0, 0.85, 0.69, 0.64], final: 4.7, red: 6000, launch: 2400 }),
  // 10 八零年代輕量後驅小車
  classic: car({ m: 1025, wb: 2.45, front: 0.53, half: 0.74, h: 0.47, R: 0.32, freq: [1.7, 1.8], mu: [0.95, 0.98], drag: 0.45, Iw: 0.8, J: 0.12, base: [0.97, 0.94, 1.14],
    torque: [[900, 90], [3000, 126], [5200, 149], [6600, 139], [7600, 115]], gears: [3.587, 2.022, 1.384, 1.0, 0.861], final: 4.3, red: 7600, idle: 850, launch: 4000 }),
  // 11 賽道原型車：光頭胎、下壓力超過車重
  proto: car({ m: 1105, wb: 2.9, front: 0.45, half: 0.88, h: 0.34, R: 0.37, freq: [3.4, 3.8], travel: 0.05, mu: [1.62, 1.74], alpha: [0.11, 0.1], down: 3.0, drag: 0.75, J: 0.08, brakeFront: 0.58, base: [1.1, 1.06, 1.1],
    torque: [[2000, 450], [5000, 700], [7000, 780], [9000, 725], [10500, 680], [11000, 620]], gears: [2.9, 2.1, 1.7, 1.42, 1.2, 1.03, 0.9], final: 4.0, red: 11000, idle: 1100, launch: 6000 }),
  // 1 前驅中型房車
  sedan: car({ m: 1625, wb: 2.72, front: 0.6, half: 0.78, h: 0.54, freq: [1.4, 1.55], mu: [0.98, 1.0], alpha: [0.14, 0.13], drag: 0.39, drive: 1, vmax: 58,
    torque: [[800, 170], [2000, 222], [4000, 245], [5000, 250], [6600, 218]], gears: [5.25, 3.03, 1.95, 1.46, 1.22, 1.0, 0.81, 0.67], final: 2.8, red: 6600, launch: 2600 }),
  // 5 後驅 V8 警車
  police: car({ m: 2000, wb: 2.72, front: 0.54, half: 0.78, h: 0.55, freq: [1.7, 1.85], mu: [1.0, 1.04], drag: 0.48, vmax: 62,
    torque: [[800, 350], [2500, 500], [4200, 536], [5200, 500], [6000, 430]], gears: [4.71, 3.14, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67], final: 2.62, red: 5900 }),
  // 2 柴油廂型車
  van: car({ m: 2300, wb: 2.72, front: 0.55, half: 0.82, h: 0.9, freq: [1.5, 1.8], mu: [0.9, 0.92], alpha: [0.15, 0.14], drag: 0.85, vmax: 44, J: 0.25,
    torque: [[800, 230], [1500, 390], [2500, 390], [3500, 341], [4200, 260]], gears: [4.17, 2.34, 1.52, 1.14, 0.87, 0.69], final: 3.9, red: 4200, launch: 1800 }),
  // 13 四驅電動計程車：單一檔位
  cab: car({ m: 2200, wb: 2.84, front: 0.5, half: 0.79, h: 0.45, R: 0.36, freq: [1.45, 1.55], mu: [0.98, 1.0], drag: 0.42, drive: 0.5, vmax: 55, J: 0.05,
    torque: [[0, 696], [4000, 696], [8000, 350], [13000, 216]], gears: [1], final: 9.0, red: 13500, idle: 0, launch: 0 }),
  // 23 前驅小鋼砲
  hot: car({ m: 1280, wb: 2.56, front: 0.6, half: 0.77, h: 0.48, R: 0.335, freq: [2.0, 2.3], travel: 0.08, mu: [1.14, 1.1], drag: 0.42, drive: 1, vmax: 61, Iw: 0.9, base: [1.04, 0.93, 1.17],
    torque: [[900, 180], [2000, 370], [4500, 380], [6000, 345], [7000, 290]], gears: [3.63, 2.2, 1.54, 1.21, 1.0, 0.77], final: 4.1, red: 7000, launch: 3000 }),
  // 24 四驅雙排座皮卡
  pickup: car({ m: 2550, wb: 3.28, front: 0.57, half: 0.88, h: 0.78, R: 0.45, freq: [1.45, 1.7], travel: 0.15, mu: [0.9, 0.92], alpha: [0.15, 0.14], drag: 0.92, drive: 0.4, vmax: 50, Iw: 3, base: [1.0, 0.91, 0.92],
    torque: [[800, 380], [1800, 620], [3500, 650], [5000, 600], [5900, 480]], gears: [4.69, 2.99, 2.15, 1.77, 1.52, 1.28, 1.0, 0.85, 0.69, 0.64], final: 4.3, red: 6000, launch: 2400 }),
  // 25 四驅 V12 長轎車
  limo: car({ m: 2450, wb: 3.2, front: 0.52, half: 0.82, h: 0.53, R: 0.375, freq: [1.3, 1.4], travel: 0.1, mu: [1.05, 1.07], drag: 0.5, drive: 0.35, base: [1.0, 1.05, 0.93],
    torque: [[800, 480], [1700, 850], [4500, 850], [5500, 740], [6200, 620]], gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.0, red: 6200, idle: 650, launch: 2600 }),
  // 26 三馬達折面電動皮卡：很重，但起步極快
  eptruck: car({ m: 3050, wb: 3.5, front: 0.49, half: 0.88, h: 0.62, R: 0.48, freq: [1.5, 1.65], travel: 0.16, mu: [1.06, 1.08], alpha: [0.14, 0.13], drag: 0.72, drive: 0.42, vmax: 55, Iw: 3, J: 0.06, base: [1.08, 0.92, 0.93],
    torque: [[0, 1750], [4200, 1750], [8000, 900], [14000, 460]], gears: [1], final: 9.6, red: 14000, idle: 0, launch: 0 }),
  // 27 玻璃超跑：油電混合、低重心、下壓力大
  glass: car({ m: 1580, wb: 3.02, front: 0.44, half: 0.85, h: 0.36, R: 0.395, freq: [2.5, 2.8], travel: 0.065, mu: [1.36, 1.46], alpha: [0.12, 0.106], down: 1.3, drag: 0.46, brakeFront: 0.6, drive: 0.25, J: 0.08, base: [1.13, 1.08, 1.05],
    torque: [[900, 700], [2500, 980], [6000, 960], [8000, 860], [9500, 700]], gears: [3.13, 2.19, 1.71, 1.36, 1.1, 0.9, 0.73], final: 4.3, red: 9500, idle: 1000, launch: 4200 }),
  // 28 四馬達電動超級轎跑
  ehyper: car({ m: 1980, wb: 2.95, front: 0.47, half: 0.84, h: 0.38, R: 0.38, freq: [2.1, 2.3], travel: 0.075, mu: [1.24, 1.32], alpha: [0.122, 0.11], down: 0.6, drag: 0.4, drive: 0.35, J: 0.06, base: [1.16, 1.06, 1.02],
    torque: [[0, 1250], [6500, 1250], [11000, 820], [17000, 470]], gears: [1], final: 7.6, red: 17500, idle: 0, launch: 0 }),
  // 29 雙座無人計程車
  duo: car({ m: 1350, wb: 2.6, front: 0.5, half: 0.79, h: 0.42, R: 0.36, freq: [1.6, 1.7], mu: [1.0, 1.02], drag: 0.36, drive: 0.4, vmax: 56, J: 0.05, base: [0.98, 0.92, 1.08],
    torque: [[0, 420], [4500, 420], [9000, 220], [14000, 130]], gears: [1], final: 9.2, red: 14000, idle: 0, launch: 0 }),
  // 6 貨櫃卡車
  truck: car({ m: 18000, wb: 4.7, front: 0.42, half: 1.0, h: 1.6, R: 0.5, freq: [1.6, 2.0], travel: 0.11, mu: [0.66, 0.69] /* 卡車輪胎抓地本來就低 */, alpha: [0.15, 0.14], drag: 3.2, vmax: 25, Iw: 16, J: 1.8, brakeFront: 0.42,
    torque: [[600, 1700], [1000, 2500], [1400, 2500], [1800, 2000], [2100, 1500]], gears: [11.7, 7.9, 5.6, 4.0, 2.8, 2.0, 1.4, 1.0], final: 2.8, red: 2100, idle: 600, launch: 1000 }),
  // 14 低地板城市公車
  bus: car({ m: 12500, wb: 6.35, front: 0.37, half: 1.06, h: 1.2, R: 0.48, freq: [1.3, 1.5], travel: 0.11, mu: [0.8, 0.82], alpha: [0.15, 0.14], drag: 2.4, vmax: 23.6, Iw: 14, J: 1.4, brakeFront: 0.45,
    torque: [[600, 900], [1100, 1400], [1600, 1400], [2200, 1100], [2500, 850]], gears: [5.6, 4.2, 2.7, 1.8, 1.3, 1.0], final: 4.3, red: 2400, idle: 600, launch: 1100 }),
};
const BY_KIND = { 0: 'sport', 1: 'sedan', 2: 'van', 5: 'police', 6: 'truck', 7: 'muscle', 8: 'gt', 9: 'offroad', 10: 'classic', 11: 'proto', 13: 'cab', 14: 'bus', 23: 'hot', 24: 'pickup', 25: 'limo', 26: 'eptruck', 27: 'glass', 28: 'ehyper', 29: 'duo' };
export const specOf = (kind) => SPEC[BY_KIND[kind] || 'sedan'];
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
  const C = o.spec || SPEC.sport, L = C.a + C.b, m = C.m, big = m / 1450, mu = { engine: o.mu.engine / C.base[0], top: o.mu.top / C.base[1], grip: o.mu.grip / C.base[2] } /* 只算玩家買的升級 */, F0 = m * G / 4, front_ = C.drive, J = C.J;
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
    if (o.assist && (!o.hand || Math.abs(Math.atan2(l, Math.max(f, 1))) > 0.5) && f > 3) { const beta = Math.atan2(l, f), w = clamp((Math.abs(beta) - 0.16) * 5, 0, 0.9); delta += (caster - delta) * w; } // 車身快打橫：主動轉向幫忙反打
    // 按著手煞不放也不會整台打轉：車身橫到約 30 度，電子系統就接手（放鬆後輪、幫忙反打）。過彎輔助關掉就照真車
    const hand = o.hand && !(o.assist && Math.abs(Math.atan2(l, Math.max(f, 1))) > 0.5);
    // ---------- 引擎與變速箱 ----------
    const wr = front_ * (S.w[0] + S.w[1]) / 2 + (1 - front_) * (S.w[2] + S.w[3]) / 2, ratio = reverse ? 3.2 * final : C.gears[S.gear - 1] * final, shaft = Math.abs(wr) * ratio * RPM, spin = Math.max(front_ ? Math.max(S.k[0], S.k[1]) : 0, front_ < 1 ? Math.max(S.k[2], S.k[3]) : 0);
    const roll_ = Math.hypot(f, l) / C.R * RPM; // 換檔看車速：後輪鎖住或空轉時，變速箱不會被騙
    S.shift = Math.max(0, S.shift - h);
    if (reverse) S.gear = 1; else if (!hand && !S.shift) {
      if (S.gear < C.gears.length && shaft > C.red * (gas > 0.6 ? 0.96 : 0.55) && spin < 0.25) { S.gear++; S.shift = 0.09; }
      else if (S.gear > 1 && (roll_ * ratio < C.red * 0.3 || (gas > 0.9 && roll_ * C.gears[S.gear - 2] * final < C.red * 0.8))) { S.gear--; S.shift = 0.09; }
    }
    const rpm = clamp(Math.max(shaft, gas ? C.idle + (C.launch - C.idle) * gas : C.idle), C.idle, C.red * 1.04); S.rpm += (rpm - S.rpm) * Math.min(1, h * 18); // 起步時離合器打滑，引擎停在起步轉速
    let Te = 0; if (!hand && !S.shift) { // 拉手煞時踩著離合器，引擎不出力
      if (reverse) Te = shaft < 3000 ? -torqueAt(C, 2000) * 0.45 * -o.throttle : 0; else if (gas) Te = shaft > C.red ? 0 : torqueAt(C, rpm) * gas * mu.engine * (1 + 0.35 * o.boost); else if (shaft > C.idle * 1.3 && !(o.assist && Math.min(S.k[2], S.k[3]) < -0.08) /* 引擎煞車太強讓後輪打滑時，電腦會收掉 */) Te = -(20 + shaft * 0.008) * (C.red < 3000 ? 5 : 1) * Math.sign(wr); }
    if (Te > 0 && C.vmax && f > C.vmax * mu.top) Te = 0; // 電子限速
    // ---------- 電子穩定系統：和真車一樣，煞某一個輪子把車拉回方向盤指的方向 ----------
    let esc = -1, escT = 0, cut = 1; if (o.assist && !hand && f > 4) { const want = clamp(f * Math.tan(delta) / L, -grip / f, grip / f), err = r - want, beta = Math.atan2(l, f), slide = Math.abs(err) > 0.16 || Math.abs(beta) > 0.09; if (slide && Math.abs(err) > 0.06) { const over = Math.abs(r) > Math.abs(want) || Math.abs(beta) > 0.12, turn = Math.sign(r) || 1; esc = over ? (turn > 0 ? 0 : 1) /* 轉過頭：煞彎外前輪 */ : (turn > 0 ? 3 : 2) /* 推頭：煞彎內後輪 */; escT = clamp((Math.abs(err) - 0.06) * 9000 + Math.max(0, Math.abs(beta) - 0.09) * 18000, 0, 8000) * big; cut = over ? clamp(1 - (Math.abs(err) - 0.06) * 2.4, 0.15, 1) : 0.6; } }
    // ---------- 輪胎 ----------
    let Fx = 0, Fy = 0, Mz = 0;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, e = i >> 1, d = front ? delta : 0, c = Math.cos(d), s = Math.sin(d), vx = f - r * Y[i], vy = l + r * X[i], wx = vx * c + vy * s, wy = -vx * s + vy * c, av = Math.abs(wx);
      // 輪胎要滾過一小段距離力量才建立起來（鬆弛長度）
      const ux = S.w[i] * C.R - wx; S.k[i] = clamp((S.k[i] + h * ux / 0.12) / (1 + h * Math.max(av, 1.5) / 0.12), -1.5, 1.5); S.al[i] = clamp((S.al[i] + h * wy / 0.3) / (1 + h * Math.max(av, 1.5) / 0.3), -1.2, 1.2);
      const tm = C.mu[e] * muS, [tx, ty] = tire(S.k[i], S.al[i], Fz[i], tm, C.alpha[e], F0), slow = clamp(1 - Math.hypot(av, wy) / 4, 0, 1), px = tx + cd * ux * slow, py = ty - cd * wy * slow; // 幾乎停住時多一點阻尼，不會原地抖
      const lim = tm * Fz[i] * 1.12, mag = Math.hypot(px, py), q = mag > lim ? lim / mag : 1, bx = (px * c - py * s) * q, by = (px * s + py * c) * q;
      Fx += bx; Fy += by; Mz += X[i] * by - Y[i] * bx; S.load[i] = Fz[i];
      let T = 0, Iw = C.Iw; const share = front ? front_ : 1 - front_; if (share) { T = Te * cut * ratio * 0.9 * share / 2; if (o.assist && gas && !hand && S.k[i] > 0.12) T *= clamp(1 - (S.k[i] - 0.12) * 12, 0, 1); /* 循跡控制 */ T -= (S.w[i] - S.w[i ^ 1]) * 110 * big; /* 限滑差速器 */ if (!hand && !S.shift) Iw += J * ratio * ratio * share; /* 引擎飛輪 */ }
      let Tb = brake * C.brake * (front ? C.brakeFront : 1 - C.brakeFront) / 2; if (Tb && o.assist && S.k[i] < -0.11 && av > 2) Tb *= 0.25; /* 防鎖死 */ if (hand && !front) Tb += C.brake * 0.3; if (i === esc) Tb += escT;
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
