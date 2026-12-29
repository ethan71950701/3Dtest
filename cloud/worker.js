// 霓港 2088 雲端存檔後台：貼到 Cloudflare Worker，並綁定一個名稱為 DB 的 D1 資料庫。步驟見 cloud/README.md。
// 只存：帳號名稱、換算過的密碼、遊戲進度、世界紀錄（含沒登入玩家的暱稱與換算過的裝置識別碼）、每天的匿名人次。不收信箱，也不記錄網路位址。
const RACE = /^[a-z]\d{1,2}s?$/; // 比賽編號（結尾 s 是擬真操控）
const ORIGINS = ['https://ethan71950701.github.io'], BIG = 200000, TRY = 10, LOCK = 15 * 60e3, NEW_A_DAY = 500, EVENTS = /^(new|back|end|s\d{1,2})$/;
const SQL = [
  'CREATE TABLE IF NOT EXISTS acc (name TEXT PRIMARY KEY, shown TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, ver INTEGER NOT NULL, played INTEGER NOT NULL, d TEXT, prev TEXT, prevAt INTEGER, bad INTEGER NOT NULL DEFAULT 0, badAt INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS tok (hash TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS wr (race TEXT PRIMARY KEY, name TEXT NOT NULL, t REAL NOT NULL, kind INTEGER NOT NULL, d TEXT NOT NULL, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS guest (name TEXT PRIMARY KEY, shown TEXT NOT NULL, hash TEXT NOT NULL, at INTEGER NOT NULL)', // 沒登入的上榜暱稱：只有原本那台裝置能用；在 wr 裡存成 ~暱稱
  'CREATE TABLE IF NOT EXISTS score (race TEXT NOT NULL, name TEXT NOT NULL, t REAL NOT NULL, kind INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (race, name))', // 排行榜：每人每場只留最快的一次
  'INSERT OR IGNORE INTO score (race, name, t, kind, at) SELECT race, name, t, kind, at FROM wr', // 排行榜推出前就有的紀錄
  'CREATE TABLE IF NOT EXISTS room (code TEXT PRIMARY KEY, hash TEXT NOT NULL, at INTEGER NOT NULL)', // 連線房間：只幫忙交換連線資料，兩小時後清掉
  'CREATE TABLE IF NOT EXISTS knock (code TEXT NOT NULL, id TEXT NOT NULL, offer TEXT NOT NULL, answer TEXT, at INTEGER NOT NULL, PRIMARY KEY (code, id))',
  'CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, ev TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, ev))',
];
let ready = false; const hex = (b) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
const sha = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
/** 名稱：2～16 個字，中英文、數字、底線、減號；大小寫與全半形視為相同 */
export const nameOf = (s) => { const t = String(s ?? '').normalize('NFKC').trim(); return /^[\p{L}\p{N}_-]{2,16}$/u.test(t) ? { key: t.toLowerCase(), shown: t } : null; };
const day = (t) => new Date(t).toISOString().slice(0, 10);

const ROOM_LIFE = 2 * 3600e3, KNOCKS = 12, SDP = 20000, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** 連線房間，回傳 [內容, 狀態碼] */
async function room(db, path, b, now) {
  const pick = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((v) => ABC[v % ABC.length]).join(''), sdp = (v) => typeof v === 'string' && v.length > 20 && v.length < SDP;
  if (path === '/room/new') {
    await db.batch([db.prepare('DELETE FROM knock WHERE at < ?').bind(now - ROOM_LIFE), db.prepare('DELETE FROM room WHERE at < ?').bind(now - ROOM_LIFE)]);
    const key = pick(24); for (let i = 0; i < 5; i++) { const code = pick(4), r = await db.prepare('INSERT INTO room (code, hash, at) VALUES (?, ?, ?) ON CONFLICT (code) DO NOTHING').bind(code, await sha(key), now).run(); if (r.meta.changes) return [{ code, key }]; }
    return [{ err: 'busy' }, 503];
  }
  if (typeof b.code !== 'string' || !/^[A-Z2-9]{4}$/.test(b.code)) return [{ err: 'code' }, 400];
  const R = await db.prepare('SELECT hash FROM room WHERE code = ? AND at > ?').bind(b.code, now - ROOM_LIFE).first(); if (!R) return [{ err: 'noroom' }, 404];
  if (path === '/room/knock') {
    if (!sdp(b.offer)) return [{ err: 'bad' }, 400]; const n = await db.prepare('SELECT COUNT(*) AS n FROM knock WHERE code = ?').bind(b.code).first(); if (n.n >= KNOCKS) return [{ err: 'full' }, 429];
    const id = pick(8); await db.prepare('INSERT INTO knock (code, id, offer, at) VALUES (?, ?, ?, ?)').bind(b.code, id, b.offer, now).run(); return [{ id }];
  }
  if (path === '/room/wait') { const k = await db.prepare('SELECT answer FROM knock WHERE code = ? AND id = ?').bind(b.code, String(b.id)).first(); return [{ answer: k?.answer || null }]; }
  if (typeof b.key !== 'string' || (await sha(b.key)) !== R.hash) return [{ err: 'no' }, 403]; // 以下只有房主
  if (path === '/room/poll') { const r = await db.prepare('SELECT id, offer FROM knock WHERE code = ? AND answer IS NULL').bind(b.code).all(); return [{ knocks: r.results }]; }
  if (path === '/room/answer') { if (!sdp(b.answer)) return [{ err: 'bad' }, 400]; await db.prepare('UPDATE knock SET answer = ? WHERE code = ? AND id = ?').bind(b.answer, b.code, String(b.id)).run(); return [{ ok: 1 }]; }
  return [{ err: 'no' }, 404];
}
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
          const t = await db.prepare("SELECT n FROM hits WHERE day = ? AND ev = '_join'").bind(day(now)).first(); if (t?.n >= NEW_A_DAY) return say({ err: 'full' }, 429); const g = await db.prepare('SELECT hash FROM guest WHERE name = ?').bind(n.key).first(); if (g && g.hash !== (typeof b.guest === 'string' ? await sha(b.guest) : '')) return say({ err: 'taken' }, 409); const salt = rand(16), r = await db.prepare('INSERT INTO acc (name, shown, salt, hash, ver, played, d) VALUES (?, ?, ?, ?, 0, 0, NULL) ON CONFLICT (name) DO NOTHING').bind(n.key, n.shown, salt, await sha(salt + b.pass)).run();
          if (!r.meta.changes) return say({ err: 'taken' }, 409); await count(db, now, '_join');
        } else {
          const a = await db.prepare('SELECT salt, hash, bad, badAt FROM acc WHERE name = ?').bind(n.key).first(); if (!a) return say({ err: 'wrong' }, 401); const old = now - a.badAt > LOCK; if (a.bad >= TRY && !old) return say({ err: 'wait' }, 429);
          if ((await sha(a.salt + b.pass)) !== a.hash) { await db.prepare('UPDATE acc SET bad = ?, badAt = ? WHERE name = ?').bind(old ? 1 : a.bad + 1, now, n.key).run(); return say({ err: 'wrong' }, 401); } if (a.bad) await db.prepare('UPDATE acc SET bad = 0 WHERE name = ?').bind(n.key).run();
        }
        const token = rand(24); await db.prepare('INSERT INTO tok (hash, name, at) VALUES (?, ?, ?)').bind(await sha(token), n.key, now).run(); return say({ token, name: n.shown });
      }
      // 世界紀錄：每場比賽只留最快的一個，不用登入就能看
      const FROM = "FROM wr LEFT JOIN acc ON acc.name = wr.name LEFT JOIN guest ON wr.name = '~' || guest.name WHERE COALESCE(acc.shown, guest.shown) IS NOT NULL", WHO = 'COALESCE(acc.shown, guest.shown) AS name';
      if (path === '/wr') { const r = await db.prepare(`SELECT wr.race AS race, ${WHO}, wr.t AS t ${FROM}`).all(); return say({ guest: 1, board: 1, wr: Object.fromEntries(r.results.map((q) => [q.race, { name: q.name, t: q.t }])) }); }
      if (path === '/wr/get') { if (!RACE.test(b.race)) return say({ err: 'bad' }, 400); const g = await db.prepare(`SELECT ${WHO}, wr.t AS t, wr.kind AS kind, wr.d AS d ${FROM} AND wr.race = ?`).bind(b.race).first(); return g ? say(g) : say({ err: 'none' }, 404); }
      if (path === '/board') { // 前十名
        if (!RACE.test(b.race)) return say({ err: 'bad' }, 400); const r = await db.prepare("SELECT COALESCE(acc.shown, guest.shown) AS name, score.t AS t, score.kind AS kind FROM score LEFT JOIN acc ON acc.name = score.name LEFT JOIN guest ON score.name = '~' || guest.name WHERE score.race = ? AND COALESCE(acc.shown, guest.shown) IS NOT NULL ORDER BY score.t, score.at LIMIT 10").bind(b.race).all(); return say({ top: r.results });
      }
      if (path === '/wr/guest') { // 不用登入：暱稱第一次用的那台裝置佔住
        const n = nameOf(b.name); if (!n) return say({ err: 'name' }, 400); if (!/^[0-9a-f]{48}$/.test(b.id) || !good(b)) return say({ err: 'bad' }, 400); const hash = await sha(b.id);
        if (await db.prepare('SELECT 1 AS x FROM acc WHERE name = ?').bind(n.key).first()) return say({ err: 'taken' }, 409);
        const g = await db.prepare('SELECT hash FROM guest WHERE name = ?').bind(n.key).first(); if (g && g.hash !== hash) return say({ err: 'taken' }, 409);
        if (!g) { const t = await db.prepare("SELECT n FROM hits WHERE day = ? AND ev = '_guest'").bind(day(now)).first(); if (t?.n >= NEW_A_DAY) return say({ err: 'full' }, 429); await db.prepare('INSERT INTO guest (name, shown, hash, at) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO NOTHING').bind(n.key, n.shown, hash, now).run(); await count(db, now, '_guest'); }
        return say(await record(db, '~' + n.key, b, now));
      }
      if (path.startsWith('/room/')) return say(...(await room(db, path, b, now)));
      // 以下都要登入
      const me = typeof b.token === 'string' && (await db.prepare('SELECT acc.* FROM tok JOIN acc ON acc.name = tok.name WHERE tok.hash = ?').bind(await sha(b.token)).first()); if (!me) return say({ err: 'login' }, 401);
      if (path === '/load') return say({ name: me.shown, ver: me.ver, ago: me.d ? now - me.played : null, d: me.d, prevAgo: me.prev ? now - me.prevAt : null });
      if (path === '/prev') return say({ d: me.prev, ago: me.prev ? now - me.prevAt : null });
      if (path === '/logout') { await db.prepare('DELETE FROM tok WHERE hash = ?').bind(await sha(b.token)).run(); return say({ ok: 1 }); }
      if (path === '/delete') { await db.batch([db.prepare('DELETE FROM tok WHERE name = ?').bind(me.name), db.prepare('DELETE FROM acc WHERE name = ?').bind(me.name), db.prepare('DELETE FROM wr WHERE name = ?').bind(me.name), db.prepare('DELETE FROM score WHERE name = ?').bind(me.name)]); return say({ ok: 1 }); }
      if (path === '/wr/put') return good(b) ? say(await record(db, me.name, b, now)) : say({ err: 'bad' }, 400);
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
/** 成績的格式與合理範圍；路線長度要對得上時間（擋不住有心作弊） */
const good = (b) => { let d; try { d = JSON.parse(b.d); } catch { return false; } return RACE.test(b.race) && Number.isFinite(b.t) && b.t >= 10 && b.t <= 360 && Number.isInteger(b.kind) && b.kind >= 0 && b.kind <= 20 && b.d.length <= 80000 && Array.isArray(d) && d.length % 4 === 0 && d.every(Number.isFinite) && Math.abs(d.length / 4 * 0.2 - b.t) <= 3; };
/** 排行榜記下這個人最快的一次；比世界紀錄快再蓋過紀錄（路線給別人當幽靈車追）。回傳 { record, rank } */
const record = async (db, name, b, now) => {
  await db.prepare('INSERT INTO score (race, name, t, kind, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (race, name) DO UPDATE SET t = excluded.t, kind = excluded.kind, at = excluded.at WHERE excluded.t < score.t').bind(b.race, name, b.t, b.kind, now).run();
  const r = await db.prepare('INSERT INTO wr (race, name, t, kind, d, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (race) DO UPDATE SET name = excluded.name, t = excluded.t, kind = excluded.kind, d = excluded.d, at = excluded.at WHERE excluded.t < wr.t').bind(b.race, name, b.t, b.kind, b.d, now).run();
  const q = await db.prepare('SELECT COUNT(*) AS n FROM score WHERE race = ? AND t < (SELECT t FROM score WHERE race = ? AND name = ?)').bind(b.race, b.race, name).first();
  return { record: !!r.meta.changes, rank: q.n + 1 };
};
/** 進度是不是倒退了（重新開始、換回舊檔）：主線段數或聲望變少。倒退時舊的那份要留備份 */
const far = (t) => { try { const g = JSON.parse(JSON.parse(t).d['nh-game']); return [g.story?.i || 0, g.rep || 0]; } catch { return [0, 0]; } };
const back = (a, b) => { const x = far(a), y = far(b); return y[0] < x[0] || y[1] < x[1]; };
const count = (db, now, ev) => db.prepare('INSERT INTO hits (day, ev, n) VALUES (?, ?, 1) ON CONFLICT (day, ev) DO UPDATE SET n = n + 1').bind(day(now), ev).run();
