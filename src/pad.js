// 手把：每幀讀一次，提供按住／剛按下／搖桿；以及依目前裝置顯示的按鍵圖示。
export const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, L3: 10, R3: 11, U: 12, D: 13, L: 14, R: 15 };
const DEAD = 0.16;
export const pad = {
  g: null, ps: false, now: [], was: [], mask: [], rep: {}, id: -1,
  /** 讀取最近有動作的手把；回傳 true 代表這一幀有人在操作它 */
  read(t) {
    this.was = this.now; this.now = []; const all = [...(navigator.getGamepads?.() || [])].filter((g) => g?.connected); const busy = (g) => g.buttons.some((b) => b.pressed || b.value > 0.4) || [0, 1, 2, 3].some((i) => Math.abs(g.axes[i] || 0) > 0.45);
    let g = all.find((q) => q.index === this.id) || null; if (!g || !busy(g)) g = all.find(busy) || g || all[0] || null; this.g = g; if (!g) { this.id = -1; this.mask = []; return false; }
    this.id = g.index; this.ps = /playstation|dualsense|dualshock|054c|wireless controller/i.test(g.id) && !/xbox/i.test(g.id);
    for (let i = 0; i < 16; i++) { const p = !!g.buttons[i]?.pressed || (g.buttons[i]?.value || 0) > 0.5; if (!p) this.mask[i] = false; this.now[i] = p && !this.mask[i]; } this.t = t; return busy(g);
  },
  b(i) { return !!this.now[i]; }, hit(i) { return !!this.now[i] && !this.was[i]; }, v(i) { return this.g?.buttons[i]?.value || 0; },
  /** 搖桿向量：圓形死區，超出死區後從 0 開始 */
  stick(k) { const x = this.g?.axes[k * 2] || 0, y = this.g?.axes[k * 2 + 1] || 0, m = Math.hypot(x, y); if (m < DEAD) return [0, 0, 0]; const q = Math.min(1, (m - DEAD) / (0.96 - DEAD)); return [x / m * q, y / m * q, q]; },
  /** 換畫面時呼叫：還按著的鍵要先放開才算數，確定鍵不會變成手煞車 */
  swallow() { for (let i = 0; i < 16; i++) if (this.now[i]) { this.mask[i] = true; this.now[i] = false; } },
  /** 選單方向：十字鍵或左搖桿，按住會連續移動 */
  dir(t, stick = true) { const [x, y] = stick ? this.stick(0) : [0, 0], d = this.b(B.U) ? 'up' : this.b(B.D) ? 'down' : this.b(B.L) ? 'left' : this.b(B.R) ? 'right' : Math.max(Math.abs(x), Math.abs(y)) < 0.5 ? '' : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'; const r = this.rep; if (d !== r.d) { r.d = d; r.t = t + 380; return d; } if (d && t > r.t) { r.t = t + 105; return d; } return ''; },
};
const ARM = { U: 'M10 0l5 8H5z', D: 'M10 20l5-8H5z', L: 'M0 10l8-5v10z', R: 'M20 10l-8-5v10z' }, PS = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', VIEW: '觸控板', MENU: 'OPTIONS' }, XB = { VIEW: '檢視鍵', MENU: '選單鍵' }, STICK = { LS: '左搖桿', RS: '右搖桿', L3: '按左搖桿', R3: '按右搖桿' };
/** 按鍵代碼 → 圖示；可用空格串多個 */
export const glyph = (s) => s.split(' ').map((k) => (ARM[k] ? `<svg class="dp" viewBox="0 0 20 20" role="img" aria-label="方向鍵${{ U: '上', D: '下', L: '左', R: '右' }[k]}"><path d="M7 1h6v6h6v6h-6v6H7v-6H1V7h6z" fill="currentColor" opacity=".32"/><path d="${ARM[k]}" fill="currentColor"/></svg>` : `<b class="${'ABXY'.includes(k) ? 'fb' : 'sb'}">${(pad.ps && PS[k]) || XB[k] || STICK[k] || k}</b>`)).join('');
