// קודים לסריקה (QR). הדף שמציג אותם: import-list.js (קבלת רשימה) ו-codes.js (שיר ופלייליסט).
//
// קבלת פלייליסט מהטלפון, בלי חשבון: המסך (בדרך כלל טלוויזיה) מציג קוד, הטלפון שסרק אותו מייבא רשימה,
// והרשימה עוברת למסך דרך כאן. הטלפון יכול רק להוסיף, ורק המסך שהציג את הקוד יכול לקרוא. נמחק אחרי חצי שעה.
//   POST {title, tv}   - הטלוויזיה מבקשת קוד: {id, key, seconds, qr}. title = הפלייליסט שמוסיפים אליו, או ריק לרשימה חדשה
//   POST {id, hello}   - הטלפון שואל לאן מוסיפים: {title, tv}
//   POST {id, list}    - הטלפון שולח {id, name, songs}
//   POST {id, key}     - הטלוויזיה שואלת מה הגיע: {lists}
// במאגר: ct:<מזהה> - טביעת האצבע של מפתח הטלוויזיה, ושם הפלייליסט. ctl:<מזהה> - הרשימות שנשלחו אליה.
//
// קוד של שיר:       POST {song: {url, title, artist}} - {link, qr}. POST {show: <מזהה>} - {song}. נשמר ב-cq:<מזהה> ל-30 יום.
// קוד של פלייליסט:  POST {shared: <מזהה>} - {link, qr}. הקוד רק מפנה: מי רשאי לראות אותו נקבע ב-api/shared.js.
import QRCode from 'qrcode';
import { SITE, sha, secret, fromOurSite, tooMany, ip, redis } from '../lib/accounts.js';

const SONG_SECONDS = 30 * 24 * 3600;
const SECONDS = 1800, MAX_LISTS = 10, MAX_SONGS = 100;
const ID = /^[\w-]{43}$/;
const line = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

const draw = async (hash) => { const link = SITE + '/#' + hash; return { link, qr: await QRCode.toString(link, { type: 'svg', margin: 0 }) }; };
const cleanSong = (s) => (s && typeof s.url === 'string' && s.url.length <= 1000 && /^https:\/\//i.test(s.url)
  ? { url: s.url, title: line(s.title, 200), artist: line(s.artist, 200) } : null);

function clean(list) {
  if (!list || typeof list !== 'object' || !/^[a-z0-9]{8,20}$/.test(list.id) || !Array.isArray(list.songs)) return null;
  const songs = list.songs.slice(0, MAX_SONGS)
    .map(cleanSong).filter(Boolean);
  return songs.length ? { id: list.id, name: line(list.name, 100) || 'רשימה מיובאת', songs } : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!fromOurSite(req)) return res.status(403).end();
  const b = req.body || {};
  try {
    if (b.song) {
      const song = cleanSong(b.song);
      if (!song) return res.status(400).end();
      if (await tooMany('cq:' + ip(req), 120, 600)) return res.status(429).end();
      const text = JSON.stringify(song), id = sha(text).slice(0, 20); // אותו שיר מקבל תמיד אותו קוד
      await redis([['SET', 'cq:' + id, text, 'EX', SONG_SECONDS]]);
      return res.status(200).json(await draw('song=' + id));
    }
    if (b.show) {
      const [raw] = /^[0-9a-f]{20}$/.test(b.show) ? await redis([['GET', 'cq:' + b.show]]) : [];
      return raw ? res.status(200).json({ song: JSON.parse(raw) }) : res.status(404).end();
    }
    if (b.shared) return /^[\w-]{4,40}$/.test(b.shared) ? res.status(200).json(await draw('list=' + b.shared)) : res.status(400).end();
    if (!b.id) {
      if (await tooMany('ct:' + ip(req), 30, 600)) return res.status(429).end();
      const id = secret(), key = secret();
      await redis([['SET', 'ct:' + id, JSON.stringify({ h: sha(key), title: line(b.title, 100), tv: !!b.tv }), 'EX', SECONDS]]);
      return res.status(200).json({ id, key, seconds: SECONDS, qr: await QRCode.toString(SITE + '/#tv=' + id, { type: 'svg', margin: 0 }) });
    }
    if (typeof b.id !== 'string' || !ID.test(b.id)) return res.status(400).end();
    if (b.hello) {
      const [raw] = await redis([['GET', 'ct:' + b.id]]);
      return raw ? res.status(200).json({ title: JSON.parse(raw).title, tv: JSON.parse(raw).tv }) : res.status(404).end();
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
