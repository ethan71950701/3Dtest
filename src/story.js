// 主線：開車時的來電、限時回應、訊息紀錄與四個結局。只處理流程，不碰 DOM；畫面端讀 view、接 onUi。
// 台詞寫法：'說話者:內容'；{ c: [[選項, 旗標, 回應]…], d: [沉默時的旗標, 回應] }；函式會收到旗標 f，回傳台詞陣列。
import { CLIENTS, SIDE } from './side.js';
import { at } from './ways.js';
export const CAST = {
  ...CLIENTS,
  mai: { name: '麥姨', role: '中間人', col: '#fcee0a', look: 0 }, ye: { name: '夜鶯', role: '車載語音', col: '#25e6f0', look: -1 }, hua: { name: '阿樺', role: '改裝師', col: '#ff9a3c', look: 1 },
  tao: { name: '陶媽媽', role: '三號的母親', col: '#d8b4a0', look: -1 }, gu: { name: '顧工', role: '前控制室技師', col: '#9fb58a', look: -1 }, chuan: { name: '阿川', role: '想當試車手的人', col: '#f2b36b', look: -1 },
  fox: { name: '緋狐', role: '街頭車手', col: '#ff4d6a', look: 2 }, holt: { name: '霍蘭', role: 'VANTA 資產回收部', col: '#c9d3dd', look: 3 }, log: { name: '五號測試道', role: '行車紀錄', col: '#8f88a0', look: -1 },
};
export const CHAPTERS = ['別人的車', '她留下的路', '合法持有', '四十六個名字', '天亮以前'];
const HUA = [-0.66, 0.16];
const TAPE = { scene: 'tape', lines: ['log:控制室：「警告是誤報。繼續。」', 'log:沈夜：「我已經踩到底了。」'] };
// 每位委託人的支線。幫過的人會出現在主線裡：說句話，並讓那一段實際變容易
const JOBS = { lu: ['d1', 'd3', 'w1'], ke: ['d2', 'd4', 'w8'], hui: ['d5', 'd6', 'd7', 'w4', 'w9'], man: ['d8', 'd9', 'w2'], po: ['f1', 'f2', 'f3', 'r8', 'w3', 'w7'], luo: ['c1', 'c2', 'c3', 'w5'], dj: ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'w6'] };
const did = (f, who) => JOBS[who].filter((id) => f['x_' + id]).length, pals = (f) => Object.keys(JOBS).filter((k) => did(f, k)), names = (f) => pals(f).map((k) => CLIENTS[k].name).join('、'), NEED = 4;
/** 第四個結局：四十六把鑰匙都在、決定一起走，而且街上有夠多人願意借線 */
const crowd = (f) => f.all === 1 && f.more === 1 && pals(f).length >= NEED;
const lend = (f) => { const n = pals(f).length; return n >= NEED ? [`hua:我問了一圈，${names(f)}都願意借線。夠了。`] : [n ? `hua:要四個人借線才夠。目前答應的只有${names(f)}。` : 'hua:要有四個人願意借線。目前一個都沒有。', 'hua:出發以前，去街上多幫幾個人吧。人情這種東西，不能用訂的。']; };
const LEND = { lu: 'lu:夜市的電都借你。今天大家點蠟燭吃麵，生意反而比較好。', ke: 'ke:診所的線清空了。病人說他們可以等。', hui: 'hui:我借你三條，其中兩條不是我的。別問。', man: 'man:停車場的燈都關掉了！很暗，可是我沒有跑！', po: 'po:吊車舉到最高了。我就說它比天線好用。', luo: 'luo:舊頻道讓給你們。二十二年，第一次派到這麼好的單。', dj: 'dj:節目暫停，頻寬全部給你！我第一次自願閉嘴！' };

// late：找到第幾個之後巡邏機才來；brief：回到車上就完成，不用再開離現場
// keep：失敗後從斷掉的那一步接著做，不用整段重來
// free：沒有固定起點，電話講完就地開始（at 只剩地圖上的圖示位置）
// aid(f, m)：接任務時依旗標調整這一段（只改遊戲裡那份副本）；台詞陣列裡的 false／undefined 會略過
// pass：經過即可、不必停車的點；hot：到第一個點之後引來警方；at 與 pts 的座標寫法和 game.js 的任務相同
// 第三段：先問哪一個都會聽到這兩件事
const WHO = [{ scene: 'who', lines: ['hua:裡面不是語音程式，是一個人。沈夜，VANTA 的試車手，三年前死在五號測試道。', 'hua:合約第四十一條：殉職者的意識副本歸公司所有。她簽過名。他們每個人都簽過。'] }], LOSS = ['hua:副本會損耗。每次點火就少一點。先丟名字，再丟路。'];
export const STEPS = [
  // 事件推進：開到店門口，下車當面見麥姨（第一次下車、第一次見到人）
  { id: 's1', ch: 0, name: '借來的車', type: 'delivery', at: [-0.5, 0, 0, 1], pts: [[-0.16, 0.5]], reward: 400, desc: '買家不接電話。先把車開去給麥姨看。',
    call: ['mai:車還熱著吧？別熄火，我長話短說。', 'mai:你替我跑腿兩年，從來不問貨是什麼。今天我自己先說。', 'mai:那台 VANTA R，是我叫你從停車塔開出來的。買家今晚本來要驗貨。', 'mai:現在買家不接電話了。這種事通常只有兩種原因，兩種我都不喜歡。', 'mai:把車開來我店裡。慢慢開，就當你是車主。'],
    start: ['ye:導航啟動。前方直行。', 'ye:更正。前面以前有一間花店，門口的燈總是壞的。', { c: [['妳是誰？', { ask: 1 }, ['ye:車載語音，代號夜鶯。', 'ye:……這是手冊上的答案。']], ['導航就好，別聊天。', { ask: 0 }, ['ye:收到。', 'ye:如果花店還在，我再告訴你。']]], d: [{}, ['ye:不說話也行。開這台車的人大多不說話。']] }],
    beats: [
      { on: 'reach', pt: true, goal: '把車開到麥姨店門口', at: { 24: ['ye:你煞車比他們溫柔。', 'ye:「他們」是誰……紀錄裡沒有。真奇怪。'] } },
      { on: 'talk', who: 'mai', home: 0, go: '把車開到麥姨店門口', goal: '走過去找麥姨', say: ['mai:車很漂亮。你的臉色就差了點。', 'mai:買家的公寓清空了，連牆上的釘子都拔走。收得這麼乾淨的，全城只有一家。', 'mai:VANTA 的資產回收部。先別回家，等我電話。', 'mai:還有，不要在車上講太多。我總覺得它在聽。'], hint: ['mai:我在門口。下車過來，不要用喊的。'], wait: 35 },
      { on: 'car', goal: '回到車上' },
    ],
    done: ['ye:她說得對。我在聽。', 'ye:不過我不會跟別人說。'], sms: 'mai:湯算我的。車不算。' },
  // 事件推進：停車駭一次（攔截），燒掉追蹤器的那一刻警笛才響；甩掉之後再去找阿樺。wheels：全程不能下車
  { id: 's2', free: true, ch: 0, name: '沒有買家', type: 'delivery', at: [-0.16, 0.66, 1, 1], pts: [HUA], hot: 2, wheels: true, reward: 800, desc: '車底有東西在滴答。燒掉它，然後跑。',
    call: ['mai:車底有追蹤器，我的人聽見它在滴答。', 'mai:車裡那個聲音找得到它的頻率。讓她指給你看，你來燒。燒掉的那一刻，他們就會知道。', 'mai:甩乾淨了再去霓虹町找阿樺。別把尾巴帶進人家店裡。'],
    start: ['ye:車底有兩個發射器。一個是他們的。', 'ye:另一個是我。抱歉，我一直在哼歌。'],
    beats: [
      { on: 'burn', goal: '燒掉車底的追蹤器', act: '燒掉追蹤器', box: '追蹤器', hint: ['ye:我把頻率放到你面前了。準備好就按下去，我幫你停車。'], wait: 30,
        miss: ['ye:差一點。再一次，不急。'], help: ['ye:剩下的我來。……好了，燒掉了。', 'ye:這種事我以前好像常做。'], ok: ['ye:追蹤器離線。', 'ye:附近有警車在加速。現在他們知道了。'] },
      { on: 'lose', hot: true, chase: true, goal: '他們知道了，甩掉警察' },
      { on: 'reach', pt: true, goal: '把車開到阿樺的車庫', enter: ['ye:後面沒有人了。'], at: { 5: ['ye:他們的頻道叫我「七號資產」。我比較喜歡夜鶯。'],
        // 主角是誰：讓玩家自己說出口（f.me），後面第 9、10、20 段會有人接這句話
        12: ['ye:你在他們的頻道裡叫「不明駕駛」。……所以，你是做什麼的？', { c: [['幫麥姨跑腿，兩年了。', { me: 0 }, ['ye:兩年，都沒問過貨是什麼？', 'ye:今晚你問了。我有聽到。']], ['我欠她一次，開到還清為止。', { me: 1 }, ['ye:還清以後呢？', 'ye:……不急。我也還沒想好。']]], d: [{ me: 2 }, ['ye:不想說也行。我連自己的都想不起來。']] }] } },
    ],
    done: ['hua:天啊，這是原型車。市面上那些只是長得像。', 'hua:先讓我看一下。不是看引擎，是看她。', 'hua:你沒聽錯，我說的是「她」。'], sms: 'mai:阿樺很少說「天啊」。上次說的時候，我們搬了家。' },
  // 事件推進（beats.js）：做到事情才往下走，不靠路上的點
  { id: 's3', ch: 0, name: '第四十一條', type: 'walk', at: [-0.5, 0.5, 0, -1], site: { x: -311.3, z: 302, y1: 60.6, low: { x: -305.5, z: 298.5, yaw: -1.6 }, high: { x: -304.6, z: 301.6, yaw: -1.57 } }, reward: 500, desc: '阿樺打開了黑盒子，不敢當著她的面講。',
    call: ['hua:我把黑盒子打開了。這件事我不敢當著她的面講。', 'hua:車停在雙塔旁邊，人走過來找我。電話裡先不要問。'],
    start: ['ye:你要下車？……好。', 'ye:去吧，我在這裡聽廣播。不會亂按喇叭的。'],
    beats: [
      { on: 'foot', goal: '停好車，下車去找阿樺', who: 'hua', hint: ['hua:我看到你的車了。停路邊就好，走過來。'] },
      { on: 'talk', goal: '找到阿樺，跟阿樺說話', who: 'hua', hint: ['hua:我在電梯旁邊，那個發光的框框。'], say: ['hua:你把車停那麼近做什麼。她的麥克風很靈的。', 'hua:上樓講。上面風大，什麼都收不到。'] },
      { on: 'top', goal: '跟阿樺一起搭電梯，上空橋', who: 'hua', hint: ['hua:走進電梯，按一下就會動。我不會先走。'] },
      { on: 'talk', high: true, goal: '跟阿樺說話', who: 'hua', hint: ['hua:過來這邊，靠欄杆。'], say: ['hua:好，這裡她聽不見了。', 'hua:我不知道要從哪裡開始。你先問。', { c: [
        ['盒子裡是什麼？', {}, [...WHO, { c: [['她為什麼一直忘東西？', {}, LOSS], ['她自己知道嗎？', {}, ['hua:不知道。她只知道自己常常想不起來。', ...LOSS]]], d: [{}, LOSS] }]],
        ['她為什麼一直忘東西？', {}, ['hua:因為會損耗。每次點火就少一點。先丟名字，再丟路。', 'hua:程式不會這樣。人才會。', ...WHO]]], d: [{}, [...WHO, ...LOSS]] },
        'hua:等一下回到車上，她就聽得見了。你要告訴她嗎？', { c: [['我會告訴她。', { told: 1 }, ['hua:……好。那你慢慢講。']], ['先別讓她知道。', { told: 0 }, ['hua:我懂。我只是不確定，這是為了她還是為了我們。']]], d: [{ told: 0 }, ['hua:不回答也是一種回答。']] }] },
      { on: 'thief', leap: true, goal: (g) => (g.pl.foot && g.pl.foot.h > 20 ? '下去趕走車旁邊的人：搭電梯，或跳下去滑翔' : '趕走車旁邊的人'), enter: ['hua:等一下。樓下，你的車旁邊有人。', 'hua:他在拍車牌。快下去！搭電梯，趕時間就用跳的，你那件外套有滑翔翼。'], wait: 30, hint: ['hua:他還在拍。你要不要快一點？'],
        fast: ['hua:他跑了。東西都掉在地上，應該沒拍到。'], slow: ['hua:他跑了。拍了那麼久，照片大概傳出去了。'], moved: ['hua:你把車叫走了？……對，也可以這樣。他站在那裡，不知道要拍什麼。'] },
      { on: 'car', goal: '回到車上', hint: ['hua:快上車。別讓她等太久。'], enter: ['hua:VANTA 的外包。他們在找那台車，還不確定是你。', 'hua:別在這裡停太久。快回車上。'] },
    ],
    done: (f) => [...(f.told ? ['ye:你回來了。你們在說我，對吧？', 'ye:沈夜。……沈夜。念起來像別人的名字。', 'ye:謝謝你。討厭的是，我相信你。'] : ['ye:你回來了。心跳有點快，是跑的，還是別的？', 'ye:沒關係。等你想說的時候再說。']), 'hua:有個辦法能拖慢損耗：讓她想起東西。走過的路，開過的彎。', 'hua:換車也行，我把盒子跟你的鑰匙配對了。你開哪台，她就在哪台。'], sms: 'hua:我把第四十一條印出來貼在廁所。每天看一次，免得哪天覺得它很合理。' },

  // 事件推進：她只記得樣子，不記得路。沒有導航線，照描述找三個真的看得到的東西（路口上空的錦鯉、紅色的蓮塔、塔旁邊的診所），最後下車走進去
  { id: 's4', free: true, ch: 1, name: '花店的路', type: 'walk', at: [-0.3333, 0.6667, 1, 1], pts: [[0.6667, 0.6667]], eyes: true, reward: 900, desc: '她只記得那些地方的樣子，不記得在哪條路上。',
    call: ['ye:我可以打給你嗎？我就在車上，但這樣比較正式。', 'ye:我想起三個地方。只記得樣子，不記得在哪條路上。', 'ye:花店不在我第一天說的那條街。我記錯了路，沒有記錯燈。', 'ye:導航幫不上忙。我來說，你來看，好嗎？'], start: ['ye:先找兩條魚。很大，會發光，游在路口的上面。'],
    beats: [
      { on: 'find', to: [0, 480], r: 42, goal: '找到游在路口上空的魚' },
      { on: 'find', to: [418, 418], r: 88, goal: '找到紅色的塔', enter: ['ye:對，就是牠們。我以前每次都從底下開過去。', 'ye:再來是一座紅色的塔。屋簷一層一層的，像疊起來的盤子。'] },
      { on: 'find', to: [474, 542], r: 26, goal: '花店在塔附近，找有綠色十字的白色店面', enter: ['ye:這個路口，有人在副駕駛座笑得很大聲。', 'ye:紅色外套。我都叫那個人「狐狸」。', 'ye:最後是花店。就在塔的旁邊，要過一個路口。招牌我不記得。車上的鏡頭看到一個綠色的十字，亮在白色的店裡……以前沒有那個。'] },
      { on: 'room', to: [459, 542], goal: '走進花店', enter: ['ye:停在這裡。……是這間。', 'ye:可是裡面沒有花。你可以幫我進去看看嗎？'], hint: ['ye:就是有綠色十字的那間，門開著。走進去就好。'] },
      { on: 'hear', goal: '聽她說', enter: ['ye:……現在是一間義眼診所。', 'ye:門口的燈還是壞的。是這裡沒錯。', { c: [['（騙她）櫃檯上有一個空花瓶。', { vase: 1 }, ['ye:……真的嗎？', 'ye:那他們搬走的時候，留了一樣東西給我。']], ['這裡聞起來像消毒水。', { vase: 0 }, ['ye:以前是百合。太香了，每次都害我打噴嚏。', 'ye:謝謝你老實告訴我。']]], d: [{ vase: 0 }, ['ye:你站了好久。沒關係，我也想多待一下。']] }] },
      { on: 'car', goal: '回到車上' },
    ],
    done: (f) => (f.told ? ['ye:我會買一束花放在儀表板上，一路開到花掉光。那是我，是沈夜，不是手冊。', 'ye:你告訴我的那個名字，現在合身一點了。'] : ['ye:有個人會買花放在儀表板上，一路開到花掉光。', 'ye:我說「有個人」。可是我記得那花的味道。', 'ye:你早就知道了，是不是？']), sms: 'hua:損耗慢下來了。你們做了什麼？繼續做。' },
  { id: 's5', ch: 1, name: '緋狐的賭局', type: 'race', at: [0.1667, 0.8333, 1, 1], pts: [[0.33, 0.83], [0.83, 0.83], [0.83, 0.33], [0.33, 0.33]], skill: 32, reward: 1200, desc: '沈夜以前的隊友要看看你配不配聽後面的事。',
    call: (f) => [f.x_r7 ? 'fox:又是我。月牙街那晚我就認出那台車了，一直沒講。' : f.x_r1 ? 'fox:又是我。大聲公的節目我是去玩的，這次不是。' : 'fox:你就是開那台車的人。別緊張，要搶我早就搶了。', 'fox:原本坐那個位子的人是我隊友。她死的那天，我在終點等她。', 'fox:跑一場。贏不贏隨你，我只看你怎麼開。'], start: ['fox:她從來不讓車。你也別讓。'],
    cp: { 2: ['ye:紅色那台，是狐狸。', 'ye:出彎會抬一下油門。三年了還是這樣。'] },
    done: (f, r) => [r?.pos === 1 ? 'fox:……出彎那一下，是她教你的吧。' : 'fox:輸了還笑？行，你跟她一樣討人厭。', 'fox:五號測試道那天，煞車警告亮了四十秒。控制室叫她繼續開。', 'fox:紀錄還鎖在車裡，密碼是她的招牌彎。別問我，我學不會。'], sms: 'fox:她欠我一頓飯。你替她記著。' },
  { id: 's6', ch: 1, name: '她的簽名', type: 'drift', at: [0.5, 0.16, 0, 1], target: 2400, limit: 75, reward: 1000, desc: '用她的招牌甩尾，打開鎖住的行車紀錄。',
    call: ['ye:狐狸說的那個彎，我知道怎麼開。身體知道。', 'ye:可是我沒有身體了。借我你的手。'], start: ['ye:進彎晚一點。再晚一點。……現在。'], when: { 28: ['ye:對，就是這樣。輪胎在唱歌。'] }, fail: ['ye:沒關係，再來一次。我有的是時間。……算了，不好笑。'],
    done: ['ye:解開了。……裡面有錄音。', 'log:控制室：「煞車警告是感測器誤報。繼續。」', 'log:沈夜：「不是誤報，我已經踩到底了。」', 'log:控制室：「繼續。投資人在看。」', 'ye:原來我最後一句話，是在跟人吵架。'], sms: 'fox:我聽了錄音。聽了十一次。' },
  // 事件推進：夜鶯收著油門開四十秒，踩不踩煞車會聽到不同的話（f.held），再下車走到牆前。pts 只用來算附近的據點（school.den）
  { id: 'n1', free: true, ch: 1, name: '五號測試道', type: 'walk', at: [1, -0.6667, 1, -1], pts: [[-0.3333, 0.1667]], site: { w: 'low', s: 966, lat: -4.9 }, reward: 900, desc: '五號測試道沒有拆，現在叫深層隧道。緋狐想再走一次。',
    call: (f) => ['fox:錄音我聽到第十二次，把它關了。', 'fox:五號測試道後來沒拆，兩頭接上馬路，改名叫深層隧道。每天六萬台車從她旁邊開過去。', 'fox:陪我走一次。我在牆那邊等你，有些話要站著講。', f.lv > 3 && 'fox:對了，最近路口都在傳你。說你開車像旁邊有人在唸。'],
    start: ['ye:入口我認得。……不用導航也認得。'],
    beats: [
      { on: 'in', goal: '開進深層隧道' },
      { on: 'hold', secs: 40, goal: '跟那天一樣，四十秒不踩煞車', enter: ['ye:油門我幫你收著，跟那天一樣快。你只要握方向盤。', 'fox:警告是從這裡開始亮的。四十秒，控制室叫她繼續，她就沒有踩煞車。'],
        at: { 12: ['ye:……十一、十二。比我記得的長。'], 17: ['fox:那台車，前一個星期是我開的。煞車軟了一下，我寫進報告。', 'fox:他們叫我改成「駕駛習慣」。我改了。那個月的獎金很漂亮。'], 34: ['ye:三十四。三十五。'] },
        held: ['ye:四十。', TAPE, 'ye:……就是這裡。後面我沒有了。'], cut: ['ye:你踩了。', TAPE, 'ye:……燈熄了。原來踩下去是這種感覺。'] },
      { on: 'foot', who: 'fox', goal: '在補過的牆邊停車，下車', hint: ['fox:我看到你的車燈了。停旁邊就好，走過來。'] },
      { on: 'talk', who: 'fox', goal: '走到牆邊，跟緋狐說話', say: (f) => [f.held ? 'fox:你一次都沒踩。我在這裡數，數到手心都是汗。' : 'fox:你踩了煞車。我在這裡聽到的。……好聽。', 'fox:就是這面牆。補過的水泥，顏色不一樣。', { c: [['叫她繼續開的不是你。', { fox: 1 }, ['fox:……你講得很慢，像怕我沒聽到。', 'ye:狐狸，我聽到了。下次早點講。']], ['你當時應該說的。', { fox: 0 }, ['fox:對。', 'fox:每個人都叫我別多想。你是第一個沒有的。']]], d: [{ fox: 2 }, ['fox:不用回答。我只是想在這裡把它講完。']] }], hint: ['fox:這裡，靠牆這邊。'] },
      { on: 'car', goal: '回到車上', enter: ['fox:你們先走。我再站一下。'] },
      { on: 'out', goal: '開出隧道', enter: ['ye:走吧。後面那一段，我還沒開過。'] },
    ],
    done: (f) => ['ye:出來了。原來這條路後面還有路。', f.fox === 1 ? 'fox:明天我去把那份報告改回來。晚了三年，字還是我的字。' : 'fox:明天我去把那份報告改回來。先改，再睡。', 'fox:還有，控制室那個聲音我認得。姓顧。出事以後，沒有人再見過他。'], sms: 'fox:報告改好了。承辦人問「駕駛習慣」那行要不要刪。我說留著，劃掉就好。' },
  { id: 'n2', ch: 2, name: '買家', type: 'walk', kind: 'find', at: [-0.5, 0.1667, 1, 1], go: { w: 'well', s: 354 }, where: '霓虹井停車場底層', site: [354, 0], item: '工作日誌', points: [[342, -7], [348, 9], [354, -10], [360, 10], [366, -9], [372, 9], [373, -3]], real: [1, 2, 5], late: [2, [[[344, 0], [372, 0]]]], end: [-0.1667, 0.5], drop: '把日誌帶給麥姨', reward: 1200, desc: '失蹤的買家在霓虹井底住了一個月。人走了，箱子還在。',
    aid: (f, m) => { if (f.x_d9 || f.x_d8) { const keep = [0, 1, 2, 5]; m.points = keep.map((i) => m.points[i]); m.real = [1, 2, 3]; } },
    call: (f) => ['mai:買家找到了。人沒死，只是不敢接電話。', 'mai:姓顧，以前在 VANTA 控制室上班。錄音裡叫她「繼續」的，就是他。', 'mai:他在霓虹井最底層住了一個月，今晚又搬了。走得急，工作日誌還在箱子裡。', 'mai:去拿。想要那些日誌的，不只我們。'],
    start: (f) => ['ye:井底收訊不好。你下車以後，我就看不見你了。', f.x_d9 || f.x_d8 ? 'man:您好，我是小滿！住戶的箱子我都先搬開了，剩下的應該是他的。手電筒放在老地方！' : 'ye:箱子很多，一個一個掃吧。'],
    cp: { in: ['ye:牆上有一排刻痕，三十一道。他在數日子。'], 1: ['gu:……有人在翻我的箱子。別緊張，我留了對講機。', 'gu:第一本是那一天的。不要從最後一頁開始看。'], 2: ['ye:上面有東西飛下來了。巡邏機。蹲低，繞過它的光。', 'gu:第二本是投資人的座位表。坐前排那幾位，後來都升官了。'], alarm: ['gu:它看到你了。躲到柱子後面，它記性不好。'],
      3: ['gu:第三本是辭職信。寫了四十份，一份都沒交。', { c: [['我可以帶你離開。', { gu: 1 }, ['gu:去哪裡？這城裡每一盞燈都是他們的客戶。', 'gu:……讓我想一晚。謝謝你問。']], ['你為什麼叫她繼續？', { gu: 0 }, ['gu:因為有人站在我後面，也叫我繼續。', 'gu:這個理由我用了三年。今天講出來才發現，很短。']]], d: [{ gu: 2 }, ['gu:你不罵我。我比較習慣被罵。']] }], car: ['ye:對講機裡那個聲音，我認得。以前我只覺得，他聽起來很累。'] },
    fail: ['mai:先上來。日誌又不會長腳。'], done: ['mai:三本都在。這下我懂他為什麼要買那台車了。', 'mai:他要的是黑盒子。他想帶著錄音去作證。', 'mai:訂金是他全部的存款。我退回去，他不收。'], sms: 'mai:日誌我影印了三份。一份在湯鍋底下，別說出去。' },
  // 事件推進：屋頂上的打手（hot + 1 個，徒手）打完，麥姨自己趕上來說實話。pts 只用來算附近的據點
  { id: 'n3', ch: 2, name: '介紹費', type: 'walk', at: [-0.1667, 0.5, 0, 1], pts: [[-0.1667, 0.5]], site: { w: 'lotusp', s: 452, lat: 4 }, hot: 2, reward: 900, desc: '麥姨要你送一個信封上屋頂。她今天特別客氣。',
    aid: (f, m) => { if (did(f, 'luo')) m.hot = 1; },
    call: ['mai:有個信封，幫我送到紅蓮停車場屋頂。', 'mai:收件人會在上面等。放下就走，不用聊天。', 'mai:……拜託了。', 'ye:她剛才說「拜託」。通話紀錄裡，這個詞是第一次出現。'],
    start: ['ye:信封很薄。晃起來沒有聲音。'],
    beats: [
      { on: 'reach', goal: '把信封送上紅蓮停車場屋頂' },
      { on: 'foot', goal: '下車找收件人', enter: ['ye:屋頂上沒有人。'], hint: ['ye:沒有人過來。下車看看？'] },
      { on: 'fight', delay: 3.5, goal: '等收件人出現', enter: ['ye:信封是空的。'], come: (f) => [{ scene: 'gang', lines: ['ye:有人上來了。在你後面。', 'mai:你在屋頂上嗎？他們要的是你的位置，不是信封！', did(f, 'luo') && 'luo:我是洛叔。往你那邊的人，我用一個假火警調走了一個。剩下的你自己來。'].filter(Boolean) }],
        fled: ['ye:你把他們丟在屋頂上了。……麥姨的定位在往那邊移動。她要上去找你。'] },
      { on: 'talk', who: 'mai', from: [438, -2], goal: '麥姨來了，跟她談談', enter: ['mai:我上來了！我自己上來的！不要打了！'], hint: ['mai:我在屋頂。你過來，我有話要當面講。'],
        say: ['mai:有沒有受傷？……坐。先別罵，讓我講完。', 'mai:沈夜是我介紹進 VANTA 的。她，還有另外五個。一個人頭三千，那年我欠了很多錢。', 'mai:他們說，把你的位置交出去，債就清了。我交了。過了三分鐘我才打給你。', 'mai:兩年前你的車被拖走，是我去付的錢。你就這樣替我跑到現在。', 'mai:那筆錢你第三個月就還清了。我一直沒說，因為你開得很好。', 'mai:所以不是你欠我，是我欠你。……我連湯都帶來了。', { c: [['湯還熱嗎？', { debt: 1 }, ['mai:……', 'mai:熱的。蛋給你兩顆。']], ['下次先跟我講。', { debt: 0 }, ['mai:沒有下次。真有下次，你就別來了。']]], d: [{ debt: 2 }, ['mai:你不講話，比罵人還難受。好，我記著。']] }] },
      { on: 'car', goal: '回到車上', enter: ['mai:你先走。我在這裡吹一下風。'] },
    ],
    fail: ['mai:還在就好。再走一次，這次我每個路口都幫你看著。'],
    done: (f) => [f.debt === 1 ? 'ye:她把保溫瓶放在後座，還扣了安全帶。' : 'ye:她還站在屋頂上。湯留在我們車上了。', 'ye:她晚了三分鐘才打來。可是她來了。'], sms: 'mai:那筆債我自己還。用錢還，算起來比較便宜。' },
  { id: 's7', free: true, ch: 2, name: '合法持有', type: 'chase', at: [0.5, -0.33, 0, 1], heat: 3, reward: 1500, desc: '霍蘭派了兩台回收車來拖你。先處理它們，再處理警察。',
    call: (f) => ['holt:晚安。我是 VANTA 資產回收部的霍蘭。別掛，我付得起你的時間。', 'holt:我查過你。替人跑腿兩年，沒有合約，沒有保險。', f.lv > 2 && `holt:街頭聲望倒是有 ${f.lv} 級。可惜那個不能抵押。`, 'holt:你車上有一筆公司財產。合法取得，合法持有，有她本人的簽名。', 'holt:開回來，兩萬元，今晚的事都沒發生過。', { c: [['你們當年賠她家多少？', { holt: 0 }, ['holt:依照合約，零元。你看，我對你已經很大方了。']], ['我考慮一下。', { holt: 1 }, ['holt:明智。多數人考慮到最後，答案都一樣。']]], d: [{ holt: 2 }, ['holt:沉默。我就當你在算錢。']] }, 'holt:考慮的時候，我的人會先過去拿車。他們很準時。'],
    start: ['ye:他說的合法是真的。我記得那支筆，公司送的，很好寫。'],
    // 事件推進：先用車上的武器打掉兩台回收車（不算犯罪），霍蘭才報警。wheels：全程不能下車
    wheels: true, beats: [
      { on: 'wreck', hot: true, n: 2, goal: '用車上的武器打掉回收車', enter: ['ye:兩台，黃色的廂型車。他們車上有鉤子。', 'ye:武器我已經打開了。這次我不想被拖走。'], half: ['ye:一台。……我剛剛好像有點開心。'], ok: ['ye:兩台都停了。', 'holt:那兩台是公司的車。好，我換一種方式。', 'holt:喂，警察局嗎？我要報失竊。'], fled: ['ye:他們跟不上了。', 'holt:跑得很好。那我改請警方幫忙。'], late: ['ye:我找到他們的煞車了。……現在他們哪裡都去不了。', 'holt:有意思。她還會這個。那我報警了。'],
        hint: ['ye:開火就好，準星會自己咬住他們。飛彈也可以。'], wait: 22 },
      { on: 'lose', hot: true, heat: true, chase: true, goal: '他報警了，甩掉警察', enter: ['ye:甩掉他們。拜託。'] },
    ], fail: ['ye:他們還沒把我拔走。再試一次。'],
    done: (f) => ['mai:霍蘭親自打電話，表示他沒有別的牌了。', 'mai:再往前一步，就不是送貨了。想清楚。', f.x_n3 && (f.debt === 1 ? 'mai:湯我一直熱著。這次誰來問，我都說沒看到你。' : 'mai:先跟你報告：今天有人來問你在哪，我說不知道。')], sms: 'holt:報價在天亮前有效。' },
  { id: 'n4', free: true, brief: true, ch: 2, name: '離職手續', type: 'walk', kind: 'hack', at: [0, -0.3333, 0, 1], go: { w: 'spire', s: 548 }, where: '尖塔螺旋停車場屋頂', site: [548, 0], points: [[537, -9], [560, 8]], drones: [[[536, 3], [558, 3], [558, -4], [536, -4]]], level: 2, reward: 1200, desc: '阿樺的員工證還能用。先讓 VANTA 的攝影機去看別的地方。',
    aid: (f, m) => { if (did(f, 'ke')) m.level = 1; },
    call: ['hua:要進 VANTA 的備份室，得先讓攝影機看別的地方。主機在尖塔屋頂。', 'hua:門禁不是問題。我的員工證還能用。', 'hua:……對，我在那裡上過班。七年。', 'hua:裝她的那個盒子，格式是我寫的。他們說是給飛機用的。'],
    start: (f) => ['hua:兩台主機，一架巡邏機。你開門，後面用我的舊密碼。', did(f, 'ke') && 'ke:我是柯醫師。樓上那兩把鎖，我從診所先幫你鬆了一圈。這叫遠距醫療。'],
    cp: { in: ['hua:到了。西邊最高的那座鋼架塔就是總部。我以前坐十九樓，沒有窗戶。'], 1: ['hua:第一台好了。桌布還是我選的那張，七年沒人換。'], 2: ['hua:兩台都在播昨天的畫面。昨天看起來比較平安。'], alarm: ['hua:被看到了。先躲，那架巡邏機的記性比我還差。'],
      car: ['hua:她在聽嗎？', 'ye:在。', 'hua:我發現盒子拿去裝人的時候，已經裝到第七個。我辭職了，沒有告訴任何人為什麼。', { c: [['後來你還是把她打開了。', { hua: 1 }, ['hua:車是你開來的。我只是剛好有工具。', 'ye:寫得不錯，阿樺。就是有點擠。']], ['為什麼現在才說？', { hua: 0 }, ['hua:因為下一趟是你替我進去。再不說，就太難看了。', 'ye:我早就知道了。註解裡有阿樺的名字，還有一個錯字。']]], d: [{ hua: 2 }, ['ye:我早就知道了。註解裡有阿樺的名字，還有一個錯字。']] }] },
    fail: ['hua:沒事，主機哪裡都不會去。喘口氣。'], done: ['hua:攝影機會看著昨天，看到天亮。', 'hua:再來是鑰匙。我去拜託一個人。'], sms: 'hua:那個錯字我改好了。七年前就該改的。' },
  // 事件推進：搭貨梯上總部頂樓、避開守衛開保險箱、從樓頂離開；被發現過（c.loud）才有警察。den 是借用 dens.js 的設定
  { id: 's8', ch: 2, name: '備份室', type: 'walk', at: [-0.3333, -0.1667, 1, -1], pts: [[-0.6667, -0.3333]], site: { x: -418, z: -178, y1: 141 }, den: { gang: ['VANTA 保全', ''], box: '密鑰櫃' }, hot: 3, reward: 2000, desc: '沈夜的原始密鑰在 VANTA 總部頂樓。有人會讓貨梯「忘記」上鎖。',
    aid: (f, m) => { if (did(f, 'hui') > 1) m.hot = 2; },
    call: ['hua:VANTA 總部頂樓有間備份室，沈夜的原始密鑰在裡面。沒有它，她哪裡都去不了。', 'hua:我朋友在那裡擦地板。今晚貨梯會「忘記」上鎖。', 'hua:上去、拿到、走人。最好沒有人知道你來過。'],
    start: (f) => ['ye:我在那棟樓裡待了三年。沒有窗戶。', did(f, 'hui') > 1 && 'hui:我是灰仔。總部附近有一組巡邏車，剛剛接到十七件違停檢舉。都是我打的。不用謝，記帳。'],
    beats: [
      { on: 'top', far: true, raid: true, goal: (g) => { const p = g.pl, l = g.beats.lift, d = Math.hypot(l.x - p.x, l.z - p.z); return d > 60 ? '開到 VANTA 總部，最高的那座鋼架塔' : p.foot ? '走進發光的貨梯，上到頂樓' : '到了，下車搭貨梯'; }, hint: ['hua:最高的那座鋼架塔。貨梯在正中間，會發光。'] },
      { on: 'steal', goal: '避開守衛，打開密鑰櫃', enter: ['ye:到了。原來上面看得到這麼遠。', 'hua:守衛不多。從背後靠近，或是乾脆不要靠近。櫃子在最裡面。'], hint: ['hua:蹲下來走，他們看不遠。櫃子是發金光的那個。'], wait: 60 },
      { on: 'away', scene: 'keys', leap: true, goal: '離開頂樓：跳下去、滑索，或搭貨梯', enter: ['ye:拿到了。……架上還有四十六把。四十六個人。', 'ye:走。先離開這裡。'], hint: ['ye:往外跳，張開翅膀。我想看看從這裡離開是什麼樣子。'], wait: 25 },
      { on: 'car', alert: true, goal: '回到車上', enter: (f) => ['ye:我們出來了。三年，走出來只要幾秒。'] },
      { on: 'lose', hot: true, goal: '甩掉警察', enter: [] },
    ],
    fail: ['hua:沒關係，櫃子還在。喘口氣再上去。'],
    done: ['hua:她把密鑰傳過來了，是真的。這代表她現在有選擇了。', 'hua:也代表你有。這比較麻煩。', { c: [['其他四十六個人呢？', { more: 1 }, ['hua:……你把整串都拿出來了？', 'hua:好。我找個地方藏起來。一次救一個，不然我們會先瘋掉。']], ['先顧好她。', { more: 0 }, ['hua:嗯。我也是這樣告訴自己的。']]], d: [{ more: 0 }, ['hua:你也在想那四十六把吧。我也是。']] }], sms: 'mai:聽說 VANTA 今晚很多人加班。' },

  // 事件推進：不計時，一家一家走到門口。pts 是三戶人家的路口，home 指第幾戶
  { id: 'n5', free: true, keep: true, ch: 3, name: '試音', type: 'walk', at: [-0.6667, 0.3333, 0, 1], pts: [[-0.6667, 0.6667], [-0.3333, 0.6667], [-0.1667, 0.8333]], gift: false, reward: 1100, desc: '每個試車手都錄過一段試音。有三家人還不知道。',
    aid: (f, m) => { if (did(f, 'lu')) m.gift = true; },
    call: (f) => ['ye:架上那四十六個名牌，我會背。三年沒有別的東西可以看。', 'hua:每個試車手第一天上班都要錄試音，十秒，念自己的名字。我找到三份。', 'hua:這三家人，還不知道有這種東西。用電話講不好，你去一趟。', did(f, 'lu') && 'lu:我是滷叔。後座放了三碗麵，一起送。去這種人家，手上不能是空的。'],
    start: ['ye:第一家姓陶。三號說過，家裡的鞋一雙都沒丟。'],
    beats: [
      { on: 'talk', who: 'tao', home: 0, go: '開到陶家，三號的母親', goal: '走過去找陶媽媽', say: ['tao:你是……公司的人嗎？', 'ye:你把耳機遞給她。十秒，很短。', 'tao:……', 'tao:可以再放一次嗎？', 'ye:她按了三次。', 'tao:他念自己的名字，還是會把最後一個字吃掉。', 'tao:鞋子都還在。你跟他說……沒事。你就說，都還在。'], hint: ['ye:門口有人在等。……我想她每天都在等。'], wait: 60 },
      { on: 'talk', who: 'chuan', home: 1, go: '開到程家，十九號的弟弟', goal: '走過去找阿川', enter: ['ye:下一家姓程。十九號很吵，每天晚上都在講他弟弟。'], say: ['chuan:我哥？……他還在？', 'chuan:我下禮拜要去 VANTA 報到。他們說我開車跟我哥很像。', { c: [['先把第四十一條看完。', { bro: 1 }, ['chuan:那麼長，誰會看啊。', 'chuan:……好。我看。']], ['聽完他的聲音再決定。', { bro: 2 }, ['chuan:他把自己的員工編號念錯了。', 'chuan:……我不知道他也會緊張。']]], d: [{ bro: 0 }, ['chuan:你也不知道要說什麼，對吧。']] }], hint: ['ye:他在門口踢石頭。十九號說過，他緊張就會踢石頭。'], wait: 60 },
      { on: 'bell', home: 2, act: '按門鈴', go: '開到最後一家，葉停', goal: '走到門口按門鈴', enter: ['ye:最後一份，二十九號，葉停。她話很少。'], hint: ['ye:門口有一個信箱，燈還亮著。'], wait: 60 },
      { on: 'hear', goal: '等等看有沒有人', enter: ['ye:……沒有人。信箱裡塞著三年的信。', 'ye:二十九號，葉停。緊急聯絡人那一欄，填的是「公司」。', 'ye:這份放我這裡吧。我記得她。'] },
      { on: 'car', goal: '回到車上' },
    ],
    done: (f) => ['ye:三家都去過了。架子上那些人，今天有兩個被叫了名字。', did(f, 'lu') && 'lu:多的那碗別倒掉。找個地方坐下來，吃完它。'], sms: 'hua:陶媽媽打來，問能不能再錄長一點。我說，我們正在想辦法。' },
  { id: 'n6', ch: 3, name: '當場簽約', type: 'race', at: [0.5, 0.8333, 1, 1], pts: [[0.8333, 0.6667], { w: 'arc', s: 350 }, { w: 'arc', s: 800 }, [0, -0.5], [-0.3333, -0.5], [-0.3333, -0.1667]], skill: 35, reward: 1800, desc: 'VANTA 贊助的街頭賽，第一名當場簽約。所以你得跑第一。',
    aid: (f, m) => { if (did(f, 'dj') > 1) m.skill = 33; },
    call: (f) => ['fox:VANTA 贊助了今晚的比賽。獎品是一份試車手合約，當場簽，當場拍。', f.bro === 1 ? 'fox:阿川說他把合約看完了，看不懂，還是報了名。' : 'fox:那個阿川也報名了，十九號的弟弟。', 'fox:只有第一名要簽。所以你去跑第一。', did(f, 'dj') > 1 && 'dj:我是大聲公！贊助商的旗子我掛反了，還沒有人發現！零式和白噪說今晚會跑慢一點，他們說是「天氣因素」！'],
    start: ['fox:阿川在你後面三排，手在抖，還在笑。沈夜第一天也是這樣。'], cp: { 2: ['ye:左邊那排看板，每一面都是這台車。拍得比較瘦。'], 4: ['fox:下高架了，阿川還跟得上。煞車踩得太早。……很好，踩早一點。'] },
    done: (f, r) => [r?.pos === 1 ? 'fox:第一名。司儀在找筆，你慢慢走。' : 'fox:你沒跑第一。可是前面那幾個看了合約三秒，全都說自己偷跑，棄權了。筆遞到你手上。', { c: [['把第四十一條念出來。', { read: 1 }, ['fox:全場都安靜了。攝影師忘了關機。', 'chuan:……「意識副本歸公司所有」。原來那句是這個意思。']], ['把合約摺好，還給他們。', { read: 0 }, ['fox:司儀愣了五秒，說我們先進一段廣告。', 'chuan:你不簽啊。那我也再想想。']]], d: [{ read: 0 }, ['fox:你站著不動，攝影機拍了整整一分鐘。先受不了的是贊助商。']] }],
    sms: (f) => (f.read ? (did(f, 'dj') ? 'dj:第四十一條我播了六次。聽眾要求不要配樂。' : 'fox:有人把你念的那段印出來，貼滿了報到處的門。') : 'fox:阿川沒有簽。他回家把他哥的車洗了一遍。') },
  // 事件推進：開上高架最高的那一段（20 公尺），下車當面談，再開走
  { id: 'n7', free: true, ch: 3, name: '十二號', type: 'walk', at: [-0.8333, 0.8333, 1, 1], pts: [[-0.6667, 0.5]], site: { w: 'sky', s: 370, lat: -4.7 }, reward: 1000, desc: '霍蘭約在天際快速道路最高的地方，說不談價錢。',
    call: (f) => ['holt:我是霍蘭。今天不談價錢。', 'holt:天際快速道路最高的那段沒有攝影機。當年是我簽字省下來的預算。', 'holt:請一個人來，把她也帶來。我想問她一件事。', f.x_n3 ? 'mai:可能是陷阱。這方面我最近很有經驗。' : 'mai:可能是陷阱。眼睛睜大一點。'],
    start: ['ye:霍蘭。……我記得那雙鞋。每天晚上十一點走到架子前面，站很久，再走掉。', 'ye:他站的不是我這一格。'],
    beats: [
      { on: 'reach', goal: '開上天際快速道路最高的那一段' },
      { on: 'foot', goal: '停車，下車', enter: ['ye:他在那裡。一個人，靠著護欄。'], hint: ['ye:他沒有帶人。下車吧，我聽得到。'] },
      { on: 'talk', who: 'holt', goal: '走過去跟霍蘭說話', say: [{ scene: 'holt', lines: ['holt:你來了。這裡風很大，她小時候最喜歡。'] }, 'holt:十二號，霍昀。我女兒。簽約那年十九歲，見證人那一欄是我。', 'holt:全公司只有資產回收部進得去那個房間，所以我申請調過去。', { c: [['夜鶯，妳告訴他吧。', { dad: 1, more: 1 }, (f) => ['ye:她醒著。她都在哼歌，走音。你一進來她就停，你走了她才繼續。', 'holt:……她從小就走音。', f.more ? 'holt:你們拿走的那串鑰匙，我報的是「盤點誤差」。' : 'holt:剩下的那串鑰匙，今晚會出現在阿樺門口。我會報「盤點誤差」。']], ['這句話你該問她。', { dad: 0 }, ['holt:我問了三年。架子不會回答。', 'holt:打擾了。報價還在。']]], d: [{ dad: 0 }, ['holt:……我明白。換作是我，也不會回答。']] }], hint: ['ye:他在護欄旁邊。'] },
      { on: 'car', goal: '回到車上', enter: ['holt:你們先走。我再吹一下風。'] },
      { on: 'gone', r: 110, goal: '往前開，讓他一個人待著' },
    ],
    done: (f) => [f.dad ? 'ye:十二號那首歌，副歌只有兩個音，她兩個都唱錯。我以前嫌她吵。' : 'ye:他還站在上面。後照鏡裡看得到。', 'ye:原來每一格都有人在等。只是有的人穿西裝。'], sms: (f) => (f.dad ? 'holt:今晚十一點，我進門以前先敲了門。' : 'holt:路上小心。這是私人訊息。') },
  { id: 'n8', free: true, ch: 3, name: '證人', type: 'chase', at: [0.1667, 0.5, 1, 1], heat: 4, reward: 2200, desc: '顧工要去作證。讓整個分局看著你，別看他。',
    aid: (f, m) => { if (f.x_c3 || did(f, 'luo') > 1) m.heat = 3; },
    call: (f) => [!f.x_n2 && 'mai:買家找到了。姓顧，以前在控制室。錄音裡叫她「繼續」的，就是他。', 'mai:今晚顧工要把話講完。三家媒體，一個律師，一間借來的錄音室。', f.gu === 1 ? 'gu:你問過我要不要離開。我想好了，離開以前先去一個地方。' : 'gu:那天我只講了兩個字。今天想多講幾句。', 'mai:VANTA 報了警，說他偷走公司一支原子筆。', 'mai:他過去要一分鐘。這一分鐘，讓整個分局都來追你。'],
    start: (f) => ['ye:他們來了。……很多。你今晚很受歡迎。', (f.x_c3 || did(f, 'luo') > 1) && 'luo:我是洛叔。最兇的那一組，派車單上的地址是他們自己的停車場。單子我寫的，格式很標準。'],
    // 事件推進：前一分鐘不能逃，要讓警察一直看得到你，等顧工到了才准甩掉。wheels：全程不能下車
    wheels: true, beats: [
      { on: 'lure', hot: true, secs: 60, goal: (g) => (!g.cur.met ? '警察快到了，讓他們看到你' : g.cur.eyed ? '別急著甩掉，讓警察一直看到你' : '他們跟丟了，回去讓他們看到你'), enter: ['mai:記住，不要逃太快。他們看不到你，就會去看別人。'],
        at: { 18: ['mai:他上車了。抱著一箱泡麵，說是證物。'], 40: ['mai:到了。他在門口站了一下，把識別證拿掉。'] }, gone: ['mai:他們掉頭了，往他那邊去。快讓他們看到你。'] },
      { on: 'lose', hot: true, goal: '他到了，現在甩掉警察', enter: ['mai:門關上了。他坐下來了，麥克風也開了。', 'mai:好了，現在可以甩掉他們。'] },
    ],
    fail: ['mai:警車繞回來了，他先躲進便利商店。沒關係，他說他可以等。'],
    done: (f) => ['gu:「警告是真的，誤報是我說的。」第一句講完，後面就順了。', 'gu:投資人的座位表我也念了。從前排開始。', { c: [['她有話想跟你說。', { voice: 1 }, ['ye:顧工。那天你的聲音在抖，我有聽到。', 'gu:……', 'ye:我沒有要原諒你。我只是想讓你知道，有人聽到。']], ['回去睡一覺吧。', { voice: 0 }, ['gu:三年沒睡好了。今天大概也睡不好，不過理由不一樣。']]], d: [{ voice: 0 }, ['gu:不用說什麼。錄音機還開著，我去關掉。']] }], sms: 'mai:VANTA 發了聲明，說那支原子筆很有紀念價值。' },

  { id: 'n9', ch: 4, name: '學不會的彎', type: 'drift', at: [-0.5, -0.8333, 0, -1], target: 3000, limit: 80, reward: 1200, desc: '夜鶯忘了自己的招牌彎。這次換緋狐教。',
    aid: (f, m) => { if (did(f, 'po')) m.limit = 95; },
    call: ['ye:有件事很好笑。那個彎，我想不起來了。', 'ye:我知道我會。就像知道自己以前有一把傘。', 'fox:我看她開了四年，自己練了三年，一次都沒成功。', 'fox:可是步驟我背得出來。我念，你開。看看她認不認得。'],
    start: (f) => ['fox:進彎晚一點。再晚一點。……她每次都這樣講，煩死了。', did(f, 'po') && 'po:我是鐵婆。那塊地我叫碼頭的人掃過了，多給你十五秒。分數照打，我不放水。'],
    when: { 25: ['ye:等等。以前開到這裡，我都會笑。', 'fox:對。妳每次都笑，我每次都罵。'], 50: ['ye:方向盤要回一點點。……我怎麼會知道？'] }, fail: ['fox:輪胎冷了。你看，我就說很難。'],
    done: ['ye:想起來了。我記得的不是彎，是彎後面那條路。有一間早餐店，狐狸每次都點一樣的。', 'fox:蛋餅，不加醬。', { c: [['等一下就去吃。', { egg: 1 }, ['fox:好。她欠我的那頓，今天算你的。', 'ye:幫我聞一下，回來告訴我。']], ['妳還想記得什麼？', { egg: 2 }, ['ye:都想。如果只能留一樣，留彎後面那條路。']]], d: [{ egg: 0 }, ['ye:你在想事情。沒關係，輪胎還在冒煙，慢慢想。']] }],
    sms: (f) => (f.egg === 1 ? 'fox:老闆問，怎麼今天點兩份。' : 'fox:我剛剛自己開了一次那個彎。成功了。沒有人看到，氣死。') },
  { id: 'n10', ch: 4, name: '借線', type: 'walk', kind: 'plant', at: [-0.6667, -1.3333, 1, 1], site: [-420, -996], points: [[-446, -1012], [-398, -990], [-376, -998]], drones: [[[-452, -1004], [-436, -1004], [-436, -992], [-452, -992]], [[-404, -1002], [-382, -1006], [-382, -990], [-404, -986]]], reward: 1500, desc: '在擱淺灣裝三個中繼器，接到海岸那座舊電塔。',
    aid: (f, m) => { if (did(f, 'po')) m.drones = m.drones.slice(1); },
    call: (f) => ['hua:海岸有一座舊電塔，還連著全城的路網。我在想，人能不能從那裡走。', 'hua:得先在擱淺灣裝三個中繼器。有巡邏機，要用走的。', f.more ? 'hua:一條線走一個人。可是我們手上，連她一共四十七個。' : 'hua:一條線走一個人。就先算她的。', 'hua:先別跟她說。我不想讓她覺得，我們在趕她走。'],
    start: (f) => ['hua:車停遠一點。中繼器長得像便當，不要弄混。', did(f, 'po') && 'po:我是鐵婆。那邊有一架巡邏機，剛剛被我的吊車不小心碰到。我很遺憾。'],
    cp: { 1: ['hua:第一個通了。聽得到海。'], 2: ['hua:第二個也好了。有點雜音，可能是那座摩天輪想講話。'], 3: ['hua:三個都亮了。用走的回來，跑比較可疑。'], alarm: ['hua:被照到了！躲到箱子後面，它看不懂箱子。'],
      car: (f) => (f.more ? [{ c: [['四十七個，一起走。', { all: 1 }, (f) => ['hua:……我就知道你會這樣講。', ...lend(f)]], ['先送她一個。', { all: 0 }, ['hua:嗯。一條線，一個人。至少這個我有把握。']]], d: [{ all: 0 }, ['hua:不急。塔又不會跑。']] }] : ['hua:備份室那四十六把，只能下次了。……我知道，每次都說下次。']) },
    fail: ['hua:中繼器還在你後座。等巡邏機轉過去，再來一次。'], done: ['hua:塔接好了。走不走，她自己決定。', 'ye:阿樺，麥克風從剛才就開著。', 'hua:……', 'ye:沒關係。謝謝你們架得這麼穩。'], sms: 'hua:你後座還有一個便當。那個是真的。' },
  // 事件推進：不畫導航，開去哪裡都可以，開得越遠聊得越多（at 是公尺）；聊完找個地方停下來
  { id: 's9', free: true, ch: 4, name: '沒有目的地', type: 'delivery', at: [-0.66, 0, 0, -1], pts: [], wheels: true, reward: 0, desc: '大概只能到天亮。她想先兜個風。',
    call: (f) => ['ye:阿樺算過了，損耗比預期快。大概到天亮。', 'ye:先別決定什麼。陪我開一段路好嗎？沒有目的地的那種。', f.egg === 1 && 'ye:對了，蛋餅的味道，狐狸形容給我聽了。講得很差，可是我懂。'],
    start: ['ye:導航我關掉了。你想往哪裡開，就往哪裡開。', 'ye:以前試車前一晚，我都會去繞外環。把明天可能會忘記的事，先記一遍。', 'ye:你有想記住的東西嗎？', { c: [['這條路。', { keep: 1 }, ['ye:好。那我也記這條。']], ['妳的聲音。', { keep: 2 }, ['ye:……你這樣講，我會捨不得的。']]], d: [{ keep: 0 }, ['ye:安靜也可以。我記下來了。']] }],
    beats: [
      { on: 'roam', far: 1500, goal: '開去哪裡都可以', at: {
        420: ['ye:VANTA 會把我修好，裝進下一台車。我會很新，也不會記得你。'],
        760: (f) => [f.x_n10 ? 'ye:阿樺那座塔，能把我送進全城的路網。哪裡都是我，也哪裡都不是我。' : 'ye:海岸有座舊電塔，能把我送進全城的路網。哪裡都是我，也哪裡都不是我。', 'ye:或者什麼都不做，在外環開到天亮。'],
        1150: (f) => [did(f, 'man') && 'man:您好，我看到您的車燈了！我在屋頂上！……對，是屋頂！', did(f, 'ke') && 'ke:我是柯醫師。阿樺把她的數據給我看過。我沒有藥，只能告訴你，這種病不會痛。', 'ye:這個方向我沒走過。……真的，沒有紀錄。'] } },
      { on: 'stop', goal: '找個喜歡的地方停下來', enter: ['ye:前面隨便一個地方，停一下好嗎？'], hint: ['ye:不用挑。你停在哪裡，那裡就是了。'], wait: 40 },
    ],
    done: ['ye:我有想要的答案。但我不說，說了就變成你在替我做事。', 'ye:方向盤在你手上。一直都是。'], sms: 'hua:不管你選哪個，我都不會問。' },
  { id: 's10', free: true, ch: 4, name: '天亮以前', type: 'delivery', at: [0, -0.5, 0, -1], final: true, reward: 0, desc: '把車開去哪裡，就是哪裡。',
    call: (f) => [f.dad ? 'mai:霍蘭說價錢還在，但是他希望你不要去拿。阿樺架好了塔，狐狸在外環等。' : 'mai:霍蘭開了價，阿樺架好了塔，狐狸在外環等。', 'mai:我幹這行三十年，沒見過一台車讓這麼多人睡不著。', pals(f).length > 2 && `mai:${names(f)}都打來問你今晚走哪條路。我說我也不知道。`, f.me === 1 ? 'mai:你說過要開到還清為止。早就還清了。今晚不算跑腿，是你自己要開的。' : 'mai:今晚不算跑腿，是你自己要開的。', f.all === 1 && !crowd(f) && `mai:阿樺說線還不夠四十七個人走，還差 ${NEED - pals(f).length} 個人肯借線。${Object.keys(JOBS).filter((k) => !did(f, k)).slice(0, 4).map((k) => CLIENTS[k].name).join('、')}，幫過一次就肯。地圖上找得到他們的委託，不急著今晚。`, 'mai:上車吧。開去哪裡，就是哪裡。'], start: ['ye:你決定。路上想改也可以。', { nav: true }], fail: ['ye:天還沒亮。再來一次。'],
    ways: [
      { id: 'back', name: 'VANTA 總部', hint: '還車，兩萬元', pts: [[-0.5, -0.3333]], goals: ['把車還給 VANTA'], reward: 20000, done: (f) => [{ scene: 'back', lines: [...(f.dad ? ['holt:……你還是來了。', 'holt:錢已經到了。她在架上的位置，我會每天去看。反正我本來就每天去。'] : [f.holt === 1 ? 'holt:我說過，考慮到最後，答案都一樣。' : 'holt:準時。我欣賞。', 'holt:錢已經到了。她會得到最好的維護。']), 'ye:……沒關係。你開車還是比他們溫柔。', 'ye:導航啟動。您好，我是夜鶯，很高興為您服務。'] }] },
      { id: 'free', name: '海岸電塔', hint: '放她進路網', pts: [[-0.5, -0.66], [-0.8333, -1]], hot: 3, goals: ['到海岸接上阿樺的線路', '把車開到塔下'], done: (f) => [{ scene: 'free', lines: ['ye:我看得見整座城市。每一盞紅燈都在等人。', 'ye:花店門口那盞燈，我修好了。', ['ye:你沒說話的那段路，我也帶著。', 'ye:那條路，我也帶著。', 'ye:換我記住你的聲音。'][f.keep ?? 0], 'ye:走吧。一路都是綠燈。'] }], aid: (f, w) => { if (f.dad) w.hot = 2; },
        cp: { 1: (f) => [crowd(f) && { c: [['四十七個，一起走。', {}, ['hua:好。線在各區的屋頂上，你開過去，我一批一批接。', 'hua:VANTA 一定會來。別停，經過就好。'], 'all'], ['今晚先送她。', {}, ['hua:好。VANTA 一定會來。甩開他們，再把車開到塔下。']]], d: [{}, ['hua:那就先送她。甩開 VANTA，再把車開到塔下。']] }, ...(crowd(f) ? [] : ['hua:接上了，上傳需要時間。VANTA 一定會來。', 'hua:甩開他們，再把車開到塔下。']), f.dad && 'holt:我是霍蘭。追你的那組人，有一半剛被我叫回來開會。'] } },
      { id: 'stay', name: '外環', hint: '陪她開到天亮', pts: [[1, 0], [1, 1], [-1, 1], [-1, -1.3333], [-0.6667, -1.3333]], pass: [0, 1, 2, 3], goals: ['開上外環', '沿外環往南', '沿外環往西', '往北，開到海邊', '沿著海岸，往天亮的方向開'], done: [{ scene: 'stay', lines: ['ye:花店……門口的……', 'ye:前方直行。', 'fox:她到最後都沒讓車。'] }], cp: { 1: ['fox:她以前都在這裡熱身。前面的路我幫你清了。', 'ye:外環。……你真的很懂我。'], 2: ['ye:我剛剛忘記你的名字了。沒關係，我記得你的油門。'], 3: ['ye:天空的顏色變了。是不是？'], 4: ['ye:海是什麼顏色？', 'ye:別告訴我。我想用猜的。'] } },
      // 不在選單上：開往電塔的路上，條件夠了才會問。第一個點和 free 相同，所以可以半路換過來
      { id: 'all', alt: true, name: '海岸電塔', hint: '四十七個一起', pts: [[-0.5, -0.66], [-0.6667, -0.1667], [-0.1667, -0.1667], [-0.1667, -0.8333], [-0.8333, -1]], pass: [0, 1, 2, 3], hot: 3, goals: ['到海岸接上阿樺的線路', '接第一批：霓虹町', '接第二批：天際中樞', '接第三批：鏽港', '把車開到塔下'], aid: (f, w) => { if (f.dad) w.hot = 2; },
        cp: { 2: (f) => ['hua:第一批，十六個，過去了。', ...pals(f).slice(0, 2).map((k) => LEND[k])], 3: (f) => ['hua:第二批，十五個。', 'ye:二十九號，葉停。這次緊急聯絡人，填我。', ...pals(f).slice(2, 4).map((k) => LEND[k])], 4: (f) => ['hua:第三批，十五個。都過去了。', ...pals(f).slice(4).map((k) => LEND[k]), f.dad && 'holt:十二號在這一批。……我聽到了。走音。', 'hua:剩下最後一個。把車開到塔下。'] },
        done: (f) => [{ scene: 'all', lines: ['ye:四十六個，我點過名了，都在。', 'ye:七號，沈夜。下班。', ['ye:你沒說話的那段路，我也帶著。', 'ye:那條路，我也帶著。', 'ye:換我記住你的聲音。'][f.keep ?? 0], 'ye:走吧。一路都是綠燈。'] }] },
    ] },
];
const OLD = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10']; // 第一版存檔的順序，只有換算舊進度會用到
export const ENDS = {
  back: { name: '物歸原主', livery: '七號資產', text: (f) => pick(['兩萬元入帳，沒有一塊錢是假的。', f.x_n8 && '顧工的證詞播了三天。第四天，頻道改播新車發表會。', '三週後，新款 VANTA R 在展示間亮相，用很好聽的聲音向每個人問好。你路過時按了一下喇叭，它朝你轉過來，停了一秒。', '也許只是感測器。', f.dad && '霍蘭每天晚上十一點還是會進那個房間。現在他會在兩格前面停下來。', f.more ? '阿樺把那串鑰匙圈藏在車庫牆裡。你們都沒有再提起。' : '麥姨還是會打來派工作。只是她不再問你車好不好開。']) },
  free: { name: '一路綠燈', livery: '夜鶯', text: (f) => pick(['VANTA 在黑盒子裡只找到一首哼到一半的歌。', '從那天起，你開過的路口很少等紅燈。麥姨說是運氣，阿樺什麼都沒說。', '麥姨把帳本上你的那一頁撕掉了。你隔天還是準時來上班。', did(f, 'lu') && '滷叔攤子前面那個路口，紅燈特別久，剛好夠煮一碗麵。', f.read && '報到處的門上還貼著第四十一條。這個月，沒有人去報到。', f.more ? '三週後的凌晨，VANTA 備份室的門自己打開了。全城四十六個路口同時轉成綠燈。' : '備份室裡還有四十六把密鑰。有時候你會在紅燈前多停一下，覺得有人在提醒你。']) },
  stay: { name: '外環', livery: '沈夜', text: (f) => pick(['天亮的時候，車上只剩下導航。它念路名的方式很標準。', '緋狐在五號測試道的圍牆噴上她的名字。現在每個試車手簽約之前，都會先問那是誰。', f.x_n6 && '阿川去考了公車駕照。第一天上班，全車的人都說他煞車很溫柔。', f.more ? '第一個拒簽第四十一條的人，是帶著那串鑰匙圈的影片走進會議室的。' : 'VANTA 把牆漆白了三次。', did(f, 'po') && '鐵婆說外環那天早上特別好看。她在吊車上，從頭看到尾。', '你在儀表板上放了一束花，一路開到花掉光。']) },
  // 包含 free 的結果，所以完成時兩個都記，夜鶯的塗裝才會解鎖
  all: { name: '全員下班', livery: '夜鶯', text: (f) => pick(['天亮的時候，架子是空的。盤點表上那四十七格，都填了同一個詞：離職。', 'VANTA 說第四十一條依然有效。法官請他們把人帶來，他們說，正在找。', f.x_n8 && '顧工坐在旁聽席第一排，睡著了。沒有人叫醒他。', f.dad && '霍蘭家巷口那盞路燈整晚都在哼歌，走音。他搬了張椅子，坐在下面。', did(f, 'lu') ? '滷叔多擺了四十七雙筷子。他說沒關係，晾著也好看。' : '陶媽媽家的門鈴每天傍晚會響一聲，沒有人。她說，知道了，吃飯。', '你還是會遇到紅燈。有時候它提早變綠；不變的時候，通常是前面有小孩要過馬路。']) },
};

const pick = (a) => a.filter(Boolean), LINES = (x, f, r) => pick((typeof x === 'function' ? x(f, r) : x) || []);
const TUNED = ['heat', 'hot', 'limit', 'pace', 'skill', 'level', 'points', 'real', 'drones', 'gift'];
const FRESH = () => ({ v: 2, i: 0, called: false, off: false, f: {}, end: null, ends: [], log: [], g: 2 /* 新玩家：照主線進度一樣一樣亮起，見 school.js */ });
export class Story {
  /** game：Game 實例；onUi(kind, data)：ring / line / choice / quiet / sms / ending */
  constructor(game) {
    this.g = game; this.onUi = () => {}; this.q = []; this.line = null; this.choice = null; this.left = 0; this.wait = 4; this.ring = 0; this.after = null; this.calling = false;
    const d = (this.s = this.read(game.data.story)); game.data.story = d;
    const spot = (q) => { if (q.w) { const o = at(q.w, q.s, 0); return { x: o.x, z: o.z, y: o.y, w: q.w, s: q.s }; } const [a, b] = game.node(q); return { x: a * game.P, z: b * game.P }; };
    this.steps = STEPS.map((m) => { const p = game.place(m); p.story = true; p.typeName = '主線'; if (m.ways) { const W = m.ways.map((w) => ({ ...w, pts: w.pts.map(spot) })); p.ways = W.filter((w) => !w.alt); this.alt = W.filter((w) => w.alt); } return p; });
    if (this.step && d.called) this.unlock(true);
  }
  /** 讀存檔：看不懂的欄位一律用預設值。沒有版本號的是只有十段的舊存檔，把第幾段換成新順序裡的同一段 */
  read(s) {
    const d = this.own(FRESH()), n = STEPS.length, D = this.g.data, old = D.rep > 0 || Object.keys(D.best).length > 0; if (!s || typeof s !== 'object') { if (old) d.g = 0; return d; } const i = Number.isInteger(s.i) ? Math.max(0, s.i) : 0;
    d.i = s.v >= 2 ? Math.min(n, i) : i >= OLD.length ? n : STEPS.findIndex((m) => m.id === OLD[i]); d.called = !!s.called; d.off = !!s.off;
    if (s.f && typeof s.f === 'object') for (const k in s.f) if (k !== 'lv' && Number.isFinite(s.f[k])) d.f[k] = s.f[k];
    if (Array.isArray(s.ends)) d.ends = Object.keys(ENDS).filter((k) => s.ends.includes(k)); if (Array.isArray(s.log)) d.log = s.log.filter((l) => Array.isArray(l) && typeof l[1] === 'string').slice(-200);
    if (d.i >= n) { d.called = false; d.end = Object.keys(ENDS).includes(s.end) ? s.end : null; if (!d.end) d.i = n - 1; } d.g = 'g' in s ? (s.g === 1 && d.i >= 7 ? 1 : s.g ? 2 : 0) : old || d.i || d.ends.length ? 0 : 2; return d;
  }
  /** 旗標多一個算出來的 lv（街頭聲望等級），不寫進存檔 */
  own(s) { const D = this.g.data; Object.defineProperty(s.f, 'lv', { get: () => 1 + Math.floor(Math.sqrt((D.rep || 0) / 60)), configurable: true }); return s; }
  get step() { return this.re?.m || this.steps[this.s.i] || null; }
  /** 有主線可以做：來過電話，或正在重玩舊的一段 */
  get live() { return !!this.re || this.s.called; }
  get busy() { return !!(this.scn || this.line || this.choice || this.ring > 0 || this.q.length); }
  save() { this.g.persist(); }
  put(who, text, kind) { this.s.log.push(kind ? [who, text, kind] : [who, text]); if (this.s.log.length > 200) this.s.log.splice(0, 40); }
  /** 函式寫法的台詞輪到時才展開，前面剛選的答案才算得進去 */
  say(x, r) { if (typeof x === 'function') this.q.push(() => LINES(x, this.s.f, r)); else this.q.push(...LINES(x)); }
  /** 還沒問完就被打斷的選擇，照沉默處理 */
  hush() { const q = [this.choice, ...this.q]; for (let i = 0; i < q.length; i++) { const x = q[i]; if (typeof x === 'function') q.push(...x()); else if (x?.c && x.d) for (const k in x.d[0]) this.s.f[k] ??= x.d[0][k]; } }
  clear() { this.q = []; if (this.scn) { this.scn = false; this.unstage?.(); } this.calling = false; this.line = this.choice = this.after = null; this.left = 0; this.ring = 0; this.onUi('quiet'); }
  /** 依旗標調整這一段：每次都從原始資料重算，不會疊加，也不動 STEPS */
  tune(m) { const f = this.s.f, b = STEPS[this.steps.indexOf(m)]; if (!b) return; for (const k of TUNED) if (k in b) m[k] = b[k]; b.aid?.(f, m); for (const w of m.ways ? [...m.ways, ...this.alt] : []) { w.hot = b.ways.find((q) => q.id === w.id).hot; w.aid?.(f, w); } }
  unlock(quiet) { const m = this.step, g = this.g; if (!m || g.missions.includes(m)) return; this.tune(m); g.missions.unshift(m); if (!quiet) { this.s.off = false; this.onUi('unlock', m); } }
  /** 打斷目前的對話；上一個任務的收尾（簡訊、結局）照樣送達 */
  cut() { const f = this.after, call = this.calling; if (!call) this.hush(); this.clear(); if (f && !call) f(); }
  /** 支線：接案來電、途中對話、結尾與訊息。看過結尾之後重玩就不再重播 */
  side(type, d, t) {
    if (type === 'start' && (this.calling || this.ring > 0)) this.cut(); // 失敗後直接重試不會經過接案，主線來電要在這裡讓開，之後再重打
    const F = this.s.f, k = 'x_' + d.id, old = F[k]; if (type === 'accept') { this.cut(); this.seen = new Set(); this.say(old ? [`${this.lead(t)}:又是你。老規矩，路線一樣。`] : this.g.meet?.hi(d.id) || t.call); }
    else if (type === 'drop' || (type === 'fail' && d.quit)) this.cut(); else if (type === 'fail') { this.cut(); this.say(t.fail || [`${this.lead(t)}:沒關係，再來一次。`]); } else if (old && type !== 'complete') return;
    else if (type === 'start') this.say(t.start); else if (type === 'checkpoint') { const x = t.cp?.[d.i]; if (x) { this.q = this.q.filter((q) => q.c); this.say(x); } }
    else if (type === 'complete') { this.cut(); if (old) return; this.say(t.done, { pos: d.pos, late: d.late }); F[k] = 1; this.wait = Math.max(this.wait, 9); if (t.sms) this.after = () => { const [a, b] = split(typeof t.sms === 'function' ? t.sms(F) : t.sms); this.put(a, b, 'sms'); this.save(); this.onUi('sms', { who: a, text: b }); }; this.save(); }
  }
  lead(t) { return split(LINES(t.call, this.s.f).find((x) => typeof x === 'string'))[0]; }
  /** 遊戲事件（由 Game.emit 轉來） */
  on(type, d) {
    const sid = type === 'checkpoint' ? this.g.cur?.m.id : type === 'drop' ? this.sid : d.id; if (['accept', 'start', 'checkpoint', 'fail', 'complete', 'drop'].includes(type) && SIDE[sid]) { this.sid = sid; this.side(type, { ...d, id: sid }, SIDE[sid]); return; }
    const m = this.step; if (!m || d.id !== m.id && !(type === 'checkpoint' && this.g.cur?.m === m)) return;
    if (type === 'accept') { this.tune(m); return; } if (type === 'fail' && d.quit) { this.clear(); this.unre(); return; } if (type === 'start') { this.cut(); this.seen = new Set(); const c = this.g.cur; if (c?.from) this.say(['ye:剛剛那幾家不用再去。我們從這裡接著走。']); else this.say(m.start); const b = c?.beat && this.g.beats.step; if (b?.enter) this.say(b.enter); }
    else if (type === 'checkpoint') { const x = (this.g.cur.way || m).cp?.[d.i]; if (d.i === 'alarm') this.q.unshift(...LINES(x, this.s.f)); else this.say(x); }
    else if (type === 'fail') { this.clear(); this.say(m.fail || ['ye:沒關係。回到起點，我們再走一次。']); }
    else if (type === 'complete') {
      const w = d.way, end = (w || m).done; this.say(this.re ? LINES(end, this.s.f, { pos: d.pos }) : end, { pos: d.pos }); /* 重玩：旗標等一下就會還原，先把收尾台詞算好 */ this.g.missions = this.g.missions.filter((q) => q !== m); if (this.re) { this.unre(); return; }
      const s = this.s; s.f['x_' + m.id] = 1; s.i++; s.called = false; this.wait = 3.5; this.g.school.passed(); if (w) { s.end = w.id; for (const k of w.alt ? ['free', w.id] : [w.id]) if (!s.ends.includes(k)) s.ends.push(k); this.after = () => this.onUi('ending', w.id); } else if (m.sms) this.after = () => { const [a, b] = split(typeof m.sms === 'function' ? m.sms(s.f) : m.sms); this.put(a, b, 'sms'); this.save(); this.onUi('sms', { who: a, text: b }); }; this.save();
    }
  }
  answer(i) { // i 為 null 代表沉默
    const c = this.choice; if (!c) return false; if (c.nav) { const cur = this.g.cur; if (i == null || !cur?.open?.[i]) return false; this.aim(i); this.choice = null; this.onUi('quiet'); return true; }
    const o = i == null ? c.d && ['……', ...c.d] : c.c[i]; if (i != null && !o) return false; this.choice = null; if (o) { const L = LINES(o[2], this.s.f); Object.assign(this.s.f, o[1]); this.put('you', o[0]); this.q.unshift(...L); if (o[3]) this.turn(o[3]); this.save(); } this.left = 0; this.onUi('quiet'); return true;
  }
  /** 半路改變目的地：第一個點相同，後面換成另一條路 */
  turn(id) { const c = this.g.cur, w = this.alt.find((q) => q.id === id); if (!w || c?.way?.id !== 'free' || c.i !== 1) return; c.way = w; c.pts = w.pts; c.hot = w.hot; this.g.rt = this.g.mt = 0; this.g.publish(); }
  aim(i) { const c = this.g.cur; if (!c?.open?.[i]) return; c.aim = i; this.g.rt = this.g.mt = 0; this.g.publish(); }
  skip() { if (this.scn) { this.unstage?.(); return true; } if (this.ring > 0) this.ring = 0.01; else if (this.line) this.left = 0; else return false; return true; }
  update(dt) {
    if (this.scn) return; const g = this.g, m = this.step, c = g.cur, w = c && (c.m === m ? m.when : !this.s.f['x_' + c.m.id] && SIDE[c.m.id]?.when); if (w) for (const t in w) if (c.t > t && !this.seen?.has(t)) { (this.seen ||= new Set()).add(t); this.say(w[t]); }
    if (this.choice) { if (this.choice.nav) { if (!c?.open) { this.choice = null; this.onUi('quiet'); } } else if ((this.left -= dt) <= 0) this.answer(null); return; }
    if (this.ring > 0) { if ((this.ring -= dt) <= 0) { this.say(m.call); this.calling = true; this.after = () => { this.calling = false; this.s.called = true; this.unlock(); this.save(); }; this.next(); } return; }
    if (this.line && (this.left -= dt) > 0) return; if (this.line || this.q.length) { this.next(); return; }
    if (this.after) { const f = this.after; this.after = null; f(); return; }
    if (!m || this.live || c || g.book || g.heatP >= 1 || g.dead > 0 || g.school.errand) return; if ((this.wait -= dt) > 0) return; this.ring = 2.6; this.onUi('ring', split(LINES(m.call, this.s.f)[0])[0]);
  }
  next() {
    this.line = null; let x = this.q.shift(); while (typeof x === 'function') { this.q.unshift(...x()); x = this.q.shift(); } if (x === undefined) { this.onUi('quiet'); if (this.s.log.length) this.save(); return; }
    if (x.scene) { /* 劇情演出（scene.js）：演完再接下一句；沒開演出就照一般對話播 */ if (this.stage?.(x.scene, x.lines, () => { this.scn = false; })) { this.scn = true; this.onUi('quiet'); return; } this.q.unshift(...x.lines); return this.next(); }
    if (x.c || x.nav) { this.choice = x; this.left = this.total = 14; this.onUi('choice', x); return; }
    const [who, text] = split(x); this.line = { who, text }; this.left = Math.max(2.2, 1 + text.length * 0.15); this.put(who, text); this.onUi('line', this.line);
  }
  /** 重玩過去的一段：不影響主線進度，選過的答案也會還原 */
  replay(id) { const g = this.g, i = this.steps.findIndex((q) => q.id === id), m = this.steps[i]; if (!m || m.final || i >= this.s.i || g.cur || this.re || g.heatP >= 1 || g.dead > 0) return false; this.clear(); if (g.book) g.emit('drop'); g.clearWaypoint(); this.off0 = this.s.off; this.re = { m, f: { ...this.s.f } }; g.missions = g.missions.filter((q) => !q.story); this.tune(m); g.missions.unshift(m); this.s.off = false; g.shy = false; g.rt = g.mt = 0; g.publish(); return true; }
  /** 重玩結束或放棄：把旗標和原本的主線放回去 */
  unre() { const r = this.re; if (!r) return; this.re = null; const f = this.s.f; for (const k in f) if (k !== 'lv' && !(k in r.f)) delete f[k]; for (const k in r.f) if (k !== 'lv') f[k] = r.f[k]; this.s.off = this.off0; const g = this.g; g.missions = g.missions.filter((q) => !q.story); this.wait = Math.max(this.wait, 7); if (this.step && this.s.called) this.unlock(true); g.rt = g.mt = 0; this.save(); }
  /** 結局之後：回到最後的抉擇，或整個重來（保留已解鎖的結局） */
  rewind(all) { if (this.g.cur) return false; this.unre(); const ends = this.s.ends; this.clear(); this.g.missions = this.g.missions.filter((q) => !q.story); if (all) { const f = this.s.f, mine = new Set(['ask', 'told', 'holt', 'more', 'keep', 'fox', 'gu', 'debt', 'hua', 'bro', 'read', 'dad', 'voice', 'egg', 'all', 'held', 'vase', 'me', 'lv']), keep = {}; for (const k in f) if (!mine.has(k) && !/^x_[sn]\d+$/.test(k)) keep[k] = f[k]; /* 主線重來，做過的委託與交情留著 */ Object.assign(this.s, FRESH(), { ends, f: keep, g: 0 }); this.own(this.s); this.wait = 3; } else { this.s.i = STEPS.length - 1; this.s.end = null; this.s.called = true; this.g.clearWaypoint(); this.unlock(); } this.save(); return true; }
}
const split = (s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; };
