// שרת מתווך קטן לאתר האקורדים, רץ ב-Vercel.
// האתר שולח לכאן: /api/proxy?url=<כתובת ב-Tab4U או Ultimate Guitar>&ua=<זהות דפדפן>
// והשרת מביא את הדף ומחזיר אותו כטקסט. עונה רק לאתר שלנו: אתר אחר לא יכול להשתמש בו.
const ALLOW = /(^|\.)(tab4u\.com|ultimate-guitar\.com)$/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const WAIT = [9000, 12000]; // כמה מחכים לאתר בניסיון הראשון ובשני. בלי זה בקשה תקועה הייתה נשארת פתוחה דקות.
const good = (u) => u.protocol === 'https:' && ALLOW.test(u.hostname);

async function load(url, ua, ms) {
  const r = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(ms),
    headers: {
      'User-Agent': ua,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'he,en;q=0.8',
    },
  });
  return { status: r.status, url: r.url, body: await r.text() };
}

export default async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).end();
  if (req.headers['sec-fetch-site'] === 'cross-site') return res.status(403).send('forbidden');

  let u;
  try { u = new URL(String(req.query.url || '')); } catch { return res.status(400).send('bad url'); }
  if (!good(u)) return res.status(403).send('host not allowed');
  const ua = String(req.query.ua || UA).replace(/[^\x20-\x7e]/g, '').slice(0, 300) || UA;

  let r, error;
  for (const ms of WAIT) {
    try { r = await load(u.toString(), ua, ms); error = null; } catch (e) { r = null; error = e; }
    // ניסיון נוסף רק על תקלה רגעית: אין תשובה, דף ריק או שגיאת שרת. "עמוס" (429) ו"לא נמצא" חוזרים מיד.
    if (r && r.body && r.status < 500) break;
  }
  if (!r) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(504).send(error && error.name === 'TimeoutError' ? 'site is slow' : 'fetch failed');
  }
  if (!good(new URL(r.url))) return res.status(502).send('unexpected redirect');
  // Ultimate Guitar מחזיר "לא נמצא" (404) כשאין תוצאות, והאתר מציג את זה כ"החיפוש נכשל".
  // במקרה כזה מחזירים "הצלחה" עם רשימה ריקה.
  let status = r.status;
  if (status === 404 && /ultimate-guitar\.com$/i.test(u.hostname) && u.pathname === '/search.php') status = 200;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('x-final-url', r.url);
  // תוצאות חיפוש כמעט לא משתנות: נשמרות ליום, כך שחיפוש חוזר (של כל נגן) חוזר מיד, ואחר כך מתעדכנות ברקע.
  // שיר נשמר 10 דקות בלבד. דף ריק או שגיאה הם תקלה באתר, ולא נשמרים.
  const ok = r.body && (r.status < 400 || status === 200), search = /^\/(resultsSimple|search\.php)$/.test(u.pathname);
  res.setHeader('Cache-Control', !ok ? 'no-store' : search ? 'public, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=600');
  return res.status(status).send(r.body);
}
