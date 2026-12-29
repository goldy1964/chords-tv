// חשבונות משתמשים: מי מחובר, מאיזה מכשיר, ואיפה שמור המידע שלו.
// במאגר (Upstash Redis):
//   cs:<טביעת אצבע>  - חיבור של מכשיר אחד. שומרים רק טביעת אצבע (SHA-256) של המפתח, לא את המפתח עצמו.
//   css:<משתמש>      - רשימת החיבורים של המשתמש, כדי שאפשר יהיה לנתק את כולם.
//   cjam:<קוד>      - הפלייליסט שמוצג למשתתפי ג'אם (api/jam.js). נמחק כשהג'אם נגמר.
//   cd:<משתמש>       - הפלייליסטים וקצב השירים (v = מספר גרסה, d = התוכן), והשם מחשבון Google (n).
//   cg, cg:, cgo:, cj: - פלייליסטים שמשתמשים בחרו לשתף (פירוט ב-api/shared.js).
//   cw:<מזהה>       - אישור Spotify מוצפן, בדרך מהטלפון לטלוויזיה (api/spotify.js). נמחק אחרי 10 דקות.
//   ct:/ctl:<מזהה> - רשימה בדרך מהטלפון לטלוויזיה, אחרי סריקת קוד (api/codes.js). נמחק אחרי חצי שעה.
//   cp:/cpa:<קוד>    - קוד חיבור של טלוויזיה, ואישור שלו. נמחקים אחרי 10 דקות.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { redisStrict as redis } from './store.js';

export const SITE = process.env.SITE_URL || 'https://chords-proxy.vercel.app';
const YEAR = 365 * 24 * 3600;
export const PAIR_SECONDS = 600;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // בלי תווים שמתבלבלים ביניהם

export const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
export const secret = () => randomBytes(32).toString('base64url');
export const newCode = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
export const cleanCode = (s) => {
  const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === 6 ? c : null;
};

export function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
export const cookie = (name, value, seconds, open) =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; Secure; SameSite=Lax${open ? '' : '; HttpOnly'}`;
// chords_s הוא המפתח, והדף לא יכול לקרוא אותו. chords_on רק אומר לדף "יש כאן חיבור".
const sessionCookies = (token) => [cookie('chords_s', token, YEAR), cookie('chords_on', '1', YEAR, true)];
export const noSession = [cookie('chords_s', '', 0), cookie('chords_on', '', 0, true)];

export async function createSession(res, user) {
  const token = secret(), h = sha(token);
  await redis([
    ['SET', 'cs:' + h, JSON.stringify({ sub: user.sub, email: user.email }), 'EX', YEAR],
    ['SADD', 'css:' + user.sub, h],
    ['EXPIRE', 'css:' + user.sub, YEAR],
  ]);
  res.setHeader('Set-Cookie', sessionCookies(token));
}

// מחזיר את המשתמש המחובר, או null. מאריך את החיבור בכל שימוש.
export async function currentUser(req, res) {
  const token = cookies(req).chords_s;
  if (!token) return null;
  const h = sha(token);
  const [raw] = await redis([['GETEX', 'cs:' + h, 'EX', YEAR]]);
  if (!raw) return null;
  if (res) res.setHeader('Set-Cookie', sessionCookies(token));
  return { ...JSON.parse(raw), session: h };
}

// בקשות שמשנות משהו מתקבלות רק מהאתר שלנו עצמו, ולא מאתר אחר שמנסה לפעול בשם המשתמש.
export const fromOurSite = (req) =>
  req.method === 'POST' && req.headers['x-chords'] === '1' && (!req.headers.origin || req.headers.origin === SITE);

export async function tooMany(key, limit, seconds) {
  const [, n] = await redis([['SET', 'cl:' + key, 0, 'EX', seconds, 'NX'], ['INCR', 'cl:' + key]]);
  return n > limit;
}
export const ip = (req) => sha(String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0]).slice(0, 16);
export { redis };
