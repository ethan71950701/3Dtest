// 測試版網頁裡的小幫手：每秒問一次有沒有要執行的測試，做完把結果送回去。只在 phone/serve.sh 開的本機網站使用。
(() => {
  const send = (o) => fetch('/qa/log', { method: 'POST', body: JSON.stringify(o) }).catch(() => {}); let busy = false, errs = [];
  addEventListener('error', (e) => { const s = (e.error?.stack || e.message || '').slice(0, 600); if (s && !errs.includes(s)) { errs.push(s); send({ err: s }); } });
  addEventListener('unhandledrejection', (e) => send({ err: '未處理 ' + String(e.reason?.stack || e.reason).slice(0, 600) }));
  const ce = console.error; console.error = (...a) => { const s = a.map((x) => x?.stack || String(x)).join(' ').slice(0, 600); if (!errs.includes(s)) { errs.push(s); send({ err: s }); } ce(...a); };
  window.QA = { send, errs, wait: (ms) => new Promise((r) => setTimeout(r, ms)), frames: (sec) => new Promise((ok) => { const L = []; let p = 0; const t0 = performance.now(), f = (t) => { if (p) L.push(t - p); p = t; if (t - t0 < sec * 1000) requestAnimationFrame(f); else { if (L.length < 5) return ok({ fps: 0, n: L.length, hidden: document.hidden }); L.sort((a, b) => a - b); const s = L.reduce((a, b) => a + b, 0); ok({ fps: +(L.length / s * 1000).toFixed(1), p50: +L[L.length >> 1].toFixed(1), p95: +L[Math.floor(L.length * 0.95)].toFixed(1), max: +L.at(-1).toFixed(1), n: L.length }); } }; requestAnimationFrame(f); }) };
  setInterval(async () => { if (busy || !document.getElementById('gl')) return; busy = true; try { const c = await (await fetch('/qa/cmd')).text(); if (c.trim()) { const t = performance.now(); let r; try { r = await (0, eval)(`(async()=>{${c}\n})()`); } catch (e) { r = { fail: String(e?.stack || e).slice(0, 800) }; } await send({ ms: Math.round(performance.now() - t), r }); } } catch { /* 網站還沒開 */ } busy = false; }, 1000);
})();
