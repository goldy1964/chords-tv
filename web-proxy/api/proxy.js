// שרת מתווך קטן לאתר האקורדים, רץ ב-Vercel.
// האתר שולח לכאן: /api/proxy?url=<כתובת ב-Tab4U או Ultimate Guitar>&ua=<זהות דפדפן>
// והשרת מביא את הדף ומחזיר אותו כטקסט, עם הרשאה (CORS) לאתר לקרוא אותו.
const ALLOW = /(^|\.)(tab4u\.com|ultimate-guitar\.com)$/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Expose-Headers', 'x-final-url');
  if (req.method === 'OPTIONS') return res.status(204).end();

  let u;
  try { u = new URL(String(req.query.url || '')); } catch { return res.status(400).send('bad url'); }
  if (u.protocol !== 'https:' || !ALLOW.test(u.hostname)) return res.status(403).send('host not allowed');

  try {
    const r = await fetch(u.toString(), {
      redirect: 'follow',
      headers: {
        'User-Agent': String(req.query.ua || UA),
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'he,en;q=0.8',
      },
    });
    const body = await r.text();
    // Ultimate Guitar מחזיר "לא נמצא" (404) כשאין תוצאות, והאתר מציג את זה כ"החיפוש נכשל".
    // במקרה כזה מחזירים "הצלחה" עם רשימה ריקה.
    let status = r.status;
    if (status === 404 && /ultimate-guitar\.com$/i.test(u.hostname) && u.pathname === '/search.php') status = 200;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('x-final-url', r.url);
    // תוצאות חיפוש כמעט לא משתנות: נשמרות ליום, כך שחיפוש חוזר (של כל נגן) חוזר מיד. דף ריק הוא תקלה באתר, ולא נשמר.
    const search = /^\/(resultsSimple|search\.php)$/.test(u.pathname);
    res.setHeader('Cache-Control', !body ? 'no-store' : 'public, s-maxage=' + (search && r.ok ? 86400 : 600));
    return res.status(status).send(body);
  } catch (e) {
    return res.status(502).send('fetch failed: ' + e.message);
  }
}
