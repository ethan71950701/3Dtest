import * as THREE from 'three';
import { Engine, PRESETS } from './engine.js';
import { P, N, HALF, WATER_Z, halfW, rng, districtOf, DISTRICT_NAME, RAIL_Z } from './city.js';
import { Player, Traffic, Agent, Solids, pose, groundY } from './vehicles.js';
import { TYPES } from './carmesh.js';
import { Audio } from './audio.js';
import { Game } from './game.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const isTouch = matchMedia('(pointer:coarse)').matches; if (isTouch) document.body.classList.add('touch');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* 無痕模式 */ } } };
const LIVERY = [['警示黃', [1.0, 0.5, 0.0], [1.0, 0.3, 0.02]], ['緋紅', [0.62, 0.012, 0.035], [1, 0.05, 0.2]], ['鉻青', [0.05, 0.36, 0.4], [0.02, 0.9, 0.9]], ['啞黑', [0.012, 0.012, 0.015], [1, 0.02, 0.12]], ['珍珠白', [0.72, 0.72, 0.76], [0.6, 0.15, 1]]];
const VIEWS = ['最終畫面', '光追：漫射光', '光追：反射', '反照率', '法線'], CAMS = ['追車', '引擎蓋', '環繞', '電影'], WX = [['暴雨', 1, 1, 0.0078], ['雨後', 1, 0, 0.0058], ['乾燥', 0, 0, 0.004]];

let E, pl, tr, solids, auto = null, autoK = 0, time = 40, playing = false, camMode = 0, liv = 0, wx = 0, orbit = { x: 0.6, y: 0.22, d: 6.2, t: 9 }, last = 0, cinT = 0, cin = null, cut = true, paused = false, mapCv; const cam = { p: new THREE.Vector3(), l: new THREE.Vector3(), v: 0 };
const audio = new Audio(), keys = {}, touch = { steer: 0, g: 0, r: 0, h: 0, b: 0 };
let toastT; const toast = (s) => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1500); };

let game = null; // 任務、警方與升級（src/game.js）

// ---------- 啟動 ----------
async function boot() {
  try {
    E = new Engine($('gl')); const saved = store.get('nh-q'); E.setQuality(PRESETS[saved] ? saved : isTouch ? 'low' : 'medium');
    if (document.fonts) await Promise.race([Promise.all(['700 80px "Chakra Petch"', '900 80px "Noto Sans TC"'].map((f) => document.fonts.load(f, '霓虹 NEON'))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    await E.build((p, s) => { $('bar').firstChild.style.width = p * 100 + '%'; $('msg').textContent = s; });
  } catch (e) { console.error(e); $('msg').textContent = '無法啟動：' + e.message + '。請用較新的 Chrome、Edge、Firefox 或 Safari，並開啟硬體加速。'; $('bar').firstChild.style.background = 'var(--r)'; return; }
  solids = new Solids(E.city.solids); pl = new Player(solids); pl.onHit = (k) => audio.crash(k); tr = new Traffic(isTouch ? 26 : 44, solids); mapCv = drawMap(); setAuto(true, true);
  $('qual').insertAdjacentHTML('beforeend', Object.entries(PRESETS).map(([k, v]) => `<label><input type="radio" name="q" value="${k}" ${k === E.preset ? 'checked' : ''}>${v.name}</label>`).join('')); $('qual').addEventListener('change', (e) => quality(e.target.value));
  game = new Game({ pl, tr, solids, P, N, store }); game.onEvent = (type, d) => { if (d.text && type !== 'money') toast(d.text); };
  $('load').hidden = true; $('menu').hidden = false; $('go').onclick = start; $('gofs').onclick = () => { fullscreen(true); start(); }; tools(); requestAnimationFrame(loop); window.__nh = { E, pl, tr, api };
  window.__nh.game = E.game = game;
}
function start() { if (playing) return; playing = true; $('intro').classList.add('off'); setTimeout(() => { $('intro').hidden = true; }, 700); $('hud').hidden = $('tools').hidden = false; if (isTouch) $('touch').hidden = false; audio.start(); setAuto(false); camMode = 0; cut = true; cam.init = false; document.activeElement?.blur(); tools(); }
function quality(k) { E.setQuality(k); store.set('nh-q', k); slow = 0; fast = 0; tools(); }
function setAuto(on, first) {
  if (!on) { if (auto) { pl.vx = Math.sin(pl.yaw) * auto.v; pl.vz = Math.cos(pl.yaw) * auto.v; } auto = null; return; }
  const a = new Agent(rng((performance.now() | 0) + 3), 0); a.vmax = 17; a.axis = Math.abs(Math.cos(pl.yaw)) > 0.7 ? 0 : 1; const run = a.axis ? pl.x : pl.z, off = a.axis ? pl.z : pl.x; a.k = clamp(Math.round(off / P), -N, N); a.dir = (a.axis ? Math.sin(pl.yaw) : Math.cos(pl.yaw)) > 0 ? 1 : -1; a.i = clamp(a.dir > 0 ? Math.floor(run / P) : Math.ceil(run / P), a.dir > 0 ? -N : -N + 1, a.dir > 0 ? N - 1 : N); a.s = clamp((run - a.i * P) * a.dir, 1, P - 25); a.lane = a.laneX = halfW(a.k) > 10 ? 3 : 4; a.turn = null; a.v = clamp(pl.speed, 0, 17); a.choose(); a.update(); auto = a; autoK = first ? 1 : 0; }
const api = { loop: (t) => loop(t), setAuto, set: (o) => { if ('cam' in o) camMode = o.cam; if ('liv' in o) liv = o.liv; if ('wx' in o) weather(o.wx); if ('time' in o) time = o.time; if ('playing' in o) playing = o.playing; if ('orbit' in o) Object.assign(orbit, o.orbit, { t: 0 }); cut = true; cam.init = false; }, step: (dt, n) => { for (let i = 0; i < n; i++) sim(dt); }, draw: (dt) => draw(dt), freeCam: (p, l, f) => { freeCam = p ? { p, l, f } : null; } };
let freeCam = null;
const weather = (i) => { wx = i; const [, wet, rain, fog] = WX[i]; E.U.uWet.value = wet; E.U.uRain.value = rain; E.U.uFog.value = fog; };

// ---------- 全螢幕 ----------
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
async function fullscreen(on = !fsEl()) { // 必須由點擊或按鍵觸發；iPhone 的 Safari 與部分內嵌視窗不允許
  const d = document, r = d.documentElement;
  try { if (on) { const f = r.requestFullscreen || r.webkitRequestFullscreen; if (!f) throw new Error('unsupported'); await f.call(r, { navigationUI: 'hide' }); if (isTouch) await screen.orientation?.lock?.('landscape').catch(() => {}); } else await (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
  catch { toast(isTouch ? '這個瀏覽器不支援全螢幕' : '這裡不允許全螢幕，請改按 F11'); }
}

// ---------- 控制 ----------
const ACT = {
  t: () => { E.rt = !E.rt; E.reset = 1; toast(E.rt ? '光線追蹤：開' : '光線追蹤：關'); }, c: () => { camMode = (camMode + 1) % 4; cut = true; cam.init = false; orbit.t = 9; toast('視角：' + CAMS[camMode]); }, f: () => { setAuto(!auto); toast(auto ? '自動駕駛：開' : '自動駕駛：關'); }, v: () => { E.view = (E.view + 1) % 5; toast(VIEWS[E.view]); },
  r: () => { weather((wx + 1) % 3); toast('天氣：' + WX[wx][0]); }, p: () => { liv = (liv + 1) % LIVERY.length; toast('塗裝：' + LIVERY[liv][0]); }, q: () => { const k = Object.keys(PRESETS); quality(k[(k.indexOf(E.preset) + 1) % 4]); toast('光追品質：' + E.q.name); }, m: () => { audio.music = !audio.music; toast(audio.music ? '音樂：開' : '音樂：關'); }, h: () => { $('hud').hidden = !$('hud').hidden; $('tools').style.visibility = $('hud').hidden ? 'hidden' : ''; },
  g: () => { fullscreen(); },
  x: () => { auto = null; const a = Math.abs(Math.cos(pl.yaw)) > 0.7 ? 0 : 1, k = clamp(Math.round((a ? pl.z : pl.x) / P), -N, N); if (a) { pl.z = k * P + 3; pl.yaw = Math.PI / 2; } else { pl.x = k * P - 3; pl.yaw = 0; } pl.vx = pl.vz = 0; cut = true; cam.init = false; },
};
ACT.e = () => { if (game?.interact() && auto) setAuto(false); };
const BTN = [['t', '光追', () => (E.rt ? '開' : '關')], ['q', '品質', () => E.q.name], ['c', '視角', () => CAMS[camMode]], ['r', '天氣', () => WX[wx][0]], ['p', '塗裝', () => LIVERY[liv][0]], ['v', '光追分層', () => (E.view ? VIEWS[E.view].replace('光追：', '') : '關')], ['f', '自動駕駛', () => (auto ? '開' : '關')], ['m', '音樂', () => (audio.music ? '開' : '關')]];
let open = false;
function panel(v) { open = v; $('tools').classList.toggle('open', open); $('gear2').setAttribute('aria-expanded', open); }
function tools() { const list = isTouch ? BTN.slice(0, 7).concat([BTN[7]]) : BTN; $('list').innerHTML = list.map(([k, n, f]) => `<button data-k="${k}"><kbd>${k.toUpperCase()}</kbd>${n}<b>${f()}</b></button>`).join(''); }
$('fs').onclick = () => { fullscreen(); $('fs').blur(); };
$('gear2').onclick = () => { panel(!open); $('gear2').blur(); };
$('list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ACT[b.dataset.k](); tools(); b.blur(); } });
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (playing && (k === 'tab' || k === 'escape')) { e.preventDefault(); if (!e.repeat) panel(k === 'tab' ? !open : false); return; } if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && playing) e.preventDefault(); if (!playing) { if (k === 'enter' && !$('menu').hidden) start(); return; } if (auto && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { setAuto(false); toast('手動接管'); tools(); } keys[k] = true; if (!e.repeat && ACT[k]) { ACT[k](); tools(); } });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => { paused = document.hidden; audio.mute(paused); last = 0; });
const drag = {}; $('gl').addEventListener('pointerdown', (e) => { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; }); addEventListener('pointermove', (e) => { if (drag.id !== e.pointerId) return; orbit.x -= (e.clientX - drag.x) * 0.006; orbit.y = clamp(orbit.y + (e.clientY - drag.y) * 0.004, -0.05, 1.3); drag.x = e.clientX; drag.y = e.clientY; orbit.t = 0; }); addEventListener('pointerup', (e) => { if (drag.id === e.pointerId) drag.id = null; }); addEventListener('wheel', (e) => { orbit.d = clamp(orbit.d * (1 + e.deltaY * 0.001), 3.4, 26); }, { passive: true });
for (const [id, k] of [['tg', 'g'], ['tr', 'r'], ['th', 'h'], ['tb', 'b']]) { const b = $(id), s = (v) => (e) => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', !!v); if (v && auto) { setAuto(false); tools(); } }; b.addEventListener('pointerdown', s(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, s(0)); }
{ const p = $('pad'), i = p.firstChild; const mv = (e) => { const r = p.getBoundingClientRect(), v = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); touch.steer = -v; i.style.transform = `translateX(${v * 60}px)`; }; p.addEventListener('pointerdown', (e) => { p.setPointerCapture(e.pointerId); mv(e); if (auto) { setAuto(false); tools(); } }); p.addEventListener('pointermove', (e) => { if (p.hasPointerCapture(e.pointerId)) mv(e); }); for (const n of ['pointerup', 'pointercancel']) p.addEventListener(n, () => { touch.steer = 0; i.style.transform = ''; }); }
function input() { // 轉向為正 = 左轉（yaw 增加）
  let st = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0) + touch.steer, th = (keys.w || keys.arrowup || touch.g || touch.b ? 1 : 0) - (keys.s || keys.arrowdown || touch.r ? 1 : 0), hand = keys[' '] || touch.h, boost = keys.shift || touch.b;
  const gp = navigator.getGamepads?.().find?.((g) => g && g.connected); if (gp) { const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.12) st -= ax; th += (gp.buttons[7]?.value || 0) - (gp.buttons[6]?.value || 0); hand ||= gp.buttons[0]?.pressed; boost ||= gp.buttons[2]?.pressed; if (auto && playing && Math.abs(th) > 0.3) setAuto(false); }
  return { steer: clamp(st, -1, 1), throttle: clamp(th, -1, 1), hand, boost, wet: E.U.uWet.value };
}

// ---------- 模擬 ----------
function sim(dt) {
  time += dt;
  if (auto) { auto.step(dt, time, tr.cars, null, !playing); autoK = Math.min(1, autoK + dt * 0.8); const k = autoK * autoK * (3 - 2 * autoK), ox = pl.x, oz = pl.z, oy = pl.yaw; pl.x = lerp(pl.x, auto.x, k); pl.z = lerp(pl.z, auto.z, k); pl.yaw = angLerp(pl.yaw, auto.yaw, Math.min(1, k * dt * 14)); if (cut && autoK === 1) pl.yaw = auto.yaw; pl.vx = (pl.x - ox) / dt; pl.vz = (pl.z - oz) / dt; pl.speed = auto.v; pl.steer = clamp(Math.atan2(Math.sin(pl.yaw - oy), Math.cos(pl.yaw - oy)) / dt * 2.8 / Math.max(auto.v, 3), -0.5, 0.5); pl.y = groundY(pl.x, pl.z); pl.pitch *= 0.95; pl.roll *= 0.95; pl.slip = 0; pl.brake = auto.brake; pl.throttle = 0.4; pl.rpm = 0.3 + (pl.speed / 17) * 0.25; pl.gear = 2; pl.boosting = 0; pl.hit = 0; pl.spin += pl.speed / 0.37 * dt; }
  else { const n = Math.max(1, Math.ceil(dt / 0.009)), inp = input(); for (let i = 0; i < n; i++) pl.step(dt / n, inp); tr.collide(pl); }
  tr.step(dt, time, pl);
  if (playing) game?.update(dt, time);
  E.fx?.update(dt, time, { pl, tr, game: playing ? game : null });
}
// 實例表：前 uRtN 列會進入光追場景
const COP = TYPES.findIndex((t) => t.name === 'police'), HL = { 1: 2.45, 2: 2.9, 5: 2.55, 6: 3.75 }; // 車頭燈位置
const cullM = new THREE.Matrix4(), cullV = new THREE.Matrix4(), cullF = new THREE.Frustum(), cullS = new THREE.Sphere(), prev = new Map(), tmp = new Float32Array(12);
function instances() {
  const d = E.instData, U = E.U, cx = E.cam.position.x, cz = E.cam.position.z, items = []; const L = LIVERY[liv];
  items.push({ k: 'pl', t: 0, x: pl.x, y: pl.y, z: pl.z, yaw: pl.yaw, pitch: pl.pitch, roll: pl.roll, col: L[1], brake: pl.brake, d: -1, fresh: cut });
  const add = (c, i, pre) => { const x = c.x + (c.ox || 0), z = c.z + (c.oz || 0), dd = Math.hypot(x - cx, z - cz); if (dd > 330) { prev.delete(pre + i); return; } items.push({ k: pre + i, t: c.kind, x, y: c.y ?? groundY(x, z), z, yaw: c.yaw + (c.oy || 0), pitch: 0, roll: c.roll || 0, col: c.col, brake: (c.brake || 0) + (c.siren ? 10 : 0), d: dd + (c.kind === 3 ? 25 : 0), fresh: c.fresh }); c.fresh = false; };
  tr.cars.forEach((c, i) => add(c, i, 'c')); tr.parked.forEach((c, i) => add(c, i, 'p')); const cops = (playing && game?.cops) || []; if (playing) game?.rivals.forEach((c, i) => add(c, i, 'v')); cops.forEach((c, i) => { c.kind ??= COP; c.col ??= [0.012, 0.014, 0.02]; add(c, c.id ?? i, 'k'); }); tr.avs.forEach((c, i) => add(c, i, 'a')); if (Math.abs(cz - RAIL_Z) < 300) tr.train().forEach((c, i) => items.push({ k: 't' + i, t: 4, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, roll: 0, col: [0.02, 0.8, 0.95], brake: 0, d: Math.hypot(c.x - cx, c.z - cz) - 10, fresh: tr.trainFresh && i === 2 })); tr.trainFresh = false;
  items.sort((a, b) => a.d - b.d); const M = E.carMesh, WH = TYPES.length, cnt = new Array(WH + 1).fill(0); let row = 0, rtN = 0; const put = (m, pm, col, t, br, ex) => { const o = row * 32; d.set(m, o); d.set(pm, o + 12); d[o + 24] = col[0]; d[o + 25] = col[1]; d[o + 26] = col[2]; d[o + 27] = t; d[o + 28] = br; d[o + 29] = ex; return row++; };
  const wheels = [], VP = cullM.multiplyMatrices(E.cam.projectionMatrix, cullV.copy(E.cam.matrixWorld).invert()), F = cullF.setFromProjectionMatrix(VP); let seen;
  for (const it of items) { pose(tmp, it.x, it.y, it.z, it.yaw, it.pitch, it.roll); let pv = prev.get(it.k); if (!pv || it.fresh || Math.abs(pv[3] - tmp[3]) + Math.abs(pv[11] - tmp[11]) > 12) { pv = Float32Array.from(tmp); prev.set(it.k, pv); } const R = E.cars.meta[it.t][2]; if (rtN < E.q.cars && it.d < 130) U.uCarS.value[rtN++].set(it.x, it.y + 0.7, it.z, R); cullS.center.set(it.x, it.y + 0.7, it.z); cullS.radius = R + 1.5; seen = F.intersectsSphere(cullS); const r = put(tmp, pv, it.col, it.t, it.brake, it.t === 0 ? 1 : 0); if (seen) M[it.t].id.array[cnt[it.t]++] = r; if (seen && TYPES[it.t].r && it.d < 120) wheels.push([it, Float32Array.from(tmp), Float32Array.from(pv)]); pv.set(tmp); }
  // 光追排序依賴前 rtN 列為最近的車；輪子接在後面
  const w = new Float32Array(12); for (const [it, m, pm] of wheels) { const T = TYPES[it.t], s = T.r / 0.37; const nw = 4 + (T.ax ? T.ax.length * 2 : 0); for (let q = 0; q < nw; q++) { if (row >= 639 || cnt[WH] >= 480) break; const lx = (q & 1 ? 1 : -1) * T.tx, lz = q < 2 ? T.wf : q < 4 ? T.wr : T.ax[(q - 4) >> 1], sp = it.t === 0 ? pl.spin : it.brake < 0 ? 0 : (it.x + it.z) / T.r, st = it.t === 0 && q < 2 ? pl.steer : 0; const mk = (B) => { const a = Math.cos(st), b = Math.sin(st), c = Math.cos(sp), e = Math.sin(sp), R = [a * s, b * e * s, b * c * s, 0, c * s, -e * s, -b * s, a * e * s, a * c * s], o = [lx, T.r - it.y * 0, lz]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) w[i * 4 + j] = B[i * 4] * R[j] + B[i * 4 + 1] * R[3 + j] + B[i * 4 + 2] * R[6 + j]; w[i * 4 + 3] = B[i * 4] * o[0] + B[i * 4 + 1] * o[1] + B[i * 4 + 2] * o[2] + B[i * 4 + 3]; } return w; }; const cur = Float32Array.from(mk(m)), old = Float32Array.from(mk(pm)); M[WH].id.array[cnt[WH]++] = put(cur, old, [0.1, 0.1, 0.1], 0, 0, it.t === 0 ? 1 : 0); } }
  M.forEach((m, i) => { m.g.instanceCount = cnt[i]; m.m.visible = cnt[i] > 0; m.id.needsUpdate = true; }); E.instTex.needsUpdate = true; U.uRtN.value = rtN;
  // 車頭燈：玩家 + 最近的車流
  let n = 0; const spot = (x, y, z, yaw, off, pw, pitch = 0) => { const s = Math.sin(yaw), c = Math.cos(yaw); U.uSpP.value[n].set(x + s * off, y + 0.62, z + c * off, pw); const dy = -0.055 - pitch; U.uSpD.value[n].set(s, dy, c, 0.86).normalize(); const q = Math.hypot(s, dy, c); U.uSpD.value[n].set(s / q, dy / q, c / q, 0.87); n++; }; spot(pl.x, pl.y, pl.z, pl.yaw, 2.5, 230, pl.pitch); for (const it of items) { if (n >= 5 || it.d > 90) break; if (HL[it.t] && it.brake >= 0) spot(it.x, it.y, it.z, it.yaw, HL[it.t], 70); } U.uSpN.value = n; U.uUnder.value.set(pl.x, 0.2, pl.z, 1); U.uUnderC.value.set(...L[2], 0.9);
  { const near = cops.filter((c) => c.siren).map((c) => [Math.hypot(c.x - cx, c.z - cz), c]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 2; i++) { const c = near[i]?.[1], w = 0.5 + 0.5 * Math.sin(time * 9.4248), r = w * w, b = (1 - w) ** 2; if (c) U.uSir.value[i].set(c.x, (c.y ?? 0) + 1.9, c.z, 1); U.uSirC.value[i].set(0.05 + r, 0.03 + b * 0.16, 0.05 + b, c && near[i][0] < 120 ? 34 : 0); } }
}

// ---------- 攝影機 ----------
function shot() { // 電影鏡頭：路邊、低角度、空拍、側拍
  const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), k = Math.floor(Math.random() * 5), sd = Math.random() < 0.5 ? 1 : -1; const kinds = [() => ({ t: 'fix', p: [pl.x + s * 34 + c * sd * 5.2, 1.1, pl.z + c * 34 - s * sd * 5.2], f: 38 }), () => ({ t: 'rel', a: [sd * 2.3, 0.75, 5.4], b: [sd * 1.2, 1.0, 6.4], l: [0, 0.75, 0], f: 48 }), () => ({ t: 'rel', a: [sd * 0.5, 1.9, -8.5], b: [0, 1.3, -6.4], l: [0, 1.6, 12], f: 58 }), () => ({ t: 'rel', a: [sd * 4.2, 0.55, -1.5], b: [sd * 3.6, 0.7, 2.6], l: [0, 0.65, 0.2], f: 44 }), () => ({ t: 'rel', a: [sd * 2, 11, -19], b: [0, 6, -12], l: [0, 6, 22], f: 62 })]; cin = kinds[k](); cinT = 0; cin.len = cin.t === 'fix' ? 4.2 : 6.5; cut = true; }
function camera(dt) {
  const C = E.cam, s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), sp = Math.abs(pl.speed), mode = playing ? camMode : 3; orbit.t += dt; const rel = (a) => [pl.x + c * a[0] + s * a[2], pl.y + a[1], pl.z - s * a[0] + c * a[2]];
  if (freeCam) { C.position.set(...freeCam.p); C.fov = freeCam.f || 60; C.up.set(0, 1, 0); C.lookAt(...freeCam.l); return; }
  if (mode === 3) { cinT += dt; if (!cin || cinT > cin.len) shot(); const k = cinT / cin.len; if (cin.t === 'fix') { C.position.set(...cin.p); C.lookAt(pl.x, 0.8, pl.z); } else { const a = cin.a.map((v, i) => lerp(v, cin.b[i], k)); C.position.set(...rel(a)); C.lookAt(...rel(cin.l)); } C.fov = cin.f; clip(C.position); return; }
  if (mode === 1) { C.position.set(...rel([0, 1.06, 0.62])); C.up.set(-Math.sin(pl.roll) * c, 1, Math.sin(pl.roll) * s); C.lookAt(...rel([0, 1.0 - pl.pitch * 8, 12])); C.up.set(0, 1, 0); C.fov = 70 + sp * 0.22; return shake(C, sp); }
  if (mode === 2 || orbit.t < 2.2) { const a = pl.yaw + Math.PI + orbit.x, e = orbit.y, d = orbit.d; C.position.set(pl.x + Math.sin(a) * Math.cos(e) * d, Math.max(0.35, pl.y + 0.8 + Math.sin(e) * d), pl.z + Math.cos(a) * Math.cos(e) * d); clip(C.position); C.lookAt(pl.x, pl.y + 0.85, pl.z); C.fov = 52; cam.init = false; return; }
  // 追車：朝向跟隨速度方向，甩尾時看得到側面
  const vd = sp > 4 && pl.speed > 0 ? Math.atan2(pl.vx, pl.vz) : pl.yaw, tgt = angLerp(pl.yaw, vd, 0.55); if (!cam.init) { cam.a = tgt; cam.d = 6; cam.init = true; cam.f = 62; } cam.a = angLerp(cam.a, tgt, 1 - Math.exp(-dt * 5.5)); cam.d = lerp(cam.d, 5.7 + sp * 0.012 + pl.boosting * 0.9, 1 - Math.exp(-dt * 4)); cam.f = lerp(cam.f, 60 + sp * 0.3 + pl.boosting * 9, 1 - Math.exp(-dt * 4)); const ca = Math.sin(cam.a), cc = Math.cos(cam.a); C.position.set(pl.x - ca * cam.d, pl.y + 1.72, pl.z - cc * cam.d); clip(C.position); C.lookAt(pl.x + ca * 5, pl.y + 1.18, pl.z + cc * 5); C.fov = cam.f; shake(C, sp);
}
const clip = (p) => { const h = solids.push(p.x, p.z, 0.5); if (h && p.y < 40) { p.x = h.x; p.z = h.z; } };
const shake = (C, sp) => { const a = sp * sp * 2.2e-6 + pl.hit * 0.07 + pl.boosting * 0.004; C.position.x += Math.sin(time * 61) * a; C.position.y += Math.sin(time * 73 + 1) * a; };

// ---------- HUD ----------
function drawMap() { const S = HALF * 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.translate(S / 2, S / 2); g.fillStyle = 'rgba(255,51,80,.16)'; g.fillRect(-S / 2, WATER_Z, S, S / 2 - WATER_Z); g.fillStyle = 'rgba(37,120,240,.22)'; g.fillRect(-S / 2, -S / 2, S, S / 2 + WATER_Z); for (const s of E.city.solids) { if (s.hx < 1) continue; g.fillStyle = 'rgba(90,18,34,.92)'; g.strokeStyle = 'rgba(255,51,80,.75)'; g.lineWidth = 2; g.fillRect(s.x - s.hx, s.z - s.hz, s.hx * 2, s.hz * 2); g.strokeRect(s.x - s.hx, s.z - s.hz, s.hx * 2, s.hz * 2); } g.strokeStyle = 'rgba(37,230,240,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-HALF, RAIL_Z); g.lineTo(HALF, RAIL_Z); g.stroke(); g.strokeStyle = '#25e6f0'; g.beginPath(); g.arc(60, 60, 13, 0, 7); g.stroke(); return c; }
let hudT = 0, fps = 0, dist = '';
function hud(dt) {
  fps = lerp(fps, 1 / Math.max(dt, 1e-3), 0.06); $('num').textContent = Math.round(Math.abs(pl.speed) * 3.6); $('rpm').style.clipPath = `inset(0 ${100 - pl.rpm * 100}% 0 0)`; $('nos').firstChild.style.width = pl.boost * 100 + '%'; $('gear').textContent = pl.speed < -0.5 ? 'R' : pl.gear; hudT += dt; if (hudT < 0.05) return; hudT = 0;
  const d = districtOf(pl.x, pl.z); if (d !== dist) { dist = d; [$('pz').textContent, $('pe').textContent] = DISTRICT_NAME[d]; $('place').classList.remove('show'); void $('place').offsetWidth; $('place').classList.add('show'); } if (open) $('tag').textContent = `${Math.round(fps)} FPS${E.tq?.ms ? `（顯卡 ${E.tq.ms.toFixed(1)} ms）` : ''}\n輸出 ${E.ow}×${E.oh}\n渲染 ${E.w}×${E.h}\n光追 ${E.rw}×${E.rh}`;
  const g = $('mm').getContext('2d'), z = 1.55; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 360); g.translate(180, 216); g.scale(z, z); g.rotate(pl.yaw + Math.PI); g.translate(-pl.x, -pl.z); g.drawImage(mapCv, -HALF, -HALF); g.fillStyle = '#ffd9df'; for (const c of tr.cars) if (Math.hypot(c.x - pl.x, c.z - pl.z) < 170) { g.beginPath(); g.arc(c.x, c.z, 2.4, 0, 7); g.fill(); } g.setTransform(1, 0, 0, 1, 180, 216); g.fillStyle = '#fcee0a'; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.fill();
}

// ---------- 主迴圈與動態解析度 ----------
// 有顯卡計時就看顯卡耗時（60Hz 螢幕的幀間隔永遠 ≥16.7ms，看不出有沒有餘裕）；沒有就看幀間隔並試探性調高，失敗則加長等待
let slow = 0, fast = 0, warm = 0, need = 5, since = 99, tqN = 0; const acc = [], accG = [];
function adapt(ms, tq = E.tq) {
  if (++warm < 30 || ms > 400) return; acc.push(ms); if (tq?.n && tq.n !== tqN) { tqN = tq.n; accG.push(tq.ms); }
  if (acc.length < (ms > 45 ? 8 : 24)) return; const med = (l) => l.sort((x, y) => x - y)[l.length >> 1], m = med(acc), g = accG.length ? med(accG) : 0; acc.length = accG.length = 0; since++;
  const busy = m > 21.5 && (!g || g > 17), idle = g ? g < 11 && m < 25 : m < 18, set = (v) => { E.dyn = clamp(Math.round(v * 100) / 100, 0.45, 1); slow = fast = 0; warm = 10; };
  if (busy) { fast = 0; if (++slow >= 2 && E.dyn > 0.45) { if (since < 8) need = Math.min(60, need * 2); const over = (g || m) / 16.7; set(E.dyn - (over > 2 ? 0.25 : over > 1.5 ? 0.15 : 0.1)); since = 99; } }
  else if (idle) { slow = 0; if (++fast >= (g ? need : need * 2) && E.dyn < 1) { set(E.dyn + 0.1); since = 0; } } else slow = fast = 0;
}
api.adapt = adapt;
function draw(dt) { E.resize(innerWidth, innerHeight, devicePixelRatio || 1); const c0 = cut; camera(dt); E.cam.updateProjectionMatrix(); E.cam.updateMatrixWorld(); instances(); E.U.uSpeed.value = playing && camMode < 2 ? pl.boosting : 0; E.U.uHit.value = pl.hit; E.render({ time, dt, cut: c0 || cut }); cut = false; }
function loop(t) { requestAnimationFrame(loop); if (paused || api.manual) return; const raw = last ? t - last : 16; last = t; const dt = clamp(raw / 1000, 0.001, 0.05); sim(dt); draw(dt); if (playing) { hud(raw / 1000); audio.update(pl, E.U.uRain.value, !auto); } adapt(raw); }
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); paused = true; toast('顯示卡中斷了連線，請重新整理頁面並改用較低品質'); $('toast').style.opacity = 1; });
boot();
