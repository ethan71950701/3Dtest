// 時段：現在是哪個時段、各系統的倍率是多少。路人、車流、警察、店家、任務酬勞都來問這裡；沒有日夜系統時一律當作夜晚。
// 所有倍率在晚上（約 19:30～23:00）剛好是 1，也就是原本的樣子；其他時段只會更少，不會超過原本的上限。
const NIGHT = 21.73;
export const PERIODS = { dawn: '清晨', day: '白天', dusk: '黃昏', night: '夜晚' };
const FROM = [['dawn', 4.8], ['day', 8], ['dusk', 16.8], ['night', 19]], WAKE = { dawn: 6.2, day: 10, dusk: 17.2, night: 20.2 }; // 各時段開始的時刻、休息後醒來的時刻
/** 整天的曲線：[時刻, 值]，跨過午夜接回第一點，中間平滑過渡 */
const curve = (...K) => (h) => { let i = K.length - 1; while (i >= 0 && K[i][0] > h) i--; if (i < 0) i = K.length - 1; const a = K[i], b = K[(i + 1) % K.length], n = (b[0] - a[0] + 24) % 24, u = ((h - a[0] + 24) % 24) / n; return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); };
const CROWD = { // 各區的人數（佔設定人數的比例）
  corp: curve([0, 0.8], [3, 0.35], [6.5, 0.4], [8.5, 1], [23, 1]), neontown: curve([2, 1], [4.5, 0.5], [6.7, 0.35], [10, 0.5], [16, 0.55], [19.5, 1]), lotus: curve([2.5, 1], [4.8, 0.5], [6.7, 0.35], [10, 0.45], [16, 0.5], [19.5, 1]),
  harbor: curve([2, 0.5], [5, 0.45], [7, 0.55], [9, 0.85], [16.5, 0.85], [19.5, 1], [23, 1]), coast: curve([2, 0.5], [6.7, 0.35], [11, 0.7], [16, 0.85], [18.5, 1], [23, 1]),
};
const WORK = curve([5.5, 0], [7.5, 1], [17.5, 1], [19.5, 0]), PARTY = curve([3, 1], [5, 0], [18.3, 0], [19.8, 1]), CARS = curve([2, 0.5], [4.5, 0.45], [6, 0.75], [7.5, 1], [9.5, 1], [11.5, 0.8], [15.5, 0.8], [17, 1], [23, 1]), BEAT = curve([1.5, 2], [5, 2], [7.5, 5], [17.5, 5], [19.5, 3], [23, 3]);
const BY_DAY = { seat: 0.8, bus: 1.6, shop: 1.2, guard: 1.2, box: 1.5, car: 1.3, talk: 0.9, argue: 0.6, photo: 0.8, wall: 0.45, vend: 0.8 }; // 白天各種活動的比例，乘在 acts.js 的 MIX 上
/** 營業時間；沒寫的 24 小時。固定時段的時鐘會在一小段範圍裡走，開關門的時刻都避開那些範圍 */
const OPEN = { ramen: [17, 5], bar: [17, 5], arcade: [16.5, 5], boutique: [9, 5], tech: [9, 5] };
/** 特定時段做比較好賺的工作 */
export const TIPS = { race: ['night', '夜間競速'], delivery: ['dawn', '清晨送貨'], drift: ['dusk', '黃昏甩尾'], chase: ['day', '白天誘敵'] }, TIP = 0.15;
export const hhmm = (h) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export const hours = {
  E: null,
  /** 決定光線與街上氣氛的時刻；固定時段時停住不動 */
  get hour() { const h = this.E?.day?.hour; return Number.isFinite(h) ? ((h % 24) + 24) % 24 : NIGHT; },
  /** 畫面上時鐘的時刻（店家看這個） */
  get clock() { const h = this.E?.day?.tick; return Number.isFinite(h) ? ((h % 24) + 24) % 24 : NIGHT; },
  /** 固定時段時回傳那個時段的名字，自動變化時是空字串 */
  get fixed() { return this.E?.day?.mode ? PERIODS[this.period] : ''; },
  get period() { const h = this.hour; return (FROM.filter((p) => h >= p[1]).pop() || FROM[3])[0]; },
  get late() { const h = this.hour; return h >= 23.5 || h < FROM[0][1]; },
  /** 上班時間 0..1、夜生活 0..1 */
  get work() { return WORK(this.hour); },
  get party() { return PARTY(this.hour); },
  /** 車流、巡邏警車數、警察多快注意到違規（1＝夜晚） */
  get cars() { return CARS(this.hour); },
  get beat() { return Math.round(BEAT(this.hour)); },
  get watch() { return 1 + 0.6 * this.work; },
  crowd(d) { return (CROWD[d] || CROWD.neontown)(this.hour); },
  /** 站著、坐著的人佔多少：白天多半在趕路 */
  get still() { return 1 - 0.32 * this.work; },
  mix(M) { const w = this.work, o = {}; for (const k in M) o[k] = M[k] * (k === 'dance' ? this.party : 1 + ((BY_DAY[k] ?? 1) - 1) * w); return o; },
  open(type) { const o = OPEN[type], t = this.clock; return !o || (o[0] < o[1] ? t >= o[0] && t < o[1] : t >= o[0] || t < o[1]); },
  opens(type) { return hhmm(OPEN[type]?.[0] ?? 0); },
  /** 現在做這種任務的酬勞加成 */
  tip(type) { return TIPS[type]?.[0] === this.period ? TIP : 0; },
  /** 休息：下一個時段，以及跳過去 */
  get next() { const i = FROM.findIndex((p) => p[0] === this.period); return FROM[(i + 1) % 4][0]; },
  skip(p) { this.E?.day?.skip(WAKE[p]); },
  /** 這個位置可能被看到嗎：鏡頭左右各約七十度以內、又不算太遠。只用來決定車子能不能悄悄收走或放出來 */
  sees(x, z) { const c = this.E?.cam; if (!c) return false; const e = c.matrixWorld.elements, dx = x - e[12], dz = z - e[14], d = Math.hypot(dx, dz), f = Math.hypot(e[8], e[10]); return d < 320 && (f < 0.35 || d < 12 || -(dx * e[8] + dz * e[10]) / (d * f) > 0.35); },
};
