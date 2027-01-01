// יומן אבחון של האפליקציה בטלוויזיה.
// POST {lines:[...], ver?, dev?, model?}  (model = דגם המכשיר, למשל Sony BRAVIA) - האפליקציה שולחת שורות (שמות מקשים, כפתור מסומן, זמני תגובה, שגיאות).
//   כל שורה נשמרת במאגר הקבוע (Upstash Redis) לפי תאריך בישראל, ל-8 ימים, וגם בזיכרון הזמני (300 אחרונות).
// GET ?key=<LOG_KEY> - מחזיר את השורות האחרונות כטקסט. בלי משתנה הסביבה LOG_KEY ב-Vercel הקריאה סגורה: היומן כולל דגמי מכשירים.
import { createHash, timingSafeEqual } from 'node:crypto';
import { hasStore, redis, ilDate, dayKey, KEEP_SECONDS } from '../lib/store.js';
import { tooMany, ip } from '../lib/accounts.js';

const MAX_LINES = 300;
const MAX_BYTES = 20000;
const MAX_DAY = 30000; // שורות ביום, כדי שאף אחד לא יוכל למלא את המאגר
const hash = (s) => createHash('sha256').update(String(s || '')).digest();
const buf = globalThis.__tvlog || (globalThis.__tvlog = []);
// שורה מהמאגר (זמן|גרסה|מכשיר|טקסט) בחזרה לצורה הקריאה: שעה, ואז הטקסט
const fmt = (r) => { const p = r.split('|'); return p.length < 4 ? r : p[0].slice(11, 19) + ' ' + (p[1] ? '[' + p[1] + (p[2] ? ' ' + p[2] : '') + '] ' : '') + p.slice(3).join('|'); };
const clean = (s, n) => String(s == null ? '' : s).replace(/[|\r\n]/g, ' ').slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    if (!process.env.LOG_KEY || !timingSafeEqual(hash(req.query.key), hash(process.env.LOG_KEY))) return res.status(404).send('not found');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (hasStore) {
      try {
        const [rows] = await redis([['LRANGE', dayKey(ilDate()), -MAX_LINES, -1]]);
        if (rows && rows.length) return res.status(200).send(rows.map(fmt).join('\n'));
      } catch (e) { console.log('TVLOG store read failed', e.message); }
    }
    return res.status(200).send(buf.join('\n'));
  }
  if (req.method !== 'POST') return res.status(405).send('method not allowed');
  if (hasStore) { try { if (await tooMany('log:' + ip(req), 600, 600)) return res.status(429).send('too many'); } catch (e) { /* המאגר לא זמין: היומן ממשיך בזיכרון */ } }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const lines = body && Array.isArray(body.lines) ? body.lines : null;
  if (!lines) return res.status(400).send('expected {lines:[...]}');
  if (JSON.stringify(body).length > MAX_BYTES) return res.status(413).send('too large');
  const now = new Date();
  const iso = now.toISOString().slice(0, 19) + 'Z';
  const ver = clean(body.ver, 20), model = String(body.model || '').replace(/\s*\|\s*/g, ', ').replace(/[\r\n@]/g, ' ').trim().slice(0, 80);
  const dev = clean(body.dev, 40).replace(/@/g, '') + (model ? '@' + model : '');
  // צורת שורה במאגר: זמן|גרסה|מכשיר@דגם|טקסט
  const stored = lines.map((l) => iso + '|' + ver + '|' + dev + '|' + String(l).replace(/[\r\n]+/g, ' ').slice(0, 1000));
  for (const l of lines) {
    const line = iso.slice(11, 19) + ' ' + String(l).slice(0, 1000);
    console.log('TVLOG ' + line);
    buf.push(line);
  }
  if (buf.length > MAX_LINES) buf.splice(0, buf.length - MAX_LINES);
  if (hasStore && stored.length) {
    const key = dayKey(ilDate(now));
    try { await redis([['RPUSH', key, ...stored], ['LTRIM', key, -MAX_DAY, -1], ['EXPIRE', key, KEEP_SECONDS]]); }
    catch (e) { console.log('TVLOG store write failed', e.message); }
  }
  return res.status(200).send('ok');
}
