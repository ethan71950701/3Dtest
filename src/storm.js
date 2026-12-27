// 暴雨：偶發的閃電與雷聲、鏡頭與擋風玻璃上的雨滴、雨刷、介面故障時的畫面撕裂。
// 只算強度與時機，畫面在 passes.js 的 LENS / BOLT。
const R = (a, b) => a + Math.random() * (b - a);

export class Storm {
  constructor(U, audio) { this.U = U; this.audio = audio; this.bolt = this.lens = 1; this.next = R(6, 12); this.t = 9; this.k = 0; this.amt = 0; this.flow = 0; this.wipe = 0; this.wash = 0; this.gl = 0; this.booms = []; }
  strike(k = 1) { this.t = 0; this.k = k * R(0.7, 1); this.U.uBolt.value.set(R(-3.14, 3.14), 0, R(1, 90), 0); this.next = R(14, 32); this.booms.push([R(1.2, 4.5), this.k]); }
  /** 介面故障：畫面跟著撕裂一下 */
  glitch(k = 0.5) { this.gl = Math.max(this.gl, k); }
  /** o：{ rain, covered 頭上有遮蔽, cabin 車內視角, m 車身矩陣, ex 座位橫向位置, sp 車速, off 不要雨滴 } */
  update(dt, o) {
    const U = this.U; this.t += dt; this.gl = Math.max(0, this.gl - dt * 2.6); U.uGl.value = this.gl < 0.02 ? 0 : this.gl;
    if (o.rain > 0.5 && this.bolt) { if ((this.next -= dt) <= 0) this.strike(); } else this.next = Math.max(this.next, 5);
    // 一次主閃加一次較弱的回閃，上升有斜率、總長約 0.7 秒，不做高頻頻閃
    const t = this.t, up = (a) => Math.min(1, Math.max(0, (t - a) / 0.05)), e = t < 1.2 ? up(0) * Math.exp(-t * 7) + 0.55 * up(0.24) * Math.exp(-Math.max(0, t - 0.24) * 6) : 0;
    U.uBolt.value.y = this.bolt && o.rain > 0.5 && !o.covered ? e * this.k : 0;
    const due = this.booms.filter((b) => (b[0] -= dt) <= 0); this.booms = this.booms.filter((b) => b[0] > 0); for (const b of due) this.audio.thunder?.(b[1], o.covered); /* 先移出佇列再播，出錯也不會每幀重來 */
    const want = this.lens && !o.off ? o.rain * (o.covered ? 0 : 1) : 0; this.amt += (want - this.amt) * Math.min(1, dt * (want ? 1.2 : o.covered ? 3 : 0.9)); this.wash = Math.max(0, this.wash - dt * 0.9);
    this.flow = (this.flow + dt * (o.sp * 0.014 - 0.05)) % 1000; if (this.amt > 0.03) this.wipe = (this.wipe + dt / 1.25) % 1000; else if (this.wipe % 1 > 0.03) this.wipe += Math.min(dt / 1.25, 1 - this.wipe % 1);
    U.uLens.value.set(this.amt < 0.02 ? 0 : this.amt, o.cabin ? 1 : 0, this.flow, this.wipe); U.uLens2.value.set(o.ex || 0, Math.min(1, o.sp / 45), this.wash, 0);
    if (o.cabin) { const m = o.m; U.uRg.value.set(m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]); }
  }
}
