// 行人資料：下載並解開模型與動畫，在 CPU 上混合動作、算出每根骨頭的矩陣（蒙皮在顯示卡做）
// 模型與動作改自 Microsoft Rocketbox（MIT，見 assets/people/LICENSE.md）
export const NB = 42, SLOT = NB + 2, STRIDE = SLOT * 12; // 42 根骨頭，加上手機與雨傘各一個掛點
const norm = (q, o) => { const l = 1 / Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]); q[o] *= l; q[o + 1] *= l; q[o + 2] *= l; q[o + 3] *= l; };
/** out[o] = a[i] * b[j] */
const mul = (out, o, a, i, b, j) => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; out[o] = ax * bw + aw * bx + ay * bz - az * by; out[o + 1] = ay * bw + aw * by + az * bx - ax * bz; out[o + 2] = az * bw + aw * bz + ax * by - ay * bx; out[o + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const T = new Float32Array(3), rot = (q, i, x, y, z) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), t = 2 * (a * y - b * x); T[0] = x + w * u + b * t - c * v; T[1] = y + w * v + c * u - a * t; T[2] = z + w * t + a * v - b * u; return T; };

async function bytes(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }

export class Cast {
  async load(base) {
    this.base = base; const [b, m, o] = await this.open('people.bin'); this.meta = m; if (m.bones.length !== NB) throw new Error('骨頭數不符');
    const vb = ([at, c]) => new Uint8Array(b, o + at, c * 24), ib = ([at, c]) => new Uint16Array(b, o + at, c), ix = this.ix = Object.fromEntries(m.bones.map((k, i) => [k, i])); this.par = m.parents;
    this.rigs = m.cast.map((c) => this.person(c, b, o));
    this.props = ['phone', 'umbrella', 'can'].map((k) => ({ vert: vb(m[k].v), lods: [ib(m[k].i)] }));
    this.clips = Object.fromEntries(m.clips.map((c) => { const s = new Int16Array(b, o + c.q, c.n * NB * 4), q = new Float32Array(c.n * NB * 4); let k = 0; for (let i = 0; i < NB; i++) for (let e = 0; e < 4; e++) { let l = 0; for (let f = 0; f < c.n; f++) { l += s[k++]; q[(f * NB + i) * 4 + e] = l / 8191; } } return [c.name, { ...c, dur: c.n / c.fps, q, r: new Float32Array(b, o + c.r, c.n * 3) }]; }));
    const up = this.upper = new Float32Array(NB), arm = this.right = new Float32Array(NB); m.bones.forEach((k, i) => { up[i] = /Finger|Hand|arm|Arm|Clav|Neck|Head/.test(k) ? 1 : k === 'Spine2' ? 0.6 : k === 'Spine1' ? 0.3 : 0; arm[i] = /^R_(Finger|Hand|Fore|Upper|Clav)/.test(k) ? 1 : 0; }); this.left = this.right.map((_, i) => (/^L_(Finger|Hand|Fore|Upper|Clav)/.test(m.bones[i]) ? 1 : 0));
    this.fing = m.bones.map((k) => (/Finger/.test(k) ? ix[k.slice(0, 2) + 'Hand'] : 0)); this.lite = false; // lite：遠處的手指跟著手掌
    this.q = new Float32Array(NB * 4); this.w = new Float32Array(NB * 4); this.p = new Float32Array(NB * 3); this.root = new Float32Array(3); return this;
  }
  async open(name) { const b = await bytes(this.base + name), n = new DataView(b).getUint32(0, true); return [b, JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), 8 + n]; }
  /** 劇情人物：每人自己一個小檔，指名才下載 */
  async extra(id) { const [b, m, o] = await this.open(id + '.bin'); if (m.bones.join() !== this.meta.bones.join()) throw new Error('骨頭不符'); return this.person(m.cast[0], b, o); }
  person(c, b, o) {
    const ix = this.ix, vb = ([at, n]) => new Uint8Array(b, o + at, n * 24), ib = ([at, n]) => new Uint16Array(b, o + at, n), r = new Float32Array(b, o + c.rest, NB * 7), g = { ...c, vert: vb(c.v), lods: c.lod.map(ib), off: new Float32Array(NB * 3), inv: new Float32Array(NB * 4), pos: new Float32Array(NB * 3) }; for (let i = 0; i < NB; i++) { const p = this.par[i]; for (let k = 0; k < 3; k++) g.off[i * 3 + k] = r[i * 7 + k]; for (let k = 0; k < 4; k++) g.inv[i * 4 + k] = r[i * 7 + 3 + k] * (k < 3 ? -1 : 1); if (p < 0) g.pos.set(r.subarray(0, 3)); else { const q = [-g.inv[p * 4], -g.inv[p * 4 + 1], -g.inv[p * 4 + 2], g.inv[p * 4 + 3]], v = rot(q, 0, g.off[i * 3], g.off[i * 3 + 1], g.off[i * 3 + 2]); for (let k = 0; k < 3; k++) g.pos[i * 3 + k] = g.pos[p * 3 + k] + v[k]; } }
      const P = (n) => [...g.pos.subarray(ix[n] * 3, ix[n] * 3 + 3)]; g.sole = ['L', 'R'].flatMap((s) => { const f = P(s + '_Foot'), t = P(s + '_Toe0'); return [[ix[s + '_Foot'], f[0], 0, f[2] - 0.05], [ix[s + '_Foot'], (f[0] + t[0]) / 2, 0, t[2] - 0.02], [ix[s + '_Toe0'], t[0], 0, t[2] + 0.07]]; }); g.size = g.pos[1] / (c.f ? 0.919 : 0.895); return g; } // sole：腳跟、前掌、腳尖，用來把腳貼到地面
  /** 身體表面的代表點：每根骨頭各方向最外側的頂點，躺下時用來貼地（第一次有人倒下才算） */
  hull(g, kit = 0) {
    if (kit && g.arm) { const k = kit & 112, m = g.hullA ||= {}; return (m[k] ||= [...this.hull(g), ...this.points(g.arm.vert, (q) => q & k)]); } return (g.hull ||= this.points(g.vert, (q) => !q)); }
  points(v, use) {
    const D = new DataView(v.buffer, v.byteOffset, v.length), best = new Map(), dirs = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push([x, y, z]);
    for (let o = 0; o < v.length; o += 24) { if (!use(D.getInt8(o + 11))) continue; /* 沒戴的配件不算 */ let b = 0; for (let i = 1; i < 4; i++) if (v[o + 20 + i] > v[o + 20 + b]) b = i; b = v[o + 16 + b]; if (/Finger/.test(this.meta.bones[b])) continue; const p = [0, 2, 4].map((k) => D.getInt16(o + k, true) / 16000); let m = best.get(b); if (!m) best.set(b, m = dirs.map(() => [-1e9])); dirs.forEach((d, i) => { const s = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (s > m[i][0]) m[i] = [s, p]; }); }
    const out = new Map(); for (const [b, m] of best) for (const [, p] of m) out.set(b + ':' + p, [b, ...p]); return [...out.values()];
  }
  /** 把動作混進目前姿勢：t 秒、k 權重（可給每根骨頭的遮罩） */
  mix(name, t, k, mask) {
    const c = this.clips[name], x = ((t / c.dur) % 1 + 1) % 1 * c.n, a = Math.floor(x) % c.n, b = (a + 1) % c.n, f = x - Math.floor(x), Q = this.q, S = c.q, A = a * NB * 4, B = b * NB * 4;
    for (let i = 0; i < NB; i++) { const w = mask ? k * mask[i] : k; if (w <= 0 || (this.lite && this.fing[i])) continue; const o = i * 4; let d = 0; if (w < 1) for (let e = 0; e < 4; e++) d += Q[o + e] * S[A + o + e]; const s = d < 0 ? -1 : 1; for (let e = 0; e < 4; e++) { const v = S[A + o + e] + (S[B + o + e] - S[A + o + e]) * f; Q[o + e] = w >= 1 ? v : Q[o + e] * (1 - w) + v * w * s; } norm(Q, o); }
    if (!mask) for (let e = 0; e < 3; e++) { const v = c.r[a * 3 + e] + (c.r[b * 3 + e] - c.r[a * 3 + e]) * f; this.root[e] = k >= 1 ? v : this.root[e] * (1 - k) + v * k; }
  }
  /** 算出世界矩陣寫進 out[o..]（每根骨頭 3×4）；o：{x,y,z,yaw,size,look 頭部轉向,air 不貼地} */
  solve(rig, st, out, o) {
    const { q, w, p, par, root } = this, s = rig.size, h = st.yaw / 2, Y = this.Y ||= new Float32Array(4); Y[1] = Math.sin(h); Y[3] = Math.cos(h); const sc = st.size;
    for (let i = 0; i < NB; i++) { const a = par[i]; if (this.lite && this.fing[i]) continue; if (a < 0) { w.set(q.subarray(0, 4), 0); p[0] = root[0] * s; p[1] = root[1] * s; p[2] = root[2] * s; } else { mul(w, i * 4, w, a * 4, q, i * 4); const v = rot(w, a * 4, rig.off[i * 3], rig.off[i * 3 + 1], rig.off[i * 3 + 2]); p[i * 3] = p[a * 3] + v[0]; p[i * 3 + 1] = p[a * 3 + 1] + v[1]; p[i * 3 + 2] = p[a * 3 + 2] + v[2]; } if (st.look && (i === this.ix.Neck || i === this.ix.Head)) { const k = st.look * 0.25, L = this.L ||= new Float32Array(4), c = this.C ||= new Float32Array(4); L[1] = Math.sin(k); L[3] = Math.cos(k); mul(c, 0, L, 0, w, i * 4); w.set(c, i * 4); } }
    const R = this.R ||= new Float32Array(NB * 4); for (let i = 0; i < NB; i++) if (!(this.lite && this.fing[i])) mul(R, i * 4, w, i * 4, rig.inv, i * 4); // 相對綁定姿勢的旋轉
    let low = 1e9; const lie = st.fallT !== undefined; for (const [b, x, y, z] of lie ? this.hull(rig, st.kit ? st.gear : 0) : rig.sole) { const v = rot(R, b * 4, x - rig.pos[b * 3], y - rig.pos[b * 3 + 1], z - rig.pos[b * 3 + 2]); low = Math.min(low, v[1] + p[b * 3 + 1]); } const dy = -(st.air && !lie ? Math.min(low, 0) : low); // 最低的一隻腳貼住地面
    const G = this.G ||= new Float32Array(4); for (let i = 0; i < NB; i++) { if (this.lite && this.fing[i]) { out.copyWithin(o + i * 12, o + this.fing[i] * 12, o + this.fing[i] * 12 + 12); continue; } mul(G, 0, Y, 0, R, i * 4); const [a, b, c, d] = G, k = o + i * 12, m0 = 1 - 2 * (b * b + c * c), m1 = 2 * (a * b - c * d), m2 = 2 * (a * c + b * d), m3 = 2 * (a * b + c * d), m4 = 1 - 2 * (a * a + c * c), m5 = 2 * (b * c - a * d), m6 = 2 * (a * c - b * d), m7 = 2 * (b * c + a * d), m8 = 1 - 2 * (a * a + b * b); const v = rot(Y, 0, p[i * 3], p[i * 3 + 1] + dy, p[i * 3 + 2]), rx = rig.pos[i * 3], ry = rig.pos[i * 3 + 1], rz = rig.pos[i * 3 + 2];
      out[k] = m0 * sc; out[k + 1] = m1 * sc; out[k + 2] = m2 * sc; out[k + 4] = m3 * sc; out[k + 5] = m4 * sc; out[k + 6] = m5 * sc; out[k + 8] = m6 * sc; out[k + 9] = m7 * sc; out[k + 10] = m8 * sc; out[k + 3] = (v[0] - m0 * rx - m1 * ry - m2 * rz) * sc + st.x; out[k + 7] = (v[1] - m3 * rx - m4 * ry - m5 * rz) * sc + st.y; out[k + 11] = (v[2] - m6 * rx - m7 * ry - m8 * rz) * sc + st.z; }
  }
  /** 綁定姿勢中的一點經過第 b 根骨頭後的世界座標 */
  at(out, o, b, x, y, z) { const k = o + b * 12; return [out[k] * x + out[k + 1] * y + out[k + 2] * z + out[k + 3], out[k + 4] * x + out[k + 5] * y + out[k + 6] * z + out[k + 7], out[k + 8] * x + out[k + 9] * y + out[k + 10] * z + out[k + 11]]; }
  joint(rig, out, o, name) { const b = this.ix[name] * 3; return this.at(out, o, b / 3, rig.pos[b], rig.pos[b + 1], rig.pos[b + 2]); }
  /** 手機、飲料罐與雨傘的掛點矩陣；mode：1 滑手機或拍照、2 講電話、4 撐傘、8 拿飲料（與手機共用掛點） */
  hold(rig, out, o, st, mode) {
    const S = Math.sin(st.yaw), K = Math.cos(st.yaw), J = (n) => this.joint(rig, out, o, n), sc = st.size, set = (slot, c, x, y, z) => { const k = o + slot * 12; for (let i = 0; i < 3; i++) { out[k + i * 4] = x[i] * sc; out[k + i * 4 + 1] = y[i] * sc; out[k + i * 4 + 2] = z[i] * sc; out[k + i * 4 + 3] = c[i]; } }, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], frame = (c, z, y, slot) => { const x = unit(cross(y, z)); set(slot, c, x, cross(z, x), z); };
    if (mode & 1) { const f = J('R_Finger11'), t = J('R_Finger01'), h = J('R_Hand'), e = J('Head'), c = [0, 1, 2].map((i) => f[i] * 0.55 + t[i] * 0.45), z = unit([e[0] - c[0] + S * 0.06, e[1] + 0.06 - c[1], e[2] - c[2] + K * 0.06]); frame(c.map((v, i) => v + z[i] * 0.012), z, unit([0, 1, 2].map((i) => c[i] - h[i])), NB); }
    if (mode & 2) { const f = J('R_Finger11'), h = J('R_Hand'), e = J('Head'), c = [0, 1, 2].map((i) => f[i] * 0.4 + h[i] * 0.6), z = unit([e[0] - c[0], (e[1] + 0.07 - c[1]) * 0.3, e[2] - c[2]]); frame(c.map((v, i) => v + z[i] * 0.03), z, unit([f[0] - h[0] - S * 0.05, f[1] - h[1] + 0.03, f[2] - h[2] - K * 0.05]), NB); }
    if (mode & 8) { const a = J('R_Finger1'), b = J('R_Finger4'), m = J('R_Finger21'), t = J('R_Finger01'), y = unit(a.map((v, i) => v - b[i])), z = unit(m.map((v, i) => t[i] - v)), x = unit(cross(y, z)), c = m.map((v, i) => v * 0.5 + t[i] * 0.5 + y[i] * 0.012); set(NB, c, x, y, cross(x, y)); }
    if (mode & 4) { const h = J('L_Hand'), g = J('L_Finger21'), c = [0, 1, 2].map((i) => h[i] * 0.35 + g[i] * 0.65), y = unit([-K * 0.13 + S * (0.05 + (st.sway || 0)), 1, S * 0.13 + K * (0.05 + (st.sway || 0))]), x = unit(cross(y, [S, 0, K])); set(NB + 1, c, x, y, cross(x, y)); }
  }
}
