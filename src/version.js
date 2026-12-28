// 版本顯示與檢查更新。每次上線都要改 VERSION（同一天第幾版），再跑 node tools/stamp.mjs
export const VERSION = '2026.12.28-20';

const say = { idle: '點我檢查更新', busy: '檢查中…', ok: '已是最新版', fail: '現在查不到，請確認網路', load: '更新中…' };
let state = 'idle', latest = '';
const text = () => `版本 ${VERSION}　${state === 'new' ? `有新版 ${latest}，點我更新` : say[state]}`;
const paint = () => { for (const b of document.querySelectorAll('.ver')) { b.textContent = text(); b.classList.toggle('new', state === 'new'); } };
const set = (s) => { state = s; paint(); };
export const verButton = () => `<button class="ver${state === 'new' ? ' new' : ''}" type="button">${text()}</button>`;

/** 向伺服器要最新的版本號（不吃暫存） */
export async function check() {
  if (state === 'busy' || state === 'load') return; set('busy');
  try { const r = await fetch(new URL(`./version.js?t=${Date.now()}`, import.meta.url), { cache: 'no-store' }), v = r.ok && /VERSION = '([^']+)'/.exec(await r.text())?.[1]; if (!v) return set('fail'); latest = v; set(v === VERSION ? 'ok' : 'new'); } catch { set('fail'); }
}
/** 把載入過的程式全部重新下載一次再重整，不必等瀏覽器的暫存過期 */
async function update() {
  set('load'); const own = new URL('../', import.meta.url).href, urls = new Set([location.href.split('#')[0], ...(window.frameElement?.id === 'fr' ? [window.parent.location.href.split('#')[0]] : []), ...performance.getEntriesByType('resource').map((e) => e.name.split('?')[0]).filter((u) => u.startsWith(own) && /\.(js|css|html)$/.test(u))]);
  const all = await Promise.allSettled([...urls].map((u) => fetch(u, { cache: 'reload' }).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }))); if (all.some((r) => r.status === 'rejected')) return set('fail'); (window.frameElement?.id === 'fr' ? window.parent : window).location.reload();
}
addEventListener('click', (e) => { if (e.target.closest?.('.ver')) state === 'new' ? update() : check(); });
window.NHLOG?.log('版本', VERSION); paint(); check();
