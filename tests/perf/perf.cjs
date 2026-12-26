// 真顯示卡效能測試。用法：node perf.cjs <遊戲資料夾> [項目 load,limit,bench] [標籤]
// 需要：npm i playwright（在這個資料夾）與電腦上裝好的 Chrome。測試中請不要切換視窗、不要動電腦。
// SOFT=1 只用來檢查腳本本身能不能跑，數字沒有意義。
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.resolve(process.argv[2] || '.'), items = (process.argv[3] || 'load,limit,bench').split(','), tag = process.argv[4] || '', soft = !!process.env.SOFT;
const T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json' };
if (!fs.existsSync(path.join(root, 'src', 'version.js'))) { console.error('找不到遊戲：' + root); process.exit(2); }
const srv = http.createServer((q, r) => { const f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'))); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); }); });
const args = soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--start-maximized', '--force_high_performance_gpu', '--ignore-gpu-blocklist'];
(async () => {
  await new Promise((r) => srv.listen(8099, '127.0.0.1', r)); const url = 'http://127.0.0.1:8099/', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-perf-')), out = [], log = (s) => { console.log(s); out.push(s); };
  /** 同一個設定檔資料夾＝同一個著色器快取；第一次開是全新的 */
  const open = async () => {
    const c = await chromium.launchPersistentContext(dir, soft ? { headless: true, args, viewport: { width: 480, height: 270 } } : { headless: false, channel: 'chrome', args, viewport: null }), p = c.pages()[0] || await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { if (!localStorage.getItem('nh-q')) localStorage.setItem('nh-q', 'medium'); }); const t = Date.now(); await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__nh && document.getElementById('menu')?.hidden === false, null, { timeout: 600000, polling: 250 });
    return { c, p, errs, s: (Date.now() - t) / 1000, info: await p.evaluate(() => ({ gpu: __nh.E.gpu.name, api: __nh.E.gpu.api, igpu: __nh.E.gpu.igpu, soft: __nh.E.gpu.soft, out: `${__nh.E.ow}×${__nh.E.oh}`, load: __nh.ui.loadText() })) };
  };
  const call = async (p, name, max) => p.evaluate(([n, ms]) => new Promise((ok) => { let t = ''; const k = setTimeout(() => ok('逾時，停在：' + t), ms); __nh.ui.h[n]((s) => { t = s; }).then(() => { clearTimeout(k); ok(t); }, (e) => { clearTimeout(k); ok('失敗：' + e.message); }); }), [name, max]);
  const ver = /'(20[\d.\-]+)'/.exec(fs.readFileSync(path.join(root, 'src', 'version.js'), 'utf8'))?.[1] || '?', a = await open();
  log(`# 效能報告 ${ver}${tag ? ' ' + tag : ''}`); log(`- 時間：${new Date().toISOString()}`); log(`- 系統：${os.platform()} ${os.release()}，處理器 ${os.cpus()[0].model.trim()}（${os.cpus().length} 執行緒），記憶體 ${Math.round(os.totalmem() / 2 ** 30)} GB`); log(`- 顯示卡：${a.info.gpu}　${a.info.api}　輸出 ${a.info.out}`);
  if (!soft && (a.info.igpu || a.info.soft)) { log('\n**停止：現在用的不是獨立顯示卡，數字沒有參考價值。** 請接上電源，並在 Windows「設定 → 系統 → 顯示器 → 圖形」把 Chrome 設為高效能，關掉 Chrome 再試。'); await a.c.close(); return done(out, dir, ver, 3); }
  let cur = a;
  if (items.includes('load')) { log(`\n## 載入\n第一次（全新的瀏覽器資料，著色器全部重編）：${a.s.toFixed(1)} 秒\n\`\`\`\n${a.info.load}\n\`\`\``); for (let i = 2; i < 4; i++) { await cur.c.close(); cur = await open(); log(`第 ${i} 次：${cur.s.toFixed(1)} 秒${i === 3 ? `\n\`\`\`\n${cur.info.load}\n\`\`\`` : ''}`); } }
  if (items.includes('limit')) log(`\n## 極限測試\n\`\`\`\n${await call(cur.p, 'limit', 900000)}\n\`\`\``);
  if (items.includes('bench')) for (const q of ['medium', 'high']) { await cur.p.evaluate((k) => { __nh.E.setQuality(k); }, q); await cur.p.waitForTimeout(1500); log(`\n## 效能檢測（${q}）\n\`\`\`\n${await call(cur.p, 'bench', 300000)}\n\`\`\``); }
  log(`\n錯誤：${[...new Set([...a.errs, ...cur.errs])].join('；') || '無'}`); await cur.c.close(); done(out, dir, ver, 0);
})().catch((e) => { console.error('測試中斷：' + e.message); process.exit(1); });
function done(out, dir, ver, code) { const f = path.join(process.cwd(), `perf-${ver}${tag ? '-' + tag : ''}.md`); fs.writeFileSync(f, out.join('\n') + '\n'); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* 瀏覽器還沒放開檔案 */ } console.log('\n報告：' + f); process.exit(code); }
