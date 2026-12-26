// 極限測試的判斷：用假的顯示卡（升速慢、會發熱）檢查。用法：node limit.mjs /路徑/遊戲
import { pathToFileURL } from 'node:url'; const { probeLimit } = await import(pathToFileURL(process.argv[2] + '/src/limit.js').href);
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log(v ? 'OK  ' : 'FAIL', n, JSON.stringify(x)); };
const names = ['省電', '低', '中', '高', '極致'], P2 = [720, 1080];
/** cost 冷機真實毫秒、drop 發熱後剩幾成、lag 前幾次量測偏慢 */
const sim = async (cost, drop, lag = 0) => { let hot = 1, n = 0, soaked = ''; const r = await probeLimit({ names, P2, say() {}, warm: async () => {}, measure: async (i, j) => cost[i][j] * (n++ < lag ? 1.7 : 1), /* 短時間量：熱了也能衝刺 */ hold: async (i, j) => cost[i][j] / hot, soak: async (i, j, t) => { soaked = t; const a = cost[i][j]; hot = drop; return [a, a / hot, false]; } }); return { b60: r.b60?.name, b30: r.b30?.name, soaked, rows: r.rows, n }; };
const phone = [[6.4, 8], [7.2, 11.4], [9.6, 19.7], [13.4, 26.9], [26.3, 51.8]]; let q = await sim(phone, 0.61, 2);
ok('玩家手機：發熱後建議中 720P，不是高 720P', q.b60 === '中 720P' && q.b30 === '高 720P' && q.soaked === '高 720P', q); ok('升速太慢的格子有重量', q.rows[0][0] === 6.4 && q.rows[0][1] === 8, q.rows[0]);
q = await sim([[5.9, 9.8], [5.8, 10.8], [9.3, 18], [13.1, 26.4], [25.8, 49.1]], 0.7); ok('發熱後守不住 30 幀的極致不列入', q.b60 === '中 720P' && q.b30 === '高 720P', q);
q = await sim(phone, 1); ok('不會發熱：維持原本的最高檔', q.b60 === '高 720P' && q.b30 === '極致 720P', q); q = await sim(phone.map((r) => r.map((x) => x * 6)), 0.7); ok('很慢的裝置：60 幀是無', !q.b60 && !q.b30 && q.soaked === '省電 720P', q); q = await sim(phone.map((r) => r.map((x) => x / 6)), 0.9); ok('很快的裝置：全部撐得住', q.b60 === '極致 1080P' && q.b30 === '極致 1080P', q);
console.log('失敗', bad); process.exitCode = bad ? 1 : 0;
