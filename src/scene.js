// 劇情演出：用遊戲裡現成的城市、車子和人物即時演，不是預錄影片，所以車款、塗裝、天氣都是玩家當下的樣子。
// 台詞寫在 story.js：{ scene: '名稱', lines: [...] }；這裡只管鏡頭。關掉演出或跳過時，台詞照樣留在對話紀錄，不會漏掉劇情。
import * as THREE from 'three';
import { CAST } from './story.js';
import { at as way } from './ways.js';

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const split = (s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }, FADE = 0.4;
/** 車子旁邊的點：前後 f、左右 r（車的右手邊為正）、高度 y */
const beside = (c, f, r, y) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [c.x + s * f - q * r, (c.y || 0) + y, c.z + q * f + s * r]; };

/**
 * 每個演出回傳一串鏡頭：{ d 秒數，或 line 第幾句, k 這句話的幾分之幾；p [起點, 終點]、at [注視點起, 終]、fov [起, 終]、roll、act 開始時做的事 }
 * rel：p、at 用車子的 [前, 右, 高] 表示，跟著車走；drive：車子往前開（公尺／秒）；red：這個鏡頭開始幾秒後紅燈一起變綠；list：四十七格名單，[開始, 結束] 熄到第幾格
 * META：hour 時刻 [起, 終]、rain 雨量、at 先把車擺到哪裡（演完放回原位）
 * w：{ car 玩家的車, who 說話的人（people.js 的演員） }
 */
const SCENES = {
  // 第 3 段：空橋上，阿樺說出盒子裡是誰
  who: (w) => {
    const h = w.who ? [w.who.x, (w.who.y || 60.6) + 1.5, w.who.z] : [-304.6, 62.1, 301.6], c = w.car, turn = (yaw) => () => { if (w.who) { w.who.face = false; w.who.hyaw = yaw; } };
    return [
      { d: 2.2, p: [[-238, 34, 362], [-240, 42, 359]], at: [[-311, 58, 302], [-311, 64, 302]], fov: [44, 38], act: turn(Math.PI / 2) }, // 由下往上：兩座斜塔
      { d: 2.2, p: [[-236, 67, 302], [-262, 64.5, 302]], at: [[-311, 61, 302], [-311, 61.5, 302]], fov: [32, 24] }, // 從東邊推近：塔像門框，空橋在中間
      { line: 0, k: 0.42, p: [[h[0] + 1.9, h[1] + 0.12, h[2] - 1.5], [h[0] + 1.55, h[1] + 0.1, h[2] - 1.15]], at: [h, h], fov: [34, 30] },
      c ? { line: 0, k: 0.58, p: [beside(c, 7.5, 2.4, 0.75), beside(c, 5.4, 1.5, 0.85)], at: [beside(c, 0, 0, 0.85), beside(c, 0, 0, 0.9)], fov: [36, 30] } : { line: 0, k: 0.58, p: [[-280, 70, 320], [-284, 68, 316]], at: [h, h], fov: [30, 26] },
      { line: 1, k: 0.5, p: [[h[0] - 1.5, h[1] + 0.35, h[2] + 0.75], [h[0] - 2.6, h[1] + 1.5, h[2] + 1.1]], at: [[h[0] + 20, h[1] - 1, h[2] - 3], [h[0] + 20, h[1] - 2.5, h[2] - 3]], fov: [46, 54] },
      { line: 1, k: 0.5, p: [[-284, 63.5, 302], [-232, 74, 302]], at: [[-311, 61.5, 302], [-311, 62, 302]], fov: [30, 44] }, // 往後拉開：人越來越小
    ];
  },
};

const TOWER = [-658, 60, -776], HQ = [-418, 70, -178];
/** 結局共用：海岸高塔底下 */
const coast = (c) => [
  { d: 3, p: [[-592, 1.1, -704], [-590, 1.6, -700]], at: [[-618, 16, -742], [-626, 34, -752]], fov: [52, 50] },
  { d: 2.6, p: [[-600, 30, -700], [-596, 78, -692]], at: [TOWER, [-658, 92, -776]], fov: [46, 42] },
];
/** 大道上的紅燈一起變綠 */
const AVE = { p: [[-120, 4.4, -156], [-120, 4.8, -146]], at: [[-120, 5.5, -60], [-120, 5.5, -50]], fov: [36, 34] };
Object.assign(SCENES, {
  // 一路綠燈
  free: (w) => [
    ...coast(w.car),
    { line: 0, p: [[-640, 128, -860], [-600, 136, -850]], at: [[-300, 20, -200], [-260, 20, -200]], fov: [48, 44] },
    { line: 1, p: [[482, 2.2, 546], [474, 1.8, 543.5]], at: [[458, 3, 542], [458, 3, 542]], fov: [46, 36] },
    { line: 2, rel: true, p: [[5.6, 2.2, 0.8], [4.6, 1.5, 0.95]], at: [[0, 0, 0.9], [0, 0, 0.95]], fov: [38, 32] },
    { line: 3, k: 1.25, ...AVE, red: 1.2 },
    { d: 4.5, p: [[-600, 14, -1062], [-590, 34, -1130]], at: [[-640, 42, -776], [-630, 46, -776]], fov: [42, 46] }, // 從海上回頭看
  ],
  // 全員下班
  all: (w) => [
    ...coast(w.car),
    { line: 0, k: 1.7, p: [[-640, 128, -860], [-600, 136, -850]], at: [[-300, 20, -200], [-260, 20, -200]], fov: [48, 44], list: [0, 46] },
    { line: 1, k: 1.3, rel: true, p: [[5.6, 2.2, 0.8], [4.6, 1.5, 0.95]], at: [[0, 0, 0.9], [0, 0, 0.95]], fov: [38, 32], list: [46, 47] },
    { line: 2, p: [[482, 2.2, 546], [474, 1.8, 543.5]], at: [[458, 3, 542], [458, 3, 542]], fov: [46, 36] },
    { line: 3, k: 1.25, ...AVE, red: 1.2 },
    { d: 4.5, p: [[-600, 14, -1062], [-590, 34, -1130]], at: [[-640, 42, -776], [-630, 46, -776]], fov: [42, 46] }, // 從海上回頭看
  ],
  // 物歸原主：鏡頭留在車子這邊，越退越遠
  back: (w) => [
    { d: 2.8, p: [[-352, 1.4, -226], [-350, 2, -222]], at: [[-385, 14, -208], [HQ[0], 78, HQ[2]]], fov: [54, 56] },
    { line: 0, rel: true, p: [[7, -3, 0.8], [6, -2.4, 0.9]], at: [[0, 0, 0.9], [0, 0, 0.9]], fov: [38, 34] },
    { line: 1, p: [[-404, 96, -190], [-400, 88, -194]], at: [[w.car.x, 0, w.car.z], [w.car.x, 0, w.car.z]], fov: [26, 20] },
    { line: 2, rel: true, p: [[-1.6, 3.2, 1.35], [-0.6, 2.8, 1.3]], at: [[0.6, 0, 0.95], [0.6, 0, 0.95]], fov: [36, 32] },
    { line: 3, rel: true, p: [[5, 0, 0.75], [9, 0, 1]], at: [[0, 0, 0.85], [0, 0, 0.9]], fov: [34, 34] },
    { d: 3, rel: true, p: [[9, 0, 1], [30, 0, 9]], at: [[0, 0, 0.9], [0, 0, 1]], fov: [34, 38] },
  ],
  // 外環：雨停了，沿著海岸，迎著日出經過摩天輪
  stay: () => [
    { d: 3.2, drive: 14, rel: true, p: [[8, -5, 1], [6, -4.6, 1.1]], at: [[0, 0, 0.9], [0, 0, 0.9]], fov: [44, 40] },
    { line: 0, k: 1.5, drive: 15, rel: true, p: [[-0.6, -3.1, 1.3], [0.3, -2.8, 1.25]], at: [[1.2, 0, 1], [1.4, 0, 1]], fov: [40, 36] },
    { line: 1, k: 1.3, drive: 15, rel: true, p: [[-9, -2.4, 1.7], [-11, -3, 2.4]], at: [[8, -1, 1.8], [10, -1.5, 2.6]], fov: [48, 46] },
    { line: 2, k: 1.4, drive: 17, stay: true, rel: true, p: [[-8, -2.6, 1.3], [-8, -2.6, 1.6]], at: [[50, -3, 3], [90, -5, 5]], fov: [38, 32] },
    { d: 5, drive: 17, p: [[-560, 5, -1052], [-640, 26, -1096]], at: [[-300, 14, -985], [-200, 14, -970]], fov: [42, 46] },
  ],
});
/** 頂樓 [x, 高, z]：從旁邊繞著看，再往城市中間望出去 */
const ROOF = [[178, 125, 62], [-542, 141, 542], [542, 78, -542], [658, 111, 898], [-898, 114, -658]];
Object.assign(SCENES, {
  // 占地盤全部拿下：五區的頂樓各一個鏡頭，幫主各說一句，最後拉高看整座城市
  crown: () => [
    ...ROOF.map(([x, y, z], i) => { const a = Math.atan2(x, z) + (i % 2 ? 0.5 : -0.5), p = (r, h, o) => [x + Math.sin(a + o) * r, y + h, z + Math.cos(a + o) * r]; return { line: i, k: 0.95, p: [p(58, 26, 0), p(40, 15, 0.22)], at: [[x, y + 1, z], [x, y + 2, z]], fov: [44, 38] }; }),
    { line: 5, k: 1.3, p: [[-240, 26, 330], [-240, 92, 400]], at: [[-240, 24, 120], [-150, 62, 60]], fov: [50, 54] },
    { d: 3.2, p: [[-240, 92, 400], [-240, 158, 470]], at: [[-150, 62, 60], [0, 84, 0]], fov: [54, 58] }, // 從大道升起來，越來越高
  ],
});
/** 深層隧道裡沿線 s、偏 l、高 h 的點 */
const LOW = (s, l, h) => { const q = way('low', s, l); return [q.x, q.y + h, q.z]; };
Object.assign(SCENES, {
  // 第 7 段：三年前的監視器。沒有拍到撞擊，只有雜訊；cam 機號、noise 雜訊多寡、ghost 那天的車（沿線起點、速度）、clk 時間碼從幾秒開始
  tape: () => [
    { d: 0.5, tape: { cam: '--', noise: 1, clk: 0 }, p: [LOW(560, 4.2, 4.6), LOW(560, 4.2, 4.6)], at: [LOW(600, 0, 0.6), LOW(600, 0, 0.6)], fov: [62, 62] },
    { d: 2.2, tape: { cam: '03', noise: 0.16, clk: 34 }, p: [LOW(560, 4.2, 4.6), LOW(560, 4.2, 4.6)], at: [LOW(600, 0, 0.6), LOW(600, 0, 0.6)], fov: [62, 62] },
    { line: 0, k: 0.75, tape: { cam: '04', noise: 0.18, clk: 36 }, ghost: [560, 21], p: [LOW(632, -4.4, 4.3), LOW(632, -4.4, 4.3)], at: [LOW(596, 0.5, 0.4), LOW(596, 0.5, 0.4)], fov: [48, 48] },
    { line: 1, k: 0.8, tape: { cam: '05', noise: 0.24, clk: 39 }, ghost: [642, 12, true], p: [LOW(640, 3.6, 2.6), LOW(640, 3.6, 2.6)], at: [LOW(668, -0.6, 0.6), LOW(668, -0.6, 0.6)], fov: [44, 44] },
    { d: 1.5, tape: { cam: '05', noise: 1, clk: 40, stop: true }, p: [LOW(640, 3.6, 2.6), LOW(640, 3.6, 2.6)], at: [LOW(668, 0, 0.6), LOW(668, 0, 0.6)], fov: [44, 44] },
    { d: 1.6, tape: { cam: '05', noise: 0.5, clk: 40, stop: true, lost: true }, p: [LOW(640, 3.6, 2.6), LOW(640, 3.6, 2.6)], at: [LOW(668, 0, 0.6), LOW(668, 0, 0.6)], fov: [44, 44] },
    { d: 3.2, p: [LOW(640, 3.6, 2.6), LOW(652, 2, 1.6)], at: [LOW(668, 0, 0.6), LOW(690, 0, 1.2)], fov: [44, 48] }, // 現在：同一個地方，有顏色，沒有人
  ],
});
/** 人的高度與面向，當成 beside 的基準 */
const man = (f, yaw) => ({ x: f.x, z: f.z, y: f.y || 0, yaw: yaw ?? f.yaw });
Object.assign(SCENES, {
  // 第 9 段：信封是空的，三個人從背後走上來。短，玩家馬上要動手
  gang: (w, L) => {
    const G = w.gang, n = G.length, m = { x: G.reduce((a, f) => a + f.x, 0) / n, z: G.reduce((a, f) => a + f.z, 0) / n, y: w.eye[1] - 1.6 }, b = { ...m, yaw: Math.atan2(w.eye[0] - m.x, w.eye[2] - m.z) }, f = G[0], d = { ...man(f), y: m.y, yaw: b.yaw }; // b：他們看著你的方向
    return [
      { d: 1.7, p: [beside(d, -1.7, 0.75, 0.32), beside(d, -1.3, 0.6, 0.36)], at: [beside(d, 6, -0.6, 0.75), beside(d, 6, -0.6, 0.9)], fov: [56, 54] }, // 從他們腳邊看過去
      { line: 0, p: [[w.eye[0], w.eye[1], w.eye[2]], beside(b, 5.4, 0, 1.55)], at: [beside(b, 0, 0, 1.25), beside(b, 0, 0, 1.35)], fov: [74, 66] },
      ...L.slice(1).map((_, i) => ({ line: i + 1, k: 0.85, p: i ? [beside(b, 3.4, -2.6, 1.3), beside(b, 3, -2.2, 1.35)] : [beside(d, 2.1, 0.7, 1.3), beside(d, 1.7, 0.6, 1.45)], at: i ? [beside(b, 0, 0, 1.3), beside(b, 0, 0, 1.35)] : [beside(d, 0, 0, 1.45), beside(d, 0, 0, 1.52)], fov: i ? [54, 50] : [40, 34] })),
    ];
  },
  // 第 12 段：四十七把鑰匙，拿走七號
  keys: (w) => {
    const q = w.box || { x: w.eye[0], y: w.eye[1] - 1.6, z: w.eye[2], yaw: 0 }, y = q.y ?? w.eye[1] - 1.6, c = { x: q.x, z: q.z, y, yaw: Math.atan2(w.eye[0] - q.x, w.eye[2] - q.z) };
    return [
      { d: 2.2, p: [beside(c, 2.6, 0.9, 1.5), beside(c, 1.9, 0.5, 1.25)], at: [beside(c, 0, 0, 0.55), beside(c, 0, 0, 0.5)], fov: [50, 42] },
      { d: 3, p: [beside(c, 1.9, 0.5, 1.25), beside(c, 1.5, 0.2, 1.6)], at: [beside(c, 0, 0, 0.5), beside(c, 0, 0, 0.45)], fov: [42, 40], list: [0, 0], lit: true },
      { line: 0, k: 1.2, p: [beside(c, 7, 3, 3.2), beside(c, 15, 6, 9)], at: [beside(c, 0, 0, 0.8), beside(c, 0, 0, 1)], fov: [46, 50], list: [0, 0], seven: true },
    ];
  },
  // 第 15 段：高架最高處，一個人
  holt: (w) => {
    const h = w.who, o = { x: h.x, z: h.z, y: h.y, yaw: w.out }, turn = () => { h.face = false; h.hyaw = w.out; };
    return [
      { d: 3, p: [beside(o, -1.6, 34, 3.2), beside(o, -1.2, 24, 2.4)], at: [beside(o, 0, 0, 1.6), beside(o, 0, 0, 1.4)], fov: [30, 26], act: turn },
      { line: 0, k: 0.75, p: [beside(o, 0.9, 1.9, 1.6), beside(o, 0.6, 1.55, 1.6)], at: [beside(o, 0, 0, 1.55), beside(o, 0, 0, 1.58)], fov: [40, 34] },
      { line: 0, k: 0.85, p: [beside(o, -1.8, -0.8, 1.8), beside(o, -3, -1.2, 2.3)], at: [beside(o, 30, 4, -1), beside(o, 30, 4, -2)], fov: [48, 54] },
    ];
  },
});
const META = { crown: { rain: 0 }, tape: { clear: LOW(640, 0, 0) }, free: { hour: [4.7, 5.5] }, all: { hour: [4.7, 5.6] }, back: { hour: [4.7, 5.2] }, stay: { hour: [6.05, 6.55], rain: 0, at: { x: -500, z: -967, yaw: Math.PI / 2 } } };

export class Scene {
  /** o：{ E, on() 有沒有開、ctx() 回傳 w、log(who, text)、sfx(name)、cut() 換鏡頭時呼叫 } */
  constructor(o) {
    this.o = o; this.run = null; this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.f = 50; const e = this.el = document.createElement('div'); e.id = 'scn'; e.setAttribute('aria-live', 'polite'); e.innerHTML = '<i></i><p><b></b><span></span></p><em>再按一次跳過</em>'; document.body.append(e);
  }
  get on() { return !!this.run; }
  /** 開演；沒開演出或沒有這個名稱時回傳 false，由對話照常播 */
  play(name, lines, done) {
    if (!SCENES[name] || !this.o.on() || this.run) return false; const w = this.o.ctx(); if ((name === 'gang' && !w.gang?.length) || (name === 'holt' && !w.who)) return false; if (!w.car && META[name]?.hour) return false; const L = lines.map(split), len = L.map(([, t]) => Math.max(2.6, 1.2 + t.length * 0.15)), shots = SCENES[name](w, L).map((s) => ({ ...s, T: s.d ?? len[s.line] * (s.k ?? 1) }));
    this.run = { shots, L, i: -1, t: 0, all: 0, total: shots.reduce((a, s) => a + s.T, 0), w, done, said: -1, face: w.who && [w.who.face, w.who.hyaw], hint: 0 }; const mt = META[name] || {}, pl = this.o.pl; this.run.hour = mt.hour; this.run.hold = [pl.hold, pl.x, pl.z, pl.yaw, pl.y, pl.on]; pl.hold = true; if (mt.at) { Object.assign(pl, mt.at, { y: 0, on: null, pitch: 0, roll: 0 }); } this.run.rain = mt.rain != null ? this.o.rain(mt.rain) : null; pl.vx = pl.vz = pl.speed = 0; this.off = 0; { const fx = this.o.E.fx; if (fx) { this.run.tidy = !!fx.clean; fx.tidy = true; } } /* 導航箭頭與光柱先收起來 */ document.body.classList.add('fly', 'scene'); this.o.clear?.(mt.clear ? { x: mt.clear[0], z: mt.clear[2] } : w.car); this.say(null); this.step(0); return true;
  }
  say(l) { const [b, s] = [this.el.querySelector('p b'), this.el.querySelector('p span')]; this.el.classList.toggle('say', !!l); if (!l) return; const c = CAST[l[0]] || CAST.ye; b.textContent = c.name; b.style.color = c.col; s.textContent = l[1]; }
  /** 換到下一個鏡頭 */
  next() { const R = this.run; R.i++; R.t = 0; const s = R.shots[R.i]; if (!s) return this.end(); s.act?.(); this.o.cut(); if (s.red != null) this.off = ((s.red > 50 ? 12 : 20 - s.red) - (this.o.time() % 20) + 40) % 20; /* 號誌每 20 秒一輪，0～8 秒是綠燈：把時間挪到剛好在這個鏡頭裡變綠 */ if (s.stay) { const c = R.w.car; s.o = { x: c.x, z: c.z, y: c.y, yaw: c.yaw }; } this.names(s); if (s.line != null && s.line !== R.said) { R.said = s.line; const l = R.L[s.line]; this.say(l); this.o.log(...l); this.o.sfx('talk'); if (R.w.who) this.o.act?.(R.w.who, 'talk'); } else if (s.line == null) this.say(null); }
  step(dt) {
    const R = this.run; if (!R) return; if (R.i < 0) this.next(); R.t += dt; R.all += dt; if ((R.hint -= dt) <= 0) this.el.classList.remove('ask'); while (this.run && R.t >= R.shots[R.i].T) { const over = R.t - R.shots[R.i].T; this.next(); if (this.run) R.t = over; } if (!this.run) return;
    { const s = R.shots[R.i], c = R.w.car; if (s.drive && c) { c.x += Math.sin(c.yaw) * s.drive * dt; c.z += Math.cos(c.yaw) * s.drive * dt; c.speed = s.drive; } this.vhs(s, R, dt); if (R.hour) this.o.hour(R.hour[0] + (R.hour[1] - R.hour[0]) * R.all / R.total); this.names(s); }
    this.el.querySelector('i').style.opacity = Math.max(1 - R.all / FADE, 1 - (R.total - R.all) / FADE, 0).toFixed(3);
  }
  /** 鏡頭蓋掉原本的位置 */
  apply(C) {
    const R = this.run, s = R?.shots[R.i]; if (!s) return; if (s.rel) { const c = s.o || R.w.car, b = (q) => beside(c, ...q); return this.aim(C, { ...s, p: s.p.map(b), at: s.at.map(b) }, R); } this.aim(C, s, R);
  }
  aim(C, s, R) {
    const k = sm(R.t / s.T) * 0.5 + R.t / s.T * 0.5, mix = (a, o) => o.set(a[0][0] + (a[1][0] - a[0][0]) * k, a[0][1] + (a[1][1] - a[0][1]) * k, a[0][2] + (a[1][2] - a[0][2]) * k); mix(s.p, A); mix(s.at, B); C.position.copy(A); C.quaternion.setFromRotationMatrix(M.lookAt(A, B, UP)); if (s.roll) C.rotateZ(s.roll); C.fov = s.fov[0] + (s.fov[1] - s.fov[0]) * k;
  }
  /** 老舊監視器：畫布轉黑白（CSS，不動著色器），上面疊雜訊、掃描線、機號與時間碼；那天的車每秒只跳六格 */
  vhs(s, R) {
    const t = s.tape; document.body.classList.toggle('tape', !!t); this.prop = null; if (!t) return; let e = this.tp; if (!e) { e = this.tp = document.createElement('div'); e.className = 'tp'; e.innerHTML = '<canvas width="192" height="108"></canvas><b></b><u></u><small></small>'; this.el.prepend(e); }
    const g = e.firstChild.getContext('2d'), I = (this.im ||= g.createImageData(192, 108)), n = Math.min(1, t.noise + (R.t < 0.14 ? 0.6 : 0)); if ((this.nk = !this.nk)) { const bar = Math.floor(R.all * 40) % 130; for (let y = 0; y < 108; y++) { const k = Math.min(1, n + (Math.abs(y - bar) < 5 ? 0.35 : 0)); for (let x = 0; x < 192; x++) { const i = (y * 192 + x) * 4, v = Math.random() * 255; I.data[i] = I.data[i + 1] = I.data[i + 2] = v; I.data[i + 3] = k * 255 * (0.35 + 0.65 * Math.random()); } } g.putImageData(I, 0, 0); }
    const c = t.clk + (t.stop ? 0 : R.t), f = Math.floor(c * 25) % 25; e.children[1].textContent = t.lost ? '訊號中斷' : `五號測試道　CAM ${t.cam}`; e.children[2].textContent = `2085.11.03　23:04:${String(Math.floor(c)).padStart(2, '0')}:${String(f).padStart(2, '0')}`; e.children[3].textContent = t.stop ? '■ 停止' : '● 錄影';
    if (s.ghost) { const [s0, v, warn] = s.ghost, k = Math.floor(R.t * 6) / 6, q = way('low', s0 + v * k, -1.4); this.prop = { x: q.x, z: q.z, y: q.y, yaw: Math.atan2(q.tx, q.tz), kind: 0, col: [0.75, 0.75, 0.78], v: 0, brake: warn && Math.floor(R.t * 4) % 2 ? 1 : 0 }; }
  }
  /** 四十七格名單：亮著的一格一格熄掉 */
  names(s) {
    let e = this.gd; if (!s.list) { if (e) e.hidden = true; return; } if (!e) { e = this.gd = document.createElement('div'); e.className = 'gd'; e.innerHTML = Array.from({ length: 47 }, (_, i) => `<b>${String(i + 1).padStart(2, '0')}</b>`).join(''); this.el.append(e); } e.hidden = false; const R = this.run, n = Math.floor(s.list[0] + (s.list[1] - s.list[0]) * Math.min(1, R.t / (s.T * 0.8))), order = this.ord ||= Array.from({ length: 47 }, (_, i) => i).filter((i) => i !== 6).sort((a, b) => (a * 17) % 47 - (b * 17) % 47).concat(6); order.forEach((i, k) => e.children[i].classList.toggle('off', s.seven ? i === 6 : k < n)); // 七號最後；seven：只有七號被拿走
  }
  /** 按了任何鍵：第一次問、第二次才跳過，免得手滑錯過劇情 */
  nudge() { const R = this.run; if (!R || R.all < 0.6) return; if (R.hint > 0) return this.end(); R.hint = 2.5; this.el.classList.add('ask'); }
  /** 演完或跳過：沒講到的台詞補進對話紀錄 */
  end() { const R = this.run; if (!R) return; this.run = null; for (let i = R.said + 1; i < R.L.length; i++) this.o.log(...R.L[i]); if (R.w.who && R.face) [R.w.who.face, R.w.who.hyaw] = R.face; { const pl = this.o.pl; pl.hold = R.hold[0]; pl.speed = 0; if (!pl.foot) { pl.x = R.hold[1]; pl.z = R.hold[2]; pl.yaw = R.hold[3]; pl.y = R.hold[4]; pl.on = R.hold[5]; } } this.off = 0; if (this.gd) this.gd.hidden = true; this.prop = null; document.body.classList.remove('tape'); if (this.o.E.fx) this.o.E.fx.tidy = R.tidy; if (R.hour) this.o.hour(R.hour[1], true); if (R.rain != null) this.o.rain(R.rain); document.body.classList.remove('fly', 'scene'); this.el.classList.remove('say', 'ask'); this.o.cut(); R.done(); }
}
