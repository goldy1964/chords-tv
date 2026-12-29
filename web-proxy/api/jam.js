// הפלייליסט שמי שפתח ג'אם בחר להציג למשתתפים. בלי חשבון: מי שיש לו קוד של ג'אם רואה את מה שמוצג בו.
// הג'אם עצמו (השיר והגלילה) נמצא ב-Firebase של האתר המקורי, ולא עובר דרך כאן.
//   POST {code, key, list}  - המארח מציג פלייליסט, או מעדכן אותו. key = סוד אקראי שנוצר אצלו לכל ג'אם
//   POST {code, key, alive} - המארח עדיין בג'אם. 404 = המידע כבר נמחק, וצריך לשלוח שוב
//   POST {code, key, end}   - המארח הפסיק להציג
//   POST {code, v}          - משתתף מבקש את הפלייליסט: {v, list}, או 204 אם אין חדש, או 404 אם לא מוצג כלום
// במאגר: cjam:<קוד> - h טביעת האצבע של הסוד, v גרסה, d התוכן. נמחק כשהג'אם נגמר, או 10 דקות אחרי שהמארח נעלם.
import { sha, fromOurSite, tooMany, ip, redis } from '../lib/accounts.js';
import { cleanNote, extras } from '../lib/song-fields.js';

const SECONDS = 600, MAX_SONGS = 300, MAX_BYTES = 150000;
const text = (s, n) => String(s == null ? '' : s).slice(0, n);
const web = (u) => typeof u === 'string' && u.length <= 1000 && /^https?:\/\//i.test(u);

// רק מי שהציג ראשון בקוד הזה יכול לשנות או להפסיק
const MINE = "local h=redis.call('HGET',KEYS[1],'h') if h and h~=ARGV[1] then return -1 end ";
const SHOW = MINE + "redis.call('HSET',KEYS[1],'h',ARGV[1],'v',ARGV[2],'d',ARGV[3]) redis.call('EXPIRE',KEYS[1],ARGV[4]) return 1";
const ALIVE = MINE + "return redis.call('EXPIRE',KEYS[1],ARGV[2])";
const END = MINE + "redis.call('DEL',KEYS[1]) return 1";
// הקוד קצר. כדי שלא ינחשו קודים של אחרים: עד 20 קודים שונים ב-10 דקות מאותה רשת. להקה שלמה באותו בית היא קוד אחד.
const LOOK = "redis.call('SADD',KEYS[2],ARGV[1]) if redis.call('TTL',KEYS[2])<0 then redis.call('EXPIRE',KEYS[2],600) end " +
  "if redis.call('SCARD',KEYS[2])>20 then return -1 end return redis.call('HMGET',KEYS[1],'v','d')";

function clean(list) {
  if (!list || !Array.isArray(list.songs) || !list.songs.length || list.songs.length > MAX_SONGS || !list.songs.every((s) => s && web(s.url))) return null;
  const d = JSON.stringify({
    name: text(list.name, 200) || 'פלייליסט', note: cleanNote(list.note), save: list.save === true,
    songs: list.songs.map((s) => ({ url: s.url, title: text(s.title, 300), artist: text(s.artist, 300), ...extras(s), play: web(s.play) && s.play !== s.url ? s.play : undefined })),
  });
  return Buffer.byteLength(d) > MAX_BYTES ? null : d;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!fromOurSite(req)) return res.status(403).end();
  const b = req.body || {};
  if (typeof b.code !== 'string' || !/^[A-Z0-9]{4,8}$/.test(b.code)) return res.status(400).end();
  const room = 'cjam:' + b.code;
  try {
    if (b.key === undefined) {
      const [r] = await redis([['EVAL', LOOK, 2, room, 'cl:jam:' + ip(req), b.code]]);
      if (r === -1) return res.status(429).end();
      if (!r[1]) return res.status(404).end();
      return r[0] === b.v ? res.status(204).end() : res.status(200).json({ v: r[0], list: JSON.parse(r[1]) });
    }
    if (typeof b.key !== 'string' || b.key.length < 20 || b.key.length > 100) return res.status(400).end();
    const h = sha(b.key);
    if (b.list) {
      const d = clean(b.list);
      if (!d) return res.status(400).end();
      if (await tooMany('jams:' + ip(req), 200, 600)) return res.status(429).end();
      const [ok] = await redis([['EVAL', SHOW, 1, room, h, sha(d).slice(0, 16), d, SECONDS]]);
      return res.status(ok === 1 ? 200 : 403).json({ ok: ok === 1 });
    }
    const [ok] = await redis([b.end ? ['EVAL', END, 1, room, h] : ['EVAL', ALIVE, 1, room, h, SECONDS]]);
    return res.status(ok === 1 ? 200 : ok === 0 ? 404 : 403).json({ ok: ok === 1 });
  } catch (e) {
    console.log('jam failed', e.message);
    return res.status(503).end();
  }
}
