// 改台詞後確認只動到文字：node tools/storycmp.mjs 舊版資料夾 [新版資料夾]
// 台詞換成記號，段落 id、旗標、數值、目標文字、說話的人、演出逐一比對；連續幾句同一個人說的話可以增減。用函式寫的 call、start、cp 等只看有沒有，不看內容。
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [old, now = '.'] = process.argv.slice(2); if (!old) { console.log('用法：node tools/storycmp.mjs 舊版資料夾 [新版資料夾]'); process.exit(1); }
const load = async (d) => (await import(pathToFileURL(resolve(d, 'src/story.js')).href)).STEPS, A = await load(old), B = await load(now);
const KEEP = ['goal', 'go', 'act', 'box', 'on', 'who', 'id', 'name', 'type', 'kind', 'scene'];
const sk = (x, k) => typeof x === 'function' ? (k === 'goal' ? x.toString() : k === 'done' && x.length === 1 ? [sk(x({ told: 1 })), sk(x({ told: 0 }))] : 'fn')
  : typeof x === 'string' ? (/^[a-z]+:/.test(x) ? x.slice(0, x.indexOf(':') + 1) : KEEP.includes(k) ? x : 'T')
  : Array.isArray(x) ? x.map((v) => sk(v)).filter((v, i, a) => !(typeof v === 'string' && v.endsWith(':') && a[i - 1] === v))
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([q, v]) => [q, sk(v, q)])) : x;
let bad = A.length === B.length ? 0 : 1; A.forEach((a, i) => { const p = JSON.stringify(sk(a)), q = JSON.stringify(sk(B[i])); if (p !== q) { bad++; console.log(a.id, '\n 舊', p, '\n 新', q); } });
console.log(`段落 ${A.length} → ${B.length}　不同 ${bad}`); process.exit(bad ? 1 : 0);
