// 拍照模式的「極致」：畫面停住後，用最高光追品質反覆取樣並平均，直到雜訊消失。
// 每個樣本換一組亂數、次像素位置與鏡頭上的一點，所以反鋸齒、景深、軟陰影都是真的算出來的，不經過降噪。
// 開了快門，每個樣本還會落在曝光期間的不同瞬間（main.js 的 instant），動態模糊也是疊出來的。
const PHOTO = { scale: 1, mp: 99, ratio: 1, ris: 16, steps: 420, gi: 2, at: 0, fog: 36, cars: 20, photo: 1 };
const WAIT = 550; // 停多久開始（毫秒）
const SHUT = [['關', 0], ['短', 1 / 125], ['中', 1 / 40], ['長', 1 / 12]]; // 快門開多久（秒）

/** 不讓螢幕自動變暗：渲染照片與開車時使用。切到別的分頁時系統會收回，回來要再要一次 */
export const awake = {
  lock: null, busy: false, fail: 0,
  set(on) {
    if (!navigator.wakeLock) return; if (!on) { this.lock?.release().catch(() => {}); this.lock = null; return; }
    if (this.lock || this.busy || document.hidden || performance.now() < this.fail) return; this.busy = true;
    navigator.wakeLock.request('screen').then((l) => { this.lock = l; l.addEventListener('release', () => { if (this.lock === l) this.lock = null; }); }, () => { this.fail = performance.now() + 5000; }).finally(() => { this.busy = false; }); // 省電模式會拒絕，五秒後再試
  },
};

export class Master {
  /** o：{ E, draw(), cam() 目前鏡頭與會影響畫面的設定, say(文字, 進度), touch } */
  constructor(o) { Object.assign(this, o); this.on = true; this.hi = 0; /* 0 螢幕、之後依序為 sizes */ this.ap = 0.35; this.sh = 0; this.ev = 0; this.focus = null; this.base = this.touch ? 256 : 400; this.sizes = this.touch ? [['2K', 1440], ['4K', 2160]] : [['4K', 2160]]; this.n = 0; this.live = true; this.key = ''; this.t0 = 0; }
  /** 4K 每個樣本只算四分之一像素輪流填滿，顯示記憶體用量才跟 2K 差不多，手機也撐得住 */
  get quad() { return this.hi > 0 && this.sizes[this.hi - 1][1] > 2000; }
  get N() { return this.quad ? Math.round(this.base * (this.touch ? 2.5 : 4)) : this.base; }
  get label() { return this.hi ? this.sizes[this.hi - 1][0] : '螢幕'; }
  get shutter() { return SHUT[this.sh][0]; }
  nextShut() { this.sh = (this.sh + 1) % SHUT.length; }
  nextSize() { this.hi = (this.hi + 1) % (this.sizes.length + 1); }
  get done() { return !this.live && this.n >= this.N; }
  get short() { // 輸出短邊像素；總像素設上限，免得顯示記憶體不夠
    const a = Math.min(innerWidth, innerHeight), b = Math.max(innerWidth, innerHeight), want = this.hi ? this.sizes[this.hi - 1][1] : a * (devicePixelRatio || 1), top = this.E.gl.getParameter(this.E.gl.MAX_TEXTURE_SIZE);
    return Math.round(Math.min(want, Math.sqrt((this.touch && !this.quad ? 4.2e6 : 9.5e6) * a / b), top * a / b));
  }
  open() { this.E.dyn = 1; this.focus = null; this.key = ''; this.live = true; this.n = 0; this.E.ev = Math.pow(2, this.ev); }
  close() { this.stop(); this.E.ev = 1; this.focus = null; this.say('', 0); }
  stop() { if (this.sync) { this.E.gl.deleteSync(this.sync); this.sync = null; } this.n = 0; if (this.live) return; this.live = true; this.E.lens = null; this.E.setQuality(this.E.preset); this.E.reset = 1; }
  /** 曝光只影響最後調光，不必重新取樣 */
  expose(v) { this.ev = v; this.E.ev = Math.pow(2, v); if (!this.live && this.n >= this.first) this.E.present(); }
  /** 點畫面對焦：x、y 為 0..1（左上為原點），記住世界座標，轉動鏡頭時仍對著同一點 */
  pick(x, y) { this.focus = this.E.pick(x, 1 - y); this.key = ''; return !!this.focus; }
  get first() { return Math.min(this.quad ? 32 : 16, this.N); }
  begin(now) {
    const E = this.E, f = this.focus || E.pick(0.5, 0.5), c = E.cam.matrixWorld.elements, p = E.cam.position; // 沒指定就對焦畫面中央
    const F = f ? Math.max(0.4, -((f[0] - p.x) * c[8] + (f[1] - p.y) * c[9] + (f[2] - p.z) * c[10])) : 200;
    E.lens = { A: 0.15 * this.ap * this.ap, F, N: this.quad ? this.N / 4 : this.N }; E.q = { ...PHOTO, short: this.short, ...(this.quad ? { ss: 2, scale: 0.5 } : {}) }; E.stale = 1; this.live = false; this.n = 0; this.t1 = now;
  }
  /** 每個畫面更新呼叫一次 */
  frame(now) {
    const k = JSON.stringify([this.cam(), this.on, this.hi, this.ap, this.sh, this.focus, innerWidth, innerHeight, devicePixelRatio]);
    if (k !== this.key) { this.key = k; this.t0 = now; this.stop(); }
    if (this.live) { this.draw(); if (!this.on) this.say('即時畫面', 0); else if (now - this.t0 > WAIT) this.begin(now); else this.say('停下來就會開始極致渲染', 0); return; }
    if (this.n >= this.N) return; // 完成後不再占用顯卡
    const gl = this.E.gl; if (this.sync) { gl.flush(); if (gl.getSyncParameter(this.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return; gl.deleteSync(this.sync); } // 等上一個樣本真的畫完，介面才不會卡住
    const n = ++this.n, m = this.first; this.E.shot = { n, show: n === this.N || n >= m && (n - m) % (n < 80 ? 8 : 24) === 0 }; this.draw(-SHUT[this.sh][1] * (n * 0.61803399 % 1)); /* 黃金比例：不管疊到第幾張，瞬間都分得很平均 */ this.E.shot = null; this.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    const s = (now - this.t1) / 1000 / Math.max(n - 1, 1) * (this.N - n); this.say(n >= this.N ? `極致完成　${this.E.ow} × ${this.E.oh}` : `極致渲染 ${Math.floor(n / this.N * 100)}%${n > 6 ? `　約剩 ${s < 90 ? Math.ceil(s) + ' 秒' : Math.ceil(s / 60) + ' 分鐘'}` : ''}`, n / this.N);
  }
}
