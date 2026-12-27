// 路面導航線：把路線貼在地上，顏色提示速度（青 = 照跑，黃 = 收油，紅 = 該煞車）
import * as THREE from 'three';
import { groundY } from './vehicles.js';
import { detour } from './ways.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const N = 96, LEN = 170, OFF = 4.2; // 取樣數、可見長度、離中線距離（靠右行駛）
export const CORNER_V = 15; // 路口建議速度 m/s

const VERT = /* glsl */ `precision highp float; in vec3 position; in vec4 aux; uniform mat4 uVPj; out vec3 vW; out vec4 vA; void main(){ vW=position; vA=aux; gl_Position=uVPj*vec4(position,1.); }`;
const FRAG = (LIN) => /* glsl */ `precision highp float; precision highp sampler2D; in vec3 vW; in vec4 vA; out vec4 o; uniform sampler2D gDepth; uniform vec3 uCam; uniform float uNear,uFar,uTime; ${LIN}
void main(){ float zf=LZ(gl_FragCoord.z),dz=LZ(texelFetch(gDepth,ivec2(gl_FragCoord.xy),0).r)-zf; if(dz<-.05-zf*.01||vA.w<.004) discard; // vA = 橫向 -1..1、離終點距離、煞車程度、透明度
  float u=abs(vA.x), d=length(uCam-vW), ph=(vA.y-u*1.15)/3.4+uTime*.55, f=fract(ph), w=fwidth(ph)*1.2+1e-3, fu=fwidth(vA.x)+1e-3;
  float ch=smoothstep(0.,w,f)*smoothstep(.46+w,.46,f), far=smoothstep(.25,.9,w); ch=mix(ch,.46,far);
  float body=smoothstep(1.,1.-fu*1.5,u), rail=smoothstep(.80-fu,.86,u)*body; float a=body*(.14+ch*.95*(1.-.3*u))+rail*.55;
  vec3 c=vA.z<.5?mix(vec3(.03,.72,.95),vec3(1.,.72,.03),smoothstep(.12,.5,vA.z)):mix(vec3(1.,.72,.03),vec3(1.,.05,.13),smoothstep(.5,.88,vA.z));
  float w2=1.+.9*smoothstep(25.,110.,d); o=vec4(c*a*vA.w*w2*exp(-d*.003)*1.25,min(.6,a*vA.w*.4)); }`;

/** 中線折線（全部沿路網正交）→ 靠右偏移、彎角倒圓。回傳 {pts:[[x,z]…], corners:[沿線距離…], len} */
export function lanePath(line) {
  const L = []; for (const p of line) { const n = L.length, a = L[n - 1], b = L[n - 2]; if (a && Math.hypot(a.x - p.x, a.z - p.z) < 1) continue; if (b) { const ux = a.x - b.x, uz = a.z - b.z, vx = p.x - a.x, vz = p.z - a.z; if (Math.abs(ux * vz - uz * vx) < 1e-2 * Math.hypot(ux, uz) * Math.hypot(vx, vz) && ux * vx + uz * vz > 0 && !p.w && !a.w) { L[n - 1] = p; continue; } } L.push(p); }
  if (L.length < 2) return null; const dir = [], ln = []; for (let i = 1; i < L.length; i++) { const dx = L[i].x - L[i - 1].x, dz = L[i].z - L[i - 1].z, l = Math.hypot(dx, dz); dir.push([dx / l, dz / l]); ln.push(l); }
  const kind = (a, b, dot, i) => ({ side: b[0] * a[1] - b[1] * a[0] > 0 ? 1 : -1, k: dot < -0.5 ? 'u' : L[i].w && !L[i - 1].w ? 'ramp' : dot > 0.5 ? 'slight' : 'turn' }); // side：1 左、-1 右
  const out = [], turn = [], R = (d) => [-d[1] * OFF, d[0] * OFF], skip = new Set(L.map((p) => p.w).filter(Boolean)), put = (x, z, t, w, y) => { if (w) out.push([x, z, w, y]); else out.push(detour(x, z, skip)); turn.push(t); }; let wid = null; { const r = R(dir[0]); put(L[0].x + r[0], L[0].z + r[1], 0); }
  for (let i = 1; i < L.length - 1; i++) {
    wid = L[i].w; if (wid && L[i - 1].w && L[i + 1].w) { const a = dir[i - 1], b = dir[i], m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m) || 1; put(L[i].x - m[1] / l * 3, L[i].z + m[0] / l * 3, 0, wid, L[i].y); continue; }
    const a = dir[i - 1], b = dir[i], ra = R(a), rb = R(b), dot = a[0] * b[0] + a[1] * b[1]; if (dot < -0.5) { put(L[i].x + ra[0], L[i].z + ra[1], kind(a, b, dot, i)); put(L[i].x + rb[0], L[i].z + rb[1], 0); continue; } // 迴轉
    const right = a[0] * rb[0] + a[1] * rb[1] < 0, r = Math.min(right ? 8 : 12, ln[i - 1] * 0.45, ln[i] * 0.45), x = L[i].x + ra[0] + rb[0], z = L[i].z + ra[1] + rb[1], p = [x - a[0] * r, z - a[1] * r], q = [x + b[0] * r, z + b[1] * r];
    for (let k = 0; k <= 6; k++) { const t = k / 6, s = 1 - t; put(s * s * p[0] + 2 * s * t * x + t * t * q[0], s * s * p[1] + 2 * s * t * z + t * t * q[1], k === 3 && dot < 0.94 ? kind(a, b, dot, i) : 0, wid, L[i].y); }
  }
  { const d = dir[dir.length - 1], r = R(d), e = L[L.length - 1]; put(e.x + r[0], e.z + r[1], 0); }
  for (let i = out.length - 1; i > 0; i--) { // 長直線中間經過匝道口的缺口與箭頭牆：每 6 公尺看一次，要繞的地方補上轉折點
    const a = out[i - 1], b = out[i]; if (a[2] || b[2]) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / 6), add = []; let was = null; for (let k = 1; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, q = detour(x, z, skip), off = Math.abs(q[0] - x) + Math.abs(q[1] - z) > 0.05; if (off) { if (was) add.push(was); add.push([q[0], q[1]]); was = null; } else { if (add.length && !was && add[add.length - 1].off !== 0) add.push(Object.assign([x, z], { off: 0 })); was = [x, z]; } }
    if (add.length) { out.splice(i, 0, ...add); turn.splice(i, 0, ...add.map(() => 0)); }
  }
  const cum = [0], corners = [], turns = []; for (let i = 1; i < out.length; i++) cum.push(cum[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])); turn.forEach((t, i) => { if (t) { corners.push(cum[i]); turns.push({ s: cum[i], ...t }); } }); return { pts: out, cum, corners, turns, len: cum[cum.length - 1] };
}
/** 螺旋坡道上下幾圈的平面位置重疊：高度差超過一公尺就當作離得遠，不會抓到別層 */
const floor = (a, b, k, pl) => { const p = a[3] ?? b[3] ?? 0, q = b[3] ?? a[3] ?? 0; return Math.max(0, Math.abs(p + (q - p) * k - (pl.y || 0)) - 1) * 8; };
const at = (P, s) => { const c = P.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const k = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1), a = P.pts[i - 1], b = P.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / l, (b[1] - a[1]) / l, a[2] || b[2], (a[3] ?? b[3] ?? 0) + ((b[3] ?? a[3] ?? 0) - (a[3] ?? b[3] ?? 0)) * k]; };
/** 車速 v 在離彎 d 公尺處要煞多兇：0 沒事，1 該重煞 */
export const brakeHint = (v, d) => (d < -6 ? 0 : clamp((v / Math.sqrt(CORNER_V * CORNER_V + 2 * 15 * Math.max(0, d)) - 0.86) / 0.42, 0, 1));

/** 語音導航式的提示：回傳接下來兩個彎 [{ d 還有幾公尺, side, k, x, z }]，沒有路線時是空的 */
export class Guide {
  next(pl, line) {
    if (!line || line.length < 2) { this.key = null; return []; } if (this.key !== line) { this.key = line; this.path = lanePath(line); } const P = this.path; if (!P) return []; let best = 1e9, s0 = 0;
    for (let i = 1; i < P.pts.length; i++) { const a = P.pts[i - 1], b = P.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, u = clamp(((pl.x - a[0]) * dx + (pl.z - a[1]) * dz) / l, 0, l), d = Math.hypot(a[0] + dx * u / l - pl.x, a[1] + dz * u / l - pl.z) + P.cum[i] * 1e-4 + floor(a, b, u / l, pl); if (d < best) { best = d; s0 = P.cum[i - 1] + u; } }
    if (best > 45) return []; const o = []; for (const t of P.turns) { if (t.s < s0 - 1) continue; const q = at(P, t.s); o.push({ d: t.s - s0, side: t.side, k: t.k, x: q[0], z: q[1], id: t }); if (o.length > 1) break; } return o;
  }
}
export class NavLine {
  constructor(E, mat, lin) {
    this.mode = 2; this.key = null; this.path = null; this.show = 0; const g = this.g = new THREE.BufferGeometry(), ix = []; this.pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3); this.aux = new THREE.BufferAttribute(new Float32Array(N * 8), 4); for (const a of [this.pos, this.aux]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aux', this.aux); for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    this.m = new THREE.Mesh(g, mat(VERT, FRAG(lin), { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = -4; E.ts.add(this.m);
  }
  /** line：game.nav（中線折線，換目標才會換新陣列） */
  update(dt, pl, line) {
    if (!this.mode || !line || line.length < 2) { this.m.visible = false; this.key = null; this.show = 0; return; } if (this.key !== line) { this.key = line; this.path = lanePath(line); } const P = this.path; if (!P) { this.m.visible = false; return; }
    let best = 1e9, s0 = 0; for (let i = 1; i < P.pts.length; i++) { const a = P.pts[i - 1], b = P.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, u = clamp(((pl.x - a[0]) * dx + (pl.z - a[1]) * dz) / l, 0, l), d = Math.hypot(a[0] + dx * u / l - pl.x, a[1] + dz * u / l - pl.z) + P.cum[i] * 1e-4 + floor(a, b, u / l, pl); if (d < best) { best = d; s0 = P.cum[i - 1] + u; } }
    this.show = Math.min(1, this.show + dt * 2.5); const o = at(P, s0); let ex = pl.x - o[0], ez = pl.z - o[1]; { const l = Math.hypot(ex, ez), k = l > 9 ? 9 / l : 1; ex *= k; ez *= k; } // 從車子目前位置平滑接到車道上
    const v = Math.max(0, pl.speed), from = 4.6, end = Math.min(P.len, s0 + LEN), step = Math.max(0.01, (end - s0 - from) / (N - 1)), p = this.pos.array, q = this.aux.array;
    for (let i = 0; i < N; i++) {
      const s = Math.min(P.len, s0 + from + i * step), c = at(P, s), w = 1 - smooth(3, 34, s - s0), x = c[0] + ex * w, z = c[1] + ez * w; let nx = -c[3], nz = c[2]; if (w > 0 && w < 1) { const g = -(6 * ((s - s0 - 3) / 31) * (1 - (s - s0 - 3) / 31)) / 31, tx = c[2] + ex * g, tz = c[3] + ez * g, l = Math.hypot(tx, tz) || 1; nx = -tz / l; nz = tx / l; }
      const hw = 0.95 + 0.5 * smooth(30, 130, s - s0); let near = 1e9, hint = 0; for (const k of P.corners) { const d = k - s; if (d > -8) { near = Math.min(near, Math.abs(d)); if (d > -6) hint = Math.max(hint, brakeHint(v, d)); } else near = Math.min(near, -d * 2.4); }
      let a = this.show * smooth(0, 5, s - s0 - from) * smooth(LEN, LEN * 0.6, s - s0) * smooth(0, 6, P.len - s); if (this.mode === 1) a *= Math.max(smooth(75, 45, near), smooth(0.05, 0.3, hint));
      for (let e = 0; e < 2; e++) { const k = e ? 1 : -1, j = i * 2 + e, X = x + nx * k * hw, Z = z + nz * k * hw; p[j * 3] = X; p[j * 3 + 1] = (c[4] ? c[5] : groundY(X, Z)) + 0.05; p[j * 3 + 2] = Z; q[j * 4] = k; q[j * 4 + 1] = P.len - s; q[j * 4 + 2] = hint; q[j * 4 + 3] = a; }
    }
    this.pos.needsUpdate = this.aux.needsUpdate = true; this.m.visible = end - s0 > from + 1;
  }
}
