// 在另一個執行緒組裝車輛模型。背景執行緒看不到 index.html 的版本對照表，直接載入會拿到瀏覽器快取裡的舊檔；
// 所以由主執行緒依對照表抓「這一版」的原始碼，把引用改寫好再交過去。開不了（或太久沒回應）就在原地組裝。
import { buildCars } from './carmesh.js';

const base = () => { const m = document.querySelector('script[type=importmap]'), I = m ? JSON.parse(m.textContent).imports : {}; return (k) => new URL(I[k] || k, document.baseURI).href; };
async function bundle() { // 從 carmesh.js 往下收集；這些檔案之間不能循環引用（會做不出來，自動改在原地組裝）
  const at = base(), src = {}, url = {}, busy = new Set(), RE = /from '(\.\/[\w-]+\.js|three)'/g, key = (k) => (k === 'three' ? k : './src/' + k.slice(2));
  const load = async (k) => { if (src[k]) return; src[k] = fetch(at(k)).then((r) => { if (!r.ok) throw new Error(k); return r.text(); }); const t = await src[k]; await Promise.all([...t.matchAll(RE)].map((m) => m[1] !== 'three' && load(key(m[1])))); };
  await load('./src/carmesh.js');
  const make = async (k) => { if (url[k]) return url[k]; if (busy.has(k)) throw new Error('循環引用 ' + k); busy.add(k); let t = await src[k]; for (const n of new Set([...t.matchAll(RE)].map((m) => m[1]))) t = t.replaceAll(`from '${n}'`, `from '${n === 'three' ? at('three') : await make(key(n))}'`); return (url[k] = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }))); };
  const top = await make('./src/carmesh.js'), main = URL.createObjectURL(new Blob([`import { buildCars } from '${top}'; const r = buildCars(), B = new Set(), walk = (o) => { if (ArrayBuffer.isView(o)) B.add(o.buffer); else if (o && typeof o === 'object') Object.values(o).forEach(walk); }; walk(r); postMessage(r, [...B]);`], { type: 'text/javascript' }));
  return { main, free: () => [main, ...Object.values(url)].forEach((u) => URL.revokeObjectURL(u)) };
}
export function buildCarsAsync() {
  return new Promise((ok) => {
    let w, b, done = 0; const end = (r) => { if (done) return; done = 1; clearTimeout(t); w?.terminate(); b?.free(); buildCarsAsync.how = r ? '背景' : '原地'; ok(r || buildCars()); }, t = setTimeout(end, 45000);
    bundle().then((q) => { b = q; if (done) return q.free(); w = new Worker(q.main, { type: 'module' }); w.onmessage = (e) => end(e.data); w.onerror = (e) => { e.preventDefault?.(); end(); }; }).catch(() => end());
  });
}
