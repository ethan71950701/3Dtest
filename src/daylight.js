// 日夜：時刻、太陽、天空光、霧色與調光。夜晚時所有係數剛好是 1 或 0，畫面與沒有這個檔案時相同。
// 太陽陰影有兩份：畫面上直接看到的面射光線；霧、反射與反彈光查「陰影高度圖」（每個位置多高以下曬不到太陽），太陽移動時才重算。
import * as THREE from 'three';
import { EXT, MAT } from './city.js';
import { VOL } from './lighting.js';

const SZ = 1024, SPAN = EXT * 2, TX = SPAN / SZ, NIGHT = [0.072, 0.036, 0.062];
export const TODS = ['自動變化', '清晨', '白天', '黃昏', '夜晚'];
const FIX = [null, [6.7, 6.4, 7.4], [14.4, 13, 16], [17.75, 17.4, 18.2], [21.73, 20.5, 28.5]]; // 固定時段：太陽停在哪、時鐘走的範圍
const RISE = 5.5, SET = 18.6, PACE = 1 / 60; // 日出、日落；自動時真實一秒等於遊戲一分鐘，一天 24 分鐘
// 時刻、day 天空混入量、sun 直射光、amb 天空光、zen 天頂、hor 地平線、fog 霧色、lit（路燈與招牌打出的光、窗戶、招牌本身）、exp 曝光、den 霧的濃度倍率
const K = [
  { t: 4.6, day: 0, sun: [0, 0, 0], amb: [0, 0, 0], zen: [0.010, 0.015, 0.031], hor: [0.092, 0.038, 0.064], fog: NIGHT, lit: [1, 1, 1], exp: 1.38, den: 1 },
  { t: 5.6, day: 1, sun: [0, 0, 0], amb: [0.13, 0.14, 0.2], zen: [0.05, 0.08, 0.17], hor: [0.42, 0.26, 0.27], fog: [0.17, 0.13, 0.17], lit: [0.7, 0.8, 0.85], exp: 1.35, den: 1 },
  { t: 6.7, day: 1, sun: [9.5, 5.9, 3.6], amb: [0.62, 0.68, 0.82], zen: [0.16, 0.27, 0.47], hor: [0.92, 0.68, 0.58], fog: [0.4, 0.35, 0.36], lit: [0.25, 0.3, 0.6], exp: 1.35, den: 0.9 },
  { t: 9, day: 1, sun: [9.4, 7.5, 5.3], amb: [1.45, 1.52, 1.6], zen: [0.13, 0.27, 0.46], hor: [0.86, 0.8, 0.68], fog: [0.35, 0.33, 0.285], lit: [0.1, 0.1, 0.4], exp: 1.32, den: 0.6 },
  { t: 15.2, day: 1, sun: [10.4, 8, 5.2], amb: [1.45, 1.48, 1.5], zen: [0.13, 0.29, 0.48], hor: [0.98, 0.84, 0.62], fog: [0.38, 0.32, 0.235], lit: [0.1, 0.1, 0.4], exp: 1.32, den: 0.6 },
  { t: 17.1, day: 1, sun: [12, 6.9, 3.2], amb: [0.75, 0.68, 0.7], zen: [0.15, 0.24, 0.42], hor: [1.25, 0.74, 0.4], fog: [0.46, 0.31, 0.22], lit: [0.25, 0.3, 0.55], exp: 1.3, den: 0.85 },
  { t: 18.1, day: 1, sun: [10, 3.8, 1.2], amb: [0.4, 0.34, 0.46], zen: [0.06, 0.085, 0.22], hor: [1.05, 0.38, 0.19], fog: [0.32, 0.155, 0.135], lit: [0.7, 0.75, 0.85], exp: 1.35, den: 0.95 },
  { t: 18.8, day: 1, sun: [0, 0, 0], amb: [0.1, 0.09, 0.15], zen: [0.03, 0.042, 0.1], hor: [0.38, 0.13, 0.13], fog: [0.14, 0.07, 0.09], lit: [1, 1, 1], exp: 1.36, den: 1 },
  { t: 19.8, day: 0, sun: [0, 0, 0], amb: [0, 0, 0], zen: [0.010, 0.015, 0.031], hor: [0.092, 0.038, 0.064], fog: NIGHT, lit: [1, 1, 1], exp: 1.38, den: 1 },
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t), lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const at = (h) => { if (h <= K[0].t || h >= K[K.length - 1].t) return K[0]; let i = 0; while (h > K[i + 1].t) i++; const a = K[i], b = K[i + 1], u = (h - a.t) / (b.t - a.t), t = u * u * (3 - 2 * u), o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; };
const gray = (c, k, t) => { const l = lum(c) * k; return mix(c, [l * 0.9, l * 1.0, l * 1.1], t); };

/** 由城市方塊畫出高度圖。A：所有大型量體；B：只算從地面一路實心疊上去的，用來確定「一定曬不到」 */
export function heights(prims) {
  const A = new Float32Array(SZ * SZ), B = new Float32Array(SZ * SZ), skip = new Set([MAT.SIGN, MAT.NEON, MAT.LAMP, MAT.SIGNAL, MAT.ROAD]);
  const L = prims.filter((p) => p.type < 1.5 && !skip.has(p.mat) && p.y + p.hy > 2.5 && Math.max(p.hx, p.hz) > 1.2).sort((a, b) => a.y - a.hy - b.y + b.hy);
  for (const p of L) {
    const top = p.y + p.hy, bot = p.y - p.hy, c = Math.cos(p.yaw), s = Math.sin(p.yaw), cyl = p.type === 1, hx = Math.max(p.hx, TX * 0.55), hz = cyl ? hx : Math.max(p.hz, TX * 0.55), ex = cyl ? hx : Math.abs(c) * hx + Math.abs(s) * hz, ez = cyl ? hx : Math.abs(s) * hx + Math.abs(c) * hz, tall = p.hy > 6;
    const i0 = Math.max(0, Math.ceil((p.x - ex + EXT) / TX - 0.5)), i1 = Math.min(SZ - 1, Math.floor((p.x + ex + EXT) / TX - 0.5)), j0 = Math.max(0, Math.ceil((p.z - ez + EXT) / TX - 0.5)), j1 = Math.min(SZ - 1, Math.floor((p.z + ez + EXT) / TX - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * TX - EXT - p.x, dz = (j + 0.5) * TX - EXT - p.z, x = c * dx - s * dz, z = s * dx + c * dz; if (cyl ? x * x + z * z > hx * hx : Math.abs(x) > hx || Math.abs(z) > hz) continue;
      const o = j * SZ + i; if (top > A[o] && (tall || bot <= A[o] + 1)) A[o] = top; if (top > B[o] && bot <= B[o] + 1 && (cyl || Math.abs(x) <= p.hx && Math.abs(z) <= p.hz)) B[o] = top;
    }
  }
  return { A, B };
}
/** 每個體積格看得到多少天空（0..1）：往八個方向找最高的遮擋仰角 */
export function openness({ A }) {
  const [X, Y, Z] = VOL, out = new Float32Array(X * Y * Z), D = [7, 15, 28, 48, 80, 135], ys = []; for (let y = 0; y < Y; y++) ys.push(((y + 0.5) / Y) ** 2 * 240);
  const dir = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; dir.push(D.map((d) => [Math.round(Math.cos(a) * d / TX), Math.round(Math.sin(a) * d / TX), 1 / (d * d), d])); }
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
    const cx = Math.floor((x + 0.5) / X * SZ), cz = Math.floor((z + 0.5) / Z * SZ), H = [];
    for (const q of dir) { const h = []; for (const [i, j, w] of q) { const u = cx + i, v = cz + j; h.push(u < 0 || v < 0 || u >= SZ || v >= SZ ? 0 : A[v * SZ + u], w); } H.push(h); }
    for (let y = 0; y < Y; y++) { let s = 0; for (const h of H) { let m = 0; for (let k = 0; k < h.length; k += 2) { const e = h[k] - ys[y]; if (e > 0) { const q = e * e * h[k + 1]; if (q > m) m = q; } } s += 1 - Math.sqrt(m / (1 + m)); } out[(z * Y + y) * X + x] = s / 8; }
  }
  return out;
}
/** 整天都亮著的燈：地底、店裡。其他的燈白天會關掉大半 */
export const always = (l, rooms) => l.c[1] < -1 || (l.fog === 0 && l.c[1] < 4 && rooms.some((r) => l.c[0] > r.x0 && l.c[0] < r.x1 && l.c[2] > r.z0 && l.c[2] < r.z1));

export class Daylight {
  constructor(E, map) {
    const d = new Uint16Array(SZ * SZ * 4), H = THREE.DataUtils.toHalfFloat; for (let i = 0; i < SZ * SZ; i++) { d[i * 4] = H(map.A[i]); d[i * 4 + 1] = H(map.B[i]); }
    const t = this.src = new THREE.DataTexture(d, SZ, SZ, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.E = E; this.T = null; this.pub = 0; this.job = -1; this.dir = new THREE.Vector3(0, 1, 0); this.baked = new THREE.Vector3(); this.mode = 0; this.hour = FIX[4][0]; this.tick = FIX[4][0]; this.under = 0; this.head = 1; E.U.tC1.value = t;
  }
  /** 0 自動、1 清晨、2 白天、3 黃昏、4 夜晚 */
  set(m) { this.mode = m; if (m) { this.hour = FIX[m][0]; this.tick = FIX[m][0]; } this.E.reset = 1; }
  /** 時間直接跳到某個時刻（休息用），只在自動變化時有意義 */
  skip(h) { this.hour = this.tick = h; this.E.reset = 1; }
  step(dt) { // 固定時段時太陽不動，只有時鐘在範圍內慢慢走
    if (!this.mode) { this.hour = (this.hour + dt * PACE) % 24; this.tick = this.hour; return; }
    const [, a, b] = FIX[this.mode]; this.tick += dt * PACE / 10; if (this.tick > b) this.tick = a;
  }
  clock() { const m = Math.floor((this.tick % 24) * 60 + 0.5); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  /** 每幀畫之前呼叫。o：{ rain, wet, fog 天氣給的霧濃度, gloom 陰沉程度 0..1, under 頭上有遮蔽 } */
  apply(dt, o) {
    const U = this.E.U, q = at(this.hour), r = o.rain, f = q.day; this.under += ((o.under ? 1 : 0) - this.under) * Math.min(1, dt * 2.2); if (this.E.reset) this.under = o.under ? 1 : 0;
    this.head = 1 - 0.72 * (1 - q.lit[0]) / 0.9 * (1 - this.under) * (1 - 0.6 * r);
    // 太陽從東（+x）升起、偏南（+z）越過、西邊落下；角度壓低，街上才有長影子
    const u = (this.hour - RISE) / (SET - RISE), a = 0.32 + u * (Math.PI - 0.62), e = u > 0 && u < 1 ? 0.92 * Math.sin(Math.PI * u) ** 0.85 : 0; this.dir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const clear = (1 - r) * (o.wet && !r ? 0.88 : 1), sun = q.sun.map((v) => v * clear * Math.min(1, e / 0.05)), on = sun[0] > 0.02;
    U.uSun.value.set(this.dir.x, this.dir.y, this.dir.z, on ? 1 : 0); U.uSunC.value.set(...(on ? sun : [0, 0, 0]));
    const cl = r * f, amb = gray(q.amb, 0.95, cl), hor = gray(q.hor, 0.68, cl), zen = gray(q.zen, 1, cl), fog = gray(q.fog, 0.62, cl), L = q.lit.map((v, i) => v + (1 - v) * [0.18, 0.3, 0.3][i] * r);
    /* 豪雨濃霧：天空、環境光、霧都壓暗偏青灰；車燈和招牌不壓，紅尾燈才跳得出來。只改參數，不動著色器 */
    const gm = o.gloom || 0; if (gm) { const tint = [1 - 0.34 * gm, 1 - 0.16 * gm, 1 - 0.13 * gm]; for (const c of [amb, hor, zen, fog]) c.forEach((v, i) => { c[i] = v * tint[i]; }); hor.forEach((v, i) => { hor[i] = v * (1 + 0.6 * gm * f); fog[i] = mix(fog[i], hor[i] * 0.8, gm * f); }); /* 白天：霧是亮灰色，遠處的樓融進天空 */ }
    U.uAmb.value.set(...amb); U.uSkyH.value.set(...hor); U.uSkyZ.value.set(...zen); U.uSkyC.value.set(...hor.map((v, i) => v * 0.95 + zen[i] * 0.3)); U.uFogCol.value.set(...fog); U.uLit.value.set(L[0], L[1], L[2], f); U.uFog.value = o.fog * q.den;
    const g = f * (1 - 0.6 * this.under); U.uGr.value = g * (1 - 0.6 * r); U.uExp.value = (q.exp + (1.38 - q.exp) * Math.max(this.under, r * 0.35)) * (1 - 0.1 * gm * (1 - this.under)); U.uBl.value = 1.5 * Math.min(1, lum(q.sun) / 9) * (1 - this.under);
  }
  /** 太陽移動夠多才重算陰影高度圖；平常一幀做一步，分攤在十幾幀裡 */
  bake(force) {
    const E = this.E, U = E.U; if (!U.uSun.value.w) return;
    if (!this.T) { const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.T = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(SZ, SZ, o)); force = true; }
    if (this.job < 0) { if (this.baked.angleTo(this.dir) < 0.004) return; this.baked.copy(this.dir); this.job = 0; }
    else if (force) { this.baked.copy(this.dir); this.job = 0; }
    const free = [0, 1, 2].filter((i) => i !== this.pub), c = this.baked, h = Math.hypot(c.x, c.z), drop = TX * c.y / h;
    do { const n = this.job, st = n ? 1 << (n - 1) : 1.5, out = this.T[free[n & 1]]; U.uSh.value.set(c.x / h * st / SZ, c.z / h * st / SZ, drop * st, n ? 0 : 1); U.tC1.value = n ? this.T[free[1 - (n & 1)]].texture : this.src; E.pass(E.M.sunh, out); if (n === 10) { this.pub = free[0]; U.tSun.value = out.texture; this.job = -1; break; } this.job++; } while (force);
  }
}
