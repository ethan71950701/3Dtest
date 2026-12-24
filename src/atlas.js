// 所有招牌、廣告都在 Canvas 2D 現場繪製，合成一張 4096x2048 圖集。
// 品牌與標語皆為虛構。
export const TILE = { PORTRAIT: 0, LAND: 8, VERT: 12, HORI: 28, COUNT: 44 };
const W = 4096, H = 2048;
const CJK = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Hiragino Sans","WenQuanYi Zen Hei",sans-serif';
const LAT = '"Chakra Petch","Rajdhani","Arial Narrow",Impact,sans-serif';

export function tileRect(i) {
  if (i < 8) return [i * 512, 0, 512, 1024];
  if (i < 12) return [(i - 8) * 1024, 1024, 1024, 512];
  if (i < 28) return [(i - 12) * 128, 1536, 128, 512];
  const k = i - 28;
  return [2048 + (k % 4) * 512, 1536 + Math.floor(k / 4) * 128, 512, 128];
}

const VERT = [
  ['拉麵', '#ff3b30', '#fff2c9'], ['義體診所', '#05d9e8', '#eaffff'], ['酒場', '#ff2a6d', '#ffd1e0'], ['當舖', '#fcee0a', '#fcee0a'],
  ['神經改造', '#b14aed', '#f0d9ff'], ['旅館', '#ff7b00', '#ffe2bf'], ['深夜藥局', '#19ff9c', '#dbffee'], ['ホテル', '#ff2a6d', '#ffffff'],
  ['卡拉OK', '#05d9e8', '#ffffff'], ['麻雀', '#ff3b30', '#ff8a80'], ['記憶買賣', '#fcee0a', '#fffbd0'], ['茶室', '#19ff9c', '#c8ffe6'],
  ['사이버', '#4d7cff', '#dfe8ff'], ['刺青', '#ff2a6d', '#ff9ec0'], ['ラーメン', '#ff7b00', '#fff0d9'], ['機車行', '#05d9e8', '#baf8ff'],
];
const HORI = [
  ['HALCYON COLA', '#ff3b30'], ['九龍電子', '#fcee0a'], ['OBLIVION BAR', '#ff2a6d'], ['VANTA MOTORS', '#ffffff'],
  ['24H 便利', '#19ff9c'], ['RED LOTUS', '#ff2a6d'], ['CORTEXA', '#05d9e8'], ['銀河證券', '#ff7b00'],
  ['MOONLIT MOTEL', '#b14aed'], ['ZENITH BIO', '#19ff9c'], ['NOODLE 88', '#ff7b00'], ['夜市 NIGHT MKT', '#fcee0a'],
  ['ICHOR CLINIC', '#ff3b30'], ['黑潮重工', '#05d9e8'], ['AFTERGLOW', '#ff2a6d'], ['DATA PAWN 質', '#4d7cff'],
];

function fit(g, text, fam, weight, maxW, maxH) {
  let s = maxH;
  g.font = `${weight} ${s}px ${fam}`;
  const w = g.measureText(text).width;
  if (w > maxW) s *= maxW / w;
  g.font = `${weight} ${s}px ${fam}`;
  return s;
}
function glow(g, color, blur, fn) {
  g.save(); g.shadowColor = color; g.shadowBlur = blur; fn(); fn(); g.restore(); fn();
}
function halftone(g, x, y, w, h, color, step = 14) {
  g.fillStyle = color;
  for (let j = 0; j < h; j += step) for (let i = 0; i < w; i += step) {
    const r = (step * 0.46) * (j / h);
    g.beginPath(); g.arc(x + i + ((j / step) % 2) * step * 0.5, y + j, r, 0, 7); g.fill();
  }
}
function lin(g, x0, y0, x1, y1, stops) {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => q.addColorStop(o, c));
  return q;
}
function micro(g, x, y, lines, color, size = 16) {
  g.fillStyle = color; g.font = `600 ${size}px ${LAT}`; g.textAlign = 'left';
  lines.forEach((l, i) => g.fillText(l, x, y + i * size * 1.3));
}

const portraits = [
  // 0 巨眼：義眼廣告
  (g) => {
    g.fillStyle = lin(g, 0, 0, 0, 1024, [[0, '#1b0230'], [0.5, '#7a0b4f'], [1, '#ff2a6d']]); g.fillRect(0, 0, 512, 1024);
    halftone(g, 0, 640, 512, 384, 'rgba(255,190,90,.5)');
    g.save(); g.translate(256, 420);
    g.beginPath(); g.moveTo(-235, 10); g.quadraticCurveTo(0, -210, 235, -20); g.quadraticCurveTo(20, 170, -235, 10); g.closePath();
    g.fillStyle = '#ffe9f2'; g.fill(); g.save(); g.clip();
    const r = g.createRadialGradient(0, -10, 10, 0, -10, 118); r.addColorStop(0, '#fff'); r.addColorStop(0.18, '#001018'); r.addColorStop(0.36, '#00313c'); r.addColorStop(0.4, '#05d9e8'); r.addColorStop(0.85, '#0077a8'); r.addColorStop(1, '#001c2c');
    g.fillStyle = r; g.beginPath(); g.arc(0, -10, 118, 0, 7); g.fill();
    g.strokeStyle = '#bffcff'; for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; g.lineWidth = i % 4 ? 2 : 5; g.beginPath(); g.moveTo(Math.cos(a) * 62, -10 + Math.sin(a) * 62); g.lineTo(Math.cos(a) * 98, -10 + Math.sin(a) * 98); g.stroke(); }
    g.restore();
    g.lineWidth = 16; g.strokeStyle = '#12001c'; g.beginPath(); g.moveTo(-245, 16); g.quadraticCurveTo(0, -224, 248, -30); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#05d9e8'; g.beginPath(); g.arc(0, -10, 150, -0.9, 0.7); g.stroke(); g.beginPath(); g.arc(0, -10, 172, 2.2, 4.2); g.stroke();
    g.restore();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `900 104px ${CJK}`; g.fillText('看見未來', 256, 770);
    g.fillStyle = '#fcee0a'; g.font = `700 58px ${LAT}`; g.fillText('CORTEXA OPTICS', 256, 850, 460);
    micro(g, 40, 60, ['MODEL 07 / 12K IRIS', 'ZERO LATENCY'], '#ff9ec0', 22);
  },
  // 1 汽水
  (g) => {
    g.fillStyle = '#e8102a'; g.fillRect(0, 0, 512, 1024);
    g.fillStyle = '#ff5a1f'; for (let i = 0; i < 18; i++) { g.save(); g.translate(256, 500); g.rotate(i / 18 * 6.283); g.beginPath(); g.moveTo(0, 0); g.lineTo(-70, -900); g.lineTo(70, -900); g.fill(); g.restore(); }
    g.save(); g.translate(256, 500); g.rotate(-0.16);
    g.fillStyle = lin(g, -120, 0, 120, 0, [[0, '#5a6a78'], [0.2, '#ffffff'], [0.45, '#b9c8d2'], [0.8, '#f4fbff'], [1, '#4b5964']]);
    g.beginPath(); g.roundRect(-120, -230, 240, 460, 34); g.fill();
    g.fillStyle = lin(g, -120, 0, 120, 0, [[0, '#003a44'], [0.25, '#07e3f2'], [0.6, '#00a4b8'], [1, '#002b33']]); g.fillRect(-120, -185, 240, 370);
    g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.textAlign = 'center'; fit(g, 'HALCYON', LAT, 700, 340, 150); g.fillText('HALCYON', 0, 40);
    g.restore();
    g.textAlign = 'center'; glow(g, '#fff', 20, () => { g.fillStyle = '#fff'; g.font = `900 120px ${CJK}`; g.fillText('爽到斷線', 256, 900); });
    g.fillStyle = '#fcee0a'; g.font = `700 56px ${LAT}`; g.fillText('DRINK THE VOLTAGE', 256, 975, 460);
    g.fillStyle = '#fff'; g.font = `900 92px ${CJK}`; g.fillText('電解可樂', 256, 130);
  },
  // 2 跑車
  (g) => {
    g.fillStyle = lin(g, 0, 0, 0, 1024, [[0, '#04102b'], [0.45, '#0a5a8a'], [0.62, '#ff6a3d'], [0.63, '#050814'], [1, '#0a1230']]); g.fillRect(0, 0, 512, 1024);
    g.fillStyle = lin(g, 0, 260, 0, 640, [[0, '#fff27a'], [1, '#ff2a6d']]); g.beginPath(); g.arc(256, 480, 180, 0, 7); g.fill();
    g.fillStyle = '#0a4a74'; for (let i = 0; i < 6; i++) g.fillRect(60, 500 + i * 24, 392, 4 + i * 2);
    g.strokeStyle = '#05d9e8'; g.lineWidth = 3; for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(256 + i * 22, 645); g.lineTo(256 + i * 130, 1024); g.stroke(); } for (let i = 0; i < 9; i++) { const y = 645 + Math.pow(i / 8, 2) * 379; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.fillStyle = '#0b0b12'; g.beginPath(); g.moveTo(70, 740); g.lineTo(100, 660); g.lineTo(170, 600); g.lineTo(342, 600); g.lineTo(412, 660); g.lineTo(442, 740); g.lineTo(430, 800); g.lineTo(82, 800); g.fill();
    glow(g, '#ff003c', 40, () => { g.fillStyle = '#ff4060'; g.fillRect(92, 700, 328, 12); });
    g.textAlign = 'center'; g.fillStyle = '#fff'; fit(g, 'VANTA R', LAT, 700, 430, 170); g.fillText('VANTA R', 256, 190);
    g.fillStyle = '#fcee0a'; g.font = `900 64px ${CJK}`; g.fillText('零百 1.2 秒', 256, 930);
  },
  // 3 半機械臉
  (g) => {
    g.fillStyle = lin(g, 0, 0, 512, 0, [[0, '#ffd400'], [1, '#ff9d00']]); g.fillRect(0, 0, 512, 1024);
    g.fillStyle = '#111'; g.fillRect(0, 0, 512, 44); g.fillRect(0, 980, 512, 44);
    g.save(); g.translate(256, 470);
    const face = () => { g.beginPath(); g.moveTo(0, -270); g.bezierCurveTo(190, -270, 200, -90, 178, 40); g.bezierCurveTo(165, 150, 70, 250, 0, 262); g.bezierCurveTo(-70, 250, -165, 150, -178, 40); g.bezierCurveTo(-200, -90, -190, -270, 0, -270); g.closePath(); };
    face(); g.fillStyle = '#141414'; g.fill(); g.save(); g.clip(); g.fillStyle = '#f04a23'; g.fillRect(0, -300, 220, 600);
    g.strokeStyle = '#ffd400'; g.lineWidth = 5; [[-150, -120, -30, -120], [-160, 60, -60, 60], [-60, 60, -20, 130], [-130, -10, -90, -10], [-90, -200, -90, -120]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); g.beginPath(); g.arc(c, d, 8, 0, 7); g.stroke(); });
    g.restore();
    g.fillStyle = '#05d9e8'; g.beginPath(); g.arc(-82, -30, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-82, -30, 13, 0, 7); g.fill();
    g.fillStyle = '#141414'; g.beginPath(); g.moveTo(44, -30); g.quadraticCurveTo(84, -66, 130, -34); g.quadraticCurveTo(84, -8, 44, -30); g.fill();
    g.fillStyle = '#b3001b'; g.beginPath(); g.moveTo(-60, 150); g.quadraticCurveTo(0, 118, 60, 150); g.quadraticCurveTo(0, 196, -60, 150); g.fill();
    g.restore();
    g.textAlign = 'center'; g.fillStyle = '#111'; g.font = `900 112px ${CJK}`; g.fillText('換一張臉', 256, 860); g.font = `700 60px ${LAT}`; g.fillText('ICHOR CLINIC', 256, 940);
    g.font = `700 86px ${LAT}`; g.fillText('BE  NEW', 256, 140);
  },
  // 4 拉麵
  (g) => {
    g.fillStyle = '#05211f'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#0c5b50'; g.beginPath(); g.arc(256, 560, 240, 0, 7); g.fill();
    g.strokeStyle = 'rgba(190,255,235,.7)'; g.lineWidth = 12; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.beginPath(); for (let y = 0; y < 220; y += 6) { const x = 150 + i * 70 + Math.sin(y * 0.04 + i) * 20; y ? g.lineTo(x, 500 - y) : g.moveTo(x, 500); } g.stroke(); }
    g.fillStyle = '#ffce5c'; g.beginPath(); g.ellipse(256, 560, 190, 54, 0, 0, 7); g.fill(); g.strokeStyle = '#fff0b3'; g.lineWidth = 8; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(120 + i * 34, 575, 40, 3.5, 5.9); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(330, 548, 44, 26, 0, 0, 7); g.fill(); g.fillStyle = '#ff9500'; g.beginPath(); g.ellipse(330, 548, 22, 14, 0, 0, 7); g.fill();
    g.fillStyle = '#e8202a'; g.beginPath(); g.moveTo(60, 566); g.quadraticCurveTo(80, 770, 190, 780); g.lineTo(322, 780); g.quadraticCurveTo(432, 770, 452, 566); g.quadraticCurveTo(256, 660, 60, 566); g.fill();
    g.strokeStyle = '#ff7b00'; g.lineWidth = 12; g.beginPath(); g.moveTo(300, 540); g.lineTo(470, 250); g.moveTo(330, 540); g.lineTo(500, 280); g.stroke();
    glow(g, '#19ff9c', 34, () => { g.textAlign = 'center'; g.fillStyle = '#d8fff0'; g.font = `900 190px ${CJK}`; g.fillText('深夜', 200, 210); });
    g.fillStyle = '#fcee0a'; g.font = `900 100px ${CJK}`; g.textAlign = 'center'; g.fillText('合成拉麵', 256, 900); g.font = `700 56px ${LAT}`; g.fillText('NOODLE 88 — LV.B2', 256, 975, 460);
  },
  // 5 錦鯉
  (g) => {
    g.fillStyle = lin(g, 0, 0, 0, 1024, [[0, '#001233'], [1, '#00507a']]); g.fillRect(0, 0, 512, 1024);
    g.strokeStyle = 'rgba(5,217,232,.55)'; g.lineWidth = 5; for (let j = 0; j < 15; j++) for (let i = 0; i < 6; i++) for (let r = 18; r < 54; r += 16) { g.beginPath(); g.arc(i * 100 + (j % 2) * 50, 1040 - j * 26, r, Math.PI, 0); g.stroke(); }
    const koi = (x, y, rot, c) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#fff4e8'; g.beginPath(); g.moveTo(0, -170); g.bezierCurveTo(80, -130, 70, 40, 10, 130); g.quadraticCurveTo(70, 190, 60, 240); g.quadraticCurveTo(10, 200, 0, 160); g.quadraticCurveTo(-30, 210, -70, 220); g.quadraticCurveTo(-50, 170, -8, 130); g.bezierCurveTo(-70, 40, -80, -130, 0, -170); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(4, -90, 44, 46, 0, 0, 7); g.ellipse(-8, 30, 34, 50, 0.3, 0, 7); g.fill(); g.beginPath(); g.moveTo(52, -70); g.quadraticCurveTo(140, -40, 120, 20); g.quadraticCurveTo(80, 0, 50, -20); g.fill(); g.beginPath(); g.moveTo(-52, -70); g.quadraticCurveTo(-140, -40, -120, 20); g.quadraticCurveTo(-80, 0, -50, -20); g.fill(); g.restore(); };
    koi(180, 330, 0.5, '#ff3b1f'); koi(330, 600, -2.5, '#ff2a6d');
    g.fillStyle = '#fff'; g.font = `900 130px ${CJK}`; g.textAlign = 'center'; ['紅', '蓮'].forEach((c, i) => g.fillText(c, 420, 160 + i * 140)); g.fillStyle = '#ff9ec0'; g.font = `700 74px ${LAT}`; g.fillText('RED LOTUS', 256, 940);
  },
  // 6 夢境膠囊
  (g) => {
    g.fillStyle = lin(g, 0, 0, 512, 1024, [[0, '#ff71ce'], [0.5, '#b967ff'], [1, '#01cdfe']]); g.fillRect(0, 0, 512, 1024);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; for (let r = 90; r < 700; r += 54) { g.beginPath(); g.arc(256, 480, r, 0, 7); g.stroke(); }
    g.save(); g.translate(256, 480); g.rotate(0.7); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-78, -210, 156, 420, 78); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff003c'; g.fillRect(-78, 0, 156, 220); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-52, -180, 26, 360); g.restore(); g.restore();
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `900 120px ${CJK}`; g.fillText('夢境膠囊', 256, 160); g.fillStyle = '#1a0033'; g.font = `700 70px ${LAT}`; g.fillText('SLEEP IS A PRODUCT', 256, 880, 460); g.font = `900 52px ${CJK}`; g.fillText('一顆 8 小時・無副作用*', 256, 955, 470);
  },
  // 7 徵兵風企業海報
  (g) => {
    g.fillStyle = '#08090c'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#ff003c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 0); g.lineTo(512, 420); g.lineTo(0, 700); g.fill();
    g.strokeStyle = '#08090c'; g.lineWidth = 26; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(120 + i * 26, 470 - i * 14); g.lineTo(256, 200 + i * 52); g.lineTo(392 - i * 26, 470 - i * 14); g.stroke(); }
    g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `900 134px ${CJK}`; g.fillText('黑潮', 44, 800); g.fillText('重工', 44, 935); g.fillStyle = '#ff003c'; g.font = `700 48px ${LAT}`; g.fillText('KUROSHIO', 316, 742, 176); g.fillText('HEAVY', 316, 792, 176);
    micro(g, 46, 985, ['SECURITY IS A SUBSCRIPTION'], '#9aa3ad', 26);
  },
];

const lands = [
  (g) => { g.fillStyle = '#fcee0a'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#0a0a0a'; g.fillRect(0, 392, 1024, 120); for (let i = 0; i < 26; i++) { g.fillStyle = '#fcee0a'; g.beginPath(); g.moveTo(i * 80, 470); g.lineTo(i * 80 + 40, 470); g.lineTo(i * 80 + 10, 512); g.lineTo(i * 80 - 30, 512); g.fill(); } g.fillStyle = '#0a0a0a'; g.textAlign = 'left'; g.font = `900 210px ${CJK}`; g.fillText('你值得', 40, 230); g.font = `900 120px ${CJK}`; g.fillText('更好的器官', 44, 365); g.fillStyle = '#fcee0a'; g.font = `700 52px ${LAT}`; g.fillText('ICHOR CLINIC  //  0% APR', 44, 446); g.fillStyle = '#0a0a0a'; g.beginPath(); g.arc(860, 190, 120, 0, 7); g.fill(); g.fillStyle = '#ff003c'; g.fillRect(838, 105, 44, 170); g.fillRect(775, 168, 170, 44); },
  (g) => { // 交易所電視牆：K 線、成交量、跑馬報價
    g.fillStyle = lin(g, 0, 0, 1024, 512, [[0, '#0b0216'], [0.55, '#030913'], [1, '#01050a']]); g.fillRect(0, 0, 1024, 512); g.strokeStyle = 'rgba(5,217,232,.17)'; g.lineWidth = 2; for (let i = 0; i < 17; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.moveTo(0, i * 64); g.lineTo(1024, i * 64); g.stroke(); }
    const T = trend(44, 700, 250, 0.4); T.forEach(([x, y], i) => { const up = i % 5 !== 2 && i % 7 !== 4, c = up ? '#19ff9c' : '#ff2a6d', h = 16 + (i * 29) % 34; g.fillStyle = c; g.fillRect(30 + x, 146 + y - h, 2, h * 2); g.fillRect(26 + x, 146 + y - h * 0.5, 10, h); g.globalAlpha = 0.32; g.fillRect(26 + x, 440 - (12 + (i * 47) % 52), 10, 12 + (i * 47) % 52); g.globalAlpha = 1; });
    glow(g, '#05d9e8', 16, () => { poly(g, T.map(([x, y]) => [30 + x, 126 + y])); g.strokeStyle = '#05d9e8'; g.lineWidth = 5; g.stroke(); });
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `900 96px ${CJK}`; tube(g, '銀河證券', 30, 66, '#ff2a6d', '#ffe1ec', 6); led(g, 'KRS 2088.7', 470, 24, 330, 72, '#fcee0a', false, 6);
    g.textBaseline = 'alphabetic'; [['VNT', '+4.20', 1], ['ICHR', '-1.87', 0], ['HLCN', '+0.66', 1], ['CRTX', '+9.03', 1], ['ZNTH', '-3.41', 0], ['OBLV', '-0.08', 0], ['HCH', '+2.15', 1]].forEach(([n, v, u], i) => { const y = 142 + i * 44; g.fillStyle = u ? 'rgba(25,255,156,.09)' : 'rgba(255,42,109,.12)'; g.fillRect(780, y - 28, 220, 36); g.font = `700 28px ${LAT}`; g.fillStyle = '#cfe9ee'; g.fillText(n, 790, y); g.textAlign = 'right'; g.fillStyle = u ? '#19ff9c' : '#ff5a86'; g.fillText(v, 992, y); g.textAlign = 'left'; });
    g.fillStyle = '#ff2a6d'; g.fillRect(0, 458, 1024, 3); led(g, '▲ 義體股全面走揚   ▼ 記憶期貨崩跌', 10, 466, 1004, 40, '#ff7b00', true, 2); scan(g, 1024, 512, 0.22); },
  (g) => { g.fillStyle = lin(g, 0, 0, 1024, 512, [[0, '#2b0056'], [0.6, '#ff2a6d'], [1, '#ff9d00']]); g.fillRect(0, 0, 1024, 512); g.save(); g.translate(740, 270); g.fillStyle = '#e4002b'; g.beginPath(); g.moveTo(-230, 0); g.bezierCurveTo(-150, -70, -70, -140, -30, -120); g.quadraticCurveTo(0, -100, 30, -120); g.bezierCurveTo(80, -140, 170, -70, 240, 0); g.bezierCurveTo(140, 130, -130, 140, -230, 0); g.fill(); g.fillStyle = '#17000a'; g.beginPath(); g.moveTo(-180, 0); g.quadraticCurveTo(0, -50, 190, 0); g.quadraticCurveTo(0, 60, -180, 0); g.fill(); g.fillStyle = '#fff'; for (let i = -4; i < 4; i++) g.fillRect(i * 34 + 2, -26, 30, 22); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-60, 78, 70, 12, 0.12, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `900 150px ${CJK}`; g.fillText('說出來', 40, 210); g.fillStyle = '#fcee0a'; g.font = `700 78px ${LAT}`; g.fillText('OBLIVION BAR', 44, 310, 460); g.fillStyle = '#fff'; g.font = `700 52px ${CJK}`; g.fillText('忘掉它', 46, 400); },
  (g) => { // 雲上住宅：夜霧裡的塔樓剖面
    g.fillStyle = lin(g, 0, 0, 0, 512, [[0, '#0a0418'], [0.6, '#2a0838'], [1, '#7a1038']]); g.fillRect(0, 0, 1024, 512); g.fillStyle = lin(g, 0, 90, 0, 420, [[0, '#ff2a6d'], [1, 'rgba(255,123,0,.15)']]); g.beginPath(); g.arc(780, 250, 172, 0, 7); g.fill(); g.fillStyle = 'rgba(10,4,24,.9)'; for (let i = 0; i < 9; i++) g.fillRect(600, 262 + i * 20, 360, 3 + i * 1.5);
    [[600, 330, 58], [668, 210, 64], [742, 92, 78], [830, 180, 60], [900, 280, 90]].forEach(([x, y, w], n) => { g.fillStyle = '#07040f'; g.fillRect(x, y, w, 512 - y); g.strokeStyle = n === 2 ? '#05d9e8' : 'rgba(5,217,232,.35)'; g.lineWidth = n === 2 ? 4 : 2; g.strokeRect(x, y, w, 520 - y); for (let k = 0; k < (512 - y) / 14; k++) for (let m = 0; m < w / 12 - 1; m++) { const v = (k * 7 + m * 13 + n * 5) % 11; if (v < 4) { g.fillStyle = v === 0 ? '#ff2a6d' : v === 1 ? '#fcee0a' : '#05d9e8'; g.globalAlpha = 0.35 + v * 0.16; g.fillRect(x + 6 + m * 12, y + 8 + k * 14, 6, 6); } } g.globalAlpha = 1; });
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `900 168px ${CJK}`; tube(g, '住上來', 36, 140, '#05d9e8', '#eaffff', 9); g.textBaseline = 'alphabetic'; g.fillStyle = '#fcee0a'; g.font = `700 74px ${LAT}`; g.fillText('SKYLINE HABITAT', 42, 320, 520); g.fillStyle = '#ff5a86'; g.font = `900 60px ${CJK}`; g.fillText('雲上 200 層起', 42, 410); micro(g, 44, 462, ['AIR INCLUDED ABOVE LEVEL 140 *'], '#8fd9e4', 24); },
];

// 霓虹燈管字：空心外框 + 亮芯，帶紅青色差；dead = 熄掉的字
function tube(g, text, x, y, c, core = '#fff', w = 7, dead = -1) {
  const ch = [...text], ws = ch.map((k) => g.measureText(k).width); let q = x - (g.textAlign === 'center' ? ws.reduce((a, b) => a + b, 0) / 2 : 0); const al = g.textAlign; g.textAlign = 'left'; g.lineJoin = 'round';
  ch.forEach((k, n) => {
    if (n === dead) { g.strokeStyle = '#2a1a22'; g.lineWidth = w * 0.6; g.strokeText(k, q, y); q += ws[n]; return; }
    g.globalAlpha = 0.5; g.lineWidth = w * 0.5; g.strokeStyle = '#ff003c'; g.strokeText(k, q - 3, y); g.strokeStyle = '#00f0ff'; g.strokeText(k, q + 3, y); g.globalAlpha = 1;
    glow(g, c, w * 2.4, () => { g.strokeStyle = c; g.lineWidth = w; g.strokeText(k, q, y); }); g.strokeStyle = core; g.lineWidth = w * 0.3; g.strokeText(k, q, y); q += ws[n];
  }); g.textAlign = al;
}
// 大看板共用的螢幕質感：壞掉的水平錯位、色差、面板接縫、暗角與角落小字
function panelFx(g, src, w, h, i) {
  const rnd = (k) => { const v = Math.sin(k * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let k = 0; k < 7; k++) { const y = Math.floor(rnd(k) * h * 0.94), t = 4 + Math.floor(rnd(k + 20) * h * 0.022), dx = Math.round((rnd(k + 40) - 0.5) * w * 0.12); g.drawImage(src, 0, y, w, t, dx, y, w, t); g.globalCompositeOperation = 'screen'; g.fillStyle = k % 2 ? 'rgba(0,240,255,.16)' : 'rgba(255,0,60,.2)'; g.fillRect(0, y, w, t); g.globalCompositeOperation = 'source-over'; }
  g.globalCompositeOperation = 'multiply'; const q = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.56); q.addColorStop(0, '#fff'); q.addColorStop(1, '#4a3f58'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(0,0,0,.42)'; for (let x = 128; x < w; x += 128) g.fillRect(x - 1, 0, 2, h); for (let y = 128; y < h; y += 128) g.fillRect(0, y - 1, w, 2); for (let k = 0; k < 3; k++) { const x = Math.floor(rnd(k + 60) * w / 128) * 128, y = Math.floor(rnd(k + 70) * h / 128) * 128; g.fillStyle = `rgba(0,0,0,${0.18 + rnd(k + 80) * 0.3})`; g.fillRect(x, y, 128, 128); }
  g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 16; k++) g.fillRect(w - 92 + k * 5, 16, k % 3 ? 2 : 3, 22); scan(g, w, h, 0.24);
}
function scan(g, w, h, a = 0.35) { g.fillStyle = `rgba(0,0,0,${a})`; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6); }
// 點陣跑馬燈：先縮小畫字，再逐點放大
function led(g, text, x, y, w, h, c, cj, dot = 4) {
  const W2 = Math.floor(w / dot), H2 = Math.floor(h / dot), cv = document.createElement('canvas'); cv.width = W2; cv.height = H2; const q = cv.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; fit(q, text, cj ? CJK : LAT, cj ? 900 : 700, W2 - 2, H2 * 0.98); q.fillText(text, W2 / 2, H2 * 0.54); const d = q.getImageData(0, 0, W2, H2).data;
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const v = d[(j * W2 + i) * 4 + 3] / 255; g.globalAlpha = v > 0.4 ? 1 : 0.13; g.fillStyle = v > 0.4 ? c : '#5a3a4a'; g.beginPath(); g.arc(x + (i + 0.5) * dot, y + (j + 0.5) * dot, dot * (v > 0.4 ? 0.44 : 0.26), 0, 7); g.fill(); } g.globalAlpha = 1;
}
// 走勢線：回傳折線座標，供看板與招牌共用
const trend = (n, w, h, seed = 0) => { const a = []; let y = h * 0.82; for (let i = 0; i <= n; i++) { y += Math.sin(i * 1.7 + seed) * h * 0.09 + Math.cos(i * 0.61 + seed) * h * 0.07 - h * 0.62 / n; a.push([i / n * w, Math.max(h * 0.06, Math.min(h * 0.94, y))]); } return a; };
const poly = (g, a) => { g.beginPath(); a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
const cutBox = (g, x, y, w, h, k) => poly(g, [[x, y], [x + w - k, y], [x + w, y + k], [x + w, y + h], [x + k, y + h], [x, y + h - k], [x, y]]);

// 直式招牌：每塊輪流用不同做法，沒有整片色塊
function drawVert(g, [text, c, t], i) {
  const chars = text === '卡拉OK' ? ['卡', '拉', 'O', 'K'] : [...text], st = i % 5; g.fillStyle = '#07050b'; g.fillRect(0, 0, 128, 512); g.textAlign = 'center'; g.textBaseline = 'middle';
  const top = st === 3 ? 74 : 30, bot = st === 1 ? 452 : 486, step = (bot - top) / chars.length, s = Math.min(st === 1 ? 84 : 88, step * 0.86), each = (fn) => chars.forEach((ch, n) => fn(ch, top + step * (n + 0.5), n)); g.font = `900 ${s}px ${CJK}`;
  const rim = (w = 4) => glow(g, c, 9, () => { g.strokeStyle = c; g.lineWidth = w; cutBox(g, 8, 8, 112, 496, 20); g.stroke(); });
  if (st === 0) { each((ch, y, n) => tube(g, ch, 64, y, c, '#fff', 5, i % 10 === 5 && n === chars.length - 1 ? 0 : -1)); rim(4); }
  else if (st === 1) { // 直立燈箱：漸層背光、刮痕、底部編號
    g.save(); cutBox(g, 6, 6, 116, 500, 18); g.clip(); g.fillStyle = lin(g, 0, 0, 0, 512, [[0, c], [0.55, c], [1, '#050308']]); g.globalAlpha = 0.62; g.fillRect(0, 0, 128, 512); g.globalAlpha = 1; g.fillStyle = 'rgba(6,4,9,.4)'; for (let n = 0; n < 46; n++) g.fillRect((n * 41) % 128, (n * 97) % 512, 2 + (n * 5) % 13, 2); g.restore();
    each((ch, y) => { g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,5,12,.85)'; g.strokeText(ch, 64, y); g.fillStyle = '#fff'; g.fillText(ch, 64, y); }); g.fillStyle = c; for (let n = 0; n < 12; n++) g.fillRect(24 + n * 7, 470, n % 3 ? 2 : 4, 20);
  } else if (st === 2) { each((ch, y) => led(g, ch, 12, y - 50, 104, Math.min(100, step), c, true, 4)); g.fillStyle = c; for (const y of [10, 498]) for (let n = 0; n < 9; n++) g.fillRect(10 + n * 12.5, y, 8, 4); }
  else if (st === 3) { glow(g, c, 12, () => each((ch, y) => { g.fillStyle = t; g.fillText(ch, 64, y); })); glow(g, c, 9, () => { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(64, 38, 22, 0.5, 5.8); g.stroke(); g.beginPath(); g.moveTo(14, 74); g.lineTo(14, 470); g.lineTo(34, 498); g.lineTo(114, 498); g.stroke(); }); g.fillStyle = c; g.fillRect(58, 32, 12, 12); }
  else { g.fillStyle = c; g.globalAlpha = 0.13; g.fillRect(16, 0, 96, 512); g.globalAlpha = 1; each((ch, y) => tube(g, ch, 64, y, c, '#fff', 4)); glow(g, c, 9, () => { g.strokeStyle = c; g.lineWidth = 4; for (const x of [12, 116]) { g.beginPath(); g.moveTo(x, x < 60 ? 10 : 60); g.lineTo(x, x < 60 ? 452 : 502); g.stroke(); } }); }
  scan(g, 128, 512, 0.2); g.textBaseline = 'alphabetic';
}
function drawHori(g, [text, c], i) {
  const cj = /[^\x00-\x7f]/.test(text), F = (mw, mh) => fit(g, text, cj ? CJK : LAT, cj ? 900 : 700, mw, mh), code = `${(i * 37 + 11) % 90 + 10}-${(i * 131) % 900 + 100}`;
  g.fillStyle = '#07050b'; g.fillRect(0, 0, 512, 128); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (text === '銀河證券') { // 交易所：走勢線穿過空心燈管字，右側是報價點陣
    g.fillStyle = lin(g, 0, 0, 512, 0, [[0, '#12021c'], [0.6, '#06101c'], [1, '#02060c']]); g.fillRect(0, 0, 512, 128); g.strokeStyle = 'rgba(5,217,232,.16)'; g.lineWidth = 1; for (let k = 0; k < 26; k++) { g.beginPath(); g.moveTo(k * 20, 0); g.lineTo(k * 20, 128); g.stroke(); }
    const t = trend(30, 512, 128, 2); g.save(); poly(g, [...t, [512, 128], [0, 128]]); g.fillStyle = 'rgba(177,74,237,.22)'; g.fill(); g.restore(); glow(g, '#b14aed', 8, () => { poly(g, t); g.strokeStyle = '#b14aed'; g.lineWidth = 2.5; g.stroke(); });
    g.textAlign = 'left'; g.font = `900 72px ${CJK}`; tube(g, '銀河證券', 22, 62, '#ff2a6d', '#ffe1ec', 5); led(g, 'KRS 2088', 338, 20, 156, 36, '#19ff9c', false, 4); led(g, '▲ 4.20%', 338, 62, 156, 30, '#fcee0a', false, 4);
    glow(g, '#05d9e8', 8, () => { cutBox(g, 7, 7, 498, 114, 18); g.strokeStyle = '#05d9e8'; g.lineWidth = 3; g.stroke(); }); g.textBaseline = 'alphabetic'; micro(g, 26, 113, ['GALAXY EXCHANGE  /  24H'], '#05d9e8', 13); scan(g, 512, 128, 0.25); return;
  }
  const st = i % 5;
  if (st === 0) { F(420, 76); tube(g, text, 256, 62, c, '#fff', 5, text.length > 7 && i % 2 === 0 ? 4 : -1); glow(g, c, 8, () => { g.strokeStyle = c; g.lineWidth = 3; cutBox(g, 9, 9, 494, 110, 20); g.stroke(); }); g.fillStyle = c; for (let k = 0; k < 9; k++) g.fillRect(196 + k * 14, 106, 9, 3); }
  else if (st === 1) { // 切角壓克力板，邊緣磨損
    g.save(); cutBox(g, 6, 8, 500, 112, 24); g.clip(); g.fillStyle = lin(g, 0, 0, 0, 128, [[0, c], [1, '#000']]); g.globalAlpha = 0.9; g.fillRect(0, 0, 512, 128); g.globalAlpha = 1; g.fillStyle = 'rgba(6,4,9,.86)'; g.fillRect(0, 0, 74, 128); g.fillRect(0, 100, 512, 28); for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(6,4,9,.5)'; g.fillRect((k * 97) % 512, (k * 53) % 100, 3 + (k * 7) % 22, 2); } g.restore();
    fit(g, text, cj ? CJK : LAT, cj ? 900 : 700, 392, cj ? 76 : 80); g.fillStyle = '#08060c'; g.fillText(text, 288, 56); glow(g, c, 8, () => { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(40, 54, 18, 0.6, 5.6); g.stroke(); g.beginPath(); g.moveTo(40, 40); g.lineTo(40, 68); g.stroke(); }); g.textBaseline = 'alphabetic'; micro(g, 90, 115, [`UNIT ${code}   OPEN ALL NIGHT`], c, 13);
  } else if (st === 2) { led(g, text, 16, 14, 480, 84, c, cj, 4); g.fillStyle = c; for (let k = 0; k < 30; k++) if (k % 7 !== 3) g.fillRect(18 + k * 16, 108, 11, 5); }
  else if (st === 3) { F(400, 80); glow(g, c, 12, () => { g.fillStyle = '#fff'; g.fillText(text, 286, 58); }); glow(g, c, 9, () => { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(80, 106); g.lineTo(360, 106); g.lineTo(374, 116); g.lineTo(498, 116); g.stroke(); poly(g, [[40, 24], [64, 64], [40, 104], [16, 64], [40, 24]]); g.stroke(); }); g.fillStyle = c; g.fillRect(34, 58, 12, 12); }
  else { F(440, 70); g.fillStyle = c; g.globalAlpha = 0.16; g.fillRect(0, 22, 512, 78); g.globalAlpha = 1; tube(g, text, 256, 62, c, '#fff', 4); glow(g, c, 9, () => { g.strokeStyle = c; g.lineWidth = 4; for (const y of [14, 112]) { g.beginPath(); g.moveTo(14, y); g.lineTo(y < 60 ? 420 : 498, y); g.stroke(); } }); g.textBaseline = 'alphabetic'; micro(g, 432, 20, [code], c, 14); }
  scan(g, 512, 128, 0.22); g.textBaseline = 'alphabetic';
}

export function makeAtlas() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: false });
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const rects = [], small = document.createElement('canvas'); small.width = small.height = 16;
  const sg = small.getContext('2d', { willReadFrequently: true }), avg = [];
  for (let i = 0; i < TILE.COUNT; i++) {
    const [x, y, w, h] = tileRect(i);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    if (i < 12) { const T = document.createElement('canvas'); T.width = w; T.height = h; const q = T.getContext('2d'); (i < 8 ? portraits[i] : lands[i - 8])(q); g.drawImage(T, 0, 0); if (i !== 9) panelFx(g, T, w, h, i); } else if (i < 28) drawVert(g, VERT[i - 12], i - 12); else drawHori(g, HORI[i - 28], i - 28);
    g.restore();
    const p = 2; rects.push([(x + p) / W, (y + p) / H, (x + w - p) / W, (y + h - p) / H]);
    sg.imageSmoothingQuality = 'high'; sg.drawImage(cv, x, y, w, h, 0, 0, 16, 16);
    const d = sg.getImageData(0, 0, 16, 16).data; const a = [0, 0, 0];
    for (let k = 0; k < 256; k++) for (let c = 0; c < 3; c++) a[c] += Math.pow(d[k * 4 + c] / 255, 2.2) / 256;
    avg.push(a);
  }
  return { canvas: cv, rects, avg };
}
