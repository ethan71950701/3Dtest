// 存檔管理：四格進度。正在玩的那格直接放在各系統自己的欄位（KEYS），其他格打包放在 nh-s1～nh-s4。
// 切換＝把現在的打包收好、換成另一格、重新載入頁面。畫質、音量等設定不跟著存檔走。新系統多存一個進度欄位時，要加進 KEYS。
import { levelOf } from './rep.js';
import { WHY } from './cloud.js';
export const KEYS = ['nh-game', 'nh-dens', 'nh-turf', 'nh-shards', 'nh-tops', 'nh-ware', 'nh-car', 'nh-newsed', 'nh-mapf', 'nh-hour'];
export const MAX = 4; const APP = 'neon-harbor-2088', UNDO = 'nh-undo', SLOT = 'nh-slot', BIG = 400000;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), cash = (v) => '$' + v.toLocaleString('en-US');
const parse = (t) => { try { const v = JSON.parse(t); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };

export class Saves {
  /** db：localStorage；store：遊戲用的存取物件，off 之後就不再寫入 */
  constructor(db, store) { this.db = db; this.store = store; }
  get(k) { try { return this.db.getItem(k); } catch { return null; } }
  put(k, v) { if (v == null) this.db.removeItem(k); else this.db.setItem(k, v); }
  get cur() { const n = parseInt(this.get(SLOT), 10); return n >= 1 && n <= MAX ? n : 1; }
  /** 正在玩的進度 */
  live() { const d = {}; for (const k of KEYS) { const v = this.get(k); if (v != null) d[k] = v; } return { app: APP, v: 1, at: Date.now(), d }; }
  /** 檢查一包進度：不認得的欄位丟掉，沒有主進度或格式不對就回傳 null */
  check(o) { if (typeof o === 'string') { if (o.length > BIG) return null; o = parse(o.trim()); } if (o?.app !== APP || o.v !== 1 || !o.d || typeof o.d !== 'object') return null; const d = {}; for (const k of KEYS) if (typeof o.d[k] === 'string' && o.d[k].length < BIG) d[k] = o.d[k]; const g = parse(d['nh-game']); return g && Number.isFinite(g.money) ? { app: APP, v: 1, at: Number.isFinite(o.at) ? o.at : 0, d } : null; }
  /** 第 n 格的內容；空的回傳 null */
  slot(n) { return this.check(n === this.cur ? this.live() : this.get('nh-s' + n)); }
  free() { for (let n = 1; n <= MAX; n++) if (n !== this.cur && !this.slot(n)) return n; return 0; }
  get undo() { const u = parse(this.get(UNDO)), b = u && this.check(u.b); return b && u.n >= 1 && u.n <= MAX ? { n: u.n, b } : null; }
  /** 一次寫好幾個欄位；中途失敗（空間不足、無痕）就全部還原 */
  write(o) { const old = {}; for (const k in o) old[k] = this.get(k); try { for (const k in o) this.put(k, o[k]); return true; } catch { for (const k in old) this.put(k, null); try { for (const k in old) if (old[k] != null) this.put(k, old[k]); } catch { /* 原本就放得下，不會到這裡 */ } return false; } }
  fields(b) { const o = {}; for (const k of KEYS) o[k] = b?.d[k] ?? null; return o; }
  text(b) { return JSON.stringify(b); }
  // 下面四個會換掉正在玩的進度，成功後要重新載入；store.off 擋住還在跑的遊戲把舊進度寫回來
  swap(o) { const ok = this.write(o); if (ok) this.store.off = true; return ok; }
  /** 換到第 n 格；空的就是開新遊戲 */
  go(n) { const c = this.cur; if (n === c) return false; const me = this.check(this.live()), to = this.slot(n); return this.swap({ ['nh-s' + c]: me && this.text(me), ...this.fields(to), ['nh-s' + n]: null, [SLOT]: String(n) }); }
  /** 清掉第 n 格，內容留著可以復原。回傳 'reload'＝清的是正在玩的 */
  wipe(n) { const b = this.slot(n); if (!b) return false; const u = { [UNDO]: JSON.stringify({ n, b }) }; if (n !== this.cur) return this.write({ ...u, ['nh-s' + n]: null }) && 'ok'; return this.swap({ ...u, ...this.fields(null) }) && 'reload'; }
  /** 復原：放回原本那格；那格已經有別的進度就互換，再按一次可以換回來 */
  restore() { const u = this.undo; if (!u) return false; const was = this.slot(u.n), next = { [UNDO]: was && JSON.stringify({ n: u.n, b: was }) }; if (u.n !== this.cur) return this.write({ ...next, ['nh-s' + u.n]: this.text(u.b) }) && 'ok'; return this.swap({ ...next, ...this.fields(u.b) }) && 'reload'; }
  /** 放進空格：複製、匯入都走這裡 */
  add(b) { const n = this.free(); return n && b && this.write({ ['nh-s' + n]: this.text(b) }) ? n : 0; }
  /** 別的分頁換了存檔：這一頁不能再寫入，不然會蓋掉那格 */
  watch(cb) { addEventListener('storage', (e) => { if (e.key === SLOT && !this.store.off) { this.store.off = true; cb(); } }); }
}

/** 設定頁裡的存檔畫面 */
export class SaveView {
  constructor(ui, saves) { this.ui = ui; this.s = saves; this.open = false; this.sure = ''; this.msg = ''; this.inp = false; this.code = ''; }
  /** 一格的摘要 */
  brief(b) { const g = parse(b.d['nh-game']) || {}, st = this.ui.game.story, i = st.read(g.story).i, m = st.steps[i], t = g.story?.end || i >= st.steps.length ? '主線完成' : `主線第 ${i + 1} 段「${m?.name || ''}」`; return `${t}　${cash(Math.round(g.money))}　聲望 ${levelOf(g.rep)} 級`; }
  when(b) { if (!b.at) return ''; const d = new Date(b.at), z = (n) => String(n).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`; }
  btn(a, n, t, pri) { const s = this.sure === a + n; return `<button class="k${pri || s ? ' pri' : ''}" data-sv="${a}" data-n="${n}">${s ? '再按一次確定' : t}</button>`; }
  html() {
    const S = this.s, c = S.cur, free = S.free(), u = S.undo, rows = []; for (let n = 1; n <= MAX; n++) {
      const b = S.slot(n), me = n === c; rows.push(`<li class="k svr${me ? ' me' : ''}"><div class="t"><b>存檔 ${n}${me ? '<em>正在玩</em>' : ''}</b><p>${b ? esc(this.brief(b)) + (me ? '' : `　${this.when(b)}`) : me ? '新遊戲，還沒有進度' : '空的'}</p></div><div class="acts">${me ? '' : this.btn('go', n, b ? '改玩這格' : '開新遊戲', true)}${b ? `${free ? this.btn('copy', n, '複製一份') : ''}${this.btn('out', n, '匯出')}${this.btn('del', n, me ? '重新開始' : '刪除')}` : ''}</div></li>`);
    }
    return `<div class="scroll svp"><div class="acts"><button class="k" data-sv="back">返回設定</button>${u ? this.btn('undo', 0, `復原存檔 ${u.n}`) : ''}<button class="k" data-sv="inp" aria-expanded="${this.inp}">匯入存檔</button></div>${this.msg ? `<p class="svm" role="status">${esc(this.msg)}</p>` : ''}${this.cloudHtml()}${this.inp ? (free ? `<section class="svi"><p>選存檔檔案，或把存檔碼貼在下面。會放進存檔 ${free}，不會蓋掉別的進度。</p><textarea id="svt" rows="3" spellcheck="false" autocomplete="off" aria-label="存檔碼" placeholder="在這裡貼上存檔碼"></textarea><div class="acts"><button class="k" data-sv="file">選檔案</button><button class="k pri" data-sv="paste">匯入貼上的</button></div></section>` : '<p class="svm">每一格都滿了，先刪掉一格才能匯入。</p>') : ''}${this.code ? `<section class="svi"><p>存檔碼。複製起來，在另一台裝置的「匯入存檔」貼上。</p><textarea id="svo" rows="3" readonly aria-label="匯出的存檔碼">${esc(this.code)}</textarea><div class="acts"><button class="k pri" data-sv="clip">複製存檔碼</button><button class="k" data-sv="down">下載成檔案</button></div></section>` : ''}<ul class="rows">${rows.join('')}</ul><p class="svn">遊戲會自動存檔，進度只存在這個瀏覽器裡；清除瀏覽資料會一起不見，重要的進度請匯出備份。畫質和音量等設定不會跟著存檔換。</p></div>`;
  }
  /** 雲端存檔：沒設定後台網址就不出現 */
  cloudHtml() {
    const C = this.ui.cloud; if (!C?.on) return ''; const b = (a, t, pri) => `<button class="k${pri || this.sure === a + 0 ? ' pri' : ''}" data-sv="${a}">${this.sure === a + 0 ? '再按一次確定' : t}</button>`;
    const G = this.ui.ghost, stat = `<p class="svn">遊戲會匿名統計有多少人玩、玩到第幾段，不記錄是誰。${C.linked ? '比賽跑出世界紀錄時，會用你的帳號名稱公開顯示。' : '比賽破世界紀錄時，打個暱稱就會公開上榜，不用登入。'}</p><div class="acts">${b('cstat', `匿名統計：${C.stat ? '開' : '關'}`)}${G ? b('cup', `登上世界紀錄：${G.upload ? '開' : '關'}`) : ''}</div>`;
    if (C.linked) { const n = Math.round((C.now() - C.last) / 60e3), t = C.err ? WHY[C.err] || WHY.server : !C.here ? `現在玩的不是存檔 ${C.s.slot}，不會同步` : C.last ? (n < 1 ? '剛剛同步過' : `${n} 分鐘前同步`) : '正在連線…'; return `<section class="svi svc"><h3>雲端存檔　${esc(C.s.name)}</h3><p>${esc(t)}。在別台裝置用同一個名稱登入就能接著玩，最後玩的那份會蓋過舊的。</p><div class="acts">${b('csync', '立刻同步', true)}${b('cold', '拿回被蓋掉的進度')}${b('cout', '登出')}${b('cdel', '刪除雲端帳號')}</div>${stat}</section>`; }
    return `<section class="svi svc"><h3>雲端存檔</h3><p>自己取一個名稱和密碼，換裝置也能接著玩。不用信箱，所以<b>忘記密碼就拿不回來</b>；請不要用你在別的地方用的密碼。</p>${this.cl ? `<div class="svf"><input id="cln" maxlength="16" placeholder="名稱（2～16 個字）" aria-label="名稱" autocomplete="username" value="${esc(this.cn || '')}"><input id="clp" type="password" maxlength="64" placeholder="密碼（至少 6 個字）" aria-label="密碼" autocomplete="current-password"></div><div class="acts">${this.wait ? '<p>連線中…</p>' : `${b('cin', '登入', true)}${b('cnew', '開新帳號', true)}`}</div>` : `<div class="acts">${b('copen', '使用雲端存檔', true)}</div>`}${stat}</section>`;
  }
  async cloud(a) {
    const C = this.ui.cloud, T = (e) => WHY[e] || WHY.server; if (a === 'cup') { this.ui.ghost.upload = !this.ui.ghost.upload; return this.ui.renderTab(); } if (a === 'cstat') { C.stat = !C.stat; return this.ui.renderTab(); } if (a === 'copen') { this.cl = true; this.msg = ''; return this.ui.renderTab(); }
    if (['cdel', 'cout'].includes(a) && this.sure !== a + 0) { this.sure = a + 0; return this.show(a === 'cdel' ? '會刪掉雲端的帳號和進度，這台裝置的進度不受影響' : '登出後，這台裝置的進度不會再上傳'); } this.sure = '';
    if (a === 'cin' || a === 'cnew') { if (this.wait) return; const n = (this.cn = document.getElementById('cln').value), p = document.getElementById('clp').value; this.ui.game.persist(); this.wait = true; this.show(''); const e = await C.enter(a === 'cnew', n, p); this.wait = false; if (this.s.store.off) return; if (!e) this.cl = false; return this.show(e ? T(e) : a === 'cnew' ? `帳號「${C.s.name}」開好了，進度已經上傳` : '登入成功，進度已經同步'); }
    if (a === 'csync') { this.ui.game.persist(); const e = await C.sync(); return this.s.store.off ? 0 : this.show(e ? T(e) : '同步好了'); }
    if (a === 'cout' || a === 'cdel') { const e = await C.leave(a === 'cdel'); return this.show(e ? T(e) : a === 'cdel' ? '雲端帳號已刪除' : '已登出'); }
    if (a === 'cold') { const r = await C.old(); return this.show(r.err ? T(r.err) : r.none ? '目前沒有被蓋掉的進度' : r.n ? `已放進存檔 ${r.n}，按「改玩這格」就能用` : '四格都滿了，先刪掉一格再拿'); }
  }
  show(m) { this.msg = m; this.ui.renderTab(); }
  reload(quiet) { if (!quiet) this.ui.toast('存檔已換好，重新載入中…', 9000); setTimeout(() => (window.frameElement?.id === 'fr' ? window.parent : window).location.reload(), 350); }
  take(t) { const b = this.s.check(t); if (!b) return this.show('看不懂這份存檔。請確認有完整複製，或檔案沒有被改過。'); const n = this.s.add(b); this.inp = !n; this.show(n ? `已匯入到存檔 ${n}，按「改玩這格」就能開始` : '存不進去，瀏覽器的空間可能不夠'); }
  async click(a, n) {
    const S = this.s, ui = this.ui, key = a + n, busy = '這裡有別的分頁換過存檔，請先重新整理'; if (S.store.off && a !== 'back') return this.show(busy);
    if (/^(cup|cstat|copen|cin|cnew|csync|cout|cdel|cold)$/.test(a)) return this.cloud(a);
    if (a === 'back') { this.close(); return ui.renderTab(true); } if (a === 'inp') { this.inp = !this.inp; this.code = this.sure = this.msg = ''; return ui.renderTab(); }
    if (a === 'clip') { const t = document.getElementById('svo'); let ok = true; try { await navigator.clipboard.writeText(this.code); } catch { t.select(); ok = document.execCommand('copy'); } return this.show(ok ? '已複製存檔碼' : '沒辦法自動複製，請長按或全選上面的文字'); }
    if (a === 'down') { const f = new Blob([this.code], { type: 'application/json' }), name = 'neon-harbor-save.json'; if (ui.dl) { try { await ui.dl.save({ filename: name, data: f }); this.show('已儲存'); } catch { this.show('沒有儲存，可以改用複製存檔碼'); } return; } const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 9000); return this.show('已交給瀏覽器下載。沒有出現的話，請改用複製存檔碼'); }
    if (a === 'paste') return this.take(document.getElementById('svt').value); if (a === 'file') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json,text/plain'; i.onchange = async () => { const f = i.files[0]; if (f) this.take(f.size > BIG ? '' : await f.text()); }; i.click(); return; }
    ui.game.persist(); if (['go', 'del', 'undo'].includes(a) && this.sure !== key) { this.sure = key; return this.show(a === 'go' ? '會重新載入遊戲，現在的進度會先收好' : a === 'del' ? '刪掉後還可以復原，但只留最近刪的那一份' : S.slot(S.undo.n) ? `存檔 ${S.undo.n} 現在有別的進度，會跟它互換` : '會把刪掉的進度放回原本那格'); }
    this.sure = ''; if (a === 'out') { this.code = S.text(S.slot(n)); this.inp = false; return this.show(''); } if (a === 'copy') { const k = S.add(S.slot(n)); return this.show(k ? `已複製到存檔 ${k}` : '存不進去，瀏覽器的空間可能不夠'); }
    const r = a === 'go' ? S.go(n) && 'reload' : a === 'del' ? S.wipe(n) : S.restore(); if (!r) return this.show('沒有成功，原本的進度沒有變。瀏覽器的空間可能不夠'); if (r === 'reload') return this.reload(); this.code = ''; this.show(a === 'del' ? `已刪除存檔 ${n}，按「復原」可以拿回來` : '已復原');
  }
  close() { this.open = this.inp = false; this.sure = this.msg = this.code = ''; }
}
