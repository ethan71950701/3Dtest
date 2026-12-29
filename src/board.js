// 連線比賽的名次表：自己跑完（或沒跑完）後跳出來，別人回報成績時跟著更新；「再來一場」直接在這裡開、加入、開始。
import { fmt } from './ghost.js';
/** 排好的名次：跑完的照秒數，再來是還在跑的，最後是沒跑完或離開的 */
export function rank(rows) {
  const g = (r) => (r.sec > 0 ? 0 : r.sec == null && !r.left ? 1 : 2), l = [...rows].sort(([, a], [, b]) => g(a) - g(b) || (a.sec || 0) - (b.sec || 0)), first = l[0]?.[1].sec;
  return l.map(([id, r], i) => ({ id, name: r.name, place: r.sec > 0 ? i + 1 : '—', time: r.sec > 0 ? fmt(r.sec) : r.left ? '離開了' : r.sec == null ? '還在跑…' : '沒跑完', gap: r.sec > 0 && i ? `+${(r.sec - first).toFixed(2)}` : '' }));
}
export function paintBoard(net, nameOf) {
  let e = document.getElementById('rboard'); const B = net?.board;
  if (!B || B.hidden || B.rows.get(net.me)?.sec == null) { e?.remove(); return; }
  if (!e) { e = document.createElement('div'); e.id = 'rboard'; e.addEventListener('click', (ev) => { const a = ev.target.closest('button')?.dataset.a; if (!a) return; const n = e.net; if (a === 'close') n.board.hidden = true; else if (a === 'again') n.offer(n.board.race); else if (a === 'in') n.enter(); else n.go(); paintBoard(n, e.nameOf); }); document.body.append(e); }
  e.net = net; e.nameOf = nameOf;
  const L = net.lobby, btn = (a, label) => `<button type="button" class="k pri" data-a="${a}">${label}</button>`, mine = L?.by === net.me;
  const next = !net.players.size ? '' : !L ? btn('again', '再來一場') : mine ? btn('go', `開始（${L.in.size} 人）`) : L.in.has(net.me) ? '<em>已加入，等對方按開始</em>' : btn('in', '加入下一場');
  const html = `<b></b><ol>${rank(B.rows).map((r) => `<li${r.id === net.me ? ' class="me"' : ''}><i>${r.place}</i><span></span><u>${r.time}</u><small>${r.gap}</small></li>`).join('')}</ol>${L ? '<p></p>' : ''}<div>${next}<button type="button" class="k" data-a="close">關閉</button></div>`;
  if (e.html === html + rank(B.rows).map((r) => r.name).join()) return; e.html = html + rank(B.rows).map((r) => r.name).join(); e.innerHTML = html;
  e.querySelector('b').textContent = `比賽結果　${nameOf(B.race)}`; e.querySelectorAll('li span').forEach((s, i) => { s.textContent = rank(B.rows)[i].name; });
  if (L) e.querySelector('p').textContent = `下一場：${nameOf(L.race)}　已加入 ${[...L.in].map((id) => net.nameOf(id)).join('、')}`;
}
