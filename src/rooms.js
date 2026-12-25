// 走得進去的店：從現有的臨街店面挑一批，把一樓真的挖空，蓋出地板、牆、燈、櫃檯與貨架。門口沒有載入畫面，走進去就是。
// 在城市其他東西都放好之後才做，不動到前面的亂數；碰撞方塊同步挖洞。每間店的資料放在 city.rooms，給店員、購物、地圖與雨聲使用。
export const TYPES = ['ramen', 'konbini', 'bar', 'arcade', 'boutique', 'tech', 'clinic', 'laundry'];
const W = 4.3, D = 8, TOP = 3.4, GAP = 118, DOOR = 0.85; // 半寬、深度、天花板、兩間店最近距離、門半寬
const FN = [[1, 0], [-1, 0], [0, 1], [0, -1]], MIX = { corp: [5, 4, 2, 6, 1], neontown: [0, 1, 3, 2, 5, 4], lotus: [0, 2, 3, 7, 6, 1], harbor: [0, 7, 1, 2], coast: [2, 1] };
const cutRect = (b, n) => { const out = [], x0 = Math.max(b.x0, n.x0), x1 = Math.min(b.x1, n.x1), z0 = Math.max(b.z0, n.z0), z1 = Math.min(b.z1, n.z1); if (x1 <= x0 || z1 <= z0) return null; const add = (a, c, e, g) => { if (c - a > 0.05 && g - e > 0.05) out.push({ x0: a, x1: c, z0: e, z1: g }); }; add(b.x0, x0, b.z0, b.z1); add(x1, b.x1, b.z0, b.z1); add(x0, x1, b.z0, z0); add(x0, x1, z1, b.z1); return out; };
const rect = (o) => ({ x0: o.x - o.hx, x1: o.x + o.hx, z0: o.z - o.hz, z1: o.z + o.hz });

export function carveRooms({ prims, solids, add, light, MAT, NEON, TILE, rng, districtOf, edge, hits, rim }) {
  const R = rng(5150), rooms = [], C = 12, grid = new Map(), key = (i, j) => i * 4096 + j;
  for (const p of prims) { if (p.y - p.hy > 3.6 || p.y + p.hy < 0.35) continue; const e = Math.max(p.hx, p.hz) > 60 ? 0 : p.yaw ? Math.hypot(p.hx, p.hz) : 0, ex = e || p.hx, ez = e || p.hz; if (ex > 60 || ez > 60) continue; for (let i = Math.floor((p.x - ex) / C); i <= Math.floor((p.x + ex) / C); i++) for (let j = Math.floor((p.z - ez) / C); j <= Math.floor((p.z + ez) / C); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(p); } }
  const near = (x0, x1, z0, z1) => { const s = new Set(); for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) for (const p of grid.get(key(i, j)) || []) s.add(p); return s; };
  const over = (p, n, y0, y1) => { const e = p.yaw ? Math.hypot(p.hx, p.hz) : 0; return p.x + (e || p.hx) > n.x0 && p.x - (e || p.hx) < n.x1 && p.z + (e || p.hz) > n.z0 && p.z - (e || p.hz) < n.z1 && p.y + p.hy > y0 && p.y - p.hy < y1; };
  const dead = new Set(), stores = prims.filter((p) => p.mat === MAT.STORE && !p.yaw && !p.type && p.y - p.hy < 0.3 && p.y + p.hy > TOP + 0.4), order = stores.map((p) => [R(), p]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), count = {};
  for (const b of order) for (let f = 0; f < 4 && !dead.has(b); f++) {
    const [nx, nz] = FN[f], tx = nz, tz = -nx, LH = nx ? b.hz : b.hx, DH = nx ? b.hx : b.hz; if (LH < W + 0.7 || DH * 2 < D + 1) continue; const fx = b.x + nx * b.hx, fz = b.z + nz * b.hz; if (rooms.some((q) => Math.hypot(q.x - fx, q.z - fz) < GAP)) break; if (Math.abs(fx) > rim - 5 || fz > rim - 5) continue; if (edge(fx + nx * 0.5, fz + nz * 0.5) > 6.5) continue;
    for (const c0 of [0, 0.35, -0.35, 0.7, -0.7]) {
      const o = c0 * (LH - W - 0.5), at = (a, d) => [fx + tx * (o + a) - nx * d, fz + tz * (o + a) - nz * d], zone = (a0, a1, d0, d1) => { const [p, q] = [at(a0, d0), at(a1, d1)]; return { x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]) }; };
      const niche = zone(-W - 0.15, W + 0.15, 0, D + 0.25), door = zone(-DOOR - 0.15, DOOR + 0.15, -2.6, 0.3), inner = zone(-W, W, 0.45, D); if (hits(niche.x0, niche.x1, niche.z0, niche.z1, -5, 5, 0.5) || hits(door.x0, door.x1, door.z0, door.z1, -5, 5, 0.3)) continue;
      let bad = false; for (const p of near(Math.min(niche.x0, door.x0), Math.max(niche.x1, door.x1), Math.min(niche.z0, door.z0), Math.max(niche.z1, door.z1))) { if (p === b) continue; if (over(p, door, 0.32, 2.6) || over(p, inner, 0.32, TOP + 0.05)) { bad = true; break; } } if (bad) continue;
      const hole = zone(-W - 0.15, W + 0.15, -2.6, D + 0.25), cover = solids.filter((s) => { const r = rect(s), e = s.yaw ? 2 : 0; return r.x1 + e > hole.x0 && r.x0 - e < hole.x1 && r.z1 + e > hole.z0 && r.z0 - e < hole.z1; }); if (cover.some((s) => s.yaw || s.up || (s.hx < 3 && s.hz < 3))) continue;
      // 挖洞：原本的方塊與碰撞都換成圍著房間的幾塊
      const q = districtOf(fx, fz), list = MIX[q] || MIX.neontown, n = (count[q] = (count[q] ?? -1) + 1), type = TYPES[list[n % list.length]], y1 = b.y + b.hy, y0 = b.y - b.hy, keep = { col: [b.r, b.g, b.b] };
      dead.add(b); for (const r of cutRect(rect(b), niche)) add((r.x0 + r.x1) / 2, b.y, (r.z0 + r.z1) / 2, (r.x1 - r.x0) / 2, b.hy, (r.z1 - r.z0) / 2, MAT.STORE, { ...keep, seed: b.seed }); add((niche.x0 + niche.x1) / 2, (TOP + 0.2 + y1) / 2, (niche.z0 + niche.z1) / 2, (niche.x1 - niche.x0) / 2, (y1 - TOP - 0.2) / 2, (niche.z1 - niche.z0) / 2, MAT.CONCRETE, keep);
      for (const s of cover) { const i = solids.indexOf(s), rs = cutRect(rect(s), hole); solids.splice(i, 1); for (const r of rs) solids.push({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2, top: 99 }); }
      const room = { type, f, nx, nz, x: at(0, D / 2)[0], z: at(0, D / 2)[1], ...{ x0: Math.min(niche.x0), x1: niche.x1, z0: niche.z0, z1: niche.z1 }, door: { x: at(0, -1)[0], z: at(0, -1)[1] }, out: Math.atan2(nx, nz), seats: [], vend: null, till: null };
      fit(room, { at, add, light, solids, MAT, NEON, TILE, R, nx, nz }); rooms.push(room); break;
    }
  }
  let n = 0; for (const p of prims) if (!dead.has(p)) prims[n++] = p; prims.length = n; return rooms;
}

const WOOD = -2, TILES = -3, PLAIN = -4; // MAT.CONCRETE 的 prm：室內乾燥的木板、磁磚、粉刷牆
const LOOK = {
  ramen: { g: 2.2, floor: [TILES, [0.16, 0.05, 0.04]], wall: [WOOD, [0.2, 0.11, 0.05]], lamp: 'warm', k: 7 }, konbini: { g: 0.75, floor: [TILES, [0.42, 0.44, 0.45]], wall: [PLAIN, [0.4, 0.42, 0.42]], lamp: 'white', k: 11 }, bar: { g: 2.6, floor: [WOOD, [0.09, 0.05, 0.035]], wall: [PLAIN, [0.05, 0.03, 0.06]], lamp: 'pink', k: 5 }, arcade: { g: 1.6, floor: [PLAIN, [0.05, 0.05, 0.08]], wall: [PLAIN, [0.04, 0.045, 0.09]], lamp: 'purple', k: 4.5 },
  boutique: { floor: [WOOD, [0.3, 0.24, 0.17]], wall: [PLAIN, [0.42, 0.38, 0.35]], lamp: 'warm', k: 8 }, tech: { g: 2.2, floor: [TILES, [0.1, 0.11, 0.12]], wall: [PLAIN, [0.08, 0.1, 0.12]], lamp: 'cyan', k: 6 }, clinic: { floor: [TILES, [0.38, 0.44, 0.43]], wall: [TILES, [0.36, 0.45, 0.43]], lamp: 'white', k: 10 }, laundry: { floor: [TILES, [0.22, 0.26, 0.3]], wall: [PLAIN, [0.2, 0.3, 0.36]], lamp: 'white', k: 9 },
};
/** 房間內部。座標：a 沿著店面、d 從店面往裡、y 高度 */
function fit(room, { at, add, light, solids, MAT, NEON, TILE, R, nx }) {
  const dry = (m, o) => (m === MAT.DARK || m === MAT.CLOTH || m === MAT.METAL ? { ...o, prm: -5 } : o); // 室內的東西不會淋濕
  const T = LOOK[room.type], lampC = NEON[T.lamp] || NEON.white, B = (a, y, d, ha, hy, hd, mat, o = {}) => { const [x, z] = at(a, d); return add(x, y, z, nx ? hd : ha, hy, nx ? ha : hd, mat, dry(mat, o)); }, C = (a, y, d, r, hy, mat, o = {}) => { const [x, z] = at(a, d); return add(x, y, z, r, hy, r, mat, { ...dry(mat, o), cyl: true }); }, solid = (a, d, ha, hd, top) => { const [x, z] = at(a, d); solids.push({ x, z, hx: nx ? hd : ha, hz: nx ? ha : hd, top }); };
  const dk = { col: [0.05, 0.05, 0.055] }, steel = { col: [0.3, 0.31, 0.32] }, inn = ([prm, col]) => ({ prm, col }), any = (l) => l[Math.floor(R() * l.length)], hue = () => { const h = R() * 6.283; return ((k, l) => [k * Math.cos(h) + l, k * Math.cos(h + 2.1) + l, k * Math.cos(h + 4.2) + l].map((v) => Math.max(0.015, v)))(R.range(0.02, 0.17), R.range(0.12, 0.34)); };
  const glow = (a, y, d, ha, hy, hd, c, em) => B(a, y, d, ha, hy, hd, MAT.NEON, { col: c, em }), pic = (a, y, d, ha, hy, tile, em = 2.6) => B(a, y, d, ha, hy, 0.03, MAT.SIGN, { prm: tile, em, col: [1, 1, 1] }), H = () => TILE.HORI + Math.floor(R() * 16), Ps = () => Math.floor(R() * 8) + 100;
  const lamp = (a, d, ha, hd, c = lampC, k = T.k) => { B(a, TOP - 0.03, d, ha, 0.03, hd, MAT.LAMP, { col: c, em: k }); const [x, z] = at(a, d); light([x, TOP - 0.1, z], [nx ? hd : ha, 0, 0], [0, 0, nx ? ha : hd], ((m) => { const l = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; return m.map((v) => v * k * (T.g || 1) * 5.5 / Math.max(l, 0.1)); })(c.map((v) => v * 0.65 + 0.35 * Math.max(...c))), { fog: 0 }); }; // 燈管看起來的亮度不變，照出來的光強得多
  const seat = (a, d, ya, food) => { const [x, z] = at(a, d), y = room.out + ya, fw = at(a, d); room.seats.push({ x, z, yaw: y, gaze: 0, fx: fw[0] + Math.sin(y) * 0.5, fz: fw[1] + Math.cos(y) * 0.5, food: !!food, cover: true }); };
  const stool = (a, d, food) => { C(a, 0.33, d, 0.045, 0.17, MAT.DARK, dk); C(a, 0.53, d, 0.185, 0.045, MAT.CLOTH, { col: [0.3, 0.04, 0.03] }); seat(a, d, Math.PI, food); };
  const till = (a, d, back) => { room.vend = { x: at(a, d + back)[0], z: at(a, d + back)[1], yaw: room.out }; room.till = { x: at(a, d - 0.75)[0], z: at(a, d - 0.75)[1] }; B(a + 0.45, 1.2, d, 0.2, 0.13, 0.05, MAT.DARK, dk); glow(a + 0.45, 1.2, d + 0.06, 0.17, 0.1, 0.005, NEON.cyan, 1.6); };
  const counter = (a, d, ha, hd, o, top = 1.05) => { B(a, top / 2 + 0.08, d, ha, top / 2 - 0.05, hd, MAT.CONCRETE, o); B(a, top + 0.05, d, ha + 0.06, 0.03, hd + 0.06, MAT.CONCRETE, { prm: PLAIN, col: [0.07, 0.065, 0.06] }); };
  const goods = (a, d, ha, y, cut = 0.17) => { for (let x = -ha + 0.12; x < ha - 0.05;) { const w = R.range(0.1, 0.24), h = R.range(0.07, cut); B(a + x + w / 2, y + h, d, w / 2 - 0.012, h, 0.1, MAT.CLOTH, { col: hue(), rt: false }); x += w; } };
  // 殼：地板、天花板、三面牆、門面
  B(0, 0.085, D / 2, W, 0.08, D / 2, MAT.CONCRETE, inn(T.floor)); B(0, TOP + 0.1, D / 2, W + 0.15, 0.1, D / 2 + 0.1, MAT.CONCRETE, { prm: PLAIN, col: [0.1, 0.1, 0.105] }); for (const s of [-1, 1]) B(s * (W + 0.07), TOP / 2 + 0.05, D / 2, 0.08, TOP / 2, D / 2 + 0.1, MAT.CONCRETE, inn(T.wall)); B(0, TOP / 2 + 0.05, D + 0.12, W + 0.1, TOP / 2, 0.12, MAT.CONCRETE, inn(T.wall));
  for (const s of [-1, 1]) { const m = (W + DOOR) / 2, h = (W - DOOR) / 2; B(s * m, 0.45, 0.14, h, 0.32, 0.12, MAT.METAL, { col: [0.07, 0.07, 0.08] }); B(s * m, 0.8, 0.14, h, 0.03, 0.17, MAT.DARK, steel); for (const k of [-1, 0, 1]) B(s * m + k * (h - 0.05), 2.05, 0.12, 0.045, 1.3, 0.05, MAT.DARK, dk); B(s * m, 2.75, 0.12, h, 0.025, 0.04, MAT.DARK, dk); solid(s * m, 0.05, h, 0.3, 3.4); }
  B(0, 3.0, 0.12, DOOR, 0.05, 0.06, MAT.DARK, dk); for (const s of [-1, 1]) glow(s * (DOOR + 0.06), 1.6, 0.0, 0.03, 1.4, 0.03, lampC, 5); glow(0, 3.02, 0.0, DOOR + 0.09, 0.03, 0.03, lampC, 5); B(0, 0.17, -0.5, DOOR, 0.012, 0.4, MAT.CLOTH, { col: [0.05, 0.05, 0.05] }); pic(0, 3.24, 0.06, 1.3, 0.16, H(), 4);
  lamp(-1.9, 2.6, 0.9, 0.14); lamp(1.9, 2.6, 0.9, 0.14); lamp(0, 5.9, 1.6, 0.14);
  ({
    ramen() {
      counter(-0.6, 5, 3.1, 0.35, { prm: WOOD, col: [0.24, 0.11, 0.045] }); for (let i = 0; i < 5; i++) { stool(-3.1 + i * 1.2, 4.25, true); if (R.chance(0.6)) { C(-3.1 + i * 1.2, 1.17, 4.95, 0.12, 0.05, MAT.CLOTH, { col: [0.5, 0.48, 0.44] }); } } till(1.8, 5, 0.9);
      B(-0.6, 0.55, 7.5, 3.4, 0.45, 0.4, MAT.DARK, steel); for (let i = 0; i < 4; i++) C(-3 + i * 1.3, 1.22, 7.5, 0.3, 0.2, MAT.DARK, steel); B(-0.6, 2.7, 7.4, 3.2, 0.18, 0.5, MAT.DARK, steel); glow(-0.6, 2.5, 7.2, 2.6, 0.02, 0.05, NEON.warm, 7);
      for (let i = 0; i < 5; i++) { C(-3.2 + i * 1.5, 2.75, 4.7, 0.2, 0.22, MAT.NEON, { col: [1, 0.12, 0.03], em: 2.4 }); C(-3.2 + i * 1.5, 3.0, 4.7, 0.09, 0.03, MAT.DARK, dk); } for (let i = 0; i < 6; i++) pic(-3.4 + i * 1.15, 2.05, 7.93, 0.42, 0.21, H(), 1.4);
      for (const d of [1.7, 3]) { B(3.4, 0.78, d, 0.55, 0.03, 0.38, MAT.CONCRETE, { prm: WOOD, col: [0.22, 0.1, 0.04] }); C(3.4, 0.45, d, 0.05, 0.32, MAT.DARK, dk); C(2.55, 0.53, d, 0.185, 0.045, MAT.CLOTH, { col: [0.3, 0.04, 0.03] }); C(2.55, 0.33, d, 0.045, 0.17, MAT.DARK, dk); }
    },
    konbini() {
      for (const a of [-2.2, 0.9]) for (const s of [-1, 1]) { const d = 4.3; B(a, 0.85, d, 0.03, 0.7, 1.7, MAT.DARK, steel); for (const y of [0.3, 0.75, 1.2]) { B(a + s * 0.2, y, d, 0.2, 0.015, 1.7, MAT.DARK, steel); for (let x = -1.6; x < 1.5;) { const w = R.range(0.12, 0.26), h = R.range(0.07, 0.17); B(a + s * 0.24, y + 0.015 + h, d + x + w / 2, 0.11, h, w / 2 - 0.012, MAT.CLOTH, { col: hue(), rt: false }); x += w; } } }
      for (let i = 0; i < 5; i++) { const a = -3.4 + i * 1.7; B(a, 1.2, 7.65, 0.82, 1.1, 0.32, MAT.DARK, { col: [0.2, 0.22, 0.23] }); B(a, 1.25, 7.31, 0.74, 0.95, 0.02, MAT.NEON, { prm: 2, col: any([NEON.cyan, NEON.white, NEON.green || NEON.cyan]), em: 2.6 }); } { const [x, z] = at(0, 7.1); light([x, 1.4, z], nx ? [0, 0, 3.6 * Math.sign(nx)] : [-3.6 * Math.sign(room.nz), 0, 0], [0, 0.9, 0], [7, 8, 8.4], { fog: 0 }); }
      counter(3.15, 1.9, 1, 0.32, { prm: PLAIN, col: [0.1, 0.32, 0.28] }); till(3, 1.9, 0.75); goods(2.7, 1.8, 0.35, 1.13, 0.1); pic(3.2, 2.5, 7.0 - 4.2, 0.9, 0.3, H(), 2.4); glow(0, 2.6, 7.6, 4.1, 0.1, 0.02, NEON.green || NEON.cyan, 4);
    },
    bar() {
      counter(-0.7, 5.3, 3.1, 0.35, { prm: WOOD, col: [0.1, 0.045, 0.03] }, 1.1); glow(-0.7, 0.3, 4.93, 3.05, 0.02, 0.01, NEON.pink, 6); for (let i = 0; i < 5; i++) stool(-3.2 + i * 1.2, 4.5, true); till(1.9, 5.3, 0.9);
      for (const y of [1.2, 1.7, 2.2]) { B(-0.7, y, 7.75, 3.1, 0.02, 0.16, MAT.DARK, steel); glow(-0.7, y - 0.03, 7.9, 3.1, 0.015, 0.01, any([NEON.pink, NEON.purple]), 5); for (let x = -3; x < 3; x += R.range(0.13, 0.24)) { const c = hue(); C(-0.7 + x, y + 0.16, 7.75, 0.035, 0.13, MAT.CLOTH, { col: c, rt: false }); C(-0.7 + x, y + 0.32, 7.75, 0.014, 0.045, MAT.CLOTH, { col: c, rt: false }); } }
      for (const d of [1.7, 3.3]) { B(3.95, 0.42, d, 0.28, 0.16, 0.62, MAT.CLOTH, { col: [0.2, 0.02, 0.05] }); B(4.15, 0.9, d, 0.08, 0.4, 0.62, MAT.CLOTH, { col: [0.2, 0.02, 0.05] }); C(3.1, 0.5, d, 0.04, 0.3, MAT.DARK, dk); C(3.1, 0.82, d, 0.36, 0.02, MAT.CONCRETE, { prm: PLAIN, col: [0.03, 0.03, 0.035] }); C(3.1, 0.92, d, 0.05, 0.06, MAT.NEON, { col: NEON.warm, em: 5 }); seat(3.85, d, nx ? (nx > 0 ? -1 : -1) * Math.PI / 2 : -Math.PI / 2, true); }
      pic(-3, 2.1, 0.45 + 7.4, 0.01, 0.01, H()); B(-4.18, 2, 3, 0.03, 0.75, 0.75, MAT.SIGN, { prm: Ps(), em: 2.6, col: [1, 1, 1] });
    },
    arcade() {
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const d = 1.7 + i * 1.15, a = s * 3.75; B(a, 0.85, d, 0.42, 0.7, 0.4, MAT.DARK, { col: hue().map((v) => v * 0.25) }); B(a, 1.8, d, 0.42, 0.22, 0.4, MAT.DARK, dk); B(a - s * 0.43, 1.33, d, 0.015, 0.24, 0.33, MAT.SIGN, { prm: any([Ps(), H()]), em: 3.2, col: [1, 1, 1] }); B(a - s * 0.43, 1.83, d, 0.012, 0.13, 0.36, MAT.NEON, { col: any([NEON.pink, NEON.cyan, NEON.yellow, NEON.purple]), em: 5 }); B(a - s * 0.55, 1.0, d, 0.14, 0.04, 0.36, MAT.DARK, dk); }
      for (const d of [3, 4.9]) { B(0, 0.5, d, 0.62, 0.35, 0.6, MAT.DARK, { col: [0.2, 0.03, 0.12] }); B(0, 1.9, d, 0.62, 0.06, 0.6, MAT.DARK, { col: [0.2, 0.03, 0.12] }); for (const u of [-1, 1]) for (const v of [-1, 1]) B(u * 0.59, 1.35, d + v * 0.57, 0.03, 0.5, 0.03, MAT.DARK, steel); for (let i = 0; i < 9; i++) C(R.range(-0.45, 0.45), 0.94, d + R.range(-0.42, 0.42), 0.1, 0.09, MAT.CLOTH, { col: hue(), rt: false }); glow(0, 1.83, d, 0.5, 0.015, 0.48, NEON.pink, 5); }
      counter(0, 7, 1.5, 0.3, { prm: PLAIN, col: [0.08, 0.03, 0.12] }); till(0, 7, 0.65); pic(0, 2.5, 7.93, 2, 0.5, H(), 4); for (const s of [-1, 1]) glow(s * 4.2, 2.6, 4, 0.01, 0.03, 3.6, s > 0 ? NEON.cyan : NEON.pink, 7);
    },
    boutique() {
      for (const s of [-1, 1]) { B(s * 3.95, 1.75, 3.6, 0.03, 0.02, 1.9, MAT.DARK, steel); for (let i = 0; i < 17; i++) B(s * 3.95, 1.25, 1.85 + i * 0.22, 0.24, R.range(0.36, 0.5), 0.035, MAT.CLOTH, { col: hue().map((v) => v * 0.6), rt: i % 3 === 0 }); B(s * 4.0, 2.2, 3.6, 0.22, 0.02, 1.9, MAT.CONCRETE, { prm: WOOD, col: [0.3, 0.2, 0.12] }); for (let i = 0; i < 6; i++) B(s * 4, 2.33, 2 + i * 0.62, 0.15, 0.1, 0.2, MAT.CLOTH, { col: hue().map((v) => v * 0.7) }); }
      B(0, 0.45, 3.5, 0.95, 0.36, 0.55, MAT.CONCRETE, { prm: PLAIN, col: [0.5, 0.46, 0.42] }); for (let i = 0; i < 6; i++) B(-0.7 + (i % 3) * 0.7, 0.86, 3.25 + Math.floor(i / 3) * 0.5, 0.24, 0.05, 0.17, MAT.CLOTH, { col: hue().map((v) => v * 0.7) });
      counter(-1.2, 6.4, 1.3, 0.32, { prm: WOOD, col: [0.3, 0.19, 0.1] }); till(-1.2, 6.4, 0.75); for (const a of [1.6, 3.2]) { B(a, 1.4, 7.6, 0.06, 1.25, 0.35, MAT.CONCRETE, { prm: WOOD, col: [0.25, 0.16, 0.09] }); } B(2.4, 1.3, 7.3, 0.72, 1.05, 0.02, MAT.CLOTH, { col: [0.3, 0.03, 0.05] }); pic(-1.2, 2.4, 7.93, 1.2, 0.3, H(), 3); glow(-1.2, 2.05, 7.95, 1.4, 0.015, 0.01, NEON.warm, 6);
    },
    tech() {
      for (let i = 0; i < 4; i++) for (const y of [1.5, 2.35]) pic(-3.1 + i * 1.35, y, 7.93, 0.6, 0.36, any([H(), TILE.LAND + Math.floor(R() * 4)]), 2.4);
      counter(-0.8, 5.6, 2.8, 0.34, { prm: PLAIN, col: [0.07, 0.09, 0.1] }); glow(-0.8, 0.95, 5.24, 2.7, 0.015, 0.01, NEON.cyan, 7); till(1.2, 5.6, 0.85); for (let i = 0; i < 7; i++) B(-3.2 + i * 0.5, 1.18, 5.6 + R.range(-0.12, 0.12), R.range(0.06, 0.15), R.range(0.03, 0.08), R.range(0.06, 0.13), MAT.DARK, { col: hue().map((v) => v * 0.3) });
      for (const s of [-1, 1]) { for (const y of [0.55, 1.1, 1.65, 2.2]) { B(s * 4.05, y, 3, 0.2, 0.015, 1.9, MAT.DARK, steel); for (let x = -1.75; x < 1.6;) { const w = R.range(0.16, 0.42), h = R.range(0.07, 0.2); B(s * 4.05, y + 0.015 + h, 3 + x + w / 2, 0.15, h, w / 2 - 0.02, MAT.DARK, { col: hue().map((v) => v * 0.35), rt: false }); if (R.chance(0.35)) B(s * 3.89, y + 0.05 + h * 0.6, 3 + x + w / 2, 0.006, 0.012, 0.03, MAT.NEON, { col: any([NEON.cyan, NEON.green || NEON.cyan, NEON.red]), em: 6, rt: false }); x += w + 0.03; } } }
      B(0.2, 0.55, 2.9, 0.75, 0.45, 0.42, MAT.CONCRETE, { prm: PLAIN, col: [0.06, 0.07, 0.08] }); C(0.2, 1.35, 2.9, 0.18, 0.3, MAT.NEON, { col: NEON.cyan, em: 1.8 });
    },
    clinic() {
      counter(2.6, 2.6, 1.2, 0.3, { prm: PLAIN, col: [0.42, 0.5, 0.48] }); till(2.6, 2.6, 0.75); B(-1.8, 0.62, 5.7, 0.42, 0.1, 1, MAT.CLOTH, { col: [0.25, 0.45, 0.42] }); C(-1.8, 0.35, 5.7, 0.16, 0.18, MAT.DARK, steel); B(-1.8, 0.86, 6.55, 0.36, 0.2, 0.09, MAT.CLOTH, { col: [0.25, 0.45, 0.42] }); C(-0.9, 1.5, 6.3, 0.03, 1.35, MAT.DARK, steel); C(-1.5, 2.45, 5.7, 0.32, 0.05, MAT.LAMP, { col: NEON.white, em: 14 });
      B(-3.9, 1.1, 5.4, 0.28, 0.95, 1.5, MAT.DARK, { col: [0.4, 0.44, 0.44] }); for (let i = 0; i < 4; i++) B(-3.61, 1.55, 4.3 + i * 0.72, 0.012, 0.35, 0.3, MAT.NEON, { col: [0.5, 1, 0.9], em: 1.1 }); B(0.5, 1.35, 6, 0.02, 1.1, 1.7, MAT.CLOTH, { col: [0.3, 0.45, 0.42] }); pic(-1.8, 2.1, 7.93, 0.8, 0.45, H(), 2); glow(3, 2.3, 7.95, 0.12, 0.4, 0.02, NEON.green || NEON.cyan, 8); glow(3, 2.3, 7.95, 0.4, 0.12, 0.02, NEON.green || NEON.cyan, 8);
      for (const d of [1.5, 2.3, 3.1]) { B(-3.95, 0.5, d, 0.24, 0.04, 0.3, MAT.CLOTH, { col: [0.1, 0.3, 0.3] }); B(-3.95, 0.3, d, 0.03, 0.18, 0.03, MAT.DARK, steel); seat(-3.85, d, Math.PI / 2, false); }
    },
    laundry() {
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const d = 1.5 + i * 1.02, a = s * 3.9; for (const y of [0.65, 1.68]) { B(a, y, d, 0.36, 0.49, 0.47, MAT.DARK, { col: [0.42, 0.44, 0.46] }); B(a - s * 0.37, y - 0.03, d, 0.015, 0.29, 0.29, MAT.DARK, steel); B(a - s * 0.39, y - 0.03, d, 0.008, 0.22, 0.22, MAT.NEON, { col: R.chance(0.45) ? [0.25, 0.6, 1] : [0.02, 0.03, 0.05], em: 1.3 }); B(a - s * 0.37, y + 0.38, d + 0.2, 0.01, 0.03, 0.12, MAT.NEON, { col: any([NEON.cyan, NEON.red, NEON.yellow]), em: 3, rt: false }); } }
      B(0, 0.52, 3.6, 0.28, 0.04, 1.4, MAT.CONCRETE, { prm: WOOD, col: [0.3, 0.17, 0.08] }); for (const v of [-1, 1]) B(0, 0.33, 3.6 + v * 1.1, 0.2, 0.17, 0.04, MAT.DARK, steel); for (const v of [-0.8, 0.5]) seat(0, 3.6 + v, Math.PI / 2, false); counter(0, 6.9, 1.3, 0.3, { prm: PLAIN, col: [0.12, 0.25, 0.32] }); till(0, 6.9, 0.65); pic(0, 2.5, 7.93, 1.7, 0.42, H(), 3); for (let i = 0; i < 4; i++) B(-0.8 + i * 0.36, 1.2, 6.9, 0.14, 0.08, 0.16, MAT.CLOTH, { col: hue() });
    },
  })[room.type]();
}
/** 人（或鏡頭）在哪一間店裡 */
export const roomAt = (rooms, x, z, pad = 0) => rooms.find((r) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad) || null;
