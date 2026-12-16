// יומן אבחון של השלט בטלוויזיה.
// POST {lines:[...]} - האפליקציה שולחת שורות (שמות מקשים, כפתור מסומן, שגיאות). נשמרות 300 אחרונות.
// GET - מחזיר את השורות כטקסט. הזיכרון זמני (מתאפס כש-Vercel מכבה את השרת), ולכן כל שורה נכתבת גם ליומן של Vercel עם הקידומת TVLOG.
const MAX_LINES = 300;
const MAX_BYTES = 20000;
const buf = globalThis.__tvlog || (globalThis.__tvlog = []);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(buf.join('\n'));
  }
  if (req.method !== 'POST') return res.status(405).send('method not allowed');
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const lines = body && Array.isArray(body.lines) ? body.lines : null;
  if (!lines) return res.status(400).send('expected {lines:[...]}');
  if (JSON.stringify(lines).length > MAX_BYTES) return res.status(413).send('too large');
  const stamp = new Date().toISOString().slice(11, 19);
  for (const l of lines) {
    const line = stamp + ' ' + String(l).slice(0, 1000);
    console.log('TVLOG ' + line);
    buf.push(line);
  }
  if (buf.length > MAX_LINES) buf.splice(0, buf.length - MAX_LINES);
  return res.status(200).send('ok');
}
