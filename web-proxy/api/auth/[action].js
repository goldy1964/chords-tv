// התחברות עם חשבון Google, וחיבור טלוויזיה בקוד.
//   GET  start    - שולח לדף ההתחברות של Google
//   GET  callback - Google מחזירה לכאן אחרי ההתחברות
//   POST pair     - הטלוויזיה מבקשת קוד, ואחר כך שואלת אם הוא אושר
//   GET  code     - דף האישור בטלפון שואל לאיזה מכשיר שייך הקוד
//   POST approve  - המשתמש המחובר בטלפון מאשר את הקוד
//   POST logout   - ניתוק המכשיר הזה
//   POST delete   - מחיקת כל המידע השמור וניתוק כל המכשירים
import QRCode from 'qrcode';
import {
  SITE, PAIR_SECONDS, sha, secret, newCode, cleanCode, cookies, cookie, noSession,
  createSession, currentUser, fromOurSite, tooMany, ip, redis,
} from '../../lib/accounts.js';
import { forgetShared } from '../shared.js';

const CALLBACK = SITE + '/api/auth/callback';
const ID = process.env.GOOGLE_CLIENT_ID || '', KEY = process.env.GOOGLE_CLIENT_SECRET || '';

async function start(req, res) {
  if (!ID || !KEY) return res.status(503).send('sign-in is not configured');
  const state = secret(), verifier = secret(), code = cleanCode(req.query.c) || '';
  res.setHeader('Set-Cookie', cookie('chords_o', [state, verifier, code].join('.'), 600));
  // again=1: מי שכבר מחובר חוזר ל-Google רק כדי לאשר את השם, עם אותו חשבון ובלי לבחור מחדש
  const user = req.query.again ? await currentUser(req) : null;
  const q = new URLSearchParams({
    client_id: ID, redirect_uri: CALLBACK, response_type: 'code', scope: 'openid email profile', state,
    code_challenge: Buffer.from(sha(verifier), 'hex').toString('base64url'), code_challenge_method: 'S256',
    ...(user && user.email ? { login_hint: user.email } : { prompt: 'select_account' }), hl: 'iw',
  });
  return res.redirect(302, 'https://accounts.google.com/o/oauth2/v2/auth?' + q);
}

async function callback(req, res) {
  const [state, verifier, code] = (cookies(req).chords_o || '').split('.');
  const back = (code ? '/link?c=' + code + '&' : '/link?');
  const fail = (why) => {
    res.setHeader('Set-Cookie', cookie('chords_o', '', 0));
    return res.redirect(302, back + 'error=' + why);
  };
  if (!state || req.query.state !== state) return fail('state');
  if (!req.query.code) return fail('cancelled');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: ID, client_secret: KEY, code: String(req.query.code), code_verifier: verifier,
      redirect_uri: CALLBACK, grant_type: 'authorization_code',
    }),
  });
  if (!r.ok) {
    console.log('google token failed', r.status);
    return fail(r.status === 401 ? 'config' : 'google'); // 401: המפתח שלנו עצמו לא תקין
  }
  // התשובה הגיעה ישירות מ-Google בחיבור מאובטח, ולכן מספיק לבדוק שהיא מיועדת לנו ובתוקף
  const t = JSON.parse(Buffer.from(String((await r.json()).id_token).split('.')[1], 'base64url').toString());
  if (t.aud !== ID || !/^(https:\/\/)?accounts\.google\.com$/.test(t.iss) || t.exp * 1000 < Date.now() || !t.sub) return fail('google');
  // השם שמור פעם אחת לחשבון, ולא לכל מכשיר: כך גם מכשירים שכבר מחוברים מקבלים אותו בסנכרון הבא
  const name = String(t.name || '').trim().slice(0, 80);
  // לחשבון בלי שם נשמר שם ריק, כדי לדעת שכבר שאלנו
  await redis([[name ? 'HSET' : 'HSETNX', 'cd:' + t.sub, 'n', name]]);
  await createSession(res, { sub: String(t.sub), email: String(t.email || '') });
  res.setHeader('Set-Cookie', [...res.getHeader('Set-Cookie'), cookie('chords_o', '', 0)]);
  return res.redirect(302, code ? '/link?c=' + code : '/');
}

async function pair(req, res) {
  const b = req.body || {}, code = cleanCode(b.code);
  if (!b.code) {
    if (await tooMany('pair:' + ip(req), 30, 600)) return res.status(429).json({ error: 'too many' });
    const key = secret(), device = String(b.device || '').replace(/[^\w .()-]/g, '').trim().slice(0, 60);
    let fresh;
    for (let i = 0; i < 5; i++) {
      fresh = newCode();
      const [ok] = await redis([['SET', 'cp:' + fresh, JSON.stringify({ h: sha(key), device }), 'EX', PAIR_SECONDS, 'NX']]);
      if (ok) break;
      fresh = null;
    }
    if (!fresh) return res.status(503).json({ error: 'try again' });
    const link = SITE + '/link?c=' + fresh;
    return res.json({ code: fresh, key, link, seconds: PAIR_SECONDS, qr: await QRCode.toString(link, { type: 'svg', margin: 0 }) });
  }
  if (!code) return res.status(400).json({ error: 'bad code' });
  const [raw, user] = await redis([['GET', 'cp:' + code], ['GET', 'cpa:' + code]]);
  // רק המכשיר שביקש את הקוד יכול להתחבר איתו: הוא היחיד שמכיר את המפתח
  if (!raw || JSON.parse(raw).h !== sha(b.key)) return res.json({ state: 'gone' });
  if (!user) return res.json({ state: 'wait' });
  const [first] = await redis([['DEL', 'cp:' + code], ['DEL', 'cpa:' + code]]);
  if (!first) return res.json({ state: 'gone' });
  await createSession(res, JSON.parse(user));
  return res.json({ state: 'ok' });
}

async function code(req, res) {
  const user = await currentUser(req);
  const out = { email: user ? user.email : null };
  const c = cleanCode(req.query.c);
  if (user && c) {
    if (await tooMany('code:' + user.sub, 30, 600)) return res.status(429).json({ error: 'too many' });
    const [raw, n] = await redis([['GET', 'cp:' + c], ['HGET', 'cd:' + user.sub, 'n']]);
    out.found = !!raw;
    out.named = n !== null; // false: התחבר לפני שהתחלנו לבקש את השם
    out.device = raw ? JSON.parse(raw).device : '';
  }
  return res.json(out);
}

async function approve(req, res, user) {
  const c = cleanCode((req.body || {}).code);
  if (await tooMany('ok:' + user.sub, 20, 600)) return res.status(429).json({ error: 'too many' });
  const [raw] = c ? await redis([['GET', 'cp:' + c]]) : [];
  if (!raw) return res.status(404).json({ error: 'no such code' });
  const [ok] = await redis([['SET', 'cpa:' + c, JSON.stringify({ sub: user.sub, email: user.email }), 'EX', PAIR_SECONDS, 'NX']]);
  return ok ? res.json({ ok: true }) : res.status(409).json({ error: 'used' });
}

async function logout(req, res, user) {
  await redis([['DEL', 'cs:' + user.session], ['SREM', 'css:' + user.sub, user.session]]);
  res.setHeader('Set-Cookie', noSession);
  return res.json({ ok: true });
}

async function remove(req, res, user) {
  await forgetShared(user.sub);
  const [all] = await redis([['SMEMBERS', 'css:' + user.sub]]);
  await redis([['DEL', 'cd:' + user.sub, 'css:' + user.sub, 'cs:' + user.session, ...all.map((h) => 'cs:' + h)]]);
  res.setHeader('Set-Cookie', noSession);
  return res.json({ ok: true });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = req.query.action;
  try {
    if (req.method === 'GET') {
      if (action === 'start') return await start(req, res);
      if (action === 'callback') return await callback(req, res);
      if (action === 'code') return await code(req, res);
      return res.status(404).json({ error: 'not found' });
    }
    if (!fromOurSite(req)) return res.status(403).json({ error: 'forbidden' });
    if (action === 'pair') return await pair(req, res);
    const act = { approve, logout, delete: remove }[action];
    if (!act) return res.status(404).json({ error: 'not found' });
    const user = await currentUser(req);
    return user ? await act(req, res, user) : res.status(401).json({ error: 'signed out' });
  } catch (e) {
    console.log('auth failed', action, e.message);
    if (action === 'callback') return res.redirect(302, '/link?error=server');
    return res.status(500).json({ error: 'server' });
  }
}
