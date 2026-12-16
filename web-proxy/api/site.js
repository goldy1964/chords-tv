// מציג את אתר האקורדים המקורי (מ-Firebase) דרך הכתובת שלנו ב-Vercel,
// ומחליף בקוד שלו את כתובת השרת המתווך הישן והחסום בשרת החדש שלנו (/api/proxy).
const ORIGIN = 'https://chords-app-db8b6.web.app';
const OLD_PROXY = 'https://chords-proxy.tommer1999.workers.dev';
const NEW_PROXY = '/api/proxy';
// תוספת שלנו לאתר: חיפוש תוך כדי הקלדה (הקוד עצמו בקובץ live-search.js)
const LIVE_SEARCH = '<script src="/live-search.js" defer></script>';

export default async function handler(req, res) {
  const path = '/' + String(req.query.path || '');
  const qs = new URLSearchParams(req.query);
  qs.delete('path');
  const target = ORIGIN + path + (qs.toString() ? '?' + qs : '');
  try {
    const r = await fetch(target, { redirect: 'follow' });
    const type = r.headers.get('content-type') || 'application/octet-stream';
    res.status(r.status);
    res.setHeader('Content-Type', type);
    const cc = r.headers.get('cache-control');
    if (cc) res.setHeader('Cache-Control', cc);
    if (/javascript|html|json|text/.test(type)) {
      let body = await r.text();
      body = body.split(OLD_PROXY).join(NEW_PROXY);
      if (/html/.test(type)) body = body.replace('</head>', LIVE_SEARCH + '</head>');
      return res.send(body);
    }
    return res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    return res.status(502).send('site fetch failed: ' + e.message);
  }
}
