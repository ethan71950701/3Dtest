// 開場運鏡：從高空對著全息舞者俯衝，越過天橋、穿過橋下空隙，最後接到車後的追車鏡頭。
// 路線是照大道（x = -240）上空的淨空排的；改動那條街上的天橋時要一起檢查。
import * as THREE from 'three';
export const SPOT = { x: -243, z: -185, yaw: 0 };
const KEYS = [ // 時間、位置、注視點、側傾、視角
  [0, [-231, 78, -575], [-240, 58, 0], 0.05, 33], [1.5, [-236, 63, -500], [-240, 50, 0], 0.07, 42], [2.9, [-243, 46, -424], [-240, 34, -60], -0.05, 60], [4.1, [-239, 17.5, -322], [-241, 12, -150], -0.1, 72], [5.2, [-238, 5.2, -246], [-242.4, 1.6, -178], 0.05, 66], [6.6, [-241.6, 2.3, -197], [-243, 1.1, -178], 0, 60],
];
const END = 6.6, TAKE = 4.7, sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, M = new THREE.Matrix4(), V = (a) => new THREE.Vector3(...a);
/** 依時間走的平滑曲線（非等距 Hermite），通過每個關鍵點且速度連續 */
const curve = (t, get) => { let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++; const T = (k) => KEYS[k][0], tan = (k, d) => { const a = Math.max(0, k - 1), b = Math.min(KEYS.length - 1, k + 1); return k === KEYS.length - 1 ? 0 : (get(KEYS[b])[d] - get(KEYS[a])[d]) / (T(b) - T(a)); }, h = T(i + 1) - T(i), u = Math.min(1, Math.max(0, (t - T(i)) / h)), a = get(KEYS[i]), b = get(KEYS[i + 1]), u2 = u * u, u3 = u2 * u; return a.map((v, d) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * tan(i, d) + (3 * u2 - 2 * u3) * b[d] + (u3 - u2) * h * tan(i + 1, d)); };
export const at = (t) => curve(t, (k) => k[1]);

export class Intro {
  constructor(done) { this.t = 0; this.done = done; this.out = null; this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); }
  /** 玩家按了任何鍵：離車近就快速滑過去，還在高空就直接切 */
  skip(C) { if (this.t < 0.5 || this.out) return false; if (C.position.distanceTo(V([SPOT.x, 2, SPOT.z])) > 45) { this.finish(); return true; } this.out = { p: C.position.clone(), q: C.quaternion.clone(), f: C.fov, t: 0 }; return false; }
  finish() { if (this.over) return; this.over = true; this.done(); }
  /** C 進來時已經是追車鏡頭的位置，這裡往開場路線拉過去 */
  apply(C, dt) {
    const o = this.out; if (o) { o.t += dt; const k = sm(o.t / 0.5); this.p.copy(C.position); this.q.copy(C.quaternion); C.position.lerpVectors(o.p, this.p, k); C.quaternion.slerpQuaternions(o.q, this.q, k); C.fov = o.f + (C.fov - o.f) * k; if (k >= 1) this.finish(); return; }
    this.t += dt; const t = Math.min(END, this.t), p = V(at(t)), l = V(curve(t, (k) => k[2])), [r, f] = curve(t, (k) => [k[3], k[4]]), k = sm((t - TAKE) / (END - TAKE)); this.p.copy(C.position); this.q.copy(C.quaternion); const cf = C.fov;
    C.quaternion.setFromRotationMatrix(M.lookAt(p, l, C.up)); C.rotateZ(r); C.position.copy(p).lerp(this.p, k); C.quaternion.slerp(this.q, k); C.fov = f + (cf - f) * k; if (this.t >= END) this.finish();
  }
}
