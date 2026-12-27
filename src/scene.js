// 劇情演出：用遊戲裡現成的城市、車子和人物即時演，不是預錄影片，所以車款、塗裝、天氣都是玩家當下的樣子。
// 台詞寫在 story.js：{ scene: '名稱', lines: [...] }；這裡只管鏡頭。關掉演出或跳過時，台詞照樣留在對話紀錄，不會漏掉劇情。
import * as THREE from 'three';
import { CAST } from './story.js';

const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const split = (s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }, FADE = 0.4;
/** 車子旁邊的點：前後 f、左右 r（車的右手邊為正）、高度 y */
const beside = (c, f, r, y) => { const s = Math.sin(c.yaw), q = Math.cos(c.yaw); return [c.x + s * f - q * r, (c.y || 0) + y, c.z + q * f + s * r]; };

/**
 * 每個演出回傳一串鏡頭：{ d 秒數，或 line 第幾句, k 這句話的幾分之幾；p [起點, 終點]、at [注視點起, 終]、fov [起, 終]、roll、act 開始時做的事 }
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

export class Scene {
  /** o：{ E, on() 有沒有開、ctx() 回傳 w、log(who, text)、sfx(name)、cut() 換鏡頭時呼叫 } */
  constructor(o) {
    this.o = o; this.run = null; this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.f = 50; const e = this.el = document.createElement('div'); e.id = 'scn'; e.setAttribute('aria-live', 'polite'); e.innerHTML = '<i></i><p><b></b><span></span></p><em>再按一次跳過</em>'; document.body.append(e);
  }
  get on() { return !!this.run; }
  /** 開演；沒開演出或沒有這個名稱時回傳 false，由對話照常播 */
  play(name, lines, done) {
    if (!SCENES[name] || !this.o.on() || this.run) return false; const w = this.o.ctx(), L = lines.map(split), len = L.map(([, t]) => Math.max(2.6, 1.2 + t.length * 0.15)), shots = SCENES[name](w).map((s) => ({ ...s, T: s.d ?? len[s.line] * (s.k ?? 1) }));
    this.run = { shots, L, i: -1, t: 0, all: 0, total: shots.reduce((a, s) => a + s.T, 0), w, done, said: -1, face: w.who && [w.who.face, w.who.hyaw], hint: 0 }; document.body.classList.add('fly', 'scene'); this.say(null); this.step(0); return true;
  }
  say(l) { const [b, s] = [this.el.querySelector('b'), this.el.querySelector('span')]; this.el.classList.toggle('say', !!l); if (!l) return; const c = CAST[l[0]] || CAST.ye; b.textContent = c.name; b.style.color = c.col; s.textContent = l[1]; }
  /** 換到下一個鏡頭 */
  next() { const R = this.run; R.i++; R.t = 0; const s = R.shots[R.i]; if (!s) return this.end(); s.act?.(); this.o.cut(); if (s.line != null && s.line !== R.said) { R.said = s.line; const l = R.L[s.line]; this.say(l); this.o.log(...l); this.o.sfx('talk'); if (R.w.who) this.o.act?.(R.w.who, 'talk'); } else if (s.line == null) this.say(null); }
  step(dt) {
    const R = this.run; if (!R) return; if (R.i < 0) this.next(); R.t += dt; R.all += dt; if ((R.hint -= dt) <= 0) this.el.classList.remove('ask'); while (this.run && R.t >= R.shots[R.i].T) { const over = R.t - R.shots[R.i].T; this.next(); if (this.run) R.t = over; } if (!this.run) return;
    this.el.firstChild.style.opacity = Math.max(1 - R.all / FADE, 1 - (R.total - R.all) / FADE, 0).toFixed(3);
  }
  /** 鏡頭蓋掉原本的位置 */
  apply(C) {
    const R = this.run, s = R?.shots[R.i]; if (!s) return; const k = sm(R.t / s.T) * 0.5 + R.t / s.T * 0.5, mix = (a, o) => o.set(a[0][0] + (a[1][0] - a[0][0]) * k, a[0][1] + (a[1][1] - a[0][1]) * k, a[0][2] + (a[1][2] - a[0][2]) * k); mix(s.p, A); mix(s.at, B); C.position.copy(A); C.quaternion.setFromRotationMatrix(M.lookAt(A, B, UP)); if (s.roll) C.rotateZ(s.roll); C.fov = s.fov[0] + (s.fov[1] - s.fov[0]) * k;
  }
  /** 按了任何鍵：第一次問、第二次才跳過，免得手滑錯過劇情 */
  nudge() { const R = this.run; if (!R || R.all < 0.6) return; if (R.hint > 0) return this.end(); R.hint = 2.5; this.el.classList.add('ask'); }
  /** 演完或跳過：沒講到的台詞補進對話紀錄 */
  end() { const R = this.run; if (!R) return; this.run = null; for (let i = R.said + 1; i < R.L.length; i++) this.o.log(...R.L[i]); if (R.w.who && R.face) [R.w.who.face, R.w.who.hyaw] = R.face; document.body.classList.remove('fly', 'scene'); this.el.classList.remove('say', 'ask'); this.o.cut(); R.done(); }
}
