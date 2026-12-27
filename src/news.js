// 路況與新聞快報：自由行駛時偶爾播一則，內容看玩家做過的事（支線、主線進度、聲望）。只有字幕與提示音，不打斷操作。
// need(f, g)：f 是劇情旗標（x_<任務> 表示做完），g 是 Game；沒寫 need 的是墊檔；at 是只在哪個時段播（late＝深夜，night 含深夜）。看過的記在存檔，墊檔可以重播。
import { hours } from './hours.js';
const DJ = '大聲公夜播', NW = '霓港快報', TR = '路況中心';
const past = (id) => (f, g) => { const S = g.story, i = S.steps.findIndex((m) => m.id === id); return i >= 0 && S.s.i > i; };
export const NEWS = [
  // ---------- 支線 ----------
  { id: 'd1', need: (f) => f.x_d1, by: DJ, t: ['有聽眾問，凌晨送麵那台車是誰開的，為什麼湯一滴都沒灑。', '滷叔不肯說。他只說那碗麵不收錢。'] },
  { id: 'd3', need: (f) => f.x_d3, by: NW, t: ['市立醫院護理人員今日起輪班上限改為二十小時。', '起因是一張照片：樓梯間、空麵碗、一位睡著的護理師。'] },
  { id: 'd2', need: (f) => f.x_d2, by: NW, t: ['一名天生失明的市民今晨在雨中站了一個小時。', '路人問他要不要傘。他說不用，他在看。'] },
  { id: 'd4', need: (f) => f.x_d4, by: DJ, t: ['點播時間。這首搖籃曲，是海岸一位先生點給媽媽的。', '他說媽媽今天下午叫對了他的名字。'] },
  { id: 'd5', need: (f) => f.x_d5, by: NW, t: ['電力公司表示，某棟老公寓連續多日零用電，懷疑電表故障。', '住戶表示電表沒有故障。住戶都在笑。'] },
  { id: 'd6', need: (f) => f.x_d6, by: NW, t: ['昨夜五個街區同時傳出下課鐘聲，來源不明。', '警方接獲兩百通來電，沒有一通是抱怨。'] },
  { id: 'd7', need: (f) => f.x_d7, by: DJ, t: ['地下市集有人種出番茄了，真的番茄。', '排隊的人很多。她說不賣，但是可以聞一下。'] },
  { id: 'd8', need: (f) => f.x_d8, by: TR, t: ['尖塔停車場提醒：螺旋坡道請慢行。', '本公告由代客泊車小滿錄製，錄製地點為三樓。他要我強調，是三樓。'] },
  { id: 'd9', need: (f) => f.x_d9, by: TR, t: ['霓虹井底層出現一支沒有主人的手電筒。', '請不要拿走。它在等下一個不敢下去的人。'] },
  { id: 'r3', need: (f) => f.x_r3 && !f.x_r5, by: DJ, t: ['這個星期，之字刀鋒那條路上多了一束花。', '沒有署名。我知道是誰，我不說。'] },
  { id: 'r5', need: (f) => f.x_r5, by: DJ, t: ['今晚多了一位共同主持人。他話不多，請大家多包涵。', '「……大家好。慢一點也沒關係。」'] },
  { id: 'r6', need: (f) => f.x_r6, by: TR, t: ['天際快速道路接縫處請靠左，比較平。', '資料來源：阿土，隧道工，退休後第四天上班。'] },
  { id: 'r7', need: (f) => f.x_r7, by: NW, t: (f) => (f.street ? ['風箏大道拆遷案延後半年。開發商表示遺憾。', '該街居民表示，他們買了更大聲的喇叭。'] : ['風箏大道拆遷案如期進行。', '工人回報，路面少了一塊，形狀很整齊，像是被人撿走的。']) },
  { id: 'r8', need: (f) => f.x_r8, by: TR, t: ['環城快速道路測速照相拍到一位七旬女性駕駛。', '她來電要求加洗八張。'] },
  { id: 'f3', need: (f) => f.x_f3, by: NW, t: ['碼頭自動吊車今日啟用，三分鐘後停機。', '工程師說找不到鑰匙。碼頭工人說他們也不知道。'] },
  { id: 'c2', need: (f) => f.x_c2, by: NW, t: ['西區強制搬遷案，法院裁定帳目計算錯誤，全案撤銷。', '判決書引用了門上的一張紙條。'] },
  { id: 'c3', need: (f) => f.x_c3, by: NW, t: ['警方調度紀錄外流進入第三天，局長第二次道歉。', '第一次道歉的對象是媒體。第二次是紀錄上的每一個名字。'] },
  { id: 'w1', need: (f) => f.x_w1, by: DJ, t: ['錦鯉廣場那三台「天氣資訊」機，今晚第一次報了天氣。', '報的是下雨。準得讓人有點感動。'] },
  { id: 'w4', need: (f) => f.x_w4, by: NW, t: ['碼頭邊的老公寓恢復通訊，十九戶同時打了電話回家。', '電信公司一度以為遭到攻擊。'] },
  { id: 'w7', need: (f) => f.x_w7, by: DJ, t: ['擱淺灣那座停了十九年的摩天輪，昨晚亮了一下。', '只有一下。有人說看到上面坐了兩個人。'] },
  { id: 'w8', need: (f) => f.x_w8, by: NW, t: ['尖塔街區遠端門診開張，首日看診一百四十人。', '醫師無照，病人無怨。衛生單位表示正在找地址。'] },
  { id: 'w9', need: (f) => f.x_w9, by: NW, t: ['某融資公司宣布欠款名單遺失，九千人的債務無法追討。', '公司懇請民眾主動還款。截至目前，零人。'] },
  // ---------- 主線 ----------
  { id: 's2', need: past('s2'), by: NW, t: ['VANTA 發言人表示，公司沒有車輛失竊。', '同一時間，VANTA 懸賞尋找一台沒有失竊的車。'] },
  { id: 's5', need: past('s5'), by: DJ, t: ['緋狐昨晚跑完一場，在終點坐了很久。', '我問等誰。那邊說，以前的習慣。'] },
  { id: 's7', need: past('s7'), by: NW, t: ['警方出動大批警力追捕一台原型車，無功而返。', '分局表示這是演習。這是本週第三次演習。'] },
  { id: 's8', need: past('s8'), by: NW, t: ['VANTA 總部昨夜備份室遭人闖入，公司強調「沒有損失任何人」。', '記者追問為什麼用「人」這個字，發言人結束了記者會。'] },
  { id: 'free', need: (f, g) => g.story.s.end === 'free', by: TR, t: ['全城號誌今日運作正常，比正常還正常。', '花店門口那盞壞了很多年的燈，也修好了。沒有人報修。'] },
  { id: 'back', need: (f, g) => g.story.s.end === 'back', by: NW, t: ['新款 VANTA R 上市，語音系統廣受好評。', '有車主反映，它在下雨天會自己哼歌。公司表示將修正。'] },
  { id: 'stay', need: (f, g) => g.story.s.end === 'stay', by: DJ, t: ['清晨五點，有人看見一台車在外環慢慢開，儀表板上放著花。', '我們今天不播廣告。'] },
  // ---------- 聲望 ----------
  { id: 'lv3', need: (f, g) => g.state.level >= 3, by: DJ, t: ['最近街上有個名字，問十個人有三個聽過。', '另外七個說沒聽過，但是把聲音壓低了。'] },
  { id: 'lv5', need: (f, g) => g.state.level >= 5, by: DJ, t: ['有人在紅蓮區牆上畫了一台車，畫得很快，也很像。', '警察來問是誰。大家都說，是一台車。'] },
  { id: 'lv8', need: (f, g) => g.state.level >= 8, by: NW, t: ['本台收到投書，要求以那位駕駛的名字命名一條路。', '市府表示要先知道名字。投書者表示，那就算了。'] },
  // ---------- 占地盤 ----------
  { id: 't1', need: (f, g) => g.turf?.mine.length >= 1, by: DJ, t: ['有一棟頂樓的燈，昨晚換了顏色。', '樓下的住戶說，今天沒有人來收保護費。他有點不習慣。'] },
  { id: 't5', need: (f, g) => g.turf?.mine.length >= 5, by: NW, t: ['警方表示，近日幫派衝突「明顯減少」，原因不明。', '記者問是不是有人在處理。警方說，不是他們。'] },
  { id: 'tcorp', need: (f, g) => g.turf?.data.won.corp, by: NW, t: ['消音社宣布停止營業。公告沒有聲音。', '本台確認過，不是設備問題。'] },
  { id: 'tneon', need: (f, g) => g.turf?.data.won.neontown, by: DJ, t: ['霓虹町所有販賣機，今天起打八折。', '大牙嫂說是老闆的意思。我問老闆是誰，她笑得少一顆牙。'] },
  { id: 'tharb', need: (f, g) => g.turf?.data.won.harbor, by: TR, t: ['鏽港聯外道路恢復暢通，四輛貨車已經拖離。', '車主沒有出面，只留了一台黑色廂型車給「那個人」。'] },
  { id: 'tlot', need: (f, g) => g.turf?.data.won.lotus, by: DJ, t: ['紅蓮區有人撿到一把紅傘，會漏水。', '傘柄上刻了兩個字：慢走。'] },
  { id: 'tcoa', need: (f, g) => g.turf?.data.won.coast, by: NW, t: ['擱淺灣居民目擊兩個人從九十公尺高的樓頂飛下來。', '一個人在跑，另一個人比較快。'] },
  { id: 'tall', need: (f, g) => g.turf?.data.wins >= 1, by: DJ, t: ['十五棟頂樓，今晚同一個顏色。我從電台窗戶看出去，很整齊。', '這座城市換過很多老闆。這一個，好像會自己開車。'] },
  // ---------- 墊檔 ----------
  { id: 'z1', by: TR, t: ['目前雨勢穩定，也就是說，不會停。'] },
  { id: 'z2', by: TR, t: ['中央大道車流正常。有一台車逆向，他說是大家逆向。'] },
  { id: 'z3', by: NW, t: ['市府宣布今日空氣品質「可以呼吸」，較昨日進步。'] },
  { id: 'z4', at: 'night', by: DJ, t: ['現在時間，很晚。還在開車的朋友，前面有滷叔的攤子。'] },
  { id: 'z5', by: NW, t: ['VANTA 提醒您：購車前請詳閱合約。', '全文共四百頁。第四十一條在第三百九十八頁。'] },
  { id: 'z6', by: TR, t: ['高架列車誤點四分鐘。站務員說，是列車在看海。'] },
  { id: 'z7', at: 'night', by: DJ, t: ['有聽眾問我為什麼都不睡。', '因為你也還沒睡啊。'] },
  // ---------- 時段 ----------
  { id: 'm1', at: 'dawn', by: TR, t: ['早安。環城快速道路目前順暢，請把握接下來的十分鐘。'] },
  { id: 'm2', at: 'dawn', by: NW, t: ['清潔隊今晨在霓虹町掃出四百把雨傘。', '其中三百九十把是壞的。另外十把，也快了。'] },
  { id: 'm3', at: 'dawn', by: DJ, t: ['天亮了，我的班結束了。接班的人還沒來。', '所以，早安，還是我。'] },
  { id: 'm4', at: 'dawn', by: NW, t: ['氣象單位表示今天會有日出。', '能不能看到，要看你住幾樓。'] },
  { id: 'n1', at: 'day', by: TR, t: ['日間巡邏已加強，超速請三思。', '第三思的時候，他們通常已經在你後面了。'] },
  { id: 'n2', at: 'day', by: NW, t: ['天際中樞午休人潮出現，電梯平均等候十一分鐘。', '午休三十分鐘。請自行計算。'] },
  { id: 'n3', at: 'day', by: NW, t: ['有民眾檢舉太陽過亮，影響招牌收看。', '市府表示會轉達。'] },
  { id: 'e1', at: 'dusk', by: TR, t: ['下班車潮出現，中央大道回堵。', '前面沒有事故。前面只是也有人要回家。'] },
  { id: 'e2', at: 'dusk', by: DJ, t: ['招牌開始亮了，一面一面的。', '最後亮的那一面是我們電台。燈管老了，請給它一點時間。'] },
  { id: 'l1', at: 'late', by: DJ, t: ['這個時間還在聽的，我大概都認識。', '第四個路口等紅燈的那位，沒有車，你可以走了。……好，你很守規矩。'] },
  { id: 'l2', at: 'late', by: NW, t: ['深夜新聞：沒有新聞。', '編輯要我念滿十五秒。謝謝收聽。'] },
  { id: 'l3', at: 'late', by: TR, t: ['目前路上車輛很少，警車也很少。', '這不是建議，這是路況。'] },
];

const CSS = `#news{position:absolute;left:22px;bottom:24px;max-width:min(430px,calc(100vw - 340px));padding:7px 16px 8px 12px;background:rgba(9,8,11,.78);border-left:3px solid var(--y);clip-path:polygon(0 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%);pointer-events:none;text-shadow:none;animation:open .18s steps(1)}#news[hidden]{display:none}#news b{display:block;color:var(--y);font-size:13px;letter-spacing:.08em}#news p{margin:1px 0 0;font-size:15px;line-height:1.45}#hud:has(#call:not([hidden])) #news,.foot.touch #news,.no-pop #news{display:none}.touch #news{left:50%;transform:translateX(-50%);bottom:12px;max-width:calc(100vw - 370px)}.touch #news p{font-size:14px}@media(max-width:700px){.touch #news{bottom:auto;top:304px;max-width:calc(100vw - 24px);width:max-content}}`;
export class News {
  /** o：game store audio；第一則在上路約 40 秒後，之後每 2.5～3.5 分鐘一則 */
  constructor(o) {
    Object.assign(this, o); this.on = this.store.get('nh-news') !== '0'; this.wait = 40; this.q = []; this.left = 0; try { const s = JSON.parse(this.store.get('nh-newsed') || '[]'); this.seen = new Set(Array.isArray(s) ? s : []); } catch { this.seen = new Set(); }
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); this.el = document.createElement('div'); this.el.id = 'news'; this.el.hidden = true; this.el.innerHTML = '<b></b><p></p>'; document.getElementById('hud').append(this.el);
  }
  set(v) { this.on = !!v; this.store.set('nh-news', v ? '1' : '0'); if (!v) this.stop(); }
  stop() { this.q = []; this.left = 0; this.el.hidden = true; }
  /** 沒播過的優先（最近發生的排前面）；都播過了就放墊檔，不重複上一則 */
  pick() {
    const g = this.game, f = g.story.s.f, ok = (n) => { try { return !n.need || n.need(f, g); } catch { return false; } }, fresh = NEWS.filter((n) => n.need && !this.seen.has(n.id) && ok(n)); if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    const w = hours.period, now = NEWS.filter((n) => n.at && n.id !== this.last && (n.at === 'late' ? hours.late : n.at === w));
    const z = NEWS.filter((n) => !n.need && !n.at && n.id !== this.last).concat(now, w === 'night' ? [] : now); return z[Math.floor(Math.random() * z.length)];
  }
  play(n) { const t = typeof n.t === 'function' ? n.t(this.game.story.s.f) : n.t; this.last = n.id; this.q = [...t]; this.el.firstChild.textContent = n.by; if (n.need) { this.seen.add(n.id); this.store.set('nh-newsed', JSON.stringify([...this.seen])); } this.audio?.sfx?.('ui'); this.next(); }
  next() { const s = this.q.shift(); if (s === undefined) return this.stop(); this.el.lastChild.textContent = s; this.left = Math.max(3.4, 1.4 + s.length * 0.16); this.el.hidden = false; }
  update(dt) {
    const g = this.game, busy = !this.on || !g.school.open('news') || g.cur || g.heatP >= 1 || g.dead > 0 || g.pl.foot || g.story.busy || g.story.calling; if (!this.el.hidden) { if (busy) return this.stop(); if ((this.left -= dt) <= 0) this.next(); return; }
    if (busy) { this.wait = Math.max(this.wait, 8); return; } if ((this.wait -= dt) > 0) return; this.wait = 150 + Math.random() * 60; this.play(this.pick());
  }
}
