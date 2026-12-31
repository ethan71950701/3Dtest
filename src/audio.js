// 全部聲音即時合成，沒有任何音檔：引擎、天候、輪胎、碰撞、警笛、介面音效，以及四個生成式電台（皆為原創曲式）。
// 訊號流：電台群組 → music ┐
//         音效 / 引擎 / 天候 → sfx ┴→ master（使用者音量）→ gate（暫停淡出）→ 壓縮 → 軟限幅 → 輸出
const hz = (m) => 440 * 2 ** ((m - 69) / 12), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (a, n) => a[Math.floor(hash(n) * a.length)];
const LOOK = 0.7; // 預先排程的秒數：畫面掉到兩三幀時音樂也不會斷

// ---------- 電台 ----------
// step(a, G, n, t, st)：a = Audio, G = 目前電台的輸出群組, n = 第幾個十六分音符, t = 時間, st = 一步的秒數
const PENTA = [0, 3, 5, 7, 10], deg = (d) => PENTA[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);

const NIGHT = { // 暗黑合成波：滾動低音、側鏈抽吸、寬鋸齒主旋律
  bpm: 100, gain: 0.92, delay: 3, fb: 0.38,
  prog: [[33, 33, 29, 31], [33, 36, 31, 29], [29, 31, 33, 28]],
  lead: [[[0, 7, 6], [6, 8, 2], [8, 10, 8], [18, 8, 4], [22, 7, 2], [24, 5, 8]], [[0, 10, 4], [4, 12, 4], [8, 8, 8], [16, 7, 4], [20, 8, 4], [24, 3, 8]], [[4, 5, 4], [8, 7, 4], [12, 8, 4], [16, 10, 12], [28, 7, 4]]],
  step(a, G, n, t, st) {
    const bar = n >> 4, k = n & 15, sec = [1, 2, 3, 4, 2][(bar >> 3) % 5], cyc = Math.floor(bar / 40), root = this.prog[(bar >> 3) % 3][(bar >> 1) & 3], last = (bar & 7) === 7;
    if (sec !== 3) { if (k % 4 === 0) a.kick(G, t, 0.8, 46); if (k === 4 || k === 12) { a.hit(G, t, { type: 'bandpass', f: 1700, q: 0.6, g: 0.42, len: 0.24, rev: 0.35 }); a.tone(G, t, 190, 0.12, { type: 'triangle', g: 0.24, to: 120 }); } a.hit(G, t, { f: 8500, g: k % 4 === 2 ? 0.12 : 0.04, len: k % 4 === 2 ? 0.09 : 0.03 }); if (last && k > 11) a.tone(G, t, 210 - (k - 12) * 34, 0.2, { type: 'triangle', g: 0.4, to: 60, pan: (k - 13.5) * 0.3 }); }
    if (k % 4) a.tone(G, t, hz(root + (k === 15 && bar & 1 ? 12 : 0)), st * 0.95, { type: 'sawtooth', g: 0.34, cut: 460 + 380 * Math.sin(n * 0.024) ** 2 + (sec === 3 ? 500 : 0), q: 4, duck: 1 });
    if (k === 0 && !(bar & 1)) for (const [i, iv] of [0, 7, 12, 15, 19].entries()) a.tone(G, t, hz(root + 24 + (iv === 15 && root !== 33 && root !== 28 ? 16 : iv)), 32 * st, { type: 'sawtooth', shape: 'pad', atk: 0.5, rel: 0.7, g: 0.05, det: (i - 2) * 5, cut: sec === 3 ? 1900 : 1050, pan: (i - 2) * 0.35, rev: 0.4, duck: 1 });
    if (sec > 1 && k % 2 === 0) a.tone(G, t, hz(root + 36 + [0, 7, 12, 15, 19, 12, 7, 3][((k >> 1) + bar * 3 + cyc) & 7]), st * 1.6, { type: 'square', g: 0.055, cut: 2600, send: 0.5, pan: k & 2 ? 0.45 : -0.45 });
    if (sec === 4 || sec === 2) for (const [s, d, l] of this.lead[((bar >> 1) + cyc) % 3]) if (s === (n & 31)) for (const e of [-7, 7]) a.tone(G, t, hz(57 + d), l * st, { type: 'sawtooth', shape: 'pad', atk: 0.02, rel: 0.12, g: 0.085, det: e, cut: 3000, from: 0.94, glide: 0.06, vib: l > 5 ? 0.006 : 0, send: 0.35, rev: 0.25, pan: e * 0.03 });
  },
};

const RAIN = { // 低傳真雨夜：九和弦電鋼琴、搖擺鼓、黑膠炒豆聲
  bpm: 74, gain: 1.75, delay: 3, fb: 0.3, swing: 0.24,
  prog: [[[38, 53, 57, 60, 64], [43, 53, 59, 64, 69], [36, 52, 55, 59, 62], [45, 55, 60, 64, 67]], [[41, 52, 57, 60, 67], [40, 50, 56, 59, 67], [45, 52, 55, 59, 60], [43, 53, 58, 62, 69]]],
  step(a, G, n, t, st) {
    const bar = n >> 4, k = n & 15, s8 = bar >> 3, sec = s8 % 4, C = this.prog[sec === 2 ? 1 : 0][bar & 3], ep = (m, l, g, p) => a.tone(G, t, hz(m), l, { type: 'sine', g, fm: [2, 0.9, 0.35], atk: 0.012, pan: p, rev: 0.3, send: 0.12, cut: 2400 });
    if (k === 0 || (k === 10 && hash(bar) > 0.35)) C.slice(1).forEach((m, i) => ep(m, k ? 1.2 : 2.6, 0.12, (i - 1.5) * 0.3));
    if (k === 0 || k === 7 || (k === 11 && bar & 1)) a.tone(G, t, hz(C[0] + (k === 11 ? 7 : 0)), st * (k ? 3 : 6), { type: 'triangle', g: 0.34, cut: 420, atk: 0.02 });
    if (sec !== 3) { if (k === 0 || k === 10 || (k === 7 && hash(bar * 3) > 0.6)) a.kick(G, t, 0.5, 48, 0.16); if (k === 4 || k === 12) a.hit(G, t, { type: 'bandpass', f: 1250, q: 0.8, g: 0.2, len: 0.16, rev: 0.25 }); if (k % 2 === 0) a.hit(G, t, { type: 'bandpass', f: 7000, q: 0.9, g: 0.045 + 0.03 * hash(n), len: 0.045, pan: 0.25 }); }
    const m = hash(n * 1.7 + s8 * 13); if (sec > 0 && k % 2 === 0 && m > 0.66) ep(69 + deg(Math.floor(hash(n * 3.1 + s8) * 6)), 1.5, 0.13, 0.3 * Math.sin(n));
    if (hash(n * 9.7) > 0.55) a.hit(G, t + hash(n) * st, { type: 'bandpass', f: 2500 + 3500 * hash(n * 5), q: 2, g: 0.05 * hash(n * 2), len: 0.012, pan: hash(n * 4) * 1.6 - 0.8 });
    if (k === 0 && bar % 4 === 0) for (const e of [-5, 6]) a.tone(G, t, hz(C[0] + 36), 64 * st, { type: 'triangle', shape: 'pad', atk: 3, rel: 4, g: 0.035, det: e, cut: 900, rev: 0.7, pan: e * 0.1 });
  },
};

const RUST = { // 工業鐵克諾：四拍重擊、低頻滾動、酸性線條、金屬打點
  bpm: 131, gain: 0.8, delay: 3, fb: 0.45,
  acid: [[0, 0, 12, 0, 3, 0, 0, 10, 0, 12, 0, 1, 0, 0, 15, 3], [0, 12, 0, 0, 1, 0, 13, 0, 0, 7, 0, 0, 6, 0, 0, 12], [0, 0, 0, 3, 0, 0, 5, 0, 0, 12, 0, 6, 0, 3, 0, 0]],
  step(a, G, n, t, st) {
    const bar = n >> 4, k = n & 15, sec = [0, 1, 2, 3, 2][(bar >> 3) % 5], r = 28 + ((bar >> 3) % 3 === 2 ? 1 : 0), brk = sec === 3, L = 0.5 - 0.5 * Math.cos(n / 128 * Math.PI);
    if (!brk || (bar & 7) > 6 && k > 7) { if (k % 4 === 0) { a.kick(G, t, 0.95, 44, 0.24, 210); a.hit(G, t, { type: 'bandpass', f: 3200, q: 0.7, g: 0.1, len: 0.012 }); } else a.tone(G, t, hz(r), st * 0.95, { type: 'triangle', g: 0.3, cut: 190, duck: 1 }); }
    if (!brk) { if (k % 4 === 2) a.hit(G, t, { f: 7200, g: 0.17, len: 0.07 }); if (sec > 0 && (k === 4 || k === 12)) a.hit(G, t, { type: 'bandpass', f: 1500, q: 1.1, g: 0.3, len: 0.17, rev: 0.25 }); if (sec > 1) a.hit(G, t, { f: 10500, g: 0.035 + 0.03 * (k & 1), len: 0.025, pan: k & 1 ? 0.5 : -0.5 }); }
    const met = hash((n % 32) * 2.3 + (bar >> 3)); if (met > 0.8) a.tone(G, t, 320 + 900 * hash(n % 32), 0.13, { type: 'square', fm: [1.414, 3.2, 0.1], g: 0.075, send: 0.5, rev: 0.2, pan: met > 0.9 ? 0.6 : -0.6 });
    if (sec > 0) { const p = this.acid[(bar >> 3) % 3], i = p[k]; if (i || k % 3 === 0) a.tone(G, t, hz(r + 12 + i), st * (i > 9 ? 1.5 : 0.9), { type: 'sawtooth', g: 0.14, cut: 380 + 2300 * L * (i > 9 ? 1.2 : 0.8), q: 13, send: 0.18, duck: 1 }); }
    if (k === 0 && bar % 4 === 2) for (const [j, iv] of [0, 3, 7].entries()) a.tone(G, t, hz(r + 24 + iv), st * 3, { type: 'sawtooth', g: 0.09, cut: 1500, send: 0.6, rev: 0.4, pan: j * 0.5 - 0.5 });
    if (brk && k === 0 && (bar & 7) === 0) for (const e of [-9, 0, 9]) a.tone(G, t, hz(r + 12), 112 * st, { type: 'sawtooth', shape: 'pad', atk: 1.5, rel: 1.5, g: 0.09, det: e, cut: 260, cutTo: 2600, rev: 0.5, pan: e * 0.07 });
    if (brk && k === 0 && (bar & 7) === 4) a.hit(G, t, { type: 'bandpass', f: 500, f2: 7000, q: 1.4, g: 0.16, len: 64 * st, rise: true, rev: 0.3 });
  },
};

const LANTERN = { // 紅燈籠：五聲音階撥弦、笛聲主旋律、明亮的合成器流行節奏
  bpm: 108, gain: 0.96, delay: 3, fb: 0.34,
  prog: [[45, 41, 48, 43], [41, 43, 40, 45], [45, 48, 41, 43]],
  lead: [[[0, 2, 6], [6, 3, 2], [8, 4, 6], [14, 3, 2], [16, 2, 4], [20, 1, 4], [24, 0, 8]], [[0, 5, 4], [4, 4, 4], [8, 3, 6], [14, 2, 2], [16, 3, 4], [20, 4, 2], [22, 3, 2], [24, 2, 8]], [[0, 0, 2], [2, 1, 2], [4, 2, 4], [8, 4, 8], [18, 5, 4], [22, 4, 2], [24, 3, 8]], [[4, 5, 4], [8, 7, 4], [12, 6, 4], [16, 5, 6], [22, 4, 2], [24, 5, 8]]],
  step(a, G, n, t, st) {
    const bar = n >> 4, k = n & 15, sec = [0, 1, 2, 3][(bar >> 3) % 4], cyc = bar >> 5, root = this.prog[sec === 2 ? 1 : cyc % 2 ? 2 : 0][bar & 3], maj = root !== 45 && root !== 40, q = [0, maj ? 4 : 3, 7, 12];
    const zither = (m, g, p) => { a.tone(G, t, hz(m), 0.75, { type: 'triangle', g, atk: 0.003, from: 1.022, glide: 0.05, send: 0.32, rev: 0.25, pan: p }); a.tone(G, t, hz(m) * 2.003, 0.2, { type: 'sawtooth', g: g * 0.22, atk: 0.002, cut: 4200, pan: p }); };
    if (sec !== 3) { if (k === 0 || k === 8 || k === 10 && bar & 1 || k === 6 && sec === 2) a.kick(G, t, 0.72, 50, 0.2); if (k === 4 || k === 12) { a.hit(G, t, { type: 'bandpass', f: 1900, q: 0.8, g: 0.27, len: 0.14, rev: 0.25 }); a.hit(G, t + 0.012, { type: 'bandpass', f: 1400, q: 1.2, g: 0.14, len: 0.1 }); } if (k % 2 === 0) a.hit(G, t, { f: 8800, g: k % 4 === 2 ? 0.1 : 0.05, len: 0.04, pan: 0.2 }); }
    if ((bar & 7) === 7 && k > 9) a.tone(G, t, 170 - (k - 10) * 13, 0.3, { type: 'sine', g: 0.42, to: 62, pan: (k - 12.5) * 0.22, rev: 0.3 }); // 大鼓過門
    if (sec !== 3 && [0, 3, 6, 8, 11, 14].includes(k)) a.tone(G, t, hz(root - 12 + (k === 6 || k === 14 ? 12 : 0)), st * 1.7, { type: 'sawtooth', g: 0.27, cut: 620, q: 2, duck: 1 });
    if (k === 2 || k === 7 || k === 10) q.slice(0, 3).forEach((iv, i) => a.tone(G, t, hz(root + 12 + iv), st * 1.5, { type: 'square', g: 0.05, cut: 1800, pan: i * 0.4 - 0.4, rev: 0.15, duck: 1 }));
    if (k === 0) q.forEach((iv, i) => a.tone(G, t, hz(root + 12 + iv), 16 * st, { type: 'sawtooth', shape: 'pad', atk: 0.25, rel: 0.3, g: 0.028, det: i * 6 - 9, cut: 1300, rev: 0.4, pan: i * 0.4 - 0.6, duck: 1 }));
    const run = hash((n % 64) * 1.9 + cyc * 7 + sec); if (sec !== 2 && (k % 4 === 0 || run > 0.52)) zither(69 + deg(Math.floor(4 + 4 * Math.sin((n % 64) * 0.42 + cyc) + run * 2) - 3), 0.15, 0.4 * Math.sin(n * 0.7));
    if (sec > 0) for (const [s, d, l] of this.lead[((bar >> 1) + cyc) % 4]) if (s === (n & 31)) { a.tone(G, t, hz(69 + deg(d)), l * st * 0.96, { type: 'triangle', shape: 'pad', atk: 0.045, rel: 0.09, g: 0.19, from: 0.97, glide: 0.05, vib: l > 3 ? 0.011 : 0, send: 0.3, rev: 0.35 }); a.hit(G, t, { type: 'bandpass', f: hz(81 + deg(d)), q: 5, g: 0.05, len: 0.12 }); }
  },
};

const STATIONS = [NIGHT, RAIN, RUST, LANTERN];

// ---------- 一次性音效：[延遲, 音高(MIDI), 長度, 選項] ----------
const SFX = {
  leap: [[0, 50, 0.16, { type: 'sawtooth', g: 0.12, cut: 900 }], [0.03, 62, 0.22, { type: 'triangle', g: 0.16 }]], grab: [[0, 38, 0.1, { type: 'triangle', g: 0.3 }], [0.09, 43, 0.12, { type: 'triangle', g: 0.2 }]], shard: [[0, 88, 0.3, { type: 'triangle', g: 0.2, rev: 0.4 }], [0.09, 95, 0.3, { type: 'triangle', g: 0.18, rev: 0.4 }], [0.18, 100, 0.7, { type: 'triangle', g: 0.18, rev: 0.5 }]],
  left: [[0, 81, 0.12, { type: 'triangle', g: 0.2 }], [0.11, 76, 0.2, { type: 'triangle', g: 0.2 }]], right: [[0, 76, 0.12, { type: 'triangle', g: 0.2 }], [0.11, 81, 0.2, { type: 'triangle', g: 0.2 }]],
  start: [[0, 45, 0.5, { type: 'sawtooth', g: 0.2, cut: 1600, rev: 0.3 }], [0.12, 57, 0.4, { type: 'square', g: 0.12, cut: 2400 }], [0.24, 64, 0.4, { type: 'square', g: 0.12, cut: 2800 }], [0.36, 69, 0.9, { type: 'square', g: 0.14, cut: 3600, rev: 0.4 }]],
  checkpoint: [[0, 76, 0.16, { type: 'triangle', g: 0.3 }], [0.08, 83, 0.4, { type: 'triangle', g: 0.3, rev: 0.3 }]],
  complete: [[0, 64, 0.2, { type: 'square', g: 0.13, cut: 3000 }], [0.11, 69, 0.2, { type: 'square', g: 0.13, cut: 3000 }], [0.22, 73, 0.2, { type: 'square', g: 0.13, cut: 3200 }], [0.33, 76, 1.1, { type: 'square', g: 0.14, cut: 3600, rev: 0.45 }], [0.33, 69, 1.1, { type: 'sawtooth', g: 0.1, cut: 2200, rev: 0.45 }], [0.33, 45, 0.9, { type: 'sawtooth', g: 0.2, cut: 700 }]],
  fail: [[0, 57, 0.3, { type: 'sawtooth', g: 0.17, cut: 1500 }], [0.2, 54, 0.3, { type: 'sawtooth', g: 0.17, cut: 1300 }], [0.4, 50, 1.0, { type: 'sawtooth', g: 0.2, cut: 1000, to: 0.94, rev: 0.4 }]],
  money: [[0, 88, 0.08, { type: 'square', g: 0.09, cut: 6000 }], [0.07, 95, 0.32, { type: 'square', g: 0.1, cut: 7000, rev: 0.2 }], [0.07, 83, 0.25, { type: 'triangle', g: 0.14 }]],
  heat: [[0, 74, 0.16, { type: 'square', g: 0.13, cut: 2600 }], [0.18, 68, 0.16, { type: 'square', g: 0.13, cut: 2600 }], [0.36, 74, 0.16, { type: 'square', g: 0.13, cut: 2600 }], [0.54, 68, 0.3, { type: 'square', g: 0.13, cut: 2600, rev: 0.3 }]],
  busted: [[0, 38, 1.4, { type: 'sawtooth', g: 0.36, cut: 900, to: 0.7, rev: 0.4 }], [0, 44, 1.4, { type: 'sawtooth', g: 0.22, cut: 1100, to: 0.7, rev: 0.4 }], [0, 62, 0.5, { type: 'square', g: 0.1, cut: 1800, to: 0.5 }]],
  escaped: [[0, 57, 0.16, { type: 'triangle', g: 0.24 }], [0.09, 64, 0.16, { type: 'triangle', g: 0.24 }], [0.18, 69, 0.16, { type: 'triangle', g: 0.24 }], [0.27, 76, 0.9, { type: 'triangle', g: 0.28, rev: 0.5 }], [0.27, 81, 0.9, { type: 'sine', g: 0.14, rev: 0.5 }]],
  drift: [[0, 64, 0.16, { type: 'sawtooth', g: 0.1, cut: 2600, to: 1.5 }], [0.1, 76, 0.24, { type: 'triangle', g: 0.2, rev: 0.2 }]],
  nearmiss: [[0.05, 81, 0.2, { type: 'sine', g: 0.13, to: 0.8 }]],
  part: [[0, 50, 0.3, { type: 'square', g: 0.1, cut: 900, to: 0.7 }], [0.09, 74, 0.2, { type: 'triangle', g: 0.09 }], [0.2, 69, 0.26, { type: 'triangle', g: 0.08 }], [0.36, 72, 0.18, { type: 'triangle', g: 0.05 }]],
  scrap: [[0, 66, 0.12, { type: 'triangle', g: 0.09 }], [0.05, 73, 0.14, { type: 'triangle', g: 0.06 }]],
  explode: [[0, 31, 1.5, { type: 'sine', g: 0.95, to: 0.42, atk: 0.004 }], [0.02, 38, 0.8, { type: 'sawtooth', g: 0.3, cut: 420, to: 0.5 }]], boom: [[0, 29, 1.2, { type: 'sine', g: 0.4, to: 0.5 }]],
  ring: [0, 1.15].flatMap((d) => [[d, 81, 0.13, { type: 'square', g: 0.07, cut: 3200 }], [d + 0.16, 88, 0.13, { type: 'square', g: 0.07, cut: 3200 }], [d + 0.32, 81, 0.13, { type: 'square', g: 0.07, cut: 3200 }], [d + 0.48, 88, 0.26, { type: 'square', g: 0.07, cut: 3200, rev: 0.3 }]]),
  talk: [[0, 67, 0.04, { type: 'triangle', g: 0.09 }]], sms: [[0, 79, 0.08, { type: 'triangle', g: 0.2 }], [0.1, 86, 0.2, { type: 'triangle', g: 0.2, rev: 0.3 }]],
  swap: [[0, 74, 0.04, { type: 'square', g: 0.05, cut: 2600, to: 0.8 }], [0.09, 67, 0.05, { type: 'square', g: 0.06, cut: 2200, to: 0.7 }]], dry: [[0, 86, 0.03, { type: 'square', g: 0.06, cut: 3200, to: 0.6 }]], whiz: [], hurt: [[0, 36, 0.16, { type: 'sine', g: 0.4, to: 0.5 }]], heart: [[0, 33, 0.13, { type: 'sine', g: 0.42, to: 0.6 }], [0.19, 31, 0.15, { type: 'sine', g: 0.3, to: 0.6 }]], tick: [[0, 100, 0.035, { type: 'triangle', g: 0.07, to: 0.7 }]], crit: [[0, 96, 0.05, { type: 'square', g: 0.05, cut: 5000, to: 1.3 }], [0.03, 103, 0.08, { type: 'triangle', g: 0.08, to: 0.8 }]], kill: [[0, 84, 0.07, { type: 'square', g: 0.06, cut: 3600 }], [0.07, 91, 0.16, { type: 'triangle', g: 0.13, to: 0.9 }]], rail: [[0, 88, 0.42, { type: 'sawtooth', g: 0.12, cut: 7000, to: 0.12, rev: 0.4 }], [0, 30, 0.35, { type: 'sine', g: 0.5, to: 0.5 }]],
  shot: [[0, 40, 0.05, { type: 'square', g: 0.07, cut: 900, to: 0.5 }]], shotc: [[0, 45, 0.04, { type: 'square', g: 0.05, cut: 1100, to: 0.6 }]], shotf: [], jam: [[0, 81, 0.09, { type: 'square', g: 0.07, cut: 3000, to: 0.6 }]], ping: [[0, 98, 0.05, { type: 'triangle', g: 0.06, to: 0.8 }]], missile: [[0, 38, 0.5, { type: 'sawtooth', g: 0.12, cut: 900, to: 2.4 }]],
  warp: [[0, 45, 0.6, { type: 'sine', g: 0.09, to: 3.2 }], [0, 57, 0.6, { type: 'triangle', g: 0.03, to: 3.2 }]], warp2: [[0, 76, 0.5, { type: 'sine', g: 0.07, to: 0.5 }], [0.5, 88, 0.35, { type: 'sine', g: 0.05 }]],
  swing: [], thud: [[0, 40, 0.09, { type: 'sine', g: 0.42, to: 0.5 }]], smash: [[0, 35, 0.2, { type: 'sine', g: 0.6, to: 0.45 }], [0, 52, 0.05, { type: 'square', g: 0.07, cut: 1000, to: 0.5 }]], parry: [[0, 86, 0.16, { type: 'triangle', g: 0.14, to: 0.9, rev: 0.25 }], [0.01, 93, 0.1, { type: 'square', g: 0.03, cut: 5000 }]],
  clank: [[0, 79, 0.06, { type: 'triangle', g: 0.13, to: 0.75 }], [0.012, 91, 0.05, { type: 'square', g: 0.03, cut: 4200 }], [0.21, 74, 0.05, { type: 'triangle', g: 0.07, to: 0.75 }]], step: [[0, 33, 0.05, { type: 'sine', g: 0.16, to: 0.7 }]], door: [[0, 40, 0.12, { type: 'triangle', g: 0.4, to: 0.6 }], [0.05, 52, 0.06, { type: 'square', g: 0.07, cut: 1200 }]],
  hack: [[0, 86, 0.05, { type: 'square', g: 0.06, cut: 5000 }], [0.07, 91, 0.05, { type: 'square', g: 0.06, cut: 5000 }], [0.14, 98, 0.1, { type: 'square', g: 0.06, cut: 6000 }]],
  ui: [[0, 84, 0.045, { type: 'triangle', g: 0.16 }]],
  accept: [[0, 72, 0.09, { type: 'triangle', g: 0.24 }], [0.07, 79, 0.22, { type: 'triangle', g: 0.26, rev: 0.2 }]],
};
const SFX_HIT = {
  part: { type: 'bandpass', f: 1700, f2: 600, q: 0.8, g: 0.34, len: 0.26 }, scrap: { type: 'bandpass', f: 2400, q: 1.2, g: 0.16, len: 0.1 }, explode: { type: 'lowpass', f: 2600, f2: 90, g: 1, len: 1.7, rev: 0.5 }, boom: { type: 'lowpass', f: 420, f2: 80, g: 0.45, len: 1.4, rev: 0.5 },
  warp: { type: 'bandpass', f: 260, f2: 2600, q: 0.8, g: 0.2, len: 0.6, atk: 0.2 }, warp2: { type: 'bandpass', f: 2400, f2: 240, q: 0.8, g: 0.17, len: 0.6 },
  swing: { type: 'bandpass', f: 700, f2: 1900, q: 1.1, g: 0.13, len: 0.13, atk: 0.04 }, thud: { type: 'lowpass', f: 1300, f2: 240, g: 0.4, len: 0.08 }, smash: { type: 'lowpass', f: 1900, f2: 180, g: 0.62, len: 0.15 }, parry: { type: 'bandpass', f: 3100, q: 2, g: 0.2, len: 0.08 },
  clank: { type: 'bandpass', f: 1900, q: 1.2, g: 0.12, len: 0.06 }, whiz: { type: 'bandpass', f: 5200, f2: 1300, q: 3, g: 0.16, len: 0.17, atk: 0.03 }, hurt: { type: 'lowpass', f: 1500, f2: 200, g: 0.3, len: 0.12 }, rail: { type: 'highpass', f: 3500, q: 0.8, g: 0.22, len: 0.3, rev: 0.4 }, swap: { type: 'bandpass', f: 2400, q: 1.5, g: 0.09, len: 0.05 },
  shot: { type: 'bandpass', f: 1500, f2: 420, q: 0.7, g: 0.26, len: 0.09 }, shotc: { type: 'bandpass', f: 1100, f2: 350, q: 0.7, g: 0.3, len: 0.12 }, shotf: { type: 'lowpass', f: 900, f2: 250, g: 0.16, len: 0.14, rev: 0.3 }, missile: { type: 'bandpass', f: 500, f2: 3200, q: 0.8, g: 0.4, len: 0.6 },
  start: { type: 'bandpass', f: 400, f2: 5000, q: 1, g: 0.14, len: 0.4, rise: true }, busted: { type: 'lowpass', f: 420, g: 0.7, len: 0.5 }, heat: { type: 'bandpass', f: 1200, q: 1, g: 0.08, len: 0.1 },
  nearmiss: { type: 'bandpass', f: 2600, f2: 420, q: 1.6, g: 0.42, len: 0.34, atk: 0.06 }, complete: { f: 6000, g: 0.09, len: 0.7, rev: 0.4 }, fail: { type: 'lowpass', f: 300, g: 0.3, len: 0.35 },
};

/** 用 <audio> 試讀，回傳秒數；0 = 無法播放。 */
const probe = (f) => new Promise((ok) => { const u = URL.createObjectURL(f), e = document.createElement('audio'); let done = false; const end = (v) => { if (done) return; done = true; clearTimeout(to); e.removeAttribute('src'); URL.revokeObjectURL(u); ok(v); }, to = setTimeout(() => end(0), 12000); e.preload = 'metadata'; e.onloadedmetadata = () => end(Number.isFinite(e.duration) && e.duration > 0 ? e.duration : 1e-3); e.onerror = () => end(0); e.src = u; });

const SHOT = { pistol: 0.8, smg: 0.62, shotgun: 1, rifle: 0.9, mg: 0.7 }, GUNS = [...Object.keys(SHOT), 'rel1', 'rel2', 'pump']; // 槍聲音量、要載入的檔案
const LOOP = { rain: 14, siren: 12.17154195011338 }; // 循環長度（秒）

export class Audio {
  constructor() {
    this.on = false; this.paused = false; this.station = 0; this.lastStation = 0; this.live = 0; this.vol = { master: 0.8, music: 0.8, sfx: 0.8, rain: 0.5 };
    this.stations = [{ name: '夜行者 88.8', desc: '暗黑合成波・高速公路專用' }, { name: '雨窗頻率 74.0', desc: '低傳真電鋼琴與雨聲' }, { name: '鏽蝕工廠 131', desc: '工業鐵克諾・重低音' }, { name: '紅燈籠 108', desc: '五聲音階合成器流行' }, { name: '我的音樂', desc: '播放這台裝置上的音訊檔', local: true }, { name: '關閉', desc: '只聽引擎與雨聲' }];
    this.tracks = []; this.track = 0; this.shuffle = false; this.onTracks = () => {}; this.el = null; this.cur = null; this.restore();
  }
  get off() { return this.stations.length - 1; }
  get localIdx() { return this.stations.length - 2; }
  // 舊介面相容：audio.music = true / false
  get music() { return this.station !== this.off; }
  set music(b) { if (b !== this.music) this.setStation(b ? this.lastStation : this.off); }

  /** 必須在使用者手勢中呼叫。ctx 只供離線測試傳入 OfflineAudioContext。 */
  start(ctx) {
    if (this.on) return; const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return; const c = this.c = ctx || new C({ latencyHint: 'interactive' }); if (!ctx) c.resume?.().catch?.(() => {}); this.on = true;
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // 軟限幅：0.75 以下完全線性，之後平滑趨近 0.97，任何輸入都不會超過 1
    const sh = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 3, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); } sh.curve = cv; sh.connect(c.destination);
    const pre = G(1 / 3, sh), lim = c.createDynamicsCompressor(); lim.threshold.value = -16; lim.knee.value = 10; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.18; lim.connect(pre);
    this.gate = G(0, lim); this.master = G(this.vol.master, this.gate); this.musicBus = G(this.vol.music * 0.62, this.master); this.sfxBus = G(this.vol.sfx, this.master); this.rainBus = G(this.vol.rain * 2, this.sfxBus); /* 預設 50 = 原始混音 */ if (!this.paused) this.gate.gain.setTargetAtTime(1, c.currentTime, 0.12);
    // 共用素材：白噪音、雨打車頂、殘響
    const sr = c.sampleRate, nb = this.nb = c.createBuffer(1, sr * 3, sr), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, Math.floor(sr * 1.7), sr); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const x = i / q.length; lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * x); q[i] = lp * (1 - x) ** 2.6 * Math.min(1, i / 200); } }
    this.verb = c.createConvolver(); this.verb.buffer = ir; this.verbM = G(0.55, this.musicBus); this.verb.connect(this.verbM);
    const v2 = this.verbS = c.createConvolver(); v2.buffer = ir; v2.connect(G(0.4, this.sfxBus));
    this.fx = { out: this.sfxBus, rev: v2, live: new Set() };
    const pb = c.createBuffer(2, sr * 4, sr); for (let i = 0; i < 520; i++) { const ch = pb.getChannelData(i & 1), at = Math.floor(Math.random() * ch.length), f = 380 + Math.random() ** 2 * 2600, g = 0.1 + Math.random() ** 3 * 0.8, L = Math.floor(sr * (0.006 + Math.random() * 0.018)); for (let j = 0; j < L; j++) ch[(at + j) % ch.length] += Math.sin(j / sr * f * 6.283) * g * (1 - j / L) ** 3 * Math.min(1, j / 12); }
    const loop = (buf, chain, g, to = this.sfxBus, len = 0) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; if (len) { s.loopStart = 0.12; s.loopEnd = 0.12 + len; } const a = G(g, to); let q = s; const fl = chain.map(([type, f, Q]) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; q.connect(b); q = b; return b; }); q.connect(a); s.start(0, 0.15 + Math.random() * 2); return { fl, a: a.gain }; };
    this.bed = { rain: loop(nb, [['highpass', 500, 0.3], ['lowpass', 2600, 0.3], ['lowpass', 5200, 0.3]], 0, this.rainBus), roof: loop(pb, [['lowpass', 1500, 0.4]], 0, this.rainBus), hum: loop(nb, [['lowpass', 120, 0.7]], 0.12), wind: loop(nb, [['bandpass', 480, 0.5]], 0), spray: loop(nb, [['bandpass', 2600, 0.6]], 0, this.rainBus), skid: loop(nb, [['bandpass', 900, 5]], 0), skid2: loop(nb, [['bandpass', 1650, 7]], 0), nitro: loop(nb, [['bandpass', 700, 0.8]], 0), intake: loop(nb, [['bandpass', 320, 1.2]], 0) };
    // 實錄素材（CC0，見 snd/README.md）：載到就換掉合成的雨聲與警笛，載不到照用合成的。檔案頭尾各有 0.15 秒循環餘量，編碼延遲不影響接點
    this.real = {}; const get = (n) => fetch(new URL(`../snd/${n}.mp3`, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => c.decodeAudioData(b)).then((b) => { this.real[n] = b; }).catch(() => {});
    this.ready = Promise.all([get('rain').then(() => { if (this.real.rain) { this.bed.rec = loop(this.real.rain, [['lowpass', 5000, 0.3]], 0, this.rainBus, LOOP.rain); this.bed.rain.a.setTargetAtTime(0, c.currentTime, 0.3); this.bed.roof.a.setTargetAtTime(0, c.currentTime, 0.3); } }), get('siren'), ...GUNS.map(get)]);
    this.engine(G); this.t0 = this.ut = -1; this.spool = 0; this.gear = 1; this.thr = 0; this.crashT = -1; this.puddle = 0; this.splashT = 0; this.groups = []; this.tune(this.station, c.currentTime + 0.4);
  }

  // 引擎：兩組自訂諧波（踩油門時高階諧波多、收油時悶）依負載交叉淡化，加上超低頻、電機嘯叫與渦輪哨音
  engine(G) {
    const c = this.c, wave = (h) => { const im = new Float32Array(33); for (const [k, v] of Object.entries(h)) im[k] = v; return c.createPeriodicWave(new Float32Array(33), im); };
    const hot = wave({ 1: 0.22, 2: 0.45, 3: 0.3, 4: 1, 5: 0.28, 6: 0.55, 7: 0.2, 8: 0.7, 9: 0.16, 10: 0.36, 12: 0.5, 14: 0.22, 16: 0.34, 18: 0.14, 20: 0.22, 24: 0.17, 28: 0.1, 32: 0.08 }), soft = wave({ 1: 0.3, 2: 0.5, 3: 0.2, 4: 1, 6: 0.35, 8: 0.3, 10: 0.1, 12: 0.12 });
    const out = G(0, this.sfxBus), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 1.4; lp.connect(out); const osc = (w, det, g, to) => { const o = c.createOscillator(); if (typeof w === 'string') o.type = w; else o.setPeriodicWave(w); o.detune.value = det; o.frequency.value = 20; const a = G(g, to); o.connect(a); o.start(); return { f: o.frequency, a: a.gain }; };
    this.eng = { out: out.gain, lp: lp.frequency, hot: osc(hot, 0, 0, lp), hot2: osc(hot, 11, 0, lp), soft: osc(soft, -6, 0.5, lp), sub: osc('sine', 0, 0.35, lp), whine: osc('sine', 0, 0, out), turbo: osc('sine', 0, 0, out) };
  }

  // ---------- 發聲元件（每個音最多五個節點，結束即斷開） ----------
  own(G, src, nodes, end) { this.live += nodes.length + 1; G.live.add(src); src.onended = () => { G.live.delete(src); src.disconnect(); for (const n of nodes) n.disconnect(); this.live -= nodes.length + 1; }; src.stop(end); }
  route(G, a, o, nodes) { const c = this.c; let q = a; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); a.connect(p); q = p; nodes.push(p); } q.connect(o.duck && G.duck ? G.duck : G.out); for (const [k, to] of [['send', G.dl], ['rev', G.rev]]) if (o[k] && to) { const s = c.createGain(); s.gain.value = o[k]; q.connect(s); s.connect(to); nodes.push(s); } }
  env(p, t, len, o) { const g = o.g; p.value = 0; /* 音源可能比排程早一個取樣開始，預設音量 1 會漏出爆音 */ p.setValueAtTime(0, t); if (o.shape === 'pad') { const atk = Math.min(o.atk || 0.05, len * 0.45), rel = Math.min(o.rel || 0.1, len * 0.45); p.linearRampToValueAtTime(g, t + atk); p.setValueAtTime(g, t + len - rel); p.linearRampToValueAtTime(0, t + len); } else { const atk = Math.min(o.atk || 0.004, len * 0.5); p.linearRampToValueAtTime(g, t + atk); p.exponentialRampToValueAtTime(g * 0.002, t + len); p.linearRampToValueAtTime(0, t + len + 0.008); } }
  tone(G, t, f, len, o) {
    if (this.live > 420) return; const c = this.c, v = c.createOscillator(), a = c.createGain(), nodes = [a]; v.type = o.type || 'sine'; if (o.det) v.detune.value = o.det; let q = v;
    if (o.vib) { const n = Math.max(24, Math.ceil(len * 40)), cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * len; cv[i] = f * ((o.from ? 1 + (o.from - 1) * Math.max(0, 1 - x / o.glide) : 1) + o.vib * Math.min(1, Math.max(0, x - 0.18) * 4) * Math.sin(x * 34)); } v.frequency.setValueCurveAtTime(cv, t, len); }
    else { v.frequency.setValueAtTime(f * (o.from || 1), t); if (o.from) v.frequency.exponentialRampToValueAtTime(f, t + o.glide); if (o.to) v.frequency.exponentialRampToValueAtTime(o.to < 8 ? f * o.to : o.to, t + len); }
    if (o.fm) { const m = c.createOscillator(), mg = c.createGain(); m.frequency.value = f * o.fm[0]; mg.gain.setValueAtTime(f * o.fm[1], t); mg.gain.exponentialRampToValueAtTime(f * 0.02, t + Math.min(len, o.fm[2] * 3)); m.connect(mg); mg.connect(v.frequency); m.start(t); m.stop(t + len + 0.02); nodes.push(m, mg); }
    if (o.cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = o.q || 0.8; b.frequency.setValueAtTime(Math.min(o.cut, 16000), t); b.frequency.exponentialRampToValueAtTime(o.cutTo || Math.max(90, o.cut * (o.shape === 'pad' ? 0.7 : 0.3)), t + len); q.connect(b); q = b; nodes.push(b); }
    q.connect(a); this.env(a.gain, t, len, o); this.route(G, a, o, nodes); v.start(t); this.own(G, v, nodes, t + len + 0.02);
  }
  hit(G, t, o) {
    if (this.live > 420) return; const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), nodes = [b, a]; s.buffer = this.nb; s.loop = true; b.type = o.type || 'highpass'; b.Q.value = o.q ?? 0.7; b.frequency.setValueAtTime(o.f, t); if (o.f2) b.frequency.exponentialRampToValueAtTime(o.f2, t + o.len); s.connect(b); b.connect(a);
    if (o.rise) { a.gain.value = 0; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(o.g * 0.15, t + o.len * 0.4); a.gain.linearRampToValueAtTime(o.g, t + o.len * 0.96); a.gain.linearRampToValueAtTime(0, t + o.len); } else this.env(a.gain, t, o.len, { g: o.g, atk: o.atk || 0.0015 });
    this.route(G, a, o, nodes); s.start(t, Math.random() * 2.5); this.own(G, s, nodes, t + o.len + 0.02);
  }
  kick(G, t, g, end, len = 0.26, top = 150) { this.tone(G, t, top, len, { type: 'sine', g, to: end, atk: 0.003 }); if (G.duck) { const p = G.duck.gain; p.setTargetAtTime(0.32, t, 0.008); p.setTargetAtTime(1, t + 0.07, 0.07); } }

  // ---------- 電台 ----------
  /** 0–3 為電台，倒數第二個是本機音樂，最後一個是關閉。 */
  setStation(i) {
    i = ((Math.round(i) % this.stations.length) + this.stations.length) % this.stations.length; if (i !== this.off) this.lastStation = i; const same = i === this.station; this.station = i; if (!this.on || same) return; const t = this.c.currentTime, F = this.fx;
    // 轉台雜訊：掃過頻段的沙沙聲加外差哨音
    this.hit(F, t, { type: 'bandpass', f: 700 + 900 * Math.random(), f2: 3600, q: 1.6, g: 0.13, len: 0.34, atk: 0.03 }); this.tone(F, t + 0.03, 2300, 0.27, { type: 'sine', g: 0.02, to: 500 + 900 * Math.random(), atk: 0.04 }); this.hit(F, t + 0.3, { type: 'bandpass', f: 1700, q: 1, g: 0.09, len: 0.05 });
    this.tune(i, t + 0.36);
  }
  tune(i, at) {
    this.sync(); const c = this.c, t = c.currentTime; if (this.G) { const o = this.G; o.out.gain.cancelScheduledValues(t); o.out.gain.setTargetAtTime(0, t, 0.035); for (const s of o.live) { try { s.stop(t + 0.3); } catch { /* 已結束 */ } } o.dead = t + 0.5; this.groups.push(o); this.G = null; }
    const S = STATIONS[i]; this.S = S; if (!S) return; const st = this.st = 60 / S.bpm / 4, out = c.createGain(), dl = c.createDelay(1.2), fb = c.createGain(), duck = c.createGain(), rev = c.createGain(), lp = c.createBiquadFilter(); out.gain.value = S.gain; out.connect(this.musicBus); duck.connect(out); dl.delayTime.value = st * S.delay; fb.gain.value = S.fb; lp.type = 'lowpass'; lp.frequency.value = 3200; lp.Q.value = 0.3; dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out); rev.gain.value = S.gain; rev.connect(this.verb);
    this.G = { out, dl, rev, duck, live: new Set(), all: [out, dl, fb, lp, duck, rev] }; this.next = at; this.stepN = 0;
  }
  seq(until = this.c.currentTime + LOOK) {
    const S = this.S; if (!S) return; const now = this.c.currentTime; while (this.next < now) { this.next += this.st; this.stepN++; } // 卡頓後直接對齊拍子，不補放
    while (this.next < until) { const n = this.stepN++; S.step(this, this.G, n, this.next + (S.swing && n & 1 ? S.swing * this.st : 0), this.st); this.next += this.st; }
  }

  // ---------- 我的音樂 ----------
  // 檔案只在瀏覽器內播放：不經網路，用 blob 網址交給 <audio>，並盡量存進 IndexedDB 供下次使用。
  // 直接由 <audio> 出聲而不接進 WebAudio，沙箱頁面裡才不會被當成跨來源而靜音。
  level() { if (this.el) this.el.volume = clamp(this.vol.master * this.vol.music * 0.8 * (this.talking ? 0.4 : 1), 0, 1); }
  talk(on) { if (!!this.talking === on) return; this.talking = on; if (this.on) this.musicBus.gain.setTargetAtTime(this.vol.music * 0.62 * (on ? 0.4 : 1), this.c.currentTime, 0.25); this.level(); } // 通話時把音樂壓低
  /** 讓 <audio> 的狀態符合目前設定；任何改變電台、曲目、暫停的操作最後都呼叫它。 */
  sync() {
    const T = this.tracks[this.track], want = this.on && !this.paused && this.station === this.localIdx && !!T; if (!want) { this.el?.pause(); return; }
    if (!this.el) { const e = this.el = document.createElement('audio'); e.preload = 'auto'; e.addEventListener('ended', () => this.nextTrack(1, true)); e.addEventListener('playing', () => { this.bad = 0; }); e.addEventListener('error', () => { if (!this.cur) return; this.bad = (this.bad || 0) + 1; if (this.bad < this.tracks.length) this.nextTrack(1, true); }); }
    if (this.cur !== T) { if (this.url) URL.revokeObjectURL(this.url); this.cur = T; this.url = URL.createObjectURL(T.blob); this.el.src = this.url; } this.level();
    this.el.play()?.catch?.((x) => { if (x.name !== 'NotAllowedError' || this.wait) return; this.wait = true; const go = () => { this.wait = false; removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); this.sync(); }; addEventListener('pointerdown', go, true); addEventListener('keydown', go, true); });
  }
  get now() { return this.station === this.localIdx && this.cur && this.el ? { name: this.cur.name, time: this.el.currentTime || 0, dur: this.cur.dur } : null; }
  playTrack(i) { if (!this.tracks[i]) return; const same = this.cur === this.tracks[i]; this.track = i; if (same && this.el) this.el.currentTime = 0; if (this.station !== this.localIdx) this.setStation(this.localIdx); else this.sync(); this.onTracks(); }
  nextTrack(d = 1, auto = false) { const n = this.tracks.length; if (!n) return; if (!auto && d < 0 && this.el?.currentTime > 4) { this.el.currentTime = 0; return; } let i = (this.track + d + n) % n; if (this.shuffle && n > 1) do i = Math.floor(Math.random() * n); while (i === this.track); if (i === this.track && this.el) this.el.currentTime = 0; this.track = i; this.sync(); this.onTracks(); }
  removeTrack(i) { const T = this.tracks[i]; if (!T) return; this.tracks.splice(i, 1); this.db('readwrite', (q) => q.delete(T.id)); if (i < this.track) this.track--; if (this.track >= this.tracks.length) this.track = 0; if (this.cur === T) this.drop(); this.sync(); this.onTracks(); }
  clearTracks() { this.tracks.length = 0; this.track = 0; this.drop(); this.db('readwrite', (q) => q.clear()); this.onTracks(); }
  drop() { this.cur = null; if (this.el) { this.el.pause(); this.el.removeAttribute('src'); this.el.load(); } if (this.url) URL.revokeObjectURL(this.url); this.url = null; }
  /** 加入檔案；讀不出長度的視為不支援。回傳 { added, failed: [檔名] }。 */
  async addFiles(list) {
    const failed = []; let added = 0;
    for (const f of [...list]) {
      const dur = this.tracks.length < 300 ? await probe(f) : 0; if (!dur) { failed.push(f.name); continue; }
      const T = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: f.name.replace(/\.[^.]{1,5}$/, '') || f.name, dur, blob: f }; this.tracks.push(T); added++; this.db('readwrite', (q) => q.put({ ...T, at: Date.now() + added })); this.onTracks();
    }
    if (added && this.station === this.localIdx) this.sync(); return { added, failed };
  }
  async restore() { const a = await this.db('readonly', (q) => q.getAll()); if (!a?.length) return; a.sort((x, y) => x.at - y.at); this.tracks.unshift(...a.filter((x) => x.blob instanceof Blob).map(({ id, name, dur, blob }) => ({ id, name, dur, blob }))); this.sync(); this.onTracks(); }
  // IndexedDB 可能不存在、被封鎖或空間不足：一律當作「這次有效、下次不記得」
  db(mode, fn) {
    this.dbp ||= new Promise((ok) => { try { const r = indexedDB.open('neon-harbor-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('tracks', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
    return this.dbp.then((d) => d && new Promise((ok) => { try { const t = d.transaction('tracks', mode), q = fn(t.objectStore('tracks')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = (e) => { e.preventDefault?.(); ok(null); }; } catch { ok(null); } }));
  }

  // ---------- 控制 ----------
  setVolume(kind, v) { v = clamp(+v || 0, 0, 1); if (!(kind in this.vol)) return; this.vol[kind] = v; if (this.on) ({ master: this.master, music: this.musicBus, sfx: this.sfxBus, rain: this.rainBus })[kind].gain.setTargetAtTime(kind === 'rain' ? v * 2 : kind === 'music' ? v * 0.62 * (this.talking ? 0.4 : 1) : v, this.c.currentTime, 0.04); this.level(); }
  sfx(name) { if (!this.on || this.paused || !SFX[name]) return; const t = this.c.currentTime + 0.01, pan = name === 'nearmiss' ? (Math.random() < 0.5 ? -0.6 : 0.6) : 0; for (const [d, m, l, o] of SFX[name]) this.tone(this.fx, t + d, hz(m), l, pan ? { ...o, pan } : o); if (SFX_HIT[name]) this.hit(this.fx, t, pan ? { ...SFX_HIT[name], pan } : SFX_HIT[name]); }
  mute(b) { // 淡出後連同整個音訊引擎一起休眠；恢復時音樂從原處接續
    b = !!b; if (this.paused === b) return; this.paused = b; if (!this.on) return; this.sync(); const c = this.c, g = this.gate.gain; g.cancelScheduledValues(c.currentTime); if (b) { g.setTargetAtTime(0, c.currentTime, 0.04); clearTimeout(this.sl); this.sl = setTimeout(() => { if (this.paused && c.state === 'running') c.suspend?.().catch?.(() => {}); }, 280); } else { clearTimeout(this.sl); if (c.state !== 'running') c.resume?.().catch?.(() => {}); g.setTargetAtTime(1, c.currentTime, 0.06); } }

  /** 槍聲與換彈（實錄，CC0）。o：g 音量、pan 左右、far 0..1 遠近；沒載到就用合成的 */
  gun(name, { g = 1, pan = 0, far = 0 } = {}) {
    if (!this.on || this.paused) return; const B = this.real[name]; if (!B) return name in SHOT ? this.sfx(far > 0.45 ? 'shotf' : 'shotc') : this.sfx('swap'); if (this.live > 380) return; const c = this.c, t = c.currentTime + 0.003, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), nodes = [b, a]; s.buffer = B; s.playbackRate.value = name in SHOT ? 0.95 + Math.random() * 0.1 : 1; b.type = 'lowpass'; b.frequency.value = 18000 * Math.pow(0.05, far); a.gain.value = g * (1 - 0.72 * far) * (SHOT[name] ?? 0.8); s.connect(b); b.connect(a); this.route(this.fx, a, { pan, rev: name in SHOT ? 0.16 + 0.3 * far : 0 }, nodes); s.start(t); this.own(this.fx, s, nodes, t + B.duration / s.playbackRate.value + 0.05);
  }

  /** 警笛：level 0..1（距離）、pan -1..1，可每幀呼叫。單一音高滑動：遠處是長鳴（慢升慢降），貼近時換成急促的短鳴。第一次用到才建立，安靜兩秒後釋放。 */
  siren(level, pan = 0) {
    if (!this.on) return; const c = this.c, t = c.currentTime; level = clamp(+level || 0, 0, 1); let s = this.sir;
    if (!s && this.real.siren) { // 實錄長鳴
      if (level < 0.005) return; const o = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), rv = c.createGain(); o.buffer = this.real.siren; o.loop = true; o.loopStart = 0.12; o.loopEnd = 0.12 + LOOP.siren; b.type = 'lowpass'; b.Q.value = 0.5; b.frequency.value = 900; a.gain.value = 0; rv.gain.value = 0.14; o.connect(b); b.connect(a); a.connect(p); p.connect(this.sfxBus); p.connect(rv); rv.connect(this.verbS); o.start(t, 0.15 + Math.random() * 8);
      s = this.sir = { src: [o], all: [o, b, a, p, rv], a: a.gain, cut: b.frequency, pan: p.pan, near: false, quiet: 0, n: 5, g: 0.36 }; this.live += 5; }
    if (!s) {
      if (level < 0.005) return; const sweep = (len, up, lo, hi) => { const n = Math.floor(len * 8000), b = c.createBuffer(1, n, 8000), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const x = i / n, k = x < up ? Math.sin(x / up * Math.PI / 2) : 0.5 + 0.5 * Math.cos((x - up) / (1 - up) * Math.PI); d[i] = lo + (hi - lo) * k; } const q = c.createBufferSource(), g = c.createGain(); q.buffer = b; q.loop = true; q.connect(g); return [q, g]; };
      const im = new Float32Array(12); im[1] = 1; im[2] = 0.12; im[3] = 0.3; im[5] = 0.13; im[7] = 0.05; const o = c.createOscillator(); o.setPeriodicWave(c.createPeriodicWave(new Float32Array(12), im)); o.frequency.value = 640;
      const [w, wg] = sweep(4.4, 0.42, 0, 1250), [y, yg] = sweep(0.38, 0.5, 200, 1250), hp = c.createBiquadFilter(), b = c.createBiquadFilter(), a = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), rv = c.createGain(); yg.gain.value = 0; wg.connect(o.detune); yg.connect(o.detune);
      hp.type = 'highpass'; hp.frequency.value = 450; hp.Q.value = 0.5; b.type = 'lowpass'; b.Q.value = 0.5; b.frequency.value = 900; a.gain.value = 0; rv.gain.value = 0.14; o.connect(hp); hp.connect(b); b.connect(a); a.connect(p); p.connect(this.sfxBus); p.connect(rv); rv.connect(this.verbS); for (const x of [o, w, y]) x.start(t);
      s = this.sir = { src: [o, w, y], all: [o, w, wg, y, yg, hp, b, a, p, rv], a: a.gain, cut: b.frequency, pan: p.pan, wail: wg.gain, yelp: yg.gain, near: false, quiet: 0, n: 10, g: 0.1 }; this.live += 10; }
    const near = level > (s.near ? 0.7 : 0.82); if (s.wail && near !== s.near) { s.near = near; s.wail.setTargetAtTime(near ? 0 : 1, t, 0.03); s.yelp.setTargetAtTime(near ? 1 : 0, t, 0.03); }
    s.a.setTargetAtTime(level * level * s.g, t, 0.18); s.cut.setTargetAtTime(700 + 2300 * level, t, 0.2); s.pan?.setTargetAtTime(clamp(pan, -1, 1) * 0.7, t, 0.15); if (level > 0.005) s.quiet = 0; else if (!s.quiet) s.quiet = t;
  }

  /** 碰撞：k 0..1。悶響 + 板金 + 金屬泛音，重擊再加碎玻璃；每次隨機變化。 */
  crash(k) {
    if (!this.on || this.paused) return; const t = this.c.currentTime + 0.005, F = this.fx, R = Math.random; k = clamp(k, 0, 1); if (k < 0.03 || t - this.crashT < 0.09) return; this.crashT = t; const pan = R() * 0.8 - 0.4;
    this.tone(F, t, 95 + R() * 45, 0.2 + k * 0.16, { type: 'sine', g: 0.85 * k, to: 34, atk: 0.003 }); this.hit(F, t, { type: 'lowpass', f: 380 + R() * 500, g: 0.75 * k, len: 0.14 + k * 0.2 }); this.hit(F, t + 0.004, { type: 'bandpass', f: 1300 + R() * 1700, f2: 700, q: 0.9, g: 0.42 * k, len: 0.12 + R() * 0.16, pan, rev: 0.3 * k });
    if (k > 0.2) { const b = 260 + R() * 260; for (const m of [1, 1.58, 2.41, 3.77].slice(0, 2 + Math.round(k * 2))) this.tone(F, t + R() * 0.012, b * m * (0.96 + R() * 0.08), 0.16 + R() * 0.35, { type: 'triangle', g: 0.12 * k / Math.sqrt(m), pan: -pan, rev: 0.25 }); }
    if (k > 0.6) for (let i = 0; i < 7; i++) this.tone(F, t + 0.05 + R() * 0.4, 2600 + R() * 3800, 0.05 + R() * 0.12, { type: 'sine', g: 0.035 + R() * 0.03, pan: R() * 1.6 - 0.8, rev: 0.3 });
  }
  /** 遠雷：先一聲悶裂，再拖長的低頻滾動；走雨聲音量 */
  thunder(k, muffled) { if (!this.on || this.paused) return; const t = this.c.currentTime + 0.01, G = this.sky ||= { out: this.rainBus, rev: this.verbS, live: new Set() }, m = (muffled ? 0.4 : 1) * k; this.hit(G, t, { type: 'lowpass', f: 900, f2: 160, g: 0.5 * m, len: 0.7, atk: 0.02, rev: 0.4 }); for (let i = 0, d = 0.1; i < 6; i++, d += 0.25 + Math.random() * 0.5) this.hit(G, t + d, { type: 'lowpass', f: 210 - i * 18, f2: 60, g: 0.95 * m * Math.exp(-i * 0.32), len: 1.3 + Math.random(), atk: 0.12, pan: Math.random() * 1.2 - 0.6, rev: 0.3 }); }
  splash(v) { const t = this.c.currentTime + 0.005; this.hit(this.fx, t, { type: 'bandpass', f: 900, f2: 3200, q: 0.6, g: 0.16 + 0.26 * v, len: 0.3 + 0.3 * v, atk: 0.03, pan: Math.random() - 0.5 }); this.hit(this.fx, t, { type: 'lowpass', f: 420, g: 0.35 * v, len: 0.16, atk: 0.01 }); }
  // 與地面著色器同一個積水雜訊（最後一層取平均），水花聲大致對得上看得到的水窪
  puddleAt(x, z) { const fr = (v) => v - Math.floor(v), h = (a, b) => { let p = fr(a * 0.1031), q = fr(b * 0.1031), r = p; const d = p * (q + 33.33) + q * (r + 33.33) + r * (p + 33.33); p += d; q += d; r += d; return fr((p + q) * r); }, vn = (a, b) => { const i = Math.floor(a), j = Math.floor(b); let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }; const a = x * 0.075 + 3, b = z * 0.075 + 3; return vn(a, b) * 0.5 + vn(a * 2.03 + 7.1, b * 2.03 + 7.1) * 0.25 + vn(a * 4.1 + 3.7, b * 4.1 + 3.7) * 0.125 + 0.061; }

  /** 每幀呼叫。p = 玩家車（rpm, gear, throttle, boosting, slip, speed, x, z），rain 0..1，driving = 手動駕駛中，wet 可省略。 */
  update(p, rain, driving, wet = rain) {
    if (!this.on || this.paused) return; const t = this.c.currentTime; this.seq(); if (t - this.ut < 0.03) return; const dt = this.ut < 0 ? 0.03 : Math.min(0.2, t - this.ut); this.ut = t;
    const set = (q, v, k = 0.06) => q.setTargetAtTime(v, t, k), E = this.eng, B = this.bed, sp = Math.abs(p.speed), th = p.throttle, bo = p.boosting, amp = p.foot ? 0 : driving ? 1 : 0.32;
    // 換檔：短暫斷油 + 變速箱聲；渦輪在油門下慢慢轉起，鬆油門時洩壓
    let cutK = 1; if (p.gear !== this.gear) { if (p.gear > this.gear && sp > 5) { cutK = 0.25; this.hit(this.fx, t + 0.01, { type: 'lowpass', f: 260, g: 0.3 * amp, len: 0.08 }); this.hit(this.fx, t + 0.05, { type: 'bandpass', f: 2600, f2: 900, q: 0.8, g: 0.1 * amp * (0.3 + this.spool), len: 0.16, atk: 0.01 }); } this.gear = p.gear; }
    this.spool += (th * (0.25 + 0.75 * p.rpm) - this.spool) * Math.min(1, dt * (th > 0.2 ? 1.8 : 3.5)); if (this.thr > 0.5 && th < 0.2 && this.spool > 0.42) { this.hit(this.fx, t + 0.01, { type: 'bandpass', f: 3400, f2: 1100, q: 1.1, g: 0.2 * amp * this.spool, len: 0.36, atk: 0.012 }); } this.thr = th;
    const f = (14 + p.rpm * 40 + bo * 5) * (p.kind === 20 ? 1.62 : 1) /* 機車轉速高，聲音比較尖 */, load = clamp(th * 0.85 + bo * 0.4, 0, 1); for (const k of ['hot', 'hot2', 'soft']) set(E[k].f, f, 0.045); set(E.sub.f, f * 2, 0.045); set(E.whine.f, f * 23, 0.05); set(E.turbo.f, 1500 + this.spool * 5200, 0.08);
    set(E.hot.a, 0.5 * load); set(E.hot2.a, 0.32 * load); set(E.soft.a, 0.55 - 0.3 * load); set(E.whine.a, 0.012 + 0.02 * p.rpm); set(E.turbo.a, 0.022 * this.spool ** 2 + 0.012 * bo); set(E.lp, 300 + p.rpm * 900 + load * 1700 + bo * 1400);
    E.out.cancelScheduledValues(t); set(E.out, (0.14 + 0.14 * load + 0.04 * p.rpm) * amp * cutK, cutK < 1 ? 0.012 : 0.07); if (cutK < 1) this.ut = t + 0.05; // 斷油持續約 80 毫秒
    set(B.intake.a, 0.09 * load * p.rpm * amp); set(B.intake.fl[0].frequency, 240 + p.rpm * 420); set(B.nitro.a, 0.2 * bo * amp, 0.09); set(B.nitro.fl[0].frequency, 500 + 900 * bo + 300 * p.rpm);
    const sl = clamp((p.slip - 2.2) / 8, 0, 1) * clamp(sp / 6, 0, 1); set(B.skid.a, sl * (0.34 - 0.14 * wet)); set(B.skid2.a, sl * (0.26 - 0.16 * wet)); set(B.skid.fl[0].frequency, 760 + sp * 7 + sl * 180); set(B.skid2.fl[0].frequency, 1450 + sp * 9 + sl * 300);
    set(B.wind.a, Math.min(0.17, sp * sp * 6e-5 + sp * 0.0008), 0.12); set(B.wind.fl[0].frequency, 380 + sp * 9); set(B.spray.a, Math.min(0.045, sp * 0.0011) * wet + sl * 0.04 * wet, 0.1); set(B.rain.a, B.rec ? 0 : rain * 0.022, 0.3); set(B.roof.a, B.rec || p.foot ? 0 : rain * 0.05, 0.3); if (B.rec) { set(B.rec.a, rain * 0.09, 0.3); set(B.rec.fl[0].frequency, p.foot ? 6500 : 2800, 0.3); }
    if (wet > 0.3) { const w = this.puddleAt(p.x, p.z) > 0.52 ? 1 : 0; if (w && !this.puddle && sp > 7 && t > this.splashT) { this.splash(clamp((sp - 7) / 32, 0, 1)); this.splashT = t + 0.4; } this.puddle = w; }
    // 回收：換掉的電台、已安靜的警笛
    while (this.groups.length && this.groups[0].dead < t) for (const n of this.groups.shift().all) n.disconnect(); const s = this.sir; if (s && s.quiet && t - s.quiet > 2) { for (const o of s.src) o.stop(); for (const n of s.all) n.disconnect(); this.sir = null; this.live -= s.n; }
  }
}

// 聲音出錯時只記錄，不往外丟：音效絕不能讓畫面停住
for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(Audio.prototype))) if (k !== 'constructor' && typeof d.value === 'function') { const f = d.value, seen = new Set(); Audio.prototype[k] = function (...a) { try { return f.apply(this, a); } catch (e) { if (!seen.has(e.message)) { seen.add(e.message); console.error('音效', k, e); } } }; }
