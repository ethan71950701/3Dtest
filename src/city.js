// 程序化城市：輸出「圖元」（方塊／圓柱）、面光源、碰撞體、電纜。
// 同一份圖元同時給光柵化（instancing）與光追（BVH）使用，所以反射裡看到的就是真實幾何。
import { TILE } from './atlas.js';

export const P = 120;           // 街區間距
export const N = 4;             // 道路線 -N..N
export const EDGE = P * N;      // 環路位置
export const RAIL_Z = 240, RAIL_Y = 13;
export const halfW = (k) => (Math.abs(k) % 2 === 0 ? 12 : 8);
export const MAT = {
  CONCRETE: 0, RES: 1, GLASS: 2, METAL: 3, MONO: 4, STORE: 5, SIGN: 6, NEON: 7, DARK: 8, WALK: 9, LAMP: 10, CLOTH: 11, SIGNAL: 12, MEGA: 13, FRAME: 14,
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
  red: hex('#ff1030'), green: hex('#12ff94'), blue: hex('#2f62ff'), white: hex('#d8ecff'), warm: hex('#ffb468'),
};
// 分區：每區有自己的霓虹主色、燈色與建築組成
const DISTRICTS = {
  corp: { neon: ['cyan', 'white', 'red', 'blue'], lamp: hex('#bfe0ff'), kinds: ['tower', 'tower', 'round', 'twist', 'mono'], h: [110, 260], dens: 0.8 },
  kabuki: { neon: ['pink', 'cyan', 'purple', 'yellow', 'orange'], lamp: hex('#ff9a4a'), kinds: ['mid', 'mid', 'mid', 'mega', 'round'], h: [34, 96], dens: 1 },
  harbor: { neon: ['orange', 'yellow', 'green', 'red'], lamp: hex('#ff8a30'), kinds: ['mid', 'indus', 'indus', 'mega'], h: [22, 70], dens: 0.7 },
  lotus: { neon: ['red', 'pink', 'yellow', 'green'], lamp: hex('#ffa860'), kinds: ['mid', 'mid', 'mega', 'twist'], h: [40, 120], dens: 0.95 },
};
export function districtOf(x, z) {
  if (Math.hypot(x, z) < 190) return 'corp';
  if (x < 0 && z >= -60) return 'kabuki';
  if (x >= 0 && z > 0) return 'lotus';
  return z < 0 && x >= -60 ? 'harbor' : 'kabuki';
}
export const DISTRICT_NAME = { corp: ['天際中樞', 'SPIRE CORE'], kabuki: ['霓虹町', 'NEONTOWN'], harbor: ['鏽港', 'RUSTHARBOR'], lotus: ['紅蓮區', 'RED LOTUS'] };

export function buildCity(atlas, seed = 2088) {
  const R = rng(seed);
  const prims = [], lights = [], solids = [], cables = [], steam = [];

  const add = (x, y, z, hx, hy, hz, mat, o = {}) => {
    const c = o.col || [0.1, 0.1, 0.11];
    const p = { x, y, z, hx, hy, hz, mat, seed: o.seed ?? R(), yaw: o.yaw || 0, type: o.cyl ? 1 : 0, prm: o.prm || 0, r: c[0], g: c[1], b: c[2], em: o.em || 0, rt: o.rt !== false };
    prims.push(p);
    return p;
  };
  const light = (c, u, v, col, o = {}) => lights.push({ c, u, v, col, two: o.two ? 1 : 0, off: o.off || 0 });

  // ---- 招牌 ----
  // 面 f: 0:+x 1:-x 2:+z 3:-z
  const FN = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const flat = (f, px, y, pz, w, h, tile, em = 5) => { // 貼牆招牌：p 為牆面上的點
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
  const blade = (f, px, y, pz, w, h, tile, em = 6) => { // 直式側招：垂直於牆面，兩面發光
    const [nx, nz] = FN[f], d = 0.5 + w / 2, t = 0.16, ax = nx !== 0;
    const cx = px + nx * d, cz = pz + nz * d;
    add(cx, y, cz, ax ? w / 2 : t, h / 2, ax ? t : w / 2, MAT.SIGN, { prm: tile, em, col: [1, 1, 1] });
    for (const s of [-1, 1]) add(px + nx * 0.25, y + s * h * 0.38, pz + nz * 0.25, ax ? 0.3 : 0.05, 0.05, ax ? 0.05 : 0.3, MAT.DARK, { rt: false });
    const a = atlas.avg[tile % 100];
    const u = ax ? [0, 0, 0] : [0, 0, 0]; if (ax) u[0] = w / 2; else u[2] = w / 2;
    light([cx, y, cz], u, [0, h / 2, 0], a.map((v) => v * em * 1.1), { two: true, off: t + 0.04 });
  };
  const strip = (x, y, z, hx, hy, hz, col, em = 10, lit = false) => {
    add(x, y, z, hx, hy, hz, MAT.NEON, { col, em });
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
          add(px, 1.15, pz, F.nx ? 0.4 : 0.55, 1, F.nx ? 0.55 : 0.4, MAT.DARK, { col: c.map((v) => v * 0.3) });
          const [qx, qz] = F.at(s + 2.6, 0.87); strip(qx, 1.35, qz, F.nx ? 0.02 : 0.45, 0.62, F.nx ? 0.45 : 0.02, c, 3.2);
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
        strip(q.x, q.y - q.hy - 0.1, q.z, q.hx + 0.05, 0.09, q.hz + 0.05, NEON[R.pick(D.neon)], 5, true);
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
  };

  // ---- 街區 ----
  const span = (i) => [i * P + (i <= -N - 1 ? 0 : halfW(i)), (i + 1) * P - (i >= N ? 0 : halfW(i + 1))];
  const deck = (x0, x1, z0, z1) => add((x0 + x1) / 2, -0.1, (z0 + z1) / 2, (x1 - x0) / 2, 0.25, (z1 - z0) / 2, MAT.WALK, { col: [0.09, 0.09, 0.095] });
  for (let i = -N - 1; i <= N; i++) for (let j = -N - 1; j <= N; j++) {
    const [x0, x1] = span(i), [z0, z1] = span(j); deck(x0, x1, z0, z1);
    const outer = i < -N || i >= N || j < -N || j >= N, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const D = DISTRICTS[districtOf(cx, cz)], sw = 4.2, r = { x0: x0 + sw, x1: x1 - sw, z0: z0 + sw, z1: z1 - sw };
    if (i === 0 && j === 0) { plaza(r, cx, cz); continue; }
    solids.push({ x: cx, z: cz, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 });
    if (outer) { const D2 = { ...D, dens: D.dens * 0.6 }; const kind = R.pick(['mega', 'mega', 'tower', 'mid']); K[kind](r, D2, [70, 130]); continue; }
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
  // 廣場：全息錦鯉 + 環形基座 + 攤販
  function plaza(r, cx, cz) {
    solids.push({ x: cx, z: cz, hx: 9, hz: 9 });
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

  // ---- 環路外的道路缺口：用看板樓封住，當作街景端點 ----
  for (let k = -N; k <= N; k++) for (const s of [-1, 1]) for (const ax of [0, 1]) {
    const w = halfW(k), d = EDGE + halfW(N) + 16, x = ax ? k * P : s * (d + 14), z = ax ? s * (d + 14) : k * P, hh = R.range(24, 46), f = ax ? (s > 0 ? 3 : 2) : (s > 0 ? 1 : 0);
    const D = DISTRICTS[districtOf(x, z)];
    const b = add(x, hh, z, ax ? w : 14, hh, ax ? 14 : w, R.pick([MAT.MEGA, MAT.METAL, MAT.RES]), { col: wallCol() }); solids.push({ x, z, hx: b.hx, hz: b.hz });
    const F = face(b, f); const [px, pz] = F.at(0); const wd = Math.min(w * 1.7, 19);
    if (R.chance(0.5)) flat(f, px, 9 + wd / 2, pz, wd, wd / 2, Ll(), 4.2); else flat(f, px, 7 + wd * 0.8, pz, wd * 0.8, wd * 1.6, Pp() + 100, 3.8);
    const [qx, qz] = F.at(0, 0.1); strip(qx, 5.2, qz, F.nx ? 0.1 : w * 0.9, 0.14, F.nx ? w * 0.9 : 0.1, NEON[R.pick(D.neon)], 10, true); dressRoof(b, D, false);
  }

  // ---- 街道家具 ----
  for (let ax = 0; ax < 2; ax++) for (let k = -N; k <= N; k++) for (let j = -N; j < N; j++) {
    const w = halfW(k), s0 = j * P + halfW(j) + 9, s1 = (j + 1) * P - halfW(j + 1) - 9;
    const put = (a, s) => (ax ? [s, k * P + a] : [k * P + a, s]);
    for (const side of [-1, 1]) {
      for (let q = 0; q < 3; q++) { // 路燈
        const s = s0 + (s1 - s0) * (q + (side > 0 ? 0.15 : 0.55)) / 2.7; if (s > s1) continue;
        const [x, z] = put(side * (w + 0.7), s), D = DISTRICTS[districtOf(x, z)], lc = D.lamp;
        add(x, 4.2, z, 0.09, 4.2, 0.09, MAT.DARK, { col: [0.05, 0.05, 0.055] }); const [ax1, az1] = put(side * (w - 0.7), s); add(ax1, 8.35, az1, ax ? 0.07 : 1.5, 0.07, ax ? 1.5 : 0.07, MAT.DARK, { col: [0.05, 0.05, 0.055] });
        const [hx, hz] = put(side * (w - 1.7), s); add(hx, 8.24, hz, ax ? 0.16 : 0.7, 0.05, ax ? 0.7 : 0.16, MAT.LAMP, { col: lc, em: 22 });
        light([hx, 8.14, hz], [0.7, 0, 0], [0, 0, 0.2], lc.map((v) => v * 135));
        add(x, 1.4, z, 0.13, 0.5, 0.13, MAT.NEON, { col: NEON[D.neon[0]], em: 2.5, rt: false }); solids.push({ x, z, hx: 0.12, hz: 0.12 });
      }
      for (let q = 0; q < 5; q++) { // 垃圾箱、箱子、護欄、花台
        const s = R.range(s0, s1), t = R(), [x, z] = put(side * (w + (t < 0.4 ? 3.3 : 1.1)), s);
        if (t < 0.25) add(x, 0.75, z, ax ? 0.9 : 0.5, 0.6, ax ? 0.5 : 0.9, MAT.METAL, { col: R.pick([[0.03, 0.1, 0.08], [0.12, 0.05, 0.03], [0.05, 0.05, 0.06]]) });
        else if (t < 0.4) { add(x, 0.5, z, 0.4, 0.35, 0.4, MAT.FRAME, { col: [0.16, 0.1, 0.05], yaw: R() * 3 }); add(x + 0.5, 0.42, z + 0.4, 0.3, 0.27, 0.3, MAT.FRAME, { col: [0.13, 0.09, 0.05], yaw: R() * 3 }); }
        else if (t < 0.7) for (let m = 0; m < 4; m++) { const [bx, bz] = put(side * (w + 0.35), s + m * 1.5); add(bx, 0.6, bz, 0.08, 0.45, 0.08, MAT.DARK, { cyl: true, col: [0.3, 0.22, 0.02] }); add(bx, 0.95, bz, 0.085, 0.05, 0.085, MAT.NEON, { cyl: true, col: NEON.yellow, em: 4 }); }
      }
      if (R.chance(0.7)) { const [x, z] = put(side * (w - 1.2), R.range(s0, s1)); steam.push([x, 0.1, z, 1.6]); }
    }
    if (Math.abs(k) % 2 === 0 && !(ax && k * P === RAIL_Z) && R.chance(0.55)) { // 跨街龍門架 LED
      const s = (s0 + s1) / 2 + R.range(-14, 14), D = DISTRICTS[districtOf(...put(0, s))]; for (const e of [-1, 1]) { const [x, z] = put(e * (w + 1.2), s); add(x, 4, z, 0.22, 4, 0.22, MAT.METAL, { col: [0.07, 0.07, 0.08] }); }
      const [x, z] = put(0, s); add(x, 8.2, z, ax ? 0.25 : w + 1.4, 0.3, ax ? w + 1.4 : 0.25, MAT.METAL, { col: [0.07, 0.07, 0.08] });
      for (const e of [-1, 1]) for (const f of ax ? [0, 1] : [2, 3]) { const [px, pz] = put(e * 5.4, s); flat(f, px + FN[f][0] * 0.25, 7, pz + FN[f][1] * 0.25, 7, 1.75, Hh(), 4.5); } void D;
    }
    if (!ax ? k * P !== 0 || j > 1 || j < -2 : k * P !== RAIL_Z) if (R.chance(0.4)) { // 空橋
      const s = R.range(s0 + 8, s1 - 8), y = R.range(18, 40), [x, z] = put(0, s), D = DISTRICTS[districtOf(x, z)], c = NEON[R.pick(D.neon)];
      if (Math.abs(x - 60) > 70 || Math.abs(z - 60) > 70) { add(x, y, z, ax ? 2.2 : w + 6, 1.9, ax ? w + 6 : 2.2, R.pick([MAT.GLASS, MAT.RES]), { col: [0.06, 0.07, 0.08] }); add(x, y - 2.1, z, ax ? 2.4 : w + 6, 0.2, ax ? w + 6 : 2.4, MAT.METAL, { col: [0.06, 0.06, 0.07] }); for (const e of [-1, 1]) strip(x + (ax ? e * 2.35 : 0), y - 2.4, z + (ax ? 0 : e * 2.35), ax ? 0.07 : w + 4, 0.07, ax ? w + 4 : 0.07, c, 9, true); }
    }
    const nc = districtOf(...put(0, (s0 + s1) / 2)) === 'corp' ? 1 : R.int(2, 5); // 跨街電纜
    for (let q = 0; q < nc; q++) { const s = R.range(s0, s1), a = put(-(w + 4), s), b = put(w + 4, s + R.range(-12, 12)); cables.push({ a: [a[0], R.range(9, 22), a[1]], b: [b[0], R.range(9, 22), b[1]], sag: R.range(1, 3), lamps: R.chance(0.35), col: NEON[R.pick(['warm', 'red', 'orange', 'pink'])] }); }
  }
  // ---- 路口：號誌 ----
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const x = i * P + sx * (halfW(i) + 0.8), z = j * P + sz * (halfW(j) + 0.8); add(x, 2.9, z, 0.1, 2.9, 0.1, MAT.DARK, { col: [0.05, 0.05, 0.05] }); solids.push({ x, z, hx: 0.12, hz: 0.12 });
    const axis = sx * sz > 0 ? 0 : 1; add(x, 5.3, z, 0.24, 0.62, 0.24, MAT.SIGNAL, { prm: axis, col: [0.02, 0.02, 0.02], em: 16 });
  }
  // ---- 高架軌道 ----
  add(0, RAIL_Y - 0.9, RAIL_Z, 600, 0.55, 1.9, MAT.CONCRETE, { col: [0.1, 0.1, 0.11] }); for (const s of [-1, 1]) { add(0, RAIL_Y - 0.15, RAIL_Z + s * 1.8, 600, 0.22, 0.12, MAT.DARK); add(0, RAIL_Y - 1.5, RAIL_Z + s * 1.5, 600, 0.06, 0.06, MAT.NEON, { col: NEON.cyan, em: 7 }); }
  for (let x = -585; x < 600; x += 30) { if (Math.abs(((x + 60) % P + P) % P - 60) < 22) continue; add(x, 5.6, RAIL_Z, 0.9, 5.7, 0.9, MAT.CONCRETE, { col: [0.11, 0.11, 0.12] }); add(x, 11.1, RAIL_Z, 1.1, 0.5, 2.7, MAT.CONCRETE, { col: [0.09, 0.09, 0.1] }); solids.push({ x, z: RAIL_Z, hx: 1, hz: 1 }); add(x, 2.2, RAIL_Z, 0.95, 0.09, 0.95, MAT.NEON, { col: NEON.yellow, em: 5 }); light([x, RAIL_Y - 1.7, RAIL_Z], [8, 0, 0], [0, 0, 0.3], NEON.cyan.map((v) => v * 6)); }

  return { prims, lights, solids, cables, steam };
}
