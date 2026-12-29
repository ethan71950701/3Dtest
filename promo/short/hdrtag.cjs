// 把 HDR 的亮度資料（mdcv、clli）也寫進 MP4 外層，影片與聲音的內容一個位元都不動。
//   node hdrtag.cjs 輸入.mp4 輸出.mp4 806,101     （最後是「最亮,最亮一格平均」，算圖時會印出來）
const fs = require('fs'), [IN, OUT, CLL] = process.argv.slice(2); if (!IN || !OUT || !/^\d+,\d+$/.test(CLL || '')) throw Error('用法：node hdrtag.cjs 輸入.mp4 輸出.mp4 最亮,平均'); if (fs.existsSync(OUT)) throw Error('輸出檔已經存在，先停下來：' + OUT);
const fd = fs.openSync(IN, 'r'), size = fs.fstatSync(fd).size, rd = (o, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, o); return b; };
let top = [], o = 0; while (o + 8 <= size) { const h = rd(o, 16); let n = h.readUInt32BE(0); if (n === 1) n = Number(h.readBigUInt64BE(8)); if (n === 0) n = size - o; top.push({ t: h.toString('latin1', 4, 8), o, n }); o += n; }
const mv = top.find((b) => b.t === 'moov'), md = top.find((b) => b.t === 'mdat'); if (!mv || !md || mv.o > md.o || mv.n > 5e7) throw Error('檔案的排法不認得（moov 要在 mdat 前面）');
const box = (t, d) => { const b = Buffer.alloc(8 + d.length); b.writeUInt32BE(b.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); return b; };
const mdcv = Buffer.alloc(24); [8500, 39850, 6550, 2300, 35400, 14600, 15635, 16450].forEach((v, i) => mdcv.writeUInt16BE(v, i * 2)); mdcv.writeUInt32BE(10000000, 16); mdcv.writeUInt32BE(1, 20);
const clli = Buffer.alloc(4); CLL.split(',').forEach((v, i) => clli.writeUInt16BE(+v, i * 2)); const add = Buffer.concat([box('mdcv', mdcv), box('clli', clli)]);
let done = 0; const IN2 = { moov: 0, trak: 0, mdia: 0, minf: 0, stbl: 0, stsd: 8, hvc1: 78, hev1: 78 };
/** 重建一層盒子：在 hvc1 結尾加上兩個小盒子，位移表整體往後移 */
const build = (b) => { const t = b.toString('latin1', 4, 8), body = b.subarray(8);
  if (t === 'stco') { const d = Buffer.from(body), n = d.readUInt32BE(4); for (let i = 0; i < n; i++) d.writeUInt32BE(d.readUInt32BE(8 + i * 4) + add.length, 8 + i * 4); return box(t, d); }
  if (t === 'co64') { const d = Buffer.from(body), n = d.readUInt32BE(4); for (let i = 0; i < n; i++) d.writeBigUInt64BE(d.readBigUInt64BE(8 + i * 8) + BigInt(add.length), 8 + i * 8); return box(t, d); }
  if (!(t in IN2)) return b; const L = [body.subarray(0, IN2[t])]; let p = IN2[t]; while (p + 8 <= body.length) { const n = body.readUInt32BE(p); if (n < 8) break; const c = body.subarray(p, p + n); if (/mdcv|clli/.test(c.toString('latin1', 4, 8))) throw Error('已經有亮度資料了，不用再加'); L.push(build(c)); p += n; } L.push(body.subarray(p));
  if (t[0] === 'h') { L.push(add); done++; } return box(t, Buffer.concat(L)); };
const moov = build(rd(mv.o, mv.n)); if (done !== 1 || moov.length !== mv.n + add.length) throw Error('沒有找到 HEVC 影片');
const w = fs.openSync(OUT, 'w'); let q = 0; const put = (b) => { fs.writeSync(w, b); }, copy = (a, z) => { for (q = a; q < z; q += 1 << 24) put(rd(q, Math.min(1 << 24, z - q))); }; copy(0, mv.o); put(moov); copy(mv.o + mv.n, size); fs.closeSync(w); console.log('完成', OUT, fs.statSync(OUT).size);
