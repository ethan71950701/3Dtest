// 程序化城市：輸出「圖元」（方塊／圓柱）、面光源、碰撞體、電纜。
// 同一份圖元同時給光柵化（instancing）與光追（BVH）使用，所以反射裡看到的就是真實幾何。
import { carveRooms } from './rooms.js';
import { drawPads } from './heli.js';
import { drawZips } from './zips.js';
import { drawCovers } from './covers.js';
import { TILE } from './atlas.js';

export const P = 120;           // 街區間距
export const N = 8;             // 道路線 -N..N
export const EDGE = P * N;      // 環路位置
export const HALF = P * (N + 1); // 地圖半寬（公尺）：陸地範圍 ±HALF
export const EXT = Math.ceil((HALF + 20) / 16) * 16; // 光源格與輻照體積的半寬
export const WATER_Z = -(EDGE + 70), WATER_Y = -1.8, SEA_Z = -1500; // 北側碼頭岸線：z 小於 WATER_Z 為水面（高度 WATER_Y）；光追格子涵蓋到 SEA_Z
export const RAIL_Z = 240, RAIL_Y = 13, RAIL_V = 21; // 高架列車的位置、高度、秒速
export const halfW = (k) => (Math.abs(k) % 2 === 0 ? 12 : 8);
export const RIM = EDGE + 26; // 可行駛範圍的最後防線，比外圈建築立面再外面一點
import { WAYS, HW, hits, hitsBox, at, layout, cutBoxes, coilBoxes } from './ways.js';
import { buildWays } from './waygeo.js';
import { ODD, oddBlock } from './oddblocks.js';
import { makeArch } from './arch.js';
import { placeHolos } from './holo.js';
import { dressStreets } from './props.js';
export const MAT = {
  CONCRETE: 0, RES: 1, GLASS: 2, METAL: 3, MONO: 4, STORE: 5, SIGN: 6, NEON: 7, DARK: 8, WALK: 9, LAMP: 10, CLOTH: 11, SIGNAL: 12, MEGA: 13, FRAME: 14, CONT: 15, ROAD: 16, PORT: 17, FAN: 18,
};

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
}
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [16, 8, 0].map((s) => Math.pow(((n >> s) & 255) / 255, 2.2)); };
const NEON = {
  pink: hex('#ff2a6d'), cyan: hex('#05d9e8'), yellow: hex('#fcd80a'), orange: hex('#ff6a00'), purple: hex('#a13df0'),
  red: hex('#ff1030'), green: hex('#12ff94'), blue: hex('#2f62ff'), white: hex('#d8ecff'), warm: hex('#ffb468'), sodium: hex('#ff8a22'),
};
// 分區：每區有自己的霓虹主色、燈色與建築組成
const DISTRICTS = {
  corp: { neon: ['cyan', 'white', 'red', 'blue'], lamp: hex('#bfe0ff'), kinds: ['tower', 'tower', 'round', 'twist', 'mono'], h: [110, 260], dens: 0.8 },
  neontown: { neon: ['pink', 'cyan', 'purple', 'yellow', 'orange'], lamp: hex('#ff9a4a'), kinds: ['mid', 'mid', 'mid', 'mega', 'round'], h: [34, 96], dens: 1, whole: ['bazaar', 'court'] },
  harbor: { neon: ['orange', 'yellow', 'green', 'red'], lamp: hex('#ff8a30'), kinds: ['mid', 'indus', 'indus', 'mega'], h: [22, 70], dens: 0.7, whole: ['yard', 'yard', 'tanks'] },
  lotus: { neon: ['red', 'pink', 'yellow', 'green'], lamp: hex('#ffa860'), kinds: ['mid', 'mid', 'mega', 'twist'], h: [40, 120], dens: 0.95, whole: ['court', 'bazaar'] },
  coast: { neon: ['cyan', 'pink', 'white'], lamp: hex('#c9d8d0'), kinds: ['husk', 'husk', 'husk', 'mid'], h: [16, 34], dens: 0.16, whole: ['lido', 'lido', 'husk'] }, // 廢棄度假海岸：多半熄燈
};
export function districtOf(x, z) {
  if (Math.hypot(x, z) < 190) return 'corp';
  if (x < -60 && z < -330) return 'coast';
  if (x < 0 && z >= -60) return 'neontown';
  if (x >= 0 && z > 0) return 'lotus';
  return z < 0 && x >= -60 ? 'harbor' : 'neontown';
}
export const DISTRICT_NAME = { corp: ['天際中樞', 'SPIRE CORE'], neontown: ['霓虹町', 'NEONTOWN'], harbor: ['鏽港', 'RUSTHARBOR'], lotus: ['紅蓮區', 'RED LOTUS'], coast: ['擱淺灣', 'STRANDLINE'] };
export const PLAZAS = [{ x: 60, z: 60, r0: 24, r1: 41, n: 70 }, { x: 418, z: 418, r0: 20, r1: 36, n: 60 }]; // 錦鯉廣場、蓮塔廣場

const corners = (o) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [o.x + c * a * o.hx + s * b * o.hz, o.z - s * a * o.hx + c * b * o.hz]); };
const apart = (A, B, ax) => { const f = (p) => p[0] * ax[0] + p[1] * ax[1], a = A.map(f), b = B.map(f); return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a); };
const sat = (q, o) => { const A = q.x0 === undefined ? corners(q) : [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]], B = corners(o), e = (l) => [[l[1][0] - l[0][0], l[1][1] - l[0][1]], [l[2][0] - l[1][0], l[2][1] - l[1][1]]]; return ![...e(A), ...e(B)].some((ax) => apart(A, B, ax)); };
layout(P, N, halfW);
export function buildCity(atlas, seed = 2088) {
  let R = rng(seed);
  const vends = [] /* 販賣機、路燈、號誌的位置：走近時由 engine 臨時組出細緻版（vend.js） */, prims = [], lights = [], solids = [], cables = [], steam = [], sites = [], odd = {}, lifts = [], ghosts = []; // sites：特殊街區與地標的位置

  let grp = 0; // 同一件街道家具共用一個編號：碰到高架或引道時整件拿掉；0 表示逐塊判斷，-1 表示不檢查
  const add = (x, y, z, hx, hy, hz, mat, o = {}) => {
    const c = o.col || [0.1, 0.1, 0.11];
    const p = { x, y, z, hx, hy, hz, mat, seed: o.seed ?? R(), yaw: o.yaw || 0, type: o.cyl ? 1 : o.slope ? 4 + o.slope : 0, grp, prm: o.prm || 0, r: c[0], g: c[1], b: c[2], em: o.em || 0, rt: o.rt !== false && (y < 45 || !!o.em || Math.max(hx, hy, hz) > 1.7) }; // 45 公尺以上的小零件不進光追，從街上看不出差別
    prims.push(p);
    return p;
  };
  for (const l of [solids, cables, steam]) { const f = l.push.bind(l); l.push = (...a) => { for (const q of a) q.grp = grp; return f(...a); }; }
  let fogK = 1; const light = (c, u, v, col, o = {}) => lights.push({ c, u, v, col, two: o.two ? 1 : 0, off: o.off || 0, fog: o.fog ?? fogK, grp }); // fog：對霧的貢獻倍率

  // ---- 招牌 ----
  // 面 f: 0:+x 1:-x 2:+z 3:-z
  const FN = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const flat = (f, px, y, pz, w, h, tile, em = 6.2) => { // 貼牆招牌：p 為牆面上的點
    const [nx, nz] = FN[f], t = 0.18;
    const ax = nx !== 0;
    add(px + nx * 0.12, y, pz + nz * 0.12, ax ? 0.12 : w / 2 + 0.18, h / 2 + 0.18, ax ? w / 2 + 0.18 : 0.12, MAT.FRAME, { col: [0.03, 0.03, 0.035] });
    const o = 0.24 + t;
    add(px + nx * o, y, pz + nz * o, ax ? t : w / 2, h / 2, ax ? w / 2 : t, MAT.SIGN, { prm: tile, em, col: [1, 1, 1] });
    const a = atlas.avg[tile % 100];
    const T = [nz, 0, -nx];
    const e = o + t + 0.03;
    // 法線 = cross(u,v) 必須朝外；u=T*w/2, v=up*h/2 → cross(T,up) = n
    light([px + nx * e, y, pz + nz * e], [T[0] * w / 2, 0, T[2] * w / 2], [0, h / 2, 0], a.map((v) => v * em * 1.15));
  };
  const blade = (f, px, y, pz, w, h, tile, em = 9) => { // 直式側招：垂直於牆面，兩面發光
    const [nx, nz] = FN[f], d = 0.5 + w / 2, t = 0.16, ax = nx !== 0;
    const cx = px + nx * d, cz = pz + nz * d;
    add(cx, y, cz, ax ? w / 2 : t, h / 2, ax ? t : w / 2, MAT.SIGN, { prm: tile, em, col: [1, 1, 1] });
    for (const s of [-1, 1]) add(px + nx * 0.25, y + s * h * 0.38, pz + nz * 0.25, ax ? 0.3 : 0.05, 0.05, ax ? 0.05 : 0.3, MAT.DARK, { rt: false });
    const a = atlas.avg[tile % 100];
    const u = ax ? [0, 0, 0] : [0, 0, 0]; if (ax) u[0] = w / 2; else u[2] = w / 2;
    light([cx, y, cz], u, [0, h / 2, 0], a.map((v) => v * em * 1.1), { two: true, off: t + 0.04 });
  };
  const strip = (x, y, z, hx, hy, hz, col, em = 10, lit = false, prm = 0) => { // prm 2 = 販賣機正面
    add(x, y, z, hx, hy, hz, MAT.NEON, { col, em, prm });
    if (!lit) return;
    const m = Math.max(hx, hy, hz);
    if (m === hy) light([x, y, z], [Math.max(hx, 0.1), 0, 0], [0, hy, 0], col.map((v) => v * em), { two: true, off: Math.max(hx, hz) + 0.06 });
    else if (m === hx) light([x, y - hy - 0.05, z], [hx, 0, 0], [0, 0, Math.max(hz, 0.1)], col.map((v) => v * em), {});
    else light([x, y - hy - 0.05, z], [Math.max(hx, 0.1), 0, 0], [0, 0, hz], col.map((v) => v * em), {});
  };
  const face = (b, f) => { // 方塊 b 的第 f 面
    const [nx, nz] = FN[f];
    return { nx, nz, L: nx ? b.hz * 2 : b.hx * 2, at: (s, o = 0) => [b.x + nx * (b.hx + o) + (nx ? 0 : s), b.z + nz * (b.hz + o) + (nx ? s : 0)] };
  };
  const V = () => TILE.VERT + R.int(0, 15), Hh = () => TILE.HORI + R.int(0, 15), Pp = () => R.int(0, 7), Ll = () => TILE.LAND + R.int(0, 3);

  // ---- 共用小物 ----
  let R2 = rng(seed + 77); // 細節用自己的亂數，調整數量不會影響建築配置
  const CONT = [[0.24, 0.035, 0.025], [0.02, 0.12, 0.14], [0.26, 0.15, 0.02], [0.03, 0.05, 0.16], [0.16, 0.16, 0.155], [0.06, 0.13, 0.05], [0.25, 0.07, 0.01]];
  const stack = (x, z, n, ax, solid = true, y0 = 0.15) => { for (let i = 0; i < n; i++) add(x + R2.range(-0.12, 0.12), y0 + 1.3 + i * 2.62, z + R2.range(-0.05, 0.05), ax ? 6.06 : 1.22, 1.3, ax ? 1.22 : 6.06, MAT.CONT, { col: R2.pick(CONT) }); if (solid) solids.push({ x, z, hx: ax ? 6.1 : 1.3, hz: ax ? 1.3 : 6.1 }); };
  const litBox = (x, z, e) => { // 開著門、有人在用的貨櫃：門口透出燈光
    const c = NEON[R2.pick(['warm', 'warm', 'cyan', 'white'])]; add(x, 1.45, z, 6.06, 1.3, 1.22, MAT.CONT, { col: R2.pick(CONT) }); strip(x + e * 6.09, 1.42, z, 0.04, 1.05, 0.98, c, 2.2, false); for (const q of [-1, 1]) add(x + e * 6.7, 1.42, z + q * 1.3, 0.62, 1.15, 0.04, MAT.CONT, { col: [0.16, 0.16, 0.155] }); light([x + e * 6.25, 1.5, z], [0, 0, -e * 0.98], [0, 1, 0], c.map((v) => v * 34), { fog: 0.4 }); solids.push({ x, z, hx: 6.1, hz: 1.3 });
  };
  const hut = (x, z) => { add(x, 1.75, z, 3.4, 1.6, 1.7, MAT.METAL, { col: [0.05, 0.12, 0.13] }); add(x, 3.45, z, 3.7, 0.1, 2, MAT.DARK); for (const f of [-1, 1]) { strip(x, 2.05, z + f * 1.73, 2.5, 0.45, 0.03, NEON.warm, 3, false); light([x, 2.05, z + f * 1.9], [f * 2.5, 0, 0], [0, 0.45, 0], NEON.warm.map((v) => v * 30), { fog: 0.4 }); for (const q of [-1.7, 0, 1.7]) add(x + q, 2.05, z + f * 1.8, 0.05, 0.5, 0.03, MAT.DARK, { rt: false }); } solids.push({ x, z, hx: 3.5, hz: 1.8 }); };
  const SEG = [0x77, 0x24, 0x5d, 0x6d, 0x2e, 0x6b, 0x7b, 0x25, 0x7f, 0x6f]; // 七段字形：上、左上、右上、中、左下、右下、下
  const num7 = (x, y, z, b, n) => { [Math.floor(n / 10), n % 10].forEach((d, i) => { const ox = x + b * (i ? 1.15 : -1.15); [[0, 1.5, 1], [-0.72, 0.75, 0], [0.72, 0.75, 0], [0, 0, 1], [-0.72, -0.75, 0], [0.72, -0.75, 0], [0, -1.5, 1]].forEach(([dx, dy, hz], k) => { if (SEG[d] >> k & 1) add(ox + b * dx, y + dy, z, hz ? 0.55 : 0.15, hz ? 0.15 : 0.58, 0.16, MAT.CLOTH, { col: [0.34, 0.33, 0.3] }); }); }); };
  const round3 = (x, z, r) => { solids.push({ x, z, hx: r * 0.94, hz: r * 0.42 }, { x, z, hx: r * 0.42, hz: r * 0.94 }, { x, z, hx: r * 0.74, hz: r * 0.74 }); };
  const mast = (x, z, h, c) => { add(x, h / 2, z, 0.2, h / 2, 0.2, MAT.DARK, { cyl: true, col: [0.07, 0.07, 0.07] }); add(x, h, z, 1.7, 0.1, 0.5, MAT.DARK); for (const s of [-1, 1]) add(x + s, h - 0.22, z, 0.55, 0.08, 0.32, MAT.LAMP, { col: c, em: 22 }); light([x, h - 0.4, z], [1.6, 0, 0], [0, 0, 0.5], c.map((v) => v * 340), { fog: 0.12 }); solids.push({ x, z, hx: 0.25, hz: 0.25 }); };
  const palm = (x, z) => { const h = R2.range(4.5, 7.5), dx = R2.range(-0.3, 0.3), dz = R2.range(-0.3, 0.3); for (let i = 0; i < 4; i++) add(x + dx * i, h * (i + 0.5) / 4, z + dz * i, 0.17 - i * 0.02, h / 8 + 0.03, 0.17 - i * 0.02, MAT.CLOTH, { cyl: true, col: [0.07, 0.055, 0.04] }); const tx = x + dx * 3, tz = z + dz * 3; for (let i = 0; i < 7; i++) { const a = i * 0.9 + R2(), c = Math.cos(a), s = Math.sin(a), col = [0.035, 0.05, 0.03]; add(tx + c * 0.8, h + 0.12, tz - s * 0.8, 0.85, 0.03, 0.17, MAT.CLOTH, { yaw: a, col, rt: i < 4 }); add(tx + c * 2, h - 0.22, tz - s * 2, 0.55, 0.03, 0.13, MAT.CLOTH, { yaw: a, col, rt: false }); } solids.push({ x, z, hx: 0.2, hz: 0.2 }); };
  const tree = (x, y, z, c) => { add(x, y + 3, z, 0.16, 3, 0.16, MAT.DARK, { cyl: true }); for (let i = 0; i < 5; i++) { const q = 2.4 - i * 0.4; add(x, y + 2.2 + i, z, q, 0.05, q, MAT.NEON, { cyl: true, col: c, em: 5 }); } light([x, y + 2, z], [2, 0, 0], [0, 0, 2], c.map((v) => v * 6)); };
  const stall = (x, z) => { const c = NEON[R2.pick(['orange', 'pink', 'yellow', 'green', 'red'])]; add(x, 0.65, z, 1.7, 0.5, 1, MAT.METAL, { col: [0.2, 0.12, 0.08] }); add(x, 2.75, z, 2.1, 0.08, 1.5, MAT.CLOTH, { col: c.map((v) => v * 0.4 + 0.02) }); for (const s of [-1, 1]) add(x + s * 1.8, 1.45, z, 0.05, 1.3, 0.05, MAT.DARK); strip(x, 2.6, z, 1.7, 0.04, 0.06, NEON.warm, 14, false); light([x, 2.5, z], [1.7, 0, 0], [0, 0, 0.3], NEON.warm.map((v) => v * 12)); flat(2, x, 3.4, z + 1.4, 3.6, 0.9, Hh(), 5); flat(3, x, 3.4, z - 1.4, 3.6, 0.9, Hh(), 5); solids.push({ x, z, hx: 1.8, hz: 1.1 }); steam.push([x, 1.4, z, 1.2]); };

  function dressRoof(b, D, tall) {
    const top = b.y + b.hy, m = Math.min(b.hx, b.hz);
    add(b.x, top + 0.5, b.z, b.hx + 0.15, 0.5, b.hz + 0.15, MAT.CONCRETE, { col: [0.06, 0.06, 0.065] });
    const n = R.int(2, 4);
    for (let i = 0; i < n; i++) {
      const w = R.range(1.2, m * 0.4), h = R.range(0.8, 2.6);
      add(b.x + R.range(-0.6, 0.6) * b.hx, top + 1 + h, b.z + R.range(-0.6, 0.6) * b.hz, w, h, w * R.range(0.6, 1), MAT.METAL, { col: [0.12, 0.12, 0.13] });
    }
    if (R.chance(0.5)) add(b.x + b.hx * 0.4, top + 3.2, b.z - b.hz * 0.4, 1.7, 2.2, 1.7, MAT.METAL, { cyl: true, col: [0.16, 0.12, 0.1] });
    if (tall || R.chance(0.4)) {
      const ah = R.range(6, tall ? 26 : 12);
      add(b.x - b.hx * 0.3, top + 1 + ah, b.z + b.hz * 0.2, 0.14, ah, 0.14, MAT.DARK);
      add(b.x - b.hx * 0.3, top + 1.4 + ah * 2, b.z + b.hz * 0.2, 0.28, 0.28, 0.28, MAT.LAMP, { col: NEON.red, em: 24, prm: 1 });
    }
  }
  function storefront(b, D, faces) {
    // 雨棚 + 店招
    for (const f of faces) {
      const F = face(b, f), cnt = Math.max(1, Math.floor(F.L / 7));
      for (let i = 0; i < cnt; i++) {
        const s = ((i + 0.5) / cnt - 0.5) * F.L;
        if (R.chance(0.5 * D.dens + 0.12)) { const [px, pz] = F.at(s); flat(f, px, 4.75, pz, 4.6, 1.15, Hh(), 5); }
        if (R.chance(0.4)) { const [px, pz] = F.at(s, 0.9); add(px, 3.55, pz, F.nx ? 0.9 : 2.3, 0.07, F.nx ? 2.3 : 0.9, MAT.CLOTH, { col: R.pick([hex('#7a1020'), hex('#0b4a55'), hex('#5a4a10'), hex('#222228')]) }); }
        if (R.chance(0.28 * D.dens)) { // 自動販賣機
          const [px, pz] = F.at(s + 2.6, 0.45); const c = NEON[R.pick(['cyan', 'white', 'pink', 'yellow'])];
          const mark = prims.length; add(px, 1.15, pz, F.nx ? 0.4 : 0.55, 1, F.nx ? 0.55 : 0.4, MAT.DARK, { col: c.map((v) => v * 0.3) });
          const [qx, qz] = F.at(s + 2.6, 0.87); strip(qx, 1.35, qz, F.nx ? 0.02 : 0.45, 0.62, F.nx ? 0.45 : 0.02, c, 3.2, false, 2);
          for (let q = mark; q < prims.length; q++) prims[q].lod = 2; vends.push({ ref: prims[mark], x: px, y: 0.15, z: pz, yaw: Math.atan2(F.nx, F.nz), c, seed: Math.abs(px * 7.31 + pz * 3.17) % 1, first: mark });
          light([qx + F.nx * 0.1, 1.35, qz + F.nz * 0.1], [F.nz * 0.45, 0, -F.nx * 0.45], [0, 0.62, 0], c.map((v) => v * 6));
        }
      }
    }
  }
  function clutter(b, D, f, dens) { // 冷氣、管線、陽台、側招
    const F = face(b, f), y0 = b.y - b.hy, H = b.hy * 2;
    const nb = Math.round(F.L / 5.2 * dens * D.dens * 1.15);
    for (let i = 0; i < nb; i++) {
      const w = R.range(1.4, 2.5), h = w * 4, y = y0 + R.range(6 - y0 > 0 ? 6 - y0 : 1, Math.max(8, Math.min(H * 0.6, 30))) + h / 2;
      if (y + h / 2 > y0 + H) continue;
      const [px, pz] = F.at(R.range(-0.46, 0.46) * F.L); blade(f, px, y, pz, w, h, V());
    }
    if (H > 22 && R.chance(0.42 * D.dens)) { const w = Math.min(F.L * 0.62, R.range(6, 11)); const h = w * 2; if (h < H - 12) { const [px, pz] = F.at(R.range(-0.15, 0.15) * F.L); flat(f, px, y0 + R.range(8 + h / 2, Math.max(9 + h / 2, Math.min(H - h / 2 - 2, 48))), pz, w, h, Pp() + 100, 3.6); } }
    else if (H > 14 && R.chance(0.35 * D.dens)) { const w = Math.min(F.L * 0.8, R.range(7, 13)); const [px, pz] = F.at(0); flat(f, px, y0 + R.range(8, Math.max(9, H - w / 2)), pz, w, w / 2, Ll(), 3.6); }
    const na = Math.round(F.L * H / 130 * dens);
    for (let i = 0; i < na; i++) { const [px, pz] = F.at(R.range(-0.45, 0.45) * F.L, 0.3); const y = y0 + R.range(6, H - 1.5); add(px, y, pz, F.nx ? 0.32 : 0.5, 0.36, F.nx ? 0.5 : 0.32, MAT.FRAME, { col: [0.2, 0.2, 0.2], rt: false }); }
    if (R.chance(0.6)) { const [px, pz] = F.at(R.pick([-0.47, 0.47]) * F.L, 0.16); add(px, y0 + H / 2, pz, 0.13, H / 2, 0.13, MAT.DARK, { cyl: true, col: [0.14, 0.08, 0.05] }); }
    if (R.chance(0.5)) { // 逃生梯／陽台
      const s = R.range(-0.3, 0.3) * F.L, w = R.range(1.6, 3);
      for (let y = y0 + 6.2; y < y0 + H - 2; y += 3.2) { const [px, pz] = F.at(s, 0.65); add(px, y, pz, F.nx ? 0.65 : w, 0.07, F.nx ? w : 0.65, MAT.DARK, { col: [0.08, 0.08, 0.08], rt: y < 20 }); const [qx, qz] = F.at(s, 1.27); add(qx, y + 0.55, qz, F.nx ? 0.03 : w, 0.45, F.nx ? w : 0.03, MAT.FRAME, { col: [0.07, 0.09, 0.09], rt: false }); }
    }
  }
  const neonEdges = (b, D, em = 9, lit = true) => {
    const c = NEON[R.pick(D.neon)];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (R.chance(0.6)) strip(b.x + sx * (b.hx + 0.05), b.y, b.z + sz * (b.hz + 0.05), 0.12, b.hy * 0.96, 0.12, c, em, false);
    if (R.chance(0.7)) { const y = b.y + b.hy - 0.3; strip(b.x, y, b.z + b.hz + 0.1, b.hx, 0.12, 0.08, c, em, lit); strip(b.x, y, b.z - b.hz - 0.1, b.hx, 0.12, 0.08, c, em, lit); strip(b.x + b.hx + 0.1, y, b.z, 0.08, 0.12, b.hz, c, em); strip(b.x - b.hx - 0.1, y, b.z, 0.08, 0.12, b.hz, c, em); }
  };

  // ---- 建築類型 ----
  const wallCol = () => R.pick([[0.15, 0.14, 0.14], [0.115, 0.13, 0.15], [0.2, 0.15, 0.11], [0.09, 0.12, 0.12], [0.18, 0.09, 0.075], [0.08, 0.105, 0.15]]);
  const K = {
    mid(r, D, hr) {
      // 將地塊切成並排窄樓
      const wx = r.x1 - r.x0, wz = r.z1 - r.z0, alongX = wx >= wz, L = alongX ? wx : wz;
      let s = 0;
      while (s < L - 1) {
        let w = R.range(11, 20); if (L - s - w < 9) w = L - s;
        const q = alongX ? { x0: r.x0 + s, x1: r.x0 + s + w, z0: r.z0, z1: r.z1 } : { x0: r.x0, x1: r.x1, z0: r.z0 + s, z1: r.z0 + s + w };
        s += w;
        const h = R.range(hr[0], hr[1]) * (R.chance(0.2) ? 1.35 : 1), hx = (q.x1 - q.x0) / 2, hz = (q.z1 - q.z0) / 2, x = q.x0 + hx, z = q.z0 + hz;
        const base = add(x, 2.75, z, hx - 0.1, 2.75, hz - 0.1, MAT.STORE, { col: wallCol() });
        const m = R.pick([MAT.RES, MAT.RES, MAT.RES, MAT.METAL, MAT.GLASS]), col = wallCol(), inset = R.range(0.3, 1.2);
        const split = h > 36 && R.chance(0.6) ? R.range(0.5, 0.75) : 1, h1 = (h - 5.5) * split;
        const b = add(x, 5.5 + h1 / 2, z, hx - inset, h1 / 2, hz - inset, m, { col });
        add(x, 5.62, z, hx + 0.12, 0.14, hz + 0.12, MAT.CONCRETE, { col: [0.05, 0.05, 0.055] });
        let topB = b;
        if (split < 1) { const h2 = (h - 5.5) * (1 - split); topB = add(x, 5.5 + h1 + h2 / 2, z, (hx - inset) * 0.78, h2 / 2, (hz - inset) * 0.78, R.pick([MAT.RES, MAT.GLASS, MAT.METAL]), { col: wallCol() }); }
        const faces = [0, 1, 2, 3].filter((f) => alongX ? f > 1 || (f === 0 && s >= L - 1) || (f === 1 && s - w < 1) : f < 2 || (f === 2 && s >= L - 1) || (f === 3 && s - w < 1));
        storefront(base, D, faces); for (const f of faces) clutter(b, D, f, 1);
        if (R.chance(0.35 * D.dens)) neonEdges(b, D);
        dressRoof(topB, D, false);
        if (R.chance(0.22 * D.dens)) { // 屋頂大看板
          const f = R.pick(faces), F = face(topB, f), w2 = Math.min(F.L * 0.95, 14), y = topB.y + topB.hy + 2.4 + w2 / 4; const [px, pz] = F.at(0, -0.8);
          flat(f, px, y, pz, w2, w2 / 2, Ll(), 4); for (const k of [-0.35, 0, 0.35]) { const [ax, az] = F.at(k * w2, -1); add(ax, y - w2 / 4 - 1, az, 0.1, 1.6, 0.1, MAT.DARK, { rt: false }); }
        }
      }
    },
    mega(r, D, hr) {
      const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, x = r.x0 + hx, z = r.z0 + hz, h = Math.max(90, hr[1] * R.range(1.1, 1.6)), col = R.pick([[0.19, 0.14, 0.1], [0.13, 0.14, 0.155], [0.165, 0.105, 0.09]]);
      const base = add(x, 3.5, z, hx, 3.5, hz, MAT.STORE, { col });
      storefront({ ...base, hy: 2.75, y: 2.75 }, D, [0, 1, 2, 3]);
      const b = add(x, 7 + (h - 7) / 2, z, hx * 0.86, (h - 7) / 2, hz * 0.86, MAT.MEGA, { col });
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(x + sx * hx * 0.88, 7 + (h - 7) * 0.48, z + sz * hz * 0.88, hx * 0.11, (h - 7) * 0.48, hz * 0.11, MAT.METAL, { col: col.map((v) => v * 0.7) });
      const nb = R.int(5, 9);
      for (let i = 0; i < nb; i++) { // 外凸模組
        const f = R.int(0, 3), F = face(b, f), w = F.L * R.range(0.18, 0.36), hh = R.range(4.8, 14.4), d = R.range(1.5, 4); const [px, pz] = F.at(R.range(-0.28, 0.28) * F.L, d);
        const q = add(px, R.range(20, h - 18), pz, F.nx ? d : w, hh, F.nx ? w : d, R.pick([MAT.MEGA, MAT.METAL, MAT.RES]), { col: R.pick([col, [0.25, 0.09, 0.03], [0.03, 0.13, 0.14], [0.2, 0.15, 0.02]]) });
        { const nc = NEON[R.pick(D.neon)]; strip(q.x, q.y - q.hy - 0.1, q.z, q.hx + 0.05, 0.09, q.hz + 0.05, nc, 5, false); add(q.x, q.y - q.hy - 0.17, q.z, q.hx - 0.14, 0.07, q.hz - 0.14, MAT.DARK, { col: [0.05, 0.05, 0.055] }); light([q.x, q.y - q.hy - 0.3, q.z], [q.hx, 0, 0], [0, 0, q.hz], nc.map((v) => v * 0.9)); } // 底面加蓋板，只露出一圈燈邊
      }
      for (let f = 0; f < 4; f++) {
        const F = face(b, f), w = Math.min(F.L * 0.46, 19); const [px, pz] = F.at(R.range(-0.18, 0.18) * F.L, 0);
        if (R.chance(0.85)) flat(f, px, R.range(14 + w, Math.min(62, h - w - 4)), pz, w, w * 2, Pp() + 100, 3.4);
        clutter({ ...b, hy: 20, y: 27 }, D, f, 0.8);
      }
      for (let k = 1; k < 4; k++) add(x, 7 + (h - 7) * k / 4, z, hx * 0.9, 0.7, hz * 0.9, MAT.CONCRETE, { col: [0.05, 0.05, 0.055] });
      neonEdges(add(x, h + 3, z, hx * 0.7, 3, hz * 0.7, MAT.METAL, { col }), D, 12); dressRoof({ x, y: h + 3, z, hx: hx * 0.68, hy: 3, hz: hz * 0.68 }, D, true);
    },
    tower(r, D, hr) {
      const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, x = r.x0 + hx, z = r.z0 + hz, h = R.range(hr[0], hr[1]); const c = NEON[R.pick(D.neon)], m = R.pick([MAT.GLASS, MAT.GLASS, MAT.MONO]), col = R.pick([[0.03, 0.045, 0.06], [0.05, 0.04, 0.035], [0.025, 0.05, 0.05]]);
      const base = add(x, 4, z, hx, 4, hz, MAT.STORE, { col: [0.05, 0.05, 0.06] }); storefront({ ...base, hy: 2.75, y: 2.75 }, { ...D, dens: 0.8 }, [0, 1, 2, 3]);
      let y = 8, sx = hx * 0.92, sz = hz * 0.92, last; const n = R.int(2, 4);
      for (let i = 0; i < n; i++) {
        const hh = (h - 8) / n * R.range(0.85, 1.15); last = add(x, y + hh / 2, z, sx, hh / 2, sz, m, { col });
        strip(x, y + hh - 0.2, z, sx + 0.12, 0.16, sz + 0.12, c, 7, i < 2); y += hh; if (i < n - 1) { sx *= R.range(0.72, 0.9); sz *= R.range(0.72, 0.9); }
      }
      if (R.chance(0.7)) for (const s of [-1, 1]) add(x + s * (hx * 0.93), y * 0.36, z, 0.9, y * 0.36, hz * 0.18, MAT.METAL, { col: [0.05, 0.05, 0.055] });
      for (let f = 0; f < 4; f++) { // 塔樓立面巨幕 + 低層側招
        const F = face({ hx: hx * 0.92, hz: hz * 0.92, x, z }, f), t = R();
        if (t < 0.42) { const w = Math.min(F.L * R.range(0.32, 0.55), 15), [px, pz] = F.at(R.range(-0.2, 0.2) * F.L); flat(f, px, 11 + w, pz, w, w * 2, Pp() + 100, 3.4); }
        else if (t < 0.62) { const w = Math.min(F.L * 0.8, 20), [px, pz] = F.at(0); flat(f, px, 11 + w / 4, pz, w, w / 2, Ll(), 3.6); }
        for (let i = R.int(1, 3); i > 0; i--) { const w = R.range(1.6, 2.6), [px, pz] = F.at(R.range(-0.46, 0.46) * F.L); blade(f, px, R.range(8, 15) + w * 2, pz, w, w * 4, V()); }
      }
      dressRoof(last, D, true);
      for (const [a, b] of [[1, 1], [-1, -1]]) add(x + a * sx * 0.8, y + 5, z + b * sz * 0.8, 0.5, 5, 0.5, MAT.METAL, { col: [0.05, 0.05, 0.05] });
    },
    mono(r, D, hr) {
      const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, x = r.x0 + hx, z = r.z0 + hz, h = hr[1] * R.range(0.8, 1.25), c = NEON[R.pick(['red', 'white', 'cyan'])];
      add(x, 3, z, hx, 3, hz, MAT.MONO, { col: c });
      const b = add(x, 6 + h / 2, z, hx * 0.62, h / 2, hz * 0.62, MAT.MONO, { col: c });
      for (const s of [-1, 1]) { add(x + s * hx * 0.72, 6 + h * 0.36, z, hx * 0.1, h * 0.36, hz * 0.8, MAT.MONO, { col: c }); add(x, 6 + h * 0.28, z + s * hz * 0.72, hx * 0.5, h * 0.28, hz * 0.1, MAT.GLASS, { col: [0.02, 0.02, 0.025] }); }
      for (let i = 0; i < 3; i++) strip(x, 6 + h + 1 + i * 2.2, z, hx * (0.62 - i * 0.12), 0.2, hz * (0.62 - i * 0.12), c, 11, i === 0);
      for (let f = 0; f < 4; f += 1) { const F = face({ x, z, hx, hz }, f); const [px, pz] = F.at(0, 0.05); strip(px, 5.6, pz, F.nx ? 0.05 : hx * 0.95, 0.09, F.nx ? hz * 0.95 : 0.05, c, 9, true); }
      dressRoof({ ...b, hy: h / 2 + 7 }, D, true);
    },
    round(r, D, hr) {
      const rad = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, h = R.range(Math.max(55, hr[0]), Math.max(80, hr[1])), c = NEON[R.pick(D.neon)];
      const base = add(x, 3, z, (r.x1 - r.x0) / 2, 3, (r.z1 - r.z0) / 2, MAT.STORE, { col: wallCol() }); storefront({ ...base, hy: 2.75, y: 2.75 }, D, [0, 1, 2, 3]);
      let y = 6, q = rad * 0.94; const n = R.int(3, 5);
      for (let i = 0; i < n; i++) { const hh = (h - 6) / n; add(x, y + hh / 2, z, q, hh / 2, q, i % 2 ? MAT.RES : MAT.GLASS, { cyl: true, col: [0.05, 0.055, 0.07] }); add(x, y + hh, z, q + 0.8, 0.6, q + 0.8, MAT.CONCRETE, { cyl: true, col: [0.06, 0.06, 0.065] }); add(x, y + hh - 0.75, z, q + 0.55, 0.13, q + 0.55, MAT.NEON, { cyl: true, col: c, em: 9 }); y += hh; q *= R.range(0.84, 0.97); }
      add(x, y + 8, z, 0.6, 8, 0.6, MAT.METAL, { cyl: true }); add(x, y + 16.4, z, 0.5, 0.4, 0.5, MAT.LAMP, { cyl: true, col: NEON.red, em: 24, prm: 1 });
    },
    twist(r, D, hr) {
      const rad = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, h = Math.max(100, hr[1] * R.range(0.9, 1.2)), c = NEON[R.pick(D.neon)];
      const base = add(x, 3, z, (r.x1 - r.x0) / 2, 3, (r.z1 - r.z0) / 2, MAT.STORE, { col: [0.05, 0.05, 0.06] }); storefront({ ...base, hy: 2.75, y: 2.75 }, D, [0, 1, 2, 3]);
      const n = Math.round(h / 7.6), s = rad * 0.72, sd = R();
      for (let i = 0; i < n; i++) { const k = 1 - 0.35 * i / n, yaw = i * 0.075, y = 6 + (i + 0.5) * 7.6; add(x, y, z, s * k, 3.6, s * k, MAT.GLASS, { yaw, col: [0.03, 0.04, 0.055], seed: (sd + i * 0.137) % 1 }); add(x, y + 3.75, z, s * k * 1.05, 0.16, s * k * 1.05, i % 3 === 0 ? MAT.NEON : MAT.CONCRETE, { yaw, col: i % 3 === 0 ? c : [0.05, 0.05, 0.05], em: 6 }); }
    },
    indus(r, D, hr) {
      const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, x = r.x0 + hx, z = r.z0 + hz, h = R.range(12, 26);
      const b = add(x, h / 2, z, hx * 0.98, h / 2, hz * 0.62, MAT.METAL, { col: R.pick([[0.16, 0.1, 0.06], [0.1, 0.12, 0.12], [0.18, 0.14, 0.05]]) }); add(x, 1.5, z, hx, 1.5, hz, MAT.STORE, { col: [0.1, 0.09, 0.08] });
      for (let i = 0; i < 3; i++) { const cx = x + (i - 1) * hx * 0.62, rr = R.range(2.2, 4), hh = R.range(9, 24); add(cx, hh, z + hz * 0.78, rr, hh, rr, MAT.METAL, { cyl: true, col: [0.17, 0.15, 0.13] }); add(cx, hh * 2 + 0.2, z + hz * 0.78, rr + 0.15, 0.14, rr + 0.15, MAT.NEON, { cyl: true, col: NEON.orange, em: 8 }); }
      const ch = R.range(24, 40); add(x - hx * 0.7, ch, z - hz * 0.78, 1.8, ch, 1.8, MAT.CONCRETE, { cyl: true, col: [0.14, 0.1, 0.09] }); add(x - hx * 0.7, ch * 2, z - hz * 0.78, 2, 0.35, 2, MAT.LAMP, { cyl: true, col: NEON.red, em: 14, prm: 1 }); steam.push([x - hx * 0.7, ch * 2 + 1, z - hz * 0.78, 5]);
      for (let f = 0; f < 4; f++) clutter(b, D, f, 0.7); dressRoof(b, D, false);
    },
    // ---- 以下為佔滿整塊街區的類型（自己放碰撞體，車可以開進去）----
    yard(r, D) { // 貨櫃場
      const cx = (r.x0 + r.x1) / 2; let k = 0;
      for (let z = r.z0 + 6; z < r.z1 - 4; z += 14.5) for (let x = r.x0 + 9; x < r.x1 - 7; x += 13.6) { if (Math.abs(x - cx) < 6.5 && k++ % 3) continue; if (R2.chance(0.1)) litBox(x, z, R2.chance(0.5) ? 1 : -1); else if (R2.chance(0.82)) stack(x, z, R2.int(1, 4), true); }
      for (const s of [-1, 1]) for (const q of [-1, 1]) mast(cx + s * (r.x1 - r.x0) * 0.27, (r.z0 + r.z1) / 2 + q * (r.z1 - r.z0) * 0.47, 15, q * s > 0 ? NEON.sodium : NEON.white);
      hut(cx, r.z1 - 2.6); hut(cx, r.z0 + 1.8);
    },
    tanks(r) { // 儲槽區
      const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, q = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 4;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = cx + a * q * 1.08, z = cz + b * q * 1.08, rad = q * R2.range(0.62, 0.78), h = R2.range(6, 11), c = R2.pick([NEON.sodium, NEON.green, NEON.orange]);
        add(x, h, z, rad, h, rad, MAT.METAL, { cyl: true, col: R2.pick([[0.2, 0.18, 0.15], [0.13, 0.16, 0.17], [0.22, 0.12, 0.06]]) }); add(x, h * 2 + 0.25, z, rad + 0.7, 0.12, rad + 0.7, MAT.DARK, { cyl: true, col: [0.06, 0.06, 0.06] }); add(x, h * 2 - 0.15, z, rad + 0.3, 0.1, rad + 0.3, MAT.NEON, { cyl: true, col: c, em: 6 }); add(x, h * 0.9, z, rad + 0.12, 0.28, rad + 0.12, MAT.CONCRETE, { cyl: true, col: [0.3, 0.2, 0.03] });
        light([x, h * 2 - 0.5, z - b * (rad + 0.6)], [rad * 0.6, 0, 0], [0, 0, 0.3], c.map((v) => v * 22)); round3(x, z, rad);
        for (const k of [0.32, 0.62]) add(x, h * 2 * k, z, rad + 0.07, 0.07, rad + 0.07, MAT.DARK, { cyl: true, col: [0.07, 0.065, 0.06] }); // 環肋
        { const lx = x - a * rad * 0.5, lz = z + b * (Math.sqrt(rad * rad * 0.75) + 0.55); for (const e of [-0.32, 0.32]) add(lx + e, h, lz, 0.035, h, 0.035, MAT.DARK, { col: [0.22, 0.17, 0.03] }); for (let y = 0.6; y < h * 2; y += 0.6) add(lx, y, lz, 0.32, 0.025, 0.025, MAT.DARK, { rt: false, col: [0.22, 0.17, 0.03] }); for (let y = 3.2; y < h * 2; y += 1.5) for (const e of [-0.45, 0.45]) add(lx + e, y, lz + b * 0.36, 0.02, 0.03, 0.38, MAT.DARK, { rt: false, col: [0.22, 0.17, 0.03] }); } // 附護籠的爬梯
        for (const [k, q, c2] of [[0.62, 0.24, [0.2, 0.08, 0.03]], [0.75, 0.15, [0.09, 0.11, 0.11]]]) { const px = x + a * rad * k, pz = z + b * (Math.sqrt(1 - k * k) * rad + q + 0.12); add(px, h * 0.8, pz, q, h * 0.8, q, MAT.DARK, { cyl: true, col: c2 }); add(px, 0.45, (pz + cz) / 2, q, q, Math.abs(pz - cz) / 2, MAT.DARK, { col: c2 }); add(px, 1.5, pz, q * 1.6, 0.12, q * 1.6, MAT.DARK, { cyl: true, col: [0.2, 0.03, 0.02] }); }
        num7(x, h * 1.18, z + b * (rad + 0.02), b, R2.int(10, 98)); // 噴漆編號
        for (const e of [-1, 1]) { const fx = x + e * rad * 0.45, fz = z + b * (rad + 2.4), fc = e > 0 ? NEON.sodium : NEON.white; add(fx, 0.45, fz, 0.42, 0.28, 0.2, MAT.DARK); add(fx, 0.62, fz - b * 0.24, 0.34, 0.16, 0.05, MAT.LAMP, { col: fc, em: 14 }); light([fx, 0.8, fz - b * 0.32], [0.5, 0, 0], [0, -b * 0.2, -0.15], fc.map((v) => v * 420), { fog: 0.12 }); } // 由下往上打的投光燈
        for (let i = 0; i < 9; i++) add(x + a * (rad + 0.7), h * 2 * (i + 0.5) / 9, z - 4 + i, 0.6, 0.06, 0.55, MAT.DARK, { rt: false, col: [0.1, 0.08, 0.02] });
      }
      for (const y of [1.1, 1.7, 5.4]) for (const s of [-1, 1]) add(cx + s * (y > 5 ? 0.5 : 1.1), y, cz, 0.22, 0.22, q * 1.9, MAT.DARK, { col: [0.2, 0.09, 0.03] });
      for (let z = cz - q * 1.8; z <= cz + q * 1.8; z += q * 0.9) add(cx, 2.8, z, 1.5, 2.8, 0.16, MAT.DARK, { col: [0.08, 0.08, 0.08] }); solids.push({ x: cx, z: cz, hx: 1.6, hz: q * 1.9 }); mast(cx, cz + q * 1.95, 17, NEON.sodium); steam.push([cx, 5.8, cz, 3]);
    },
    bazaar(r, D) { // 低矮市集：一排排單層店面，窄巷可以通行
      const x = (r.x0 + r.x1) / 2, hx = (r.x1 - r.x0) / 2 - 1, L = r.z1 - r.z0, n = 5, dz = L / n;
      for (let i = 0; i < n; i++) {
        const z = r.z0 + dz * (i + 0.5), hz = dz / 2 - 3.2, b = add(x, 2.6, z, hx, 2.6, hz, MAT.STORE, { col: wallCol() }); solids.push({ x, z, hx, hz }); storefront({ ...b, hy: 2.6, y: 2.6 }, D, [2, 3]);
        for (let s = -hx + 5; s < hx - 4; s += R2.range(8, 13)) { const w = R2.range(2.4, 4), h = R2.range(1.4, 2.6); add(x + s, 5.2 + h, z + R2.range(-0.4, 0.4), w, h, hz * R2.range(0.7, 0.95), R2.pick([MAT.METAL, MAT.RES, MAT.METAL]), { col: wallCol() }); if (R2.chance(0.6)) { const f = R2.int(2, 3); blade(f, x + s + w + 0.6, 8.27, z + (f === 2 ? hz - 0.4 : 0.4 - hz), 1.5, 6, V()); } if (R2.chance(0.3)) steam.push([x + s + w + 1, 5.6, z, 1.4]); }
        if (i < n - 1) for (let s = -hx + 6; s < hx; s += 11) { const zz = z + dz / 2; if (R2.chance(0.5)) add(x + s, 5.05, zz, 2.6, 0.05, 3.3, MAT.CLOTH, { col: R2.pick([hex('#7a1020'), hex('#0b4a55'), hex('#5a4a10'), hex('#40206a')]) }); else cables.push({ a: [x + s, 5.4, zz - 3.3], b: [x + s + 3, 5.4, zz + 3.3], sag: 0.6, lamps: true, col: NEON[R2.pick(['warm', 'red', 'orange'])] }); }
        if (i < n - 1) for (const e of [-1, 1]) flat(e > 0 ? 0 : 1, x + e * (hx + 0.6), 5.9, z + dz / 2, 5.4, 1.35, Hh(), 5);
      }
    },
    court(r, D, hr) { // 中空巨構：暗色混凝土巨口，層層疊疊的陽台艙、空橋、管線與細霓虹；光只來自許多小光源
      const hx = (r.x1 - r.x0) / 2, hz = (r.z1 - r.z0) / 2, x = r.x0 + hx, z = r.z0 + hz, s = R2.chance(0.5) ? 1 : -1, t = 7.5, h = R2.range(84, 122), ix = hx - t * 2, iz = hz - t * 2, top = 45;
      const col = R2.pick([[0.115, 0.105, 0.105], [0.09, 0.105, 0.12], [0.13, 0.1, 0.09]]), dk = { col: [0.07, 0.07, 0.078] }, C1 = NEON.cyan, C2 = NEON[R2.pick(['pink', 'pink', 'purple'])], AM = NEON.orange, front = s > 0 ? 2 : 3;
      fogK = 0.3; // 中庭只留薄霧
      const Z = (d) => z + s * d, bx = (dx, y, d, ax, ay, ad, mat, o) => add(x + dx, y, Z(d), ax, ay, ad, mat, o), tube = (dx, y, d, ax, ay, ad, c, em = 7) => add(x + dx, y, Z(d), ax, ay, ad, MAT.NEON, { col: c, em }), glow = (dx, y, d, w, c, k) => light([x + dx, y, Z(d)], [w, 0, 0], [0, 0, 0.5], c.map((v) => v * k));
      const wall = (px, pz, wx, wz, y0) => { const b = add(px, (y0 + h) / 2, pz, wx, (h - y0) / 2, wz, MAT.MEGA, { col }); if (y0 < 1) { solids.push({ x: px, z: pz, hx: wx + 0.2, hz: wz + 0.2 }); add(px, 2.75, pz, wx + 0.18, 2.75, wz + 0.18, MAT.STORE, { col: wallCol() }); } return b; };
      const back = wall(x, Z(-(hz - t)), hx, t, 0), L = wall(x - hx + t, Z(t), t, hz - t, 0), Rr = wall(x + hx - t, Z(t), t, hz - t, 0), gate = wall(x, Z(hz - t), ix + 0.1, t - 0.25, top);
      const shopRow = (b, f) => storefront({ ...b, y: 2.75, hy: 2.75, hx: b.hx + 0.18, hz: b.hz + 0.18 }, D, [f]);
      for (const [b, f] of [[back, s > 0 ? 3 : 2], [L, 1], [Rr, 0]]) { shopRow(b, f); clutter({ ...b, hy: 22, y: 29 }, D, f, 0.7); } shopRow(back, front); shopRow(L, 0); shopRow(Rr, 1);
      // 巨口輪廓：雙層細燈管，下緣外露鋼樑
      for (const e of [-1, 1]) { tube(e * (ix + 0.5), 25, hz + 0.32, 0.06, 19, 0.06, C1); tube(e * (ix + 1.1), 22, hz + 0.32, 0.05, 15, 0.05, C2, 6); tube(e * (hx - 0.6), h * 0.5, hz + 0.14, 0.05, h * 0.4, 0.05, C2, 4); bx(e * (ix + 3.2), 24, hz + 0.5, 0.42, 24, 0.42, MAT.DARK, dk); }
      tube(0, top - 0.6, hz + 0.2, ix, 0.06, 0.06, C1); tube(0, top + 1.1, hz + 0.02, ix * 0.8, 0.05, 0.05, C2, 6); bx(0, top + 0.2, hz + 0.1, ix + 0.4, 0.55, 0.5, MAT.DARK, dk);
      for (let i = 0; i < 6; i++) { const d = hz - 1.6 - i * 2.5; bx(0, top - 0.45, d, ix, 0.42, 0.3, MAT.DARK, dk); if (i % 2) tube(0, top - 0.95, d, ix * R2.range(0.35, 0.8), 0.04, 0.04, i === 3 ? AM : C1, 5); }
      for (const q of [-0.6, -0.15, 0.4, 0.75]) bx(q * ix, top - 1.3, hz - 7, 0.24, 0.24, 7, MAT.DARK, { col: [0.13, 0.07, 0.04] });
      // 內牆的素面混凝土板：蓋掉大半窗格，留出暗部讓招牌與空橋浮出來；彩色燈由下往上洗牆
      const pan = () => ({ col: R2.pick([[0.13, 0.12, 0.12], [0.1, 0.115, 0.13], [0.14, 0.11, 0.095]]) });
      for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const w = R2.range(3.5, 6.5), ph = R2.range(4, 9), d = -iz + 5 + (i % 4) * (hz + iz - 9) / 3.4; bx(e * (ix - 0.12 - i * 0.011), (i < 4 ? 15 : 34) + R2.range(-3, 3), d, 0.3, ph, w, R2.chance(0.7) ? MAT.CONCRETE : MAT.METAL, pan()); }
      for (let i = 0; i < 6; i++) bx((i % 3 - 1) * ix * 0.68 + R2.range(-2, 2), (i < 3 ? 16 : 35) + R2.range(-3, 3), -iz + 0.12 + i * 0.011, R2.range(5, 8.5), R2.range(4, 9), 0.3, R2.chance(0.7) ? MAT.CONCRETE : MAT.METAL, pan());
      const wash = (dx, y, d, u, v, c, k) => light([x + dx, y, Z(d)], u, v, c.map((q) => q * k), { fog: 0.25 });
      for (const e of [-1, 1]) for (const [y, d, c] of [[7, -iz * 0.3, e > 0 ? C1 : C2], [7, iz * 0.9, e > 0 ? C2 : C1], [24, iz * 0.2, e > 0 ? C2 : AM]]) { tube(e * (ix - 1.9), y, d, 0.05, 0.05, 4.2, c, 6); wash(e * (ix - 2.2), y + 0.2, d, [0, 0, 4.2], [0.35, 0, 0], c, 34); }
      for (const [a, y, c] of [[-0.5, 7, C2], [0.5, 7, C1], [0, 37, AM]]) { tube(a * ix, y, -iz + 2, 4.5, 0.05, 0.05, c, 6); wash(a * ix, y + 0.2, -iz + 2.3, [0, 0, 0.35], [4.5, 0, 0], c, 34); }
      // 兩側與後牆：錯落的陽台艙，艙窗亮著混色小燈
      const pods = (n, put, ws) => { for (let i = 0; i < n; i++) { const y = 8 + Math.floor(R2() * 11) * 3.4, a = R2.range(-0.92, 0.92) * ws, dp = R2.range(0.7, 2.6) * (y > 14 ? 1.25 : 0.7), w = R2.range(1.5, 3.2); put(a, y, dp, w); } };
      const side = (e) => (a, y, dp, w) => { const px = x + e * (ix - dp), pz = Z(t + a); add(px, y, pz, dp, 1.5, w, R2.pick([MAT.RES, MAT.RES, MAT.METAL]), { col: R2.pick([[0.09, 0.075, 0.07], [0.06, 0.085, 0.09], [0.12, 0.05, 0.04], [0.11, 0.09, 0.04]]) }); add(px - e * 0.5, y - 1.62, pz, dp + 0.5, 0.09, w + 0.3, MAT.CONCRETE, { col: [0.07, 0.07, 0.07] }); add(x + e * (ix - dp * 2 - 0.85), y - 1.05, pz, 0.03, 0.42, w + 0.25, MAT.FRAME, { col: [0.06, 0.07, 0.07], rt: false }); if (R2.chance(0.5)) add(x + e * (ix - dp * 2 - 0.3), y + R2.range(-0.6, 0.6), pz + w * 0.6, 0.28, 0.34, 0.46, MAT.FRAME, { col: [0.17, 0.17, 0.17] }); if (R2.chance(0.34)) add(x + e * (ix - dp * 2 - 1.02), y - 1.62, pz, 0.04, 0.035, w + 0.2, MAT.NEON, { col: R2.pick([C1, C2, AM]), em: 6 }); };
      for (const e of [-1, 1]) pods(26, side(e), hz - t - 3);
      pods(24, (a, y, dp, w) => { bx(a, y, -iz + dp, w, 1.5, dp, R2.pick([MAT.RES, MAT.RES, MAT.METAL]), { col: R2.pick([[0.09, 0.075, 0.07], [0.06, 0.085, 0.09], [0.12, 0.05, 0.04]]) }); bx(a, y - 1.62, -iz + dp + 0.5, w + 0.3, 0.09, dp + 0.5, MAT.CONCRETE, { col: [0.07, 0.07, 0.07] }); if (R2.chance(0.3)) tube(a, y - 1.62, -iz + dp * 2 + 1.04, w + 0.2, 0.035, 0.04, R2.pick([C1, C2, AM]), 6); }, ix - 3);
      // 管線
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const q = R2.range(0.09, 0.3), d = R2.range(-iz + 2, hz - 3), ph = R2.range(8, 21); bx(e * (ix - 0.35 - q), 6 + ph, d, q, ph, q, MAT.DARK, { cyl: true, col: R2.pick([[0.13, 0.07, 0.04], [0.06, 0.07, 0.07]]) }); }
      // 三層空橋
      [[12.5, -2, C1], [21.5, 9, C2], [31, -9, AM]].forEach(([y, d, c], i) => { bx(0, y, d, ix, 0.14, 1.15, MAT.CONCRETE, { col: [0.06, 0.06, 0.065] }); bx(0, y - 0.42, d, ix, 0.12, 0.12, MAT.DARK, dk); for (const q of [-1, 1]) { bx(0, y + 0.62, d + q * 1.12, ix, 0.42, 0.03, MAT.FRAME, { col: [0.06, 0.07, 0.07] }); bx(0, y + 1.1, d + q * 1.12, ix, 0.035, 0.05, MAT.DARK, dk); } tube(0, y - 0.05, d + 1.2, ix * 0.96, 0.035, 0.035, c, 7); glow(0, y - 0.6, d, ix * 0.8, c, 7); wash(0, y + 1.9, d - 1.6, [ix * 0.8, 0, 0], [0, 0, 0.3], c, 5); for (let k = 0; k < 3; k++) { const w = R2.pick([2.6, 3.4, 4.8]); flat(front, x + (k - 1) * ix * 0.62 + R2.range(-2, 2), y + R2.range(-0.9, 0.7), Z(d + 1.18 + i * 0.05), w, w / 4, Hh(), 3); } });
      // 不同深度、不同大小的小招牌
      for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const w = R2.range(0.9, 1.9); blade(e > 0 ? 1 : 0, x + e * (ix - R2.range(0, 3.2)), R2.range(8, 38), Z(R2.range(-iz + 3, hz - 2)), w, w * 4, V(), R2.range(2.6, 4)); }
      for (let i = 0; i < 6; i++) { const w = R2.range(2.4, 4.6); flat(front, x + R2.range(-0.8, 0.8) * ix, R2.range(47.5, 58), Z(hz - 0.25 + R2.range(0, 0.9)), w, w / 4, Hh(), 3); }
      // 兩側細長跑馬燈柱：一段段小直招疊成，外框深色金屬
      for (const e of [-1, 1]) { bx(e * (hx - 5.2), 25, hz + 0.45, 1.02, 18.4, 0.3, MAT.DARK, dk); for (let i = 0; i < 6; i++) { const y = 9.9 + i * 6.04; bx(e * (hx - 5.2), y, hz + 0.83, 0.72, 2.88, 0.08, MAT.SIGN, { prm: V(), em: 2.6, col: [1, 1, 1] }); } glow(e * (hx - 5.2), 8, hz + 1.6, 0.8, C2, 6); }
      // 證交所行情幕：深色鋼框內的中型螢幕，掛在後牆
      { const y = 25, d = -iz + 5.6, w = 7.2; bx(0, y, d - 0.35, w + 0.7, w / 2 + 0.7, 0.3, MAT.DARK, dk); bx(0, y, d + 0.05, w, w / 2, 0.12, MAT.SIGN, { prm: TILE.LAND + 1, em: 2.4, col: [1, 1, 1] }); for (const q of [-1, 1]) { bx(q * (w + 0.9), y, d, 0.22, w / 2 + 2.4, 0.45, MAT.DARK, dk); tube(q * (w + 0.9), y, d + 0.52, 0.045, w / 2 + 1.8, 0.045, C1, 6); bx(q * w * 0.7, y - w / 2 - 1.4, d - 2.4, 0.16, 0.16, 2.6, MAT.DARK, dk); } glow(0, y - w / 2 - 1, d + 1, w * 0.8, C1, 2.5); }
      // 中央直幅：細框懸吊、亮度低
      { const y = 25.5, d = 3.4; bx(0, y, d, 2.4, 4.8, 0.05, MAT.SIGN, { prm: Pp(), em: 1.4, col: [1, 1, 1] }); for (const q of [-1, 1]) tube(q * 2.52, y, d, 0.04, 5.1, 0.04, C2, 6); bx(0, y + 5.1, d, 2.7, 0.09, 0.1, MAT.DARK, dk); for (const q of [-2, 2]) cables.push({ a: [x + q, y + 5.1, Z(d)], b: [x + q + 0.5, top - 0.5, Z(d)], sag: 0 }); }
      for (let k = 0; k < 18; k++) { const y = R2.range(9, 42), d = R2.range(-iz + 2, hz - 1); cables.push({ a: [x - ix + R2.range(0, 2), y, Z(d)], b: [x + ix - R2.range(0, 2), y + R2.range(-7, 7), Z(d + R2.range(-7, 7))], sag: R2.range(0.6, 3.2), lamps: R2.chance(0.4), col: NEON[R2.pick(['warm', 'red', 'orange', 'pink'])] }); }
      // 地面核心：小社與環形攤市
      bx(0, 0.4, 0, 5.2, 0.35, 5.2, MAT.CONCRETE, { col: [0.1, 0.1, 0.1] }); bx(0, 0.95, 0, 4, 0.25, 4, MAT.CONCRETE, { col: [0.11, 0.1, 0.1] }); tube(0, 0.82, 0, 4.7, 0.03, 4.7, AM, 4); bx(0, 2.5, -0.6, 1.7, 1.3, 1.5, MAT.CLOTH, { col: [0.17, 0.03, 0.025] }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bx(a * 3.1, 2.7, b * 3.1, 0.16, 1.6, 0.16, MAT.CLOTH, { cyl: true, col: [0.2, 0.03, 0.02] });
      bx(0, 4.45, 0, 4.3, 0.13, 4.3, MAT.DARK, dk); bx(0, 4.8, 0, 3.1, 0.24, 3.1, MAT.DARK, dk); bx(0, 5.5, 0, 1.7, 0.5, 1.7, MAT.CLOTH, { col: [0.17, 0.03, 0.025] }); bx(0, 6.15, 0, 2.7, 0.13, 2.7, MAT.DARK, dk); bx(0, 6.45, 0, 1.5, 0.2, 1.5, MAT.DARK, dk); for (const a of [-3, -1, 1, 3]) for (const b of [-1, 1]) { bx(a, 3.95, b * 3.9, 0.2, 0.27, 0.2, MAT.LAMP, { cyl: true, col: NEON.orange, em: 7 }); } glow(0, 3.6, 0, 3, NEON.orange, 26); steam.push([x, 1.4, Z(3), 1.2]); solids.push({ x, z, hx: 5.2, hz: 5.2 });
      for (const [a, d] of [[-0.62, 0.55], [0.62, 0.55], [-0.62, 0], [0.62, 0], [-0.62, -0.55], [0.62, -0.55]]) stall(x + a * ix, Z(d * iz));
      for (const b of [back, L, Rr]) dressRoof(b, D, true); clutter({ ...gate, hy: (h - top) / 2, y: (h + top) / 2 }, { ...D, dens: 0.3 }, front, 0.4); fogK = 1;
    },
    husk(r, D, hr) { // 停工的度假飯店骨架：樓板、柱、零星有人佔住的燈
      const hx = (r.x1 - r.x0) / 2 - 1.2, hz = (r.z1 - r.z0) / 2 - 1.2, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, n = R2.int(4, 13), fh = 3.5, H = n * fh, con = { col: R2.pick([[0.13, 0.13, 0.135], [0.15, 0.135, 0.12], [0.11, 0.125, 0.13]]) };
      let sx = hx, sz = hz; const lv = []; for (let i = 1; i <= n; i++) { if (i > 3 && R2.chance(0.18)) { if (R2.chance(0.5)) sx *= 0.8; else sz *= 0.8; } lv.push([sx, sz]); add(x, i * fh, z, sx, 0.17, sz, MAT.CONCRETE, con); }
      const nx = Math.max(2, Math.round(hx / 5)), nz = Math.max(2, Math.round(hz / 5)); for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) { if (a % nx && b % nz && (a + b) % 2) continue; const px = (a / nx * 2 - 1) * (hx - 0.6), pz = (b / nz * 2 - 1) * (hz - 0.6); let top = 0; for (const [i, l] of lv.entries()) if (Math.abs(px) < l[0] && Math.abs(pz) < l[1]) top = i + 1; else break; const y = (top * fh + (top === n ? 1.4 : 0)) / 2; add(x + px, y, z + pz, 0.32, y, 0.32, MAT.CONCRETE, con); }
      add(x + sx * 0.3, H / 2 + 1.5, z - sz * 0.2, 3, H / 2 + 1.5, 2.6, MAT.CONCRETE, con);
      for (let k = Math.round(n * 1.6); k > 0; k--) { const i = R2.int(0, n - 1), l = lv[i], ax = R2.chance(0.5), e = R2.chance(0.5) ? 1 : -1, w = R2.range(1.6, 3.4), y = i * fh + fh / 2 + 0.1; add(x + (ax ? e * (l[0] - 0.45) : R2.range(-0.7, 0.7) * l[0]), y, z + (ax ? R2.range(-0.7, 0.7) * l[1] : e * (l[1] - 0.45)), ax ? 0.1 : w, 1.5, ax ? w : 0.1, R2.pick([MAT.CONCRETE, MAT.CLOTH, MAT.METAL]), { col: R2.pick([con.col, [0.05, 0.09, 0.12], [0.16, 0.13, 0.05]]) }); }
      for (let k = R2.int(1, 3); k > 0; k--) { const i = R2.int(0, Math.min(3, n - 1)), l = lv[i], e = R2.chance(0.5) ? 1 : -1, c = NEON[R2.pick(['warm', 'warm', 'sodium', 'cyan'])], lx = x + R2.range(-0.7, 0.7) * l[0], lz = z + e * (l[1] - 2), y = (i + 1) * fh - 0.42; add(lx, y, lz, 0.5, 0.06, 0.09, MAT.LAMP, { col: c, em: 16 }); light([lx, y - 0.1, lz], [0.7, 0, 0], [0, 0, 0.3], c.map((v) => v * 55)); }
      solids.push({ x, z, hx: hx + 0.2, hz: hz + 0.2 });
    },
    lido(r, D) { // 廢棄泳池廣場
      const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, w = (r.x1 - r.x0) * 0.3, d = (r.z1 - r.z0) * 0.2;
      add(x, 0.3, z, w + 1, 0.25, d + 1, MAT.CONCRETE, { col: [0.13, 0.14, 0.14] }); add(x, 0.36, z, w, 0.25, d, MAT.GLASS, { col: [0.02, 0.06, 0.07] }); solids.push({ x, z, hx: w + 1, hz: d + 1 }); strip(x - w - 1.05, 0.42, z, 0.05, 0.05, d * 0.8, NEON.cyan, 3, false);
      for (let i = 0; i < 12; i++) { const e = i % 2 ? 1 : -1, px = x + (Math.floor(i / 2) - 2.5) * w * 0.36, pz = z + e * (d + 4 + R2.range(0, 1.4)), yaw = R2.range(-0.25, 0.25); add(px, 0.42, pz, 0.36, 0.07, 1, MAT.CLOTH, { yaw, col: [0.16, 0.16, 0.15] }); if (i % 3 === 0) { add(px + 1.2, 1.4, pz, 0.04, 1.3, 0.04, MAT.DARK, { cyl: true }); add(px + 1.2, 2.65, pz, 1.3, 0.06, 1.3, MAT.CLOTH, { cyl: true, col: R2.pick([[0.16, 0.03, 0.04], [0.03, 0.12, 0.13]]) }); } }
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1.1], [0, -1.1]]) palm(x + a * (w + 7), z + b * (d + 9));
      K.husk({ x0: r.x0 + 4, x1: r.x1 - 4, z0: r.z0 + 1, z1: r.z0 + 15 }, D); const c = NEON.pink; for (const e of [-1, 1]) { add(x + e * 8, 3, r.z1 - 2, 0.35, 3, 0.35, MAT.CONCRETE, { col: [0.14, 0.13, 0.13] }); solids.push({ x: x + e * 8, z: r.z1 - 2, hx: 0.4, hz: 0.4 }); } add(x, 6.4, r.z1 - 2, 8.6, 0.5, 0.45, MAT.CONCRETE, { col: [0.14, 0.13, 0.13] }); strip(x - 3, 7.05, r.z1 - 2, 4.6, 0.07, 0.07, c, 5, true); mast(x + w + 10, z, 9, NEON.sodium);
    },
  };

  // ---- 街區 ----
  const arch = makeArch({ add, light, cables, steam, MAT, NEON, TILE, flat, blade, storefront, face, dressRoof }), fresh = new Map(); // fresh：改用高密度街屋的街區（天橋只連接這些）
  let redo = null;
  const span = (i) => [i * P + (i <= -N - 1 ? 0 : halfW(i)), (i + 1) * P - (i >= N ? 0 : halfW(i + 1))];
  const deck = (x0, x1, z0, z1) => add((x0 + x1) / 2, -0.1, (z0 + z1) / 2, (x1 - x0) / 2, 0.25, (z1 - z0) / 2, MAT.WALK, { col: [0.09, 0.09, 0.095] });
  for (let i = -N - 1; i <= N; i++) for (let j = -N - 1; j <= N; j++) {
    if (j < -N) continue; // 北側是岸線
    const [x0, x1] = span(i), [z0, z1] = span(j); deck(x0, x1, z0, z1);
    const outer = i < -N || i >= N || j < -N || j >= N, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const D = DISTRICTS[districtOf(cx, cz)], sw = 4.2, r = { x0: x0 + sw, x1: x1 - sw, z0: z0 + sw, z1: z1 - sw };
    if (i === 0 && j === 0) { plaza(r, cx, cz); continue; }
    if (i === 3 && j === 3) { lotusTower(cx, cz); continue; }
    if (hits(r.x0, r.x1, r.z0, r.z1, 0, 1e9, 4)) redo = [prims, lights, solids, cables, steam, sites].map((l) => [l, l.length]); else redo = null; // 先照原樣生成（維持亂數順序，其他街區才不會跟著變），再換成避開路線的小地塊
    const mark = [prims, lights, solids, cables, steam, sites].map((l) => [l, l.length]);
    block(i, j, outer, D, r, cx, cz); if (redo) { for (const [l, n] of redo) l.length = n; const keep = [R, R2]; R = R2 = rng((i + 20) * 977 + (j + 20) * 31); split(r, D); [R, R2] = keep; }
    else { const Q = rng((i + 40) * 7919 + (j + 40) * 104729); if (sites.length === mark[5][1] && Q.chance(outer ? 0.34 : 0.3)) { // 部分街區換成不方正的建築；原本的先照樣生成再丟掉，其他街區的亂數才不會變
      for (const [l, n] of mark) l.length = n; const keep = [R, R2], dist = districtOf(cx, cz), kinds = dist === 'coast' ? ['ruin', 'ruin', 'cross', 'pile'] : dist === 'harbor' ? ['ruin', 'ruin', 'brace', 'cross', 'pair'] : ODD; R = R2 = Q; const kind = kinds[(((i * 3 + j * 5) % kinds.length) + kinds.length) % kinds.length];
      oddBlock(kind, { add, light, cables, solids, lifts, ghosts, MAT, NEON, TILE, storefront, Q, D: { ...D, dens: 0.8 }, r, cx, cz }); (odd[kind] ||= []).push([cx, cz]); [R, R2] = keep; }
      else { const name = districtOf(cx, cz), p = { corp: 0.45, neontown: 0.82, lotus: 0.78, harbor: 0.6, coast: 0 }[name] * (outer ? 0.6 : 1); if (sites.length === mark[5][1] && Q.chance(p)) { for (const [l, n] of mark) l.length = n; const keep = [R, R2]; R = R2 = Q; solids.push({ x: cx, z: cz, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 }); arch.block(Q, outer ? { ...D, dens: D.dens * 0.7 } : D, name, r, outer); fresh.set(`${i},${j}`, r); [R, R2] = keep; } } }
  }
  for (const [k, r] of fresh) { const [i, j] = k.split(',').map(Number); for (const [di, dj] of [[1, 0], [0, 1]]) { const q = fresh.get(`${i + di},${j + dj}`), S = rng((i + 60) * 6151 + (j + 60) * 3079 + di); if (!q || !S.chance(0.5)) continue; const y = S.range(15, 27), t = S.range(0.15, 0.85), t2 = Math.min(0.9, Math.max(0.1, t + (S.chance(0.5) ? S.range(-0.3, 0.3) : 0))), at = (a, u) => a + u, W = r.z1 - r.z0, L = r.x1 - r.x0;
    const a = di ? [r.x1 - 3, at(r.z0, t * W)] : [at(r.x0, t * L), r.z1 - 3], b = di ? [q.x0 + 3, at(r.z0, t2 * W)] : [at(r.x0, t2 * L), q.z0 + 3]; if (di && Math.abs((a[1] + b[1]) / 2 - RAIL_Z) < 20 && y < 24) continue; if (!di && a[1] < RAIL_Z && b[1] > RAIL_Z && y < 22) continue; grp++; arch.skyway(S, DISTRICTS[districtOf(a[0], a[1])], a, b, y); } } grp = 0;
  /** 沿著彎街蓋一排跟著路轉向的房子，回傳占地 */
  function frontage(r, D) {
    const obs = []; for (const w of WAYS) if (w.flat) for (const e of [-1, 1]) for (let s = 6; s < w.L - 6;) {
      const width = R.range(10, 17), dep = R.range(9, 13), q = at(w.id, s + width / 2, e * (HW + 3.3 + dep / 2)); if (q.x < r.x0 || q.x > r.x1 || q.z < r.z0 || q.z > r.z1) { s += 4; continue; }
      const o = { x: q.x, z: q.z, hx: width / 2 - 0.15, hz: dep / 2, yaw: Math.atan2(-e * q.tz, e * q.tx) }, cs = corners(o); if (cs.some(([x, z]) => x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1 || hits(x, x, z, z, 0, 1e9, 2)) || hits(o.x, o.x, o.z, o.z, 0, 1e9, 3) || obs.some((b) => sat(o, b))) { s += 2.5; continue; }
      obs.push(o); row(o, D); s += width;
    } return obs;
  }
  function row(o, D) { // 區域座標：+z 朝街
    const { x, z, yaw, hx, hz } = o, c = Math.cos(yaw), n = Math.sin(yaw), pt = (a, b) => [x + c * a + n * b, z - n * a + c * b], put = (a, y, b, ha, hy, hb, mat, q) => { const p = pt(a, b); return add(p[0], y, p[1], ha, hy, hb, mat, { ...q, yaw }); }, T = [c, 0, -n], F = [n, 0, c], col = wallCol(), h = R.range(Math.max(14, D.h[0] * 0.5), Math.min(64, D.h[1] * 0.75)), nc = NEON[R.pick(D.neon)];
    put(0, 2.75, 0, hx, 2.75, hz, MAT.STORE, { col: wallCol() }); put(0, 5.62, 0, hx + 0.15, 0.14, hz + 0.15, MAT.CONCRETE, { col: [0.05, 0.05, 0.055] }); put(0, 5.5 + (h - 5.5) / 2, -0.3, hx - 0.25, (h - 5.5) / 2, hz - 0.5, R.pick([MAT.RES, MAT.RES, MAT.RES, MAT.METAL, MAT.GLASS]), { col }); put(0, h + 0.45, -0.3, hx - 0.1, 0.45, hz - 0.35, MAT.CONCRETE, { col: [0.06, 0.06, 0.065] }); put(R.range(-0.4, 0.4) * hx, h + 1.9, -1, 1.6, 1.3, 1.3, MAT.METAL, { col: [0.12, 0.12, 0.13] });
    solids.push({ x, z, hx, hz, yaw }); const em = 5, sign = (a, y, b, w, hh, tile, k) => { put(a, y, b, w / 2 + 0.15, hh / 2 + 0.15, 0.1, MAT.FRAME, { col: [0.03, 0.03, 0.035] }); put(a, y, b + 0.2, w / 2, hh / 2, 0.14, MAT.SIGN, { prm: tile, em: k, col: [1, 1, 1] }); const p = pt(a, b + 0.38), v = atlas.avg[tile % 100]; light([p[0], y, p[1]], [T[0] * w / 2, 0, T[2] * w / 2], [0, hh / 2, 0], v.map((q) => q * k * 1.15)); };
    if (R.chance(0.35 + 0.5 * D.dens)) sign(R.range(-0.2, 0.2) * hx, 4.75, hz + 0.12, 4.6, 1.15, Hh(), em); if (h > 26 && R.chance(0.4 * D.dens)) { const w = Math.min(hx * 1.3, 8); sign(0, R.range(9 + w, h - w - 1), hz - 0.65, w, w * 2, Pp() + 100, 3.6); }
    for (const e of [-1, 1]) if (R.chance(0.55 * D.dens)) { const w = R.range(1.3, 2), hh = w * 4, y = 6.6 + hh / 2, a = e * (hx - 0.9), b = hz + 0.3 + w / 2, tile = V(); if (y + hh / 2 < h) { put(a, y, b, 0.16, hh / 2, w / 2, MAT.SIGN, { prm: tile, em: 9, col: [1, 1, 1] }); const p = pt(a, b); light([p[0], y, p[1]], [F[0] * w / 2, 0, F[2] * w / 2], [0, hh / 2, 0], atlas.avg[tile % 100].map((q) => q * 9.9), { two: true, off: 0.2 }); } }
    if (R.chance(0.6)) { put(0, h - 0.2, hz - 0.72, hx - 0.3, 0.1, 0.06, MAT.NEON, { col: nc, em: 8 }); if (R.chance(0.5)) put(hx - 0.2, 5.8 + (h - 6) / 2, hz - 0.75, 0.09, (h - 6) / 2, 0.09, MAT.NEON, { col: nc, em: 7 }); } for (let y = 9; y < Math.min(h - 2, 24); y += 3.2) if (R.chance(0.45)) put(R.range(-0.6, 0.6) * hx, y, hz - 0.5, 0.5, 0.36, 0.3, MAT.FRAME, { col: [0.2, 0.2, 0.2], rt: false });
    if (R.chance(0.5)) put(R.range(-0.4, 0.4) * hx, 3.55, hz + 0.8, 2.2, 0.07, 0.8, MAT.CLOTH, { col: nc.map((v) => v * 0.22) });
  }
  // 路線穿過的街廓：切成小格，留下沒被碰到的格子蓋窄樓
  function split(r, D) {
    const obs = frontage(r, D), n = 5, w = (r.x1 - r.x0) / n, d = (r.z1 - r.z0) / n, box = (a, b, c, e) => ({ x0: r.x0 + a * w, x1: r.x0 + c * w, z0: r.z0 + b * d, z1: r.z0 + e * d }), free = Array.from({ length: n * n }, (_, k) => { const q = box(k % n, k / n | 0, k % n + 1, (k / n | 0) + 1); return !hits(q.x0, q.x1, q.z0, q.z1, 0, 1e9, 2.6) && !obs.some((o) => sat(q, o)); });
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { if (!free[b * n + a]) continue; let c = a + 1, e = b + 1; while (c < n && c - a < 3 && free[b * n + c]) c++; const row = (y) => { for (let x = a; x < c; x++) if (!free[y * n + x]) return false; return true; }; while (e < n && e - b < 2 && row(e)) e++; for (let y = b; y < e; y++) for (let x = a; x < c; x++) free[y * n + x] = false;
      const q = box(a, b, c, e), m = 0.7; q.x0 += m; q.x1 -= m; q.z0 += m; q.z1 -= m; const big = c - a > 1 && e - b > 1; if (D !== DISTRICTS.coast && R.chance(0.7)) arch.lot(R, D, districtOf(q.x0, q.z0) === 'coast' ? 'harbor' : districtOf(q.x0, q.z0), q, R.range(Math.min(D.h[0], 50), Math.min(D.h[1], big ? 110 : 70)), [0, 1, 2, 3].filter((f) => [c >= n || !free[b * n + c], a === 0, e >= n, b === 0][f] || R.chance(0.4)));
      else K[big ? R.pick(['tower', 'mid', 'mid']) : 'mid'](q, D, [Math.min(D.h[0], 60), Math.min(D.h[1], big ? 170 : 90)]); solids.push({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, hx: (q.x1 - q.x0) / 2, hz: (q.z1 - q.z0) / 2 }); }
  }
  function block(i, j, outer, D, r, cx, cz) {
    if (!outer && D.whole && R2.chance(districtOf(cx, cz) === 'coast' || districtOf(cx, cz) === 'harbor' ? 0.42 : 0.24)) { const kind = R2.pick(D.whole); K[kind](r, D, D.h); sites.push({ kind, x: cx, z: cz }); return; }
    solids.push({ x: cx, z: cz, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 });
    if (outer) { const D2 = { ...D, dens: D.dens * 0.6 }; const kind = R.pick(['mega', 'mega', 'tower', 'mid']); K[kind](r, D2, [70, 130]); return; }
    const kind = R.pick(D.kinds);
    if (kind === 'mid') { // 中間留一條窄巷
      const alongX = R.chance(0.5), g = 2.2;
      if (alongX) { K.mid({ ...r, z1: cz - g }, D, D.h); K.mid({ ...r, z0: cz + g }, D, D.h); } else { K.mid({ ...r, x1: cx - g }, D, D.h); K.mid({ ...r, x0: cx + g }, D, D.h); }
    } else if (kind === 'mega') K.mega(r, D, D.h);
    else { // 四分地塊
      const g = 2.5, qs = [{ x0: r.x0, x1: cx - g, z0: r.z0, z1: cz - g }, { x0: cx + g, x1: r.x1, z0: r.z0, z1: cz - g }, { x0: r.x0, x1: cx - g, z0: cz + g, z1: r.z1 }, { x0: cx + g, x1: r.x1, z0: cz + g, z1: r.z1 }];
      qs.forEach((q, k) => K[k === 0 ? kind : R.pick(D.kinds.filter((v) => v !== 'mega'))](q, D, k === 0 ? D.h : [D.h[0] * 0.5, D.h[1] * 0.7]));
    }
  }
  // 地標二：蓮塔。層層退縮的屋簷、四座門樓、燈籠串
  function lotusTower(cx, cz) {
    add(cx, 0.6, cz, 15, 0.45, 15, MAT.CONCRETE, { col: [0.12, 0.1, 0.1] }); add(cx, 1.4, cz, 12.6, 0.4, 12.6, MAT.CONCRETE, { col: [0.13, 0.1, 0.1] }); strip(cx, 0.86, cz, 15.05, 0.05, 15.05, NEON.orange, 6, false); solids.push({ x: cx, z: cz, hx: 15.1, hz: 15.1 });
    let y = 1.8; for (let i = 0; i < 9; i++) {
      const s = 9.4 - i * 0.78, h = i ? 5.2 : 6.6, c = i % 3 === 2 ? NEON.yellow : NEON.red; add(cx, y + h / 2, cz, s, h / 2, s, i ? MAT.RES : MAT.STORE, { col: [0.17, 0.035, 0.03] }); y += h;
      add(cx, y, cz, s + 3, 0.16, s + 3, MAT.DARK, { col: [0.05, 0.035, 0.035] }); add(cx, y + 0.42, cz, s + 1.7, 0.27, s + 1.7, MAT.DARK, { col: [0.06, 0.035, 0.035] }); strip(cx, y - 0.25, cz, s + 2.8, 0.06, s + 2.8, c, 7, false); add(cx, y - 0.31, cz, s + 2.25, 0.05, s + 2.25, MAT.DARK, { col: [0.05, 0.035, 0.035] }); if (i < 5) light([cx, y - 0.42, cz], [s + 2.8, 0, 0], [0, 0, s + 2.8], c.map((v) => v * 1.8)); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(cx + a * (s + 2.6), y - 0.95, cz + b * (s + 2.6), 0.26, 0.36, 0.26, MAT.LAMP, { cyl: true, col: NEON.orange, em: 9 }); y += 0.7;
    }
    add(cx, y + 5, cz, 0.35, 5, 0.35, MAT.METAL, { cyl: true, col: [0.3, 0.2, 0.05] }); for (let i = 0; i < 5; i++) add(cx, y + 1.5 + i * 1.5, cz, 1.7 - i * 0.28, 0.1, 1.7 - i * 0.28, MAT.NEON, { cyl: true, col: NEON.yellow, em: 9 });
    for (let a = 0; a < 4; a++) { const ax = a % 2 === 0, e = a < 2 ? 1 : -1, gx = cx + (ax ? e * 39 : 0), gz = cz + (ax ? 0 : e * 39), red = { col: [0.22, 0.025, 0.02] }; for (const s of [-1, 1]) { const px = gx + (ax ? 0 : s * 7), pz = gz + (ax ? s * 7 : 0); add(px, 4.4, pz, 0.45, 4.4, 0.45, MAT.CLOTH, { cyl: true, ...red }); solids.push({ x: px, z: pz, hx: 0.5, hz: 0.5 }); } add(gx, 9, gz, ax ? 0.55 : 9.4, 0.35, ax ? 9.4 : 0.55, MAT.CLOTH, red); add(gx, 7.3, gz, ax ? 0.35 : 7.8, 0.22, ax ? 7.8 : 0.35, MAT.CLOTH, red); add(gx, 9.5, gz, ax ? 0.9 : 10, 0.13, ax ? 10 : 0.9, MAT.DARK); strip(gx, 8.55, gz, ax ? 0.1 : 9, 0.06, ax ? 9 : 0.1, NEON.red, 9, true); for (const f of ax ? [0, 1] : [2, 3]) flat(f, gx + FN[f][0] * 0.35, 8.15, gz + FN[f][1] * 0.35, 5.2, 1.3, Hh(), 5); }
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * 6.283, px = cx + Math.cos(a) * 33, pz = cz + Math.sin(a) * 33; add(px, 3, pz, 0.08, 3, 0.08, MAT.DARK, { cyl: true }); solids.push({ x: px, z: pz, hx: 0.12, hz: 0.12 }); cables.push({ a: [px, 5.9, pz], b: [cx + Math.cos(a) * 11, 14.6, cz + Math.sin(a) * 11], sag: 2.4, lamps: true, col: NEON[k % 3 ? 'red' : 'warm'] }); if (k % 3 !== 1) stall(cx + Math.cos(a + 0.26) * 27, cz + Math.sin(a + 0.26) * 27); }
  }

  // ---- 北側岸線：東段貨櫃碼頭、西段廢棄度假海岸 ----
  function waterfront() {
    const zq = -(EDGE + halfW(N)), qd = (zq - WATER_Z) / 2, W = HALF + 60;
    for (let x = -W; x < W; x += 60) { deck(x, x + 60, WATER_Z, zq); add(x + 30, -2.2, WATER_Z + 0.35, 30, 2.28, 0.42, MAT.CONCRETE, { col: [0.1, 0.1, 0.1] }); }
    const clear = (x, w) => Math.abs(x - Math.round(x / P) * P) > w; // 路口正對海面，不擋視線
    for (let x = -W + 6; x < W; x += 12) { add(x, 0.55, WATER_Z + 0.9, 0.22, 0.42, 0.22, MAT.DARK, { cyl: true, col: [0.2, 0.16, 0.02] }); add(x, 1.0, WATER_Z + 0.9, 0.3, 0.07, 0.3, MAT.DARK, { cyl: true, col: [0.2, 0.16, 0.02] }); if (x > -60) add(x + 3, -0.6, WATER_Z - 0.25, 0.8, 0.7, 0.22, MAT.CLOTH, { col: [0.02, 0.02, 0.02] }); }
    for (let x = -W + 36; x < W; x += 48) { const c = x > -60 ? NEON.sodium : NEON.white; if (x > -60 || R2.chance(0.45)) mast(x + (clear(x, 6) ? 0 : 9), zq - 3.2, x > -60 ? 13 : 7, c); }
    for (let x = -W + 20; x < W; x += 32) { const port = x > -60, c = port ? NEON.orange : R2.chance(0.4) ? NEON.cyan : null; if (c) strip(x, -0.75, WATER_Z - 0.13, 3.4, 0.07, 0.05, c, 11, true); }
    for (let x = 30; x < EDGE; x += 60) { const c = NEON.white, z = WATER_Z + 3; add(x, 4.5, z, 0.13, 4.5, 0.13, MAT.DARK, { cyl: true, col: [0.07, 0.07, 0.07] }); add(x, 9.1, z + 0.3, 0.8, 0.3, 0.12, MAT.LAMP, { col: c, em: 20 }); light([x, 9.1, z + 0.5], [0.8, 0, 0], [0, 0.35, 0], c.map((v) => v * 900), { fog: 0.05 }); solids.push({ x, z, hx: 0.2, hz: 0.2 }); } // 岸側投光燈照向貨櫃
    // 貨櫃堆場
    for (let x = 0; x < 712; x += 13.6) { if (!clear(x, 17)) continue; for (const z of [-752, -754.8, -770.5]) if (z === -770.5 && R2.chance(0.22)) litBox(x, z, R2.chance(0.5) ? 1 : -1); else if (R2.chance(0.8)) stack(x, z, R2.int(1, 5), true); } for (const x of [96, 264, 612]) hut(x, -761.5);
    // 岸邊起重機
    const crane = (x, col, drop) => {
      const m = MAT.DARK, zf = WATER_Z + 5, zb = WATER_Z + 27, o = { col }; for (const a of [-9, 9]) { for (const z of [zf, zb]) { add(x + a, 18, z, 0.75, 18, 0.75, m, o); add(x + a, 0.9, z, 1.1, 0.75, 2.2, m, { col: [0.05, 0.05, 0.05] }); solids.push({ x: x + a, z, hx: 1.2, hz: 2.3 }); } add(x + a, 13, (zf + zb) / 2, 0.5, 0.7, 11, m, o); add(x + a, 35.4, (zf + zb) / 2, 0.6, 0.8, 13, m, o); }
      for (const z of [zf, zb]) { add(x, 13, z, 9, 0.7, 0.5, m, o); add(x, 35.4, z, 9, 0.8, 0.6, m, o); }
      for (const a of [-2.6, 2.6]) add(x + a, 37.4, WATER_Z - 14, 0.5, 0.9, 48, m, o); for (let z = WATER_Z - 58; z < WATER_Z + 34; z += 9) add(x, 37.2, z, 2.6, 0.2, 0.2, m, o);
      for (const a of [-2.6, 2.6]) { add(x + a, 46, zf, 0.45, 9, 0.45, m, o); for (const e of [WATER_Z - 58, WATER_Z - 30, WATER_Z + 32]) cables.push({ a: [x + a, 54.6, zf], b: [x + a, 38.2, e], sag: 0, r: 0.1, seg: 1, col: [0, 0, 0] }); } add(x, 55, zf, 3.2, 0.4, 0.5, m, o);
      add(x, 39.8, zb - 3, 4, 1.7, 5, MAT.METAL, { col: col.map((v) => v * 0.7) }); add(x + 1, 34.6, WATER_Z - drop + 4, 1, 1.1, 1.3, MAT.GLASS, { col: [0.03, 0.05, 0.05] }); strip(x + 1, 33.4, WATER_Z - drop + 4, 0.7, 0.05, 0.9, NEON.warm, 8, false);
      for (const z of [WATER_Z - 61, zf]) add(x, z === zf ? 55.8 : 38.8, z, 0.3, 0.3, 0.3, MAT.LAMP, { col: NEON.red, em: 24, prm: 1 }); for (let i = 0; i < 6; i++) { const z = WATER_Z + 24 - i * 14; add(x, 36.8, z, 0.7, 0.07, 0.3, MAT.LAMP, { col: NEON.sodium, em: 20 }); if (i % 2 === 0) light([x, 36.6, z], [2, 0, 0], [0, 0, 1], NEON.sodium.map((v) => v * 420), { fog: 0.08 }); } light([x, 12.1, (zf + zb) / 2], [3, 0, 0], [0, 0, 0.6], NEON.sodium.map((v) => v * 120), { fog: 0.2 }); for (const a of [-6, 6]) add(x + a, 12.2, zf, 0.7, 0.06, 0.25, MAT.LAMP, { col: NEON.sodium, em: 20 });
      for (const a of [-1, 1]) { strip(x + a * 3.14, 37.4, WATER_Z - 14, 0.05, 0.06, 47, NEON.sodium, 7, false); for (const z of [zf, zb]) strip(x + a * 9.8, 20, z, 0.05, 11, 0.07, NEON.red, 5, false); } strip(x, 40.2, zb + 2.06, 2.6, 0.45, 0.04, NEON.warm, 4, false); strip(x + 1, 34.7, WATER_Z - drop + 5.36, 0.7, 0.5, 0.04, NEON.white, 3.5, false); // 大臂與門架輪廓燈、機房與駕駛室亮窗
      if (drop) { const y = 19; add(x, y, WATER_Z - drop, 6.06, 1.3, 1.22, MAT.CONT, { col: R2.pick(CONT) }); add(x, y + 1.6, WATER_Z - drop, 5.6, 0.14, 0.9, m, { col: [0.25, 0.18, 0.02] }); for (const a of [-2, 2]) cables.push({ a: [x + a, y + 1.7, WATER_Z - drop - 0.4], b: [x + a, 36.6, WATER_Z - drop + 0.4], sag: 0, r: 0.05, seg: 1, col: [0, 0, 0] }); }
    };
    crane(192, [0.3, 0.085, 0.012], 20); crane(300, [0.02, 0.13, 0.16], 0); crane(420, [0.3, 0.085, 0.012], 18);
    // 停靠的貨輪
    { const x = 310, z = WATER_Z - 19, L = 128; add(x, 2.6, z, L, 4.6, 14, MAT.METAL, { col: [0.13, 0.03, 0.025] }); add(x, 7.5, z, L + 1.5, 0.4, 14.5, MAT.DARK, { col: [0.08, 0.08, 0.08] }); add(x + L + 5, 3.6, z, 6, 3.7, 8, MAT.METAL, { col: [0.13, 0.03, 0.025] });
      for (let i = 0; i < 15; i++) for (let k = 0; k < 9; k++) { if (Math.abs(i - 3) < 1) continue; const n = R2.int(1, 5); for (let q = 0; q < n; q++) if (q === n - 1 || k === 0 || k === 8) add(x - L + 14 + i * 13.2, 9.25 + q * 2.62, z - 10.4 + k * 2.6, 6.06, 1.3, 1.22, MAT.CONT, { col: R2.pick(CONT) }); }
      const bx = x - L + 14 + 3 * 13.2; add(bx, 17, z, 4.6, 9.2, 12, MAT.RES, { col: [0.2, 0.2, 0.2] }); add(bx, 27.6, z, 5, 1.4, 14.6, MAT.GLASS, { col: [0.03, 0.04, 0.05] }); add(bx, 29.3, z, 5.4, 0.3, 15, MAT.DARK); add(bx - 1, 33, z, 0.2, 3.6, 0.2, MAT.DARK, { cyl: true }); add(bx - 1, 36.8, z, 0.3, 0.3, 0.3, MAT.LAMP, { col: NEON.red, em: 24, prm: 1 }); flat(2, bx, 19, z + 12, 7, 14, Pp() + 100, 3.4); for (let i = 0; i < 9; i++) strip(x - L + 14 + i * 28, 6.75, z + 14.09, 3, 0.07, 0.05, NEON.warm, 12, true); for (let i = 0; i < 6; i++) { const lx = x - L + 30 + i * 42; add(lx, 24, z + 11.9, 0.14, 16, 0.14, MAT.DARK, { cyl: true }); add(lx, 40, z + 11.9, 1.2, 0.12, 0.4, MAT.LAMP, { col: NEON.white, em: 22 }); light([lx, 39.7, z + 11.9], [1.2, 0, 0], [0, 0, 0.5], NEON.white.map((v) => v * 900), { fog: 0.04 }); } }
    // 廢棄海岸：停擺的摩天輪
    { const x = -420, y = 37, z = WATER_Z + 20, rr = 31, n = 24, st = [0.12, 0.125, 0.13], pt = (a, r, dz) => [x + Math.cos(a) * r, y + Math.sin(a) * r, z + dz];
      for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; for (const dz of [-1.7, 1.7]) { cables.push({ a: pt(a, rr, dz), b: pt(b, rr, dz), r: 0.2, seg: 1, sag: 0, base: st }, { a: pt(a, rr - 3, dz), b: pt(b, rr - 3, dz), r: 0.12, seg: 1, sag: 0, base: st }, { a: pt(a, rr, dz), b: pt(b, rr - 3, dz), r: 0.08, seg: 1, sag: 0, base: st }); if (i % 2 === 0) cables.push({ a: pt(a, 1, dz * 1.5), b: pt(a, rr, dz), r: 0.11, seg: 1, sag: 0, base: st }); } const q = pt(a, rr, 0); add(...q, 0.24, 0.24, 1.9, MAT.DARK, { col: st }); const m = pt((a + b) / 2, rr - 1, 0); add(...m, 0.5, 0.5, 1.75, MAT.DARK, { col: st });
        if (i % 2 === 0) { const g = pt(a, rr + 0.2, 0); if (i !== 6) { add(g[0], g[1] - 1.9, g[2], 1.15, 1.1, 1.25, MAT.METAL, { col: R2.pick([[0.24, 0.05, 0.06], [0.04, 0.17, 0.19], [0.26, 0.19, 0.05]]) }); add(g[0], g[1] - 0.68, g[2], 1.25, 0.1, 1.35, MAT.DARK, { col: [0.12, 0.12, 0.12] }); } } if (i > 14 && i < 23) for (const dz of [-1.98, 1.98]) { const l = pt((a + b) / 2, rr, dz); add(...l, 0.55, 0.12, 0.05, MAT.NEON, { col: NEON.cyan, em: 5 }); } }
      for (const e of [-1, 1]) for (const s of [-1, 1]) { cables.push({ a: [x + s * 15, 0, z + e * 6], b: [x, y, z + e * 2.6], r: 0.6, seg: 1, sag: 0, base: st }); add(x + s * 15, 0.9, z + e * 6, 1.6, 0.8, 1.6, MAT.CONCRETE); solids.push({ x: x + s * 15, z: z + e * 6, hx: 1.7, hz: 1.7 }); } add(x, y, z, 1.4, 1.4, 3.4, MAT.DARK, { col: st }); light(pt(5.1, rr - 1, 2.2), [8, 0, 0], [0, 3, 0], NEON.cyan.map((v) => v * 1.4), { two: true, off: 0.2 });
      add(x, 0.75, z, 9, 0.55, 4, MAT.METAL, { col: [0.1, 0.1, 0.1] }); solids.push({ x, z, hx: 9, hz: 4 }); add(x + 21, 1.7, z + 9, 1.6, 1.55, 1.6, MAT.METAL, { col: [0.2, 0.06, 0.05] }); solids.push({ x: x + 21, z: z + 9, hx: 1.7, hz: 1.7 }); flat(2, x + 21, 4.2, z + 9.4, 4.4, 1.1, Hh(), 1.1); mast(x + 25, z + 6, 8, NEON.sodium); }
    // 棧橋與涼亭
    { const x = -588, z = WATER_Z - 46; add(x, -0.05, z, 4.5, 0.18, 46.5, MAT.CLOTH, { col: [0.075, 0.06, 0.05] }); for (let q = 0; q < 12; q++) for (const s of [-1, 1]) add(x + s * 4, -1.6, WATER_Z - 4 - q * 8, 0.22, 2.6, 0.22, MAT.CLOTH, { cyl: true, col: [0.05, 0.045, 0.04] }); add(x, -0.02, z - 54, 12, 0.2, 12, MAT.CLOTH, { cyl: true, col: [0.075, 0.06, 0.05] }); for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; add(x + Math.cos(a) * 8, 2.4, z - 54 + Math.sin(a) * 8, 0.2, 2.3, 0.2, MAT.CONCRETE, { cyl: true, col: [0.16, 0.15, 0.14] }); } for (let q = 0; q < 4; q++) add(x, 4.9 + q * 0.7, z - 54, 9.4 - q * 2.3, 0.35, 9.4 - q * 2.3, MAT.METAL, { cyl: true, col: [0.05, 0.12, 0.12] }); add(x, 4.45, z - 54, 9.3, 0.07, 9.3, MAT.NEON, { cyl: true, col: NEON.pink, em: 5 }); light([x, 4.3, z - 54], [6, 0, 0], [0, 0, 6], NEON.pink.map((v) => v * 1.6)); for (let q = 0; q < 6; q++) for (const s of [-1, 1]) { const pz = WATER_Z - 4 - q * 16; add(x + s * 4.2, 1.7, pz, 0.06, 1.7, 0.06, MAT.DARK, { cyl: true }); if (q < 5) cables.push({ a: [x + s * 4.2, 3.35, pz], b: [x + s * 4.2, 3.35, pz - 16], sag: 0.8, lamps: true, col: NEON.warm }); if (s > 0) light([x, 2.9, pz - 8], [0.4, 0, 0], [0, 0, 6], NEON.warm.map((v) => v * 1.5)); } solids.push({ x, z: WATER_Z + 1.2, hx: 5, hz: 0.4 }); add(x, 0.7, WATER_Z + 1.2, 5, 0.5, 0.1, MAT.FRAME, { col: [0.2, 0.05, 0.02] }); }
    for (let x = -W + 18; x < -70; x += 21) { if (clear(x, 9) && Math.abs(x + 420) > 40) palm(x, zq - 9); if (Math.abs(x + 420) > 40 && clear(x + 8, 12)) { add(x + 8, 0.55, WATER_Z + 20, 1.4, 0.08, 0.35, MAT.CLOTH, { col: [0.1, 0.08, 0.06] }); for (const s of [-1, 1]) add(x + 8 + s, 0.32, WATER_Z + 20, 0.08, 0.2, 0.3, MAT.DARK); } } for (let x = -W; x < -66; x += 6) { add(x + 3, 1.12, WATER_Z + 0.35, 3, 0.04, 0.04, MAT.DARK, { col: [0.12, 0.12, 0.12] }); add(x + 3, 0.7, WATER_Z + 0.35, 3, 0.03, 0.03, MAT.DARK, { rt: false, col: [0.12, 0.12, 0.12] }); add(x, 0.62, WATER_Z + 0.35, 0.05, 0.5, 0.05, MAT.DARK, { col: [0.12, 0.12, 0.12] }); }
    // 兩端倉庫收邊、海上燈浮標與防波堤
    for (const s of [-1, 1]) { const x = s * (EDGE + 62), b = add(x, 9, zq - qd, 42, 9, qd - 4, MAT.METAL, { col: s > 0 ? [0.15, 0.09, 0.05] : [0.11, 0.13, 0.13] }); solids.push({ x, z: b.z, hx: 42, hz: qd - 4 }); clutter(b, DISTRICTS[s > 0 ? 'harbor' : 'coast'], s > 0 ? 1 : 0, 0.6); dressRoof(b, DISTRICTS.harbor, false); }
    for (let i = 0; i < 9; i++) { const x = -920 + i * 225 + R2.range(-30, 30), z = WATER_Z - R2.range(85, 210); add(x, -1.2, z, 1, 0.9, 1, MAT.DARK, { cyl: true, col: i % 2 ? [0.25, 0.04, 0.02] : [0.03, 0.18, 0.08] }); add(x, 0.8, z, 0.12, 1.3, 0.12, MAT.DARK, { cyl: true }); add(x, 2.3, z, 0.24, 0.24, 0.24, MAT.LAMP, { cyl: true, col: i % 2 ? NEON.red : NEON.green, em: 26, prm: 1 }); } add(-60, -1.4, WATER_Z - 250, 420, 1.6, 4, MAT.CONCRETE, { col: [0.06, 0.06, 0.06] });
    // 環城快速道路北段看出去的海景：海上平台與發光塔、面向道路的大看板、錨泊的貨船
    { const keep = R2, Q = rng(7712), C = Object.values(NEON), dk = { col: [0.05, 0.05, 0.06] };
      for (let i = 0; i < 9; i++) { const x = -880 + i * 220 + Q.range(-35, 35), z = WATER_Z - Q.range(120, 230), h = Q.range(26, 62), w = Q.range(7, 12), c = Q.pick(C), c2 = Q.pick(C);
        add(x, 0.4, z, w * 2, 1.4, w * 1.7, MAT.CONCRETE, { col: [0.09, 0.09, 0.1] }); add(x, 2, z + w * 1.7, w * 2, 0.12, 0.12, MAT.NEON, { col: c, em: 9 }); add(x, h + 1.5, z, w, h, w * 0.8, i % 3 ? MAT.RES : MAT.GLASS, { col: [0.09, 0.09, 0.11] }); add(x, h * 2 + 4, z, w * 0.55, 2.6, w * 0.45, MAT.DARK, dk); add(x, h * 2 + 16, z, 0.25, 10, 0.25, MAT.DARK, dk); add(x, h * 2 + 26, z, 0.5, 0.5, 0.5, MAT.LAMP, { col: NEON.red, em: 24, prm: 1 });
        for (const e of [-1, 1]) add(x + e * (w + 0.1), h + 2, z + w * 0.8, 0.16, h, 0.16, MAT.NEON, { col: c, em: 9 }); for (const f of [0.35, 0.7, 1]) add(x, h * 2 * f + 1.5, z, w + 0.3, 0.16, w * 0.8 + 0.3, MAT.NEON, { col: c2, em: 7 }); light([x, h, z + w * 0.8 + 0.6], [w, 0, 0], [0, h * 0.7, 0], c.map((v) => v * 6)); light([x, 3, z + w * 1.8], [w * 2, 0, 0], [0, 0.4, 0], c.map((v) => v * 30)); }
      for (let i = 0; i < 6; i++) { const x = [-760, -500, -250, -20, 560, 800][i], z = WATER_Z - 24, y = 28, yaw = i % 2 ? 0.95 : -0.95, L = i % 3 !== 1, hx = L ? 16 : 5, hy = L ? 8 : 16, c = Q.pick(C), ca = Math.cos(yaw), sa = Math.sin(yaw); add(x, 0.2, z, 5, 1.2, 5, MAT.CONCRETE, { col: [0.09, 0.09, 0.1] }); for (const e of [-0.5, 0.5]) add(x + e * hx * ca, (y - hy) / 2, z - e * hx * sa, 0.45, (y - hy) / 2 + 1, 0.45, MAT.DARK, { ...dk, yaw });
        add(x, y, z, hx + 0.6, hy + 0.6, 0.3, MAT.DARK, { ...dk, yaw }); for (const b of [1, -1]) add(x + b * sa * 0.36, y, z + b * ca * 0.36, hx, hy, 0.08, MAT.SIGN, { yaw: b > 0 ? yaw : yaw + Math.PI, prm: L ? TILE.LAND + i % 4 : TILE.VERT + i * 2, em: 3, col: [1, 1, 1] }); for (const e of [-1, 1]) add(x, y + e * (hy + 0.5), z, hx + 0.6, 0.12, 0.16, MAT.NEON, { yaw, col: c, em: 9 }); light([x + sa * 0.6, y, z + ca * 0.6], [hx * 0.9 * ca, 0, -hx * 0.9 * sa], [0, hy * 0.9, 0], c.map((v) => v * 4)); }
      for (let i = 0; i < 4; i++) { const x = -790 + i * 470 + Q.range(-40, 40), z = WATER_Z - Q.range(260, 300), L = Q.range(34, 52); add(x, 1.4, z, L, 3.4, 6, MAT.METAL, { col: i % 2 ? [0.13, 0.03, 0.025] : [0.03, 0.06, 0.1] }); for (let k = -3; k < 3; k++) add(x + (k + 0.5) * L * 0.27, 7.4, z, L * 0.125, 2.6, 5, MAT.CONT, { col: Q.pick(CONT) }); add(x + L * 0.86, 9.5, z, 4, 5, 5, MAT.RES, { col: [0.2, 0.2, 0.2] }); for (const e of [-1, 1]) add(x + e * L * 0.95, 16, z, 0.4, 0.4, 0.4, MAT.LAMP, { col: e > 0 ? NEON.green : NEON.red, em: 22 }); add(x, 5, z + 6.05, L, 0.12, 0.06, MAT.LAMP, { col: NEON.sodium, em: 8 }); }
      R2 = keep; }
    for (let i = 0; i < 28; i++) { const x = -1040 + i * 76 + R2.range(-20, 20), h = R2.range(20, 60) * (i % 5 === 2 ? 1.7 : 1), w = R2.range(12, 24); add(x, h, WATER_Z - 330 - R2.range(0, 60), w, h, w * 0.7, R2.pick([MAT.MEGA, MAT.GLASS, MAT.RES]), { col: [0.08, 0.08, 0.1] }); add(x, h * 2 + 0.6, WATER_Z - 345, w * 0.5, 0.5, 5, MAT.NEON, { col: NEON[R2.pick(['cyan', 'pink', 'red', 'white'])], em: 60 }); add(x + w + 0.5, h * 1.1, WATER_Z - 335, 0.5, h * 0.8, 0.5, MAT.NEON, { col: NEON[R2.pick(['cyan', 'pink', 'orange', 'purple'])], em: 45 }); } // 對岸：亮度補償霧的衰減
  }

  // 廣場：全息錦鯉 + 環形基座 + 攤販
  function plaza(r, cx, cz) {
    round3(cx, cz, 12.2);
    add(cx, 0.5, cz, 12, 0.4, 12, MAT.MONO, { cyl: true, col: NEON.cyan }); add(cx, 1.2, cz, 9, 0.5, 9, MAT.MONO, { cyl: true, col: NEON.cyan });
    add(cx, 0.95, cz, 12.1, 0.09, 12.1, MAT.NEON, { cyl: true, col: NEON.cyan, em: 12 }); add(cx, 1.75, cz, 9.05, 0.09, 9.05, MAT.NEON, { cyl: true, col: NEON.pink, em: 12 });
    light([cx, 2.2, cz], [7, 0, 0], [0, 0, -7], NEON.cyan.map((v) => v * 2.4));
    for (let a = 0; a < 4; a++) { const q = a * Math.PI / 2, dx = Math.cos(q), dz = Math.sin(q); light([cx + dx * 12.4, 2, cz + dz * 12.4], [dz * 8, 0, -dx * 8], [0, 1.2, 0], NEON.cyan.map((v) => v * 4)); }
    for (let k = 0; k < 14; k++) { // 夜市攤
      const a = k / 14 * 6.283 + 0.2, rr = 30 + (k % 2) * 7, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, c = NEON[R.pick(['orange', 'pink', 'yellow', 'green', 'red'])];
      add(x, 0.65, z, 1.7, 0.5, 1, MAT.METAL, { col: [0.2, 0.12, 0.08] }); add(x, 2.75, z, 2.1, 0.08, 1.5, MAT.CLOTH, { col: c.map((v) => v * 0.4 + 0.02) }); for (const s of [-1, 1]) add(x + s * 1.8, 1.45, z, 0.05, 1.3, 0.05, MAT.DARK);
      strip(x, 2.6, z, 1.7, 0.04, 0.06, NEON.warm, 14, false); light([x, 2.5, z], [1.7, 0, 0], [0, 0, 0.3], NEON.warm.map((v) => v * 12)); flat(2, x, 3.4, z + 1.4, 3.6, 0.9, Hh(), 5); flat(3, x, 3.4, z - 1.4, 3.6, 0.9, Hh(), 5); solids.push({ x, z, hx: 1.8, hz: 1.1 }); steam.push([x, 1.4, z, 1.2]);
    }
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = cx + sx * 38, z = cz + sz * 38; add(x, 13, z, 1.3, 13, 1.3, MAT.MONO, { col: NEON.pink }); solids.push({ x, z, hx: 1.4, hz: 1.4 }); flat(sz > 0 ? 2 : 3, x, 19, z + sz * 1.3, 5.5, 11, Pp() + 100, 4); flat(sx > 0 ? 0 : 1, x + sx * 1.3, 19, z, 5.5, 11, Pp() + 100, 4); }
  }

  grp = -1; waterfront(); grp = 1;

  // ---- 環路外的道路缺口：用看板樓封住，當作街景端點 ----
  for (let k = -N; k <= N; k++) for (const s of [-1, 1]) for (const ax of [0, 1]) {
    if (ax && s < 0) continue; // 朝海的一側不封
    grp = -1; const w = halfW(k), d = EDGE + halfW(N) + 16, x = ax ? k * P : s * (d + 14), z = ax ? s * (d + 14) : k * P, hh = R.range(24, 46), f = ax ? (s > 0 ? 3 : 2) : (s > 0 ? 1 : 0);
    const D = DISTRICTS[districtOf(x, z)];
    const b = add(x, hh, z, ax ? w : 14, hh, ax ? 14 : w, R.pick([MAT.MEGA, MAT.METAL, MAT.RES]), { col: wallCol() }); solids.push({ x, z, hx: b.hx, hz: b.hz });
    const F = face(b, f); const [px, pz] = F.at(0); const wd = Math.min(w * 1.7, 19);
    if (R.chance(0.5)) flat(f, px, 9 + wd / 2, pz, wd, wd / 2, Ll(), 4.2); else flat(f, px, 7 + wd * 0.8, pz, wd * 0.8, wd * 1.6, Pp() + 100, 3.8);
    const [qx, qz] = F.at(0, 0.1); strip(qx, 5.2, qz, F.nx ? 0.1 : w * 0.9, 0.14, F.nx ? w * 0.9 : 0.1, NEON[R.pick(D.neon)], 10, true); dressRoof(b, D, false);
  }

  // ---- 街道家具 ----
  grp = 1;
  const bridges = new Set(), decks = [];
  for (let ax = 0; ax < 2; ax++) for (let k = -N; k <= N; k++) for (let j = -N; j < N; j++) {
    const w = halfW(k), s0 = j * P + halfW(j) + 9, s1 = (j + 1) * P - halfW(j + 1) - 9;
    const put = (a, s) => (ax ? [s, k * P + a] : [k * P + a, s]);
    for (const side of [-1, 1]) {
      for (let q = 0; q < 3; q++) { grp++; // 路燈
        const s = s0 + (s1 - s0) * (q + (side > 0 ? 0.15 : 0.55)) / 2.7; if (s > s1) continue;
        const [x, z] = put(side * (w + 0.7), s), D = DISTRICTS[districtOf(x, z)], lc = D.lamp;
        const pole = add(x, 4.2, z, 0.09, 4.2, 0.09, MAT.DARK, { col: [0.05, 0.05, 0.055] }); const [ax1, az1] = put(side * (w - 0.7), s), arm = add(ax1, 8.35, az1, ax ? 0.07 : 1.5, 0.07, ax ? 1.5 : 0.07, MAT.DARK, { col: [0.05, 0.05, 0.055] }); pole.lod = arm.lod = 2; vends.push({ t: 'lamp', x, z, yaw: Math.atan2(ax1 - x, az1 - z), seed: Math.abs(x * 3.71 + z * 9.13) % 1, ref: pole });
        const [hx, hz] = put(side * (w - 1.7), s); add(hx, 8.24, hz, ax ? 0.16 : 0.7, 0.05, ax ? 0.7 : 0.16, MAT.LAMP, { col: lc, em: 22 });
        light([hx, 8.14, hz], [0.7, 0, 0], [0, 0, 0.2], lc.map((v) => v * 135));
        add(x, 1.4, z, 0.13, 0.5, 0.13, MAT.NEON, { col: NEON[D.neon[0]], em: 2.5, rt: false }).lod = 2; vends[vends.length - 1].c = NEON[D.neon[0]]; solids.push({ x, z, hx: 0.12, hz: 0.12 });
      }
      for (let q = 0; q < 5; q++) { grp++; // 垃圾箱、箱子、護欄、花台
        const s = R.range(s0, s1), t = R(), [x, z] = put(side * (w + (t < 0.4 ? 3.3 : 1.1)), s);
        if (t < 0.25) { const p = add(x, 0.75, z, ax ? 0.9 : 0.5, 0.6, ax ? 0.5 : 0.9, MAT.METAL, { col: R.pick([[0.03, 0.1, 0.08], [0.12, 0.05, 0.03], [0.05, 0.05, 0.06]]) }); p.lod = 2; vends.push({ t: 'bin', x, z, yaw: ax ? Math.atan2(0, -side) : Math.atan2(-side, 0), c: [p.r, p.g, p.b], seed: p.seed, ref: p }); solids.push({ x, z, hx: ax ? 0.9 : 0.5, hz: ax ? 0.5 : 0.9 }); }
        else if (t < 0.4) for (const p of [add(x, 0.5, z, 0.4, 0.35, 0.4, MAT.FRAME, { col: [0.16, 0.1, 0.05], yaw: R() * 3 }), add(x + 0.5, 0.42, z + 0.4, 0.3, 0.27, 0.3, MAT.FRAME, { col: [0.13, 0.09, 0.05], yaw: R() * 3 })]) { p.lod = 2; vends.push({ t: 'crate', x: p.x, y: p.y, z: p.z, h: [p.hx, p.hy, p.hz], yaw: p.yaw, seed: p.seed, ref: p }); }
        else if (t < 0.7) for (let m = 0; m < 4; m++) { const [bx, bz] = put(side * (w + 0.35), s + m * 1.5); const p = add(bx, 0.6, bz, 0.08, 0.45, 0.08, MAT.DARK, { cyl: true, col: [0.3, 0.22, 0.02] }); p.lod = 2; add(bx, 0.95, bz, 0.085, 0.05, 0.085, MAT.NEON, { cyl: true, col: NEON.yellow, em: 4 }).lod = 2; vends.push({ t: 'bollard', x: bx, z: bz, c: NEON.yellow, seed: p.seed, ref: p }); }
      }
      grp++; if (R.chance(0.7)) R.range(s0, s1); // 以前這裡有憑空冒出的路邊蒸氣，已拿掉；亂數照抽，後面的城市才不會變
    }
    const gantry = Math.abs(k) % 2 === 0 && !(ax && k * P === RAIL_Z) && R.chance(0.55); if (!gantry && R2.chance(0.3)) bridges.add(`${ax},${k},${j}`);
    grp++; if (gantry) { // 跨街龍門架 LED
      const s = (s0 + s1) / 2 + R.range(-14, 14), D = DISTRICTS[districtOf(...put(0, s))]; for (const e of [-1, 1]) { const [x, z] = put(e * (w + 1.2), s); add(x, 4, z, 0.22, 4, 0.22, MAT.METAL, { col: [0.07, 0.07, 0.08] }); solids.push({ x, z, hx: 0.22, hz: 0.22 }); }
      const [x, z] = put(0, s); add(x, 8.2, z, ax ? 0.25 : w + 1.4, 0.3, ax ? w + 1.4 : 0.25, MAT.METAL, { col: [0.07, 0.07, 0.08] });
      for (const e of [-1, 1]) for (const f of ax ? [0, 1] : [2, 3]) { const [px, pz] = put(e * 5.4, s); flat(f, px + FN[f][0] * 0.25, 7, pz + FN[f][1] * 0.25, 7, 1.75, Hh(), 4.5); } void D;
    }
    grp++; if (!ax ? k * P !== 0 || j > 1 || j < -2 : k * P !== RAIL_Z) if (R.chance(0.4)) { // 空橋
      const s = R.range(s0 + 8, s1 - 8), y = R.range(18, 40), [x, z] = put(0, s), D = DISTRICTS[districtOf(x, z)], c = NEON[R.pick(D.neon)];
      if (Math.abs(x - 60) > 70 || Math.abs(z - 60) > 70) { add(x, y, z, ax ? 2.2 : w + 6, 1.9, ax ? w + 6 : 2.2, R.pick([MAT.GLASS, MAT.RES]), { col: [0.06, 0.07, 0.08] }); add(x, y - 2.1, z, ax ? 2.4 : w + 6, 0.2, ax ? w + 6 : 2.4, MAT.METAL, { col: [0.06, 0.06, 0.07] }); for (const e of [-1, 1]) strip(x + (ax ? e * 2.35 : 0), y - 2.4, z + (ax ? 0 : e * 2.35), ax ? 0.07 : w + 4, 0.07, ax ? w + 4 : 0.07, c, 9, true); }
    }
    const nc = districtOf(...put(0, (s0 + s1) / 2)) === 'corp' ? 1 : R.int(2, 5); // 跨街電纜
    for (let q = 0; q < nc; q++) { grp++; const s = R.range(s0, s1), a = put(-(w + 4), s), b = put(w + 4, s + R.range(-12, 12)); cables.push({ a: [a[0], R.range(9, 22), a[1]], b: [b[0], R.range(9, 22), b[1]], sag: R.range(1, 3), lamps: R.chance(0.35), col: NEON[R.pick(['warm', 'red', 'orange', 'pink'])] }); }
  }
  // ---- 街道細節（公車亭、販賣機、小吃攤、垃圾桶、變電箱、護欄、人行天橋、牆面管線）----
  for (let ax = 0; ax < 2; ax++) for (let k = -N; k <= N; k++) for (let j = -N; j < N; j++) {
    const w = halfW(k), s0 = j * P + halfW(j) + 9, s1 = (j + 1) * P - halfW(j + 1) - 9, L = s1 - s0, put = (a, s) => (ax ? [s, k * P + a] : [k * P + a, s]), dim = (a, b) => (ax ? [b, a] : [a, b]);
    const B = (a, y, s, ha, hy, hs, mat, o) => { const [x, z] = put(a, s), [hx, hz] = dim(ha, hs); return add(x, y, z, hx, hy, hz, mat, o); }, Sd = (a, s, ha, hs) => { const [x, z] = put(a, s), [hx, hz] = dim(ha, hs); solids.push({ x, z, hx, hz }); };
    const dn = districtOf(...put(0, (s0 + s1) / 2)), D = DISTRICTS[dn], quiet = dn === 'coast' || dn === 'harbor', rail = ax && k * P === RAIL_Z;
    for (const e of [-1, 1]) {
      const fr = ax ? (e > 0 ? 3 : 2) : (e > 0 ? 1 : 0), edgeSide = Math.abs(k) === N && e === Math.sign(k); if (ax && k === -N && e < 0) continue; // 海側人行道留空
      grp++; if (R2.chance(quiet ? 0.18 : 0.42)) { // 公車亭
        const s = s0 + L * (e > 0 ? 0.62 : 0.38), c = quiet ? NEON.warm : NEON[R2.pick(D.neon)]; B(e * (w + 1.75), 1.35, s, 0.04, 1.05, 2.3, MAT.GLASS, { col: [0.03, 0.05, 0.05] }); B(e * (w + 1.1), 2.55, s, 0.85, 0.06, 2.6, MAT.DARK, { col: [0.05, 0.05, 0.05] }); for (const q of [-1, 1]) B(e * (w + 1.75), 1.35, s + q * 2.4, 0.06, 1.2, 0.06, MAT.DARK); B(e * (w + 1.45), 0.6, s, 0.2, 0.05, 1.7, MAT.METAL, { col: [0.15, 0.15, 0.15] }); B(e * (w + 1.1), 2.44, s, 0.05, 0.03, 2.1, MAT.NEON, { col: c, em: 7 }); { const [x, z] = put(e * (w + 1.1), s); light([x, 2.38, z], ax ? [2.1, 0, 0] : [0.2, 0, 0], ax ? [0, 0, 0.2] : [0, 0, 2.1], c.map((v) => v * 9)); }
        const [x, z] = put(e * (w + 1.15), s + 3.3); add(x, 1.35, z, ax ? 0.1 : 0.62, 1.2, ax ? 0.62 : 0.1, MAT.FRAME, { col: [0.04, 0.04, 0.04] }); for (const f of ax ? [0, 1] : [2, 3]) flat(f, x + FN[f][0] * 0.02, 1.45, z + FN[f][1] * 0.02, 0.86, 1.72, Pp(), quiet ? 1.4 : 3); Sd(e * (w + 1.75), s, 0.08, 2.4); Sd(e * (w + 1.15), s + 3.3, 0.62, 0.3);
      }
      grp++; if (R2.chance(quiet ? 0.2 : 0.55)) { // 成排自動販賣機
        const n = R2.int(2, 4), s = s0 + L * R2.range(0.08, 0.3); for (let i = 0; i < n; i++) { const c = NEON[R2.pick(['cyan', 'white', 'pink', 'yellow', 'green'])], sq = s + i * 1.15; B(e * (w + 3.6), 1.12, sq, 0.38, 0.97, 0.52, MAT.DARK, { col: c.map((v) => v * 0.25 + 0.02) }); B(e * (w + 3.19), 1.35, sq, 0.03, 0.55, 0.42, MAT.NEON, { col: c, em: 2.6, prm: 2 }); B(e * (w + 3.19), 0.5, sq, 0.02, 0.1, 0.34, MAT.DARK); } const [x, z] = put(e * (w + 3.08), s + (n - 1) * 0.575), c = NEON.white; light([x, 1.35, z], ax ? [e * n * 0.5, 0, 0] : [0, 0, -e * n * 0.5], [0, -0.5 * (ax ? 1 : 1), 0], c.map((v) => v * 2.4), { two: true, off: 0.04 }); Sd(e * (w + 3.6), s + (n - 1) * 0.575, 0.4, n * 0.58);
      }
      grp++; if (!quiet && dn !== 'corp' && R2.chance(0.5)) { // 路邊小吃攤
        const s = s0 + L * R2.range(0.72, 0.9), c = R2.pick([hex('#7a1020'), hex('#0b4a55'), hex('#5a3a08'), hex('#30205a')]); B(e * (w + 3.4), 0.65, s, 0.55, 0.5, 1.4, MAT.METAL, { col: [0.16, 0.1, 0.07] }); B(e * (w + 3.2), 2.5, s, 0.95, 0.06, 1.8, MAT.CLOTH, { col: c }); for (const q of [-1, 1]) B(e * (w + 2.5), 1.3, s + q * 1.6, 0.04, 1.2, 0.04, MAT.DARK); for (let q = 0; q < 3; q++) B(e * (w + 2.45), 2.2, s - 1.1 + q * 1.1, 0.13, 0.18, 0.13, MAT.LAMP, { cyl: true, col: NEON.orange, em: 8 }); for (let q = 0; q < 3; q++) B(e * (w + 2.45), 0.4, s - 0.9 + q * 0.9, 0.17, 0.26, 0.17, MAT.CLOTH, { cyl: true, col: [0.2, 0.03, 0.03] }); const [x, z] = put(e * (w + 3.1), s); light([x, 2.3, z], [0.9, 0, 0], [0, 0, 0.9], NEON.warm.map((v) => v * 9)); steam.push([x, 1.3, z, 1]); Sd(e * (w + 3.4), s, 0.6, 1.4);
      }
      for (let q = 0; q < 3; q++) { grp++; // 垃圾桶、變電箱、消防栓、垃圾袋
        const s = R2.range(s0, s1), t = R2(); if (t < 0.35) { B(e * (w + 0.55), 0.62, s, 0.26, 0.45, 0.26, MAT.METAL, { cyl: true, col: [0.06, 0.07, 0.07] }); B(e * (w + 0.55), 1.1, s, 0.29, 0.05, 0.29, MAT.DARK, { cyl: true }); } else if (t < 0.6) { B(e * (w + 3.85), 0.85, s, 0.3, 0.7, 0.7, MAT.FRAME, { col: [0.08, 0.1, 0.09] }); B(e * (w + 3.53), 1.3, s + 0.4, 0.02, 0.04, 0.06, MAT.NEON, { col: NEON.green, em: 6, rt: false }); } else if (t < 0.78) { B(e * (w + 0.5), 0.45, s, 0.11, 0.3, 0.11, MAT.CLOTH, { cyl: true, col: [0.3, 0.02, 0.02] }); B(e * (w + 0.5), 0.72, s, 0.15, 0.06, 0.15, MAT.CLOTH, { cyl: true, col: [0.3, 0.02, 0.02] }); } else for (let i = 0; i < 4; i++) B(e * (w + 3.7 - R2() * 0.5), 0.35, s + i * 0.5, 0.26, 0.2 + R2() * 0.12, 0.26, MAT.DARK, { col: [0.02, 0.02, 0.025], yaw: R2() * 3 });
      }
      grp++; if (quiet && R2.chance(0.4)) { const s = R2.range(s0 + 4, s1 - 12); for (let i = 0; i < 4; i++) { const sq = s + i * 2.3; B(e * (w + 0.45), 0.35, sq, 0.3, 0.2, 1, MAT.CONCRETE, { col: [0.2, 0.19, 0.17] }); B(e * (w + 0.45), 0.75, sq, 0.14, 0.24, 1, MAT.CONCRETE, { col: i % 2 ? [0.3, 0.05, 0.03] : [0.3, 0.29, 0.27] }); } Sd(e * (w + 0.45), s + 3.45, 0.32, 4.5); } // 水泥護欄
      if (!edgeSide && !quiet) for (let q = R2.int(1, 3); q > 0; q--) { grp++; const s = R2.range(s0, s1), y = R2.range(4.9, 5.35); B(e * (w + 4.0), 2.9, s, 0.1, 2.7, 0.1, MAT.DARK, { cyl: true, col: [0.13, 0.08, 0.05] }); B(e * (w + 4.02), y, s + 1.6, 0.09, 0.09, 1.6, MAT.DARK, { col: [0.13, 0.08, 0.05], rt: false }); if (R2.chance(0.6)) { B(e * (w + 3.85), 3.2, s + 1.1, 0.3, 0.36, 0.5, MAT.FRAME, { col: [0.2, 0.2, 0.2] }); B(e * (w + 3.53), 3.2, s + 1.1, 0.02, 0.25, 0.25, MAT.DARK, { rt: false }); } }
      if (quiet) for (const f of [0.04, 0.5, 0.94]) { grp++; // 港區與海岸：固定間隔補上路邊物件，避免整段空路
        const s = s0 + L * f + R2.range(-1, 1), t = R2(), a = e * (w + 3.45); if (t < 0.34) { for (let i = 0; i < 4; i++) B(a + e * R2.range(-0.12, 0.12), 0.5 + (i > 2 ? 0.72 : 0), s + (i > 2 ? 0 : (i - 1) * 0.85), 0.36, 0.35, 0.38, MAT.FRAME, { col: R2.pick([[0.16, 0.1, 0.05], [0.05, 0.1, 0.11], [0.12, 0.12, 0.11]]) }); Sd(a, s, 0.45, 1.3); }
        else if (t < 0.66) { const c = dn === 'coast' ? NEON[R2.pick(['cyan', 'pink'])] : NEON[R2.pick(['orange', 'yellow', 'green'])]; B(a, 1.35, s, 0.62, 1.2, 1.5, MAT.METAL, { col: R2.pick([[0.05, 0.11, 0.12], [0.17, 0.05, 0.04], [0.14, 0.13, 0.11]]) }); B(a, 2.62, s, 0.8, 0.07, 1.7, MAT.DARK); B(e * (w + 2.8), 2.35, s, 0.03, 0.035, 1.3, MAT.NEON, { col: c, em: 7 }); B(e * (w + 2.81), 1.35, s, 0.03, 0.42, 0.95, MAT.NEON, { col: NEON.warm, em: 1.6 }); const [x, z] = put(e * (w + 2.6), s); light([x, 1.7, z], ax ? [1.2, 0, 0] : [0, 0, 1.2], [0, 0.5, 0], NEON.warm.map((v) => v * 6), { two: true, off: 0.05 }); Sd(a, s, 0.65, 1.55); }
        else { const c = R2.chance(0.7) ? NEON.sodium : NEON.white; B(a, 1.5, s, 0.05, 1.4, 0.05, MAT.DARK, { cyl: true }); B(a - e * 0.1, 2.95, s, 0.1, 0.16, 0.5, MAT.LAMP, { col: c, em: 16 }); B(e * (w + 3.5), 0.4, s + 1.1, 0.4, 0.28, 0.5, MAT.METAL, { col: [0.24, 0.16, 0.02] }); const [x, z] = put(a - e * 0.3, s); light([x, 2.85, z], [0.45, 0, 0], [0, 0, 0.45], c.map((v) => v * 95), { fog: 0.3 }); Sd(a, s + 0.5, 0.45, 1.1); solids[solids.length - 1].fit = [[a, s, 0.15, 0.15], [e * (w + 3.5), s + 1.1, 0.4, 0.5]].map(([a, s, ha, hs]) => { const [x, z] = put(a, s), [hx, hz] = dim(ha, hs); return { x, z, hx, hz }; }); } }
      void fr;
    }
    grp++; if (!rail && bridges.has(`${ax},${k},${j}`)) { // 人行天橋
      const n0 = prims.length, s = s0 + L * 0.315, y = 6.5; { const [x, z] = put(0, s); decks.push({ x, z, y: y + 0.2, ax, w }); } const c = NEON[R2.pick(D.neon)]; B(0, y, s, w + 4.1, 0.2, 1.5, MAT.CONCRETE, { col: [0.1, 0.1, 0.105] }); for (const q of [-1, 1]) { const wr = q > 0 ? w + 2.75 : w + 4.1; /* 樓梯那一側的兩端留開口 */ B(0, y + 0.75, s + q * 1.46, wr, 0.5, 0.04, MAT.GLASS, { col: [0.04, 0.05, 0.05] }); B(0, y + 1.3, s + q * 1.46, wr, 0.05, 0.07, MAT.DARK); B(0, y - 0.26, s + q * 1.2, w + 3, 0.05, 0.06, MAT.NEON, { col: c, em: 8 }); B(q * (w + 3.3), y / 2, s, 0.3, y / 2 - 0.1, 0.5, MAT.CONCRETE, { col: [0.1, 0.1, 0.105] }); } { const [x, z] = put(0, s); light([x, y - 0.4, z], ax ? [0.6, 0, 0] : [w, 0, 0], ax ? [0, 0, w] : [0, 0, 0.6], c.map((v) => v * 7)); } B(0, y + 2.9, s, w + 4.1, 0.05, 1.6, MAT.CLOTH, { col: [0.05, 0.06, 0.07] }); for (let q = -3; q <= 3; q++) B(q * (w + 4.05) / 3, y + 2, s + 1.42, 0.05, 0.9, 0.05, MAT.DARK, { rt: false });
      for (const e of [-1, 1]) { for (let i = 0; i < 13; i++) B(e * (w + 3.45), y - 0.25 - i * 0.49, s + 1.8 + i * 0.62, 0.62, 0.07, 0.36, MAT.CONCRETE, { col: [0.11, 0.11, 0.11], rt: i % 2 === 0 }); { const [x, z] = put(e * (w + 3.45), s + 5.4), [hx, hz] = dim(0.65, 4.6); solids.push({ x, z, hx, hz, up: true }); /* 車與路人擋住，玩家可以走上去 */ const g = { col: [0.07, 0.07, 0.075], seed: 0.5, slope: -0.79, yaw: ax ? Math.PI / 2 : 0 }; for (const o of [-0.66, 0.66]) for (const [dy, hy, m] of [[-0.12, 0.13, MAT.DARK], [0.98, 0.03, MAT.METAL]]) { const [X, Z] = put(e * (w + 3.45) + o, s + 5.52); add(X, y - 0.25 - 6 * 0.49 + dy, Z, 0.035, hy, 3.95, m, g); } const E1 = { seed: 0.5 }; B(e * (w + 4.08), y + 0.75, s, 0.04, 0.5, 1.46, MAT.GLASS, { col: [0.04, 0.05, 0.05], ...E1 }); B(e * (w + 4.08), y + 1.3, s, 0.07, 0.05, 1.46, MAT.DARK, E1); } Sd(e * (w + 3.3), s, 0.35, 0.55); } const f = ax ? 0 : 2; for (const g of [f, f + 1]) { const [x, z] = put(0, s + (g === f ? 1.52 : -1.52)); flat(g, x, y + 0.2, z, 6.4, 1.6, Hh(), 4.5); } for (let i = n0; i < prims.length; i++) prims[i].own = true;
    }
  }
  // ---- 路口：號誌 ----
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    grp++; const x = i * P + sx * (halfW(i) + 0.8), z = j * P + sz * (halfW(j) + 0.8); const pole = add(x, 2.9, z, 0.1, 2.9, 0.1, MAT.DARK, { col: [0.05, 0.05, 0.05] }); pole.lod = 2; vends.push({ t: 'signal', x, z, yaw: Math.atan2(0, -sz), seed: Math.abs(x * 5.17 + z * 2.93) % 1, ref: pole }); solids.push({ x, z, hx: 0.12, hz: 0.12 });
    const axis = sx * sz > 0 ? 0 : 1; add(x, 5.3, z, 0.24, 0.62, 0.24, MAT.SIGNAL, { prm: axis, col: [0.02, 0.02, 0.02], em: 16 });
  }
  // ---- 高架軌道 ----
  grp = -1;
  const rail = (x, y, z, hx, hy, hz, mat, o = {}) => { const n = Math.ceil(hx / 30), l = hx / n, seed = R(); for (let i = 0; i < n; i++) add(x - hx + l * (2 * i + 1), y, z, l, hy, hz, mat, { ...o, seed }); }; // 超長的方塊深度誤差大、會透出來，切成 60 公尺一段
  rail(0, RAIL_Y - 0.9, RAIL_Z, HALF, 0.55, 1.9, MAT.CONCRETE, { col: [0.1, 0.1, 0.11] }); for (const s of [-1, 1]) { rail(0, RAIL_Y - 0.15, RAIL_Z + s * 1.8, HALF, 0.22, 0.12, MAT.DARK); rail(0, RAIL_Y - 1.5, RAIL_Z + s * 1.5, HALF, 0.06, 0.06, MAT.NEON, { col: NEON.cyan, em: 7 }); }
  for (let x = -HALF + 15; x < HALF; x += 30) { if (Math.abs(((x + 60) % P + P) % P - 60) < 22 || hits(x - 1, x + 1, RAIL_Z - 1, RAIL_Z + 1, 0, 4, 1)) continue; add(x, 5.6, RAIL_Z, 0.9, 5.7, 0.9, MAT.CONCRETE, { col: [0.11, 0.11, 0.12] }); add(x, 11.1, RAIL_Z, 1.1, 0.5, 2.7, MAT.CONCRETE, { col: [0.09, 0.09, 0.1] }); solids.push({ x, z: RAIL_Z, hx: 1, hz: 1 }); add(x, 2.2, RAIL_Z, 0.95, 0.09, 0.95, MAT.NEON, { col: NEON.yellow, em: 5 }); light([x, RAIL_Y - 1.7, RAIL_Z], [8, 0, 0], [0, 0, 0.3], NEON.cyan.map((v) => v * 6)); }

  sites.push({ kind: 'koi', x: 60, z: 60 }, { kind: 'tower', x: 418, z: 418 }, { kind: 'wheel', x: -420, z: WATER_Z + 20 }, { kind: 'port', x: 300, z: WATER_Z + 27 }, { kind: 'pier', x: -588, z: WATER_Z + 6 }); for (const b of bridges) { const [ax, k, j] = b.split(',').map(Number), s = j * P + halfW(j) + 9 + (P - halfW(j) - halfW(j + 1) - 18) * 0.315; if (!(ax && k * P === RAIL_Z)) sites.push({ kind: 'bridge', x: ax ? s : k * P, z: ax ? k * P : s, ax }); }
  // 讓路給高架與引道
  const bad = new Set(), box = (p) => { const e = p.grp ? 0.45 : 0.9; return p.yaw ? hitsBox(p, p.y - p.hy, p.y + p.hy, e) : hits(p.x - p.hx, p.x + p.hx, p.z - p.hz, p.z + p.hz, p.y - p.hy, p.y + p.hy, e); };
  for (const p of prims) if (p.grp > 0 && !bad.has(p.grp) && box(p)) bad.add(p.grp);
  const line = (c) => { for (let i = 0; i <= 8; i++) { const t = i / 8, x = c.a[0] + (c.b[0] - c.a[0]) * t, z = c.a[2] + (c.b[2] - c.a[2]) * t, y = c.a[1] + (c.b[1] - c.a[1]) * t - (c.sag || 0) * 4 * t * (1 - t); if (hits(x, x, z, z, y - 0.5, y + 0.3, 1)) return true; } return false; };
  const cut = (l, f) => { let n = 0; for (const q of l) if (q.grp > 0 ? !bad.has(q.grp) && !(l === cables && line(q)) : q.grp < 0 || !f(q)) l[n++] = q; l.length = n; };
  cut(prims, box); cut(lights, (q) => hits(q.c[0], q.c[0], q.c[2], q.c[2], q.c[1] - 0.3, q.c[1] + 0.3, 0.5)); cut(cables, line); cut(solids, () => false); cut(steam, (q) => hits(q[0], q[0], q[2], q[2], 0, 0.5, 0.5));
  for (let i = sites.length; i--;) if (sites[i].kind === 'bridge' && hits(sites[i].x - 1, sites[i].x + 1, sites[i].z - 1, sites[i].z + 1, 5, 9, 1)) sites.splice(i, 1);
  grp = -1; buildWays({ add, light, solids, MAT, NEON, R: R2, tiles: { h: Hh }, halfW, P, N, RAIL_Z, lamp: (x, z) => DISTRICTS[districtOf(x, z)].lamp }); solids.push(...cutBoxes().map((q) => ({ ...q, fix: true })), ...coilBoxes().map((q) => ({ ...q, fix: true }))); /* 地下道與螺旋坡道的洞口：這些一定要擋 */
  const holos = placeHolos(prims, P, halfW, N); for (const h of holos) { // 懸浮投影機與全息本身發出的光（照亮四周牆面與霧）
    const c = h.a.map((v, i) => (v * 0.65 + h.b[i] * 0.35)); if (h.kind === 'dancer') { add(h.x, h.y - 7.1, h.z, 2.1, 0.35, 2.1, MAT.METAL, { cyl: true, col: [0.06, 0.06, 0.07] }); add(h.x, h.y - 7.05, h.z, 2.2, 0.1, 2.2, MAT.NEON, { cyl: true, col: h.b, em: 10 }); }
    const y = h.kind === 'dancer' ? h.y + 20 : h.y + 6; for (const [u, k] of [[[6, 0, 0], 0], [[0, 0, 6], 1]]) light([h.x + k * 0.3, y, h.z], u, [0, h.kind === 'dancer' ? 18 : 6, 0], c.map((v) => v * 2.6), { two: true, off: 0.4 }); }
  const scenes = dressStreets({ vends, prims, solids, cables, steam, add, light, MAT, NEON, TILE, rng, P, N, halfW, RAIL_Z, districtOf }); // 最後才加：不影響前面的亂數順序
  clearStairs(decks, prims, solids); // 最後才做，不動到亂數
  grp = -1; for (const d of decks) if (sites.some((q) => q.kind === 'bridge' && Math.hypot(q.x - d.x, q.z - d.z) < 2)) for (const e of [-1, 1]) { // 天橋樓梯口：扶手下的燈條與地上的光，晚上才找得到
    const at = (l, r) => (d.ax ? [d.x + l, d.z + e * (d.w + 3.45) + r] : [d.x + e * (d.w + 3.45) + r, d.z + l]), g = { seed: 0.5, col: NEON.yellow, rt: false }; for (const o of [-0.62, 0.62]) { const [x, z] = at(5.52, o); add(x, 3.44, z, 0.02, 0.025, 3.9, MAT.NEON, { ...g, em: 5, slope: -0.79, yaw: d.ax ? Math.PI / 2 : 0 }).own = true; } const [x, z] = at(9.9, 0); light([x, 2.4, z], d.ax ? [0, 0, 0.6] : [0.6, 0, 0], d.ax ? [0.6, 0, 0] : [0, 0, 0.6], NEON.yellow.map((v) => v * 5));
  }
  fitSolids(prims, solids);
  grp = -1; const kerb = (v) => { const k = Math.round(v / P); return Math.abs(v - k * P) - halfW(Math.max(-N, Math.min(N, k))); }, rooms = carveRooms({ prims, solids, add, light, MAT, NEON, TILE, rng, districtOf, edge: (x, z) => Math.min(kerb(x), kerb(z)), hits, rim: RIM }); drawPads({ add, light, MAT, NEON }); drawZips({ add, light, cables, MAT, NEON }); drawCovers({ add, MAT, NEON }); cityWall({ prims, solids, add, light, MAT, NEON, TILE });
  for (let i = 0, n = solids.length; i < n; i++) { const q = solids[i]; if (!q.fit) continue; const [f, o] = q.fit; delete q.fit; Object.assign(q, f); solids.push(o); o.grp = q.grp; } // 路燈加配電箱：蓋完才拆成兩個小框，先拆會改變後面街景的隨機擺放
  const alive = new Set(prims); /* 被高架或引道擠掉的，細緻版也要一起拿掉 */
  return { vends: vends.filter((v) => !v.ref || alive.has(v.ref)), rooms, ghosts, lifts: lifts.filter((l) => Math.abs(l.x) < RIM - 8 && l.z < RIM - 8), holos, prims, lights, solids, cables, steam, sites, odd, scenes, decks };
}
/** 天橋樓梯的動線上不能有東西：擋到的小物件整組拿掉（大樓不動） */
function clearStairs(decks, prims, solids) {
  const m = new Map(), key = (x, z) => Math.floor(x / 24) * 4096 + Math.floor(z / 24); for (const d of decks) for (const e of [1, -1]) { const x = d.ax ? d.x + 5.6 : d.x + e * (d.w + 3.45), z = d.ax ? d.z + e * (d.w + 3.45) : d.z + 5.6, hx = d.ax ? 6.6 : 1.05, hz = d.ax ? 1.05 : 6.6; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(x + i * 24, z + j * 24); (m.get(k) || m.set(k, []).get(k)).push({ x, z, hx, hz, d }); } }
  const hit = (p) => { const l = m.get(key(p.x, p.z)); if (!l) return false; for (const q of l) { if (Math.abs(p.x - q.x) > q.hx + p.hx || Math.abs(p.z - q.z) > q.hz + p.hz) continue; if (p.y === undefined) return true; const at = q.d.ax ? p.x - q.d.x : p.z - q.d.z, h = q.d.ax ? p.hx : p.hz, Y = (v) => 6.7 - (Math.max(1.4, Math.min(9.6, v)) - 1.1) * 0.79; if (p.y - p.hy < Y(at - h) + 1.9 && p.y + p.hy > Math.max(0.2, Y(at + h) - 0.5)) return true; } return false; };
  const own = (p) => p.own, small = (p) => (p.hx < 3 && p.hz < 3 && p.hy < 3.2) || (p.hy < 0.8 && Math.min(p.hx, p.hz) < 2.2 && Math.max(p.hx, p.hz) < 14 && p.y - p.hy > 1), /* 也包含長條雨棚與招牌 */ bad = new Map(); for (const p of prims) if (p.y - p.hy < 8.6 && small(p) && !own(p) && hit(p)) (bad.get(p.grp) || bad.set(p.grp, []).get(p.grp)).push(p);
  let n = 0; for (const p of prims) { const g = bad.get(p.grp); if (g && small(p) && !own(p) && p.y < 9 && (g.includes(p) || (p.grp > 0 && g.some((q) => Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 5 && Math.hypot(q.hx, q.hz) < 2.4)) && !decks.some((d) => Math.abs(d.x - p.x) + Math.abs(d.z - p.z) < 2))) continue; prims[n++] = p; } prims.length = n;
  n = 0; for (const s of solids) { if (!s.up && s.hx < 3 && s.hz < 3 && hit(s)) continue; solids[n++] = s; } solids.length = n;
}

/** 把「整個街區一大塊」的碰撞換成實際看得到的建築輪廓：不留空氣牆，中庭與小巷走得進去 */
function fitSolids(prims, solids) {
  const big = solids.filter((s) => s.hx > 4 && s.hz > 4 && !s.fix && !s.up), C = 60, m = new Map(); if (!big.length) return; for (const s of big) for (let i = Math.floor((s.x - s.hx) / C); i <= Math.floor((s.x + s.hx) / C); i++) for (let j = Math.floor((s.z - s.hz) / C); j <= Math.floor((s.z + s.hz) / C); j++) { const k = i * 4096 + j; (m.get(k) || m.set(k, []).get(k)).push(s); }
  const got = new Map(big.map((s) => [s, []])); for (const p of prims) {
    if (p.y - p.hy > 1.1 || p.y + p.hy < 0.75 || p.type > 1.5 || p.mat === MAT.SIGN || p.mat === MAT.NEON || p.mat === MAT.LAMP) continue; const cy = p.type === 1, hz = cy ? p.hx : p.hz; if (Math.min(p.hx, hz) < 0.1) continue; const l = m.get(Math.floor(p.x / C) * 4096 + Math.floor(p.z / C)); if (!l) continue;
    for (const s of l) { const c = Math.cos(s.yaw || 0), q = Math.sin(s.yaw || 0), dx = p.x - s.x, dz = p.z - s.z; if (Math.abs(c * dx - q * dz) > s.hx + 0.5 || Math.abs(q * dx + c * dz) > s.hz + 0.5) continue; const o = { x: p.x, z: p.z, ...(p.yaw && !cy ? { yaw: p.yaw } : null) }; if (cy && p.hx > 0.6) got.get(s).push({ ...o, hx: p.hx * 0.94, hz: p.hx * 0.42 }, { ...o, hx: p.hx * 0.42, hz: p.hx * 0.94 }, { ...o, hx: p.hx * 0.74, hz: p.hx * 0.74 }); else got.get(s).push({ ...o, hx: p.hx, hz }); break; }
  }
  const out = solids.filter((s) => !got.has(s)); for (const l of got.values()) { l.sort((a, b) => b.hx * b.hz - a.hx * a.hz); const keep = []; for (const o of l) if (o.yaw || !keep.some((k) => !k.yaw && Math.abs(o.x - k.x) + o.hx <= k.hx + 0.03 && Math.abs(o.z - k.z) + o.hz <= k.hz + 0.03)) keep.push(o); out.push(...keep); } solids.length = 0; for (const s of out) Array.prototype.push.call(solids, s);
}

/** 收尾：沒有對應物件的碰撞塊拿掉；地圖邊界沒有建築遮住的地方補一道看得到的隔離牆 */
function cityWall({ prims, solids, add, light, MAT, NEON, TILE }) {
  const C = 16, m = new Map(); for (const p of prims) { if (p.y - p.hy > 1.7 || p.y + p.hy < 0.3) continue; const r = p.yaw ? Math.hypot(p.hx, p.hz) : 0, ex = Math.max(p.hx, r), ez = Math.max(p.type === 1 ? p.hx : p.hz, r); if (ex > 300 || ez > 300) continue; for (let i = Math.floor((p.x - ex) / C); i <= Math.floor((p.x + ex) / C); i++) for (let j = Math.floor((p.z - ez) / C); j <= Math.floor((p.z + ez) / C); j++) { const k = i * 4096 + j; (m.get(k) || m.set(k, []).get(k)).push([p.x - ex, p.x + ex, p.z - ez, p.z + ez, p.y + p.hy]); } }
  const any = (x0, x1, z0, z1, top = 0) => { for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) for (const b of m.get(i * 4096 + j) || []) if (b[4] > top && b[0] < x1 && b[1] > x0 && b[2] < z1 && b[3] > z0) return true; return false; };
  let n = 0; for (const s of solids) { const r = s.yaw ? Math.hypot(s.hx, s.hz) : 0; if (s.fix || s.up || r || any(s.x - s.hx, s.x + s.hx, s.z - s.hz, s.z + s.hz)) solids[n++] = s; } solids.length = n;
  const M = RIM + 0.5, L = 6, col = [0.12, 0.12, 0.125]; let k = 0; const seg = (x, z, ax, e) => { const hx = ax ? L / 2 : 0.35, hz = ax ? 0.35 : L / 2; if (z < WATER_Z + 2) return; const nx = ax ? 0 : e, nz = ax ? e : 0; if (any(x - hx * 0.9 - (nx < 0 ? 2 : 0), x + hx * 0.9 + (nx > 0 ? 2 : 0), z - hz * 0.9, z + hz * 0.9 + (nz > 0 ? 2 : 0), 2.2) && cover(x, z, ax)) return;
    k++; const o = { seed: (k * 0.137) % 1 }; add(x, 1.9, z, hx, 1.75, hz, MAT.CONCRETE, { ...o, col }); add(x, 3.75, z, hx + (ax ? 0 : 0.12), 0.1, hz + (ax ? 0.12 : 0), MAT.DARK, { ...o, col: [0.05, 0.05, 0.055] }); add(x - nx * 0.4, 3.45, z - nz * 0.4, ax ? hx : 0.03, 0.05, ax ? 0.03 : hz, MAT.NEON, { ...o, col: NEON.red, em: 6 }); for (const u of [-1, 1]) add(x + (ax ? u * L / 2 : 0), 2, z + (ax ? 0 : u * L / 2), 0.42, 2, 0.42, MAT.METAL, { ...o, col: [0.16, 0.12, 0.03] });
    if (k % 4 === 0) { light([x - nx * 0.6, 3.4, z - nz * 0.6], ax ? [hx, 0, 0] : [0, 0, hz], [0, 0.2, 0], NEON.red.map((v) => v * 5), { two: true, off: 0.2 }); add(x - nx * 0.42, 1.9, z - nz * 0.42, ax ? 1.7 : 0.05, 0.85, ax ? 0.05 : 1.7, MAT.SIGN, { ...o, prm: TILE.LAND + (k >> 2) % 4, em: 2, col: [1, 1, 1] }); } };
  const cover = (x, z, ax) => { for (let u = -L / 2 + 0.3; u < L / 2; u += 0.5) if (!any(x + (ax ? u : -1.6), x + (ax ? u + 0.1 : 1.6), z + (ax ? -1.6 : u), z + (ax ? 1.6 : u + 0.1), 2.2)) return false; return true; };
  for (let u = -M + L / 2; u < M; u += L) { seg(u, M, 1, 1); seg(M, u, 0, 1); seg(-M, u, 0, -1); }
}
