// 主線：開車時的來電、限時回應、訊息紀錄與三個結局。只處理流程，不碰 DOM；畫面端讀 view、接 onUi。
// 台詞寫法：'說話者:內容'；{ c: [[選項, 旗標, 回應]…], d: [沉默時的旗標, 回應] }；函式會收到旗標 f，回傳台詞陣列。
import { CLIENTS, SIDE } from './side.js';
export const CAST = {
  ...CLIENTS,
  mai: { name: '麥姨', role: '中間人', col: '#fcee0a', look: 0 }, ye: { name: '夜鶯', role: '車載語音', col: '#25e6f0', look: -1 }, hua: { name: '阿樺', role: '改裝師', col: '#ff9a3c', look: 1 },
  fox: { name: '緋狐', role: '街頭車手', col: '#ff4d6a', look: 2 }, holt: { name: '霍蘭', role: 'VANTA 資產回收部', col: '#c9d3dd', look: 3 }, log: { name: '五號測試道', role: '行車紀錄', col: '#8f88a0', look: -1 },
};
export const CHAPTERS = ['別人的車', '她留下的路', '天亮以前'];
const HUA = [-0.66, 0.16];

// pass：經過即可、不必停車的點；hot：到第一個點之後引來警方；at 與 pts 的座標寫法和 game.js 的任務相同
export const STEPS = [
  { id: 's1', ch: 0, name: '借來的車', type: 'delivery', at: [-0.5, 0, 0, 1], pts: [[-0.5, 0.5], [-0.16, 0.5]], pass: [0], goals: ['沿路往南開', '把車開到麥姨店門口'], reward: 400, desc: '買家不接電話。先把車開去給麥姨看。',
    call: ['mai:車還熱著吧？別熄火，我長話短說。', 'mai:那台 VANTA R，是我叫你從停車塔開出來的。買家今晚本來要驗貨。', 'mai:現在買家不接電話了。這種事通常只有兩種原因，兩種我都不喜歡。', 'mai:把車開來我店裡。慢慢開，就當你是車主。'],
    start: ['ye:導航啟動。前方直行。', 'ye:更正。前面以前有一間花店，門口的燈總是壞的。', { c: [['妳是誰？', { ask: 1 }, ['ye:車載語音，代號夜鶯。', 'ye:……這是手冊上的答案。']], ['導航就好，別聊天。', { ask: 0 }, ['ye:收到。', 'ye:如果花店還在，我再告訴你。']]], d: [{}, ['ye:不說話也行。開這台車的人大多不說話。']] }],
    cp: { 1: ['ye:你煞車比他們溫柔。', 'ye:「他們」是誰……紀錄裡沒有。真奇怪。'] },
    done: ['mai:車很漂亮。你的臉色就差了點。', 'mai:買家的公寓清空了，連牆上的釘子都拔走。收得這麼乾淨的，全城只有一家。', 'mai:VANTA 的資產回收部。先別回家，等我電話。'], sms: 'mai:湯算我的。車不算。' },
  { id: 's2', ch: 0, name: '沒有買家', type: 'delivery', at: [-0.16, 0.66, 1, 1], pts: [[0.33, 0.66], HUA], hot: 2, goals: ['去舊洗車場燒掉追蹤器', '把車開到阿樺的車庫'], reward: 800, desc: '車底有東西在滴答。燒掉它，然後跑。',
    call: ['mai:車底有追蹤器，我的人聽見它在滴答。', 'mai:紅蓮區有間舊洗車場，那裡的機器能把它燒掉。燒掉的那一刻，他們就會知道。', 'mai:甩乾淨了再去霓虹町找阿樺。別把尾巴帶進人家店裡。'],
    start: ['ye:車底有兩個發射器。一個是他們的。', 'ye:另一個是我。抱歉，我一直在哼歌。'], cp: { 1: ['ye:追蹤器離線。附近有警車在加速。', 'ye:他們的頻道叫我「七號資產」。我比較喜歡夜鶯。'] },
    done: ['hua:天啊，這是原型車。市面上那些只是長得像。', 'hua:車讓我看一晚。不是看引擎，是看她。', 'hua:你沒聽錯，我說的是「她」。'], sms: 'mai:阿樺很少說「天啊」。上次說的時候，我們搬了家。' },
  { id: 's3', ch: 0, name: '第四十一條', type: 'delivery', at: [-0.66, 0.33, 0, 1], pts: [[-0.66, 0.66], [-0.33, 0.83], [-0.33, 0.33]], pass: [0, 1], goals: ['開著車，聽阿樺說', '繼續開', '找個路口停下來'], reward: 500, desc: '阿樺打開了黑盒子，不敢當著她的面講。',
    call: ['hua:我把黑盒子打開了。這件事我不敢當著她的面講。', 'hua:這樣吧，你開車，我把她的麥克風關掉幾分鐘。'],
    start: ['hua:好，她聽不見了。', 'hua:盒子裡不是語音程式，是一個人。沈夜，VANTA 的試車手，三年前死在五號測試道。', 'hua:合約第四十一條：殉職者的意識副本歸公司所有。她簽過名。他們每個人都簽過。', 'hua:副本會損耗。每次點火就少一點。先丟名字，再丟路。'],
    cp: { 1: ['hua:麥克風等一下就會打開。你要告訴她嗎？', { c: [['我會告訴她。', { told: 1 }, ['hua:……好。那你慢慢講。', 'ye:剛才斷線了幾分鐘。你們在說我，對吧？', 'ye:沈夜。……沈夜。念起來像別人的名字。', 'ye:謝謝你。討厭的是，我相信你。']], ['先別讓她知道。', { told: 0 }, ['hua:我懂。我只是不確定，這是為了她還是為了我們。', 'ye:剛才斷線了幾分鐘。你的心跳變快了。', 'ye:沒關係。等你想說的時候再說。']]], d: [{ told: 0 }, ['hua:不回答也是一種回答。', 'ye:……剛才斷線了幾分鐘。外面還在下雨嗎？']] }] },
    done: ['hua:有個辦法能拖慢損耗：讓她想起東西。走過的路，開過的彎。', 'hua:換車也行，我把盒子跟你的鑰匙配對了。你開哪台，她就在哪台。'], sms: 'hua:我把第四十一條印出來貼在廁所。每天看一次，免得哪天覺得它很合理。' },

  { id: 's4', ch: 1, name: '花店的路', type: 'delivery', at: [-0.33, 0, 1, 1], pts: [[-0.66, -0.16], [-0.83, 0.33], [-0.33, 0.5]], pace: 18, soft: true, goals: ['找到花店', '她記得的那個路口', '最後一個地方'], reward: 900, desc: '三個她還記得的地方。訊號會跑掉，得快一點。',
    call: ['ye:我可以打給你嗎？我就在車上，但這樣比較正式。', 'ye:我想起三個地方。訊號會跑掉，得快一點。', 'ye:逾時也沒關係。只是……能多撿一點是一點。'], start: ['ye:第一個是花店。我記得燈，不記得花。'],
    cp: { 1: ['ye:到了。……現在是一間義眼診所。', 'ye:門口的燈還是壞的。是這裡沒錯。'], 2: ['ye:這個路口，有人在副駕駛座笑得很大聲。', 'ye:紅色外套。我都叫那個人「狐狸」。'] },
    done: (f) => (f.told ? ['ye:我會買一束花放在儀表板上，一路開到花掉光。那是我，是沈夜，不是手冊。', 'ye:你告訴我的那個名字，現在合身一點了。'] : ['ye:有個人會買花放在儀表板上，一路開到花掉光。', 'ye:我說「有個人」。可是我記得那花的味道。', 'ye:你早就知道了，是不是？']), sms: 'hua:損耗慢下來了。你們做了什麼？繼續做。' },
  { id: 's5', ch: 1, name: '緋狐的賭局', type: 'race', at: [0.33, 0.5, 0, 1], pts: [[0.33, 0.83], [0.83, 0.83], [0.83, 0.33], [0.33, 0.33]], skill: 32, reward: 1200, desc: '沈夜以前的隊友要看看你配不配聽後面的事。',
    call: ['fox:你就是開那台車的人。別緊張，要搶我早就搶了。', 'fox:原本坐那個位子的人是我隊友。她死的那天，我在終點等她。', 'fox:跑一場。贏不贏隨你，我只看你怎麼開。'], start: ['fox:她從來不讓車。你也別讓。'],
    cp: { 2: ['ye:紅色那台，是狐狸。', 'ye:出彎會抬一下油門。三年了還是這樣。'] },
    done: (f, r) => [r?.pos === 1 ? 'fox:……出彎那一下，是她教你的吧。' : 'fox:輸了還笑？行，你跟她一樣討人厭。', 'fox:五號測試道那天，煞車警告亮了四十秒。控制室叫她繼續開。', 'fox:紀錄還鎖在車裡，密碼是她的招牌彎。別問我，我學不會。'], sms: 'fox:她欠我一頓飯。你替她記著。' },
  { id: 's6', ch: 1, name: '她的簽名', type: 'drift', at: [0.5, 0.16, 0, 1], target: 2400, limit: 75, reward: 1000, desc: '用她的招牌甩尾，打開鎖住的行車紀錄。',
    call: ['ye:狐狸說的那個彎，我知道怎麼開。身體知道。', 'ye:可是我沒有身體了。借我你的手。'], start: ['ye:進彎晚一點。再晚一點。……現在。'], when: { 28: ['ye:對，就是這樣。輪胎在唱歌。'] }, fail: ['ye:沒關係，再來一次。我有的是時間。……算了，不好笑。'],
    done: ['ye:解開了。……裡面有錄音。', 'log:控制室：「煞車警告是感測器誤報。繼續。」', 'log:沈夜：「不是誤報，我已經踩到底了。」', 'log:控制室：「繼續。投資人在看。」', 'ye:原來我最後一句話，是在跟人吵架。'], sms: 'fox:我聽了錄音。聽了十一次。' },
  { id: 's7', ch: 1, name: '合法持有', type: 'chase', at: [0.5, -0.33, 0, 1], heat: 3, reward: 1500, desc: '霍蘭報了失竊。把整個分局甩在後面。',
    call: ['holt:晚安。我是 VANTA 資產回收部的霍蘭。別掛，我付得起你的時間。', 'holt:你車上有一筆公司財產。合法取得，合法持有，有她本人的簽名。', 'holt:開回來，兩萬元，今晚的事都沒發生過。', { c: [['你們當年賠她家多少？', { holt: 0 }, ['holt:依照合約，零元。你看，我對你已經很大方了。']], ['我考慮一下。', { holt: 1 }, ['holt:明智。多數人考慮到最後，答案都一樣。']]], d: [{ holt: 2 }, ['holt:沉默。我就當你在算錢。']] }, 'holt:考慮的時候，警方會陪著你。我正要報失竊。'],
    start: ['ye:他說的合法是真的。我記得那支筆，公司送的，很好寫。', 'ye:甩掉他們。拜託。'], fail: ['ye:他們還沒把我拔走。再試一次。'],
    done: ['mai:霍蘭親自打電話，表示他沒有別的牌了。', 'mai:再往前一步，就不是送貨了。想清楚。'], sms: 'holt:報價在天亮前有效。' },

  { id: 's8', ch: 2, name: '備份室', type: 'delivery', at: [0.33, 0.16, 1, -1], pts: [[0, -0.16], HUA], hot: 3, goals: ['到 VANTA 總部卸貨口', '把密鑰帶給阿樺'], reward: 2000, desc: '沈夜的原始密鑰在 VANTA 總部。有人會把鑰匙圈弄丟。',
    call: ['hua:VANTA 總部有間備份室，沈夜的原始密鑰在裡面。沒有它，她哪裡都去不了。', 'hua:我朋友在那裡擦地板。今晚鑰匙圈會「掉」在卸貨口。', 'hua:拿到就跑，甩乾淨再來找我。'],
    start: ['ye:我在那棟樓裡待了三年。沒有窗戶。'], cp: { 1: ['ye:拿到了。……架上還有四十六把。四十六個人。', 'ye:開車。先開車。'] },
    done: ['hua:密鑰是真的。這代表她現在有選擇了。', 'hua:也代表你有。這比較麻煩。', { c: [['其他四十六個人呢？', { more: 1 }, ['hua:……你把鑰匙圈整串拿來了？', 'hua:好。我找個地方藏起來。一次救一個，不然我們會先瘋掉。']], ['先顧好她。', { more: 0 }, ['hua:嗯。我也是這樣告訴自己的。']]], d: [{ more: 0 }, ['hua:你也在想那四十六把吧。我也是。']] }], sms: 'mai:聽說 VANTA 今晚很多人加班。' },
  { id: 's9', ch: 2, name: '沒有目的地', type: 'delivery', at: [-0.66, 0, 0, -1], pts: [[-0.66, -0.5], [-0.33, -0.83], [0.16, -0.83], [0.16, -0.5]], pass: [0, 1, 2], goals: ['陪她開一段', '繼續開', '繼續開', '找個路口停下來'], reward: 0, desc: '大概只能到天亮。她想先兜個風。',
    call: ['ye:阿樺算過了，損耗比預期快。大概到天亮。', 'ye:先別決定什麼。陪我開一段路好嗎？沒有目的地的那種。'],
    start: ['ye:以前試車前一晚，我都會去繞外環。把明天可能會忘記的事，先記一遍。', 'ye:你有想記住的東西嗎？', { c: [['這條路。', { keep: 1 }, ['ye:好。那我也記這條。']], ['妳的聲音。', { keep: 2 }, ['ye:……你這樣講，我會捨不得的。']]], d: [{ keep: 0 }, ['ye:安靜也可以。我記下來了。']] }],
    cp: { 1: ['ye:VANTA 會把我修好，裝進下一台車。我會很新，也不會記得你。'], 2: ['ye:海岸有座舊電塔，能把我送進全城的路網。哪裡都是我，也哪裡都不是我。', 'ye:或者什麼都不做，在外環開到天亮。'] },
    done: ['ye:我有想要的答案。但我不說，說了就變成你在替我做事。', 'ye:方向盤在你手上。一直都是。'], sms: 'hua:不管你選哪個，我都不會問。' },
  { id: 's10', ch: 2, name: '天亮以前', type: 'delivery', at: [0, -0.5, 0, -1], final: true, reward: 0, desc: '把車開去哪裡，就是哪裡。',
    call: ['mai:霍蘭開了價，阿樺架好了塔，狐狸在外環等。', 'mai:我幹這行三十年，沒見過一台車讓這麼多人睡不著。', 'mai:上車吧。開去哪裡，就是哪裡。'], start: ['ye:你決定。路上想改也可以。', { nav: true }], fail: ['ye:天還沒亮。再來一次。'],
    ways: [
      { id: 'back', name: 'VANTA 總部', hint: '還車，兩萬元', pts: [[0, -0.16]], goals: ['把車還給 VANTA'], reward: 20000, done: (f) => [f.holt === 1 ? 'holt:我說過，考慮到最後，答案都一樣。' : 'holt:準時。我欣賞。', 'holt:錢已經到了。她會得到最好的維護。', 'ye:……沒關係。你開車還是比他們溫柔。', 'ye:導航啟動。您好，我是夜鶯，很高興為您服務。'] },
      { id: 'free', name: '海岸電塔', hint: '放她進路網', pts: [[-0.5, -0.66], [-1, -0.83]], hot: 3, goals: ['到海岸接上阿樺的線路', '把車開到塔下'], done: (f) => ['ye:我看得見整座城市。每一盞紅燈都在等人。', 'ye:花店門口那盞燈，我修好了。', ['ye:你沒說話的那段路，我也帶著。', 'ye:那條路，我也帶著。', 'ye:換我記住你的聲音。'][f.keep ?? 0], 'ye:走吧。一路都是綠燈。'], cp: { 1: ['hua:接上了，上傳需要時間。VANTA 一定會來。', 'hua:甩開他們，再把車開到塔下。'] } },
      { id: 'stay', name: '外環', hint: '陪她開到天亮', pts: [[1, 0], [1, -1], [-1, -1], [-1, 1], [0, 1]], pass: [0, 1, 2, 3], goals: ['開上外環', '沿外環往北', '沿著海岸往西', '往南', '最後一段'], done: ['ye:花店……門口的……', 'ye:前方直行。', 'fox:她到最後都沒讓車。'], cp: { 1: ['fox:她以前都在這裡熱身。前面的路我幫你清了。', 'ye:外環。……你真的很懂我。'], 2: ['ye:我剛剛忘記你的名字了。沒關係，我記得你的油門。'], 3: ['ye:海是什麼顏色？', 'ye:別告訴我。我想用猜的。'], 4: ['ye:天空的顏色變了。是不是？'] } },
    ] },
];
export const ENDS = {
  back: { name: '物歸原主', livery: '七號資產', text: (f) => ['兩萬元入帳，沒有一塊錢是假的。', '三週後，新款 VANTA R 在展示間亮相，用很好聽的聲音向每個人問好。你路過時按了一下喇叭，它朝你轉過來，停了一秒。', '也許只是感測器。', f.more ? '阿樺把那串鑰匙圈藏在車庫牆裡。你們都沒有再提起。' : '麥姨還是會打來派工作。只是她不再問你車好不好開。'] },
  free: { name: '一路綠燈', livery: '夜鶯', text: (f) => ['VANTA 在黑盒子裡只找到一首哼到一半的歌。', '從那天起，你開過的路口很少等紅燈。麥姨說是運氣，阿樺什麼都沒說。', f.more ? '三週後的凌晨，VANTA 備份室的門自己打開了。全城四十六個路口同時轉成綠燈。' : '備份室裡還有四十六把密鑰。有時候你會在紅燈前多停一下，覺得有人在提醒你。'] },
  stay: { name: '外環', livery: '沈夜', text: (f) => ['天亮的時候，車上只剩下導航。它念路名的方式很標準。', '緋狐在五號測試道的圍牆噴上她的名字。現在每個試車手簽約之前，都會先問那是誰。', f.more ? '第一個拒簽第四十一條的人，是帶著那串鑰匙圈的影片走進會議室的。' : 'VANTA 把牆漆白了三次。', '你在儀表板上放了一束花，一路開到花掉光。'] },
};

const LINES = (x, f, r) => (typeof x === 'function' ? x(f, r) : x) || [];
const FRESH = () => ({ i: 0, called: false, f: {}, end: null, ends: [], log: [] });
export class Story {
  /** game：Game 實例；onUi(kind, data)：ring / line / choice / quiet / sms / ending */
  constructor(game) {
    this.g = game; this.onUi = () => {}; this.q = []; this.line = null; this.choice = null; this.left = 0; this.wait = 4; this.ring = 0; this.after = null;
    const s = game.data.story, d = (this.s = FRESH()); if (s && typeof s === 'object') { if (Number.isInteger(s.i)) d.i = Math.max(0, Math.min(STEPS.length, s.i)); d.called = !!s.called; if (s.f && typeof s.f === 'object') for (const k in s.f) if (Number.isFinite(s.f[k])) d.f[k] = s.f[k]; d.end = ENDS[s.end] ? s.end : null; if (Array.isArray(s.ends)) d.ends = Object.keys(ENDS).filter((k) => s.ends.includes(k)); if (Array.isArray(s.log)) d.log = s.log.filter((l) => Array.isArray(l) && typeof l[1] === 'string').slice(-200); }
    game.data.story = d; this.steps = STEPS.map((m) => { const p = game.place(m); p.story = true; p.typeName = '主線'; if (m.ways) p.ways = m.ways.map((w) => ({ ...w, pts: w.pts.map((q) => { const [a, b] = game.node(q); return { x: a * game.P, z: b * game.P }; }) })); return p; }); if (d.i >= STEPS.length && !d.end) d.i = STEPS.length - 1; if (this.step && d.called) this.unlock(true);
  }
  get step() { return this.steps[this.s.i] || null; }
  get busy() { return !!(this.line || this.choice || this.ring > 0 || this.q.length); }
  save() { this.g.persist(); }
  put(who, text, kind) { this.s.log.push(kind ? [who, text, kind] : [who, text]); if (this.s.log.length > 200) this.s.log.splice(0, 40); }
  say(x, r) { this.q.push(...LINES(x, this.s.f, r)); }
  clear() { this.q = []; this.line = this.choice = this.after = null; this.left = 0; this.ring = 0; this.onUi('quiet'); }
  unlock(quiet) { const m = this.step, g = this.g; if (!m || g.missions.includes(m)) return; g.missions.unshift(m); if (!g.cur && !g.way) g.setWaypoint(m.x, m.z); if (!quiet) this.onUi('unlock', m); }
  /** 打斷目前的對話；上一個任務的收尾（簡訊、結局）照樣送達 */
  cut() { const f = this.after, call = this.calling; this.calling = false; this.clear(); if (f && !call) f(); }
  /** 支線：接案來電、途中對話、結尾與訊息。看過結尾之後重玩就不再重播 */
  side(type, d, t) {
    const F = this.s.f, k = 'x_' + d.id, old = F[k]; if (type === 'accept') { this.cut(); this.seen = new Set(); this.say(old ? [`${this.lead(t)}:又是你。老規矩，路線一樣。`] : t.call); }
    else if (type === 'drop' || (type === 'fail' && d.quit)) this.cut(); else if (type === 'fail') { this.cut(); this.say(t.fail || [`${this.lead(t)}:沒關係，再來一次。`]); } else if (old && type !== 'complete') return;
    else if (type === 'start') this.say(t.start); else if (type === 'checkpoint') { const x = t.cp?.[d.i]; if (x) { this.q = this.q.filter((q) => q.c); this.say(x); } }
    else if (type === 'complete') { this.cut(); if (old) return; this.say(t.done, { pos: d.pos, late: d.late }); F[k] = 1; this.wait = Math.max(this.wait, 9); if (t.sms) this.after = () => { const [a, b] = split(typeof t.sms === 'function' ? t.sms(F) : t.sms); this.put(a, b, 'sms'); this.save(); this.onUi('sms', { who: a, text: b }); }; this.save(); }
  }
  lead(t) { return split(LINES(t.call, this.s.f).find((x) => typeof x === 'string'))[0]; }
  /** 遊戲事件（由 Game.emit 轉來） */
  on(type, d) {
    const sid = type === 'checkpoint' ? this.g.cur?.m.id : type === 'drop' ? this.sid : d.id; if (['accept', 'start', 'checkpoint', 'fail', 'complete', 'drop'].includes(type) && SIDE[sid]) { this.sid = sid; this.side(type, { ...d, id: sid }, SIDE[sid]); return; }
    const m = this.step; if (!m || d.id !== m.id && !(type === 'checkpoint' && this.g.cur?.m === m)) return;
    if (type === 'fail' && d.quit) { this.clear(); return; } if (type === 'start') { this.clear(); this.seen = new Set(); this.say(m.start); }
    else if (type === 'checkpoint') this.say((this.g.cur.way || m).cp?.[d.i]);
    else if (type === 'fail') { this.clear(); this.say(m.fail || ['ye:沒關係。回到起點，我們再走一次。']); }
    else if (type === 'complete') {
      const w = d.way; this.say((w || m).done, { pos: d.pos }); this.g.missions = this.g.missions.filter((q) => q !== m);
      const s = this.s; s.i++; s.called = false; this.wait = 7; if (w) { s.end = w.id; if (!s.ends.includes(w.id)) s.ends.push(w.id); this.after = () => this.onUi('ending', w.id); } else if (m.sms) this.after = () => { const [a, b] = split(m.sms); this.put(a, b, 'sms'); this.save(); this.onUi('sms', { who: a, text: b }); }; this.save();
    }
  }
  answer(i) { // i 為 null 代表沉默
    const c = this.choice; if (!c) return false; if (c.nav) { const cur = this.g.cur; if (i == null || !cur?.open?.[i]) return false; this.aim(i); this.choice = null; this.onUi('quiet'); return true; }
    const o = i == null ? c.d && ['……', ...c.d] : c.c[i]; if (i != null && !o) return false; this.choice = null; if (o) { Object.assign(this.s.f, o[1]); this.put('you', o[0]); this.q.unshift(...o[2]); this.save(); } this.left = 0; this.onUi('quiet'); return true;
  }
  aim(i) { const c = this.g.cur; if (!c?.open?.[i]) return; c.aim = i; this.g.rt = this.g.mt = 0; this.g.publish(); }
  skip() { if (this.ring > 0) this.ring = 0.01; else if (this.line) this.left = 0; else return false; return true; }
  update(dt) {
    const g = this.g, m = this.step, c = g.cur, w = c && (c.m === m ? m.when : !this.s.f['x_' + c.m.id] && SIDE[c.m.id]?.when); if (w) for (const t in w) if (c.t > t && !this.seen?.has(t)) { (this.seen ||= new Set()).add(t); this.say(w[t]); }
    if (this.choice) { if (this.choice.nav) { if (!c?.open) { this.choice = null; this.onUi('quiet'); } } else if ((this.left -= dt) <= 0) this.answer(null); return; }
    if (this.ring > 0) { if ((this.ring -= dt) <= 0) { this.say(m.call); this.calling = true; this.after = () => { this.calling = false; this.s.called = true; this.unlock(); this.save(); }; this.next(); } return; }
    if (this.line && (this.left -= dt) > 0) return; if (this.line || this.q.length) { this.next(); return; }
    if (this.after) { const f = this.after; this.after = null; f(); return; }
    if (!m || this.s.called || c || g.book || g.heatP >= 1 || g.dead > 0) return; if ((this.wait -= dt) > 0) return; this.ring = 2.6; this.onUi('ring', split(LINES(m.call, this.s.f)[0])[0]);
  }
  next() {
    this.line = null; const x = this.q.shift(); if (x === undefined) { this.onUi('quiet'); if (this.s.log.length) this.save(); return; }
    if (x.c || x.nav) { this.choice = x; this.left = this.total = 14; this.onUi('choice', x); return; }
    const [who, text] = split(x); this.line = { who, text }; this.left = Math.max(2.2, 1 + text.length * 0.15); this.put(who, text); this.onUi('line', this.line);
  }
  /** 結局之後：回到最後的抉擇，或整個重來（保留已解鎖的結局） */
  rewind(all) { if (this.g.cur) return false; const ends = this.s.ends; this.clear(); this.g.missions = this.g.missions.filter((q) => !q.story); if (all) { Object.assign(this.s, FRESH(), { ends }); this.wait = 3; } else { this.s.i = STEPS.length - 1; this.s.end = null; this.s.called = true; this.g.clearWaypoint(); this.unlock(); } this.save(); return true; }
}
const split = (s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; };
