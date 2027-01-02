// 細緻版販賣機：圓角、凹進去的櫥窗與層板商品、控制面板（螢幕、投幣口、按鍵）、取物口。用自己的亂數，不影響城市其他部分
const { sin, cos } = Math;
const GOODS = [[0.9, 0.12, 0.08], [0.1, 0.5, 0.95], [0.95, 0.62, 0.06], [0.15, 0.75, 0.3], [0.85, 0.85, 0.82], [0.75, 0.15, 0.55], [0.06, 0.75, 0.75]];

/** (x, z) 機身中心、yaw 正面朝向（局部 +z）、c 品牌色；回傳放進去的零件數 */
export function vend({ add, MAT, TILE }, x, y0, z, yaw, c, seed) {
  let s = Math.floor(seed * 1e6) + 7; const R = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const ct = cos(yaw), st = sin(yaw), shell = c.map((v) => v * 0.16 + 0.018), trim = [0.2, 0.205, 0.215], black = [0.012, 0.012, 0.014];
  let n = 0; const tile = TILE.HORI;
  /** 局部座標：lx 左右、ly 高度、lz 前後（正面在 +0.4） */
  const B = (lx, ly, lz, hx, hy, hz, mat, col, o = {}) => { n++; return add(x + ct * lx + st * lz, y0 + ly, z - st * lx + ct * lz, hx, hy, hz, mat, { col, yaw, rt: false, seed: R(), ...o }); };
  // 機身：後板、左右側柱、頂箱、底座；正面留出櫥窗的凹槽
  B(0, 1.05, -0.13, 0.55, 0.95, 0.27, MAT.METAL, shell, { rt: true }); B(-0.525, 1.05, 0.25, 0.025, 0.95, 0.12, MAT.METAL, shell); B(0.385, 1.05, 0.25, 0.165, 0.95, 0.12, MAT.METAL, shell, { rt: true }); B(-0.14, 0.4, 0.25, 0.36, 0.3, 0.12, MAT.METAL, shell); B(-0.14, 1.86, 0.25, 0.36, 0.14, 0.12, MAT.METAL, shell);
  B(0, 0.05, -0.01, 0.52, 0.05, 0.36, MAT.DARK, black); for (const u of [-0.45, 0.45]) B(u, 0.015, 0.3, 0.05, 0.015, 0.06, MAT.METAL, trim);
  for (const u of [-0.51, 0.51]) for (const w of [-0.36, 0.36]) B(u, 1.05, w, 0.042, 0.95, 0.042, MAT.METAL, shell, { cyl: true }); // 四個圓角
  B(0, 2.02, -0.01, 0.53, 0.022, 0.4, MAT.METAL, trim); B(0, 2.07, -0.08, 0.4, 0.035, 0.24, MAT.DARK, black); // 頂蓋與散熱箱
  // 招牌燈箱：用遊戲現成的橫式招牌字
  B(-0.14, 1.88, 0.378, 0.34, 0.085, 0.008, MAT.SIGN, [1, 1, 1], { em: 2.6, prm: tile + (R() < 0.5 ? 0 : 4) });
  // 櫥窗：內部燈板、外框、四層商品與價格條
  B(-0.14, 1.2, 0.152, 0.35, 0.5, 0.006, MAT.NEON, [0.55, 0.62, 0.68], { em: 0.75 });
  for (const u of [-0.49, 0.21]) B(u, 1.2, 0.382, 0.014, 0.52, 0.016, MAT.METAL, trim); for (const v of [0.69, 1.71]) B(-0.14, v, 0.382, 0.364, 0.016, 0.016, MAT.METAL, trim);
  B(-0.14, 1.695, 0.34, 0.34, 0.008, 0.012, MAT.NEON, [0.9, 0.95, 1], { em: 4 });
  for (let r = 0; r < 4; r++) {
    const sh = 0.72 + r * 0.245; B(-0.14, sh, 0.25, 0.348, 0.008, 0.095, MAT.METAL, trim); B(-0.14, sh - 0.002, 0.35, 0.348, 0.018, 0.004, MAT.DARK, black);
    const tall = r < 2 ? 0.085 : 0.062, rad = r < 2 ? 0.038 : 0.044, a = Math.floor(R() * GOODS.length), out = R() < 0.35 ? Math.floor(R() * 5) : -1;
    for (let i = 0; i < 5; i++) { const u = -0.14 - 0.272 + i * 0.136, col = GOODS[(a + (i >> 1)) % GOODS.length];
      B(u, sh - 0.002, 0.357, 0.03, 0.009, 0.002, MAT.NEON, i === out ? [1, 0.08, 0.06] : [0.2, 0.9, 0.35], { em: 1.6 }); if (i === out) continue; // 賣完的那格亮紅燈
      B(u, sh + 0.008 + tall, 0.28, rad, tall, rad, MAT.NEON, col, { em: 0.5, cyl: true }); B(u, sh + 0.008 + tall, 0.28, rad * 1.03, tall * 0.34, rad * 1.03, MAT.NEON, [0.85, 0.85, 0.8], { em: 0.4, cyl: true }); B(u, sh + 0.014 + tall * 2, 0.28, rad * 0.55, 0.008, rad * 0.55, MAT.METAL, [0.5, 0.5, 0.52], { cyl: true }); }
  }
  // 控制面板
  B(0.385, 1.2, 0.376, 0.125, 0.5, 0.008, MAT.METAL, [0.07, 0.072, 0.078]); B(0.385, 1.56, 0.388, 0.095, 0.07, 0.004, MAT.NEON, c, { em: 1.8 }); B(0.385, 1.575, 0.394, 0.06, 0.008, 0.002, MAT.NEON, [1, 1, 1], { em: 2.5 }); B(0.385, 1.545, 0.394, 0.04, 0.006, 0.002, MAT.NEON, [1, 1, 1], { em: 2 });
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) B(0.33 + i * 0.055, 1.4 - r * 0.052, 0.392, 0.018, 0.016, 0.008, MAT.METAL, [0.42, 0.43, 0.45]);
  B(0.34, 1.18, 0.392, 0.035, 0.05, 0.008, MAT.METAL, [0.5, 0.5, 0.52]); B(0.34, 1.18, 0.402, 0.004, 0.03, 0.002, MAT.DARK, black); B(0.43, 1.19, 0.392, 0.032, 0.022, 0.008, MAT.DARK, black); B(0.43, 1.19, 0.402, 0.026, 0.004, 0.002, MAT.NEON, [0.1, 0.9, 0.4], { em: 3 });
  B(0.385, 1.02, 0.39, 0.07, 0.045, 0.006, MAT.DARK, black); B(0.385, 1.02, 0.398, 0.045, 0.005, 0.002, MAT.NEON, [0.2, 0.8, 1], { em: 2 }); B(0.42, 0.86, 0.39, 0.035, 0.028, 0.012, MAT.METAL, trim); // 感應區與退幣口
  // 取物口
  B(-0.14, 0.4, 0.374, 0.3, 0.115, 0.006, MAT.DARK, black); B(-0.14, 0.375, 0.386, 0.27, 0.075, 0.006, MAT.METAL, [0.09, 0.095, 0.1]); B(-0.14, 0.465, 0.39, 0.27, 0.012, 0.012, MAT.METAL, trim); B(-0.14, 0.52, 0.376, 0.31, 0.01, 0.014, MAT.METAL, trim);
  // 百葉散熱孔與貼紙
  for (let i = 0; i < 4; i++) B(0.385, 0.25 + i * 0.05, 0.374, 0.1, 0.01, 0.006, MAT.DARK, black);
  if (R() < 0.8) B(0.38 + R() * 0.04, 0.58 + R() * 0.08, 0.374, 0.07, 0.05, 0.002, MAT.CLOTH, [0.42, 0.36, 0.14]);
  return n;
}

/** 局部座標的小工具：lx 左右、ly 高度、lz 前後（+z 朝馬路） */
function kit(add, x, z, yaw, seed) {
  let s = Math.floor(seed * 1e6) + 11; const R = () => ((s = (s * 48271) % 2147483647) / 2147483647), ct = cos(yaw), st = sin(yaw);
  return { R, B: (lx, ly, lz, hx, hy, hz, mat, col, o = {}) => add(x + ct * lx + st * lz, ly, z - st * lx + ct * lz, hx, hy, hz, mat, { col, yaw, rt: false, seed: R(), ...o }) };
}
const POLE = [0.07, 0.073, 0.08], TRIM = [0.16, 0.165, 0.175], INK = [0.012, 0.012, 0.014], RUST = [0.16, 0.075, 0.035];
/** 桿身：法蘭底座、螺栓、下粗上細、接箍、檢修蓋、貼紙 */
function shaft({ B, R }, { MAT }, top, r) {
  const cyl = (y, h, rad, col, mat = MAT.METAL) => B(0, y, 0, rad, h, rad, mat, col, { cyl: true });
  cyl(0.18, 0.03, r * 2.5, TRIM); cyl(0.26, 0.06, r * 1.75, POLE); for (const u of [-1, 1]) for (const w of [-1, 1]) B(u * r * 1.7, 0.23, w * r * 1.7, 0.018, 0.028, 0.018, MAT.METAL, RUST);
  cyl(1.35, 1.05, r * 1.35, POLE); cyl(2.44, 0.05, r * 1.6, TRIM); cyl((2.48 + top) / 2, (top - 2.48) / 2, r, POLE); for (let y = 4.1; y < top - 0.6; y += 1.9) cyl(y, 0.028, r * 1.3, TRIM);
  B(0, 0.85, r * 1.35, r * 0.75, 0.26, 0.012, MAT.METAL, TRIM); B(0, 0.85, r * 1.35 + 0.014, 0.008, 0.035, 0.003, MAT.DARK, INK);
  if (R() < 0.75) { const y = 1.75 + R() * 0.4; B(0, y, r * 1.38, r * 0.95, 0.15 + R() * 0.07, 0.004, MAT.CLOTH, [[0.42, 0.4, 0.34], [0.45, 0.31, 0.03], [0.3, 0.04, 0.03], [0.04, 0.18, 0.22]][Math.floor(R() * 4)]); for (let i = 0; i < 3; i++) B(0, y + 0.07 - i * 0.06, r * 1.38 + 0.006, r * (0.4 + R() * 0.4), 0.009, 0.001, MAT.CLOTH, INK); }
}
/** 路燈：v = { x, z, yaw, seed }。燈頭本身（發光面）沿用 city.js 的那塊，這裡補桿身、斜撐、燈臂與燈殼 */
export function lamp({ add, MAT }, v) {
  const k = kit(add, v.x, v.z, v.yaw, v.seed), { B, R } = k, M = { MAT }; shaft(k, M, 8.2, 0.085);
  for (const y of [0.98, 1.92]) { B(0, y, 0, 0.128, 0.022, 0.128, MAT.NEON, v.c, { em: 2.8, cyl: true }); for (const q of [-0.042, 0.042]) B(0, y + q, 0, 0.138, 0.012, 0.138, MAT.METAL, TRIM, { cyl: true }); } // 原本那截霓虹腰帶：改成兩道細燈環
  B(-0.118, 1.45, 0, 0.008, 0.38, 0.012, MAT.NEON, v.c, { em: 2.2 });
  B(0, 8.28, 0, 0.1, 0.1, 0.1, MAT.METAL, TRIM, { cyl: true }); B(0, 8.42, 0, 0.055, 0.045, 0.055, MAT.METAL, POLE, { cyl: true }); // 桿頂接頭
  B(0, 8.37, 1.08, 0.045, 0.045, 1.04, MAT.METAL, POLE, { slope: 0.015 }); // 燈臂
  B(0, 8.0, 0.44, 0.022, 0.022, 0.5, MAT.METAL, TRIM, { slope: 0.72 }); B(0, 7.62, 0.1, 0.07, 0.04, 0.07, MAT.METAL, TRIM); // 斜撐
  B(0, 8.33, 2.33, 0.19, 0.04, 0.72, MAT.METAL, POLE); B(0, 8.39, 2.27, 0.13, 0.03, 0.5, MAT.METAL, TRIM); B(0, 8.44, 2.2, 0.06, 0.025, 0.24, MAT.DARK, INK); B(0, 8.28, 1.62, 0.12, 0.08, 0.08, MAT.METAL, TRIM); // 燈殼
  for (const u of [-0.2, 0.2]) B(u, 8.24, 2.4, 0.016, 0.07, 0.72, MAT.METAL, POLE); B(0, 8.24, 3.14, 0.2, 0.07, 0.016, MAT.METAL, POLE); // 燈面四周的遮光緣
  B(0.1, 4.6, 0, 0.008, 3.4, 0.008, MAT.DARK, INK); for (let y = 2.9; y < 7.8; y += 1.25) B(0.09, y, 0, 0.02, 0.015, 0.025, MAT.METAL, TRIM); // 沿桿走的電線
  if (R() < 0.45) { B(0, 3.25, 0.17, 0.13, 0.2, 0.08, MAT.METAL, [0.1, 0.11, 0.1]); B(0, 3.47, 0.17, 0.15, 0.015, 0.1, MAT.METAL, TRIM); B(0.06, 3.3, 0.253, 0.012, 0.012, 0.004, MAT.NEON, [0.2, 0.95, 0.4], { em: 3 }); } // 接線盒
}
/** 紅綠燈桿：燈箱本身沿用 city.js 的號誌方塊，這裡補桿身、支架、上下蓋、遮光罩與行人按鈕 */
export function signal({ add, MAT }, v) {
  const k = kit(add, v.x, v.z, v.yaw, v.seed), { B } = k, M = { MAT }; shaft(k, M, 4.72, 0.095);
  B(0, 4.62, 0, 0.16, 0.05, 0.16, MAT.METAL, TRIM, { cyl: true }); B(0, 5.96, 0, 0.29, 0.035, 0.29, MAT.METAL, POLE); B(0, 6.02, 0, 0.17, 0.035, 0.17, MAT.METAL, TRIM); B(0, 4.66, 0, 0.27, 0.025, 0.27, MAT.METAL, POLE);
  for (const u of [-0.25, 0.25]) for (const w of [-0.25, 0.25]) B(u, 5.3, w, 0.02, 0.64, 0.02, MAT.METAL, POLE); // 四角包邊
  for (const y of [5.71, 5.33, 4.95]) for (const s of [-1, 1]) { B(0, y, s * 0.33, 0.15, 0.014, 0.085, MAT.DARK, INK); B(s * 0.33, y, 0, 0.085, 0.014, 0.15, MAT.DARK, INK); } // 每面三盞燈的遮光罩
  B(0, 1.12, 0.17, 0.075, 0.13, 0.05, MAT.METAL, [0.45, 0.31, 0.02]); B(0, 1.14, 0.228, 0.032, 0.032, 0.01, MAT.METAL, TRIM); B(0, 1.22, 0.223, 0.045, 0.01, 0.002, MAT.NEON, [1, 0.7, 0.1], { em: 2 }); // 行人按鈕
}

/** 路邊垃圾箱：v = { x, z, yaw（+z 朝馬路）, c, seed }。外框尺寸同原本的方塊（寬 1.8、深 1.0、高 1.35） */
export function bin({ add, MAT }, v) {
  const { B, R } = kit(add, v.x, v.z, v.yaw, v.seed), c = v.c, body = c.map((q) => q * 1.25 + 0.012), dark = c.map((q) => q * 0.6 + 0.008);
  for (const u of [-0.72, 0.72]) for (const w of [-0.34, 0.34]) { B(u, 0.23, w, 0.075, 0.075, 0.075, MAT.DARK, INK, { cyl: true }); B(u, 0.32, w, 0.06, 0.018, 0.06, MAT.METAL, TRIM); } // 腳輪
  B(0, 0.52, 0, 0.82, 0.18, 0.42, MAT.METAL, body, { rt: true }); B(0, 0.95, 0, 0.86, 0.26, 0.46, MAT.METAL, body, { rt: true }); B(0, 0.71, 0, 0.845, 0.018, 0.45, MAT.METAL, dark);
  for (let i = 0; i < 7; i++) { const u = -0.72 + i * 0.24; for (const s of [-1, 1]) B(u, 0.93, s * 0.468, 0.022, 0.23, 0.012, MAT.METAL, dark); } // 直筋
  B(0, 1.22, 0, 0.9, 0.035, 0.5, MAT.METAL, TRIM); for (const s of [-1, 1]) { B(s * 0.875, 0.9, 0, 0.03, 0.06, 0.36, MAT.METAL, INK); B(s * 0.9, 0.98, 0, 0.04, 0.025, 0.4, MAT.METAL, TRIM); } // 上緣與兩側叉車槽
  const open = R() < 0.35 ? (R() < 0.5 ? -1 : 1) : 0;
  for (const s of [-1, 1]) { const up = s === open; if (up) { B(s * 0.45, 1.27, 0, 0.42, 0.015, 0.46, MAT.DARK, INK); B(s * 0.45, 1.52, -0.4, 0.43, 0.24, 0.022, MAT.METAL, dark); for (let i = 0; i < 3; i++) { const r = 0.14 + R() * 0.07; B(s * (0.22 + i * 0.22), 1.3 + r * 0.4, R() * 0.3 - 0.1, r, r * 0.7, r * 0.9, MAT.DARK, [0.02, 0.022, 0.028]); } } else { B(s * 0.45, 1.285, 0.01, 0.435, 0.03, 0.49, MAT.METAL, dark); B(s * 0.45, 1.325, 0.0, 0.34, 0.012, 0.38, MAT.METAL, body); B(s * 0.45, 1.33, 0.44, 0.13, 0.018, 0.025, MAT.METAL, INK); } } // 兩片蓋子
  if (R() < 0.8) { const u = R() * 0.8 - 0.4; B(u, 0.93, 0.482, 0.17, 0.11, 0.003, MAT.CLOTH, [0.46, 0.33, 0.03]); for (let i = 0; i < 3; i++) B(u - 0.08 + i * 0.08, 0.93, 0.487, 0.022, 0.07, 0.001, MAT.CLOTH, INK); }
  for (let i = 0; i < 4; i++) B(R() * 1.5 - 0.75, 0.4 + R() * 0.15, 0.424, 0.03 + R() * 0.08, 0.02 + R() * 0.07, 0.003, MAT.CLOTH, RUST); // 鏽斑
}
/** 木箱：v = { x, y 中心高, z, h: [hx, hy, hz], yaw, seed } */
export function crate({ add, MAT }, v) {
  const { B, R } = kit(add, v.x, v.z, v.yaw, v.seed), [hx, hy, hz] = v.h, y = v.y, k = 0.8 + R() * 0.4, wood = [0.2 * k, 0.125 * k, 0.06 * k], edge = wood.map((q) => q * 0.65);
  B(0, y, 0, hx - 0.035, hy - 0.035, hz - 0.035, MAT.FRAME, wood.map((q) => q * 0.28), { rt: true }); // 裡面（板縫看進去是暗的）
  for (const u of [-1, 1]) for (const w of [-1, 1]) B(u * (hx - 0.025), y, w * (hz - 0.025), 0.028, hy, 0.028, MAT.FRAME, edge);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const yy = y - hy + (i + 0.5) * hy / 2, tone = wood.map((q) => q * (0.85 + R() * 0.3)); B(0, yy, s * (hz - 0.012), hx - 0.05, hy / 4 - 0.014, 0.012, MAT.FRAME, tone); B(s * (hx - 0.012), yy, 0, 0.012, hy / 4 - 0.014, hz - 0.05, MAT.FRAME, tone); }
  for (let i = 0; i < 4; i++) B(-hx + (i + 0.5) * hx / 2, y + hy - 0.01, 0, hx / 4 - 0.01, 0.012, hz - 0.012, MAT.FRAME, wood.map((q) => q * (0.9 + R() * 0.3)));
  if (R() < 0.7) { B(R() * 0.1 - 0.05, y + R() * 0.08, hz + 0.002, hx * 0.42, hy * 0.24, 0.002, MAT.CLOTH, [0.42, 0.39, 0.3]); B(0, y + hy * 0.08, hz + 0.006, hx * 0.3, 0.012, 0.001, MAT.CLOTH, INK); B(-hx * 0.08, y - hy * 0.06, hz + 0.006, hx * 0.2, 0.012, 0.001, MAT.CLOTH, INK); }
}
/** 人行道短柱：v = { x, z, c 燈環色, seed }。外框同原本（半徑 .08、高到 1.05） */
export function bollard({ add, MAT }, v) {
  const { B, R } = kit(add, v.x, v.z, v.yaw || 0, v.seed), cyl = (y, h, r, col, mat = MAT.METAL, o = {}) => B(0, y, 0, r, h, r, mat, col, { cyl: true, ...o }), paint = [0.34, 0.24, 0.018];
  cyl(0.168, 0.018, 0.15, TRIM); cyl(0.21, 0.028, 0.105, POLE); for (const u of [-1, 1]) for (const w of [-1, 1]) B(u * 0.085, 0.192, w * 0.085, 0.015, 0.018, 0.015, MAT.METAL, RUST);
  cyl(0.56, 0.33, 0.072, paint, MAT.METAL, { rt: true }); for (const y of [0.42, 0.56, 0.7]) cyl(y, 0.035, 0.0745, INK); // 黑黃條
  cyl(0.9, 0.016, 0.084, TRIM); cyl(0.95, 0.035, 0.08, v.c, MAT.NEON, { em: 4 }); cyl(1.0, 0.016, 0.086, TRIM); cyl(1.03, 0.014, 0.07, POLE); cyl(1.052, 0.01, 0.045, POLE); // 燈環與圓頂
  for (let i = 0; i < 2; i++) B(R() * 0.08 - 0.04, 0.25 + R() * 0.1, 0.0715, 0.006 + R() * 0.008, 0.008 + R() * 0.014, 0.0015, MAT.CLOTH, INK); // 掉漆
}
