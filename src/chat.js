// 路人搭話：靠近任何一個路人都能講兩句。不鎖鏡頭、不進劇情紀錄；語氣看個性、正在做的事、地區、天氣、你的名聲，連續煩同一個人會不耐煩。
import { districtOf } from './city.js';
import { hours } from './hours.js';
const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), REACH = 2.1;
/** 個性：n 冷淡或沒禮貌、m 普通、y 友善 */
const MOOD = {
  n: ['你想幹什麼？', '我認識你嗎？', '我不買東西，謝謝。', '走開，我在忙。', '看什麼看？', '你擋到我的光了。', '要問路就去問機器。', '我沒有零錢。有也不會給你。', '說重點。沒有重點？那就再見。', '你站得太近了。', '別跟我說話，我今天已經跟兩個人說過話了。', '嘖。', '你是誰？算了，我不想知道。', '你的鞋子很吵。', '你要傳教的話，我信睡覺。', '離我遠一點，你身上有輪胎的味道。'],
  m: ['嗯？喔，沒事。', '今天又在下雨。', '你也睡不著嗎？', '路口那台販賣機會吃錢，你小心一點。', '我在等人。她每次都遲到。', '聽說前面又在修路，已經修了三年。', '你有沒有聞到麵的味道？', '這條街以前比較安靜。', '借過一下，謝謝。', '我只是出來透透氣。外面的空氣也沒有比較好。', '房租又漲了。', '你知道現在幾點嗎？算了，知道了我也不會早睡。', '剛剛有輛車開得好快，嚇死我了。', '我忘記我要去哪裡了。', '那面招牌少了一個字，過了好幾年都沒有人發現。', '明天要早起。我每天都這樣說。', '我的貓不見了。牠常常這樣，晚餐前就會回來。', '你長得很像我一個同事。他也不太說話。'],
  y: ['嗨！你的雨鞋不錯。', '你好啊，很少有人主動跟我打招呼。', '你要傘嗎？我有兩把，有一把是壞的。', '路上小心，今天大家都開得很快。', '你應該多笑一下，真的。', '前面轉角的麵攤很好吃，記得跟他說不要香菜。', '祝你今天順利，雖然今天只剩兩個小時。', '我今天領薪水，看誰都順眼！', '我剛剛撿到一顆鈕扣，是不是你掉的？', '你是今天第一個跟我說話的人。'],
};
/** 正在做的事 */
const DOING = {
  sit: ['這裡有人坐。……沒有，你坐吧。', '我只是坐一下，已經坐一個小時了。', '我的腳好痠。', '椅子是濕的，我已經放棄了。'], text: ['等我把這句打完。', '別偷看我的螢幕。', '他已讀不回。你說這是什麼意思？'], call: ['噓，我在講電話。', '等一下。……沒有，有個怪人在跟我說話。'], drink: ['這罐喝起來像電池。', '你要喝嗎？開玩笑的，我不分給別人。'],
  fix: ['別碰，會觸電。', '昨天才修好，今天又壞了，它一定跟我有仇。', '你有沒有十號扳手？'], cook: ['你要吃什麼？今天只有這個。', '等一下，火開得很大。', '別站在那裡，油會噴到你。'], guard: ['這裡不能停留。', '請往前走。', '我已經站了八個小時，別找我聊天。', '沒什麼好看的，我看了一整天了。'],
  angry: ['你來評評理！', '這是我們的事，你走開。', '你也覺得他很過分，對不對？'], laugh: ['哈哈哈，你剛剛有沒有看到？', '沒事，說了你也不會懂。'], dance: ['來啊，一起跳！', '我不會跳，可是沒有人看得出來。', '別停下來，停下來會冷。'], photo: ['你擋到了，往左邊一點。', '你可以幫我們拍一張嗎？……算了，你的手會抖。'],
  drunk: ['我沒有醉，是路在動。', '你有兩個。', '我愛這座城市。我恨這座城市。……廁所在哪裡？'], crouch: ['我在找我的隱形眼鏡。', '別踩到我。'],
};
const PLACE = {
  corp: ['你的識別證呢？沒有的話就走快一點。', '我十分鐘後要開會，討論為什麼要開這麼多會。', '這裡連樹都是租來的。'], neontown: ['這裡的燈從來不關，我的窗簾已經換了四次。', '你是觀光客嗎？往那邊拍比較好看。'], lotus: ['把皮夾收好，我是好心才告訴你。', '別問我住在哪裡。', '在這裡別一直盯著人看。你現在就在盯著我。'],
  harbor: ['海風很鹹，車子容易生鏽，你要常洗。', '別在碼頭亂走，吊車看不到你。', '船誤點了，沒有人告訴我為什麼。'], coast: ['你聽得到海嗎？要很安靜才聽得到。', '摩天輪以前會轉，我坐過。'],
};
/** 只在某個時段說的話 */
const HOUR = {
  dawn: ['早安。你是剛起床，還是還沒睡？', '第一班車每天都比我早一分鐘開走。', '這個時間還醒著的，只有送報的人跟我。', '招牌還沒關，太陽就出來了，我的眼睛好痛。', '我是掃街的。你們晚上真的很會丟東西。', '早餐還沒好，天才剛亮，你急什麼？', '早上本來很安靜，直到你開口。'],
  day: ['我的午休只有二十分鐘，你已經用掉一分鐘了。', '白天的霓虹燈看起來很累，跟我一樣。', '好亮，我都忘了這座城市有天空。', '我在上班，站在這裡也算上班。', '酒吧還沒開。我只是剛好路過，今天第三次了。', '太陽出來之後，到處都看得到灰塵。', '下午還有一個會，要討論早上那個會。', '警察白天很認真，你開慢一點。'],
  dusk: ['終於下班了。別跟我提明天。', '你看天空的顏色，看這個不用錢。', '再過十分鐘招牌就會全部亮起來，我每天都在這裡等。', '塞成這樣，我乾脆下車用走的。', '麵攤開始排隊了，我聞得到。', '白天上班的人要回家了，我才正要出門。'],
};
/** 天亮之後說不通的話 */
const DARK = new Set(['你也睡不著嗎？', '祝你今天順利，雖然今天只剩兩個小時。', '明天要早起。我每天都這樣說。', '你知道現在幾點嗎？算了，知道了我也不會早睡。']);
const RAIN = ['雨下這麼大，你還有心情聊天？', '我的褲管全濕了。', '氣象說不會下雨。氣象每天都這樣說。'];
const FAME = ['等一下，你是不是那個開車的？', '我聽過你，廣播一直在講你的事。', '你本人比較矮。', '我表弟很崇拜你，我叫他別學。'];
/** 這一區有你的頂樓：LAND 有幾棟；OWNER 整區都是你的 */
const LAND = ['聽說上面那棟換老闆了。', '最近沒什麼人來收保護費，我反而睡不好。', '頂樓的燈換了顏色，我覺得比較好看。', '那群人終於搬走了？'], OWNER = ['老、老闆好。', '這一帶現在是你的嗎？那盞路燈可以修一下嗎？', '以前我晚上不敢走這裡。現在還是不敢，不過好一點了。', '我媽要我跟你說謝謝。', '你就是他們說的那個人嗎？你比我想的矮。', '販賣機最近都會找零了，是你叫它們找的嗎？'];
const WANTED = ['我什麼都沒看到！', '警察在找的人該不會是你吧？', '拜託你別站在我旁邊。', '往那邊跑，他們剛走。'];
/** 同一個人被一直煩：第二次、第三次、之後 */
const AGAIN = { n: [['又是你。', '你沒有別的事可以做嗎？'], ['我要叫人了。', '滾。'], ['……']], m: [['嗯，還有事嗎？', '我們剛剛不是說完了嗎？'], ['我真的要走了。', '你是不是很寂寞？'], ['……再見。']], y: [['哈哈，你還在啊。', '你還想聊嗎？可以啊。'], ['我朋友在等我，下次再聊！', '你好像很需要朋友，我懂。'], ['再見！真的再見！']] };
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
