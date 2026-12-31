// 路人搭話：靠近任何一個路人都能講兩句。不鎖鏡頭、不進劇情紀錄；語氣看個性、正在做的事、地區、天氣、你的名聲，連續煩同一個人會不耐煩。
import { districtOf } from './city.js';
import { hours } from './hours.js';
const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), REACH = 2.1;
/** 個性：n 冷淡或沒禮貌、m 普通、y 友善 */
const MOOD = {
  n: ['幹嘛？', '我認識你嗎？', '不買，謝謝。', '走開，我在忙。', '看什麼看。', '你擋到我的光了。', '問路去問機器。', '我沒零錢。有也不給你。', '講重點。……沒重點？那再見。', '你站太近了。', '不要跟我講話，我今天已經跟兩個人講過話了。', '嘖。', '你誰啊？算了，我不想知道。', '你的鞋子好吵。', '要傳教的話，我信睡覺。', '離我遠一點，你身上有輪胎味。'],
  m: ['嗯？喔，沒事。', '今天也在下雨。', '你也睡不著？', '路口那台販賣機會吃錢，小心。', '我在等人。她每次都遲到。', '聽說前面又在修路。修了三年。', '你有沒有聞到麵的味道？', '這條街以前比較安靜。', '借過，謝謝。', '我只是出來透透氣。空氣沒有比較好。', '房租又漲了。', '你知道現在幾點嗎？……算了，知道也不會早睡。', '剛剛有台車開好快，嚇死我。', '我忘記我要去哪裡了。', '那面招牌少一個字，少好久了，都沒人發現。', '明天要早起。我每天都這樣講。', '我的貓不見了。牠其實常常不見。', '你看起來很像我一個同事。他也不太講話。'],
  y: ['嗨！雨鞋不錯喔。', '你好啊。難得有人主動打招呼。', '要不要傘？我有兩把，一把是壞的。', '路上小心，今天車子都開很快。', '你笑起來應該滿好看的。試試看？', '前面轉角的麵攤很好吃，跟他說不要香菜。', '祝你今天順利。剩兩個小時也算今天。', '我今天領薪水，看誰都順眼！', '我剛剛撿到一顆鈕扣。是不是你的？', '你是第一個跟我講話的人。今天，不是這輩子。'],
};
/** 正在做的事 */
const DOING = {
  sit: ['這裡有人坐。……沒有啦，你坐。', '我就坐一下。已經坐一小時了。', '腳好痠。', '椅子是濕的，我已經放棄了。'], text: ['等我打完這句。', '不要偷看我螢幕。', '他已讀不回。你說，這是什麼意思？'], call: ['噓，我在講電話。', '等一下，……沒有，有個怪人在跟我說話。'], drink: ['這罐喝起來像電池。', '要喝嗎？開玩笑的，我不分人。'],
  fix: ['不要碰，會電。', '昨天才修好，今天又壞。它跟我有仇。', '你有沒有十號扳手？'], cook: ['要吃什麼？今天只有這個。', '等一下，火很大。', '不要站那裡，會噴到油。'], guard: ['這裡不能停留。', '請往前走。', '我站八小時，你站八秒就想聊天？', '沒什麼好看的。真的，我看了一整天。'],
  angry: ['你來評評理！', '這是我們的事，你走開。', '你也覺得他很過分，對吧？'], laugh: ['哈哈哈，你剛剛有看到嗎？', '沒事沒事，你不會懂的。'], dance: ['來啊，一起跳！', '我不會跳，可是沒人看得出來。', '不要停下來，停下來會冷。'], photo: ['你擋到了，往左一點。', '幫我們拍一張好不好？……算了，你手會抖。'],
  drunk: ['我沒有醉。是路在動。', '你有兩個欸。', '我愛這座城市。我恨這座城市。……廁所在哪裡？'], crouch: ['我在找東西。隱形眼鏡。', '不要踩到我。'],
};
const PLACE = {
  corp: ['識別證呢？沒有的話，走快一點。', '我十分鐘後要開會，開會討論為什麼會這麼多。', '這裡連樹都是租的。'], neontown: ['這裡的燈從來不關。我窗簾換了四次。', '觀光客？往那邊拍比較好看。'], lotus: ['皮夾收好。我是好心才講。', '你最好不要問我住哪裡。', '這裡只要不看人就沒事。你一直在看人。'],
  harbor: ['海風很鹹，車子容易鏽，你要常洗。', '碼頭晚上不要亂走，吊車看不到你。', '船誤點了。它沒說為什麼。'], coast: ['聽得到海嗎？要很安靜才聽得到。', '摩天輪以前會轉的。真的。'],
};
/** 只在某個時段說的話 */
const HOUR = {
  dawn: ['早。……你是剛起床，還是還沒睡？', '第一班車永遠比我早一分鐘走。', '這個時間醒著的，不是送報的，就是後悔的。', '招牌還沒關，太陽已經來了，兩個都不肯讓。', '我掃街。你們晚上很會丟。', '早餐還沒好。急什麼，天才剛亮。', '清晨最安靜。你一講話就不安靜了。'],
  day: ['我午休只有二十分鐘，你已經用掉一分鐘。', '白天的霓虹看起來好累，跟我一樣。', '好亮。我忘了這座城市有天空。', '我在上班。站在這裡也算上班。', '酒吧還沒開。我只是剛好路過，第三次。', '太陽出來了，灰塵也看得到了。', '下午還有一個會，討論上午那個會。', '警察白天很勤勞。你開慢一點。'],
  dusk: ['下班了。明天的事，明天的我會恨我。', '天空這個顏色是免費的，快看。', '再十分鐘招牌就全亮了，我每天都等。', '塞車塞成這樣，不如用走的。我就是用走的。', '麵攤開始排隊了，我聞得到。', '白天的人要回家，晚上的人剛出門。我兩個都是。'],
};
/** 天亮之後說不通的話 */
const DARK = new Set(['你也睡不著？', '祝你今天順利。剩兩個小時也算今天。', '明天要早起。我每天都這樣講。', '你知道現在幾點嗎？……算了，知道也不會早睡。']);
const RAIN = ['下成這樣你還有心情聊天？', '我褲管全濕了。', '氣象說不會下雨。氣象每天都這樣說。'];
const FAME = ['等等……你是不是那個開車的？', '我聽過你。廣播一直在講。', '你本人比較矮。', '我表弟很崇拜你。我叫他不要學。'];
/** 這一區有你的頂樓：LAND 有幾棟；OWNER 整區都是你的 */
const LAND = ['聽說上面那棟換老闆了。', '最近收保護費的人變少了，怪怪的。', '頂樓的燈換顏色了，比較好看。', '那群人搬走了？終於。'], OWNER = ['老、老闆好。', '這一帶現在是你的？那路燈可以修一下嗎？', '以前這裡晚上不敢走，現在……還是不敢，不過好一點。', '我媽叫我跟你說謝謝。', '你就是他們說的那個人？比較矮。', '販賣機最近都有找零，是你叫它們的嗎？'];
const WANTED = ['我什麼都沒看到！', '警察在找的不會是你吧？', '拜託不要站在我旁邊。', '往那邊跑，他們剛走。'];
/** 同一個人被一直煩：第二次、第三次、之後 */
const AGAIN = { n: [['又是你。', '你沒別的事做嗎？'], ['我要叫人了喔。', '滾。'], ['……']], m: [['嗯，還有事嗎？', '剛剛不是說完了？'], ['我真的要走了。', '你滿孤單的，對不對。'], ['……再見。']], y: [['哈哈，你還在啊。', '還要聊嗎？可以啊。'], ['我朋友在等我，下次聊！', '你好像很需要朋友。我懂。'], ['掰掰！真的掰掰。']] };
const CSS = '#say{position:absolute;left:50%;bottom:20%;transform:translateX(-50%);max-width:min(520px,calc(100vw - 32px));padding:7px 18px 8px 14px;background:rgba(9,8,11,.82);border-left:3px solid var(--ink);clip-path:polygon(0 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%);font-size:17px;line-height:1.45;pointer-events:none}#say[hidden]{display:none}#say b{color:var(--dim);font-size:13px;margin-right:10px;font-weight:600}.meet #say,#hud:has(#call:not([hidden])) #say{display:none}.touch #say{bottom:26%;font-size:16px}@media(max-width:700px){.touch #say{bottom:auto;top:304px}}@media(min-width:701px){#hud:has(#gig:not([hidden])) #say{bottom:auto;top:calc(50% + min(92px,15vh) + 56px)}.touch #hud:has(#gig:not([hidden])) #say{max-width:min(372px,calc(100vw - 460px))}}'; // 準星下的狀態面板在的時候，字幕排到它下面

export class Chat {
  /** o：game people pl foot audio E */
  constructor(o) { Object.assign(this, o); this.left = 0; this.last = []; this.who = null; const st = document.createElement('style'); st.textContent = CSS; document.head.append(st); this.el = document.createElement('div'); this.el.id = 'say'; this.el.hidden = true; document.getElementById('hud').append(this.el); }
  /** 面前最近的路人 */
  find() {
    const p = this.pl; if (!p.foot || this.foot.busy || this.foot.h > 1.2) return null; const s = Math.sin(p.yaw), c = Math.cos(p.yaw); let b = null, bd = REACH; for (const q of this.people.list) { if (!q.on || q.foe || q.fear > 0 || q.mode === 'dodge' || q.mode === 'roam' || Math.abs(q.y - p.y) > 1.2) continue; const x = q.x - p.x, z = q.z - p.z, d = hyp(x, z); if (d < bd && d > 0.05 && (x * s + z * c) / d > 0.62) { b = q; bd = d; } } return b;
  }
  get prompt() { if (this.left > 1.2) return null; const q = this.find(); return q ? { t: '搭話', k: 'say', p: q } : null; }
  mood(q) { const v = (q.seed * 7.31) % 1; return v < 0.36 ? 'n' : v < 0.76 ? 'm' : 'y'; }
  line(q) {
    const m = this.mood(q), n = (q.said = (q.said || 0) + 1), day = hours.period, g = this.game, R = Math.random, get = (L) => { const F = L.filter((x) => !this.last.includes(x) && (day === 'night' || !DARK.has(x))), A = F.length ? F : L, x = A[Math.floor(R() * A.length)]; this.last.push(x); if (this.last.length > 24) this.last.shift(); return x; };
    if (n > 1) return get(AGAIN[m][Math.min(n - 2, 2)]); if (g.heatP >= 1) return get(WANTED);
    const act = q.at?.kind === 'guard' ? 'guard' : q.at?.kind === 'vend' ? 'cook' : q.text || q.act === 'text' ? 'text' : q.arm === 'drink' ? 'drink' : q.seat ? 'sit' : { dance2: 'dance', stagger: 'drunk', excite: 'laugh' }[q.act] || q.act; if (DOING[act] && (q.mode !== 'walk' || act === 'text') && R() < 0.85) return get(DOING[act]);
    { const T = g.turf, k = districtOf(q.x, q.z), own = T?.perk(k), some = !own && T?.zone(k).some((d) => T.dens.cleared(d)); if (own && R() < 0.24) return get(OWNER); if (some && R() < 0.12) return get(LAND); }
    if (g.state.level >= 4 && R() < 0.16) return get(FAME); if (this.E.U.uRain.value > 0.3 && !q.umb && R() < 0.14) return get(RAIN); if (HOUR[day] && R() < 0.3) return get(HOUR[day]); if (R() < 0.24) return get(PLACE[districtOf(q.x, q.z)] || MOOD.m); return get(MOOD[m]);
  }
  press(q) {
    const t = this.line(q), m = this.mood(q), n = q.said, T = Math.max(2.4, 1.2 + t.length * 0.13); this.el.innerHTML = '<b>路人</b><span></span>'; this.el.lastChild.textContent = t; this.el.hidden = false; this.left = T; this.who = q; this.audio?.sfx?.('talk');
    if (!q.seat && !q.cross && q.at?.kind !== 'vend') this.people.react(q, n > 2 || (m === 'n' && n > 1) ? 'angry' : m === 'y' ? 'excite' : 'talk', T, 0, true); // 停下來、轉向你
    if (n > 2 && q.mode === 'stand' && !q.at) q.hold = Math.min(q.hold, T + 0.5); return true; // 被煩到走掉
  }
  update(dt) { if (this.left <= 0) return; const q = this.who, p = this.pl; if ((this.left -= dt) <= 0 || !q?.on || q.fear > 0 || hyp(q.x - p.x, q.z - p.z) > 9) { this.left = 0; this.el.hidden = true; } }
}
