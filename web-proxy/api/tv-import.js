// הוספת פלייליסט לטלוויזיה בסריקת קוד, בלי חשבון: הטלוויזיה מציגה קוד QR, הטלפון שסרק אותו מייבא רשימה,
// והרשימה עוברת לטלוויזיה דרך כאן. הטלפון יכול רק להוסיף, והטלוויזיה היחידה שיכולה לקרוא. נמחק אחרי חצי שעה.
//   POST {title}       - הטלוויזיה מבקשת קוד: {id, key, seconds, qr}. title = הפלייליסט שמוסיפים אליו, או ריק לרשימה חדשה
//   POST {id, hello}   - הטלפון שואל לאן מוסיפים: {title}
//   POST {id, list}    - הטלפון שולח {id, name, songs}
//   POST {id, key}     - הטלוויזיה שואלת מה הגיע: {lists}
// במאגר: ct:<מזהה> - טביעת האצבע של מפתח הטלוויזיה, ושם הפלייליסט. ctl:<מזהה> - הרשימות שנשלחו אליה.
import QRCode from 'qrcode';
import { SITE, sha, secret, fromOurSite, tooMany, ip, redis } from '../lib/accounts.js';

const SECONDS = 1800, MAX_LISTS = 10, MAX_SONGS = 100;
const ID = /^[\w-]{43}$/;
const line = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

function clean(list) {
  if (!list || typeof list !== 'object' || !/^[a-z0-9]{8,20}$/.test(list.id) || !Array.isArray(list.songs)) return null;
  const songs = list.songs.slice(0, MAX_SONGS)
    .filter((s) => s && typeof s.url === 'string' && s.url.length <= 1000 && /^https:\/\//i.test(s.url))
    .map((s) => ({ url: s.url, title: line(s.title, 200), artist: line(s.artist, 200) }));
  return songs.length ? { id: list.id, name: line(list.name, 100) || 'רשימה מיובאת', songs } : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!fromOurSite(req)) return res.status(403).end();
  const b = req.body || {};
  try {
    if (!b.id) {
      if (await tooMany('ct:' + ip(req), 30, 600)) return res.status(429).end();
      const id = secret(), key = secret();
      await redis([['SET', 'ct:' + id, JSON.stringify({ h: sha(key), title: line(b.title, 100) }), 'EX', SECONDS]]);
      return res.status(200).json({ id, key, seconds: SECONDS, qr: await QRCode.toString(SITE + '/#tv=' + id, { type: 'svg', margin: 0 }) });
    }
    if (typeof b.id !== 'string' || !ID.test(b.id)) return res.status(400).end();
    if (b.hello) {
      const [raw] = await redis([['GET', 'ct:' + b.id]]);
      return raw ? res.status(200).json({ title: JSON.parse(raw).title }) : res.status(404).end();
    }
    if (b.list) {
      const list = clean(b.list);
      if (!list) return res.status(400).end();
      if (await tooMany('ctl:' + ip(req), 30, 600)) return res.status(429).end();
      const [on, n] = await redis([['EXISTS', 'ct:' + b.id], ['LLEN', 'ctl:' + b.id]]);
      if (!on) return res.status(404).end();
      if (n >= MAX_LISTS) return res.status(429).end();
      await redis([['RPUSH', 'ctl:' + b.id, JSON.stringify(list)], ['EXPIRE', 'ctl:' + b.id, SECONDS]]);
      return res.status(200).json({ ok: true });
    }
    const [raw, lists] = await redis([['GET', 'ct:' + b.id], ['LRANGE', 'ctl:' + b.id, 0, -1]]);
    if (!raw || typeof b.key !== 'string' || sha(b.key) !== JSON.parse(raw).h) return res.status(404).end();
    return res.status(200).json({ lists: (lists || []).map((x) => JSON.parse(x)) });
  } catch (e) {
    console.log('tv import failed', e.message);
    return res.status(503).end();
  }
}
