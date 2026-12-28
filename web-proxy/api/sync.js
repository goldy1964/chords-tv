// הפלייליסטים וקצב השירים של המשתמש המחובר.
// GET ?v=5&u=<uid> - מחזיר את המידע, או 204 אם אין חדש מאז גרסה 5 (ואז השם של המשתמש נמצא בכותרת X-Name).
// POST {v, data} - שומר, רק אם אף מכשיר אחר לא שמר בינתיים. אחרת 409 עם המידע העדכני, והמכשיר מאחד ומנסה שוב.
import { currentUser, fromOurSite, sha, noSession, redis } from '../lib/accounts.js';
import { cleanNote, cleanSet, extras } from '../lib/song-fields.js';

const MAX_BYTES = 1500000;
const SAVE = "local v=redis.call('HGET',KEYS[1],'v') or '0' if v~=ARGV[1] then return 0 end " +
  "redis.call('HSET',KEYS[1],'v',tostring(tonumber(v)+1),'d',ARGV[2]) return 1";

// שומרים רק את השדות שמכירים, כדי שלא ייכנס למאגר שום דבר אחר
const text = (s, n) => String(s == null ? '' : s).slice(0, n);
function clean(data) {
  if (!data || !Array.isArray(data.pl) || typeof data.bpm !== 'object' || !data.bpm) return null;
  const pl = data.pl.filter((p) => p && p.id && Array.isArray(p.songs)).map((p) => ({
    id: text(p.id, 40), name: text(p.name, 200), note: cleanNote(p.note),
    songs: p.songs.filter((s) => s && s.url).map((s) => ({ url: text(s.url, 1000), title: text(s.title, 300), artist: text(s.artist, 300), ...extras(s) })),
    addedAt: Number(p.addedAt) || 0,
  }));
  const bpm = {};
  for (const [url, n] of Object.entries(data.bpm)) if (n >= 30 && n <= 240) bpm[text(url, 1000)] = Math.round(n);
  const my = {}; // מה שהנגן שינה רק לעצמו בפלייליסטים משותפים: "<פלייליסט>|<שיר>" -> הגדרות
  for (const [at, set] of Object.entries(data.my || {})) if (cleanSet(set)) my[text(at, 1050)] = cleanSet(set);
  return { pl, bpm, my };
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
    const key = 'cd:' + user.sub;
    const load = async () => {
      const [[v, d, n]] = await redis([['HMGET', key, 'v', 'd', 'n']]);
      return { v: Number(v) || 0, data: d ? JSON.parse(d) : { pl: [], bpm: {} }, email: user.email, name: n || '', uid: sha(user.sub).slice(0, 16) };
    };
    if (req.method === 'GET') {
      // גם החשבון חייב להתאים: אם המכשיר עבר לחשבון אחר, מחזירים את הכול
      if (req.query.v && req.query.u === sha(user.sub).slice(0, 16)) {
        const [[v, n]] = await redis([['HMGET', key, 'v', 'n']]);
        if (String(v || 0) === String(req.query.v)) {
          res.setHeader('X-Name', encodeURIComponent(n || ''));
          return res.status(204).end();
        }
      }
      return res.json(await load());
    }
    const data = clean((req.body || {}).data), v = Number((req.body || {}).v) || 0;
    if (!data) return res.status(400).json({ error: 'bad data' });
    // דף שנפתח לפני העדכון לא מכיר את ההגדרות האישיות ולא שולח אותן, לכן משאירים את מה שכבר שמור
    if (!req.body.data.my) data.my = (await load()).data.my || {};
    const body = JSON.stringify(data);
    if (Buffer.byteLength(body) > MAX_BYTES) return res.status(413).json({ error: 'too large' });
    const [saved] = await redis([['EVAL', SAVE, 1, key, String(v), body]]);
    return saved === 1 ? res.json({ v: v + 1 }) : res.status(409).json(await load());
  } catch (e) {
    console.log('sync failed', e.message);
    return res.status(500).json({ error: 'server' });
  }
}
