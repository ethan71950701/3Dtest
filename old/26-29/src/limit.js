// 極限測試的流程與判斷（不碰畫面，方便單獨測試）：先暖機，量完各檔，重量不合理的格子，再用撐得住 60 幀的那一檔連續滿載，最後趁熱實測，決定發熱後還守得住的最高檔
const COLD = 0.85, HOT = 0.97; // 冷的時候要留一成半餘裕；熱的時候已經是最差情況，留 3%
/** names 由低到高的畫質、P2 由低到高的解析度；measure(i, j) 量一檔的毫秒、soak(i, j) 連續滿載回傳 [開始, 結束, 還在變慢]、hold(i, j) 連續跑幾秒回傳守得住的毫秒（短時間量會量到衝刺的速度，太樂觀）、say(文字) */
export async function probeLimit({ names, P2, warm, measure, soak, hold, say }) {
  const N = names.length, M = P2.length, tag = (i, j) => `${names[i]} ${P2[j]}P`, rows = names.map(() => []); say('暖機中…'); await warm(); let n = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { say(`${++n}/${N * M}：${tag(i, j)}`); rows[i][j] = await measure(i, j); }
  // 比較省的檔反而比較慢，多半是那時顯示卡還沒升速：再量一次取較快者
  const odd = (i, j) => { for (let a = i; a < N; a++) for (let b = j; b < M; b++) if (rows[a][b] < rows[i][j] * 0.96) return true; return false; };
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) if (odd(i, j)) { say(`重量：${tag(i, j)}`); rows[i][j] = Math.min(rows[i][j], await measure(i, j)); }
  const top = (ok) => { for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) if (ok(rows[i][j], i, j)) return [i, j]; return null; };
  const on = top((ms) => ms <= 1000 * COLD / 60) || top((ms) => ms <= 1000 * COLD / 30) || [0, 0], heat = await soak(...on, tag(...on)), slow = Math.max(1, heat[1] / rows[on[0]][on[1]]), hot = new Map([[on[0] * M + on[1], heat[1]]]); /* 滿載那一檔已經有答案 */
  const best = async (f) => { for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) { const ms = rows[i][j], k = i * M + j; if (ms > 1000 * COLD / f || ms * slow * 0.85 > 1000 * HOT / f) continue; /* 估起來差太多的就不必量 */ if (!hot.has(k)) { say(`趁熱確認：${tag(i, j)}`); hot.set(k, await hold(i, j)); } if (hot.get(k) <= 1000 * HOT / f) return { name: tag(i, j), ms: hot.get(k) }; } return null; };
  return { rows, on: tag(...on), heat, b60: await best(60), b30: await best(30) };
}
