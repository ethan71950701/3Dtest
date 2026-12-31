// 車庫資料：可選車款、車色、塗裝圖案與質感。車款、品牌皆為原創虛構。
const lin = (h) => [16, 8, 0].map((s) => Math.pow(((h >> s) & 255) / 255, 2.2));
// kind = carmesh.js TYPES 的索引；mul 乘在改裝倍率上（差距刻意壓小，每台都好開）
export const CARS = [
  { kind: 0, name: 'VANTA R', cls: '超跑', desc: '低趴楔形，各項均衡', mul: { engine: 1, top: 1, grip: 1, nitro: 1, armor: 1 } },
  { kind: 7, name: 'RAIJIN 428', cls: '肌肉車', desc: '長車頭大馬力，直線最兇', mul: { engine: 1.14, top: 1.02, grip: 0.9, nitro: 1, armor: 0.9 } },
  { kind: 8, name: 'SERAPH GT', cls: '豪華跑旅', desc: '流線玻璃車頂，極速高', mul: { engine: 1.02, top: 1.07, grip: 1, nitro: 0.92, armor: 1 } },
  { kind: 9, name: 'KAIJU 4X', cls: '越野車', desc: '高車身大輪胎，非常耐撞', mul: { engine: 0.96, top: 0.9, grip: 0.96, nitro: 1.1, armor: 0.62 } },
  { kind: 10, name: 'TSUBAME 86', cls: '復古甩尾', desc: '輕巧方正，轉彎最靈活', mul: { engine: 0.97, top: 0.94, grip: 1.14, nitro: 1.12, armor: 1.1 } },
  { kind: 11, name: 'ONI X', cls: '賽道原型車', desc: '巨大尾翼，又快又脆', mul: { engine: 1.1, top: 1.06, grip: 1.1, nitro: 1, armor: 1.35 } },
  { kind: 20, name: 'HAYATE 9', cls: '機車', desc: '車身很窄，能鑽車縫；加速最快但不耐撞；不能甩尾，改成壓低過彎', mul: { engine: 1.2, top: 1.03, grip: 1.12, nitro: 0.95, armor: 1.5 } },
  { kind: 2, name: 'KARASU', cls: '廂型車', desc: '老鴉留下的車，又重又硬，撞什麼都不心疼', mul: { engine: 0.92, top: 0.88, grip: 0.9, nitro: 1.05, armor: 0.45 }, lock: 'harbor' },
  // 存檔記的是順序，新車一律接在最後面
  { kind: 23, name: 'KOMA 3', cls: '小鋼砲', desc: '又短又輕，窄巷急彎最好開；極速偏低', mul: { engine: 1.04, top: 0.93, grip: 1.17, nitro: 1.06, armor: 1.2 } },
  { kind: 24, name: 'BASALT 6', cls: '皮卡', desc: '後面拖著一斗貨，慢熱但很難撞壞', mul: { engine: 1.0, top: 0.91, grip: 0.92, nitro: 1.08, armor: 0.52 } },
  { kind: 25, name: 'ARGENT L', cls: '豪華長轎車', desc: '車身很長，直線穩、極速高，急彎要早點轉', mul: { engine: 1.0, top: 1.05, grip: 0.93, nitro: 0.96, armor: 0.8 } },
  { kind: 26, name: 'ORIGA 26', cls: '折面電動皮卡', desc: '像一張鋼紙折出來的，起步很猛又耐撞，但車身重', mul: { engine: 1.12, top: 0.93, grip: 0.92, nitro: 1.0, armor: 0.5 } },
  { kind: 27, name: 'HYALO 1', cls: '玻璃超跑', desc: '上半身整片玻璃、車側挖空貼地飛行，極速最高，但很脆', mul: { engine: 1.13, top: 1.08, grip: 1.05, nitro: 1.04, armor: 1.4 } },
  { kind: 28, name: 'ORISON 9', cls: '電動超跑', desc: '一整片玻璃到車尾，風從車側鑽進去；安靜但非常快', mul: { engine: 1.16, top: 1.05, grip: 1.03, nitro: 0.95, armor: 1.2 } },
  { kind: 29, name: 'MURMUR 2', cls: '雙座無人車', desc: '沒有後窗的小水滴，輕巧好鑽，極速普通', mul: { engine: 0.99, top: 0.91, grip: 1.1, nitro: 1.0, armor: 1.15 } },
];
export const STATS = [['加速', (m) => (m.engine - 0.8) / 0.4], ['極速', (m) => (m.top - 0.8) / 0.32], ['操控', (m) => (m.grip - 0.75) / 0.45], ['氮氣', (m) => (m.nitro - 0.75) / 0.45], ['耐撞', (m) => (1.55 - m.armor) / 1.05]];
export const COLORS = [['警示黃', 0xffbb00], ['熔岩橙', 0xff5a0a], ['緋紅', 0xc8102e], ['霓虹粉', 0xff2a8a], ['毒藤紫', 0x6a1fd0], ['午夜藍', 0x10245e], ['電光藍', 0x0a6cff], ['冰河青', 0x12c8d8], ['翡翠綠', 0x0a7a4a], ['酸液綠', 0x9be600], ['沙漠褐', 0x9a7446], ['香檳金', 0xc9a25a], ['珍珠白', 0xe4e4ea], ['鈦灰', 0x7c838c], ['石墨', 0x2c3036], ['曜石黑', 0x0c0c10]].map(([n, h]) => ({ n, css: '#' + h.toString(16).padStart(6, '0'), c: lin(h) }));
export const PATTERNS = ['素色', '賽道雙線', '雙色分層', '漸層', '數位迷彩', '碳纖維', '電路', '斜紋', '碎晶', '變色龍', '鬼爪', '格紋旗'];
export const FINISH = ['亮面', '金屬漆', '消光', '鏡面鉻'];
// [名稱, 主色, 副色, 圖案, 質感, 需要的主線結局]
export const PRESETS = [['原廠黃', 0, 1, 0, 0], ['緋紅賽道', 2, 12, 1, 0], ['夜行者', 15, 3, 6, 2], ['變色龍', 7, 4, 9, 1], ['都市迷彩', 14, 13, 4, 2], ['夕陽漸層', 3, 1, 3, 1], ['鬼火', 15, 9, 10, 0], ['液態金屬', 13, 7, 0, 3], ['碎晶藍', 6, 7, 8, 1], ['老派格紋', 12, 15, 11, 0], ['七號資產', 13, 12, 2, 1, 'back'], ['夜鶯', 15, 7, 6, 0, 'free'], ['沈夜', 2, 15, 8, 2, 'stay'], ['消音', 12, 14, 3, 2, 'corp'], ['鏽牙', 10, 1, 10, 2, 'neontown'], ['紙傘', 2, 12, 2, 0, 'lotus'], ['退潮', 7, 15, 4, 1, 'coast'], ['城主', 11, 15, 8, 3, 'again']]; // 倒數五個：打贏幫主、再來一輪全拿下才有
const ok = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
export class Garage {
  constructor(store) {
    this.store = store; this.car = 0; this.c = 0; this.a = 1; this.p = 0; this.f = 0;
    try { const s = JSON.parse(store.get('nh-car') || '{}'), N = { car: CARS.length, c: COLORS.length, a: COLORS.length, p: PATTERNS.length, f: FINISH.length }; for (const k in N) if (ok(s[k], N[k])) this[k] = s[k]; } catch { /* 存檔壞掉就用原廠設定 */ }
  }
  get spec() { return CARS[this.car]; }
  get col() { return COLORS[this.c].c; }
  get acc() { return COLORS[this.a].c; }
  get preset() { return PRESETS.findIndex(([, c, a, p, f]) => c === this.c && a === this.a && p === this.p && f === this.f); }
  /** 打贏幫主才有的車 */
  shut(i) { const k = CARS[i]?.lock; return !!k && !this.ends?.().includes(k); }
  locked(i) { const k = PRESETS[i % PRESETS.length][5]; return !!k && !this.ends?.().includes(k); }
  set preset(i) { while (this.locked(i)) i++; const [, c, a, p, f] = PRESETS[i % PRESETS.length]; Object.assign(this, { c, a, p, f }); }
  save() { const { car, c, a, p, f } = this; this.store.set('nh-car', JSON.stringify({ car, c, a, p, f })); }
}
