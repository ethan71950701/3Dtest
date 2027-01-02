// 路況與新聞快報：自由行駛時偶爾播一則，內容看玩家做過的事（支線、主線進度、聲望）。只有字幕與提示音，不打斷操作。
// need(f, g)：f 是劇情旗標（x_<任務> 表示做完），g 是 Game；沒寫 need 的是墊檔；at 是只在哪個時段播（late＝深夜，night 含深夜）。看過的記在存檔，墊檔可以重播。
import { hours } from './hours.js';
const DJ = '大聲公夜播', NW = '霓港快報', TR = '路況中心';
const past = (id) => (f, g) => { const S = g.story, i = S.steps.findIndex((m) => m.id === id); return i >= 0 && S.s.i > i; };
export const NEWS = [
  // ---------- 支線 ----------
  { id: 'd1', need: (f) => f.x_d1, by: DJ, t: ['有聽眾問那輛送麵的車是誰開的，為什麼湯一滴都沒灑！', '我去問滷叔，他叫我少管閒事！'] },
  { id: 'd3', need: (f) => f.x_d3, by: NW, t: ['市立醫院宣布護理人員輪班上限改為二十小時。', '起因是一張照片，有位護理師抱著空麵碗在樓梯間睡著了。'] },
  { id: 'd2', need: (f) => f.x_d2, by: NW, t: ['一名男子在雨中站了一個小時，民眾擔心他身體不適而報案。', '他告訴警方他剛裝了新眼睛，還沒看夠。'] },
  { id: 'd4', need: (f) => f.x_d4, by: DJ, t: ['接下來是搖籃曲！海岸的一位先生點給他媽媽！', '他說媽媽今天叫對了他的名字！'] },
  { id: 'd5', need: (f) => f.x_d5, by: NW, t: ['一棟老公寓連續多日沒有用電紀錄，電力公司懷疑電表故障。', '住戶表示電表很正常，並且拒絕讓人進去檢查。'] },
  { id: 'd6', need: (f) => f.x_d6, by: NW, t: ['五個街區同時傳出下課鐘聲，來源不明。', '警方接到兩百通電話，全都在問能不能再放一次。'] },
  { id: 'd7', need: (f) => f.x_d7, by: DJ, t: ['地下市集有人種出番茄了，是真的番茄！', '她說不賣，但是排隊可以聞一下！'] },
  { id: 'd8', need: (f) => f.x_d8, by: TR, t: ['尖塔停車場提醒您，螺旋坡道請慢行。', '本公告由代客泊車員小滿在三樓錄製。他要求我們一定要說是三樓。'] },
  { id: 'd9', need: (f) => f.x_d9, by: TR, t: ['霓虹井停車場底層有一支手電筒，請不要拿走。', '那是留給下一個不敢下去的人用的。'] },
  { id: 'r3', need: (f) => f.x_r3 && !f.x_r5, by: DJ, t: ['之字刀鋒那條路上多了一束花，沒有署名！', '我知道是誰放的，但是我答應過不說！'] },
  { id: 'r5', need: (f) => f.x_r5, by: DJ, t: ['節目多了一位共同主持人！他話很少，大家多包涵！', '他說：「大家好。慢一點也沒關係。」'] },
  { id: 'r6', need: (f) => f.x_r6, by: TR, t: ['天際快速道路的接縫處請靠左行駛，那邊比較平。', '以上由隧道工阿土提供。他已經退休了，還是每天來上班。'] },
  { id: 'r7', need: (f) => f.x_r7, by: NW, t: (f) => (f.street ? ['風箏大道拆遷案延後半年，開發商表示遺憾。', '當地居民表示他們會用這半年買更大的喇叭。'] : ['風箏大道拆遷案如期動工。', '工人回報路面少了一塊，切口很整齊，像是有人帶回家了。']) },
  { id: 'r8', need: (f) => f.x_r8, by: TR, t: ['環城快速道路的測速照相拍到一位七旬女性駕駛。', '她打電話來，要求加洗八張。'] },
  { id: 'f3', need: (f) => f.x_f3, by: NW, t: ['碼頭的自動吊車正式啟用，三分鐘後停機。', '工程師說找不到鑰匙，碼頭工人說他們也沒看到。'] },
  { id: 'c2', need: (f) => f.x_c2, by: NW, t: ['西區強制搬遷案因為帳目計算錯誤，遭法院撤銷。', '判決書附上了一張貼在門上的紙條。'] },
  { id: 'c3', need: (f) => f.x_c3, by: NW, t: ['警方調度紀錄外流進入第三天，局長二度道歉。', '他念完了紀錄上的每一個名字，一共花了四個小時。'] },
  { id: 'w1', need: (f) => f.x_w1, by: DJ, t: ['錦鯉廣場那三台「天氣資訊」機第一次真的報了天氣！', '它們說會下雨，然後就下雨了！'] },
  { id: 'w4', need: (f) => f.x_w4, by: NW, t: ['碼頭邊的老公寓恢復通訊，十九戶同時打電話回家。', '電信公司一度以為遭到攻擊。'] },
  { id: 'w7', need: (f) => f.x_w7, by: DJ, t: ['擱淺灣那座停了十九年的摩天輪亮了一下！', '有人說上面坐了兩個人，我不信，可是有三個人都這樣說！'] },
  { id: 'w8', need: (f) => f.x_w8, by: NW, t: ['尖塔街區的遠端門診開張，第一天看了一百四十位病人。', '醫師沒有執照，衛生單位表示正在找地址。'] },
  { id: 'w9', need: (f) => f.x_w9, by: NW, t: ['一家融資公司遺失欠款名單，九千人的債務無法追討。', '公司呼籲民眾主動還款，目前還沒有人響應。'] },
  // ---------- 主線 ----------
  { id: 's2', need: past('s2'), by: NW, t: ['VANTA 發言人表示公司沒有車輛失竊。', 'VANTA 同時懸賞尋找一輛沒有失竊的車。'] },
  { id: 's5', need: past('s5'), by: DJ, t: ['緋狐跑完比賽以後在終點坐了很久！', '我問在等誰，結果被罵了一頓！'] },
  { id: 's7', need: past('s7'), by: NW, t: ['警方出動大批警力追捕一輛原型車，最後空手而回。', '分局表示這是演習，本週已經是第三次。'] },
  { id: 's8', need: past('s8'), by: NW, t: ['VANTA 總部備份室遭人闖入，公司強調「沒有損失任何人」。', '記者追問為什麼說「人」，發言人隨即結束記者會。'] },
  { id: 'free', need: (f, g) => g.story.s.end === 'free', by: TR, t: ['全城的紅綠燈運作正常，本中心已經沒有事情可以報告。', '花店舊址門口的燈也修好了，但是沒有人報修過。'] },
  { id: 'back', need: (f, g) => g.story.s.end === 'back', by: NW, t: ['新款 VANTA R 上市，語音系統廣受好評。', '有車主反映它下雨天會自己哼歌，公司表示將盡快修正。'] },
  { id: 'stay', need: (f, g) => g.story.s.end === 'stay', by: DJ, t: ['有人在外環看到一輛車慢慢開，儀表板上放著花。', '……這一段我們不進廣告。'] },
  // ---------- 聲望 ----------
  { id: 'lv3', need: (f, g) => g.state.level >= 3, by: DJ, t: ['最近街上一直有人在講同一位駕駛！', '我問了十個人，七個說沒聽過，而且講得很小聲！'] },
  { id: 'lv5', need: (f, g) => g.state.level >= 5, by: DJ, t: ['有人在紅蓮區的牆上畫了一輛車，畫得很像！', '警察來問車主是誰，全街的人都說不會開車！'] },
  { id: 'lv8', need: (f, g) => g.state.level >= 8, by: NW, t: ['有民眾投書，要求用一位駕駛的名字替道路命名。', '市府要求先提供姓名，投書人隨即撤回申請。'] },
  // ---------- 占地盤 ----------
  { id: 't1', need: (f, g) => g.turf?.mine.length >= 1, by: DJ, t: ['有一棟頂樓的燈換了顏色！', '樓下的老闆說沒有人來收保護費，他把錢數好了不知道要給誰！'] },
  { id: 't5', need: (f, g) => g.turf?.mine.length >= 5, by: NW, t: ['警方表示近日幫派衝突明顯減少，原因不明。', '記者詢問是否為警方的功勞，警方表示不方便回答。'] },
  { id: 'tcorp', need: (f, g) => g.turf?.data.won.corp, by: NW, t: ['消音社宣布停止營業，並且發布了一段沒有聲音的公告。', '本台已經檢查過設備，設備沒有問題。'] },
  { id: 'tneon', need: (f, g) => g.turf?.data.won.neontown, by: DJ, t: ['霓虹町的販賣機全部打八折！', '大牙嫂說是新老闆的意思，她笑的時候少了一顆牙！'] },
  { id: 'tharb', need: (f, g) => g.turf?.data.won.harbor, by: TR, t: ['鏽港聯外道路恢復暢通，四輛貨車已經拖走。', '車主沒有出面，只留下一輛黑色廂型車，說要給「那個人」。'] },
  { id: 'tlot', need: (f, g) => g.turf?.data.won.lotus, by: DJ, t: ['有人在紅蓮區撿到一把紅傘，會漏水！', '傘柄上刻著「慢走」，是誰的快來領！'] },
  { id: 'tcoa', need: (f, g) => g.turf?.data.won.coast, by: NW, t: ['擱淺灣居民目擊兩個人從九十公尺高的樓頂飛下來。', '目擊者表示前面那個人在逃，後面那個人比較快。'] },
  { id: 'tall', need: (f, g) => g.turf?.data.wins >= 1, by: DJ, t: ['十五棟頂樓的燈全都是同一個顏色！', '我們電台的房東剛剛打來，問要不要也換一下！'] },
  // ---------- 墊檔 ----------
  { id: 'z1', by: TR, t: ['目前雨勢穩定，也就是說不會停。'] },
  { id: 'z2', by: TR, t: ['中央大道有一輛車逆向行駛。駕駛表示逆向的是其他人。'] },
  { id: 'z3', by: NW, t: ['市府宣布今日空氣品質為「可以呼吸」，比昨天進步。'] },
  { id: 'z4', at: 'night', by: DJ, t: ['還在開車的朋友，前面有滷叔的攤子！報我的名字沒有打折，我試過了！'] },
  { id: 'z5', by: NW, t: ['VANTA 提醒您購車前請詳細閱讀合約。', '全文共四百頁，第四十一條在第三百九十八頁。'] },
  { id: 'z6', by: TR, t: ['高架列車誤點四分鐘。站務員說司機停下來看海。'] },
  { id: 'z7', at: 'night', by: DJ, t: ['有聽眾問我為什麼都不睡！', '你不是也還沒睡嗎？'] },
  // ---------- 時段 ----------
  { id: 'm1', at: 'dawn', by: TR, t: ['早安。環城快速道路目前順暢，大約還能維持十分鐘。'] },
  { id: 'm2', at: 'dawn', by: NW, t: ['清潔隊在霓虹町掃出四百把雨傘，其中三百九十把是壞的。', '剩下的十把已經被清潔隊員領走了。'] },
  { id: 'm3', at: 'dawn', by: DJ, t: ['天亮了，我下班了！接班的人還沒來！', '所以早安，還是我！'] },
  { id: 'm4', at: 'dawn', by: NW, t: ['氣象單位表示今天會有日出。', '住在三十樓以下的民眾請觀看轉播。'] },
  { id: 'n1', at: 'day', by: TR, t: ['日間巡邏已經加強，超速請三思。', '上一位三思的駕駛想到一半就被攔下來了。'] },
  { id: 'n2', at: 'day', by: NW, t: ['天際中樞的電梯在午休時間平均要等十一分鐘。', '午休一共三十分鐘。'] },
  { id: 'n3', at: 'day', by: NW, t: ['有民眾檢舉太陽太亮，害他看不清楚招牌。', '市府表示會轉達。'] },
  { id: 'e1', at: 'dusk', by: TR, t: ['下班車潮出現，中央大道開始回堵。', '前方沒有事故，大家只是都想回家。'] },
  { id: 'e2', at: 'dusk', by: DJ, t: ['招牌一面一面亮起來了！', '最後亮的那面是我們電台，燈管太老了，大家等它一下！'] },
  { id: 'l1', at: 'late', by: DJ, t: ['這個時間還在聽的，我大概都認識！', '第四個路口等紅燈的那位，旁邊沒有車，你可以走了！'] },
  { id: 'l2', at: 'late', by: NW, t: ['深夜新聞，目前沒有新聞。', '編輯要我念滿十五秒。'] },
  { id: 'l3', at: 'late', by: TR, t: ['目前路上車輛很少，警車也很少。', '以上只是路況，請不要當成建議。'] },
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
