// 街頭聲望與人脈：等級特權、委託人的人情、任務門檻。這裡只算「現在有什麼」，實際效果由各系統來問（game.rep.xxx）。
// 完成過的委託看主線存檔的 x_<任務> 旗標；舊存檔沒有旗標，改看 data.best。存檔缺東西或壞掉都當作還沒有。
import { CLIENTS, SIDE } from './side.js';
import './gigdata.js'; // 把步行委託併進 SIDE

const LV = 60; // 升到 n+1 級需要的總聲望 = 60 × n²
export const levelOf = (rep) => 1 + Math.floor(Math.sqrt((Number.isFinite(rep) && rep > 0 ? rep : 0) / LV));

export const PERKS = [
  { lv: 2, id: 'fence', name: '熟面孔', desc: '改裝一律九折。老闆說是熟客價，其實是怕你問進價。' },
  { lv: 3, id: 'tip', name: '行情價', desc: '任務酬勞多一成。開價的人開始先說「請」。' },
  { lv: 4, id: 'gas', name: '好瓶子', desc: '氮氣恢復快 25%。以前賣你的那批，原來兌過水。' },
  { lv: 5, id: 'blur', name: '沒看清楚', desc: '犯案累積的通緝少兩成。證人都說那天雨很大。' },
  { lv: 6, id: 'hands', name: '手熟', desc: '換彈時間少兩成，車頂武器散熱快 25%。不是天分，是次數。' },
  { lv: 7, id: 'tow', name: '拖吊會員', desc: '每個任務有一次，車炸了不算失敗，拖吊也免費。司機已經認得你的保險桿。' },
  { lv: 9, id: 'name', name: '有名有姓', desc: '任務酬勞的加成升到兩成。報價單上不再寫「那個開車的」。' },
  { lv: 11, id: 'legend', name: '讓他走吧', desc: '被包圍時多撐一半時間才會被捕，罰款減半。頻道裡總有人幫你說話。' },
];

const FAVOR = {
  lu: { name: '留一碗', desc: '脫離危險後，人和車都提早兩秒開始恢復，速度快三成。湯裡放了什麼，他不肯說。' },
  ke: { name: '備用心跳', desc: '步行時倒下前會先被電醒一次，三分鐘後才能再用。帳單說是以後再談。' },
  hui: { name: '後門', desc: '駭入時間多 25%，解鎖車門快 25%。別問門是誰裝的。' },
  man: { name: '代客泊車', desc: '叫來的車開得快 25%，停太遠時直接從附近出發。小滿現在敢上高架了。' },
  po: { name: '碼頭鋼板', desc: '撞擊損傷少 15%，修車少收三成。鋼板是從吊車上拆的，反正吊車不用了。' },
  luo: { name: '舊頻道', desc: '甩開警方需要躲的時間少兩成。洛叔會在對的時候，報錯的路名。' },
  dj: { name: '老朋友點播', desc: '競速獎金多兩成，起跑時氮氣全滿。對手抗議過，大聲公把抗議當廣告播了。' },
};
/** 委託人 = 接案來電第一個開口的人 */
const lead = (t) => { const x = typeof t.call === 'function' ? t.call({}) : t.call, s = (x || []).find((q) => typeof q === 'string') || ''; return s.slice(0, s.indexOf(':')); };
export const CONTACTS = Object.keys(FAVOR).map((id) => { const { name, role, col } = CLIENTS[id]; return { id, name, role, col, jobs: Object.keys(SIDE).filter((k) => lead(SIDE[k]) === id).sort(), perk: FAVOR[id] }; });
const WHO = Object.fromEntries(CONTACTS.map((c) => [c.id, c])), NEED = Object.fromEntries(PERKS.map((p) => [p.id, p.lv])), brief = (s) => s.split('。')[0];

export class Rep {
  constructor(game) { this.g = game; this.q = []; this.t = 0; this.lv = this.level; this.pals = new Set(CONTACTS.filter((c) => this.friend(c.id)).map((c) => c.id)); }
  get level() { return levelOf(this.g.data?.rep); }
  has(id) { return this.level >= (NEED[id] ?? Infinity); }
  done(job) { const D = this.g.data; return D?.story?.f?.['x_' + job] === 1 || D?.best?.[job] != null; }
  progress(id) { const J = WHO[id]?.jobs || []; return { done: J.filter((j) => this.done(j)).length, total: J.length }; }
  friend(id) { const J = WHO[id]?.jobs; return !!J && J.every((j) => this.done(j)); }
  /** 任務資料的 lock = 需要的等級；主線與完成過的永遠不鎖 */
  locked(m) { return m?.lock > this.level && !m.story && m.best == null && !this.done(m.id) ? `聲望 ${m.lock} 級解鎖` : null; }

  // ---------- 各系統來問的倍率 ----------
  /** 改裝價格 */
  get price() { return (this.has('fence') ? 0.9 : 1) * (this.g.turf?.perk('harbor') ? 0.8 : 1); }
  /** 任務酬勞 */
  pay(type) { return 1 + (this.has('name') ? 0.2 : this.has('tip') ? 0.1 : 0) + (type === 'race' && this.friend('dj') ? 0.2 : 0); }
  /** 氮氣恢復 */
  get gas() { return this.has('gas') ? 1.25 : 1; }
  /** 犯案累積的通緝 */
  get crime() { return this.has('blur') ? 0.8 : 1; }
  /** 換彈時間、車載武器散熱 */
  get reload() { return this.has('hands') ? 0.8 : 1; }
  get cool() { return this.has('hands') ? 1.25 : 1; }
  /** 被包圍幾秒算被捕、罰款 */
  get hold() { return this.has('legend') ? 4.5 : 3; }
  get fine() { return this.has('legend') ? 0.5 : 1; }
  /** 躲藏時間 */
  get hide() { return this.friend('luo') ? 0.8 : 1; }
  /** 撞擊損傷、修車費 */
  get armor() { return this.friend('po') ? 0.85 : 1; }
  get repair() { return this.g.turf?.perk('harbor') ? 0 : this.friend('po') ? 0.7 : 1; }
  /** 恢復：提早幾秒開始、速度 */
  get early() { return this.friend('lu') ? 2 : 0; }
  get mend() { return this.friend('lu') ? 1.3 : 1; }
  /** 駭入小遊戲的時間、解鎖車門要幾倍時間 */
  get hack() { return (this.friend('hui') ? 1.25 : 1) * (this.g.turf?.perk('corp') ? 1.2 : 1); }
  get pick() { return this.friend('hui') ? 0.75 : 1; }
  /** 叫車速度 */
  get valet() { return this.friend('man') ? 1.25 : 1; }

  // ---------- 通知 ----------
  /** 聲望或完成紀錄變動之後呼叫：剛拿到的特權、人情與新委託各提示一次 */
  sync() {
    const a = this.lv, b = this.level, P = PERKS.filter((p) => p.lv > a && p.lv <= b), C = CONTACTS.filter((c) => !this.pals.has(c.id) && this.friend(c.id)); this.lv = b; for (const c of C) this.pals.add(c.id); if (P.length || C.length) this.g.applyUpgrades?.();
    if (b > a && !P.length) this.say(`街頭聲望提升至 ${b} 級`, 2400); for (const p of P) this.say(`聲望 ${p.lv} 級，解鎖「${p.name}」：${brief(p.desc)}`);
    const M = b > a ? (this.g.missions || []).filter((m) => m.lock > a && m.lock <= b && !m.story && !this.done(m.id)) : []; if (M.length) this.say(`新委託找上門：${M.map((m) => m.name).join('、')}`, 3600);
    for (const c of C) this.say(`${c.name}成為你的朋友：${brief(c.perk.desc)}`, 5200);
  }
  /** 畫面一次只放得下一則提示，同時發生的要排隊 */
  say(text, ms = 4600) { this.q.push({ text, ms }); this.update(0); }
  update(dt) { this.t = Math.max(0, this.t - dt); if (this.t > 0 || !this.q.length) return; const o = this.q.shift(); this.t = o.ms / 1000; this.g.emit('toast', o); }
}
