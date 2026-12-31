// 五個幫主（占地盤第 3 段，企劃在 docs/turf-plan.md）：一區的據點全拿下，幫主會打電話來，地圖上多一場對決。每場用一種已經有的玩法。
// 任務走事件推進（beats.js）；on:'do' 的小段由這裡的函式每幀推進。打贏有專屬塗裝或車，那一幫之後少來一半。
import { SIDE } from './side.js';
import { CAST } from './story.js';
import { Convoy } from './ambush.js';
import { ZIPS, along } from './zips.js';
import { groundY } from './vehicles.js';
const hyp = Math.hypot, OFF = 12;
Object.assign(CAST, {
  mei: { name: '梅先生', role: '消音社', col: '#c9d3dd', look: -1 }, ya: { name: '大牙嫂', role: '鏽牙會', col: '#ff8a4a', look: -1 }, crow: { name: '老鴉', role: '鐵鴉', col: '#9aa3ad', look: -1 },
  rain: { name: '雨娘', role: '紙傘幫', col: '#ff4d6a', look: -1 }, tide: { name: '潮生', role: '退潮', col: '#25e6f0', look: -1 },
});

// ---------- 打架：頂樓或街上，一批一批來 ----------
/** 生一批空手的人；boss 為真時第一個是幫主，比較耐打、個頭大一點 */
function crew(B, z, L, n, boss, gang) {
  const G = B.g, out = []; for (const [x, w, y] of L) { if (out.length >= n) break; if (out.some((f) => hyp(f.x - x, f.z - w) < 1.6)) continue; const f = G.street?.hire(x, w, { street: true, y, l: { x, z: w }, gang: [gang], inside: z.inside }); if (!f) break; if (boss && !out.length) { f.armor = 0.75; f.chief = true; if (f.man) f.man.size = 1.1; } out.push(f); }
  if (!z.men) { z.men = []; B.mess.push(() => { for (const f of z.men) { if (f.man) G.gigs.thugs.free(f); f.dead = true; } G.gigs.foes = G.gigs.foes.filter((f) => !f.dead); }); } z.men.push(...out); z.L = out; G.gigs.audio?.sfx('heat'); return out.length;
}
const alive = (z) => (z.L || []).filter((f) => !f.wreck && !f.dead);
const fists = (G) => { if (!G.gigs.arms?.w?.melee) G.gigs.arms?.pick(4); };
function brawl(B, c, dt, b) {
  const G = B.g, p = G.pl, D = G.dens, z = (c.z ||= { w: 0, off: 0, t: 1.5 });
  if (!z.den) { if (!D || !G.sky) return B.next(); z.den = D.tale(B.lift, {}); D.survey(z.den); z.inside = z.den.inside; fists(G); }
  if (!B.up) { z.off += dt; c.obj = `回到頂樓　${Math.max(1, Math.ceil(OFF - z.off))}`; if (z.off > OFF) G.fail('你離開了頂樓'); return; } z.off = 0;
  const n = alive(z).length; if (n) { c.obj = `${z.w === b.waves.length ? b.last : '打倒他們'}　剩 ${n}`; z.t = 2.5; return; } if (z.w >= b.waves.length) return B.next();
  c.obj = z.w ? '還有人上來' : '他們過來了'; if ((z.t -= dt) > 0) return; const L = z.den.spots.map((s) => [s[0], s[1], B.lift.y1]).filter((s) => { const d = hyp(s[0] - p.x, s[1] - p.z); return d > 5 && d < 22; }).map((s) => [s, -((s[0] - p.x) * Math.sin(p.yaw) + (s[1] - p.z) * Math.cos(p.yaw)) / hyp(s[0] - p.x, s[1] - p.z) + Math.random() * 0.8]).sort((a, q) => a[1] - q[1]).map((q) => q[0]), /* 大多從你面前上來 */ [k, boss, say] = b.waves[z.w++]; if (!crew(B, z, L, k, boss, '鏽牙會')) return; if (say) G.story.say(say);
}
// ---------- 追車：一整隊貨車 ----------
function haul(B, c, dt, b) {
  const G = B.g, p = G.pl, z = (c.z ||= { t: 0 }); if (!z.con) { c.obj = '找貨車的位置'; if ((z.t -= dt) > 0) return; z.t = 1; const e = G.P * (G.N - 1), D = [[-e, -e], [e, -e], [-e, e], [e, e]].sort((a, q) => hyp(q[0] - p.x, q[1] - p.z) - hyp(a[0] - p.x, a[1] - p.z))[0], con = new Convoy(G, { x: D[0], z: D[1], kind: 'harbor' }, b.n, 120, 260); if (!con.vans.length) return; con.top = b.v; z.con = con; B.mess.push(() => con.clear()); G.gigs.audio?.sfx('heat'); }
  const n = z.con.step(dt), L = z.con.live; if (n && L.length) G.emit('checkpoint', { i: b.n - L.length, n: b.n, text: `攔下一輛，還剩 ${L.length} 輛` }); if (!L.length) return B.next(); if (L.some((q) => q.here)) return G.fail('貨車開走了');
  c.obj = `${p.foot ? '回到車上，' : ''}攔下貨車　剩 ${L.length} 輛`; const q = L.slice().sort((a, w) => hyp(a.x - p.x, a.z - p.z) - hyp(w.x - p.x, w.z - p.z))[0]; z.to = { x: q.x, z: q.z, y: q.y }; c.goal = z.to;
}
// ---------- 屋頂追逐：滑索 → 跳下去滑翔 → 落地打一架 ----------
const LINE = ZIPS[20], LAND = [-597, -664], AHEAD = 21;
function flee(B, c, dt) {
  const G = B.g, p = G.pl, M = G.meet, z = (c.z ||= { s: 0, t: 0, p: [LINE[0] + 1.2, LINE[1] - 3.3, LINE[2] + 2.4] }), y = B.feet(); if (z.s < 4) { if (!z.a && M?.people) { z.a = M.put('boss', { rig: 'm5', gear: 1 }, { x: z.p[0], z: z.p[2], y: z.p[1], yaw: 0 }); B.mess.push(() => { if (z.a) M.leave(z.a); z.a = null; }); } const q = z.a && M.live(z.a); if (q) { q.x = q.hx = z.p[0]; q.z = q.hz = z.p[2]; q.y = q.hy = z.p[1]; q.face = z.s === 0 || z.s === 2; if (z.a.at) Object.assign(z.a.at, { x: z.p[0], z: z.p[2], y: z.p[1] }); } }
  const d = hyp(z.p[0] - p.x, z.p[2] - p.z), go = (s, T, say) => { z.s = s; z.t = 0; c.left = T; if (say) G.story.say(say); G.gigs.audio?.sfx('ping'); }; z.t += dt; if (c.left != null && (c.left -= dt) <= 0) return G.fail('跟丟了');
  if (z.s === 0) { c.obj = '走過去找潮生'; c.goal = { x: z.p[0], z: z.p[2], y: z.p[1] }; if (p.foot && d < 7 && Math.abs(y - z.p[1]) < 3) go(1, 45, ['tide:你抓得到我，我們再談。']); }
  else if (z.s === 1) { const L = hyp(LINE[3] - LINE[0], LINE[4] - LINE[1], LINE[5] - LINE[2]), k = Math.min(1, z.t * AHEAD / L), a = along(LINE, k); z.p = [a[0], a[1] - (k < 1 ? 2.1 : 3.3), a[2]]; c.obj = '抓住滑索追上去'; c.goal = d > 8 && !G.zips?.ride ? { x: LINE[0], z: LINE[2], y: LINE[1] - 3.3 } : null; if (k >= 1 && p.foot && d < 10 && Math.abs(y - z.p[1]) < 4 && !G.zips?.ride) { z.from = z.p.slice(); go(3, 60, ['tide:你怎麼還在追？']); } }
  else if (z.s === 3) { const k = Math.min(1, z.t / 6), e = k * (2 - k), g = groundY(...LAND); z.p = [z.from[0] + (LAND[0] - z.from[0]) * k, g + (z.from[1] - g) * (1 - e) + Math.sin(k * 3.14) * 5, z.from[2] + (LAND[1] - z.from[2]) * k]; c.obj = y > 12 ? '往外跳，張開滑翔翼追下去' : '他在街上，追過去'; c.goal = { x: LAND[0], z: LAND[1] }; if (k >= 1 && d < 22 && y < 4) { if (!p.foot) { c.obj = '下車，追上他'; return; } if (z.a) { M.leave(z.a); z.a = null; } c.left = null; z.s = 4; z.inside = (x, w) => G.street.clear(x, w); fists(G); const L = []; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 1 + i * 0.35, x = LAND[0] + Math.sin(a) * r, w = LAND[1] + Math.cos(a) * r; if (G.street?.clear(x, w)) L.push([x, w, groundY(x, w)]); } if (!crew(B, z, L, 3, true, '退潮')) return B.next(); G.story.say(['tide:好，我不跑了！你們兩個過來幫忙！']); } }
  else { const n = alive(z).length; if (!n) return B.next(); c.obj = `打倒潮生和他的人　剩 ${n}`; c.goal = null; z.off = d > 60 ? (z.off || 0) + dt : 0; if (z.off > OFF) G.fail('你離開了'); }
}

/** type 決定地圖上的圖示分類；site 是電梯大樓 */
export const BOSS = {
  corp: { id: 'b1', type: 'walk', name: '梅先生的安靜', at: [0, 0.6667, 1, 1], pts: [[0, 0.6667]], site: { x: 62, z: 418, y1: 88 }, den: { gang: ['消音社', ''], box: '資料箱', lvl: 2 }, hush: true, reward: 3000, desc: '幫主對決：潛入頂樓，拿走消音社的錄音。被發現就算輸。',
    beats: [
      { on: 'top', far: true, raid: true, goal: (g) => (g.pl.foot ? '走進發光的電梯，上頂樓' : '開到紅蓮區的交叉塔，搭電梯上頂樓') },
      { on: 'steal', goal: '不要被發現，打開資料箱' }, { on: 'away', leap: true, goal: '安靜地離開頂樓' },
    ] },
  neontown: { id: 'b2', type: 'walk', name: '大牙嫂請客', at: [-0.5, 1.1667, 1, 1], pts: [[-0.5, 1.1667]], site: { x: -418, z: 898, y1: 81 }, reward: 3500, desc: '幫主對決：上頂樓，徒手打贏鏽牙會兩批人和大牙嫂。',
    beats: [{ on: 'top', far: true, goal: (g) => (g.pl.foot ? '走進發光的電梯，上頂樓' : '開到南邊的鋼架塔，搭電梯上頂樓') }, { on: 'do', tick: brawl, last: '打倒大牙嫂和她的人', waves: [[3, false, ['ya:先讓他們陪你熱身。']], [3, true, ['ya:夠了，全部讓開，老娘自己來！']]] }] },
  harbor: { id: 'b3', type: 'delivery', name: '老鴉搬家', at: [0.8333, -0.5, 1, -1], pts: [[0.8333, -0.5]], wheels: true, reward: 4000, desc: '幫主對決：老鴉要帶著整個倉庫逃走。四輛貨車，一輛都不能放過。',
    beats: [{ on: 'do', tick: haul, n: 4, v: 14 }] },
  lotus: { id: 'b4', type: 'race', name: '雨娘的傘', at: [0.3333, 1, 1, 1], pts: [[0.8333, 1], [0.8333, 0.5], { w: 'kite', s: 260 }, [0.3333, 0.1667], [0.3333, 0.6667]], duel: '雨娘', skill: 35, reward: 3500, desc: '幫主對決：一對一，先到的人留下紅蓮區。輸了可以馬上再來。' },
  coast: { id: 'b5', type: 'walk', name: '追上潮生', at: [-0.8333, -0.6667, 1, 1], pts: [[-0.8333, -0.6667]], site: { x: -622, z: -537, y1: 90 }, reward: 4000, desc: '幫主對決：從頂樓一路用滑索和滑翔翼追潮生，落地再打一架。',
    beats: [{ on: 'top', far: true, goal: (g) => (g.pl.foot ? '走進發光的電梯，上頂樓' : '開到擱淺灣的爛尾樓，搭電梯上頂樓') }, { on: 'do', tick: flee, leap: true }] },
};
/** 打贏之後拿到什麼（garage.js 的 lock 用幫派代號解鎖） */
export const PRIZE = { corp: '塗裝「消音」', neontown: '塗裝「鏽牙」', harbor: '廂型車「KARASU」', lotus: '塗裝「紙傘」', coast: '塗裝「退潮」' };
export const CALL = {
  corp: ['mei:你好。我說話很小聲，請你把音量調大。', 'mei:你拿走了我們的頂樓，而且拿得很吵。', 'mei:交叉塔上有一箱錄音，裡面錄的都是你。你拿得走又不吵醒任何人，中樞就歸你。'],
  neontown: ['ya:喂！那三棟都是你拿的？', 'ya:有膽量！我在鋼架塔的頂樓擺了一桌，我請客。', 'ya:不准帶槍，帶拳頭來就好。你打得贏，霓虹町的人都叫你老闆。'],
  harbor: ['crow:碼頭沒了，倉庫也沒了，我認輸。', 'crow:剩下的東西我裝了四輛車，現在就出城。', 'po:我是鐵婆。他車上裝的是我們的吊具，你一輛都別放走。'],
  lotus: ['rain:下雨天最適合談事情。', 'rain:我不打架，衣服會濕掉。我們比一場車。', 'rain:你先到，紅蓮區就是你的。我先到，你就把傘還給我。'],
  coast: ['tide:你好，我是潮生。我在一棟蓋到一半的樓上面。', 'tide:你想要整個海灣？可以，先抓到我再說。', 'tide:先告訴你，到現在還沒有人抓到過我。'],
};
const T = {
  b1: { start: ['mei:他們都在聽。你走路小聲一點。'], fail: ['mei:你太大聲了，請重來一次。'], done: ['mei:……箱子不見了，沒有人聽見。', 'mei:很好，中樞歸你。以後我們只幫你保持安靜。'], sms: 'mei:（這則訊息沒有聲音。）' },
  b2: { start: ['ya:電梯我幫你留著，上來就不能後悔。'], fail: ['ya:起來起來，菜都還沒上。再來一次！'], done: ['ya:哈！我又少了一顆牙，值得！', 'ya:大家聽好，從今天起這個人就是老闆！販賣機全部打八折！'], sms: 'ya:剩菜我幫你打包了，放在你的頂樓。' },
  b3: { start: ['crow:別追了，車上只是一些舊東西。', 'po:那些舊東西有十二噸，全部攔下來。'], fail: ['po:有一輛開走了。他還會回來搬第二趟，我們等他。'], done: ['crow:……好吧，我不搬了，鏽港是你的。', 'crow:黑色那輛廂型車留給你。它很耐撞，我試過很多次。'], sms: 'po:吊具全都回來了。你想不想學開吊車？' },
  b4: { start: ['rain:路很滑，你慢慢來，別跟得太緊。'], fail: ['rain:把傘還給我吧。……你想再借一次也可以。'], done: ['rain:你先到了。我很久沒看過別人的車尾燈了。', 'rain:紅蓮區給你。下雨的時候記得開慢一點。'], sms: 'rain:那把傘送你。它會漏水，我沒有修。' },
  b5: { start: ['tide:我在頂樓等你，這裡風很大，很舒服。'], fail: ['tide:你這樣就跟丟了？我還沒開始跑呢。'], done: ['tide:好、好，你抓到了。快放手，我的外套是租來的。', 'tide:海灣歸你。漲潮的時候記得把東西收高一點。'], sms: 'tide:下次換你跑，我來追。' },
};
for (const k in BOSS) { const id = BOSS[k].id; SIDE[id] = { call: [`${CALL[k][0].split(':')[0]}:我在等你。`], ...T[id] }; }
