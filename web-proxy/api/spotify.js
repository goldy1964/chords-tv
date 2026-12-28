// חיבור מרחוק ל-Spotify: הטלוויזיה מציגה ברקוד, המשתמש מאשר בטלפון, והאישור עובר לטלוויזיה דרך כאן.
// האישור מגיע מוצפן, ורק הטלוויזיה שהציגה את הברקוד יכולה לפתוח אותו: המפתח הפרטי לא יוצא ממנה.
// נמחק ברגע שהטלוויזיה לקחה אותו, או אחרי 10 דקות. ההצפנה עצמה נמצאת ב-spotify.js.
//   GET  ?key=<מפתח ציבורי> - הברקוד והקישור
//   POST {id, data}         - הטלפון מפקיד את האישור המוצפן
//   GET  ?id=<מזהה>         - הטלוויזיה שואלת אם הגיע. 204 אם עוד לא.
import QRCode from 'qrcode';
import { SITE, PAIR_SECONDS, fromOurSite, tooMany, ip, redis } from '../lib/accounts.js';

const ID = /^[0-9a-f]{64}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      const { id, data } = req.body || {};
      if (!fromOurSite(req)) return res.status(403).end();
      if (!ID.test(id) || typeof data !== 'string' || !/^[\w-]{20,6000}$/.test(data)) return res.status(400).end();
      if (await tooMany('sp:' + ip(req), 20, 600)) return res.status(429).end();
      const [ok] = await redis([['SET', 'cw:' + id, data, 'EX', PAIR_SECONDS, 'NX']]);
      return res.status(ok ? 200 : 409).json({ ok: !!ok });
    }
    const key = String(req.query.key || ''), id = String(req.query.id || '');
    if (/^[\w-]{87}$/.test(key)) {
      const link = SITE + '/spotify#' + key;
      return res.status(200).json({ link, seconds: PAIR_SECONDS, qr: await QRCode.toString(link, { type: 'svg', margin: 0 }) });
    }
    if (!ID.test(id)) return res.status(400).end();
    const [data] = await redis([['GETDEL', 'cw:' + id]]);
    return data ? res.status(200).json({ data }) : res.status(204).end();
  } catch (e) {
    console.log('spotify relay failed', e.message);
    return res.status(503).end();
  }
}
