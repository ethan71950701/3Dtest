// 霓港 2088 雲端存檔後台：貼到 Cloudflare Worker，並綁定一個名稱為 DB 的 D1 資料庫。步驟見 cloud/README.md。
// 只存：帳號名稱、換算過的密碼、遊戲進度、每天的匿名人次。不收信箱，也不記錄網路位址。
const RACE = /^[a-z]\d{1,2}s?$/;
const ORIGINS = ['https://ethan71950701.github.io'], BIG = 200000, TRY = 10, LOCK = 15 * 60e3, NEW_A_DAY = 500, EVENTS = /^(new|back|end|s\d{1,2})$/;
const SQL = [
  'CREATE TABLE IF NOT EXISTS acc (name TEXT PRIMARY KEY, shown TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, ver INTEGER NOT NULL, played INTEGER NOT NULL, d TEXT, prev TEXT, prevAt INTEGER, bad INTEGER NOT NULL DEFAULT 0, badAt INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS tok (hash TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS ghost (race TEXT NOT NULL, name TEXT NOT NULL, t REAL NOT NULL, kind INTEGER NOT NULL, d TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (race, name))',
  'CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, ev TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, ev))',
];
let ready = false; const hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
/** 名稱：2～16 個字，中英文、數字、底線、減號；大小寫與全半形視為相同 */
export const nameOf = (s) => { const t = String(s ?? '').normalize('NFKC').trim(); return /^[\p{L}\p{N}_-]{2,16}$/u.test(t) ? { key: t.toLowerCase(), shown: t } : null; };
const day = (t) => new Date(t).toISOString().slice(0, 10);

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin') || '', okO = ORIGINS.includes(o), head = { 'Access-Control-Allow-Origin': okO ? o : ORIGINS[0], Vary: 'Origin', 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
    const say = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: head }), path = new URL(req.url).pathname, db = env.DB;
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...head, 'Access-Control-Allow-Methods': 'POST, GET', 'Access-Control-Allow-Headers': 'Content-Type' } });
    if (!db) return say({ err: 'nodb' }, 500);
    try {
      if (!ready) { await db.batch(SQL.map((q) => db.prepare(q))); ready = true; } const now = Date.now();
      if (req.method === 'GET') { // 人次：打開 網址/stats 就看得到
        if (path !== '/stats') return say({ ok: 1, app: 'neon-harbor-cloud' }); const r = await db.prepare('SELECT day, ev, n FROM hits ORDER BY day DESC LIMIT 2000').all(), a = await db.prepare('SELECT COUNT(*) AS n FROM acc').first(), out = {}, sum = {}; for (const q of r.results) { (out[q.day] ||= {})[q.ev] = q.n; if (!q.ev.startsWith('_')) sum[q.ev] = (sum[q.ev] || 0) + q.n; } return say({ 說明: 'new 第一次來的裝置、back 回來玩、s1～s20 過了第幾段、end 玩到結局', 帳號數: a.n, 合計: sum, 每天: out });
      }
      if (req.method !== 'POST' || !okO) return say({ err: 'no' }, 403); const text = await req.text(); if (text.length > BIG) return say({ err: 'big' }, 413); let b; try { b = JSON.parse(text); } catch { return say({ err: 'bad' }, 400); }
      if (path === '/hit') { if (!EVENTS.test(b.ev)) return say({ err: 'bad' }, 400); await count(db, now, b.ev); return say({ ok: 1 }); }
      if (path === '/check') { const n = nameOf(b.name); if (!n) return say({ err: 'name' }, 400); return say({ free: !(await db.prepare('SELECT 1 AS x FROM acc WHERE name = ?').bind(n.key).first()) }); }
      if (path === '/join' || path === '/login') {
        const n = nameOf(b.name); if (!n) return say({ err: 'name' }, 400); if (!/^[0-9a-f]{64}$/.test(b.pass)) return say({ err: 'pass' }, 400);
        if (path === '/join') {
          const t = await db.prepare("SELECT n FROM hits WHERE day = ? AND ev = '_join'").bind(day(now)).first(); if (t?.n >= NEW_A_DAY) return say({ err: 'full' }, 429); const salt = rand(16), r = await db.prepare('INSERT INTO acc (name, shown, salt, hash, ver, played, d) VALUES (?, ?, ?, ?, 0, 0, NULL) ON CONFLICT (name) DO NOTHING').bind(n.key, n.shown, salt, await sha(salt + b.pass)).run();
          if (!r.meta.changes) return say({ err: 'taken' }, 409); await count(db, now, '_join');
        } else {
          const a = await db.prepare('SELECT salt, hash, bad, badAt FROM acc WHERE name = ?').bind(n.key).first(); if (!a) return say({ err: 'wrong' }, 401); const old = now - a.badAt > LOCK; if (a.bad >= TRY && !old) return say({ err: 'wait' }, 429);
          if ((await sha(a.salt + b.pass)) !== a.hash) { await db.prepare('UPDATE acc SET bad = ?, badAt = ? WHERE name = ?').bind(old ? 1 : a.bad + 1, now, n.key).run(); return say({ err: 'wrong' }, 401); } if (a.bad) await db.prepare('UPDATE acc SET bad = 0 WHERE name = ?').bind(n.key).run();
        }
        const token = rand(24); await db.prepare('INSERT INTO tok (hash, name, at) VALUES (?, ?, ?)').bind(await sha(token), n.key, now).run(); return say({ token, name: n.shown });
      }
      // 排行榜：不用登入就能看
      if (path === '/ghost/top') { if (!RACE.test(b.race)) return say({ err: 'bad' }, 400); const r = await db.prepare('SELECT acc.shown AS name, ghost.t AS t, ghost.kind AS kind FROM ghost JOIN acc ON acc.name = ghost.name WHERE race = ? ORDER BY t ASC, at ASC LIMIT 10').bind(b.race).all(); return say({ top: r.results }); }
      if (path === '/ghost/get') { const n = nameOf(b.name); if (!RACE.test(b.race) || !n) return say({ err: 'bad' }, 400); const g = await db.prepare('SELECT acc.shown AS name, ghost.t AS t, ghost.kind AS kind, ghost.d AS d FROM ghost JOIN acc ON acc.name = ghost.name WHERE race = ? AND ghost.name = ?').bind(b.race, n.key).first(); return g ? say(g) : say({ err: 'none' }, 404); }
      // 以下都要登入
      const me = typeof b.token === 'string' && (await db.prepare('SELECT acc.* FROM tok JOIN acc ON acc.name = tok.name WHERE tok.hash = ?').bind(await sha(b.token)).first()); if (!me) return say({ err: 'login' }, 401);
      if (path === '/load') return say({ name: me.shown, ver: me.ver, ago: me.d ? now - me.played : null, d: me.d, prevAgo: me.prev ? now - me.prevAt : null });
      if (path === '/prev') return say({ d: me.prev, ago: me.prev ? now - me.prevAt : null });
      if (path === '/logout') { await db.prepare('DELETE FROM tok WHERE hash = ?').bind(await sha(b.token)).run(); return say({ ok: 1 }); }
      if (path === '/delete') { await db.batch([db.prepare('DELETE FROM tok WHERE name = ?').bind(me.name), db.prepare('DELETE FROM acc WHERE name = ?').bind(me.name), db.prepare('DELETE FROM ghost WHERE name = ?').bind(me.name)]); return say({ ok: 1 }); }
      if (path === '/ghost/put') { // 每人每場只留最快的一次
        let d; try { d = JSON.parse(b.d); } catch { return say({ err: 'bad' }, 400); }
        if (!RACE.test(b.race) || !Number.isFinite(b.t) || b.t < 10 || b.t > 360 || !Number.isInteger(b.kind) || b.kind < 0 || b.kind > 20 || b.d.length > 80000 || !Array.isArray(d) || d.length % 4 || !d.every(Number.isFinite) || Math.abs(d.length / 4 * 0.2 - b.t) > 3) return say({ err: 'bad' }, 400);
        await db.prepare('INSERT INTO ghost (race, name, t, kind, d, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (race, name) DO UPDATE SET t = excluded.t, kind = excluded.kind, d = excluded.d, at = excluded.at WHERE excluded.t < ghost.t').bind(b.race, me.name, b.t, b.kind, b.d, now).run(); return say({ ok: 1 });
      }
      if (path === '/save') { // ago：幾毫秒前玩的。用後台的時間換算，不相信各裝置自己的時鐘
        if (typeof b.d !== 'string' || !b.d.includes('neon-harbor-2088')) return say({ err: 'bad' }, 400); const played = now - Math.max(0, Number.isFinite(b.ago) ? b.ago : 0), other = b.base !== me.ver;
        if (other && me.d && played <= me.played) return say({ err: 'old', ver: me.ver, ago: now - me.played, d: me.d }, 409); // 雲端那份比較新
        const keep = me.d && me.d !== b.d && (other || back(me.d, b.d)), r = await db.prepare(`UPDATE acc SET ver = ver + 1, played = ?, d = ?${keep ? ', prev = d, prevAt = played' : ''} WHERE name = ? AND ver = ?`).bind(played, b.d, me.name, me.ver).run();
        return r.meta.changes ? say({ ver: me.ver + 1, kept: !!(keep && other) }) : say({ err: 'again' }, 409);
      }
      return say({ err: 'no' }, 404);
    } catch (e) { console.error(e); return say({ err: 'server' }, 500); }
  },
};
/** 進度是不是倒退了（重新開始、換回舊檔）：主線段數或聲望變少。倒退時舊的那份要留備份 */
const far = (t) => { try { const g = JSON.parse(JSON.parse(t).d['nh-game']); return [g.story?.i || 0, g.rep || 0]; } catch { return [0, 0]; } };
const back = (a, b) => { const x = far(a), y = far(b); return y[0] < x[0] || y[1] < x[1]; };
const count = (db, now, ev) => db.prepare('INSERT INTO hits (day, ev, n) VALUES (?, ?, 1) ON CONFLICT (day, ev) DO UPDATE SET n = n + 1').bind(day(now), ev).run();
