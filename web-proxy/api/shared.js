// פלייליסטים משותפים בין כל הנגנים.
// שום פלייליסט לא מגיע לכאן בלי שהבעלים בחר לשתף אותו. "פרטי" = הוא פשוט לא נמצא כאן.
//   GET                  - הרשימה של כל הפלייליסטים המשותפים (שם, מספר שירים, של מי)
//   GET  ?id=<מזהה>      - פלייליסט משותף אחד, עם השירים
//   GET  ?sync=1&sig=... - המשותפים שלי ואלה שהוספתי אליי, או 204 אם אין חדש
// אף אחד לא משתתף בפלייליסט אוטומטית: נגן מצטרף בעצמו, ומאז שמו רשום בו. רק הבעלים והמשתתפים רואים את השמות.
//   POST {act, id, ...}  - share: הבעלים משתף או משנה הרשאה | save: שמירת עריכה | drop: הבעלים מפסיק לשתף
//                          join / leave: הוספה והסרה מהרשימות שלי
// במאגר:
//   cg:<מזהה>  - פלייליסט: v מספר גרסה, d התוכן, t שם, e הערה, c מספר שירים, o הבעלים, n השם הקצר שלו, m הרשאה
//   cgm:<מזהה> - המשתתפים: מזהה חשבון -> שם קצר. נמחק כשהבעלים מפסיק לשתף, ואז שיתוף חדש מתחיל בלי משתתפים.
//   cg         - כל המזהים, לפי זמן העדכון.   cgo:<משתמש> - מה ששיתף.   cj:<משתמש> - מה שהוסיף אליו.
// כתובת המייל ומזהה החשבון של הבעלים לא יוצאים מכאן לאף אחד.
import { currentUser, fromOurSite, sha, noSession, tooMany, redis } from '../lib/accounts.js';
import { cleanNote, extras } from '../lib/song-fields.js';

const MAX_BYTES = 300000, MAX_OWN = 200, SHOW = 300;
const MODES = ['all', 'view']; // all = מי שהצטרף עורך, view = רק הבעלים עורך
const FIELDS = "'v','d','t','c','o','n','m','e'";

const READ = `local r={} for i,k in ipairs(KEYS) do r[i]=redis.call('HMGET',k,${FIELDS}) end return r`;
const MEMBERS = `local r={} for i,k in ipairs(KEYS) do r[i]=redis.call('HGETALL',k) end return r`;
// הגרסה מתחילה מהשעה הנוכחית ורק עולה, גם אם שיתפו מחדש. כך מכשיר יודע להתעלם מתשובה ישנה.
// KEYS: הפלייליסט, הרשימה הכללית, מה ששיתפתי. ARGV: מזהה, אני, שם קצר, הרשאה, תוכן, שם, מספר שירים, זמן, הערה
const SHARE = "local o=redis.call('HGET',KEYS[1],'o') if o and o~=ARGV[2] then return -2 end " +
  "if not o then redis.call('HSET',KEYS[1],'v',ARGV[8],'o',ARGV[2],'d',ARGV[5],'t',ARGV[6],'c',ARGV[7],'e',ARGV[9]) redis.call('ZADD',KEYS[2],ARGV[8],ARGV[1]) end " +
  "redis.call('HSET',KEYS[1],'n',ARGV[3],'m',ARGV[4]) redis.call('SADD',KEYS[3],ARGV[1]) return 1";
// ARGV: מזהה, אני, גרסה, תוכן, שם, מספר שירים, זמן, הערה. ההרשאה נבדקת כאן, יחד עם השמירה, כדי שלא תשתנה באמצע.
const SAVE = "local r=redis.call('HMGET',KEYS[1],'v','o','m') if not r[2] then return -1 end " +
  "if r[2]~=ARGV[2] and (r[3]~='all' or redis.call('HEXISTS',KEYS[3],ARGV[2])==0) then return -2 end if r[1]~=ARGV[3] then return 0 end " +
  "redis.call('HSET',KEYS[1],'v',tostring(tonumber(r[1])+1),'d',ARGV[4],'t',ARGV[5],'c',ARGV[6],'e',ARGV[8]) redis.call('ZADD',KEYS[2],ARGV[7],ARGV[1]) return 1";
const DROP = "if redis.call('HGET',KEYS[1],'o')~=ARGV[2] then return 0 end " +
  "redis.call('DEL',KEYS[1],KEYS[4]) redis.call('ZREM',KEYS[2],ARGV[1]) redis.call('SREM',KEYS[3],ARGV[1]) return 1";

const text = (s, n) => String(s == null ? '' : s).slice(0, n);
const goodId = (id) => (/^[a-z0-9]{4,40}$/i.test(String(id || '')) ? String(id) : null);
// "חיים גולד" מוצג לאחרים כ"חיים ג."
const shortName = (name) => {
  const [first, ...rest] = String(name || '').trim().split(/\s+/), last = rest.pop();
  return text(first, 30) + (last ? ' ' + [...last][0] + '.' : '');
};
function clean(b) {
  if (!Array.isArray(b.songs) || b.songs.length > 1000) return null;
  // הכתובות האלה נפתחות אצל אנשים אחרים, לכן רק כתובות אינטרנט רגילות
  if (!b.songs.every((s) => s && /^https?:\/\//i.test(s.url) && String(s.url).length <= 1000)) return null;
  const songs = b.songs.map((s) => ({ url: String(s.url), title: text(s.title, 300), artist: text(s.artist, 300), ...extras(s) }));
  const d = JSON.stringify(songs);
  return Buffer.byteLength(d) > MAX_BYTES ? null : { d, t: text(b.name, 200) || 'פלייליסט', c: songs.length, e: cleanNote(b.note) || '' };
}
const pairs = (flat) => flat.flatMap((sub, i) => (i % 2 ? [] : [{ sub, name: flat[i + 1] }]));
const isIn = (p, sub) => p.members.some((m) => m.sub === sub);
async function read(ids) {
  if (!ids.length) return [];
  const [rows, members] = await redis([['EVAL', READ, ids.length, ...ids.map((id) => 'cg:' + id)],
    ['EVAL', MEMBERS, ids.length, ...ids.map((id) => 'cgm:' + id)]]);
  return rows.map(([v, d, t, c, o, n, m, e], i) => (o ? { id: ids[i], v: Number(v), d, name: t, note: e || undefined, count: Number(c), owner: o, by: n || '', mode: m, members: pairs(members[i]) } : null)).filter(Boolean);
}
// with = השמות של שאר המשתתפים, רק למי ששייך לפלייליסט
const full = (p, sub) => ({
  id: p.id, v: p.v, name: p.name, note: p.note, songs: JSON.parse(p.d), mode: p.mode, mine: p.owner === sub, by: p.by,
  ...(p.owner === sub || isIn(p, sub) ? { with: p.members.filter((m) => m.sub !== sub).map((m) => m.name).sort() } : {}),
});

async function get(req, res, sub) {
  if (req.query.id) {
    const id = goodId(req.query.id), [p] = id ? await read([id]) : [];
    return p ? res.json(full(p, sub)) : res.status(404).json({ error: 'gone' });
  }
  const [own, joined, all] = await redis([['SMEMBERS', 'cgo:' + sub], ['SMEMBERS', 'cj:' + sub],
    ...(req.query.sync ? [] : [['ZREVRANGE', 'cg', 0, SHOW - 1]])]);
  if (!req.query.sync) {
    const lists = (await read(all)).filter((p) => p.count > 0).map((p) => (
      { id: p.id, name: p.name, count: p.count, by: p.by, mode: p.mode, mine: p.owner === sub, joined: isIn(p, sub) }));
    return res.json({ lists });
  }
  const mine = (await read([...new Set([...own, ...joined])].sort())).filter((p) => p.owner === sub || isIn(p, sub));
  const left = joined.filter((id) => !mine.some((p) => p.id === id)); // הבעלים הפסיק לשתף
  if (left.length) await redis([['SREM', 'cj:' + sub, ...left]]);
  const out = { uid: sha(sub).slice(0, 16), lists: mine.map((p) => full(p, sub)) };
  const sig = sha(JSON.stringify(out)).slice(0, 16);
  return req.query.sig === sig ? res.status(204).end() : res.json({ ...out, sig });
}

async function post(req, res, sub) {
  const b = req.body || {}, id = goodId(b.id);
  if (!id) return res.status(400).json({ error: 'bad id' });
  if (await tooMany('sh:' + sub, 300, 600)) return res.status(429).json({ error: 'too many' });
  const key = 'cg:' + id, own = 'cgo:' + sub, joined = 'cj:' + sub, members = 'cgm:' + id;
  if (b.act === 'share') {
    const p = clean(b);
    if (!p || !MODES.includes(b.mode)) return res.status(400).json({ error: 'bad data' });
    const [n, name] = await redis([['SCARD', own], ['HGET', 'cd:' + sub, 'n']]);
    if (n >= MAX_OWN) return res.status(413).json({ error: 'too many lists' });
    const [ok] = await redis([['EVAL', SHARE, 3, key, 'cg', own, id, sub, shortName(name), b.mode, p.d, p.t, p.c, Date.now(), p.e]]);
    return ok === 1 ? res.json({ ok: true }) : res.status(403).json({ error: 'not yours' });
  }
  if (b.act === 'save') {
    const p = clean(b);
    if (!p) return res.status(400).json({ error: 'bad data' });
    const [ok] = await redis([['EVAL', SAVE, 3, key, 'cg', members, id, sub, String(Number(b.v) || 0), p.d, p.t, p.c, Date.now(), p.e]]);
    if (ok === 1) return res.json({ v: Number(b.v) + 1 });
    return res.status(ok === 0 ? 409 : ok === -1 ? 404 : 403).json({ error: 'not saved' });
  }
  if (b.act === 'drop') {
    await redis([['EVAL', DROP, 4, key, 'cg', own, members, id, sub]]);
    return res.json({ ok: true });
  }
  if (b.act === 'join') {
    const [owner, name] = await redis([['HGET', key, 'o'], ['HGET', 'cd:' + sub, 'n']]);
    if (!owner) return res.status(404).json({ error: 'gone' });
    if (owner !== sub) await redis([['HSET', members, sub, shortName(name) || 'נגן בלי שם'], ['SADD', joined, id]]);
    return res.json({ ok: true });
  }
  if (b.act === 'leave') {
    await redis([['HDEL', members, sub], ['SREM', joined, id]]);
    return res.json({ ok: true });
  }
  return res.status(400).json({ error: 'bad act' });
}

// מחיקת החשבון: כל מה שהמשתמש שיתף מפסיק להיות משותף
export async function forgetShared(sub) {
  const [own, joined] = await redis([['SMEMBERS', 'cgo:' + sub], ['SMEMBERS', 'cj:' + sub]]);
  await redis([...own.map((id) => ['EVAL', DROP, 4, 'cg:' + id, 'cg', 'cgo:' + sub, 'cgm:' + id, id, sub]),
    ...joined.map((id) => ['HDEL', 'cgm:' + id, sub]), ['DEL', 'cgo:' + sub, 'cj:' + sub]]);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && !fromOurSite(req)) return res.status(403).json({ error: 'forbidden' });
  try {
    const user = await currentUser(req, res);
    if (!user) {
      res.setHeader('Set-Cookie', noSession);
      return res.status(401).json({ error: 'signed out' });
    }
    return await (req.method === 'GET' ? get : post)(req, res, user.sub);
  } catch (e) {
    console.log('shared failed', e.message);
    return res.status(500).json({ error: 'server' });
  }
}
