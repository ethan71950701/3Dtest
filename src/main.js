import { hdrSupported, makeHDR } from './hdr.js';
import { News } from './news.js';
import { Horn } from './horn.js';
import { Chat } from './chat.js';
import { Inside } from './inside.js';
import { Heli, HELI, ROTOR, rotors } from './heli.js';
import { Spill } from './spill.js';
import { MOTO, RIDER, FORK, SCREEN, TOP, DOWN, UP, HEAD, STAND, FELL, lift as raise } from './moto.js';
import { Lifts } from './lifts.js';
import { Zips } from './zips.js';
import { Dens } from './dens.js';
import { Turf } from './turf.js';
import { Street } from './street.js';
import { Ware } from './ware.js';
import { WING } from './wing.js';
import { Guide } from './navline.js';
import { Foot } from './foot.js';
import { Intro, SPOT } from './intro.js';
import { Arms, TURRET } from './arms.js';
import { probeLimit } from './limit.js';
import { Crash, worn } from './damage.js';
import * as THREE from 'three';
import { Engine, PRESETS } from './engine.js';
import { P, N, halfW, rng, RAIL_Z, RAIL_V } from './city.js';
import { Player, Traffic, Agent, Solids, pose, groundY } from './vehicles.js';
import { probe, at, cutAt, surface } from './ways.js';
import { paintBoard } from './board.js';
import { Storm } from './storm.js';
import { Ghost } from './ghost.js';
import { Net } from './net.js';
import { TYPES } from './carmesh.js';
import { Garage, PRESETS as PAINTS } from './garage.js';
import { Audio } from './audio.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { Master, awake } from './photo.js';
import { People } from './people.js';
import { Scene } from './scene.js';
import { pad, B } from './pad.js';
import { seat, mul, wheelM } from './cabin.js';
import { HS } from './damage.js';
import { TODS } from './daylight.js';
import { hours } from './hours.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const isTouch = matchMedia('(pointer:coarse)').matches; if (isTouch) document.body.classList.add('touch');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, off: false /* 換存檔、準備重新載入時不再寫入 */, set(k, v) { if (this.off) return; try { localStorage.setItem(k, v); } catch { /* 無痕模式 */ } } };
const gar = new Garage(store); // 車庫：目前的車款與塗裝
const VIEWS = ['最終畫面', '漫射光', '反射', '反照率', '法線'], CAMS = ['追車', '遠距追車', '車內', '車頭'], CAMI = [0, 4, 1, 5] /* 內部編號；2 環繞、3 電影只供開場與測試 */, WX = [['暴雨', 1, 1, 0.0078], ['雨後', 1, 0, 0.0058], ['乾燥', 0, 0, 0.004], ['豪雨濃霧', 1, 1, 0.03, 1] /* 第五個：陰沉，整體偏青灰、更暗 */];

const PACE = [0.75, 1, 1.4, Infinity];
const HDRK = [1, 2.2, 3.5, 5]; /* 峰值：一般白色的幾倍 */ let hdrLv = 0, hdr = null, hdrWait = null;
/** HDR 開關與強弱；第一次打開才建立 */
function setHDR(i) {
  hdrLv = i; store.set('nh-hdr', i); if (!i) { hdr?.off(); hdr = null; E.peak = 1; return; } if (hdr || hdrWait) return;
  const fail = () => { hdr?.off(); hdr = null; E.peak = 1; hdrLv = 0; store.set('nh-hdr', 0); toast('這台裝置開不了 HDR', 3000); };
  hdrWait = makeHDR($('gl'), fail).then((h) => { if (!h) return fail(); if (hdrLv) hdr = h; else h.off(); }, fail).finally(() => { hdrWait = null; });
}
let talk = 1;
let ghost = null, net = null, netView = { items: [], tags: [] }, netBump = null;
const tagV = new THREE.Vector3();
let E, pl, tr, solids, auto = null, autoK = 0, time = 40, playing = false, camMode = 0, wx = 0, orbit = { x: 0.6, y: 0.22, d: 6.2 }, last = 0, cinT = 0, cin = null, cut = true, paused = false, game = null /* 任務、警方與升級 */, foot = null /* 步行與駭入 */, spill = null /* 摔車 */, arms = null /* 武器 */, still = 0 /* 選單開著時還要重畫幾幀 */; const cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), v: 0 };
// 自由轉頭：a/e/z 是相對追車視角的偏移（目前值），ta/te/tz 是手指要的目標；放開後慢慢歸零，永遠不會瞬間跳
const look = { a: 0, e: 0, z: 1, ta: 0, te: 0, tz: 1, w: 0, t: 9, va: 0, ve: 0, vz: 0, held: false, home: false, reset() { Object.assign(this, { a: 0, e: 0, z: 1, ta: 0, te: 0, tz: 1, w: 0, t: 9, va: 0, ve: 0, vz: 0, home: false }); } };
let free = store.get('nh-free') !== '0'; /* 自由視角：轉到哪停在哪，要回正自己按 */
/** 把鏡頭轉回車後（走最短的方向） */
function recenter() { const n = Math.round(look.a / (2 * Math.PI)) * 2 * Math.PI; look.a -= n; look.ta = look.te = 0; look.tz = 1; look.home = true; }
/** 臨界阻尼彈簧：慢起慢收、不會衝過頭，換目標時速度連續。st 約為到位時間的四分之一 */
function damp(o, k, st, dt) { const v = 'v' + k, x = o[k] - o['t' + k], w = 2 / st, q = (o[v] + w * x) * dt, f = Math.exp(-w * dt); o[v] = (o[v] - w * q) * f; o[k] = o['t' + k] + (x + q) * f; }
const saved = (k, d) => { const v = store.get(k); return v === null || v === '' || isNaN(+v) ? d : +v; }; let sim_ = saved('nh-sim', 0); let blur = saved('nh-blur', 1), crash = null, news = null, horn = null, dmgOn = !!saved('nh-dmg', 1), nav = saved('nh-nav', 2), assist = saved('nh-help', saved('nh-assist', 1) ? 2 : 0), autoGas = !!saved('nh-gas', 0); // 路面導航 0 關 1 彎前 2 全程
const audio = new Audio(), keys = {}, touch = { steer: 0, g: 0, r: 0, h: 0, b: 0 };
const toast = (s, ms) => ui.toast(s, ms);

// ---------- 啟動 ----------
// 載入途中出錯一定要讓人看到，不能停在最後一句話
for (const t of ['error', 'unhandledrejection']) addEventListener(t, (e) => { const m = e.reason?.message || e.message; if (m && !window.__nh) ui.failed(`載入時出錯：${m}。請重新整理；還是不行的話，把這個畫面截圖給我`); });
async function boot() {
  try {
    hz = await probeHz(); E = new Engine($('gl')); const saved = store.get('nh-q'); E.setQuality(PRESETS[saved] ? saved : isTouch ? 'low' : 'medium'); E.res = res; { const s = store.get('nh-split'); if (s) E.split = s === '1'; }
    if (document.fonts) await Promise.race([Promise.all(['700 80px "Chakra Petch"', '900 80px "Noto Sans TC"'].map((f) => document.fonts.load(f, '霓虹 NEON'))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    await E.build((p, s, n) => ui.loading(p, s, n));
  } catch (e) { console.error(e); ui.failed('無法啟動：' + e.message + '。請用較新的 Chrome、Edge、Firefox 或 Safari，並開啟硬體加速。'); return; }
  hours.E = E; E.day.set(clamp(saved('nh-tod', 0), 0, TODS.length - 1)); if (!E.day.mode) { const h = +saved('nh-hour', 21.73); if (h >= 0 && h < 24) E.day.hour = E.day.tick = h; } solids = new Solids(E.city.solids); pl = new Player(solids); pl.sim = !!sim_; pl.assist = !!assist; useCar(); E.fx.navMode = nav; pl.onHit = (k) => audio.crash(k); tr = new Traffic(isTouch ? 26 : 44, solids); if (!cars) tr.setTraffic(false, pl); pl.x = -243; pl.z = -185; pl.yaw = 0; /* 開場正對大道盡頭的全息舞者 */ cin = { t: 'rel', a: [3.2, 0.95, -8.2], b: [2, 1.5, -6.6], l: [innerHeight < 520 ? 24 : 7, innerHeight > innerWidth ? -1 : 5.5, 30], f: 60, len: 8.5 }; setAuto(true, true);
  game = E.game = new Game({ pl, tr, solids, P, N, store }); ui.cloud.start(); ui.cloud.hit('open'); ghost = new Ghost({ game, store, cloud: () => ui.cloud, toast: (t) => ui.toast(t, 4000) }); ui.ghost = ghost;
  net = new Net({ cloud: () => ui.cloud, state: () => { if (!playing || !pl) return null; const c = pl.stolen || gar.col; return [pl.x, pl.y || 0, pl.z, pl.yaw || 0, pl.kind, (pl.foot ? 1 : 0) | (ui.mode !== 'drive' || netShy() ? 2 : 0), c[0], c[1], c[2], pl.foot ? 0 : pl.vx || 0, pl.foot ? 0 : pl.vz || 0].map((v) => Math.round(v * 1000) / 1000); }, event: (t, d) => { if (t !== 'stats') paintBoard(net, (id) => game.missions.find((q) => q.id === id)?.name || id); if (t === 'toast') ui.toast(d, 3500); else if (t === 'invite') ui.toast(`${d.name} 開了一場比賽，到選單「連線」按加入`, 5000); else if (t === 'go') netGo(d); else if (ui.mode === 'menu' && ui.tab === 'net') { if (t !== 'stats') ui.renderTab(); else ui.netStats(); } } }); ui.net = net;
  /** 比賽倒數和剛起跑的幾秒不能撞 */
  function netShy() { const c = game.cur; return c?.m.type === 'race' && (c.count > 0 || c.ask > 0 || c.t < 4); }
  netBump = () => { if (!net.on || pl.foot || pl.down || pl.kind === 16 || netShy()) return; for (const q of net.solids()) tr.peer(pl, q); };
  /** 連線比賽：大家傳送到起點並排開始 */
  function netGo({ race, i, n }) {
    const m = game.missions.find((q) => q.id === race && q.type === 'race'); if (!m) return; if (pl.foot) return ui.toast('你在步行，沒趕上這場。下次先上車', 3500); if (game.cur) return ui.toast('你正在做任務，沒趕上這場', 3500);
    ui.closeMenu(); const off = (i - (n - 1) / 2) * 3.2; Object.assign(pl, { x: m.x + Math.cos(m.yaw) * off, z: m.z - Math.sin(m.yaw) * off, y: 0, on: null, yaw: m.yaw, vx: 0, vz: 0 }); game.begin(race);
  } game.safe = !dmgOn; game.stunts.auto = () => !!auto; useCar(); gar.ends = () => [...game.data.story.ends, ...(game.turf?.prizes || [])]; ui.attach({ E, pl, tr, game }); if (hdrSupported()) setHDR(clamp(saved('nh-hdr', 0) | 0, 0, 3)); talk = clamp(saved('nh-talk', isTouch ? 2 : 1) | 0, 0, 3); /* 手機預設慢一點 */ if (game.story) game.story.pace = PACE[talk]; crash = new Crash({ E, pl, tr, solids, game, audio }); crash.on = dmgOn; pl.onDent = (...a) => { if (playing && !auto) crash.bump(...a); };
  foot = ui.foot = new Foot({ E, pl, tr, solids, game, crash, audio, gar, toast, touch: ui.touch, kbd: (k) => ui.kbd(k), auto: () => auto, view: () => camMode, cut: (soft) => { if (!soft) cut = true; cam.init = false; look.reset(); prev.delete('pl'); } }); spill = new Spill({ pl, tr, game, foot, solids, audio, crash, fx: E.fx, toast, accent: () => pl.stolen || gar.acc }); spill.on = !!saved('nh-spill', 1);
  foot.breach = (o) => ui.breach(o); foot.play = !!saved('nh-hg', 1);
  arms = new Arms({ E, pl, tr, solids, game, crash, audio, foot, toast, touch: ui.touch }); game.gigs.link({ ui, foot, arms, crash, audio, E }); game.dispatch.link({ foot, crash }); { const f = foot.all; foot.all = () => [...f.call(foot), ...game.rivals.filter((c) => c.raider)]; } /* 幫派的車打得到 */
  news = new News({ game, store, audio }); horn = new Horn({ E, tr, pl, audio, big: new Set(TYPES.flatMap((t, i) => (['bus', 'truck', 'van'].includes(t.name) ? [i] : []))) });
  lifts = game.lifts = new Lifts({ game, pl, foot, audio, E, store, toast }); sky = foot.sky = game.sky = new Heli({ prims: E.city.prims, pl, tr }); zips = game.zips = new Zips({ game, pl, foot, audio, toast }); dens = game.dens = new Dens({ game, pl, foot, audio, store, toast, lifts, sky }); game.turf = new Turf({ game, dens, audio, store, toast, col: () => gar.col }); game.applyUpgrades(); game.street = new Street({ game, pl, foot, audio, toast, sky }); scene = new Scene({ E, pl, time: () => time, hour: (h, end) => { if (E.day.mode && end) return E.day.set(E.day.mode); E.day.hour = h; if (!E.day.mode) E.day.tick = h; }, rain: (v) => { const o = E.U.uRain.value; E.U.uRain.value = v; return o; }, clear: (c) => { if (c) for (const q of tr.cars) if (Math.hypot(q.x - c.x, q.z - c.z) < 60 || (Math.abs(q.z - c.z) < 14 && Math.abs(q.x - c.x) < 420)) q.place(c.x, c.z, 430, 700); }, on: () => scnOn, ctx: () => ({ car: pl.foot ? game.beats.car() : pl, who: game.meet.with?.p || null, gang: game.beats.gang, box: game.beats.den?.crate, out: (game.beats.spot?.yaw || 0) + Math.PI, eye: [pl.x, pl.y + (pl.foot?.h || 0) + 1.65, pl.z] }), log: (w, t) => game.story.put(w, t), sfx: (n) => audio.sfx?.(n), act: (p, n) => { if (people?.C?.clips[p.g + n]) p.act = n; }, cut: () => { cut = true; } }); game.story.stage = (n, l, d) => scene.play(n, l, d); game.story.unstage = () => scene.end(); api.scene = scene; ware = game.ware = new Ware({ game, pl, foot, audio, store, toast, E }); sky.say = toast; sky.onBang = (k) => { audio.crash?.(0.3 + k * 0.6); game.bump(k, null); };
  { const f = game.onEvent; game.onEvent = (t, d) => { ghost.on(t, d || {}); if (d?.type === 'race' && (t === 'complete' || t === 'fail')) net?.done(t === 'complete' ? d.value : 0); if (t === 'complete') { const L = game.story.steps, i = L.findIndex((q) => q.id === d.id); if (i >= 0) ui.cloud.hit(i === L.length - 1 ? 'end' : 's' + (i + 1)); setTimeout(() => ui.cloud.sync(), 1500); } if (t === 'warp') { spill?.cancel(); cut = true; cam.init = false; setAuto(false); return; } if (t === 'repaired') { crash.repair(); foot.home(); if (d.tow) cut = true; } f(t, d); if (t === 'wrecked' && dmgOn) crash.explode(pl); }; } master = new Master({ E, touch: isTouch, draw: instant, cam: () => [freeCam, wx, E.day.mode, gar.car, gar.c, gar.a, gar.p, gar.f, gar.preset], say: (s, k) => ui.photoSay(s, k) }); try { await E.warm((p, s, n) => ui.loading(p, s, n), () => draw(1 / 60)); } catch (e) { console.error(e); } ui.ready(); last = 0; requestAnimationFrame(loop); people = new People({ E, tr, pl, touch: isTouch, game }); game.meet.link({ people, foot, E }); game.chat = new Chat({ game, people, pl, foot, audio, E }); game.inside = new Inside({ game, people, pl, tr, foot, audio, E, chat: game.chat, ui, toast }); setTimeout(() => people.set(crowd), 1500); /* 進遊戲後才在背景下載 */ window.__nh = { E, pl, tr, api, people, ui, game, crash, foot, arms, master, spill };
}
/** 換上目前選的車；換車時車況維持不變，但外觀損傷與零件跟著舊車留下 */
function useCar() { const c = gar.spec, was = pl.kind; if (foot?.own) { const o = foot.own; if (o.kind !== c.kind) { crash.hurt.delete(o); o.dmg = null; o.kind = c.kind; } return; } /* 自己的車停在別處 */ pl.kind = c.kind; pl.base = c.mul; game?.applyUpgrades(); if (was !== c.kind) { crash?.repair(); prev.delete('pl'); } }
pad.mode = saved('nh-trig', 0);
/** 頭上有沒有遮蔽：隧道、地下道、高架下層 */
const covered = () => { if (E.cam.position.y < -0.3 || game?.inside?.here) return true; if (!pl.on) return false; const q = probe(pl.on, pl.x, pl.z); return q.top !== null && q.top !== undefined; };
function weatherFx(dt) {
  if (!storm) { storm = api.storm = new Storm(E.U, audio); storm.bolt = saved('nh-bolt', 1); storm.lens = saved('nh-lens', 1); E.fx.puddle = (x, z) => audio.puddleAt(x, z); }
  if (E.fx.wet) { storm.wash = Math.max(storm.wash, E.fx.wet * 0.8); E.fx.wet = 0; }
  const cabin = cabOn(); storm.update(ui.frozen ? 0 : dt, { rain: E.U.uRain.value, covered: covered(), cabin, m: camM, ex: cabin ? seat(pl.kind)[0] : 0, sp: Math.abs(pl.speed), off: !playing || freeCam || ui.frozen || camMode === 1 && pl.kind !== MOTO && !cabin && !pl.foot });
}
/** 開場運鏡：車子放回大道起點，鏡頭從高空飛下來；按任何鍵就跳過 */
let hourT = 15; /* 自動時段：每 15 秒記住時刻，下次從這裡接著走 */ let sky = null, lifts = null, zips = null, dens = null, ware = null; /* 直升機、電梯、滑索、據點 */ let scene = null, scnKey = false, scnOn = saved('nh-scn', matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1); /* 劇情演出 */ let fly = null, flyDt = 0 /* 真實經過的秒數：幀數低時運鏡不會被拖長 */, flyOn = saved('nh-fly', matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1);
function takeoff() { if (!flyOn || E.gpu.soft && !api.fly) return; pl.x = SPOT.x; pl.z = SPOT.z; pl.yaw = SPOT.yaw; pl.y = 0; pl.on = null; pl.vx = pl.vz = pl.vy = pl.speed = pl.pitch = pl.roll = 0; for (const c of tr.cars) if (Math.hypot(c.x - pl.x, c.z - pl.z) < 45) c.place(pl.x, pl.z, 130, 260); document.body.classList.add('fly'); fly = new Intro(() => { fly = null; document.body.classList.remove('fly'); }); }
const land = (now) => { if (!fly) return; if (now) fly.finish(); else if (fly.skip(E.cam)) { cut = true; cam.init = false; } };
function start(full) { if (playing || !E?.city) return; if (full) fullscreen(true); HOST.NHTURN?.(); playing = true; calib = 70; ui.start(); audio.start(); ui.applyVol(); setAuto(false); takeoff(); camMode = CAMI[saved('nh-cam', 0)] ?? 0; cut = true; cam.init = false; if (E.gpu.soft) ui.toast('沒有用到顯示卡，會非常慢。請開啟瀏覽器的「硬體加速」', 9000); }
// ---------- 幀數上限 ----------
// 只提供螢幕更新率的整數分之一（60Hz → 30／60，120Hz → 30／40／60／120），每幀停留時間一致才不會一頓一頓
let hz = 60, fps = +store.get('nh-fps') || 0, fastRaf = 0, lastRaf = 0, starved = 0;
const snapHz = (ms) => [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240].reduce((a, b) => (Math.abs(1000 / b - ms) < Math.abs(1000 / a - ms) ? b : a));
const caps = () => { const l = []; for (let n = 8; n >= 1; n--) if (hz / n >= 29) l.push(Math.round(hz / n)); return l; };
const cap = () => { const l = caps(); return fps ? l.reduce((a, b) => (Math.abs(b - fps) < Math.abs(a - fps) ? b : a)) : isTouch ? l.filter((f) => f <= 61).pop() ?? l[0] : l[l.length - 1]; };
/** 自動解析度要追的幀數：沒選過就以 60 為目標，選了就照選的 */
const goal = () => (fps || isTouch ? cap() : Math.min(60, hz));
function retune() { slow = fast = 0; warm = 0; need = 5; since = 99; bad = 9; from = null; hold = 0; acc.length = accG.length = 0; }
const probeHz = () => new Promise((res) => { const d = []; let p = 0; const f = (t) => { if (p) d.push(t - p); p = t; if (d.length < 16) requestAnimationFrame(f); else res(snapHz(d.sort((a, b) => a - b)[8])); }; requestAnimationFrame(f); setTimeout(() => res(60), 900); });
// ---------- 輸出解析度 ----------
// 以畫面短邊計（720P = 短邊 720）；只列出這個螢幕顯示得出來的檔位。0 = 自動（依品質檔位），Infinity = 原生
let res = store.get('nh-res') === 'max' ? Infinity : +store.get('nh-res') || 0;
const screenP = () => Math.round(Math.min(screen.width, screen.height) * (devicePixelRatio || 1));
const resList = () => { const m = screenP(), l = [720, 1080, 1440, 2160].filter((r) => r <= m * 1.03); if (!l.some((r) => Math.abs(r / m - 1) < 0.03) && m < 2160) l.push(Infinity); return [0, ...l]; };
const resIdx = () => { const l = resList(), i = l.indexOf(res); return i >= 0 ? i : l.length - 1; }; // 換到較小的螢幕時用最高檔
const resName = (r) => (r === 0 ? '自動' : r === Infinity ? `原生 ${screenP()}P` : r === 2160 ? '4K' : `${r}P`);
function setRes(r) { res = E.res = r; store.set('nh-res', r === Infinity ? 'max' : r); E.dyn = 1; E.reset = 1; retune(); calib = 2; }
/** 連畫幾幀再等顯卡做完，量出真正的每幀耗時（毫秒）；先暖機，讓顯卡時脈升上來 */
/** 顯示卡被重啟後什麼都不會畫，量出來的數字是假的 */
const alive = () => { if (E.gl.isContextLost()) throw new Error('顯示卡中途重啟了，請重新整理網頁再測'); };
function realCost(n = 3, warmup = 2) { for (let i = 0; i < warmup; i++) draw(1 / 60); const t = E.sync(); for (let i = 0; i < n; i++) draw(1 / 60); return (E.sync() - t) / n; }
/** 瀏覽器不提供顯卡計時（多數手機）時：直接量三種解析度的耗時，一次設到這台裝置撐得住的最高檔，不必慢慢試 */
let calib = 0 /* 幾幀後要量 */, autoCap = false, doubt = 0 /* 還要實跑多少毫秒才決定要不要改 30 幀 */;
/* 量一次顯卡的結果按「畫質＋畫面大小」記在這台裝置；之後偏掉由遊戲中的自動微調補正 */
const calSig = () => [E.preset, E.ow, E.oh].join(), calMemo = () => { try { return JSON.parse(store.get('nh-cal')) || {}; } catch { return {}; } };
const calKnown = () => { const v = calMemo()[calSig()]; return Array.isArray(v) && v.length === 3 && v.every((q) => q > 0 && q < 1e4) ? v : null; };
let calWork = null /* 正在分幀量 */;
/** 分幀量：每個畫面照常畫一幀，順便量花多久，不會停住。yield true＝這一幀要量 */
function* calSteps() {
  const D = [1, 0.7, 0.45], C = [1e9, 1e9, 1e9], dyn = E.dyn;
  try {
    E.dyn = 1; for (let i = 0; i < 10; i++) yield false; // 先出力一下，顯卡時脈才會上來
    for (const i of [0, 1, 2, 2, 1, 0]) { E.dyn = D[i]; yield false; yield false; for (let n = 0; n < 3; n++) { const ms = yield true; if (ms > 0) C[i] = Math.min(C[i], ms); } }
    E.dyn = dyn; calibrate(realCost, C);
  } finally { if (calWork) E.dyn = dyn; }
}
function calStart() {
  if (testing || E.gpu.soft || E.tq?.n || calKnown()) return calibrate(); /* 不用量，或早就量過：立刻套用 */
  calib = 0; calWork = calSteps(); calWork.want = calWork.next().value;
}
function calFrame(dt) {
  const job = calWork, t = job.want ? E.sync() : 0; draw(dt); const r = job.next(job.want ? E.sync() - t : 0); if (r.done) { calWork = null; } else job.want = r.value;
}
function calibrate(cost = realCost, measured) {
  calib = 0; if (autoCap) { fps = 0; autoCap = false; } if (E.gpu.soft || E.tq?.n) return; const D = [1, 0.7, 0.45], C = [1e9, 1e9, 1e9], dyn = E.dyn; E.dyn = 1;
  const old = measured || (!testing && cost === realCost && calKnown());
  if (old) C.splice(0, 3, ...old); else {
  for (let i = 0, sum = 0; i < 12 && sum < 350; i++) sum += cost(2, i ? 0 : 1) * 2; // 閒置後顯卡時脈偏低，先持續出力再量，否則先量的會偏慢
  for (const i of [0, 1, 2, 2, 1, 0]) { E.dyn = D[i]; C[i] = Math.min(C[i], cost(C[i] > 60 && C[i] < 1e9 ? 1 : 3, 2)); } // 來回各一次取較快者
  }
  C[1] = Math.min(C[1], C[0]); C[2] = Math.min(C[2], C[1]); E.dyn = dyn;
  if (cost === realCost) { const sig = calSig(), all = Object.entries(calMemo()).filter(([k]) => k !== sig).slice(-5); store.set('nh-cal', JSON.stringify(Object.fromEntries([...all, [sig, C]]))); }
  const fit = (f) => { const b = 850 / f; if (C[0] <= b || C[2] > C[0] * 0.9) return 1; /* 降了也不會變快 */ if (C[2] >= b) return 0.45; const k = C[1] <= b ? 0 : 1; return clamp(D[k + 1] + (D[k] - D[k + 1]) * (b - C[k + 1]) / Math.max(C[k] - C[k + 1], 1e-3), 0.45, 1); };
  doubt = isTouch && !fps && cap() > 31 && fit(cap()) < 0.6 ? 8000 : 0; /* 手機顯卡跑得動時會自己降頻，單獨量一幀會偏慢（S25+ 的「低」量到 21 毫秒，實際穩定 60 幀）。先真的跑八秒，解析度還是升不上來才改 30 幀 */
  E.dyn = Math.floor(fit(goal()) * 20 + 1e-6) / 20; E.costs = C; E.reset = 1; retune(); bad = 9; need = 20; last = 0;
}
/** 效能檢測：比較兩種光追寫法，改用較快的那種，並列出每一步的占比 */
let testing = false; const STEP = { gbuf: '場景幾何', rt: '光追（單段）', rt1: '直接光', rt2g: '漫射走訪', rt3g: '漫射著色', rt3p: '漫射著色', rt3w: '反射著色', rt3x: '反射著色', rt2s: '反射走訪', rt3: '反射著色', rt3d: '漫射著色', temporal: '降噪', atrous: '降噪', comp: '合成', fog: '合成', taa: '重建', sky: '天空', sunh: '太陽陰影', copy: '雨滴拷貝', rainfx: '雨滴', mbv: '動態模糊', mbt: '動態模糊', mbn: '動態模糊', mb: '動態模糊', down: '泛光', up: '泛光', final: '調色輸出' };
async function bench(say) {
  if (testing) return; testing = true; const was = E.split, d0 = E.dyn, raf = () => new Promise((r) => requestAnimationFrame(r)), f = (v) => v.toFixed(1);
  try {
    E.dyn = 1; const solo = E.gpu.api === 'Direct3D 11' && was; /* Windows 編譯單段版要好幾分鐘，不比較，只量分段版 */ if (!solo) { say('編譯中…'); await raf(); await raf(); await E.useSplit(!was); } const T = [0, 0], O = solo ? [1, 1, 1, 1] : [0, 1, 1, 0]; // 交錯順序，先後的時脈與溫度差異會互相抵消
    for (let i = 0; i < 4; i++) { say(`檢測中 ${i + 1}/5…`); await raf(); await raf(); await E.useSplit(!!O[i]); T[O[i]] += realCost(6, 4) / (solo ? 4 : 2); }
    say('檢測中 5/5…'); await raf(); alive(); const best = solo ? true : Math.abs(T[0] - T[1]) > 0.04 * Math.max(...T) ? T[1] < T[0] : was; await E.useSplit(best); store.set('nh-split', best ? 1 : 0);
    const all = T[+best], head = `${PRESETS[E.preset].name}　輸出 ${E.ow}×${E.oh}　渲染 ${E.w}×${E.h}　光追 ${E.rw}×${E.rh}`, cpu = `程式 ${f(cpuMs)} ms`; calibrate();
    const keep = E.dyn; E.dyn = 1;
    const N = 6, o = {}; let sum = 0; E.tax = 0; draw(1 / 60); E.tare(); E.tax = E.tare(); for (let i = 0; i < N; i++) { await raf(); E.prof = {}; E.sync(); draw(1 / 60); const l = E.prof; E.prof = null; for (const k in l) { const n = STEP[k] || '後製'; o[n] = (o[n] || 0) + l[k]; sum += l[k]; } } E.tax = 0; E.dyn = keep; E.reset = 1; last = 0; alive();
    const cs = E.costs ? '　（' + E.costs.map(f).join('／') + ' ms）' : ''; say([`${E.gpu.name}　${E.gpu.api}`, head, solo ? `整幀 ${f(T[1])} ms（分段）` : `整幀 單段 ${f(T[0])} ms／分段 ${f(T[1])} ms → 使用${best ? '分段' : '單段'}`, `最高畫質約 ${Math.round(1000 / all)} FPS　${cpu}　目標 ${goal()} 幀 → 解析度倍率 ${Math.round(E.dyn * 100)}%${cs}`, '占比　' + Object.entries(o).map(([k, v]) => `${k} ${Math.round(v / sum * 100)}%`).join('　')].join('\n'));
  } catch (e) { console.error(e); E.prof = null; E.tax = 0; E.dyn = d0; await E.useSplit(was).catch(() => {}); say('檢測失敗：' + e.message); } testing = false;
}
/** 極限測試：固定地點、天氣與車速。流程與判斷在 limit.js，這裡只負責畫與計時 */
let testBlur = 0;
async function limit(say) {
  if (testing) return; testing = true; const raf = () => new Promise((r) => requestAnimationFrame(r)), s = { q: E.preset, res: E.res, dyn: E.dyn, wx, time, cam: freeCam }, fpsOf = (ms) => Math.round(1000 / ms), P2 = [720, 1080].filter((r) => r <= screenP() * 1.03); if (!P2.length) P2.push(screenP());
  const spots = [[[-243, 2.2, 8], [-243, 3, 60]], [[-6, 3, -130], [10, 8, -60]]]; let go = 0, stopped = false; const vis = () => { if (document.hidden) stopped = true; }; document.addEventListener('visibilitychange', vis);
  const shot = (k) => { const v = spots[k], z = go++ % 60 * 0.4; freeCam = { p: [v[0][0], v[0][1], v[0][2] + z], l: [v[1][0], v[1][1], v[1][2] + z], f: 62 }; if (!z) cut = true; time += 1 / 60; draw(1 / 60); };
  const run = (k, warm, n) => { for (let i = 0; i < warm; i++) shot(k); const t = E.sync(); for (let i = 0; i < n; i++) shot(k); return (E.sync() - t) / n; };
  // 每批都要連續出力夠久：批次太短，顯卡會在批次之間閒置而降頻，量到的就偏慢
  const batch = (ms, len) => clamp(Math.round(len / ms), 4, 40);
  const measure = async () => { let sum = 0, ms = 40; for (let k = 0; k < 2; k++) { for (let t = 0, was = 0; t < 1500;) { const n = batch(ms, 100); ms = run(k, 0, n); t += ms * n; if (t > 500 && Math.abs(ms - was) < was * 0.04) break; was = ms; } /* 速度穩定了才開始量 */ let best = 1e9; for (let i = 0; i < 2; i++) { await raf(); best = Math.min(best, run(k, 2, batch(ms, 200))); } sum += ms = best; } return sum / 2; };
  try {
    weather(1); time = 40; testBlur = 1; const keys = Object.keys(PRESETS), names = keys.map((k) => PRESETS[k].name), tell = (t) => say(`極限測試　${t}\n請不要切換畫面`), check = () => { alive(); if (stopped) throw new Error('測試時離開了畫面，請重新測一次'); }, use = async (i, j) => { await raf(); await raf(); E.setQuality(keys[i]); E.res = P2[j]; };
    const load = async (T, tick) => { const t0 = performance.now(), L = []; while (performance.now() - t0 < T) { tick?.(Math.ceil((T - performance.now() + t0) / 5000) * 5); await raf(); const n = batch(L.length ? L[L.length - 1][1] : 40, 150); L.push([performance.now() - t0, (run(0, 1, n) + run(1, 1, n)) / 2]); check(); } return L; };
    const R = await probeLimit({ names, P2, say: tell, warm: async () => { await use(Math.min(2, keys.length - 1), 0); await load(4000); }, measure: async (i, j) => { await use(i, j); const ms = await measure(); check(); return ms; },
      hold: async (i, j) => { await use(i, j); const l = (await load(8000)).filter((x) => x[0] > 4000).map((x) => x[1]).sort((x, y) => x - y); return l[l.length >> 1]; },
      soak: async (i, j, tag) => { await use(i, j); const T = 40e3; let shown = -1; const L = await load(T, (left) => { if (left !== shown) tell(`發熱測試（${tag}）：剩約 ${shown = left} 秒…`); }), med = (a, b) => { const l = L.filter((x) => x[0] >= a && x[0] < b).map((x) => x[1]).sort((x, y) => x - y); return l[l.length >> 1] || L[L.length - 1][1]; }, end = med(T - 8000, 1e9); return [med(1000, 9000), end, end > med(T - 18000, T - 10000) * 1.04]; } });
    const [h0, h1, still] = R.heat, B = (b) => (b ? `${b.name}（熱機實測 ${fpsOf(b.ms)}）` : '無'); say([`${E.gpu.name}　${E.gpu.api}　極限 FPS（不受螢幕與幀數上限限制）`, ...R.rows.map((row, i) => `${names[i]}　` + row.map((ms, j) => `${P2[j]}P ${fpsOf(ms)}（${ms.toFixed(1)} ms）`).join('　')), `連續滿載：${R.on} 開始 ${fpsOf(h0)} → 40 秒後 ${fpsOf(h1)} FPS（剩 ${Math.round(h0 / h1 * 100)}%${still ? '，還在變慢' : ''}）`, `發熱後仍有 60 幀的最高檔：${B(R.b60)}　30 幀：${B(R.b30)}`].join('\n'));
  } catch (e) { console.error(e); say('測試中斷：' + e.message); }
  document.removeEventListener('visibilitychange', vis); testBlur = 0; E.setQuality(s.q); E.res = s.res; E.dyn = s.dyn; freeCam = s.cam; weather(s.wx); time = s.time; cut = true; cam.init = false; E.reset = 1; last = 0; still = 40; testing = false; retune(); calib = 2;
}
function quality(k) { E.setQuality(k); store.set('nh-q', k); retune(); calib = 2; }
function setAuto(on, first) { if (on) spill?.cancel(); if (on && sky?.on) return ui.toast('直升機沒有自動駕駛');
  if (!on) { if (auto) { pl.vx = Math.sin(pl.yaw) * auto.v; pl.vz = Math.cos(pl.yaw) * auto.v; } auto = null; return; }
  const a = new Agent(rng((performance.now() | 0) + 3), 0); a.vmax = 17; a.axis = Math.abs(Math.cos(pl.yaw)) > 0.7 ? 0 : 1; const run = a.axis ? pl.x : pl.z, off = a.axis ? pl.z : pl.x; a.k = clamp(Math.round(off / P), -N, N); a.dir = (a.axis ? Math.sin(pl.yaw) : Math.cos(pl.yaw)) > 0 ? 1 : -1; a.i = clamp(a.dir > 0 ? Math.floor(run / P) : Math.ceil(run / P), a.dir > 0 ? -N : -N + 1, a.dir > 0 ? N - 1 : N); a.s = clamp((run - a.i * P) * a.dir, 1, P - 25); a.lane = a.laneX = halfW(a.k) > 10 ? 3 : 4; a.turn = null; a.v = clamp(pl.speed, 0, 17); a.choose(); if (pl.on) { const q = probe(pl.on, pl.x, pl.z); a.w = q.id; a.ws = clamp(q.s, 8, q.w.L - 8); a.wd = !q.w.dead && Math.sin(pl.yaw) * q.tx + Math.cos(pl.yaw) * q.tz > 0 ? 1 : -1; a.wl = 0; } a.update(); auto = a; autoK = first ? 1 : 0; }
const api = { loop: (t) => loop(t), setAuto, set: (o) => { land(true); if ('cam' in o) camMode = o.cam; if ('liv' in o) gar.preset = o.liv; if ('car' in o) { gar.car = o.car; useCar(); } if ('wx' in o) weather(o.wx); if ('time' in o) time = o.time; if ('tod' in o) E.day.set(o.tod); if ('playing' in o) playing = o.playing; look.reset(); if ('orbit' in o) { Object.assign(orbit, o.orbit); look.a = look.ta = orbit.x; look.e = look.te = orbit.y - 0.16; look.z = look.tz = orbit.d / 6; look.w = 1; look.t = 0; } cut = true; cam.init = false; }, step: (dt, n) => { land(true); for (let i = 0; i < n; i++) sim(dt); }, draw: (dt) => draw(dt), freeCam: (p, l, f) => { freeCam = p ? { p, l, f } : null; } };
let freeCam = null, master = null;
const weather = (i) => { wx = i; const [, wet, rain, fog] = WX[i]; E.U.uWet.value = wet; E.U.uRain.value = rain; E.U.uFog.value = fog; };

// ---------- 全螢幕 ----------
const HOST = window.frameElement?.id === 'fr' ? window.parent : window; /* 手機的遊戲在會轉向的外框裡（index.html），全螢幕要由外框來開 */
const fsEl = () => HOST.document.fullscreenElement || HOST.document.webkitFullscreenElement;
async function fullscreen(on = !fsEl()) { // 必須由點擊或按鍵觸發；iPhone 的 Safari 與部分內嵌視窗不允許
  const d = HOST.document, r = d.documentElement;
  try { if (on) { const f = r.requestFullscreen || r.webkitRequestFullscreen; if (!f) throw new Error('unsupported'); await f.call(r, { navigationUI: 'hide' }); if (isTouch) await HOST.screen.orientation?.lock?.('landscape').catch(() => {}); } else await (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
  catch { toast(ui.dev === 'pad' ? '瀏覽器不讓手把切換全螢幕，請按鍵盤 G 或點畫面上的按鈕' : isTouch ? '這個瀏覽器不支援全螢幕' : '這裡不允許全螢幕，請改按 F11'); }
}

// ---------- 控制 ----------
const PK = Object.keys(PRESETS), ONOFF = () => ['關', '開'];
let torch = saved('nh-torch', 1), torchK = 0, torchP = 20; // 手電筒：走路時的夜晚自動亮
// 可調選項：快捷鍵循環、設定頁直接選
let cars = store.get('nh-cars') !== '0', people = null, crowd = clamp(saved('nh-ppl', isTouch ? 1 : 2), 0, 2);
let storm = null;
const OPTS = [
  { k: 'q', name: '光追品質', list: () => PK.map((k) => PRESETS[k].name), get: () => PK.indexOf(E.preset), set: (i) => quality(PK[i]) },
  { k: '0', name: '解析度', list: () => resList().map(resName), get: resIdx, set: (i) => setRes(resList()[i]) },
  { k: 'i', name: '幀數上限', list: () => caps().map((f, i, l) => (i === l.length - 1 ? `${f}（螢幕上限）` : `${f}`)), get: () => caps().indexOf(cap()), set: (i) => { autoCap = false; fps = caps()[i]; store.set('nh-fps', fps); retune(); calib = 2; } },
  { k: ',', name: '光線追蹤', list: ONOFF, get: () => +E.rt, set: (i) => { E.rt = !!i; E.reset = 1; } },
  { k: 'y', name: '動態模糊', list: ONOFF, get: () => +!!blur, set: (i) => { blur = i; store.set('nh-blur', i); } },
  { k: 'layer', name: '光追分層', list: () => VIEWS, get: () => E.view, set: (i) => { E.view = i; } },
  { k: 'c', name: '視角', list: () => CAMS, get: () => Math.max(0, CAMI.indexOf(camMode)), set: (i) => { camMode = CAMI[i]; store.set('nh-cam', i); cut = true; cam.init = false; look.reset(); } },
  { k: 'lk', name: '視角回正', list: () => ['手動', '自動'], get: () => +!free, set: (i) => { free = !i; store.set('nh-free', free ? 1 : 0); if (!free) recenter(); } },
  { k: 'tg', name: '手把扳機', list: () => ['自動' + (pad.g ? (pad.mode ? '' : pad.linear() ? '（線性）' : '（微動）') : ''), '線性', '微動'], get: () => pad.mode, set: (i) => { pad.mode = i; store.set('nh-trig', i); } },
  { k: 'l', name: '路面導航', list: () => ['關', '彎前', '全程'], get: () => nav, set: (i) => { nav = i; store.set('nh-nav', i); if (E?.fx) E.fx.navMode = i; } },
  { k: 'talk', name: '對話速度', list: () => ['快', '正常', '慢', '手動'], get: () => talk, set: (i) => { talk = i; store.set('nh-talk', i); if (game?.story) game.story.pace = PACE[i]; } },
  ...(hdrSupported() ? [{ k: 'hdr', name: 'HDR', list: () => ['關', '弱', '中', '強'], get: () => hdrLv, set: (i) => setHDR(i) }] : []),
  { k: 'ghost', name: '幽靈車', list: () => ['關', '自己最快', '世界紀錄', '兩台都顯示'], get: () => ghost?.mode ?? 3, set: (i) => { if (ghost) ghost.mode = i; } },
  { k: 'sim', name: '操控', list: () => ['街機', '擬真（輪胎與懸吊）'], get: () => sim_, set: (i) => { sim_ = i; store.set('nh-sim', i); if (pl) pl.sim = !!i; } },
  { k: 'j', name: '過彎輔助', list: () => ['關', '路口過彎', '過彎＋提前煞車'], get: () => assist, set: (i) => { assist = i; store.set('nh-help', i); if (pl) pl.assist = !!assist; } },
  ...(isTouch ? [{ k: 'u', name: '自動油門', list: ONOFF, get: () => +autoGas, set: (i) => { autoGas = !!i; store.set('nh-gas', i); } }] : []),
  { k: 'o', name: '車輛損毀', list: ONOFF, get: () => +dmgOn, set: (i) => { dmgOn = !!i; store.set('nh-dmg', i); if (game) { game.safe = !dmgOn; if (!dmgOn) game.health = 1; } if (crash) { crash.on = dmgOn; if (!dmgOn) crash.clear(); } } },
  { k: 'spill', name: '機車摔車', list: ONOFF, get: () => +!!(spill ? spill.on : saved('nh-spill', 1)), set: (i) => { store.set('nh-spill', i); if (spill) { spill.on = !!i; if (!i) spill.clear(); } } },
  { k: 'torch', name: '手電筒', list: () => ['關', '晚上走路時'], get: () => torch, set: (i) => { torch = i; store.set('nh-torch', i); } },
  { k: 'bolt', name: '閃電', list: ONOFF, get: () => saved('nh-bolt', 1), set: (i) => { store.set('nh-bolt', i); if (storm) storm.bolt = i; } },
  { k: 'disp', name: '街頭通報', list: ONOFF, get: () => +(game ? game.dispatch.on : store.get('nh-disp') !== '0'), set: (i) => { if (game) game.dispatch.on = !!i; else store.set('nh-disp', i ? '1' : '0'); } },
  { k: 'turf', name: '幫派找麻煩', list: ONOFF, get: () => +!!(game?.turf ? game.turf.on : 1), set: (i) => { if (game?.turf) game.turf.on = !!i; } },
  { k: 'news', name: '電台新聞', list: ONOFF, get: () => +!!(news ? news.on : store.get('nh-news') !== '0'), set: (i) => { if (news) news.set(i); else store.set('nh-news', i ? '1' : '0'); } },
  { k: 'lens', name: '鏡頭雨滴', list: ONOFF, get: () => saved('nh-lens', 1), set: (i) => { store.set('nh-lens', i); if (storm) storm.lens = i; } },
  { k: 'hg', name: '駭入小遊戲', list: ONOFF, get: () => saved('nh-hg', 1), set: (i) => { store.set('nh-hg', i); if (foot) foot.play = !!i; } },
  { k: 'gl', name: '介面故障', list: ONOFF, get: () => saved('nh-gl', 1), set: (i) => { store.set('nh-gl', i); ui.glOn = !!i; } },
  { k: 'scn', name: '劇情演出', list: ONOFF, get: () => +!!scnOn, set: (i) => { scnOn = i; store.set('nh-scn', i); } },
  { k: 'fly', name: '開場運鏡', list: ONOFF, get: () => +!!flyOn, set: (i) => { flyOn = i; store.set('nh-fly', i); } },
  { k: 'ppl', name: '行人', list: () => ['關', '少', '多'], get: () => crowd, set: (i) => { crowd = i; store.set('nh-ppl', i); people?.set(i); } },
  { k: 'cars', name: '路上車輛', list: () => ['正常', '無（純兜風）'], get: () => +!cars, set: (i) => { cars = !i; store.set('nh-cars', cars ? 1 : 0); tr?.setTraffic(cars, pl); } },
  { k: 'z', name: '自動駕駛', list: ONOFF, get: () => +!!auto, set: (i) => { if (pl.foot) return; if (!!auto !== !!i) setAuto(!!i); } },
  { k: 'p', name: '塗裝', list: () => PAINTS.map((l) => l[0]), get: () => gar.preset, set: (i) => { gar.preset = i; gar.save(); } },
  { k: 'tod', name: '時段', list: () => TODS, get: () => E?.day?.mode ?? 0, set: (i) => { E.day.set(i); store.set('nh-tod', i); } },
  { k: '.', name: '天氣', list: () => WX.map((w) => w[0]), get: () => wx, set: (i) => weather(i) },
  { k: 'm', name: '音樂', list: ONOFF, get: () => +audio.music, set: (i) => { audio.music = !!i; } },
];
const ACT = {
  home: () => { if (playing && !pl.foot && !freeCam) recenter(); },
  /** F：做眼前這件事。通話選項 → 失敗重試 → 互動／上車／下車 */
  f: () => { if (!foot || !playing) return; if (ui.choose()) return; const idle = pl.foot ? !foot.talk && !game.gigs.prompt && !foot.near && !foot.target : true; if (idle && game.state.near) return ACT.again(); ACT.leave(); },
  q: () => { if (playing) ware?.fire(); }, // 步行：慢門突觸
  hand: () => { if (!foot || !playing) return; const q = game.gigs.prompt; if (pl.foot && !foot.busy && (!q || q.k === 'meet' || q.k === 'say') && !foot.near && !foot.target && game.state.near) return ACT.again(); if (auto) setAuto(false); foot.use(true); },
  leave: () => { if (!foot || !playing) return; if (auto) setAuto(false); foot.use(); },
  wp: () => { if (playing) arms?.cycle(1); }, stow: () => { if (playing) arms?.stow(); }, jab: () => { if (playing && pl.foot) arms?.fist.quick(); }, // 步行：快速出拳
  t: () => { if (playing && arms && !sky.on) { if (auto) setAuto(false); arms.launch(); } },
  h: () => ui.hudHidden(), g: () => { fullscreen(); }, b: () => { if (low0 !== null && pad.b(B.L3)) foot.duck(low0); low0 = null; ui.openPhoto(); }, /* 兩支搖桿一起按：先碰到左邊而蹲下的要還原 */ again: () => { if (game?.interact()) { if (auto) setAuto(false); audio.sfx?.('accept'); } },
  n: () => ui.nextStation(), k: () => { if (game && playing && !pl.foot) { if (!pl.dmg && game.health > 0.98) toast('車況良好，不用修'); else if (game.repair(pl.dmg?.sum || 0)) audio.sfx?.('accept'); } },
  x: () => { if (pl.foot) return foot.recall(); if (sky.on) return toast('直升機停在原地，下機後可以叫車'); auto = null; if (pl.on) { const q = probe(pl.on, pl.x, pl.z), d = Math.sin(pl.yaw) * q.tx + Math.cos(pl.yaw) * q.tz < 0 ? -1 : 1, g = at(q.id, clamp(q.s, 4, q.w.L - 4), -3 * d); pl.x = g.x; pl.z = g.z; pl.y = g.y; pl.yaw = Math.atan2(g.tx * d, g.tz * d); pl.vx = pl.vz = pl.vy = 0; cut = true; cam.init = false; return; } const a = Math.abs(Math.cos(pl.yaw)) > 0.7 ? 0 : 1, k = clamp(Math.round((a ? pl.z : pl.x) / P), -N, N); const w = cutAt(a, k * P, a ? pl.x : pl.z, 14) ? 9 : 3; if (a) { pl.z = k * P + w; pl.yaw = Math.PI / 2; } else { pl.x = k * P - w; pl.yaw = 0; } pl.vx = pl.vz = 0; cut = true; cam.init = false; },
};
for (const o of OPTS) if (!'qm'.includes(o.k)) /* 畫質與音樂只在設定裡改，避免誤按 */ ACT[o.k] = () => { const l = o.list(); o.set((o.get() + 1) % l.length); toast(`${o.name}：${l[o.get()]}`); };
{ const nav0 = ACT.l; ACT.l = () => (playing && pl?.foot ? ACT.torch() : nav0()); } // L：走路時開關手電筒，開車時切換路面導航
const release = () => { mouse = aim = false; foot?.unlock(); dragEnd(); for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = 0; };
/** 換裝置：放掉上一種裝置殘留的輸入 */
function device(d) { for (const k in touch) touch[k] = 0; if (d !== 'kb') { mouse = false; foot?.unlock(); } if (foot) { foot.touch = d === 'touch'; foot.tn = null; } if (arms) { arms.touch = d === 'touch'; if (d !== 'touch') { arms.auto = false; $('ta').classList.remove('on'); } } if (look.pad) { look.pad = look.held = false; look.ta = look.te = 0; } }
const ui = new UI({ auto: isTouch && Math.min(screen.width, screen.height) <= 600 && !!(HOST.document.documentElement.requestFullscreen || HOST.document.documentElement.webkitRequestFullscreen), glitch: (k) => storm?.glitch(k), device, gar, useCar, touch: isTouch, store, audio, bench, limit, opts: OPTS, act: (k) => ACT[k]?.(), start, fullscreen, release, manual: () => { if (auto) setAuto(false); }, wake: () => { still = 40; }, time: () => time, clock: () => E.day.clock(), free: (c) => { freeCam = c; if (!c) { cut = true; cam.init = false; } }, shot: () => master, capture: (cb) => { if (master && !master.live && master.n >= master.first) E.present(); else draw(1 / 60); $('gl').toBlob(cb, 'image/png'); } }); // 繪圖緩衝不保留，畫完要馬上擷取
ui.mates = () => (net?.on ? net.where() : []);
{ // 自動偵測目前使用的裝置；手把由 ui.poll 偵測
  let far = 0, at = 0; const wake = () => { if (audio.c?.state === 'suspended') audio.c.resume().catch(() => {}); };
  addEventListener('keydown', (e) => { wake(); if (e.target.matches?.('textarea, .svf input')) return; /* 手機的螢幕鍵盤不算換成鍵盤操作 */ if (!pad.now.some(Boolean)) ui.setDev('kb'); }, true); addEventListener('pointerdown', (e) => { wake(); ui.setDev(e.pointerType === 'touch' ? 'touch' : 'kb'); }, true);
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || ui.dev === 'kb') return; const t = performance.now(); if (t - at > 300) far = 0; at = t; far += Math.hypot(e.movementX, e.movementY); if (far > 14) ui.setDev('kb'); }, true); // 桌子的輕微震動不算
  addEventListener('focusin', (e) => { if (ui.dev === 'pad') e.target.classList?.add('pf'); }); addEventListener('focusout', (e) => e.target.classList?.remove('pf'));
}
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (!playing) { if (ui.mode === 'menu') { ui.key(e, k); return; } if (k === 'enter' && !$('menu').hidden && !document.activeElement?.closest('button')) start(); return; } if (ui.key(e, k)) return; if (k === ' ' && e.repeat && !keys[k]) return; /* 在小遊戲裡按著的空白鍵，放開再按才算跳 */ if (k === 'c' && pl.foot) { if (!e.repeat) foot.duck(); return; } if (k === 'u' && !ACT.u) return void ACT.home(); if (!e.repeat && arms && '123456'.includes(k)) return arms.pick(+k - 1); if (k === 'e' && pl.foot && !e.repeat) return void ACT.jab(); if (k === 'r' && !e.repeat) { if (pl.foot) arms.reload(); else toast('車上開槍改成 E 鍵', 1800); } if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if (auto && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { setAuto(false); toast('手動接管'); } keys[k] = true; if (!e.repeat && ACT[k]) ACT[k](); });
addEventListener('pointerdown', () => { land(); scene?.nudge(); }, true);
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', release);
/* 瀏覽器只替第一根手指發出 click：一手推搖桿或踩油門、另一手點對話回覆／下車會沒反應。第二根手指放開時補上 */
{ let done = null; addEventListener('click', (e) => { done = e.target.closest?.('button, #call, #map, #mission'); }, true);
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' || e.isPrimary) return; const b = e.target.closest?.('button, #call, #map, #mission'); if (!b || b.disabled) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return; /* 滑出去就不算 */ done = null; setTimeout(() => { if (done !== b && b.isConnected) b.click(); }, 40); }, true); }
document.addEventListener('visibilitychange', () => { paused = document.hidden; audio.mute(paused); last = 0; });
let mouse = false, aim = false; /* 左鍵扳機、右鍵瞄準 */ const drag = { id: null, on: false, tap: 0, x0: 0, y0: 0 }, dragEnd = (e) => { if (!e || drag.id === e.pointerId) { if (e?.type === 'pointerup' && drag.id !== null && !drag.on && !pl?.foot && !(arms?.hot && e.pointerType === 'mouse')) { const n = e.timeStamp; /* 用事件時間，掉幀時也準 */ if (n - drag.tap < 350 && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 40) { drag.tap = 0; ACT.home(); } else { drag.tap = n; drag.x0 = e.clientX; drag.y0 = e.clientY; } } drag.id = null; drag.on = look.held = false; look.t = 0; } };
$('gl').addEventListener('pointerdown', (e) => { if (wired() || floatStick(e)) return; if (pl?.foot && e.pointerType === 'mouse') { if (!document.pointerLockElement) foot.lock(); return; } if (drag.id !== null) return; /* 第二根手指不搶控制 */ if (e.pointerType === 'mouse' && playing && arms?.hot && !ui.frozen && !auto && !freeCam) { if (e.button === 2) return arms.launch(); if (e.button === 0) mouse = true; } drag.id = e.pointerId; drag.on = false; drag.x = e.clientX; drag.y = e.clientY; try { $('gl').setPointerCapture(e.pointerId); } catch { /* 指標已離開 */ } });
addEventListener('mousemove', (e) => { if (pl?.foot && document.pointerLockElement && !ui.frozen && !wired() && Math.abs(e.movementX) < 400) foot.look(e.movementX, e.movementY); });
$('gl').addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') mouse = aim = false; });
// 步行時兩顆滑鼠鍵會同時按：pointer 事件只報第一顆，所以用 mouse 事件
addEventListener('mousedown', (e) => { if (!pl?.foot || !document.pointerLockElement || ui.frozen || wired()) return; if (e.button === 0) mouse = true; else if (e.button === 2) aim = true; }); addEventListener('mouseup', (e) => { if (e.button === 0) mouse = false; else if (e.button === 2) aim = false; });
$('use').onclick = () => { $('use').blur(); ACT.f(); };
addEventListener('pointermove', (e) => {
  if (document.pointerLockElement) return;
  if (drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on) { if (Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 7 : 2)) return; drag.on = look.held = true; look.home = false; look.ta = look.a; look.te = look.e; drag.x = e.clientX; drag.y = e.clientY; return; } // 過門檻才算拖曳，並從這一點起算
  drag.x = e.clientX; drag.y = e.clientY; if (pl.foot) foot.look(dx, dy, e.pointerType === 'touch' ? 0.0062 : 0.004); else if (playing && camMode === 2) { orbit.x -= dx * 0.006; orbit.y = clamp(orbit.y + dy * 0.004, -0.05, 1.3); } else { look.ta -= dx * 0.006; look.te = clamp(look.te + dy * 0.004, -0.2, 1.1); look.t = 0; if (free) tipLook(); }
});
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(n, dragEnd); addEventListener('blur', () => dragEnd());
let whT = 0; addEventListener('wheel', (e) => { if (ui.frozen || wired()) return; if (pl?.foot) { if (playing && Math.abs(e.deltaY) > 3 && e.timeStamp - whT > 140) { whT = e.timeStamp; arms.cycle(Math.sign(e.deltaY)); } return; } const k = 1 + e.deltaY * 0.001; if (camMode === 2) orbit.d = clamp(orbit.d * k, 3.4, 26); else { look.home = false; look.ta = look.a; look.te = look.e; look.tz = clamp(look.tz * k, 0.6, 4); look.t = 0; } }, { passive: true });
$('tk').addEventListener('pointerdown', (e) => { e.preventDefault(); foot?.duck(); }); $('tz').addEventListener('pointerdown', (e) => { e.preventDefault(); ACT.q(); });
{ // 踏板：拇指不用抬起來，直接滑到旁邊那顆。從油門滑到氮氣／甩尾時油門照踩
  const P = { tg: 'g', tr: 'r', th: 'h', tb: 'b' }, held = new Map(); // 指頭 → 正按著哪幾顆
  const apply = () => { for (const id in P) { const v = [...held.values()].some((q) => q.has(id)) ? 1 : 0; touch[P[id]] = v; $(id).classList.toggle('on', !!v); } };
  for (const id in P) { const b = $(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); held.set(e.pointerId, new Set([id])); apply(); if (auto) setAuto(false); });
    b.addEventListener('pointermove', (e) => { const q = held.get(e.pointerId); if (!q) return; const to = document.elementFromPoint(e.clientX, e.clientY)?.id; if (!P[to]) return; /* 在縫隙裡：維持原狀 */ held.set(e.pointerId, new Set((to === 'th' || to === 'tb') && q.has('tg') ? ['tg', to] : [to])); apply(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, (e) => { if (held.delete(e.pointerId)) apply(); }); }
}
{ // 按著射擊／瞄準／跳的那根拇指拖動＝轉視角（手把可以一邊開槍一邊轉）
  for (const id of ['ta', 'tm', 'tj']) { const b = $(id); let o = null;
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') o = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
    b.addEventListener('pointermove', (e) => { if (!o || o.id !== e.pointerId || ui.frozen) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; if ((o.far += Math.hypot(dx, dy)) <= 14) return;
      if (pl.foot) return foot.look(dx, dy, 0.0062); if (!look.held) { look.ta = look.a; look.te = look.e; } o.turn = look.held = true; look.home = false; look.ta -= dx * 0.006; look.te = clamp(look.te + dy * 0.004, -0.2, 1.1); look.t = 0; });
    for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { if (o?.turn) look.held = false; o = null; }); }
}
$('tf').onclick = () => { $('tf').blur(); if (!pl.foot || foot.near || foot.target || game.gigs.prompt) ACT.f(); else foot.recall(); };
{ // 機槍鍵：按住射擊；點一下切換自動射擊（鎖定到警車就開火）
  const b = $('ta'); b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.a = 1; if (pl.foot && arms.w.melee) arms.fist.tap = true; if (auto) setAuto(false); }); const up = () => { touch.a = 0; }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, up);
  { const b = $('tw'); let t = 0; b.addEventListener('pointerdown', (e) => { e.preventDefault(); clearTimeout(t); t = setTimeout(() => { t = 0; ACT.stow(); }, 420); }); const up = () => { if (t) { clearTimeout(t); t = 0; if (arms && !arms.drawn) ACT.stow(); /* 手機沒有別的辦法拿武器：第一下是拿出來 */ else ACT.wp(); } }; b.addEventListener('pointerup', up); b.addEventListener('pointerleave', () => { clearTimeout(t); t = 0; }); b.addEventListener('pointercancel', () => { clearTimeout(t); t = 0; }); } $('tm').addEventListener('pointerdown', (e) => { e.preventDefault(); if (pl.foot) touch.k = 1; else ACT.t(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('tm').addEventListener(n, () => { touch.k = 0; });
}
/** 扳機：R（只限開車，步行時是換彈）、左鍵、觸控、手把 RB（步行時是 RT，LT 瞄準）；手把的飛彈由 ui.poll 觸發 */
/** 開車時滑鼠指在哪就瞄哪 */
let cursor = null; addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') cursor = [e.clientX, e.clientY]; });
function trigger() { const f = !!pl.foot; if (f && wired()) return { fire: false, aim: false }; return { cursor: !f && ui.dev === 'kb' ? cursor : null, fire: !!((keys.e && !f) || mouse || touch.a || pad.b(f ? B.RT : B.RB)) && !auto, aim: f && (aim || touch.k || pad.v(B.LT) > 0.4) }; }
{ // 觸控方向盤：以按下的位置附近為中心，拉過頭時中心會跟著走，反打立刻有反應；中段細、兩端粗
  const p = $('pad'), i = p.firstChild, R = 58; let o = 0; const mv = (e, down) => { const r = p.getBoundingClientRect(), c = r.left + r.width / 2; if (down) o = Math.abs(e.clientX - c) < R * 0.6 ? e.clientX : c; let v = (e.clientX - o) / R; if (Math.abs(v) > 1) { o = e.clientX - Math.sign(v) * R; v = Math.sign(v); } const m = Math.max(0, Math.abs(v) - 0.06) / 0.94; touch.steer = -Math.sign(v) * Math.pow(m, 1.35); i.style.transform = `translateX(${v * 60}px)`; };
  p.addEventListener('pointerdown', (e) => { p.setPointerCapture(e.pointerId); mv(e, true); if (auto) setAuto(false); }); p.addEventListener('pointermove', (e) => { if (p.hasPointerCapture(e.pointerId)) mv(e); }); for (const n of ['pointerup', 'pointercancel']) p.addEventListener(n, () => { touch.steer = 0; i.style.transform = ''; });
}
{ // 步行搖桿：推到底就是跑
  const p = $('joy'), i = p.firstChild, mv = (e) => { const r = p.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * 0.8), y = (e.clientY - r.top - R) / (R * 0.8); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch.mx = -x; touch.my = -y; i.style.transform = `translate(${x * R * 0.7}px,${y * R * 0.7}px)`; }, end = () => { touch.mx = touch.my = 0; i.style.transform = ''; };
  p.addEventListener('pointerdown', (e) => { p.setPointerCapture(e.pointerId); mv(e); }); p.addEventListener('pointermove', (e) => { if (p.hasPointerCapture(e.pointerId)) mv(e); }); for (const n of ['pointerup', 'pointercancel']) p.addEventListener(n, end);
  const j = $('tj'); j.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.j = 1; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) j.addEventListener(n, () => { touch.j = 0; });
}
/** 左半邊畫面哪裡按下去，方向盤／搖桿就出現在拇指下面，放開回原位 */
function floatStick(e) {
  if (e.pointerType !== 'touch' || !playing || ui.frozen || auto || freeCam || document.body.classList.contains('meet') || e.clientX > innerWidth * 0.42 || e.clientY < innerHeight * 0.36) return false;
  const el = $(pl.foot ? 'joy' : 'pad'), w = el.offsetWidth, h = el.offsetHeight; if (!w) return false;
  Object.assign(el.style, { left: `${clamp(e.clientX - w / 2, 4, innerWidth - w - 4)}px`, top: `${clamp(e.clientY - h / 2, 4, innerHeight - h - 4)}px`, bottom: 'auto' });
  const home = (q) => { if (q.pointerId !== e.pointerId) return; el.style.left = el.style.top = el.style.bottom = ''; el.removeEventListener('pointerup', home); el.removeEventListener('pointercancel', home); };
  el.addEventListener('pointerup', home); el.addEventListener('pointercancel', home);
  el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: e.pointerId, pointerType: 'touch', clientX: e.clientX, clientY: e.clientY, bubbles: true })); return true;
}
let sprint = false, low0 = null; // 手把步行：RB 快跑（放開左搖桿才停）；按左搖桿立刻蹲下或站起，low0 記住按之前的姿勢
/** 第一次轉視角時說明怎麼轉回來 */
function tipLook() { if (Math.abs(look.ta) < 0.5 || store.get('nh-tl')) return; store.set('nh-tl', 1); toast(ui.dev === 'pad' ? '按下右搖桿，鏡頭轉回車後' : ui.dev === 'touch' ? '點兩下畫面，鏡頭轉回車後' : '雙擊畫面或按 U，鏡頭轉回車後', 4500); }
/** 右搖桿環視：自由視角是持續旋轉；自動回正時是推哪邊看哪邊，往下看後面，放開就回 */
function padLook(dt) {
  if (!playing || pl.foot || ui.frozen || freeCam) return; const [x, y, m] = pad.stick(1); if (camMode === 2) { if (m) { orbit.x -= x * m * dt * 2.8; orbit.y = clamp(orbit.y + y * m * dt * 1.8, -0.05, 1.3); } return; }
  if (free) { look.held = drag.on || m > 0.05; if (m > 0.05) { look.pad = true; look.home = false; look.ta -= x * m * dt * 3; look.te = clamp(look.te + y * m * dt * 1.7, -0.2, 1.1); tipLook(); } else look.pad = false; return; }
  if (m > 0.05) { look.pad = look.held = true; look.home = false; const up = y < 0 && Math.abs(x) < 0.45, a = up ? -x : -Math.atan2(x, -y) * Math.min(1, m * 1.15); look.ta = a + Math.round((look.ta - a) / (2 * Math.PI)) * 2 * Math.PI; look.te = up ? clamp(y * 0.2, -0.2, 0) : 0; }
  else if (look.pad) { look.pad = look.held = false; recenter(); }
}
/** 駭入小遊戲開著：主角站定、收起武器，世界照常走 */
const wired = () => ui.mode === 'hack';
function walk(dt) { // 步行輸入：s 為正 = 左
  let f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + (touch.my || 0), s = (keys.a ? 1 : 0) - (keys.d ? 1 : 0) + (touch.mx || 0), run = keys.shift || Math.hypot(touch.mx || 0, touch.my || 0) > 0.93, jump = keys[' '] || touch.j; const t = (keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0); if (t) foot.look(-t * dt * 2.4, 0, 1);
  if (pad.g) { const [x, y, m] = pad.stick(0), [u, v, q] = pad.stick(1); f -= y; s -= x; if (pad.hit(B.RB)) sprint = true; if (pad.hit(B.L3) && !pad.b(B.R3)) { low0 = !!foot.low; sprint = false; foot.duck(); } else if (!pad.b(B.L3)) low0 = null; if (m < 0.2 || foot.wing) sprint = false; run ||= foot.wing ? pad.b(B.RB) : sprint || m > 0.97; /* 滑翔時推到底是俯衝，不能算衝刺 */ jump ||= pad.b(B.A); if (q) foot.look(u * q * dt * 3.4, v * q * dt * 2.4, 1); }
  return { f, s, run, jump, burst: (keys.shift || sprint) && Math.hypot(f, s) > 0.2 };
}
/** 直升機輸入：WASD 前後與轉向、空白鍵升、Shift 降、E 加速；手把 LS、RT 升、LT 降、LB 加速 */
function lift(dt) {
  let turn = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0) + touch.steer, f = (keys.w || keys.arrowup || touch.g ? 1 : 0) - (keys.s || keys.arrowdown || touch.r ? 1 : 0), up = (keys[' '] || touch.h ? 1 : 0) - (keys.shift || touch.b ? 1 : 0), boost = !!keys.e;
  if (pad.g) { const [x, y, m] = pad.stick(0); turn -= x * m; f -= y * m; up += pad.trig(B.RT, dt) - pad.trig(B.LT, dt); boost ||= pad.b(B.LB); }
  return { turn: clamp(turn, -1, 1), f: clamp(f, -1, 1), up: clamp(up, -1, 1), boost };
}
const guide = new Guide(); let turns = [];
function input(dt) { // 轉向為正 = 左轉（yaw 增加）
  // 油門和煞車一起踩：有打方向（或已經在甩）才是手煞車甩尾；直線就是想停，煞車優先
  const both = (g, b) => { if (pl.sim && pl.kind !== 20) th = -Math.max(b, 0.6); /* 擬真：踩煞車就是煞車，甩尾只用手煞鍵 */ else if (Math.abs(st) > 0.25 || pl.dir || pl.donut > 0) { hand = true; th += g; } else th -= Math.max(b, 0.6); };
  let st = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0) + touch.steer, th = (keys.w || keys.arrowup || touch.g || touch.b ? 1 : 0) - (keys.s || keys.arrowdown || touch.r ? 1 : 0), hand = keys[' '] || touch.h, boost = keys.shift || touch.b;
  if (pad.g) { const ax = pad.g.axes[0] || 0; if (Math.abs(ax) > 0.1) st -= Math.sign(ax) * Math.pow((Math.abs(ax) - 0.1) / 0.9, 1.5); const g = pad.trig(B.RT, dt), b = pad.trig(B.LT, dt); if (pad.v(B.RT) > 0.3 && pad.v(B.LT) > 0.3) both(g, b); else th += g - b; boost ||= pad.b(B.LB); }
  if (((keys.w || keys.arrowup) && (keys.s || keys.arrowdown)) || (touch.g && touch.r)) { th = 0; both(1, 1); }
  if (autoGas && ui.touch && !th && !keys.s) th = pl.sim && (pl.speed > 17 || hand) ? 0 : 1; /* 擬真：自動油門只帶到市區速度（約 60 公里） */
  const t = (assist > 1 || (pl.sim && assist)) && playing ? turns[0] : null; // 導航的下一個彎太近又太快時先幫忙煞；按氮氣就不管
  return { steer: clamp(st, -1, 1), throttle: clamp(th, -1, 1), hand, boost, wet: E.U.uWet.value, free: game?.cur?.m.type === 'drift', limit: t && !game?.state.trail /* 只是帶路，不一定要照著開 */ && (t.k === 'turn' || t.k === 'u') && t.d < 240 ? Math.sqrt(pl.sim ? (t.k === 'u' ? 49 : 121) + 11 * Math.max(0, t.d - 16) : (t.k === 'u' ? 120 : 480) + 26 * Math.max(0, t.d - 14)) : 0 /* 擬真：路口約 40 公里，提早煞 */ };
}

// ---------- 模擬 ----------
function sim(dt) {
  const real = dt;
  time += dt; if (playing) { E.day.step(dt); if (game?.cur?.m.final && !E.day.mode && !scene?.on) { /* 最後一段一定在天亮以前 */ const h = E.day.hour; if (h < 3 || h > 5) E.day.skip(h > 5 && h < 5.2 ? 5 : 4.2); } if (!E.day.mode && (hourT -= dt) < 0) { hourT = 15; store.set('nh-hour', E.day.hour.toFixed(2)); } } turns = playing && !pl.foot && !sky?.on && !auto && game?.nav ? guide.next(pl, game.nav) : []; ui.turns = turns;
  if (pl.foot && lifts?.ride) lifts.step(dt, walk); else if (pl.foot && zips?.ride) zips.step(dt, walk); else if (pl.foot) { foot.wired = wired(); if (foot.wired) sprint = false; foot.step(dt, foot.busy || foot.wired ? { f: 0, s: 0 } : walk(dt)); }
  else if (auto) { auto.step(dt, time, tr.cars, null, !playing); autoK = Math.min(1, autoK + dt * 0.8); const k = autoK * autoK * (3 - 2 * autoK), ox = pl.x, oz = pl.z, oy = pl.yaw; pl.x = lerp(pl.x, auto.x, k); pl.z = lerp(pl.z, auto.z, k); pl.yaw = angLerp(pl.yaw, auto.yaw, Math.min(1, k * dt * 14)); if (cut && autoK === 1) pl.yaw = auto.yaw; pl.vx = (pl.x - ox) / dt; pl.vz = (pl.z - oz) / dt; pl.speed = auto.v; pl.steer = clamp(Math.atan2(Math.sin(pl.yaw - oy), Math.cos(pl.yaw - oy)) / dt * 2.8 / Math.max(auto.v, 3), -0.5, 0.5); pl.y = lerp(pl.y, auto.y ?? groundY(pl.x, pl.z), auto.on || pl.on ? k : 1); pl.on = auto.on ? { ...auto.on } : null; pl.vy = 0; pl.pitch = lerp(pl.pitch, auto.pitch || 0, 0.08); pl.roll *= 0.95; pl.slip = 0; pl.brake = auto.brake; pl.throttle = 0.4; pl.rpm = 0.3 + (pl.speed / 17) * 0.25; pl.gear = 2; pl.boosting = 0; pl.hit = 0; pl.spin += pl.speed / 0.37 * dt; }
  else if (sky?.on) sky.step(dt, foot?.busy ? { turn: 0, f: 0, up: 0 } : lift(dt));
  else { const n = Math.max(1, Math.ceil(dt / 0.009)), inp = input(dt); if (foot?.busy) { inp.steer = inp.throttle = 0; inp.hand = inp.boost = false; } else if (foot?.stopping(dt)) { inp.throttle = 0; inp.hand = inp.boost = false; } const v0 = [pl.vx, pl.vz]; if (pl.down) spill.skid(dt); else if (!pl.foot) for (let i = 0; i < n; i++) pl.step(dt / n, inp); if (!pl.foot) tr.collide(pl); netBump?.(); if (playing) spill.check(v0); }
  if (playing && ware) dt = ware.pace(dt); /* 慢門：玩家照常，世界變慢 */
  /* 每一塊各自防護：一塊出錯只停那一塊，不會連武器、敵人一起卡住 */ if (playing) { guard('直升機', () => sky?.update(dt, foot)); guard('停放的車', () => foot?.world(dt, time)); } guard('行人', () => people?.step(dt, time)); if (playing) guard('摔車', () => spill?.step(dt, time)); guard('車流', () => tr.step(dt, time, pl));
  if (scene?.on) { const any = Object.values(keys).some(Boolean) || Object.values(touch).some(Boolean) || pad.now.some(Boolean); if (any && !scnKey) scene.nudge(); scnKey = any; scene.step(flyDt || dt); }
  if (fly && (pl.foot || auto)) land(true); if (fly && (Object.values(keys).some(Boolean) || Object.values(touch).some(Boolean) || pad.now.some(Boolean) || pad.stick(0)[2] > 0.3)) land();
  if (playing && !fly && !scene?.on) { guard('任務', () => game?.update(dt, time)); if (!sky?.on) guard('武器', () => arms?.step(ware?.k ? real : dt, time, trigger())); guard('車損', () => crash?.update(dt, time)); if (!auto) guard('新聞', () => { news?.update(dt); horn?.update(dt); game?.chat?.update(dt); }); guard('店家', () => game?.inside?.update(dt)); guard('電梯', () => lifts?.update(dt)); guard('據點', () => dens?.update(dt)); guard('街頭', () => game?.street?.update(dt)); }
  guard('特效', () => E.fx?.update(dt, time, { pl, tr, game: playing ? game : null, mates: playing && net?.on ? [...net.players.values()].map((p) => p.shown).filter((q) => q && !q.foot && q.kind !== 16).map((q) => ({ ...q, v: Math.hypot(q.vx, q.vz) })) : null }));
}
// 實例表：前 uRtN 列會進入光追場景
const HIW = Object.fromEntries(TYPES.map((t, i) => [i, t.rim]).filter((q) => q[1]).map(([i], k) => [i, k + 1])); // 有專屬高模輪子的車款 → 第幾組
const FAR = TYPES.length + 1 + Object.keys(HIW).length; // 遠處低模在 carMesh 裡的起點
const COP = TYPES.findIndex((t) => t.name === 'police'), HL = { 0: 2.5, 1: 2.45, 2: 2.9, 5: 2.55, 6: 3.75, 13: 2.3, 14: 5.35, ...Object.fromEntries(TYPES.map((t, i) => [i, t.hl]).filter((q) => q[1])) }; // 車頭燈位置
/**
 * 光追著色器只有 16 格形狀表，編號 16 以後的（直升機、電梯、滑翔翼、機車、騎士）借用這一幀沒有用到的格子。
 * 回傳 { 種類: 格子 }，並把形狀表換成對應的內容。
 */
const FREE = [3, 12, 4, 15, 14, 6, 2, 13, 11, 10, 9, 8, 7, 5, 1, 0], held = FREE.map((_, i) => i);
const BODY = new Set([11, 5, 0, 1, 7, 8, 9, 10, 13]); // 尺寸接近一般汽車的格子：第 16 種以後、撞了會凹的車借這些，凹陷位置才對
function slots(items) {
  const used = new Set(), need = new Set(), out = {}; for (const it of items) if (it.d < 130) (it.t < 16 ? used : need).add(it.t); const free = FREE.filter((s) => !used.has(s)), want = FREE.map((_, i) => i); for (const t of [...need].sort((a, b) => !!TYPES[b].dent - !!TYPES[a].dent)) { const like = TYPES[t].dent ? free.findLastIndex((s) => BODY.has(s)) : -1, s = like >= 0 ? free.splice(like, 1)[0] : free.shift(); if (s === undefined) break; out[t] = s; want[s] = t; }
  want.forEach((t, s) => { if (held[s] === t) return; held[s] = t; E.U.uType.value[s].set(...E.cars.meta[t]); for (const k of [0, 1]) E.U.uTyQ.value[s * 2 + k].set(...E.cars.quant[t * 2 + k]); }); return out;
}
const cullM = new THREE.Matrix4(), cullV = new THREE.Matrix4(), cullF = new THREE.Frustum(), cullS = new THREE.Sphere(), prev = new Map(), tmp = new Float32Array(12);
function instances() {
  const d = E.instData, U = E.U, cx = E.cam.position.x, cz = E.cam.position.z, items = []; const L = gar, A = L.acc, show = ui.garage; U.uLivA.value.set(A[0], A[1], A[2], L.p); U.uLivF.value = L.f;
  const away = !!foot?.own, two = !show && pl.kind === MOTO, wl = two ? pl.wheelie || 0 : 0; if (!pl.foot || show) items.push({ k: 'pl', me: true, own: show || !pl.stolen, t: show ? L.spec.kind : pl.kind, x: pl.x, y: pl.y + raise(wl) + (show ? 0 : pl.heave || 0), z: pl.z, yaw: pl.yaw, pitch: pl.pitch - wl, roll: show && L.spec.kind === MOTO ? STAND : pl.roll, col: show ? L.col : pl.stolen || L.col, brake: pl.brake, d: -1, fresh: cut, door: show ? null : two ? { id: FORK, a: clamp(pl.steer, -0.2, 0.2), z: HEAD } : foot?.door(pl), hide: two && camMode === 1 && playing && !freeCam && !pl.foot && !pl.down && !foot?.film ? 1 << SCREEN : 0 /* 風鏡會擋住視線 */, dmg: show && away ? null : pl.dmg }); // 車庫預覽永遠是自己的車
  if (two && !pl.foot && !pl.down && !(foot?.film && foot.film.t < foot.film.lock)) items.push({ ...items[0], k: 'plR', t: RIDER, own: false, col: pl.stolen || A, brake: 0, d: camMode === 5 && playing ? 131 : -0.9, door: null, dmg: null, hide: (items[0].hide ? 1 << TOP : 0) | 1 << (Math.abs(pl.speed) < 1.6 ? UP : DOWN) }); /* 騎士；第一人稱只留手腳 */
  const add = (c, i, pre) => { const x = c.x + (c.ox || 0), z = c.z + (c.oz || 0), dd = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz)); if (dd > 330) { if (!c.gone) { c.gone = true; prev.delete(pre + i); } return; } c.gone = false; if (show && Math.hypot(x - pl.x, z - pl.z) < 9) return; items.push({ k: pre + i, t: c.kind, x, y: (c.y ?? groundY(x, z)) + (c.hy || 0), z, own: c.own, door: pre === 'l' ? foot?.door(c) : null, dmg: c.dmg || ((pre === 'c' || pre === 'p') && !c.own && c.kind !== MOTO ? worn(c) : null), yaw: c.yaw + (c.oy || 0), pitch: c.pitch || 0, roll: c.kind !== MOTO || pre === 'c' || pre === 'v' ? c.roll || 0 : c.wreck || c.down ? FELL * (c.down || 1) : c.drv ? 0 : STAND, col: c.own ? L.col : c.col, brake: (c.brake || 0) + (c.siren ? 10 : 0), d: dd + (c.kind === 3 ? 25 : 0), fresh: c.fresh, rot: c.rot }); if (c.kind === MOTO && (pre === 'c' || pre === 'v') && !c.wreck && !c.down && dd < 160) items.push({ ...items[items.length - 1], k: pre + 'R' + i, t: RIDER, own: false, brake: 0, d: dd + 0.1, door: null, dmg: null, hide: 1 << (c.v < 0.8 ? UP : DOWN) }); c.fresh = false; };
  netView = net?.on && playing && !show ? net.view(cx, cz) : { items: [], tags: [] }; items.push(...netView.items); if (ghost && playing && !show) items.push(...ghost.items(cx, cz)); if (spill && playing && !show) items.push(...spill.items(cx, cz)); tr.cars.forEach((c, i) => add(c, i, 'c')); tr.parked.forEach((c, i) => add(c, i, 'p')); tr.loose?.forEach((c) => add(c, c.lid, 'l')); const cops = (playing && game?.cops) || []; if (playing && game?.towCar) add(game.towCar, 0, 'w'); if (scene?.prop) add(scene.prop, 0, 'g'); if (playing) game?.rivals.forEach((c, i) => add(c, i, 'v')); cops.forEach((c, i) => { c.kind ??= COP; c.col ??= [0.012, 0.014, 0.02]; add(c, c.id ?? i, 'k'); }); tr.avs.forEach((c, i) => add(c, i, 'a')); if (Math.abs(cz - RAIL_Z) < 300) tr.train().forEach((c, i) => items.push({ k: 't' + i, t: 4, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, roll: 0, col: [0.02, 0.8, 0.95], brake: 0, d: Math.hypot(c.x - cx, c.z - cz) - 10, fresh: tr.trainFresh && i === 2 })); tr.trainFresh = false;
  const cab = cabOn() && !show; if (cab || (playing && !show && camMode === 5 && items[0]?.me)) items[0].d = 131; /* 自己的車身不進光追：後照鏡才看得到後面 */
  if (playing && !show && arms && !scene?.on && !sky?.on && ((camMode !== 1 && camMode !== 5) || pl.foot)) items.push(...arms.items()); if (playing && !show && game) items.push(...game.gigs.items(cx, cz)); if (lifts && !show) items.push(...lifts.items(cx, cz), ...dens.items(cx, cz)); if (foot?.wing && !show) { const w = foot.wing, C = E.cam.position; items.push({ k: 'wing', t: WING, x: C.x + Math.sin(w.a) * 0.55, y: C.y - 0.18, z: C.z + Math.cos(w.a) * 0.55, yaw: w.a, pitch: 0.05 + (w.sink - 2) * 0.04, roll: w.roll, col: gar.col, brake: 0, d: 1, fresh: cut }); }
  for (let i = items.length; i-- > 0;) { const it = items[i]; if (it.t !== HELI) continue; const q = rotors(pose(new Float32Array(12), it.x, it.y, it.z, it.yaw, it.pitch, it.roll), it.me ? sky.a : it.rot || 0); q.forEach((o, n) => items.push({ k: it.k + 'r' + n, t: ROTOR, ...o, yaw: 0, pitch: 0, roll: 0, col: it.col, brake: 0, d: 131 + it.d, fresh: it.fresh })); }
  items.sort((a, b) => a.d - b.d); const slot = slots(items), pk = (D, k, t) => (D && (t < 16 || TYPES[t].dent && BODY.has(slot[t])) ? D.pack(k) : 0) /* 著色器只有前 16 種車的凹陷尺寸 */; const M = E.carMesh, WH = TYPES.length, cnt = new Array(M.length).fill(0); let row = 0, rtN = 0; const put = (m, pm, col, t, br, ex, z1 = 0, z2 = 0) => { const o = row * 32; d.set(m, o); d.set(pm, o + 12); d[o + 24] = col[0]; d[o + 25] = col[1]; d[o + 26] = col[2]; d[o + 27] = t; d[o + 28] = br; d[o + 29] = ex; d[o + 30] = z1; d[o + 31] = z2; return row++; };
  let hinge = null, cabR = null; const wheels = [], VP = cullM.multiplyMatrices(E.cam.projectionMatrix, cullV.copy(E.cam.matrixWorld).invert()), F = cullF.setFromProjectionMatrix(VP); let seen;
  const cy = E.cam.position.y; /* 隔著地面互相看不到的車不畫、也不佔光追名額 */
  for (const it of items) { if (!it.me && (cy > -0.3 ? it.y < -6 : cy < -5 && it.y > -0.5)) continue; if (it.R) { const R = it.R; tmp.set([R[0], R[1], R[2], it.x, R[3], R[4], R[5], it.y, R[6], R[7], R[8], it.z]); } else pose(tmp, it.x, it.y, it.z, it.yaw, it.pitch, it.roll); let pv = prev.get(it.k); if (!pv || it.fresh || Math.abs(pv[3] - tmp[3]) + Math.abs(pv[11] - tmp[11]) > 12) { pv = Float32Array.from(tmp); prev.set(it.k, pv); } const R = E.cars.meta[it.t][2]; if (rtN < E.q.cars && it.d < 130) U.uCarS.value[rtN++].set(it.x, it.y + 0.7, it.z, it.ghost ? 0 : R /* 幽靈車不出現在倒影和影子裡 */); cullS.center.set(it.x, it.y + 0.7, it.z); cullS.radius = R + 1.5; seen = F.intersectsSphere(cullS); const D = it.dmg, O = it.door; if (O) hinge = { it, m: Float32Array.from(tmp) }; const r = put(tmp, pv, it.col, slot[it.t] ?? it.t, it.brake, (it.own ? 1 : 0) + (D ? D.ex : 0) + (O ? 1 << O.id : 0) + (it.hide || 0), pk(D, 0, it.t), pk(D, 4, it.t)); if (cab && it.me) cabR = [Float32Array.from(tmp), Float32Array.from(pv), r, it]; else if (seen) { const k = it.t + (!it.me && (TYPES[it.t].r || TYPES[it.t].lod) && (it.far ?? it.d) > (E.q.photo ? 90 : E.q.flex ? 20 : 30) ? FAR : 0); M[k].id.array[cnt[k]++] = r; } if (seen && TYPES[it.t].r && it.d < 120 && !(cab && it.me)) wheels.push([it, Float32Array.from(tmp), Float32Array.from(pv)]); pv.set(tmp); }
  // 光追排序依賴前 rtN 列為最近的車；輪子接在後面
  const w = new Float32Array(12); for (const [it, m, pm] of wheels) { const T = TYPES[it.t], own = HIW[it.t] && it.d < (E.q.photo ? 60 : 14), s = own ? 1 : T.r / 0.37; const nw = 4 + (T.ax ? T.ax.length * 2 : 0); for (let q = 0; q < nw; q += T.bike ? 2 : 1) { if (it.dmg?.wheels & ((T.bike ? 3 : 1) << q)) continue; if (row >= 600 || cnt[WH] >= 480) break; const st = it.me && q < 2 ? (T.bike ? clamp(pl.steer, -0.2, 0.2) : pl.steer) : 0, lx = T.bike ? Math.sin(st) * (T.wf - HEAD) : (q & 1 ? 1 : -1) * T.tx, lz = T.bike && !q ? HEAD + Math.cos(st) * (T.wf - HEAD) : q < 2 ? T.wf : q < 4 ? T.wr : T.ax[(q - 4) >> 1], sp = it.me ? pl.spin : it.brake < 0 ? 0 : (it.x + it.z) / T.r, wh = own ? WH + HIW[it.t] : WH, fl = wh > WH && lx < 0 ? -1 : 1; const mk = (B) => { const a = Math.cos(st), b = Math.sin(st), c = Math.cos(sp), e = Math.sin(sp), ws = T.ws?.[q >> 1] || [1, 1], sx = s * ws[0], sr = s * ws[1], R = [a * sx, b * e * sr, b * c * sr, 0, c * sr, -e * sr, -b * sx, a * e * sr, a * c * sr].map((v, i) => (i % 3 === 1 ? v : v * fl)), o = [lx, T.r * ws[1] + (it.me && pl.rig && !T.bike ? pl.rig.comp[q < 2 ? q : 2 + (q & 1)] : 0), lz]; /* 擬真：車身動，輪子貼地 */ for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) w[i * 4 + j] = B[i * 4] * R[j] + B[i * 4 + 1] * R[3 + j] + B[i * 4 + 2] * R[6 + j]; w[i * 4 + 3] = B[i * 4] * o[0] + B[i * 4 + 1] * o[1] + B[i * 4 + 2] * o[2] + B[i * 4 + 3]; } return w; }; const cur = Float32Array.from(mk(m)), old = Float32Array.from(mk(pm)); M[wh].id.array[cnt[wh]++] = put(cur, old, [0.1, 0.1, 0.1], 0, it.ghost ? it.brake : 0, (it.own ? 1 : 0) + (it.dmg ? Math.round(it.dmg.burn * 15) * 32768 : 0)); } }
  for (const k in E.cabs) for (const n of ['room', 'wheel', 'hood']) E.cabs[k][n].m.visible = false;
  if (cabR) { // 座艙：儀表資料塞在 brake 與損傷欄位
    const [m, pm, r, it] = cabR, K = E.cabin(it.t), s = K.seat, T = [1, 0, 0, 0, 0, 1, 0, s[1], 0, 0, 1, s[2]], turn = -clamp(pl.steer * 4.2, -2, 2), acc = it.own ? A : [0.95, 0.75, 0.1], info = Math.min(999, Math.round(Math.abs(pl.speed) * 3.6)) + clamp(pl.rpm, 0, 0.99) * 0.95; K.hood.id.array[0] = r;
    K.room.id.array[0] = put(mul(m, T), mul(pm, T), acc, 40, info, 0, s[0] * 1000, pl.boost * 100); K.wheel.id.array[0] = put(mul(m, wheelM(s, turn)), mul(pm, wheelM(s, cabTurn)), acc, 40, 0, 0); cabTurn = turn; for (const n of ['room', 'wheel', 'hood']) { K[n].m.visible = true; K[n].id.needsUpdate = true; } }
  arms?.view((m, pm, col, t, br, ex) => put(m, pm, col, t, br, ex), cut); // 手上的槍
  // 掉在地上的零件
  for (const q of E.partMesh) for (const k in q) q[k].n = 0;
  if (hinge && row < 639) { // 打開的車門：繞前緣轉軸轉出去
    const { it, m } = hinge, O = it.door, g = E.cars.parts[it.t][O.id], hx = O.z ? 0 : g.c[0], hz = O.z ?? g.c[2] + g.h[2], c = Math.cos(O.a), s = Math.sin(O.a), D = it.dmg, q = E.partMesh[it.t][O.id]; for (let i = 0; i < 3; i++) { const a = m[i * 4], b = m[i * 4 + 1], e = m[i * 4 + 2]; tmp[i * 4] = a * c - e * s; tmp[i * 4 + 1] = b; tmp[i * 4 + 2] = a * s + e * c; tmp[i * 4 + 3] = m[i * 4 + 3] + a * (hx - c * hx - s * hz) + e * (hz + s * hx - c * hz); }
    let pv = prev.get('door'); if (!pv) prev.set('door', pv = Float32Array.from(tmp)); q.id.array[q.n++] = put(tmp, pv, it.col, it.t, -0.3, (it.own ? 1 : 0) + (D ? Math.round(D.burn * 15) * 32768 : 0), pk(D, 0, it.t), pk(D, 4, it.t)); pv.set(tmp); } else if (!hinge) prev.delete('door');
  if (crash) for (const b of crash.debris) { crash.matrix(b, tmp); let pv = prev.get(b.key); if (!pv || b.fresh) { pv = Float32Array.from(tmp); prev.set(b.key, pv); b.fresh = false; } cullS.center.set(b.p[0], b.p[1], b.p[2]); cullS.radius = 1.8; if (row < 639 && F.intersectsSphere(cullS) && (freeCam || Math.hypot(b.p[0] - cx, b.p[1] - E.cam.position.y, b.p[2] - cz) > 3.2)) { if (b.id) { const q = E.partMesh[b.t][b.id]; if (q.n < 12) q.id.array[q.n++] = put(tmp, pv, b.col || L.col, b.t, -0.3, b.ex, b.z1, b.z2); } else if (cnt[WH] < 480) { const s = TYPES[b.t].r / 0.37; w.set(tmp); for (let i = 0; i < 12; i++) if (i % 4 < 3) w[i] *= s; M[WH].id.array[cnt[WH]++] = put(w, w, [0.1, 0.1, 0.1], 0, 0, b.ex); } } pv.set(tmp); }
  for (const q of E.partMesh) for (const k in q) { const m = q[k]; m.g.instanceCount = m.n; m.m.visible = m.n > 0; if (m.n) m.id.needsUpdate = true; }
  people?.draw(E.cam, time);
  M.forEach((m, i) => { m.g.instanceCount = cnt[i]; m.m.visible = cnt[i] > 0; m.id.needsUpdate = true; }); E.instTex.needsUpdate = true; U.uRtN.value = rtN;
  // 車頭燈：玩家 + 最近的車流
  { const on = torch && pl.foot && !foot?.wing && !freeCam && !show && E.day.head > 0.6; torchK += ((on ? 1 : 0) - torchK) * 0.12; if (!pl.foot) torchK = 0; else if (torchK > 0.01) { let d = 0.4; const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw); if (foot.h < 1 && foot.e > -0.9) while (d < 5.2 && !foot.solids.inside(pl.x + s * d, pl.z + c * d, 0)) d += 0.3; else d = 4; /* 離牆越近越暗，才不會照成一片白 */ torchP += (clamp(1.5 * (d * d + 1.5), 3.2, 44) - torchP) * 0.15; } }
  let n = 0; const spot = (x, y, z, yaw, off, pw, pitch = 0) => { const s = Math.sin(yaw), c = Math.cos(yaw); U.uSpP.value[n].set(x + s * off, y + 0.62, z + c * off, pw); const dy = -0.055 - pitch; U.uSpD.value[n].set(s, dy, c, 0.86).normalize(); const q = Math.hypot(s, dy, c); U.uSpD.value[n].set(s / q, dy / q, c / q, 0.87); n++; }; if (!pl.foot) { const pw = 230 * E.day.head * (1 - 0.8 * (pl.dmg?.lamps || 0)); if (two) spot(pl.x, pl.y + 0.15, pl.z, pl.yaw, 1.15, pw, pl.pitch); else for (const e of [-0.72, 0.72]) /* 汽車：左右兩盞大燈，總亮度不變；中間的燈條只是日行燈 */ spot(pl.x + Math.cos(pl.yaw) * e, pl.y, pl.z - Math.sin(pl.yaw) * e, pl.yaw, 2.4, pw / 2, pl.pitch); } else if (torchK > 0.01) { /* 手電筒：借用玩家車燈那一格，從右手邊照向看的方向 */ const y = pl.yaw, e = foot.e, k = Math.cos(e), q = E.cam.position; U.uSpP.value[0].set(q.x - Math.cos(y) * 0.28, q.y - 0.3, q.z + Math.sin(y) * 0.28, torchP * torchK); U.uSpD.value[0].set(Math.sin(y) * k, Math.sin(e) + 0.03, Math.cos(y) * k, 0.84); n = 1; } U.uSpMine.value = n; for (const it of items) { const bike = it.t === MOTO; if (n + (bike ? 1 : 2) > 8 || it.d > 90) break; if (!(it.me && !pl.foot) /* 自己的車上面算過了 */ && (it.t < TURRET || it.t === 13 || it.t === 14 || it.t === MOTO) && HL[it.t] && it.brake >= 0 && !(it.dmg?.lamps > 0.9)) { if (bike) spot(it.x, it.y, it.z, it.yaw, HL[it.t], 70 * E.day.head, it.pitch); else { const w = (E.types[it.t]?.tx || 0.85) * 0.85, c = Math.cos(it.yaw), s = Math.sin(it.yaw); for (const e of [-w, w]) spot(it.x + c * e, it.y, it.z - s * e, it.yaw, HL[it.t], 35 * E.day.head, it.pitch); } } } U.uSpN.value = n; { const near = playing && !pl.foot && camMode === 5; U.uFogL.value = (near ? 0.09 : 0.35) * Math.min(1, 0.0078 / U.uFog.value) /* 霧濃時燈束照量放大，不調回來會變成一根白柱 */; if (near) for (let i = 0; i < U.uSpMine.value; i++) { U.uSpD.value[i].w = 0.7; U.uSpP.value[i].x -= Math.sin(pl.yaw) * 2.4; U.uSpP.value[i].z -= Math.cos(pl.yaw) * 2.4; U.uSpP.value[i].y += 0.7; U.uSpP.value[i].w *= 0.8; } } /* 車頭視角：鏡頭就在燈旁邊，把光源後移、放寬，近處地面才不會死白 */ { const o = (!show && foot?.own) || pl; U.uUnder.value.set(o.x, (o.y ?? groundY(o.x, o.z)) + 0.2, o.z, 1); } U.uUnderC.value.set(Math.max(A[0], 0.02), Math.max(A[1], 0.02), Math.max(A[2], 0.02), 0.9);
  { const near = cops.filter((c) => c.siren).map((c) => [Math.hypot(c.x - cx, c.z - cz), c]).sort((a, b) => a[0] - b[0]); const s0 = near[0], cr = E.cam.matrixWorld.elements; audio.siren(playing && s0 ? clamp(1 - s0[0] / 150, 0, 1) : 0, s0 ? ((s0[1].x - cx) * cr[0] + (s0[1].z - cz) * cr[2]) / Math.max(s0[0], 6) : 0); for (let i = 0; i < 2; i++) { const c = near[i]?.[1], w = 0.5 + 0.5 * Math.sin(time * 9.4248), r = w * w, b = (1 - w) ** 2; if (c) U.uSir.value[i].set(c.x, (c.y ?? 0) + 1.9, c.z, 1); U.uSirC.value[i].set(0.05 + r, 0.03 + b * 0.16, 0.05 + b, c && near[i][0] < 120 ? 34 : 0); } if (show) { const y = pl.yaw; for (let i = 0; i < 2; i++) { const a = y + (i ? -2.3 : 0.75); U.uSir.value[i].set(pl.x + Math.sin(a) * 4.6, pl.y + 3.6, pl.z + Math.cos(a) * 4.6, 1); U.uSirC.value[i].set(...(i ? [0.62, 0.72, 1] : [1, 0.88, 0.74]), i ? 40 : 58); } } /* 車庫：兩盞棚燈，借用警燈光源 */ const q = !show && playing && crash?.light(); if (q) { U.uSir.value[1].set(q[0], q[1], q[2], 1); U.uSirC.value[1].set(1, 0.42, 0.1, q[3]); } } // 爆炸與火光借用第二個警燈光源
}

// ---------- 攝影機 ----------
function shot() { // 電影鏡頭：路邊、低角度、空拍、側拍
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), k = Math.floor(Math.random() * 5), sd = Math.random() < 0.5 ? 1 : -1; const kinds = [() => ({ t: 'fix', p: [pl.x + s * 34 + c * sd * 5.2, pl.y + 1.1, pl.z + c * 34 - s * sd * 5.2], f: 38 }), () => ({ t: 'rel', a: [sd * 2.3, 0.75, 5.4], b: [sd * 1.2, 1.0, 6.4], l: [0, 0.75, 0], f: 48 }), () => ({ t: 'rel', a: [sd * 0.5, 1.9, -8.5], b: [0, 1.3, -6.4], l: [0, 1.6, 12], f: 58 }), () => ({ t: 'rel', a: [sd * 4.2, 0.55, -1.5], b: [sd * 3.6, 0.7, 2.6], l: [0, 0.65, 0.2], f: 44 }), () => ({ t: 'rel', a: [sd * 2, 11, -19], b: [0, 6, -12], l: [0, 6, 22], f: 62 })]; cin = kinds[k](); cinT = 0; cin.len = cin.t === 'fix' ? 4.2 : 6.5; cut = true; }
const LONG = { 2: 7.4, 6: 10.5, 14: 13, [HELI]: 11.5, [MOTO]: 4 }; // 長車的追車距離
function camera(dt) {
  const C = E.cam, s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), sp = Math.abs(pl.speed), mode = !playing ? 3 : sky?.on && camMode === 1 ? 5 : camMode; const rel = (a) => [pl.x + c * a[0] + s * a[2], pl.y + a[1], pl.z - s * a[0] + c * a[2]];
  if (freeCam) { C.position.set(...freeCam.p); if (ui.garage) clip(C.position); C.fov = freeCam.f || 60; C.up.set(0, 1, 0); C.lookAt(...freeCam.l); return; }
  if (pl.foot) return foot.camera(C);
  if (mode === 3) { cinT += dt; if (!cin || cinT > cin.len) shot(); const k = cinT / cin.len; if (cin.t === 'fix') { C.position.set(...cin.p); C.lookAt(pl.x, pl.y + 0.8, pl.z); } else { const a = cin.a.map((v, i) => lerp(v, cin.b[i], k)); C.position.set(...rel(a)); C.lookAt(...rel(cin.l)); } C.fov = cin.f; clip(C.position); return; }
  // 轉頭偏移：跟著手指平滑移動；放開 1.6 秒且車子在動才慢慢回正（停車時可以一直看）
  { // 環視與回正：預設不自動回。選「自動」時手把放開就回；滑鼠與觸控先停 0.9 秒，往前開才回（停車或倒車時保留視角）
    if (look.held) look.t = 0; else look.t += dt; if (!free && !look.held && !look.home && look.t > 0.9 && pl.speed > 4) recenter(); if (mode === 1 || mode === 5) look.ta = clamp(look.ta, -2.7, 2.7);
    const st = look.pad && !free ? 0.11 : look.held || !look.home ? 0.045 : clamp(0.36 - sp * 0.003, 0.24, 0.36); damp(look, 'a', st, dt); damp(look, 'e', st, dt); damp(look, 'z', st, dt); const m = Math.min(1, Math.hypot(look.a, look.e, look.z - 1) / 1.1); look.w = m * m * (3 - 2 * m); /* 看的方向跟位置同步，不另外延遲 */ }
  if (mode === 1 || mode === 5) { // 車內：眼睛固定在駕駛座；車頭：保險桿高度，完全沒有遮擋
    const m = pose(camM, pl.x, pl.y, pl.z, pl.yaw, pl.pitch, pl.roll), hood = mode === 5, e = hood ? (TYPES[pl.kind].nose ? [0, ...TYPES[pl.kind].nose] : [0, Math.max(0.62, TYPES[pl.kind].r * 1.5), HS[pl.kind][1] + 0.12]) : seat(pl.kind), a = clamp(look.a, -2.7, 2.7) + (hood ? 0 : pl.steer * 0.16), t = -look.e - (hood ? 0.015 : 0.045), d = [Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)], w = (v, o) => [0, 1, 2].map((i) => m[i * 4] * v[0] + m[i * 4 + 1] * v[1] + m[i * 4 + 2] * v[2] + (o ? m[i * 4 + 3] : 0)), p = w(e, 1), f = w(d);
    C.position.set(...p); if (pl.kind === MOTO) { const r = pl.roll * 0.55; /* 頭會回正一些，畫面不會整個歪掉 */ C.position.y += raise(pl.wheelie); pose(camM, 0, 0, 0, pl.yaw, pl.pitch, r); } C.up.set(m[1], m[5], m[9]); C.lookAt(p[0] + f[0] * 10, p[1] + f[1] * 10, p[2] + f[2] * 10); C.up.set(0, 1, 0); C.fov = (hood ? 64 : 62) + sp * (hood ? 0.24 : 0.1) + pl.boosting * 5; return shake(C, hood ? sp : sp * 0.6); }
  if (mode === 2) { const a = pl.yaw + Math.PI + orbit.x, e = orbit.y, d = orbit.d; C.position.set(pl.x + Math.sin(a) * Math.cos(e) * d, Math.max(low(), pl.y + 0.8 + Math.sin(e) * d), pl.z + Math.cos(a) * Math.cos(e) * d); clip(C.position); C.lookAt(pl.x, pl.y + 0.85, pl.z); C.fov = 52; cam.init = false; return; }
  // 追車：朝向跟隨速度方向，甩尾時看得到側面
  const vd = sp > 4 && pl.speed > 0 ? Math.atan2(pl.vx, pl.vz) : pl.yaw, tgt = angLerp(pl.yaw, vd, 0.55 + 0.17 * pl.dr); if (!cam.init) { cam.a = tgt; cam.d = 6.4; cam.init = true; cam.f = 62; } cam.a = angLerp(cam.a, tgt, 1 - Math.exp(-dt * (6 + sp * 0.06))); cam.d = lerp(cam.d, (LONG[pl.kind] || 6.1) + sp * 0.014 + pl.boosting * 0.9, 1 - Math.exp(-dt * 4)); cam.f = lerp(cam.f, 60 + sp * 0.3 + pl.boosting * 9, 1 - Math.exp(-dt * 4)); const ca = Math.sin(cam.a), cc = Math.cos(cam.a); const A = cam.a + look.a, far = mode === 4, up = (far ? 3.1 : 1.62) + (pl.kind === 14 || pl.kind === 6 ? 2.2 : pl.kind === HELI ? 2.4 : 0), back = far ? cam.d * 1.6 : cam.d, D = Math.hypot(back, up) * look.z, e = Math.atan2(up, back) + look.e, h = Math.cos(e) * D, w = look.w, ah = 9 * (1 - w); // 鏡頭在車頂上方約 1 公尺，看得到車前的路面
  C.position.set(pl.x - Math.sin(A) * h, Math.max(low(), pl.y + 0.8 + Math.sin(e) * D), pl.z - Math.cos(A) * h); clip(C.position); if (pl.kind === MOTO) { const r = Math.sin(pl.roll * 0.16 * (1 - w)); C.up.set(-Math.cos(pl.yaw) * r, 1, Math.sin(pl.yaw) * r); } C.lookAt(pl.x + ca * ah, pl.y + lerp(1.0, 0.9, w) + (sky?.on ? 1.2 : 0), pl.z + cc * ah); C.fov = lerp(cam.f, 56, w); C.up.set(0, 1, 0); shake(C, sp);
}
/** 畫座艙的時機：車內視角、不在上下車運鏡中 */
let cabTurn = 0; const cabOn = () => playing && camMode === 1 && pl.kind !== MOTO && !sky?.on && !pl.foot && !foot?.film && !freeCam && !ui.frozen, camM = new Float32Array(12);
const low = () => (pl.on ? -99 : 0.35);
const clip = (p) => { if (sky?.on && !freeCam) return sky.clear(pl.x, pl.y + 1.8, pl.z, p); if (pl.on && !freeCam) { const q = probe(pl.on, p.x, p.z), over = Math.abs(q.lat) - (q.hw - 0.45), roof = q.top === null ? 1e9 : q.top - 0.35; if (Math.abs(q.h) > 0.35 || q.rail || q.top !== null) { if (over > 0 && !q.end && p.y < q.h + 30 && (!q.w.up || p.y < q.h + 1.4)) { const e = Math.sign(q.lat); p.x -= e * over * q.tz; p.z += e * over * q.tx; } p.y = Math.min(roof, Math.max(p.y, (q.w.up && over > 0.9 ? -99 : q.h) + 0.35)); return; } } const h = !onWay(p.x, p.z) && solids.push(p.x, p.z, 0.5); if (h && p.y < 40) { p.x = h.x; p.z = h.z; } if (!pl.foot && !freeCam && p.y < 12) wall(p); tall(p); };
/** 車子正在匝道上、或那一點就是匝道路面：匝道口擋地面車的看不見方塊不算牆，不然鏡頭會瞬間拉近又彈回 */
const onWay = (x, z) => !!(pl.on || surface(x, z, pl.y, 2));
/** 車子與鏡頭之間隔著牆（撞進店面時）：鏡頭收到牆的這一側 */
const wall = (p) => { const x = p.x, z = p.z; for (let k = 0.3; k < 1; k += 0.07) { const X = pl.x + (x - pl.x) * k, Z = pl.z + (z - pl.z) * k; if (solids.near(X, Z).some((s) => { if (s.up || s.hx + s.hz < 2.5 || (s.fix && onWay(X, Z))) return false; const c = Math.cos(s.yaw || 0), q = Math.sin(s.yaw || 0), dx = X - s.x, dz = Z - s.z; return Math.abs(c * dx - q * dz) < s.hx + 0.1 && Math.abs(q * dx + c * dz) < s.hz + 0.1; })) { const e = Math.max(0.28, k - 0.1); p.x = pl.x + (x - pl.x) * e; p.z = pl.z + (z - pl.z) * e; return; } } };
/** 鏡頭不要跑進公車、貨櫃車裡：往玩家這邊收，收到車外為止 */
const TALL = { 2: 2.4, 6: 3.9, 14: 3.5 }, tall = (p) => { if (pl.foot || freeCam) return; for (const l of [tr.cars, tr.parked, tr.loose || [], game?.rivals || []]) for (const c of l) { const H = TALL[c.kind], x = c.x + (c.ox || 0), z = c.z + (c.oz || 0); if (!H || Math.abs(x - p.x) > 8 || Math.abs(z - p.z) > 8 || p.y > (c.y ?? 0) + H + 0.3 || p.y < (c.y ?? 0) - 1) continue; const y = c.yaw + (c.oy || 0), s = Math.sin(y), q = Math.cos(y), [w, L] = HS[c.kind], into = (X, Z) => Math.abs(q * (X - x) - s * (Z - z)) < w + 0.35 && Math.abs(s * (X - x) + q * (Z - z)) < L + 0.35; if (!into(p.x, p.z)) continue; const ax = p.x, az = p.z; for (let k = 0.08; k < 0.8; k += 0.08) { const X = ax + (pl.x - ax) * k, Z = az + (pl.z - az) * k; if (!into(X, Z)) { p.x = X; p.z = Z; p.y += k * 0.5; break; } } } };
const shake = (C, sp) => { const a = sp * sp * 2.2e-6 + pl.hit * 0.07 + pl.boosting * 0.004; C.position.x += Math.sin(time * 61) * a; C.position.y += Math.sin(time * 73 + 1) * a; };

// ---------- 主迴圈與動態解析度 ----------
// 有顯卡計時就看顯卡耗時（60Hz 螢幕的幀間隔永遠 ≥16.7ms，看不出有沒有餘裕）；沒有就看幀間隔並試探性調高，失敗則加長等待
let slow = 0, fast = 0, warm = 0, need = 5, since = 99, tqN = 0, bad = 9 /* 試過會掉幀的檔位 */, from = null /* 這一輪開始降之前 */, hold = 0, prevDyn = 1 /* 這次試升之前 */, cpuMs = 0; const acc = [], accG = [];
function adapt(ms, tq = E.tq) {
  if (doubt > 0 && playing && ms < 400 && (doubt -= ms) <= 0) { doubt = 0; if (E.dyn < 0.6 && !fps && cap() > 31) { fps = 30; autoCap = true; E.dyn = 1; retune(); toast('已改成 30 幀，換取更清楚的畫面。可在「設定」改回', 5000); return; } }
  if (++warm < 30 || ms > 400) return; acc.push(ms); if (tq?.n && tq.n !== tqN) { tqN = tq.n; accG.push(tq.ms); }
  if (acc.length < (ms > 45 ? 8 : 24)) return; const med = (l) => l.sort((x, y) => x - y)[l.length >> 1], m = med(acc), g = accG.length ? med(accG) : 0; acc.length = accG.length = 0; since++;
  const B = 1000 / goal(), busy = m > B * 1.29 && (!g || g > B * 1.02), idle = g ? g < B * 0.66 && m < B * 1.5 : m < B * 1.08, set = (v) => { E.dyn = clamp(Math.round(v * 100) / 100, 0.45, 1); slow = fast = 0; warm = 10; };
  if (hold > 0) { hold--; return; }
  if (busy) { fast = 0; if (++slow >= 2 && !g && from && from.n > 1 && m > from.m * 0.93) { bad = 9; hold = 40; set(from.d); from = null; return; } /* 連降兩次都沒變快：瓶頸不在解析度，還原畫質 */ if (slow >= 2 && E.dyn > 0.45) { bad = E.dyn; from ||= { m, d: E.dyn, n: 0 }; from.n++; if (since < 8) need = Math.min(60, need * 2); const over = (g || m) / B; set(since < 8 ? prevDyn : E.dyn - (over > 2 ? 0.25 : over > 1.5 ? 0.15 : 0.1)); since = 99; } }
  if (busy && isTouch && !fps && playing && E.dyn <= 0.45 && cap() > 31 && ++starved > 3) { fps = 30; autoCap = true; retune(); toast('已改成 30 幀，畫面更清楚也比較不燙。可在「設定」改回', 6000); return; }
  if (idle) { slow = 0; from = null; if (++fast >= (E.dyn + 0.1 < bad - 0.01 ? 2 : g ? need : need * 2) && E.dyn < 1) { prevDyn = E.dyn; set(E.dyn + 0.1); since = 0; } } else if (!busy) slow = fast = 0;
}
api.adapt = adapt; api.calibrate = calibrate; api.goal = goal;
/** 動態模糊強度：約 50 km/h 開始出現、130 km/h 全開，氮氣再加強；選單、拍照與停車時完全不做 */
function blurK() { if (testBlur) return testBlur; if (!playing || ui.frozen || freeCam || !blur) return 0; const k = clamp((Math.abs(pl.speed) - 14) / 22, 0, 1); return k * k * (3 - 2 * k) * 1.7 * (1 + 0.45 * pl.boosting); }
/** 自己的車最近一幀移動得多快（每秒），拍照的快門用 */
const POSE = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'spin'], pace = { a: null, v: null };
function track(dt) { const b = POSE.map((k) => pl[k]), a = pace.a; pace.a = b; pace.v = a && !pl.foot && !cut && Math.hypot(b[0] - a[0], b[2] - a[2]) < 9 ? b.map((x, i) => (i === 3 ? Math.atan2(Math.sin(x - a[3]), Math.cos(x - a[3])) : x - a[i]) / dt) : null; }
/** 拍照用：畫出停住前 u 秒（負數）的那一瞬間。車子照當時的速度往回推，鏡頭跟著自己的車平移（追車攝影），畫完全部放回原位 */
function instant(u) {
  if (!u) return draw(1 / 60); const keep = [], put = (o, k, v) => { keep.push([o, k, o[k]]); o[k] = v; }, v = pace.v, t0 = time, cam = freeCam;
  try {
    if (v) POSE.forEach((k, i) => put(pl, k, pl[k] + v[i] * u)); put(pl, 'slip', 0); // 不讓輪胎在取樣之間留下胎痕
    for (const l of [tr.cars, game?.rivals, game?.cops]) for (const c of l || []) { const s = (c.v || 0) * u; if (!s || c.wreck) continue; const p = c.pitch || 0, h = Math.cos(p) * s; put(c, 'x', c.x + Math.sin(c.yaw) * h); put(c, 'z', c.z + Math.cos(c.yaw) * h); if (c.y != null && c.y !== 0) put(c, 'y', c.y - Math.sin(p) * s); }
    for (const c of tr.avs) put(c, c.axis ? 'x' : 'z', (c.axis ? c.x : c.z) + c.dir * c.v * u); put(tr, 'trainS', tr.trainS + RAIL_V * u);
    const w = v ? [v[0], v[1], v[2]] : [0, 0, 0]; if (v && cam) freeCam = { ...cam, p: cam.p.map((x, i) => x + w[i] * u), l: cam.l.map((x, i) => x + w[i] * u) };
    time += u; if (E.shot) E.shot.v = w; draw(1e-4); /* 時間幾乎不走：不會多噴出煙和水花 */
  } finally { for (const [o, k, x] of keep.reverse()) o[k] = x; time = t0; freeCam = cam; }
}
function draw(dt) { padLook(dt); E.resize(innerWidth, innerHeight, devicePixelRatio || 1); const c0 = cut; camera(dt); if (scene?.on) scene.apply(E.cam); else if (fly && !freeCam) fly.apply(E.cam, flyDt || dt); else if (playing && !freeCam) { foot?.shoot(E.cam, clip); spill?.camera(E.cam, dt, clip); arms?.camera(E.cam, dt); } E.cam.updateProjectionMatrix(); E.cam.updateMatrixWorld(); instances(); if (playing) { foot?.hud(E.cam); arms?.hud(E.cam); } if (ghost && playing) ghost.tags([...(ghost.shown || []), ...netView.tags], (x, y, z) => { const v = tagV.set(x, y, z).project(E.cam); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 ? [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] : null; }); E.U.uHit.value = pl.hit; E.day.apply(dt, { rain: E.U.uRain.value, wet: E.U.uWet.value, fog: WX[wx][3], gloom: WX[wx][4] || 0, under: covered() }); weatherFx(dt); E.peak = hdr ? HDRK[hdrLv] : 1; E.render({ time: time + (scene?.off || 0), dt, cut: c0 || cut, blur: blurK(), gy: pl.y }); cut = false; hdr?.frame(E.q.photo ? 1 : E.peak); }
/** 某一步出錯時記下來並繼續跑，畫面不會因此停住；同一個錯誤只提示一次 */
const faults = new Set(); const guard = (name, f) => { try { f(); } catch (e) { const k = name + e.message; if (faults.has(k)) return; faults.add(k); console.error(name, e); const at = /([\w-]+\.js)[^:\s]*:(\d+)/.exec(String(e.stack || '')); toast(`程式出錯（${name}${at ? ` ${at[1]}:${at[2]}` : ''}）：${e.message}`.slice(0, 110), 8000); } };
function loop(t) { requestAnimationFrame(loop); if (paused || testing || api.manual) return;
  const gap = t - lastRaf; lastRaf = t; if (gap > 2 && gap < 700 / hz) { if (++fastRaf > 30) { hz = snapHz(gap); fastRaf = 0; } } else fastRaf = 0; // 開機時量到的更新率偏低就修正
  const n = Math.round(hz / cap()); if (n > 1 && last && t - last < (n - 0.5) * 1000 / hz) return;
  const raw = last ? t - last : 16; last = t; const dt = clamp(raw / 1000, 0.001, 0.05); ui.poll(); if (auto && playing && pad.g && (Math.abs(pad.v(B.RT) - pad.v(B.LT)) > 0.3 || Math.abs(pad.g.axes[0] || 0) > 0.5) && !ui.frozen) { setAuto(false); toast('手動接管'); }
  awake.set(ui.photo ? !!master && !master.done : playing && !ui.frozen); if (ui.frozen) { audio.siren(0); if (ui.photo && master && !testing) guard('拍照', () => master.frame(t)); else if (ui.photo || ui.garage || still-- > 0) draw(dt); audio.update(Object.assign(Object.create(pl), { speed: 0, slip: 0, throttle: 0, rpm: 0, boosting: 0 }), E.U.uRain.value, false); return; } // 選單與拍照時世界暫停；選單只重畫幾十幀讓畫面收斂
  if (calib) calWork = null; /* 換了畫質：重來 */ if (calib && playing && !freeCam && !fly && !--calib) { calStart(); if (!calWork) return; } const c0 = performance.now(); guard('模擬', () => { net?.frame(); sim(dt); net?.watch(game?.cur?.m.id); track(dt); if (playing) ghost?.tick(); }); flyDt = Math.min(raw / 1000, 0.15); guard('繪圖', () => (calWork && !testing ? calFrame(dt) : draw(dt))); flyDt = 0; if (playing) guard('介面', () => { ui.frame(raw / 1000); { const dry = game?.inside?.here ? 0.3 : 1; audio.update(pl, E.U.uRain.value * dry, !auto, E.U.uWet.value * dry); } }); cpuMs = lerp(cpuMs, performance.now() - c0, 0.05); if (!calWork) adapt(raw); }
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); paused = true; toast('顯示卡中斷了連線，請重新整理頁面並改用較低品質', 1e9); });
boot();
